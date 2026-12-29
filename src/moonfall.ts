// Moonfall (Tim, 2026-12-28): the Moon Phase's payoff. A leaf module: no Game, items or moonbeam imports. moonbeam.ts calls it
// (its hits, its full-charge release, its tick, its area clean and its saved runtime) and Game answers its hooks.
//
// MOONLIT (MOONFALL.stacks). Every Moon Phase hit (moonbeam.ts hit(): its cuts, waves, augers, daggers, swords, Echo copies and
// Movement Mastery's moon blades) lays `hit` moonlit stacks on its foe, at most once every `gap` s a foe; a Movement Mastery
// moon-affinity dodge pop (movement-mastery.ts) lays `pop`. Stacks stop at `cap`. A foe that gains none for `keep` s loses
// `decay` stacks a second. One fixed pool of `pool` marks: when it is full the weakest mark gives way.
//
// DRAWN TOGETHER (MOONFALL.pull). Each frame the anchor is her lock when it is moonlit, else the moonlit foe within `reach` of her
// that holds its ground (Game's moonfallHeavy: bosses, elites, anchored foes, the Foundry Bailiffs), else the most stacked one.
// Every other moonlit foe within `radius` of the anchor is drawn toward it at `base` + `perStack` x its stacks tiles a second,
// stopping `rest` tiles from it, through Game's moonbeamDrag (the gourd's grounded mover: never into a wall or lethal ground;
// the drag builds Encumbered as the stance's pull does). Ordinary foes move at any stack; heavy foes only at `cap` stacks;
// world beasts (Game's moonfallFixed) never. At most `maxPull` foes a frame.
//
// THE MOONFALL (MOONFALL.fall, nuke, splash, debris). A full charge with the Moonfall's charge full, the cooldown spent and a foe to
// fall on calls it down (moonbeam.ts callMoonfall: in the rapier as the hold reaches the full tier, ahead of the gauge's transform;
// in the great form as the full charge is let go, on top of its spin): her lock within `reach`, else the most stacked moonlit foe within `reach` (no moonlit foe: nothing, and no cooldown).
// The moon falls for `seconds` (`reduced` under reduced motion) and lands on its target, following it as it falls. On landing:
// the target takes `nuke.share` x (1 + `nuke.perStack` x its stacks) of the release's power; every other foe within
// `splash.radius` of the impact takes `splash.share`; Encumbered foes take `encumbered` more a stack (hit-cast-passives.ts).
// With it fall meteorites, one aimed at each other moonlit foe within `debris.range` of the target (the most stacked first, up to
// `debris.count`), each `debris.share` x (1 + `debris.perStack` x that foe's stacks), and `debris.flavour` loose bits that strike
// nothing. Launching consumes the stacks of every foe it aims at. A boss (Game's moonfallBoss) takes at most `boss.cap` of its
// maximum health from one Moonfall before its own vulnerabilities (moonbeamBlow applies those). The central blow is a direct
// hit with procs (glyphs, on-hit Echoes, the charge's release mark); the splash and the meteorites are plain blows.
//
// THE CHARGE, THE TRANSFORM, THE SPIRALS (MOONFALL.charge, transform, spirals) and ECLIPSE (lattice-fields.ts TOOL_FORMS.eclipse,
// moonbeam.ts eclipse; earned by felling the Sidelong five times, world-routes.ts MILESTONES): see each table entry below.
// The call needs the charge full; from the rapier it also takes the great form for `transform.uses` actions. Eclipse keeps the
// great form for good, so neither transform is ever needed while it is set.
// Time: elapsed simulation seconds (pause never advances it). State lives on the Moon Phase's runtime record (k.moonfall) and is
// saved with it (moonbeam.ts savedMoonbeamRuntime: exact resume of stacks, the cooldown, a falling moon and its meteorites).
// Bounds: fixed pools made once (marks, rocks, scars, the boss ledger), reused; no per-frame allocation.
export const MOONFALL = Object.freeze({
  name: 'Moonfall', version: 1,
  stacks: Object.freeze({ cap: 10, hit: 1, pop: 2, gap: .15, keep: 3, decay: 2, pool: 32 }),
  pull: Object.freeze({ radius: 6, rest: 1, base: .3, perStack: .09, maxPull: 8 }),
  reach: 8,
  fall: Object.freeze({ seconds: .75, reduced: .35 }),
  nuke: Object.freeze({ share: 8, perStack: .36 }),
  splash: Object.freeze({ radius: 2.75, share: 6 }),
  encumbered: .15,
  debris: Object.freeze({ count: 8, range: 6, share: 3, perStack: .15, flavour: 4, stagger: .05, fall: .7 }),
  boss: Object.freeze({ cap: .03 }),
  // THE CHARGE (Tim, 2026-12-28: "the same moon phase gauge... as moonfall fills... it'll build up over the blue bar"): every moonlit
  // stack a hit or pop tries to lay (a foe already at the cap still counts) adds `perStack` to the Moonfall charge, up to `full`,
  // drawn over the Moon Phase gauge (main.ts #weaponMeter, styles.css .weapon-meter). Full, a full charge calls the Moonfall; the
  // call empties it. `cooldown` s is the least time between two calls however fast the charge refills.
  charge: Object.freeze({ full: 100, perStack: 3.5 }),
  cooldown: 4,
  // Called from the rapier form (moonbeam.ts tickHold: the full tier reached with the charge full), the Moonfall also takes the
  // great form for `uses` empowered actions, as the gauge's transform does (the same uses: they run out and she is the rapier
  // again). From the great form it only falls. The gauge is not touched, so the two ways never stack a second transform.
  transform: Object.freeze({ uses: 10 }),
  // HOMING SPIRALS (Tim, 2026-12-28: "dodge bursts could release some of those spirals... an army of always seeking spirals"):
  // with Movement Mastery's Moon affinity and the Moon Phase in its rapier form, a dodge whose pops land (the Mastery's once-a-
  // dodge gate) releases `count` spirals: the full charge's auger (moonbeam.ts moonSpirals), seeking foes within its seek range
  // and circling her with none, `share` of the power a touch (its rehit clock). Every release renews every live spiral's `life`;
  // a spiral whose life runs out, or that meets a wall, bursts for `burstShare` within `burstRadius`. At most `cap` live: the
  // oldest bursts to make room. Their hits lay moonlit stacks. In the great form the pops throw moon blades instead, as before.
  // Spirals outlive the transform: in the great form the live ones strike `empowered` harder and none is renewed (moonbeam.ts spiralPower).
  spirals: Object.freeze({ count: 2, cap: 8, share: .35, life: 6, speed: 3.2, burstShare: .9, burstRadius: 1.1, empowered: .6, turn: 6.5 }), // `turn`: rad/s, tight enough to strike what it circles
  // MOON_DASH_POPS (Tim, 2026-12-28): each charged attack of the Moon Phase (light, medium, full) fires the dodge pops and pop
  // Echoes as a dodge would (game.ts moonbeamDashPop), at most once every `gapMs`, a gap shared with real dodges: a real dodge sets
  // it, and a real dodge inside it after a charge popped lays no pops. No movement, stamina, guard or i-frames. `rgb`: its flash.
  dashPops: Object.freeze({ gapMs: 900, rgb: '205,225,255' }),
  shake: .35,
  pools: Object.freeze({ rocks: 12, scars: 4, hurt: 16 }),
  // Presentation timings (seconds): a rock's glow after landing, the crater scorch's life.
  look: Object.freeze({ rockGlow: .35, scar: 1.4, height: 9, slant: 3.5 }),
});
const F = MOONFALL, EPS = 1e-9;
const finite = (v, d = 0) => Number.isFinite(v) ? v : d;
const clamp = (v, lo, hi, d = lo) => Math.max(lo, Math.min(hi, finite(v, d)));
const plain = (q) => q !== null && typeof q === 'object' && !Array.isArray(q);
const cx = (e) => e.x + .5, cy = (e) => e.y + .45;
const on = (g) => typeof g?.moonfallOn === 'function' && !!g.moonfallOn();
const eligible = (g, e) => !!e && e.id != null && !e.dead && e.hp > 0 && !e.untargetable && !e.hidden && !e.illusion && !e.astralAllyOf && (g.moonbeamEligible ? g.moonbeamEligible(e) : !e.person && !e.townsfolk);
const NEVER = Object.freeze(['worldBeast', 'worldBoss', 'questingBeast', 'seaKind']);
const HEAVY = Object.freeze(['boss', 'eliteId', 'elite', 'unique', 'kitRole', 'bruiser', 'stalker', 'farArrayBoss', 'pentBoss', 'domainBoss', 'fracWarden', 'marginWarden']);
const fixed = (g, e) => typeof g.moonfallFixed === 'function' ? !!g.moonfallFixed(e) : NEVER.some((k) => !!e[k]);
const heavy = (g, e) => typeof g.moonfallHeavy === 'function' ? !!g.moonfallHeavy(e) : HEAVY.some((k) => !!e[k]);
const bossOf = (g, e) => typeof g.moonfallBoss === 'function' ? !!g.moonfallBoss(e) : !!(e.boss || e.worldBeast || e.worldBoss);
const encOf = (g, e) => clamp(typeof g.moonfallEncumbered === 'function' ? g.moonfallEncumbered(e) : 0, 0, 2, 0);
const reduced = (g) => !!(g.presentation?.reduceMotion || g.presentation?.safeMode);
const freshMark = () => ({ on: false, id: '', n: 0, idle: 0, gap: 0, pulled: 0, pick: 0 });
const freshRock = () => ({ on: false, tid: '', x: 0, y: 0, wait: 0, t: 0, fall: 0, n: 0, power: 0, flavour: false, landed: false, life: 0, seed: 0 });
const freshScar = () => ({ on: false, x: 0, y: 0, r: 0, life: 0, max: 0, big: false });
const freshHurt = () => ({ id: '', raw: 0 });
export function moonfallState(k) {
  if (!k) return null;
  return k.moonfall ||= { v: 1, cd: 0, charge: 0, anchor: '', launches: 0,
    marks: Array.from({ length: F.stacks.pool }, freshMark),
    moon: { on: false, tid: '', x: 0, y: 0, t: 0, fall: F.fall.seconds, n: 0, power: 0, rr: 0, dx: 1, dy: 0, landed: false, hurt: Array.from({ length: F.pools.hurt }, freshHurt), nh: 0 },
    rocks: Array.from({ length: F.pools.rocks }, freshRock), scars: Array.from({ length: F.pools.scars }, freshScar) };
}
// Runtime index (foe id -> mark slot), never saved; rebuilt when it disagrees with the pool.
const INDEX = new WeakMap();
function indexOf(K) { let m = INDEX.get(K); if (!m) { m = new Map(); INDEX.set(K, m); for (let i = 0; i < K.marks.length; i++) if (K.marks[i].on) m.set(K.marks[i].id, i); } return m; }
function markOf(K, id) { const i = indexOf(K).get(id); if (i === undefined) return null; const r = K.marks[i]; return r && r.on && r.id === id ? r : null; }
function drop(K, r, i) { if (r.on) { r.on = false; const m = indexOf(K); if (m.get(r.id) === i) m.delete(r.id); } r.n = 0; r.pulled = 0; }
// The moonlit stacks on foe `e` (0 when none). Read by the views and tests.
export function moonlitStacks(g, e) { const K = g?.moonbeam?.moonfall; if (!K || !e) return 0; const r = markOf(K, String(e.id)); return r ? r.n : 0; }
function lay(g, e, amount, gated) {
  if (!on(g) || !eligible(g, e) || !(amount > 0)) return 0;
  const k = g.moonbeam; if (!k) return 0; const K = moonfallState(k), id = String(e.id); let r = markOf(K, id);
  if (!r) {
    let slot = -1, weakest = -1; for (let i = 0; i < K.marks.length; i++) { const q = K.marks[i]; if (!q.on) { slot = i; break; } if (weakest < 0 || q.n < K.marks[weakest].n) weakest = i; }
    if (slot < 0) { slot = weakest; drop(K, K.marks[slot], slot); }
    r = K.marks[slot]; Object.assign(r, { on: true, id, n: 0, idle: 0, gap: 0, pulled: 0, pick: 0 }); indexOf(K).set(id, slot);
  }
  if (gated && r.gap > EPS) return 0;
  const before = r.n; r.n = Math.min(F.stacks.cap, r.n + amount); r.idle = 0; if (gated) r.gap = F.stacks.gap;
  if (!K.moon.on) K.charge = Math.min(F.charge.full, finite(K.charge) + amount * F.charge.perStack); // the overlay on the gauge (MOONFALL.charge)
  return r.n - before;
}
// A Moon Phase hit landed on `e` (moonbeam.ts hit()). Returns the stacks laid.
export function moonlitHit(g, e) { return lay(g, e, F.stacks.hit, true); }
// A Movement Mastery moon-affinity dodge pop struck `e` (movement-mastery.ts). Returns the stacks laid.
export function moonlitPop(g, e) { return lay(g, e, F.stacks.pop, false); }
// Resolved foes for the marks, this frame (index-aligned with K.marks; reused).
const FOES = new Array(F.stacks.pool).fill(null);
function foeById(g, id) { for (const e of g.enemies || []) if (e && String(e.id) === id) return e; return null; }
const HERE = { x: 0, y: 0 };
function here(g) { HERE.x = finite(g.player?.x) + .5; HERE.y = finite(g.player?.y) + .45; return HERE; }
function lockFoe(g) { const t = typeof g.moonfallLock === 'function' ? g.moonfallLock() : null; return t && eligible(g, t) ? t : null; }
// The anchor (see the header) among resolved marks; returns its mark index, or -1.
function chooseAnchor(g, K) {
  const lock = lockFoe(g); if (lock) { const r = markOf(K, String(lock.id)); if (r) return K.marks.indexOf(r); }
  const P = here(g); let best = -1, bh = -1, bn = -1;
  for (let i = 0; i < K.marks.length; i++) { const r = K.marks[i], e = FOES[i]; if (!r.on || !e) continue;
    if (Math.hypot(cx(e) - P.x, cy(e) - P.y) > F.reach) continue; const h = heavy(g, e) || fixed(g, e) ? 1 : 0;
    if (h > bh || (h === bh && r.n > bn + EPS)) { best = i; bh = h; bn = r.n; } }
  return best;
}
export function tickMoonfall(g, dt, now = 0) {
  const k = g?.moonbeam; if (!k?.moonfall) return; const K = k.moonfall;
  if (!on(g)) { clearMoonfall(k); return; }
  const t = clamp(dt, 0, 1); K.cd = Math.max(0, finite(K.cd) - t);
  for (let i = 0; i < K.marks.length; i++) { const r = K.marks[i]; FOES[i] = null; if (!r.on) continue;
    const e = foeById(g, r.id); if (!eligible(g, e)) { drop(K, r, i); continue; }
    r.gap = Math.max(0, r.gap - t); r.idle += t; r.pulled = 0;
    if (r.idle > F.stacks.keep) { r.n -= F.stacks.decay * t; if (r.n <= EPS) { drop(K, r, i); continue; } }
    FOES[i] = e; }
  const a = chooseAnchor(g, K); K.anchor = a >= 0 ? K.marks[a].id : '';
  if (a >= 0) { const A = FOES[a], P = F.pull; let n = 0;
    for (let i = 0; i < K.marks.length && n < P.maxPull; i++) { const r = K.marks[i], e = FOES[i]; if (i === a || !r.on || !e) continue;
      if (fixed(g, e) || (heavy(g, e) && r.n + EPS < F.stacks.cap)) continue;
      const dx = cx(A) - cx(e), dy = cy(A) - cy(e), d = Math.hypot(dx, dy); if (d > P.radius || d <= P.rest) continue;
      const step = Math.min(d - P.rest, (P.base + P.perStack * r.n) * t); if (!(step > EPS)) continue;
      g.moonbeamDrag?.(e, dx / d * step, dy / d * step); r.pulled = 1; n++; } }
  tickFall(g, K, t, now);
  for (const q of K.scars) if (q.on) { q.life -= t; if (q.life <= 0) q.on = false; }
  for (let i = 0; i < FOES.length; i++) FOES[i] = null;
}
// ---------------------------------------------------------------- the fall
function scar(K, x, y, r, big) { let q = null; for (const s of K.scars) if (!s.on) { q = s; break; } if (!q) { q = K.scars[0]; for (const s of K.scars) if (s.life < q.life) q = s; }
  Object.assign(q, { on: true, x, y, r, life: F.look.scar, max: F.look.scar, big }); }
function bossLedger(M, id, raw, cap) {
  let row = null; for (let i = 0; i < M.nh; i++) if (M.hurt[i].id === id) { row = M.hurt[i]; break; }
  if (!row) { if (M.nh >= M.hurt.length) return 0; row = M.hurt[M.nh++]; row.id = id; row.raw = 0; }
  const left = Math.max(0, cap - row.raw), take = Math.min(left, raw); row.raw += take; return take;
}
const CTX_MAIN = { origin: 'moonfall', direct: true, proc: true, phase: 'moonfall', actionId: 0, rr: 0, echo: false, clone: false, x: 0, y: 0 };
const CTX_PLAIN = { origin: 'moonfall', direct: false, proc: false, phase: 'moonfall', actionId: 0, rr: 0, echo: false, clone: false, x: 0, y: 0 };
function strike(g, M, e, raw, now, main) {
  if (!eligible(g, e) || !(raw > 0)) return 0;
  let amount = raw * (1 + F.encumbered * encOf(g, e));
  if (bossOf(g, e)) amount = bossLedger(M, String(e.id), amount, F.boss.cap * Math.max(1, finite(Number(e.maxHp), finite(e.hp, 1))));
  if (!(amount > 0)) return 0;
  const C = main ? CTX_MAIN : CTX_PLAIN; C.x = M.x; C.y = M.y; C.rr = main ? M.rr : 0;
  return Math.max(0, finite(g.moonbeamBlow?.(e, amount, now, C)));
}
function land(g, K, now) {
  const M = K.moon; M.landed = true; M.on = false;
  const target = foeById(g, M.tid);
  if (eligible(g, target)) strike(g, M, target, M.power * F.nuke.share * (1 + F.nuke.perStack * M.n), now, true);
  for (const e of g.enemies || []) { if (!e || e === target || !eligible(g, e)) continue;
    if (Math.hypot(cx(e) - M.x, cy(e) - M.y) <= F.splash.radius + Math.max(0, finite(Number(e.bodyRadius), .38) - .38)) strike(g, M, e, M.power * F.splash.share, now, false); }
  scar(K, M.x, M.y, F.splash.radius, true);
  if (!reduced(g)) { const q = g.spinoShake, was = q && now < q.until ? finite(q.power) : 0; if (was < F.shake) g.spinoShake = { at: now, until: now + 260, power: F.shake }; }
}
function tickFall(g, K, t, now) {
  const M = K.moon;
  if (M.on) { M.t += t; const e = foeById(g, M.tid); if (eligible(g, e)) { M.x = cx(e); M.y = cy(e); } if (M.t + EPS >= M.fall) land(g, K, now); }
  for (const q of K.rocks) { if (!q.on) continue;
    if (q.landed) { q.life -= t; if (q.life <= 0) q.on = false; continue; }
    if (q.wait > 0) { q.wait = Math.max(0, q.wait - t); continue; }
    q.t += t; const e = q.flavour ? null : foeById(g, q.tid); if (eligible(g, e)) { q.x = cx(e); q.y = cy(e); }
    if (q.t + EPS >= q.fall) { q.landed = true; q.life = F.look.rockGlow; if (e && eligible(g, e)) strike(g, M, e, q.power * F.debris.share * (1 + F.debris.perStack * q.n), now, false); } }
}
// A pseudo-random fraction from integers (no allocation, deterministic): the loose bits' places.
const frac = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// A full-tier charge let go (moonbeam.ts release). `a`: the released action (its power, its release mark). Returns true when a
// Moonfall was called down.
export function moonfallRelease(g, a, now = 0) {
  if (!on(g) || !g.moonbeam || !a) return false; const K = moonfallState(g.moonbeam), M = K.moon;
  if (K.cd > EPS || M.on || finite(K.charge) + EPS < F.charge.full) return false;
  for (let i = 0; i < K.marks.length; i++) { const r = K.marks[i]; FOES[i] = r.on ? foeById(g, r.id) : null; if (r.on && !eligible(g, FOES[i])) { drop(K, r, i); FOES[i] = null; } }
  const P = here(g); let target = null, best = -1;
  const lock = lockFoe(g); if (lock && Math.hypot(cx(lock) - P.x, cy(lock) - P.y) <= F.reach) target = lock;
  let any = false; for (let i = 0; i < K.marks.length; i++) { const r = K.marks[i], e = FOES[i]; if (!r.on || !e || Math.hypot(cx(e) - P.x, cy(e) - P.y) > F.reach) continue; any = true;
    if (!target && r.n > best + EPS) { best = r.n; target = e; } }
  if (!any || !target) { for (let i = 0; i < FOES.length; i++) FOES[i] = null; return false; }
  const tid = String(target.id), tm = markOf(K, tid), power = Math.max(0, finite(a.power, 0));
  const dx = cx(target) - P.x, dy = cy(target) - P.y, dl = Math.hypot(dx, dy) || 1;
  Object.assign(M, { on: true, tid, x: cx(target), y: cy(target), t: 0, fall: reduced(g) ? F.fall.reduced : F.fall.seconds, n: tm ? tm.n : 0, power, rr: finite(a.rr, 0), dx: dx / dl, dy: dy / dl, landed: false, nh: 0 });
  if (tm) drop(K, tm, K.marks.indexOf(tm));
  for (const q of K.rocks) q.on = false;
  // The meteorites: the most stacked other moonlit foes within range of the target, one each.
  for (const r of K.marks) r.pick = 0;
  let made = 0;
  for (let c = 0; c < F.debris.count; c++) { let pick = -1, pn = -1;
    for (let i = 0; i < K.marks.length; i++) { const r = K.marks[i], e = FOES[i]; if (!r.on || r.pick || !e || e === target) continue;
      if (Math.hypot(cx(e) - M.x, cy(e) - M.y) > F.debris.range) continue; if (r.n > pn + EPS) { pn = r.n; pick = i; } }
    if (pick < 0) break; const r = K.marks[pick], e = FOES[pick], q = K.rocks[made++]; r.pick = 1;
    Object.assign(q, { on: true, tid: r.id, x: cx(e), y: cy(e), wait: c * F.debris.stagger, t: 0, fall: F.debris.fall * (M.fall / F.fall.seconds), n: r.n, power, flavour: false, landed: false, life: 0, seed: K.launches * 31 + c }); }
  for (let i = 0; i < K.marks.length; i++) if (K.marks[i].pick) drop(K, K.marks[i], i);
  for (let c = 0; c < F.debris.flavour && made < K.rocks.length; c++) { const q = K.rocks[made++], j = frac(K.launches + 1, c + 1), ang = j * Math.PI * 2, d = 1 + 2.2 * frac(c + 7, K.launches + 3);
    Object.assign(q, { on: true, tid: '', x: M.x + Math.cos(ang) * d, y: M.y + Math.sin(ang) * d, wait: (c + .5) * F.debris.stagger * 1.6, t: 0, fall: F.debris.fall * (M.fall / F.fall.seconds), n: 0, power: 0, flavour: true, landed: false, life: 0, seed: K.launches * 31 + 20 + c }); }
  K.launches = (K.launches + 1) % 1e9; K.cd = F.cooldown; K.charge = 0;
  for (let i = 0; i < FOES.length; i++) FOES[i] = null;
  return true;
}
// The HUD's words: seconds of cooldown left and the moonlit foes in reach.
export function moonfallHud(g) {
  const K = g?.moonbeam?.moonfall; if (!K) return { cooldown: 0, moonlit: 0, falling: false, fill: 0, ready: false };
  let n = 0; for (const r of K.marks) if (r.on) n++;
  const fill = clamp(finite(K.charge) / F.charge.full, 0, 1, 0);
  return { cooldown: Math.max(0, finite(K.cd)), moonlit: n, falling: !!K.moon.on, fill, ready: fill >= 1 - EPS && !(K.cd > EPS) && !K.moon.on };
}
// Area change, death, the weapon taken off: every stack and every falling stone is gone (the cooldown stays).
export function clearMoonfall(k) {
  const K = k?.moonfall; if (!K) return;
  for (let i = 0; i < K.marks.length; i++) drop(K, K.marks[i], i);
  INDEX.delete(K); K.anchor = ''; K.moon.on = false; K.moon.nh = 0;
  for (const q of K.rocks) q.on = false; for (const q of K.scars) q.on = false;
}
// The saved record (moonbeam.ts savedMoonbeamRuntime): only what is live.
export function savedMoonfall(k) {
  const K = k?.moonfall; if (!K) return null; const M = K.moon;
  return { v: 1, cd: K.cd, charge: K.charge, launches: K.launches, marks: K.marks.filter((r) => r.on).map((r) => ({ id: r.id, n: r.n, idle: r.idle, gap: r.gap })),
    moon: M.on ? { tid: M.tid, x: M.x, y: M.y, t: M.t, fall: M.fall, n: M.n, power: M.power, rr: M.rr, dx: M.dx, dy: M.dy, hurt: M.hurt.slice(0, M.nh).map((h) => ({ id: h.id, raw: h.raw })) } : null,
    rocks: K.rocks.filter((q) => q.on).map((q) => ({ tid: q.tid, x: q.x, y: q.y, wait: q.wait, t: q.t, fall: q.fall, n: q.n, power: q.power, flavour: q.flavour, landed: q.landed, life: q.life, seed: q.seed })),
    scars: K.scars.filter((q) => q.on).map((q) => ({ x: q.x, y: q.y, r: q.r, life: q.life, max: q.max, big: q.big })) };
}
// Restore a saved record, validated (unknown versions: nothing restored). `full`: the area matched, so live stones resume too.
export function restoreMoonfall(k, raw, full = true) {
  if (!k) return; const K = moonfallState(k); clearMoonfall(k);
  if (!plain(raw) || raw.v !== 1) return;
  K.cd = clamp(raw.cd, 0, F.cooldown, 0); K.charge = clamp(raw.charge, 0, F.charge.full, 0); K.launches = Math.floor(clamp(raw.launches, 0, 1e9, 0));
  if (!full) return;
  const S = F.stacks, idx = indexOf(K); let i = 0;
  for (const r of Array.isArray(raw.marks) ? raw.marks : []) { if (i >= K.marks.length) break; if (!plain(r) || typeof r.id !== 'string' || r.id.length > 160 || idx.has(r.id)) continue; const n = clamp(r.n, 0, S.cap, 0); if (!(n > 0)) continue;
    Object.assign(K.marks[i], { on: true, id: r.id, n, idle: clamp(r.idle, 0, 3600, 0), gap: clamp(r.gap, 0, S.gap, 0), pulled: 0, pick: 0 }); idx.set(r.id, i); i++; }
  const m = raw.moon, M = K.moon;
  if (plain(m) && typeof m.tid === 'string' && [m.x, m.y, m.power].every(Number.isFinite) && Math.abs(m.x) < 1e6 && Math.abs(m.y) < 1e6) {
    Object.assign(M, { on: true, tid: m.tid.slice(0, 160), x: m.x, y: m.y, fall: clamp(m.fall, F.fall.reduced, F.fall.seconds, F.fall.seconds), n: clamp(m.n, 0, S.cap, 0), power: clamp(m.power, 0, 1e9, 0), rr: clamp(m.rr, 0, 1e12, 0), landed: false, nh: 0 });
    M.t = clamp(m.t, 0, M.fall, 0); const d = Math.hypot(finite(m.dx), finite(m.dy)); M.dx = d > EPS ? m.dx / d : 1; M.dy = d > EPS ? m.dy / d : 0;
    for (const h of Array.isArray(m.hurt) ? m.hurt : []) { if (M.nh >= M.hurt.length) break; if (!plain(h) || typeof h.id !== 'string' || h.id.length > 160) continue; M.hurt[M.nh].id = h.id; M.hurt[M.nh].raw = clamp(h.raw, 0, 1e15, 0); M.nh++; } }
  i = 0; for (const r of Array.isArray(raw.rocks) ? raw.rocks : []) { if (i >= K.rocks.length) break; if (!plain(r) || ![r.x, r.y].every(Number.isFinite) || Math.abs(r.x) > 1e6 || Math.abs(r.y) > 1e6) continue;
    Object.assign(K.rocks[i++], { on: true, tid: typeof r.tid === 'string' ? r.tid.slice(0, 160) : '', x: r.x, y: r.y, wait: clamp(r.wait, 0, 2, 0), t: clamp(r.t, 0, 2, 0), fall: clamp(r.fall, .05, 2, F.debris.fall), n: clamp(r.n, 0, S.cap, 0), power: clamp(r.power, 0, 1e9, 0),
      flavour: r.flavour === true, landed: r.landed === true, life: clamp(r.life, 0, F.look.rockGlow, 0), seed: Math.floor(clamp(r.seed, 0, 1e9, 0)) }); }
  i = 0; for (const r of Array.isArray(raw.scars) ? raw.scars : []) { if (i >= K.scars.length) break; if (!plain(r) || ![r.x, r.y].every(Number.isFinite)) continue;
    Object.assign(K.scars[i++], { on: true, x: r.x, y: r.y, r: clamp(r.r, 0, 10, 1), life: clamp(r.life, 0, F.look.scar, 0), max: F.look.scar, big: r.big === true }); }
}
// For tests and the soak: live records in every pool.
export function liveMoonfall(g) { const K = g?.moonbeam?.moonfall; let marks = 0, rocks = 0, scars = 0; if (K) { for (const r of K.marks) if (r.on) marks++; for (const q of K.rocks) if (q.on) rocks++; for (const q of K.scars) if (q.on) scars++; }
  return { marks, rocks, scars, moon: !!K?.moon?.on, pools: K ? K.marks.length + K.rocks.length + K.scars.length + K.moon.hurt.length : 0 }; }
