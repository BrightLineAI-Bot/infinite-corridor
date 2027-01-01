// The Elderthorn in the Standard View (Close View shows this drawing on its card, as the Rendhorn's): a walking tree of bark, root and rot,
// posed in its own space (f forward, r right, z up, in tiles), turned to its facing and projected standing up (its height straight up the
// screen, its depth tilted down at ELDER_LOOK.tilt), drawn back to front: so a turn shows its chest and its split heartwood, its flank, its
// back (the heartwood hidden, the bark's spiral ridges running on round it) in turn, each drawn, never a flat card flipped. From its pose
// contract only (elderthorn-moves.ts; never timing).
//
// Pass 2 (Tim, 2027-01-01: "green balls on sticks, flat vertical planks, black sticks, a flat cut-out"; the bar is the Rendhorn's finish):
// one sculpted body, never parts. The trunk is ONE lofted shape (flared over the root-legs, a narrower waist, the massive chest and
// shoulders, hunched forward into the brow), its bark twisting in ridges that spiral round it (each ridge a groove and a lit lip, bunching
// at the edges as the form turns away), knots and burls on it. The root-legs are tapering chains that splay at the foot into gripping
// root-toes sunk in the ground; the long arms are knotted chains ending in root-fingers that drag. One silhouette outline behind every part
// (ink, shifted away from the light, so no line runs between parts); each part shaded as one from the bark's ramp (the lit side, the shadow
// side stepped back from the light, a cool moss rim on the shadow edge, a lit band down its length). The crown: living and dead limbs
// interwoven, each one tapering 3D chain that forks, so it turns with the body; the living carry ragged leaf masses painted as clumped
// foliage (a shadowed mass, lit clumps toward the key, leaf flecks on the lit edge, gaps of dark), the dead hang with moss. A face is only
// suggested: two hollow eye-knots under a heavy brow, glowing faintly, a split of a mouth; and the heartwood's sap-light spills from the
// split in its chest over the bark. Its husk (Root Passage) is the same silhouette in ash-grey, cracking, its crown crumbling, pieces
// falling, sinking; it grows out of the ground (etRise: rising through the soil line, never squashed) with soil bursting round it.
//
// On the ground (drawElderthornGround): every warning before a blow as beast tells (beast-tells.ts drawBeastTells, the one drawing path),
// the brambles' lanes erupting, the grove's trees growing and bursting, fruit arcing, bomblets, the tangles (growing, standing, withering,
// glowing before a blast), the cage's ring of roots, the season over the field (snow and frost, heat haze, falling leaves and gusts, spring
// trees and their glowing fruit), the bursts. Drawing only; nothing feeds back. Colours are ELDER_ART's and ELDER_LOOK's (alpha by
// globalAlpha); the pose's points are preallocated arrays written each draw; nothing is allocated per frame. Reduced motion or safe mode
// (`quiet`): nothing moves with the clock (no sway, no swarm, no falling leaves); the figure holds its pose.
import { drawBeastTells } from "./beast-tells-draw.ts";
import { ELDER, ELDER_VIEW, ELDER_ART, ELDER_SEASONS, isElderthorn } from "./elderthorn.ts";

const TAU = Math.PI * 2, U = ELDER, V = ELDER_VIEW, A = ELDER_ART;
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, k) => a + (b - a) * k;
const f_ = Object.freeze;
export const ELDER_LOOK = f_({
  tilt: .36, // depth's share of the screen's height
  // the screen light (from the upper left): the rim's sliver, the shadow side's share, the lit band (offset, width), the silhouette (tiles)
  // and its shift away from the light, the rim's strength near and far
  light: f_({ x: -.6, y: -.8, rim: .02, shade: .5, lit: .32, litW: .38, sil: .032, silShift: .8, rimA: .5, rimFar: .18 }),
  // the trunk lofted through levels [height, half-width (r), half-depth (f), forward]: the fork over the legs, the hips' flare, the waist,
  // the ribs, the chest, the shoulders, the hunch, the brow, the crown's root
  trunk: f_([f_([1.0, .56, .46, 0]), f_([1.45, .64, .5, -.02]), f_([1.95, .54, .46, 0]), f_([2.5, .66, .52, .03]), f_([3.02, .9, .58, .06]), f_([3.42, 1.0, .6, .08]), f_([3.84, .8, .54, .17]), f_([4.16, .56, .44, .22]), f_([4.42, .3, .3, .18])]),
  gnarl: f_([f_([.03, -.04]), f_([-.05, .05]), f_([.05, -.03]), f_([-.04, .06]), f_([.05, -.05]), f_([-.03, .04]), f_([.05, .05]), f_([-.03, -.03]), f_([0, 0])]), // each level's left and right edge nudged (tiles)
  twist: .62, ridges: 12, wob: .16, // the bark's ridges spiral round it: radians per tile of height, how many round, their wander
  knots: f_([f_([.85, 2.15, .1]), f_([-1.15, 3.1, .09]), f_([2.5, 1.7, .1]), f_([-2.35, 2.6, .1]), f_([3.5, 3.3, .08]), f_([-.35, 1.55, .08])]), // [angle round (0 its front), height, size]
  hip: f_({ r: .36, z: 1.4 }),
  // a root-leg: half-widths at hip, knee, ankle; the knee and ankle [forward, out, up]; the bellies (thigh, shin)
  leg: f_({ w: f_([.36, .23, .25]), knee: f_([.12, .68, .84]), ankle: f_([0, .72, .24]), belly: f_([1.04, 1.1]), step: .42, lift: .3 }),
  toes: f_([f_([-.45, .78, .13]), f_([.2, .9, .12]), f_([.8, .86, .13]), f_([1.4, .72, .11]), f_([2.5, .58, .1])]), // the root-toes: [angle (0 forward, + outward), length, width]
  shoulder: f_({ r: .92, z: 3.36 }),
  // an arm: half-widths at shoulder, elbow, wrist; elbow and wrist [forward, out, up]; the elbow's burl; the bellies (upper, fore)
  arm: f_({ w: f_([.24, .16, .11]), elbow: f_([.2, 1.3, 2.32]), wrist: f_([.42, 1.24, 1.1]), burl: 1.32, belly: f_([1.2, 1.28]) }),
  fingers: f_([f_([-.7, .56, .055]), f_([-.32, .64, .06]), f_([.05, .68, .065]), f_([.42, .62, .058]), f_([.8, .5, .05])]), // root-fingers: [spread, length, width]
  face: f_({ z: 3.96, ang: .34, r: .11, mouth: 3.6 }), // the eye-knots: height, angle round from the front, size; the mouth's height
  heart: f_({ z: 2.7, h: .5, ang: .2 }), // the split: its centre height, half-height, half-width (angle round)
  // the crown's limbs: [angle round the trunk (0 front), base height, growth direction (0 forward, + right), rise (rad), length, kind (0
  // living, 1 dead, 2 dead and hung with moss), width]
  crown: f_([f_([1.5, 4.0, 1.62, .7, 2.3, 0, .15]), f_([-1.5, 4.05, -1.7, .82, 2.05, 2, .14]), f_([.55, 4.25, .6, 1.12, 1.85, 0, .12]), f_([-.6, 4.25, -.62, 1.18, 1.95, 1, .12]),
    f_([2.55, 4.15, 2.45, .98, 1.95, 0, .12]), f_([-2.6, 4.1, -2.4, .98, 1.85, 2, .12]), f_([0, 4.36, .15, 1.42, 1.65, 0, .11]), f_([1.57, 3.42, 1.42, .42, 1.5, 1, .12]), f_([-1.57, 3.42, -1.5, .48, 1.45, 2, .11])]),
  leafR: f_([.6, .44]), // a leaf mass's radius at a limb's tip and at its fork's tip (tiles)
  // a leaf mass's clumps [x, y (radii), size] and the ragged edge of each (a radius share per point round it)
  lobes: f_([f_([0, -.55, .42]), f_([-.46, -.36, .4]), f_([.46, -.4, .4]), f_([-.2, -.1, .44]), f_([.26, -.12, .42]), f_([-.78, .06, .36]), f_([.78, .02, .36]), f_([0, .32, .44]), f_([-.5, .44, .3]), f_([.5, .42, .3]), f_([.1, .68, .2])]),
  jag: f_([1, .7, .96, .74, 1.04, .68, .92, .76, 1, .72, .9, .7, 1.02]), // a clump's serrated edge (leaf tips and gaps)
  bark: f_(["#b88e60", "#8f6843", "#6a4b34", "#4a3529", "#2f2127", "#1a131d"]), // its bark's ramp, lit (warm umber) to deep (violet): ELDER_ART.bark a step lighter, so the lit planes read
  husk: f_(["#c4beb4", "#a09a91", "#7e7872", "#5e5957", "#423e42", "#2a2730"]), // the withered husk's ash-grey ramp (ELDER_ART.husk, opened up so it reads grey, not black)
  colours: f_({ rim: "#7fb296", rimFar: "#4d6f62", rimHusk: "#b7b2aa", hi: "#c49a68", leafHi: "#a8cc62", leafDeep: "#1d3222", mossHang: "#5f6e4c", mossHangLit: "#8e9c6e", flash: "#f3e6d0",
    seasonDeep: f_({ winter: "#5e7288", summer: "#4d4220", autumn: "#5a1e16", spring: "#2f5a2c" }), snow: "#f4f8ff", crack: "#1a1620", speck: "#140f0c" }),
});
const L = ELDER_LOOK, LT = L.light, NT = L.trunk.length, C_ = L.colours;
let S_ = 32, OX = 0, OY = 0, PU = 32;
const B = { x: 0, y: 0, cf: 1, sf: 0, k: 1, sink: 0 };
const PT = { x: 0, y: 0, d: 0 };
// A body point (f forward, r right, z up) to the screen; PT.d its depth (nearer the viewer larger).
function at(f, r, z) { const wx = B.cf * f - B.sf * r, wy = B.sf * f + B.cf * r, zz = (z - B.sink) * V.lift; PT.x = (B.x + .5) * S_ + OX + wx * PU; PT.y = (B.y + .5) * S_ + OY + (wy * L.tilt - zz) * PU; PT.d = wy; return PT; }
const ground = (x, y) => { PT.x = (x + .5) * S_ + OX; PT.y = (y + .5) * S_ + OY; return PT; };
const J = { lean: 0, sway: 0, walk: 0, gait: 0, bob: 0, t: 0, quiet: false, fv: 1, wither: 0, season: "", husk: false, crown: 0, glow: 0, eat: 0, reach: 0 };
// Palettes: the living bark, or the husk's ash (lit to deep).
const PAL = { bark: L.bark, husk: L.husk };
let P = PAL.bark, RIM = C_.rim;

// ---------------------------------------------------------------- path builders (screen space; ox, oy a shift), one winding each
function segSub(ctx, ax, ay, bx, by, w0, w1, belly, ox, oy) { const dx = bx - ax, dy = by - ay, m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m, ny = dx / m, pm = (w0 + w1) * .5 * belly * 1.05, mx = ax + dx * .45 + ox, my = ay + dy * .45 + oy;
  ctx.moveTo(ax + ox + nx * w0, ay + oy + ny * w0); ctx.quadraticCurveTo(mx + nx * pm, my + ny * pm, bx + ox + nx * w1, by + oy + ny * w1); ctx.lineTo(bx + ox - nx * w1, by + oy - ny * w1); ctx.quadraticCurveTo(mx - nx * pm, my - ny * pm, ax + ox - nx * w0, ay + oy - ny * w0); ctx.closePath(); }
function disc(ctx, x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU, true); }
// A chain: joints (screen), half-widths (pixels), the bellies between (preallocated; written by chainAt).
const CH = { n: 0, x: new Float64Array(16), y: new Float64Array(16), w: new Float64Array(16), b: new Float64Array(16), d: new Float64Array(16) };
function chainAt(i, f, r, z, w, belly) { const p = at(f, r, z); CH.x[i] = p.x; CH.y[i] = p.y; CH.d[i] = p.d; CH.w[i] = w * PU; CH.b[i] = belly; CH.n = i + 1; }
function chainPath(ctx, ox, oy) { const n = CH.n; for (let i = 0; i + 1 < n; i++) segSub(ctx, CH.x[i], CH.y[i], CH.x[i + 1], CH.y[i + 1], CH.w[i], CH.w[i + 1], CH.b[i], ox, oy); for (let i = 0; i < n; i++) disc(ctx, CH.x[i] + ox, CH.y[i] + oy, CH.w[i]); }
// The trunk's levels this draw: centre (screen), half-width (pixels), each edge; and in its own space (forward offset, height, width, depth).
const TX = new Float64Array(NT), TY = new Float64Array(NT), TW = new Float64Array(NT), TLx = new Float64Array(NT), TRx = new Float64Array(NT), TF = new Float64Array(NT), TZ = new Float64Array(NT), TWr = new Float64Array(NT), TDf = new Float64Array(NT);
function trunkPath(ctx, ox, oy) { const top = NT - 1;
  ctx.moveTo(TLx[0] + ox, TY[0] + oy);
  for (let k = 1; k < top; k++) ctx.quadraticCurveTo(TLx[k] + ox, TY[k] + oy, (TLx[k] + TLx[k + 1]) / 2 + ox, (TY[k] + TY[k + 1]) / 2 + oy);
  ctx.quadraticCurveTo(TLx[top] + ox, TY[top] + oy - TW[top] * .5, TX[top] + ox, TY[top] + oy - TW[top] * .9); ctx.quadraticCurveTo(TRx[top] + ox, TY[top] + oy - TW[top] * .5, (TRx[top] + TRx[top - 1]) / 2 + ox, (TY[top] + TY[top - 1]) / 2 + oy);
  for (let k = top - 1; k >= 1; k--) ctx.quadraticCurveTo(TRx[k] + ox, TY[k] + oy, (TRx[k] + TRx[k - 1]) / 2 + ox, (TY[k] + TY[k - 1]) / 2 + oy);
  ctx.lineTo(TRx[0] + ox, TY[0] + oy); ctx.quadraticCurveTo(TX[0] + ox, TY[0] + oy + TW[0] * .45, TLx[0] + ox, TY[0] + oy); ctx.closePath(); }
// A point on the trunk's bark at angle `th` round (0 its front) and level-space height `kz` (a fractional level index); PT.d > 0 faces you.
function barkAt(kf, th, inset) { const k0 = kf < 0 ? 0 : kf > NT - 2 ? NT - 2 : Math.floor(kf), a = kf - k0, f = lerp(TF[k0], TF[k0 + 1], a), z = lerp(TZ[k0], TZ[k0 + 1], a), w = lerp(TWr[k0], TWr[k0 + 1], a) * inset, d = lerp(TDf[k0], TDf[k0 + 1], a) * inset;
  const cf = Math.cos(th), sr = Math.sin(th), p = at(f + d * cf, w * sr, z); PT.d = B.sf * cf + B.cf * sr; return p; }
const levelOfZ = (z) => { const T = L.trunk; for (let k = 0; k < NT - 1; k++) if (z <= T[k + 1][0]) return k + clamp01((z - T[k][0]) / (T[k + 1][0] - T[k][0])); return NT - 1; };

// ---------------------------------------------------------------- shading: a part is its own shape, shaded as one
let SIL = true;
function sil(ctx, build) { const w = Math.max(.8, PU * LT.sil), ox = -LT.x * w * LT.silShift, oy = -LT.y * w * LT.silShift; ctx.beginPath(); build(ctx, ox, oy); ctx.strokeStyle = A.ink; ctx.lineWidth = w * 2; ctx.stroke(); ctx.fillStyle = A.ink; ctx.fill(); }
// The silhouette of the current chain as a fill (its widths grown by the outline, shifted away from the light): cheaper than a stroke.
function silChainAdd(ctx) { const w = Math.max(.8, PU * LT.sil), ox = -LT.x * w * LT.silShift, oy = -LT.y * w * LT.silShift, n = CH.n; for (let i = 0; i + 1 < n; i++) segSub(ctx, CH.x[i], CH.y[i], CH.x[i + 1], CH.y[i + 1], CH.w[i] + w, CH.w[i + 1] + w, CH.b[i], ox, oy); for (let i = 0; i < n; i++) disc(ctx, CH.x[i] + ox, CH.y[i] + oy, CH.w[i] + w); }
function silChain(ctx) { ctx.beginPath(); silChainAdd(ctx); ctx.fillStyle = A.ink; ctx.fill(); }
// The current chain's lit band, added to the path being built (one stroke for many chains).
function lightAdd(ctx) { const n = CH.n; for (let i = 0; i + 1 < n; i++) { const o = (CH.w[i] + CH.w[i + 1]) * .5 * LT.lit; ctx.moveTo(CH.x[i] + LT.x * o, CH.y[i] + LT.y * o); ctx.lineTo(CH.x[i + 1] + LT.x * o, CH.y[i + 1] + LT.y * o); } }
function shifted(ctx, build, r, color) { ctx.beginPath(); build(ctx, LT.x * r, LT.y * r); ctx.fillStyle = color; ctx.fill(); }
// Fill `build` in the ramp from `base`: the rim on its shadow edge, the shadow side stepped back from the light; leaves it clipped.
function shade(ctx, build, base, dark, far, wpx) { const r1 = Math.max(1, PU * LT.rim), ga = ctx.globalAlpha;
  ctx.beginPath(); build(ctx, 0, 0); ctx.fillStyle = base; ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = far ? (J.husk ? RIM : C_.rimFar) : RIM; ctx.globalAlpha = ga * (far ? LT.rimFar : LT.rimA); ctx.fill(); ctx.globalAlpha = ga;
  shifted(ctx, build, r1, dark); shifted(ctx, build, r1 + wpx * LT.shade, base); }
// The lit band down the chain and its knots (round bumps catching the light at each joint), the bark's long grooves down it.
function chainLight(ctx, lit, hi, groove, knots) { const n = CH.n; ctx.lineCap = "round"; ctx.strokeStyle = lit; let wsum = 0; for (let i = 0; i < n; i++) wsum += CH.w[i];
  ctx.lineWidth = Math.max(1, wsum / n * LT.litW); ctx.beginPath(); lightAdd(ctx); ctx.stroke();
  if (groove && PU > 18) { ctx.strokeStyle = groove; ctx.lineWidth = Math.max(.8, PU * .018); ctx.beginPath();
    for (let i = 0; i + 1 < n; i++) { const dx = CH.x[i + 1] - CH.x[i], dy = CH.y[i + 1] - CH.y[i], m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m, ny = dx / m;
      for (let s = -1; s <= 1; s += 2) { const w0 = CH.w[i] * (s < 0 ? .2 : .55), w1 = CH.w[i + 1] * (s < 0 ? .35 : .45), tw = s * (i % 2 ? 1 : -1) * .15; ctx.moveTo(CH.x[i] + nx * w0 * s, CH.y[i] + ny * w0 * s); ctx.quadraticCurveTo(CH.x[i] + dx * .5 + nx * (w0 + w1) * .5 * (s + tw), CH.y[i] + dy * .5 + ny * (w0 + w1) * .5 * (s + tw), CH.x[i + 1] + nx * w1 * s, CH.y[i + 1] + ny * w1 * s); } }
    ctx.stroke(); }
  if (knots && hi) { ctx.fillStyle = hi; ctx.beginPath(); for (let i = 1; i < n - 1; i++) { const r = CH.w[i] * .34; disc(ctx, CH.x[i] + LT.x * CH.w[i] * .42, CH.y[i] + LT.y * CH.w[i] * .42, Math.max(.7, r)); } ctx.fill(); }
}

// ---------------------------------------------------------------- the trunk
function trunkPose() { const T = L.trunk, G = L.gnarl, wk = 1 - J.wither * .1;
  for (let k = 0; k < NT; k++) { const q = T[k], z = q[0] + (k > 0 ? J.bob : 0), f = J.lean * z * z / 14 + J.sway * z / 5 + q[3] + (J.husk ? J.wither * .08 * z * z / 4 : 0), c = at(f, 0, z);
    const hw = Math.sqrt((q[2] * B.cf) ** 2 + (q[1] * B.sf) ** 2) * PU * wk; TX[k] = c.x; TY[k] = c.y; TW[k] = hw; TLx[k] = c.x - hw + G[k][0] * PU; TRx[k] = c.x + hw + G[k][1] * PU; TF[k] = f; TZ[k] = z; TWr[k] = q[1] * wk; TDf[k] = q[2] * wk; } }
// The bark: spiral ridges round the trunk (each a dark groove and a lit lip on its light side, drawn where it faces you, coloured by where
// it lies across the form: lit, middle, shadow), batched into one path per colour.
const RZ = 10; // samples up a ridge
function ridges(ctx) { const n = L.ridges, top = NT - 1, tw = L.twist; ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let band = 0; band < 3; band++) for (let pass = 0; pass < 2; pass++) { // band: 0 lit, 1 middle, 2 shadow; pass: 0 groove, 1 lip
    if (band === 2 && pass === 1) continue;
    ctx.strokeStyle = pass === 0 ? (band === 0 ? P[4] : P[5]) : (band === 0 ? P[0] : P[1]); ctx.lineWidth = Math.max(1, PU * (pass === 0 ? .062 : .034)); ctx.beginPath();
    for (let r = 0; r < n; r++) { let on = false; const th0 = r * TAU / n + (r % 3) * .21;
      for (let i = 0; i <= RZ; i++) { const kf = .25 + (top - .9) * i / RZ, z = lerp(TZ[0], TZ[top], kf / top), th = th0 + tw * z + L.wob * Math.sin(z * 2.3 + r * 1.7), p = barkAt(kf, th, 1), x = p.x + (pass ? LT.x * PU * .05 : 0), y = p.y, d = PT.d;
        const k0 = Math.min(NT - 2, Math.floor(kf)), cx = lerp(TX[k0], TX[k0 + 1], kf - k0), hw = lerp(TW[k0], TW[k0 + 1], kf - k0) || 1, u = (p.x - cx) / hw, bd = u < -.28 ? 0 : u < .34 ? 1 : 2;
        const vis = d > .08 && bd === band && !(pass === 1 && (r * 3 + i) % 6 === 0); // the lip breaks here and there
        if (vis) { if (on) ctx.lineTo(x, y); else { ctx.moveTo(x, y); on = true; } } else on = false; } }
    ctx.stroke(); }
}
function trunk(ctx, glow) {
  if (SIL) { sil(ctx, trunkPath); return; }
  const top = NT - 1, ga = ctx.globalAlpha; shade(ctx, trunkPath, P[3], P[4], false, TW[4] * 2);
  // the key's lit plane down its left, the warm highlight over the chest and shoulders (smooth bands following the form)
  ctx.fillStyle = P[2]; ctx.beginPath(); ctx.moveTo(TLx[0], TY[0]); for (let k = 0; k <= top; k++) ctx.lineTo(lerp(TLx[k], TX[k], .12), TY[k]); for (let k = top; k >= 0; k--) ctx.lineTo(lerp(TLx[k], TX[k], .62 + (k % 2) * .05), TY[k]); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P[1]; ctx.beginPath(); ctx.moveTo(lerp(TLx[3], TX[3], .2), TY[3]); for (let k = 3; k <= top - 1; k++) ctx.lineTo(lerp(TLx[k], TX[k], .16), TY[k]); for (let k = top - 1; k >= 3; k--) ctx.lineTo(lerp(TLx[k], TX[k], k === 3 || k === top - 1 ? .2 : .42), TY[k]); ctx.closePath(); ctx.fill();
  if (!J.husk) { ctx.fillStyle = C_.hi; ctx.globalAlpha = ga * .7; ctx.beginPath(); ctx.moveTo(lerp(TLx[4], TX[4], .22), TY[4]); ctx.lineTo(lerp(TLx[5], TX[5], .18), TY[5]); ctx.lineTo(lerp(TLx[6], TX[6], .26), TY[6]); ctx.lineTo(lerp(TLx[5], TX[5], .34), TY[5]); ctx.closePath(); ctx.fill(); ctx.globalAlpha = ga; }
  // the shadow's deepest plane down the right
  ctx.fillStyle = P[5]; ctx.beginPath(); ctx.moveTo(TRx[0], TY[0]); for (let k = 0; k <= top; k++) ctx.lineTo(lerp(TRx[k], TX[k], .14 + (k % 3) * .04), TY[k]); for (let k = top; k >= 0; k--) ctx.lineTo(TRx[k] - PU * LT.rim * 1.6, TY[k]); ctx.closePath(); ctx.fill();
  ridges(ctx);
  // knots: a dark eye in the bark, its lip lit on the key's side (each where it faces you)
  for (let i = 0; i < L.knots.length; i++) { const q = L.knots[i], p = barkAt(levelOfZ(q[1]), q[0], 1), d = PT.d; if (d < .2) continue; const x = p.x, y = p.y, rx = q[2] * PU * (.35 + .65 * d), ry = q[2] * PU * 1.3;
    ctx.fillStyle = P[4]; ctx.beginPath(); ctx.ellipse(x, y, rx * 1.5, ry * 1.35, 0, 0, TAU); ctx.fill(); ctx.fillStyle = P[5]; ctx.beginPath(); ctx.ellipse(x + rx * .15, y + ry * .1, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = P[1]; ctx.lineWidth = Math.max(1, PU * .025); ctx.beginPath(); ctx.ellipse(x, y, rx * 1.3, ry * 1.2, 0, Math.PI * .95, Math.PI * 1.7); ctx.stroke(); }
  if (J.husk) { // the husk: cracks opening as it withers, the bark splitting away
    ctx.strokeStyle = C_.crack; ctx.lineWidth = Math.max(1, PU * .045); ctx.beginPath(); const nC = 3 + Math.floor(J.wither * 6);
    for (let c = 0; c < nC; c++) { const k = 1 + (c * 5) % (NT - 3), u = ((c * 7) % 10) / 10, x0 = lerp(TLx[k], TRx[k], .15 + u * .7), y0 = TY[k], len = (.4 + J.wither * .8) * PU; ctx.moveTo(x0, y0); ctx.lineTo(x0 + (c % 2 ? .1 : -.12) * PU, y0 - len * .4); ctx.lineTo(x0 + (c % 2 ? -.02 : .05) * PU, y0 - len * .75); ctx.lineTo(x0 + (c % 2 ? .12 : -.08) * PU, y0 - len); } ctx.stroke();
    ctx.restore(); return; }
  // moss on the lit shoulders and the hunch, shelf fungus and rot in the shadow
  ctx.fillStyle = A.moss; ctx.globalAlpha = ga * .8; ctx.beginPath(); for (let m = 0; m < 4; m++) { const k = 5 + (m % 2), x = lerp(TLx[k], TX[k], .1 + m * .12), y = TY[k] - (m % 2) * .05 * PU - .02 * PU; ctx.moveTo(x + .13 * PU, y); ctx.ellipse(x, y, (.14 - m * .015) * PU, .045 * PU, -.3, 0, TAU); } ctx.fill(); ctx.globalAlpha = ga;
  ctx.fillStyle = A.mossLit; ctx.beginPath(); for (let m = 0; m < 2; m++) { const k = 5 + m, x = lerp(TLx[k], TX[k], .12 + m * .12) - .02 * PU, y = TY[k] - .05 * PU; ctx.moveTo(x + .06 * PU, y); ctx.ellipse(x, y, .06 * PU, .022 * PU, -.3, 0, TAU); } ctx.fill();
  ctx.fillStyle = A.rot; ctx.globalAlpha = ga * .7; ctx.beginPath(); for (let m = 0; m < 2; m++) { const k = 2 + m * 3, x = lerp(TRx[k], TX[k], .3), y = TY[k]; ctx.moveTo(x + .1 * PU, y); ctx.ellipse(x, y, .1 * PU, .28 * PU, .15, 0, TAU); } ctx.fill(); ctx.globalAlpha = ga;
  for (let m = 0; m < 3; m++) { const k = 1 + m * 2, x = lerp(TRx[k], TX[k], .06), y = TY[k] + .05 * PU; ctx.fillStyle = A.fungusShade; ctx.beginPath(); ctx.ellipse(x + .03 * PU, y + .03 * PU, .2 * PU, .07 * PU, .12, 0, TAU); ctx.fill(); ctx.fillStyle = A.fungus; ctx.beginPath(); ctx.ellipse(x, y, .18 * PU, .05 * PU, .12, Math.PI, TAU); ctx.fill(); }
  if (J.fv > .02) heartwood(ctx, glow);
  ctx.restore();
  if (J.fv > .1) face(ctx, glow);
}
// The split heartwood in its chest: jagged bark lips curling back from an almond of sap-light (amber going green, white-hot at its core),
// the light spilling over the bark round it (rings, no gradient) and running out along the bark's thin places. Hidden when it turns away.
const HJ = f_([1, .82, 1.05, .9, 1, .78, 1.02, .88]); // the split's ragged edge
function heartPath(ctx, k, dz) { const H = L.heart, kc = levelOfZ(H.z + dz * H.h), n = HJ.length;
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, j = HJ[i % n], s = Math.sin(a), c = Math.cos(a), p = barkAt(levelOfZ(H.z + dz * H.h + c * H.h * k * (i % 2 ? 1 : j)), s * H.ang * k * j, 1.02); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
  ctx.closePath(); return kc; }
function heartwood(ctx, glow) { const ga = ctx.globalAlpha, fade = clamp01(J.fv * 1.5), pulse = J.quiet ? 0 : Math.sin(J.t * 2.1) * .07, g = clamp01(.55 + glow * .45 + pulse);
  const c = barkAt(levelOfZ(L.heart.z), 0, 1), cx = c.x, cy = c.y, R = L.heart.h * PU;
  ctx.fillStyle = A.sap; for (let i = 4; i >= 1; i--) { ctx.globalAlpha = ga * fade * g * .06 * (5 - i); ctx.beginPath(); ctx.ellipse(cx, cy, R * (.5 + i * .34), R * (1 + i * .22), 0, 0, TAU); ctx.fill(); }
  // light running out through the bark's thin places
  ctx.strokeStyle = A.sapDeep; ctx.lineWidth = Math.max(1, PU * .022); ctx.globalAlpha = ga * fade * g * .8; ctx.beginPath();
  for (let v = 0; v < 6; v++) { const s = v < 3 ? -1 : 1, q = v % 3, p0 = barkAt(levelOfZ(L.heart.z + (q - 1) * .35), s * L.heart.ang * .8, 1), x0 = p0.x, y0 = p0.y, p1 = barkAt(levelOfZ(L.heart.z + (q - 1) * .6 + .15), s * (L.heart.ang * 2.2 + q * .12), 1); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + p1.x) / 2, (y0 + p1.y) / 2 - .05 * PU, p1.x, p1.y); }
  ctx.stroke(); ctx.globalAlpha = ga * fade;
  ctx.fillStyle = A.ink; ctx.beginPath(); heartPath(ctx, 1.22, 0); ctx.fill();
  ctx.fillStyle = P[4]; ctx.beginPath(); heartPath(ctx, 1.08, 0); ctx.fill(); // the inner bark of the lips
  ctx.globalAlpha = ga * fade * (.4 + g * .6); ctx.fillStyle = A.sapDeep; ctx.beginPath(); heartPath(ctx, .84, .04); ctx.fill();
  ctx.fillStyle = A.sap; ctx.beginPath(); heartPath(ctx, .64, .08); ctx.fill(); ctx.fillStyle = A.sapGreen; ctx.beginPath(); heartPath(ctx, .42, .12); ctx.fill(); ctx.fillStyle = A.sapHot; ctx.beginPath(); heartPath(ctx, .2, .14); ctx.fill();
  // the lips: the left lit by the key, the right's edge hot with its own light
  ctx.globalAlpha = ga * fade; ctx.lineWidth = Math.max(1, PU * .03); ctx.strokeStyle = P[1]; ctx.beginPath(); for (let i = 0; i <= 4; i++) { const p = barkAt(levelOfZ(L.heart.z + (1 - i / 2) * L.heart.h * 1.1), -L.heart.ang * 1.2 * Math.sin(i / 4 * Math.PI), 1.03); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); } ctx.stroke();
  ctx.globalAlpha = ga * fade * g; ctx.strokeStyle = A.sap; ctx.beginPath(); for (let i = 0; i <= 4; i++) { const p = barkAt(levelOfZ(L.heart.z + (1 - i / 2) * L.heart.h * .95), L.heart.ang * .95 * Math.sin(i / 4 * Math.PI), 1.03); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); } ctx.stroke();
  ctx.globalAlpha = ga; }
// The face, only suggested: a heavy shelf of brow across the bark, lit along its top, the deep shadow under it where two hollow eye-knots
// sit, glowing faintly from far inside; below, a ragged split (dark until it eats, when it opens and the sap-light shows).
function face(ctx, glow) { const F = L.face, ga = ctx.globalAlpha, kz = levelOfZ(F.z), g = (.45 + glow * .55) * (J.husk ? Math.max(0, 1 - J.wither * 2) : 1), fade = clamp01((J.fv - .1) * 1.6), r = F.r * PU;
  ctx.globalAlpha = ga * fade;
  // the brow's shadow band and its lit shelf (across the face, bowed down at the middle: it glowers)
  ctx.fillStyle = P[5]; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const u = i / 8 * 2 - 1, p = barkAt(kz + .12 - (1 - Math.abs(u)) * .08, u * F.ang * 1.9, 1.01); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
  for (let i = 8; i >= 0; i--) { const u = i / 8 * 2 - 1, p = barkAt(kz - .16 + Math.abs(u) * .06, u * F.ang * 1.6, 1.01); ctx.lineTo(p.x, p.y); } ctx.closePath(); ctx.fill();
  ctx.strokeStyle = P[1]; ctx.lineWidth = Math.max(1, PU * .04); ctx.beginPath(); for (let i = 0; i <= 8; i++) { const u = i / 8 * 2 - 1, p = barkAt(kz + .15 - (1 - Math.abs(u)) * .09, u * F.ang * 1.8, 1.02); if (PT.d < .1) continue; if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); } ctx.stroke();
  for (let s = -1; s <= 1; s += 2) { const p = barkAt(kz - .02, s * F.ang, 1), x = p.x, y = p.y, d = PT.d; if (d < .15) continue; const rx = r * (.45 + .55 * d), tilt = s * .25;
    ctx.globalAlpha = ga * fade; ctx.fillStyle = A.ink; ctx.beginPath(); ctx.ellipse(x, y, rx * 1.1, r * .62, tilt, 0, TAU); ctx.fill(); // the hollow
    ctx.strokeStyle = P[3]; ctx.lineWidth = Math.max(.8, PU * .02); ctx.beginPath(); ctx.ellipse(x, y + r * .1, rx * 1.35, r * .85, tilt, Math.PI * .2, Math.PI * .8); ctx.stroke(); // the knot's lower ring
    if (g > .02) { ctx.fillStyle = A.sap; ctx.globalAlpha = ga * fade * g * .25; ctx.beginPath(); ctx.ellipse(x, y, rx * 1.6, r * .9, tilt, 0, TAU); ctx.fill();
      ctx.fillStyle = A.sapDeep; ctx.globalAlpha = ga * fade * g * .9; ctx.beginPath(); ctx.ellipse(x, y + r * .08, rx * .5, r * .26, tilt, 0, TAU); ctx.fill();
      ctx.fillStyle = A.sapHot; ctx.globalAlpha = ga * fade * g; ctx.beginPath(); ctx.arc(x + s * rx * .1, y + r * .08, Math.max(.6, r * .13), 0, TAU); ctx.fill(); } }
  // the mouth: a ragged vertical-ish split low in the face, opening as it eats
  const open = J.eat, km = levelOfZ(F.mouth); if (open < .05) { ctx.globalAlpha = ga; return; } ctx.globalAlpha = ga * fade; ctx.fillStyle = A.ink; ctx.beginPath();
  for (let i = 0; i <= 5; i++) { const u = i / 5 - .5, p = barkAt(km + (i % 2 ? .05 : -.03) + u * u * .3, u * .5, 1.01); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
  for (let i = 5; i >= 0; i--) { const u = i / 5 - .5, p = barkAt(km - .05 - open * .22 * (1 - 4 * u * u) + u * u * .3, u * .5, 1.01); ctx.lineTo(p.x, p.y); } ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.sapDeep; ctx.globalAlpha = ga * fade * open * .8; ctx.fill();
  ctx.globalAlpha = ga; }

// ---------------------------------------------------------------- the limbs
// A root-leg (side -1 left, +1 right): the thigh root and the shin down to the ankle, its foot planted by the gait; the root-toes splayed
// round the foot, gripping down into the ground.
const FT = { f: 0, r: 0, z: 0, lift: 0 };
function footOf(side) { const Lg = L.leg, ph = J.gait + (side > 0 ? 0 : Math.PI), step = J.walk * Math.sin(ph) * Lg.step, lift = J.walk * Math.max(0, Math.cos(ph)) * Lg.lift; FT.f = Lg.ankle[0] + step; FT.r = side * Lg.ankle[1]; FT.z = Lg.ankle[2] + lift; FT.lift = lift; }
function legChain(side) { const Lg = L.leg; footOf(side); chainAt(0, J.lean * .15, side * L.hip.r, L.hip.z + J.bob, Lg.w[0], Lg.belly[0]); chainAt(1, (FT.f + Lg.knee[0]) * .6 + J.lean * .05, side * Lg.knee[1], Lg.knee[2] + FT.lift * .6, Lg.w[1], Lg.belly[1]); chainAt(2, FT.f, FT.r, FT.z, Lg.w[2], 1); }
function toeChain(side, i) { const q = L.toes[i], a = q[0], df = Math.cos(a), dr = side * Math.sin(a), l = q[1], lift = FT.lift;
  chainAt(0, FT.f + df * .08, FT.r + dr * .08, FT.z - .02, q[2] * 1.1, 1.15); chainAt(1, FT.f + df * l * .5, FT.r + dr * l * .5, .1 + lift * .6, q[2] * .7, 1); chainAt(2, FT.f + df * l, FT.r + dr * l, lift * .3 - .04, q[2] * .22, 1); }
function leg(ctx, side, far) {
  legChain(side); if (SIL) silChain(ctx); else { shade(ctx, chainPath, far ? P[4] : P[3], far ? P[5] : P[4], far, CH.w[1] * 2); chainLight(ctx, far ? P[3] : P[2], far ? null : P[1], far ? null : P[5], true); ctx.restore(); }
  const Tn = L.toes.length;
  if (SIL) { ctx.beginPath(); for (let i = 0; i < Tn; i++) { toeChain(side, i); silChainAdd(ctx); } ctx.fillStyle = A.ink; ctx.fill(); return; }
  ctx.beginPath(); for (let i = 0; i < Tn; i++) { toeChain(side, i); chainPath(ctx, 0, 0); } ctx.fillStyle = far ? P[5] : P[4]; ctx.fill();
  ctx.strokeStyle = far ? P[4] : P[2]; ctx.lineWidth = Math.max(1, PU * .03); ctx.beginPath(); for (let i = 0; i < Tn; i++) { toeChain(side, i); lightAdd(ctx); } ctx.stroke();
}
// An arm: the shoulder's burl, the elbow's knot, the wrist, then root-fingers splayed down to the ground (or driven into it: `reach`).
const AJ = { f: 0, r: 0, z: 0 };
function armChain(side, reach) { const Ar = L.arm, swing = J.walk * Math.sin(J.gait + (side > 0 ? Math.PI : 0)) * .25, sz = lerp(TZ[4], TZ[5], .8), kf = levelOfZ(L.shoulder.z), k0 = Math.floor(kf), sf = lerp(TF[k0], TF[k0 + 1], kf - k0);
  chainAt(0, sf, side * L.shoulder.r, L.shoulder.z + J.bob, Ar.w[0], Ar.belly[0]);
  chainAt(1, Ar.elbow[0] + swing * .5 + reach * .45 + J.lean * .4, side * (Ar.elbow[1] - reach * .12), Ar.elbow[2] + J.bob * .5 - reach * .35, Ar.w[1], Ar.belly[1]);
  AJ.f = Ar.wrist[0] + swing + reach * .6 + J.lean * .5; AJ.r = side * (Ar.wrist[1] - reach * .2); AJ.z = Ar.wrist[2] - reach * .72; chainAt(2, AJ.f, AJ.r, AJ.z, Ar.w[2], 1); return sz; }
function fingerChain(side, i, reach) { const q = L.fingers[i], a = side * .45 + q[0], df = Math.cos(a), dr = Math.sin(a), l = q[1] * (1 - reach * .35);
  chainAt(0, AJ.f + df * .05, AJ.r + dr * .05, AJ.z - .06, q[2] * 1.3, 1.1); chainAt(1, AJ.f + df * l * .34, AJ.r + dr * l * .34, Math.max(.06, AJ.z - l * .62), q[2] * .85, 1.15); chainAt(2, AJ.f + df * l * .72, AJ.r + dr * l * .72, Math.max(0, AJ.z - l * 1.5), q[2] * .35, 1); }
function arm(ctx, side, far, reach) {
  armChain(side, reach); const Ar = L.arm;
  if (SIL) silChain(ctx); else { shade(ctx, chainPath, far ? P[4] : P[3], far ? P[5] : P[4], far, CH.w[1] * 2); chainLight(ctx, far ? P[3] : P[2], far ? null : P[1], far ? null : P[5], true);
    // the elbow's burl: a swollen knot, lit on top
    ctx.fillStyle = far ? P[4] : P[2]; ctx.beginPath(); ctx.ellipse(CH.x[1] + LT.x * CH.w[1] * .3, CH.y[1] + LT.y * CH.w[1] * .3, CH.w[1] * .8, CH.w[1] * .6, .4, 0, TAU); ctx.fill();
    ctx.fillStyle = far ? P[5] : P[4]; ctx.beginPath(); ctx.ellipse(CH.x[1] - LT.x * CH.w[1] * .35, CH.y[1] - LT.y * CH.w[1] * .35, CH.w[1] * .35, CH.w[1] * .25, .4, 0, TAU); ctx.fill(); ctx.restore();
    if (!far && !J.husk) { ctx.fillStyle = A.moss; ctx.beginPath(); ctx.ellipse(CH.x[0] + LT.x * CH.w[0] * .45, CH.y[0] + LT.y * CH.w[0] * .55, CH.w[0] * .7, CH.w[0] * .28, -.3, 0, TAU); ctx.fill(); } }
  const Fn = L.fingers.length;
  if (SIL) { ctx.beginPath(); for (let i = 0; i < Fn; i++) { fingerChain(side, i, reach); silChainAdd(ctx); } ctx.fillStyle = A.ink; ctx.fill(); }
  else { ctx.beginPath(); for (let i = 0; i < Fn; i++) { fingerChain(side, i, reach); chainPath(ctx, 0, 0); } ctx.fillStyle = far ? P[5] : P[4]; ctx.fill();
    ctx.strokeStyle = far ? P[4] : P[2]; ctx.lineWidth = Math.max(1, PU * .025); ctx.beginPath(); for (let i = 0; i < Fn; i++) { fingerChain(side, i, reach); lightAdd(ctx); } ctx.stroke(); }
  return Ar; }
// The whip: the right arm unspooled, from the shoulder out along etWhipA to `len` tiles, a travelling wave in it: one tapering root.
function whip(ctx, e, k, lash) {
  const a = Number(e.etWhipA) || 0, len = (lash > .5 ? U.whip.len : U.whip.reach) * k; armChain(1, 0); const sx = CH.x[0], sy = CH.y[0], s0 = CH.w[0];
  const ex = B.x + Math.cos(a) * len, ey = B.y + Math.sin(a) * len, end = ground(ex, ey), endX = end.x, endY = end.y - .2 * PU, mx = (sx + endX) / 2, my = Math.min(sy, endY) - (1.2 - lash) * .9 * PU, w = J.quiet ? 0 : Math.sin(J.t * 9) * .3 * PU, N = 12;
  CH.n = N + 1; CH.x[0] = sx; CH.y[0] = sy; CH.w[0] = s0; CH.b[0] = 1;
  for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t, wv = w * Math.sin(t * Math.PI * 2); CH.x[i] = u * u * sx + 2 * u * t * (mx + wv) + t * t * endX; CH.y[i] = u * u * sy + 2 * u * t * my + t * t * endY; CH.w[i] = (.2 - .17 * t) * PU; CH.b[i] = i % 3 === 1 ? 1.25 : 1; }
  if (SIL) { silChain(ctx); return; }
  shade(ctx, chainPath, P[3], P[4], false, CH.w[2] * 2); chainLight(ctx, P[2], P[1], P[5], true); ctx.restore();
  ctx.fillStyle = A.ink; ctx.beginPath(); for (let i = 2; i < N; i += 2) { const s = i % 4 ? 1 : -1, x = CH.x[i], y = CH.y[i], r = CH.w[i]; ctx.moveTo(x - r * .4, y - s * r * .8); ctx.lineTo(x + r * .2, y - s * r * 2.2); ctx.lineTo(x + r * .5, y - s * r * .7); ctx.closePath(); } ctx.fill(); // thorns
  const ga = ctx.globalAlpha; ctx.fillStyle = A.sap; ctx.globalAlpha = ga * (.4 + lash * .6); ctx.beginPath(); ctx.arc(endX, endY, (.08 + lash * .08) * PU, 0, TAU); ctx.fill(); ctx.globalAlpha = ga;
}

// ---------------------------------------------------------------- the crown
// Each limb's joints this draw (screen x, y, half-width px, depth) in ten slots: 0-3 the limb, 4-5 its fork (from 2), 6-7 a twig off its
// tip, 8-9 a twig off the fork's tip. Leaf masses: x, y, radius, in front, seed.
const NL = L.crown.length, QX = new Float64Array(NL * 10), QY = new Float64Array(NL * 10), QW = new Float64Array(NL * 10), QD = new Float64Array(NL * 10), QF = new Uint8Array(NL);
const NLF = NL * 2, LFX = new Float64Array(NLF), LFY = new Float64Array(NLF), LFR = new Float64Array(NLF), LFF = new Uint8Array(NLF); let NLEAF = 0;
const Bp = { f: 0, r: 0, z: 0 };
function step(l, az, el) { const c = Math.cos(el); Bp.f += l * c * Math.cos(az); Bp.r += l * c * Math.sin(az); Bp.z += l * Math.sin(el); }
function slot(b, j, w) { const p = at(Bp.f, Bp.r, Bp.z), i = b * 10 + j; QX[i] = p.x; QY[i] = p.y; QD[i] = p.d; QW[i] = Math.max(.018, w) * PU; }
const SV = { f: 0, r: 0, z: 0 };
function crownPose() { NLEAF = 0;
  for (let b = 0; b < NL; b++) { const q = L.crown[b], th = q[0], kind = q[5], dead = kind > 0, w0 = q[6], sg = q[2] >= 0 ? 1 : -1;
    const crumble = J.husk ? J.wither * (dead ? .6 : .45) : 0, len = q[4] * 1.1 * (1 + J.crown * .12) * (1 - crumble), sway = J.quiet ? 0 : Math.sin(J.t * .8 + b * 1.3) * (dead ? .02 : .05);
    const el = q[3] + .16 + J.crown * .22 - (J.husk ? J.wither * .45 : 0), az = q[2] + sway, bend = dead ? .34 : .2, kf = levelOfZ(q[1]), k0 = Math.min(NT - 2, Math.floor(kf)), a = kf - k0, ins = .62;
    Bp.f = lerp(TF[k0], TF[k0 + 1], a) + lerp(TDf[k0], TDf[k0 + 1], a) * ins * Math.cos(th); Bp.r = lerp(TWr[k0], TWr[k0 + 1], a) * ins * Math.sin(th); Bp.z = lerp(TZ[k0], TZ[k0 + 1], a);
    slot(b, 0, w0);
    for (let s = 1; s <= 3; s++) { const crook = dead ? (s % 2 ? .32 : -.28) * sg : .08 * s * sg; step(len * (s === 1 ? .38 : s === 2 ? .34 : .28), az + crook, el - bend * (s - 1)); slot(b, s, w0 * (s === 1 ? .7 : s === 2 ? .44 : .16));
      if (s === 2) { SV.f = Bp.f; SV.r = Bp.r; SV.z = Bp.z; } }
    const fa = az + (b % 2 ? .9 : -.9), fe = el - .2;
    // the twig off its tip
    step(len * .16, az + .95 * sg, el - .55); slot(b, 6, w0 * .12); step(len * .12, az + .45 * sg, el - (dead ? 1.1 : .3)); slot(b, 7, w0 * .06);
    // the fork (from joint 2) and its twig
    Bp.f = SV.f; Bp.r = SV.r; Bp.z = SV.z; step(len * .3, fa, fe); slot(b, 4, w0 * .26); step(len * .22, fa + .22 * sg, fe - (dead ? .45 : .15)); slot(b, 5, w0 * .11);
    step(len * .14, fa - .9 * sg, fe - .35); slot(b, 8, w0 * .08); step(len * .1, fa - .4 * sg, fe - (dead ? 1 : .3)); slot(b, 9, w0 * .05);
    const front = Math.max(QD[b * 10 + 2], QD[b * 10 + 3]) > .12; QF[b] = front ? 1 : 0;
    if (!dead) { const keep = J.husk ? 1 - J.wither * 1.8 : 1; if (keep > .05) for (let m = 0; m < (b % 3 === 1 ? 1 : 2); m++) { const i = b * 10 + (m ? 5 : 3), jb = b * 10 + (m ? 4 : 2); LFX[NLEAF] = lerp(QX[jb], QX[i], 1.15); LFY[NLEAF] = lerp(QY[jb], QY[i], 1.15) + .06 * PU; LFR[NLEAF] = L.leafR[m] * (1 + J.crown * .1) * keep * PU; LFF[NLEAF] = front ? 1 : 0; NLEAF++; } }
  }
}
function crown(ctx, front) {
  const D = A.dead, winter = J.season === "winter" && !J.husk;
  for (let b = 0; b < NL; b++) { if ((QF[b] === 1) !== front) continue; const q = L.crown[b], dead = q[5] > 0, i = b * 10;
    const base = J.husk ? P[3] : dead ? (front ? D[1] : D[2]) : (front ? P[2] : P[3]), dark = J.husk ? P[4] : dead ? (front ? D[2] : D[3]) : (front ? P[4] : P[5]), lit = J.husk ? P[1] : dead ? (front ? D[0] : D[1]) : (front ? P[1] : P[2]), hi = J.husk ? P[0] : dead ? D[0] : P[0];
    // the limb (0-1-2-3), then its fork (2-4-5), then the twigs (3-6-7, 5-8-9)
    CH.n = 4; for (let k = 0; k < 4; k++) { CH.x[k] = QX[i + k]; CH.y[k] = QY[i + k]; CH.w[k] = QW[i + k]; CH.b[k] = k === 0 ? 1.15 : 1.05; }
    if (SIL) silChain(ctx); else { ctx.beginPath(); chainPath(ctx, 0, 0); ctx.fillStyle = base; ctx.fill(); // its body, then the shadow side (a band along the edge away from the light) and the lit band: no clip
      let ws = 0; for (let k = 0; k < 4; k++) ws += CH.w[k]; ws /= 4; ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, ws * .7); ctx.beginPath();
      for (let k = 0; k < 3; k++) { const o0 = CH.w[k] * .55, o1 = CH.w[k + 1] * .55; ctx.moveTo(CH.x[k] - LT.x * o0, CH.y[k] - LT.y * o0); ctx.lineTo(CH.x[k + 1] - LT.x * o1, CH.y[k + 1] - LT.y * o1); } ctx.stroke();
      chainLight(ctx, lit, null, null, false); if (winter) snowOn(ctx); }
    // the dead hung with moss: ragged strands from the limb's middle joints, swaying
    if (!SIL && q[5] === 2 && !J.husk) { const ga = ctx.globalAlpha; // (one fill and one stroke for the limb's strands)
      ctx.globalAlpha = ga * (front ? .95 : .5); ctx.fillStyle = C_.mossHang; ctx.beginPath();
      for (let m = 0; m < 7; m++) { const j = i + 1 + (m % 2), u = ((m * 3) % 7) / 7, x = lerp(QX[j], QX[j + 1], u), y = lerp(QY[j], QY[j + 1], u) + QW[j] * .3, len = (.3 + (m * 7 % 5) * .1) * PU, sw = J.quiet ? 0 : Math.sin(J.t * 1.1 + m + b) * .04 * PU, w = Math.max(1, PU * .028);
        ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * .6 + sw, y + len * .5, x + sw * 2, y + len); ctx.lineTo(x + sw * 2 + w * .4, y + len * .8); ctx.quadraticCurveTo(x + w * .4 + sw, y + len * .45, x + w, y); ctx.closePath(); }
      ctx.fill();
      if (front) { ctx.strokeStyle = C_.mossHangLit; ctx.lineWidth = Math.max(.7, PU * .011); ctx.beginPath(); for (let m = 0; m < 7; m++) { const j = i + 1 + (m % 2), u = ((m * 3) % 7) / 7, x = lerp(QX[j], QX[j + 1], u), y = lerp(QY[j], QY[j + 1], u) + QW[j] * .3, len = (.3 + (m * 7 % 5) * .1) * PU, sw = J.quiet ? 0 : Math.sin(J.t * 1.1 + m + b) * .04 * PU, w = Math.max(1, PU * .028);
        ctx.moveTo(x - w * .5, y); ctx.quadraticCurveTo(x - w * .5 + sw, y + len * .35, x - w * .2 + sw * 1.5, y + len * .62); } ctx.stroke(); }
      ctx.globalAlpha = ga; } }
  // the forks and twigs of every limb in this group, batched: the dead's, then the living's (one path each per value)
  for (let dd = 0; dd < 2; dd++) { const base = J.husk ? P[3] : dd ? (front ? D[1] : D[2]) : (front ? P[2] : P[3]), lit = J.husk ? P[1] : dd ? (front ? D[0] : D[1]) : (front ? P[1] : P[2]);
    for (let pass = 0; pass < 3; pass++) { if (SIL && pass) break; if (!SIL && pass === 0) continue; ctx.beginPath();
      for (let b = 0; b < NL; b++) { if ((QF[b] === 1) !== front || (L.crown[b][5] > 0 ? 1 : 0) !== dd) continue; const i = b * 10;
        for (let t = 0; t < 3; t++) { const a = t === 0 ? 2 : t === 1 ? 3 : 5, c = t === 0 ? 4 : t === 1 ? 6 : 8, d = t === 0 ? 5 : t === 1 ? 7 : 9;
          CH.n = 3; CH.x[0] = QX[i + a]; CH.y[0] = QY[i + a]; CH.w[0] = t === 0 ? QW[i + a] * .6 : QW[i + c] * 1.2; CH.x[1] = QX[i + c]; CH.y[1] = QY[i + c]; CH.w[1] = QW[i + c]; CH.x[2] = QX[i + d]; CH.y[2] = QY[i + d]; CH.w[2] = QW[i + d]; CH.b[0] = CH.b[1] = 1;
          if (pass === 0) silChainAdd(ctx); else if (pass === 1) chainPath(ctx, 0, 0); else lightAdd(ctx); } }
      if (pass === 0) { ctx.fillStyle = A.ink; ctx.fill(); } else if (pass === 1) { ctx.fillStyle = base; ctx.fill(); } else { ctx.strokeStyle = lit; ctx.lineWidth = Math.max(1, PU * .022); ctx.stroke(); } } }
}
function snowOn(ctx) { ctx.strokeStyle = C_.snow; ctx.lineWidth = Math.max(1, PU * .03); ctx.beginPath(); for (let k = 0; k + 1 < CH.n; k++) { const o = CH.w[k] * .7; if (k) ctx.lineTo(CH.x[k + 1], CH.y[k + 1] - o); else { ctx.moveTo(CH.x[k], CH.y[k] - o); ctx.lineTo(CH.x[k + 1], CH.y[k + 1] - o); } } ctx.stroke(); }
// The leaf masses of one depth group, painted as clumped foliage: every mass's clumps (ragged-edged) together in one path per value, so
// the canopy reads as one mass: the ink (silhouette), the shadowed body, the middle clumps toward the light, the lit clumps on top, then
// leaf flecks on the lit edges and dark gaps in the shade.
function lobes(ctx, front, scale, sh, upper, ox, oy) { const Lb = L.lobes, Jg = L.jag, nj = Jg.length;
  for (let i = 0; i < NLEAF; i++) { if ((LFF[i] === 1) !== front) continue; const r = LFR[i], cx = LFX[i] + ox, cy = LFY[i] + oy;
    for (let j = 0; j < Lb.length; j++) { const q = Lb[j]; if (q[1] > upper) continue; const rr = q[2] * r * scale, lx = cx + q[0] * r + LT.x * q[2] * r * sh, ly = cy + q[1] * r * .72 + LT.y * q[2] * r * sh, sd = i * 5 + j * 3;
      for (let m = 0; m <= 10; m++) { const a = m / 10 * TAU + sd * .45, k = Jg[(m + sd) % nj], x = lx + Math.cos(a) * rr * k, y = ly + Math.sin(a) * rr * k * .8; if (m) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); } } }
let LBF = true, LBS = 1, LBSH = 0, LBU = 9;
function lobesBuild(ctx, ox, oy) { lobes(ctx, LBF, LBS, LBSH, LBU, ox, oy); }
function leaves(ctx, front) {
  let any = false; for (let i = 0; i < NLEAF; i++) if ((LFF[i] === 1) === front) { any = true; break; } if (!any) return;
  LBF = front; LBS = 1; LBSH = 0; LBU = 9;
  if (SIL) { const w = Math.max(.8, PU * LT.sil); LBS = 1.12; ctx.beginPath(); lobesBuild(ctx, -LT.x * w * LT.silShift, -LT.y * w * LT.silShift); ctx.fillStyle = A.ink; ctx.fill(); LBS = 1; return; }
  const S = J.season && !J.husk ? A.seasons[J.season] : null, deep = J.husk ? P[4] : S ? C_.seasonDeep[J.season] : C_.leafDeep, mid = J.husk ? P[3] : S ? (J.season === "spring" ? A.leaf[0] : S.leaf2) : A.leaf[0], lit = J.husk ? P[2] : S ? S.leaf : A.leaf[1], hi = J.husk ? P[1] : S ? (J.season === "winter" ? C_.snow : S.leaf) : C_.leafHi, ga = ctx.globalAlpha;
  ctx.beginPath(); lobesBuild(ctx, 0, 0); ctx.fillStyle = deep; ctx.fill(); ctx.save();
  LBS = .74; LBSH = .3; LBU = .5; ctx.beginPath(); lobesBuild(ctx, 0, 0); ctx.fillStyle = front ? mid : deep; ctx.globalAlpha = ga * (front ? 1 : .8); ctx.fill(); ctx.globalAlpha = ga;
  LBS = .42; LBSH = .6; LBU = .2; ctx.beginPath(); lobesBuild(ctx, 0, 0); ctx.fillStyle = front ? lit : mid; ctx.fill(); LBU = 9;
  // leaf flecks on the lit clumps, dark gaps in the shade (fixed places per mass), spring's blossom, winter's snow
  ctx.fillStyle = front ? hi : lit; ctx.beginPath();
  for (let i = 0; i < NLEAF; i++) { if ((LFF[i] === 1) !== front) continue; const r = LFR[i], Lb = L.lobes;
    for (let j = 0; j < Lb.length; j++) { const q = Lb[j]; if (q[1] > .2) continue; const cr = q[2] * r, bx = LFX[i] + q[0] * r + LT.x * cr * .55, by = LFY[i] + q[1] * r * .72 + LT.y * cr * .55, s = Math.max(.8, cr * .16);
      { const x = bx + (j % 2 ? cr * .2 : -cr * .1), y = by; ctx.moveTo(x - s * 1.4, y); ctx.lineTo(x, y - s * .6); ctx.lineTo(x + s * 1.4, y); ctx.lineTo(x, y + s * .5); ctx.closePath(); } } }
  ctx.fill();
  if (J.season === "spring" && !J.husk) { ctx.fillStyle = A.seasons.spring.leaf2; ctx.beginPath(); for (let i = 0; i < NLEAF; i++) { const r = LFR[i]; for (let m = 0; m < 5; m++) { const x = LFX[i] + r * Math.cos(m * 1.9 + i) * .6, y = LFY[i] + r * Math.sin(m * 1.9 + i) * .5, s = Math.max(.8, r * .07); ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, TAU); } } ctx.fill(); }
  ctx.restore(); }

// The swarm: a buzzing cloud of small dark specks (seed-husk locusts) round its body, thick near it, thinning out; a few catching light.
function swarm(ctx, front, k) {
  if (!(k > .01)) return; const n = U.swarm.motes * 10, R = U.swarm.r, ga = ctx.globalAlpha, s = Math.max(1.2, PU * .075);
  if (!front) { ctx.fillStyle = A.locust; const cx = (B.x + .5) * S_ + OX, cy = (B.y + .5) * S_ + OY; ctx.beginPath(); // the cloud's dusty haze, so the specks read against any ground
    for (let h = 0; h < 9; h++) { const a = h * 2.4 + (J.quiet ? 0 : J.t * .4), rr = R * (.35 + (h % 3) * .18) * k * PU, rx = R * .32 * k * PU * (1 - (h % 3) * .15), x = cx + Math.cos(a) * rr, y = cy - (1.2 + (h * 7 % 5) * .55) * V.lift * PU + Math.sin(a) * rr * .3; ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, rx * .7, 0, 0, TAU); }
    ctx.globalAlpha = ga * k * .07; ctx.fill(); }
  ctx.fillStyle = C_.speck; ctx.globalAlpha = ga * k; ctx.beginPath();
  for (let i = 0; i < n; i++) { const sp = .5 + (i % 7) * .16, a = i * 2.399 + (J.quiet ? 0 : J.t * sp * (i % 2 ? 1 : -1)), u = ((i * 37) % 101) / 101, rr = (.7 + u * u * (R - .7)) * k, z = 1 + ((i * 53) % 97) / 97 * 3.6 * (1 - u * .5) + (J.quiet ? 0 : Math.sin(J.t * 3 + i) * .25);
    const jx = J.quiet ? 0 : Math.sin(J.t * 29 + i * 1.7) * .05, jy = J.quiet ? 0 : Math.cos(J.t * 31 + i * 2.3) * .05, wx = Math.cos(a) * rr + jx, wy = Math.sin(a) * rr; if ((wy > 0) !== front) continue;
    const x = (B.x + .5 + wx) * S_ + OX, y = (B.y + .5) * S_ + OY + (wy * L.tilt - z * V.lift + jy) * PU, ss = i % 4 ? s : s * 1.7; ctx.rect(x, y, ss, ss * .75); }
  ctx.fill(); ctx.fillStyle = A.locust; ctx.globalAlpha = ga * k * .7; ctx.beginPath();
  for (let i = 0; i < n; i += 6) { const sp = .5 + (i % 7) * .16, a = i * 2.399 + (J.quiet ? 0 : J.t * sp * (i % 2 ? 1 : -1)), u = ((i * 37) % 101) / 101, rr = (.7 + u * u * (R - .7)) * k, z = .5 + ((i * 53) % 97) / 97 * 4 + (J.quiet ? 0 : Math.sin(J.t * 3 + i) * .25), wy = Math.sin(a) * rr; if ((wy > 0) !== front) continue;
    const flick = J.quiet ? 1 : (Math.sin(J.t * 40 + i) > 0 ? 1 : 0); if (!flick) continue; const x = (B.x + .5 + Math.cos(a) * rr) * S_ + OX, y = (B.y + .5) * S_ + OY + (wy * L.tilt - z * V.lift) * PU; ctx.rect(x - s * .5, y - s * .6, s * 1.6, s * .4); }
  ctx.fill(); ctx.globalAlpha = ga; }

// ---------------------------------------------------------------- the body
// Draw the figure at body point (x, y) facing `yaw`: `husk` the withered decoy (wither 0..1), else the living beast from its pose.
function figure(ctx, e, x, y, yaw, husk, wither, portrait) {
  const quiet = J.quiet, t = J.t; B.x = x; B.y = y; B.cf = Math.cos(yaw); B.sf = Math.sin(yaw); B.k = V.scale * (portrait ? .5 : 1); PU = S_ * B.k;
  J.husk = husk; J.wither = husk ? wither : 0; P = husk ? PAL.husk : PAL.bark; RIM = husk ? C_.rimHusk : C_.rim; J.season = husk ? "" : J.season;
  const walk = husk ? 0 : clamp01(Number(e.etWalk) || 0); J.walk = walk; J.gait = (Number(e.etGait) || 0) * Math.PI;
  const reach = husk ? 0 : clamp01(Number(e.etReach) || 0); J.eat = husk ? 0 : clamp01(Number(e.etEat) || 0); J.crown = husk ? 0 : clamp01(Number(e.etCrown) || 0); J.reach = reach;
  J.bob = quiet || husk ? 0 : walk * Math.abs(Math.sin(J.gait)) * .07; J.lean = husk ? .25 + wither * .3 : .32 + walk * .12 + reach * .35 + J.eat * .4; J.sway = quiet || husk ? 0 : Math.sin(t * .7) * .04 + walk * Math.sin(J.gait) * .05;
  J.fv = clamp01((B.sf + .45) / .9);
  const rise = husk ? 1 : Math.max(0, clamp01(Number(e.etRise ?? 1))); B.sink = husk ? wither * .7 : clamp01(Number(e.etSink) || 0) * 1.2 + (1 - rise) * 5.2;
  const glow = husk ? 0 : clamp01(Number(e.etGlow) || 0), arm = husk ? 0 : clamp01(Number(e.etArm) || 0), lash = clamp01(Number(e.etLash) || 0), sw = husk ? 0 : clamp01(Number(e.etSwarm) || 0);
  trunkPose(); crownPose(); const near = B.cf >= 0 ? 1 : -1, far = -near, ga = ctx.globalAlpha, g = ground(x, y), gx = g.x, gy = g.y;
  ctx.fillStyle = "rgba(6,4,10,.34)"; ctx.globalAlpha = ga * (husk ? 1 - wither * .8 : rise); ctx.beginPath(); ctx.ellipse(gx, gy + .05 * S_, 1.7 * PU, .64 * PU, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = ga;
  if (husk && wither > .6) ctx.globalAlpha = ga * clamp01(1 - (wither - .6) / .4); // crumbling away at the end
  swarm(ctx, false, sw);
  const clip = B.sink > .01; if (clip) { ctx.save(); ctx.beginPath(); ctx.rect(gx - 10 * PU, gy - 14 * PU, 20 * PU, 14 * PU + .1 * PU); ctx.clip(); } // rising through (or sinking into) the soil line
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  for (let pass = 0; pass < 2; pass++) { SIL = pass === 0;
    crown(ctx, false); leaves(ctx, false);
    if (far === 1 && arm > .05) whip(ctx, e, arm, lash); else arm_(ctx, far, true, far === -1 ? reach : 0);
    leg(ctx, far, true); trunk(ctx, glow); leg(ctx, near, false);
    if (near === 1 && arm > .05) whip(ctx, e, arm, lash); else arm_(ctx, near, false, near === -1 ? reach : 0);
    crown(ctx, true); leaves(ctx, true); }
  SIL = true;
  if (husk && wither > .15) flakes(ctx, wither);
  if (!husk && (Number(e.hitFlash) || 0) > 0) { ctx.globalAlpha = ga * .35; ctx.fillStyle = C_.flash; ctx.beginPath(); trunkPath(ctx, 0, 0); ctx.fill(); ctx.globalAlpha = ga; } // a blow landing: the bark flashes pale
  if (clip) ctx.restore();
  swarm(ctx, true, sw);
  ctx.globalAlpha = ga;
}
const arm_ = (ctx, side, far, reach) => arm(ctx, side, far, reach);
// The husk crumbling: flakes of bark breaking from it and falling, dust at its foot (by its wither, never the clock).
function flakes(ctx, w) { const ga = ctx.globalAlpha; ctx.fillStyle = P[2];
  for (let i = 0; i < 12; i++) { const s = i / 12 * .7 + .12, k = clamp01((w - s) / .35); if (k <= 0 || k >= 1) continue; const kk = 1 + (i * 5) % (NT - 2), u = ((i * 7) % 10) / 10, x = lerp(TLx[kk], TRx[kk], .1 + u * .8) + (i % 2 ? 1 : -1) * k * .3 * PU, y = TY[kk] + k * k * (TY[0] - TY[kk] + .4 * PU), r = (.06 + (i % 3) * .03) * PU;
    ctx.globalAlpha = ga * (1 - k * .6); ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x - r * .2, y - r * .8); ctx.lineTo(x + r, y - r * .2); ctx.lineTo(x + r * .3, y + r * .7); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = P[1]; ctx.globalAlpha = ga * .35 * w; ctx.beginPath(); ctx.ellipse(TX[0], TY[0] + PU * .85, PU * (.8 + w * .8), PU * .25, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = ga; }
// The husk it leaves behind on Root Passage, and the beast itself (none while it is below the ground).
export function drawElderthorn(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isElderthorn(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), portrait = !("etWalk" in e); J.quiet = quiet || portrait; J.t = J.quiet ? 0 : now / 1000;
  S_ = s; OX = ox; OY = oy;
  ctx.save();
  const H = e.etFx?.husk; if (H?.on && !e.dead) { J.season = ""; figure(ctx, e, H.x, H.y, H.yaw, true, clamp01(H.t / U.passage.husk), false); }
  if (!e.etUnder) { const yaw = Number.isFinite(e.etYaw) ? e.etYaw : portrait ? Math.PI * .4 : (e.facingX < 0 ? Math.PI * .75 : Math.PI * .25);
    const dead = !!e.dead, dk = dead ? clamp01((Number(e.deathSettle) || 0) / 3) : 0; J.season = e.etSeason || "";
    figure(ctx, e, Number(e.x) || 0, Number(e.y) || 0, yaw, dead, dk, portrait);
    if (!dead && (Number(e.etRise ?? 1)) < 1) soilBurst(ctx, e.x, e.y, clamp01(Number(e.etRise)), quiet); }
  ctx.restore(); return true;
}
// Regrowth: the ground heaving and breaking round it as it rises, clods thrown, root tips whipping up out of the soil, dust.
function soilBurst(ctx, x, y, k, quiet) {
  const g = ground(x, y), gx = g.x, gy = g.y, ga = ctx.globalAlpha, R = S_ * (1 + k * .8);
  ctx.fillStyle = A.soil; ctx.globalAlpha = ga * (1 - k * .5); ctx.beginPath(); ctx.ellipse(gx, gy, R * 1.1, R * .42, 0, 0, TAU); ctx.fill(); // the heaved ring of soil
  ctx.strokeStyle = A.soilLit; ctx.lineWidth = Math.max(1, S_ * .05); ctx.beginPath(); ctx.ellipse(gx, gy - S_ * .04, R * 1.05, R * .38, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1, S_ * .04); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .4; ctx.moveTo(gx + Math.cos(a) * R * .3, gy + Math.sin(a) * R * .12); ctx.lineTo(gx + Math.cos(a + .15) * R * .75, gy + Math.sin(a + .15) * R * .3); ctx.lineTo(gx + Math.cos(a) * R * 1.05, gy + Math.sin(a) * R * .4); } ctx.stroke(); // cracks
  // root tips whipping up out of the soil round it
  for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + .2, bx = gx + Math.cos(a) * R * .8, by = gy + Math.sin(a) * R * .32, h = Math.sin(Math.PI * clamp01(k * 1.4 - i * .04)) * S_ * (.5 + (i % 3) * .25), lean = Math.cos(a) * S_ * .25;
    if (h < 1) continue; ctx.fillStyle = A.ink; ctx.beginPath(); ctx.moveTo(bx - S_ * .09, by); ctx.quadraticCurveTo(bx + lean * .3, by - h * .6, bx + lean, by - h); ctx.quadraticCurveTo(bx + lean * .2 + S_ * .02, by - h * .5, bx + S_ * .09, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.bark[2]; ctx.beginPath(); ctx.moveTo(bx - S_ * .05, by); ctx.quadraticCurveTo(bx + lean * .3, by - h * .55, bx + lean * .95, by - h * .95); ctx.quadraticCurveTo(bx + lean * .2, by - h * .5, bx + S_ * .05, by); ctx.closePath(); ctx.fill(); }
  // clods thrown out and falling
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + .3, kk = clamp01(k * 1.3 - (i % 4) * .05), d = (.5 + kk * 1.3) * S_, hgt = Math.sin(Math.PI * kk) * (.6 + (i % 3) * .3) * S_, r = (.07 + (i % 3) * .035) * S_, cx = gx + Math.cos(a) * d, cy = gy + Math.sin(a) * d * .4 - hgt;
    ctx.globalAlpha = ga * (1 - kk * .5); ctx.fillStyle = A.ink; ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, TAU); ctx.fill(); ctx.fillStyle = A.soil; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); ctx.fillStyle = A.soilLit; ctx.beginPath(); ctx.arc(cx - r * .3, cy - r * .3, r * .45, 0, TAU); ctx.fill(); }
  ctx.fillStyle = A.soilLit; ctx.globalAlpha = ga * .25 * (1 - k); ctx.beginPath(); ctx.ellipse(gx, gy - S_ * .4, R * 1.3, R * .6, 0, 0, TAU); ctx.fill(); // dust
  ctx.globalAlpha = ga; void quiet;
}

// ---------------------------------------------------------------- the ground
// A root-vine along ground points (tiles): gnarled and tapering from its base to its tip, arched a little out of the soil it has heaved up
// along its path, barked (a lit top edge, a shadowed underside, rings and splits across it), side rootlets dug into the soil and thorns
// up off it. `state` 2 withers it: ash-grey, cracking, crumbling away from its tip, crumbs falling. `det`: sap-light in its cracks before
// the blast. Screen points in preallocated arrays.
const GX = new Float64Array(64), GY = new Float64Array(64), GW = new Float64Array(64);
const RVP = { living: L.bark, husk: PAL.husk };
function rootVine(ctx, pts, n, thick, state, wither, det, now, quiet) {
  if (n < 2) return; const pal = state === 2 ? RVP.husk : RVP.living, keep = state === 2 ? Math.max(2, Math.ceil(n * (1 - wither * .75))) : n, ga = ctx.globalAlpha, s = S_;
  for (let i = 0; i < keep; i++) { const g = ground(pts[i * 2], pts[i * 2 + 1]), t = i / Math.max(1, n - 1); GW[i] = thick * s * (1 - t * .78) * (i % 4 === 2 ? 1.25 : i % 4 === 0 ? .9 : 1) * .5; GX[i] = g.x; GY[i] = g.y - GW[i] * .7; }
  // the soil heaved along its path: dark clods under it, their lit tops
  if (det) { ctx.strokeStyle = A.sap; ctx.globalAlpha = ga * (quiet ? .3 : .22 + Math.sin(now / 90) * .1); ctx.lineWidth = thick * s * 1.6; ctx.beginPath(); for (let i = 0; i < keep; i++) if (i) ctx.lineTo(GX[i], GY[i]); else ctx.moveTo(GX[i], GY[i]); ctx.stroke(); ctx.globalAlpha = ga; }
  ctx.fillStyle = A.soil; ctx.beginPath(); for (let i = 0; i < keep; i++) { const r = GW[i] * 2.7 + s * .06, oy = GW[i] * .9 + ((i * 5) % 3 - 1) * s * .03; ctx.moveTo(GX[i] + r, GY[i] + oy); ctx.ellipse(GX[i] + ((i * 7) % 3 - 1) * s * .05, GY[i] + oy, r, r * .4, 0, 0, TAU); } ctx.fill();
  ctx.fillStyle = A.soilLit; ctx.beginPath(); for (let i = 0; i < keep; i++) { const r = GW[i] * .4 + s * .02, x = GX[i] + (i % 2 ? GW[i] * 1.9 : -GW[i] * 2.1), y = GY[i] + GW[i] * (i % 3 ? .2 : 1.4); ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * .7, 0, 0, TAU); } ctx.fill();
  // rootlets off its sides, into the soil
  ctx.strokeStyle = A.ink; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath();
  for (let i = 1; i < keep - 1; i += 2) { const dx = GX[i + 1] - GX[i - 1], dy = GY[i + 1] - GY[i - 1], m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m, ny = dx / m, sd = i % 4 === 1 ? 1 : -1, l = GW[i] * 2.6;
    ctx.moveTo(GX[i] + nx * GW[i] * sd * .6, GY[i] + ny * GW[i] * sd * .6 + GW[i] * .4); ctx.quadraticCurveTo(GX[i] + nx * l * sd * .7 + dx / m * l * .3, GY[i] + ny * l * sd * .5 + GW[i], GX[i] + nx * l * sd + dx / m * l * .5, GY[i] + ny * l * sd * .4 + GW[i] * 1.4); }
  ctx.stroke();
  // the vine: ink, its body, the shadowed underside, the lit top edge (one chain of tapering segments)
  CH.n = keep; for (let i = 0; i < keep; i++) { CH.x[i] = GX[i]; CH.y[i] = GY[i]; CH.w[i] = GW[i]; CH.b[i] = i % 4 === 1 ? 1.2 : 1; }
  const o = Math.max(1, s * .035); ctx.fillStyle = A.ink; ctx.beginPath(); for (let i = 0; i + 1 < keep; i++) segSub(ctx, GX[i], GY[i], GX[i + 1], GY[i + 1], GW[i] + o, GW[i + 1] + o, CH.b[i], 0, o * .4); for (let i = 0; i < keep; i++) disc(ctx, GX[i], GY[i] + o * .4, GW[i] + o); ctx.fill();
  ctx.beginPath(); chainPath(ctx, 0, 0); ctx.fillStyle = pal[3]; ctx.fill(); ctx.save(); ctx.clip();
  ctx.beginPath(); chainPath(ctx, 0, -Math.max(1, s * .06)); ctx.fillStyle = pal[2]; ctx.fill(); // the lit top
  ctx.beginPath(); chainPath(ctx, 0, -Math.max(1.5, s * .12)); ctx.fillStyle = pal[3]; ctx.fill();
  ctx.strokeStyle = pal[1]; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); for (let i = 0; i < keep; i++) { const y = GY[i] - GW[i] * .62; if (i) ctx.lineTo(GX[i], y); else ctx.moveTo(GX[i], y); } ctx.stroke();
  // rings and splits across the bark
  ctx.strokeStyle = pal[5]; ctx.lineWidth = Math.max(1, s * .028); ctx.beginPath(); for (let i = 0; i + 1 < keep; i++) { const x = lerp(GX[i], GX[i + 1], .5), y = lerp(GY[i], GY[i + 1], .5), w = lerp(GW[i], GW[i + 1], .5); ctx.moveTo(x - w * .25, y - w * .8); ctx.lineTo(x + w * .15, y + w * .1); ctx.lineTo(x - w * .05, y + w * .8); } ctx.stroke();
  if (state === 2) { ctx.strokeStyle = C_.crack; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); for (let i = 0; i + 1 < keep; i++) { const x = GX[i], y = GY[i], w = GW[i]; ctx.moveTo(x - w * .8, y - w * .3); ctx.lineTo(x - w * .1, y + w * .2 * (i % 2 ? 1 : -1)); ctx.lineTo(x + w * .3 + wither * w, y - w * .2); } ctx.stroke(); }
  if (det) { const pul = quiet ? .7 : .55 + Math.sin(now / 90) * .3; ctx.strokeStyle = A.sap; ctx.globalAlpha = ga * pul; ctx.lineWidth = Math.max(1, s * .045); ctx.beginPath(); for (let i = 0; i + 1 < keep; i++) { const x = lerp(GX[i], GX[i + 1], .5), y = lerp(GY[i], GY[i + 1], .5), w = lerp(GW[i], GW[i + 1], .5); ctx.moveTo(x - w * .25, y - w * .6); ctx.lineTo(x + w * .15, y + w * .1); ctx.lineTo(x - w * .05, y + w * .6); } ctx.stroke(); ctx.globalAlpha = ga; }
  ctx.restore();
  // thorns up off it (ink, a lit edge)
  ctx.fillStyle = A.ink; ctx.beginPath(); for (let i = 1; i < keep; i += 2) { const x = GX[i], y = GY[i] - GW[i] * .8, sd = i % 4 < 2 ? 1 : -1, h = GW[i] * 1.5 + s * .06; ctx.moveTo(x - GW[i] * .45, y + GW[i] * .2); ctx.lineTo(x + sd * h * .55, y - h); ctx.lineTo(x + GW[i] * .45, y + GW[i] * .2); ctx.closePath(); } ctx.fill();
  ctx.strokeStyle = state === 2 ? pal[1] : pal[0]; ctx.lineWidth = Math.max(.8, s * .02); ctx.beginPath(); for (let i = 1; i < keep; i += 2) { const x = GX[i], y = GY[i] - GW[i] * .8, sd = i % 4 < 2 ? 1 : -1, h = GW[i] * 1.5 + s * .06; ctx.moveTo(x - GW[i] * .3, y); ctx.lineTo(x + sd * h * .5, y - h * .92); } ctx.stroke();
  if (det) { ctx.fillStyle = A.sapHot; ctx.globalAlpha = ga * (quiet ? .8 : .6 + Math.sin(now / 70) * .3); ctx.beginPath(); for (let i = 0; i < keep; i += 3) { const r = Math.max(1, GW[i] * .35); ctx.moveTo(GX[i] + r, GY[i]); ctx.arc(GX[i], GY[i], r, 0, TAU); } ctx.fill(); ctx.globalAlpha = ga; }
  // withering: grey crumbs falling away from where it is breaking off
  if (state === 2 && wither > .05) { ctx.fillStyle = pal[2]; ctx.beginPath(); for (let i = 0; i < 8; i++) { const j = Math.min(n - 1, keep - 1 + (i % 3)), g = ground(pts[j * 2], pts[j * 2 + 1]), d = ((i * 7) % 5 - 2) * .12 * s, r = Math.max(1, s * (.04 + (i % 3) * .02)); ctx.moveTo(g.x + d + r, g.y - r); ctx.rect(g.x + d - r, g.y - r - wither * s * .1 * (i % 2), r * 2, r * 1.4); } ctx.fill(); }
}
// A small tree standing on the ground (the grove's, spring's): a real little tree: a tapering, leaning trunk forking into two limbs, a
// crown of clumped foliage (shadowed body, lit clumps toward the light, flecks), grown `k` of the way; `hot` the sap-light rising in it
// before it bursts (cracks glowing, the crown lit from within, a shiver); `fruit` a glowing seed-pod hanging in it.
const TREE = f_({ h: f_([.5, 1.7]), w: .14, crown: f_([.3, .62]), clumps: f_([f_([0, -.5, .55]), f_([-.5, -.2, .48]), f_([.5, -.22, .5]), f_([-.2, .12, .5]), f_([.28, .14, .46]), f_([-.62, .2, .34]), f_([.62, .18, .34])]) });
function clumpPath(ctx, cx, cy, r, scale, sh, upper) { const Cl = TREE.clumps, Jg = L.jag, nj = Jg.length;
  for (let j = 0; j < Cl.length; j++) { const q = Cl[j]; if (q[1] > upper) continue; const rr = q[2] * r * scale, lx = cx + q[0] * r + LT.x * q[2] * r * sh, ly = cy + q[1] * r * .8 + LT.y * q[2] * r * sh;
    for (let m = 0; m <= 10; m++) { const a = m / 10 * TAU + j, kk = Jg[(m + j * 2) % nj], x = lx + Math.cos(a) * rr * kk, y = ly + Math.sin(a) * rr * kk * .82; if (m) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); } }
function sapling(ctx, x, y, k, leafCol, fruit, now, quiet, hot = 0) {
  const g = ground(x, y), s = S_, shiver = quiet || hot <= 0 ? 0 : Math.sin(now / 35) * hot * .04 * s, gx = g.x + shiver, gy = g.y, h = (TREE.h[0] + TREE.h[1] * k) * s, w = TREE.w * s * (.5 + k * .5), lean = .14 * s, ga = ctx.globalAlpha;
  ctx.fillStyle = "rgba(6,4,10,.3)"; ctx.beginPath(); ctx.ellipse(g.x, gy, .7 * s * k + 2, .24 * s * k + 1, 0, 0, TAU); ctx.fill();
  // the trunk and its two limbs (ink, bark, the lit edge), roots flaring at its foot
  const tx = gx + lean, ty = gy - h * .62, lx = tx - h * .22, ly = ty - h * .3, rx = tx + h * .26, ry = ty - h * .26;
  for (let pass = 0; pass < 2; pass++) { const o = pass ? 0 : Math.max(1, s * .04); ctx.fillStyle = pass ? L.bark[3] : A.ink; ctx.beginPath();
    segSub(ctx, gx, gy, tx, ty, w + o, w * .62 + o, 1.05, 0, 0); segSub(ctx, tx, ty, lx, ly, w * .55 + o, w * .2 + o, 1, 0, 0); segSub(ctx, tx, ty, rx, ry, w * .55 + o, w * .22 + o, 1, 0, 0);
    disc(ctx, tx, ty, w * .62 + o); segSub(ctx, gx - w * .6, gy + w * .2, gx - w * 2.2, gy + w * .5, w * .45 + o, w * .1 + o, 1, 0, 0); segSub(ctx, gx + w * .6, gy + w * .2, gx + w * 2.4, gy + w * .4, w * .45 + o, w * .1 + o, 1, 0, 0); ctx.fill(); }
  ctx.strokeStyle = L.bark[1]; ctx.lineWidth = Math.max(1, w * .45); ctx.beginPath(); ctx.moveTo(gx - w * .45, gy - w); ctx.quadraticCurveTo(tx - w * .9, (gy + ty) / 2, tx - w * .35, ty); ctx.lineTo(lx - w * .1, ly + w * .2); ctx.stroke();
  if (hot > 0) { ctx.strokeStyle = A.sap; ctx.globalAlpha = ga * hot; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.moveTo(gx + w * .1, gy - w); ctx.lineTo(gx + lean * .3 - w * .2, gy - h * .3); ctx.lineTo(tx + w * .1, ty + w); ctx.stroke(); ctx.globalAlpha = ga; }
  // its crown
  const r = (TREE.crown[0] + TREE.crown[1] * k) * s, cx = tx + r * .05, cy = ty - h * .26 - r * .15, S = J.season && A.seasons[J.season];
  ctx.fillStyle = A.ink; ctx.beginPath(); clumpPath(ctx, cx + s * .03, cy + s * .04, r, 1.12, 0, 9); ctx.fill();
  ctx.fillStyle = C_.leafDeep; ctx.beginPath(); clumpPath(ctx, cx, cy, r, 1, 0, 9); ctx.fill();
  ctx.fillStyle = leafCol; ctx.beginPath(); clumpPath(ctx, cx, cy, r, .74, .32, .3); ctx.fill();
  ctx.fillStyle = leafCol === A.leaf[0] ? A.leaf[1] : C_.leafHi; ctx.beginPath(); clumpPath(ctx, cx, cy, r, .4, .62, 0); ctx.fill();
  if (hot > 0) { ctx.fillStyle = A.sap; ctx.globalAlpha = ga * hot * .5; ctx.beginPath(); clumpPath(ctx, cx, cy, r, .8, -.2, 9); ctx.fill(); ctx.globalAlpha = ga; }
  void S;
  if (fruit) seedPod(ctx, cx + r * .32, cy + r * .5, s, now, quiet, 0);
}
let PC = 1, PS = 0, PX0 = 0, PY0 = 0; const X = (u, v) => PX0 + u * PC - v * PS, Y = (u, v) => PY0 + u * PS + v * PC; // the pod's own frame
// The glowing seed-pod: a ribbed teardrop husk hanging from its stalk, split down its front on a glowing core of seeds, haloed.
function seedPod(ctx, x, y, s, now, quiet, spin) { const p = quiet ? 1 : .88 + Math.sin(now / 260) * .12, ga = ctx.globalAlpha, h = .26 * s, w = .15 * s, a = spin;
  PC = Math.cos(a); PS = Math.sin(a); PX0 = x; PY0 = y;
  ctx.fillStyle = A.fruit; ctx.globalAlpha = ga * .22 * p; ctx.beginPath(); ctx.arc(x, y, .5 * s * p, 0, TAU); ctx.fill(); ctx.globalAlpha = ga * .3 * p; ctx.beginPath(); ctx.arc(x, y, .3 * s * p, 0, TAU); ctx.fill(); ctx.globalAlpha = ga;
  ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(X(0, -h), Y(0, -h)); ctx.lineTo(X(.04 * s, -h - .14 * s), Y(.04 * s, -h - .14 * s)); ctx.stroke(); // the stalk
  for (let pass = 0; pass < 2; pass++) { const o = pass ? 0 : Math.max(1, s * .035); ctx.fillStyle = pass ? L.bark[2] : A.ink; ctx.beginPath(); ctx.moveTo(X(0, -h - o), Y(0, -h - o)); ctx.quadraticCurveTo(X(w + o, -h * .2), Y(w + o, -h * .2), X(0, h * .9 + o), Y(0, h * .9 + o)); ctx.quadraticCurveTo(X(-w - o, -h * .2), Y(-w - o, -h * .2), X(0, -h - o), Y(0, -h - o)); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = L.bark[1]; ctx.lineWidth = Math.max(1, s * .022); ctx.beginPath(); ctx.moveTo(X(-w * .55, -h * .5), Y(-w * .55, -h * .5)); ctx.quadraticCurveTo(X(-w * .8, h * .1), Y(-w * .8, h * .1), X(-w * .3, h * .6), Y(-w * .3, h * .6)); ctx.stroke(); // a lit rib
  ctx.fillStyle = A.sapDeep; ctx.beginPath(); ctx.moveTo(X(0, -h * .62), Y(0, -h * .62)); ctx.quadraticCurveTo(X(w * .5, 0), Y(w * .5, 0), X(0, h * .6), Y(0, h * .6)); ctx.quadraticCurveTo(X(-w * .4, 0), Y(-w * .4, 0), X(0, -h * .62), Y(0, -h * .62)); ctx.fill(); // the split
  ctx.fillStyle = A.fruit; ctx.globalAlpha = ga * p; ctx.beginPath(); for (let i = 0; i < 3; i++) { const v = (i - 1) * h * .34; ctx.moveTo(X(w * .12, v) + w * .2, Y(w * .12, v)); ctx.arc(X(w * .06, v), Y(w * .06, v), w * .2, 0, TAU); } ctx.fill();
  ctx.fillStyle = A.fruitCore; ctx.beginPath(); ctx.arc(X(w * .02, 0), Y(w * .02, 0), w * .11, 0, TAU); ctx.fill(); ctx.globalAlpha = ga; }
// The season over the whole section (its tint and its weather), under the actors: `k` its strength.
function seasonField(ctx, id, k, t, quiet, w, h) {
  if (!id || !(k > .01)) return; const S = A.seasons[id], ga = ctx.globalAlpha; ctx.globalAlpha = ga * k; ctx.fillStyle = S.tint; ctx.fillRect(0, 0, w * S_, h * S_);
  if (id === "winter") { ctx.fillStyle = "#f2f7ff"; for (let i = 0; i < 60; i++) { const x = ((i * 53.7) % w) + (quiet ? 0 : Math.sin(t * .8 + i) * .4), y = (((i * 31.3) % h) + (quiet ? 0 : t * (.6 + (i % 4) * .15))) % h; ctx.globalAlpha = ga * k * (.5 + (i % 3) * .15); ctx.beginPath(); ctx.arc(x * S_, y * S_, (.04 + (i % 3) * .02) * S_, 0, TAU); ctx.fill(); } }
  else if (id === "summer") { ctx.strokeStyle = S.haze; ctx.lineWidth = Math.max(1, .08 * S_); for (let i = 0; i < 14; i++) { const y = ((i * 2.3) % h) * S_, ph = quiet ? i : t * 1.5 + i; ctx.globalAlpha = ga * k; ctx.beginPath(); for (let x = 0; x <= w; x += 2) ctx.lineTo(x * S_, y + Math.sin(x * .6 + ph) * .15 * S_); ctx.stroke(); } }
  else if (id === "autumn") { for (let i = 0; i < ELDER_SEASONS.autumn.leaves; i++) { const x = (((i * 41.9) % w) + (quiet ? 0 : t * (1.2 + (i % 3) * .3))) % w, y = (((i * 17.7) % h) + (quiet ? 0 : t * (.5 + (i % 5) * .1))) % h, a = quiet ? i : t * 3 + i;
      ctx.globalAlpha = ga * k * .9; ctx.fillStyle = i % 2 ? S.leaf : S.leaf2; ctx.beginPath(); ctx.ellipse(x * S_, y * S_, .1 * S_, .045 * S_, a, 0, TAU); ctx.fill(); } }
  else if (id === "spring") { ctx.fillStyle = S.bloom; for (let i = 0; i < 36; i++) { const x = (((i * 37.1) % w) + (quiet ? 0 : Math.sin(t * .5 + i) * .6)) % w, y = (((i * 23.9) % h) + (quiet ? 0 : t * .3)) % h; ctx.globalAlpha = ga * k * .7; ctx.beginPath(); ctx.ellipse(x * S_, y * S_, .06 * S_, .035 * S_, i, 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = ga;
}
// A root erupting from the soil (the brambles' lanes, the cage's posts): one tapering, gnarled spike from a clod of heaved soil, curving
// (`lean` px at its tip), thorned, lit down its key side; `grey` withering.
function spike(ctx, gx, gy, hgt, w, lean, grey, glow) { const pal = grey ? RVP.husk : RVP.living, kink = w * .6;
  ctx.fillStyle = A.soil; ctx.beginPath(); ctx.ellipse(gx, gy, w * 2.6, w * .9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.soilLit; ctx.beginPath(); ctx.ellipse(gx - w * 1.2, gy - w * .3, w * .8, w * .32, 0, 0, TAU); ctx.ellipse(gx + w * 1.5, gy + w * .1, w * .5, w * .22, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1, w * .35); ctx.beginPath(); for (let i = 0; i < 3; i++) { const sd = i - 1, ex = gx + sd * w * 2.8 + w * .4, ey = gy + (i === 1 ? w * .9 : w * .2); ctx.moveTo(gx + sd * w * .5, gy); ctx.quadraticCurveTo(gx + sd * w * 1.6, gy - w * .3, ex, ey); } ctx.stroke(); // rootlets gripping the soil
  P = pal; RIM = grey ? C_.rimHusk : C_.rim; J.husk = grey; PU = S_;
  chainAt0(0, gx, gy, w, 1.1); chainAt0(1, gx + lean * .15 + kink, gy - hgt * .36, w * .74, 1.15); chainAt0(2, gx + lean * .5 - kink * .7, gy - hgt * .7, w * .46, 1.1); chainAt0(3, gx + lean, gy - hgt, w * .07, 1);
  silChain(ctx); shade(ctx, chainPath, pal[2], pal[4], false, w * 2); chainLight(ctx, pal[1], null, pal[5], false);
  ctx.strokeStyle = pal[5]; ctx.lineWidth = Math.max(1, w * .22); ctx.beginPath(); for (let i = 0; i < 2; i++) { const x = CH.x[i + 1], y = CH.y[i + 1], r = CH.w[i + 1]; ctx.moveTo(x - r * .9, y - r * .3); ctx.lineTo(x + r * .2, y + r * .2); ctx.lineTo(x + r * .9, y - r * .1); } ctx.stroke(); // rings at its knots
  if (glow) { ctx.strokeStyle = A.sap; ctx.lineWidth = Math.max(1, w * .28); ctx.beginPath(); ctx.moveTo(CH.x[0], CH.y[0] - w * .5); ctx.lineTo(CH.x[1] - w * .1, CH.y[1]); ctx.lineTo(CH.x[2] + w * .1, CH.y[2]); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = A.ink; ctx.beginPath(); for (let i = 0; i < 3; i++) { const t = .22 + i * .24, k0 = Math.min(2, Math.floor(t * 3)), a = t * 3 - k0, x = lerp(CH.x[k0], CH.x[k0 + 1], a), y = lerp(CH.y[k0], CH.y[k0 + 1], a), r = lerp(CH.w[k0], CH.w[k0 + 1], a), sd = i % 2 ? 1 : -1; ctx.moveTo(x + sd * r * .6, y + r * .5); ctx.lineTo(x + sd * (r + w * 1.1), y - w * .9); ctx.lineTo(x + sd * r * .6, y - r * .4); ctx.closePath(); } ctx.fill(); // thorns
}
function chainAt0(i, x, y, w, belly) { CH.x[i] = x; CH.y[i] = y; CH.w[i] = w; CH.b[i] = belly; CH.n = i + 1; }
// A burst: 3 and 7 the detonation (splinters flying, sap-fire), 4 a grove tree bursting (splinters and leaves), 5 a bomblet's pop of sap-fire,
// 6 a fruit bursting (golden juice), 1 and 2 soil (clods, dust).
function burstFx(ctx, q, s) { const k = clamp01(q.t / q.total), g = ground(q.x, q.y), gx = g.x, gy = g.y, ga = ctx.globalAlpha, R = q.r * s, fire = q.kind === 3 || q.kind === 7 || q.kind === 5, wood = q.kind === 3 || q.kind === 7 || q.kind === 4;
  if (fire) { ctx.fillStyle = A.sapDeep; ctx.globalAlpha = ga * (1 - k) * .5; ctx.beginPath(); ctx.ellipse(gx, gy, R * (.6 + k * .6), R * .42 * (.6 + k * .6), 0, 0, TAU); ctx.fill();
    for (let j = 0; j < 7; j++) { const a = -Math.PI / 2 + (j - 3) * .42, fl = .7 + ((j * 5) % 3) * .2, hh = R * (.5 + .7 * fl) * (1 - k * .8), bx = gx + (j - 3) * R * .16;
      ctx.globalAlpha = ga * (1 - k); ctx.fillStyle = j % 2 ? A.sap : A.sapDeep; ctx.beginPath(); ctx.moveTo(bx - R * .12, gy); ctx.quadraticCurveTo(bx + Math.cos(a) * hh * .3 - R * .08, gy + Math.sin(a) * hh * .6, bx + Math.cos(a) * hh * .5, gy + Math.sin(a) * hh); ctx.quadraticCurveTo(bx + Math.cos(a) * hh * .3 + R * .08, gy + Math.sin(a) * hh * .6, bx + R * .12, gy); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = A.sapHot; ctx.globalAlpha = ga * (1 - k) * (1 - k); ctx.beginPath(); ctx.ellipse(gx, gy - R * .15, R * .35, R * .2, 0, 0, TAU); ctx.fill(); }
  else if (q.kind === 6) { ctx.fillStyle = A.fruit; for (let j = 0; j < 9; j++) { const a = j * TAU / 9, d = R * (.2 + k * .9); ctx.globalAlpha = ga * (1 - k); ctx.beginPath(); ctx.arc(gx + Math.cos(a) * d, gy + Math.sin(a) * d * .45 - Math.sin(Math.PI * k) * R * .4, Math.max(1, s * .06 * (1 - k * .5)), 0, TAU); ctx.fill(); } ctx.globalAlpha = ga * (1 - k) * .4; ctx.beginPath(); ctx.ellipse(gx, gy, R * .8, R * .35, 0, 0, TAU); ctx.fill(); }
  else if (!wood) { ctx.fillStyle = A.soilLit; ctx.globalAlpha = ga * (1 - k) * .5; ctx.beginPath(); ctx.ellipse(gx, gy, R * (.5 + k * .6), R * .4 * (.5 + k * .6), 0, 0, TAU); ctx.fill();
    for (let j = 0; j < 8; j++) { const a = j * TAU / 8 + q.r, d = R * (.3 + k), r = Math.max(1, s * (.05 + (j % 3) * .025)); ctx.globalAlpha = ga * (1 - k * .7); ctx.fillStyle = j % 2 ? A.soil : A.soilLit; ctx.beginPath(); ctx.arc(gx + Math.cos(a) * d, gy + Math.sin(a) * d * .4 - Math.sin(Math.PI * k) * .6 * s, r, 0, TAU); ctx.fill(); } }
  if (wood) { // splinters: pale-cored shards of wood tumbling out
    for (let j = 0; j < 10; j++) { const a = j * TAU / 10 + q.r * 3, d = R * (.2 + k * 1.1), x = gx + Math.cos(a) * d, y = gy + Math.sin(a) * d * .45 - Math.sin(Math.PI * k) * (.5 + (j % 3) * .25) * s, rot = a + k * (4 + j), l = s * (.12 + (j % 3) * .05), w = Math.max(1, s * .03), c = Math.cos(rot), sn = Math.sin(rot);
      ctx.globalAlpha = ga * (1 - k * .8); ctx.fillStyle = A.ink; ctx.beginPath(); ctx.moveTo(x - c * l - sn * w * 1.6, y - sn * l + c * w * 1.6); ctx.lineTo(x + c * l, y + sn * l); ctx.lineTo(x - c * l + sn * w * 1.6, y - sn * l - c * w * 1.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = j % 2 ? L.bark[0] : L.bark[2]; ctx.beginPath(); ctx.moveTo(x - c * l * .8 - sn * w * .8, y - sn * l * .8 + c * w * .8); ctx.lineTo(x + c * l * .85, y + sn * l * .85); ctx.lineTo(x - c * l * .8 + sn * w * .8, y - sn * l * .8 - c * w * .8); ctx.closePath(); ctx.fill(); }
    if (q.kind === 4) { ctx.fillStyle = A.leaf[1]; for (let j = 0; j < 8; j++) { const a = j * TAU / 8 + .3, d = R * (.3 + k * .9); ctx.globalAlpha = ga * (1 - k); ctx.beginPath(); ctx.ellipse(gx + Math.cos(a) * d, gy + Math.sin(a) * d * .4 - Math.sin(Math.PI * k) * .9 * s, s * .08, s * .035, a + k * 5, 0, TAU); ctx.fill(); } } }
  ctx.globalAlpha = ga; }
export function drawElderthornGround(ctx, e, s, now, opts = null) {
  const Fx = e?.etFx; if (!Fx || e.dead) return false;
  const quiet = !!opts?.quiet, t = quiet ? 0 : now / 1000, W = opts?.width || 32, H = opts?.height || 32; S_ = s; OX = 0; OY = 0; ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; J.season = "";
  const Sn = Fx.season; seasonField(ctx, Sn.on ? Sn.id : "", Sn.on ? Math.min(1, Sn.left / 1.2, (U.season.time - Sn.left) / 1.2 + .15) : 0, t, quiet, W, H);
  // winter's frost on the ground
  for (const q of Fx.frost) { if (!q.on) continue; const g = ground(q.x, q.y), k = clamp01(q.t / .8); ctx.fillStyle = A.seasons.winter.frost; ctx.globalAlpha = k; ctx.beginPath(); ctx.ellipse(g.x, g.y, q.r * S_, q.r * S_ * .62, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, .03 * s); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .2; ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + Math.cos(a) * q.r * .8 * s, g.y + Math.sin(a) * q.r * .5 * s); ctx.stroke(); } ctx.globalAlpha = 1; }
  drawBeastTells(ctx, Fx.marks, "elderthorn", s, now, quiet); // every warning before a blow (beast-tells.ts, the one drawing path)
  // the underground passage: a ripple of soil where it travels (it is not drawn)
  if (e.etUnder) { const g = ground(e.x, e.y); ctx.strokeStyle = A.soilLit; ctx.lineWidth = Math.max(1, .06 * s); for (let i = 0; i < 3; i++) { ctx.globalAlpha = .6 - i * .15; ctx.beginPath(); ctx.ellipse(g.x, g.y, (.6 + i * .45 + (quiet ? 0 : (t * 2) % .45)) * s, (.25 + i * .18) * s, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; }
  // the husk's roots, gripping where it stood: grey, tapering, crumbling as it withers
  if (Fx.husk.on) { const g = ground(Fx.husk.x, Fx.husk.y), w = clamp01(Fx.husk.t / U.passage.husk), pal = RVP.husk; ctx.globalAlpha = 1 - w * .7;
    for (let pass = 0; pass < 2; pass++) { ctx.fillStyle = pass ? pal[2] : A.ink; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + .2, l = (1 + (i % 3) * .2) * s * (1 - w * .5), o = pass ? 0 : Math.max(1, s * .03), ex = g.x + Math.cos(a) * l, ey = g.y + Math.sin(a) * l * .42;
      segSub(ctx, g.x + Math.cos(a) * s * .4, g.y + Math.sin(a) * s * .16, ex, ey, s * .09 + o, s * .02 + o, 1.2, 0, 0); } ctx.fill(); }
    ctx.globalAlpha = 1; }
  // Bramble Rush: the lanes of thorned roots erupting out to the front
  const R = Fx.rush; if (R.on) { const B_ = U.bramble, fade = clamp01(1 - (R.t - (B_.len - B_.from) / B_.speed) / B_.stay);
    ctx.globalAlpha = fade; for (let l = 0; l < B_.lanes; l++) { const c = Math.cos(R.a[l]), sn = Math.sin(R.a[l]); for (let u = B_.from; u <= R.front; u += .55) { const x = R.x + c * u, y = R.y + sn * u, g = ground(x, y), gx = g.x, gy = g.y, hgt = (.45 + ((u * 7.3) % 1) * .45) * s * (R.front - u < 1 ? (R.front - u) : 1) * fade;
        if (hgt > 1) spike(ctx, gx + ((u * 17) % 1 - .5) * .2 * s, gy, hgt, s * (.07 + ((u * 3.1) % 1) * .04), ((u * 13) % 1 - .5) * .35 * s, false, false); } } ctx.globalAlpha = 1; }
  // the tangles: growing after her, standing (a wall), glowing to a blast, withering
  for (const q of Fx.tangles) { if (!q.on) continue; ctx.globalAlpha = q.state === 2 ? clamp01(1.4 - q.wither * 1.4) : 1;
    rootVine(ctx, q.pts, q.n, U.tangle.thick * 1.3, q.state, q.wither, q.det, now, quiet);
    if (q.state === 0) { const g = ground(q.hx, q.hy); ctx.fillStyle = A.soil; ctx.beginPath(); ctx.ellipse(g.x, g.y, .34 * s, .13 * s, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.soilLit; for (let i = 0; i < 4; i++) { const a = i * 1.6 + (quiet ? 0 : now / 200); ctx.beginPath(); ctx.arc(g.x + Math.cos(a) * .22 * s, g.y - .1 * s - Math.abs(Math.sin(a)) * .12 * s, .04 * s, 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = 1; }
  // the cage: a ring of root-posts rising, arched over; shut, a wall; withering
  const c = Fx.cage; if (c.on) { const C = U.cage, n = C.posts, rise = c.state === 0 ? clamp01(1 - c.left / C.close) : 1, k = c.state === 2 ? 1 - c.wither : 1, Rr = (C.r0 + C.r) / 2;
    ctx.globalAlpha = k; for (let i = 0; i < n; i++) { const a = i * TAU / n, x = c.x + Math.cos(a) * Rr, y = c.y + Math.sin(a) * Rr, g = ground(x, y), gx = g.x, gy = g.y, hgt = (.5 + 1.3 * rise) * s * (c.state === 2 ? 1 - c.wither * .5 : 1), lean = -Math.cos(a) * .4 * s * rise;
      spike(ctx, gx, gy, hgt, s * .11, lean, c.state === 2, c.det); } ctx.globalAlpha = 1; }
  // the grove: saplings rising into trees; then a burst (or the fruit thrown)
  for (const q of Fx.trees) { if (!q.on) continue; const Gv = U.grove, k = clamp01(q.t / Gv.grow), hot = q.fruit ? 0 : clamp01((q.t - Gv.grow) / Gv.fuse); ctx.globalAlpha = q.burst ? clamp01(1 - q.fade / (q.fruit ? 1.6 : .4)) : 1;
    sapling(ctx, q.x, q.y, k, q.fruit ? A.leaf[1] : A.leaf[0], q.fruit && !q.burst, now, quiet, hot * hot); ctx.globalAlpha = 1; }
  for (const f of Fx.fruit) { if (!f.on || !f.fly) continue; const k = clamp01(f.t / U.grove.flight), x = lerp(f.x0, f.x1, k), y = lerp(f.y0, f.y1, k), z = 2 + Math.sin(Math.PI * k) * 1.6 - k * 2, g = ground(x, y); seedPod(ctx, g.x, g.y - z * s, s * .8, now, quiet, k * 9); }
  for (const q of Fx.seeds) { if (!q.on) continue; const g = ground(q.x, q.y); ctx.fillStyle = A.ember; ctx.globalAlpha = .35; ctx.beginPath(); ctx.arc(g.x, g.y - .2 * s, .2 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = A.ink; ctx.beginPath(); ctx.ellipse(g.x, g.y - .2 * s, .12 * s, .09 * s, q.a, 0, TAU); ctx.fill(); ctx.fillStyle = A.fungus; ctx.beginPath(); ctx.ellipse(g.x, g.y - .2 * s, .09 * s, .06 * s, q.a, 0, TAU); ctx.fill(); ctx.fillStyle = A.sapHot; ctx.beginPath(); ctx.arc(g.x - .02 * s, g.y - .22 * s, .025 * s, 0, TAU); ctx.fill(); }
  // spring's trees and their glowing seed-pods
  for (const q of Fx.bloom) { if (!q.on || !q.up) continue; const k = clamp01(q.t / .6 - ELDER_SEASONS.spring.lead / .6 + 1); ctx.globalAlpha = q.fade > 0 ? clamp01(1 - q.fade / 1.2) : 1; sapling(ctx, q.x, q.y, Math.max(.3, k), A.seasons.spring.leaf, q.fruit, now, quiet); ctx.globalAlpha = 1; }
  // the bursts
  for (const q of Fx.bursts) if (q.on) burstFx(ctx, q, s);
  ctx.globalAlpha = 1; ctx.restore(); return true;
}
