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
import { BENDERS_GOURD, GOURD_FIND, GOURD_STORM, gourdStormOn } from "./benders-gourd.js?v=r1554-3adee01d4d9e"; // GOURD_STORM: Storm Hands' crackle on the Close View fists
import { soaked, shocked, electrified } from "./cloudfront.js?v=r1554-3adee01d4d9e"; // Soaked foes in Close View (drops and a puddle; the crackle when Shocked or Electrified)
import { GOURD_STATIC, staticCharge, staticField } from "./gourd-static.js?v=r1554-3adee01d4d9e"; // Static Tide: the charge's sparks and Conduit's field (soakToSlots)
import { ellipsoid, curvedTube, part } from "./close-view-mesh.js?v=r1554-3adee01d4d9e"; // Close View: the gourd slung on her back (GOURD_MODELS)
import { bloodWater, BLOOD_WATER } from "./bloodstorm.js?v=r1554-3adee01d4d9e"; // the Bloodstorm (1541): her water blood red, her lightning black and gold (presentation only)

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
    water: "#5ab4e6", waterLit: "#c8ecff", waterDeep: "#1f6fa8", foam: "#f2fbff", ward: "#8fd4ff", perfect: "#ffe7a0", grey: "#8b95a0", teal: "#5fe0d0", white: "#ffffff", flash: "#bff0ff", steam: "#f3e2d6" }),
  // Close View (GOURD_MODELS; close-view.ts writes them at her body's yaw and height, as the Sentinel Rig's harness): model space,
  // x forward (her back is -x), z up, her LEFT -Y. Slung diagonally: the spout above her left shoulder, her right shoulder clear.
  // `script`: the writing painted on the lobes' backs (the real strokes as ribbons on the lathe's facets, `lift` x the lobe's
  // radius off it), each group's column centred at `t` on the axis, its char `size`, `stroke` and the frame's `pad` and `line`
  // (of a char). Six models, each within one 256-triangle actor slot; 1112 in all (budget 1200), reserved in close-view.js?v=r1554-3adee01d4d9e's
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
  // The ward in both views (Tim, after r1204 and r1205: "one cohesive wave, not pieces"): one continuous body of water round her
  // whose wall rises smoothly into curling crests that flow into one another along the rim (the shape: water.waves.ward), turning
  // `spin` rad/s as one. It surges up over `rise` s, stands while the ward holds, then sinks and spreads back into the ground over
  // `collapse` s after it ends. A perfect parry flashes its foam white and pale cyan for `flash` s (never gold). Standard View:
  // radius and height in tiles.
  ward: Object.freeze({ radius: .62, height: .85, spin: 1.4, rise: .12, collapse: .32, flash: .4 }),
  // the water's shapes (tiles): a tap fist `size` across rising `rise` up on its column out of `rings` ripples, the one-two pair
  // `side` apart across the aim and `stagger` along it; the crash's fist; the Tide Fist `size` (Tim: 2.5-3x a tap fist), dropped from
  // `drop`, its shock ring (share of the slam's reach, growing), `spray` droplets `sprayH` high and its surge `surge` x its size
  // behind it; the clap's palms `palm` tall at `at` of each wall's half length, the burst while they are `burst` apart; `echo`: the
  // first Echo's mirror hand `side` x the tap's offset out on the other side, the second's fist falling from `above` tiles
  fist: Object.freeze({ size: .26, crash: .34, rise: .42, side: .38, stagger: .12, wrist: Object.freeze([.9, .38]), knuckle: .36, drips: 3, ripple: Object.freeze({ rings: 2, r0: .9, grow: 1.1, alpha: .8 }) }),
  tide: Object.freeze({ size: .72, drop: .7, shock: Object.freeze([.55, .5]), spray: 10, sprayH: .22, surge: 1.6, lean: .6 }),
  echo: Object.freeze({ side: 1.5, above: 1.1 }),
  clap: Object.freeze({ palm: .5, at: 0, burst: .25 }),
  ring: Object.freeze({ radius: .55, faint: .16, lit: .7 }),
  // Slipstream (Tim, after r1204: a readable water wake that grows with the stacks): Standard View's ribbon `width` [none, the cap]
  // (tiles each side), `alpha` [low, cap], its foam rim, crest `flicks` at the cap, spray past a `turn` (rad) between strides, the
  // bow wave `bow` and the slip-through ring `ring` at her feet at the cap
  trail: Object.freeze({ width: Object.freeze([.06, .2]), alpha: Object.freeze([.35, .85]), rim: .025, flicks: 4, turn: .35, bow: .34, ring: .42, heel: .18 }),
  // Close View's water as real models (GOURD_WATER_MODELS; Tim, after r1202 and r1204): written by close-view.ts from a fixed pool
  // of `slots` records into its own reserved room (GOURD_WATER_TRIANGLES, the largest `budget`), outside the actor cap, in the
  // priority order of the plan (the ward, the Tide Fist, her own fists, the clap, the vortex, the pools, the echo fists, then
  // Slipstream); a slot that would pass the tier's `budget` (triangles) is left out with all after it. `echoes`/`wakeOn`: written on
  // that tier (Slipstream's cap always). Model units are tiles, x forward, z up, her left -y. Materials (`mats`, by index): the
  // water's body, its lit streaks, the foam, the deep core and a thin veil; `alpha` each (below 1 the model program dithers it:
  // see-through), `lit`: lit from within (it reads in a dark room). `palette`: water, Ember Form's steam, the gold the clap's and
  // vortex's perfect parts take, and the ward's `flash` (a perfect parry: white and pale cyan).
  // `slots` holds the most the plan can ask for at once (tests/gourd-water-models.test.ts asserts it). The budget rose with the wave pass's
  // fuller fists (Tim: "the hands don't look good"): 2048 = eight 256-triangle actor slots of the twenty the creatures have.
  water: Object.freeze({
    slots: 56, budget: Object.freeze({ full: 2048, balanced: 1536, low: 768 }), echoes: Object.freeze({ full: true, balanced: true, low: false }), wakeOn: Object.freeze({ full: true, balanced: true, low: true }),
    mats: Object.freeze({ alpha: Object.freeze([1, 1, 1, 1, 1]), lit: Object.freeze([false, true, true, false, true]) }),
    palette: Object.freeze({ water: Object.freeze(["#5ab4e6", "#c8ecff", "#f2fbff", "#1f6fa8", "#9fdcff"]), steam: Object.freeze(["#e8d6ca", "#fbf3ee", "#ffffff", "#9a8a80", "#f4e9e2"]), gold: Object.freeze(["#ffe7a0", "#fff3cf"]),
      flash: Object.freeze(["#9fe2ff", "#ffffff", "#ffffff", "#5ab4e6", "#d6f4ff"]), echo: Object.freeze(["#93d3f4", "#e2f6ff", "#ffffff", "#4f97c8", "#c6ecff"]) }), // echo: the Echo and clone copies, paler (fainter by colour, not dither)
    // The model program dithers anything under alpha 1 into a screen door (it read as chain mail): a slot is drawn solid down to
    // `solid`, and only the last of a fade (below it) dissolves; the water leaves by sinking and shrinking instead
    solid: .35,
    wave: Object.freeze({ amount: .12, speed: 9 }), // the bob (x the height) of what stands, still with reduced motion
    // a tap fist (`size` tiles across; knuckles tipped `pitch` rad up from level, turned `turn` rad out to show its side, rolled `roll`)
    // on a column `w` wide at the floor, `h` tall, bowing `bow` x w toward the foe; the one-two pair `side` apart across the aim and
    // `stagger` along it; the crash: two fists `gap` x size apart on a wider column, knuckles up
    fist: Object.freeze({ size: .54, pitch: -1.05, turn: .55, roll: .3, w: .22, h: .55, bow: 1.4, side: .32, stagger: .14, crash: Object.freeze({ size: .54, gap: .62, w: .3, h: .86, pitch: -1.35 }) }),
    // the Tide Fist (`size` across: 2.8x a tap fist) driving in down-forward at `pitch` (the slam) or level `punch` up (the drag),
    // arriving over the first `arrive` of its life from `travel` tiles back, its knuckles `ahead` x size short of the mark; its surge
    // behind it [length, radius] x size; its splash crown (`r`: radius x the slam's shock, `h` tall, sinking as it spreads); the
    // fist gathering over her left shoulder while held (`gather`: [forward, left (-), up] from her feet, size from [0] to [1]).
    // Thrown (Tim: "cohesive", out of her hand): it leaves the gathered fist's place, knuckles tipping from `gather.pitch`, and
    // flies to the mark over the first `arrive` of its life, accelerating (`ease`: the power of its progress) along an arc
    // `arc` [slam, punch] tiles high at its middle, swelling from the gathered size to `size`, its surge streaming back toward her;
    // landed, it shrinks by `sink[0]` and sinks `sink[1]` tiles into its crown as it goes
    tide: Object.freeze({ size: 1.5, pitch: .7, punch: .8, arrive: .3, ease: 1.6, arc: Object.freeze([.55, .15]), ahead: .35, sink: Object.freeze([.55, .6]), surge: Object.freeze([.5, .34]), crown: Object.freeze({ r: .7, h: .7, sink: .5 }), gather: Object.freeze({ at: Object.freeze([0, -.26, 1.56]), size: Object.freeze([.18, .36]), pitch: -1.2 }) }),
    // the Echo copies (fainter: `alpha`, Close View's own; G.extra.alpha's .55 dithered them into a mesh): the first a mirror hand `side` tiles out on the other side; the second a fist
    // `aboveScale` x a tap's size falling knuckles down (`pitch`) from `above` tiles onto the mark, its surge trailing up behind
    echo: Object.freeze({ alpha: .82, side: .5, above: 1.5, aboveScale: 1.1, pitch: 1.25 }),
    // the clap's palms (`h` tall) rising out of their walls over the first `rise` of the clap, turned `cup` rad in toward each other
    // ahead (they read from behind her, not edge on); the splash where they meet (`burst` radius, `burstH` tall)
    palm: Object.freeze({ h: 1.3, rise: .3, cup: .45, burst: .55, burstH: .5 }),
    // its bowl and funnel: radius `r` x G.vortex.radius, `h` x that tall, `spin` rad/s; `crests` riding its lip (heights, half width)
    vortex: Object.freeze({ r: .82, h: .5, spin: 2.6, crests: 6, heights: Object.freeze([.42, .3, .38, .26, .4, .33]), crestW: .13,
      // its end at the clap (G.clap.life): over the first `collapse` of the clap it falls in on itself (radius to `inR`, height to
      // `inH`, turning `inSpin` x faster); then a crown of crests bursts out of the eye (radius `burst` [from, to] x G.vortex.radius,
      // `burstH` tall) round a geyser shooting up out of the eye and falling back (`spout`: [root radius, height] tiles). It sinks
      // (inH) more than it narrows (inR): squeezed to a point its crests crossed into a spiky knot
      collapse: .5, flatH: .7, inR: .42, inH: .05, inSpin: 3, burst: Object.freeze([.12, .62]), burstH: 1.1, spout: Object.freeze([.55, 1.7]) }),
    // the ward: radius, height (tiles), turning `spin`; its wall `wall` of the height, the crests above (heights, half width) and
    // the splash ring it collapses into (`splashH` tall)
    ward: Object.freeze({ r: .64, h: .95, spin: 1.4, crests: 6, sink: .3 }), // sink: how far it spreads as it sinks into the floor
    // One continuous wave round a ring (waveArc): `copies` identical arcs of `per` crests (heights relative), each column's profile
    // rising from the floor at radius `base` up to the rim at `wall`, the crests `rise` higher, its top turning over by `trough`
    // (between crests) to `curl` (at a crest, radians) toward `dir` (+1 outward, -1 inward), its lip swept `lean` rad along the
    // ring as it curls (the crests flow into one another); `cols` x `rows` (the low tier's `low`), the rows finer toward the lip
    // (`fine`); materials by row from the base (deep) up to the lip (foam). Every arc is at most 256 triangles.
    waves: Object.freeze({
      ward: Object.freeze({ copies: 3, per: 2, heights: Object.freeze([1, .74]), base: 1.02, wall: .5, rise: .42, trough: .55, curl: 3.6, dir: 1, lean: .32, shape: .7, from: .5, tight: 1.1, lip: 1.2, cols: 16, rows: 8, low: Object.freeze([8, 5]), fine: .62, mats: Object.freeze([3, 0, 0, 0, 0, 1, 1, 2]) }),
      vortex: Object.freeze({ copies: 3, per: 2, heights: Object.freeze([1, .78]), base: 1, wall: .44, rise: .42, trough: .5, curl: 3.6, dir: -1, lean: .55, shape: .7, from: .5, tight: 1.1, lip: 1.2, cols: 14, rows: 8, low: Object.freeze([8, 5]), fine: .62, mats: Object.freeze([3, 0, 0, 0, 1, 1, 2, 2]) }) }),
    // Riptide (a perfect parry; G.riptide.ms): her fists in the flash's white and pale cyan and a current of crests turning round her
    // feet against the ward's way (`ring` radius, `h` tall, `spin` rad/s; the Slipstream cue's crests)
    riptide: Object.freeze({ ring: .62, h: .2, spin: -4, alpha: .9 }),
    // Soaked foes (cloudfront.ts soaked; at most `max`): drops streaming off them from `top` tiles up (`fall` falls a second) and a
    // puddle `puddle` tiles round at their feet; Shocked or Electrified too, Storm Hands' crackle on them (`crackle` x its radius)
    soak: Object.freeze({ max: 4, top: .9, fall: 1.4, puddle: .42, alpha: .9, crackle: 1.3, staticSpark: Object.freeze([.4, 1]), staticField: .5 }), // staticSpark/staticField: Static Tide's sparks and Conduit's field (soakToSlots)
    // Close View stands actors at y + .82, the rules' centre is y + .45 (moonbeam-view.ts MOONBEAM_CLOSE_VIEW_DY): close-view.ts
    // moves what the plan places at rule positions this far in y, so the water lands on the foes and rises round her
    closeDy: .37,
    pool: Object.freeze({ lift: .015, alpha: .8, crests: 6, heights: Object.freeze([.16, .1, .14, .09, .15, .12]), crestW: .14 }), // the Tide Crash's pool: a water disc, a foam lip, small crests round it
    // Slipstream: the ribbon `width` [none, all the stacks] (tiles each side), x `capWide` at the cap, growing `spread` a step back,
    // `taper` at her heels, starting `heel` tiles behind her feet; its `rise` (tiles) and `alpha` [low, cap]; only while she moves
    // (`minMove` tiles over the trail); `flicks` crests at its edges (`flick` tall); spray past a `turn` (rad) between strides (`spray`
    // across); at the cap the bow wave (`bow` x waterWake) and the slip-through cue: `crests` chasing round her feet (`ring` radius,
    // `ringH` tall, `ringSpin` rad/s)
    // (`alpha` above .97: the model program draws every pixel, no dither; the stacks show in its width and rise)
    slip: Object.freeze({ width: Object.freeze([.09, .2]), capWide: 1.35, spread: .08, taper: .45, heel: .2, rise: .05, alpha: Object.freeze([.975, 1]), minMove: .12, flicks: 4, flick: .3, turn: .35, spray: .4,
      bow: .45, crests: 5, heights: Object.freeze([.5, .35, .45, .3, .4]), crestW: .22, ring: .5, ringH: .28, ringSpin: 3 }),
  }),
});
const L = GOURD_LOOK, G = BENDERS_GOURD;
// The Standard View colours this frame: the gourd's own, or (the Bloodstorm on) its water in blood (bloodstorm.ts BLOOD_WATER.gourd).
// Set by drawGourd each frame (the slung gourd's spout and the arms' water ring read the last frame's: presentation only).
const GOURD_BLOOD_COLORS = Object.freeze({ ...L.colors, ...BLOOD_WATER.gourd });
let C = L.colors;
export function gourdWaterColors(game) { C = bloodWater(game) ? GOURD_BLOOD_COLORS : L.colors; return C; }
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
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < sides; i++) { const i1 = (i + 1) % sides, a = rings[k][i], b = rings[k][i1], c = rings[k + 1][i1], d = rings[k + 1][i], m = mat(i, k, a[1]);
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
const up3 = Object.freeze([0, 0, 1]);
// A clenched fist of water (1 tile across at scale 1), knuckles toward +x, its thumb on +y (a negative sy makes the other hand),
// the wrist running back (-x) to WATER_WRIST: the rounded back of the hand, four curled fingers (each its own roll, the middle two
// a little forward), four foam knuckles on the ridge, the thumb wrapped across the front of the fingers, a wrist that flows into
// whatever carries it (a column, a surge), and drips hanging under it.
const WATER_WRIST = Object.freeze([-.72, 0, -.06]);
function waterFist() {
  const o = [], lit = (r, k = .45) => (i, j, n) => (n[2] * r > k ? WL : WB); // light on what faces up, the body under it: bands, never stripes
  wEll(o, [-.02, 0, .02], [.36, .48, .33], 8, 4, lit(.33)); // the back of the hand (its top catches the light)
  for (let k = 0; k < 4; k++) { const y = (k - 1.5) * .235, fwd = k === 1 || k === 2 ? .03 : 0;
    wEll(o, [.3 + fwd, y, -.09], [.18, .112, .2], 6, 3, lit(.2, .55)); // the curled fingers
    wEll(o, [.35 + fwd, y, .16], [.12, .1, .09], 4, 2, always(WF)); } // the knuckles (foam)
  wEll(o, [.04, .36, -.06], [.16, .12, .14], 6, 2, always(WB)); // the thumb's root
  wTube(o, [[.1, .38, -.17, .09], [.42, .14, -.27, .07]], 5, (i, k, n) => (n[2] > .3 ? WL : WB), 0, [.5, .06, -.27], WF); // the thumb across the fingers
  wTube(o, [[-.24, 0, -.02, .27], [-.5, 0, -.05, .23], [...WATER_WRIST, .22]], 8, (i, k, n) => (n[2] > .5 ? WL : WB), 0, [WATER_WRIST[0] - .12, 0, WATER_WRIST[2]], WB); // the wrist, its end closed (open, a big fist seen from behind was a bottle's mouth)
  [[.12, -.22, -.44, .05]].forEach(([x, y, z, r], k) => wEll(o, [x, y, z], [r * .8, r * .8, r * 1.3], 4, 2, always(WF), k * 2.3)); // drips
  return o;
}
// The column a tap fist rises on: from a foam skirt on the floor (radius 1 at scale 1) up to z 1, tapering and bowing forward by
// `bow` (x its width) toward the top; streaks lit on two sides. Its top is at (bow, 0, 1) in its own units.
function waterColumn(bow) {
  const o = [], N = 10, Z = [0, .3, .6, .85, 1], R = [1, .72, .58, .55, .62], X = Z.map((z) => bow * z * z);
  wTube(o, Z.map((z, k) => [X[k], 0, z, R[k]]), N, (i, k, n) => (k === Z.length - 2 || n[2] > .3 ? WL : WB), 0, [X.at(-1), 0, 1.12], WL); // its top closed under the wrist // lit toward the wrist (a deep root band read as dark shards)
  for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, p = (r, z, a) => [Math.cos(a) * r, Math.sin(a) * r, z];
    wTri(o, p(1, .06, a0), p(1.75, .01, a0), p(1.75, .01, a1), WF, i, up3, up3, up3); wTri(o, p(1, .06, a0), p(1.75, .01, a1), p(1, .06, a1), WF, i, up3, up3, up3); }
  return o;
}
// A surge (1 long toward -x, radius 1 at its head): the water a big fist drives ahead of it, tapering back to a tail, foam
// streaks running down its flanks and a foam lip round its head.
function waterSurge() {
  const o = [], X = [-1, -.85, -.6, -.3, 0], R = [.1, .34, .58, .82, 1], Z = [.26, .2, .12, .04, 0]; // tail to head; the head closed by a dome into the fist (open, it showed a hollow ring from behind)
  wTube(o, X.map((x, k) => [x, 0, Z[k], R[k]]), 10, (i, k, n) => (n[2] > .35 ? WL : WB), 0, [.42, 0, 0], WB); // no foam band (a white band round it read as a party hat)
  return o;
}
// A wave crest (the ward's, the vortex's, the pool's, Slipstream's): rooted at `base` (x, y, z) on a ring, rising `h` and curling
// over along `dir` (unit, horizontal: out from the ring or along it), `w` its half width across, a hooked lip of three segments
// (30 triangles; the foam claws off its tip are optional).
function crest(o, base, dir, h, w, ph, claws = false) { // claws: the three foam claws (off everywhere since the refinement passes: flat white triangles read as paper scraps)
  // its profile (u along dir, z up): up the back from the root, then a spiral round the curl's eye, over the top and hooking down
  // and in, narrowing to a lip; each point's normal faces out of the curl. Root wide, the lip narrow: a breaking wave, not a sheet.
  const side = [-dir[1], dir[0], 0], at = (u, z) => [base[0] + dir[0] * u, base[1] + dir[1] * u, base[2] + z], cu = h * .16, cz = h * .66;
  const P = [[0, 0, -1, .2, w, .06], [-h * .03, h * .38, -1, .1, w * .92, .055]];
  for (const [th, r, hw] of CREST_CURL) P.push([cu + Math.cos(th) * r * h, cz + Math.sin(th) * r * h, Math.cos(th), Math.sin(th), w * hw, .05 * r / .34 + .012]);
  const ring = P.map(([u, z, nu, nz, hw, t]) => { const c = at(u, z), n = [dir[0] * nu, dir[1] * nu, nz], f = [c[0] + n[0] * t, c[1] + n[1] * t, c[2] + n[2] * t], b = [c[0] - n[0] * t, c[1] - n[1] * t, c[2] - n[2] * t];
    return [[f[0] - side[0] * hw, f[1] - side[1] * hw, f[2]], [f[0] + side[0] * hw, f[1] + side[1] * hw, f[2]], [b[0] + side[0] * hw, b[1] + side[1] * hw, b[2]], [b[0] - side[0] * hw, b[1] - side[1] * hw, b[2]], n]; });
  const last = ring.length - 2;
  for (let k = 0; k <= last; k++) { const A = ring[k], B = ring[k + 1], outer = k >= last - 1 ? WF : k >= 2 ? WL : WB, inner = k >= last ? WF : WD, nb = A[4].map((v) => -v), nb2 = B[4].map((v) => -v);
    wTri(o, A[0], A[1], B[1], outer, ph, A[4], A[4], B[4]); wTri(o, A[0], B[1], B[0], outer, ph, A[4], B[4], B[4]); // its outside, foam over the lip
    wTri(o, A[3], A[2], B[2], inner, ph, nb, nb, nb2); wTri(o, A[3], B[2], B[3], inner, ph, nb, nb2, nb2); } // the hollow under the curl
  const T = ring.at(-1), tip = [(T[0][0] + T[2][0]) / 2, (T[0][1] + T[2][1]) / 2, (T[0][2] + T[2][2]) / 2], ctr = at(cu, cz);
  if (claws) for (let c = -1; c <= 1; c++) { const cl = [tip[0] + dir[0] * h * .06 + side[0] * w * .6 * c, tip[1] + dir[1] * h * .06 + side[1] * w * .6 * c, tip[2] - h * (.16 + .06 * Math.abs(c))];
    const a = [tip[0] + side[0] * w * .2 * (c - .5), tip[1] + side[1] * w * .2 * (c - .5), tip[2]], b = [tip[0] + side[0] * w * .2 * (c + .5), tip[1] + side[1] * w * .2 * (c + .5), tip[2]];
    wTri(o, a, b, cl, WF, ph, null, null, null, ctr); } // the foam claws flung off its lip
}
// The curl's spiral: [angle round its eye, radius (of h), half width (of w)] from the back, over the top, hooking down and in.
const CREST_CURL = Object.freeze([[Math.PI * .95, .34, .85], [Math.PI * .7, .36, .72], [Math.PI * .45, .34, .58], [Math.PI * .2, .29, .44], [-Math.PI * .05, .22, .32], [-Math.PI * .35, .14, .2]]);
// A ring of `n` crests (radius 1) from `k0` stepping by `step`: rooted at height z0, heights `hs` (cycled), curling `out` from the
// ring or along it (the vortex's, travelling as it turns), half width w.
function crestRing(o, n, k0, step, z0, hs, out, w) {
  for (let k = k0; k < n; k += step) { const a = k / n * TAU, c = Math.cos(a), s = Math.sin(a), d = out ? [c, s] : [-s, c];
    crest(o, [c * (out ? .98 : 1), s * (out ? .98 : 1), z0], d, hs[k % hs.length], w, k * 1.7); }
}
// One arc of a continuous wave round the vertical axis (waveArc; L.water.waves): 1/`copies` of the ring holding `per` crests, so
// `copies` of it turned by TAU/copies close the ring seamlessly (each column's profile depends only on its place in a crest, and
// the arc's ends are troughs). Each column is a turtle path in (radius, height): up the wall from the floor, then turning over
// toward `dir`, a little at the troughs (the rim's rounded lip) and a full hook at the crests; the lip also sweeps along the ring
// (`lean`) so each crest leans into the next. One sheet with smooth normals: deep at the base, lit higher, foam on the lip and all
// along the rim line, nothing apart from it.
const WAVE_SUB = 12; // turtle steps per row (build time only)
function waveArc(S, cols, rows) {
  const o = [], span = TAU / S.copies, P = [];
  for (let i = 0; i <= cols; i++) { const a = i / cols * span, f = a / span * S.per, k = Math.min(S.per - 1, Math.floor(f)), u = f - k;
    const c = Math.sin(Math.PI * u ** S.shape) ** 2, H = S.heights[k % S.heights.length], top = S.wall + S.rise * H * c, len = top + S.rise * H * c * S.lip + .04, turn = S.trough + (S.curl - S.trough) * c;
    const col = []; let r = S.base, z = 0;
    for (let j = 0; j <= rows; j++) { const v = j / rows;
      if (j > 0) for (let q = 1; q <= WAVE_SUB; q++) { const v0 = (j - 1 + (q - 1) / WAVE_SUB) / rows, v1 = (j - 1 + q / WAVE_SUB) / rows, ds = len * (v1 ** S.fine - v0 ** S.fine), vm = (v0 + v1) / 2;
        const T = turn * Math.min(1, Math.max(0, (vm - S.from) / (1 - S.from)) ** S.tight), th = Math.PI / 2 - T; r += S.dir * Math.cos(th) * ds; z += Math.sin(th) * ds; }
      const aa = a + S.lean * c * Math.max(0, (v - S.from) / (1 - S.from)) ** 2 * (S.dir > 0 ? 1 : -1);
      col.push([Math.cos(aa) * r, Math.sin(aa) * r, Math.max(0, z), u, k]); }
    P.push(col); }
  // smooth normals from the grid (across the columns and along each one), pointing away from the hollow of the curl
  const N = P.map((col, i) => col.map((p, j) => { const A = P[Math.max(0, i - 1)][j], B = P[Math.min(cols, i + 1)][j], C = col[Math.max(0, j - 1)], D = col[Math.min(rows, j + 1)];
    const tx = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], ty = [D[0] - C[0], D[1] - C[1], D[2] - C[2]]; let n = [tx[1] * ty[2] - tx[2] * ty[1], tx[2] * ty[0] - tx[0] * ty[2], tx[0] * ty[1] - tx[1] * ty[0]];
    if ((n[0] * p[0] + n[1] * p[1]) * S.dir < 0) n = n.map((q) => -q); return n; }));
  const mat = (j) => S.mats[Math.min(S.mats.length - 1, Math.floor(j / rows * S.mats.length))];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a0 = P[i][j], b0 = P[i + 1][j], c0 = P[i + 1][j + 1], d0 = P[i][j + 1], m = mat(j), ph = (i / cols) * S.per * TAU;
    wTri(o, a0, b0, c0, m, ph, N[i][j], N[i + 1][j], N[i + 1][j + 1]); wTri(o, a0, c0, d0, m, ph, N[i][j], N[i + 1][j + 1], N[i][j + 1]); }
  return o;
}
// The vortex's bowl (radius 1, 1 tall; its rim is waveArc's L.water.waves.vortex, turning with it): the slope down into the eye,
// three foam bands spiralling down it, a funnel in the eye.
function waterVortex() {
  const o = [], N = 12, prof = [[.98, .36], [.8, .3], [.55, .18], [.3, .07], [.12, .02]];
  wLathe(o, prof, N, (i, j) => (j === 0 ? WB : j === 3 ? WD : WV), (i) => i * .9);
  wLathe(o, [[.2, 0], [.15, .22], [.09, .42], [.04, .56], [0, .62]], 8, (i, j) => (j === 0 ? WD : j < 3 ? WB : WL), (i) => i * 1.3); // the swirl's spire in the eye (a flared funnel read as a lampshade over the foe)
  const on = (u, a) => { const f = u * 3, j = Math.min(2, Math.floor(f)), v = f - j, r = prof[j][0] + (prof[j + 1][0] - prof[j][0]) * v, z = prof[j][1] + (prof[j + 1][1] - prof[j][1]) * v + .015; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  for (let arm = 0; arm < 3; arm++) for (let k = 0; k < 8; k++) { const u0 = k / 8, u1 = (k + 1) / 8, a0 = arm * TAU / 3 + u0 * 1.8, a1 = arm * TAU / 3 + u1 * 1.8, w = .07;
    const p0 = on(u0, a0), p1 = on(u1, a1), q0 = on(Math.max(0, u0 - w), a0 + .2), q1 = on(Math.max(0, u1 - w), a1 + .2);
    wTri(o, p0, p1, q1, WF, arm, null, null, null, [0, 0, .3]); wTri(o, p0, q1, q0, WF, arm, null, null, null, [0, 0, .3]); }
  return o;
}
// The clap's palm (1 tall): face toward +y, fingers up and a little cupped toward the other hand, foam fingertips and rim, the heel on
// a forearm rising off its wall of water, drips off the fingers.
function waterPalm() {
  const o = [];
  wEll(o, [0, 0, .44], [.34, .11, .32], 8, 3, (i, j, n) => (Math.abs(n[1]) * .11 < .3 ? WF : n[2] * .32 > .4 ? WL : WB)); // the palm (its rim foam)
  for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .15, top = .98 - Math.abs(k - 1.5) * .07;
    wTube(o, [[x, 0, .62, .075], [x * 1.06, .04, top - .18, .066], [x * 1.1, .1, top - .06, .056]], 4, always(WB), 0, [x * 1.12, .14, top], WF); }
  wTube(o, [[.27, 0, .36, .07], [.38, .06, .52, .06]], 4, always(WL), 0, [.44, .12, .62], WF); // the thumb
  wTube(o, [[0, 0, 0, .22], [0, 0, .18, .16], [0, 0, .32, .2]], 6, (i, k, n) => (n[2] > .3 ? WL : WB)); // the forearm out of the wall of water
  for (let i = 0; i < 6; i++) { const a0 = i / 6 * TAU, a1 = (i + 1) / 6 * TAU, p = (r, z, a) => [Math.cos(a) * r, Math.sin(a) * r, z];
    wTri(o, p(.22, .05, a0), p(.42, .01, a0), p(.42, .01, a1), WF, i, up3, up3, up3); wTri(o, p(.22, .05, a0), p(.42, .01, a1), p(.22, .05, a1), WF, i, up3, up3, up3); }
  [[-.18, .08, .55], [.15, .1, .62]].forEach(([x, y, z], k) => wEll(o, [x, y, z], [.035, .035, .05], 4, 2, always(WF), k * 2.1)); // drips
  return o;
}
// The Tide Fist's splash crown (radius 1, 1 tall): a band of water flaring up and out, its lip foam, ten foam spikes off the lip.
function waterCrown() {
  // one sheet flaring up and out and turning over at the lip, scalloped into `lobes` crests (taller at a crest): a splash that
  // reads as a single body of water, not spikes (Tim: "cohesive structures")
  const o = [], N = 18, lobes = 6, prof = [[.78, 0], [.84, .2], [.94, .42], [1.08, .62], [1.24, .76], [1.36, .78], [1.44, .7], [1.46, .6]], B = prof.length;
  const at = (i, j) => { const a = i / N * TAU, c = .5 + .5 * Math.cos(a * lobes), [r, z] = prof[j], f = j / (B - 1), k = 1 + .32 * c * f; return [Math.cos(a) * r * (1 + .06 * c * f), Math.sin(a) * r * (1 + .06 * c * f), z * k]; };
  const nrm = (i, j) => { const a = i / N * TAU, q = prof[Math.max(0, j - 1)], w = prof[Math.min(B - 1, j + 1)], nr = w[1] - q[1], nz = -(w[0] - q[0]); return [Math.cos(a) * nr, Math.sin(a) * nr, nz]; };
  for (let j = 0; j < B - 1; j++) { const m = j < 2 ? WD : j < 4 ? WB : j < 6 ? WL : WF;
    for (let i = 0; i < N; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      wTri(o, a, b, c, m, i * 1.3, nrm(i, j), nrm(i + 1, j), nrm(i + 1, j + 1)); wTri(o, a, c, d, m, i * 1.3, nrm(i, j), nrm(i + 1, j + 1), nrm(i, j + 1)); } }
  return o;
}
// The Tide Crash's pool (radius 1): a disc of water, a foam lip and small crests curling out round its rim.
function waterPool() {
  const o = [], N = 20, P = L.water.pool; // 20 round (12 read as a plate's octagon)
  for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, p = (r, z, a) => [Math.cos(a) * r, Math.sin(a) * r, z];
    wTri(o, [0, 0, 0], p(.94, 0, a0), p(.94, 0, a1), WB, 0, up3, up3, up3);
    wTri(o, p(.94, 0, a0), p(1.06, .03, a0), p(1.06, .03, a1), WF, i, up3, up3, up3); wTri(o, p(.94, 0, a0), p(1.06, .03, a1), p(.94, 0, a1), WF, i, up3, up3, up3); }
  crestRing(o, P.crests, 0, 1, 0, P.heights, true, P.crestW);
  return o;
}
// Slipstream at the cap: a bow wave at her feet (moving toward +x), two curling ridges running back, foam on their crests, spray.
function waterWake() {
  const o = [];
  for (const sd of [-1, 1]) { const pts = [[.1, sd * .12], [-.15, sd * .3], [-.45, sd * .46], [-.8, sd * .58]], H = [.2, .24, .18, .1];
    for (let k = 0; k < pts.length - 1; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], h0 = H[k], h1 = H[k + 1], in0 = [x0 - .04, y0 - sd * .09, 0], in1 = [x1 - .04, y1 - sd * .09, 0], out0 = [x0, y0 + sd * .07, 0], out1 = [x1, y1 + sd * .07, 0], c0 = [x0, y0, h0], c1 = [x1, y1, h1], ins = [(x0 + x1) / 2, (y0 + y1) / 2, .03];
      wTri(o, in0, in1, c1, WB, k, null, null, null, ins); wTri(o, in0, c1, c0, WB, k, null, null, null, ins); wTri(o, out0, c0, c1, WF, k, null, null, null, ins); wTri(o, out0, c1, out1, WF, k, null, null, null, ins); } }
  for (let k = 0; k < 6; k++) { const sd = k % 2 ? 1 : -1; wEll(o, [-.2 - k * .1, sd * (.3 + k * .05), .28 - k * .025], [.04, .04, .05], 4, 2, always(WF), k * 2.1); }
  return o;
}
// One crest flick (Slipstream's, beside her trail): a single small crest curling out to +y, 1 at scale 1.
function waterFlick() { const o = []; crest(o, [0, 0, 0], [0, 1], .8, .45, 0); return o; }
// Spray thrown up as she turns (1 at scale 1, thrown toward +y): a fan of drops and two foam sheets.
function waterSpray() {
  const o = [];
  for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 1.6, r = .35 + (k % 3) * .18; wEll(o, [Math.sin(a) * r * .8, Math.cos(a) * r, .15 + (k % 2) * .22 + r * .3], [.05, .05, .07], 5, 3, always(k % 3 ? WL : WF), k * 1.3); } // drops, no sheets
  return o;
}
// The slip-through cue (radius 1, low): small crests chasing round her feet while she can pass through foes.
function waterSlipRing() { const o = [], S = L.water.slip; crestRing(o, S.crests, 0, 1, 0, S.heights, false, S.crestW); return o; }
// Storm Hands' crackle round a fist (radius 1): GOURD_STORM.look's `arcs` jagged arcs (one on the low tier) out from its middle,
// each segment a cross of two ribbons (it reads from any side): a wide glow and a narrow core. Turned to a new pose `rate` times a
// second (gourdWaterPlan), so it re-strikes as the 2D crackle does.
// a strand's half width and material: a thin glow lit from within (the veil, Storm Hands' blue) round a white-hot core (foam: the
// palette's core). Both lit: an unlit glow shaded into pale blue sticks, not lightning.
const CRACKLE_STRANDS = Object.freeze([Object.freeze([.07, WV]), Object.freeze([.026, WF])]);
function waterCrackle(arcs) {
  const o = [], S = GOURD_STORM.look, n = S.jags * 2, /* twice the 2D crackle's jags: four straight strokes read as sticks */ rnd = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let a = 0; a < arcs; a++) { const th = rnd(a * 3 + 1) * TAU, ph = (rnd(a * 3 + 2) - .5) * 1.6; let prev = [Math.cos(th) * .2, Math.sin(th) * .2, Math.sin(ph) * .2];
    for (let j = 1; j <= n; j++) { const f = j / n, t2 = th + (rnd(a * 11 + j) - .5) * 1.3, p2 = ph + (rnd(a * 13 + j) - .5) * 1.1, r = .2 + .8 * f, next = [Math.cos(t2) * Math.cos(p2) * r, Math.sin(t2) * Math.cos(p2) * r, Math.sin(p2) * r + .25 * f];
      for (const [wd, mat] of CRACKLE_STRANDS) for (const ax of [[0, 0, 1], [0, 1, 0]]) { const d = [next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]]; let q = [d[1] * ax[2] - d[2] * ax[1], d[2] * ax[0] - d[0] * ax[2], d[0] * ax[1] - d[1] * ax[0]]; const m = Math.hypot(...q) || 1; q = q.map((v) => v / m * wd * (1 - f * .4));
        const A = prev.map((v, k) => v + q[k]), B = prev.map((v, k) => v - q[k]), C2 = next.map((v, k) => v - q[k]), D = next.map((v, k) => v + q[k]), nm = ax; wTri(o, A, B, C2, mat, 0, nm, nm, nm); wTri(o, A, C2, D, mat, 0, nm, nm, nm); }
      prev = next; } }
  return o;
}
// The geyser out of the vortex's eye as the clap lands (radius 1 at its root, 1 tall): a column narrowing up from a foam skirt,
// swelling into a rounded head that turns over into a foam cap. Deep at the root, lit up its length.
function waterSpout() {
  const o = [];
  wLathe(o, [[1, 0], [.56, .12], [.36, .34], [.3, .58], [.36, .78], [.5, .9], [.46, 1], [.26, 1.07], [0, 1.1]], 10, (i, j) => (j === 0 ? WF : j < 2 ? WD : j < 4 ? WB : j < 6 ? WL : WF), (i) => i * 1.9);
  return o;
}
// Soaked (cloudfront.ts soaked; the vortex and the Tide Crash's pools Soak): drops falling off a foe (three, a third of the fall
// apart: the plan slides them down one step's worth and wraps, so they stream) and the puddle at its feet (radius 1).
function waterDrips() {
  const o = [];
  [[.16, -.1, 1], [-.14, .12, .67], [.04, .18, .33]].forEach(([x, y, z], k) => wEll(o, [x, y, z], [.045, .045, .075], 5, 3, (i, j, n) => (n[2] * .075 > .4 ? WF : WL), k));
  return o;
}
function waterPuddle() {
  const o = [], N = 12;
  for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, w = (a) => 1 + .12 * Math.sin(a * 3), p = (r, z, a) => [Math.cos(a) * r * w(a), Math.sin(a) * r * w(a), z];
    wTri(o, [0, 0, .004], p(.84, .004, a0), p(.84, .004, a1), WB, 0, up3, up3, up3);
    wTri(o, p(.84, .004, a0), p(1, .012, a0), p(1, .012, a1), WL, i, up3, up3, up3); wTri(o, p(.84, .004, a0), p(1, .012, a1), p(.84, .004, a1), WL, i, up3, up3, up3); }
  return o;
}
const freezeMesh = (list) => Float32Array.from(list);
export const GOURD_WATER_MODELS = Object.freeze({ waterFist: freezeMesh(waterFist()), waterColumn: freezeMesh(waterColumn(L.water.fist.bow)), waterSurge: freezeMesh(waterSurge()), waterPalm: freezeMesh(waterPalm()),
  waterCrown: freezeMesh(waterCrown()), waterVortex: freezeMesh(waterVortex()), waterVortexRim: freezeMesh(waveArc(L.water.waves.vortex, L.water.waves.vortex.cols, L.water.waves.vortex.rows)), waterVortexRimLow: freezeMesh(waveArc(L.water.waves.vortex, ...L.water.waves.vortex.low)),
  waterWard: freezeMesh(waveArc(L.water.waves.ward, L.water.waves.ward.cols, L.water.waves.ward.rows)), waterWardLow: freezeMesh(waveArc(L.water.waves.ward, ...L.water.waves.ward.low)),
  waterPool: freezeMesh(waterPool()), waterWake: freezeMesh(waterWake()), waterFlick: freezeMesh(waterFlick()), waterSpray: freezeMesh(waterSpray()), waterSlipRing: freezeMesh(waterSlipRing()),
  waterCrackle: freezeMesh(waterCrackle(GOURD_STORM.look.arcs)), waterCrackleLow: freezeMesh(waterCrackle(1)),
  waterSpout: freezeMesh(waterSpout()), waterDrips: freezeMesh(waterDrips()), waterPuddle: freezeMesh(waterPuddle()) });
// Slipstream's trail ribbon is written along her last footprints (writeGourdWaterSlot, kind "waterTrail"): `trail` - 1 spans of
// three strips (a foam edge, the water, a foam edge), two triangles each.
const TRAIL_TRIS = (G.slipstream.trail - 1) * 6;
export const gourdWaterTriangles = (kind) => (kind === "waterTrail" ? TRAIL_TRIS : Object.hasOwn(GOURD_WATER_MODELS, kind) ? GOURD_WATER_MODELS[kind].length / WIN / 3 : 0);
// The room close-view.ts reserves for the water (triangles): the largest tier's budget. 2048 = eight of the 256-triangle actor
// slots (MODEL_LIMIT.full is 20 of them); every slot's model is at most 256.
export const GOURD_WATER_TRIANGLES = Math.max(...Object.values(L.water.budget));
export const gourdWaterBudget = (tier) => L.water.budget[tier] ?? L.water.budget.low;
// The palettes (rgb 0..1 by material), made once: water, water gold (the clap's and the vortex's perfect band), steam, steam
// gold, Storm Hands' lightning, and the ward's flash (a perfect parry: the foam and streaks brighter, white and pale cyan).
const rgbOf = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const WATER_PALETTES = Object.freeze([false, true].flatMap((steam) => [false, true].map((gold) => { const P = L.water.palette, base = steam ? P.steam : P.water;
  return Float32Array.from(base.flatMap((h, m) => rgbOf(gold && (m === WL || m === WF) ? P.gold[m === WF ? 0 : 1] : h))); }))
  .concat([Float32Array.from([0, 1, 2, 3, 4].flatMap((m) => rgbOf(m === WL || m === WF ? GOURD_STORM.look.core : GOURD_STORM.look.glow))), Float32Array.from(L.water.palette.flash.flatMap(rgbOf)), Float32Array.from(L.water.palette.echo.flatMap(rgbOf))])
  // the Bloodstorm (1541, bloodstorm.ts BLOOD_WATER): blood water, blood gold, blood flash, blood copies, black-and-gold lightning
  .concat([false, true].map((gold) => Float32Array.from(BLOOD_WATER.close.water.flatMap((h, m) => rgbOf(gold && (m === WL || m === WF) ? L.water.palette.gold[m === WF ? 0 : 1] : h)))),
    [Float32Array.from(BLOOD_WATER.close.flash.flatMap(rgbOf)), Float32Array.from(BLOOD_WATER.close.echo.flatMap(rgbOf)), Float32Array.from([0, 1, 2, 3, 4].flatMap((m) => rgbOf(m === WL || m === WF ? BLOOD_WATER.lightning.spark : BLOOD_WATER.lightning.glow)))])); // [water, water gold, steam, steam gold, Storm Hands' lightning, the ward's flash, the copies]
const STORM_PALETTE = 4, FLASH_PALETTE = 5, ECHO_PALETTE = 6, BLOOD_PALETTE = 7, BLOOD_FLASH = 9, BLOOD_ECHO = 10, BLACK_STORM = 11;
export const GOURD_PALETTES = Object.freeze({ count: WATER_PALETTES.length, water: 0, steam: 2, blood: BLOOD_PALETTE, bloodGold: BLOOD_PALETTE + 1, storm: STORM_PALETTE, blackStorm: BLACK_STORM, flash: FLASH_PALETTE, bloodFlash: BLOOD_FLASH, echo: ECHO_PALETTE, bloodEcho: BLOOD_ECHO });
const solidOf = (a) => { const k = L.water.solid; return a >= k ? 1 : Math.max(0, a) / k; }; // drawn solid down to L.water.solid
// Below L.water.solid a model settles (flattening fully, narrowing by half) into its centre, still solid, instead of thinning into the Close View dither (a "mesh")
const shrinkOf = (a) => { const k = L.water.solid; return a >= k ? 1 : Math.sqrt(Math.max(0, a) / k); };
const MAT_ALPHA = Float32Array.from(L.water.mats.alpha), MAT_LIT = Float32Array.from(L.water.mats.lit, (b) => (b ? WATER_LIT_ALPHA : 0));
// The slots (fixed, made once; gourdWaterPlan fills the first n each frame). `ground`: z is the floor's height at (x, y) plus
// `lift` (close-view.ts sets it); else z is set here (from her height).
const newSlot = () => ({ kind: "waterFist", x: 0, y: 0, z: 0, lift: 0, ground: true, yaw: 0, pitch: 0, roll: 0, sx: 1, sy: 1, sz: 1, alpha: 1, wave: 0, t: 0, palette: 0 });
export const GOURD_WATER_SLOTS = Object.freeze(Array.from({ length: L.water.slots }, newSlot));
// Slipstream's ribbon: her last footprints, newest first (x, y, half width), filled by the plan (fixed, made once).
const TRAIL = { n: 0, pts: new Float64Array(G.slipstream.trail * 3), lift: 0, k: 0, y0: 0, dy: 0 }; // y0: the slot's y as planned (a slot moved later moves the ribbon with it: dy)
// across the ribbon: the outer foam edge, the water's edges, the other foam edge (a fraction of the half width; its height x the
// ribbon's rise); the strips' materials; the two triangles of a span's strip as (step, edge) pairs. Fixed, made once.
const TRAIL_ACROSS = Float32Array.from([-1, -.55, .55, 1]), TRAIL_HEIGHT = Float32Array.from([0, 1, 1, 0]), TRAIL_MATS = Uint8Array.from([WF, WB, WF]), TRAIL_QUAD = Uint8Array.from([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0]);
function trailVert(out, o, j, a, Z, t, wave) {
  const P = TRAIL.pts, n = TRAIL.n, i = j * 3, jn = Math.min(n - 1, j + 1), jp = Math.max(0, j - 1); let dx = P[jp * 3] - P[jn * 3], dy = P[jp * 3 + 1] - P[jn * 3 + 1]; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
  const tail = (1 - j / Math.max(1, n - 1)) ** .6, f = TRAIL_ACROSS[a], hw = P[i + 2] * tail, h = TRAIL_HEIGHT[a] * tail; // it narrows and sinks to nothing at its end (no fade: a faded model dithers into a mesh)
  out[o++] = P[i] - dy * hw * f; out[o++] = P[i + 1] + dx * hw * f + TRAIL.dy; out[o++] = Z + .012 + h * (TRAIL.lift * (1 - j / n * .6) + wave * Math.sin(t + j * 1.3 + a));
  const nl = Math.hypot(f * .3, 1); out[o++] = -dy * f * .3 / nl; out[o++] = dx * f * .3 / nl; out[o++] = 1 / nl; return o;
}
function writeTrail(out, offset, end, S) {
  const n = TRAIL.n; if (n < 2 || offset + (n - 1) * 6 * 3 * WATER_FLOATS > Math.min(end, out.length)) return offset;
  const Pl = WATER_PALETTES[S.palette] || WATER_PALETTES[0], al = solidOf(S.alpha), Z = S.z, t = S.t, wave = S.wave; TRAIL.dy = S.y - TRAIL.y0;
  for (let j = 0; j < n - 1; j++) { const fade = al;
    for (let a = 0; a < 3; a++) { const mat = TRAIL_MATS[a], r = Pl[mat * 3], g = Pl[mat * 3 + 1], b = Pl[mat * 3 + 2], A = MAT_ALPHA[mat] * fade + MAT_LIT[mat];
      for (let q = 0; q < 12; q += 2) { offset = trailVert(out, offset, j + TRAIL_QUAD[q], a + TRAIL_QUAD[q + 1], Z, t, wave); out[offset++] = r; out[offset++] = g; out[offset++] = b; out[offset++] = A; } } }
  return offset;
}
// Writes one slot's model at `offset` in close-view.js?v=r1554-3adee01d4d9e's model vertices (MODEL_FLOATS each: position, normal, colour, alpha):
// scaled (sx, sy, sz; a negative sy mirrors it), rolled (about its x), pitched (about its y: + tips its +x down), turned by yaw, at
// (x, y, z); its vertices above the floor bob by `wave` x their height at phase t. Never past `end` (then the offset comes back
// unchanged). Kind "waterTrail" writes Slipstream's ribbon along her footprints instead.
export function writeGourdWaterSlot(out, offset, end, S) {
  if (S.kind === "waterTrail") return Number.isSafeInteger(offset) && offset >= 0 && Number.isFinite(S.z + S.alpha + S.t + S.wave) && S.alpha > 0 ? writeTrail(out, offset, end, S) : offset;
  const m = GOURD_WATER_MODELS[S.kind]; if (!m) return offset;
  const n = m.length / WIN; if (!Number.isSafeInteger(offset) || offset < 0 || offset + n * WATER_FLOATS > Math.min(end, out.length)) return offset;
  if (!Number.isFinite(S.x + S.y + S.z + S.yaw + S.pitch + S.roll + S.sx + S.sy + S.sz + S.alpha + S.wave + S.t) || !(S.alpha > 0)) return offset;
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), cr = Math.cos(S.roll), sr = Math.sin(S.roll), ax = S.sx, ay = S.sy, az = S.sz, X = S.x, Y = S.y, Z = S.z, wave = S.wave, t = S.t;
  const P = WATER_PALETTES[S.palette] || WATER_PALETTES[0], al = 1, sh = shrinkOf(S.alpha), sw = .5 + .5 * sh, ix = 1 / (ax || 1), iy = 1 / (ay || 1), iz = 1 / (az || 1);
  for (let i = 0; i < m.length; i += WIN) {
    const z0 = m[i + 2], lx = m[i] * ax * sw, ly0 = m[i + 1] * ay * sw, lz0 = (z0 + (wave !== 0 && z0 > 0 ? wave * z0 * Math.sin(m[i + 7] + t) : 0)) * az * sh;
    const ly = ly0 * cr - lz0 * sr, lz = ly0 * sr + lz0 * cr, px = lx * cp + lz * sp, pz = lz * cp - lx * sp; // rolled about its x, then pitched
    let nx = m[i + 3] * ix, ny = m[i + 4] * iy, nz = m[i + 5] * iz; const ry = ny * cr - nz * sr; nz = ny * sr + nz * cr; ny = ry; const qx = nx * cp + nz * sp; nz = nz * cp - nx * sp; nx = qx;
    const len = Math.hypot(nx, ny, nz) || 1, mat = m[i + 6];
    out[offset++] = X + px * cy - ly * sy; out[offset++] = Y + px * sy + ly * cy; out[offset++] = Z + pz;
    out[offset++] = (nx * cy - ny * sy) / len; out[offset++] = (nx * sy + ny * cy) / len; out[offset++] = nz / len;
    out[offset++] = P[mat * 3]; out[offset++] = P[mat * 3 + 1]; out[offset++] = P[mat * 3 + 2]; out[offset++] = MAT_ALPHA[mat] * al + MAT_LIT[mat];
  }
  return offset;
}
// The ward's life in both views (gourdWardPhase): it surges up over `rise` s (overshooting a little), stands while the ward holds,
// then crashes down over `collapse` s after it ends into a spreading splash ring. Reduced motion: up at once, and it only fades.
const WARD_PHASE = { on: false, grow: 0, fall: 0, flash: 0 };
const easeBack = (x) => { const u = x - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };
export function gourdWardPhase(game, now, still = false, out = WARD_PHASE) {
  const W = L.ward, until = Number(game?.gourdWardUntil) || 0, start = until - G.ward.ms, flashAt = Number(game?.gourdParryFlashAt);
  out.on = false; out.grow = 0; out.fall = 0; out.flash = Number.isFinite(flashAt) && now >= flashAt && now - flashAt < W.flash * 1000 ? 1 - (now - flashAt) / (W.flash * 1000) : 0;
  if (!(until > 0)) return out;
  if (now < until && now >= start) { out.on = true; out.grow = still ? 1 : easeBack(Math.min(1, (now - start) / 1000 / W.rise)); }
  else if (now >= until && now < until + W.collapse * 1000) { out.on = true; out.grow = 1; out.fall = (now - until) / 1000 / W.collapse; }
  return out;
}
// The plan: game.gourd -> the first n slots, in priority order (what is left out on a small budget comes last). Nothing is
// allocated. (hx, hy, hz, hyaw): her feet in Close View's world and her body's yaw.
const PLAN = { n: 0, palette: 0, water: 0, flash: FLASH_PALETTE, echo: ECHO_PALETTE, spark: STORM_PALETTE, storm: false, low: false, still: false, beat: 0, wv: 0, tw: 0 }; // storm: Storm Hands is on (its crackle on the fists)
function take(kind, x, y, lift = 0) {
  if (PLAN.n >= GOURD_WATER_SLOTS.length) return null;
  const S = GOURD_WATER_SLOTS[PLAN.n++]; S.kind = kind; S.x = x; S.y = y; S.z = 0; S.lift = lift; S.ground = true; S.yaw = 0; S.pitch = 0; S.roll = 0; S.sx = S.sy = S.sz = 1; S.alpha = 1; S.wave = 0; S.t = 0; S.palette = PLAN.palette; return S;
}
// A fist at (x, y) `lift` up (its centre), `size` across, turned yaw, pitched, rolled; `mirror` -1 the other hand.
function fistAt(x, y, lift, yaw, pitch, roll, size, mirror, alpha) {
  const f = take("waterFist", x, y, lift); if (!f) return null; f.yaw = yaw; f.pitch = pitch; f.roll = roll; f.sx = f.sz = size; f.sy = size * mirror; f.alpha = alpha; f.wave = PLAN.wv * .4; f.t = PLAN.tw; return f;
}
// The wrist's end from a fist's centre for a pose (local x forward, z up; out: [dx, dz] in its yawed frame).
const WRIST_AT = [0, 0];
function wristOf(pitch, size) { const cp = Math.cos(pitch), sp = Math.sin(pitch), W = WATER_WRIST; WRIST_AT[0] = (W[0] * cp + W[2] * sp) * size; WRIST_AT[1] = (W[2] * cp - W[0] * sp) * size; return WRIST_AT; }
// A fist (and its column) rising from a ripple at (x, y): its column w wide and h tall bowing toward `cyaw`, the fist on it turned
// `yaw`, knuckles tipped `pitch`; `pair`: two fists side by side (the crash).
function fistOnColumn(x, y, cyaw, yaw, size, w, h, pitch, roll, mirror, alpha, pair) {
  const c = take("waterColumn", x, y); if (!c) return null; c.yaw = cyaw; c.sx = c.sy = w; c.sz = Math.max(.01, h); c.alpha = alpha; c.wave = PLAN.wv * .5; c.t = PLAN.tw;
  const top = L.water.fist.bow * w, tx = x + Math.cos(cyaw) * top, ty = y + Math.sin(cyaw) * top, W = wristOf(pitch, size), cy = Math.cos(yaw), sy = Math.sin(yaw);
  let last = null;
  for (let k = 0; k < (pair ? 2 : 1); k++) { const lat = pair ? (k ? .5 : -.5) * L.water.fist.crash.gap * size : 0;
    last = fistAt(tx - W[0] * cy - lat * sy, ty - W[0] * sy + lat * cy, h - W[1], yaw, pitch, pair ? (k ? roll : -roll) : roll, size, pair ? (k ? 1 : -1) : mirror, alpha); if (!last) return null; }
  return last;
}
// A fist dropping from above onto (x, y) knuckles down (the second Echo's hand): its surge trailing up behind it.
function fistFromAbove(x, y, yaw, size, k, alpha) {
  const E = L.water.echo, lift = E.above * (1 - k) + size * .55; // its surge first, so the fist is the slot a Storm Hands crackle follows
  const s = take("waterSurge", x - Math.cos(yaw) * size * .4, y - Math.sin(yaw) * size * .4, lift + size * .45); if (!s) return null; s.yaw = yaw; s.pitch = E.pitch - .25; s.sx = size * 2.2; s.sy = s.sz = size * .26; s.alpha = alpha * .8; s.wave = PLAN.wv; s.t = PLAN.tw; // a long stream it plunges down
  return fistAt(x, y, lift, yaw, E.pitch, 0, size, 1, alpha);
}
// The fists: hers (a one-two pair, staggered apart across the aim), the clone's, and the Echo copies: the first Echo a mirror hand
// from the other side, the second a fist punching down from above; copies fainter (L.water.echo.alpha). Riptide: hers in its palette.
function ripplesToSlots(pool, extras) {
  const F = L.water.fist, Cr = F.crash, E = L.water.echo;
  for (const r of pool) { if (!r.on || r.phase === "run") continue;
    const rise = r.phase === "rise" ? Math.min(1, r.t / G.fist.contact) : 1, fade = r.phase === "fade" ? 1 - r.t / G.fist.fade : 1, sc = Number(r.scale) || 1, al = (r.kind === "own" ? 1 : E.alpha) * Math.max(0, fade);
    const aim = Math.atan2(r.dy, r.dx), hand = r.hand < 0 ? -1 : 1, ix = extras && r.kind === "echo" ? (r.ix | 0) : -1, sink = PLAN.still ? 1 : Math.max(0, fade) ** .6, pal = PLAN.palette;
    if (r.kind !== "own" && pal === PLAN.water) PLAN.palette = PLAN.echo; // the copies paler
    let f = null;
    if (ix >= 1) f = fistFromAbove(r.x, r.y, aim, F.size * sc * E.aboveScale, PLAN.still ? 1 : Math.min(1, (r.phase === "rise" ? rise : 1)), al);
    else { const side = (r.crash ? 0 : hand * (ix === 0 ? E.side : F.side)) * sc, fwd = (r.crash ? 0 : hand * F.stagger) * sc, x = r.x + Math.cos(aim) * fwd - Math.sin(aim) * side, y = r.y + Math.sin(aim) * fwd + Math.cos(aim) * side;
      f = fistOnColumn(x, y, aim, r.crash ? aim : aim - hand * F.turn, (r.crash ? Cr.size : F.size) * sc * (.55 + .45 * sink), (r.crash ? Cr.w : F.w) * sc, (r.crash ? Cr.h : F.h) * sc * (.35 + .65 * rise) * sink, /* leaving: it sinks back down its column, shrinking */ r.crash ? Cr.pitch : F.pitch, r.crash ? F.roll : -hand * F.roll, hand, al, r.crash); }
    PLAN.palette = pal;
    if (f && PLAN.storm) { const k = take(PLAN.low ? "waterCrackleLow" : "waterCrackle", f.x, f.y, f.lift); if (k) { const b = PLAN.beat + (r.seq | 0) * 7; // Storm Hands: the crackle on this fist, re-struck each beat
      k.sx = k.sy = k.sz = GOURD_STORM.look.r * sc * (r.crash ? 1.9 : 1.6); k.yaw = b * 2.39; k.pitch = (b % 5) * .5 - 1; k.roll = b * 1.31; k.alpha = GOURD_STORM.look.alpha * (PLAN.still ? .6 : 1) * Math.max(.3, al); k.palette = PLAN.spark; } } }
}
// Slipstream: a ribbon of water streaming back along her footprints that widens and rises with the stacks, crest flicks curling out
// at its edges (more with more stacks), spray where she turns; at the cap brighter and fuller, a bow wave at her feet and the
// slip-through cue (crests chasing round her feet). Kept off her: the ribbon starts behind her heels and stays low.
function slipToSlots(game, K, hx, hy, hz, now, tier) {
  const SL = K.slip, S = L.water.slip, N = G.slipstream.trail; if (!(SL.n > 0) || SL.count < 2) return;
  const k = Math.max(0, Math.min(1, SL.k)), cap = !!SL.max, wide = (S.width[0] + (S.width[1] - S.width[0]) * k) * (cap ? S.capWide : 1);
  let n = 0, moving = 0;
  for (let j = 0; j < SL.count && n < N; j++) { const i = (SL.head - 1 - j + N * 2) % N, x = SL.trail[i * 2], y = SL.trail[i * 2 + 1]; if (!Number.isFinite(x + y)) break;
    if (n > 0) { const px = TRAIL.pts[(n - 1) * 3], py = TRAIL.pts[(n - 1) * 3 + 1]; const d = Math.hypot(x - px, y - py); if (d < .015) continue; moving += d; }
    TRAIL.pts[n * 3] = x; TRAIL.pts[n * 3 + 1] = y; TRAIL.pts[n * 3 + 2] = wide * (S.taper + (1 - S.taper) * Math.min(1, n / 2)) * (1 + n * S.spread); n++; }
  if (n < 2 || moving < S.minMove) return;
  // keep the ribbon behind her heels: its first point pulled back from her feet
  const hx0 = TRAIL.pts[0], hy0 = TRAIL.pts[1], bx = TRAIL.pts[3] - hx0, by = TRAIL.pts[4] - hy0, bm = Math.hypot(bx, by) || 1; TRAIL.pts[0] = hx0 + bx / bm * S.heel; TRAIL.pts[1] = hy0 + by / bm * S.heel;
  TRAIL.n = n; TRAIL.lift = S.rise * (.4 + .6 * k) * (cap ? 1.4 : 1); TRAIL.k = k;
  const pal = cap ? (PLAN.palette === PLAN.water ? PLAN.flash : PLAN.palette) : PLAN.palette;
  const tr = take("waterTrail", hx, hy); TRAIL.y0 = hy; if (tr) { tr.ground = false; tr.z = hz; tr.alpha = S.alpha[0] + (S.alpha[1] - S.alpha[0]) * k; tr.palette = PLAN.palette; tr.wave = PLAN.wv * .25; tr.t = PLAN.tw; }
  const yaw = Math.atan2(-by, -bx); // her heading (from the next footprint toward her feet)
  // crest flicks at the ribbon's edges, alternating sides, more with the stacks (none on the low tier but at the cap)
  const flicks = tier === "low" && !cap ? 0 : Math.round(S.flicks * (cap ? 1 : k));
  for (let q = 0; q < flicks; q++) { const j = Math.min(n - 1, 1 + q), i = j * 3, sd = q % 2 ? 1 : -1, px = TRAIL.pts[i], py = TRAIL.pts[i + 1], hw = TRAIL.pts[i + 2];
    const f = take("waterFlick", px - Math.sin(yaw) * hw * sd, py + Math.cos(yaw) * hw * sd); if (!f) break; f.yaw = yaw; f.sx = f.sz = S.flick * (1 - q * .12) * (.6 + .4 * k); f.sy = f.sx * sd; f.alpha = .9 - q * .1; f.palette = pal; f.wave = PLAN.wv; f.t = PLAN.tw + q; }
  // spray as she turns: the turn between her last two strides, thrown outward
  if (n >= 4) { const ax = TRAIL.pts[0] - TRAIL.pts[3], ay = TRAIL.pts[1] - TRAIL.pts[4], cx2 = TRAIL.pts[3] - TRAIL.pts[6], cy2 = TRAIL.pts[4] - TRAIL.pts[7], turn = Math.atan2(ax * cy2 - ay * cx2, ax * cx2 + ay * cy2);
    if (Math.abs(turn) > S.turn) { const sd = turn > 0 ? -1 : 1, s = take("waterSpray", hx, hy); if (s) { s.yaw = yaw; s.sx = s.sz = S.spray * (.6 + .4 * k); s.sy = s.sx * sd; s.alpha = Math.min(1, Math.abs(turn) / (S.turn * 3)); s.palette = pal; s.wave = PLAN.wv * 2; s.t = PLAN.tw; } } }
  if (!cap) return;
  const w = take("waterWake", hx, hy); if (w) { w.yaw = yaw; w.sx = w.sy = w.sz = S.bow; w.alpha = 1; w.palette = pal; w.wave = PLAN.wv * 2; w.t = PLAN.tw; } // the bow wave at her feet
  const r = take("waterSlipRing", hx, hy); if (r) { r.sx = r.sy = S.ring; r.sz = S.ringH; r.yaw = PLAN.still ? 0 : -now / 1000 * S.ringSpin; r.alpha = .95; r.palette = pal; } // the slip-through cue
}
// Static Tide (gourd-static.ts): a charged foe's sparks are the crackle, smaller and fainter while it fills (`staticSpark` [empty,
// full] of the storm crackle's size), and Conduit's field the crackle round a foe the discharge dried. No more slots than before:
// a foe takes its puddle, drops and one crackle at most.
function soakToSlots(game, now, still, pal) {
  const S = L.water.soak, SK = game.gourdStatic; let n = 0;
  for (const e of game.enemies || []) { if (n >= S.max) break; if (!e || e.dead || e.hidden) continue; const wet = soaked(e, now), charge = SK ? staticCharge(game, e) : 0, field = SK ? staticField(game, e) : 0; if (!wet && !(field > 0)) continue; n++;
    const x = e.x + .5, y = e.y + .45;
    if (wet) { const d = take("waterPuddle", x, y, .006); if (d) { d.sx = d.sy = S.puddle; d.alpha = S.alpha; d.yaw = (e.x * 7 + e.y * 3) % TAU; d.wave = PLAN.wv * .3; d.t = PLAN.tw; d.palette = pal; }
      const f = take("waterDrips", x, y); if (f) { const ph = still ? .3 : (now / 1000 * S.fall + (e.x * .37 + e.y * .61)) % 1; f.lift = -ph * S.top / 3; f.sx = f.sy = 1; f.sz = S.top; f.alpha = S.alpha; f.palette = pal; f.yaw = e.x + e.y; } } // the drops slide one step down and wrap
    const lit = PLAN.storm || shocked(e, now) || electrified(e, now); if (!lit && !(charge > 0) && !(field > 0)) continue;
    const k = take(PLAN.low ? "waterCrackleLow" : "waterCrackle", x, y, S.top * .5); if (k) { const b = PLAN.beat + (e.x * 13 + e.y * 7 | 0), q = lit || field > 0 ? 1 : S.staticSpark[0] + (S.staticSpark[1] - S.staticSpark[0]) * Math.min(1, charge / GOURD_STATIC.charge.max);
      k.sx = k.sy = k.sz = GOURD_STORM.look.r * S.crackle * q; k.yaw = b * 2.39; k.pitch = (b % 5) * .5 - 1; k.roll = b * 1.31; k.alpha = GOURD_STORM.look.alpha * (lit ? 1 : field > 0 ? S.staticField : .55 + .45 * q) * (still ? .6 : 1); k.palette = PLAN.spark; } }
}
// A ring of waveArc arcs (one body of water) at (x, y): radius r, h tall, turned yaw.
function ringOf(kind, x, y, r, h, yaw, alpha, wave, t, pal) {
  const n = kind.startsWith("waterVortex") ? W_WAVES.vortex.copies : W_WAVES.ward.copies;
  for (let c = 0; c < n; c++) { const s = take(kind, x, y); if (!s) return; s.sx = s.sy = r; s.sz = h; s.yaw = yaw + c * TAU / n; s.alpha = alpha; s.wave = wave; s.t = t; s.palette = pal; }
}
// The vortex at (x, y): its bowl and its rim of swirling crests, radius r, h tall, turned yaw.
function vortexAt(x, y, r, h, yaw, alpha, pal) {
  const s = take("waterVortex", x, y); if (s) { s.sx = s.sy = r; s.sz = h; s.yaw = yaw; s.alpha = alpha; s.wave = PLAN.wv * .4; s.t = PLAN.tw; s.palette = pal; }
  ringOf(PLAN.low ? "waterVortexRimLow" : "waterVortexRim", x, y, r, h, yaw, alpha, PLAN.wv * .8, PLAN.tw, pal);
}
const W_WAVES = L.water.waves;
export function gourdWaterPlan(game, hx, hy, hz, hyaw, now, reduce = false, tier = "balanced") {
  PLAN.n = 0; TRAIL.n = 0; const K = game?.gourd; if (!K || !Number.isFinite(hx + hy + hz + hyaw + now)) return 0;
  const W = L.water, still = !!reduce || stillOf(game), sec = now / 1000, steam = typeof game.emberScale === "function" && game.emberScale() > 1, blood = bloodWater(game), base = steam ? 2 : blood ? BLOOD_PALETTE : 0;
  PLAN.water = steam ? -1 : base; PLAN.flash = blood ? BLOOD_FLASH : FLASH_PALETTE; PLAN.echo = blood ? BLOOD_ECHO : ECHO_PALETTE; PLAN.spark = blood ? BLACK_STORM : STORM_PALETTE;
  const tw = still ? 0 : sec * W.wave.speed, wv = still ? 0 : W.wave.amount; PLAN.palette = base; PLAN.tw = tw; PLAN.wv = wv;
  PLAN.storm = gourdStormOn(game, now); PLAN.low = tier === "low"; PLAN.still = still; PLAN.beat = still ? 0 : Math.floor(sec * GOURD_STORM.look.rate);
  // the ward: a hollow wall of water round her feet, its top a ring of curling crests; it surges up, stands, then crashes down
  // into a splash ring. A perfect parry flashes its foam white and pale cyan.
  const WP = gourdWardPhase(game, now, still);
  if (WP.on) { const Wd = W.ward, pal = WP.flash > 0 && !steam ? PLAN.flash : base, sink = WP.fall, h = Wd.h * WP.grow * (1 - sink) ** 1.5, r = Wd.r * (.88 + .12 * Math.min(1, WP.grow)) * (1 + sink * Wd.sink);
    if (h > .02) ringOf(PLAN.low ? "waterWardLow" : "waterWard", hx, hy, r, h, still ? 0 : sec * Wd.spin, 1 - sink * sink, wv * .5, tw, pal); } // one body: it rises, turns, sinks as one
  // the Tide Fist: a big fist (Tim: 2.5-3x a tap fist) driving in down-forward (the slam) or level (the punch, dragged) with its
  // surge behind it, and its splash crown where it lands; else the fist gathering over her left shoulder while held
  const TF = K.tide, T = W.tide;
  if (TF.life > 0) { const f = TF.life / G.tide.life, al = Math.min(1, f * 1.5), yaw = Math.atan2(TF.ay, TF.ax), arrive = still ? 1 : Math.min(1, (1 - f) / T.arrive), e = arrive >= 1 ? 1 : arrive ** T.ease;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), A = T.gather.at, hc = Math.cos(hyaw), hs = Math.sin(hyaw), pitch = TF.punch ? 0 : T.pitch;
    const x0 = hx + A[0] * hc - A[1] * hs, y0 = hy + A[0] * hs + A[1] * hc, x1 = TF.x - cy * T.size * T.ahead, y1 = TF.y - sy * T.size * T.ahead, z1 = TF.punch ? T.punch : T.size * .5;
    const gone = still ? 0 : 1 - Math.min(1, f * 1.5), size = (e >= 1 ? T.size : T.gather.size[1] + (T.size - T.gather.size[1]) * e ** .7) * (1 - T.sink[0] * gone), lift = A[2] + (z1 - A[2]) * e + Math.sin(Math.PI * e) * T.arc[TF.punch ? 1 : 0] - T.sink[1] * gone; // landed, it sinks into its splash, shrinking
    const fx = x0 + (x1 - x0) * e, fy = y0 + (y1 - y0) * e, pt = e >= 1 ? pitch : T.gather.pitch + (pitch - T.gather.pitch) * Math.min(1, e * 1.4);
    const s = fistAt(fx, fy, lift, yaw, pt, 0, size, 1, al);
    if (s) { const W2 = wristOf(pt, size), u = take("waterSurge", fx + cy * W2[0], fy + sy * W2[0], lift + W2[1]); if (u) { const fly = 1 - arrive; u.yaw = yaw; u.pitch = pt; u.sx = size * T.surge[0] * (.6 + 1.4 * fly); u.sy = u.sz = size * T.surge[1]; u.alpha = al * .9; u.wave = wv; u.t = tw; } } // streaming back toward her while it flies
    const k = still ? .5 : Math.max(0, (1 - f - T.arrive * .6) / (1 - T.arrive * .6)), R = TF.r * (L.tide.shock[0] + L.tide.shock[1] * k) * T.crown.r, c = take("waterCrown", TF.x, TF.y);
    if (c) { c.sx = c.sy = R; c.sz = T.crown.h * (.35 + .65 * Math.min(1, k * 3)) * (1 - k * T.crown.sink); c.alpha = al * Math.min(1, k * 4 + (still ? 1 : 0)); c.yaw = .3; c.wave = wv; c.t = tw; } }
  else { const P = K.press; if (P.on && !P.released && P.tier >= 1 && !P.vortex) {
    const c = Math.max(0, P.held - G.hold.grace), full = K.times.full || 1, f = Math.max(0, Math.min(1, (c - K.times.medium) / Math.max(.05, full - K.times.medium))), A = T.gather.at, cy = Math.cos(hyaw), sy = Math.sin(hyaw);
    const s = take("waterFist", hx + A[0] * cy - A[1] * sy, hy + A[0] * sy + A[1] * cy); if (s) { s.ground = false; s.z = hz + A[2]; s.yaw = hyaw; s.pitch = T.gather.pitch; s.wave = wv * .6; s.t = tw; s.sx = s.sy = s.sz = T.gather.size[0] + (T.gather.size[1] - T.gather.size[0]) * f; s.alpha = 1; } } }
  // her own fists on their columns (in Riptide's white and pale cyan while it runs)
  const rip = now < (Number(game.gourdRiptideUntil) || 0); if (rip && !steam) PLAN.palette = PLAN.flash;
  ripplesToSlots(K.ripples, false); PLAN.palette = base;
  // the clap: two palms rising out of their walls of water and slamming together across the aim
  const CL = K.clap; if (CL.life > 0) { const f = CL.life / G.clap.life, close = still ? 0 : Math.max(0, (f - .5) * 2), nx = -CL.ay, ny = CL.ax, up = still ? 1 : Math.min(1, (1 - f) / W.palm.rise), yaw = Math.atan2(CL.ay, CL.ax);
    for (let sd = -1; sd <= 1; sd += 2) { const d = (sd < 0 ? CL.neg : CL.pos) * close, s = take("waterPalm", CL.x + nx * sd * d, CL.y + ny * sd * d, -(1 - up) * W.palm.h * .8);
      if (s) { s.yaw = yaw - sd * W.palm.cup; s.sx = s.sz = W.palm.h; s.sy = -sd * W.palm.h; s.alpha = (CL.echo ? G.extra.alpha : 1) * Math.min(1, f * 1.6); s.palette = base + (CL.kind === "perfect" ? 1 : 0); s.wave = wv * .4; s.t = tw; } }
    if (close < L.clap.burst && !still && !CL.vortex) { const c = take("waterCrown", CL.x, CL.y); if (c) { const q = 1 - close / L.clap.burst; c.sx = c.sy = W.palm.burst * (.4 + .6 * q); c.sz = W.palm.burstH * q; c.alpha = q; c.palette = base + (CL.kind === "perfect" ? 1 : 0); } } } // the burst where they meet
  // the vortex: its swirl turning round the eye, the funnel in it, crests riding its rim the way it turns; gold in the clap's perfect band
  const V = K.vortex, VW = W.vortex; if (V.on) { const R = G.vortex.radius, w = typeof game.chargeWindow === "function" ? game.chargeWindow() : 1, Pf = G.clap.perfect, mid = (Pf[0] + Pf[1]) / 2, half = (Pf[1] - Pf[0]) / 2 * w, pal = base + (V.age >= mid - half && V.age <= mid + half ? 1 : 0), yaw = still ? 0 : -sec * VW.spin;
    vortexAt(V.x, V.y, R * VW.r, R * VW.h, yaw, 1, pal); }
  else if (CL.life > 0 && CL.vortex) { // its end at the clap: it falls in on itself as the palms close, then a crown of crests bursts out of the eye as they meet
    const k = 1 - CL.life / G.clap.life, R = G.vortex.radius, pal = base + (CL.kind === "perfect" ? 1 : 0);
    if (k < VW.collapse) { const e = still ? .5 : (k / VW.collapse) ** 1.4, sp = still ? 0 : -sec * VW.spin * (1 + VW.inSpin * e);
      vortexAt(CL.x, CL.y, R * VW.r * (1 - (1 - VW.inR) * e), R * VW.h * (1 - (1 - VW.inH) * e), sp, 1, pal); }
    else if (!still) { const b = (k - VW.collapse) / (1 - VW.collapse), B = VW.burst; ringOf(PLAN.low ? "waterWardLow" : "waterWard", CL.x, CL.y, R * (B[0] + (B[1] - B[0]) * Math.sqrt(b)), VW.burstH * Math.sin(Math.PI * Math.min(1, b * 1.15)), sec * 2, 1 - b * b, wv, tw, pal);
      const g = take("waterSpout", CL.x, CL.y); if (g) { const u = Math.sin(Math.PI * Math.min(1, b * 1.25)); g.sx = g.sy = VW.spout[0] * (.7 + .5 * b); g.sz = Math.max(.01, VW.spout[1] * u); g.yaw = sec * 3; g.alpha = 1 - b * b * b; g.palette = pal; g.wave = wv; g.t = tw; } } } // the geyser out of the eye
  // the Tide Crash's pools
  for (const q of K.pools) { if (!q.on) continue; const s = take("waterPool", q.x, q.y, W.pool.lift); if (s) { s.sx = s.sy = G.crash.pool.radius; s.sz = 1; s.yaw = still ? 0 : sec * .4; s.alpha = W.pool.alpha * Math.min(1, q.left / .4); s.wave = wv; s.t = tw; } }
  // the echo and clone fists (fainter)
  if (W.echoes[tier] !== false) ripplesToSlots(K.extras, true);
  // Riptide's current round her feet
  if (rip) { const Rp = W.riptide, left = ((Number(game.gourdRiptideUntil) || 0) - now) / 1000, r = take("waterSlipRing", hx, hy); if (r) { r.sx = r.sy = Rp.ring; r.sz = Rp.h; r.yaw = still ? 0 : sec * Rp.spin; r.alpha = Rp.alpha * Math.min(1, left * 2); r.palette = !steam ? PLAN.flash : base; r.wave = wv; r.t = tw; } }
  // Soaked foes: drops streaming off them and a puddle at their feet; Shocked or Electrified as well, the crackle on them
  soakToSlots(game, now, still, base);
  // Slipstream
  if (W.wakeOn[tier] !== false || K.slip.max) slipToSlots(game, K, hx, hy, hz, now, tier);
  return PLAN.n;
}
// Her body while she bends (Close View: close-view.ts hands it to close-view-hero.ts GOURD_BEND_POSE as the profile 'gourd'). With
// an attack record of the gourd's (`record`: game.ts gourdCastVisual's gourdMove and gourdLead) the move and the hand; else the
// clap's palms meeting (the clap's own clock: they meet half way through it), else a hold of the button: the guard while the ward
// stands (`body.ward` s to come up), the left hand climbing over her shoulder as the Tide Fist gathers (from `body.gather` of the
// medium point to the full point), both hands circling while the vortex churns (`body.churn` s to come in). Fills `out`, false when
// none applies. Drawing only; nothing allocated.
export const GOURD_BODY = Object.freeze({ ward: .1, gather: .45, churn: .15 });
export function gourdBodyAction(game, now, record, out) {
  const K = game?.gourd; out.move = ""; out.p = 0; out.lead = 1; out.ward = 0; out.gather = 0; out.churn = 0; out.spin = 0;
  if (!K) return false;
  if (record) { if (record.weaponKind !== "benders-gourd") return false; out.move = typeof record.gourdMove === "string" ? record.gourdMove : "tap"; out.lead = record.gourdLead < 0 ? -1 : 1; return true; }
  const CL = K.clap; if (CL.life > 0 && !CL.echo) { out.move = "clap"; out.p = Math.max(0, Math.min(1, 1 - CL.life / G.clap.life)); return true; }
  const P = K.press; if (!P.on || P.released) return false;
  const B = GOURD_BODY, c = Math.max(0, P.held - G.hold.grace), m = K.times.medium || G.tiers.medium, full = K.times.full || G.tiers.full, sm = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
  out.move = "hold"; out.spin = (Number(now) || 0) / 1000;
  out.ward = now < (Number(game.gourdWardUntil) || 0) || P.held >= G.hold.grace ? sm((P.held - G.hold.grace * .5) / B.ward) : 0;
  out.gather = P.spent || P.vortex ? 0 : sm((c - m * B.gather) / Math.max(.05, full - m * B.gather));
  out.churn = K.vortex.on ? sm(K.vortex.age / B.churn) : 0;
  out.p = Math.max(out.ward, out.gather, out.churn);
  return out.p > 0;
}
// ---------------------------------------------------------------- her body in Standard View
// The weight pass (Tim, 2026-12-11: "a triple-A pass like the Verge Cleaver's"). Each blow of the gourd's (the attack record's
// move, or the clap on its own clock) is a gesture on her sprite (renderer.ts, around the body it draws): the cock (her body
// leaning `back` away from the aim, her weight shifting `shift` tiles back, the striking hand drawn in by `cock` and raised by
// `lift`, the sprite stretching a little), the drive accelerating (ease-in) to past the strike by `over` of its lean, step and
// reach, a visual hit-stop of `beat.stop` of the move held at that overshoot (the sprite giving `squash`), the settle back to the
// strike, and home by `beat.guardAt`. At the strike: `lean` rad toward the aim, a step-in of `step` tiles toward it (drawn only:
// no root motion, as Close View's planted step), the hand `reach` tiles out and `drop` below the shoulder. `contact` and the beats
// as close-view-hero.ts GOURD_BEND_POSE's. `held`: the Tide Fist's blows start cocked (the hold gathered it over her shoulder).
// Both hands for `both` (`spread` tiles apart at the cock, meeting at the strike for the clap). Reduced motion: no cock,
// overshoot, stop or give, and `reduced` of the body. Pure (gourdStdGesture); drawn without allocation.
export const GOURD_STD_POSE = Object.freeze({
  beat: Object.freeze({ anticAt: .55, stop: .12, settle: .45, guardAt: .78, holdTo: .82 }),
  rest: .12, reduced: .5,
  moves: Object.freeze({
    tap: Object.freeze({ contact: .3, lean: .12, back: .07, step: .07, shift: .03, reach: .36, cock: .07, lift: .02, drop: 0, over: .2, squash: .05, stretch: .02, both: false, spread: 0, held: false }),
    slam: Object.freeze({ contact: .3, lean: .16, back: .1, step: .09, shift: .04, reach: .38, cock: .04, lift: .34, drop: .12, over: .22, squash: .09, stretch: .04, both: false, spread: 0, held: true }),
    punch: Object.freeze({ contact: .3, lean: .18, back: .1, step: .11, shift: .04, reach: .44, cock: .09, lift: .06, drop: 0, over: .2, squash: .05, stretch: .03, both: false, spread: 0, held: true }),
    crash: Object.freeze({ contact: .34, lean: .14, back: .06, step: .06, shift: .03, reach: .34, cock: .03, lift: .3, drop: .14, over: .16, squash: .1, stretch: .04, both: true, spread: .07, held: false }),
    clap: Object.freeze({ contact: .45, lean: .07, back: .04, step: .05, shift: .02, reach: .3, cock: 0, lift: .03, drop: 0, over: .1, squash: .04, stretch: .02, both: true, spread: .26, held: false }),
  }),
  arm: Object.freeze({ sleeve: "#3b2e23", hand: "#e0b48c", width: .07, fist: .055, shoulderY: .38, shoulderX: .13, sideX: .04, elbow: .035 }),
});
const smooth = (u) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
const mixTo = (a, b, k) => a + (b - a) * k;
// The gesture at progress p of the move (0..1): fills and returns `out` { lean (rad, toward the aim), step (tiles toward it), reach
// and lift (the hand, tiles), spread (tiles), squash (+ the sprite gives, - it stretches), stop (1 through the hit-stop), weight
// (the arm's blend) }.
export function gourdStdGesture(move, p, still, out) {
  const P = GOURD_STD_POSE, B = P.beat, M = P.moves[move] || P.moves.tap, c = M.contact, ca = c * B.anticAt, stop = still ? 0 : B.stop;
  const ce = Math.min(B.guardAt - .05, c + stop), f1 = ce + (B.guardAt - ce) * B.settle, ov = still ? 0 : M.over, body = still ? P.reduced : 1, q = Math.max(0, Math.min(1, Number(p) || 0));
  const cL = still ? 0 : -M.back, cS = still ? 0 : -M.shift, cR = P.rest - (still ? 0 : M.cock), cQ = still ? 0 : -M.stretch; // the cock
  const oL = M.lean * (1 + ov), oS = M.step * (1 + ov), oR = M.reach * (1 + ov); // the overshoot
  let lean = 0, step = 0, reach = P.rest, lift = 0, spread = M.spread, sq = 0, st = 0;
  if (q < ca) { const k = smooth(q / ca), h = M.held ? 1 : k; lean = cL * h; step = cS * h; reach = mixTo(P.rest, cR, h); lift = M.lift * h; sq = cQ * k; }
  else if (q < c) { const u = (q - ca) / Math.max(1e-6, c - ca), e = u * u; lean = mixTo(cL, oL, e); step = mixTo(cS, oS, e); reach = mixTo(cR, oR, e); lift = mixTo(M.lift, -M.drop, e); spread = M.spread * (1 - e); sq = cQ * (1 - e); }
  else if (q < ce) { lean = oL; step = oS; reach = oR; lift = -M.drop; spread = 0; sq = still ? 0 : M.squash; st = 1; } // the hit-stop
  else if (q < f1) { const k = smooth((q - ce) / Math.max(1e-6, f1 - ce)); lean = mixTo(oL, M.lean, k); step = mixTo(oS, M.step, k); reach = mixTo(oR, M.reach, k); lift = -M.drop; spread = 0; sq = still ? 0 : M.squash * (1 - k); }
  else if (q < B.guardAt) { const k = smooth((q - f1) / Math.max(1e-6, B.guardAt - f1)); lean = M.lean * (1 - k); step = M.step * (1 - k); reach = mixTo(M.reach, P.rest, k); lift = -M.drop * (1 - k); spread = M.spread * k; }
  out.lean = lean * body; out.step = step * body; out.reach = reach; out.lift = lift; out.spread = spread; out.squash = sq * body; out.stop = st;
  out.weight = Math.min(M.held ? 1 : smooth(q / Math.max(1e-6, ca * .5)), 1 - smooth((q - B.holdTo) / (1 - B.holdTo)));
  return out;
}
const STD_G = { move: "", lead: 1, ax: 1, ay: 0, lean: 0, step: 0, reach: 0, lift: 0, spread: 0, squash: 0, stop: 0, weight: 0, tilt: 0, dx: 0, dy: 0 }, STD_BODY = { move: "", p: 0, lead: 1, ward: 0, gather: 0, churn: 0, spin: 0 };
// Her gesture now (renderer.ts): the gourd's blow under way (its attack record, or the clap), or null. `tilt` (rad), `dx`/`dy`
// (px) and `squash` are the body's, applied about her feet; the rest is the arm's (drawGourdArmsStd). No allocation.
export function gourdStdBody(game, now, still, s) {
  const p = game?.player, v = p?.attackVisual, until = Math.max(Number(p?.attackUntil) || 0, Number(p?.actionVisualUntil) || 0); let move = "", k = 0, lead = 1, ax = NaN, ay = NaN;
  if (!p || !game.gourd) return null;
  if (v?.weaponKind === "benders-gourd" && now < until) { move = typeof v.gourdMove === "string" && GOURD_STD_POSE.moves[v.gourdMove] ? v.gourdMove : "tap"; lead = v.gourdLead < 0 ? -1 : 1; k = 1 - (until - now) / (Number(v.durationMs) || 240); ax = Number(v.aim?.x); ay = Number(v.aim?.y); }
  else if (gourdBodyAction(game, now, null, STD_BODY) && STD_BODY.move === "clap") { move = "clap"; k = STD_BODY.p; ax = Number(game.gourd.clap.ax); ay = Number(game.gourd.clap.ay); }
  if (!move) return null;
  if (!(Math.hypot(ax, ay) > 1e-6)) { ax = Number(game.save?.lastAim?.x) || 1; ay = Number(game.save?.lastAim?.y) || 0; }
  const m = Math.hypot(ax, ay) || 1, G = gourdStdGesture(move, k, still, STD_G); G.move = move; G.lead = lead; G.ax = ax / m; G.ay = ay / m;
  G.tilt = G.lean * G.ax; G.dx = G.step * G.ax * s; G.dy = G.step * G.ay * s * .6; return G;
}
// The arm(s) of the gesture over her sprite (`cx` her centre, `top` her sprite's top, px): from the shoulder toward the aim, the
// elbow bent a little, a fist with a water sheen; the striking hand (`lead` > 0 her right) or both. Inside the body's transform.
export function drawGourdArmsStd(ctx, cx, top, s, facing, G) {
  if (!G || !(G.weight > 0)) return;
  const A = GOURD_STD_POSE.arm, side = facing === "right" ? 1 : facing === "left" ? -1 : 0, sy = top + A.shoulderY * s, nx = -G.ay, ny = G.ax;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.globalAlpha = G.weight;
  const both = (GOURD_STD_POSE.moves[G.move] || GOURD_STD_POSE.moves.tap).both;
  for (let h = -1; h <= 1; h += 2) {
    if (!both && h !== G.lead) continue;
    const her = facing === "up" ? h : -h, sx = cx + (side ? side * A.sideX * s : her * A.shoulderX * s), off = both ? h * G.spread * .5 * s : 0; // her right is the screen's left when she faces us
    const hx = sx + G.ax * G.reach * s + nx * off, hy = sy + G.ay * G.reach * s * .7 + ny * off - G.lift * s;
    const ex = (sx + hx) / 2 + nx * h * A.elbow * s, ey = (sy + hy) / 2 + A.elbow * s;
    ctx.strokeStyle = A.sleeve; ctx.lineWidth = Math.max(2, s * A.width); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(ex, ey, hx, hy); ctx.stroke();
    ctx.fillStyle = A.hand; ctx.beginPath(); ctx.arc(hx, hy, Math.max(2, s * A.fist), 0, 7); ctx.fill();
    ctx.strokeStyle = C.water; ctx.lineWidth = Math.max(1, s * .022); ctx.globalAlpha = G.weight * (.45 + .45 * G.stop); ctx.beginPath(); ctx.arc(hx, hy, Math.max(3, s * A.fist * (1.35 + .35 * G.stop)), 0, 7); ctx.stroke(); ctx.globalAlpha = G.weight; // the water round the fist (brighter in the hit-stop)
  }
  ctx.restore();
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
// A clenched fist of water pointing along `a` (r px its half size; `mirror` -1 the other hand): the back of the hand with a lit
// sheen, four foam knuckles on the ridge, the curled fingers' seams, the thumb wrapped across, the wrist flowing back, drips.
function fistShape(ctx, x, y, a, r, alpha, steam, mirror = 1, t = -1, rip = false) { // rip: Riptide's white and pale cyan
  const F = L.fist; ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (mirror < 0) ctx.scale(1, -1); ctx.globalAlpha = alpha;
  ctx.fillStyle = steam ? C.steam : rip ? C.flash : C.water; ctx.strokeStyle = rip ? C.white : C.foam; ctx.lineWidth = Math.max(1, r * .09); ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(-r * F.wrist[0] * 1.15, -r * F.wrist[1] * .9); ctx.quadraticCurveTo(-r * .5, -r * .6, -r * .3, -r * .74); ctx.quadraticCurveTo(r * .5, -r * .98, r * .86, -r * .5);
  ctx.quadraticCurveTo(r * 1.02, 0, r * .86, r * .5); ctx.quadraticCurveTo(r * .5, r * .98, -r * .3, r * .74); ctx.quadraticCurveTo(-r * .5, r * .6, -r * F.wrist[0] * 1.15, r * F.wrist[1] * .9); ctx.closePath(); ctx.fill(); ctx.stroke(); // the hand and the wrist flowing back
  ctx.globalAlpha = alpha * .55; ctx.fillStyle = steam ? C.white : C.waterLit; ctx.beginPath(); ctx.ellipse(-r * .05, -r * .3, r * .42, r * .2, -.2, 0, 7); ctx.fill(); ctx.globalAlpha = alpha; // the sheen on its back
  ctx.fillStyle = steam ? C.white : C.foam; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(r * .8, (k - 1.5) * r * F.knuckle, r * .17, r * .15, 0, 0, 7); ctx.fill(); } // the knuckles
  ctx.strokeStyle = C.waterDeep; ctx.lineWidth = Math.max(1, r * .07); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(r * .66, (k - 1) * r * F.knuckle); ctx.lineTo(r * .3, (k - 1) * r * F.knuckle * .85); ctx.stroke(); } // the curled fingers' seams
  ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1, r * .2); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-r * .05, r * .66); ctx.quadraticCurveTo(r * .38, r * .62, r * .55, r * .12); ctx.stroke(); // the thumb across
  ctx.fillStyle = steam ? C.steam : C.waterLit; for (let k = 0; k < F.drips; k++) { const d = t < 0 ? .5 : (t * 1.7 + k * .37) % 1; ctx.globalAlpha = alpha * (1 - d) * .9; ctx.beginPath(); ctx.ellipse(r * (.5 - k * .35), r * (.75 + d * .9), r * .07, r * .1, 0, 0, 7); ctx.fill(); } // drips
  ctx.restore();
}
// The ripple rings on the floor round (x, y) where a fist rises (`w` the fist's size in px, `k` how far it has risen).
function riseRings(ctx, x, y, w, k, alpha) {
  const R = L.fist.ripple; ctx.globalAlpha = alpha * R.alpha; ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1, w * .18);
  for (let i = 0; i < R.rings; i++) { const rr = w * (R.r0 + R.grow * (k + i * .5)); ctx.beginPath(); ctx.ellipse(x, y, rr, rr * .45, 0, 0, 7); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// The tapering column of water from the floor at (x, y) up `h` px to its fist (a lit streak up its side).
function riseColumn(ctx, x, y, h, w, alpha, steam) {
  ctx.globalAlpha = alpha * .75; ctx.fillStyle = steam ? C.steam : C.water; ctx.beginPath(); ctx.moveTo(x - w * .6, y); ctx.quadraticCurveTo(x - w * .2, y - h * .5, x - w * .34, y - h); ctx.lineTo(x + w * .34, y - h); ctx.quadraticCurveTo(x + w * .2, y - h * .5, x + w * .6, y); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = alpha * .7; ctx.strokeStyle = steam ? C.white : C.waterLit; ctx.lineWidth = Math.max(1, w * .14); ctx.beginPath(); ctx.moveTo(x - w * .3, y - h * .1); ctx.quadraticCurveTo(x - w * .08, y - h * .5, x - w * .18, y - h * .92); ctx.stroke();
  ctx.globalAlpha = 1;
}
// A surge of water tapering back from (x, y) along -a for `len` px, `w` px wide at its head: the wake a big fist drives.
function surgeShape(ctx, x, y, a, len, w, alpha, steam) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = alpha * .7; ctx.fillStyle = steam ? C.steam : C.water;
  ctx.beginPath(); ctx.moveTo(0, -w); ctx.quadraticCurveTo(-len * .5, -w * .8, -len, -w * .1); ctx.lineTo(-len, w * .1); ctx.quadraticCurveTo(-len * .5, w * .8, 0, w); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = alpha; ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1, w * .14); ctx.lineCap = "round";
  for (let sd = -1; sd <= 1; sd += 2) { ctx.beginPath(); ctx.moveTo(-w * .2, sd * w * .85); ctx.quadraticCurveTo(-len * .45, sd * w * .7, -len * .85, sd * w * .15); ctx.stroke(); } // foam down its flanks
  ctx.restore();
}
// An open palm of water standing `ph` px tall on the floor at (x, y): the palm, four fingers and the thumb, foam rim and tips.
function palmShape(ctx, x, y, ph, alpha, edge, steam, lw, mirror = 1) {
  ctx.save(); ctx.translate(x, y); if (mirror < 0) ctx.scale(-1, 1); ctx.globalAlpha = alpha; ctx.fillStyle = steam ? C.steam : C.water; ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-ph * .16, 0); ctx.lineTo(-ph * .3, -ph * .5); ctx.quadraticCurveTo(-ph * .3, -ph * .9, 0, -ph * .9); ctx.quadraticCurveTo(ph * .32, -ph * .9, ph * .3, -ph * .5); ctx.lineTo(ph * .16, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); // the palm and its heel
  ctx.lineWidth = Math.max(lw, ph * .11); ctx.strokeStyle = steam ? C.steam : C.water; for (let i = 0; i < 4; i++) { const fx = (i - 1.5) * ph * .15, top = ph * (1.32 - Math.abs(i - 1.5) * .09); ctx.beginPath(); ctx.moveTo(fx, -ph * .82); ctx.lineTo(fx * 1.1, -top); ctx.stroke(); } // the fingers
  ctx.beginPath(); ctx.moveTo(ph * .26, -ph * .45); ctx.lineTo(ph * .46, -ph * .72); ctx.stroke(); // the thumb
  ctx.fillStyle = edge; for (let i = 0; i < 4; i++) { const fx = (i - 1.5) * ph * .15 * 1.1, top = ph * (1.32 - Math.abs(i - 1.5) * .09); ctx.beginPath(); ctx.arc(fx, -top, ph * .05, 0, 7); ctx.fill(); } // foam fingertips
  ctx.restore(); ctx.globalAlpha = 1;
}
// One curling crest at (x, y) (its root) `h` px tall, hooking over toward screen direction (dx, dy) (unit), `w` px wide: the face of
// the wave, its lip of foam and three foam claws flung off its tip. Drawn with the current fill (water) and foam.
function crestShape(ctx, x, y, dx, dy, h, w, alpha, foam, water) {
  const nx = -dy, ny = dx, c = .55, tipX = x + dx * h * c * .75, tipY = y - h * .62 + dy * h * c * .6;
  ctx.globalAlpha = alpha * .8; ctx.fillStyle = water; ctx.beginPath(); ctx.moveTo(x - nx * w, y - ny * w * .5);
  ctx.quadraticCurveTo(x - nx * w * .4, y - h * .9, x + dx * h * c * .35, y - h); ctx.quadraticCurveTo(x + dx * h * c, y - h * .95 + dy * h * c, tipX, tipY); // up the back and over the top to the tip
  ctx.quadraticCurveTo(x + dx * h * .2, y - h * .55, x + nx * w, y + ny * w * .5); ctx.closePath(); ctx.fill(); // under the curl, back to the root
  ctx.globalAlpha = alpha; ctx.strokeStyle = foam; ctx.lineWidth = Math.max(1, h * .12); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - nx * w * .3, y - h * .78); ctx.quadraticCurveTo(x + dx * h * c * .4, y - h * 1.02, tipX, tipY); ctx.stroke(); // the lip
  ctx.lineWidth = Math.max(1, h * .07); ctx.beginPath(); for (let k = -1; k <= 1; k++) { ctx.moveTo(tipX, tipY); ctx.lineTo(tipX + (dx * .5 + nx * k * .45) * h * .3, tipY + h * (.14 + .05 * Math.abs(k)) + dy * h * .1); } ctx.stroke(); // the claws
}
// The ward round (x, y) (her feet): a wall of water whose top is a ring of curling crests hooking outward, turning; the far half
// first. `grow` its height (rise), `fall` its collapse (it sinks and a splash ring spreads), `flash` a perfect parry's brightness.
function wardWall(ctx, x, y, u, spin, grow, fall, flash, steam) {
  const W = L.ward, S = L.water.waves.ward, R = W.radius * u * (.88 + .12 * Math.min(1, grow)) * (1 + fall * L.water.ward.sink), H = W.height * u * grow * (1 - fall) ** 1.5;
  if (H < 1) return;
  waveRing2D(ctx, x, y, R, H, spin, S, 1 - fall * fall, steam ? C.steam : flash > 0 ? C.waterLit : C.water, steam || flash > 0 ? C.white : C.foam, 1);
}
// One continuous wave round (x, y) in the Standard View (wardWall, the vortex's rim): R px radius, H px tall, turned `spin`, from a
// waveArc spec S (crests, heights, curl toward S.dir). Its far half, then its near half: each one filled body (the floor ellipse up
// to a top edge that rises into every crest), a deeper band at its foot, foam all along the rim line, and at each crest a lip
// curling over from the rim (rooted on it, the same water) with foam along it. Nothing apart from the body; nothing allocated.
const WAVE2D = 48; // samples per half (24 drew each crest in four straight strokes: a zigzag crown)
function waveRing2D(ctx, x, y, R, H, spin, S, alpha, water, foam, flatK) {
  const n = S.copies * S.per, flat = .5 * flatK;
  for (let pass = 0; pass < 2; pass++) { const a0 = pass ? 0 : Math.PI; // far half (screen up: sin < 0) first
    for (let layer = 0; layer < 2; layer++) { ctx.globalAlpha = alpha * (layer ? .35 : pass ? .5 : .32); ctx.fillStyle = layer ? C.waterDeep : water; ctx.beginPath();
      for (let i = 0; i <= WAVE2D; i++) { const a = a0 + i / WAVE2D * Math.PI, h = waveTop(S, a - spin, n) * H * (layer ? .35 : 1); const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R * flat - h; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      for (let i = WAVE2D; i >= 0; i--) { const a = a0 + i / WAVE2D * Math.PI; ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R * flat); } ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = alpha * .9; ctx.strokeStyle = foam; ctx.lineWidth = Math.max(1, H * .06); ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.beginPath(); // the rim's foam line
    for (let i = 0; i <= WAVE2D; i++) { const a = a0 + i / WAVE2D * Math.PI, h = waveTop(S, a - spin, n) * H, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R * flat - h; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
    for (let k = 0; k < n; k++) { const a = spin + (k + WAVE_PEAK) / n * TAU, sn = Math.sin(a); if ((sn >= 0) !== (pass === 1)) continue; // each crest's lip, curling over from the rim
      const cs = Math.cos(a), hk = S.heights[k % S.heights.length], top = (S.wall + S.rise * hk) * H, px = x + cs * R, py = y + sn * R * flat - top;
      const ox = cs * S.dir, oy = sn * flat * S.dir, tx = -sn * (S.dir > 0 ? 1 : -1), ty = cs * flat * (S.dir > 0 ? 1 : -1), om = Math.hypot(ox, oy) || 1, d = H * S.rise * hk * .62; // a short hook, not a spike
      const dx = (ox / om) * (1 - S.lean) + tx * S.lean, dy = (oy / om) * (1 - S.lean) + ty * S.lean, ex = px + dx * d, ey = py + dy * d * .6 + d * .75, w = H * .26 * hk;
      ctx.globalAlpha = alpha * .85; ctx.fillStyle = water; ctx.beginPath(); ctx.moveTo(px - dx * w, py + w * .6); ctx.quadraticCurveTo(px + dx * d * .55, py - d * .55, ex, ey); // up over the top to the tip
      ctx.quadraticCurveTo(px + dx * d * .45, py + d * .05, px + dx * w * .3, py + w); ctx.closePath(); ctx.fill(); // under the curl back to the rim
      ctx.globalAlpha = alpha; ctx.strokeStyle = foam; ctx.lineWidth = Math.max(1, H * .07); ctx.beginPath(); ctx.moveTo(px - dx * w * .8, py + w * .2); ctx.quadraticCurveTo(px + dx * d * .55, py - d * .55, ex, ey); ctx.stroke();
      ctx.fillStyle = foam; ctx.beginPath(); ctx.arc(ex, ey, Math.max(1, H * .055), 0, TAU); ctx.fill(); } } // the curl's rolled-over end
  ctx.globalAlpha = 1;
}
// The rim's height (of the whole) at angle a round a ring of n crests from spec S (as waveArc's columns: troughs between crests).
const WAVE_PEAK = .5 ** (1 / .7); // where in a crest's span its peak is (S.shape .7)
function waveTop(S, a, n) {
  const f = ((a / TAU) % 1 + 1) % 1 * n, k = Math.floor(f), u = f - k, c = Math.sin(Math.PI * u ** S.shape) ** 2;
  return S.wall + S.rise * S.heights[k % S.heights.length] * c;
}
// Slipstream's wake in the Standard View along her footprints (newest first in TRAIL, filled by slipTrail): a ribbon of water with
// foam edges that widens with the stacks, crest flicks at its edges, spray where she turns; at the cap a bow wave at her feet and
// the slip-through ring of chasing curls round them.
function slipTrail(K) {
  const SL = K.slip, N = G.slipstream.trail; TRAIL.n = 0; if (!(SL.n > 0) || SL.count < 2) return 0;
  const k = Math.max(0, Math.min(1, SL.k)), T = L.trail, wide = (T.width[0] + (T.width[1] - T.width[0]) * k) * (SL.max ? L.water.slip.capWide : 1); let n = 0, moving = 0;
  for (let j = 0; j < SL.count && n < N; j++) { const i = (SL.head - 1 - j + N * 2) % N, x = SL.trail[i * 2], y = SL.trail[i * 2 + 1]; if (!Number.isFinite(x + y)) break;
    if (n > 0) { const d = Math.hypot(x - TRAIL.pts[(n - 1) * 3], y - TRAIL.pts[(n - 1) * 3 + 1]); if (d < .015) continue; moving += d; }
    TRAIL.pts[n * 3] = x; TRAIL.pts[n * 3 + 1] = y; TRAIL.pts[n * 3 + 2] = wide * (.45 + .55 * Math.min(1, n / 2)) * (1 + n * .08); n++; }
  if (n < 2 || moving < L.water.slip.minMove) return 0;
  const bx = TRAIL.pts[3] - TRAIL.pts[0], by = TRAIL.pts[4] - TRAIL.pts[1], bm = Math.hypot(bx, by) || 1; TRAIL.pts[0] += bx / bm * T.heel; TRAIL.pts[1] += by / bm * T.heel; // behind her heels
  TRAIL.n = n; return k;
}
const TP = { x: 0, y: 0 }, TS = new Float64Array(G.slipstream.trail * 2); // a trail point and the screen points (fixed)
// The screen point on side `sd` (-1 left, 1 right) of the wake's j-th of n points, its half width there (s px a tile), into TP.
function wakeSide(j, sd, n, s) {
  const jn = Math.min(n - 1, j + 1), jp = Math.max(0, j - 1); let dx = TS[jp * 2] - TS[jn * 2], dy = TS[jp * 2 + 1] - TS[jn * 2 + 1]; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
  // tapering to a point at its end, as Close View's ribbon
  const w = TRAIL.pts[j * 3 + 2] * s * (1 - j / Math.max(1, n - 1)) ** .6; TP.x = TS[j * 2] - dy * w * sd; TP.y = TS[j * 2 + 1] + dx * w * sd * .6; return TP;
}
function drawSlip(ctx, K, toScreen, s, t, still, steam, cv) {
  const SL = K.slip, T = L.trail, k = slipTrail(K), n = TRAIL.n; if (n < 2) return;
  const cap = !!SL.max, water = steam ? C.steam : cap ? C.waterLit : C.water, foam = steam ? C.white : C.foam;
  for (let j = 0; j < n; j++) { TP.x = TRAIL.pts[j * 3]; TP.y = TRAIL.pts[j * 3 + 1]; const q = toScreen(TP); TS[j * 2] = q[0]; TS[j * 2 + 1] = q[1]; }
  // the ribbon: one body of water tapering to its end (its spans drawn apart overlapped into bands); then the foam along both edges
  ctx.fillStyle = water; ctx.globalAlpha = (T.alpha[0] + (T.alpha[1] - T.alpha[0]) * k) * .85; ctx.beginPath();
  for (let j = 0; j < n; j++) { const q = wakeSide(j, -1, n, s); if (j) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }
  for (let j = n - 1; j >= 0; j--) { const q = wakeSide(j, 1, n, s); ctx.lineTo(q.x, q.y); } ctx.closePath(); ctx.fill();
  ctx.strokeStyle = steam ? C.white : C.waterLit; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = Math.max(1, s * (.03 + .05 * k)); ctx.globalAlpha = .45 + .35 * k; ctx.beginPath(); for (let j = 0; j < n; j++) { if (j) ctx.lineTo(TS[j * 2], TS[j * 2 + 1]); else ctx.moveTo(TS[0], TS[1]); } ctx.stroke(); // the lit streak down its middle
  ctx.strokeStyle = foam; ctx.lineWidth = Math.max(1, s * T.rim * (cap ? 1.6 : 1));
  for (let sd = -1; sd <= 1; sd += 2) { ctx.globalAlpha = .55 + .4 * k; ctx.beginPath(); for (let j = 0; j < n; j++) { const q = wakeSide(j, sd, n, s); if (j) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); } ctx.stroke(); }
  // crest flicks at its edges, more with the stacks
  const flicks = Math.round(T.flicks * (cap ? 1 : k)); for (let q = 0; q < flicks; q++) { const j = Math.min(n - 1, 1 + q), sd = q % 2 ? 1 : -1, P = wakeSide(j, sd, n, s), px = P.x, py = P.y, jn = Math.min(n - 1, j + 1);
    let dx = TS[j * 2] - TS[jn * 2], dy = TS[j * 2 + 1] - TS[jn * 2 + 1]; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m; const ox = -dy * sd, oy = dx * sd * .6, om = Math.hypot(ox, oy) || 1;
    crestShape(ctx, px, py, ox / om, oy / om, s * .3 * (1 - q * .12) * (.6 + .4 * k), s * .08, .9 - q * .1, foam, water); }
  // spray where she turns
  if (n >= 4) { const ax = TS[0] - TS[2], ay = TS[1] - TS[3], bx = TS[2] - TS[4], by = TS[3] - TS[5], turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    if (Math.abs(turn) > T.turn) { const sd = turn > 0 ? -1 : 1, am = Math.hypot(ax, ay) || 1, ox = -ay / am * sd, oy = ax / am * sd; ctx.fillStyle = foam; ctx.globalAlpha = Math.min(1, Math.abs(turn) / (T.turn * 3));
      for (let i = 0; i < 6; i++) { const d = s * (.12 + i * .05), h = s * (.06 + (i % 3) * .05) * (still ? 1 : .7 + .3 * Math.sin(t * 20 + i)); ctx.beginPath(); ctx.arc(TS[0] + ox * d + (i - 2.5) * s * .03, TS[1] + oy * d * .6 - h, s * .025, 0, 7); ctx.fill(); } } }
  if (!cap || cv) { ctx.globalAlpha = 1; return; }
  // at the cap: the bow wave at her feet (two curling ridges back from them) and the slip-through ring
  const hx = TS[0], hy = TS[1], am = Math.hypot(TS[0] - TS[2], TS[1] - TS[3]) || 1, fx = (TS[0] - TS[2]) / am, fy = (TS[1] - TS[3]) / am, bowX = hx + fx * s * (T.heel + .12), bowY = hy + fy * s * (T.heel + .12) * .6;
  for (let sd = -1; sd <= 1; sd += 2) { const ex = bowX - fx * s * T.bow + -fy * sd * s * T.bow * .8, ey = bowY - fy * s * T.bow * .6 + fx * sd * s * T.bow * .5; ctx.globalAlpha = .9; ctx.strokeStyle = foam; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(bowX, bowY); ctx.quadraticCurveTo((bowX + ex) / 2 + -fy * sd * s * .1, (bowY + ey) / 2 - s * .06, ex, ey); ctx.stroke(); }
  const spin = still ? 0 : -t * 3, R = T.ring * s; ctx.strokeStyle = water; ctx.lineWidth = Math.max(1.5, s * .035); ctx.globalAlpha = .8; // the slip-through ring: arcs chasing round her feet
  for (let i = 0; i < 5; i++) { const a0 = spin + i / 5 * Math.PI * 2; ctx.beginPath(); ctx.ellipse(bowX - fx * s * (T.heel + .12), bowY - fy * s * (T.heel + .12) * .6, R, R * .45, 0, a0, a0 + .7); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// The water of the gourd: everything in game.gourd (Standard View; Close View's floor through `capture`).
// A point at a rule position (the rules' y + .45 centre) on screen; on Close View's floor moved by closeDy, as the models are.
const CVP = { x: 0, y: 0 }; let CV_TS = null, CV_DY = 0;
function atRule(q) { CVP.x = q.x; CVP.y = q.y + CV_DY; return CV_TS(CVP); }
export function drawGourd(ctx, game, toScreen, s, t, capture = null) {
  gourdWaterColors(game); const K = game?.gourd; if (!K) return;
  const still = stillOf(game), cv = typeof capture?.captureActor === "function", p = game.player, now = Number(game.lastUpdateNow) || 0, steam = typeof game.emberScale === "function" && game.emberScale() > 1; // Ember Form: scalding steam
  CV_TS = toScreen; CV_DY = cv ? L.water.closeDy : 0; // Close View's floor: what stands at a rule position moves onto the actors (closeDy), as its models do
  ctx.save(); try {
    // Slipstream's wake (Close View: a model ribbon, crests, spray and the cap's bow wave and ring)
    if (!cv) drawSlip(ctx, K, toScreen, s, t, still, steam, cv);
    const SL = K.slip;
    if (SL.ring > 0) { const [x, y] = toScreen({ x: p.x + .5, y: p.y + .8 }), f = SL.ring / G.slipstream.through.ring; ctx.globalAlpha = f; ctx.strokeStyle = C.waterLit; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, s * (.3 + (still ? 0 : .35 * (1 - f))), s * (.14 + (still ? 0 : .15 * (1 - f))), 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    // tide pools, a few small crests round their rims
    for (const q of K.pools) { if (!q.on) continue; const [x, y] = atRule(q), R = G.crash.pool.radius * s, f = Math.min(1, q.left / .4), PW = L.water.pool; ctx.globalAlpha = .35 * f; ctx.fillStyle = C.water; ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, 7); ctx.fill(); ctx.globalAlpha = .6 * f; ctx.strokeStyle = C.waterLit; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke();
      const sp = still ? 0 : t * .4; for (let i = 0; i < PW.crests; i++) { const a = sp + i / PW.crests * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), m = Math.hypot(cs, sn * .55) || 1; crestShape(ctx, x + cs * R, y + sn * R * .55, cs / m, sn * .55 / m, s * PW.heights[i % PW.heights.length] * 1.4, s * .06, .8 * f, C.foam, C.water); } }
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
        const sp = gourdSpout(fx, fy - .35 * s, s, p.facing, SPOUT), f = Math.min(1, (c - K.times.medium) / Math.max(.05, full - K.times.medium)); fistShape(ctx, sp.x, sp.y - s * .12, -Math.PI / 2, s * (.16 + .2 * f), .85, steam, 1, still ? -1 : t); }
      ctx.globalAlpha = 1;
    }
    // the ward: a wall of water round her whose top is a ring of curling crests; it surges up, stands, crashes into a splash ring
    // (Close View: models). A perfect parry flashes its foam white and pale cyan.
    const WP = gourdWardPhase(game, now, still);
    if (WP.on && !cv) wardWall(ctx, fx, fy, s, still ? 0 : t * L.ward.spin, WP.grow, WP.fall, WP.flash, steam);
    if (WP.flash > 0) { const f = WP.flash; ctx.globalAlpha = f; ctx.strokeStyle = f > .5 ? C.white : C.flash; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.ellipse(fx, fy - s * .3, s * (.6 + (still ? 0 : .5 * (1 - f))), s * (.35 + (still ? 0 : .3 * (1 - f))), 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    // the vortex: three spiral arms turning, curling crests riding its rim the way it turns, the gold pulse in the clap's perfect band
    const V = K.vortex, VW = L.water.vortex, VS = L.water.waves.vortex, CLv = K.clap; let vOn = V.on, vx = V.x, vy = V.y, vR = 1, vH = 1, vSpin = still ? 0 : -t * 5, burst = -1;
    if (!vOn && CLv.life > 0 && CLv.vortex) { const k = 1 - CLv.life / G.clap.life; vx = CLv.x; vy = CLv.y; // its end at the clap: in on itself, then the burst
      if (k < VW.collapse) { const e = still ? .5 : (k / VW.collapse) ** 1.4; vOn = true; vR = 1 - (1 - VW.inR) * e; vH = 1 - (1 - VW.inH) * e; vSpin *= 1 + VW.inSpin * e; } else if (!still) burst = (k - VW.collapse) / (1 - VW.collapse); }
    if (vOn) { VP.x = vx; VP.y = vy; const [x, y] = atRule(VP), R = G.vortex.radius * s * VW.r * vR, spin = vSpin, w = game.chargeWindow ? game.chargeWindow() : 1, Pf = G.clap.perfect, mid = (Pf[0] + Pf[1]) / 2, half = (Pf[1] - Pf[0]) / 2 * w, gold = V.on && V.age >= mid - half && V.age <= mid + half;
      ctx.globalAlpha = .3; ctx.fillStyle = C.waterDeep; ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, 7); ctx.fill(); // the bowl
      ctx.globalAlpha = .85; ctx.strokeStyle = steam ? C.steam : C.waterLit; ctx.lineWidth = Math.max(2, s * .06);
      for (const k of ARC) { ctx.beginPath(); for (let i = 0; i <= 12; i++) { const f = i / 12, r = R * (1 - f * .9), q = spin + k * Math.PI * 2 / 3 + f * 3.2; i ? ctx.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r * .55) : ctx.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r * .55); } ctx.stroke(); }
      waveRing2D(ctx, x, y, R, G.vortex.radius * s * VW.h * vH * L.water.vortex.flatH, spin * .6, VS, .95, steam ? C.steam : C.water, steam ? C.white : C.foam, 1.1); // its rim: one wave swirling round
      if (gold) { ctx.globalAlpha = still ? .7 : .5 + .4 * Math.sin(t * 24); ctx.strokeStyle = C.perfect; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.ellipse(x, y, R * 1.05, R * .58, 0, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1; }
    if (burst >= 0) { VP.x = vx; VP.y = vy; const [x, y] = atRule(VP), B = VW.burst, R = G.vortex.radius * s * (B[0] + (B[1] - B[0]) * Math.sqrt(burst)); // the crown of crests bursting out of the eye
      waveRing2D(ctx, x, y, R, s * VW.burstH * Math.sin(Math.PI * Math.min(1, burst * 1.15)), t * 2, L.water.waves.ward, 1 - burst * burst, steam ? C.steam : C.waterLit, C.white, 1); }
    // the clap's two hands slamming together across the aim
    const CL = K.clap; if (CL.life > 0) { const [x, y] = atRule(CL), f = CL.life / G.clap.life, close = still ? 0 : Math.max(0, (f - .5) * 2), nx = -CL.ay, ny = CL.ax, Lh = G.clap.length / 2 * s, P0 = L.clap;
      for (let sd = -1; sd <= 1; sd += 2) { const d = (sd < 0 ? CL.neg : CL.pos) * s * close, hx = x + nx * sd * d, hy = y + ny * sd * d * .55;
        ctx.globalAlpha = (CL.echo ? G.extra.alpha : 1) * Math.min(1, f * 1.6); ctx.strokeStyle = steam ? C.steam : C.water; ctx.lineWidth = Math.max(3, s * .16); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(hx - CL.ax * Lh, hy - CL.ay * Lh * .55); ctx.lineTo(hx + CL.ax * Lh, hy + CL.ay * Lh * .55); ctx.stroke();
        ctx.strokeStyle = CL.kind === "perfect" ? C.perfect : C.foam; ctx.lineWidth = Math.max(1, s * .04); ctx.stroke();
        // a palm of water standing up off the wall of water, facing the other hand
        const edge = CL.kind === "perfect" ? C.perfect : C.foam, al = ctx.globalAlpha * .9;
        if (!cv) palmShape(ctx, hx + CL.ax * Lh * P0.at, hy + CL.ay * Lh * P0.at * .55, s * P0.palm, al, edge, steam, Math.max(1, s * .03), (nx * sd) < 0 ? -1 : 1); }
      if (close < P0.burst) { const k = 1 - close / P0.burst; ctx.globalAlpha = k * .9; ctx.fillStyle = C.foam; for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2, d = s * (.2 + .4 * k); ctx.beginPath(); ctx.arc(x + Math.cos(q) * d, y + Math.sin(q) * d * .55 - s * .25, s * .05, 0, 7); ctx.fill(); } } // the burst where they meet
      ctx.globalAlpha = 1; }
    // the Tide Fist: a big fist (2.5-3x a tap fist) driving in, down-forward for the slam, level for the punch, its surge behind it;
    // the slam's shock and spray where it lands
    const TF = K.tide; if (TF.life > 0) { const [x, y] = atRule(TF), f = TF.life / G.tide.life, T = L.tide, al = Math.min(1, f * 1.5), arrive = still ? 1 : Math.min(1, (1 - f) / L.water.tide.arrive);
      if (!TF.punch) { const k = 1 - f, R = TF.r * s * (T.shock[0] + T.shock[1] * k); ctx.globalAlpha = al * .35; ctx.fillStyle = C.water; ctx.beginPath(); ctx.ellipse(x, y, R, R * .5, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = al * .9; ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.ellipse(x, y, R, R * .5, 0, 0, 7); ctx.stroke();
        ctx.fillStyle = C.waterLit; if (!cv && arrive >= 1) for (let i = 0; i < T.spray; i++) { const q = i / T.spray * Math.PI * 2, d = R * (.75 + .25 * ((i * 7) % 3) / 2), hh = s * T.sprayH * (1 - k * .6); ctx.beginPath(); ctx.ellipse(x + Math.cos(q) * d, y + Math.sin(q) * d * .5 - hh, s * .045, s * .09, 0, 0, 7); ctx.fill(); } }
      if (!cv) { const sx = TF.ax, sy = TF.ay * .55, lean = TF.punch ? 0 : T.lean, dx = sx * (1 - lean), dy = sy * (1 - lean) + lean, m = Math.hypot(dx, dy) || 1, fa = Math.atan2(dy / m, dx / m), r = s * T.size, back = s * T.surge * (1 - arrive);
        const hx = x - Math.cos(fa) * (back + r * .6), hy = y - Math.sin(fa) * (back + r * .6) - (TF.punch ? s * .3 : r * .55);
        surgeShape(ctx, hx - Math.cos(fa) * r * .5, hy - Math.sin(fa) * r * .5, fa, r * (1.6 + 1.4 * (1 - arrive)), r * .7, al, steam); fistShape(ctx, hx, hy, fa, r, al, steam, Math.cos(fa) < 0 ? -1 : 1, still ? -1 : t); }
      ctx.globalAlpha = 1; }
    // the water pours from the spout (above her left shoulder) down to each of her fists while it runs out along the ground
    if (!cv) { let first = true; const sp = gourdSpout(fx, fy - .35 * s, s, p.facing, SPOUT);
      for (const r of K.ripples) { if (!r.on || r.phase !== "run") continue; const [x, y] = atRule(r);
        if (first) { ctx.lineCap = "round"; ctx.globalAlpha = .85; first = false; }
        for (let k = 0; k < 2; k++) { ctx.strokeStyle = k ? (steam ? C.white : C.waterLit) : steam ? C.steam : C.water; ctx.lineWidth = Math.max(k ? 1.2 : 3, s * (k ? .045 : .12)); // a rope of water with a lit core (a thin line read as a needle)
          ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.quadraticCurveTo(sp.x + (x - sp.x) * .2, sp.y - s * .25, x, y); ctx.stroke(); } }
      ctx.globalAlpha = 1; }
    // ripples and fists: hers a one-two pair staggered apart across the aim; the first Echo's a mirror hand from the other side,
    // the second Echo's a fist punching down from above; copies fainter
    const F = L.fist, E = L.echo, rip = now < (Number(game.gourdRiptideUntil) || 0);
    if (rip && !cv) waveRing2D(ctx, fx, fy, s * L.water.riptide.ring, s * L.water.riptide.h * 1.6, still ? 0 : -t * L.water.riptide.spin, L.water.waves.ward, .9, C.flash, C.white, 1); // Riptide: a current of crests round her feet
    for (let pi = 0; pi < 2; pi++) for (const r of pi ? K.extras : K.ripples) { if (!r.on) continue; const a = Math.atan2(r.dy, r.dx), al = r.kind === "own" ? 1 : G.extra.alpha * L.water.echo.alpha, ix = pi && r.kind === "echo" ? (r.ix | 0) : -1, hand = r.hand < 0 ? -1 : 1;
      if (r.phase === "run") { const [x, y] = atRule(r); ctx.globalAlpha = .8 * al; ctx.strokeStyle = C.waterLit; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.moveTo(x - Math.cos(a - .5) * s * .3, y - Math.sin(a - .5) * s * .3 * .55); ctx.lineTo(x, y); ctx.lineTo(x - Math.cos(a + .5) * s * .3, y - Math.sin(a + .5) * s * .3 * .55); ctx.stroke(); continue; } // the V-wake
      const sc = Number(r.scale) || 1, rise = r.phase === "rise" ? Math.min(1, r.t / G.fist.contact) : 1, fade = r.phase === "fade" ? 1 - r.t / G.fist.fade : 1, rr = s * (r.crash ? F.crash : F.size) * sc, h = s * F.rise * rise * (r.crash ? 1.4 : 1) * sc;
      const side = r.crash || ix >= 1 ? 0 : hand * (ix === 0 ? E.side * F.side : F.side) * sc, fwd = r.crash || ix >= 1 ? 0 : hand * F.stagger * sc; RP.x = r.x + Math.cos(a) * fwd - Math.sin(a) * side; RP.y = r.y + Math.sin(a) * fwd + Math.cos(a) * side;
      const [x, y] = atRule(RP); riseRings(ctx, x, y, rr, rise, al * fade);
      if (cv) continue; // Close View: the fists are models (GOURD_WATER_MODELS)
      if (ix >= 1) { const drop = s * E.above * (1 - (still ? 1 : rise)), yy = y - rr * 1.1 - drop; surgeShape(ctx, x, yy - rr * .6, Math.PI / 2, rr * 1.8 + drop * .5, rr * .8, al * fade, steam); fistShape(ctx, x, yy, Math.PI / 2, rr * 1.25, al * fade, steam, 1, still ? -1 : t); continue; } // from above, knuckles down
      riseColumn(ctx, x, y, h, rr, al * fade, steam);
      const fa = r.crash ? -Math.PI / 2 : Math.cos(a) < 0 ? Math.PI + .5 * -hand : -.5 * hand, mir = Math.cos(a) < 0 ? -hand : hand; // knuckles up and out (the crash's straight up)
      if (r.crash) for (let sd = -1; sd <= 1; sd += 2) fistShape(ctx, x + sd * rr * .55, y - h, fa + sd * .18, rr * .9, al * fade, steam, sd, still ? -1 : t, rip && !pi); // the crash: two fists side by side
      else fistShape(ctx, x, y - h, fa, rr, al * fade, steam, mir, still ? -1 : t, rip && !pi); }
    for (const f of K.splashes) { if (!(f.life > 0)) continue; const [x, y] = atRule(f), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.2 - .3 * k); ctx.globalAlpha = .55 * k; ctx.strokeStyle = f.kind === "parry" ? C.flash : C.foam; ctx.lineWidth = Math.max(1.5, s * .05 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } finally { ctx.restore(); }
}
const RP = { x: 0, y: 0 }, VP = { x: 0, y: 0 }; // a fist's spot, the vortex's (fixed)
