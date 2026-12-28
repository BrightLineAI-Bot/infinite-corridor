// The Wandering Belfry in the Standard View (reworked 2026-12-27 on Tim's "the Belfry looks pretty bad... make it more mysterious and
// engaging"; made decrepit the same day, v3: "its legs look bad... maybe it's a little overdone"): an eerie, ancient cathedral tower that
// walks. Its masonry blocks come from the shared pose (belfry-rig.ts), each an upright box seen in the view's slant (the sides facing the
// viewer, then its top), back to front: four legs, each one broken column of three dark stones (capital, shaft, base) held apart and
// together by the cold light that lives in the tower (a faint aura down the column, the gaps' light on each lower stone's top and a
// thread across each gap at its near corners); the square nave, grimy, stones fallen out of it, one long crack, its lancets as
// BELFRY_WINDOWS has them (one whole pane bearing the Watcher's sigil, the rest shattered, hollow or filled in with stone) and its
// darkened door-mouth; the open belfry, only its dark showing between the posts (the roof hides the hung bell from this slant); a crooked
// slate spire with slates slipped away. A few motes drift round it. The leg under strain (e.belExposed) burns amber, its binding too; a
// broken leg is a rickety stilt of old timber with its severed strand of light guttering under the stump.
// On the ground (drawBelfryGround): its shadow and footprints, the exposed leg's mark, and every mark before a blow: the toll's ring and
// the rings rolling out, the stones' spots and the fallen stones (its cover blocks), the stamp's growing shadow, the choir's lanes and
// bolts, the inhale's draw, the flail's band, and the dust where things land. Drawing only; nothing here feeds back into the game.
// Scratch records only: no allocation per frame (colour strings precomputed; weathering placed by a fixed hash of the slot and side).
import { BELFRY, isBelfry } from "./belfry.js?v=r1489-52d059c42597";
import { createBelfryPose, belfryPose, BEL_SLOTS, BEL_STRIDE, BEL_MAT, BELFRY_FORM, doorAt } from "./belfry-rig.js?v=r1489-52d059c42597";
import { belfryPoseDefaults } from "./belfry-moves.js?v=r1489-52d059c42597";
import { BELFRY_PARTS } from "./belfry.js?v=r1489-52d059c42597";
import { partAt } from "./part-break.js?v=r1489-52d059c42597";
const RUB = { x: 0, y: 0 };

const TAU = Math.PI * 2;
// An original palette: dark weathered stone, grime and moss; blue-black slate; old timber and iron; verdigris bronze; a cold
// ghost-light in the windows; amber for the cracks of the leg under strain.
export const BELFRY_ART = Object.freeze({
  stone: "#7a766b", dark: "#4f4b43", roof: "#2e353b", timber: "#4a3628", frame: "#5e4632", iron: "#4a4a52",
  bronze: "#4f8676", bronzeHi: "#a7dcc7", bronzeDark: "#1d3731",
  glow: "#bfe2ff", glowHot: "#f2fbff", window: "#0b0e14", door: "#050609", maw: "#2c4a5e", mortar: "rgba(22,20,17,.5)",
  moss: "#455f2e", mossHi: "#6c8a3a", lichen: "#b9b77a", crack: "rgba(14,12,10,.8)", grime: "rgba(18,20,16,.38)",
  strain: "#ffb347", strainHot: "#fff0c8", strainGlow: "rgba(255,170,60,.35)",
  sigil: "#f4f0ff", sigilGlass: "#1d2236", glass: "rgba(200,226,255,.42)", glassEdge: "rgba(235,245,255,.7)", cage: "rgba(9,11,16,.9)",
  shadow: "rgba(8,8,10,.46)", mist: "#c9d8e4", dust: "rgba(190,184,168,.55)", mote: "rgba(214,232,255,.55)", chain: "#2a2a2c", bolt: "#eef6ff", boltGlow: "rgba(200,230,255,.45)", ring: "rgba(166,226,210,.85)",
});
// Its danger marks are the shared ones (monster-pack.ts DANGER), and a hot edge for a mark about to land.
export const BELFRY_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const A = BELFRY_ART, D = BELFRY_DANGER;
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const LV = 16, shades = (hex) => { const m = hexRgb(hex), out = []; for (let k = 0; k < LV; k++) { const l = .38 + .8 * k / (LV - 1); out.push(`rgb(${Math.min(255, Math.round(m[0] * l))},${Math.min(255, Math.round(m[1] * l))},${Math.min(255, Math.round(m[2] * l))})`); } return Object.freeze(out); };
// by BEL_MAT: stone, dark, roof, timber, buttress, frame, iron
const MAT_SHADES = Object.freeze([shades(A.stone), shades(A.dark), shades(A.roof), shades(A.timber), shades(A.stone), shades(A.frame), shades(A.iron)]);
const BRONZE = shades(A.bronze), alphaRamp = (rgb) => Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${rgb},${(i / 10).toFixed(2)})`));
const GLOW_A = alphaRamp("191,226,255"), SEAM_A = alphaRamp("120,205,255"), SEAMHOT_A = alphaRamp("225,246,255"), SIGIL_A = alphaRamp("244,240,255"), STRAIN_A = alphaRamp("255,179,71"), MOTE_A = alphaRamp("214,232,255");
// The view: a height lifts a point up the screen by `lift` of itself (the Standard View's oblique slant); light from the north-west, above.
// `motes`: how many dust motes drift round it (a fixed count); `mist`: the cold mist's wisps round its feet.
// The hung bell is not drawn in this view (2026-12-27, v3: Tim, "it looks like it's sticking out the side... we don't necessarily need to
// see the bell"): from the view's slant the cage's roof hides it, so the cage shows only its dark and, as it tolls, a cold shimmer;
// loose on its chain (the Kneeling Tower) it is drawn. `seam`: the light between a leg's stones (its share at rest, and with the windows').
export const BELFRY_VIEW = Object.freeze({ lift: .55, portrait: .3, behind: .5, course: .6, light: Object.freeze([-.45, -.35, .82]),
  motes: 6, mist: 5, strainPulse: BELFRY.expose.pulse, seam: Object.freeze({ rest: .55, glow: .4, aura: .2, core: .7, auraW: 1.25 /* tiles across the faint aura round a leg */ }) });
// Its windows (2026-12-27, v3: "decrepit... the windows broken or not even filled in; one window that has the Watcher sigil that isn't
// broken"), by side (forward, back, right, left as SIDE) then tier (lower, upper) then place (left, right): exactly one intact pane bearing
// the Watcher's sigil (the front's upper left, where she meets it), the rest shattered (jagged glass left in the frame), hollow (no glass
// at all, only the cold light deep inside) or filled in with rough stone. The front's lower tier is the door.
export const BELFRY_WINDOW = Object.freeze({ sigil: 0, shattered: 1, hollow: 2, bricked: 3 });
const W_ = BELFRY_WINDOW;
export const BELFRY_WINDOWS = Object.freeze([-1, -1, W_.sigil, W_.shattered, W_.hollow, W_.shattered, W_.bricked, W_.hollow,
  W_.shattered, W_.hollow, W_.hollow, W_.shattered, W_.hollow, W_.bricked, W_.shattered, W_.hollow]);
const ZK = BELFRY_VIEW.lift, LIGHT = (() => { const [x, y, z] = BELFRY_VIEW.light, m = Math.hypot(x, y, z); return [x / m, y / m, z / m]; })();
const level = (k) => Math.max(0, Math.min(LV - 1, Math.round(k * (LV - 1))));
const ramp = (R, k) => R[Math.max(0, Math.min(10, Math.round(k * 10)))];
// a fixed hash (0..1) of two small integers: where moss, lichen and cracks sit on a face (the same every frame)
const fx = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---------------------------------------------------------------- scratch
const POSE = createBelfryPose(), SX = { x: 0, y: 0 }, ORDER = new Int8Array(BEL_SLOTS + 1), KEY = new Float64Array(BEL_SLOTS + 1), C8 = new Float64Array(16), DOOR = { x: 0, y: 0, z: 0 };
let S_ = 48, OX = 0, OY = 0, T_ = 0, REDUCE = false;
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (y + .1 - z * ZK) * S_ + OY; return SX; }

// ---------------------------------------------------------------- the body
export function drawBelfry(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isBelfry(e)) return false;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), t = reduce ? 0 : now / 1000, portrait = !Number.isFinite(e.belYaw);
  const alpha = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1) * (e.dead ? .92 : 1) * (Number(e.belOver) > 0 ? BELFRY_VIEW.behind + (1 - BELFRY_VIEW.behind) * (1 - Number(e.belOver)) : 1); if (!(alpha > .01)) return false;
  const src = portrait ? PORTRAIT_SRC(e) : e; S_ = s; OX = ox; OY = oy; T_ = t; REDUCE = reduce; belfryPose(src, t, POSE, portrait ? BELFRY_VIEW.portrait : 1);
  ctx.save(); ctx.globalAlpha *= alpha;
  const lw = Math.max(1, s * .02 * POSE.scale), B = POSE.b;
  // the draw order: by depth (south nearer); the legs first, each whole (its binding, then its stones bottom up: its capital sits under the
  // nave, which hides its top, and from this slant no leg's lower stones ever reach up over the nave's face), then the rest; the cage's
  // posts after the nave and ledge (its dark between them), the roof and spire last; the bell only once loose on its chain
  let n = 0; for (let i = 12; i < BEL_SLOTS; i++) { if (!POSE.on[i]) continue; const o = i * BEL_STRIDE; ORDER[n] = i; KEY[n] = B[o + 1] + B[o + 2] * .05 + (i >= 18 && i <= 19 ? 5 : i >= 14 && i <= 17 ? 3 : 0); n++; }
  for (let l = 0; l < 4; l++) { if (!POSE.on[l * 3 + 1]) continue; const o = (l * 3 + 1) * BEL_STRIDE; ORDER[n] = 100 + l; KEY[n] = B[o + 1] - 1e6; n++; }
  if (POSE.bell.chain) { ORDER[n] = -1; KEY[n] = POSE.bell.y + .3; n++; }
  for (let i = 1; i < n; i++) { const k = KEY[i], v = ORDER[i]; let j = i - 1; while (j >= 0 && KEY[j] > k) { KEY[j + 1] = KEY[j]; ORDER[j + 1] = ORDER[j]; j--; } KEY[j + 1] = k; ORDER[j + 1] = v; }
  const glow = POSE.glow, flare = Math.max(0, glow - .35) / .65, flick = reduce ? 1 : .82 + .18 * Math.sin(t * 7 + Math.sin(t * 2.3) * 2);
  const strain = POSE.exposed >= 0 ? POSE.exposeK * (reduce ? .9 : .7 + .3 * Math.sin(t * BELFRY_VIEW.strainPulse * TAU)) : 0, tolled = Math.min(1, Math.abs(Number(src.belSwing) || 0) * 1.4);
  for (let k = 0; k < n; k++) { const i = ORDER[k]; if (i < 0) { drawBell(ctx, lw); continue; }
    if (i >= 100) { drawLeg(ctx, i - 100, lw, (.35 + .65 * glow) * flick, i - 100 === POSE.exposed ? strain : 0); continue; }
    drawBox(ctx, i, lw, i === 12 ? glow * flick : 0, flare, 0, 0);
    if (i === 13) cage(ctx, tolled, flick); }
  if (glow > .5 && !reduce) { const g = Math.max(0, (glow - .5) * 2); ctx.globalAlpha *= .3 * g; ctx.fillStyle = A.glowHot; const P = scr(POSE.x, POSE.y, POSE.base + 1.6); ctx.beginPath(); ctx.ellipse(P.x, P.y, s * 2.4, s * 1.6, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= .3 * g; }
  if (!reduce && !portrait && !e.dead) motes(ctx, s);
  ctx.restore(); return true;
}
const PORT = { kind: "belfry", x: 0, y: 0, ...belfryPoseDefaults(), belYaw: Math.PI * .62, belGlow: .5 };
const PORTRAIT_SRC = (e) => { PORT.x = Number(e.x) || 0; PORT.y = Number(e.y) || 0; return PORT; };

// One block: its four corners at the bottom and top (C8: x, y pairs on screen; the top tapered, the spire's crooked), its sides facing
// the viewer, then its top. The nave (slot 12) carries its windows and door on the faces drawn; a stilt (BEL_MAT.frame) is a lattice.
const SIDE = new Int8Array([1, 0, -1, 0, 0, 1, 0, -1]); // forward, back, right, left as (sf, sr)
function drawBox(ctx, i, lw, glow, flare, strain, seam) {
  const B = POSE.b, o = i * BEL_STRIDE, cx = B[o], cy = B[o + 1], cz = B[o + 2], c = B[o + 3], sn = B[o + 4], hf = B[o + 5], hr = B[o + 6], hu = B[o + 7], tp = 1 - B[o + 8], mat = B[o + 9] | 0, SH = MAT_SHADES[mat], crook = B[o + 10];
  if (mat === BEL_MAT.frame) { stilt(ctx, cx, cy, cz, c, sn, hf, hu, lw); return; }
  for (let k = 0; k < 4; k++) { const sf = k === 0 || k === 3 ? -1 : 1, sr = k < 2 ? -1 : 1;
    let P = scr(cx + c * sf * hf - sn * sr * hr, cy + sn * sf * hf + c * sr * hr, cz - hu); C8[k * 2] = P.x; C8[k * 2 + 1] = P.y;
    P = scr(cx + (c * sf * hf - sn * sr * hr) * tp - sn * crook, cy + (sn * sf * hf + c * sr * hr) * tp + c * crook, cz + hu); C8[8 + k * 2] = P.x; C8[8 + k * 2 + 1] = P.y; }
  const stone = mat === BEL_MAT.stone || mat === BEL_MAT.dark || mat === BEL_MAT.buttress, spire = B[o + 8] > .5;
  // corners 0 (-f,-r), 1 (+f,-r), 2 (+f,+r), 3 (-f,+r); a side is the edge between two corners
  for (let sd = 0; sd < 4; sd++) { const sf = SIDE[sd * 2], sr = SIDE[sd * 2 + 1], nx = c * sf - sn * sr, ny = sn * sf + c * sr; if (ny <= .02) continue; // only the sides facing the viewer
    const a = sf > 0 ? 1 : sf < 0 ? 3 : sr > 0 ? 2 : 0, b = sf > 0 ? 2 : sf < 0 ? 0 : sr > 0 ? 3 : 1, up = spire ? .8 : .3, lit = .35 + .65 * Math.max(0, Math.min(1, (nx * LIGHT[0] + ny * LIGHT[1]) * (spire ? 1.6 : 1) + up * LIGHT[2]));
    ctx.fillStyle = SH[level(lit * .85)]; ctx.beginPath(); ctx.moveTo(C8[a * 2], C8[a * 2 + 1]); ctx.lineTo(C8[b * 2], C8[b * 2 + 1]); ctx.lineTo(C8[8 + b * 2], C8[8 + b * 2 + 1]); ctx.lineTo(C8[8 + a * 2], C8[8 + a * 2 + 1]); ctx.closePath(); ctx.fill();
    if (i === 12) { courses(ctx, a, b, hu, lw, sd); weather(ctx, i, sd, a, b, hu, lw); }
    else if (i < 12 && stone && hu > .25) legStone(ctx, i, sd, a, b, lw);
    if (seam > .01) { quad(ctx, a, b, 0, 1, .8, 1); ctx.fillStyle = ramp(strain > .3 ? STRAIN_A : GLOW_A, seam * .35); ctx.fill(); } // the light from the gap above spilling down its face
    if (mat === BEL_MAT.roof) slates(ctx, a, b, lw);
    ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .8; ctx.beginPath(); ctx.moveTo(C8[a * 2], C8[a * 2 + 1]); ctx.lineTo(C8[b * 2], C8[b * 2 + 1]); ctx.lineTo(C8[8 + b * 2], C8[8 + b * 2 + 1]); ctx.lineTo(C8[8 + a * 2], C8[8 + a * 2 + 1]); ctx.closePath(); ctx.stroke();
    if (i === 12) naveFace(ctx, a, b, sd, sf, glow, flare, lw);
    if (strain > .02) strainCracks(ctx, i, sd, a, b, strain, lw); }
  // the top
  ctx.fillStyle = SH[level(mat === BEL_MAT.roof ? .62 : i < 12 ? .5 : .72)]; ctx.beginPath(); ctx.moveTo(C8[8], C8[9]); ctx.lineTo(C8[10], C8[11]); ctx.lineTo(C8[12], C8[13]); ctx.lineTo(C8[14], C8[15]); ctx.closePath(); ctx.fill(); ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .8; ctx.stroke();
  if (i === 13) { ctx.fillStyle = "rgba(6,7,10,.62)"; ctx.beginPath(); for (let k = 0; k < 4; k++) { const j = (k + 2) % 4, x = C8[8 + k * 2] + (C8[8 + j * 2] - C8[8 + k * 2]) * .1, y = C8[9 + k * 2] + (C8[9 + j * 2] - C8[9 + k * 2]) * .1; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); ctx.fill(); } // the belfry's floor in its own dark
  if (seam > .01) { const hot = strain > .3; ctx.fillStyle = ramp(hot ? STRAIN_A : SEAM_A, seam * (hot ? 1 : .45)); ctx.beginPath(); ctx.moveTo(C8[8], C8[9]); ctx.lineTo(C8[10], C8[11]); ctx.lineTo(C8[12], C8[13]); ctx.lineTo(C8[14], C8[15]); ctx.closePath(); ctx.fill(); // its top lit by the binding's light in the gap
    ctx.strokeStyle = hot ? A.strainHot : ramp(SEAMHOT_A, Math.min(1, seam * 1.5)); ctx.lineWidth = lw * 1.2; ctx.beginPath(); // and its near top edges burning with it
    for (let sd = 0; sd < 4; sd++) { const sf = SIDE[sd * 2], sr = SIDE[sd * 2 + 1]; if (sn * sf + c * sr <= .02) continue; const a = sf > 0 ? 1 : sf < 0 ? 3 : sr > 0 ? 2 : 0, b = sf > 0 ? 2 : sf < 0 ? 0 : sr > 0 ? 3 : 1; ctx.moveTo(C8[8 + a * 2], C8[9 + a * 2]); ctx.lineTo(C8[8 + b * 2], C8[9 + b * 2]); }
    ctx.stroke(); }
  if (mat === BEL_MAT.iron) { ctx.strokeStyle = "#5a5a62"; ctx.lineWidth = lw; ctx.stroke(); }
  if (spire) { const P = scr(cx - sn * crook, cy + c * crook, cz + hu + hf * .2); ctx.strokeStyle = SH[level(.9)]; ctx.lineWidth = lw; ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.moveTo(C8[k * 2], C8[k * 2 + 1]); ctx.lineTo(C8[8 + k * 2], C8[8 + k * 2 + 1]); } ctx.stroke(); // the spire's hips
    // its finial: a bent iron rod, snapped, leaning further than the spire
    const x0 = P.x, y0 = P.y; ctx.strokeStyle = A.iron; ctx.lineWidth = Math.max(1.2, lw * 1.4); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + S_ * .04, y0 - S_ * .18, x0 + S_ * .14, y0 - S_ * .3); ctx.stroke(); }
}
// The courses of dressed stone: a faint mortar line every `course` tiles up a side, a joint or two staggered between.
function courses(ctx, a, b, hu, lw, sd) {
  const n = Math.min(6, Math.floor(hu * 2 / BELFRY_VIEW.course)); if (n < 1) return; ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .5; ctx.beginPath();
  for (let k = 1; k <= n; k++) { const v = k / (n + 1); let P = facePt(a, b, 0, v); ctx.moveTo(P.x, P.y); P = facePt(a, b, 1, v); ctx.lineTo(P.x, P.y);
    if (k < n) { const u = (k + sd) % 2 ? .35 : .65; P = facePt(a, b, u, v); ctx.moveTo(P.x, P.y); P = facePt(a, b, u, (k + 1) / (n + 1)); ctx.lineTo(P.x, P.y); } }
  ctx.stroke();
}
// Weathering on the nave's side: grime gathered low, a moss drip or two from its top edge, stones fallen out of the wall (dark recesses
// with a lit lower lip) and a long crack (placed by a fixed hash, kept off the windows' columns).
function weather(ctx, i, sd, a, b, hu, lw) {
  quad(ctx, a, b, 0, 1, 0, .32); ctx.fillStyle = A.grime; ctx.fill(); // grime low on the face
  ctx.fillStyle = A.moss; ctx.globalAlpha *= .8; for (let k = 0; k < 2; k++) { const u = k ? .52 + .1 * fx(i, sd + 3) : .02 + .06 * fx(i + 1, sd), d = .08 + .14 * fx(i + k, sd * 5 + 1); let P = facePt(a, b, u, 1); ctx.beginPath(); ctx.moveTo(P.x, P.y); P = facePt(a, b, u + .05, 1 - d); const mx = P.x, my = P.y; P = facePt(a, b, u + .1, 1); ctx.quadraticCurveTo(mx, my + (my - P.y) * .4, P.x, P.y); ctx.closePath(); ctx.fill(); } ctx.globalAlpha /= .8;
  for (let k = 0; k < 3; k++) { const u = (k === 0 ? .02 : k === 1 ? .9 : .44) + .03 * fx(i + k, sd + 5), v = .12 + .7 * fx(i * 5 + k, sd + 7), w = .06, h = .07; // a stone fallen out
    quad(ctx, a, b, u, u + w, v, v + h); ctx.fillStyle = "rgba(10,10,12,.78)"; ctx.fill(); const P = facePt(a, b, u, v), Q = facePt(a, b, u + w, v); ctx.strokeStyle = MAT_SHADES[0][12]; ctx.lineWidth = lw * .8; ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); }
  ctx.strokeStyle = A.crack; ctx.lineWidth = lw * .9; ctx.beginPath(); let u = fx(i, sd + 17) > .5 ? .47 : .97, v = 1; let P = facePt(a, b, u, v); ctx.moveTo(P.x, P.y);
  for (let k = 0; k < 6; k++) { u += (fx(i + k, sd + 23) - .5) * .08; v -= .12 + .05 * fx(k, i); P = facePt(a, b, Math.max(0, Math.min(1, u)), Math.max(0, v)); ctx.lineTo(P.x, P.y); } ctx.stroke();
  void hu;
}
// A leg's stone: one course joint and a chipped edge, nothing growing on it (it is the tower's own bones, not its walls).
function legStone(ctx, i, sd, a, b, lw) {
  ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .6; ctx.beginPath(); const v = .45 + .15 * fx(i, sd); let P = facePt(a, b, 0, v); ctx.moveTo(P.x, P.y); P = facePt(a, b, 1, v); ctx.lineTo(P.x, P.y); ctx.stroke();
  const u = fx(i + 2, sd) > .5 ? .86 : 0; quad(ctx, a, b, u, u + .14, .86, 1); ctx.fillStyle = "rgba(10,10,12,.5)"; ctx.fill(); // a chipped corner
}
// The cracks of the leg under strain: a branching seam down the face, burning amber, pulsing (a wide soft stroke under a thin hot one).
function strainCracks(ctx, i, sd, a, b, k, lw) {
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? A.strainHot : ramp(STRAIN_A, .5 * k); ctx.lineWidth = pass ? lw * .9 : lw * 4; ctx.globalAlpha *= pass ? Math.min(1, k * 1.2) : 1; ctx.beginPath();
    let u = .3 + .4 * fx(i, sd + 31), v = 1; let P = facePt(a, b, u, v); ctx.moveTo(P.x, P.y);
    for (let q = 0; q < 7; q++) { u += (fx(i + q, sd + 41) - .5) * .16; v -= .14; P = facePt(a, b, Math.max(.06, Math.min(.94, u)), Math.max(0, v)); ctx.lineTo(P.x, P.y);
      if (q === 2 || q === 4) { const bx = P.x, by = P.y, du = (fx(q, i + sd) > .5 ? 1 : -1) * (.18 + .1 * fx(i, q)); P = facePt(a, b, Math.max(.04, Math.min(.96, u + du)), Math.max(0, v - .12)); ctx.lineTo(P.x, P.y); P = facePt(a, b, Math.max(.04, Math.min(.96, u + du * 1.6)), Math.max(0, v - .2)); ctx.lineTo(P.x, P.y); ctx.moveTo(bx, by); } } // a branch
    ctx.stroke(); if (pass) ctx.globalAlpha /= Math.min(1, k * 1.2); }
}
// Slate courses on the spire: thin dark bands across each face toward the tip.
function slates(ctx, a, b, lw) { ctx.strokeStyle = "rgba(8,10,14,.45)"; ctx.lineWidth = lw * .6; ctx.beginPath(); for (let k = 1; k < 6; k++) { const v = k / 6; let P = facePt(a, b, 0, v); ctx.moveTo(P.x, P.y); P = facePt(a, b, 1, v); ctx.lineTo(P.x, P.y); } ctx.stroke();
  // slates slipped away: a dark hole or two with a bare rafter across
  for (let k = 0; k < 2; k++) { const u = .18 + .5 * fx(a * 3 + k, b + 9), v = .12 + .3 * fx(b * 5 + k, a + 2); quad(ctx, a, b, u, u + .16, v, v + .13); ctx.fillStyle = A.cage; ctx.fill();
    const P = facePt(a, b, u - .02, v + .06), Q = facePt(a, b, u + .18, v + .07); ctx.strokeStyle = A.timber; ctx.lineWidth = lw * 1.1; ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); } }
// A point on side (a, b) of the current box: u along it, v up it (0..1).
const FP = { x: 0, y: 0 };
function facePt(a, b, u, v) { const x0 = C8[a * 2] + (C8[b * 2] - C8[a * 2]) * u, y0 = C8[a * 2 + 1] + (C8[b * 2 + 1] - C8[a * 2 + 1]) * u, x1 = C8[8 + a * 2] + (C8[8 + b * 2] - C8[8 + a * 2]) * u, y1 = C8[8 + a * 2 + 1] + (C8[8 + b * 2 + 1] - C8[8 + a * 2 + 1]) * u; FP.x = x0 + (x1 - x0) * v; FP.y = y0 + (y1 - y0) * v; return FP; }
function quad(ctx, a, b, u0, u1, v0, v1) { ctx.beginPath(); let P = facePt(a, b, u0, v0); ctx.moveTo(P.x, P.y); P = facePt(a, b, u1, v0); ctx.lineTo(P.x, P.y); P = facePt(a, b, u1, v1); ctx.lineTo(P.x, P.y); P = facePt(a, b, u0, v1); ctx.lineTo(P.x, P.y); ctx.closePath(); }
// A gothic lancet on side (a, b): straight jambs to v1, then two curves meeting in a point `peak` of its height above.
function lancet(ctx, a, b, u0, u1, v0, v1, peak = .42) {
  ctx.beginPath(); let P = facePt(a, b, u0, v0); ctx.moveTo(P.x, P.y); P = facePt(a, b, u1, v0); ctx.lineTo(P.x, P.y); P = facePt(a, b, u1, v1); ctx.lineTo(P.x, P.y);
  const um = (u0 + u1) / 2, vt = v1 + (v1 - v0) * peak; P = facePt(a, b, u1, v1 + (vt - v1) * .7); let cxp = P.x, cyp = P.y; P = facePt(a, b, um, vt); ctx.quadraticCurveTo(cxp, cyp, P.x, P.y);
  P = facePt(a, b, u0, v1 + (vt - v1) * .7); cxp = P.x; cyp = P.y; P = facePt(a, b, u0, v1); ctx.quadraticCurveTo(cxp, cyp, P.x, P.y); ctx.closePath();
}
// The nave's side: two tiers of two lancets, each as BELFRY_WINDOWS has it: the one intact pane (dark glass, the Watcher's sigil lit in
// it), shattered ones (black, a cold light deep inside, jagged glass left in the frame, the mullion snapped), hollow ones (no glass at all)
// and ones filled in with rough stone. Choir Windows flares the open ones. The front side's lower tier is its darkened door-mouth.
const TIERS = Object.freeze([[.08, .4], [.54, .82]]), WIN = Object.freeze([[.13, .37], [.63, .87]]);
function naveFace(ctx, a, b, sd, sf, glow, flare, lw) {
  const lightK = .3 + .7 * glow;
  for (let ti = 0; ti < 2; ti++) { const v0 = TIERS[ti][0], v1 = TIERS[ti][1]; for (let wi = 0; wi < 2; wi++) { const u0 = WIN[wi][0], u1 = WIN[wi][1], st = BELFRY_WINDOWS[sd * 4 + ti * 2 + wi], w = sd * 4 + ti * 2 + wi; if (st < 0) continue;
    if (st === BELFRY_WINDOW.bricked) { // filled in long ago with rough stone, a block fallen from its head
      lancet(ctx, a, b, u0, u1, v0, v1); ctx.fillStyle = MAT_SHADES[1][6]; ctx.fill(); ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .6; ctx.beginPath();
      for (let k = 1; k < 4; k++) { const v = v0 + (v1 - v0) * k / 4; let P = facePt(a, b, u0, v); ctx.moveTo(P.x, P.y); P = facePt(a, b, u1, v); ctx.lineTo(P.x, P.y); } ctx.stroke();
      quad(ctx, a, b, (u0 + u1) / 2 - .03, (u0 + u1) / 2 + .05, v1 - .04, v1 + .06); ctx.fillStyle = A.window; ctx.fill();
      lancet(ctx, a, b, u0, u1, v0, v1); ctx.strokeStyle = MAT_SHADES[1][3]; ctx.lineWidth = lw * 1.5; ctx.stroke(); continue; }
    if (st === BELFRY_WINDOW.sigil) { // the one pane left whole: deep glass, a soft light behind it, the Watcher's sigil in pale light
      lancet(ctx, a, b, u0 - .03, u1 + .03, v0 - .03, v1 + .02, .5); ctx.fillStyle = ramp(SIGIL_A, .14 * lightK + .3 * flare); ctx.fill();
      lancet(ctx, a, b, u0, u1, v0, v1); ctx.fillStyle = A.sigilGlass; ctx.fill(); ctx.fillStyle = ramp(SIGIL_A, .12 + .25 * lightK + .3 * flare); ctx.fill();
      let P = facePt(a, b, (u0 + u1) / 2, v0 + (v1 - v0) * .6); const cx = P.x, cy = P.y; P = facePt(a, b, u1, v0); const qx = P.x, qy = P.y; P = facePt(a, b, u0, v0); const wpx = Math.hypot(qx - P.x, qy - P.y); // (facePt reuses one record)
      sigilMark(ctx, cx, cy, wpx * .19, Math.max(.35, Math.abs(qx - P.x) / (wpx || 1)), Math.min(1, .7 + .3 * lightK + flare));
      lancet(ctx, a, b, u0, u1, v0, v1); ctx.strokeStyle = MAT_SHADES[1][2]; ctx.lineWidth = lw * 1.8; ctx.stroke(); continue; }
    // broken: a black opening, the cold light low inside it (flaring for Choir Windows)
    lancet(ctx, a, b, u0, u1, v0, v1); ctx.fillStyle = A.window; ctx.fill();
    quad(ctx, a, b, u0 + .02, u1 - .02, v0, v0 + (v1 - v0) * .45); ctx.fillStyle = ramp(GLOW_A, (st === BELFRY_WINDOW.hollow ? .12 : .2) + .45 * lightK * .5 + .4 * flare); ctx.fill();
    if (flare > .05) { lancet(ctx, a, b, u0, u1, v0, v1); ctx.fillStyle = A.glowHot; ctx.globalAlpha *= flare * .8; ctx.fill(); ctx.globalAlpha /= flare * .8; }
    if (st === BELFRY_WINDOW.shattered) { // jagged glass left in the frame, and the mullion's snapped stub
      const fl = fx(w, 7) > .5, uL = fl ? u1 : u0, dir = fl ? -1 : 1, du = (u1 - u0), dv = (v1 - v0); ctx.fillStyle = A.glass; ctx.strokeStyle = A.glassEdge; ctx.lineWidth = lw * .5;
      let P = facePt(a, b, uL, v0 + dv * .25); ctx.beginPath(); ctx.moveTo(P.x, P.y); P = facePt(a, b, uL + dir * du * .42, v0 + dv * .5); ctx.lineTo(P.x, P.y); P = facePt(a, b, uL + dir * du * .12, v0 + dv * .62); ctx.lineTo(P.x, P.y); P = facePt(a, b, uL + dir * du * .3, v0 + dv * .9); ctx.lineTo(P.x, P.y); P = facePt(a, b, uL, v0 + dv * .95); ctx.lineTo(P.x, P.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      P = facePt(a, b, u0 + du * .3, v1 + dv * .2); ctx.beginPath(); ctx.moveTo(P.x, P.y); P = facePt(a, b, u0 + du * (fl ? .38 : .62), v1 - dv * .3); ctx.lineTo(P.x, P.y); P = facePt(a, b, u0 + du * .7, v1 + dv * .18); ctx.lineTo(P.x, P.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      P = facePt(a, b, u1 - dir * 0 - (fl ? du : 0), v0); ctx.beginPath(); ctx.moveTo(P.x, P.y); P = facePt(a, b, u0 + du * (fl ? .35 : .65), v0); ctx.lineTo(P.x, P.y); P = facePt(a, b, fl ? u0 : u1, v0 + dv * .22); ctx.lineTo(P.x, P.y); ctx.closePath(); ctx.fill();
      P = facePt(a, b, (u0 + u1) / 2, v0); ctx.strokeStyle = MAT_SHADES[1][4]; ctx.lineWidth = lw * 1.1; ctx.beginPath(); ctx.moveTo(P.x, P.y); P = facePt(a, b, (u0 + u1) / 2 + du * .04, v0 + dv * (.25 + .2 * fx(w, 3))); ctx.lineTo(P.x, P.y); ctx.stroke(); }
    lancet(ctx, a, b, u0, u1, v0, v1); ctx.strokeStyle = MAT_SHADES[1][3]; ctx.lineWidth = lw * 1.5; ctx.stroke(); } }
  if (sf > 0) { const open = POSE.door; lancet(ctx, a, b, .34, .66, 0, .3, .5); ctx.fillStyle = A.door; ctx.fill(); // the door-mouth: dark, a faint light far inside
    quad(ctx, a, b, .44, .56, .02, .12); ctx.fillStyle = ramp(GLOW_A, .25 + .2 * Math.sin(T_ * 1.7) * (REDUCE ? 0 : 1)); ctx.fill();
    if (open > .02) { lancet(ctx, a, b, .5 - .13 * open, .5 + .13 * open, .02, .27, .5); ctx.fillStyle = A.maw; ctx.fill(); ctx.globalAlpha *= .7 * open; ctx.fillStyle = A.glow; ctx.fill(); ctx.globalAlpha /= .7 * open; }
    ctx.strokeStyle = MAT_SHADES[1][2]; ctx.lineWidth = lw * 2.2; lancet(ctx, a, b, .34, .66, 0, .3, .5); ctx.stroke(); }
}
// The Watcher's sigil, as landscape-render.ts watcherSigil draws it (the closed lid, the eye in its ring with the orbit's slash, the tools
// beneath), with no arrays made (it is drawn every frame); `kx` squeezes it across to sit on a face seen at a slant, the view's lift
// squeezes it up and down as it does the wall. R in pixels.
function sigilMark(ctx, cx, cy, R, kx, alpha) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(kx, ZK); ctx.globalAlpha *= alpha; ctx.strokeStyle = A.sigil; ctx.fillStyle = A.sigil; ctx.lineWidth = Math.max(1.3, R * .16);
  ctx.beginPath(); ctx.arc(0, 0, R * .72, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, R * 1.2, R * .34, -.42, Math.PI * 1.05, Math.PI * 2.02); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-R * .48, 0); ctx.quadraticCurveTo(0, -R * .42, R * .48, 0); ctx.quadraticCurveTo(0, R * .42, -R * .48, 0); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R * .15, 0, TAU); ctx.fill();
  const top = -R * 1.42; ctx.beginPath(); ctx.arc(0, top, R * .3, Math.PI * .15, Math.PI * .85); ctx.arc(0, top - R * .1, R * .3, Math.PI * .8, Math.PI * .2, true); ctx.closePath(); ctx.fill();
  ctx.lineWidth = Math.max(.6, R * .08); ctx.beginPath(); ctx.moveTo(-R * .42, R * 1.32); ctx.lineTo(R * .42, R * 1.58); ctx.lineTo(0, R * 2.1); ctx.moveTo(R * .34, R * 1.05); ctx.lineTo(-R * .1, R * 1.71); ctx.stroke();
  const d = Math.max(.8, R * .13); ctx.beginPath(); ctx.arc(-R * .42, R * 1.32, d, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(R * .42, R * 1.58, d, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, R * 2.1, d, 0, TAU); ctx.fill();
  ctx.restore();
}
// A leg, drawn whole: the binding behind it (a faint cold light from the nave's corner down through each stone's heart, amber while the
// leg is under strain), then its stones bottom up, each lower stone's top lit by the light in the gap above it. A broken leg: its stilt,
// the iron shoe, the stump, and from under the stump a severed strand of the binding guttering.
function drawLeg(ctx, leg, lw, light, strain) {
  const B = POSE.b, h = leg * 3, kn = (h + 1) * BEL_STRIDE, V = BELFRY_VIEW.seam;
  if ((B[kn + 9] | 0) === BEL_MAT.frame) { drawBox(ctx, h + 2, lw, 0, 0, 0, 0); drawBox(ctx, h + 1, lw, 0, 0, 0, 0); drawBox(ctx, h, lw, 0, 0, 0, 0); severed(ctx, h, lw); return; } // its shoe, the trestle standing in it, the stump on top
  const nave = 12 * BEL_STRIDE, L = BELFRY_PARTS.parts[leg], sf = L.at[0] > 0 ? 1 : -1, sr = L.side, c = B[nave + 3], sn = B[nave + 4], q = B[nave + 5] * .86;
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = ramp(strain > .3 ? STRAIN_A : pass ? SEAMHOT_A : SEAM_A, (pass ? V.core : V.aura) * light + (pass ? .4 : .15) * strain); ctx.lineWidth = pass ? lw * 1.6 * POSE.scale : S_ * V.auraW * POSE.scale; ctx.lineCap = "round"; ctx.beginPath();
    let P = scr(B[nave] + c * sf * q - sn * sr * q, B[nave + 1] + sn * sf * q + c * sr * q, B[nave + 2] - B[nave + 7]); ctx.moveTo(P.x, P.y);
    for (let k = 0; k < 3; k++) { const o = (h + k) * BEL_STRIDE; P = scr(B[o], B[o + 1], B[o + 2]); ctx.lineTo(P.x, P.y); } ctx.stroke(); }
  ctx.lineCap = "butt"; const seam = V.rest * light + V.glow * strain;
  drawBox(ctx, h + 2, lw, 0, 0, strain, seam); threads(ctx, h + 2, h + 1, lw, seam, strain); drawBox(ctx, h + 1, lw, 0, 0, strain, seam); threads(ctx, h + 1, h, lw, seam, strain); drawBox(ctx, h, lw, 0, 0, strain, 0);
}
// The binding's threads across a gap: a fine strand of the light from each near top corner of the lower stone to the corner above it.
function threads(ctx, lo, hi, lw, seam, strain) {
  const B = POSE.b; ctx.strokeStyle = strain > .3 ? A.strainHot : ramp(SEAMHOT_A, Math.min(1, seam * 1.1)); ctx.lineWidth = Math.max(1, lw * .8); ctx.beginPath();
  for (let q = 0; q < 4; q++) { const sf = q === 0 || q === 3 ? -1 : 1, sr = q < 2 ? -1 : 1;
    let o = lo * BEL_STRIDE, c = B[o + 3], sn = B[o + 4], tp = 1 - B[o + 8], ox = (c * sf * B[o + 5] - sn * sr * B[o + 6]) * tp, oy = (sn * sf * B[o + 5] + c * sr * B[o + 6]) * tp; if (oy < -.05 * B[o + 5]) continue; // the near corners only
    let P = scr(B[o] + ox, B[o + 1] + oy, B[o + 2] + B[o + 7]); ctx.moveTo(P.x, P.y);
    o = hi * BEL_STRIDE; c = B[o + 3]; sn = B[o + 4]; ox = c * sf * B[o + 5] - sn * sr * B[o + 6]; oy = sn * sf * B[o + 5] + c * sr * B[o + 6]; P = scr(B[o] + ox * .85, B[o + 1] + oy * .85, B[o + 2] - B[o + 7]); ctx.lineTo(P.x, P.y); }
  ctx.stroke();
}
// The binding's severed strand under a broken leg's stump: a short wavering thread of the cold light, guttering (still with reduced motion).
function severed(ctx, h, lw) {
  const o = h * BEL_STRIDE, B = POSE.b, x = B[o], y = B[o + 1], z = B[o + 2] - B[o + 7], k = POSE.scale, fl = REDUCE ? .5 : .5 + .5 * Math.sin(T_ * 5.3 + h) * Math.sin(T_ * 1.7);
  let P = scr(x, y, z); const x0 = P.x, y0 = P.y; P = scr(x + .12 * k, y + .05 * k, z - .7 * k); ctx.strokeStyle = ramp(GLOW_A, .2 + .35 * fl); ctx.lineWidth = Math.max(1, lw * 1.2); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(x0 - S_ * .12 * k, (y0 + P.y) / 2, P.x, P.y); ctx.stroke(); ctx.lineCap = "butt";
}
// The open belfry's dark: the cage's inside filled black between the posts (its near faces and its floor), so the hung bell, which the
// roof hides from this slant, is never drawn half out of it; as the bell tolls a cold shimmer moves in the dark.
function cage(ctx, tolled, flick) {
  const B = POSE.b, o = 13 * BEL_STRIDE, k = POSE.scale, c = B[o + 3], sn = B[o + 4], h = (BELFRY_FORM.post.at + BELFRY_FORM.post.half) * k, z0 = B[o + 2] + B[o + 7], z1 = z0 + BELFRY_FORM.post.hu * 2 * k, lr = POSE.lean * (z1 - z0) * .5;
  for (let q = 0; q < 4; q++) { const sf = q === 0 || q === 3 ? -1 : 1, sr = q < 2 ? -1 : 1, ox = c * sf * h - sn * sr * h, oy = sn * sf * h + c * sr * h;
    let P = scr(B[o] + ox, B[o + 1] + oy, z0); C8[q * 2] = P.x; C8[q * 2 + 1] = P.y; P = scr(B[o] + ox - sn * lr, B[o + 1] + oy + c * lr, z1); C8[8 + q * 2] = P.x; C8[8 + q * 2 + 1] = P.y; }
  ctx.fillStyle = A.cage; ctx.beginPath(); ctx.moveTo(C8[8], C8[9]); ctx.lineTo(C8[10], C8[11]); ctx.lineTo(C8[12], C8[13]); ctx.lineTo(C8[14], C8[15]); ctx.closePath(); ctx.fill();
  for (let sd = 0; sd < 4; sd++) { const sf = SIDE[sd * 2], sr = SIDE[sd * 2 + 1]; if (sn * sf + c * sr <= .02) continue; const a = sf > 0 ? 1 : sf < 0 ? 3 : sr > 0 ? 2 : 0, b = sf > 0 ? 2 : sf < 0 ? 0 : sr > 0 ? 3 : 1;
    quad(ctx, a, b, 0, 1, 0, 1); ctx.fill(); if (tolled > .05) { quad(ctx, a, b, .25, .75, .05, .55); ctx.fillStyle = ramp(GLOW_A, .3 * tolled * flick); ctx.fill(); ctx.fillStyle = A.cage; } }
}
// A broken leg's stilt: a rickety trestle of old timber from under the stump to its shoe, its four uprights splayed a little wider at the
// foot, one cross-brace on each side facing the viewer and an iron band near its head (2026-12-27, v3: plainer, so it reads at a glance).
const ST = new Float64Array(16), STILT = Object.freeze({ splay: 1.15, band: .2 });
function stilt(ctx, cx, cy, cz, c, sn, hf, hu, lw) {
  const SH = MAT_SHADES[BEL_MAT.frame], k = POSE.scale;
  for (let q = 0; q < 4; q++) { const sf = q === 0 || q === 3 ? -1 : 1, sr = q < 2 ? -1 : 1, ox = c * sf * hf - sn * sr * hf, oy = sn * sf * hf + c * sr * hf;
    let P = scr(cx + ox * .8, cy + oy * .8, cz + hu); ST[q * 2] = P.x; ST[q * 2 + 1] = P.y; P = scr(cx + ox * STILT.splay, cy + oy * STILT.splay, cz - hu); ST[8 + q * 2] = P.x; ST[8 + q * 2 + 1] = P.y; }
  ctx.lineCap = "round"; ctx.strokeStyle = SH[4]; ctx.lineWidth = Math.max(1.2, S_ * .05 * k); ctx.beginPath(); // a brace on each side facing the viewer
  for (let sd = 0; sd < 4; sd++) { const sf = SIDE[sd * 2], sr = SIDE[sd * 2 + 1]; if (sn * sf + c * sr <= .02) continue; const a = sf > 0 ? 1 : sf < 0 ? 3 : sr > 0 ? 2 : 0, b = sf > 0 ? 2 : sf < 0 ? 0 : sr > 0 ? 3 : 1;
    ctx.moveTo(ST[a * 2], ST[a * 2 + 1]); ctx.lineTo(ST[8 + b * 2], ST[8 + b * 2 + 1]); }
  ctx.stroke();
  for (let q = 0; q < 4; q++) { ctx.strokeStyle = SH[q === 2 ? 3 : 6]; ctx.lineWidth = Math.max(2, S_ * .085 * k); ctx.beginPath(); ctx.moveTo(ST[q * 2], ST[q * 2 + 1]); ctx.lineTo(ST[8 + q * 2], ST[8 + q * 2 + 1]); ctx.stroke(); }
  ctx.lineCap = "butt"; ctx.strokeStyle = A.iron; ctx.lineWidth = Math.max(1.5, S_ * .055 * k); ctx.beginPath();
  for (let q = 0; q < 4; q++) { const x = ST[q * 2] + (ST[8 + q * 2] - ST[q * 2]) * STILT.band, y = ST[q * 2 + 1] + (ST[8 + q * 2 + 1] - ST[q * 2 + 1]) * STILT.band; if (q) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); ctx.stroke(); void lw;
}
// Dust and motes: a fixed few drifting slowly up and round the tower, faint and cold (none with reduced motion).
function motes(ctx, s) {
  const n = BELFRY_VIEW.motes, k = POSE.scale; for (let i = 0; i < n; i++) { const ph = (T_ * (.05 + .03 * fx(i, 1)) + fx(i, 2)) % 1, a = fx(i, 3) * TAU + T_ * .15 * (fx(i, 4) - .5), r = (1.2 + 2.6 * fx(i, 5)) * k;
    const P = scr(POSE.x + Math.cos(a) * r, POSE.y + Math.sin(a) * r * .7, (.5 + ph * 8) * k), al = Math.sin(ph * Math.PI) * (.35 + .4 * fx(i, 6));
    ctx.fillStyle = ramp(MOTE_A, al); ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(1, s * (.03 + .03 * fx(i, 7))), 0, TAU); ctx.fill(); }
}
// The bell, out on its chain once loose (the Kneeling Tower; hung, the cage's roof hides it in this view): verdigris bronze, its lip
// catching the light.
function drawBell(ctx, lw) {
  const Bl = POSE.bell, k = POSE.scale, S = S_;
  if (Bl.chain) { const P0 = scr(Bl.px, Bl.py, Bl.pz); const x0 = P0.x, y0 = P0.y, P1 = scr(Bl.x, Bl.y, Bl.z + BELFRY_FORM.bell.length * .45 * k); ctx.strokeStyle = A.chain; ctx.lineWidth = Math.max(1.5, S * .08 * k); ctx.setLineDash?.(LINK); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(P1.x, P1.y); ctx.stroke(); ctx.setLineDash?.(NONE); }
  const len = BELFRY_FORM.bell.length * k * S, lip = BELFRY_FORM.bell.lip * k * S, top = scr(Bl.chain ? Bl.x : Bl.px, Bl.chain ? Bl.y : Bl.py, Bl.chain ? Bl.z + BELFRY_FORM.bell.length * .45 * k : Bl.pz), tx = top.x, ty = top.y;
  const dx = Bl.chain ? 0 : Bl.dx * len * .9, dy = Bl.chain ? len * ZK : (Bl.dy - Bl.dz * ZK) * len, ang = Math.atan2(dx, dy);
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(-ang); const h = Math.hypot(dx, dy) || len * ZK;
  // the dark of the belfry behind it, so it reads against the slate
  if (!Bl.chain) { ctx.fillStyle = "rgba(4,5,8,.55)"; ctx.beginPath(); ctx.ellipse(0, h * .5, lip * 1.25, h * .75, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = A.bronze; ctx.beginPath(); ctx.moveTo(-lip * .32, 0); ctx.quadraticCurveTo(-lip * .45, h * .55, -lip, h); ctx.lineTo(lip, h); ctx.quadraticCurveTo(lip * .45, h * .55, lip * .32, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = BRONZE[2]; ctx.beginPath(); ctx.moveTo(lip * .12, 0); ctx.lineTo(lip * .32, 0); ctx.quadraticCurveTo(lip * .45, h * .55, lip, h); ctx.lineTo(lip * .3, h); ctx.closePath(); ctx.fill(); // its shaded side
  ctx.fillStyle = A.bronzeHi; ctx.globalAlpha *= .8; ctx.beginPath(); ctx.moveTo(-lip * .22, h * .05); ctx.quadraticCurveTo(-lip * .32, h * .55, -lip * .62, h * .95); ctx.lineTo(-lip * .45, h * .95); ctx.quadraticCurveTo(-lip * .18, h * .55, -lip * .1, h * .05); ctx.closePath(); ctx.fill(); ctx.globalAlpha /= .8; // its lit flank
  ctx.fillStyle = "rgba(20,34,30,.55)"; ctx.beginPath(); ctx.moveTo(-lip * .25, h * .3); ctx.lineTo(-lip * .3, h * .7); ctx.lineTo(-lip * .2, h * .72); ctx.closePath(); ctx.fill(); // a streak of old patina
  ctx.strokeStyle = A.bronzeDark; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(-lip * .32, 0); ctx.quadraticCurveTo(-lip * .45, h * .55, -lip, h); ctx.lineTo(lip, h); ctx.quadraticCurveTo(lip * .45, h * .55, lip * .32, 0); ctx.stroke(); ctx.fillStyle = A.bronzeDark; ctx.beginPath(); ctx.ellipse(0, h, lip, lip * .28, 0, 0, TAU); ctx.fill(); // its mouth
  ctx.strokeStyle = A.bronzeHi; ctx.lineWidth = lw * 1.2; ctx.beginPath(); ctx.moveTo(-lip * .78, h * .82); ctx.lineTo(lip * .78, h * .82); ctx.stroke(); // the sound bow
  ctx.restore();
}
const LINK = [4, 3], NONE = [], DASH = [6, 5];

// ---------------------------------------------------------------- the ground
export function drawBelfryGround(ctx, e, s, now, opts = {}) {
  if (!isBelfry(e)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s, Fx = e.belFx;
  S_ = s; OX = 0; OY = 0;
  if (Number.isFinite(e.belYaw)) { belfryPose(e, t, POSE, 1); ctx.save(); ctx.globalAlpha *= e.dead ? .6 : 1; ctx.fillStyle = A.shadow;
    ctx.beginPath(); ctx.ellipse(POSE.x * s, (POSE.y + .1) * s, s * 2.7, s * 2.25, 0, 0, TAU); ctx.fill(); // the nave's shadow
    for (let i = 0; i < 4; i++) { if (!POSE.on[i * 3 + 2]) continue; const o = (i * 3 + 2) * BEL_STRIDE, z = POSE.b[o + 2]; ctx.globalAlpha = (e.dead ? .6 : 1) * Math.max(.25, 1 - z / 3); ctx.beginPath(); ctx.ellipse(POSE.b[o] * s, (POSE.b[o + 1] + .1) * s, s * .7 * (1 + z * .15), s * .5 * (1 + z * .15), 0, 0, TAU); ctx.fill(); } // each foot's (a lifted one's grows)
    // a cold mist clinging round its feet, drifting (still with reduced motion)
    if (!e.dead) for (let j = 0; j < BELFRY_VIEW.mist; j++) { const a = fx(j, 90) * TAU + t * .06 * (fx(j, 91) - .5), r = s * (1.6 + 1.2 * fx(j, 92)), x = POSE.x * s + Math.cos(a) * r, y = (POSE.y + .2) * s + Math.sin(a) * r * .55;
      ctx.globalAlpha = .16 + .1 * Math.sin(t * .4 + j * 1.7); ctx.fillStyle = A.mist; ctx.beginPath(); ctx.ellipse(x, y, s * (1.1 + .6 * fx(j, 93)), s * (.38 + .2 * fx(j, 94)), 0, 0, TAU); ctx.fill(); }
    ctx.restore();
    // the leg under strain: an amber ring pulsing round its foot and cracks run out from it over the ground (seen even behind the nave)
    if (POSE.exposed >= 0 && !e.dead) { const o = (POSE.exposed * 3 + 2) * BEL_STRIDE, x = POSE.b[o] * s, y = (POSE.b[o + 1] + .1) * s, k = POSE.exposeK, pul = quiet ? .5 : .5 + .5 * Math.sin(t * BELFRY.expose.pulse * TAU);
      ctx.save(); ctx.strokeStyle = ramp(STRAIN_A, (.45 + .4 * pul) * k); ctx.lineWidth = lw * (1.6 + pul); ctx.beginPath(); ctx.ellipse(x, y, s * (.95 + .12 * pul), s * (.72 + .09 * pul), 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = ramp(STRAIN_A, .7 * k); ctx.lineWidth = lw; ctx.beginPath(); for (let j = 0; j < 5; j++) { const a = j * 1.26 + POSE.exposed, r0 = s * .7, r1 = s * (1.25 + .25 * fx(j, POSE.exposed)); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .76); ctx.lineTo(x + Math.cos(a + .12) * (r0 + r1) / 2, y + Math.sin(a + .12) * (r0 + r1) / 2 * .76); ctx.lineTo(x + Math.cos(a - .05) * r1, y + Math.sin(a - .05) * r1 * .76); } ctx.stroke(); ctx.restore(); } }
  if (!Fx) return;
  for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, fill = k > .7 ? D.fillStrong : D.fill, x = gx(q.x), y = gy(q.y);
    ctx.save(); ctx.translate(x, y);
    if (q.kind === "toll") { ctx.strokeStyle = k > .8 ? D.hot : D.edge; ctx.lineWidth = lw * (1 + k); ctx.setLineDash?.(DASH); ctx.beginPath(); ctx.arc(0, 0, q.r * s, 0, TAU); ctx.stroke(); ctx.setLineDash?.(NONE); ctx.fillStyle = D.fill; ctx.globalAlpha *= .6 * k; ctx.beginPath(); ctx.arc(0, 0, q.r * s * k, 0, TAU); ctx.fill(); }
    else if (q.kind === "shadow") { const r = Math.max(q.r0, .2) * s; ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, q.r * s, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.4; ctx.stroke(); }
    else if (q.kind === "lane") { const L = q.r * s; ctx.rotate(q.a); ctx.fillStyle = fill; ctx.fillRect(s * BELFRY.radius * .6, -s * .32, L, s * .64); ctx.strokeStyle = D.edge; ctx.lineWidth = lw * .8; ctx.strokeRect(s * BELFRY.radius * .6, -s * .32, L, s * .64); }
    else if (q.kind === "inhale") { ctx.strokeStyle = D.edge; ctx.lineWidth = lw; for (let j = 0; j < 7; j++) { const a = q.a + (j - 3) * .32, ph = quiet ? .5 : 1 - ((t * 1.6 + j * .37) % 1), r1 = q.r * s * ph, r0 = r1 * .55; ctx.globalAlpha = .3 + .5 * k; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.stroke(); } }
    else if (q.kind === "flail") { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, q.r * s, 0, TAU); ctx.arc(0, 0, q.r0 * s, 0, TAU, true); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.arc(0, 0, q.r * s, 0, TAU); ctx.stroke(); ctx.setLineDash?.(DASH); ctx.beginPath(); ctx.arc(0, 0, q.r0 * s, 0, TAU); ctx.stroke(); ctx.setLineDash?.(NONE); }
    ctx.restore(); }
  // the toll's rings rolling out
  for (const q of Fx.rings) { if (!q.on || q.t < q.arming) continue; const k = (q.t - q.arming) / (q.life || 1); ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k * .7); ctx.strokeStyle = A.ring; ctx.lineWidth = Math.max(2, s * BELFRY.toll.band * .9); ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), Math.max(1, q.ring * s), 0, TAU); ctx.stroke(); ctx.strokeStyle = A.glowHot; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke(); ctx.restore(); }
  // the stones: a falling one's spot fills toward its landing and the stone drops into it; a fallen one is a dressed block (cover)
  const M = BELFRY.masonry;
  for (const q of Fx.stones) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y);
    if (!q.rest) { const k = Math.max(0, Math.min(1, q.t / (q.at || 1))); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, M.radius * s, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke();
      ctx.fillStyle = D.fill; ctx.beginPath(); ctx.arc(x, y, M.radius * s * k, 0, TAU); ctx.fill();
      if (k > .55) { const h = (1 - k) / .45 * 6 * s * ZK; stone(ctx, x, y - h, s, 1, q.seq); } }
    else stone(ctx, x, y, s, Math.min(1, q.left / .6), q.seq); }
  // the choir's bolts: pale, cold, with a short trail
  for (const b of Fx.bolts) { if (!b.on) continue; const x = gx(b.x), y = gy(b.y) - s * .5, m = Math.hypot(b.vx, b.vy) || 1; ctx.strokeStyle = A.boltGlow; ctx.lineWidth = Math.max(2, s * .3); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - b.vx / m * s * .9, y - b.vy / m * s * .9); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = A.bolt; ctx.beginPath(); ctx.arc(x, y, Math.max(2, s * .16), 0, TAU); ctx.fill(); ctx.lineCap = "butt"; }
  // a broken leg's fallen courses: dressed stones scattered round its stilt
  if (Number(e.belBroken) & 15 && Number.isFinite(e.belYaw)) for (let i = 0; i < 4; i++) { if (!(e.belBroken & (1 << i))) continue; partAt(BELFRY_PARTS, i, e.x, e.y, e.belYaw, RUB);
    for (let k = 0; k < 2; k++) { const a = i * 1.7 + k * 2.6, r = .7 + .4 * k; stone(ctx, gx(RUB.x + Math.cos(a) * r), gy(RUB.y + Math.sin(a) * r * .8), s * (.55 - k * .1), .8, i * 3 + k); } }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = b.t / (b.total || 1); ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k); ctx.strokeStyle = b.kind === 3 ? A.glow : b.kind === 2 ? A.strain : A.dust; ctx.lineWidth = lw * (3 - 2 * k); ctx.beginPath(); ctx.arc(gx(b.x), gy(b.y), b.r * s * (.5 + .7 * k), 0, TAU); ctx.stroke(); ctx.restore(); }
  // the Bell Chamber: her outline glimpsed in the door-mouth while it holds her
  if (e.belHolding && Number.isFinite(e.belYaw)) { doorAt(POSE, DOOR); ctx.save(); ctx.globalAlpha *= .5 + .3 * Math.sin(t * 12); ctx.strokeStyle = A.glow; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.arc(DOOR.x * s, (DOOR.y + .1) * s, s * .7, 0, TAU); ctx.stroke(); ctx.restore(); }
}
// A dressed stone block on the ground (its top and the side facing the viewer, mossed), `a` its alpha.
function stone(ctx, x, y, s, a, n = 0) {
  const h = BELFRY.masonry.block * s, up = h * 1.2 * ZK; ctx.save(); ctx.globalAlpha *= Math.max(0, a); const SH = MAT_SHADES[0];
  ctx.fillStyle = SH[4]; ctx.fillRect(x - h, y - up, h * 2, up); ctx.fillStyle = SH[10]; ctx.fillRect(x - h, y - up - h * 1.4, h * 2, h * 1.4);
  ctx.fillStyle = A.moss; ctx.globalAlpha *= .75; ctx.beginPath(); ctx.ellipse(x - h * .3 + fx(n, 1) * h * .6, y - up - h * .9, h * .5, h * .3, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= .75;
  ctx.strokeStyle = A.mortar; ctx.lineWidth = Math.max(1, s * .02); ctx.strokeRect(x - h, y - up - h * 1.4, h * 2, h * 1.4 + up); ctx.beginPath(); ctx.moveTo(x - h, y - up); ctx.lineTo(x + h, y - up); ctx.stroke(); ctx.restore();
}
