// The Breakers (docs/machine-homeworld-story.md, the Crown; Tim, 2026-12-10): the Machine Queen's machine champions, assembled by her
// distributors (crown-spawner.ts). Buff porcelain bruisers built like a lineman and a bodybuilder: a small head sunk between huge
// shoulder plates, a grille of red slots for a jaw and one vertical red slit for a face (the slit is the main tell). The right hand
// holds an oversized cleaver; the left arm reconfigures between a cannon, an extending fist, a hammer and a shield; enraged, the left
// arm becomes a second cleaver and the Breaker chases the Wayfarer down with strings of chops. A self-contained piece: the quest chain
// lays Breakers in the Crown (and the Great Kiln's bridge) later; nothing here places one.
//
// The moves (spread into monster-pack.ts ATTACK_MODULES; every one telegraphed on the ground as the Queen's are):
//   breakerChop    the cleaver rises overhead, the slit flares; a short lane before him (rect).
//   breakerSweep   the cleaver drawn back low across his body; a wide arc (arc).
//   breakerCharge  a dropped shoulder and two foot scrapes; the full lane marked, then he runs it and does not turn (lane).
//   breakerShift   the left arm's plates clatter apart and close into its next form (no damage: its own glow cues it).
//   breakerCannon  the barrel glows root to muzzle; the aim follows, then locks before the shot (rect).
//   breakerFist    the arm cocks back, the fist swells; a lane that widens toward its end, as the fist grows (wedge).
//   breakerHammer  the mallet raised high; a circle where it will land (circle).
//   breakerShield  he braces; the shield face shimmers while it deflects ranged shots (they glance away, never back at the Wayfarer);
//                  melee still lands; the shimmer fades before the shield drops (no damage).
//   breakerFury    enraged only: strings of three to five chops, alternate hands, each lurching forward, each marked (circle) from the
//                  moment the last one lands.
//
// The pose contract the art reads (never timing): e.breakerPose (null | "chopWind" | "chop" | "sweepWind" | "sweep" | "chargeWind" |
//   "charge" | "shift" | "cannonWind" | "cannon" | "fistWind" | "fist" | "hammerWind" | "hammer" | "brace" | "furyWind" | "fury"),
//   e.breakerArm (one of BREAKER.arms, or "cleaver" enraged), e.breakerShift (0..1 through a reconfigure), e.breakerFist (0..1: the
//   fist's reach), e.breakerShield (seconds the shield has left), e.breakerHand ("R" | "L": the fury's chop), e.breakerRage, e.breakerAim.
//
// Every number is in BREAKER and BREAKER_ATTACKS; every choice is hashed from stable ids (no Math.random); nothing is allocated per frame
// past a move's own small record (s.data, made once when the move begins, as every pack move does).
import { hashSeed } from "./random.js?v=r1244-72854d09bb42";

const TAU = Math.PI * 2;
export const BREAKER_KIND = "breaker";
export const BREAKER = {
  version: 1,
  arms: ["cannon", "fist", "hammer", "shield"],
  // the left arm reconfigures (breakerShift) once `armUses` of its moves are spent, or when its form has no move for where the Wayfarer
  // stands. `far`: beyond this many tiles the next form is drawn from `farForms`, nearer from `nearForms` (hashed which).
  armUses: 2, far: 4.2, farForms: ["cannon", "fist", "shield"], nearForms: ["hammer", "fist", "shield"],
  // enraged below `below` of its health (once; breakerEnrage forces it): speed and cooldowns multiply by these
  enrage: { below: .35, speed: 1.22, cooldown: .78 },
  chop: { reach: 1.9, width: .55 },          // a lane `reach` past the body, `width` its half-width
  sweep: { reach: 2.1, arc: 170 },            // an arc `reach` past the body, `arc` degrees
  charge: { length: 6.5, width: .7, speed: 10, min: 2.5 }, // the lane; he runs `speed` tiles a second; never begun down a lane under `min`
  cannon: { length: 9, width: .38, track: .55, turn: 3.2 }, // the aim follows at `turn` rad/s for the windup's first `track` share, then locks
  fist: { length: 5, near: .35, far: .95, out: .22 }, // the lane's half-width near the body and at its end; the fist's reach out in `out` s
  hammer: { reach: 2.6, r: 1.3 },             // the circle: on the Wayfarer, at most `reach` tiles before the body
  shield: { time: 4.5, fade: .9, front: 100 }, // it deflects for `time` s; the shimmer fades over the last `fade` s; `front` degrees either side
  fury: { chops: [3, 4, 4, 5], every: .42, reach: 1.25, r: .95, lurch: .55 }, // each chop lands `reach` before the body in `r`
  turn: 4, // radians a second it turns toward the Wayfarer between moves
  text: {
    enrage: "The Breaker's arm sheds its plates and a second cleaver unfolds. The slit in its face burns solid red.",
    shift: "Plates clatter on the Breaker's arm. It's choosing.",
  },
};
// The moves. Times are seconds; `damage` multiplies the Breaker's damage; `arm`: the left arm's form the move needs.
export const BREAKER_ATTACKS = {
  breakerChop: { id: "breakerChop", name: "Cleaver Chop", range: [0, 2.6], cooldown: 2.8, windup: .7, recover: .7, damage: 1.15, los: true, tags: ["melee"], text: "The cleaver rises overhead and the slit in its face flares. A short lane is marked before it: step off it." },
  breakerSweep: { id: "breakerSweep", name: "Cleaver Sweep", range: [0, 2.8], cooldown: 4, windup: .8, recover: .75, damage: .95, los: true, tags: ["melee"], text: "The cleaver is drawn back low across its body and the slit narrows. A wide arc is marked: get out of it, or roll through." },
  breakerCharge: { id: "breakerCharge", name: "Lineman's Charge", range: [3, 7.5], cooldown: 7, windup: .95, active: 1, recover: .8, damage: 1.2, los: true, tags: ["charge"], text: "It drops a shoulder and scrapes one foot twice. The whole lane is marked; then it runs it and does not turn. Step aside." },
  breakerShift: { id: "breakerShift", name: "Reconfigure", range: [0, 14], cooldown: 1.5, windup: .55, recover: .2, damage: 0, tags: ["buff"], text: "The plates on its left arm clatter apart and close into a new shape. Each shape has its own move: learn the silhouettes." },
  breakerCannon: { id: "breakerCannon", name: "Arm Cannon", arm: "cannon", range: [2.5, 9], cooldown: 4.2, windup: 1, recover: .6, damage: .8, los: true, tags: ["ranged"], text: "The barrel glows from root to muzzle and an aim line follows you, then locks. Move off the line once it stops." },
  breakerFist: { id: "breakerFist", name: "Extending Fist", arm: "fist", range: [1.2, 5.5], cooldown: 4.6, windup: .85, active: .3, recover: .7, damage: 1, los: true, tags: ["melee"], text: "The arm cocks back and the fist swells. The lane widens toward its end, because the fist grows as it reaches." },
  breakerHammer: { id: "breakerHammer", name: "Hammer Slam", arm: "hammer", range: [0, 3.6], cooldown: 4.8, windup: .9, recover: .85, damage: 1.3, tags: ["melee", "ground"], text: "The mallet is raised high and a circle is marked where it will land. Leave the circle." },
  breakerShield: { id: "breakerShield", name: "Shield Brace", arm: "shield", range: [2, 14], cooldown: 9, windup: .45, recover: .25, damage: 0, tags: ["buff"], text: "It braces behind its shield. While the face shimmers your shots glance away; your blade still lands. The shimmer fades before the shield drops." },
  breakerFury: { id: "breakerFury", name: "Breaker's Fury", range: [0, 3.4], cooldown: 4.5, windup: .6, active: 2.6, recover: .9, damage: .7, tags: ["melee"], text: "Enraged, it chops with both cleavers by turns, three to five times, lurching forward with each. Every chop's spot is marked as the last one lands: back away or roll aside." },
};
export const BREAKER_MOVES = Object.keys(BREAKER_ATTACKS);
const ARM_MOVE = { cannon: "breakerCannon", fist: "breakerFist", hammer: "breakerHammer", shield: "breakerShield" };

// ---------------------------------------------------------------- the helpers monster-pack.ts hands over
let K = null;
export function installBreakerKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const A_ = (id) => BREAKER_ATTACKS[id];
const dmg = (e, id, share = 1) => Math.max(1, Math.ceil(K.damageOf(e, id) * share));
function hit(e, w, n, id) { return !!w.hurt(e, n, { jumpable: false, source: id }); }
const wrapAngle = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
export const isBreaker = (e) => e?.kind === BREAKER_KIND;
function aimOf(e) { const a = e.breakerAim; if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.y) || !(a.x || a.y)) e.breakerAim = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.breakerAim; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const a = aimOf(e); a.x = x / m; a.y = y / m; if (Math.abs(a.x) > .05) e.facingX = a.x >= 0 ? 1 : -1; }
// Distance of (px, py) along and across a lane from (x, y) along (ux, uy).
function along(px, py, x, y, ux, uy) { return (px - x) * ux + (py - y) * uy; }
function across(px, py, x, y, ux, uy) { return Math.abs((px - x) * -uy + (py - y) * ux); }
function lurch(e, w, ux, uy, dist) { const n = Math.max(1, Math.ceil(dist / .25)); for (let i = 0; i < n; i++) if (!w.move(e, ux * dist / n, uy * dist / n)) return false; return true; }

// The pose contract's resting values; a fresh Breaker's arm is hashed from its id.
export const breakerPoseDefaults = () => ({ breakerPose: null, breakerShift: 0, breakerFist: 0, breakerShield: 0, breakerHand: "R", breakerRage: false });
export function breakerArmOf(e) {
  if (e.breakerRage) return "cleaver";
  if (!BREAKER.arms.includes(e.breakerArm)) e.breakerArm = BREAKER.arms[hashSeed(`${e?.id}:breaker-arm`) % BREAKER.arms.length];
  return e.breakerArm;
}
// The next form a reconfigure takes: from the far or near list by the Wayfarer's distance, never the form it has now (hashed). Pure.
export function breakerNextArm(e, seq, d) {
  const list = (d > BREAKER.far ? BREAKER.farForms : BREAKER.nearForms).filter((f) => f !== e.breakerArm);
  return list[hashSeed(`${e?.id}:breaker-shift:${seq}`) % list.length];
}
// Whether the arm's form has a move for a Wayfarer `d` tiles off.
function armFits(e, d) { const id = ARM_MOVE[breakerArmOf(e)]; if (!id) return true; const [lo, hi] = A_(id).range; return d >= lo && d <= hi + K.bodyRadius(e); }
// The Breaker enrages (below BREAKER.enrage.below of its health, or forced: the Crown's third phase calls this). Once.
export function breakerEnrage(e, w = null) {
  if (!isBreaker(e) || e.breakerRage || e.dead) return false;
  const R = BREAKER.enrage; e.breakerRage = true; e.breakerArm = "cleaver"; e.breakerShield = 0; e.breakerShift = 0;
  e.speedMultiplier = (Number(e.speedMultiplier) || 1) * R.speed; e.attackCooldownScale = (Number(e.attackCooldownScale) || 1) * R.cooldown;
  w?.say?.(BREAKER.text.enrage); return true;
}

// ---------------------------------------------------------------- every frame, before the shared brain
// The shield's clock, the enrage, the turn. True when its frame is spent (dead).
export function breakerFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  if (e.dead) { e.breakerShield = 0; return true; }
  breakerArmOf(e);
  if (e.breakerShield > 0) e.breakerShield = Math.max(0, e.breakerShield - w.dt);
  if (!e.breakerRage && (Number(e.hp) || 0) <= (Number(e.maxHp) || 1) * BREAKER.enrage.below) breakerEnrage(e, w);
  if (s?.attack !== "breakerShift" && e.breakerShift > 0) e.breakerShift = 0;
  if (!s?.attack && e.aggro) { const p = w.player, a = aimOf(e), cur = Math.atan2(a.y, a.x), diff = wrapAngle(Math.atan2(p.y - e.y, p.x - e.x) - cur), k = cur + Math.max(-BREAKER.turn * w.dt, Math.min(BREAKER.turn * w.dt, diff)); face(e, Math.cos(k), Math.sin(k)); }
  return false;
}
// Which moves it may begin: the arm's moves only in their form, the fury only enraged, a reconfigure only when the arm is spent or has
// nothing for where the Wayfarer stands, the shield never while it is up, the charge only down a lane long enough to run.
export function breakerCan(e, s, w, id) {
  const A = A_(id); if (!A) return true;
  const rage = !!e.breakerRage, p = w.player, d = hyp(p.x - e.x, p.y - e.y);
  if (id === "breakerFury") return rage;
  if (A.arm) return !rage && breakerArmOf(e) === A.arm && !(id === "breakerShield" && e.breakerShield > 0);
  if (id === "breakerShift") return !rage && ((Number(e.breakerUses) || 0) >= BREAKER.armUses || !armFits(e, d));
  if (id === "breakerCharge") { const m = d || 1; return K.rayLength(w, e, { x: (p.x - e.x) / m, y: (p.y - e.y) / m }, BREAKER.charge.length) >= BREAKER.charge.min; }
  return true;
}
// A reload: no move resumes mid-way; its arm, uses and rage are kept, the shield drops.
export function resetBreakerRuntime(e) { e.breakerPose = null; e.breakerShift = 0; e.breakerFist = 0; e.breakerShield = 0; return e; }

// ---------------------------------------------------------------- the shield's deflection (game.ts updateProjectiles reads it)
// Whether shot `q` (one of the Wayfarer's, moving along dx, dy) strikes the Breaker's raised shield: the shield is up and the shot comes
// at its face (within `front` degrees of where it faces).
export function breakerDeflects(e, q) {
  if (!isBreaker(e) || !(e.breakerShield > 0) || !q || q.hostile) return false;
  const a = aimOf(e), m = hyp(Number(q.dx) || 0, Number(q.dy) || 0); if (!(m > 1e-6)) return false;
  return (-(q.dx * a.x + q.dy * a.y) / m) >= Math.cos(BREAKER.shield.front * Math.PI / 180);
}
// The shot glances off: turned along the shield's face (to whichever side it was already leaning), so it never comes back at the
// Wayfarer, who stands before the shield; it passes the Breaker by (marked hit) and flies on.
export function glanceShot(e, q) {
  const a = aimOf(e), side = (q.dx * -a.y + q.dy * a.x) >= 0 ? 1 : -1, tx = -a.y * side, ty = a.x * side;
  q.dx = tx * .94 + a.x * .34; q.dy = ty * .94 + a.y * .34; const m = hyp(q.dx, q.dy) || 1; q.dx /= m; q.dy /= m;
  (q.hits ||= {})[e.id] = true; q.glanced = true; return q;
}

// ---------------------------------------------------------------- the moves
function chopLane(e) { return K.bodyRadius(e) + BREAKER.chop.reach; }
function hammerSpot(e, t, out) { const R = BREAKER.hammer.reach + K.bodyRadius(e), dx = t.x - e.x, dy = t.y - e.y, m = hyp(dx, dy); if (m <= R) { out.x = t.x; out.y = t.y; } else { out.x = e.x + dx / m * R; out.y = e.y + dy / m * R; } return out; }
export const BREAKER_START = {
  breakerChop(e, s) { const d = s.data; s.windupTotal = s.t; s.tele = { type: "rect", aim: d.aim, length: chopLane(e), width: BREAKER.chop.width }; e.breakerPose = "chopWind"; face(e, d.aim.x, d.aim.y); },
  breakerSweep(e, s) { const d = s.data; s.windupTotal = s.t; s.tele = { type: "arc", aim: d.aim, radius: K.bodyRadius(e) + BREAKER.sweep.reach, arc: BREAKER.sweep.arc }; e.breakerPose = "sweepWind"; face(e, d.aim.x, d.aim.y); },
  breakerCharge(e, s, w) { const C = BREAKER.charge, d = s.data; s.windupTotal = s.t; d.len = Math.max(1, K.rayLength(w, e, d.aim, C.length)); d.run = 0; d.hit = false; d.from = { x: e.x, y: e.y }; s.tele = { type: "lane", aim: d.aim, length: d.len, width: C.width }; e.breakerPose = "chargeWind"; face(e, d.aim.x, d.aim.y); },
  breakerShift(e, s, w) { const d = s.data, p = w.player; s.windupTotal = s.t; d.to = breakerNextArm(e, s.seq, hyp(p.x - e.x, p.y - e.y)); s.tele = { type: "brace" }; e.breakerPose = "shift"; e.breakerShift = 0; w.say?.(BREAKER.text.shift); },
  breakerCannon(e, s, w) { const C = BREAKER.cannon, d = s.data; s.windupTotal = s.t; d.len = Math.max(1, K.rayLength(w, e, d.aim, C.length)); s.tele = { type: "rect", aim: d.aim, length: d.len, width: C.width, locked: false }; e.breakerPose = "cannonWind"; face(e, d.aim.x, d.aim.y); },
  breakerFist(e, s, w) { const F = BREAKER.fist, d = s.data; s.windupTotal = s.t; d.len = Math.max(1, K.rayLength(w, e, d.aim, F.length + K.bodyRadius(e))); d.out = 0; d.hit = false; s.tele = { type: "wedge", aim: d.aim, length: d.len, near: F.near, far: F.far }; e.breakerPose = "fistWind"; e.breakerFist = 0; face(e, d.aim.x, d.aim.y); },
  breakerHammer(e, s) { const H = BREAKER.hammer, d = s.data; s.windupTotal = s.t; d.spot = hammerSpot(e, d.target, { x: 0, y: 0 }); s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: H.r }; e.breakerPose = "hammerWind"; face(e, d.aim.x, d.aim.y); },
  breakerShield(e, s) { s.windupTotal = s.t; s.tele = { type: "shimmer" }; e.breakerPose = "brace"; face(e, s.data.aim.x, s.data.aim.y); },
  breakerFury(e, s) { const F = BREAKER.fury, d = s.data; s.windupTotal = s.t; d.n = 0; d.next = 0; d.chops = F.chops[hashSeed(`${e.id}:breaker-fury:${s.seq}`) % F.chops.length];
    d.spot = { x: e.x + d.aim.x * (K.bodyRadius(e) + F.reach), y: e.y + d.aim.y * (K.bodyRadius(e) + F.reach) }; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: F.r }; e.breakerPose = "furyWind"; e.breakerHand = "R"; face(e, d.aim.x, d.aim.y); },
};
function armUsed(e) { e.breakerUses = (Number(e.breakerUses) || 0) + 1; }
function inLane(p, e, a, len, half) { const f = along(p.x, p.y, e.x, e.y, a.x, a.y); return f >= -.2 && f <= len + .3 && across(p.x, p.y, e.x, e.y, a.x, a.y) <= half + .3; }
export const BREAKER_RUN = {
  breakerChop(e, s, w) { const d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.breakerPose = "chop"; if (inLane(p, e, d.aim, chopLane(e), BREAKER.chop.width) && w.los(e, p)) hit(e, w, dmg(e, "breakerChop"), "breakerChop"); K.toPhase(s, "recover", A_("breakerChop").recover); } return; }
    if (s.phase === "recover" && s.t <= 0) e.breakerPose = null; },
  breakerSweep(e, s, w) { const d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.breakerPose = "sweep"; const r = K.bodyRadius(e) + BREAKER.sweep.reach, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy);
        if (m <= r + .3 && (m < .25 || Math.acos(Math.max(-1, Math.min(1, (dx * d.aim.x + dy * d.aim.y) / m))) <= BREAKER.sweep.arc * Math.PI / 360) && w.los(e, p)) hit(e, w, dmg(e, "breakerSweep"), "breakerSweep");
        K.toPhase(s, "recover", A_("breakerSweep").recover); } return; }
    if (s.phase === "recover" && s.t <= 0) e.breakerPose = null; },
  breakerCharge(e, s, w) { const C = BREAKER.charge, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.breakerPose = "charge"; K.toPhase(s, "active", Math.min(A_("breakerCharge").active, d.len / C.speed + .05)); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.breakerPose = null; return; }
    const step = Math.min(C.speed * w.dt, Math.max(0, d.len - d.run)), ok = step > 0 && lurch(e, w, d.aim.x, d.aim.y, step); d.run += step; // the lane as marked: it does not turn
    if (!d.hit && d.from) { const f = along(p.x, p.y, d.from.x, d.from.y, d.aim.x, d.aim.y); // inside the lane as drawn, up to his front
      if (f >= -.2 && f <= Math.min(d.run + K.bodyRadius(e), d.len + .3) && across(p.x, p.y, d.from.x, d.from.y, d.aim.x, d.aim.y) <= C.width + .3) { d.hit = true; hit(e, w, dmg(e, "breakerCharge"), "breakerCharge"); } }
    if (!ok || d.run >= d.len - 1e-6 || s.t <= 0) { e.breakerPose = "chop"; K.toPhase(s, "recover", A_("breakerCharge").recover); } },
  breakerShift(e, s, w) { const d = s.data;
    if (s.phase === "windup") { e.breakerShift = Math.min(1, 1 - Math.max(0, s.t) / (s.windupTotal || 1)); if (s.t <= 0) { s.tele = null; e.breakerArm = d.to; e.breakerUses = 0; e.breakerShift = 0; e.breakerPose = null; K.toPhase(s, "recover", A_("breakerShift").recover); } return; } },
  breakerCannon(e, s, w) { const C = BREAKER.cannon, d = s.data, p = w.player;
    if (s.phase === "windup") {
      const k = 1 - Math.max(0, s.t) / (s.windupTotal || 1);
      if (k < C.track) { const cur = Math.atan2(d.aim.y, d.aim.x), diff = wrapAngle(Math.atan2(p.y - e.y, p.x - e.x) - cur), a = cur + Math.max(-C.turn * w.dt, Math.min(C.turn * w.dt, diff)); d.aim.x = Math.cos(a); d.aim.y = Math.sin(a); face(e, d.aim.x, d.aim.y); d.len = Math.max(1, K.rayLength(w, e, d.aim, C.length)); if (s.tele) s.tele.length = d.len; }
      else if (s.tele) s.tele.locked = true;
      if (s.t <= 0) { s.tele = null; e.breakerPose = "cannon"; if (inLane(p, e, d.aim, d.len, C.width) && w.los(e, p, true)) hit(e, w, dmg(e, "breakerCannon"), "breakerCannon"); armUsed(e); K.toPhase(s, "recover", A_("breakerCannon").recover); }
      return; }
    if (s.phase === "recover" && s.t <= 0) e.breakerPose = null; },
  breakerFist(e, s, w) { const F = BREAKER.fist, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { e.breakerPose = "fist"; armUsed(e); K.toPhase(s, "active", A_("breakerFist").active); } return; }
    if (s.phase === "recover") { e.breakerFist = Math.max(0, e.breakerFist - w.dt / F.out); if (s.t <= 0) e.breakerPose = null; return; }
    d.out = Math.min(1, d.out + w.dt / F.out); e.breakerFist = d.out;
    if (!d.hit) { const f = along(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y), reach = d.len * d.out, half = F.near + (F.far - F.near) * Math.max(0, Math.min(1, f / d.len));
      if (f >= -.2 && f <= reach + .3 && across(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y) <= half + .3 && w.los(e, p)) { d.hit = true; hit(e, w, dmg(e, "breakerFist"), "breakerFist"); } }
    if (d.out >= 1) { s.tele = null; K.toPhase(s, "recover", A_("breakerFist").recover); } },
  breakerHammer(e, s, w) { const H = BREAKER.hammer, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.breakerPose = "hammer"; if (hyp(p.x - d.spot.x, p.y - d.spot.y) <= H.r + .15) hit(e, w, dmg(e, "breakerHammer"), "breakerHammer"); w.shake?.(.16, .2); armUsed(e); K.toPhase(s, "recover", A_("breakerHammer").recover); } return; }
    if (s.phase === "recover" && s.t <= 0) e.breakerPose = null; },
  breakerShield(e, s) {
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.breakerShield = BREAKER.shield.time; armUsed(e); K.toPhase(s, "recover", A_("breakerShield").recover); } return; }
    if (s.phase === "recover" && s.t <= 0) e.breakerPose = null; },
  breakerFury(e, s, w) { const F = BREAKER.fury, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { d.next = 0; K.toPhase(s, "active", A_("breakerFury").active + 1); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.breakerPose = null; return; }
    d.next -= w.dt;
    if (d.n < d.chops && d.next <= 0) {
      e.breakerHand = d.n % 2 ? "L" : "R"; e.breakerPose = "fury";
      if (hyp(p.x - d.spot.x, p.y - d.spot.y) <= F.r + .15) hit(e, w, dmg(e, "breakerFury"), "breakerFury"); // it lands where it was marked
      d.n++; d.next = F.every;
      if (d.n < d.chops) { const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; d.aim.x = dx / m; d.aim.y = dy / m; face(e, d.aim.x, d.aim.y); lurch(e, w, d.aim.x, d.aim.y, F.lurch);
        d.spot.x = e.x + d.aim.x * (K.bodyRadius(e) + F.reach); d.spot.y = e.y + d.aim.y * (K.bodyRadius(e) + F.reach); s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: F.r }; } // the next chop marked as this one lands
      else s.tele = null; }
    if (d.n >= d.chops && d.next <= F.every * .4 || s.t <= 0) { s.tele = null; K.toPhase(s, "recover", A_("breakerFury").recover); } },
};
