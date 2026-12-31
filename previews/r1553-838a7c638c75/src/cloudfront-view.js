// The Cloudfront's look (cloudfront.ts holds the rules; Tim, 2026-12-04). Standard View: a rolling dark cumulus with flashes
// inside, jagged white-blue bolts with impact flashes, the awakened cloud's rain, glossy puddles and a foaming wave. Close View:
// the clouds, bolts, arcs, rain and the wave's crest lifted off the floor as solid models (CLOUD_MODELS, through sky-hammer.ts
// liftedView; the clouds wear `view.solid`, so the torch never fades them and the fog never dithers them), the puddles, shadows
// and flashes on the floor; a bolt briefly widens the torch (cloudfront.ts cloudLight). Reduced motion and safe mode tone the
// flashes down and hold the rolling still. Presentation only: nothing here changes a rule. No allocation per frame: one scratch
// array for the bolts' jags, the pools' own records for the captures.
import { CLOUDFRONT, CLOUD_VIEW, CLOUD_FIND, cloudWorn, cloudAwake, soaked, shocked, sampleCloudDance } from "./cloudfront.js?v=r1553-838a7c638c75";
import { liftedView } from "./sky-hammer.js?v=r1553-838a7c638c75";
import { GOURD_STORM, gourdStormOn } from "./benders-gourd.js?v=r1553-838a7c638c75"; // Storm Hands: the crackle on the gourd's water fists (the rules are there)
import { ellipsoid, curvedTube, part } from "./close-view-mesh.js?v=r1553-838a7c638c75";
import { bloodWater, BLOOD_WATER } from "./bloodstorm.js?v=r1553-838a7c638c75"; // the Bloodstorm (1541): the water blood red, the lightning black with gold accents (presentation only)

// The look this frame: the Cloudfront's own, or (the Bloodstorm on) BLOOD_LOOK: its water, rain and Soaked in blood and its
// lightning black with gold accents (the sheath and the thin core gold, the body black; sparks and flashes gold).
const LG = BLOOD_WATER.lightning, BLOOD_LOOK = Object.freeze({ ...CLOUDFRONT.look, ...BLOOD_WATER.cloud, bolt: LG.spark, boltGlow: LG.glow, boltDeep: LG.deep, flash: LG.flash, shock: LG.spark, boltCore: LG.glow, boltAccent: LG.deep });
let L = CLOUDFRONT.look;
export function cloudLook(game) { L = bloodWater(game) ? BLOOD_LOOK : CLOUDFRONT.look; return L; }
const TAU = Math.PI * 2, PT = { x: 0, y: 0 };
const mix = (n) => { let h = (n | 0) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
const lowTier = (game) => game?.presentation?.effectiveQuality === "low";

// ---------------------------------------------------------------- Close View models (+X heading, +Z up, tiles; each within 256 triangles)
const hex = (c) => parseInt(c.slice(1), 16);
const lit = (p) => Object.assign(p, { lit: true });
const tube = (points, color, sides = 4) => part(curvedTube(points, sides), 0, 0, 0, 1, 1, 1, color, 0, 0, 0);
const E73 = ellipsoid(7, 3), E62 = ellipsoid(6, 2), E42 = ellipsoid(4, 2);
// The cumulus: a flat dark belly, a ring of rolling puffs and a paler crown (smooth-shaded, lit by the scene). `glow` adds lit
// pale-blue cores inside (the flash); `rain` the deeper blue of the awakened rain cloud.
function cloudModel(glow = false, rain = false) {
  const dark = hex(rain ? L.rainMid : L.mid), mid = hex(rain ? L.rainCrown : L.crown), crown = hex(rain ? "#90a6c4" : L.rim), belly = hex(L.dark); // a tone lighter than Standard View's: Close View lights it dimly
  const out = [part(E62, 0, 0, -.04, .66, .52, .15, belly, 0, 0, 0, 0, true)]; // the flat dark belly
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4, r = .34; out.push(part(E73, Math.cos(a) * r, Math.sin(a) * r * .8, .08 + .03 * (i % 2), .34 + .04 * (i % 2), .3, .24, i % 2 ? dark : mid, 0, 0, 0, 0, true)); } // rolling puffs
  out.push(part(E73, -.04, .02, .26, .34, .3, .27, crown, 0, 0, 0, 0, true)); // the paler crown
  // the flash: a lit pale-blue core low in the cloud, showing between the puffs (a small crown knot otherwise)
  out.push(glow ? lit(part(E42, .02, 0, .04, .34, .28, .12, hex(L.flash), 0, 0, 0, 0, true)) : part(E42, .16, -.1, .34, .18, .16, .14, crown, 0, 0, 0, 0, true));
  return out;
}
// A bolt from the cloud's belly to the ground (`h` tiles), jagged, a white core in a blue sheath, a fork; three shapes.
function boltModel(seed, h = CLOUD_VIEW.close.lift, P = CLOUDFRONT.look) { // a white-hot core with a pale-blue strand flickering beside it
  const pts = [], n = 7; for (let k = 0; k <= n; k++) { const f = k / n, j = k === 0 || k === n ? 0 : (mix(seed * 31 + k) - .5) * .5 * (1 - Math.abs(2 * f - 1) * .4), j2 = k === 0 || k === n ? 0 : (mix(seed * 17 + k) - .5) * .3; pts.push([j, j2, h * (1 - f)]); }
  const fork = pts[3], tip = [fork[0] + (mix(seed * 5) - .5) * .7, fork[1] + .2, fork[2] - h * .25];
  return [lit(tube(pts.map(([x, y, z]) => [x, y, z, .034]), hex(P.boltCore || "#ffffff"), 4)), lit(tube(pts.map(([x, y, z], k) => [x + (k % 2 ? .05 : -.04), y + .03, z, .014]), hex(P.boltAccent || P.boltGlow), 3)), lit(tube([[...fork, .02], [(fork[0] + tip[0]) / 2 + .08, (fork[1] + tip[1]) / 2, (fork[2] + tip[2]) / 2, .016], [...tip, 0]], hex(P.boltAccent || P.boltGlow), 3)), lit(part(E62, 0, 0, 0, .18, .18, .05, hex(L.flash), 0, 0, 0, 0, true))];
}
// A chain arc along +X, length 1 (scaled to the gap), jagged: two shapes.
function arcModel(seed, P = CLOUDFRONT.look) {
  const pts = [], n = 6; for (let k = 0; k <= n; k++) { const f = k / n, j = k === 0 || k === n ? 0 : (mix(seed * 13 + k) - .5) * .22, z = k === 0 || k === n ? 0 : (mix(seed * 7 + k) - .5) * .14 + Math.sin(f * Math.PI) * .1; pts.push([f - .5, j, z]); }
  return [lit(tube(pts.map(([x, y, z]) => [x, y, z, .03]), hex(P.boltGlow), 3)), lit(tube(pts.map(([x, y, z]) => [x, y, z, .012]), hex(P.bolt), 3))];
}
// The awakened rain: a curtain of thin pale streaks under the cloud (radius CLOUDFRONT.rain.radius), three frames of their fall.
function rainModel(frame, P = CLOUDFRONT.look) {
  const out = [], R = CLOUDFRONT.rain.radius, top = CLOUD_VIEW.close.lift - .15, c = hex(P.rain || "#a9c8ec");
  for (let i = 0; i < 26; i++) { const a = mix(i * 3 + 1) * TAU, r = R * Math.sqrt(mix(i * 3 + 2)), x = Math.cos(a) * r, y = Math.sin(a) * r, ph = (mix(i * 3 + 3) + frame / 3) % 1, z0 = top * (1 - ph), z1 = Math.max(0, z0 - .38);
    out.push(lit(tube([[x, y, z0, .008], [x - .04, y, z1, .008]], c, 3))); }
  return out;
}
// The wave's crest across its heading (+X forward, +-1 across at scale 1): a rolling body of water and a lit foam lip.
function waveModel(P = CLOUDFRONT.look) {
  const body = [], lip = [], n = 8; for (let k = 0; k <= n; k++) { const f = k / n * 2 - 1, back = -.18 * f * f; body.push([back - .08, f, .2 * (1 - .3 * f * f), .26 * (1 - .45 * f * f)]); lip.push([back + .14, f * .94, .46 - .12 * f * f, .11 * (1 - .4 * f * f)]); } // a tall rolling face and its curl thrown forward
  const out = [part(curvedTube(body, 5), 0, 0, 0, 1, 1, 1, hex(P.water), 0, 0, 0), lit(part(curvedTube(lip, 4), 0, 0, 0, 1, 1, 1, hex(P.foam), 0, 0, 0))];
  for (let i = 0; i < 5; i++) { const f = (i / 4) * 1.6 - .8; out.push(lit(part(E42, .22 + .05 * (i % 2), f, .52 + .05 * (i % 3), .1, .1, .07, hex(P.foam), 0, 0, 0, 0, true))); }
  return out;
}
// The thunderclap of a pop: a pale ring (radius 1 at scale 1) and short lit forks thrown out.
function clapModel(P = CLOUDFRONT.look) {
  const ring = []; for (let i = 0; i <= 24; i++) { const a = i * TAU / 24; ring.push([Math.cos(a), Math.sin(a), .08, .018]); }
  const out = [lit(tube(ring, hex(P.boltGlow), 3))];
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .2; out.push(lit(tube([[Math.cos(a) * .3, Math.sin(a) * .3, .3, .02], [Math.cos(a + .15) * .62, Math.sin(a + .15) * .62, .22, .015], [Math.cos(a - .1) * .95, Math.sin(a - .1) * .95, .1, 0]], hex(P.bolt), 3))); }
  return out;
}
// An echo bolt (cloudfront.ts CLOUDFRONT.echo): the bolt's jagged path, slimmer than a bolt and in the Echo glyph's violet (Tim,
// 2026-12-04, fixes: it should stand out from the bolts): a violet-white core with a violet strand flickering across it (the glow),
// no fork, a violet flash at its foot. Two shapes.
function echoBoltModel(seed, h = CLOUD_VIEW.close.lift) {
  const pts = [], n = 7; for (let k = 0; k <= n; k++) { const f = k / n, j = k === 0 || k === n ? 0 : (mix(seed * 31 + k) - .5) * .5 * (1 - Math.abs(2 * f - 1) * .4), j2 = k === 0 || k === n ? 0 : (mix(seed * 17 + k) - .5) * .3; pts.push([j, j2, h * (1 - f)]); }
  const glow = hex(L.echoGlow);
  return [lit(tube(pts.map(([x, y, z]) => [x, y, z, .021]), hex(L.echoCore), 3)), lit(tube(pts.map(([x, y, z], k) => [x + (k % 2 ? .04 : -.035), y + .02, z, .009]), glow, 3)), lit(part(E42, 0, 0, 0, .13, .13, .03, glow, 0, 0, 0, 0, true))];
}
// An echo bolt's chain arc (as arcModel, length 1 along +X): a thin violet-white strand.
function echoArcModel(seed) {
  const pts = [], n = 6; for (let k = 0; k <= n; k++) { const f = k / n, j = k === 0 || k === n ? 0 : (mix(seed * 13 + k) - .5) * .22, z = k === 0 || k === n ? 0 : (mix(seed * 7 + k) - .5) * .14 + Math.sin(f * Math.PI) * .1; pts.push([f - .5, j, z]); }
  return [lit(tube(pts.map(([x, y, z]) => [x, y, z, .016]), hex(L.echoCore), 3))];
}
export const CLOUD_MODELS = Object.freeze({ cloudfrontCloud: cloudModel(), cloudfrontFlash: cloudModel(true), cloudfrontRainCloud: cloudModel(false, true), cloudfrontRainFlash: cloudModel(true, true),
  cloudfrontBolt0: boltModel(1), cloudfrontBolt1: boltModel(2), cloudfrontBolt2: boltModel(3), cloudfrontArc0: arcModel(1), cloudfrontArc1: arcModel(2),
  cloudfrontRain0: rainModel(0), cloudfrontRain1: rainModel(1), cloudfrontRain2: rainModel(2), cloudfrontWave: waveModel(), cloudfrontClap: clapModel(),
  cloudfrontEchoBolt0: echoBoltModel(4), cloudfrontEchoBolt1: echoBoltModel(5), cloudfrontEchoArc: echoArcModel(3),
  // the Bloodstorm's (1541): the rain and the wave in blood, the bolts, arcs and clap black with gold accents
  cloudfrontRainBlood0: rainModel(0, BLOOD_LOOK), cloudfrontRainBlood1: rainModel(1, BLOOD_LOOK), cloudfrontRainBlood2: rainModel(2, BLOOD_LOOK), cloudfrontWaveBlood: waveModel(BLOOD_LOOK),
  cloudfrontBoltBlack0: boltModel(1, CLOUD_VIEW.close.lift, BLOOD_LOOK), cloudfrontBoltBlack1: boltModel(2, CLOUD_VIEW.close.lift, BLOOD_LOOK), cloudfrontBoltBlack2: boltModel(3, CLOUD_VIEW.close.lift, BLOOD_LOOK),
  cloudfrontArcBlack0: arcModel(1, BLOOD_LOOK), cloudfrontArcBlack1: arcModel(2, BLOOD_LOOK), cloudfrontClapBlack: clapModel(BLOOD_LOOK) });
export const CLOUD_TRIANGLES = Object.freeze(Object.fromEntries(Object.entries(CLOUD_MODELS).map(([k, parts]) => [k, parts.reduce((a, p) => a + p.mesh.length / 27, 0)])));

// ---------------------------------------------------------------- Standard View pieces
const JAG = new Float64Array(2 * 12); // a bolt's points (scratch, reused)
// Fills JAG with a jagged path from (x0, y0) to (x1, y1) in `n` steps (px), seeded; returns n.
function jag(x0, y0, x1, y1, n, amp, seed) {
  const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
  for (let k = 0; k <= n; k++) { const f = k / n, w = k === 0 || k === n ? 0 : (mix(seed * 29 + k) - .5) * amp * (1 - Math.abs(2 * f - 1) * .45); JAG[k * 2] = x0 + dx * f + nx * w; JAG[k * 2 + 1] = y0 + dy * f + ny * w; }
  return n;
}
function strokeJag(ctx, n) { ctx.beginPath(); ctx.moveTo(JAG[0], JAG[1]); for (let k = 1; k <= n; k++) ctx.lineTo(JAG[k * 2], JAG[k * 2 + 1]); ctx.stroke(); }
// A lightning stroke in three passes (deep sheath, glow, white core), alpha `a`, width scale `w`; with a fork when `fork`. `pal`
// its colours (a bolt's blue-white; an echo bolt's violet, ECHO_STROKE).
const BOLT_STROKE = Object.freeze({ deep: CLOUDFRONT.look.boltDeep, glow: CLOUDFRONT.look.boltGlow, core: CLOUDFRONT.look.bolt }), BLACK_STROKE = Object.freeze({ deep: BLOOD_LOOK.boltDeep, glow: BLOOD_LOOK.boltGlow, core: BLOOD_LOOK.bolt, deepA: .4, glowA: .95, glowW: 1.5 }) /* black body, a gold halo and a thin gold core */, ECHO_STROKE = Object.freeze({ deep: L.echoDeep, glow: L.echoGlow, core: L.echoCore });
function drawStroke(ctx, x0, y0, x1, y1, s, a, seed, w = 1, fork = true, still = false, pal = L === BLOOD_LOOK ? BLACK_STROKE : BOLT_STROKE) {
  const n = 7, amp = Math.min(s * .55, Math.hypot(x1 - x0, y1 - y0) * .18); jag(x0, y0, x1, y1, n, amp, seed);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.globalAlpha = (pal.deepA || .22) * a; ctx.strokeStyle = pal.deep; ctx.lineWidth = Math.max(3, s * .2 * w); strokeJag(ctx, n);
  ctx.globalAlpha = (pal.glowA || .55) * a; ctx.strokeStyle = pal.glow; ctx.lineWidth = Math.max(2, s * .085 * w * (pal.glowW || 1)); strokeJag(ctx, n);
  ctx.globalAlpha = a; ctx.strokeStyle = pal.core; ctx.lineWidth = Math.max(1.2, s * .032 * w); strokeJag(ctx, n);
  if (fork && !still) { const k = 3, fx0 = JAG[k * 2], fy0 = JAG[k * 2 + 1], ex = fx0 + (mix(seed * 7) - .5) * s * 1.1, ey = fy0 + (y1 - y0) * .32; jag(fx0, fy0, ex, ey, 4, s * .25, seed + 99);
    ctx.globalAlpha = .45 * a; ctx.strokeStyle = L.boltGlow; ctx.lineWidth = Math.max(1.5, s * .05 * w); strokeJag(ctx, 4); ctx.globalAlpha = .85 * a; ctx.strokeStyle = L.bolt; ctx.lineWidth = Math.max(1, s * .018 * w); strokeJag(ctx, 4); }
}
// The cumulus at screen (x, y) (its centre), radius `R` px: a dark belly, rolling puffs, a pale crown and rim light; `flash`
// (0..1) lights it from within; `rain` the deeper rain cloud. `roll` turns its puffs (held still under reduced motion).
// The cumulus's bumps (x, y, r in cloud radii; lit: the crown catches the light): a tall middle, lower shoulders, two small tops.
const BUMPS = [[-.7, -.02, .34, 0], [.7, .02, .32, 0], [-.4, -.24, .4, 1], [.36, -.22, .38, 1], [-.02, -.4, .42, 1], [.02, -.02, .48, 0], [-.18, -.12, .3, 1]];
export function drawCloudStd(ctx, x, y, R, roll, flash = 0, rain = false, still = false) {
  if (!(R > 0)) return; const dark = rain ? L.rainDark : L.dark, mid = rain ? L.rainMid : L.mid, crown = rain ? L.rainCrown : L.crown;
  ctx.save();
  const bx = (i) => x + BUMPS[i][0] * R + Math.sin(roll * 1.3 + i * 1.9) * R * .04, by = (i) => y + BUMPS[i][1] * R + Math.cos(roll * 1.1 + i * 2.3) * R * .03;
  ctx.globalAlpha = .22; ctx.fillStyle = mid; ctx.beginPath(); ctx.ellipse(x, y - R * .08, R * 1.32, R * .78, 0, 0, TAU); ctx.fill(); // a soft haze of vapour round it
  // the silhouette: a near-black edge round the whole mass, so it reads against any ground
  ctx.globalAlpha = .55; ctx.fillStyle = L.belly; ctx.beginPath(); ctx.ellipse(x, y + R * .2, R * 1.08, R * .42, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < BUMPS.length; i++) { ctx.beginPath(); ctx.arc(bx(i), by(i), BUMPS[i][2] * R + R * .06, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1; ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(x, y + R * .14, R * 1.02, R * .36, 0, 0, TAU); ctx.fill(); // the heavy base
  for (let i = 0; i < BUMPS.length; i++) { ctx.fillStyle = BUMPS[i][3] ? mid : dark; ctx.beginPath(); ctx.arc(bx(i), by(i), BUMPS[i][2] * R, 0, TAU); ctx.fill(); } // the body
  for (let i = 0; i < BUMPS.length; i++) { if (!BUMPS[i][3]) continue; const r = BUMPS[i][2] * R; // the crown lit from above
    ctx.fillStyle = crown; ctx.beginPath(); ctx.arc(bx(i) - r * .2, by(i) - r * .28, r * .62, 0, TAU); ctx.fill();
    ctx.globalAlpha = .3; ctx.fillStyle = L.rim; ctx.beginPath(); ctx.ellipse(bx(i) - r * .22, by(i) - r * .36, r * .5, r * .34, -.3, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; // a soft sunlit sheen, not a hard cap
    ctx.globalAlpha = .75; ctx.strokeStyle = L.rim; ctx.lineWidth = Math.max(1, R * .05); ctx.beginPath(); ctx.arc(bx(i), by(i), r * .95, Math.PI * 1.15, Math.PI * 1.7); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.globalAlpha = .8; ctx.fillStyle = L.belly; ctx.beginPath(); ctx.ellipse(x, y + R * .3, R * .92, R * .15, 0, 0, TAU); ctx.fill(); // the shade along the flat underside
  if (flash > .02) { const k = Math.min(1, flash) * (still ? .45 : 1); // lit from within
    ctx.globalAlpha = .4 * k; ctx.fillStyle = L.boltGlow; ctx.beginPath(); ctx.ellipse(x, y - R * .1, R * 1.0, R * .6, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = .8 * k; ctx.fillStyle = L.flash; ctx.beginPath(); ctx.ellipse(x + R * .05, y - R * .1, R * .48, R * .3, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = .95 * k; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(x + R * .08, y - R * .08, R * .2, R * .11, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// A cloud's light from within: its own strike's flash, and (not under reduced motion) a faint flicker now and then.
function cloudGlow(c, t, still) { const f = Math.max(0, Number(c.flash) || 0) / .3; if (still) return f; const tick = Math.floor(t * 7 + c.phase * 3), fl = mix(tick * 7 + c.i) > .93 ? CLOUD_VIEW.flicker * 4 : 0; return Math.min(1, f + fl); }

// ---------------------------------------------------------------- Standard View, under the actors (renderer.ts): shadows and puddles
export function drawCloudGround(ctx, game, toScreen, s, t, floor = false) {
  cloudLook(game); const K = game?.cloudfront; if (!K) return; const still = quiet(game);
  ctx.save(); try {
    for (const d of K.puddles) { if (!d.on) continue; PT.x = d.x; PT.y = d.y; const [x, y] = toScreen(PT), k = Math.min(1, d.life / .6, (d.max - d.life) / .25 + .2), kf = floor ? 1.3 : 1, R = d.r * s; // kf: Close View's floor is dimly lit
      ctx.globalAlpha = .62 * k * kf; ctx.fillStyle = L.puddle; ctx.beginPath(); ctx.ellipse(x, y, R, R * .58, 0, 0, TAU); ctx.fill(); // the glossy pool
      ctx.globalAlpha = .25 * k * kf; ctx.fillStyle = L.puddleHi; ctx.beginPath(); ctx.ellipse(x - R * .2, y - R * .12, R * .45, R * .16, -.2, 0, TAU); ctx.fill(); // the sky caught in it
      ctx.globalAlpha = Math.min(1, .7 * k * kf); ctx.strokeStyle = L.puddleRim; ctx.lineWidth = Math.max(1, s * .025); ctx.stroke();
      ctx.globalAlpha = .85 * k; ctx.strokeStyle = L.foam; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.ellipse(x - R * .12, y - R * .08, R * .62, R * .3, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke(); // the sheen
      if (d.storm) { ctx.globalAlpha = .3 * k * kf; ctx.fillStyle = L.soaked; ctx.beginPath(); ctx.ellipse(x, y, R, R * .58, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = Math.min(1, .9 * k * kf); ctx.strokeStyle = L.boltGlow; ctx.lineWidth = Math.max(1.5, s * .045); ctx.beginPath(); ctx.ellipse(x, y, R * 1.02, R * .6, 0, 0, TAU); ctx.stroke(); // Movement Mastery's storm puddle (cloudfront.ts stormPuddle): a charged rim
        for (let i = 0; i < 2; i++) { const a = mix(d.seq * 7 + i + (still ? 0 : Math.floor(t * 12))) * TAU, b = a + .9; drawStroke(ctx, x + Math.cos(a) * R, y + Math.sin(a) * R * .58, x + Math.cos(b) * R * .85, y + Math.sin(b) * R * .5, s * .35, .75 * k, d.seq * 3 + i, .5, false, still); } } // and sparks crawling round it
      if (!still && K.rain.on) { const ph = (t * 1.3 + mix(d.seq) ) % 1; ctx.globalAlpha = .4 * k * (1 - ph); ctx.strokeStyle = L.puddleHi; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x + (mix(d.seq * 3) - .5) * R, y + (mix(d.seq * 5) - .5) * R * .4, R * .45 * ph, R * .25 * ph, 0, 0, TAU); ctx.stroke(); } // ripples
      if (d.zap > 0) { const z = d.zap / .35; ctx.globalAlpha = (still ? .3 : .55) * z; ctx.fillStyle = L.boltGlow; ctx.beginPath(); ctx.ellipse(x, y, R, R * .58, 0, 0, TAU); ctx.fill(); // the puddle carries the bolt
        for (let i = 0; i < 3; i++) { const a = mix(d.seq * 9 + i + Math.floor(t * 20)) * TAU; drawStroke(ctx, x - Math.cos(a) * R * .8, y - Math.sin(a) * R * .45, x + Math.cos(a) * R * .8, y + Math.sin(a) * R * .45, s * .5, .8 * z, d.seq * 5 + i, .6, false, still); } }
    }
    ctx.globalAlpha = 1;
    if (!floor && cloudWorn(game.save)) for (const c of K.clouds) { if (!c.on || !Number.isFinite(c.x)) continue; PT.x = c.x; PT.y = c.y + .35; const [x, y] = toScreen(PT), R = (c.i ? CLOUDFRONT.cloud.extraSize : CLOUDFRONT.cloud.size) * s; // its shadow on the ground
      ctx.globalAlpha = .22; ctx.fillStyle = "#05070c"; ctx.beginPath(); ctx.ellipse(x, y, R * 1.05, R * .4, 0, 0, TAU); ctx.fill(); }
    for (const q of K.waves) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), back = Math.min(CLOUDFRONT.wave.range - q.left, 2.5) * s; // its wake on the ground
      ctx.globalAlpha = .28; ctx.strokeStyle = L.water; ctx.lineWidth = CLOUDFRONT.wave.half * s * 1.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - q.dx * back, y - q.dy * back); ctx.stroke();
      ctx.globalAlpha = .35; ctx.strokeStyle = L.foam; ctx.lineWidth = Math.max(1, s * .03); for (let i = -1; i <= 1; i += 2) { const ox = -q.dy * i * CLOUDFRONT.wave.half * s * .8, oy = q.dx * i * CLOUDFRONT.wave.half * s * .8; ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(x + ox - q.dx * back, y + oy - q.dy * back); ctx.stroke(); } }
  } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- both views: the effects pass (combat-visuals.ts)
const BOLT_KINDS0 = ["cloudfrontBolt0", "cloudfrontBolt1", "cloudfrontBolt2"], ECHO_KINDS = ["cloudfrontEchoBolt0", "cloudfrontEchoBolt1"], ARC_KINDS0 = ["cloudfrontArc0", "cloudfrontArc1"], RAIN_KINDS0 = ["cloudfrontRain0", "cloudfrontRain1", "cloudfrontRain2"];
const BOLT_BLACK = ["cloudfrontBoltBlack0", "cloudfrontBoltBlack1", "cloudfrontBoltBlack2"], ARC_BLACK = ["cloudfrontArcBlack0", "cloudfrontArcBlack1"], RAIN_BLOOD = ["cloudfrontRainBlood0", "cloudfrontRainBlood1", "cloudfrontRainBlood2"];
// Close View's model kinds this frame (the Bloodstorm's while it is on): bolts, arcs, rain, wave and clap.
export const cloudKinds = (game) => (bloodWater(game) ? CLOUD_KINDS_BLOOD : CLOUD_KINDS);
const CLOUD_KINDS = Object.freeze({ bolt: BOLT_KINDS0, arc: ARC_KINDS0, rain: RAIN_KINDS0, wave: "cloudfrontWave", clap: "cloudfrontClap" }), CLOUD_KINDS_BLOOD = Object.freeze({ bolt: BOLT_BLACK, arc: ARC_BLACK, rain: RAIN_BLOOD, wave: "cloudfrontWaveBlood", clap: "cloudfrontClapBlack" });
export function drawCloudfront(ctx, game, toScreen, s, t, floor = null) {
  cloudLook(game); const K = game?.cloudfront; if (!K) return; const CK = cloudKinds(game), BOLT_KINDS = CK.bolt, ARC_KINDS = CK.arc, RAIN_KINDS = CK.rain; const still = quiet(game), low = lowTier(game), up = floor ? 0 : CLOUD_VIEW.up, worn = cloudWorn(game.save), rain = cloudAwake(game.save);
  ctx.save(); try {
    if (floor) drawCloudGround(ctx, game, toScreen, s, t, true); // Close View: the puddles and the wave's wake on the floor (Standard View draws them under the actors)
    // the wave's crest
    for (const q of K.waves) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), W = CLOUDFRONT.wave, yaw = Math.atan2(q.dy, q.dx);
      if (floor) { ctx.globalAlpha = .3; ctx.fillStyle = L.waterDeep; ctx.beginPath(); ctx.ellipse(x, y, W.half * s, W.half * s * .45, yaw + Math.PI / 2, 0, TAU); ctx.fill(); if (liftedView(floor, q, CK.wave, q.x, q.y, CLOUD_VIEW.close.waveLift, yaw, W.half, 1, t)) continue; }
      const nx = -q.dy, ny = q.dx, H = s * .34 * (up ? 1 : 0), N = CLOUD_VIEW.waveFoam, hw = W.half * s, body = s * .75, j = still ? 0 : t * 9;
      // the body of water behind the crest: a curved band, deep at the back, rising to the crest
      ctx.globalAlpha = .55; ctx.fillStyle = L.waterDeep; ctx.beginPath();
      for (let i = 0; i <= 10; i++) { const f = i / 5 - 1, b = -.24 * f * f * s; ctx.lineTo(x + nx * f * hw + q.dx * b, y + ny * f * hw + q.dy * b - H * .7); }
      for (let i = 10; i >= 0; i--) { const f = i / 5 - 1, b = -.24 * f * f * s - body * (1 - .35 * f * f); ctx.lineTo(x + nx * f * hw * 1.05 + q.dx * b, y + ny * f * hw * 1.05 + q.dy * b); }
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .8; ctx.fillStyle = L.water; ctx.beginPath();
      for (let i = 0; i <= 10; i++) { const f = i / 5 - 1, b = -.24 * f * f * s; ctx.lineTo(x + nx * f * hw + q.dx * b, y + ny * f * hw + q.dy * b - H); }
      for (let i = 10; i >= 0; i--) { const f = i / 5 - 1, b = -.24 * f * f * s - body * .4 * (1 - .4 * f * f); ctx.lineTo(x + nx * f * hw + q.dx * b, y + ny * f * hw + q.dy * b - H * .35); }
      ctx.closePath(); ctx.fill(); // the rising face
      // the breaking lip: a broken line of white foam along the crest, and its curl tumbling forward
      ctx.lineCap = "round"; ctx.strokeStyle = L.foam; ctx.fillStyle = L.foam;
      ctx.globalAlpha = .95; ctx.lineWidth = s * .075; ctx.lineJoin = "round"; ctx.beginPath();
      for (let i = 0; i <= 12; i++) { const f = i / 6 - 1, b = -.24 * f * f * s + s * .04, wob = Math.sin(j + i * 1.7) * s * .022; const px = x + nx * f * hw * .97 + q.dx * b, py = y + ny * f * hw * .97 + q.dy * b - H + wob; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke(); // the lip, breaking white along its whole length
      for (let i = 0; i < N; i++) { const f = (i + .5) / N * 2 - 1, b = -.24 * f * f * s - s * (.08 + .1 * mix(i * 5 + q.seq)), wob = Math.sin(j + i * 2.1) * s * .02; ctx.globalAlpha = .6 + .3 * mix(i + q.seq * 3);
        ctx.beginPath(); ctx.arc(x + nx * f * hw + q.dx * b, y + ny * f * hw + q.dy * b - H * .6 + wob, s * (.03 + .03 * mix(i * 3 + q.seq)), 0, TAU); ctx.fill(); } // foam streaking down the face behind the lip
      if (!still && !low) { ctx.globalAlpha = .7; for (let i = 0; i < 8; i++) { const f = mix(q.seq * 11 + i) * 2 - 1, k = (t * 3 + mix(i * 7)) % 1; ctx.beginPath(); ctx.arc(x + nx * f * hw + q.dx * k * s * .5, y + ny * f * hw + q.dy * k * s * .5 - H - Math.sin(k * Math.PI) * s * .35, s * .035 * (1 - k * .6), 0, TAU); ctx.fill(); } } } // spray thrown ahead
    // the clouds
    if (worn) for (const c of K.clouds) { if (!c.on || !Number.isFinite(c.x)) continue; PT.x = c.x; PT.y = c.y; const [x, y] = toScreen(PT), orig = c.i === 0, wet = orig && rain, size = orig ? CLOUDFRONT.cloud.size : CLOUDFRONT.cloud.extraSize, born = c.born > 0 ? 1 - c.born / CLOUDFRONT.cloud.born : 1, glow = cloudGlow(c, t, still);
      const fade = !orig && c.life < .6 ? Math.max(.35, c.life / .6) : 1, swell = !orig && c.life < .6 && !still ? 1 + .12 * Math.sin(t * 40) : 1; // an extra about to pop swells and shudders
      if (floor) { ctx.globalAlpha = .26; ctx.fillStyle = "#05070c"; ctx.beginPath(); ctx.ellipse(x, y, size * s * 1.05, size * s * .55, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        const kind = wet ? (glow > .2 ? "cloudfrontRainFlash" : "cloudfrontRainCloud") : glow > .2 ? "cloudfrontFlash" : "cloudfrontCloud", yaw = still ? c.phase : c.phase + t * CLOUD_VIEW.roll * .25;
        if (liftedView(floor, c, kind, c.x, c.y, c.z * (CLOUD_VIEW.close.lift / CLOUDFRONT.cloud.lift), yaw, (size / CLOUDFRONT.cloud.size) * CLOUD_VIEW.close.scale * born * swell * fade, 1, t)) continue; }
      drawCloudStd(ctx, x, y - c.z * s * up, size * s * born * swell * (.85 + .15 * fade), still ? c.phase : c.phase + t * CLOUD_VIEW.roll, glow, wet, still); }
    // the rain under the awakened cloud
    const o = K.clouds[0];
    if (worn && K.rain.on && o.on && Number.isFinite(o.x)) { PT.x = o.x; PT.y = o.y; const [x, y] = toScreen(PT), R = CLOUDFRONT.rain.radius, frame = still ? 0 : Math.floor(K.rainAnim * 9) % 3;
      if (floor) { ctx.globalAlpha = .12; ctx.fillStyle = L.soaked; ctx.beginPath(); ctx.ellipse(x, y, R * s, R * s * .6, 0, 0, TAU); ctx.fill(); }
      if (!(floor && liftedView(floor, K.rain, RAIN_KINDS[frame], o.x, o.y, CLOUD_VIEW.close.rainLift, 0, 1, 1, t))) {
        const top = y - o.z * s * up + s * .2, n = low ? CLOUD_VIEW.rainStreaks / 2 : CLOUD_VIEW.rainStreaks; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1, s * .026);
        if (up) { ctx.globalAlpha = .16; ctx.fillStyle = L.rainDark; ctx.beginPath(); ctx.moveTo(x - R * s * .7, top); ctx.lineTo(x + R * s * .7, top); ctx.lineTo(x + R * s * .9, y); ctx.lineTo(x - R * s * .9, y); ctx.closePath(); ctx.fill(); } // the grey veil of rain
        for (let i = 0; i < n; i++) { const ox = (mix(i * 7 + 1) - .5) * 2 * R * s * .9, oy = (mix(i * 11 + 2) - .5) * 2 * R * s * .5, ph = still ? mix(i * 5) : (K.rainAnim * CLOUD_VIEW.rainFall + mix(i * 5)) % 1, gy = y + oy, sy = top + (gy - top) * ph;
          ctx.globalAlpha = .8 * (1 - ph * .3); ctx.strokeStyle = `${L.rainStreak}.95)`; ctx.beginPath(); ctx.moveTo(x + ox * .85 + s * .06, sy - s * .45); ctx.lineTo(x + ox * .85 - s * .02, sy); ctx.stroke();
          if (ph > .82) { ctx.globalAlpha = .5; ctx.strokeStyle = L.puddleHi; ctx.beginPath(); ctx.ellipse(x + ox * .85, gy, s * .06 * (ph - .8) * 5, s * .025 * (ph - .8) * 5, 0, 0, TAU); ctx.stroke(); } } } }
    // the bolts and the chain arcs; an echo bolt (b.echo) thinner, fainter, unforked and violet (CLOUD_VIEW.echo); in Close View
    // it stands on a soft violet glow on the floor
    for (const b of K.bolts) { if (!(b.life > 0)) continue; const k = b.life / b.max, flick = still ? .7 : (k > .55 ? 1 : .45 + .55 * mix(b.seed * 3 + Math.floor(t * 60))), EV = CLOUD_VIEW.echo, a = Math.min(1, k * 1.6) * flick * (b.echo ? EV.alpha : 1);
      if (floor) { if (b.chain) { const yaw = Math.atan2(b.y1 - b.y0, b.x1 - b.x0), d = Math.hypot(b.x1 - b.x0, b.y1 - b.y0); if (d > .05 && liftedView(floor, b, b.echo ? "cloudfrontEchoArc" : ARC_KINDS[b.seed % 2], (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.max(b.z0, b.z1), yaw, d, 1, t)) continue; }
        else if (liftedView(floor, b, b.echo ? ECHO_KINDS[b.seed % 2] : BOLT_KINDS[b.seed % 3], b.x1, b.y1, 0, b.seed * .7, CLOUD_VIEW.close.boltScale, 1, t)) { PT.x = b.x1; PT.y = b.y1; const [x, y] = toScreen(PT), f = b.echo ? EV.impact : 1; ctx.globalAlpha = .45 * a * (still ? .5 : 1); ctx.fillStyle = b.echo ? L.echoGlow : L.flash;
          if (b.echo) { const g = f * EV.glow; ctx.globalAlpha = .22 * a * (still ? .5 : 1); ctx.beginPath(); ctx.ellipse(x, y, s * .7 * g, s * .4 * g, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = .5 * a * (still ? .5 : 1); ctx.fillStyle = L.echoCore; } // the echo's violet glow, a white-violet heart
          ctx.beginPath(); ctx.ellipse(x, y, s * .7 * f, s * .4 * f, 0, 0, TAU); ctx.fill(); continue; } }
      PT.x = b.x0; PT.y = b.y0; const [x0, y0] = toScreen(PT); PT.x = b.x1; PT.y = b.y1; const [x1, y1] = toScreen(PT);
      drawStroke(ctx, x0, y0 - b.z0 * s * up, x1, y1 - b.z1 * s * up, s, a * (still ? .7 : 1), b.seed, (b.chain ? .7 : 1) * (b.echo ? EV.width : 1), !b.chain && !b.echo && !low, still, b.echo ? ECHO_STROKE : L === BLOOD_LOOK ? BLACK_STROKE : BOLT_STROKE); }
    // impacts, pops, splits and splashes
    for (const f of K.bursts) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, e = 1 - k, dim = still ? .5 : 1;
      if (f.kind === "impact") { const R = f.r * s * (still ? .8 : .4 + .8 * e); ctx.globalAlpha = .8 * k * dim; ctx.fillStyle = L.flash; ctx.beginPath(); ctx.ellipse(x, y, R * .5 * k + 2, R * .3 * k + 1, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = .7 * k * dim; ctx.strokeStyle = L.boltGlow; ctx.lineWidth = Math.max(1.2, s * .05 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, TAU); ctx.stroke();
        if (!still) { ctx.strokeStyle = L.bolt; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + f.x * 3, r0 = R * .3, r1 = R * (.7 + .5 * e); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .55 - s * .1 * e); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * .55 - s * .3 * e); } ctx.stroke(); } // sparks
        continue; }
      if (f.kind === "spark") { const S = CLOUD_VIEW.spark, R = f.r * s * (still ? .8 : .45 + .75 * e); // Conductive: the water on a Soaked foe flashes with the strike
        ctx.globalAlpha = .55 * k * dim; ctx.fillStyle = L.soaked; ctx.beginPath(); ctx.ellipse(x, y - s * .25, R * .55, R * .4, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = .9 * k * dim; ctx.fillStyle = L.bolt; ctx.beginPath(); ctx.ellipse(x, y - s * .25, R * .22 * k + 1, R * .16 * k + 1, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = L.bolt; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath();
        for (let i = 0; i < (still ? 3 : S.rays); i++) { const a = mix(Math.floor(f.x * 53 + f.y * 17) + i) * TAU, r0 = R * .2, r1 = R * (.65 + .35 * mix(i * 9 + Math.floor(f.y * 7))), bend = (mix(i * 3 + Math.floor(f.x * 11)) - .5) * .8;
          ctx.moveTo(x + Math.cos(a) * r0, y - s * .25 + Math.sin(a) * r0 * .6); ctx.lineTo(x + Math.cos(a + bend) * r1 * .6, y - s * .25 + Math.sin(a + bend) * r1 * .36); ctx.lineTo(x + Math.cos(a) * r1, y - s * .25 + Math.sin(a) * r1 * .6); }
        ctx.stroke(); continue; }
      if (f.kind === "pop") { const R = f.r * s * (still ? .9 : .3 + .8 * Math.sqrt(e)), lift = s * CLOUDFRONT.cloud.extraLift * up * (1 - e * .6);
        if (floor) liftedView(floor, f, CK.clap, f.x, f.y, .1, f.x * 3, f.r * (still ? .9 : .3 + .8 * Math.sqrt(e)), 1, t);
        ctx.globalAlpha = .12 * k * dim; ctx.fillStyle = L.boltGlow; ctx.beginPath(); ctx.ellipse(x, y, R, R * .58, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = .85 * k * k; ctx.strokeStyle = L.flash; ctx.lineWidth = Math.max(1.5, s * .05 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .58, 0, 0, TAU); ctx.stroke(); // the clap's thin ring racing out on the ground
        if (!still && e < .5) for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + f.x * 2.3; drawStroke(ctx, x, y - lift, x + Math.cos(a) * s * .75, y - lift + Math.sin(a) * s * .4, s * .7, (1 - e / .5) * .9, Math.floor(f.x * 31) + i, .55, false, still); } // forks thrown out from the burst
        if (e < .35 && up) { ctx.globalAlpha = (1 - e / .35) * dim; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x, y - lift, s * .2 * (1 + e), 0, TAU); ctx.fill(); drawStroke(ctx, x, y - lift, x + (mix(f.x * 9) - .5) * s * .4, y, s, (1 - e / .35) * dim, Math.floor(f.x * 97 + f.y * 13), .8, false, still); } // the flash where it burst, and its bolt to the ground
        ctx.fillStyle = L.mid; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .4, d = s * CLOUDFRONT.cloud.extraSize * (.6 + 1.6 * e); ctx.globalAlpha = .5 * k; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y - lift + Math.sin(a) * d * .5, s * .16 * k + 1, 0, TAU); ctx.fill(); } // the cloud torn to shreds
        continue; }
      if (f.kind === "split") { const R = f.r * s * (.5 + e), lift = s * CLOUDFRONT.cloud.lift * up, dim2 = still ? .45 : 1; // the cloud tears apart in a flash
        if (floor) liftedView(floor, f, CK.clap, f.x, f.y, CLOUD_VIEW.close.lift - .1, f.x * 5, .35 + .5 * e, 1, t);
        ctx.globalAlpha = .7 * k * dim2; ctx.fillStyle = L.flash; ctx.beginPath(); ctx.ellipse(x, y - lift, s * .45 * (1 - e * .5), s * .26 * (1 - e * .5), 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = .6 * k; ctx.strokeStyle = L.rim; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(x, y - lift, R, R * .5, 0, 0, TAU); ctx.stroke();
        if (!floor && !still) for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + f.x; drawStroke(ctx, x, y - lift, x + Math.cos(a) * R, y - lift + Math.sin(a) * R * .5, s * .6, k * .9, Math.floor(f.y * 17) + i, .5, false, still); } // arcs to the new clouds
        continue; }
      if (f.kind === "splash") { ctx.fillStyle = L.foam; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2, d = f.r * s * (.4 + .8 * e); ctx.globalAlpha = .7 * k; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .55 - s * .3 * Math.sin(Math.PI * e) * (up ? 1 : 0), s * .05, 0, TAU); ctx.fill(); } }
    }
    // the marks: Soaked (drops) and Shocked (sparks) on the foes
    const now = Number(game.lastUpdateNow) || 0;
    if (game.gourd && gourdStormOn(game, now)) for (const pool of STORM_POOLS) for (const r of game.gourd[pool] || []) if (r.on && !(floor && r.phase !== "run")) { PT.x = r.x; PT.y = r.y; const [x, y] = toScreen(PT); stormCrackle(ctx, x, y - (r.phase === "run" ? 0 : s * .3), s * (r.scale || 1), r.seq, t, still, low); } // Storm Hands: the water fists crackle (Close View: on the ripples only; a risen fist is a model and its crackle with it, benders-gourd-view.ts waterCrackle)
    if (!low) for (const e of game.enemies || []) { if (!e || e.dead) continue; const w = soaked(e, now), z = shocked(e, now); if (!w && !z) continue; PT.x = e.x + .5; PT.y = e.y + .45; const [x, y] = toScreen(PT), top = y - s * (floor ? .1 : .75);
      if (w) { ctx.fillStyle = L.soaked; for (let i = 0; i < 3; i++) { const ph = still ? .3 : (t * 1.6 + i / 3) % 1; ctx.globalAlpha = .8 * (1 - ph); ctx.beginPath(); ctx.ellipse(x + (i - 1) * s * .16, top + ph * s * .4, s * .035, s * .05, 0, 0, TAU); ctx.fill(); } }
      if (z && !still) { ctx.strokeStyle = L.shock; ctx.lineWidth = 1; ctx.globalAlpha = .8; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = mix(Math.floor(t * 18) * 3 + i + (e.x * 7 | 0)) * TAU, r = s * .28; ctx.moveTo(x + Math.cos(a) * r * .4, top + s * .2 + Math.sin(a) * r * .3); ctx.lineTo(x + Math.cos(a) * r, top + s * .2 + Math.sin(a) * r * .6); } ctx.stroke(); } }
  } finally { ctx.restore(); }
}

// Storm Hands (benders-gourd.ts GOURD_STORM): a few jagged arcs round a water fist at (x, y), re-struck `look.rate` times a
// second (held still under reduced motion; fewer arcs on the low tier). No allocation: the path is drawn twice (a glow, a core).
const STORM_POOLS = Object.freeze(["ripples", "extras"]), STORM_BLACK = Object.freeze({ ...GOURD_STORM.look, core: LG.spark, glow: LG.glow }); // the Bloodstorm: black with gold
function stormCrackle(ctx, x, y, s, seq, t, still, low) {
  const C = L === BLOOD_LOOK ? STORM_BLACK : GOURD_STORM.look, n = low ? 1 : C.arcs, beat = still ? 0 : Math.floor(t * C.rate), r = C.r * s;
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalAlpha = C.alpha * (pass ? 1 : .55) * (still ? .6 : 1); ctx.strokeStyle = pass ? C.core : C.glow; ctx.lineWidth = Math.max(1, s * C.width * (pass ? 1 : 2.4)); ctx.lineCap = "round"; ctx.beginPath();
    for (let a = 0; a < n; a++) { const a0 = mix(seq * 13 + a * 7 + beat * 101) * TAU; ctx.moveTo(x + Math.cos(a0) * r * .25, y + Math.sin(a0) * r * .18);
      for (let j = 1; j <= C.jags; j++) { const f = j / C.jags, ang = a0 + (mix(seq * 7 + a * 5 + j + beat * 37) - .5) * 1.3; ctx.lineTo(x + Math.cos(ang) * r * (.25 + .75 * f), y + Math.sin(ang) * r * (.18 + .5 * f) - s * .12 * f); } }
    ctx.stroke(); }
}

// ---------------------------------------------------------------- the find in the world: a lightning-struck weathervane
export function drawStormBell(ctx, o, s, now = 0) {
  const cx = (o.x + .5) * s, cy = (o.y + .7) * s, taken = o.state === "opened", pulse = taken ? 0 : .5 + .5 * Math.sin(now / 420 + o.x);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(CLOUD_FIND.drawn, CLOUD_FIND.drawn); ctx.translate(-cx, -cy);
  ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .04, s * .34, s * .09, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = "#4a4640"; ctx.fillRect(cx - s * .16, cy - s * .1, s * .32, s * .12); // its stone foot
  ctx.strokeStyle = taken ? "#3a3632" : "#5d5852"; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.moveTo(cx, cy - s * .1); ctx.lineTo(cx, cy - s * .95); ctx.stroke(); // the iron mast
  ctx.lineWidth = Math.max(1.5, s * .035); ctx.beginPath(); ctx.moveTo(cx - s * .28, cy - s * .78); ctx.lineTo(cx + s * .3, cy - s * .78); ctx.moveTo(cx + s * .3, cy - s * .78); ctx.lineTo(cx + s * .2, cy - s * .86); ctx.moveTo(cx - s * .28, cy - s * .78); ctx.lineTo(cx - s * .34, cy - s * .7); ctx.stroke(); // the vane and its arrow
  if (!taken) { drawCloudStd(ctx, cx + s * .05, cy - s * 1.25, s * .3, now / 2400, pulse > .9 ? 1 : 0, false, false);
    if (pulse > .9) drawStroke(ctx, cx + s * .05, cy - s * 1.15, cx, cy - s * .95, s * .6, (pulse - .9) * 10, Math.floor(now / 500), .6, false, false); }
  else { ctx.globalAlpha = .6; ctx.fillStyle = "#1d1a17"; ctx.beginPath(); ctx.ellipse(cx, cy - s * .02, s * .2, s * .06, 0, 0, TAU); ctx.fill(); } // scorched
  ctx.restore();
}

// ---------------------------------------------------------------- the dance in Standard View
// The weight pass (Tim, 2026-12-11: a modest Standard View gesture; r1152 kept the dance Close View only). Each press that splits or
// pops (cloudfront.ts sampleCloudDance, the same beats as Close View) raises both arms on her sprite (renderer.ts), the small
// black remote with its blue jewels in her right hand. `dir` each key's hands' direction from the shoulders [her side (+ her
// left), screen down], the `cross` hand (+1 her right: nw's) reaching across her chest `crossReach` of `reach` tiles; the wind-up
// draws both hands low the other way (`antic`); the overshoot carries them `overReach` further and `overLift` tiles higher; the
// hold breathes `breath` tiles. Her body (applied about her feet): the knees give `anticSquash` into the wind-up and `landSquash`
// as she comes down, she stretches `overStretch` and tips `tilt` rad toward the pose's side at the overshoot, and breathes
// `breathSquash`. Her left is the screen's right when she faces us, its left from behind; side-on, the pose's side is ahead of her.
// Reduced motion: the pose itself, no beats (the sampler's shares are 0). No allocation.
export const CLOUD_DANCE_STD = Object.freeze({
  nw: Object.freeze({ dir: Object.freeze([.7, -.72]), antic: Object.freeze([-.55, .55]), side: 1, cross: 1 }),
  ne: Object.freeze({ dir: Object.freeze([-.7, -.72]), antic: Object.freeze([.55, .55]), side: -1, cross: -1 }),
  up: Object.freeze({ dir: Object.freeze([0, -1]), antic: Object.freeze([0, .7]), side: 0, cross: 0, spread: .14 }),
  reach: .5, crossReach: .82, overReach: .12, overLift: .08, breath: .018, rest: Object.freeze([0, .3]),
  anticSquash: .08, landSquash: .05, overStretch: .05, breathSquash: .012, tilt: .08,
  arm: Object.freeze({ sleeve: "#3b2e23", hand: "#e0b48c", width: .07, palm: .05, shoulderY: .38, shoulderX: .13, sideX: .04 }),
  remote: Object.freeze({ len: .16, wide: .05, body: "#16171a", jewel: "#5aa6ff" }),
});
const STD_DANCE = { key: "", weight: 0, antic: 0, over: 0, breath: 0, land: 0, tilt: 0, dx: 0, dy: 0, squash: 0, her: 1 };
// Her body's share of the dance now (renderer.ts), or null: `tilt` (rad), `dx`/`dy` (px, none) and `squash` about her feet.
export function cloudDanceStdBody(game, still, facing) {
  const D = sampleCloudDance(game, STD_DANCE, still), K = CLOUD_DANCE_STD[D.key]; if (!K || !(D.weight > 0 || D.antic > 0 || D.land > 0)) return null;
  const S = CLOUD_DANCE_STD, her = facing === "up" || facing === "left" ? -1 : 1;
  D.her = her; D.dx = 0; D.dy = 0; D.tilt = her * K.side * S.tilt * (D.over * D.weight - .5 * D.antic);
  D.squash = S.anticSquash * D.antic + S.landSquash * D.land - S.overStretch * D.over * D.weight - S.breathSquash * D.breath * D.weight; return D;
}
// The arms and the remote over her sprite (`cx` her centre, `top` her sprite's top, px), inside the body's transform.
export function drawCloudDanceStd(ctx, cx, top, s, facing, D) {
  const K = D && CLOUD_DANCE_STD[D.key]; if (!K) return;
  const S = CLOUD_DANCE_STD, A = S.arm, R = S.remote, side = facing === "right" ? 1 : facing === "left" ? -1 : 0, sy = top + A.shoulderY * s, w = D.weight, an = D.antic, sum = w + an, rest = 1 - Math.min(1, sum);
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let h = -1; h <= 1; h += 2) { // h: -1 her left arm, +1 her right (the remote's)
    const herSide = -h, sx = cx + (side ? side * A.sideX * s + h * A.sideX * .8 * s : D.her * herSide * A.shoulderX * s); // side-on, the two shoulders a little apart
    const crossing = K.cross === h, rr = S.reach * (crossing ? S.crossReach : 1) * (1 + S.overReach * D.over), spread = (K.spread || 0) * herSide * D.her;
    const px = (D.her * K.dir[0] + spread) * rr, py = K.dir[1] * rr - S.overLift * D.over + S.breath * D.breath, qx = D.her * K.antic[0] * S.reach, qy = K.antic[1] * S.reach;
    const ww = sum > 1 ? w / sum : w, aa = sum > 1 ? an / sum : an, hx = sx + s * (px * ww + qx * aa + S.rest[0] * rest), hy = sy + s * (py * ww + qy * aa + S.rest[1] * rest);
    const ex = (sx + hx) / 2 + herSide * D.her * .03 * s, ey = (sy + hy) / 2 + .03 * s;
    ctx.globalAlpha = Math.min(1, sum * 2); ctx.strokeStyle = A.sleeve; ctx.lineWidth = Math.max(2, s * A.width); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(ex, ey, hx, hy); ctx.stroke();
    ctx.fillStyle = A.hand; ctx.beginPath(); ctx.arc(hx, hy, Math.max(1.5, s * A.palm), 0, TAU); ctx.fill();
    if (h > 0) { const a = Math.atan2(hy - ey, hx - ex); ctx.translate(hx, hy); ctx.rotate(a); // the remote along her forearm, past the hand
      ctx.fillStyle = R.body; ctx.fillRect(0, -R.wide * s / 2, R.len * s, R.wide * s);
      ctx.fillStyle = R.jewel; for (let j = 0; j < 2; j++) { ctx.beginPath(); ctx.arc(R.len * s * (.62 + j * .22), 0, Math.max(.8, R.wide * s * .3), 0, TAU); ctx.fill(); }
      ctx.rotate(-a); ctx.translate(-hx, -hy); }
  }
  ctx.restore();
}
