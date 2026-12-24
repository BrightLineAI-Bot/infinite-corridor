// Reactive dungeon floors (Tim, 2026-12-24, of a turning crossing's floor: "a really interesting floor that lights up after you
// kill things on it... super cool, love it. We can include more stuff like this"). Two floors that answer the fight, each a rare
// crossing of its own, pinned on its first generation and laid over the crossing as loaded, so nothing it generated moves:
//
// - A kindling floor (KINDLING): dark veins run through the stone. Each foe slain lights the veins round where it fell, and the
//   light stays. When enough of the crossing's foes have fallen (`share` of those it held when first entered, `min` to `max`),
//   the hearth deep in it kindles: the light runs out through every vein from the hearth, and the coffer on it opens.
// - Rune wells (RUNE_WELLS): two or three rune circles in the floor. A foe slain within `catch` of a well charges it; at
//   `charges` it releases a pulse that strikes every foe near it and steadies the Wayfarer, then rests and can charge again.
//   Each well's first release leaves a small find, once.
//
// Version-pinned (DUNGEON_FLOORS.version): only crossings first generated from this version on are rolled (`floorsVersion`,
// `floorFeature` on the history); a history from before has neither and never gains them, and the map as generated is byte for
// byte the map without them (the plan is kept off the map's data, made at load). Those crossings also roll a turning crossing
// a little more often (`turningRate`). Saves stay at schema 14, additive: save.dungeonFloors = { v, sites: { [crossingId]: site } }.
// Bounded: one flood a map, one byte and one float a tile, a fixed pulse pool, marks capped at `maxMarks`.
import { hashSeed, rng } from './random.ts';

export const DUNGEON_FLOORS = Object.freeze({
  version: 1, stream: 'dungeon-floors:v1',
  // per eligible crossing first generated from this version on, one draw: a kindling floor below `kindle`, rune wells below
  // `kindle + wells`, else neither (and never on a turning crossing, which rolls first)
  rate: Object.freeze({ kindle: 1 / 10, wells: 1 / 10 }),
  // TURNING's roll on those same crossings (treasure-annex-state.ts TURNING.rate, 1/12, stays the rate of every crossing before)
  turningRate: 1 / 8,
  walk: Object.freeze({ climb: 1, drop: 2 }), // a step the solver walks (game.ts ANNEX_WALK)
  entryClear: 5, // no hearth or well within this many steps of the way in
  open: 4, // of a hearth's or a well's eight neighbours, at least this many walkable
});
export const KINDLING = Object.freeze({
  version: 1,
  need: Object.freeze({ share: .6, min: 3, max: 8 }), // the fallen it wants, from the foes the crossing held when first entered
  radius: 3, // steps of floor a kill lights round where it fell
  maxMarks: 24,
  veinShare: .62, // the share of floor tiles a vein crosses
  spreadMs: 110, // per step, the light running out from a kill (reduced motion: at once)
  waveMs: 45, // per step, the light running out from the hearth when it kindles
  flareMs: 500,
  hearth: Object.freeze({ depth: Object.freeze([.45, .85]) }), // its spot: that share of the way in (the most open there)
  pay: Object.freeze({ items: 2, cinderIron: 3, lumenDust: 2, tierStep: 10, tierItems: 2 }), // an item more each tierStep ladder tiers, up to tierItems
  paint: Object.freeze({ vein: '#2a1710', crack: '#4a2618', ember: '#ff8a3c', glow: '#ffb466', core: '#fff1cc', ring: '#6b3a22' }),
  messages: Object.freeze({
    first: 'Where it fell, the veins in the floor take its light.',
    step: 'The floor takes the light of the fallen',
    kindled: 'The hearth kindles. Light runs through every vein of the floor, and the coffer on the hearth stands open.',
    cold: 'The coffer is cold. The hearth wants the light of the fallen',
    opened: 'The coffer on the hearth', empty: 'The coffer is empty, the hearth still warm.',
  }),
});
export const RUNE_WELLS = Object.freeze({
  version: 1,
  count: Object.freeze([2, 3]), gap: 6, catch: 2.6, charges: 3,
  pulse: Object.freeze({ radius: 4.2, share: .35, bossShare: .08, heal: .06, stun: .6, ms: 650, restMs: 4000, pool: 6 }),
  bounty: Object.freeze({ cinderIron: 1, lumenDust: 1 }),
  paint: Object.freeze({ rune: '#6f86ff', lit: '#7fe6ff', core: '#f4fbff', faint: '#10163a', edge: '#0b1030' }),
  messages: Object.freeze({
    charge: 'The rune well drinks the fallen',
    release: 'The rune well releases its pulse!',
    first: 'Something settles in the rune well as it empties: a little cinder iron and lumen dust.',
  }),
});
export const FLOOR_KINDS = Object.freeze(['kindle', 'wells']);

const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const whole = (v, max = 1e6) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
// ---------------------------------------------------------------- the save (schema 14, additive)
// sites[id] = kindling { k: 'kindle', need, n, ids: [foe ids counted], m: [x, y, ...], kindled?: 1, paid?: 1 }
//           | wells { k: 'wells', c: [charges per well], paid: [0|1 per well] }; unknown fields are kept.
export function ensureDungeonFloors(save) {
  if (!save || typeof save !== 'object') return null;
  const D = plain(save.dungeonFloors) ? save.dungeonFloors : {}, sites = plain(D.sites) ? D.sites : {}, out = {};
  for (const id of Object.keys(sites)) { const r = sites[id]; if (!plain(r) || !FLOOR_KINDS.includes(r.k)) continue; const q = { ...r };
    if (q.k === 'kindle') { q.need = Math.max(0, whole(q.need, KINDLING.need.max)); q.n = whole(q.n, 999);
      q.ids = Array.isArray(q.ids) ? q.ids.filter((x) => typeof x === 'string').slice(0, KINDLING.maxMarks) : [];
      const m = Array.isArray(q.m) ? q.m.slice(0, KINDLING.maxMarks * 2).map((v) => whole(v, 4096)) : []; q.m = m.length % 2 ? m.slice(0, -1) : m;
      if (q.kindled) q.kindled = 1; else delete q.kindled; if (q.paid) q.paid = 1; else delete q.paid; }
    else { q.c = Array.isArray(q.c) ? q.c.slice(0, RUNE_WELLS.count[1]).map((v) => whole(v, RUNE_WELLS.charges)) : [];
      q.paid = Array.isArray(q.paid) ? q.paid.slice(0, RUNE_WELLS.count[1]).map((v) => (v ? 1 : 0)) : []; }
    out[id] = q; }
  save.dungeonFloors = { ...D, v: DUNGEON_FLOORS.version, sites: out }; return save.dungeonFloors;
}
export const floorSite = (save, id) => save?.dungeonFloors?.sites?.[id] || null;

// ---------------------------------------------------------------- the roll (generatePinnedDungeon; first generation only)
export const floorEligible = (id, history) => String(id).startsWith('dungeon:') && !String(id).includes(':deep-v') && !/:canopy$/.test(String(id)) && !history?.deepAnnex && !history?.mire && !history?.dream && !history?.horde;
// A turning crossing's roll on a crossing pinned `floorsVersion` (the same draw as TURNING's, against the higher rate).
export const floorTurningRate = (history, legacy) => (history?.floorsVersion >= 1 ? DUNGEON_FLOORS.turningRate : legacy);
export function floorRoll(seed, id) {
  const u = rng(`${seed}:${DUNGEON_FLOORS.stream}:roll:${id}`)(), R = DUNGEON_FLOORS.rate;
  return u < R.kindle ? 'kindle' : u < R.kindle + R.wells ? 'wells' : 0;
}
const h01 = (seed, id, k) => (hashSeed(`${seed}:${DUNGEON_FLOORS.stream}:${id}:${k}`) % 100000) / 100000;
export const veinAt = (i, salt) => ((Math.imul(i + 1, 2654435761) ^ salt) >>> 0) % 1000 < KINDLING.veinShare * 1000;

// ---------------------------------------------------------------- the plan (pure over the map as loaded)
const blockedOrDeadly = (t, lethal) => !t || t.blocked || t.chasm || t.pit || t.hole || lethal.has(t.kind);
// The walking field: steps from the way in for every tile she can walk to over open, safe ground (base movement: no swimming,
// no robot). -1 elsewhere. `sideWalled` and `lethal` come from landscape.ts (passed in so this module stays free of it).
export function floorField(map, lethal, sideWalled) {
  const T = map?.tiles, W = map?.width || 0, H = W ? Math.floor((T?.length || 0) / W) : 0; if (!T || !W) return null;
  const e = (map.objects || []).find((o) => o?.kind === 'exit') || map.entry; if (!e) return null;
  const dist = new Int32Array(W * H).fill(-1), start = Math.floor(e.y) * W + Math.floor(e.x); if (blockedOrDeadly(T[start], lethal)) return null;
  const q = new Int32Array(W * H); let head = 0, tail = 0; q[tail++] = start; dist[start] = 0; let far = 0; const Wk = DUNGEON_FLOORS.walk;
  while (head < tail) { const i = q[head++], x = i % W, y = (i - x) / W; if (dist[i] > far) far = dist[i];
    for (let k = 0; k < 4; k++) { const dx = k === 0 ? 1 : k === 1 ? -1 : 0, dy = k === 2 ? 1 : k === 3 ? -1 : 0, nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx; if (dist[j] >= 0 || blockedOrDeadly(T[j], lethal)) continue; const rise = (Number(T[j].elev) || 0) - (Number(T[i].elev) || 0);
      if (rise > Wk.climb || -rise > Wk.drop || (sideWalled && sideWalled(T[i], T[j], dx, dy))) continue; dist[j] = dist[i] + 1; q[tail++] = j; } }
  return { W, H, dist, far, start };
}
// Open floor round a tile: how many of its eight neighbours she can walk to.
// (on the tile's own level: a rune or a hearth is laid on level floor, never across a step)
const openNear = (F, T, x, y) => { let n = 0; const e = Number(T[y * F.W + x]?.elev) || 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy, j = Y * F.W + X; if (X >= 0 && Y >= 0 && X < F.W && Y < F.H && F.dist[j] >= 0 && (Number(T[j]?.elev) || 0) === e) n++; } return n; };
// Plans a crossing's floor: { kind, id, salt, hearth?, wells? } or null. `occupied(x, y)`: an object or creature lies there.
// Only tiles the walking field reaches are taken (so the hearth's coffer and every well can be walked to from the way in), at
// least `entryClear` steps in, with `open` of their eight neighbours walkable; the hearth takes the most open of its band.
export function planDungeonFloor(map, seed, id, kind, F, occupied = () => false) {
  if (!F || !FLOOR_KINDS.includes(kind)) return null;
  const salt = hashSeed(`${seed}:${DUNGEON_FLOORS.stream}:salt:${id}`) | 0, cand = [], openOf = new Map();
  for (let i = 0; i < F.dist.length; i++) { const d = F.dist[i]; if (d < DUNGEON_FLOORS.entryClear) continue; const x = i % F.W, y = (i - x) / F.W, n = openNear(F, map.tiles, x, y);
    if (n < DUNGEON_FLOORS.open || occupied(x, y)) continue; cand.push(i); openOf.set(i, n); }
  if (!cand.length) return null;
  if (kind === 'kindle') {
    const [lo, hi] = KINDLING.hearth.depth, band = cand.filter((i) => F.dist[i] >= lo * F.far && F.dist[i] <= hi * F.far), wide = band.length ? band : cand;
    const most = Math.max(...wide.map((i) => openOf.get(i))), pool = wide.filter((i) => openOf.get(i) === most);
    const i = pool[Math.floor(h01(seed, id, 'hearth') * pool.length)]; return Object.freeze({ kind, v: KINDLING.version, id, salt, hearth: Object.freeze({ x: i % F.W, y: (i - i % F.W) / F.W }) });
  }
  const R = RUNE_WELLS, want = R.count[0] + Math.floor(h01(seed, id, 'count') * (R.count[1] - R.count[0] + 1)), wells = [];
  const order = cand.map((i, n) => [h01(seed, id, `w${n}`), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, i] of order) { if (wells.length >= want) break; const x = i % F.W, y = (i - x) / F.W; if (wells.some((w) => Math.hypot(w.x - x, w.y - y) < R.gap)) continue; wells.push(Object.freeze({ x, y })); }
  return wells.length ? Object.freeze({ kind, v: R.version, id, salt, wells: Object.freeze(wells) }) : null;
}

// ---------------------------------------------------------------- the play (game.ts: arrival, kills, the tick, the coffer)
// Runtime, on the map (never saved, never enumerable): map._floor = { plan, F, litAt (Float64Array, ms each tile's light arrives;
// Infinity unlit), pulses (fixed pool), rest (per well, ms) }.
const UNLIT = Infinity, LONG_AGO = -1e15;
function lightFrom(R, x0, y0, t0, steps, msPer) { // a bounded flood: tiles within `steps` of (x0, y0), lit from t0 by their distance
  const F = R.F, W = F.W, s = y0 * W + x0; if (s < 0 || s >= F.dist.length || F.dist[s] < 0) return 0;
  const q = R.q, seen = R.seen, mark = ++R.stamp; let head = 0, tail = 0, n = 0; q[tail] = s; R.qd[tail++] = 0; seen[s] = mark;
  while (head < tail) { const i = q[head], d = R.qd[head++], at = t0 + d * msPer; if (at < R.litAt[i]) { R.litAt[i] = at; n++; } if (d >= steps) continue; const x = i % W, y = (i - x) / W;
    for (let k = 0; k < 4; k++) { const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0); if (nx < 0 || ny < 0 || nx >= W || ny >= F.H) continue; const j = ny * W + nx;
      if (seen[j] === mark || F.dist[j] < 0) continue; seen[j] = mark; q[tail] = j; R.qd[tail++] = d + 1; } }
  return n;
}
function lightAll(R, from, t0, msPer) { const F = R.F, W = F.W; const D = floorField({ tiles: R.tiles, width: W, entry: from, objects: [] }, R.lethal, R.sideWalled); // the wave: by steps from the hearth
  for (let i = 0; i < F.dist.length; i++) if (F.dist[i] >= 0) { const d = D && D.dist[i] >= 0 ? D.dist[i] : 0, at = t0 + d * msPer; if (at < R.litAt[i]) R.litAt[i] = at; } }
// a creature's x, y: its tile's corner (drawn at x + .5)
const nearestFloor = (F, x, y) => { const gx = Math.floor(x + .5), gy = Math.floor(y + .5); for (let r = 0; r <= 2; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = gx + dx, Y = gy + dy; if (X >= 0 && Y >= 0 && X < F.W && Y < F.H && F.dist[Y * F.W + X] >= 0) return { x: X, y: Y }; } return null; };
const counts = (e) => !!e && !e.summonedBy && !e.illusion && !e.astralCompanionOf && !e.astralAllyOf && !e.friendly && !e.ambient && !e.noRewards && !e.respawned && !(e.kind === 'npc' || e.kind === 'militia' || e.skirmishFriendly || e.nonHostilePerson);
// Lays the floor on arrival (game.ts loadArea, after the annex): the plan, the site record (its `need` pinned at the first
// arrival), the coffer, and the light of kills already counted.
export function dungeonFloorsArrive(g, { lethal, sideWalled, now = 0 } = {}) {
  const map = g?.map; if (!map || g.area !== 'dungeon') return null;
  const id = g.areaId?.(), h = g.save?.consequences?.dungeons?.[id], kind = h?.floorFeature;
  if (map._floor && map._floor.plan?.id === id) return map._floor;
  if (!FLOOR_KINDS.includes(kind) || map.multiLevel || map.arena || map.building) return null;
  const F = floorField(map, lethal, sideWalled); if (!F) return null;
  const objs = map.objects || [], foes = g.enemies || [], occupied = (x, y) => objs.some((o) => Math.abs(o.x - x) < 1.6 && Math.abs(o.y - y) < 1.6) || (map.enemySpawns || []).some((e) => Math.abs(e.x - x) < 1.2 && Math.abs(e.y - y) < 1.2);
  const plan = planDungeonFloor(map, g.save.seed, id, kind, F, occupied); if (!plan) return null;
  ensureDungeonFloors(g.save); const sites = g.save.dungeonFloors.sites; let site = sites[id];
  if (!site || site.k !== kind) { site = sites[id] = kind === 'kindle' ? { k: 'kindle', need: Math.min(KINDLING.need.max, Math.max(Math.min(KINDLING.need.min, foes.filter((e) => counts(e) && !e.dead).length), Math.ceil(KINDLING.need.share * foes.filter((e) => counts(e) && !e.dead).length))), n: 0, ids: [], m: [] } : { k: 'wells', c: plan.wells.map(() => 0), paid: plan.wells.map(() => 0) };
    if (kind === 'kindle' && site.need <= 0) site.kindled = 1; }
  const N = F.dist.length, R = { plan, F, tiles: map.tiles, lethal, sideWalled, litAt: new Float64Array(N).fill(UNLIT), q: new Int32Array(N), qd: new Int32Array(N), seen: new Uint32Array(N), stamp: 0,
    pulses: new Float64Array(RUNE_WELLS.pulse.pool * 3).fill(LONG_AGO), pulseNext: 0, rest: new Float64Array(plan.wells ? plan.wells.length : 0), pending: -1, cofferId: null };
  if (kind === 'kindle') {
    for (let k = 0; k + 1 < site.m.length; k += 2) lightFrom(R, site.m[k], site.m[k + 1], LONG_AGO, KINDLING.radius, 0);
    if (site.kindled) lightAll(R, plan.hearth, LONG_AGO, 0);
    const cid = `${id}:kindled-coffer`; R.cofferId = cid;
    const was = objs.find((o) => o.id === cid), state = site.paid ? 'used' : site.kindled ? 'closed' : 'sealed', actions = site.paid ? [] : ['open']; // its state is the site's, whatever an area snapshot kept
    if (was) Object.assign(was, { state, actions, x: plan.hearth.x, y: plan.hearth.y }); else objs.push({ id: cid, kind: 'chest', name: 'Hearth coffer', floorCache: true, x: plan.hearth.x, y: plan.hearth.y, state, actions });
  }
  Object.defineProperty(map, '_floor', { value: R, configurable: true, enumerable: false, writable: true });
  return R;
}
// A floor's line: said after the kill's own lines (the loot), as a glyph's notice is (game.ts: glyphNotice), unless one waits.
const say = (g, text) => { g.message = text; };
const sayAfter = (g, text) => { if (!g.glyphNotice) g.glyphNotice = text; };
// A foe fallen (game.ts defeatEnemy). Returns what changed: 'lit', 'kindled', 'charged' or null.
export function dungeonFloorKill(g, e, now = 0) {
  const R = g?.map?._floor; if (!R || !counts(e)) return null; const site = floorSite(g.save, R.plan.id); if (!site) return null;
  if (R.plan.kind === 'kindle') {
    if (site.kindled || site.ids.includes(String(e.id)) || site.ids.length >= KINDLING.maxMarks) return null;
    const at = nearestFloor(R.F, e.x, e.y); site.ids.push(String(e.id)); site.n = (site.n | 0) + 1; if (at) { site.m.push(at.x, at.y); lightFrom(R, at.x, at.y, now, KINDLING.radius, quiet(g) ? 0 : KINDLING.spreadMs); }
    if (site.n >= site.need) { site.kindled = 1; lightAll(R, R.plan.hearth, now, quiet(g) ? 0 : KINDLING.waveMs); const c = (g.map.objects || []).find((o) => o.id === R.cofferId); if (c && c.state === 'sealed') { c.state = 'closed'; c.actions = ['open']; }
      g.glyphNotice = KINDLING.messages.kindled; (g.questNotices ||= []).push({ title: 'THE HEARTH KINDLES', detail: 'its coffer stands open', kind: 'discovery' }); return 'kindled'; }
    sayAfter(g, site.n === 1 ? `${KINDLING.messages.first} (${site.n}/${site.need})` : `${KINDLING.messages.step} (${site.n}/${site.need}).`); return 'lit';
  }
  const W = R.plan.wells; let best = -1, bd = RUNE_WELLS.catch;
  for (let k = 0; k < W.length; k++) { const d = Math.hypot(e.x - W[k].x, e.y - W[k].y); if (d <= bd && !(R.rest[k] > now) && R.pending !== k) { bd = d; best = k; } }
  if (best < 0) return null;
  site.c[best] = Math.min(RUNE_WELLS.charges, (site.c[best] | 0) + 1);
  if (site.c[best] >= RUNE_WELLS.charges) { if (R.pending < 0) R.pending = best; } else sayAfter(g, `${RUNE_WELLS.messages.charge} (${site.c[best]}/${RUNE_WELLS.charges}).`);
  return 'charged';
}
const quiet = (g) => !!(g?.presentation?.reduceMotion || g?.presentation?.safeMode);
// Each frame in a crossing with such a floor (game.ts update): a full well releases its pulse here, outside the kill that filled
// it (a pulse's own kills may charge another well, which releases on a later frame).
export function dungeonFloorsTick(g, now = 0) {
  const R = g?.map?._floor; if (!R || R.plan.kind !== 'wells') return false;
  const site = floorSite(g.save, R.plan.id); if (!site) return false;
  if (R.pending < 0) { for (let k = 0; k < site.c.length; k++) if (site.c[k] >= RUNE_WELLS.charges && !(R.rest[k] > now)) { R.pending = k; break; } if (R.pending < 0) return false; } // a full well saved mid-release
  const k = R.pending, w = R.plan.wells[k], P = RUNE_WELLS.pulse; R.pending = -1; site.c[k] = 0; R.rest[k] = now + P.restMs;
  const j = R.pulseNext; R.pulses[j * 3] = w.x; R.pulses[j * 3 + 1] = w.y; R.pulses[j * 3 + 2] = now; R.pulseNext = (j + 1) % P.pool;
  const foes = g.enemies || [], cx = w.x, cy = w.y, hit = [];
  for (let n = 0; n < foes.length; n++) { const e = foes[n]; if (!e || e.dead || !(e.hp > 0) || e.untargetable || e.hidden || e.ambient || e.friendly || e.astralAllyOf || e.astralCompanionOf || e.passiveBehavior || e.kind === 'npc' || e.kind === 'militia' || e.skirmishFriendly || e.nonHostilePerson) continue; if (Math.hypot(e.x - cx, e.y - cy) <= P.radius) hit.push(e); }
  for (const e of hit) { const share = e.boss || e.eliteId || String(e.id).endsWith(':guardian') ? P.bossShare : P.share, amount = Math.max(1, Math.round((Number(e.maxHp) || Number(e.hp) || 1) * share));
    if (typeof g.asceticBlast === 'function') g.asceticBlast(e, amount, now); else { e.hp -= amount; if (e.hp <= 0 && !e.dead) { e.dead = true; g.defeatEnemy?.(e); } }
    if (!e.dead && !(e.boss || e.eliteId)) e.hitStun = Math.max(e.hitStun || 0, P.stun); }
  const p = g.player; if (p && Math.hypot(p.x - cx, p.y - cy) <= P.radius) { const max = Number(g.save.maxHp) || Number(p.hp) || 0; p.hp = Math.min(max, (Number(p.hp) || 0) + Math.round(max * P.heal)); }
  let text = RUNE_WELLS.messages.release;
  if (!site.paid[k]) { site.paid[k] = 1; const m = (g.save.materials ||= {}), B = RUNE_WELLS.bounty; m.cinderIron = (Number(m.cinderIron) || 0) + B.cinderIron; m.lumenDust = (Number(m.lumenDust) || 0) + B.lumenDust; text = `${text} ${RUNE_WELLS.messages.first}`; }
  say(g, text); g.rumbleCue?.('pulse'); return true;
}
// The pay of a kindled coffer: items by the crossing's ladder tier (deeper, more).
export const cofferPay = (tier) => { const P = KINDLING.pay; return { items: P.items + Math.min(P.tierItems, Math.floor(Math.max(0, Number(tier) || 0) / P.tierStep)), cinderIron: P.cinderIron, lumenDust: P.lumenDust }; };
// Act on the hearth's coffer (game.ts interact). Pays once; a death or a reload never pays it again.
export function openDungeonFloorCoffer(g, o) {
  const R = g?.map?._floor, site = R ? floorSite(g.save, R.plan.id) : null;
  if (!R || !site || site.k !== 'kindle') return { ok: false, message: (g.message = 'Nothing nearby responds.') };
  if (site.paid || o.state === 'used') { Object.assign(o, { state: 'used', actions: [] }); return { ok: false, message: (g.message = KINDLING.messages.empty) }; }
  if (!site.kindled) { const left = Math.max(1, site.need - site.n); return { ok: false, sealed: true, message: (g.message = `${KINDLING.messages.cold}: ${left} more.`) }; }
  site.paid = 1; Object.assign(o, { state: 'used', actions: [] });
  const tier = g.save.consequences?.dungeons?.[R.plan.id]?.ladder?.tier, pay = cofferPay(tier), m = (g.save.materials ||= {});
  for (let i = 0; i < pay.items; i++) g.obtainDrop?.(`kindled-coffer:${R.plan.id}`);
  m.cinderIron = (Number(m.cinderIron) || 0) + pay.cinderIron; m.lumenDust = (Number(m.lumenDust) || 0) + pay.lumenDust;
  g.message = `${KINDLING.messages.opened}: ${pay.items} finds, ${pay.cinderIron} cinder iron and ${pay.lumenDust} lumen dust.`;
  g.stampCachePickupVisual?.('chest'); return { ok: true, message: g.message, pay };
}
