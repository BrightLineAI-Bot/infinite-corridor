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
import { BENDERS_GOURD, GOURD_FIND, GOURD_STORM, gourdStormOn } from "./benders-gourd.js?v=r1204-9eb0dc5f7cb5"; // GOURD_STORM: Storm Hands' crackle on the Close View fists
import { ellipsoid, curvedTube, part } from "./close-view-mesh.js?v=r1204-9eb0dc5f7cb5"; // Close View: the gourd slung on her back (GOURD_MODELS)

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
  // (of a char). Six models, each within one 256-triangle actor slot; 1112 in all (budget 1200), reserved in close-view.js?v=r1204-9eb0dc5f7cb5's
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
  trail: Object.freeze({ alpha: .1, grow: .3, max: .55, bright: .8, rim: .03, close: Object.freeze({ wide: 1.7, rim: 2, alpha: 1 }) }), // close: Close View's floor wake at the cap (wider, a heavier rim)
  // Close View's water as real models (GOURD_WATER_MODELS; Tim, after r1202): written by close-view.ts from a fixed pool of
  // `slots` records into its own reserved room (GOURD_WATER_TRIANGLES, the largest `budget`), outside the actor cap, in the
  // priority order of the plan (the ward, the Tide Fist, her own fists, the clap, the vortex, the pools, then the echo fists and
  // Slipstream's wake); a slot that would pass the tier's `budget` (triangles) is left out. `echoes`/`wakeOn`: written on that tier.
  // Model units are tiles, x forward, z up, her left -y. Materials (`mats`, by index): the water's body, its lit streaks, the foam
  // and the deep core; `alpha` each (below 1 the model program dithers it: see-through), `lit`: lit from within (it reads in a
  // dark room); the fifth, a thin veil (the ward's sheet, the vortex's wall). `palette`: water, Ember Form's steam, and the gold the perfect parts take on their foam and streaks.
  // `slots` holds the most the plan can ask for at once (the ward's 3, the Tide Fist's 2, 13 for her fists with their columns,
  // the crash's pair and Storm Hands' crackle, 2 palms, the vortex, 3 pools, 13 for the echo fists, 3 wakes: 40).
  water: Object.freeze({
    slots: 40, budget: Object.freeze({ full: 1536, balanced: 1152, low: 640 }), echoes: Object.freeze({ full: true, balanced: true, low: false }), wakeOn: Object.freeze({ full: true, balanced: true, low: false }),
    mats: Object.freeze({ alpha: Object.freeze([.62, .85, 1, .42, .4]), lit: Object.freeze([true, true, true, true, true]) }),
    palette: Object.freeze({ water: Object.freeze(["#5ab4e6", "#c8ecff", "#f2fbff", "#1f6fa8", "#9fdcff"]), steam: Object.freeze(["#e8d6ca", "#fbf3ee", "#ffffff", "#9a8a80", "#f4e9e2"]), gold: Object.freeze(["#ffe7a0", "#fff3cf"]) }),
    wave: Object.freeze({ amount: .12, speed: 9 }), // the columns' and ward's bob (x their height), still with reduced motion
    // a tap fist (`size` tiles across, knuckles tipped `pitch` rad up from level toward the foe) on a column `w` tiles wide at the
    // floor, `h` tall, bowing `bow` x w forward; the crash: two fists `gap` x size apart on a column `crashW`/`crashH`, knuckles up
    fist: Object.freeze({ size: .54, pitch: -1.3, roll: .35, w: .19, h: .8, bow: 1.4, crash: Object.freeze({ size: .5, gap: .55, w: .28, h: .86, pitch: -1.35 }), side: .07 }),
    // the Tide Fist `size` across, knuckles down (tipped `pitch` rad from level), its lowest point `drop` up at the start (down to the floor at the slam); its crown
    // of spray round the slam's ring (`r`: radius x the slam's shock, `h` tall, sinking as it spreads); a punch `punch` up, level;
    // gathering over her left shoulder while held (`gather`: [forward, left (-), up] from her feet, size from [0] to [1])
    tide: Object.freeze({ size: .82, pitch: 1.2, drop: 1.1, crown: Object.freeze({ r: .62, h: .55, sink: .5 }), punch: .45, gather: Object.freeze({ at: Object.freeze([-.12, -.24, 1.66]), size: Object.freeze([.18, .36]) }) }),
    palm: Object.freeze({ h: 1.3, rise: .3, cup: .45 }), // the clap's palms (`h` tall), rising out of their walls over the first `rise` of the clap, turned `cup` rad in toward each other ahead (they read from behind her, not edge on)
    vortex: Object.freeze({ r: .82, h: .5, spin: 2.6 }), // its swirl and funnel: radius `r` x G.vortex.radius (the floor's spiral reaches the rest), `h` x that tall; `spin` rad/s
    ward: Object.freeze({ r: .64, h: .92, grow: .12 }), // the ring of columns round her feet: radius, height (tiles), grown up in `grow` s
    pool: Object.freeze({ lift: .015, alpha: .8 }), // the Tide Crash's pool: a water disc with a foam lip just over the floor
    wake: Object.freeze({ size: .62, steps: Object.freeze([0, 2, 4]), shrink: .72 }), // Slipstream at the cap: a bow wave and spray at her feet and at two of her last footprints (`steps` back along the trail), each `shrink` the last
  }),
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
// ---------------------------------------------------------------- Close View: the water as models
// Built once at load (data only): low-poly water shapes in model units (tiles; x forward, z up, her left -y), each vertex
// [x, y, z, nx, ny, nz, material, wave phase] (WATER_FLOATS_IN). close-view.ts writes them from GOURD_WATER_SLOTS (filled by
// gourdWaterPlan each frame, nothing allocated) with writeGourdWaterSlot into the room it reserves for them.
const WIN = 8, WB = 0, WL = 1, WF = 2, WD = 3, WV = 4; // floats a source vertex; the materials (GOURD_LOOK.water.mats): body, lit streak, foam, deep core, veil
export const WATER_FLOATS = 10, WATER_LIT_ALPHA = 2; // close-view-models.ts MODEL_FLOATS and LIT_ALPHA (tests/gourd-water-models.test.ts holds them equal; not imported: that module imports this one)
const TAU = Math.PI * 2;
// One triangle: smooth normals when given, else the face's, turned away from `inside` (a point within the shape).
function wTri(out, a, b, c, mat, ph, na = null, nb = null, nc = null, inside = null) {
  let fa = na, fb = nb, fc = nc;
  if (!fa) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (inside && f[0] * (a[0] - inside[0]) + f[1] * (a[1] - inside[1]) + f[2] * (a[2] - inside[2]) < 0) f = f.map((q) => -q); fa = fb = fc = f; }
  for (const [p, n] of [[a, fa], [b, fb], [c, fc]]) { const m = Math.hypot(n[0], n[1], n[2]) || 1; out.push(p[0], p[1], p[2], n[0] / m, n[1] / m, n[2] / m, mat, ph); }
}
// An ellipsoid (lat-long, `seg` round, `rings` pole to pole), smooth; mat(i, j, normal) picks each face's material.
function wEll(out, c, r, seg, rings, mat, ph = 0) {
  const P = (i, j) => { const th = j / rings * Math.PI, phi = i / seg * TAU, s = Math.sin(th), d = [Math.cos(phi) * s, Math.sin(phi) * s, Math.cos(th)];
    return [[c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]], [d[0] / r[0], d[1] / r[1], d[2] / r[2]]]; };
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = P(i, j), b = P(i + 1, j), e = P(i + 1, j + 1), d = P(i, j + 1), m = mat(i, j, a[1]);
    if (j > 0) wTri(out, a[0], b[0], e[0], m, ph, a[1], b[1], e[1]); if (j < rings - 1) wTri(out, a[0], e[0], d[0], m, ph, a[1], e[1], d[1]); }
}
// A tube along points [x, y, z, r] (`sides` round, open ends; `tip`: a cone to this point off the last ring); mat(side, seg).
function wTube(out, pts, sides, mat, ph = 0, tip = null, tipMat = WF) {
  const rings = pts.map((p, k) => { const q = pts[Math.max(0, k - 1)], w = pts[Math.min(pts.length - 1, k + 1)], t = [w[0] - q[0], w[1] - q[1], w[2] - q[2]], tm = Math.hypot(...t) || 1; t.forEach((v, i) => t[i] = v / tm);
    const ref = Math.abs(t[2]) > .9 ? [1, 0, 0] : [0, 0, 1]; let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]]; const um = Math.hypot(...u) || 1; u = u.map((v) => v / um);
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    return Array.from({ length: sides }, (_, i) => { const a = i / sides * TAU, n = [0, 1, 2].map((k2) => Math.cos(a) * u[k2] + Math.sin(a) * v[k2]); return [[0, 1, 2].map((k2) => p[k2] + n[k2] * p[3]), n]; }); });
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < sides; i++) { const i1 = (i + 1) % sides, a = rings[k][i], b = rings[k][i1], c = rings[k + 1][i1], d = rings[k + 1][i], m = mat(i, k);
    wTri(out, a[0], b[0], c[0], m, ph, a[1], b[1], c[1]); wTri(out, a[0], c[0], d[0], m, ph, a[1], c[1], d[1]); }
  if (tip) { const last = rings.at(-1), ctr = pts.at(-1); for (let i = 0; i < sides; i++) wTri(out, last[i][0], last[(i + 1) % sides][0], tip, tipMat, ph, null, null, null, ctr); }
}
// A lathe round the vertical axis through (cx, cy): profile [r, z] pairs, `sides` round; mat(side, band); ph(side) its wave phase.
function wLathe(out, prof, sides, mat, ph = () => 0, cx = 0, cy = 0) {
  for (let j = 0; j < prof.length - 1; j++) { const [r0, z0] = prof[j], [r1, z1] = prof[j + 1], nr = z1 - z0, nz = -(r1 - r0);
    for (let i = 0; i < sides; i++) { const a0 = i / sides * TAU, a1 = (i + 1) / sides * TAU, p = (r, z, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z], n = (a) => [Math.cos(a) * nr, Math.sin(a) * nr, nz], m = mat(i, j), q = ph(i);
      wTri(out, p(r0, z0, a0), p(r0, z0, a1), p(r1, z1, a1), m, q, n(a0), n(a1), n(a1)); if (r1 > 1e-6) wTri(out, p(r0, z0, a0), p(r1, z1, a1), p(r1, z1, a0), m, q, n(a0), n(a1), n(a0)); } }
}
const always = (m) => () => m;
// A clenched fist (1 tile across at scale 1), knuckles toward +x, its wrist running back (-x) to `wrist` (WATER_WRIST): the back
// of the hand, the curled fingers below the knuckles, four foam knuckles, the thumb across the fingers, the wrist.
const WATER_WRIST = Object.freeze([-.78, 0, -.08]);
function waterFist() {
  const o = [];
  wEll(o, [0, 0, 0], [.42, .5, .38], 8, 4, (i, j, n) => (n[2] * .38 > .45 ? WL : WB)); // the back of the hand (its top catches the light)
  for (let k = 0; k < 4; k++) { const y = (k - 1.5) * .25; wEll(o, [.36, y, -.14], [.2, .12, .19], 6, 2, always(k % 2 ? WL : WB)); // the curled fingers, each its own roll
    wEll(o, [.42, y, .14], [.13, .11, .12], 4, 2, always(WF)); } // the knuckles (foam)
  wEll(o, [.44, .16, -.24], [.1, .27, .09], 6, 2, always(WL)); // the thumb across the fingers
  wTube(o, [[-.3, 0, -.04, .3], [-.55, 0, -.06, .26], [...WATER_WRIST, .23]], 6, (i) => (i === 1 ? WL : WB)); // the wrist
  return o;
}
// The column a tap fist rises on: from a foam skirt on the floor (radius 1 at scale 1) up to z 1, tapering and bowing forward by
// `bow` (x its width) toward the top; streaks lit on two sides. Its top is at (bow, 0, 1) in its own units (waterColumnTop).
function waterColumn(bow) {
  const o = [], N = 8, Z = [0, .3, .6, .85, 1], R = [1, .72, .58, .55, .62], X = Z.map((z) => bow * z * z);
  wTube(o, Z.map((z, k) => [X[k], 0, z, R[k]]), N, (i) => (i % 4 === 1 ? WL : WB), 0);
  for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, p = (r, z, a) => [Math.cos(a) * r, Math.sin(a) * r, z]; // the skirt: a foam ring sloping out onto the floor
    wTri(o, p(1, .06, a0), p(1.75, .01, a0), p(1.75, .01, a1), WF, i, [0, 0, 1], [0, 0, 1], [0, 0, 1]); wTri(o, p(1, .06, a0), p(1.75, .01, a1), p(1, .06, a1), WF, i, [0, 0, 1], [0, 0, 1], [0, 0, 1]); }
  return o;
}
// An open palm (1 tall), its face toward +y, fingers up, its heel on a short forearm rising off the floor; foam fingertips and rim.
function waterPalm() {
  const o = [];
  wEll(o, [0, 0, .44], [.36, .11, .32], 8, 3, (i, j, n) => (Math.abs(n[1]) * .085 < .35 ? WF : i % 4 === 1 ? WL : WB)); // the palm (its rim foam)
  for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .15, top = .98 - Math.abs(k - 1.5) * .07;
    wTube(o, [[x, 0, .62, .08], [x * 1.08, .04, top - .08, .065]], 4, always(k % 2 ? WL : WB), 0, [x * 1.1, .06, top], WF); } // the fingers, curling a little toward the other hand, foam tips
  wTube(o, [[.27, 0, .36, .065], [.4, .05, .58, .05]], 4, always(WL), 0, [.44, .08, .66], WF); // the thumb
  wTube(o, [[0, 0, 0, .22], [0, 0, .18, .16], [0, 0, .32, .2]], 6, (i) => (i % 3 === 1 ? WL : WB)); // the forearm out of the wall of water
  for (let i = 0; i < 6; i++) { const a0 = i / 6 * TAU, a1 = (i + 1) / 6 * TAU, p = (r, z, a) => [Math.cos(a) * r, Math.sin(a) * r, z], up = [0, 0, 1];
    wTri(o, p(.22, .05, a0), p(.42, .01, a0), p(.42, .01, a1), WF, i, up, up, up); wTri(o, p(.22, .05, a0), p(.42, .01, a1), p(.22, .05, a1), WF, i, up, up, up); } // its foam skirt
  return o;
}
// The Tide Fist's crown of spray (radius 1, 1 tall): a band of water flaring up and out, its lip foam, ten foam spikes off the lip.
function waterCrown() {
  const o = [], N = 12, S = 10;
  wLathe(o, [[.82, 0], [.96, .32], [1.16, .58]], N, (i, j) => (j === 1 ? WF : i % 3 === 0 ? WL : WB), (i) => i * 1.7);
  for (let k = 0; k < S; k++) { const a = k / S * TAU + .2, h = k % 2 ? .82 : 1, c = Math.cos(a), s = Math.sin(a), w = .11, p = (r, d, z) => [c * r - s * d, s * r + c * d, z];
    const b0 = p(1.1, -w, .5), b1 = p(1.1, w, .5), b2 = p(1.02, 0, .62), t = p(1.42, 0, h), ctr = p(1.1, 0, .54); wTri(o, b0, b1, t, WF, k, null, null, null, ctr); wTri(o, b1, b2, t, WF, k, null, null, null, ctr); wTri(o, b2, b0, t, WF, k, null, null, null, ctr); }
  return o;
}
// The vortex (radius 1, 1 tall): a low swirling wall leaning in round the eye with foam spiral bands, and a funnel in the eye.
function waterVortex() {
  const o = [], N = 12;
  const prof = [[1, 0], [.94, .3], [.84, .48], [.74, .54], [.66, .44]];
  wLathe(o, prof, N, (i, j) => (j === 3 ? WL : j === 0 ? WB : WV), (i) => i * .9);
  const on = (u, a) => { const f = u * 3, j = Math.min(2, Math.floor(f)), v = f - j, r = prof[j][0] + (prof[j + 1][0] - prof[j][0]) * v + .015, z = prof[j][1] + (prof[j + 1][1] - prof[j][1]) * v; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  for (let arm = 0; arm < 3; arm++) for (let k = 0; k < 8; k++) { const u0 = k / 8, u1 = (k + 1) / 8, a0 = arm * TAU / 3 + u0 * 1.8, a1 = arm * TAU / 3 + u1 * 1.8, w = .07; // three foam bands spiralling up the wall to its lip
    const p0 = on(u0, a0), p1 = on(u1, a1), q0 = on(Math.max(0, u0 - w), a0 + .2), q1 = on(Math.max(0, u1 - w), a1 + .2);
    wTri(o, p0, p1, q1, WF, arm, null, null, null, [0, 0, .3]); wTri(o, p0, q1, q0, WF, arm, null, null, null, [0, 0, .3]); }
  wLathe(o, [[.03, 0], [.06, .5], [.13, 1], [.21, 1.3]], 8, (i, j) => ((i + j * 2) % 4 === 0 ? WF : (i + j * 2) % 4 === 2 ? WL : WB));
  return o;
}
// The ward (radius 1 round her, 1 tall): ten columns of water rising round her, each with a foam crown, two heights, and a low
// band of water joining their feet with a foam lip; gaps between the columns keep her in sight.
function waterWard(n, half) {
  const o = [];
  for (let k = half; k < n; k += 2) { const a = k / n * TAU, c = Math.cos(a), s = Math.sin(a), h = k % 2 ? .82 : 1, at = (r, z) => [c * r, s * r, z];
    wTube(o, [[...at(1, 0), .17], [...at(1.02, h * .45), .12], [...at(1, h * .82), .1]], 6, (i) => (i === 0 || i === 3 ? WL : WB), k * 1.3);
    wEll(o, at(1, h * .86), [.15, .15, .1], 6, 2, always(WF), k * 1.3); } // the foam crown on each
  return o;
}
// The ward's sheet (radius 1, 1 tall): a curved wall of water joining the columns' lower halves, rippling along its foam lip.
function waterWardSheet() {
  const o = [], N = 20;
  wLathe(o, [[1.1, 0], [1.03, .3], [1, .62]], N, (i, j) => (j === 0 ? WB : WV), (i) => i * .9);
  wLathe(o, [[1, .62], [.96, .68]], N, always(WF), (i) => i * .9);
  return o;
}
// The Tide Crash's pool (radius 1): a disc of water and a foam lip, flat on the floor.
function waterPool() {
  const o = [], N = 12, up = [0, 0, 1];
  for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, p = (r, z, a) => [Math.cos(a) * r, Math.sin(a) * r, z];
    wTri(o, [0, 0, 0], p(.94, 0, a0), p(.94, 0, a1), WB, 0, up, up, up);
    wTri(o, p(.94, 0, a0), p(1.06, .03, a0), p(1.06, .03, a1), WF, i, up, up, up); wTri(o, p(.94, 0, a0), p(1.06, .03, a1), p(.94, 0, a1), WF, i, up, up, up); }
  return o;
}
// Slipstream's wake at the cap (1 tile at scale 1, moving toward +x): two curling ridges of a bow wave running back from her feet,
// foam on their crests, and a scatter of spray drops over them.
function waterWake() {
  const o = [];
  for (const sd of [-1, 1]) { const pts = [[.1, sd * .12], [-.15, sd * .3], [-.45, sd * .46], [-.8, sd * .58]], H = [.2, .24, .18, .1];
    for (let k = 0; k < pts.length - 1; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], h0 = H[k], h1 = H[k + 1], in0 = [x0 - .04, y0 - sd * .09, 0], in1 = [x1 - .04, y1 - sd * .09, 0], out0 = [x0, y0 + sd * .07, 0], out1 = [x1, y1 + sd * .07, 0], c0 = [x0, y0, h0], c1 = [x1, y1, h1], ins = [(x0 + x1) / 2, (y0 + y1) / 2, .03];
      wTri(o, in0, in1, c1, WB, k, null, null, null, ins); wTri(o, in0, c1, c0, WB, k, null, null, null, ins); wTri(o, out0, c0, c1, WF, k, null, null, null, ins); wTri(o, out0, c1, out1, WF, k, null, null, null, ins); } }
  for (let k = 0; k < 6; k++) { const sd = k % 2 ? 1 : -1; wEll(o, [-.2 - k * .1, sd * (.3 + k * .05), .28 - k * .025], [.04, .04, .05], 4, 2, always(WF), k * 2.1); }
  return o;
}
// Storm Hands' crackle round a fist (radius 1): GOURD_STORM.look's `arcs` jagged arcs (one on the low tier) out from its middle,
// each segment a cross of two ribbons (it reads from any side): a wide glow and a narrow core. Turned to a new pose `rate` times a
// second (gourdWaterPlan), so it re-strikes as the 2D crackle does.
function waterCrackle(arcs) {
  const o = [], S = GOURD_STORM.look, n = S.jags, rnd = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let a = 0; a < arcs; a++) { const th = rnd(a * 3 + 1) * TAU, ph = (rnd(a * 3 + 2) - .5) * 1.6; let prev = [Math.cos(th) * .2, Math.sin(th) * .2, Math.sin(ph) * .2];
    for (let j = 1; j <= n; j++) { const f = j / n, t2 = th + (rnd(a * 11 + j) - .5) * 1.3, p2 = ph + (rnd(a * 13 + j) - .5) * 1.1, r = .2 + .8 * f, next = [Math.cos(t2) * Math.cos(p2) * r, Math.sin(t2) * Math.cos(p2) * r, Math.sin(p2) * r + .25 * f];
      for (const [wd, mat] of [[.13, WB], [.045, WL]]) for (const ax of [[0, 0, 1], [0, 1, 0]]) { const d = [next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]]; let q = [d[1] * ax[2] - d[2] * ax[1], d[2] * ax[0] - d[0] * ax[2], d[0] * ax[1] - d[1] * ax[0]]; const m = Math.hypot(...q) || 1; q = q.map((v) => v / m * wd * (1 - f * .4));
        const A = prev.map((v, k) => v + q[k]), B = prev.map((v, k) => v - q[k]), C2 = next.map((v, k) => v - q[k]), D = next.map((v, k) => v + q[k]), nm = ax; wTri(o, A, B, C2, mat, 0, nm, nm, nm); wTri(o, A, C2, D, mat, 0, nm, nm, nm); }
      prev = next; } }
  return o;
}
const freezeMesh = (list) => Float32Array.from(list);
export const GOURD_WATER_MODELS = Object.freeze({ waterFist: freezeMesh(waterFist()), waterColumn: freezeMesh(waterColumn(L.water.fist.bow)), waterPalm: freezeMesh(waterPalm()),
  waterCrown: freezeMesh(waterCrown()), waterVortex: freezeMesh(waterVortex()), waterWard: freezeMesh(waterWard(G.ward.columns, 0)), waterWardB: freezeMesh(waterWard(G.ward.columns, 1)), waterWardSheet: freezeMesh(waterWardSheet()), waterPool: freezeMesh(waterPool()), waterWake: freezeMesh(waterWake()),
  waterCrackle: freezeMesh(waterCrackle(GOURD_STORM.look.arcs)), waterCrackleLow: freezeMesh(waterCrackle(1)) });
export const gourdWaterTriangles = (kind) => (Object.hasOwn(GOURD_WATER_MODELS, kind) ? GOURD_WATER_MODELS[kind].length / WIN / 3 : 0);
// The room close-view.ts reserves for the water (triangles): the largest tier's budget. 1536 = six of the 256-triangle actor
// slots (MODEL_LIMIT.full is 20 of them); every slot's model is at most 256.
export const GOURD_WATER_TRIANGLES = Math.max(...Object.values(L.water.budget));
export const gourdWaterBudget = (tier) => L.water.budget[tier] ?? L.water.budget.low;
// The palettes (rgb 0..1 by material): water and steam, each plain and with the perfect parts' gold; made once.
const rgbOf = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const WATER_PALETTES = Object.freeze([false, true].flatMap((steam) => [false, true].map((gold) => { const P = L.water.palette, base = steam ? P.steam : P.water;
  return Float32Array.from(base.flatMap((h, m) => rgbOf(gold && (m === WL || m === WF) ? P.gold[m === WF ? 0 : 1] : h))); })).concat([Float32Array.from([0, 1, 2, 3, 4].flatMap((m) => rgbOf(m === WL || m === WF ? GOURD_STORM.look.core : GOURD_STORM.look.glow)))])); // [water, water gold, steam, steam gold, Storm Hands' lightning]
const STORM_PALETTE = 4;
const MAT_ALPHA = Float32Array.from(L.water.mats.alpha), MAT_LIT = Float32Array.from(L.water.mats.lit, (b) => (b ? WATER_LIT_ALPHA : 0));
// The slots (fixed, made once; gourdWaterPlan fills the first n each frame). `ground`: z is the floor's height at (x, y) plus
// `lift` (close-view.ts sets it); else z is set here (from her height).
const newSlot = () => ({ kind: "waterFist", x: 0, y: 0, z: 0, lift: 0, ground: true, yaw: 0, pitch: 0, roll: 0, sx: 1, sy: 1, sz: 1, alpha: 1, wave: 0, t: 0, palette: 0 });
export const GOURD_WATER_SLOTS = Object.freeze(Array.from({ length: L.water.slots }, newSlot));
// Writes one slot's model at `offset` in close-view.js?v=r1204-9eb0dc5f7cb5's model vertices (MODEL_FLOATS each: position, normal, colour, alpha):
// scaled (sx, sy, sz; a negative sy mirrors it), rolled (about its x), pitched (about its y: + tips its +x down), turned by yaw, at (x, y, z); its
// vertices above the floor bob by `wave` x their height at phase t. Never past `end` (then the offset comes back unchanged).
export function writeGourdWaterSlot(out, offset, end, S) {
  const m = GOURD_WATER_MODELS[S.kind]; if (!m) return offset;
  const n = m.length / WIN; if (!Number.isSafeInteger(offset) || offset < 0 || offset + n * WATER_FLOATS > Math.min(end, out.length)) return offset;
  if (!Number.isFinite(S.x + S.y + S.z + S.yaw + S.pitch + S.roll + S.sx + S.sy + S.sz + S.alpha + S.wave + S.t) || !(S.alpha > 0)) return offset;
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), cr = Math.cos(S.roll), sr = Math.sin(S.roll), ax = S.sx, ay = S.sy, az = S.sz, X = S.x, Y = S.y, Z = S.z, wave = S.wave, t = S.t;
  const P = WATER_PALETTES[S.palette] || WATER_PALETTES[0], al = Math.min(1, S.alpha), ix = 1 / (ax || 1), iy = 1 / (ay || 1), iz = 1 / (az || 1);
  for (let i = 0; i < m.length; i += WIN) {
    const z0 = m[i + 2], lx = m[i] * ax, ly0 = m[i + 1] * ay, lz0 = (z0 + (wave !== 0 && z0 > 0 ? wave * z0 * Math.sin(m[i + 7] + t) : 0)) * az;
    const ly = ly0 * cr - lz0 * sr, lz = ly0 * sr + lz0 * cr, px = lx * cp + lz * sp, pz = lz * cp - lx * sp; // rolled about its x, then pitched
    let nx = m[i + 3] * ix, ny = m[i + 4] * iy, nz = m[i + 5] * iz; const ry = ny * cr - nz * sr; nz = ny * sr + nz * cr; ny = ry; const qx = nx * cp + nz * sp; nz = nz * cp - nx * sp; nx = qx;
    const len = Math.hypot(nx, ny, nz) || 1, mat = m[i + 6];
    out[offset++] = X + px * cy - ly * sy; out[offset++] = Y + px * sy + ly * cy; out[offset++] = Z + pz;
    out[offset++] = (nx * cy - ny * sy) / len; out[offset++] = (nx * sy + ny * cy) / len; out[offset++] = nz / len;
    out[offset++] = P[mat * 3]; out[offset++] = P[mat * 3 + 1]; out[offset++] = P[mat * 3 + 2]; out[offset++] = MAT_ALPHA[mat] * al + MAT_LIT[mat];
  }
  return offset;
}
// The plan: game.gourd -> the first n slots, in priority order (what is left out on a small budget comes last). Nothing is
// allocated. (hx, hy, hz, hyaw): her feet in Close View's world and her body's yaw.
const PLAN = { n: 0, palette: 0, storm: false, low: false, still: false, beat: 0 }; // storm: Storm Hands is on (its crackle on the fists)
function take(kind, x, y, lift = 0) {
  if (PLAN.n >= GOURD_WATER_SLOTS.length) return null;
  const S = GOURD_WATER_SLOTS[PLAN.n++]; S.kind = kind; S.x = x; S.y = y; S.z = 0; S.lift = lift; S.ground = true; S.yaw = 0; S.pitch = 0; S.roll = 0; S.sx = S.sy = S.sz = 1; S.alpha = 1; S.wave = 0; S.t = 0; S.palette = PLAN.palette; return S;
}
// A fist (and its column) rising from a ripple at (x, y): `size` across, on a column w wide and h tall bowing toward yaw, knuckles
// tipped `pitch`; `pair`: two fists side by side (the crash).
function fistOnColumn(x, y, yaw, size, w, h, pitch, roll, alpha, pair, wave, t) {
  const c = take("waterColumn", x, y); if (!c) return null; c.yaw = yaw; c.sx = c.sy = w; c.sz = Math.max(.01, h); c.alpha = alpha; c.wave = wave; c.t = t;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), top = L.water.fist.bow * w, cp = Math.cos(pitch), sp = Math.sin(pitch), W = WATER_WRIST;
  const wx = (W[0] * cp + W[2] * sp) * size, wz = (W[2] * cp - W[0] * sp) * size; // the wrist's end from the fist's centre, pitched
  let last = null;
  for (let k = 0; k < (pair ? 2 : 1); k++) { const lat = pair ? (k ? .5 : -.5) * L.water.fist.crash.gap * size : 0, fx = top - wx, fy = lat;
    const f = take("waterFist", x + fx * cy - fy * sy, y + fx * sy + fy * cy, h - wz); if (!f) return null; last = f; f.yaw = yaw; f.pitch = pitch; f.roll = pair ? (k ? roll : -roll) : roll; f.sx = f.sy = f.sz = size; f.alpha = alpha; }
  return last;
}
function ripplesToSlots(pool, tw, wv) {
  const F = L.water.fist, Cr = F.crash;
  for (const r of pool) { if (!r.on || r.phase === "run") continue;
    const rise = r.phase === "rise" ? Math.min(1, r.t / G.fist.contact) : 1, fade = r.phase === "fade" ? 1 - r.t / G.fist.fade : 1, sc = Number(r.scale) || 1, al = (r.kind === "own" ? 1 : G.extra.alpha) * Math.max(0, fade);
    const yaw = Math.atan2(r.dy, r.dx), side = (r.crash ? 0 : r.hand * F.side) * sc, x = r.x - Math.sin(yaw) * side, y = r.y + Math.cos(yaw) * side;
    const f = fistOnColumn(x, y, yaw, (r.crash ? Cr.size : F.size) * sc, (r.crash ? Cr.w : F.w) * sc, (r.crash ? Cr.h : F.h) * sc * (.35 + .65 * rise), r.crash ? Cr.pitch : F.pitch, r.crash ? F.roll : -r.hand * F.roll, al, r.crash, wv * .5, tw);
    if (f && PLAN.storm) { const k = take(PLAN.low ? "waterCrackleLow" : "waterCrackle", f.x, f.y, f.lift); if (k) { const b = PLAN.beat + (r.seq | 0) * 7; // Storm Hands: the crackle on this fist, re-struck each beat
      k.sx = k.sy = k.sz = GOURD_STORM.look.r * sc * (r.crash ? 1.9 : 1.6); k.yaw = b * 2.39; k.pitch = (b % 5) * .5 - 1; k.roll = b * 1.31; k.alpha = GOURD_STORM.look.alpha * (PLAN.still ? .6 : 1) * Math.max(.3, al); k.palette = STORM_PALETTE; } } }
}
export function gourdWaterPlan(game, hx, hy, hz, hyaw, now, reduce = false, tier = "balanced") {
  PLAN.n = 0; const K = game?.gourd; if (!K || !Number.isFinite(hx + hy + hz + hyaw + now)) return 0;
  const W = L.water, still = !!reduce || stillOf(game), sec = now / 1000, steam = typeof game.emberScale === "function" && game.emberScale() > 1, base = steam ? 2 : 0;
  const tw = still ? 0 : sec * W.wave.speed, wv = still ? 0 : W.wave.amount; PLAN.palette = base;
  PLAN.storm = gourdStormOn(game, now); PLAN.low = tier === "low"; PLAN.still = still; PLAN.beat = still ? 0 : Math.floor(sec * GOURD_STORM.look.rate);
  // the ward: a ring of columns rising round her feet (gold-crowned in the perfect part)
  const until = Number(game.gourdWardUntil) || 0;
  if (now < until) { const left = (until - now) / G.ward.ms, grow = still ? 1 : Math.min(1, .2 + G.ward.ms * (1 - left) / 1000 / W.ward.grow), s = take("waterWard", hx, hy);
    if (s) { s.sx = s.sy = W.ward.r; s.sz = W.ward.h * grow; s.yaw = still ? 0 : sec * 1.5; s.alpha = Math.min(1, left * 5 + .2); s.wave = wv * .7; s.t = tw; s.palette = base + (now < (Number(game.gourdPerfectUntil) || 0) ? 1 : 0);
      const b = take("waterWardB", hx, hy); if (b) { b.sx = b.sy = W.ward.r; b.sz = s.sz; b.yaw = s.yaw; b.alpha = s.alpha; b.wave = s.wave; b.t = tw; b.palette = s.palette; }
      const w = take("waterWardSheet", hx, hy); if (w) { w.sx = w.sy = W.ward.r; w.sz = s.sz; w.alpha = s.alpha; w.wave = s.wave; w.t = tw; w.palette = s.palette; } } }
  // the Tide Fist: slamming knuckles down with its crown of spray, or punching level along the drag; else gathering over her left shoulder
  const TF = K.tide, T = W.tide;
  if (TF.life > 0) { const f = TF.life / G.tide.life, al = Math.min(1, f * 1.5), yaw = Math.atan2(TF.ay, TF.ax);
    if (TF.punch) { const s = take("waterFist", TF.x, TF.y, T.punch); if (s) { s.yaw = yaw; s.sx = s.sy = s.sz = T.size; s.alpha = al; } }
    else { const s = take("waterFist", TF.x, TF.y, T.drop * (still ? 0 : f) + .54 * T.size); if (s) { s.yaw = yaw; s.pitch = T.pitch; s.sx = s.sy = s.sz = T.size; s.alpha = al; }
      const k = still ? .5 : 1 - f, R = TF.r * (L.tide.shock[0] + L.tide.shock[1] * k) * T.crown.r, c = take("waterCrown", TF.x, TF.y);
      if (c) { c.sx = c.sy = R; c.sz = T.crown.h * (.35 + .65 * Math.min(1, k * 3)) * (1 - k * T.crown.sink); c.alpha = al; c.yaw = .3; c.wave = wv; c.t = tw; } } }
  else { const P = K.press; if (P.on && !P.released && P.tier >= 1 && !P.vortex) {
    const c = Math.max(0, P.held - G.hold.grace), full = K.times.full || 1, f = Math.max(0, Math.min(1, (c - K.times.medium) / Math.max(.05, full - K.times.medium))), A = T.gather.at, cy = Math.cos(hyaw), sy = Math.sin(hyaw);
    const s = take("waterFist", hx + A[0] * cy - A[1] * sy, hy + A[0] * sy + A[1] * cy); if (s) { s.ground = false; s.z = hz + A[2]; s.yaw = hyaw; s.pitch = -Math.PI / 2; s.sx = s.sy = s.sz = T.gather.size[0] + (T.gather.size[1] - T.gather.size[0]) * f; s.alpha = .95; } } }
  // her own fists on their columns
  ripplesToSlots(K.ripples, tw, wv);
  // the clap: two palms rising out of their walls of water and slamming together across the aim
  const CL = K.clap; if (CL.life > 0) { const f = CL.life / G.clap.life, close = still ? 0 : Math.max(0, (f - .5) * 2), nx = -CL.ay, ny = CL.ax, up = still ? 1 : Math.min(1, (1 - f) / W.palm.rise), yaw = Math.atan2(CL.ay, CL.ax);
    for (let sd = -1; sd <= 1; sd += 2) { const d = (sd < 0 ? CL.neg : CL.pos) * close, s = take("waterPalm", CL.x + nx * sd * d, CL.y + ny * sd * d, -(1 - up) * W.palm.h * .8);
      if (s) { s.yaw = yaw - sd * W.palm.cup; s.sx = s.sz = W.palm.h; s.sy = -sd * W.palm.h; s.alpha = (CL.echo ? G.extra.alpha : 1) * Math.min(1, f * 1.6); s.palette = base + (CL.kind === "perfect" ? 1 : 0); s.wave = wv * .4; s.t = tw; } } }
  // the vortex: its swirl turning round the eye, the funnel in it; gold in the clap's perfect band
  const V = K.vortex; if (V.on) { const s = take("waterVortex", V.x, V.y); if (s) { const R = G.vortex.radius, w = typeof game.chargeWindow === "function" ? game.chargeWindow() : 1, Pf = G.clap.perfect, mid = (Pf[0] + Pf[1]) / 2, half = (Pf[1] - Pf[0]) / 2 * w;
    s.sx = s.sy = R * W.vortex.r; s.sz = R * W.vortex.h; s.yaw = still ? 0 : -sec * W.vortex.spin; s.alpha = .95; s.wave = wv * .4; s.t = tw; s.palette = base + (V.age >= mid - half && V.age <= mid + half ? 1 : 0); } }
  // the Tide Crash's pools
  for (const q of K.pools) { if (!q.on) continue; const s = take("waterPool", q.x, q.y, W.pool.lift); if (s) { s.sx = s.sy = G.crash.pool.radius; s.alpha = W.pool.alpha * Math.min(1, q.left / .4); } }
  // the echo and clone fists (fainter, smaller)
  if (W.echoes[tier] !== false) ripplesToSlots(K.extras, tw, wv);
  // Slipstream at the cap: a bow wave and spray at her feet and at two of her last footprints (only while she moves)
  const SL = K.slip; if (W.wakeOn[tier] !== false && SL.max && SL.count > 2) { const N = G.slipstream.trail;
    for (let k = 0; k < W.wake.steps.length; k++) { const j = W.wake.steps[k]; if (j + 1 >= SL.count) break;
      const i = (SL.head - 1 - j + N * 2) % N, i2 = (i - 1 + N) % N, x = SL.trail[i * 2], y = SL.trail[i * 2 + 1], dx = x - SL.trail[i2 * 2], dy = y - SL.trail[i2 * 2 + 1]; if (!(Math.hypot(dx, dy) > .02)) continue;
      const s = take("waterWake", k === 0 ? hx : x, k === 0 ? hy : y); if (s) { s.yaw = Math.atan2(dy, dx); s.sx = s.sy = s.sz = W.wake.size * W.wake.shrink ** k; s.alpha = 1 - k * .25; s.wave = wv * 2; s.t = tw + k; } } }
  return PLAN.n;
}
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
// The water of the gourd: everything in game.gourd (Standard View; Close View's floor through `capture`).
export function drawGourd(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.gourd; if (!K) return;
  const still = stillOf(game), cv = typeof capture?.captureActor === "function", p = game.player, now = Number(game.lastUpdateNow) || 0, steam = typeof game.emberScale === "function" && game.emberScale() > 1; // Ember Form: scalding steam
  ctx.save(); try {
    // Slipstream's trail: faint water at her feet, growing with the stacks; bright at the cap, with a ring as it is reached
    const SL = K.slip; if (SL.n > 0 && SL.count > 1) { const N = G.slipstream.trail, k = SL.k, bright = SL.max, wide = bright && cv ? L.trail.close.wide : 1; // Close View at the cap: wider, its rim heavier (and the wake's models)
      for (let j = 1; j < SL.count; j++) { const i = (SL.head - 1 - j + N * 2) % N, [x, y] = toScreen({ x: SL.trail[i * 2], y: SL.trail[i * 2 + 1] }), f = 1 - j / SL.count;
        ctx.globalAlpha = Math.min(1, (bright ? (cv ? L.trail.close.alpha : L.trail.bright) : L.trail.alpha + L.trail.max * k) * f); ctx.fillStyle = bright ? C.waterLit : C.water; ctx.beginPath(); ctx.ellipse(x, y, s * (.12 + L.trail.grow * k * f) * wide, s * (.05 + .08 * k * f) * wide, 0, 0, 7); ctx.fill();
        if (bright) { ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1, s * L.trail.rim * (cv ? L.trail.close.rim : 1)); ctx.stroke(); } } // at the cap each footprint's rim of foam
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
      if (tier >= 1 && !P.vortex && !cv) { // the Tide Fist gathering (Close View: a model) over her left shoulder (by the spout)
        const sp = gourdSpout(fx, fy - .35 * s, s, p.facing, SPOUT), f = Math.min(1, (c - K.times.medium) / Math.max(.05, full - K.times.medium)); fistShape(ctx, sp.x, sp.y - s * .1, -Math.PI / 2, s * (.14 + .14 * f), .85, steam); }
      ctx.globalAlpha = 1;
    }
    // the ward: water columns round her; the perfect part has a gold rim
    if (now < (Number(game.gourdWardUntil) || 0)) {
      const left = (Number(game.gourdWardUntil) - now) / G.ward.ms, perfect = now < (Number(game.gourdPerfectUntil) || 0), W = L.ward;
      const rim = perfect ? C.perfect : C.foam, grow = Math.min(1, left * 3 + .2), spin = still ? 0 : t * 1.5;
      if (!cv) wardRing(ctx, fx, fy, s, spin, grow, still ? -1 : t, rim, steam); // Close View: a model (GOURD_WATER_MODELS waterWard)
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
        const P = L.clap, edge = CL.kind === "perfect" ? C.perfect : C.foam, al = ctx.globalAlpha * .9;
        if (!cv) palmShape(ctx, hx + CL.ax * Lh * P.at, hy + CL.ay * Lh * P.at * .55, s * P.palm, al, edge, steam, Math.max(1, s * .03)); }
      if (close < P0.burst) { const k = 1 - close / P0.burst; ctx.globalAlpha = k * .9; ctx.fillStyle = C.foam; for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2, d = s * (.2 + .4 * k); ctx.beginPath(); ctx.arc(x + Math.cos(q) * d, y + Math.sin(q) * d * .55 - s * .25, s * .05, 0, 7); ctx.fill(); } } // the burst where they meet
      ctx.globalAlpha = 1; }
    // the Tide Fist
    const TF = K.tide; if (TF.life > 0) { const [x, y] = toScreen(TF), f = TF.life / G.tide.life, T = L.tide, al = Math.min(1, f * 1.5);
      if (!TF.punch) { const k = 1 - f, R = TF.r * s * (T.shock[0] + T.shock[1] * k); ctx.globalAlpha = al * .35; ctx.fillStyle = C.water; ctx.beginPath(); ctx.ellipse(x, y, R, R * .5, 0, 0, 7); ctx.fill(); // the slam's shock on the floor, and its crown of spray
        ctx.globalAlpha = al * .9; ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.ellipse(x, y, R, R * .5, 0, 0, 7); ctx.stroke();
        ctx.fillStyle = C.waterLit; if (!cv) for (let i = 0; i < T.spray; i++) { const q = i / T.spray * Math.PI * 2, d = R * (.75 + .25 * ((i * 7) % 3) / 2), hh = s * T.sprayH * (1 - k * .6); ctx.beginPath(); ctx.ellipse(x + Math.cos(q) * d, y + Math.sin(q) * d * .5 - hh, s * .045, s * .09, 0, 0, 7); ctx.fill(); } }
      const up = TF.punch ? .3 : T.drop * f, fa = TF.punch ? Math.atan2(TF.ay, TF.ax) : Math.PI / 2;
      if (!cv) fistShape(ctx, x, y - s * up, fa, s * T.size, al, steam); ctx.globalAlpha = 1; } // the slam knuckles down onto the floor (Close View: a model and its crown)
    // the water pours from the spout (above her left shoulder) down to each of her fists while it runs out along the ground
    if (!cv) { let first = true; const sp = gourdSpout(fx, fy - .35 * s, s, p.facing, SPOUT);
      for (const r of K.ripples) { if (!r.on || r.phase !== "run") continue; const [x, y] = toScreen(r);
        if (first) { ctx.strokeStyle = steam ? C.steam : C.water; ctx.lineWidth = Math.max(1.5, s * .05); ctx.globalAlpha = .7; first = false; }
        ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.quadraticCurveTo(sp.x + (x - sp.x) * .2, sp.y - s * .25, x, y); ctx.stroke(); }
      ctx.globalAlpha = 1; }
    // ripples and fists (hers, then the echo and clone hands, fainter and smaller)
    for (const pool of [K.ripples, K.extras]) for (const r of pool) { if (!r.on) continue; const [x, y] = toScreen(r), a = Math.atan2(r.dy, r.dx), al = r.kind === "own" ? 1 : G.extra.alpha;
      if (r.phase === "run") { ctx.globalAlpha = .8 * al; ctx.strokeStyle = C.waterLit; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.moveTo(x - Math.cos(a - .5) * s * .3, y - Math.sin(a - .5) * s * .3 * .55); ctx.lineTo(x, y); ctx.lineTo(x - Math.cos(a + .5) * s * .3, y - Math.sin(a + .5) * s * .3 * .55); ctx.stroke(); } // the V-wake
      else { const rise = r.phase === "rise" ? Math.min(1, r.t / G.fist.contact) : 1, fade = r.phase === "fade" ? 1 - r.t / G.fist.fade : 1, rr = s * (r.crash ? L.fist.crash : L.fist.size) * r.scale, h = s * L.fist.rise * rise * (r.crash ? 1.4 : 1) * r.scale;
        const fa = r.crash ? -Math.PI / 2 : Math.cos(a) < 0 ? Math.PI + .5 * -r.hand : -.5 * r.hand; riseRings(ctx, x, y, rr, rise, al * fade); // rising from its ripple, knuckles up and out (the crash's straight up)
        if (cv) continue; // Close View: the fist on its column is a model (GOURD_WATER_MODELS)
        riseColumn(ctx, x, y, h, rr, al * fade, steam); fistShape(ctx, x + r.hand * s * .05, y - h, fa, rr, al * fade, steam); } }
    for (const f of K.splashes) { if (!(f.life > 0)) continue; const [x, y] = toScreen(f), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.2 - .3 * k); ctx.globalAlpha = .55 * k; ctx.strokeStyle = f.kind === "parry" ? C.perfect : C.foam; ctx.lineWidth = Math.max(1.5, s * .05 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } finally { ctx.restore(); }
}
