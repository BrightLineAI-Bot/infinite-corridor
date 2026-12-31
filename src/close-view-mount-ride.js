// The caught mounts ridden in Close View (Tim, 2026-12-30: "we need to get the 3 dimensional views of each one so that all the mounts are
// 3 dimensional... how the saddles are positioned and how the Wayfarer is positioned on each mount... it should be visually cohesive").
// Each caught kind is drawn as its own skinned Close View body (close-view-beasts.ts CLOSE_VIEW_BEASTS: the same model the wild beast
// uses), at its rideable scale (beast-mounts.ts MOUNT_BEASTS.scale x the body's Close View factor), wearing a small 3D saddle in its tack
// colours (MOUNT_LOOK), and the 3D Wayfarer sits astride it at the seat (close-view-hero.ts HERO_SEAT.astride), as she sits in the forged
// mounts. Presentation only: nothing here moves the Wayfarer, her reach or what finds her; the seat she is drawn on is where the
// Standard View draws her too (just behind the shoulders, unless the body says otherwise: the Turtle's summit, the Worm's nape, the
// Blob's bowl).
//
// How it works, per frame, with nothing allocated: the body is sampled on its own track from a reused stand-in actor standing where she
// stands (its gait, breath and bob are its own); its skinning rows are then turned to her heading and, during the mount animation
// (beast-mounts.ts MOUNT_ANIM), slid in from behind her, lowered at its feet (the kneel) and faded, all in one affine pass over its
// bone rows (rideTransform). The seat is a point fixed to one of its bones (MOUNT_RIDE_CV: `bone`, then `f` forward and `u` up, in its
// body units), carried through the same pass, so she rides its breathing, its stride and its kneel. The saddle is a one-bone mesh posed
// at the seat.
//
// Triangle budget: the body and its saddle together stay inside the beast slot's budget at the tier drawn (BEAST_SLOT.triangles): each
// tier has its own saddle (SADDLE_TRIS), and where the body's own mesh would leave no room for it, the next tier's body is drawn
// (rideMeshTier). The hero's mesh is the one she always has.
import { BEAST_SLOT, defineSkeleton, meshBuilder, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1566-f859519555ee";
import { CLOSE_VIEW_BEASTS } from "./close-view-beasts.js?v=r1566-f859519555ee";
import { turtleRiddenMesh } from "./close-view-beast-turtle.js?v=r1566-f859519555ee";
import { MOUNT_BEASTS, MOUNT_LOOK } from "./beast-mounts.js?v=r1566-f859519555ee";

// One row per caught kind (presentation data; body units are the Close View body's own, a tile at scale 1):
//   bone, f, u  the seat: `f` forward along the body's heading and `u` up from that bone's place (body units x the drawn scale), where
//               her hips rest on the saddle
//   wide        her ankles out to either side (a share of her height, HERO_SEAT.astride): the body's half width under her
//   tack        the saddle's build: "blanket" (a cloth over the back, a seat with cantle and pommel, a girth to the belly), "frame" (the
//               same with an iron frame braced across the shoulders), "bowl" (a riveted cup), "girth" (a band round the neck and a seat on
//               it), "summit" (a small chair on the Turtle's summit, 2026-12-30: a cushioned seat on two runners, a low back rail)
//   hw, hv      the back's cross-section under the saddle (tiles at the ridden scale): half width, and how far its side curves down
//   drop        the girth's (or the frame's chains') reach down the flank, tiles
//   pose        how she sits: "astride" (her legs down its flanks, HERO_SEAT.astride) or "crossed" (cross-legged on the seat,
//               HERO_SEAT.crossed: the Turtle's summit chair)
//   why         the reason for the seat (shown in the field guide; tests read only the numbers)
export const MOUNT_RIDE_CV = Object.freeze({
  stalker: Object.freeze({ bone: 'cSpine', f: -.07, u: .1, wide: .12, tack: 'blanket', hw: .25, hv: .2, drop: .4, pose: 'astride', why: 'a big cat: on the middle of the back, her legs over it just in front of the middle, behind the shoulders (2026-12-30: moved back from the shoulder blades)' }),
  morphingBlob: Object.freeze({ bone: 'core', f: 0, u: .7, wide: 0, tack: 'bowl', hw: .34, hv: .1, drop: 0, pose: 'astride', why: 'no shoulders: in a bowl set into the crown of the jelly' }),
  tremorWorm: Object.freeze({ bone: 'head', f: -.4, u: .03, wide: .1, tack: 'girth', hw: .3, hv: .3, drop: 0, pose: 'astride', why: 'a rearing worm: astride the nape, behind the head, a girth round the neck' }),
  mountainTurtle: Object.freeze({ bone: 'body', f: .05, u: .49, wide: 0, tack: 'summit', hw: .4, hv: .05, drop: .35, pose: 'crossed', why: 'a walking ziggurat: cross-legged on a small chair on its summit, the crag at her back' }),
  astralWorm: Object.freeze({ bone: 'body', f: .1, u: .12, wide: .14, tack: 'blanket', hw: .3, hv: .22, drop: .5, pose: 'astride', why: 'a long serpent: on the back behind its foremost limbs' }),
  briarStag: Object.freeze({ bone: 'spine', f: .05, u: .3, wide: .14, tack: 'blanket', hw: .3, hv: .26, drop: .7, pose: 'astride', why: 'a deer: on the back behind the withers, as on a horse (2026-12-30: set back a little)' }),
  ashenMoth: Object.freeze({ bone: 'body', f: -.02, u: .185, wide: .12, tack: 'frame', hw: .26, hv: .18, drop: .35, pose: 'astride', why: 'a moth: on the thorax between the wing roots, so its wings spread from her' }),
  crimsonTyrant: Object.freeze({ bone: 'spine', f: .2, u: .41, wide: .16, tack: 'frame', hw: .42, hv: .34, drop: .8, pose: 'astride', why: 'a dragon: on the back just behind the shoulders, the wings beside her' }),
  doomChaser: Object.freeze({ bone: 'spine', f: .2, u: .44, wide: .16, tack: 'frame', hw: .42, hv: .34, drop: .8, pose: 'astride', why: 'a dragon: on the back just behind the shoulders, the wings beside her' }),
});
export const MOUNT_RIDE_KINDS = Object.freeze(Object.keys(MOUNT_RIDE_CV));
// The saddles' triangle allowance per tier (each fits inside every body's spare room at that tier: rideMeshTier); `hip`: her hip joint
// over the saddle's seat (tiles).
export const SADDLE_TRIS = Object.freeze({ full: 76, balanced: 24, low: 12 });
// The Turtle's summit chair (tiles; Tim, 2026-12-30: "just like a chair right on top of the turtle that he's sitting on"): `half` its
// seat's half width, `height` from the summit to the cushion's top, `cushion` and `board` half thicknesses, `back` the rail's height.
export const SUMMIT_CHAIR = Object.freeze({ half: .14, height: .09, cushion: .012, board: .01, back: .16 });
// The ridden Triceratops in Close View (2026-12-30, Tim: the 3D rider on it, as on the caught mounts): the seat on its 'saddle' bone (its
// built-in barrel saddle, behind the frill: close-view-beast-triceratops.ts TRICERATOPS_RIG.seatF), `u` up from it to the leather's
// top (body units), `wide` her ankles out over the barrel (a share of her height), `side` how far out past its flank she stands to
// mount (tiles), and `lean` her spine's lean (radians, + forward) per accepted pose: braced low over the neck through the charge's hold
// and windup, thrown into the dash and the bash, rocked back by the Horn Shot's recoil, hugging the saddle through the drill, a little
// forward in the leap. `ease`: how fast she settles into a new lean (per second; reduced motion: at once).
export const TRICERATOPS_RIDE_CV = Object.freeze({ bone: 'saddle', u: .05, wide: .3, side: .55, ease: 12,
  lean: Object.freeze({ hold: .24, windup: .32, dash: .3, bash: .2, horn: -.14, drill: .42, leap: .12 }),
  why: 'a broad barrel: astride the saddle just behind the shoulders and the frill, her legs down its sides to the stirrups' });
// Her lean target for the accepted horn pose, drill pose and leap (pure).
export function triceratopsRiderLean(horn, drill, air = 0) {
  const L = TRICERATOPS_RIDE_CV.lean; if (drill) return L.drill; if (horn) return L[horn.phase] ?? 0; return air > .05 ? L.leap : 0;
}
export const RIDE_HIP = .07;
// Mounting and getting down (the animation's `rider` under one half), she stands beside it, this far out past its flank (tiles), not in it.
export const RIDE_STEP = .35;

// ------------------------------------------------------------------------------------------------ the saddles
const SADDLE_SKELETON = defineSkeleton([{ name: 'seat', at: [0, 0, 0] }]);
const hexOf = (css, fall) => { const v = typeof css === 'string' && /^#[0-9a-f]{6}$/i.test(css) ? parseInt(css.slice(1), 16) : NaN; return Number.isFinite(v) ? v : fall; };
const LEATHER = 0x6b3f22, LEATHER_DARK = 0x3a2112, IRON = 0x4a4f57, WOOD = 0x7a5530, WOOD_DARK = 0x3e2914, CUSHION = 0x6b2830, COPPER = 0x8a5a2e;
// The seat itself (every tack but the bowl): a deep leather seat between a cantle behind her and a pommel in front (36 triangles).
function seatBlock(B, z, w) {
  B.color(LEATHER).box({ at: [0, 0, z + .025], size: [.17, w, .025], bevel: 0 });
  B.color(LEATHER_DARK).box({ at: [-.17, 0, z + .07], size: [.025, w * .85, .065], bevel: 0, F: [1, 0, .35] });
  B.color(LEATHER).box({ at: [.16, 0, z + .06], size: [.025, .05, .05], bevel: 0, F: [1, 0, -.4] });
}
// The cloth over the back: a strip over the cross-section (half width hw, curving down hv) from one side to the other, `n` facets, its
// hem in the trim colour; the girth continues it down the near and far flanks to `drop` (one face each, outward).
function blanket(B, R, n, cloth, dark, trim, withGirth) {
  const L = .28, T = 1.25, pt = (t, grow = 1.04) => [Math.sin(t) * R.hw * grow, -R.hv * (1 - Math.cos(t)) * grow + .012];
  for (let i = 0; i < n; i++) { const a = -T + 2 * T * i / n, b = -T + 2 * T * (i + 1) / n, [ra, za] = pt(a), [rb, zb] = pt(b), edge = i === 0 || i === n - 1;
    B.color(edge ? trim : i % 2 ? cloth : dark).poly([[-L, ra, za], [L, ra, za], [L, rb, zb], [-L, rb, zb]], true); }
  if (!withGirth || !(R.drop > 0)) return;
  for (const s of [-1, 1]) { const [r0, z0] = pt(s * T), r1 = r0 * .92, z1 = z0 - R.drop;
    B.color(LEATHER_DARK).poly(s > 0 ? [[-.05, r0, z0], [.05, r0, z0], [.05, r1, z1], [-.05, r1, z1]] : [[.05, r0, z0], [-.05, r0, z0], [-.05, r1, z1], [.05, r1, z1]], s < 0);
    const rb = r0 * .96 + s * .006, zb = z0 - R.drop * .5; B.color(trim).poly(s > 0 ? [[-.04, rb, zb - .03], [.04, rb, zb - .03], [.04, rb, zb + .03], [-.04, rb, zb + .03]] : [[.04, rb, zb - .03], [-.04, rb, zb - .03], [-.04, rb, zb + .03], [.04, rb, zb + .03]], s < 0); } // the buckle
}
function buildSaddle(kind, tier) {
  const R = MOUNT_RIDE_CV[kind], L = MOUNT_LOOK[kind], B = meshBuilder(SADDLE_SKELETON, TIER_DETAIL[tier]), full = tier === 'full', low = tier === 'low';
  const cloth = hexOf(L?.cloth, 0x5a4a3a), dark = hexOf(L?.clothDark, 0x2e241a), trim = hexOf(L?.trim, 0xc9a05a);
  B.bone('seat');
  if (R.tack === 'bowl') { // a shallow cup of riveted copper, its rim trimmed
    B.color(COPPER).lathe({ at: [0, 0, -.1], F: [0, 0, 1], U: [1, 0, 0], rings: low ? [[0, .2], [.16, .3]] : [[0, .16], [.08, .26], [.16, .3]], seg: full ? 8 : 6, smooth: false, caps: false });
    if (!low) B.color(trim).lathe({ at: [0, 0, .055], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .31], [.02, .3]], seg: full ? 8 : 6, smooth: false, caps: false });
    return B.done();
  }
  if (low) { const C = SUMMIT_CHAIR, chair = R.tack === 'summit'; B.color(chair ? WOOD : LEATHER).box({ at: [0, 0, chair ? -C.height / 2 : .02], size: chair ? [C.half, C.half, C.height / 2] : [.2, .16, .035], bevel: 0 }); return B.done(); } // a seat block (12; the Turtle's chair as one block down to the summit)
  if (R.tack === 'summit') { // a small chair right on the summit, just under her (SUMMIT_CHAIR): a cushioned wooden seat on two runners, a low back rail
    const C = SUMMIT_CHAIR, top = -C.cushion * 2; // (the seat point is the cushion's top; box sizes are half extents)
    B.color(CUSHION).box({ at: [0, 0, top + C.cushion], size: [C.half * .85, C.half * .85, C.cushion], bevel: 0 });
    if (full) B.color(WOOD).box({ at: [0, 0, top - C.board], size: [C.half, C.half, C.board], bevel: 0 });
    else B.color(WOOD).box({ at: [0, 0, (top - C.height) / 2], size: [C.half, C.half, (C.height + top) / 2], bevel: 0 }); // (balanced: the seat a block down to the summit)
    if (full) { const z0 = top - C.board * 2, h = C.height - C.board * 2 - C.cushion * 2; // the runners down to the summit, the back rail behind her
      for (const s of [-1, 1]) B.color(WOOD_DARK).box({ at: [0, s * (C.half - .012), z0 - h / 2], size: [C.half, .012, h / 2], bevel: 0 });
      B.color(WOOD_DARK).box({ at: [-C.half + .012, 0, top + C.back / 2], size: [.012, C.half * .9, C.back / 2], bevel: 0 });
      B.color(cloth).box({ at: [-C.half + .03, 0, top + C.back * .45], size: [.008, C.half * .7, C.back * .3], bevel: 0 }); } // the turtle's cloth on the back rail
    return B.done();
  }
  if (R.tack === 'girth') { // a broad band right round the neck, a seat on it
    B.color(LEATHER_DARK).lathe({ at: [0, 0, -R.hv], F: [0, 0, 1], U: [1, 0, 0], rings: [[-.06, R.hw * 1.04], [.06, R.hw * 1.04]], seg: full ? 8 : 4, smooth: false, caps: false, rs: 1 });
    if (full) seatBlock(B, -.01, .13); else B.color(LEATHER).box({ at: [0, 0, .015], size: [.17, .13, .025], bevel: 0 });
    return B.done();
  }
  // blanket and frame
  blanket(B, R, full ? 6 : 4, cloth, dark, trim, full);
  if (full) seatBlock(B, 0, .13); else B.color(LEATHER).box({ at: [0, 0, .025], size: [.17, .13, .025], bevel: 0 });
  if (R.tack === 'frame' && full) { // the riding frame: an iron bar across the shoulders in front of her, its ends braced down the sides
    B.color(IRON).box({ at: [.3, 0, .05], size: [.02, R.hw * .95, .018], bevel: 0 }); }
  return B.done();
}
const SADDLES = Object.create(null);
export function saddleMesh(kind, tier = 'full') { const k = `${kind}|${tier}`; return SADDLES[k] ||= buildSaddle(kind, tier); }

// ------------------------------------------------------------------------------------------------ the body
// The body's mesh for a tier (the Turtle's ridden mesh has a summit to sit on: close-view-beast-turtle.ts turtleRiddenMesh).
export function rideBodyMesh(kind, tier, actor = null) { return kind === 'mountainTurtle' ? turtleRiddenMesh(tier) : CLOSE_VIEW_BEASTS[kind]?.mesh(tier, actor) || null; }
const TIERS = ['full', 'balanced', 'low'];
// The body's tier at quality `tier`: its own, unless body and saddle would pass the slot's budget, then the next one down. Pure.
export function rideMeshTier(kind, tier, actor = null) {
  const cap = BEAST_SLOT.triangles[tier] ?? BEAST_SLOT.triangles.low, s = saddleMesh(kind, tier).triangles;
  for (let i = Math.max(0, TIERS.indexOf(tier)); i < TIERS.length; i++) { const m = rideBodyMesh(kind, TIERS[i], actor); if (m && m.coreTriangles + s <= cap) return TIERS[i]; }
  return 'low';
}
// A stand-in for the beast (one per kind, reused): what its sampler reads of a live foe, at rest, no fight state.
const STANDINS = Object.create(null);
export function rideStandIn(kind) {
  return STANDINS[kind] ||= Object.assign({ id: `ridden:${kind}`, kind, worldBeast: kind, hp: 1, maxHp: 1, x: 0, y: 0, scale: 1, facingX: 1, pack: null, mountView: true, ridden: true },
    kind === 'stalker' ? { stalker: true, stalkForm: 'cat', stalkAct: { kind: 'prowl', t: 0, total: 0 } } : null);
}
// The ridden scale in Close View (its rideable size x the body's Close View factor).
export const rideScale = (kind) => (Number(MOUNT_BEASTS[kind]?.scale) || 1) * (Number(CLOSE_VIEW_BEASTS[kind]?.scale) || 1);

// One affine pass over a frame's bone rows (3 x 4 each): turned by `turn` about (cx, cy), moved by (dx, dy), its heights scaled by `sq`
// about the ground z0. Also carries one point (p, 3 numbers) the same way. In place; nothing allocated.
export function rideTransform(skin, bones, cx, cy, z0, turn, dx, dy, sq, p = null) {
  const c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i < bones; i++) { const o = i * 12;
    for (let k = 0; k < 4; k++) { const x = skin[o + k], y = skin[o + 4 + k]; skin[o + k] = c * x - s * y; skin[o + 4 + k] = s * x + c * y; skin[o + 8 + k] *= sq; }
    skin[o + 3] += cx + dx - (c * cx - s * cy); skin[o + 7] += cy + dy - (s * cx + c * cy); skin[o + 11] += z0 * (1 - sq); }
  if (p) { const x = p[0] - cx, y = p[1] - cy; p[0] = cx + dx + c * x - s * y; p[1] = cy + dy + s * x + c * y; p[2] = z0 + (p[2] - z0) * sq; }
}
// The saddle's one bone: at the seat point, along `yaw`, its heights scaled by `sq` (the kneel). In place.
export function poseSaddle(skin, x, y, z, yaw, sq) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  skin[0] = c; skin[1] = -s; skin[2] = 0; skin[3] = x; skin[4] = s; skin[5] = c; skin[6] = 0; skin[7] = y; skin[8] = 0; skin[9] = 0; skin[10] = sq; skin[11] = z;
}

// The ridden mount this frame: sample the body, turn and animate it, place the seat and the saddle. `env` (reused by the caller):
// { x, y, z (the ground under her plus any jump), now, reduce, tier, yaw (her heading), dx, dy (the animation's slide, tiles), sq (its
// kneel), alpha }. Writes `out` ({ body, saddle, seat: [x, y, z], yaw, on }) and returns it, or null when the kind has no body.
const TRACKS = Object.create(null), SEAT_P = [0, 0, 0];
const SADDLE_FRAMES = Object.create(null);
const saddleFrame = (kind) => SADDLE_FRAMES[kind] ||= { kind: 'saddle', tier: 'full', mesh: null, skin: new Float32Array(12), boneCount: 1, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array([1, 1, 1, 1]), cloud: false, glass: 0, noSil: true, x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, fogCap: 1 };
const BODY_ENV = { x: 0, y: 0, z: 0, scale: 1, now: 0, reduce: false, tier: 'full', target: null, dead: false, map: null, seat: NaN };
export function sampleRiddenMount(kind, env, out) {
  const spec = CLOSE_VIEW_BEASTS[kind], R = MOUNT_RIDE_CV[kind]; if (!spec || !R) return null;
  const a = rideStandIn(kind), tier = rideMeshTier(kind, env.tier, a), S = rideScale(kind);
  const tr = TRACKS[kind] ||= spec.createTrack();
  a.x = env.x - .5; a.y = env.y - .82; a.scale = Number(MOUNT_BEASTS[kind].scale) || 1;
  const E = BODY_ENV; E.x = env.x; E.y = env.y; E.z = env.z; E.scale = S; E.now = env.now; E.reduce = !!env.reduce; E.tier = tier; E.map = env.map || null;
  let f = null; try { f = spec.sample(tr, a, E); } catch { f = null; } if (!f || !f.skin) return null;
  if (kind === 'mountainTurtle') f.mesh = turtleRiddenMesh(tier); // the summit to sit on
  // the seat on its bone, before the pass (forward along the body's own heading)
  const P = tr.pose, bi = P?.skeleton?.index?.[R.bone]; if (bi === undefined) return null;
  const cf = Math.cos(f.yaw), sf = Math.sin(f.yaw); SEAT_P[0] = P.wp[bi * 3] + cf * R.f * S; SEAT_P[1] = P.wp[bi * 3 + 1] + sf * R.f * S; SEAT_P[2] = P.wp[bi * 3 + 2] + R.u * S;
  const yaw = Number.isFinite(env.yaw) ? env.yaw : f.yaw, turn = Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)), sq = Number.isFinite(env.sq) ? env.sq : 1;
  rideTransform(f.skin, f.boneCount, f.x, f.y, env.z, turn, Number(env.dx) || 0, Number(env.dy) || 0, sq, SEAT_P);
  f.x += Number(env.dx) || 0; f.y += Number(env.dy) || 0; f.yaw = yaw; f.alpha = (Number(f.alpha) || 1) * (Number.isFinite(env.alpha) ? env.alpha : 1); f.noSil = true; f.fogCap = 1;
  const sd = saddleFrame(kind); sd.tier = env.tier; sd.mesh = saddleMesh(kind, env.tier); poseSaddle(sd.skin, SEAT_P[0], SEAT_P[1], SEAT_P[2], yaw, sq);
  sd.alpha = f.alpha; sd.x = SEAT_P[0]; sd.y = SEAT_P[1]; sd.z = SEAT_P[2]; sd.yaw = yaw;
  out.body = f; out.saddle = sd; out.seat[0] = SEAT_P[0]; out.seat[1] = SEAT_P[1]; out.seat[2] = SEAT_P[2]; out.yaw = yaw; out.wide = R.wide; out.cross = R.pose === 'crossed'; out.side = R.hw + RIDE_STEP; out.kind = kind; out.tier = tier; out.on = true;
  return out;
}
// Drop a kind's track (a new ride starts its own gait from rest).
export function resetRiddenTrack(kind) { if (kind) delete TRACKS[kind]; else for (const k in TRACKS) delete TRACKS[k]; }
