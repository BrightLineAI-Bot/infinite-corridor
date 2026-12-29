// The new beasts' kin join (Tim, 2026-12-29: "these three monsters can all actually join in a fight together... if you're fighting one of
// them there's a good chance that the other ones will show up"; and the two cats "follow the Questing Beast's trail as its outriders, and
// hunt alongside the Stalker"). While the Wayfarer fights one of the new beasts (world-beasts.ts NEW_BEAST_KIN), one or two of the others
// may come in; while she fights the Questing Beast or the Stalker, one of the cats (NEW_BEAST_OUTRIDERS) may. Each fight rolls once (hashed
// from the seed and the prey's id: no Math.random); each joiner comes in at its own bounded delay, from off screen, with a message, a shake
// and an arrival roar (`kinArriving`: it starts nothing for that long). At most `max` joiners a fight.
//
// A joiner is tuned as its roaming world beast is (its WORLD_BEASTS row, beastProfileVitals), with no hunt of its own: no tries, retreat
// or bounty (the hunt's bounty is paid once, by the beast's own hunt); its kill is recorded as that beast's (echoes.ts ROOM_BEAST_KILL),
// so its Echo is certain. It carries `kinJoin` (the prey's id), is kept by the area's snapshot while it lives (kinRestore), and the
// joiners already come are kept in save.kinJoins ("<prey id>:<beast id>", the newest `keep`; additive at schema 14), so a reload neither
// rolls the fight again nor brings one twice. Ids not in WORLD_BEASTS (a beast on another branch) are skipped. Overworld only, never in a
// town, an arena or a far domain. Nothing allocated per frame: the fight record is reused.
import { hashSeed } from "./random.ts";
import { WORLD_BEASTS, NEW_BEAST_KIN, NEW_BEAST_OUTRIDERS, beastProfileVitals, beastUnlocked } from "./world-beasts.ts";
import { BEAST_THREAT } from "./stages.ts";

export const KIN_JOIN = Object.freeze({
  version: 1,
  range: 14, // the Wayfarer within this of the prey, and the prey roused: a fight
  // a fight with one of the new beasts: `chance` that one of its kin comes, and then `second` that another comes too; `after` s of fight
  // before each comes (the first, the second)
  kin: Object.freeze({ chance: .42, second: .5, max: 2, after: Object.freeze([8, 18]) }),
  // a Questing Beast or Stalker fight: `chance` that one cat comes, after `after` s
  outrider: Object.freeze({ chance: .2, max: 1, after: Object.freeze([10]) }),
  arrive: 11, // how far from the Wayfarer a joiner comes in (off screen)
  roar: 1.3, // s it roars as it comes in (starts nothing)
  shake: Object.freeze({ power: .1, seconds: .5 }),
  keep: 48, // joiners remembered
  text: Object.freeze({
    kin: (name) => `A cry answers from beyond the trees. ${name} has heard the fight, and is coming!`,
    outrider: (name) => `Something white streaks in along the ground. ${name} runs with this hunt!`,
  }),
});

// save.kinJoins: "<prey id>:<beast id>" for each joiner already come (strings, the newest last, at most `keep`). Unknown fields elsewhere kept.
export function ensureKinJoins(save) {
  if (!save || typeof save !== "object") return [];
  if (save.kinJoins === undefined) return []; // written only once a joiner has come
  const list = Array.isArray(save.kinJoins) ? save.kinJoins.filter((q) => typeof q === "string" && q) : [];
  save.kinJoins = [...new Set(list)].slice(-KIN_JOIN.keep); return save.kinJoins;
}
const came = (save, key) => Array.isArray(save?.kinJoins) && save.kinJoins.includes(key);
function note(save, key) { const list = Array.isArray(save.kinJoins) ? save.kinJoins : (save.kinJoins = []); if (!list.includes(key)) list.push(key); if (list.length > KIN_JOIN.keep) list.splice(0, list.length - KIN_JOIN.keep); }
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const kinIdOf = (e) => NEW_BEAST_KIN.includes(e?.worldBeast) ? e.worldBeast : NEW_BEAST_KIN.includes(e?.kind) && WORLD_BEASTS[e.kind]?.kind === e.kind ? e.kind : null;

// The fight under way: the nearest roused prey within `range`: one of the new beasts (not itself a joiner), the Questing Beast, or the
// Stalker (its own body, not a copy or a decoy). `kind`: "kin" or "outrider".
export function kinPrey(enemies, player) {
  let best = null, bd = KIN_JOIN.range;
  for (const q of enemies || []) {
    if (!q || q.dead || !q.aggro || q.kinJoin || q.retreating || q.fleeTo || q.passingBeast || q.illusion || !q.id) continue;
    if (!kinIdOf(q) && !q.questingBeast && !(q.stalker && !q.stalkerKin && !q.stalkerDecoy)) continue;
    const dx = (Number(q.x) || 0) - player.x, dy = (Number(q.y) || 0) - player.y, d = Math.sqrt(dx * dx + dy * dy); if (d <= bd) { bd = d; best = q; } // each frame: no Math.hypot
  }
  return best;
}
export const kinFightKind = (prey) => kinIdOf(prey) ? "kin" : "outrider";
// The joiners a fight brings, in order (pure: the seed, the prey and what is open). `alive(id)`: one of that beast is already here.
export function kinPlan(save, prey, alive = () => false) {
  const kind = kinFightKind(prey), T = KIN_JOIN[kind], own = kinIdOf(prey), pool = kind === "kin" ? NEW_BEAST_KIN : NEW_BEAST_OUTRIDERS, seed = save?.seed;
  const ids = pool.filter((id) => id !== own && WORLD_BEASTS[id] && beastUnlocked(save, id) && !alive(id))
    .sort((a, b) => frac(`${seed}:kin-order:v${KIN_JOIN.version}:${prey.id}:${a}`) - frac(`${seed}:kin-order:v${KIN_JOIN.version}:${prey.id}:${b}`));
  let n = frac(`${seed}:kin-join:v${KIN_JOIN.version}:${prey.id}`) < T.chance ? 1 : 0;
  if (n && kind === "kin" && frac(`${seed}:kin-join2:v${KIN_JOIN.version}:${prey.id}`) < KIN_JOIN.kin.second) n = 2;
  return ids.slice(0, Math.min(n, T.max, T.after.length));
}
// Where a joiner comes in: open ground `arrive` from the Wayfarer, beyond her from the prey if it can (16 tries at most, in a hashed order).
export function kinSpot(seed, key, player, prey, open) {
  const turn = (hashSeed(`${seed}:kin-arrive:${key}`) % 628) / 100, away = Math.atan2(player.y - prey.y, player.x - prey.x);
  for (const r of [KIN_JOIN.arrive, KIN_JOIN.arrive * .7, KIN_JOIN.arrive * .45]) for (let i = 0; i < 16; i++) {
    const a = (i % 2 ? turn : away) + Math.floor((i + 1) / 2) * Math.PI / 8 * (i % 4 < 2 ? 1 : -1), x = player.x + Math.cos(a) * r, y = player.y + Math.sin(a) * r;
    if (open(x, y)) return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
  }
  return null;
}
// A joiner tuned as its roaming beast, with no hunt.
export function tuneKinJoiner(c, save, stats, id, preyId) {
  const B = WORLD_BEASTS[id], v = beastProfileVitals(B, save, stats);
  Object.assign(c, { kinJoin: preyId, boss: false, beastTuningVersion: BEAST_THREAT.version, hp: v.hp, maxHp: v.hp, damage: v.damage, staggerResistance: B.staggerResistance, speedMultiplier: B.speed, attackGap: B.attackGap, attackCooldownScale: 1, telegraphScale: 1, evasive: true, packName: B.name });
  delete c.worldBeast; return c;
}

// ---------------------------------------------------------------- each frame (game.ts, beside spinoInterloperTick)
// `kit` (made once by the game): make(kind, x, y) a creature; stats() her character stats; prep(c) the region's scaling and its AI;
// open(x, y) footprint-open ground; shake(power, s). Returns the joiner that came this frame, or null.
export function kinJoinTick(game, dt, kit) {
  const F = (game._kinFight ||= { prey: null, t: 0, plan: [], next: 0 });
  if (!(dt > 0) || game.area !== "overworld" || game.map?.settlement || game.map?.pentArena || game.map?.farDomain || !game.save) { F.prey = null; return null; }
  const p = game.player, prey = kinPrey(game.enemies, p); if (!prey) { F.prey = null; return null; }
  if (F.prey !== prey.id) { F.prey = prey.id; F.t = 0; F.next = 0; F.plan.length = 0; const plan = kinPlan(game.save, prey, (id) => game.enemies.some((e) => !e.dead && (e.kind === WORLD_BEASTS[id].kind))); for (const id of plan) F.plan.push(id); }
  F.t += dt; if (F.next >= F.plan.length) return null;
  const kind = kinFightKind(prey), at = KIN_JOIN[kind].after[F.next]; if (F.t < at) return null;
  const id = F.plan[F.next++], key = `${prey.id}:${id}`;
  if (came(game.save, key) || game.enemies.length >= 32 || game.enemies.some((e) => !e.dead && e.kind === WORLD_BEASTS[id].kind)) return null;
  const spot = kinSpot(game.save.seed, key, p, prey, kit.open); if (!spot) return null;
  const B = WORLD_BEASTS[id], c = kit.make(B.kind, spot.x, spot.y); if (!c) return null;
  Object.assign(c, { id: `${prey.id}:kin-${id}`, aggro: true, kinArriving: KIN_JOIN.roar });
  tuneKinJoiner(c, game.save, kit.stats(), id, prey.id); kit.prep(c); game.enemies.push(c); note(game.save, key);
  kit.shake?.(KIN_JOIN.shake.power, KIN_JOIN.shake.seconds); game.message = KIN_JOIN.text[kind](B.name);
  return c;
}
// A joiner that lives is kept by the area's snapshot (game.ts loadArea): it comes back as it was. `prep(c)`: its AI and a runtime reset.
export function kinRestore(game, saved, prep) {
  for (const q of saved || []) if (q?.kinJoin && !q.dead && WORLD_BEASTS[q.kind] && !game.enemies.some((e) => e.id === q.id) && game.enemies.length < 32) { const c = { ...q, ai: { ...q.ai } }; prep(c); game.enemies.push(c); }
}
