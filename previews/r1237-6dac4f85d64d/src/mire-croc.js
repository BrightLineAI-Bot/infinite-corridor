// The Loamwake (Tim, 2026-12-11): a lesser world beast, a living crocodile for which the ground is water. Heavy, armoured, ridged
// with scutes, a great jaw, a muddy underside. It swims through soft ground (loam, sand, grass, moss, mud, bog, shallows) with only its
// eyes, snout and a ridge of scutes showing above a moving V-wake; stone, roads, rock and frozen ground it cannot swim, so there it
// must come up, slower and exposed. The burrow it runs on (states, strikes, pools, grab, spawner, save) is croc-burrow.ts, shared with
// the Augerjaw (iron-croc.ts); this module holds its numbers (MIRE), its moves (MIRE_ATTACKS, spread into monster-pack.ts
// ATTACK_MODULES) and their START / RUN entries, and its spawn table.
//
// Its moves (every hazard marked a beat before it lands):
//   mireBite      Bite: a marked circle before its snout. Chip.
//   mireTail      Tail Sweep: a marked arc behind it; knocked back. Chip.
//   mireLunge     Lunge: a short marked lane; from under the ground it comes up as it lunges.
//   mireSinkhole  Sinkhole Ambush (under): a funnel marked round her pulls her toward its middle (a pull, never a grab); then its jaws
//                 burst up there (the inner ring). A big hit.
//   mireLiquefy   Liquefy: a marked patch of ground turns to mud for a while: she is slowed in it, it swims it at full speed. An effect
//                 only: no tile of the world or the save changes.
//   mireBreach    Breach (under): it bursts out where it lies (a marked ring), leaps onto a marked spot (a belly-flop: a big hit) and
//                 ploughs on along a marked trench.
//   mireRoll      Death Roll (grab): its jaws shoot along a marked lane; caught, it rolls along its line, furrowing the ground, and the
//                 blows tick. Mash attack or dodge to break free before the last.
//   mireDisguise  Log or Rock: it lies still as a log or a rock, its eyes blinking (the tell). Come close without hitting it and it snaps
//                 (marked a beat first); hit it first and it is startled, stunned.
//   mireJawTrap   Jaw Trap: jaws buried open in the ground, their outline faint; step on the tongue and they snap (marked a beat).
//   mireCollapse  Collapsing Tunnels (always): cracks it leaves along its tunnels cave in later (each marked a beat first); more stand
//                 as the fight goes on (bounded).
// Its payoff: up top, a charged hit to its snout or head flips it on its back: the soft belly's window (MIRE.burrow.windowMult).
// Any other hit up top just sends it under again; a hit to its eyes while it swims brings it up stunned.
import { hashSeed } from "./random.js?v=r1237-6dac4f85d64d";
import {
  MIRE_KIND, registerCroc, crocKit, crocPools, crocHazard, crocBurst, crocFace, crocHeading, crocRadius, crocDmg, crocHit, crocLive, crocLurch, crocSetState, crocPose,
  hyp, laneDist, crocSpawns, crocGrabBegin, crocGrabRun, crocBiteStart, crocBiteRun, crocTailStart, crocTailRun, crocLungeStart, crocLungeRun, crocDisguiseStart, crocDisguiseRun,
} from "./croc-burrow.js?v=r1237-6dac4f85d64d";

export { MIRE_KIND };
export const MIRE = {
  version: 1,
  // Its power: as the Land Crab's, a Margin Warden's health and +22% of its damage (croc-burrow.ts tuneCroc).
  profile: Object.freeze({ name: "The Loamwake", hpShare: 1, damageShare: 1.22, speed: 1, attackGap: .4, staggerResistance: .9 }),
  turn: 2.6, /* radians a second it turns toward her between moves */
  // The burrow (croc-burrow.ts): soft ground only. Under it moves `underSpeed` × (× `mudSpeed` more in its own mud), up `upSpeed` ×.
  // `rise` / `dive` s to come up / go under; an eye hit under the ground: stunned `stun` s (at most once every `eyeGap` s). A charged
  // hit to its head (within `headArc` radians of its heading) up top: on its back `flip` s (`windowMult` × damage), `right` s to get up.
  // Up top it dives `hitDive` s after a blow (after `minUp` s up), or after `maxUp` s; under, it comes up after `maxUnder` s or before
  // ground it cannot swim `probe` tiles ahead.
  burrow: { ground: ["soft"], underSpeed: 1.45, upSpeed: .7, mudSpeed: 1.15, rise: .45, dive: .5, stun: 1.6, eyeGap: 2.5, headArc: 1.1, flip: 3.2, right: .7, windowMult: 2.5,
    flipFromHead: true, flipFromEye: false, flipBurst: 3, minUp: 1.4, maxUp: 4.5, hitDive: .45, maxUnder: 9, probe: .6 },
  // its V-wake: a mark every `every` s under the ground, each lasting `life` s (drawn only)
  wake: { every: .12, life: 1.1 },
  // Collapsing Tunnels: a crack every `every` tiles it swims, its line turned a little (hashed), quiet `delay` s (hashed in range), then
  // marked `warn` s, caving in `r` round (`share` of mireCollapse). At most `base` cracks stand at once, one more every `grow` s of the
  // fight (never more than croc-burrow.ts CROC_CAPS.cracks).
  crack: { every: 1.7, base: 2, grow: 14, len: 2.1, delay: [3, 6], warn: .85, r: .9, share: .35 },
  // a mud patch: she moves at `slow` × in it
  mud: { slow: .55 },
  bite: { reach: .45, r: .75 },
  tail: { radius: 1.5, arc: 120, push: 1 },
  lunge: { dist: 3.2, width: .7, time: .3, hitR: .5 },
  // Sinkhole: the funnel `r` round on her (marked through the wind-up), pulling `pull` tiles a second toward its middle for `life` s,
  // then the jaws burst `jaws` round at its middle (the move's damage). It swims to the middle as it pulls (`swim` tiles a second).
  sinkhole: { r: 2.7, jaws: 1.05, pull: 1.9, life: 1.2, swim: 5 },
  // Liquefy: `r` round on her (marked `warn` s, the move's wind-up), mud for `life` s; at most `max` patches at once.
  liquefy: { r: 2.3, life: 6.5, max: 2 },
  // Breach: it bursts out where it lies (`burst` round, `burstShare`), leaps (`flight` s, `leap` tiles high) onto a spot on her (at most
  // `range` tiles, the path open): the belly-flop `flop` round (`flopShare`); then ploughs `trench` tiles on along its line in `plough` s,
  // its trench `trenchW` either side (`trenchShare`, once).
  breach: { burst: 1.1, burstShare: .4, range: 6, flight: .5, leap: 1.6, flop: 1.35, flopShare: 1.1, trench: 3.2, plough: .4, trenchW: .7, trenchShare: .6 },
  // Death Roll (croc-burrow.ts crocGrabRun, "roll"): its jaws `reach` along a lane `width` either side over `lunge` s; caught, `lift` s,
  // then `ticks` blows `every` s apart (`share` each) as it rolls `roll` tiles (spinning `spin` radians a second); then let go (`end`
  // share, knocked down `knock` s). Each press takes `mash` s off the hold (down to `floor`); `guard` s backstop; `whiff` s more recovery.
  roll: { reach: 2.6, width: .7, lunge: .25, lift: .3, ticks: 4, every: .4, share: .28, end: .3, knock: .8, roll: 3, spin: 9, mash: .22, floor: .4, guard: .8, whiff: .5 },
  // Log or Rock: within `near` tiles of it she sets it off: the snap `snap` round before its jaws, marked `beat` s; it lies `hold` s at most.
  // `rock` % (hashed per move) a rock, else a log.
  disguise: { near: 1.6, beat: .45, hold: 8, snap: 1.25, rock: 40 },
  // Jaw Trap: `traps` (1 or 2, hashed) jaws laid `ahead` tiles ahead of her (the second `aside` tiles off), dug in `warn` s (marked), their
  // tongue `tongue` round: stepped on, they snap `r` round after `beat` s; they wait `life` s. At most `max` at once.
  trap: { ahead: 1.3, aside: 1.8, warn: .8, tongue: .45, r: 1, beat: .35, life: 10, max: 3 },
  text: {
    surfaced: "Struck in the eye, the Loamwake heaves up out of the ground, stunned!",
    flipped: "The blow flips the Loamwake onto its back: its soft belly is bare!",
    startled: "The log jerks: it was the Loamwake, startled!",
    grab: "Its jaws clamp shut on you and it rolls!",
    slipped: "You wrench free of its jaws!",
    thrown: "It rolls you into the ground and lets go!",
  },
};
// The moves (spread into monster-pack.ts ATTACK_MODULES). `from`: "under" / "up" (croc-burrow.ts crocCan), else either. The big hits
// (the sinkhole's jaws, the belly-flop, the death roll, the log's snap, the jaw trap) take a third of a strong build's health or more.
export const MIRE_ATTACKS = {
  mireBite: { id: "mireBite", name: "Bite", range: [0, 1.9], cooldown: 2.8, windup: .5, active: .2, recover: .5, damage: .5, from: "up", tags: ["melee"], text: "Its jaws gape and snap shut on the marked spot before its snout. Step aside." },
  mireTail: { id: "mireTail", name: "Tail Sweep", range: [0, 2.2], cooldown: 5, windup: .6, active: .25, recover: .55, damage: .45, from: "up", tags: ["melee"], text: "Its heavy tail sweeps the marked arc behind it, knocking you back. Keep off its tail." },
  mireLunge: { id: "mireLunge", name: "Lunge", range: [1.4, 4], cooldown: 5.5, windup: .55, active: .5, recover: .6, damage: .7, tags: ["melee", "dash"], text: "It lunges along the marked lane, out of the ground if it was under. Roll out of the lane." },
  mireSinkhole: { id: "mireSinkhole", name: "Sinkhole Ambush", range: [0, 6], cooldown: 11, windup: 1, active: 1.5, recover: .7, damage: 1.25, from: "under", harms: true, tags: ["ground", "pull"], text: "The ground round you funnels down (marked) and pulls you toward its middle; then its jaws burst up there. Run out of the funnel." },
  mireLiquefy: { id: "mireLiquefy", name: "Liquefy", range: [0, 7], cooldown: 14, windup: 1, active: .3, recover: .5, damage: 0, harms: true, tags: ["ground"], text: "A marked patch of ground turns to mud: you are slowed in it; it swims it at full speed. Get out of the mud." },
  mireBreach: { id: "mireBreach", name: "Breach", range: [2, 6.5], cooldown: 10, windup: 1, active: 1.1, recover: .7, damage: 1, from: "under", tags: ["ground", "leap"], text: "It bursts out of the ground (the ring round it is marked), belly-flops onto the marked spot and ploughs on along the marked trench. Get out of the marks." },
  mireRoll: { id: "mireRoll", name: "Death Roll", range: [1, 2.8], cooldown: 12, windup: .75, active: 2.6, recover: .8, damage: 1, tags: ["grab", "melee"], text: "Its jaws shoot along the marked lane. Caught, it rolls with you, and every turn hurts. Mash to break free." },
  mireDisguise: { id: "mireDisguise", name: "Log or Rock", range: [3, 9], cooldown: 22, windup: .6, active: 9, recover: .6, damage: 1.1, from: "up", tags: ["melee", "ambush"], text: "It lies still as a log or a rock, its eyes blinking. Walk up without hitting it and it snaps (marked a beat first). Hit it first." },
  mireJawTrap: { id: "mireJawTrap", name: "Jaw Trap", range: [1.5, 7], cooldown: 12, windup: .6, active: .3, recover: .5, damage: 1.2, tags: ["ground", "trap"], text: "It buries jaws in the ground, open; their outline shows faintly. Step on the tongue and they snap shut (marked a beat). Walk round them." },
  mireCollapse: { id: "mireCollapse", name: "Collapsing Tunnels", range: [0, 0], cooldown: 999, windup: .1, recover: .1, damage: 1, scheduled: true, tags: ["ground"], text: "Cracks it leaves along its tunnels cave in later; each is marked a beat before it falls in. More of the ground gives way as the fight goes on." },
};
export const MIRE_MOVES = ["mireBite", "mireTail", "mireLunge", "mireSinkhole", "mireLiquefy", "mireBreach", "mireRoll", "mireDisguise", "mireJawTrap"];
export const MIRE_GRABS = ["mireRoll"];
const A_ = (id) => MIRE_ATTACKS[id];
const K = () => crocKit();
const burrowOk = (e, w, x, y) => !w.crocBurrow || w.crocBurrow(e, x, y);
// Where the next jaw traps go: ahead of where she is heading (or toward it, if she stands still), the second `aside` off (hashed side).
function trapSpots(e, w, seq, out) {
  const T = MIRE.trap, p = w.player, v = w.playerVelocity || { x: 0, y: 0 }, vm = hyp(v.x, v.y), dx = vm > .3 ? v.x / vm : (e.x - p.x) / (hyp(e.x - p.x, e.y - p.y) || 1), dy = vm > .3 ? v.y / vm : (e.y - p.y) / (hyp(e.x - p.x, e.y - p.y) || 1);
  const n = hashSeed(`${e.id}:mire-traps:${seq}`) % 2 ? 2 : 1, side = hashSeed(`${e.id}:mire-trap-side:${seq}`) % 2 ? 1 : -1; out.length = 0;
  const x0 = p.x + dx * T.ahead, y0 = p.y + dy * T.ahead; out.push({ x: x0, y: y0 });
  if (n > 1) out.push({ x: x0 - dy * side * T.aside, y: y0 + dx * side * T.aside });
  return out;
}
const SPOTS = [];

export const MIRE_START = {
  mireBite(e, s) { crocBiteStart(e, s, MIRE.bite); },
  mireTail(e, s) { crocTailStart(e, s, MIRE.tail); },
  mireLunge(e, s, w) { crocLungeStart(e, s, w, MIRE.lunge); },
  mireSinkhole(e, s, w) {
    const S = MIRE.sinkhole, d = s.data, p = w.player; s.windupTotal = s.t; d.spot = { x: p.x, y: p.y }; crocFace(e, p.x - e.x, p.y - e.y);
    d.hz = crocHazard(e, "sink", p.x, p.y, { r: S.r, r2: S.jaws, warn: s.t, life: S.life, dmg: crocDmg(e, "mireSinkhole"), src: "mireSinkhole", seq: s.seq });
    s.tele = { type: "circle", x: p.x, y: p.y, radius: S.jaws }; crocPose(e, "sinkWind", 0); },
  mireLiquefy(e, s, w) {
    const L = MIRE.liquefy, d = s.data, p = w.player; s.windupTotal = s.t; d.spot = { x: p.x, y: p.y };
    d.hz = crocHazard(e, "mud", p.x, p.y, { r: L.r, warn: s.t, life: L.life, src: "mireLiquefy", seq: s.seq }); s.tele = null; crocPose(e, "churn", .3); },
  mireBreach(e, s, w) {
    const B = MIRE.breach, d = s.data, p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1, ux = dx / m, uy = dy / m;
    const len = Math.min(B.range, m, K() ? K().rayLength(w, e, { x: ux, y: uy }, B.range) : B.range); crocFace(e, ux, uy);
    d.from = { x: e.x, y: e.y }; d.spot = { x: e.x + ux * len, y: e.y + uy * len }; d.ux = ux; d.uy = uy; d.k = 0; d.stage = "wait"; d.hitT = false;
    d.trench = Math.min(B.trench, K() ? K().rayLength(w, d.spot, { x: ux, y: uy }, B.trench) : B.trench); s.windupTotal = s.t;
    crocHazard(e, "ring", e.x, e.y, { r: B.burst, warn: s.t, dmg: crocDmg(e, "mireBreach", B.burstShare), src: "mireBreach", seq: s.seq });
    d.lane = crocHazard(e, "lane", d.spot.x, d.spot.y, { ax: ux, ay: uy, len: d.trench, w: B.trenchW, warn: s.t + B.flight, life: B.plough + .3, src: "mireBreach", seq: s.seq });
    s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: B.flop }; crocPose(e, "breachWind", 0); },
  mireRoll(e, s) { crocGrabBegin(e, s, MIRE.roll, "rollWind"); },
  mireDisguise(e, s) { crocDisguiseStart(e, s, MIRE.disguise, hashSeed(`${e.id}:mire-disguise:${s.seq}`) % 100 < MIRE.disguise.rock ? "rock" : "log"); },
  mireJawTrap(e, s, w) {
    const T = MIRE.trap, d = s.data; s.windupTotal = s.t; d.laid = 0; trapSpots(e, w, s.seq, SPOTS);
    for (const q of SPOTS) { if (crocLive(e, "hz", "trap") >= T.max || !burrowOk(e, w, q.x, q.y) || (w.open && !w.open(q.x, q.y))) continue;
      if (crocHazard(e, "trap", q.x, q.y, { r: T.r, r2: T.tongue, warn: s.t + T.warn, life: T.life, dmg: crocDmg(e, "mireJawTrap"), src: "mireJawTrap", seq: s.seq })) d.laid++; }
    s.tele = null; crocPose(e, "churn", .5); },
};
// The disguise's spring: a snap before its jaws, marked a beat first.
const SNAP = {
  mark(e, s, w, d) { const h = crocHeading(e), p = w.player; crocFace(e, p.x - e.x, p.y - e.y); const r = crocRadius(e) + MIRE.disguise.snap * .6; d.spot = { x: e.x + h.x * r, y: e.y + h.y * r }; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: MIRE.disguise.snap }; e.crocDisguise = ""; crocPose(e, "snapWind", 1); },
  strike(e, s, w, d) { const p = w.player; s.tele = null; crocPose(e, "bite", .05); crocBurst(e, d.spot.x, d.spot.y, MIRE.disguise.snap, 0, .3); w.shake?.(.1, .15); if (p.hp > 0 && hyp(p.x - d.spot.x, p.y - d.spot.y) <= MIRE.disguise.snap + .15) crocHit(e, w, crocDmg(e, "mireDisguise"), "mireDisguise"); },
};
export const MIRE_RUN = {
  mireBite(e, s, w) { crocBiteRun(e, s, w, MIRE.bite, "mireBite"); },
  mireTail(e, s, w) { crocTailRun(e, s, w, MIRE.tail, "mireTail"); },
  mireLunge(e, s, w) { if (s.phase === "windup" && s.t <= 0 && e.crocState === "under") { crocSetState(e, "up"); crocBurst(e, e.x, e.y, .8, 1, .35); } crocLungeRun(e, s, w, MIRE.lunge, "mireLunge"); },
  mireSinkhole(e, s, w) {
    const S = MIRE.sinkhole, d = s.data, dx = d.spot.x - e.x, dy = d.spot.y - e.y, m = hyp(dx, dy);
    if (s.phase !== "recover" && m > .2) crocLurch(e, w, dx / m, dy / m, Math.min(m, S.swim * w.dt)); // it swims to the middle under the ground
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: S.jaws }; crocPose(e, "sinkPull", .2); K().toPhase(s, "active", S.life); } return; }
    if (s.phase === "active") { e.crocJaw = Math.min(1, e.crocJaw + w.dt * .8); if (s.t <= 0) { s.tele = null; // the jaws burst up (the hazard strikes): it is up, where it burst
        if (hyp(d.spot.x - e.x, d.spot.y - e.y) > .2 && (!w.open || w.open(d.spot.x, d.spot.y))) { e.x = d.spot.x; e.y = d.spot.y; }
        crocSetState(e, "up"); crocPose(e, "jawsUp", 1); K().toPhase(s, "recover", A_("mireSinkhole").recover); } return; }
    e.crocJaw = Math.max(0, e.crocJaw - w.dt * 2.5); if (s.t <= 0) crocPose(e, null, 0);
  },
  mireLiquefy(e, s) {
    if (s.phase === "windup") { if (s.t <= 0) { crocPose(e, null, 0); K().toPhase(s, "active", A_("mireLiquefy").active); } return; }
    if (s.phase === "active" && s.t <= 0) K().toPhase(s, "recover", A_("mireLiquefy").recover);
  },
  mireBreach(e, s, w) {
    const B = MIRE.breach, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: B.flop }; crocSetState(e, "up"); d.stage = "leap"; d.k = 0; crocPose(e, "leap", .6); K().toPhase(s, "active", A_("mireBreach").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) crocPose(e, null, 0); return; }
    d.k += w.dt;
    if (d.stage === "leap") { const u = Math.min(1, d.k / B.flight); e.x = d.from.x + (d.spot.x - d.from.x) * u; e.y = d.from.y + (d.spot.y - d.from.y) * u; e.crocAir = Math.sin(Math.PI * u) * B.leap; e.crocRoll = Math.PI * u;
      if (u >= 1) { e.crocAir = 0; e.crocRoll = 0; s.tele = null; d.stage = "plough"; d.k = 0; crocBurst(e, e.x, e.y, B.flop, 1, .5); crocBurst(e, e.x, e.y, B.flop * .8, 0, .35); w.shake?.(.16, .22);
        if (p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= B.flop + .15) crocHit(e, w, crocDmg(e, "mireBreach", B.flopShare), "mireBreach"); crocPose(e, "plough", .3); } return; }
    if (d.stage === "plough") { const step = d.trench / B.plough * w.dt; if (d.k <= B.plough) crocLurch(e, w, d.ux, d.uy, step);
      if (!d.hitT && p.hp > 0 && laneDist(p.x, p.y, d.spot.x, d.spot.y, d.ux, d.uy, d.trench) <= B.trenchW && hyp(p.x - e.x, p.y - e.y) <= crocRadius(e) + B.trenchW + .3) { d.hitT = true; crocHit(e, w, crocDmg(e, "mireBreach", B.trenchShare), "mireBreach"); }
      if (d.k >= B.plough || s.t <= 0) { crocPose(e, null, 0); K().toPhase(s, "recover", A_("mireBreach").recover); } }
  },
  mireRoll(e, s, w) { if (s.phase === "windup" && s.t <= 0 && e.crocState === "under") crocSetState(e, "up"); crocGrabRun(e, s, w, MIRE.roll, "mireRoll", "roll", MIRE.text); },
  mireDisguise(e, s, w) { crocDisguiseRun(e, s, w, MIRE.disguise, "mireDisguise", SNAP); },
  mireJawTrap(e, s) {
    if (s.phase === "windup") { if (s.t <= 0) { crocPose(e, null, 0); K().toPhase(s, "active", A_("mireJawTrap").active); } return; }
    if (s.phase === "active" && s.t <= 0) K().toPhase(s, "recover", A_("mireJawTrap").recover);
  },
};
// Its own readiness (after croc-burrow.ts crocCan's state and grab checks).
function mireCan(e, s, w, id) {
  if (id === "mireLiquefy") return crocLive(e, "hz", "mud") < MIRE.liquefy.max && burrowOk(e, w, w.player.x, w.player.y);
  if (id === "mireSinkhole") return crocLive(e, "hz", "sink") === 0 && burrowOk(e, w, w.player.x, w.player.y);
  if (id === "mireJawTrap") return crocLive(e, "hz", "trap") < MIRE.trap.max;
  if (id === "mireDisguise") return !(crocPools(e).fight < 3);
  return true;
}
registerCroc(MIRE_KIND, { table: MIRE, attacks: MIRE_ATTACKS, grabs: MIRE_GRABS, disguises: ["mireDisguise"], crackMove: "mireCollapse", can: mireCan, windowOn: null });

// Where it turns up (croc-burrow.ts crocSpawns): a section first seen from `version` on (its atlas entry pins `mireCrocVersion`),
// `minDepth` sections out, at `perThousand` ‰, a second at `secondPerThousand` ‰ of those; on a stretch of soft ground at least `room`.
export const MIRE_CROCS = Object.freeze({ version: 1, key: "mire-croc", perThousand: 35, secondPerThousand: 120, minDepth: 5, fromEdge: 4, apart: 8, clearOf: 2.5, room: 90 });
export const mireCrocSpawns = (map, seed, rx, ry, V = 0) => crocSpawns(MIRE_KIND, MIRE_CROCS, map, seed, rx, ry, V);
