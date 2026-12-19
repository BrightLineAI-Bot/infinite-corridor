// Thunderbelly in Standard View: seen from above and a little in front, as every creature here, flying high over its own shadow. The
// hull is drawn as a faceted, lit surface from the shared rig (sky-whale-rig.ts: the same sections and transform the Close View lays its
// bones on): only the faces turned toward the viewer, each lit from the upper left, coloured by what it is (the sun-bleached gores of the
// gas envelope with their stitched seams, the slate whale hide of the head and flanks, the pale pleated throat and belly), a pewter rail
// with glowing portholes where envelope meets hide, a heavy-lidded amber eye low on the head, a jaw line that opens on a comb of baleen,
// pectoral fins with ducted fans at their tips, a fluke that beats, two repeating guns flanking the tail stock, the gondola keel with its
// clamshell bay doors and (when it is lowered) the Great Bomb on its cradle. Burst gasbag panels show as torn, flapping patches.
//
// Its ground (drawSkyWhaleGround, before the actors): its shadow (wider and fainter the higher it flies), every mark in DANGER pink while
// it warns (rings filling to the beat their rocket or bomb lands, the swoop's lane, the guns' dotted tracers, the homing lock's reticle
// and chirps, the Great Bomb's enormous ring and the inner ring that fills it), impacts, blasts and scorch. What is in the air (rounds,
// rockets with their exhaust, bombs falling, the mushroom clouds) is drawn with the whale (drawSkyWhale); Close View's floor capture
// takes only what lies on the ground, and its own mesh draws what flies. Reads only the pose contract; nothing allocated per frame
// beyond canvas calls (styles precomputed, scratch at module scope).
import { SKY_WHALE, isSkyWhale } from "./sky-whale.ts";
import { WHALE_SECTIONS, WHALE_MARKS, WHALE_SHADOW, createWhalePose, whalePose, bodyToWorld, bodyDir, sectionAt } from "./sky-whale-rig.ts";

const TAU = Math.PI * 2;
export const WHALE_ART = Object.freeze({
  envelope: "#d2aa6c", envelopeAlt: "#b98d52", envelopeDark: "#7e5d33", seam: "rgba(74,50,24,.62)", stitch: "rgba(245,226,186,.45)",
  hide: "#40566b", hideDark: "#26384a", belly: "#dcd4c0", pleat: "rgba(120,110,92,.55)", rail: "#a3acb6", railDark: "#59616c", railHi: "rgba(240,246,252,.75)",
  glass: "#64e3d2", glassHot: "#c8fff6", eyeWhite: "#f1e7d0", iris: "#e3a92e", pupil: "#1b130c", lid: "#33475a", baleen: "#e9dfc6", mouth: "#1d1416",
  keel: "#8e99a5", keelDark: "#4e5864", stripe: "#3fc4b4", fan: "#b9c2cc", fanDark: "#4a525c", gun: "#59636e", gunDark: "#2c333b", muzzle: "#ffd27a", flash: "#fff6d8",
  rocket: "#efe8d8", rocketNose: "#2fb3a3", rocketFin: "#c46a2c", bomb: "#2c3644", bombBand: "#4fd8c4", bombFin: "#e8e0cc", drogue: "#efe6cf",
  torn: "#3a2b1c", tornEdge: "#e6c98f", puff: "rgba(238,232,220,.8)", outline: "rgba(18,16,20,.55)",
  cloudCap: "#f3ead6", cloudCapShade: "#d8bfa0", cloudUnder: "#ff9a4a", cloudStem: "#cdb79a", cloudRing: "#efe2c8", cloudDust: "rgba(186,160,120,.55)", scorch: "rgba(32,22,14,.45)",
});
const C = WHALE_ART;
export const WHALE_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const D = WHALE_DANGER;
export const WHALE_FORM = Object.freeze({ squash: .55, stations: 30, around: 20, levels: 18, rail: WHALE_MARKS.rail, head: 1.62, tailEnd: -2.05, belly: -.42 });
const SQ = WHALE_FORM.squash;
// The viewer and the light, as world directions (+x east, +y south toward the viewer, +z up).
const V = norm3(0, .876, .482), L = norm3(-.45, -.4, .8);
function norm3(x, y, z) { const m = Math.hypot(x, y, z) || 1; return Object.freeze([x / m, y / m, z / m]); }

// ---------------------------------------------------------------- precomputed: stations along the hull, ring angles, styles
const NS = WHALE_FORM.stations, NT = WHALE_FORM.around, F0 = WHALE_SECTIONS[0][0], F1 = WHALE_SECTIONS[WHALE_SECTIONS.length - 1][0];
const STF = new Float64Array(NS), SRR = new Float64Array(NS), SRU = new Float64Array(NS), SUC = new Float64Array(NS), CT = new Float64Array(NT), ST = new Float64Array(NT);
{ const q = { rr: 0, ru: 0, uc: 0 }; for (let i = 0; i < NS; i++) { const k = i / (NS - 1); STF[i] = F0 + (F1 - F0) * k; sectionAt(STF[i], q); SRR[i] = q.rr; SRU[i] = q.ru; SUC[i] = q.uc; } }
for (let j = 0; j < NT; j++) { const a = -Math.PI / 2 + (j + .5) * TAU / NT; CT[j] = Math.cos(a); ST[j] = Math.sin(a); }
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// material × light level: envelope, envelope (alternate gore), hide, belly, keel
const MATS = [C.envelope, C.envelopeAlt, C.hide, C.belly, C.keel].map(hexRgb), LV = WHALE_FORM.levels;
const STYLE = MATS.map((m) => { const out = []; for (let k = 0; k < LV; k++) { const l = .38 + .72 * k / (LV - 1); out.push(`rgb(${Math.min(255, Math.round(m[0] * l))},${Math.min(255, Math.round(m[1] * l))},${Math.min(255, Math.round(m[2] * l))})`); } return Object.freeze(out); });
const JIT = new Int8Array(NS * NT); for (let i = 0; i < NS * NT; i++) { const h = (Math.imul(i + 7, 2654435761) >>> 0) % 7; JIT[i] = h === 0 ? 1 : h === 1 ? -1 : 0; } // a painter's unevenness: now and then a face a shade off

// ---------------------------------------------------------------- scratch
const PW = new Float64Array(NS * NT * 3), PX = new Float64Array(NS * NT), PY = new Float64Array(NS * NT), FACE = new Int8Array(NS * NT);
const POSE = createWhalePose(), Q = { x: 0, y: 0, z: 0 }, Q2 = { x: 0, y: 0, z: 0 }, DIR = { x: 0, y: 0, z: 0 }, SX = { x: 0, y: 0 }, SEC = { rr: 0, ru: 0, uc: 0 };
let S_ = 48, OX = 0, OY = 0, BY = 0;
// A world point (tiles; z up) on screen: the hull's own offsets foreshortened (the view's slant), its height lifted.
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (BY + (y - BY) * SQ - z) * S_ + OY; return SX; }
function bodyScr(f, r, u) { bodyToWorld(POSE, f, r, u, Q); return scr(Q.x, Q.y, Q.z); }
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
// The hull, its fittings and its face, back to front.
function drawHull(ctx, e, t, reduce) {
  const P = POSE, lw = Math.max(1, S_ * .02 * P.scale);
  bodyDir(P, 0, 1, 0, DIR); const rightNear = DIR.x * V[0] + DIR.y * V[1] + DIR.z * V[2] > 0; // which flank faces the viewer
  bodyDir(P, 0, 0, -1, DIR); const bellyShows = DIR.x * V[0] + DIR.y * V[1] + DIR.z * V[2] > -.15;
  // the far side's fin, fan and gun; the keel under the far flank
  for (const side of rightNear ? [-1] : [1]) { drawFin(ctx, side, t, lw); drawGun(ctx, e, side, lw); }
  drawFluke(ctx, lw, true);
  const bayOut = POSE.bay > .05 || POSE.cradle > .03; // open, its doors and payload hang below the hull: drawn over it
  if (!bellyShows && !bayOut) drawKeel(ctx, lw, t);
  // the hull's faces turned toward the viewer
  hullPoints(); hullFaces(ctx); hullOutline(ctx, lw);
  drawSeams(ctx, lw); drawPatches(ctx, lw); drawRail(ctx, lw, rightNear, t); drawPanels(ctx, t, lw);
  drawHead(ctx, e, lw, rightNear, t);
  if (bellyShows || bayOut) drawKeel(ctx, lw, t);
  drawFluke(ctx, lw, false);
  for (const side of rightNear ? [1] : [-1]) { drawFin(ctx, side, t, lw); drawGun(ctx, e, side, lw); }
  // dying: smoke streams up from its torn gasbag as it settles (never in reduced motion: one still plume)
  if (P.dead > 0) { const k = P.dead; for (let i = 0; i < 7; i++) { const ph = reduce ? i / 7 : (t * .6 + i / 7) % 1, f = WHALE_MARKS.panels[i % WHALE_MARKS.panels.length], b = bodyScr(f, 0, 1.1); ctx.globalAlpha *= (1 - ph) * .7 * Math.min(1, k * 3); disc(ctx, b.x + Math.sin(i * 2.3 + ph * 3) * S_ * .3, b.y - ph * S_ * 2.2, S_ * (.2 + ph * .45), "rgba(70,62,56,.8)"); ctx.globalAlpha /= Math.max(.001, (1 - ph) * .7 * Math.min(1, k * 3)); } }
  // the blowhole's sigh now and then (idle, never in reduced motion)
  if (!reduce && !e.dead) { const ph = (t * .17 + (Number(e.x) || 0) * .01) % 1; if (ph < .22) { const k = ph / .22, b = bodyScr(WHALE_MARKS.blowhole[0], 0, WHALE_MARKS.blowhole[2]); ctx.globalAlpha *= (1 - k) * .8; for (let i = 0; i < 4; i++) disc(ctx, b.x + Math.sin(i * 2.1 + k * 3) * S_ * .12 * k * 2, b.y - S_ * (.15 + k * .9) - i * S_ * .1 * k, S_ * (.08 + .1 * k), C.puff); ctx.globalAlpha /= Math.max(.001, (1 - k) * .8); } }
}
function hullPoints() {
  for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const k = i * NT + j; bodyToWorld(POSE, STF[i], SRR[i] * CT[j], SUC[i] + SRU[i] * ST[j], Q); PW[k * 3] = Q.x; PW[k * 3 + 1] = Q.y; PW[k * 3 + 2] = Q.z; const p = scr(Q.x, Q.y, Q.z); PX[k] = p.x; PY[k] = p.y; }
}
function hullFaces(ctx) {
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NT; j++) {
    const j2 = (j + 1) % NT, a = i * NT + j, b = (i + 1) * NT + j, c = (i + 1) * NT + j2, d = i * NT + j2;
    // the face's normal from its diagonals (world space)
    const ux = PW[c * 3] - PW[a * 3], uy = PW[c * 3 + 1] - PW[a * 3 + 1], uz = PW[c * 3 + 2] - PW[a * 3 + 2], vx = PW[d * 3] - PW[b * 3], vy = PW[d * 3 + 1] - PW[b * 3 + 1], vz = PW[d * 3 + 2] - PW[b * 3 + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
    // outward: away from the section's centre line
    bodyToWorld(POSE, (STF[i] + STF[i + 1]) / 2, 0, (SUC[i] + SUC[i + 1]) / 2, Q2); const cx = (PW[a * 3] + PW[c * 3]) / 2 - Q2.x, cy = (PW[a * 3 + 1] + PW[c * 3 + 1]) / 2 - Q2.y, cz = (PW[a * 3 + 2] + PW[c * 3 + 2]) / 2 - Q2.z;
    if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const facing = nx * V[0] + ny * V[1] + nz * V[2]; FACE[a] = facing > 0 ? 1 : 0; if (facing <= 0) continue;
    const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) * .8 + .2 * Math.max(0, nz) + .12 * facing;
    const f = (STF[i] + STF[i + 1]) / 2, sn = (ST[j] + ST[j2]) / 2 > 0 ? ST[j] : ST[j], mat = material(f, ST[j], j);
    let lv = Math.round(Math.max(0, Math.min(1, lit)) * (LV - 1)) + JIT[a]; lv = lv < 0 ? 0 : lv > LV - 1 ? LV - 1 : lv; void sn;
    const st = STYLE[mat][lv]; ctx.fillStyle = st; ctx.strokeStyle = st; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PX[a], PY[a]); ctx.lineTo(PX[b], PY[b]); ctx.lineTo(PX[c], PY[c]); ctx.lineTo(PX[d], PY[d]); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
// Its outline: every edge between a face shown and one turned away, in a dark ink line (the painted look, and it reads on any ground).
function hullOutline(ctx, lw) {
  ctx.strokeStyle = C.outline; ctx.lineWidth = lw * 1.3; ctx.lineCap = "round"; ctx.beginPath();
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NT; j++) { const a = i * NT + j, j2 = (j + 1) % NT, side = i * NT + j2, next = (i + 1) * NT + j;
    if (FACE[a] !== FACE[side]) { const p = i * NT + j2, q = (i + 1) * NT + j2; ctx.moveTo(PX[p], PY[p]); ctx.lineTo(PX[q], PY[q]); }
    if (i < NS - 2 && FACE[a] !== FACE[next]) { const p = (i + 1) * NT + j, q = (i + 1) * NT + j2; ctx.moveTo(PX[p], PY[p]); ctx.lineTo(PX[q], PY[q]); } }
  ctx.stroke();
}
// What a face is: the envelope's gores above the rail (but on the head and tail stock), the pale throat and belly, else the slate hide.
// The envelope's front edge sweeps back from its crown to the rail (envelopeEdge), so the head is a rounded cap of hide.
export const envelopeEdge = (sinT) => 1.2 + .55 * Math.max(0, sinT);
function material(f, sinT, j) {
  const F = WHALE_FORM; if (sinT < F.belly) return 3; if (f > F.head && sinT < -.15) return 3; if (f > envelopeEdge(sinT) || f < F.tailEnd) return 2;
  if (sinT > F.rail) return (j >> 1) % 2 ? 1 : 0; return 2;
}
// The gores' stitched seams, nose to tail along the envelope, on the faces shown.
function drawSeams(ctx, lw) {
  ctx.lineCap = "round";
  for (let j = 0; j < NT; j += 2) { if (!(ST[j] > WHALE_FORM.rail - .05)) continue;
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C.stitch : C.seam; ctx.lineWidth = pass ? lw * .6 : lw * 1.1; if (pass) dashSet(ctx, S_ * .05, S_ * .06); ctx.beginPath(); let on = false;
      for (let i = 0; i < NS; i++) { const f = STF[i], k = i * NT + j, show = f > WHALE_FORM.tailEnd && f < WHALE_FORM.head + .05 && (FACE[k] || FACE[k - 1 >= 0 ? k - 1 : k]);
        if (show) { if (!on) ctx.moveTo(PX[k], PY[k] + (pass ? lw : 0)); else ctx.lineTo(PX[k], PY[k] + (pass ? lw : 0)); on = true; } else on = false; }
      ctx.stroke(); if (pass) ctx.setLineDash?.(NO_DASH); } }
  // the girth band over the bay: one broad seam round the envelope
  for (const f of [-.05, .85]) { ctx.strokeStyle = C.seam; ctx.lineWidth = lw * 1.4; ctx.beginPath(); let on = false;
    for (let j = 0; j <= NT; j++) { const jj = j % NT; if (!(ST[jj] > WHALE_FORM.rail - .1)) { on = false; continue; } sectionAt(f, SEC); const p = bodyScr(f, SEC.rr * CT[jj] * 1.01, SEC.uc + SEC.ru * ST[jj] * 1.01); bodyToWorld(POSE, f, SEC.rr * CT[jj], SEC.uc + SEC.ru * ST[jj], Q2);
      if (!faces(f, jj)) { on = false; continue; } if (!on) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); on = true; }
    ctx.stroke(); }
}
// Old repairs on the envelope: a few stitched patches of fresher hide, each on the faces shown (a hide that has been patched for years).
const PATCHES = Object.freeze([[.95, .82, .3], [-.7, .6, -.45], [.15, .97, .15], [-1.4, .7, .5]]);
function drawPatches(ctx, lw) {
  for (const [f, sn, cs] of PATCHES) { sectionAt(f, SEC); const k = Math.hypot(sn, cs) || 1, ct = cs / k, st = sn / k, j = Math.round(((Math.atan2(st, ct) + Math.PI / 2) / TAU) * NT - .5 + NT) % NT; if (!faces(f, j)) continue;
    let n = 0; for (const [df, da] of [[-.22, -.18], [.22, -.2], [.24, .16], [-.2, .2]]) { const a = Math.atan2(st, ct) + da, p = bodyScr(f + df, SEC.rr * Math.cos(a) * 1.01, SEC.uc + SEC.ru * Math.sin(a) * 1.01); PATCH[n++] = p.x; PATCH[n++] = p.y; }
    ctx.beginPath(); ctx.moveTo(PATCH[0], PATCH[1]); for (let i = 2; i < 8; i += 2) ctx.lineTo(PATCH[i], PATCH[i + 1]); ctx.closePath(); ctx.fillStyle = "rgba(226,196,140,.55)"; ctx.fill();
    dashSet(ctx, S_ * .035, S_ * .04); ctx.strokeStyle = C.seam; ctx.lineWidth = Math.max(1, lw * .8); ctx.stroke(); ctx.setLineDash?.(NO_DASH); }
}
const PATCH = new Float64Array(8);
// Whether the face nearest (f, ring j) is shown.
function faces(f, j) { let i = 0; while (i < NS - 2 && STF[i + 1] < f) i++; return !!FACE[i * NT + j]; }
// The pewter rail where envelope meets hide, with its glowing portholes, on the flank toward the viewer (and the far one's line over the top).
function drawRail(ctx, lw, rightNear, t) {
  const a0 = Math.asin(WHALE_FORM.rail);
  for (const side of [1, -1]) { const ang = side > 0 ? a0 : Math.PI - a0, ca = Math.cos(ang), sa = Math.sin(ang); let on = false;
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C.railHi : C.railDark; ctx.lineWidth = pass ? lw * .7 : lw * 2.4; ctx.beginPath(); on = false;
      for (let i = 0; i < NS; i++) { const f = STF[i]; if (f < WHALE_FORM.tailEnd + .2 || f > WHALE_FORM.head) { on = false; continue; } const jj = Math.round(((ang + Math.PI / 2) / TAU) * NT - .5 + NT) % NT;
        if (!FACE[Math.min(NS - 2, i) * NT + jj]) { on = false; continue; } const p = bodyScr(f, SRR[i] * ca * 1.015, SUC[i] + SRU[i] * sa * 1.015 + (pass ? .03 : 0)); if (!on) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); on = true; }
      ctx.stroke(); }
    if ((side > 0) !== rightNear) continue;
    for (const f of [-1.25, -.45, .35, 1.1]) { sectionAt(f, SEC); const jj = Math.round(((ang + Math.PI / 2) / TAU) * NT - .5 + NT) % NT; if (!faces(f, jj)) continue; const p = bodyScr(f, SEC.rr * ca * 1.02, SEC.uc + SEC.ru * sa * .7);
      disc(ctx, p.x, p.y, S_ * .085 * POSE.scale, C.railDark); disc(ctx, p.x, p.y, S_ * .058 * POSE.scale, C.glass); disc(ctx, p.x - S_ * .018, p.y - S_ * .018, S_ * .022 * POSE.scale, C.glassHot); }
  }
  void t;
}
// Burst gasbag panels: a torn patch on the crown with a strip of hide flapping in the wind.
function drawPanels(ctx, t, lw) {
  const P = POSE; for (let i = 0; i < P.panels; i++) { const f = WHALE_MARKS.panels[i], side = i % 2 ? -.35 : .35; sectionAt(f, SEC); if (!faces(f, side > 0 ? 6 : 9)) continue;
    const c = bodyScr(f, SEC.rr * side, SEC.uc + SEC.ru * .93); oval(ctx, c.x, c.y, S_ * .42 * P.scale, S_ * .2 * P.scale, -P.yaw * .4, C.torn); ctx.strokeStyle = C.tornEdge; ctx.lineWidth = lw; ctx.beginPath();
    for (let k = 0; k <= 10; k++) { const a = k / 10 * TAU, rr = (k % 2 ? .78 : 1) * S_ * P.scale; const x = c.x + Math.cos(a) * .42 * rr, y = c.y + Math.sin(a) * .2 * rr; if (!k) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
    const flap = Math.sin(t * 9 + i * 2) * .5; ctx.fillStyle = C.envelopeDark; ctx.beginPath(); ctx.moveTo(c.x - S_ * .2, c.y); ctx.quadraticCurveTo(c.x - S_ * .05, c.y - S_ * (.25 + .15 * flap), c.x + S_ * (.25 + .1 * flap), c.y - S_ * (.18 + .2 * flap)); ctx.lineTo(c.x + S_ * .05, c.y + S_ * .04); ctx.closePath(); ctx.fill(); }
}
// The head: the eye on the near side (heavy lid, amber iris), the mouth line, and when the jaw opens, a dark gape and a comb of baleen.
function drawHead(ctx, e, lw, rightNear, t) {
  const P = POSE, M = WHALE_MARKS, side = rightNear ? 1 : -1;
  // the mouth line along the near side, hinge to tip; open, a gape with baleen
  ctx.lineCap = "round"; const n = 9;
  { ctx.beginPath(); for (let k = 0; k <= n; k++) { const f = M.jawHinge[0] + (M.jawTip[0] - M.jawHinge[0]) * k / n; sectionAt(f, SEC); const u = SEC.uc - SEC.ru * (.42 - .18 * k / n), r = side * Math.sqrt(Math.max(0, 1 - ((u - SEC.uc) / SEC.ru) ** 2)) * SEC.rr * 1.01; const p = bodyScr(f, r, u); if (!k) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
    if (P.jaw > .05) { for (let k = n; k >= 0; k--) { const f = M.jawHinge[0] + (M.jawTip[0] - M.jawHinge[0]) * k / n; sectionAt(f, SEC); const u = SEC.uc - SEC.ru * (.42 - .18 * k / n) - P.jaw * .45 * (k / n), r = side * Math.sqrt(Math.max(0, 1 - ((u - SEC.uc) / SEC.ru) ** 2)) * SEC.rr; const p = bodyScr(f, r, u); ctx.lineTo(p.x, p.y); }
      ctx.closePath(); ctx.fillStyle = C.mouth; ctx.fill(); ctx.strokeStyle = C.baleen; ctx.lineWidth = Math.max(1, lw * .6);
      for (let k = 1; k < n; k++) { const f = M.jawHinge[0] + (M.jawTip[0] - M.jawHinge[0]) * k / n; sectionAt(f, SEC); const u = SEC.uc - SEC.ru * (.42 - .18 * k / n), r = side * SEC.rr * .9; const a = bodyScr(f, r, u); const ax = a.x, ay = a.y, b = bodyScr(f, r, u - P.jaw * .4 * (k / n)); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke(); } }
    else { ctx.strokeStyle = C.hideDark; ctx.lineWidth = lw * 1.3; ctx.stroke(); } }
  // throat pleats under the jaw (shown where the belly faces the viewer)
  ctx.strokeStyle = C.pleat; ctx.lineWidth = Math.max(1, lw * .7);
  for (let k = 0; k < 4; k++) { const u0 = -.6 - k * .14; ctx.beginPath(); let on = false; for (let i = 0; i <= 6; i++) { const f = .9 + i * .3; sectionAt(f, SEC); const s2 = u0 / Math.max(.3, SEC.ru); if (s2 < -1) { on = false; continue; } const r = side * Math.sqrt(Math.max(0, 1 - s2 * s2)) * SEC.rr * 1.01; const jj = Math.round(((Math.atan2(s2, r / SEC.rr || 0) + Math.PI / 2) / TAU) * NT - .5 + NT) % NT; if (!faces(f, jj)) { on = false; continue; } const p = bodyScr(f, r, SEC.uc + u0 * .98); if (!on) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); on = true; } ctx.stroke(); }
  // the eye: low on the head, wary under a heavy lid
  const E = M.eye, ec = bodyScr(E[0], E[1] * side, E[2]), er = S_ * .21 * P.scale, open = P.eye;
  oval(ctx, ec.x, ec.y, er * 1.25, er * .95, -P.yaw * .2, C.hideDark); oval(ctx, ec.x, ec.y, er, er * .78, 0, C.eyeWhite);
  const look = Math.atan2((e.aggro ? 1 : 0), side) * 0; disc(ctx, ec.x + er * .18 * side + look, ec.y + er * .05, er * .58, C.iris); disc(ctx, ec.x + er * .24 * side, ec.y + er * .08, er * .3, C.pupil); disc(ctx, ec.x + er * .05 * side, ec.y - er * .22, er * .14, "#fffaf0");
  // the lid: closes from above (open 1: a third over the eye, wary; 0: shut)
  ctx.fillStyle = C.lid; ctx.beginPath(); ctx.ellipse(ec.x, ec.y - er * (1.05 - .72 * (1 - open) - .2), er * 1.12, er * (.62 + .5 * (1 - open)), 0, Math.PI, TAU); ctx.fill();
  ctx.strokeStyle = C.hideDark; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(ec.x, ec.y - er * .25, er * 1.25, er * .7, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); // the brow's crease
  void t;
}
// A pectoral fin with its ducted fan at the tip (the fan's blades turn with e.whaleFans).
function drawFin(ctx, side, t, lw) {
  const P = POSE, M = WHALE_MARKS, r0 = bodyScr(M.finRoot[0], M.finRoot[1] * side, M.finRoot[2]), rx = r0.x, ry = r0.y, b0 = bodyScr(M.finRoot[0] - .65, M.finRoot[1] * side * .98, M.finRoot[2] - .05), bx = b0.x, by = b0.y;
  const tp = bodyScr(M.finTip[0], M.finTip[1] * side, M.finTip[2] + (Number(P.roll) || 0) * side * .15), tx = tp.x, ty = tp.y;
  ctx.fillStyle = C.hide; ctx.strokeStyle = C.hideDark; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo((rx + tx) / 2, (ry + ty) / 2 - S_ * .15, tx, ty); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill(); ctx.stroke();
  // the fan: a pewter duct (a ring) and blades
  const fr = S_ * WHALE_MARKS.fan * P.scale; oval(ctx, tx, ty, fr, fr * .62, 0, C.fanDark); oval(ctx, tx, ty, fr * .78, fr * .48, 0, "rgba(30,36,44,.85)");
  ctx.strokeStyle = C.fan; ctx.lineWidth = Math.max(1, lw * 1.2); for (let k = 0; k < 3; k++) { const a = P.fans * side + k * TAU / 3; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + Math.cos(a) * fr * .72, ty + Math.sin(a) * fr * .44); ctx.stroke(); }
  ctx.strokeStyle = C.rail; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(tx, ty, fr, fr * .62, 0, 0, TAU); ctx.stroke();
}
// The fluke: two lobes beating about the tail stock's end (`back`: drawn behind the hull when it rises away from the viewer).
function drawFluke(ctx, lw, back) {
  const P = POSE, M = WHALE_MARKS.fluke; bodyDir(P, -1, 0, 0, DIR); const away = DIR.y < 0; if (away !== back) return;
  const a = P.fluke, ca = Math.cos(a), sa = Math.sin(a), pt = (df, r) => bodyScr(M.f + df * ca, r, .06 - df * sa);
  const root = pt(0, 0), rx0 = root.x, ry0 = root.y; ctx.fillStyle = C.hide; ctx.strokeStyle = C.hideDark; ctx.lineWidth = lw;
  for (const side of [1, -1]) { const tip = pt(-.42, M.span * side), tx = tip.x, ty = tip.y, back1 = pt(-.62, M.span * .55 * side), bx = back1.x, by = back1.y, notch = pt(-.36, 0), nx = notch.x, ny = notch.y, front = pt(-.05, .4 * side);
    ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.quadraticCurveTo(front.x, front.y, tx, ty); ctx.quadraticCurveTo(bx, by, nx, ny); ctx.closePath(); ctx.fill(); ctx.stroke(); }
}
// A tail gun on its pylon: stowed along the tail, or swung out toward its aim (and its muzzle flash while it fires).
function drawGun(ctx, e, side, lw) {
  const P = POSE, M = WHALE_MARKS, g = bodyScr(M.gun[0], M.gun[1] * side, M.gun[2]), gx = g.x, gy = g.y; bodyToWorld(P, M.gun[0], M.gun[1] * side, M.gun[2], Q);
  const pyl = bodyScr(M.gun[0] + .15, M.gun[1] * side * .55, M.gun[2] - .05); ctx.strokeStyle = C.gunDark; ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.moveTo(pyl.x, pyl.y); ctx.lineTo(gx, gy); ctx.stroke();
  bodyDir(P, -1, 0, 0, DIR); const bx = DIR.x, by = DIR.y, bz = DIR.z, ax = Math.cos(P.gunAim), ay = Math.sin(P.gunAim), k = P.gun, dx = bx * (1 - k) + ax * k, dy = by * (1 - k) + ay * k, dz = bz * (1 - k) - .45 * k, m = Math.hypot(dx, dy, dz) || 1;
  const L2 = M.gunLen * P.scale * (1 - .2 * P.fire * P.gun), end = scr(Q.x + dx / m * L2, Q.y + dy / m * L2, Q.z + dz / m * L2), ex = end.x, ey = end.y;
  ctx.lineCap = "round"; ctx.strokeStyle = C.gunDark; ctx.lineWidth = lw * 4.2; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = C.gun; ctx.lineWidth = lw * 2.2; ctx.stroke();
  ctx.strokeStyle = C.railHi; ctx.lineWidth = Math.max(1, lw * .6); ctx.beginPath(); ctx.moveTo(gx, gy - lw); ctx.lineTo(ex, ey - lw); ctx.stroke(); // its barrel's glint
  disc(ctx, gx, gy, S_ * .14 * P.scale, C.gunDark); disc(ctx, gx - S_ * .03, gy - S_ * .03, S_ * .07 * P.scale, C.rail); disc(ctx, ex, ey, S_ * .05 * P.scale, C.gunDark);
  if (P.fire > .3 && P.gun > .5) { disc(ctx, ex, ey, S_ * .24 * P.fire, C.muzzle); disc(ctx, ex, ey, S_ * .12 * P.fire, C.flash); }
}
// The gondola keel under the girth: a long pewter pod with a teal stripe and clamshell bay doors that swing open; the Great Bomb on its
// cradle when lowered.
function drawKeel(ctx, lw, t) {
  const P = POSE, K = WHALE_MARKS.keel, B = WHALE_MARKS.bay, u0 = K.u, u1 = K.u - K.depth;
  // its outline: the pod's top edge and its rounded bottom, from end to end on both sides (convex: the hull of its corners)
  const pts = HULLP; let n = 0;
  for (let k = 0; k <= 6; k++) { const f = K.f0 + (K.f1 - K.f0) * k / 6, taper = Math.sin(Math.PI * (.08 + .84 * k / 6)) ** .5; for (const side of [1, -1]) for (const u of [u0, u1]) { const p = bodyScr(f, K.half * taper * side, u + (u === u1 ? (1 - taper) * K.depth * .6 : 0)); pts[n * 2] = p.x; pts[n * 2 + 1] = p.y; n++; } }
  n = hull(pts, n); ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 1; i < n; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]); ctx.closePath(); ctx.fillStyle = C.keelDark; ctx.fill(); ctx.strokeStyle = C.outline; ctx.lineWidth = lw; ctx.stroke();
  { const a = bodyScr(K.f0 + .25, 0, u0 - .04), b = bodyScr(K.f1 - .2, 0, u0 - .04); ctx.strokeStyle = C.keel; ctx.lineWidth = lw * 3.2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = C.railHi; ctx.lineWidth = lw * .7; ctx.stroke(); } // the pod's lit shoulder
  { const a = bodyScr(K.f0 + .2, 0, u0 - K.depth * .5), b = bodyScr(K.f1 - .1, 0, u0 - K.depth * .5); ctx.strokeStyle = C.stripe; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  // the bay: a dark opening, its doors swung out to the sides
  if (P.bay > .03) { const open = P.bay, depth = u1;
    const c0 = bodyScr(B.f0, -B.half, depth), c1 = bodyScr(B.f1, -B.half, depth), c2 = bodyScr(B.f1, B.half, depth), c3 = bodyScr(B.f0, B.half, depth);
    ctx.fillStyle = "rgba(14,16,20,.92)"; ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.lineTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(c3.x, c3.y); ctx.closePath(); ctx.fill();
    for (const side of [1, -1]) { const ang = open * 1.25, dr = Math.sin(ang) * B.half * side, du = -Math.cos(ang) * B.half; const h0 = bodyScr(B.f0, B.half * side, depth), h1 = bodyScr(B.f1, B.half * side, depth), e1 = bodyScr(B.f1, B.half * side + dr, depth + du * .2 - Math.sin(ang) * .3), e0 = bodyScr(B.f0, B.half * side + dr, depth + du * .2 - Math.sin(ang) * .3);
      ctx.fillStyle = C.keelDark; ctx.strokeStyle = C.rail; ctx.lineWidth = lw * .8; ctx.beginPath(); ctx.moveTo(h0.x, h0.y); ctx.lineTo(h1.x, h1.y); ctx.lineTo(e1.x, e1.y); ctx.lineTo(e0.x, e0.y); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
  if (P.cradle > .03) { const c = bodyScr((B.f0 + B.f1) / 2, 0, u1 - .25 - P.cradle * .55); drawGreatBomb(ctx, c.x, c.y, S_ * P.scale, P.yaw, 0, t); }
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
    if (q.kind === 1) { oval(ctx, x, y, r * (.4 + u * .6), r * .3, 0, "rgba(150,120,90,.6)"); if (!capture) for (let k = 0; k < 3; k++) disc(ctx, x + (k - 1) * r * .4, y - u * s * .35 - k * s * .04, s * .05, "rgba(120,96,70,.7)"); }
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
