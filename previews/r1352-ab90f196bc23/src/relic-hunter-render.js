// The Relic Hunter drawn (relic-hunter.ts): a small original clockwork spider, brass plates over a round body, one lens eye and
// eight thin jointed legs. One draw in the standard view's sorted list; Close View draws its own small 3D model of it instead
// (relic-spider-view.ts), on the Wayfarer's pack or on the floor beside her, and keeps this draw as its card only where it has no
// model (no WebGL). Every size it is drawn at, in both views, is in RELIC_SPIDER_SIZE (Tim, 2026-12-12: "too big, it crowds the
// screen"). Resting it rides on her pack, on the side away from the pack's lantern (her left), as a little antenna: a brass nub
// with two forelegs raised and a glint at their tip. Leading it is a small walker about her head's size, beside her on a
// four-beat gait. When it senses something its eye (the antenna's tip, resting) brightens and a faint ring ticks out, stronger
// as the target nears. Reduced Motion: no gait, no ring's tick, a steady eye. No allocation per frame beyond the draw record
// itself (one reused object).
import { RELIC_HUNTER } from "./relic-hunter.js?v=r1352-ab90f196bc23";

const TAU = Math.PI * 2;
export const RELIC_SPIDER_ART = Object.freeze({
  body: "#b8893a", plate: "#d9b45f", dark: "#5a4018", leg: "#3d2f1c", stalk: "#6e5124", joint: "#e7c873", eye: "#7ff6ff", eyeDim: "#2e7f8a", ringRgb: "rgba(127,246,255,", ring0: "rgb(127,246,255)", glint: "#ffffff", shadow: "rgba(4,4,6,.32)",
  perch: Object.freeze({ height: 1.15 }), ground: Object.freeze({ height: .4 }), // a card's height when Close View has no model (its fallback), tiles
});
// Its sizes (Tim, 2026-12-12), in tiles unless marked px (a floor in screen pixels, so a cue never thins out of sight).
//   std    the standard view. `head`: her head there (renderer.ts STD_FEMALE.head is .27 high and .33 wide), the measure of the
//          walker: its body's half-width `size` (was .22) makes it, legs and all, about .4 wide and .19 high. `gait`: a raised
//          foot and a stride's reach, as shares of that half-width. Resting (`perch`): its brass nub, the raised forelegs' height
//          over it (the antenna's stalk), their lean outward, the glint at their tip; where on her sprite the nub sits, by her
//          facing (x beside her centre, `height` above her feet; `front`: drawn over her, when her back or her left side is seen).
//          The cues are sized for reading, not to the body: the ring's radius runs `from` to `from + reach` (`steady` under
//          Reduced Motion; resting it is `perchShare` of that, about the antenna's tip), the deed's glint is a star `length` long.
//   close  Close View (relic-spider-view.ts): `head` her head there (the hero stands 1.378 tiles: close-view.ts input.height
//          1.68 × .82; a head about .13 of it), the walker's `height` about that, small next to her in every form (it never
//          takes her scale: the robot and the power suit are no bigger a measure); resting on the pack it is `perch` of that.
export const RELIC_SPIDER_SIZE = Object.freeze({
  std: Object.freeze({
    head: .27, size: .11, lineMin: 1,
    gait: Object.freeze({ lift: .45, reach: .3 }),
    eye: Object.freeze({ r: .2, rMin: 1 }),
    ring: Object.freeze({ from: .12, reach: .42, steady: .3, perchShare: .8, width: .035, widthMin: 1.5, period: 1.1, alpha: .55 }),
    glint: Object.freeze({ length: .13, lengthMin: 4, width: .022 }),
    perch: Object.freeze({ body: .04, stalk: .24, lean: .05, tip: .022, tipMin: 1.5, leg: .016, height: .6,
      facings: Object.freeze({ down: Object.freeze({ x: .2, front: false }), up: Object.freeze({ x: -.13, front: true }), left: Object.freeze({ x: .15, front: true }), right: Object.freeze({ x: -.15, front: false }) }) }),
    hop: Object.freeze({ arc: .15 }), // hopping down to the floor or climbing back: the arc's height over the straight line
    facing: Object.freeze({ fore: .6, away: .25 }), // leading, its facing up or down the screen is foreshortened to `fore`; past `away` of it upward its head is drawn behind the body
  }),
  close: Object.freeze({
    head: .18, height: .17, perch: .5,
    hop: Object.freeze({ arc: .22, beat: .5 }), // hopping down: the arc's height; the deed's hops on the pack: this share of the standard view's
    ring: Object.freeze({ from: .1, reach: .38, steady: .26, width: .022, period: 1.1, alpha: .5 }), // a thin flecked ring of light round it (close-view-gl.ts decal 12; `width` its band, tiles)
    glow: Object.freeze({ eye: .035, beat: .12 }), // the lens's glow when it senses; the deed's bloom
  }),
});
const DRAW = { x: 0, y: 0, nativeHeight: 1, lift: 0, perched: true, relicHunter: true, fn: null };
const P = { x: 0, y: 0, up: 0, perched: true, face: 1, phase: 0, moving: 0, glow: 0, strength: 0, hop: 0, beat: 0, sq: 0, faceS: 1, at: -1, front: false, lean: 1, head: NaN, jump: 0 };
// Hidden Deeds (hidden-deeds-run.ts): a deed uncovered gives the spider a short beat (S.deedBeat seconds, HIDDEN_DEEDS.beat): two small
// hops on her pack and a full glint, its eye turned toward the first step's place. Reduced Motion: the glint only.
const BEAT = Object.freeze({ hops: 2, height: .16, // its length is the runtime's (S.deedBeatLen, from HIDDEN_DEEDS.beat); the hop's height, tiles (was .22: a smaller spider hops lower)
  // Presentation polish (2026-12-12): each hop opens with a crouch (`crouch` of the hop, squashing the body by `squash`) and lands
  // with a squash; the second hop is `second` of the first's height. The eye's glint: a four-point star for the first `glint` of
  // the beat. The turn toward the first step's place eases at `turn` a second (a snap under Reduced Motion).
  crouch: .2, squash: .2, second: .6, glint: .55, turn: 10 });
// The beat's hop at u (0..1 through the beat): { lift (tiles), squash (0..1) } into P.
function beatHop(u) {
  const n = BEAT.hops, i = Math.min(n - 1, Math.floor(u * n)), v = u * n - i, c = BEAT.crouch, H = BEAT.height * (i === 0 ? 1 : BEAT.second);
  if (v < c) { P.sq = BEAT.squash * Math.sin(Math.PI * v / c); return 0; } // the crouch: anticipation
  const a = (v - c) / (1 - c); P.sq = a > .88 ? BEAT.squash * .6 * Math.sin(Math.PI * (a - .88) / .12) : 0; // the landing's squash
  return Math.sin(Math.PI * a) * H;
}
// The deed's glint at the beat's b (1 at its start), 0..1 through the glint's share; 0 outside it. Shared with Close View.
export const relicSpiderGlint = (b) => b > 0 ? Math.max(0, (b - (1 - BEAT.glint)) / BEAT.glint) : 0;
// A cue's hop (relic-hunter-run.ts stationCue; RELIC_HUNTER.station.cue): its lift in tiles now, from the runtime's S.jump
// (seconds left of S.jumpLen), S.jumpN hops, the first S.jumpH high and the next RELIC_HUNTER.station.cue.next of it. Shared with Close View.
export function relicSpiderJump(S) {
  const left = Number(S?.jump) || 0, len = Number(S?.jumpLen) || 0; if (!(left > 0) || !(len > 0)) return 0;
  const n = Math.max(1, Math.floor(Number(S.jumpN) || 1)), u = Math.max(0, Math.min(1, 1 - left / len)), i = Math.min(n - 1, Math.floor(u * n)), v = u * n - i;
  return Math.sin(Math.PI * v) * (Number(S.jumpH) || 0) * (i === 0 ? 1 : RELIC_HUNTER.station.cue.next);
}
// What it looks like now, or null when it is not out (no spider, the Wayfarer down). `x`, `y` and `up` are the standard view's:
// resting, the pack on her sprite (RELIC_SPIDER_SIZE.std.perch.facings) and its height over her feet; leading, the floor where it
// walks. Close View reads the rest (perched, hop, beat, phase, moving, glow, strength, faceS, head, jump) and places it on her
// model's pack. Leading, `head` is its facing (radians, the runtime's S.head: toward its target, or a relic it glances at; NaN
// when the runtime has none) and `jump` a cue's hop (tiles; 0 under Reduced Motion).
export function relicSpiderPresentation(g) {
  const sp = g?.save?.relicHunt?.spider, S = g?.relicHunt, p = g?.player; if (!sp?.owned || !S || !p || !(p.hp > 0)) return null;
  const F = RELIC_SPIDER_SIZE.std.perch, fa = F.facings[p.facing] || F.facings.down;
  const px = p.x + fa.x, py = p.y + (fa.front ? .002 : -.002); // her pack: beside her by the facing, a hair before or behind her in the draw order
  const perched = S.mode !== "lead", h = Math.max(0, Math.min(1, (Number(S.hop) || 0) / .35));
  P.perched = perched; P.face = S.face || 1; P.phase = Number(S.phase) || 0; P.moving = S.moving ? 1 : 0; P.glow = Number(S.glow) || 0; P.strength = Number(S.strength) || 0; P.hop = h; P.front = fa.front; P.lean = fa.x < 0 ? -1 : 1;
  const b = Math.max(0, Math.min(1, (Number(S.deedBeat) || 0) / (Number(S.deedBeatLen) || 1))), still = !!(g.presentation?.reduceMotion || g.presentation?.safeMode); P.beat = b; P.sq = 0;
  const nowMs = Number(g.lastUpdateNow) || 0, dt = P.at >= 0 ? Math.max(0, Math.min(.1, (nowMs - P.at) / 1000)) : 1; P.at = nowMs; // the turn eases on the game's own clock (a pause holds it)
  P.faceS = still || dt >= 1 ? P.face : P.faceS + (P.face - P.faceS) * Math.min(1, dt * BEAT.turn);
  P.head = !perched && Number.isFinite(S.head) ? S.head : NaN; P.jump = !perched && !still ? relicSpiderJump(S) : 0;
  const arc = RELIC_SPIDER_SIZE.std.hop.arc;
  if (perched) { P.x = px; P.y = py; P.up = F.height * (1 - h) + (b > 0 && !still ? beatHop(1 - b) : 0); } // climbing back: from the floor up onto the pack; a deed's beat: small hops
  else { const k = h; P.x = S.x + (px - S.x) * k; P.y = S.y + (py - S.y) * k; P.up = F.height * k * k + Math.sin(Math.PI * (1 - k)) * arc * (k > 0 ? 1 : 0) + P.jump; } // hopping down in an arc; a cue's hop
  return P;
}
export function relicSpiderDraw(ctx, g, s, now) {
  const pr = relicSpiderPresentation(g); if (!pr) return null;
  DRAW.x = pr.x; DRAW.y = pr.y; DRAW.perched = pr.perched; DRAW.lift = 0; DRAW.nativeHeight = pr.perched ? RELIC_SPIDER_ART.perch.height : RELIC_SPIDER_ART.ground.height; // renderer.ts lifts a perched one with her (a jump, a drone's lift)
  ARGS.ctx = ctx; ARGS.g = g; ARGS.s = s; ARGS.now = now; DRAW.fn = drawFromArgs; return DRAW; // one bound draw: no closure a frame
}
const ARGS = { ctx: null, g: null, s: 0, now: 0 };
function drawFromArgs() { const a = ARGS, r = drawRelicSpider(a.ctx, a.g, a.s, a.now); a.ctx = null; a.g = null; return r; }
export function drawRelicSpider(ctx, g, s, now) {
  const pr = relicSpiderPresentation(g); if (!pr) return false;
  const reduce = !!(g.presentation?.reduceMotion || g.presentation?.safeMode), sense = Math.max(pr.glow, pr.strength * .8, pr.beat > 0 ? 1 : 0);
  ctx.save(); if (pr.perched && !(pr.hop > 0)) drawPerched(ctx, pr, s, now, reduce, sense); else drawWalker(ctx, pr, s, now, reduce, sense); ctx.restore(); return true;
}
// The sensing ring: a tick outward from (cx, cy), stronger near the target (steady under Reduced Motion). Its radius and line are
// the table's (in tiles, with a pixel floor), not the body's: the spider is small, its signal is not.
function senseRing(ctx, cx, cy, s, now, reduce, sense, share) {
  if (!(sense > .02)) return; const R = RELIC_SPIDER_SIZE.std.ring, A = RELIC_SPIDER_ART;
  ctx.strokeStyle = A.ring0; // a constant colour, its alpha through globalAlpha (no string a frame)
  if (reduce) { ctx.globalAlpha = R.alpha * sense * .6; ctx.lineWidth = Math.max(R.widthMin, s * R.width); ctx.beginPath(); ctx.arc(cx, cy, R.steady * share * s, 0, TAU); ctx.stroke(); }
  else { const t = ((now / 1000) % R.period) / R.period, e = 1 - (1 - t) * (1 - t); ctx.globalAlpha = R.alpha * sense * (1 - t) * (1 - t * .4); ctx.lineWidth = Math.max(R.widthMin, s * R.width * (1 - t * .5)); ctx.beginPath(); ctx.arc(cx, cy, (R.from + e * R.reach) * share * s, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// The deed's glint: a four-point star at (ex, ey) that blooms and fades (held at its full size under Reduced Motion).
function deedGlint(ctx, ex, ey, s, reduce, beat) {
  const gk = relicSpiderGlint(beat); if (!(gk > 0)) return; const G = RELIC_SPIDER_SIZE.std.glint, full = Math.max(G.lengthMin, G.length * s);
  const L = full * (reduce ? 1 : .45 + .55 * Math.sin(Math.PI * gk)), w = Math.max(1, s * G.width);
  ctx.globalAlpha = Math.min(1, gk * 1.6); ctx.strokeStyle = RELIC_SPIDER_ART.glint; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ex - L, ey); ctx.lineTo(ex + L, ey); ctx.moveTo(ex, ey - L); ctx.lineTo(ex, ey + L); ctx.stroke();
  ctx.lineWidth = w * .7; ctx.beginPath(); ctx.moveTo(ex - L * .45, ey - L * .45); ctx.lineTo(ex + L * .45, ey + L * .45); ctx.moveTo(ex - L * .45, ey + L * .45); ctx.lineTo(ex + L * .45, ey - L * .45); ctx.stroke(); ctx.globalAlpha = 1;
}
// Resting on her pack: from afar a small antenna (a stalk and a glint), close to, a brass nub with its forelegs raised and the rest
// folded to grip. The nub sits at (cx, base); the tip is its eye's glint (lit when it senses). Returns nothing; draws a dozen paths.
function drawPerched(ctx, pr, s, now, reduce, sense) {
  const A = RELIC_SPIDER_ART, Z = RELIC_SPIDER_SIZE.std, F = Z.perch, cx = (pr.x + .5) * s, base = (pr.y + .82 - pr.up) * s, rb = Math.max(1.5, F.body * s), lw = Math.max(Z.lineMin, F.leg * s);
  const tx = cx + pr.lean * F.lean * s, ty = base - rb * .4 - F.stalk * s * (1 - pr.sq * .5), sq = pr.sq;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = A.leg; ctx.lineWidth = lw; ctx.beginPath(); // the folded legs, gripping the pack: three a side
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 3; i++) { const bx = cx + side * rb * .5, by = base + (i - 1) * rb * .25; ctx.moveTo(bx, by); ctx.lineTo(bx + side * rb * .9, by - rb * .35); ctx.lineTo(bx + side * rb * 1.1, by + rb * .55); }
  ctx.stroke();
  ctx.strokeStyle = A.stalk; ctx.beginPath(); ctx.moveTo(cx - rb * .3, base - rb * .3); ctx.lineTo(tx - lw * .5, ty); ctx.moveTo(cx + rb * .3, base - rb * .3); ctx.lineTo(tx + lw * .5, ty); ctx.stroke(); // the forelegs raised: the antenna's stalk
  ctx.fillStyle = A.dark; ctx.beginPath(); ctx.ellipse(cx, base + rb * .08, rb * (1 + sq * .6), rb * .7 * (1 - sq), 0, 0, TAU); ctx.fill(); // the nub: brass over a dark rim
  ctx.fillStyle = A.body; ctx.beginPath(); ctx.ellipse(cx, base, rb * .9 * (1 + sq * .6), rb * .6 * (1 - sq), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.plate; ctx.beginPath(); ctx.ellipse(cx - rb * .2, base - rb * .2, rb * .45, rb * .25, 0, 0, TAU); ctx.fill();
  const lit = Math.min(1, .35 + sense), tr = Math.max(F.tipMin, F.tip * s); // the tip: its lens, a glint of brass at rest, lens-blue when it senses
  ctx.fillStyle = lit > .5 ? A.eye : A.joint; ctx.globalAlpha = .6 + .4 * lit; ctx.beginPath(); ctx.arc(tx, ty, tr, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  if (sense > .3) { ctx.fillStyle = A.glint; ctx.beginPath(); ctx.arc(tx - tr * .3, ty - tr * .3, Math.max(.6, tr * .4), 0, TAU); ctx.fill(); }
  senseRing(ctx, tx, ty, s, now, reduce, sense, Z.ring.perchShare);
  deedGlint(ctx, tx, ty, s, reduce, pr.beat);
}
// Leading (or hopping between the pack and the floor): the small walker, about her head's size.
function drawWalker(ctx, pr, s, now, reduce, sense) {
  const A = RELIC_SPIDER_ART, Z = RELIC_SPIDER_SIZE.std, r = Z.size * s, cx = (pr.x + .5) * s, foot = (pr.y + .82) * s, cy = foot - pr.up * s - r * .55, lw = Math.max(Z.lineMin, r * .16);
  if (pr.up < .3) { ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(cx, foot, r * 1.4 * (1 - pr.up), r * .4, 0, 0, TAU); ctx.fill(); }
  senseRing(ctx, cx, cy, s, now, reduce, sense, 1);
  // legs: four a side, a femur up and a tibia down; walking lifts them in a four-beat wave
  ctx.strokeStyle = A.stalk; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = lw; ctx.beginPath(); // brass-dark legs: the darker leg colour was lost on a dark floor at this size
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 4; i++) {
    const spread = (i - 1.5) * .42, bx = cx + side * r * .55, by = cy + spread * r * .5, wave = reduce || !pr.moving ? 0 : Math.sin(pr.phase * TAU + i * Math.PI / 2 + (side > 0 ? Math.PI : 0)), up = Math.max(0, wave);
    const kx = bx + side * r * .75, ky = by - r * (.55 + up * Z.gait.lift) + spread * r * .2;
    const fx2 = bx + side * r * 1.25 + side * wave * Z.gait.reach * r, fy2 = cy + r * .85 + spread * r * .45 - up * Z.gait.lift * r;
    ctx.moveTo(bx, by); ctx.lineTo(kx, ky); ctx.lineTo(fx2, fy2);
  }
  ctx.stroke();
  // body: an abdomen behind, a head toward its facing, brass plates. Its facing is a full turn (pr.head, toward its target: `fx`
  // across the screen, `fy` up or down it, foreshortened), or the old left/right one (pr.faceS) where it has none or a deed's
  // beat turns it. Facing away (up the screen) its head is drawn behind the body.
  const useH = Number.isFinite(pr.head) && !(pr.beat > 0), fx = useH ? Math.cos(pr.head) : Math.abs(pr.faceS) < .05 ? (pr.face < 0 ? -.05 : .05) : pr.faceS, fy = useH ? Math.sin(pr.head) * Z.facing.fore : 0;
  const bob = (reduce || !pr.moving ? 0 : Math.abs(Math.sin(pr.phase * TAU * 2)) * r * .07) - pr.sq * r * .35; // the facing eases through a turn; a beat's crouch presses the body down
  if (pr.sq > 0) { ctx.translate(cx, cy + r * .5); ctx.scale(1 + pr.sq * .6, 1 - pr.sq); ctx.translate(-cx, -(cy + r * .5)); } // squash about its feet
  const away = fy < -Z.facing.away;
  if (away) walkerHead(ctx, cx, cy - bob, r, fx, fy, sense);
  ctx.fillStyle = A.dark; ctx.beginPath(); ctx.ellipse(cx - fx * r * .25, cy - bob + r * .06 - fy * r * .25, r * .78, r * .58, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.body; ctx.beginPath(); ctx.ellipse(cx - fx * r * .25, cy - bob - fy * r * .25, r * .72, r * .52, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.plate; ctx.beginPath(); ctx.ellipse(cx - fx * r * .32, cy - bob - r * .14 - fy * r * .32, r * .42, r * .24, 0, 0, TAU); ctx.fill();
  if (!away) walkerHead(ctx, cx, cy - bob, r, fx, fy, sense);
  deedGlint(ctx, cx + fx * r * .66, cy - bob + fy * r * .66, s, reduce, pr.beat);
}
// The walker's head and lens eye, toward (fx, fy) from its body's centre (cx, cy).
function walkerHead(ctx, cx, cy, r, fx, fy, sense) {
  const A = RELIC_SPIDER_ART, Z = RELIC_SPIDER_SIZE.std;
  ctx.fillStyle = A.body; ctx.beginPath(); ctx.ellipse(cx + fx * r * .52, cy + r * .04 + fy * r * .52, r * .34, r * .3, 0, 0, TAU); ctx.fill(); // the head
  const lit = Math.min(1, .35 + sense), er = Math.max(Z.eye.rMin, r * Z.eye.r), ex = cx + fx * r * .66, ey = cy + fy * r * .66; ctx.fillStyle = lit > .5 ? A.eye : A.eyeDim; ctx.globalAlpha = .5 + .5 * lit;
  ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  if (sense > .3) { ctx.fillStyle = A.glint; ctx.beginPath(); ctx.arc(ex + fx * er * .2, ey - er * .35, Math.max(.6, er * .35), 0, TAU); ctx.fill(); }
}
// A Region Leads cache (region-leads.ts REGION_CACHE): a small brass-bound chest with the spider's cog on its lid, its lens-blue
// seam faintly lit while it holds something (steady under Reduced Motion); opened, the lid stands back and the seam is dark.
export const REGION_CACHE_ART = Object.freeze({ wood: "#5b3d22", band: "#b8893a", plate: "#d9b45f", dark: "#2a1d10", seam: "rgba(127,246,255,", shadow: "rgba(4,4,6,.3)", pulse: 1.6 });
export function drawRegionCache(ctx, o, s, now, still = false) {
  const A = REGION_CACHE_ART, x = o.x * s, y = o.y * s, cx = x + s * .5, open = o.state === "opened"; ctx.save();
  ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(cx, y + s * .86, s * .36, s * .1, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.wood; ctx.fillRect(x + s * .18, y + s * .44, s * .64, s * .38); // the box
  ctx.fillStyle = A.band; ctx.fillRect(x + s * .18, y + s * .44, s * .64, s * .06); ctx.fillRect(x + s * .3, y + s * .44, s * .06, s * .38); ctx.fillRect(x + s * .64, y + s * .44, s * .06, s * .38);
  if (open) { ctx.fillStyle = A.dark; ctx.fillRect(x + s * .2, y + s * .36, s * .6, s * .1); ctx.fillStyle = A.wood; ctx.fillRect(x + s * .18, y + s * .16, s * .64, s * .2); ctx.fillStyle = A.band; ctx.fillRect(x + s * .18, y + s * .16, s * .64, s * .05); }
  else {
    ctx.fillStyle = A.wood; ctx.fillRect(x + s * .16, y + s * .3, s * .68, s * .16); ctx.fillStyle = A.band; ctx.fillRect(x + s * .16, y + s * .3, s * .68, s * .05);
    const glow = still ? .45 : .3 + .25 * (.5 + .5 * Math.sin((now / 1000) * TAU / A.pulse)); ctx.fillStyle = `${A.seam}${glow.toFixed(3)})`; ctx.fillRect(x + s * .2, y + s * .44, s * .6, s * .025);
    ctx.fillStyle = A.plate; ctx.beginPath(); ctx.arc(cx, y + s * .38, s * .07, 0, TAU); ctx.fill(); ctx.fillStyle = A.dark; ctx.beginPath(); ctx.arc(cx, y + s * .38, s * .025, 0, TAU); ctx.fill(); // the cog's boss
    ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1, s * .02); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * s * .07, y + s * .38 + Math.sin(a) * s * .07); ctx.lineTo(cx + Math.cos(a) * s * .1, y + s * .38 + Math.sin(a) * s * .1); ctx.stroke(); }
  }
  ctx.restore(); return true;
}
