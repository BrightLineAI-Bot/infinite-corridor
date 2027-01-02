// The Flesh Giant's presentation (corpse-golem.ts holds the rules; code names keep "golem"). Presentation only: the Standard View's canvas
// drawing of him and his effects, his floor layer in both views (bile pools, the feet ring that shows his time, the bond's tether), the
// shared pose (golemPose) that both views read, and in Close View his effects (wisps, bile, blasts) as models in the remains' slot pool
// (remains-cv.ts, its golem allowance). His Close View body is a skinned beast (corpse-golem-beast.ts); the rigid parts planned here
// (planBody) are only its fallback when the GPU's beast program is not ready. Nothing here allocates per frame.
//
// THE FLESH GIANT (original; reworked 2026-12-30 in six visual passes: Tim, "more a sloppy flesh creature of parts and viscera"): a
// hulking, lopsided heap of stitched-together masses about 1.8 times her height. A sallow hunch over his back with two broken bones
// jutting from it; a rose-grey chest, split where a few ribs show; a great belly that sags low and swings with his weight, torn open
// on one side over a glistening organ with a loop of entrails hanging out; mismatched patches of skin (rose-grey, sallow, bruised),
// crude seams, cross-stitches and staples, raw meat in the joins, wet highlights and dark crevices for volume. A small lumpy head sunk
// between the shoulder masses, jaw hanging and dripping bile, ember eyes deep in their sockets. One palette (CORPSE_GOLEM.look) in
// both views. FOUR ARMS: a heavy lower (work) pair from the flanks and an upper (personal) pair from the shoulders, `view.upper` of the
// lower's length and girth; swollen meat, stitched elbows, lumpy fists with the knuckle bones burst through.
// MOTION (golemPose, both views): a slow, heavy gait that squashes him on each footfall and swings his belly; blows with anticipation,
// a hard drive and a settling follow-through; the heavy raised overhead and crashing down with a shudder; the bile rear-back, the gut
// heaving, then the lurch and spew; the hands raking a corpse in as he eats it; grooming with the upper hands.
// WRAITH FORM: a cape of layered, drifting grave smoke with an ember-lit tattered hem, smoke boiling off his shoulders with orange and
// white glowing in it, smoke trailing his limbs, eyes burning white-hot; a great axe and a cleaver of dark wraith steel in his lower hands, their edges
// ember-orange as they swing; each swing throws a wisp of dark smoke with orange and white sparks inside it.
// THE POLISH PASS (2027-01, Tim: "a coherent, readable, grotesque but beautiful creature"): one top-heavy silhouette in both views (a
// yoke of shoulders and a hump higher than his small sunk head, the upper pair of arms held forward and cocked while the lower pair hangs,
// short bowed legs, a butcher's leather apron under the gut); blows by his own side (G.side +1 his right, as the rules lay the fist),
// drawn back and eased before the drive (GOLEM_POSE), the torso twisting into them; a breathing idle; Close View's bile a gout of
// stretched drops that splash, the forming's flesh and bone tumbling in through the air (GOLEM_CV_FX); his fall a slump into the floor
// in both views while the fall flash lasts (golemFalling).
// The forming: the heaps' flesh and bones fly in and he rises out of them. The detonation: a red burst flinging bones and lumps of
// him. His fall: he slumps into his heaps.
import { CORPSE_GOLEM as G0 } from './corpse-golem.js?v=r1575-9a6e37b212ca';
import { registerRemainsForm, remainsCvGolemSlot } from './remains-cv.js?v=r1575-9a6e37b212ca';

const L = G0.look, TAU = Math.PI * 2, UP = G0.view.upper;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
const low = (game) => game?.presentation?.effectiveQuality === 'low';
const P = { x: .5, y: .5 };
const hyp = (x, y) => Math.sqrt(x * x + y * y); // small: inlined (no boxed result)
const at = (toScreen, x, y) => { P.x = x; P.y = y; return toScreen(P); };

// ---------------------------------------------------------------- the pose (both views read it; written into one record, no allocation)
// For each of the four arms (0 upper-left, 1 lower-left, 2 upper-right, 3 lower-right: his own left and right, so the beat's side, the
// axe in his left lower hand and the cleaver in his right agree in both views): the shoulder's swing `a` (0 hanging, + forward, π
// overhead) and the elbow's bend `b`; the body's lean, bob and the legs' stride; whether a blade is held and swinging; the torso's
// `twist` into a blow (+ toward his right); `breath` (-1..1, the idle's slow heave).
const POSE = { lean: .5, bob: .5, stride: .5, rear: .5, a: new Float64Array(4), b: new Float64Array(4), swing: .5, swingArm: -1, groom: .5, groomKind: 0, rise: .5, wraith: .5, near: 1,
  squash: .5, jig: .5, feed: .5, jaw: .5, reach: .5, tilt: .5, twist: .5, breath: .5 }; // fractions: double fields in place
// The pose's timing (data): a blow's anticipation share and how far it draws back, the drive's overshoot and its settle; the breath's period.
export const GOLEM_POSE = Object.freeze({ antic: .3, back: .6, drive: .27, over: 1.22, settle: .22, breath: 3.4, twist: 1, upperA: .55, upperB: 1.05, lowerA: .28, lowerB: .4 });
// A blow's arc through its pose time `p` (0..1): anticipation (drawn back, eased in), a hard drive past the mark (eased out), then the
// follow-through settling back to the mark.
const drive = (p) => { const A = GOLEM_POSE; if (p < A.antic) { const u = p / A.antic; return -A.back * u * u * (3 - 2 * u); } if (p < A.antic + A.drive) { const u = (p - A.antic) / A.drive; return -A.back + (A.over + A.back) * (1 - Math.pow(1 - u, 3)); } const u = (p - A.antic - A.drive) / (1 - A.antic - A.drive); return A.over - A.settle * Math.sin(u * Math.PI / 2); };
// His fall's progress (0..1) while its flash lasts (corpse-golem.ts fall: the 'fall' flash where he stood), else 0: both views keep his
// body that long, slumping and sinking into the floor as it fades.
export function golemFalling(G) { const F = G?.fx; if (!F) return 0; for (let i = 0; i < F.length; i++) { const q = F[i]; if (q.kind === 'fall' && q.life > 0) return clamp(1 - q.life / (q.max || 1)); } return 0; }
export function golemPose(G, t, still) {
  const Q = POSE, step = still ? 0 : G.walk * 2.1; Q.stride = Math.sin(step); Q.bob = G.moving ? Math.abs(Math.sin(step)) : 0; Q.lean = .18; Q.rear = 0; Q.twist = 0;
  Q.breath = still || G.moving ? 0 : Math.sin(t * Math.PI * 2 / GOLEM_POSE.breath + G.seq);
  Q.rise = G.forming > 0 ? clamp(1 - G.forming / G0.form.seconds) : 1; Q.wraith = G.wraith > 0 ? clamp(G.wraith / 1.2) : 0; Q.groom = 0; Q.groomKind = 0; Q.swing = 0; Q.swingArm = -1; Q.tilt = 0;
  // weight: each footfall squashes him and sets the belly swinging; a blow jolts it too; standing, he breathes
  const fall = G.moving ? Math.pow(1 - Math.abs(Math.sin(step)), 3) : 0; Q.squash = still ? 0 : fall * .07 - Q.breath * .012; Q.jig = still ? 0 : (G.moving ? Math.sin(step * 2 - .9) * .7 : Math.sin(t * 2.1 + G.seq) * .15);
  Q.feed = 0; for (let i = 0; i < G.streams.length; i++) Q.feed = Math.max(Q.feed, G.streams[i].life / G0.feed.gulp); Q.jaw = .15 + .25 * Q.feed + .05 * Q.breath; Q.reach = Q.feed;
  const sway = still ? 0 : Math.sin(t * 1.3 + G.seq) * .08;
  for (let i = 0; i < 4; i++) { const up = i % 2 === 0; Q.a[i] = (up ? GOLEM_POSE.upperA : GOLEM_POSE.lowerA) + (G.moving ? (i < 2 ? 1 : -1) * Q.stride * (up ? .15 : .3) : sway + Q.breath * .03) + Q.feed * (up ? 1 : .9); Q.b[i] = (up ? GOLEM_POSE.upperB : GOLEM_POSE.lowerB) + Q.feed * (up ? .3 : .6); } // the upper (personal) pair held forward, cocked; the lower (work) pair hanging; feeding: the hands rake the corpse in
  // a blow: the side whose beat it is (G.side +1 his right, as the rules lay the fist); outside Wraith form the upper fist, then the lower;
  // in it the lower arm's blade (the axe in his left lower hand, arm 1: an overhead chop; the cleaver in his right, arm 3: a hack across
  // his body), then the upper fist. The torso twists into it.
  if (G.punchT > 0) { const p = clamp(1 - G.punchT / (G.punchMax || .3)), d = drive(p), sd = G.side >= 0 ? 1 : -1, lowerArm = G.wraith > 0 ? G.punchArm === 0 : G.punchArm === 1, i = (sd > 0 ? 2 : 0) + (lowerArm ? 1 : 0);
    if (G.wraith > 0 && lowerArm) { if (i === 1) { Q.a[i] = d < 0 ? 2.5 - d * .9 : 2.9 - 2.2 * d; Q.b[i] = .35 - .25 * clamp(d); } else { Q.a[i] = 1.1 + .5 * d; Q.b[i] = 1.6 - 1.4 * clamp(d); } Q.swing = clamp(d); Q.swingArm = i; Q.lean += .12 * clamp(d); } // the axe raised high and brought down; the cleaver swept across
    else { Q.a[i] = .4 + 1.15 * d; Q.b[i] = d < 0 ? 1.1 - .9 * d : 1.1 * (1 - clamp(d)); } // the fist drawn back, the elbow cocked, then driven straight out
    Q.twist = sd * GOLEM_POSE.twist * (d < 0 ? d * .7 : d * .9 - (d > 1 ? (d - 1) * .5 : 0)) * (i === 3 && G.wraith > 0 ? -1 : 1); // wound away, then thrown into it (the cleaver's hack crosses his body the other way)
    Q.lean += .12 * d; if (!still) Q.jig += .5 * Math.sin(p * Math.PI * 3); }
  if (G.slamT > 0) { const S = G0.slam, u = G.slamT > S.recover ? 1 - (G.slamT - S.recover) / S.windup : 0, down = G.slamT <= S.recover ? 1 - G.slamT / S.recover : 0; // up through the wind-up, crashing down, then the shudder
    for (let i = 0; i < 4; i++) { if (G.wraith > 0 && i % 2) continue; Q.a[i] = G.slamT > S.recover ? 2.8 * Math.sin(u * Math.PI / 2) * (i % 2 ? .9 : 1) : 2.8 - 1.9 * Math.min(1, down * 3); Q.b[i] = G.slamT > S.recover ? .35 : .1; }
    Q.lean = G.slamT > S.recover ? -.15 * u : .5; Q.squash = G.slamT > S.recover ? -.04 * u : .12 * Math.max(0, 1 - down * 2.5); if (!still && down > 0) Q.jig = Math.sin(down * 14) * (1 - down) * 1.4; }
  if (G.bileT > 0) { const B = G0.bile, w = G.bileT > B.spray ? 1 - (G.bileT - B.spray) / B.windup : 1, spew = G.bileT <= B.spray; Q.rear = spew ? 0 : w; Q.lean = spew ? .6 : -.4 * w; Q.jaw = spew ? 1 : .3 + .3 * w; Q.squash = spew ? .05 : -.05 * w; // rears back, the gut heaving, then lurches forward and spews
    for (let i = 0; i < 4; i++) { Q.a[i] = spew ? .9 + (i % 2 ? .2 : 0) : -.5 * w; Q.b[i] = .8; } if (!still) Q.jig = spew ? Math.sin(t * 20) * .5 : Math.sin(t * 9) * .3 * w; }
  if (G.grabT > 0) { const k = clamp(1 - G.grabT / G0.wraith.grab.hold), i = G.side >= 0 ? 2 : 0; Q.a[i] = 1.4 + 1.2 * k; Q.b[i] = .6; Q.a[(i + 2) % 4] = 1.4 + 1.2 * k; Q.b[(i + 2) % 4] = .6; }
  // grooming (idle): plain animal habit, heavy and unselfconscious, with the upper (personal) arms
  if (G.groomT > 0 && !(G.punchT > 0)) { const u = 1 - G.groomT / G0.groom.seconds, k = Math.sin(Math.PI * Math.min(1, u * 1.15)), w = still ? 0 : Math.sin(t * 9); Q.groom = k; Q.groomKind = G.groomKind;
    const n = (G.dx || 1) < -.05 ? 0 : 2; // the upper arm on the near side (in Standard View's three-quarter view, the one in front)
    if (G.groomKind === 1) { Q.a[n] = 1.9 * k; Q.b[n] = (2.2 + .35 * w) * k; Q.tilt = .9 * k * (.6 + .4 * w); Q.lean -= .1 * k; } // the back of a forearm dragged across his face, the head pushed into it
    else if (G.groomKind === 2) { const f = 2 - n; Q.a[f] = .9 * k; Q.b[f] = (1.7 + .35 * Math.sin(t * 24)) * k; Q.tilt = -.3 * k; } // a hard scratch at the gut, the head tipped away
    else { Q.a[n] = (1.25 + (u > .65 ? .9 * (u - .65) / .35 : .12 * w)) * k; Q.b[n] = 1.85 * k; Q.tilt = .5 * k; Q.jaw = .35; } } // picking at a seam on his chest, head down to it, then a scrap flicked off
  return Q;
}

// ---------------------------------------------------------------- Standard View
function limb(ctx, x0, y0, x1, y1, w, col, edge) { ctx.strokeStyle = edge; ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
// One arm from a shoulder at (x, y) px: swing `a`, bend `b` (radians), `len` px a segment, `w` px thick, `dir` ±1 facing; the fist (and a blade).
// A lumpy mass: a closed blob of `n` points round (x, y) with radii rx, ry, each point pushed out or in by a fixed seeded wobble (`lump`)
// and a little by `jig` (the flesh's swing), its bottom sagging by `sag`. Traced only (the caller fills or strokes). No allocation.
function mass(ctx, x, y, rx, ry, seed, lump = .14, sag = 0, jig = 0, n = 11) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = (i % n) / n * TAU, w = 1 + lump * Math.sin(a * 3 + seed) * Math.cos(a * 2 - seed * 1.7) + jig * .05 * Math.sin(a * 2 + 1), down = Math.max(0, Math.sin(a)), px = x + Math.cos(a) * rx * w * (1 - .12 * sag * down), py = y + Math.sin(a) * ry * w + sag * ry * down * down;
    if (i === 0) ctx.moveTo(px, py); else ctx.quadraticCurveTo(x + Math.cos(a - TAU / n / 2) * rx * w * 1.04, y + Math.sin(a - TAU / n / 2) * ry * w * 1.04 + sag * ry * Math.max(0, Math.sin(a - TAU / n / 2)) ** 2, px, py); }
  ctx.closePath();
}
// Fills a mass with its skin, a darker underside (volume), a wet highlight on top and a crevice line round it.
function fleshMass(ctx, x, y, rx, ry, seed, skin, lump, sag, jig, lo) {
  ctx.fillStyle = L.crevice; mass(ctx, x, y + ry * .04, rx * 1.06, ry * 1.06, seed, lump, sag, jig); ctx.fill(); // the dark crease round it
  ctx.fillStyle = skin; mass(ctx, x, y, rx, ry, seed, lump, sag, jig); ctx.fill(); void lo; // (every tier: the shading is what gives it volume)
  ctx.save(); ctx.clip(); ctx.globalAlpha = .35; ctx.fillStyle = L.meatDark; ctx.beginPath(); ctx.ellipse(x + rx * .1, y + ry * (.75 + sag * .5), rx * 1.1, ry * .6, 0, 0, TAU); ctx.fill(); // its shadowed underside
  ctx.globalAlpha = .5; ctx.fillStyle = L.skinLit; ctx.beginPath(); ctx.ellipse(x - rx * .25, y - ry * .45, rx * .45, ry * .28, -.3, 0, TAU); ctx.fill(); ctx.restore(); // the light on its top
  ctx.globalAlpha = .55; ctx.strokeStyle = L.wet; ctx.lineWidth = Math.max(1, rx * .06); ctx.beginPath(); ctx.arc(x - rx * .3, y - ry * .35, rx * .32, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke(); ctx.globalAlpha = 1; // a wet glint
}
// A crude stitched seam from (x0, y0) to (x1, y1): the cut, cross-stitches and a staple or two.
function seam(ctx, x0, y0, x1, y1, u, n = 5) {
  ctx.strokeStyle = L.meat; ctx.lineWidth = Math.max(1.2, u * .03); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  const dx = x1 - x0, dy = y1 - y0, l = hyp(dx, dy) || 1, nx = -dy / l, ny = dx / l; ctx.strokeStyle = L.stitch; ctx.lineWidth = Math.max(1, u * .018);
  for (let i = 1; i < n; i++) { const v = i / n, x = x0 + dx * v, y = y0 + dy * v, w = u * .035; ctx.beginPath(); ctx.moveTo(x - nx * w - dx / l * w * .4, y - ny * w - dy / l * w * .4); ctx.lineTo(x + nx * w + dx / l * w * .4, y + ny * w + dy / l * w * .4); ctx.stroke(); }
  ctx.fillStyle = L.staple; const sx = x0 + dx * .5, sy = y0 + dy * .5; ctx.fillRect(sx - u * .025, sy - u * .012, u * .05, u * .024); // a staple
}
// One arm from a shoulder at (x, y) px on screen side `sd` (-1 left, +1 right): swing `a` (0 hanging a little out, + toward his facing
// `dir`, π overhead), elbow bend `b`; `len` px a segment, `w` px thick. Mismatched meat: a swollen upper arm, a stitched elbow, a
// forearm of another skin, a fist of knuckle bones knotted in raw meat (and in Wraith form a blade: `blade` 1 the axe, 2 the cleaver, hot as it swings).
function arm(ctx, x, y, sd, a, b, len, w, dir, blade, hot, wraith, still, t, i) {
  const out = .35 * sd, a1 = out + a * dir * (sd === dir ? 1 : .85), ex = x + Math.sin(a1) * len, ey = y + Math.cos(a1) * len, a2 = a1 + b * dir * .9, fx = ex + Math.sin(a2) * len * .95, fy = ey + Math.cos(a2) * len * .95;
  const skinU = i % 2 ? L.skinB : L.skinA, skinF = i === 0 || i === 3 ? L.skinC : L.skinA;
  limb(ctx, x, y, ex, ey, w * .95, skinU, L.crevice); limb(ctx, ex, ey, fx, fy, w * 1.18, skinF, L.crevice); // a butcher's arm: the forearm the heavier
  ctx.fillStyle = L.crevice; ctx.beginPath(); ctx.ellipse(ex + (fx - ex) * .35, ey + (fy - ey) * .35, w * .82, w * .7, a2, 0, TAU); ctx.fill(); ctx.fillStyle = skinF; ctx.beginPath(); ctx.ellipse(ex + (fx - ex) * .35, ey + (fy - ey) * .35, w * .74, w * .62, a2, 0, TAU); ctx.fill(); // the forearm's great slab of muscle
  ctx.globalAlpha = .45; ctx.strokeStyle = L.wet; ctx.lineWidth = Math.max(1, w * .12); ctx.beginPath(); ctx.moveTo(x + (ex - x) * .25 - w * .3, y + (ey - y) * .25); ctx.lineTo(x + (ex - x) * .6 - w * .3, y + (ey - y) * .6); ctx.stroke(); ctx.globalAlpha = 1; // a wet sheen
  ctx.fillStyle = L.meatDark; ctx.beginPath(); ctx.arc(ex, ey, w * .42, 0, TAU); ctx.fill(); ctx.strokeStyle = L.staple; ctx.lineWidth = Math.max(1, w * .1); ctx.beginPath(); ctx.moveTo(ex - w * .4, ey - w * .05); ctx.lineTo(ex + w * .4, ey + w * .08); ctx.stroke(); // the stitched elbow, a staple across the join
  ctx.strokeStyle = L.leather; ctx.lineWidth = Math.max(1.5, w * .34); ctx.beginPath(); { const bx = ex + (fx - ex) * .78, by = ey + (fy - ey) * .78, nx = -(fy - ey), ny = fx - ex, nl = hyp(nx, ny) || 1; ctx.moveTo(bx - nx / nl * w * .62, by - ny / nl * w * .62); ctx.lineTo(bx + nx / nl * w * .62, by + ny / nl * w * .62); } ctx.stroke(); // a leather binding at the wrist
  ctx.fillStyle = L.crevice; mass(ctx, fx, fy, w * 1.0, w * .9, i + 2, .15); ctx.fill(); ctx.fillStyle = skinF; mass(ctx, fx, fy, w * .86, w * .76, i + 2, .15); ctx.fill(); ctx.fillStyle = L.meat; ctx.beginPath(); ctx.arc(fx + Math.sin(a2) * w * .26, fy + Math.cos(a2) * w * .26, w * .34, 0, TAU); ctx.fill(); // a big meaty hand, raw at the knuckles
  ctx.fillStyle = L.boneShade; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(fx + Math.sin(a2) * w * .5 + Math.cos(a2) * k * w * .32, fy + Math.cos(a2) * w * .5 - Math.sin(a2) * k * w * .32, w * .17, 0, TAU); ctx.fill(); } // knuckle bones through it
  if (blade) { const ux = Math.sin(a2), uy = Math.cos(a2), px = -uy * dir, py = ux * dir, hx = fx + ux * w * (blade === 1 ? 3.2 : .4), hy = fy + uy * w * (blade === 1 ? 3.2 : .4); // the haft (or grip) out of the fist along the forearm's line
    ctx.lineCap = 'round'; ctx.strokeStyle = '#0c0b10'; ctx.lineWidth = w * .42 + 2; ctx.beginPath(); ctx.moveTo(fx - ux * w * .5, fy - uy * w * .5); ctx.lineTo(hx, hy); ctx.stroke(); ctx.strokeStyle = L.steel; ctx.lineWidth = w * .42; ctx.stroke();
    ctx.beginPath(); // the head: a great bearded axe blade at the haft's end, or the cleaver's broad slab out of the fist
    if (blade === 1) { const bx = hx - ux * w * .3, by = hy - uy * w * .3; ctx.moveTo(bx - ux * w * .9, by - uy * w * .9); ctx.quadraticCurveTo(bx + px * w * 2.4 - ux * w * 1.4, by + py * w * 2.4 - uy * w * 1.4, bx + px * w * 2.2 + ux * w * .6, by + py * w * 2.2 + uy * w * .6); ctx.lineTo(bx + ux * w * .5, by + uy * w * .5); }
    else { const bx = hx, by = hy; ctx.moveTo(bx, by); ctx.lineTo(bx + ux * w * 2.6, by + uy * w * 2.6); ctx.lineTo(bx + ux * w * 2.6 + px * w * 1.5, by + uy * w * 2.6 + py * w * 1.5); ctx.lineTo(bx + px * w * 1.2, by + py * w * 1.2); }
    ctx.closePath(); ctx.fillStyle = '#0c0b10'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0c0b10'; ctx.stroke(); ctx.save(); ctx.clip(); ctx.fillStyle = L.steel; ctx.fill(); ctx.restore();
    ctx.globalAlpha = .55 + .45 * hot; ctx.strokeStyle = L.steelEdge; ctx.lineWidth = Math.max(1.5, w * (.18 + .16 * hot)); ctx.beginPath(); // the ember-orange edge, hot as it swings
    if (blade === 1) { const bx = hx - ux * w * .3, by = hy - uy * w * .3; ctx.moveTo(bx - ux * w * .7 + px * w * 1.6, by - uy * w * .7 + py * w * 1.6); ctx.quadraticCurveTo(bx + px * w * 2.4 - ux * w * .4, by + py * w * 2.4 - uy * w * .4, bx + px * w * 2.1 + ux * w * .5, by + py * w * 2.1 + uy * w * .5); }
    else { ctx.moveTo(hx + px * w * 1.2, hy + py * w * 1.2); ctx.lineTo(hx + ux * w * 2.6 + px * w * 1.5, hy + uy * w * 2.6 + py * w * 1.5); }
    ctx.stroke(); ctx.globalAlpha = 1; }
  if (wraith && !still) for (let k = 0; k < 3; k++) { const q = (t * 1.2 + k / 3 + sd * .3 + i * .17) % 1; ctx.globalAlpha = .5 * (1 - q); ctx.fillStyle = k ? L.smoke : L.smokeLit; ctx.beginPath(); ctx.arc(fx - dir * q * w * 2.2 + Math.sin(q * 6 + k) * w * .4, fy - q * w * 3, w * (.4 + .55 * q), 0, TAU); ctx.fill(); } // smoke trailing the limb
  ctx.globalAlpha = 1;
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
      for (let i3 = 0, i3n = G.gathers.length; i3 < i3n; i3++) { const q = G.gathers[i3]; if (!q.on) continue; const [sx, sy] = at(toScreen, q.x, q.y); for (let i = 0; i < 4; i++) { const v = clamp(u * 1.5 - i * .1), x = sx + (gx - sx) * v, y = sy + (gy - s * .8 - sy) * v - Math.sin(v * Math.PI) * s * .9; ctx.globalAlpha = 1; if (i % 2) { ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.moveTo(x - s * .08, y); ctx.lineTo(x + s * .08, y - s * .05); ctx.stroke(); } else { ctx.fillStyle = L.crevice; mass(ctx, x, y, s * .11, s * .09, i3 + i, .3); ctx.fill(); ctx.fillStyle = i3 % 3 ? L.skinA : L.meat; mass(ctx, x, y, s * .09, s * .07, i3 + i, .3); ctx.fill(); } } } } // the heaps' flesh and bones fly in
    // the wisps (grave smoke with orange and white in it)
    for (let i4 = 0, i4n = G.wisps.length; i4 < i4n; i4++) { const w = G.wisps[i4]; if (!w.on) continue; n++; const [x, y0] = at(toScreen, w.x, w.y), y = y0 - s * .7, k = 1 - w.dist / G0.wraith.wisp.range, a = Math.atan2(w.dy, w.dx);
      if (capture) continue; // Close View: models
      for (let i = 3; i >= 0; i--) { ctx.globalAlpha = (.25 + .15 * (3 - i)) * k; ctx.fillStyle = i ? L.smoke : L.smokeLit; ctx.beginPath(); ctx.arc(x - Math.cos(a) * s * .18 * i, y - Math.sin(a) * s * .1 * i, s * (.2 - i * .03), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = k; ctx.fillStyle = L.wraithEdge; ctx.beginPath(); ctx.arc(x + s * .04, y - s * .03, s * .06, 0, TAU); ctx.fill(); ctx.fillStyle = L.wraithWhite; ctx.beginPath(); ctx.arc(x - s * .05, y + s * .02, s * .035, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (let i = 0; i < G.fx.length; i++) { const q = G.fx[i]; if (q.life > 0) { n++; drawFx(ctx, G, q, toScreen, s, t, still, !!capture); } }
    if (!capture) { const dis = G.on ? 0 : golemFalling(G); if (G.on || dis > 0) { drawBody(ctx, game, G, toScreen, s, t, still, lo, dis); n++; } } // (falling: his body slumps into the floor as it fades)
  } finally { ctx.restore(); }
  return n;
}
function drawFx(ctx, G, q, toScreen, s, t, still, cv) {
  const u = 1 - q.life / q.max, [x, y] = at(toScreen, q.x, q.y), k = 1 - u;
  if (q.kind === 'blast') { ctx.globalAlpha = .7 * k; ctx.fillStyle = L.meat; ctx.beginPath(); ctx.arc(x, y - s * .4, q.r * s * (.45 + .6 * u), 0, TAU); ctx.fill(); ctx.globalAlpha = .9 * k; ctx.fillStyle = '#ffe6a0'; ctx.beginPath(); ctx.arc(x, y - s * .4, q.r * s * (.3 + .5 * u), 0, TAU); ctx.fill(); ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(3, s * .14 * k); ctx.beginPath(); ctx.ellipse(x, y, q.r * s * (.4 + .7 * u), q.r * s * (.4 + .7 * u) * .45, 0, 0, TAU); ctx.stroke();
    if (!cv) { ctx.fillStyle = L.bone; for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + q.w, d = q.r * s * (.2 + 1.1 * u), h = Math.sin(clamp(u * 1.3) * Math.PI) * s * (1 + (i % 3) * .3); ctx.save(); ctx.translate(x + Math.cos(a) * d, y + Math.sin(a) * d * .5 - h); ctx.rotate(a + t * 8); if (i % 2) ctx.fillRect(-s * .12, -s * .03, s * .24, s * .06); else { ctx.fillStyle = i % 4 ? L.skinA : L.meat; mass(ctx, 0, 0, s * .12, s * .09, i, .3); ctx.fill(); ctx.fillStyle = L.bone; } ctx.restore(); } // bones and lumps of meat flung out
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
// His trunk's outline (Standard View): one barrel of a body, a hunch rising behind the head, thick shoulders, flanks, and a heavy gut
// hanging low as part of it (`sag` its drop, `jig` its swing). Points in his units off (cx, shY); x is toward his facing (× dir).
const TRUNK = [[-.22, -.4], [-.62, -.2], [-.92, .02], [-.74, .36], [-.42, .62], [-.34, .9], [.08, 1.0], [.44, .88], [.5, .62], [.72, .36], [.9, .0], [.5, -.14], [.18, -.2]]; // (the polish pass: a yoke of shoulders and a hump higher than his head, a narrower waist, the gut forward)
function trunkPath(ctx, cx, shY, u, dir, sag, jig) {
  const n = TRUNK.length, px = (i) => cx + TRUNK[i % n][0] * dir * u + (TRUNK[i % n][1] > .6 ? jig * u * .03 : 0), py = (i) => shY + TRUNK[i % n][1] * u + (TRUNK[i % n][1] > .6 ? sag * u + Math.abs(jig) * u * .02 : 0);
  ctx.beginPath(); ctx.moveTo((px(0) + px(1)) / 2, (py(0) + py(1)) / 2);
  for (let i = 1; i <= n; i++) ctx.quadraticCurveTo(px(i), py(i), (px(i) + px(i + 1)) / 2, (py(i) + py(i + 1)) / 2);
  ctx.closePath();
}
// An ellipse filled at `a` alpha (the trunk's shading, inside its clip).
function shade(ctx, x, y, rx, ry, col, a, rot = 0) { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill(); }
// His body (Standard View): a three-quarter front view so all four arms read at a glance. One coherent brute, built like a heavyweight
// slaughterhouse labourer: a barrel trunk with a deep chest, thick shoulders and a heavy gut hanging low, a hunch rising behind the head;
// massive forearms and meaty hands. Stitched flesh in the detail: a sallow hide sewn over the hunch, a bruised patch on the gut, a crude
// seam down the breastbone and across the gut, ribs through a split, the gut torn open on one side over an organ, entrails hanging out,
// one broken bone jutting from the hunch; the head sunk between the shoulders, jaw hanging and dripping bile, ember eyes deep in their
// sockets under a heavy brow. Upper (personal) arms from the shoulders, lower (work) arms from the flanks.
function drawBody(ctx, game, G, toScreen, s, t, still, lo, dis = 0) {
  const Q = golemPose(G, t, still), [x, y0] = at(toScreen, G.x, G.y), dir = (G.dx || 1) < -.05 ? -1 : 1, rise = Q.rise, wr = Q.wraith;
  const u = s * G0.view.height * .62 * (.45 + .55 * rise), sq = Q.squash, y = y0 + s * .3, jig = Q.jig; // u: his model unit (his height about 1.7 of them)
  ctx.globalAlpha = .5 * (1 - dis); ctx.fillStyle = '#0c0806'; ctx.beginPath(); ctx.ellipse(x, y, u * .78 * (1 + sq), u * .24, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; // his shadow
  // rising out of the floor as he forms, slumping and sinking back into it as he falls (clipped at his feet)
  const sink = (1 - rise) * u * .9 + dis * u * 1.3;
  if (sink > 0) { ctx.save(); ctx.beginPath(); ctx.rect(x - u * 3, y - u * 4, u * 6, u * 4 + u * .04); ctx.clip(); ctx.translate(0, sink); if (dis > 0) { ctx.globalAlpha = 1 - dis * dis; ctx.translate(x, y - sink); ctx.rotate(dir * dis * .35); ctx.translate(-x, -(y - sink)); } }
  ctx.save(); ctx.translate(x, y); ctx.scale(1 + sq, 1 - sq); ctx.translate(-x, -y); // the squash of a footfall or a blow
  const lean = Q.lean * dir, shY = y - u * 1.24 + Q.rear * u * .1 - Q.breath * u * .012, cx = x + lean * u * .14 + dir * u * .08, sag = .06 + .04 * Q.bob + Q.breath * .01; // (hunched forward: the frame sits ahead of his feet; breathing)
  if (wr > 0) drawShroud(ctx, cx, shY, y, u, t, still, lo, wr, true); // Wraith form: the smoke cape behind him
  // the legs: short thick columns under the gut, a heavy stride
  const hipY = y - u * .36;
  for (let si = 0; si < 2; si++) { const sd = si ? 1 : -1, st = Q.stride * sd * u * .1, kx = x + sd * u * .3 + st * .4, ky = hipY + u * .2 - Math.max(0, Q.stride * sd) * u * .05, fx2 = x + sd * u * .34 + st, fy2 = y - u * .03, th = u * .44;
    limb(ctx, x + sd * u * .2, hipY - u * .1, kx, ky, th, L.skinB, L.crevice); limb(ctx, kx, ky, fx2, fy2, th * .88, L.skinA, L.crevice);
    ctx.strokeStyle = L.leather; ctx.lineWidth = Math.max(2, u * .07); ctx.beginPath(); ctx.moveTo(kx + (fx2 - kx) * .45 - th * .42, ky + (fy2 - ky) * .45); ctx.lineTo(kx + (fx2 - kx) * .45 + th * .42, ky + (fy2 - ky) * .45 + u * .02); ctx.stroke(); // a binding at the shin
    ctx.fillStyle = L.crevice; ctx.beginPath(); ctx.ellipse(fx2 + dir * u * .05, fy2, u * .25, u * .08, 0, 0, TAU); ctx.fill(); ctx.fillStyle = L.skinC; ctx.beginPath(); ctx.ellipse(fx2 + dir * u * .07, fy2 - u * .015, u * .2, u * .055, 0, 0, TAU); ctx.fill(); } // broad flat feet
  // the butcher's leather apron hanging under the gut, swinging a little with his stride
  { const ax = cx + dir * u * .06, ay = shY + u * .82, sw = Q.stride * u * .05; ctx.fillStyle = L.crevice; ctx.beginPath(); ctx.moveTo(ax - u * .34, ay); ctx.lineTo(ax + u * .34, ay); ctx.lineTo(ax + u * .3 + sw, y - u * .1); ctx.lineTo(ax - u * .3 + sw, y - u * .08); ctx.closePath(); ctx.fill();
    ctx.fillStyle = L.leather; ctx.beginPath(); ctx.moveTo(ax - u * .3, ay); ctx.lineTo(ax + u * .3, ay); ctx.lineTo(ax + u * .26 + sw, y - u * .13); ctx.lineTo(ax - u * .26 + sw, y - u * .11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = L.blood; ctx.globalAlpha = .8; ctx.beginPath(); ctx.ellipse(ax + dir * u * .08 + sw * .5, y - u * .3, u * .09, u * .14, .3, 0, TAU); ctx.fill(); ctx.globalAlpha = .5; ctx.fillStyle = L.leatherLit; ctx.fillRect(ax - u * .24 + sw * .3, ay + u * .04, u * .06, (y - ay) * .6); ctx.globalAlpha = 1; } // a bloodstain and a scuffed edge
  // the far arms (behind the trunk)
  const upW = u * .23 * UP, upL = u * .42 * UP, loW = u * .26, loL = u * .44;
  { const i = sideOf(0, dir) < 0 ? 1 : 3, sd = sideOf(i, dir); arm(ctx, cx + sd * u * .6, shY + u * .42, sd, Q.a[i], Q.b[i], loL, loW, dir, wr > 0 ? (i === 1 ? 1 : 2) : 0, Q.swingArm === i ? Q.swing : 0, wr > 0, still, t, i); }
  { const i = sideOf(0, dir) < 0 ? 0 : 2, sd = sideOf(i, dir); arm(ctx, cx + sd * u * .76, shY + u * .02, sd, Q.a[i], Q.b[i], upL, upW, dir, false, 0, wr > 0, still, t, i); }
  // the broken bone jutting from the hunch (behind the outline, so it rises out of him)
  { const bx = cx - dir * u * .22, by = shY - u * .08, tx = bx - dir * u * .2, ty = by - u * .2; ctx.lineCap = 'round'; ctx.strokeStyle = L.crevice; ctx.lineWidth = Math.max(3, u * .09); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke(); ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(2, u * .055); ctx.stroke(); }
  // the hump of sallow hide rising behind his head, and the far shoulder's mass (behind the trunk's outline)
  fleshMass(ctx, cx - dir * u * .22, shY - u * .2, u * .5, u * .3, G.seq + 11, L.skinB, .1, 0, 0, lo);
  fleshMass(ctx, cx - dir * u * .7, shY + u * .02, u * .22, u * .2, G.seq + 13, L.skinA, .12, 0, 0, lo);
  // the trunk: one barrel of flesh, outlined dark, shaded for volume, the stitched detail inside it
  ctx.fillStyle = L.crevice; trunkPath(ctx, cx, shY - u * .02, u * 1.05, dir, sag, jig); ctx.fill(); // its dark edge
  trunkPath(ctx, cx, shY, u, dir, sag, jig); ctx.fillStyle = L.skinA; ctx.fill();
  { ctx.save(); trunkPath(ctx, cx, shY, u, dir, sag, jig); ctx.clip(); // (every tier: a few fills, and the body reads as one)
    shade(ctx, cx - dir * u * .3, shY + u * .05, u * .4, u * .3, L.skinB, 1, -.3 * dir); // a sallow hide sewn over the hunch and the far shoulder
    shade(ctx, cx - dir * u * .45, shY + u * .55, u * .22, u * .6, L.meatDark, .35); // the far flank in shadow
    shade(ctx, cx + dir * u * .02, shY + u * (1.02 + sag), u * .6, u * .3, L.meatDark, .4); // the gut's shadowed underside
    shade(ctx, cx + dir * u * .26, shY + u * .2, u * .26, u * .16, L.skinLit, .55); shade(ctx, cx - dir * u * .12, shY + u * .22, u * .22, u * .14, L.skinLit, .35); // the deep chest's two slabs in the light
    shade(ctx, cx + dir * u * .56, shY + u * .02, u * .22, u * .13, L.skinLit, .6); shade(ctx, cx - dir * u * .56, shY + u * .02, u * .2, u * .12, L.skinLit, .3); // the shoulders' thick caps
    shade(ctx, cx + dir * u * .14, shY + u * .72 + jig * u * .02, u * .26, u * .17, L.skinLit, .3); // the gut's front in the light
    shade(ctx, cx + dir * u * .3, shY + u * .66, u * .15, u * .12, L.skinC, 1, .4); // a bruised patch sewn on the gut
    shade(ctx, cx + dir * u * .5, shY + u * .14, u * .3, u * .22, L.pallid, .9, .3 * dir); // a pallid corpse's shoulder and chest sewn on
    shade(ctx, cx - dir * u * .2, shY - u * .16, u * .42, u * .2, L.skinB, .85, -.1 * dir); // the sallow hide over the hump, higher than his head
    ctx.globalAlpha = 1; ctx.strokeStyle = L.crevice; ctx.lineWidth = Math.max(1.5, u * .035); ctx.beginPath(); ctx.moveTo(cx - dir * u * .5, shY + u * .52); ctx.quadraticCurveTo(cx + dir * u * .02, shY + u * .66, cx + dir * u * .54, shY + u * .5); ctx.stroke(); // the fold where the chest hangs over the gut
    ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(cx + dir * u * .2, shY + u * .1); ctx.quadraticCurveTo(cx + dir * u * .3, shY + u * .16, cx + dir * u * .46, shY + u * .1); ctx.stroke(); // under the shoulder
    ctx.restore(); }
  { seam(ctx, cx + dir * u * .28, shY - u * .02, cx + dir * u * .3, shY + u * .34, u, 4); seam(ctx, cx - dir * u * .5, shY - u * .1, cx + dir * u * .14, shY - u * .26, u, 6); // round the pallid patch; across the hump
    seam(ctx, cx + dir * u * .04, shY + u * .04, cx + dir * u * .02, shY + u * .5, u, 6); seam(ctx, cx - dir * u * .3, shY + u * .74 + jig * u * .02, cx + dir * u * .16, shY + u * .86 + jig * u * .03, u, 5); seam(ctx, cx + dir * u * .18, shY + u * .58, cx + dir * u * .42, shY + u * .74, u, 4);
    const rx = cx - dir * u * .22, ry = shY + u * .3; ctx.fillStyle = L.meatDark; ctx.beginPath(); ctx.ellipse(rx, ry, u * .1, u * .075, .2 * dir, 0, TAU); ctx.fill(); // a split, the ribs through it
    ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(1.2, u * .026); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(rx - u * .075, ry - u * .04 + k * u * .035); ctx.quadraticCurveTo(rx, ry - u * .055 + k * u * .035, rx + u * .075, ry - u * .025 + k * u * .035); ctx.stroke(); }
    ctx.globalAlpha = .55; ctx.strokeStyle = L.wet; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.arc(cx + dir * u * .18, shY + u * .22, u * .12, Math.PI * 1.15, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + dir * u * .1, shY + u * .7, u * .16, Math.PI * 1.1, Math.PI * 1.4); ctx.stroke(); ctx.globalAlpha = 1; } // wet sheen
  // the near shoulder's great deltoid, a pallid corpse's, sewn over the trunk
  fleshMass(ctx, cx + dir * u * .7, shY + u * .02, u * .24, u * .21, G.seq + 17, L.pallid, .12, 0, 0, lo);
  // the gut torn open on one side over a glistening organ, a loop of entrails hanging out
  { const ox = cx - dir * u * .12 + jig * u * .02, oy = shY + u * .76 + jig * u * .03; ctx.fillStyle = L.crevice; mass(ctx, ox, oy, u * .13, u * .09, G.seq + 4, .25); ctx.fill(); ctx.fillStyle = L.meatDark; mass(ctx, ox, oy, u * .1, u * .07, G.seq + 4, .25); ctx.fill();
    ctx.fillStyle = L.organ; ctx.beginPath(); ctx.ellipse(ox + u * .01, oy, u * .06, u * .045, .4, 0, TAU); ctx.fill(); ctx.globalAlpha = .7; ctx.fillStyle = L.wet; ctx.beginPath(); ctx.arc(ox - u * .015, oy - u * .015, u * .015, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    const sw = still ? 0 : Math.sin(t * 2.3 + G.seq) * u * .05 + jig * u * .05; ctx.strokeStyle = L.crevice; ctx.lineWidth = Math.max(2.5, u * .06); ctx.beginPath(); ctx.moveTo(ox + u * .03, oy + u * .04); ctx.bezierCurveTo(ox + u * .09 + sw, oy + u * .28, ox - u * .11 + sw, oy + u * .31, ox - u * .05 + sw * .5, oy + u * .12); ctx.stroke();
    ctx.strokeStyle = L.gut; ctx.lineWidth = Math.max(1.5, u * .04); ctx.stroke(); ctx.globalAlpha = .6; ctx.strokeStyle = L.wet; ctx.lineWidth = Math.max(1, u * .012); ctx.stroke(); ctx.globalAlpha = 1; }
  // the head: sunk between the shoulders, jaw hanging and dripping bile, ember eyes deep in their sockets under a heavy brow
  const hx = cx + dir * u * .44 + Q.tilt * dir * u * .2, hy = shY + u * .12 + Q.rear * u * .02 - Math.abs(Q.tilt) * u * .08; // (sunk low between the shoulders, under the hump) // (grooming: the head pushed into the wiping forearm)
  ctx.fillStyle = L.crevice; ctx.beginPath(); ctx.ellipse(hx, hy + u * .01, u * .175, u * .16, 0, 0, TAU); ctx.fill(); fleshMass(ctx, hx, hy, u * .15, u * .135, G.seq + 7, L.skinB, .14, 0, 0, lo); // (a dark rim so the small head reads against the chest)
  const jaw = Q.jaw; ctx.fillStyle = L.crevice; ctx.beginPath(); ctx.ellipse(hx + dir * u * .03, hy + u * .08 + jaw * u * .05, u * .08, u * .03 + jaw * u * .04, 0, 0, TAU); ctx.fill(); // the hanging mouth
  ctx.fillStyle = L.boneShade; ctx.fillRect(hx + dir * u * .03 - u * .06, hy + u * .06, u * .12, u * .02); ctx.fillRect(hx + dir * u * .03 - u * .05, hy + u * .11 + jaw * u * .07, u * .1, u * .018); // teeth
  if (!still) { ctx.fillStyle = L.bile; for (let k = 0; k < 2; k++) { const q = (t * .8 + k * .5 + G.seq * .2) % 1; ctx.globalAlpha = .9 * (1 - q); ctx.beginPath(); ctx.ellipse(hx + dir * u * (.02 + k * .04), hy + u * .14 + jaw * u * .07 + q * u * .25, u * .014, u * (.02 + .03 * q), 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; } // bile dripping
  const eye = wr > 0 ? L.wraithWhite : L.emberHot, glow = (still ? .7 : .6 + .4 * Math.sin(t * 6 + G.seq)) * (wr > 0 ? 1.5 : 1);
  ctx.fillStyle = L.crevice; for (let k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.ellipse(hx + dir * u * .04 + k * u * .055, hy - u * .03, u * .04, u * .032, 0, 0, TAU); ctx.fill(); } // deep sockets
  ctx.fillStyle = L.skinB; ctx.fillRect(hx + dir * u * .04 - u * .11, hy - u * .085, u * .22, u * .035); // the heavy brow
  ctx.globalAlpha = .45 * glow; ctx.fillStyle = wr > 0 ? L.wraithEdge : L.ember; ctx.beginPath(); ctx.arc(hx + dir * u * .04, hy - u * .03, u * (wr > 0 ? .17 : .1), 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = eye; for (let k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.arc(hx + dir * u * .045 + k * u * .055, hy - u * .028, u * .018, 0, TAU); ctx.fill(); } // ember eyes
  // the near arms: the lower (work) arm from the flank, then the upper (personal) arm from the shoulder over it
  { const i = sideOf(0, dir) > 0 ? 1 : 3, sd = sideOf(i, dir); arm(ctx, cx + sd * u * .6, shY + u * .42, sd, Q.a[i], Q.b[i], loL, loW, dir, wr > 0 ? (i === 1 ? 1 : 2) : 0, Q.swingArm === i ? Q.swing : 0, wr > 0, still, t, i); }
  { const i = sideOf(0, dir) > 0 ? 0 : 2, sd = sideOf(i, dir); arm(ctx, cx + sd * u * .76, shY + u * .02, sd, Q.a[i], Q.b[i], upL, upW, dir, false, 0, wr > 0, still, t, i); }
  ctx.restore();
  if (wr > 0) drawShroud(ctx, cx, shY, y, u, t, still, lo, wr, false); // Wraith form: smoke over his shoulders and the ember-lit tatters
  else if (!lo) { ctx.fillStyle = L.smoke; for (let i = 0; i < 3; i++) { const q = still ? .4 : (t * .45 + i / 3 + G.seq * .1) % 1; ctx.globalAlpha = .3 * (1 - q); ctx.beginPath(); ctx.arc(cx + (i - 1) * u * .3 + Math.sin(q * 5 + i) * u * .05, shY - u * .15 - q * u * .6, u * (.06 + .09 * q), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; } // a little ash-smoke off him
  if (sink > 0) ctx.restore(); ctx.globalAlpha = 1;
}
// Wraith form's shroud (Standard View): layered, drifting smoke (dark grave smoke, orange and white glowing in it), a tattered
// ember-lit cape behind him (`back`), and smoke boiling off his shoulders over him.
function drawShroud(ctx, cx, shY, y, u, t, still, lo, wr, back) {
  const n = lo ? 5 : 9;
  if (back) { for (let i = 0; i < n; i++) { const v = i / (n - 1), q = still ? .5 : (t * .35 + i * .13) % 1, sx = cx - u * .6 + v * u * 1.2 + (still ? 0 : Math.sin(t * 1.7 + i) * u * .05), sy = shY + u * (.25 + .55 * Math.abs(v - .5) * 0) + (y - shY) * (.35 + .5 * ((i * 7) % 5) / 5);
      ctx.globalAlpha = .92 * wr; ctx.fillStyle = i % 2 ? L.smoke : L.wraith; ctx.beginPath(); ctx.arc(sx, sy - q * u * .12, u * (.24 + .09 * ((i * 3) % 4)), 0, TAU); ctx.fill(); }
    ctx.globalAlpha = wr; ctx.strokeStyle = L.wraithEdge; ctx.lineWidth = Math.max(1.5, u * .035); ctx.beginPath(); for (let i = 0; i <= 8; i++) { const v = i / 8, px = cx - u * .62 + v * u * 1.24, py = y - u * .05 - (i % 2 ? u * .16 : 0) + (still ? 0 : Math.sin(t * 4 + i) * u * .03); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); // the cape's ember-lit tattered hem
    ctx.globalAlpha = 1; return; }
  for (let i = 0; i < n; i++) { const q = still ? .5 : (t * .55 + i / n) % 1, side = i % 2 ? 1 : -1, sx = cx + side * u * (.3 + .25 * q) + (still ? 0 : Math.sin(t * 2 + i) * u * .06), sy = shY - u * .05 - q * u * .85;
    ctx.globalAlpha = .75 * wr * (1 - q * .7); ctx.fillStyle = i % 3 ? L.smoke : L.smokeLit; ctx.beginPath(); ctx.arc(sx, sy, u * (.13 + .2 * q), 0, TAU); ctx.fill();
    if (i % 2 === 0) { ctx.globalAlpha = .8 * wr * (1 - q); ctx.fillStyle = i % 4 ? L.wraithEdge : L.wraithWhite; ctx.beginPath(); ctx.arc(sx + u * .03, sy + u * .02, u * (.018 + .015 * (1 - q)), 0, TAU); ctx.fill(); } } // the ember and white glow inside it
  ctx.globalAlpha = 1;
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
const COL = { flesh: hexRgb(L.flesh), dark: hexRgb(L.fleshDark), lit: hexRgb(L.fleshLit), stitch: hexRgb(L.stitch), bone: hexRgb(L.bone), shade: hexRgb(L.boneShade), ash: hexRgb(L.ash), ember: hexRgb(L.ember), hot: hexRgb(L.emberHot), wraith: hexRgb(L.wraith), edge: hexRgb(L.wraithEdge), white: hexRgb(L.wraithWhite), steel: hexRgb(L.steel), steelEdge: hexRgb(L.steelEdge), smoke: hexRgb(L.smoke), smokeLit: hexRgb(L.smokeLit),
  skinA: hexRgb(L.skinA), skinB: hexRgb(L.skinB), skinC: hexRgb(L.skinC), skinLit: hexRgb(L.skinLit), meat: hexRgb(L.meat), meatDark: hexRgb(L.meatDark), organ: hexRgb(L.organ), gut: hexRgb(L.gut), crevice: hexRgb(L.crevice) };
// A lumpy, mottled mass (Close View): an ellipsoid of `n` around and 3 rings, each vertex pushed by a seeded lump, each face's colour
// chosen from `pal` by a fixed hash, darkened toward the bottom (the crevices and underside) and lightened on top (6n triangles).
function lumpy(o, cx, cy, cz, rx, ry, rz, n, pal, seed, lump = .18, sag = 0) {
  const R = (a, v) => 1 + lump * Math.sin(a * 3 + seed + v * 2) * Math.cos(a * 2 - seed * 1.3), rings = [-1, -.45, .45, 1].map((v) => [Math.cos(v * Math.PI / 2 * .999), Math.sin(v * Math.PI / 2 * .999), v]);
  const Q = (a, ring) => { const [c, s2, v] = ring, r = R(a, v), z = s2 * rz * (s2 < 0 ? 1 + sag : 1); return [cx + Math.cos(a) * rx * c * r, cy + Math.sin(a) * ry * c * r, cz + z]; };
  const tone = (col, k) => [col[0] * k, col[1] * k, col[2] * k];
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a0 = i * TAU / n + seed * .1, a1 = (i + 1) * TAU / n + seed * .1, h = Math.abs(Math.sin(i * 12.9898 + j * 78.233 + seed * 3.7)) * 43758.5453 % 1, col = tone(pal[Math.floor(h * pal.length)], j === 0 ? .74 : j === 2 ? 1.18 : .98 + .16 * h);
    if (j === 0) tri(o, Q(a0, rings[0]), Q(a1, rings[1]), Q(a0, rings[1]), col); else if (j === 2) tri(o, Q(a0, rings[2]), Q(a1, rings[2]), Q(a0, rings[3]), col); else quad(o, Q(a0, rings[1]), Q(a1, rings[1]), Q(a1, rings[2]), Q(a0, rings[2]), col); }
  return o;
}
const SKIN = [COL.skinA, COL.skinA, COL.skinB, COL.skinC, COL.meat], BACK = [COL.skinB, COL.skinB, COL.skinC, COL.skinA], LIMB = [COL.skinA, COL.skinB, COL.skinC];
// The trunk (+x forward, +z up, his feet at z -1.08 from here): a sallow hunch over the back, a rose-grey chest, a great belly sagging
// low and forward, torn open over a glistening organ; two broken bones jutting from the hunch.
function trunkForm() { const o = [];
  lumpy(o, -.12, .04, .2, .3, .36, .24, 5, BACK, 1.3, .22); // the hunch, higher on one side (30)
  lumpy(o, .06, 0, .1, .3, .34, .2, 4, SKIN, 2.1, .16); // the chest (24)
  lumpy(o, .12, 0, -.22, .32, .36, .26, 5, SKIN, 3.7, .12, .5); // the belly, sagging (30)
  quad(o, [.4, -.13, -.16], [.4, -.02, -.12], [.38, -.03, -.3], [.38, -.15, -.32], COL.meatDark); // the tear (2)
  { const c = [.42, -.08, -.22], w = .055, P0 = [[c[0] + w, c[1], c[2]], [c[0], c[1] + w, c[2]], [c[0] - w * .5, c[1], c[2]], [c[0], c[1] - w, c[2]]], top = [c[0], c[1], c[2] + w], bot = [c[0], c[1], c[2] - w]; for (let i = 0; i < 4; i++) { tri(o, P0[i], P0[(i + 1) % 4], top, COL.organ); tri(o, P0[(i + 1) % 4], P0[i], bot, COL.organ); } } // a glistening organ (8)
  for (const [y, h] of [[.16, .34], [-.06, .24]]) { tri(o, [-.18, y - .03, .34], [-.3, y, .34 + h], [-.18, y + .03, .34], COL.bone); tri(o, [-.18, y + .03, .34], [-.3, y, .34 + h], [-.18, y - .03, .34], COL.shade); } // broken bones (4)
  return o; } // 98
// A loop of entrails hanging from the tear (+z up from its root; it sways by its pitch): three strips, both faces (12).
function gutForm() { const o = [], P = [[0, 0, 0], [.05, .02, -.12], [-.02, .04, -.24], [-.08, .01, -.12]], w = .028;
  for (let i = 0; i < 3; i++) { const a = P[i], b = P[i + 1], col = i % 2 ? COL.gut : COL.meat; quad(o, [a[0], a[1] - w, a[2]], [b[0], b[1] - w, b[2]], [b[0], b[1] + w, b[2]], [a[0], a[1] + w, a[2]], col); quad(o, [a[0], a[1] + w, a[2]], [b[0], b[1] + w, b[2]], [b[0], b[1] - w, b[2]], [a[0], a[1] - w, a[2]], col); } return o; }
function headForm() { const o = []; lumpy(o, 0, 0, 0, .13, .12, .11, 3, [COL.skinB, COL.skinC, COL.skinA], 5.1, .2); quad(o, [.08, -.07, -.06], [.08, .07, -.06], [.14, .06, -.14], [.14, -.06, -.14], COL.meatDark); return o; } // 20: a sunk lump of a head, the jaw hanging
function eyesForm() { const o = []; for (const sd of [-1, 1]) { const y = sd * .05; tri(o, [.12, y - .022, .02], [.12, y + .022, .02], [.125, y, .045], COL.hot); tri(o, [.12, y + .022, .02], [.12, y - .022, .02], [.125, y, 0], COL.hot); } return o; } // 4: ember eyes deep in the skull
const thighForm = () => { const o = []; for (let i = 0; i < 4; i++) { const a0 = i * TAU / 4, a1 = (i + 1) * TAU / 4, P0 = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z], c = LIMB[i % 3]; quad(o, P0(a0, .12, 0), P0(a0, .095, -.34), P0(a1, .095, -.34), P0(a1, .12, 0), c); } return o; }; // 8
const shinForm = () => { const o = limbForm([], .095, .085, .32, 4, COL.skinB); quad(o, [.16, -.09, -.32], [.16, .09, -.32], [-.07, .09, -.32], [-.07, -.09, -.32], COL.crevice); return o; }; // 10: a flat, heavy foot
const upperArmForm = (k) => { const o = []; for (let i = 0; i < 4; i++) { const a0 = i * TAU / 4, a1 = (i + 1) * TAU / 4, P0 = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z], c = LIMB[(i + (k < 1 ? 1 : 0)) % 3]; quad(o, P0(a0, .1 * k, 0), P0(a0, .085 * k, -.4 * k), P0(a1, .085 * k, -.4 * k), P0(a1, .1 * k, 0), c); } return o; }; // 8: swollen meat
const foreArmForm = (k) => limbForm([], .08 * k, .07 * k, .38 * k, 4, k < 1 ? COL.skinC : COL.skinA); // 8
const fistForm = (k) => { const o = [], P0 = [[.1 * k, 0, 0], [0, .1 * k, 0], [-.07 * k, 0, 0], [0, -.1 * k, 0]], top = [.03 * k, 0, .09 * k], bot = [.02 * k, 0, -.1 * k]; for (let i = 0; i < 4; i++) { tri(o, P0[i], P0[(i + 1) % 4], top, i % 2 ? COL.shade : COL.meat); tri(o, P0[(i + 1) % 4], P0[i], bot, COL.meatDark); } return o; }; // 8: knuckle bones knotted in meat
// Wraith trappings: the smoke cape (drifting puffs, planned; its ember-lit hem a glowing puff), the blades (the fallback's), the smoke and the wisp.
function bladeForm() { const o = []; const s = .025; for (const [x0, x1, y0, y1, z0, z1, c] of [[-.12, .3, -s, s, -s, s, COL.steel], [.18, .34, -.012, .012, s, .16, COL.steel]]) { /* (the fallback's blade: a haft and a broad head) */ quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c); quad(o, [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], c); quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], c); } return o; } // 16
function bladeEdgeForm() { const o = []; quad(o, [-.12, -.028, 0], [.3, -.028, 0], [.3, .028, 0], [-.12, .028, 0], COL.steelEdge); quad(o, [-.12, .028, 0], [.3, .028, 0], [.3, -.028, 0], [-.12, -.028, 0], COL.steelEdge); return o; } // 4 (lit)
function puffForm(col, h = .7, N = 5) { const o = [], P0 = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z]; for (let i = 0; i < N; i++) { const a0 = i * TAU / N, a1 = (i + 1) * TAU / N; tri(o, P0(a0, 1, 0), P0(a1, 1, 0), [0, 0, h], col); tri(o, P0(a1, 1, 0), P0(a0, 1, 0), [0, 0, -h * .6], col); } return o; } // 10
// The polish pass's effects (2027-01): bile drops (stretched along their flight), a splash's crown where they land, a lump of flesh and a
// shard of bone flying in as he forms.
function crownForm(col) { const o = [], N = 7; for (let i = 0; i < N; i++) { const a0 = i * TAU / N, a1 = (i + .5) * TAU / N, a2 = (i + 1) * TAU / N; tri(o, [Math.cos(a0) * .6, Math.sin(a0) * .6, 0], [Math.cos(a1) * 1.1, Math.sin(a1) * 1.1, .7], [Math.cos(a2) * .6, Math.sin(a2) * .6, 0], col); tri(o, [0, 0, .02], [Math.cos(a0) * .6, Math.sin(a0) * .6, 0], [Math.cos(a2) * .6, Math.sin(a2) * .6, 0], col); } return o; } // 14
function shardForm(col, col2) { const o = []; for (const [y, c] of [[-.25, col], [.25, col2]]) { tri(o, [-1, 0, 0], [1, y, .18], [1, -y, -.18], c); tri(o, [-1, 0, 0], [1, -y, -.18], [1, y, .18], c); } return o; } // 4
const FORMS = { gTrunk: [trunkForm(), 0], gGut: [gutForm(), 0], gHead: [headForm(), 0], gEyes: [eyesForm(), 1], gThigh: [thighForm(), 0], gShin: [shinForm(), 0],
  gUpperArm: [upperArmForm(1), 0], gForeArm: [foreArmForm(1), 0], gFist: [fistForm(1), 0], gUpperArmU: [upperArmForm(UP), 0], gForeArmU: [foreArmForm(UP), 0], gFistU: [fistForm(UP), 0],
  gBlade: [bladeForm(), 0], gBladeEdge: [bladeEdgeForm(), 1], gSmoke: [puffForm(COL.smoke), 0], gSmokeDark: [puffForm(COL.wraith, .6), 0], gSmokeLit: [puffForm(COL.edge, .5, 3), 1], gSpark: [puffForm(COL.white, .5, 3), 1], gBile: [puffForm(hexRgb(L.bile), .5), 1],
  gBileDrop: [puffForm(hexRgb(L.bileLit), .55, 4), 1], gBileCrown: [crownForm(hexRgb(L.bile)), 1], gLump: [lumpy([], 0, 0, 0, 1, .85, .8, 4, [COL.skinA, COL.meat, COL.skinB, COL.skinC], 2.3, .3), 0], gShard: [shardForm(COL.bone, COL.shade), 0] };
for (const k in FORMS) registerRemainsForm(k, FORMS[k][0], FORMS[k][1]);
const triOf = (k) => FORMS[k][0].length / 27;
const BODY_KEYS = ['gTrunk', 'gGut', 'gHead', 'gEyes', 'gThigh', 'gThigh', 'gShin', 'gShin', 'gUpperArm', 'gUpperArm', 'gForeArm', 'gForeArm', 'gFist', 'gFist', 'gUpperArmU', 'gUpperArmU', 'gForeArmU', 'gForeArmU', 'gFistU', 'gFistU'];
const WRAITH_KEYS = ['gSmokeDark', 'gSmokeDark', 'gSmoke', 'gSmoke', 'gSmokeLit', 'gSmokeLit', 'gBlade', 'gBlade', 'gBladeEdge', 'gBladeEdge', 'gSmoke', 'gSmokeLit'];
export const GOLEM_CV_TRIANGLES = Object.freeze({ body: BODY_KEYS.reduce((n, k) => n + triOf(k), 0), wraith: [...BODY_KEYS, ...WRAITH_KEYS].reduce((n, k) => n + triOf(k), 0), wisp: triOf('gSmoke') + triOf('gSmokeLit') + triOf('gSpark'), wisps: G0.pools.wisps * (triOf('gSmoke') + triOf('gSmokeLit') + triOf('gSpark')) });
// Close View effect numbers (tiles, seconds as shares of the flash): the bile gout and the forming's flying flesh.
export const GOLEM_CV_FX = Object.freeze({
  bile: Object.freeze({ drops: 9, reduced: 4, mouth: .55, height: 1.75, arc: .35, flight: .55, stagger: .07, size: .07, stretch: 2.2, splash: .3, crown: .2 }),
  form: Object.freeze({ per: 2, speed: 1.35, lag: .12, height: 1.0, arc: .7, lump: .11, bone: .08 }),
});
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
export function golemPlan(game, reduce = false, tier = 'balanced', nowMs = NaN, begin = false, skipBody = false) { // skipBody: his skinned body is drawn (corpse-golem-beast.ts), so only his effects here
  const G = game?.corpseGolem; if (!G) return 0; const now = Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0, t = now / 1000; PUT.n = 0; void tier; void begin;
  if (G.on && !skipBody) planBody(G, t, reduce);
  planAir(G, t, reduce);
  return PUT.n;
}
function planBody(G, t, reduce) {
  { const Q = golemPose(G, t, reduce), yaw = Math.atan2(G.dy, G.dx), cy = Math.cos(yaw), sy = Math.sin(yaw), rise = Q.rise, wr = Q.wraith, k = SC * (.3 + .7 * rise), bob = -Q.bob * .05 - Q.squash * .4, kz = k * (1 - Q.squash), kx = k * (1 + Q.squash);
    // legs: short heavy columns
    for (let si = 0; si < 2; si++) { const sd = si ? 1 : -1, st = Q.stride * sd * .4; const h = (J.cy = cy, J.sy = sy, J.f = 0, J.sd = sd * .19, J.z0 = (.66 + bob) * rise, joint(G)); (PW.x = h.x, PW.y = h.y, PW.z = h.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = st, putW('gThigh')); const kx2 = h.x + Math.sin(st) * .34 * cy * k, ky = h.y + Math.sin(st) * .34 * sy * k, kz2 = h.z - Math.cos(st) * .34 * k; (PW.x = kx2, PW.y = ky, PW.z = kz2, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = -st * .4, putW('gShin')); }
    // the trunk: hunch, chest and sagging belly in one, squashed on a footfall, the belly swinging (its entrails sway with it)
    const tr = (J.cy = cy, J.sy = sy, J.f = Q.lean * .3, J.sd = 0, J.z0 = (1.08 + bob) * rise, joint(G)); (PW.x = tr.x, PW.y = tr.y, PW.z = tr.z, PW.yaw = yaw + Q.jig * .04, PW.s = kx, PW.sx = kx, PW.sz = kz, PW.a = 1, PW.pitch = Q.lean * .5, putW('gTrunk'));
    const gt = (J.cy = cy, J.sy = sy, J.f = .4 + Q.lean * .3, J.sd = -.1, J.z0 = (.84 + bob) * rise, joint(G)); (PW.x = gt.x, PW.y = gt.y, PW.z = gt.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = (reduce ? 0 : Math.sin(t * 2.3 + G.seq) * .25) + Q.jig * .3, putW('gGut'));
    const hd = (J.cy = cy, J.sy = sy, J.f = .3 + Q.lean * .35, J.sd = .02, J.z0 = (1.34 + bob - Q.rear * .03) * rise, joint(G)); (PW.x = hd.x, PW.y = hd.y, PW.z = hd.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = -Q.rear * .4 + Q.jaw * .2, putW('gHead')); (PW.x = hd.x, PW.y = hd.y, PW.z = hd.z, PW.yaw = yaw, PW.s = k * (wr > 0 ? 1.3 : 1), PW.sx = k, PW.sz = k * (wr > 0 ? 1.3 : 1), PW.a = 1, PW.pitch = -Q.rear * .4, putW('gEyes'));
    // four arms: 0 upper-left, 1 lower-left, 2 upper-right, 3 lower-right (side +1 his left); the near side follows the rules' side
    for (let i = 0; i < 4; i++) { const upper = i % 2 === 0, sd = i < 2 ? 1 : -1, kk = upper ? UP : 1, sh = (J.cy = cy, J.sy = sy, J.f = Q.lean * .3 + .02, J.sd = sd * (upper ? .42 : .38), J.z0 = (upper ? 1.32 : 1.02) * rise + bob, joint(G)), a = Q.a[i], b = Q.b[i];
      const L1 = .4 * kk * k, L2 = .38 * kk * k; (PW.x = sh.x, PW.y = sh.y, PW.z = sh.z, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = a, putW(upper ? 'gUpperArmU' : 'gUpperArm'));
      const ex = sh.x + Math.sin(a) * L1 * cy, ey = sh.y + Math.sin(a) * L1 * sy, ez = sh.z - Math.cos(a) * L1; (PW.x = ex, PW.y = ey, PW.z = ez, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = a + b, putW(upper ? 'gForeArmU' : 'gForeArm'));
      const fx = ex + Math.sin(a + b) * L2 * cy, fy = ey + Math.sin(a + b) * L2 * sy, fz = ez - Math.cos(a + b) * L2; (PW.x = fx, PW.y = fy, PW.z = fz, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = a + b, putW(upper ? 'gFistU' : 'gFist'));
      if (wr > 0 && !upper) { (PW.x = fx, PW.y = fy, PW.z = fz, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = 1, PW.pitch = a + b - Math.PI / 2, putW('gBlade')); if (Q.swingArm >= 0 && (Q.swingArm % 2 === 1)) (PW.x = fx, PW.y = fy, PW.z = fz, PW.yaw = yaw, PW.s = k, PW.sx = k, PW.sz = k, PW.a = Q.swing, PW.pitch = a + b - Math.PI / 2, putW('gBladeEdge')); } }
    // Wraith form: a cape of drifting grave smoke behind him, its ember-lit hem, smoke boiling off the shoulders with a glow inside
    if (wr > 0) { for (let i = 0; i < 4; i++) { const q = reduce ? .5 : (t * .3 + i * .25) % 1, w = (J.cy = cy, J.sy = sy, J.f = -.3 - q * .08, J.sd = (i - 1.5) * .24, J.z0 = (1.25 - (i === 1 || i === 2 ? .3 : .12) - q * .12) * rise, joint(G)), r = (.13 + .04 * (i % 2)) * SC; (PW.x = w.x, PW.y = w.y, PW.z = w.z, PW.yaw = q * 2 + i, PW.s = r, PW.sx = r, PW.sz = r * 1.3, PW.a = 1, PW.pitch = 0, putW(i < 2 ? 'gSmokeDark' : 'gSmoke')); }
      for (let si = 0; si < 2; si++) { const sd = si ? 1 : -1, w = (J.cy = cy, J.sy = sy, J.f = -.32, J.sd = sd * .26, J.z0 = (.82 + (reduce ? 0 : Math.sin(t * 4 + si) * .04)) * rise, joint(G)), r = .07 * SC; (PW.x = w.x, PW.y = w.y, PW.z = w.z, PW.yaw = t, PW.s = r, PW.sx = r, PW.sz = r, PW.a = 1, PW.pitch = 0, putW('gSmokeLit')); } // the cape's ember-lit hem glowing through the smoke
      for (let i = 0; i < 2; i++) { const q = reduce ? .4 : (t * .6 + i / 2) % 1, w = (J.cy = cy, J.sy = sy, J.f = -.1, J.sd = (i ? 1 : -1) * (.3 + .1 * q), J.z0 = (1.4 + q * .6) * rise, joint(G)), r = (.1 + .12 * q) * SC; (PW.x = w.x, PW.y = w.y, PW.z = w.z, PW.yaw = 0, PW.s = r, PW.sx = r, PW.sz = r * .8, PW.a = 1 - q * .6, PW.pitch = 0, putW(i ? 'gSmoke' : 'gSmokeLit')); } } }
}
function planAir(G, t, reduce) {
  if (G.on && G.forming > 0) { const u = clamp(1 - G.forming / G0.form.seconds), V = GOLEM_CV_FX.form; // the heaps' flesh and bones flying in, tumbling, as he rises
    for (let i3 = 0, i3n = G.gathers.length; i3 < i3n; i3++) { const q = G.gathers[i3]; if (!q.on) continue; for (let i = 0; i < (reduce ? 1 : V.per); i++) { const v = clamp(u * V.speed - i * V.lag - (i3 % 3) * .05); if (!(v < 1)) continue; const e = v * v * (3 - 2 * v), x = q.x + (G.x - q.x) * e, y = q.y + (G.y - q.y) * e, z = .15 + V.height * e + V.arc * Math.sin(e * Math.PI), r = (i % 2 ? V.bone : V.lump) * (1 - .5 * e);
      (PW.x = x, PW.y = y, PW.z = z, PW.yaw = t * 7 + i3 + i, PW.s = r, PW.sx = r * (i % 2 ? 1.8 : 1), PW.sz = r, PW.a = 1, PW.pitch = t * 5 + i, putW(i % 2 ? 'gShard' : 'gLump')); } } }
  for (let i5 = 0, i5n = G.wisps.length; i5 < i5n; i5++) { const w = G.wisps[i5]; if (!w.on) continue; const k2 = 1 - w.dist / G0.wraith.wisp.range, r = .16 * SC, z = .75; (PW.x = w.x, PW.y = w.y, PW.z = z, PW.yaw = w.seed, PW.s = r, PW.sx = r * 1.4, PW.sz = r * .8, PW.a = .95, PW.pitch = 0, putW('gSmoke')); (PW.x = w.x + w.dx * .04, PW.y = w.y + w.dy * .04, PW.z = z + .03, PW.yaw = w.seed, PW.s = r * .45, PW.sx = r * .45, PW.sz = r * .4, PW.a = k2, PW.pitch = 0, putW('gSmokeLit')); (PW.x = w.x - w.dx * .05, PW.y = w.y - w.dy * .05, PW.z = z + .05, PW.yaw = 0, PW.s = r * .22, PW.sx = r * .22, PW.sz = r * .22, PW.a = k2, PW.pitch = 0, putW('gSpark')); }
  for (let i6 = 0, i6n = G.fx.length; i6 < i6n; i6++) { const q = G.fx[i6]; if (!(q.life > 0)) continue; const u = 1 - q.life / q.max;
    if (q.kind === 'bile') { // a gout from his mouth: drops on arcs out through the cone, stretched along their flight, a crown splashing up where each lands
      const V = GOLEM_CV_FX.bile, n = reduce ? V.reduced : V.drops, mx = q.x + Math.cos(q.a) * V.mouth, my = q.y + Math.sin(q.a) * V.mouth;
      for (let i = 0; i < n; i++) { const a = q.a + ((i * 7 % n) / (n - 1) - .5) * G0.bile.degrees * Math.PI / 180 * .9, d = q.r * (.45 + .5 * ((i * 3 % 5) / 4)), v = clamp((u - (i % 4) * V.stagger) / V.flight), r = V.size * SC;
        if (v > 0 && v < 1) { const x = mx + Math.cos(a) * d * v, y = my + Math.sin(a) * d * v, z = V.height * (1 - v) + V.arc * Math.sin(v * Math.PI), dz = -V.height + V.arc * Math.PI * Math.cos(v * Math.PI); (PW.x = x, PW.y = y, PW.z = Math.max(.05, z), PW.yaw = a, PW.s = r, PW.sx = r * V.stretch, PW.sz = r * .8, PW.a = 1, PW.pitch = -Math.atan2(dz, d), putW('gBileDrop')); }
        else if (v >= 1 && !reduce) { const w = clamp((u - (i % 4) * V.stagger - V.flight) / V.splash); if (w < 1) { const R = V.crown * (.4 + .9 * w); (PW.x = mx + Math.cos(a) * d, PW.y = my + Math.sin(a) * d, PW.z = .02, PW.yaw = a, PW.s = R, PW.sx = R, PW.sz = R * (1 - w) * 1.4 + .01, PW.a = 1 - w, PW.pitch = 0, putW('gBileCrown')); } } } }
    else if (q.kind === 'blast') { for (let i = 0; i < (reduce ? 5 : 10); i++) { const a = i * TAU / 10 + q.w, d = q.r * (.15 + .9 * u), h = Math.sin(clamp(u * 1.3) * Math.PI) * (.6 + (i % 3) * .3) + .1, r = (.6 + .3 * (i % 2)) * SC; (PW.x = q.x + Math.cos(a) * d, PW.y = q.y + Math.sin(a) * d, PW.z = h, PW.yaw = a + u * 6, PW.s = r, PW.sx = r, PW.sz = r, PW.a = 1 - u * .5, PW.pitch = u * 5, putW(i % 2 ? 'gFist' : 'gFistU')); } } // lumps of him flung out
    else if (q.kind === 'flick') { const h = Math.sin(u * Math.PI) * .9 + 1.3 * (1 - u); (PW.x = q.x + q.a * u * 1.2, PW.y = q.y, PW.z = h, PW.yaw = u * 9, PW.s = .05, PW.sx = .14, PW.sz = .05, PW.a = 1 - u, PW.pitch = 0, putW('gSpark')); } }
}
