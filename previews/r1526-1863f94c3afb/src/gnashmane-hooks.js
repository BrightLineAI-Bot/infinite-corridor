// Gnashmane's hooks into the game (Tim, 2026-12-29): game.ts calls only these, each one line. Everything else lives in gnashmane.ts
// (its moves, pools, the bleed, the join's numbers and rolls, its Echo). This module never imports game.ts: the game hands itself in, and
// what only the game can do (make a creature, tune it, test the ground) it hands in as `make`.
import { NEW_BEAST_KIN, WORLD_BEASTS, beastProfileVitals } from "./world-beasts.js?v=r1526-1863f94c3afb";
import { BEAST_THREAT } from "./stages.js?v=r1526-1863f94c3afb";
import { GNASH_ROT, festerBite, festerTick, gnashHealthCeiling, GNASH, GNASH_KIND, GNASH_JOIN, gnashJoinPrey, gnashJoinRoll, gnashJoinRoom, gnashJoinSpot, gnashJoinedFight, noteGnashJoin, clearGnashPools } from "./gnashmane.js?v=r1526-1863f94c3afb";

// A joiner's vitals: the roaming beast's (its WORLD_BEASTS row against the Wayfarer), at GNASH_JOIN.hpShare of its health; no hunt, no
// bounty, no Echo. `prey`: the id of the fight it came to (the shared kin marker).
export function tuneGnashJoin(c, save, stats, prey) {
  const B = WORLD_BEASTS.gnashmane, v = beastProfileVitals(B, save, stats), hp = Math.max(1, Math.round(v.hp * GNASH_JOIN.hpShare));
  Object.assign(c, { kinJoinOf: prey, gnashJoin: true, boss: false, noRewards: true, beastTuningVersion: BEAST_THREAT.version, hp, maxHp: hp, damage: v.damage, staggerResistance: B.staggerResistance, speedMultiplier: B.speed, attackGap: B.attackGap, attackCooldownScale: 1, telegraphScale: 1, evasive: true, packName: B.name });
  delete c.worldBeast; return c;
}
// Every frame on the overworld: the join. While the Wayfarer fights a kin, the Stalker or the Questing Beast for GNASH_JOIN.after s, the
// Gnashmane may come in (its roll, once a fight; the room). `make(x, y, id)`: a tuned, scaled, ready Gnashmane at (x, y) or null.
// `open(x, y)`: whether its body fits there. Returns the joiner, or null.
export function gnashJoinTick(game, dt, now, make, open) {
  if (!(dt > 0) || game.area !== "overworld" || game.map?.settlement || game.map?.pentArena || game.map?.farDomain) { game._gnashFight = null; return null; }
  const p = game.player, pick = gnashJoinPrey(game.enemies, p, NEW_BEAST_KIN);
  if (!pick) { game._gnashFight = null; return null; }
  const prey = pick.prey, kind = pick.kind;
  if (game._gnashFight?.prey !== prey.id) game._gnashFight = { prey: prey.id, t: 0, done: false };
  const f = game._gnashFight; f.t += dt;
  if (f.t < GNASH_JOIN.after || f.done) return null;
  f.done = true;
  if (gnashJoinedFight(game.save, prey.id) || !gnashJoinRoll(game.save.seed, prey.id, kind) || !gnashJoinRoom(game.enemies, kind)) return null;
  const at = gnashJoinSpot(game.save.seed, prey.id, p, prey, open); if (!at) return null;
  const c = make(at.x, at.y, `${prey.id}:gnashmane`, prey.id); if (!c) return null;
  c.aggro = true; c.kinArriving = GNASH.arrive.time;
  game.enemies.push(c); noteGnashJoin(game.save, prey.id);
  game.spinoShake = { at: now, until: now + GNASH.arrive.shakeSeconds * 1000, power: GNASH.arrive.shake }; // the roar's shake (none under reduced motion: the renderer)
  game.message = kind === "kin" ? GNASH_JOIN.text.kin : kind === "questing" ? GNASH_JOIN.text.outrider : GNASH_JOIN.text.stalkerAlly;
  return c;
}
// Every frame: a joiner whose fight is over (its prey dead or gone from the area) lingers GNASH_JOIN.linger s, then slinks off, fading
// over GNASH_JOIN.fade s, and is gone (it pays nothing). Bounded: the area's own list.
export function gnashJoinersTick(game, dt) {
  if (!(dt > 0)) return;
  const list = game.enemies || [];
  for (let i = list.length - 1; i >= 0; i--) { const e = list[i];
    if (!e || e.kind !== GNASH_KIND || !e.kinJoinOf || e.dead) continue;
    const prey = list.find((q) => q.id === e.kinJoinOf);
    if (prey && !prey.dead && !prey.retreating && !prey.fleeTo) { e.gnashLeft = 0; continue; }
    e.gnashLeft = (Number(e.gnashLeft) || 0) + dt;
    if (e.gnashLeft < GNASH_JOIN.linger) continue;
    if (e.fleeFade == null) { e.fleeFade = 1; e.untargetable = true; game.message = GNASH_JOIN.text.leave; }
    e.fleeFade = Math.max(0, e.fleeFade - dt / GNASH_JOIN.fade);
    if (e.fleeFade <= 0) { clearGnashPools(e); list.splice(i, 1); }
  }
}
// The area loads again (loadArea, a reload): a joiner saved alive comes back as it was (its wounds; its move does not resume).
// `ready(r)`: the game's own restore (its brain, its runtime). Bounded: at most GNASH_JOIN.maxKin.
export function gnashRestore(game, saved, ready) {
  let n = 0;
  for (const q of saved || []) {
    if (!q || q.kind !== GNASH_KIND || !q.kinJoinOf || q.dead || n >= GNASH_JOIN.maxKin || (game.enemies || []).some((e) => e.id === q.id)) continue;
    const r = { ...q, ai: { ...q.ai } }; delete r.fleeFade; r.untargetable = false; r.gnashLeft = 0; ready(r); game.enemies.push(r); n++;
  }
  return n;
}

// The pack world's Gnashmane entries (game.ts packWorld spreads them in): the festering bite. One object per game; `now` and the
// sanctuary refreshed each frame. A parried blow's riders never take hold (Power Aegis), and never in a settlement's sanctuary.
export function gnashWorld(game, now, sanctuary) {
  const k = game._gnashWorld || (game._gnashWorld = { now: 0, sanctuary: null,
    fester() { const p = game.player; if (!(p?.hp > 0) || game.parryWard?.() || (k.sanctuary && Math.hypot(p.x - k.sanctuary.x, p.y - k.sanctuary.y) < k.sanctuary.radius)) return 0;
      const first = !(game.save?.gnashmane?.fester?.left > 0), n = festerBite(game.save); p.hp = Math.min(p.hp, gnashHealthCeiling(game.save)); if (first) game.message = GNASH_ROT.text.start; return n; } });
  k.now = now; k.sanctuary = sanctuary; return k;
}
// Every frame (beside the other statuses): the festering bite's spread. Returns the rot laid (it lowers her ceiling; it never kills).
export function gnashFesterTick(game, dt) {
  const n = festerTick(game.save, dt); if (n > 0 && game.player) game.player.hp = Math.min(game.player.hp, gnashHealthCeiling(game.save)); return n;
}
