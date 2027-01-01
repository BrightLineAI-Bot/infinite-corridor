// Capture scenes, phase 2 (Tim, 2026-12-31: "the remaining world beasts"): the paintings for the rest of the catchable mounts (their
// capture) and every other world beast (its fifth felling; capture-scenes.ts CAPTURE_SCENE.fellCount), the Void Walker included (Tim's
// pod). Same engine, same kit (capture-scene-kit.ts), same rules as capture-scene-art.ts: full and calm sequences, a strong last shot
// and the name, no flash in the calm version, nothing random, each creature drawn as this game draws it.
import { ell, almond, rock, keys, band, shift, wing, wingShapes, vol, plane, nameCaption, seqOf, bobY, showAt, showBetween, triShapes } from "./capture-scene-kit.js?v=r1573-a97b8b318b36";
import { wayfarerSprite } from "./pixel-figures.js?v=r1573-a97b8b318b36";

const f = Object.freeze;
// A chain of rings along a moving curve (a worm, a serpent, a ribbon of stars): `at(t, k)` gives the point a fraction k down its
// length at story time t; the chain is keyed at `times`. Head first; `r(k)` the ring's radius; drawn tail first so the head is on top.
function chain(n, times, at, r, fill, stroke, extra = () => ({})) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) { const k = i / (n - 1);
    const kk = times.map((t) => { const [x, y, a = 1] = at(t, k); return { t, x: +x.toFixed(2), y: +y.toFixed(2), alpha: a }; });
    out.push({ shape: "circle", r: r(k), x: kk[0].x, y: kk[0].y, fill: typeof fill === "function" ? fill(i, k) : fill, stroke, keys: kk, ...extra(i, k) }); }
  return out;
}
const span = (t0, t1, n) => Array.from({ length: n + 1 }, (_, i) => +(t0 + (t1 - t0) * i / n).toFixed(3));
const ease = (v) => v * v * (3 - 2 * v), cl01 = (v) => Math.max(0, Math.min(1, v));

// ------------------------------------------------------------------ the Tremor Worm (capture): a desert at sundown. A furrow runs through
// the sand toward the camera, the ground heaves, and the worm bursts up in a fountain of sand, a ringed column black against the low
// sun, its maw open; it arcs over and dives, and the sand settles.
const WORM_PALETTE = {
  ink: "#0a0605", sk0: "#1e1430", sk1: "#3e2040", sk2: "#783444", sk3: "#c05a3c", sk4: "#f0943e", sk5: "#ffd27a", su: "#fff4c8",
  du0: "#2a160e", du1: "#4a2a16", du2: "#7a4a24", du3: "#b07a3c", du4: "#e0aa5a", wm0: "#3a2414", wm1: "#b08458", wm2: "#e2c48e", wm3: "#f6e2b8", mw: "#e0907a", tn: "#c8705e", sd: "#d8b078", tx: "#fff2dc",
};
function wormScene(calm) {
  const w = 180, h = 320, gy = 250, hx = 84;
  // the column: rises from the hole (3.0 s), stands (to 4.6 s), arcs over to the right and dives (to 6.2 s)
  const times = calm ? [0] : span(2.8, 6.4, 24);
  const at = (t, k) => {
    if (calm) return [hx + Math.sin(k * 2.4) * 10 * k, gy - (1 - k) * 150 + 6];
    const up = ease(cl01((t - 2.8) / .5)), over = ease(cl01((t - 4.6) / 1.6)), len = 150 * up;
    const s = 1 - k, a = -Math.PI / 2 + over * 2.6 * s * s; // the head bends over first
    let x = hx, y = gy + 8; const steps = 8; for (let j = 0; j < steps; j++) { const ss = s * (j + .5) / steps, aa = -Math.PI / 2 + over * 3.1 * ss * ss + Math.sin(t * 2 + ss * 4) * .08; x += Math.cos(aa) * len * s / steps; y += Math.sin(aa) * len * s / steps; }
    const sink = over > .7 ? (over - .7) / .3 * 60 * s : 0; void a;
    return [x, y + sink, y + sink > gy + 6 ? 0 : 1];
  };
  const rings = chain(16, times, at, (k) => 7 + (1 - Math.abs(k - .35)) * 9, (i) => (i % 2 ? "wm1" : "wm2"), "wm0");
  const mawK = calm ? [] : times.map((t) => { const [x, y, a] = at(t, 0); return { t, x: +x.toFixed(2), y: +y.toFixed(2), alpha: a }; });
  // its maw as the game draws it (TREMOR art): a pink lip round a dark throat ringed with teeth, and a crown of curling pink feelers
  const feelers = Array.from({ length: 7 }, (_, i) => { const a = -Math.PI + i * Math.PI / 6, c = Math.cos(a), sn = Math.sin(a), side = i < 3 ? -1 : i > 3 ? 1 : 0;
    return { shape: "poly", open: true, points: [[c * 8, sn * 6], [c * 13, sn * 11 - 2], [c * 15 + side * 4, sn * 13 - 6], [c * 13 + side * 6, sn * 13 - 9]].map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]), stroke: "tn" }; });
  const mouthParts = [{ shape: "circle", r: 9, fill: "mw", stroke: "wm0" }, { shape: "circle", r: 6, fill: "ink" }, { shape: "circle", r: 4, dots: 8, stroke: "wm3", fill: "wm3" }, ...feelers];
  const mouth = calm ? mouthParts.map((q) => ({ ...q, x: hx, y: gy - 144 })) : mouthParts.map((q) => ({ ...q, x: hx, y: gy, keys: keys(mawK, [{ t: 0, alpha: 0 }, { t: 2.79, alpha: 0 }]) }));
  const furrow = calm ? [] : [{ shape: "poly", points: ell(0, 0, 14, 4, 12), x: hx + 40, y: gy + 40, fill: "du3", stroke: "du1", keys: [{ t: 0, alpha: 1, x: hx + 60, y: gy + 64, scale: 1.6 }, { t: 2.6, alpha: 1, x: hx, y: gy + 6, scale: .9 }, { t: 2.8, alpha: 0 }] }];
  const fountain = calm ? [] : Array.from({ length: 14 }, (_, i) => { const a = -Math.PI / 2 + (i - 6.5) * .16, v = 70 + (i * 37) % 40; return { shape: "circle", r: 1.6 + (i % 3) * .6, x: hx, y: gy, fill: i % 2 ? "sd" : "du3",
    keys: [{ t: 0, alpha: 0 }, { t: 2.79, alpha: 0, x: hx, y: gy }, { t: 2.8, alpha: 1, x: hx, y: gy }, { t: 3.4, x: hx + Math.cos(a) * v * .6, y: gy + Math.sin(a) * v }, { t: 4.2, alpha: .6, x: hx + Math.cos(a) * v, y: gy + Math.sin(a) * v * .4 + 30 }, { t: 4.6, alpha: 0 }] }; });
  return {
    id: "wormDunes", w, h, period: 8, still: .3, seed: 9101, palette: WORM_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [70, "sk1"], [140, "sk2"], [190, "sk3"], [226, "sk4"], [244, "sk5"]] },
      { kind: "disc", x: 70, y: 232, r: 26, ramp: ["sk5", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 70, y: 232, r: 150, squash: 1.2, tint: "su", amounts: [.12, .24, .36], into: ["sk2", "sk3", "sk4", "sk5", "su"], only: ["sky"], falloff: 1.5 },
      { id: "far", kind: "mass", points: [[-8, 244], [40, 236], [90, 242], [140, 232], [w + 8, 240], [w + 8, h], [-8, h]], ramp: ["du0", "du1", "du2"], value: .4, texture: .08, lit: .3, light: [-.4, -1], jag: .6, seed: 11 },
      { id: "worm", ...plane("worm", [0, 20, w, 260], [...rings, ...mouth]) },
      { kind: "glow", x: 70, y: 232, r: 220, squash: 1, tint: "sk5", amounts: [.3, .6], into: ["wm1", "wm2", "wm3", "mw", "sk4", "sk5"], only: ["worm"], edgeOnly: true, rim: 1.5, falloff: .5 },
      { id: "dunes", kind: "mass", shapes: [[[-8, gy + 4], [40, gy - 2], [100, gy + 6], [150, gy], [w + 8, gy + 8], [w + 8, h + 8], [-8, h + 8]]], ramp: ["du0", "du1", "du2", "du3"], rim: "du4", value: .35, texture: .15, texScale: [12, 3], lit: .5, light: [-.5, -1], jag: .4, fade: [gy, h, .25], seed: 12 },
      { id: "fx", ...plane("fx", [0, 120, w, 200], [...furrow, ...fountain]) },
      { kind: "particles", area: [0, gy - 20, w, 20], count: calm ? 0 : 20, drift: [60, -6], wobble: 2, ramp: ["du3", "sd"], cycles: 2, spread: 2, seed: 13 },
    ],
  };
}
function wormSequence(calm) {
  const dunes = wormScene(calm);
  return seqOf("tremorWorm", "The Tremor Worm", { dunes }, [
    { scene: "dunes", duration: 8000, transition: { kind: "fade", duration: 900 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 1, shakeAt: [2200, 3400] }, key: calm ? 1000 : 4000, captions: [nameCaption("The Tremor Worm", [5200, 8000], 292)] },
  ]);
}

// ------------------------------------------------------------------ the Mountain Turtle (capture): a snowfield in dawn fog. What looks
// like a snowy hill crowned with ice shards stirs, rises on its legs, puts out its head and walks slowly away, snow sliding off its
// shell. Its look (monster-render.ts mountainTurtle): a grey stone shell in ledges, blue-white ice shards on its back, grey skin.
const TURTLE_PALETTE = {
  ink: "#0a0c12", sk0: "#3a4a6a", sk1: "#6a7a96", sk2: "#a0a8bc", sk3: "#d8cfc8", sk4: "#f4dcc0", su: "#fff2dc",
  sn0: "#5a6478", sn1: "#8a94a8", sn2: "#b8c0d0", sn3: "#e4eaf2", mi: "#c8ccd8",
  sh0: "#2a2824", sh1: "#3a3833", sh2: "#55524a", sh3: "#7b776c", sh4: "#9c978a", ic0: "#6aa6c4", ic1: "#a8dcef", ic2: "#e4f5fb", sk: "#48463f", sl: "#6d6a5f", tx: "#ffffff",
};
function turtleShapes(calm) {
  const S = (pts, fill, stroke = "sh0", kk = []) => ({ shape: "poly", points: pts, fill, stroke, keys: kk });
  const head = calm ? [] : [{ t: 0, x: -26, alpha: 0 }, { t: 2.6, x: -26, alpha: 0 }, { t: 2.7, alpha: 1, x: -26 }, { t: 3.6, x: -40 }];
  const legs = calm ? [] : rock("rot", 0, .2, 3.6, 8, 8, false);
  const crystal = (x, y, hh, lean) => [S([[x - hh * .3, y], [x + lean * hh * .3, y - hh], [x + hh * .3, y]], "ic1", "ic0"), S([[x + lean * hh * .3, y - hh], [x + hh * .3, y], [x + hh * .05, y]], "ic2", null)];
  return [
    ...[-22, 14].map((x, i) => ({ shape: "poly", points: band([[0, 0], [1, 8], [0, 14]], 10, 9), x, y: -14, fill: "sk", stroke: "sh0", keys: legs.map((q) => ({ t: q.t, rot: q.rot * (i ? 1 : -1) })) })),
    { shape: "poly", points: [[8, -2], [-6, -6], [-16, -8], [-24, -7], [-26, -2], [-22, 2], [-12, 1], [0, 4], [8, 4]], x: -26, y: -12, fill: "sl", stroke: "sh0", keys: head },
    ...[-4, -10].map((dx) => ({ shape: "poly", open: true, points: [[dx, -5], [dx, 2]], x: -26, y: -12, stroke: "sh1", keys: head })),
    { shape: "circle", r: 1.2, x: -47, y: -17, fill: "ink", keys: head.map((q) => ({ ...q, x: (q.x ?? -26) - 21 })) },
    // its shell as the game draws it (MOUNTAIN_TURTLE art): a stepped stone temple of three courses, a dark doorway in the middle one,
    // ice shards at the corners of each step and a crown of shards on the top
    ...[[-38, -6, 38, -16], [-30, -16, 30, -27], [-20, -27, 20, -37], [-11, -37, 11, -43]].flatMap(([x0, y0, x1, y1], i) => [
      S([[x0, y0], [x0 + 3, y1], [x1 - 3, y1], [x1, y0]], i % 2 ? "sh3" : "sh2"),
      S([[x0 + 3, y1], [x1 - 3, y1], [x1 - 4, y1 + 2], [x0 + 4, y1 + 2]], "sh4", null),
      ...[.33, .66].map((f) => ({ shape: "poly", open: true, points: [[x0 + (x1 - x0) * f, y0], [x0 + (x1 - x0) * f, y1 + 2]], stroke: "sh1" })),
    ]),
    S([[-4, -16], [-4, -24], [4, -24], [4, -16]], "ink", "sh1"), { shape: "circle", r: 1, x: 0, y: -21, fill: "ic1" },
    ...crystal(-36, -15, 8, -.6), ...crystal(36, -15, 8, .6), ...crystal(-28, -26, 9, -.5), ...crystal(28, -26, 9, .5), ...crystal(-18, -36, 9, -.3), ...crystal(18, -36, 9, .3),
    ...crystal(-6, -43, 12, -.3), ...crystal(2, -43, 17, .1), ...crystal(9, -43, 10, .5),
  ];
}
function turtleScene(calm) {
  const w = 180, h = 320, gy = 252;
  const rise = calm ? [{ t: 0, x: 96, y: gy, scale: 1.7 }] : [{ t: 0, x: 96, y: gy + 10, scale: 1.7 }, { t: 1.6, x: 96, y: gy + 10 }, { t: 2.6, x: 96, y: gy }, { t: 3.6, x: 96, y: gy }, { t: 8.4, x: 58, y: gy - 6, scale: 1.55 }];
  return {
    id: "turtleFog", w, h, period: 8, still: .3, seed: 9201, palette: TURTLE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [160, "sk2"], [210, "sk3"], [236, "sk4"]] },
      { kind: "glow", x: 140, y: 220, r: 140, squash: 1.2, tint: "su", amounts: [.1, .2, .3], into: ["sk1", "sk2", "sk3", "sk4", "su"], only: ["sky"], falloff: 1.5 },
      { id: "peaks", kind: "mass", points: [[-8, 214], [30, 170], [56, 196], [90, 150], [128, 192], [160, 164], [w + 8, 190], [w + 8, 260], [-8, 260]], ramp: ["sn0", "sn1", "sn2"], rim: "sn3", value: .45, texture: .2, lit: .5, light: [.6, -1], jag: 2.5, fade: [170, 250, -.3], seed: 21 },
      { kind: "mist", area: [-20, 200, w + 40, 50], count: 12, puffs: 5, r: [16, 28], drift: [14, -2], tint: "mi", amounts: [.2, .4, .6], into: ["sn0", "sn1", "sn2", "sn3", "sk2", "sk3", "mi"], alpha: .8, seed: 22 },
      { id: "snow", kind: "mass", points: [[-8, gy - 2], [60, gy - 6], [120, gy - 2], [w + 8, gy - 6], [w + 8, h + 8], [-8, h + 8]], ramp: ["sn1", "sn2", "sn3"], value: .6, texture: .1, texScale: [10, 2], lit: .3, jag: .6, fade: [gy, h, .2], seed: 23 },
      { id: "turtle", kind: "vector", area: [0, 120, w, 150], view: { x: 96, y: gy + 10, scale: 1.7, squash: 1, up: 0 }, keys: rise, shapes: turtleShapes(calm) },
      { kind: "glow", x: 140, y: 220, r: 200, squash: 1, tint: "su", amounts: [.25, .5], into: ["sh2", "sh3", "sh4", "ic1", "ic2", "su", "sn3"], only: ["turtle"], edgeOnly: true, rim: 1.4, falloff: .7 },
      { kind: "mist", area: [-20, gy - 20, w + 40, 40], count: 8, puffs: 5, r: [14, 24], drift: [-10, -2], tint: "mi", amounts: [.15, .3, .45], into: ["sn1", "sn2", "sn3", "sh2", "sh3", "sh4", "sk", "sl", "mi"], alpha: .55, seed: 24 },
      { kind: "particles", area: [60, 170, 70, 60], count: calm ? 0 : 16, drift: [-6, 40], wobble: 3, ramp: ["sn2", "sn3"], cycles: 1, spread: 2, seed: 25 },
    ],
  };
}
function turtleSequence(calm) {
  const fog = turtleScene(calm);
  return seqOf("mountainTurtle", "The Mountain Turtle", { fog }, [{ scene: "fog", duration: 8400, transition: { kind: "fade", duration: 1000 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 1, shakeAt: [1500, 2600] }, key: calm ? 1500 : 5200, captions: [nameCaption("The Mountain Turtle", [5400, 8400], 292)] }]);
}

// ------------------------------------------------------------------ the Astral Worm (capture): the void between the stars. A worm of ink,
// darker than the night, its edge picked out in pale starlight, coils slowly through the stars; a falling star crosses its path and it
// takes it, its body glowing pale blue along its length, and it coils away into the dark.
const ASTRAL_PALETTE = {
  ink: "#020205", sk0: "#04050c", sk1: "#080b18", sk2: "#0e1428", sk3: "#18203c", st0: "#3a4260", st1: "#7a86a8", st2: "#c4d0dc", st3: "#f4f8ff",
  wm0: "#030508", wm1: "#080b10", wm2: "#141a24", ed: "#9eafce", gl: "#c4d0dc", tx: "#e8eeff",
};
function astralScene(calm) {
  const w = 180, h = 320;
  const times = calm ? [0] : span(0, 9, 36);
  const path = (t, k) => { const s = t * .55 - k * 2.6; return [90 + Math.cos(s) * 52 + Math.sin(s * 2.3) * 14, 150 + Math.sin(s * 1.3) * 80 + Math.cos(s * .7) * 20]; };
  // as the game draws it (astral-worm render): a chain of big glossy black spheres, each with a pale rim and a gleam, the head largest
  const N = 16, rad = (k) => 6 + Math.sin(Math.PI * Math.min(1, k * 1.1 + .35)) * 11;
  const edge = chain(N, times, (t, k) => path(calm ? 3 : t, k), (k) => rad(k) + 1.2, "ed", null);
  const body = chain(N, times, (t, k) => path(calm ? 3 : t, k), rad, (i) => (i % 2 ? "wm1" : "wm2"), null);
  const gleam = chain(N, times, (t, k) => { const [x, y, a] = path(calm ? 3 : t, k); return [x - rad(k) * .4, y - rad(k) * .45, a]; }, (k) => rad(k) * .22, "gl", null);
  const glow = calm ? [] : [{ t: 0, alpha: 0 }, { t: 4.4, alpha: 0 }, { t: 5.2, alpha: .8 }, { t: 7.5, alpha: .5 }];
  const inner = chain(N, times, (t, k) => path(calm ? 3 : t, k), (k) => 1.5 + Math.sin(Math.PI * Math.min(1, k * 1.2 + .1)) * 3.5, "ed", null, () => ({ alpha: calm ? .5 : 0 }));
  if (!calm) inner.forEach((q) => { q.keys = q.keys.map((kk) => { let a = 0; for (let i = 0; i < glow.length - 1; i++) if (kk.t >= glow[i].t && kk.t <= glow[i + 1].t) a = glow[i].alpha + (glow[i + 1].alpha - glow[i].alpha) * (kk.t - glow[i].t) / (glow[i + 1].t - glow[i].t); if (kk.t > glow[glow.length - 1].t) a = glow[glow.length - 1].alpha; return { ...kk, alpha: +a.toFixed(2) }; }); });
  const headAt = path(4.4, 0);
  const star = calm ? [] : [{ shape: "poly", open: true, points: [[0, 0], [16, -10]], stroke: "st2", keys: [{ t: 0, alpha: 0, x: headAt[0] + 70, y: headAt[1] - 44 }, { t: 3.4, alpha: 0, x: headAt[0] + 70, y: headAt[1] - 44 }, { t: 3.42, alpha: 1 }, { t: 4.4, alpha: 1, x: headAt[0], y: headAt[1] }, { t: 4.42, alpha: 0 }] },
    { shape: "circle", r: 1.5, fill: "st3", keys: [{ t: 0, alpha: 0, x: headAt[0] + 70, y: headAt[1] - 44 }, { t: 3.4, alpha: 0, x: headAt[0] + 70, y: headAt[1] - 44 }, { t: 3.42, alpha: 1 }, { t: 4.4, alpha: 1, x: headAt[0], y: headAt[1] }, { t: 4.42, alpha: 0 }] }];
  return {
    id: "astralVoid", w, h, period: 12, still: .3, seed: 9301, palette: ASTRAL_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "ink"], [80, "sk0"], [160, "sk1"], [240, "sk2"], [h, "sk1"]] },
      { kind: "glow", x: 60, y: 200, r: 140, squash: .8, tint: "sk3", amounts: [.1, .2], into: ["sk0", "sk1", "sk2", "sk3"], only: ["sky"], falloff: 1.4 },
      { kind: "stars", area: [0, 0, w, h], count: 260, ramp: ["st0", "st1", "st2", "st3"], twinkle: calm ? 0 : .5, dim: 2.4, speed: 3, seed: 31 },
      { id: "wormEdge", ...plane("wormEdge", [0, 0, w, h], edge) },
      { id: "worm", ...plane("worm", [0, 0, w, h], body.flatMap((q, i) => [q, gleam[i]])) },
      { id: "wormGlow", ...plane("wormGlow", [0, 0, w, h], [...inner, ...star]) },
    ],
  };
}
function astralSequence(calm) {
  const voidSc = astralScene(calm);
  return seqOf("astralWorm", "The Astral Worm", { voidSc }, [{ scene: "voidSc", duration: 8600, transition: { kind: "fade", duration: 1100 }, camera: "still", key: calm ? 2000 : 5400, captions: [nameCaption("The Astral Worm", [5600, 8600], 292)] }]);
}

// ------------------------------------------------------------------ the Briar Stag (capture): an old glade at dusk. The stag stands among
// the trunks, its antlers a tangle of bramble; small birds settle in them, blossoms open along the thorns one by one, green fire wakes
// in its eyes, and it turns and walks into the trees. Its look (briar-stag-render.ts STAG_ART): brown hide, moss, bramble antlers,
// pale thorns and blossom, green eye-fire.
const STAG_PALETTE = {
  ink: "#040604", sk0: "#0e1410", sk1: "#1a2418", sk2: "#2e3a22", sk3: "#5a5a2e", sk4: "#a08a46", su: "#f0d088",
  tr0: "#050605", tr1: "#0c0e0a", tr2: "#151810", lf0: "#08100a", lf1: "#0e1a10", mi: "#4a5638",
  hd0: "#1c140c", hd1: "#3a2c1e", hd2: "#5a4632", ms: "#5f7a3a", an0: "#2a1d12", an1: "#9c8a6a", an2: "#d9ccb0", bl: "#f4f0ff", bc: "#ffd8f0", ey: "#9cff6a", ec: "#e6ffd0", bd: "#1a1410", tx: "#f0f4e4",
};
function stagShapes(calm) {
  const S = (pts, fill, stroke = "hd0") => ({ shape: "poly", points: pts, fill, stroke });
  const leg = (x, sw) => ({ shape: "poly", points: band([[0, 0], [2, 10], [0, 22]], 5, 3), x, y: -22, fill: "hd1", stroke: "hd0", keys: calm ? [] : keys([{ t: 0, rot: 0 }, { t: 5.6, rot: 0 }], rock("rot", 0, .3 * sw, 5.6, 8.6, 8, false).slice(1)) });
  const antler = (dir) => [[0, 0], [dir * 6, -8], [dir * 4, -16], [dir * 10, -24], [dir * 8, -30]];
  const tines = (dir) => [[[dir * 6, -8], [dir * 14, -12]], [[dir * 4, -16], [dir * -2, -22]], [[dir * 10, -24], [dir * 18, -28]], [[dir * 10, -24], [dir * 6, -34]]];
  const blossoms = [[-12, -50], [-6, -58], [6, -60], [14, -52], [-16, -56], [10, -46], [0, -64]].map(([x, y], i) => ({ shape: "circle", r: 1.6, x: 30 + x, y: y + 8, fill: "bl", stroke: "bc", keys: calm ? [] : showAt(3 + i * .25) }));
  const eyes = { shape: "poly", points: almond(1.6, 1, 8), x: 37, y: -42, fill: "ey", keys: calm ? [] : showAt(4.8) };
  return [
    leg(-16, 1), leg(10, -1),
    ...vol([[-24, -22], [-20, -32], [0, -34], [18, -32], [24, -24], [20, -18], [-18, -18]], "hd1", "hd2", { toward: [1, -2], k: .76, stroke: "hd0" }),
    S([[-20, -30], [-6, -34], [8, -33], [-4, -31]], "ms", null),
    leg(-12, -1), leg(14, 1),
    S(band([[18, -28], [26, -38], [30, -44]], 9, 6), "hd1"),
    S([[26, -46], [34, -48], [42, -42], [40, -38], [30, -40]], "hd2"),
    ...[-1, 1].flatMap((d) => [{ shape: "poly", points: band(shift(antler(d), 30, -46), 3, 1.4), fill: "an1", stroke: "an0" }, ...tines(d).map((t) => ({ shape: "poly", points: band(shift(t, 30, -46), 2, .8), fill: "an2", stroke: "an0" }))]),
    ...[-1, 1].map((d) => ({ shape: "poly", open: true, points: shift([[0, -4], [d * 8, -14], [d * 2, -22], [d * 12, -26]], 30, -46), stroke: "an0" })),
    ...[[-6, -8], [6, -12], [10, -26], [-8, -24]].map(([x, y]) => ({ shape: "poly", points: [[x - 1.5, y], [x, y - 3], [x + 1.5, y]], x: 30, y: -46, fill: "an2" })),
    ...blossoms, eyes,
  ];
}
function stagScene(calm) {
  const w = 180, h = 320, gy = 262;
  const walk = calm ? [{ t: 0, x: 70, y: gy, scale: 2.1 }] : [{ t: 0, x: 70, y: gy, scale: 2.1 }, { t: 5.6, x: 70, y: gy }, { t: 8.6, x: 140, y: gy - 12, scale: 1.6 }];
  const birds = calm ? [] : [0, 1, 2].map((i) => ({ shape: "poly", open: true, points: [[-3, -1], [0, 1], [3, -1]], stroke: "bd", keys: [{ t: 0, x: 200 + i * 20, y: 60 + i * 14 }, { t: 1.2 + i * .5, x: 200 + i * 20, y: 60 + i * 14 }, { t: 2.6 + i * .5, x: 130 + i * 6, y: 160 + i * 4 }] }));
  const trunks = [[2, 30], [170, 34], [152, 14]].map(([x, wd], i) => band([[x, gy + 20], [x + (i % 2 ? 4 : -4), 0]], wd, wd * .6));
  return {
    id: "stagGlade", w, h, period: 8, still: .3, seed: 9401, palette: STAG_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [100, "sk1"], [170, "sk2"], [220, "sk3"], [250, "sk4"]] },
      { kind: "glow", x: 96, y: 236, r: 110, squash: 1.2, tint: "su", amounts: [.12, .24, .36], into: ["sk1", "sk2", "sk3", "sk4", "su"], only: ["sky"], falloff: 1.4 },
      { id: "far", kind: "mass", shapes: [band([[70, 250], [72, 40]], 9, 5), band([[100, 250], [98, 30]], 7, 4), band([[30, 250], [26, 60]], 8, 5), band([[132, 250], [136, 50]], 8, 5), [[-8, 240], [w + 8, 236], [w + 8, h], [-8, h]]], ramp: ["sk1", "sk2"], value: .4, texture: .15, lit: .2, jag: 1, seed: 41 },
      { kind: "mist", area: [-20, 226, w + 40, 40], count: 10, puffs: 5, r: [14, 24], drift: [10, -2], tint: "mi", amounts: [.15, .3, .45], into: ["sk1", "sk2", "sk3", "tr1", "tr2", "lf1", "mi"], alpha: .7, seed: 42 },
      { id: "ground", kind: "mass", points: [[-8, gy - 4], [60, gy - 8], [120, gy - 4], [w + 8, gy - 8], [w + 8, h + 8], [-8, h + 8]], ramp: ["tr0", "tr1", "lf0", "lf1"], value: .35, texture: .3, texScale: [6, 2], lit: .2, jag: 1, seed: 43 },
      { id: "stag", kind: "vector", area: [0, 60, w, 220], view: { x: 70, y: gy, scale: 2.1, squash: 1, up: 0 }, keys: walk, shapes: stagShapes(calm) },
      { kind: "glow", x: 96, y: 236, r: 200, squash: 1, tint: "su", amounts: [.25, .5], into: ["hd0", "hd1", "hd2", "an1", "an2", "ms", "su"], only: ["stag"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { kind: "glow", x: 70 + 37 * 2.1, y: gy - 42 * 2.1, r: 12, squash: 1, tint: "ey", amounts: [.2, .4], into: ["hd1", "hd2", "an1", "ey", "ec", "sk2", "sk3"], falloff: 1.2, ...(calm ? {} : { rise: [4.8, 5.4], fall: [5.6, 6.2] }) },
      { id: "birds", ...plane("birds", [0, 40, w, 160], birds) },
      { id: "trunks", kind: "mass", shapes: trunks, ramp: ["ink", "tr0", "tr1"], value: .3, texture: .2, texScale: [2, 10], lit: .2, jag: .5, seed: 44 },
      { kind: "particles", area: [0, 120, w, 120], count: calm ? 0 : 10, drift: [6, 30], wobble: 4, ramp: ["sk3", "su"], cycles: 1, spread: 2, seed: 45 },
    ],
  };
}
function stagSequence(calm) {
  const glade = stagScene(calm);
  return seqOf("briarStag", "The Briar Stag", { glade }, [{ scene: "glade", duration: 8800, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 4000 : 5000, captions: [nameCaption("The Briar Stag", [5800, 8800], 296)] }]);
}

// ------------------------------------------------------------------ the Ashen Moth (capture): an ash field at twilight under a pale moon.
// A chrysalis hangs from a burnt tree; it splits, the moth unfolds its grey wings, their veins glowing ember-orange, shakes off ash that
// glows as it falls, and rises toward the moon. Its look (ashen-moth-render.ts MOTH_ART): ash-grey wings veined with ember, a furred body,
// ember eyes.
const MOTH_PALETTE = {
  ink: "#050405", sk0: "#0c0a12", sk1: "#18141e", sk2: "#2a2230", sk3: "#4a3a44", sk4: "#7a5a54", mn0: "#c8c0b0", mn1: "#f0ece0",
  as0: "#0e0c0c", as1: "#1c1816", as2: "#2e2824", as3: "#48403a", tr: "#080606",
  wg0: "#14110e", wg1: "#2c2824", wg2: "#55504a", wg3: "#8a847c", vn: "#ff8a2a", ey: "#ff6a1a", ec: "#ffe2b0", em: "#ffb04a", tx: "#f4ece0",
};
function mothScene(calm) {
  const w = 180, h = 320, ax = 74, ay = 170;
  const unfold = calm ? [{ t: 0, scale: 1 }] : [{ t: 0, scale: .15 }, { t: 2.6, scale: .15 }, { t: 3.8, scale: .8 }, { t: 4.4, scale: 1 }];
  const flap = calm ? [] : keys([{ t: 0, rot: 0 }, { t: 5, rot: 0 }], rock("rot", 0, .35, 5, 9, 14, false).slice(1));
  const fly = calm ? [{ t: 0, x: ax, y: ay + 12, scale: 1.5 }] : [{ t: 0, x: ax, y: ay + 12, scale: 1.5 }, { t: 5, x: ax, y: ay + 12 }, { t: 8.6, x: 128, y: 70, scale: .9 }];
  // the wings as the game draws them (ASHEN_MOTH art): broad, ash-dark fore and hind wings with thin ember veins, and on each forewing a
  // great glowing ember eyespot ringed in dark
  const W = (dir) => { const fore = [[0, -2], [dir * 8, -16], [dir * 24, -23], [dir * 35, -19], [dir * 36, -9], [dir * 26, -1], [dir * 4, 2]], hind = [[0, 0], [dir * 22, 0], [dir * 28, 8], [dir * 22, 18], [dir * 10, 17], [dir * 2, 8]];
    const veins = [[[0, -1], [dir * 30, -18]], [[0, 0], [dir * 34, -9]], [[0, 1], [dir * 24, 6]], [[0, 2], [dir * 18, 16]]];
    const kk = keys(unfold, flap.map((q) => ({ t: q.t, rot: q.rot * dir })));
    return [{ shape: "poly", points: hind, fill: "wg1", stroke: "wg0", keys: kk }, { shape: "poly", points: fore, fill: "wg1", stroke: "wg0", keys: kk }, { shape: "poly", points: fore.map(([x, y]) => [x * .72, y * .72 - 1]), fill: "wg2", keys: kk },
      ...veins.map((v) => ({ shape: "poly", open: true, points: v, stroke: "vn", keys: kk })),
      ...[[5.5, "wg0", 0], [4.2, "em", 0], [2.4, "ey", 0], [1, "ec", 1]].map(([r, fill, o]) => ({ shape: "poly", points: ell(dir * 23 - o, -12 - o, r, r, 10), fill, keys: kk }))]; };
  const body = [{ shape: "poly", points: ell(0, 2, 3.4, 12, 12), fill: "wg1", stroke: "wg0" }, { shape: "circle", r: 3.4, x: 0, y: -11, fill: "wg1", stroke: "wg0" },
    { shape: "circle", r: 1, x: -1.4, y: -12, fill: "ey" }, { shape: "circle", r: 1, x: 1.4, y: -12, fill: "ey" },
    ...[-6, -2, 2, 6].map((y) => ({ shape: "poly", open: true, points: [[-3, y], [3, y]], stroke: "wg3" })),
    { shape: "poly", open: true, points: [[-1, -14], [-5, -22], [-7, -26]], stroke: "wg3" }, { shape: "poly", open: true, points: [[1, -14], [5, -22], [7, -26]], stroke: "wg3" },
    { shape: "circle", r: 1.6, x: -7, y: -26, fill: "em" }, { shape: "circle", r: 1.6, x: 7, y: -26, fill: "em" }];
  const pod = calm ? [] : [-1, 1].map((d) => ({ shape: "poly", points: [[0, -16], [d * 6, -8], [d * 6, 8], [0, 16]], x: ax, y: ay + 10, fill: "as3", stroke: "as1", keys: [{ t: 0, rot: 0, alpha: 1 }, { t: 2.4, rot: 0 }, { t: 3, rot: d * .9, x: ax + d * 4 }, { t: 4, alpha: 1 }, { t: 4.6, alpha: 0, y: ay + 60 }] }));
  return {
    id: "mothAsh", w, h, period: 8, still: .3, seed: 9501, palette: MOTH_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [100, "sk1"], [180, "sk2"], [230, "sk3"], [256, "sk4"]] },
      { kind: "disc", x: 132, y: 64, r: 16, ramp: ["mn0", "mn1"], texture: .15, light: [-.5, -.6] },
      { kind: "glow", x: 132, y: 64, r: 90, squash: 1, tint: "mn0", amounts: [.08, .16, .24], into: ["sk0", "sk1", "sk2", "sk3", "mn0"], only: ["sky"], falloff: 1.4 },
      { id: "far", kind: "mass", points: [[-8, 252], [50, 244], [110, 250], [w + 8, 240], [w + 8, h], [-8, h]], ramp: ["as0", "as1", "as2"], value: .4, texture: .15, lit: .2, jag: 1.5, seed: 51 },
      { id: "tree", kind: "mass", shapes: [band([[40, 270], [44, 200], [54, 150], [60, 120]], 12, 5), band([[52, 160], [76, 148], [96, 152]], 5, 2), band([[56, 130], [40, 110], [30, 104]], 4, 2), band([[48, 190], [24, 180], [14, 170]], 4, 2)], ramp: ["tr", "as0", "as1"], value: .3, texture: .3, lit: .3, light: [.6, -.6], jag: .8, seed: 52 },
      { id: "ground", kind: "mass", points: [[-8, 262], [70, 256], [130, 262], [w + 8, 258], [w + 8, h + 8], [-8, h + 8]], ramp: ["as0", "as1", "as2", "as3"], value: .35, texture: .3, texScale: [7, 2], lit: .3, jag: 1, seed: 53 },
      { id: "silk", ...plane("silk", [60, 140, 40, 40], [{ shape: "poly", open: true, points: [[ax, 151], [ax, ay - 4]], stroke: "wg3" }]) },
      { id: "pod", ...plane("pod", [50, 140, 60, 140], pod) },
      { id: "moth", kind: "vector", area: [0, 20, w, 240], view: { x: ax, y: ay + 12, scale: 1.5, squash: 1, up: 0 }, keys: fly, shapes: calm ? [...W(-1), ...W(1), ...body] : [...W(-1), ...W(1), ...body.map((q) => ({ ...q, keys: showAt(2.6) }))] },
      { kind: "glow", follow: undefined, x: 132, y: 64, r: 260, squash: 1, tint: "mn0", amounts: [.2, .4], into: ["wg0", "wg1", "wg2", "wg3", "mn0"], only: ["moth"], edgeOnly: true, rim: 1.2, falloff: .5 },
      { kind: "particles", area: [40, 120, 80, 140], count: calm ? 6 : 26, drift: [4, 60], wobble: 4, bob: 2, ramp: ["as3", "vn", "em"], cycles: 1, spread: 2, seed: 54 },
    ],
  };
}
function mothSequence(calm) {
  const ash = mothScene(calm);
  return seqOf("ashenMoth", "The Ashen Moth", { ash }, [{ scene: "ash", duration: 8800, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 3000 : 4800, captions: [nameCaption("The Ashen Moth", [5800, 8800], 296)] }]);
}

// ------------------------------------------------------------------ the wild Triceratops (capture): found footage from a trail camera in a
// fern valley at dusk, grainy and green in its night light. A herd walks past; one comes up to the lens, snorts against it, the picture
// jolts, and it wanders off. The camera's stamp in the corner.
const CAM_PALETTE = { ink: "#020402", g0: "#061008", g1: "#0c1c10", g2: "#16301a", g3: "#245028", g4: "#3a7a3a", g5: "#64aa5a", g6: "#a8e090", tx: "#c8f4b0",
  // the Triceratops in its own colours (TRI_ART), lit by the camera's flash: the creature stays the creature, only the night is green
  tr0: "#4a3410", tr1: "#8a6418", tr2: "#d39f1c", tr3: "#f2cf35", be: "#fff0a0", hn: "#fff6dc", hn0: "#d8bf86", fr: "#e88a2c", fr1: "#f6b83e", ey: "#241808", ew: "#fffef4", bk: "#5a3d14" };
function camScene(calm) {
  const w = 180, h = 320, gy = 236;
  const walker = (x0, x1, t0, t1, sc, y) => ({ id: null, kind: "vector", area: [0, 120, w, 140], view: { x: x0, y, scale: sc, squash: 1, up: 0 }, keys: calm ? [{ t: 0, x: (x0 + x1) / 2 }] : [{ t: 0, x: x0 }, { t: t0, x: x0 }, { t: t1, x: x1 }], shapes: triShapes(2, [], calm ? [] : rock("rot", 0, .3, t0, t1, Math.round((t1 - t0) * 3), true)) });
  const near = calm ? [{ t: 0, x: -50, y: 340, scale: 3.6 }] : [{ t: 0, x: -300, y: 320, scale: 3 }, { t: 3.4, x: -300, y: 320 }, { t: 4.6, x: -70, y: 336, scale: 3.6 }, { t: 5.6, x: -50, y: 342, scale: 3.9 }, { t: 7.4, x: 300, y: 320, scale: 3.2 }];
  const sniff = calm ? [] : [{ t: 0, rot: 0 }, { t: 4.6, rot: 0 }, { t: 4.9, rot: .2 }, { t: 5.2, rot: -.1 }, { t: 5.5, rot: .25 }, { t: 6, rot: 0 }];
  return {
    id: "camFern", w, h, period: 4, still: .3, seed: 9601, palette: CAM_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "g0"], [120, "g1"], [200, "g2"]] },
      { id: "far", kind: "mass", points: [[-8, 210], [40, 180], [80, 196], [120, 170], [w + 8, 190], [w + 8, h], [-8, h]], ramp: ["g1", "g2"], value: .4, texture: .3, lit: .2, jag: 3, seed: 61 },
      { id: "ground", kind: "mass", points: [[-8, gy - 6], [w + 8, gy - 10], [w + 8, h + 8], [-8, h + 8]], ramp: ["g1", "g2", "g3"], value: .4, texture: .35, texScale: [5, 2], lit: .2, jag: 1, seed: 62 },
      { ...walker(-60, 240, .3, 6.5, 1.0, gy), id: "far1" }, { ...walker(-100, 220, 1.2, 7.8, 1.15, gy + 8), id: "far2" },
      { id: "ferns", kind: "grass", line: [[-4, gy + 30], [w + 4, gy + 30]], depth: 50, count: 260, h: [6, 22], ramp: ["g2", "g3", "g4"], near: ["g1", "g2", "g3"], bias: 1.2, wind: { k: 2, wave: 60, amp: calm ? 0 : 2 }, seed: 63 },
      { id: "near", kind: "vector", area: [0, 0, w, h], view: { x: -300, y: 320, scale: 3, squash: 1, up: 0 }, keys: near, shapes: triShapes(2, sniff, calm ? [] : rock("rot", 0, .25, 3.4, 7.2, 10, false)) },
      { kind: "particles", area: [0, 0, w, h], count: calm ? 0 : 60, drift: [0, 0], wobble: 1, ramp: ["g3", "g5"], cycles: 6, spread: 4, seed: 64 },
      { id: "vignette", kind: "mass", shapes: [[[-8, -8], [w + 8, -8], [w + 8, h + 8], [-8, h + 8], [-8, 40], [10, 14], [40, -2]].slice(0, 0), [[-8, -8], [60, -8], [-8, 70]], [[w + 8, -8], [w - 60, -8], [w + 8, 70]], [[-8, h + 8], [60, h + 8], [-8, h - 70]], [[w + 8, h + 8], [w - 60, h + 8], [w + 8, h - 70]]], ramp: ["ink", "g0"], value: .2, texture: 0, lit: 0, jag: 3, seed: 65 },
    ],
  };
}
function camSequence(calm) {
  const fern = camScene(calm), stamp = { text: "CAM 03   18:47", at: [0, 7000], x: 52, y: 12, style: "stamp" };
  const seq = seqOf("triceratops", "The Triceratops", { fern }, [
    { scene: "fern", duration: 7600, transition: { kind: "fade", duration: 600 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 2, shakeAt: [5400, 5900] }, key: calm ? 3000 : 5000, captions: [stamp, nameCaption("The Triceratops", [5000, 7600], 292)] },
  ], { color: "tx", shadow: "ink" });
  seq.captionStyles.stamp = { color: "tx", shadow: "ink", band: 0, track: 1 };
  return seq;
}

// ------------------------------------------------------------------ the beasts that are not mounts: each plays on its fifth felling.
// The Joka: a storm coast at night under a hidden moon. The sea heaves; the Joka rises out of it, water pouring off its shoulders, the
// white bone tines down its back catching the moonlight, and it roars at the shore. Its look (kaiju.ts): an upright reptile titan on
// two column legs, short clawed arms, a long dragging tail, near-black hide with a moss-green sheen, a staggered double row of white
// bone tines raked back down the spine.
const JOKA_PALETTE = {
  ink: "#020304", sk0: "#05080c", sk1: "#0a1018", sk2: "#121c26", sk3: "#1e2c36", cl0: "#0a0e14", cl1: "#141c24", cl2: "#24303a", cl3: "#5a6a74", mn: "#c8d4dc",
  se0: "#04080c", se1: "#0a1420", se2: "#14243a", se3: "#2a4258", se4: "#7a96a8", fm: "#c8dce4",
  jk0: "#050806", jk1: "#14301e", jk2: "#23472e", jk3: "#36463a", jr: "#d8541e", jr0: "#7a2410", tn: "#ece8dc", tn0: "#9a9688", ey: "#e2a632", rk: "#0a0c0e", tx: "#eef4f8",
};
function jokaShapes(calm) {
  const S = (pts, fill, stroke = "jk0") => ({ shape: "poly", points: pts, fill, stroke });
  const roar = calm ? [{ t: 0, rot: -.35 }] : [{ t: 0, rot: 0 }, { t: 4.4, rot: 0 }, { t: 5, rot: -.45 }, { t: 7.8, rot: -.4 }];
  const jaw = calm ? [{ t: 0, rot: .5 }] : [{ t: 0, rot: .05 }, { t: 4.6, rot: .05 }, { t: 5.1, rot: .6 }, { t: 7.8, rot: .55 }];
  const hx = 18, hy = -112;
  const H = (q) => ({ ...q, x: hx, y: hy, keys: roar });
  const tines = [];
  for (let i = 0; i < 9; i++) { const k = i / 8, x = 2 - k * 30 - k * k * 30, y = -104 + k * 60 + k * k * 30, l = 12 * (1 - k * .7), side = i % 2 ? 1 : -1;
    tines.push(S([[x - 3, y + 2], [x - 4 - l * .6 + side, y - l], [x + 2, y - 1]], side > 0 ? "tn" : "tn0", "jk0")); }
  return [
    S(band([[-14, -40], [-40, -24], [-64, -12], [-90, -4]], 22, 4), "jk1"),
    S(band([[-6, -44], [-8, -20], [-6, 0]], 18, 16), "jk1"), S([[-16, 0], [4, 0], [4, -4], [-16, -4]], "jk1"),
    ...vol([[-22, -48], [-18, -84], [-6, -104], [12, -110], [24, -100], [24, -70], [18, -44], [-6, -36]], "jk1", "jk2", { toward: [2, -3], k: .74, stroke: "jk0" }),
    ...tines,
    S([[-14, -100], [-20, -140], [-8, -104]], "jk0", "jk0"),
    S([[12, -96], [22, -86], [22, -66], [16, -50], [8, -56], [10, -80]], "jr", "jk0"), ...[-86, -76, -66].map((y) => ({ shape: "poly", open: true, points: [[12, y], [21, y + 2]], stroke: "jr0" })),
    S(band([[10, -48], [12, -24], [10, 0]], 20, 17), "jk2"), S([[0, 0], [22, 0], [22, -4], [0, -4]], "jk2"),
    S(band([[18, -86], [30, -78], [34, -70]], 7, 5), "jk2"), ...[0, 1, 2].map((i) => S([[32 + i * 2, -70], [34 + i * 2, -65], [36 + i * 2, -70]], "tn0", null)),
    { shape: "poly", points: [[0, 0], [16, 2], [26, 6], [16, 9], [2, 6]], x: hx + 2, y: hy + 6, fill: "jk1", stroke: "jk0", keys: jaw },
    H({ shape: "poly", points: [[-6, 4], [-4, -6], [8, -10], [24, -6], [30, 0], [20, 4], [6, 8]], fill: "jk2", stroke: "jk0" }),
    H({ shape: "poly", points: [[10, -6], [14, -7], [13, -4]], fill: "ey" }),
    H({ shape: "poly", points: [[-4, -6], [-10, -16], [0, -10]], fill: "tn", stroke: "jk0" }),
  ];
}
function jokaScene(calm) {
  const w = 180, h = 320, sea = 230;
  const rise = calm ? [{ t: 0, x: 92, y: sea + 70, scale: 1.25 }] : [{ t: 0, x: 92, y: sea + 200, scale: 1.25 }, { t: 1.6, x: 92, y: sea + 190 }, { t: 4.2, x: 92, y: sea + 70 }, { t: 8, x: 90, y: sea + 66 }];
  return {
    id: "jokaCoast", w, h, period: 8, still: .3, seed: 9701, palette: JOKA_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [160, "sk2"], [220, "sk3"]] },
      { kind: "glow", x: 120, y: 90, r: 120, squash: 1, tint: "cl3", amounts: [.12, .24, .36], into: ["sk1", "sk2", "sk3", "cl1", "cl2", "cl3"], only: ["sky", "clouds"], falloff: 1.4 },
      { id: "clouds", kind: "clouds", area: [0, 30, w, 120], scale: [56, 16], threshold: .45, ramp: ["cl0", "cl1", "cl2"], rim: "cl3", light: [.4, 1], lit: .7, speed: calm ? 0 : 1, tile: w * 2, seed: 71 },
      { id: "joka", kind: "vector", area: [0, 40, w, h - 40], view: { x: 92, y: sea + 200, scale: 1.25, squash: 1, up: 0 }, keys: rise, shapes: jokaShapes(calm) },
      { kind: "glow", x: 120, y: 90, r: 220, squash: 1, tint: "mn", amounts: [.3, .55], into: ["jk0", "jk1", "jk2", "jk3", "tn", "tn0", "mn"], only: ["joka"], edgeOnly: true, rim: 1.5, falloff: .6 },
      { id: "sea", kind: "sea", area: [0, sea, w, h - sea], ramp: ["se0", "se1", "se2", "se3"], cycles: calm ? 0 : 2, streak: [20, 5], value: [.4, .3], chop: .7, glint: { x: 120, w0: 2, w1: 20, ramp: ["se4", "fm"] } },
      { kind: "particles", area: [50, 140, 80, 90], count: calm ? 0 : 30, drift: [0, 70], wobble: 3, ramp: ["se3", "se4", "fm"], cycles: 2, spread: 2, seed: 74 },
      { id: "rocks", kind: "mass", shapes: [[[-8, h + 8], [-8, 280], [20, 268], [48, 290], [70, h + 8]], [[w + 8, h + 8], [w + 8, 286], [150, 296], [130, h + 8]]], ramp: ["ink", "rk"], value: .3, texture: .2, lit: .2, jag: 2, seed: 72 },
      { kind: "surf", line: [[0, sea + 2], [w, sea + 2]], ramp: ["se3", "se4", "fm"], amp: 3, cycles: calm ? 0 : 2 },
      { kind: "rain", area: [0, 0, w, h], count: calm ? 30 : 90, slope: .2, len: [4, 8], ramp: ["se2", "se3"], cycles: 10, spread: 3, seed: 73 },
    ],
  };
}
function jokaSequence(calm) {
  const coast = jokaScene(calm);
  return seqOf("kaiju", "The Joka", { coast }, [{ scene: "coast", duration: 8400, transition: { kind: "fade", duration: 1000 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 1, shakeAt: [4900, 5800] }, key: calm ? 2000 : 5600, captions: [nameCaption("The Joka", [5600, 8400], 292)] }]);
}

// The Wild Stegosaurus: a river at blue dawn in mist. The blue stegosaurus wades across, its plates a jagged silhouette against the pale
// water, its spiked tail swinging, and it climbs out up the far bank. Its look (monster-pack.ts wildStego): a blue hide, paler plates.
const STEGO_PALETTE = {
  ink: "#03060c", sk0: "#0c1a30", sk1: "#1a3050", sk2: "#3a5a7a", sk3: "#7a9ab4", sk4: "#c4d4e0", mi: "#a8bccc",
  wa0: "#0a1828", wa1: "#1a3450", wa2: "#3a6080", wa3: "#a0c0d4", bk0: "#060c10", bk1: "#0e1820", bk2: "#18283a",
  sg0: "#0a1a3a", sg1: "#163a7a", sg2: "#2f6fd6", sg3: "#6f9fe6", pl: "#a9dcff", tx: "#eef6ff",
};
function stegoShapes(calm) {
  const S = (pts, fill, stroke = "sg0", kk = []) => ({ shape: "poly", points: pts, fill, stroke, keys: kk });
  const tail = calm ? [{ t: 0, rot: .1 }] : rock("rot", 0, .25, 0, 9, 9, false);
  const step = calm ? [] : rock("rot", 0, .25, 0, 9, 18, false);
  const plates = [[-22, -30, 8], [-12, -36, 12], [-2, -38, 14], [8, -36, 12], [17, -31, 9], [24, -26, 6]].map(([x, y, l], i) => S([[x - l * .4, y + 4], [x + (i % 2 ? 1 : -1), y - l], [x + l * .4, y + 4]], i % 2 ? "pl" : "sg3", "sg0"));
  return [
    ...[-14, 12].map((x, i) => ({ shape: "poly", points: band([[0, 0], [0, 10], [1, 16]], 7, 6), x, y: -16, fill: "sg1", stroke: "sg0", keys: step.map((q) => ({ t: q.t, rot: q.rot * (i ? 1 : -1) })) })),
    { shape: "poly", points: band([[0, 0], [-14, 4], [-28, 2]], 10, 3), x: -24, y: -22, fill: "sg1", stroke: "sg0", keys: tail },
    ...[[-26, 0], [-30, 1]].map(([x, y]) => ({ shape: "poly", points: [[x - 1, y], [x - 4, y - 8], [x + 1, y - 1]], x: -24, y: -22, fill: "pl", stroke: "sg0", keys: tail })),
    ...plates,
    ...vol([[-28, -22], [-20, -32], [0, -36], [18, -30], [28, -22], [30, -16], [10, -12], [-20, -12]], "sg1", "sg2", { toward: [-1, -2], k: .76, stroke: "sg0" }),
    S(band([[26, -20], [36, -18], [42, -16]], 6, 4), "sg2"), S([[40, -20], [48, -18], [48, -14], [40, -13]], "sg2"),
    ...[-10, 16].map((x, i) => ({ shape: "poly", points: band([[0, 0], [0, 10], [1, 16]], 7, 6), x, y: -16, fill: "sg2", stroke: "sg0", keys: step.map((q) => ({ t: q.t, rot: q.rot * (i ? -1 : 1) })) })),
  ];
}
function stegoScene(calm) {
  const w = 180, h = 320, wl = 236;
  const wade = calm ? [{ t: 0, x: 92, y: wl + 10, scale: 1.8 }] : [{ t: 0, x: -50, y: wl + 12, scale: 1.8 }, { t: 6, x: 120, y: wl + 10 }, { t: 8.6, x: 176, y: wl - 18, scale: 1.6 }];
  return {
    id: "stegoRiver", w, h, period: 8, still: .3, seed: 9801, palette: STEGO_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [90, "sk1"], [160, "sk2"], [210, "sk3"], [230, "sk4"]] },
      { id: "far", kind: "mass", points: [[-8, 222], [40, 206], [90, 216], [140, 200], [w + 8, 212], [w + 8, 240], [-8, 240]], ramp: ["bk1", "bk2", "sk2"], value: .5, texture: .2, lit: .3, jag: 3, fade: [200, 236, -.3], seed: 81 },
      { kind: "mist", area: [-20, 206, w + 40, 34], count: 12, puffs: 5, r: [14, 26], drift: [12, -1], tint: "mi", amounts: [.2, .4, .6], into: ["bk1", "bk2", "sk2", "sk3", "sk4", "mi"], alpha: .8, seed: 82 },
      { id: "bank", kind: "mass", points: [[150, wl + 2], [166, wl - 20], [w + 8, wl - 26], [w + 8, wl + 4]], ramp: ["bk0", "bk1"], value: .4, texture: .2, lit: .2, jag: 1.5, seed: 83 },
      { id: "stego", kind: "vector", area: [0, 140, w, h - 140], view: { x: -50, y: wl + 10, scale: 1.7, squash: 1, up: 0 }, keys: wade, shapes: stegoShapes(calm) },
      { kind: "glow", x: 60, y: 220, r: 200, squash: 1, tint: "sk4", amounts: [.25, .5], into: ["sg0", "sg1", "sg2", "sg3", "pl", "sk4"], only: ["stego"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { id: "water", kind: "sea", area: [0, wl, w, h - wl], ramp: ["wa0", "wa1", "wa2", "wa3"], cycles: calm ? 0 : 2, streak: [24, 6], value: [.7, .35], chop: .5, glint: { x: 60, w0: 3, w1: 26, ramp: ["wa3", "sk4"] } },
      { kind: "surf", line: [[0, wl], [w, wl]], ramp: ["wa2", "wa3"], amp: 2, cycles: calm ? 0 : 2 },
    ],
  };
}
function stegoSequence(calm) {
  const river = stegoScene(calm);
  return seqOf("wildStego", "The Wild Stegosaurus", { river }, [{ scene: "river", duration: 8600, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 2000 : 4600, captions: [nameCaption("The Wild Stegosaurus", [5600, 8600], 292)] }]);
}

// The Spinosaurus: a storm-dark river at dusk. A sail cuts the water toward a shoal; the Hunter of Hunters lunges up out of the river
// with a fish in its jaws, tosses it down its throat, and sinks back until only the sail shows. Its look (monster-pack.ts spinoRex): an
// orange hide over a darker back, a tall sail, long narrow jaws.
const SPINO_PALETTE = {
  ink: "#060304", sk0: "#10080c", sk1: "#2a1216", sk2: "#4a1e1a", sk3: "#7a3420", sk4: "#b05a2a", cl0: "#1a0c0e", cl1: "#2e1616", cl2: "#4a2420", cl3: "#8a4a2a",
  wa0: "#0a0606", wa1: "#1a0e0c", wa2: "#3a1e16", wa3: "#8a5a3a", fm: "#d8a878",
  sp0: "#2a0e06", sp1: "#a8481e", sp2: "#c4561a", sp3: "#f2a35e", sp4: "#f6c48e", fs: "#c8d0d8", tt: "#fff4e4", tx: "#ffeedc",
};
function spinoShapes(calm) {
  const S = (pts, fill, stroke = "sp0") => ({ shape: "poly", points: pts, fill, stroke });
  const lunge = calm ? [] : [{ t: 0, rot: 0 }, { t: 3.6, rot: 0 }, { t: 4.1, rot: -.5 }, { t: 4.8, rot: -.6 }, { t: 5.3, rot: -.8 }, { t: 6.2, rot: 0 }];
  const fish = { shape: "poly", points: [[0, 0], [8, -3], [12, 0], [8, 3], [0, 0], [-4, -3], [-4, 3]], x: 44, y: -38, fill: "fs", stroke: "sp0", keys: keys(lunge.length ? showBetween(4.1, 5.3) : [{ t: 0, alpha: 0 }]) };
  return [
    ...vol([[-30, -16], [-24, -26], [0, -30], [24, -28], [32, -20], [26, -12], [-20, -10]], "sp1", "sp2", { toward: [0, -2], k: .74, stroke: "sp0" }),
    S([[-22, -26], [-20, -44], [-16, -40], [-12, -58], [-8, -52], [-4, -66], [0, -58], [4, -64], [8, -54], [12, -58], [15, -46], [18, -48], [22, -28]], "sp1"),
    S([[-18, -28], [-14, -42], [-8, -50], [0, -56], [8, -50], [14, -42], [18, -30]], "sp2", null),
    ...[-12, -4, 4, 12].map((x) => ({ shape: "poly", open: true, points: [[x, -27], [x + 1, -56 + Math.abs(x) * .6]], stroke: "sp0" })),
    { shape: "poly", points: band([[0, 0], [10, -6], [20, -8]], 11, 8), x: 24, y: -26, fill: "sp1", stroke: "sp0", keys: lunge },
    { shape: "poly", points: [[16, -12], [40, -10], [46, -7], [40, -5], [18, -4]], x: 24, y: -26, fill: "sp2", stroke: "sp0", keys: lunge },
    { shape: "poly", points: [[18, -3], [40, -4], [42, -1], [20, 1]], x: 24, y: -26, fill: "sp1", stroke: "sp0", keys: lunge },
    ...[22, 27, 32, 37].map((x) => ({ shape: "poly", points: [[x, -5], [x + 1, -2], [x + 2, -5]], x: 24, y: -26, fill: "tt", keys: lunge })),
    { shape: "circle", r: 1, x: 44, y: -36, fill: "ink", keys: lunge.map((q) => ({ t: q.t })) },
    fish,
  ];
}
function spinoScene(calm) {
  const w = 180, h = 320, wl = 234;
  const move = calm ? [{ t: 0, x: 76, y: wl + 2, scale: 1.8 }] : [{ t: 0, x: 210, y: wl + 30, scale: 1.4 }, { t: 3.4, x: 90, y: wl + 24, scale: 1.7 }, { t: 4.2, x: 76, y: wl + 2, scale: 1.8 }, { t: 5.6, x: 72, y: wl + 2 }, { t: 7, x: 60, y: wl + 26 }];
  return {
    id: "spinoRiver", w, h, period: 8, still: .3, seed: 9901, palette: SPINO_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [150, "sk2"], [200, "sk3"], [226, "sk4"]] },
      { id: "clouds", kind: "clouds", area: [0, 20, w, 150], scale: [50, 18], threshold: .45, ramp: ["cl0", "cl1", "cl2"], rim: "cl3", light: [0, 1], lit: .7, speed: calm ? 0 : 2, tile: w * 2, seed: 91 },
      { id: "far", kind: "mass", points: [[-8, 224], [50, 210], [100, 220], [150, 206], [w + 8, 218], [w + 8, 240], [-8, 240]], ramp: ["ink", "wa1"], value: .4, texture: .2, lit: .2, jag: 3, seed: 92 },
      { id: "spino", kind: "vector", area: [0, 60, w, h - 60], view: { x: 210, y: wl + 30, scale: 1.4, squash: 1, up: 0 }, keys: move, shapes: spinoShapes(calm) },
      { kind: "glow", x: 120, y: 226, r: 200, squash: 1, tint: "sk4", amounts: [.25, .5], into: ["sp0", "sp1", "sp2", "sp3", "sk4"], only: ["spino"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { id: "water", kind: "sea", area: [0, wl, w, h - wl], ramp: ["wa0", "wa1", "wa2", "wa3"], cycles: calm ? 0 : 3, streak: [16, 5], value: [.5, .3], chop: .8, glint: { x: 120, w0: 2, w1: 18, ramp: ["wa3", "fm"] } },
      { kind: "surf", line: [[0, wl], [w, wl]], ramp: ["wa2", "wa3", "fm"], amp: 2, cycles: calm ? 0 : 3 },
      { kind: "rain", area: [0, 0, w, h], count: calm ? 20 : 70, slope: .3, len: [4, 8], ramp: ["cl2", "cl3"], cycles: 10, spread: 3, seed: 93 },
      { kind: "particles", area: [50, wl - 30, 60, 30], count: calm ? 0 : 18, drift: [0, -30], wobble: 6, ramp: ["wa3", "fm"], cycles: 2, spread: 2, seed: 94 },
    ],
  };
}
function spinoSequence(calm) {
  const river = spinoScene(calm);
  return seqOf("spinoRex", "The Spinosaurus", { river }, [{ scene: "river", duration: 8000, transition: { kind: "fade", duration: 900 }, camera: "still", key: calm ? 2000 : 4600, captions: [nameCaption("The Spinosaurus", [5200, 8000], 292)] }]);
}

// The Earth Apatosaurus: a plain at dawn, a puddle in the foreground. Ripples ring the puddle with each distant footfall; a long neck rises
// over the trees, the great head strips a treetop, and the sun comes up behind it. Its look (monster-pack.ts earthApato): a moss-green
// hide, a root-brown underside, saplings growing on its back.
const APATO_PALETTE = {
  ink: "#050605", sk0: "#1e2a40", sk1: "#3a4a62", sk2: "#7a7a7e", sk3: "#c8a080", sk4: "#f4cc8a", su: "#fff0c8",
  tr0: "#060806", tr1: "#0e140c", tr2: "#18220e", gd0: "#0a0c08", gd1: "#161a10", gd2: "#262c18", pu0: "#2a3448", pu1: "#5a6a80", pu2: "#a0b0c0",
  ap0: "#0e1a0a", ap1: "#2f5a22", ap2: "#4f8f3a", ap3: "#7aa85a", rt: "#7a5634", sl: "#c8ff6a", tx: "#fff4e4",
};
function apatoShapes(calm) {
  const neck = calm ? [{ t: 0, rot: -.1 }] : [{ t: 0, rot: .35 }, { t: 2.4, rot: .35 }, { t: 4.2, rot: -.15 }, { t: 5, rot: -.08 }, { t: 5.6, rot: -.16 }, { t: 6.2, rot: -.06 }, { t: 9, rot: -.1 }];
  const N = (q) => ({ ...q, x: 30, y: -40, keys: neck });
  return [
    ...vol([[-40, -20], [-30, -38], [0, -46], [26, -40], [36, -24], [24, -14], [-30, -12]], "ap1", "ap2", { toward: [1, -3], k: .74, stroke: "ap0" }),
    { shape: "poly", points: band([[-40, -24], [-62, -16], [-84, -10]], 12, 2), fill: "ap1", stroke: "ap0" },
    ...[-26, -16, 14, 24].map((x, i) => ({ shape: "poly", points: band([[x, -16], [x + (i % 2 ? 1 : -1), 0]], 9, 8), fill: i < 2 ? "ap1" : "ap2", stroke: "ap0" })),
    ...[[-14, -44], [-4, -46], [8, -44]].map(([x, y]) => ({ shape: "poly", points: [[x - 2, y], [x, y - 8], [x + 2, y]], fill: "sl", stroke: "ap0" })),
    N({ shape: "poly", points: band([[0, 0], [10, -24], [8, -50], [12, -72], [18, -86]], 16, 7), fill: "ap2", stroke: "ap0" }),
    N({ shape: "poly", points: [[12, -86], [20, -92], [30, -90], [32, -84], [20, -82]], fill: "ap2", stroke: "ap0" }),
    N({ shape: "circle", r: .9, x: 22, y: -88, fill: "ink" }),
  ];
}
function apatoScene(calm) {
  const w = 180, h = 320, gy = 232;
  const steps = [1.2, 2.6, 4.0, 5.4, 6.8];
  const rings = calm ? [] : steps.flatMap((t, i) => [0, 1].map((j) => ({ shape: "circle", x: 96 + (i % 2 ? 8 : -6), y: 292, r: 0, stroke: j ? "pu1" : "pu2", keys: [{ t: 0, alpha: 0 }, { t: t + j * .15 - .01, alpha: 0, r: 0 }, { t: t + j * .15, alpha: 1, r: 1 }, { t: t + j * .15 + 1, alpha: 0, r: 18 + j * 8 }] })));
  const canopy = [ell(20, 214, 30, 14, 12), ell(60, 206, 28, 16, 12), ell(130, 210, 34, 14, 12), ell(168, 214, 24, 12, 12), band([[60, 240], [60, 210]], 5, 4), band([[130, 240], [130, 210]], 5, 4)];
  return {
    id: "apatoDawn", w, h, period: 8, still: .3, seed: 10001, palette: APATO_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [150, "sk2"], [200, "sk3"], [226, "sk4"]] },
      { kind: "disc", x: 104, y: 222, r: 18, ramp: ["sk4", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 104, y: 222, r: 140, squash: 1.2, tint: "su", amounts: [.1, .2, .3], into: ["sk1", "sk2", "sk3", "sk4", "su"], only: ["sky"], falloff: 1.4 },
      { id: "apato", kind: "vector", area: [0, 40, w, 200], view: { x: 70, y: gy, scale: 1.15, squash: 1, up: 0 }, shapes: apatoShapes(calm) },
      { kind: "glow", x: 104, y: 222, r: 200, squash: 1, tint: "sk4", amounts: [.3, .6], into: ["ap0", "ap1", "ap2", "ap3", "sk4"], only: ["apato"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { id: "canopy", kind: "mass", shapes: canopy, ramp: ["tr0", "tr1", "tr2"], value: .3, texture: .3, lit: .3, light: [0, -1], jag: 2.5, seed: 101 },
      { id: "plain", kind: "mass", points: [[-8, 236], [w + 8, 232], [w + 8, h + 8], [-8, h + 8]], ramp: ["gd0", "gd1", "gd2"], value: .4, texture: .3, texScale: [8, 2], lit: .2, jag: .6, seed: 102 },
      { id: "puddle", kind: "mass", points: ell(96, 292, 46, 10, 20), ramp: ["pu0", "pu1", "pu2"], value: .45, texture: .2, lit: .5, light: [0, -1], jag: 1, seed: 103 },
      { id: "rings", ...plane("rings", [40, 270, 110, 50], rings) },
    ],
  };
}
function apatoSequence(calm) {
  const dawn = apatoScene(calm);
  return seqOf("earthApato", "The Earth Apatosaurus", { dawn }, [{ scene: "dawn", duration: 8600, transition: { kind: "fade", duration: 1000 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 1, shakeAt: [1200, 1400] }, key: calm ? 3000 : 5200, captions: [nameCaption("The Earth Apatosaurus", [5600, 8600], 300)] }]);
}

// The Pachydomus: two of them on a ridge at sunset, heads down. They charge; the domes meet with a crack that shakes the frame and
// throws up dust; one reels away, the other stands with its domed head high. Its look (pachy-render.ts): green over the top, grey
// beneath, a yellow dome ringed with grey knobs, a black stripe down the back.
const PACHY_PALETTE = {
  ink: "#070406", sk0: "#24142c", sk1: "#4a1e36", sk2: "#8a2e3a", sk3: "#d0583a", sk4: "#ffa84a", su: "#fff0b8",
  rd0: "#0a0608", rd1: "#160c10", pc0: "#0e140c", pc1: "#2a3a22", pc2: "#4a6a3a", gy: "#7a7a72", dm: "#e8c43a", kn: "#9a9a92", st: "#0a0a0a", ds: "#c88a5a", tx: "#fff0e4",
};
function pachyShapes(dir, calm, charge) {
  const S = (pts, fill, stroke = "pc0") => ({ shape: "poly", points: pts.map(([x, y]) => [x * dir, y]), fill, stroke });
  return [
    S(band([[-10, -18], [-24, -14], [-36, -10]], 9, 2), "pc1"),
    ...[-6, 6].map((x) => S(band([[x, -12], [x + 2, 0]], 6, 5), "pc1")),
    S([[-14, -14], [-8, -24], [6, -26], [14, -20], [14, -12], [-10, -10]], "pc2"),
    S([[-12, -22], [8, -26], [6, -24], [-10, -20]], "st", null),
    S([[12, -20], [18, -26], [28, -24], [32, -16], [24, -12]], "gy"),
    S(ell(22, -24, 6, 5, 12), "dm"),
    ...[[16, -24], [18, -28], [22, -30], [26, -28], [28, -24]].map(([x, y]) => S([[x - 1, y], [x, y - 2], [x + 1, y]], "kn", null)),
  ];
}
function pachyScene(calm) {
  const w = 180, h = 320, gy = 214;
  const A = calm ? [{ t: 0, x: 70, y: gy, scale: 1.9 }] : [{ t: 0, x: 40, y: gy, scale: 1.9 }, { t: 2.6, x: 40, y: gy }, { t: 3.2, x: 66, y: gy }, { t: 3.4, x: 64, y: gy }, { t: 4.6, x: 62, y: gy }];
  const B = calm ? [{ t: 0, x: 156, y: gy + 2, scale: 1.9 }] : [{ t: 0, x: 146, y: gy, scale: 1.9 }, { t: 2.6, x: 146, y: gy }, { t: 3.2, x: 120, y: gy }, { t: 3.4, x: 128, y: gy - 4 }, { t: 4.4, x: 170, y: gy + 6 }, { t: 6, x: 220, y: gy + 10 }];
  const dust = calm ? [] : [{ shape: "circle", x: 94, y: gy - 50, r: 0, dots: 18, stroke: "ds", keys: [{ t: 0, alpha: 0 }, { t: 3.19, alpha: 0, r: 0 }, { t: 3.2, alpha: 1, r: 2 }, { t: 3.8, alpha: 0, r: 26 }] }];
  return {
    id: "pachyRidge", w, h, period: 8, still: .3, seed: 10101, palette: PACHY_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [70, "sk1"], [130, "sk2"], [180, "sk3"], [208, "sk4"]] },
      { kind: "disc", x: 96, y: 206, r: 24, ramp: ["sk4", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 96, y: 206, r: 150, squash: 1.1, tint: "su", amounts: [.12, .24, .36], into: ["sk1", "sk2", "sk3", "sk4", "su"], only: ["sky"], falloff: 1.4 },
      { id: "ridge", kind: "mass", points: [[-8, gy + 4], [40, gy], [96, gy - 2], [150, gy + 2], [w + 8, gy + 8], [w + 8, h + 8], [-8, h + 8]], ramp: ["rd0", "rd1"], rim: "sk3", value: .3, texture: .1, lit: .3, light: [0, -1], jag: 1, seed: 111 },
      { id: "pA", kind: "vector", area: [0, 120, w, 100], view: { x: 40, y: gy, scale: 1.9, squash: 1, up: 0 }, keys: A, shapes: pachyShapes(1, calm) },
      { id: "pB", kind: "vector", area: [0, 120, w, 100], view: { x: 146, y: gy, scale: 1.9, squash: 1, up: 0 }, keys: B, shapes: pachyShapes(-1, calm) },
      { kind: "glow", x: 96, y: 206, r: 160, squash: 1, tint: "sk4", amounts: [.3, .6], into: ["pc0", "pc1", "pc2", "gy", "dm", "kn", "sk4"], only: ["pA", "pB"], edgeOnly: true, rim: 1.5, falloff: .6 },
      { id: "dust", ...plane("dust", [40, 120, 110, 100], dust) },
    ],
  };
}
function pachySequence(calm) {
  const ridge = pachyScene(calm);
  return seqOf("pachy", "The Pachydomus", { ridge }, [{ scene: "ridge", duration: 7600, transition: { kind: "fade", duration: 900 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 2, shakeAt: [3200, 3700] }, key: calm ? 2000 : 5000, captions: [nameCaption("The Pachydomus", [4800, 7600], 292)] }]);
}

// The Ancient Ankylosaurus: a gorge at dusk. What looks like a boulder among boulders stirs: the armoured beast uncurls, swings its
// club tail through a rock that bursts apart, and stands. Its look (monster-pack.ts ankylo): khaki armour studded with pale bosses, a
// heavy club at the tail's end.
const ANKY_PALETTE = {
  ink: "#060504", sk0: "#1a1424", sk1: "#3a2434", sk2: "#6a3a3a", sk3: "#a8603e", sk4: "#e09a52",
  rk0: "#0e0b0a", rk1: "#1e1814", rk2: "#2e2620", rk3: "#463a30", ak0: "#22180e", ak1: "#5a4a32", ak2: "#8a7a5c", ak3: "#c9b98e", bs: "#e8e4da", tx: "#fff0e0",
};
function ankyShapes(calm) {
  const S = (pts, fill, stroke = "ak0", kk = []) => ({ shape: "poly", points: pts, fill, stroke, keys: kk });
  const out = calm ? [] : showAt(2.2);
  const swing = calm ? [{ t: 0, rot: -.2 }] : [{ t: 0, rot: .4 }, { t: 3.4, rot: .4 }, { t: 3.9, rot: -.5 }, { t: 4.3, rot: -.35 }, { t: 5.5, rot: -.1 }];
  const bosses = [[-18, -26], [-8, -30], [4, -30], [14, -26], [-24, -18], [-12, -22], [2, -24], [16, -20], [22, -14]].map(([x, y]) => S(ell(x, y, 2.4, 2, 8), "bs", "ak1"));
  return [
    ...[-18, 14].map((x) => S(band([[x, -10], [x + 1, 0]], 8, 7), "ak1", "ak0", out)),
    { shape: "poly", points: band([[0, 0], [-14, 2], [-28, 0]], 9, 4), x: -24, y: -14, fill: "ak1", stroke: "ak0", keys: keys(out, swing) },
    { shape: "poly", points: ell(-32, 0, 7, 5, 10), x: -24, y: -14, fill: "ak2", stroke: "ak0", keys: keys(out, swing) },
    ...vol([[-30, -12], [-24, -26], [-8, -34], [10, -32], [24, -22], [30, -12], [20, -6], [-20, -6]], "ak1", "ak2", { toward: [-1, -3], k: .76, stroke: "ak0" }),
    ...bosses,
    S([[26, -16], [36, -18], [42, -12], [36, -8], [28, -9]], "ak2", "ak0", out), S(ell(34, -14, .9, .9, 6), "ink", null, out),
    ...[-14, 18].map((x) => S(band([[x, -10], [x - 1, 0]], 8, 7), "ak2", "ak0", out)),
  ];
}
function ankyScene(calm) {
  const w = 180, h = 320, gy = 262;
  const rise = calm ? [{ t: 0, x: 86, y: gy, scale: 1.9 }] : [{ t: 0, x: 86, y: gy + 6, scale: 1.9 }, { t: 2, x: 86, y: gy + 6 }, { t: 2.6, x: 86, y: gy }];
  const shards = calm ? [] : Array.from({ length: 9 }, (_, i) => { const a = -2.6 + i * .3, v = 40 + (i * 17) % 30; return { shape: "poly", points: [[-3, -2], [3, -3], [2, 3], [-3, 2]], x: 26, y: gy - 10, fill: i % 2 ? "rk3" : "rk2", stroke: "rk0",
    keys: [{ t: 0, x: 26, y: gy - 10, rot: 0 }, { t: 3.9, x: 26, y: gy - 10, rot: 0 }, { t: 4.6, x: 26 + Math.cos(a) * v, y: gy - 10 + Math.sin(a) * v * .8, rot: i }, { t: 5.2, x: 26 + Math.cos(a) * v * 1.3, y: gy + 4, rot: i * 2 }] }; });
  const boulder = calm ? [] : [{ shape: "poly", points: ell(26, gy - 12, 14, 12, 10), fill: "rk2", stroke: "rk0", keys: [{ t: 0, alpha: 1 }, { t: 3.89, alpha: 1 }, { t: 3.9, alpha: 0 }] }];
  return {
    id: "ankyGorge", w, h, period: 8, still: .3, seed: 10201, palette: ANKY_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [140, "sk2"], [190, "sk3"], [214, "sk4"]] },
      { id: "walls", kind: "mass", shapes: [[[-8, -8], [40, -8], [56, 120], [44, 220], [-8, 240]], [[w + 8, -8], [140, -8], [126, 100], [138, 210], [w + 8, 236]]], ramp: ["rk0", "rk1", "rk2"], rim: "sk3", value: .35, texture: .35, texScale: [3, 12], lit: .4, light: [.2, -1], strata: 1, jag: 3, seed: 121 },
      { id: "floor", kind: "mass", points: [[-8, gy - 6], [60, gy - 10], [120, gy - 6], [w + 8, gy - 10], [w + 8, h + 8], [-8, h + 8]], ramp: ["rk0", "rk1", "rk2", "rk3"], value: .35, texture: .35, texScale: [5, 2], lit: .3, jag: 1, seed: 122 },
      { id: "rocks", kind: "mass", shapes: [ell(150, gy - 8, 16, 12, 10), ell(166, gy - 4, 10, 8, 9), ell(10, gy - 4, 12, 9, 9)], ramp: ["rk1", "rk2", "rk3"], value: .4, texture: .3, lit: .4, light: [.3, -1], jag: 2, seed: 123 },
      { id: "anky", kind: "vector", area: [0, 140, w, 140], view: { x: 86, y: gy + 6, scale: 1.9, squash: 1, up: 0 }, keys: rise, shapes: ankyShapes(calm) },
      { id: "fx", ...plane("fx", [0, 160, w, 120], [...boulder, ...shards]) },
      { kind: "glow", x: 96, y: 200, r: 200, squash: 1, tint: "sk4", amounts: [.25, .5], into: ["ak0", "ak1", "ak2", "ak3", "bs", "sk4"], only: ["anky"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { kind: "particles", area: [0, gy - 20, w, 20], count: calm ? 0 : 14, drift: [20, -8], wobble: 3, ramp: ["rk3", "sk3"], cycles: 2, spread: 2, seed: 124 },
    ],
  };
}
function ankySequence(calm) {
  const gorge = ankyScene(calm);
  return seqOf("ankylo", "The Ancient Ankylosaurus", { gorge }, [{ scene: "gorge", duration: 7800, transition: { kind: "fade", duration: 900 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 2, shakeAt: [3900, 4300] }, key: calm ? 2000 : 5200, captions: [nameCaption("The Ancient Ankylosaurus", [5000, 7800], 300)] }]);
}

// The Machine Queen: a hall of machines in red light. Her thralls creep in from the dark and bow; she stands tall and still among them,
// porcelain plates over crimson sinew, and her ceremonial crest unfolds, plate by plate, over the eyeless face. Her look (machine-queen.ts):
// porcelain-white armour over exposed crimson sinew, a ribbed spine, long clawed hands, a bladed tail, a tall crest of plates and spines.
const QUEEN_PALETTE = {
  ink: "#040203", bg0: "#0a0406", bg1: "#160809", bg2: "#260c0e", bg3: "#3e1214", rd: "#b3121f", rd2: "#ff3a3a",
  mt0: "#08060a", mt1: "#141016", mt2: "#221c24", po0: "#5a5250", po1: "#a8a09a", po2: "#f1ece6", sn0: "#2a1416", sn1: "#5a0d14", sn2: "#b3121f", th: "#0e0a0c", te: "#ff5a3a", tx: "#fff0ec",
};
function queenShapes(calm) {
  const S = (pts, fill, stroke = "mt0", kk = []) => ({ shape: "poly", points: pts, fill, stroke, keys: kk });
  const crest = (i, a) => ({ shape: "poly", points: [[-2, 0], [0, -18 - (i % 2) * 6], [2, 0]], x: 0, y: -118, fill: "po2", stroke: "po0", rot: 0, keys: calm ? [{ t: 0, rot: a }] : [{ t: 0, rot: 0 }, { t: 3 + Math.abs(a) * 1.2, rot: 0 }, { t: 4 + Math.abs(a) * 1.2, rot: a }] });
  return [
    S(band([[-6, -50], [-18, -36], [-26, -16], [-20, 0]], 6, 2), "sn1"), S([[-22, 0], [-14, 0], [-20, -6]], "po1"),
    S(band([[-4, -50], [-6, -24], [-8, 0]], 7, 5), "sn1"), S(band([[4, -50], [6, -24], [8, 0]], 7, 5), "sn1"),
    S([[-8, -26], [-2, -28], [-2, -40], [-8, -38]], "po1"), S([[2, -28], [8, -26], [8, -38], [2, -40]], "po1"),
    S([[-10, -52], [-12, -78], [-8, -96], [8, -96], [12, -78], [10, -52]], "sn1"),
    ...[0, 1, 2, 3, 4].map((i) => S([[-9, -56 - i * 8], [9, -56 - i * 8], [8, -61 - i * 8], [-8, -61 - i * 8]], "po2", "po0")),
    S(band([[-10, -92], [-20, -70], [-22, -46], [-26, -30]], 4, 3), "sn2"), S(band([[10, -92], [20, -70], [22, -46], [26, -30]], 4, 3), "sn2"),
    ...[-1, 1].flatMap((d) => [0, 1, 2].map((j) => S([[d * 26, -30], [d * (28 + j * 2), -22 + j], [d * (25 + j), -29]], "po2", "po0"))),
    S([[-7, -96], [7, -96], [6, -110], [0, -122], [-6, -110]], "po2", "po0"),
    ...[-.9, -.55, -.25, .25, .55, .9].map((a, i) => crest(i, a)),
  ];
}
function queenScene(calm) {
  const w = 180, h = 320, gy = 266;
  const thrall = (x0, x1, t0, i) => ({ shape: "poly", points: [[-8, 0], [-6, -6], [2, -8], [8, -4], [8, 0]], x: x0, y: gy, fill: "th", stroke: "mt0", keys: calm ? [{ t: 0, x: x1, scale: .9 }] : [{ t: 0, x: x0 }, { t: t0, x: x0 }, { t: t0 + 2, x: x1 }, { t: t0 + 2.4, scale: 1, y: gy }, { t: t0 + 2.8, scale: .8, y: gy + 1 }] });
  const eyes = (x0, x1, t0) => ({ shape: "circle", r: .9, x: x0 + 6, y: gy - 5, fill: "te", keys: calm ? [{ t: 0, x: x1 + 6 }] : [{ t: 0, x: x0 + 6 }, { t: t0, x: x0 + 6 }, { t: t0 + 2, x: x1 + 6 }] });
  const T = [[-20, 46, .4], [-40, 30, 1], [200, 134, .6], [220, 150, 1.4], [-60, 18, 1.8]];
  return {
    id: "queenHall", w, h, period: 8, still: .3, seed: 10301, palette: QUEEN_PALETTE,
    layers: [
      { id: "back", kind: "sky", stops: [[0, "ink"], [80, "bg0"], [160, "bg1"], [230, "bg2"], [266, "bg3"]] },
      { id: "arch", kind: "mass", shapes: [[[-8, -8], [w + 8, -8], [w + 8, 266], [150, 266], [150, 90], [130, 50], [90, 36], [50, 50], [30, 90], [30, 266], [-8, 266]]], ramp: ["mt0", "mt1", "mt2"], value: .35, texture: .25, texScale: [3, 9], lit: .3, light: [0, 1], jag: 1, seed: 131 },
      { id: "pipes", kind: "mass", shapes: [band([[14, 266], [14, 0]], 6), band([[24, 266], [22, 0]], 4), band([[166, 266], [166, 0]], 6), band([[156, 266], [158, 0]], 4)], ramp: ["mt0", "mt1", "mt2"], value: .4, texture: .1, lit: .5, light: [1, 0], jag: 0, seed: 132 },
      { kind: "glow", x: 90, y: 120, r: 120, squash: .8, tint: "rd", amounts: [.12, .24, .36], into: ["ink", "bg0", "bg1", "bg2", "bg3", "rd"], only: ["back"], falloff: 1.3, ...(calm ? {} : { pulse: .08, pulseK: 2 }) },
      { id: "floor", kind: "mass", points: [[-8, gy], [w + 8, gy], [w + 8, h + 8], [-8, h + 8]], ramp: ["mt0", "mt1", "mt2"], value: .4, texture: .2, texScale: [12, 2], lit: .3, jag: 0, fade: [gy, h, .2], seed: 133 },
      { id: "queen", kind: "vector", area: [20, 80, 140, 200], view: { x: 90, y: gy, scale: 1.45, squash: 1, up: 0 }, shapes: queenShapes(calm) },
      { kind: "glow", x: 90, y: 120, r: 200, squash: 1, tint: "rd2", amounts: [.3, .55], into: ["mt0", "po0", "po1", "po2", "sn1", "sn2", "rd", "rd2"], only: ["queen"], edgeOnly: true, rim: 1.5, falloff: .6 },
      { id: "thralls", ...plane("thralls", [0, 240, w, 40], [...T.map(([a, b, t], i) => thrall(a, b, t, i)), ...T.map(([a, b, t]) => eyes(a, b, t))]) },
      { kind: "particles", area: [30, 60, 120, 200], count: calm ? 0 : 16, drift: [0, -40], wobble: 3, ramp: ["bg3", "rd"], cycles: 1, spread: 2, seed: 134 },
    ],
  };
}
function queenSequence(calm) {
  const hall = queenScene(calm);
  return seqOf("machineQueen", "The Machine Queen", { hall }, [{ scene: "hall", duration: 8400, transition: { kind: "fade", duration: 1100 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0] }, key: calm ? 2000 : 6200, captions: [nameCaption("The Machine Queen", [5400, 8400], 296)] }]);
}

// The King Cobra: tall grass at dusk. Something moves under it; a broad hood rises out of the grass, sways, and strikes at the camera.
// Its look (king-cobra.ts): a very long grey snake with black spots and a broad hood.
const COBRA_PALETTE = {
  ink: "#040404", sk0: "#100a10", sk1: "#2a1418", sk2: "#6a2a20", sk3: "#b85a2a", sk4: "#f0a050", su: "#ffe0a0",
  gr0: "#0a0c08", gr1: "#161a10", gr2: "#262c18", gr3: "#3e4422", gr4: "#6a6a34", cb0: "#2a2a2a", cb1: "#6a6862", cb2: "#9a978e", cb3: "#c4c0b4", sp: "#141416", ey: "#7dd34a", tx: "#f4f0e4",
};
function cobraShapes(calm) {
  const S = (pts, fill, stroke = "ink") => ({ shape: "poly", points: pts, fill, stroke });
  const gape = calm ? [{ t: 0, rot: 0 }] : [{ t: 0, rot: 0 }, { t: 5.8, rot: 0 }, { t: 6.1, rot: .6 }];
  // in the game's colours (KING_COBRA art): ash-grey scales scattered with black blotches, a paler belly, a blunt pale head
  const blot = (x, y, r) => S(ell(x, y, r * 1.3, r, 8), "sp", null);
  return [
    S(band([[0, 0], [-6, -20], [2, -40], [0, -56]], 12, 9), "cb2", "cb0"),
    blot(-4, -14, 2.2), blot(1, -30, 2.4), blot(-2, -46, 2),
    S(ell(0, -74, 23, 17, 22).map(([x, y]) => [x * (1 - Math.max(0, y + 64) * .07), y]), "cb2", "cb0"),
    blot(-15, -78, 2.4), blot(15, -76, 2.2), blot(-11, -66, 1.8), blot(12, -88, 1.8), blot(-14, -88, 1.6), blot(16, -66, 1.6),
    S(ell(0, -73, 10, 13, 16).map(([x, y]) => [x * (1 - Math.max(0, y + 64) * .08), y]), "cb3", null),
    ...[-66, -72, -78, -84].map((y) => ({ shape: "poly", open: true, points: [[-6, y], [6, y]], stroke: "cb1" })),
    S(ell(0, -93, 7.5, 6.5, 14), "cb3", "cb0"), S(ell(0, -88, 5, 3, 10), "cb3", null), blot(4, -97, 1),
    { shape: "poly", points: [[-4, 0], [4, 0], [0, 2]], x: 0, y: -87, fill: "ink", keys: gape.map((q) => ({ t: q.t, scale: 1 + q.rot * 1.5 })) },
    S(ell(-3.6, -94, 1.3, .8, 8), "ey", null), S(ell(3.6, -94, 1.3, .8, 8), "ey", null),
  ];
}
function cobraScene(calm) {
  const w = 180, h = 320, gy = 290;
  const rise = calm ? [{ t: 0, x: 92, y: gy, scale: 2 }] : [{ t: 0, x: 92, y: gy + 180, scale: 1.8 }, { t: 2.2, x: 92, y: gy + 160 }, { t: 3.6, x: 92, y: gy, scale: 2 }, { t: 4.2, x: 86, y: gy }, { t: 4.8, x: 98, y: gy }, { t: 5.4, x: 90, y: gy }, { t: 5.9, x: 92, y: gy, scale: 2 }, { t: 6.3, x: 92, y: gy + 260, scale: 4.5 }];
  return {
    id: "cobraGrass", w, h, period: 8, still: .3, seed: 10401, palette: COBRA_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [100, "sk1"], [170, "sk2"], [220, "sk3"], [246, "sk4"]] },
      { kind: "disc", x: 96, y: 236, r: 22, ramp: ["sk4", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 96, y: 236, r: 150, squash: 1.1, tint: "su", amounts: [.12, .24, .36], into: ["sk1", "sk2", "sk3", "sk4", "su"], only: ["sky"], falloff: 1.4 },
      { id: "far", kind: "mass", points: [[-8, 240], [w + 8, 236], [w + 8, h], [-8, h]], ramp: ["gr0", "gr1"], value: .4, texture: .2, lit: .2, jag: 1, seed: 141 },
      { id: "grassB", kind: "grass", line: [[-4, 250], [w + 4, 248]], depth: 30, count: 380, h: [10, 34], ramp: ["gr1", "gr2", "gr3"], near: ["gr0", "gr1", "gr2"], bias: 1, wind: { k: 2, wave: 70, amp: calm ? 0 : 3 }, seed: 142 },
      { id: "cobra", kind: "vector", area: [0, 0, w, h], view: { x: 90, y: gy + 160, scale: 1.4, squash: 1, up: 0 }, keys: rise, shapes: cobraShapes(calm) },
      { kind: "glow", x: 96, y: 236, r: 200, squash: 1, tint: "su", amounts: [.35, .65], into: ["ink", "cb0", "cb1", "cb2", "sk4", "su"], only: ["cobra"], edgeOnly: true, rim: 1.6, falloff: .5 },
      { id: "grassF", kind: "grass", line: [[-4, h - 8], [w + 4, h - 10]], depth: 20, count: 300, h: [20, 60], ramp: ["gr0", "gr1", "gr2"], near: ["ink", "gr0", "gr1"], bias: 1, wind: { k: 2, wave: 60, amp: calm ? 0 : 4 }, lean: 2, seed: 143 },
    ],
  };
}
function cobraSequence(calm) {
  const grass = cobraScene(calm);
  if (calm) return seqOf("kingCobra", "The King Cobra", { grass }, [{ scene: "grass", duration: 6000, transition: { kind: "fade", duration: 900 }, camera: "still", key: 3000, captions: [nameCaption("The King Cobra", [2400, 6000], 160)] }]);
  const black = { id: "cobraBlack", w: 180, h: 320, period: 8, still: 0, seed: 10402, palette: COBRA_PALETTE, layers: [{ id: "sky", kind: "sky", stops: [[0, "ink"], [320, "ink"]] }] };
  return seqOf("kingCobra", "The King Cobra", { grass, black }, [
    { scene: "grass", duration: 6300, transition: { kind: "fade", duration: 900 }, camera: "still", key: 5000 },
    { scene: "black", duration: 2400, transition: "cut", camera: "still", key: 1200, captions: [nameCaption("The King Cobra", [400, 2400], 160)] },
  ], { end: { kind: "fade", duration: 600 } });
}

// The Sun Titan: a desert in the last of the night. A dawn seems to come up behind the dunes, but the light is a head: the Titan walks
// up over the crest, a golden lion whose head is a blinding solar orb, its mane a corona of flares, and the dunes light gold before it.
// Its look (sun-titan.ts): a proud golden lion with red accents, a solar orb for a head, its tail a burning tuft.
const SUN_PALETTE = {
  ink: "#040306", sk0: "#08061a", sk1: "#16102c", sk2: "#3a1e3a", sk3: "#7a3a3a", sk4: "#c8603a", st: "#a8a0c8",
  du0: "#0a0608", du1: "#1e100c", du2: "#4a2a16", du3: "#a86a2a", du4: "#e0a84a",
  ln0: "#3a1606", ln1: "#b0601e", ln2: "#e89a40", ln3: "#ffe08a", rd: "#c4261c", mn: "#e0581c", mn1: "#8a2a10", or0: "#ffd24a", or1: "#fff3b0", or2: "#ffffff", tx: "#fff8e4",
};
function sunShapes(calm) {
  const S = (pts, fill, stroke = "ln0") => ({ shape: "poly", points: pts, fill, stroke });
  const step = calm ? [] : rock("rot", 0, .3, 1.6, 6, 10, false);
  const flare = calm ? [] : rock("spin", 0, .04, 0, 9, 12, false);
  return [
    ...[-18, 14].map((x, i) => ({ shape: "poly", points: band([[0, 0], [2, 10], [0, 20]], 7, 5), x, y: -20, fill: "ln1", stroke: "ln0", keys: step.map((q) => ({ t: q.t, rot: q.rot * (i ? 1 : -1) })) })),
    S(band([[-26, -30], [-40, -40], [-46, -54]], 4, 2), "ln1"), S(ell(-46, -56, 4, 5, 8), "rd", "or0"),
    ...vol([[-28, -22], [-24, -34], [-4, -38], [16, -36], [26, -28], [22, -18], [-20, -18]], "ln1", "ln2", { toward: [1, -2], k: .74, stroke: "ln0" }),
    ...[-14, 18].map((x, i) => ({ shape: "poly", points: band([[0, 0], [2, 10], [0, 20]], 7, 5), x, y: -20, fill: "ln2", stroke: "ln0", keys: step.map((q) => ({ t: q.t, rot: q.rot * (i ? -1 : 1) })) })),
    { shape: "circle", x: 28, y: -46, r: 20, dots: 32, stroke: "or0", keys: flare },
    // the mane as the game draws it (SUN_TITAN art): a ragged ruff of flame-tongues, dark red outside to orange, round the blazing face
    ...[[24, 20, "mn1"], [20, 16, "mn"], [16, 11, "rd"]].flatMap(([R, r0, fill], j) => [S(Array.from({ length: 26 }, (_, i) => { const a = i * Math.PI * 2 / 26 + j * .12 - .4, rr = i % 2 ? r0 : R + (i % 4 === 1 ? 2 : 0) - (Math.cos(a) > .5 ? 6 : 0); return [+(28 + Math.cos(a) * rr).toFixed(2), +(-46 + Math.sin(a) * rr * .92).toFixed(2)]; }), fill, j ? null : "ln0")]),
    { shape: "circle", x: 28, y: -46, r: 13, fill: "or0" }, { shape: "ball", x: 28, y: -46, r: 11, ramp: ["or0", "or1", "or2"] },
  ];
}
function sunScene(calm) {
  const w = 180, h = 320, gy = 236;
  const walk = calm ? [{ t: 0, x: 74, y: gy, scale: 1.6 }] : [{ t: 0, x: 74, y: gy + 70, scale: 1.6 }, { t: 1.4, x: 74, y: gy + 50 }, { t: 4.2, x: 74, y: gy }, { t: 8.6, x: 96, y: gy + 2 }];
  const dawn = calm ? {} : { rise: [.6, 4.4] };
  return {
    id: "sunDunes", w, h, period: 8, still: .3, seed: 10501, palette: SUN_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [90, "sk1"], [160, "sk2"], [210, "sk3"], [236, "sk4"]] },
      { kind: "stars", area: [0, 0, w, 160], count: 90, ramp: ["sk2", "st"], twinkle: calm ? 0 : .4, dim: 2.4, seed: 151, ...(calm ? {} : { fall: [3, 6] }) },
      { kind: "glow", x: 120, y: 200, r: 170, squash: 1, tint: "or0", amounts: [.12, .24, .36, .48], into: ["sk1", "sk2", "sk3", "sk4", "or0", "or1"], only: ["sky"], falloff: 1.4, ...dawn },
      { id: "sun", kind: "vector", area: [0, 80, w, 200], view: { x: 74, y: gy + 70, scale: 1.6, squash: 1, up: 0 }, keys: walk, shapes: sunShapes(calm) },
      { id: "crest", kind: "mass", points: [[-8, gy + 2], [40, gy - 6], [90, gy - 2], [140, gy - 10], [w + 8, gy - 4], [w + 8, h + 8], [-8, h + 8]], ramp: ["du0", "du1", "du2"], rim: "du4", value: .3, texture: .1, texScale: [12, 3], lit: .4, light: [0, -1], jag: .4, seed: 152 },
      { kind: "glow", x: 120, y: gy - 30, r: 200, squash: 1.4, tint: "or0", amounts: [.12, .24, .36], into: ["du0", "du1", "du2", "du3", "du4"], only: ["crest"], falloff: 1.3, ...dawn },
      { id: "near", kind: "mass", points: [[-8, 290], [60, 278], [120, 288], [w + 8, 280], [w + 8, h + 8], [-8, h + 8]], ramp: ["ink", "du0", "du1"], rim: "du3", value: .3, texture: .1, lit: .4, jag: .4, seed: 153 },
      { kind: "particles", area: [40, 140, 100, 100], count: calm ? 0 : 20, drift: [10, -50], wobble: 3, ramp: ["or0", "or1"], cycles: 2, spread: 2, seed: 154 },
    ],
  };
}
function sunSequence(calm) {
  const dunes = sunScene(calm);
  return seqOf("sunTitan", "The Sun Titan", { dunes }, [{ scene: "dunes", duration: 8600, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 2000 : 6000, captions: [nameCaption("The Sun Titan", [5600, 8600], 300)] }]);
}

// The Mimic Eye: a jungle branch at dusk, empty. The air on the branch shimmers; colour ripples into the shape of a great chameleon, its
// two turret eyes swivelling on their own, until both turn and fix on you. Its look (mimic-eye-render.ts): a great chameleon, its skin's
// colours rippling along it, two turret eyes that look about on their own, a curled tail.
const MIMIC_PALETTE = {
  ink: "#030403", sk0: "#0a1410", sk1: "#142418", sk2: "#24381e", sk3: "#4a5a2a", sk4: "#8a8a3e",
  lf0: "#050a06", lf1: "#0a160c", lf2: "#122214", br0: "#0e0a06", br1: "#22180c", br2: "#3a2a16",
  mm0: "#0e2014", mm1: "#2a5a3a", mm2: "#4a8a4a", mm3: "#8ab45a", mm4: "#d0a040", mm5: "#a04a6a", ey: "#f0e8c0", pu: "#140a06", tx: "#f0f4e0",
};
function mimicShapes(calm) {
  const seen = calm ? [] : [{ t: 0, alpha: 0 }, { t: 1.6, alpha: 0 }, { t: 3.4, alpha: 1 }];
  const tint = (i) => ["mm1", "mm2", "mm3", "mm4", "mm5"][i % 5];
  const S = (pts, fill, stroke = "mm0") => ({ shape: "poly", points: pts, fill, stroke, keys: seen });
  const eye = (x, y, a0, a1) => [{ shape: "ball", x, y, r: 4.5, ramp: ["mm1", "mm2", "mm3"], keys: seen }, { shape: "circle", r: 1.4, x: x + Math.cos(a0) * 2.4, y: y + Math.sin(a0) * 2.4, fill: "pu", keys: calm ? [{ t: 0, x: x + Math.cos(a1) * 2.4, y: y + Math.sin(a1) * 2.4 }] : keys(seen, [{ t: 3.4, x: x + Math.cos(a0) * 2.4, y: y + Math.sin(a0) * 2.4 }, { t: 4.4, x: x + Math.cos(a0 + 2) * 2.4, y: y + Math.sin(a0 + 2) * 2.4 }, { t: 5.2, x: x + Math.cos(a0 - 1) * 2.4, y: y + Math.sin(a0 - 1) * 2.4 }, { t: 6.2, x: x + Math.cos(a1) * 2.4, y: y + Math.sin(a1) * 2.4 }]) }];
  const bands = [0, 1, 2, 3, 4].map((i) => S([[-20 + i * 9, -22], [-12 + i * 9, -26], [-10 + i * 9, -8], [-18 + i * 9, -6]], tint(i), null));
  return [
    S(band([[-22, -14], [-32, -12], [-38, -4], [-34, 2], [-28, 0], [-30, -6]], 6, 2), "mm2"),
    S([[-24, -10], [-20, -24], [-4, -30], [14, -28], [24, -20], [22, -8], [-18, -4]], "mm2"),
    ...bands,
    S([[-12, -30], [-4, -36], [6, -36], [14, -30]], "mm3"),
    S([[20, -24], [32, -28], [42, -20], [36, -12], [22, -12]], "mm2"), S([[24, -26], [28, -36], [32, -26]], "mm3"),
    ...[-14, 16].map((x) => S(band([[x, -6], [x - 2, 2], [x + 2, 4]], 4, 3), "mm1")),
    ...eye(30, -22, .4, 2.8),
  ];
}
function mimicScene(calm) {
  const w = 180, h = 320, by = 200;
  return {
    id: "mimicBranch", w, h, period: 8, still: .3, seed: 10601, palette: MIMIC_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [100, "sk1"], [170, "sk2"], [220, "sk3"], [250, "sk4"]] },
      { id: "back", kind: "mass", shapes: [ell(30, 80, 50, 40, 14), ell(150, 60, 50, 46, 14), ell(100, 140, 60, 30, 14), ell(20, 260, 50, 50, 14), ell(170, 270, 40, 50, 14)], ramp: ["lf0", "lf1", "lf2"], value: .35, texture: .4, texScale: [4, 4], lit: .3, light: [0, -1], jag: 4, seed: 161 },
      { id: "branch", kind: "mass", shapes: [band([[-8, by + 10], [60, by + 2], [120, by + 4], [w + 8, by - 6]], 10, 7), band([[120, by + 4], [150, by + 30], [160, by + 60]], 6, 3)], ramp: ["br0", "br1", "br2"], rim: "sk3", value: .4, texture: .4, texScale: [6, 2], lit: .4, light: [0, -1], jag: .8, seed: 162 },
      { id: "mimic", kind: "vector", area: [10, 120, 160, 100], view: { x: 86, y: by, scale: 1.9, squash: 1, up: 0 }, shapes: mimicShapes(calm) },
      { kind: "glow", x: 90, y: 150, r: 80, squash: 1.2, tint: "mm3", amounts: [.1, .2], into: ["br1", "br2", "lf1", "lf2", "mm2", "mm3"], only: ["branch", "back"], falloff: 1.4, ...(calm ? {} : { rise: [1.6, 3.4], pulse: .12, pulseK: 3 }) },
      { kind: "glow", x: 140, y: 240, r: 200, squash: 1, tint: "sk4", amounts: [.25, .5], into: ["mm0", "mm1", "mm2", "mm3", "sk4"], only: ["mimic"], edgeOnly: true, rim: 1.3, falloff: .6 },
      { id: "front", kind: "mass", shapes: [ell(-10, 30, 40, 50, 12), ell(190, 320, 50, 60, 12), ell(-6, 320, 40, 40, 12)], ramp: ["ink", "lf0"], value: .3, texture: .3, lit: .1, jag: 4, seed: 163 },
      { kind: "particles", area: [40, 140, 100, 60], count: calm ? 0 : 16, drift: [0, -10], wobble: 3, ramp: ["mm2", "mm3", "mm4"], cycles: 2, spread: 2, seed: 164 },
    ],
  };
}
function mimicSequence(calm) {
  const branch = mimicScene(calm);
  return seqOf("mimicEye", "The Mimic Eye", { branch }, [{ scene: "branch", duration: 8200, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 3000 : 6600, captions: [nameCaption("The Mimic Eye", [5200, 8200], 292)] }]);
}

// The Unfolder: the Lumen Wilds at night, crystal spires and glowing moss. A cube of pale stone with gold seams hovers and turns, light
// leaking along its seams; it falls open into a flat cross of six faces stamped on the ground in gold light, then folds shut and rises.
// Its look (unfolder.ts): a floating, rotating solid of pale stone with gold seams that unfolds its faces into flat nets.
const UNF_PALETTE = {
  ink: "#03030a", sk0: "#06061a", sk1: "#0e0c2a", sk2: "#1a1440", sk3: "#2a2060", st0: "#3a3870", st1: "#a0a0e0",
  mo0: "#06100e", mo1: "#0c2420", mo2: "#18403a", mo3: "#2a7a6a", cr0: "#2a3a6a", cr1: "#5a7ad0", cr2: "#a8c8ff",
  ps0: "#6a6458", ps1: "#a8a090", ps2: "#d8d0c0", ps3: "#f4eee0", gd: "#e8b84a", gd2: "#fff0a0", tx: "#f4f0ff",
};
function unfScene(calm) {
  const w = 180, h = 320;
  const closed = calm ? [{ t: 0, alpha: 0 }] : [{ t: 0, alpha: 1 }, { t: 3.6, alpha: 1 }, { t: 3.62, alpha: 0 }, { t: 6.2, alpha: 0 }, { t: 6.22, alpha: 1 }];
  const opened = calm ? [{ t: 0, alpha: 1 }] : [{ t: 0, alpha: 0 }, { t: 3.6, alpha: 0 }, { t: 3.62, alpha: 1 }, { t: 6.2, alpha: 1 }, { t: 6.22, alpha: 0 }];
  const turn = calm ? [] : [{ t: 0, rot: 0, z: 40 }, { t: 3, rot: 1.6, z: 34 }, { t: 3.6, rot: 1.9, z: 8 }, { t: 6.2, rot: 1.9, z: 8 }, { t: 7.2, rot: 2.4, z: 40 }, { t: 9, rot: 3, z: 42 }];
  const F = 18, cross = [[0, 0], [F, 0], [-F, 0], [0, F], [0, -F], [0, 2 * F]];
  // its faces as the game draws them (UNFOLDER art): pale stone slabs framed in gold, each cut with a square-in-a-diamond engraving
  const sq = (k) => [[-k, -k], [k, -k], [k, k], [-k, k]], dia = (k) => [[0, -k], [k, 0], [0, k], [-k, 0]];
  const faces = cross.flatMap(([x, y]) => [{ shape: "poly", points: sq(F / 2 - 1), x, y: y - F / 2, fill: "ps1", stroke: "gd", keys: opened },
    { shape: "poly", points: dia(F / 2 - 3), x, y: y - F / 2, stroke: "ps0", keys: opened }, { shape: "poly", points: sq(F / 4 - 1), x, y: y - F / 2, fill: "ps2", stroke: "ps0", keys: opened }]);
  return {
    id: "unfWilds", w, h, period: 8, still: .3, seed: 10701, palette: UNF_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [90, "sk1"], [170, "sk2"], [230, "sk3"]] },
      { kind: "stars", area: [0, 0, w, 200], count: 120, ramp: ["st0", "st1"], twinkle: calm ? 0 : .4, dim: 2.4, seed: 171 },
      { id: "spires", kind: "mass", shapes: [[[10, 240], [18, 150], [26, 240]], [[34, 240], [40, 190], [46, 240]], [[140, 240], [150, 140], [160, 240]], [[160, 240], [168, 180], [176, 240]], [[120, 240], [126, 200], [132, 240]]], ramp: ["cr0", "cr1", "cr2"], value: .4, texture: .2, lit: .6, light: [-.6, -.4], jag: 0, seed: 172 },
      { id: "ground", kind: "mass", points: [[-8, 236], [w + 8, 232], [w + 8, h + 8], [-8, h + 8]], ramp: ["mo0", "mo1", "mo2"], value: .4, texture: .4, texScale: [5, 2], lit: .2, jag: 1, seed: 173 },
      { kind: "glow", x: 90, y: 270, r: 90, squash: 2.4, tint: "gd", amounts: [.15, .3, .45], into: ["mo0", "mo1", "mo2", "mo3", "gd"], only: ["ground"], falloff: 1.3, ...(calm ? {} : { rise: [3.6, 3.9], fall: [6.1, 6.6] }) },
      { id: "cube", kind: "vector", area: [0, 60, w, 260], view: { x: 90, y: 262, scale: 1.6, squash: .42, up: 1 }, shapes: [
        { shape: "circle", r: 30, x: 0, y: 0, z: 0, stroke: "mo3", keys: calm ? [] : [{ t: 0, alpha: .4 }] },
        ...faces,
        { shape: "box", s: F, h: F, z: 40, rot: 0, ramp: ["ps0", "ps1", "ps2"], stroke: "gd", keys: keys(closed, turn) },
      ] },
      { kind: "glow", x: 90, y: 180, r: 60, squash: 1, tint: "gd2", amounts: [.15, .3], into: ["ps1", "ps2", "ps3", "gd", "gd2", "sk2", "sk3"], falloff: 1.4, ...(calm ? {} : { pulse: .15, pulseK: 3 }) },
      { kind: "particles", area: [40, 120, 100, 140], count: calm ? 0 : 16, drift: [0, -40], wobble: 3, ramp: ["mo3", "cr2", "gd"], cycles: 2, spread: 2, seed: 174 },
    ],
  };
}
function unfSequence(calm) {
  const wilds = unfScene(calm);
  return seqOf("unfolder", "The Unfolder", { wilds }, [{ scene: "wilds", duration: 8600, transition: { kind: "fade", duration: 1000 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 1, shakeAt: [3600, 4000] }, key: calm ? 2000 : 5000, captions: [nameCaption("The Unfolder", [5600, 8600], 296)] }]);
}

// The Wandering Belfry: an old castle in evening fog. A bell-tower stands among the ruins; it rises on four legs of stacked masonry and
// walks out of the walls, its great bell swinging, tolling for a congregation that never comes. Its look (belfry.ts): a square nave with
// two tiers of open windows and a door-mouth, a belfry cage with one bronze bell on a yoke, a spire, four legs of stacked masonry.
const BELFRY_PALETTE = {
  ink: "#050406", sk0: "#141020", sk1: "#2a1e30", sk2: "#4a3040", sk3: "#8a5048", sk4: "#c8844e", mi: "#8a7a80",
  rn0: "#08070a", rn1: "#141218", rn2: "#221e26", bf0: "#08070a", bf1: "#1a1820", bf2: "#262230", bf3: "#322c3c", bz0: "#5a3a12", bz1: "#a8702a", bz2: "#e8b45a", wn: "#ffc870", tx: "#fff0e4",
};
function belfryShapes(calm) {
  const S = (pts, fill, stroke = "bf0") => ({ shape: "poly", points: pts, fill, stroke });
  const step = calm ? [] : rock("rot", 0, .18, 2.6, 9, 12, false);
  const swing = calm ? [{ t: 0, rot: .3 }] : rock("rot", 0, .5, 1.4, 9, 10, false);
  const leg = (x, sw) => ({ shape: "poly", points: [[-5, 0], [5, 0], [4, 10], [5, 20], [3, 30], [-3, 30], [-5, 20], [-4, 10]], x, y: -30, fill: "bf2", stroke: "bf0", keys: step.map((q) => ({ t: q.t, rot: q.rot * sw })) });
  return [
    leg(-14, 1), leg(10, -1),
    S([[-20, -30], [20, -30], [20, -84], [-20, -84]], "bf2"),
    S([[-16, -30], [16, -30], [16, -84], [-16, -84]], "bf3", null),
    ...[[-12, -76], [4, -76], [-12, -58], [4, -58]].map(([x, y]) => S([[x, y], [x + 8, y], [x + 8, y + 10], [x + 4, y + 13], [x, y + 10]], "wn", "bf0")),
    S([[-6, -30], [6, -30], [6, -42], [0, -46], [-6, -42]], "ink"),
    S([[-18, -84], [18, -84], [16, -112], [-16, -112]], "bf1"), S([[-14, -86], [14, -86], [12, -110], [-12, -110]], "ink", null),
    { shape: "poly", points: [[-8, 0], [8, 0], [10, 12], [-10, 12]], x: 0, y: -108, fill: "bz1", stroke: "bz0", keys: swing },
    { shape: "poly", points: [[-4, 10], [4, 10], [0, 14]], x: 0, y: -108, fill: "bz2", keys: swing },
    S([[-18, -112], [18, -112], [0, -148]], "bf1"),
    leg(-10, -1), leg(14, 1),
  ];
}
function belfryScene(calm) {
  const w = 180, h = 320, gy = 262;
  const walk = calm ? [{ t: 0, x: 96, y: gy, scale: 1.5 }] : [{ t: 0, x: 96, y: gy + 30, scale: 1.5 }, { t: 1.6, x: 96, y: gy + 30 }, { t: 2.6, x: 96, y: gy }, { t: 9, x: 136, y: gy - 6, scale: 1.4 }];
  return {
    id: "belfryRuin", w, h, period: 8, still: .3, seed: 10801, palette: BELFRY_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [90, "sk1"], [160, "sk2"], [210, "sk3"], [236, "sk4"]] },
      { kind: "glow", x: 60, y: 226, r: 140, squash: 1.2, tint: "sk4", amounts: [.12, .24, .36], into: ["sk1", "sk2", "sk3", "sk4"], only: ["sky"], falloff: 1.4 },
      { id: "keep", kind: "mass", shapes: [[[-8, 240], [-8, 150], [10, 150], [10, 140], [18, 140], [18, 150], [30, 150], [30, 180], [50, 180], [50, 240]], [[150, 240], [150, 170], [160, 170], [160, 160], [168, 160], [168, 170], [w + 8, 170], [w + 8, 240]]], ramp: ["rn0", "rn1", "rn2"], value: .35, texture: .3, texScale: [3, 3], lit: .3, light: [-.6, -.4], jag: .8, seed: 181 },
      { kind: "mist", area: [-20, 210, w + 40, 50], count: 12, puffs: 5, r: [16, 28], drift: [10, -2], tint: "mi", amounts: [.2, .4, .6], into: ["rn1", "rn2", "sk2", "sk3", "bf1", "bf2", "mi"], alpha: .8, seed: 182 },
      { id: "belfry", kind: "vector", area: [0, 0, w, h], view: { x: 96, y: gy + 30, scale: 1.5, squash: 1, up: 0 }, keys: walk, shapes: belfryShapes(calm) },
      { kind: "glow", x: 60, y: 226, r: 220, squash: 1, tint: "sk4", amounts: [.25, .5], into: ["bf0", "bf1", "bf2", "bf3", "sk4"], only: ["belfry"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { id: "rubble", kind: "mass", points: [[-8, gy - 2], [40, gy - 8], [100, gy - 4], [w + 8, gy - 8], [w + 8, h + 8], [-8, h + 8]], ramp: ["rn0", "rn1", "rn2"], value: .35, texture: .35, texScale: [4, 2], lit: .2, jag: 1.5, seed: 183 },
      { kind: "mist", area: [-20, gy - 20, w + 40, 40], count: 8, puffs: 5, r: [14, 22], drift: [-8, -2], tint: "mi", amounts: [.15, .3, .45], into: ["rn0", "rn1", "rn2", "bf1", "bf2", "bf3", "mi"], alpha: .55, seed: 184 },
    ],
  };
}
function belfrySequence(calm) {
  const ruin = belfryScene(calm);
  return seqOf("belfry", "The Wandering Belfry", { ruin }, [{ scene: "ruin", duration: 8800, transition: { kind: "fade", duration: 1000 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 1, shakeAt: [2000, 2600] }, key: calm ? 2000 : 5600, captions: [nameCaption("The Wandering Belfry", [5800, 8800], 296)] }]);
}

// The Gnomon: a high plain in late light. A colossal leaning blade of black stone stands in a ring of hour stones; a small captive sun
// circles it, and its long shadow sweeps round over the stones like the hand of a clock. Its look (gnomon.ts): a leaning black
// obelisk-blade in a ring of dial-marks with twelve hour stones, a small captive sun circling it.
const GNOMON_PALETTE = {
  ink: "#040306", sk0: "#1a2030", sk1: "#3a4058", sk2: "#7a7080", sk3: "#c89a7a", sk4: "#f0c890",
  pl0: "#1a1814", pl1: "#3a3428", pl2: "#5a5038", pl3: "#8a7a54", dl: "#b8a878", hs0: "#3a3630", hs1: "#6a6458", hs2: "#9a9488", ob0: "#040406", ob1: "#0e0e14", ob2: "#2a2a36", su0: "#ffb84a", su1: "#ffe8a0", su2: "#ffffff", sh: "#0e0c0a", tx: "#fff4e4",
};
function gnomonScene(calm) {
  const w = 180, h = 320;
  const orbit = calm ? [{ t: 0, x: 40, y: -10, z: 70 }] : Array.from({ length: 19 }, (_, i) => { const t = i * .5, a = t * .7; return { t, x: +(Math.cos(a) * 46).toFixed(2), y: +(Math.sin(a) * 46).toFixed(2), z: 70 }; });
  const shadow = calm ? [{ t: 0, rot: Math.PI + .2 }] : orbit.map((q) => ({ t: q.t, rot: +(Math.atan2(q.y, q.x) + Math.PI).toFixed(3) }));
  const stones = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return { shape: "box", s: 6, h: 8, x: +(Math.cos(a) * 54).toFixed(2), y: +(Math.sin(a) * 54).toFixed(2), rot: a, ramp: ["hs0", "hs1", "hs2"], stroke: "pl0" }; });
  return {
    id: "gnomonPlain", w, h, period: 8, still: .3, seed: 10901, palette: GNOMON_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [150, "sk2"], [190, "sk3"], [210, "sk4"]] },
      { id: "plain", kind: "mass", points: [[-8, 206], [w + 8, 202], [w + 8, h + 8], [-8, h + 8]], ramp: ["pl0", "pl1", "pl2", "pl3"], value: .45, texture: .3, texScale: [10, 2], lit: .2, jag: .6, seed: 191 },
      { id: "dial", kind: "vector", area: [0, 60, w, 260], view: { x: 90, y: 262, scale: 1.4, squash: .38, up: 1 }, shapes: [
        { shape: "circle", r: 60, stroke: "dl" }, { shape: "circle", r: 48, dots: 48, stroke: "dl" },
        { shape: "poly", points: [[0, -5], [90, -2], [90, 2], [0, 5]], fill: "sh", rot: shadow[0].rot, keys: shadow },
        ...stones,
        { shape: "ball", r: 6, x: 40, y: -10, z: 70, ramp: ["su0", "su1", "su2"], keys: orbit },
      ] },
      { id: "obelisk", kind: "mass", points: [[78, 262], [100, 262], [98, 150], [92, 80], [84, 150]], ramp: ["ob0", "ob1", "ob2"], rim: "su0", value: .3, texture: .15, lit: .4, light: [.6, -.4], jag: 0, seed: 192 },
      { kind: "glow", x: 90, y: 170, r: 70, squash: 1, tint: "su1", amounts: [.12, .24], into: ["sk2", "sk3", "sk4", "su0", "su1"], only: ["sky"], falloff: 1.4, ...(calm ? {} : { pulse: .1, pulseK: 2 }) },
    ],
  };
}
function gnomonSequence(calm) {
  const plain = gnomonScene(calm);
  return seqOf("gnomon", "The Gnomon", { plain }, [{ scene: "plain", duration: 8600, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 2000 : 5400, captions: [nameCaption("The Gnomon", [5600, 8600], 300)] }]);
}

// The Lodestar Keel: dusk over a wide valley. An island turned upside down walks across it on six spindly strider legs, its citadel's
// towers and glass domes lit cyan on top, rows of amber windows in the rock beneath, root cables trailing; jetpack flyers loop round it.
// Its look (lodestar-keel.ts).
const KEEL2_PALETTE = {
  ink: "#040408", sk0: "#0c1024", sk1: "#1e2040", sk2: "#3e2e54", sk3: "#7a4a5e", sk4: "#c8785e",
  vl0: "#06060c", vl1: "#0e0e18", vl2: "#1a1a28", rk0: "#0a080c", rk1: "#1e1a20", rk2: "#36303a", br: "#b07a2a", cy0: "#2a8ac8", cy1: "#8ae8ff", am: "#ffb84a", lg: "#24304a", jt: "#f0c060", kw0: "#4a5260", kw1: "#a8b2bc", kw2: "#e4eaf0", tx: "#f0f4ff",
};
function keelShapes2(calm) {
  // as the game draws it (close-view-beast-keel.ts): a floating spinning-top fortress. A pale stone disc crowned with merlons, its deck
  // ringed in blue rune-circles round a white keep; a gold band at its waist; a bowl of dark stone tapering to the lodestone, a blue ring
  // with a bright core, and a spike below. Lights in the bowl's windows, and the lodestone's glow.
  const S = (pts, fill, stroke = "rk0") => ({ shape: "poly", points: pts, fill, stroke });
  const turn = calm ? [] : Array.from({ length: 19 }, (_, i) => ({ t: i * .5, spin: i * .12 }));
  return [
    S([[-44, -60], [44, -60], [40, -48], [24, -30], [10, -18], [-10, -18], [-24, -30], [-40, -48]], "rk1"),
    S([[-38, -58], [38, -58], [34, -48], [20, -32], [8, -22], [-8, -22], [-20, -32], [-34, -48]], "rk2", null),
    ...[[-26, -46], [-14, -42], [-2, -42], [10, -42], [22, -46], [-8, -32], [4, -32]].map(([x, y]) => S([[x - 1.5, y - 1], [x + 1.5, y - 1], [x + 1.5, y + 1], [x - 1.5, y + 1]], "am", null)),
    S(ell(0, -60, 48, 8, 24), "br", "rk0"), S(ell(0, -62, 46, 6, 24), "jt", null),
    S(ell(0, -68, 46, 12, 24), "kw1", "kw0"), S(ell(0, -71, 44, 10, 24), "kw2", null),
    ...Array.from({ length: 11 }, (_, i) => { const x = -40 + i * 8, y = -71 - Math.sqrt(Math.max(0, 1 - (x / 44) ** 2)) * 10; return S([[x - 2.5, y + 2], [x - 2.5, y - 4], [x + 2.5, y - 4], [x + 2.5, y + 2]], "kw1", "kw0"); }),
    ...[[32, 6.5], [20, 4]].map(([rx, ry]) => ({ shape: "poly", points: ell(0, -70, rx, ry, 20), stroke: "cy0" })),
    ...[0, 1, 2, 3].map((i) => ({ shape: "circle", r: 1, x: 0, y: -70, fill: "cy1", keys: calm ? [{ t: 0, x: +(Math.cos(i * 1.57) * 32).toFixed(2), y: +(-70 + Math.sin(i * 1.57) * 6.5).toFixed(2) }] : turn.map((q) => ({ t: q.t, x: +(Math.cos(i * 1.57 + q.spin * 6) * 32).toFixed(2), y: +(-70 + Math.sin(i * 1.57 + q.spin * 6) * 6.5).toFixed(2) })) })),
    S([[-6, -71], [-6, -82], [6, -82], [6, -71]], "kw2", "kw0"), S([[-6, -82], [6, -82], [4, -85], [-4, -85]], "kw1", null),
    S([[-12, -18], [12, -18], [6, -6], [-6, -6]], "rk1"),
    { shape: "circle", r: 14, x: 0, y: 4, fill: "lg", stroke: "cy0" }, { shape: "circle", r: 10, x: 0, y: 4, fill: "cy0" }, { shape: "ball", r: 6, x: 0, y: 4, ramp: ["cy0", "cy1", "tx"] },
    S([[-3, 17], [3, 17], [0, 34]], "rk2"),
  ];
}
function keel2Scene(calm) {
  const w = 180, h = 320, gy = 276;
  // it drifts across the valley at dusk, hanging over the ground on its lodestone, bobbing slowly
  const walk = calm ? [{ t: 0, x: 92, y: gy - 120 }] : Array.from({ length: 10 }, (_, i) => ({ t: i, x: 40 + i * 9, y: +(gy - 120 + Math.sin(i * 1.3) * 3).toFixed(2) }));
  const fliers = calm ? [] : [0, 1, 2].flatMap((i) => { const kk = Array.from({ length: 19 }, (_, j) => { const t = j * .5, a = t * (1.2 + i * .3) + i * 2; return { t, x: +(80 + t * 9 + Math.cos(a) * (50 + i * 10)).toFixed(1), y: +(140 + Math.sin(a) * (18 + i * 6) - i * 20).toFixed(1) }; });
    return [{ shape: "circle", r: 1.6, fill: "rk0", keys: kk }, { shape: "circle", r: 1, fill: "jt", keys: kk.map((q) => ({ ...q, y: q.y + 2 })) }]; });
  return {
    id: "keelValley", w, h, period: 8, still: .3, seed: 11001, palette: KEEL2_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [150, "sk2"], [210, "sk3"], [246, "sk4"]] },
      { kind: "glow", x: 140, y: 240, r: 140, squash: 1.2, tint: "sk4", amounts: [.1, .2, .3], into: ["sk1", "sk2", "sk3", "sk4"], only: ["sky"], falloff: 1.4 },
      { id: "far", kind: "mass", points: [[-8, 250], [40, 236], [90, 246], [140, 230], [w + 8, 244], [w + 8, h], [-8, h]], ramp: ["vl0", "vl1", "vl2"], value: .4, texture: .15, lit: .3, light: [.4, -1], jag: 2, seed: 201 },
      { id: "keel", kind: "vector", area: [0, 60, w, 240], view: { x: 40, y: gy - 120, scale: 1.15, squash: 1, up: 0 }, keys: walk, shapes: keelShapes2(calm) },
      { kind: "glow", x: 140, y: 240, r: 220, squash: 1, tint: "sk4", amounts: [.25, .5], into: ["kw1", "kw2", "rk1", "rk2", "br", "jt", "sk4"], only: ["keel"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { id: "fliers", ...plane("fliers", [0, 60, w, 160], fliers) },
      { id: "valley", kind: "mass", points: [[-8, gy], [60, gy - 4], [120, gy], [w + 8, gy - 4], [w + 8, h + 8], [-8, h + 8]], ramp: ["ink", "vl0", "vl1"], value: .35, texture: .2, lit: .2, jag: 1, seed: 202 },
    ],
  };
}
function keel2Sequence(calm) {
  const valley = keel2Scene(calm);
  return seqOf("lodestarKeel", "The Lodestar Keel", { valley }, [{ scene: "valley", duration: 8800, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 2000 : 5400, captions: [nameCaption("The Lodestar Keel", [5800, 8800], 300)] }]);
}

// The Errata: a dark library. Torn pages lift off the shelves and whirl, folding themselves into a face that looks at you; at its heart one
// page burns gilt at the edge, the true one; then the face breaks into a storm of pages. Its look (errata.ts): a storm of torn pages
// that folds itself into hands, blades, a face and walls, the one true page gilt at the edge somewhere inside.
const ERRATA_PALETTE = {
  ink: "#030304", bg0: "#08070a", bg1: "#100e12", bg2: "#1a161c", sh0: "#0c0a0c", sh1: "#1a1416", sh2: "#2a2024", bk: "#4a2a1a",
  pg0: "#5a5448", pg1: "#a8a090", pg2: "#e8e0cc", gd: "#e8b84a", gd2: "#fff0a0", cn: "#ffb05a", tx: "#f4eee0",
};
function errataScene(calm) {
  const w = 180, h = 320, cx = 90, cy = 150;
  // the face: where each page settles (an oval brow, two dark eyes left open, a mouth), then a storm outward
  const N = 40, slots = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, rr = i % 3 === 0 ? 30 : i % 3 === 1 ? 44 : 20; return [cx + Math.cos(a) * rr * .8, cy + Math.sin(a) * rr]; }).filter(([x, y]) => !((Math.abs(x - cx + 14) < 8 || Math.abs(x - cx - 14) < 8) && Math.abs(y - cy + 8) < 7));
  const pages = slots.map(([sx, sy], i) => { const a0 = i * 2.39, r0 = 110, kk = calm ? [{ t: 0, x: sx, y: sy, rot: i * .3 }] : [
    { t: 0, x: cx + Math.cos(a0) * r0, y: 260 + (i % 5) * 6, rot: 0 }, { t: .6 + (i % 7) * .1, x: cx + Math.cos(a0) * r0, y: 260 + (i % 5) * 6, rot: 0 },
    { t: 2.4, x: cx + Math.cos(a0 + 2) * 60, y: cy + Math.sin(a0 + 2) * 70, rot: 3 }, { t: 3.8, x: sx, y: sy, rot: i * .3 }, { t: 5.6, x: sx, y: sy, rot: i * .3 + .2 },
    { t: 6.6, x: cx + Math.cos(a0) * 160, y: cy + Math.sin(a0) * 200, rot: 8 }];
    return { shape: "poly", points: [[-4, -5], [4, -5], [4, 5], [-4, 5]], x: kk[0].x, y: kk[0].y, fill: i % 4 ? "pg1" : "pg2", stroke: "pg0", keys: kk }; });
  const truePage = { shape: "poly", points: [[-5, -7], [5, -7], [5, 7], [-5, 7]], x: cx, y: cy + 22, fill: "pg2", stroke: "gd", keys: calm ? [] : [{ t: 0, alpha: 0 }, { t: 3.6, alpha: 0 }, { t: 4.2, alpha: 1 }, { t: 6.6, alpha: 1 }] };
  return {
    id: "errataLibrary", w, h, period: 8, still: .3, seed: 11101, palette: ERRATA_PALETTE,
    layers: [
      { id: "back", kind: "sky", stops: [[0, "ink"], [100, "bg0"], [200, "bg1"], [280, "bg2"]] },
      { id: "shelves", kind: "mass", shapes: [[[-8, -8], [40, -8], [40, h + 8], [-8, h + 8]], [[140, -8], [w + 8, -8], [w + 8, h + 8], [140, h + 8]]], ramp: ["sh0", "sh1", "sh2"], value: .35, texture: .6, texScale: [2, 14], lit: .3, light: [0, -1], strata: 2, jag: 0, seed: 211 },
      { id: "floor", kind: "mass", points: [[40, 276], [140, 276], [w + 8, h + 8], [-8, h + 8]], ramp: ["sh0", "sh1"], value: .4, texture: .2, lit: .2, jag: 0, seed: 212 },
      { kind: "glow", x: 120, y: 60, r: 40, squash: 1, tint: "cn", amounts: [.12, .24], into: ["bg0", "bg1", "bg2", "sh1", "sh2", "cn"], falloff: 1.4, ...(calm ? {} : { flicker: .2, flickerK: [7, 13] }) },
      { id: "pages", ...plane("pages", [0, 0, w, h], [...pages, truePage]) },
      { kind: "glow", x: cx, y: cy + 22, r: 50, squash: 1, tint: "gd", amounts: [.15, .3, .45], into: ["pg0", "pg1", "pg2", "gd", "gd2", "bg1", "bg2"], falloff: 1.3, ...(calm ? {} : { rise: [3.8, 4.6] }) },
      { kind: "particles", area: [40, 80, 100, 180], count: calm ? 0 : 20, drift: [10, -30], wobble: 4, ramp: ["pg0", "pg1"], cycles: 2, spread: 2, seed: 213 },
    ],
  };
}
function errataSequence(calm) {
  const library = errataScene(calm);
  return seqOf("errata", "The Errata", { library }, [{ scene: "library", duration: 8400, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 2000 : 4800, captions: [nameCaption("The Errata", [5600, 8400], 296)] }]);
}

// The Stormwheel: the high peaks at night. A great ring of black cloud turns slowly over the summits, rain falling from it; in its calm
// eye, under a clear patch of stars, the Hailheart floats: a faceted core of blue ice with six hailstones circling it. Its look
// (stormwheel.ts): a slowly turning ring of black cloud round a calm eye, the Hailheart floating in the eye with six orbiting hailstones.
const STORM_PALETTE = {
  ink: "#020306", sk0: "#04060e", sk1: "#0a0e1c", sk2: "#121a2e", st: "#8a98c0",
  cl0: "#0e1018", cl1: "#1e2230", cl2: "#363e52", cl3: "#5e6a82", pk0: "#0e121c", pk1: "#2a3448", pk2: "#6a7a94", pk3: "#c8d4e4",
  ic0: "#2a5a8a", ic1: "#5aa0d8", ic2: "#a8dcff", ic3: "#f0fbff", ra: "#3a4a64", tx: "#eef6ff",
};
function stormScene(calm) {
  const w = 180, h = 320;
  const spin = calm ? [] : [{ t: 0, spin: 0 }, { t: 9, spin: .25 }];
  const puffs = Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2, r = 64 + (i % 3) * 6 - (i % 2) * 8; return { shape: "ball", r: 9 + (i % 4) * 2.5, x: +(Math.cos(a) * r).toFixed(2), y: +(Math.sin(a) * r).toFixed(2), z: 20, ramp: ["cl0", "cl1", "cl2", "cl3"],
    keys: calm ? [] : Array.from({ length: 10 }, (_, j) => { const t = j, b = a + t * .07; return { t, x: +(Math.cos(b) * r).toFixed(2), y: +(Math.sin(b) * r).toFixed(2) }; }) }; });
  const orbit = (i) => calm ? [{ t: 0, x: Math.cos(i) * 22, y: Math.sin(i) * 22 }] : Array.from({ length: 19 }, (_, j) => { const t = j * .5, a = i + t * 1.2; return { t, x: +(Math.cos(a) * 22).toFixed(2), y: +(Math.sin(a) * 22).toFixed(2) }; });
  return {
    id: "stormPeaks", w, h, period: 8, still: .3, seed: 11201, palette: STORM_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [120, "sk1"], [220, "sk2"]] },
      { kind: "stars", area: [50, 60, 80, 90], count: 40, ramp: ["sk2", "st"], twinkle: calm ? 0 : .4, dim: 2, seed: 221 },
      { id: "peaks", kind: "mass", points: [[-8, 260], [24, 200], [50, 230], [84, 170], [120, 226], [150, 190], [w + 8, 230], [w + 8, h + 8], [-8, h + 8]], ramp: ["pk0", "pk1", "pk2", "pk3"], rim: "pk2", value: .2, texture: .12, texScale: [6, 10], lit: .4, light: [-.4, -1], jag: 2.5, fade: [180, 300, .2], seed: 222 },
      { kind: "rain", area: [0, 100, 60, 220], count: calm ? 20 : 60, slope: .2, len: [5, 9], ramp: ["ra", "pk2"], cycles: 10, spread: 3, seed: 223 },
      { kind: "rain", area: [120, 100, 60, 220], count: calm ? 20 : 60, slope: .2, len: [5, 9], ramp: ["ra", "pk2"], cycles: 10, spread: 3, seed: 224 },
      { id: "wheel", kind: "vector", area: [0, 0, w, 260], view: { x: 90, y: 150, scale: 1.1, squash: .75, up: 1 }, shapes: [
        ...puffs,
        // the heart as the game draws it (STORMWHEEL art): a glowing frost orb with a six-armed star of ice in it, in a ring of storm cloud
        ...puffs.filter((_, i) => i % 2).map((q) => ({ shape: "ball", r: 2.2, x: q.x, y: q.y, z: q.z + q.r * .7, ramp: ["ic1", "ic2", "ic3"], keys: q.keys })),
        { shape: "ball", r: 12, x: 0, y: 0, z: 18, ramp: ["ic0", "ic1", "ic2"] },
        ...[0, 1, 2, 3, 4, 5].map((i) => ({ shape: "poly", open: true, points: [[0, 0], [+(Math.cos(i * 1.047) * 9).toFixed(2), +(Math.sin(i * 1.047) * 9).toFixed(2)]], z: 30, stroke: "ic3", keys: calm ? [] : [{ t: 0, rot: 0 }, { t: 9, rot: 1.5 }] })),
        { shape: "ball", r: 3, x: 0, y: 0, z: 31, ramp: ["ic2", "ic3", "tx"] },
        ...[0, 1, 2, 3, 4, 5].map((i) => ({ shape: "ball", r: 2.4, z: 16, ramp: ["ic0", "ic2", "ic3"], x: Math.cos(i) * 22, y: Math.sin(i) * 22, keys: orbit(i) })),
      ] },
      { kind: "glow", x: 90, y: 124, r: 56, squash: 1, tint: "ic2", amounts: [.12, .24, .36], into: ["sk1", "sk2", "cl2", "cl3", "ic1", "ic2"], falloff: 1.3, ...(calm ? {} : { pulse: .12, pulseK: 2 }) },
    ],
  };
}
function stormSequence(calm) {
  const peaks = stormScene(calm);
  return seqOf("stormwheel", "The Stormwheel", { peaks }, [{ scene: "peaks", duration: 8400, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 2000 : 5000, captions: [nameCaption("The Stormwheel", [5400, 8400], 296)] }]);
}

// The Sidelong: a marsh at dusk, through her own eyes. At the edge of sight a long grey jointed arm reaches in; she looks: nothing.
// She looks back ahead, and it is standing there, tall and thin and folded, eyeless, its arms raised. Its look (sidelong.ts): a thin tall
// body folded over like a wading bird asleep on one leg, grey as wet bark, six long jointed arms, no eyes.
const SIDE_PALETTE = {
  ink: "#030404", sk0: "#0e1214", sk1: "#1e2426", sk2: "#3a3e38", sk3: "#6a6448", sk4: "#9a8a5a", mi: "#5a6058",
  rd0: "#060806", rd1: "#0e140e", rd2: "#18221a", wa0: "#0a0e0e", wa1: "#1a2222", wa2: "#3a4644",
  sl0: "#2a2820", sl1: "#8a8670", sl2: "#b8b49a", sl3: "#dedac0", tx: "#e8ece4",
};
function sideShapes(calm, armKeys) {
  const S = (pts, fill, stroke = "sl0") => ({ shape: "poly", points: pts, fill, stroke });
  // as the game draws it (SIDELONG art): a pale bone frame on stilts, a ribbed carapace with a row of knuckle-studs, a blunt round head,
  // and long jointed limbs with knobbed joints
  const arm = (x, y, segs, k) => ({ shape: "poly", points: band(segs, 3.4, 1.6), x, y, fill: "sl2", stroke: "sl0", keys: k });
  return [
    S(band([[-4, 0], [-2, -40], [-6, -80]], 5, 3.5), "sl1"), S(band([[4, 0], [6, -40], [4, -80]], 5, 3.5), "sl2"),
    ...vol([[-14, -80], [-14, -108], [-2, -132], [18, -126], [14, -100], [8, -80]], "sl1", "sl2", { toward: [-1, -1], k: .7, stroke: "sl0" }),
    ...[-122, -112, -102, -92].map((y) => ({ shape: "poly", open: true, points: [[-12, y + 4], [0, y], [12, y + 2]], stroke: "sl0" })),
    ...[[-2, -126], [4, -116], [6, -106], [6, -96], [4, -86]].map(([x, y]) => ({ shape: "circle", r: 1.6, x, y, fill: "sl3", stroke: "sl0" })),
    S(ell(22, -136, 9, 8, 12), "sl2"), S(ell(20, -138, 5, 4, 10), "sl3", null),
    arm(-6, -112, [[0, 0], [-16, -12], [-30, -2], [-44, -18], [-52, -40]], armKeys[0]),
    arm(10, -116, [[0, 0], [16, -14], [30, -4], [44, -20], [50, -44]], armKeys[1]),
    arm(-6, -100, [[0, 0], [-20, 4], [-34, -10], [-48, 2], [-60, -12]], armKeys[2]),
    arm(8, -102, [[0, 0], [20, 2], [36, -10], [50, 0], [62, -16]], armKeys[3]),
    arm(-4, -90, [[0, 0], [-14, 10], [-28, 4], [-38, 18]], armKeys[4]),
    arm(6, -92, [[0, 0], [14, 12], [28, 6], [40, 20]], armKeys[5]),
  ];
}
function sideScene(calm) {
  const w = 300, h = 320, gy = 246;
  const reach = calm ? [] : [{ t: 0, x: -60, y: 204, alpha: 0 }, { t: 1.2, x: -60, y: 204, alpha: 0 }, { t: 1.3, alpha: 1 }, { t: 2.4, x: 104, y: 200 }, { t: 3.1, x: 104, y: 200 }, { t: 3.4, x: -60, alpha: 1 }, { t: 3.5, alpha: 0 }];
  const sway = (i) => calm ? [] : rock("rot", 0, .06 * (i % 2 ? 1 : -1), 0, 10, 6, false);
  const stand = calm ? [{ t: 0, alpha: 1 }] : [{ t: 0, alpha: 0 }, { t: 5.89, alpha: 0 }, { t: 5.9, alpha: 1 }];
  const reeds = Array.from({ length: 34 }, (_, i) => band([[(i * 37) % w, gy + 24 + (i % 5) * 6], [((i * 37) % w) + (i % 3) - 1, gy - 6 - (i % 4) * 8]], 1.4, .6));
  return {
    id: "sideMarsh", w, h, period: 8, still: .3, seed: 11301, palette: SIDE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [100, "sk1"], [170, "sk2"], [216, "sk3"], [236, "sk4"]] },
      { id: "far", kind: "mass", points: [[-8, 232], [80, 224], [160, 230], [240, 220], [w + 8, 228], [w + 8, 260], [-8, 260]], ramp: ["rd0", "rd1"], value: .4, texture: .2, lit: .2, jag: 2, seed: 231 },
      { id: "water", kind: "sea", area: [0, 236, w, 84], ramp: ["wa0", "wa1", "wa2"], cycles: calm ? 0 : 1, streak: [30, 8], value: [.5, .3], chop: .4 },
      { id: "thing", kind: "vector", area: [60, 40, 180, 230], view: { x: 150, y: gy, scale: 1.25, squash: 1, up: 0 }, shapes: sideShapes(calm, [0, 1, 2, 3, 4, 5].map(sway)).map((q) => ({ ...q, keys: keys(q.keys || [], stand) })) },
      { kind: "glow", x: 150, y: 220, r: 160, squash: 1, tint: "sk4", amounts: [.25, .5], into: ["sl1", "sl2", "sl3", "sk4"], only: ["thing"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { kind: "mist", area: [-20, 210, w + 40, 50], count: 14, puffs: 5, r: [16, 28], drift: [8, -2], tint: "mi", amounts: [.2, .4, .6], into: ["rd1", "rd2", "wa1", "wa2", "sl1", "sl2", "sk2", "mi"], alpha: .8, seed: 232 },
      { id: "reeds", kind: "mass", shapes: reeds, ramp: ["ink", "rd0", "rd1"], value: .3, texture: .1, lit: .1, jag: 0, seed: 233 },
      { id: "arm", ...plane("arm", [0, 120, 200, 140], [{ shape: "poly", points: band([[0, 0], [30, -16], [60, -4], [90, -22], [120, -6]].map(([x, y]) => [x - 120, y]), 6, 3), x: -60, y: 204, fill: "sl1", stroke: "sl0", keys: reach }]) },
      { kind: "glow", x: 90, y: 140, r: 160, squash: 1, tint: "sk4", amounts: [.25, .5], into: ["sl1", "sl2", "sl3", "sk4"], only: ["arm"], edgeOnly: true, rim: 1.4, falloff: .6 },
    ],
  };
}
function sideSequence(calm) {
  const marsh = sideScene(calm);
  if (calm) return seqOf("sidelong", "The Sidelong", { marsh }, [{ scene: "marsh", duration: 6400, transition: { kind: "fade", duration: 1000 }, camera: { from: [60, 0], to: [60, 0] }, key: 3000, captions: [nameCaption("The Sidelong", [2800, 6400], 296)] }]);
  return seqOf("sidelong", "The Sidelong", { marsh }, [
    { scene: "marsh", duration: 3500, transition: { kind: "fade", duration: 800 }, camera: { from: [60, 0], to: [58, 0] }, key: 2400 },
    { scene: "marsh", duration: 1300, sceneAt: 3500, camera: { from: [58, 0], to: [0, 0] }, key: 1200 },
    { scene: "marsh", duration: 1100, sceneAt: 4800, camera: { from: [0, 0], to: [60, 0], ease: "in" }, key: 1000 },
    { scene: "marsh", duration: 3200, sceneAt: 5900, transition: "cut", camera: { from: [60, 0], to: [60, 0] }, key: 1400, captions: [nameCaption("The Sidelong", [800, 3200], 296)] },
  ]);
}

// The Nanobot Knight: a ruined battlefield at night in mist. A silver-black swarm drifts over the broken stones, gathers, and builds a
// knight out of itself, armour plate by plate, until its red eyes light. Its look (monster-pack.ts nanobotKnight): near-black armour, a
// red glow, a swarm of motes that is its body.
const KNIGHT_PALETTE = {
  ink: "#020203", sk0: "#06060a", sk1: "#0e0e14", sk2: "#1a1a22", mi: "#3a3a44",
  rn0: "#08080a", rn1: "#121216", rn2: "#1e1e24", ar0: "#060608", ar1: "#16161a", ar2: "#2e2e36", ar3: "#5a5a66", rd: "#ff2a2a", rd2: "#ffd0c8", rdk: "#7a0e0e", sw: "#8a8a98", tx: "#f4eeee",
};
function knightScene(calm) {
  const w = 180, h = 320, gy = 266;
  const S = (pts, fill, t, stroke = "ar0") => ({ shape: "poly", points: pts, fill, stroke, keys: calm ? [] : [{ t: 0, alpha: 0 }, { t, alpha: 0 }, { t: t + .5, alpha: 1 }] });
  const parts = [
    S(band([[-6, -40], [-8, -20], [-8, 0]], 9, 8), "ar1", 2.6), S(band([[6, -40], [8, -20], [8, 0]], 9, 8), "ar1", 2.8),
    S([[-14, -40], [-16, -70], [-10, -82], [10, -82], [16, -70], [14, -40]], "ar1", 3.2), S([[-10, -48], [-12, -72], [12, -72], [10, -48]], "ar2", 3.4),
    S(band([[-16, -78], [-22, -58], [-20, -40]], 7, 6), "ar1", 3.6), S(band([[16, -78], [22, -58], [26, -44]], 7, 6), "ar1", 3.6),
    S([[24, -46], [28, -46], [30, -110], [26, -116], [22, -110]], "rdk", 4.2, "ar0"), S([[25.5, -48], [26.5, -48], [27, -108], [26, -112]], "rd", 4.4, "rd"),
    S([[18, -46], [34, -46], [34, -43], [18, -43]], "ar3", 4.2),
    S([[-1, -44], [1, -44], [1, -78], [-1, -78]], "rd", 4.8, "rd"), S([[-12, -44], [12, -44], [12, -42], [-12, -42]], "rd", 4.8, "rd"),
    S([[-8, -82], [8, -82], [9, -96], [0, -102], [-9, -96]], "ar2", 4), S([[-6, -92], [6, -92], [6, -90], [-6, -90]], "rd", 4.8, "rd"),
  ];
  const motes = calm ? [] : Array.from({ length: 36 }, (_, i) => { const a = i * 2.39, tx = 90 + Math.cos(a) * 14, ty = gy - 10 - (i % 10) * 9;
    return { shape: "circle", r: 1, fill: i % 3 ? "sw" : "rd", keys: [{ t: 0, x: 20 + (i * 47) % 150, y: gy - 6 - (i * 13) % 40, alpha: .8 }, { t: 1.2, x: 30 + (i * 31) % 130, y: gy - 30 - (i * 7) % 60 }, { t: 2.6 + (i % 6) * .3, x: tx, y: ty, alpha: .8 }, { t: 3.4 + (i % 6) * .3, alpha: 0 }] }; });
  return {
    id: "knightField", w, h, period: 8, still: .3, seed: 11401, palette: KNIGHT_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [120, "sk1"], [220, "sk2"]] },
      { id: "ruins", kind: "mass", shapes: [[[-8, 250], [-8, 170], [8, 170], [8, 160], [16, 160], [16, 200], [30, 200], [30, 250]], [[150, 250], [150, 190], [160, 180], [170, 190], [w + 8, 190], [w + 8, 250]], [[110, 250], [116, 226], [128, 230], [130, 250]]], ramp: ["rn0", "rn1", "rn2"], value: .35, texture: .3, lit: .3, light: [0, -1], jag: 1.5, seed: 241 },
      { kind: "mist", area: [-20, 220, w + 40, 50], count: 12, puffs: 5, r: [16, 26], drift: [8, -2], tint: "mi", amounts: [.15, .3, .45], into: ["rn0", "rn1", "rn2", "sk1", "sk2", "mi"], alpha: .7, seed: 242 },
      { id: "ground", kind: "mass", points: [[-8, gy - 4], [w + 8, gy - 8], [w + 8, h + 8], [-8, h + 8]], ramp: ["ink", "rn0", "rn1"], value: .35, texture: .3, lit: .2, jag: 1.5, seed: 243 },
      { id: "knight", kind: "vector", area: [30, 120, 120, 150], view: { x: 90, y: gy, scale: 1.35, squash: 1, up: 0 }, shapes: parts },
      { kind: "glow", x: 90, y: gy - 122, r: 14, squash: 1, tint: "rd", amounts: [.2, .4], into: ["ar0", "ar1", "ar2", "rd", "sk1", "sk2"], falloff: 1.2, ...(calm ? {} : { rise: [4.8, 5.4], pulse: .1, pulseK: 2 }) },
      { kind: "glow", x: 90, y: 160, r: 160, squash: 1, tint: "ar3", amounts: [.2, .4], into: ["ar0", "ar1", "ar2", "ar3"], only: ["knight"], edgeOnly: true, rim: 1.4, falloff: .6 },
      { id: "motes", ...plane("motes", [0, 120, w, 160], motes) },
    ],
  };
}
function knightSequence(calm) {
  const field = knightScene(calm);
  return seqOf("nanobotKnight", "The Nanobot Knight", { field }, [{ scene: "field", duration: 8200, transition: { kind: "fade", duration: 1000 }, camera: "still", key: calm ? 2000 : 6000, captions: [nameCaption("The Nanobot Knight", [5400, 8200], 296)] }]);
}

// The Psychic Crystal: a cave in the dark. A pale crystal floats in its aura, thrumming; rings of force roll out from it and the world
// seems to split, ghost crystals sliding apart and back, until it is one again. Its look (monster-pack.ts psychicCrystal): a floating pale
// crystal, white-blue, with an aura.
const CRYSTAL_PALETTE = { ink: "#020205", bg0: "#05050c", bg1: "#0a0a18", bg2: "#141428", rk0: "#06060a", rk1: "#10101a", rk2: "#1c1c2c", cr0: "#1e2266", cr1: "#4a58c8", cr2: "#8a9cf0", cr3: "#c8d4ff", cr4: "#ffffff", tx: "#eef2ff" };
function crystalScene(calm) {
  const w = 180, h = 320, cx = 90, cy = 160;
  const bob = calm ? [] : rock("y", cy, 4, 0, 9, 6, false);
  const gem = (dx, a, kk) => [{ shape: "poly", points: [[0, -30], [12, -6], [8, 24], [0, 32], [-8, 24], [-12, -6]], x: cx + dx, y: cy, fill: "cr1", stroke: "cr0", alpha: a, keys: kk },
    { shape: "poly", points: [[0, -30], [12, -6], [0, 0], [-4, -10]], x: cx + dx, y: cy, fill: "cr3", alpha: a, keys: kk }, { shape: "poly", points: [[0, 0], [8, 24], [0, 32]], x: cx + dx, y: cy, fill: "cr2", alpha: a, keys: kk },
    // as the game draws it (PSYCHIC_CRYSTAL art): a white eye of light in the heart of the blue-violet gem, and a shard at each side
    { shape: "poly", points: ell(0, 2, 3.2, 5, 10), x: cx + dx, y: cy, fill: "cr4", stroke: "cr3", alpha: a, keys: kk },
    { shape: "poly", points: [[-14, -2], [-22, 6], [-14, 12], [-12, 4]], x: cx + dx, y: cy, fill: "cr2", stroke: "cr0", alpha: a, keys: kk }, { shape: "poly", points: [[14, -2], [22, 6], [14, 12], [12, 4]], x: cx + dx, y: cy, fill: "cr2", stroke: "cr0", alpha: a, keys: kk }];
  const split = (d) => calm ? [{ t: 0, alpha: 0 }] : [{ t: 0, alpha: 0, x: cx }, { t: 3, alpha: 0, x: cx }, { t: 3.2, alpha: .45, x: cx }, { t: 4.4, x: cx + d }, { t: 5.6, x: cx + d * .6 }, { t: 6.4, alpha: .45, x: cx }, { t: 6.6, alpha: 0 }];
  const rings = calm ? [] : [1, 2.2, 3.4, 4.6].map((t) => ({ shape: "circle", x: cx, y: cy, r: 0, stroke: "cr2", keys: [{ t: 0, alpha: 0 }, { t: t - .01, alpha: 0, r: 0 }, { t, alpha: .8, r: 8 }, { t: t + 1.4, alpha: 0, r: 80 }] }));
  return {
    id: "crystalCave", w, h, period: 8, still: .3, seed: 11501, palette: CRYSTAL_PALETTE,
    layers: [
      { id: "back", kind: "sky", stops: [[0, "ink"], [120, "bg0"], [200, "bg1"], [280, "bg2"]] },
      { id: "cave", kind: "mass", shapes: [[[-8, -8], [w + 8, -8], [w + 8, 60], [130, 40], [90, 50], [50, 30], [-8, 70]], [[-8, 110], [20, 160], [16, 260], [-8, 280]], [[w + 8, 120], [160, 170], [168, 250], [w + 8, 270]], [[-8, h + 8], [-8, 270], [60, 258], [120, 262], [w + 8, 268], [w + 8, h + 8]]], ramp: ["rk0", "rk1", "rk2"], value: .35, texture: .35, lit: .4, light: [0, 0], jag: 3, seed: 251 },
      { kind: "glow", x: cx, y: cy, r: 110, squash: 1, tint: "cr1", amounts: [.12, .24, .36], into: ["ink", "bg0", "bg1", "bg2", "rk1", "rk2", "cr0"], falloff: 1.4, ...(calm ? {} : { pulse: .15, pulseK: 3 }) },
      { id: "rings", ...plane("rings", [0, 60, w, 220], rings) },
      { id: "ghosts", ...plane("ghosts", [0, 100, w, 140], [...gem(0, .45, split(-34)), ...gem(0, .45, split(34))]) },
      { id: "crystal", ...plane("crystal", [40, 100, 100, 120], gem(0, 1, bob.map((q) => ({ t: q.t, y: q.y })))) },
      { kind: "glow", x: cx, y: cy, r: 40, squash: 1.2, tint: "cr4", amounts: [.15, .3], into: ["cr1", "cr2", "cr3", "cr4", "bg1", "bg2"], falloff: 1.2 },
      { kind: "particles", area: [40, 100, 100, 140], count: calm ? 0 : 20, drift: [0, -30], wobble: 4, ramp: ["cr0", "cr2"], cycles: 2, spread: 2, seed: 252 },
    ],
  };
}
function crystalSequence(calm) {
  const cave = crystalScene(calm);
  return seqOf("psychicCrystal", "The Psychic Crystal", { cave }, [{ scene: "cave", duration: 8200, transition: { kind: "fade", duration: 1000 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 1, shakeAt: [3200, 4400] }, key: calm ? 2000 : 6800, captions: [nameCaption("The Psychic Crystal", [5200, 8200], 296)] }]);
}

// The Void Walker (Tim, 2026-12-31): a dim chamber at the end of everything. A horizontal pod, a stasis chamber: its upper half glass,
// a body lying still inside; along its front below the glass a console of dials, gauges and buttons, their lights blinking softly; the
// head end shut in a metal cap from which thick cables and conduit run up into the dark, wisps of vapour curling off it. The view pushes
// slowly along the tube from the feet to the capped head; the face is never seen. Original: no franchise's pod.
const VOID_PALETTE = {
  ink: "#020206", bg0: "#05050c", bg1: "#0a0a16", bg2: "#121222", bg3: "#1c1a30", vi0: "#29213f", vi1: "#5a3a8a", vi2: "#b779ff", vi3: "#f1ddff",
  mt0: "#08080c", mt1: "#16161e", mt2: "#26262e", mt3: "#3e3e4a", mt4: "#6a6a78", gl0: "#1a2a3a", gl1: "#3a5a70", gl2: "#8ab4c8", bd0: "#0c0a14", bd1: "#29213f", bd2: "#494256",
  lg: "#5aff9a", la: "#ffb84a", lr: "#ff4a4a", vp: "#9a90b8", tx: "#f1ddff",
};
function voidScene(calm) {
  const w = 320, h = 320, py = 190, x0 = 20, x1 = 300;
  const dials = Array.from({ length: 7 }, (_, i) => [x0 + 30 + i * 34, py + 14]);
  const lights = Array.from({ length: 22 }, (_, i) => [x0 + 16 + i * 12, py + 26, 2, 2, i % 5 === 0 ? "lr" : i % 3 === 0 ? "la" : "lg", calm ? null : [((i * .137) % 1), ((i * .137) % 1) + .08]]);
  const cables = [[[x1 - 20, py - 22], [x1 - 10, py - 70], [x1 + 8, py - 140], [x1 + 20, -8]], [[x1 - 30, py - 20], [x1 - 34, py - 90], [x1 - 20, py - 160], [x1 - 40, -8]], [[x1 - 12, py - 10], [x1 + 14, py - 40], [w + 8, py - 60]], [[x1 - 40, py - 18], [x1 - 60, py - 70], [x1 - 70, -8]]];
  return {
    id: "voidPod", w, h, period: 8, still: .3, seed: 11601, palette: VOID_PALETTE,
    layers: [
      { id: "back", kind: "sky", stops: [[0, "ink"], [100, "bg0"], [180, "bg1"], [240, "bg2"], [320, "bg1"]] },
      { id: "wall", kind: "mass", shapes: [band([[40, 0], [40, 320]], 10), band([[120, 0], [120, 320]], 8), band([[200, 0], [200, 320]], 10)], ramp: ["bg1", "bg2", "bg3"], value: .4, texture: .1, lit: .3, light: [1, 0], jag: 0, seed: 261 },
      { kind: "glow", x: 160, y: py - 20, r: 180, squash: 1.6, tint: "vi0", amounts: [.12, .24], into: ["ink", "bg0", "bg1", "bg2", "bg3", "vi0"], only: ["back", "wall"], falloff: 1.3 },
      { id: "cables", kind: "mass", shapes: cables.map((c) => band(c, 8, 6)), ramp: ["mt0", "mt1", "mt2"], value: .4, texture: .15, lit: .4, light: [-1, 0], jag: 0, seed: 262 },
      { id: "base", kind: "mass", points: [[x0, py], [x1, py], [x1 + 4, py + 40], [x1 - 6, py + 50], [x0 + 6, py + 50], [x0 - 4, py + 40]], ramp: ["mt1", "mt2", "mt3"], value: .4, texture: .1, texScale: [20, 2], lit: .5, light: [0, -1], jag: 0, seed: 263 },
      { id: "floor", kind: "mass", points: [[-8, py + 52], [w + 8, py + 52], [w + 8, h + 8], [-8, h + 8]], ramp: ["ink", "bg0", "bg1"], value: .4, texture: .1, lit: .2, jag: 0, fade: [py + 52, h, .3], seed: 264 },
      { id: "body", kind: "mass", shapes: [band([[x0 + 24, py - 6], [x0 + 120, py - 8], [x0 + 200, py - 9], [x1 - 50, py - 9]], 14, 18), ell(x0 + 30, py - 4, 7, 5, 10), ell(x0 + 44, py - 4, 7, 5, 10)], ramp: ["bd0", "bd1", "bd2"], value: .4, texture: .15, lit: .4, light: [0, -1], jag: 0, seed: 265 },
      { id: "cap", kind: "mass", points: [[x1 - 54, py - 2], [x1 - 50, py - 26], [x1 - 30, py - 30], [x1 - 8, py - 22], [x1 - 6, py - 2]], ramp: ["mt1", "mt2", "mt3", "mt4"], rim: "mt4", value: .45, texture: .1, lit: .5, light: [-.4, -1], jag: 0, seed: 266 },
      { kind: "glow", x: 150, y: py - 14, r: 150, squash: 5, tint: "gl1", amounts: [.12, .24, .36], into: ["bg0", "bg1", "bg2", "bg3", "bd0", "bd1", "bd2", "gl0", "gl1", "gl2"], only: ["body", "back", "wall"], falloff: 1.2 },
      { id: "glass", ...plane("glass", [0, py - 44, w, 46], [
        { shape: "poly", open: true, points: [[x0 + 4, py], [x0 + 10, py - 26], [x0 + 40, py - 38], [x1 - 70, py - 38], [x1 - 56, py - 30], [x1 - 54, py - 2]], stroke: "gl2" },
        ...[60, 120, 180].map((x) => ({ shape: "poly", open: true, points: [[x, py - 34], [x + 14, py - 34]], stroke: "gl2", alpha: .6 })),
        { shape: "poly", open: true, points: [[x0 + 14, py - 26], [x0 + 40, py - 34]], stroke: "gl2", alpha: .5 },
      ]) },
      { id: "dials", ...plane("dials", [x0, py + 4, x1 - x0, 20], dials.flatMap(([x, y], i) => [{ shape: "circle", r: 5, x, y, fill: "mt0", stroke: "mt4" }, { shape: "poly", open: true, points: [[0, 0], [3, -3]], x, y, stroke: i % 2 ? "la" : "lg", rot: i, keys: calm ? [] : rock("rot", i, .2, 0, 9, 4 + i, false) }])) },
      { id: "lights", kind: "rects", rects: lights, off: "mt1" },
      { kind: "mist", area: [x1 - 70, py - 120, 60, 100], count: 8, puffs: 4, r: [8, 16], drift: [4, -60], tint: "vp", amounts: [.12, .24, .36], into: ["ink", "bg0", "bg1", "bg2", "bg3", "mt1", "mt2", "vi0", "vp"], alpha: .7, seed: 268 },
      { kind: "glow", x: x1 - 30, y: py - 20, r: 40, squash: 1, tint: "vi2", amounts: [.12, .24], into: ["mt1", "mt2", "mt3", "mt4", "vi1", "vi2"], only: ["cap", "cables"], falloff: 1.2, ...(calm ? {} : { pulse: .12, pulseK: 1 }) },
    ],
  };
}
function voidSequence(calm) {
  const pod = voidScene(calm);
  if (calm) return seqOf("voidWalker", "The Void Walker", { pod }, [
    { scene: "pod", duration: 3200, transition: { kind: "fade", duration: 1000 }, camera: { from: [0, 0], to: [0, 0] }, key: 1500 },
    { scene: "pod", duration: 4000, sceneAt: 3200, transition: { kind: "fade", duration: 900 }, camera: { from: [140, 0], to: [140, 0] }, key: 1500, captions: [nameCaption("The Void Walker", [1200, 4000], 292)] },
  ]);
  return seqOf("voidWalker", "The Void Walker", { pod }, [
    { scene: "pod", duration: 6400, transition: { kind: "fade", duration: 1400 }, camera: { from: [0, 0], to: [140, 0], ease: "linear" }, key: 3000 },
    { scene: "pod", duration: 3200, sceneAt: 6400, camera: { from: [140, 0], to: [140, 0] }, key: 1600, captions: [nameCaption("The Void Walker", [600, 3200], 292)] },
  ]);
}

export const CAPTURE_SEQUENCE_BUILDERS_2 = f({
  stormwheel: stormSequence,
  sidelong: sideSequence,
  nanobotKnight: knightSequence,
  psychicCrystal: crystalSequence,
  voidWalker: voidSequence,
  unfolder: unfSequence,
  belfry: belfrySequence,
  gnomon: gnomonSequence,
  lodestarKeel: keel2Sequence,
  errata: errataSequence,
  ankylo: ankySequence,
  machineQueen: queenSequence,
  kingCobra: cobraSequence,
  sunTitan: sunSequence,
  mimicEye: mimicSequence,
  kaiju: jokaSequence,
  wildStego: stegoSequence,
  spinoRex: spinoSequence,
  earthApato: apatoSequence,
  pachy: pachySequence,
  tremorWorm: wormSequence,
  mountainTurtle: turtleSequence,
  astralWorm: astralSequence,
  briarStag: stagSequence,
  ashenMoth: mothSequence,
  triceratops: camSequence,
});
