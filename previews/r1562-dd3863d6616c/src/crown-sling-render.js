// The Crown Sling, drawn (crown-sling.ts). In the standard view: a living bough grown out of the crown's wood, bent back and held
// by a vine tether to a root peg, bound along its length with vine, a cupped leaf at its tip. Bound (before the Watcher is faced):
// the bough pulled right down, the tether doubled and knotted, the leaf folded shut, the whole dimmed. The renderer lifts it to the
// crown's height in its object draw, as the Crown Rest; this only paints round the tile's bottom middle. `still` (reduced motion or
// safe mode): no sway, no glint.
// The flight (2026-12-30) is a pixel scene now (crown-sling-scene.ts). This overlay is its reduced-motion and safe-mode white fade
// (`reduce`), and the fallback should the scene fail to start: a full-screen canvas over the paused game, in three beats: up through the canopy
// into cloud, a band of cloud scrolling past with the heading ("NE · 300"), down through leaves onto the crown (or the ground). Reduced
// motion or safe mode: a white fade of `fadeMs`. Particles are placed from their index each frame: nothing is allocated per frame.
// Presentation only: nothing here reads or writes the game.
import { CROWN_SLING } from "./crown-sling.js?v=r1562-dd3863d6616c";

const f = Object.freeze;
export const CROWN_SLING_DRAW = f({
  bark: "#5a3b22", barkHi: "#8a6238", barkDark: "#3a2414", vine: "#4f8a32", vineHi: "#86c45a", leaf: "#5fae3e", leafHi: "#a6e07a", leafDark: "#2f6a24",
  knot: "#2f4a1e", peg: "#4a3220", glint: "#e8ffd0", lockedAlpha: .62, swayMs: 2600,
  sky: f({ top: "#7fb6e8", low: "#cfe6f7", cloud: "#ffffff", shade: "#dce8f2", leafA: "#3f8a2e", leafB: "#6cbf48", text: "#1d3550", ground: "#6f8a4a" }),
});
const TAU = Math.PI * 2, D = CROWN_SLING_DRAW, BOUGH = f([f([.2, D.barkDark]), f([.14, D.bark]), f([.045, D.barkHi])]), PT = new Float64Array(2); // no per-frame arrays

// ------------------------------------------------------------------------------------------------ the sling on the crown
export function drawCrownSling(ctx, o, s, now, locked = false, still = false) {
  const bx = (o.x + .5) * s, by = (o.y + .86) * s, sway = still || locked ? 0 : Math.sin(now / D.swayMs * TAU) * .04;
  ctx.save();
  if (locked) ctx.globalAlpha = D.lockedAlpha;
  // the root peg the tether is tied to, ahead of the bough
  const px = bx + s * .3, py = by - s * .02;
  ctx.fillStyle = D.peg; ctx.beginPath(); ctx.moveTo(px - s * .05, py); ctx.lineTo(px - s * .03, py - s * .16); ctx.lineTo(px + s * .04, py - s * .15); ctx.lineTo(px + s * .06, py); ctx.closePath(); ctx.fill();
  // the knotted base: roots gripping the crown
  ctx.fillStyle = D.barkDark; ctx.beginPath(); ctx.ellipse(bx - s * .06, by, s * .2, s * .07, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = D.barkDark; ctx.lineWidth = Math.max(1, s * .035); ctx.lineCap = "round";
  for (let k = 0; k < 3; k++) { const a = -.4 + k * .9; ctx.beginPath(); ctx.moveTo(bx - s * .06, by - s * .02); ctx.quadraticCurveTo(bx - s * .06 + Math.cos(a) * s * .14, by + s * .03, bx - s * .06 + Math.cos(a) * s * .26, by + s * .05); ctx.stroke(); }
  // the bough: rising from the base, arched back over itself (loaded) or hauled right down and tied (bound); its tip carries the leaf
  const x0 = bx - s * .06, y0 = by - s * .04, cx1 = bx - s * ((locked ? .25 : .6) + sway), cy1 = by - s * (locked ? .75 : 1.75), tx = bx + s * ((locked ? .26 : .16) + sway * .5), ty = by - s * (locked ? .34 : 1.3);
  for (let b = 0; b < BOUGH.length; b++) { const w = BOUGH[b][0], col = BOUGH[b][1];
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * w); ctx.beginPath(); ctx.moveTo(col === D.barkHi ? x0 - s * .04 : x0, y0); ctx.quadraticCurveTo(col === D.barkHi ? cx1 - s * .04 : cx1, cy1, tx, ty); ctx.stroke();
  }
  // vine bindings wrapped round the bough (points along the curve)
  const at = (t) => { const u = 1 - t; PT[0] = u * u * x0 + 2 * u * t * cx1 + t * t * tx; PT[1] = u * u * y0 + 2 * u * t * cy1 + t * t * ty; };
  ctx.strokeStyle = D.vine; ctx.lineWidth = Math.max(1, s * .03);
  for (let k = 1; k <= (locked ? 5 : 3); k++) { at(k / (locked ? 6 : 4)); ctx.beginPath(); ctx.ellipse(PT[0], PT[1], s * .085, s * .035, -.6 + k * .2, 0, TAU); ctx.stroke(); }
  // the tether: tip to peg (bound: doubled, with knots)
  ctx.strokeStyle = D.vine; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo((tx + px) / 2 + s * .04, (ty + py) / 2 + s * .05, px, py - s * .12); ctx.stroke();
  if (locked) {
    ctx.beginPath(); ctx.moveTo(tx + s * .02, ty + s * .02); ctx.quadraticCurveTo((tx + px) / 2 + s * .08, (ty + py) / 2 + s * .02, px + s * .02, py - s * .08); ctx.stroke();
    ctx.fillStyle = D.knot; for (let k = 1; k <= 2; k++) { const q = k / 3; ctx.beginPath(); ctx.arc(tx + (px - tx) * q + s * .03, ty + (py - s * .1 - ty) * q + s * .03, s * .035, 0, TAU); ctx.fill(); }
    ctx.beginPath(); ctx.arc(px, py - s * .12, s * .045, 0, TAU); ctx.fill(); // the knot at the peg
  }
  // the cupped leaf at the tip: a bowl of leaf, open (or folded shut while bound)
  const lw = s * (locked ? .16 : .3), lh = s * (locked ? .08 : .15);
  ctx.fillStyle = D.leafDark; ctx.beginPath(); ctx.ellipse(tx, ty + lh * .2, lw, lh, -.25, 0, Math.PI); ctx.fill(); // its underside
  ctx.fillStyle = D.leaf; ctx.beginPath(); ctx.ellipse(tx, ty, lw, lh * .55, -.25, 0, TAU); ctx.fill(); // its rim
  ctx.fillStyle = D.leafDark; ctx.beginPath(); ctx.ellipse(tx + s * .01, ty + s * .005, lw * .7, lh * .3, -.25, 0, TAU); ctx.fill(); // the hollow of the cup
  ctx.strokeStyle = D.leafHi; ctx.lineWidth = Math.max(1, s * .015); ctx.beginPath(); ctx.moveTo(tx - lw * .9, ty + lh * .2); ctx.lineTo(tx + lw * .9, ty - lh * .25); ctx.stroke(); // its midrib
  ctx.fillStyle = D.leaf; ctx.beginPath(); ctx.moveTo(tx + lw * .85, ty - lh * .2); ctx.lineTo(tx + lw * 1.25, ty - lh * .55); ctx.lineTo(tx + lw * .95, ty + lh * .05); ctx.closePath(); ctx.fill(); // its tip
  if (locked) { ctx.strokeStyle = D.knot; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(tx - lw, ty - lh); ctx.lineTo(tx + lw, ty + lh); ctx.moveTo(tx - lw, ty + lh); ctx.lineTo(tx + lw, ty - lh); ctx.stroke(); ctx.fillStyle = D.knot; ctx.beginPath(); ctx.arc(tx, ty, s * .04, 0, TAU); ctx.fill(); } // the leaf tied shut
  if (!locked && !still) { const a = .35 + .35 * Math.sin(now / 700); ctx.globalAlpha = a; ctx.fillStyle = D.glint; ctx.beginPath(); ctx.arc(tx - lw * .3, ty - lh * .2, s * .025, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ the flight
// Plays over the page; calls done() once it has gone. opts: { dir, sections, tree, reduce, label?, mid? (run once at the middle) }.
const hash = (k, n) => { let h = (k * 2654435761 + n * 40503) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return (h % 10000) / 10000; };
export function flightTotalMs(reduce) { const F = CROWN_SLING.flight; return reduce ? F.fadeMs : F.riseMs + F.cloudMs + F.fallMs; }
export function drawSlingFlightFrame(ctx, w, h, t, opts) { // t: ms since the start
  const F = CROWN_SLING.flight, S = D.sky;
  if (opts.reduce) { const q = Math.min(1, t / F.fadeMs), a = q < .5 ? q * 2 : (1 - q) * 2; ctx.clearRect(0, 0, w, h); ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; return; }
  const rise = F.riseMs, band = rise + F.cloudMs, total = band + F.fallMs;
  ctx.globalAlpha = 1;
  ctx.fillStyle = opts.skyFill || S.top; ctx.fillRect(0, 0, w, h); if (!opts.skyFill) { ctx.fillStyle = S.low; ctx.fillRect(0, h * .55, w, h * .45); } // the sky: one gradient made when the flight starts
  const label = opts.label || `${opts.dir} · ${opts.sections}`;
  if (t < rise) { // up through the canopy: leaves stream down past her, thinning into cloud
    const q = t / rise; ctx.fillStyle = S.leafA; ctx.globalAlpha = 1 - q * .9; ctx.fillRect(0, h * (.3 + q * .7), w, h);
    for (let i = 0; i < 60; i++) { const x = hash(i, 1) * w, y = ((hash(i, 2) + q * (1.5 + hash(i, 3))) % 1.2) * h * 1.1 - h * .05, r = 6 + hash(i, 4) * 14;
      ctx.globalAlpha = (1 - q) * .9; ctx.fillStyle = i % 2 ? S.leafA : S.leafB; ctx.beginPath(); ctx.ellipse(x, y, r, r * .45, hash(i, 5) * TAU + q * 3, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = q; cloudBand(ctx, w, h, t, 0);
  } else if (t < band) { // the cloud band, scrolling with the heading
    const q = (t - rise) / F.cloudMs; cloudBand(ctx, w, h, t, q);
    ctx.globalAlpha = Math.min(1, q * 4, (1 - q) * 4); ctx.fillStyle = S.text; ctx.font = `bold ${Math.round(Math.min(w, h) * .08)}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(label, w / 2, h * .42);
    ctx.font = `${Math.round(Math.min(w, h) * .035)}px sans-serif`; ctx.fillText(CROWN_SLING.name, w / 2, h * .52); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
  } else { // down through leaves onto the crown (or the ground)
    const q = Math.min(1, (t - band) / F.fallMs); ctx.globalAlpha = 1 - q; cloudBand(ctx, w, h, t, 1);
    ctx.globalAlpha = Math.min(1, q * 1.5); ctx.fillStyle = opts.tree ? S.leafA : S.ground; ctx.beginPath(); ctx.ellipse(w / 2, h * (1.25 - q * .55), w * (.2 + q * .9), h * (.12 + q * .5), 0, 0, TAU); ctx.fill();
    if (opts.tree) for (let i = 0; i < 50; i++) { const x = hash(i, 7) * w, y = h - ((hash(i, 8) + q * (1.2 + hash(i, 9))) % 1.2) * h, r = 6 + hash(i, 10) * 12;
      ctx.globalAlpha = Math.min(1, q * 2) * .85; ctx.fillStyle = i % 2 ? S.leafA : S.leafB; ctx.beginPath(); ctx.ellipse(x, y, r, r * .45, hash(i, 11) * TAU - q * 3, 0, TAU); ctx.fill(); }
    if (q > .8) { ctx.globalAlpha = (q - .8) * 5 * .6; ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); }
  }
  ctx.globalAlpha = 1; return t >= total;
}
function cloudBand(ctx, w, h, t, q) {
  const S = D.sky;
  for (let i = 0; i < 24; i++) { const sp = .25 + hash(i, 12) * .5, x = ((hash(i, 13) - t / 4000 * sp) % 1 + 1) % 1 * (w * 1.4) - w * .2, y = h * (.15 + hash(i, 14) * .7), r = (40 + hash(i, 15) * 90) * Math.max(.6, w / 900);
    ctx.fillStyle = i % 3 ? S.cloud : S.shade; ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * .55, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x - r * .5, y - r * .25, r * .7, r * .45, 0, 0, TAU); ctx.fill(); }
  void q;
}
// The overlay itself: a canvas over the page for the flight's length. Returns a stop function.
export function playSlingFlight(opts, done) {
  if (typeof document === "undefined") { done?.(); return () => {}; }
  const c = document.createElement("canvas"), dpr = Math.min(2, globalThis.devicePixelRatio || 1), w = innerWidth, h = innerHeight;
  c.id = "crownSlingFlight"; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); Object.assign(c.style, { position: "fixed", inset: "0", width: `${w}px`, height: `${h}px`, zIndex: "9999", pointerEvents: "auto" });
  document.body.append(c); const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  { const gr = ctx.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, CROWN_SLING_DRAW.sky.top); gr.addColorStop(1, CROWN_SLING_DRAW.sky.low); opts = { ...opts, skyFill: gr }; }
  let t0 = performance.now(), mid = typeof opts.mid === "function" ? opts.mid : null; const total = flightTotalMs(!!opts.reduce); let raf = 0, over = false;
  const stop = () => { if (over) return; over = true; cancelAnimationFrame(raf); c.remove(); done?.(); };
  const frame = (now) => { const t = Math.max(0, Math.min(total, now - t0)); drawSlingFlightFrame(ctx, w, h, t, opts);
    if (mid && t >= total / 2) { const b = performance.now(), m = mid; mid = null; m(); t0 += performance.now() - b; } // `mid` (the commit) runs at the fade's whitest frame; its time is not counted
    if (now - t0 >= total) stop(); else raf = requestAnimationFrame(frame); };
  raf = requestAnimationFrame(frame); return stop;
}
