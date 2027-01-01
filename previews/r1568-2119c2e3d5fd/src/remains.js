// Remains (Tim, 2026-12-30: "kick all your corpses into enemies... hurl all your corpses into one place and make them a bomb... a
// large bomb explosion for a boss... dodge through them and they go towards the boss"): the corpse heaps a build can spend. Rules
// only, independent of any weapon: the Charnel Censer (charnel-censer.ts) is the first SOURCE (game.ts remainsSource); later tools and
// spells add their own. Every number is in REMAINS below. game.ts supplies the hooks: remainsSource (is a source in hand: heaps are laid
// and kicked only then), remainsHitBase (one hit of the source), remainsBlow (a blow: weapon-art rules), corpseScale (the per-foe
// multiple on corpse damage: the Censer's Incense) and foeSmoked (the Censer's Incense on a foe).
//
// 1. HEAPS (`full` or `husk`; a merged `bomb`): floor decals, not actors (never in the summon budget). What leaves one: a kill (a full
//    heap; never an illusion, an ambient creature or a person; a summoned foe a full heap if smoked, else a husk), a Grave Mark rising
//    (a full heap), and a boss or world beast shedding (one husk for each `boss.tenth` of its health lost, at most one every `boss.gap`
//    s; remainsLay serves the Censer's Requiem Slam, phase 2). At most `pools.heaps` alive (the oldest is replaced); each lives
//    `heap.life` s and fades over its last `heap.fade` s. None in a town (remainsTown). A new area clears them.
//    PRECEDENCE: a Trephining kill that leaves a viscera pile (the Bloodstorm's, counted on game._bloodstorm.viscera, read only) leaves
//    the pile and never a heap.
// 2. GRAVE MARKS (`pools.marks`, the oldest replaced): a mark sown on the ground rises after `mark.rise` s: `mark.hit` of a hit to
//    every foe within `mark.radius` (a `mark.stun` stagger), and leaves a full heap where it rose.
// 3. THE BURST (remainsBurstAll, the Censer's Charnel Burst in phase 2): every heap in reach bursts: `burst.full` of a hit (a husk
//    `burst.husk`; a Grave Bomb `bomb.share` × weight^`bomb.exp`) to every foe within `burst.radius` (a bomb's grows `bomb.perWeight` a
//    weight past the first, at most `bomb.maxRadius`), × the foe's corpse scale. A smoked foe within `burst.smokedReach` of the heap
//    widens its burst × `burst.smokedRadius`. A foe a burst fells leaves a CHAIN heap that bursts by itself `chain.delay` s later;
//    chains go at most `chain.depth` links deep, through a queue of `pools.chain`, and every burst counts against `burst.window`
//    (at most `n` bursts in `seconds`).
// 4. LANCES (remainsCrackAll, the Censer's Ossein Lances in phase 2): every heap in reach cracks into homing bone lances (`lance.full`
//    from a full heap, `lance.husk` from a husk, `lance.full` a weight from a bomb; a pool of `pools.lances`), `lance.share` of a hit
//    each. A locked target takes every lance; otherwise one a foe, nearest first, round again when every foe has one.
// 5. THE KICK (a dodge through a heap, while a source is in hand): the heap flies on, homing (within `kick.seek` tiles of it: the
//    nearest boss or world beast, else the locked target, else the nearest foe) and bursts on contact at `kick.share` of its burst.
//    Kicked heaps (`pools.kicked`) that come within `kick.merge` of each other in flight, or that end at rest that close, merge into a
//    GRAVE BOMB: one heap whose weight is the heaps it holds (at most `bomb.maxWeight`). A bomb kicked on bursts whole on contact.
//
// Bounded: every pool is made once (game.remains) and reused oldest first; nothing allocates per frame. Saved for exact resume at
// playerRuntime.remains (savedRemains / restoreRemains, additive at schema 14): heaps, marks, lances, kicked heaps, the chain queue,
// the burst window and the boss trackers, in the area they belong to; flashes are presentation and end on a reload.
import { unharmablePerson } from './townsfolk.js?v=r1568-2119c2e3d5fd';
import { HAMLET } from './settlements.js?v=r1568-2119c2e3d5fd';
import { townAt } from './hometowns.js?v=r1568-2119c2e3d5fd';

const f = Object.freeze;
export const REMAINS = f({
  version: 1,
  pools: f({ heaps: 8, marks: 3, lances: 16, flashes: 8, chain: 12, kicked: 4 /* stays 4: later passives and Echoes reuse it */, bosses: 4 }),
  heap: f({ life: 12, fade: 2 }),
  mark: f({ rise: 1, hit: .5, radius: 1, stun: .2 }),
  burst: f({ full: 1, husk: .5, radius: 1.6, // tuned by the role matrix (tests/charnel-censer-roles.test.ts; the benchmark's model had 1.2 and .6)
    smokedReach: 1.5, smokedRadius: 1.2, stun: .15, knock: .2, window: f({ n: 12, seconds: 2 }) }),
  chain: f({ delay: .35, depth: 2 }),
  lance: f({ full: 3, husk: 1, share: .2 /* tuned by the role matrix: a lance is single-target corpse damage (the spec had .45, the benchmark's model .5) */, speed: 11, turn: 10, life: 1.4, contact: .5, lift: .6, stun: .05 }),
  kick: f({ reach: .7, speed: 9, seek: 6, turn: 9, life: 1.3, contact: .6, share: .8, merge: 1.2, drag: 2.2 }),
  bomb: f({ share: 1, exp: .85, perWeight: .25, maxRadius: 3, maxWeight: 6 }),
  boss: f({ tenth: .1, gap: 3, offset: .9 }),
  flash: f({ burst: .45, rise: .5, crack: .35, kick: .3, merge: .5 }),
  look: f({ bone: '#e9dfc6', boneShade: '#b9a989', husk: '#9c917c', huskShade: '#6e6656', gold: '#c9a048', goldLit: '#f2d27e', ash: '#5a5448', // one palette with charnel-censer.js?v=r1568-2119c2e3d5fd's look: bone, brass-gold, ember, ash
    mark: '#cdb36d', markDeep: '#5e4a22', lance: '#f2ead4', lanceTrail: 'rgba(217,180,90,.55)', burst: '#ffe6a0', burstDeep: '#a8743a' }),
});
const R = REMAINS;
const KIND = f({ full: 1, husk: 2, bomb: 3 }), KIND_NAME = f(['', 'full', 'husk', 'bomb']);

// ---------------------------------------------------------------- state (fixed pools)
// Pool records are made with fractional numbers, then zeroed: a field first stored as a small integer boxes every fractional write
// after it (an allocation a write on this engine); made fractional, it holds doubles in place.
const dbl = (o, keys) => { for (const k of keys) o[k] = 0; return o; };
const newHeap = () => dbl({ on: false, x: .5, y: .5, kind: 1, weight: 1, age: .5, serial: 0, depth: 0, rested: false, seed: .5, own: false }, ['x', 'y', 'age', 'seed']); // own: a husk the Flesh Giant shed (corpse-golem.ts: he never eats his own)
const newMark = () => dbl({ on: false, x: .5, y: .5, left: .5, max: 1.5, seed: .5 }, ['x', 'y', 'left', 'seed']);
const newLance = () => dbl({ on: false, x: .5, y: .5, z: .5, dx: .5, dy: .5, life: .5, share: .5, targetId: '', target: null, age: .5 }, ['x', 'y', 'z', 'dx', 'dy', 'life', 'share', 'age']);
const newKicked = () => dbl({ on: false, x: .5, y: .5, vx: .5, vy: .5, kind: 1, weight: 1, life: .5, targetId: '', target: null, spin: .5, age: .5 }, ['x', 'y', 'vx', 'vy', 'life', 'spin', 'age']);
const newChain = () => dbl({ on: false, serial: 0, left: .5 }, ['left']);
const newFlash = () => dbl({ life: .5, max: 1.5, kind: '', x: .5, y: .5, r: .5, w: 1 }, ['life', 'x', 'y', 'r']);
const newBoss = () => { const b = { id: '', tenth: 0, at: -.5, seen: .5 }; b.at = -1e9; b.seen = 0; return b; };
export function remainsState(game) {
  return (game.remains ||= {
    where: whereOf(game), clock: 0, serial: 0, seq: 0, px: NaN, py: NaN,
    heaps: Array.from({ length: R.pools.heaps }, newHeap), marks: Array.from({ length: R.pools.marks }, newMark),
    lances: Array.from({ length: R.pools.lances }, newLance), kicked: Array.from({ length: R.pools.kicked }, newKicked),
    chain: Array.from({ length: R.pools.chain }, newChain), flashes: Array.from({ length: R.pools.flashes }, newFlash),
    bosses: Array.from({ length: R.pools.bosses }, newBoss), win: new Float64Array(R.burst.window.n).fill(-1e9), wi: 0,
    depth: -1, // the chain depth of the burst dealing damage now (-1: no burst); read by remainsFoeFell
    stats: { laid: 0, husks: 0, shed: 0, chains: 0, bursts: 0, refused: 0, lances: 0, lanceHits: 0, kicks: 0, merges: 0, bombs: 0, rises: 0, cleared: 0, viscera: 0 },
  });
}
export function clearRemainsField(game) {
  const K = game.remains; if (!K) return;
  for (const q of K.heaps) q.on = false; for (const q of K.marks) q.on = false; for (const q of K.lances) { q.on = false; q.target = null; }
  for (const q of K.kicked) { q.on = false; q.target = null; } for (const q of K.chain) q.on = false; for (const q of K.flashes) q.life = 0;
  for (const b of K.bosses) b.id = ''; K.win.fill(-1e9); K.depth = -1; K.px = NaN; K.py = NaN;
}
export function clearRemains(game) { clearRemainsField(game); }
// Live counts (tests and the HUD): heaps, marks, lances, kicked, chain, flashes.
export function liveRemains(game) {
  const K = game?.remains, n = { heaps: 0, full: 0, husk: 0, bomb: 0, marks: 0, lances: 0, kicked: 0, chain: 0, flashes: 0 }; if (!K) return n;
  for (const q of K.heaps) if (q.on) { n.heaps++; n[KIND_NAME[q.kind]]++; }
  for (const q of K.marks) if (q.on) n.marks++; for (const q of K.lances) if (q.on) n.lances++; for (const q of K.kicked) if (q.on) n.kicked++;
  for (const q of K.chain) if (q.on) n.chain++; for (const q of K.flashes) if (q.life > 0) n.flashes++;
  return n;
}

// ---------------------------------------------------------------- helpers
const whereOf = (game) => (typeof game?.orreryWhere === 'function' ? game.orreryWhere() : '');
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Number(e.hp) > 0;
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
export const remainsOn = (game) => typeof game?.remainsSource === 'function' && !!game.remainsSource();
const hitBase = (game, now) => Math.max(0, Number(typeof game.remainsHitBase === 'function' ? game.remainsHitBase(now) : 0) || 0);
const corpseScale = (game, e) => { const k = typeof game.corpseScale === 'function' ? Number(game.corpseScale(e)) : 1; return Number.isFinite(k) && k > 0 ? k : 1; };
const smoked = (game, e) => typeof game.foeSmoked === 'function' && !!game.foeSmoked(e);
const blow = (game, e, amount, now, stun, x, y, knock) => Number(typeof game.remainsBlow === 'function' ? game.remainsBlow(e, amount, now, stun, x, y, knock) : 0) || 0;
function flash(K, kind, x, y, r, life, w = 1) {
  let s = K.flashes[0]; for (const q of K.flashes) { if (!(q.life > 0)) { s = q; break; } if (q.life < s.life) s = q; }
  s.life = life; s.max = life; s.kind = kind; s.x = x; s.y = y; s.r = r; s.w = w;
}
// A town's ground (as bloodstorm.ts bloodstormClear reads it, at a point): a hamlet's own square round map.settlement, or the whole
// section of any other town (Ember Refuge at the origin, the old settlements, a hometown). Overworld only; never in a far realm.
export function remainsTown(game, x = NaN, y = NaN) {
  if (game?.area !== 'overworld' || game.farRealm) return false; const st = game.map?.settlement;
  if (st && st.procedural && Number.isFinite(st.x)) { const px = Number.isFinite(x) ? x : (game.player?.x ?? 0) + .5, py = Number.isFinite(y) ? y : (game.player?.y ?? 0) + .45; return Math.abs(px - (st.x + .5)) <= HAMLET.halfW + 1 && Math.abs(py - (st.y + .5)) <= HAMLET.halfH + 1; }
  return !!st || (game.rx === 0 && game.ry === 0) || !!townAt(game.save, game.rx, game.ry);
}
const heapShare = (q) => (q.kind === KIND.bomb ? R.bomb.share * Math.pow(Math.max(1, Math.min(R.bomb.maxWeight, q.weight)), R.bomb.exp) : q.kind === KIND.husk ? R.burst.husk : R.burst.full);
const heapRadius = (q) => (q.kind === KIND.bomb ? Math.min(R.bomb.maxRadius, R.burst.radius + R.bomb.perWeight * (Math.max(1, Math.min(R.bomb.maxWeight, q.weight)) - 1)) : R.burst.radius);
export const graveBombShare = (w) => R.bomb.share * Math.pow(Math.max(1, Math.min(R.bomb.maxWeight, Number(w) || 1)), R.bomb.exp);
export const graveBombRadius = (w) => Math.min(R.bomb.maxRadius, R.burst.radius + R.bomb.perWeight * (Math.max(1, Math.min(R.bomb.maxWeight, Number(w) || 1)) - 1));

// ---------------------------------------------------------------- laying
// Lays a heap of `kind` ('full', 'husk' or 'bomb', `weight` its heaps) at (x, y); the oldest is replaced when the pool is full.
// Returns the heap, or null (no source state, or a town).
export function remainsLay(game, x, y, kind = 'full', weight = 1, depth = 0) {
  if (!game || !Number.isFinite(x) || !Number.isFinite(y) || remainsTown(game, x, y)) return null;
  const K = remainsState(game); syncWhere(game, K);
  let h = K.heaps[0]; for (const q of K.heaps) { if (!q.on) { h = q; break; } if (q.age > h.age) h = q; }
  if (h.on) dropChain(K, h.serial);
  h.on = true; h.x = x; h.y = y; h.kind = KIND[kind] || KIND.full; h.weight = h.kind === KIND.bomb ? Math.max(1, Math.min(R.bomb.maxWeight, Math.round(weight))) : 1; h.age = 0; h.depth = depth; h.rested = false; h.own = false;
  h.serial = ++K.serial; h.seed = (++K.seq * 2.399) % 6.283; K.stats.laid++; if (h.kind === KIND.husk) K.stats.husks++;
  return h;
}
const dropChain = (K, serial) => { for (const c of K.chain) if (c.on && c.serial === serial) c.on = false; };
// Takes heap `h` off the ground with no burst (corpse-golem.ts: the heaps that form the Corpse Golem, and those he eats). Its chain goes.
export function remainsTake(game, h) { const K = game?.remains; if (!K || !h?.on) return false; h.on = false; dropChain(K, h.serial); return true; }
// Sows a Grave Mark at (x, y) (the oldest replaced when full). Returns the mark, or null (a town).
export function remainsSowMark(game, x, y) {
  if (!game || !Number.isFinite(x) || !Number.isFinite(y) || remainsTown(game, x, y)) return null;
  const K = remainsState(game); syncWhere(game, K);
  let m = K.marks[0]; for (const q of K.marks) { if (!q.on) { m = q; break; } if (q.left < m.left) m = q; }
  m.on = true; m.x = x; m.y = y; m.left = R.mark.rise; m.max = R.mark.rise; m.seed = (++K.seq * 2.399) % 6.283; return m;
}
// A foe fell (game.ts defeatEnemy, after the Trephining Blade's hook). `visceraBefore`: the Bloodstorm's viscera count before that
// hook ran (a kill that left a viscera pile leaves no heap). Returns the heap laid, or null.
export function remainsFoeFell(game, e, visceraBefore = NaN) {
  const K = game?.remains; if (!e || !remainsOn(game)) { if (K) K.depth = -1; return null; }
  const depth = K ? K.depth : -1;
  if (e.illusion || e.ambient || e.astralCompanionOf || unharmablePerson(e)) return null;
  if (Number.isFinite(visceraBefore) && (Number(game._bloodstorm?.viscera) || 0) > visceraBefore) { remainsState(game).stats.viscera++; return null; } // the viscera pile takes precedence
  const kind = e.summonedBy && !smoked(game, e) ? 'husk' : 'full';
  const chained = depth >= 0 && depth < R.chain.depth;
  const h = remainsLay(game, fx(e), fy(e), kind, 1, chained ? depth + 1 : 0); if (!h) return null;
  if (chained) { const S = remainsState(game); let c = null; for (const q of S.chain) if (!q.on) { c = q; break; }
    if (c) { c.on = true; c.serial = h.serial; c.left = R.chain.delay; S.stats.chains++; } }
  return h;
}

// ---------------------------------------------------------------- spending
// Whether another burst may go off now (the window: at most `n` in `seconds`), and its booking.
const windowOpen = (K) => K.clock - K.win[K.wi] >= R.burst.window.seconds;
const book = (K) => { K.win[K.wi] = K.clock; K.wi = (K.wi + 1) % K.win.length; };
// Bursts one heap: its share × `scale` to every foe in its radius; removes it. Returns the foes struck, or -1 (refused: the window).
function burstHeap(game, K, h, scale, now) {
  if (!windowOpen(K)) { K.stats.refused++; return -1; }
  book(K); K.stats.bursts++; if (h.kind === KIND.bomb) K.stats.bombs++;
  const x = h.x, y = h.y, share = heapShare(h), depth = h.depth, base = hitBase(game, now);
  let r = heapRadius(h); h.on = false; dropChain(K, h.serial);
  { const E = game.enemies || []; for (let i = 0; i < E.length; i++) { const e = E[i]; if (hittable(e) && smoked(game, e) && Math.hypot(fx(e) - x, fy(e) - y) <= R.burst.smokedReach) { r *= R.burst.smokedRadius; break; } } }
  flash(K, h.kind === KIND.bomb ? 'bomb' : 'burst', x, y, r, R.flash.burst * (h.kind === KIND.bomb ? 1.5 : 1), h.weight);
  if (!(base > 0) || !(share * scale > 0)) return 0;
  const was = K.depth; K.depth = depth; let n = 0;
  try { const E = game.enemies || [], len = E.length;
    for (let i = 0; i < len && i < E.length; i++) { const e = E[i]; if (!hittable(e)) continue; const d = Math.hypot(fx(e) - x, fy(e) - y); if (d > r + bodyR(e) * .5) continue;
      blow(game, e, base * share * scale * corpseScale(game, e), now, R.burst.stun, x, y, R.burst.knock); n++; } }
  finally { K.depth = was; }
  return n;
}
// Every heap within `r` of (x, y) bursts at `scale` (phase 2: the Charnel Burst, the Requiem Slam). Returns how many burst.
export function remainsBurstAll(game, x, y, r, scale = 1, now = Number(game?.lastUpdateNow) || 0) {
  const K = game?.remains; if (!K) return 0; let n = 0;
  for (const h of K.heaps) { if (!h.on || Math.hypot(h.x - x, h.y - y) > r) continue; if (burstHeap(game, K, h, scale, now) < 0) break; n++; }
  return n;
}
// Every heap within `r` of (x, y) cracks into its lances and bursts, both at `scale` (phase 2: the Requiem Slam). Returns the heaps.
export function remainsBurstCrackAll(game, x, y, r, scale = 1, now = Number(game?.lastUpdateNow) || 0) {
  const K = game?.remains; if (!K) return 0; let n = 0;
  const lock = typeof game.lockedTarget === 'function' ? game.lockedTarget() : null, locked = hittable(lock) ? lock : null; ASSIGNED.length = 0;
  for (const h of K.heaps) { if (!h.on || Math.hypot(h.x - x, h.y - y) > r) continue;
    const count = h.kind === KIND.husk ? R.lance.husk : R.lance.full * (h.kind === KIND.bomb ? h.weight : 1);
    for (let k = 0; k < count; k++) { let target = locked; if (!target) { target = nearestUnassigned(game, h.x, h.y); if (!target && ASSIGNED.length) { ASSIGNED.length = 0; target = nearestUnassigned(game, h.x, h.y); } if (target && ASSIGNED.length < R.pools.lances) ASSIGNED.push(target); }
      if (!fireLance(K, h.x, h.y, k, count, target, R.lance.share * scale)) break; K.stats.lances++; }
    if (burstHeap(game, K, h, scale, now) < 0) { h.on = false; dropChain(K, h.serial); } n++; }
  ASSIGNED.length = 0; return n;
}
// A rising at (x, y) now (phase 2: the Requiem Slam's husks): `share` of a hit to every foe within the mark's radius, then a heap of
// `kind` where it rose. Returns the heap.
export function remainsRise(game, x, y, share = R.mark.hit, kind = 'full', now = Number(game?.lastUpdateNow) || 0) { const K = remainsState(game); syncWhere(game, K); return rise(game, K, x, y, now, share, kind); }
// The heaps within `r` of (x, y), for a ladder's fizzle test (no heap in reach keeps the charge).
export function remainsInReach(game, x, y, r) { const K = game?.remains; if (!K) return 0; let n = 0; for (const h of K.heaps) if (h.on && Math.hypot(h.x - x, h.y - y) <= r) n++; return n; }
const ASSIGNED = []; // scratch: the foes already given a lance by this crack (reused, never grown past the lance pool)
function nearestUnassigned(game, x, y) {
  const E = game.enemies || []; let best = null, bd = Infinity;
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (!hittable(e) || ASSIGNED.includes(e)) continue; const d = Math.hypot(fx(e) - x, fy(e) - y); if (d < bd) { bd = d; best = e; } }
  return best;
}
// Every heap within `r` of (x, y) cracks into homing lances (`scale` on each lance's share). Returns how many lances flew.
export function remainsCrackAll(game, x, y, r, scale = 1, now = Number(game?.lastUpdateNow) || 0) {
  const K = game?.remains; if (!K) return 0; void now;
  const lock = typeof game.lockedTarget === 'function' ? game.lockedTarget() : null, locked = hittable(lock) ? lock : null; let n = 0; ASSIGNED.length = 0;
  for (const h of K.heaps) { if (!h.on || Math.hypot(h.x - x, h.y - y) > r) continue;
    const count = h.kind === KIND.husk ? R.lance.husk : R.lance.full * (h.kind === KIND.bomb ? h.weight : 1); h.on = false; dropChain(K, h.serial);
    flash(K, 'crack', h.x, h.y, .7, R.flash.crack);
    for (let k = 0; k < count; k++) {
      let target = locked; if (!target) { target = nearestUnassigned(game, h.x, h.y); if (!target && ASSIGNED.length) { ASSIGNED.length = 0; target = nearestUnassigned(game, h.x, h.y); } if (target && ASSIGNED.length < R.pools.lances) ASSIGNED.push(target); }
      if (!fireLance(K, h.x, h.y, k, count, target, R.lance.share * scale)) break; n++; } }
  ASSIGNED.length = 0; K.stats.lances += n; return n;
}
// `count` lances from (x, y) itself, with no heap (phase 2: the Ossein Lances' own three from the thurible, so the medium never
// fizzles), on the same targeting as a crack. Returns how many flew.
export function remainsLances(game, x, y, count, scale = 1) {
  if (!game || !(count > 0)) return 0; const K = remainsState(game); syncWhere(game, K);
  const lock = typeof game.lockedTarget === 'function' ? game.lockedTarget() : null, locked = hittable(lock) ? lock : null; let n = 0; ASSIGNED.length = 0;
  for (let k = 0; k < count; k++) { let target = locked; if (!target) { target = nearestUnassigned(game, x, y); if (!target && ASSIGNED.length) { ASSIGNED.length = 0; target = nearestUnassigned(game, x, y); } if (target && ASSIGNED.length < R.pools.lances) ASSIGNED.push(target); }
    if (!fireLance(K, x, y, k, count, target, R.lance.share * scale)) break; n++; }
  ASSIGNED.length = 0; K.stats.lances += n; return n;
}
function fireLance(K, x, y, k, count, target, share) {
  let L = null; for (const q of K.lances) if (!q.on) { L = q; break; } if (!L) return false;
  const a = -Math.PI / 2 + (k - (count - 1) / 2) * .7; // they leap up and out of the heap before they turn on their foe
  L.on = true; L.x = x; L.y = y; L.z = 0; L.dx = Math.cos(a); L.dy = Math.sin(a); L.life = R.lance.life; L.share = share; L.age = 0; L.target = target; L.targetId = target ? String(target.id) : '';
  return true;
}
// Kicks heap `h` on, from her dodge (dx, dy): it joins the kicked pool (a full pool: no kick).
function kickHeap(game, K, h, dx, dy) {
  let q = null; for (const c of K.kicked) if (!c.on) { q = c; break; } if (!q) return false;
  const t = kickTarget(game, h.x, h.y);
  q.on = true; q.x = h.x; q.y = h.y; q.vx = dx * R.kick.speed; q.vy = dy * R.kick.speed; q.kind = h.kind; q.weight = h.weight; q.life = R.kick.life; q.spin = 0; q.age = 0;
  q.target = t; q.targetId = t ? String(t.id) : ''; h.on = false; dropChain(K, h.serial); K.stats.kicks++; flash(K, 'kick', h.x, h.y, .6, R.flash.kick);
  return true;
}
// A kicked heap's quarry: the nearest boss or world beast within the seek, else the locked target (within it), else the nearest foe.
export function kickTarget(game, x, y) {
  const E = game.enemies || [], seek = R.kick.seek; let boss = null, bd = Infinity, near = null, nd = Infinity;
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (!hittable(e)) continue; const d = Math.hypot(fx(e) - x, fy(e) - y); if (d > seek) continue;
    if ((e.boss || e.worldBeast) && d < bd) { bd = d; boss = e; } if (d < nd) { nd = d; near = e; } }
  if (boss) return boss;
  const lock = typeof game.lockedTarget === 'function' ? game.lockedTarget() : null;
  if (hittable(lock) && Math.hypot(fx(lock) - x, fy(lock) - y) <= seek) return lock;
  return near;
}
const findFoe = (game, id) => { if (!id) return null; const E = game.enemies || []; for (let i = 0; i < E.length; i++) if (String(E[i].id) === id) return E[i]; return null; };

// ---------------------------------------------------------------- the frame
function syncWhere(game, K) { if (K.map === game.map && K.area === game.area) return; K.map = game.map; K.area = game.area; const w = whereOf(game); if (K.where !== w) { const had = K.heaps.some((q) => q.on); clearRemainsField(game); if (had) K.stats.cleared++; K.where = w; } }
export function tickRemains(game, dt, now) {
  const K = game.remains; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0; dt = Math.min(dt, .25);
  syncWhere(game, K); K.clock += dt;
  const on = remainsOn(game), p = game.player;
  for (const q of K.flashes) if (q.life > 0) q.life = Math.max(0, q.life - dt);
  // heaps age and fade; a dodge through one kicks it
  const dodging = on && p && now < (Number(p.dodgeUntil) || 0), cx = p ? p.x + .5 : 0, cy = p ? p.y + .45 : 0;
  const ox = Number.isFinite(K.px) ? K.px : cx, oy = Number.isFinite(K.py) ? K.py : cy; K.px = cx; K.py = cy;
  for (const h of K.heaps) { if (!h.on) continue; h.age += dt; if (h.age >= R.heap.life) { h.on = false; dropChain(K, h.serial); continue; }
    if (dodging && segDist(h.x, h.y, ox, oy, cx, cy) <= R.kick.reach) kickHeap(game, K, h, Number(p.dodgeX) || 0, Number(p.dodgeY) || 1); }
  // marks rise
  for (const m of K.marks) { if (!m.on) continue; m.left -= dt; if (m.left > 0) continue; m.on = false; rise(game, K, m.x, m.y, now); }
  // chain heaps burst by themselves
  for (const c of K.chain) { if (!c.on) continue; c.left -= dt; if (c.left > 0) continue; c.on = false; for (const h of K.heaps) if (h.on && h.serial === c.serial) { burstHeap(game, K, h, 1, now); break; } }
  tickLances(game, K, dt, now); tickKicked(game, K, dt, now);
  if (on) shedBosses(game, K);
}
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy, t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2)) : 0; return Math.hypot(px - ax - vx * t, py - ay - vy * t); }
function rise(game, K, x, y, now, share = R.mark.hit, kind = 'full') {
  K.stats.rises++; flash(K, 'rise', x, y, R.mark.radius, R.flash.rise);
  const base = hitBase(game, now);
  if (base > 0) { const E = game.enemies || [], len = E.length; for (let i = 0; i < len && i < E.length; i++) { const e = E[i]; if (!hittable(e) || Math.hypot(fx(e) - x, fy(e) - y) > R.mark.radius + bodyR(e) * .5) continue; blow(game, e, base * share * corpseScale(game, e), now, R.mark.stun, x, y, 0); } }
  return remainsLay(game, x, y, kind);
}
const STEER = [0, 0];
function turnToward(ax, ay, tx, ty, x, y, turn, dt) { const a = Math.atan2(ay, ax), want = Math.atan2(ty - y, tx - x); let d = want - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const b = a + Math.max(-turn * dt, Math.min(turn * dt, d)); STEER[0] = Math.cos(b); STEER[1] = Math.sin(b); return STEER; }
function tickLances(game, K, dt, now) {
  const L0 = R.lance;
  for (const L of K.lances) { if (!L.on) continue; L.age += dt; L.life -= dt; if (L.life <= 0) { L.on = false; L.target = null; continue; }
    if (L.target && !hittable(L.target)) L.target = null;
    if (!L.target && L.targetId) { const e = findFoe(game, L.targetId); L.target = hittable(e) ? e : null; if (!L.target) L.targetId = ''; }
    if (!L.target) { const e = nearestFoe(game, L.x, L.y, R.kick.seek); if (e) { L.target = e; L.targetId = String(e.id); } }
    L.z = Math.max(0, L0.lift * Math.sin(Math.min(1, L.age / .35) * Math.PI / 2) * (L.target ? Math.max(0, 1 - L.age / 1) : 1));
    if (L.target) { const d = turnToward(L.dx, L.dy, fx(L.target), fy(L.target), L.x, L.y, L.age < .12 ? 2 : L0.turn, dt); L.dx = d[0]; L.dy = d[1]; }
    L.x += L.dx * L0.speed * dt; L.y += L.dy * L0.speed * dt;
    if (L.target && Math.hypot(fx(L.target) - L.x, fy(L.target) - L.y) <= L0.contact + bodyR(L.target) * .5) {
      const base = hitBase(game, now); if (base > 0) blow(game, L.target, base * L.share * corpseScale(game, L.target), now, L0.stun, L.x, L.y, 0);
      K.stats.lanceHits++; L.on = false; L.target = null; }
  }
}
function nearestFoe(game, x, y, within) { const E = game.enemies || []; let best = null, bd = within; for (let i = 0; i < E.length; i++) { const e = E[i]; if (!hittable(e)) continue; const d = Math.hypot(fx(e) - x, fy(e) - y); if (d < bd) { bd = d; best = e; } } return best; }
function tickKicked(game, K, dt, now) {
  const Kk = R.kick;
  for (const q of K.kicked) { if (!q.on) continue; q.age += dt; q.life -= dt; q.spin += dt * 14;
    if (q.target && !hittable(q.target)) q.target = null;
    if (!q.target && q.targetId) { const e = findFoe(game, q.targetId); q.target = hittable(e) ? e : null; if (!q.target) q.targetId = ''; }
    if (q.target) { const sp = Math.max(Kk.speed * .6, Math.hypot(q.vx, q.vy)), d = turnToward(q.vx, q.vy, fx(q.target), fy(q.target), q.x, q.y, Kk.turn, dt); q.vx = d[0] * sp; q.vy = d[1] * sp; }
    else { const k = Math.max(0, 1 - Kk.drag * dt); q.vx *= k; q.vy *= k; }
    q.x += q.vx * dt; q.y += q.vy * dt;
    // two in flight this close merge into one Grave Bomb (the later slot joins the earlier)
    for (const o of K.kicked) { if (o === q || !o.on) continue; if (Math.hypot(o.x - q.x, o.y - q.y) > Kk.merge) continue; if (o.weight + q.weight > R.bomb.maxWeight) continue;
      mergeInto(K, q, o); break; }
    if (!q.on) continue;
    if (q.target && Math.hypot(fx(q.target) - q.x, fy(q.target) - q.y) <= Kk.contact + bodyR(q.target) * .5) { // contact: it bursts (a plain heap at kick.share; a bomb whole)
      const h = remainsLayRaw(K, q.x, q.y, q.kind, q.weight); q.on = false; q.target = null;
      if (h) burstHeap(game, K, h, q.kind === KIND.bomb ? 1 : Kk.share, now); continue; }
    if (q.life <= 0 || (!q.target && Math.hypot(q.vx, q.vy) < .4)) { q.on = false; q.target = null; rest(game, K, q); }
  }
}
function mergeInto(K, q, o) {
  const w = o.weight + q.weight; o.x = (o.x * o.weight + q.x * q.weight) / w; o.y = (o.y * o.weight + q.y * q.weight) / w; o.vx = (o.vx + q.vx) / 2; o.vy = (o.vy + q.vy) / 2;
  o.weight = w; o.kind = KIND.bomb; o.life = Math.max(o.life, q.life); if (!o.target && q.target) { o.target = q.target; o.targetId = q.targetId; }
  q.on = false; q.target = null; K.stats.merges++; flash(K, 'merge', o.x, o.y, .8, R.flash.merge, w);
}
// A heap placed straight into the pool for a burst on contact (no town or area test: it is already in flight here).
function remainsLayRaw(K, x, y, kind, weight) {
  let h = K.heaps[0]; for (const q of K.heaps) { if (!q.on) { h = q; break; } if (q.age > h.age) h = q; }
  if (h.on) dropChain(K, h.serial);
  h.on = true; h.x = x; h.y = y; h.kind = kind; h.weight = kind === KIND.bomb ? weight : 1; h.age = 0; h.depth = 0; h.rested = false; h.own = false; h.serial = ++K.serial; h.seed = (++K.seq * 2.399) % 6.283; return h;
}
// A kicked heap at rest becomes a heap again; one that comes to rest within the merge reach of another kicked one at rest joins it.
function rest(game, K, q) {
  for (const h of K.heaps) { if (!h.on || !h.rested || Math.hypot(h.x - q.x, h.y - q.y) > R.kick.merge) continue; const w = h.weight + q.weight; if (w > R.bomb.maxWeight) continue;
    h.kind = KIND.bomb; h.weight = w; h.age = Math.min(h.age, 0); K.stats.merges++; flash(K, 'merge', h.x, h.y, .8, R.flash.merge, w); return; }
  const h = remainsLay(game, q.x, q.y, KIND_NAME[q.kind], q.weight); if (h) h.rested = true;
}
// A boss or world beast sheds a husk for each `boss.tenth` of its health lost, at most one every `boss.gap` s (bounded: `pools.bosses`).
function shedBosses(game, K) {
  const E = game.enemies || [], p = game.player;
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (!(e.boss || e.worldBeast) || !hittable(e) || !(Number(e.maxHp) > 0) || e.illusion) continue;
    const id = String(e.id), lost = Math.max(0, Math.min(1, 1 - e.hp / e.maxHp)), tenth = Math.floor(lost / R.boss.tenth + 1e-9);
    let b = null, old = null; for (const q of K.bosses) { if (q.id === id) { b = q; break; } if (!old || (old.id && (!q.id || q.seen < old.seen))) old = q; } // its tracker, else an empty one, else the one seen longest ago
    if (!b) { b = old; b.id = id; b.tenth = tenth; b.at = -1e9; } // first seen: what it lost before counts for nothing
    b.seen = K.clock;
    if (tenth > b.tenth && K.clock - b.at >= R.boss.gap) { b.tenth++; b.at = K.clock;
      const a = p ? Math.atan2(p.y - e.y, p.x - e.x) + ((b.tenth * 1.7) % 1.4 - .7) : b.tenth * 2.4, d = bodyR(e) + R.boss.offset;
      if (remainsLay(game, fx(e) + Math.cos(a) * d, fy(e) + Math.sin(a) * d, 'husk')) K.stats.shed++; }
  }
}

// ---------------------------------------------------------------- exact resume (playerRuntime.remains)
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : lo));
export function savedRemains(game) {
  const K = game?.remains; if (!K) return null;
  const heaps = [], marks = [], lances = [], kicked = [], chain = [], bosses = [], win = [];
  for (const h of K.heaps) if (h.on) heaps.push([r3(h.x), r3(h.y), h.kind, h.weight, r3(h.age), h.depth, h.serial, h.rested ? 1 : 0, h.own ? 1 : 0]);
  for (const m of K.marks) if (m.on) marks.push([r3(m.x), r3(m.y), r3(m.left)]);
  for (const L of K.lances) if (L.on) lances.push([r3(L.x), r3(L.y), r3(L.dx), r3(L.dy), r3(L.life), r3(L.share), L.target ? String(L.target.id) : L.targetId, r3(L.age)]);
  for (const q of K.kicked) if (q.on) kicked.push([r3(q.x), r3(q.y), r3(q.vx), r3(q.vy), q.kind, q.weight, r3(q.life), q.target ? String(q.target.id) : q.targetId]);
  for (const c of K.chain) if (c.on) chain.push([c.serial, r3(c.left)]);
  for (const b of K.bosses) if (b.id) bosses.push([b.id, b.tenth, r3(Math.min(1e6, Math.max(-1, K.clock - b.at)))]);
  for (let j = 0; j < K.win.length; j++) { const age = K.clock - K.win[(K.wi + j) % K.win.length]; if (age < R.burst.window.seconds) win.push(r3(age)); } // oldest first
  if (!heaps.length && !marks.length && !lances.length && !kicked.length && !chain.length && !bosses.length && !win.length) return null;
  return { v: 1, where: K.where, heaps, marks, lances, kicked, chain, bosses, win };
}
export function restoreRemains(game, raw) {
  if (game.remains) clearRemains(game);
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
  const K = remainsState(game); K.where = typeof raw.where === 'string' ? raw.where : whereOf(game); K.clock = 0;
  if (K.where !== whereOf(game)) return K; // saved in another area: nothing of it here
  const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []), ok = (a) => Array.isArray(a) && Number.isFinite(Number(a[0])) && Number.isFinite(Number(a[1]));
  let i = 0, top = 0;
  for (const a of list(raw.heaps, R.pools.heaps)) { if (!ok(a)) continue; const h = K.heaps[i++], kind = Math.floor(num(a[2], 1, 3));
    Object.assign(h, { on: true, x: Number(a[0]), y: Number(a[1]), kind, weight: kind === KIND.bomb ? Math.floor(num(a[3], 1, R.bomb.maxWeight)) : 1, age: num(a[4], 0, R.heap.life), depth: Math.floor(num(a[5], 0, R.chain.depth)), serial: Math.floor(num(a[6], 0, 1e9)), rested: a[7] === 1, own: a[8] === 1, seed: (i * 2.399) % 6.283 });
    top = Math.max(top, h.serial); }
  K.serial = top; i = 0;
  for (const a of list(raw.marks, R.pools.marks)) { if (!ok(a)) continue; Object.assign(K.marks[i++], { on: true, x: Number(a[0]), y: Number(a[1]), left: num(a[2], 0, R.mark.rise), max: R.mark.rise }); }
  i = 0;
  for (const a of list(raw.lances, R.pools.lances)) { if (!ok(a)) continue; const dx = num(a[2], -1, 1), dy = num(a[3], -1, 1), m = Math.hypot(dx, dy) > .5 ? 1 : Math.hypot(dx, dy) || 1; // as saved (a broken one is made whole)
    Object.assign(K.lances[i++], { on: true, x: Number(a[0]), y: Number(a[1]), dx: dx / m, dy: dy / m, life: num(a[4], 0, R.lance.life), share: num(a[5], 0, 10), targetId: typeof a[6] === 'string' ? a[6].slice(0, 160) : '', target: null, age: num(a[7], 0, R.lance.life), z: 0 }); }
  i = 0;
  for (const a of list(raw.kicked, R.pools.kicked)) { if (!ok(a)) continue; const kind = Math.floor(num(a[4], 1, 3));
    Object.assign(K.kicked[i++], { on: true, x: Number(a[0]), y: Number(a[1]), vx: num(a[2], -R.kick.speed * 2, R.kick.speed * 2), vy: num(a[3], -R.kick.speed * 2, R.kick.speed * 2), kind, weight: Math.floor(num(a[5], 1, R.bomb.maxWeight)), life: num(a[6], 0, R.kick.life), targetId: typeof a[7] === 'string' ? a[7].slice(0, 160) : '', target: null, spin: 0, age: 0 }); }
  i = 0;
  for (const a of list(raw.chain, R.pools.chain)) { if (!Array.isArray(a)) continue; const serial = Math.floor(num(a[0], 0, 1e9)); if (!K.heaps.some((h) => h.on && h.serial === serial)) continue; Object.assign(K.chain[i++], { on: true, serial, left: num(a[1], 0, R.chain.delay) }); }
  i = 0;
  for (const a of list(raw.bosses, R.pools.bosses)) { if (!Array.isArray(a) || typeof a[0] !== 'string' || !a[0]) continue; Object.assign(K.bosses[i++], { id: a[0].slice(0, 160), tenth: Math.floor(num(a[1], 0, 10)), at: -num(a[2], -1, 1e6), seen: 0 }); }
  i = 0;
  for (const age of list(raw.win, R.burst.window.n)) { K.win[i++] = -num(age, 0, R.burst.window.seconds); } K.wi = i % K.win.length;
  return K;
}
// Heap kind names (views and tests).
export const REMAINS_KINDS = KIND; export const remainsKindName = (k) => KIND_NAME[k] || 'full';
