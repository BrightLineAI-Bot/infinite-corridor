// Capture scenes, the painter's kit: the small builders every capture painting uses (capture-scene-art.ts, capture-scene-art-2.ts).
// Pure functions of their arguments; no DOM, no randomness.
const f = Object.freeze;
export const CAPTURE_VIEW = f({ w: 180, h: 320 });
// A vertical bob as keys of absolute y about `base` ([[t, dy], ...]).
export const bobY = (base, offs) => offs.map(([t, dy]) => ({ t, y: base + dy }));
// Keys that hold an invisible shape until `t`, then show it at once (a pop, a reveal).
export const showAt = (t, k = .01) => [{ t: 0, alpha: 0 }, { t: Math.max(0, t - k), alpha: 0 }, { t, alpha: 1 }];
// Keys that show a shape from `t0` to `t1` only.
export const showBetween = (t0, t1) => [{ t: 0, alpha: 0 }, { t: Math.max(0, t0 - .01), alpha: 0 }, { t: t0, alpha: 1 }, { t: t1, alpha: 1 }, { t: t1 + .01, alpha: 0 }];
// ------------------------------------------------------------------ small builders
export const ell = (cx, cy, rx, ry, n = 18, turn = 0) => Array.from({ length: n }, (_, i) => { const t = turn + i / n * Math.PI * 2; return [+(cx + Math.cos(t) * rx).toFixed(2), +(cy + Math.sin(t) * ry).toFixed(2)]; });
// An almond (an eye, a leaf): pointed at both ends.
export const almond = (rx, ry, n = 16) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, k = Math.abs(Math.sin(t)) ** .6; return [+(Math.cos(t) * rx).toFixed(2), +(Math.sin(t) * ry * k).toFixed(2)]; });
// Keys that rock a value about its rest: n swings of `amp` from t0 to t1 (a tree in a gust, a tail, a heaving flank).
export function rock(name, base, amp, t0, t1, n, settle = true) {
  const out = [{ t: t0, [name]: base }];
  for (let i = 1; i <= n; i++) out.push({ t: +(t0 + (t1 - t0) * i / (n + (settle ? 1 : 0))).toFixed(3), [name]: +(base + amp * (i % 2 ? 1 : -1) * (settle ? 1 - (i - 1) / (n + 1) * .5 : 1)).toFixed(3) });
  if (settle) out.push({ t: t1, [name]: base });
  return out;
}
// Merge key lists (several values keyed at once) into one list sorted by time; keys at the same time merge.
export function keys(...lists) {
  const m = new Map(); for (const L of lists) for (const k of L) m.set(k.t, { ...(m.get(k.t) || {}), ...k });
  return [...m.values()].sort((a, b) => a.t - b.t);
}
// A band along a polyline [[x, y], ...], `w0` wide at its start and `w1` at its end (a tail, a neck, an arm, a trunk).
export function band(pts, w0, w1 = w0) {
  const L = [], Rt = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, k = n > 1 ? i / (n - 1) : 0, hw = (w0 + (w1 - w0) * k) / 2;
    L.push([+(pts[i][0] - dy / d * hw).toFixed(2), +(pts[i][1] + dx / d * hw).toFixed(2)]); Rt.push([+(pts[i][0] + dy / d * hw).toFixed(2), +(pts[i][1] - dx / d * hw).toFixed(2)]);
  }
  return L.concat(Rt.reverse());
}
// Points moved by (dx, dy) and scaled by k about the origin (a shape's parts laid about its place).
export const shift = (pts, dx, dy, k = 1) => pts.map(([x, y]) => [+(x * k + dx).toFixed(2), +(y * k + dy).toFixed(2)]);
// A bat-like wing about its shoulder (0, 0): `span` long, `dir` 1 to the right, -1 to the left. The arm runs out and up to the wrist;
// `fingers` bones fan from the wrist, the membrane scalloped between their tips back to the flank.
export function wing(span, dir, fill, bone, { lift = .55, fingers = 3, droop = .45 } = {}) {
  const P = (x, y) => [+(dir * x * span).toFixed(2), +(y * span).toFixed(2)], elbow = P(.3, -lift * .62), wrist = P(.56, -lift);
  // the finger tips fan from up-and-out round to down-and-back; the membrane is scalloped deep between them
  const tips = Array.from({ length: fingers + 1 }, (_, i) => { const k = i / fingers, a = -1.15 + k * (1.55 + droop); return P(.56 + Math.cos(a) * (.5 - k * .12), -lift + Math.sin(a) * .5 + k * lift * .55); });
  const membrane = [[0, 0], elbow, wrist, tips[0]], panels = [];
  for (let i = 1; i < tips.length; i++) { const a = tips[i - 1], b = tips[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, wx = wrist[0] - mx, wy = wrist[1] - my, sc = [+(mx + wx * .3).toFixed(2), +(my + wy * .3).toFixed(2)];
    membrane.push(sc, b); panels.push([wrist, a, sc, b]); }
  membrane.push(P(.1, .24));
  return { membrane, panels, bones: [[[0, 0], elbow, wrist], ...tips.map((t) => [wrist, t])], fill, bone };
}
export const wingShapes = (W, x, y, rotKeys, extra = {}, fill2 = null) => [
  { shape: "poly", points: W.membrane, x, y, fill: W.fill, stroke: W.bone, keys: rotKeys, ...extra },
  ...(fill2 ? W.panels.filter((_, i) => i % 2).map((pp) => ({ shape: "poly", points: pp, x, y, fill: fill2, keys: rotKeys, ...extra })) : []),
  ...W.bones.map((b) => ({ shape: "poly", open: true, points: b, x, y, stroke: W.bone, keys: rotKeys, ...extra })),
];
// A body part with volume: its dark shape, then a lighter inner shape pulled toward the light (`toward`: [x, y] pixels), so a flat
// polygon reads as a rounded mass lit from one side. `k`: how much of the shape the lit part covers.
export function vol(pts, dark, lit, { toward = [0, -2], k = .78, stroke = "ink", keys: kk = [], x = 0, y = 0, alpha } = {}) {
  let cx = 0, cy = 0; for (const [px, py] of pts) { cx += px; cy += py; } cx /= pts.length; cy /= pts.length;
  const inner = pts.map(([px, py]) => [+(cx + (px - cx) * k + toward[0]).toFixed(2), +(cy + (py - cy) * k + toward[1]).toFixed(2)]);
  const extra = alpha == null ? {} : { alpha };
  return [{ shape: "poly", points: pts, x, y, fill: dark, stroke, keys: kk, ...extra }, { shape: "poly", points: inner, x, y, fill: lit, keys: kk, ...extra }];
}
// A vector layer drawn in plain screen pixels (no tilt), in an `area` so its repaint is bounded.
export const plane = (id, area, shapes, extra = {}) => ({ id, kind: "vector", area, view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes, ...extra });
// A rock mass with sensible defaults.
export const rockMass = (id, points, ramp, extra = {}) => ({ id, kind: "mass", points, ramp, value: .35, texture: .3, texScale: [5, 7], lit: .35, light: [.4, -1], jag: 1.6, ...extra });
// The name, last: tracked capitals on a soft band near the foot of the frame.
export const NAME_STYLE = { band: .6, track: 1, size: 1 };
export function nameCaption(text, at, y = 290) { return { text: text.toUpperCase(), at, y, style: "name" }; }
// A capture sequence: the 180x320 frame, the scenes it paints from, its shots, a fade out.
export function seqOf(id, title, scenes, shots, { color = "tx", shadow = "ink", end = { kind: "fade", duration: 800 } } = {}) {
  return { id: `capture:${id}`, title, ...CAPTURE_VIEW, scenes, caption: { color, shadow, band: .55 }, captionStyles: { name: { color, shadow, ...NAME_STYLE } }, end, shots };
}


// The Triceratops facing right, feet on y 0, in the game's colours (triceratops-render.ts TRI_ART: a yellow hide, a darker back, a pale
// belly, an orange shield frill edged with pale knobs, ivory horns, a dark hooked beak, a round bright eye). `k`: its form (0 the
// hatchling: a big round head, a small frill, nub horns, short legs; 1 young; 2 grown). `head`: the head's turn keys about the neck
// (it nods, sniffs, bellows); `step`: the legs' swing keys.
export function triShapes(k, head = [], step = []) {
  const S = (pts, fill, stroke = "tr0", kk = []) => ({ shape: "poly", points: pts, fill, stroke, keys: kk });
  const hs = [1.45, 1.1, 1][k], horn = [.1, .6, 1][k], frill = [.55, .8, 1][k], leg = [.75, .9, 1][k];
  const px = 20, py = -30; // the neck: the head turns about it
  const legF = step.map((q) => ({ t: q.t, rot: q.rot })), legB = step.map((q) => ({ t: q.t, rot: -q.rot }));
  const limb = (x, y, len, w0, w1, kk, fill) => ({ shape: "poly", points: band([[0, 0], [1.5, len * .5], [0, len]], w0, w1), x, y, fill, stroke: "tr0", keys: kk });
  const L = 16 * leg, top = -14 - (16 - L);
  const H = (pts, fill, stroke = "tr0") => ({ shape: "poly", points: pts.map(([x, y]) => [+(x * hs).toFixed(2), +(y * hs).toFixed(2)]), x: px, y: top - 14, fill, stroke, keys: head });
  const knobs = Array.from({ length: 7 }, (_, i) => { const a = -2.5 + i * .42, r = 17 * frill; return H([[Math.cos(a) * r - 1.4, Math.sin(a) * r - 6], [Math.cos(a) * (r + 2.6), Math.sin(a) * (r + 2.6) - 6], [Math.cos(a) * r + 1.4, Math.sin(a) * r - 6]], "be", "tr1"); });
  return [
    limb(-20, top - 4, L + 4, 11, 8, legB, "tr1"), limb(12, top - 2, L + 2, 9, 7, legF, "tr1"),
    S(band([[-32, top - 12], [-46, top - 10], [-60, top - 4]], 11, 2), "tr2"),
    ...vol([[-36, top - 14], [-30, top - 25], [-14, top - 31], [4, top - 31], [17, top - 25], [23, top - 15], [20, top - 4], [6, top + 1], [-18, top + 1], [-33, top - 5]], "tr2", "tr3", { toward: [-1, -3], k: .74, stroke: "tr0" }),
    S([[-26, top - 2], [-4, top + 1], [14, top - 1], [19, top - 7], [6, top - 3], [-18, top - 3]], "be", null),
    S([[-24, top - 25], [-10, top - 30], [6, top - 29], [-6, top - 27]], "tr1", null),
    ...[-22, -14, -6, 2, 10].map((x, i) => S([[x, top - 28 + (i === 0 ? 3 : 0)], [x + 3, top - 29], [x + 4, top - 8], [x + 1, top - 7]], "tr1", null)),
    limb(-24, top - 6, L + 6, 13, 9, legF, "tr2"), limb(16, top - 4, L + 4, 10, 8, legB, "tr2"),
    ...[-24, 16].map((x) => S([[x - 5, 0], [x - 5, -2], [x + 6, -2], [x + 7, 0]], "tr1")),
    // the shield frill behind the head, edged with knobs
    ...knobs,
    H(Array.from({ length: 10 }, (_, i) => { const a = -2.6 + i * .34, r = 17 * frill; return [+(Math.cos(a) * r).toFixed(2), +(Math.sin(a) * r - 6).toFixed(2)]; }).concat([[4, 2], [-4, 4]]), "fr", "tr0"),
    H(Array.from({ length: 8 }, (_, i) => { const a = -2.5 + i * .36, r = 12 * frill; return [+(Math.cos(a) * r).toFixed(2), +(Math.sin(a) * r - 6).toFixed(2)]; }).concat([[3, 0], [-3, 2]]), "fr1", null),
    H(ell(-3 * frill, -14 * frill, 3.4 * frill, 2.6 * frill, 10), "fr", null), H(ell(3 * frill, -10 * frill, 2.6 * frill, 2 * frill, 10), "fr", null),
    // the skull, the beak, the horns, the eye
    H([[-2, -6], [8, -10], [18, -8], [26, -2], [27, 4], [18, 7], [6, 7], [-2, 3]], "tr3"),
    H([[18, 6], [26, 4], [27, 1], [31, 4], [27, 9], [20, 9]], "tr2"),
    H([[26, -1], [32, 2], [30, 6], [26, 5]], "bk", "tr0"),
    H([[20, -6], [22 + 2 * horn, -8 - 6 * horn], [24, -4]], "hn", "hn0"),
    H(band([[10, -8], [12 + 8 * horn, -12 - 10 * horn], [18 + 14 * horn, -14 - 14 * horn]], 4, .8), "hn", "hn0"),
    H(band([[6, -7], [8 + 7 * horn, -11 - 9 * horn], [13 + 12 * horn, -13 - 12 * horn]], 3.4, .8), "hn0", "tr0"),
    H(ell(12, -3, k ? 1.6 : 2.4, k ? 1.6 : 2.6, 10), "ew", "tr0"),
    H(ell(12.6, -3, k ? .8 : 1.3, k ? .9 : 1.4, 8), "ey", null),
  ];
}
// Recolour shapes through a map of palette names (a silhouette against the sun).
export const tone = (shapes, map) => shapes.map((q) => ({ ...q, fill: q.fill && (map[q.fill] ?? q.fill), stroke: q.stroke && (map[q.stroke] ?? q.stroke) }));
