// The Hitchcrown (Tim, 2026-12-27: the third boss of his new catalogue): a parasite crown-creature, a crab-sized crown of bone and wet red
// ribbons that rides ordinary monsters and leaps from host to host, giving each one its own savage upgrade. Crossings and keeps from ring
// HITCH.ring (a new crossing variety version, crossing-variety.ts CROSSING_VARIETY.kin, version 3; keeps by their own pin) and new ground
// (an Atlas pin, hitchVersion): near the Blight Mire at version 1, in any biome since version 2 (the Mire still its home, HITCH_SPAWN). It always comes with hosts of its own (HITCH_SPAWN.hosts), and a room's other creatures serve too.
//
// Its moves (each marked on the ground a beat before it lands; the marks are its own pool, drawn by hitch-render.ts):
//   hitchLunge  Crowned Lunge (riding): the host lunges along a marked lane at its own (crowned) speed.
//   hitchLash   Rein Lash: the ribbons whip a marked cone in front of it.
//   hitchLeap   Leap: it springs from its host in an arc to another within `leap.range`, its landing ring shown. In the air every blow
//               lands × leap.airMult and the first knocks it down (unhorsed, below).
//   hitchPounce Crown Pounce (alone): it springs at her along a marked lane.
//   hitchFan    Tine Fan (alone, from a quarter of its health): five bone darts along five marked lanes.
// What it does to a host (HITCH.ride): speed × `speed`, damage × `damage`, and super-armour (a light flinch never lands; a poise break
//   still does, and while its host is staggered the crown takes × `staggerMult`).
// Unhorsed: its host falls (or it is knocked from the air): for `unhorsed.seconds` it scuttles toward the next host, open (× `unhorsed.mult`).
// Royal Decree (at `decree.at` of its health, once): it leaps to the strongest creature in reach (a guardian or an elite before any
//   other) and calls `decree.adds` of the area's creatures through the guardians' kit (game.ts spawnKitAdds, never more than `decree.cap`).
// Lone (at `lone.at`, once no host stands within its leap): it skitters on its own for good, quicker, and gains the Tine Fan.
// The counters: catch it in the air; stagger its host. Killing hosts never touches its own health.
//
// Bounded for the phone: one actor (its hosts are the room's creatures, its adds the kit's, within its cap); its pools live on it,
// allocated once (HITCH_CAPS: 5 darts, 8 marks, 6 bursts); no per-frame allocation; every choice hashed from stable ids (no Math.random).
// A reload resumes no move (resetHitchRuntime): a leap or a lunge is dropped, it rides on if its host is still under it, and a host whose
// crown is gone gets its own speed and blow back (hitchRestore).
//
// Pure: imports random.ts and croc-burrow.ts only, so the pack, the game, both views and the tests may import it.
//
// The pose contract the art reads (never timing): e.hitchState ("ride" | "leap" | "unhorsed" | "skitter"), e.hitchHost (the host's id),
// e.hitchAir (tiles over its seat in a leap), e.hitchSeat (its seat's height over the ground, tiles: the host's head), e.hitchHostScale,
// e.hitchFace { x, y }, e.hitchCrouch (0 .. 1, a windup's coil), e.hitchLash (0 .. 1, the ribbons' whip), e.hitchLone, e.hitchDecree,
// e.hitchFx (its pools).
import { hashSeed } from "./random.js?v=r1511-7ed31ff96096";
import { crocGround, LESSER_BEASTS } from "./croc-burrow.js?v=r1511-7ed31ff96096";

const TAU = Math.PI * 2;
export const HITCH_KIND = "hitchcrown";
export const isHitch = (e) => e?.kind === HITCH_KIND;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const f = (o) => { for (const v of Object.values(o)) if (v && typeof v === "object" && !Object.isFrozen(v)) f(v); return Object.freeze(o); };

// ---------------------------------------------------------------- the numbers (every one here; the moves' own in HITCH_ATTACKS)
export const HITCH = f({
  version: 1,
  ring: 6, // from this ring out (world.ts regionalThreat: the ring is the section's distance from the Refuge)
  profile: { name: "The Hitchcrown", attackGap: 1.1, staggerResistance: .85 },
  // its power on the overworld (tuneHitch): base vitals the region's ordinary threat then takes (game.ts regionalScale), as the
  // Hoopwarden's; in a crossing or a keep, CROSSING_VARIETY.kin.kinds.hitchcrown.vitals, which the crossing's scaling takes.
  // (Tim, 2026-12-27: "they go down too quickly... at least the level of the Foundry Bailiffs"): hp 880 → 44000, damage 52 → 135, early
  // 3.4 → 1.8 until 300 → 400, so an average full build needs about the Bailiffs' fight (tests/hitchcrown.test.ts duels, a full build's share)
  vitals: { hp: 44000, damage: 135 }, early: { hp: 1.8, until: 400 },
  // its body: `hit` the radius blows use; `seat` its seat over a host's feet, per unit of the host's scale (tiles; the art's too); `ground`
  // its own height over the floor alone
  body: { hit: .38, seat: .74, ground: .22 },
  sight: 9, // it notices her within this many tiles (or when struck, or when its host does)
  // a ridden host: speed × `speed`, blow × `damage`; super-armour: a flinch of at most `armour` s never lands on it (a poise break does)
  ride: { speed: 1.6, damage: 1.4, armour: .25, staggerMult: 1.5 },
  // Crowned Lunge: the host lunges `speed` tiles a second × its own speed multiple (clamped to `minK`..`maxK`), at most `reach` tiles, hitting
  // her once within its body + `hit`; the lane `width` either side
  lunge: { speed: 5.2, minK: .6, maxK: 2.6, reach: 4.2, hit: .55, width: .5 },
  // Rein Lash: a cone `reach` tiles long, `half` radians either side of its aim
  lash: { reach: 3, half: .75 },
  // Leap: to a host within `range` tiles it can see, at `speed` tiles a second (`minT`..`maxT` s in the air), `arc` tiles high; it leaps
  // again at most every `every` s (hashed `jitter` more), and sooner (`low`) when its host is low or staggered; in the air × `airMult`
  leap: { range: 7, speed: 9, minT: .4, maxT: .85, arc: 1.5, every: 7.5, jitter: 2.5, low: .3, airMult: 3, ring: .85, prefer: 1.5 },
  // Crown Pounce (alone): `speed` tiles a second, at most `reach`, hits within `hit`
  pounce: { speed: 8, reach: 4, hit: .55, width: .4 },
  // Tine Fan: `count` darts `spread` radians across, `speed` tiles a second for `life` s, each hitting within `r`
  fan: { count: 5, spread: .9, speed: 8.5, life: 1.1, r: .35 },
  unhorsed: { seconds: 3, mult: 2, speed: 3.2 },
  // between moves, alone: `speed` tiles a second, keeping `near`..`far` off her; `seek` how far it looks for a host on foot
  skitter: { speed: 2.6, near: 1.4, far: 2.8, seek: 12 },
  decree: { at: .5, reach: 12, adds: 2, cap: 4 },
  lone: { at: .25, speed: 1.5, gap: .6 },
  // what it pays on its fall (game.ts defeatEnemy): × a creature's experience and this many more drops, once (save.hitchcrowns)
  rewards: { xp: 6, drops: 2 },
  text: {
    decree: "The Hitchcrown's gem blazes: a Royal Decree! The room's strongest bows its head to the crown.",
    knocked: "Struck from the air, the Hitchcrown tumbles to the floor!",
    unhorsed: "Its host falls: the Hitchcrown scuttles for another!",
    lone: "No host left to ride: the Hitchcrown skitters on its own, tines bristling.",
  },
});
export const HITCH_ATTACKS = {
  hitchLunge: { id: "hitchLunge", name: "Crowned Lunge", range: [1.2, 5], cooldown: 4.5, windup: .6, active: .55, recover: .45, damage: 1, tags: ["melee", "charge"], text: "The crown's reins snap taut and its host lunges along the marked lane, faster than it should. Step off the lane." },
  hitchLash: { id: "hitchLash", name: "Rein Lash", range: [0, 3], cooldown: 3.8, windup: .55, active: .22, recover: .4, damage: .55, tags: ["melee"], text: "Its wet red ribbons rear back and whip the marked cone in front of it. Get out of the cone or behind it." },
  hitchLeap: { id: "hitchLeap", name: "Leap", range: [0, 99], cooldown: 0, windup: .5, active: .6, recover: .2, damage: 0, tags: ["leap"], text: "It crouches on its host and springs for another, its landing ring shown. Hit it in the air: it takes triple and falls." },
  hitchPounce: { id: "hitchPounce", name: "Crown Pounce", range: [1.2, 4.5], cooldown: 3.6, windup: .5, active: .5, recover: .5, damage: .8, tags: ["melee", "charge"], text: "Hostless, it coils its tines and springs along the marked lane." },
  hitchFan: { id: "hitchFan", name: "Tine Fan", range: [1.5, 8], cooldown: 4.5, windup: .55, active: .25, recover: .45, damage: .45, tags: ["ranged"], text: "Alone and bristling, it flicks five bone darts along the marked lanes. Slip between them." },
};
export const HITCH_MOVES = ["hitchLunge", "hitchLash", "hitchLeap", "hitchPounce", "hitchFan"];
const RIDE_MOVES = Object.freeze(["hitchLunge", "hitchLash"]), FOOT_MOVES = Object.freeze(["hitchLash", "hitchPounce"]), LONE_MOVES = Object.freeze(["hitchLash", "hitchPounce", "hitchFan"]);

// Where it turns up on the overworld (hitchSpawns): new ground of the Blight Mire and the swamps round it (`biomes`), at `perThousand` of
// those sections from ring HITCH.ring. Laid last of the lesser beasts (after the Hoopwarden) and never beside one, the Foundry Bailiffs, a
// lemur troupe or the Hoopwarden, so no section another would claim changes hands. Its spot: firm, safe, level ground (`room` tiles joined,
// its 5 × 5 open), `fromEdge` in and `clearOf` from every object and creature; its `hosts` stand round it `spread` tiles off, of the kinds
// the section already holds (else `fallback`).
// Version 2, the roam (Tim, 2026-12-27: "I want to be able to find them in the open world"): new ground of ANY biome from ring HITCH.ring,
// at `roam.perThousand` of those sections, and still at `perThousand` in its home biomes (`biomes`, the boost). Ground first seen at
// version 1 keeps version 1's rule and roll (its Atlas pin: game.ts hitchVersion). `keepVersion`: the keep floors' roll namespace
// (hitchKeepRoll), version 1's in every version, so keeps (and crossings, crossing-variety.ts) are as they were.
export const HITCH_SPAWN = f({ version: 2, key: "hitchcrown", perThousand: 320, biomes: ["blight", "swamp"], roam: f({ from: 2, perThousand: 20 }), keepVersion: 1, fromEdge: 5, clearOf: 2.5, room: 60, pad: 2,
  hosts: 2, spread: 2.2, fallback: ["riftLynx", "thunderhorn", "veilSpinner"], avoid: /toxic|murk|bog|mire|water|lava|abyss|ocean|sea|pit/i });
// In a crossing or a keep (crossing-variety.ts crossingKinSpawns, hitchKeepSpawns): `hosts` round it, of the place's own roster.
export const HITCH_KIN = f({ hosts: 3, spread: 2.2, fallback: ["rootBrute", "coilStalker", "ashling"], keepPerThousand: 80 });

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const HITCH_CAPS = f({ darts: 5, marks: 8, bursts: 6 });
export const HITCH_FX_VERSION = 1;
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function hitchPools(e) {
  const F = e.hitchFx; if (F && F.v === HITCH_FX_VERSION && Array.isArray(F.darts) && F.darts.length === HITCH_CAPS.darts && Array.isArray(F.marks) && F.marks.length === HITCH_CAPS.marks) return F;
  e.hitchFx = {
    v: HITCH_FX_VERSION, clock: 0, leapCd: 2, lead: { x: 0, y: 0 }, from: { x: 0, y: 0 }, seat0: 0, safe: { x: Number(e.x) || 0, y: Number(e.y) || 0 },
    // a Tine Fan dart: at (x, y) moving (vx, vy) tiles a second
    darts: pool(HITCH_CAPS.darts, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, dmg: 0 })),
    // a mark on the ground: "lane" (from x, y along ax, ay `len` tiles, `w` either side), "cone" (`r` long, `half` either side of (ax, ay)),
    // "ring" (the landing ring, `r` round x, y); `warn` s until it lands, `total` its warning, `t` its age, `life` how long it is drawn
    marks: pool(HITCH_CAPS.marks, () => ({ on: false, kind: "", x: 0, y: 0, ax: 1, ay: 0, len: 0, w: 0, r: 0, half: 0, warn: 0, total: 0, t: 0, life: 0, seq: 0 })),
    // drawn only: 0 dust, 1 a red spray of a hit, 2 the decree's blaze
    bursts: pool(HITCH_CAPS.bursts, () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, life: 0 })),
  };
  return e.hitchFx;
}
export function hitchLive(e, k) { let n = 0; for (const q of e.hitchFx?.[k] || []) if (q.on) n++; return n; }
const oldest = (list) => { let q = list[0]; for (const c of list) { if (!c.on) return c; if (c.t > q.t) q = c; } return q; };
function mark(e, kind, x, y, o) { const q = oldest(hitchPools(e).marks); q.on = true; q.kind = kind; q.x = x; q.y = y; q.ax = o.ax ?? 1; q.ay = o.ay ?? 0; q.len = o.len || 0; q.w = o.w || 0; q.r = o.r || 0; q.half = o.half || 0; q.warn = o.warn || 0; q.total = o.warn || 0; q.t = 0; q.life = o.life ?? (o.warn || 0) + .25; q.seq = o.seq || 0; return q; }
function burst(e, kind, x, y, r, life) { const q = oldest(hitchPools(e).bursts); q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.life = life; return q; }
function clearMarks(e, kind = null) { for (const q of hitchPools(e).marks) if (q.on && (!kind || q.kind === kind)) q.on = false; }

// ---------------------------------------------------------------- the pose contract's defaults; a reload's reset
export function hitchPoseDefaults() { return { hitchState: "skitter", hitchHost: null, hitchAir: 0, hitchSeat: HITCH.body.ground, hitchHostScale: 1, hitchCrouch: 0, hitchLash: 0, hitchLone: false, hitchDecree: false, hitchT: 0 }; }
export function hitchFace(e) { const h = e.hitchFace; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.hitchFace = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.hitchFace; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = hitchFace(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes. A crown saved riding rides on (its host is checked on its next frame);
// one saved in a leap or unhorsed comes down where it was, on its feet. What it is stays: its host, the decree made, alone for good.
export function resetHitchRuntime(e) {
  if (!isHitch(e)) return e;
  const keep = { hitchHost: typeof e.hitchHost === "string" ? e.hitchHost : null, hitchLone: e.hitchLone === true, hitchDecree: e.hitchDecree === true, hitchSeat: Number.isFinite(e.hitchSeat) ? e.hitchSeat : HITCH.body.ground, hitchHostScale: Number.isFinite(e.hitchHostScale) ? e.hitchHostScale : 1 };
  const riding = e.hitchState === "ride" && keep.hitchHost && !keep.hitchLone;
  Object.assign(e, hitchPoseDefaults(), keep); e.hitchState = riding ? "ride" : "skitter"; if (!riding) { e.hitchHost = null; e.hitchSeat = HITCH.body.ground; }
  e.aloft = riding; e.untargetable = false;
  if (e.hitchFx) { for (const k of Object.keys(HITCH_CAPS)) for (const q of e.hitchFx[k] || []) q.on = false; e.hitchFx.leapCd = 2; }
  return e;
}

// ---------------------------------------------------------------- its power
export const hitchEarly = (ring) => 1 + (HITCH.early.hp - 1) * Math.max(0, 1 - Math.max(0, Number(ring) || 0) / HITCH.early.until);
// `v`: its base { hp, damage } (HITCH.vitals, or a crossing's kin vitals with ring = HITCH.early.until: no early boost there); the
// region's (or the crossing's) scaling takes it from there.
export function tuneHitch(c, v = HITCH.vitals, ring = HITCH.early.until) {
  const P = HITCH.profile, hp = Math.max(1, Math.round((Number(v?.hp) || 1) * hitchEarly(ring))), damage = Math.max(1, Math.round(Number(v?.damage) || 1));
  Object.assign(c, { hitchcrown: true, boss: false, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, attackCooldownScale: 1, telegraphScale: 1,
    packName: P.name, aggro: false, bodyRadius: HITCH.body.hit, packAttacks: [...HITCH_MOVES] });
  if (!c.hitchState) Object.assign(c, hitchPoseDefaults());
  return c;
}
export const hitchDmg = (e, id) => Math.max(1, Math.ceil((Number(e.damage) || 1) * (HITCH_ATTACKS[id]?.damage ?? 1) * (Number(e.strikeScale) || 1)));

// ---------------------------------------------------------------- hosts
// A creature it may ride: an ordinary one, an elite, or (by decree) a guardian; never another beast with a body of its own, a boss of
// the world, a person, anything flying, hidden or harmless, nor one another crown rides. `w.hostKind(kind)` (the game's: never a
// one-of kind) has the last word.
const NOT_HOST = Object.freeze(["worldBeast", "questingBeast", "landCrab", "croc", "hoopwarden", "hingePair", "bruiser", "lemurTroupe", "seaKind", "illusion", "mirrorClone", "ambient", "passiveBehavior", "stalker", "stalkerKin",
  "stalkerDecoy", "gatePredator", "farArrayBoss", "farArraySummon", "fracWarden", "astralMount", "astralCompanionOf", "astralOwner", "mount", "untargetable", "hidden", "canopyActor", "skirmishId", "watcherBoss",
  "watcherReflection", "morphWorm", "pentFinaleBeast", "thrall", "dinoWild", "retreating", "passingBeast", "playing", "blobRemnant", "friendly", "flying", "aloft", "mothChrysalis", "seedRealmHeart", "gloomFinale", "beastHotelOpponent"]);
const BIG_KINDS = Object.freeze(["unfolder", "belfry", "gnomon", "lodestarKeel", "errata", "stormwheel", "skyWhale", "greatOctopus", "mushroomGuy", "npc", "psychicCrystal", "astralWorm", "astralMirage", "voidWalker", "triceratops"]);
const GUARD_ROLES = Object.freeze(["gateWarden", "objectiveGuardian", "wingMiniboss", "finalBoss"]);
export const hitchGuardian = (q) => !!q && (GUARD_ROLES.includes(q.dungeonRole) || !!q.packGuardian || (!!q.boss && !q.worldBeast));
export function hitchHostOk(q, e, w = null, decree = false) {
  if (!q || q === e || q.dead || !(q.hp > 0) || isHitch(q) || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return false;
  if (q.hitchRidden && q.hitchRidden.by !== e?.id) return false;
  for (const k of NOT_HOST) if (q[k]) return false;
  if (BIG_KINDS.includes(q.kind) || LESSER_BEASTS.includes(q.kind) || q.foundryRole === "passive") return false;
  if (!decree && hitchGuardian(q)) return false;
  if (q.person || q.villager || q.unharmable) return false;
  if (w?.hostKind && !w.hostKind(q.kind)) return false;
  return true;
}
// The strongest it may take by decree: a guardian, then an elite, then the most health.
const strength = (q) => (hitchGuardian(q) ? 4e9 : 0) + (q.eliteId || q.marginWarden || q.kitRole === "elite" ? 2e9 : 0) + (Number(q.maxHp) || 0);
// The host it would leap to (none: null): within `range` tiles it can see, ridden by no other; by decree the strongest, else the one
// nearest her (its own host's place counted `prefer` tiles worse, so it leaves only for a better seat), ties by id.
export function hitchPickHost(e, w, range = HITCH.leap.range, decree = false, skip = null) {
  const p = w.player; let best = null, score = Infinity;
  for (const q of w.enemies || []) {
    if (q === skip || !hitchHostOk(q, e, w, decree)) continue; const d = hyp(q.x - e.x, q.y - e.y); if (d > range) continue;
    if (w.los && w.los(e, q) === false) continue;
    const s = decree ? -strength(q) : hyp(q.x - p.x, q.y - p.y) + (q.id === e.hitchHost ? HITCH.leap.prefer : 0) + (hashSeed(`${e.id}:hitch-host:${q.id}`) % 97) / 1e4;
    if (s < score) { score = s; best = q; }
  }
  return best;
}
export function hitchHostOf(e, w) { const id = e?.hitchHost; if (!id) return null; for (const q of w.enemies || []) if (q.id === id) return q.dead || !(q.hp > 0) ? null : q; return null; }
// Its seat on a host: the host's head (its scale × HITCH.body.seat over its feet).
export const hitchSeatOf = (q) => HITCH.body.seat * Math.max(.6, Math.min(3, Number(q?.scale) || 1));
// Staggered: a poise break (enemy-behaviour.ts), a stun past a flinch, a boss's broken poise, a pack creature's stunned phase.
export function hitchStaggered(q, living = true) { return !!q && !(living && q.dead) && ((Number(q.bhv?.stagger) || 0) > 0 || (Number(q.hitStun) || 0) > HITCH.ride.armour || (Number(q.poiseBreak) || 0) > 0 || q.pack?.phase === "stunned"); }
export function hitchMount(e, q) {
  const R = HITCH.ride;
  if (!q.hitchRidden) { q.hitchRidden = { by: e.id, speed: Number.isFinite(q.speedMultiplier) ? q.speedMultiplier : null, damage: Number(q.damage) || 1, baseDamage: Number.isFinite(q.baseDamage) ? q.baseDamage : null };
    q.speedMultiplier = (Number(q.speedMultiplier) || 1) * R.speed; q.damage = Math.max(1, Math.round((Number(q.damage) || 1) * R.damage)); if (Number.isFinite(q.baseDamage)) q.baseDamage = Math.max(1, Math.round(q.baseDamage * R.damage)); }
  q.aggro = q.aggro || !!e.aggro; e.hitchHost = q.id; e.hitchState = "ride"; e.hitchSeat = hitchSeatOf(q); e.hitchHostScale = Math.max(.6, Number(q.scale) || 1); e.hitchAir = 0; e.aloft = true; e.x = q.x; e.y = q.y;
}
// A host let go (alive: its own speed and blow back exactly as they were).
export function hitchRelease(q) {
  const r = q?.hitchRidden; if (!r) return; delete q.hitchRidden; delete q.hitchHeld;
  if (r.speed == null) delete q.speedMultiplier; else q.speedMultiplier = r.speed; q.damage = r.damage; if (r.baseDamage != null) q.baseDamage = r.baseDamage;
}
// Super-armour: a flinch never lands on a ridden host (a poise break does).
function armour(q) {
  if (hitchStaggered(q)) return;
  if ((Number(q.hitStun) || 0) > 0) q.hitStun = 0; if ((Number(q.recoil) || 0) > 0) q.recoil = 0;
  if (q.bhv && (Number(q.bhv.flinch) || 0) > 0) { q.bhv.flinch = 0; q.flinch = 0; }
}
// Whether a host's own brain is held this frame (the crown drives its Crowned Lunge): the game's creature loop and monster-pack.ts skip it.
export function hitchHolds(q, enemies) {
  const id = q?.hitchHeld; if (!id) return false;
  for (const c of enemies || []) if (c.id === id) { if (!c.dead && c.hp > 0 && c.hitchHost === q.id && c.pack?.attack === "hitchLunge") return true; break; }
  delete q.hitchHeld; return false;
}

// ---------------------------------------------------------------- its moves
const A = (id) => HITCH_ATTACKS[id];
function hurt(e, w, n, id, opts = null) { return !!w.hurt?.(e, n, opts ? { ...opts, source: id } : { source: id }); }
const open = (w, x, y) => !w.open || w.open(x, y);
function begin(e, s, w, id, data = null) {
  const p = w.player, M = A(id);
  s.attack = id; s.phase = "windup"; s.t = M.windup; s.seq = (Number(s.seq) || 0) + 1; s.state = "attack"; s.last = id; s.hitOnce = false; s.tele = null;
  s.cd = s.cd || {}; s.cd[id] = M.cooldown;
  const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; s.data = data || { ax: dx / m, ay: dy / m, left: 0, k: 0, to: null, T: 1, shot: false };
  START[id](e, s, w); w.moveSeen?.(e, id);
}
const toPhase = (s, phase, t) => { s.phase = phase; s.t = t; };
function endMove(e, s, gap) { s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.tele = null; s.t = 0; s.gap = gap; e.hitchCrouch = 0; e.hitchLash = 0; clearMarks(e, "lane"); clearMarks(e, "cone"); clearMarks(e, "ring"); }
const gapOf = (e) => (Number(e.attackGap) || HITCH.profile.attackGap) * (e.hitchLone ? HITCH.lone.gap : 1);
const origin = (e, w) => { const h = e.hitchState === "ride" ? hitchHostOf(e, w) : null; return h || e; };
const START = {
  hitchLunge(e, s, w) {
    const L = HITCH.lunge, d = s.data, h = hitchHostOf(e, w); if (!h) return;
    const p = w.player; d.left = Math.min(L.reach, hyp(p.x - h.x, p.y - h.y) + .6); h.hitchHeld = e.id; face(e, d.ax, d.ay); h.facingX = d.ax >= 0 ? 1 : -1;
    mark(e, "lane", h.x, h.y, { ax: d.ax, ay: d.ay, len: d.left + .4, w: L.width, warn: A("hitchLunge").windup, life: A("hitchLunge").windup + A("hitchLunge").active, seq: s.seq });
  },
  hitchPounce(e, s, w) { const P = HITCH.pounce, d = s.data, p = w.player; d.left = Math.min(P.reach, hyp(p.x - e.x, p.y - e.y) + .5); face(e, d.ax, d.ay); mark(e, "lane", e.x, e.y, { ax: d.ax, ay: d.ay, len: d.left + .3, w: P.width, warn: A("hitchPounce").windup, life: A("hitchPounce").windup + A("hitchPounce").active, seq: s.seq }); },
  hitchLash(e, s, w) { const L = HITCH.lash, d = s.data, o = origin(e, w); face(e, d.ax, d.ay); mark(e, "cone", o.x, o.y, { ax: d.ax, ay: d.ay, r: L.reach, half: L.half, warn: A("hitchLash").windup, life: A("hitchLash").windup + A("hitchLash").active, seq: s.seq }); },
  hitchFan(e, s, w) {
    const P = HITCH.fan, d = s.data, base = Math.atan2(d.ay, d.ax); face(e, d.ax, d.ay);
    for (let i = 0; i < P.count; i++) { const a = base + (i / (P.count - 1) - .5) * P.spread; mark(e, "lane", e.x, e.y, { ax: Math.cos(a), ay: Math.sin(a), len: P.speed * P.life * .8, w: P.r * .8, warn: A("hitchFan").windup, life: A("hitchFan").windup + .15, seq: s.seq }); }
  },
  hitchLeap(e, s, w) { const d = s.data, q = d.to ? hostById(w, d.to) : null; if (!q) { d.to = null; return; } face(e, q.x - e.x, q.y - e.y); mark(e, "ring", q.x, q.y, { r: HITCH.leap.ring, warn: A("hitchLeap").windup + HITCH.leap.maxT, life: A("hitchLeap").windup + HITCH.leap.maxT + .2, seq: s.seq }); },
};
function hostById(w, id) { for (const q of w.enemies || []) if (q.id === id) return q; return null; }
const RUN = {
  hitchLunge(e, s, w) {
    const L = HITCH.lunge, d = s.data, h = hitchHostOf(e, w), M = A("hitchLunge"), p = w.player;
    if (!h || hitchStaggered(h)) { if (h) delete h.hitchHeld; endMove(e, s, gapOf(e)); return; }
    seat(e, h);
    if (s.phase === "windup") { e.hitchCrouch = Math.min(1, 1 - s.t / M.windup); if (s.t <= 0) { e.hitchCrouch = 0; toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") {
      const k = Math.max(L.minK, Math.min(L.maxK, Number(h.speedMultiplier) || 1)); let step = Math.min(d.left, L.speed * k * w.dt);
      while (step > 1e-6) { const st = Math.min(.25, step); step -= st; if (!open(w, h.x + d.ax * st, h.y + d.ay * st) || !w.move(h, d.ax * st, d.ay * st)) { d.left = 0; break; } d.left -= st; }
      seat(e, h); e.hitchLash = .4;
      const r = (Number(h.bodyRadius) || .4) + L.hit;
      if (!s.hitOnce && p.hp > 0 && hyp(p.x - h.x, p.y - h.y) <= r) { s.hitOnce = true; if (hurt(e, w, hitchDmg(e, "hitchLunge"), "hitchLunge", { jumpable: false })) { burst(e, 1, p.x, p.y, .5, .3); w.shake?.(.08, .14); } }
      if (d.left <= 1e-6 || s.t <= 0) { delete h.hitchHeld; clearMarks(e, "lane"); toPhase(s, "recover", M.recover); }
      return; }
    e.hitchLash = Math.max(0, s.t / M.recover) * .4; if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hitchPounce(e, s, w) {
    const P = HITCH.pounce, d = s.data, M = A("hitchPounce"), p = w.player;
    if (s.phase === "windup") { e.hitchCrouch = Math.min(1, 1 - s.t / M.windup); if (s.t <= 0) { e.hitchCrouch = 0; toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") {
      let step = Math.min(d.left, P.speed * w.dt); while (step > 1e-6) { const st = Math.min(.25, step); step -= st; if (!open(w, e.x + d.ax * st, e.y + d.ay * st) || !w.move(e, d.ax * st, d.ay * st)) { d.left = 0; break; } d.left -= st; }
      const k = 1 - Math.max(0, s.t) / M.active; e.hitchAir = Math.sin(Math.PI * Math.min(1, k * 1.4)) * .35;
      if (!s.hitOnce && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= HITCH.body.hit + P.hit) { s.hitOnce = true; if (hurt(e, w, hitchDmg(e, "hitchPounce"), "hitchPounce", { jumpable: false })) burst(e, 1, p.x, p.y, .4, .3); }
      if (d.left <= 1e-6 || s.t <= 0) { e.hitchAir = 0; clearMarks(e, "lane"); toPhase(s, "recover", M.recover); }
      return; }
    e.hitchAir = 0; if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hitchLash(e, s, w) {
    const L = HITCH.lash, d = s.data, M = A("hitchLash"), p = w.player, o = origin(e, w); if (e.hitchState === "ride") { const h = hitchHostOf(e, w); if (!h) { endMove(e, s, gapOf(e)); return; } seat(e, h); }
    if (s.phase === "windup") { e.hitchCrouch = Math.min(1, 1 - s.t / M.windup) * .6; e.hitchLash = -.6 * e.hitchCrouch; for (const q of hitchPools(e).marks) if (q.on && q.kind === "cone") { q.x = o.x; q.y = o.y; } if (s.t <= 0) { e.hitchCrouch = 0; toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") { e.hitchLash = 1 - Math.max(0, s.t) / M.active;
      if (!s.hitOnce && p.hp > 0) { s.hitOnce = true; const dx = p.x - o.x, dy = p.y - o.y, m = hyp(dx, dy); if (m <= L.reach + .25 && (m < .35 || (dx * d.ax + dy * d.ay) / (m || 1) >= Math.cos(L.half))) { if (hurt(e, w, hitchDmg(e, "hitchLash"), "hitchLash", { jumpable: false })) burst(e, 1, p.x, p.y, .45, .3); } }
      if (s.t <= 0) { clearMarks(e, "cone"); toPhase(s, "recover", M.recover); } return; }
    e.hitchLash = Math.max(0, s.t / M.recover); if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hitchFan(e, s, w) {
    const P = HITCH.fan, d = s.data, M = A("hitchFan");
    if (s.phase === "windup") { e.hitchCrouch = Math.min(1, 1 - s.t / M.windup); if (s.t <= 0) { e.hitchCrouch = 0; const F = hitchPools(e), base = Math.atan2(d.ay, d.ax), dmg = hitchDmg(e, "hitchFan");
      for (let i = 0; i < P.count; i++) { const q = F.darts[i], a = base + (i / (P.count - 1) - .5) * P.spread; q.on = true; q.x = e.x; q.y = e.y; q.vx = Math.cos(a) * P.speed; q.vy = Math.sin(a) * P.speed; q.t = 0; q.life = P.life; q.dmg = dmg; }
      clearMarks(e, "lane"); toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") { if (s.t <= 0) toPhase(s, "recover", M.recover); return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hitchLeap(e, s, w) {
    const L = HITCH.leap, d = s.data, M = A("hitchLeap"), q = d.to ? hostById(w, d.to) : null, ok = !!q && hitchHostOk(q, e, w, !!d.decree);
    if (s.phase === "windup") {
      if (!ok) { endMove(e, s, .3); return; }
      if (e.hitchState === "ride") { const h = hitchHostOf(e, w); if (h) seat(e, h); else e.hitchState = "skitter"; }
      e.hitchCrouch = Math.min(1, 1 - s.t / M.windup); for (const m of hitchPools(e).marks) if (m.on && m.kind === "ring") { m.x = q.x; m.y = q.y; }
      if (s.t <= 0) { const F = hitchPools(e), h = hitchHostOf(e, w); F.seat0 = e.hitchState === "ride" ? e.hitchSeat : HITCH.body.ground; if (h) hitchRelease(h); e.hitchHost = null;
        F.from.x = e.x; F.from.y = e.y; F.lead.x = q.x; F.lead.y = q.y; F.safe.x = e.x; F.safe.y = e.y; d.T = Math.max(L.minT, Math.min(L.maxT, hyp(q.x - e.x, q.y - e.y) / L.speed)); e.hitchState = "leap"; e.aloft = true; e.hitchCrouch = 0; toPhase(s, "active", d.T); }
      return; }
    if (s.phase === "active") {
      const F = hitchPools(e), k = Math.min(1, 1 - Math.max(0, s.t) / d.T), tx = ok ? q.x : F.lead.x, ty = ok ? q.y : F.lead.y; F.lead.x = tx; F.lead.y = ty;
      e.x = F.from.x + (tx - F.from.x) * k; e.y = F.from.y + (ty - F.from.y) * k; face(e, tx - F.from.x, ty - F.from.y);
      const s1 = ok ? hitchSeatOf(q) : HITCH.body.ground; e.hitchSeat = F.seat0 + (s1 - F.seat0) * k; e.hitchAir = 4 * L.arc * k * (1 - k);
      for (const m of F.marks) if (m.on && m.kind === "ring") { m.x = tx; m.y = ty; }
      if (open(w, e.x, e.y)) { F.safe.x = e.x; F.safe.y = e.y; }
      if (s.t <= 0) { e.hitchAir = 0; clearMarks(e, "ring"); burst(e, 0, e.x, e.y, .6, .35);
        if (ok) hitchMount(e, q); else { e.hitchState = "skitter"; e.aloft = false; e.hitchSeat = HITCH.body.ground; land(e, w); }
        F.leapCd = L.every + frac(`${e.id}:hitch-leap:${s.seq}`) * L.jitter; toPhase(s, "recover", M.recover); }
      return; }
    if (e.hitchState === "ride") { const h = hitchHostOf(e, w); if (h) seat(e, h); }
    if (s.t <= 0) endMove(e, s, gapOf(e) * .6);
  },
};
function seat(e, h) { e.x = h.x; e.y = h.y; e.hitchSeat = hitchSeatOf(h); e.hitchHostScale = Math.max(.6, Number(h.scale) || 1); }
// down on its feet where it is (a leap knocked short, a landing with no host): on open ground, else the last open ground it crossed
function land(e, w) { const F = hitchPools(e); if (!open(w, e.x, e.y)) { e.x = F.safe.x; e.y = F.safe.y; } e.aloft = false; e.hitchAir = 0; e.hitchSeat = HITCH.body.ground; }
function unhorse(e, s, w, text = HITCH.text.unhorsed) {
  if (s.attack) { s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.t = 0; }
  const h = e.hitchHost ? hostById(w, e.hitchHost) : null; if (h) hitchRelease(h);
  e.hitchHost = null; e.hitchState = "unhorsed"; e.hitchT = HITCH.unhorsed.seconds; e.hitchCrouch = 0; e.hitchLash = 0; clearMarks(e); land(e, w); s.gap = 0;
  burst(e, 0, e.x, e.y, .7, .4); w.say?.(text);
}
// Royal Decree: the strongest within reach takes the crown (a leap), and the kit's adds come (game.ts spawnKitAdds; at most `cap` of its own).
function decree(e, s, w) {
  const D = HITCH.decree; e.hitchDecree = true; burst(e, 2, e.x, e.y, 1.6, .8); w.shake?.(.1, .25); w.say?.(HITCH.text.decree);
  let mine = 0; for (const q of w.enemies || []) if (!q.dead && q.kitAddOf === e.id) mine++;
  const n = Math.min(D.adds, D.cap - mine); if (n > 0) w.hitchAdds?.(e, n);
  const q = hitchPickHost(e, w, D.reach, true);
  if (q && q.id !== e.hitchHost) { if (s.attack === "hitchLunge") { const h = hitchHostOf(e, w); if (h) delete h.hitchHeld; } if (s.attack) { s.attack = null; s.phase = null; } begin(e, s, w, "hitchLeap", { ax: 1, ay: 0, left: 0, k: 0, to: q.id, T: 1, decree: true }); }
}

// ---------------------------------------------------------------- the darts and the marks
function tickPools(e, w, F) {
  const dt = w.dt, p = w.player, r = HITCH.fan.r;
  for (const q of F.marks) if (q.on) { q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t >= q.life) q.on = false; }
  for (const q of F.bursts) if (q.on) { q.t += dt; if (q.t >= q.life) q.on = false; }
  for (const q of F.darts) { if (!q.on) continue; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.t >= q.life || !open(w, q.x, q.y)) { q.on = false; continue; }
    if (p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= r) { q.on = false; if (hurt(e, w, q.dmg, "hitchFan", { jumpable: false })) burst(e, 1, q.x, q.y, .3, .25); } }
}

// ---------------------------------------------------------------- its frame (monster-pack.ts updatePackMonster hands it every frame)
// Everything is its own: it returns true, so the pack's own brain never moves it.
export function hitchFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const F = hitchPools(e), p = w.player; F.clock += dt; if (!e.hitchState) Object.assign(e, hitchPoseDefaults());
  tickPools(e, w, F);
  if (e.dead) { const h = e.hitchHost ? hostById(w, e.hitchHost) : null; if (h) hitchRelease(h); e.hitchHost = null; for (const q of F.darts) q.on = false; clearMarks(e); s.attack = null; return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a crown is never flinched: its own windows are its stagger
  s.cd = s.cd || {}; for (const id in s.cd) if (s.cd[id] > 0) s.cd[id] = Math.max(0, s.cd[id] - dt);
  s.gap = Math.max(0, (Number(s.gap) || 0) - dt); F.leapCd = Math.max(0, (Number(F.leapCd) || 0) - dt);
  // laid with its hosts: on its first frame it is already riding the nearest (no leap)
  if (!e.hitchSeated) { e.hitchSeated = true; if (e.hitchState === "skitter" && !e.hitchLone && !s.attack) { const q = hitchPickHost(e, w, HITCH.leap.range * .5); if (q) hitchMount(e, q); } }
  let host = e.hitchState === "ride" ? hitchHostOf(e, w) : null;
  if (e.hitchState === "ride" && !host) { unhorse(e, s, w); host = null; }
  const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy);
  if (e.farBelow) { e.aggro = false; }
  else if (!e.aggro && p.hp > 0 && (d <= HITCH.sight || host?.aggro && hyp(p.x - host.x, p.y - host.y) <= HITCH.sight)) e.aggro = true;
  if (host) { seat(e, host); armour(host); if (e.aggro) host.aggro = true; }
  // Royal Decree, once, at half its health (it may cut short any move but a leap already in the air)
  if (!e.hitchDecree && e.maxHp > 0 && e.hp <= e.maxHp * HITCH.decree.at && e.aggro && !(s.attack === "hitchLeap" && s.phase === "active")) { decree(e, s, w); if (s.attack) return true; }
  if (s.attack) { s.t -= dt; RUN[s.attack]?.(e, s, w); return true; }
  // unhorsed: it scuttles for the next host, open to blows; then it leaps if one is near, else it fights on foot
  if (e.hitchState === "unhorsed") {
    e.hitchT = (Number(e.hitchT) || 0) - dt; const q = e.hitchLone ? null : hitchPickHost(e, w, HITCH.skitter.seek);
    if (q) { const mx = q.x - e.x, my = q.y - e.y, m = hyp(mx, my); if (m > .6) { const st = Math.min(m - .5, HITCH.unhorsed.speed * dt); face(e, mx, my); if (open(w, e.x + mx / m * st, e.y + my / m * st)) w.move(e, mx / m * st, my / m * st); } }
    if (e.hitchT <= 0) { e.hitchState = "skitter"; e.hitchT = 0; const r = e.hitchLone ? null : hitchPickHost(e, w); if (r && p.hp > 0) begin(e, s, w, "hitchLeap", { ax: 1, ay: 0, left: 0, k: 0, to: r.id, T: 1 }); }
    return true; }
  if (!e.aggro) { if (!host) { const a = ((hashSeed(e.id) % 628) / 100 + F.clock * .3) % TAU, vx = Math.cos(a) * .3 * dt, vy = Math.sin(a * .7) * .3 * dt; if (open(w, e.x + vx, e.y + vy)) w.move(e, vx, vy); } return true; }
  // alone for good once no host stands within its leap at a quarter of its health
  if (!host && !e.hitchLone && e.hp <= e.maxHp * HITCH.lone.at && !hitchPickHost(e, w)) { e.hitchLone = true; w.say?.(HITCH.text.lone); burst(e, 2, e.x, e.y, 1, .5); }
  if (host) {
    if (hitchStaggered(host) || s.gap > 0 || p.hp <= 0) return true;
    // a better seat (nearer her), or a host low or staggered, on its leap clock
    const low = host.hp <= (Number(host.maxHp) || 1) * HITCH.leap.low;
    if (F.leapCd <= 0 || (low && F.leapCd <= HITCH.leap.every * .6)) { const q = hitchPickHost(e, w, HITCH.leap.range, false, low ? host : null); if (q && q.id !== host.id) { begin(e, s, w, "hitchLeap", { ax: 1, ay: 0, left: 0, k: 0, to: q.id, T: 1 }); return true; } F.leapCd = 1.5; }
    const hd = hyp(p.x - host.x, p.y - host.y), free = !host.pack?.attack && !(host.telegraph > 0);
    pickMove(e, s, w, RIDE_MOVES, hd, free);
    return true; }
  // on foot: toward her (a host first, while it may ride), then its own moves
  if (!e.hitchLone && F.leapCd <= 0 && s.gap <= 0) { const q = hitchPickHost(e, w); if (q) { begin(e, s, w, "hitchLeap", { ax: 1, ay: 0, left: 0, k: 0, to: q.id, T: 1 }); return true; } F.leapCd = 1; }
  const K = HITCH.skitter, speed = K.speed * (Number(e.speedMultiplier) || 1) * (e.hitchLone ? HITCH.lone.speed : 1) * dt;
  let tx = 0, ty = 0; if (d > K.far) { tx = dx / d; ty = dy / d; } else if (d < K.near) { tx = -dx / (d || 1); ty = -dy / (d || 1); } else { const side = hashSeed(`${e.id}:hitch-orbit`) % 2 ? 1 : -1; tx = -dy / (d || 1) * side; ty = dx / (d || 1) * side; }
  if (tx || ty) { face(e, dx, dy); if (open(w, e.x + tx * speed, e.y + ty * speed)) w.move(e, tx * speed, ty * speed); }
  if (s.gap > 0 || p.hp <= 0) return true;
  pickMove(e, s, w, e.hitchLone ? LONE_MOVES : FOOT_MOVES, d, true);
  return true;
}
// One move from `list` ready and in range (never the last one twice running when another is ready), hashed; nothing allocated.
function pickMove(e, s, w, list, d, free) {
  let n = 0, other = 0;
  for (const id of list) { const M = A(id); if (s.cd[id] > 0 || d < M.range[0] || d > M.range[1] || (id === "hitchLunge" && !free) || (id === "hitchFan" && hitchLive(e, "darts"))) continue; n++; if (id !== s.last) other++; }
  if (!n) return false;
  const skipLast = other > 0, total = skipLast ? other : n; let k = hashSeed(`${e.id}:hitch-pick:${s.seq || 0}`) % total;
  for (const id of list) { const M = A(id); if (s.cd[id] > 0 || d < M.range[0] || d > M.range[1] || (id === "hitchLunge" && !free) || (id === "hitchFan" && hitchLive(e, "darts")) || (skipLast && id === s.last)) continue; if (k-- === 0) { begin(e, s, w, id); return true; } }
  return false;
}
// Its damage windows (game.ts landHit through hitchLandHit): in the air × leap.airMult; unhorsed × unhorsed.mult; riding a staggered host × ride.staggerMult.
export function hitchWindowMult(e, enemies = null) {
  if (!isHitch(e) || e.dead) return 1;
  if (e.hitchState === "leap" && e.pack?.attack === "hitchLeap" && e.pack.phase === "active") return HITCH.leap.airMult;
  if (e.hitchState === "unhorsed") return HITCH.unhorsed.mult;
  if (e.hitchState === "ride" && enemies) { const h = hitchHostOf(e, { enemies }); if (h && hitchStaggered(h)) return HITCH.ride.staggerMult; }
  return 1;
}
export const hitchAirborne = (e) => isHitch(e) && e.hitchState === "leap" && e.pack?.attack === "hitchLeap" && e.pack.phase === "active";

// ---------------------------------------------------------------- the overworld spawner (lightweight, pinned per section)
const NEIGH = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
const RING = (rx, ry) => Math.floor(Math.hypot(Number(rx) || 0, Number(ry) || 0));
// The Hitchcrown a section first seen at version `V` holds (none, or it and its hosts), deterministic per seed and section.
// `hostKind(kind)`: whether a kind may be a host (the game's: never a one-of kind). Never in a town, far domain, great building, keep,
// Pentagon, underwater or the sky, nor beside another lesser beast, the Foundry Bailiffs, a lemur troupe or the Hoopwarden.
export function hitchSpawns(map, seed, rx, ry, V = 0, hostKind = null) {
  const T = HITCH_SPAWN;
  if (!(V >= 1 && V <= T.version && Number.isInteger(V)) || !map || RING(rx, ry) < HITCH.ring) return []; // every version a section may be pinned at
  if (map.settlement || map.hamlet || map.farDomain || map.canopy || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm) return [];
  const home = T.biomes.includes(map.landscape?.biome); if (!home && V < T.roam.from) return []; // version 1: its home biomes only
  if ((map.enemySpawns || []).some((q) => LESSER_BEASTS.includes(q.kind) || q.bruiser || q.lemurTroupe || q.hoopwarden || q.kind === "hoopwarden" || q.kind === HITCH_KIND)) return [];
  const key = `${seed}:${T.key}:v${V}:${rx}:${ry}`; if (hashSeed(key) % 1000 >= (home ? T.perThousand : T.roam.perThousand)) return [];
  const width = 32, tiles = map.tiles || [], busy = [...(map.objects || []), ...(map.enemySpawns || [])];
  const ok = (x, y) => { if (x < 0 || y < 0 || x >= width || y >= width) return false; const t = tiles[y * width + x]; if (!t || t.structure || t.buildingId || t.canopy || t.environment || t.hazard || t.stair || t.door || t.water || T.avoid.test(String(t.kind || ""))) return false; const g = crocGround(t); return g === "soft" || g === "rock"; };
  const region = new Int16Array(width * width).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < width * width; i++) { if (region[i] >= 0 || !ok(i % width, (i / width) | 0)) continue; const id = sizes.length; let n = 0; region[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % width, y = (j / width) | 0; n++;
      for (const [ex, ey] of NEIGH) { const nx = x + ex, ny = y + ey, k = ny * width + nx; if (nx < 0 || ny < 0 || nx >= width || ny >= width || region[k] >= 0 || !ok(nx, ny)) continue; if ((Number(tiles[j]?.elev) || 0) !== (Number(tiles[k]?.elev) || 0)) continue; region[k] = id; stack.push(k); } }
    sizes.push(n); }
  const level = (t, x, y) => { const q = tiles[y * width + x]; return !!q && ok(x, y) && (Number(q.elev) || 0) === (Number(t.elev) || 0) && region[y * width + x] === region[t.y * width + t.x]; };
  const spots = [];
  for (const t of tiles) { if (!t || !(sizes[region[t.y * width + t.x]] >= T.room)) continue; if (t.x < T.fromEdge || t.y < T.fromEdge || t.x > width - 1 - T.fromEdge || t.y > width - 1 - T.fromEdge) continue;
    let fine = true; for (let qy = -T.pad; qy <= T.pad && fine; qy++) for (let qx = -T.pad; qx <= T.pad && fine; qx++) fine = level(t, t.x + qx, t.y + qy);
    if (fine && busy.every((o) => hyp(o.x - t.x, o.y - t.y) >= T.clearOf)) spots.push(t); }
  if (!spots.length) return [];
  spots.sort((a, b) => hashSeed(`${key}:${a.x}:${a.y}`) - hashSeed(`${key}:${b.x}:${b.y}`) || a.y - b.y || a.x - b.x);
  const t = spots[0], id = `${key}:0`, kinds = hostKinds(map.enemySpawns, hostKind, T.fallback), turn = frac(`${key}:turn`) * TAU, out = [{ id, kind: HITCH_KIND, x: t.x, y: t.y, hitchcrown: true, boss: false }];
  for (let i = 0; i < T.hosts; i++) { const a = turn + i * TAU / T.hosts, x = Math.round(t.x + Math.cos(a) * T.spread), y = Math.round(t.y + Math.sin(a) * T.spread);
    if (!level(t, x, y)) continue; out.push({ id: `${id}:host:${i}`, kind: kinds[(hashSeed(`${key}:host:${i}`) % kinds.length)], x, y, hitchHostOf: id, traits: [] }); }
  return out;
}
// The kinds its hosts are: those of the place's ordinary creatures (`spawns`), else `fallback`.
function hostKinds(spawns, hostKind, fallback) {
  const seen = []; for (const q of spawns || []) { const k = q?.kind; if (!k || seen.includes(k) || q.boss || q.passiveBehavior || q.ambient || q.eliteId || q.dungeonRole === "gateWarden" || q.dungeonRole === "objectiveGuardian" || LESSER_BEASTS.includes(k) || BIG_KINDS.includes(k) || k === HITCH_KIND || q.bruiser || q.lemurTroupe || q.hoopwarden || q.flying) continue; if (hostKind && !hostKind(k)) continue; seen.push(k); }
  return seen.length ? seen.sort() : [...fallback];
}
// In a crossing or a keep: it and its hosts round a centre `cx, cy` (the place's own spot rules chose it), the hosts of `kinds`.
// A place's own ordinary kinds (a keep's floor), for its hosts.
export const hitchPlaceKinds = (spawns) => hostKinds(spawns, null, []);
// The keep floor roll (game.ts generatePinnedDungeon, a keep's floor first generated from now on): whether it holds the Hitchcrown.
export function hitchKeepRoll(seed, id, ring) { return (Number(ring) || 0) >= HITCH.ring && hashSeed(`${seed}:hitchcrown:keep:v${HITCH_SPAWN.keepVersion}:${id}`) % 1000 < HITCH_KIN.keepPerThousand; }
export function hitchKinGroup(id, cx, cy, kinds, fits, _key = id) {
  const K = HITCH_KIN, list = kinds?.length ? kinds : K.fallback, turn = frac(`${id}:turn`) * TAU, out = [{ id, kind: HITCH_KIND, x: cx, y: cy, hitchcrown: true, boss: false }];
  for (let i = 0; i < K.hosts; i++) { const a = turn + i * TAU / K.hosts, x = Math.round(cx + Math.cos(a) * K.spread), y = Math.round(cy + Math.sin(a) * K.spread);
    if (!fits(x, y) || out.some((q) => q.x === x && q.y === y)) continue; out.push({ id: `${id}:host:${i}`, kind: list[hashSeed(`${id}:host:${i}`) % list.length], x, y, hitchHostOf: id, traits: [] }); }
  return out;
}

// ---------------------------------------------------------------- the save record
// save.hitchcrowns (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept): { v: 1, slain: [spawn ids] } —
// the fallen, so none is laid again however its ground is reloaded (it pays once). At most `keep`, the newest last.
export const HITCH_SAVE = f({ keep: 400 });
export function ensureHitchState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.hitchcrowns && typeof save.hitchcrowns === "object" && !Array.isArray(save.hitchcrowns) ? save.hitchcrowns : {};
  const slain = Array.isArray(raw.slain) ? [...new Set(raw.slain.filter((q) => typeof q === "string" && q && q.length <= 240))].slice(-HITCH_SAVE.keep) : [];
  save.hitchcrowns = { ...raw, v: 1, slain };
  return save.hitchcrowns;
}
export function noteHitchSlain(save, id) { const S = ensureHitchState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; S.slain.push(id); if (S.slain.length > HITCH_SAVE.keep) S.slain.splice(0, S.slain.length - HITCH_SAVE.keep); return true; }
export const hitchSlainBefore = (save, id) => Array.isArray(save?.hitchcrowns?.slain) && save.hitchcrowns.slain.includes(id);
// A spawn of its group (the crown, or one of its hosts) already felled with its crown: never laid again.
export const hitchGroupSlain = (save, q) => !!q && (q.kind === HITCH_KIND ? hitchSlainBefore(save, q.id) : typeof q.hitchHostOf === "string" && hitchSlainBefore(save, q.hitchHostOf));

// ---------------------------------------------------------------- Usurper (its Echo: beast-passives.ts USURPER)
// A foe felled while staggered (hitchStaggered) gives `seconds` s of `damage` more damage and `speed` more speed. Runtime only.
export function usurperKill(game, e, now, U) { if (!U || !hitchStaggered(e, false)) return false; game.usurperUntil = now + U.seconds * 1000; return true; }
export const usurperOn = (game, now) => (Number(game?.usurperUntil) || 0) > now;

// ---------------------------------------------------------------- the game's hooks (game.ts calls only these, each one line)
// The pack world's entries (game.ts packWorld spreads them in): its adds through the guardians' kit, and which kinds may be hosts.
// `open(x, y)`: the game's open ground (a crown knocked from the air comes down on it).
export function hitchWorld(game, adds, hostKind, openAt) {
  game._hitchOpen = openAt;
  return game._hitchWorld || (game._hitchWorld = { hitchAdds: (e, n) => { const made = adds(e, n); e.kitCalls = (Number(e.kitCalls) || 0) + 1; return made; }, hostKind });
}
// The Hitchcrown falls for good (game.ts defeatEnemy, the paying one): its host is let go, its darts and marks go, and it is noted
// (save.hitchcrowns), so its ground never lays it (or its hosts) again.
export function hitchSlain(game, e) {
  if (!isHitch(e)) return false;
  const h = e.hitchHost ? (game.enemies || []).find((q) => q.id === e.hitchHost) : null; if (h) hitchRelease(h); e.hitchHost = null;
  const F = e.hitchFx; if (F) for (const k of Object.keys(HITCH_CAPS)) for (const q of F[k] || []) q.on = false;
  return typeof e.id === "string" ? noteHitchSlain(game.save, e.id) : false;
}
// A blow lands on it (game.ts landHit, after its damage): in its window the blow takes its extra; in the air the first knocks it down.
export function hitchLandHit(game, e, actual) {
  if (!isHitch(e) || e.dead || !(actual > 0)) return 0;
  const k = hitchWindowMult(e, game.enemies), extra = k > 1 ? Math.round(actual * (k - 1)) : 0; if (extra > 0) e.hp = Math.max(0, e.hp - extra);
  e.aggro = true;
  if (hitchAirborne(e) && e.hp > 0) { const s = e.pack, w = { enemies: game.enemies, open: game._hitchOpen || null, say: (t) => { game.message = t; } }; unhorse(e, s, w, HITCH.text.knocked); }
  if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
  return extra;
}
// Exact resume (game.ts loadArea, after the area's creatures are back): a host whose crown is not riding it gets its own speed and blow back.
export function hitchRestore(game) {
  const list = game.enemies || [];
  for (const q of list) { const r = q.hitchRidden; if (!r) continue; const c = list.find((o) => o.id === r.by); if (!c || c.dead || c.hitchHost !== q.id || c.hitchState !== "ride") hitchRelease(q); else delete q.hitchHeld; }
  for (const c of list) if (isHitch(c) && c.hitchState === "ride" && !c.dead) { const h = list.find((o) => o.id === c.hitchHost && !o.dead && o.hp > 0); if (!h || !h.hitchRidden || h.hitchRidden.by !== c.id) { c.hitchState = "skitter"; c.hitchHost = null; c.aloft = false; c.hitchSeat = HITCH.body.ground; } else { c.x = h.x; c.y = h.y; } }
}
