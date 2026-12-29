// Omnividence (Tim, 2026-12-29): the Infinite Trio's eighth Flatland passage as a drawn story scene. When the green
// crystal recites it (infinite-trio.ts hearTrioCrystal), scenes.ts plays this in place of the plain recitation; it
// replays from the Reciter's Tome under the Infinite Trio and from the Chronicle.
//
//   1  plane    0.0–4.5   Flatland from above: a sheet of luminous-edged figures, the Square among them, and beside it a
//                         circle that grows and shrinks as something passes through the plane.
//   2  rise     4.5–10.5  The Square rises out of the plane and becomes a cube; a pale sphere rises with it.
//   3  behold  10.5–15.5  The view pulls back and up: the plane opens out below into the Corridor, its rings of sections
//                         running on to the horizon. "Behold, I am become as a God." Lines streak across; the image tears.
//   4  cut     15.5–18.0  Three brief white frames, 0.8 s apart, intercutting the ascent with the Wayfarer before a void.
//   5–12       18.0–64.5  The Wayfarer stands before the dark with her lantern. Her lines (the Square's, carried over)
//                         sit low, near her, in the game's own face and a warm colour; the dark answers in a wide-tracked
//                         serif, ice-violet, letter by letter out of the black, high in the void. Then a hold, and black.
//
// No speaker is ever named on screen: who speaks is in how the words look and where they sit. The Square's lines take
// her style and the Sphere is drawn in the void's colour, so the cut reads as one conversation passing to her.
//
// Photosensitivity: at most BEHOLD.flash.at.length (3) white frames in the whole scene, each BEHOLD.flash.len long and
// below full white, never more than two in any second. Reduced motion (or Safe Mode): no flashes, no streaks, no
// tears, no drift; each shot is held as a still and joined by slow dips through black; the words keep their timing.
//
// Mobile: drawn in device pixels on the story canvas by the story painter (pixel-story.ts createDrawnPainter, on the
// main loop's clock, so pause, background and resume hold it exactly). Gradients are made once per painter, in unit
// space, and placed with transforms; text is laid out once per canvas size; per frame it only projects numbers into
// fixed scratch arrays. Pure: no DOM at import.

const TAU = Math.PI * 2;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, t) => { if (t <= a) return 0; if (t >= b) return 1; const x = (t - a) / (b - a); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

export const BEHOLD_SCENE_ID = "trio-behold";
// The shots (ms) with their screen-reader captions (shown to no one sighted: the picture and its words carry the scene).
const SHOTS = Object.freeze([
  Object.freeze({ id: "plane", ms: 4500, caption: "A flat world of glowing lines and shapes. Beside a square, a circle grows, and shrinks." }),
  Object.freeze({ id: "rise", ms: 6000, caption: "The square rises out of the plane and becomes a cube. A pale sphere rises with it." }),
  Object.freeze({ id: "behold", ms: 5000, caption: "Far below, the plane opens out into rings upon rings of the Corridor. Lines streak across the sky." }),
  Object.freeze({ id: "cut", ms: 2500, caption: "Brief white frames: the cube, and a lone figure with a lantern before a darkness." }),
  Object.freeze({ id: "wise", ms: 6000, caption: "The figure with the lantern speaks into the dark." }),
  Object.freeze({ id: "scorn", ms: 8500, caption: "The dark answers." }),
  Object.freeze({ id: "wrong", ms: 3500, caption: "The dark answers." }),
  Object.freeze({ id: "ask", ms: 4000, caption: "The figure with the lantern asks." }),
  Object.freeze({ id: "know", ms: 9000, caption: "The dark answers." }),
  Object.freeze({ id: "loving", ms: 7000, caption: "The dark answers." }),
  Object.freeze({ id: "divine", ms: 5000, caption: "The dark answers." }),
  Object.freeze({ id: "hold", ms: 3500, caption: "The figure stands with her lantern before the dark. It fades." }),
]);
const START = {}; { let s = 0; for (const q of SHOTS) { START[q.id] = s / 1000; s += q.ms; } START.end = s / 1000; }
const CUT = START.cut;

// The words, in order. `voice`: "near" is the one who sees (the Square, then the Wayfarer), "void" the one who answers.
// `at`: [shown, gone] in scene seconds. `size`: times the voice's type size. Quotation marks are dropped on screen.
const LINES = Object.freeze([
  Object.freeze({ id: "awestruck", voice: "near", at: [5.4, 10.3], size: 1, text: "Awestruck at the sight of the mysteries of the earth, thus unveiled before my unworthy eye, I said to my Companion," }),
  Object.freeze({ id: "behold", voice: "near", at: [10.9, 15.6], size: 1.32, text: "Behold, I am become as a God." }),
  Object.freeze({ id: "wise", voice: "near", at: [18.4, 23.8], size: 1, text: "For the wise men in our country say that to see all things, or as they express it, OMNIVIDENCE, is the attribute of God alone." }),
  Object.freeze({ id: "indeed", voice: "void", at: [24.3, 32.3], size: 1, text: "Is it so indeed? Then the very pick-pockets and cut-throats of my country are to be worshipped by your wise men as being Gods: for there is not one of them that does not see as much as you see now." }),
  Object.freeze({ id: "wrong", voice: "void", at: [32.7, 35.8], size: 1, text: "But trust me, your wise men are wrong." }),
  Object.freeze({ id: "others", voice: "near", at: [36.2, 39.8], size: 1, text: "Then is omnividence the attribute of others besides Gods?" }),
  Object.freeze({ id: "know", voice: "void", at: [40.2, 48.8], size: 1, text: "I do not know. But, if a pick-pocket or a cut-throat of our country can see everything that is in your country, surely that is no reason why the pick-pocket or cut-throat should be accepted by you as a God." }),
  Object.freeze({ id: "loving", voice: "void", at: [49.2, 55.8], size: 1, text: "This omnividence, as you call it—it is not a common word in Spaceland—does it make you more just, more merciful, less selfish, more loving?" }),
  Object.freeze({ id: "divine", voice: "void", at: [56.2, 63.0], size: 1, text: "Not in the least. Then how does it make you more divine?" }),
]);

// Look and pacing, as data.
export const BEHOLD = Object.freeze({
  id: BEHOLD_SCENE_ID,
  title: "Omnividence",
  shots: SHOTS, start: Object.freeze({ ...START }), seconds: START.end, lines: LINES,
  flash: Object.freeze({ at: Object.freeze([CUT, CUT + .8, CUT + 1.6]), len: .11, peak: .82 }), // at most 3, 0.8 s apart
  // The intercut around the cut (normal motion only): [from, to, what is shown]. Before CUT the world, after it the void.
  intercut: Object.freeze([Object.freeze([CUT - .95, CUT - .83, "void"]), Object.freeze([CUT, CUT + .8, "void"]), Object.freeze([CUT + .8, CUT + 1.6, "world"])]),
  // Reduced motion: the scene time each shot is held at (a still), joined by dips through black of `dip` seconds.
  stills: Object.freeze({ plane: 2.4, rise: 9.8, behold: 15.2, cut: 30, wise: 30, scorn: 30, wrong: 30, ask: 30, know: 30, loving: 30, divine: 30, hold: 30 }),
  dip: .9, crossfade: Object.freeze([CUT, CUT + 2.5]), fadeOut: 2,
  fps: 30, reducedFps: 15,
  colors: Object.freeze({ bg: "#030407", voidBg: "#020205", edge: "#a6f5cf", edgeGlow: "#3fbf88", face: "#2f9a6c", grid: "#3d8f6c", ring: "#d9a35a", light: "#ffd38a",
    sphere: "#d9d2ff", near: "#f3dcb4", voidInk: "#e6e1ff", voidGlow: "#7d6bff", title: "#8d929c", body: "#09090e", rim: "#8f84d8", lamp: "#ffcf7a", flash: "#f4f6ff", streak: "#e8fff4" }),
  type: Object.freeze({ near: .044, void: .043, title: .03, lead: 1.42, voidLead: 1.55, track: .07, wrap: .84, nearFont: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif', voidFont: 'Georgia, "Times New Roman", serif' }),
  world: Object.freeze({ figures: 11, lights: 120, rings: 26, section: 3, sphereR: .85 }),
  voidMotes: 40,
});

// ------------------------------------------------------------------ timing (pure; tests read these)
export function beholdShotAt(t) { let i = 0; while (i < SHOTS.length - 1 && t >= START[SHOTS[i + 1].id]) i++; return i; }
// The white of a flash at time t (0 none): never under reduced motion.
export function beholdFlash(t, reduced = false) {
  if (reduced) return 0;
  const FL = BEHOLD.flash; for (let i = 0; i < FL.at.length; i++) { const d = t - FL.at[i]; if (d >= 0 && d < FL.len) return FL.peak * (1 - d / FL.len); }
  return 0;
}
// What the frame shows: "world" (Flatland and the Corridor) or "void" (the Wayfarer before the dark). Under reduced
// motion the world gives way to the void by a slow crossfade (`mix` 0..1, the void's share), never by a hard cut.
export function beholdStage(t, reduced = false) {
  if (reduced) { const [a, b] = BEHOLD.crossfade, m = smooth(a, b, t); return m <= 0 ? "world" : m >= 1 ? "void" : "mix"; }
  const I = BEHOLD.intercut; for (let i = 0; i < I.length; i++) if (t >= I[i][0] && t < I[i][1]) return I[i][2];
  return t < CUT ? "world" : "void";
}

// ------------------------------------------------------------------ painter state
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Built once per painter: the inhabitants of the plane, the lights of the Corridor, the motes of the void, the streaks.
export function createBeholdState() {
  const r = seeded(1884), W = BEHOLD.world;
  const fig = { n: W.figures, x: new Float64Array(W.figures), y: new Float64Array(W.figures), sides: new Uint8Array(W.figures), size: new Float64Array(W.figures), rot: new Float64Array(W.figures), spin: new Float64Array(W.figures), vx: new Float64Array(W.figures), vy: new Float64Array(W.figures) };
  const SIDES = [2, 3, 3, 5, 6, 2, 4, 6, 3, 5, 2];
  for (let i = 0; i < fig.n; i++) { const a = r() * TAU, d = 1.6 + r() * 3.4; fig.x[i] = Math.cos(a) * d; fig.y[i] = Math.sin(a) * d; fig.sides[i] = SIDES[i % SIDES.length]; fig.size[i] = .28 + r() * .3; fig.rot[i] = r() * TAU; fig.spin[i] = (r() - .5) * .25; fig.vx[i] = (r() - .5) * .14; fig.vy[i] = (r() - .5) * .14; }
  const L = W.lights, S = W.section, lights = { n: L, x: new Float64Array(L), y: new Float64Array(L), ph: new Float64Array(L), k: new Float64Array(L) };
  for (let i = 0; i < L; i++) { let gx = 0, gy = 0; do { gx = Math.round((r() * 2 - 1) * 22); gy = Math.round((r() * 2 - 1) * 22); } while (Math.abs(gx) + Math.abs(gy) < 1); lights.x[i] = gx * S + (r() - .5) * S * .6; lights.y[i] = gy * S + (r() - .5) * S * .6; lights.ph[i] = r() * TAU; lights.k[i] = .4 + r() * .6; }
  const M = BEHOLD.voidMotes, motes = { n: M, x: new Float64Array(M), y: new Float64Array(M), s: new Float64Array(M), v: new Float64Array(M), ph: new Float64Array(M) };
  for (let i = 0; i < M; i++) { motes.x[i] = r(); motes.y[i] = r(); motes.s[i] = .5 + r(); motes.v[i] = .004 + r() * .01; motes.ph[i] = r() * TAU; }
  // Streaks across the screen after "Behold": [start, y (0..1), slope, seconds to cross, direction, dimension line?]
  const streaks = [];
  for (let i = 0; i < 9; i++) streaks.push([START.behold + .7 + i * .48 + r() * .2, .12 + r() * .76, (r() - .5) * .12, .38 + r() * .3, r() < .5 ? 1 : -1, i % 3 === 1 ? 1 : 0]);
  const tears = [[START.behold + 2.9, .56, .05, .03], [START.behold + 3.9, .37, .035, -.05], [START.behold + 4.6, .72, .07, .04]]; // [start, y, height, shift] (shares of the screen)
  return { fig, lights, motes, streaks, tears, grad: null, layout: null, scratch: { sx: new Float64Array(64), sy: new Float64Array(64), sz: new Float64Array(64), order: new Uint8Array(6), depth: new Float64Array(6) } };
}

// Gradients in unit space, made once per painter (placed each frame with setTransform).
function gradients(ctx) {
  const glow = (c0, c1) => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, c0); g.addColorStop(.35, c1); g.addColorStop(1, "rgba(0,0,0,0)"); return g; };
  const sphere = ctx.createRadialGradient(-.35, -.4, .05, 0, 0, 1); sphere.addColorStop(0, "#ffffff"); sphere.addColorStop(.35, "#cfc6ff"); sphere.addColorStop(.85, "#4a3f8a"); sphere.addColorStop(1, "rgba(40,30,90,0)");
  const band = ctx.createLinearGradient(0, 0, 0, 1); band.addColorStop(0, "rgba(0,0,0,0)"); band.addColorStop(.35, "rgba(1,1,4,.72)"); band.addColorStop(1, "rgba(1,1,4,.9)");
  const haze = ctx.createLinearGradient(0, 0, 0, 1); haze.addColorStop(0, "rgba(3,4,7,1)"); haze.addColorStop(.5, "rgba(3,4,7,.75)"); haze.addColorStop(1, "rgba(3,4,7,0)");
  const voidG = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); voidG.addColorStop(0, "rgba(46,34,92,.55)"); voidG.addColorStop(.45, "rgba(18,13,40,.35)"); voidG.addColorStop(1, "rgba(0,0,0,0)");
  const vignette = ctx.createRadialGradient(0, 0, .45, 0, 0, 1); vignette.addColorStop(0, "rgba(0,0,0,0)"); vignette.addColorStop(1, "rgba(0,0,0,.7)");
  const horizon = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); horizon.addColorStop(0, "rgba(255,206,140,.5)"); horizon.addColorStop(.4, "rgba(150,120,200,.18)"); horizon.addColorStop(1, "rgba(0,0,0,0)");
  return { horizon, refuge: glow("rgba(255,214,150,.9)", "rgba(255,170,80,.25)"), lamp: glow("rgba(255,214,140,.85)", "rgba(255,160,70,.18)"), green: glow("rgba(170,255,210,.5)", "rgba(60,190,130,.12)"), sphere, band, haze, voidG, vignette };
}

// ------------------------------------------------------------------ text layout (once per canvas size)
function layoutText(ctx, w, h) {
  const T = BEHOLD.type, out = { w, h, lines: [], title: null };
  const wrapWords = (text, font, max, track) => {
    ctx.font = font; const words = text.split(" "), rows = []; let row = "";
    const width = (s) => ctx.measureText(s).width + track * s.length;
    for (const wd of words) { const next = row ? `${row} ${wd}` : wd; if (row && width(next) > max) { rows.push(row); row = wd; } else row = next; }
    if (row) rows.push(row); return rows;
  };
  const letters = (rows, font, track, cx) => { // each row's single-character strings and their x, centred on cx
    ctx.font = font; return rows.map((row) => { const chars = row.split(""), xs = new Float64Array(chars.length); let x = 0; for (let i = 0; i < chars.length; i++) { xs[i] = x; x += ctx.measureText(chars[i]).width + track; } const off = cx - (x - track) / 2; for (let i = 0; i < xs.length; i++) xs[i] += off; return { chars, xs }; });
  };
  for (const L of LINES) {
    if (L.voice === "near") {
      const fs = Math.max(12, Math.round(w * T.near * L.size)), font = `${L.size > 1 ? "600 " : ""}${fs}px ${T.nearFont}`, rows = wrapWords(L.text, font, w * (L.size > 1 ? .94 : T.wrap), 0), lead = fs * T.lead;
      // Low, near the one who speaks: anchored to the foot of the screen (above the safe area).
      const bottom = h * .935, top = bottom - (rows.length - 1) * lead;
      out.lines.push({ L, fs, font, rows, lead, top, chars: null });
    } else {
      const fs = Math.max(12, Math.round(w * T.void * L.size)), font = `${fs}px ${T.voidFont}`, track = fs * T.track, rows = wrapWords(L.text, font, w * T.wrap, track), lead = fs * T.voidLead;
      const top = h * .1 + fs; // high in the void, centred
      let before = 0; const rowsL = letters(rows, font, track, w / 2), starts = rowsL.map((r) => { const s = before; before += r.chars.length; return s; });
      out.lines.push({ L, fs, font, rows, lead, top, chars: rowsL, starts, count: before });
    }
  }
  const tfs = Math.max(10, Math.round(w * T.title)), tfont = `${tfs}px ${T.nearFont}`;
  out.title = { fs: tfs, font: tfont, row: letters([BEHOLD.title.toUpperCase()], tfont, tfs * .5, w / 2)[0], y: h * .075 };
  return out;
}

// ------------------------------------------------------------------ the camera (module scratch: no allocation)
// Camera and projection results live on one object with double fields (written in place; module `let`s would box
// a new number on every write).
const V = { CX: .5, CY: .5, CZ: .5, SP: .5, CP: .5, YC: .5, YS: .5, F: .5, OX: .5, OY: .5, PX: .5, PY: .5, PZ: .5 };
const NEAR = .15;
function camera(w, h, t, extraLift) {
  const k1 = smooth(5.5, 10.5, t), k2 = smooth(START.behold, START.behold + 4.6, t), cube = cubeLift(t, extraLift) + .5;
  const pitch = lerp(lerp(1.32, .95, k1), .4, k2), dist = lerp(lerp(7.5, 10, k1), 24, k2) + Math.max(0, t - CUT) * 1.5;
  const tx = lerp(lerp(.7, .35, k1), 0, k2), ty = lerp(0, 10, k2), tz = lerp(lerp(0, cube, k1), 0, k2);
  const yaw = lerp(t * .012, .35, k2);
  V.YC = Math.cos(yaw); V.YS = Math.sin(yaw); V.SP = Math.sin(pitch); V.CP = Math.cos(pitch);
  V.CX = tx; V.CY = ty - dist * V.CP; V.CZ = tz + dist * V.SP;
  V.F = Math.min(w, h) * 1.6; V.OX = w / 2; V.OY = h * .46;
}
// Project a world point; false when behind the camera. Result in V.PX, V.PY (screen) and V.PZ (depth).
function project(x, y, z) {
  const rx = x * V.YC - y * V.YS - V.CX, ry = x * V.YS + y * V.YC - V.CY, rz = z - V.CZ;
  const zc = ry * V.CP - rz * V.SP; if (zc < NEAR) return false;
  const yc = ry * V.SP + rz * V.CP; V.PX = V.OX + V.F * rx / zc; V.PY = V.OY - V.F * yc / zc; V.PZ = zc; return true;
}
// A world segment, clipped at the near plane, added to the current path.
function segment(ctx, ax, ay, az, bx, by, bz) {
  const arx = ax * V.YC - ay * V.YS - V.CX, ary = ax * V.YS + ay * V.YC - V.CY, arz = az - V.CZ, brx = bx * V.YC - by * V.YS - V.CX, bry = bx * V.YS + by * V.YC - V.CY, brz = bz - V.CZ;
  let za = ary * V.CP - arz * V.SP, zb = bry * V.CP - brz * V.SP; if (za < NEAR && zb < NEAR) return;
  let xa = arx, ya = ary * V.SP + arz * V.CP, xb = brx, yb = bry * V.SP + brz * V.CP;
  if (za < NEAR) { const k = (NEAR - za) / (zb - za); xa += (xb - xa) * k; ya += (yb - ya) * k; za = NEAR; }
  else if (zb < NEAR) { const k = (NEAR - zb) / (za - zb); xb += (xa - xb) * k; yb += (ya - yb) * k; zb = NEAR; }
  ctx.moveTo(V.OX + V.F * xa / za, V.OY - V.F * ya / za); ctx.lineTo(V.OX + V.F * xb / zb, V.OY - V.F * yb / zb);
}
function cubeLift(t, extra = 0) { return 2.1 * smooth(7, 10.3, t) + extra; }
function cubeExtrude(t) { return smooth(5.2, 7.6, t); }
function sphereZ(t) { // the Sphere's centre: through the plane downward in the opening, then up beside the rising cube
  const R = BEHOLD.world.sphereR;
  if (t < START.rise) return lerp(R * 1.05, -R * 1.05, smooth(.5, 4.2, t));
  return lerp(-R * 1.05, 2.9, smooth(START.rise + .3, 10.2, t));
}

// ------------------------------------------------------------------ the world: Flatland, the cube, the Corridor
function drawWorld(ctx, t, w, h, st, reduced, extraLift) {
  const C = BEHOLD.colors, G = st.grad, W = BEHOLD.world, S = W.section, sc = st.scratch;
  camera(w, h, t, extraLift);
  ctx.globalAlpha = 1; ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
  const reveal = smooth(START.behold, START.behold + 4, t), lw = Math.max(1, w / 520);
  // The sheet: a fine grid near the Square, giving way to the Corridor's grid of sections as the view pulls back.
  ctx.strokeStyle = C.grid; ctx.lineWidth = lw;
  ctx.globalAlpha = .2 * (1 - reveal * .85); ctx.beginPath(); for (let i = -9; i <= 9; i++) { segment(ctx, i, -9, 0, i, 9, 0); segment(ctx, -9, i, 0, 9, i, 0); } ctx.stroke();
  if (reveal > 0) {
    const R = W.rings * S;
    ctx.globalAlpha = .16 * reveal; ctx.beginPath(); for (let i = -W.rings; i <= W.rings; i++) { const x = (i + .5) * S; segment(ctx, x, -R, 0, x, R, 0); segment(ctx, -R, x, 0, R, x, 0); } ctx.stroke();
    // The rings of the Corridor (sections the same number of steps from the Refuge): a slow wave of light runs outward.
    ctx.strokeStyle = C.ring; ctx.lineWidth = lw * 2;
    const wave = (t - START.behold) * 3.2;
    for (let k = 1; k <= W.rings; k++) {
      const r = k * S, d = k - wave, a = reveal * (.2 + .8 * Math.exp(-d * d / 4)) * (1 - k / (W.rings + 6));
      if (a < .01) continue; ctx.globalAlpha = a; ctx.beginPath(); segment(ctx, r, 0, 0, 0, r, 0); segment(ctx, 0, r, 0, -r, 0, 0); segment(ctx, -r, 0, 0, 0, -r, 0); segment(ctx, 0, -r, 0, r, 0, 0); ctx.stroke();
    }
    // Lights in the sections: lamps, windows, fires, too far to be anything else.
    ctx.fillStyle = C.light;
    for (let i = 0; i < st.lights.n; i++) {
      if (!project(st.lights.x[i], st.lights.y[i], 0)) continue;
      const s = Math.max(1.5, V.F * .13 / V.PZ * st.lights.k[i]), tw = reduced ? .8 : .55 + .45 * Math.sin(t * 2.1 + st.lights.ph[i]);
      ctx.globalAlpha = reveal * tw * Math.min(1, 12 / V.PZ + .25); ctx.fillRect(V.PX - s / 2, V.PY - s / 2, s, s);
    }
    // The horizon's haze, laid along wherever the far plane meets the sky.
    if (project(0, 400, 0)) { const hy = V.PY; ctx.globalAlpha = reveal; ctx.setTransform(w, 0, 0, h * .16, 0, hy - h * .08); ctx.fillStyle = G.haze; ctx.fillRect(0, -.5, 1, 1.5); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = C.bg; ctx.globalAlpha = 1; ctx.fillRect(0, 0, w, Math.max(0, hy - h * .08));
      ctx.globalAlpha = reveal * .8; ctx.setTransform(w * .9, 0, 0, h * .05, w / 2, hy); ctx.fillStyle = G.horizon; ctx.fillRect(-1, -1, 2, 2); ctx.setTransform(1, 0, 0, 1, 0, 0); } // and a far light along it, where the rings run out
    // The Refuge, under where the Square stood.
    if (project(0, 0, 0)) { const r = Math.min(w * .4, V.F * .9 / V.PZ); ctx.globalAlpha = reveal * .8; ctx.setTransform(r, 0, 0, r * .55, V.PX, V.PY); ctx.fillStyle = G.refuge; ctx.fillRect(-1, -1, 2, 2); ctx.setTransform(1, 0, 0, 1, 0, 0); }
  }
  // The inhabitants: luminous-edged figures moving on the sheet.
  ctx.strokeStyle = C.edge; ctx.lineCap = "round";
  for (let i = 0; i < st.fig.n; i++) {
    const tt = reduced ? 0 : t, fx = st.fig.x[i] + st.fig.vx[i] * tt, fy = st.fig.y[i] + st.fig.vy[i] * tt, n = st.fig.sides[i], s = st.fig.size[i], rot = st.fig.rot[i] + st.fig.spin[i] * tt;
    ctx.beginPath();
    if (n === 2) segment(ctx, fx - Math.cos(rot) * s, fy - Math.sin(rot) * s, 0, fx + Math.cos(rot) * s, fy + Math.sin(rot) * s, 0);
    else for (let k = 0; k < n; k++) { const a0 = rot + k / n * TAU, a1 = rot + (k + 1) / n * TAU; segment(ctx, fx + Math.cos(a0) * s, fy + Math.sin(a0) * s, 0, fx + Math.cos(a1) * s, fy + Math.sin(a1) * s, 0); }
    ctx.globalAlpha = .22 * (1 - reveal * .6); ctx.lineWidth = lw * 4; ctx.stroke(); ctx.globalAlpha = .85 * (1 - reveal * .5); ctx.lineWidth = lw * 1.3; ctx.stroke();
  }
  // The Sphere: in the plane only its section, a circle that grows and shrinks; above it, its body, in the void's colour.
  const R = W.sphereR, sz = sphereZ(t), sxw = 2.0, syw = .5;
  if (Math.abs(sz) < R) {
    const cr = Math.sqrt(R * R - sz * sz); ctx.strokeStyle = C.sphere; ctx.beginPath();
    for (let k = 0; k < 28; k++) { const a0 = k / 28 * TAU, a1 = (k + 1) / 28 * TAU; segment(ctx, sxw + Math.cos(a0) * cr, syw + Math.sin(a0) * cr, 0, sxw + Math.cos(a1) * cr, syw + Math.sin(a1) * cr, 0); }
    ctx.globalAlpha = .25; ctx.lineWidth = lw * 4; ctx.stroke(); ctx.globalAlpha = .95; ctx.lineWidth = lw * 1.4; ctx.stroke();
  }
  if (t >= START.rise && sz > -R && project(sxw, syw, sz)) {
    const r = V.F * R / V.PZ; ctx.globalAlpha = clamp01((sz + R) / (2 * R)) * .9; ctx.setTransform(r, 0, 0, r, V.PX, V.PY); ctx.fillStyle = G.sphere; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  // The Square, and the cube it becomes.
  const ext = cubeExtrude(t), lift = cubeLift(t, extraLift), spin = reduced ? .5 * smooth(6, 15, t) : .5 * smooth(6, 15, t) + Math.max(0, t - START.behold) * .04;
  const cs = Math.cos(spin), sn = Math.sin(spin), X = sc.sx, Y = sc.sy, Z = sc.sz;
  let behind = false;
  for (let v = 0; v < 8; v++) {
    const ux = (v & 1 ? .5 : -.5), uy = (v & 2 ? .5 : -.5), x = ux * cs - uy * sn, y = ux * sn + uy * cs, z = v & 4 ? lift + ext : lift;
    if (!project(x, y, z)) { behind = true; break; } X[v] = V.PX; Y[v] = V.PY; Z[v] = V.PZ;
  }
  if (lift > .05) { // where it stood: an empty square in the sheet
    ctx.strokeStyle = C.edge; ctx.globalAlpha = .35 * (1 - reveal * .5); ctx.lineWidth = lw; ctx.beginPath();
    for (let k = 0; k < 4; k++) { const a = TRACE[k], b = TRACE[k + 1]; const ax = (a & 1 ? .5 : -.5), ay = (a & 2 ? .5 : -.5), bx = (b & 1 ? .5 : -.5), by = (b & 2 ? .5 : -.5); segment(ctx, ax * cs - ay * sn, ax * sn + ay * cs, 0, bx * cs - by * sn, bx * sn + by * cs, 0); }
    ctx.stroke();
  }
  if (!behind) {
    // Dimension lines run up from its corners while it extrudes.
    const dim = smooth(4.8, 5.6, t) * (1 - smooth(8.5, 10, t));
    if (dim > 0 && !reduced) { ctx.strokeStyle = C.streak; ctx.lineWidth = lw; ctx.globalAlpha = .4 * dim; ctx.beginPath(); for (let v = 4; v < 8; v++) { ctx.moveTo(X[v], Y[v]); ctx.lineTo(X[v], Y[v] - h * .5 * dim); } ctx.stroke(); }
    // Faces back to front, translucent; then every edge.
    if (ext > .02) {
      const order = sc.order, depth = sc.depth;
      for (let f = 0; f < 6; f++) { const q = FACES[f]; depth[f] = (Z[q[0]] + Z[q[1]] + Z[q[2]] + Z[q[3]]) / 4; order[f] = f; }
      for (let i = 1; i < 6; i++) { const o = order[i]; let j = i - 1; while (j >= 0 && depth[order[j]] < depth[o]) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
      const glow = smooth(LINES[1].at[0], LINES[1].at[0] + .8, t) * (1 - smooth(CUT - .5, CUT + 2, t));
      ctx.fillStyle = C.face;
      for (let i = 0; i < 6; i++) { const q = FACES[order[i]]; ctx.globalAlpha = (.16 + .2 * glow) * ext; ctx.beginPath(); ctx.moveTo(X[q[0]], Y[q[0]]); ctx.lineTo(X[q[1]], Y[q[1]]); ctx.lineTo(X[q[2]], Y[q[2]]); ctx.lineTo(X[q[3]], Y[q[3]]); ctx.closePath(); ctx.fill(); }
    }
    ctx.strokeStyle = C.edge; ctx.beginPath();
    for (let e = 0; e < EDGES.length; e += 2) { const a = EDGES[e], b = EDGES[e + 1]; if (ext <= .02 && (a > 3 || b > 3)) continue; ctx.moveTo(X[a], Y[a]); ctx.lineTo(X[b], Y[b]); }
    ctx.globalAlpha = .3; ctx.lineWidth = lw * 5; ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = lw * 1.6; ctx.stroke();
  }
  // After "Behold": lines streak across, a band of scan lines runs down, and the image tears along a line or two.
  if (!reduced && t >= START.behold) {
    ctx.strokeStyle = C.streak; ctx.lineCap = "butt";
    for (let n = 0; n < st.streaks.length; n++) {
      const Q = st.streaks[n], s0 = Q[0], yy = Q[1], slope = Q[2], dur = Q[3], dir = Q[4], dimension = Q[5];
      const u = (t - s0) / dur; if (u < 0 || u > 1.6) continue;
      const head = dir > 0 ? lerp(-.1, 1.3, u) * w : lerp(1.1, -.3, u) * w, tail = head - dir * w * .55, y0 = yy * h, a = u > 1 ? 1 - (u - 1) / .6 : 1;
      ctx.globalAlpha = .18 * a; ctx.lineWidth = lw * 5; ctx.beginPath(); ctx.moveTo(tail, y0 + slope * (tail - w / 2)); ctx.lineTo(head, y0 + slope * (head - w / 2)); ctx.stroke();
      ctx.globalAlpha = .75 * a; ctx.lineWidth = lw; ctx.stroke();
      if (dimension) { const tk = h * .012; ctx.beginPath(); ctx.moveTo(tail, y0 + slope * (tail - w / 2) - tk); ctx.lineTo(tail, y0 + slope * (tail - w / 2) + tk); ctx.moveTo(head, y0 + slope * (head - w / 2) - tk); ctx.lineTo(head, y0 + slope * (head - w / 2) + tk); ctx.stroke(); }
    }
    const scan = smooth(START.behold + 1, START.behold + 1.6, t), bandY = ((t - START.behold) % 1.3) / 1.3 * h * 1.2 - h * .1;
    if (scan > 0) { ctx.fillStyle = C.streak; ctx.globalAlpha = .07 * scan; const step = Math.max(3, Math.round(h / 170)); for (let y = bandY; y < bandY + h * .16; y += step) ctx.fillRect(0, y, w, 1); }
    for (let n = 0; n < st.tears.length; n++) { const Q = st.tears[n], s0 = Q[0], yy = Q[1], hh = Q[2], dx = Q[3]; if (t < s0 || t > s0 + .14) continue; const y0 = Math.round(yy * h), bh = Math.max(1, Math.round(hh * h)); ctx.globalAlpha = 1; ctx.drawImage(ctx.canvas, 0, y0, w, bh, Math.round(dx * w), y0, w, bh); ctx.fillStyle = C.streak; ctx.globalAlpha = .6; ctx.fillRect(0, y0, w, Math.max(1, lw)); }
  }
  ctx.globalAlpha = 1; ctx.lineCap = "butt";
}
const FACES = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]];
const TRACE = [0, 1, 3, 2, 0];
const EDGES = [0, 1, 1, 3, 3, 2, 2, 0, 4, 5, 5, 7, 7, 6, 6, 4, 0, 4, 1, 5, 2, 6, 3, 7];

// ------------------------------------------------------------------ the void, and the Wayfarer before it
// Her figure is the pixel Wayfarer's (pixel-figures.ts wayfarerSprite, idle pose), drawn as smooth shapes in the same
// units: 34 tall, feet on the ground, facing right, hood, short cloak, the lantern held out and down.
const HOOD = [-3.4, 2.4, -1.2, .2, 1.8, 0, 3.8, 1.6, 4.8, 4.6, 4.2, 7.4, 1.6, 8.8, -2.4, 8.6, -4, 5.4];
const CLOAK = [-4.2, 8.6, 3.2, 8.4, 4.6, 12, 4.4, 18, 5.2, 24.4, -5.8, 25, -5.6, 18, -5, 12.5]; // index 10 is the hem's back corner
const LEGS = [-1.8, 1.6]; // the far foot behind, the near foot ahead (the sprite's idle stance)
function shape(ctx, pts, ox, top, u, hem) { ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) { const x = ox + (pts[i] + (i === 10 ? hem : 0)) * u, y = top + pts[i + 1] * u; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); }
function drawWayfarer(ctx, t, w, h, st, reduced) {
  const C = BEHOLD.colors, G = st.grad, H = h * .19, u = H / 34, ox = w * .3, feet = h * .68, top = feet - H;
  const sway = reduced ? 0 : Math.sin(t * 1.1), hem = -.2 - .3 * (.5 + .5 * sway), flick = reduced ? 1 : .9 + .1 * Math.sin(t * 13.7) * Math.sin(t * 5.3);
  const hx = ox + 8.2 * u, hy = top + 16.4 * u, lx = hx + (reduced ? 0 : sway * .4 * u), ly = hy + 1.5 * u;
  // The lantern's light on the ground around her feet, and its glow.
  ctx.globalAlpha = .55 * flick; ctx.setTransform(H * .9, 0, 0, H * .16, lx - H * .1, feet); ctx.fillStyle = G.lamp; ctx.fillRect(-1, -1, 2, 2);
  ctx.globalAlpha = .7 * flick; ctx.setTransform(H * .55, 0, 0, H * .55, lx, ly + 2 * u); ctx.fillRect(-1, -1, 2, 2); ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Legs, then cloak and hood as one silhouette, then the lantern arm; a cold rim from the void along her back and crown.
  ctx.globalAlpha = 1; ctx.fillStyle = C.body; ctx.strokeStyle = C.body; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.lineWidth = 2 * u; ctx.beginPath();
  for (let n = 0; n < 2; n++) { const fx = LEGS[n], kx = fx > 0 ? fx * .55 : fx * .4 - .6; ctx.moveTo(ox - .5 * u, top + 23 * u); ctx.lineTo(ox + kx * u, top + 28.4 * u); ctx.lineTo(ox + fx * u, feet - u * .5); }
  ctx.stroke();
  shape(ctx, CLOAK, ox, top, u, hem); ctx.fill(); ctx.lineWidth = u * .8; ctx.stroke(); shape(ctx, HOOD, ox, top, u, 0); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 1.8 * u; ctx.beginPath(); ctx.moveTo(ox + 2.6 * u, top + 10.6 * u); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = C.rim; ctx.globalAlpha = .55; ctx.lineWidth = Math.max(1, u * .45); ctx.beginPath();
  ctx.moveTo(ox + 1.8 * u, top); ctx.lineTo(ox - 1.2 * u, top + .2 * u); ctx.lineTo(ox - 3.4 * u, top + 2.4 * u); ctx.lineTo(ox - 4 * u, top + 5.4 * u); ctx.lineTo(ox - 4.2 * u, top + 8.6 * u); ctx.lineTo(ox - 5 * u, top + 12.5 * u); ctx.lineTo(ox - 5.6 * u, top + 18 * u); ctx.lineTo(ox + (-5.8 + hem) * u, top + 25 * u); ctx.stroke();
  // Lamplight catching the front of her hood and cloak.
  ctx.strokeStyle = C.lamp; ctx.globalAlpha = .25 * flick; ctx.lineWidth = Math.max(1, u * .6); ctx.beginPath(); ctx.moveTo(ox + 3.8 * u, top + 1.6 * u); ctx.lineTo(ox + 4.8 * u, top + 4.6 * u); ctx.lineTo(ox + 4.2 * u, top + 7.4 * u); ctx.moveTo(ox + 4.6 * u, top + 12 * u); ctx.lineTo(ox + 4.4 * u, top + 18 * u); ctx.lineTo(ox + 5.2 * u, top + 24.4 * u); ctx.stroke();
  // The lantern: bail, frame, flame.
  ctx.globalAlpha = 1; ctx.strokeStyle = "#5a3a1c"; ctx.lineWidth = Math.max(1, u * .5); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(lx, ly); ctx.stroke();
  ctx.fillStyle = "#3a2410"; ctx.fillRect(lx - 1.5 * u, ly, 3 * u, 4 * u); ctx.fillStyle = C.lamp; ctx.globalAlpha = flick; ctx.fillRect(lx - u, ly + .6 * u, 2 * u, 2.8 * u);
  ctx.globalAlpha = 1; ctx.lineCap = "butt";
}
function speaking(t) { let s = 0; for (let i = 0; i < LINES.length; i++) { const L = LINES[i]; if (L.voice === "void") s = Math.max(s, smooth(L.at[0] - .5, L.at[0] + 1, t) * (1 - smooth(L.at[1] - .8, L.at[1] + .4, t))); } return s; }
function drawVoid(ctx, t, w, h, st, reduced) {
  const C = BEHOLD.colors, G = st.grad;
  ctx.globalAlpha = 1; ctx.fillStyle = C.voidBg; ctx.fillRect(0, 0, w, h);
  // The dark has a depth: a faint, far cold light that grows a little when it answers.
  const sp = speaking(t), breath = reduced ? 0 : .05 * Math.sin(t * .7);
  ctx.globalAlpha = clamp01(.5 + .4 * sp + breath); ctx.setTransform(h * .8, 0, 0, h * .7, w * .62, h * .3); ctx.fillStyle = G.voidG; ctx.fillRect(-1, -1, 2, 2); ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Motes, drifting very slowly in toward the far light.
  ctx.fillStyle = C.sphere; const m = st.motes, ms = Math.max(1, w / 400);
  for (let i = 0; i < m.n; i++) {
    const k = reduced ? 0 : ((t * m.v[i]) % 1), x = lerp(m.x[i] * w, w * .62, k * .6), y = lerp(m.y[i] * h * .8, h * .3, k * .6), a = (reduced ? .5 : Math.sin(k * Math.PI)) * .25 * m.s[i];
    ctx.globalAlpha = a; ctx.fillRect(x, y, ms * m.s[i], ms * m.s[i]);
  }
  drawWayfarer(ctx, t, w, h, st, reduced);
  ctx.globalAlpha = 1; const dg = Math.sqrt(w * w + h * h) * .62; ctx.setTransform(dg, 0, 0, dg, w / 2, h / 2); ctx.fillStyle = G.vignette; ctx.fillRect(-1, -1, 2, 2); ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// ------------------------------------------------------------------ the words
function drawWords(ctx, t, w, h, st, reduced) {
  const C = BEHOLD.colors, G = st.grad, lay = st.layout;
  // The title, faint, over the opening.
  const ta = smooth(.4, 1.4, t) * (1 - smooth(3.4, 4.4, t));
  if (ta > 0) { const T = lay.title; ctx.font = T.font; ctx.textBaseline = "middle"; ctx.fillStyle = C.title; ctx.globalAlpha = ta * .85; for (let i = 0; i < T.row.chars.length; i++) ctx.fillText(T.row.chars[i], T.row.xs[i], T.y); }
  ctx.textBaseline = "alphabetic";
  for (let n = 0; n < lay.lines.length; n++) {
    const E = lay.lines[n], a = E.L.at[0], b = E.L.at[1]; if (t < a - .1 || t > b + .1) continue;
    const out = 1 - smooth(b - .6, b, t);
    if (E.L.voice === "near") {
      // The one who sees: the game's own face, warm, low; line by line, a reading pace.
      ctx.globalAlpha = .9 * smooth(a - .3, a + .3, t) * out; ctx.setTransform(w, 0, 0, h * .34, 0, h * .66); ctx.fillStyle = G.band; ctx.fillRect(0, 0, 1, 1); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = E.font; ctx.textAlign = "center"; ctx.fillStyle = C.near;
      const span = Math.min(.9, (b - a) * .4 / E.rows.length);
      for (let k = 0; k < E.rows.length; k++) { const s = a + k * span, al = smooth(s, s + .6, t) * out; if (al <= 0) continue; ctx.globalAlpha = al; ctx.fillText(E.rows[k], w / 2, E.top + k * E.lead + (reduced ? 0 : (1 - al) * E.fs * .25)); }
      ctx.textAlign = "start";
    } else {
      // The one who answers: a wide-tracked serif, ice-violet with a faint glow, letter by letter out of the black.
      ctx.font = E.font; ctx.lineWidth = Math.max(1, E.fs * .14); ctx.lineJoin = "round";
      const cps = Math.max(28, E.count / ((b - a) * .5)), t0 = a + .2;
      for (let k = 0; k < E.chars.length; k++) {
        const row = E.chars[k], y = E.top + k * E.lead;
        for (let i = 0; i < row.chars.length; i++) {
          const ch = row.chars[i]; if (ch === " ") continue;
          const at = t0 + (E.starts[k] + i) / cps, al = smooth(at, at + .5, t) * out; if (al <= 0) continue;
          const dy = reduced ? 0 : (1 - al) * E.fs * .4;
          ctx.globalAlpha = al * .3; ctx.strokeStyle = C.voidGlow; ctx.strokeText(ch, row.xs[i], y + dy);
          ctx.globalAlpha = al; ctx.fillStyle = C.voidInk; ctx.fillText(ch, row.xs[i], y + dy);
        }
      }
    }
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ one frame
// Paint scene time t (seconds) on a w×h canvas. `st` from createBeholdState; gradients and layout are made on first use
// (and the layout again when the size changes). Returns the flash drawn (0 when none), for the tests.
export function drawBehold(ctx, t, w, h, st, { reducedMotion = false } = {}) {
  if (!st.grad) st.grad = gradients(ctx);
  if (!st.layout || st.layout.w !== w || st.layout.h !== h) st.layout = layoutText(ctx, w, h);
  const C = BEHOLD.colors, reduced = !!reducedMotion;
  let dark = 0;
  if (reduced) {
    // A still per shot, joined by slow dips through black; the world gives way to the void by a long crossfade.
    const i = beholdShotAt(t), q = SHOTS[i], s0 = START[q.id], s1 = i + 1 < SHOTS.length ? START[SHOTS[i + 1].id] : START.end, still = BEHOLD.stills[q.id];
    const prevSame = i > 0 && BEHOLD.stills[SHOTS[i - 1].id] === still, nextSame = i + 1 < SHOTS.length && BEHOLD.stills[SHOTS[i + 1].id] === still;
    dark = Math.max(prevSame || i === 0 ? 0 : 1 - smooth(s0, s0 + BEHOLD.dip, t), nextSame || i + 1 >= SHOTS.length ? 0 : smooth(s1 - BEHOLD.dip, s1, t));
    const stage = beholdStage(t, true);
    if (stage !== "void") drawWorld(ctx, Math.min(still, START.behold + 4.7), w, h, st, true, 0);
    if (stage !== "world") { const m = smooth(BEHOLD.crossfade[0], BEHOLD.crossfade[1], t); if (m < 1) { ctx.globalAlpha = m; ctx.fillStyle = C.voidBg; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; } if (m > 0) { drawVoidAt(ctx, t, w, h, st, m); } }
  } else {
    const stage = beholdStage(t, false);
    if (stage === "world") drawWorld(ctx, t, w, h, st, false, t > CUT ? (t - CUT) * .9 : 0);
    else drawVoid(ctx, t, w, h, st, false);
  }
  if (dark > 0) { ctx.globalAlpha = dark; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  drawWords(ctx, t, w, h, st, reduced);
  const fade = smooth(START.end - BEHOLD.fadeOut, START.end, t) + (1 - smooth(0, .9, t));
  if (fade > 0) { ctx.globalAlpha = Math.min(1, fade); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  const flash = beholdFlash(t, reduced);
  if (flash > 0) { ctx.globalAlpha = flash; ctx.fillStyle = C.flash; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  return flash;
}
// The void drawn at a share `m` over what is already there (reduced motion's crossfade), without allocation.
function drawVoidAt(ctx, t, w, h, st, m) {
  if (m >= 1) { drawVoid(ctx, t, w, h, st, true); return; }
  const G = st.grad; // the caller has laid the dark over the world at share m; the far light, then her figure, ease in
  ctx.globalAlpha = .5 * m; ctx.setTransform(h * .8, 0, 0, h * .7, w * .62, h * .3); ctx.fillStyle = G.voidG; ctx.fillRect(-1, -1, 2, 2); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (m <= .35) { ctx.globalAlpha = 1; return; }
  drawWayfarer(ctx, t, w, h, st, true);
  ctx.globalAlpha = (1 - m) * .9; ctx.fillStyle = BEHOLD.colors.voidBg; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
}
// Every word the scene shows, in order (the tests check them against the book).
export function beholdScreenText() { return [BEHOLD.title, ...LINES.map((L) => L.text)]; }
