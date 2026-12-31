// Lumenlynx's kin join (Tim, 2026-12-29: "these three monsters can all actually join in a fight together"; the two cats "follow the
// Questing Beast's trail as its outriders, and hunt alongside the Stalker"). Each new beast has its own join, with the same rules and caps
// as Gnashmane's (gnashmane.ts GNASH_JOIN); they share the kin list (world-beasts.ts NEW_BEAST_KIN) and the joiner marker `kinJoinOf` (its
// prey's id), so the caps count every kin joiner whoever built it. While the Wayfarer fights one of its kin (never another joiner), the
// Stalker or the Questing Beast for `after` s, Lumenlynx may come in: rolled once a fight (hashed: the seed, the prey's id, the kind of
// fight; no Math.random), only from its Aperture tier, never while one is already here, and only while the area holds fewer than
// `maxKin` kin joiners (a kin's fight) or `maxOutrider` (a Stalker or Questing Beast fight). It comes in from off screen with a message, a
// shake and its arrival roar (`kinArriving`: it starts nothing for that long). It is tuned as its roaming beast is, at `hpShare` of its
// health, with no hunt, bounty or Echo (`noRewards`; felled, game.ts kinJoinerReward pays it as its own hunt's fall would, once a body: its Echo once, its material, half the bounty). When its prey is gone it gives up after
// `linger` s and streaks off, fading over `fade` s. Kept by the area's snapshot while it lives (lynxRestore: exact resume); the fights
// it came to are save.lynxJoined (prey ids, the newest `keep`; additive at schema 14, written only once it has come). Overworld only, never
// in a town, an arena or a far domain. Nothing allocated per frame: the fight record is reused.
import { hashSeed } from "./random.js?v=r1553-cb112292b3d7";
import { WORLD_BEASTS, NEW_BEAST_KIN, beastProfileVitals, beastUnlocked } from "./world-beasts.js?v=r1553-cb112292b3d7";
import { BEAST_THREAT } from "./stages.js?v=r1553-cb112292b3d7";
import { LYNX, LYNX_ID, LYNX_KIND } from "./lumen-lynx.js?v=r1553-cb112292b3d7";
import { lynxDeathSweep } from "./lumen-lynx-moves.js?v=r1553-cb112292b3d7";

export const LYNX_JOIN = Object.freeze({
  version: 1,
  chance: Object.freeze({ kin: .3, stalker: .14, questing: .12 }), // Gnashmane's
  after: 9, // s of fight before it comes (Gnashmane's 7: the two never arrive together)
  range: 12, arrive: 11, keep: 24, maxKin: 2, maxOutrider: 1, hpShare: .55, linger: 4, fade: 1.2, // Gnashmane's
  shake: Object.freeze({ power: .1, seconds: .5 }),
  text: Object.freeze({
    kin: "Violet light streaks along the ground toward the fight: Lumenlynx has heard its kin, and it is coming!",
    questing: "Something white streaks in ahead of the Questing Beast: Lumenlynx, its outrider, runs with this hunt!",
    stalker: "A white shape darts out of nowhere beside the Stalker: Lumenlynx hunts with it!",
    leave: "Lumenlynx loses the scent of the fight, flattens its frill and streaks away.",
  }),
});

// save.lynxJoined: the prey ids of the fights it came to (strings, the newest last, at most `keep`).
export function ensureLynxJoins(save) {
  if (!save || typeof save !== "object" || save.lynxJoined === undefined) return [];
  const list = Array.isArray(save.lynxJoined) ? save.lynxJoined.filter((q) => typeof q === "string" && q) : [];
  save.lynxJoined = [...new Set(list)].slice(-LYNX_JOIN.keep); return save.lynxJoined;
}
export const lynxJoinedFight = (save, preyId) => Array.isArray(save?.lynxJoined) && save.lynxJoined.includes(preyId);
function noteLynxJoin(save, preyId) { const list = Array.isArray(save.lynxJoined) ? save.lynxJoined : (save.lynxJoined = []); if (!list.includes(preyId)) list.push(preyId); if (list.length > LYNX_JOIN.keep) list.splice(0, list.length - LYNX_JOIN.keep); }

// The fight it would answer, or null: { prey, kind } (kind "kin" | "stalker" | "questing"). The prey: roused, of a real hunt, alive,
// standing its ground, within `range` of her; a kin's own hunt (never Lumenlynx itself, never a joiner).
const PICK = { prey: null, kind: "" };
export function lynxJoinPrey(enemies, player) {
  let best = null, kind = "", bd = LYNX_JOIN.range;
  for (const q of enemies || []) {
    if (q && !q.dead && q.riteBeast) return null; // Tim, 2026-12-29: a Rite of Ascendancy's beast is a solo fight: no joiner comes while one stands
    if (!q || q.dead || !q.aggro || q.retreating || q.passingBeast || q.fleeTo || q.illusion || !q.id || q.kinJoinOf) continue;
    const k = q.kind !== LYNX_KIND && q.worldBeast && NEW_BEAST_KIN.includes(q.worldBeast) ? "kin" : q.stalker && !q.stalkerKin && !q.stalkerDecoy ? "stalker" : q.questingBeast ? "questing" : "";
    if (!k) continue;
    const dx = (Number(q.x) || 0) - player.x, dy = (Number(q.y) || 0) - player.y, d = Math.sqrt(dx * dx + dy * dy); if (d <= bd) { bd = d; best = q; kind = k; }
  }
  if (!best) return null; PICK.prey = best; PICK.kind = kind; return PICK;
}
// Whether it comes to this fight (hashed: the same on every reload). Pure.
export const lynxJoinRoll = (seed, preyId, kind) => (hashSeed(`${seed}:lynx-join:v${LYNX_JOIN.version}:${kind}:${preyId}`) % 1000) / 1000 < (LYNX_JOIN.chance[kind] || 0);
// Whether the area has room for it: kin joiners alive now against the fight's cap, and never a second Lumenlynx. Pure.
export function lynxJoinRoom(enemies, kind) {
  let n = 0; for (const q of enemies || []) { if (!q || q.dead) continue; if (q.kind === LYNX_KIND) return false; if (q.kinJoinOf) n++; }
  return n < (kind === "kin" ? LYNX_JOIN.maxKin : LYNX_JOIN.maxOutrider);
}
// Where it comes in: open ground `arrive` from the Wayfarer, beyond her from the prey if it can (16 tries at most, in a hashed order). Pure.
export function lynxJoinSpot(seed, preyId, player, prey, open) {
  const turn = (hashSeed(`${seed}:lynx-arrive:${preyId}`) % 628) / 100, away = Math.atan2(player.y - prey.y, player.x - prey.x);
  for (const r of [LYNX_JOIN.arrive, LYNX_JOIN.arrive * .7, LYNX_JOIN.arrive * .45]) for (let i = 0; i < 16; i++) {
    const a = (i % 2 ? turn : away) + Math.floor((i + 1) / 2) * Math.PI / 8 * (i % 4 < 2 ? 1 : -1), x = player.x + Math.cos(a) * r, y = player.y + Math.sin(a) * r;
    if (open(x, y)) return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
  }
  return null;
}
// A joiner tuned as its roaming beast, at `hpShare` of its health, with no hunt, bounty or Echo.
export function tuneLynxJoin(c, save, stats, preyId) {
  const B = WORLD_BEASTS[LYNX_ID], v = beastProfileVitals(B, save, stats), hp = Math.max(1, Math.round(v.hp * LYNX_JOIN.hpShare));
  Object.assign(c, { kinJoinOf: preyId, lynxJoin: true, boss: false, noRewards: true, beastTuningVersion: BEAST_THREAT.version, hp, maxHp: hp, damage: v.damage, staggerResistance: B.staggerResistance, speedMultiplier: B.speed, attackGap: B.attackGap, attackCooldownScale: 1, telegraphScale: 1, evasive: true, packName: B.name });
  delete c.worldBeast; return c;
}

// ---------------------------------------------------------------- each frame (game.ts, beside gnashJoinTick)
// `kit` (made once by the game): make(kind, x, y) a creature; stats() her character stats; prep(c) the region's scaling and its AI;
// open(x, y) footprint-open ground; shake(power, s). Returns the joiner that came this frame, or null.
export function lynxJoinTick(game, dt, kit) {
  if (!(dt > 0) || game.area !== "overworld" || game.map?.settlement || game.map?.pentArena || game.map?.farDomain || !game.save) { game._lynxFight = null; return null; }
  const p = game.player, pick = lynxJoinPrey(game.enemies, p); if (!pick) { game._lynxFight = null; return null; }
  const prey = pick.prey, kind = pick.kind;
  if (game._lynxFight?.prey !== prey.id) game._lynxFight = { prey: prey.id, t: 0, done: false };
  const f = game._lynxFight; f.t += dt; if (f.t < LYNX_JOIN.after || f.done) return null;
  f.done = true;
  if (!WORLD_BEASTS[LYNX_ID] || !beastUnlocked(game.save, LYNX_ID) || lynxJoinedFight(game.save, prey.id) || !lynxJoinRoll(game.save.seed, prey.id, kind) || !lynxJoinRoom(game.enemies, kind) || game.enemies.length >= 32) return null;
  const at = lynxJoinSpot(game.save.seed, prey.id, p, prey, kit.open); if (!at) return null;
  const c = kit.make(LYNX_KIND, at.x, at.y); if (!c) return null;
  Object.assign(c, { id: `${prey.id}:lumenLynx`, aggro: true, kinArriving: LYNX.arrive });
  tuneLynxJoin(c, game.save, kit.stats(), prey.id); kit.prep(c); game.enemies.push(c); noteLynxJoin(game.save, prey.id);
  kit.shake?.(LYNX_JOIN.shake.power, LYNX_JOIN.shake.seconds); game.message = LYNX_JOIN.text[kind];
  return c;
}
// Each frame: a joiner whose fight is over (its prey dead or gone) lingers `linger` s, then streaks off, fading over `fade` s, and is gone
// (it pays nothing; its pools swept). Bounded: the area's own list.
export function lynxJoinersTick(game, dt) {
  if (!(dt > 0)) return; const list = game.enemies || [];
  for (let i = list.length - 1; i >= 0; i--) { const e = list[i];
    if (!e || e.kind !== LYNX_KIND || !e.kinJoinOf || e.dead) continue;
    let prey = null; for (const q of list) if (q.id === e.kinJoinOf) { prey = q; break; }
    if (prey && !prey.dead && !prey.retreating && !prey.fleeTo) { e.lynxLeft = 0; continue; }
    e.lynxLeft = (Number(e.lynxLeft) || 0) + dt; if (e.lynxLeft < LYNX_JOIN.linger) continue;
    if (e.fleeFade == null) { e.fleeFade = 1; e.untargetable = true; game.message = LYNX_JOIN.text.leave; lynxDeathSweep(e); }
    e.fleeFade = Math.max(0, e.fleeFade - dt / LYNX_JOIN.fade); if (e.fleeFade <= 0) list.splice(i, 1);
  }
}
// The area loads again (loadArea, a reload): a joiner saved alive comes back as it was (its wounds; its move does not resume).
export function lynxRestore(game, saved, ready) {
  let n = 0;
  for (const q of saved || []) {
    if (!q || q.kind !== LYNX_KIND || !q.kinJoinOf || q.dead || n >= 1 || (game.enemies || []).some((e) => e.id === q.id)) continue;
    const r = { ...q, ai: { ...q.ai } }; delete r.fleeFade; r.untargetable = false; r.lynxLeft = 0; ready(r); game.enemies.push(r); n++;
  }
  return n;
}
