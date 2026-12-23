// The Relic Hunter in Close View (Tim, 2026-12-12: "it has no 3D model in Close View"): a small 3D clockwork spider in place of its
// card. A compact brass body (a round abdomen with a plate on top, a head and one lens eye) built once, and eight thin jointed
// legs (a femur and a tibia each, thin prisms) posed every frame by a simple procedural cycle. Resting it rides on her pack at the
// perch the hero frame poses with her (close-view-hero.ts packSocket, close-view-player-forms.ts CLOSE_VIEW_PACK_PERCH: the end of
// the pack away from its lantern), its forelegs raised like a little antenna and the rest folded to grip; leading it walks on
// the floor beside her, about her head's size (relic-hunter-render.ts RELIC_SPIDER_SIZE.close), at its station on the bearing to
// what it leads to and turned toward it (relic-hunter-run.ts stationStep, 2026-12-16; a cue's short hop under it).
// Its cues are the scene's own lights: the lens glows when it senses, a flecked ring ticks out round it, and the deed's beat hops
// it on the pack with a bloom of light (relicSpiderDecals). Reduced Motion: no gait, no hop, a steady ring. The low tier draws
// three-sided legs. Everything is written into the caller's buffer from fixed scratch: nothing is allocated per frame.
import { MESH_FLOATS, ellipsoid, part, hypot2, hypot3 } from './close-view-mesh.js?v=r1393-97658f38a647';
import { RELIC_SPIDER_ART, RELIC_SPIDER_SIZE, relicSpiderPresentation, relicSpiderGlint } from './relic-hunter-render.js?v=r1393-97658f38a647';

const TAU = Math.PI * 2, FLOATS = 10; // close-view-models.ts MODEL_FLOATS: position, normal, colour, alpha
const hex = (c) => parseInt(c.slice(1), 16);
// The model, in units of the walker's height (RELIC_SPIDER_SIZE.close.height): x forward, y to its side, z up from its feet.
export const RELIC_SPIDER_MODEL = Object.freeze({
  abdomen: Object.freeze([-.18, 0, .5, .36, .3, .24]), plate: Object.freeze([-.2, 0, .69, .22, .18, .07]), // [x, y, z, rx, ry, rz]
  head: Object.freeze([.24, 0, .52, .19, .18, .16]), lens: Object.freeze([.41, 0, .56, .075, .075, .075]),
  colours: Object.freeze({ body: hex(RELIC_SPIDER_ART.body), plate: hex(RELIC_SPIDER_ART.plate), dark: hex(RELIC_SPIDER_ART.dark), lens: hex(RELIC_SPIDER_ART.eye), femur: 0x8a6a32, tibia: hex(RELIC_SPIDER_ART.leg) }),
  leg: Object.freeze({ radius: .035, sides: Object.freeze({ full: 4, balanced: 4, low: 3 }) }),
  // standing: per leg pair (front to back) its hip's x, its foot's x and reach to the side; the knees' height and reach
  hips: Object.freeze([.18, .06, -.08, -.24]), hipSide: .2, hipZ: .52,
  feet: Object.freeze([.62, .24, -.26, -.68]), footSide: Object.freeze([.55, .66, .66, .55]), knee: .95, kneeSide: .48,
  gait: Object.freeze({ lift: .25, reach: .14 }), // a raised foot; a stride's reach (the walk's phase is the runtime's: S.phase)
  // resting on the pack: the forelegs raised (the antenna: knee, then tip) and the rest folded to grip
  raised: Object.freeze({ knee: Object.freeze([.3, .22, 1.15]), tip: Object.freeze([.36, .1, 2.1]) }), folded: Object.freeze({ knee: .78, side: .44, foot: .46, reach: 1.15 }),
  fallback: Object.freeze({ back: .2, side: .08, up: 1.22 }), // no posed pack (a form drawn natively): behind her, to her left, this high, tiles
  turn: 8, // its heading eases at this a second
});
const M = RELIC_SPIDER_MODEL;
// The body, built once: raw mesh (close-view-mesh.ts MESH_FLOATS) in model units.
const BODY = (() => { const parts = [part(ellipsoid(8, 2), ...M.abdomen, M.colours.body, 0, M.abdomen[0], M.abdomen[2], 0, true), part(ellipsoid(6, 1), ...M.plate, M.colours.plate, 0, M.plate[0], M.plate[2], 0, true),
  part(ellipsoid(6, 2), ...M.head, M.colours.dark, 0, M.head[0], M.head[2], 0, true), part(ellipsoid(4, 1), ...M.lens, M.colours.lens, 0, M.lens[0], M.lens[2], 0, true)];
  let n = 0; for (const p of parts) n += p.mesh.length; const out = new Float32Array(n); let o = 0; for (const p of parts) { for (let i = 0; i < p.mesh.length; i += MESH_FLOATS) { out.set(p.mesh.subarray(i, i + MESH_FLOATS), o); out[o] += p.px; out[o + 2] += p.pz; o += MESH_FLOATS; } } return out; })();
const BODY_TRIANGLES = BODY.length / MESH_FLOATS / 3;
export const relicSpiderTriangles = (tier = 'full') => BODY_TRIANGLES + 16 * 2 * (M.leg.sides[tier] || M.leg.sides.full);
export const RELIC_SPIDER_TRIANGLES = Math.max(relicSpiderTriangles('full'), relicSpiderTriangles('low')); // the room Close View reserves (close-view.ts MODEL_STATE.vertices)
const rgb = (c, k) => ((c >> (16 - 8 * k)) & 255) / 255;
const LEG_RGB = new Float32Array([rgb(M.colours.femur, 0), rgb(M.colours.femur, 1), rgb(M.colours.femur, 2), rgb(M.colours.tibia, 0), rgb(M.colours.tibia, 1), rgb(M.colours.tibia, 2), rgb(M.colours.plate, 0), rgb(M.colours.plate, 1), rgb(M.colours.plate, 2)]); // femur, tibia, the raised forelegs' bright brass tips (the antenna's glint)

// This frame's spider, world space (filled by relicSpiderCloseFrame, read by writeRelicSpiderModel and relicSpiderDecals).
// F, S, U: its forward, side and up axes (unit); O: the point under its body; k: tiles a model unit.
const V = { on: false, Ox: 0, Oy: 0, Oz: 0, Fx: 1, Fy: 0, Fz: 0, Sx: 0, Sy: 1, Sz: 0, Ux: 0, Uy: 0, Uz: 1, k: .17, alpha: 1, sides: 4, perched: true, floor: false, groundZ: 0,
  phase: 0, moving: 0, sq: 0, sense: 0, beat: 0, still: false, yaw: NaN, at: NaN, lastX: NaN, lastY: NaN, eye: new Float64Array(3), legs: new Float64Array(8 * 9) };
export const relicSpiderCloseState = () => V; // for tests: this frame's placement (read only)
// Places this frame's spider, or returns false (none out, or nowhere to ride). `pack`: the hero frame's packSocket when posed,
// else null; `body`: her drawn actor ({ x, y, z, yaw }) for the fallback perch, or null; `ground`: the floor's height under
// its walking place. Nothing here allocates.
export function relicSpiderCloseFrame(g, pack, body, ground, now, reduce, tier, alpha = 1) {
  V.on = false; const pr = relicSpiderPresentation(g); if (!pr) return false;
  const Z = RELIC_SPIDER_SIZE.close, S = g.relicHunt, h = reduce ? 0 : pr.hop, H = Z.height;
  // the perch: posed with her pack, or (a form drawn natively) behind her left shoulder by the fallback offsets
  let ax, ay, az, pF0, pF1, pF2, pU0, pU1, pU2;
  if (pack) { ax = pack[12]; ay = pack[13]; az = pack[14]; pF0 = pack[8]; pF1 = pack[9]; pF2 = pack[10]; pU0 = pack[4]; pU1 = pack[5]; pU2 = pack[6]; }
  else if (body && Number.isFinite(body.x) && Number.isFinite(body.yaw)) { const c = Math.cos(body.yaw), s = Math.sin(body.yaw), B = M.fallback; ax = body.x - c * B.back + s * B.side; ay = body.y - s * B.back - c * B.side; az = (Number(body.z) || 0) + B.up; pF0 = c; pF1 = s; pF2 = 0; pU0 = 0; pU1 = 0; pU2 = 1; }
  else if (pr.perched) return false; // nothing to ride on this frame
  else { ax = S.x + .5; ay = S.y + .75; az = ground; pF0 = 1; pF1 = pF2 = pU0 = pU1 = 0; pU2 = 1; }
  const onPack = pr.perched && !(h > 0);
  V.perched = onPack; V.phase = pr.phase; V.moving = reduce ? 0 : pr.moving; V.still = reduce; V.beat = pr.beat; V.sense = Math.max(pr.glow, pr.strength * .8, pr.beat > 0 ? 1 : 0);
  V.sides = M.leg.sides[tier] || M.leg.sides.full; V.alpha = Math.max(0, Math.min(1, alpha)); V.sq = reduce ? 0 : pr.sq; V.groundZ = ground;
  if (onPack) { // on the pack: its frame is the pack's (it leans and turns with her); the deed's beat hops it off the pack's top
    const hop = reduce ? 0 : Math.max(0, pr.up - RELIC_SPIDER_SIZE.std.perch.height) * Z.hop.beat; // the standard view's hop (tiles), scaled to the model on the pack
    V.k = H * Z.perch; V.Fx = pF0; V.Fy = pF1; V.Fz = pF2; V.Ux = pU0; V.Uy = pU1; V.Uz = pU2; V.Ox = ax + pU0 * hop; V.Oy = ay + pU1 * hop; V.Oz = az + pU2 * hop; V.floor = false; V.yaw = Math.atan2(pF1, pF0);
  } else { // on the floor (or hopping between): upright, turned toward where it leads (its walk when no target is known)
    // its facing: the runtime's (pr.head, already eased toward its target or the relic it glances at, held while paused), else
    // toward the target or its walk, eased here
    const fx = S.x + .5, fy = S.y + .75, mx = fx - V.lastX, my = fy - V.lastY, moved = hypot2(mx, my), held = Number.isFinite(pr.head);
    let want = held ? pr.head : Number.isFinite(S.tx) && Number.isFinite(S.ty) && S.target ? Math.atan2(S.ty + .75 - fy, S.tx + .5 - fx) : moved > 1e-4 ? Math.atan2(my, mx) : V.yaw;
    if (!Number.isFinite(want)) want = Math.atan2(pF1, pF0);
    const dt = Number.isFinite(V.at) ? Math.max(0, Math.min(.1, (now - V.at) / 1000)) : 0;
    if (!Number.isFinite(V.yaw) || reduce || held) V.yaw = want; else { const d = Math.atan2(Math.sin(want - V.yaw), Math.cos(want - V.yaw)); V.yaw += d * Math.min(1, M.turn * dt); }
    const c = Math.cos(V.yaw), s = Math.sin(V.yaw); V.Fx = c; V.Fy = s; V.Fz = 0; V.Ux = 0; V.Uy = 0; V.Uz = 1;
    const kk = h > 0 ? h : 0, arc = RELIC_SPIDER_SIZE.close.hop.arc * Math.sin(Math.PI * kk);
    if (pr.perched) { V.Ox = ax; V.Oy = ay; V.Oz = ground + (az - ground) * (1 - kk); } // climbing back up onto the pack
    else { V.Ox = fx + (ax - fx) * kk; V.Oy = fy + (ay - fy) * kk; V.Oz = ground + (az - ground) * kk + arc + (reduce ? 0 : pr.jump); } // hopping down in an arc; a cue's hop (relic-hunter-render.ts relicSpiderJump)
    V.k = H * (1 - (1 - Z.perch) * (pr.perched ? 1 - kk : kk)); V.floor = kk === 0; V.lastX = fx; V.lastY = fy;
  }
  V.Sx = V.Uy * V.Fz - V.Uz * V.Fy; V.Sy = V.Uz * V.Fx - V.Ux * V.Fz; V.Sz = V.Ux * V.Fy - V.Uy * V.Fx; // S = U × F
  { const l = hypot3(V.Sx, V.Sy, V.Sz) || 1; V.Sx /= l; V.Sy /= l; V.Sz /= l; } // (U and F are near-perpendicular; F re-squared below)
  V.Fx = V.Sy * V.Uz - V.Sz * V.Uy; V.Fy = V.Sz * V.Ux - V.Sx * V.Uz; V.Fz = V.Sx * V.Uy - V.Sy * V.Ux; // F = S × U
  { const l = hypot3(V.Fx, V.Fy, V.Fz) || 1; V.Fx /= l; V.Fy /= l; V.Fz /= l; }
  V.at = now; poseLegs(); worldOf(M.lens[0] + M.lens[3], 0, M.lens[2], V.eye, 0); V.on = true; return true;
}
// A model point (x, y, z) into the world, written at out[o..o+2].
function worldOf(x, y, z, out, o) { const k = V.k, sq = V.sq, zz = z * (1 - sq), xx = x * (1 + sq * .4), yy = y * (1 + sq * .4);
  out[o] = V.Ox + (xx * V.Fx + yy * V.Sx + zz * V.Ux) * k; out[o + 1] = V.Oy + (xx * V.Fy + yy * V.Sy + zz * V.Uy) * k; out[o + 2] = V.Oz + (xx * V.Fz + yy * V.Sz + zz * V.Uz) * k; }
// Each leg's hip, knee and foot in the world (V.legs: 8 legs × 3 points).
function poseLegs() {
  const L = V.legs, G = M.gait;
  for (let side = -1, n = 0; side <= 1; side += 2) for (let i = 0; i < 4; i++, n++) {
    const o = n * 9, hx = M.hips[i], hy = side * M.hipSide, hz = M.hipZ; let kx, ky, kz, fx, fy, fz;
    if (V.perched) {
      if (i === 0) { const R = M.raised; kx = R.knee[0]; ky = side * R.knee[1]; kz = R.knee[2]; fx = R.tip[0]; fy = side * R.tip[1]; fz = R.tip[2]; } // the forelegs raised: the antenna
      else { const D = M.folded; fx = hx * D.reach; fy = side * D.foot; fz = 0; kx = (hx + fx) / 2; ky = side * D.side; kz = D.knee; }
    } else {
      const wave = V.moving ? Math.sin(V.phase * TAU + i * Math.PI / 2 + (side > 0 ? Math.PI : 0)) : 0, up = Math.max(0, wave); // the same four-beat wave as the standard view
      fx = M.feet[i] + wave * G.reach; fy = side * M.footSide[i]; fz = up * G.lift; kx = (hx + fx) / 2; ky = side * M.kneeSide; kz = M.knee + up * G.lift * .5;
    }
    worldOf(hx, hy, hz, L, o); worldOf(kx, ky, kz, L, o + 3); worldOf(fx, fy, fz, L, o + 6);
  }
}
// Writes the spider at the placement relicSpiderCloseFrame made; returns the new offset (unchanged when there is none or no room).
export function writeRelicSpiderModel(out, offset) {
  if (!V.on || !Number.isSafeInteger(offset) || offset < 0) return offset;
  const tris = BODY_TRIANGLES + 16 * 2 * V.sides; if (offset + tris * 3 * FLOATS > out.length) return offset;
  const k = V.k, a = V.alpha, sq = V.sq, B = BODY;
  for (let i = 0; i < B.length; i += MESH_FLOATS) { const x = B[i] * (1 + sq * .4), y = B[i + 1] * (1 + sq * .4), z = B[i + 2] * (1 - sq), nx = B[i + 3], ny = B[i + 4], nz = B[i + 5];
    out[offset++] = V.Ox + (x * V.Fx + y * V.Sx + z * V.Ux) * k; out[offset++] = V.Oy + (x * V.Fy + y * V.Sy + z * V.Uy) * k; out[offset++] = V.Oz + (x * V.Fz + y * V.Sz + z * V.Uz) * k;
    out[offset++] = nx * V.Fx + ny * V.Sx + nz * V.Ux; out[offset++] = nx * V.Fy + ny * V.Sy + nz * V.Uy; out[offset++] = nx * V.Fz + ny * V.Sz + nz * V.Uz;
    out[offset++] = B[i + 6]; out[offset++] = B[i + 7]; out[offset++] = B[i + 8]; out[offset++] = a; }
  const L = V.legs, r = M.leg.radius * k;
  for (let n = 0; n < 8; n++) { const o = n * 9; offset = segment(out, offset, L, o, o + 3, r, 0, a); offset = segment(out, offset, L, o + 3, o + 6, r * .8, V.perched && (n & 3) === 0 ? 6 : 3, a); } // legs 0 and 4: the forelegs
  return offset;
}
// One thin leg segment from L[i] to L[j]: V.sides flat faces round it (no caps: the joints hide them).
function segment(out, o, L, i, j, r, c, a) {
  const ax = L[i], ay = L[i + 1], az = L[i + 2], dx = L[j] - ax, dy = L[j + 1] - ay, dz = L[j + 2] - az, len = hypot3(dx, dy, dz) || 1, ux = dx / len, uy = dy / len, uz = dz / len;
  let ex = uy, ey = -ux, ez = 0; if (Math.abs(uz) > .9) { ex = 0; ey = uz; ez = -uy; } // e1 ⟂ the segment (× Z, or × X when it stands upright)
  { const l = hypot3(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l; }
  const fx = uy * ez - uz * ey, fy = uz * ex - ux * ez, fz = ux * ey - uy * ex, n = V.sides, R = LEG_RGB[c], G = LEG_RGB[c + 1], B = LEG_RGB[c + 2];
  for (let s = 0; s < n; s++) {
    const a0 = (s + .5) * TAU / n - Math.PI / n, a1 = a0 + TAU / n, am = a0 + Math.PI / n, c0 = Math.cos(a0) * r, s0 = Math.sin(a0) * r, c1 = Math.cos(a1) * r, s1 = Math.sin(a1) * r;
    const nx = Math.cos(am) * ex + Math.sin(am) * fx, ny = Math.cos(am) * ey + Math.sin(am) * fy, nz = Math.cos(am) * ez + Math.sin(am) * fz;
    const p0x = c0 * ex + s0 * fx, p0y = c0 * ey + s0 * fy, p0z = c0 * ez + s0 * fz, p1x = c1 * ex + s1 * fx, p1y = c1 * ey + s1 * fy, p1z = c1 * ez + s1 * fz;
    // two triangles: (A+p0, A+p1, B+p1) and (A+p0, B+p1, B+p0)
    o = vtx(out, o, ax + p0x, ay + p0y, az + p0z, nx, ny, nz, R, G, B, a); o = vtx(out, o, ax + p1x, ay + p1y, az + p1z, nx, ny, nz, R, G, B, a); o = vtx(out, o, ax + dx + p1x, ay + dy + p1y, az + dz + p1z, nx, ny, nz, R, G, B, a);
    o = vtx(out, o, ax + p0x, ay + p0y, az + p0z, nx, ny, nz, R, G, B, a); o = vtx(out, o, ax + dx + p1x, ay + dy + p1y, az + dz + p1z, nx, ny, nz, R, G, B, a); o = vtx(out, o, ax + dx + p0x, ay + dy + p0y, az + dz + p0z, nx, ny, nz, R, G, B, a);
  }
  return o;
}
function vtx(out, o, x, y, z, nx, ny, nz, r, g, b, a) { out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = nx; out[o + 4] = ny; out[o + 5] = nz; out[o + 6] = r; out[o + 7] = g; out[o + 8] = b; out[o + 9] = a; return o + FLOATS; }
// Its cues in the decal pass (close-view.ts glScene hands its own writers): `room(n)` makes room for n vertices, `DV(...)` writes one
// (absolute heights), RX/RY the camera's right. The lens's glow while it senses, a deed's bloom, a flecked ring of light ticking out
// round it (steady under Reduced Motion), and a small contact shadow when it stands on the floor. Returns the vertices written.
const DQ = { room: null, DV: null, RX: 0, RY: 0, n: 0 };
// One decal quad: flat on the floor plane at z0, or standing toward the camera from z0 to z1. No closure a frame.
function quad(X, Y, z0, z1, hw, kind, al, wd, flat) {
  const DV = DQ.DV; DQ.room(6); DQ.n += 6;
  if (flat) { DV(X - hw, Y - hw, z0, -1, -1, kind, al, wd, 1, true); DV(X + hw, Y - hw, z0, 1, -1, kind, al, wd, 1, true); DV(X + hw, Y + hw, z0, 1, 1, kind, al, wd, 1, true); DV(X - hw, Y - hw, z0, -1, -1, kind, al, wd, 1, true); DV(X + hw, Y + hw, z0, 1, 1, kind, al, wd, 1, true); DV(X - hw, Y + hw, z0, -1, 1, kind, al, wd, 1, true); return; }
  const lx = X - DQ.RX * hw, ly = Y - DQ.RY * hw, qx = X + DQ.RX * hw, qy = Y + DQ.RY * hw;
  DV(lx, ly, z0, -1, -1, kind, al, wd, 1, true); DV(qx, qy, z0, 1, -1, kind, al, wd, 1, true); DV(qx, qy, z1, 1, 1, kind, al, wd, 1, true); DV(lx, ly, z0, -1, -1, kind, al, wd, 1, true); DV(qx, qy, z1, 1, 1, kind, al, wd, 1, true); DV(lx, ly, z1, -1, 1, kind, al, wd, 1, true);
}
export function relicSpiderDecals(room, DV, RX, RY, now) {
  if (!V.on) return 0; const Z = RELIC_SPIDER_SIZE.close, a = V.alpha; DQ.room = room; DQ.DV = DV; DQ.RX = RX; DQ.RY = RY; DQ.n = 0;
  if (V.floor) quad(V.Ox, V.Oy, V.groundZ + .01, 0, V.k * .7, 0, .45 * a, 0, true); // its contact shadow
  const E = V.eye, sense = V.sense;
  if (sense > .05) { const r = Z.glow.eye * (V.perched ? 1.4 : 1); quad(E[0], E[1], E[2] - r, E[2] + r, r, 6, Math.min(1, .35 + sense) * a, 1, false); } // the lens lit (hue 1: lens-blue)
  const gk = relicSpiderGlint(V.beat); if (gk > 0) { const r = Z.glow.beat * (V.still ? 1 : .5 + .5 * Math.sin(Math.PI * gk)); quad(E[0], E[1], E[2] - r, E[2] + r, r, 6, Math.min(1, gk * 1.6) * a, 2, false); } // the deed's bloom
  if (sense > .02) { const R = Z.ring, t = V.still ? 0 : ((now / 1000) % R.period) / R.period, e = 1 - (1 - t) * (1 - t), rad = V.still ? R.steady : R.from + e * R.reach, al = R.alpha * sense * (V.still ? .6 : (1 - t) * (1 - t * .4)) * a;
    const cz = V.perched ? E[2] : V.groundZ + .02, cx = V.perched ? E[0] : V.Ox, cy = V.perched ? E[1] : V.Oy; quad(cx, cy, cz, 0, rad, 12, al, Math.min(.3, R.width / Math.max(.05, rad)) + 7, true); } // a ring of flecks round it (its width a share of the radius; 7: its flecks' seed)
  DQ.room = DQ.DV = null; return DQ.n;
}
