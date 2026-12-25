// The Ancient Ankylosaurus's Standard View art (Tim, 2026-12-02): its body, its ground (the winding wave, rocks, lobbed and falling stones,
// bursts, lava, the boulder and its shards), its stone statue, the Echo's tell over a confused foe and the gaze's ring. Drawing only:
// nothing here changes combat state. It reads the pose contract ankylo.ts sets (e.ankyloPose, ankyloAir, ankyloSpin, ankyloRide,
// ankyloFx) and the move's own path data while it winds up (e.pack.data: the wave's path is drawn on the ground before it runs); never
// attack timing.
//
// The look: a low, broad, four-legged dinosaur, earth-brown over a sand belly; its back a shell of bony plates in rows of knobs, pale
// spikes along its flanks and at the back corners of its head, a great knobbled club at the end of its tail; small dark eyes under long
// white eyebrows that droop down past them like an old man's. Its statue: the same beast's skeleton turned to grey stone, lichened.
// No gradients, no per-frame arrays (module scratch buffers; one memo object per beast).
import { ANKYLO, ankyloWavePoint } from "./ankylo.js?v=r1440-2db4c4930161";
import { ANKYLO_ECHO } from "./echoes.js?v=r1440-2db4c4930161";

const TAU = Math.PI * 2;
// The one warning colour (monster-pack.ts DANGER; not imported, so this art loads before the pack does: close-view-beasts.ts reaches this
// module while monster-pack.ts is still loading). tests/ancient-ankylosaurus.test.ts keeps the two the same.
export const ANKYLO_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
const DANGER = ANKYLO_DANGER;
export const ANKYLO_ART = Object.freeze({
  // colours (spec)
  hide: "#8a7a5c", hideLight: "#a8977a", hideDark: "#5c4f3c", belly: "#c9b98e", bellyLight: "#ddd0aa", outline: "#2e271d",
  plate: "#6e5f47", plateLight: "#9b8a6a", knob: "#d8caa4", knobDark: "#a8976f", spike: "#ece3c8", spikeDark: "#b3a684",
  club: "#9a8763", clubLight: "#c4b28a", brow: "#f6f3ec", browShade: "#cfc8b9", eye: "#1d1208", eyeShine: "#fff6d8", mouth: "#3a2f22", claw: "#e0d6bb",
  stone: "#9c978d", stoneLight: "#c2bdb2", stoneDark: "#6c685f", stoneDeep: "#4f4c46", lichen: "#8d9a62",
  rock: "#8a7f6e", rockLight: "#b3a891", rockDark: "#5a5246", lava: "#ff6a1a", lavaHot: "#ffc24a", lavaCrust: "#5a2a14", ember: "#ff9a3a",
  eyesStone: "#e9e5da", eyesPupil: "#2a2418",
  // its bone form (the Bonewild, dino-wilds.ts): old ivory bone, dark between the bones, an ember in each socket
  bone: "#e6dcc4", boneLight: "#f6efdc", boneDark: "#a99b7c", boneDeep: "#3a3226", boneGlow: "#ff8a3a",
  // shape, in body units (u: a tile times the actor's scale)
  hip: .27, shellY: .42, shellW: .66, shellH: .34, legH: .27, headScale: 1.42, stride: .18, settle: 6, ease: 10, rows: 4, knobs: 7,
});
// How each contract pose shapes the body: pitch (+ nose up), head (+ raises the head), crouch, tail (+ raised), curl (the tail swung up over
// the back, as a sling), rear (front legs lifted), tuck (legs folded in the air), daze (a dizzy sway), mouth (open).
export const ANKYLO_POSES = Object.freeze({
  idle: {}, walk: {},
  clubWind: { tail: .7, crouch: .1, head: -.1 },
  club: { tail: -.3, pitch: .04, crouch: .15 },
  slamRaise: { tail: 1, curl: .35, crouch: .25, head: -.25 },
  slam: { tail: -.7, crouch: .4, pitch: -.06 },
  slingWind: { tail: .7, curl: 1, crouch: .15 },
  sling: { tail: .15, curl: -.25, pitch: .04 },
  skyCall: { head: .8, rear: .3, mouth: .4 },
  skyRoar: { head: 1, rear: .5, mouth: 1 },
  boulderCharge: { crouch: .5, head: -.45, tail: .35, mouth: .3 },
  boulderPush: { head: -.65, pitch: -.12, crouch: .2 },
  ride: { crouch: .25, tail: .35, head: .1 },
  batSet: { crouch: .3, tail: .75, curl: .2 },
  bat: { tail: -.15, curl: -.6, pitch: .05 },
  crouch: { crouch: 1, head: -.2, tail: .2 },
  leap: { tuck: 1, tail: .45, head: .1 },
  leapSlam: { tuck: .6, tail: 1, curl: .4 },
  spinUp: { crouch: .35, tail: .5 },
  spin: { tail: .3, crouch: .1 },
  dizzy: { head: -.3, daze: 1, crouch: .1 },
  dead: { crouch: 1, head: -.6, tuck: .3 },
});
// The eyebrows in head space (fx along the skull to the beak at .275, fy up; the eye, never drawn, sits at about .13, .04). `base`: the
// arched brow on the brow ridge, thick at its inner (front) end and tapering back; `fall`: the long hair drooping from under it over the eye;
// `wisps`: fine tapered tips from the fall's lower edge [from x, y, control x, y, to x, y, half width]; `lines`: soft hair lines down the
// fall; `shade`: the shadow it casts on the face [x, y, rx, ry]; `far`: where the far brow's base peeks out behind; `light`: its crown's
// highlight; `baseTop` how many of the base's points (from its back end) its outline runs over. Points that sway carry a weight as a third value.
export const ANKYLO_BROW = Object.freeze({
  base: Object.freeze([[.028, .118, 0], [.06, .138, 0], [.085, .15, 0], [.105, .152, 0], [.13, .164, 0], [.158, .16, 0], [.185, .162, 0], [.212, .146, 0], [.23, .122, 0], [.216, .098, 0], [.17, .108, 0], [.115, .115, 0], [.07, .124, 0], [.04, .12, 0]].map(Object.freeze)),
  baseTop: 10,
  fall: Object.freeze([[.1, .122, 0], [.214, .11, 0], [.23, .06, .3], [.224, .005, .7], [.212, -.032, 1], [.186, -.042, 1], [.162, -.028, 1], [.148, .02, .7], [.128, .072, .3], [.106, .102, 0]].map(Object.freeze)),
  wisps: Object.freeze([[.166, -.022, .163, -.062, .17, -.098, .006], [.182, -.03, .184, -.072, .193, -.108, .007], [.198, -.03, .203, -.068, .214, -.098, .007],
    [.212, -.022, .218, -.05, .226, -.072, .006], [.222, -.008, .23, -.032, .238, -.05, .005]].map(Object.freeze)),
  lines: Object.freeze([[.14, .108, .15, .05, .17, -.02], [.17, .104, .178, .04, .19, -.03], [.198, .1, .206, .04, .21, -.024]].map(Object.freeze)),
  shade: Object.freeze([.12, .06, .036, .055]),
  far: Object.freeze([-.03, .022]),
  light: Object.freeze([.08, .158, .15, .182, .212, .148]),
});
// The statue's colours: every part of the body in grey stone (its brows a paler stone; its eye a closed line).
const STONE_C = (() => { const A = ANKYLO_ART; return Object.freeze({ ...A, hide: A.stone, hideLight: A.stoneLight, hideDark: A.stoneDark, belly: A.stoneLight, plate: A.stoneDark, plateLight: A.stone, knob: A.stoneLight, knobDark: A.stoneDark, spike: A.stoneLight, spikeDark: A.stoneDark, club: A.stoneDark, clubLight: A.stone, brow: A.stoneLight, browShade: A.stone, eye: A.stoneDeep, mouth: A.stoneDeep, claw: A.stone }); })();
// The bone form's colours (the Bonewild: dino-wilds.ts `dinoBones`): the same body in old ivory bone, its shell a cage of bony plates.
const BONE_C = (() => { const A = ANKYLO_ART; return Object.freeze({ ...A, hide: A.bone, hideLight: A.boneLight, hideDark: A.boneDark, belly: A.boneLight, plate: A.boneDark, plateLight: A.bone, knob: A.boneLight, knobDark: A.boneDark, spike: A.boneLight, spikeDark: A.boneDark, club: A.boneDark, clubLight: A.bone, brow: A.boneLight, browShade: A.bone, eye: A.boneDeep, mouth: A.boneDeep, claw: A.bone, outline: A.boneDeep }); })();
const BONE_RIBS = Object.freeze({ deep: ANKYLO_ART.boneDeep, light: ANKYLO_ART.boneLight });
const STONE_RIBS = Object.freeze({ deep: ANKYLO_ART.stoneDeep, light: ANKYLO_ART.stoneLight });
const KEYS = ["pitch", "head", "crouch", "tail", "curl", "rear", "tuck", "daze", "mouth"];
const MEMO = new WeakMap();
function memo(e) { let m = MEMO.get(e); if (!m) { m = { at: NaN, x: NaN, y: NaN, phase: 0, moving: 0, pitch: 0, head: 0, crouch: 0, tail: 0, curl: 0, rear: 0, tuck: 0, daze: 0, mouth: 0, pose: "", since: 0 }; MEMO.set(e, m); } return m; }
export const ankyloPoseName = (e) => e?.dead ? "dead" : e?.ankyloPose && ANKYLO_POSES[e.ankyloPose] ? e.ankyloPose : null;

// ---------------------------------------------------------------- the body
// (k, b): the foot point in pixels; u: pixels per body unit; flip: +1 facing right. `stone`: the statue's colours (a body at rest).
const PB = new Float64Array(160); let pbN = 0;
const pb = (x, y) => { PB[pbN * 2] = x; PB[pbN * 2 + 1] = y; pbN++; };
function traceSmooth(ctx) { const n = pbN; if (n < 3) return; const mx = (i) => (PB[(i % n) * 2] + PB[((i + 1) % n) * 2]) / 2, my = (i) => (PB[(i % n) * 2 + 1] + PB[((i + 1) % n) * 2 + 1]) / 2;
  ctx.beginPath(); ctx.moveTo(mx(0), my(0)); for (let i = 1; i <= n; i++) ctx.quadraticCurveTo(PB[(i % n) * 2], PB[(i % n) * 2 + 1], mx(i), my(i)); ctx.closePath(); }
// The tail's centre line for this frame: [x, y, half thickness] from the hips to the club, as a reused buffer.
const TAIL = new Float64Array(7 * 3);
function tailLine(V, t, moving) {
  const lift = V.tail, curl = V.curl, sw = t ? Math.sin(t * 1.4) * .02 : 0;
  for (let i = 0; i < 7; i++) { const k = i / 6, x0 = -.5 - k * .82, y0 = .36 - k * .1;
    // raised: the tail lifts from the hips; curled: it arcs up and forward over the back (a sling)
    const up = lift * (.06 + .42 * k * k), cx = curl > 0 ? curl * k * k * .55 : curl * k * k * .2, cy = curl > 0 ? curl * k * k * .48 : 0;
    TAIL[i * 3] = x0 + cx; TAIL[i * 3 + 1] = y0 + up + cy + sw * k * (1 + moving); TAIL[i * 3 + 2] = .15 * (1 - k * .74); }
  return TAIL;
}
export function drawAnkyloBody(ctx, e, k, b, u, flip, now = 0, { stone = false, bones = false, reduce = false, alpha = 1 } = {}) {
  const A = ANKYLO_ART, t = reduce ? 0 : now / 1000, M = memo(e), x = Number(e.x) || 0, y = Number(e.y) || 0;
  const dt = Number.isFinite(M.at) ? Math.min(.1, Math.max(0, (now - M.at) / 1000)) : 0, moved = Number.isFinite(M.x) ? Math.sqrt((x - M.x) ** 2 + (y - M.y) ** 2) : 0;
  M.at = now; M.x = x; M.y = y;
  if (dt > 0 && moved < 2) { M.phase = (M.phase + TAU * moved / (2 * A.stride * Math.max(.6, Number(e.scale) || 1))) % TAU; M.moving += ((moved / dt > .05 ? 1 : 0) - M.moving) * Math.min(1, dt * A.settle); }
  if (reduce || stone) M.moving = 0;
  const name = stone ? "idle" : ankyloPoseName(e) || (M.moving > .3 ? "walk" : "idle"); if (name !== M.pose) { M.pose = name; M.since = now; }
  const P = ANKYLO_POSES[name], fast = /club|slam|sling|bat|leap/.test(name) ? 2 : 1;
  for (let i = 0; i < KEYS.length; i++) { const key = KEYS[i], want = stone ? 0 : (P[key] || 0); M[key] = !(dt > 0) || reduce ? want : M[key] + (want - M[key]) * Math.min(1, dt * A.ease * fast); }
  const air = stone ? 0 : Math.max(0, Number(e.ankyloAir) || 0) * (u / Math.max(.6, Number(e.scale) || 1)), spin = stone ? 0 : Number(e.ankyloSpin) || 0;
  const ph = M.phase, mv = name === "walk" ? M.moving : 0, daze = M.daze && !reduce ? Math.sin(t * 7) * .05 * M.daze : 0, breathe = reduce || stone ? 0 : Math.sin(t * 1.6) * .006;
  ctx.save(); ctx.translate(k, b); if (alpha < 1) ctx.globalAlpha *= alpha;
  // shadow on the ground under the lift
  ctx.fillStyle = "rgba(0,0,0,.32)"; ctx.beginPath(); ctx.ellipse(0, 0, u * .82, u * .15, 0, 0, TAU); ctx.fill();
  ctx.translate(0, -air);
  // the whirlwind: the body turns about its upright axis (seen from the side, it narrows and flips as it goes round)
  const turn = Math.cos(spin), sx = flip * (Math.abs(turn) < .18 ? (turn < 0 ? -.18 : .18) : turn);
  ctx.scale(sx * u, u);
  const C = stone ? STONE_C : bones ? BONE_C : A;
  const crouch = M.crouch * .1 + (mv ? Math.abs(Math.sin(ph)) * .012 : 0), pitch = M.pitch + daze, cp = Math.cos(pitch), sp = Math.sin(pitch), rear = M.rear * .12;
  // body frame: x forward, y up (screen y negated); the hips at x -.3, shoulders at x .36
  const R = (fx, fy) => [fx * cp - fy * sp, -(fx * sp + fy * cp + rear * Math.max(0, fx) - crouch)];
  // far legs first (darker), then the tail, the shell, the near legs, the head
  legs(ctx, C, R, M, ph, mv, -1, stone);
  const T = tailLine(M, stone ? 0 : t, mv);
  tail(ctx, C, R, T, stone);
  shell(ctx, C, R, breathe, stone, t);
  legs(ctx, C, R, M, ph, mv, 1, stone);
  head(ctx, C, R, M, t, stone);
  if (stone) { ribs(ctx, A, R, STONE_RIBS); lichen(ctx, A, R); }
  if (bones) { ribs(ctx, A, R, BONE_RIBS); sockets(ctx, A, R, M, t); } // the bone form: the ribs bare under the shell's cage, an ember in its socket
  ctx.restore();
  return true;
}
// Four short pillar legs: the far pair (side -1) drawn darker behind the body; feet with blunt claws. Folded under in the air (tuck).
function legs(ctx, C, R, M, ph, mv, side, stone) {
  const A = ANKYLO_ART, far = side < 0;
  for (const [hx, off] of [[-.32, 0], [.34, Math.PI]]) {
    const swing = mv ? Math.sin(ph + off + (far ? Math.PI : 0)) * .09 : 0, lift = mv ? Math.max(0, Math.cos(ph + off + (far ? Math.PI : 0))) * .05 : 0, tuck = M.tuck * .16, front = hx > 0;
    const top = R(hx, A.hip + .02), footY = (front ? M.rear * .12 : 0) + lift + tuck, foot = [top[0] + swing + (front ? .02 : -.02), -footY];
    ctx.fillStyle = far ? C.hideDark : C.hide; ctx.strokeStyle = A.outline; ctx.lineWidth = .016;
    const w0 = front ? .1 : .12, w1 = front ? .09 : .1;
    ctx.beginPath(); ctx.moveTo(top[0] - w0, top[1]); ctx.quadraticCurveTo(top[0] - w0 * 1.15, (top[1] + foot[1]) / 2, foot[0] - w1, foot[1] - .02); ctx.lineTo(foot[0] + w1 + .03, foot[1] - .02);
    ctx.quadraticCurveTo(top[0] + w0 * 1.1, (top[1] + foot[1]) / 2, top[0] + w0, top[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = far ? C.hideDark : C.hide; ctx.strokeStyle = A.outline; ctx.lineWidth = .014; ctx.beginPath(); ctx.ellipse(foot[0] + .015, foot[1] - .03, w1 * 1.35, .035, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke(); // a broad round foot
    ctx.strokeStyle = C.hideDark; ctx.lineWidth = .008; for (const u of [.09, .17]) { ctx.beginPath(); ctx.moveTo(top[0] - w0 * .8, -footY - u - .02); ctx.quadraticCurveTo(top[0], -footY - u + .01, top[0] + w0 * .8, -footY - u - .02); ctx.stroke(); } // wrinkles
    if (!stone) { ctx.fillStyle = C.claw; for (let c = 0; c < 3; c++) { ctx.beginPath(); ctx.ellipse(foot[0] - w1 + .04 + c * (w1 * .95), foot[1] - .012, .024, .015, 0, 0, TAU); ctx.fill(); } }
  }
}
// The tail: one tapering shape from the hips to the club, banded with plates; the club a heavy knobbled double lump.
function tail(ctx, C, R, T, stone) {
  const A = ANKYLO_ART;
  pbN = 0;
  for (let i = 0; i < 7; i++) { const p = R(T[i * 3], T[i * 3 + 1] + T[i * 3 + 2]); pb(p[0], p[1]); }
  for (let i = 6; i >= 0; i--) { const p = R(T[i * 3], T[i * 3 + 1] - T[i * 3 + 2] * .85); pb(p[0], p[1]); }
  traceSmooth(ctx); ctx.fillStyle = C.hide; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = .016; ctx.stroke();
  // plate bands down the tail
  ctx.fillStyle = C.plateLight; for (let i = 1; i < 6; i++) { const p = R(T[i * 3], T[i * 3 + 1] + T[i * 3 + 2] * .78); ctx.beginPath(); ctx.ellipse(p[0], p[1], .045 * (1 - i * .1), .022, 0, 0, TAU); ctx.fill(); }
  // tail spikes, pointing back along its sides
  ctx.fillStyle = C.spike; ctx.strokeStyle = C.spikeDark; ctx.lineWidth = .008;
  for (let i = 1; i < 5; i++) { const a = R(T[i * 3], T[i * 3 + 1]), b = R(T[i * 3] - .07, T[i * 3 + 1] - T[i * 3 + 2] * 1.25); ctx.beginPath(); ctx.moveTo(a[0] + .03, a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(a[0] - .03, a[1] + .01); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // the club
  const c = R(T[18], T[19]); ctx.fillStyle = C.club; ctx.strokeStyle = A.outline; ctx.lineWidth = .016;
  ctx.beginPath(); ctx.ellipse(c[0] - .05, c[1], .18, .13, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(c[0] + .08, c[1] + .005, .11, .095, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = A.outline; ctx.lineWidth = .01; ctx.beginPath(); ctx.moveTo(c[0] - .02, c[1] - .12); ctx.quadraticCurveTo(c[0] + .01, c[1], c[0] - .02, c[1] + .12); ctx.stroke(); // the cleft between its two great lobes
  if (!stone) { ctx.fillStyle = C.clubLight; ctx.beginPath(); ctx.ellipse(c[0] - .06, c[1] - .05, .08, .035, -.2, 0, TAU); ctx.fill(); }
  ctx.fillStyle = C.knob; ctx.strokeStyle = C.knobDark; ctx.lineWidth = .006; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .4, rr = i % 2 ? .62 : .9; ctx.beginPath(); ctx.arc(c[0] - .05 + Math.cos(a) * .15 * rr, c[1] + Math.sin(a) * .1 * rr, .024, 0, TAU); ctx.fill(); ctx.stroke(); } // a mosaic of bony knobs
}
// The shell: a low dome over the body, its outline the hide's; rows of knobbed plates across it; pale spikes along the lower flank.
function shell(ctx, C, R, breathe, stone, t) {
  const A = ANKYLO_ART, W = A.shellW, H = A.shellH + breathe, cy = A.shellY - A.shellH * .35;
  pbN = 0;
  for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16, x = -Math.cos(a) * W, yTop = cy + Math.sin(a) * H * (1 - .25 * Math.max(0, x / W)); const p = R(x, yTop); pb(p[0], p[1]); }
  // the belly, slung low between the legs
  for (let i = 0; i <= 8; i++) { const s = i / 8, x = W * (1 - 2 * s) * .98, yB = cy - .07 - Math.sin(Math.PI * s) * .07; const p = R(x, yB); pb(p[0], p[1]); }
  traceSmooth(ctx); ctx.fillStyle = C.hide; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = .018; ctx.stroke();
  // the sand belly blended up under the shell
  ctx.save(); traceSmooth(ctx); ctx.clip();
  ctx.fillStyle = C.belly; ctx.globalAlpha *= .85; ctx.beginPath(); { const p = R(0, cy - .07); ctx.ellipse(p[0], p[1], W * 1.02, .085, 0, 0, TAU); } ctx.fill(); ctx.globalAlpha /= .85;
  // the plates: rows of oval scutes with a knob each, lighter toward the top
  for (let r = 0; r < A.rows; r++) { const h = (r + .5) / A.rows, n = A.knobs - r;
    for (let i = 0; i < n; i++) { const s = (i + .5) / n, a = Math.PI * (.08 + .84 * s), x = -Math.cos(a) * W * (1 - h * .55), yTop = cy + Math.sin(a) * H * (1 - .25 * Math.max(0, x / W)) * (.35 + .62 * h);
      const p = R(x, yTop), w0 = .066 * (1 - h * .3); ctx.fillStyle = r % 2 ? C.plate : C.plateLight; ctx.strokeStyle = C.hideDark; ctx.lineWidth = .008;
      ctx.beginPath(); ctx.ellipse(p[0], p[1], w0, .042, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.knob; ctx.beginPath(); ctx.moveTo(p[0] - w0 * .55, p[1] + .004); ctx.lineTo(p[0], p[1] - .03 - (1 - h) * .012); ctx.lineTo(p[0] + w0 * .55, p[1] + .004); ctx.closePath(); ctx.fill(); } } // a keel on each plate
  // mottling: old, weathered hide between the plates
  ctx.fillStyle = C.hideDark; ctx.globalAlpha *= .22; for (let i = 0; i < 9; i++) { const p = R(-.55 + i * .13, cy + .06 + ((i * 7) % 4) * .05); ctx.beginPath(); ctx.ellipse(p[0], p[1], .05, .025, i, 0, TAU); ctx.fill(); } ctx.globalAlpha /= .22;
  // age: the light along the top of the shell, the flank darker below, old pale scars across the plates
  ctx.fillStyle = "#fff6dc"; ctx.globalAlpha *= .12; { const p = R(-.05, cy + H * .85); ctx.beginPath(); ctx.ellipse(p[0], p[1], W * .75, H * .22, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha /= .12;
  ctx.fillStyle = "#000"; ctx.globalAlpha *= .16; { const p = R(0, cy + .02); ctx.beginPath(); ctx.ellipse(p[0], p[1], W * 1.05, .07, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha /= .16;
  ctx.strokeStyle = C.knob; ctx.globalAlpha *= .5; ctx.lineWidth = .009; for (const [x0, y0, x1, y1] of [[-.35, .55, -.18, .5], [.12, .6, .26, .52], [-.05, .45, .04, .4]]) { const a = R(x0, y0 - .1), b = R(x1, y1 - .1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } ctx.globalAlpha /= .5;
  ctx.restore();
  traceSmooth(ctx); ctx.strokeStyle = A.outline; ctx.lineWidth = .018; ctx.stroke();
  // the flank spikes along the shell's lower rim, pointing out and down
  ctx.fillStyle = C.spike; ctx.strokeStyle = C.spikeDark; ctx.lineWidth = .008;
  for (let i = 0; i < 6; i++) { const s = (i + .5) / 6, x = W * (1.02 - 2.04 * s), base = R(x, cy - .02), tip = R(x - .03, cy - .13 - (i === 0 || i === 5 ? .03 : 0)); ctx.beginPath(); ctx.moveTo(base[0] - .035, base[1]); ctx.lineTo(tip[0], tip[1]); ctx.lineTo(base[0] + .035, base[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  void t; void stone;
}
// The head: small, broad and low at the front, horned at the back corners; the eye under long white eyebrows that droop past it.
function head(ctx, C, R, M, t, stone) {
  const A = ANKYLO_ART, hu = M.head, base = R(A.shellW - .07, A.shellY - .15), a = -.12 + hu * .5, ca = Math.cos(a) * A.headScale, sa = Math.sin(a) * A.headScale;
  const H = (fx, fy) => [base[0] + (fx * ca - fy * sa), base[1] - (fx * sa + fy * ca)];
  // the neck under its two bony collars (half-rings of plate), then the skull: broad and low, a triangle in profile, a blunt dark beak
  ctx.fillStyle = C.hide; ctx.strokeStyle = A.outline; ctx.lineWidth = .016;
  pbN = 0; for (const [fx, fy] of [[-.1, .115], [.04, .145], [.14, .14], [.22, .1], [.275, .035], [.265, -.055], [.18, -.095], [.05, -.095], [-.08, -.08]]) { const p = H(fx, fy); pb(p[0], p[1]); }
  traceSmooth(ctx); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.hideDark; ctx.globalAlpha *= .45; pbN = 0; for (const [fx, fy] of [[-.08, -.02], [.1, -.035], [.25, -.035], [.265, -.055], [.18, -.095], [.05, -.095], [-.08, -.08]]) { const p = H(fx, fy); pb(p[0], p[1]); } traceSmooth(ctx); ctx.fill(); ctx.globalAlpha /= .45; // the jaw in shadow
  ctx.fillStyle = C.mouth; pbN = 0; for (const [fx, fy] of [[.22, .06], [.275, .035], [.265, -.055], [.22, -.07], [.215, -.01]]) { const p = H(fx, fy); pb(p[0], p[1]); } traceSmooth(ctx); ctx.fill(); // the beak
  const m = M.mouth; ctx.strokeStyle = C.mouth; ctx.lineWidth = .014; ctx.beginPath(); ctx.moveTo(...H(.255, -.04)); ctx.quadraticCurveTo(...H(.16, -.055 - m * .05), ...H(.07, -.05)); ctx.stroke();
  if (m > .2 && !stone) { ctx.fillStyle = C.mouth; ctx.beginPath(); ctx.moveTo(...H(.255, -.04)); ctx.lineTo(...H(.09, -.045)); ctx.lineTo(...H(.16, -.045 - m * .07)); ctx.closePath(); ctx.fill(); }
  // the collars over the neck
  for (const fx of [-.11, -.05]) { const p = H(fx, .02); ctx.fillStyle = C.plateLight; ctx.strokeStyle = A.outline; ctx.lineWidth = .01; ctx.beginPath(); ctx.ellipse(p[0], p[1] - .02, .03, .085, a, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = C.knob; ctx.beginPath(); ctx.arc(p[0], p[1] - .085, .016, 0, TAU); ctx.fill(); }
  // the skull's armour: a mosaic of small plates, and the horns at its back corners (one above, one below the cheek)
  ctx.fillStyle = C.plateLight; for (const [fx, fy, r] of [[.02, .095, .028], [.09, .112, .026], [.165, .1, .022], [.225, .07, .018], [.04, .05, .02], [.1, -.035, .018], [.17, -.045, .016]]) { const p = H(fx, fy); ctx.beginPath(); ctx.ellipse(p[0], p[1], r * 1.2, r * .8, a, 0, TAU); ctx.fill(); }
  ctx.fillStyle = C.spike; ctx.strokeStyle = C.spikeDark; ctx.lineWidth = .008;
  for (const [bx, by, tx, ty] of [[-.02, .11, -.13, .17], [-.02, -.05, -.12, -.12]]) { ctx.beginPath(); ctx.moveTo(...H(bx, by + .028)); ctx.lineTo(...H(tx, ty)); ctx.lineTo(...H(bx + .035, by - .022)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // the eyebrows (Tim, 2026-12-02: long eyebrows that fall down; like Snuffleupagus's they hang over its eyes and cover them): one bushy
  // brow over each eye, thick where it rises from the brow ridge, arching up and forward, then drooping down over the eye; a soft
  // feathered lower edge with a few wispy tips (the eye is never drawn: the brow hides it). The far brow shows only as a hint behind
  // the near one. They sway a little and lift a hair as it roars; in stone they are still.
  const sway = stone ? 0 : Math.sin(t * 1.3) * .008 + M.mouth * .015, BR = ANKYLO_BROW;
  const shape = (P, dx, dy) => { pbN = 0; for (let q = 0; q < P.length; q++) { const p = H(P[q][0] + dx, P[q][1] + dy + sway * P[q][2]); pb(p[0], p[1]); } traceSmooth(ctx); };
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // the shadow the hanging brow casts on the face behind it
  { const [x, y, rx, ry] = BR.shade, p = H(x, y); ctx.fillStyle = "#000"; ctx.globalAlpha *= .28; ctx.beginPath(); ctx.ellipse(p[0], p[1], rx * A.headScale, ry * A.headScale, a, 0, TAU); ctx.fill(); ctx.globalAlpha /= .28; }
  // the far brow: only its arched base, shaded, peeking out behind the near one
  shape(BR.base, BR.far[0], BR.far[1]); ctx.fillStyle = C.browShade; ctx.fill(); ctx.strokeStyle = A.outline; ctx.globalAlpha *= .6; ctx.lineWidth = .007; ctx.stroke(); ctx.globalAlpha /= .6;
  // the long fall over the eye (a light edge, no heavy outline), its fine wisps, and soft hair lines down it
  shape(BR.fall, 0, 0); ctx.fillStyle = C.brow; ctx.fill(); ctx.strokeStyle = C.browShade; ctx.lineWidth = .008; ctx.stroke();
  for (let q = 0; q < BR.wisps.length; q++) { const [x0, y0, cx, cy, x1, y1, w] = BR.wisps[q], a0 = H(x0 - w, y0 + sway), a1 = H(x0 + w, y0 + sway), c0 = H(cx, cy + sway * 1.2), tp = H(x1, y1 + sway * 1.4);
    ctx.fillStyle = q % 2 ? C.browShade : C.brow; ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.quadraticCurveTo(c0[0], c0[1], tp[0], tp[1]); ctx.quadraticCurveTo(c0[0], c0[1], a1[0], a1[1]); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = C.browShade; ctx.lineWidth = .006;
  for (let q = 0; q < BR.lines.length; q++) { const L = BR.lines[q], p0 = H(L[0], L[1]), p1 = H(L[2], L[3] + sway * .5), p2 = H(L[4], L[5] + sway); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); ctx.stroke(); }
  // the brow itself, on the brow ridge: arched, thick at its inner end, tapering back; outlined, with the light along its crown
  // (outlined only along its top and front: underneath, it runs on into the hair falling from it)
  shape(BR.base, 0, 0); ctx.fillStyle = C.brow; ctx.fill();
  pbN = 0; for (let q = 0; q < BR.baseTop; q++) { const p = H(BR.base[q][0], BR.base[q][1]); pb(p[0], p[1]); }
  ctx.beginPath(); ctx.moveTo(PB[0], PB[1]); for (let q = 1; q < pbN - 1; q++) ctx.quadraticCurveTo(PB[q * 2], PB[q * 2 + 1], (PB[q * 2] + PB[q * 2 + 2]) / 2, (PB[q * 2 + 1] + PB[q * 2 + 3]) / 2); ctx.lineTo(PB[(pbN - 1) * 2], PB[(pbN - 1) * 2 + 1]);
  ctx.strokeStyle = A.outline; ctx.lineWidth = .01; ctx.stroke();
  { const L = BR.light, p0 = H(L[0], L[1]), p1 = H(L[2], L[3]), p2 = H(L[4], L[5]); ctx.strokeStyle = "#ffffff"; ctx.globalAlpha *= .6; ctx.lineWidth = .008; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); ctx.stroke(); ctx.globalAlpha /= .6; }
  ctx.lineCap = "butt"; ctx.lineJoin = "miter";
}
// The statue's bones: the hide has crumbled from the flank in places, and the ribs show through, curving down under the shell; cracks.
function ribs(ctx, A, R, P = STONE_RIBS) {
  const cy = A.shellY - A.shellH * .35;
  ctx.strokeStyle = P.deep; ctx.lineWidth = .05; ctx.globalAlpha *= .55; ctx.beginPath(); { const p = R(-.45, cy + .1); ctx.moveTo(p[0], p[1]); const q = R(.42, cy + .08); ctx.lineTo(q[0], q[1]); } ctx.stroke(); ctx.globalAlpha /= .55;
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) { const x = -.4 + i * .15, a = R(x, cy + .2), m = R(x + .05, cy + .06), b = R(x + .02, cy - .04);
    ctx.strokeStyle = P.deep; ctx.lineWidth = .042; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = P.light; ctx.lineWidth = .026; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]); ctx.stroke(); }
  ctx.strokeStyle = P.deep; ctx.lineWidth = .01; for (const [x0, y0, x1, y1] of [[-.2, .5, -.12, .38], [.25, .55, .3, .44], [-.55, .4, -.6, .3]]) { const a = R(x0, y0), b = R(x1, y1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  ctx.lineCap = "butt";
}
// The bone form's eye: a dark socket under the brow ridge with an ember in it (a soft pulse; still under Reduced Motion: t is 0).
function sockets(ctx, A, R, M, t) {
  const hu = M.head, base = R(A.shellW - .07, A.shellY - .15), a = -.12 + hu * .5, ca = Math.cos(a) * A.headScale, sa = Math.sin(a) * A.headScale, p = [base[0] + (.12 * ca - .03 * sa), base[1] - (.12 * sa + .03 * ca)];
  ctx.fillStyle = A.boneDeep; ctx.beginPath(); ctx.ellipse(p[0], p[1], .03, .022, a, 0, TAU); ctx.fill();
  const k = .75 + .25 * Math.sin(t * 3); ctx.fillStyle = A.boneGlow; ctx.globalAlpha *= k; ctx.beginPath(); ctx.arc(p[0] + .004, p[1], .012, 0, TAU); ctx.fill(); ctx.globalAlpha /= k;
}
function lichen(ctx, A, R) { ctx.fillStyle = A.lichen; ctx.globalAlpha *= .6; for (const [x, y, r] of [[-.3, .62, .07], [.15, .7, .05], [.42, .45, .045], [-.62, .4, .04]]) { const p = R(x, y); ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * .6, .3, 0, TAU); ctx.fill(); } ctx.globalAlpha /= .6; }

// The beast in the world: its body at its place (k: centre x, b: feet y in pixels), facing its heading. A poise break sags it (as the
// shared pack art does), a hit flashes it, and its flight home fades it.
export function drawAnkylo(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  const scale = Math.max(.6, Number(e.scale) || 1), u = s * scale, k = (e.x + ox + .5) * s, b = (e.y + oy + .82) * s, flip = e.facingX < 0 ? -1 : 1, reduce = !!(presentation?.reduceMotion || presentation?.safeMode || e.reduceMotion);
  const stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0));
  ctx.save();
  if (stun > 0 && !reduce) { const sway = Math.sin(now / 1000 * 7) * .07 * stun; ctx.translate(k, b); ctx.rotate(sway); ctx.translate(-k, -b); }
  const fade = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1;
  drawAnkyloBody(ctx, e, k, b + (1 - fade) * u * .4, u, flip, now, { reduce, alpha: fade, bones: !!e.dinoBones }); // the Bonewild's bone form (dino-wilds.ts)
  if (e.hitFlash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.45, e.hitFlash * 2); ctx.fillStyle = "#fff4dc"; ctx.beginPath(); ctx.ellipse(k, b - u * .45, u * .7, u * .35, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
  return true;
}

// ---------------------------------------------------------------- the ground and what flies over it
// `s` pixels a tile, drawn in the world's tile space. `capture`: Close View's floor capture, where only what lies flat on the ground is
// drawn (the stones in the air, the boulder and its shards stand up as Close View's own cards and mesh). No allocation.
const WQ = { x: 0, y: 0 }, WP2 = { x: 0, y: 0 };
export function drawAnkyloGround(ctx, e, s, now = 0, { quiet = false, capture = false } = {}) {
  const A = ANKYLO_ART, t = quiet ? 0 : now / 1000, F = e?.ankyloFx, d = e?.pack?.data;
  ctx.save(); ctx.lineCap = "round";
  // the Rockwave's path while it winds up: the winding line drawn on the ground (dashed until it locks, solid when it holds)
  if (!e.dead && e.pack?.attack === "ankyloTailWave" && e.pack.phase === "windup" && d && Number.isFinite(d.len)) {
    ctx.strokeStyle = DANGER.edge; ctx.fillStyle = DANGER.fill; ctx.lineWidth = Math.max(2, ANKYLO.wave.radius * 2 * s * .9); ctx.globalAlpha = d.locked ? .55 : .35;
    ctx.beginPath(); for (let i = 0; i <= 40; i++) { ankyloWavePoint(d, d.len * i / 40, WQ); const x = (WQ.x + .5) * s, y = (WQ.y + .62) * s; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = Math.max(1.5, s * .05); if (!d.locked) { ctx.setLineDash([s * .25, s * .18]); ctx.lineDashOffset = -now / 30; } ctx.stroke(); ctx.setLineDash([]); }
  if (!F) { ctx.restore(); return false; }
  // lava pools: a crust round a molten heart, shrinking as they cool
  for (const q of F.lava) { if (!q.on) continue; const k = q.t / (q.life || 1), r = q.r * (1 - .3 * k) * s, x = (q.x + .5) * s, y = (q.y + .62) * s, pulse = quiet ? 0 : Math.sin(t * 6 + q.x) * .08;
    ctx.globalAlpha = Math.max(0, 1 - k * k); ctx.fillStyle = A.lavaCrust; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.lava; ctx.beginPath(); ctx.ellipse(x, y, r * (.78 + pulse), r * .42, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.lavaHot; ctx.beginPath(); ctx.ellipse(x, y, r * .38, r * .2, 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  // the earth wave: rubble heaving along the path behind its front, a crest of rock at the front
  const W = F.wave;
  if (W.on) { const back = Math.min(W.d, ANKYLO.wave.linger), fade = W.d >= W.len ? Math.max(0, 1 - W.fade / (ANKYLO.wave.linger / W.speed + .35)) : 1;
    ctx.globalAlpha = .9 * fade;
    for (let i = 0; i <= 10; i++) { const dd = W.d - back * i / 10; ankyloWavePoint(W, dd, WQ); const x = (WQ.x + .5) * s, y = (WQ.y + .62) * s, h = (1 - i / 10), r = W.r * s * (.55 + .45 * h);
      ctx.fillStyle = A.rockDark; ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = i % 2 ? A.rock : A.rockLight; if (!capture) { ctx.beginPath(); ctx.ellipse(x + Math.sin(dd * 7) * r * .2, y - r * (.35 + .45 * h), r * .5, r * .42, dd, 0, TAU); ctx.fill(); } }
    ankyloWavePoint(W, W.d, WQ); ankyloWavePoint(W, Math.max(0, W.d - .4), WP2);
    if (!capture && W.d < W.len) { const x = (WQ.x + .5) * s, y = (WQ.y + .62) * s; ctx.fillStyle = A.rockLight; for (let j = 0; j < 3; j++) { const a = t * 9 + j * 2.1; ctx.beginPath(); ctx.arc(x + Math.cos(a) * s * .35, y - s * (.6 + .3 * Math.abs(Math.sin(a))), s * .1, 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = 1; }
  // marks: where each lobbed or falling rock will land (the danger colour, filling as it comes)
  for (const q of F.lobs) { if (!q.on) continue; const k = q.delay > 0 ? 0 : Math.min(1, q.t / (q.total || 1)), x = (q.tx + .5) * s, y = (q.ty + .62) * s, r = Math.max(.4, q.r) * s;
    if (q.kind <= 2) { ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, r, r * .62, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = DANGER.fill; ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .62 * k, 0, 0, TAU); ctx.fill(); }
    else { ctx.strokeStyle = "rgba(255,140,60,.6)"; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(x, y, r, r * .62, 0, 0, TAU); ctx.stroke(); }
    if (capture || q.delay > 0) continue;
    // the stone itself: a meteor falls from high above its mark; a slung rock arcs from the beast
    let rx, ry; if (q.kind === 1) { rx = x + (1 - k) * s * 1.2; ry = y - (1 - k) * ANKYLO.meteors.height * s; ctx.strokeStyle = "rgba(255,190,120,.55)"; ctx.lineWidth = Math.max(2, s * .12); ctx.beginPath(); ctx.moveTo(rx + s * .5, ry - s * 1.4); ctx.lineTo(rx, ry); ctx.stroke(); }
    else { rx = (q.fx + (q.tx - q.fx) * k + .5) * s; ry = (q.fy + (q.ty - q.fy) * k + .62) * s - Math.sin(Math.PI * k) * 3.2 * s; }
    const rr = (q.kind === 0 ? .3 : q.kind === 1 ? .34 : .2) * s; ctx.fillStyle = q.kind === 3 ? A.lava : A.rock; ctx.strokeStyle = A.rockDark; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(rx, ry, rr, rr * .85, k * 5, 0, TAU); ctx.fill(); ctx.stroke(); }
  // bursts: a ring of dust and grit
  for (const q of F.blasts) { if (!q.on) continue; const k = Math.min(1, q.t / (q.total || 1)), x = (q.x + .5) * s, y = (q.y + .62) * s, r = q.r * s * (.5 + .7 * k);
    ctx.globalAlpha = 1 - k; ctx.fillStyle = q.hot ? A.ember : "rgba(150,130,100,.55)"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = q.hot ? A.lavaHot : A.rockLight; ctx.lineWidth = Math.max(1.5, s * .07 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y, r * 1.1, r * .6, 0, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
  if (!capture) {
    // small rocks in flight
    ctx.fillStyle = A.rock; ctx.strokeStyle = A.rockDark; ctx.lineWidth = Math.max(1, s * .025);
    for (const q of F.rocks) { if (!q.on) continue; const x = (q.x + .5) * s, y = (q.y + .3) * s; ctx.beginPath(); ctx.ellipse(x, y, q.r * s * .55, q.r * s * .45, q.left * 9, 0, TAU); ctx.fill(); ctx.stroke(); }
    // shards: smaller boulders bouncing about
    for (const q of F.shards) { if (!q.on) continue; drawBoulder(ctx, (q.x + .5) * s, (q.y + .62) * s, q.r * s, q.spin, false, t); }
    const B = F.boulder; if (B.on) drawBoulder(ctx, (B.x + .5) * s, (B.y + .62) * s, B.r * s, B.spin, B.hot, t, B.live ? 1 : B.grow);
  } else { // in Close View's floor: only their shadows
    ctx.fillStyle = "rgba(0,0,0,.3)";
    for (const q of F.shards) if (q.on) { ctx.beginPath(); ctx.ellipse((q.x + .5) * s, (q.y + .62) * s, q.r * s, q.r * s * .5, 0, 0, TAU); ctx.fill(); }
    const B = F.boulder; if (B.on && B.hot && B.live) { ctx.fillStyle = "rgba(255,120,40,.35)"; ctx.beginPath(); ctx.ellipse((B.x + .5) * s, (B.y + .62) * s, B.r * s * 1.3, B.r * s * .6, 0, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  return true;
}
// A boulder (or a shard) standing on its ground point (x, y in pixels), radius r pixels; turning as it rolls (`spin`); glowing when hot.
// `grow` < 1: still rising out of the ground (its lower part hidden).
export function drawBoulder(ctx, x, y, r, spin = 0, hot = false, t = 0, grow = 1) {
  const A = ANKYLO_ART, cy = y - r * .95 * grow + r * (1 - grow) * .3;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(x, y, r * 1.05, r * .38, 0, 0, TAU); ctx.fill();
  if (grow < 1) { ctx.beginPath(); ctx.rect(x - r * 2, cy - r * 2, r * 4, y - cy + r * 2 - r * .05); ctx.clip(); }
  if (hot) { ctx.fillStyle = "rgba(255,110,30,.28)"; ctx.beginPath(); ctx.arc(x, cy, r * 1.35, 0, TAU); ctx.fill(); }
  ctx.fillStyle = hot ? "#7a4a32" : A.rock; ctx.strokeStyle = A.rockDark; ctx.lineWidth = Math.max(1.5, r * .07);
  ctx.beginPath(); ctx.arc(x, cy, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = hot ? "#a86a40" : A.rockLight; ctx.beginPath(); ctx.ellipse(x - r * .3, cy - r * .35, r * .42, r * .26, -.4, 0, TAU); ctx.fill();
  // cracks and knots that turn with the roll
  ctx.strokeStyle = hot ? A.lavaHot : A.rockDark; ctx.lineWidth = Math.max(1, r * (hot ? .09 : .05));
  for (let i = 0; i < 3; i++) { const a = spin + i * 2.1; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * .15, cy + Math.sin(a) * r * .15); ctx.lineTo(x + Math.cos(a + .3) * r * .75, cy + Math.sin(a + .3) * r * .75); ctx.stroke(); }
  if (hot) { ctx.fillStyle = A.lavaHot; ctx.globalAlpha = .7 + .3 * Math.sin(t * 8); ctx.beginPath(); ctx.arc(x + Math.cos(spin) * r * .45, cy + Math.sin(spin) * r * .45, r * .12, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- the statue (ankylo-calm.ts)
// The Ancient Ankylosaurus's skeleton turned to stone where it fell: drawn as the body in stone (its shell and bones, its club and its brows,
// the eye closed), lichen on it. `o`: the statue object (x, y, facing). A shared memo object keyed by the statue keeps it still.
const STATUE_E = new WeakMap();
export function drawAnkyloStatue(ctx, o, s, now = 0, scale = 1.9) {
  let e = STATUE_E.get(o); if (!e) { e = { x: o.x, y: o.y, scale, facingX: o.facing === -1 ? -1 : 1 }; STATUE_E.set(o, e); }
  const u = s * scale, k = (o.x + .5) * s, b = (o.y + .82) * s;
  // a plinth of broken ground under it
  ctx.save(); ctx.fillStyle = "rgba(60,56,50,.45)"; ctx.beginPath(); ctx.ellipse(k, b, u * .95, u * .2, 0, 0, TAU); ctx.fill(); ctx.restore();
  drawAnkyloBody(ctx, e, k, b, u, e.facingX, now, { stone: true, reduce: true });
  return true;
}

// ---------------------------------------------------------------- its Echo (ankylo-calm.ts): the confused foe's tell and the gaze
// Over a confused foe's head: three little stone eyes under white brows, circling slowly, fading over its last second. No allocation.
export const ANKYLO_EYES_ART = Object.freeze({ count: 3, r: .1, orbit: .32, up: 1.15, spin: 1.8 });
export function drawAnkyloConfused(ctx, e, s, now = 0, quiet = false) {
  const left = Number(e?.ankyloDaze) || 0; if (!(left > 0) || e.dead) return false;
  const Z = ANKYLO_EYES_ART, A = ANKYLO_ART, scale = Math.max(.6, Number(e.scale) || 1), cx = (e.x + .5) * s, cy = (e.y + .82) * s - Z.up * s * Math.min(2.2, scale), t = quiet ? 0 : now / 1000, a = Math.min(1, left), r = Math.max(3, Z.r * s);
  ctx.save(); ctx.globalAlpha = a;
  for (let i = 0; i < Z.count; i++) { const ang = t * Z.spin + i / Z.count * TAU, x = cx + Math.cos(ang) * Z.orbit * s, y = cy + Math.sin(ang) * Z.orbit * s * .35;
    ctx.fillStyle = A.eyesStone; ctx.strokeStyle = A.stoneDark; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(x, y, r, r * .7, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = A.eyesPupil; ctx.beginPath(); ctx.arc(x + Math.cos(t * 3 + i) * r * .3, y, r * .32, 0, TAU); ctx.fill();
    ctx.strokeStyle = A.brow; ctx.lineWidth = Math.max(1.5, s * .035); ctx.beginPath(); ctx.moveTo(x - r * 1.1, y - r * .6); ctx.quadraticCurveTo(x, y - r * 1.25, x + r * 1.3, y + r * .4); ctx.stroke(); }
  if (e.ankyloInfight) { ctx.strokeStyle = "rgba(255,90,60,.8)"; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.arc(cx, cy, Z.orbit * s * 1.3, 0, TAU); ctx.stroke(); } // turned on the others: a red ring
  ctx.restore();
  return true;
}
// The gaze going out from the Wayfarer at a pulse: a pale ring opening to the Echo's radius over `ms`.
export const ANKYLO_GAZE_ART = Object.freeze({ ms: 650, color: "rgba(240,236,226,", width: .09 });
export function drawAnkyloGaze(ctx, p, s, now, at) {
  const G = ANKYLO_GAZE_ART, age = now - (Number(at) || -1e9); if (!(age >= 0 && age < G.ms)) return false;
  const k = age / G.ms, r = ANKYLO_ECHO.radius * s * (.2 + .8 * k), x = (p.x + .5) * s, y = (p.y + .62) * s;
  ctx.save(); ctx.strokeStyle = `${G.color}${(.75 * (1 - k)).toFixed(3)})`; ctx.lineWidth = Math.max(2, s * G.width * (1 - k * .5)); ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.stroke(); ctx.restore();
  return true;
}
