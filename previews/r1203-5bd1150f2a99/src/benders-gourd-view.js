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
import { BENDERS_GOURD, GOURD_FIND } from "./benders-gourd.js?v=r1203-5bd1150f2a99";
import { ellipsoid, curvedTube, part } from "./close-view-mesh.js?v=r1203-5bd1150f2a99"; // Close View: the gourd slung on her back (GOURD_MODELS)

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
    Object.freeze({ text: Object.freeze(["溺", "れ", "神"]), lobe: "lower", along: .2, across: 0, size: .1, tilt: 45 }), // "drowned god", on the large lower lobe, slanted across its belly (Tim: 40-65°)
    Object.freeze({ text: Object.freeze(["通", "路"]), lobe: "upper", along: .57, across: -.03, size: .08, tilt: 0 }), // "passage", on the upper lobe, the other side, upright
  ]),
  // Painted on, not pasted (Tim, 2026-12-08, after r1201): `tilt` slants a column, its characters and frame with it: degrees
  // clockwise from the gourd's long axis seen standing upright, spout up (the column's top end leans toward the gourd's right;
  // 溺れ神 reads from its upper-right end down to the lower-left; Tim: 45°, within 40-65°; 通路 stays upright). Worn, it tilts with
  // the gourd. Standard View wraps the writing round its lobe as on a ball `wrap` x the lobe's
  // radius (a point d from the lobe's centre is drawn at R sin(d / R): the column narrows toward its ends) and lays the lobe's
  // light and shade back over it at `sheen` alpha; the frame's sides are drawn in `segs` pieces so they bend with it.
  paint: Object.freeze({ wrap: 1, sheen: .3, segs: 6, inset: .06 }), // `inset`: the writing is clipped inside its lobe's outline by this x the lobe's radius
  // The gourd's dark outline (Tim, after r1202: half as thick): `width` x the sprite unit, never under `min` pixels.
  outline: Object.freeze({ width: .014, min: .7 }),
  readPx: 14,
  // The frame (a cartouche) round each writing group, in the writing's own frame: `pad` inside it and `line` its stroke, both
  // as fractions of a character's size; below `readPx` it is a faint box (`faint` alpha) behind the marks, and below `minPx` a
  // character it is left out (it would only add noise).
  frame: Object.freeze({ pad: .16, line: .07, faint: .2, minPx: 4.5 }),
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
  // x forward (her back is -x), z up, her LEFT -Y. Slung diagonally: the spout above her left shoulder, her right shoulder clear.
  // `script`: the writing painted on the lobes' backs (the real strokes as ribbons on the lathe's facets, `lift` x the lobe's
  // radius off it), each group's column centred at `t` on the axis, its char `size`, `stroke` and the frame's `pad` and `line`
  // (of a char). Six models, each within one 256-triangle actor slot; 1112 in all (budget 1200), reserved in close-view.js?v=r1203-5bd1150f2a99's
  // model buffer (written outside the actor cap, as the Sentinel Rig's harness; the two are never worn together).
  close: Object.freeze({
    // One lathe along one axis (Tim, after r1202: round, organic lobes on a shared axis, the sash seated in the waist): `origin` the
    // bottom of the lower lobe, `dir` up the gourd toward the spout (leaning back so both lobes rest on her back). Profiles: [t, r]
    // rings (tiles along the axis, radius), `sides` round; smooth normals from the profile's slope. The lower lobe (bottom to the
    // waist) and the upper lobe with its neck are separate models; so are the gear (sash, stopper, cap, ropes, sling) and each
    // lobe's writing.
    origin: Object.freeze([-.3, .05, .74]), dir: Object.freeze([.22, -.3, .93]), sides: 16, scale: .68, // `scale`: the whole gourd (profiles, gear, ropes) about `origin`; the sling is in model space
    lowerProfile: Object.freeze([[0, 0], [.03, .1], [.075, .152], [.13, .181], [.2, .19], [.27, .178], [.325, .148], [.37, .108], [.41, .07]].map(Object.freeze)),
    upperProfile: Object.freeze([[.41, .07], [.45, .093], [.495, .116], [.555, .124], [.615, .108], [.66, .074], [.7, .047], [.85, .042], [.875, .048]].map(Object.freeze)),
    sash: Object.freeze({ t: .41, r: .079, width: .055, thick: .009, sides: 12, tail: Object.freeze([.03, .1]) }), // round the waist; its knot's tail [out, down]
    stopper: Object.freeze({ t0: .86, t1: .915, r: .044, sides: 8 }), cap: Object.freeze({ t: .925, r: .043, h: .028 }),
    tie: Object.freeze({ t: .79, r: .058, width: .036, sides: 8 }), // the white rope ring round the neck's top
    // the two loose ends: from a knot on the neck's outer side (`knot`: [t, out]) straight down, `ends` long, each two strands
    // twisted (`strands` colours: index into colors.ropeStripes), a tassel at each end
    ropes: Object.freeze({ knot: Object.freeze([.79, .062]), ends: Object.freeze([.17, .33]), r: .014, twist: .011, strands: Object.freeze([Object.freeze([0, 2]), Object.freeze([1, 0])]), tassel: Object.freeze([.026, .06]) }),
    // the sling: from the white tie (its side toward her) over her left shoulder, across her chest to her right hip and back
    // round to the sash's right side; the points between in model space
    sling: Object.freeze([Object.freeze([-.08, -.13, 1.26]), Object.freeze([.03, -.15, 1.25]), Object.freeze([.11, -.1, 1.16]), Object.freeze([.1, .1, .94]), Object.freeze([.02, .14, .92]), Object.freeze([-.08, .13, .95])]), slingR: .014, slingSteps: 2,
    // the writing, painted on (column centred at `t` on the lobe's back; characters `size` tiles), its frame and lift as before
    script: Object.freeze([Object.freeze({ lobe: "lower", t: .2, size: .075 }), Object.freeze({ lobe: "upper", t: .555, size: .055 })]), stroke: .1, pad: .16, line: .07, lift: .008,
  }),
  ward: Object.freeze({ radius: .62, height: .7 }),
  // the water's shapes (tiles): a tap fist `size` across rising `rise` up on its column out of `rings` ripples; the crash's fist;
  // the Tide Fist `size`, dropped from `drop` onto the floor, its shock ring (share of the slam's reach, growing) and `spray`
  // droplets `sprayH` high; the clap's palms `palm` tall at `at` of each wall's half length, the burst while they are `burst` apart
  fist: Object.freeze({ size: .24, crash: .32, rise: .42, wrist: Object.freeze([.9, .38]), knuckle: .36, ripple: Object.freeze({ rings: 2, r0: .9, grow: 1.1, alpha: .8 }) }),
  tide: Object.freeze({ size: .42, drop: .7, shock: Object.freeze([.55, .5]), spray: 10, sprayH: .22 }),
  clap: Object.freeze({ palm: .5, at: 0, burst: .25 }),
  ring: Object.freeze({ radius: .55, faint: .16, lit: .7 }),
  trail: Object.freeze({ alpha: .1, grow: .3, max: .55, bright: .8, rim: .03 }),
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
// The writing's column -> gourdBody's frame (WR: the group being drawn; module scratch, nothing allocated a frame): (a along the
// column toward its top, c toward the characters' right) from its centre, slanted, then wrapped round the lobe as on a ball.
const WR = { ctx: null, cxg: 0, off: 0, lx: 0, R: 1, ct: 1, st: 0 };
function wrapTo(a, c, move = false) {
  let x = WR.cxg + a * WR.ct - c * WR.st - WR.lx, y = WR.off + a * WR.st + c * WR.ct; const d = Math.hypot(x, y);
  if (d > 1e-6) { const f = WR.R * Math.sin(Math.min(d / WR.R, 1.5)) / d; x *= f; y *= f; }
  if (move) WR.ctx.moveTo(WR.lx + x, y); else WR.ctx.lineTo(WR.lx + x, y);
}
// The frame round a column: its four sides, each in `m` pieces so it bends with the wrap.
function frameLoop(a0, a1, c0, c1, m) {
  WR.ctx.beginPath(); wrapTo(a0, c0, true);
  for (let j = 1; j <= m; j++) wrapTo(a0 + (a1 - a0) * j / m, c0); for (let j = 1; j <= m; j++) wrapTo(a1, c0 + (c1 - c0) * j / m);
  for (let j = 1; j <= m; j++) wrapTo(a1 - (a1 - a0) * j / m, c1); for (let j = 1; j <= m; j++) wrapTo(a0, c1 - (c1 - c0) * j / m); WR.ctx.closePath();
}
// The gourd along the axis (x0, y0) -> (x1, y1) in pixels (base -> the stopper's top). `water`: 0..1 shimmer at the mouth.
// `sway`: the hanging rope ends' swing (radians).
function gourdBody(ctx, x0, y0, x1, y1, s, water, t, sway = 0, readPx = L.readPx) { // readPx: the writing's full strokes from this character size (the icon draws them smaller)
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx), lw = Math.max(L.outline.min, s * L.outline.width);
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
  // the writing, down each lobe (a character's up is toward the spout; read top to bottom along its column, slanted `tilt`), in
  // yellow brush strokes, wrapped round the lobe (L.paint) and its frame bent with it
  const Pt = L.paint;
  for (const w of L.writing) { const k = w.size * s, read = k >= readPx, n = w.text.length, top = k * n / 2, off = w.across * s, cxg = X(w.along), lobe = w.lobe === "upper" ? L.upper : L.lower,
    lx = X(lobe[0]), R = lobe[1] * s * Pt.wrap, tr = w.tilt * Math.PI / 180, ct = Math.cos(tr), st = Math.sin(tr);
    WR.ctx = ctx; WR.cxg = cxg; WR.off = off; WR.lx = lx; WR.R = R; WR.ct = ct; WR.st = st; const to = wrapTo;
    const rr = lobe[1] * s, ins = rr * Pt.inset + lw; ctx.save(); ctx.beginPath(); ctx.ellipse(lx, 0, Math.max(1, rr * 1.08 - ins), Math.max(1, rr - ins), 0, 0, 7); ctx.clip(); // inside the lobe's outline, never peeling past it
    { const Fr = L.frame, p = k * Fr.pad, a0 = -top - p, a1 = top + p, c0 = -k / 2 - p, c1 = k / 2 + p, m = Pt.segs; // the cartouche, round the column
      if (read) { for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C.mark : C.markShade; ctx.globalAlpha = pass ? 1 : .45; ctx.lineWidth = Math.max(1, k * Fr.line) + (pass ? 0 : Math.max(1, k * .04)); ctx.lineJoin = "miter"; frameLoop(a0, a1, c0, c1, m); ctx.stroke(); } }
      else if (k >= Fr.minPx) { ctx.fillStyle = C.mark; ctx.globalAlpha = Fr.faint; frameLoop(a0, a1, c0, c1, m); ctx.fill(); }
      ctx.globalAlpha = 1; }
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C.mark : C.markShade; ctx.globalAlpha = pass ? 1 : .45; ctx.lineWidth = Math.max(1, k * (read ? .09 : .14) + (pass ? 0 : Math.max(1, k * .05))); ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      for (let c = 0; c < n; c++) { const strokes = read ? GOURD_GLYPHS[w.text[c]] : SMALL, ax = top - c * k, pad = k * .08, u = k - pad * 2; // char box: along from ax (its top) down by k
        for (const sk of strokes) for (let i = 0; i < sk.length; i += 2) to(ax - pad - sk[i + 1] * u, (sk[i] - .5) * u, i === 0); }
      ctx.stroke(); }
    ctx.restore(); }
  WR.ctx = null;
  // the lobes' light and shade laid back over the writing (painted on the gourd, not pasted over it)
  for (let j = 0; j < 2; j++) { const f = j ? L.upper[0] : L.lower[0], r = j ? L.upper[1] : L.lower[1];
    ctx.globalAlpha = Pt.sheen; ctx.fillStyle = C.shellLit; ctx.beginPath(); ctx.ellipse(X(f) + r * s * .15, -r * s * .4, r * s * .35, r * s * .2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = C.shellDark; ctx.beginPath(); ctx.ellipse(X(f) - r * s * .1, r * s * .5, r * s * .6, r * s * .28, 0, 0, 7); ctx.fill(); }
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
// Built once at load (data only); see buildGourdModels below.
// A model part from authored triangles with their own normals ([x, y, z, nx, ny, nz] per corner), in the mesh layout part() makes.
function meshPart(tris, color) {
  const mesh = new Float32Array(tris.length * 27), r = (color >> 16) / 255, g = ((color >> 8) & 255) / 255, b = (color & 255) / 255; let k = 0;
  for (const T of tris) for (const v of T) { const m = Math.hypot(v[3], v[4], v[5]) || 1; mesh[k++] = v[0]; mesh[k++] = v[1]; mesh[k++] = v[2]; mesh[k++] = v[3] / m; mesh[k++] = v[4] / m; mesh[k++] = v[5] / m; mesh[k++] = r; mesh[k++] = g; mesh[k++] = b; }
  return { mesh, swing: 0, px: 0, pz: 0 };
}
// The gourd's frame in Close View's model space: origin O, axis A (up the gourd), B (out of her back, toward the camera behind
// her), E (the writing's right seen from behind: B x A).
function gourdFrame() {
  const V = L.close, n = (v) => { const m = Math.hypot(...v) || 1; return v.map((q) => q / m); }, A = n(V.dir), back = [-1, 0, 0], d = back[0] * A[0] + back[1] * A[1] + back[2] * A[2];
  const B = n([back[0] - d * A[0], back[1] - d * A[1], back[2] - d * A[2]]), E = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]];
  const sc = V.scale, at = (t, r = 0, phi = 0) => { const c = Math.cos(phi), sn = Math.sin(phi); return [0, 1, 2].map((i) => V.origin[i] + (A[i] * t + r * (c * B[i] + sn * E[i])) * sc); };
  return { O: V.origin, A, B, E, at };
}
// A lathe round the axis: its rings' corners, smooth normals (the profile's slope) and triangles; `cell(t, phi)` finds a point on
// its faceted surface (for the writing): [ring, side, point, smooth normal, facet normal], or null off the profile.
function lathe(F, prof, N) {
  const ring = prof.map(([t, r], j) => { const p = prof[Math.max(0, j - 1)], q = prof[Math.min(prof.length - 1, j + 1)], dr = (q[1] - p[1]) / ((q[0] - p[0]) || 1);
    return Array.from({ length: N }, (_, i) => { const phi = i * Math.PI * 2 / N, c = Math.cos(phi), sn = Math.sin(phi), P = F.at(t, r, phi), rad = [0, 1, 2].map((k) => c * F.B[k] + sn * F.E[k]);
      return [...P, ...(r > 1e-6 ? [0, 1, 2].map((k) => rad[k] - F.A[k] * dr) : F.A.map((v) => -v))]; }); });
  const tris = [];
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const i1 = (i + 1) % N, a = ring[j][i], b = ring[j][i1], c = ring[j + 1][i1], d = ring[j + 1][i];
    if (prof[j][1] < 1e-6) tris.push([a, c, d]); else tris.push([a, b, c], [a, c, d]); }
  const cell = (t, phi) => { let j = -1; for (let q = 0; q < prof.length - 1; q++) if (t >= prof[q][0] && t <= prof[q + 1][0]) { j = q; break; } if (j < 0) return null;
    const f = ((phi / (Math.PI * 2 / N)) % N + N) % N, i = Math.floor(f) % N, u = f - Math.floor(f), v = (t - prof[j][0]) / ((prof[j + 1][0] - prof[j][0]) || 1), i1 = (i + 1) % N;
    const a = ring[j][i], b = ring[j][i1], c = ring[j + 1][i1], d = ring[j + 1][i], mix = (k) => (1 - v) * ((1 - u) * a[k] + u * b[k]) + v * ((1 - u) * d[k] + u * c[k]);
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const sm = [mix(3), mix(4), mix(5)]; if (fn[0] * sm[0] + fn[1] * sm[1] + fn[2] * sm[2] < 0) fn = fn.map((x) => -x); const m = Math.hypot(...fn) || 1;
    return [j, i, [mix(0), mix(1), mix(2)], sm, fn.map((x) => x / m)]; };
  return { tris, cell };
}
// Built once at load (data only): `gourdLower` and `gourdUpper` (the two lobes, one lathe on one axis: round, smooth, centred),
// `gourdGear` (the yellow sash seated in the waist, the near-black stopper and cap, the white tie, the two twisted rope ends at two
// lengths with their tassels, the sling across her chest) and `gourdScriptLower`/`gourdScriptUpper` (溺れ神 and 通路 painted on).
function buildGourdModels() {
  const V = L.close, F = gourdFrame(), Cc = (h) => parseInt(h.slice(1), 16), N = V.sides;
  const lowerL = lathe(F, V.lowerProfile, N), upperL = lathe(F, V.upperProfile, N), shell = [...V.lowerProfile, ...V.upperProfile.slice(1)];
  const shellR = (t) => { for (let q = 0; q < shell.length - 1; q++) if (t >= shell[q][0] && t <= shell[q + 1][0]) return shell[q][1] + (shell[q + 1][1] - shell[q][1]) * (t - shell[q][0]) / ((shell[q + 1][0] - shell[q][0]) || 1); return 0; };
  const sc = V.scale, ring = (t0, t1, r, sides, color) => { const w = t1 - t0, R0 = (t) => Math.max(r, shellR(t) + S.thick); // a smooth band round the axis, never inside the shell
    const b = lathe(F, [[t0, R0(t0) - S.thick * .6], [t0 + w * .25, R0(t0 + w * .25)], [t1 - w * .25, R0(t1 - w * .25)], [t1, R0(t1) - S.thick * .6]], sides); return meshPart(b.tris, Cc(color)); };
  const tube = (pts, color, sides) => part(curvedTube(pts, sides), 0, 0, 0, 1, 1, 1, Cc(color));
  // gear
  const S = V.sash, St = V.stopper, Cp = V.cap, Ti = V.tie, R = V.ropes, cap = F.at(Cp.t), knot = F.at(R.knot[0], R.knot[1], -Math.PI / 2); // the knot on the neck's outer side (her left)
  const sashKnot = F.at(S.t, S.r, -Math.PI / 3), tailEnd = [sashKnot[0] - S.tail[0] * .5 * sc, sashKnot[1] - S.tail[0] * sc, sashKnot[2] - S.tail[1] * sc];
  const gear = [ring(S.t - S.width / 2, S.t + S.width / 2, S.r, S.sides, C.sash), tube([[...sashKnot, .018], [...tailEnd, .006]], C.sash, 3),
    ring(St.t0, St.t1, St.r, St.sides, C.cap), part(ellipsoid(8, 2), cap[0], cap[1], cap[2], Cp.r * sc, Cp.r * sc, Cp.h * sc, Cc(C.cap), 0, cap[0], cap[2], 0, true),
    ring(Ti.t - Ti.width / 2, Ti.t + Ti.width / 2, Ti.r, Ti.sides, C.ropeBase)], ropes = [];
  R.ends.forEach((L0, e) => { const len = L0 * sc, tw = R.twist * sc, rr = R.r * sc, ta = R.tassel[0] * sc, tl = R.tassel[1] * sc, end = [knot[0], knot[1] - .01 * e, knot[2] - len];
    R.strands[e].forEach((ci, k) => { const sg = k ? 1 : -1; ropes.push(tube([[knot[0], knot[1] + sg * tw, knot[2], rr], [knot[0] - tw * .5, knot[1] - sg * tw, knot[2] - len * .35, rr], [knot[0] + tw * .5, knot[1] + sg * tw, knot[2] - len * .7, rr], [end[0], end[1] - sg * tw * .5, end[2], rr * .8]], C.ropeStripes[ci], 3)); });
    ropes.push(tube([[end[0], end[1], end[2] + .005, ta * .5], [end[0], end[1], end[2] - tl * .4, ta], [end[0], end[1], end[2] - tl, ta * .6]], e ? C.ropeStripes[1] : C.ropeStripes[2], 6)); });
  const sr = V.slingR, s0 = F.at(Ti.t, Ti.r, Math.PI), s1 = F.at(S.t, S.r, Math.PI / 2);
  const sp = [s0, ...V.sling, s1], smooth = []; // rounded through its points (Catmull-Rom, `slingSteps` a span)
  for (let i = 0; i < sp.length - 1; i++) { const p0 = sp[Math.max(0, i - 1)], p1 = sp[i], p2 = sp[i + 1], p3 = sp[Math.min(sp.length - 1, i + 2)];
    for (let j = 0; j < V.slingSteps; j++) { const u = j / V.slingSteps, u2 = u * u, u3 = u2 * u;
      smooth.push([0, 1, 2].map((k) => .5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u3)).concat(sr)); } }
  ropes.push(tube([...smooth, [...s1, sr]], C.sling, 4));
  // the writing, painted on: column-local (pa up the column, pc to the characters' right) -> slanted by its tilt -> along the axis
  // (t) and round the lobe (phi = arc / radius) from its backmost line -> a point on the lathe's own facet, lifted along its
  // normal; strokes split wherever they cross a facet's edge (bisected); shaded by the lathe's smooth normal there
  const script = [];
  for (let gi = 0; gi < L.writing.length; gi++) {
    const w = L.writing[gi], Sg = V.script[gi], lat = Sg.lobe === "upper" ? upperL : lowerL, prof = Sg.lobe === "upper" ? V.upperProfile : V.lowerProfile, k = Sg.size, n = w.text.length, top = k * n / 2, pad = k * .08, u = k - pad * 2;
    const tr = w.tilt * Math.PI / 180, ct = Math.cos(tr), st = Math.sin(tr), rMax = Math.max(...prof.map((q) => q[1])), lift = V.lift * rMax * sc;
    const radiusAt = (t) => { for (let q = 0; q < prof.length - 1; q++) if (t >= prof[q][0] && t <= prof[q + 1][0]) { const f = (t - prof[q][0]) / ((prof[q + 1][0] - prof[q][0]) || 1); return prof[q][1] + (prof[q + 1][1] - prof[q][1]) * f; } return prof.at(-1)[1]; };
    const look = (pa, pc) => { const al = pa * ct - pc * st, ac = pa * st + pc * ct, t = Sg.t + al, r = Math.max(.02, radiusAt(t)); return lat.cell(t, ac / r); };
    const face = (pa, pc) => { const q = look(pa, pc); return q ? q[0] * 1000 + q[1] : -1; };
    const pt = (pa, pc) => { const q = look(pa, pc); if (!q) return null; const [, , P, sm, fn] = q; return [P[0] + fn[0] * lift, P[1] + fn[1] * lift, P[2] + fn[2] * lift, ...sm]; };
    const tris = [], cut = (a0, c0, a1, c1, out, depth) => { const f0 = face(a0, c0), f1 = face(a1, c1); if (f0 === f1 || depth > 8) { out.push(a1, c1); return; }
      let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (face(a0 + (a1 - a0) * mid, c0 + (c1 - c0) * mid) === f0) lo = mid; else hi = mid; }
      out.push(a0 + (a1 - a0) * lo, c0 + (c1 - c0) * lo); cut(a0 + (a1 - a0) * hi, c0 + (c1 - c0) * hi, a1, c1, out, depth + 1); };
    const ribbon = (a0, c0, a1, c1, wd) => { const da = a1 - a0, dc = c1 - c0, m = Math.hypot(da, dc) || 1, na = -dc / m * wd / 2, nc = da / m * wd / 2, pts = [a0, c0]; cut(a0, c0, a1, c1, pts, 0);
      for (let i = 2; i < pts.length; i += 2) { const p = pt(pts[i - 2] + na, pts[i - 1] + nc), r = pt(pts[i] + na, pts[i + 1] + nc), t = pt(pts[i] - na, pts[i + 1] - nc), v = pt(pts[i - 2] - na, pts[i - 1] - nc); if (p && r && t && v) tris.push([p, r, t], [p, t, v]); } };
    for (let c = 0; c < n; c++) for (const sk of GOURD_GLYPHS[w.text[c]]) for (let i = 2; i < sk.length; i += 2) ribbon(top - c * k - pad - sk[i - 1] * u, (sk[i - 2] - .5) * u, top - c * k - pad - sk[i + 1] * u, (sk[i] - .5) * u, k * V.stroke);
    const p = k * V.pad, a0 = -top - p, a1 = top + p, c0 = -k / 2 - p, c1 = k / 2 + p, lw = k * V.line; // the frame round the column (bent at each facet edge)
    ribbon(a0, c0, a1, c0, lw); ribbon(a0, c1, a1, c1, lw); ribbon(a0, c0 - lw / 2, a0, c1 + lw / 2, lw); ribbon(a1, c0 - lw / 2, a1, c1 + lw / 2, lw);
    script.push(Object.freeze([meshPart(tris, Cc(C.mark))])); }
  return Object.freeze({ gourdLower: Object.freeze([meshPart(lowerL.tris, Cc(C.shell))]), gourdUpper: Object.freeze([meshPart(upperL.tris, Cc(C.shell))]), gourdFittings: Object.freeze(gear), gourdRopes: Object.freeze(ropes),
    gourdScriptLower: script[0], gourdScriptUpper: script[1] });
}
export const GOURD_MODELS = buildGourdModels();
export const GOURD_CLOSE_KINDS = Object.freeze(Object.keys(GOURD_MODELS));
// Its triangles in all (close-view.ts reserves them in the model buffer: written outside the actor cap, it never takes a creature's room).
export const GOURD_CLOSE_TRIANGLES = Object.values(GOURD_MODELS).reduce((n, parts) => n + parts.reduce((a, p) => a + p.mesh.length / 27, 0), 0);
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
function fistShape(ctx, x, y, a, r, alpha, steam) { // a clenched fist of water pointing along `a`: the back of the hand, four knuckles, the thumb across, the wrist
  const F = L.fist; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = alpha;
  ctx.fillStyle = steam ? C.steam : C.water; ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1, r * .1);
  ctx.beginPath(); ctx.moveTo(-r * F.wrist[0], -r * F.wrist[1]); ctx.lineTo(-r * .35, -r * .72); ctx.quadraticCurveTo(r * .55, -r * .95, r * .85, -r * .45); ctx.lineTo(r * .85, r * .45); ctx.quadraticCurveTo(r * .55, r * .95, -r * .35, r * .72); ctx.lineTo(-r * F.wrist[0], r * F.wrist[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); // the hand and wrist
  ctx.fillStyle = steam ? C.white : C.waterLit; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(r * .78, (k - 1.5) * r * F.knuckle, r * .2, 0, 7); ctx.fill(); ctx.stroke(); } // the knuckles
  ctx.strokeStyle = C.waterDeep; ctx.lineWidth = Math.max(1, r * .09); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(r * .62, (k - 1) * r * F.knuckle); ctx.lineTo(r * .25, (k - 1) * r * F.knuckle * .8); ctx.stroke(); } // the curled fingers' seams
  ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1, r * .16); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-r * .1, r * .62); ctx.quadraticCurveTo(r * .35, r * .55, r * .5, r * .1); ctx.stroke(); // the thumb across
  ctx.restore();
}
// The ripple rings on the floor round (x, y) where a fist rises (`w` the fist's size in px, `k` how far it has risen).
function riseRings(ctx, x, y, w, k, alpha) {
  const R = L.fist.ripple; ctx.globalAlpha = alpha * R.alpha; ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1, w * .18);
  for (let i = 0; i < R.rings; i++) { const rr = w * (R.r0 + R.grow * (k + i * .5)); ctx.beginPath(); ctx.ellipse(x, y, rr, rr * .45, 0, 0, 7); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// The tapering column of water from the floor at (x, y) up `h` px to its fist.
function riseColumn(ctx, x, y, h, w, alpha, steam) {
  ctx.globalAlpha = alpha * .65; ctx.fillStyle = steam ? C.steam : C.water; ctx.beginPath(); ctx.moveTo(x - w * .55, y); ctx.quadraticCurveTo(x - w * .2, y - h * .5, x - w * .32, y - h); ctx.lineTo(x + w * .32, y - h); ctx.quadraticCurveTo(x + w * .2, y - h * .5, x + w * .55, y); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
}
// An open palm of water standing `ph` px tall on the floor at (x, y), its four fingers up.
function palmShape(ctx, x, y, ph, alpha, edge, steam, lw) {
  ctx.globalAlpha = alpha; ctx.fillStyle = steam ? C.steam : C.water; ctx.strokeStyle = edge; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.ellipse(x, y - ph * .55, ph * .42, ph * .55, 0, 0, 7); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 4; i++) { const fx = x + (i - 1.5) * ph * .2; ctx.beginPath(); ctx.moveTo(fx, y - ph * .95); ctx.lineTo(fx, y - ph * 1.25); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// One of the ward's columns of water, `h` px tall on the floor at (x, y), its rim gold in the perfect part.
function wardColumn(ctx, x, y, h, u, rim, steam) {
  ctx.globalAlpha = .55; ctx.fillStyle = steam ? C.steam : C.water; ctx.fillRect(x - u * .045, y - h, u * .09, h);
  ctx.globalAlpha = .9; ctx.fillStyle = rim; ctx.fillRect(x - u * .05, y - h - u * .02, u * .1, u * .04); ctx.globalAlpha = 1;
}
// The ward's columns round (x, y) (her feet), the far ones first; `t` < 0: still (no bobbing).
function wardRing(ctx, x, y, u, spin, grow, t, rim, steam) {
  const n = G.ward.columns, W = L.ward;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + spin, sn = Math.sin(a); if ((sn >= 0) !== (pass === 1)) continue;
    const h = W.height * u * grow * (t < 0 ? 1 : .85 + .15 * Math.sin(t * 12 + i)); wardColumn(ctx, x + Math.cos(a) * W.radius * u, y + sn * W.radius * u * .5, h, u, rim, steam); }
}
// Close View: the water that stands up (the fists on their columns, the Tide Fist, the clap's palms, the ward's columns) is
// handed to close-view.ts as upright cards (capture.captureActor; no model: sample is null); the floor keeps the ripples, rings,
// pools, the vortex and the trail. One spec per slot, made once and reused (the pools are fixed: no allocation a frame).
const UP = [];
const UP_AT = Object.freeze({ ripples: 0, extras: G.pools.ripples, tide: G.pools.ripples + G.pools.extras, palms: G.pools.ripples + G.pools.extras + 1, ward: G.pools.ripples + G.pools.extras + 3 }); // slots: the pools, the Tide Fist, two palms, the ward (one card)
const noModel = () => null;
function upSpec(i) {
  let u = UP[i]; if (u) return u;
  u = UP[i] = { source: { gourdUp: i }, x: 0, y: 0, lift: 0, height: 1, kind: 0, a: 0, r: 0, h: 0, w: 0, alpha: 1, steam: false, edge: "", draw: null, sample: noModel };
  u.draw = (c, unit) => upDraw(c, u, unit); return u;
}
function upDraw(c, u, unit) {
  const x = u.x * unit, y = u.y * unit;
  if (u.kind === 0) { riseColumn(c, x, y, u.h * unit, u.w * unit, u.alpha, u.steam); fistShape(c, x, y - u.h * unit, u.a, u.r * unit, u.alpha, u.steam); }
  else if (u.kind === 1) palmShape(c, x, y, u.h * unit, u.alpha, u.edge, u.steam, Math.max(1, unit * .03));
  else wardRing(c, x, y, unit, u.a, u.h, u.w, u.edge, u.steam);
}
// Hands spec slot `i` to Close View as an upright card at world (x, y) `height` tiles tall; false in the Standard View.
function standUp(capture, i, x, y, height) {
  if (typeof capture?.captureActor !== "function") return null;
  const u = upSpec(i); u.x = x; u.y = y; u.height = height; return u;
}
const offer = (capture, u) => !!u && capture.captureActor(u);
// The water of the gourd: everything in game.gourd (Standard View; Close View's floor through `capture`).
export function drawGourd(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.gourd; if (!K) return;
  const still = stillOf(game), p = game.player, now = Number(game.lastUpdateNow) || 0, steam = typeof game.emberScale === "function" && game.emberScale() > 1; // Ember Form: scalding steam
  ctx.save(); try {
    // Slipstream's trail: faint water at her feet, growing with the stacks; bright at the cap, with a ring as it is reached
    const SL = K.slip; if (SL.n > 0 && SL.count > 1) { const N = G.slipstream.trail, k = SL.k, bright = SL.max;
      for (let j = 1; j < SL.count; j++) { const i = (SL.head - 1 - j + N * 2) % N, [x, y] = toScreen({ x: SL.trail[i * 2], y: SL.trail[i * 2 + 1] }), f = 1 - j / SL.count;
        ctx.globalAlpha = Math.min(1, (bright ? L.trail.bright : L.trail.alpha + L.trail.max * k) * f); ctx.fillStyle = bright ? C.waterLit : C.water; ctx.beginPath(); ctx.ellipse(x, y, s * (.12 + L.trail.grow * k * f), s * (.05 + .08 * k * f), 0, 0, 7); ctx.fill();
        if (bright) { ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1, s * L.trail.rim); ctx.stroke(); } } // at the cap each footprint's rim of foam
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
      const left = (Number(game.gourdWardUntil) - now) / G.ward.ms, perfect = now < (Number(game.gourdPerfectUntil) || 0), W = L.ward;
      const rim = perfect ? C.perfect : C.foam, grow = Math.min(1, left * 3 + .2), spin = still ? 0 : t * 1.5;
      const u = standUp(capture, UP_AT.ward, p.x + .5, p.y + .8, W.height + W.radius * .5 + .3); // Close View: the whole ring on one upright card at her feet (her body hides the columns behind her)
      if (u) { u.kind = 2; u.a = spin; u.h = grow; u.w = still ? -1 : t; u.edge = rim; u.steam = steam; }
      if (!offer(capture, u)) wardRing(ctx, fx, fy, s, spin, grow, still ? -1 : t, rim, steam);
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
    const CL = K.clap; if (CL.life > 0) { const [x, y] = toScreen(CL), f = CL.life / G.clap.life, close = still ? 0 : Math.max(0, (f - .5) * 2), nx = -CL.ay, ny = CL.ax, Lh = G.clap.length / 2 * s, P0 = L.clap;
      for (const sd of [-1, 1]) { const d = (sd < 0 ? CL.neg : CL.pos) * s * close, hx = x + nx * sd * d, hy = y + ny * sd * d * .55;
        ctx.globalAlpha = (CL.echo ? G.extra.alpha : 1) * Math.min(1, f * 1.6); ctx.strokeStyle = steam ? C.steam : C.water; ctx.lineWidth = Math.max(3, s * .16); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(hx - CL.ax * Lh, hy - CL.ay * Lh * .55); ctx.lineTo(hx + CL.ax * Lh, hy + CL.ay * Lh * .55); ctx.stroke();
        ctx.strokeStyle = CL.kind === "perfect" ? C.perfect : C.foam; ctx.lineWidth = Math.max(1, s * .04); ctx.stroke();
        // a palm of water standing up off the wall of water, its fingers toward the aim, facing the other hand
        const P = L.clap, d0 = (sd < 0 ? CL.neg : CL.pos) * close, wx = CL.x + nx * sd * d0 + CL.ax * G.clap.length / 2 * P.at, wy = CL.y + ny * sd * d0 + CL.ay * G.clap.length / 2 * P.at, edge = CL.kind === "perfect" ? C.perfect : C.foam, al = ctx.globalAlpha * .9;
        const u = standUp(capture, UP_AT.palms + (sd < 0 ? 0 : 1), wx, wy, P.palm * 1.3 + .2); if (u) { u.kind = 1; u.h = P.palm; u.alpha = al; u.edge = edge; u.steam = steam; }
        if (!offer(capture, u)) palmShape(ctx, hx + CL.ax * Lh * P.at, hy + CL.ay * Lh * P.at * .55, s * P.palm, al, edge, steam, Math.max(1, s * .03)); }
      if (close < P0.burst) { const k = 1 - close / P0.burst; ctx.globalAlpha = k * .9; ctx.fillStyle = C.foam; for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2, d = s * (.2 + .4 * k); ctx.beginPath(); ctx.arc(x + Math.cos(q) * d, y + Math.sin(q) * d * .55 - s * .25, s * .05, 0, 7); ctx.fill(); } } // the burst where they meet
      ctx.globalAlpha = 1; }
    // the Tide Fist
    const TF = K.tide; if (TF.life > 0) { const [x, y] = toScreen(TF), f = TF.life / G.tide.life, T = L.tide, al = Math.min(1, f * 1.5);
      if (!TF.punch) { const k = 1 - f, R = TF.r * s * (T.shock[0] + T.shock[1] * k); ctx.globalAlpha = al * .35; ctx.fillStyle = C.water; ctx.beginPath(); ctx.ellipse(x, y, R, R * .5, 0, 0, 7); ctx.fill(); // the slam's shock on the floor, and its crown of spray
        ctx.globalAlpha = al * .9; ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.ellipse(x, y, R, R * .5, 0, 0, 7); ctx.stroke();
        ctx.fillStyle = C.waterLit; for (let i = 0; i < T.spray; i++) { const q = i / T.spray * Math.PI * 2, d = R * (.75 + .25 * ((i * 7) % 3) / 2), hh = s * T.sprayH * (1 - k * .6); ctx.beginPath(); ctx.ellipse(x + Math.cos(q) * d, y + Math.sin(q) * d * .5 - hh, s * .045, s * .09, 0, 0, 7); ctx.fill(); } }
      const up = TF.punch ? .3 : T.drop * f, fa = TF.punch ? Math.atan2(TF.ay, TF.ax) : Math.PI / 2, u = standUp(capture, UP_AT.tide, TF.x, TF.y, up + T.size * 2 + .2);
      if (u) { u.kind = 0; u.a = fa; u.r = T.size; u.h = up; u.w = 0; u.alpha = al; u.steam = steam; }
      if (!offer(capture, u)) fistShape(ctx, x, y - s * up, fa, s * T.size, al, steam); ctx.globalAlpha = 1; } // the slam knuckles down onto the floor
    // the water pours from the spout (above her left shoulder) down to each of her fists while it runs out along the ground
    { let first = true; const sp = gourdSpout(fx, fy - .35 * s, s, p.facing, SPOUT);
      for (const r of K.ripples) { if (!r.on || r.phase !== "run") continue; const [x, y] = toScreen(r);
        if (first) { ctx.strokeStyle = steam ? C.steam : C.water; ctx.lineWidth = Math.max(1.5, s * .05); ctx.globalAlpha = .7; first = false; }
        ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.quadraticCurveTo(sp.x + (x - sp.x) * .2, sp.y - s * .25, x, y); ctx.stroke(); }
      ctx.globalAlpha = 1; }
    // ripples and fists (hers, then the echo and clone hands, fainter and smaller)
    for (const pool of [K.ripples, K.extras]) for (const r of pool) { if (!r.on) continue; const [x, y] = toScreen(r), a = Math.atan2(r.dy, r.dx), al = r.kind === "own" ? 1 : G.extra.alpha;
      if (r.phase === "run") { ctx.globalAlpha = .8 * al; ctx.strokeStyle = C.waterLit; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.moveTo(x - Math.cos(a - .5) * s * .3, y - Math.sin(a - .5) * s * .3 * .55); ctx.lineTo(x, y); ctx.lineTo(x - Math.cos(a + .5) * s * .3, y - Math.sin(a + .5) * s * .3 * .55); ctx.stroke(); } // the V-wake
      else { const rise = r.phase === "rise" ? Math.min(1, r.t / G.fist.contact) : 1, fade = r.phase === "fade" ? 1 - r.t / G.fist.fade : 1, rr = s * (r.crash ? L.fist.crash : L.fist.size) * r.scale, h = s * L.fist.rise * rise * (r.crash ? 1.4 : 1) * r.scale;
        const fa = r.crash ? -Math.PI / 2 : Math.cos(a) < 0 ? Math.PI + .5 * -r.hand : -.5 * r.hand; riseRings(ctx, x, y, rr, rise, al * fade); // rising from its ripple, knuckles up and out (the crash's straight up)
        const u = standUp(capture, (pool === K.ripples ? UP_AT.ripples : UP_AT.extras) + pool.indexOf(r), r.x, r.y, (h + rr * 2) / s + .2);
        if (u) { u.kind = 0; u.a = fa; u.r = rr / s; u.h = h / s; u.w = rr / s; u.alpha = al * fade; u.steam = steam; } if (offer(capture, u)) continue;
        riseColumn(ctx, x, y, h, rr, al * fade, steam); fistShape(ctx, x + r.hand * s * .05, y - h, fa, rr, al * fade, steam); } }
    for (const f of K.splashes) { if (!(f.life > 0)) continue; const [x, y] = toScreen(f), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.2 - .3 * k); ctx.globalAlpha = .55 * k; ctx.strokeStyle = f.kind === "parry" ? C.perfect : C.foam; ctx.lineWidth = Math.max(1.5, s * .05 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } finally { ctx.restore(); }
}
