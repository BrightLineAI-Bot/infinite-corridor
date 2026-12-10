// Generated living paintings (2026-12-08): composeScene(spec, seed) builds a pixel scene (pixel-scene.ts) from parts,
// so many scenes can be made without placing every point by hand. A spec names a setting, a time, a sky, a landmark,
// figures and a mood:
//   { setting: "moor" | "gorge" | "forest" | "ruin" | "shore" | "town", time: "night" | "dusk" | "dawn" | "storm",
//     sky: "aurora" | "stars" | "moon" | "clouds" | "rain", landmark: "watcherTomb" | "bellTower" | "standingStone" | "none",
//     figures: [{ who: "wayfarer" | "stranger" | "beast", action: "walk" | "stand" | "kneel", from?: "left", to?: "centre" }],
//     mood?: "calm" | "eerie" | "warm" | "cold", w?, h? }
// Everything tunable is a table below: the palette for each time and mood, how each time is lit, each setting's
// horizon and layers, each sky, each landmark, figure sizes and stage positions. The builders read the tables and a
// seeded random stream, so the same spec and seed always give the same scene, and another seed a different one
// (ridges, trees, houses, clouds, stars, where the moon and the landmark stand). Pure data out; no DOM.
import { seeded } from "./glimpse-paint.js?v=r1224-b244b41e14f6";
import { vnoise, lineAt } from "./pixel-scene.js?v=r1224-b244b41e14f6";
import { wayfarerSprite, strangerSprite, stagSprite, TOMB, SIGIL } from "./pixel-figures.js?v=r1224-b244b41e14f6";

// ------------------------------------------------------------------ palettes: one table per time, shared accents, moods
// Roles: sky0..6 zenith to horizon; lu0..3 sun, moon or flash; cl0..4 clouds dark to lit; fa0..3 far land in haze;
// md0..4 middle ground; nr0..3 near ground; fo0..3 foliage and grass; st0..4 stone; pa0..3 pale stone and sand;
// wa0..3 water; ink. Shared: am0..4 lamplight, gl0..1 the Watcher's light, au0..4 and vi0..2 aurora.
export const TIME_PALETTES = {
  dusk: {
    ink: "#0b0812", sky0: "#1d1a3b", sky1: "#33295a", sky2: "#5a3769", sky3: "#8f4868", sky4: "#c4606a", sky5: "#e98a63", sky6: "#f7c27f",
    lu0: "#f6a66a", lu1: "#ffcf8c", lu2: "#ffeabc", lu3: "#fffbe6",
    cl0: "#2a2140", cl1: "#4a3054", cl2: "#7c4260", cl3: "#c4625f", cl4: "#f2a070",
    fa0: "#4a3a66", fa1: "#5e4570", fa2: "#7a5479", fa3: "#9c657c",
    md0: "#1e1728", md1: "#2b2033", md2: "#3c2b3e", md3: "#553848", md4: "#734a50",
    nr0: "#100c17", nr1: "#17121f", nr2: "#211928", nr3: "#2e2232",
    fo0: "#1d2122", fo1: "#2e3329", fo2: "#544c32", fo3: "#94744a",
    st0: "#18141f", st1: "#272030", st2: "#3a2f42", st3: "#544355", st4: "#735c69",
    pa0: "#86707e", pa1: "#a78c95", pa2: "#cdaeaa", pa3: "#f2d6c2",
    wa0: "#33294f", wa1: "#5d4570", wa2: "#b26e74", wa3: "#f5bd85",
  },
  night: {
    ink: "#04050a", sky0: "#060814", sky1: "#0a0f20", sky2: "#10182f", sky3: "#16223f", sky4: "#1d2e4f", sky5: "#263d60", sky6: "#324c6c",
    lu0: "#7d93ad", lu1: "#b6c8da", lu2: "#e2ecf2", lu3: "#ffffff",
    cl0: "#0a0e1b", cl1: "#131a2d", cl2: "#1f2a42", cl3: "#33435c", cl4: "#5b6f88",
    fa0: "#16223b", fa1: "#1d2b47", fa2: "#263753", fa3: "#334561",
    md0: "#0a0f1c", md1: "#101827", md2: "#172233", md3: "#202d40", md4: "#2b3a4e",
    nr0: "#05070d", nr1: "#090c14", nr2: "#0e131d", nr3: "#151b28",
    fo0: "#0c1714", fo1: "#13241d", fo2: "#1f3729", fo3: "#344f3a",
    st0: "#0d111b", st1: "#151c2a", st2: "#202a3a", st3: "#2e3b4e", st4: "#475869",
    pa0: "#4a5667", pa1: "#7a8898", pa2: "#b0bec7", pa3: "#e2ebe7",
    wa0: "#132137", wa1: "#223753", wa2: "#46698a", wa3: "#a7cbe2",
  },
  dawn: {
    ink: "#0f1219", sky0: "#2b3a5f", sky1: "#3f527a", sky2: "#5f7193", sky3: "#8b8fa9", sky4: "#bba1a8", sky5: "#e2b8a2", sky6: "#f6d8ae",
    lu0: "#ffd29a", lu1: "#ffe5bb", lu2: "#fff4dc", lu3: "#fffdf6",
    cl0: "#474b6b", cl1: "#6a6883", cl2: "#9a8798", cl3: "#d6aaa0", cl4: "#ffdcbc",
    fa0: "#64728f", fa1: "#7985a0", fa2: "#929bb0", fa3: "#aeb1be",
    md0: "#232c3b", md1: "#313c4a", md2: "#424c58", md3: "#575f68", md4: "#6e7576",
    nr0: "#11151c", nr1: "#181d25", nr2: "#21272f", nr3: "#2c333b",
    fo0: "#1a2723", fo1: "#283a30", fo2: "#40543c", fo3: "#6b784f",
    st0: "#232833", st1: "#323844", st2: "#464c57", st3: "#60666d", st4: "#828688",
    pa0: "#8b8a91", pa1: "#adaaab", pa2: "#d3ccc3", pa3: "#f3eadc",
    wa0: "#394764", wa1: "#5b6d8d", wa2: "#97a5ba", wa3: "#efdabd",
  },
  storm: {
    ink: "#06080a", sky0: "#0d1114", sky1: "#13191d", sky2: "#1a2227", sky3: "#222c32", sky4: "#2b373d", sky5: "#364348", sky6: "#435153",
    lu0: "#8ea4b3", lu1: "#c3d6e2", lu2: "#e8f3f8", lu3: "#ffffff",
    cl0: "#0d1215", cl1: "#161d22", cl2: "#20292f", cl3: "#2f3b42", cl4: "#4a5960",
    fa0: "#25303a", fa1: "#2c3740", fa2: "#344047", fa3: "#3e4a50",
    md0: "#0f1518", md1: "#151d21", md2: "#1c262a", md3: "#253034", md4: "#2f3b3e",
    nr0: "#06080a", nr1: "#0a0d10", nr2: "#0f1316", nr3: "#14191d",
    fo0: "#101915", fo1: "#18241d", fo2: "#223227", fo3: "#314334",
    st0: "#11161a", st1: "#192026", st2: "#242d33", st3: "#313c44", st4: "#47555d",
    pa0: "#525f66", pa1: "#768388", pa2: "#a0abae", pa3: "#cfd8d9",
    wa0: "#16222a", wa1: "#22323b", wa2: "#385058", wa3: "#6c8890",
  },
  // Day (2026-12-08, for the Sky Glimpse): a high blue, white cloud with cool shadow, green-gold grass.
  day: {
    ink: "#0d1410", sky0: "#1f4f8f", sky1: "#2a62a3", sky2: "#3876b5", sky3: "#4c8bc4", sky4: "#66a0d0", sky5: "#86b6da", sky6: "#a9cbe2",
    lu0: "#e6eef0", lu1: "#f4f7f2", lu2: "#fdfcf0", lu3: "#ffffff",
    cl0: "#6d84a6", cl1: "#8fa3bf", cl2: "#b7c5d6", cl3: "#dbe3ea", cl4: "#f7f9fa",
    fa0: "#5a7a9a", fa1: "#6e8ca8", fa2: "#86a0b6", fa3: "#a3b8c6",
    md0: "#1f3322", md1: "#2b4529", md2: "#3c5a2f", md3: "#557238", md4: "#748a44",
    nr0: "#0f1a12", nr1: "#16261a", nr2: "#203522", nr3: "#2c472b",
    fo0: "#1e3a22", fo1: "#33582c", fo2: "#5c7c34", fo3: "#a5a84e",
    st0: "#2b2e30", st1: "#3e4245", st2: "#575c5e", st3: "#787d7c", st4: "#9da19c",
    pa0: "#a49c86", pa1: "#c2b99e", pa2: "#ddd4b8", pa3: "#f4eed8",
    wa0: "#2a4f73", wa1: "#3e6d94", wa2: "#6c9cbc", wa3: "#bcd9e8",
  },
};
export const SHARED_COLOURS = {
  am0: "#2c1810", am1: "#5e2e18", am2: "#a9531f", am3: "#e8963a", am4: "#ffd77a",
  gl0: "#5fe0d0", gl1: "#c8fff4",
  au0: "#173f4c", au1: "#1d6566", au2: "#28957c", au3: "#4fd39a", au4: "#b4ffd2",
  vi0: "#271f4a", vi1: "#40306f", vi2: "#6b45a0",
};
export const MOODS = {
  calm: {},
  warm: { am3: "#f2a040", am4: "#ffe08a", lu1: "#ffd08a" },
  cold: { am2: "#9a5a2a", am3: "#d89a50", pa3: "#e4eef0" },
  eerie: { gl0: "#7de89a", gl1: "#e2ffe6", am3: "#c8b050", am4: "#f0f0a0", au3: "#7fe0a0" },
};
export function timePalette(time = "night", mood = "calm") {
  const base = TIME_PALETTES[time]; if (!base) throw new Error(`compose: unknown time "${time}"`);
  return { ...base, ...SHARED_COLOURS, ...(MOODS[mood] || {}) };
}

// How each time is lit: where the light source sits (fraction of the width; its height is set by the sky), the
// direction masses are lit from, star density, the rim colour on figures, a warm or cold wash at the horizon, the
// strength of carried lanterns and whether drifting motes, fireflies or rain belong to it.
export const TIME_LIGHT = {
  dusk: { source: "sunset", x: [.62, .82], light: [.7, -.45], stars: .25, rim: "fa3", horizonGlow: { tint: "lu0", amounts: [.12, .24, .36] }, lantern: 1.2, motes: "fo3", mist: "fa3", cloudRamp: ["cl0", "cl1", "cl2", "cl3"], cloudRim: "cl4", cloudLight: [.4, 1] },
  night: { source: "moon", x: [.2, .8], light: [-.5, -1], stars: 1, rim: "st3", horizonGlow: null, lantern: 1.4, motes: null, mist: "md4", cloudRamp: ["cl0", "cl1", "cl2", "cl3"], cloudRim: "cl4", cloudLight: [-.3, -1] },
  dawn: { source: "sunrise", x: [.2, .4], light: [-.7, -.6], stars: 0, rim: "cl3", horizonGlow: { tint: "lu1", amounts: [.15, .3, .45] }, lantern: .8, motes: "lu1", mist: "fa3", cloudRamp: ["cl0", "cl1", "cl2", "cl3"], cloudRim: "cl4", cloudLight: [-.6, .6] },
  day: { source: "sun", x: [.6, .8], light: [.4, -1], stars: 0, rim: "md3", horizonGlow: { tint: "lu1", amounts: [.1, .2] }, lantern: .4, motes: "fo3", mist: "fa3", cloudRamp: ["cl1", "cl2", "cl3", "cl4"], cloudRim: "lu3", cloudLight: [.4, -1] },
  storm: { source: "flash", x: [.3, .7], light: [0, -1], stars: 0, rim: "st3", horizonGlow: null, lantern: 1.3, motes: null, mist: "md4", cloudRamp: ["cl0", "cl1", "cl2", "cl3"], cloudRim: "cl4", cloudLight: [0, -1] },
};

// Settings: the horizon (fraction of the height), the walking line (fraction of the land below the horizon), ridge
// layers behind ([offset from horizon, amplitude, wavelength] as fractions of the height/width), and the builder.
export const SETTINGS = {
  moor: { horizon: .6, walk: .42, ridges: [[-.05, .035, .5], [-.012, .02, .3]], build: "moor" },
  gorge: { horizon: .52, walk: .78, ridges: [[-.03, .02, .4]], build: "gorge" },
  forest: { horizon: .62, walk: .46, ridges: [[-.03, .02, .45]], build: "forest" },
  ruin: { horizon: .6, walk: .48, ridges: [[-.04, .025, .5]], build: "ruin" },
  shore: { horizon: .5, walk: .62, ridges: [], build: "shore" },
  town: { horizon: .6, walk: .62, ridges: [[-.05, .03, .5]], build: "town" },
};
// Stage positions for figures (fractions of the width); "off" positions are outside the frame.
export const POSITIONS = { offLeft: -.16, left: .22, centre: .5, center: .5, right: .78, offRight: 1.16 };
// Figure heights as fractions of the frame height, at the walking line.
export const FIGURE_SIZES = { wayfarer: .088, stranger: .095, beast: .085 };
// Where each landmark stands by default (fraction of the width) and how tall it is (fraction of the height).
export const LANDMARKS = {
  none: null,
  standingStone: { x: [.6, .74], h: .16 },
  watcherTomb: { x: [.62, .72], h: .1 },
  bellTower: { x: [.66, .8], h: .29 },
};
export const SPEC_DEFAULTS = { setting: "moor", time: "night", sky: "stars", landmark: "none", figures: [], mood: "calm" };

// ------------------------------------------------------------------ helpers
const R = Math.round;
const pick = (r, [a, b]) => a + (b - a) * r();
// A ridge line from x0 to x1: fractal value noise about `y`.
function ridge(seed, x0, x1, y, amp, wl, step = 4) {
  const pts = [];
  for (let x = x0; x <= x1 + step; x += step) pts.push([x, y + amp * ((vnoise(x / wl, .5, seed) * .7 + vnoise(x / (wl / 3.3), 3.5, seed + 1) * .3) - .5) * 2]);
  return pts;
}
const closeDown = (line, bottom) => [...line, [line[line.length - 1][0], bottom], [line[0][0], bottom]];
// A conifer: tiers stepping in toward a sharp crown.
function conifer(r, x, by, th, tw) {
  const n = 4 + Math.floor(r() * 2), L = [], Rt = [];
  for (let k = 0; k < n; k++) {
    const f = k / n, ty = by - th * f * .9, hw = (tw / 2) * (1 - f * .92) * (.85 + r() * .3), step = th / n;
    L.push([x - hw, ty], [x - hw * .38, ty - step * .5]); Rt.push([x + hw * .38, ty - step * .5], [x + hw, ty]);
  }
  return [[x - tw * .06, by + 2], ...L, [x, by - th], ...Rt.reverse(), [x + tw * .06, by + 2]];
}
// A broadleaf crown on a trunk.
function broadleaf(r, x, by, th, tw) {
  const cy = by - th * .62, ry = th * .38, pts = [];
  for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, rr = .82 + r() * .3; pts.push([x + Math.cos(a) * tw / 2 * rr, cy + Math.sin(a) * ry * rr]); }
  return [pts, [[x - 1.5, by + 1], [x - 1, cy + ry * .5], [x + 1.5, cy + ry * .5], [x + 2, by + 1]]];
}
// An arched opening: a rectangle with a round head.
function arch(x, y, w, h) { const pts = [[x, y + h], [x, y + w / 2]]; for (let k = 1; k < 8; k++) { const a = Math.PI + k / 8 * Math.PI; pts.push([x + w / 2 + Math.cos(a) * w / 2, y + w / 2 + Math.sin(a) * w / 2]); } pts.push([x + w, y + w / 2], [x + w, y + h]); return pts; }
const sprKey = (T, extra = {}) => ({ "#": "ink", d: "nr2", r: T.rim, f: "am1", L: "am4", l: "am3", w: "nr1", e: "gl1", a: "ink", ...extra });
const hashSpec = (spec) => { let h = 2166136261; for (const c of JSON.stringify(spec)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ------------------------------------------------------------------ compose
// Build a scene from a spec and a seed. Returns plain data (JSON-safe) for pixel-scene.ts.
export function composeScene(spec0 = {}, seed = 1) {
  const spec = { ...SPEC_DEFAULTS, ...spec0 }, w = spec.w || 180, h = spec.h || 320;
  const set = SETTINGS[spec.setting], T = TIME_LIGHT[spec.time], sky = spec.sky;
  if (!set) throw new Error(`compose: unknown setting "${spec.setting}"`);
  if (!T) throw new Error(`compose: unknown time "${spec.time}"`);
  if (!["aurora", "stars", "moon", "clouds", "rain"].includes(sky)) throw new Error(`compose: unknown sky "${sky}"`);
  if (!(spec.landmark in LANDMARKS)) throw new Error(`compose: unknown landmark "${spec.landmark}"`);
  const r = seeded((seed * 2654435761) ^ hashSpec({ ...spec, figures: undefined })), s0 = (seed * 7919 + 13) | 0;
  const pal = timePalette(spec.time, spec.mood), wide = w > h;
  const hz = R(h * (set.horizon + (r() - .5) * .04)), lx = R(w * pick(r, T.x));
  const walkY = R(hz + (h - hz) * set.walk), layers = [], lit = [], ctx = { w, h, hz, lx, walkY, r, s0, T, spec, layers, lit, pal, wide };
  const storm = spec.time === "storm" || sky === "rain";

  // Sky: a gradient to the horizon, then light, stars, moon, aurora, clouds.
  layers.push({ id: "sky", kind: "sky", stops: [[0, "sky0"], [R(hz * .16), "sky1"], [R(hz * .34), "sky2"], [R(hz * .52), "sky3"], [R(hz * .7), "sky4"], [R(hz * .86), "sky5"], [hz, "sky6"]] });
  const skyInto = ["sky0", "sky1", "sky2", "sky3", "sky4", "sky5", "sky6", "lu0", "lu1", "lu2", "cl3", "cl4"];
  if (T.horizonGlow && !storm) layers.push({ kind: "glow", x: lx, y: hz + 4, r: R(w * .8), squash: 2.2, tint: T.horizonGlow.tint, amounts: T.horizonGlow.amounts, into: skyInto, only: ["sky"], falloff: 1.3, dither: 1 });
  if (T.stars > 0 && !storm && sky !== "clouds") layers.push({ kind: "stars", area: [0, 0, w, R(hz * (spec.time === "night" ? .85 : .4))], count: R(w * hz / (spec.time === "night" ? 300 : 900) * T.stars), ramp: ["sky3", "sky5", "lu0", "lu1", "lu3"], twinkle: .5, speed: 3, bias: spec.time === "night" ? 1.3 : 2, seed: s0 + 1 });
  if (sky === "moon" || (spec.time === "night" && sky === "stars")) {
    const mx = lx, my = R(hz * pick(r, [.16, .3])), mr = R(h * pick(r, [.024, .034])), cres = r() < .4;
    layers.push({ kind: "glow", x: mx, y: my, r: mr * 5, tint: "lu0", amounts: [.08, .16, .26], into: skyInto.concat(["cl1", "cl2"]), only: ["sky"], falloff: 1.6, dither: 1 });
    layers.push({ id: "moon", kind: "disc", x: mx, y: my, r: mr, ramp: ["lu0", "lu1", "lu2", "lu3"], light: [-.4, -.6], texture: .25, cut: cres ? [R(mr * .55), -R(mr * .25), mr] : null, seed: s0 + 2 });
  }
  if (spec.time === "dawn" && !storm) { const sy = hz - R(h * .012); layers.push({ kind: "disc", x: lx, y: sy, r: R(h * .028), ramp: ["lu1", "lu2", "lu3"], texture: 0, light: [0, -1] }, { kind: "glow", x: lx, y: sy, r: R(h * .1), tint: "lu2", amounts: [.15, .3, .5], into: skyInto, only: ["sky"], falloff: 1.4 }); }
  if (sky === "aurora") {
    const a = r();
    layers.push({ kind: "aurora", bands: [
      { y: R(hz * (.16 + a * .06)), tilt: -.05 + r() * .1, amp: R(h * .015), wander: R(h * .02), height: R(h * .05), f1: 1 / (w * .6), f2: 1 / (w * .23), ramp: ["vi0", "vi1", "vi2"], crown: ["vi0", "vi1"], crownAt: .55, base: .35, rays: .35, hem: .2, k1: 1, k2: 1 },
      { y: R(hz * (.36 + a * .08)), tilt: -.16 + r() * .32, amp: R(h * .022), wander: R(h * .03), height: R(h * .13), f1: 1 / (w * .8), f2: 1 / (w * .21), ramp: ["au0", "au1", "au2", "au3", "au4"], crown: ["vi0", "vi1", "vi2"], crownAt: .5, base: .55, rays: .45, rayScale: .4, k1: 1, k2: 2 },
      { y: R(hz * (.55 + a * .06)), tilt: -.05 + r() * .1, amp: R(h * .012), wander: R(h * .02), height: R(h * .06), f1: 1 / (w * .5), f2: 1 / (w * .19), ramp: ["au0", "au1", "au2", "au3"], crown: ["vi0", "vi1"], crownAt: .45, base: .4, rays: .4, rayScale: .5, k1: 2, k2: 1, p1: .6, x0: R(w * r() * .4), taper: R(w * .25) },
    ] });
    layers.push({ kind: "glow", x: R(w / 2), y: R(hz * .4), r: R(w * .8), squash: 2.4, tint: "au1", amounts: [.08, .16], into: skyInto, only: ["sky"], falloff: 1.2, dither: 1 });
  }
  if (sky === "clouds" || storm || r() < .5) {
    const heavy = storm, ramp = T.cloudRamp;
    layers.push({ id: "cloudsHigh", kind: "clouds", area: [0, R(hz * (heavy ? 0 : .08)), w, R(hz * (heavy ? .55 : .3))], scale: [R(w * .22), heavy ? 16 : 5], threshold: heavy ? .34 : .56, ramp, rim: T.cloudRim, light: T.cloudLight, lit: .7, speed: heavy ? 2 : 1, seed: s0 + 5, profile: [0, .5, 1] });
    layers.push({ id: "cloudsLow", kind: "clouds", area: [0, R(hz * (heavy ? .35 : .55)), w, R(hz * (heavy ? .6 : .38))], scale: [R(w * .3), heavy ? 14 : 8], threshold: heavy ? .4 : .52, ramp, rim: T.cloudRim, light: T.cloudLight, lit: .8, speed: heavy ? 3 : 1, seed: s0 + 6, profile: [0, .65, 1], tile: w * 2 });
  }
  // Far ridges in haze.
  set.ridges.forEach(([dy, amp, wl], k) => {
    const id = `far${k}`, line = ridge(s0 + 20 + k, -8, w + 8, hz + h * dy, h * amp, w * wl);
    layers.push({ id, kind: "mass", points: closeDown(line, hz + R(h * .06)), ramp: k ? ["fa0", "fa1", "fa2"] : ["fa1", "fa2", "fa3"], value: .5, texture: .08, texScale: [12, 5], lit: .25, light: T.light, jag: .8, fade: [hz - h * .05, hz + h * .05, -.35], dither: .4, seed: 30 + k });
  });
  BUILD[set.build](ctx);
  // Mood light over the far land: a low wash of mist at the horizon.
  if (!storm) layers.push({ kind: "mist", area: [-R(w * .1), hz - R(h * .03), R(w * 1.2), R(h * .04)], count: 8, puffs: 5, r: [R(w * .06), R(w * .11)], drift: [R(w * .1), 0], tint: T.mist, amounts: [.15, .3], into: Object.keys(pal).filter((k) => /^(fa|md|st|fo|sky)/.test(k)), alpha: .6, gain: .9, seed: s0 + 40 });
  landmark(ctx);
  figures(ctx);
  BUILD_FRONT[set.build]?.(ctx);
  weather(ctx, storm);
  const period = Math.max(16, ...ctx.periods || []);
  return { id: spec.id || `compose-${spec.setting}-${spec.time}-${seed}`, w, h, period, still: .35, seed: s0, palette: pal, layers, spec: { ...spec }, composeSeed: seed };
}

// ------------------------------------------------------------------ settings
const BUILD = {
  moor(c) {
    const { w, h, hz, walkY, s0, T, layers, r } = c;
    const midLine = ridge(s0 + 50, -8, w + 8, hz + R(h * .02), R(h * .012), w * .4);
    layers.push({ id: "moorMid", kind: "mass", points: closeDown(midLine, h + 8), ramp: ["md0", "md1", "md2", "md3"], value: .45, texture: .22, texScale: [8, 3], lit: .35, light: T.light, jag: .6, fade: [hz, walkY, .25], moss: { ramp: ["fo0", "fo1", "fo2"], density: .4, scale: 5, depth: 60, stretch: .45 }, seed: 51 });
    // A pale track winding toward the horizon.
    const tx = R(w * pick(r, [.35, .6]));
    layers.push({ id: "track", kind: "mass", points: [[tx - 1, hz + R(h * .03)], [tx + 1, hz + R(h * .03)], [tx + R(w * .12), walkY + 4], [tx + R(w * .2), h + 8], [tx - R(w * .12), h + 8], [tx - R(w * .04), walkY + 4]], ramp: ["md2", "md3", "md4"], value: .5, texture: .3, lit: .2, jag: 1, fade: [hz, h, -.2], seed: 52 });
    const ground = ridge(s0 + 53, -8, w + 8, walkY, R(h * .006), w * .5);
    layers.push({ id: "ground", kind: "mass", points: closeDown(ground, h + 8), ramp: ["nr1", "nr2", "nr3", "md1"], rim: "md3", value: .4, texture: .25, lit: .3, light: T.light, jag: .8, fade: [walkY, h, .3], moss: { ramp: ["fo0", "fo1"], density: .3, scale: 2.5, depth: 30 }, seed: 54 });
    c.ground = ground; c.lit.push("ground", "track");
    c.periods = [];
  },
  gorge(c) {
    const { w, h, hz, walkY, s0, T, layers, r } = c;
    const fallX = R(w * pick(r, [.38, .52])), lip = hz + R(h * .02), floor = hz + R(h * .2);
    const slate = { ramp: ["st0", "st1", "st2", "st3", "st4"], rim: "pa0", texture: .32, texScale: [3, 14], strata: .7, moss: { ramp: ["fo0", "fo1", "fo2"], density: .45, scale: 2.5, depth: 40 }, jag: 3.5, jagStep: 7 };
    layers.push({ id: "backwall", kind: "mass", points: [[R(w * .15), floor + 10], [R(w * .2), hz + 6], [fallX - 6, lip - 2], [fallX + 6, lip - 2], [R(w * .8), hz + 4], [R(w * .85), floor + 10]], ramp: ["fa0", "fa1", "fa2", "st2"], rim: "fa3", value: .35, texture: .18, texScale: [3, 12], lit: .3, fade: [hz, floor, .5], jag: 1.5, seed: 60 });
    layers.push({ kind: "water", x: fallX, y0: lip, y1: floor + 4, w0: 4, w1: 10, lean: 1, ramp: ["wa0", "wa1", "wa2", "wa3"], streak: 7, cycles: 3 });
    layers.push({ id: "river", kind: "sea", area: [0, floor + 2, w, R(h * .05)], ramp: ["wa0", "wa1", "wa2"], streak: [8, 4], value: [.6, .35], chop: .8, cycles: 2, glint: { x: fallX, w0: 4, w1: 10, ramp: ["wa2", "wa3"] }, seed: 61 });
    layers.push({ kind: "mist", area: [fallX - 20, floor - 6, 40, 12], count: 6, puffs: 4, r: [6, 11], drift: [10, -4], tint: "wa3", amounts: [.2, .4, .6], into: ["st1", "st2", "st3", "st4", "fa0", "fa1", "fa2", "fa3", "wa1", "wa2", "wa3", "md2", "md3"], alpha: .8, gain: 1.1, seed: s0 + 62 });
    layers.push({ id: "cliffL", kind: "mass", points: [[-8, hz - R(h * .14)], [R(w * .12), hz - R(h * .13)], [R(w * .24), hz - R(h * .05)], [R(w * .3), hz + R(h * .06)], [R(w * .28), floor + 16], [-8, floor + 20]], ...slate, value: .42, light: [.5, -1], lit: .45, fade: [hz, floor + 10, .3], seed: 63 });
    layers.push({ id: "cliffR", kind: "mass", points: [[w + 8, hz - R(h * .16)], [R(w * .9), hz - R(h * .15)], [R(w * .8), hz - R(h * .07)], [R(w * .73), hz + R(h * .05)], [R(w * .7), floor + 14], [w + 8, floor + 16]], ...slate, value: .45, light: [-.6, -1], lit: .45, fade: [hz, floor + 10, .45], seed: 64 });
    const ground = [[-8, walkY - 2], [R(w * .3), walkY], [R(w * .6), walkY + 1], [w + 8, walkY - 1]];
    layers.push({ id: "ground", kind: "mass", points: [...ground, [w + 8, h + 8], [-8, h + 8]], ramp: ["nr0", "nr1", "nr2", "st1"], rim: "st3", value: .35, texture: .28, lit: .35, light: [.4, -1], fade: [walkY, h, .35], jag: 1.5, seed: 65 });
    c.ground = ground; c.lit.push("ground");
    c.landmarkY = walkY; c.periods = [];
  },
  forest(c) {
    const { w, h, hz, walkY, s0, T, layers, r } = c;
    treeRows(c, [[hz + R(h * .01), [.07, .11], ["fa0", "fa1", "fa2"], 18, "treesFar", .35]]);
    midland(c);
    treeRows(c, [ [hz + R(h * .06), [.14, .22], ["md0", "md1", "md2"], 10, "treesMid", .3]]);
    layers.push({ kind: "mist", area: [-R(w * .1), hz + R(h * .03), R(w * 1.2), R(h * .06)], count: 9, puffs: 5, r: [R(w * .07), R(w * .13)], drift: [R(w * .12), -2], tint: T.mist, amounts: [.18, .34, .5], into: Object.keys(c.pal).filter((k) => /^(fa|md|st|fo|nr)/.test(k)), alpha: .75, gain: 1, seed: s0 + 70 });
    const ground = ridge(s0 + 71, -8, w + 8, walkY, R(h * .005), w * .5);
    layers.push({ id: "ground", kind: "mass", points: closeDown(ground, h + 8), ramp: ["nr1", "nr2", "nr3", "fo1"], rim: "fo2", value: .4, texture: .3, lit: .3, light: T.light, jag: .8, fade: [walkY, h, .3], moss: { ramp: ["fo0", "fo1", "fo2"], density: .35, scale: 2.5, depth: 25 }, seed: 72 });
    c.ground = ground; c.lit.push("ground"); c.periods = [];
  },
  ruin(c) {
    const { w, h, hz, walkY, s0, T, layers, r } = c;
    treeRows(c, [[hz + R(h * .01), [.08, .13], ["fa0", "fa1", "fa2"], 14, "treesFar", .3]]);
    midland(c);
    treeRows(c, [[hz + R(h * .05), [.12, .18], ["md0", "md1", "md2"], 26, "treesMid", .35]]);
    // Low sun through the trees: a warm wash on the far side of the light.
    layers.push({ kind: "glow", x: c.lx, y: hz, r: R(w * .7), squash: 1.6, tint: "lu1", amounts: [.12, .22, .32], into: Object.keys(c.pal).filter((k) => /^(fa|md|fo|cl|sky)/.test(k)), only: ["treesFar", "treesMid", "midland", "far0"], falloff: 1.2, dither: 1 });
    // A roofless chapel: a wall pierced by arches, its top broken, a lone pier standing apart.
    const wx = R(w * pick(r, [.12, .3])), ww = R(w * .55), wy = hz - R(h * .13), wb = walkY - R(h * .02);
    const top = ridge(s0 + 80, wx, wx + ww, wy, R(h * .03), w * .08, 3).map(([x, y], i, a) => [x, y + (Math.abs(x - wx - ww * .62) < ww * .14 ? R(h * .06) : 0)]);
    const holes = []; const n = 3, aw = R(ww / (n * 1.9));
    for (let k = 0; k < n; k++) { const ax2 = wx + R(ww * (k + .5) / n - aw / 2); holes.push(arch(ax2, wy + R(h * .04), aw, wb - wy - R(h * .04) - 2)); }
    const pierX = wx + ww + R(w * .08);
    layers.push({ id: "ruin", kind: "mass", shapes: [[...top, [wx + ww, wb], [wx, wb]], [[pierX, wb], [pierX, wy + R(h * .02)], [pierX + 3, wy + R(h * .015)], [pierX + 7, wy + R(h * .03)], [pierX + 8, wb]]], holes,
      ramp: ["st1", "st2", "st3", "st4", "pa0"], rim: "st4", value: .5, texture: .3, texScale: [4, 3], strata: 1.2, lit: .5, light: T.light, fade: [wy, wb, .25], jag: 1, jagStep: 3, moss: { ramp: ["fo1", "fo2", "fo3"], density: .45, scale: 2, depth: 30 }, seed: 81 });
    const ground = ridge(s0 + 82, -8, w + 8, walkY, R(h * .006), w * .4);
    layers.push({ id: "ground", kind: "mass", points: closeDown(ground, h + 8), ramp: ["nr1", "nr2", "nr3", "md2"], rim: "fo2", value: .4, texture: .3, lit: .3, light: T.light, jag: .8, fade: [walkY, h, .3], moss: { ramp: ["fo0", "fo1", "fo2"], density: .35, scale: 2.5, depth: 25 }, seed: 83 });
    // Fallen stones on the grass.
    const rubble = []; for (let k = 0; k < 5; k++) { const x = R(w * r()), y = walkY + R(h * .02 + r() * h * .06), s = 2 + R(r() * 4); rubble.push([[x - s, y], [x - s + 1, y - s * .7], [x + s * .4, y - s], [x + s, y - s * .3], [x + s, y]]); }
    layers.push({ id: "rubble", kind: "mass", shapes: rubble, ramp: ["st1", "st2", "st3", "pa0"], rim: "pa0", value: .5, texture: .2, lit: .5, light: T.light, jag: .3, seed: 84 });
    c.ground = ground; c.lit.push("ground", "rubble", "ruin"); c.periods = [];
  },
  shore(c) {
    const { w, h, hz, walkY, s0, T, layers, r } = c;
    const shoreY = hz + R((h - hz) * .4), left = r() < .5;
    layers.push({ id: "sea", kind: "sea", area: [0, hz, w, shoreY - hz + 2], ramp: ["wa0", "wa1", "wa2", "wa3"], streak: [R(w * .12), 5], value: [.55, .28], chop: .85, cycles: 2, glint: c.spec.time === "storm" ? null : { x: c.lx, w0: 2, w1: R(w * .14), ramp: ["wa2", "wa3", "lu1"] }, seed: s0 + 90 });
    // A headland on one side, its top where a landmark can stand.
    const hx = left ? 0 : w, sgn = left ? 1 : -1, cliffTop = hz - R(h * .07);
    const cliff = [[hx - sgn * 8, cliffTop - 2], [hx + sgn * R(w * .2), cliffTop], [hx + sgn * R(w * .3), cliffTop + 3], [hx + sgn * R(w * .36), hz + R(h * .03)], [hx + sgn * R(w * .42), shoreY + 2], [hx - sgn * 8, shoreY + 4]];
    layers.push({ id: "headland", kind: "mass", points: cliff, ramp: ["st0", "st1", "st2", "st3", "st4"], rim: "pa0", value: .42, texture: .32, texScale: [3, 10], strata: .8, light: [sgn * -.5 || .5, -1], lit: .45, fade: [cliffTop, shoreY, .35], jag: 2.5, jagStep: 6, moss: { ramp: ["fo0", "fo1", "fo2"], density: .35, scale: 2.5, depth: 12 }, seed: 91 });
    c.landmarkSpot = { x: hx + sgn * R(w * .17), y: cliffTop + 1, onCliff: true };
    const beach = ridge(s0 + 92, -8, w + 8, shoreY, R(h * .006), w * .5);
    layers.push({ id: "beach", kind: "mass", points: closeDown(beach, h + 8), ramp: ["md1", "md2", "md3", "pa0"], value: .45, texture: .2, texScale: [10, 2], lit: .2, light: T.light, jag: .5, fade: [shoreY, h, .45], seed: 93 });
    layers.push({ id: "surf", kind: "surf", line: beach, amp: R(h * .012), cycles: 2, ramp: ["wa2", "wa3", "pa3"] });
    const ground = beach.map(([x, y]) => [x, y + R((h - shoreY) * .32)]);
    c.ground = ground; c.lit.push("beach", "headland"); c.periods = [];
  },
  town(c) {
    const { w, h, hz, walkY, s0, T, layers, r } = c;
    // Two rows of houses: the far row small and dim, the near row along the street, with lit windows.
    const rows = [[hz + R(h * .02), .07, ["md0", "md1", "md2"], "housesFar", .35], [walkY - R(h * .015), .13, ["st0", "st1", "st2", "st3"], "housesNear", .5]];
    const tall = c.spec.landmark === "bellTower";
    midland(c, ["md0", "md1", "md2"]);
    rows.forEach(([by, hh, ramp, id, lightV], k) => {
      const shapes = [], roofs = [], wins = []; let x = -R(r() * 10);
      while (x < w + 8) {
        const hw = R(h * (k ? .085 : .05) * (.8 + r() * .6)), bh = R(h * hh * (.7 + r() * .5)), roof = R(hw * (.4 + r() * .3));
        if (tall && k === 1 && Math.abs(x + hw / 2 - c.lx) < 0) { x += hw; continue; }
        shapes.push([[x, by + 2], [x, by - bh], [x + hw, by - bh], [x + hw, by + 2]]);
        roofs.push([[x - 1, by - bh + 1], [x + hw / 2, by - bh - roof], [x + hw + 1, by - bh + 1]]);
        if (r() < .7) { const cx = x + R(hw * (r() < .5 ? .25 : .7)); shapes.push([[cx, by - bh - roof * .4], [cx, by - bh - roof - 3], [cx + 3, by - bh - roof - 3], [cx + 3, by - bh - roof * .2]]); }
        const ww = k ? 3 : 2, wh = k ? 4 : 2, nW = Math.max(1, Math.floor(hw / (ww * 3)));
        for (let f = 0; f < (k ? 2 : 1); f++) for (let i = 0; i < nW; i++) {
          if (r() < .35) continue;
          const wx = x + R((i + .5) * hw / nW - ww / 2), wy = by - bh + R(bh * (.25 + f * .4));
          wins.push([wx, wy, ww, wh, r() < .35 ? "am4" : "am3", r() < .15 ? [r(), r() * .3] : undefined]);
        }
        if (k === 1 && r() < .7) wins.push([x + R(hw * .4), by - 7, 3, 7, "am2"]);
        x += hw + R(r() * (k ? 3 : 1));
      }
      layers.push({ id, kind: "mass", shapes, ramp, rim: k ? "st3" : "md2", value: lightV, texture: .25, texScale: [3, 6], lit: .3, light: T.light, jag: .2, fade: [by - h * .12, by, .25], seed: 100 + k });
      layers.push({ id: id + "Roofs", kind: "mass", shapes: roofs, ramp: k ? ["nr1", "st0", "st1", "st2"] : ["nr1", "md0", "md1"], rim: k ? "st4" : "md3", value: .35, texture: .3, texScale: [1.5, 1.2], strata: 2, lit: .45, light: T.light, jag: .2, seed: 104 + k });
      layers.push({ id: id + "Win", kind: "rects", rects: wins, off: k ? "st1" : "md0" });
      // Window light spilling on the walls and street.
      if (k === 1) for (const [wx2, wy2, ww2, wh2] of wins.filter((q, i) => i % 2 === 0).slice(0, 8)) layers.push({ kind: "glow", x: wx2 + ww2 / 2, y: wy2 + wh2 / 2, r: 10, tint: "am3", amounts: [.12, .25], into: ["st0", "st1", "st2", "st3", "md1", "md2", "md3", "am1", "am2", "nr2", "nr3"], only: ["housesNear"], falloff: 1.4, dither: 1 });
    });
    const ground = [[-8, walkY], [w + 8, walkY]];
    layers.push({ id: "ground", kind: "mass", points: closeDown(ground, h + 8), ramp: ["nr0", "nr1", "nr2", "st1", "st2"], rim: "st2", value: .4, texture: .45, texScale: [3, 2], strata: .6, lit: .2, light: T.light, jag: 0, fade: [walkY, h, .35], seed: 102 });
    // A street lamp: a post, a lit pane, a strong pool of light.
    const lpx = R(w * pick(r, [.18, .32])), postTop = walkY - R(h * .1);
    layers.push({ id: "lamppost", kind: "mass", shapes: [[[lpx, walkY + 1], [lpx, postTop], [lpx + 1, postTop], [lpx + 1, walkY + 1]], [[lpx - 2, postTop + 1], [lpx - 2, postTop - 5], [lpx, postTop - 7], [lpx + 1, postTop - 7], [lpx + 3, postTop - 5], [lpx + 3, postTop + 1]]], ramp: ["ink", "nr1"], value: .3, texture: 0, jag: 0, seed: 103 });
    layers.push({ kind: "rects", rects: [[lpx - 1, postTop - 4, 3, 4, "am4"]] });
    c.lamps = [[lpx, postTop - 2]]; c.ground = ground; c.lit.push("ground", "housesNear"); c.periods = [];
    c.figureX = { centre: lpx / w + .02 };
  },
};
// The land between the horizon and the walking line.
function midland(c, ramp = ["md0", "md1", "md2", "md3"], id = "midland") {
  const { w, h, hz, walkY, s0, T, layers } = c;
  layers.push({ id, kind: "mass", points: closeDown(ridge(s0 + 45, -8, w + 8, hz + R(h * .012), R(h * .006), w * .4), walkY + 6), ramp, value: .45, texture: .2, texScale: [8, 3], lit: .2, light: T.light, jag: .5, fade: [hz, walkY, .3], moss: { ramp: ["fo0", "fo1", "fo2"], density: .35, scale: 5, depth: 60, stretch: .45 }, seed: 46 });
}
// Rows of trees (conifers and broadleaves) along a line: [baseY, [min, max] height fractions, ramp, spacing, id, value].
function treeRows(c, rows) {
  const { w, h, r, T, layers } = c;
  for (const [by, [h0, h1], ramp, gap, id, v] of rows) {
    const shapes = []; let x = -R(r() * gap);
    while (x < w + gap) {
      const th = R(h * pick(r, [h0, h1])), tw = R(th * pick(r, [.38, .55]));
      if (r() < .7) shapes.push(conifer(r, x, by + R(r() * 4), th, tw)); else shapes.push(...broadleaf(r, x, by + R(r() * 4), th * .85, tw * 1.5));
      x += R(gap * (.5 + r()));
    }
    layers.push({ id, kind: "mass", shapes, ramp, rim: ramp[ramp.length - 1], value: v, texture: .25, texScale: [2, 4], lit: .3, light: T.light, jag: 1.2, jagStep: 3, fade: [by - h * .2, by + 4, -.15], seed: 70 + shapes.length });
  }
}
// Foreground pieces drawn after the figures: framing trunks, dune grass, cobbles.
const BUILD_FRONT = {
  forest(c) { frame(c, "trunks"); grass(c, ["fo0", "fo1", "fo2"], ["nr0", "fo0", "fo1"], 1); },
  ruin(c) { grass(c, ["fo0", "fo1", "fo2", "fo3"], ["nr0", "fo0", "fo1"], 1.2); },
  moor(c) { grass(c, ["fo0", "fo1", "fo2", "fo3"], ["nr0", "nr1", "fo1"], 1.6); },
  shore(c) { grass(c, ["md1", "fo1", "fo2", "fo3"], ["nr0", "nr1", "fo1"], .8, .78); },
  gorge(c) { const { w, h, layers } = c; layers.push({ id: "rocks", kind: "mass", points: [[R(w * .55), h + 8], [R(w * .62), R(h * .95)], [R(w * .78), R(h * .93)], [w + 8, R(h * .92)], [w + 8, h + 8]], ramp: ["ink", "nr0", "nr1"], rim: "nr2", value: .15, texture: .2, lit: .3, jag: 2, seed: 120 }); },
  town() {},
};
function grass(c, ramp, near, amount, at = .93) {
  const { w, h, s0, layers, walkY } = c, y = R(walkY + (h - walkY) * (at - .3));
  const line = ridge(s0 + 130, -4, w + 4, y, 3, w * .3);
  layers.push({ id: "grassFar", kind: "grass", line: c.ground.map(([x, gy]) => [x, gy + 1]), depth: R((h - walkY) * .15), count: R(w * .9 * amount), h: [1, 3], ramp: ramp.slice(1), near: ramp.slice(1), wind: { k: 2, wave: R(w * .5), amp: 1 }, seed: s0 + 131 });
  layers.push({ id: "fore", kind: "mass", points: closeDown(line, h + 8), ramp: near, value: .35, texture: .3, lit: .2, jag: 1.5, seed: 132 });
  layers.push({ id: "grass", kind: "grass", line, depth: h - y, count: R(w * 2.6 * amount), h: [3, R(h * .045)], ramp, near: near.slice(0, 1).concat(ramp.slice(1, 3)), bias: 1, wind: { k: 3, wave: R(w * .6), amp: 3 }, lean: 1, seed: s0 + 133 });
  c.lit.push("grass", "grassFar", "fore");
}
function frame(c) {
  const { w, h, r, layers } = c, shapes = [];
  for (const side of [0, 1]) { const x = side ? w - R(w * pick(r, [.04, .1])) : R(w * pick(r, [.0, .06])), tw = R(w * pick(r, [.06, .1])); shapes.push([[x - tw / 2, h + 8], [x - tw / 2 + 2, -8], [x + tw / 2 - 1, -8], [x + tw / 2 + 2, h + 8]]); }
  layers.push({ id: "trunks", kind: "mass", shapes, ramp: ["ink", "nr0", "nr1", "nr2"], rim: "nr3", value: .3, texture: .35, texScale: [1.5, 9], lit: .3, light: c.T.light, jag: .6, seed: 140 });
}

// ------------------------------------------------------------------ landmarks
function landmark(c) {
  const L = LANDMARKS[c.spec.landmark]; if (!L) return;
  const { w, h, r, layers, T, s0 } = c, spot = c.landmarkSpot || { x: R(w * pick(r, L.x)), y: R(lineAt(c.ground, w * .7)) - 1 };
  const x = spot.x, by = spot.y ?? R(lineAt(c.ground, x)) - 1;
  if (c.spec.landmark === "standingStone") {
    const sh = R(h * L.h), sw = R(sh * .32), lean = R(sh * .06);
    layers.push({ id: "stone", kind: "mass", points: [[x - sw / 2 - 1, by + 2], [x - sw / 2, by - sh * .6], [x - sw / 2 + lean + 1, by - sh + 2], [x + lean, by - sh], [x + sw / 2 + lean, by - sh * .82], [x + sw / 2 + 1, by - sh * .3], [x + sw / 2 + 2, by + 2]],
      ramp: ["st0", "st1", "st2", "st3", "st4"], rim: "pa0", value: .45, texture: .35, texScale: [2, 5], lit: .55, light: T.light, jag: .8, jagStep: 3, moss: { ramp: ["fo0", "fo1", "fo2"], density: .4, scale: 2, depth: 18 }, seed: 150 });
    const sx = R(x + lean / 2 - 6), sy = R(by - sh * .78);
    if (sh >= 36) layers.push({ id: "sigil", kind: "sprite", x: sx, y: sy, rows: SIGIL, key: { g: "st0", G: "gl0", h: "st0" } });
    layers.push({ kind: "glow", x: sx + 6, y: sy + 9, r: R(sh * .5), tint: "gl0", amounts: [.12, .24], into: ["st1", "st2", "st3", "st4", "pa0", "fo1", "fo2", "gl0"], only: ["stone", "sigil"], falloff: 1.5, pulse: .2, pulseK: 1 });
    c.lit.push("stone");
  } else if (c.spec.landmark === "watcherTomb") {
    layers.push({ id: "platforms", kind: "slabs", slabs: [[x - 26, by - 6, 52, 3, 4, 3], [x - 18, by - 12, 36, 3, 3, 2]], ramp: ["st1"], jag: .5, topFace: { ramp: ["st2", "st3", "st4", "pa0"], value: .55, texture: .25, lit: .2, rim: "pa1" }, frontFace: { ramp: ["st0", "st1", "st2"], value: .4, texture: .3, lit: .3, strata: 1, light: [0, -1], moss: { ramp: ["fo0", "fo1"], density: .35, scale: 2, depth: 4 } } });
    layers.push({ id: "tomb", kind: "sprite", x: x - 10, y: by - 12 - 28 + 1, rows: TOMB, key: { a: "st3", b: "pa0", c: "pa1", d: "pa2", g: "gl1", G: "pa3", h: "gl0" } });
    layers.push({ kind: "glow", x, y: by - 46, r: 4, ring: 8, squash: 2.6, tint: "gl1", amounts: [.25, .5, .8], into: Object.keys(c.pal).filter((k) => /^(sky|au|gl|pa|st|cl)/.test(k)), falloff: 1, pulse: .15, pulseK: 2 });
    layers.push({ kind: "glow", x, y: by - 24, r: 40, squash: 1.3, tint: "gl0", amounts: [.15, .3, .45], into: Object.keys(c.pal).filter((k) => /^(st|pa|gl|fo|md|nr)/.test(k)), only: ["platforms", "ground", "tomb"], falloff: 1.4, rim: .6, pulse: .12, pulseK: 2 });
    layers.push({ kind: "particles", area: [x - 12, by - 40, 24, 26], count: 10, drift: [0, -26], wobble: 2, ramp: ["gl0", "gl1"], cycles: 1, spread: 2, seed: s0 + 151 });
    c.lit.push("platforms");
  } else if (c.spec.landmark === "bellTower") {
    const th = R(h * L.h), tw = Math.max(10, R(th * .2)), x0 = x - tw / 2, bel = by - th + R(th * .22), opening = R(tw * .55);
    const roof = R(th * .24);
    const shaft = [[x0 - 1, by + 2], [x0, by - th + R(th * .1)], [x0 - 2, by - th + R(th * .1)], [x, by - th - roof], [x0 + tw + 2, by - th + R(th * .1)], [x0 + tw, by - th + R(th * .1)], [x0 + tw + 1, by + 2]];
    const hole = arch(R(x - opening / 2), bel - R(opening * .6), opening, R(opening * 1.3));
    const slit = arch(R(x - 1), by - R(th * .55), 3, 7);
    layers.push({ id: "tower", kind: "mass", shapes: [shaft, [[x - .5, by - th - roof + 1], [x - .5, by - th - roof - 6], [x + .5, by - th - roof - 6], [x + .5, by - th - roof + 1]], [[x - 2.5, by - th - roof - 4], [x + 2.5, by - th - roof - 4], [x + 2.5, by - th - roof - 3], [x - 2.5, by - th - roof - 3]]], holes: [hole, slit],
      ramp: ["st0", "st1", "st2", "st3", "st4"], rim: "pa0", value: .42, texture: .3, texScale: [2, 2], strata: 1.5, lit: .5, light: T.light, jag: .3, jagStep: 3, moss: { ramp: ["fo0", "fo1"], density: .3, scale: 2, depth: 20 }, seed: 160 });
    const bw = Math.max(4, R(opening * .62)), bt = bel - R(opening * .3);
    layers.push({ id: "bell", kind: "mass", points: [[x - bw / 2, bt + bw + 1], [x - bw / 2 + 1, bt + 2], [x - 1, bt], [x + 1, bt], [x + bw / 2 - 1, bt + 2], [x + bw / 2, bt + bw + 1]], ramp: ["am0", "am1", "am2"], rim: "am3", value: .4, texture: .1, lit: .5, light: [0, 1], jag: 0, seed: 161 });
    // A beacon burning in the belfry.
    layers.push({ kind: "rects", rects: [[R(x - 1), by - R(th * .55) + 2, 2, 4, "am3"]] });
    layers.push({ kind: "glow", x, y: bt + bw, r: R(opening * 1.6), tint: "am3", amounts: [.2, .4, .6], into: ["st0", "st1", "st2", "st3", "st4", "am0", "am1", "am2", "am3", "am4", "pa0"], only: ["tower", "bell"], falloff: 1.2, rim: 1, flicker: .2, flickerK: [11, 23] });
    layers.push({ kind: "glow", x, y: bt + bw, r: R(opening * .9), tint: "am4", amounts: [.25, .5], into: ["am1", "am2", "am3", "am4", "st1", "st2", "st3", "cl1", "cl2", "sky2", "sky3", "sky4"], falloff: 1.1, flicker: .25, flickerK: [11, 23] });
    c.lit.push("tower");
  }
}

// ------------------------------------------------------------------ figures
function figures(c) {
  const { w, h, layers, T, spec } = c, list = (spec.figures || []).slice(0, 3);
  list.forEach((F, k) => {
    const fh = R(h * (FIGURE_SIZES[F.who] ?? .09)), id = F.id || `fig${k}`;
    const spr = F.who === "beast" ? stagSprite(fh) : F.who === "stranger" ? strangerSprite(fh) : wayfarerSprite(fh);
    const at = (name) => R(w * ((c.figureX && c.figureX[name]) ?? POSITIONS[name] ?? POSITIONS.centre));
    const gy = (x) => R(lineAt(c.ground, x));
    const act = F.action || "walk", from = at(F.from || (act === "walk" ? "offLeft" : "centre")), to = at(F.to || (act === "walk" ? "offRight" : F.from || "centre"));
    let path;
    if (act === "walk") {
      // In from one side, a pause where it was sent, then on out of the far side: the loop is seamless off screen.
      const out = to > from ? at("offRight") : at("offLeft"), speed = spr.speed, t1 = Math.abs(to - from) / speed, pause = Math.abs(to - out) < 4 ? 0 : 3.2, t3 = t1 + pause + Math.abs(out - to) / speed;
      const pose = F.who === "beast" ? "graze" : "idle";
      path = [{ t: 0, x: from, y: gy(from) }, { t: t1, x: to, y: gy(to), pose }, { t: t1 + pause, x: to, y: gy(to) }, { t: t3, x: out, y: gy(out), pose: "hidden" }];
      c.periods.push(Math.ceil(t3 + .5));
    } else path = [{ t: 0, x: to, y: gy(to), pose: act === "kneel" ? "kneel" : "idle", face: F.face || (to > w / 2 ? "left" : "right") }];
    // action "cue": an actor slot a sequence's choreography moves (it stands at `to` when nothing moves it).
    layers.push({ id, kind: "actor", sprite: spr, key: sprKey(T, F.who === "beast" ? { a: "nr1" } : {}), path, ground: c.ground, ...(act === "cue" ? { choreographed: true } : {}) });
    if (F.who === "wayfarer" && F.lantern !== false) lantern(c, id);
    if (F.who === "stranger") layers.push({ kind: "glow", follow: id, offset: [2, -R(fh * .78)], r: 5, tint: "gl0", amounts: [.2, .4], into: ["ink", "nr0", "nr1", "nr2", "gl0"], only: [id], falloff: 1, pulse: .2, pulseK: 2 });
  });
  // Fix up looping walk periods so every walker's loop fits: one shared period.
  const P = Math.max(16, ...c.periods);
  for (const L of layers) if (L.kind === "actor" && L.path.length > 1) { const last = L.path[L.path.length - 1]; if (last.pose === "hidden") L.path.push({ t: P, x: last.x, y: last.y, pose: "hidden" }); }
  for (const [x, y] of c.lamps || []) lampPool(c, x, y);
}
// A carried lantern: a strong warm pool on the ground, light on the walker's edge, a small bloom in the air.
function lantern(c, id) {
  const { layers, T, h } = c, warm = ["am0", "am1", "am2", "am3", "am4"], dark = ["ink", "nr0", "nr1", "nr2", "md0", "md1"];
  const R0 = R(h * .12);
  // The pool lies on the ground at the walker's feet, under the lantern (not a halo round the figure).
  layers.push({ kind: "glow", follow: id, feet: 1, r: R(R0 * 1.2), squash: 2.6, tint: "am3", amounts: [.08, .18, .32, .5, .7], strength: T.lantern, into: dark.concat(warm), only: c.lit.slice(), falloff: 1.45, rim: 1.2, dither: 1, flicker: .18, flickerK: [17, 29] });
  layers.push({ kind: "glow", follow: id, r: R(R0 * .4), tint: "am3", amounts: [.3, .55], into: ["ink", "nr0", "nr1", "nr2", T.rim, "am0", "am1", "am2"], only: [id], edgeOnly: true, falloff: 1, flicker: .18, flickerK: [17, 29] });
  layers.push({ kind: "glow", follow: id, r: R(R0 * .26), tint: "am4", amounts: [.2, .45], into: dark.concat(warm), falloff: 1.2, flicker: .25, flickerK: [17, 29] });
}
function lampPool(c, x, y) {
  const { layers, h, walkY } = c, warm = ["am0", "am1", "am2", "am3", "am4"], dark = ["ink", "nr0", "nr1", "nr2", "md0", "md1", "st0", "st1"];
  const actors = layers.filter((L) => L.kind === "actor").map((L) => L.id);
  layers.push({ kind: "glow", x, y: walkY + R(h * .02), r: R(h * .16), squash: 2.6, tint: "am3", amounts: [.2, .36, .52, .7], strength: 1.4, into: dark.concat(warm), only: ["ground"], falloff: 1.1, flicker: .12, flickerK: [13, 31] });
  layers.push({ kind: "glow", x, y: y + R(h * .03), r: R(h * .07), squash: 1, tint: "am3", amounts: [.15, .3, .45], into: ["st0", "st1", "st2", "st3", "nr1", "nr2"].concat(warm), only: ["housesNear", "lamppost"], falloff: 1.4, flicker: .12, flickerK: [13, 31] });
  if (actors.length) layers.push({ kind: "glow", x, y: y + R(h * .04), r: R(h * .08), tint: "am3", amounts: [.3, .55], into: ["ink", "nr0", "nr1", "nr2", c.T.rim, "am0", "am1", "am2"], only: actors, edgeOnly: true, falloff: 1, flicker: .12, flickerK: [13, 31] });
  layers.push({ kind: "glow", x, y, r: 9, tint: "am4", amounts: [.25, .5], into: dark.concat(warm, ["sky2", "sky3", "sky4", "sky5", "cl1", "cl2"]), falloff: 1.1, flicker: .15, flickerK: [13, 31] });
}

// ------------------------------------------------------------------ weather
function weather(c, storm) {
  const { w, h, hz, layers, T, s0, spec } = c;
  if (storm) {
    layers.push({ kind: "rain", area: [0, 0, w, h], count: R(w * h / 260), len: [4, 9], slope: .28, cycles: 14, spread: 4, ramp: ["cl2", "cl3", "cl4"], seed: s0 + 170 });
    layers.push({ kind: "flash", at: [[.18, .04], [.71, .03]], area: [0, 0, w, h], tint: "lu0", amounts: [.14, .28, .42], strength: .8, only: ["sky", "cloudsHigh", "cloudsLow", "far0", "far1", "sea", "headland", "tower", "beach"].filter((id) => layers.some((L) => L.id === id)),
      bolt: { x: R(w * (c.landmarkSpot ? (c.landmarkSpot.x / w > .5 ? .22 : .78) : .3)), y0: 0, y1: hz - R(h * .02), color: "lu3", glow: "lu1", branch: 1, jag: 8 }, seed: s0 + 171 });
    return;
  }
  if (T.motes) layers.push({ kind: "particles", area: [0, hz, w, h - hz], count: 14, drift: [R(w * .35), -R(h * .02)], wobble: 3, bob: 2, ramp: [T.motes, "lu2"], cycles: 1, spread: 2, seed: s0 + 172 });
  if (spec.time === "night") layers.push({ kind: "mist", area: [-R(w * .15), R(h * .88), R(w * 1.3), R(h * .08)], count: 9, puffs: 5, r: [R(w * .06), R(w * .11)], drift: [R(w * .12), -2], tint: "md4", amounts: [.14, .28, .42], into: Object.keys(c.pal).filter((k) => /^(nr|md|st|fo|ink)/.test(k)).concat(["am1", "am2"]), alpha: .7, gain: 1, seed: s0 + 173 });
}
