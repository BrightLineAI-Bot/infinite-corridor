// Static Tide's look (gourd-static.ts holds the rules; Tim, 2026-12-29). Standard View: a water sheen on every Soaked foe, small
// sparks round a charged foe that grow and multiply as its charge fills, bright jagged arcs jumping conduit to conduit on a
// discharge with a flash on its first foe, and Conduit's faint crackling field. Close View: the arcs lifted off the floor as the
// Cloudfront's chain arcs (cloudfront-view.ts CLOUD_MODELS cloudfrontArc0/1, through sky-hammer.ts liftedView: no new model, no new
// triangles); the sheen is the gourd's own Soaked drops and puddle and the sparks and field its crackle model
// (benders-gourd-view.ts soakToSlots, inside the water's own slot budget); the field's ring and the burst stay on the floor here.
// Reduced motion and safe mode: no flashes or flicker (the arcs and sparks held still, dimmer; the burst a thin ring), fewer sparks
// on the low tier. Presentation only; no allocation a frame (one scratch path, the rule pools' own records).
import { GOURD_STATIC } from "./gourd-static.js?v=r1575-9a6e37b212ca";
import { soaked } from "./cloudfront.js?v=r1575-9a6e37b212ca";
import { liftedView } from "./sky-hammer.js?v=r1575-9a6e37b212ca";
import { hypot2 } from "./close-view-mesh.js?v=r1575-9a6e37b212ca";
import { bloodWater, BLOOD_WATER } from "./bloodstorm.js?v=r1575-9a6e37b212ca"; // the Bloodstorm (1541): Soaked's sheen in blood, the charge black with gold accents

export const GOURD_STATIC_VIEW = Object.freeze({
  sheen: "#9fd8ff", gloss: "#f2fbff", core: "#f4fbff", glow: "#8fd3ff", deep: "#3d7dff", field: "#a9dcff",
  sheenAlpha: .36, sheenR: Object.freeze([.3, .2]), sheenUp: -.05, // the sheen: an ellipse over the body (tiles across, up), `sheenUp` tiles above the feet
  sparks: 4, sparkR: Object.freeze([.22, .5]), sparkJags: 3, rate: 12, sparkUp: .12, // up to `sparks` strokes, reaching `sparkR` [empty, full] tiles
  arcLift: .45, arcJags: 7, arcAmp: .22, flicker: .35, // the arcs `arcLift` tiles up (Standard View), `arcAmp` of their length jagged
  burstR: .55, rays: 6, fieldR: .62, fieldAlpha: .35, fieldJags: 3, maxFoes: 10, // the burst's reach (tiles) and rays; Conduit's ring (tiles); at most `maxFoes` foes marked a frame
  still: .6, // reduced motion: everything held at this alpha
  arcKinds: Object.freeze(["cloudfrontArc0", "cloudfrontArc1"]),
});
// The look this frame (drawGourdStatic sets it): Static Tide's own, or the Bloodstorm's (bloodstorm.ts BLOOD_WATER).
const LG = BLOOD_WATER.lightning, STATIC_BLOOD_VIEW = Object.freeze({ ...GOURD_STATIC_VIEW, sheen: BLOOD_WATER.sheen, gloss: BLOOD_WATER.gloss, core: LG.spark, glow: LG.glow, deep: LG.deep, field: LG.field, deepA: .4, glowA: .95, arcKinds: Object.freeze(["cloudfrontArcBlack0", "cloudfrontArcBlack1"]) });
let V = GOURD_STATIC_VIEW;
export function staticLook(game) { V = bloodWater(game) ? STATIC_BLOOD_VIEW : GOURD_STATIC_VIEW; return V; }
const TAU = Math.PI * 2, PT = { x: 0, y: 0 };
const mix = (n) => { let h = (n | 0) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
const JAG = new Float64Array(2 * (V.arcJags + 1));
function jag(x0, y0, x1, y1, n, amp, seed) {
  const dx = x1 - x0, dy = y1 - y0, m = hypot2(dx, dy) || 1, nx = -dy / m, ny = dx / m;
  for (let k = 0; k <= n; k++) { const f = k / n, w = k === 0 || k === n ? 0 : (mix(seed * 29 + k) - .5) * amp; JAG[k * 2] = x0 + dx * f + nx * w; JAG[k * 2 + 1] = y0 + dy * f + ny * w; }
}
function strokeJag(ctx, n) { ctx.beginPath(); ctx.moveTo(JAG[0], JAG[1]); for (let k = 1; k <= n; k++) ctx.lineTo(JAG[k * 2], JAG[k * 2 + 1]); ctx.stroke(); }
// A jagged arc in three passes (a deep sheath, the glow, a white core) at alpha `a`, width scale `w`.
function arcStroke(ctx, x0, y0, x1, y1, s, a, seed, w) {
  const n = V.arcJags; jag(x0, y0, x1, y1, n, Math.min(s * .5, hypot2(x1 - x0, y1 - y0) * V.arcAmp), seed);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.globalAlpha = (V.deepA || .25) * a; ctx.strokeStyle = V.deep; ctx.lineWidth = Math.max(3, s * .18 * w); strokeJag(ctx, n);
  ctx.globalAlpha = (V.glowA || .6) * a; ctx.strokeStyle = V.glow; ctx.lineWidth = Math.max(2, s * .08 * w); strokeJag(ctx, n);
  ctx.globalAlpha = a; ctx.strokeStyle = V.core; ctx.lineWidth = Math.max(1.2, s * .03 * w); strokeJag(ctx, n);
}
// Small sparks round (x, y) px: `n` short jagged strokes out to radius r px, re-struck each beat.
function sparks(ctx, x, y, r, n, s, a, seed, beat) {
  ctx.lineCap = "round";
  for (let pass = 0; pass < 2; pass++) { ctx.globalAlpha = a * (pass ? 1 : .5); ctx.strokeStyle = pass ? V.core : V.glow; ctx.lineWidth = Math.max(1, s * (pass ? .022 : .055)); ctx.beginPath();
    for (let i = 0; i < n; i++) { const a0 = mix(seed * 13 + i * 7 + beat * 101) * TAU; ctx.moveTo(x + Math.cos(a0) * r * .35, y + Math.sin(a0) * r * .25);
      for (let j = 1; j <= V.sparkJags; j++) { const f = j / V.sparkJags, ang = a0 + (mix(seed * 7 + i * 5 + j + beat * 37) - .5) * 1.4; ctx.lineTo(x + Math.cos(ang) * r * (.35 + .65 * f), y + Math.sin(ang) * r * (.25 + .5 * f) - s * .08 * f); } }
    ctx.stroke(); }
}
// Everything of Static Tide's (combat-visuals.ts, after the gourd's water). `floor`: Close View's capture (the arcs lifted).
export function drawGourdStatic(ctx, game, toScreen, s, t, floor = null) {
  staticLook(game); const K = game?.gourdStatic; if (!K) return;
  const still = quiet(game), low = game?.presentation?.effectiveQuality === "low", cv = typeof floor?.captureActor === "function", now = Number(game.lastUpdateNow) || 0, max = GOURD_STATIC.charge.max;
  const beat = still ? 0 : Math.floor(t * V.rate);
  ctx.save(); try {
    // the Soaked sheen and the sparks of the charge (Close View: the gourd's drops and crackle models)
    if (!cv) { let drawn = 0;
      for (const e of game.enemies || []) { if (drawn >= V.maxFoes) break; if (!e || e.dead || e.hidden) continue; const wet = soaked(e, now); let charge = 0; for (const m of K.marks) if (m.foe === e) { charge = m.charge; break; }
        if (!wet && !(charge > 0)) continue; drawn++; PT.x = e.x + .5; PT.y = e.y + .45; const [x, y] = toScreen(PT), up = y - s * V.sheenUp, body = Math.max(1, (Number(e.bodyRadius) || .38) / .38);
        if (wet) { ctx.globalAlpha = V.sheenAlpha; ctx.fillStyle = V.sheen; ctx.beginPath(); ctx.ellipse(x, up, s * V.sheenR[0] * body, s * V.sheenR[1] * body, 0, 0, TAU); ctx.fill(); // the water's sheen
          ctx.globalAlpha = V.sheenAlpha * 1.8; ctx.strokeStyle = V.gloss; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.ellipse(x - s * .06 * body, up - s * .05 * body, s * V.sheenR[0] * .6 * body, s * V.sheenR[1] * .5 * body, 0, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke(); } // its gloss
        if (charge > 0) { const k = Math.min(1, charge / max), n = Math.max(1, Math.round((low ? 2 : V.sparks) * k)), r = s * (V.sparkR[0] + (V.sparkR[1] - V.sparkR[0]) * k) * body;
          sparks(ctx, x, y - s * V.sparkUp, r, n, s, (still ? V.still : .55 + .45 * k) * (still ? 1 : k > .9 ? 1 : .8 + .2 * mix(beat + (e.x * 7 | 0))), (e.x * 31 + e.y * 17) | 0, beat); } } }
    // Conduit's field: a faint crackling ring round the foe's feet
    for (const f of K.fields) { if (!f.foe || !(f.left > 0) || f.foe.dead) continue; const e = f.foe; PT.x = e.x + .5; PT.y = e.y + .45; const [x, y] = toScreen(PT), k = Math.min(1, f.left / .3), R = s * V.fieldR * Math.max(1, (Number(e.bodyRadius) || .38) / .38), a = V.fieldAlpha * k * (still ? 1 : .75 + .25 * mix(beat * 3 + (e.x | 0)));
      ctx.globalAlpha = a * .5; ctx.fillStyle = V.field; ctx.beginPath(); ctx.ellipse(x, y, R, R * .5, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = a * 1.6; ctx.strokeStyle = V.glow; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(x, y, R, R * .5, 0, 0, TAU); ctx.stroke();
      if (!low) for (let i = 0; i < V.fieldJags; i++) { const a0 = mix(beat * 11 + i * 5 + (e.y * 13 | 0)) * TAU, a1 = a0 + .5 + mix(beat + i) * .5; ctx.globalAlpha = a * 2; ctx.strokeStyle = V.core; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(x + Math.cos(a0) * R, y + Math.sin(a0) * R * .5); ctx.lineTo(x + Math.cos((a0 + a1) / 2) * R * .72, y + Math.sin((a0 + a1) / 2) * R * .36); ctx.lineTo(x + Math.cos(a1) * R, y + Math.sin(a1) * R * .5); ctx.stroke(); } }
    // the discharge's arcs, conduit to conduit (Close View: the Cloudfront's chain arcs, lifted)
    for (const q of K.arcs) { if (!(q.life > 0)) continue; const k = q.life / q.max, a = Math.min(1, k * 1.8) * (still ? V.still : k > .6 ? 1 : 1 - V.flicker + V.flicker * mix(q.seed * 3 + Math.floor(t * 60)));
      if (cv) { const d = hypot2(q.x1 - q.x0, q.y1 - q.y0); if (d > .05 && liftedView(floor, q, V.arcKinds[q.seed % 2], (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, V.arcLift, Math.atan2(q.y1 - q.y0, q.x1 - q.x0), d, 1, t)) continue; } // solid (a faded model dithers into a mesh); its short life ends it
      PT.x = q.x0; PT.y = q.y0; const [x0, y0] = toScreen(PT); PT.x = q.x1; PT.y = q.y1; const [x1, y1] = toScreen(PT), up = cv ? 0 : s * V.arcLift;
      arcStroke(ctx, x0, y0 - up, x1, y1 - up, s, a, q.seed, q.first ? 1.2 : 1); }
    // the burst on the first foe: a flash and rays (reduced motion: a thin ring, no flash)
    const Bq = K.burst; if (Bq.life > 0) { const k = Bq.life / GOURD_STATIC.look.burstLife; PT.x = Bq.x; PT.y = Bq.y; const [x, y0] = toScreen(PT), y = y0 - (cv ? 0 : s * V.arcLift), R = s * V.burstR * (still ? 1 : 1.3 - .5 * k);
      if (still) { ctx.globalAlpha = .5 * k; ctx.strokeStyle = V.glow; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, TAU); ctx.stroke(); }
      else { ctx.globalAlpha = .45 * k; ctx.fillStyle = V.glow; ctx.beginPath(); ctx.ellipse(x, y, R * .6, R * .45, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = .9 * k; ctx.strokeStyle = V.core; ctx.lineWidth = Math.max(1.2, s * .03);
        ctx.beginPath(); for (let i = 0; i < V.rays; i++) { const a = i * TAU / V.rays + mix(Bq.x * 7 + i) * .5; ctx.moveTo(x + Math.cos(a) * R * .25, y + Math.sin(a) * R * .18); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R * .6); } ctx.stroke(); } }
  } finally { ctx.restore(); }
}
