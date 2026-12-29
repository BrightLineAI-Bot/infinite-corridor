// The new beasts' kin join (Tim, 2026-12-29: "these three monsters can all actually join in a fight together... if you're fighting one
// of them, there's a good chance that the other ones will show up and attack"): Lumenlynx, Gnashmane and the Joka.
// world-beasts.ts holds the numbers (KIN_JOIN) and the kin (NEW_BEAST_KIN); this module is the runtime, generic over the three: any of
// them on its own hunt (e.worldBeast in the list) is a host, and the others are its kin. game.ts calls beastKinTick once a frame (one
// line); this module never imports game.ts.
//
// The plan is rolled once, when the host is first roused (hashed from the seed, the host's id and its hunt's cycle: no Math.random), and
// kept on the host (e.kinPlan, saved with it in the area's snapshot, so a reload resumes the same arrivals at the same moments of the
// fight). Each kin comes in two beats: `warn` s before it arrives a roar and its arrival spot marked on the ground (drawKinArrivals),
// then it is made there (a world beast tuned to her as its own hunt would be, at KIN_JOIN.hp of its health, its blows at
// KIN_JOIN.damage), roused, and marked e.kinJoinOf (the host's id). A kin pays nothing (noRewards): each beast pays once, on its own
// hunt. When the host falls, escapes or is gone, each kin turns away (it is removed, a line said).
// Bounded: at most KIN_JOIN.max kin a fight, none into an area holding KIN_JOIN.maxActors creatures; nothing allocated per frame
// while nothing arrives (the plan's records are made once, at the roll).
import { hashSeed } from "./random.ts";
import { WORLD_BEASTS, NEW_BEAST_KIN, KIN_JOIN, tuneWorldBeast, beastUnlocked } from "./world-beasts.ts";

const frac = (key) => (hashSeed(key) % 100000) / 100000;
export const isKinHost = (e) => !!e && !e.dead && !e.kinJoinOf && NEW_BEAST_KIN.includes(e.worldBeast) && !!WORLD_BEASTS[e.worldBeast];
// Which kin may come to host `id` now (in the list's order): known world beasts, open to her Aperture, not abroad on a hunt of their own,
// not already in the area.
export function kinCandidates(save, id, enemies = []) {
  const out = []; for (const k of NEW_BEAST_KIN) { if (k === id || !WORLD_BEASTS[k]) continue; if (!beastUnlocked(save, k)) continue; if (save?.worldBeasts?.[k]?.active) continue;
    if ((enemies || []).some((q) => !q.dead && (q.worldBeast === k || q.kinBeast === k))) continue; out.push(k); }
  return out;
}
// The roll (pure): which of `candidates` come to host `hostKey` on hunt cycle `cycle`, and when (s into the fight). [] when none come.
export function kinRoll(seed, hostKey, cycle, candidates) {
  const J = KIN_JOIN, base = `${seed}:kin-join:v${J.version}:${hostKey}:${cycle}`; if (!candidates.length || frac(`${base}:come`) >= J.chance) return [];
  const many = candidates.length > 1 && frac(`${base}:both`) < J.both ? Math.min(J.max, candidates.length) : 1, out = [];
  const first = Math.floor(frac(`${base}:first`) * candidates.length);
  for (let i = 0; i < many; i++) { const id = candidates[(first + i) % candidates.length]; out.push({ id, at: J.delay[0] + frac(`${base}:at:${i}`) * (J.delay[1] - J.delay[0]) + i * J.gap, warned: false, came: false, x: null, y: null }); }
  return out;
}
// Where a kin arrives: `ring` tiles from her, the first open tile round a hashed angle (else beside the host).
const WET = /ocean|water|lava|abyss|canyon|chasm/i;
function arrivalSpot(game, host, key, out) {
  const p = game.player, map = game.map, W = Number(map?.width) || 32, H = Number(map?.height) || W, a0 = frac(`${key}:spot`) * Math.PI * 2, R = KIN_JOIN.ring;
  for (let i = 0; i < 16; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .4, x = Math.round(p.x + Math.cos(a) * R), y = Math.round(p.y + Math.sin(a) * R);
    if (x < 3 || y < 3 || x > W - 4 || y > H - 4) continue; const t = map?.tiles?.[y * W + x]; if (!t || t.blocked || t.water || t.pit || t.hazard || t.structure || WET.test(String(t.kind || ""))) continue; out.x = x; out.y = y; return out; }
  out.x = Math.round(host.x); out.y = Math.round(host.y); return out;
}
function makeKin(game, host, plan, stats, ai) {
  const B = WORLD_BEASTS[plan.id]; if (!B || typeof game.createEnemyFromSpawn !== "function") return null;
  const c = game.createEnemyFromSpawn({ id: `${host.id}:kin:${plan.id}`, kind: B.kind, x: plan.x, y: plan.y, boss: true, traits: [] }, game.area);
  tuneWorldBeast(c, game.save, plan.id, typeof stats === "function" ? stats(game.save) : stats || {}); game.scaleToRegion?.(c); delete c.worldBeast;
  c.maxHp = c.hp = Math.max(1, Math.round(c.maxHp * KIN_JOIN.hp)); c.damage = Math.max(1, Math.round(c.damage * KIN_JOIN.damage)); if (c.baseDamage != null) c.baseDamage = c.damage;
  Object.assign(c, { kinJoinOf: host.id, kinBeast: plan.id, noRewards: true, aggro: true }); if (host.threatRing != null) c.threatRing = host.threatRing; if (typeof ai === "function") ai(c);
  game.enemies.push(c); return c;
}
const SPOT = { x: 0, y: 0 };
const nameOf = (id) => WORLD_BEASTS[id]?.name || "Its kin";
// Each frame: roll a roused host's plan once; bring each kin in its turn; send them away when their host is gone.
// `stats(save)`: game.ts characterStats; `ai(e)`: game.ts ensureAI (handed in: this module never imports game.ts).
export function beastKinTick(game, dt, now, stats, ai = null) {
  if (!(dt > 0) || !game?.save || !Array.isArray(game.enemies)) return;
  const L = game.enemies; let anyKin = false;
  for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.kinJoinOf) { if (!e.dead) anyKin = true; continue; } if (!isKinHost(e) || !e.aggro || e.retreating || e.fleeTo) continue;
    if (!e.kinPlan) { const q = game.save.worldBeasts?.[e.worldBeast]; e.kinPlan = { v: KIN_JOIN.version, t: 0, due: kinRoll(game.save.seed, e.id, Math.max(0, Math.floor(Number(q?.cycle) || 0)), kinCandidates(game.save, e.worldBeast, L)) }; }
    const P = e.kinPlan; if (!Array.isArray(P.due) || !P.due.length) continue; if (game.player?.hp > 0) P.t = (Number(P.t) || 0) + dt;
    for (const d of P.due) { if (d.came) continue;
      if (!d.warned && P.t >= d.at - KIN_JOIN.warn) { d.warned = true; arrivalSpot(game, e, `${game.save.seed}:${e.id}:${d.id}`, SPOT); d.x = SPOT.x; d.y = SPOT.y; game.message = KIN_JOIN.text.roar(nameOf(d.id)); }
      if (d.warned && P.t >= d.at) { d.came = true; if (L.length >= KIN_JOIN.maxActors || L.some((q) => !q.dead && q.kinBeast === d.id)) continue;
        const c = makeKin(game, e, d, stats, ai); if (c) { anyKin = true; game.message = KIN_JOIN.text.arrive(nameOf(d.id)); } } } }
  if (!anyKin) return;
  for (const c of L) { if (!c.kinJoinOf || c.dead) continue; let h = null; for (const q of L) if (q.id === c.kinJoinOf) { h = q; break; }
    if (h && !h.dead && h.hp > 0 && !h.retreating && !h.fleeTo) continue;
    c.hp = 0; c.dead = true; c.noRewards = true; c.rewarded = true; c.kinGone = true; game.message = KIN_JOIN.text.leave(nameOf(c.kinBeast)); }
}
// The kin on their way (warned, not yet come): for the art. Calls `fn(x, y, k)` for each, k 0 .. 1 how near it is.
export function forKinArrivals(game, fn) {
  for (const e of game?.enemies || []) { const P = e.kinPlan; if (!P || !Array.isArray(P.due) || e.dead) continue;
    for (const d of P.due) if (d.warned && !d.came && Number.isFinite(d.x)) fn(d.x, d.y, Math.max(0, Math.min(1, 1 - (d.at - P.t) / KIN_JOIN.warn))); }
}
// Drawing only (the ground pass, so both views): a ring closing on each arrival spot, a dust plume rising in it.
let CTX = null, S_ = 32, NOW = 0, QUIET = false;
function drawOne(x, y, k) { const ctx = CTX, s = S_, cx = (x + .5) * s, cy = (y + .5) * s, R = s * (2.2 - 1.2 * k), pulse = QUIET ? 1 : .7 + .3 * Math.sin(NOW / 90);
  ctx.globalAlpha = .35 + .5 * k * pulse; ctx.strokeStyle = "#ffcf6a"; ctx.lineWidth = Math.max(2, s * .08);
  ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "rgba(120,96,70,.45)"; ctx.beginPath(); ctx.ellipse(cx, cy, s * (.2 + .8 * k), s * (.12 + .5 * k), 0, 0, Math.PI * 2); ctx.fill(); }
export function drawKinArrivals(ctx, game, s, now, quiet = false) {
  CTX = ctx; S_ = s; NOW = now; QUIET = quiet; ctx.save(); forKinArrivals(game, drawOne); ctx.restore(); CTX = null;
}
