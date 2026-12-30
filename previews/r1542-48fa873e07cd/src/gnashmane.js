// Gnashmane (Tim, 2026-12-29): a roaming world beast (world-beasts.ts WORLD_BEASTS.gnashmane, POOL version 5) built as the Sun Titan
// is. A big red lion-bodied cat with a heavy mane, and in place of a lion's face a long pale crocodilian snout: bony, ridged, its teeth
// crossing outside the jaws. It is always hungry and it leads with its jaws. It belongs with Lumenlynx to the pride of cats that
// run the Questing Beast's trail as its outriders and hunt alongside the Stalker; with them and the third of the new kin it answers its
// kin's fights (GNASH_JOIN).
//
// Its own design, not the reference toy's: the mane is a bristling ruff of quills over red fur that it can raise and shake out (it is
// its only "power"); a ridge of bony plates (scutes) runs from the mane down its back and along the tail, which ends in a flat
// crocodilian paddle; the snout is long, flat-topped and pale as old bone, with a dark gum line and a row of crossing teeth; its eyes
// are small and amber under heavy bony brows; its claws are black. Its gait is low and long, the elbows out like a crocodile's.
//
// This module holds its numbers (GNASH), its moves (GNASH_ATTACKS, spread into monster-pack.ts ATTACK_MODULES), their START / RUN
// entries, its brain (gnashTick: the prowl, the dodge-out dart, the dodge-in lunge after it), its pools and their physics, the bleed its
// bites and slashes open, the kin join (GNASH_JOIN: when it comes into another's fight), its save record and its Echo's numbers.
// Game-side pieces live in gnashmane-hooks.ts.
//
// Its moves (Tim's list; every one telegraphed):
//   1 gnashShake   Mane Shake: it plants its feet and shakes its mane; quills fly out all round it, a few of them at the Wayfarer.
//   2 gnashSlam    Mane Slam: it rears back and slams down on a marked circle, its mane bristling; the landing hurts, and quills fly
//                  out in every direction from it.
//   3 gnashSlither Slither: it drops low, its limbs splayed, and slithers side to side down a marked lane, gnashing as it goes. Missed,
//                  it overshoots, turns and comes back at her, again and again (bounded: GNASH.slither.passes and maxTime).
//   4 gnashRocks   Rock Hurl: it spits a spray of rocks in a fan; each lands on a marked spot and bursts (Fire Burst's shape, bounded).
//                  It favours it straight after a slither.
//   5 (bleed)      Its bites and slashes open a bleed (bleed.ts, the Spinosaurus's), every GNASH.bleed.hits landed.
//   6 gnashBash    Shoulder Bash: a quick get-off-me with the left or right shoulder when she is close, or delivered at the end of a
//                  short run at her.
//   7 gnashBite    Bite: a lunge along a marked lane, its jaws wide.
//     gnashSwipe   Claw Swipes: two raking swipes, one side then the other, each a marked arc.
//     gnashLunge   Lunge: the dodge-in: it springs at her from range along a marked lane, bites, and springs straight back out.
//     (dart)       the dodge-out: idle and crowded, it springs back away from her (gnashTick), and its next pick is the Lunge.
//
// Bounded for the phone (GNASH.caps): every pool is allocated once on the beast (e.gnashFx); nothing is allocated per frame. Every
// choice is hashed from stable ids: no Math.random. A reload resumes no move (resetGnashRuntime); nothing of a fight is saved but its
// wounds (the hunt's) and the bleed (save.bleed).
//
// The pose contract the art reads (never timing):
//   e.gnashPose: null | "biteWind" | "bite" | "swipeWind" | "swipeL" | "swipeR" | "lungeWind" | "lunge" | "shakeWind" | "shake" |
//     "slamWind" | "slamRear" | "slam" | "slitherWind" | "slither" | "slitherTurn" | "rocksWind" | "rocks" | "bashWind" | "bash" |
//     "run" | "dart" | "land" | "recover" | "roar";
//   e.gnashAir (tiles above the ground), e.gnashJaw (0 shut .. 1 wide), e.gnashMane (0 flat .. 1 bristling), e.gnashSplay (0 standing
//   .. 1 low and splayed, the slither), e.gnashWeave (-1 .. 1: the slither's side to side), e.gnashSide (-1 left shoulder, 1 right),
//   e.gnashRear (0 .. 1 reared up), e.gnashMove (0 .. 1: the gait), e.gnashHeading { x, y }, e.gnashFx (the pools).
import { hashSeed } from "./random.js?v=r1542-48fa873e07cd";
import { ensureRot, healthCeiling } from "./water-traversal.js?v=r1542-48fa873e07cd"; // the rot (save.rot: maximum health lost until she rests)

const TAU = Math.PI * 2;
export const GNASH_KIND = "gnashmane";
// Its vitals against the Wayfarer (world-beasts.ts beastProfileVitals' shape): a full world beast, between the Stalker's class and the
// Mountain Turtle (Tim, 2026-12-29: "full world-beast level ... below the Questing Beast"): a little less health than the Sun Titan
// (it hits often), blows at the Spinosaurus's share and a touch over.
export const GNASH_PROFILE = Object.freeze({ name: "Gnashmane", hitsToKill: 68, hpPerLevel: 30, damageShare: .23, speed: 1.2, attackGap: .18, staggerResistance: .95 });
// Its home ground in the pool (world-beasts.ts POOL_JOIN, version 5): the savanna, the Painted Hills and the Oasis Ergs (regions at
// REGIONS version 37); it walks home to a canyon (BEAST_HOMES.canyon).
export const GNASH_POOL = Object.freeze({ version: 1, biomes: Object.freeze([]), regions: Object.freeze(["savanna", "strata", "oasis"]), regionVersion: 37 });
export const GNASH = Object.freeze({
  version: 1,
  caps: Object.freeze({ quills: 24, rocks: 7, bursts: 14 }),
  // The pose's eased values: jaw, mane, splay and rear ease toward their targets at `ease` a second.
  ease: 9,
  // The prowl: it keeps `near` .. `far` tiles from her, circling fast between (`strafe` of its pace), in jerky surges (`pulse` rad/s,
  // `dip` of its pace); its pace `speed` tiles/s (× its speed multiplier); its head turns `turn` rad/s.
  prowl: Object.freeze({ near: 1.7, far: 4, strafe: .6, speed: 3, back: .55, pulse: 2.4, dip: .35, turn: 3.6 }),
  // The dodge-out (the dart): idle between moves, her within `near` tiles for `after` s, it springs `dist` tiles straight back from her
  // in `time` s (`height` high), at most once every `gap` s; landing, its next pick is the Lunge if it is ready (the dodge back in).
  dart: Object.freeze({ near: 2.2, after: .8, dist: 3.2, time: .3, height: .55, gap: 4 }),
  // The bleed: every `hits`-th bite or slash that lands opens a bleed (bleed.ts; the Spinosaurus's own status, refreshed, never stacked).
  bleed: Object.freeze({ hits: 2 }),
  // Bite: a lane `reach` long and `width` wide; the lunge `lunge` s.
  bite: Object.freeze({ reach: 2.2, width: .85, lunge: .2 }),
  // Claw Swipes: `swipes` swipes `gap` s apart, alternating sides, each an arc `arc` degrees `reach` tiles round it, `share` of the move's damage.
  swipe: Object.freeze({ swipes: 2, gap: .34, reach: 2.4, arc: 150, share: 1, step: .35 }),
  // Lunge: a lane at most `reach` long, `width` wide, crossed in `time` s; the bite at its end; then `back` tiles straight back in
  // `backTime` s (the dodge-out), `height` high.
  lunge: Object.freeze({ reach: 5.6, width: .9, time: .3, back: 2.8, backTime: .3, height: .5 }),
  // Mane Shake: `quills` quills in a ring (a hashed turn) and `aimed` more at her across `spread` degrees, at `speed` for `range`
  // tiles, `r` round, each the move's damage.
  shake: Object.freeze({ quills: 10, aimed: 3, spread: 28, speed: 8.5, range: 7.5, r: .3, rise: .12 }),
  // Mane Slam: a circle `r` round, at most `reach` from it (following her until `lockAt` s before the slam); rearing the last `rear` of
  // the windup. Landing: the move's damage in the circle, then `quills` quills in a ring at `speed` for `range`, each `qShare` of it.
  slam: Object.freeze({ r: 1.9, reach: 2.8, lockAt: .25, follow: 4, rear: .45, quills: 12, speed: 7.5, range: 6.5, qShare: .4 }),
  // Slither: at most `passes` passes and `maxTime` s in all. Each pass: a lane through where she will be (`lead` s on) and `over` tiles
  // past her (at most `len`), `width` wide, marked `warn` s, crossed at `speed` tiles/s; it weaves `weave` tiles side to side every
  // `wave` tiles; a chomp every `chomp` s, at most `chomps` landing a pass, each `share` of the move's damage. A pass that lands ends it;
  // a miss overshoots and it turns `turn` s and comes back.
  slither: Object.freeze({ passes: 3, maxTime: 6.5, speed: 7, len: 9, over: 3.5, lead: .35, width: 1.1, warn: .42, weave: .45, wave: 1.7, chomp: .22, chomps: 2, share: .6, turn: .38 }),
  // Rock Hurl: `count` rocks in a fan `spread` degrees wide, one aimed at her spot, the others landing at hashed distances within
  // `range`; each flies `time` s (`stagger` s apart), `height` high, and bursts `r` round where it lands, the move's damage. It favours it
  // for `after` s after a slither.
  rocks: Object.freeze({ count: 6, spread: 80, range: Object.freeze([2.5, 7.5]), time: .8, stagger: .06, height: 2.4, r: 1, live: .3, after: 2.5 }),
  // Shoulder Bash: within `close` tiles a quick bash; farther (up to the move's range) it runs at her at `run` tiles/s for at most `runFor`
  // s and bashes when within `close`. The bash: a circle `r` round, `reach` ahead, pushing her `push` tiles and staggering her `stun` s.
  bash: Object.freeze({ close: 2.1, reach: 1.1, r: 1.3, push: 2.4, stun: .35, run: 9, runFor: .85 }),
  // The roar a joiner gives as it comes in (gnashmane-hooks.ts), seconds.
  arrive: Object.freeze({ time: 1.3, shake: .25, shakeSeconds: .5 }),
  text: Object.freeze({
    bleed: "Its teeth tear you open. You are bleeding!",
    slither: "It drops low and comes slithering at you, jaws snapping!",
    turn: "It overshoots, whips round and comes back at you!",
    shake: "It shakes its mane, and quills fly!",
    slam: "It rears up, its mane bristling, and slams down!",
    rocks: "It spits a spray of rocks!",
  }),
});
// The festering bite (Tim, 2026-12-29: "he can put the rot on you when he bites... like a komodo dragon... it will start spreading...
// not as intense as the Stalker's... you don't want to get bitten by him very much"). Only its bites (the Bite, the Lunge's bite, the
// slither's chomps) fester; claws, the bash, quills and rocks never do. It is the game's own rot (save.rot: maximum health lost until she
// rests or falls, water-traversal.ts healthCeiling), the Stalker's mist's and the blight's. Each bite that lands puts `seed` of her maximum
// health into the rot at once and seeds the spread: the rot then grows `rate` of her maximum health a second per seeded bite (at most
// `stacks` at once) for `seconds` s from the last bite, then stops. Never past `cap` of her maximum health in all (the rot of every
// source counted: the Stalker's mist may still take it past the cap; the fester then adds nothing): so it never kills on its own (the
// Stalker's can). Its clock is save.gnashmane.fester { left, stacks } (additive); the rot it laid is save.rot's own. A rest or a fall clears
// both (game.ts, beside clearRot). A full spread from one bite: 3% + 0.4% × 12 s = 7.8%; three bites close together: 9% + 1.2%/s ×
// 12 s = 23.4%, capped at 35%.
export const GNASH_ROT = Object.freeze({ seed: .03, rate: .004, stacks: 3, seconds: 12, cap: .35,
  text: Object.freeze({ start: "The bite festers. Rot spreads from it: your maximum health is falling until you rest.", spread: "The festering bite spreads." }) });
const festerRec = (save) => { const st = ensureGnashState(save), f = st.fester; if (f && typeof f === "object" && !Array.isArray(f)) return f; st.fester = { left: 0, stacks: 0 }; return st.fester; };
// A bite landed: the rot's seed now, and the spread seeded (or its clock refreshed and one more stack, to GNASH_ROT.stacks). Returns the
// rot laid now. Pure but for the save.
export function festerBite(save) {
  const max = Math.max(1, Number(save?.maxHp) || 1), f = festerRec(save), R = GNASH_ROT; ensureRot(save);
  const room = Math.max(0, Math.floor(max * R.cap) - Math.floor(save.rot)), add = Math.min(room, Math.max(1, Math.round(max * R.seed)));
  save.rot += add; f.left = R.seconds; f.stacks = Math.min(R.stacks, (Number(f.stacks) || 0) + 1); return add;
}
// One frame of the spread: the rot grows while its clock runs (fractions carried on the record). Returns the rot laid now.
export function festerTick(save, dt) {
  const f = save?.gnashmane?.fester; if (!f || !(f.left > 0) || !(dt > 0)) return 0;
  const R = GNASH_ROT, max = Math.max(1, Number(save.maxHp) || 1), step = Math.min(dt, f.left); ensureRot(save);
  f.left = Math.max(0, f.left - dt); f.owed = (Number(f.owed) || 0) + max * R.rate * Math.max(1, Math.min(R.stacks, Number(f.stacks) || 1)) * step;
  let add = Math.floor(f.owed); f.owed -= add; add = Math.min(add, Math.max(0, Math.floor(max * R.cap) - Math.floor(save.rot)));
  save.rot += add; if (!(f.left > 0)) { f.left = 0; f.stacks = 0; f.owed = 0; }
  return add;
}
export function clearGnashFester(save) { const f = save?.gnashmane?.fester; if (f && typeof f === "object") { f.left = 0; f.stacks = 0; f.owed = 0; } }
export const festering = (save) => (Number(save?.gnashmane?.fester?.left) || 0) > 0;
export { healthCeiling as gnashHealthCeiling };
// Its Echo, the Bristling Mane (echoes.ts ECHOES.gnashmane): when she is hurt, `chance` % (hashed per hurt) that quills burst from her at
// most once every `cooldown` s: each of the `maxFoes` nearest foes within `range` takes `share` × the Echo damage (echoes.ts echoDamage).
export const GNASH_ECHO = Object.freeze({ chance: 40, cooldown: 5, range: 4, share: .9, maxFoes: 5 });
// The moves (spread into monster-pack.ts ATTACK_MODULES). Times are seconds; `damage` multiplies its damage. The big hits (the Bite, the
// Slam's landing, the Lunge, a slither pass's two chomps) take a third of a strong build or more; the quills, rocks and swipes chip.
export const GNASH_ATTACKS = Object.freeze({
  gnashBite: { id: "gnashBite", name: "Bite", range: [0, 2.6], cooldown: 4.5, windup: .5, active: .5, recover: .5, damage: 1.3, tags: ["melee"], text: "It drops its long jaws and lunges along the marked lane. Roll aside: it bites deep, its bites make you bleed, and the bite festers: rot spreads from it until you rest." },
  gnashSwipe: { id: "gnashSwipe", name: "Claw Swipes", range: [0, 2.8], cooldown: 5, windup: .42, active: .85, recover: .5, damage: .7, tags: ["melee"], text: "It rakes with one forepaw and then the other, each sweep marked. Back off or roll through; the claws open a bleed." },
  gnashLunge: { id: "gnashLunge", name: "Lunge", range: [2.6, 6], cooldown: 7, windup: .55, active: 1, recover: .45, damage: 1.15, tags: ["melee", "charge"], text: "It springs in along the marked lane, bites (the bite festers), and springs straight back out. Step aside as it comes." },
  gnashShake: { id: "gnashShake", name: "Mane Shake", range: [0, 7.5], cooldown: 9, windup: .75, active: .5, recover: .6, damage: .45, tags: ["ranged"], text: "It plants its feet and shakes its mane: quills fly out all round it, a few straight at you. Weave between them." },
  gnashSlam: { id: "gnashSlam", name: "Mane Slam", range: [0, 3.6], cooldown: 10, windup: .9, active: .5, recover: .8, damage: 1.45, tags: ["ground"], text: "It rears up and slams down on the marked circle, mane bristling; quills burst out from where it lands. Get out of the circle, then away from the quills." },
  gnashSlither: { id: "gnashSlither", name: "Slither", range: [2, 12], cooldown: 14, windup: .7, active: 6.8, recover: .9, damage: 1.05, tags: ["charge"], text: "It drops low and slithers down the marked lane, snapping as it comes. Missed, it overshoots, turns and comes back, again and again: roll out of each lane." },
  gnashRocks: { id: "gnashRocks", name: "Rock Hurl", range: [2, 9], cooldown: 9, windup: .7, active: 1.5, recover: .6, damage: .8, tags: ["ranged", "ground"], text: "It spits a spray of rocks; each comes down on a marked spot and bursts. Stand where nothing is marked." },
  gnashBash: { id: "gnashBash", name: "Shoulder Bash", range: [0, 7], cooldown: 6, windup: .32, active: .9, recover: .5, damage: .7, tags: ["melee"], text: "Too close, and it throws a shoulder into you, or runs at you shoulder first. It knocks you back." },
});
export const GNASH_MOVES = Object.keys(GNASH_ATTACKS);

// ---------------------------------------------------------------- the kin join (Tim, 2026-12-29)
// The new kin (world-beasts.ts NEW_BEAST_KIN: "lumenLynx", "gnashmane", "kaiju") answer each other's fights, and the two cats (the
// Lumenlynx and Gnashmane) also come into the Stalker's and the Questing Beast's, as the Questing Beast's outriders. When the
// Wayfarer has fought one of those `after` s, Gnashmane rolls ONCE for that fight (hashed on the prey's id, which names the hunt and
// its cycle; the same on every reload): `kin` for a kin's fight, `stalker` / `questing` for those. It comes in from `arrive` tiles off
// with a roar (telegraphed), never into its own fight, never twice to one fight (save.gnashmane.joined, the newest `keep`), never when
// the area already holds `maxKin` joiners (a kin's fight: the other kin may come too) or `maxOutrider` (a Stalker or Questing Beast
// fight: one outrider at most, whichever cat came first). It is tuned as the roaming beast, at `hpShare` of its health, with no hunt,
// bounty or Echo of its own (`noRewards`; felled, game.ts kinJoinerReward pays it as its hunt's fall, once a body); when its prey is gone (dead, fled, out of reach) it gives up after `linger` s and slinks off, fading over
// `fade` s. Kept by the area's snapshot while it lives (exact resume; gnashmane-hooks.ts gnashRestore).
export const GNASH_JOIN = Object.freeze({
  version: 1,
  chance: Object.freeze({ kin: .3, stalker: .14, questing: .12 }),
  after: 7, range: 12, arrive: 11, keep: 24, maxKin: 2, maxOutrider: 1, hpShare: .55, linger: 4, fade: 1.2,
  text: Object.freeze({
    kin: "A roar answers from off past the rocks: Gnashmane has smelled the fight, and it is coming!",
    outrider: "Something red lopes in on the Questing Beast's trail: Gnashmane, its outrider, come to the kill!",
    stalkerAlly: "A roar from the grass: Gnashmane, hunting alongside the Stalker, comes running!",
    leave: "Gnashmane loses interest, snaps its jaws once, and lopes off.",
  }),
});
// Whether a creature is a kin joiner (any of the three new kin, whoever built it: the shared marker is `kinJoinOf`, the prey's id).
export const kinJoined = (e) => !!(e && e.kinJoinOf);
// The fight the Wayfarer is in that Gnashmane would answer, or null: { prey, kind } (kind "kin" | "stalker" | "questing"). `kin`:
// the kin ids (NEW_BEAST_KIN). The prey: roused, of a real hunt, alive, standing its ground, within `range` of her; never Gnashmane.
const PREY_PICK = { prey: null, kind: "" };
export function gnashJoinPrey(enemies, player, kin) {
  let best = null, kind = "", bd = GNASH_JOIN.range;
  for (const q of enemies || []) {
    if (q && !q.dead && q.riteBeast) return null; // Tim, 2026-12-29: a Rite of Ascendancy's beast is a solo fight: no joiner comes while one stands (riteSolo)
    if (!q || q.dead || !q.aggro || q.retreating || q.passingBeast || q.fleeTo || q.illusion || !q.id || q.kinJoinOf) continue;
    const k = q.kind !== GNASH_KIND && q.worldBeast && kin.includes(q.worldBeast) ? "kin" : q.stalker && !q.stalkerKin && !q.stalkerDecoy ? "stalker" : q.questingBeast ? "questing" : "";
    if (!k) continue;
    const dx = (Number(q.x) || 0) - player.x, dy = (Number(q.y) || 0) - player.y, d = Math.sqrt(dx * dx + dy * dy); if (d <= bd) { bd = d; best = q; kind = k; }
  }
  if (!best) return null;
  PREY_PICK.prey = best; PREY_PICK.kind = kind; return PREY_PICK;
}
// Whether it comes to this fight (hashed: the same on every reload). Pure.
export const gnashJoinRoll = (seed, preyId, kind) => (hashSeed(`${seed}:gnash-join:v${GNASH_JOIN.version}:${kind}:${preyId}`) % 1000) / 1000 < (GNASH_JOIN.chance[kind] || 0);
// Whether the area has room for it: kin joiners alive now, against the fight's cap. Pure.
export function gnashJoinRoom(enemies, kind) {
  let n = 0, gnash = false; for (const q of enemies || []) if (q && !q.dead && q.kinJoinOf) { n++; if (q.kind === GNASH_KIND) gnash = true; }
  if (gnash) return false; // one Gnashmane joiner at a time
  return n < (kind === "kin" ? GNASH_JOIN.maxKin : GNASH_JOIN.maxOutrider);
}
// Where it comes in: open ground `arrive` from the Wayfarer, away from the prey if it can (16 tries at most, in a hashed order). Pure.
export function gnashJoinSpot(seed, preyId, player, prey, open) {
  const turn = (hashSeed(`${seed}:gnash-arrive:${preyId}`) % 628) / 100, away = Math.atan2(player.y - prey.y, player.x - prey.x);
  for (const r of [GNASH_JOIN.arrive, GNASH_JOIN.arrive * .7, GNASH_JOIN.arrive * .45]) for (let i = 0; i < 16; i++) {
    const a = (i % 2 ? turn : away) + Math.floor((i + 1) / 2) * Math.PI / 8 * (i % 4 < 2 ? 1 : -1), x = player.x + Math.cos(a) * r, y = player.y + Math.sin(a) * r;
    if (open(x, y)) return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
  }
  return null;
}
// save.gnashmane: { v, joined: [prey ids of the fights it came to, newest last, at most GNASH_JOIN.keep], echoes (Bristling Mane bursts) }
// (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept).
export function ensureGnashState(save) {
  if (!save || typeof save !== "object") return { v: 1, joined: [], echoes: 0 };
  const o = save.gnashmane && typeof save.gnashmane === "object" && !Array.isArray(save.gnashmane) ? save.gnashmane : {};
  const list = Array.isArray(o.joined) ? o.joined.filter((q) => typeof q === "string" && q) : [];
  const n = Number(o.echoes);
  const fz = o.fester && typeof o.fester === "object" && !Array.isArray(o.fester) ? o.fester : {}, fl = Number(fz.left), fs = Number(fz.stacks), fo = Number(fz.owed);
  const fester = { ...fz, left: Number.isFinite(fl) ? Math.max(0, Math.min(GNASH_ROT.seconds, fl)) : 0, stacks: Number.isFinite(fs) ? Math.max(0, Math.min(GNASH_ROT.stacks, Math.floor(fs))) : 0, owed: Number.isFinite(fo) ? Math.max(0, Math.min(1, fo)) : 0 };
  if (!(fester.left > 0)) { fester.left = 0; fester.stacks = 0; fester.owed = 0; }
  save.gnashmane = { ...o, v: 1, joined: [...new Set(list)].slice(-GNASH_JOIN.keep), echoes: Number.isFinite(n) && n > 0 ? Math.floor(Math.min(n, 1e9)) : 0, fester };
  return save.gnashmane;
}
export const gnashJoinedFight = (save, preyId) => Array.isArray(save?.gnashmane?.joined) && save.gnashmane.joined.includes(preyId);
export function noteGnashJoin(save, preyId) { const st = ensureGnashState(save); if (!st.joined.includes(preyId)) st.joined.push(preyId); st.joined = st.joined.slice(-GNASH_JOIN.keep); }

// ---------------------------------------------------------------- the shared helpers monster-pack.ts hands over
let K = null;
export function installGnashKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const wrapAngle = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
export const isGnash = (e) => e?.kind === GNASH_KIND;
export function gnashHeading(e) { const h = e.gnashHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.gnashHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.gnashHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = gnashHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnToward(e, x, y, rate, dt) { const h = gnashHeading(e), cur = Math.atan2(h.y, h.x), diff = wrapAngle(Math.atan2(y - e.y, x - e.x) - cur), a = cur + Math.max(-rate * dt, Math.min(rate * dt, diff)); face(e, Math.cos(a), Math.sin(a)); }
const dmg = (e, id, share = 1) => Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (GNASH_ATTACKS[id]?.damage ?? 1)) * share));
const solid = (w, x, y) => !!w.tileOpen && !w.tileOpen(x + .5, y + .5);
const open = (w, x, y) => !w.open || w.open(x, y);
const A_ = (id) => GNASH_ATTACKS[id];
const bodyR = (e) => (K ? K.bodyRadius(e) : Math.max(.28, Number(e?.bodyRadius) || .38));
function laneDist(px, py, x, y, ux, uy, len) { const along = (px - x) * ux + (py - y) * uy; if (along < -.3 || along > len + .3) return Infinity; return Math.abs((px - x) * -uy + (py - y) * ux); }
function lurch(e, w, ux, uy, dist) { const n = Math.max(1, Math.ceil(dist / .25)); for (let i = 0; i < n; i++) if (!w.move(e, ux * dist / n, uy * dist / n)) return false; return true; }
function inArc(px, py, x, y, ux, uy, reach, arcDeg) { const dx = px - x, dy = py - y, m = hyp(dx, dy); if (m > reach) return false; if (m < .35) return true; return (dx * ux + dy * uy) / m >= Math.cos(arcDeg * Math.PI / 360); }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function gnashPools(e) {
  if (e.gnashFx && e.gnashFx.v === GNASH.version) return e.gnashFx;
  const C = GNASH.caps;
  const fx = {
    v: GNASH.version, clock: 0, crowd: 0, dartAt: -1e9, slitherAt: -1e9, lungeNext: false, bites: 0, shakes: 0, slams: 0, hurls: 0, darts: 0, bashes: 0,
    // a quill in flight: rising off the mane `rise` s, then flying straight; spent on a hit
    quills: pool(C.quills, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, left: 0, r: 0, dmg: 0, rise: 0, t: 0 })),
    // a rock in flight from (fx, fy) to (tx, ty): `wait` s before it leaves, `time` s in the air, then bursting `r` round for `live` s
    rocks: pool(C.rocks, () => ({ on: false, fx: 0, fy: 0, tx: 0, ty: 0, wait: 0, t: 0, time: 0, r: 0, dmg: 0, landed: false, live: 0 })),
    // drawn only: 0 a bite, 1 a quill's puff, 2 a slam's landing, 3 a rock's burst, 4 dust (the slither's furrow, a dart's landing), 5 a bash
    bursts: pool(C.bursts, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, kind: 0, ax: 1, ay: 0 })),
  };
  e.gnashFx = fx; return fx;
}
function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }
export function gnashLive(e, kind) { const F = e?.gnashFx; if (!F) return 0; const L = F[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (let i = 0; i < L.length; i++) if (L[i].on) n++; return n; }
const POOLS = ["quills", "rocks", "bursts"];
export function clearGnashPools(e) { const F = e.gnashFx; if (!F) return; for (const k of POOLS) for (const q of F[k]) q.on = false; }
// The pose contract's resting values (and the eased values' targets).
export const gnashPoseDefaults = () => ({ gnashPose: null, gnashAir: 0, gnashJaw: 0, gnashJawTo: 0, gnashMane: 0, gnashManeTo: 0, gnashSplay: 0, gnashSplayTo: 0, gnashRear: 0, gnashRearTo: 0, gnashWeave: 0, gnashSide: 1, gnashMove: 0, gnashDart: null });
// A reload: no move, quill, rock or dart resumes (its pools cleared); its heading is kept.
export function resetGnashRuntime(e) { Object.assign(e, gnashPoseDefaults()); clearGnashPools(e); if (e.gnashFx) { e.gnashFx.crowd = 0; e.gnashFx.lungeNext = false; } e.untargetable = false; return e; }
function burst(e, x, y, r, kind, total = .45, ax = 1, ay = 0) { const q = take(gnashPools(e).bursts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.kind = kind; q.ax = ax; q.ay = ay; }
function quillAt(e, x, y, ux, uy, speed, range, r, n, rise) { const q = take(gnashPools(e).quills); if (!q) return false; q.on = true; q.x = x; q.y = y; q.vx = ux * speed; q.vy = uy * speed; q.left = range / speed; q.r = r; q.dmg = n; q.rise = rise; q.t = 0; return true; }
function rockAt(e, fx, fy, tx, ty, wait, n) { const R = GNASH.rocks, q = take(gnashPools(e).rocks); if (!q) return false; q.on = true; q.fx = fx; q.fy = fy; q.tx = tx; q.ty = ty; q.wait = wait; q.t = 0; q.time = R.time; q.r = R.r; q.dmg = n; q.landed = false; q.live = 0; return true; }

// ---------------------------------------------------------------- its blows and the bleed
// A blow that lands on her (through her dodge and ward: the game's hurt). A bite or slash (`tear`) counts toward the bleed.
// A bite (`bite`) also festers (GNASH_ROT, through w.fester).
function strike(e, w, n, id, tear = false, opts = null, bite = false) {
  if (!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id })) return false;
  if (tear) { const F = gnashPools(e); F.bites++; if (F.bites % GNASH.bleed.hits === 0 && w.bleed?.(e)) w.say?.(GNASH.text.bleed); }
  if (bite) w.fester?.(e);
  return true;
}
// Whether the k-th landed tear opens a bleed (the tests' and the report's). Pure.
export const gnashBleedOn = (k) => k > 0 && k % GNASH.bleed.hits === 0;

// ---------------------------------------------------------------- every frame: the pools
function tickPools(e, w) {
  const F = gnashPools(e), dt = w.dt, p = w.player;
  for (const q of F.quills) { if (!q.on) continue; q.t += dt; if (q.rise > 0) { q.rise -= dt; continue; } q.left -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= q.r + .25) { q.on = false; if (strike(e, w, q.dmg, "gnashQuill")) burst(e, q.x, q.y, .45, 1, .25); continue; }
    if (q.left <= 0 || solid(w, q.x, q.y)) { q.on = false; burst(e, q.x, q.y, .35, 1, .25); } }
  for (const q of F.rocks) { if (!q.on) continue;
    if (q.wait > 0) { q.wait -= dt; continue; }
    if (!q.landed) { q.t += dt; if (q.t < q.time) continue;
      q.landed = true; burst(e, q.tx, q.ty, q.r * 1.25, 3, .5); w.shake?.(.06, .12);
      if (p.hp > 0 && hyp(p.x - q.tx, p.y - q.ty) <= q.r + .25) strike(e, w, q.dmg, "gnashRocks", false, { jumpable: false }); }
    q.live += dt; if (q.live >= GNASH.rocks.live) q.on = false; }
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
}
// A rock's place in the air (the art's): `out` { x, y, z } (z tiles up), or null before it leaves or once it has landed. Pure.
export function gnashRockAt(q, out) { if (!q?.on || q.wait > 0 || q.landed) return null; const k = Math.min(1, q.t / (q.time || 1)); out.x = q.fx + (q.tx - q.fx) * k; out.y = q.fy + (q.ty - q.fy) * k; out.z = Math.sin(Math.PI * k) * GNASH.rocks.height + (1 - k) * .9; return out; }

// ---------------------------------------------------------------- every frame (before the shared brain)
// Its pools and its eased pose. True when its frame is spent.
export function gnashFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const F = gnashPools(e);
  if (e.dead) { clearGnashPools(e); e.gnashAir = 0; e.untargetable = false; return true; }
  F.clock += w.dt;
  if (!e.gnashHeading) face(e, w.player.x - e.x, w.player.y - e.y);
  tickPools(e, w);
  const k = Math.min(1, w.dt * GNASH.ease);
  e.gnashJaw = (Number(e.gnashJaw) || 0) + ((Number(e.gnashJawTo) || 0) - (Number(e.gnashJaw) || 0)) * k;
  e.gnashMane = (Number(e.gnashMane) || 0) + ((Number(e.gnashManeTo) || 0) - (Number(e.gnashMane) || 0)) * k;
  e.gnashSplay = (Number(e.gnashSplay) || 0) + ((Number(e.gnashSplayTo) || 0) - (Number(e.gnashSplay) || 0)) * k;
  e.gnashRear = (Number(e.gnashRear) || 0) + ((Number(e.gnashRearTo) || 0) - (Number(e.gnashRear) || 0)) * k;
  if (!(s?.attack === "gnashSlither")) e.gnashWeave *= Math.max(0, 1 - w.dt * 6);
  return false;
}

// ---------------------------------------------------------------- the moves
// pose(e, name, jaw, mane, splay, rear): the pose and its eased targets (null leaves one as it is).
function pose(e, name, jaw = null, mane = null, splay = null, rear = null) { e.gnashPose = name; if (jaw != null) e.gnashJawTo = jaw; if (mane != null) e.gnashManeTo = mane; if (splay != null) e.gnashSplayTo = splay; if (rear != null) e.gnashRearTo = rear; }
const settle = (e) => { pose(e, null, 0, 0, 0, 0); e.gnashAir = 0; };
function aimAt(e, x, y, out) { const dx = x - e.x, dy = y - e.y, m = hyp(dx, dy) || 1; out.x = dx / m; out.y = dy / m; return out; }
function clampReach(e, p, reach) { const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy); if (m > reach) { p.x = e.x + dx / m * reach; p.y = e.y + dy / m * reach; } return p; }
const AIM = { x: 0, y: 0 };
// Its hashed variety: which shoulder it bashes with, the shake's turn, a rock's distance. Pure.
export const gnashSideRoll = (e, n) => (hashSeed(`${e?.id}:gnash-bash:${n}`) % 2 ? 1 : -1);
export const gnashShakeTurn = (e, n) => frac(`${e?.id}:gnash-shake:${n}`) * TAU;
export const gnashRockReach = (e, n, i) => { const R = GNASH.rocks.range; return R[0] + (R[1] - R[0]) * frac(`${e?.id}:gnash-rock:${n}:${i}`); };
// A slither lane: through where she will be `lead` s on and `over` past her (at most `len`), from where it is now. Writes d.lane, d.len, s.tele.
function slitherLane(e, s, w, d) {
  const S = GNASH.slither, p = w.player, v = w.playerVelocity || { x: 0, y: 0 }, tx = p.x + (Number(v.x) || 0) * S.lead, ty = p.y + (Number(v.y) || 0) * S.lead;
  aimAt(e, tx, ty, AIM); d.lane.x = AIM.x; d.lane.y = AIM.y; face(e, AIM.x, AIM.y);
  d.len = K.rayLength(w, e, d.lane, Math.max(3, Math.min(S.len, hyp(tx - e.x, ty - e.y) + S.over))); d.from.x = e.x; d.from.y = e.y;
  s.tele = { type: "lane", aim: d.lane, length: d.len, width: S.width * 2 };
}
export const GNASH_START = {
  gnashBite(e, s, w) { const d = s.data; s.windupTotal = s.t; d.hit = false; d.left = 0; s.tele = { type: "lane", aim: d.aim, length: K.rayLength(w, e, d.aim, GNASH.bite.reach + bodyR(e)), width: GNASH.bite.width * 2 }; pose(e, "biteWind", .35, .3, .15, 0); face(e, d.aim.x, d.aim.y); },
  gnashSwipe(e, s) { const d = s.data; s.windupTotal = s.t; d.n = 0; d.next = 0; d.side = gnashSideRoll(e, s.seq); s.tele = { type: "arc", aim: d.aim, radius: GNASH.swipe.reach + bodyR(e), arc: GNASH.swipe.arc }; pose(e, "swipeWind", .2, .2, .2, .15); e.gnashSide = d.side; face(e, d.aim.x, d.aim.y); },
  gnashLunge(e, s, w) { const L = GNASH.lunge, d = s.data, dist = hyp(d.target.x - e.x, d.target.y - e.y); s.windupTotal = s.t; d.stage = "wind"; d.t = 0; d.hit = false; d.from = { x: e.x, y: e.y };
    d.len = K.rayLength(w, e, d.aim, Math.min(L.reach, Math.max(1.2, dist - bodyR(e) * .5))); s.tele = { type: "lane", aim: d.aim, length: d.len + bodyR(e), width: L.width * 2 }; pose(e, "lungeWind", .25, .35, .35, 0); face(e, d.aim.x, d.aim.y); gnashPools(e).lungeNext = false; },
  gnashShake(e, s) { const d = s.data; s.windupTotal = s.t; d.done = false; s.tele = { type: "circle", x: e.x, y: e.y, radius: GNASH.shake.range * .55 }; pose(e, "shakeWind", .4, 1, .1, 0); face(e, d.aim.x, d.aim.y); },
  gnashSlam(e, s) { const P = GNASH.slam, d = s.data; s.windupTotal = s.t; d.mark = { x: d.target.x, y: d.target.y }; clampReach(e, d.mark, P.reach); d.landed = false;
    s.tele = { type: "circle", x: d.mark.x, y: d.mark.y, radius: P.r }; pose(e, "slamWind", .3, .8, 0, .3); face(e, d.aim.x, d.aim.y); },
  gnashSlither(e, s, w) { const d = s.data; s.windupTotal = s.t; d.pass = 0; d.stage = "warn"; d.t = 0; d.time = 0; d.chomp = 0; d.landed = 0; d.hitPass = false; d.weave = 0; d.lane = { x: d.aim.x, y: d.aim.y }; d.from = { x: e.x, y: e.y }; d.len = 0;
    slitherLane(e, s, w, d); pose(e, "slitherWind", .5, .5, .8, 0); w.say?.(GNASH.text.slither); },
  gnashRocks(e, s) { const d = s.data; s.windupTotal = s.t; d.laid = false; s.tele = { type: "arc", aim: d.aim, radius: GNASH.rocks.range[1], arc: GNASH.rocks.spread + 10 }; pose(e, "rocksWind", .7, .3, .1, .2); face(e, d.aim.x, d.aim.y); },
  gnashBash(e, s, w) { const B = GNASH.bash, d = s.data, dist = hyp(d.target.x - e.x, d.target.y - e.y); s.windupTotal = s.t; d.side = gnashSideRoll(e, s.seq); e.gnashSide = d.side; d.run = dist > B.close; d.runT = 0; d.hit = false; d.bashed = false;
    s.tele = d.run ? { type: "lane", aim: d.aim, length: K.rayLength(w, e, d.aim, Math.min(B.run * B.runFor, dist + 1)), width: B.r * 1.4 } : { type: "arc", aim: d.aim, radius: B.reach + bodyR(e) + B.r * .6, arc: 120 };
    pose(e, "bashWind", .1, .5, .1, 0); face(e, d.aim.x, d.aim.y); },
};
export const GNASH_RUN = {
  gnashBite(e, s, w) {
    const B = GNASH.bite, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; pose(e, "bite", 1, .5, .2, 0); d.left = B.lunge; K.toPhase(s, "active", A_("gnashBite").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    if (d.left > 0) { d.left -= w.dt; lurch(e, w, d.aim.x, d.aim.y, B.reach * .5 / B.lunge * w.dt); }
    if (!d.hit && d.left <= 0) { d.hit = true; e.gnashJawTo = 0; const p = w.player, r = bodyR(e) + B.reach * .55;
      if (p.hp > 0 && laneDist(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y, bodyR(e) + B.reach * .7) <= B.width) strike(e, w, dmg(e, "gnashBite"), "gnashBite", true, null, true);
      burst(e, e.x + d.aim.x * r, e.y + d.aim.y * r, .8, 0, .3, d.aim.x, d.aim.y); }
    if (s.t <= 0) K.toPhase(s, "recover", A_("gnashBite").recover);
  },
  gnashSwipe(e, s, w) {
    const S = GNASH.swipe, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { d.next = 0; K.toPhase(s, "active", A_("gnashSwipe").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    d.next -= w.dt;
    if (d.n < S.swipes && d.next <= 0) { // a swipe: this side's paw rakes the arc; the next is marked from the other side
      const side = d.n % 2 ? -d.side : d.side, p = w.player; e.gnashSide = side; pose(e, side < 0 ? "swipeL" : "swipeR", .4, .4, .25, .1);
      lurch(e, w, d.aim.x, d.aim.y, S.step);
      if (p.hp > 0 && inArc(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y, S.reach + bodyR(e), S.arc)) strike(e, w, dmg(e, "gnashSwipe", S.share), "gnashSwipe", true);
      const r = bodyR(e) + S.reach * .6; burst(e, e.x + d.aim.x * r, e.y + d.aim.y * r, S.reach * .7, 0, .28, -d.aim.y * side, d.aim.x * side);
      d.n++; d.next = S.gap; aimAt(e, w.player.x, w.player.y, AIM); d.aim.x = AIM.x; d.aim.y = AIM.y; face(e, AIM.x, AIM.y);
      s.tele = d.n < S.swipes ? { type: "arc", aim: d.aim, radius: S.reach + bodyR(e), arc: S.arc } : null; }
    if ((d.n >= S.swipes && d.next <= 0) || s.t <= 0) { s.tele = null; K.toPhase(s, "recover", A_("gnashSwipe").recover); }
  },
  gnashLunge(e, s, w) {
    const L = GNASH.lunge, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; d.stage = "in"; d.t = 0; d.from.x = e.x; d.from.y = e.y; pose(e, "lunge", 1, .6, .3, 0); K.toPhase(s, "active", A_("gnashLunge").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    d.t += w.dt;
    if (d.stage === "in") { // the dodge in: along its lane, low, jaws wide
      const k = Math.min(1, d.t / L.time); lurch(e, w, d.aim.x, d.aim.y, d.len / L.time * w.dt); e.gnashAir = Math.sin(Math.PI * k) * L.height * .5;
      const p = w.player, hx = e.x + d.aim.x * (bodyR(e) + .3), hy = e.y + d.aim.y * (bodyR(e) + .3);
      if (!d.hit && p.hp > 0 && hyp(p.x - hx, p.y - hy) <= L.width + .2) { d.hit = true; e.gnashJawTo = 0; strike(e, w, dmg(e, "gnashLunge"), "gnashLunge", true, null, true); burst(e, hx, hy, .8, 0, .3, d.aim.x, d.aim.y); }
      if (k >= 1) { if (!d.hit) { e.gnashJawTo = 0; burst(e, hx, hy, .6, 0, .25, d.aim.x, d.aim.y); } d.stage = "out"; d.t = 0; e.gnashAir = 0; pose(e, "dart", 0, .3, .1, 0); }
      return; }
    if (d.stage === "out") { // the dodge out: straight back the way it came, still facing her
      const k = Math.min(1, d.t / L.backTime); lurch(e, w, -d.aim.x, -d.aim.y, L.back / L.backTime * w.dt); e.gnashAir = Math.sin(Math.PI * k) * L.height;
      if (k >= 1) { e.gnashAir = 0; burst(e, e.x, e.y, .9, 4, .35); pose(e, "land", 0, .2, .1, 0); K.toPhase(s, "recover", A_("gnashLunge").recover); }
      return; }
    if (s.t <= 0) K.toPhase(s, "recover", A_("gnashLunge").recover);
  },
  gnashShake(e, s, w) {
    const Q = GNASH.shake, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; pose(e, "shake", .5, 1, .1, 0); K.toPhase(s, "active", A_("gnashShake").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    if (!d.done) { d.done = true; const F = gnashPools(e), n = dmg(e, "gnashShake"), turn = gnashShakeTurn(e, ++F.shakes), r = bodyR(e) * .7;
      for (let i = 0; i < Q.quills; i++) { const a = turn + i / Q.quills * TAU; quillAt(e, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r - .3, Math.cos(a), Math.sin(a), Q.speed, Q.range, Q.r, n, Q.rise); }
      aimAt(e, w.player.x, w.player.y, AIM); const base = Math.atan2(AIM.y, AIM.x);
      for (let i = 0; i < Q.aimed; i++) { const a = base + (Q.aimed > 1 ? i / (Q.aimed - 1) - .5 : 0) * Q.spread * Math.PI / 180; quillAt(e, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r - .3, Math.cos(a), Math.sin(a), Q.speed, Q.range, Q.r, n, Q.rise * .5); }
      burst(e, e.x, e.y - .4, 1.3, 1, .4); w.say?.(GNASH.text.shake); }
    if (s.t <= 0) K.toPhase(s, "recover", A_("gnashShake").recover);
  },
  gnashSlam(e, s, w) {
    const P = GNASH.slam, d = s.data;
    if (s.phase === "windup") { // the circle follows her until it locks; it rears through the windup's last stretch
      if (s.t > P.lockAt) { const k = Math.min(1, w.dt * P.follow); d.mark.x += (w.player.x - d.mark.x) * k; d.mark.y += (w.player.y - d.mark.y) * k; clampReach(e, d.mark, P.reach); }
      if (s.tele) { s.tele.x = d.mark.x; s.tele.y = d.mark.y; s.tele.locked = s.t <= P.lockAt; }
      if (s.t <= P.rear && e.gnashPose !== "slamRear") pose(e, "slamRear", .6, 1, 0, 1);
      if (s.t <= 0) { aimAt(e, d.mark.x, d.mark.y, AIM); face(e, AIM.x, AIM.y); K.toPhase(s, "active", A_("gnashSlam").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    if (!d.landed) { d.landed = true; s.tele = null; pose(e, "slam", .2, 1, .3, 0); const dx = d.mark.x - e.x, dy = d.mark.y - e.y, m = hyp(dx, dy); if (m > bodyR(e)) lurch(e, w, dx / m, dy / m, m - bodyR(e));
      burst(e, d.mark.x, d.mark.y, P.r * 1.2, 2, .55); w.shake?.(.2, .25); const p = w.player;
      if (p.hp > 0 && hyp(p.x - d.mark.x, p.y - d.mark.y) <= P.r + .25) strike(e, w, dmg(e, "gnashSlam"), "gnashSlam", false, { jumpable: false });
      const F = gnashPools(e), n = dmg(e, "gnashSlam", P.qShare), turn = gnashShakeTurn(e, 1000 + ++F.slams);
      for (let i = 0; i < P.quills; i++) { const a = turn + i / P.quills * TAU; quillAt(e, d.mark.x + Math.cos(a) * P.r * .5, d.mark.y + Math.sin(a) * P.r * .5, Math.cos(a), Math.sin(a), P.speed, P.range, GNASH.shake.r, n, GNASH.shake.rise); }
      w.say?.(GNASH.text.slam); }
    if (s.t <= 0) K.toPhase(s, "recover", A_("gnashSlam").recover);
  },
  gnashSlither(e, s, w) {
    const S = GNASH.slither, d = s.data, F = gnashPools(e);
    if (s.phase === "windup") { slitherLane(e, s, w, d); if (s.t <= 0) { d.stage = "go"; d.t = 0; d.hitPass = false; d.chomp = 0; d.landed = 0; pose(e, "slither", .8, .5, 1, 0); K.toPhase(s, "active", A_("gnashSlither").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    d.t += w.dt; d.time += w.dt;
    const end = () => { s.tele = null; F.slitherAt = F.clock; e.gnashWeave = 0; pose(e, "recover", 0, .3, .3, 0); K.toPhase(s, "recover", A_("gnashSlither").recover); };
    if (d.time >= S.maxTime || s.t <= 0) { end(); return; }
    if (d.stage === "turn") { // it overshot: it whips round toward her, low, and the next lane is marked
      turnToward(e, w.player.x, w.player.y, 12, w.dt); if (d.t >= S.turn) { slitherLane(e, s, w, d); d.stage = "warn"; d.t = 0; pose(e, "slitherWind", .6, .5, 1, 0); } return; }
    if (d.stage === "warn") { slitherLane(e, s, w, d); if (d.t >= S.warn) { d.stage = "go"; d.t = 0; d.hitPass = false; d.chomp = 0; d.landed = 0; d.from.x = e.x; d.from.y = e.y; pose(e, "slither", .8, .5, 1, 0); } return; }
    // the pass: down its lane, weaving, snapping as it goes
    const step = S.speed * w.dt, moved = lurch(e, w, d.lane.x, d.lane.y, step), done = hyp(e.x - d.from.x, e.y - d.from.y);
    d.weave += step; e.gnashWeave = Math.sin(d.weave / S.wave * TAU); e.gnashJawTo = .45 + .55 * Math.abs(Math.sin(d.weave / S.wave * TAU * 2));
    d.chomp -= w.dt;
    if (d.chomp <= 0) { d.chomp = S.chomp; const p = w.player, hx = e.x + d.lane.x * (bodyR(e) + .25) - d.lane.y * e.gnashWeave * S.weave, hy = e.y + d.lane.y * (bodyR(e) + .25) + d.lane.x * e.gnashWeave * S.weave;
      if (d.landed < S.chomps && p.hp > 0 && hyp(p.x - hx, p.y - hy) <= S.width && strike(e, w, dmg(e, "gnashSlither", S.share), "gnashSlither", true, null, true)) { d.landed++; d.hitPass = true; burst(e, hx, hy, .7, 0, .25, d.lane.x, d.lane.y); }
      burst(e, e.x - d.lane.x * bodyR(e), e.y - d.lane.y * bodyR(e), .7, 4, .6, d.lane.x, d.lane.y); }
    if (!moved || done >= d.len) { d.pass++;
      if (d.hitPass || d.pass >= S.passes) { end(); return; }
      d.stage = "turn"; d.t = 0; s.tele = null; pose(e, "slitherTurn", .3, .6, .7, 0); w.say?.(GNASH.text.turn); }
  },
  gnashRocks(e, s, w) {
    const R = GNASH.rocks, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; pose(e, "rocks", 1, .3, .1, 0); K.toPhase(s, "active", A_("gnashRocks").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    if (!d.laid) { d.laid = true; const F = gnashPools(e), n = dmg(e, "gnashRocks"), hurl = ++F.hurls, p = w.player, base = Math.atan2(d.aim.y, d.aim.x), r = bodyR(e) + .3, mx = e.x + d.aim.x * r, my = e.y + d.aim.y * r;
      // one at her spot, the rest across the fan (the middle skipped: hers), each at a hashed reach
      const at = Math.min(R.range[1], Math.max(R.range[0], hyp(p.x - e.x, p.y - e.y)));
      rockAt(e, mx, my, e.x + Math.cos(base) * at, e.y + Math.sin(base) * at, 0, n);
      for (let i = 1; i < R.count; i++) { const k = (i - .5) / (R.count - 1) - .5, a = base + k * R.spread * Math.PI / 180, reach = gnashRockReach(e, hurl, i), tx = e.x + Math.cos(a) * reach, ty = e.y + Math.sin(a) * reach;
        rockAt(e, mx, my, open(w, tx, ty) ? tx : e.x + Math.cos(a) * R.range[0], open(w, tx, ty) ? ty : e.y + Math.sin(a) * R.range[0], i * R.stagger, n); }
      burst(e, mx, my, .7, 4, .3); w.say?.(GNASH.text.rocks); }
    if (s.t <= 0 || (s.t <= A_("gnashRocks").active - R.time - R.stagger * R.count - .1 && gnashLive(e, "rocks") === 0)) K.toPhase(s, "recover", A_("gnashRocks").recover);
  },
  gnashBash(e, s, w) {
    const B = GNASH.bash, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; pose(e, d.run ? "run" : "bash", 0, .6, 0, 0); K.toPhase(s, "active", A_("gnashBash").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    if (!d.bashed && d.run) { // the run: at her, shoulder first, until close or its time is up
      d.runT += w.dt; aimAt(e, p.x, p.y, AIM); const c = Math.cos(.18 * w.dt * 10), sn = Math.sin(.18 * w.dt * 10) * Math.sign(d.aim.x * AIM.y - d.aim.y * AIM.x); // it turns a little after her
      const ax = d.aim.x * c - d.aim.y * sn, ay = d.aim.x * sn + d.aim.y * c; d.aim.x = ax; d.aim.y = ay; face(e, ax, ay);
      const moved = lurch(e, w, ax, ay, B.run * w.dt); e.gnashMove = 1;
      if (hyp(p.x - e.x, p.y - e.y) > B.close && d.runT < B.runFor && moved) return; }
    if (!d.bashed) { d.bashed = true; pose(e, "bash", 0, .8, 0, 0); e.gnashMove = 0; const r = bodyR(e) + B.reach, cx = e.x + d.aim.x * r - d.aim.y * d.side * .35, cy = e.y + d.aim.y * r + d.aim.x * d.side * .35;
      burst(e, cx, cy, B.r, 5, .3, d.aim.x, d.aim.y); gnashPools(e).bashes++;
      if (p.hp > 0 && hyp(p.x - cx, p.y - cy) <= B.r + .25 && strike(e, w, dmg(e, "gnashBash"), "gnashBash", false, { jumpable: false })) { w.push?.(e, B.push, r + B.r + 1); w.stun?.(B.stun); } }
    if (s.t <= 0 || d.bashed && s.t <= A_("gnashBash").active - .3) K.toPhase(s, "recover", A_("gnashBash").recover);
  },
};

// ---------------------------------------------------------------- readiness
export function gnashCan(e, s, w, id) {
  const A = GNASH_ATTACKS[id]; if (!A) return true;
  const C = GNASH.caps, live = (k) => gnashLive(e, k);
  if (id === "gnashShake") return live("quills") <= C.quills - GNASH.shake.quills - GNASH.shake.aimed;
  if (id === "gnashSlam") return live("quills") <= C.quills - GNASH.slam.quills;
  if (id === "gnashRocks") return live("rocks") === 0;
  return true;
}

// ---------------------------------------------------------------- its brain (every fighting frame, before the shared one)
// The prowl, the dart and the pick of its next move. True when its frame is spent.
export function gnashTick(e, s, w, p, d) {
  const F = gnashPools(e);
  if (e.gnashDart) { dartStep(e, w, F); return true; }
  if (e.kinArriving > 0) { e.kinArriving -= w.dt; pose(e, e.kinArriving > 0 ? "roar" : null, e.kinArriving > 0 ? 1 : 0, e.kinArriving > 0 ? 1 : 0, 0, e.kinArriving > 0 ? .4 : 0); turnToward(e, p.x, p.y, 6, w.dt); return e.kinArriving > 0; } // a joiner roars as it comes in
  const dt = w.dt, dx = p.x - e.x, dy = p.y - e.y, dist = hyp(dx, dy), P = GNASH.prowl, D = GNASH.dart;
  F.crowd = !s.attack && dist <= D.near ? F.crowd + dt : Math.max(0, F.crowd - dt * 2);
  if (s.attack || s.broken > 0 || e.hitStun > 0) return false;
  if (K?.bossPoise?.(e, s, w)) return true;
  turnToward(e, p.x, p.y, P.turn, dt);
  if (F.crowd >= D.after && F.clock - F.dartAt >= D.gap && beginDart(e, w, F)) return true;
  // the prowl: in to its band, out of it, and round it between, in surges
  const pace = P.speed * (Number(e.speedMultiplier) || 1) * (1 - P.dip * (.5 + .5 * Math.sin(F.clock * P.pulse))), ux = dist > 1e-6 ? dx / dist : 0, uy = dist > 1e-6 ? dy / dist : 0;
  let vx = 0, vy = 0; const orbit = s.orbitDir || 1;
  if (dist > P.far) { vx = ux; vy = uy; } else if (dist < P.near) { vx = -ux * P.back; vy = -uy * P.back; } else { vx = -uy * orbit * P.strafe + ux * .2; vy = ux * orbit * P.strafe + uy * .2; }
  const m = hyp(vx, vy); if (m > 1e-6) { const moved = w.move(e, vx / m * pace * Math.min(1, m) * dt, vy / m * pace * Math.min(1, m) * dt); if (!moved) w.detour?.(e, pace * dt); }
  e.gnashMove = Math.min(1, m * pace / P.speed);
  if (s.gap > 0) return true;
  // the pick: a ready move, never the last one twice when another is ready; hashed. After a dart the Lunge (the dodge back in) if
  // ready; just after a slither the Rock Hurl if ready.
  const ready = K.availableAttacks(e).filter((id) => K.attackReady(e, s, w, id, dist)); if (!ready.length) return true;
  let id = null;
  if (F.lungeNext && ready.includes("gnashLunge")) id = "gnashLunge";
  else if (F.clock - F.slitherAt <= GNASH.rocks.after && ready.includes("gnashRocks")) id = "gnashRocks";
  if (!id) { const fresh = ready.filter((q) => q !== s.last), choice = fresh.length ? fresh : ready; id = choice[hashSeed(`${e.id}:pick:${s.seq}`) % choice.length]; }
  F.lungeNext = false; s.last = id; s.state = "attack"; F.crowd = 0;
  K.beginAttack(e, s, id, w);
  return true;
}
// The dart (the dodge-out): straight back from her, or a little to one side where the ground behind is closed; false when nowhere to land.
function beginDart(e, w, F) {
  const D = GNASH.dart, p = w.player, dx = e.x - p.x, dy = e.y - p.y, m = hyp(dx, dy) || 1, side = (F.darts + 1) % 2 ? 1 : -1;
  for (const turn of [0, .55 * side, -.55 * side]) { const c = Math.cos(turn), sn = Math.sin(turn), rx = (dx * c - dy * sn) / m, ry = (dx * sn + dy * c) / m, lx = e.x + rx * D.dist, ly = e.y + ry * D.dist;
    if (!open(w, lx, ly)) continue;
    e.gnashDart = { t: 0, fx: e.x, fy: e.y, tx: lx, ty: ly }; F.dartAt = F.clock; F.crowd = 0; F.darts++; pose(e, "dart", 0, .4, .2, 0); return true; }
  F.dartAt = F.clock - D.gap * .5; return false;
}
function dartStep(e, w, F) {
  const D = GNASH.dart, h = e.gnashDart; h.t += w.dt; const k = Math.min(1, h.t / D.time);
  w.move(e, h.fx + (h.tx - h.fx) * k - e.x, h.fy + (h.ty - h.fy) * k - e.y); e.gnashAir = Math.sin(Math.PI * k) * D.height; turnToward(e, w.player.x, w.player.y, 10, w.dt);
  if (k >= 1) { e.gnashAir = 0; e.gnashDart = null; burst(e, e.x, e.y, .8, 4, .35); pose(e, "land", 0, .3, .1, 0); F.lungeNext = true; }
}

// ---------------------------------------------------------------- its Echo: the Bristling Mane (echoes.ts ECHOES.gnashmane)
// The roll for the n-th hurt: whether quills burst from her. Pure.
export function gnashEchoRoll(seed, n) { return hashSeed(`${seed}:gnash-echo:${n}`) % 100 < GNASH_ECHO.chance; }
const ECHO_FOES = new Array(GNASH_ECHO.maxFoes).fill(null), ECHO_D = new Float64Array(GNASH_ECHO.maxFoes);
function echoFoe(e) { return e && !e.dead && !e.untargetable && !e.playerAlly && !e.astralCompanionOf && !e.mount && !e.passiveBehavior && !e.ambient && !e.person && !e.npc; }
// She was hurt (echoes.ts echoEvent "hurt", with the Echo set): now and then, quills burst from her into the nearest foes. `world` the
// glyph world (damage, arc), `dmg` the Echo damage, `me` her centre. Returns the foes struck.
export function gnashEchoHurt(game, now, world, dmg, me) {
  const p = game.player; if (!p || !world || now < (p.echoGnashReadyAt || 0)) return 0;
  game.gnashEchoN = (Number(game.gnashEchoN) || 0) + 1; if (!gnashEchoRoll(game.save?.seed, game.gnashEchoN)) return 0;
  p.echoGnashReadyAt = now + GNASH_ECHO.cooldown * 1000;
  let n = 0; for (let i = 0; i < ECHO_FOES.length; i++) { ECHO_FOES[i] = null; ECHO_D[i] = Infinity; }
  for (const e of game.enemies || []) { if (!echoFoe(e)) continue; const d = hyp(e.x + .5 - me.x, e.y + .45 - me.y); if (d > GNASH_ECHO.range) continue;
    let k = ECHO_FOES.length - 1; if (d >= ECHO_D[k]) continue; while (k > 0 && ECHO_D[k - 1] > d) { ECHO_FOES[k] = ECHO_FOES[k - 1]; ECHO_D[k] = ECHO_D[k - 1]; k--; } ECHO_FOES[k] = e; ECHO_D[k] = d; }
  const hit = Math.max(1, Math.round(dmg * GNASH_ECHO.share));
  for (const e of ECHO_FOES) { if (!e) continue; world.arc?.(p, e, "#c8402a"); world.damage?.(e, hit); n++; }
  if (n && game.save) ensureGnashState(game.save).echoes++;
  return n;
}
export { frac as gnashFrac };
