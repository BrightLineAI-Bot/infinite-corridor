// The Relic Hunter drawn (relic-hunter.ts): a small original clockwork spider, brass plates over a round body, one lens eye and
// eight thin jointed legs. One draw in the standard view's sorted list; Close View takes the same draw as its card (renderer.ts
// hands every draw to it), so both views show the same spider. Perched it rides on the Wayfarer's shoulder with its legs folded;
// leading it walks beside her on a four-beat gait; when it senses something its eye brightens and a faint ring ticks out, stronger
// as the target nears. Reduced Motion: no gait, no ring, a steady eye. No allocation per frame beyond the draw record itself
// (one reused object).
const TAU = Math.PI * 2;
export const RELIC_SPIDER_ART = Object.freeze({
  body: "#b8893a", plate: "#d9b45f", dark: "#5a4018", leg: "#3d2f1c", joint: "#e7c873", eye: "#7ff6ff", eyeDim: "#2e7f8a", ringRgb: "rgba(127,246,255,", ring0: "rgb(127,246,255)", glint: "#ffffff", shadow: "rgba(4,4,6,.32)",
  size: .22, // the body's half-width in tiles
  perch: Object.freeze({ side: .28, back: .12, up: .62, height: 1.15 }), // on the shoulder: tiles beside and behind her, height above her feet
  ground: Object.freeze({ height: .55 }),
  gait: Object.freeze({ lift: .1, reach: .06 }), // a raised foot, tiles; a stride's reach, tiles
  ring: Object.freeze({ period: 1.1, radius: .9, alpha: .55 }),
});
const DRAW = { x: 0, y: 0, nativeHeight: 1, relicHunter: true, fn: null };
const P = { x: 0, y: 0, up: 0, perched: true, face: 1, phase: 0, moving: 0, glow: 0, strength: 0, hop: 0, beat: 0, sq: 0, faceS: 1, at: -1 };
// Hidden Deeds (hidden-deeds-run.ts): a deed uncovered gives the spider a short beat (S.deedBeat seconds, HIDDEN_DEEDS.beat): two small
// hops on her shoulder and a full glint, its eye turned toward the first step's place. Reduced Motion: the glint only.
const BEAT = Object.freeze({ hops: 2, height: .22, // its length is the runtime's (S.deedBeatLen, from HIDDEN_DEEDS.beat)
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
// What it looks like now, or null when it is not out (no spider, resting in the pack, the Wayfarer down).
export function relicSpiderPresentation(g) {
  const sp = g?.save?.relicHunt?.spider, S = g?.relicHunt, p = g?.player; if (!sp?.owned || !S || !p || !(p.hp > 0)) return null;
  const v = p.lastMoveVector, m = v ? Math.hypot(v.x, v.y) : 0, fx = m > .01 ? v.x / m : 0, fy = m > .01 ? v.y / m : 1, A = RELIC_SPIDER_ART.perch;
  const px = p.x - fy * A.side - fx * A.back, py = p.y + fx * A.side - fy * A.back; // her left shoulder, a little behind
  const perched = S.mode !== "lead", h = Math.max(0, Math.min(1, (Number(S.hop) || 0) / .35));
  P.perched = perched; P.face = S.face || 1; P.phase = Number(S.phase) || 0; P.moving = S.moving ? 1 : 0; P.glow = Number(S.glow) || 0; P.strength = Number(S.strength) || 0; P.hop = h;
  const b = Math.max(0, Math.min(1, (Number(S.deedBeat) || 0) / (Number(S.deedBeatLen) || 1))), still = !!(g.presentation?.reduceMotion || g.presentation?.safeMode); P.beat = b; P.sq = 0;
  const nowMs = Number(g.lastUpdateNow) || 0, dt = P.at >= 0 ? Math.max(0, Math.min(.1, (nowMs - P.at) / 1000)) : 1; P.at = nowMs; // the turn eases on the game's own clock (a pause holds it)
  P.faceS = still || dt >= 1 ? P.face : P.faceS + (P.face - P.faceS) * Math.min(1, dt * BEAT.turn);
  if (perched) { P.x = px; P.y = py; P.up = A.up * (1 - h) + (b > 0 && !still ? beatHop(1 - b) : 0); } // climbing back: from the ground up to the shoulder; a deed's beat: small hops
  else { const k = h; P.x = S.x + (px - S.x) * k; P.y = S.y + (py - S.y) * k; P.up = A.up * k * k + Math.sin(Math.PI * (1 - k)) * .25 * (k > 0 ? 1 : 0); } // hopping down in an arc
  return P;
}
export function relicSpiderDraw(ctx, g, s, now) {
  const pr = relicSpiderPresentation(g); if (!pr) return null;
  DRAW.x = pr.x; DRAW.y = pr.y + (pr.perched ? .02 : 0); DRAW.nativeHeight = pr.perched ? RELIC_SPIDER_ART.perch.height : RELIC_SPIDER_ART.ground.height;
  ARGS.ctx = ctx; ARGS.g = g; ARGS.s = s; ARGS.now = now; DRAW.fn = drawFromArgs; return DRAW; // one bound draw: no closure a frame
}
const ARGS = { ctx: null, g: null, s: 0, now: 0 };
function drawFromArgs() { const a = ARGS, r = drawRelicSpider(a.ctx, a.g, a.s, a.now); a.ctx = null; a.g = null; return r; }
export function drawRelicSpider(ctx, g, s, now) {
  const pr = relicSpiderPresentation(g); if (!pr) return false;
  const A = RELIC_SPIDER_ART, reduce = !!(g.presentation?.reduceMotion || g.presentation?.safeMode), cx = (pr.x + .5) * s, foot = (pr.y + .82) * s, cy = foot - pr.up * s - A.size * .55 * s, r = A.size * s;
  ctx.save();
  if (!pr.perched) { ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(cx, foot, r * 1.25 * (1 - pr.up * .4), r * .38, 0, 0, TAU); ctx.fill(); }
  // the sensing ring: a tick outward, stronger near the target (steady under Reduced Motion)
  const sense = Math.max(pr.glow, pr.strength * .8, pr.beat > 0 ? 1 : 0);
  if (sense > .02) {
    ctx.strokeStyle = A.ring0; // a constant colour, its alpha through globalAlpha (no string a frame)
    if (reduce) { ctx.globalAlpha = A.ring.alpha * sense * .6; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.arc(cx, cy, r * 1.6, 0, TAU); ctx.stroke(); }
    else { const t = ((now / 1000) % A.ring.period) / A.ring.period, e = 1 - (1 - t) * (1 - t); ctx.globalAlpha = A.ring.alpha * sense * (1 - t) * (1 - t * .4); ctx.lineWidth = Math.max(1, s * .035 * (1 - t * .5)); ctx.beginPath(); ctx.arc(cx, cy, r * (1 + e * A.ring.radius * 3), 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  // legs: four a side, a femur up and a tibia down; walking lifts them in a four-beat wave, perched they are folded to grip
  ctx.strokeStyle = A.leg; ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 4; i++) {
    const spread = (i - 1.5) * .42, bx = cx + side * r * .55, by = cy + spread * r * .5, wave = reduce || !pr.moving ? 0 : Math.sin(pr.phase * TAU + i * Math.PI / 2 + (side > 0 ? Math.PI : 0));
    const fold = pr.perched ? .55 : 1, kx = bx + side * r * (.75 * fold), ky = by - r * (.55 + Math.max(0, wave) * A.gait.lift * 4) * fold + spread * r * .2;
    const fx2 = bx + side * r * (1.25 * fold) + side * wave * A.gait.reach * s, fy2 = pr.perched ? by + r * .35 : cy + r * .85 + spread * r * .45 - Math.max(0, wave) * A.gait.lift * s;
    ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(kx, ky); ctx.lineTo(fx2, fy2); ctx.stroke();
    ctx.fillStyle = A.joint; ctx.beginPath(); ctx.arc(kx, ky, Math.max(.8, s * .02), 0, TAU); ctx.fill();
  }
  // body: an abdomen behind, a head toward its facing, brass plates and rivets
  const f = Math.abs(pr.faceS) < .05 ? (pr.face < 0 ? -.05 : .05) : pr.faceS, bob = (reduce || !pr.moving ? 0 : Math.abs(Math.sin(pr.phase * TAU * 2)) * s * .015) - pr.sq * r * .35; // the facing eases through a turn; a beat's crouch presses the body down
  if (pr.sq > 0) { ctx.translate(cx, cy + r * .5); ctx.scale(1 + pr.sq * .6, 1 - pr.sq); ctx.translate(-cx, -(cy + r * .5)); } // squash about its feet
  ctx.fillStyle = A.dark; ctx.beginPath(); ctx.ellipse(cx - f * r * .25, cy - bob + r * .06, r * .78, r * .58, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.body; ctx.beginPath(); ctx.ellipse(cx - f * r * .25, cy - bob, r * .72, r * .52, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.plate; ctx.beginPath(); ctx.ellipse(cx - f * r * .32, cy - bob - r * .14, r * .42, r * .24, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.dark; ctx.lineWidth = Math.max(.8, s * .018); ctx.beginPath(); ctx.moveTo(cx - f * r * .85, cy - bob); ctx.lineTo(cx + f * r * .3, cy - bob); ctx.stroke(); // the plates' seam
  ctx.fillStyle = A.body; ctx.beginPath(); ctx.ellipse(cx + f * r * .52, cy - bob + r * .04, r * .34, r * .3, 0, 0, TAU); ctx.fill(); // the head
  const lit = Math.min(1, .35 + sense); ctx.fillStyle = lit > .5 ? A.eye : A.eyeDim; ctx.globalAlpha = .5 + .5 * lit;
  ctx.beginPath(); ctx.arc(cx + f * r * .66, cy - bob, r * .15, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  if (sense > .3) { ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(cx + f * r * .7, cy - bob - r * .05, r * .05, 0, TAU); ctx.fill(); }
  const gk = pr.beat > 0 ? (pr.beat - (1 - BEAT.glint)) / BEAT.glint : 0; // the deed's glint: a four-point star on the lens that blooms and fades
  if (gk > 0) { const ex = cx + f * r * .66, ey = cy - bob, L = r * (reduce ? .55 : .35 + .5 * Math.sin(Math.PI * gk)), w = Math.max(.8, s * .02);
    ctx.globalAlpha = Math.min(1, gk * 1.6); ctx.strokeStyle = A.glint; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ex - L, ey); ctx.lineTo(ex + L, ey); ctx.moveTo(ex, ey - L); ctx.lineTo(ex, ey + L); ctx.stroke();
    ctx.lineWidth = w * .7; ctx.beginPath(); ctx.moveTo(ex - L * .45, ey - L * .45); ctx.lineTo(ex + L * .45, ey + L * .45); ctx.moveTo(ex - L * .45, ey + L * .45); ctx.lineTo(ex + L * .45, ey - L * .45); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.restore(); return true;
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
