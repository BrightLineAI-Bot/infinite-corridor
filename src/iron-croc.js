// The Augerjaw (Tim, 2026-12-11): a lesser world beast, the Loamwake's engine-built counterpart. Armour plates and panel seams,
// hydraulic pistons at its jaw and legs, a segmented tail, bolts, glowing eye lenses; a drill for a snout. It runs on the same burrow
// (croc-burrow.ts) but fights its own way: its drill takes it under soft ground and through rock too (never roads, built or frozen
// ground) behind a noisy spark wake; it has no log disguise and no collapsing tunnels. This module holds its numbers (IRON), its moves
// (IRON_ATTACKS, spread into monster-pack.ts ATTACK_MODULES), their START / RUN entries and its spawn table (more common in and near the
// machine regions: machine-homeworld.ts).
//
// Its moves (every hazard marked a beat before it lands):
//   ironBite     Bite: a marked circle before its drill snout. Chip.
//   ironTail     Tail Sweep: its segmented tail sweeps a marked arc behind it. Chip.
//   ironDrill    Drill Charge: a straight marked lunge, its drill spinning; from under the ground it comes up as it charges. A big hit.
//   ironLaser    Laser Eyes: a beam from its eye lenses sweeps a marked wedge once.
//   ironRockets  Rocket Salvo: pods on its shoulders and back fire rockets onto marked spots round her.
//   ironHover    Thrust Hover: its tail folds down under its body as a thruster and lifts it; the ground under the thrust column is
//                marked and burns; hovering it strafes, firing a salvo and a laser sweep; then it lands (a marked ring). A charged hit
//                while it hovers or lands knocks it down, stalled: its damage window (IRON.burrow.windowMult).
//   ironClamp    Hydraulic Clamp (grab): its jaw shoots along a marked lane; caught, it lifts her and presses its drill in. Mash attack or
//                dodge to break free before the last.
//   ironDecoy    Power-Down: it plays dead, its core light pulsing (the tell). Come close without hitting it and it reboots with a
//                shockwave (marked a beat first); hit it first and it is startled, stunned.
// A hit to its eye lenses while it drills under the ground brings it up stunned; any other hit up top sends it under again.
import { hashSeed } from "./random.js?v=r1260-f7d77a813800";
import { homeworldDistance, MACHINE_HOMEWORLD } from "./machine-homeworld.js?v=r1260-f7d77a813800";
import {
  IRON_KIND, registerCroc, crocKit, crocPools, crocHazard, crocBurst, crocFace, crocHeading, crocRadius, crocDmg, crocHit, crocLive, crocLurch, crocSetState, crocPose, crocFurrow,
  crocLaser, crocFrac, hyp, crocSpawns, crocGrabBegin, crocGrabRun, crocBiteStart, crocBiteRun, crocTailStart, crocTailRun, crocDisguiseStart, crocDisguiseRun,
} from "./croc-burrow.js?v=r1260-f7d77a813800";

const TAU = Math.PI * 2;
export { IRON_KIND };
export const IRON = {
  version: 1,
  profile: Object.freeze({ name: "The Augerjaw", hpShare: 1, damageShare: 1.22, speed: 1, attackGap: .4, staggerResistance: .9 }),
  turn: 2.4,
  // The burrow (croc-burrow.ts): soft ground and rock (its drill). No flip from the head: its window is the hover's stall (`windowOn`).
  burrow: { ground: ["soft", "rock"], underSpeed: 1.35, upSpeed: .75, mudSpeed: 1, rise: .5, dive: .55, stun: 1.5, eyeGap: 2.5, headArc: 1.1, flip: 3, right: .8, windowMult: 2.2,
    flipFromHead: false, flipFromEye: false, flipBurst: 2, minUp: 1.4, maxUp: 5, hitDive: .5, maxUnder: 8, probe: .6 },
  // its spark wake: denser than the Loamwake's V
  wake: { every: .08, life: .8 },
  crack: null,
  bite: { reach: .5, r: .75 },
  tail: { radius: 1.6, arc: 130, push: 1.1 },
  // Drill Charge: `dist` tiles along a lane `width` either side in `time` s; its body hits once within `hitR`; a furrow every `furrow` s.
  drill: { dist: 6.5, width: .75, time: .45, hitR: .55, furrow: .06 },
  // Laser Eyes: a beam `len` tiles from its lenses, `width` either side, across `spread` radians round her (its turn hashed), marked
  // `warn` s (the move's wind-up), swept in `sweep` s.
  laser: { len: 7.5, width: .3, spread: 1.3, warn: .8, sweep: .7 },
  // Rocket Salvo: `rockets` rings `r` round (the first on her, the rest `spread` tiles round her, hashed), each marked `warn` s (+ `stagger`
  // s per rocket), `share` of the move's damage each.
  rockets: { rockets: 5, r: .9, spread: 2.2, warn: 1, stagger: .14, share: 1 },
  // Thrust Hover: the tail folds and it lifts over `lift` s to `height` tiles; the thrust column under it (`column.r` round, marked
  // `column.warn` s first) hurts `column.share` once every `column.tick` s; hovering `hover` s it strafes round her at `orbit` tiles,
  // `speed` tiles a second (its way hashed), firing a salvo of `salvo` rockets at `salvoAt` s and a laser sweep at `laserAt` s; then it lands
  // over `land` s onto a marked ring `landR` round (`landShare` of its full damage; the column's ticks are the move's own .22).
  hover: { lift: .55, height: 1.5, hover: 4.2, orbit: 4, speed: 2.4, salvo: 3, salvoAt: .9, laserAt: 2.4, land: .7, landR: 1.5, landShare: .6, column: { r: .95, warn: .5, tick: .35, share: 1 } },
  // Hydraulic Clamp (croc-burrow.ts crocGrabRun, "press"): as the Loamwake's roll, its drill pressed in `ticks` times.
  clamp: { reach: 2.3, width: .7, lunge: .22, lift: .45, ticks: 5, every: .32, share: .22, end: .25, knock: .7, roll: 0, spin: 0, mash: .22, floor: .4, guard: .8, whiff: .5 },
  // Power-Down: within `near` tiles of it she sets it off: the reboot's shockwave (`wave.r` out) marked `beat` s; it lies `hold` s at most.
  disguise: { near: 1.8, beat: .55, hold: 9 },
  wave: { r: 3.4, speed: 7, width: .5 },
  blast: ["ironRockets", "ironHover"],
  text: {
    surfaced: "Struck in its lenses, the Augerjaw grinds up out of the ground, stalled!",
    flipped: "The blow catches its thruster: the Augerjaw crashes down and stalls!",
    startled: "Struck where it lay, the Augerjaw jerks awake, its systems scrambled!",
    grab: "Its hydraulic jaw clamps on you and lifts you toward the drill!",
    slipped: "You wrench free of the clamp!",
    thrown: "The drill bites, and it flings you down!",
  },
};
export const IRON_ATTACKS = {
  ironBite: { id: "ironBite", name: "Bite", range: [0, 1.9], cooldown: 2.8, windup: .5, active: .2, recover: .5, damage: .5, from: "up", tags: ["melee"], text: "Its steel jaws snap on the marked spot before its drill. Step aside." },
  ironTail: { id: "ironTail", name: "Tail Sweep", range: [0, 2.3], cooldown: 5, windup: .6, active: .25, recover: .55, damage: .45, from: "up", tags: ["melee"], text: "Its segmented tail sweeps the marked arc behind it. Keep off its tail." },
  ironDrill: { id: "ironDrill", name: "Drill Charge", range: [1.5, 7], cooldown: 7, windup: .75, active: .7, recover: .7, damage: 1.15, tags: ["melee", "dash"], text: "Its drill spins up and it charges straight along the marked lane. Roll out of the lane." },
  ironLaser: { id: "ironLaser", name: "Laser Eyes", range: [2, 8], cooldown: 8, windup: .8, active: .9, recover: .5, damage: .85, from: "up", tags: ["ranged", "beam"], text: "Its eye lenses flare and a beam sweeps the marked wedge once. Get behind the sweep or out of reach." },
  ironRockets: { id: "ironRockets", name: "Rocket Salvo", range: [2.5, 9], cooldown: 10, windup: .5, active: 1.7, recover: .5, damage: .35, from: "up", tags: ["ranged", "blast"], text: "Its pods open and rockets fall on the marked spots round you. Get out of the rings." },
  ironHover: { id: "ironHover", name: "Thrust Hover", range: [1.5, 8], cooldown: 16, windup: .6, active: 7, recover: .6, damage: .22, from: "up", tags: ["air", "blast"], text: "Its tail folds down into a thruster and it lifts off, the ground under it marked and burning; it strafes with rockets and its laser, then lands on a marked ring. A charged hit while it hovers or lands brings it crashing down." },
  ironClamp: { id: "ironClamp", name: "Hydraulic Clamp", range: [1, 2.5], cooldown: 12, windup: .75, active: 2.6, recover: .8, damage: 1, tags: ["grab", "melee"], text: "Its jaw shoots along the marked lane. Caught, it lifts you and presses its drill in. Mash to break free." },
  ironDecoy: { id: "ironDecoy", name: "Power-Down", range: [3, 9], cooldown: 22, windup: .7, active: 10, recover: .6, damage: 1.1, from: "up", tags: ["blast", "ambush"], text: "It powers down and lies still, its core light pulsing. Walk up without hitting it and it reboots with a shockwave (marked a beat first). Hit it first." },
};
export const IRON_MOVES = ["ironBite", "ironTail", "ironDrill", "ironLaser", "ironRockets", "ironHover", "ironClamp", "ironDecoy"];
export const IRON_GRABS = ["ironClamp"];
const A_ = (id) => IRON_ATTACKS[id];
const K = () => crocKit();
// Rockets onto marked rings round (x, y): the first on it, the rest hashed round it (only on open ground), staggered.
function salvo(e, w, x, y, n, seq, tag, extra = 0) {
  const R = IRON.rockets, dmg = crocDmg(e, "ironRockets", R.share); let k = 0;
  for (let i = 0; i < n; i++) { const a = crocFrac(`${e.id}:iron-rocket-a:${tag}:${seq}:${i}`) * TAU, r = i ? R.spread * (.45 + .55 * crocFrac(`${e.id}:iron-rocket-r:${tag}:${seq}:${i}`)) : 0, qx = x + Math.cos(a) * r, qy = y + Math.sin(a) * r;
    if (i && w.open && !w.open(qx, qy)) continue;
    if (crocHazard(e, "ring", qx, qy, { r: R.r, warn: R.warn + extra + i * R.stagger, dmg, src: "ironRockets", seq })) k++; }
  return k;
}
export const IRON_START = {
  ironBite(e, s) { crocBiteStart(e, s, IRON.bite); },
  ironTail(e, s) { crocTailStart(e, s, IRON.tail); },
  ironDrill(e, s, w) { const D = IRON.drill, d = s.data; crocFace(e, d.aim.x, d.aim.y); const len = Math.min(D.dist, K() ? K().rayLength(w, e, d.aim, D.dist) : D.dist); d.len = len; d.left = 0; d.hit = false; d.f = 0; s.windupTotal = s.t;
    s.tele = { type: "lane", aim: d.aim, length: len + crocRadius(e), width: D.width }; crocPose(e, "drillWind", .2); },
  ironLaser(e, s, w) { const p = w.player, d = s.data; crocFace(e, p.x - e.x, p.y - e.y); s.windupTotal = s.t; d.beam = crocLaser(e, w, p.x, p.y, { ...IRON.laser, warn: s.t }, s.seq, crocDmg(e, "ironLaser")); s.tele = null; crocPose(e, "laserWind", .1); },
  ironRockets(e, s, w) { const p = w.player, d = s.data; s.windupTotal = s.t; d.n = salvo(e, w, p.x, p.y, IRON.rockets.rockets, s.seq, "salvo"); s.tele = null; crocPose(e, "podsOpen", .1); },
  ironHover(e, s, w) { const H = IRON.hover, d = s.data; s.windupTotal = s.t; d.stage = "fold"; d.k = 0; d.salvo = false; d.laser = false; d.way = hashSeed(`${e.id}:iron-hover:${s.seq}`) % 2 ? 1 : -1;
    d.col = crocHazard(e, "column", e.x, e.y, { r: H.column.r, warn: s.t + H.column.warn, life: s.t + H.lift + H.hover + 99, dmg: crocDmg(e, "ironHover", H.column.share), src: "ironHover", seq: s.seq });
    s.tele = null; crocPose(e, "fold", 0); },
  ironClamp(e, s) { crocGrabBegin(e, s, IRON.clamp, "clampWind"); },
  ironDecoy(e, s) { crocDisguiseStart(e, s, IRON.disguise, "decoy"); },
};
// The decoy's spring: the reboot's shockwave, marked a beat first.
const REBOOT = {
  mark(e, s, w, d) { const W = IRON.wave; s.tele = { type: "circle", x: e.x, y: e.y, radius: W.r }; crocHazard(e, "wave", e.x, e.y, { r: W.r, warn: IRON.disguise.beat, dmg: crocDmg(e, "ironDecoy"), src: "ironDecoy", seq: s.seq }); crocPose(e, "reboot", .3); },
  strike(e, s, w) { s.tele = null; crocBurst(e, e.x, e.y, 1.2, 2, .4); w.shake?.(.12, .2); crocPose(e, null, 0); },
};
export const IRON_RUN = {
  ironBite(e, s, w) { crocBiteRun(e, s, w, IRON.bite, "ironBite"); },
  ironTail(e, s, w) { crocTailRun(e, s, w, IRON.tail, "ironTail"); },
  ironDrill(e, s, w) {
    const D = IRON.drill, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { if (e.crocState === "under") { crocSetState(e, "up"); crocBurst(e, e.x, e.y, .8, 2, .35); } s.tele = null; d.left = D.time; crocPose(e, "drill", .1); K().toPhase(s, "active", A_("ironDrill").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) crocPose(e, null, 0); return; }
    if (d.left > 0) { d.left -= w.dt; d.f -= w.dt; const ok = crocLurch(e, w, d.aim.x, d.aim.y, d.len / D.time * w.dt);
      if (d.f <= 0) { d.f = D.furrow; crocFurrow(e, e.x, e.y, Math.atan2(d.aim.y, d.aim.x), 1.6); crocBurst(e, e.x + d.aim.x * crocRadius(e), e.y + d.aim.y * crocRadius(e), .35, 2, .2); }
      if (!d.hit && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= crocRadius(e) + D.hitR) { d.hit = true; if (crocHit(e, w, crocDmg(e, "ironDrill"), "ironDrill")) { crocBurst(e, p.x, p.y, .55, 2, .3); w.shake?.(.1, .15); } }
      if (!ok) d.left = 0; if (d.left <= 0) crocPose(e, "drillEnd", .2); }
    if (s.t <= 0) { crocPose(e, null, 0); K().toPhase(s, "recover", A_("ironDrill").recover); }
  },
  ironLaser(e, s) {
    const b = crocPools(e).beam;
    if (s.phase === "windup") { if (s.t <= 0) { crocPose(e, "laser", .1); K().toPhase(s, "active", A_("ironLaser").active); } return; }
    if (s.phase === "active") { if (b.on) crocFace(e, Math.cos(b.a), Math.sin(b.a)); if (s.t <= 0 || !b.on) { crocPose(e, null, 0); K().toPhase(s, "recover", A_("ironLaser").recover); } return; }
    if (s.t <= 0) crocPose(e, null, 0);
  },
  ironRockets(e, s) {
    if (s.phase === "windup") { if (s.t <= 0) { crocPose(e, "pods", .1); K().toPhase(s, "active", A_("ironRockets").active); } return; }
    if (s.phase === "active") { if (s.t <= 0) { crocPose(e, null, 0); K().toPhase(s, "recover", A_("ironRockets").recover); } return; }
    if (s.t <= 0) crocPose(e, null, 0);
  },
  ironHover(e, s, w) {
    const H = IRON.hover, d = s.data, p = w.player;
    if (s.phase === "windup") { e.crocFold = Math.min(1, 1 - s.t / (s.windupTotal || 1)); if (s.t <= 0) { e.crocFold = 1; d.stage = "lift"; d.k = 0; crocPose(e, "hover", .1); K().toPhase(s, "active", A_("ironHover").active); } return; }
    if (s.phase === "recover") { e.crocFold = Math.max(0, e.crocFold - w.dt * 2); if (s.t <= 0) { crocPose(e, null, 0); e.crocFold = 0; } return; }
    d.k += w.dt; e.crocFold = 1;
    if (d.stage === "lift") { e.crocAir = H.height * Math.min(1, d.k / H.lift); if (d.k >= H.lift) { d.stage = "hover"; d.k = 0; } return; }
    if (d.stage === "hover") { e.crocAir = H.height + Math.sin(d.k * 5) * .08;
      // it strafes round her (its way hashed), facing her
      const dx = e.x - p.x, dy = e.y - p.y, m = hyp(dx, dy) || 1, tx = -dy / m * d.way, ty = dx / m * d.way, pull = (m - H.orbit) * .6, vx = tx * H.speed - dx / m * pull, vy = ty * H.speed - dy / m * pull, vm = hyp(vx, vy) || 1;
      if (!w.move(e, vx / vm * H.speed * w.dt, vy / vm * H.speed * w.dt)) d.way = -d.way; crocFace(e, p.x - e.x, p.y - e.y);
      if (!d.salvo && d.k >= H.salvoAt) { d.salvo = true; salvo(e, w, p.x, p.y, H.salvo, s.seq, "hover"); crocPose(e, "hoverPods", .1); }
      if (!d.laser && d.k >= H.laserAt) { d.laser = true; crocLaser(e, w, p.x, p.y, IRON.laser, s.seq * 7 + 3, crocDmg(e, "ironLaser")); crocPose(e, "hoverLaser", .1); }
      if (d.k >= H.hover) { d.stage = "land"; d.k = 0; crocHazard(e, "ring", e.x, e.y, { r: H.landR, warn: H.land, dmg: crocDmg(e, "ironHover", H.landShare / A_("ironHover").damage), src: "ironHover", seq: s.seq }); crocPose(e, "land", .1); }
      return; }
    if (d.stage === "land") { e.crocAir = H.height * Math.max(0, 1 - d.k / H.land); if (d.k >= H.land) { e.crocAir = 0; if (d.col) d.col.on = false; w.shake?.(.12, .2); crocPose(e, null, 0); K().toPhase(s, "recover", A_("ironHover").recover); } }
    if (s.t <= 0 && s.phase === "active") { e.crocAir = 0; if (d.col) d.col.on = false; K().toPhase(s, "recover", A_("ironHover").recover); }
  },
  ironClamp(e, s, w) { if (s.phase === "windup" && s.t <= 0 && e.crocState === "under") crocSetState(e, "up"); crocGrabRun(e, s, w, IRON.clamp, "ironClamp", "press", IRON.text); },
  ironDecoy(e, s, w) { crocDisguiseRun(e, s, w, IRON.disguise, "ironDecoy", REBOOT); },
};
// Its window: a charged hit while it hovers or lands (croc-burrow.ts crocReact knocks it down, stalled).
const ironWindowOn = (e, s) => s?.attack === "ironHover" && s.phase === "active" && (s.data?.stage === "lift" || s.data?.stage === "hover" || s.data?.stage === "land");
function ironCan(e, s, w, id) {
  if (id === "ironLaser") return !crocPools(e).beam.on;
  if (id === "ironRockets") return crocLive(e, "hz", "ring") <= 2;
  if (id === "ironDecoy") return !(crocPools(e).fight < 3);
  return true;
}
registerCroc(IRON_KIND, { table: IRON, attacks: IRON_ATTACKS, grabs: IRON_GRABS, disguises: ["ironDecoy"], crackMove: null, can: ironCan, windowOn: ironWindowOn });

// Where it turns up (croc-burrow.ts crocSpawns): rarer than the Loamwake (`perThousand`), but `machinePerThousand` in and near the
// machine regions: a section of the Calcine homeworld or the Marrowworks, ground of the Carapace Wastes, the Marrowworks or the Calcine,
// or within `machineNear` sections of the homeworld's edge (machine-homeworld.ts). Soft ground or rock (`rockToo`).
export const IRON_CROCS = Object.freeze({ version: 1, key: "iron-croc", perThousand: 22, machinePerThousand: 120, machineNear: 8, machineBiomes: Object.freeze(["biomech", "marrow", "homeworld"]),
  secondPerThousand: 100, minDepth: 5, fromEdge: 4, apart: 8, clearOf: 2.5, room: 90, rockToo: true });
const HOME = new Map();
export function ironMachineGround(map, seed, rx, ry) {
  const C = IRON_CROCS; if (map?.homeworld || map?.marrow || C.machineBiomes.includes(map?.landscape?.biome)) return true;
  const key = `${seed}:${rx}:${ry}`; let v = HOME.get(key);
  if (v === undefined) { v = homeworldDistance(seed, rx, ry) <= MACHINE_HOMEWORLD.place.radius + C.machineNear; if (HOME.size > 64) HOME.clear(); HOME.set(key, v); }
  return v;
}
export const ironCrocSpawns = (map, seed, rx, ry, V = 0) => crocSpawns(IRON_KIND, IRON_CROCS, map, seed, rx, ry, V, V === IRON_CROCS.version && ironMachineGround(map, seed, rx, ry));
