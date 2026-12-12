// The Machine Queen's machine thralls (Tim, 2026-12-04). While she lives in a section, its ordinary creatures change one after another:
// porcelain plates close over them, red light runs in their seams, they shudder, and they turn on the Wayfarer as her machine thralls.
// Everything that comes into her section while she lives arrives as a thrall (summons, pack reinforcements, a Fracture's packs and its
// Warden), and her spawner assembles new thralls out of the ground while she lives, stronger the longer the fight lasts.
//
// A thrall keeps its own `kind` (so a quest's kill, the codex and its rewards are its source creature's) and wears these fields:
//   e.thrall      "small" | "medium" | "large" | "warden": its size class (THRALL.classes; by its source's size, thrallClassOf)
//   e.thrallConv  0 .. 1: how far its change has gone (the creature stands and shudders until 1; the art swaps at THRALL.convert.swap)
//   e.thrallTier  0 ..: its escalation tier (reinforcements only; THRALL.escalation)
//   e.thrallReinforce  true for one her spawner made: reduced rewards, never scaled by tier (THRALL.reward)
//   e.thrallAct   its class move under way (runtime only: a reload drops it, resetThrallRuntime)
// All saved with the section (game.ts snapshotArea), so thralls come back as thralls and resume exactly; reinforcements are restored by
// their own loop (game.ts loadArea, bounded by THRALL.spawner.cap).
//
// Every number is in THRALL. Every choice is hashed from stable ids: no Math.random. Bounded: a cap on live thralls, at most
// `convert.at` changing at once, one class move per thrall at a time (its state allocated once on the creature).
import { hashSeed } from "./random.js?v=r1260-f7d77a813800";
import { QUEEN_KIND } from "./machine-queen.js?v=r1260-f7d77a813800";

const TAU = Math.PI * 2;
export const THRALL = {
  version: 1,
  // The size classes. hp, damage and speed multiply the source creature's own (once, when it begins to change); `threat` shortens the
  // gap between its class moves (its menace). `scale`: e.scale below `small` is small, below `medium` medium, else large; a Fracture
  // Warden (e.fracWarden) or a creature the game marks a warden is the warden class.
  classes: {
    small: { hp: 1.2, damage: 1.15, speed: 1.3, threat: 1.15 },
    medium: { hp: 1.4, damage: 1.3, speed: 1.15, threat: 1.1 },
    large: { hp: 1.6, damage: 1.45, speed: .95, threat: 1 },
    warden: { hp: 1.5, damage: 1.4, speed: 1, threat: 1.05 },
  },
  scale: { small: .9, medium: 1.25 },
  // The change: one creature present when she came begins every `gap` s (in the creatures' order), at most `at` changing at once; a
  // change takes `time` s, and the art becomes the thrall at `swap`. A creature that arrives later changes at once (`arrive` s).
  convert: { gap: 1.1, at: 3, time: 1.6, arrive: 1.1, swap: .6 },
  // The spawner: from `first` s into the fight, one thrall every `every` s while live reinforcements number under `cap` (changed creatures do not count), each `dist` tiles from
  // the Wayfarer on an open tile within `bounds` (well inside the section's edges, so never on an exit), tried `tries` ways (hashed). Its
  // class by `order` (cycled), its kind from `kinds` (hashed).
  spawner: { first: 12, every: 9, cap: 8, dist: [6, 10], bounds: [3, 28], tries: 18,
    order: ["small", "medium", "small", "large", "small", "medium"], kinds: { small: ["ashling", "glassMite"], medium: ["ashenHound", "coilStalker"], large: ["rootBrute"] } },
  // The escalation: a reinforcement made after `every` s of fight takes tier 1, and so on to the last row (the cap). Each tier multiplies
  // the class's numbers again; her own health never changes. Shown: brighter seams and more plating per tier (`glow`, `plates`).
  escalation: { every: 30, tiers: [
    { hp: 1, damage: 1, speed: 1, glow: .35, plates: 0 },
    { hp: 1.2, damage: 1.1, speed: 1.03, glow: .55, plates: 1 },
    { hp: 1.45, damage: 1.22, speed: 1.06, glow: .75, plates: 2 },
    { hp: 1.75, damage: 1.35, speed: 1.09, glow: .9, plates: 3 },
    { hp: 2.1, damage: 1.5, speed: 1.12, glow: 1, plates: 4 },
  ] },
  // A reinforcement's reward, whatever its tier: `marks` marks and `xp` of an ordinary kill's experience; no gear, no quest credit.
  // A converted creature (present before, or arrived on its own) keeps its own rewards.
  reward: { marks: 1, xp: .25 },
  // The class moves (each telegraphed; `every` s apart at threat 1, first after `first` s; `range`: when it may begin).
  //   small  POUNCE: a lane `len` long, `width` wide, marked `warn` s; it leaps along it in `time` s.
  //   medium RAKE:   an arc `arc` degrees, `reach` past its body, marked `warn` s; a red streak tears across it.
  //   large  SLAM:   a circle `r` before it, marked `warn` s.
  //   warden QUAKE:  a circle `r` round it, marked `warn` s; then a ring runs out to `ring` tiles at `speed` (`width` deep, jumpable).
  moves: {
    small: { id: "thrallPounce", name: "Pounce", every: 4.2, first: 1.5, range: [1.4, 4.2], warn: .55, len: 3.6, width: .7, time: .24, share: 1 },
    medium: { id: "thrallRake", name: "Rake", every: 4.6, first: 1.8, range: [0, 2.2], warn: .6, reach: 1.5, arc: 120, share: 1.2 },
    large: { id: "thrallSlam", name: "Slam", every: 5.2, first: 2, range: [0, 2.6], warn: .85, r: 1.5, ahead: 1.1, share: 1.5 },
    warden: { id: "thrallQuake", name: "Quake", every: 6, first: 2.2, range: [0, 5], warn: .95, r: 1.8, ring: 4.6, speed: 5, width: .5, share: 1.4, ringShare: .6 },
  },
  recover: .45,
  text: {
    first: "Plates close over the creatures here, and red light runs in their seams: they are hers now.",
    spawn: "The ground splits, and white plates fold together into a new thrall.",
    stop: "With the Queen fallen, nothing more changes here.",
  },
};
const MOVES_BY_ID = Object.fromEntries(Object.values(THRALL.moves).map((m) => [m.id, m]));
export const THRALL_MOVES = Object.keys(MOVES_BY_ID);
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const frac = (key) => (hashSeed(key) % 10000) / 10000;

// ---------------------------------------------------------------- who changes
// Never: bosses and elites, world beasts, the Questing Beast, the Stalker and its kin, gate predators, far bosses, the Stillworks' beast,
// unique pack creatures, people, allies, mounts, the hatchling, illusions, sea creatures, a skirmish's sides, passing or retreating beasts,
// and the special roles below. A creature already a thrall is not changed again.
const NEVER = ["boss", "worldBeast", "questingBeast", "stalker", "stalkerKin", "stalkerDecoy", "gatePredator", "farArrayBoss", "pentFinaleBeast", "pentBoss",
  "ambient", "passiveBehavior", "playerAlly", "astralCompanionOf", "astralAllyOf", "astralOwner", "astralMount", "mount", "mountView", "hatchling", "illusion", "seaKind", "skirmishId",
  "passingBeast", "retreating", "fleeTo", "mirrorClone", "morphWorm", "mothChrysalis", "blobRemnant", "beastHotelOpponent", "stegoRoom", "apatoRoom", "spinoInterloper",
  "deepLair", "mireHeart", "gloomFinale", "skyEcho", "roofDweller", "unique", "buildingGuardian", "packGuardian", "arenaId", "foundryId", "riteFoe", "apatoCloneOf", "gloomOrbOf"];
export const THRALL_NEVER = NEVER;
export function thrallEligible(e, uniqueKinds = null) {
  if (!e || e.dead || e.thrall || e.kind === QUEEN_KIND || e.kind === "npc" || e.npc || e.person) return false;
  for (const k of NEVER) if (e[k]) return false;
  if (uniqueKinds && uniqueKinds.has(e.kind)) return false;
  return Number(e.maxHp) > 0;
}
// A creature's size class: a Fracture Warden is the warden class; else by its body's scale.
export function thrallClassOf(e) {
  if (e?.fracWarden || e?.marginWarden) return "warden";
  const s = Number(e?.scale) || 1;
  return s < THRALL.scale.small ? "small" : s < THRALL.scale.medium ? "medium" : "large";
}
export const thrallTierAt = (fightSeconds) => Math.max(0, Math.min(THRALL.escalation.tiers.length - 1, Math.floor((Number(fightSeconds) || 0) / THRALL.escalation.every)));
// The numbers a creature takes when it changes: its class's, times its tier's. Pure.
export function thrallScale(cls, tier = 0) {
  const C = THRALL.classes[cls] || THRALL.classes.medium, T = THRALL.escalation.tiers[Math.max(0, Math.min(THRALL.escalation.tiers.length - 1, tier | 0))];
  return { hp: C.hp * T.hp, damage: C.damage * T.damage, speed: C.speed * T.speed, threat: C.threat };
}
// Begin a creature's change (its numbers are scaled once, here; its wounds kept as a share of its health).
export function startThrall(e, cls = thrallClassOf(e), tier = 0, arrive = false) {
  const k = thrallScale(cls, tier), share = Number(e.maxHp) > 0 ? Math.max(0, Math.min(1, (Number(e.hp) || 0) / e.maxHp)) : 1;
  e.thrallBase = { maxHp: e.maxHp, damage: e.damage, speedMultiplier: Number(e.speedMultiplier) || 1 };
  e.maxHp = Math.max(1, Math.round(e.maxHp * k.hp)); e.hp = Math.max(1, Math.round(e.maxHp * share));
  e.damage = Math.max(1, Math.round((Number(e.damage) || 1) * k.damage)); e.speedMultiplier = (Number(e.speedMultiplier) || 1) * k.speed;
  e.thrall = cls; e.thrallTier = tier | 0; e.thrallConv = 0; e.thrallTime = arrive ? THRALL.convert.arrive : THRALL.convert.time; e.thrallNext = THRALL.moves[cls].first;
  e.aggro = true; e.telegraph = 0; e.meleePhase = null; if (e.pack) { e.pack.attack = null; e.pack.phase = null; e.pack.tele = null; e.pack.data = null; }
  return e;
}
// A reload: no class move resumes mid-way (its next comes after its first gap). A change under way goes on from where it was.
export function resetThrallRuntime(e) { if (!e?.thrall) return e; if (e.thrallAct) e.thrallAct.on = false; e.thrallNext = Math.max(Number(e.thrallNext) || 0, THRALL.moves[e.thrall]?.first || 1); return e; }

// ---------------------------------------------------------------- a thrall's frame
// True when its frame is spent (changing, or in its class move): the caller skips the creature's own brain this frame.
// `w`: the pack world (player, dt, now, hurt(source, n, opts), move(e, dx, dy), open(x, y), shake?).
export function tickThrall(e, w) {
  const dt = w.dt; if (!(dt > 0) || e.dead || !e.thrall) return false;
  if ((Number(e.thrallConv) ?? 1) < 1) { e.thrallConv = Math.min(1, (Number(e.thrallConv) || 0) + dt / (Number(e.thrallTime) || THRALL.convert.time)); return true; } // it stands and shudders while it changes
  const M = THRALL.moves[e.thrall]; if (!M) return false;
  const a = e.thrallAct, p = w.player;
  if (a?.on) { runMove(e, a, M, w); return true; }
  if (a?.ringOn) tickThrallRing(e, w); // a Quake's ring runs on while the thrall moves again
  e.thrallNext = (Number(e.thrallNext) || 0) - dt * (THRALL.classes[e.thrall]?.threat || 1);
  if (e.thrallNext > 0 || e.hitStun > 0 || !(p.hp > 0)) return false;
  const d = hyp(p.x - e.x, p.y - e.y), body = Math.max(.28, Number(e.bodyRadius) || .38);
  if (d < M.range[0] || d > M.range[1] + body) { e.thrallNext = .25; return false; }
  beginMove(e, M, w); return true;
}
function act(e) { return e.thrallAct && typeof e.thrallAct === "object" ? e.thrallAct : (e.thrallAct = { on: false, id: "", seq: 0, t: 0, ax: 1, ay: 0, x: 0, y: 0, hit: false, ring: 0, ringOn: false, ringHit: false, phase: null }); }
function beginMove(e, M, w) {
  const a = act(e), p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1, body = Math.max(.28, Number(e.bodyRadius) || .38);
  a.on = true; a.id = M.id; a.seq = (a.seq | 0) + 1; a.t = M.warn; a.ax = dx / m; a.ay = dy / m; a.hit = false; a.ringOn = false; a.ring = 0; a.ringHit = false; a.phase = "warn";
  if (M.id === "thrallSlam") { a.x = e.x + a.ax * (body + M.ahead); a.y = e.y + a.ay * (body + M.ahead); }
  else { a.x = e.x; a.y = e.y; }
  e.facingX = a.ax >= 0 ? 1 : -1;
}
function runMove(e, a, M, w) {
  const dt = w.dt, p = w.player, body = Math.max(.28, Number(e.bodyRadius) || .38), n = Math.max(1, Math.ceil((Number(e.damage) || 1) * M.share));
  if (a.ringOn) tickThrallRing(e, w);
  a.t -= dt;
  if (a.phase === "warn") { if (a.t > 0) return;
    if (M.id === "thrallPounce") { a.phase = "strike"; a.t = M.time; return; }
    if (M.id === "thrallRake") { const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(p.y - e.y, p.x - e.x) - Math.atan2(a.ay, a.ax)), Math.cos(Math.atan2(p.y - e.y, p.x - e.x) - Math.atan2(a.ay, a.ax))));
      if (hyp(p.x - e.x, p.y - e.y) <= body + M.reach + .2 && ang <= M.arc * Math.PI / 360) w.hurt(e, n, { source: M.id }); }
    if (M.id === "thrallSlam") { if (hyp(p.x - a.x, p.y - a.y) <= M.r + .15) w.hurt(e, n, { source: M.id }); w.shake?.(.12, .15); }
    if (M.id === "thrallQuake") { a.x = e.x; a.y = e.y; if (hyp(p.x - e.x, p.y - e.y) <= M.r + .15) w.hurt(e, n, { source: M.id }); a.ringOn = true; a.ring = M.r * .6; a.ringHit = false; w.shake?.(.18, .2); }
    a.phase = "recover"; a.t = THRALL.recover; return; }
  if (a.phase === "strike") { const step = M.len / M.time * dt, k = Math.max(1, Math.ceil(step / .25)); for (let i = 0; i < k; i++) if (!w.move(e, a.ax * step / k, a.ay * step / k)) break;
    if (!a.hit && hyp(p.x - e.x, p.y - e.y) <= body + M.width) { a.hit = true; w.hurt(e, n, { source: M.id }); }
    if (a.t <= 0) { a.phase = "recover"; a.t = THRALL.recover; } return; }
  if (a.phase === "recover" && a.t <= 0) { a.on = false; a.phase = null; e.thrallNext = M.every; }
}
// Whether a thrall's ring is still running (it keeps running after the move ends; the caller does not skip the brain for it).
export function tickThrallRing(e, w) { const a = e.thrallAct, M = THRALL.moves[e.thrall]; if (!a || !a.ringOn || !M) return; const p = w.player; a.ring += M.speed * w.dt; const d = hyp(p.x - a.x, p.y - a.y); if (!a.ringHit && Math.abs(d - a.ring) <= M.width) { a.ringHit = true; w.hurt(e, Math.max(1, Math.ceil((Number(e.damage) || 1) * M.ringShare)), { source: M.id, jumpable: true }); } if (a.ring >= M.ring) a.ringOn = false; }

// ---------------------------------------------------------------- the Queen's section: changes and the spawner
// One frame of her section. `h`: { enemies, player, dt, save, open(x, y), spawn(kind, x, y, id) -> creature (region-scaled, or null),
// seen (a Set the host keeps for the section: the ids of the creatures there when she was first seen), say?(text), uniqueKinds? }.
// Her state on her: e.queenFight { t (seconds of fight), next (to the next change), spawn (to the next reinforcement), made (count) }.
// Returns the number of changes begun this frame (for tests and the host's messages).
export function tickQueenSection(h) {
  const dt = h.dt; if (!(dt > 0)) return 0;
  const q = h.enemies.find((e) => e.kind === QUEEN_KIND && e.worldBeast); if (!q) return 0;
  const live = !q.dead && !q.retreating && !q.fleeTo && !(q.hp <= 0);
  const F = q.queenFight && typeof q.queenFight === "object" ? q.queenFight : (q.queenFight = { t: 0, next: 0, spawn: 0, made: 0, first: false });
  if (!live) return 0; // after her death (or as she leaves) nothing new changes and no reinforcement comes; the thralls stay till killed
  if (q.aggro) F.t += dt;
  const C = THRALL.convert; let changing = 0, begun = 0;
  for (const e of h.enemies) if (e.thrall && !e.dead && (Number(e.thrallConv) || 0) < 1) changing++;
  if (!h.seen.size && !h.seenReady) { for (const e of h.enemies) h.seen.add(e.id); h.seenReady = true; }
  F.next -= dt;
  for (const e of h.enemies) {
    if (!thrallEligible(e, h.uniqueKinds)) continue;
    if (!h.seen.has(e.id)) { startThrall(e, thrallClassOf(e), 0, true); begun++; changing++; continue; } // it arrived after her: it comes as a thrall
    if (F.next > 0 || changing >= C.at) continue;
    startThrall(e, thrallClassOf(e), 0, false); F.next = C.gap; begun++; changing++;
  }
  if (begun && !F.first) { F.first = true; h.say?.(THRALL.text.first); }
  // the spawner
  if (q.aggro && F.t >= THRALL.spawner.first) {
    F.spawn -= dt;
    if (F.spawn <= 0) { F.spawn = THRALL.spawner.every; const n = liveReinforcements(h.enemies);
      if (n < THRALL.spawner.cap && spawnReinforcement(h, q, F)) begun++; }
  }
  return begun;
}
// Where the spawner's next thrall stands: hashed ways round the Wayfarer, `dist` away, on an open tile within `bounds`. Pure but for h.open.
export function reinforcementSpot(h, q, n) {
  const S = THRALL.spawner, p = h.player;
  for (let i = 0; i < S.tries; i++) { const key = `${q.id}:thrall-spot:${n}:${i}`, a = frac(key) * TAU, r = S.dist[0] + (S.dist[1] - S.dist[0]) * frac(`${key}:r`), x = Math.round(p.x + Math.cos(a) * r), y = Math.round(p.y + Math.sin(a) * r);
    if (x < S.bounds[0] || y < S.bounds[0] || x > S.bounds[1] || y > S.bounds[1]) continue;
    if (hyp(x - p.x, y - p.y) < S.dist[0] - .5) continue;
    if (h.open(x, y)) return { x, y }; }
  return null;
}
export function reinforcementKind(q, n) { const S = THRALL.spawner, cls = S.order[n % S.order.length], list = S.kinds[cls]; return { cls, kind: list[hashSeed(`${q.id}:thrall-kind:${n}`) % list.length] }; }
function spawnReinforcement(h, q, F) {
  const n = F.made | 0, at = reinforcementSpot(h, q, n); if (!at) return false;
  const { cls, kind } = reinforcementKind(q, n), e = h.spawn(kind, at.x, at.y, `${q.id}:thrall:${n}`); F.made = n + 1; if (!e) return false;
  e.thrallReinforce = true; e.summonedBy = q.id; startThrall(e, cls, thrallTierAt(F.t), true); h.seen.add(e.id); h.say?.(THRALL.text.spawn);
  return true;
}
// The live reinforcements (the spawner's cap counts only these: creatures that changed never crowd it out; Tim, 2026-12-04).
export function liveReinforcements(list) { let n = 0; for (const e of list) if (e.thrallReinforce && !e.dead) n++; return n; }
// The live thralls in a list of creatures.
export function liveThralls(list) { let n = 0; for (const e of list) if (e.thrall && !e.dead) n++; return n; }
// The seams' brightness and the plates' count the art reads for a thrall (its tier's).
export function thrallLook(e) { const T = THRALL.escalation.tiers[Math.max(0, Math.min(THRALL.escalation.tiers.length - 1, e?.thrallTier | 0))]; return T; }
