// The Gnomon in Close View (Full Boss II, 2026-12-28): the same sundial machine as its Standard View art, on the shared beast rig
// (close-view-beast-rig.ts), every bone a root laid each frame from the shared pose (gnomon-rig.ts), so the views agree. Two obelisk
// bones (the lower shaft and the upper blade, which lean and tilt, rock in the Toll and tip flat for the Sundial Strike), two gold arms
// and two suns (the second shown at Two Suns), the round dial with its bronze rim and hour marks, twelve hour stones (each a sandstone
// monolith with a bronze cap and its hour's glyph lit in its own colour; broken, sunk and tilted), the master's hand (porcelain, gold
// knuckle bands, its forearm rising out of sight), four clockwork walkers and the clockwork guardian. The blade is basalt with a gold
// seam and glowing hour notches, and cracks that burn red in its rage. Its shadows, marks, hazards and bolts are the ground pass's
// (gnomon-render.ts drawGnomonGround, captured into Close View's floor). Meshes are built once per tier and cached; a frame writes
// only the bones. No allocation per frame.
import { GNOMON, HOURS, HOUR_KINDS } from "./gnomon.js?v=r1501-545f70bf2e64";
import { createGnomonPose, gnomonPose, GNOMON_FORM } from "./gnomon-rig.js?v=r1501-545f70bf2e64";
import { GNOMON_ART } from "./gnomon-render.js?v=r1501-545f70bf2e64";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1501-545f70bf2e64";

const hex = (s) => parseInt(s.slice(1), 16), A = GNOMON_ART, F = GNOMON_FORM, U = GNOMON;
const COL = Object.freeze({ lit: hex("#4c4753"), lit2: hex("#433e4b"), dark: hex("#1d1a23"), seam: hex(A.seam), notch: hex(A.notch), crack: hex("#6a140a"), gold: hex(A.gold), goldDark: hex(A.goldDark), sun: hex(A.sun), corona: hex("#ffbf4a"), sun2: hex(A.sun2),
  stone: hex(A.stone), stoneDark: hex(A.stoneDark), cap: hex(A.cap), band: hex(A.band), rage: hex("#ff3a22"), ember: hex("#4a2414"), dial: hex(A.dial), dialDark: hex(A.dialDark), rim: hex(A.dialRim), rimLit: hex(A.dialRimLit),
  hand: hex(A.hand), handDark: hex(A.handDark), brass: hex(A.brass), brassDark: hex(A.brassDark), cog: hex(A.cog) });
// Its budget (the beast slot's, BEAST_SLOT.triangles), its emissive channels (1 the gold: seam, notches, arms, cogs; 2 the suns; 3 the
// stones' glyphs; 4 its rage: the blade's cracks, the dial's inner ring, the stones' red rims), its fall, how see-through the blade is
// when it stands between her and the camera, and how much larger the hour now stands.
export const GNOMON_CV = Object.freeze({ triangles: Object.freeze({ full: 4600, balanced: 2900, low: 1180 }), emit: Object.freeze({ seam: 1, sun: 2, stone: 3, rage: 4 }), deathMs: 2800, closeViewScale: 1, near: 3.4, behind: .5, hourScale: 1.14, flareScale: 1.08,
  hand: Object.freeze({ alt: 6.5, swoop: .55 }) }); // the master's hand comes down from `alt` tiles (the Standard View's GNOMON.hand.alt is far above this camera), swinging in from over the blade (`swoop` of the way) so its descent is seen
const STONES = U.dial.stones, WALKERS = 4;
const BONES = ["shaft", "blade", "arm0", "arm1", "sun0", "sun1", "plinth", "hand", ...Array.from({ length: STONES }, (_, i) => `stone${i}`), ...Array.from({ length: WALKERS }, (_, i) => `bot${i}`), "guard"];
export const GNOMON_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const GNOMON_BONES = GNOMON_SKELETON.count;
const BI = GNOMON_SKELETON.index, STONE_BONE = Int16Array.from(Array.from({ length: STONES }, (_, i) => BI[`stone${i}`])), BOT_BONE = Int16Array.from(Array.from({ length: WALKERS }, (_, i) => BI[`bot${i}`]));

// ---------------------------------------------------------------- the mesh (built once per tier); each bone's u axis runs up its part
function buildMesh(tier) {
  const mb = meshBuilder(GNOMON_SKELETON, TIER_DETAIL[tier] ?? 1), E = GNOMON_CV.emit, low = tier === "low", full = tier === "full", H = U.height, L1 = H * F.shaft, L2 = H - L1;
  // the shaft: a tapered square column of basalt from the foot to the bend, its gold seam, notches and cracks
  mb.bone("shaft").color(COL.lit).box({ at: [0, 0, L1 / 2], size: [F.foot / 2, F.foot / 2 * .62, L1 / 2], taper: 1 - F.mid / F.foot, bevel: full ? .06 : 0 });
  mb.color(COL.seam, E.seam).box({ at: [F.foot / 2 * .8, 0, L1 / 2], size: [.05, .07, L1 / 2 * .98], taper: .3, bevel: 0 });
  if (!low) for (let i = 1; i <= 5; i++) mb.color(COL.notch, E.seam).box({ at: [F.foot / 2 * (1 - .36 * i / 6) * .9, 0, L1 * i / 6], size: [.06, F.foot / 2 * (i % 3 ? .3 : .5), .07], bevel: 0 });
  for (const [z, r, l] of [[.18, -.25, .9], [.42, .2, 1.1], [.66, -.1, .8]]) mb.color(COL.crack, E.rage).box({ at: [F.foot / 2 * (1 - .36 * z) * .86, F.foot / 2 * .6 * r, L1 * z], size: [.04, .05, l], bevel: 0 });
  mb.color(COL.gold, E.seam).lathe({ at: [0, 0, .3], F: [0, 0, 1], U: [1, 0, 0], rings: [[-.3, F.foot * .62], [.2, F.foot * .58], [.25, 0]], seg: low ? 8 : 16, smooth: false }); // its gold collar
  // the blade: tapering to a point, the seam running on up it
  mb.bone("blade").color(COL.lit2).box({ at: [0, 0, L2 / 2], size: [F.mid / 2, F.mid / 2 * .62, L2 / 2], taper: 1 - F.tip / F.mid, bevel: full ? .05 : 0 });
  mb.color(COL.seam, E.seam).box({ at: [F.mid / 2 * .62, 0, L2 / 2], size: [.04, .06, L2 / 2 * .95], taper: .75, bevel: 0 });
  if (!low) for (let i = 1; i <= 4; i++) mb.color(COL.notch, E.seam).box({ at: [F.mid / 2 * (1 - .85 * i / 5) * .9, 0, L2 * i / 5], size: [.05, F.mid / 2 * .4 * (1 - .6 * i / 5), .06], bevel: 0 });
  for (const [z, r, l] of [[.25, .2, .8], [.5, -.2, .6]]) mb.color(COL.crack, E.rage).box({ at: [F.mid / 2 * (1 - .85 * z) * .8, F.mid / 2 * .5 * r, L2 * z], size: [.035, .04, l], bevel: 0 });
  // the gold arms: a rod one unit long (the frame scales it to its reach) with a collar at the blade
  for (const b of ["arm0", "arm1"]) mb.bone(b).color(COL.gold, E.seam).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .016], [1, .012]], seg: low ? 4 : 6 });
  // the suns: a white core in a warm shell (emissive), held in a gold ring
  for (const [b, c] of [["sun0", COL.sun], ["sun1", COL.sun2]]) { mb.bone(b).color(c, E.sun).ellipsoid({ at: [0, 0, 0], radius: [F.sunR * .7, F.sunR * .7, F.sunR * .7], rings: low ? 4 : 7, seg: low ? 8 : 14 });
    if (!low) mb.color(COL.corona, E.sun).ellipsoid({ at: [0, 0, 0], radius: [F.sunR * .95, F.sunR * .95, F.sunR * .95], rings: 6, seg: 12, phase: .3 });
    mb.color(COL.gold, E.seam).lathe({ at: [0, 0, 0], F: [1, 0, 0], U: [0, 1, 0], rings: [[-.04, F.sunR * 1.35], [.04, F.sunR * 1.35]], seg: low ? 8 : 16, caps: false }); }
  // the dial: a round sandstone plate, its bronze rim, twelve hour marks and an inner ring that burns red in its rage
  const pr = F.plinth / 2; mb.bone("plinth").color(COL.dial).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, pr], [F.drum, pr * .97], [F.drum, 0]], seg: low ? 12 : 24, smooth: false }); // a stone drum, the blade stands on it
  mb.color(COL.rimLit, E.seam).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[F.drum - F.rim, pr * 1.03], [F.drum + .04, pr * 1.03], [F.drum + .04, pr * .95], [F.drum, pr * .95]], seg: low ? 12 : 24, smooth: false, caps: false }); // its bronze rim, round the top
  mb.color(COL.ember, E.rage).lathe({ at: [0, 0, F.drum + .01], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, pr * .78], [.02, pr * .78], [.02, pr * .72], [0, pr * .72]], seg: low ? 10 : 20, smooth: false, caps: false });
  if (!low) for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6; mb.color(COL.rim).box({ at: [Math.cos(a) * pr * .86, Math.sin(a) * pr * .86, F.drum + .03], size: [.18, .06, .04], F: [Math.cos(a), Math.sin(a), 0], U: [0, 0, 1], bevel: 0 }); }
  // the hour stones: tall sandstone monoliths, a bronze cap, a dark band with the hour's glyph lit in its own colour, a red rim (rage)
  for (let i = 0; i < STONES; i++) { const w = F.stoneW / 2, h = F.stoneH / 2, g = hex(HOUR_KINDS[HOURS[i]].glyph), lean = .3; // a tapering monolith on a low footing
    mb.bone(`stone${i}`); if (!low) mb.color(COL.stoneDark).box({ at: [0, 0, .08], size: [w * 1.25, w * 1.05, .08], bevel: 0 });
    mb.color(COL.stone).box({ at: [0, 0, h + .08], size: [w, w * .78, h], taper: lean, bevel: full ? .14 : 0 });
    if (!low) mb.color(COL.cap).box({ at: [0, 0, h * 2 + .16], size: [w * (1 - lean) * 1.08, w * .78 * (1 - lean) * 1.08, .12], taper: .85, bevel: 0 });
    const fw = w * (1 - lean * .55), gz = h * 1.25; // its face, where the hour is cut (outward)
    if (!low) mb.color(COL.band).box({ at: [fw * .95, 0, gz], size: [.025, fw * .62, h * .36], bevel: 0 });
    mb.color(g, E.stone).box({ at: [fw * 1.0, 0, gz], size: [.025, fw * .3, h * .26], bevel: 0 });
    if (!low) mb.color(COL.crack, E.rage).box({ at: [fw * .98, 0, gz + h * .42], size: [.025, fw * .7, .04], bevel: 0 }); }
  // the master's hand, palm down, its fingers reaching ahead (f) and curling down, its forearm rising far out of sight (u)
  { const p = F.palm / 2, fl = F.finger; mb.bone("hand").color(COL.hand).box({ at: [0, 0, 0], size: [p, p * .9, .38], bevel: full ? .2 : 0 });
    for (let k = 0; k < 4; k++) { const r = (k - 1.5) * p * .48, l = fl * (k === 1 || k === 2 ? .5 : .42);
      mb.color(COL.hand).box({ at: [p + l * .45, r, -.25 - l * .2], size: [l * .5, p * .17, .2], F: [.9, 0, -.43], U: [.43, 0, .9], bevel: full ? .3 : 0 });
      mb.color(COL.gold, E.seam).box({ at: [p + .15, r, -.12], size: [.14, p * .19, .24], bevel: 0 }); }
    mb.color(COL.hand).box({ at: [p * .3, p * 1.05, -.2], size: [p * .55, p * .2, .2], F: [.7, .7, -.1], bevel: 0 }); // the thumb
    mb.color(COL.handDark).box({ at: [-p * .35, 0, 11], size: [p * .7, p * .6, 11], taper: -.15, bevel: 0 }); // the forearm, out of sight above
    mb.color(COL.gold, E.seam).box({ at: [-p * .35, 0, 1.1], size: [p * .78, p * .68, .22], bevel: 0 }); } // a gold cuff
  // the clockwork walkers: a brass barrel on two legs, a cog at its back and a lamp eye
  for (let i = 0; i < WALKERS; i++) { const s = F.bot; mb.bone(`bot${i}`).color(COL.brass).ellipsoid({ at: [0, 0, s * 1.05], radius: [s * .45, s * .45, s * .55], rings: low ? 3 : 5, seg: low ? 6 : 10 });
    for (const r of [-1, 1]) mb.color(COL.brassDark).box({ at: [0, r * s * .22, s * .3], size: [s * .1, s * .08, s * .3], bevel: 0 });
    mb.color(COL.cog, E.seam).lathe({ at: [-s * .45, 0, s * 1.1], F: [1, 0, 0], U: [0, 0, 1], rings: [[0, s * .32], [.06, s * .32]], seg: low ? 6 : 8, smooth: false });
    mb.color(COL.cog, E.seam).box({ at: [s * .42, 0, s * 1.3], size: [s * .07, s * .1, s * .07], bevel: 0 });
    mb.color(COL.brassDark).box({ at: [s * .55, s * .3, s * 1], size: [s * .35, s * .07, s * .07], bevel: 0 }); }
  // the clockwork guardian: a tall brass body, broad shoulders, a crowned head, a stamping mace-arm
  { const s = F.guard; mb.bone("guard").color(COL.brass).box({ at: [0, 0, s * 1.2], size: [s * .45, s * .55, s * .6], taper: -.2, bevel: full ? .15 : 0 });
    for (const r of [-1, 1]) { mb.color(COL.brassDark).box({ at: [0, r * s * .28, s * .32], size: [s * .14, s * .12, s * .32], bevel: 0 }); mb.color(COL.brassDark).box({ at: [s * .1, r * s * .7, s * 1.3], size: [s * .14, s * .13, s * .5], bevel: 0 }); }
    mb.color(COL.cog, E.seam).box({ at: [0, 0, s * 2], size: [s * .3, s * .3, s * .14], taper: -.3, bevel: 0 });
    mb.color(COL.cog, E.seam).lathe({ at: [-s * .46, 0, s * 1.3], F: [1, 0, 0], U: [0, 0, 1], rings: [[0, s * .4], [.08, s * .4]], seg: low ? 6 : 10, smooth: false }); }
  return mb.done();
}
const MESHES = new Map();
export function gnomonMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createGnomonTrack() {
  return { pose: createPose(GNOMON_SKELETON), up: createGnomonPose(), deathAt: null, frame: { kind: "gnomon", tier: "full", mesh: null, skin: null, boneCount: GNOMON_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
// a part along (dx, dy, dz) from (x, y, z): its u up the part, its f across it toward the azimuth's side; `rod` > 0: a unit rod, scaled
// to its length (and by `rod`)
function layAlong(P, i, x0, y0, z0, x1, y1, z1, env, bx, by, gz, S, rod = 0) {
  let ux = x1 - x0, uy = y1 - y0, uz = z1 - z0; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m;
  let fx = -uy, fy = ux, fz = 0; const fm = Math.hypot(fx, fy) || 1; if (fm < 1e-3) { fx = 1; fy = 0; } else { fx /= fm; fy /= fm; }
  const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx;
  lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, env.x + (x0 - bx) * S, env.y + (y0 - by) * S, gz + z0 * S, rod > 0 ? S * rod * m : S);
}
// upright, facing azimuth `a`
function layUp(P, i, a, x, y, z, s) { const c = Math.cos(a), sn = Math.sin(a); lay(P, i, c, sn, 0, -sn, c, 0, 0, 0, 1, x, y, z, s); }
export function sampleGnomon(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) * GNOMON_CV.closeViewScale, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / GNOMON_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = gnomonPose(e, t, tr.up), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0, GONE = 1e-3, X = (x) => env.x + (x - bx) * S, Y = (y) => env.y + (y - by) * S;
  resetPose(P);
  layAlong(P, BI.shaft, W.x, W.y, W.footZ, W.midX, W.midY, W.midZ, env, bx, by, gz, S);
  layAlong(P, BI.blade, W.midX, W.midY, W.midZ, W.topX, W.topY, W.topZ, env, bx, by, gz, S);
  for (let k = 0; k < 2; k++) { const Q = W.sun[k], on = !dead && Q.k > .03, sp = reduce ? 0 : t * (k ? -1.2 : 1.2), c = Math.cos(sp), s = Math.sin(sp);
    lay(P, BI[`sun${k}`], c, s, 0, -s, c, 0, 0, 0, 1, X(Q.x), Y(Q.y), gz + Q.z * S, on ? S * (.4 + .6 * Q.k) : GONE);
    if (on) layAlong(P, BI[`arm${k}`], W.armX, W.armY, W.armZ, Q.x, Q.y, Q.z, env, bx, by, gz, S, Math.max(.02, Q.k)); else lay(P, BI[`arm${k}`], 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x, env.y, gz, GONE); }
  lay(P, BI.plinth, 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x, env.y, gz, S);
  // the hand: facing the blade, palm down
  { const H = W.hand; if (H.k > .01 && !dead) { const C = GNOMON_CV.hand, k = clamp01(H.k), d = k * k * (3 - 2 * k), fall = U.hand.alt * (1 - d), sw = H.up > 0 ? 0 : C.swoop * (1 - d); // its fall shortened to this camera's sky, and swung in over the blade
    layUp(P, BI.hand, H.yaw, X(H.x + (W.x - H.x) * sw), Y(H.y + (W.y - H.y) * sw), gz + (H.z - fall + fall * C.alt / U.hand.alt) * S, S); } else lay(P, BI.hand, 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x, env.y, gz + 40, GONE); }
  const hide = !!(e.retreating || e.fleeTo);
  for (let i = 0; i < STONES; i++) { const q = W.stones[i], a = Math.atan2(q.y - W.y, q.x - W.x), c = Math.cos(a), s = Math.sin(a), lean = q.broken ? .5 : 0, cl = Math.cos(lean), sl = Math.sin(lean), big = q.broken ? 1 : q.hour ? GNOMON_CV.hourScale : q.flare ? GNOMON_CV.flareScale : 1;
    // its face (f) looks out from the dial; broken, it is sunk and leans outward
    lay(P, STONE_BONE[i], c * cl, s * cl, -sl, -s, c, 0, c * sl, s * sl, cl, X(q.x), Y(q.y), gz - (q.broken ? F.stoneH * .6 : 0) * S, hide ? GONE : S * big); }
  // the clockwork: walkers to bones bot0..3 in pool order, the guardian to its own
  let wk = 0, guard = false;
  for (const q of W.bots) { if (!q.on || dead) continue; const bob = reduce ? 0 : Math.abs(Math.sin(q.step * 6)) * .05;
    if (q.kind === 1) { if (!guard) { guard = true; layUp(P, BI.guard, q.face, X(q.x), Y(q.y), gz + bob * S, S); } }
    else if (wk < WALKERS) layUp(P, BOT_BONE[wk++], q.face, X(q.x), Y(q.y), gz + bob * S, S); }
  for (; wk < WALKERS; wk++) lay(P, BOT_BONE[wk], 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x, env.y, gz, GONE);
  if (!guard) lay(P, BI.guard, 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x, env.y, gz, GONE);
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 5), stall = (Number(e.gnoStall) || 0) > 0 ? (reduce ? .5 : .4 + .6 * Math.abs(Math.sin(t * 22))) : 1, dim = 1 - .7 * W.hide;
  const rage = reduce ? W.rage : W.rage * (.45 + .55 * Math.abs(Math.sin(t * Math.PI * U.rage.pulse / 2)));
  Fr.emitK[0] = dead ? 0 : .7 + .5 * clamp01((Number(e.gnoUmbra) || 0) / 5) + .3 * W.dark; Fr.emitK[1] = dead ? 0 : 1.35 * pulse * stall * dim; Fr.emitK[2] = dead ? 0 : (Number(e.gnoFlare) || 0) ? 1.7 : .9; Fr.emitK[3] = dead ? 0 : 2.6 * rage + (W.wild ? .6 : 0); Fr.emitA.fill(1);
  // see-through while the blade stands between her and the camera close behind her (she is north of its foot, under its lean)
  const tx = env.target?.x, ty = env.target?.y, near = Number.isFinite(tx) && (Number(e.y) || 0) > ty - .5 && Math.hypot(tx - (Number(e.x) || 0), ty - (Number(e.y) || 0)) < GNOMON_CV.near; // only on the camera's side of her
  Fr.kind = "gnomon"; Fr.tier = tier; Fr.mesh = gnomonMesh(tier); Fr.skin = P.skin; Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1) * (near ? GNOMON_CV.behind : 1); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = W.az; Fr.scale = S; Fr.shadow = 0; Fr.air = 0; Fr.phase = e.gnoMove || "stand"; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
