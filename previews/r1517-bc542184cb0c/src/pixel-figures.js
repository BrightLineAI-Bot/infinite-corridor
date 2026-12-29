// Figure sprites for living paintings (2026-12-08): the Wayfarer, a hooded stranger with a staff, and a stag, drawn by
// code at any height so one figure serves a far wide shot and a close one. Each comes back in the actor format of
// pixel-scene.ts: { anchor (the feet), poses: { walk: 4 frames, idle: 2, kneel / graze ... }, holds (the lantern's
// point per pose and frame), key, stride, speed, idleFps }. Frames are rows of characters: "#" body, "d" the far limbs
// (a shade apart, so the stride reads), "r" a sky-lit rim on the head and shoulders, "f"/"L"/"l" the lantern's frame,
// flame and glass, "w" the staff, "e" eyes in the dark of a hood, "a" antlers. A scene maps them to its palette with
// the actor layer's `key`. Pure and deterministic: the same arguments give the same rows. No DOM.

// ------------------------------------------------------------------ a tiny raster
function grid(w, h) { return Array.from({ length: h }, () => new Array(w).fill(".")); }
function put(G, x, y, ch) { x = Math.round(x); y = Math.round(y); if (y >= 0 && y < G.length && x >= 0 && x < G[0].length) G[y][x] = ch; }
function poly(G, pts, ch) {
  const xs = [];
  for (let y = 0; y < G.length; y++) {
    const cy = y + .5; xs.length = 0;
    for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= cy) !== (by <= cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax)); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - .5); x <= Math.floor(xs[k + 1] - .5); x++) put(G, x, y, ch);
  }
}
function line(G, x0, y0, x1, y1, ch, wd = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let s = 0; s <= n; s++) { const x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n; for (let k = 0; k < wd; k++) put(G, Math.floor(x) + k - Math.floor((wd - 1) / 2), y, ch); }
}
function blob(G, cx, cy, rx, ry, ch) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) put(G, x, y, ch);
  }
}
// A sky-lit rim: body pixels with open sky above (and, above `upTo`, behind) become "r".
function rim(G, upTo, back = true) {
  const H = G.length, W = G[0].length, body = (ch) => ch === "#";
  const marks = [];
  for (let y = 0; y < Math.min(H, upTo); y++) for (let x = 0; x < W; x++) {
    if (!body(G[y][x])) continue;
    if (y === 0 || G[y - 1][x] === "." || (back && (x === 0 || G[y][x - 1] === "."))) marks.push([x, y]);
  }
  for (const [x, y] of marks) G[y][x] = "r";
}
const rows = (G) => G.map((r) => r.join(""));
// Paint one frame with a painter function in units (u = height / 34) about an origin column `ox`; feet on the last row.
function frame(W, H, painter) { const G = grid(W, H); painter(G); return G; }

// ------------------------------------------------------------------ the Wayfarer: hood, short cloak, lantern held out
const STEP = [ // per walk frame: front foot, back foot (x in units), back foot lift, body lift, lantern swing, hem flare
  { f: 4.2, b: -4.2, lift: 0, up: 0, sw: 0, hem: -1.4 },
  { f: 1.4, b: -.8, lift: 1.4, up: 1, sw: .8, hem: -.4 },
  { f: 4.2, b: -4.2, lift: 0, up: 0, sw: 0, hem: -1.4 },
  { f: 1.4, b: -.8, lift: 1.4, up: 1, sw: -.8, hem: -.4 },
];
export function wayfarerSprite(H = 34, opts = {}) {
  const u = H / 34, W = Math.ceil(26 * u) + 2, ox = Math.round(10 * u), lantern = opts.lantern !== false, rimOn = opts.rim !== false;
  const X = (v) => ox + v * u, Y = (v) => v * u;
  const holds = { walk: [], idle: [], kneel: [], raise: [] };
  const lamp = (G, hx, hy, pose, swing) => {
    if (!lantern) return;
    const lw = Math.max(2, Math.round(3 * u)), lh = Math.max(2, Math.round(4 * u)), bail = Math.max(1, Math.round(1.5 * u));
    const lx = Math.round(hx + swing - lw / 2 + .5), ly = Math.round(hy + bail);
    line(G, hx, hy, hx + swing, ly - 1, "f");
    for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) {
      const edge = lw >= 3 && (i === 0 || i === lw - 1 || j === 0 || j === lh - 1);
      put(G, lx + i, ly + j, edge ? "f" : j >= lh - 2 && lh > 3 ? "l" : "L");
    }
    if (lw < 3) { put(G, lx, ly, "L"); put(G, lx + 1, ly, "L"); put(G, lx, ly + lh - 1, "l"); put(G, lx + 1, ly + lh - 1, "f"); }
    holds[pose].push([Math.round(lx + lw / 2 - .5 - ox), Math.round(ly + lh / 2) - (H - 1)]);
  };
  const body = (G, s, pose) => {
    const up = s.up && H >= 20 ? -1 : 0, y = (v) => Math.round(Y(v)) + up, hipY = 23, footY = H - 1;
    // legs (far leg first, a shade apart), drawn from the hips to the feet with a bent knee on the trailing leg
    const lw = Math.max(1, Math.round(2 * u));
    const leg = (fx, lift, ch) => { const kx = (fx > 0 ? fx * .55 : fx * .4 - .6), ky = 28.4 - lift * .5;
      line(G, X(-.5), y(hipY), X(kx), y(ky), ch, lw); line(G, X(kx), y(ky), X(fx), footY - Math.round(lift * u), ch, lw);
      if (H >= 16) put(G, X(fx) + Math.max(1, lw), footY - Math.round(lift * u), ch); };
    leg(s.b, s.lift, "d"); leg(s.f, 0, "#");
    // cloak: shoulders to a hem that flares back as the walker strides
    poly(G, [[X(-4.2), y(8.6)], [X(3.2), y(8.4)], [X(4.6), y(12)], [X(4.4), y(18)], [X(5.2), y(24.4)], [X(-5.8 + s.hem), y(25)], [X(-5.6), y(18)], [X(-5), y(12.5)]], "#");
    // in a wind from ahead, the cloak's trailing edge streams back from the shoulder in a loose flap (`flap`: how far)
    if (s.flap) poly(G, [[X(-4.4), y(9.4)], [X(-5.4 - s.flap * .55), y(14.5 + s.flap * .2)], [X(-6.2 - s.flap), y(19.5 - s.flap * .3)], [X(-6.4 - s.flap * .8), y(23.6 - s.flap * .4)], [X(-5.6 + s.hem), y(24.6)], [X(-5.2), y(15)]], "#");
    // hood with the face shadowed forward
    poly(G, [[X(-3.4), y(2.4)], [X(-1.2), y(.2)], [X(1.8), y(0)], [X(3.8), y(1.6)], [X(4.8), y(4.6)], [X(4.2), y(7.4)], [X(1.6), y(8.8)], [X(-2.4), y(8.6)], [X(-4), y(5.4)]], "#");
    // the lantern arm, reaching forward and down (or, raised, up and forward above the hood)
    const hx = pose === "raise" ? X(7.4) : X(8.2), hy = pose === "raise" ? y(2.6) : y(16.4);
    line(G, X(2.6), y(10.6), hx, hy, "#", Math.max(1, Math.round(1.8 * u)));
    if (rimOn) rim(G, Math.round(Y(14)));
    lamp(G, Math.round(hx), Math.round(hy), pose, Math.round(s.sw * u));
  };
  const walk = STEP.map((s) => rows(frame(W, H, (G) => body(G, s, "walk"))));
  // Standing in the wind (opts.wind: frames, 2026-12-29): the cloak's hem and trailing edge ripple back in a slow sway,
  // the lantern still; without it, the two-frame idle sway.
  const nw = Math.max(0, Math.min(6, opts.wind | 0)), ripple = (k) => .5 + .5 * Math.sin(k / nw * Math.PI * 2);
  const idle = nw ? Array.from({ length: nw }, (_, k) => rows(frame(W, H, (G) => body(G, { f: 1.6, b: -1.8, lift: 0, up: 0, sw: 0, hem: -1.2 - 1.4 * ripple(k), flap: 1.2 + 2 * ripple(k + .6) }, "idle"))))
    : [0, 1].map((k) => rows(frame(W, H, (G) => body(G, { f: 1.6, b: -1.8, lift: 0, up: 0, sw: k ? .7 : 0, hem: k ? -.6 : -.2 }, "idle"))));
  const raise = [0, 1].map((k) => rows(frame(W, H, (G) => body(G, { f: 1.6, b: -1.8, lift: 0, up: 0, sw: k ? .5 : 0, hem: -.3 }, "raise"))));
  const kneel = [rows(frame(W, H, (G) => {
    const dy = 7.5, y = (v) => Math.round(Y(v + dy)), footY = H - 1;
    poly(G, [[X(-4.4), y(8.8)], [X(3.4), y(8.6)], [X(5.6), y(13)], [X(7.4), Y(31)], [X(7.6), footY + 1], [X(-6.8), footY + 1], [X(-6.6), y(19)], [X(-5.6), y(12.5)]], "#");
    poly(G, [[X(-2.4), y(2.8)], [X(-.2), y(.8)], [X(2.6), y(.8)], [X(4.6), y(2.6)], [X(5.6), y(5.6)], [X(4.8), y(8.2)], [X(2.2), y(9.4)], [X(-1.6), y(9)], [X(-3.2), y(6)]], "#");
    line(G, X(3), y(11), X(9.4), footY - Math.round(5.5 * u), "#", Math.max(1, Math.round(1.8 * u)));
    if (rimOn) rim(G, Math.round(Y(14 + dy)));
    lamp(G, Math.round(X(9.4)), footY - Math.round(5.5 * u), "kneel", 0);
  }))];
  return { anchor: [ox, H - 1], poses: { walk, idle, kneel, raise }, holds, stride: Math.max(2, Math.round(3.4 * u)), speed: Math.round(15 * u + 4), idleFps: nw ? opts.windFps ?? 2.2 : 1.2,
    key: { "#": "ink", d: "ink", r: "ink", f: "am1", L: "am4", l: "am3" } };
}

// ------------------------------------------------------------------ the stranger: a tall pointed hood, a robe, a staff
export function strangerSprite(H = 36, opts = {}) {
  const u = H / 36, W = Math.ceil(24 * u) + 2, ox = Math.round(10 * u), rimOn = opts.rim !== false;
  const X = (v) => ox + v * u, Y = (v) => v * u;
  const body = (G, k, moving) => {
    const footY = H - 1, sw = moving ? [1.6, .4, -1.2, .4][k] : 0, staffX = 7.4 + (moving ? [1.2, .4, -.6, .4][k] : 0);
    // staff first (the hand covers it), taller than the stranger
    line(G, X(staffX), Y(-1.2), X(staffX + .6), footY, "w", Math.max(1, Math.round(1.2 * u)));
    if (H >= 20) put(G, X(staffX) - 1, Y(-1.2), "w");
    // feet peeking from the hem in turn
    if (moving) { const fx = [3.2, 1, -2.4, 1][k]; line(G, X(fx), footY, X(fx + 2.2), footY, k % 2 ? "#" : "d"); }
    // robe to the ground, hem swinging
    poly(G, [[X(-3.4), Y(10.4)], [X(3.2), Y(10.2)], [X(5.2), Y(16)], [X(5.6 + sw * .5), Y(26)], [X(6.4 + sw), footY + .4], [X(-6.6 + sw * .6), footY + .4], [X(-5.8), Y(26)], [X(-4.8), Y(16)]], "#");
    // the tall hood, its peak leaning back
    poly(G, [[X(-5.2), Y(0)], [X(-2.4), Y(1.6)], [X(1.6), Y(3)], [X(3.8), Y(6)], [X(4.2), Y(9.2)], [X(2.4), Y(11.4)], [X(-2.6), Y(11.4)], [X(-3.8), Y(7)]], "#");
    // the hand on the staff
    line(G, X(2), Y(13.5), X(staffX), Y(17.5), "#", Math.max(1, Math.round(1.8 * u)));
    if (rimOn) rim(G, Math.round(Y(16)));
    // two points of light in the dark of the hood
    if (H >= 18) { put(G, X(1.9), Y(7.6), "e"); if (H >= 28) put(G, X(3.1), Y(7.6), "e"); }
  };
  const walk = [0, 1, 2, 3].map((k) => rows(frame(W, H, (G) => body(G, k, true))));
  const idle = [0, 1].map((k) => rows(frame(W, H, (G) => { body(G, 0, false); if (k && H >= 18) put(G, X(1.9), Y(7.6), "#"); })));
  return { anchor: [ox, H - 1], poses: { walk, idle }, holds: {}, stride: Math.max(2, Math.round(3 * u)), speed: Math.round(12 * u + 3), idleFps: .7,
    key: { "#": "ink", d: "ink", r: "ink", w: "ink", e: "gl1" } };
}

// ------------------------------------------------------------------ a stag: four legs in a walking gait, antlers, grazing
const GAIT = [ // hoof x offsets (units) for: near fore, far fore, near hind, far hind
  [3, -2, -2.5, 2.5], [1, 0, -.5, .5], [-2, 3, 2.5, -2.5], [0, 1, .5, -.5],
];
export function stagSprite(H = 26, opts = {}) {
  const u = H / 32, W = Math.ceil(34 * u) + 2, ox = Math.round(16 * u), rimOn = opts.rim !== false;
  const X = (v) => ox + v * u, Y = (v) => (v + 6) * u;
  const body = (G, legs, headDown, tail) => {
    const footY = H - 1, lw = Math.max(1, Math.round(1.3 * u)), bodyY = 13.5;
    const leg = (hx, hy, off, ch) => { const kx = hx + off * .5 + (off < 0 ? .6 : -.2); line(G, X(hx), Y(hy), X(kx), Y(20.5), ch, lw); line(G, X(kx), Y(20.5), X(hx + off), footY, ch, lw); };
    leg(7.4, bodyY + 1.5, legs[1], "d"); leg(-7.2, bodyY + 1.5, legs[3], "d");
    // body: rump, a level back rising to the withers, a deep chest, the belly tucked
    poly(G, [[X(-11.4), Y(bodyY - 1.6)], [X(-8), Y(bodyY - 4)], [X(0), Y(bodyY - 3.8)], [X(6.4), Y(bodyY - 4.6)], [X(10.2), Y(bodyY - 1.4)], [X(9.6), Y(bodyY + 3.2)], [X(6), Y(bodyY + 4.2)], [X(-1), Y(bodyY + 3.4)], [X(-7.6), Y(bodyY + 4)], [X(-11), Y(bodyY + 2.4)]], "#");
    leg(7, bodyY + 2, legs[0], "#"); leg(-6.6, bodyY + 2, legs[2], "#");
    // tail
    line(G, X(-11), Y(bodyY - 1.6), X(-12 - tail * .6), Y(bodyY + .4 + tail), "#");
    const nx = headDown ? 13 : 12.8, ny = headDown ? 21.5 : 5.4;
    // antlers: a beam sweeping up and back, two tines forward; the far rack a little ahead. Turned when grazing.
    if (opts.antlers !== false) {
      const th = headDown ? 1.15 : 0, c = Math.cos(th), sn = Math.sin(th), ax = nx - .4, ay = ny - 1.4;
      const P = (dx, dy) => [X(ax + dx * c - dy * sn), Y(ay + dx * sn + dy * c)];
      const rack = (o) => { const pts = [[0, 0], [-1.8, -3.6], [-1.6, -7], [-.2, -9.4]].map(([x, y]) => P(x + o, y));
        for (let i = 0; i + 1 < pts.length; i++) line(G, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], "a");
        for (const [a2, b2] of [[[-1.6, -2.6], [1.4, -4.6]], [[-1.7, -5.8], [1.2, -7.8]]]) { const p0 = P(a2[0] + o, a2[1]), p1 = P(b2[0] + o, b2[1]); line(G, p0[0], p0[1], p1[0], p1[1], "a"); } };
      rack(-2.2); rack(0);
    }
    // neck and head (up, alert; or down, grazing)
        poly(G, [[X(4), Y(bodyY - 4.8)], [X(9.8), Y(bodyY - .4)], [X(nx + 1.2), Y(ny + 2.2)], [X(nx - 1.8), Y(ny - .2)]], "#");
    blob(G, X(nx + .2), Y(ny), 2.1 * u, 1.8 * u, "#");
    line(G, X(nx + .6), Y(ny + .4), X(nx + 3.8), Y(ny + (headDown ? 2 : 1.6)), "#", Math.max(1, Math.round(1.6 * u)));
    line(G, X(nx - 1), Y(ny - 1), X(nx - 2.6), Y(ny - 2.2), "#"); // ear
    if (rimOn) rim(G, Math.round(Y(bodyY)), false);
  };
  const walk = GAIT.map((g, k) => rows(frame(W, H, (G) => body(G, g, false, k % 2 ? .6 : 0))));
  const idle = [0, 1].map((k) => rows(frame(W, H, (G) => body(G, [1.2, -.6, -1, .6], false, k ? 1 : 0))));
  const graze = [0, 1].map((k) => rows(frame(W, H, (G) => body(G, [2, -.6, -1, .6], true, k ? .8 : 0))));
  return { anchor: [ox, H - 1], poses: { walk, idle, graze }, holds: {}, stride: Math.max(2, Math.round(3 * u)), speed: Math.round(13 * u + 3), idleFps: .8,
    key: { "#": "ink", d: "ink", r: "ink", a: "ink" } };
}

export const FIGURES = { wayfarer: wayfarerSprite, stranger: strangerSprite, beast: stagSprite };

// ------------------------------------------------------------------ the Watcher's marks (the sigil's meaning: watcher.ts)
// A pristine Watcher's tomb: a pale stele carrying the sigil (closed eyelid over the open eye, the slash, the tools).
export const TOMB = [
  ".......aaaaaaa.......",
  ".....aadcccccbaa.....",
  "....adccccccccbba....",
  "...adcccccccccccba...",
  "...adcccccccccccba...",
  "..adccccccccccccbba..",
  "..adgcccccccccccgba..",
  "..adcgcccccccccgcba..",
  "..adccggcccccggccba..",
  "..adccccgggggccccba..",
  "..adcccgccgccgcccba..",
  "..adcccccccccccccha..",
  "..adccccgggggchhhba..",
  "..adccggccGccggccba..",
  "..adcgcccGGGhccgcba..",
  "..adccggchGccggccba..",
  "..adcchhgggggccccba..",
  "..adchcccccccccccba..",
  "..ahhccccccccccccba..",
  "..adcccccccgcccccba..",
  "..adcccccggccccccba..",
  "..adcccccccgcccccba..",
  "..adcccccccgcccccba..",
  "..adccccccgccccccba..",
  "..adcccccccccccccba..",
  ".aaaaaaaaaaaaaaaaaaa.",
  ".adddcccccccccccbbba.",
  "aaaaaaaaaaaaaaaaaaaaa",
];

// The sigil alone, cut from the tomb's face: "g" the carved lines, "G" the eye, "h" the slash.
export const SIGIL = TOMB.slice(5, 24).map((row) => row.slice(4, 17).replace(/[^gGh]/g, "."));
