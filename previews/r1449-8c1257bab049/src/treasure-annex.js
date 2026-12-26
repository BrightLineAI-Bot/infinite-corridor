// Treasure annexes (Tim, 2026-12-09; docs/treasure-annex-design.md): a shrine room behind a crossing's wall, left by those who came
// before. The crossing is generated and played exactly as before. The annex is planned over solid wall only (it can only add ground,
// never take it away), wakes when the Wayfarer reaches its threshold partway in, and holds one treasured item, given once.
// Nothing points to it before it is found (Tim: exploration first; no lead, tracker or quest step).
//
// Pure rules over a map and the save. game.ts pins the roll on a crossing's history (`treasureAnnex`, set only on its first
// generation), plans the annex over the generated map (planTreasureAnnex, the same on every load) and calls the hooks below
// (treasureAnnexArrive as an area finishes loading, treasureAnnexTick each frame, treasureAnnexAct on Act). The renderer draws it
// (treasure-annex-render.ts).
import { hashSeed, rng } from './random.js?v=r1449-8c1257bab049';
import { findRecord, findObjectFor } from './relic-hunter.js?v=r1449-8c1257bab049'; // phase 2: a relic kept as the annex's prize
import { LETHAL_KINDS } from './landscape.js?v=r1449-8c1257bab049';
import { generateItem } from './items.js?v=r1449-8c1257bab049';
import { ownedV0 } from './progression.js?v=r1449-8c1257bab049';
import { nextFromPool, grantWorld } from './world-finds.js?v=r1449-8c1257bab049';
import { discoveryForLevel, applyDungeonDiscovery, dungeonChunkId } from './dungeon-framework.js?v=r1449-8c1257bab049';
import { TREASURE_ANNEX, ANNEX_STAGES, BLOOM, ensureTreasureAnnexes, annexSite, TURNING, turningLevel, turningHash, turningGilt, NECRO_GATE, EYE_WALL, ANNEX_CUES } from './treasure-annex-state.js?v=r1449-8c1257bab049';
export { TREASURE_ANNEX, ANNEX_STAGES, BLOOM, ensureTreasureAnnexes, annexSite, TURNING, turningLevel, turningHash, turningGilt, NECRO_GATE, EYE_WALL, ANNEX_CUES };

// What the altar keeps (ANNEX_TREASURE.forms: the loot and gift forms only; the one-time world finds keep their own finds). The
// piece is relic tier at the Wayfarer's level plus `power`; its affixes are rolled at `affixLevel` (relic grade).
export const ANNEX_TREASURE = Object.freeze({
  power: 3, affixLevel: 20, tries: 64,
  forms: Object.freeze([
    ['cinder-pike', 'Cinder Pike', 'reach', 'primary'], ['verge-cleaver', 'Verge Cleaver', 'impact', 'primary'], ['fourfold-daggers', 'Fourfold Daggers', 'paired', 'primary'],
    ['quandrix-staff', 'Quandrix Staff', 'arcane', 'primary'], ['iron-fists', 'Iron Fists', 'brawler', 'primary'],
    ['spark-coil', 'Spark Coil', 'focus', 'secondary'], ['lumen-spindle', 'Lumen Spindle', 'focus', 'secondary'], ['needle-caster', 'Needle Caster', 'quick', 'secondary'],
    ['rift-bombard', 'Rift Bombard', 'blast', 'secondary'], ['hammerfall', 'Hammerfall', 'brawler', 'secondary'], ['great-sweep', 'Great Sweep', 'brawler', 'secondary'],
    ['aether-orrery', 'Aether Orrery', 'orrery', 'secondary'],
  ].map(([key, name, property, slot]) => Object.freeze({ key, name, property, slot }))),
});
// One inscription a shrine (docs/narrative-bible.md: quiet, grave, uncertain, never an explanation).
export const INSCRIPTIONS = Object.freeze([
  'We set it down where the wall was thinnest. It was lighter here.',
  'Left for no one. If you can read this, you are no one too.',
  'Three of us carried it this far. The fourth was the Corridor.',
  'It remembers a hand. Not yours. It will learn yours.',
  'Do not thank us. We did not choose to stop here.',
  'The stone forgot it was stone, so we taught it to be a room.',
  'Kept, not hidden. The difference is whoever comes.',
  'The lamps were lit for whoever came after. You are after.',
]);
export const ANNEX_KINDS = Object.freeze(['annexWall', 'annexRelief', 'annexArch', 'annexGate', 'annexFloor', 'annexDais', 'annexStatue', 'annexLantern', 'annexVoid', 'annexBridge', 'annexPillar', 'annexMazeWall', 'annexSill']);
// ---------------------------------------------------------------- selection (pinned on the crossing's history)
// Whether a crossing's history may hold an annex: an ordinary crossing first generated now (game.ts passes `ordinary`), not a
// Starfield annex floor, a Poison Crypt, a Sleeper's Hall, the canopy's crossing or a horde.
export const annexEligible = (id, history) => String(id).startsWith('dungeon:') && !String(id).includes(':deep-v') && !/:canopy$/.test(String(id)) && !history?.deepAnnex && !history?.mire && !history?.dream && !history?.horde;
// Eligible crossings since the last that held an annex, read from the pinned histories alone (generation writes nothing else).
export function annexMisses(save) {
  let n = 0; for (const h of Object.values(save?.consequences?.dungeons || {})) { const v = h?.treasureAnnex; if (v === 0) n++; else if (v >= 1) n = 0; } return n;
}
export const annexChance = (misses) => { const R = TREASURE_ANNEX.rate; return Math.min(R.cap, R.base + R.step * Math.max(0, misses)); };
export const annexRoll = (seed, id, misses) => rng(`${seed}:${TREASURE_ANNEX.stream}:roll:${id}`)() < annexChance(misses);
// Turning crossings (TURNING): a flat roll of their own, made before the annex's, on crossings first generated from this version on.
export const turningRoll = (seed, id) => rng(`${seed}:${TURNING.stream}:roll:${id}`)() < TURNING.rate;
// Eye walls (EYE_WALL): an annex first rolled from this version on draws its entry once, seeded per crossing (true: an eye wall).
export const eyeRoll = (seed, id) => rng(`${seed}:${EYE_WALL.stream}:entry:${id}`)() < EYE_WALL.share;

// ---------------------------------------------------------------- planning (pure; the same plan for the same map every load)
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const NOT_SOLID = /water|lava|abyss|void|chasm|sea|river|canyon|gate|Gate|bridge|hole|pit|star/i;
const standable = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.hole;
const PLANS = new Map(); // a few plans kept (the same crossing loads again and again); at most 8
function typeOrder(seed, id) {
  const T = TREASURE_ANNEX.types, keys = Object.keys(T), total = keys.reduce((n, k) => n + T[k].weight, 0);
  let r = rng(`${seed}:${TREASURE_ANNEX.stream}:type:${id}`)() * total, first = keys[keys.length - 1];
  for (const k of keys) { r -= T[k].weight; if (r < 0) { first = k; break; } }
  return [first, ...keys.filter((k) => k !== first).sort((a, b) => hashSeed(`${seed}:${id}:${a}`) - hashSeed(`${seed}:${id}:${b}`))];
}
// The local layout of an approach type: a grid of codes over a ∈ [-half-1, half+1] (columns) and d ∈ [0, depth-1] (rows).
// Codes: W wall, R relief wall, A arch (open), G gate, F floor, D dais, S statue, L lantern, V void, B bridge, P pillar, M maze wall.
function layout(type, seed, id) {
  const T = TREASURE_ANNEX, A = T.types[type].approach, H = T.half, depth = A + T.shrine + 3, width = 2 * H + 3, r = rng(`${seed}:${T.stream}:layout:${id}`);
  const grid = Array.from({ length: depth }, () => new Array(width).fill('W')), set = (a, d, c) => { grid[d][a + H + 1] = c; }, get = (a, d) => grid[d][a + H + 1];
  set(0, 0, 'A');
  const veil = A + 1, back = depth - 1, shrine0 = veil + 1;
  for (let d = shrine0; d < back; d++) { for (let a = -H; a <= H; a++) set(a, d, 'F'); set(-H - 1, d, 'R'); set(H + 1, d, 'R'); }
  set(-H, shrine0, 'L'); set(H, shrine0, 'L'); set(-2, back - 1, 'S'); set(2, back - 1, 'S'); set(0, back - 1, 'D');
  const lamps = []; let gate = 0;
  if (type === 'lamps') {
    for (let d = 1; d <= A; d++) for (let a = -H; a <= H; a++) set(a, d, 'F');
    const corners = [[-H, 1], [H, 1], [-H, A], [H, A]], skip = Math.floor(r() * 4), use = corners.filter((_, k) => k !== skip);
    const order = [1, 2, 3]; for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    use.forEach(([a, d], k) => lamps.push({ a, d, order: order[k] }));
    set(0, veil, 'G');
  } else if (type === 'walkway') {
    for (let d = 1; d <= A; d++) for (let a = -H; a <= H; a++) set(a, d, 'V');
    const s = r() < .5 ? 1 : -1, run = (a0, a1, d) => { for (let a = Math.min(a0, a1); a <= Math.max(a0, a1); a++) set(a, d, 'B'); }, drop = (a, d0, d1) => { for (let d = d0; d <= d1; d++) set(a, d, 'B'); };
    run(0, H * s, 1); drop(H * s, 1, 3); run(H * s, -H * s, 3); drop(-H * s, 3, 5); run(-H * s, 0, 5); drop(0, 5, A);
    set(-H * s, 1, 'P'); set(H * s, 5, 'P'); if (get(-1 * s, 2) === 'V') set(-1 * s, 2, 'P');
    set(0, veil, 'A');
  } else {
    for (let d = 1; d <= A; d++) for (let a = -H; a <= H; a++) set(a, d, 'M');
    const cols = [-2, 0, 2], rows = [1, 3, 5, 7].filter((d) => d <= A), seen = new Set(), key = (c, q) => c * 16 + q, stack = [[1, 0]];
    set(0, 1, 'F'); seen.add(key(1, 0));
    while (stack.length) {
      const [c, q] = stack[stack.length - 1], next = [[c + 1, q], [c - 1, q], [c, q + 1], [c, q - 1]].filter(([x, y]) => x >= 0 && y >= 0 && x < cols.length && y < rows.length && !seen.has(key(x, y)));
      if (!next.length) { stack.pop(); continue; }
      const [x, y] = next[Math.floor(r() * next.length)]; seen.add(key(x, y)); set(cols[x], rows[y], 'F'); set((cols[c] + cols[x]) / 2, (rows[q] + rows[y]) / 2, 'F'); stack.push([x, y]);
    }
    // the way out: the last row's cell farthest from the way in, by the maze's own path
    const dist = new Map([[key(1, 0), 0]]), queue = [[1, 0]];
    while (queue.length) { const [c, q] = queue.shift(); for (const [x, y] of [[c + 1, q], [c - 1, q], [c, q + 1], [c, q - 1]]) { if (x < 0 || y < 0 || x >= cols.length || y >= rows.length || dist.has(key(x, y)) || get((cols[c] + cols[x]) / 2, (rows[q] + rows[y]) / 2) !== 'F') continue; dist.set(key(x, y), dist.get(key(c, q)) + 1); queue.push([x, y]); } }
    let best = 1; for (let c = 0; c < cols.length; c++) if ((dist.get(key(c, rows.length - 1)) ?? -1) > (dist.get(key(best, rows.length - 1)) ?? -1)) best = c;
    gate = cols[best]; for (let d = rows[rows.length - 1] + 1; d < veil; d++) set(gate, d, 'F');
    set(gate, veil, 'A');
    if (gate) { set(gate, shrine0, 'F'); set(gate, shrine0 + 1, 'L'); } // a way out at the side: its lantern stands one row in, never across the arch
  }
  return { grid, depth, width, lamps, gate: type === 'lamps' ? 0 : gate, veil, back };
}
const CODE_KIND = { W: 'annexWall', R: 'annexRelief', A: 'annexArch', G: 'annexGate', F: 'annexFloor', D: 'annexDais', S: 'annexStatue', L: 'annexLantern', V: 'annexVoid', B: 'annexBridge', P: 'annexPillar', M: 'annexMazeWall' };
const OPEN_CODES = new Set(['A', 'F', 'D', 'B']);

// The annex's plan over `map` (as generated), or null when it has no room. { id, type, style, inscription, door, threshold, dir,
// cells: [{ i, x, y, kind, blocked }], gate: { i, x, y }, lamps: [{ id, x, y, order }], altar: { x, y }, sill: [i] }.
// `turning` (TURNING): a turning crossing's plan: its threshold deeper in (`TURNING.depthShare`), and its lanterns and floor sigils.
// `eye` (EYE_WALL; never a turning crossing's): the same plan, entered by an eye wall (`entry: 'eye'`); a plan without it is the
// coffin door's, exactly as before.
export function planTreasureAnnex(map, seed, id, turning = false, eye = false) {
  const W = map?.width, tiles = map?.tiles; if (!W || !tiles?.length || map.multiLevel || map.arena) return null;
  const memo = `${seed}|${id}|${tiles.length}|${W}${turning ? '|turning' : eye ? '|eye' : ''}`; if (PLANS.has(memo)) return PLANS.get(memo);
  const plan = planFresh(map, seed, id, !!turning, !turning && !!eye); if (PLANS.size >= 8) PLANS.delete(PLANS.keys().next().value); PLANS.set(memo, plan); return plan;
}
// The plan without the memo (the Wending Deep, game.ts: a Starfield floor's annex is planned on its walls before the stars are carved,
// and asked again after, so both answers are this function's own, never a remembered one).
export const planTreasureAnnexFresh = (map, seed, id, eye = false) => (map?.width && map?.tiles?.length && !map.multiLevel && !map.arena ? planFresh(map, seed, id, false, !!eye) : null);
function planFresh(map, seed, id, turning = false, eye = false) {
  const T = TREASURE_ANNEX, W = map.width, tiles = map.tiles, Hh = Math.floor(tiles.length / W), N = W * Hh, entry = map.entry;
  if (!entry) return null;
  const start = Math.round(entry.y) * W + Math.round(entry.x); if (!standable(tiles[start])) return null;
  const dist = new Int32Array(N).fill(-1), queue = new Int32Array(N); let head = 0, tail = 0, far = 0; dist[start] = 0; queue[tail++] = start;
  while (head < tail) { const i = queue[head++], x = i % W, y = (i - x) / W; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= Hh || dist[j] >= 0 || !standable(tiles[j])) continue; dist[j] = dist[i] + 1; if (dist[j] > far) far = dist[j]; queue[tail++] = j; } }
  const solid = new Uint8Array(N); for (let i = 0; i < N; i++) { const t = tiles[i]; solid[i] = t && t.blocked && !t.environment && !t.structure && !t.doorway && !t.chasm && !t.realm && (/Wall$/.test(String(t.kind)) || !NOT_SOLID.test(String(t.kind))) ? 1 : 0; }
  const taken = new Set(); for (const q of [...(map.objects || []), ...(map.enemySpawns || [])]) if (Number.isFinite(q?.x) && Number.isFinite(q?.y)) taken.add(Math.round(q.y) * W + Math.round(q.x));
  const need = Math.ceil(far * (turning ? TURNING.depthShare : T.site.depthShare)), candidates = [];
  for (let i = 0; i < N; i++) if (dist[i] >= need && dist[i] > 0 && !tiles[i].elev && !tiles[i].environment && !taken.has(i)) candidates.push(i);
  candidates.sort((a, b) => hashSeed(`${seed}:${T.stream}:site:${id}:${a}`) - hashSeed(`${seed}:${T.stream}:site:${id}:${b}`));
  const style = T.styles[Math.floor(rng(`${seed}:${T.stream}:style:${id}`)() * T.styles.length)], inscription = Math.floor(rng(`${seed}:${T.stream}:words:${id}`)() * INSCRIPTIONS.length);
  for (const type of typeOrder(seed, id)) {
    const L = layout(type, seed, id), H1 = T.half + 1;
    for (const th of candidates) {
      const tx = th % W, ty = (th - tx) / W, dirs = [0, 1, 2, 3].sort((a, b) => hashSeed(`${seed}:${id}:${th}:${a}`) - hashSeed(`${seed}:${id}:${th}:${b}`));
      for (const k of dirs) {
        const [ix, iy] = DIRS[k], lx = -iy, ly = ix, at = (a, d) => { const x = tx + ix * (d + 1) + lx * a, y = ty + iy * (d + 1) + ly * a; return x < 0 || y < 0 || x >= W || y >= Hh ? -1 : y * W + x; };
        let ok = true;
        for (let d = 0; ok && d < L.depth; d++) for (let a = -H1; a <= H1; a++) { const i = at(a, d); if (i < 0 || !solid[i] || taken.has(i)) { ok = false; break; } const x = i % W, y = (i - x) / W; if (Math.abs(a) < H1 && d > 0 && d < L.depth - 1 && (x === 0 || y === 0 || x === W - 1 || y === Hh - 1)) { ok = false; break; } }
        if (!ok) continue;
        const cells = [];
        for (let d = 0; d < L.depth; d++) for (let a = -H1; a <= H1; a++) { const i = at(a, d), c = L.grid[d][a + H1]; cells.push({ i, x: i % W, y: (i - (i % W)) / W, kind: CODE_KIND[c], blocked: !OPEN_CODES.has(c) }); }
        const g = at(L.gate, L.veil), al = at(0, L.back - 1), dr = at(0, 0), sill = [];
        for (let y = ty - T.sill.reach; y <= ty + T.sill.reach; y++) for (let x = tx - T.sill.reach; x <= tx + T.sill.reach; x++) { const i = y * W + x; if (x < 0 || y < 0 || x >= W || y >= Hh || dist[i] < 0 || tiles[i].elev || tiles[i].environment || !/Floor$|^floor$|Stone$|Ledge$|ground/i.test(String(tiles[i].kind))) continue; sill.push(i); }
        const extra = turning ? turningDressing(tiles, W, Hh, dist, taken, cells, dist[th], seed, id, tx, ty) : null;
        return Object.freeze({ v: T.version, id, type, style, inscription, dir: k, door: { x: dr % W, y: (dr - dr % W) / W }, threshold: { x: tx, y: ty }, depth: dist[th], far, ...extra, ...(eye ? { entry: 'eye' } : null),
          cells: Object.freeze(cells), gate: { i: g, x: g % W, y: (g - g % W) / W }, altar: { x: al % W, y: (al - al % W) / W }, sill: Object.freeze(sill),
          lamps: Object.freeze(L.lamps.map((q, n) => { const i = at(q.a, q.d); return Object.freeze({ id: `annex-lamp:${id}:${n}`, x: i % W, y: (i - i % W) / W, order: q.order }); })) });
      }
    }
  }
  return null;
}

// A turning crossing's dressing (TURNING): seeded floor tiles on the way in, from the second stage's start to just short of the
// threshold, none on a tile anything stands on or the annex covers: lanterns against a wall, `lanternGap` apart; floor sigils in
// the open. `turning` is the version; `salt` seeds each tile's stagger (turningLevel).
function turningDressing(tiles, W, Hh, dist, taken, cells, depth, seed, id, tx, ty) {
  const U = TURNING, from = Math.ceil(U.stages[1] * depth), annex = new Set(cells.map((c) => c.i)), lanterns = [], sigils = [], pool = [];
  for (let i = 0; i < dist.length; i++) if (dist[i] >= from && dist[i] <= depth - 3 && !taken.has(i) && !annex.has(i) && !tiles[i].elev && !tiles[i].environment) pool.push(i);
  pool.sort((a, b) => hashSeed(`${seed}:${U.stream}:dress:${id}:${a}`) - hashSeed(`${seed}:${U.stream}:dress:${id}:${b}`));
  const walled = (i) => { const x = i % W, y = (i - x) / W; return DIRS.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < W && ny < Hh && solidish(tiles[ny * W + nx]); }); };
  const apart = (list, i, gap) => { const x = i % W, y = (i - x) / W; return list.every((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) >= gap) && Math.max(Math.abs(tx - x), Math.abs(ty - y)) > TREASURE_ANNEX.sill.reach + 1; };
  for (const i of pool) { const x = i % W, y = (i - x) / W;
    if (lanterns.length < U.lanterns && walled(i) && apart(lanterns, i, U.lanternGap) && apart(sigils, i, 2)) lanterns.push(Object.freeze({ x, y }));
    else if (sigils.length < U.sigils && !walled(i) && apart(sigils, i, U.lanternGap) && apart(lanterns, i, 2)) sigils.push(Object.freeze({ x, y })); }
  return { turning: U.version, salt: hashSeed(`${seed}:${U.stream}:salt:${id}`) | 0, lanterns: Object.freeze(lanterns), sigils: Object.freeze(sigils) };
}
const solidish = (t) => !!t && t.blocked && !t.environment;

// A turning crossing's walking field (TURNING): steps from the entry for every tile walked ground as generated (-1 otherwise; an
// annex's own tiles are never counted), kept off the map's own data (not enumerable) and made once a map.
export function turningField(map) {
  const plan = map?.treasureAnnex; if (!plan?.turning || !map.tiles || !map.entry) return null;
  if (map._turning?.plan === plan) return map._turning;
  const W = map.width, tiles = map.tiles, Hh = Math.floor(tiles.length / W), N = W * Hh, dist = new Int32Array(N).fill(-1), queue = new Int32Array(N);
  const ok = (t) => standable(t) && (!t.annex || t.kind === 'annexSill'), start = Math.round(map.entry.y) * W + Math.round(map.entry.x);
  if (ok(tiles[start])) { let head = 0, tail = 0; dist[start] = 0; queue[tail++] = start;
    while (head < tail) { const i = queue[head++], x = i % W, y = (i - x) / W; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= Hh || dist[j] >= 0 || !ok(tiles[j])) continue; dist[j] = dist[i] + 1; queue[tail++] = j; } } }
  const field = { plan, W, H: Hh, dist, gilt: new Uint8Array(N), giltReach: -1, giltRev: 0 }; // gilt: the walls gilded at the reach (turningGilt)
  Object.defineProperty(map, '_turning', { value: field, configurable: true, enumerable: false, writable: true });
  return field;
}
// The Wayfarer's step on a turning crossing: her deepest reach (saved on the site, so it resumes exactly), and a shimmer for each
// tile near her that turns with it (a fixed pool on the Game, made once; the renderer draws none under reduced motion).
export function turningStep(g, plan, now = 0) {
  const F = turningField(g.map); if (!F) return false;
  const p = tileOf(g), i = p.y * F.W + p.x, d = p.x >= 0 && p.y >= 0 && p.x < F.W && p.y < F.H ? F.dist[i] : -1;
  const sites = g.save?.treasureAnnexes?.sites, was = Math.max(0, Math.floor(Number(sites?.[plan.id]?.reach) || 0)); if (!(d > was)) return false;
  const site = annexSite(g.save, plan.id); if (!site) return false; site.reach = d;
  turningGilt(g.map, F, d); // Close View's seams follow the reach
  const S = TURNING.shimmer, pool = (g.annexShimmer ||= { at: new Float64Array(S.pool * 3).fill(-1e15), next: 0 }), R = S.radius;
  for (let y = Math.max(0, p.y - R); y <= Math.min(F.H - 1, p.y + R); y++) for (let x = Math.max(0, p.x - R); x <= Math.min(F.W - 1, p.x + R); x++) {
    const j = y * F.W + x, dj = F.dist[j]; if (dj < 0) continue;
    if (turningLevel(dj, j, d, plan.depth, plan.salt) > turningLevel(dj, j, was, plan.depth, plan.salt)) { const k = pool.next; pool.at[k * 3] = x; pool.at[k * 3 + 1] = y; pool.at[k * 3 + 2] = now; pool.next = (k + 1) % S.pool; }
  }
  return true;
}

// ---------------------------------------------------------------- laying it over the loaded map
const STAGE_RANK = { sealed: 0, woken: 1, open: 2, claimed: 3 };
// The annex's tiles and objects for its stage (a sealed annex lays nothing). Tiles are replaced, never edited, so the renderer's
// ground image and Close View's walls see the change. Returns whether anything was laid.
export function applyTreasureAnnex(map, plan, site, save = null) {
  if (!map?.tiles || !plan || !site || STAGE_RANK[site.stage] < 1) return false;
  const open = STAGE_RANK[site.stage] >= 2;
  for (const c of plan.cells) { const old = map.tiles[c.i]; let kind = c.kind, blocked = c.blocked; if (c.i === plan.gate.i && kind === 'annexGate' && open) { kind = 'annexArch'; blocked = false; } if (old?.kind === kind && old.blocked === blocked && old.annex) continue; map.tiles[c.i] = { x: c.x, y: c.y, kind, blocked, detail: Number.isFinite(old?.detail) ? old.detail : (c.x * 7 + c.y * 3) & 7, annex: plan.style }; }
  for (const i of plan.sill) { const old = map.tiles[i]; if (old && !old.annex) map.tiles[i] = { ...old, kind: 'annexSill', annex: plan.style, sillOf: old.kind }; }
  const objects = (map.objects ||= []), lit = new Set(site.lit || []);
  for (const q of plan.lamps) { let o = objects.find((p) => p.id === q.id); if (!o) objects.push((o = { id: q.id, kind: 'annexLamp', name: 'Lamp stand', x: q.x, y: q.y, order: q.order, annex: plan.style })); const on = open || lit.has(q.id); Object.assign(o, { state: on ? 'lit' : 'unlit', actions: on ? [] : ['light'], actionLabels: { light: 'Light the lamp' } }); }
  // Phase 2 (relic-hunter.ts RELIC_LEADS.rehome.annexShare): an annex keeping a re-homed relic (map.annexRelic, pinned on the
  // crossing's history) holds that relic's own object on its dais, made from its record by its own module, opened by the game's
  // own interact from the record (once); no altar prize besides.
  const keep = map.annexRelic?.field ? findRecord(save, map.annexRelic.field, Number.isInteger(map.annexRelic.t) ? map.annexRelic.t : -1) : null, make = keep ? findObjectFor(map.annexRelic.field) : null;
  if (keep && make && Number.isFinite(keep.x)) { const o = make(keep); const at = objects.findIndex((p) => p.id === o.id); if (at >= 0) objects[at] = Object.assign(objects[at], o); else objects.push(o); return true; }
  const aid = `annex-altar:${plan.id}`; let altar = objects.find((p) => p.id === aid);
  if (!altar) objects.push((altar = { id: aid, kind: 'annexAltar', x: plan.altar.x, y: plan.altar.y, annex: plan.style, landmark: true }));
  const claimed = site.stage === 'claimed';
  Object.assign(altar, { name: claimed ? `${TREASURE_ANNEX.names[plan.style]} (bare)` : TREASURE_ANNEX.names[plan.style], state: claimed ? 'claimed' : 'kept', actions: claimed ? ['inspect'] : ['open', 'inspect'], actionLabels: { open: 'Take what was left', inspect: 'Read the inscription' } });
  return true;
}

// ---------------------------------------------------------------- the treasure
// What the altar gives, chosen when it is opened: a form never held, else the next Reliquary passive, else a relic of any form.
export function chooseAnnexTreasure(save, id) {
  const F = ANNEX_TREASURE.forms, u = rng(`${save?.seed}:${TREASURE_ANNEX.stream}:treasure:${id}`)();
  const fresh = F.filter((f) => !ownedV0(save, `gear:${f.key}`));
  if (fresh.length) return { kind: 'form', form: fresh[Math.floor(u * fresh.length)] };
  const passive = nextFromPool(save); if (passive) return { kind: 'passive', id: passive };
  return { kind: 'relic', form: F[Math.floor(u * F.length)] };
}
export function treasuredItem(save, id, form) {
  const A = ANNEX_TREASURE, level = Math.max(1, Math.floor(Number(save?.level) || 1)), base = `${save?.seed}:${TREASURE_ANNEX.stream}:item:${id}`;
  let item = null; for (let k = 0; k < A.tries && !item; k++) { const q = generateItem(`${base}:${k}`, A.affixLevel); if (q.slot === form.slot) item = q; }
  item ||= generateItem(base, A.affixLevel);
  const power = level + A.power;
  return { ...item, id: `annex-${form.key}-${hashSeed(base).toString(36)}`, slot: form.slot, name: form.name, property: form.property, tier: 'relic', power, basePower: power, upgradeRank: 0, treasured: 'annex' };
}

// ---------------------------------------------------------------- the game's hooks (pure over the Game's fields; no import of game.ts)
const tileOf = (g) => ({ x: Math.round(Number(g.player?.x) || 0), y: Math.round(Number(g.player?.y) || 0) });
const crossingId = (g) => (typeof g.areaId === 'function' ? g.areaId() : null);
function reveal(g, plan) {
  const map = g.map, id = crossingId(g), h = id && g.save?.consequences?.dungeons?.[id]; if (!h || !map?.dungeonContract?.discoveryEnabled) return;
  const ids = discoveryForLevel(h, map), have = new Set(ids);
  for (const c of plan.cells) { const k = dungeonChunkId(map, c.x, c.y); if (k != null && !have.has(String(k))) { have.add(String(k)); ids.push(String(k)); } }
  ids.sort(); applyDungeonDiscovery(map, ids);
}
// As a crossing finishes loading (game.ts loadArea, after every placement, so nothing else moves onto annex ground): lays a woken
// annex again, and resumes a bloom a save was taken in the middle of.
export function treasureAnnexArrive(g, now = 0) {
  g.annexBloom = null; g.annexGateOpen = null; g._annexTile = -1; g._eyeSwing = Math.max(Number(g.player?.attackUntil) || 0, Number(g.player?.meleeUntil) || 0); // an eye wall reads only swings begun after this
  const plan = g.area === 'dungeon' ? g.map?.treasureAnnex : null; if (!plan) return false;
  if (plan.turning) { turningGilt(g.map, turningField(g.map), g.save?.treasureAnnexes?.sites?.[plan.id]?.reach); if (g.annexShimmer) g.annexShimmer.at.fill(-1e15); } // turning crossings: the field drawn from, and no shimmer carried in
  const site = plan.turning && !g.save?.treasureAnnexes?.sites?.[plan.id] ? null : annexSite(g.save, plan.id); if (!site || site.stage === 'sealed') return false;
  applyTreasureAnnex(g.map, plan, site, g.save); reveal(g, plan);
  const p = tileOf(g), t = g.map.tiles[p.y * g.map.width + p.x]; if (t?.blocked) { g.player.x = plan.threshold.x; g.player.y = plan.threshold.y; } // never left inside a wall the annex raised
  const gone = ((Number(g.save.playSeconds) || 0) - (Number(site.wokeAt) || 0)) * 1000;
  if (Number.isFinite(Number(site.wokeAt)) && gone >= 0 && gone < BLOOM.ms) g.annexBloom = bloomAt(plan, now - gone);
  const since = ((Number(g.save.playSeconds) || 0) - (Number(site.openedAt) || 0)) * 1000; // the necropolis gate, saved in the middle of opening: it finishes
  if (Number.isFinite(Number(site.openedAt)) && since >= 0 && since < NECRO_GATE.ms) g.annexGateOpen = { t0: now - since };
  return true;
}
// Each frame (cheap: only when the Wayfarer's tile changes): wakes a sealed annex at its threshold.
export function treasureAnnexTick(g, now = 0) {
  if (g.annexBloom && !(now - g.annexBloom.t0 < BLOOM.ms)) g.annexBloom = null; // the bloom is over
  const plan = g.area === 'dungeon' ? g.map?.treasureAnnex : null; if (!plan) return false;
  const p = tileOf(g), at = p.y * g.map.width + p.x; if (at === g._annexTile) return false; g._annexTile = at;
  if (plan.turning) turningStep(g, plan, now); // turning crossings: the ground behind her turns as she goes deeper
  if (plan.entry === 'eye') return false; // an eye wall never wakes on approach: only a hit opens it (treasureAnnexStrikes)
  if (Math.max(Math.abs(p.x - plan.threshold.x), Math.abs(p.y - plan.threshold.y)) > TREASURE_ANNEX.trigger.reach) return false;
  const site = annexSite(g.save, plan.id); if (!site || site.stage !== 'sealed') return false;
  return wakeTreasureAnnex(g, plan, site, now);
}
export function wakeTreasureAnnex(g, plan, site, now = 0) {
  site.stage = plan.type === 'lamps' ? 'woken' : 'open'; site.lit = []; site.wokeAt = Number(g.save.playSeconds) || 0;
  applyTreasureAnnex(g.map, plan, site, g.save); reveal(g, plan);
  const p = tileOf(g); if (g.map.tiles[p.y * g.map.width + p.x]?.blocked) { g.player.x = plan.threshold.x; g.player.y = plan.threshold.y; }
  g.annexBloom = bloomAt(plan, now);
  g.message = plan.turning ? TURNING.wake : plan.entry === 'eye' ? EYE_WALL.message : TREASURE_ANNEX.messages.wake; // a turning crossing and an eye wall have their own lines
  const q = (g.annexCues ||= []); if (q.length >= ANNEX_CUES.kept) q.shift(); q.push({ sound: plan.entry === 'eye' ? ANNEX_CUES.eye : ANNEX_CUES.wake, x: g.annexBloom.x, y: g.annexBloom.y }); // its sound, once (main.ts)
  return true;
}
// The bloom's record: at the threshold, or for an eye wall at the wall itself (`eye`: the stone gives way and the eye flares).
const bloomAt = (plan, t0) => plan.entry === 'eye' ? { x: plan.door.x, y: plan.door.y, t0, eye: true } : { x: plan.threshold.x, y: plan.threshold.y, t0 };

// ---------------------------------------------------------------- eye walls (EYE_WALL)
// The current crossing's eye wall while it stands (its plan and site), else null. Cheap: read once a frame by the strikes below.
export function sealedEyeWall(g) {
  const plan = g?.area === 'dungeon' ? g.map?.treasureAnnex : null; if (plan?.entry !== 'eye') return null;
  const site = g.save?.treasureAnnexes?.sites?.[plan.id]; if (site && site.stage !== 'sealed') return null;
  return plan;
}
const inDoor = (plan, x, y) => Math.floor(x) === plan.door.x && Math.floor(y) === plan.door.y;
const openEye = (g, plan, now) => { const site = annexSite(g.save, plan.id); return !!site && site.stage === 'sealed' && wakeTreasureAnnex(g, plan, site, now); };
// Each frame (game.ts, before the shots move): whether anything of the Wayfarer's struck the eye wall, and if so it opens. Read only,
// nothing else changed: a swing begun since the last frame (`attackUntil` or `meleeUntil` moved on) whose reach takes in the wall
// (EYE_WALL.reach from the swing's centre to the wall's, within EYE_WALL.arc of its aim, nothing open between); one of her shots
// about to enter the wall this frame; or one of her spells or blasts (an effect that deals damage) whose circle touches it. Shots
// and effects are bounded lists (game.ts caps them); nothing is looked at beyond EYE_WALL.watch tiles of the wall.
export function treasureAnnexStrikes(g, now = 0, dt = 0) {
  const plan = sealedEyeWall(g); if (!plan) return false;
  const p = g.player, E = EYE_WALL, cx = plan.door.x + .5, cy = plan.door.y + .5, ox = (Number(p?.x) || 0) + .5, oy = (Number(p?.y) || 0) + .45;
  if (Math.abs(ox - cx) > E.watch || Math.abs(oy - cy) > E.watch) { g._eyeSwing = Math.max(Number(p?.attackUntil) || 0, Number(p?.meleeUntil) || 0); return false; }
  const swing = Math.max(Number(p?.attackUntil) || 0, Number(p?.meleeUntil) || 0), began = swing > (Number(g._eyeSwing) || 0) && now < swing; g._eyeSwing = swing;
  if (began) {
    const aim = p.meleeAim || g.save?.lastAim, f = p.facing, ax0 = Number(aim?.x) || (f === 'left' ? -1 : f === 'right' ? 1 : 0), ay0 = Number(aim?.y) || (f === 'up' ? -1 : f === 'down' || !f ? 1 : 0), n = Math.hypot(ax0, ay0) || 1;
    const vx = cx - ox, vy = cy - oy, d = Math.hypot(vx, vy) || 1;
    if (d <= E.reach && (vx * ax0 + vy * ay0) / (n * d) >= Math.cos(E.arc * Math.PI / 360)) return openEye(g, plan, now);
  }
  for (const q of g.projectiles || []) { if (q.dead || q.hostile) continue;
    const ahead = (Number(q.speed) || 0) * dt + .25, dx = Number(q.dx) || 0, dy = Number(q.dy) || 0, qx = Number(q.x), qy = Number(q.y); if (!Number.isFinite(qx) || !Number.isFinite(qy)) continue;
    if (Math.abs(qx - cx) > ahead + 1 || Math.abs(qy - cy) > ahead + 1) continue;
    for (let k = 1; k <= 3; k++) if (inDoor(plan, qx + dx * ahead * k / 3, qy + dy * ahead * k / 3)) return openEye(g, plan, now); }
  for (const fx of g.effects || []) { if (fx.hostile || !(Number(fx.damage) > 0)) continue;
    const r = Number(fx.radius) || 0, ex = Number(fx.x), ey = Number(fx.y); if (!(r > 0) || !Number.isFinite(ex) || !Number.isFinite(ey)) continue;
    const nx = Math.max(plan.door.x, Math.min(plan.door.x + 1, ex)), ny = Math.max(plan.door.y, Math.min(plan.door.y + 1, ey));
    if (Math.hypot(ex - nx, ey - ny) <= r) return openEye(g, plan, now); }
  // a wall dug away before it was found (the shovel): standing in its place opens it
  if (!g.map.tiles[plan.door.y * g.map.width + plan.door.x]?.blocked && inDoor(plan, ox, oy)) return openEye(g, plan, now);
  return false;
}
// Act while facing the eye wall (game.ts interact, before anything else is looked for): the tile ahead of her feet, or of her body's
// middle, is the wall. Returns { ok, message, opened } or null when she is not facing it.
export function treasureAnnexEyeAct(g, now = 0) {
  const plan = sealedEyeWall(g); if (!plan) return null;
  const p = g.player, f = p?.facing || 'down', fx = f === 'left' ? -1 : f === 'right' ? 1 : 0, fy = f === 'up' ? -1 : f === 'down' ? 1 : 0, x = Number(p?.x) || 0, y = Number(p?.y) || 0;
  for (const [px, py] of [[Math.floor(x + .5), Math.floor(y + .75)], [Math.floor(x + .5), Math.floor(y + .45)], [Math.round(x), Math.round(y)]]) {
    if (px + fx === plan.door.x && py + fy === plan.door.y) { if (!openEye(g, plan, now)) return null; return { ok: true, opened: true, message: g.message }; } }
  return null;
}
// Act on a lamp or the altar. Returns { ok, message, ... } or null when `o` is not the annex's.
export function treasureAnnexAct(g, o, action, store) {
  const plan = g.map?.treasureAnnex; if (!plan || (o?.kind !== 'annexLamp' && o?.kind !== 'annexAltar')) return null;
  const site = annexSite(g.save, plan.id), M = TREASURE_ANNEX.messages, say = (message, extra = {}) => ({ ok: true, message: (g.message = message), ...extra });
  if (!site || site.stage === 'sealed') return { ok: false, message: (g.message = 'Nothing here responds.') };
  if (o.kind === 'annexLamp') {
    if (STAGE_RANK[site.stage] >= 2 || site.lit.includes(o.id)) return say(M.already);
    const lamp = plan.lamps.find((q) => q.id === o.id); if (!lamp) return null;
    if (lamp.order !== site.lit.length + 1) { site.lit = []; applyTreasureAnnex(g.map, plan, site, g.save); return say(M.gutter, { gutter: true }); }
    site.lit.push(o.id);
    if (site.lit.length >= plan.lamps.length) { site.stage = 'open'; site.openedAt = Number(g.save.playSeconds) || 0; g.annexGateOpen = { t0: Number(g.lastUpdateNow) || 0 }; applyTreasureAnnex(g.map, plan, site, g.save); return say(M.open, { opened: true }); } // the necropolis gate opens (NECRO_GATE)
    applyTreasureAnnex(g.map, plan, site, g.save); return say(M.lit(site.lit.length, plan.lamps.length));
  }
  const words = INSCRIPTIONS[plan.inscription];
  if (action === 'inspect' || site.stage === 'claimed') return say(site.stage === 'claimed' && action !== 'inspect' ? M.claimed : `"${words}"`);
  if (STAGE_RANK[site.stage] < 2) return say(M.sealed);
  return claimTreasureAnnex(g, plan, site, store);
}
// The one-time reward: the site is marked claimed in the same step as the grant, so nothing can pay twice.
export function claimTreasureAnnex(g, plan, site, store) {
  if (g.map?.annexRelic?.field && Number.isFinite(findRecord(g.save, g.map.annexRelic.field, Number.isInteger(g.map.annexRelic.t) ? g.map.annexRelic.t : -1)?.x)) return { ok: false, message: (g.message = TREASURE_ANNEX.messages.sealed) }; // phase 2: its prize is the relic on the dais, opened as itself
  const save = g.save, pick = chooseAnnexTreasure(save, plan.id), words = INSCRIPTIONS[plan.inscription], place = TREASURE_ANNEX.names[plan.style];
  let line, notice = null;
  if (pick.kind === 'passive') {
    notice = grantWorld(save, pick.id, 'R', 'treasureAnnex');
    site.gave = { kind: 'passive', id: pick.id, name: notice?.name || pick.id };
    line = notice ? notice.text : 'The altar held something you already knew.';
  } else {
    const item = treasuredItem(save, plan.id, pick.form);
    if (typeof store === 'function' && store(item) === false) return { ok: false, message: (g.message = TREASURE_ANNEX.messages.full) };
    site.gave = { kind: pick.kind, id: item.id, name: item.name, slot: item.slot };
    line = `${item.name}, relic-grade, is in your pack.`;
  }
  site.stage = 'claimed'; applyTreasureAnnex(g.map, plan, site, g.save);
  const entry = `${place}, behind a wall in ${g.map?.name || 'a crossing'}: "${words}" It kept ${site.gave.name}.`;
  const J = save?.narrative?.journal; if (Array.isArray(J) && !J.some((j) => j.recordId === `treasure-annex:${plan.id}`)) J.push({ recordId: `treasure-annex:${plan.id}`, instanceKey: `record:treasure-annex:${plan.id}`, title: TREASURE_ANNEX.journal, text: entry, provenance: 'original' });
  return { ok: true, first: true, notice, gave: site.gave, message: (g.message = line) };
}
