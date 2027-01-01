// The Aeromantle's runtime (great-octopus.ts holds every number). Its frame (medium, altitude, pools, the hold's guard, the hatch
// entry), its turn and transitions between moves (when it fills its mantle and takes off, when it comes down, when it dives), what each
// move needs (octoCan), every move's START and RUN (spread into monster-pack.ts), its movement round her by medium (octoVector), the
// grab (mash-out only, no prompt) and the rival interface for a later duel with the sky-whale.
//
// Bounded for the phone: its pools are made once (e.octoFx: OCTO_CAPS hazards, bursts and tells, one beam); nothing is allocated per frame.
// Its warnings are beast tells (beast-tells.ts, stage 2): each move's own is its pack telegraph (s.tele, drawn as tells by tells-minor.ts:
// `capsule` where a body or a jet sweeps a segment, `r0` the Array Pulse's inner edge, `sev` the Maelstrom's pull), its hazards' and the
// hatch drop's are tells in e.octoFx.marks (BEAST_TELL_KINDS.octopus); no wind-up is shorter than the world-beast floor (beastWindup).
// Every choice is hashed from its id and its move count: no Math.random. A reload resumes no move and no hold (marks of a move that
// will not run go); an ink cloud already out burns on; aloft it stays aloft with the sky time it had; a hatch entry in progress
// lands at once (resetOctoRuntime).
//
// The pose contract the art reads (octopus-rig.ts): e.octoPose, e.octoK, e.octoHeading, e.octoMedium, e.octoAlt, e.octoInflate,
// e.octoSink, e.octoArm, e.octoAimX / e.octoAimY, e.octoBeamA, e.octoWalk, e.octoSpin, e.octoFx (its pools and clock), e.octoBeam (the
// laser or the jet: on, kind, a, len, width).
import { hashSeed } from "./random.ts";
import { BEAST_TELL_KINDS, ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.ts";
import { OCTO, OCTO_ATTACKS, OCTO_GRABS, OCTO_PAIRING, isOctopus, octoMoveIn } from "./great-octopus.ts";
import { OCTO_ARMS } from "./octopus-rig.ts";

const TAU = Math.PI * 2;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
let K = null; // monster-pack.ts hands over its helpers (bodyRadius, damageOf, toPhase, endAttack, beginAttack, rayLength, bossPace)
export function installOctopusKit(kit) { K = kit; }
const A_ = (id) => OCTO_ATTACKS[id];
export const octoRadius = (e) => K ? K.bodyRadius(e) : Math.max(.28, Number(e?.bodyRadius) || .38);
const toPhase = (s, phase, t) => { if (K) K.toPhase(s, phase, t); else { s.phase = phase; s.t = t; } };
const ray = (w, from, dir, max) => K?.rayLength ? K.rayLength(w, from, dir, max) : max;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)); return hyp(px - (ax + vx * t), py - (ay + vy * t)); }
function inArc(e, px, py, ax, ay, radius, arcDeg) { const dx = px - e.x, dy = py - e.y, d = hyp(dx, dy); if (d > radius) return false; if (d < .3) return true; return (dx * ax + dy * ay) / d >= Math.cos(arcDeg / 2 * Math.PI / 180); }
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------------------------------------------------------------- damage
// A blow: its move's damage × `share` (monster-pack.ts damageOf: its own damage, tuned from the Stalker's and ramped by region with Beast
// Torment as every beast's). Its biggest blows are kept within the Stalker's own (measured: tests/great-octopus.test.ts, the power table).
export function octoDmg(e, w, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
// Every blow lands on the Wayfarer only (w.hurt): it never strikes an ally of its own, the sky-whale it came with or called in.
export function octoHit(e, w, n, id, opts = null) { return !!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id }); }

// ---------------------------------------------------------------- heading and pose
export function octoHeading(e) { const h = e.octoHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.octoHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.octoHeading; }
export function octoFace(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = octoHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnTo(e, x, y, rate, dt) { const h = octoHeading(e), cur = Math.atan2(h.y, h.x), want = Math.atan2(y - e.y, x - e.x); let d = angDiff(want, cur); d = Math.max(-rate * dt, Math.min(rate * dt, d)); octoFace(e, Math.cos(cur + d), Math.sin(cur + d)); }
function pose(e, name, k = 0) { e.octoPose = name; e.octoK = Math.max(0, Math.min(1, k)); }
const aimAt = (e, x, y) => { e.octoAimX = x; e.octoAimY = y; };

// ---------------------------------------------------------------- pools (one allocation, on first sight)
export const OCTO_CAPS = Object.freeze({ hz: 14, bursts: 12, marks: BEAST_TELL_KINDS.octopus.cap /* its tells (beast-tells.ts) */ });
export const OCTO_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshHz = () => ({ on: false, kind: "", x: 0, y: 0, r: 0, r2: 0, warn: 0, total: 0, t: 0, life: 0, dmg: 0, every: 0, tick: 0, hit: false, src: "", tell: -1 });
const freshBurst = () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, kind: 0 });
export function octoPools(e) {
  if (e.octoFx && e.octoFx.v === OCTO_FX_VERSION && Array.isArray(e.octoFx.hz)) { ensureTells(e.octoFx, "octopus"); return e.octoFx; } // a saved effects record from before its tells: the pool is made (empty)
  e.octoFx = { v: OCTO_FX_VERSION, clock: 0, lx: Number(e.x) || 0, ly: Number(e.y) || 0, moving: 0, hz: poolOf(OCTO_CAPS.hz, freshHz), bursts: poolOf(OCTO_CAPS.bursts, freshBurst), marks: ensureTells({ marks: null }, "octopus") };
  return e.octoFx;
}
const take = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; };
export function octoLive(e, kind = null) { const L = e?.octoFx?.hz; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on && (!kind || q.kind === kind)) n++; return n; }
export function octoBurst(e, x, y, r, kind, total = .4) { const q = take(octoPools(e).bursts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.kind = kind; }
function hazard(e, kind, x, y, o) { const q = take(octoPools(e).hz); if (!q) return null; const z = freshHz(); for (const k in z) q[k] = z[k]; for (const k in o) q[k] = o[k]; q.on = true; q.kind = kind; q.x = x; q.y = y; if (!q.total) q.total = q.warn; return q; }
// Its tells (beast-tells.ts: BEAST_TELL_KINDS.octopus gives each kind's shape and severity; the geometry is the hit's).
const mark = (e, kind, x, y, o) => layTell(octoPools(e).marks, "octopus", kind, x, y, o);
const unmark = (e, i) => { const q = i >= 0 ? e.octoFx?.marks?.[i] : null; if (q) q.on = false; return -1; };
// A hazard's warning, as a tell: the circle of hazard `q` (laid with it; it goes when the hazard strikes).
function hazardTell(e, q, kind) { if (q) q.tell = mark(e, kind, q.x, q.y, { r: q.r, warn: q.warn, src: q.src }); return q; }
const MOVE_MARKS = new Set(["ring", "pulse", "aim"]); // marks a move lays that go with it if it is broken off (an ink cloud stays)
function clearMoveMarks(e) { const F = e.octoFx; if (!F) return; for (const q of F.hz) if (q.on && MOVE_MARKS.has(q.kind)) q.on = false; clearTells(F.marks); }
export function clearOctoPools(e) { const F = e.octoFx; if (!F) return; for (const q of F.hz) q.on = false; for (const q of F.bursts) q.on = false; }
export const octoBeamOf = (e) => e.octoBeam || (e.octoBeam = { on: false, kind: "", a: 0, len: 0, width: 0, t: 0 });

// ---------------------------------------------------------------- defaults and a reload
export const octoPoseDefaults = () => ({ octoPose: null, octoK: 0, octoWalk: 0, octoMedium: "land", octoAir: false, octoAlt: 0, octoInflate: 0, octoSink: 0, octoSub: false, octoArm: 0, octoAimX: NaN, octoAimY: NaN, octoBeamA: 0, octoSpin: 0,
  octoHolding: false, octoLift: 0, octoGrabLeft: 0, octoGrabTotal: 0, octoMash: 0, octoSkyLeft: 0, octoClock: 0, octoLandAt: -1e9, octoFar: 0, octoStuck: 0, octoSettling: false, octoEngaged: false, octoDart: 0, octoDartX: 0, octoDartY: 0, octoDartAt: -1e9 });
// A reload (game.ts loadArea, monster-pack.ts restorePackRuntime): no move or hold resumes; aloft it stays aloft (its sky time kept);
// on the ground it stands on the ground; under the water it surfaces; a hatch entry lands at once; an ink cloud burns on.
export function resetOctoRuntime(e) {
  const keep = { octoWalk: Number(e.octoWalk) || 0, octoAir: !!e.octoAir, octoSkyLeft: Number(e.octoSkyLeft) || 0, octoClock: Number(e.octoClock) || 0, octoLandAt: Number.isFinite(Number(e.octoLandAt)) ? Number(e.octoLandAt) : -1e9,
    octoMedium: e.octoMedium === "sea" || e.octoMedium === "sky" ? e.octoMedium : "land", octoGrabGap: Number(e.octoGrabGap) || 0, octoFlared: !!e.octoFlared };
  Object.assign(e, octoPoseDefaults(), keep); clearMoveMarks(e); if (e.octoBeam) e.octoBeam.on = false;
  if (e.octoEntry) { e.octoEntry = null; e.octoAir = false; }
  if (e.octoAir) { e.octoAlt = OCTO.media.sky.alt; e.octoInflate = 1; e.flying = true; e.octoMedium = "sky"; } else { e.flying = false; if (e.octoMedium === "sky") e.octoMedium = "land"; }
  if (e.octoFx) { e.octoFx.lx = Number(e.x) || 0; e.octoFx.ly = Number(e.y) || 0; }
  e.octoDart = 0; e.untargetable = false; return e;
}
// A move broken off (monster-pack.ts endAttack): its pose, marks and beam end with it; a hold is let go on its next frame; under the
// water it surfaces; a drop in mid-fall lands where it is.
export function octoEndAttack(e, s) {
  e.octoPose = null; e.octoK = 0; e.octoSpin = 0; if (s) s.windupTotal = 0; clearMoveMarks(e); if (e.octoBeam) e.octoBeam.on = false;
  if (e.octoSub) { e.octoSub = false; e.untargetable = false; }
  if (s?.attack === "octoDrop" && s.data?.falling) land(e);
}

// ---------------------------------------------------------------- its medium
// land: on the ground; sea: in open sea (ocean or deep ocean, w.oceanAt); sky: aloft (e.octoAir). Its altitude, the mantle's fill and how
// far under it is ease toward the medium's own each frame.
export function octoMediumOf(e, w) { if (e.octoAir) return "sky"; return w?.oceanAt?.(e.x, e.y) ? "sea" : "land"; }
function land(e) { e.octoAir = false; e.flying = false; e.octoAlt = 0; e.octoSkyLeft = 0; e.octoSettling = false; e.octoLandAt = Number(e.octoClock) || 0; }
const easeToward = (cur, to, rate, dt) => cur + (to - cur) * Math.min(1, rate * dt);

// ---------------------------------------------------------------- every frame (before the shared brain)
// True when its frame is spent (dead, or still coming out of the whale's hatch).
export function octoFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const F = octoPools(e), dt = w.dt; F.clock += dt; octoHeading(e);
  tickWalk(e, F); tickPools(e, w, F);
  const grabbing = !!(s?.attack && OCTO_GRABS.includes(s.attack) && s.data?.caught && !s.data.done);
  if (w.held?.(e) && (e.dead || !(w.player.hp > 0) || !grabbing)) letGo(e, s, w); // never held without its grab
  else if (grabbing && w.held && !w.held(e)) letGo(e, s, w); // the hold gone (she fell, the game let her go): its squeezes stop
  if (!grabbing && e.octoHolding) e.octoHolding = false;
  if (e.dead) { if (e.octoHolding) letGo(e, s, w); clearMoveMarks(e); if (e.octoBeam) e.octoBeam.on = false; e.octoEngaged = false; e.octoAlt = Math.max(0, (Number(e.octoAlt) || 0) - dt * 3); return true; }
  if (e.octoEntry && entryTick(e, s, w, dt)) return true;
  if (e.octoDart > 0) { const J = OCTO.jetback, step = J.dist / J.time * Math.min(dt, e.octoDart); e.octoDart -= dt; w.move?.(e, e.octoDartX * step, e.octoDartY * step, { phase: false }); e.untargetable = e.octoDart > 0; if (!(e.octoDart > 0)) { e.octoDart = 0; e.untargetable = false; } }
  e.octoEngaged = !!e.aggro && !e.fleeTo && !e.retreating; // the soundtrack director's flag (octopus-hooks.ts octoEngagement)
  if (e.aggro) e.octoClock = (Number(e.octoClock) || 0) + dt;
  e.octoMedium = octoMediumOf(e, w);
  const M = OCTO.media, sky = e.octoMedium === "sky", falling = s?.attack === "octoDrop" && s.data?.falling;
  if (!falling && !e.octoSettling) e.octoAlt = easeToward(Number(e.octoAlt) || 0, sky ? M.sky.alt : 0, sky ? 1.6 : 4, dt);
  if (s?.attack !== "octoAscend") e.octoInflate = easeToward(Number(e.octoInflate) || 0, sky ? 1 : 0, 2.2, dt);
  e.octoSink = easeToward(Number(e.octoSink) || 0, e.octoSub ? 1 : e.octoMedium === "sea" ? M.sea.sink : 0, e.octoSub ? 3 : 4, dt);
  e.flying = sky;
  if (!(Number(e.octoBaseSpeed) > 0)) e.octoBaseSpeed = Number(e.speedMultiplier) > 0 ? Number(e.speedMultiplier) : 1;
  if (!s?.attack) { e.speedMultiplier = e.octoBaseSpeed * M[e.octoMedium].speed; e.octoSpin = 0; }
  // aloft: its sky time runs down; when it is spent and no move is under way, it comes down (octoTick: the drop, or it settles)
  if (sky && !(s?.attack === "octoDrop")) e.octoSkyLeft = (Number(e.octoSkyLeft) || 0) - dt;
  if (e.octoSettling) { e.octoAlt = Math.max(0, (Number(e.octoAlt) || 0) - dt * M.sky.alt / OCTO.sky.settle); if (e.octoAlt <= .02) { land(e); e.octoMedium = octoMediumOf(e, w); w.say?.(OCTO.text.land); } }
  return false;
}
function tickWalk(e, F) { const moved = hyp(e.x - F.lx, e.y - F.ly); F.lx = e.x; F.ly = e.y; F.moving = moved; if (moved > 1e-6 && moved < 2) e.octoWalk = (Number(e.octoWalk) || 0) + moved; }
// Marks arm and resolve; ink clouds sting and blind; the Array Pulse's rings run out; bursts fade; the beam's light fades.
function tickPools(e, w, F) {
  const dt = w.dt, p = w.player, alive = p.hp > 0;
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  const B = e.octoBeam; if (B?.on && B.kind === "fade") { B.t += dt; if (B.t >= .25) B.on = false; }
  if (Array.isArray(F.marks)) tickTells(F.marks, "octopus", dt); // a stray tell never lingers
  for (const q of F.hz) { if (!q.on) continue;
    if (q.warn > 0) { q.warn -= dt; if (q.warn > 0) continue; q.warn = 0; q.t = 0;
      if (q.kind === "ring") { q.tell = unmark(e, q.tell); octoBurst(e, q.x, q.y, q.r, q.src === "octoRain" ? 3 : 4, .45); if (q.src !== "octoRain") w.shake?.(.06, .12); if (alive && hyp(p.x - q.x, p.y - q.y) <= q.r + .15) octoHit(e, w, q.dmg, q.src); q.on = false; }
      continue; }
    q.t += dt;
    if (q.kind === "ink") { q.tick -= dt; if (q.tick <= 0) { q.tick = q.every; if (alive && hyp(p.x - q.x, p.y - q.y) <= q.r) { octoHit(e, w, q.dmg, "octoInk"); w.octoInk?.(OCTO.ink.blind); } } if (q.t >= q.life) q.on = false; continue; }
    if (q.kind === "pulse") { const P = OCTO.pulse, u = Math.min(1, q.t / P.travel); q.r2 = P.from + (P.to - P.from) * u; if (!q.hit && alive) { const d = hyp(p.x - q.x, p.y - q.y); if (Math.abs(d - q.r2) <= P.band * .5 + .15) { q.hit = true; octoHit(e, w, q.dmg, "octoPulse", { jumpable: true }); } } if (u >= 1) q.on = false; continue; }
    if (q.t >= (q.life || 0)) q.on = false; }
}

// ---------------------------------------------------------------- the hatch entry (the sky-whale's bomb bay: octopus-hooks.ts spawnFromHatch)
// Out of the bay over `slither` s (untargetable, still on its ally's flank), then a fall from its altitude onto a circle marked through
// the fall; it lands with a slam, and the fight is on.
function entryTick(e, s, w, dt) {
  const N = e.octoEntry, H = OCTO.hatch; N.t += dt; e.untargetable = true; e.octoAir = true; e.flying = true; e.octoMedium = "sky";
  if (N.t < H.slither) { pose(e, "hatch", N.t / H.slither); e.octoAlt = N.alt; e.octoInflate = 0; return true; }
  const u = Math.min(1, (N.t - H.slither) / H.fall); e.octoAlt = N.alt * (1 - u * u); pose(e, "drop", u);
  if (!N.marked) { N.marked = true; hazard(e, "aim", e.x, e.y, { r: H.r, warn: 0, life: H.fall + .05, src: "hatch" }); N.tell = mark(e, "hatch", e.x, e.y, { r: H.r, warn: Math.max(0, H.fall - (N.t - H.slither)), total: H.fall, src: "hatch" }); }
  if (u < 1) return true;
  N.tell = unmark(e, Number.isInteger(N.tell) ? N.tell : -1); e.octoEntry = null; land(e); e.untargetable = false; pose(e, null, 0); octoBurst(e, e.x, e.y, H.r, 2, .55); w.shake?.(.16, .3);
  const p = w.player; if (p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= H.r + .15) octoHit(e, w, octoDmg(e, w, "octoSlam", H.share), "octoHatch");
  e.aggro = true; return true;
}

// ---------------------------------------------------------------- the grab (mash-out only, no prompt)
export function octoGrabTick(e, dt, G = OCTO.grab) {
  const n = Math.max(0, Math.floor(Number(e.octoMash) || 0)); e.octoMash = 0; let left = Number(e.octoGrabLeft) || 0;
  if (n > 0) left = Math.max(Math.min(left, G.floor), left - n * G.mash);
  e.octoGrabLeft = left = Math.max(0, left - Math.max(0, Number(dt) || 0)); return left;
}
export const octoGrabHold = (G = OCTO.grab) => G.lift + G.ticks * G.every + .05;
function letGo(e, s, w, push = 0) {
  w.release?.(e); if (s?.data && OCTO_GRABS.includes(s.attack)) s.data.done = true;
  if (push > 0 && w.player.hp > 0) { const p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; w.throwPlayer?.(e, { x: dx / m, y: dy / m }, push); }
  e.octoHolding = false; e.octoGrabLeft = 0; e.octoMash = 0; e.octoLift = 0; e.octoGrabGap = (Number(e.octoClock) || 0) + OCTO.grab.gap;
}

// ---------------------------------------------------------------- readiness
export function octoCan(e, s, w, id) {
  const A = A_(id); if (!A) return true;
  if (e.octoEntry || e.octoSettling) return false;
  const medium = e.octoMedium || octoMediumOf(e, w); if (!octoMoveIn(id, medium)) return false;
  const p = w.player, clock = Number(e.octoClock) || 0;
  if (id === "octoGrab" && (!(p?.hp > 0) || w.held?.(e) || (Number(p?.heldUntil) > (Number(w.now) || 0) && p?.heldBy != null) || clock < (Number(e.octoGrabGap) || 0))) return false;
  if (A.needsBoat && !w.octoAboard?.()) return false;
  if (id === "octoInk" && octoLive(e, "ink") >= OCTO.ink.max) return false;
  if (id === "octoAscend") return ascendWanted(e, w);
  if (id === "octoDrop") return medium === "sky" && (Number(e.octoSkyLeft) || 0) < OCTO.sky.time - 4;
  if (id === "octoFlare") return flareWanted(e, w);
  if (id === "octoSound" && !w.oceanAt?.(p.x, p.y)) return false; // it breaches only under her at sea
  return true;
}
// It takes to the air: not before `first` s of fighting nor within half its `gap` of its last landing; at once when she keeps out of its
// reach or it cannot reach her; otherwise on its cycle (sooner wounded).
function ascendWanted(e, w) {
  const S = OCTO.sky, clock = Number(e.octoClock) || 0, hurt = (Number(e.hp) || 0) < (Number(e.maxHp) || 0) * S.hurt, gap = S.gap * (hurt ? S.hurtGap : 1), since = clock - (Number.isFinite(Number(e.octoLandAt)) ? Number(e.octoLandAt) : -1e9);
  if (clock < S.first || since < gap * .5) return false;
  if ((Number(e.octoFar) || 0) >= S.farFor || (Number(e.octoStuck) || 0) >= S.stuck) return true;
  return since >= gap;
}
// The Signal Flare: only on a hunt whose pairing is `calledIn` (great-octopus.ts octoPairingFor), with the game's ally hook wired
// (w.octoCallAlly), once a fight, once it is down to `flareBelow` of its health.
function flareWanted(e, w) { return !e.octoFlared && typeof w.octoCallAlly === "function" && e.octoPairing === "calledIn" && (Number(e.hp) || 0) < (Number(e.maxHp) || 0) * OCTO_PAIRING.flareBelow; }

// ---------------------------------------------------------------- between moves
// Its turn toward her; its reasons to go up (kept out of reach, stuck); the end of its time aloft (the drop, or it settles).
export function octoTick(e, s, w, p) {
  if (s.broken > 0 || e.hitStun > 0) return false;
  const dt = w.dt, d = hyp(p.x - e.x, p.y - e.y);
  if (s.attack) { if (s.phase !== "recover" || !(e.octoDart <= 0) || !jetbackWanted(e, w, d) || !K?.endAttack) return false; K.endAttack(e, s); } // it may jet out of a move's recovery, never out of the move
  turnTo(e, p.x, p.y, OCTO.turn, dt);
  e.octoFar = d > OCTO.sky.far ? (Number(e.octoFar) || 0) + dt : 0;
  e.octoStuck = s.moveFailed ? (Number(e.octoStuck) || 0) + dt : Math.max(0, (Number(e.octoStuck) || 0) - dt * 2);
  if (e.octoSettling) return true; // coming down: it drifts, nothing else
  if (e.octoDart > 0) return true; // jetting back
  if (jetbackWanted(e, w, d)) { const J = OCTO.jetback, side = hashSeed(`${e.id}:jet:${Math.round(e.octoClock * 10)}`) % 2 ? 1 : -1, ax = (e.x - p.x) / (d || 1), ay = (e.y - p.y) / (d || 1), bx = ax * .35 - ay * side, by = ay * .35 + ax * side, m = hyp(bx, by) || 1;
    e.octoDartX = bx / m; e.octoDartY = by / m; e.octoDart = J.time; e.octoDartAt = Number(e.octoClock) || 0; e.untargetable = true; octoBurst(e, e.x, e.y, .9, 5, .45); return true; }
  if (e.octoMedium === "sky" && (Number(e.octoSkyLeft) || 0) <= 0) {
    const ok = !w.open || w.open(e.x, e.y) || w.oceanAt?.(e.x, e.y); // only onto ground it may stand on (or the sea)
    if (ok && (s.cd.octoDrop || 0) <= 0 && K?.beginAttack && d <= OCTO_ATTACKS.octoDrop.range[1] + octoRadius(e)) { s.state = "attack"; s.last = "octoDrop"; K.beginAttack(e, s, "octoDrop", w); return true; }
    if (ok) { e.octoSettling = true; return true; }
  }
  return false;
}
// The Siphon Jet (OCTO.jetback): a blade swinging in reach, or a shot closing, at most once each `every` s; never aloft (it drifts there).
function jetbackWanted(e, w, d) {
  const J = OCTO.jetback, clock = Number(e.octoClock) || 0, hurt = (Number(e.hp) || 0) < (Number(e.maxHp) || 0) * .5; if (e.octoMedium === "sky" || clock - (Number(e.octoDartAt) || -1e9) < J.every * (hurt ? J.hurt : 1)) return false;
  if (w.playerSwinging && d <= J.reach + octoRadius(e)) return true;
  for (const q of w.playerShots || NO_SHOTS) { const dx = e.x - q.x, dy = e.y - q.y; if (hyp(dx, dy) <= J.shot && (dx * (q.dx || 0) + dy * (q.dy || 0)) > 0) return true; }
  return false;
}
const NO_SHOTS = Object.freeze([]);
// Its movement round her, by medium (monster-pack.ts brainVector, brain "tides"): on land it closes to arm's length and circles; at sea it
// keeps a little off; aloft it drifts round her at the length of its trailing arms. Never closer than `apart` to an ally (the sky-whale).
const VEC = { x: 0, y: 0, speed: 0 };
export function octoVector(e, w, orbitDir = 1) {
  const p = w.player, dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy) || 1, tx = dx / d, ty = dy / d, sx = -ty * orbitDir, sy = tx * orbitDir, m = e.octoMedium || "land";
  const near = m === "sky" ? 2.4 : m === "sea" ? 2.4 : 2, far = m === "sky" ? 4.6 : m === "sea" ? 4.4 : 3.4;
  if (d > far) { VEC.x = tx; VEC.y = ty; VEC.speed = .95; }
  else if (d < near) { VEC.x = -tx * .6 + sx; VEC.y = -ty * .6 + sy; VEC.speed = .55; }
  else { VEC.x = sx * .9 + tx * .2; VEC.y = sy * .9 + ty * .2; VEC.speed = m === "sky" ? .6 : .45; }
  for (const q of w.enemies || []) { if (q === e || q.dead || !(q.octoAllyOf === e.id || (e.octoAllyOf && e.octoAllyOf === q.id))) continue; const ax = e.x - q.x, ay = e.y - q.y, ad = hyp(ax, ay); if (ad < OCTO.apart && ad > 1e-6) { VEC.x += ax / ad * 1.2; VEC.y += ay / ad * 1.2; } }
  return VEC;
}

// ---------------------------------------------------------------- the moves
// A lane its arm, jet or beam sweeps from its body: a capsule (segDist from its centre: tells-minor.ts reads `capsule`).
const lane = (e, s, dir, len, width) => { s.tele = { type: "lane", aim: { x: dir.x, y: dir.y }, length: len, width, capsule: true }; };
const wind = (e, s, name) => { const tot = s.windupTotal || 1; pose(e, name, 1 - Math.max(0, s.t) / tot); };
const strikeK = (e, s, name, total) => pose(e, name, 1 - Math.max(0, s.t) / (total || 1));
function simpleEnd(e, s, id) { if (s.phase === "active") { if (s.t <= 0) { pose(e, null, 0); toPhase(s, "recover", A_(id).recover); } return true; } if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0); return true; } return false; }
// While the move's wind-up still tracks her (the first `track` of it), its mark follows her.
const tracking = (s, track) => s.t > (s.windupTotal || 1) * (1 - track);
const pickArm = (e, s, list) => list[hashSeed(`${e.id}:arm:${s.seq}`) % list.length];
function beam(e, kind, a, len, width) { const B = octoBeamOf(e); B.on = true; B.kind = kind; B.a = a; B.len = len; B.width = width; B.t = 0; e.octoBeamA = a; return B; }
// The Plated Hammer's and the drop's spot: toward her, no farther than its reach.
function slamSpot(e, x, y, reach, o) { const dx = x - e.x, dy = y - e.y, m = hyp(dx, dy) || 1, len = Math.min(m, reach); o.x = e.x + dx / m * len; o.y = e.y + dy / m * len; return o; }
const slamReach = (e) => OCTO.slam.reach + octoRadius(e) * .4;
function aimTrack(e, s, w, len, width) { const d = s.data, p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; d.aim.x = dx / m; d.aim.y = dy / m; octoFace(e, d.aim.x, d.aim.y); d.len = Math.min(len, ray(w, e, d.aim, len)); lane(e, s, d.aim, d.len, width); aimAt(e, p.x, p.y); }

// Every move's wind-up is held to the world-beast floor (beast-tells.ts beastWindup) before it starts (its pace already in s.t).
const floored = (table) => { for (const id of Object.keys(table)) { const f = table[id]; table[id] = (e, s, w, a) => { s.t = beastWindup(s.t); return f(e, s, w, a); }; } return table; };
export const OCTO_START = floored({
  octoSweep(e, s) { const d = s.data; octoFace(e, d.aim.x, d.aim.y); s.windupTotal = s.t; s.tele = { type: "arc", aim: { x: d.aim.x, y: d.aim.y }, radius: octoRadius(e) + OCTO.sweep.radius, arc: OCTO.sweep.arc }; pose(e, "sweepWind", 0); },
  octoSlam(e, s, w) { const d = s.data; octoFace(e, d.aim.x, d.aim.y); s.windupTotal = s.t; e.octoArm = pickArm(e, s, OCTO_ARMS.plated); d.spot = slamSpot(e, w.player.x, w.player.y, slamReach(e), {}); aimAt(e, d.spot.x, d.spot.y); s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: OCTO.slam.r }; pose(e, "slamWind", 0); },
  octoGrab(e, s) { const G = OCTO.grab, d = s.data; octoFace(e, d.aim.x, d.aim.y); d.caught = false; d.done = false; d.run = 0; d.n = 0; d.t = 0; e.octoArm = pickArm(e, s, OCTO_ARMS.front); s.windupTotal = s.t; lane(e, s, d.aim, G.reach, G.width); aimAt(e, e.x + d.aim.x * 1.4, e.y + d.aim.y * 1.4); pose(e, "grabWind", 0); },
  octoInk(e, s, w) { const d = s.data; d.spot = { x: w.player.x, y: w.player.y }; octoFace(e, d.spot.x - e.x, d.spot.y - e.y); aimAt(e, d.spot.x, d.spot.y); s.windupTotal = s.t; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: OCTO.ink.r }; pose(e, "inkWind", 0); },
  octoBite(e, s) { const d = s.data; octoFace(e, d.aim.x, d.aim.y); s.windupTotal = s.t; s.tele = { type: "arc", aim: { x: d.aim.x, y: d.aim.y }, radius: octoRadius(e) + OCTO.bite.radius, arc: OCTO.bite.arc }; pose(e, "biteWind", 0); },
  octoPulse(e, s) { const P = OCTO.pulse; s.windupTotal = s.t; s.tele = { type: "circle", x: e.x, y: e.y, radius: P.to + P.band * .5, r0: Math.max(0, P.from - P.band * .5) }; s.data.n = 0; s.data.k = 0; pose(e, "pulseWind", 0); }, // its rings run from `from` to `to`, `band` wide: an annulus
  octoJet(e, s, w) { s.windupTotal = s.t; s.data.hit = false; aimTrack(e, s, w, OCTO.jet.len, OCTO.jet.width); pose(e, "jetWind", 0); },
  octoLaserArc(e, s) { const d = s.data, Lz = OCTO.laser, a = Math.atan2(d.aim.y, d.aim.x), side = hashSeed(`${e.id}:arc:${s.seq}`) % 2 ? 1 : -1, half = Lz.arc / 2 * Math.PI / 180;
    octoFace(e, d.aim.x, d.aim.y); s.windupTotal = s.t; d.a0 = a - half * side; d.a1 = a + half * side; d.hit = false; d.k = 0; e.octoArm = OCTO_ARMS.laser; e.octoBeamA = d.a0;
    s.tele = { type: "arc", aim: { x: d.aim.x, y: d.aim.y }, radius: Lz.reach, arc: Lz.arc }; pose(e, "laserArcWind", 0); },
  octoLaserLash(e, s, w) { s.windupTotal = s.t; s.data.hit = false; e.octoArm = OCTO_ARMS.laser; aimTrack(e, s, w, OCTO.laser.len, OCTO.laser.lashWidth); pose(e, "laserLashWind", 0); },
  octoAscend(e, s) { s.windupTotal = s.t; s.tele = { type: "circle", x: e.x, y: e.y, radius: OCTO.sky.gust }; pose(e, "ascend", 0); },
  octoWhirl(e, s) { s.windupTotal = s.t; s.data.tick = 0; s.tele = { type: "ring", radius: OCTO.whirl.r, inhale: true }; s.data.eye = mark(e, "eye", e.x, e.y, { r: OCTO.whirl.eye + octoRadius(e), warn: s.t, src: "octoWhirl" }); pose(e, "whirl", 0); }, // the current's reach (a pull) and its stinging eye
  octoRise(e, s, w) { const R = OCTO.rise, p = w.player, d = s.data; s.windupTotal = s.t; d.laid = 0; const a0 = frac(`${e.id}:rise:${s.seq}`) * TAU;
    for (let i = 0; i < R.arms; i++) { const a = a0 + i * TAU / R.arms, r = i === 0 ? 0 : R.ring, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (hazardTell(e, hazard(e, "ring", x, y, { r: R.r, warn: s.t + R.warn + i * R.lag, dmg: octoDmg(e, w, "octoRise"), src: "octoRise" }), "rise")) d.laid++; }
    s.tele = null; pose(e, "riseWind", 0); },
  octoKeel(e, s, w) { const d = s.data; d.spot = { x: w.player.x, y: w.player.y }; aimAt(e, d.spot.x, d.spot.y); s.windupTotal = s.t; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: OCTO.keel.r }; pose(e, "keel", 0); },
  octoSound(e, s, w) { const d = s.data; s.windupTotal = s.t; d.spot = { x: w.player.x, y: w.player.y }; d.k = 0; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: OCTO.sound.r }; pose(e, "riseWind", 0); },
  octoLash(e, s) { const d = s.data, L = OCTO.lash; octoFace(e, d.aim.x, d.aim.y); s.windupTotal = s.t; e.octoArm = pickArm(e, s, OCTO_ARMS.lash); lane(e, s, d.aim, L.len, L.width); aimAt(e, e.x + d.aim.x * L.len * .8, e.y + d.aim.y * L.len * .8); pose(e, "lashWind", 0); },
  octoRain(e, s, w) { const R = OCTO.rain, p = w.player, d = s.data; s.windupTotal = s.t; d.laid = 0;
    for (let i = 0; i < R.drops; i++) { const a = frac(`${e.id}:rain:${s.seq}:${i}`) * TAU, r = i === 0 ? 0 : R.spread * Math.sqrt(frac(`${e.id}:rainr:${s.seq}:${i}`)), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (hazardTell(e, hazard(e, "ring", x, y, { r: R.r, warn: s.t + R.warn + i * R.lag, dmg: octoDmg(e, w, "octoRain"), src: "octoRain" }), "rain")) d.laid++; }
    s.tele = null; aimAt(e, p.x, p.y); pose(e, "rainWind", 0); },
  octoDrop(e, s, w) { const d = s.data; s.windupTotal = s.t; d.spot = slamSpot(e, w.player.x, w.player.y, OCTO.drop.reach, {}); d.from = { x: e.x, y: e.y }; d.falling = false; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: OCTO.drop.r }; pose(e, "dropWind", 0); },
  octoFlare(e, s) { s.windupTotal = s.t; s.tele = null; pose(e, "flare", 0); },
});

export const OCTO_RUN = {
  octoSweep(e, s, w) { const S = OCTO.sweep, p = w.player;
    if (s.phase === "windup") { wind(e, s, "sweepWind"); if (s.t <= 0) { s.tele = null; const h = octoHeading(e); if (p.hp > 0 && inArc(e, p.x, p.y, h.x, h.y, octoRadius(e) + S.radius + .2, S.arc)) { if (octoHit(e, w, octoDmg(e, w, "octoSweep"), "octoSweep", { jumpable: true })) { const m = hyp(p.x - e.x, p.y - e.y) || 1; w.throwPlayer?.(e, { x: (p.x - e.x) / m, y: (p.y - e.y) / m }, S.push); } }
        octoBurst(e, e.x + h.x * 2, e.y + h.y * 2, 1.4, 4, .35); pose(e, "sweep", 0); toPhase(s, "active", A_("octoSweep").active); } return; }
    if (s.phase === "active") strikeK(e, s, "sweep", A_("octoSweep").active); simpleEnd(e, s, "octoSweep");
  },
  octoSlam(e, s, w) { const d = s.data, p = w.player, S = OCTO.slam;
    if (s.phase === "windup") { if (tracking(s, S.track)) { slamSpot(e, p.x, p.y, slamReach(e), d.spot); aimAt(e, d.spot.x, d.spot.y); s.tele.x = d.spot.x; s.tele.y = d.spot.y; }
      wind(e, s, "slamWind"); if (s.t <= 0) { s.tele = null; octoBurst(e, d.spot.x, d.spot.y, S.r, 0, .45); w.shake?.(.14, .2); if (p.hp > 0 && hyp(p.x - d.spot.x, p.y - d.spot.y) <= S.r + .15) octoHit(e, w, octoDmg(e, w, "octoSlam"), "octoSlam"); pose(e, "slam", 0); toPhase(s, "active", A_("octoSlam").active); } return; }
    if (s.phase === "active") strikeK(e, s, "slam", A_("octoSlam").active); simpleEnd(e, s, "octoSlam");
  },
  octoGrab(e, s, w) { grabRun(e, s, w); },
  octoInk(e, s, w) { const d = s.data, I = OCTO.ink;
    if (s.phase === "windup") { wind(e, s, "inkWind"); if (s.t <= 0) { s.tele = null; hazard(e, "ink", d.spot.x, d.spot.y, { r: I.r, warn: 0, life: I.life, every: I.every, tick: 0, dmg: octoDmg(e, w, "octoInk", I.share), src: "octoInk" }); octoBurst(e, d.spot.x, d.spot.y, I.r, 5, .6); w.say?.(OCTO.text.ink); pose(e, "ink", 0); toPhase(s, "active", A_("octoInk").active); } return; }
    if (s.phase === "active") strikeK(e, s, "ink", A_("octoInk").active); simpleEnd(e, s, "octoInk");
  },
  octoBite(e, s, w) { const B = OCTO.bite, p = w.player;
    if (s.phase === "windup") { wind(e, s, "biteWind"); if (s.t <= 0) { s.tele = null; const h = octoHeading(e); if (p.hp > 0 && inArc(e, p.x, p.y, h.x, h.y, octoRadius(e) + B.radius + .2, B.arc)) octoHit(e, w, octoDmg(e, w, "octoBite"), "octoBite"); octoBurst(e, e.x + h.x * 1.3, e.y + h.y * 1.3, .8, 0, .3); pose(e, "bite", 0); toPhase(s, "active", A_("octoBite").active); } return; }
    if (s.phase === "active") strikeK(e, s, "bite", A_("octoBite").active); simpleEnd(e, s, "octoBite");
  },
  octoPulse(e, s, w) { const d = s.data, P = OCTO.pulse, A = A_("octoPulse");
    if (s.phase === "windup") { wind(e, s, "pulseWind"); if (s.t <= 0) { s.tele = null; d.k = 0; d.n = 0; toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { d.k += w.dt; while (d.n < P.rings && d.k >= d.n * P.gap) { hazard(e, "pulse", e.x, e.y, { r: P.from, r2: P.from, warn: 0, life: P.travel, dmg: octoDmg(e, w, "octoPulse"), src: "octoPulse" }); octoBurst(e, e.x, e.y, 1.2, 6, .35); w.shake?.(.06, .12); d.n++; }
      pose(e, "pulse", Math.min(1, d.k / A.active)); if (s.t <= 0) { pose(e, null, 0); toPhase(s, "recover", A.recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  octoJet(e, s, w) { const d = s.data, J = OCTO.jet, p = w.player;
    if (s.phase === "windup") { if (tracking(s, J.track)) aimTrack(e, s, w, J.len, J.width); wind(e, s, "jetWind"); if (s.t <= 0) { s.tele = null; beam(e, "jet", Math.atan2(d.aim.y, d.aim.x), d.len, J.width); pose(e, "jet", 0); toPhase(s, "active", A_("octoJet").active); } return; }
    if (s.phase === "active") { const ex = e.x + d.aim.x * d.len, ey = e.y + d.aim.y * d.len;
      if (!d.hit && p.hp > 0 && segDist(p.x, p.y, e.x, e.y, ex, ey) <= J.width + .25) { d.hit = true; if (octoHit(e, w, octoDmg(e, w, "octoJet"), "octoJet")) w.throwPlayer?.(e, d.aim, J.push); }
      strikeK(e, s, "jet", A_("octoJet").active); if (s.t <= 0) { const B = octoBeamOf(e); B.kind = "fade"; B.t = 0; octoBurst(e, ex, ey, .7, 5, .35); pose(e, null, 0); toPhase(s, "recover", A_("octoJet").recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  // Searing Arc: the charge glow climbs the arm through the first 60% of the wind-up; then a thin aim line sweeps the marked arc once (a
  // preview of the cut); then the beam sweeps it, striking once where it crosses her.
  octoLaserArc(e, s, w) { const d = s.data, Lz = OCTO.laser, p = w.player, tot = s.windupTotal || 1;
    if (s.phase === "windup") { wind(e, s, "laserArcWind"); const u = 1 - Math.max(0, s.t) / tot;
      if (u >= .6) { const B = beam(e, "aim", d.a0 + angDiff(d.a1, d.a0) * (u - .6) / .4, Lz.reach, .04); B.kind = "aim"; }
      if (s.t <= 0) { s.tele = null; beam(e, "arc", d.a0, Lz.reach, Lz.width); d.k = 0; d.prev = d.a0; pose(e, "laserArc", 0); toPhase(s, "active", A_("octoLaserArc").active); } return; }
    if (s.phase === "active") { d.k += w.dt; const u = Math.min(1, d.k / Lz.sweep), B = octoBeamOf(e), a = d.a0 + angDiff(d.a1, d.a0) * u; B.a = a; e.octoBeamA = a;
      if (!d.hit && p.hp > 0) { const dx = p.x - e.x, dy = p.y - e.y, dist = hyp(dx, dy), pa = Math.atan2(dy, dx), swept = angDiff(a, d.prev), rel = angDiff(pa, d.prev), slack = Math.atan2(Lz.width + .2, Math.max(.5, dist));
        const between = swept >= 0 ? rel >= -slack && rel <= swept + slack : rel <= slack && rel >= swept - slack;
        if (dist <= Lz.reach + .2 && between) { d.hit = true; octoHit(e, w, octoDmg(e, w, "octoLaserArc"), "octoLaserArc"); octoBurst(e, p.x, p.y, .5, 7, .3); } }
      d.prev = a; pose(e, "laserArc", u);
      if (s.t <= 0) { B.kind = "fade"; B.t = 0; pose(e, null, 0); toPhase(s, "recover", A_("octoLaserArc").recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  // Lantern Lash: the arm drawn back, a thin aim line laid along the marked lane (it follows her for `track` of the wind-up); one lash.
  octoLaserLash(e, s, w) { const d = s.data, Lz = OCTO.laser, p = w.player;
    if (s.phase === "windup") { if (tracking(s, Lz.track)) aimTrack(e, s, w, Lz.len, Lz.lashWidth); wind(e, s, "laserLashWind"); beam(e, "aim", Math.atan2(d.aim.y, d.aim.x), d.len, .04);
      if (s.t <= 0) { s.tele = null; beam(e, "lash", Math.atan2(d.aim.y, d.aim.x), d.len, Lz.lashWidth); const ex = e.x + d.aim.x * d.len, ey = e.y + d.aim.y * d.len;
        if (p.hp > 0 && segDist(p.x, p.y, e.x, e.y, ex, ey) <= Lz.lashWidth + .25) { d.hit = true; octoHit(e, w, octoDmg(e, w, "octoLaserLash"), "octoLaserLash"); octoBurst(e, p.x, p.y, .5, 7, .3); }
        octoBurst(e, ex, ey, .6, 7, .3); pose(e, "laserLash", 0); toPhase(s, "active", A_("octoLaserLash").active); } return; }
    if (s.phase === "active") { strikeK(e, s, "laserLash", A_("octoLaserLash").active); if (s.t <= 0) { const B = octoBeamOf(e); B.kind = "fade"; B.t = 0; pose(e, null, 0); toPhase(s, "recover", A_("octoLaserLash").recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  octoAscend(e, s, w) { const S = OCTO.sky, p = w.player, A = A_("octoAscend");
    if (s.phase === "windup") { wind(e, s, "ascend"); e.octoInflate = Math.min(1, 1 - Math.max(0, s.t) / (s.windupTotal || 1)); if (s.t <= 0) { s.tele = null;
        if (p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= S.gust + .15) { if (octoHit(e, w, octoDmg(e, w, "octoAscend"), "octoAscend")) { const m = hyp(p.x - e.x, p.y - e.y) || 1; w.throwPlayer?.(e, { x: (p.x - e.x) / m, y: (p.y - e.y) / m }, S.gustPush); } }
        octoBurst(e, e.x, e.y, S.gust, 6, .5); e.octoAir = true; e.flying = true; e.octoMedium = "sky"; e.octoSkyLeft = S.time; e.octoInflate = 1; e.octoFar = 0; e.octoStuck = 0; w.say?.(OCTO.text.rise); pose(e, "ascend", 1); toPhase(s, "active", A.active); } return; }
    simpleEnd(e, s, "octoAscend");
  },
  octoWhirl(e, s, w) { const d = s.data, W = OCTO.whirl, p = w.player, A = A_("octoWhirl");
    if (s.phase === "windup") { wind(e, s, "whirl"); e.octoSpin = (Number(e.octoSpin) || 0) + w.dt * 2 * (1 - Math.max(0, s.t) / (s.windupTotal || 1)); if (s.t <= 0) { d.tick = 0; toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { e.octoSpin = (Number(e.octoSpin) || 0) + w.dt * 4; s.tele.x = e.x; s.tele.y = e.y; const eye = d.eye >= 0 ? e.octoFx.marks[d.eye] : null; if (eye?.on) { eye.x = e.x; eye.y = e.y; } pose(e, "whirl", 1 - Math.max(0, s.t) / A.active);
      const dist = hyp(p.x - e.x, p.y - e.y); if (p.hp > 0 && dist <= W.r) w.pull?.(e, W.pull * w.dt, W.r + .5);
      d.tick -= w.dt; if (d.tick <= 0) { d.tick = W.every; if (p.hp > 0 && dist <= W.eye + octoRadius(e)) { if (octoHit(e, w, octoDmg(e, w, "octoWhirl", W.share), "octoWhirl")) w.octoHull?.(W.hull); } }
      if (s.t <= 0) { s.tele = null; d.eye = unmark(e, d.eye); e.octoSpin = 0; pose(e, null, 0); toPhase(s, "recover", A.recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  octoRise(e, s) { const A = A_("octoRise");
    if (s.phase === "windup") { wind(e, s, "riseWind"); if (s.t <= 0) toPhase(s, "active", A.active); return; }
    if (s.phase === "active") { pose(e, "rise", 1 - Math.max(0, s.t) / A.active); if (s.t <= 0) { pose(e, null, 0); toPhase(s, "recover", A.recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  octoKeel(e, s, w) { const d = s.data, Kl = OCTO.keel, p = w.player;
    if (s.phase === "windup") { wind(e, s, "keel"); if (s.t <= 0) { s.tele = null; octoBurst(e, d.spot.x, d.spot.y, Kl.r, 4, .45); w.shake?.(.12, .2);
        if (p.hp > 0 && hyp(p.x - d.spot.x, p.y - d.spot.y) <= Kl.r + .15 && octoHit(e, w, octoDmg(e, w, "octoKeel"), "octoKeel")) { w.octoHull?.(Kl.hull); w.say?.(OCTO.text.keel); }
        pose(e, "keel", 1); toPhase(s, "active", A_("octoKeel").active); } return; }
    simpleEnd(e, s, "octoKeel");
  },
  octoSound(e, s, w) { const d = s.data, S = OCTO.sound, p = w.player, A = A_("octoSound");
    if (s.phase === "windup") { wind(e, s, "riseWind"); d.spot.x = p.x; d.spot.y = p.y; s.tele.x = p.x; s.tele.y = p.y; if (s.t <= 0) { e.octoSub = true; e.untargetable = true; d.k = 0; toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { d.k += w.dt;
      if (s.t > S.lock) { d.spot.x = p.x; d.spot.y = p.y; } // its shadow runs at her; the circle holds for the last `lock` s
      s.tele.x = d.spot.x; s.tele.y = d.spot.y;
      const dx = d.spot.x - e.x, dy = d.spot.y - e.y, m = hyp(dx, dy); if (m > .05) { const step = Math.min(m, S.speed * w.dt); w.move?.(e, dx / m * step, dy / m * step, { phase: false }); }
      pose(e, "riseWind", 1);
      if (s.t <= 0) { s.tele = null; e.octoSub = false; e.untargetable = false; octoBurst(e, d.spot.x, d.spot.y, S.r, 4, .6); w.shake?.(.16, .25); if (p.hp > 0 && hyp(p.x - d.spot.x, p.y - d.spot.y) <= S.r + .15) octoHit(e, w, octoDmg(e, w, "octoSound"), "octoSound"); pose(e, "drop", 1); toPhase(s, "recover", A.recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  octoLash(e, s, w) { const d = s.data, L = OCTO.lash, p = w.player;
    if (s.phase === "windup") { wind(e, s, "lashWind"); if (s.t <= 0) { s.tele = null; const ex = e.x + d.aim.x * L.len, ey = e.y + d.aim.y * L.len; if (p.hp > 0 && segDist(p.x, p.y, e.x, e.y, ex, ey) <= L.width + .25) octoHit(e, w, octoDmg(e, w, "octoLash"), "octoLash"); octoBurst(e, e.x + d.aim.x * L.len * .8, e.y + d.aim.y * L.len * .8, .8, 0, .3); pose(e, "lash", 0); toPhase(s, "active", A_("octoLash").active); } return; }
    if (s.phase === "active") strikeK(e, s, "lash", A_("octoLash").active); simpleEnd(e, s, "octoLash");
  },
  octoRain(e, s) { if (s.phase === "windup") { wind(e, s, "rainWind"); if (s.t <= 0) { pose(e, "rain", 0); toPhase(s, "active", A_("octoRain").active); } return; } if (s.phase === "active") strikeK(e, s, "rain", A_("octoRain").active); simpleEnd(e, s, "octoRain"); },
  octoDrop(e, s, w) { const d = s.data, D = OCTO.drop, p = w.player, A = A_("octoDrop");
    if (s.phase === "windup") { if (tracking(s, D.track)) { slamSpot(e, p.x, p.y, D.reach, d.spot); s.tele.x = d.spot.x; s.tele.y = d.spot.y; }
      wind(e, s, "dropWind"); if (s.t <= 0) { d.falling = true; d.k = 0; d.from.x = e.x; d.from.y = e.y; d.alt = Number(e.octoAlt) || OCTO.media.sky.alt; toPhase(s, "active", A.active); } return; }
    if (s.phase === "active" && d.falling) { d.k += w.dt; const u = Math.min(1, d.k / D.fall), nx = d.from.x + (d.spot.x - d.from.x) * u, ny = d.from.y + (d.spot.y - d.from.y) * u;
      if (!w.open || w.open(nx, ny) || w.oceanAt?.(nx, ny)) { e.x = nx; e.y = ny; } e.octoAlt = d.alt * (1 - u * u); pose(e, "drop", u);
      if (u >= 1) { d.falling = false; s.tele = null; land(e); e.octoMedium = octoMediumOf(e, w); octoBurst(e, d.spot.x, d.spot.y, D.r, 2, .6); w.shake?.(.2, .3); w.say?.(OCTO.text.land);
        if (p.hp > 0 && hyp(p.x - d.spot.x, p.y - d.spot.y) <= D.r + .15) octoHit(e, w, octoDmg(e, w, "octoDrop"), "octoDrop"); } return; }
    if (s.phase === "active") { if (s.t <= 0) { pose(e, null, 0); toPhase(s, "recover", A.recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  octoFlare(e, s, w) { if (s.phase === "windup") { wind(e, s, "flare"); if (s.t <= 0) { e.octoFlared = true; octoBurst(e, e.x, e.y, 1.2, 8, 1.4); w.say?.(OCTO.text.flare); w.octoCallAlly?.(e); pose(e, "flare", 1); toPhase(s, "active", A_("octoFlare").active); } return; } simpleEnd(e, s, "octoFlare"); },
};
function grabRun(e, s, w) {
  const d = s.data, p = w.player, G = OCTO.grab, A = A_("octoGrab");
  if (s.phase === "windup") { wind(e, s, "grabWind"); if (s.t <= 0) { s.tele = null; pose(e, "grabRun", 0); toPhase(s, "active", A.active); } return; }
  if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0); return; }
  if (!d.caught) {
    d.run += w.dt; const u = Math.min(1, d.run / G.run), tip = G.reach * u, lx = e.x + d.aim.x * tip, ly = e.y + d.aim.y * tip; // the arm's tip, running out along the lane
    aimAt(e, lx, ly); pose(e, "grabRun", u);
    if (p.hp > 0 && segDist(p.x, p.y, e.x, e.y, lx, ly) <= G.width + .25 && w.spinoHold?.(e, octoGrabHold(G) + G.guard)) {
      d.caught = true; d.t = 0; e.octoGrabLeft = e.octoGrabTotal = octoGrabHold(G); e.octoMash = 0; e.octoHolding = true; pose(e, "grabHold", 0); w.say?.(OCTO.text.grab); w.shake?.(.1, .15); return; }
    if (d.run > G.run + .1) { pose(e, null, 0); toPhase(s, "recover", A.recover + G.whiff); }
    return; }
  if (d.done) { if (s.phase === "active") toPhase(s, "recover", A.recover); return; }
  if (!(p.hp > 0)) { letGo(e, s, w); toPhase(s, "recover", A.recover); return; }
  d.t += w.dt; const h = octoHeading(e), left = octoGrabTick(e, w.dt, G); e.octoLift = Math.min(1, d.t / G.lift);
  const cx = e.x + h.x * G.carry, cy = e.y + h.y * G.carry; w.carry?.(cx, cy); aimAt(e, cx, cy);
  pose(e, d.t >= G.lift ? "squeeze" : "grabHold", d.t >= G.lift ? ((d.t - G.lift) % G.every) / G.every : d.t / G.lift);
  if (d.t >= G.lift && d.n < G.ticks && d.t >= G.lift + d.n * G.every) { d.n++; octoHit(e, w, octoDmg(e, w, "octoGrab", G.share), "octoGrab", { piercing: true, grab: true }); octoBurst(e, p.x, p.y, .55, 4, .25); if (d.n === 1) w.say?.(OCTO.text.squeeze); }
  if (!(left > 0) || s.t <= 0) {
    if (d.n < G.ticks) { letGo(e, s, w, .9); w.say?.(OCTO.text.slipped); pose(e, null, 0); toPhase(s, "recover", A.recover); return; } // struggled free: no bite
    letGo(e, s, w, .5); octoHit(e, w, octoDmg(e, w, "octoGrab", G.end), "octoGrab", { piercing: true, grab: true }); w.stun?.(G.knock); w.shake?.(.12, .2); octoBurst(e, p.x, p.y, .8, 0, .4); w.say?.(OCTO.text.bitten); pose(e, "grabBite", 1); toPhase(s, "recover", A.recover); }
}

// ---------------------------------------------------------------- the rival interface (the sky-whale's duel: exposed, not wired)
// Where it is and in what medium, for the other side of a duel (one object a creature, reused). Altitude in tiles.
export function octoRivalView(e) { const v = e.octoRivalView || (e.octoRivalView = { x: 0, y: 0, alt: 0, medium: "land", busy: false, alive: true }); v.x = Number(e.x) || 0; v.y = Number(e.y) || 0; v.alt = Number(e.octoAlt) || 0; v.medium = e.octoMedium || "land"; v.busy = !!e.octoRival; v.alive = !e.dead && (Number(e.hp) || 0) > 0; return v; }
// A rival's blow: never below `hold` of its health (the kill is the Wayfarer's, as in the dino duel), never while it is under the water or
// coming out of a hatch. Returns what it took.
export const OCTO_RIVAL = Object.freeze({ hold: .3, flinch: .2 });
export function takeRivalHit(e, amount) {
  if (!e || e.dead || e.octoSub || e.octoEntry || !(amount > 0)) return 0;
  const floor = Math.ceil((Number(e.maxHp) || 0) * OCTO_RIVAL.hold), before = Number(e.hp) || 0, after = Math.max(Math.min(before, floor), before - amount);
  e.hp = after; e.hitFlash = .18; e.hitStun = Math.max(Number(e.hitStun) || 0, OCTO_RIVAL.flinch); e.octoRivalTaken = (Number(e.octoRivalTaken) || 0) + (before - after); return before - after;
}
// Busy with its rival (a duel under way) or not: the flag a later duel reads and writes.
export function setRivalBusy(e, rivalId = null) { if (e) e.octoRival = rivalId == null ? null : String(rivalId); return !!e?.octoRival; }
export const octoBusyWithRival = (e) => !!e?.octoRival;
// Its rival kit: the laser tentacle first (its answer to rockets, Tim 2026-12-18), then the Siphon Lance and, close, the sweep. The blow it
// would aim at a rival `view` ({ x, y, alt }): the first whose reach covers the slant distance (altitude counted); deterministic. Null
// when nothing reaches. (One result object, reused.)
export const OCTO_RIVAL_KIT = Object.freeze([
  Object.freeze({ id: "octoLaserLash", reach: OCTO.laser.len, share: 1, sky: true }),
  Object.freeze({ id: "octoLaserArc", reach: OCTO.laser.reach, share: 1, sky: true }),
  Object.freeze({ id: "octoJet", reach: OCTO.jet.len, share: 1, sky: true }),
  Object.freeze({ id: "octoSweep", reach: OCTO.sweep.radius + 1, share: 1, sky: false }),
]);
const RIVAL_BLOW = { id: "", damage: 0, reach: 0 };
export function octoRivalBlow(e, view, w = null) {
  if (!e || e.dead || !view) return null; const flat = hyp((Number(view.x) || 0) - e.x, (Number(view.y) || 0) - e.y), up = Math.abs((Number(view.alt) || 0) - (Number(e.octoAlt) || 0)), dist = hyp(flat, up);
  for (const k of OCTO_RIVAL_KIT) { if (up > 1 && !k.sky) continue; if (dist > k.reach) continue; RIVAL_BLOW.id = k.id; RIVAL_BLOW.reach = k.reach; RIVAL_BLOW.damage = octoDmg(e, w, k.id, k.share); return RIVAL_BLOW; }
  return null;
}
export { isOctopus };
