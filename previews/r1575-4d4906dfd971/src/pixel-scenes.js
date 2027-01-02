// Living-painting scenes: data for pixel-scene.ts. Each scene is a native size, a loop period, a named palette and
// ordered layers; nothing here is code but small builders that lay scenes out. In the game (2026-12-08): the story
// scenes of scenes.ts draw from GAME_STORY_SCENES (pixel-story.ts turns a scenes.ts plan into a sequence), the Sky
// Glimpse plays PIXEL_SEQUENCES.glimpseSky, and Options -> System -> Scene Theatre plays every entry of PIXEL_SCENES
// and PIXEL_SEQUENCES.
//
// ------------------------------------------------------------------ dictating a scene (a guide)
// Tim dictates a scene in plain words; it becomes one of three things here.
//
// 1. A generated scene, when the words name a place, a time, a sky, a landmark and figures. Example dictation:
//      "A night moor under an aurora, a standing stone on the right, the Wayfarer walking in from the left."
//    becomes one line (pixel-compose.ts lists every choice):
//      composeScene({ setting: "moor", time: "night", sky: "aurora", landmark: "standingStone",
//                     figures: [{ who: "wayfarer", action: "walk", from: "offLeft", to: "centre" }] }, 1)
//    Try other seeds (1, 2, 3 ...) for other ridges, clouds and stars; keep the one that reads best.
//    Settings: moor gorge forest ruin shore town. Times: dusk night dawn storm day. Skies: aurora stars moon clouds rain.
//    Landmarks: standingStone watcherTomb bellTower none. Figures: wayfarer stranger beast; walk stand kneel cue.
//    Moods: calm warm cold eerie.
//
// 2. A short story (a sequence), when the words describe shots. Example dictation:
//      "Dusk on the moor; the Wayfarer walks in. Cut closer: a stranger steps out from behind the stone. Caption: 'A
//       light, this far out?' Then night, and the camera rises to the aurora."
//    becomes a sequence like PIXEL_SEQUENCES.stoneOnTheMoor below, in the scenes.ts shot shape:
//      { id, title, w: 180, h: 320, scenes: { name: scene }, caption: { color: "pa3", shadow: "ink" },
//        end: { kind: "fade" | "lids", duration: ms },
//        shots: [{ scene: "name", duration: ms, camera: "still" | "pan" | "push" | "shake" | { from: [x, y], to: [x, y] },
//                  transition: "cut" | "fade" | "dissolve", caption: "One line." or captions: [{ text, at: [ms, ms] }],
//                  choreography: [{ actor: "wayfarer", cue: "enter-left", to: [44] }] }] }
//    Places are percentages of the scene ([x] stands the figure on the ground). Cues: enter-left enter-right
//    exit-left exit-right approach walk step-out kneel raise hold answer vanish. A scene painted larger than 180x320
//    gives "pan" and "push" room to move.
//
// 3. A story scene in the game, when the words go with a moment in scenes.ts: add a GAME_STORY_SCENES entry (a compose
//    spec plus any extra layers) and name it as the shot's `scene` in SCENE_DEFINITIONS; keep the shot's `panel`, which
//    the old painted renderer still uses. The shot's effect may be "embers", "fog" or "signal" (pixel-story.ts
//    STORY_EFFECTS draws them).
//    A painting made whole rather than composed is a `build` entry (Omnividence's omniFlatland, omniBehold, omniCliff); a
//    shot can then carry the sequence's own timed `captions` (styled by the definition's `captionStyles`), `transition`,
//    `key`, `inserts` (an intercut) and `flashes` (at most three, never under reduced motion), as scenes.ts trio-behold does.
//    The `vector` layer draws flat figures, circles, shaded balls and boxes in a plane seen through a tilting view, all
//    keyed on the story clock; `streaks` tears lines and bands across the frame.
//
// Captions are drawn in the pixel font (capitals, 7 pixels tall) and wrap to the frame. Every scene, story and
// Glimpse here is listed in the Scene Theatre, so a new one can be watched in the game as soon as it is added.
import { TOMB, wayfarerSprite, strangerSprite, SIGIL } from "./pixel-figures.js?v=r1575-4d4906dfd971";
import { timePalette, composeScene } from "./pixel-compose.js?v=r1575-4d4906dfd971";

// One palette for the night scenes: sky, aurora, slate, moss, pale shrine stone, water, lantern amber.
export const NIGHT_PALETTE = {
  ink: "#05060c", sky0: "#080b18", sky1: "#0d1226", sky2: "#131b36", sky3: "#1a2747", sky4: "#213556", sky5: "#2b4766",
  au0: "#173f4c", au1: "#1d6566", au2: "#28957c", au3: "#4fd39a", au4: "#b4ffd2",
  vi0: "#271f4a", vi1: "#40306f", vi2: "#6b45a0", vi3: "#a874d0",
  st0: "#07080f", st1: "#0e121d", st2: "#161d2b", st3: "#212b3b", st4: "#2f3d4f", st5: "#4a5b6c", st6: "#71889a",
  mo0: "#14241f", mo1: "#1f3b2c", mo2: "#35633f",
  pa0: "#4c5868", pa1: "#7e8b9a", pa2: "#b3c0c8", pa3: "#e3ece8", gl0: "#5fe0d0", gl1: "#c8fff4",
  wa0: "#35597a", wa1: "#6593b4", wa2: "#a9cde4", wa3: "#eef8ff",
  mi0: "#2c3a52", mi1: "#46597a", mi2: "#7389a6", mi3: "#a8bccd",
  am0: "#2c1810", am1: "#5e2e18", am2: "#a9531f", am3: "#e8963a", am4: "#ffd77a",
};

// The Wayfarer facing right, lantern held out; two frames of cloak and lantern sway.
const WAYFARER = [
  [
    "........###...........",
    ".......#####..........",
    "......#######.........",
    "......########........",
    "......#########.......",
    "......########........",
    ".......######.........",
    ".......#####..........",
    "....##########........",
    "...############.......",
    "..##############......",
    "..###############.....",
    "..################....",
    "..########.########...",
    "..#######....######...",
    "..#######......###....",
    "..########......#.....",
    "..########......#.....",
    "..########.....fff....",
    "..#########...fLLLf...",
    "..#########...fLLLf...",
    ".##########...flllf...",
    ".##########....fff....",
    ".###########..........",
    ".###########..........",
    "#############.........",
    "#############.........",
    "##############........",
    "##############........",
    "###############.......",
    ".##############.......",
    "..####...####.........",
    "..###.....###.........",
  ],
  [
    "........###...........",
    ".......#####..........",
    "......#######.........",
    "......########........",
    "......#########.......",
    "......########........",
    ".......######.........",
    ".......#####..........",
    "....##########........",
    "...############.......",
    "..##############......",
    "..###############.....",
    "..################....",
    "..########.########...",
    "..#######....######...",
    "..#######......###....",
    "..########.......#....",
    "..########.......#....",
    "..########......fff...",
    "..#########....fLLLf..",
    "..#########....fLLLf..",
    ".##########....flllf..",
    ".##########.....fff...",
    ".###########..........",
    ".###########..........",
    "#############.........",
    "#############.........",
    "##############........",
    "##############........",
    "##############........",
    ".###############......",
    "..####...#####........",
    "..###.....###.........",
  ],
];

// Lay the shrine scene out on a w x h frame. Positions are fractions of the frame, rounded to whole pixels, so the
// portrait and the landscape share one composition.
export function watcherShrineScene(w = 180, h = 320, opts = {}) {
  const X = (f) => Math.round(f * w), Y = (f) => Math.round(f * h), wide = w > h;
  const tombX = X(wide ? .64 : .68), tombBase = Y(wide ? .7 : .655), shelf = tombBase + 24;
  const fallX = X(wide ? .44 : .45), lip = Y(.466);
  const ledgeY = Y(wide ? .84 : .8), figX = X(wide ? .17 : .17);
  const slate = { ramp: ["st0", "st1", "st2", "st3", "st4"], rim: "st5", moss: { ramp: ["mo0", "mo1", "mo2"], density: .45, scale: 2.5, depth: 40 }, texture: .32, texScale: [3, 14], strata: .7 };
  const haze = ["st1", "st2", "st3", "st4", "mi1", "mi2"];
  return {
    id: opts.id || "watcherAurora", w, h, period: 10, still: .3, seed: 1207,
    palette: NIGHT_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "ink"], [Y(.07), "sky0"], [Y(.17), "sky1"], [Y(.3), "sky2"], [Y(.42), "sky3"], [Y(.5), "sky4"], [Y(.56), "sky5"]] },
      { kind: "glow", x: X(.5), y: Y(.22), r: X(.75), squash: 2.4, tint: "au1", amounts: [.08, .16, .24], into: ["ink", "sky0", "sky1", "sky2", "sky3", "sky4", "sky5", "au0", "vi0"], only: ["sky"], falloff: 1.2, dither: 1 },
      { kind: "stars", area: [0, 0, w, Y(.48)], count: Math.round(w * h / 420), ramp: ["sky4", "sky5", "mi2", "mi3", "wa3"], twinkle: .55, speed: 4, bias: 1.3 },
      { kind: "aurora", bands: [
        { y: Y(.1), tilt: -.05, amp: Y(.015), wander: Y(.02), height: Y(.06), f1: 1 / X(.6), f2: 1 / X(.25), ramp: ["vi0", "vi1", "vi2"], crown: ["vi0", "vi1"], crownAt: .55, base: .35, rays: .35, hem: .2, k1: 1, k2: 1 },
        { y: Y(.21), tilt: -.14, amp: Y(.022), wander: Y(.03), height: Y(.15), f1: 1 / X(.8), f2: 1 / X(.21), ramp: ["au0", "au1", "au2", "au3", "au4"], crown: ["vi0", "vi1", "vi2"], crownAt: .5, base: .55, rays: .45, rayScale: .4, k1: 1, k2: 2 },
        { y: Y(.31), tilt: .05, amp: Y(.012), wander: Y(.02), height: Y(.07), f1: 1 / X(.5), f2: 1 / X(.19), ramp: ["au0", "au1", "au2", "au3"], crown: ["vi0", "vi1"], crownAt: .45, base: .4, rays: .4, rayScale: .5, k1: 2, k2: 1, p1: .6, x0: X(.25), taper: X(.25) },
      ] },
      // The far moor beyond the gorge, hazed by distance and brightening into the spray at the gorge floor.
      { id: "moor", kind: "mass", points: [[-8, Y(.53)], [X(.18), Y(.505)], [X(.34), Y(.52)], [X(.52), Y(.49)], [X(.72), Y(.51)], [X(.88), Y(.48)], [w + 8, Y(.495)], [w + 8, h + 8], [-8, h + 8]],
        ramp: haze, rim: "st5", value: .3, texture: .07, texScale: [9, 5], lit: .2, fade: [[Y(.54), Y(.72), -.6], [Y(.79), Y(.9), .9]], jag: 2, dither: .3 },
      // The gorge's back wall, with the notch the water pours from.
      { id: "backwall", kind: "mass", points: [[X(.22), Y(.56)], [X(.33), Y(.49)], [fallX - 6, lip - 2], [fallX - 3, lip + 1], [fallX + 3, lip + 1], [fallX + 6, lip - 3], [X(.6), Y(.475)], [X(.74), Y(.52)], [X(.8), Y(.8)], [X(.2), Y(.8)]],
        ramp: haze, rim: "st4", value: .12, texture: .18, texScale: [3, 12], lit: .3, fade: [[Y(.56), Y(.72), -.6], [Y(.78), Y(.86), .8]], jag: 1.5, dither: .5, seed: 2 },
      // The gorge walls.
      { id: "cliffL", kind: "mass", points: [[-8, Y(.36)], [X(.12), Y(.37)], [X(.22), Y(.41)], [X(.29), Y(.47)], [X(.33), Y(.55)], [X(.31), Y(.62)], [X(.25), Y(.665)], [X(.13), Y(.69)], [-8, Y(.7)]],
        ...slate, value: .42, light: [.5, -1], lit: .45, fade: [Y(.45), Y(.7), .3], jag: 3.5, jagStep: 7, seed: 3 },
      { id: "cliffR", kind: "mass", points: [[w + 8, Y(.32)], [X(.9), Y(.335)], [X(.82), Y(.38)], [X(.76), Y(.44)], [X(.72), Y(.52)], [X(.69), Y(.6)], [X(.67), Y(.7)], [w + 8, Y(.72)]],
        ...slate, value: .45, light: [-.6, -1], lit: .45, fade: [Y(.4), Y(.7), .45], jag: 3.5, jagStep: 7, seed: 4 },
      { kind: "water", x: fallX, y0: lip, y1: Y(.71), w0: 5, w1: 11, lean: 1, ramp: ["wa0", "wa1", "wa2", "wa3"], streak: 7, cycles: 3 },
      { kind: "mist", area: [X(.26), Y(.665), X(.38), Y(.05)], count: 7, puffs: 4, r: [7, 12], drift: [10, -4], tint: "wa3", amounts: [.2, .4, .6, .8], into: ["st2", "st3", "st4", "st5", "mi0", "mi1", "mi2", "mi3", "wa1", "wa2", "wa3", "sky4", "sky5"], alpha: .85, gain: 1.2, dither: .5 },
      // The spray-lit gorge floor behind the Wayfarer.
      { kind: "mist", area: [-X(.1), Y(.7), X(.85), Y(.08)], count: 9, puffs: 5, r: [10, 18], drift: [18, -3], tint: "mi3", amounts: [.15, .3, .45, .6], into: ["st1", "st2", "st3", "st4", "st5", "mi0", "mi1", "mi2", "mi3", "sky4", "sky5"], alpha: .55, gain: .9, dither: .5 },
      // The shrine's shelf of rock and its raised platforms, each one jump above the last.
      { id: "shelf", kind: "mass", points: [[X(.47), shelf + 6], [X(.53), shelf - 1], [X(.7), shelf - 3], [w + 8, shelf - 2], [w + 8, h + 8], [X(.6), h + 8], [X(.56), shelf + 52], [X(.5), shelf + 36], [X(.48), shelf + 18]],
        ...slate, value: .4, light: [-.4, -1], lit: .5, fade: [shelf, shelf + 45, .55], jag: 2.5, jagStep: 6, seed: 5, moss: { ramp: ["mo0", "mo1", "mo2"], density: .3, scale: 2.5, depth: 14 } },
      { id: "platforms", kind: "slabs", slabs: [[tombX - 36, shelf - 10, 72, 5, 7, 3], [tombX - 26, shelf - 18, 52, 4, 6, 2], [tombX - 17, tombBase - 1, 34, 3, 5, 2]],
        ramp: ["st1"], jag: .5, topFace: { ramp: ["st3", "st4", "st5", "pa0"], value: .55, texture: .25, lit: .2, rim: "pa1" }, frontFace: { ramp: ["st1", "st2", "st3"], value: .4, texture: .3, lit: .3, strata: 1, light: [0, -1], moss: { ramp: ["mo0", "mo1"], density: .35, scale: 2, depth: 4 } } },
      { id: "tomb", kind: "sprite", x: tombX - 10, y: tombBase - 27, rows: TOMB, key: { a: "st4", b: "pa0", c: "pa1", d: "pa2", g: "gl1", G: "pa3", h: "gl0" } },
      // The halo above the tomb and its pale light on the stone.
      { kind: "glow", x: tombX, y: tombBase - 33, r: 4, ring: 8, squash: 2.6, tint: "gl1", amounts: [.25, .5, .8], into: ["sky2", "sky3", "sky4", "sky5", "au1", "au2", "au3", "au4", "gl0", "gl1", "pa2", "pa3", "st3", "st4", "st5", "st6", "mi2", "mi3"], falloff: 1, pulse: .15, pulseK: 2 },
      { kind: "glow", x: tombX, y: tombBase - 14, r: 46, squash: 1.3, tint: "gl0", amounts: [.15, .3, .45], into: ["st1", "st2", "st3", "st4", "st5", "st6", "pa0", "pa1", "pa2", "pa3", "gl0", "mo1", "mo2", "au1", "au2", "sky3", "sky4", "sky5"], only: ["shelf", "platforms", "cliffR"], falloff: 1.4, rim: .6, pulse: .12, pulseK: 2 },
      { kind: "particles", area: [tombX - 12, tombBase - 30, 24, 26], count: 10, drift: [0, -26], wobble: 2, ramp: ["gl0", "gl1"], cycles: 1, spread: 2 },
      // The Wayfarer's ledge, then the foreground rocks.
      { id: "ledge", kind: "mass", points: [[-8, ledgeY - 3], [X(.08), ledgeY - 1], [X(.24), ledgeY], [X(.34), ledgeY + 3], [X(.42), ledgeY + 9], [X(.46), ledgeY + 20], [X(.43), ledgeY + 36], [X(.4), h + 8], [-8, h + 8]],
        ramp: ["ink", "st0", "st1", "st2"], rim: "st3", value: .25, texture: .25, lit: .35, light: [.4, -1], fade: [ledgeY, ledgeY + 40, .4], jag: 1.5, seed: 6 },
      { id: "wayfarer", kind: "sprite", x: figX, y: ledgeY - 33, frames: WAYFARER, fps: .8, key: { "#": "ink", f: "am1", l: "am3", L: "am4" } },
      { id: "rocks", kind: "mass", points: [[X(.55), h + 8], [X(.62), Y(.95)], [X(.75), Y(.925)], [X(.88), Y(.92)], [w + 8, Y(.905)], [w + 8, h + 8]],
        ramp: ["ink", "st0", "st1"], rim: "st2", value: .15, texture: .2, lit: .3, jag: 2, seed: 8 },
      // The lantern: a warm pool on the ledge and the walker, a small bloom in the air, a few embers.
      { kind: "glow", x: figX + 14, y: ledgeY + 1, r: 50, squash: 2.4, tint: "am3", amounts: [.12, .24, .38, .54, .72], strength: 1.5, into: ["ink", "st0", "st1", "st2", "am0", "am1", "am2", "am3", "am4"], only: ["ledge", "rocks"], falloff: 1.35, rim: 1.2, dither: 1, flicker: .22, flickerK: [17, 29] },
      { kind: "glow", x: figX + 17, y: ledgeY - 13, r: 16, tint: "am3", amounts: [.3, .55], into: ["ink", "st0", "am0", "am1", "am2"], only: ["wayfarer"], edgeOnly: true, falloff: 1, flicker: .22, flickerK: [17, 29] },
      { kind: "glow", x: figX + 17, y: ledgeY - 13, r: 10, tint: "am4", amounts: [.2, .45], into: ["st0", "st1", "st2", "st3", "st4", "mi0", "mi1", "mi2", "am0", "am1", "am2", "am3", "am4", "sky4"], falloff: 1.2, flicker: .3, flickerK: [17, 29] },
      { kind: "particles", area: [figX + 15, ledgeY - 17, 5, 4], count: 5, drift: [3, -16], wobble: 1.5, ramp: ["am2", "am3", "am4"], cycles: 2, spread: 2 },
      // Low mist drifting across the foot of the frame.
      { kind: "mist", area: [-X(.15), Y(.9), X(1.1), Y(.07)], count: 10, puffs: 6, r: [11, 20], drift: [22, -2], tint: "mi2", amounts: [.14, .28, .42], into: ["ink", "st0", "st1", "st2", "st3", "st4", "mi0", "mi1", "mi2", "am1", "am2"], alpha: .7, gain: 1, dither: .5 },
      ...(opts.caption ? [{ kind: "caption", text: opts.caption, y: Y(.04), color: "pa3", shadow: "ink", at: [1, 6.5], once: true }] : []),
    ],
  };
}

const SHRINE_SCENES = {
  watcherAurora: watcherShrineScene(180, 320),
  watcherAuroraWide: watcherShrineScene(320, 180, { id: "watcherAuroraWide" }),
};

// ------------------------------------------------------------------ story sequences (v2, 2026-12-08)
// "The Stone on the Moor": the Wayfarer crosses a dusk moor toward a standing stone; closer, a hooded stranger steps
// out from behind it and the Watcher's sigil carved on the stone wakes; night falls and the camera rises from the two
// figures to an aurora coming alive. Three scenes (each a plain pixel scene with actor slots) and one sequence in the
// scenes.ts shot shape: `scene` in place of `panel`, durations in ms, choreography cues with percentage places.

const DUSK = timePalette("dusk"), NIGHT = timePalette("night");
const STONE_LIGHT = [.75, -.4]; // the set sun is low on the right
const lantern = (id, r, only, strength = 1.15) => [
  // The pool lies on the ground at the walker's feet, under the lantern, flattened like light on a field.
  { kind: "glow", follow: id, feet: 1, r: Math.round(r * 1.15), squash: 2.6, tint: "am3", amounts: [.12, .24, .4, .6], strength, into: ["ink", "nr0", "nr1", "nr2", "md0", "md1", "am0", "am1", "am2", "am3", "am4"], only, falloff: 1.7, rim: 1.2, flicker: .18, flickerK: [17, 29] },
  { kind: "glow", follow: id, r: Math.round(r * .45), tint: "am3", amounts: [.3, .55], into: ["ink", "nr0", "nr1", "nr2", "fa3", "st3", "am0", "am1", "am2"], only: [id], edgeOnly: true, falloff: 1, flicker: .18, flickerK: [17, 29] },
  { kind: "glow", follow: id, r: Math.max(4, Math.round(r * .22)), tint: "am4", amounts: [.25, .5], into: ["ink", "nr0", "nr1", "nr2", "nr3", "md0", "md1", "md2", "fo1", "fo2", "am0", "am1", "am2", "am3", "am4"], falloff: 1.2, flicker: .25, flickerK: [17, 29] },
];
const grassFront = (w, h, y, tall, seed) => [
  { id: "fore", kind: "mass", points: [[-8, y + 2], [w * .3, y], [w * .7, y + 1], [w + 8, y - 1], [w + 8, h + 8], [-8, h + 8]], ramp: ["nr0", "nr1", "fo0"], value: .35, texture: .3, lit: .2, jag: 1.5, seed },
  { id: "grass", kind: "grass", line: [[-4, y], [w + 4, y]], depth: h - y, count: Math.round(w * 3.2), h: [3, tall], ramp: ["fo0", "fo1", "fo2", "fo3"], near: ["nr0", "fo0", "fo1", "fo2"], bias: 1, wind: { k: 3, wave: Math.round(w * .6), amp: 4 }, lean: 1, seed: seed + 1 },
];

// Shot 1: the wide moor at dusk, the stone small on a rise against the afterglow.
function moorWideScene(w = 180, h = 320) {
  const hz = 194, ground = [[-30, 242], [40, 240], [100, 237], [150, 235], [210, 234]], riseX = 132;
  return {
    id: "moorWide", w, h, period: 24, still: .3, seed: 811, palette: DUSK,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sky0"], [34, "sky1"], [70, "sky2"], [108, "sky3"], [142, "sky4"], [172, "sky5"], [hz, "sky6"]] },
      { kind: "glow", x: 150, y: hz + 8, r: 190, squash: 2.1, tint: "lu0", amounts: [.12, .24, .36], into: ["sky2", "sky3", "sky4", "sky5", "sky6", "lu0", "lu1", "lu2"], only: ["sky"], falloff: 1.3, dither: 1 },
      { kind: "stars", area: [0, 0, w, 64], count: 26, ramp: ["sky2", "sky4", "lu0", "lu2"], twinkle: .6, speed: 3, bias: 1.8, seed: 3 },
      { id: "cloudsHigh", kind: "clouds", area: [0, 58, w, 44], scale: [44, 5], threshold: .57, ramp: ["cl0", "cl1", "cl2", "cl3"], rim: "cl4", light: [.35, 1], lit: .8, speed: 1, tile: 360, seed: 5, profile: [0, .5, 1] },
      { id: "cloudsLow", kind: "clouds", area: [0, 128, w, 40], scale: [60, 6], threshold: .55, ramp: ["cl1", "cl2", "cl3", "cl4"], rim: "lu1", light: [.4, 1], lit: .9, speed: 1, tile: 360, seed: 6, profile: [0, .6, 1] },
      { id: "far", kind: "mass", points: [[-8, hz - 3], [30, hz - 8], [70, hz - 4], [100, hz - 6], [150, hz - 2], [w + 8, hz - 5], [w + 8, hz + 20], [-8, hz + 20]], ramp: ["fa0", "fa1", "fa2", "fa3"], value: .55, texture: .08, texScale: [12, 5], lit: .3, light: STONE_LIGHT, jag: 1, fade: [hz - 8, hz + 10, -.3], seed: 12 },
      { id: "rise", kind: "mass", points: [[60, hz + 6], [100, hz - 2], [riseX - 6, hz - 8], [riseX + 8, hz - 8], [w + 8, hz - 1], [w + 8, hz + 30], [60, hz + 30]], ramp: ["md0", "md1", "md2"], rim: "md4", value: .45, texture: .15, lit: .5, light: STONE_LIGHT, jag: .8, seed: 13 },
      { id: "stoneFar", kind: "mass", points: [[riseX - 3, hz - 7], [riseX - 3, hz - 18], [riseX - 1, hz - 23], [riseX + 2, hz - 23], [riseX + 3, hz - 17], [riseX + 4, hz - 7]], ramp: ["st0", "st1"], rim: "cl3", light: STONE_LIGHT, value: .3, texture: .2, lit: .8, jag: 0, seed: 14 },
      { id: "moor", kind: "mass", points: [[-8, hz + 4], [40, hz + 1], [80, hz + 6], [130, hz + 3], [w + 8, hz + 5], [w + 8, h + 8], [-8, h + 8]], ramp: ["md0", "md1", "md2", "md3"], value: .45, texture: .22, texScale: [8, 3], lit: .3, light: STONE_LIGHT, jag: .6, fade: [hz, 240, .3], moss: { ramp: ["fo0", "fo1", "fo2"], density: .45, scale: 5, depth: 60, stretch: .45 }, seed: 15 },
      { kind: "haze", area: [0, hz - 26, w, 44], tint: "lu0", amounts: [.12, .24], into: ["fa0", "fa1", "fa2", "fa3", "md1", "md2", "md3", "md4", "sky5", "sky6"], only: ["far", "rise", "moor"], from: .7, to: 0 },
      { id: "track", kind: "mass", points: [[riseX - 4, hz - 5], [riseX - 1, hz - 5], [110, 214], [70, 240], [40, 280], [70, h + 8], [10, h + 8], [26, 280], [60, 240], [104, 214]], ramp: ["md2", "md3", "md4"], value: .5, texture: .3, lit: .2, jag: 1, fade: [hz, h, -.15], seed: 16 },
      { id: "ground", kind: "mass", points: [...ground, [210, h + 8], [-30, h + 8]], ramp: ["nr1", "nr2", "nr3", "md1"], rim: "md3", value: .4, texture: .25, lit: .3, light: STONE_LIGHT, jag: .8, fade: [236, h, .3], moss: { ramp: ["fo0", "fo1", "fo2"], density: .35, scale: 4, depth: 40, stretch: .5 }, seed: 17 },
      { id: "wayfarer", kind: "actor", sprite: wayfarerSprite(22), key: { r: "cl3", d: "nr2" }, ground, choreographed: true },
      ...lantern("wayfarer", 30, ["ground", "track", "moor", "grassFar"], 1),
      { id: "grassFar", kind: "grass", line: ground.map(([x, y]) => [x, y + 1]), depth: 14, count: 220, h: [1, 3], ramp: ["fo1", "fo2", "fo3"], wind: { k: 3, wave: 110, amp: 1 }, seed: 18 },
      ...grassFront(w, h, 286, 15, 19),
      { kind: "particles", area: [-40, 150, w, 140], count: 16, drift: [150, -18], wobble: 4, bob: 3, ramp: ["fo3", "lu1"], cycles: 2, spread: 2, seed: 20 },
    ],
  };
}

// Shot 2: closer. The stone fills the right of the frame; the stranger's slot is behind it, so it steps out from the
// stone's shadow; the sigil wakes as it does.
function moorStoneScene(w = 180, h = 320) {
  const hz = 212, sx = 120, base = 250, ground = [[-30, 262], [60, 259], [100, 254], [140, 252], [210, 254]];
  return {
    id: "moorStone", w, h, period: 24, still: .3, seed: 823, palette: DUSK,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sky0"], [40, "sky1"], [84, "sky2"], [124, "sky3"], [158, "sky4"], [188, "sky5"], [hz, "sky6"]] },
      { kind: "glow", x: 170, y: hz + 6, r: 170, squash: 2, tint: "lu0", amounts: [.12, .24, .36], into: ["sky2", "sky3", "sky4", "sky5", "sky6", "lu0", "lu1", "lu2"], only: ["sky"], falloff: 1.3, dither: 1 },
      { kind: "stars", area: [0, 0, w, 70], count: 30, ramp: ["sky2", "sky4", "lu0", "lu2"], twinkle: .6, speed: 3, bias: 1.8, seed: 4 },
      { id: "cloudsHigh", kind: "clouds", area: [0, 70, w, 50], scale: [50, 6], threshold: .56, ramp: ["cl0", "cl1", "cl2", "cl3"], rim: "cl4", light: [.35, 1], lit: .8, speed: 1, tile: 360, seed: 7, profile: [0, .5, 1] },
      { id: "cloudsLow", kind: "clouds", area: [0, 150, w, 44], scale: [64, 7], threshold: .55, ramp: ["cl1", "cl2", "cl3", "cl4"], rim: "lu1", light: [.4, 1], lit: .9, speed: 1, tile: 360, seed: 8, profile: [0, .6, 1] },
      { id: "far", kind: "mass", points: [[-8, hz - 2], [40, hz - 6], [90, hz - 3], [140, hz - 7], [w + 8, hz - 3], [w + 8, hz + 20], [-8, hz + 20]], ramp: ["fa0", "fa1", "fa2", "fa3"], value: .55, texture: .08, texScale: [12, 5], lit: .3, light: STONE_LIGHT, jag: 1, fade: [hz - 8, hz + 10, -.3], seed: 22 },
      { id: "moor", kind: "mass", points: [[-8, hz + 3], [50, hz + 1], [110, hz + 5], [w + 8, hz + 2], [w + 8, h + 8], [-8, h + 8]], ramp: ["md0", "md1", "md2", "md3"], value: .45, texture: .22, texScale: [8, 3], lit: .3, light: STONE_LIGHT, jag: .6, fade: [hz, 250, .3], moss: { ramp: ["fo0", "fo1", "fo2"], density: .45, scale: 5, depth: 60, stretch: .45 }, seed: 23 },
      { kind: "haze", area: [0, hz - 20, w, 34], tint: "lu0", amounts: [.12, .24], into: ["fa0", "fa1", "fa2", "fa3", "md1", "md2", "md3", "md4", "sky5", "sky6"], only: ["far", "moor"], from: .7, to: 0 },
      { id: "mound", kind: "mass", points: [[60, 262], [90, 250], [sx - 10, 244], [sx + 30, 243], [w + 8, 248], [w + 8, h + 8], [60, h + 8]], ramp: ["nr1", "nr2", "nr3", "md1"], rim: "md4", value: .4, texture: .25, lit: .45, light: STONE_LIGHT, jag: 1, fade: [244, h, .3], moss: { ramp: ["fo0", "fo1", "fo2"], density: .4, scale: 2.5, depth: 24 }, seed: 24 },
      { id: "stranger", kind: "actor", sprite: strangerSprite(40), key: { r: "cl3", d: "nr2", w: "nr2", e: "gl1" }, ground, choreographed: true },
      { kind: "glow", follow: "stranger", offset: [2, -31], r: 6, tint: "gl0", amounts: [.25, .5], into: ["ink", "nr0", "nr1", "nr2", "gl0"], only: ["stranger"], falloff: 1, pulse: .2, pulseK: 3 },
      { id: "stone", kind: "mass", points: [[sx - 16, base + 3], [sx - 15, 200], [sx - 12, 160], [sx - 7, 134], [sx + 1, 126], [sx + 9, 130], [sx + 14, 152], [sx + 16, 200], [sx + 19, base + 3]],
        ramp: ["st0", "st1", "st2", "st3", "st4"], rim: "pa1", value: .42, texture: .38, texScale: [2.5, 6], lit: .6, litDepth: 3, light: STONE_LIGHT, jag: 1, jagStep: 4, strata: .5, moss: { ramp: ["fo0", "fo1", "fo2"], density: .45, scale: 2, depth: 26 }, seed: 25 },
      { id: "sigil", kind: "sprite", x: sx - 6, y: 156, rows: SIGIL, key: { g: "st0", G: "st0", h: "st0" } },
      { kind: "glow", x: sx, y: 168, r: 9, tint: "gl0", amounts: [.5, .85], into: ["st0", "gl0", "gl1"], only: ["sigil"], falloff: .3, rise: [3.2, 4.4], pulse: .1, pulseK: 3 },
      { kind: "glow", x: sx, y: 166, r: 34, squash: .8, tint: "gl0", amounts: [.12, .24, .36], into: ["st1", "st2", "st3", "st4", "pa0", "pa1", "fo1", "fo2", "gl0"], only: ["stone"], falloff: 1.5, rise: [3.4, 5], pulse: .1, pulseK: 3 },
      { kind: "particles", area: [sx - 10, 150, 20, 30], count: 8, drift: [0, -24], wobble: 2, ramp: ["gl0", "gl1"], cycles: 2, spread: 2, seed: 26 },
      { id: "wayfarer", kind: "actor", sprite: wayfarerSprite(34), key: { r: "cl3", d: "nr2" }, ground, choreographed: true },
      ...lantern("wayfarer", 44, ["mound", "moor", "stone", "stranger", "grass", "fore"], 1.25),
      ...grassFront(w, h, 290, 18, 28),
      { kind: "particles", area: [-40, 170, w, 120], count: 12, drift: [150, -14], wobble: 4, bob: 3, ramp: ["fo3", "lu1"], cycles: 2, spread: 2, seed: 29 },
    ],
  };
}

// Shot 3: night. A tall canvas: the ridge, the stone and the two figures at its foot, the sky above, where the
// aurora begins (`rise` on the shot clock) while the camera climbs.
function nightRidgeScene(w = 180, h = 560) {
  const hz = 478, sx = 124, ground = [[-30, 520], [60, 517], [110, 514], [160, 516], [210, 518]];
  return {
    id: "nightRidge", w, h, period: 12, still: .3, seed: 857, palette: NIGHT,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "ink"], [60, "sky0"], [150, "sky1"], [250, "sky2"], [340, "sky3"], [410, "sky4"], [450, "sky5"], [hz, "sky6"]] },
      { kind: "glow", x: 90, y: 220, r: 170, squash: 1.6, tint: "au1", amounts: [.08, .16, .24], into: ["ink", "sky0", "sky1", "sky2", "sky3", "sky4", "sky5", "au0", "vi0"], only: ["sky"], falloff: 1.2, dither: 1, rise: [1.4, 5] },
      { kind: "stars", area: [0, 0, w, 440], count: 260, ramp: ["sky4", "sky5", "lu0", "lu1", "lu3"], twinkle: .55, speed: 4, bias: 1.2, seed: 9 },
      { kind: "aurora", rise: [.8, 4.6], bands: [
        { y: 110, tilt: -.06, amp: 6, wander: 7, height: 26, f1: 1 / 110, f2: 1 / 44, ramp: ["vi0", "vi1", "vi2"], crown: ["vi0", "vi1"], crownAt: .55, base: .35, rays: .35, hem: .2, k1: 1, k2: 1 },
        { y: 200, tilt: -.14, amp: 8, wander: 10, height: 64, f1: 1 / 144, f2: 1 / 38, ramp: ["au0", "au1", "au2", "au3", "au4"], crown: ["vi0", "vi1", "vi2"], crownAt: .5, base: .55, rays: .45, rayScale: .4, k1: 1, k2: 2 },
        { y: 290, tilt: .05, amp: 5, wander: 7, height: 34, f1: 1 / 90, f2: 1 / 34, ramp: ["au0", "au1", "au2", "au3"], crown: ["vi0", "vi1"], crownAt: .45, base: .4, rays: .4, rayScale: .5, k1: 2, k2: 1, p1: .6, x0: 30, taper: 45 },
      ] },
      { id: "far", kind: "mass", points: [[-8, hz - 4], [50, hz - 10], [100, hz - 6], [150, hz - 12], [w + 8, hz - 6], [w + 8, hz + 30], [-8, hz + 30]], ramp: ["fa0", "fa1", "fa2", "fa3"], value: .45, texture: .08, texScale: [12, 5], lit: .3, jag: 1, fade: [hz - 10, hz + 14, -.2], seed: 32 },
      { id: "ridge", kind: "mass", points: [[-8, 500], [40, 494], [90, 492], [sx - 10, 488], [sx + 20, 489], [w + 8, 495], [w + 8, h + 8], [-8, h + 8]], ramp: ["md0", "md1", "md2", "md3"], rim: "md4", value: .4, texture: .22, lit: .35, light: [-.4, -1], jag: 1, fade: [488, h, .35], moss: { ramp: ["fo0", "fo1", "fo2"], density: .4, scale: 2.5, depth: 30 }, seed: 33 },
      { id: "stone", kind: "mass", points: [[sx - 7, 492], [sx - 7, 470], [sx - 5, 455], [sx, 450], [sx + 5, 454], [sx + 7, 472], [sx + 8, 492]], ramp: ["st0", "st1", "st2", "st3"], rim: "st4", value: .4, texture: .3, lit: .5, light: [-.4, -1], jag: .5, seed: 34 },
      { kind: "glow", x: sx, y: 468, r: 12, tint: "gl0", amounts: [.15, .3], into: ["st0", "st1", "st2", "st3", "st4", "gl0"], only: ["stone"], falloff: 1.3, pulse: .15, pulseK: 2 },
      { id: "stranger", kind: "actor", sprite: strangerSprite(26), key: { r: "st3", d: "nr2", w: "nr2", e: "gl1" }, ground, choreographed: true },
      { id: "wayfarer", kind: "actor", sprite: wayfarerSprite(23), key: { r: "st3", d: "nr2" }, ground, choreographed: true },
      ...lantern("wayfarer", 40, ["ridge", "stone", "stranger", "grass", "fore"], 1.4),
      { kind: "mist", area: [-30, 526, 240, 30], count: 9, puffs: 5, r: [12, 20], drift: [22, -2], tint: "md4", amounts: [.14, .28, .42], into: ["ink", "nr0", "nr1", "nr2", "nr3", "md0", "md1", "md2", "md3", "md4", "fo0", "fo1", "am1", "am2"], alpha: .7, gain: 1, seed: 35 },
      ...grassFront(w, h, 540, 12, 36),
    ],
  };
}

export const STORY_SCENES = { moorWide: moorWideScene(), moorStone: moorStoneScene(), nightRidge: nightRidgeScene() };

export const PIXEL_SEQUENCES = {
  stoneOnTheMoor: {
    id: "stoneOnTheMoor", title: "The Stone on the Moor", w: 180, h: 320, scenes: STORY_SCENES,
    caption: { color: "pa3", shadow: "ink", band: .55 },
    actors: [{ id: "wayfarer", label: "Wayfarer" }, { id: "stranger", label: "Stranger" }],
    end: { kind: "fade", duration: 1500 },
    shots: [
      { scene: "moorWide", duration: 5600, camera: "still", transition: { kind: "fade", duration: 1000 }, key: 4200,
        captions: [{ text: "THE MOOR, AT DUSK", at: [700, 3600], y: 22 }],
        choreography: [{ actor: "wayfarer", cue: "enter-left", to: [44], at: [0, 5600] }] },
      { scene: "moorStone", duration: 6600, camera: "still", transition: { kind: "dissolve", duration: 1000 }, key: 5600,
        captions: [{ text: "A light, this far out?", at: [3600, 6600], y: 270 }, { text: "Then the stone chose well.", at: [4700, 6600], y: 283 }],
        choreography: [
          { actor: "wayfarer", cue: "enter-left", from: [-12], to: [26], at: [0, 3200] },
          { actor: "stranger", cue: "step-out", from: [67], to: [50], at: [3000, 4300], face: "left" },
        ] },
      { scene: "nightRidge", duration: 6400, camera: { from: [0, 240], to: [0, 0], at: [500, 5600], ease: "inout" }, transition: { kind: "fade", duration: 1400 }, key: 6000,
        captions: [{ text: "ABOVE THEM, THE SKY BEGAN TO MOVE.", at: [2600, 5800], y: 24 }],
        choreography: [
          { actor: "wayfarer", cue: "hold", to: [36], face: "right" },
          { actor: "stranger", cue: "hold", to: [54], face: "left" },
        ] },
    ],
  },
};

// ------------------------------------------------------------------ the game's story scenes (2026-12-08)
// One entry per scene a scenes.ts shot names (`scene`). Each is a compose spec at 196x340 (a little larger than the
// 180x320 frame, so "pan" and "push" have room) plus extra layers, built for the plan's variant (0..2) as the compose
// seed: the same journey always sees the same painting. Actor slots are named for the scenes.ts actors.
export const STORY_SIZE = { w: 196, h: 340 };
const R = Math.round;
// The breach: a seam of light down the storm sky, and behind the clouds a shape too large for the frame.
function riftExtras(sc) {
  const { w, h } = sc, cx = R(w * .52), top = R(h * .07), bot = R(h * .4);
  const left = [], right = []; for (let k = 0; k <= 8; k++) { const y = top + (bot - top) * k / 8, x = cx + (k % 2 ? 3 : -2) + R(Math.sin(k * 1.7) * 2), wd = 1 + R(Math.sin(k / 8 * Math.PI) * 2.5); left.push([x - wd, y]); right.unshift([x + wd, y]); }
  const vast = [[-4, R(h * .5)], [R(w * .06), R(h * .4)], [R(w * .25), R(h * .33)], [R(w * .37), R(h * .31)], [R(w * .39), R(h * .22)], [R(w * .41), R(h * .13)], [R(w * .5), R(h * .08)], [R(w * .6), R(h * .13)], [R(w * .62), R(h * .22)], [R(w * .64), R(h * .31)], [R(w * .76), R(h * .33)], [R(w * .95), R(h * .4)], [w + 4, R(h * .5)]];
  return {
    after: "cloudsLow",
    layers: [
      { id: "vast", kind: "mass", points: vast, ramp: ["cl0", "cl1", "cl2"], value: .25, texture: .12, texScale: [9, 4], lit: .5, light: [0, -1], rim: "cl3", jag: .6, fade: [R(h * .3), R(h * .5), -.3], seed: 901 },
      { kind: "glow", x: cx, y: R((top + bot) / 2), r: R(w * .42), squash: .8, tint: "gl0", amounts: [.08, .16, .26], into: ["cl0", "cl1", "cl2", "cl3", "cl4", "sky0", "sky1", "sky2", "sky3", "gl0"], only: ["vast", "cloudsHigh", "cloudsLow", "sky"], falloff: 1.6, dither: 1, pulse: .2, pulseK: 1 },
      { id: "seam", kind: "mass", points: [...left, ...right], ramp: ["gl0", "gl1", "lu3"], value: .7, texture: .3, texScale: [1, 3], lit: 0, jag: 0, seed: 902 },
      { kind: "glow", x: cx, y: R((top + bot) / 2), r: 9, squash: .35, tint: "gl1", amounts: [.3, .6], into: ["cl0", "cl1", "cl2", "cl3", "cl4", "gl0", "sky0", "sky1", "sky2"], falloff: 1, flicker: .3, flickerK: [7, 19] },
    ],
  };
}
// Two signal fires on the far ridges (Kept, Out There): each a small ember on the ridge line and a flickering glow round it, the
// farther one smaller and fainter and flickering out of step, as if answering. Laid over the horizon mist, before the near moor.
function keptExtras(sc) {
  const { w, h } = sc, ridgeY = (id, x, fall) => { const L = sc.layers.find((q) => q.id === id), P = L?.points || []; let best = null;
    for (let i = 0; i + 1 < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1]; if (x0 <= x && x <= x1 && x1 > x0) { best = y0 + (y1 - y0) * (x - x0) / (x1 - x0); break; } }
    return best === null ? fall : Math.round(best); };
  const near = { x: R(w * .72), y: ridgeY("far0", R(w * .72), R(h * .55)) }, far = { x: R(w * .27), y: ridgeY("far0", R(w * .27), R(h * .55)) };
  const into = ["fa0", "fa1", "fa2", "fa3", "sky2", "sky3", "sky4", "sky5", "sky6", "md0", "md1", "md2", "md3", "md4"];
  const fire = (p, r, amounts, k, tall) => [
    { id: `keptFire${tall}`, kind: "glow", x: p.x, y: p.y - 1, r, squash: .75, tint: "am3", amounts, into, falloff: 1.8, dither: 1, flicker: .5, flickerK: k },
    { kind: "mass", points: [[p.x - tall / 2, p.y + 1], [p.x, p.y - tall], [p.x + tall / 2, p.y + 1]], ramp: ["am2", "am3", "am4"], value: .8, texture: 0, lit: 0, jag: 0, seed: 905 + tall },
  ];
  const mist = sc.layers.find((q) => q.kind === "mist"); if (mist) mist.id ||= "horizonMist"; // over the horizon mist, so the fires show through it
  return { after: mist ? mist.id : "far1", layers: [...fire(far, 5, [.3, .5], [5, 13], 2), ...fire(near, 9, [.35, .6, .8], [7, 19], 4)] };
}
// The Lid (the Watcher's arc, step 4): the line of fires out to the eye. Fires on the moor from near the frame's foot out to a
// vanishing point on the horizon, each smaller, fainter and flickering out of step with the last; where the line ends no fire
// burns, only a pale breath of light on the horizon, wide and low, as if something were looking up over the edge of the world.
const KEPT_INTO = ["fa0", "fa1", "fa2", "fa3", "sky2", "sky3", "sky4", "sky5", "sky6", "md0", "md1", "md2", "md3", "md4"];
function lidFire(p, r, tall, k, i, amounts) {
  return [
    { id: `lidFire${i}`, kind: "glow", x: p.x, y: p.y - 1, r, squash: .7, tint: "am3", amounts, into: KEPT_INTO, falloff: 1.8, dither: 1, flicker: .5, flickerK: k },
    { kind: "mass", points: [[p.x - tall / 2, p.y + 1], [p.x, p.y - tall], [p.x + tall / 2, p.y + 1]], ramp: ["am2", "am3", "am4"], value: .8, texture: 0, lit: 0, jag: 0, seed: 931 + i },
  ];
}
function lidLineExtras(sc, n = 6, faint = 1) {
  const { w, h } = sc, near = { x: w * .8, y: h * .8 }, end = { x: w * .36, y: h * .605 }, layers = [];
  for (let i = 0; i < n; i++) { const t = Math.pow(i / n, .7), x = R(near.x + (end.x - near.x) * t), y = R(near.y + (end.y - near.y) * t), s = 1 - t * .85;
    layers.push(...lidFire({ x, y }, Math.max(3, R(10 * s)), Math.max(1, R(4 * s)), [5 + i * 2, 13 + i * 3], i, [.3 * faint * s + .1, .55 * faint * s + .1].map((v) => Math.min(.85, v)))); }
  layers.push({ id: "lidEyeLight", kind: "glow", x: R(end.x - w * .04), y: R(end.y - 2), r: R(w * .2), squash: .22, tint: "lu3", amounts: [.08 * faint, .16 * faint], into: KEPT_INTO, falloff: 1.4, dither: 1 });
  const mist = sc.layers.find((q) => q.kind === "mist"); if (mist) mist.id ||= "horizonMist";
  return { after: mist ? mist.id : "far1", layers };
}
// Under the shrine: a ceiling of earth and roots over the frame's top, ragged where it was cut, and in the far wall a pale line.
function lidTunnelExtras(sc) {
  const { w, h } = sc, edge = []; for (let k = 0; k <= 12; k++) edge.push([R(w * k / 12), R(h * (.4 + .05 * Math.sin(k * 1.9) + (k % 3 ? .02 : -.02)))]);
  const roof = [[-2, -2], [w + 2, -2], ...edge.slice().reverse()];
  const cx = R(w * .56), cy = R(h * .5), cut = [[cx - 1, cy - 26], [cx + 1, cy - 26], [cx + 1, cy + 8], [cx - 1, cy + 8]];
  return { after: "far1", layers: [
    { id: "lidEarth", kind: "mass", points: roof, ramp: ["md0", "md1", "nr0"], value: .2, texture: .3, texScale: [3, 5], lit: .2, light: [0, 1], jag: .5, seed: 941 },
    { id: "lidCut", kind: "mass", points: cut, ramp: ["gl0", "gl1", "lu3"], value: .6, texture: .2, texScale: [1, 3], lit: 0, jag: 0, seed: 942 },
    { kind: "glow", x: cx, y: cy - 9, r: 14, squash: 1.6, tint: "lu3", amounts: [.12, .22], into: KEPT_INTO, falloff: 1.5, dither: 1, flicker: .2, flickerK: [9, 23] },
  ] };
}
// The Eye (the Watcher's arc, step 5): the Lidwardens' keep and the three ways into it. Each is a few masses and glows over a
// composed setting: a vault and black water for the drain, the keep's dark face and its ledges for the window, an arched door and
// the glint of a turning key, and, inside, a wall, a window bricked up from within and a chair with its back to it.
const EYE_INTO = ["st0", "st1", "st2", "st3", "st4", "md0", "md1", "md2", "md3", "md4", "nr0", "nr1", "nr2", "nr3", "fa0", "fa1", "fa2", "fa3", "sky2", "sky3", "sky4", "sky5", "sky6", "wa0", "wa1", "wa2", "wa3"];
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// Where the Eye's layers go: just before the figures (over the setting's land, under the Wayfarer). Indoors the setting's open-air
// foreground (its grass and near brush) is taken out, and a floor laid under the figures.
function eyeAnchor(sc, indoors) {
  if (indoors) sc.layers = sc.layers.filter((q) => q.kind !== "grass" && q.id !== "fore" && q.kind !== "stars");
  const i = sc.layers.findIndex((q) => q.kind === "actor"), prev = sc.layers[Math.max(0, i - 1)]; prev.id ||= "eyeAnchor"; return prev.id;
}
const eyeFloor = (w, h, y, ramp, seed) => ({ id: `eyeFloor${seed}`, kind: "mass", points: rect(-2, y, w + 2, h + 2), ramp, value: .3, texture: .3, texScale: [6, 2], lit: .3, light: [0, -1], jag: 0, seed });
function eyeSewerExtras(sc) {
  const { w, h } = sc, vault = [[-2, -2], [w + 2, -2]]; for (let k = 12; k >= 0; k--) { const x = R(w * k / 12), arch = Math.abs(Math.sin((k / 12) * Math.PI * 3)); vault.push([x, R(h * (.3 + .12 * (1 - arch)))]); }
  const water = [[-2, R(h * .74)], ...Array.from({ length: 13 }, (_, k) => [R(w * k / 12), R(h * (.74 + .006 * Math.sin(k * 2.1)))]), [w + 2, R(h * .74)], [w + 2, h + 2], [-2, h + 2]];
  const gx = R(w * .78), gy = R(h * .2), bars = []; bars.push({ kind: "mass", points: rect(gx - 10, gy - 4, gx + 10, gy + 5), ramp: ["lu1", "lu2", "lu3"], value: .7, texture: 0, lit: 0, jag: 0, seed: 950 }); for (let i = 0; i < 5; i++) bars.push({ kind: "mass", points: rect(gx - 9 + i * 4, gy - 4, gx - 8 + i * 4, gy + 5), ramp: ["ink", "st0", "st1"], value: .2, texture: 0, lit: 0, jag: 0, seed: 951 + i });
  return { after: eyeAnchor(sc, true), layers: [
    { id: "eyeRoomS", kind: "mass", points: rect(-2, -2, w + 2, h + 2), ramp: ["ink", "st0", "st0"], value: .3, texture: .3, texScale: [5, 4], lit: .1, light: [0, 1], jag: 0, seed: 949 },
    { id: "eyeVault", kind: "mass", points: vault, ramp: ["st1", "st2", "st3"], value: .35, texture: .35, texScale: [3, 2], lit: .45, light: [0, 1], jag: .3, seed: 950 },
    { kind: "glow", x: gx, y: gy + 18, r: R(h * .2), squash: 2.2, tint: "lu3", amounts: [.1, .2, .3], into: EYE_INTO, falloff: 1.4, dither: 1 },
    ...bars,
    { id: "eyeWater", kind: "mass", points: water, ramp: ["wa0", "wa1", "wa2"], value: .3, texture: .25, texScale: [7, 1], lit: .4, light: [0, -1], jag: 0, seed: 955 },
    { kind: "glow", x: gx, y: R(h * .78), r: R(w * .25), squash: .25, tint: "lu3", amounts: [.08, .16], into: EYE_INTO, falloff: 1.5, dither: 1, flicker: .15, flickerK: [11, 29] },
  ] };
}
function eyeWindowExtras(sc) {
  const { w, h } = sc, x0 = R(w * .52), x1 = R(w * .9), top = R(h * .12), foot = R(h * .8), ledges = [];
  for (let i = 0; i < 4; i++) { const y = foot - R((foot - top) * (i + 1) / 5), x = i % 2 ? x0 - 8 : x0 - 12; ledges.push({ kind: "mass", points: rect(x, y, x0 + 1, y + 3), ramp: ["st2", "st3", "st4"], value: .6, texture: .2, texScale: [2, 1], lit: .6, light: [-1, -1], jag: 0, seed: 961 + i }); }
  const sx = R((x0 + x1) / 2) - 4, sy = top + 6; // the shutter, on the crown's face
  return { after: eyeAnchor(sc, false), layers: [
    { kind: "glow", x: R((x0 + x1) / 2), y: top - 8, r: 10, squash: .8, tint: "am3", amounts: [.3, .55], into: EYE_INTO, falloff: 1.6, dither: 1, flicker: .5, flickerK: [7, 19] },
    { id: "eyeKeep", kind: "mass", points: [[x0, foot], [x0, top], [x0 + 3, top - 4], [x0 + 6, top], [x1 - 6, top], [x1 - 3, top - 4], [x1, top], [x1, foot]], ramp: ["st0", "st1", "st2"], value: .25, texture: .3, texScale: [3, 3], lit: .35, light: [-1, -.4], jag: .1, seed: 960 },
    ...ledges,
    { kind: "glow", x: sx + 4, y: sy + 5, r: 16, squash: 1.2, tint: "am3", amounts: [.2, .4, .6], into: EYE_INTO, falloff: 1.6, dither: 1, flicker: .3, flickerK: [7, 17] },
    { id: "eyeShutter", kind: "mass", points: rect(sx, sy, sx + 8, sy + 10), ramp: ["am2", "am3", "am4"], value: .7, texture: .1, texScale: [1, 2], lit: 0, jag: 0, seed: 965 },
    { kind: "mass", points: [[sx + 8, sy], [sx + 12, sy + 2], [sx + 12, sy + 11], [sx + 8, sy + 10]], ramp: ["st1", "st2", "st3"], value: .5, texture: 0, lit: .6, light: [-1, 0], jag: 0, seed: 966 },
  ] };
}
function eyeKeyExtras(sc) {
  const { w, h } = sc, cx = R(w * .66), foot = R(h * .78), dw = 18, dh = 30, arch = [[cx - dw / 2, foot]]; for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; arch.push([R(cx - Math.cos(a) * dw / 2), R(foot - dh + 6 - Math.sin(a) * 8)]); } arch.push([cx + dw / 2, foot]);
  return { after: eyeAnchor(sc, true), layers: [
    { id: "eyeWall", kind: "mass", points: rect(-2, -2, w + 2, foot), ramp: ["st1", "st2", "st3"], value: .35, texture: .35, texScale: [4, 3], lit: .3, light: [-1, -.5], jag: .1, seed: 970 },
    { id: "eyeDoor", kind: "mass", points: arch, ramp: ["ink", "ink", "st0"], value: .3, texture: .25, texScale: [1, 4], lit: .15, light: [-1, 0], jag: 0, seed: 971 },
    { kind: "glow", x: cx + 5, y: foot - 14, r: 7, squash: 1, tint: "am3", amounts: [.3, .6], into: EYE_INTO, falloff: 1.2, dither: 1, pulse: .3, pulseK: 1 },
    { kind: "glow", x: R(w * .15), y: R(h * .45), r: R(w * .35), squash: 1, tint: "am3", amounts: [.05, .1, .15], into: EYE_INTO, falloff: 1.7, dither: 1, flicker: .2, flickerK: [5, 13] },
    eyeFloor(w, h, foot, ["st1", "st2", "st3"], 972),
  ] };
}
function eyeKeptExtras(sc) {
  const { w, h } = sc, wx = R(w * .38), wy = R(h * .22), ww = R(w * .3), wh = R(h * .24), bricks = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { const bx = wx + 1 + c * R(ww / 4) + (r % 2 ? 2 : 0), by = wy + 1 + r * R(wh / 6); if (bx + R(ww / 4) - 2 > wx + ww) continue; bricks.push({ kind: "mass", points: rect(bx, by, bx + R(ww / 4) - 2, by + R(wh / 6) - 2), ramp: ["st1", "st2", "st3"], value: .4 + .1 * ((r + c) % 3), texture: .2, texScale: [1, 1], lit: .3, light: [-1, -1], jag: 0, seed: 981 + r * 4 + c }); }
  const cx = R(w * .52), seat = R(h * .7), dark = ["ink", "nr0", "nr1"], chair = [
    { kind: "mass", points: rect(cx - 9, seat - 26, cx + 9, seat - 2), ramp: dark, value: .35, texture: .15, texScale: [1, 3], lit: .35, light: [-1, -.5], jag: 0, seed: 991 }, // the back, toward us
    { kind: "mass", points: rect(cx - 10, seat - 2, cx + 10, seat + 2), ramp: ["nr1", "nr2", "nr3"], value: .5, texture: 0, lit: .6, light: [-1, -1], jag: 0, seed: 992 }, // the seat, worn pale
    { kind: "mass", points: rect(cx - 9, seat + 2, cx - 7, seat + 12), ramp: dark, value: .3, texture: 0, lit: .2, light: [-1, 0], jag: 0, seed: 993 },
    { kind: "mass", points: rect(cx + 7, seat + 2, cx + 9, seat + 12), ramp: dark, value: .3, texture: 0, lit: .2, light: [-1, 0], jag: 0, seed: 994 },
  ];
  return { after: eyeAnchor(sc, true), layers: [
    { id: "eyeRoom", kind: "mass", points: rect(-2, -2, w + 2, R(h * .74)), ramp: ["st0", "st1", "st2"], value: .2, texture: .3, texScale: [5, 4], lit: .25, light: [-1, .2], jag: 0, seed: 980 },
    { id: "eyeBricked", kind: "mass", points: rect(wx - 2, wy - 2, wx + ww + 2, wy + wh + 2), ramp: ["ink", "st0", "st1"], value: .3, texture: 0, lit: 0, jag: 0, seed: 985 },
    ...bricks,
    { kind: "glow", x: R(w * .2), y: R(h * .5), r: R(w * .4), squash: 1, tint: "am3", amounts: [.06, .12, .18], into: EYE_INTO, falloff: 1.7, dither: 1, flicker: .2, flickerK: [5, 13] },
    eyeFloor(w, h, R(h * .74), ["st1", "st2", "st3"], 986),
    ...chair,
  ] };
}
// The Slash and the Tools (the Watcher's arc, step 6). The folds: two daises answering across a dark hall with a pale arc between
// them and a third light beyond the wall; a shelter's floor opening along its seam, light coming up through the crack; and where a
// fold lets the Wayfarer out, a long crease across the land, the ground on its far side a shade paler, as a page is where it was
// folded. The thin place: a hole dug in pale ground with a cold light coming up out of it; still, milk-pale water and a stone on an
// islet; a room so clear its walls are only edges, a faint line running through the far one; and, from the far side, the line
// running on to the horizon, where something low is lit from inside. Masses and glows over a composed setting, as the Eye's.
function slashDaisExtras(sc) {
  const { w, h } = sc, floor = R(h * .72), dais = (cx, i) => [
    { kind: "mass", points: [[cx - 14, floor + 2], [cx - 10, floor - 3], [cx + 10, floor - 3], [cx + 14, floor + 2], [cx + 10, floor + 6], [cx - 10, floor + 6]], ramp: ["st1", "st2", "st3"], value: .5, texture: .2, texScale: [2, 1], lit: .5, light: [-1, -1], jag: 0, seed: 1001 + i },
    { kind: "glow", x: cx, y: floor, r: 12, squash: .35, tint: "lu3", amounts: [.2, .4], into: EYE_INTO, falloff: 1.4, dither: 1, pulse: .3, pulseK: 1 },
  ];
  const a = R(w * .22), b = R(w * .62), arc = []; for (let k = 0; k <= 10; k++) { const t = k / 10; arc.push([R(a + (b - a) * t), R(floor - 6 - Math.sin(t * Math.PI) * h * .2)]); } for (let k = 10; k >= 0; k--) { const t = k / 10; arc.push([R(a + (b - a) * t), R(floor - 4 - Math.sin(t * Math.PI) * h * .2)]); }
  return { after: eyeAnchor(sc, true), layers: [
    { id: "slashHall", kind: "mass", points: rect(-2, -2, w + 2, floor), ramp: ["ink", "st0", "st1"], value: .25, texture: .3, texScale: [5, 4], lit: .15, light: [0, 1], jag: 0, seed: 1000 },
    eyeFloor(w, h, floor, ["st0", "st1", "st2"], 1009),
    ...dais(a, 0), ...dais(b, 1),
    { id: "slashArc", kind: "mass", points: arc, ramp: ["lu2", "lu3", "lu3"], value: .7, texture: 0, lit: 0, jag: 0, seed: 1005 },
    { kind: "glow", x: R(w * .9), y: R(h * .4), r: R(w * .14), squash: 1.3, tint: "lu3", amounts: [.08, .16, .24], into: EYE_INTO, falloff: 1.5, dither: 1, flicker: .2, flickerK: [7, 23] },
  ] };
}
function slashSeamExtras(sc) {
  const { w, h } = sc, floor = R(h * .62), seam = []; for (let k = 0; k <= 10; k++) seam.push([R(w * (.18 + .62 * k / 10)), R(floor + h * (.08 + .14 * k / 10) + (k % 2 ? 1 : -1))]); const lower = seam.map(([x, y]) => [x, y + 2]).reverse();
  return { after: eyeAnchor(sc, true), layers: [
    { id: "slashShelter", kind: "mass", points: rect(-2, -2, w + 2, floor), ramp: ["md0", "md1", "nr0"], value: .3, texture: .35, texScale: [3, 6], lit: .2, light: [-1, 0], jag: 0, seed: 1010 },
    eyeFloor(w, h, floor, ["md1", "md2", "nr1"], 1011),
    { id: "slashSeam", kind: "mass", points: [...seam, ...lower], ramp: ["gl0", "gl1", "lu3"], value: .8, texture: 0, lit: 0, jag: 0, seed: 1012 },
    { kind: "glow", x: R(w * .5), y: R(floor + h * .15), r: R(w * .3), squash: .3, tint: "lu3", amounts: [.12, .24, .36], into: EYE_INTO, falloff: 1.4, dither: 1, flicker: .25, flickerK: [5, 17] },
  ] };
}
function slashCreaseExtras(sc) {
  const { w, h } = sc, y0 = R(h * .62), y1 = R(h * .98), line = []; for (let k = 0; k <= 12; k++) { const t = k / 12; line.push([R(w * (.05 + .7 * t)), R(y1 + (y0 - y1) * t + (k % 3 ? 0 : 1))]); }
  const pale = [[w + 2, y0 - 2], ...line.slice().reverse(), [-2, y1 + 2], [w + 2, h + 2]], crease = [...line, ...line.map(([x, y]) => [x + 1, y + 2]).reverse()];
  return { after: eyeAnchor(sc, false), layers: [
    { id: "slashPale", kind: "mass", points: pale, ramp: ["nr1", "nr2", "nr3"], value: .55, texture: .2, texScale: [6, 2], lit: .5, light: [-1, -1], jag: .2, seed: 1020 },
    { id: "slashCrease", kind: "mass", points: crease, ramp: ["ink", "nr0", "nr1"], value: .2, texture: 0, lit: 0, jag: 0, seed: 1021 },
  ] };
}
function toolsDigExtras(sc) {
  const { w, h } = sc, cx = R(w * .58), cy = R(h * .8), hole = []; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; hole.push([R(cx + Math.cos(a) * 13), R(cy + Math.sin(a) * 4)]); }
  const mound = [[cx + 14, cy + 2], [cx + 20, cy - 5], [cx + 27, cy - 6], [cx + 33, cy + 2]];
  return { after: eyeAnchor(sc, false), layers: [
    { id: "toolsMound", kind: "mass", points: mound, ramp: ["md1", "md2", "md3"], value: .45, texture: .4, texScale: [2, 2], lit: .5, light: [-1, -1], jag: .4, seed: 1030 },
    { id: "toolsHole", kind: "mass", points: hole, ramp: ["ink", "ink", "st0"], value: .2, texture: 0, lit: 0, jag: 0, seed: 1031 },
    { kind: "glow", x: cx, y: cy - 6, r: 16, squash: 1.6, tint: "lu3", amounts: [.18, .32, .46], into: EYE_INTO, falloff: 1.5, dither: 1, pulse: .25, pulseK: 1 },
  ] };
}
function toolsSkiffExtras(sc) {
  const { w, h } = sc, top = R(h * .64), water = [[-2, top], ...Array.from({ length: 13 }, (_, k) => [R(w * k / 12), top + (k % 4 ? 0 : 1)]), [w + 2, top], [w + 2, h + 2], [-2, h + 2]];
  const ix = R(w * .66), iy = R(h * .7), islet = [[ix - 16, iy + 3], [ix - 10, iy - 2], [ix + 10, iy - 2], [ix + 16, iy + 3]], stone = rect(ix - 3, iy - 20, ix + 3, iy - 1);
  const sx = R(w * .3), sy = R(h * .8), skiff = [[sx - 14, sy - 2], [sx + 14, sy - 2], [sx + 10, sy + 3], [sx - 10, sy + 3]];
  return { after: eyeAnchor(sc, false), layers: [
    { id: "toolsMere", kind: "mass", points: water, ramp: ["nr2", "nr3", "lu2"], value: .7, texture: .05, texScale: [9, 1], lit: .3, light: [0, -1], jag: 0, seed: 1040 },
    { id: "toolsIslet", kind: "mass", points: islet, ramp: ["md0", "md1", "md2"], value: .35, texture: .3, texScale: [2, 1], lit: .4, light: [-1, -1], jag: .2, seed: 1041 },
    { id: "toolsStone", kind: "mass", points: stone, ramp: ["st1", "st2", "st3"], value: .5, texture: .3, texScale: [1, 3], lit: .6, light: [-1, -.5], jag: .1, seed: 1042 },
    { id: "toolsSkiff", kind: "mass", points: skiff, ramp: ["md0", "md1", "md2"], value: .4, texture: .2, texScale: [3, 1], lit: .5, light: [-1, -1], jag: 0, seed: 1043 },
    { kind: "mass", points: [[sx + 4, sy - 2], [sx + 5, sy - 2], [sx + 12, sy - 26], [sx + 11, sy - 26]], ramp: ["md1", "md2", "md3"], value: .5, texture: 0, lit: .4, light: [-1, 0], jag: 0, seed: 1044 }, // the pole
  ] };
}
function toolsAnnexExtras(sc) {
  const { w, h } = sc, x0 = R(w * .14), x1 = R(w * .86), y0 = R(h * .14), y1 = R(h * .74), edge = (pts, i) => ({ kind: "mass", points: pts, ramp: ["lu2", "lu3", "lu3"], value: .8, texture: 0, lit: 0, jag: 0, seed: 1051 + i });
  return { after: eyeAnchor(sc, true), layers: [
    { id: "toolsRoom", kind: "mass", points: rect(-2, -2, w + 2, h + 2), ramp: ["sky4", "sky5", "sky6"], value: .6, texture: .05, texScale: [9, 9], lit: .2, light: [0, 1], jag: 0, seed: 1050 },
    edge(rect(x0, y0, x1, y0 + 1), 0), edge(rect(x0, y1, x1, y1 + 1), 1), edge(rect(x0, y0, x0 + 1, y1), 2), edge(rect(x1 - 1, y0, x1, y1), 3),
    { id: "toolsLine", kind: "mass", points: rect(R(w * .5), y0 + 4, R(w * .5) + 1, y1 - 4), ramp: ["am2", "am3", "am3"], value: .5, texture: 0, lit: 0, jag: 0, seed: 1056 },
    { kind: "glow", x: R(w * .5), y: R((y0 + y1) / 2), r: R(w * .3), squash: 1.4, tint: "lu3", amounts: [.06, .12], into: EYE_INTO, falloff: 1.6, dither: 1 },
  ] };
}
function toolsNearExtras(sc) {
  const { w, h } = sc, end = { x: R(w * .5), y: R(h * .6) }, line = [[R(w * .48), h + 2], [end.x, end.y], [end.x + 1, end.y], [R(w * .54), h + 2]];
  const mist = sc.layers.find((q) => q.kind === "mist"); if (mist) mist.id ||= "horizonMist";
  return { after: mist ? mist.id : "far1", layers: [
    { id: "toolsWay", kind: "mass", points: line, ramp: ["nr1", "nr2", "nr3"], value: .5, texture: .1, texScale: [1, 4], lit: .3, light: [0, -1], jag: 0, seed: 1060 },
    { id: "toolsLit", kind: "glow", x: end.x, y: end.y - 2, r: R(w * .22), squash: .2, tint: "lu3", amounts: [.12, .22, .3], into: EYE_INTO, falloff: 1.3, dither: 1, pulse: .2, pulseK: 1 },
  ] };
}
// The Watcher's arc, step 7: the eye over its mosaic (watcherSeen), and the lid come down over it (lidDown). The floor a field of
// small stones in rows running off into the dark (unfinished at its edges); the eye an almond of light over it, or shut to a line.
const almond = (cx, cy, rx, ry, n = 16) => { const out = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, k = Math.abs(Math.sin(t)) ** .35; out.push([R(cx + Math.cos(t) * rx), R(cy + Math.sin(t) * ry * k)]); } return out; };
function sigilFloor(sc, seed) {
  const { w, h } = sc, y0 = R(h * .66), out = [];
  for (let r = 0; r < 5; r++) { const y = y0 + r * R(h * .07), n = 4 + r * 2, span = R(w * (.3 + r * .16)), x0 = R(w / 2 - span / 2);
    for (let c = 0; c < n; c++) { if ((r + c * 3 + seed) % 5 === 0 && r >= 3) continue; const x = x0 + R(c * span / n); out.push({ kind: "mass", points: rect(x, y, x + Math.max(2, R(span / n) - 2), y + Math.max(2, R(h * .05))), ramp: ["st0", "st1", "st2"], value: .25 + .1 * ((r + c) % 3), texture: 0, lit: .2, light: [0, -1], jag: 0, seed: seed + r * 17 + c }); } }
  return out;
}
function watcherSeenExtras(sc) {
  const { w, h } = sc, cx = R(w * .5), cy = R(h * .34), rx = R(w * .34), ry = R(h * .07);
  return { after: eyeAnchor(sc, true), layers: [
    { id: "eyeDark", kind: "mass", points: rect(-2, -2, w + 2, h + 2), ramp: ["ink", "sky0", "sky1"], value: .2, texture: .05, texScale: [9, 9], lit: .1, light: [0, 1], jag: 0, seed: 1100 },
    ...sigilFloor(sc, 1110),
    { kind: "glow", x: cx, y: cy, r: R(w * .55), squash: 2.2, tint: "lu3", amounts: [.08, .16, .26], into: EYE_INTO, falloff: 1.5, dither: 1, pulse: .15, pulseK: 1 },
    { id: "eyeWhite", kind: "mass", points: almond(cx, cy, rx, ry), ramp: ["lu2", "lu3", "lu3"], value: .8, texture: 0, lit: 0, jag: 0, seed: 1120 },
    { id: "eyeIris", kind: "mass", points: almond(cx, cy, R(ry * 1.1), R(ry * 1.1), 12), ramp: ["vi0", "vi1", "vi2"], value: .6, texture: 0, lit: 0, jag: 0, seed: 1121 },
    { id: "eyePupil", kind: "mass", points: almond(cx, cy, R(ry * .45), R(ry * .45), 10), ramp: ["ink", "ink", "sky0"], value: .1, texture: 0, lit: 0, jag: 0, seed: 1122 },
  ] };
}
function lidDownExtras(sc) {
  const { w, h } = sc, cx = R(w * .5), cy = R(h * .34), rx = R(w * .34);
  return { after: eyeAnchor(sc, true), layers: [
    { id: "lidDark", kind: "mass", points: rect(-2, -2, w + 2, h + 2), ramp: ["ink", "sky0", "sky1"], value: .15, texture: .05, texScale: [9, 9], lit: .1, light: [0, 1], jag: 0, seed: 1130 },
    ...sigilFloor(sc, 1140),
    { kind: "glow", x: cx, y: cy, r: R(w * .3), squash: 3, tint: "lu3", amounts: [.04, .08], into: EYE_INTO, falloff: 1.8, dither: 1 },
    { id: "lidLine", kind: "mass", points: [[cx - rx, cy], [cx, cy + R(h * .012)], [cx + rx, cy], [cx, cy + R(h * .022)]], ramp: ["lu2", "lu3", "lu3"], value: .7, texture: 0, lit: 0, jag: 0, seed: 1150 },
  ] };
}
// The Watcher's arc, step 9: Through the Gate (scenes.ts watcher-gate). No Wayfarer in the frame: a floor of small stones going on past
// the edges of sight, every stone a point, laid over the dark; and somewhere off the middle, small and no brighter than the rest, one
// tile with the eye in it.
function gateMosaicExtras(sc) {
  const { w, h } = sc, ex = R(w * .63), ey = R(h * .58), rx = R(w * .035), ry = R(h * .007);
  return { after: eyeAnchor(sc, true), layers: [
    { id: "gateDark", kind: "mass", points: rect(-2, -2, w + 2, h + 2), ramp: ["ink", "sky0", "sky1"], value: .18, texture: .05, texScale: [9, 9], lit: .1, light: [0, 1], jag: 0, seed: 1160 },
    { id: "gateFloor", kind: "mass", points: [[-2, R(h * .3)], [w + 2, R(h * .3)], [w + 2, h + 2], [-2, h + 2]], ramp: ["st0", "st1", "st2"], value: .3, texture: .45, texScale: [3, 2], lit: .25, light: [0, -1], jag: 0, seed: 1161 },
    { kind: "grid", cell: 4, color: "ink", node: "sky1", only: ["gateFloor"], drift: [0, 0], alpha: .9 },
    { kind: "glow", x: R(w * .5), y: R(h * .3), r: R(w * .8), squash: 3.2, tint: "lu2", amounts: [.04, .09, .14], into: EYE_INTO, falloff: 1.6, dither: 1 },
    { id: "gateTile", kind: "mass", points: rect(ex - R(w * .05), ey - R(h * .02), ex + R(w * .05), ey + R(h * .02)), ramp: ["st1", "st2", "st3"], value: .5, texture: 0, lit: 0, jag: 0, seed: 1162 },
    { id: "gateEye", kind: "mass", points: almond(ex, ey, rx, ry), ramp: ["lu2", "lu3", "lu3"], value: .7, texture: 0, lit: 0, jag: 0, seed: 1163 },
    { id: "gatePupil", kind: "mass", points: almond(ex, ey, Math.max(1, R(ry * 1.2)), Math.max(1, R(ry * 1.2)), 8), ramp: ["ink", "ink", "sky0"], value: .1, texture: 0, lit: 0, jag: 0, seed: 1164 },
  ] };
}
// The Watcher's arc, step 8: the returning Glimpses (glimpses.ts watchedRoad, watchedShore, watchedLamp), seen through the eyes of the
// Corridor's own. The road from a doorway (its jambs and lintel over everything), a figure walking in from where the fires burned, the
// shut eye a faint line on the far horizon; a beach at dawn from behind someone standing at the tideline, the figure farther along it
// and the line on the sea's edge; and a lane at night, a lamp in a window over it (lit, then the same lane with the window dark).
function watchedHorizon(sc, faint = 1, at = .6, over = null) {
  const { w, h } = sc, y = R(h * at), x0 = R(w * .58), x1 = R(w * .78), mid = R((x0 + x1) / 2);
  const mist = sc.layers.find((q) => q.kind === "mist"); if (mist) mist.id ||= "horizonMist";
  return { after: over || (mist ? mist.id : "far1"), layers: [
    { kind: "glow", x: mid, y, r: R(w * .16), squash: 3, tint: "lu3", amounts: [.05 * faint, .1 * faint], into: KEPT_INTO, falloff: 1.6, dither: 1 },
    { id: "watchedLid", kind: "mass", points: [[x0, y], [mid, y + 1], [x1, y], [mid, y + 2]], ramp: ["lu1", "lu2", "lu3"], value: .5 * faint, texture: 0, lit: 0, jag: 0, seed: 1201 },
  ] };
}
function watchedRoadExtras(sc) {
  const { w, h } = sc, horizon = watchedHorizon(sc, .7), top = sc.layers[sc.layers.length - 1]; top.id ||= "watchedTop";
  const frame = [
    { id: "doorLeft", kind: "mass", points: rect(-2, -2, R(w * .14), h + 2), ramp: ["ink", "nr0", "nr1"], value: .25, texture: .3, texScale: [2, 7], lit: .15, light: [1, 0], jag: 0, seed: 1210 },
    { id: "doorRight", kind: "mass", points: rect(R(w * .86), -2, w + 2, h + 2), ramp: ["ink", "nr0", "nr1"], value: .25, texture: .3, texScale: [2, 7], lit: .15, light: [-1, 0], jag: 0, seed: 1211 },
    { id: "doorLintel", kind: "mass", points: rect(-2, -2, w + 2, R(h * .07)), ramp: ["ink", "nr0", "nr1"], value: .2, texture: .3, texScale: [7, 2], lit: .1, light: [0, 1], jag: 0, seed: 1212 },
  ];
  // the doorway lies over everything (spliced after the last layer); the eye's line goes in under the setting's land, as horizon gives it
  const at = sc.layers.findIndex((L) => L.id === horizon.after); if (at >= 0) sc.layers.splice(at + 1, 0, ...horizon.layers);
  return { after: top.id, layers: frame };
}
function watchedLampExtras(sc, lit) {
  const { w, h } = sc, x0 = R(w * .62), y0 = R(h * .735), x1 = x0 + R(w * .035), y1 = y0 + R(h * .02);
  return { after: eyeAnchor(sc, false), layers: lit ? [
    { id: "watchedWindow", kind: "rects", rects: [[x0, y0, x1 - x0, y1 - y0, "am4"]] },
    { kind: "glow", x: R((x0 + x1) / 2), y: R((y0 + y1) / 2), r: R(w * .08), squash: 1, tint: "am3", amounts: [.15, .3, .45], into: ["st0", "st1", "st2", "st3", "nr1", "nr2", "am0", "am1", "am2", "am3", "am4"], only: ["housesNear", "housesNearRoofs"], falloff: 1.4, flicker: .12, flickerK: [13, 29] },
  ] : [
    { id: "watchedWindow", kind: "rects", rects: [[x0, y0, x1 - x0, y1 - y0, "ink"]] },
  ] };
}
// ------------------------------------------------------------------ Omnividence (Tim, 2026-12-29)
// The Infinite Trio's eighth Flatland passage as a story scene (scenes.ts "trio-behold"): three paintings in one palette.
// omniFlatland: the flat world from straight above, then tilting, as the Square rises out of it into a cube.
// omniBehold: the view pulled back and up over the Corridor's rings, lines tearing across.
// omniCliff: the Wayfarer at the lip of a cliff at the mouth of a cave, in silhouette, lantern lit, cloak in the wind,
// looking out into the void; the void's words come out of the dark beyond the edge, hers sit low on the rock near her.
export const OMNI_PALETTE = {
  ink: "#030407", vd0: "#07070f", vd1: "#0c0b1a", vd2: "#141130", vd3: "#201a46", vd4: "#30275f",
  gr0: "#081610", gr1: "#123628", gr2: "#2a8a60", gr3: "#62d49e", gr4: "#c4fbe0",
  sp0: "#2a2352", sp1: "#4a3f8a", sp2: "#8f84d8", sp3: "#cec6ff", sp4: "#efecff",
  rk0: "#050509", rk1: "#0a0a12", rk2: "#12111d", rk3: "#1c192b", rim: "#3b3566",
  am0: "#2c1810", am1: "#5e2e18", am2: "#a9531f", am3: "#e8963a", am4: "#ffd77a",
  wm: "#f2d9ae", pa3: "#e3e6ee",
};
const ngon = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => { const t = turn + i / n * Math.PI * 2; return [+(Math.cos(t) * r).toFixed(2), +(Math.sin(t) * r).toFixed(2)]; });
// The flat world's inhabitants: [sides (2 is a Line), size, x, y, turn, x and y drift over the scene].
const FLATLANDERS = [[3, 9, -62, -48, .2, 10, 4], [5, 10, 58, -62, .5, -8, 6], [6, 11, -78, 26, 0, 6, -5], [2, 12, 70, 34, .7, -9, -3], [3, 8, 22, 70, 1.1, 5, -8],
  [4, 9, -30, 78, .3, -4, -6], [6, 8, 84, -12, .9, -6, 3], [2, 10, -40, -84, 1.4, 7, 5], [5, 8, -92, -30, .1, 5, 4], [3, 10, 40, -92, .6, -5, 7]];
function omniPlane(span, cell) { // the sheet the flat world lies on, as lines in the plane
  const L = []; for (let v = -span; v <= span; v += cell) { L.push({ shape: "poly", open: true, points: [[v, -span], [v, span]], stroke: "gr1" }, { shape: "poly", open: true, points: [[-span, v], [span, v]], stroke: "gr1" }); }
  return L;
}
function omniFlatlandScene(w = 196, h = 340) {
  const figs = FLATLANDERS.map(([n, r, x, y, turn, dx, dy]) => ({ shape: "poly", points: ngon(n, r, turn), x, y, rot: 0, stroke: "gr4", fill: n === 2 ? null : "gr1",
    keys: [{ t: 9.5, x: x + dx, y: y + dy, rot: (dx > 0 ? .25 : -.25) }, { t: 4.2, alpha: 1 }, { t: 6.4, alpha: .55 }] }));
  return {
    id: "omniFlatland", title: "Flatland", w, h, period: 60, still: 0, seed: 1884, palette: OMNI_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "ink"], [120, "vd0"], [230, "gr0"], [h, "ink"]] },
      { kind: "stars", area: [0, 0, w, 140], count: 50, ramp: ["vd2", "vd3", "sp1", "sp2"], twinkle: .4, dim: 2.5, seed: 3, rise: [4.6, 6.6] },
      { id: "flat", kind: "vector", view: { x: w / 2, y: 170, scale: 1, squash: 1, up: 0 },
        keys: [{ t: 4.2, squash: 1, up: 0, y: 170, scale: 1 }, { t: 6.6, squash: .42, up: .85, y: 214, scale: .86 }],
        shapes: [
          ...omniPlane(120, 24),
          ...figs,
          // the Sphere's section: a circle that grows and shrinks as the Sphere passes through the plane
          { shape: "circle", x: 34, y: -6, r: 0, stroke: "sp3", fill: "sp1", keys: [{ t: .4, r: 0 }, { t: 1.2, r: 12 }, { t: 2.1, r: 21 }, { t: 2.6, r: 23 }, { t: 3.3, r: 15 }, { t: 3.9, r: 0 }] },
          // the Square, and the Square become a cube, rising out of the plane
          { shape: "box", s: 24, h: 0, rot: .12, ramp: ["gr1", "gr2", "gr3"], stroke: "gr4", keys: [{ t: 5, h: 0, z: 0, rot: .12 }, { t: 6.9, h: 24 }, { t: 7.1, z: 0 }, { t: 9.5, z: 46, rot: .5 }] },
          // the Sphere itself, pale, rising with it
          { shape: "ball", x: 34, y: -6, z: 16, r: 12, alpha: 0, ramp: ["sp0", "sp1", "sp2", "sp3", "sp4"], keys: [{ t: 4.6, alpha: 0, z: 16 }, { t: 5.4, alpha: 1 }, { t: 9.5, z: 70, x: 38 }] },
        ] },
    ],
  };
}
function omniBeholdScene(w = 196, h = 340) {
  const rings = [], spokes = [];
  for (let k = 0; k < 13; k++) { const r = Math.round(14 * 1.32 ** k), c = k < 3 ? "gr3" : k < 7 ? "gr2" : "gr1";
    rings.push({ shape: "circle", r, stroke: c }, { shape: "circle", r: r + 3, dots: Math.min(64, 6 + k * 4), spin: k * .137, stroke: k % 3 ? "am3" : "am4", keys: [{ t: 9, spin: k * .137 + (k % 2 ? .02 : -.02) }] }); }
  for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2 + .13; spokes.push({ shape: "poly", open: true, points: [[Math.cos(t) * 14, Math.sin(t) * 14], [Math.cos(t) * 520, Math.sin(t) * 520]], stroke: "gr1" }); }
  const line = (at, y, dir, color, tail, dur = .45, slope = 0, len = 46) => ({ at, dur, y, dir, slope, len, color, tail });
  return {
    id: "omniBehold", title: "Behold", w, h, period: 60, still: 0, seed: 1885, palette: OMNI_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "ink"], [70, "vd1"], [150, "vd2"], [190, "vd1"], [260, "gr0"], [h, "ink"]] },
      { kind: "stars", area: [0, 0, w, 170], count: 90, ramp: ["vd3", "vd4", "sp1", "sp2", "sp3"], twinkle: .45, dim: 2.2, bias: 1.3, seed: 5 },
      { id: "corridor", kind: "vector", view: { x: w / 2, y: 250, scale: 3, squash: .36, up: .9 },
        keys: [{ t: .2, scale: 3, y: 250 }, { t: 4.4, scale: 1, y: 206 }],
        shapes: [
          ...spokes, ...rings,
          { shape: "box", s: 20, h: 20, z: 64, rot: .5, ramp: ["gr1", "gr2", "gr3"], stroke: "gr4", keys: [{ t: 9, rot: 1.3 }] },
          { shape: "ball", x: 26, y: -8, z: 80, r: 10, ramp: ["sp0", "sp1", "sp2", "sp3", "sp4"], keys: [{ t: 9, x: 24, z: 84 }] },
        ] },
      { kind: "streaks",
        lines: [line(1.3, 96, 1, "gr4", "gr2", .5, .04), line(1.7, 212, -1, "sp3", "sp1", .42, -.03), line(2.05, 150, 1, "pa3", "sp2", .38), line(2.4, 268, -1, "gr4", "gr1", .5, .06, 60),
          line(2.8, 60, 1, "sp4", "sp2", .36, -.05), line(3.15, 182, 1, "gr4", "gr2", .4, .02, 70), line(3.5, 120, -1, "pa3", "sp1", .4, .03), line(3.9, 236, 1, "sp3", "sp2", .44, -.02, 58),
          line(5.05, 140, -1, "gr4", "gr2", .3, .02, 70), line(5.35, 222, 1, "sp4", "sp2", .3, -.04, 60)],
        tears: [{ at: 2.6, dur: .12, y: 188, h: 16, dx: 9 }, { at: 3.35, dur: .1, y: 120, h: 10, dx: -7 }, { at: 4.25, dur: .12, y: 238, h: 22, dx: 12 }, { at: 5.2, dur: .1, y: 160, h: 14, dx: -10 }] },
    ],
  };
}
// The lip of the cliff (feet stand at OMNI_LIP - 1), and where it is in the frame for a camera top `cy`.
export const OMNI_LIP = 262;
function omniCliffScene(w = 196, h = 360) {
  const lip = OMNI_LIP, wind = { wind: 4, windFps: 2.2 };
  return {
    id: "omniCliff", title: "The Edge", w, h, period: 60, still: 0, seed: 1886, palette: OMNI_PALETTE,
    layers: [
      { id: "void", kind: "sky", stops: [[0, "ink"], [70, "vd0"], [150, "vd1"], [215, "vd2"], [290, "vd1"], [h, "ink"]] },
      { kind: "glow", x: 150, y: 150, r: 120, squash: 1.3, tint: "vd3", amounts: [.12, .24], into: ["ink", "vd0", "vd1", "vd2", "vd3"], only: ["void"], falloff: 1.4, dither: 1 },
      { kind: "stars", area: [40, 0, w - 40, 300], count: 46, ramp: ["vd3", "vd4", "sp0", "sp1"], twinkle: .5, dim: 2.6, speed: 2, seed: 7 },
      // the wind out of the void: motes drifting in past her toward the cave
      { kind: "particles", area: [40, 120, w - 30, 160], count: 16, drift: [-90, 8], wobble: 2, bob: 1, ramp: ["vd4", "sp1", "sp2"], cycles: 1, spread: 2, seed: 8 },
      { id: "cliff", kind: "mass", points: [[-8, lip - 3], [26, lip - 5], [58, lip - 2], [86, lip], [104, lip], [112, lip + 3], [109, lip + 18], [102, lip + 40], [99, lip + 70], [94, h + 8], [-8, h + 8]],
        ramp: ["rk0", "rk1", "rk2", "rk3"], rim: "rim", value: .3, texture: .3, texScale: [7, 4], lit: .4, light: [.8, -.6], jag: .8, jagStep: 5, strata: .6, fade: [lip + 10, h, .3], seed: 61 },
      { id: "mouth", kind: "mass", shapes: [[[-8, -8], [84, -8], [70, 6], [46, 16], [26, 38], [12, 80], [2, 132], [-8, 150]], [[w + 8, -8], [w - 24, -8], [w - 14, 10], [w - 6, 40], [w + 8, 62]]],
        ramp: ["rk0", "rk1", "rk2"], rim: "rim", value: .3, texture: .3, lit: .3, light: [.6, .7], jag: 1.6, seed: 62 },
      { id: "wayfarer", kind: "actor", sprite: wayfarerSprite(38, wind), key: { "#": "ink", d: "rk1", r: "rim", f: "am1", L: "am4", l: "am3" }, ground: [[-10, lip - 1], [w + 10, lip - 1]], choreographed: true },
      // the lantern: the one warm point, a small pool on the rock, a warm edge on her near side
      { kind: "glow", follow: "wayfarer", feet: 1, r: 26, squash: 2.6, tint: "am2", amounts: [.12, .24, .36], into: ["rk0", "rk1", "rk2", "rk3", "rim", "am0", "am1", "am2"], only: ["cliff"], falloff: 1.6, rim: 1, flicker: .15, flickerK: [17, 29] },
      { kind: "glow", follow: "wayfarer", r: 9, tint: "am3", amounts: [.25, .5], into: ["ink", "rk1", "rim", "am0", "am1", "am2"], only: ["wayfarer"], edgeOnly: true, falloff: 1, flicker: .15, flickerK: [17, 29] },
      { kind: "glow", follow: "wayfarer", r: 7, tint: "am4", amounts: [.2, .45], into: ["ink", "vd0", "vd1", "vd2", "rk0", "rk1", "rk2", "am1", "am2", "am3", "am4"], falloff: 1.3, flicker: .2, flickerK: [17, 29] },
    ],
  };
}
const OMNI_SCENES = { omniFlatland: omniFlatlandScene(), omniBehold: omniBeholdScene(), omniCliff: omniCliffScene() };

export const GAME_STORY_SCENES = {
  riftBreach: { title: "The Breach", spec: { setting: "gorge", time: "storm", sky: "rain", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "cue", to: "left" }] }, extras: riftExtras },
  memorialGrove: { title: "The Memorial Grove", spec: { setting: "forest", time: "night", sky: "stars", landmark: "watcherTomb", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "kneel", to: "left" }] } },
  relayBeacon: { title: "The Relay Beacon", spec: { setting: "ruin", time: "dusk", sky: "clouds", landmark: "bellTower", mood: "warm", figures: [{ id: "wayfarer", who: "wayfarer", action: "cue", to: "left" }] } },
  apertureRite: { title: "The Aperture", spec: { setting: "moor", time: "night", sky: "aurora", landmark: "standingStone", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "cue", to: "left" }, { id: "witness", who: "stranger", action: "cue", to: "right" }] } },
  // The Watcher's arc, step 1 (2026-12-13; scenes.ts "watcher-*"): one painting for each beat already in the game.
  watcherEyeTomb: { title: "The Eye That Does Not Close", spec: { setting: "ruin", time: "night", sky: "aurora", landmark: "watcherTomb", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] } },
  listenerFallen: { title: "What Answered", spec: { setting: "moor", time: "night", sky: "stars", landmark: "standingStone", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] } },
  bellDoor: { title: "Seven at the Door", spec: { setting: "town", time: "dusk", sky: "clouds", landmark: "bellTower", mood: "warm", figures: [{ id: "daughter", who: "stranger", action: "stand", to: "right" }] } },
  lastMap: { title: "The Last Map", spec: { setting: "moor", time: "dawn", sky: "clouds", landmark: "standingStone", mood: "calm", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] } },
  lastBook: { title: "The Last Book", spec: { setting: "ruin", time: "night", sky: "moon", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "kneel", to: "centre" }] } },
  foldedSuit: { title: "The Folded Suit", spec: { setting: "moor", time: "dawn", sky: "clouds", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "kneel", to: "left" }] } },
  // Step 2 (2026-12-14): the two witness beats that had no scene, both through other eyes.
  keyRing: { title: "Five Things on a Ring", spec: { setting: "town", time: "night", sky: "moon", landmark: "none", mood: "warm", figures: [{ id: "hands", who: "stranger", action: "kneel", to: "centre" }] } },
  // Step 3 (2026-12-15): the gate, Kept, Out There: two fires on the far ridges, the nearer answered by the farther (keptExtras).
  keptFires: { title: "Kept, Out There", spec: { setting: "moor", time: "night", sky: "stars", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: keptExtras },
  // Step 4 (2026-12-15): the Lid threshold, each way (scenes.ts watcher-lid-*), and the line of fires they all show.
  lidCrypt: { title: "The Lid", spec: { setting: "ruin", time: "night", sky: "moon", landmark: "watcherTomb", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "kneel", to: "left" }] } },
  lidTunnel: { title: "The Lid", spec: { setting: "ruin", time: "night", sky: "stars", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: lidTunnelExtras },
  lidKeep: { title: "The Lid", spec: { setting: "moor", time: "night", sky: "stars", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: keptExtras },
  lidLens: { title: "The Lid", spec: { setting: "moor", time: "dawn", sky: "clouds", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "cue", to: "left" }] }, extras: (sc) => lidLineExtras(sc, 4, .6) },
  lidLine: { title: "The Lid", spec: { setting: "moor", time: "night", sky: "stars", landmark: "none", mood: "cold", figures: [] }, extras: (sc) => lidLineExtras(sc) },
  // Step 5 (2026-12-15): the Eye threshold, each way (scenes.ts watcher-eye-*), and what is kept inside the keep.
  eyeSewer: { title: "The Eye", spec: { setting: "ruin", time: "night", sky: "stars", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: eyeSewerExtras },
  eyeWindow: { title: "The Eye", spec: { setting: "moor", time: "night", sky: "stars", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: eyeWindowExtras },
  eyeKey: { title: "The Eye", spec: { setting: "ruin", time: "night", sky: "moon", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "centre" }] }, extras: eyeKeyExtras },
  eyeKept: { title: "The Eye", spec: { setting: "ruin", time: "night", sky: "stars", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "right" }] }, extras: eyeKeptExtras },
  // Step 6 (2026-12-15): the Slash, each fold over the crease (scenes.ts watcher-slash-*) and the crease itself; the Tools, each way
  // through the thin place (watcher-tools-*) and the line running on from it.
  slashDais: { title: "The Slash", spec: { setting: "ruin", time: "night", sky: "stars", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: slashDaisExtras },
  slashRefold: { title: "The Slash", spec: { setting: "moor", time: "night", sky: "aurora", landmark: "watcherTomb", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] } },
  slashSeam: { title: "The Slash", spec: { setting: "ruin", time: "night", sky: "stars", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: slashSeamExtras },
  slashCrease: { title: "The Slash", spec: { setting: "moor", time: "dawn", sky: "clouds", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "right" }] }, extras: slashCreaseExtras },
  toolsDig: { title: "The Tools", spec: { setting: "moor", time: "dusk", sky: "clouds", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "kneel", to: "left" }] }, extras: toolsDigExtras },
  toolsSkiff: { title: "The Tools", spec: { setting: "shore", time: "dawn", sky: "clouds", landmark: "none", mood: "calm", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: toolsSkiffExtras },
  toolsAnnex: { title: "The Tools", spec: { setting: "ruin", time: "night", sky: "aurora", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "centre" }] }, extras: toolsAnnexExtras },
  toolsNear: { title: "The Tools", spec: { setting: "moor", time: "night", sky: "stars", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: toolsNearExtras },
  // Step 7 (2026-12-15): the eye seen (scenes.ts watcher-seen), the lid come down (watcher-lid-down), and waking at the Refuge through
  // your own eyes: no Wayfarer in the frame, only the one across the fire who flinches (watcher-own-eyes).
  watcherSeen: { title: "The Watcher Seen", spec: { setting: "ruin", time: "night", sky: "stars", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "left" }] }, extras: watcherSeenExtras },
  lidDown: { title: "The Lid Comes Down", spec: { setting: "ruin", time: "night", sky: "stars", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "kneel", to: "left" }] }, extras: lidDownExtras },
  gateMosaic: { title: "Through the Gate", spec: { setting: "ruin", time: "night", sky: "stars", landmark: "none", mood: "eerie", figures: [] }, extras: gateMosaicExtras }, // step 9: no one in the frame
  ownEyes: { title: "Through Your Own Eyes", spec: { setting: "town", time: "dawn", sky: "clouds", landmark: "none", mood: "warm", figures: [{ id: "flinch", who: "stranger", action: "cue", to: "right" }] } },
  // Step 8 (2026-12-15): the returning Glimpses' paintings (PIXEL_SEQUENCES glimpseWatched*), seen through other eyes.
  watchedRoad: { title: "The Road Back", spec: { setting: "moor", time: "dusk", sky: "clouds", landmark: "none", mood: "cold", figures: [{ id: "wayfarer", who: "wayfarer", action: "walk", from: "offRight", to: "centre" }] }, extras: watchedRoadExtras },
  watchedShore: { title: "The Tideline", spec: { setting: "shore", time: "dawn", sky: "clouds", landmark: "none", mood: "cold", figures: [{ id: "watcher", who: "stranger", action: "kneel", to: "left" }, { id: "wayfarer", who: "wayfarer", action: "stand", to: "right" }] }, extras: (sc) => watchedHorizon(sc, 1, .515, "sea") },
  watchedLamp: { title: "The Lamp Put Out", spec: { setting: "town", time: "night", sky: "moon", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "walk", from: "offLeft", to: "right" }] }, extras: (sc) => watchedLampExtras(sc, true) },
  watchedLampOut: { title: "The Lamp Put Out", spec: { setting: "town", time: "night", sky: "moon", landmark: "none", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "walk", from: "offLeft", to: "right" }] }, extras: (sc) => watchedLampExtras(sc, false) },
  // Omnividence (2026-12-29; scenes.ts trio-behold): three paintings built whole (`build`), the same for every variant.
  omniFlatland: { title: "Flatland", build: () => OMNI_SCENES.omniFlatland },
  omniBehold: { title: "Behold", build: () => OMNI_SCENES.omniBehold },
  omniCliff: { title: "The Edge", build: () => OMNI_SCENES.omniCliff },
  insideLid: { title: "Inside the Lid", spec: { setting: "ruin", time: "night", sky: "stars", landmark: "watcherTomb", mood: "eerie", figures: [{ id: "wayfarer", who: "wayfarer", action: "stand", to: "right" }] } },
};
const STORY_CACHE = new Map();
// The painting for a story scene and variant (cached: the same object each time, so the engine's caches hold).
export function storyScene(name, variant = 0) {
  const def = GAME_STORY_SCENES[name]; if (!def) return null;
  const v = ((Number(variant) || 0) % 3 + 3) % 3, key = `${name}:${v}`;
  let sc = STORY_CACHE.get(key); if (sc) return sc;
  if (def.build) { sc = def.build(v); STORY_CACHE.set(key, sc); return sc; }
  sc = composeScene({ ...def.spec, id: `${name}-${v}`, ...STORY_SIZE }, v + 1);
  if (def.extras) { const ex = def.extras(sc), at = sc.layers.findIndex((L) => L.id === ex.after); sc.layers.splice(at < 0 ? 1 : at + 1, 0, ...ex.layers); }
  sc.title = def.title; STORY_CACHE.set(key, sc); return sc;
}

// ------------------------------------------------------------------ the Sky Glimpse (2026-12-08)
// "You lie on your back in a field. An immense, slow sky; grass at the edges of sight. The clouds drift into the grid of
// the Atlas, a far cannon shakes the ground once, and your eyes close." (glimpse-scenes.ts) Drawn as a living painting:
// a day sky, two cloud decks drifting, out-of-focus blades leaning in at the edges, the Atlas grid surfacing in the
// clouds only, a shake, and lids closing.
const DAY = timePalette("day");
function skyGlimpseScene(w = 180, h = 340) {
  const blade = (x0, y0, x1, y1, wd) => [[x0 - wd, y0], [x1, y1], [x0 + wd, y0]];
  const near = [blade(-6, h + 6, 34, R(h * .7), 7), blade(10, h + 6, 22, R(h * .76), 5), blade(30, h + 6, 58, R(h * .82), 6), blade(w + 6, h + 6, w - 40, R(h * .68), 8), blade(w - 14, h + 6, w - 26, R(h * .74), 5), blade(w - 30, h + 6, w - 64, R(h * .84), 5),
    blade(-6, -6, 26, R(h * .16), 6), blade(w + 6, -6, w - 30, R(h * .2), 7), blade(w + 4, -4, w - 16, R(h * .12), 4)];
  const far = [blade(-4, R(h * .45), 18, R(h * .4), 3), blade(w + 4, R(h * .5), w - 22, R(h * .44), 4), blade(56, h + 6, 74, R(h * .88), 4), blade(w - 52, h + 6, w - 44, R(h * .9), 3)];
  return {
    id: "glimpseSky", title: "The Sky (the painting alone)", w, h, period: 60, still: .2, seed: 1501, palette: DAY,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sky0"], [R(h * .14), "sky1"], [R(h * .3), "sky2"], [R(h * .48), "sky3"], [R(h * .66), "sky4"], [R(h * .84), "sky5"], [h, "sky6"]] },
      { kind: "glow", x: R(w * .86), y: R(h * .02), r: R(w * .9), squash: 1.2, tint: "lu1", amounts: [.08, .18, .3], into: ["sky0", "sky1", "sky2", "sky3", "sky4", "sky5", "sky6", "lu0", "lu1", "cl3", "cl4"], only: ["sky"], falloff: 1.4, dither: 1 },
      { id: "cloudsA", kind: "clouds", area: [0, R(h * .06), w, R(h * .34)], scale: [52, 16], threshold: .5, ramp: ["cl1", "cl2", "cl3", "cl4"], rim: "lu3", light: [.4, -1], lit: .8, speed: 1, tile: w * 2, seed: 21, profile: [0, .5, 1] },
      { id: "cloudsB", kind: "clouds", area: [0, R(h * .44), w, R(h * .3)], scale: [64, 18], threshold: .48, ramp: ["cl0", "cl1", "cl2", "cl3", "cl4"], rim: "lu2", light: [.4, -1], lit: .8, speed: 2, tile: w * 2, seed: 22, profile: [0, .55, 1] },
      { kind: "grid", cell: 14, color: "sky4", node: "sky2", on: ["cl1", "cl2", "cl3", "cl4", "lu2", "lu3"], drift: [0, 1], alpha: .75, rise: [5.4, 8.6] },
      { kind: "particles", area: [0, R(h * .3), w, R(h * .5)], count: 7, drift: [R(w * .5), -R(h * .1)], wobble: 3, bob: 2, ramp: ["lu1", "pa3"], cycles: 2, spread: 2, seed: 31 },
      { id: "farBlades", kind: "mass", shapes: far, ramp: ["md2", "md3", "md4"], value: .45, texture: .2, texScale: [2, 8], lit: .3, light: [.4, -1], jag: 0, seed: 41 },
      { id: "blades", kind: "mass", shapes: near, ramp: ["nr0", "nr1", "nr2", "nr3"], rim: "md2", value: .4, texture: .25, texScale: [2, 10], lit: .25, light: [.4, -1], jag: 0, seed: 42 },
      { id: "grass", kind: "grass", line: [[-4, h - 6], [w + 4, h - 6]], depth: 6, count: 140, h: [10, 30], ramp: ["nr1", "nr2", "fo0", "fo1"], near: ["nr0", "nr1", "nr2", "fo0"], bias: 1, wind: { k: 1, wave: R(w * .7), amp: 3 }, lean: 0, seed: 43 },
    ],
  };
}
export const GLIMPSE_SCENES = { glimpseSky: skyGlimpseScene() };

// Demo B's generated scenes, kept for the Theatre.
const COMPOSED_DEMOS = {
  stormShore: { title: "Storm on the Shore", spec: { setting: "shore", time: "storm", sky: "rain", landmark: "bellTower", figures: [{ who: "wayfarer", action: "walk", from: "offLeft", to: "left" }] }, seed: 2 },
  dawnRuin: { title: "Dawn in the Ruin", spec: { setting: "ruin", time: "dawn", sky: "clouds", landmark: "watcherTomb", figures: [{ who: "beast", action: "walk", from: "offRight", to: "right" }] }, seed: 3 },
  nightTown: { title: "Night in the Town", spec: { setting: "town", time: "night", sky: "moon", figures: [{ who: "wayfarer", action: "walk", from: "offLeft", to: "centre" }] }, seed: 1 },
};

// Every playable still-life scene, for the Theatre: the shrine, the moor story's scenes, the game's story scenes
// (first variant), the Sky Glimpse's painting and the generated demos. Each carries a title.
const titled = (sc, title) => Object.assign(sc, { title: sc.title || title });
export const PIXEL_SCENES = {
  watcherAurora: titled(SHRINE_SCENES.watcherAurora, "The Watcher's Shrine"),
  watcherAuroraWide: titled(SHRINE_SCENES.watcherAuroraWide, "The Watcher's Shrine (wide)"),
  moorWide: titled(STORY_SCENES.moorWide, "The Moor at Dusk"),
  moorStone: titled(STORY_SCENES.moorStone, "The Stone"),
  nightRidge: titled(STORY_SCENES.nightRidge, "The Night Ridge"),
  ...Object.fromEntries(Object.keys(GAME_STORY_SCENES).map((k) => [k, storyScene(k, 0)])),
  glimpseSky: GLIMPSE_SCENES.glimpseSky,
  ...Object.fromEntries(Object.entries(COMPOSED_DEMOS).map(([k, d]) => [k, titled(composeScene({ ...d.spec, id: k }, d.seed), d.title)])),
};

// The Sky Glimpse as a sequence: three continuous five-second shots of one painting (the scene clock runs on through
// the cuts, so they do not show), the camera sinking slowly, the cannon's shake in the second, the lids in the last.
// Each shot's key is the Glimpse's reduced-motion still (glimpses.ts theSky.reduced: .2, .45, .75 of 15 s).
PIXEL_SEQUENCES.glimpseSky = {
  id: "glimpseSky", title: "The Sky", w: 180, h: 320, scenes: GLIMPSE_SCENES, end: { kind: "lids", duration: 2200 },
  shots: [
    { scene: "glimpseSky", duration: 5000, transition: { kind: "fade", duration: 1600 }, camera: { from: [0, 20], to: [0, 14], ease: "linear" }, key: 3000 },
    { scene: "glimpseSky", duration: 5000, sceneAt: 5000, camera: { from: [0, 14], to: [0, 7], ease: "linear", shake: 2, shakeAt: [2200, 2900] }, key: 1750 },
    { scene: "glimpseSky", duration: 5000, sceneAt: 10000, camera: { from: [0, 7], to: [0, 0], ease: "linear" }, key: 1250 },
  ],
};
// The returning Glimpses (step 8; glimpses.ts watchedRoad, watchedShore, watchedLamp): three continuous five-second shots of one
// painting each (the lamp's last shot cuts to the same lane with its window dark, on the same clock), wordless, ending as the Sky's
// does, with the lids. Each shot's key is the Glimpse's reduced-motion still (.2, .5, .8 of 15 s).
const watchedGlimpse = (id, title, a, b = a, cams = [[0, 6], [0, 3], [0, 0]]) => ({
  id, title, w: 180, h: 320, scenes: { [a]: storyScene(a, 0), [b]: storyScene(b, 0) }, end: { kind: "lids", duration: 2200 },
  shots: [
    { scene: a, duration: 5000, transition: { kind: "fade", duration: 1600 }, camera: { from: cams[0], to: cams[1], ease: "linear" }, key: 3000 },
    { scene: a, duration: 5000, sceneAt: 5000, camera: { from: cams[1], to: cams[2], ease: "linear" }, key: 2500 },
    { scene: b, duration: 5000, sceneAt: 10000, transition: "cut", camera: { from: cams[2], to: cams[2], ease: "linear" }, key: 2000 },
  ],
});
PIXEL_SEQUENCES.glimpseWatchedRoad = watchedGlimpse("glimpseWatchedRoad", "The Road Back", "watchedRoad");
PIXEL_SEQUENCES.glimpseWatchedShore = watchedGlimpse("glimpseWatchedShore", "The Tideline", "watchedShore");
PIXEL_SEQUENCES.glimpseWatchedLamp = watchedGlimpse("glimpseWatchedLamp", "The Lamp Put Out", "watchedLamp", "watchedLampOut");
PIXEL_SEQUENCES.stoneOnTheMoor.title ||= "The Stone on the Moor";
