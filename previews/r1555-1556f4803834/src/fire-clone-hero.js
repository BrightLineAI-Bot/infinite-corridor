// Fire Lord's flame clones in Close View, on the Wayfarer's own model (Tim, 2026-12-12: "take the Wayfarer's model exactly, the
// same one the player is drawn with, then make it translucent and fiery"). Each clone (pyromancer.ts, posed by flame-clone-view.ts
// flameClonePose) is the real hero mesh the player is drawn with (close-view-hero.ts: her body, outfit, hair or hood, her kit and
// the Verge Cleaver in her hand), posed through the hero's own pose system (sampleCloseViewHero with input.fireClone:
// FIRE_CLONE_POSE's crouch, tuck, blade raised and slam), then drawn by its own GPU program as living flame:
//
// - Translucent with smooth alpha (never the hero's dithered fade): a depth-only pass first, so only her nearest surface is
//   shaded and she never shows her own inside, then one blended pass over what is already drawn behind her.
// - Emissive: white-gold where her surface faces the eye, through gold and orange to deep red at the silhouette, with heat
//   flickering up through her (value noise in world space, rising); an additive rim glow at her outline; the blade white-hot.
// - She climbs out of the fire (the floor cuts her: below it is not drawn, its line glows), and at the end she burns away into
//   embers (a smooth noise dissolve with a glowing edge).
// - Round her, added in light (close-view.js?v=r1555-1556f4803834's decal batch, depth-tested): a soft halo, flame tongues licking off her head and
//   shoulders, a pair of flame wings at her back (the decal kind 13, close-view-gl.ts) and rising embers; at the slam a white-hot
//   flash and a burst of embers.
//
// Budget: a fixed pool of `pool` slots (PYROMANCER.clones.pool), each with its own pose state, frame and buffers, made once per
// hero body; nothing allocated per frame. Posing is CPU skinning (about a third of a millisecond a clone on a desktop), so at most
// `poses[tier]` clones are re-posed a frame, round-robin; one not re-posed this frame keeps its last pose, moved with its root
// (a uniform offset), at most a few frames old. The GPU draws each clone twice (the depth pass and the colour pass) from one
// upload a frame. Reduced motion and safe mode: the heat and the flames hold still, no embers drift (the leap is gameplay and
// still drawn). Low tier: fewer re-poses, no halo, tongues or drifting embers (the wings and the slam's flash stay). Without the
// hero model or its GPU program, close-view.ts draws the clone as before (the lit hammer-stomp model, close-view-models.ts).
import { createHeroPoseState, createHeroFrame, sampleCloseViewHero } from './close-view-hero.js?v=r1555-1556f4803834';
import { HERO_STATIC_FLOATS } from './close-view-hero-gl.js?v=r1555-1556f4803834';
import { bodyLook, heroGearSkin } from './cosmetics.js?v=r1555-1556f4803834';
import { writeCloseViewHeroEquipment, writeCloseViewHeroKit, MODEL_FLOATS, HERO_EQUIPMENT_MAX_TRIANGLES, HERO_KIT_MAX_TRIANGLES } from './close-view-models.js?v=r1555-1556f4803834';

const f = Object.freeze;
export const FIRE_CLONE_HERO = f({
  pool: 10, // slots: PYROMANCER.clones.pool (tests hold them equal)
  poses: f({ full: 4, balanced: 3, low: 2 }), // re-poses a frame
  stale: 3, // frames: a clone older than this is re-posed past the budget
  height: 1.68 * .82, // her drawn height (tiles): the player's (close-view.ts input.height)
  // the GPU look: the heat ramp (red, orange, gold, white-gold), how the heat follows the facing, the alpha at the edge and in the
  // core, the rim's colour and strength, the blade's extra heat, the flicker's scale (per tile) and speed, the floor line's glow
  ramp: f([f([.7, .09, .02]), f([1, .4, .07]), f([1, .76, .32]), f([1, .97, .86])]),
  facing: 2, edgeAlpha: .08, coreAlpha: .5, edgeLight: .38, streaks: .35, rim: f([1, .3, .06]), rimPower: 2.2, rimGain: 1.6, blade: .18, detail: .55,
  flashHeat: .6, // the slam's white heat through her (her edges keep their orange)
  flicker: f({ scale: 3.4, rise: 2.4, amount: .6 }), floorGlow: .06,
  // round her (tiles; alphas): the halo, the tongues [height above her head or shoulder, half width, hue], the wings (span,
  // height, spread off her back, behind her, how far they open, flap rate and depth), the embers (count, radius, rise rate, size)
  halo: f({ radius: .8, alpha: .36, color: 0xff6a1e }),
  tongues: f({ head: f([.3, .075]), shoulder: f([.24, .07]), hz: 9, flick: .22, alpha: .95, front: .14 }),
  wings: f({ span: .4, height: .34, spread: .08, back: .14, lift: .06, hz: 7, flap: .22, alpha: .8 }),
  embers: f({ count: 6, burst: 10, radius: .34, rise: .9, size: .028, alpha: .85 }),
  flash: f({ radius: .85, color: 0xfff1cc, alpha: .9 }),
});
const H = FIRE_CLONE_HERO;
// Kit and held gear, the most one clone's extras take (vertices).
export const FIRE_CLONE_EXTRA_VERTICES = (HERO_EQUIPMENT_MAX_TRIANGLES + HERO_KIT_MAX_TRIANGLES) * 3;
// Per slot, the decal anchors (world): head top, chest (behind her back), left and right shoulder, feet; 3 each.
const PTS = 15;

function makeSlot(asset, i) {
  const frame = createHeroFrame(asset);
  return {
    i, source: null, seen: -1, ready: false, posedFrame: -1, state: createHeroPoseState(asset), frame,
    // the hero's whole input record, every field it reads, made once
    input: { nowMs: 0, reducedMotion: false, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: H.height, speed: 0, gaitPhase: 0, action: null,
      heldProfile: 'verge-cleaver', handProfile: 'verge-cleaver', primaryCarryStage: undefined, cleaverFrame: null, artCharge: 0, heldTool: null,
      wayfarerKit: true, powerSuit: false, bodyKit: '', bodyShade: 0, bodyType: '', seat: 0, swim: null, charge: 0, rushGrip: 0, landing: NaN, turn: 0, accel: 0,
      hurtFront: NaN, hurtSide: NaN, carbineHold: false, carbineRecoil: 0, shieldThrow: null, cloudDance: null, greatbowDraw: 0, greatbowSnap: 0, greatbowRaise: 0, compassMove: '', compassU: 0, compassCharge: 0,
      alpha: 1, tint: new Float32Array([1, 1, 1]), hitFlash: 0, fireClone: { crouch: 0, tuck: 0, raise: 0, slam: 0 } },
    gear: { profile: 'verge-cleaver', skin: '', offhandSkin: '', leftSocket: frame.leftSocket, rightSocket: frame.rightSocket, primaryStage: undefined, vialSocket: null, drinkVial: false, vialWeight: 0, alpha: 1, tint: null, hitFlash: 0, packOff: true }, // no pack: a flame clone carries only her blade
    extras: 0, blade: 0, // extra vertices written (the blade first, then the kit), at slot i's room in pool.extras; the blade's share
    px: .5, py: .5, pz: .5, ox: .5, oy: .5, oz: .5, // the root when posed; this frame's offset from it
    floor: .5, base: .5, alpha: .5, flash: .5, burn: .5, wings: .5, yaw: .5, seed: .5 + i * 1.37, // born doubles: one field representation for every slot
    pts: new Float32Array(PTS),
  };
}
// The pool (close-view.ts MODEL_STATE.fire): rebuilt only when the hero body changes.
export function createFireClonePool() {
  return { asset: null, slots: [], list: new Array(H.pool).fill(null), n: 0, frame: 0, poses: 0, last: 0, extras: null, flow: .5, reduce: false, low: false, tier: 'balanced' };
}
function ensure(pool, asset) {
  if (pool.asset === asset && pool.slots.length) return;
  pool.asset = asset; pool.slots = []; for (let i = 0; i < H.pool; i++) pool.slots.push(makeSlot(asset, i));
  pool.extras = new Float32Array(H.pool * FIRE_CLONE_EXTRA_VERTICES * MODEL_FLOATS); pool.list.fill(null); pool.n = 0;
}
// A new frame: nothing admitted yet.
export function beginFireClones(pool, now, reduce, tier) {
  pool.last = pool.n; pool.n = 0; pool.poses = 0; pool.frame++; pool.reduce = !!reduce; pool.low = tier === 'low';
  pool.flow = reduce ? 0 : (now / 1000) % 1000; pool.tier = tier;
}
// World point of hero node `node` (its bone origin) lifted `up` tiles, into out[o..o+2] (the hero's own placement arithmetic).
function nodePoint(slot, node, up, out, o) {
  const s = slot.state, g = s.global, b = node * 16, inp = slot.input, sc = inp.height / s.referenceHeight, cy = Math.cos(inp.yaw), sy = Math.sin(inp.yaw);
  const x = g[b + 12] + s.rollCompX, y = g[b + 13] - s.drawFloor, z = g[b + 14] + s.rollCompZ;
  out[o] = inp.x + (z * cy - x * sy) * sc; out[o + 1] = inp.y + (z * sy + x * cy) * sc; out[o + 2] = inp.groundZ + inp.liftZ + y * sc + up;
}
// Admit one clone (spec: its captured view; a: its sample: x, y, lift, yaw, alpha, crouch, tuck, raise, slam, flash, burn, wings;
// support: the floor's height under it). Returns false when there is no room (the caller draws it the old way).
export function admitFireClone(pool, asset, spec, a, support, now, save) {
  if (!asset || pool.n >= H.pool) return false;
  ensure(pool, asset);
  let slot = null;
  const L = pool.slots; // indexed: no iterator a frame
  for (let i = 0; i < L.length; i++) if (L[i].source === spec.source && L[i].seen === pool.frame - 1) { slot = L[i]; break; }
  if (!slot) for (let i = 0; i < L.length; i++) if (L[i].seen < pool.frame - 1) { slot = L[i]; break; }
  if (!slot) return false;
  if (slot.source !== spec.source) { slot.source = spec.source; slot.ready = false; }
  slot.seen = pool.frame;
  const x = a.x, y = a.y, lift = Number.isFinite(a.heroLift) ? a.heroLift : Number(a.lift) || 0, yaw = Number.isFinite(a.yaw) ? a.yaw : 0;
  const budget = H.poses[pool.tier] || H.poses.balanced, stride = Math.max(1, Math.ceil(pool.last / budget)), age = pool.frame - slot.posedFrame;
  const repose = !slot.ready || age > H.stale || (pool.poses < budget && age >= stride);
  if (repose) {
    const inp = slot.input, F = inp.fireClone;
    inp.nowMs = now; inp.reducedMotion = pool.reduce; inp.x = x; inp.y = y; inp.groundZ = support; inp.liftZ = lift; inp.yaw = yaw;
    F.crouch = Number(a.crouch) || 0; F.tuck = Number(a.tuck) || 0; F.raise = Number(a.raise) || 0; F.slam = Number(a.slam) || 0;
    const B = bodyLook(save); inp.bodyKit = typeof B?.kit === 'string' ? B.kit : ''; inp.bodyShade = Number(B?.shade) || 0; // her body skin, as the player wears it
    if (!sampleCloseViewHero(asset, slot.state, inp, slot.frame) || !slot.frame.ready) { slot.ready = false; return false; }
    const gear = slot.gear; gear.skin = heroGearSkin(save, gear.profile) || ''; // the blade's skin, as hers (gear's sockets are slot.frame's own fixed arrays, bound once in makeSlot)
    const at = slot.i * FIRE_CLONE_EXTRA_VERTICES * MODEL_FLOATS; // its own room: the kit and the largest gear fit (FIRE_CLONE_EXTRA_VERTICES)
    let o = writeCloseViewHeroEquipment(pool.extras, at, gear, slot.frame); slot.blade = (o - at) / MODEL_FLOATS; o = writeCloseViewHeroKit(pool.extras, o, gear, slot.frame);
    slot.extras = (o - at) / MODEL_FLOATS;
    slot.px = x; slot.py = y; slot.pz = support + lift; slot.posedFrame = pool.frame; slot.ready = true; pool.poses++;
    const P = slot.pts; nodePoint(slot, 4, .1, P, 0); P[0] -= Math.cos(yaw) * .06; P[1] -= Math.sin(yaw) * .06; // her head's flame rises off the back of her head, not over her face
    nodePoint(slot, 24, 0, P, 3); nodePoint(slot, 12, 0, P, 6); nodePoint(slot, 22, 0, P, 9);
    P[3] -= Math.cos(yaw) * H.wings.back; P[4] -= Math.sin(yaw) * H.wings.back; P[5] += H.wings.lift; // the wings' root: behind her back
    P[12] = x; P[13] = y; P[14] = support;
  }
  slot.ox = x - slot.px; slot.oy = y - slot.py; slot.oz = support + lift - slot.pz;
  slot.floor = support; slot.base = support + lift; slot.yaw = yaw;
  slot.alpha = Math.max(0, Math.min(1, Number(a.heroAlpha) || 0)); slot.flash = Math.max(0, Math.min(1, Number(a.flash) || 0)); slot.burn = Math.max(0, Math.min(1.2, Number(a.burn) || 0)); slot.wings = Math.max(0, Math.min(1, Number(a.wings) || 0));
  pool.list[pool.n++] = slot;
  return true;
}

// ---------------------------------------------------------------- round her: the halo, tongues, wings, embers and the flash
// `D`: { card(X, Y, z0, z1, halfWidth, kind, alpha, param, light), vertex(X, Y, Z, lx, ly, kind, alpha, param, light), room(n),
// rx, ry } in absolute world heights (close-view.js?v=r1555-1556f4803834's decal batch; kinds: 3 flame, 6 ember, 9 halo, 11 tinted glow, 13 wing).
// one corner of a wing's quad, turned `a` (cos ca, sin sa) in the camera's plane
function wing(D, mx, my, mz, hw, hh, ca, sa, lx, ly, a, side, fl) { const u = lx * hw * ca - ly * hh * sa, w = lx * hw * sa + ly * hh * ca; D.vertex(mx + D.rx * u, my + D.ry * u, mz + w, lx, ly, 13, a, side, fl, true); }
// a fixed table of hashes (each ember's place and pace): read, never computed a frame
const HASH = Float64Array.from({ length: 64 }, (_, n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); });
export function fireCloneDecals(pool, D) {
  const t = pool.flow, still = pool.reduce, low = pool.low; let quads = 0;
  for (let k = 0; k < pool.n; k++) {
    const s = pool.list[k], P = s.pts, al = s.alpha * Math.max(0, 1 - s.burn), ox = s.ox, oy = s.oy, oz = s.oz; if (!(s.alpha > 0)) continue;
    const hx = P[0] + ox, hy = P[1] + oy, hz = P[2] + oz, cx = P[3] + ox, cy = P[4] + oy, cz = P[5] + oz, fl = still ? 0 : 1;
    // the soft glow round her
    if (!low && al > 0) { const R = H.halo.radius; D.card(cx, cy, cz - R * 1.25, cz + R * 1.25, R, 11, H.halo.alpha * al, H.halo.color, 0, true); quads++; }
    // the wings: two flame wings off her back, opening as she leaps, flapping
    if (s.wings > 0 && al > 0) { const W = H.wings, open = .35 + .65 * s.wings, flap = still ? 0 : Math.sin(t * W.hz + s.seed) * W.flap;
      for (let side = -1; side <= 1; side += 2) { const hw = W.span * open, hh = W.height * (.8 + .2 * open), mx = cx + D.rx * side * (W.spread + hw * .92), my = cy + D.ry * side * (W.spread + hw * .92), mz = cz + hh * .3,
          a = side * (.18 + flap), ca = Math.cos(a), sa = Math.sin(a);
        D.room(6); const wa = W.alpha * al; wing(D, mx, my, mz, hw, hh, ca, sa, -1, -1, wa, side, fl); wing(D, mx, my, mz, hw, hh, ca, sa, 1, -1, wa, side, fl); wing(D, mx, my, mz, hw, hh, ca, sa, 1, 1, wa, side, fl);
        wing(D, mx, my, mz, hw, hh, ca, sa, -1, -1, wa, side, fl); wing(D, mx, my, mz, hw, hh, ca, sa, 1, 1, wa, side, fl); wing(D, mx, my, mz, hw, hh, ca, sa, -1, 1, wa, side, fl); quads++; } }
    // flame tongues licking up off her head and shoulders
    if (!low && al > 0) { const T = H.tongues;
      for (let j = 0; j < 3; j++) { const o = j === 0 ? 0 : j * 3 + 3, base = j === 0 ? T.head : T.shoulder, w = still ? 1 : 1 + T.flick * Math.sin(t * T.hz + j * 2.1 + s.seed) + .5 * T.flick * Math.sin(t * T.hz * 1.7 + j + s.seed * 2);
        const X = P[o] + ox - D.ry * T.front, Y = P[o + 1] + oy + D.rx * T.front, Z = P[o + 2] + oz + (j === 0 ? 0 : .04); /* a little toward the eye, so her own surface never hides its root */ D.card(X, Y, Z - base[1] * .6, Z + base[0] * w, base[1], 3, T.alpha * al, j === 0 ? 3 : 0, 1, true); quads++; } }
    // embers: a few rising off her as she burns, a burst as she burns away
    const E = H.embers, n = low ? 0 : Math.round(E.count + (E.burst - E.count) * Math.min(1, s.burn * 1.5));
    for (let j = 0; j < n; j++) { const h1 = HASH[(j + s.i * 17) & 63], h2 = HASH[(j * 3 + s.i * 7 + 32) & 63], life = still ? .5 : (t * E.rise * (.7 + .6 * h1) + h2) % 1, r = E.radius * (.4 + .6 * h2) * (1 + s.burn),
        a = h1 * 6.283 + (still ? 0 : t * .8), X = cx + Math.cos(a) * r, Y = cy + Math.sin(a) * r, Z = s.base + .15 + life * (H.height * .9 + .4 * s.burn), q = E.size * (.6 + .8 * h1);
      D.card(X, Y, Z - q, Z + q, q, 6, E.alpha * s.alpha * Math.sin(Math.PI * life), 0, 1, true); quads++; }
    // the slam: a white-hot flash at the blade's landing and a ring of sparks thrown out
    if (s.flash > 0) { const Fh = H.flash, fx = P[12] + ox + Math.cos(s.yaw) * .35, fy = P[13] + oy + Math.sin(s.yaw) * .35, fz = P[14] + .18, R = Fh.radius * (still ? .9 : .55 + .45 * (1 - s.flash * .5));
      D.card(fx, fy, fz - R, fz + R, R, 11, Fh.alpha * s.flash, Fh.color, 0, true); D.card(fx, fy, fz - R * .5, fz + R * .9, R * .7, 9, s.flash, 0, 0, true); quads += 2;
      if (!still) for (let j = 0; j < 8; j++) { const a = j * .785 + s.seed, d = .2 + (1 - s.flash) * .9, X = fx + Math.cos(a) * d, Y = fy + Math.sin(a) * d, Z = fz + (1 - s.flash) * .25 * (1 + HASH[j]), q = .035;
        D.card(X, Y, Z - q, Z + q, q, 6, s.flash, 0, 1, true); quads++; } }
  }
  return quads;
}

// ---------------------------------------------------------------- the GPU program (close-view-gl.ts calls these)
const glf = (v) => { const s = String(+v); return s.includes('.') || s.includes('e') ? s : s + '.0'; };
const v3 = (c) => `vec3(${c.map(glf).join(',')})`;
export const FIRE_CLONE_VERTEX_BODY = `
in vec3 a_pos; in vec3 a_nrm; in vec2 a_uv; in float a_layer; in vec3 a_col; out vec3 v_pos; out vec3 v_nrm; out float v_depth; out vec2 v_uv; out vec3 v_col; flat out int v_layer;
uniform vec3 u_offset; // this clone's root moved since it was posed
void main() { float d; vec3 p = a_pos + u_offset; gl_Position = project(p, d); v_depth = d; v_pos = p; v_nrm = a_nrm; v_uv = a_uv; v_layer = int(a_layer + .5); v_col = a_col; }
`;
export const FIRE_CLONE_FRAGMENT_BODY = `
precision highp sampler2DArray;
in vec3 v_pos; in vec3 v_nrm; in float v_depth; in vec2 v_uv; in vec3 v_col; flat in int v_layer;
uniform sampler2DArray u_hero; uniform float u_tex; // her own painted texture (1: the body) or the kit's and blade's colours (0)
uniform vec4 u_clone; // the floor's height, her feet's, her height, her opacity
uniform vec4 u_fire;  // the slam's white-hot flash, the burn (0..1.2: the dissolve into embers), the blade's share (1: the kit and blade), her seed
uniform float u_flow; // seconds, 0 held still (reduced motion)
uniform float u_pass; // 1: the depth-only pass
vec3 heatRamp(float h) { return h < .33 ? mix(${v3(H.ramp[0])}, ${v3(H.ramp[1])}, h / .33) : h < .66 ? mix(${v3(H.ramp[1])}, ${v3(H.ramp[2])}, (h - .33) / .33) : mix(${v3(H.ramp[2])}, ${v3(H.ramp[3])}, clamp((h - .66) / .34, 0.0, 1.0)); }
void main() {
  float above = v_pos.z - u_clone.x; if (above < 0.0) discard; // under the floor: still climbing out of the fire, or sunk back into it
  float h = clamp((v_pos.z - u_clone.y) / u_clone.z, 0.0, 1.0);
  float n = fbm(vec2(dot(v_pos.xy, vec2(.73, .69)) * ${glf(H.flicker.scale)} + u_fire.w, v_pos.z * ${glf(H.flicker.scale * 1.3)} - u_flow * ${glf(H.flicker.rise)}));
  float streak = vnoise(vec2(dot(v_pos.xy, vec2(.69, -.73)) * 11.0 + u_fire.w * 3.0, v_pos.z * 2.6 - u_flow * 3.4)); // flames running up through her
  float burnAt = n * .9 + (1.0 - h) * .12, keep = u_fire.y > 0.0 ? smoothstep(u_fire.y - .08, u_fire.y + .06, burnAt) : 1.0;
  if (u_pass > .5) { if (keep < .2) discard; outColor = vec4(0.0); return; }
  vec3 N = normalize(v_nrm), V = normalize(u_eye - v_pos); float facing = abs(dot(N, V)), rim = 1.0 - facing;
  vec3 paint = u_tex > .5 ? texture(u_hero, vec3(v_uv, float(v_layer))).rgb : v_col; float l = dot(paint, vec3(.2126, .7152, .0722)); // her painted light and dark: hair, face, folds and straps still read
  float heat = clamp(pow(facing, ${glf(H.facing)}) * .95 - .06 + (l - .32) * ${glf(H.detail)} + (n - .5) * ${glf(H.flicker.amount)} + (streak - .5) * ${glf(H.streaks)} + u_fire.z * ${glf(H.blade)} + u_fire.x * ${glf(H.flashHeat)}, 0.0, 1.0);
  if (u_fire.z > .5) heat = min(heat, .36) + .35 * pow(rim, 4.0); // the blade: molten orange, its edges white-hot
  vec3 c = heatRamp(heat);
  float a = u_clone.w * keep * mix(${glf(H.edgeAlpha)}, ${glf(H.coreAlpha)}, heat), e = u_clone.w * keep * mix(${glf(H.edgeLight)}, 1.0, heat); // a: how much of what is behind her she hides; e: the light she adds (fire is light)
  float edge = u_fire.y > 0.0 ? 1.0 - smoothstep(0.0, .1, abs(burnAt - u_fire.y)) : 0.0; // the burning edge of the dissolve
  float line = 1.0 - smoothstep(0.0, ${glf(H.floorGlow)}, above); // where she comes up out of the floor
  vec3 glow = ${v3(H.rim)} * pow(rim, ${glf(H.rimPower)}) * ${glf(H.rimGain)} + vec3(1.0, .55, .15) * (edge * 3.0 + line * 1.2);
  float fogK = clamp((v_depth - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0), seen = 1.0 - fogK * fogK;
  vec3 col = finish(c * 1.15);
  outColor = vec4((col * e + finish(glow) * u_clone.w * keep) * seen, a * seen);
}
`;
export function createFireCloneGL(gl, compile, vertexCommon, fragmentCommon) {
  return { program: compile(gl, vertexCommon + FIRE_CLONE_VERTEX_BODY, fragmentCommon + FIRE_CLONE_FRAGMENT_BODY), asset: null, body: null, extra: null, vaoBody: null, vaoExtra: null, indices: null, static: null, ready: false, failed: false, stride: 0 };
}
export function disposeFireCloneGL(gl, s, destroyProgram = false) {
  if (!s) return;
  if (s.body) gl.deleteBuffer(s.body); if (s.extra) gl.deleteBuffer(s.extra); if (s.vaoBody) gl.deleteVertexArray(s.vaoBody); if (s.vaoExtra) gl.deleteVertexArray(s.vaoExtra);
  if (destroyProgram && s.program?.p) gl.deleteProgram(s.program.p);
  s.body = s.extra = s.vaoBody = s.vaoExtra = s.indices = s.static = null; s.asset = null; s.ready = false;
}
// Buffers for `pool.asset`, the hero's index buffer shared (hero: close-view-hero-gl.js?v=r1555-1556f4803834's state, prepared for the same asset).
function prepare(gl, s, hero, asset) {
  if (!s || s.failed || !hero?.ready || hero.asset !== asset || !hero.indices || !hero.static || !hero.texture) return false;
  if (s.ready && s.asset === asset && s.indices === hero.indices && s.static === hero.static) return true;
  try {
    disposeFireCloneGL(gl, s);
    s.body = gl.createBuffer(); s.extra = gl.createBuffer(); s.vaoBody = gl.createVertexArray(); s.vaoExtra = gl.createVertexArray(); if (!s.body || !s.extra || !s.vaoBody || !s.vaoExtra) throw new Error('fire clone buffers');
    const A = s.program.A, at = (name) => (A[name] !== undefined && A[name] >= 0 ? A[name] : -1);
    gl.bindVertexArray(s.vaoBody); gl.bindBuffer(gl.ARRAY_BUFFER, s.body); gl.bufferData(gl.ARRAY_BUFFER, H.pool * asset.vertexCount * 6 * 4, gl.DYNAMIC_DRAW);
    for (const [n, o] of [['a_pos', 0], ['a_nrm', 12]]) { const k = at(n); if (k >= 0) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, o); } }
    gl.bindBuffer(gl.ARRAY_BUFFER, hero.static); for (const [n, z, o] of [['a_uv', 2, 0], ['a_layer', 1, 8]]) { const k = at(n); if (k >= 0) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, z, gl.FLOAT, false, HERO_STATIC_FLOATS * 4, o); /* the hero's static buffer layout (close-view-hero-gl.ts), never a literal: release 1331 widened it to 7 floats */ } } // her uvs and texture layers (the hero's own static buffer)
    { const k = at('a_col'); if (k >= 0) { gl.disableVertexAttribArray(k); gl.vertexAttrib3f(k, 0, 0, 0); } }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, hero.indices);
    gl.bindVertexArray(s.vaoExtra); gl.bindBuffer(gl.ARRAY_BUFFER, s.extra); gl.bufferData(gl.ARRAY_BUFFER, H.pool * FIRE_CLONE_EXTRA_VERTICES * MODEL_FLOATS * 4, gl.DYNAMIC_DRAW);
    for (const [n, o] of [['a_pos', 0], ['a_nrm', 12], ['a_col', 24]]) { const k = at(n); if (k >= 0) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, MODEL_FLOATS * 4, o); } }
    s.asset = asset; s.indices = hero.indices; s.static = hero.static; s.stride = asset.vertexCount * 6; s.ready = true; return true;
  } catch { disposeFireCloneGL(gl, s); s.failed = true; return false; }
  finally { gl.bindVertexArray(null); }
}
// Draw the pool's clones (after the opaque scene and the cards; blending on). Returns the draw calls made.
export function drawFireClonesGL(gl, s, hero, pool, cam, light) {
  if (!pool?.n || !prepare(gl, s, hero, pool.asset)) return 0;
  const p = s.program, u = p.U, asset = pool.asset; let calls = 0;
  gl.bindBuffer(gl.ARRAY_BUFFER, s.body);
  for (let k = 0; k < pool.n; k++) { const q = pool.list[k]; if (q.posedFrame === pool.frame) gl.bufferSubData(gl.ARRAY_BUFFER, q.i * s.stride * 4, q.frame.positionsNormals, 0, s.stride); }
  gl.bindBuffer(gl.ARRAY_BUFFER, s.extra);
  for (let k = 0; k < pool.n; k++) { const q = pool.list[k], at = q.i * FIRE_CLONE_EXTRA_VERTICES * MODEL_FLOATS; if (q.posedFrame === pool.frame && q.extras > 0) gl.bufferSubData(gl.ARRAY_BUFFER, at * 4, pool.extras, at, q.extras * MODEL_FLOATS); }
  gl.useProgram(p.p); cam(p); light(p); gl.uniform1f(u.u_flow, pool.flow); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, hero.texture); gl.uniform1i(u.u_hero, 3);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
  const kA = p.A.a_pos, kN = p.A.a_nrm;
  for (let k = 0; k < pool.n; k++) {
    const q = pool.list[k]; if (!(q.alpha > 0)) continue;
    gl.uniform3f(u.u_offset, q.ox, q.oy, q.oz); gl.uniform4f(u.u_clone, q.floor, q.base, H.height, q.alpha); gl.uniform4f(u.u_fire, q.flash, q.burn, 0, q.seed);
    const body = q.i * s.stride * 4, extra = q.i * FIRE_CLONE_EXTRA_VERTICES;
    for (let pass = 1; pass >= 0; pass--) {
      gl.uniform1f(u.u_pass, pass); gl.colorMask(!pass, !pass, !pass, !pass); gl.depthMask(pass === 1);
      gl.bindVertexArray(s.vaoBody); gl.bindBuffer(gl.ARRAY_BUFFER, s.body);
      if (kA >= 0) gl.vertexAttribPointer(kA, 3, gl.FLOAT, false, 24, body); if (kN >= 0) gl.vertexAttribPointer(kN, 3, gl.FLOAT, false, 24, body + 12);
      gl.uniform1f(u.u_tex, 1); gl.uniform4f(u.u_fire, q.flash, q.burn, 0, q.seed); gl.drawElements(gl.TRIANGLES, q.frame.indexCount, gl.UNSIGNED_SHORT, 0); calls++;
      if (q.extras > 0) { gl.bindVertexArray(s.vaoExtra); gl.uniform1f(u.u_tex, 0);
        if (q.blade > 0) { gl.uniform4f(u.u_fire, q.flash, q.burn, 1, q.seed); gl.drawArrays(gl.TRIANGLES, extra, q.blade); calls++; } // the blade, hotter
        if (q.extras > q.blade) { gl.uniform4f(u.u_fire, q.flash, q.burn, 0, q.seed); gl.drawArrays(gl.TRIANGLES, extra + q.blade, q.extras - q.blade); calls++; } } // her kit
    }
  }
  gl.colorMask(true, true, true, true); gl.depthMask(false); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
  return calls;
}
