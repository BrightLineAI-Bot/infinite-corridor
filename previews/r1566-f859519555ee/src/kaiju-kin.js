// The Joka's side of the kin join (Tim, 2026-12-29: "these three monsters can all actually join in a fight together... if you're
// fighting one of them, there's a good chance that the other ones will show up and attack"; the Joka joins its two kin only, never the
// Stalker's or the Questing Beast's fights). kaiju.ts holds the numbers (KAIJU_JOIN); world-beasts.ts the kin (NEW_BEAST_KIN). Each
// beast builds its own join (gnashmane-hooks.ts brings Gnashmane in, this module the Joka); the shared marker on a joiner is
// `kinJoinOf` (its kin's id). game.ts calls kaijuKinTick once a frame (one line); this module never imports game.ts.
//
// The plan is rolled once, when a kin host is first roused (hashed from the seed, the host's id and its hunt's cycle: no Math.random),
// and kept on the host (e.jokaPlan, saved with it in the area's snapshot, so a reload resumes the same arrival at the same moment of the
// fight). The Joka comes in two beats: `warn` s before it arrives a roar, the ground shaking and its arrival spot marked on the ground
// (drawKinArrivals), then it is made there (a world beast tuned to her as its own hunt would be, at KAIJU_JOIN.hp of its health), roused,
// and marked e.kinJoinOf (the host's id), e.kaijuJoin. It carries noRewards; felled, game.ts kinJoinerReward pays it (its Echo once, its Forge-Iron, half the bounty), once a body. When its kin falls, escapes or is gone it lingers,
// then turns away, fading. Bounded: one Joka, never past KAIJU_JOIN.maxKin joiners or KAIJU_JOIN.maxActors creatures; nothing allocated
// per frame while nothing arrives.
import { hashSeed } from "./random.js?v=r1566-f859519555ee";
import { WORLD_BEASTS, NEW_BEAST_KIN, tuneWorldBeast, beastUnlocked } from "./world-beasts.js?v=r1566-f859519555ee";
import { KAIJU_JOIN, KAIJU_ID, KAIJU_KIND } from "./kaiju.js?v=r1566-f859519555ee";
import { clearKaijuPools } from "./kaiju-moves.js?v=r1566-f859519555ee";

const frac = (key) => (hashSeed(key) % 100000) / 100000;
// A host the Joka answers: one of its kin (not itself) on its own hunt (not a joiner), alive and roused.
export const isKaijuKinHost = (e) => !!e && !e.dead && !e.kinJoinOf && !e.riteBeast /* Tim, 2026-12-29: a rite's beast is a solo fight */ && e.worldBeast !== KAIJU_ID && NEW_BEAST_KIN.includes(e.worldBeast) && !!WORLD_BEASTS[e.worldBeast];
// Whether the Joka may come now: known, open to her Aperture, not abroad on a hunt of its own, not already in the area.
export function kaijuMayJoin(save, enemies = []) {
  if (!WORLD_BEASTS[KAIJU_ID] || !beastUnlocked(save, KAIJU_ID) || save?.worldBeasts?.[KAIJU_ID]?.active) return false;
  for (const q of enemies || []) if (!q.dead && (q.kind === KAIJU_KIND || q.riteBeast /* a rite's beast stands: a solo fight (Tim, 2026-12-29) */)) return false; return true;
}
// The roll (pure): whether the Joka comes to host `hostKey` on hunt cycle `cycle`, and when (s into the fight): { at } or null.
export function kaijuJoinRoll(seed, hostKey, cycle) {
  const J = KAIJU_JOIN, base = `${seed}:kaiju-join:v${J.version}:${hostKey}:${cycle}`; if (frac(`${base}:come`) >= J.chance) return null;
  return { at: J.delay[0] + frac(`${base}:at`) * (J.delay[1] - J.delay[0]) };
}
// Where it arrives: `ring` tiles from her, the first open tile round a hashed angle (else beside its kin).
const WET = /ocean|water|lava|abyss|canyon|chasm/i;
function arrivalSpot(game, host, key, out) {
  const p = game.player, map = game.map, W = Number(map?.width) || 32, H = Number(map?.height) || W, a0 = frac(`${key}:spot`) * Math.PI * 2, R = KAIJU_JOIN.ring;
  for (let i = 0; i < 16; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .4, x = Math.round(p.x + Math.cos(a) * R), y = Math.round(p.y + Math.sin(a) * R);
    if (x < 3 || y < 3 || x > W - 4 || y > H - 4) continue; const t = map?.tiles?.[y * W + x]; if (!t || t.blocked || t.water || t.pit || t.hazard || t.structure || WET.test(String(t.kind || ""))) continue; out.x = x; out.y = y; return out; }
  out.x = Math.round(host.x); out.y = Math.round(host.y); return out;
}
function makeJoka(game, host, plan, stats, ai) {
  if (typeof game.createEnemyFromSpawn !== "function") return null;
  const c = game.createEnemyFromSpawn({ id: `${host.id}:kin:${KAIJU_ID}`, kind: KAIJU_KIND, x: plan.x, y: plan.y, boss: true, traits: [] }, game.area);
  tuneWorldBeast(c, game.save, KAIJU_ID, typeof stats === "function" ? stats(game.save) : stats || {}); game.scaleToRegion?.(c); delete c.worldBeast;
  c.maxHp = c.hp = Math.max(1, Math.round(c.maxHp * KAIJU_JOIN.hp));
  Object.assign(c, { kinJoinOf: host.id, kaijuJoin: true, noRewards: true, aggro: true }); if (host.threatRing != null) c.threatRing = host.threatRing; if (typeof ai === "function") ai(c);
  game.enemies.push(c); return c;
}
const SPOT = { x: 0, y: 0 };
const joiners = (L) => { let n = 0; for (const q of L) if (q.kinJoinOf && !q.dead) n++; return n; };
// Each frame: roll a roused kin host's plan once; bring the Joka in its turn; send it away when its kin is gone.
// `stats(save)`: game.ts characterStats; `ai(e)`: game.ts ensureAI (handed in: this module never imports game.ts).
export function kaijuKinTick(game, dt, now, stats, ai = null) {
  if (!(dt > 0) || !game?.save || !Array.isArray(game.enemies)) return;
  const L = game.enemies; let joined = false;
  for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.kaijuJoin) { if (!e.dead) joined = true; continue; } if (!isKaijuKinHost(e) || !e.aggro || e.retreating || e.fleeTo) continue;
    if (!e.jokaPlan) { const q = game.save.worldBeasts?.[e.worldBeast], r = kaijuMayJoin(game.save, L) ? kaijuJoinRoll(game.save.seed, e.id, Math.max(0, Math.floor(Number(q?.cycle) || 0))) : null;
      e.jokaPlan = { v: KAIJU_JOIN.version, t: 0, at: r ? r.at : -1, warned: false, came: !r, x: null, y: null }; }
    const P = e.jokaPlan; if (P.came) continue; if (game.player?.hp > 0) P.t = (Number(P.t) || 0) + dt;
    if (!P.warned && P.t >= P.at - KAIJU_JOIN.warn) { P.warned = true; arrivalSpot(game, e, `${game.save.seed}:${e.id}:joka`, SPOT); P.x = SPOT.x; P.y = SPOT.y; game.message = KAIJU_JOIN.text.roar;
      game.spinoShake = { at: now, until: now + 500, power: .12 }; } // the roar's shake (none with Screen shake off or reduced motion: the renderer)
    if (P.warned && P.t >= P.at) { P.came = true; if (L.length >= KAIJU_JOIN.maxActors || joiners(L) >= KAIJU_JOIN.maxKin || !kaijuMayJoin(game.save, L)) continue;
      if (makeJoka(game, e, P, stats, ai)) { joined = true; game.message = KAIJU_JOIN.text.arrive; } } }
  if (!joined) return;
  for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; if (!c.kaijuJoin || c.dead) continue; let h = null; for (const q of L) if (q.id === c.kinJoinOf) { h = q; break; }
    if (h && !h.dead && h.hp > 0 && !h.retreating && !h.fleeTo) { c.kinLeft = 0; continue; }
    c.kinLeft = (Number(c.kinLeft) || 0) + dt; if (c.kinLeft < KAIJU_JOIN.linger) continue;
    if (c.fleeFade == null) { c.fleeFade = 1; c.untargetable = true; game.message = KAIJU_JOIN.text.leave; }
    c.fleeFade = Math.max(0, c.fleeFade - dt / KAIJU_JOIN.fade); if (c.fleeFade <= 0) { clearKaijuPools(c); L.splice(i, 1); } }
}
// The area loads again (loadArea, a reload): a Joka joiner saved alive comes back as it was (its wounds and joiner marks; its move does
// not resume: `ready(r)` is the game's own restore, its brain and runtime), so the host whose plan already `came` keeps the Joka it brought
// (release review of 1527: it was dropped, and never came again). Bounded: at most KAIJU_JOIN.maxKin, one Joka a fight.
export function kaijuRestore(game, saved, ready) {
  let n = 0;
  for (const q of saved || []) {
    if (!q || q.kind !== KAIJU_KIND || !q.kaijuJoin || !q.kinJoinOf || q.dead || n >= KAIJU_JOIN.maxKin || (game.enemies || []).some((e) => e.id === q.id || e.kaijuJoin && !e.dead)) continue;
    const r = { ...q, ai: { ...q.ai } }; delete r.fleeFade; r.untargetable = false; r.kinLeft = 0; ready(r); game.enemies.push(r); n++;
  }
  return n;
}
// The Joka on its way (warned, not yet come): for the art. Calls `fn(x, y, k)` for each, k 0 .. 1 how near it is.
export function forKinArrivals(game, fn) {
  for (const e of game?.enemies || []) { const P = e.jokaPlan; if (!P || e.dead || P.came || !P.warned || !Number.isFinite(P.x)) continue;
    fn(P.x, P.y, Math.max(0, Math.min(1, 1 - (P.at - P.t) / KAIJU_JOIN.warn))); }
}
// Drawing only (the ground pass, so both views): a ring closing on the arrival spot, dust rising in it.
let CTX = null, S_ = 32, NOW = 0, QUIET = false;
function drawOne(x, y, k) { const ctx = CTX, s = S_, cx = (x + .5) * s, cy = (y + .5) * s, R = s * (2.2 - 1.2 * k), pulse = QUIET ? 1 : .7 + .3 * Math.sin(NOW / 90);
  ctx.globalAlpha = .35 + .5 * k * pulse; ctx.strokeStyle = "#ffcf6a"; ctx.lineWidth = Math.max(2, s * .08);
  ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "rgba(120,96,70,.45)"; ctx.beginPath(); ctx.ellipse(cx, cy, s * (.2 + .8 * k), s * (.12 + .5 * k), 0, 0, Math.PI * 2); ctx.fill(); }
export function drawKinArrivals(ctx, game, s, now, quiet = false) {
  let any = false; for (const e of game?.enemies || []) if (e.jokaPlan && !e.dead) { any = true; break; } if (!any) return; // no arrival: no draw call at all (the Refuge's pinned draw digest, tests/close-view-overworld-793)
  CTX = ctx; S_ = s; NOW = now; QUIET = quiet; ctx.save(); forKinArrivals(game, drawOne); ctx.restore(); CTX = null;
}
