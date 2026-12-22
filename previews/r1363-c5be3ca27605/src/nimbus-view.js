// The Nimbus's look (nimbus.ts holds the rules and every number; Tim, 2026-12-18: "you just get to ride around on the nimbus").
// While she rides it the Wayfarer stands on a low, pale storm-grey cloud with soft blue undertones: a darker belly, a ring of rolling
// puffs, a lit silver crown and a faint blue sheen inside, with a short flicker of inner lightning now and then. An original look:
// silver and slate, never a golden-yellow cartoon cloud.
//
// Standard View: the cloud under her feet is drawn with her sprite (renderer.ts, inside her own draw, so it sorts with her and lifts
// with her jump); its shadow, the wisps it sheds and the dodge's puffs are drawn under the actors (drawNimbusGround). Close View:
// the cloud is a lifted model under the hero's feet (NIMBUS_MODELS through sky-hammer.ts liftedView, one actor slot), turned with
// her travel; its shadow, wisps and puffs lie on the captured floor (drawNimbus, the effects pass). Reduced motion and safe mode:
// a still cloud, no wisps, no puffs, no flicker. Quality tiers draw fewer wisps and puffs (nimbus.ts NIMBUS.look.tiers). Pools only:
// nothing is allocated per frame (the point record and the view record are made once).
import { NIMBUS, nimbusRiding } from "./nimbus.js?v=r1363-c5be3ca27605";
import { liftedRecord, liftedView } from "./sky-hammer.js?v=r1363-c5be3ca27605";
import { ellipsoid, part } from "./close-view-mesh.js?v=r1363-c5be3ca27605";

const L = NIMBUS.look, C = L.colors, TAU = Math.PI * 2, PT = { x: 0, y: 0 };
// The cloud-rest's look (tiles): `stones` round a basin of radius `ring`, the resting cloud `rise` over it.
export const REST = Object.freeze({ stones: 7, ring: .36, rise: .3, stone: "#8e939b", stoneLight: "#b9bec6", basin: "#2b3340", mist: "#c9d3e0", glow: Object.freeze([.62, .74, .95]) });
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
// The puffs of the cloud's body, as [x, y, r] in units of `look.width` (x across, y down the screen, r the radius); the crown's
// lit tops; drawn back to front. Fixed tables.
const BODY = Object.freeze([[-.78, .1, .42], [-.42, -.05, .5], [0, -.12, .56], [.42, -.05, .5], [.78, .1, .42], [-.36, .22, .46], [.36, .22, .46], [0, .26, .5]].map(Object.freeze));
const CROWN = Object.freeze([[-.42, -.22, .26], [0, -.3, .3], [.42, -.22, .26]].map(Object.freeze));

// ---------------------------------------------------------------- Standard View
// The cloud, centred under her feet at (cx, cy) in canvas pixels, `s` pixels a tile, `t` seconds. `lean` (-1..1): her travel
// across the screen (the cloud stretches back from it); `flash` 0..1 the dodge's brightening.
export function drawNimbusCloud(ctx, cx, cy, s, t = 0, still = false, lean = 0, flash = 0) {
  const W = L.width * s, H = L.depth * s, drift = still ? 0 : t * L.drift;
  ctx.save();
  ctx.globalAlpha = .95; ctx.fillStyle = C.belly; // the belly: a slate underside
  ctx.beginPath(); ctx.ellipse(cx - lean * W * .12, cy + H * .32, W * 1.02, H * .5, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < BODY.length; i++) { const b = BODY[i], wob = still ? 0 : Math.sin(drift * 2.1 + i * 1.7) * .05, x = cx + (b[0] - lean * .14 * (1 - b[1])) * W, y = cy + (b[1] + wob * .5) * H * 1.6, r = (b[2] + wob) * W;
    ctx.fillStyle = i < 5 ? C.body : C.shade; ctx.beginPath(); ctx.ellipse(x, y, r, r * .7, 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = .55 + .35 * flash; ctx.fillStyle = C.sheen; // the soft blue undertone inside
  ctx.beginPath(); ctx.ellipse(cx, cy + H * .1, W * .62, H * .42, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  for (let i = 0; i < CROWN.length; i++) { const b = CROWN[i], wob = still ? 0 : Math.sin(drift * 1.6 + i * 2.3) * .04, x = cx + (b[0] - lean * .2) * W, y = cy + b[1] * H * 1.6, r = (b[2] + wob) * W;
    ctx.fillStyle = C.lit; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = C.rim; ctx.globalAlpha = .7; ctx.lineWidth = Math.max(1, s * .022); // a silver rim along the crown's top
  ctx.beginPath(); ctx.ellipse(cx - lean * W * .2, cy - H * .38, W * .5, H * .28, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  const F = L.flicker, ph = still ? 1 : (t % F.every) / F.len;
  if (ph < 1 || flash > 0) { const k = Math.max(flash, ph < 1 ? 1 - ph : 0); ctx.globalAlpha = .7 * k; ctx.strokeStyle = C.spark; ctx.lineWidth = Math.max(1, s * .02); // the faint inner lightning
    ctx.beginPath(); ctx.moveTo(cx - W * .34, cy + H * .02); ctx.lineTo(cx - W * .1, cy + H * .2); ctx.lineTo(cx + W * .04, cy - H * .02); ctx.lineTo(cx + W * .3, cy + H * .16); ctx.stroke(); }
  ctx.restore();
}
// Her cloud inside her own draw (renderer.ts): `feet` the canvas y of her feet before the jump lift, `jump` the jump lift (px).
// The caller is already translated by her ground height and the hover. Not drawn while Close View captures (it lifts a model).
export function drawNimbusStd(ctx, game, s, now, feet, jump = 0) {
  if (!nimbusRiding(game)) return false;
  const p = game.player, K = game.nimbus, still = quiet(game), lean = K && K.speed > L.wisp.minSpeed ? Math.max(-1, Math.min(1, K.dx)) : 0;
  drawNimbusCloud(ctx, (p.x + .5) * s, feet - jump + L.thick * .35 * s, s, now / 1000, still, still ? 0 : lean, K ? Math.min(1, K.flash / .18) : 0);
  return true;
}
// The wisps and the dodge's puffs as soft pale ellipses (both views); `up` lifts them (px) to the cloud's height.
function drawWisps(ctx, game, toScreen, s, up) {
  const K = game.nimbus; if (!K) return;
  ctx.fillStyle = C.wisp;
  for (const w of K.wisps) { if (!w.on) continue; PT.x = w.x; PT.y = w.y; const [x, y] = toScreen(PT), k = w.life / w.max, r = w.r * s * (1 + (1 - k) * (L.wisp.grow - 1));
    ctx.globalAlpha = .32 * k; ctx.beginPath(); ctx.ellipse(x, y - up, r * 1.5, r * .75, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = .3 * k; ctx.beginPath(); ctx.ellipse(x, y - up - r * .12, r * .9, r * .42, 0, 0, TAU); ctx.fill(); }
  for (const q of K.puffs) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), k = q.life / q.max, r = q.r * s * (1 + (1 - k) * .9);
    ctx.globalAlpha = .7 * k; ctx.fillStyle = C.lit; ctx.beginPath(); ctx.ellipse(x, y - up, r, r * .7, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = .35 * k; ctx.fillStyle = C.sheen; ctx.beginPath(); ctx.ellipse(x, y - up + r * .25, r * .7, r * .35, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.wisp; }
  ctx.globalAlpha = 1;
}
// Standard View, under the actors (renderer.ts): the cloud's shadow on the ground, its wisps and puffs. `ground` the canvas lift
// (px) of the ground under her; `toScreen` world tiles to the canvas.
export function drawNimbusGround(ctx, game, toScreen, s, now, ground = 0) {
  if (!nimbusRiding(game)) { if (game.nimbus) drawWispsOnly(ctx, game, toScreen, s, ground); return; }
  const p = game.player, hover = (game.nimbus?.drawLift ?? L.hover) * s, jump = (game.nimbus?.drawJump || 0) * s; PT.x = p.x + .5; PT.y = p.y + .82;
  const [x, y] = toScreen(PT), shrink = 1 / (1 + (hover + jump) / s * 1.2);
  ctx.save(); try {
    ctx.globalAlpha = .26; ctx.fillStyle = C.shadow; ctx.beginPath(); ctx.ellipse(x, y - ground + s * .04, L.width * s * 1.1 * shrink, L.depth * s * .55 * shrink, 0, 0, TAU); ctx.fill();
    drawWisps(ctx, game, toScreen, s, ground + hover * .6);
  } finally { ctx.restore(); }
}
function drawWispsOnly(ctx, game, toScreen, s, ground) { ctx.save(); try { drawWisps(ctx, game, toScreen, s, ground + L.hover * s * .6); } finally { ctx.restore(); } }

// ---------------------------------------------------------------- Close View (the effects pass on the captured floor)
// The cloud's model under the hero's feet: idle it turns slowly (the drift), moving it points along her travel and streams
// wisps back (`nimbusCloudRun`), a dodge swells it (`nimbusCloudPuff`), a flicker lights its core (`nimbusCloudFlash`). Its lift
// is her hover and jump in tiles (renderer.ts notes them on game.nimbus as it draws her) less the cloud's top. On the floor: its shadow,
// and the wisps and puffs as soft marks.
export function drawNimbus(ctx, game, toScreen, s, t, floor = null) {
  if (!floor?.captureActor) return; // Standard View: renderer.ts draws it (drawNimbusStd, drawNimbusGround)
  const K = game.nimbus; if (!K) return;
  ctx.save(); try {
    if (K.riding) {
      const p = game.player, still = quiet(game), x = p.x + .5, y = p.y + .75; PT.x = x; PT.y = p.y + .82; const [sx, sy] = toScreen(PT);
      ctx.globalAlpha = .3; ctx.fillStyle = C.shadow; ctx.beginPath(); ctx.ellipse(sx, sy, L.width * s * 1.05, L.depth * s * .6, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      const moving = !still && K.speed > L.wisp.minSpeed, F = L.flicker, flick = !still && (t % F.every) < F.len;
      const kind = K.flash > 0 && !still ? "nimbusCloudPuff" : moving ? "nimbusCloudRun" : flick ? "nimbusCloudFlash" : "nimbusCloud";
      const yaw = moving ? Math.atan2(K.dy, K.dx) : still ? 0 : t * L.drift, lift = Math.max(0, (Number(K.drawLift) || L.hover) + (Number(K.drawJump) || 0) - CLOUD_TOP);
      liftedView(floor, K.rec || (K.rec = liftedRecord({ nimbus: true }, null)), kind, x, y, lift, yaw, 1, 1, t); // one record, made once
    }
    drawWisps(ctx, game, toScreen, s, 0);
  } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- Close View models (+X heading, +Z up, tiles; each within 256 triangles)
const hex = (c) => parseInt(c.slice(1), 16);
const lit = (q) => Object.assign(q, { lit: true });
const E62 = ellipsoid(6, 2), E52 = ellipsoid(5, 2), E42 = ellipsoid(4, 2), E10 = ellipsoid(10, 2), E82 = ellipsoid(8, 2);
export const CLOUD_TOP = .13; // the model's top under her feet (its origin is the belly's middle)
// Four big round puffs (ten-sided, smooth-shaded: no faceted silhouette) on a slate belly, a silver crown and the blue sheen inside.
function cloudModel(kind = "idle") {
  const K = L.close, run = kind === "run", puff = kind === "puff", R = puff ? .34 : .25, out = [part(run ? E62 : E10, run ? -.06 : 0, 0, -.01, puff ? .58 : .5, puff ? .5 : .4, .07, hex(K.belly), 0, 0, 0, 0, true)];
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .5, back = run && Math.cos(a) < 0 ? 1.3 : 1; // the rolling ring (a run pulls the back puffs out)
    out.push(part(E10, Math.cos(a) * R * back, Math.sin(a) * R * .85, .05 + .02 * (i % 2), .25 + .03 * (i % 2), .22, .11, hex(i % 2 ? K.shade : K.body), 0, 0, 0, 0, true)); }
  if (run) for (let i = 0; i < 2; i++) out.push(part(E52, -.56 - i * .2, (i ? -1 : 1) * .07, .04, .12 - .03 * i, .08 - .015 * i, .06, hex(K.wisp), 0, 0, 0, 0, true)); // the wisps it streams behind
  else out.push(part(E82, .02, .02, .1, .24, .2, .08, hex(K.lit), 0, 0, 0, 0, true)); // the silver crown
  out.push(lit(part(E42, .02, 0, .03, puff ? .3 : .22, puff ? .24 : .17, .05, hex(kind === "flash" || puff ? C.spark : C.sheen), 0, 0, 0, 0, true))); // the blue sheen (or the flicker) inside
  return out;
}
// The cloud-rest (nimbus-find.ts; a Close View prop, close-view.ts CLOSE_VIEW_PROPS): seven weathered pale stones round a dark
// shallow basin and, until it is taken, a small cloud lying low in it. `empty`: the basin alone, a faint mist on it.
function restModel(empty = false) {
  const K = L.close, R = REST.ring, out = [part(E10, 0, 0, .005, R * .82, R * .82, .012, hex(REST.basin), 0, 0, 0, 0, true)];
  for (let i = 0; i < REST.stones; i++) { const a = i * TAU / REST.stones + .2, h = .1 + .05 * ((i * 5) % 3); out.push(part(E52, Math.cos(a) * R, Math.sin(a) * R, h * .6, .09, .08, h, hex(i % 2 ? REST.stone : REST.stoneLight), 0, 0, 0, 0, true)); }
  if (empty) out.push(part(E62, 0, 0, .04, R * .5, R * .45, .03, hex(K.wisp), 0, 0, 0, 0, true));
  else for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .6; out.push(part(E62, Math.cos(a) * .12, Math.sin(a) * .1, .28 + .03 * (i % 2), .18, .15, .09, hex(i ? K.body : K.lit), 0, 0, 0, 0, true)); }
  return out;
}
export const NIMBUS_MODELS = Object.freeze({ nimbusCloud: cloudModel(), nimbusCloudFlash: cloudModel("flash"), nimbusCloudRun: cloudModel("run"), nimbusCloudPuff: cloudModel("puff"), nimbusRest: restModel(), nimbusRestEmpty: restModel(true) });
export const NIMBUS_TRIANGLES = Object.freeze(Object.fromEntries(Object.entries(NIMBUS_MODELS).map(([k, parts]) => [k, parts.reduce((a, q) => a + q.mesh.length / 27, 0)])));

// ---------------------------------------------------------------- the cloud-rest (Standard View; renderer.ts)
export function drawNimbusRest(ctx, o, s, now = 0, still = false) {
  const x = (o.x + .5) * s, y = (o.y + .65) * s, R = REST.ring * s, empty = o.state === "opened";
  ctx.save(); try {
    ctx.globalAlpha = .9; ctx.fillStyle = REST.basin; ctx.beginPath(); ctx.ellipse(x, y, R * .9, R * .48, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < REST.stones; i++) { const a = i * TAU / REST.stones + .2, h = (.1 + .05 * ((i * 5) % 3)) * s, sx = x + Math.cos(a) * R, sy = y + Math.sin(a) * R * .52;
      ctx.globalAlpha = 1; ctx.fillStyle = i % 2 ? REST.stone : REST.stoneLight; ctx.beginPath(); ctx.ellipse(sx, sy - h * .5, s * .075, h * .6, 0, 0, TAU); ctx.fill(); }
    if (empty) { ctx.globalAlpha = .35; ctx.fillStyle = REST.mist; ctx.beginPath(); ctx.ellipse(x, y - s * .02, R * .55, R * .2, 0, 0, TAU); ctx.fill(); }
    else { const t = now / 1000, bob = still ? 0 : Math.sin(t * TAU * L.bobHz) * L.bob * s; drawNimbusCloud(ctx, x, y - REST.rise * s + bob, s * .72, t, still, 0, 0); }
  } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- the icon (the Arcanum's Lattice card)
// The cloud on a dusk-blue disc, drawn into a `size`-pixel square.
export function drawNimbusIcon(ctx, size = 40) {
  const s = size, cx = s / 2;
  ctx.save(); ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = "#1d2a3f"; ctx.beginPath(); ctx.arc(cx, cx, s * .48, 0, TAU); ctx.fill();
  ctx.strokeStyle = "#8fa9cc"; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.arc(cx, cx, s * .45, 0, TAU); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cx, s * .43, 0, TAU); ctx.clip(); drawNimbusCloud(ctx, cx + s * .04, s * .6, s * .78, 0, true, 0, 0); ctx.restore(); // inside the disc
  ctx.globalAlpha = .85; ctx.strokeStyle = C.lit; ctx.lineWidth = Math.max(1, s * .035); ctx.lineCap = "round"; // two speed lines: it carries you
  ctx.beginPath(); ctx.moveTo(s * .16, s * .4); ctx.lineTo(s * .3, s * .4); ctx.moveTo(s * .13, s * .5); ctx.lineTo(s * .24, s * .5); ctx.stroke();
  ctx.restore();
}
