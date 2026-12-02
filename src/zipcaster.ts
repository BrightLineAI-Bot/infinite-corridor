// The Zipcaster and Rocket Rain (Tim, 2026-11-30). A tool: each use fires homing rockets that zip across the field, spread over
// different foes, and burst in a small blast when they reach one. This module holds the numbers, the find, the fixed pools and the
// drawings; game.ts calls it (fireSecondary: zipPress; update: tickZipcaster; the blows: zipBlow).
//
// A SHOT (ZIPCASTER.salvo): `base` rockets; awakened, the existing awakened-tool fan (weapon-arts.ts / progression.ts "tool-fan",
// Fanned shots) adds `fan` more at `fanShare` of a rocket's power, as it adds two shots at half power to every other tool; each
// Echo glyph in the tool adds `perEcho` more at `echoShare` (in place of the Echo's delayed copy of the shot), never more than `max`
// rockets a shot. They leave her fanned `spread` radians apart, and each takes its own foe: the up to `max` nearest within `seek`
// tiles, one each (with fewer foes than rockets they go round them again), so a salvo spreads over a crowd.
//
// A ROCKET (ZIPCASTER.rocket): flies `speed` tiles a second. For its first `home` s it turns toward its foe at most `turn`
// radians a second (decent homing, not perfect: a foe that steps aside can be missed); after that it flies straight. It bursts on
// reaching any foe (within `radius` of its body), on a wall or at the end of its `life`: every foe within `blast` tiles takes the
// rocket's power (game.ts zipBlow: the tool glyphs, on-hit effects, the Wayfarer's damage scale). A fixed pool of `pool` rockets
// (a further one replaces the oldest).
//
// DAMAGE (game.ts zipPower): (`damage` + the tool bonus of Might and Finesse together, items.ts SCALING_BLENDS 'might+stamina') x Might Mastery at
// half strength x the tool glyphs' damage x armour attack damage x the general Might-kit passives that strengthen the other
// physical tools (Ember Form, Spellblade and Charged Air while a spell runs, Shadow Boxing). The blast grows with Charged Air (the
// Great Sweep's size passive: its `blast` x, 1.3) and Ember Form's reach. Cluster Shell (the Rift Bombard's bomblets) never applies:
// the rockets are not Bombard shells and never enter the shared shot list Cluster Shell reads.
//
// ROCKET RAIN (ROCKET_RAIN): every `every`th Zipcaster shot (the count is durable, save.zipcaster.shots) also calls a rain of
// rockets from the sky: `perSpot` rockets onto each of up to `spots` places, each the spot a foe within `near` tiles of her stood
// on when it was called (none near: along her aim), a little apart (`jitter`). Each falls for `fall` s (`stagger` s after the one
// before) and bursts in `radius` for `share` of a rocket's power. Its telegraph is that circle and nothing else (release 1123:
// pink only where a blow will land). A fixed pool of `spots` x `perSpot` drops.
//
// FINDING IT (ZIP_FIND): first had as a rare world find, never forged; once found it joins the enemy drops (items.ts FOUND_LOOT): one rocketeer's cache per world in the open
// world, laid after generation as the very last object of its section (game.ts loadArea, after the Sentinel Rig's harness), on a
// section chosen from the seed by a versioned hash and recorded the first time (the first candidate not yet explored, so ground a
// journey has seen never changes). Not gated by any Infinite tier, and no tier gives it.
//
// Save (additive at schema 14; ensureZipcaster from types.ts freshSave and migrateSave): save.zipcaster =
//   { v: 1, shots: 0..every-1, unlocked: bool (found: it drops as loot from then on, items.ts FOUND_LOOT), find: null | { v, i, rx, ry, state, x?, y? } }. Unknown fields kept. Rockets and drops in the air
// are runtime only (dropped on reload, as a flying shot is); the shot count resumes exactly.
//
// Bounds: fixed pools per Game (game.zipcaster: `rocket.pool` rockets, ROCKET_RAIN drops, `flashes` bursts, a `salvo.max` pick
// list); nothing allocated per frame apart from Close View's capture closures; everything on the update's dt.
import { hashSeed } from "./random.ts";

export const ZIPCASTER = Object.freeze({
  name: "Zipcaster", key: "secondary-zipcaster", property: "rockets",
  text: "A wrist launcher that fires little homing rockets. Each shot finds its own foe; every ninth calls a rain of rockets from the sky. Echo glyphs add rockets.",
  damage: 9, // the base of a rocket's power (items.ts RANGED_WEAPONS["secondary-zipcaster"].damage)
  share: 1.15, // a rocket's share of that power (balance pass 2026-11-30: one rocket a shot sits with the Needle Caster and Hammerfall)
  cooldown: .55, // seconds between shots, before the tool's cooldown modifiers
  salvo: Object.freeze({ base: 1, fan: 2, fanShare: .5, perEcho: 1, echoShare: .5, max: 5, spread: .34 }),
  rocket: Object.freeze({ speed: 10.5, turn: 4.2, home: .7, life: 1.5, radius: .22, blast: .62, stun: .12, seek: 9, pool: 16, launch: .35 }),
  flashes: 12, flash: .28,
  smoke: Object.freeze({ pool: 32, every: .04, life: .45 }), // each rocket's trail: a puff every `every` s into a fixed ring of `pool`, fading over `life` (presentation)
  item: Object.freeze({ tier: "epic", above: 2 }),
  colors: Object.freeze({ body: "#d8dee5", nose: "#e2574a", fin: "#4b525a", flame: "#ffc35a", flameHot: "#fff1b8", smoke: "rgba(170,170,170,", blast: "#ff9d4a", blastCore: "#fff1b8", tele: "rgba(255,96,170,", pod: "#3b4049", podHi: "#8e969f" }),
});
export const ROCKET_RAIN = Object.freeze({ every: 9, spots: 3, perSpot: 2, near: 9, jitter: .35, fall: .6, stagger: .1, height: 5, share: .55, radius: .7, stun: .15 });
export const ZIP_FIND = Object.freeze({
  v: 1, key: "zipcaster-find:v1", // a new placement rule takes a new key, never a change to this one
  ring: Object.freeze({ min: 10, max: 20 }), // sections from Ember Refuge (|rx| + |ry|)
  tries: 64, scent: 2, away: 5, edge: 2,
  name: "A rocketeer's cache", opened: "A rocketeer's cache, emptied",
  drawn: 1.4,
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export const isZipcaster = (item) => !!item && (item.id === ZIPCASTER.key || item.name === ZIPCASTER.name);
// Rockets a shot fires: awakened (the fan) and with `echoes` Echo glyphs in the tool.
export function salvoCount(awakened = false, echoes = 0) {
  const S = ZIPCASTER.salvo; return Math.max(1, Math.min(S.max, S.base + (awakened ? S.fan : 0) + S.perEcho * Math.max(0, Math.floor(Number(echoes) || 0))));
}
// The share of a rocket's power the i-th rocket of a salvo carries (the first is whole; the fan's next, then the Echo's).
export function salvoShare(i, awakened = false) { const S = ZIPCASTER.salvo; return i < S.base ? 1 : awakened && i < S.base + S.fan ? S.fanShare : S.echoShare; }
// Its launch heading's turn from the aim (radians): 0, then alternating either side, wider each pair.
export const salvoOffset = (i) => (i === 0 ? 0 : (i % 2 ? 1 : -1) * ZIPCASTER.salvo.spread * Math.ceil(i / 2));

// ---------------------------------------------------------------- the save and the item
function normalFind(f) {
  if (!plain(f) || !Number.isInteger(f.rx) || !Number.isInteger(f.ry) || !["waiting", "opened"].includes(f.state)) return null;
  const out = { ...f, v: ZIP_FIND.v, i: Math.max(0, Math.floor(Number(f.i) || 0)) };
  if (!(Number.isFinite(out.x) && Number.isFinite(out.y))) { delete out.x; delete out.y; }
  return out;
}
export function ensureZipcaster(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.zipcaster) ? save.zipcaster : {};
  save.zipcaster = { ...raw, v: 1, shots: Math.floor(num(raw.shots, 0, ROCKET_RAIN.every - 1)), unlocked: raw.unlocked === true || raw.find?.state === "opened", find: normalFind(raw.find) };
  return save.zipcaster;
}
const record = (save) => (plain(save?.zipcaster) && save.zipcaster.v === 1 ? save.zipcaster : ensureZipcaster(save));
export function zipItem(save) {
  const T = ZIPCASTER.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above;
  return { id: ZIPCASTER.key, name: ZIPCASTER.name, slot: "secondary", power, basePower: power, upgradeRank: 0, property: ZIPCASTER.property, tier: T.tier, affixes: [] };
}

// ---------------------------------------------------------------- the find
export function zipFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${ZIP_FIND.key}:${i}`), R = ZIP_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
export function chooseZipFind(save, from = 0) {
  const F = record(save); if (!F) return null;
  if (F.find && from <= F.find.i) return F.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + ZIP_FIND.tries; i++) { const c = zipFindCandidate(save.seed, i); if (!explored[`${c.rx},${c.ry}`]) return (F.find = { v: ZIP_FIND.v, i, rx: c.rx, ry: c.ry, state: "waiting" }); }
  return F.find = null;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openSpot(map, seed, rx, ry) {
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = ZIP_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= ZIP_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) open.push(t);
  return open.length ? open[hashSeed(`${seed}:${ZIP_FIND.key}-at:${rx},${ry}`) % open.length] : null;
}
export const zipCacheObject = (find) => ({ id: `zip-cache:${find.rx},${find.ry}`, kind: "zipCache", name: find.state === "opened" ? ZIP_FIND.opened : ZIP_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: "Take the Zipcaster" } });
export function layZipFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const f = chooseZipFind(save); if (!f || f.rx !== rx || f.ry !== ry) return null;
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { chooseZipFind(save, f.i + 1); return null; }
    f.x = at.x; f.y = at.y;
  }
  if (map.objects?.some((o) => o.kind === "zipCache")) return null;
  const o = zipCacheObject(f); (map.objects ||= []).push(o); return o;
}
export function zipScent(save, rx, ry) {
  const f = save?.zipcaster?.find; if (!f || f.state !== "waiting") return null;
  const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > ZIP_FIND.scent) return null;
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
  return `A whiff of rocket fuel and the far crackle of fireworks: a cache lies to the ${way}, no more than ${ZIP_FIND.scent} sections off.`;
}
export function openZipCache(save, o, store) {
  const F = record(save), f = F?.find;
  if (o?.kind !== "zipCache" || !f) return { ok: false, first: false, message: "Nothing here to take." };
  if (f.state === "opened") { Object.assign(o, { state: "opened", actions: [], name: ZIP_FIND.opened }); return { ok: true, first: false, message: "The cache is empty now." }; }
  const item = zipItem(save);
  if (typeof store === "function" && store(item) === false) return { ok: false, first: false, message: "Your pack is full: make room to take the Zipcaster." };
  Object.assign(o, { state: "opened", actions: [], name: ZIP_FIND.opened });
  f.state = "opened"; F.unlocked = true; // from now on it can drop as loot (items.ts FOUND_LOOT)
  return { ok: true, first: true, item, message: `A rocketeer's cache: the ${ZIPCASTER.name} is in your pack. Its rockets find their own foes; every ${ROCKET_RAIN.every}th shot calls a rain of them from the sky.` };
}

// ---------------------------------------------------------------- runtime (game.zipcaster, never saved)
const freshRocket = () => ({ on: false, x: 0, y: 0, dx: 1, dy: 0, foe: null, age: 0, power: 0, blast: 0 });
const freshDrop = () => ({ on: false, x: 0, y: 0, wait: 0, t: 0, power: 0, radius: 0, burst: 0 });
const freshFlash = () => ({ life: 0, max: 1, x: 0, y: 0, r: 0 });
const freshPuff = () => ({ life: 0, x: 0, y: 0 });
export function createZipPool(where = "") {
  return { where, rockets: Array.from({ length: ZIPCASTER.rocket.pool }, freshRocket), drops: Array.from({ length: ROCKET_RAIN.spots * ROCKET_RAIN.perSpot }, freshDrop),
    flashes: Array.from({ length: ZIPCASTER.flashes }, freshFlash), puffs: Array.from({ length: ZIPCASTER.smoke.pool }, freshPuff), puffAt: 0, picks: new Array(ZIPCASTER.salvo.max).fill(null), fired: -1e9 };
}
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
export const zipPool = (game) => (game.zipcaster ||= createZipPool(whereOf(game)));
export function clearZipcaster(game) {
  const K = game?.zipcaster; if (!K) return;
  for (const r of K.rockets) { r.on = false; r.foe = null; } for (const q of K.puffs) q.life = 0; for (const d of K.drops) { d.on = false; d.burst = 0; } for (const f of K.flashes) f.life = 0; for (let i = 0; i < K.picks.length; i++) K.picks[i] = null;
}
export const rocketsLive = (game) => { let n = 0; for (const r of game?.zipcaster?.rockets || []) if (r.on) n++; return n; };
export const dropsLive = (game) => { let n = 0; for (const d of game?.zipcaster?.drops || []) if (d.on) n++; return n; };
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const foeOk = (game, e) => (typeof game.miteFoeOk === "function" ? game.miteFoeOk(e) : !!e && !e.dead && e.hp > 0) && !e.hidden;
const openAt = (game, x, y) => (typeof game.artOpen === "function" ? game.artOpen(x, y) : true);
function flash(K, x, y, r) { let slot = K.flashes[0]; for (const f of K.flashes) { if (f.life <= 0) { slot = f; break; } if (f.life < slot.life) slot = f; } slot.life = ZIPCASTER.flash; slot.max = ZIPCASTER.flash; slot.x = x; slot.y = y; slot.r = r; }
// The up to `n` nearest foes within `reach` of (x, y) into K.picks, nearest first (null-filled); returns how many.
function pickNearest(game, K, x, y, reach, n) {
  const P = K.picks; let k = 0; for (let i = 0; i < P.length; i++) P[i] = null; n = Math.min(n, P.length);
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue; const d = Math.hypot(e.x + .5 - x, e.y + .45 - y); if (d > reach + bodyR(e)) continue;
    let at = k < n ? k : -1;
    if (at < 0) { const last = P[n - 1]; if (d >= Math.hypot(last.x + .5 - x, last.y + .45 - y)) continue; at = n - 1; } else k++;
    P[at] = e; for (let i = at; i > 0; i--) { const a = P[i - 1], b = P[i]; if (Math.hypot(a.x + .5 - x, a.y + .45 - y) <= Math.hypot(b.x + .5 - x, b.y + .45 - y)) break; P[i - 1] = b; P[i] = a; }
  }
  return k;
}
function rocketSlot(K) { let slot = null, old = null; for (const r of K.rockets) { if (!r.on) return r; if (!old || r.age > old.age) old = r; } return slot || old; }

// A press of the tool (game.ts fireSecondary). `dir` the aim. False: still recovering.
export function zipPress(game, now, dir) {
  const K = zipPool(game), Z = ZIPCASTER, R = Z.rocket, p = game.player;
  if (K.where !== whereOf(game)) { clearZipcaster(game); K.where = whereOf(game); }
  if (now < (game.toolReadyAt || 0) || !(p?.hp > 0)) return false;
  game.toolReadyAt = now + Z.cooldown * 1000 * (typeof game.toolCooldownScale === "function" ? game.toolCooldownScale() : 1);
  const m = Math.hypot(Number(dir?.x) || 0, Number(dir?.y) || 0), ax = m > 1e-6 ? dir.x / m : 1, ay = m > 1e-6 ? dir.y / m : 0;
  const awakened = !!game.save?.equipment?.secondary?.awakened, echoes = typeof game.zipEchoes === "function" ? game.zipEchoes() : 0, n = salvoCount(awakened, echoes);
  const power = Math.max(0, Number(typeof game.zipPower === "function" ? game.zipPower(now) : Z.damage) || 0), blast = R.blast * (typeof game.zipBlastScale === "function" ? game.zipBlastScale(now) : 1);
  const cx = p.x + .5, cy = p.y + .45, k = pickNearest(game, K, cx, cy, R.seek, n), base = Math.atan2(ay, ax);
  for (let i = 0; i < n; i++) {
    const r = rocketSlot(K), a = base + salvoOffset(i);
    Object.assign(r, { on: true, x: cx + Math.cos(a) * R.launch, y: cy + Math.sin(a) * R.launch, dx: Math.cos(a), dy: Math.sin(a), foe: k ? K.picks[i % k] : null, age: 0, power: power * salvoShare(i, awakened), blast });
  }
  for (let i = 0; i < K.picks.length; i++) K.picks[i] = null;
  K.fired = now;
  if (game.save) { game.save.lastAim = { x: ax, y: ay }; const F = record(game.save); F.shots += 1; if (F.shots >= ROCKET_RAIN.every) { F.shots = 0; rocketRain(game, now, power, ax, ay); } }
  if (typeof game.zipFired === "function") game.zipFired(now, { x: ax, y: ay }, n);
  return true;
}
// Rocket Rain: `perSpot` drops onto each of up to `spots` places (the foes near her, nearest first; none: along the aim).
export function rocketRain(game, now, power, ax = 1, ay = 0) {
  const K = zipPool(game), RR = ROCKET_RAIN, p = game.player, cx = p.x + .5, cy = p.y + .45, k = pickNearest(game, K, cx, cy, RR.near, RR.spots);
  const blast = RR.radius * (typeof game.zipBlastScale === "function" ? game.zipBlastScale(now) : 1); let n = 0;
  for (let s = 0; s < RR.spots; s++) {
    const e = k ? K.picks[s % k] : null, sx = e ? e.x + .5 : cx + ax * (3 + s), sy = e ? e.y + .45 : cy + ay * (3 + s);
    for (let j = 0; j < RR.perSpot; j++, n++) {
      const d = K.drops[n], a = (s * 2.4 + j * Math.PI) + (k > s ? 0 : .7), off = j === 0 && e ? 0 : RR.jitter;
      Object.assign(d, { on: true, x: sx + Math.cos(a) * off, y: sy + Math.sin(a) * off, wait: n * RR.stagger, t: 0, power: power * RR.share, radius: blast, burst: 0 });
    }
  }
  for (let i = 0; i < K.picks.length; i++) K.picks[i] = null;
  if (typeof game.zipRain === "function") game.zipRain(now);
  return n;
}
function burst(game, K, x, y, r, power, stun, now) {
  for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(e.x + .5 - x, e.y + .45 - y) <= r + Math.max(0, bodyR(e) - .38)) game.zipBlow(e, power, now, stun);
  flash(K, x, y, r);
}
function explode(game, K, r, now) { r.on = false; r.foe = null; burst(game, K, r.x, r.y, r.blast, r.power, ZIPCASTER.rocket.stun, now); }
function tickRocket(game, K, r, dt, now) {
  const R = ZIPCASTER.rocket; r.age += dt;
  if (r.foe && (r.foe.dead || !foeOk(game, r.foe))) r.foe = null;
  if (r.foe && r.age <= R.home) { // decent homing: turn toward the foe at most `turn` radians a second
    const want = Math.atan2(r.foe.y + .45 - r.y, r.foe.x + .5 - r.x), have = Math.atan2(r.dy, r.dx); let d = want - have;
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const step = Math.max(-R.turn * dt, Math.min(R.turn * dt, d)), a = have + step; r.dx = Math.cos(a); r.dy = Math.sin(a);
  }
  const dist = R.speed * dt, n = Math.max(1, Math.ceil(dist / .2)), d = dist / n;
  for (let i = 0; i < n; i++) {
    const nx = r.x + r.dx * d, ny = r.y + r.dy * d;
    if (!openAt(game, nx, ny)) { explode(game, K, r, now); return; }
    r.x = nx; r.y = ny;
    for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(e.x + .5 - r.x, e.y + .45 - r.y) < R.radius + bodyR(e)) { explode(game, K, r, now); return; }
  }
  if (r.age >= R.life) explode(game, K, r, now);
}
// Every frame (game.ts update).
export function tickZipcaster(game, dt, now) {
  const K = game.zipcaster; if (!K) return;
  const t = num(dt, 0, .25), where = whereOf(game);
  if (K.where !== where) { clearZipcaster(game); K.where = where; return; }
  if (!(game.player?.hp > 0)) { clearZipcaster(game); return; }
  for (const f of K.flashes) if (f.life > 0) f.life = Math.max(0, f.life - t);
  for (const q of K.puffs) if (q.life > 0) q.life = Math.max(0, q.life - t);
  K.puffAt -= t; const puff = K.puffAt <= 0 && !game.presentation?.reduceMotion; if (puff) K.puffAt = ZIPCASTER.smoke.every;
  for (const r of K.rockets) { if (!r.on) continue; if (puff) { let q = K.puffs[0]; for (const c of K.puffs) { if (c.life <= 0) { q = c; break; } if (c.life < q.life) q = c; } q.life = ZIPCASTER.smoke.life; q.x = r.x - r.dx * .14; q.y = r.y - r.dy * .14; } tickRocket(game, K, r, t, now); }
  const RR = ROCKET_RAIN;
  for (const d of K.drops) {
    if (d.burst > 0) d.burst = Math.max(0, d.burst - t);
    if (!d.on) continue;
    if (d.wait > 0) { d.wait -= t; if (d.wait > 0) continue; }
    d.t = Math.min(1, d.t + t / RR.fall);
    if (d.t >= 1) { d.on = false; d.burst = ZIPCASTER.flash; burst(game, K, d.x, d.y, d.radius, d.power, RR.stun, now); }
  }
}

// ---------------------------------------------------------------- presentation
const PT = { x: 0, y: 0 };
export function rocketPresentation(r) { return r?.on ? { kind: "zipRocket", x: r.x, y: r.y, lift: .6, yaw: Math.atan2(r.dy, r.dx), alpha: 1, pose: "idle" } : null; }
export function dropPresentation(d) { return d?.on && !(d.wait > 0) ? { kind: "zipRocketFall", x: d.x, y: d.y, lift: ROCKET_RAIN.height * (1 - d.t), yaw: 0, alpha: 1, pose: "idle" } : null; }
function drawRocketBody(ctx, x, y, dx, dy, s, C, still, t) {
  const a = Math.atan2(dy, dx); ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const L = s * .2, f = still ? .8 : .7 + .3 * Math.sin(t * 60 + x);
  ctx.fillStyle = C.flame; ctx.beginPath(); ctx.moveTo(-L * .55, -s * .035); ctx.lineTo(-L * (1 + .6 * f), 0); ctx.lineTo(-L * .55, s * .035); ctx.closePath(); ctx.fill();
  ctx.fillStyle = C.body; ctx.fillRect(-L * .55, -s * .035, L * 1.0, s * .07);
  ctx.fillStyle = C.nose; ctx.beginPath(); ctx.moveTo(L * .45, -s * .035); ctx.lineTo(L * .75, 0); ctx.lineTo(L * .45, s * .035); ctx.closePath(); ctx.fill();
  ctx.fillStyle = C.fin; ctx.fillRect(-L * .55, -s * .06, L * .2, s * .12);
  ctx.restore();
}
// Both views (combat-visuals.ts; Close View lays the telegraphs and bursts on its floor and stands the rockets up through `capture`).
export function drawZipcaster(ctx, game, toScreen, s, t, capture = null) {
  const K = game.zipcaster; if (!K) return;
  const C = ZIPCASTER.colors, RR = ROCKET_RAIN, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.save(); try {
    for (const d of K.drops) { // the honest telegraph: the circle each falling rocket will strike, nothing more
      if (!d.on) continue; PT.x = d.x; PT.y = d.y; const [x, y] = toScreen(PT), R = d.radius * s, k = d.wait > 0 ? 0 : d.t;
      ctx.globalAlpha = 1; ctx.fillStyle = `${C.tele}${.12 + .2 * k})`; ctx.strokeStyle = `${C.tele}.85)`; ctx.lineWidth = Math.max(1.5, s * .04);
      ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.stroke();
    }
    for (const f of K.flashes) {
      if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.15 - .3 * k);
      ctx.globalAlpha = .28 * k; ctx.fillStyle = C.blast; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); // pass 6: a light fill (stacked point-blank bursts read as one orange blob)
      ctx.globalAlpha = .9 * k; ctx.fillStyle = C.blastCore; ctx.beginPath(); ctx.arc(x, y, R * .22 * (still ? 1 : .6 + .4 * k), 0, 7); ctx.fill();
      ctx.strokeStyle = C.blast; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.047 + f.x * 7, r0 = R * .3, r1 = R * (still ? .8 : .55 + .4 * (1 - k)); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); } ctx.stroke(); // sparks flung out
      ctx.globalAlpha = .8 * k; ctx.strokeStyle = C.blastCore; ctx.lineWidth = Math.max(1.5, s * .035); ctx.beginPath(); ctx.arc(x, y, R * (still ? 1 : 1.25 - .25 * k), 0, 7); ctx.stroke(); // the shock ring
    }
    ctx.globalAlpha = 1;
    for (const q of K.puffs) { if (!(q.life > 0)) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), k = q.life / ZIPCASTER.smoke.life; ctx.globalAlpha = .35 * k; ctx.fillStyle = "#b4b0aa"; ctx.beginPath(); ctx.arc(x, y - (capture ? 0 : s * .45), s * (.05 + .09 * (1 - k)), 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const d of K.drops) {
      if (!d.on || d.wait > 0) continue; PT.x = d.x; PT.y = d.y;
      const captured = capture?.captureActor?.({ source: d, x: d.x, y: d.y, lift: 0, height: .5, draw: () => {}, sample: () => dropPresentation(d) });
      if (captured) continue;
      const [x, y] = toScreen(PT), h = RR.height * (1 - d.t) * s * .6;
      ctx.strokeStyle = `${C.smoke}.5)`; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.moveTo(x, y - h - s * .7); ctx.lineTo(x, y - h - s * .15); ctx.stroke();
      drawRocketBody(ctx, x, y - h, 0, 1, s, C, still, t);
    }
    for (const r of K.rockets) {
      if (!r.on) continue; PT.x = r.x; PT.y = r.y;
      const captured = capture?.captureActor?.({ source: r, x: r.x, y: r.y, lift: 0, height: .3, draw: () => {}, sample: () => rocketPresentation(r) });
      const [x, y] = toScreen(PT);
      ctx.strokeStyle = `${C.smoke}${captured ? .25 : .45})`; ctx.lineWidth = Math.max(1.5, s * .05); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - r.dx * s * .1, y - r.dy * s * .1 - (captured ? 0 : s * .45)); ctx.lineTo(x - r.dx * s * .5, y - r.dy * s * .5 - (captured ? 0 : s * .45)); ctx.stroke();
      if (!captured) drawRocketBody(ctx, x, y - s * .45, r.dx, r.dy, s, C, still, t);
    }
  } finally { ctx.restore(); }
}
// The launcher in hand (Standard View, renderer.ts, the tool out): a pod of four tubes on her forearm.
export function drawZipcasterStd(ctx, cx, cy, s, facing, firing = false) {
  const C = ZIPCASTER.colors, side = facing === "left" ? -1 : 1, x = cx + side * s * .28, y = cy - s * .02;
  ctx.save(); ctx.fillStyle = C.pod; ctx.fillRect(x - s * .1, y - s * .07, s * .2, s * .14);
  ctx.fillStyle = C.podHi; for (let i = 0; i < 4; i++) ctx.fillRect(x - s * .08 + (i % 2) * s * .09, y - s * .055 + (i >> 1) * s * .06, s * .06, s * .045);
  if (firing) { ctx.fillStyle = C.flame; ctx.beginPath(); ctx.arc(x + side * s * .12, y, s * .05, 0, 7); ctx.fill(); }
  ctx.restore();
}
// The cache in the world: a dented ammunition crate, its lid ajar, a rocket's nose showing while it waits.
export function drawZipCache(ctx, o, s, now = 0) {
  const C = ZIPCASTER.colors, cx = (o.x + .5) * s, cy = (o.y + .62) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 380 + o.y);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(ZIP_FIND.drawn, ZIP_FIND.drawn); ctx.translate(-cx, -cy);
  if (!open) { const g = ctx.createRadialGradient(cx, cy - s * .15, 0, cx, cy - s * .15, s * .7); g.addColorStop(0, `rgba(255,195,90,${.16 + .14 * pulse})`); g.addColorStop(1, "rgba(120,60,20,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - s * .15, s * .7, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .13, s * .36, s * .09, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#4e5a3a"; ctx.fillRect(cx - s * .3, cy - s * .16, s * .6, s * .28); ctx.fillStyle = "#6b7a4e"; ctx.fillRect(cx - s * .3, cy - s * .16, s * .6, s * .06);
  ctx.fillStyle = "#c9a24a"; ctx.fillRect(cx - s * .05, cy - s * .08, s * .1, s * .08);
  if (!open) { ctx.save(); ctx.translate(cx + s * .05, cy - s * .2); ctx.rotate(-.5); ctx.fillStyle = "#6b7a4e"; ctx.fillRect(-s * .32, -s * .05, s * .62, s * .06); ctx.restore();
    drawRocketBody(ctx, cx + s * .05, cy - s * .2, .8, -.6, s, C, true, 0); }
  ctx.restore();
}
