// Thunderbelly in Standard View: seen from above and a little in front, as every creature here, flying high over its own shadow. The
// hull is drawn as a faceted, lit surface from the shared rig (sky-whale-rig.ts: the same sections and transform the Close View lays its
// bones on): only the faces turned toward the viewer, each lit from the upper left, coloured by what it is: a long ribbed hull whose
// upper part is the gasbag (alternating sun-bleached gores radiating from the nose point, stitched seams, old patches) and whose lower
// part is whale (slate hide, mottled and scarred, a cream belly cut by long grooves), a pewter harness belt along the seam with glowing
// portholes, a big heavy-lidded amber eye on each side of the nose, a brass steam valve on the crown, short stabilisers with ducted
// fans at their tips, an airship's tail (a big fan, then a cross of fins), two gun sponsons on the flanks, rocket racks and the gondola keel faired into the belly with its clamshell bay doors and (when
// it is lowered) the Great Bomb on its cradle. No mouth (Tim: the bay is the nearest thing to one). Burst panels show torn and flapping.
//
// Its ground (drawSkyWhaleGround, before the actors): its shadow (wider and fainter the higher it flies), every mark in DANGER pink while
// it warns (rings filling to the beat their rocket or bomb lands, the swoop's and the strafing run's lanes, the homing lock's reticle
// and chirps, the Great Bomb's enormous ring and the inner ring that fills it), impacts, blasts and scorch. What is in the air (rounds,
// rockets with their exhaust, bombs falling, the mushroom clouds) is drawn with the whale (drawSkyWhale); Close View's floor capture
// takes only what lies on the ground, and its own mesh draws what flies. Reads only the pose contract; nothing allocated per frame
// beyond canvas calls (styles precomputed, scratch at module scope).
import { SKY_WHALE, isSkyWhale } from "./sky-whale.js?v=r1347-0fea279cc341";
import { WHALE_SECTIONS, WHALE_MARKS, WHALE_SHADOW, createWhalePose, whalePose, bodyToWorld, bodyDir, sectionAt } from "./sky-whale-rig.js?v=r1347-0fea279cc341";

const TAU = Math.PI * 2;
// Its colours (an original palette, never the reference's): a deep slate-blue whale, mottled and scarred, with a cream countershaded
// belly ridged with grooves; a saffron gas envelope with umber gores, tarred rigging, pewter fittings and teal glass.
export const WHALE_ART = Object.freeze({
  envelope: "#e2a74c", envelopeAlt: "#b97a36", envelopeDark: "#7a4a1e", seam: "rgba(78,44,16,.7)", stitch: "rgba(255,236,196,.5)",
  hide: "#34506e", hideLight: "#7f9bb8", hideDark: "#1b2c42", scar: "rgba(214,224,236,.55)", belly: "#e8dec6", groove: "rgba(96,84,66,.62)", pleat: "rgba(96,84,66,.62)",
  rope: "#3a2a1e", ropeHi: "rgba(205,170,120,.55)", rail: "#a9b2bc", railDark: "#525a66", railHi: "rgba(240,246,252,.8)",
  glass: "#64e3d2", glassHot: "#c8fff6", eyeWhite: "#f4ead4", iris: "#e7a128", irisRing: "#6e3f0c", pupil: "#140d08", lid: "#2a4260", brow: "#4c6a8c", mouth: "#21141a",
  keel: "#97a2ae", keelDark: "#4a5460", stripe: "#3fc4b4", hazard: "#e8b23c", fan: "#c3ccd6", fanDark: "#4a525c", gun: "#5d6773", gunDark: "#262d36", muzzle: "#ffd27a", flash: "#fff6d8",
  rocket: "#efe8d8", rocketNose: "#2fb3a3", rocketFin: "#c46a2c", bomb: "#2c3644", bombBand: "#4fd8c4", bombFin: "#e8e0cc", drogue: "#efe6cf",
  torn: "#3a2412", tornEdge: "#f0c98a", brass: "#c99a3e", brassDark: "#6e4c1c", brassHi: "#f3d58a", steam: "rgba(242,242,236,.72)", puff: "rgba(238,232,220,.8)", outline: "rgba(14,14,20,.62)",
  cloudCap: "#f3ead6", cloudCapShade: "#d8bfa0", cloudUnder: "#ff9a4a", cloudStem: "#cdb79a", cloudRing: "#efe2c8", cloudDust: "rgba(186,160,120,.55)", scorch: "rgba(32,22,14,.45)",
});
const C = WHALE_ART;
export const WHALE_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const D = WHALE_DANGER;
export const WHALE_FORM = Object.freeze({ squash: .55, body: Object.freeze([32, 20]), levels: 18, belly: -.62, rail: WHALE_MARKS.rail });
const SQ = WHALE_FORM.squash;
// The viewer and the light, as world directions (+x east, +y south toward the viewer, +z up).
const V = norm3(0, .876, .482), L = norm3(-.45, -.4, .8);
function norm3(x, y, z) { const m = Math.hypot(x, y, z) || 1; return Object.freeze([x / m, y / m, z / m]); }

// ---------------------------------------------------------------- precomputed: the two lofts (the whale, the envelope), ring angles, styles
function makeLoft(table, ns, nt, kind) {
  const f0 = table[0][0], f1 = table[table.length - 1][0], Lf = { kind, table, NS: ns, NT: nt, STF: new Float64Array(ns), SRR: new Float64Array(ns), SRU: new Float64Array(ns), SUC: new Float64Array(ns), CT: new Float64Array(nt), ST: new Float64Array(nt),
    PW: new Float64Array(ns * nt * 3), PX: new Float64Array(ns * nt), PY: new Float64Array(ns * nt), FACE: new Int8Array(ns * nt), JIT: new Int8Array(ns * nt) };
  const q = { rr: 0, ru: 0, uc: 0 }; for (let i = 0; i < ns; i++) { const k = i / (ns - 1); Lf.STF[i] = f0 + (f1 - f0) * k; sectionAt(Lf.STF[i], q, table); Lf.SRR[i] = q.rr; Lf.SRU[i] = q.ru; Lf.SUC[i] = q.uc; }
  for (let j = 0; j < nt; j++) { const a = -Math.PI / 2 + (j + .5) * TAU / nt; Lf.CT[j] = Math.cos(a); Lf.ST[j] = Math.sin(a); }
  for (let i = 0; i < ns * nt; i++) { const h = (Math.imul(i + 7 + kind * 131, 2654435761) >>> 0) % 7; Lf.JIT[i] = h === 0 ? 1 : h === 1 ? -1 : 0; } // a painter's unevenness: now and then a face a shade off
  return Lf;
}
const BODY = makeLoft(WHALE_SECTIONS, WHALE_FORM.body[0], WHALE_FORM.body[1], 0);
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// material × light level: 0 gore, 1 gore (alternate), 2 hide, 3 belly, 4 keel, 5 the gasbag's leather tail cap
const MATS = [C.envelope, C.envelopeAlt, C.hide, C.belly, C.keel, C.envelopeDark].map(hexRgb), LV = WHALE_FORM.levels;
const STYLE = MATS.map((m) => { const out = []; for (let k = 0; k < LV; k++) { const l = .34 + .78 * k / (LV - 1); out.push(`rgb(${Math.min(255, Math.round(m[0] * l))},${Math.min(255, Math.round(m[1] * l))},${Math.min(255, Math.round(m[2] * l))})`); } return Object.freeze(out); });

// ---------------------------------------------------------------- scratch
const POSE = createWhalePose(), Q = { x: 0, y: 0, z: 0 }, Q2 = { x: 0, y: 0, z: 0 }, DIR = { x: 0, y: 0, z: 0 }, SX = { x: 0, y: 0 }, SEC = { rr: 0, ru: 0, uc: 0 };
let S_ = 48, OX = 0, OY = 0, BY = 0;
// A world point (tiles; z up) on screen: the hull's own offsets foreshortened (the view's slant), its height lifted.
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (BY + (y - BY) * SQ - z) * S_ + OY; return SX; }
function bodyScr(f, r, u) { bodyToWorld(POSE, f, r, u, Q); return scr(Q.x, Q.y, Q.z); }
// A point on a loft's surface at f and ring angle `a` (radians; +pi/2 its top), `k` times out from its centre line.
function surf(table, f, a, k = 1) { sectionAt(f, SEC, table); return bodyScr(f, SEC.rr * Math.cos(a) * k, SEC.uc + SEC.ru * Math.sin(a) * k); }
const dashSet = (ctx, a, b) => { DASH[0] = a; DASH[1] = b; ctx.setLineDash?.(DASH); }, DASH = [1, 1], NO_DASH = [];
function disc(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, Math.max(.5, r), 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
function oval(ctx, x, y, rx, ry, rot, fill) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), rot, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }

// The pose eased for drawing (never game state): [0] last time, [1] seen, [2] death.
const EASE = new WeakMap();
function settle(e, now, reduce) { let q = EASE.get(e); if (!q) { q = new Float64Array(4); EASE.set(e, q); } const dt = q[1] ? Math.max(0, Math.min(.1, (now - q[0]) / 1000)) : 1; q[0] = now; q[1] = 1;
  q[2] += ((e.dead ? 1 : 0) - q[2]) * (reduce || dt >= 1 ? 1 : Math.min(1, dt * .45)); return q; }
// Its death: the hull comes down over `fall` (the game eases its height down); it fades at the end of the ease.
export const WHALE_DEATH = Object.freeze({ fade: .75 });

// ---------------------------------------------------------------- the whale
// `pres.portrait`: drawn still and low (the Bestiary's portrait). Returns false when nothing was drawn.
export function drawSkyWhale(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isSkyWhale(e)) return false;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), q = settle(e, now, reduce), deathK = q[2], t = reduce ? 0 : now / 1000;
  const alpha = (e.dead ? Math.max(0, 1 - Math.max(0, deathK - WHALE_DEATH.fade) / (1 - WHALE_DEATH.fade)) : 1) * (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1); if (!(alpha > .01)) return false;
  const portrait = !Number.isFinite(e.whaleAlt);
  S_ = s; OX = ox; OY = oy; whalePose(e, t, deathK, POSE, portrait ? .3 : 1); if (portrait) POSE.alt = .45; BY = POSE.y + .1;
  ctx.save(); ctx.globalAlpha *= alpha;
  if (portrait) drawShadow(ctx, POSE, s, ox, oy, 1);
  drawAir(ctx, e, s, now, reduce, ox, oy, false); // what flies is drawn with it (it is high: little passes over it): payloads still in the bay's mouth behind the hull
  drawHull(ctx, e, t, reduce);
  drawAir(ctx, e, s, now, reduce, ox, oy, true); // payloads clear of the hull, and the blasts' fireballs, in front of it
  drawClouds(ctx, e, s, now, reduce, ox, oy, true); // a cloud nearer the viewer than the whale stands in front of it
  ctx.restore(); return true;
}
// The whale, then the airship on it, back to front.
function drawHull(ctx, e, t, reduce) {
  const P = POSE, lw = Math.max(1, S_ * .02 * P.scale);
  bodyDir(P, 0, 1, 0, DIR); const rightNear = DIR.x * V[0] + DIR.y * V[1] + DIR.z * V[2] > 0, near = rightNear ? 1 : -1; // which flank faces the viewer
  bodyDir(P, 0, 0, -1, DIR); const bellyShows = DIR.x * V[0] + DIR.y * V[1] + DIR.z * V[2] > -.15;
  // the far side's stabiliser, fan and gun sponson; the tail behind when it points away; the keel under the far flank
  drawFin(ctx, -near, lw); drawGun(ctx, e, -near, lw); drawTail(ctx, lw, true);
  if (!bellyShows) drawKeel(ctx, lw, t); // seen from above, the keel and its doors hang behind the hull
  // the hull: gores above, whale below; the hide's marks, the belly's grooves; the gasbag's seams, patches, torn panels and girths; the
  // harness belt along the seam, the eye; then the fittings under it
  loftPoints(BODY); loftFaces(ctx, BODY); loftOutline(ctx, BODY, lw);
  drawHide(ctx, lw); drawGrooves(ctx, lw, near); drawSeams(ctx, lw); drawPatches(ctx, lw); drawPanels(ctx, t, lw); drawRigging(ctx, lw, near); drawBelt(ctx, lw, near); drawEyes(ctx, lw); drawValve(ctx, lw);
  drawRacks(ctx, lw, near); if (bellyShows) drawKeel(ctx, lw, t); if (POSE.cradle > .03) drawCradle(ctx, t); // the Great Bomb lowered hangs clear below: always in front
  drawTail(ctx, lw, false); drawFin(ctx, near, lw); drawGun(ctx, e, near, lw);
  // dying: smoke streams up from its torn gasbag as it settles (never in reduced motion: one still plume)
  if (P.dead > 0) { const k = P.dead; for (let i = 0; i < 7; i++) { const ph = reduce ? i / 7 : (t * .6 + i / 7) % 1, f = WHALE_MARKS.panels[i % WHALE_MARKS.panels.length], b = surf(WHALE_SECTIONS, f, Math.PI / 2); ctx.globalAlpha *= (1 - ph) * .7 * Math.min(1, k * 3); disc(ctx, b.x + Math.sin(i * 2.3 + ph * 3) * S_ * .3, b.y - ph * S_ * 2.2, S_ * (.2 + ph * .45), "rgba(70,62,56,.8)"); ctx.globalAlpha /= Math.max(.001, (1 - ph) * .7 * Math.min(1, k * 3)); } }
  drawSteam(ctx, e, t, reduce); // the valve's puffs and geysers
}
function loftPoints(Lf) {
  const { NS, NT, STF, SRR, SRU, SUC, CT, ST, PW, PX, PY } = Lf;
  for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const k = i * NT + j; bodyToWorld(POSE, STF[i], SRR[i] * CT[j], SUC[i] + SRU[i] * ST[j], Q); PW[k * 3] = Q.x; PW[k * 3 + 1] = Q.y; PW[k * 3 + 2] = Q.z; const p = scr(Q.x, Q.y, Q.z); PX[k] = p.x; PY[k] = p.y; }
}
function loftFaces(ctx, Lf) {
  const { NS, NT, STF, SUC, ST, PW, PX, PY, FACE, JIT } = Lf, M = WHALE_MARKS;
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NT; j++) {
    const j2 = (j + 1) % NT, a = i * NT + j, b = (i + 1) * NT + j, c = (i + 1) * NT + j2, d = i * NT + j2;
    const ux = PW[c * 3] - PW[a * 3], uy = PW[c * 3 + 1] - PW[a * 3 + 1], uz = PW[c * 3 + 2] - PW[a * 3 + 2], vx = PW[d * 3] - PW[b * 3], vy = PW[d * 3 + 1] - PW[b * 3 + 1], vz = PW[d * 3 + 2] - PW[b * 3 + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
    bodyToWorld(POSE, (STF[i] + STF[i + 1]) / 2, 0, (SUC[i] + SUC[i + 1]) / 2, Q2); const cx = (PW[a * 3] + PW[c * 3]) / 2 - Q2.x, cy = (PW[a * 3 + 1] + PW[c * 3 + 1]) / 2 - Q2.y, cz = (PW[a * 3 + 2] + PW[c * 3 + 2]) / 2 - Q2.z;
    if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const facing = nx * V[0] + ny * V[1] + nz * V[2]; FACE[a] = facing > 0 ? 1 : 0; if (facing <= 0) continue;
    const sn = (ST[j] + ST[j2]) / 2, fm = (STF[i] + STF[i + 1]) / 2, mat = sn > M.envelopeLow && fm > M.envelopeEnd ? (fm < M.envelopeEnd + .3 ? 5 : j % 2 ? 1 : 0) : sn < WHALE_FORM.belly ? 3 : 2; // gores radiate from the nose point
    const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) * .82 + .2 * Math.max(0, nz) + .12 * facing + (mat === 3 ? .28 : mat === 2 ? .14 : 0); // the hide a little lifted, so its slate blue holds in shadow // the cream belly catches light thrown up from the ground
    let lv = Math.round(Math.max(0, Math.min(1, lit)) * (LV - 1)) + (mat > 1 ? JIT[a] : 0); // the hide uneven; the gores smooth lv = lv < 0 ? 0 : lv > LV - 1 ? LV - 1 : lv;
    const st = STYLE[mat][lv]; ctx.fillStyle = st; ctx.strokeStyle = st; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PX[a], PY[a]); ctx.lineTo(PX[b], PY[b]); ctx.lineTo(PX[c], PY[c]); ctx.lineTo(PX[d], PY[d]); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
// Its outline: every edge between a face shown and one turned away, in a dark ink line (the painted look, and it reads on any ground).
function loftOutline(ctx, Lf, lw) {
  const { NS, NT, PX, PY, FACE } = Lf; ctx.strokeStyle = C.outline; ctx.lineWidth = lw * 1.4; ctx.lineCap = "round"; ctx.beginPath();
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NT; j++) { const a = i * NT + j, j2 = (j + 1) % NT, side = i * NT + j2, next = (i + 1) * NT + j;
    if (FACE[a] !== FACE[side]) { const p = i * NT + j2, q = (i + 1) * NT + j2; ctx.moveTo(PX[p], PY[p]); ctx.lineTo(PX[q], PY[q]); }
    if (i < NS - 2 && FACE[a] !== FACE[next]) { const p = (i + 1) * NT + j, q = (i + 1) * NT + j2; ctx.moveTo(PX[p], PY[p]); ctx.lineTo(PX[q], PY[q]); } }
  ctx.stroke();
}
// Whether a loft's face nearest (f, ring angle a) is shown.
function shown(Lf, f, a) { const { NS, NT, STF } = Lf; let i = 0; while (i < NS - 2 && STF[i + 1] < f) i++; const j = Math.round(((((a + Math.PI / 2) % TAU) + TAU) % TAU) / TAU * NT - .5 + NT) % NT; return !!Lf.FACE[i * NT + j]; }
// The whale's hide: pale old scars and barnacle mottling (a fixed scatter, on the faces shown), lighter on the brow.
const MOTTLE = Object.freeze([[2.6, -.55, .09], [1.9, -.3, .08], [1.4, -.75, .07], [.8, -.35, .06], [.1, -.6, .07], [-.6, -.3, .06], [-1.3, -.7, .05], [-1.9, -.4, .05], [-2.5, -.2, .05], [2.2, -.95, .06], [-.2, -.95, .05]]);
function drawHide(ctx, lw) {
  for (const [f, a, r] of MOTTLE) for (const sd of [1, -1]) { const ang = sd > 0 ? a : Math.PI - a; if (!shown(BODY, f, ang)) continue; const p = surf(WHALE_SECTIONS, f, ang, 1.005); oval(ctx, p.x, p.y, S_ * r * POSE.scale * 1.6, S_ * r * POSE.scale, POSE.yaw * .3 + f, "rgba(127,155,184,.42)"); disc(ctx, p.x + S_ * r * .5, p.y, S_ * r * .35 * POSE.scale, "rgba(230,236,240,.45)"); }
  // two long pale scars down the flank
  ctx.strokeStyle = C.scar; ctx.lineWidth = Math.max(1, lw * .7); ctx.lineCap = "round";
  for (const [f0, f1, a0, a1] of [[2.2, 1.0, -.3, -.55], [-.2, -1.4, -.5, -.25]]) for (const sd of [1, -1]) { ctx.beginPath(); let on = false; for (let k = 0; k <= 6; k++) { const f = f0 + (f1 - f0) * k / 6, a = a0 + (a1 - a0) * k / 6, ang = sd > 0 ? a : Math.PI - a; if (!shown(BODY, f, ang)) { on = false; continue; } const p = surf(WHALE_SECTIONS, f, ang, 1.01); if (!on) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); on = true; } ctx.stroke(); }
}
// The throat and belly grooves: long ridges from the chin back to the navel, on whatever part of the belly faces the viewer.
function drawGrooves(ctx, lw, near) {
  ctx.strokeStyle = C.groove; ctx.lineWidth = Math.max(1, lw * 1.1); ctx.lineCap = "round";
  // under the belly, and sweeping up each flank of the throat below the eye (where the view from above catches them)
  for (let g = 0; g < 13; g++) { const a = -Math.PI / 2 + (g - 6) * .13, flank = Math.abs(g - 6) > 2; ctx.beginPath(); let on = false;
    for (let k = 0; k <= 16; k++) { const f = 3.02 - k * (flank ? .19 : .27); if (!shown(BODY, f, a)) { on = false; continue; } const p = surf(WHALE_SECTIONS, f, a, 1.01); if (!on) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); on = true; }
    ctx.stroke(); }
  void near;
}
// The harness belt round the whale's flanks (pewter, riveted), its glowing portholes on the near side.
function drawBelt(ctx, lw, near) {
  const a0 = Math.asin(WHALE_FORM.rail);
  for (const side of [1, -1]) { const ang = side > 0 ? a0 : Math.PI - a0;
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C.railHi : C.railDark; ctx.lineWidth = pass ? lw * .8 : lw * 3.2; ctx.beginPath(); let on = false;
      for (let k = 0; k <= 26; k++) { const f = WHALE_MARKS.envelopeEnd + k * .2; if (!shown(BODY, f, ang)) { on = false; continue; } const p = surf(WHALE_SECTIONS, f, ang + (pass ? .03 : 0), 1.02); if (!on) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); on = true; }
      ctx.stroke(); }
    if (side !== near) continue;
    for (let k = 0; k <= 26; k += 2) { const f = WHALE_MARKS.envelopeEnd + k * .2; if (!shown(BODY, f, ang)) continue; const p = surf(WHALE_SECTIONS, f, ang, 1.03); disc(ctx, p.x, p.y, S_ * .035 * POSE.scale, C.railHi); } // rivets
    for (const f of [-1.6, -.8, 0, .8, 1.6]) { const ang2 = ang - .2 * side; if (!shown(BODY, f, ang2)) continue; const p = surf(WHALE_SECTIONS, f, ang2, 1.02);
      disc(ctx, p.x, p.y, S_ * .1 * POSE.scale, C.railDark); disc(ctx, p.x, p.y, S_ * .068 * POSE.scale, C.glass); disc(ctx, p.x - S_ * .02, p.y - S_ * .02, S_ * .026 * POSE.scale, C.glassHot); } }
}
// The eyes (Tim, 2026-12-19: two solid eyes, fixed one to each side of the head): each painted on its own side's surface, foreshortened
// as that side turns (drawn in the plane of the hull there: its forward and its up along the curve), and shown only while its side faces
// the viewer, so no single eye ever flips across. Big, wary under a heavy brow and lid, an amber iris ringed dark, the pupil turned
// forward, a wet highlight. (No mouth: Tim, 2026-12-18.)
const EYE = { a: 0, cA: 1, sA: 0, ready: false };
function eyeOval(ctx, x, y, rx, ry, fill) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fillStyle = fill; ctx.fill(); } // in the eye's unit frame (never clamped to a pixel)
function drawEyes(ctx, lw) {
  const P = POSE, M = WHALE_MARKS, E = M.eye, R = M.eyeSize * P.scale;
  if (!EYE.ready) { sectionAt(E[0], SEC); const st = Math.max(-1, Math.min(1, (E[2] - SEC.uc) / SEC.ru)); EYE.a = Math.asin(st); EYE.cA = Math.cos(EYE.a); EYE.sA = st; EYE.ready = true; }
  for (const side of [1, -1]) {
    bodyDir(P, 0, EYE.cA * side, EYE.sA, DIR); const facing = DIR.x * V[0] + DIR.y * V[1] + DIR.z * V[2]; if (facing <= .04) continue;
    const c = bodyScr(E[0], E[1] * side, E[2]), cx = c.x, cy = c.y; let p = bodyScr(E[0] + 1, E[1] * side, E[2]); const ax = (p.x - cx) * R, ay = (p.y - cy) * R;
    p = bodyScr(E[0], E[1] * side - EYE.sA * side, E[2] + EYE.cA); const bx = (p.x - cx) * R, by = (p.y - cy) * R, k = Math.max(1e-3, (Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2);
    ctx.save(); ctx.globalAlpha *= Math.min(1, facing / .18); ctx.transform?.(ax, ay, bx, by, cx, cy); const w = lw / k, open = P.eye; // unit frame: +x forward, +y up the hull
    eyeOval(ctx, 0, .1, 1.5, 1.15, C.hideDark); eyeOval(ctx, 0, 0, 1.12, .82, C.eyeWhite);
    eyeOval(ctx, .22, -.06, .66, .66, C.irisRing); eyeOval(ctx, .22, -.06, .56, .56, C.iris); eyeOval(ctx, .28, -.08, .2, .34, C.pupil); eyeOval(ctx, 0, .3, .16, .16, "#fffdf6"); eyeOval(ctx, .42, -.3, .07, .07, "#fffdf6");
    // the upper lid heavy (a third over the eye when open, wary) and its edge; the brow over all; the lower lid's crease
    ctx.fillStyle = C.lid; ctx.beginPath(); ctx.ellipse(0, .95 - .75 * (1 - open), 1.22, .62 + .45 * (1 - open), 0, Math.PI + .02, TAU - .02, true); ctx.fill();
    ctx.strokeStyle = C.outline; ctx.lineWidth = w * 1.2; ctx.beginPath(); ctx.ellipse(0, .95 - .75 * (1 - open), 1.18, .6 + .45 * (1 - open), 0, Math.PI + .02, TAU - .02, true); ctx.stroke();
    ctx.strokeStyle = C.brow; ctx.lineWidth = w * 3.2; ctx.beginPath(); ctx.ellipse(0, .45, 1.45, .95, 0, .08 * Math.PI, .92 * Math.PI); ctx.stroke();
    ctx.strokeStyle = C.hideDark; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(0, -.15, 1.15, .85, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.restore(); }
}
// The steam valve on the crown just behind the head (Tim, 2026-12-19), where a whale's blowhole would be: a brass vent fitted into the
// gasbag, a ring and a domed cap.
function drawValve(ctx, lw) {
  const P = POSE, V0 = WHALE_MARKS.valve; if (!shown(BODY, V0[0], Math.PI / 2)) return; const c = bodyScr(V0[0], 0, V0[2] + .02), r = S_ * .17 * P.scale;
  oval(ctx, c.x, c.y, r * 1.25, r * .62, 0, C.brassDark); oval(ctx, c.x, c.y - r * .12, r, r * .5, 0, C.brass); oval(ctx, c.x, c.y - r * .3, r * .55, r * .3, 0, C.brassDark); disc(ctx, c.x - r * .15, c.y - r * .4, r * .18, C.brassHi);
  ctx.strokeStyle = C.outline; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 1.25, r * .62, 0, 0, TAU); ctx.stroke();
}
// Its steam: a puff now and then (WHALE_VENT.every, its own rhythm), and the geyser a charge opens (P.vent: tall, then dying away). A
// fixed handful of puffs (WHALE_VENT.puffs; nothing allocated). Reduced motion: only a faint, still wisp.
export const WHALE_VENT = Object.freeze({ every: 5.2, puff: .9, puffs: 7, rise: 2.8, wisp: .22 });
function drawSteam(ctx, e, t, reduce) {
  if (e.dead) return; const P = POSE, V0 = WHALE_MARKS.valve, c = bodyScr(V0[0], 0, V0[2] + .1), s = S_ * P.scale, G = WHALE_VENT;
  if (reduce) { ctx.globalAlpha *= G.wisp; oval(ctx, c.x, c.y - s * .35, s * .16, s * .28, 0, C.steam); ctx.globalAlpha /= G.wisp; return; }
  const ph = ((t + (Number(e.whaleHomeX) || 0) * .13) % G.every) / G.puff, idle = ph < 1 ? Math.sin(Math.PI * ph) * .35 : 0, k = Math.max(P.vent, idle); if (k <= .01) return;
  const H = s * G.rise * k;
  for (let i = 0; i < G.puffs; i++) { const u = ((t * (1.4 + k) + i / G.puffs) % 1), a = (1 - u) * Math.min(1, k * 2) * .85; ctx.globalAlpha *= a;
    disc(ctx, c.x + Math.sin(i * 2.1 + t * 3) * s * .1 * u * (1 + k), c.y - H * u, s * (.09 + .22 * u) * (.6 + .6 * k), C.steam); ctx.globalAlpha /= Math.max(.001, a); }
}
// A short stabiliser (Tim, 2026-12-19: narrow and held in close to the hull, a dirigible's fin with a whale's hint: a slight knob along
// its leading edge) with its ducted fan in a nacelle at the tip (the blades turn with e.whaleFans).
function drawFin(ctx, side, lw) {
  const P = POSE, M = WHALE_MARKS, roll = (Number(P.roll) || 0) * side * .1, n = 4, ch = M.finChord;
  ctx.fillStyle = C.hide; ctx.strokeStyle = C.outline; ctx.lineWidth = lw * 1.2; ctx.beginPath();
  for (let k = 0; k <= n; k++) { const kk = k / n, f = M.finRoot[0] + .22 + (M.finTip[0] - M.finRoot[0] - .12) * kk + .025 * Math.sin(kk * 14), r = (M.finRoot[1] + (M.finTip[1] - M.finRoot[1]) * kk) * side, u = M.finRoot[2] + (M.finTip[2] - M.finRoot[2]) * kk + roll * kk; const p = bodyScr(f, r, u); if (!k) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
  for (let k = n; k >= 0; k--) { const kk = k / n, f = M.finRoot[0] + .22 - ch * (1 - .45 * kk) + (M.finTip[0] - M.finRoot[0] - .12) * kk, r = (M.finRoot[1] + (M.finTip[1] - M.finRoot[1]) * kk) * side, u = M.finRoot[2] - .03 + (M.finTip[2] - M.finRoot[2]) * kk + roll * kk; const p = bodyScr(f, r, u); ctx.lineTo(p.x, p.y); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  const tp = bodyScr(M.finTip[0], M.finTip[1] * side, M.finTip[2] + roll), tx = tp.x, ty = tp.y, fr = S_ * M.fan * P.scale;
  oval(ctx, tx, ty, fr, fr * .62, 0, C.fanDark); oval(ctx, tx, ty, fr * .78, fr * .48, 0, "rgba(30,36,44,.85)");
  ctx.strokeStyle = C.fan; ctx.lineWidth = Math.max(1, lw * 1.3); for (let k = 0; k < 3; k++) { const a = P.fans * side + k * TAU / 3; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + Math.cos(a) * fr * .72, ty + Math.sin(a) * fr * .44); ctx.stroke(); }
  ctx.strokeStyle = C.rail; ctx.lineWidth = lw * 1.2; ctx.beginPath(); ctx.ellipse(tx, ty, fr, fr * .62, 0, 0, TAU); ctx.stroke(); disc(ctx, tx, ty, fr * .14, C.railHi);
}
// The tail (Tim, 2026-12-19): an airship's, not a fluke. Body, then a big ducted fan on the tail cone (its blades turning), then a cross
// of fins behind it: a vertical fin above and below, a horizontal one either side, swaying a little as a rudder does. Drawn behind the
// hull when it points away from the viewer (`back`), in front when toward; within it, back to front (the fins nearer the viewer last).
const TAILP = new Float64Array(40), FIN_ORDER = [0, 1, 2, 3], FIN_KEY = new Float64Array(4);
const FIN_AXES = Object.freeze([[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]); // up, down, right, left
const finByKey = (a, b) => FIN_KEY[a] - FIN_KEY[b];
function drawTail(ctx, lw, back) {
  const P = POSE, T = WHALE_MARKS.tail; bodyDir(P, -1, 0, 0, DIR); const toward = DIR.x * V[0] + DIR.y * V[1] + DIR.z * V[2] > 0; if (toward === back) return;
  sectionAt(T.fan, SEC); const uc = SEC.uc;
  for (let i = 0; i < 4; i++) { const ax = FIN_AXES[i]; bodyDir(P, 0, ax[1], ax[2], DIR); FIN_KEY[i] = DIR.x * V[0] + DIR.y * V[1] + DIR.z * V[2]; FIN_ORDER[i] = i; }
  FIN_ORDER.sort(finByKey);
  if (!toward) { for (let k = 0; k < 4; k++) drawTailFin(ctx, lw, FIN_ORDER[k], uc); drawTailFan(ctx, lw, uc); } else { drawTailFan(ctx, lw, uc); for (let k = 0; k < 4; k++) drawTailFin(ctx, lw, FIN_ORDER[k], uc); }
}
function drawTailFin(ctx, lw, i, uc) {
  const P = POSE, T = WHALE_MARKS.tail, ax = FIN_AXES[i], vert = ax[2] !== 0, sway = P.rudder * (vert ? 1 : .5);
  ctx.fillStyle = C.hide; ctx.strokeStyle = C.outline; ctx.lineWidth = lw * 1.2; ctx.beginPath();
  for (let k = 0; k < 4; k++) { const q = FIN_SHAPE[k], df = q[0] * T.chord, sp = q[1] * T.span, f = T.f + df, sw = -df * sway, r = ax[1] * sp + (vert ? sw : 0), u = uc + ax[2] * sp + (vert ? 0 : sw * ax[1]); const p = bodyScr(f, r, u); if (!k) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  { const a = bodyScr(T.f - .1, ax[1] * T.span * .55, uc + ax[2] * T.span * .55), b = bodyScr(T.f - T.chord * .8, ax[1] * T.span * .55, uc + ax[2] * T.span * .55); ctx.strokeStyle = C.rail; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } // a pewter spar
}
const FIN_SHAPE = Object.freeze([[0, .08], [-.18, 1], [-.82, .96], [-1, .08]]); // a tail fin's outline: [share of the chord back, share of the span out]
function drawTailFan(ctx, lw, uc) {
  const P = POSE, T = WHALE_MARKS.tail, n = 16; let m = 0;
  for (let k = 0; k < n; k++) { const a = k / n * TAU, p = bodyScr(T.fan, Math.cos(a) * T.fanR, uc + Math.sin(a) * T.fanR); TAILP[m++] = p.x; TAILP[m++] = p.y; }
  ctx.beginPath(); ctx.moveTo(TAILP[0], TAILP[1]); for (let k = 1; k < n; k++) ctx.lineTo(TAILP[k * 2], TAILP[k * 2 + 1]); ctx.closePath(); ctx.fillStyle = "rgba(24,30,38,.55)"; ctx.fill();
  ctx.strokeStyle = C.fanDark; ctx.lineWidth = lw * 4; ctx.stroke(); ctx.strokeStyle = C.rail; ctx.lineWidth = lw * 1.4; ctx.stroke(); // the duct
  const h = bodyScr(T.fan, 0, uc), hx = h.x, hy = h.y; ctx.strokeStyle = C.fan; ctx.lineWidth = Math.max(1, lw * 2.2); ctx.lineCap = "round";
  for (let b = 0; b < 4; b++) { const a = P.tailFan + b * TAU / 4, p = bodyScr(T.fan, Math.cos(a) * T.fanR * .9, uc + Math.sin(a) * T.fanR * .9); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(p.x, p.y); ctx.stroke(); }
  disc(ctx, hx, hy, S_ * .08 * P.scale, C.gunDark); disc(ctx, hx - S_ * .02, hy - S_ * .02, S_ * .03 * P.scale, C.railHi);
}
// A gun sponson on the flank: a pewter blister on its mount, its twin barrels stowed pointing forward along the hull or swung toward the
// aim (muzzle flash, recoil).
function drawGun(ctx, e, side, lw) {
  const P = POSE, M = WHALE_MARKS, g = bodyScr(M.gun[0], M.gun[1] * side, M.gun[2]), gx = g.x, gy = g.y; bodyToWorld(P, M.gun[0], M.gun[1] * side, M.gun[2], Q);
  bodyDir(P, 1, .12 * side, 0, DIR); const bx = DIR.x, by = DIR.y, bz = DIR.z, ax = Math.cos(P.gunAim), ay = Math.sin(P.gunAim), k = P.gun, dx = bx * (1 - k) + ax * k, dy = by * (1 - k) + ay * k, dz = bz * (1 - k) - .45 * k, m = Math.hypot(dx, dy, dz) || 1;
  const L2 = M.gunLen * P.scale * (1 - .2 * P.fire * P.gun), end = scr(Q.x + dx / m * L2, Q.y + dy / m * L2, Q.z + dz / m * L2), ex = end.x, ey = end.y, px = -(ey - gy), py = ex - gx, pm = Math.hypot(px, py) || 1, o = S_ * .05 * P.scale;
  ctx.lineCap = "round";
  for (const sg of [1, -1]) { const ox2 = px / pm * o * sg, oy2 = py / pm * o * sg; ctx.strokeStyle = C.gunDark; ctx.lineWidth = lw * 3.8; ctx.beginPath(); ctx.moveTo(gx + ox2, gy + oy2); ctx.lineTo(ex + ox2, ey + oy2); ctx.stroke(); ctx.strokeStyle = C.gun; ctx.lineWidth = lw * 1.5; ctx.stroke(); }
  oval(ctx, gx, gy, S_ * .22 * P.scale, S_ * .16 * P.scale, 0, C.gunDark); oval(ctx, gx - S_ * .03, gy - S_ * .04, S_ * .15 * P.scale, S_ * .1 * P.scale, 0, C.keel); disc(ctx, gx - S_ * .06, gy - S_ * .07, S_ * .04 * P.scale, C.railHi); // the pod, lit on its top
  disc(ctx, gx + S_ * .08 * side, gy, S_ * .03 * P.scale, C.glass); // its sight glass
  if (P.fire > .3 && P.gun > .5) { disc(ctx, ex, ey, S_ * .26 * P.fire, C.muzzle); disc(ctx, ex, ey, S_ * .13 * P.fire, C.flash); }
}
// The rocket racks either side of the keel: a pewter rail with its rockets slung nose forward (ivory, teal noses, copper fins).
function drawRacks(ctx, lw, near) {
  const R = WHALE_MARKS.racks, r = R.r * near;
  const a = bodyScr(R.f0, r, R.u + .08), b = bodyScr(R.f1, r, R.u + .08); ctx.strokeStyle = C.railDark; ctx.lineWidth = lw * 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = C.railHi; ctx.lineWidth = lw * .8; ctx.stroke();
  for (let i = 0; i < R.n; i++) { const f = R.f0 + .14 + (R.f1 - R.f0 - .4) * i / Math.max(1, R.n - 1), t0 = bodyScr(f - .2, r * 1.04, R.u - .04), x0 = t0.x, y0 = t0.y, t1 = bodyScr(f + .26, r * 1.04, R.u - .04), x1 = t1.x, y1 = t1.y;
    ctx.strokeStyle = C.rocketFin; ctx.lineWidth = lw * 5; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * .12, y0 + (y1 - y0) * .12); ctx.stroke();
    ctx.strokeStyle = C.rocket; ctx.lineWidth = lw * 3.8; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x0 + (x1 - x0) * .12, y0 + (y1 - y0) * .12); ctx.lineTo(x1, y1); ctx.stroke();
    disc(ctx, x1, y1, lw * 2.1, C.rocketNose); }
}
// The gondola keel under the whale: a long pewter pod with a teal stripe and hazard chevrons; clamshell bay doors that swing open; the
// Great Bomb on its cradle when lowered.
function drawKeel(ctx, lw, t) {
  const P = POSE, K = WHALE_MARKS.keel, B = WHALE_MARKS.bay, u0 = K.u, u1 = K.u - K.depth;
  const pts = HULLP; let n = 0;
  for (let k = 0; k <= 6; k++) { const f = K.f0 + (K.f1 - K.f0) * k / 6, taper = Math.sin(Math.PI * (.08 + .84 * k / 6)) ** .5; for (const side of [1, -1]) for (const u of [u0, u1]) { const p = bodyScr(f, K.half * taper * side, u + (u === u1 ? (1 - taper) * K.depth * .6 : 0)); pts[n * 2] = p.x; pts[n * 2 + 1] = p.y; n++; } }
  n = hull(pts, n); ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 1; i < n; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]); ctx.closePath(); ctx.fillStyle = C.keelDark; ctx.fill(); ctx.strokeStyle = C.outline; ctx.lineWidth = lw * 1.2; ctx.stroke();
  { const a = bodyScr(K.f0 + .25, 0, u0 - .04), b = bodyScr(K.f1 - .2, 0, u0 - .04); ctx.strokeStyle = C.keel; ctx.lineWidth = lw * 3.4; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = C.railHi; ctx.lineWidth = lw * .7; ctx.stroke(); } // the pod's lit shoulder
  { const a = bodyScr(K.f0 + .2, 0, u0 - K.depth * .5), b = bodyScr(K.f1 - .1, 0, u0 - K.depth * .5); ctx.strokeStyle = C.stripe; ctx.lineWidth = lw * 1.6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  ctx.strokeStyle = C.hazard; ctx.lineWidth = lw * 1.2; for (let i = 0; i < 4; i++) { const f = B.f0 + .1 + i * .3, a = bodyScr(f, -K.half * .5, u1 + .06), m = bodyScr(f + .12, 0, u1 + .02), b = bodyScr(f, K.half * .5, u1 + .06); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(m.x, m.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } // the bay's hazard chevrons
  if (P.bay > .03) { const open = P.bay, depth = u1;
    const c0 = bodyScr(B.f0, -B.half, depth), c1 = bodyScr(B.f1, -B.half, depth), c2 = bodyScr(B.f1, B.half, depth), c3 = bodyScr(B.f0, B.half, depth);
    ctx.fillStyle = "rgba(14,16,20,.92)"; ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.lineTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(c3.x, c3.y); ctx.closePath(); ctx.fill();
    for (const side of [1, -1]) { const ang = open * 1.25, dr = Math.sin(ang) * B.half * side, du = -Math.cos(ang) * B.half; const h0 = bodyScr(B.f0, B.half * side, depth), h1 = bodyScr(B.f1, B.half * side, depth), e1 = bodyScr(B.f1, B.half * side + dr * .7, depth - Math.sin(ang) * .22), e0 = bodyScr(B.f0, B.half * side + dr * .7, depth - Math.sin(ang) * .22);
      ctx.fillStyle = C.keelDark; ctx.strokeStyle = C.outline; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(h0.x, h0.y); ctx.lineTo(h1.x, h1.y); ctx.lineTo(e1.x, e1.y); ctx.lineTo(e0.x, e0.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = C.hazard; ctx.lineWidth = lw * 1.2; ctx.beginPath(); ctx.moveTo((h0.x + e0.x) / 2, (h0.y + e0.y) / 2); ctx.lineTo((h1.x + e1.x) / 2, (h1.y + e1.y) / 2); ctx.stroke(); } }
}
function drawCradle(ctx, t) { const P = POSE, K = WHALE_MARKS.keel, B = WHALE_MARKS.bay, c = bodyScr((B.f0 + B.f1) / 2, 0, K.u - K.depth - .25 - P.cradle * .55); drawGreatBomb(ctx, c.x, c.y, S_ * P.scale, P.yaw, 0, t); }
// The gasbag's gores: stitched seams along every rib line, from the nose point back to the tail cap, over the faces shown.
function drawSeams(ctx, lw) {
  const Lf = BODY, { NS, NT, PX, PY, FACE, ST, STF } = Lf, M = WHALE_MARKS; ctx.lineCap = "round";
  for (let j = 0; j < NT; j++) { if (ST[j] < M.envelopeLow + .02) continue;
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C.stitch : C.seam; ctx.lineWidth = pass ? lw * .55 : lw * 1.1; if (pass) dashSet(ctx, S_ * .05, S_ * .06); ctx.beginPath(); let on = false;
      for (let i = 0; i < NS; i++) { if (STF[i] < M.envelopeEnd + .3) { on = false; continue; } const k = i * NT + j, show = (i < NS - 1 && FACE[k]) || (i > 0 && FACE[(i - 1) * NT + j]) || FACE[i * NT + (j + NT - 1) % NT];
        if (show) { if (!on) ctx.moveTo(PX[k], PY[k] + (pass ? lw : 0)); else ctx.lineTo(PX[k], PY[k] + (pass ? lw : 0)); on = true; } else on = false; }
      ctx.stroke(); if (pass) ctx.setLineDash?.(NO_DASH); } }
}
// Old repairs on the envelope: a few stitched patches of fresher canvas, on the faces shown.
const PATCHES = Object.freeze([[.85, 1.15], [-1.2, 1.9]]);
function drawPatches(ctx, lw) {
  for (const [f, a0] of PATCHES) { if (!shown(BODY, f, a0)) continue; let n = 0;
    for (const [df, da] of [[-.2, -.22], [.2, -.24], [.22, .2], [-.18, .24]]) { const p = surf(WHALE_SECTIONS, f + df, a0 + da, 1.01); PATCH[n++] = p.x; PATCH[n++] = p.y; }
    ctx.beginPath(); ctx.moveTo(PATCH[0], PATCH[1]); for (let i = 2; i < 8; i += 2) ctx.lineTo(PATCH[i], PATCH[i + 1]); ctx.closePath(); ctx.fillStyle = "rgba(240,206,140,.38)"; ctx.fill();
    dashSet(ctx, S_ * .035, S_ * .04); ctx.strokeStyle = C.seam; ctx.lineWidth = Math.max(1, lw * .8); ctx.stroke(); ctx.setLineDash?.(NO_DASH); }
}
const PATCH = new Float64Array(8);
// Burst gasbag panels: a torn hole in the envelope's crown with a strip of canvas flapping in the wind.
function drawPanels(ctx, t, lw) {
  const P = POSE; for (let i = 0; i < P.panels; i++) { const f = WHALE_MARKS.panels[i], a = Math.PI / 2 + (i % 2 ? .35 : -.35); if (!shown(BODY, f, a)) continue;
    const c = surf(WHALE_SECTIONS, f, a, 1.0); oval(ctx, c.x, c.y, S_ * .4 * P.scale, S_ * .2 * P.scale, -P.yaw * .4, C.torn); ctx.strokeStyle = C.tornEdge; ctx.lineWidth = lw; ctx.beginPath();
    for (let k = 0; k <= 10; k++) { const aa = k / 10 * TAU, rr = (k % 2 ? .76 : 1) * S_ * P.scale; const x = c.x + Math.cos(aa) * .4 * rr, y = c.y + Math.sin(aa) * .2 * rr; if (!k) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
    const flap = Math.sin(t * 9 + i * 2) * .5; ctx.fillStyle = C.envelopeDark; ctx.beginPath(); ctx.moveTo(c.x - S_ * .2, c.y); ctx.quadraticCurveTo(c.x - S_ * .05, c.y - S_ * (.25 + .15 * flap), c.x + S_ * (.25 + .1 * flap), c.y - S_ * (.18 + .2 * flap)); ctx.lineTo(c.x + S_ * .05, c.y + S_ * .04); ctx.closePath(); ctx.fill(); }
}
// The rigging: tarred girth straps over the gasbag's crown from the harness belt on one flank to the belt on the other, a pewter cleat
// where each meets the near belt.
function drawRigging(ctx, lw, near) {
  const a0 = Math.asin(WHALE_FORM.rail); ctx.lineCap = "round";
  for (const f of WHALE_MARKS.straps) {
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C.ropeHi : C.rope; ctx.lineWidth = pass ? lw * .8 : lw * 2.8; ctx.beginPath(); let on = false;
      for (let k = 0; k <= 12; k++) { const a = a0 + (Math.PI - 2 * a0) * k / 12; if (!shown(BODY, f, a)) { on = false; continue; } const p = surf(WHALE_SECTIONS, f, a, 1.015); if (!on) ctx.moveTo(p.x, p.y - (pass ? lw * .5 : 0)); else ctx.lineTo(p.x, p.y - (pass ? lw * .5 : 0)); on = true; }
      ctx.stroke(); }
    const ang = near > 0 ? a0 : Math.PI - a0; if (!shown(BODY, f, ang)) continue; const b = surf(WHALE_SECTIONS, f, ang, 1.03), bx = b.x, by = b.y;
    disc(ctx, bx, by, S_ * .055 * POSE.scale, C.railDark); disc(ctx, bx - S_ * .012, by - S_ * .012, S_ * .025 * POSE.scale, C.railHi); }
}
const HULLP = new Float64Array(64), HTMP = new Float64Array(64), HIDX = new Int32Array(32);
// The convex hull of n points in pts (x, y pairs), written back into pts; returns its count (monotone chain; no allocation).
function hull(pts, n) {
  for (let i = 0; i < n; i++) HIDX[i] = i;
  for (let i = 1; i < n; i++) { const k = HIDX[i]; let j = i - 1; while (j >= 0 && (pts[HIDX[j] * 2] > pts[k * 2] || (pts[HIDX[j] * 2] === pts[k * 2] && pts[HIDX[j] * 2 + 1] > pts[k * 2 + 1]))) { HIDX[j + 1] = HIDX[j]; j--; } HIDX[j + 1] = k; }
  let m = 0; const cr = (o, a, b) => (HTMP[a * 2] - HTMP[o * 2]) * (pts[b * 2 + 1] - HTMP[o * 2 + 1]) - (HTMP[a * 2 + 1] - HTMP[o * 2 + 1]) * (pts[b * 2] - HTMP[o * 2]);
  for (let i = 0; i < n; i++) { const k = HIDX[i]; while (m >= 2 && cr(m - 2, m - 1, k) <= 0) m--; HTMP[m * 2] = pts[k * 2]; HTMP[m * 2 + 1] = pts[k * 2 + 1]; m++; }
  for (let i = n - 2, lo = m + 1; i >= 0; i--) { const k = HIDX[i]; while (m >= lo && cr(m - 2, m - 1, k) <= 0) m--; HTMP[m * 2] = pts[k * 2]; HTMP[m * 2 + 1] = pts[k * 2 + 1]; m++; }
  m = Math.max(0, m - 1); for (let i = 0; i < m * 2; i++) pts[i] = HTMP[i]; return m;
}

// ---------------------------------------------------------------- the payloads (shared by both passes)
// The Great Bomb (the Hushfall): a plump finned iron-blue bomb with a glowing teal band, its nose round, an ivory ring tail; `drogue`
// 0..1 a little parachute fluttering above it as it falls. (x, y) its centre on screen, `u` pixels a tile.
export function drawGreatBomb(ctx, x, y, u, yaw, drogue, t) {
  const L2 = .85 * u, R = .36 * u, c = Math.cos(yaw), s2 = Math.sin(yaw) * SQ;
  if (drogue > .02) { const dy = -L2 * 1.5 - u * .45 * drogue, sway = Math.sin(t * 7) * u * .06; ctx.strokeStyle = "rgba(60,50,40,.7)"; ctx.lineWidth = Math.max(1, u * .015); ctx.beginPath(); ctx.moveTo(x - R * .6, y - L2 * .7); ctx.lineTo(x + sway - u * .3, y + dy + u * .12); ctx.moveTo(x + R * .6, y - L2 * .7); ctx.lineTo(x + sway + u * .3, y + dy + u * .12); ctx.stroke();
    ctx.fillStyle = C.drogue; ctx.beginPath(); ctx.ellipse(x + sway, y + dy + u * .1, u * .36 * drogue, u * .16, 0, Math.PI, TAU); ctx.fill(); ctx.strokeStyle = C.bombBand; ctx.lineWidth = Math.max(1, u * .03); ctx.stroke(); }
  // nose down: tail fins above, the body, the band, the nose below
  ctx.fillStyle = C.bombFin; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + k * R * .5, y - L2 * .6); ctx.lineTo(x + k * R * 1.3, y - L2 * 1.05); ctx.lineTo(x + k * R * .2, y - L2 * 1.05); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = C.bomb; ctx.beginPath(); ctx.ellipse(x, y, R, L2, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = "rgba(10,12,16,.7)"; ctx.lineWidth = Math.max(1, u * .02); ctx.stroke();
  ctx.fillStyle = C.bombBand; ctx.fillRect(x - R * .98, y - L2 * .08, R * 1.96, L2 * .14);
  disc(ctx, x - R * .4, y - L2 * .4, R * .22, "rgba(200,220,240,.35)"); void c; void s2;
}
// A rocket on screen at (x, y) heading (hx, hy) on screen; `big` the heavy one; `homing` a teal-nosed seeker with a blinking eye.
function drawRocket(ctx, x, y, hx, hy, u, big, homing, t, quiet) {
  const m = Math.hypot(hx, hy) || 1, ax = hx / m, ay = hy / m, px = -ay, py = ax, Lr = (big ? .95 : .55) * u, R = (big ? .17 : .1) * u;
  // exhaust: a flickering flame and a puff trail behind it
  const fl = quiet ? .8 : .7 + .3 * Math.sin(t * 40 + x); ctx.fillStyle = "rgba(255,170,70,.85)"; ctx.beginPath(); ctx.moveTo(x - ax * Lr * .5 + px * R * .8, y - ay * Lr * .5 + py * R * .8); ctx.lineTo(x - ax * Lr * (1.2 + .5 * fl), y - ay * Lr * (1.2 + .5 * fl)); ctx.lineTo(x - ax * Lr * .5 - px * R * .8, y - ay * Lr * .5 - py * R * .8); ctx.closePath(); ctx.fill();
  for (let k = 1; k <= 3; k++) { ctx.globalAlpha *= .5; disc(ctx, x - ax * Lr * (1 + k * .55), y - ay * Lr * (1 + k * .55), R * (1 + k * .6), C.puff); ctx.globalAlpha *= 2; }
  // fins, body, nose
  ctx.fillStyle = C.rocketFin; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x - ax * Lr * .2 + px * R * k, y - ay * Lr * .2 + py * R * k); ctx.lineTo(x - ax * Lr * .55 + px * R * 2.4 * k, y - ay * Lr * .55 + py * R * 2.4 * k); ctx.lineTo(x - ax * Lr * .5 + px * R * k, y - ay * Lr * .5 + py * R * k); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = C.rocket; ctx.lineCap = "round"; ctx.lineWidth = R * 2; ctx.beginPath(); ctx.moveTo(x - ax * Lr * .5, y - ay * Lr * .5); ctx.lineTo(x + ax * Lr * .3, y + ay * Lr * .3); ctx.stroke();
  ctx.strokeStyle = C.rocketFin; ctx.lineWidth = R * 2; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(x - ax * Lr * .05, y - ay * Lr * .05); ctx.lineTo(x + ax * Lr * .05, y + ay * Lr * .05); ctx.stroke(); // a copper band
  disc(ctx, x + ax * Lr * .38, y + ay * Lr * .38, R * 1.02, homing ? C.rocketNose : big ? C.rocketFin : C.rocketNose);
  if (homing && (quiet || Math.sin(t * 18) > 0)) disc(ctx, x + ax * Lr * .42, y + ay * Lr * .42, R * .45, "#ffef9a");
}
// The mushroom cloud (a Great Bomb's, or a small one from the Heavy Rocket): a fireball rising into a billowing cap on a stem, a collar
// round the stem, a skirt of dust; it rolls up, cools from orange to cream and grey, and thins away. (x, y) its ground point on screen.
export function drawMushroom(ctx, x, y, u, k, big, t, quiet) {
  const H = (big ? 4.6 : 1.9) * u, R = (big ? 1.9 : .8) * u, rise = Math.min(1, k / .22), fade = k < .7 ? 1 : Math.max(0, 1 - (k - .7) / .3), heat = Math.max(0, 1 - k * 2.2), roll = quiet ? 0 : t * .9;
  ctx.globalAlpha *= fade;
  // the dust skirt along the ground
  oval(ctx, x, y, R * (1 + k * .6), R * .32 * (1 + k * .4), 0, C.cloudDust);
  // the stem
  const top = y - H * rise, sw = R * .32 * (1 + k * .3); ctx.fillStyle = C.cloudStem; ctx.beginPath(); ctx.moveTo(x - sw * 1.4, y); ctx.quadraticCurveTo(x - sw * .7, (y + top) / 2, x - sw, top + R * .2); ctx.lineTo(x + sw, top + R * .2); ctx.quadraticCurveTo(x + sw * .7, (y + top) / 2, x + sw * 1.4, y); ctx.closePath(); ctx.fill();
  // the collar ring round the stem, partway up
  if (big && rise > .5) { const cy = y - H * rise * .55; oval(ctx, x, cy, R * .75, R * .17, 0, C.cloudRing); ctx.strokeStyle = C.cloudCapShade; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.ellipse(x, cy, R * .75, R * .17, 0, 0, Math.PI); ctx.stroke(); }
  // the cap: billows round its rim and over its crown, underlit while hot
  const cr = R * (.55 + .45 * rise), cyc = top; ctx.lineWidth = Math.max(1, u * .025);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + roll * .3, bx = x + Math.cos(a) * cr * .85, by = cyc + Math.sin(a) * cr * .28, br = cr * (.42 + .08 * Math.sin(i * 2.7 + roll));
    disc(ctx, bx, by + br * .15, br, C.cloudCapShade); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + roll * .5, bx = x + Math.cos(a) * cr * .45, by = cyc - cr * .25 + Math.sin(a) * cr * .15, br = cr * (.5 + .06 * Math.sin(i * 1.9 + roll)); disc(ctx, bx, by, br, C.cloudCap); }
  disc(ctx, x, cyc - cr * .45, cr * .55, C.cloudCap);
  if (heat > 0) { ctx.globalAlpha *= heat; oval(ctx, x, cyc + cr * .25, cr * 1.05, cr * .3, 0, C.cloudUnder); oval(ctx, x, y - H * rise * .2, sw * 1.6, H * rise * .25, 0, "rgba(255,190,100,.7)"); ctx.globalAlpha /= Math.max(.001, heat); }
  ctx.strokeStyle = "rgba(120,96,70,.35)"; ctx.beginPath(); ctx.arc(x, cyc - cr * .45, cr * .55, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  ctx.globalAlpha /= Math.max(.001, fade);
}

// ---------------------------------------------------------------- what flies (drawn with the whale)
// `after`: false draws the rounds and the payloads still in the bay's mouth (behind the hull); true the payloads clear of it and the blasts'
// rising fireballs (in front of it).
const CLEAR = .14; // s after launch a payload is clear of the hull
function drawAir(ctx, e, s, now, reduce, ox, oy, after) {
  const F = e.whaleFx; if (!F) return; const t = reduce ? 0 : now / 1000, gx = (x) => (x + .5) * s + ox, gy = (y, z) => (y + .6 - z) * s + oy;
  ctx.lineCap = "round";
  if (!after) { // rounds: bright tracers plunging from the guns to where they land
    for (const q of F.rounds) { if (!q.on) continue; const u = Math.min(1, q.t / (q.flight || 1)), x = q.x0 + (q.x1 - q.x0) * u, y = q.y0 + (q.y1 - q.y0) * u, z = q.z0 * (1 - u), u0 = Math.max(0, u - .35), x0 = q.x0 + (q.x1 - q.x0) * u0, y0 = q.y0 + (q.y1 - q.y0) * u0, z0 = q.z0 * (1 - u0);
      ctx.strokeStyle = "rgba(255,200,110,.5)"; ctx.lineWidth = Math.max(2, s * .09); ctx.beginPath(); ctx.moveTo(gx(x0), gy(y0, z0)); ctx.lineTo(gx(x), gy(y, z)); ctx.stroke(); ctx.strokeStyle = C.flash; ctx.lineWidth = Math.max(1, s * .035); ctx.stroke(); }
    drawClouds(ctx, e, s, now, reduce, ox, oy, false); }
  else { for (const q of F.rockets) { if (!q.on || q.type !== 2) continue; const m = Math.hypot(q.vx, q.vy) || 1; dashSet(ctx, s * .08, s * .1); ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(gx(q.x), gy(q.y, 0)); ctx.lineTo(gx(q.x + q.vx / m * 1.8), gy(q.y + q.vy / m * 1.8, 0)); ctx.stroke(); ctx.setLineDash?.(NO_DASH); } } // a homing rocket's aim line on the ground ahead of it
  for (const q of F.rockets) { if (!q.on || (q.t > CLEAR) !== after) continue; const x = gx(q.x), y = gy(q.y, q.z), hx = q.hx * s, hy = (q.hy - q.hz) * s; drawRocket(ctx, x, y, Math.abs(hx) + Math.abs(hy) > 1e-6 ? hx : 0, Math.abs(hx) + Math.abs(hy) > 1e-6 ? hy : 1, s, q.type === 1, q.type === 2, t, reduce); }
  for (const q of F.bombs) { if (!q.on || (q.t > CLEAR) !== after) continue; const x = gx(q.x), y = gy(q.y, q.z), u = Math.min(1, q.t / (q.fall || 1));
    if (q.great) drawGreatBomb(ctx, x, y, s, 0, Math.min(1, u * 3), t); else { ctx.fillStyle = C.bombFin; ctx.beginPath(); ctx.moveTo(x - s * .17, y - s * .42); ctx.lineTo(x + s * .17, y - s * .42); ctx.lineTo(x, y - s * .16); ctx.closePath(); ctx.fill(); oval(ctx, x, y, s * .16, s * .27, 0, C.bomb); ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(1, s * .02); ctx.stroke(); ctx.fillStyle = C.bombBand; ctx.fillRect(x - s * .16, y - s * .03, s * .32, s * .06); } }
  if (after) for (const q of F.bursts) { if (!q.on || (q.kind !== 2 && q.kind !== 4)) continue; const u = q.t / (q.total || 1); if (u > .45) continue; const big = q.kind === 4, k = u / .45, x = gx(q.x), y = gy(q.y, 0), r = q.r * s * (big ? .42 : .38);
    ctx.globalAlpha *= 1 - k; disc(ctx, x, y - r * (.6 + k * 1.2), r * (.7 + k * .5), "rgba(255,150,60,.85)"); disc(ctx, x, y - r * (.6 + k * 1.2), r * (.45 + k * .3), "#ffe2a0"); if (u < .12) disc(ctx, x, y - r * .4, r * .35, "#fffbe8"); ctx.globalAlpha /= Math.max(.001, 1 - k); } // a fireball rising off the blast
}
// The mushroom clouds: those behind the whale (`front` false) before its hull, those nearer the viewer after it.
function drawClouds(ctx, e, s, now, reduce, ox, oy, front) {
  const F = e.whaleFx; if (!F) return; const t = reduce ? 0 : now / 1000;
  for (const q of F.clouds) { if (!q.on || (q.y > e.y) !== front) continue; drawMushroom(ctx, (q.x + .5) * s + ox, (q.y + .6) * s + oy, s * (q.big ? q.r / SKY_WHALE.greatBomb.r : q.r / 1.3), q.t / (q.life || 1), q.big, t, reduce); }
}

// ---------------------------------------------------------------- its ground (before the actors)
// `quiet`: reduced motion (nothing pulses or flickers). `capture`: Close View's floor (only what lies on the ground; the whale's own mesh
// draws its payloads and the clouds stand up as bones of it).
export function drawSkyWhaleGround(ctx, e, s, now, opts = {}) {
  const F = e.whaleFx; if (!isSkyWhale(e)) return; const quiet = !!opts.quiet, capture = !!opts.capture, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s;
  S_ = s; OX = 0; OY = 0;
  // its shadow: the hull's outline flattened on the ground, wider and fainter the higher it flies
  if (!e.dead || (Number(e.whaleAlt) || 0) > .05) { whalePose(e, t, 0, POSE, 1); drawShadow(ctx, POSE, s, 0, 0, 1); }
  if (!F) return;
  for (const q of F.marks) { if (!q.on) continue; const warn = q.warn > 0 && q.warn < 50, a = warn ? 1 - q.warn / (q.total || 1) : q.warn >= 50 ? 0 : 1;
    if (q.kind === "tracer") { dashSet(ctx, s * .14, s * .12); ctx.strokeStyle = D.edge; ctx.lineWidth = lw * 1.2; ctx.beginPath(); ctx.moveTo(gx(q.x), gy(q.y)); ctx.lineTo(gx(q.x2), gy(q.y2)); ctx.stroke(); ctx.setLineDash?.(NO_DASH);
      ctx.fillStyle = D.fillStrong; ctx.beginPath(); ctx.arc(gx(q.x2), gy(q.y2), SKY_WHALE.guns.r * s, 0, TAU); ctx.fill(); ctx.strokeStyle = D.hot; ctx.lineWidth = lw; ctx.stroke(); continue; }
    if (q.kind === "lane") { const dx = q.x2 - q.x, dy = q.y2 - q.y, m = Math.hypot(dx, dy) || 1, px = -dy / m * q.w * s, py = dx / m * q.w * s, x0 = gx(q.x), y0 = gy(q.y), x1 = gx(q.x2), y1 = gy(q.y2);
      ctx.fillStyle = a > .7 ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = D.hot; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a); ctx.stroke(); continue; } // the lane fills toward its end as the dive comes
    if (q.kind === "lock") { const r = q.r * s * 1.25, x = gx(q.x), y = gy(q.y), chirp = Math.min(q.n, Math.floor(a * q.n + 1e-6) + 1); dashSet(ctx, s * .1, s * .1); ctx.strokeStyle = D.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(gx(e.x), gy(e.y)); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash?.(NO_DASH); ctx.strokeStyle = D.hot; ctx.lineWidth = lw * 1.6; // its aim line from the bay, the reticle
      ctx.beginPath(); ctx.arc(x, y, r * (1.3 - .3 * a), 0, TAU); ctx.stroke(); for (let k = 0; k < 4; k++) { const ang = k * Math.PI / 2 + (quiet ? 0 : t * 2); ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r * .6, y + Math.sin(ang) * r * .6); ctx.lineTo(x + Math.cos(ang) * r * 1.5, y + Math.sin(ang) * r * 1.5); ctx.stroke(); }
      for (let k = 0; k < q.n; k++) { disc(ctx, x - r + k * r, y - r * 1.7, s * .12, D.edge); disc(ctx, x - r + k * r, y - r * 1.7, s * .09, k < chirp ? D.hot : D.fill); } continue; } // its chirps: a pip lights for each
    if (q.kind === "ring" || q.kind === "great") { const big = q.kind === "great", x = gx(q.x), y = gy(q.y), r = q.r * s;
      ctx.fillStyle = a > .75 ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = big ? lw * 2 : lw; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
      if (q.warn >= 50) { if (!quiet && Math.sin(t * 8 + q.n) > 0) { ctx.strokeStyle = D.hot; ctx.beginPath(); ctx.arc(x, y, r * .55, 0, TAU); ctx.stroke(); } continue; } // a bomb run's ring before its bomb is loosed: it pulses
      ctx.fillStyle = D.fillStrong; ctx.beginPath(); ctx.arc(x, y, r * a, 0, TAU); ctx.fill(); ctx.strokeStyle = D.hot; ctx.lineWidth = lw * (big ? 1.6 : 1); ctx.beginPath(); ctx.arc(x, y, r * a, 0, TAU); ctx.stroke(); // the inner ring fills to the beat it lands
      if (big) { for (let k = 0; k < 12; k++) { const ang = k * TAU / 12 + (quiet ? 0 : t * .5); ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r * .92, y + Math.sin(ang) * r * .92); ctx.lineTo(x + Math.cos(ang) * r * 1.06, y + Math.sin(ang) * r * 1.06); ctx.stroke(); } } // the Great Bomb's ring: chevrons round its rim
      continue; } }
  // impacts and blasts on the ground
  for (const q of F.bursts) { if (!q.on) continue; const u = q.t / (q.total || 1), x = gx(q.x), y = gy(q.y), r = q.r * s; ctx.globalAlpha = Math.max(0, 1 - u);
    if (q.kind === 1) { // a round's impact: a dirt ring, a spray of clods thrown up and out (falling back), a puff of dust
      oval(ctx, x, y, r * (.4 + u * .7), r * (.25 + u * .3), 0, "rgba(96,74,52,.55)"); oval(ctx, x, y - r * .15 * u, r * (.25 + u * .5), r * (.2 + u * .35), 0, C.cloudDust);
      if (!capture) for (let k = 0; k < 5; k++) { const ang = (k - 2) * .55, h = Math.sin(Math.PI * Math.min(1, u * 1.3)) * s * (.32 + .1 * (k % 2)); disc(ctx, x + Math.sin(ang) * r * (.3 + u * 1.1), y - h + Math.cos(ang) * r * .1, s * (.045 + .015 * (k % 3)), "rgba(110,86,60,.8)"); } }
    else if (q.kind === 3) { for (let k = 0; k < 6; k++) { const ang = k * 1.05; disc(ctx, x + Math.cos(ang) * r * u, y - (capture ? 0 : SKY_WHALE.alt.cruise * s * .6) + Math.sin(ang) * r * .5 * u, s * (.18 + .25 * u), C.puff); } }
    else { const big = q.kind === 4; if (u < .15) disc(ctx, x, y - r * .1, r * (big ? .45 : .6) * (1 - u * 5), "#fff4d0"); oval(ctx, x, y, r * (.5 + .7 * u), r * (.5 + .7 * u) * .55, 0, big ? "rgba(255,150,60,.5)" : "rgba(255,160,70,.55)");
      ctx.strokeStyle = C.flash; ctx.lineWidth = lw * (big ? 3 : 1.4); ctx.beginPath(); ctx.ellipse(x, y, r * (.6 + u * (big ? 1.1 : .7)), r * (.6 + u * (big ? 1.1 : .7)) * .55, 0, 0, TAU); ctx.stroke();
      oval(ctx, x, y, r * .7, r * .38, 0, C.scorch); }
    ctx.globalAlpha = 1; }
  // where a cloud stands, a scorched ring on the ground (Close View's floor shows it under the cloud's own mesh)
  for (const q of F.clouds) { if (!q.on) continue; const k = q.t / (q.life || 1); ctx.globalAlpha = Math.max(0, 1 - k); oval(ctx, gx(q.x), gy(q.y), q.r * s * .8, q.r * s * .42, 0, C.scorch); ctx.globalAlpha = 1; }
  // in Close View's floor, the payloads' shadows (their bodies are the mesh's)
  if (capture) { for (const q of F.rockets) if (q.on) oval(ctx, gx(q.x), gy(q.y), s * (q.type === 1 ? .3 : .18), s * .08, 0, "rgba(0,0,0,.28)"); for (const q of F.bombs) if (q.on) oval(ctx, gx(q.x1), gy(q.y1), s * (q.great ? .5 : .2) * (.4 + .6 * Math.min(1, q.t / (q.fall || 1))), s * .12, 0, "rgba(0,0,0,.3)"); }
  else { for (const q of F.rockets) if (q.on) oval(ctx, gx(q.x), gy(q.y), s * (q.type === 1 ? .3 : .18), s * .08, 0, "rgba(0,0,0,.22)"); for (const q of F.bombs) if (q.on) oval(ctx, gx(q.x1), gy(q.y1), s * (q.great ? .5 : .2) * (.4 + .6 * Math.min(1, q.t / (q.fall || 1))), s * .12, 0, "rgba(0,0,0,.3)"); }
}
// The shadow: the hull's plan (its outline at its widest) laid flat, softened, wider and fainter the higher it flies.
const SHADOW_STYLE = Array.from({ length: 24 }, (_, i) => `rgba(0,0,0,${(i / 46).toFixed(3)})`);
const shadowStyle = (a) => SHADOW_STYLE[Math.max(0, Math.min(SHADOW_STYLE.length - 1, Math.round(a * 46)))];
function drawShadow(ctx, P, s, ox, oy, k) {
  const W = WHALE_SHADOW, spread = 1 + W.grow * P.alt, a = Math.max(.12, W.alpha - W.fade * P.alt) * k, Ls = 2.75 * spread * P.scale, Wd = 1.2 * W.base * spread * P.scale, x = P.x * s + ox, y = (P.y + .1) * s + oy;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.rotate(P.yaw);
  ctx.fillStyle = shadowStyle(a * .55); ctx.beginPath(); ctx.ellipse(0, 0, Ls * s, Wd * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = shadowStyle(a * .5); ctx.beginPath(); ctx.ellipse(s * .2, 0, Ls * s * .78, Wd * s * .75, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-Ls * s * .95, 0); ctx.lineTo(-Ls * s * 1.15, -Wd * s * .9); ctx.lineTo(-Ls * s * 1.02, 0); ctx.lineTo(-Ls * s * 1.15, Wd * s * .9); ctx.closePath(); ctx.fill(); // the fluke's shadow
  ctx.beginPath(); ctx.moveTo(s * .9, 0); ctx.lineTo(s * .3, Wd * s * 1.55); ctx.lineTo(-s * .1, Wd * s * 1.5); ctx.lineTo(s * .3, 0); ctx.moveTo(s * .9, 0); ctx.lineTo(s * .3, -Wd * s * 1.55); ctx.lineTo(-s * .1, -Wd * s * 1.5); ctx.lineTo(s * .3, 0); ctx.fill(); // the fins'
  ctx.restore();
}

// ---------------------------------------------------------------- Payload Bay's mini-rockets (the Wayfarer's Echo; sky-whale-echo.ts)
// Small teal-nosed rockets curling in at their foes, a short exhaust behind each. Drawn on the ground pass (they skim low), so Close
// View's floor shows them too.
export function drawPayloadRockets(ctx, rockets, s, now, quiet = false) {
  if (!rockets) return; const t = quiet ? 0 : now / 1000;
  for (const q of rockets) { if (!q.on) continue; const x = (q.x + .5) * s, y = (q.y + .45 - .35) * s; oval(ctx, (q.x + .5) * s, (q.y + .6) * s, s * .12, s * .05, 0, "rgba(0,0,0,.22)"); drawRocket(ctx, x, y, q.vx, q.vy, s * .7, false, true, t, quiet); }
}
