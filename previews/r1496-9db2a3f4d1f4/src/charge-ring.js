// The charge ring and the perfect charge, shared (Tim, 2026-12-16: "with Moon Phase it's a little hard to see the charge level.
// With the other weapons you get a circle, and there's a perfect charge... let's do that for all the weapons that charge and
// everything that has a charge. Give the circle, and probably a perfect charge... good standard gameplay").
//
// THE PATTERN. The weapon arts' ring (weapon-arts.ts WEAPON_ARTS.charge) is the original: a ring at her feet fills as the art is
// held, a gold arc marks the perfect window, the fill turns gold and a ring pulses round it while she is inside the window, and a
// release there reads "<name>: A perfect release!" and strikes `perfect.share` × a normal hit where a late one strikes `late` ×.
// This module restates that window and bonus once (CHARGE_RING.perfect, a leaf: tests/charge-ring.test.ts keeps it equal to
// WEAPON_ARTS.charge) and gives every charge that lacked one the same ring and window:
// - A LADDER (small / medium / full bands; Mage Master, Extinction, Night Hawk, the Architect's Compass, Moon Phase, the Greatbow,
//   the Aether Orrery): the perfect window opens with the full band and lasts `perfect.width` s (× Gathered Breath's quickening
//   `k`, as the bands are, and × its wider window `widen`), never past the band's end (`max`, where it releases itself or
//   overloads). A full release inside it is a perfect release: its damage × PERFECT_BONUS (`perfect.share` / `perfect.late`: what
//   a perfect art release is worth over a late one), its message the arts' own. A full release that summons rather than strikes
//   (Mage Master's mage) takes the bonus its own way (mage-master.ts).
// - Charges that already have a perfect window (the arts' ring, the Iron Fists, the Quandrix slam, the Bender's Gourd's clap, the
//   Nunchaku's Torrent, Orbit Volley) keep theirs exactly; the arts' ring takes this ring's backing for contrast.
//
// THE RING (drawChargeRing): a dark backing under it so it reads over busy effects, the bands (the one she holds thick and bright),
// a tick across the ring at each threshold, the gold perfect arc on top, the fill outside in the band's colour (gold inside the
// window) with a leading bead, a gold ring pulsing while she is inside the window, and a ring flashed out as a band is crossed.
// Reduced motion and safe mode hold every pulse still. The callers keep one spec record each (chargeRingSpec), rewritten in
// place a frame: nothing here allocates.
//
// THE PASS. Standard View draws the rings last (combat-visuals.ts drawRangedEffects sets CHARGE_RING_PASS.deferred while the
// effects draw, then draws every ring), so no effect drawn later covers one; Close View draws the same pass last on its floor.
// Called directly (tests, the lab), each module's own draw still draws its ring.
const f = Object.freeze;
export const CHARGE_RING = f({
  // The weapon arts' window and bonus (WEAPON_ARTS.charge: perfect [1, 1.3] s, so .3 wide; perfectShare 2.6 against late 1.4).
  // `widenCap`: Gathered Breath's widest window (glyphs.ts CHARGE_GLYPH.window.cap).
  perfect: f({ width: .3, share: 2.6, late: 1.4, widenCap: 2 }),
  messages: f({ perfect: "A perfect release!" }), // WEAPON_ARTS.messages.perfect
  look: f({
    radius: .66, // tiles (WEAPON_ARTS.view.ring)
    band: .1, // the band's width, a share of the radius (at least `minBand` px)
    minBand: 3,
    backing: "#07050c", backingAlpha: .62, backingWidth: 3.4, // the dark bed under the whole ring (× the band's width)
    tick: "#fffaf0", tickDark: "#120c18", // the threshold ticks (a light line on a dark one)
    perfect: "#fff2a8", perfectEdge: "#6b4a00", // the window's arc (WEAPON_ARTS.colors.perfect) and its dark edge
    tap: "#5a5560", // the tap's part of the ring, before the first band
    fill: "#ffffff", // the leading bead
    pulse: 20, // rad/s of the in-window pulse (weapon-arts.ts ring)
    stillPulse: .6, // its alpha under reduced motion
  }),
});
// A perfect release's damage multiple on a ladder's full band: the arts' perfect over late (2.6 / 1.4).
export const PERFECT_BONUS = CHARGE_RING.perfect.share / CHARGE_RING.perfect.late;
export const perfectMul = (perfect) => (perfect ? PERFECT_BONUS : 1);
export const perfectMessage = (name) => `${name}: ${CHARGE_RING.messages.perfect}`;

const clampK = (k) => Math.max(.05, Math.min(1, Number(k) || 1));
const clampW = (w) => Math.max(1, Math.min(CHARGE_RING.perfect.widenCap, Number(w) || 1));
const WIN = { lo: 0, hi: 0 };
// The perfect window on a ladder whose full band opens at `full` s and ends at `max` s (both already × Gathered Breath's `k`):
// [full, full + width × k × widen], never past `max`. Written into `out` (one fixed record by default).
export function ladderWindow(full, max, k = 1, widen = 1, out = WIN) {
  const lo = Math.max(0, Number(full) || 0), top = Math.max(lo, Number(max) || 0);
  out.lo = lo; out.hi = Math.min(top, lo + CHARGE_RING.perfect.width * clampK(k) * clampW(widen));
  return out;
}
// Whether a release after `held` s (on the same clock as `full` and `max`) is inside that window.
export function ladderPerfect(held, full, max, k = 1, widen = 1) {
  const W = ladderWindow(full, max, k, widen), h = Number(held);
  return Number.isFinite(h) && W.hi > W.lo && h >= W.lo && h <= W.hi;
}
// Gathered Breath's wider window from a game (game.ts chargeWindow), 1 with none.
export const windowOf = (game) => clampW(typeof game?.chargeWindow === "function" ? game.chargeWindow() : 1);

// While true, the modules' own draws leave their rings to the final pass (combat-visuals.ts drawRangedEffects).
export const CHARGE_RING_PASS = { deferred: false };

// One ring's numbers, a record each caller keeps and rewrites a frame. Times are on one clock (seconds held past the grace):
// `tap` the end of the tap's part (0: none), `small` where the medium band starts, `full` where the full band starts, `max` the
// ring's end. `lo`..`hi` the perfect window (lo >= hi: none). `held` the hold now; `flash` 0..1 a band just crossed.
// Colours: `small`, `medium`, `full` the bands', `track` the bed's.
export function chargeRingSpec(colors = {}) {
  return { tap: 0, small: 0, full: 0, max: 1, lo: 0, hi: 0, held: 0, flash: 0, fullOff: false,
    cSmall: colors.small || "#c9b8e8", cMedium: colors.medium || "#8a6ad8", cFull: colors.full || "#ffd36a", cTrack: colors.track || "#2a2230", cOff: colors.off || "#55505a" };
}
// Fills a spec's bands from a {small, full, max} record and the perfect window for Gathered Breath's `k` and `widen`.
export function ringFromBands(R, b, held, k = 1, widen = 1, perfectOn = true) {
  R.tap = 0; R.small = b.small; R.full = b.full; R.max = b.max; R.held = Math.max(0, Number(held) || 0);
  if (perfectOn) { const W = ladderWindow(b.full, b.max, k, widen); R.lo = W.lo; R.hi = W.hi; } else { R.lo = 0; R.hi = 0; }
  return R;
}
export const ringBand = (R) => (R.held >= R.full ? "full" : R.held >= R.small ? "medium" : R.held >= R.tap ? "small" : "tap");
export const ringInWindow = (R) => R.hi > R.lo && R.held >= R.lo && R.held <= R.hi;

const TOP = -Math.PI / 2, TAU = Math.PI * 2;
const ang = (R, v) => TOP + TAU * Math.max(0, Math.min(1, v / Math.max(1e-6, R.max)));
function seg(ctx, x, y, r, a0, a1) { if (a1 - a0 > 1e-4) { ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke(); } }
function tick(ctx, x, y, r, a, w) { const c = Math.cos(a), s = Math.sin(a); ctx.moveTo(x + c * (r - w * 1.3), y + s * (r - w * 1.3)); ctx.lineTo(x + c * (r + w * 2.2), y + s * (r + w * 2.2)); }
// The dark bed alone (the arts' ring and the others draw their own bands over it). `w`: the band's width in px.
export function drawRingBacking(ctx, x, y, r, w) {
  const L = CHARGE_RING.look; ctx.globalAlpha = L.backingAlpha; ctx.strokeStyle = L.backing; ctx.lineWidth = w * L.backingWidth; ctx.lineCap = "butt";
  ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
}
// Draws spec `R` round (x, y), radius `r` px. `still`: reduced motion or safe mode; `t` seconds (the pulses). Returns the band.
export function drawChargeRing(ctx, x, y, r, R, still, t) {
  if (!(r > 0) || !(R.max > 0)) return "";
  const L = CHARGE_RING.look, w = Math.max(L.minBand, r * L.band), band = ringBand(R), inWin = ringInWindow(R);
  const col = band === "full" ? (R.fullOff ? R.cOff : R.cFull) : band === "medium" ? R.cMedium : band === "small" ? R.cSmall : L.tap;
  drawRingBacking(ctx, x, y, r, w);
  ctx.lineCap = "butt";
  ctx.globalAlpha = .7; ctx.strokeStyle = R.cTrack; ctx.lineWidth = w * 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  if (R.tap > 0) { ctx.globalAlpha = band === "tap" ? .9 : .5; ctx.strokeStyle = L.tap; ctx.lineWidth = w * .7; seg(ctx, x, y, r, ang(R, 0), ang(R, R.tap)); }
  ctx.globalAlpha = band === "small" ? 1 : .55; ctx.strokeStyle = R.cSmall; ctx.lineWidth = band === "small" ? w * 1.4 : w * .8; seg(ctx, x, y, r, ang(R, R.tap), ang(R, R.small));
  ctx.globalAlpha = band === "medium" ? 1 : .55; ctx.strokeStyle = R.cMedium; ctx.lineWidth = band === "medium" ? w * 1.4 : w * .8; seg(ctx, x, y, r, ang(R, R.small), ang(R, R.full));
  ctx.globalAlpha = band === "full" ? 1 : .55; ctx.strokeStyle = R.fullOff ? R.cOff : R.cFull; ctx.lineWidth = band === "full" ? w * 1.4 : w * .8; seg(ctx, x, y, r, ang(R, R.full), ang(R, R.max));
  if (R.hi > R.lo) { // the perfect window: a gold arc on a dark edge, over the bands
    ctx.globalAlpha = 1; ctx.strokeStyle = L.perfectEdge; ctx.lineWidth = w * 1.5; seg(ctx, x, y, r, ang(R, R.lo), ang(R, R.hi));
    ctx.strokeStyle = L.perfect; ctx.lineWidth = w * 1.05; seg(ctx, x, y, r, ang(R, R.lo), ang(R, R.hi)); }
  { ctx.globalAlpha = 1; ctx.beginPath(); if (R.tap > 0) tick(ctx, x, y, r, ang(R, R.tap), w); tick(ctx, x, y, r, ang(R, R.small), w); tick(ctx, x, y, r, ang(R, R.full), w); // the thresholds
    ctx.strokeStyle = L.tickDark; ctx.lineWidth = Math.max(3, w * .7); ctx.stroke(); ctx.strokeStyle = L.tick; ctx.lineWidth = Math.max(1.5, w * .32); ctx.stroke(); }
  const fr = r + w * 1.6, a1 = ang(R, R.held); // the fill, outside the bands
  ctx.lineCap = "round"; ctx.globalAlpha = 1; ctx.strokeStyle = L.tickDark; ctx.lineWidth = Math.max(3, w * 1.1); seg(ctx, x, y, fr, TOP, a1);
  ctx.strokeStyle = inWin ? L.perfect : col; ctx.lineWidth = Math.max(2, w * .7); seg(ctx, x, y, fr, TOP, a1);
  ctx.fillStyle = L.fill; ctx.beginPath(); ctx.arc(x + Math.cos(a1) * fr, y + Math.sin(a1) * fr, Math.max(2, w * .6), 0, TAU); ctx.fill();
  if (inWin) { ctx.globalAlpha = still ? L.stillPulse : .45 + .3 * Math.sin(t * L.pulse); ctx.strokeStyle = L.perfect; ctx.lineWidth = Math.max(2, w * .55); ctx.beginPath(); ctx.arc(x, y, fr + w * 1.4, 0, TAU); ctx.stroke(); } // inside the window: the arts' pulse
  if (R.flash > 0) { const k = Math.min(1, R.flash); ctx.globalAlpha = k; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, w * .9 * k); ctx.beginPath(); ctx.arc(x, y, fr + w * (still ? 2 : 1 + 3 * (1 - k)), 0, TAU); ctx.stroke(); } // a band crossed
  ctx.globalAlpha = 1; ctx.lineCap = "butt";
  return band;
}
