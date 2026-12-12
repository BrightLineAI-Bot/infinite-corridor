// The Crown's spewers (docs/machine-homeworld-story.md, the Crown; Tim, 2026-12-10): the wall gates that open in turn and spew the
// Machine Queen's minions for a while, then close, and the distributors, red-and-white reactor jewels that pop up out of the floor and
// assemble machine champions (crown-breaker.ts) from time to time while they stand. Both can be destroyed. A reusable spawner: any
// stationary creature whose kind has a row in CROWN_SPAWNER.kinds cycles rest -> rise -> active -> fall -> rest, and while active makes
// children, never more than its own `cap` alive and never past the hard caps over all of them (`actorCap`) and over the area (`worldCap`).
// A self-contained piece: the quest chain lays gates and distributors in the Crown later; nothing here places one.
//
// State (saved with the creature, so a reload resumes it exactly; it is plain numbers): e.crownSpawn = { v, phase, t (seconds left in
// the phase), next (seconds to the next child while active), made (children made: their ids and kinds hash from it) }. Optional fields the
// placer sets: e.crownGroup (spawners sharing a group take turns: one up at a time), e.crownFace { x, y } (a gate's front: its children
// step out that way), e.crownFirst (seconds before its first rise, to stagger a group), e.crownCap (fewer children alive than its row's cap).
//
// Every child gets the region's scaling (w.regionScale, game.ts scaleToRegion: the one helper), is a summon (no reward: the game's
// spawnMinion) and remembers its maker (e.crownSpawnOf). Every choice is hashed from stable ids; nothing is allocated per frame.
import { hashSeed } from "./random.js?v=r1260-f7d77a813800";
import { startThrall } from "./machine-thralls.js?v=r1260-f7d77a813800";

const TAU = Math.PI * 2;
export const CROWN_SPAWNER = {
  version: 1,
  actorCap: 12, // children of all spewers alive at once, at most
  worldCap: 32, // no child is made while the area holds this many live creatures
  kinds: {
    // a reactor jewel in the floor: sunk (sealed: nothing touches it), rising with a chime and a red pulse, standing (it makes a Breaker
    // `first` s after it stands, then every `every` s while under `cap`), sinking again
    distributor: { phases: { rest: 7, rise: 1.2, active: 9, fall: 1 }, start: 2.5, first: 1.6, every: 6, per: 1, cap: 2, ring: [1.6, 2.8], tries: 12, sealed: true,
      children: [["breaker", null]], text: { rise: "A distributor rises out of the floor, chiming, its red heart pulsing." } },
    // a gate in the wall: shut (sealed), opening, spewing minions (ordinary creatures, changed into her thralls as they step out),
    // closing; `front`: its children step out within this many radians of its face
    wallGate: { phases: { rest: 6, rise: .9, active: 7, fall: .9 }, start: 1.5, first: .5, every: 1.5, per: 1, cap: 6, ring: [1.1, 2.3], tries: 12, sealed: true, front: 1.1,
      children: [["ashling", "small"], ["ashenHound", "medium"], ["glassMite", "small"], ["rootBrute", "large"], ["coilStalker", "medium"], ["ashling", "small"]], thrall: true,
      text: { rise: "A gate in the wall grinds open. Something is coming out of it." } },
  },
  phases: ["rest", "rise", "active", "fall"],
};
export const crownSpawnerKind = (e) => !!e && Object.hasOwn(CROWN_SPAWNER.kinds, e.kind);
const rowOf = (e) => CROWN_SPAWNER.kinds[e.kind];
const NEXT = { rest: "rise", rise: "active", active: "fall", fall: "rest" };

// The spawner's state, made once (a fresh one rests `start` s, or the placer's e.crownFirst); a stored one is checked and kept.
export function crownSpawnState(e) {
  const R = rowOf(e), q = e.crownSpawn;
  if (q && q.v === CROWN_SPAWNER.version && CROWN_SPAWNER.phases.includes(q.phase) && Number.isFinite(q.t) && Number.isFinite(q.next) && Number.isInteger(q.made) && q.made >= 0) return q;
  const first = Number.isFinite(Number(e.crownFirst)) ? Math.max(0, Number(e.crownFirst)) : R.start;
  return (e.crownSpawn = { v: CROWN_SPAWNER.version, phase: "rest", t: first, next: R.first, made: 0 });
}
// How far through its phase (0..1): the art and the seal read it.
export function crownSpawnProgress(e) { const R = rowOf(e), q = e.crownSpawn; if (!R || !q) return 0; const total = R.phases[q.phase] || 1; return Math.max(0, Math.min(1, 1 - q.t / total)); }
// Sealed: shut or sunk, and the first half of its rise (it cannot be struck: a gate's doors are closed, a jewel is under the floor).
export function crownSealed(e) { const R = rowOf(e), q = e.crownSpawn; if (!R?.sealed || !q) return false; return q.phase === "rest" || (q.phase === "rise" && crownSpawnProgress(e) < .5) || (q.phase === "fall" && crownSpawnProgress(e) >= .5); }
// Live children of one spewer, and of all of them (bounded: one pass over the area's creatures).
export function crownChildren(w, e) { let n = 0; for (const q of w.enemies || []) if (!q.dead && q.crownSpawnOf === e.id) n++; return n; }
export function crownAllChildren(w) { let n = 0; for (const q of w.enemies || []) if (!q.dead && q.crownSpawnOf) n++; return n; }
function liveActors(w) { let n = 0; for (const q of w.enemies || []) if (!q.dead) n++; return n; }
// Whether another spewer of its group is up (rising, active or falling): then it waits its turn.
function groupBusy(w, e) {
  if (e.crownGroup == null) return false;
  for (const q of w.enemies || []) if (q !== e && !q.dead && q.crownGroup === e.crownGroup && crownSpawnerKind(q) && q.crownSpawn && q.crownSpawn.phase !== "rest") return true;
  return false;
}
// Where the next child steps out: on the ring round the spewer (a gate's within `front` of its face), on safe open floor it can see.
export function crownSpawnSpot(e, w, n) {
  const R = rowOf(e), safe = w.crownSafe || w.open, f = e.crownFace, base = f && (f.x || f.y) ? Math.atan2(f.y, f.x) : 0;
  for (let i = 0; i < R.tries; i++) {
    const h = hashSeed(`${e.id}:crown-spawn:${n}:${i}`), k = (h % 1000) / 1000, a = R.front ? base + (k * 2 - 1) * R.front : k * TAU, r = R.ring[0] + (R.ring[1] - R.ring[0]) * ((h >>> 11) % 1000) / 1000;
    const x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r;
    if (safe.call(w, x, y) && (!w.los || w.los(e, { x, y }))) return { x, y };
  }
  return null;
}
// One child: made by the game (a summon), scaled to the region, marked as the spewer's; a gate's change into her thralls as they come.
export function crownSpawnChild(e, w, q) {
  const R = rowOf(e); if (!w.spawnMinion) return null;
  const cap = Number.isInteger(e.crownCap) && e.crownCap >= 0 ? Math.min(R.cap, e.crownCap) : R.cap; // a placer may hold one spewer to fewer (the Kiln Court's: mitre-run.ts)
  if (crownChildren(w, e) >= cap || crownAllChildren(w) >= CROWN_SPAWNER.actorCap || liveActors(w) >= CROWN_SPAWNER.worldCap) return null;
  const spot = crownSpawnSpot(e, w, q.made); if (!spot) return null;
  const [kind, cls] = R.children[q.made % R.children.length], c = w.spawnMinion(e, kind, spot.x, spot.y, q.made); q.made++;
  if (!c) return null;
  w.regionScale?.(c);
  c.crownSpawnOf = e.id;
  if (R.thrall && cls) startThrall(c, cls, 0, true);
  return c;
}
// ---------------------------------------------------------------- every frame (in place of the shared brain: it never moves)
// True always (its frame is spent). A paused frame (dt 0) changes nothing.
export function crownSpawnerFrame(e, s, w) {
  if (e.dead) { if (s) s.tele = null; return true; }
  const R = rowOf(e), q = crownSpawnState(e), dt = w.dt;
  if (!(dt > 0)) return true;
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.hitStun = 0; e.facingX = (e.crownFace?.x || 0) < 0 ? -1 : 1;
  if (q.phase === "rest" && q.t <= 0 && groupBusy(w, e)) q.t = 0; // its turn waits
  else q.t -= dt;
  if (q.phase === "active") { q.next -= dt; if (q.next <= 0) { for (let i = 0; i < R.per; i++) crownSpawnChild(e, w, q); q.next = R.every; } }
  if (q.t <= 0 && !(q.phase === "rest" && groupBusy(w, e))) {
    q.phase = NEXT[q.phase]; q.t = R.phases[q.phase];
    if (q.phase === "rise") w.say?.(R.text.rise);
    if (q.phase === "active") q.next = R.first;
  }
  e.untargetable = crownSealed(e);
  if (s) s.tele = q.phase === "rise" ? (s.tele?.type === "brace" ? s.tele : { type: "brace" }) : null; // its glow while it rises: readable across the arena
  return true;
}
// A reload: its cycle resumes exactly (e.crownSpawn is plain and saved); its seal is worked out again.
export function resetSpawnerRuntime(e) { if (e.crownSpawn) crownSpawnState(e); e.untargetable = crownSealed(e); return e; }
