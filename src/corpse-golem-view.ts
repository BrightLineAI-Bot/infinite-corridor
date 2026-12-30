// The Flesh Golem's presentation (corpse-golem.ts holds the rules). Presentation only: the Standard View's canvas drawing of him and his
// effects, his floor layer in both views (bile pools, the feet ring that shows his time, the bond's tether), and his Close View model,
// planned as rigid parts into the remains' slot pool (remains-cv.ts) under its golem allowance. Nothing here allocates per frame.
//
// THE FLESH GOLEM (original): a hunched, hulking mass of stitched grey-rose flesh and packed ash, about 1.8 times her height. Bone plates
// ride his shoulders and forearms, a ridge of vertebrae runs over his back, ribs show pale across his chest, and his small skull-like
// head sits low and forward between his shoulders with two ember eyes; smoke curls off his shoulders. FOUR ARMS: a heavy lower (work)
// pair from mid-trunk and an upper (personal) pair from the shoulders, `view.upper` of the lower's length and girth (a little finer,
// still brutal), each ending in a fist of fused knuckle bones. He walks slow and heavy (a sway and a drop on each footfall), punches
// side by side (upper then lower fist), raises all four for the heavy, rears and spews bile, and grooms when idle with his upper hands
// (wiping his face, scratching his stitching, picking a bone off himself and flicking it away).
// WRAITH FORM: a tattered shroud of grave smoke hangs from his shoulders, vapour tatters stream up from them like wings, smoke trails
// his limbs, his eyes burn white-hot, and his lower hands hold tonfas of dark wraith steel whose edges glow ember-orange as they swing;
// each swing throws a wisp of dark grave smoke with orange and white sparks inside it.
// The forming: the heaps' bones fly in along arcs and he rises out of them. The detonation: a great bone blast. His fall: he slumps
// into his heaps.
import { CORPSE_GOLEM as G0 } from './corpse-golem.ts';
import { registerRemainsForm, remainsCvGolemSlot } from './remains-cv.ts';

const L = G0.look, TAU = Math.PI * 2, UP = G0.view.upper;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
const low = (game) => game?.presentation?.effectiveQuality === 'low';
const P = { x: .5, y: .5 };
const hyp = (x, y) => Math.sqrt(x * x + y * y); // small: inlined (no boxed result)
const at = (toScreen, x, y) => { P.x = x; P.y = y; return toScreen(P); };

// ---------------------------------------------------------------- the pose (both views read it; written into one record, no allocation)
// For each of the four arms (0 upper-near, 1 lower-near, 2 upper-far, 3 lower-far): the shoulder's swing `a` (0 hanging, + forward,
// π overhead) and the elbow's bend `b`; the body's lean, bob and the legs' stride; whether a tonfa is held and swinging.
const POSE = { lean: .5, bob: .5, stride: .5, rear: .5, a: new Float64Array(4), b: new Float64Array(4), swing: .5, swingArm: -1, groom: .5, groomKind: 0, rise: .5, wraith: .5, near: 1 }; // fractions: double fields in place
export function golemPose(G, t, still) {
  const Q = POSE, step = still ? 0 : G.walk * 2.4; Q.stride = Math.sin(step); Q.bob = G.moving ? Math.abs(Math.sin(step)) : 0; Q.lean = .18; Q.rear = 0;
  Q.rise = G.forming > 0 ? clamp(1 - G.forming / G0.form.seconds) : 1; Q.wraith = G.wraith > 0 ? clamp(G.wraith / 1.2) : 0; Q.groom = 0; Q.groomKind = 0; Q.swing = 0; Q.swingArm = -1;
  const sway = still ? 0 : Math.sin(t * 1.3 + G.seq) * .08;
  for (let i = 0; i < 4; i++) { Q.a[i] = .25 + (i % 2 ? .05 : 0) + (G.moving ? (i < 2 ? 1 : -1) * Q.stride * .35 : sway); Q.b[i] = .5; }
  // a blow: the side whose beat it is; outside Wraith form arm 0 the upper fist, 1 the lower; in it 0 the lower tonfa, 1 the upper fist
  if (G.punchT > 0) { const k = Math.sin(Math.PI * clamp(1 - G.punchT / (G.punchMax || .3))), near = G.side * Math.sign(G.dx || 1) >= 0 ? 0 : 2, lowerArm = G.wraith > 0 ? G.punchArm === 0 : G.punchArm === 1, i = near + (lowerArm ? 1 : 0);
    if (G.wraith > 0 && lowerArm) { Q.a[i] = .4 + 1.6 * k; Q.b[i] = .2; Q.swing = k; Q.swingArm = i; } else { Q.a[i] = .3 + 1.3 * k; Q.b[i] = .9 * (1 - k); } }
  if (G.slamT > 0) { const S = G0.slam, u = G.slamT > S.recover ? 1 - (G.slamT - S.recover) / S.windup : 0, down = G.slamT <= S.recover ? G.slamT / S.recover : 1; // up through the wind-up, down at the blow
    const up = G.slamT > S.recover ? 2.7 * u : 1.1 + 1.6 * (1 - down) * 0; for (let i = 0; i < 4; i++) { if (G.wraith > 0 && i % 2) continue; Q.a[i] = G.slamT > S.recover ? up * (i % 2 ? .9 : 1) : 1.2; Q.b[i] = G.slamT > S.recover ? .3 : .1; } Q.lean = G.slamT > S.recover ? -.1 * u : .45; }
  if (G.bileT > 0) { const B = G0.bile, w = G.bileT > B.spray ? 1 - (G.bileT - B.spray) / B.windup : 1; Q.rear = G.bileT > B.spray ? w : 0; Q.lean = G.bileT > B.spray ? -.35 * w : .55; for (let i = 0; i < 4; i++) { Q.a[i] = G.bileT > B.spray ? -.4 * w : .9; Q.b[i] = .8; } }
  if (G.grabT > 0) { const k = clamp(1 - G.grabT / G0.wraith.grab.hold), i = G.side * Math.sign(G.dx || 1) >= 0 ? 0 : 2; Q.a[i] = 1.4 + 1.2 * k; Q.b[i] = .6; Q.a[(i + 2) % 4] = 1.4 + 1.2 * k; Q.b[(i + 2) % 4] = .6; }
  if (G.groomT > 0 && !(G.punchT > 0)) { const u = 1 - G.groomT / G0.groom.seconds, k = Math.sin(Math.PI * u), w = still ? 0 : Math.sin(t * 14); Q.groom = k; Q.groomKind = G.groomKind;
    if (G.groomKind === 1) { Q.a[0] = 2.2 * k; Q.b[0] = 2.2 * k + .3 * w * k; } // a hand wipes his face
    else if (G.groomKind === 2) { Q.a[2] = 1.4 * k; Q.b[2] = 2.4 * k + .35 * w * k; } // scratching at the far shoulder's stitching
    else { Q.a[0] = 1.2 * k + (u > .6 ? .8 * (u - .6) / .4 : 0); Q.b[0] = 1.8 * k; Q.a[2] = .9 * k; Q.b[2] = 1.6 * k; } } // a bone picked off and flicked
  return Q;
}

// ---------------------------------------------------------------- Standard View
function limb(ctx, x0, y0, x1, y1, w, col, edge) { ctx.strokeStyle = edge; ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
// One arm from a shoulder at (x, y) px: swing `a`, bend `b` (radians), `len` px a segment, `w` px thick, `dir` ±1 facing; the fist (and a tonfa).
// One arm from a shoulder at (x, y) px on screen side `sd` (-1 left, +1 right): swing `a` (0 hanging a little out, + toward his facing
// `dir`, π overhead), elbow bend `b`; `len` px a segment, `w` px thick; the fist of knuckle bones (and a tonfa, hot as it swings).
function arm(ctx, x, y, sd, a, b, len, w, dir, tonfa, hot, wraith, still, t) {
  const out = .35 * sd, a1 = out + a * dir * (sd === dir ? 1 : .85), ex = x + Math.sin(a1) * len, ey = y + Math.cos(a1) * len, a2 = a1 + b * dir * .9, fx = ex + Math.sin(a2) * len * .95, fy = ey + Math.cos(a2) * len * .95;
  limb(ctx, x, y, ex, ey, w, L.flesh, L.stitch); limb(ctx, ex, ey, fx, fy, w * .88, L.fleshDark, L.stitch);
  ctx.fillStyle = L.boneShade; ctx.beginPath(); ctx.arc(ex, ey, w * .42, 0, TAU); ctx.fill(); // the elbow's knob of bone
  ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(1.5, w * .3); ctx.beginPath(); ctx.moveTo(ex + (fx - ex) * .25, ey + (fy - ey) * .25); ctx.lineTo(ex + (fx - ex) * .7, ey + (fy - ey) * .7); ctx.stroke(); // the forearm's bone plate
  ctx.fillStyle = L.stitch; ctx.beginPath(); ctx.arc(fx, fy, w * .82, 0, TAU); ctx.fill(); ctx.fillStyle = L.boneShade; ctx.beginPath(); ctx.arc(fx, fy, w * .66, 0, TAU); ctx.fill(); // a fist of fused knuckle bones
  ctx.fillStyle = L.bone; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(fx + Math.sin(a2) * w * .35 + Math.cos(a2) * k * w * .3, fy + Math.cos(a2) * w * .35 - Math.sin(a2) * k * w * .3, w * .17, 0, TAU); ctx.fill(); }
  if (tonfa) { const ux = Math.sin(a2), uy = Math.cos(a2), bx = fx - ux * w * 1.3, by = fy - uy * w * 1.3, tx = fx + ux * w * 2.8, ty = fy + uy * w * 2.8; // the shaft along the forearm and past the fist
    ctx.strokeStyle = '#0c0b10'; ctx.lineWidth = w * .6 + 2; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke(); ctx.strokeStyle = L.steel; ctx.lineWidth = w * .6; ctx.stroke();
    ctx.globalAlpha = .5 + .5 * hot; ctx.strokeStyle = L.steelEdge; ctx.lineWidth = Math.max(1.5, w * (.16 + .14 * hot)); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke(); ctx.globalAlpha = 1; // ember-orange edges, hot as it swings
    ctx.fillStyle = L.steel; ctx.beginPath(); ctx.arc(fx + uy * w * .5, fy - ux * w * .5, w * .25, 0, TAU); ctx.fill(); } // the side grip
  if (wraith && !still) { ctx.fillStyle = L.smoke; for (let k = 0; k < 3; k++) { const q = (t * 1.4 + k / 3 + sd) % 1; ctx.globalAlpha = .45 * (1 - q); ctx.beginPath(); ctx.arc(fx - dir * q * w * 2, fy - q * w * 2.6, w * (.35 + .45 * q), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; } // smoke trailing the limb
}
export function drawCorpseGolem(ctx, game, toScreen, s, t, capture = null) {
  const G = game?.corpseGolem; if (!G) return 0; const still = quiet(game), lo = low(game), p = game.player; let n = 0;
  ctx.save(); try {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // the floor (both views: Close View captures this pass into its floor): bile pools, the feeding streams, the gathering bones
    for (let i1 = 0, i1n = G.bile.length; i1 < i1n; i1++) { const b = G.bile[i1]; if (!b.on) continue; n++; const [x, y] = at(toScreen, b.x, b.y), k = clamp(b.left / .6), r = G0.bile.tick.radius * s, wob = still ? 0 : Math.sin(t * 3 + b.seed) * .05;
      ctx.globalAlpha = .55 * k; ctx.fillStyle = L.bileDark; ctx.beginPath(); ctx.ellipse(x, y, r * (1 + wob), r * .62 * (1 - wob), b.seed, 0, TAU); ctx.fill();
      ctx.globalAlpha = .7 * k; ctx.fillStyle = L.bile; ctx.beginPath(); ctx.ellipse(x - r * .15, y - r * .05, r * .62, r * .36, b.seed, 0, TAU); ctx.fill();
      if (!lo) { ctx.fillStyle = '#d8ef7a'; for (let i = 0; i < 3; i++) { const q = still ? .5 : (t * .9 + i / 3 + b.seed) % 1; ctx.globalAlpha = .8 * k * (1 - q); ctx.beginPath(); ctx.arc(x + Math.cos(i * 2.1 + b.seed) * r * .5, y + Math.sin(i * 2.1) * r * .25, s * .04 * (1 + q), 0, TAU); ctx.fill(); } } } // bubbles
    ctx.globalAlpha = 1;
    if (G.on && p) { // the bond's tether: an ember line from her to him while she is in it
      const [hx, hy] = at(toScreen, p.x + .5, p.y + .45), [gx, gy] = at(toScreen, G.x, G.y);
      if (G.near && !(G.forming > 0)) { ctx.globalAlpha = .55; ctx.strokeStyle = L.tether; ctx.lineWidth = Math.max(1.5, s * .035); if (!lo) { ctx.setLineDash([s * .12, s * .1]); ctx.lineDashOffset = still ? 0 : -t * s * .8; }
        ctx.beginPath(); ctx.moveTo(hx, hy + s * .2); ctx.quadraticCurveTo((hx + gx) / 2, (hy + gy) / 2 - s * .4, gx, gy + s * .1); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        ctx.globalAlpha = .18; ctx.fillStyle = L.ember; ctx.beginPath(); ctx.ellipse(hx, hy + s * .32, s * .42, s * .17, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } // her glow in the bond
      // his time: a ring at his feet (gold-white flash when he eats), his health a thin arc inside it
      const R = s * .78, k = clamp(G.left / G0.feed.cap), fed = clamp(G.fed / G0.feed.flash);
      ctx.globalAlpha = .45; ctx.strokeStyle = '#1a1210'; ctx.lineWidth = Math.max(3, s * .08); ctx.beginPath(); ctx.ellipse(gx, gy + s * .2, R, R * .38, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = .85; ctx.strokeStyle = fed > 0 ? L.emberHot : G.wraith > 0 ? L.wraithEdge : L.ember; ctx.lineWidth = Math.max(2, s * (.055 + .05 * fed)); ctx.beginPath(); ctx.ellipse(gx, gy + s * .2, R, R * .38, 0, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
      ctx.globalAlpha = .6; ctx.strokeStyle = '#c54a3a'; ctx.lineWidth = Math.max(1.2, s * .03); ctx.beginPath(); ctx.ellipse(gx, gy + s * .2, R * .84, R * .3, 0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(G.hp / G.maxHp)); ctx.stroke();
      if (fed > 0) { ctx.globalAlpha = fed; ctx.fillStyle = L.emberHot; ctx.font = `bold ${Math.round(s * .32)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(`+${Math.round(G.fedAmt)}s`, gx, gy - s * (1.9 + .4 * (1 - fed))); } // time added
      if (G.smoke > 0 && !(G.wraith > 0)) { ctx.globalAlpha = .9; ctx.fillStyle = L.smokeLit; for (let i = 0; i < G0.wraith.stacks; i++) { ctx.globalAlpha = i < G.smoke ? .95 : .25; ctx.beginPath(); ctx.arc(gx + (i - 2) * s * .14, gy + s * .52, s * .05, 0, TAU); ctx.fill(); } } // smoke stacks toward Wraith form
      ctx.globalAlpha = 1;
      // feeding: a heap's bones streaming into him
      for (let i2 = 0, i2n = G.streams.length; i2 < i2n; i2++) { const q = G.streams[i2]; if (!(q.life > 0)) continue; n++; const u = 1 - q.life / G0.feed.gulp, [sx, sy] = at(toScreen, q.x, q.y);
        for (let i = 0; i < 5; i++) { const v = clamp(u * 1.3 - i * .08), x = sx + (gx - sx) * v, y = sy + (gy - s * .9 - sy) * v - Math.sin(v * Math.PI) * s * .5; ctx.globalAlpha = 1 - v * .5; ctx.fillStyle = i % 2 ? L.bone : L.fleshLit; ctx.beginPath(); ctx.arc(x, y, s * (.07 - i * .008), 0, TAU); ctx.fill(); } }
      ctx.globalAlpha = 1; }
    if (G.on && G.forming > 0) { const u = clamp(1 - G.forming / G0.form.seconds), [gx, gy] = at(toScreen, G.x, G.y); // the heaps' bones flying in
      for (let i3 = 0, i3n = G.gathers.length; i3 < i3n; i3++) { const q = G.gathers[i3]; if (!q.on) continue; const [sx, sy] = at(toScreen, q.x, q.y); for (let i = 0; i < 4; i++) { const v = clamp(u * 1.5 - i * .1), x = sx + (gx - sx) * v, y = sy + (gy - s * .8 - sy) * v - Math.sin(v * Math.PI) * s * .9; ctx.globalAlpha = 1; ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.moveTo(x - s * .08, y); ctx.lineTo(x + s * .08, y - s * .05); ctx.stroke(); } } }
    // the wisps (grave smoke with orange and white in it)
    for (let i4 = 0, i4n = G.wisps.length; i4 < i4n; i4++) { const w = G.wisps[i4]; if (!w.on) continue; n++; const [x, y0] = at(toScreen, w.x, w.y), y = y0 - s * .7, k = 1 - w.dist / G0.wraith.wisp.range, a = Math.atan2(w.dy, w.dx);
      if (capture) continue; // Close View: models
      for (let i = 3; i >= 0; i--) { ctx.globalAlpha = (.25 + .15 * (3 - i)) * k; ctx.fillStyle = i ? L.smoke : L.smokeLit; ctx.beginPath(); ctx.arc(x - Math.cos(a) * s * .18 * i, y - Math.sin(a) * s * .1 * i, s * (.2 - i * .03), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = k; ctx.fillStyle = L.wraithEdge; ctx.beginPath(); ctx.arc(x + s * .04, y - s * .03, s * .06, 0, TAU); ctx.fill(); ctx.fillStyle = L.wraithWhite; ctx.beginPath(); ctx.arc(x - s * .05, y + s * .02, s * .035, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (let i = 0; i < G.fx.length; i++) { const q = G.fx[i]; if (q.life > 0) { n++; drawFx(ctx, G, q, toScreen, s, t, still, !!capture); } }
    if (G.on && !capture) { drawBody(ctx, game, G, toScreen, s, t, still, lo); n++; }
  } finally { ctx.restore(); }
  return n;
}
function drawFx(ctx, G, q, toScreen, s, t, still, cv) {
  const u = 1 - q.life / q.max, [x, y] = at(toScreen, q.x, q.y), k = 1 - u;
  if (q.kind === 'blast') { ctx.globalAlpha = .9 * k; ctx.fillStyle = '#ffe6a0'; ctx.beginPath(); ctx.arc(x, y - s * .4, q.r * s * (.3 + .5 * u), 0, TAU); ctx.fill(); ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(3, s * .14 * k); ctx.beginPath(); ctx.ellipse(x, y, q.r * s * (.4 + .7 * u), q.r * s * (.4 + .7 * u) * .45, 0, 0, TAU); ctx.stroke();
    if (!cv) { ctx.fillStyle = L.bone; for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + q.w, d = q.r * s * (.2 + 1.1 * u), h = Math.sin(clamp(u * 1.3) * Math.PI) * s * (1 + (i % 3) * .3); ctx.save(); ctx.translate(x + Math.cos(a) * d, y + Math.sin(a) * d * .5 - h); ctx.rotate(a + t * 8); ctx.fillRect(-s * .12, -s * .03, s * .24, s * .06); ctx.restore(); }
      ctx.globalAlpha = .5 * k; ctx.fillStyle = L.ash; for (let i = 0; i < 7; i++) { const a = i * 2.3; ctx.beginPath(); ctx.arc(x + Math.cos(a) * q.r * s * .5 * u, y - s * (.3 + u) + Math.sin(a) * s * .3, s * (.3 + .4 * u), 0, TAU); ctx.fill(); } } return; }
  if (q.kind === 'form' || q.kind === 'wraith') { ctx.globalAlpha = .7 * k; ctx.strokeStyle = q.kind === 'form' ? L.ember : L.wraithEdge; ctx.lineWidth = Math.max(2, s * .08 * k); ctx.beginPath(); ctx.ellipse(x, y + s * .2, s * q.r * (.4 + .8 * u), s * q.r * (.4 + .8 * u) * .4, 0, 0, TAU); ctx.stroke(); return; }
  if (q.kind === 'fall' || q.kind === 'hop') { ctx.globalAlpha = .5 * k; ctx.fillStyle = L.ash; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.arc(x + Math.cos(a) * s * q.r * .6 * (.4 + u), y + s * .2 + Math.sin(a) * s * .2, s * .2 * (.6 + u), 0, TAU); ctx.fill(); } return; }
  if (q.kind === 'slam') { ctx.globalAlpha = .8 * k; ctx.strokeStyle = L.boneShade; ctx.lineWidth = Math.max(2, s * .1 * k); ctx.beginPath(); ctx.ellipse(x, y, q.r * s * (.3 + .7 * u), q.r * s * (.3 + .7 * u) * .45, 0, 0, TAU); ctx.stroke(); return; }
  if (q.kind === 'punch' || q.kind === 'grab') { ctx.globalAlpha = k; ctx.strokeStyle = q.kind === 'grab' ? L.wraithEdge : L.bone; ctx.lineWidth = Math.max(1.5, s * .05); for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + q.a; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s * .08, y - s * .6 + Math.sin(a) * s * .08); ctx.lineTo(x + Math.cos(a) * s * (.15 + .25 * u), y - s * .6 + Math.sin(a) * s * (.15 + .25 * u)); ctx.stroke(); } return; }
  if (q.kind === 'swing') { const a0 = Math.atan2(G.dy, G.dx) - q.a * .3; ctx.globalAlpha = .85 * k; ctx.strokeStyle = L.wraithEdge; ctx.lineWidth = Math.max(2, s * .09 * k); ctx.beginPath(); ctx.arc(x, y - s * .55, q.r * s * .85, a0 - 1.2 * q.a, a0 + 1.2 * q.a, q.a < 0); ctx.stroke(); // the tonfa's ember crescent
    ctx.strokeStyle = L.wraithWhite; ctx.lineWidth = Math.max(1, s * .03 * k); ctx.stroke(); return; }
  if (q.kind === 'bile') { if (cv) return; const cosA = q.a, R = q.r * s; ctx.globalAlpha = .55 * k; ctx.fillStyle = L.bile; for (let i = 0; i < 12; i++) { const a = cosA + (i / 11 - .5) * G0.bile.degrees * Math.PI / 180, d = R * (.2 + .8 * clamp(u * 1.6 - (i % 3) * .1)); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y - s * .9 * (1 - u) + Math.sin(a) * d * .55, s * (.12 + .1 * (i % 2)), 0, TAU); ctx.fill(); } return; }
  if (q.kind === 'flick') { if (cv) return; const h = Math.sin(u * Math.PI) * s * .9; ctx.globalAlpha = k; ctx.save(); ctx.translate(x + q.a * u * s * 1.2, y - s * 1.2 - h + u * s * .8); ctx.rotate(u * 9); ctx.fillStyle = L.bone; ctx.fillRect(-s * .1, -s * .025, s * .2, s * .05); ctx.beginPath(); ctx.arc(-s * .1, 0, s * .04, 0, TAU); ctx.arc(s * .1, 0, s * .04, 0, TAU); ctx.fill(); ctx.restore(); }
}
// His body (Standard View): a three-quarter front view so all four arms read at a glance, two a side: the upper (personal) pair from the
// shoulders, a little finer (`view.upper`), the lower (work) pair from the flanks; the head hunched forward toward his facing.
function drawBody(ctx, game, G, toScreen, s, t, still, lo) {
  const Q = golemPose(G, t, still), [x, y0] = at(toScreen, G.x, G.y), dir = (G.dx || 1) < -.05 ? -1 : 1, rise = Q.rise, wr = Q.wraith;
  const u = s * G0.view.height * .62 * (.3 + .7 * rise), y = y0 + s * .3 + Q.bob * u * .04; // u: his model unit (his height about 1.7 of them)
  ctx.globalAlpha = .45; ctx.fillStyle = '#0c0806'; ctx.beginPath(); ctx.ellipse(x, y, u * .62, u * .2, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; // his shadow
  const lean = Q.lean * dir, hipY = y - u * .55, shY = y - u * 1.32 + Q.rear * u * .1, cx = x + lean * u * .18;
  // Wraith form: the tattered shroud behind him and the vapour tatters off his shoulders
  if (wr > 0) { ctx.globalAlpha = .9 * wr; ctx.fillStyle = L.smoke; ctx.beginPath(); ctx.moveTo(cx - u * .55, shY - u * .05); for (let i = 0; i <= 9; i++) { const v = i / 9, fl = still ? 0 : Math.sin(t * 5 + i * 1.7) * u * .07; ctx.lineTo(cx - u * .78 + v * u * 1.56 + fl, y + u * .02 + (i % 2 ? -u * .24 : 0)); } ctx.lineTo(cx + u * .55, shY - u * .05); ctx.closePath(); ctx.fill(); // the tattered shroud of grave smoke, hem to the ground
    ctx.strokeStyle = L.wraithEdge; ctx.globalAlpha = .35 * wr; ctx.lineWidth = 1; ctx.stroke();
    for (let si = 0; si < 2; si++) { const sd = si ? 1 : -1; for (let i = 0; i < (lo ? 2 : 4); i++) { const f = still ? 0 : Math.sin(t * 4 + i + sd) * u * .08, bx = cx + sd * u * .4, by = shY - u * .04; ctx.globalAlpha = (.92 - i * .12) * wr; ctx.fillStyle = i % 2 ? L.smokeLit : L.smoke;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + sd * u * (.55 + i * .14) + f, by - u * (.45 + i * .12), bx + sd * u * (.35 + i * .25), by - u * (.95 + i * .1) + f); ctx.quadraticCurveTo(bx + sd * u * (.22 + i * .1), by - u * .42, bx + sd * u * .06, by + u * .05); ctx.fill();
      ctx.globalAlpha = .8 * wr; ctx.strokeStyle = i ? L.wraithEdge : L.wraithWhite; ctx.lineWidth = Math.max(1, u * .02); ctx.stroke(); } }
    ctx.globalAlpha = 1; }
  // the legs: two thick columns and a heavy stride
  for (let si = 0; si < 2; si++) { const sd = si ? 1 : -1, st = Q.stride * sd * u * .1, kx = x + sd * u * .2 + st * .4, ky = hipY + u * .3 - Math.max(0, Q.stride * sd) * u * .05, fx2 = x + sd * u * .22 + st, fy2 = y - u * .03;
    limb(ctx, x + sd * u * .17, hipY, kx, ky, u * .25, L.fleshDark, L.stitch); limb(ctx, kx, ky, fx2, fy2, u * .22, L.fleshDark, L.stitch);
    ctx.fillStyle = L.boneShade; ctx.beginPath(); ctx.arc(kx, ky, u * .08, 0, TAU); ctx.fill(); ctx.fillStyle = L.stitch; ctx.fillRect(fx2 - u * .15, fy2 - u * .04, u * .3, u * .08); }
  // arms behind the trunk when raised overhead are drawn after; otherwise the lower arms come first (they hang from the flanks, behind the gut)
  const upW = u * .17 * UP, upL = u * .38 * UP, loW = u * .19, loL = u * .38, tonfa = wr > 0;
  for (let k = 0; k < 2; k++) { const i = LOWER[k], sd = sideOf(i, dir); arm(ctx, cx + sd * u * .37, shY + u * .4, sd, Q.a[i], Q.b[i], loL, loW, dir, tonfa, Q.swingArm === i ? Q.swing : 0, wr > 0, still, t); }
  // the trunk: a hunched barrel of stitched flesh and packed ash, pale ribs on the chest, vertebrae up the middle of the back
  ctx.fillStyle = L.stitch; ctx.beginPath(); ctx.ellipse(cx, (shY + hipY) / 2, u * .47, u * .45, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = L.flesh; ctx.beginPath(); ctx.ellipse(cx, (shY + hipY) / 2, u * .43, u * .41, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = L.fleshLit; ctx.beginPath(); ctx.ellipse(cx + dir * u * .1, (shY + hipY) / 2 - u * .12, u * .22, u * .17, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = .85; ctx.fillStyle = L.ash; ctx.beginPath(); ctx.ellipse(cx - dir * u * .05, hipY - u * .06, u * .28, u * .13, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; // packed ash at the gut
  ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(1.5, u * .045); for (let i = 0; i < 3; i++) { const ry = shY + u * (.26 + i * .11); ctx.beginPath(); ctx.ellipse(cx + dir * u * .05, ry, u * .24, u * .06, 0, .2, Math.PI - .2); ctx.stroke(); } // ribs
  ctx.strokeStyle = L.stitch; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(cx - dir * u * .28, shY + u * .2); ctx.lineTo(cx - dir * u * .02, hipY - u * .02); ctx.stroke();
  for (let i = 0; i < 5; i++) { const v = i / 4, sx = cx - dir * u * .28 + dir * v * u * .26, sy = shY + u * .2 + v * (hipY - u * .02 - shY - u * .2); ctx.beginPath(); ctx.moveTo(sx - u * .04, sy - u * .02); ctx.lineTo(sx + u * .04, sy + u * .02); ctx.stroke(); } // a seam of stitches
  ctx.fillStyle = L.boneShade; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx - dir * u * .02, shY - u * .02 - i * u * .06, u * (.06 - i * .01), 0, TAU); ctx.fill(); } // the spine's ridge over the hunch
  for (let si = 0; si < 2; si++) { const sd = si ? 1 : -1; ctx.fillStyle = L.stitch; ctx.beginPath(); ctx.ellipse(cx + sd * u * .36, shY + u * .02, u * .19, u * .12, 0, 0, TAU); ctx.fill(); ctx.fillStyle = L.bone; ctx.beginPath(); ctx.ellipse(cx + sd * u * .36, shY, u * .17, u * .1, 0, 0, TAU); ctx.fill(); ctx.fillStyle = L.boneShade; ctx.fillRect(cx + sd * u * .36 - u * .1, shY + u * .02, u * .2, u * .03); } // shoulder plates of bone
  // the head: low and forward between the shoulders, a skull-like lump with a heavy jaw and two ember eyes
  const hx = cx + dir * u * .13, hy = shY - u * .1 + Q.rear * u * .02;
  ctx.fillStyle = L.stitch; ctx.beginPath(); ctx.arc(hx, hy, u * .18, 0, TAU); ctx.fill(); ctx.fillStyle = L.boneShade; ctx.beginPath(); ctx.arc(hx, hy, u * .16, 0, TAU); ctx.fill();
  ctx.fillStyle = L.bone; ctx.beginPath(); ctx.arc(hx - u * .03, hy - u * .05, u * .1, 0, TAU); ctx.fill(); ctx.fillRect(hx - u * .1, hy + u * .07 + Q.rear * u * .07, u * .2, u * .07); // the brow and the jaw (dropped as he spews)
  const eye = wr > 0 ? L.wraithWhite : L.emberHot, glow = (still ? .7 : .6 + .4 * Math.sin(t * 6 + G.seq)) * (wr > 0 ? 1.5 : 1);
  ctx.globalAlpha = .4 * glow; ctx.fillStyle = wr > 0 ? L.wraithEdge : L.ember; ctx.beginPath(); ctx.arc(hx + dir * u * .03, hy, u * (wr > 0 ? .2 : .13), 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = L.stitch; for (let k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.arc(hx + dir * u * .03 + k * u * .065, hy, u * .045, 0, TAU); ctx.fill(); } ctx.fillStyle = eye; for (let k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.arc(hx + dir * u * .03 + k * u * .065, hy, u * .03, 0, TAU); ctx.fill(); } // ember eyes in dark sockets
  // the upper (personal) arms from the shoulders, over the trunk
  for (let k = 0; k < 2; k++) { const i = UPPER[k], sd = sideOf(i, dir); arm(ctx, cx + sd * u * .42, shY + u * .04, sd, Q.a[i], Q.b[i], upL, upW, dir, false, 0, wr > 0, still, t); }
  // smoke curling off his shoulders (the more so a wraith)
  if (!lo) { ctx.fillStyle = L.smoke; for (let i = 0; i < (wr > 0 ? 6 : 3); i++) { const q = still ? .4 : (t * .5 + i / 4 + G.seq * .1) % 1; ctx.globalAlpha = .4 * (1 - q); ctx.beginPath(); ctx.arc(cx + (i % 2 ? 1 : -1) * u * .36 + Math.sin(q * 5 + i) * u * .05, shY - u * .08 - q * u * .7, u * (.07 + .1 * q), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
}
const LOWER = [1, 3], UPPER = [0, 2];
const sideOf = (i, dir) => (i < 2 ? -1 : 1) * dir; // arms 0 and 1 (his left) on the screen side behind his facing, 2 and 3 ahead

// ---------------------------------------------------------------- Close View (rigid parts into the remains' slot pool, golem allowance)
const hexRgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
function tri(o, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l; for (const p of [a, b, c]) o.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2]); }
const quad = (o, a, b, c, d, col) => { tri(o, a, b, c, col); tri(o, a, c, d, col); };
// A frustum along -z from the origin (a limb hanging from its joint): `n` sides, radius r0 at the top, r1 at the foot, `len` long (2n triangles + a cap n-2).
function limbForm(o, r0, r1, len, n, col, cap = null) { for (let i = 0; i < n; i++) { const a0 = i * TAU / n, a1 = (i + 1) * TAU / n, P0 = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z]; quad(o, P0(a0, r0, 0), P0(a0, r1, -len), P0(a1, r1, -len), P0(a1, r0, 0), col); }
  if (cap) for (let i = 1; i < n - 1; i++) tri(o, [r1, 0, -len], [Math.cos((i + 1) * TAU / n) * r1, Math.sin((i + 1) * TAU / n) * r1, -len], [Math.cos(i * TAU / n) * r1, Math.sin(i * TAU / n) * r1, -len], cap); return o; }
// An ellipsoid-ish blob of `n` around and 3 rings (a trunk, a head, a fist): 6n triangles.
function blob(o, cx, cy, cz, rx, ry, rz, n, col, col2 = col, top = 1) { const rings = [-1, -.5, .5, 1].map((v) => [Math.cos(v * Math.PI / 2 * .999), Math.sin(v * Math.PI / 2 * .999)]);
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a0 = i * TAU / n, a1 = (i + 1) * TAU / n, [c0, s0] = rings[j], [c1, s1] = rings[j + 1], Q = (a, c, s2) => [cx + Math.cos(a) * rx * c, cy + Math.sin(a) * ry * c, cz + s2 * rz * (s2 > 0 ? top : 1)];
    if (j === 0) tri(o, Q(a0, c0, s0), Q(a1, c1, s1), Q(a0, c1, s1), col2); else if (j === 2) tri(o, Q(a0, c0, s0), Q(a1, c0, s0), Q(a0, c1, s1), col); else quad(o, Q(a0, c0, s0), Q(a1, c0, s0), Q(a1, c1, s1), Q(a0, c1, s1), j === 1 ? col : col2); } return o; }
const COL = { flesh: hexRgb(L.flesh), dark: hexRgb(L.fleshDark), lit: hexRgb(L.fleshLit), stitch: hexRgb(L.stitch), bone: hexRgb(L.bone), shade: hexRgb(L.boneShade), ash: hexRgb(L.ash), ember: hexRgb(L.ember), hot: hexRgb(L.emberHot), wraith: hexRgb(L.wraith), edge: hexRgb(L.wraithEdge), white: hexRgb(L.wraithWhite), steel: hexRgb(L.steel), steelEdge: hexRgb(L.steelEdge), smoke: hexRgb(L.smoke), smokeLit: hexRgb(L.smokeLit) };
// The parts (model units: his whole height about 1.7; +x forward, +y his left, +z up). The trunk and head as one, hips as one.
function trunkForm() { const o = []; blob(o, 0, 0, 0, .34, .4, .36, 8, COL.flesh, COL.dark, .9); // the hunched barrel (48)
  for (let i = 0; i < 3; i++) { const z = .06 - i * .1, y = .22; quad(o, [.31, -y, z], [.31, y, z], [.33, y, z - .035], [.33, -y, z - .035], COL.bone); } // ribs across the chest (6)
  for (let i = 0; i < 4; i++) { const x = -.3 + i * .05, z = .32 - i * .08; tri(o, [x - .05, -.05, z], [x + .05, 0, z + .07], [x - .05, .05, z], COL.shade); tri(o, [x - .05, .05, z], [x + .05, 0, z + .07], [x - .05, -.05, z], COL.shade); } // the vertebrae (8)
  for (const sd of [-1, 1]) blob(o, 0, sd * .36, .3, .15, .13, .08, 3, COL.bone, COL.shade); // shoulder plates (2 × 18)
  return o; } // 98
function headForm() { const o = []; blob(o, 0, 0, 0, .14, .13, .13, 4, COL.shade, COL.bone); quad(o, [.1, -.08, -.08], [.1, .08, -.08], [.15, .07, -.13], [.15, -.07, -.13], COL.bone); return o; } // 26 (the jaw 2)
function eyesForm() { const o = []; for (const sd of [-1, 1]) { const y = sd * .055; tri(o, [.14, y - .025, .02], [.14, y + .025, .02], [.145, y, .05], COL.hot); tri(o, [.14, y + .025, .02], [.14, y - .025, .02], [.145, y, -.005], COL.hot); } return o; } // 4
function hipForm() { const o = []; blob(o, 0, 0, 0, .22, .28, .12, 4, COL.dark, COL.ash); return o; } // 24
const thighForm = () => limbForm([], .1, .085, .34, 4, COL.flesh); // 8
const shinForm = () => { const o = limbForm([], .085, .075, .34, 4, COL.dark); quad(o, [.15, -.08, -.34], [.15, .08, -.34], [-.07, .08, -.34], [-.07, -.08, -.34], COL.stitch); return o; }; // 10 (a flat foot)
const upperArmForm = (k) => limbForm([], .085 * k, .075 * k, .4 * k, 4, COL.flesh); // 8
const foreArmForm = (k) => { const o = limbForm([], .075 * k, .07 * k, .38 * k, 4, COL.dark); quad(o, [.06 * k, -.04 * k, -.05 * k], [.06 * k, .04 * k, -.05 * k], [.08 * k, .03 * k, -.3 * k], [.08 * k, -.03 * k, -.3 * k], COL.shade); return o; }; // 10 (its bone plate)
const fistForm = (k) => { const o = [], P0 = [[.1 * k, 0, 0], [0, .09 * k, 0], [-.07 * k, 0, 0], [0, -.09 * k, 0]], top = [.02 * k, 0, .09 * k], bot = [.02 * k, 0, -.09 * k]; for (let i = 0; i < 4; i++) { tri(o, P0[i], P0[(i + 1) % 4], top, i % 2 ? COL.bone : COL.shade); tri(o, P0[(i + 1) % 4], P0[i], bot, COL.shade); } return o; }; // 8: a knot of fused knuckle bones
// Wraith trappings: the shroud (a tattered drape from the shoulders), the vapour tatters, the tonfa, the smoke puffs and the wisp.
function shroudForm() { const o = [], N = 6; for (let i = 0; i < N; i++) { const a0 = Math.PI * .5 + i * Math.PI / N, a1 = Math.PI * .5 + (i + 1) * Math.PI / N, P0 = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z], drop = i % 2 ? -.42 : -.32; // a short cape of smoke from the shoulders, ragged at the hem (the arms stay clear)
  quad(o, P0(a0, .22, 0), P0(a0, .34, drop), P0(a1, .34, drop), P0(a1, .22, 0), COL.wraith); quad(o, P0(a1, .21, 0), P0(a1, .33, drop), P0(a0, .33, drop), P0(a0, .21, 0), COL.smokeLit); } return o; } // 24
function tatterForm() { const o = []; for (let i = 0; i < 2; i++) { const y = i * .12; quad(o, [0, y, 0], [-.1, y + .12, .32 - i * .06], [-.26, y + .2, .46 - i * .08], [-.12, y + .06, .04], i ? COL.smokeLit : COL.smoke); quad(o, [-.12, y + .06, .04], [-.26, y + .2, .46 - i * .08], [-.1, y + .12, .32 - i * .06], [0, y, 0], i ? COL.edge : COL.white); } return o; } // 8: two vapour tatters swept up and out, lit edges behind
function tonfaForm() { const o = []; const s = .025; for (const [x0, x1, y0, y1, z0, z1, c] of [[-.12, .3, -s, s, -s, s, COL.steel], [0, .03, -s, s, s, .1, COL.steel]]) { quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c); quad(o, [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], c); quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], c); } return o; } // 16
function tonfaEdgeForm() { const o = []; quad(o, [-.12, -.028, 0], [.3, -.028, 0], [.3, .028, 0], [-.12, .028, 0], COL.steelEdge); quad(o, [-.12, .028, 0], [.3, .028, 0], [.3, -.028, 0], [-.12, -.028, 0], COL.steelEdge); return o; } // 4 (lit)
function puffForm(col, h = .7, N = 5) { const o = [], P0 = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z]; for (let i = 0; i < N; i++) { const a0 = i * TAU / N, a1 = (i + 1) * TAU / N; tri(o, P0(a0, 1, 0), P0(a1, 1, 0), [0, 0, h], col); tri(o, P0(a1, 1, 0), P0(a0, 1, 0), [0, 0, -h * .6], col); } return o; } // 10
const FORMS = { gTrunk: [trunkForm(), 0], gHead: [headForm(), 0], gEyes: [eyesForm(), 1], gHip: [hipForm(), 0], gThigh: [thighForm(), 0], gShin: [shinForm(), 0],
  gUpperArm: [upperArmForm(1), 0], gForeArm: [foreArmForm(1), 0], gFist: [fistForm(1), 0], gUpperArmU: [upperArmForm(UP), 0], gForeArmU: [foreArmForm(UP), 0], gFistU: [fistForm(UP), 0],
  gShroud: [shroudForm(), 0], gTatter: [tatterForm(), 1], gTonfa: [tonfaForm(), 0], gTonfaEdge: [tonfaEdgeForm(), 1], gSmoke: [puffForm(COL.smoke), 0], gSmokeLit: [puffForm(COL.edge, .5, 3), 1], gSpark: [puffForm(COL.white, .5, 3), 1], gBile: [puffForm(hexRgb(L.bile), .5), 1] };
for (const k in FORMS) registerRemainsForm(k, FORMS[k][0], FORMS[k][1]);
const triOf = (k) => FORMS[k][0].length / 27;
const BODY_KEYS = ['gTrunk', 'gHead', 'gEyes', 'gHip', 'gThigh', 'gThigh', 'gShin', 'gShin', 'gUpperArm', 'gUpperArm', 'gForeArm', 'gForeArm', 'gFist', 'gFist', 'gUpperArmU', 'gUpperArmU', 'gForeArmU', 'gForeArmU', 'gFistU', 'gFistU'];
const WRAITH_KEYS = ['gShroud', 'gTatter', 'gTatter', 'gTonfa', 'gTonfa', 'gTonfaEdge', 'gTonfaEdge', 'gSmoke', 'gSmoke', 'gSmoke'];
export const GOLEM_CV_TRIANGLES = Object.freeze({ body: BODY_KEYS.reduce((n, k) => n + triOf(k), 0), wraith: [...BODY_KEYS, ...WRAITH_KEYS].reduce((n, k) => n + triOf(k), 0), wisp: triOf('gSmoke') + triOf('gSmokeLit') + triOf('gSpark'), wisps: G0.pools.wisps * (triOf('gSmoke') + triOf('gSmokeLit') + triOf('gSpark')) });
const SC = 1.45; // model units to tiles in Close View (his hunched height about 1.75 of hers: she stands about 1.38 tall)
const J = { x: .5, y: .5, z: .5, cy: .5, sy: .5, f: .5, sd: .5, z0: .5 };
// The world point at (fwd, side, up) model units off his feet, his yaw `cy`/`sy`.
function joint(G) { const cy = J.cy, sy = J.sy, f = J.f, sd = J.sd; J.x = G.x + (f * cy - sd * sy) * SC; J.y = G.y + (f * sy + sd * cy) * SC; J.z = J.z0 * SC; return J; } // its inputs on J (no number boxed into a call)
// Plans his parts (rules' coordinates) under the golem allowance; `begin`: a fresh plan (tests). Returns the parts put.
const PUT = { n: 0 };
// The part to put, written field by field (no number passes into a call, so none is boxed), then putW(kind).
const PW = { x: .5, y: .5, z: .5, yaw: .5, s: .5, sx: .5, sz: .5, a: .5, pitch: .5 };
function putW(k) { const S = remainsCvGolemSlot(k); if (!S) return; S.x = PW.x; S.y = PW.y; S.z = PW.z; S.yaw = PW.yaw; S.pitch = PW.pitch; S.scale = PW.s; S.sx = PW.sx; S.sz = PW.sz; S.alpha = PW.a; PUT.n++; }
function put(k, x, y, z, yaw, s, sx, sz, a, pitch = 0) { const S = remainsCvGolemSlot(k); if (!S) return; S.x = x; S.y = y; S.z = z; S.yaw = yaw; S.pitch = pitch; S.scale = s; S.sx = sx; S.sz = sz; S.alpha = a; PUT.n++; } // small: inlined, so its numbers are stored straight into the slot
export function golemPlan(game, reduce = false, tier = 'balanced', nowMs = NaN, begin = false) {
  const G = game?.corpseGolem; if (!G) return 0; const now = Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0, t = now / 1000; PUT.n = 0; void tier; void begin;
  if (G.on) planBody(G, t, reduce);
  planAir(G, t, reduce);
  return PUT.n;
}
function planBody(G, t, reduce) {
  { const Q = golemPose(G, t, reduce), yaw = Math.atan2(G.dy, G.dx), cy = Math.cos(yaw), sy = Math.sin(yaw), rise = Q.rise, wr = Q.wraith, k = SC * (.3 + .7 * rise), bob = -Q.bob * .05;
    // legs
    for (let si = 0; si < 2; si++) { const sd = si ? 1 : -1, st = Q.stride * sd * .45; const h = (J.cy = cy, J.sy = sy, J.f = 0, J.sd = sd * .17, J.z0 = (.7 + bob) * rise, joint(G)); (PW.x = h.x, PW.y = h.y, PW.z = h.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = st, putW('gThigh')); const kx = h.x + Math.sin(st) * .34 * cy * k, ky = h.y + Math.sin(st) * .34 * sy * k, kz = h.z - Math.cos(st) * .34 * k; (PW.x = kx, PW.y = ky, PW.z = kz, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = -st * .4, putW('gShin')); }
    const hip = (J.cy = cy, J.sy = sy, J.f = 0, J.sd = 0, J.z0 = (.72 + bob) * rise, joint(G)); (PW.x = hip.x, PW.y = hip.y, PW.z = hip.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = 0, putW('gHip'));
    const tr = (J.cy = cy, J.sy = sy, J.f = Q.lean * .3, J.sd = 0, J.z0 = (1.08 + bob) * rise, joint(G)); (PW.x = tr.x, PW.y = tr.y, PW.z = tr.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = Q.lean * .6, putW('gTrunk'));
    const hd = (J.cy = cy, J.sy = sy, J.f = .3 + Q.lean * .3, J.sd = 0, J.z0 = (1.38 + bob - Q.rear * .03) * rise, joint(G)); (PW.x = hd.x, PW.y = hd.y, PW.z = hd.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = -Q.rear * .4, putW('gHead')); (PW.x = hd.x, PW.y = hd.y, PW.z = hd.z, PW.yaw = yaw, PW.s = k * (wr > 0 ? 1.3 : 1), PW.sx = k, PW.sz = k * (wr > 0 ? 1.3 : 1), PW.a = 1, PW.pitch = -Q.rear * .4, putW('gEyes'));
    // four arms: 0 upper-left, 1 lower-left, 2 upper-right, 3 lower-right (side +1 his left); the near side follows the rules' side
    for (let i = 0; i < 4; i++) { const upper = i % 2 === 0, sd = i < 2 ? 1 : -1, kk = upper ? UP : 1, sh = (J.cy = cy, J.sy = sy, J.f = Q.lean * .3 + .02, J.sd = sd * (upper ? .4 : .36), J.z0 = (upper ? 1.36 : 1.08) * rise + bob, joint(G)), a = Q.a[i], b = Q.b[i];
      const L1 = .4 * kk * k, L2 = .38 * kk * k; (PW.x = sh.x, PW.y = sh.y, PW.z = sh.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = a, putW(upper ? 'gUpperArmU' : 'gUpperArm'));
      const ex = sh.x + Math.sin(a) * L1 * cy, ey = sh.y + Math.sin(a) * L1 * sy, ez = sh.z - Math.cos(a) * L1; (PW.x = ex, PW.y = ey, PW.z = ez, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = a + b, putW(upper ? 'gForeArmU' : 'gForeArm'));
      const fx = ex + Math.sin(a + b) * L2 * cy, fy = ey + Math.sin(a + b) * L2 * sy, fz = ez - Math.cos(a + b) * L2; (PW.x = fx, PW.y = fy, PW.z = fz, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = a + b, putW(upper ? 'gFistU' : 'gFist'));
      if (wr > 0 && !upper) { (PW.x = fx, PW.y = fy, PW.z = fz, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = a + b - Math.PI / 2, putW('gTonfa')); if (Q.swingArm >= 0 && (Q.swingArm % 2 === 1)) (PW.x = fx, PW.y = fy, PW.z = fz, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = Q.swing, PW.pitch = a + b - Math.PI / 2, putW('gTonfaEdge')); } }
    if (wr > 0) { const sh = (J.cy = cy, J.sy = sy, J.f = -.05, J.sd = 0, J.z0 = 1.36 * rise, joint(G)); (PW.x = sh.x, PW.y = sh.y, PW.z = sh.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = 0, putW('gShroud')); const fl = reduce ? 0 : Math.sin(t * 4) * .15;
      for (let si = 0; si < 2; si++) { const sd = si ? 1 : -1, w = (J.cy = cy, J.sy = sy, J.f = -.1, J.sd = sd * .38, J.z0 = 1.38 * rise, joint(G)); (PW.x = w.x, PW.y = w.y, PW.z = w.z, PW.yaw = yaw + sd * (.5 + fl), PW.s = k * 1.3, PW.sx = k * 1.3, PW.sz = k * 1.3, PW.a = 1, PW.pitch = 0, putW('gTatter')); }
      for (let i = 0; i < 3; i++) { const q = reduce ? .4 : (t * .7 + i / 3) % 1, w = (J.cy = cy, J.sy = sy, J.f = -.1 - q * .3, J.sd = (i - 1) * .3, J.z0 = (1.0 + q * .8) * rise, joint(G)), r = (.08 + .1 * q) * SC; (PW.x = w.x, PW.y = w.y, PW.z = w.z, PW.yaw = 0, PW.s = r, PW.sx = r, PW.sz = r * .8, PW.a = .9 * (1 - q), PW.pitch = 0, putW('gSmoke')); } } }
}
function planAir(G, t, reduce) {
  for (let i5 = 0, i5n = G.wisps.length; i5 < i5n; i5++) { const w = G.wisps[i5]; if (!w.on) continue; const k2 = 1 - w.dist / G0.wraith.wisp.range, r = .16 * SC, z = .75; (PW.x = w.x, PW.y = w.y, PW.z = z, PW.yaw = w.seed, PW.s = r, PW.sx = r * 1.4, PW.sz = r * .8, PW.a = .95, PW.pitch = 0, putW('gSmoke')); (PW.x = w.x + w.dx * .04, PW.y = w.y + w.dy * .04, PW.z = z + .03, PW.yaw = w.seed, PW.s = r * .45, PW.sx = r * .45, PW.sz = r * .4, PW.a = k2, PW.pitch = 0, putW('gSmokeLit')); (PW.x = w.x - w.dx * .05, PW.y = w.y - w.dy * .05, PW.z = z + .05, PW.yaw = 0, PW.s = r * .22, PW.sx = r * .22, PW.sz = r * .22, PW.a = k2, PW.pitch = 0, putW('gSpark')); }
  for (let i6 = 0, i6n = G.fx.length; i6 < i6n; i6++) { const q = G.fx[i6]; if (!(q.life > 0)) continue; const u = 1 - q.life / q.max;
    if (q.kind === 'bile') { for (let i = 0; i < (reduce ? 3 : 6); i++) { const a = q.a + (i / 5 - .5) * G0.bile.degrees * Math.PI / 180, d = q.r * (.2 + .8 * clamp(u * 1.6 - (i % 3) * .1)), r = .1 * SC; (PW.x = q.x + Math.cos(a) * d, PW.y = q.y + Math.sin(a) * d, PW.z = 1.1 * (1 - u) + .1, PW.yaw = a, PW.s = r, PW.sx = r, PW.sz = r, PW.a = 1 - u, PW.pitch = 0, putW('gBile')); } }
    else if (q.kind === 'flick') { const h = Math.sin(u * Math.PI) * .9 + 1.3 * (1 - u); (PW.x = q.x + q.a * u * 1.2, PW.y = q.y, PW.z = h, PW.yaw = u * 9, PW.s = .05, PW.sx = .14, PW.sz = .05, PW.a = 1 - u, PW.pitch = 0, putW('gSpark')); } }
}
