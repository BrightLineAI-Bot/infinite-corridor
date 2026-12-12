// Pyromancer's fire clones, drawn (Tim, 2026-12-12: "the flame clones look bad"). Each clone is the Wayfarer herself, her own
// body as the player is drawn, rendered as a spectral flame: translucent orange-gold with a hot core, flame tongues licking off
// her outline, and a small pair of stylised flame wings. It leaps along the clone's own arc (pyromancer.ts: rise, leap, slam,
// fade; counts, timing and damage are pyromancer.js?v=r1278-caeb04c37265's and unchanged): a crouch-rise as it climbs out of the fire, the push-off,
// a tuck in the air with the blow raised, the slam pose at the landing (Close View: the Wayfarer's own hammer-stomp pose) and a
// white-hot flash as it strikes.
//
// Standard View: her sprite (renderer.ts drawWayfarerSprite, handed over as FLAME_BODY.draw so this leaf never imports the
// renderer) is painted once into a sprite and turned to flame there (a radial heat gradient over her shape, a halo from offset
// copies), then drawn each frame with one transform; the wings and tongues are small cached sprites. The sprites are rebuilt
// only when her look changes (her body, primary or armour), at most every `refresh` s. Close View: the clone is the Wayfarer's
// hammer-stomp model through captureActor (close-view-models.ts: `fire` lights it from within with a hot core, flickering
// heat and licking upper edges; `crouch` and `tuck` bend its legs), and its card carries the wings and tongues (decorate).
//
// Budget: at most PYROMANCER.clones.pool (10) clones. Per clone a frame: one save/restore, the body, its halo, two wings and
// `tongues` tongues as drawImage calls; no allocation (the pose is one shared record). Low tier: no halo and no tongues.
// Reduced motion and safe mode: the flames hold still (no flicker, no flapping); the leap itself is gameplay and still drawn.
import { makeCanvas } from "./glimpse-paint.js?v=r1278-caeb04c37265";
import { PLUNGE_AFTERIMAGE_VIEW, drawAfterimageBody } from "./brawler-spells.js?v=r1278-caeb04c37265";

const f = Object.freeze;
export const FLAME_CLONE_VIEW = f({
  unit: 96, // sprite px per tile
  refresh: 4, // s: her look is checked again at most this often
  colors: f({ hot: "#fff6d6", core: "#ffd27a", mid: "#ff9a3a", edge: "#ff5a1e", deep: "#a8260c", glow: "#ff7a2a", body: "#ff9a4acc" }),
  // her sprite in flame (second pass): her own lightness kept under the flame's hue (`color` blend), lifted by `lift` of the
  // mid flame and a white-gold core (`core` share of the radial heat), all clipped back to her sprite's own shape
  lift: .5, core: .62,
  bodyAlpha: .94, // near solid: she is fire, not glass
  halo: f({ copies: 12, spread: .085, alpha: .7 }),
  glow: f({ w: 1.5, h: 2.1, at: -.62, alpha: .75 }), // the soft glow ring round her (tiles; centre above the feet)
  // Close View's card: the lit model stands taller than the sprite (`scale` on heights) and is lowered by its crouch (`crouch`
  // tiles at full) and its sink
  card: f({ scale: 1.38, crouch: .17 }),
  // tongues off her outline: [x, y above the feet (tiles), size, phase]
  tongues: f([f([0, -.98, 1, 0]), f([-.2, -.66, .8, 1.7]), f([.2, -.66, .8, 3.1]), f([-.27, -.4, .65, 4.4]), f([.27, -.4, .65, 2.4]), f([-.15, -.12, .55, 5.3]), f([.15, -.12, .55, .8])]),
  tongue: f({ w: .25, h: .48, hz: 13, sway: .04 }),
  wing: f({ at: -.58, root: .06, span: .52, height: .44, hz: 7, flap: .22, fold: .3 }),
  // the leap's shape (shares of each pyromancer.ts phase)
  pose: f({ riseSink: .55, melt: 1.9, meltFrom: .3, crouch: .72, push: f([0, .1, .12, .3]), tuck: f([.12, .38, .66, .86]), slam: f([.72, 1]), lean: .28, slamLean: .32, impact: .3, flash: .35,
    stretch: .14, squash: .2, slamStretch: .2, landSquash: .22, landWide: .15 }),
});
const V = FLAME_CLONE_VIEW, U = V.unit;
// renderer.ts sets FLAME_BODY.draw = drawWayfarerSprite (ctx, save, s, x, y): the Wayfarer's own body. Unset, a plain figure.
export const FLAME_BODY = { draw: null };

const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
// ---------------------------------------------------------------- the pose (one shared record, rewritten per clone)
// `c`: a pyromancer.ts clone; `C`: PYROMANCER.clones (rise, leap, fade). sx, sy: squash and stretch about her feet; tilt:
// radians (signed to the leap's heading); reveal: how much of her stands above the ground (climbing out); sink: Close View's
// drop below the floor while she climbs out (tiles); wings 0..1 open; flash 0..1 white-hot; alpha; crouch, tuck: Close View's
// legs; amount: Close View's hammer-stomp progress (PLUNGE_AFTERIMAGE_VIEW.strikeAt is the stomp landing).
const POSE = { sx: 1, sy: 1, tilt: 0, reveal: 1, sink: 0, wings: 0, flash: 0, alpha: 0, crouch: 0, tuck: 0, amount: 0 };
export function flameClonePose(c, C) {
  const P = POSE, Q = V.pose, at = PLUNGE_AFTERIMAGE_VIEW.strikeAt, dir = c.ax < 0 ? -1 : 1;
  P.sx = 1; P.sy = 1; P.tilt = 0; P.reveal = 1; P.sink = 0; P.wings = 0; P.flash = 0; P.crouch = 0; P.tuck = 0; P.amount = 0; P.alpha = 0;
  if (!c?.on) return P;
  if (c.phase === 0) { // climbing out of the fire, crouched, rising
    const k = Math.min(1, Math.max(0, c.t / C.rise)), e = smooth(0, 1, k);
    P.reveal = .3 + .7 * e; P.sink = Q.riseSink * (1 - e); P.sy = 1 - .25 * (1 - e); P.sx = 1 + .1 * (1 - e); P.crouch = Q.crouch * (1 - .4 * e);
    P.wings = .3 * e; P.alpha = .85 * (.35 + .65 * k); return P;
  }
  if (c.phase === 1) { // the push-off, the tuck with the blow raised, the slam coming down
    const k = Math.min(1, Math.max(0, c.t / C.leap)), push = smooth(Q.push[0], Q.push[1], k) * (1 - smooth(Q.push[2], Q.push[3], k)),
      tuck = smooth(Q.tuck[0], Q.tuck[1], k) * (1 - smooth(Q.tuck[2], Q.tuck[3], k)), slam = smooth(Q.slam[0], Q.slam[1], k);
    P.sy = 1 + Q.stretch * push - Q.squash * tuck + Q.slamStretch * slam; P.sx = 1 - .07 * push + .06 * tuck - .1 * slam;
    P.tilt = dir * (-Q.lean * tuck + Q.slamLean * slam); P.wings = .45 + .55 * smooth(.04, .3, k) * (1 - .5 * slam);
    P.crouch = Q.crouch * .8 * (1 - smooth(0, .16, k)); P.tuck = tuck;
    P.amount = k < .25 ? .25 * smooth(0, .25, k) : k < .78 ? .25 + .11 * smooth(.25, .78, k) : .36 + (at - .36) * smooth(.78, 1, k);
    P.alpha = .85; return P;
  }
  const j = Math.min(1, Math.max(0, c.t / C.fade)), imp = 1 - smooth(0, Q.impact, j); // landed: the impact, the flash, the fade
  P.sy = 1 - Q.landSquash * imp; P.sx = 1 + Q.landWide * imp; P.tilt = dir * .5 * Q.slamLean * imp; P.wings = .5 * (1 - j);
  P.flash = 1 - smooth(0, Q.flash, j); P.crouch = .55 * imp; P.amount = at + (1 - at) * j; P.alpha = .85 * (1 - j);
  const melt = smooth(Q.meltFrom, 1, j); P.sink = Q.melt * melt; P.reveal = 1 - .75 * melt; return P; // she melts back down into the fire
}

// ---------------------------------------------------------------- the sprites
const BW = Math.round(1.6 * U), BH = Math.round(1.8 * U), FY = Math.round(1.6 * U); // the body sprite; her feet at (BW / 2, FY)
const TW = Math.round(V.tongue.w * U), TH = Math.round(V.tongue.h * U), WW = Math.round(V.wing.span * U), WH = Math.round(V.wing.height * U);
const GW = 128; const SPR = { body: null, halo: null, tongue: null, wing: null, glow: null, failed: false, save: null, primary: undefined, armor: undefined, shape: undefined, at: -Infinity, builds: 0 };
export const flameCloneSprites = () => ({ body: !!SPR.body, wing: !!SPR.wing, tongue: !!SPR.tongue, builds: SPR.builds, failed: SPR.failed }); // tests
function canvas(w, h) { let c = null; try { c = makeCanvas(w, h); } catch { c = null; } const g = c?.getContext?.("2d"); return g ? { c, g } : null; }
function heat(g, x, y, r) { const C = V.colors, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, C.hot); gr.addColorStop(.28, C.core); gr.addColorStop(.55, C.mid); gr.addColorStop(.8, C.edge); gr.addColorStop(1, C.deep); return gr; }
function buildFixed() { // the tongue and the wing: once
  const C = V.colors, T = canvas(TW, TH), W = canvas(WW, WH); if (!T || !W) return false;
  { const g = T.g, gr = g.createLinearGradient(0, TH, 0, 0); gr.addColorStop(0, C.hot); gr.addColorStop(.3, C.core); gr.addColorStop(.65, C.mid); gr.addColorStop(1, "rgba(255,90,30,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(TW / 2, 0); g.bezierCurveTo(TW * .95, TH * .45, TW * .95, TH * .85, TW / 2, TH); g.bezierCurveTo(TW * .05, TH * .85, TW * .05, TH * .45, TW / 2, 0); g.fill(); }
  { const g = W.g, gr = g.createLinearGradient(0, WH, WW, 0); gr.addColorStop(0, C.hot); gr.addColorStop(.3, C.core); gr.addColorStop(.65, C.mid); gr.addColorStop(1, "rgba(255,90,30,.15)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, WH * .78); // the root at her shoulder; the leading edge sweeps up and out to the tip
    g.bezierCurveTo(WW * .25, WH * .3, WW * .6, WH * .02, WW, 0);
    g.quadraticCurveTo(WW * .86, WH * .3, WW * .8, WH * .42); g.quadraticCurveTo(WW * .66, WH * .4, WW * .6, WH * .62); // the trailing edge: three flame feathers
    g.quadraticCurveTo(WW * .44, WH * .56, WW * .36, WH * .82); g.quadraticCurveTo(WW * .2, WH * .74, WW * .12, WH); g.quadraticCurveTo(WW * .05, WH * .9, 0, WH * .78); g.fill();
    g.strokeStyle = C.hot; g.globalAlpha = .7; g.lineWidth = Math.max(1, U * .018); g.beginPath(); g.moveTo(WW * .04, WH * .76); g.quadraticCurveTo(WW * .4, WH * .3, WW * .86, WH * .1); g.moveTo(WW * .06, WH * .8); g.quadraticCurveTo(WW * .36, WH * .6, WW * .62, WH * .5); g.stroke(); }
  { const G = canvas(GW, GW); if (!G) return false; const gr = G.g.createRadialGradient(GW / 2, GW / 2, 0, GW / 2, GW / 2, GW / 2);
    gr.addColorStop(0, "rgba(255,200,110,.35)"); gr.addColorStop(.45, "rgba(255,150,60,.55)"); gr.addColorStop(.7, "rgba(255,90,30,.25)"); gr.addColorStop(1, "rgba(255,60,20,0)");
    G.g.fillStyle = gr; G.g.fillRect(0, 0, GW, GW); SPR.glow = G.c; } // the soft glow round her
  SPR.tongue = T.c; SPR.wing = W.c; return true;
}
function buildBody(save) { // her own sprite, turned to flame (her lightness kept, clipped to her shape), and its halo
  const S = canvas(BW, BH), B = canvas(BW, BH), H = canvas(BW, BH); if (!S || !B || !H) return false;
  const g = S.g, x0 = BW / 2 / U - .5, y0 = FY / U - .82, C = V.colors;
  try { if (typeof FLAME_BODY.draw === "function") FLAME_BODY.draw(g, save, U, x0, y0); else drawAfterimageBody(g, BW / 2, FY - .34 * U, U, 0, 1, "#808080"); }
  catch { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, BW, BH); drawAfterimageBody(g, BW / 2, FY - .34 * U, U, 0, 1, "#808080"); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const b = B.g; b.drawImage(S.c, 0, 0);
  b.globalCompositeOperation = "color"; b.fillStyle = heat(b, BW / 2, FY - .5 * U, .85 * U); b.fillRect(0, 0, BW, BH); // the flame's hue over her own light and dark
  b.globalCompositeOperation = "screen"; b.globalAlpha = V.lift; b.fillStyle = C.mid; b.fillRect(0, 0, BW, BH); // lit from within
  b.globalAlpha = V.core; b.fillStyle = heat(b, BW / 2, FY - .5 * U, .5 * U); b.fillRect(0, 0, BW, BH); // the white-gold core
  b.globalAlpha = 1; b.globalCompositeOperation = "destination-in"; b.drawImage(S.c, 0, 0); b.globalCompositeOperation = "source-over"; // her shape, exactly
  const h = H.g, Hh = V.halo, d = Hh.spread * U; h.globalAlpha = .32;
  for (let i = 0; i < Hh.copies; i++) { const a = i * Math.PI * 2 / Hh.copies; h.drawImage(S.c, Math.cos(a) * d, Math.sin(a) * d - d * .6); }
  h.globalAlpha = 1; h.globalCompositeOperation = "source-in"; h.fillStyle = C.glow; h.fillRect(0, 0, BW, BH); h.globalCompositeOperation = "source-over";
  SPR.body = B.c; SPR.halo = H.c; SPR.builds++; return true;
}
function sprites(save, now) {
  if (SPR.failed) return false;
  if (!SPR.tongue && !buildFixed()) { SPR.failed = true; return false; }
  const e = save?.equipment, shape = save?.wayfarer?.body;
  if (SPR.body && SPR.save === save && SPR.primary === e?.primary && SPR.armor === e?.armor && SPR.shape === shape) return true;
  if (SPR.body && now - SPR.at < V.refresh) return true; // a change of look: picked up within `refresh` s
  if (!buildBody(save)) { SPR.failed = true; return false; }
  SPR.save = save; SPR.primary = e?.primary; SPR.armor = e?.armor; SPR.shape = shape; SPR.at = now; return true;
}

// ---------------------------------------------------------------- drawing
// The wings, behind her, at her shoulders (in her own frame: feet at (0, 0), px per tile `s`).
function wings(ctx, s, open, t, still, ky) {
  const W = V.wing, flap = still ? 0 : Math.sin(t * W.hz) * W.flap, k = W.fold + (1 - W.fold) * open, w = WW / U * s * k, h = WH / U * s * (.75 + .25 * open);
  for (let side = -1; side <= 1; side += 2) { ctx.save(); ctx.translate(side * W.root * s, W.at * s * ky); ctx.scale(side, 1); ctx.rotate(-flap * open); ctx.drawImage(SPR.wing, 0, -h * .78, w, h); ctx.restore(); }
}
function tongues(ctx, s, t, still, a, ky) {
  const T = V.tongue; ctx.globalAlpha = a;
  for (let i = 0; i < V.tongues.length; i++) { const q = V.tongues[i], k = q[2] * (still ? 1 : .8 + .3 * Math.sin(t * T.hz + q[3]) + .1 * Math.sin(t * T.hz * 1.9 + q[3] * 2)), w = TW / U * s * k, h = TH / U * s * k, sway = still ? 0 : Math.sin(t * 9 + q[3]) * T.sway * s;
    ctx.drawImage(SPR.tongue, q[0] * s - w / 2 + sway, q[1] * s * ky - h * .8, w, h); }
}
// The parts that stand round her (the glow, the wings, the halo, the tongues): Standard View draws them with her body; Close View
// on her card beside the lit model (`ky`: its taller heights). (x, y): her feet on screen.
function parts(ctx, P, x, y, s, t, still, low, body, ky = 1) {
  ctx.translate(x, y); ctx.rotate(P.tilt); ctx.scale(P.sx, P.sy);
  const G = V.glow, pulse = still ? 1 : .9 + .1 * Math.sin(t * 11);
  ctx.globalAlpha = P.alpha * G.alpha * pulse; ctx.globalCompositeOperation = "lighter"; ctx.drawImage(SPR.glow, -G.w / 2 * s, (G.at * ky - G.h / 2) * s, G.w * s, G.h * s * ky); // the glow round her
  if (P.wings > 0) { ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = P.alpha * .75; wings(ctx, s, P.wings, t, still, ky); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = P.alpha * .5; wings(ctx, s, P.wings, t, still, ky); } // solid enough to read, then lit
  if (!low && body) { ctx.globalAlpha = P.alpha * V.halo.alpha * (still ? 1 : .85 + .15 * Math.sin(t * 17)); ctx.drawImage(SPR.halo, -BW / 2 / U * s, -FY / U * s, BW / U * s, BH / U * s); }
  ctx.globalCompositeOperation = "source-over";
  if (body) { const k = s / U; ctx.globalAlpha = Math.min(1, P.alpha / .85) * V.bodyAlpha;
    if (P.reveal < 1) { ctx.save(); ctx.beginPath(); ctx.rect(-BW / 2 * k, -BH * k, BW * k, BH * k); ctx.clip(); ctx.drawImage(SPR.body, -BW / 2 * k, (-FY + (1 - P.reveal) * FY) * k, BW * k, BH * k); ctx.restore(); } // climbing out or melting back: the floor line cuts her
    else ctx.drawImage(SPR.body, -BW / 2 * k, -FY * k, BW * k, BH * k);
    if (P.flash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = P.flash; ctx.drawImage(SPR.body, -BW / 2 * k, -FY * k, BW * k, BH * k); ctx.globalCompositeOperation = "source-over"; } } // the strike: white-hot
  if (!low) { ctx.globalCompositeOperation = "lighter"; tongues(ctx, s, t, still, Math.min(1, P.alpha * 1.1) * P.reveal, ky); ctx.globalCompositeOperation = "source-over"; }
}
// Standard View: one clone at screen (x, y) (its point, pyromancer.ts c.x/c.y; feet `.37` tiles below it), lifted `lift` px.
// Returns false when it drew nothing (faded out).
export function drawFlameClone(ctx, c, C, save, x, y, s, t, still, low) {
  const P = flameClonePose(c, C); if (!(P.alpha > 0)) return false;
  const fy = y + .37 * s - (Number(c.lift) || 0) * s;
  ctx.save();
  try {
    if (sprites(save, t)) parts(ctx, P, x, fy, s, still ? 0 : t, still, low, true);
    else { ctx.translate(x, fy); ctx.rotate(P.tilt); ctx.scale(P.sx, P.sy); drawAfterimageBody(ctx, 0, -.34 * s, s, P.amount, P.alpha, V.colors.body); } // no canvas: the plain figure in flame
  } finally { ctx.restore(); }
  return true;
}
// Close View: the wings, halo and tongues on the clone's card (its body is the lit model). (x, y): its feet in the card's frame.
export function drawFlameCloneCard(ctx, c, C, save, x, y, s, t, still, low) {
  const P = flameClonePose(c, C); if (!(P.alpha > 0) || !sprites(save, t)) return false;
  const K = V.card, dy = (P.sink + P.crouch * K.crouch) * s; // the model is lowered by its crouch and sink: so are its flames
  ctx.save(); try { P.tilt = 0; P.sx = 1; P.sy = 1; parts(ctx, P, x, y + dy, s, still ? 0 : t, still, low, false, K.scale); } finally { ctx.restore(); } // the model leans and squashes itself
  return true;
}
