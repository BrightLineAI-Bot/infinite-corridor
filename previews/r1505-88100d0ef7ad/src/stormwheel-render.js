// The Stormwheel in the Standard View (2026-12-28 rework and Tim's follow-up): a ring of black storm cloud, 24 heaped puffs turning
// round a calm eye, lightning flickering inside them; in the eye, the Hailheart: the first design's six-pointed gem of blue ice turning
// on its axis, now cut like a jewel (a table, star and girdle facets, half-clear glass) with a storm inside it (a dark sky, cloud arms
// wheeling round a little bright eye, lightning), a cold halo round it, and six small cut-gem hailstones, two at a time joined to it by
// an arc of lightning. As it is broken it cracks, the cracks shining. Its pose is the shared one (stormwheel-rig.ts), so Close View agrees.
// The rework's moves: thunderheads (small black clouds sunk low, a rain curtain under each, a bolt from each), the debris in flight
// (stones, planks, branches tumbling down their lanes), the firewhirls (a tapered spiral of flame, embers climbing it), the Hailcage's
// column of hail, and bolts that fork as they land.
// On the ground (drawStormwheelGround): the storm's shade round the eye, rain streaks everywhere but the eye, the calm's pale rim, and
// the marks: the crackle under her before a Ground Strike or a thunderhead's bolt, the hail's targets, the funnel's circle, the shear's
// arrow of flattened grass, the cage's white circle, the kindling line, the debris lanes, the whirl's rising; the bursts, the fires
// burning where its lightning fell, scorch and ice; her Soak as drops round her feet, and the hail frozen round her legs.
// The storm as a system (stormwheel-hooks.ts stormFrontTick, game._storm): drawStormWeather lays the weather over the screen in a
// section under the storm (rain driven on the wind, gusts, hail, the sky darkened, lightning flashes; on the horizon toward the storm
// while its thunder carries), and drawStormAtlas puts its cloud on the Atlas. Eyewall, its Echo, is drawn by drawEyewall. In Close
// View's floor capture (opts.capture) the clouds and the heart are the 3D ones, so only the ground's part is painted. Drawing only;
// nothing here feeds back into the game. Colour strings are precomputed; no allocation per frame.
import { STORMWHEEL, STORMWHEEL_CAPS, STORM_FRONT, STORMWHEEL_ID, EYEWALL, isStormwheel } from "./stormwheel.js?v=r1505-88100d0ef7ad";
import { createStormwheelPose, stormwheelPose, STORMWHEEL_FORM } from "./stormwheel-rig.js?v=r1505-88100d0ef7ad";
import { stormwheelPoseDefaults, stormFrontCentre, stormFrontMemo } from "./stormwheel-moves.js?v=r1505-88100d0ef7ad";

const TAU = Math.PI * 2, U = STORMWHEEL, F = STORMWHEEL_FORM;
// An original palette: slate and soot for the cloud, steel-blue rain, ice blues and white for the heart, a pale gold-white for the bolts,
// ember orange for the fires.
export const STORMWHEEL_ART = Object.freeze({
  cloud: "#262c36", cloudMid: "#363e4c", cloudTop: "#626d80", cloudLight: "#a3afc2", cloudRim: "#11151b", heart: "#7fc4f2", heartDark: "#24578c", heartLight: "#d8f1ff", heartCore: "#ffffff",
  heartMid: "#4f97cf", heartEdge: "#0f2c4d", inner: "#243c5e", innerCloud: "#46597a", innerLight: "#a9bfdc", shard: "#bfe5ff", shardEdge: "#5a9ccc",
  hail: "#e6f6ff", hailEdge: "#6aa4cc", shade: "rgba(14,22,40,.42)", rain: "rgba(196,220,245,.8)", rim: "rgba(220,240,255,.55)", calm: "rgba(200,230,255,.08)",
  bolt: "#fff6d8", boltGlow: "rgba(190,220,255,.6)", grass: "rgba(236,246,220,.75)", soak: "#7fc0ff", eyewall: EYEWALL.color, funnel: "rgba(52,60,74,.85)", funnelEdge: "rgba(150,165,185,.7)",
  thunder: "#191d25", thunderTop: "#394150", thunderLight: "#6d7a90",
  fire: "#ff8a2a", fireCore: "#ffe28a", fireDeep: "#c8361c", scorch: "rgba(30,18,12,.45)", ember: "#ffb04a", rock: "#7d7f86", rockDark: "#4b4d54", plank: "#8a5a32", plankDark: "#5c3a1e", leaf: "#6f8a3a",
});
export const STORMWHEEL_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const A = STORMWHEEL_ART, D = STORMWHEEL_DANGER;
const ramp = (rgb) => Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${rgb},${(i / 10).toFixed(2)})`));
const ICE = ramp("150,210,255"), WHITE = ramp("246,252,255"), GREY = ramp("120,132,150"), GLOW = ramp("255,240,200"), FIRE = ramp("255,138,42"), EMBER = ramp("255,214,120"), DARK = ramp("10,14,24"), SMOKE = ramp("60,56,58"), BLUE = ramp("120,190,255");
const rp = (R, k) => R[Math.max(0, Math.min(10, Math.round(k * 10)))];
// the crystal's facets, dark to light (a facet's shade by how it faces the light)
const FACET = Object.freeze(["#10304f", "#1c4a78", "#2c679e", "#4688c2", "#6aa9dc", "#9ccdf2", "#d4efff"]);
const facet = (lit) => FACET[Math.max(0, Math.min(FACET.length - 1, Math.round((lit + 1) / 2 * (FACET.length - 1))))];
export const STORMWHEEL_VIEW = Object.freeze({ lift: .55, portrait: .3, reach: 5, slant: .35, streak: .7, thin: .3, cloudAlpha: .92,
  // the Hailheart (the first design's gem, cut like a jewel): its height (of its width), the table facet (of its radius), how clear
  // its glass is, the storm inside (its turn, radians a second; cloud puffs round its eye)
  gem: Object.freeze({ tall: 1.2, table: .5, glass: .55, swirl: 1.3, puffs: 6 }),
  // a hailstone (release 1503: glass, matching the heart's half-clear look): its body's faint tint behind the glass (`body`), its
  // facets at `glass` (the heart's), its table clearest (`table`), its cut's lit edges (`edge`, white) round a pale rim (`rim`)
  hail: Object.freeze({ body: .18, glass: .55, table: .3, edge: .6, rim: .9 }),
  whirl: Object.freeze({ height: 4.4, bands: 6, embers: 12 }), cloud: Object.freeze({ lobes: 4 }) });
const ZK = STORMWHEEL_VIEW.lift, POSE = createStormwheelPose(), GPOSE = createStormwheelPose(), SX = { x: 0, y: 0 };
let S_ = 1, OX = 0, OY = 0; const FLY = { x: 0, y: 0, z: 0 };
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (y + .1 - z * ZK) * S_ + OY; return SX; }
const PORT = { kind: "stormwheel", x: 0, y: 0, id: "portrait", ...stormwheelPoseDefaults(), swSpin: .4 };
const PORTRAIT_SRC = (e) => { PORT.x = Number(e.x) || 0; PORT.y = Number(e.y) || 0; return PORT; };
// The rain: a fixed set of streak offsets (tiles round the eye, and a phase), made once. Shared by the screen's weather.
const RAIN = (() => { const n = Math.max(STORMWHEEL_CAPS.rain, 128), a = new Float32Array(n * 3); let h = 2166136261; const nx = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  for (let i = 0; i < n; i++) { a[i * 3] = nx(); a[i * 3 + 1] = nx(); a[i * 3 + 2] = nx(); } return a; })();
const RN = RAIN.length / 3;
// cracks across the crystal (as shares of its radius: x0, y0, x1, y1, x2, y2), shown as The Eye Closes
const CRACKS = Object.freeze([[-.1, -.9, .15, -.3, -.05, .2], [.3, -.2, .5, .25, .35, .7], [-.45, .1, -.2, .45, -.35, .9], [.05, .3, -.1, .75, .1, 1.05]]);

// ---------------------------------------------------------------- the heart and its hail
// Tim (2026-12-28, follow-up): "I like the Stormwheel you had before, but it wasn't textured or well-designed enough... we should see a
// storm within, some shape or structure within the large crystal; the other crystals more faceted. The spikes sticking out, I don't
// like." The first design's silhouette (a six-pointed gem turning on its axis, a cold halo), now cut like a jewel: a table facet in
// the middle, star facets round it, girdle facets at its rim, the glass lit on its upper left; and through the glass the storm inside it:
// a dark sky, three cloud arms wheeling round a small bright eye, lightning flickering among them.
const GEM = new Float32Array(12), TABLE = new Float32Array(12);
function gemPath(ctx, P6) { ctx.beginPath(); ctx.moveTo(P6[0], P6[1]); for (let i = 1; i < 6; i++) ctx.lineTo(P6[i * 2], P6[i * 2 + 1]); ctx.closePath(); }
function drawHeart(ctx, P, s, t, quiet, closed) {
  const H = P.heart, V = STORMWHEEL_VIEW.gem, c = scr(H.x, H.y, H.z), x = c.x, y = c.y, r = H.r * s, k = P.stun > 0 ? .5 + .5 * Math.abs(Math.sin(t * 24)) : 1, pulse = quiet ? 1 : .8 + .2 * Math.sin(t * 2.7);
  // its cold halo
  ctx.fillStyle = rp(ICE, .12 + .06 * closed); ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, TAU); ctx.fill();
  ctx.fillStyle = rp(ICE, .2); ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, TAU); ctx.fill();
  // arcs of lightning from the gem to the hailstones lit this instant
  if (!quiet || closed > 0) for (let i = 0; i < P.hail.length; i++) { const h = P.hail[i]; if (!h.on || !h.arc) continue; const g = scr(h.x, h.y, h.z); arc(ctx, x, y, g.x, g.y, s, i * 3.7 + Math.floor(t * 12)); }
  const sp = H.spin; for (let i = 0; i < 6; i++) { const a = sp + i * TAU / 6; GEM[i * 2] = x + Math.cos(a) * r; GEM[i * 2 + 1] = y + Math.sin(a) * r * V.tall; TABLE[i * 2] = x + Math.cos(a) * r * V.table; TABLE[i * 2 + 1] = y + Math.sin(a) * r * V.table * V.tall; }
  // the storm inside: a dark sky, cloud arms wheeling, an eye, lightning (clipped to the gem)
  ctx.save(); gemPath(ctx, GEM); ctx.clip();
  ctx.fillStyle = A.inner; ctx.fillRect(x - r * 1.1, y - r * 1.3, r * 2.2, r * 2.6);
  const turn = quiet ? 0 : -t * V.swirl;
  for (let arm = 0; arm < 3; arm++) { const a0 = turn + arm * TAU / 3;
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? A.innerLight : A.innerCloud; ctx.lineWidth = r * (pass ? .1 : .26); ctx.lineCap = "round"; ctx.beginPath();
      for (let j = 0; j <= 8; j++) { const f = j / 8, ang = a0 + f * 2.6, rr = r * (.95 - .78 * f); if (j) ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * V.tall); else ctx.moveTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * V.tall); } ctx.stroke(); } }
  ctx.lineCap = "butt";
  for (let i = 0; i < V.puffs; i++) { const ang = turn * 1.4 + i * TAU / V.puffs, rr = r * (.62 + .12 * (i % 2)); ctx.fillStyle = i % 2 ? A.innerCloud : A.innerLight; ctx.beginPath(); ctx.arc(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * V.tall, r * .16, 0, TAU); ctx.fill(); }
  if (!quiet) { const ph = Math.floor(t * 7); if (ph % 3 !== 1) { const ang = (ph * 2.39) % TAU, x1 = x + Math.cos(ang) * r * .85, y1 = y + Math.sin(ang) * r * .85 * V.tall; ctx.strokeStyle = A.bolt; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 1; j <= 3; j++) { const f = j / 4; ctx.lineTo(x + (x1 - x) * f + Math.sin(ph + j * 2.1) * r * .12, y + (y1 - y) * f + Math.cos(ph + j * 1.7) * r * .12); } ctx.lineTo(x1, y1); ctx.stroke(); } }
  ctx.fillStyle = A.inner; ctx.globalAlpha *= .55; ctx.beginPath(); ctx.arc(x, y, r * .42, 0, TAU); ctx.fill(); ctx.globalAlpha /= .55; // the darker sky round its eye
  ctx.fillStyle = rp(BLUE, .35 * pulse * k); ctx.beginPath(); ctx.arc(x, y, r * .36, 0, TAU); ctx.fill();
  ctx.fillStyle = rp(BLUE, .65 * pulse * k); ctx.beginPath(); ctx.arc(x, y, r * .24, 0, TAU); ctx.fill(); // the little eye at its heart
  ctx.fillStyle = rp(WHITE, .9 * k); ctx.beginPath(); ctx.arc(x, y, r * .11 * (.85 + .3 * pulse), 0, TAU); ctx.fill();
  // the glass over it: girdle facets (a ring of trapezoids from the rim to the table), lit and shadowed as they face the light, half
  // clear; the table itself clearest, so the storm shows best through its middle
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, a0 = sp + i * TAU / 6, lit = Math.cos(a0 + TAU / 12 - 2.4);
    ctx.fillStyle = lit > .3 ? A.heartLight : lit > -.3 ? A.heart : A.heartMid; ctx.globalAlpha *= V.glass; ctx.beginPath(); ctx.moveTo(GEM[i * 2], GEM[i * 2 + 1]); ctx.lineTo(GEM[j * 2], GEM[j * 2 + 1]); ctx.lineTo(TABLE[j * 2], TABLE[j * 2 + 1]); ctx.lineTo(TABLE[i * 2], TABLE[i * 2 + 1]); ctx.closePath(); ctx.fill(); ctx.globalAlpha /= V.glass; }
  ctx.fillStyle = rp(ICE, .16); gemPath(ctx, TABLE); ctx.fill();
  ctx.restore();
  // its cut: the girdle's edges, the star facets to the table, the table; the outline
  ctx.strokeStyle = rp(WHITE, .55); ctx.lineWidth = Math.max(1, s * .016); ctx.beginPath();
  for (let i = 0; i < 6; i++) { ctx.moveTo(GEM[i * 2], GEM[i * 2 + 1]); ctx.lineTo(TABLE[i * 2], TABLE[i * 2 + 1]); }
  ctx.moveTo(TABLE[0], TABLE[1]); for (let i = 1; i <= 6; i++) ctx.lineTo(TABLE[(i % 6) * 2], TABLE[(i % 6) * 2 + 1]); ctx.stroke();
  ctx.strokeStyle = A.heartEdge; ctx.lineWidth = Math.max(1.5, s * .035); gemPath(ctx, GEM); ctx.stroke();
  ctx.strokeStyle = rp(ICE, .9); ctx.lineWidth = Math.max(1, s * .015); gemPath(ctx, GEM); ctx.stroke();
  // its glint, and a star of light on the upper rim
  ctx.fillStyle = rp(WHITE, .85 * k); ctx.beginPath(); ctx.moveTo(x - r * .5, y - r * .62); ctx.lineTo(x - r * .22, y - r * .5); ctx.lineTo(x - r * .52, y - r * .3); ctx.closePath(); ctx.fill();
  const g = r * (.18 + .08 * pulse); ctx.strokeStyle = rp(WHITE, .9); ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(x - r * .62 - g, y - r * .78); ctx.lineTo(x - r * .62 + g, y - r * .78); ctx.moveTo(x - r * .62, y - r * .78 - g); ctx.lineTo(x - r * .62, y - r * .78 + g); ctx.stroke();
  // as it breaks (The Eye Closes), cracks open across it, shining
  if (closed > .05) { ctx.strokeStyle = rp(GLOW, closed); ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); for (const C of CRACKS) { ctx.moveTo(x + C[0] * r, y + C[1] * r * .9); ctx.lineTo(x + C[2] * r, y + C[3] * r * .9); ctx.lineTo(x + C[4] * r, y + C[5] * r * .9); } ctx.stroke(); }
}
// a jagged arc between two screen points (a hashed zig-zag), glow then core
function arc(ctx, x0, y0, x1, y1, s, seed) {
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? A.bolt : A.boltGlow; ctx.lineWidth = pass ? Math.max(1, s * .03) : Math.max(2, s * .09); ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let i = 1; i < 5; i++) { const f = i / 5, j = Math.sin(seed * 5.1 + i * 9.7) * s * .14; ctx.lineTo(x0 + (x1 - x0) * f - (y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1) * j, y0 + (y1 - y0) * f + (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1) * j); }
    ctx.lineTo(x1, y1); ctx.stroke(); }
}
// a hailstone: a small cut gem of glass (release 1503, as the heart's half-clear look): a hexagon round its own turn, a faint tint
// behind half-clear facets (lit above, shadowed below), its table clearest, its cut's edges lit white round a pale rim, a glint
const HG = new Float32Array(12), HT = new Float32Array(12);
function drawHail(ctx, h, s, k = 1) { const c = scr(h.x, h.y, h.z), r = F.hail * s * k, x = c.x, y = c.y, sp = (h.x + h.y) * 1.7, V = STORMWHEEL_VIEW.hail, a0 = ctx.globalAlpha;
  for (let i = 0; i < 6; i++) { const a = sp + i * TAU / 6; HG[i * 2] = x + Math.cos(a) * r; HG[i * 2 + 1] = y + Math.sin(a) * r * 1.15; HT[i * 2] = x + Math.cos(a) * r * .45; HT[i * 2 + 1] = y - r * .12 + Math.sin(a) * r * .45 * 1.15; }
  ctx.fillStyle = rp(ICE, V.body); gemPath(ctx, HG); ctx.fill(); // the glass's faint body: what lies behind it shows through
  ctx.globalAlpha = a0 * V.glass;
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, lit = Math.cos(sp + i * TAU / 6 + TAU / 12 - 2.4); ctx.fillStyle = FACET[lit > .4 ? 6 : lit > 0 ? 5 : lit > -.5 ? 4 : 3]; ctx.beginPath(); ctx.moveTo(HG[i * 2], HG[i * 2 + 1]); ctx.lineTo(HG[j * 2], HG[j * 2 + 1]); ctx.lineTo(HT[j * 2], HT[j * 2 + 1]); ctx.lineTo(HT[i * 2], HT[i * 2 + 1]); ctx.closePath(); ctx.fill(); }
  ctx.globalAlpha = a0 * V.table; ctx.fillStyle = A.hail; gemPath(ctx, HT); ctx.fill(); ctx.globalAlpha = a0; // the table, clearest
  ctx.strokeStyle = rp(WHITE, V.edge); ctx.lineWidth = Math.max(1, s * .012); ctx.beginPath(); for (let i = 0; i < 6; i++) { ctx.moveTo(HG[i * 2], HG[i * 2 + 1]); ctx.lineTo(HT[i * 2], HT[i * 2 + 1]); } ctx.stroke(); gemPath(ctx, HT); ctx.stroke();
  ctx.strokeStyle = FACET[1]; ctx.lineWidth = Math.max(1, s * .018); gemPath(ctx, HG); ctx.stroke();
  ctx.strokeStyle = rp(ICE, V.rim); ctx.lineWidth = Math.max(1, s * .009); gemPath(ctx, HG); ctx.stroke();
  ctx.fillStyle = A.heartCore; ctx.beginPath(); ctx.arc(x - r * .35, y - r * .55, r * .16, 0, TAU); ctx.fill(); }
// a puff over her (as drawn: its lift taken off) is thinned to `thin`, so she is never lost under the cloud
let PX = NaN, PY = NaN;
function drawPuff(ctx, q, s, glow = 0, dark = false) { const c = scr(q.x, q.y, q.z), x = c.x, y = c.y, r = q.r * s, d = Number.isFinite(PX) ? Math.hypot(q.x - PX, q.y - q.z * ZK - PY) : 99, k = d < q.r * 1.6 ? STORMWHEEL_VIEW.thin + (1 - STORMWHEEL_VIEW.thin) * Math.max(0, (d - q.r * .6) / q.r) : 1;
  if (k < 1) ctx.globalAlpha *= k;
  // a cumulus heap: a dark underside, three lumpy lobes, a lit crown, and lightning inside it now and then
  ctx.globalAlpha *= STORMWHEEL_VIEW.cloudAlpha;
  ctx.fillStyle = A.cloudRim; ctx.beginPath(); ctx.ellipse(x, y + r * .26, r * 1.1, r * .5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = dark ? A.thunder : q.shade > .6 ? A.cloudMid : A.cloud; ctx.beginPath(); ctx.arc(x - r * .48, y + r * .02, r * .56, 0, TAU); ctx.arc(x + r * .45, y + r * .06, r * .52, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - r * .2, r * .66, 0, TAU); ctx.fill();
  if (glow > 0) { ctx.fillStyle = rp(GLOW, .55 * glow); ctx.beginPath(); ctx.arc(x + r * .1, y, r * .55, 0, TAU); ctx.fill(); }
  ctx.fillStyle = dark ? A.thunderTop : A.cloudTop; ctx.beginPath(); ctx.arc(x - r * .12, y - r * .46, r * .38, 0, TAU); ctx.arc(x - r * .58, y - r * .14, r * .22, 0, TAU); ctx.arc(x + r * .32, y - r * .36, r * .24, 0, TAU); ctx.fill();
  ctx.fillStyle = dark ? A.thunderLight : A.cloudLight; ctx.beginPath(); ctx.arc(x - r * .2, y - r * .58, r * .16, 0, TAU); ctx.fill();
  ctx.globalAlpha /= STORMWHEEL_VIEW.cloudAlpha; if (k < 1) ctx.globalAlpha /= k; }
// a lightning bolt from height `z0` down to (x, y): a jagged line with a fork, hashed by `seed`
function drawBolt(ctx, x, y, s, k, seed, z0 = F.cloudZ) {
  const top = scr(x, y, z0), tx = top.x, ty = top.y, g = scr(x, y, 0), gx = g.x, gy = g.y, n = 7;
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? A.bolt : A.boltGlow; ctx.lineWidth = (pass ? Math.max(1, s * .07) : s * .24) * k; ctx.beginPath(); ctx.moveTo(tx, ty);
    let fx = 0, fy = 0; for (let i = 1; i < n; i++) { const f = i / n, j = Math.sin(seed * 7.3 + i * 12.9) * s * .35, px = tx + (gx - tx) * f + j, py = ty + (gy - ty) * f; ctx.lineTo(px, py); if (i === 3) { fx = px; fy = py; } }
    ctx.lineTo(gx, gy); ctx.moveTo(fx, fy); ctx.lineTo(fx + s * .5 * Math.sign(Math.sin(seed * 3.3) || 1), fy + (gy - fy) * .4); ctx.lineTo(fx + s * .7 * Math.sign(Math.sin(seed * 3.3) || 1), fy + (gy - fy) * .55); ctx.stroke(); }
  ctx.fillStyle = rp(WHITE, .5 * k); ctx.beginPath(); ctx.ellipse(gx, gy, s * .7 * k, s * .3 * k, 0, 0, TAU); ctx.fill(); // the flash where it lands
}
// a funnel: a tapering cone of cloud from the ring's height down toward (x, y), reaching `k` of the way
function drawFunnel(ctx, x, y, s, k, t, r) {
  const top = scr(x, y, F.cloudZ + .3), tx = top.x, ty = top.y, low = F.cloudZ * (1 - k), b = scr(x, y, low), bx = b.x, by = b.y, w0 = r * s * .9, w1 = s * (.25 + .35 * k);
  ctx.fillStyle = A.funnel; ctx.beginPath(); ctx.moveTo(tx - w0, ty); ctx.quadraticCurveTo(bx - w1 * 2, (ty + by) / 2, bx - w1, by); ctx.lineTo(bx + w1, by); ctx.quadraticCurveTo(bx + w1 * 2, (ty + by) / 2, tx + w0, ty); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = A.funnelEdge; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath();
  for (let i = 0; i < 4; i++) { const f = (i + .5) / 4, yy = ty + (by - ty) * f, ww = w0 + (w1 - w0) * f, ph = t * 6 + i; ctx.moveTo(tx + (bx - tx) * f - ww * .8, yy); ctx.quadraticCurveTo(tx + (bx - tx) * f + Math.sin(ph) * ww * .3, yy + s * .12, tx + (bx - tx) * f + ww * .8, yy); } ctx.stroke();
}
// a thunderhead: a small black heap low over the ground, a rain curtain under it, its belly lit before it strikes
function drawThunderhead(ctx, q, s, t, charge) { const r = 1.05, base = scr(q.x + .5, q.y + .5, q.z), bx = base.x, by = base.y, g = scr(q.x + .5, q.y + .5, 0);
  ctx.strokeStyle = rp(GREY, .45); ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); for (let i = 0; i < 7; i++) { const o = (i / 6 - .5) * r * s * 1.4, ph = ((t * 1.7 + i * .37) % 1); ctx.moveTo(bx + o, by + s * .2 + (g.y - by) * ph * .6); ctx.lineTo(bx + o - s * .12, by + s * .2 + (g.y - by) * (ph * .6 + .25)); } ctx.stroke();
  FLY.x = q.x + .5; FLY.y = q.y + .5; FLY.z = q.z; const P = CLOUDLET; P.x = FLY.x; P.y = FLY.y; P.z = FLY.z;
  for (let i = 0; i < STORMWHEEL_VIEW.cloud.lobes; i++) { const a = i * TAU / STORMWHEEL_VIEW.cloud.lobes + q.i; P.x = FLY.x + Math.cos(a) * .45; P.y = FLY.y + Math.sin(a) * .3; P.z = FLY.z + (i % 2) * .2; P.r = r * (.55 + .12 * (i % 3)); P.shade = i % 2; drawPuff(ctx, P, s, charge * (i === 1 ? 1 : .4), true); }
  // crackles along its belly, brighter as it gathers a bolt
  ctx.strokeStyle = charge > .05 ? A.bolt : A.boltGlow; ctx.lineWidth = Math.max(1, s * (.03 + .03 * charge)); ctx.beginPath();
  for (let k = 0; k < 2 + Math.round(charge * 2); k++) { const ph = Math.floor(t * 8) + k * 5 + q.i * 3, x0 = bx + Math.sin(ph * 1.9) * r * s * .55, y0 = by + s * .12; ctx.moveTo(x0, y0); ctx.lineTo(x0 + s * .14, y0 + s * .1); ctx.lineTo(x0 + s * .05, y0 + s * .18); ctx.lineTo(x0 + s * .22, y0 + s * .3); }
  ctx.stroke();
}
const CLOUDLET = { x: 0, y: 0, z: 0, r: 1, shade: 0 };
// a firewhirl: a tall column of flame, narrow at its foot and flaring at its top, leaning as it sways; bright bands wind round it, flames
// lick round its foot, embers climb it
function drawWhirl(ctx, q, s, t) { const V = STORMWHEEL_VIEW.whirl, foot = scr(q.x + .5, q.y + .5, 0), fx = foot.x, fy = foot.y, top = scr(q.x + .5, q.y + .5, V.height + q.r), ty = top.y, R = q.r * s, fade = Math.min(1, q.t * 3, (q.life - q.t) * 2);
  if (!(fade > .01)) return; ctx.save(); ctx.globalAlpha *= fade; const sway = Math.sin(t * 2.1) * R * .5, tx = fx + sway, H = fy - ty;
  const edge = (f, side, k) => { const w = R * (.3 + 1.3 * f * f) * k; return fx + sway * f + side * w + Math.sin(t * 9 + f * 7) * R * .08; };
  // a glow on the ground, scorch
  ctx.fillStyle = rp(FIRE, .3); ctx.beginPath(); ctx.ellipse(fx, fy, R * 1.9, R * .8, 0, 0, TAU); ctx.fill();
  // the body: smoke-dark outside, orange within, a yellow core low down
  const layer = (col, k, f1) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(edge(0, -1, k), fy); for (let i = 1; i <= 8; i++) { const f = i / 8 * f1; ctx.lineTo(edge(f, -1, k), fy - H * f); } for (let i = 8; i >= 0; i--) { const f = i / 8 * f1; ctx.lineTo(edge(f, 1, k), fy - H * f); } ctx.closePath(); ctx.fill(); };
  layer(A.fireDeep, 1, 1); layer(A.fire, .7, .92); layer(A.fireCore, .38, .55);
  // bands winding round it (the front half of each turn)
  ctx.strokeStyle = rp(EMBER, .9); ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath();
  for (let b = 0; b < V.bands; b++) { const f = ((b + .5) / V.bands + t * .35) % 1, y = fy - H * f, w = R * (.3 + 1.3 * f * f), cx = fx + sway * f; ctx.moveTo(cx - w, y); ctx.quadraticCurveTo(cx, y + w * .45, cx + w, y - w * .15); }
  ctx.stroke();
  // smoke from its mouth
  ctx.fillStyle = rp(SMOKE, .55); ctx.beginPath(); ctx.ellipse(tx, ty, R * 1.8, R * .55, 0, 0, TAU); ctx.fill();
  // flames round its foot, embers climbing
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * 3, bx = fx + Math.cos(a) * R * .9, by = fy + Math.sin(a) * R * .35, hgt = R * (.8 + .4 * Math.sin(t * 11 + i)), wd = R * .25;
    ctx.fillStyle = i % 2 ? A.fire : A.fireCore; ctx.beginPath(); ctx.moveTo(bx - wd, by); ctx.quadraticCurveTo(bx, by - hgt, bx + wd, by); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = A.fireCore; for (let i = 0; i < V.embers; i++) { const f = (t * .5 + i / V.embers) % 1, a = t * 5 + i * 2.1, wr = R * (.4 + 1.4 * f * f); ctx.fillRect(fx + sway * f + Math.cos(a) * wr - 1.5, fy - H * f - 1.5, 3, 3); }
  ctx.restore(); }
// a piece of debris tumbling down its lane: a stone, a plank or a branch, a streak behind it
function drawDebris(ctx, P, s) { const c = scr(P.x + .5, P.y + .5, 1.1 + .3 * Math.sin(P.spin * .4)), x = c.x, y = c.y, a = P.spin, r = s * .32;
  ctx.strokeStyle = rp(GREY, .4); ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - P.lx * s * 1.4, y - P.ly * s * 1.4); ctx.stroke();
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  if (P.kind === 0) { ctx.fillStyle = A.rock; ctx.strokeStyle = A.rockDark; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(-r, -r * .3); ctx.lineTo(-r * .3, -r * .9); ctx.lineTo(r * .7, -r * .6); ctx.lineTo(r, r * .3); ctx.lineTo(r * .1, r * .9); ctx.lineTo(-r * .8, r * .55); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (P.kind === 1) { ctx.fillStyle = A.plank; ctx.strokeStyle = A.plankDark; ctx.lineWidth = Math.max(1, s * .03); ctx.fillRect(-r * 1.5, -r * .28, r * 3, r * .56); ctx.strokeRect(-r * 1.5, -r * .28, r * 3, r * .56); }
  else { ctx.strokeStyle = A.plankDark; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.moveTo(-r * 1.4, 0); ctx.lineTo(r * 1.4, 0); ctx.moveTo(-r * .3, 0); ctx.lineTo(r * .2, -r * .8); ctx.moveTo(r * .6, 0); ctx.lineTo(r * 1, r * .7); ctx.stroke(); ctx.fillStyle = A.leaf; ctx.beginPath(); ctx.arc(r * .2, -r * .85, r * .25, 0, TAU); ctx.arc(r * 1, r * .75, r * .22, 0, TAU); ctx.fill(); }
  ctx.restore(); }
// the Hailcage's column: hail pouring from the cloud onto a circle, ice spraying where it lands
function drawCageColumn(ctx, q, s, t) { const k = q.total > 0 ? q.t / q.total : 1, r = q.r * s, g = scr(q.x + .5, q.y + .5, 0), gx = g.x, gy = g.y, top = scr(q.x + .5, q.y + .5, F.cloudZ), tx = top.x, ty = top.y, fade = 1 - k;
  ctx.fillStyle = rp(WHITE, .35 * fade); ctx.beginPath(); ctx.moveTo(tx - r * .7, ty); ctx.lineTo(tx + r * .7, ty); ctx.lineTo(gx + r, gy); ctx.lineTo(gx - r, gy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rp(WHITE, .95 * fade); for (let i = 0; i < 14; i++) { const f = ((i * .37 + k * 3) % 1), xx = gx + (Math.sin(i * 2.7) * r * .9) * (.6 + .4 * f), yy = ty + (gy - ty) * f; ctx.fillRect(xx - 1.5, yy - 1.5, 3, 3); }
  ctx.strokeStyle = rp(ICE, fade); ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.moveTo(gx + Math.cos(a) * r * .5, gy + Math.sin(a) * r * .25); ctx.lineTo(gx + Math.cos(a) * r * (1 + k * .6), gy + Math.sin(a) * r * .5 * (1 + k * .6) - s * .3 * fade); } ctx.stroke(); }

// ---------------------------------------------------------------- the body
export function drawStormwheel(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isStormwheel(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, portrait = !Number.isFinite(e.swEyeR), src = portrait ? PORTRAIT_SRC(e) : e;
  const sc0 = portrait ? s * STORMWHEEL_VIEW.portrait : s;
  S_ = sc0; OX = ox + (portrait ? (Number(e.x) + .5) * s * (1 - STORMWHEEL_VIEW.portrait) : 0); OY = oy + (portrait ? (Number(e.y) + .5) * s * (1 - STORMWHEEL_VIEW.portrait) : 0);
  PX = portrait ? NaN : (Number.isFinite(e.swPX) ? e.swPX + .5 : NaN); PY = portrait ? NaN : (Number.isFinite(e.swPY) ? e.swPY + .5 : NaN);
  stormwheelPose(src, t, POSE); const P = POSE, fade = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1) * Math.max(0, Math.min(1, P.fade)); if (!(fade > .01)) return false;
  ctx.save(); ctx.globalAlpha *= fade;
  // the puffs behind the eye (north of its centre) first, then the funnels, the heart and its hail, then the puffs in front; one puff in
  // a few carries lightning inside it (P.glow)
  for (let i = 0; i < P.puffs.length; i++) { const q = P.puffs[i]; if (q.y < P.y) drawPuff(ctx, q, sc0, q.glow); }
  const Fx = portrait ? null : e.swFx;
  if (Fx) {
    for (const q of Fx.marks) { if (!q.on || q.kind !== "funnel") continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1; drawFunnel(ctx, q.x + .5, q.y + .5, sc0, Math.min(1, k * 1.05), t, U.funnel.radius); }
    for (const q of Fx.bursts) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.t / q.total : 0;
      if (q.kind === 0) drawBolt(ctx, q.x + .5, q.y + .5, sc0, k, q.x * 3.1 + q.y); else if (q.kind === 5) drawBolt(ctx, q.x + .5, q.y + .5, sc0, k, q.x * 2.3 + q.y * 1.7, q.a || U.cloud.z);
      else if (q.kind === 1) drawFunnel(ctx, q.x + .5, q.y + .5, sc0, 1, t, U.funnel.radius * (1 + .3 * (1 - k))); else if (q.kind === 6) drawCageColumn(ctx, q, sc0, t); }
  }
  for (const h of P.hail) if (h.on && h.y < P.heart.y) drawHail(ctx, h, sc0);
  drawHeart(ctx, P, sc0, t, quiet, P.close);
  for (const h of P.hail) if (h.on && h.y >= P.heart.y) drawHail(ctx, h, sc0);
  if (Fx) { for (const H of Fx.hail) if (H.on) { FLY.x = H.x + .5; FLY.y = H.y + .5; FLY.z = H.z; drawHail(ctx, FLY, sc0, 1.15); }
    if (Array.isArray(Fx.debris)) for (const q of Fx.debris) if (q.on && q.delay <= 0) drawDebris(ctx, q, sc0); }
  for (let i = 0; i < P.puffs.length; i++) { const q = P.puffs[i]; if (q.y >= P.y) drawPuff(ctx, q, sc0, q.glow); }
  if (Fx && Array.isArray(Fx.whirls)) for (const q of Fx.whirls) if (q.on) drawWhirl(ctx, q, sc0, t); // a column of flame stands taller than the ring
  if (Fx && Array.isArray(Fx.clouds)) for (const q of Fx.clouds) { if (!q.on) continue; let charge = 0; for (const m of Fx.marks) if (m.on && m.kind === "cbolt" && m.n === q.i && m.total > 0) charge = Math.max(charge, 1 - m.warn / m.total); drawThunderhead(ctx, q, sc0, t, charge); }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- the ground
function crackle(ctx, x, y, r, k, quiet, t, lw) { const j = quiet ? 0 : Math.sin(t * 40) * .06; ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .8 ? D.hot : D.edge; ctx.lineWidth = lw * 1.4; ctx.beginPath();
  for (let i = 0; i <= 10; i++) { const a = i * TAU / 10, rr = r * (i % 2 ? .78 + j : 1); if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + rr, y); } ctx.stroke();
  ctx.strokeStyle = rp(WHITE, .5 + .5 * k); ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r * (1 - k * .8), 0, TAU); ctx.stroke(); }
// a fire where its lightning fell: scorch, a glow, flame tongues licking up (flat on the ground pass: Close View captures it)
function drawFire(ctx, f, s, t, quiet) { const x = (f.x + .5) * s, y = (f.y + .6) * s, r = f.r * s, life = Math.min(1, f.t * 4, (f.life - f.t) * 1.2), fl = quiet ? .5 : .5 + .5 * Math.sin(t * 13 + f.x * 3);
  ctx.fillStyle = A.scorch; ctx.beginPath(); ctx.ellipse(x, y, r * 1.15, r * .8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rp(FIRE, .3 * life); ctx.beginPath(); ctx.ellipse(x, y, r * 1.05, r * .7, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + f.x, bx = x + Math.cos(a) * r * .55, by = y + Math.sin(a) * r * .35, hgt = r * (.7 + .45 * Math.sin(t * 9 + i * 2.1 + f.y)) * life, wd = r * .22;
    ctx.fillStyle = i % 2 ? A.fire : A.fireDeep; ctx.beginPath(); ctx.moveTo(bx - wd, by); ctx.quadraticCurveTo(bx - wd * .4, by - hgt * .6, bx + Math.sin(t * 6 + i) * wd, by - hgt); ctx.quadraticCurveTo(bx + wd * .4, by - hgt * .5, bx + wd, by); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = rp(EMBER, .7 * life * fl); ctx.beginPath(); ctx.ellipse(x, y - r * .1, r * .4, r * .25, 0, 0, TAU); ctx.fill(); }
// `opts`: quiet (reduced motion), capture (Close View's floor), player (her place, for her Soak), size (the section's width).
export function drawStormwheelGround(ctx, e, s, now, opts = {}) {
  if (!isStormwheel(e) || !Number.isFinite(e.swEyeR)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), Fx = e.swFx, gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s;
  S_ = s; OX = 0; OY = 0; stormwheelPose(e, t, GPOSE); const P = GPOSE, cx = gx(e.x), cy = gy(e.y), fade = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1) * Math.max(0, Math.min(1, P.fade)); if (!(fade > .01)) return;
  const R = (U.ring + STORMWHEEL_VIEW.reach) * s, er = P.eyeR * s, live = !e.dead && !e.retreating && !e.fleeTo;
  ctx.save(); ctx.globalAlpha *= fade;
  // the storm's shade: everything round the eye, the eye left clear (even-odd)
  ctx.fillStyle = A.shade; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.moveTo(cx + er, cy); ctx.arc(cx, cy, er, 0, TAU, true); ctx.fill("evenodd");
  ctx.fillStyle = A.calm; ctx.beginPath(); ctx.arc(cx, cy, er, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.rim; ctx.lineWidth = lw * 1.6; ctx.setLineDash([s * .35, s * .2]); ctx.lineDashOffset = -t * s * .6; ctx.beginPath(); ctx.arc(cx, cy, er, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  // the rain: streaks everywhere round it but the eye
  if (live) { const n = STORMWHEEL_CAPS.rain, V = STORMWHEEL_VIEW, len = V.streak * s; ctx.strokeStyle = A.rain; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath();
    for (let i = 0; i < n; i++) { const fx = RAIN[i * 3], fy = RAIN[i * 3 + 1], ph = RAIN[i * 3 + 2], yy = ((fy + t * (.9 + ph * .5)) % 1) * 2 - 1, x = cx + (fx * 2 - 1) * R, y = cy + yy * R, dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy < er * er * 1.05 || dx * dx + dy * dy > R * R) continue; ctx.moveTo(x, y); ctx.lineTo(x - len * V.slant, y + len); } ctx.stroke(); }
  if (Fx) {
    if (Array.isArray(Fx.fires)) for (const f of Fx.fires) if (f.on) drawFire(ctx, f, s, t, quiet);
    let kx = NaN, ky = NaN;
    for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, x = gx(q.x), y = gy(q.y);
      if (q.kind === "crackle" || q.kind === "cbolt" || q.kind === "kindle") { crackle(ctx, x, y, q.r * s, k, quiet, t, lw);
        if (q.kind === "kindle") { ctx.fillStyle = rp(FIRE, .25 + .35 * k); ctx.beginPath(); ctx.arc(x, y, q.r * s * .45, 0, TAU); ctx.fill(); if (q.n > 0 && Number.isFinite(kx)) { ctx.strokeStyle = D.edge; ctx.lineWidth = lw * 1.2; ctx.setLineDash([s * .2, s * .14]); ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); } kx = x; ky = y; } }
      else if (q.kind === "hail") { const r = q.r * s; ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke(); ctx.strokeStyle = rp(ICE, .8); ctx.beginPath(); ctx.moveTo(x - r * .5, y); ctx.lineTo(x + r * .5, y); ctx.moveTo(x, y - r * .5); ctx.lineTo(x, y + r * .5); ctx.stroke(); }
      else if (q.kind === "cage") { const r = q.r * s; ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = rp(WHITE, .6 + .4 * k); ctx.lineWidth = lw * 1.6; ctx.setLineDash([s * .18, s * .1]); ctx.lineDashOffset = t * s; ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        ctx.fillStyle = rp(WHITE, .9); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + t, rr = r * (1 - ((k + i * .1) % 1) * .9); ctx.fillRect(x + Math.cos(a) * rr - 1.5, y + Math.sin(a) * rr * .9 - 1.5, 3, 3); } }
      else if (q.kind === "lane") { const L = q.r * s, a = q.a, wd = U.debris.width * s; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.fillRect(-L, -wd, L * 2, wd * 2); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.strokeRect(-L, -wd, L * 2, wd * 2);
        ctx.strokeStyle = rp(WHITE, .5 + .4 * k); ctx.lineWidth = lw * 1.3; ctx.beginPath(); for (let i = -4; i <= 4; i++) { const o = i * L / 4.5 + ((t * 2) % 1) * L / 4.5; ctx.moveTo(o - wd * .6, -wd * .6); ctx.lineTo(o, 0); ctx.lineTo(o - wd * .6, wd * .6); } ctx.stroke(); ctx.restore(); }
      else if (q.kind === "whirl") { const r = q.r * s * (1 + k * .5); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = rp(FIRE, .5 + .5 * k); ctx.lineWidth = lw * 1.5; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a0 = t * 5 + i * TAU / 3; ctx.moveTo(x + Math.cos(a0) * r * .15, y + Math.sin(a0) * r * .15); ctx.quadraticCurveTo(x + Math.cos(a0 + 1.2) * r * .7, y + Math.sin(a0 + 1.2) * r * .7, x + Math.cos(a0 + 2.4) * r, y + Math.sin(a0 + 2.4) * r); } ctx.stroke(); }
      else if (q.kind === "funnel") { const r = q.r * s; ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.3; ctx.stroke();
          ctx.strokeStyle = rp(GREY, .8); ctx.lineWidth = lw; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a0 = t * 3 + i * TAU / 3; ctx.moveTo(x + Math.cos(a0) * r * .2, y + Math.sin(a0) * r * .2); ctx.quadraticCurveTo(x + Math.cos(a0 + 1) * r * .7, y + Math.sin(a0 + 1) * r * .7, x + Math.cos(a0 + 2) * r * .95, y + Math.sin(a0 + 2) * r * .95); } ctx.stroke(); }
      else if (q.kind === "arrow") { const L = q.r * s, a = q.a; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = A.grass; ctx.lineWidth = lw * 1.2; ctx.beginPath();
          for (let i = -3; i <= 3; i++) { const o = i * s * .45, l = L * (1 - Math.abs(i) * .12); ctx.moveTo(0, o); ctx.lineTo(l * Math.min(1, k * 1.4), o); } ctx.moveTo(L, 0); ctx.lineTo(L - s * 1.1, -s * 1.1); ctx.moveTo(L, 0); ctx.lineTo(L - s * 1.1, s * 1.1); ctx.stroke(); ctx.restore(); } }
    for (const q of Fx.bursts) { if (!q.on) continue; const k = q.total > 0 ? q.t / q.total : 1, x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .6 * k);
      ctx.strokeStyle = q.kind === 0 || q.kind === 5 ? rp(WHITE, 1 - k) : q.kind === 8 ? rp(FIRE, 1 - k) : q.kind === 7 ? rp(GREY, 1 - k) : q.kind === 1 ? rp(GREY, 1 - k) : rp(ICE, 1 - k); ctx.lineWidth = lw * 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      if (q.kind === 0 || q.kind === 5) { ctx.fillStyle = rp(DARK, .35 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y, q.r * s * .6, q.r * s * .4, 0, 0, TAU); ctx.fill(); } }
    for (const H of Fx.hail) { if (!H.on) continue; ctx.fillStyle = "rgba(10,16,28,.3)"; ctx.beginPath(); ctx.ellipse(gx(H.x), gy(H.y), s * .2, s * .09, 0, 0, TAU); ctx.fill(); }
    if (Array.isArray(Fx.clouds)) for (const q of Fx.clouds) { if (!q.on) continue; ctx.fillStyle = rp(DARK, .3); ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), s * 1.1, s * .55, 0, 0, TAU); ctx.fill(); }
    if (Array.isArray(Fx.debris)) for (const q of Fx.debris) { if (!q.on || q.delay > 0) continue; ctx.fillStyle = rp(DARK, .3); ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), s * .28, s * .12, 0, 0, TAU); ctx.fill(); }
  }
  // the heart's shadow on the ground (it floats; a sharp disc once it has sunk)
  ctx.fillStyle = "rgba(10,20,40,.28)"; ctx.beginPath(); ctx.ellipse(cx, cy, F.heart * s * (1.2 + .4 * P.close), F.heart * s * .5, 0, 0, TAU); ctx.fill();
  // her Soak: drops round her feet while it lasts; hail frozen round her legs while the Hailcage holds her
  const pl = opts.player, soak = Number(e.swSoak) || 0;
  if (pl && soak > .05 && !e.dead) { const x = (pl.x + .5) * s, y = (pl.y + .95) * s, k = Math.min(1, soak / U.rain.soak); ctx.fillStyle = A.soak; ctx.globalAlpha *= .4 + .6 * k;
    for (let i = 0; i < 4; i++) { const a = Math.PI * (.1 + .8 * i / 3), px = x + Math.cos(a) * s * .5, py = y + Math.sin(a) * s * .2 - (quiet ? 0 : ((t * 2 + i * .25) % 1) * s * .2); ctx.beginPath(); ctx.moveTo(px, py - s * .12); ctx.quadraticCurveTo(px + s * .07, py, px, py + s * .05); ctx.quadraticCurveTo(px - s * .07, py, px, py - s * .12); ctx.fill(); }
    ctx.globalAlpha /= .4 + .6 * k; }
  const frozen = Number(e.swFrozen) || 0;
  if (pl && frozen > 0 && !e.dead) { const x = (pl.x + .5) * s, y = (pl.y + .95) * s, k = Math.min(1, frozen / U.cage.freeze * 2); ctx.fillStyle = A.shard; ctx.strokeStyle = A.shardEdge; ctx.lineWidth = Math.max(1, s * .02); ctx.globalAlpha *= k; ctx.beginPath();
    for (let i = 0; i < 7; i++) { const a = Math.PI * (.95 + 1.1 * i / 6), bx = x + Math.cos(a) * s * .42, by = y + Math.sin(a) * s * .1; ctx.moveTo(bx - s * .1, by); ctx.lineTo(bx + Math.cos(a) * s * .06, by - s * (.45 + .25 * (i % 2))); ctx.lineTo(bx + s * .1, by); ctx.closePath(); } ctx.fill(); ctx.stroke(); ctx.globalAlpha /= k; }
  ctx.restore();
}
// Eyewall, its Echo: the calm ring round her while it stands.
export function drawEyewall(ctx, S, player, s, now, quiet = false) {
  if (!S || !(S.left > 0) || !player) return; const k = Math.min(1, S.left / EYEWALL.seconds), x = (player.x + .5) * s, y = (player.y + .6) * s, r = EYEWALL.radius * s, t = quiet ? 0 : now / 1000;
  ctx.save(); ctx.fillStyle = rp(ICE, .18 * k); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = "rgba(20,40,70,.6)"; ctx.globalAlpha *= k; ctx.lineWidth = Math.max(2, s * .12); ctx.stroke(); ctx.globalAlpha /= k;
  ctx.strokeStyle = rp(WHITE, .9 * k); ctx.lineWidth = Math.max(1, s * .06); ctx.setLineDash([s * .3, s * .16]); ctx.lineDashOffset = -t * s; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.strokeStyle = rp(ICE, .7 * k); ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = t * 2.5 + i * TAU / 3; ctx.moveTo(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12); ctx.arc(x, y, r * 1.12, a, a + .9); } ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- the storm front's weather, over the screen (both views)
// `g._storm` (stormwheel-hooks.ts stormFrontTick). `s` the tile's size (Close View: a nominal one), `quality` the weather budget's tier
// ("low" draws a lighter storm). Rain driven on the storm's wind, gusts, hail, the sky darkened; in the eye only a drizzle at its edge;
// lightning: the whole sky flashes in the storm, the horizon toward it while its thunder carries; hail striking round her as it stings.
// (the AAA pass, 2026-12-28) sheets: broad veils of rain sweeping across with the wind (`n` on full and balanced, `alpha`, `width` of the
// screen, `speed` screens a second); gust: while a real gust pushes her (game._storm.gust) the wind's strokes run `lit` bright, `more` of
// them, `wide` pixels, and the rain leans `lean` harder
export const STORM_WEATHER = Object.freeze({ rain: Object.freeze({ full: 110, balanced: 70, low: 34 }), gusts: 7, hail: Object.freeze({ full: 26, balanced: 16, low: 8 }), leaves: 6, calm: .12, shelter: .55,
  sheets: Object.freeze({ n: 3, alpha: .12, width: .28, speed: .22 }), gust: Object.freeze({ lit: .55, more: 6, wide: 3.4, lean: 1.6 }) });
export function drawStormWeather(ctx, g, w, h, s, now, quality = "full", quiet = false) {
  const S = g?._storm; if (!S || (!S.on && !(S.heard && S.flash > 0))) return false; const t = quiet ? 0 : now / 1000, W = STORM_WEATHER, B = S.on ? STORM_FRONT.bands[S.band] : null;
  ctx.save();
  if (!S.on) { // the horizon toward it: a flash low on that side of the screen
    const k = S.flash * .5, x = w / 2 + S.fx * w * .55, y = h / 2 + S.fy * h * .55; ctx.fillStyle = rp(GLOW, .18 * k); ctx.beginPath(); ctx.ellipse(x, y, w * .7, h * .45, 0, 0, TAU); ctx.fill(); ctx.fillStyle = rp(WHITE, .22 * k); ctx.beginPath(); ctx.ellipse(x, y, w * .4, h * .25, 0, 0, TAU); ctx.fill(); ctx.restore(); return true; }
  const k = (S.calm ? W.calm : 1) * (S.shelter ? W.shelter : 1), gu = S.gust && !S.calm && !S.shelter ? 1 : 0, wx = Math.cos(S.wind), wy = Math.sin(S.wind), slant = wx * .55 * (1 + (W.gust.lean - 1) * gu), tier = quality === "low" ? "low" : quality === "balanced" ? "balanced" : "full";
  ctx.fillStyle = rp(DARK, B.dark * (S.calm ? .4 : 1)); ctx.fillRect(0, 0, w, h);
  // sheets of rain: broad veils leaning with the wind, sweeping across
  if (tier !== "low" && !S.calm) { const V = W.sheets, sw = w * V.width; ctx.fillStyle = rp(GREY, V.alpha * k * B.rain); // grey veils (white ones read as shafts of light)
    for (let i = 0; i < V.n; i++) { const ph = ((t * V.speed * (1 + .3 * i) + i * .37) % 1), x0 = (wx >= 0 ? ph : 1 - ph) * (w + sw * 2 + h * Math.abs(slant)) - sw - (wx >= 0 ? h * Math.abs(slant) : 0);
      ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 + sw, 0); ctx.lineTo(x0 + sw + slant * h, h); ctx.lineTo(x0 + slant * h, h); ctx.closePath(); ctx.fill(); } }
  // rain, driven
  const nr = Math.round(W.rain[tier] * B.rain * k), len = 22 + 10 * B.wind; ctx.strokeStyle = A.rain; ctx.lineWidth = 1.5; ctx.globalAlpha *= .7; ctx.beginPath();
  for (let i = 0; i < nr; i++) { const j = i % RN, fx = RAIN[j * 3], fy = RAIN[j * 3 + 1], ph = RAIN[j * 3 + 2], f = (fy + t * (1.6 + ph)) % 1, x = (((fx * (w + 120) + slant * f * h) % (w + 120)) + w + 120) % (w + 120) - 60, y = f * (h + 60) - 30;
    ctx.moveTo(x, y); ctx.lineTo(x + slant * len, y + len); }
  ctx.stroke(); ctx.globalAlpha /= .7;
  // gusts: long pale strokes running with the wind
  if (!S.calm) { ctx.strokeStyle = rp(WHITE, (.2 + (W.gust.lit - .2) * gu) * B.wind); ctx.lineWidth = gu ? W.gust.wide : 2.2; ctx.beginPath();
    for (let i = 0; i < W.gusts + W.gust.more * gu; i++) { const ph = (t * (.35 + .07 * i) + i * .29) % 1, cx = w * (RAIN[i * 3] * 1.4 - .2) + wx * (ph - .5) * w * 1.4, cy = h * (RAIN[i * 3 + 1] * 1.2 - .1) + wy * (ph - .5) * h * 1.4, L = w * .22;
      ctx.moveTo(cx - wx * L, cy - wy * L); ctx.quadraticCurveTo(cx - wy * 14, cy + wx * 14, cx + wx * L, cy + wy * L); } ctx.stroke();
    // leaves and twigs whirled past
    ctx.fillStyle = A.leaf; for (let i = 0; i < W.leaves * B.wind; i++) { const ph = (t * (.5 + .1 * i) + i * .41) % 1, x = ((RAIN[i * 3 + 2] * w + wx * ph * w * 1.6) % w + w) % w, y = ((RAIN[i * 3 + 1] * h + wy * ph * h * 1.6 + Math.sin(t * 4 + i) * 12) % h + h) % h; ctx.beginPath(); ctx.ellipse(x, y, 3.2, 1.4, t * 6 + i, 0, TAU); ctx.fill(); } }
  // hail: pale pellets falling fast
  const nh = Math.round(W.hail[tier] * B.hail * k); ctx.fillStyle = rp(WHITE, .85);
  for (let i = 0; i < nh; i++) { const j = (i * 7 + 3) % RN, f = (RAIN[j * 3 + 1] + t * (2.4 + RAIN[j * 3 + 2])) % 1, x = ((RAIN[j * 3] * w + slant * f * h * .6) % w + w) % w, y = f * (h + 20) - 10, z = 2 + (i % 3); ctx.fillRect(x - z / 2, y - z / 2, z, z); }
  // hail striking round her as it stings, and a white edge to the screen when it does
  const px = w / 2 + .5 * s, py = h / 2 + .7 * s; ctx.strokeStyle = rp(WHITE, .9); ctx.lineWidth = 1.5; ctx.beginPath();
  for (const q of S.pings) { if (q.t > .35) continue; const kk = q.t / .35, x = px + q.x * s * 1.6, y = py + q.y * s * 1.2, r = 3 + kk * s * .25; for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4; ctx.moveTo(x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } }
  ctx.stroke();
  if (S.stung < .25) { const v = (1 - S.stung / .25) * .16; ctx.strokeStyle = rp(WHITE, v); ctx.lineWidth = Math.min(w, h) * .06; ctx.strokeRect(0, 0, w, h); }
  // lightning: the whole sky
  if (S.flash > 0) { ctx.fillStyle = rp(WHITE, .3 * S.flash * (S.calm ? .5 : 1)); ctx.fillRect(0, 0, w, h); }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- the storm on the Atlas
// Tim: "The Atlas shows a storm cloud over the claimed section and a few around it." Its cloud over the storm's centre (which wanders
// round the claim: stormFrontCentre), a turning spiral with a pale eye over the claimed section, a few smaller clouds round it, a bolt
// now and then; a small label once the Atlas is zoomed in. `view`: the Atlas's { x, y, panX, panY, zoom } (main.ts mapView); `cell`
// a section's size in pixels. Drawing only.
// (the AAA pass) rim: the lobes' lit rims, bands: the spiral bands' white, halo: the eye's cold halo (of its radius)
export const STORM_ATLAS = Object.freeze({ clip: 4, alpha: .86, radius: 1.25, lobes: 9, satellites: 4, satR: .5, satAt: Object.freeze([1.55, 2.2]), eye: .16, label: "The Stormwheel", rim: .35, bands: .3, halo: 1.9 });
const ATLAS_C = { x: 0, y: 0 }, ATLAS_MEMO = stormFrontMemo();
export function drawStormAtlas(ctx, save, w, h, cell, view, now) {
  const q = save?.worldBeasts?.[STORMWHEEL_ID], a = q?.active; if (!a || a.retreat || a.dungeon || !Number.isInteger(a.rx) || !Number.isInteger(a.ry)) return false;
  stormFrontCentre(save.seed, Number(q.cycle) || 0, a.rx, a.ry, save.playSeconds, ATLAS_C, STORM_FRONT, ATLAS_MEMO);
  const at = (rx, ry, o) => { o.x = w / 2 + (rx - view.x) * cell + (Number(view.panX) || 0); o.y = h / 2 + (ry - view.y) * cell + (Number(view.panY) || 0); return o; };
  const C = at(ATLAS_C.x, ATLAS_C.y, SX), cx = C.x, cy = C.y, R = STORM_ATLAS.radius * cell, t = now / 1000, V = STORM_ATLAS;
  if (cx < -R * 3 || cy < -R * 3 || cx > w + R * 3 || cy > h + R * 3) return false;
  ctx.save(); ctx.globalAlpha *= V.alpha;
  // Tim: "the storm cloud can show on areas of the Atlas that you haven't seen after you've fought and killed the storm": until a
  // Stormwheel has fallen to her, it is drawn only over sections she has seen (clipped to them; none in reach, nothing drawn)
  if (!(Number(q.slain) > 0)) { const n = V.clip, ex = save.explored || {}, cx0 = Math.round(ATLAS_C.x), cy0 = Math.round(ATLAS_C.y); let any = false; ctx.beginPath();
    for (let ry = cy0 - n; ry <= cy0 + n; ry++) for (let rx = cx0 - n; rx <= cx0 + n; rx++) { if (!ex[`${rx},${ry}`]) continue; const o = at(rx, ry, FLY); ctx.rect(o.x - cell / 2, o.y - cell / 2, cell, cell); any = true; }
    if (!any) { ctx.restore(); return false; } ctx.clip(); }
  // the satellites: small clouds round it, bobbing
  for (let i = 0; i < V.satellites; i++) { const ang = i * TAU / V.satellites + .6 + ((Number(save.seed?.length) || 0) % 7) * .3 + Math.sin(t * .2 + i) * .15, m = cell * (V.satAt[0] + (V.satAt[1] - V.satAt[0]) * ((i * 37) % 10) / 10), x = cx + Math.cos(ang) * m, y = cy + Math.sin(ang) * m, r = cell * V.satR * (.8 + .3 * (i % 2));
    ctx.fillStyle = rp(DARK, .35); ctx.beginPath(); ctx.ellipse(x + r * .1, y + r * .35, r * 1.1, r * .5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.cloudMid; ctx.beginPath(); ctx.arc(x - r * .45, y, r * .5, 0, TAU); ctx.arc(x + r * .4, y + r * .05, r * .45, 0, TAU); ctx.arc(x, y - r * .2, r * .6, 0, TAU); ctx.fill();
    ctx.fillStyle = A.cloudTop; ctx.beginPath(); ctx.arc(x - r * .1, y - r * .42, r * .3, 0, TAU); ctx.fill(); }
  // the storm: a dark disc, its lobes turning round it, spiral bands, rain hatching under it
  ctx.fillStyle = rp(DARK, .3); ctx.beginPath(); ctx.ellipse(cx, cy + R * .15, R * 1.15, R * .95, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.cloud; ctx.beginPath(); ctx.arc(cx, cy, R * .82, 0, TAU); ctx.fill();
  for (let i = 0; i < V.lobes; i++) { const ang = -t * .25 + i * TAU / V.lobes, x = cx + Math.cos(ang) * R * .8, y = cy + Math.sin(ang) * R * .8, r = R * (.3 + .06 * (i % 3));
    ctx.fillStyle = i % 2 ? A.cloudMid : A.cloud; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = A.cloudTop; ctx.beginPath(); ctx.arc(x - r * .25, y - r * .3, r * .45, 0, TAU); ctx.fill();
    ctx.strokeStyle = rp(WHITE, V.rim); ctx.lineWidth = Math.max(1, cell * .02); ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke(); } // a lit rim, so it reads as cloud on the Atlas's dark
  ctx.strokeStyle = rp(WHITE, V.bands); ctx.lineWidth = Math.max(1.5, cell * .035); ctx.beginPath();
  for (let i = 0; i < 3; i++) { const a0 = -t * .25 + i * TAU / 3; ctx.moveTo(cx + Math.cos(a0) * R * .78, cy + Math.sin(a0) * R * .78); for (let k = 1; k <= 8; k++) { const f = k / 8, ang = a0 + f * 2.2, rr = R * (.78 - .62 * f); ctx.lineTo(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr); } } ctx.stroke();
  // the eye, over the claimed section: the calm (and the beast in it)
  const E = at(a.rx, a.ry, FLY), er = cell * V.eye; ctx.fillStyle = rp(ICE, .22); ctx.beginPath(); ctx.arc(E.x, E.y, er * V.halo, 0, TAU); ctx.fill(); ctx.fillStyle = rp(ICE, .9); ctx.beginPath(); ctx.arc(E.x, E.y, er, 0, TAU); ctx.fill(); ctx.strokeStyle = A.heartCore; ctx.lineWidth = Math.max(1, cell * .02); ctx.stroke();
  ctx.fillStyle = A.heartDark; ctx.beginPath(); ctx.moveTo(E.x, E.y - er * .75); ctx.lineTo(E.x + er * .45, E.y); ctx.lineTo(E.x, E.y + er * .75); ctx.lineTo(E.x - er * .45, E.y); ctx.closePath(); ctx.fill();
  // a bolt now and then
  const fl = (t * .7) % 1; if (fl < .18) { const bx = cx + Math.cos(Math.floor(t * .7) * 2.4) * R * .55, by = cy + Math.sin(Math.floor(t * .7) * 2.4) * R * .4; for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? A.bolt : A.boltGlow; ctx.lineWidth = Math.max(1.5, cell * (pass ? .03 : .09)); ctx.beginPath(); ctx.moveTo(bx, by - R * .3); ctx.lineTo(bx - R * .1, by); ctx.lineTo(bx + R * .06, by + R * .02); ctx.lineTo(bx - R * .05, by + R * .35); ctx.stroke(); } }
  if (cell >= 60) { ctx.font = `bold ${Math.max(9, Math.round(cell * .12))}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = "#091018"; ctx.strokeText(V.label, cx, cy + R + cell * .12); ctx.fillStyle = A.heartLight; ctx.fillText(V.label, cx, cy + R + cell * .12); ctx.textAlign = "left"; }
  ctx.restore(); return true;
}
