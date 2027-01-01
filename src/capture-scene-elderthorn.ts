// The Elderthorn's capture scene (2027-01-01; docs/art-bible.md). It cannot be penned (it is no mount), so its scene plays on its fifth
// felling (capture-scenes.ts, a `fell` row). The tree is the game's own figure (elderthorn-render.ts: one trunk-body split by the
// glowing heartwood, two root-legs on splayed root-toes, long root-fingered arms, the low burl of a head with two sap-light eyes, the
// crown half dead and half in leaf), in ELDER_ART's colours.
//
// One shot, a backwards reveal at night in the deep woods under a green moon: the far woods a pale, cool wall in the mist; the clearing
// between dark trunks that frame the shot (the near plane); the ground heaves, and the Elderthorn grows up out of it in the middle
// ground, soil falling from its roots, until it stands; its heartwood wakes, the light spilling over its bark and into the mist, and its
// eyes open; leaves fall from its living half; its name. Three planes (far woods and moon, the tree and the clearing, the near trunks and
// roots), mist drifting between them in two layers at different speeds, spores of sap-light rising. Under Reduced Motion and Safe Mode
// (`calm`) it holds as a still of the standing tree, no shake, nothing drifting.
// Bounded: vector layers (at most 96 shapes each) and the engine's own mist, glow and particle layers; deterministic (constants only).
import { seqOf, nameCaption, vol, band } from "./capture-scene-kit.ts";
import { ELDER_NAME } from "./elderthorn.ts";

const f = Object.freeze;
export const ELDER_SCENE_PALETTE = f({ // (48 colours at most: capture-scenes.test.ts)
  ink: "#07050a", tx: "#eef2e4",
  sk0: "#05070c", sk1: "#0b1218", sk2: "#132024", sk3: "#1e3430", sk4: "#2f4c3e", mn: "#d6ecc0", mn0: "#8fb48a", // the night: blue-black to a moonlit green
  fw0: "#0f1a1c", fw1: "#18282a", fw2: "#263a36", fw3: "#3a5448", // the far woods (paler, cooler)
  gr0: "#0a0c0c", gr1: "#141a16", gr2: "#1f2a1f", gr3: "#2e3d28", // the clearing's floor
  mi: "#9cb8a8", // mist
  b0: "#15101a", b1: "#241b22", b2: "#3a2b26", b3: "#573f2e", b4: "#7a5a3c", b5: "#a07a52", // its bark: violet shadow to warm lit
  dd0: "#201e26", dd1: "#3a3740", dd2: "#5e5a5a", dd3: "#8d8a86", // its dead wood
  lf0: "#1c2e1e", lf1: "#2f4f2a", lf2: "#4f7a34", lf3: "#6e9a3e", // its leaves
  ms: "#5d7a3a", fg: "#c9a36a", rt: "#3b2a3e", // moss, shelf fungus, rot
  sp0: "#e28a2a", sp1: "#ffd27a", sp2: "#c8f06a", sp3: "#fff3c4", // sap-light
  so0: "#2a1f18", so1: "#3a2c22", so2: "#6a5238", // soil
  nt0: "#030304", nt1: "#0b0a0c", // the near trunks
});
export const ELDER_SCENE = f({ w: 180, h: 320, ground: 262, rise: f([.4, 3.4]), wake: 3.9, duration: 8600 });

// The tree, feet on y 0, about 190 px tall (its body frame: x right, y up negative).
function treeShapes(calm) {
  const P = (pts, fill, stroke = "ink") => ({ shape: "poly", points: pts, fill, stroke });
  const O = (pts, stroke) => ({ shape: "poly", open: true, points: pts, stroke });
  const wake = calm ? [{ t: 0, alpha: 1 }] : [{ t: 0, alpha: 0 }, { t: ELDER_SCENE.wake, alpha: 0 }, { t: ELDER_SCENE.wake + .9, alpha: 1 }];
  // the almond of the heartwood round (0, -102), `k` of its full size
  const heart = (k, fill, dy = 0, glow = true) => ({ shape: "poly", points: [[0, -128 * k], [8 * k, -118 * k], [12 * k, -102 * k + 0], [8 * k, -86 * k], [0, -76 * k], [-8 * k, -86 * k], [-12 * k, -102 * k], [-8 * k, -118 * k]].map(([x, y]) => [x, +(y + 102 * k - 102 + dy).toFixed(2)]), fill, ...(glow ? { keys: wake } : {}) });
  const branch = (pts, w0, w1, fill) => P(band(pts, w0, w1), fill);
  const shapes = [];
  // the crown's far side: dead limbs (tapering, crooked, twigs off them) behind the trunk
  for (const B of [[[-16, -150], [-34, -168], [-46, -188], [-52, -206]], [[-10, -158], [-18, -180], [-22, -200], [-30, -218]], [[-20, -144], [-40, -152], [-58, -150], [-70, -160]]]) { shapes.push(branch(B, 7, 2, "dd1")); const [x, y] = B[2]; shapes.push(branch([[x, y], [x - 8, y - 6], [x - 10, y - 14]], 3, 1, "dd1")); }
  // the far arm (its left: behind the trunk), elbow out, root-fingers to the ground
  shapes.push(P(band([[-24, -128], [-38, -92], [-40, -64], [-34, -40]], 13, 7), "b1"), ...[-6, -2, 2, 6].map((d) => O([[-34, -40], [-37 + d, -20], [-40 + d * 2, -1]], "b1")));
  // the legs on their root-toes (one mass with the trunk: no gap at the fork)
  shapes.push(P(band([[-10, -70], [-15, -32], [-19, -2]], 24, 15), "b1"), P(band([[10, -70], [15, -32], [19, -2]], 24, 15), "b2"));
  for (const [fx, s] of [[-19, -1], [19, 1]]) for (const a of [-.9, -.4, .2, .7]) shapes.push(O([[fx, -2], [fx + Math.cos(a) * 10 * s, 1], [fx + Math.cos(a) * 18 * s, 2]], s < 0 ? "b1" : "b2"));
  // the trunk: one mass, lit from the moon on its left, the cords of its bark, its shadow side
  shapes.push(...vol([[-22, -62], [-26, -104], [-30, -134], [-24, -152], [-10, -164], [8, -164], [24, -152], [30, -132], [26, -102], [22, -62], [0, -56]], "b2", "b3", { toward: [-5, -2], k: .7, stroke: "ink" }));
  shapes.push(P([[-24, -104], [-28, -132], [-20, -150], [-14, -140], [-18, -110]], "b4", null), O([[-22, -110], [-25, -132], [-18, -148]], "b5"));
  shapes.push(P([[14, -64], [24, -102], [28, -132], [20, -150], [16, -132], [16, -100]], "b1", null));
  for (const x of [-12, -5, 5, 12]) shapes.push(O([[x, -64], [x + 2, -98], [x - 1, -130], [x + 1, -156]], "b1"));
  shapes.push(P([[18, -116], [23, -112], [22, -100], [17, -104]], "rt", null), P([[14, -124], [28, -122], [26, -119], [14, -120]], "fg"), P([[16, -92], [27, -91], [25, -88], [16, -89]], "fg"), P([[-26, -140], [-12, -150], [-8, -146], [-22, -136]], "ms", null));
  // the hollow heartwood (it wakes): the split, the deep bark inside, then the light, amber to green at its heart
  shapes.push(heart(1.15, "ink", 0, false), heart(1, "b0", 0, false), heart(.86, "sp0"), heart(.62, "sp1", 2), heart(.4, "sp2", 4), heart(.2, "sp3", 5));
  // the head: a heavy burl grown into the trunk's top; a glowering brow; two sap-light slits that open; a jagged mouth-seam, its middle high
  shapes.push(...vol([[-17, -156], [-19, -172], [-9, -184], [9, -184], [19, -172], [17, -156], [0, -152]], "b2", "b3", { toward: [-3, -2], k: .7 }));
  shapes.push(P([[-13, -176], [-2, -169], [-2, -166], [-14, -171]], "b0", null), P([[13, -176], [2, -169], [2, -166], [14, -171]], "b0", null));
  shapes.push({ shape: "poly", points: [[-11, -169], [-4, -166], [-4, -165], [-11, -167]], fill: "sp1", keys: wake }, { shape: "poly", points: [[11, -169], [4, -166], [4, -165], [11, -167]], fill: "sp1", keys: wake });
  shapes.push(O([[-10, -157], [-5, -160], [-1, -158], [3, -161], [7, -158], [10, -156]], "ink"));
  // the near arm (its right), elbow out, its root-fingers to the ground
  shapes.push(P(band([[24, -128], [40, -94], [44, -66], [40, -42]], 14, 8), "b3"), O([[26, -124], [38, -96], [42, -70]], "b4"), ...[-6, -2, 2, 6].map((d) => O([[40, -42], [42 + d, -20], [44 + d * 2, -1]], "b2")));
  // the crown's living half (right), its limbs into a leaf canopy in clusters; the near dead limbs (left)
  for (const B of [[[10, -160], [26, -180], [42, -194], [56, -200]], [[4, -166], [10, -190], [14, -208], [18, -222]], [[16, -150], [36, -158], [54, -160], [68, -156]]]) shapes.push(branch(B, 8, 3, "b2"));
  for (const [x, y, r] of [[58, -204, 11], [46, -198, 12], [34, -206, 10], [20, -222, 11], [8, -216, 9], [68, -164, 10], [62, -184, 10], [52, -182, 9], [28, -194, 8], [72, -176, 8], [44, -214, 9], [14, -204, 8]]) shapes.push({ shape: "ball", x, y, r, ramp: ["lf0", "lf1", "lf2", "lf3"], light: [-.6, -.8] });
  for (const B of [[[-12, -160], [-28, -180], [-40, -200], [-46, -214]], [[-18, -150], [-36, -160], [-50, -170], [-62, -176]]]) { shapes.push(branch(B, 7, 2, "dd2")); const [x, y] = B[1]; shapes.push(branch([[x, y], [x - 4, y - 10], [x - 10, y - 14]], 3, 1, "dd2"), O([[B[2][0], B[2][1]], [B[2][0] + 1, B[2][1] + 14]], "dd3")); }
  return shapes;
}
function elderScene(calm) {
  const { w, h, ground: gy } = ELDER_SCENE, R = ELDER_SCENE.rise;
  const rise = calm ? [{ t: 0, x: 92, y: gy }] : [{ t: 0, x: 92, y: gy + 200 }, { t: R[0], x: 92, y: gy + 200 }, { t: R[1], x: 92, y: gy + 4 }, { t: R[1] + .6, x: 92, y: gy }];
  return {
    id: "elderWoods", w, h, period: 8, still: .45, seed: 7141, palette: ELDER_SCENE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [70, "sk1"], [130, "sk2"], [180, "sk3"], [215, "sk4"]] },
      { kind: "stars", area: [0, 0, w, 130], count: 90, ramp: ["sk2", "sk3", "mn0"], twinkle: calm ? 0 : .4, dim: 2.6, speed: 3, seed: 41 },
      { kind: "glow", x: 128, y: 62, r: 90, squash: 1, tint: "mn0", amounts: [.12, .24, .4], into: ["sk1", "sk2", "sk3", "sk4", "mn0"], only: ["sky"], falloff: 1.3 },
      { id: "moon", kind: "vector", area: [108, 42, 40, 40], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: [{ shape: "ball", x: 128, y: 62, r: 11, ramp: ["mn0", "mn", "mn"], light: [-.4, -.5] }] },
      { id: "far", kind: "mass", shapes: [[[-8, 236], [-8, 170], [10, 160], [22, 174], [34, 150], [48, 168], [62, 156], [78, 172], [96, 150], [112, 166], [128, 148], [146, 170], [162, 154], [188, 168], [188, 236]]], ramp: ["fw0", "fw1", "fw2", "fw3"], value: .45, texture: .25, lit: .35, light: [.5, -1], jag: 2, seed: 42 },
      { kind: "mist", area: [-20, 178, w + 40, 60], count: 10, puffs: 5, r: [16, 28], drift: calm ? [0, 0] : [10, -1], tint: "mi", amounts: [.15, .3, .45], into: ["fw1", "fw2", "fw3", "sk3", "sk4", "mi"], alpha: .7, seed: 43 },
      { id: "floor", kind: "mass", shapes: [[[-8, h + 8], [-8, 232], [40, 238], [90, 234], [140, 240], [188, 232], [188, h + 8]]], ramp: ["gr0", "gr1", "gr2", "gr3"], value: .35, texture: .25, lit: .3, light: [-.4, -1], jag: 1, seed: 44 },
      { id: "tree", kind: "vector", area: [0, 20, w, gy - 16], view: { x: 92, y: gy, scale: 1, squash: 1, up: 0 }, keys: rise, shapes: treeShapes(calm) },
      { id: "cover", kind: "mass", shapes: [[[-8, h + 8], [-8, gy + 3], [60, gy + 2], [120, gy + 3], [188, gy + 2], [188, h + 8]]], ramp: ["gr0", "gr1", "gr2", "gr3"], value: .35, texture: .25, lit: .3, light: [-.4, -1], jag: 1, seed: 44 },
      { kind: "glow", x: 92, y: gy - 100, r: 60, squash: 1.4, tint: "sp1", amounts: [.18, .32, .5], into: ["b2", "b3", "b4", "b5", "sp0", "sp1", "gr2", "gr3", "mi"], only: ["tree", "floor"], falloff: 1.1, flicker: calm ? 0 : .15 },
      { kind: "glow", x: 128, y: 62, r: 240, squash: 1, tint: "mn", amounts: [.25, .45], into: ["b3", "b4", "b5", "dd3", "lf3", "mn0", "mn"], only: ["tree"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { id: "soil", kind: "vector", area: [40, gy - 30, 104, 44], view: { x: 92, y: gy, scale: 1, squash: 1, up: 0 }, shapes: [{ shape: "poly", points: [[-52, 6], [-34, -4], [-10, -8], [14, -7], [38, -3], [52, 6], [0, 12]], fill: "so1", stroke: "ink" }, { shape: "poly", points: [[-40, 0], [-16, -5], [10, -5], [34, -1]], open: true, stroke: "so2" },
        ...(calm ? [] : [0, 1, 2, 3, 4, 5].map((i) => ({ shape: "ball", x: -30 + i * 12, y: -6, r: 2.5, ramp: ["so0", "so1", "so2"], keys: [{ t: 0, y: -4, alpha: 0 }, { t: R[0], y: -4, alpha: 1 }, { t: R[0] + .6 + i * .1, y: -30 - (i % 3) * 8 }, { t: R[1], y: -2, alpha: 1 }, { t: R[1] + .4, alpha: 0 }] })))] },
      { kind: "particles", area: [40, 80, 110, 160], count: calm ? 0 : 26, drift: [0, -28], wobble: 4, ramp: ["sp0", "sp1", "sp3"], cycles: 2, spread: 2, seed: 45 },
      { kind: "particles", area: [60, 60, 100, 160], count: calm ? 0 : 20, drift: [-6, 46], wobble: 6, ramp: ["lf1", "lf2", "lf3"], cycles: 2, spread: 2, seed: 46 },
      { kind: "mist", area: [-20, 238, w + 40, 46], count: 9, puffs: 5, r: [14, 24], drift: calm ? [0, 0] : [-14, -2], tint: "mi", amounts: [.12, .25, .38], into: ["gr1", "gr2", "gr3", "so1", "so2", "b1", "b2", "mi"], alpha: .55, seed: 47 },
      { id: "near", kind: "mass", shapes: [[[-8, -8], [24, -8], [20, 120], [26, 250], [34, h + 8], [-8, h + 8]], [[188, -8], [162, -8], [166, 140], [158, 260], [150, h + 8], [188, h + 8]], [[-8, h + 8], [-8, 300], [40, 292], [70, h + 8]]], ramp: ["nt0", "nt1", "gr1"], value: .25, texture: .2, lit: .15, light: [.6, -1], jag: 1.2, seed: 48 },
    ],
  };
}
function* elderSequenceGen(calm) {
  const woods = elderScene(!!calm), D = ELDER_SCENE.duration;
  return seqOf("elderthorn", ELDER_NAME, { woods }, [{ scene: "woods", duration: D, transition: { kind: "fade", duration: 1000 }, camera: calm ? "still" : { from: [0, 6], to: [0, 0], shake: 1, shakeAt: [600, 3400] }, key: calm ? 2000 : 6200, captions: [nameCaption(ELDER_NAME, [5400, 8600], 292)] }]);
}
export const CAPTURE_ELDERTHORN = f({ elderthorn: elderSequenceGen });
