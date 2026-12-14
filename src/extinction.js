// Extinction (Tim, 2026-12-12: the Driver's Whip "is pretty much a necromancer"): the whip's Lattice tool-form passive, held as
// `field:extinction` (lattice-fields.ts TOOL_FORMS). Every number is in EXTINCTION below. game.ts supplies the hooks it already
// has for the whip and its arts (artPower, artBlow, crippleFoe, whipCripple, artAim, artOpen, artVisual, miteFoeOk, chargeQuicken,
// orreryWhere) and calls tickExtinction every frame; weapon-arts.ts hands the whip's charge to this ladder (game.ts
// extinctionLadder / extinctionHoldTick / extinctionRelease) exactly as it hands the Salvage Blade's to Mage Master's;
// combat-visuals.ts calls drawExtinction (both views: Close View projects the floor layer and lifts the wraiths as cards).
//
// With Extinction held and the Driver's Whip in hand (extinctionOn), and nothing else:
// 1. ALWAYS ON. The most Cripple stacks a foe can carry is `capMul` x its class's cap (cripple.ts crippleCap(cls, mul): 10 -> 20
//    on an ordinary foe), through game.ts crippleFoe and tickCripples (every source of Cripple, while the whip is in hand).
// 2. THE CHARGE LADDER. The whip's art charge (weapon-arts.ts: three presses arm it, hold past the grace) runs on these bands, in
//    seconds held past the grace, in place of the ring's perfect window (with Breach held or not):
//    - SMALL, released before `bands.small`: a WRAITH LUNGE. One wraith bursts out of her and dashes `lunge.range` tiles along the
//      aim at `lunge.speed`; the first foe it meets (or, at the dash's end, the foe nearest within `lunge.chop`) takes one heavy
//      chop, `lunge.share` x a normal hit of the whip (game.artPower: Finesse, as the whip), and `lunge.stacks` Cripple stacks of
//      the whip's strength. Walls stop the dash. It then dissolves into smoke.
//    - MEDIUM, from `bands.small` to `bands.full`: WRAITH MODE for `mode.seconds` s: every foe's Cripple ticks `mode.tickRate` x
//      as often (cripple.ts tickCripple's `rate`: the tick interval / rate). It cannot be extended while it lasts; entering it
//      again refreshes it to `mode.seconds`. A dark aura shows on her. It ends early with the whip or the passive set aside, or a death.
//    - FULL, from `bands.full` (held to `bands.max` it releases itself): BREACH THE MULTIVERSE fires as its art does
//      (drivers-whip.ts breachRelease at `full.share` x a normal hit x BREACH.share, the share of a perfect release), and
//      `wraiths.count` wraiths fly out of the burst. Each darts to the nearest foe it has not struck (spread: a foe the other wraith
//      is hunting comes after one nobody hunts), lands one slash (`wraiths.share` x a normal hit, `wraiths.stacks` Cripple stacks),
//      and turns to the next, `wraiths.slashes` slashes in all, then dissipates. With every foe near already struck it returns to
//      the nearest. Nothing crippled near and no foe for the wraiths: the charge is kept (Breach's own rule).
//    Gathered Breath (game.chargeQuicken(`breath.span`) = k <= 1) brings both thresholds to k x and holds the full band open
//    min(`breath.longCap`, 1 / k) x as long, as Mage Master's ladder.
// Without Extinction, or with any other weapon, nothing here runs: the whip's charge is Breach's ring as before.
//
// Bounded: one fixed pool of `pool` wraith records (at most 3 wraiths: a lunge and a full release's pair), each with its struck
// list and its afterimage trail in preallocated arrays; a new wraith with the pool full replaces the oldest. Nothing is allocated
// per frame. Runtime game.extinction; saved for exact resume (savedExtinction): Wraith Mode's time left only (wraiths in flight
// end on a reload). Everything runs on the update's dt (a pause or a background stops it). A new area or a death ends the wraiths.
// Presentation: reduced motion and safe mode hold every sway and flutter still and draw no afterimages or smoke; the low quality
// tier draws no smoke and a single streak in place of afterimages.
import { latticePassives } from "./transit-lattice.js?v=r1291-3a97bf4b09ec";
import { isDriversWhip, BREACH, breachRelease } from "./drivers-whip.js?v=r1291-3a97bf4b09ec";
import { unharmablePerson } from "./townsfolk.js?v=r1291-3a97bf4b09ec";

const f = Object.freeze;
export const EXTINCTION = f({
  key: "extinction", field: "field:extinction", name: "Extinction", weapon: "drivers-whip", weaponName: "Driver's Whip", breach: "field:breach",
  capMul: 2, // the Cripple stack cap's multiple while held with the whip (10 -> 20)
  bands: f({ small: .6, full: 2, max: 2.8 }), // seconds held past the grace (Mage Master's ladder bands)
  breath: f({ span: 2, longCap: 1.6 }), // Gathered Breath (as Mage Master's)
  // The Wraith Lunge (small): `burst` s out of her, then the dash; `reach` the wraith's own reach onto a foe's body (tiles);
  // `chop` the radius it looks for a foe at the dash's end; `chopTime` s the chop's arc (its blow lands at `chopHit` of it);
  // `share` x a normal hit of the whip; `stacks` Cripple stacks; a stagger and a small knock; `fade` s its dissolve.
  lunge: f({ range: 4.5, speed: 14, burst: .14, reach: .45, chop: 1, chopTime: .26, chopHit: .45, share: 1.6, stacks: 3, stun: .35, knock: .25, fade: .5 }),
  // Wraith Mode (medium): `seconds` long, every foe's Cripple ticks `tickRate` x as often.
  mode: f({ seconds: 8, tickRate: 2 }),
  // Breach (full): the release's share of a normal hit (the perfect release's, WEAPON_ARTS.charge.perfectShare), x BREACH.share.
  full: f({ share: 2.6 }),
  // The wraiths out of the burst (full): `count` of them, each `slashes` slashes on different foes; `share` x a normal hit each and
  // `stacks` Cripple stacks; `burst` s flying out of the blast (fanned `spread` radians either side of the aim); `hunt` tiles round
  // her they hunt in; `speed` tiles a second; `reach` onto a foe's body; `slash` s each slash's arc (the blow at `slashHit`);
  // `life` s at most before it dissipates whatever it has done; `fade` s its dissolve.
  wraiths: f({ count: 2, slashes: 3, share: .3, stacks: 2, burst: .2, spread: 1.1, hunt: 6.5, speed: 12, reach: .5, slash: .2, slashHit: .4, life: 4, fade: .45, stun: .1 }),
  pool: 3, // wraith records, made once per Game (a lunge and a full release's pair)
  trail: 6, // afterimage samples a wraith keeps (presentation; a fixed ring buffer)
  trailEvery: .022, // seconds between afterimage samples while it dashes
  view: f({
    ring: .66, // the charge ring's radius (tiles; weapon-arts.ts WEAPON_ARTS.view.ring)
    shroud: "#1b1027", shroudLit: "#3b2358", rag: "#0b0611", rim: "#8a5fc4", hood: "#120a1c", face: "#020103",
    eye: "#ffc98a", eyeCore: "#fff3df", eyeGlow: "#ff9b4a", claw: "#d8c8f2", clawEdge: "#f4ecff", smoke: "#2b1c3a", smokeLit: "#5a3f78",
    slash: "#cdb6ff", slashCore: "#fbf6ff", aura: "#3a1d5c", auraRim: "#9a6ad6", outline: "#050208",
    track: "#22152f", small: "#c7a6ff", medium: "#8a4fe0", full: "#9dff8a", fill: "#f4ecff", modeArc: "#b48cff",
  }),
  messages: f({ lunge: "Extinction: a wraith lunges from you.", mode: "Wraith Mode: the Cripple on your foes quickens.", renew: "Wraith Mode renewed.",
    full: "Extinction: the multiverse breaches, and two wraiths tear loose.", none: "Extinction: nothing crippled near and nothing to hunt; the charge is kept." }),
});
const X = EXTINCTION;

// ---------------------------------------------------------------- who holds it (memoised by the item and the passives: no allocation a frame)
const HELD = { item: undefined, list: undefined, len: -1, whip: false, ext: false };
function held(save) {
  const item = save?.equipment?.primary || null, list = latticePassives(save);
  if (HELD.item !== item || HELD.list !== list || HELD.len !== list.length) { HELD.item = item; HELD.list = list; HELD.len = list.length; HELD.whip = isDriversWhip(item); HELD.ext = list.includes(X.field); }
  return HELD;
}
export const extinctionHeld = (save) => held(save).ext;
// On: Extinction held and the Driver's Whip in hand. The charge ladder and the doubled cap are this.
export const extinctionOn = (save) => { const h = held(save); return h.ext && h.whip; };
// The Cripple stack cap's multiple now (cripple.ts crippleCap's `mul`).
export const extinctionCapMul = (save) => (extinctionOn(save) ? X.capMul : 1);
// The Cripple tick rate now (cripple.ts tickCripple's `rate`): Wraith Mode's while it lasts.
export const extinctionTickRate = (game) => (game?.extinction?.mode > 0 && extinctionOn(game.save) ? X.mode.tickRate : 1);
export const wraithModeLeft = (game) => Math.max(0, Number(game?.extinction?.mode) || 0);

// ---------------------------------------------------------------- the ladder's bands (pure)
const BANDS = { small: 0, full: 0, max: 0 };
export function extinctionBands(k = 1) {
  const q = Math.max(.05, Math.min(1, Number(k) || 1)), B = X.bands;
  BANDS.small = B.small * q; BANDS.full = B.full * q; BANDS.max = BANDS.full + (B.max - B.full) * Math.min(X.breath.longCap, 1 / q);
  return BANDS;
}
export const extinctionBand = (heldFor, k = 1) => { const b = extinctionBands(k), h = Number(heldFor) || 0; return h >= b.full ? "full" : h >= b.small ? "medium" : "small"; };
const breathK = (game) => (typeof game?.chargeQuicken === "function" ? Number(game.chargeQuicken(X.breath.span)) || 1 : 1);

// ---------------------------------------------------------------- runtime state (game.extinction)
// A wraith: `kind` "lunge" or "slash"; `phase` "burst" | "dash" | "strike" | "fade"; `t` s in the phase; (x, y) its centre (tiles,
// as a foe's centre: e.x + .5, e.y + .45); (ox, oy) where it burst from; (dx, dy) its heading; `left` the lunge's dash still to
// run; `n` slashes landed; `hits` the foes it struck (fixed); `foe` its target; `struck` whether this strike's blow has landed.
function makeWraith(i) {
  return { i, on: false, kind: "lunge", phase: "burst", t: 0, age: 0, x: 0, y: 0, ox: 0, oy: 0, dx: 1, dy: 0, sx: 0, sy: 0, left: 0, power: 0, crip: 0, n: 0, seq: 0,
    hits: new Array(X.wraiths.slashes).fill(null), foe: null, struck: false, trail: new Float64Array(X.trail * 2), th: 0, tn: 0, tt: 0, spec: null };
}
export function extinctionState(game) {
  return (game.extinction ||= {
    where: typeof game.orreryWhere === "function" ? game.orreryWhere() : "",
    wraiths: Array.from({ length: X.pool }, (_, i) => makeWraith(i)),
    mode: 0, modeFlash: 0, burst: 0, bx: 0, by: 0, band: "", bandFlash: 0, seq: 0,
    stats: { lunges: 0, chops: 0, modes: 0, fulls: 0, slashes: 0, kept: 0 }, // running counts (tests; never saved)
  });
}
function endWraith(w) { w.on = false; w.foe = null; for (let i = 0; i < w.hits.length; i++) w.hits[i] = null; w.tn = 0; w.th = 0; }
// Ends the wraiths in flight (a new area, a death, a reload). Wraith Mode is hers and stays unless `all`.
export function clearExtinctionWraiths(game, all = false) {
  const K = game?.extinction; if (!K) return;
  for (const w of K.wraiths) endWraith(w); K.burst = 0;
  if (all) { K.mode = 0; K.modeFlash = 0; }
}
export function liveWraiths(game) { let n = 0; for (const w of game?.extinction?.wraiths || []) if (w.on) n++; return n; }

// ---------------------------------------------------------------- helpers (no allocation)
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const cx = (e) => e.x + .5, cy = (e) => e.y + .45;
const foeOk = (game, e) => !!e && !e.dead && !e.untargetable && !e.hidden && Number(e.hp) > 0 && !unharmablePerson(e) && (typeof game.miteFoeOk === "function" ? game.miteFoeOk(e) : true);
const open = (game, x, y) => (typeof game.artOpen === "function" ? game.artOpen(x, y) : true);
const power = (game, now) => Math.max(0, Number(typeof game.artPower === "function" ? game.artPower(now) : 0) || 0);
const crip = (game) => Math.max(0, Number(typeof game.whipCripple === "function" ? game.whipCripple() : 0) || 0);
const AIM = { x: 1, y: 0 };
function aim(game) {
  const a = typeof game.artAim === "function" ? game.artAim(null) : null, p = game.player;
  let x = Number(a?.x), y = Number(a?.y); if (!(Number.isFinite(x) && Number.isFinite(y)) || (!x && !y)) { x = p?.facing === "left" ? -1 : p?.facing === "right" ? 1 : 0; y = p?.facing === "up" ? -1 : p?.facing === "down" ? 1 : 0; if (!x && !y) x = 1; }
  const m = Math.hypot(x, y) || 1; AIM.x = x / m; AIM.y = y / m; return AIM;
}
// A free wraith record, else the oldest gives way.
function slot(K) { let old = null; for (const w of K.wraiths) { if (!w.on) return w; if (!old || w.age > old.age) old = w; } endWraith(old); return old; }
function launch(K, kind, x, y, dx, dy, pw, cr) {
  const w = slot(K); endWraith(w); K.seq = (K.seq + 1) % 1e9;
  w.on = true; w.kind = kind; w.phase = "burst"; w.t = 0; w.age = 0; w.x = x; w.y = y; w.ox = x; w.oy = y; w.sx = x; w.sy = y; w.dx = dx; w.dy = dy; w.power = pw; w.crip = cr; w.n = 0; w.seq = K.seq; w.struck = false; w.tt = 0;
  w.left = kind === "lunge" ? X.lunge.range : 0;
  return w;
}
function blow(game, w, e, amount, stun, knock, now) {
  if (!foeOk(game, e) || !(amount > 0)) return 0;
  const dealt = typeof game.artBlow === "function" ? Number(game.artBlow(e, amount, now, stun, w.x, w.y, knock)) || 0 : 0;
  if (!e.dead && typeof game.crippleFoe === "function") game.crippleFoe(e, w.kind === "lunge" ? X.lunge.stacks : X.wraiths.stacks, w.crip);
  return dealt;
}
function pushTrail(w) { const T = w.trail, n = T.length >> 1; T[w.th * 2] = w.x; T[w.th * 2 + 1] = w.y; w.th = (w.th + 1) % n; if (w.tn < n) w.tn++; }
const hasHit = (w, e) => { for (let i = 0; i < w.hits.length; i++) if (w.hits[i] === e) return true; return false; };
// The foe a slash wraith goes for: the nearest within its hunt round her it has not struck, a foe its fellow hunts after one nobody
// hunts; with every foe near struck, the nearest. Null: nothing near.
function pick(game, K, w) {
  const p = game.player, px = p.x + .5, py = p.y + .45, H = X.wraiths.hunt; let best = null, bs = Infinity;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e) || Math.hypot(cx(e) - px, cy(e) - py) - bodyR(e) > H) continue;
    let s = Math.hypot(cx(e) - w.x, cy(e) - w.y); if (hasHit(w, e)) s += 1e3;
    for (const o of K.wraiths) if (o !== w && o.on && o.kind === "slash" && o.foe === e) { s += 50; break; }
    if (s < bs) { bs = s; best = e; }
  }
  return best;
}

// ---------------------------------------------------------------- the ladder (weapon-arts.ts hands the charge here)
// Each frame of a held charge: true once it is held to the cap (it releases itself).
export function extinctionHoldTick(game, dt, now, heldFor) {
  const K = extinctionState(game), b = extinctionBands(breathK(game)), band = extinctionBand(heldFor, breathK(game)); void dt; void now;
  if (band !== K.band) { if (K.band) K.bandFlash = 1; K.band = band; }
  return (Number(heldFor) || 0) >= b.max;
}
// The release after `heldFor` s past the grace. True: the stored charge is spent; false: kept.
export function extinctionRelease(game, now, heldFor) {
  const K = extinctionState(game), band = extinctionBand(heldFor, breathK(game)), p = game.player, x0 = p.x + .5, y0 = p.y + .45, d = aim(game), dx = d.x, dy = d.y;
  K.band = ""; K.bandFlash = 0;
  if (band === "small") {
    const w = launch(K, "lunge", x0 + dx * .2, y0 + dy * .2, dx, dy, power(game, now) * X.lunge.share, crip(game)); w.sx = x0; w.sy = y0;
    K.stats.lunges++; game.message = X.messages.lunge;
  } else if (band === "medium") {
    game.message = K.mode > 0 ? X.messages.renew : X.messages.mode; K.mode = X.mode.seconds; K.modeFlash = 1; K.stats.modes++;
  } else {
    const blasts = breachRelease(game, now, power(game, now) * X.full.share * BREACH.share);
    let prey = false; for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(cx(e) - x0, cy(e) - y0) - bodyR(e) <= X.wraiths.hunt) { prey = true; break; }
    if (!blasts && !prey) { K.stats.kept++; game.message = X.messages.none; return false; }
    const pw = power(game, now) * X.wraiths.share, cr = crip(game), base = Math.atan2(dy, dx);
    for (let i = 0; i < X.wraiths.count; i++) {
      const a = base + (X.wraiths.count > 1 ? (i / (X.wraiths.count - 1) - .5) * 2 * X.wraiths.spread : 0);
      launch(K, "slash", x0, y0, Math.cos(a), Math.sin(a), pw, cr);
    }
    K.burst = 1; K.bx = x0; K.by = y0; K.stats.fulls++; game.message = X.messages.full;
  }
  if (typeof game.artVisual === "function") game.artVisual(now, d, "breach", BREACH.poseMs);
  return true;
}

// ---------------------------------------------------------------- the frame
function tickLunge(game, K, w, t, now) {
  const L = X.lunge;
  if (w.phase === "burst") { w.t += t; const k = Math.min(1, w.t / L.burst); w.x = w.sx + w.dx * .6 * k; w.y = w.sy + w.dy * .6 * k; if (w.t >= L.burst) { w.phase = "dash"; w.t = 0; } return; }
  if (w.phase === "dash") {
    w.t += t; w.tt += t; let step = Math.min(w.left, L.speed * t); const n = Math.max(1, Math.ceil(step * 4));
    for (let j = 0; j < n && step > 0; j++) { // quarter-tile steps: never through a wall or past a foe
      const s = Math.min(step, .25), nx = w.x + w.dx * s, ny = w.y + w.dy * s; if (!open(game, nx, ny)) { w.left = 0; break; }
      w.x = nx; w.y = ny; w.left -= s; step -= s;
      for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(cx(e) - w.x, cy(e) - w.y) <= L.reach + bodyR(e)) { w.foe = e; break; }
      if (w.foe) break;
    }
    if (w.tt >= X.trailEvery) { w.tt = 0; pushTrail(w); }
    if (w.foe || !(w.left > 1e-6)) {
      if (!w.foe) { let bd = Infinity; for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const q = Math.hypot(cx(e) - w.x, cy(e) - w.y) - bodyR(e); if (q <= L.chop && q < bd) { bd = q; w.foe = e; } } }
      if (w.foe) { const ex = cx(w.foe) - w.x, ey = cy(w.foe) - w.y, m = Math.hypot(ex, ey); if (m > 1e-6) { w.dx = ex / m; w.dy = ey / m; } }
      w.phase = "strike"; w.t = 0; w.struck = false;
    }
    return;
  }
  if (w.phase === "strike") {
    w.t += t; if (!w.struck && w.t >= L.chopTime * L.chopHit) { w.struck = true; if (w.foe && blow(game, w, w.foe, w.power, L.stun, L.knock, now) >= 0) K.stats.chops++; w.foe = null; }
    if (w.t >= L.chopTime) { w.phase = "fade"; w.t = 0; } return;
  }
  w.t += t; if (w.t >= L.fade) endWraith(w);
}
function tickSlash(game, K, w, t, now) {
  const W = X.wraiths;
  if (w.age >= W.life && w.phase !== "fade") { w.phase = "fade"; w.t = 0; w.foe = null; }
  if (w.phase === "burst") { w.t += t; const k = Math.min(1, w.t / W.burst), e = 1 - (1 - k) * (1 - k); w.x = w.ox + w.dx * 1.1 * e; w.y = w.oy + w.dy * 1.1 * e; if (w.t >= W.burst) { w.phase = "dash"; w.t = 0; w.foe = null; } return; }
  if (w.phase === "dash") {
    if (!foeOk(game, w.foe)) w.foe = pick(game, K, w);
    if (!w.foe) { w.phase = "fade"; w.t = 0; return; }
    w.t += t; w.tt += t;
    const ex = cx(w.foe) - w.x, ey = cy(w.foe) - w.y, m = Math.hypot(ex, ey), gap = m - bodyR(w.foe) - W.reach;
    if (m > 1e-6) { w.dx = ex / m; w.dy = ey / m; }
    if (gap > 0) { const s = Math.min(gap, W.speed * t); w.x += w.dx * s; w.y += w.dy * s; } // wraiths pass through walls: they are shades
    if (w.tt >= X.trailEvery) { w.tt = 0; pushTrail(w); }
    if (gap - W.speed * t <= 0) { w.phase = "strike"; w.t = 0; w.struck = false; }
    return;
  }
  if (w.phase === "strike") {
    w.t += t;
    if (!w.struck && w.t >= W.slash * W.slashHit) { w.struck = true; const e = w.foe; if (e && foeOk(game, e)) { blow(game, w, e, w.power, W.stun, 0, now); if (w.n < w.hits.length) w.hits[w.n] = e; w.n++; K.stats.slashes++; } }
    if (w.t >= W.slash) { w.foe = null; w.tn = 0; if (w.n >= W.slashes) { w.phase = "fade"; w.t = 0; } else { w.phase = "dash"; w.t = 0; } }
    return;
  }
  w.t += t; if (w.t >= W.fade) endWraith(w);
}
// Every frame (game.ts update, beside the Cripple clones).
export function tickExtinction(game, dt, now = 0) {
  const K = game.extinction; if (!K) return;
  const t = Math.max(0, Math.min(.25, Number.isFinite(dt) ? dt : 0)), where = typeof game.orreryWhere === "function" ? game.orreryWhere() : "", p = game.player;
  if (K.where !== where) { clearExtinctionWraiths(game); K.where = where; }
  if (!(p?.hp > 0)) { clearExtinctionWraiths(game, true); return; }
  const on = extinctionOn(game.save);
  if (K.mode > 0) K.mode = on ? Math.max(0, K.mode - t) : 0; // set aside (the whip or the passive): Wraith Mode ends
  K.modeFlash = Math.max(0, K.modeFlash - t / .5); K.burst = Math.max(0, K.burst - t / .5); K.bandFlash = Math.max(0, K.bandFlash - t / .35);
  if (!game.weaponArts?.hold?.on) K.band = "";
  for (const w of K.wraiths) { if (!w.on) continue; w.age += t; if (w.kind === "lunge") tickLunge(game, K, w, t, now); else tickSlash(game, K, w, t, now); }
}

// ---------------------------------------------------------------- save (exact resume): Wraith Mode's time left; wraiths in flight end
export const EXTINCTION_RECORD = 1;
export function savedExtinction(game) {
  const K = game?.extinction; if (!K || !(K.mode > 0)) return null;
  return { v: EXTINCTION_RECORD, mode: Math.round(K.mode * 1000) / 1000 };
}
export function restoreExtinction(game, rec) {
  if (!rec || typeof rec !== "object" || rec.v !== EXTINCTION_RECORD) return false;
  const K = extinctionState(game); clearExtinctionWraiths(game, true); K.where = typeof game.orreryWhere === "function" ? game.orreryWhere() : K.where;
  const m = Number(rec.mode); K.mode = Number.isFinite(m) ? Math.max(0, Math.min(X.mode.seconds, m)) : 0;
  return true;
}

// ---------------------------------------------------------------- presentation (both views)
// A wraith at (x, y) pixels (its body's centre; it hovers, its hem trailing toward -(dx, dy)); `u` a tile in pixels. A hooded,
// tattered shade: a peaked hood over a void with two pale ember eyes, a shroud of dark violet rags streaming back from its motion
// and fraying into smoke, two long arms ending in hooked claws; in a strike its leading arm becomes a scythe-claw sweeping down
// through the heading (`swing` 0..1 through the arc). `rise` 0..1 as it bursts out (it grows and gathers), `fade` 0..1 as it
// dissolves (it thins, its rags lift and it comes apart into smoke). `still`: no sway or flutter. No allocation.
export function drawWraithBody(ctx, x, y, u, alpha, t, still, dx = 1, dy = 0, swing = 0, rise = 1, fade = 0, seq = 0, low = false) {
  const V = X.view, m = Math.hypot(dx, dy) || 1, hx = dx / m, hy = dy / m, side = hx < 0 ? -1 : 1, ph = seq * 2.3;
  const sway = still ? 0 : Math.sin(t * 3.1 + ph), bob = still ? 0 : Math.sin(t * 2.2 + ph) * u * .03;
  const k = Math.max(0, Math.min(1, rise)), sc = (.45 + .55 * (1 - (1 - k) * (1 - k))) * (1 - .15 * fade), a = alpha * (.35 + .65 * k) * (1 - fade);
  if (!(a > .01)) return;
  const s = u * sc * 1.1, top = y + bob - fade * u * .2, bx = -hx * s * .42, by = -hy * s * .28; // (bx, by): the trailing way (the hem leans back with its motion; it still hangs)
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.globalAlpha = .28 * a; ctx.fillStyle = V.outline; ctx.beginPath(); ctx.ellipse(x, y + u * .44, s * .26, s * .08, 0, 0, 7); ctx.fill(); // its shadow far below: it hovers
  // the shroud: shoulders to a ragged hem streaming back, five tatters, each fluttering on its own
  ctx.globalAlpha = .82 * a; ctx.fillStyle = V.shroud; ctx.strokeStyle = V.rim; ctx.lineWidth = Math.max(1, s * .025);
  ctx.beginPath(); ctx.moveTo(x - s * .22, top - s * .16);
  ctx.quadraticCurveTo(x - s * .34 + bx * .2, top + s * .12, x - s * .3 + bx * .6, top + s * .42 + by * .6); // the left flank, flaring to the hem
  for (let i = 0; i < 5; i++) { const q = i / 4, fl = still ? 0 : Math.sin(t * 7 + i * 1.7 + ph) * s * .045, len = .16 + .12 * ((i * 7 + seq) % 3) / 2 + (still ? 0 : .03 * sway);
    const tx = x + (q - .5) * s * .6 + bx * (1 + len * 2) + fl, ty = top + s * (.5 + len) + by * (1 + len * 2); // a tatter's point, hanging and blown back
    const vx = x + (q - .5 + .125) * s * .6 + bx * .8, vy = top + s * .44 + by * .8; ctx.lineTo(tx, ty); if (i < 4) ctx.lineTo(vx, vy); } // the notch between two
  ctx.quadraticCurveTo(x + s * .34 + bx * .2, top + s * .12, x + s * .22, top - s * .16); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.globalAlpha = .5 * a; ctx.fillStyle = V.shroudLit; ctx.beginPath(); ctx.moveTo(x - s * .08, top - s * .1); ctx.quadraticCurveTo(x + bx * .3, top + s * .25 + by * .3, x - s * .02 + bx * .9, top + s * .6 + by * .9); ctx.lineTo(x + s * .08, top - s * .1); ctx.closePath(); ctx.fill(); // a fold of light down its front
  // the arms: thin, long, each ending in a hooked claw; in a strike the leading arm sweeps as a scythe
  const ang = Math.atan2(hy, hx), sw = Math.max(0, Math.min(1, swing)), sweep = swing > 0 ? (still ? 0 : -1.6 + 3.2 * (1 - (1 - sw) * (1 - sw))) * side : 0;
  for (let arm = -1; arm <= 1; arm += 2) {
    const lead = arm === side, sx0 = x + arm * s * .19, sy0 = top - s * .06, reach = lead && swing > 0 ? .62 : .38, aa = lead && swing > 0 ? ang + sweep - side * .4 : ang + arm * .9 + (still ? 0 : sway * .15);
    const hx1 = sx0 + Math.cos(aa) * s * reach, hy1 = sy0 + Math.sin(aa) * s * reach * .8 + (lead && swing > 0 ? 0 : s * .12);
    ctx.globalAlpha = .9 * a; ctx.strokeStyle = V.shroud; ctx.lineWidth = Math.max(2, s * .085); ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.quadraticCurveTo((sx0 + hx1) / 2 - arm * s * .05, (sy0 + hy1) / 2 - s * .06, hx1, hy1); ctx.stroke();
    ctx.strokeStyle = V.rim; ctx.lineWidth = Math.max(1, s * .022); ctx.stroke();
    if (lead && swing > 0) { // the scythe-claw: a long pale crescent off the hand
      const ca = aa + side * .5, L = s * .55, tipx = hx1 + Math.cos(ca) * L, tipy = hy1 + Math.sin(ca) * L * .8, nx = -Math.sin(ca) * side, ny = Math.cos(ca) * side;
      ctx.globalAlpha = a; ctx.fillStyle = V.claw; ctx.strokeStyle = V.clawEdge; ctx.lineWidth = Math.max(1, s * .02);
      ctx.beginPath(); ctx.moveTo(hx1, hy1); ctx.quadraticCurveTo((hx1 + tipx) / 2 + nx * s * .22, (hy1 + tipy) / 2 + ny * s * .22, tipx, tipy); ctx.quadraticCurveTo((hx1 + tipx) / 2 + nx * s * .08, (hy1 + tipy) / 2 + ny * s * .08, hx1, hy1); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else { // three hooked fingers
      ctx.globalAlpha = .95 * a; ctx.strokeStyle = V.claw; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath();
      for (let c = -1; c <= 1; c++) { const ca = aa + c * .35, cx2 = hx1 + Math.cos(ca) * s * .13, cy2 = hy1 + Math.sin(ca) * s * .11; ctx.moveTo(hx1, hy1); ctx.quadraticCurveTo(hx1 + Math.cos(ca - arm * .5) * s * .1, hy1 + Math.sin(ca - arm * .5) * s * .09, cx2, cy2 + s * .03); }
      ctx.stroke();
    }
  }
  // the hood: a tall bent peak leaning back with the motion, its rim lit, a void within and two pale ember eyes
  const lean = bx * .18, hy0 = top - s * .3;
  ctx.globalAlpha = .95 * a; ctx.fillStyle = V.hood; ctx.strokeStyle = V.rim; ctx.lineWidth = Math.max(1, s * .03);
  ctx.beginPath(); ctx.moveTo(x - s * .2, hy0 + s * .2); ctx.quadraticCurveTo(x - s * .24, hy0 - s * .08, x - s * .04 + lean, hy0 - s * .2); ctx.quadraticCurveTo(x + lean * 2.2 + side * s * .02, hy0 - s * .36, x + lean * 2.6 - side * s * .06, hy0 - s * .42); // the peak, bent back
  ctx.quadraticCurveTo(x + s * .1 + lean, hy0 - s * .2, x + s * .2, hy0 - s * .02); ctx.quadraticCurveTo(x + s * .24, hy0 + s * .12, x + s * .2, hy0 + s * .2); ctx.closePath(); ctx.fill(); ctx.stroke();
  const fx = x + hx * s * .04, fy = hy0 + s * .04 + hy * s * .02;
  ctx.globalAlpha = a; ctx.fillStyle = V.face; ctx.beginPath(); ctx.ellipse(fx, fy, s * .12, s * .13, 0, 0, 7); ctx.fill(); // the void
  const blink = still ? 1 : (Math.sin(t * .9 + ph) > .97 ? .3 : 1), ex = s * .05, ey = s * .022 * blink;
  if (!low) { ctx.globalAlpha = .35 * a; ctx.fillStyle = V.eyeGlow; ctx.beginPath(); ctx.arc(fx - ex, fy, s * .06, 0, 7); ctx.arc(fx + ex, fy, s * .06, 0, 7); ctx.fill(); } // their glow
  ctx.globalAlpha = a; ctx.fillStyle = V.eye; ctx.beginPath(); ctx.ellipse(fx - ex, fy, s * .032, ey + 1, -.25, 0, 7); ctx.ellipse(fx + ex, fy, s * .032, ey + 1, .25, 0, 7); ctx.fill();
  ctx.fillStyle = V.eyeCore; ctx.beginPath(); ctx.arc(fx - ex, fy, Math.max(.8, s * .012), 0, 7); ctx.arc(fx + ex, fy, Math.max(.8, s * .012), 0, 7); ctx.fill();
  // smoke off the hem (not reduced motion, not the low tier): wisps drifting back and up, more as it dissolves
  if (!still && !low) { const n = 4 + Math.round(fade * 4);
    for (let i = 0; i < n; i++) { const q = ((t * .9 + i * .23 + seq * .11) % 1), r = s * (.07 + .09 * q + .12 * fade), wx = x + bx * (.9 + q * .9) + Math.sin(i * 2.1 + t * 2) * s * .12, wy = top + s * .5 + by * (.9 + q * .9) - q * s * (.35 + fade * .6);
      ctx.globalAlpha = .32 * a * (1 - q) + .25 * fade * alpha * (1 - q); ctx.fillStyle = i % 2 ? V.smoke : V.smokeLit; ctx.beginPath(); ctx.arc(wx, wy, r, 0, 7); ctx.fill(); } }
  ctx.restore();
}
// One afterimage: the hood and a short streaming shroud, a flat translucent violet (cheap; drawn behind the wraith).
function drawGhost(ctx, x, y, u, alpha, hx, hy) {
  const V = X.view; ctx.globalAlpha = alpha; ctx.fillStyle = V.shroudLit;
  ctx.beginPath(); ctx.moveTo(x - u * .18, y - u * .16); ctx.lineTo(x - u * .14 - hx * u * .5, y + u * .32 - hy * u * .3); ctx.lineTo(x + u * .14 - hx * u * .5, y + u * .32 - hy * u * .3); ctx.lineTo(x + u * .18, y - u * .16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - u * .3, u * .17, 0, 7); ctx.fill();
}
// A strike's arc: a pale crescent swept through the heading at the foe, bright at its leading edge (still: the whole arc at once).
function drawSlashArc(ctx, x, y, u, k, hx, hy, still, heavy) {
  const V = X.view, a0 = Math.atan2(hy, hx), R = u * (heavy ? .85 : .6), span = 2.2, from = a0 - span / 2, to = from + span * (still ? 1 : Math.min(1, k / .7)), fade = still ? .9 : 1 - Math.max(0, (k - .55) / .45);
  if (!(fade > .02) || !(to > from)) return;
  const ox = x + hx * u * .25, oy = y + hy * u * .25;
  ctx.globalAlpha = .55 * fade; ctx.strokeStyle = V.slash; ctx.lineWidth = Math.max(3, u * (heavy ? .2 : .13)); ctx.beginPath(); ctx.arc(ox, oy, R, from, to); ctx.stroke();
  ctx.globalAlpha = .95 * fade; ctx.strokeStyle = V.slashCore; ctx.lineWidth = Math.max(1.5, u * (heavy ? .07 : .045)); ctx.beginPath(); ctx.arc(ox, oy, R, Math.max(from, to - .9), to); ctx.stroke();
}
const P = { x: 0, y: 0 }, DASH = [4, 5], NODASH = [];
const LOOK = { t: 0, still: false, low: false };
// Close View: each wraith lifted as a card (made once a slot; sample null: no native model, the card is the body).
function wraithSpec(w) {
  return (w.spec ||= { source: w, x: 0, y: 0, lift: .35, height: 1.6, draw: (g2, unit) => { const q = wraithPose(w); drawWraithBody(g2, w.x * unit, (w.y - .1) * unit, unit, .85, LOOK.t, LOOK.still, w.dx, w.dy, q.swing, q.rise, q.fade, w.seq, LOOK.low); }, sample: () => null });
}
// A wraith's drawn pose from its phase (one scratch record).
const POSE = { swing: 0, rise: 1, fade: 0 };
function wraithPose(w) {
  const L = X.lunge, W = X.wraiths, lunge = w.kind === "lunge";
  POSE.swing = 0; POSE.rise = 1; POSE.fade = 0;
  if (w.phase === "burst") POSE.rise = Math.min(1, w.t / (lunge ? L.burst : W.burst));
  else if (w.phase === "strike") POSE.swing = Math.max(.01, Math.min(1, w.t / (lunge ? L.chopTime : W.slash)));
  else if (w.phase === "fade") POSE.fade = Math.min(1, w.t / (lunge ? L.fade : W.fade));
  return POSE;
}
// The charge ring for the ladder (weapon-arts.ts draws none for the whip under Extinction): three bands round her, SMALL lilac
// (the lunge), MEDIUM violet (Wraith Mode), FULL Breach's green; the band she holds drawn thick and bright, its fill in its colour,
// a marker at each band's start, a ring flashed out as a band is crossed.
function ladderRing(ctx, x, y, R, heldFor, k, still, t, flashK) {
  const V = X.view, b = extinctionBands(k), top = -Math.PI / 2, A = (s) => top + Math.PI * 2 * Math.min(1, s / b.max), band = heldFor >= b.full ? "full" : heldFor >= b.small ? "medium" : "small", col = band === "full" ? V.full : band === "medium" ? V.medium : V.small, w = Math.max(3, R * .1);
  ctx.lineCap = "butt"; ctx.globalAlpha = .55; ctx.strokeStyle = V.track; ctx.lineWidth = w * 1.7; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  ctx.lineWidth = band === "small" ? w * 1.5 : w * .8; ctx.globalAlpha = band === "small" ? 1 : .5; ctx.strokeStyle = V.small; ctx.beginPath(); ctx.arc(x, y, R, top, A(b.small)); ctx.stroke();
  ctx.lineWidth = band === "medium" ? w * 1.5 : w * .8; ctx.globalAlpha = band === "medium" ? 1 : .5; ctx.strokeStyle = V.medium; ctx.beginPath(); ctx.arc(x, y, R, A(b.small), A(b.full)); ctx.stroke();
  ctx.lineWidth = band === "full" ? w * 1.5 : w * .8; ctx.globalAlpha = band === "full" ? 1 : .5; ctx.strokeStyle = V.full; ctx.beginPath(); ctx.arc(x, y, R, A(b.full), top + Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineCap = "round"; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, R * .07); ctx.beginPath(); ctx.arc(x, y, R * 1.16, top, A(heldFor)); ctx.stroke();
  { const q = A(heldFor); ctx.fillStyle = V.fill; ctx.beginPath(); ctx.arc(x + Math.cos(q) * R * 1.16, y + Math.sin(q) * R * 1.16, Math.max(2, R * .07), 0, 7); ctx.fill(); }
  { const q0 = A(b.small), q1 = A(b.full), r0 = Math.max(2, R * .08); ctx.strokeStyle = V.outline; ctx.lineWidth = 1;
    ctx.fillStyle = V.medium; ctx.beginPath(); ctx.arc(x + Math.cos(q0) * R, y + Math.sin(q0) * R, r0, 0, 7); ctx.fill(); ctx.stroke();
    const mx = x + Math.cos(q1) * R, my = y + Math.sin(q1) * R; ctx.fillStyle = V.full; ctx.beginPath(); ctx.moveTo(mx, my - r0 * 1.5); ctx.lineTo(mx + r0 * 1.1, my); ctx.lineTo(mx, my + r0 * 1.5); ctx.lineTo(mx - r0 * 1.1, my); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (band !== "small") { ctx.globalAlpha = still ? .45 : .28 + .22 * Math.sin(t * (band === "full" ? 16 : 10)); ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, R * .05); ctx.beginPath(); ctx.arc(x, y, R * 1.3, 0, 7); ctx.stroke(); }
  if (flashK > 0) { ctx.globalAlpha = flashK; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, R * .09 * flashK); ctx.beginPath(); ctx.arc(x, y, R * (1.2 + (still ? .2 : .5 * (1 - flashK))), 0, 7); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// Wraith Mode on her: a dark ring of shadow at her feet with its time left as a lit arc, a dim veil about her, and slow smoke
// rising round her with an ember mote or two (no smoke under reduced motion or on the low tier). Subtle: it never hides her.
function drawAura(ctx, x, y, s, t, K, still, low) {
  const V = X.view, left = Math.min(1, K.mode / X.mode.seconds), pulse = still ? 1 : .85 + .15 * Math.sin(t * 2.4), feet = y + s * .34;
  ctx.globalAlpha = .22 * pulse; ctx.fillStyle = V.aura; ctx.beginPath(); ctx.ellipse(x, y - s * .05, s * .46, s * .58, 0, 0, 7); ctx.fill(); // the veil
  ctx.globalAlpha = .42; ctx.fillStyle = V.aura; ctx.beginPath(); ctx.ellipse(x, feet, s * .55, s * .2, 0, 0, 7); ctx.fill(); // the shadow pooled at her feet
  ctx.globalAlpha = .55 * pulse; ctx.strokeStyle = V.auraRim; ctx.lineWidth = Math.max(1, s * .025); if (!low) ctx.setLineDash(DASH); ctx.lineDashOffset = still ? 0 : -t * 8; ctx.beginPath(); ctx.ellipse(x, feet, s * .55, s * .2, 0, 0, 7); ctx.stroke(); ctx.setLineDash(NODASH); ctx.lineDashOffset = 0;
  ctx.globalAlpha = .85; ctx.strokeStyle = V.modeArc; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.ellipse(x, feet, s * .62, s * .24, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke(); // its time left
  if (!still && !low) for (let i = 0; i < 5; i++) { const q = (t * .45 + i * .2) % 1, a = i * 1.26 + t * .3, r = s * (.06 + .08 * q), wx = x + Math.cos(a) * s * .42, wy = feet - q * s * 1.1 + Math.sin(a) * s * .1;
    ctx.globalAlpha = .3 * (1 - q) * Math.min(1, q * 4); ctx.fillStyle = i % 2 ? V.smoke : V.smokeLit; ctx.beginPath(); ctx.arc(wx, wy, r, 0, 7); ctx.fill();
    if (i % 2 === 0) { ctx.globalAlpha = .7 * (1 - q); ctx.fillStyle = V.eye; ctx.fillRect(wx - 1, wy - s * .1 - 1, 2, 2); } }
  if (K.modeFlash > 0) { ctx.globalAlpha = .8 * K.modeFlash; ctx.strokeStyle = V.auraRim; ctx.lineWidth = Math.max(2, s * .07 * K.modeFlash); ctx.beginPath(); ctx.ellipse(x, feet, s * (.55 + (still ? .2 : .6 * (1 - K.modeFlash))), s * (.2 + (still ? .08 : .22 * (1 - K.modeFlash))), 0, 0, 7); ctx.stroke(); } // entering it: a ring out
  ctx.globalAlpha = 1;
}
export function drawExtinction(ctx, game, toScreen, s, t, capture = null) {
  const K = game.extinction, on = extinctionOn(game.save); if (!K && !on) return;
  const V = X.view, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low", p = game.player;
  LOOK.t = t; LOOK.still = still; LOOK.low = low;
  ctx.save(); try {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (p && p.hp > 0) { P.x = p.x + .5; P.y = p.y + .45; const [px, py] = toScreen(P);
      if (K?.mode > 0) drawAura(ctx, px, py, s, t, K, still, low);
      const H = game.weaponArts?.hold; if (on && H?.on) ladderRing(ctx, px, py, s * V.ring, H.held, breathK(game), still, t, K?.bandFlash || 0); }
    if (!K) return;
    if (K.burst > 0) { P.x = K.bx; P.y = K.by; const [x, y] = toScreen(P), k = K.burst, R = s * (still ? .9 : .5 + .9 * (1 - k)); // the burst the pair tears out of
      ctx.globalAlpha = .35 * k; ctx.fillStyle = V.aura; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.globalAlpha = .8 * k; ctx.strokeStyle = V.auraRim; ctx.lineWidth = Math.max(2, s * .06 * k); ctx.stroke(); }
    for (const w of K.wraiths) {
      if (!w.on) continue; const q = wraithPose(w); P.x = w.x; P.y = w.y; const [x, y] = toScreen(P), lunge = w.kind === "lunge";
      // the afterimage trail while it dashes (low tier: one streak; reduced motion: none)
      if (w.tn > 0 && (w.phase === "dash" || w.phase === "strike") && !still) {
        const T = w.trail, N = T.length >> 1;
        if (low) { const j = (w.th - w.tn + N) % N; P.x = T[j * 2]; P.y = T[j * 2 + 1]; const [ax, ay] = toScreen(P); ctx.globalAlpha = .3; ctx.strokeStyle = V.shroudLit; ctx.lineWidth = Math.max(2, s * .18); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(x, y); ctx.stroke(); }
        else for (let i = 0; i < w.tn; i++) { const j = (w.th - w.tn + i + N) % N; P.x = T[j * 2]; P.y = T[j * 2 + 1]; const [ax, ay] = toScreen(P); drawGhost(ctx, ax, ay - s * .1, s * (.8 + .2 * i / w.tn), .07 + .2 * (i + 1) / w.tn, w.dx, w.dy); }
      }
      if (lunge && w.phase === "burst") { P.x = w.sx; P.y = w.sy; const [ox, oy] = toScreen(P), k = q.rise; ctx.globalAlpha = .55 * (1 - k); ctx.strokeStyle = V.auraRim; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.ellipse(ox, oy + s * .3, s * (.25 + .4 * k), s * (.1 + .15 * k), 0, 0, 7); ctx.stroke(); } // torn out of her: a ring of shadow at her feet
      // its glow on the floor, then the wraith (Close View: lifted as a card), then its arc
      ctx.globalAlpha = .22 * (1 - q.fade); ctx.fillStyle = V.aura; ctx.beginPath(); ctx.ellipse(x, y + s * .36, s * .34, s * .12, 0, 0, 7); ctx.fill();
      const spec = wraithSpec(w); spec.x = w.x; spec.y = w.y + .37;
      if (!capture?.captureActor?.(spec)) drawWraithBody(ctx, x, y - s * .1, s, .85, t, still, w.dx, w.dy, q.swing, q.rise, q.fade, w.seq, low);
      if (w.phase === "strike") { P.x = w.x; P.y = w.y; drawSlashArc(ctx, x, y - s * .1, s, q.swing, w.dx, w.dy, still, lunge); }
      ctx.globalAlpha = 1;
    }
  } finally { ctx.restore(); }
}
