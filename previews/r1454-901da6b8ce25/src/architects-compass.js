// The Architect's Compass (Tim, 2026-12-12: his design). A Focus + Finesse primary: a brass-and-stone drafting compass held
// reverse-grip like a karambit (its curved leg the hooked blade, the hinge ring on her finger). This module is the rules only, a
// leaf as greatbow.ts is: Game supplies the hooks (compassPower, compassBlow, compassTarget, compassAim, compassOpenTile,
// compassBlocked, compassEligible, compassWhere, compassEarthMother, compassVisual, compassShove, compassSlow, compassChargeScale,
// compassCooldownScale, compassGround) and calls compassPress from primaryAttack and tickCompass every frame.
// architects-compass-view.ts draws it; architects-compass-find.ts is its cairn and forge.
//
// TAP (released within `hold.grace`): RAISE. A stone block bursts out of the ground under the target (the lock, else the auto
//   target within `aim.range`, preferring the aim; with none, `tap.ahead` tiles along the aim): the target takes the eruption
//   (`tap.share`), foes within `tap.splashRadius` the splash, and the compass's own light slash cuts in front of her
//   (`tap.slash`, a karambit's backhand). Blocks stand `block.life` s, at most `block.cap` (the oldest sinks first).
// THE LADDER (hold Attack past the grace; bands in seconds after it, as Mage Master's, x Gathered Breath):
//   - SMALL (before `bands.small`): TILE VOLLEY. The top tile pops off every standing block, spins and flies at her target,
//     piercing (each foe once a tile). The blocks stay, their tops gone.
//   - MEDIUM (`bands.small` to `bands.full`): GREAT SPIRE. A three-block spire erupts under the target (`spire.share`), then
//     pulses (`spire.pulse`) while it stands. At most `spire.cap`.
//   - FULL (from `bands.full`, ARMED ONLY: `arm.presses` taps arm it; one charge kept): UPHEAVAL AND THE ENGINE WORM. The ground
//     heaves (`upheaval`), an engine worm bursts out and thrashes, rears and sweeps a beam (`worm.beam`), then collapses and its
//     cables whip outward in snaking lines (`worm.cables`). Unarmed, the hold never reaches the full band (it stays medium).
//     Held to `bands.max` the hold releases itself. A full release spends the charge.
// AWAKENED (every `awakened.every`-th tap): the top tiles of the standing blocks spin in place `awakened.seconds` s, grinding
//   foes within `awakened.radius` each `awakened.tick` s.
// EARTH MOTHER (the Lattice passive lattice-fields.ts TOOL_FORMS["earth-mother"]; only with the Compass in hand): the spire is a
//   great tree that rains bursting seeds (`earthMother.seeds`); spinning tiles fling rocks in a ring (`earthMother.rocks`); the
//   worm is overgrown and its collapse also bursts thorned roots whose ends leave briar patches (`earthMother.briars`: slow and
//   damage). Tile Volley is unchanged.
//
// STANDING ON THEM: blocks and spires are temporary raised ground. Module-level SOLIDS (one fixed record, rewritten each frame)
// lists them for the movers (game.ts moveAxis calls compassStepBlocked): a walker never steps into one it is not already in; the
// Wayfarer steps onto one no higher than her footing (+1 while jumping, the terrain's own rule), and a jump onto a spire rides it
// up like a lift. Her footing (game.compass.stand, absolute levels) follows what is under her feet: it rises with a block or
// spire, and when one sinks or she steps off she is lowered at `stand.lower` levels a second. It is never a fall: no fall damage,
// never a death. game.ts playerLevel reads it (melee reach, the height rules) and both views lift her by it.
// Blocks never form over walls, water, lava, the void, structures, doors, objects, map edges or another block; foes in the way
// are shoved off, and where one cannot be (an anchored foe) the eruption strikes but no block stands, so nothing is trapped.
//
// Bounded: blocks, spires, tiles, worms, cables, seeds, rocks, briars and flashes are fixed pools made once (game.compass);
// nothing is allocated per frame. NOT SAVED: a reload, an area change or death clears them all, the hold and the armed charge
// (as weapon arts' charges). Durable: save.architectsCompass (items.ts ensureArchitectsCompass: the find and forge record only).
import { COMPASS_ITEM } from './items.js?v=r1454-901da6b8ce25';
import { ladderPerfect, perfectMul, perfectMessage, windowOf } from './charge-ring.js?v=r1454-901da6b8ce25'; // the shared perfect window (2026-12-16)

const f = Object.freeze;
export const ARCHITECTS_COMPASS = f({
  key: COMPASS_ITEM.key, name: COMPASS_ITEM.name, property: COMPASS_ITEM.property, damageType: 'physical', passive: 'earth-mother', field: 'field:earth-mother', version: 1,
  aim: f({ range: 8, cone: 50 }),
  hold: f({ grace: .2 }),
  // Seconds held past the grace (Mage Master's ladder): small before `small`, medium to `full`, full to `max` (it releases itself).
  bands: f({ small: .5, full: 1.4, max: 2.2 }),
  breath: f({ span: 1.5, longCap: 1.5 }), // Gathered Breath: bands × k (game.chargeQuicken(span)), the full band held open min(longCap, 1/k) ×
  arm: f({ presses: 3 }),
  // Shares are multiples of one ordinary hit of the weapon (compassPower). Cadence: seconds before the next action.
  tap: f({ cadence: .42, share: 1, splash: .45, splashRadius: 1.35, slash: .25, slashReach: 1.15, slashArc: 110, stun: .18, shove: .95, ahead: 2.5 }),
  block: f({ cap: 6, life: 6, rise: .16, sink: .55, height: 1, inset: .06, min: .3 /* risen at least this many levels: solid to walkers */ }),
  volley: f({ cadence: .5, share: .6, speed: 13, range: 10, radius: .42, pop: .14, lift: .9 }),
  spire: f({ cadence: .7, cap: 3, share: 3.2, radius: 1.5, stun: .45, life: 8, rise: .7, height: 3, sink: .8, pulse: f({ every: 1, radius: 2.3, share: .3 }) }),
  upheaval: f({ cadence: .95, radius: 3.4, share: .7, stun: .4, heave: 1.6, tiles: 14, amp: .45 }),
  worm: f({ cap: 2, emerge: .55, thrash: 1.5, rear: .45, beam: 1.4, collapse: .5, linger: .8, length: 3.2, body: .55, sway: 1.6, swayHz: 1.1,
    thrashTick: .3, thrashShare: .35, beamTick: .2, beamShare: .4, beamRange: 5, beamWidth: .55, beamSweep: 2.4,
    cables: 8, cableSpeed: 9, cableRange: 4.6, cableShare: .6, cableWidth: .42, cableAmp: .45, cableWave: 1.7 }),
  awakened: f({ every: 3, seconds: 3, tick: .3, radius: 1.35, share: .2, spin: 14 }),
  earthMother: f({
    seeds: f({ seconds: 4, every: .25, radius: 2.6, fall: .45, burst: 1, share: .35 }),
    rocks: f({ every: .5, count: 6, speed: 8, range: 3.2, radius: .3, share: .15 }),
    roots: f({ count: 6, share: .5 }),
    briars: f({ life: 4, radius: 1, tick: .5, share: .12, slow: .5, slowMs: 600 }),
  }),
  stand: f({ lower: 2.6, climb: 7, ride: 2.6, feetY: .75 }),
  pools: f({ blocks: 6, spires: 3, tiles: 8, worms: 2, cables: 28, seeds: 16, rocks: 24, briars: 12, flashes: 16, hits: 16, steps: 64, maxStep: .2, substeps: 8 }),
  body: f({ standard: .38, floor: .28, maxPad: 5 }),
  messages: f({ noBlocks: 'No blocks stand to loose: raise some first.', armed: 'The compass hums: the Upheaval is ready.', worm: 'The ground tears open: an engine worm!' }),
});
const M = ARCHITECTS_COMPASS, P = M.pools, EPS = 1e-8;
const finite = (v, fb = 0) => Number.isFinite(v) ? v : fb;
const clamp = (v, lo, hi, fb = lo) => Math.max(lo, Math.min(hi, finite(v, fb)));
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
const bodyPad = (e) => clamp(Math.max(M.body.floor, Number(e?.bodyRadius) || M.body.standard) - M.body.standard, 0, M.body.maxPad, 0);
const h32 = (n) => { let x = (n | 0) ^ 0x9e3779b9; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const where = (g) => g.compassWhere?.() ?? `${g.area || ''}:${typeof g.areaId === 'function' ? g.areaId() : ''}`;
export const isCompassItem = (q) => !!q && (q.id === M.key || q.name === M.name || String(q.id || '').startsWith(`${M.key}-`));
const active = (g) => typeof g.compassEquipped === 'function' ? !!g.compassEquipped() : isCompassItem(g.save?.equipment?.primary) && g.save?.activeWeaponSlot !== 'secondary';
const awake = (g) => !!g.save?.equipment?.primary?.awakened;
const earthMother = (g) => typeof g.compassEarthMother === 'function' ? !!g.compassEarthMother() : false;
const eligible = (g, e) => !!e && !e.dead && e.hp > 0 && !e.untargetable && !e.hidden && !e.illusion && !e.astralAllyOf && (g.compassEligible ? g.compassEligible(e) : !e.person && !e.townsfolk);
// A Mirror Shade's copy (`illusion`) is never a target (aim and the eruption's foe pass it over), but a slash, splash, block, tile,
// worm, cable, rock or briar that meets one breaks it in one hit, as any weapon does (Tim, 2026-12-20). The break is no hit: Game's
// breakIllusion fells it with no damage roll and blow() returns 0, so nothing is slowed, counted or credited, and it takes no slot
// in a tile's or cable's hit list (a tile's proc stays owed to the first real foe).
const breakable = (g, e) => !!e && e.illusion === true && !e.dead && e.hp > 0 && !e.untargetable && !e.hidden && (g.illusionBreakable ? g.illusionBreakable(e) : true);
const strikable = (g, e) => eligible(g, e) || breakable(g, e);
function shatter(g, e) { if (!breakable(g, e)) return false; if (typeof g.breakIllusion === 'function') return g.breakIllusion(e) === true; e.hp = 0; e.dead = true; return true; }
const reduced = (g) => !!(g.presentation?.reduceMotion || g.presentation?.safeMode);

// ---------------------------------------------------------------- state (game.compass, never saved)
const hitList = () => ({ n: 0, ids: Array.from({ length: P.hits }, () => '') });
const freshBlock = () => ({ on: false, tx: 0, ty: 0, x: 0, y: 0, base: 0, h: 0, age: 0, life: 0, sinking: false, top: true, spin: 0, spinTick: 0, rockTick: 0, seq: 0, power: 0 });
const freshSpire = () => ({ on: false, tx: 0, ty: 0, x: 0, y: 0, base: 0, h: 0, age: 0, life: 0, sinking: false, pulse: 0, tree: false, seedLeft: 0, seedTick: 0, seq: 0, power: 0 });
const freshTile = () => ({ on: false, x: 0, y: 0, z: 0, dx: 1, dy: 0, left: 0, age: 0, spin: 0, power: 0, hits: hitList() });
const freshWorm = () => ({ on: false, x: 0, y: 0, dir: 0, age: 0, power: 0, rooted: false, seq: 0, tick: 0, beamTick: 0, burst: false, heaved: false, a0: 0 });
const freshCable = () => ({ on: false, root: false, x0: 0, y0: 0, ang: 0, s: 0, range: 0, phase: 0, power: 0, linger: 0, x: 0, y: 0, hits: hitList() });
const freshSeed = () => ({ on: false, x: 0, y: 0, t: 0, power: 0 });
const freshRock = () => ({ on: false, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0 });
const freshBriar = () => ({ on: false, x: 0, y: 0, life: 0, tick: 0, power: 0 });
const freshFlash = () => ({ on: false, kind: 'erupt', x: 0, y: 0, r: .5, life: 0, max: .3, dx: 1, dy: 0 });
const pool = (n, make) => Array.from({ length: n }, make);
export function compassState(g) {
  return g.compass ||= { v: 1, where: where(g), seq: 0, ready: 0, hold: null, buffer: null, releaseLatch: false, presses: 0, armed: false, taps: 0, swing: 0, move: null,
    stand: { on: false, z: 0, ground: 0, lift: 0 },
    blocks: pool(P.blocks, freshBlock), spires: pool(P.spires, freshSpire), tiles: pool(P.tiles, freshTile), worms: pool(P.worms, freshWorm), cables: pool(P.cables, freshCable),
    seeds: pool(P.seeds, freshSeed), rocks: pool(P.rocks, freshRock), briars: pool(P.briars, freshBriar), flashes: pool(P.flashes, freshFlash),
    stats: { blocks: 0, spires: 0, worms: 0, tiles: 0, cables: 0, seeds: 0, rocks: 0, briars: 0, beams: 0, refused: 0 } };
}
function cleanArea(g, k, keepCharge = false) {
  k.where = where(g); k.hold = null; k.buffer = null; k.releaseLatch = true; k.move = null;
  if (!keepCharge) { k.armed = false; k.presses = 0; }
  for (const list of [k.blocks, k.spires, k.tiles, k.worms, k.cables, k.seeds, k.rocks, k.briars, k.flashes]) for (const q of list) q.on = false;
  k.stand.on = false; k.stand.lift = 0; if (g.player) g.player.compassLevel = NaN;
  SOLIDS.n = 0; SOLIDS.map = null;
}
// Death, an area change, a reload: everything the compass raised goes with it (and the armed charge, as a weapon art's).
export function clearCompass(g) { if (g.compass) cleanArea(g, g.compass); }

// ---------------------------------------------------------------- the solids the movers read (one fixed record; no allocation)
export const SOLIDS = { map: null, n: 0, x0: new Float64Array(P.blocks + P.spires), y0: new Float64Array(P.blocks + P.spires), top: new Float64Array(P.blocks + P.spires), base: new Float64Array(P.blocks + P.spires), spire: new Uint8Array(P.blocks + P.spires) };
const boxIn = (x, y, i) => { const S = SOLIDS, a = S.x0[i], b = S.y0[i], s = 1 - 2 * M.block.inset; return x + .76 > a && x + .24 < a + s && y + .88 > b && y + .5 < b + s; };
const pointIn = (px, py, i) => { const S = SOLIDS, s = 1 - 2 * M.block.inset; return px >= S.x0[i] && px < S.x0[i] + s && py >= S.y0[i] && py < S.y0[i] + s; };
// A mover's step from (fx, fy) to (tx, ty) into a raised block or spire it is not already in (game.ts moveAxis). Fliers pass.
// The Wayfarer: a block no higher than her footing (+1 jumping) takes her; a jump onto a spire rides it.
export function compassStepBlocked(entity, map, fx0, fy0, tx, ty, flier = false) {
  const S = SOLIDS; if (!S.n || S.map !== map || flier) return false;
  for (let i = 0; i < S.n; i++) {
    if (S.top[i] - S.base[i] < M.block.min || !boxIn(tx, ty, i) || boxIn(fx0, fy0, i)) continue;
    if (entity?.isPlayer === true) {
      const lvl = Number.isFinite(entity.compassLevel) ? entity.compassLevel : S.base[i], reach = lvl + (entity.jumping ? 1 : 0);
      if (S.top[i] <= reach + 1e-3) continue;
      if (S.spire[i] && entity.jumping && lvl >= S.base[i] - 1e-3) continue; // the spire's lift
    }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- blows
function blow(g, k, power, e, share, now, kind, x = NaN, y = NaN, stun = 0, proc = false) {
  if (e?.illusion) { shatter(g, e); return 0; } // a copy breaks; it earns nothing
  if (!eligible(g, e) || !(share > 0) || !(power > 0)) return 0; const amount = power * share;
  if (typeof g.compassBlow === 'function') return Math.max(0, finite(g.compassBlow(e, amount, now, { kind, proc, stun, x: Number.isFinite(x) ? x : fx(e), y: Number.isFinite(y) ? y : fy(e) })));
  const before = e.hp; e.hp -= amount; if (e.hp <= 0) e.dead = true; return Math.max(0, before - Math.max(0, e.hp));
}
function area(g, k, power, x, y, r, share, now, kind, stun = 0, skip = null) {
  let n = 0; for (const e of g.enemies || []) { if (e === skip || !strikable(g, e) || Math.hypot(fx(e) - x, fy(e) - y) > r + bodyPad(e)) continue; if (blow(g, k, power, e, share, now, kind, x, y, stun) > 0) n++; } return n;
}
function flash(k, kind, x, y, r = .5, dx = 1, dy = 0) {
  if (!Number.isFinite(x + y)) return; let q = k.flashes[0]; for (const z of k.flashes) { if (!z.on) { q = z; break; } if (z.life < q.life) q = z; }
  q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.max = kind === 'erupt' || kind === 'spire' ? .45 : .3; q.life = q.max; q.dx = dx; q.dy = dy;
}
const seen = (L, id) => { for (let i = 0; i < L.n; i++) if (L.ids[i] === id) return true; return false; };
const mark = (L, id) => { if (L.n >= L.ids.length) return false; L.ids[L.n++] = id; return true; };

// ---------------------------------------------------------------- aim and the target
const centreX = (g) => finite(g.player?.x) + .5, centreY = (g) => finite(g.player?.y) + .45;
export function compassTarget(g, dx, dy) {
  const t = g.compassTarget?.(M.aim.range, dx, dy); if (t !== undefined) return eligible(g, t) ? t : null;
  const cx = centreX(g), cy = centreY(g), cone = Math.cos(M.aim.cone * Math.PI / 180); let best = null, score = Infinity;
  for (const e of g.enemies || []) { if (!eligible(g, e)) continue; const ex = fx(e) - cx, ey = fy(e) - cy, d = Math.hypot(ex, ey); if (d > M.aim.range + bodyPad(e)) continue;
    const c = d > EPS ? (ex * dx + ey * dy) / d : 1, s = d * (c >= cone ? 1 : 3); if (s < score) { score = s; best = e; } }
  return best;
}
const AIM = { x: 1, y: 0 };
function aimOf(g, dir) { const raw = g.compassAim?.(dir) || dir, x = finite(raw?.x), y = finite(raw?.y), n = Math.hypot(x, y); AIM.x = n > EPS ? x / n : 1; AIM.y = n > EPS ? y / n : 0; return AIM; }

// ---------------------------------------------------------------- ground: may a block or spire stand on tile (tx, ty)?
const HAZARD = /water|lava|pit|chasm|void|wall|sea|shoal|marsh|door|stair|gate|exit|portal|bridge|ice|abyss|rift/i;
const mapW = (map) => map?.width || Math.round(Math.sqrt(map?.tiles?.length || 0)) || 32;
export function compassTileOk(g, tx, ty, own = false) { // own: a block of the compass's own there does not count (it is raised anew)
  const map = g.map; if (!map?.tiles?.length || !Number.isInteger(tx) || !Number.isInteger(ty)) return false;
  const w = mapW(map), h = Math.floor(map.tiles.length / w); if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1) return false; // never a section's edge (its ways out)
  const t = map.tiles[ty * w + tx]; if (!t || t.blocked || t.structure || t.buildingId || t.chasm || t.pit || t.slope || t.environment || t.skyPlatform || t.interiorPlatform || HAZARD.test(String(t.kind || ''))) return false;
  if (typeof g.compassOpenTile === 'function' && !g.compassOpenTile(tx, ty)) return false;
  for (const o of map.objects || []) if (Math.round(Number(o?.x)) === tx && Math.round(Number(o?.y)) === ty) return false;
  const k = g.compass; if (k) { if (!own) for (const b of k.blocks) if (b.on && b.tx === tx && b.ty === ty) return false; for (const s of k.spires) if (s.on && s.tx === tx && s.ty === ty) return false; }
  return true;
}
const groundAt = (g, x, y) => finite(g.compassGround?.(x, y), finite(g.map?.tiles?.[Math.floor(y + .75) * mapW(g.map) + Math.floor(x + .5)]?.elev));
// The foes overlapping tile (tx, ty) are shoved off it (away from `ax, ay`); false if one cannot be (anchored, walled in).
function clearTile(g, tx, ty, ax, ay) {
  const s = 1 - 2 * M.block.inset, x0 = tx + M.block.inset, y0 = ty + M.block.inset, over = (e) => e.x + .76 > x0 && e.x + .24 < x0 + s && e.y + .88 > y0 && e.y + .5 < y0 + s;
  for (const e of g.enemies || []) {
    if (!e || e.dead || !(e.hp > 0) || !over(e)) continue;
    if (e.flying || e.aloft) continue; // fliers pass over
    let dx = fx(e) - (tx + .5), dy = fy(e) - (ty + .5); if (Math.hypot(dx, dy) < .05) { dx = fx(e) - ax; dy = fy(e) - ay; } const n = Math.hypot(dx, dy) || 1;
    // Off the tile: outward first, then either side, then toward her (a crowd or a wall in one way leaves another).
    const ux = dx / n, uy = dy / n;
    for (let i = 0; i < 4 && over(e); i++) { const vx = i === 0 ? ux : i === 1 ? -uy : i === 2 ? uy : -ux, vy = i === 0 ? uy : i === 1 ? ux : i === 2 ? -ux : -uy;
      if (typeof g.compassShove === 'function') g.compassShove(e, vx * M.tap.shove, vy * M.tap.shove); }
    if (over(e)) return false;
  }
  return true;
}

// ---------------------------------------------------------------- raising
function oldest(list) { let q = null; for (const b of list) { if (!b.on) return b; if (!q || b.seq < q.seq) q = b; } return q; }
function raiseBlock(g, k, tx, ty, ax, ay, power = 1) {
  for (const b of k.blocks) if (b.on && b.tx === tx && b.ty === ty && !b.sinking) { b.life = M.block.life; b.top = true; b.power = power; b.seq = ++k.seq; return b; } // raised anew: its life and its top restored
  if (!compassTileOk(g, tx, ty) || !clearTile(g, tx, ty, ax, ay)) { k.stats.refused++; return null; }
  const b = oldest(k.blocks); if (b.on) b.on = false; // the oldest sinks at once to make room
  Object.assign(b, { on: true, tx, ty, x: tx + .5, y: ty + .5, base: groundAt(g, tx, ty + .1), h: 0, age: 0, life: M.block.life, sinking: false, top: true, spin: 0, spinTick: 0, rockTick: 0, seq: ++k.seq, power });
  k.stats.blocks++; return b;
}
function raiseSpire(g, k, tx, ty, ax, ay, power) {
  if (!compassTileOk(g, tx, ty, true) || !clearTile(g, tx, ty, ax, ay)) { k.stats.refused++; return null; }
  for (const b of k.blocks) if (b.on && b.tx === tx && b.ty === ty) b.on = false; // a block there becomes the spire's foot
  const s = oldest(k.spires); if (s.on) s.on = false;
  const tree = earthMother(g);
  Object.assign(s, { on: true, tx, ty, x: tx + .5, y: ty + .5, base: groundAt(g, tx, ty + .1), h: 0, age: 0, life: M.spire.life, sinking: false, pulse: M.spire.pulse.every, tree, seedLeft: tree ? M.earthMother.seeds.seconds : 0, seedTick: 0, seq: ++k.seq, power });
  k.stats.spires++; return s;
}
// Where the tap's or a release's ground answer comes up: the target's tile, else `ahead` tiles along the aim.
function spot(g, t, d, ahead) {
  if (t) return { x: fx(t), y: fy(t), tx: Math.floor(t.x + .5), ty: Math.floor(t.y + .7) };
  const x = centreX(g) + d.x * ahead, y = centreY(g) + d.y * ahead; return { x, y, tx: Math.floor(x), ty: Math.floor(y + .25) };
}
function cadence(g, k, now, seconds) { k.ready = seconds * clamp(g.compassCooldownScale?.(), .1, 5, 1); if (g.player) g.player.attackReadyAt = now + k.ready * 1000; }

function tap(g, k, now, dir, power) {
  const d = aimOf(g, dir), dx = d.x, dy = d.y, t = compassTarget(g, dx, dy), cx = centreX(g), cy = centreY(g), T = M.tap;
  const at = spot(g, t, d, T.ahead), ax = t ? (at.x - cx) / (Math.hypot(at.x - cx, at.y - cy) || 1) : dx, ay = t ? (at.y - cy) / (Math.hypot(at.x - cx, at.y - cy) || 1) : dy;
  // The karambit's light slash in front of her (weak: the eruption is the blow).
  const cos = Math.cos(T.slashArc * Math.PI / 360);
  for (const e of g.enemies || []) { if (!strikable(g, e)) continue; const ex = fx(e) - cx, ey = fy(e) - cy, dd = Math.hypot(ex, ey); if (dd > T.slashReach + bodyPad(e) || (dd > EPS && (ex * ax + ey * ay) / dd < cos)) continue; blow(g, k, power, e, T.slash, now, 'slash', cx, cy); }
  // The eruption under the target, the splash round it, and the block.
  if (t) blow(g, k, power, t, T.share, now, 'erupt', at.x, at.y, T.stun, true);
  area(g, k, power, at.x, at.y, T.splashRadius, T.splash, now, 'splash', 0, t);
  raiseBlock(g, k, at.tx, at.ty, cx, cy, power); flash(k, 'erupt', at.x, at.y, T.splashRadius, ax, ay);
  // Arming (three taps) and the awakened spin (every third tap).
  k.taps++; if (!k.armed) { k.presses = Math.min(M.arm.presses, k.presses + 1); if (k.presses >= M.arm.presses) { k.armed = true; flash(k, 'armed', cx, cy, .6); } }
  if (awake(g) && k.taps % M.awakened.every === 0) for (const b of k.blocks) if (b.on && b.top && !b.sinking) { b.spin = M.awakened.seconds; b.spinTick = M.awakened.tick; b.rockTick = 0; }
  k.swing = (k.swing + 1) % 2; cadence(g, k, now, T.cadence);
  g.compassVisual?.(k.swing ? 'tap-b' : 'tap-a', now, { x: ax, y: ay }, T.cadence + .1);
}
function volley(g, k, now, dir, power) {
  const d = aimOf(g, dir), t = compassTarget(g, d.x, d.y); let n = 0;
  for (const b of k.blocks) {
    if (!b.on || !b.top || b.sinking || b.h < .5) continue; const q = k.tiles.find((q) => !q.on) || null; if (!q) break;
    const tx = t ? fx(t) : centreX(g) + d.x * M.volley.range, ty = t ? fy(t) : centreY(g) + d.y * M.volley.range, dx = tx - b.x, dy = ty - b.y, L = Math.hypot(dx, dy) || 1;
    Object.assign(q, { on: true, x: b.x, y: b.y, z: b.h, dx: dx / L, dy: dy / L, left: M.volley.range + 1, age: 0, spin: 0, power }); q.hits.n = 0;
    b.top = false; b.spin = 0; n++; k.stats.tiles++; flash(k, 'pop', b.x, b.y, .4);
  }
  if (!n) { if (g.message !== undefined) g.message = M.messages.noBlocks; cadence(g, k, now, .2); return false; }
  cadence(g, k, now, M.volley.cadence); g.compassVisual?.('volley', now, d, M.volley.cadence + .15); return true;
}
function spireRelease(g, k, now, dir, power) {
  const d = aimOf(g, dir), t = compassTarget(g, d.x, d.y), at = spot(g, t, d, M.tap.ahead + 1), cx = centreX(g), cy = centreY(g);
  if (t) blow(g, k, power, t, M.spire.share, now, 'spire', at.x, at.y, M.spire.stun, true);
  area(g, k, power, at.x, at.y, M.spire.radius, M.tap.splash * 1.5, now, 'splash', M.spire.stun * .5, t);
  raiseSpire(g, k, at.tx, at.ty, cx, cy, power); flash(k, 'spire', at.x, at.y, M.spire.radius);
  cadence(g, k, now, M.spire.cadence); g.compassVisual?.('spire', now, d, M.spire.cadence + .25);
}
function fullRelease(g, k, now, dir, power) {
  const d = aimOf(g, dir), t = compassTarget(g, d.x, d.y), at = spot(g, t, d, M.tap.ahead + 1.5), U = M.upheaval;
  k.armed = false; k.presses = 0; // the charge is spent
  area(g, k, power, at.x, at.y, U.radius, U.share, now, 'upheaval', U.stun);
  const w = oldest(k.worms); if (w.on) burst(g, k, w, now);
  Object.assign(w, { on: true, x: at.x, y: at.y, dir: Math.atan2(d.y, d.x), age: 0, power, rooted: earthMother(g), seq: ++k.seq, tick: 0, beamTick: 0, burst: false, heaved: true, a0: Math.atan2(d.y, d.x) - M.worm.beamSweep / 2 });
  k.stats.worms++; flash(k, 'upheaval', at.x, at.y, U.radius);
  cadence(g, k, now, U.cadence); g.compassVisual?.('full', now, d, U.cadence + .5); if (g.message !== undefined) g.message = M.messages.worm;
}

// Forestroke (spell-cast.ts forestrokeMoves). compassFireReady: the full band could go now (the Compass in hand, nothing held,
// not blocked). compassFire: the Upheaval and its engine worm at once, as an armed full release (not a perfect one); the charge is
// spent. compassGrindable / compassGrind: the standing blocks' top tiles that the awakened count would set spinning (0: none),
// and setting them spinning now; the tap count is brought to its next multiple, as the count's tap would leave it.
export function compassFireReady(g, now = 0) { const k = compassState(g); if (k.where !== where(g)) cleanArea(g, k); return active(g) && g.player?.hp > 0 && !k.hold && !g.compassBlocked?.(now); }
export function compassFire(g, now = 0) { if (!compassFireReady(g, now)) return false; const k = compassState(g); fullRelease(g, k, now, null, power(g, now)); return true; }
export function compassGrindable(g) { let n = 0; for (const b of g.compass?.blocks || []) if (b.on && b.top && !b.sinking) n++; return n; }
export function compassGrind(g) {
  const k = compassState(g); let n = 0; for (const b of k.blocks) if (b.on && b.top && !b.sinking) { b.spin = M.awakened.seconds; b.spinTick = M.awakened.tick; b.rockTick = 0; n++; }
  if (n) { const e = M.awakened.every, t = Math.max(0, Math.floor(Number(k.taps) || 0)); k.taps = t + (e - (t % e)); } return n;
}
// ---------------------------------------------------------------- the press and the hold
export function compassBands(k = 1) {
  const q = clamp(k, .05, 1, 1), B = M.bands; BANDS.small = B.small * q; BANDS.full = B.full * q; BANDS.max = BANDS.full + (B.max - B.full) * Math.min(M.breath.longCap, 1 / q); return BANDS;
}
const BANDS = { small: 0, full: 0, max: 0 };
const breathK = (g) => clamp(g.compassChargeScale?.(M.breath.span) ?? g.chargeQuicken?.(M.breath.span), .05, 1, 1);
// The band a hold of `heldFor` s past the grace releases (unarmed, never the full band).
export function compassBand(heldFor, k = 1, armed = true) { const b = compassBands(k), h = finite(heldFor); return h >= b.full && armed ? 'full' : h >= b.small ? 'medium' : 'small'; }
const power = (g, now) => clamp(g.compassPower?.(now), 0, 1e9, 1);
export function compassPress(g, now = 0, dir = null, actionName = null) {
  const k = compassState(g); if (k.where !== where(g)) cleanArea(g, k);
  if (!active(g) || !(g.player?.hp > 0) || k.hold || k.releaseLatch || g.compassBlocked?.(now)) return false;
  const d = dir && Number.isFinite(dir.x) && Number.isFinite(dir.y) && Math.hypot(dir.x, dir.y) > EPS ? { x: dir.x, y: dir.y } : null;
  if (k.ready > EPS) { if (k.buffer) return false; k.buffer = { action: actionName || 'attack', elapsed: 0, released: !actionName, dir: d }; return true; }
  if (!actionName) { tap(g, k, now, d, power(g, now)); return true; }
  k.hold = { action: actionName, elapsed: 0, dir: d, power: power(g, now), released: false, shown: false }; return true;
}
function release(g, k, now) {
  const h = k.hold; k.hold = null; if (!h) return;
  const G = M.hold.grace; if (h.elapsed < G - EPS) { tap(g, k, now, h.dir, h.power); return; }
  const band = compassBand(h.elapsed - G, breathK(g), k.armed);
  if (band === 'small') volley(g, k, now, h.dir, h.power); else if (band === 'medium') spireRelease(g, k, now, h.dir, h.power);
  else { const perfect = !h.auto && compassPerfect(g, h.elapsed - G); fullRelease(g, k, now, h.dir, h.power * perfectMul(perfect)); if (perfect && g.message !== undefined) g.message = perfectMessage(M.name); } // a perfect release (charge-ring.ts): the Upheaval and its worm strike harder
}
// The perfect window (charge-ring.ts) for a hold `heldFor` s past the grace: it opens with the full band (armed only).
export function compassPerfect(g, heldFor) { const kk = breathK(g), b = compassBands(kk); return ladderPerfect(heldFor, b.full, b.max, kk, windowOf(g)); }
function tickHold(g, k, dt, now, input) {
  const h = k.hold; if (!h) return;
  const held = !h.released && !!input?.held?.(h.action); if (held) h.elapsed += dt;
  if (h.elapsed > M.hold.grace && !h.shown) { h.shown = true; g.compassVisual?.('charge', now, h.dir || g.save?.lastAim, M.bands.max + 1); }
  if (held && h.elapsed - M.hold.grace < compassBands(breathK(g)).max) return;
  if (held) { k.releaseLatch = true; h.auto = true; } // held to the cap: it releases itself (never perfect), and waits for Attack to be let go
  release(g, k, now);
}
function tickBuffer(g, k, dt, now, input) {
  const b = k.buffer; if (!b) return false;
  if (!b.released) { if (input?.held?.(b.action)) b.elapsed = Math.min(60, b.elapsed + dt); else b.released = true; }
  if (k.ready > EPS || k.hold) return false; k.buffer = null; if (!active(g) || g.compassBlocked?.(now)) return false;
  k.hold = { action: b.action, elapsed: b.elapsed, dir: b.dir, power: power(g, now), released: b.released, shown: false }; if (b.released) release(g, k, now); return true;
}

// ---------------------------------------------------------------- the world
function tickBlock(g, k, b, dt, now) {
  b.age += dt; b.life -= dt; const B = M.block;
  if (b.life <= 0 && !b.sinking) b.sinking = true;
  b.h = b.sinking ? Math.max(0, b.h - dt * B.height / B.sink) : Math.min(B.height, b.h + dt * B.height / B.rise);
  if (b.sinking && b.h <= 0) { b.on = false; return; }
  if (b.spin > 0 && b.top) { b.spin -= dt; b.spinTick -= dt; const A = M.awakened;
    while (b.spinTick <= 0 && b.spin > -A.tick) { b.spinTick += A.tick; area(g, k, b.power || power(g, now), b.x, b.y, A.radius, A.share, now, 'grind'); }
    if (earthMother(g)) { const R = M.earthMother.rocks; b.rockTick -= dt; if (b.rockTick <= 0) { b.rockTick += R.every;
      const off = h32(b.seq * 31 + Math.round(b.age * 10)) * Math.PI * 2; for (let i = 0; i < R.count; i++) { const q = k.rocks.find((q) => !q.on) || null; if (!q) break; const a = off + i * Math.PI * 2 / R.count;
        Object.assign(q, { on: true, x: b.x, y: b.y, dx: Math.cos(a), dy: Math.sin(a), left: R.range, power: power(g, now) }); k.stats.rocks++; } } }
    if (b.spin <= 0) b.spin = 0; }
}
function tickSpire(g, k, s, dt, now) {
  s.age += dt; s.life -= dt; const S = M.spire;
  if (s.life <= 0 && !s.sinking) s.sinking = true;
  s.h = s.sinking ? Math.max(0, s.h - dt * S.height / S.sink) : Math.min(S.height, s.h + dt * S.height / S.rise);
  if (s.sinking && s.h <= 0) { s.on = false; return; }
  if (s.sinking) return;
  s.pulse -= dt; if (s.pulse <= 0) { s.pulse += S.pulse.every; area(g, k, s.power || power(g, now), s.x, s.y, S.pulse.radius, S.pulse.share, now, 'pulse'); flash(k, 'pulse', s.x, s.y, S.pulse.radius); }
  if (s.tree && s.seedLeft > 0 && s.h >= S.height - EPS) { const E = M.earthMother.seeds; s.seedLeft -= dt; s.seedTick -= dt;
    while (s.seedTick <= 0) { s.seedTick += E.every; const q = k.seeds.find((q) => !q.on) || null; if (!q) break; const n = s.seq * 977 + Math.round(s.seedLeft * 100), a = h32(n) * Math.PI * 2, r = Math.sqrt(h32(n + 7)) * E.radius;
      Object.assign(q, { on: true, x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r, t: 0, power: s.power || power(g, now) }); k.stats.seeds++; } }
}
// The worm's phases (seconds from its burst): emerge, thrash, rear, beam, collapse (the cables), then gone.
export function wormPhase(age) { const W = M.worm; let t = age; if ((t -= W.emerge) < 0) return 'emerge'; if ((t -= W.thrash) < 0) return 'thrash'; if ((t -= W.rear) < 0) return 'rear'; if ((t -= W.beam) < 0) return 'beam'; if ((t -= W.collapse) < 0) return 'collapse'; return 'done'; }
export const WORM_SPAN = M.worm.emerge + M.worm.thrash + M.worm.rear + M.worm.beam + M.worm.collapse;
// A point along the worm's body (u 0 = the head, 1 = the tail) at `age`, written into `out` (no allocation).
export function wormPoint(w, u, age, out) {
  const W = M.worm, sway = Math.sin(age * W.swayHz * Math.PI * 2 + u * 3.2) * W.sway * (1 - u * .5) * (wormPhase(age) === 'thrash' ? 1 : .35);
  const c = Math.cos(w.dir), s = Math.sin(w.dir), along = (.5 - u) * W.length; out.x = w.x + c * along - s * sway; out.y = w.y + s * along + c * sway; return out;
}
export function wormBeamAngle(w) { const W = M.worm, t = clamp((w.age - W.emerge - W.thrash - W.rear) / W.beam, 0, 1); return w.a0 + W.beamSweep * t; }
const WP = { x: 0, y: 0 };
function tickWorm(g, k, w, dt, now) {
  w.age += dt; const W = M.worm, ph = wormPhase(w.age);
  if (ph === 'thrash') { w.tick -= dt; if (w.tick <= 0) { w.tick += W.thrashTick;
    for (const e of g.enemies || []) { if (!strikable(g, e)) continue; let hit = false; for (let i = 0; i <= 6 && !hit; i++) { wormPoint(w, i / 6, w.age, WP); if (Math.hypot(fx(e) - WP.x, fy(e) - WP.y) <= W.body + .3 + bodyPad(e)) hit = true; }
      if (hit) blow(g, k, w.power, e, W.thrashShare, now, 'thrash', WP.x, WP.y, .1); } } }
  if (ph === 'beam') { w.beamTick -= dt; if (w.beamTick <= 0) { w.beamTick += W.beamTick; k.stats.beams++;
    wormPoint(w, 0, w.age, WP); const a = wormBeamAngle(w), c = Math.cos(a), s = Math.sin(a);
    for (const e of g.enemies || []) { if (!strikable(g, e)) continue; const ex = fx(e) - WP.x, ey = fy(e) - WP.y, along = ex * c + ey * s; if (along < -.3 || along > W.beamRange) continue;
      if (Math.abs(-ex * s + ey * c) <= W.beamWidth + bodyPad(e)) blow(g, k, w.power, e, W.beamShare, now, 'beam', WP.x + c * along, WP.y + s * along); } } }
  if ((ph === 'collapse' || ph === 'done') && !w.burst) burst(g, k, w, now);
  if (ph === 'done') w.on = false;
}
// The collapse: cables (and with Earth Mother thorned roots) whip outward in snaking lines from where the worm fell.
function burst(g, k, w, now) {
  w.burst = true; const W = M.worm, roots = w.rooted ? M.earthMother.roots.count : 0, n = W.cables + roots;
  for (let i = 0; i < n; i++) { const q = k.cables.find((q) => !q.on) || null; if (!q) break; const root = i >= W.cables, j = root ? i - W.cables : i, m = root ? roots : W.cables;
    const ang = w.dir + (j + (root ? .5 : 0)) * Math.PI * 2 / m + (h32(w.seq * 13 + i) - .5) * .3;
    Object.assign(q, { on: true, root, x0: w.x, y0: w.y, ang, s: 0, range: W.cableRange * (.85 + .3 * h32(w.seq * 7 + i)), phase: h32(w.seq * 3 + i) * Math.PI * 2, power: w.power, linger: 0, x: w.x, y: w.y }); q.hits.n = 0; k.stats.cables++; }
  flash(k, 'collapse', w.x, w.y, 1.4);
}
// A point `s` tiles along cable `q` (its snaking line), into `out`.
export function cablePoint(q, s, out) { const W = M.worm, c = Math.cos(q.ang), sn = Math.sin(q.ang), lat = Math.sin(s * W.cableWave + q.phase) * W.cableAmp * Math.min(1, s / 1.2);
  out.x = q.x0 + c * s - sn * lat; out.y = q.y0 + sn * s + c * lat; return out; }
function tickCable(g, k, q, dt, now) {
  const W = M.worm; if (q.s >= q.range) { q.linger += dt; if (q.linger >= W.linger) q.on = false; return; }
  const open = g.compassOpen; let budget = W.cableSpeed * dt;
  for (let st = 0; st < P.steps && budget > EPS; st++) { const step = Math.min(P.maxStep, budget); budget -= step; q.s = Math.min(q.range, q.s + step); cablePoint(q, q.s, WP);
    if (typeof open === 'function' && open.call(g, WP.x, WP.y) === false) { q.range = q.s; }
    q.x = WP.x; q.y = WP.y;
    for (const e of g.enemies || []) { if (!strikable(g, e)) continue; if (e.illusion) { if (Math.hypot(fx(e) - q.x, fy(e) - q.y) <= W.cableWidth + bodyPad(e)) shatter(g, e); continue; } const id = String(e.id); if (seen(q.hits, id) || Math.hypot(fx(e) - q.x, fy(e) - q.y) > W.cableWidth + bodyPad(e)) continue; if (!mark(q.hits, id)) break;
      blow(g, k, q.power, e, q.root ? M.earthMother.roots.share : W.cableShare, now, q.root ? 'root' : 'cable', q.x, q.y, .15); }
    if (q.s >= q.range) { if (q.root) briar(k, q.x, q.y, q.power); break; } }
}
function briar(k, x, y, power) { const B = M.earthMother.briars; let q = k.briars.find((q) => !q.on) || null; if (!q) { q = k.briars[0]; for (const b of k.briars) if (b.life < q.life) q = b; }
  Object.assign(q, { on: true, x, y, life: B.life, tick: 0, power }); k.stats.briars++; }
function tickTile(g, k, q, dt, now) {
  q.age += dt; q.spin += dt * M.awakened.spin; q.z = Math.max(M.volley.lift * .6, q.z - dt * .4); let budget = Math.min(q.left, M.volley.speed * dt);
  if (q.age < M.volley.pop) { q.z += dt * 3; return; } // the pop: it leaps off the block before it flies
  for (let st = 0; st < P.steps && budget > EPS && q.on; st++) { const step = Math.min(P.maxStep, budget); budget -= step; const nx = q.x + q.dx * step, ny = q.y + q.dy * step;
    if (typeof g.compassOpen === 'function' && g.compassOpen(nx, ny) === false) { q.on = false; flash(k, 'shatter', q.x, q.y, .4); return; }
    q.x = nx; q.y = ny; q.left -= step;
    for (const e of g.enemies || []) { if (!strikable(g, e)) continue; if (e.illusion) { if (Math.hypot(fx(e) - q.x, fy(e) - q.y) <= M.volley.radius + .3 + bodyPad(e)) shatter(g, e); continue; } const id = String(e.id); if (seen(q.hits, id) || Math.hypot(fx(e) - q.x, fy(e) - q.y) > M.volley.radius + .3 + bodyPad(e)) continue; if (!mark(q.hits, id)) { q.on = false; return; }
      blow(g, k, q.power, e, M.volley.share, now, 'tile', q.x, q.y, .1, q.hits.n === 1); flash(k, 'hit', q.x, q.y, .3, q.dx, q.dy); } }
  if (q.left <= EPS) { q.on = false; flash(k, 'shatter', q.x, q.y, .4); }
}
function tickRock(g, k, q, dt, now) {
  const R = M.earthMother.rocks; let budget = Math.min(q.left, R.speed * dt);
  for (let st = 0; st < 16 && budget > EPS; st++) { const step = Math.min(P.maxStep, budget); budget -= step; q.x += q.dx * step; q.y += q.dy * step; q.left -= step;
    if (typeof g.compassOpen === 'function' && g.compassOpen(q.x, q.y) === false) { q.on = false; return; }
    for (const e of g.enemies || []) if (strikable(g, e) && Math.hypot(fx(e) - q.x, fy(e) - q.y) <= R.radius + .3 + bodyPad(e)) { blow(g, k, q.power, e, R.share, now, 'rock', q.x, q.y); q.on = false; return; } }
  if (q.left <= EPS) q.on = false;
}
function tickSeed(g, k, q, dt, now) { const E = M.earthMother.seeds; q.t += dt / E.fall; if (q.t < 1) return; q.on = false; area(g, k, q.power, q.x, q.y, E.burst, E.share, now, 'seed'); flash(k, 'seed', q.x, q.y, E.burst); }
function tickBriar(g, k, q, dt, now) { const B = M.earthMother.briars; q.life -= dt; if (q.life <= 0) { q.on = false; return; } q.tick -= dt; if (q.tick > 0) return; q.tick += B.tick;
  for (const e of g.enemies || []) { if (!strikable(g, e) || Math.hypot(fx(e) - q.x, fy(e) - q.y) > B.radius + bodyPad(e)) continue; if (e.illusion) { shatter(g, e); continue; } blow(g, k, q.power, e, B.share, now, 'briar', q.x, q.y); if (typeof g.compassSlow === 'function') g.compassSlow(e, B.slow, B.slowMs, now); } }

// ---------------------------------------------------------------- standing on them
function rebuildSolids(g, k) {
  const S = SOLIDS; S.n = 0; S.map = g.map || null; const s = M.block.inset;
  for (const b of k.blocks) if (b.on) { const i = S.n++; S.x0[i] = b.tx + s; S.y0[i] = b.ty + s; S.base[i] = b.base; S.top[i] = b.base + b.h; S.spire[i] = 0; }
  for (const q of k.spires) if (q.on) { const i = S.n++; S.x0[i] = q.tx + s; S.y0[i] = q.ty + s; S.base[i] = q.base; S.top[i] = q.base + q.h; S.spire[i] = 1; }
}
// The highest surface under her feet now (absolute levels), or -Infinity; `spire` set if it is a spire's.
const UNDER = { top: -Infinity, spire: false };
function under(px, py) { const S = SOLIDS; UNDER.top = -Infinity; UNDER.spire = false; for (let i = 0; i < S.n; i++) if (S.top[i] - S.base[i] > .02 && pointIn(px, py, i) && S.top[i] > UNDER.top) { UNDER.top = S.top[i]; UNDER.spire = !!S.spire[i]; } return UNDER; }
function tickStand(g, k, dt) {
  const p = g.player, st = k.stand; if (!p) return; const px = p.x + .5, py = p.y + M.stand.feetY, ground = finite(g.compassGround?.(p.x, p.y), 0), u = under(px, py), Z = M.stand;
  st.ground = ground;
  if (!st.on && u.top > ground + .02) { st.on = true; st.z = ground; } // stepped, jumped or was raised onto it
  if (st.on) {
    if (u.top > ground + .02) { if (u.top > st.z) st.z = Math.min(u.top, st.z + dt * (u.spire ? Z.ride : Z.climb)); else st.z = Math.max(u.top, st.z - dt * Z.lower); }
    else { st.z -= dt * Z.lower; if (st.z <= ground + 1e-3) { st.on = false; st.z = ground; } } // off the edge, or it sank: lowered gently, never a fall
  }
  st.lift = st.on ? Math.max(0, st.z - ground) : 0;
  p.compassLevel = st.on ? st.z : ground;
}
// The Wayfarer's footing on the compass's ground (absolute levels), or NaN when she stands on the world (game.ts playerLevel).
export const compassFooting = (g) => { const st = g?.compass?.stand; return st?.on ? st.z : NaN; };
// Her height over the ground under her, in levels (both views lift her by it).
export const compassLift = (g) => { const st = g?.compass?.stand; return st?.on ? Math.max(0, finite(st.lift)) : 0; };

// ---------------------------------------------------------------- the frame
export function tickCompass(g, dt, now = 0, input = null) {
  const k = g.compass; if (!k) return; if (k.where !== where(g)) cleanArea(g, k);
  if (!(g.player?.hp > 0)) { cleanArea(g, k); return; }
  const t = clamp(dt, 0, 1);
  if (!input?.held?.('attack')) k.releaseLatch = false;
  if ((!active(g) || g.compassBlocked?.(now)) && (k.hold || k.buffer)) { k.hold = null; k.buffer = null; k.releaseLatch = true; } // a dodge, a stun, a swap: the charge is let down (the armed charge kept)
  if (!active(g)) { k.armed = false; k.presses = 0; }
  const steps = Math.max(1, Math.min(P.substeps, Math.ceil(t / .04))), step = t / steps;
  for (let i = 0; i < steps; i++) {
    const tNow = now - (t - step * (i + 1)) * 1000; k.ready = Math.max(0, k.ready - step);
    if (!tickBuffer(g, k, step, tNow, input)) tickHold(g, k, step, tNow, input);
    for (const b of k.blocks) if (b.on) tickBlock(g, k, b, step, tNow);
    for (const s of k.spires) if (s.on) tickSpire(g, k, s, step, tNow);
    for (const q of k.tiles) if (q.on) tickTile(g, k, q, step, tNow);
    for (const w of k.worms) if (w.on) tickWorm(g, k, w, step, tNow);
    for (const q of k.cables) if (q.on) tickCable(g, k, q, step, tNow);
    for (const q of k.seeds) if (q.on) tickSeed(g, k, q, step, tNow);
    for (const q of k.rocks) if (q.on) tickRock(g, k, q, step, tNow);
    for (const q of k.briars) if (q.on) tickBriar(g, k, q, step, tNow);
    for (const q of k.flashes) if (q.on) { q.life -= step; if (q.life <= 0) q.on = false; }
    rebuildSolids(g, k); tickStand(g, k, step);
  }
}
// The HUD's line: the band while held (and whether the full band is open), else the blocks standing and the charge.
export function compassHud(g) {
  const k = g?.compass, h = k?.hold, kk = breathK(g), b = compassBands(kk), held = h ? Math.max(0, h.elapsed - M.hold.grace) : 0;
  let blocks = 0, spires = 0; if (k) { for (const q of k.blocks) if (q.on) blocks++; for (const q of k.spires) if (q.on) spires++; }
  return { holding: !!h && h.elapsed >= M.hold.grace, band: h ? compassBand(held, kk, !!k.armed) : null, charge: h ? clamp(held / (k.armed ? b.max : b.full), 0, 1) : 0, armed: !!k?.armed, presses: k ? k.presses : 0, blocks, spires, ready: k ? k.ready : 0, small: b.small, full: b.full, max: b.max };
}
// Live counts (tests and the lab).
export function liveCompass(g) { const k = g?.compass, n = { blocks: 0, spires: 0, tiles: 0, worms: 0, cables: 0, seeds: 0, rocks: 0, briars: 0, flashes: 0 }; if (!k) return n;
  for (const key of Object.keys(n)) for (const q of k[key]) if (q.on) n[key]++; return n; }
