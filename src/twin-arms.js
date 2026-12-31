// Two Infinities (Tim, 2026-12-29: the Infinite Trio's reward, "a stupid, huge passive... you can set a second weapon and it'll
// fire periodically"). Pascal's two infinities, the great and the small, that a person stands between: one weapon in each. Once
// the trio is complete (game.ts infiniteTrioComplete, called by the reciters' run) the passive is hers for good, always on, no
// Lattice slot: she may set a SECOND WEAPON (save.twinArms.weapon, a primary weapon kept out of the pack, as a preset's held piece
// is). It never swings or charges. Every `every` s, with a foe within `range`, it releases its weapon's signature move toward her
// target on its own (MOVES below: the same move its weapon's art or Forestroke releases, its own numbers read from that weapon's
// table), at `share` of a normal hit OF THE SECOND WEAPON. A ghostly copy of it hovers at her back and flashes as it fires.
//
// Why not fireWeaponArt itself: an art runs from the primary slot (artFor reads save.equipment.primary and its Lattice pick), and
// its release spends the shared game.weaponArts charge and presses, stamps her pose (artVisual) and, for some, takes the weapon out
// of her hands (the javelin). The second weapon must leave every bit of that alone, so its moves run here, in their own fixed
// pools, with each weapon's own shape and numbers (radius, reach, hits, pierce, speed) read from the weapon's tables.
//
// POWER (balance pass 2026-12-29, headless harness): a release carries `rateSecs` s of HER OWN recent damage rate (a bias-corrected
// average over `rate.window` s of what foes lost, the second weapon's own blows left out so it never feeds itself), times the
// second weapon's STAT FACTOR, shared among the foes it strikes; never less than `share` normal hits of the second weapon (the
// floor, for a fight just begun or a build that deals little). So it adds about rateSecs / every of her damage whatever the build
// (late builds deal most of theirs through procs and spells, which a plain hit never sees), and never doubles it.
// STAT FACTOR: a normal hit of the second weapon through ITS OWN scaling stat (game.ts twinHitBase: its profile's damage and the
// melee bonus with its own power and attack affixes in place of the primary's; items.ts WEAPON_SCALING through scaledBonus) over
// the same hit read through her best of Might, Focus and Finesse, never above 1 or below `factor.min`. A weapon on her main stat
// reads 1 (two Focus weapons are fine together); a mismatched one reads less. With Eight Minds (the Aeromantle's Echo,
// great-octopus.ts EIGHT_MINDS) set, the same scaledBonus -> scalingRanks -> eightMindsRanks path every weapon and tool already
// reads lets its own stat read her best one at Eight Minds' share: no new rule. A weapon that reads no stat (the Ascetic's
// Headdress: it follows her damage) reads 1.
// A BLOW (game.ts twinBlow): physical, a light stagger and kill credit; never a hit (no on-hit Echoes, glyph procs or Tesseract
// heal), so nothing chains off it and it cannot run away. A release from her rate is damage already dealt (her damage scale and the
// foes' damage-taken multiples are in it), so it lands as it is; the floor (a normal hit) takes both, as hawkBlow's blows do.
//
// Bounded: `pools.strikes` moves in play at once and `pools.flashes` flashes, made once (game.twinArms), reused, never grown; a full
// pool gives way oldest first. Nothing is allocated per frame. Runtime only, never saved: a reload starts the clock full again with
// nothing in flight; a new area drops what is in flight (the clock is kept). A pause stops it (update does not run).
import { weaponKey, weaponScaling } from "./items.js?v=r1555-5360701f15ee";
import { WEAPON_ARTS, AWAKENED_ARTS } from "./weapon-arts.js?v=r1555-5360701f15ee";
import { SKY_HAMMER } from "./sky-hammer.js?v=r1555-5360701f15ee";
import { ASCETIC } from "./ascetic-headdress.js?v=r1555-5360701f15ee";
import { unharmablePerson } from "./townsfolk.js?v=r1555-5360701f15ee";

const A = WEAPON_ARTS.arts, AW = AWAKENED_ARTS.moves;
// One row a weapon (items.ts weaponKey). `shape`: burst (erupts round the target), stream (`hits` blows over `span` s round the
// target), shot (flies from her `range` tiles at `speed`, striking up to `pierce` foes; `burst` > 0 bursts where it stops), line (at
// once along the aim, `length` tiles, `width` either side). The Headdress's Wave and the staff's Groundswell, round her when
// worn, erupt round the target here: a support weapon works where she aims. `share`: of a normal hit of the second weapon, for the
// whole move (a stream's hits share it), its floor (POWER above). `look`: the ghost's silhouette (drawGhost).
export const TWIN_ARMS = Object.freeze({
  id: "two-infinities", name: "Two Infinities", slot: "Second weapon",
  text: "Carry a second weapon. It never swings: every few seconds it releases its own signature move at your target by itself. It scales with its own stat (Eight Minds lets it read your best one).",
  every: 5, // s between releases; held when no foe is in range, then released as soon as one is
  first: 1.5, // s after a load or a new second weapon before the first release
  range: 7, // tiles: a foe this near (the lock first, else the nearest) is its target
  power: 1, // the passive's own weight on every release (tuning)
  rateSecs: 1.5, // s of her damage rate one release carries (every 5 s: about +30% at a stat factor of 1)
  rate: Object.freeze({ window: 6, reach: 10 }), // the rate's average (s); a fight is under way while a foe is within `reach` tiles
  factor: Object.freeze({ min: .2 }),
  stun: .15, // the light stagger a phantom blow gives (a boss or elite takes a quarter: hawkBlow)
  pools: Object.freeze({ strikes: 3, flashes: 6, hits: 6 }),
  flash: Object.freeze({ life: .45, ghost: .35 }),
  ghost: Object.freeze({ alpha: .38, lit: .95, back: .32, lift: .62, size: .5, bob: .05 }),
  moves: Object.freeze({
    "verge-cleaver": Object.freeze({ move: A["lava-slash"].name, shape: "burst", share: 2.2, radius: A["lava-slash"].radius, color: WEAPON_ARTS.colors.lava, core: WEAPON_ARTS.colors.lavaCore, look: "cleaver" }),
    "fourfold-daggers": Object.freeze({ move: A["blade-stream"].name, shape: "stream", share: 2.2, radius: A["blade-stream"].radius, hits: A["blade-stream"].hits, span: A["blade-stream"].span, color: WEAPON_ARTS.colors.stream, core: WEAPON_ARTS.colors.streamCore, look: "daggers" }),
    "cinder-pike": Object.freeze({ move: A["cinder-javelin"].name, shape: "shot", share: 2.2, range: A["cinder-javelin"].range, speed: A["cinder-javelin"].speed, pierce: A["cinder-javelin"].pierce, radius: A["cinder-javelin"].radius, burst: 0, color: WEAPON_ARTS.colors.pikeTrail, core: WEAPON_ARTS.colors.pikeHead, look: "pike" }),
    "iron-fists": Object.freeze({ move: "Ki Blast", shape: "shot", share: 2.2, range: WEAPON_ARTS.kiShot.range, speed: WEAPON_ARTS.kiShot.speed, pierce: 1, radius: WEAPON_ARTS.kiShot.radius, burst: WEAPON_ARTS.kiShot.burst, color: WEAPON_ARTS.colors.ki, core: WEAPON_ARTS.colors.kiCore, look: "fist" }),
    "salvage-blade": Object.freeze({ move: A.transpose.name, shape: "stream", share: 2, radius: A.transpose.radius, hits: 4, span: 2, color: WEAPON_ARTS.colors.seal, core: WEAPON_ARTS.colors.sealCore, look: "blade" }),
    "quandrix-staff": Object.freeze({ move: "Mage's Hand", shape: "burst", share: 2.2, radius: 1.4, color: "#9fc4ff", core: "#eef4ff", look: "staff" }),
    "drivers-whip": Object.freeze({ move: A.breach.name, shape: "line", share: 2.2, length: 4.5, width: .55, color: "#7fe08a", core: "#e6ffe0", look: "whip" }),
    "sky-hammer": Object.freeze({ move: A["impact-crater"].name, shape: "burst", share: 2.2, radius: SKY_HAMMER.crater.radius, color: SKY_HAMMER.look.crater, core: SKY_HAMMER.look.spearCore, look: "hammer" }),
    "sentinel-rig": Object.freeze({ move: A.broil.name, shape: "stream", share: 2.2, radius: 1.6, hits: 4, span: 1, color: "#ff9a3c", core: "#fff0c8", look: "rig" }),
    "ascetic-headdress": Object.freeze({ move: "Viscera Wave", shape: "burst", share: 2, radius: ASCETIC.wave.radius, color: "#c0304a", core: "#ffd0d8", look: "mask" }),
    "atlas-stone": Object.freeze({ move: A["titans-hunger"].name, shape: "burst", share: 2.2, radius: 1.8, color: "#c8b8ff", core: "#fff6e0", look: "orb" }),
    "benders-gourd": Object.freeze({ move: "Tide Crash", shape: "shot", share: 2.2, range: 7, speed: 12, pierce: 1, radius: .45, burst: 1.2, color: "#4fb8e8", core: "#e8fbff", look: "gourd" }),
    moonbeam: Object.freeze({ move: "Moonlit crescent", shape: "line", share: 2.2, length: 5, width: .5, color: "#bcd4ff", core: "#ffffff", look: "moon" }),
    greatbow: Object.freeze({ move: "Heavy arrow", shape: "shot", share: 2.2, range: 9, speed: 20, pierce: 3, radius: .35, burst: 0, color: "#d8b070", core: "#fff4d8", look: "bow" }),
    "architects-compass": Object.freeze({ move: "Upheaval", shape: "line", share: 2.2, length: 5, width: .6, color: "#c9a46a", core: "#fff0d0", look: "compass" }),
    "trephining-blade": Object.freeze({ move: "Heartstring", shape: "line", share: 2.2, length: AW["lance"].length, width: .5, color: "#d0283a", core: "#ffd6dc", look: "blade" }),
    "rampart-staff": Object.freeze({ move: "Groundswell", shape: "burst", share: 2, radius: 2.4, color: "#a88a5a", core: "#fff0d6", look: "staff" }),
    "charnel-censer": Object.freeze({ move: "Requiem Slam", shape: "burst", share: 2.2, radius: 2.5, color: "#ffb34a", core: "#f2ead4", look: "orb" }), // the Charnel Censer: its full band's Slam (charnel-censer.ts ladder.full)
  }),
  fallback: "salvage-blade", // a weapon with no row of its own (none today) releases the Salvage Blade's
  messages: Object.freeze({ granted: "Two Infinities: the Infinite Trio is complete. You may carry a second weapon (Pack → Gear); it releases its own move by itself.", same: "The same weapon in both hands does nothing more: choose a different second weapon." }),
});
export const twinMove = (item) => TWIN_ARMS.moves[weaponKey(item)] || TWIN_ARMS.moves[TWIN_ARMS.fallback];

// ---------------------------------------------------------------- the save (save.twinArms; items.ts ensureTwinArms normalises it)
export const twinArmsOwned = (save) => save?.twinArms?.owned === true;
export const twinWeapon = (save) => { const w = save?.twinArms?.weapon; return twinArmsOwned(save) && w && typeof w === "object" && w.slot === "primary" ? w : null; };
// The second weapon that fires now: owned, set, and not the same weapon as the one in hand.
export function twinActive(save) { const w = twinWeapon(save), p = save?.equipment?.primary; if (!w) return null; return p && weaponKey(p) === weaponKey(w) ? null : w; }
// Grant (once, idempotent): true the first time.
export function grantTwinArms(save) {
  if (!save || typeof save !== "object") return false;
  const t = save.twinArms && typeof save.twinArms === "object" ? save.twinArms : (save.twinArms = { v: 1, owned: false, weapon: null });
  if (t.owned === true) return false; t.owned = true; t.v = 1; if (!("weapon" in t)) t.weapon = null; return true;
}
// Set a carried primary as the second weapon (it leaves the pack; one already set goes back in its place). { ok, message }.
export function setTwinWeapon(save, index) {
  if (!twinArmsOwned(save)) return { ok: false, message: "Complete the Infinite Trio first: Two Infinities lets you carry a second weapon." };
  const inv = Array.isArray(save.inventory) ? save.inventory : null, item = inv?.[index];
  if (!item || typeof item !== "object" || item.slot !== "primary") return { ok: false, message: "Only a weapon can be your second weapon." };
  const was = save.twinArms.weapon && typeof save.twinArms.weapon === "object" ? save.twinArms.weapon : null;
  if (was) inv[index] = was; else inv.splice(index, 1);
  save.twinArms.weapon = item;
  const same = save.equipment?.primary && weaponKey(save.equipment.primary) === weaponKey(item);
  return { ok: true, message: same ? TWIN_ARMS.messages.same : `${item.name} is your second weapon: it releases ${twinMove(item).move} every ${TWIN_ARMS.every} s.` };
}
// Take the second weapon off, back into the pack (refused with the pack full). { ok, message }.
export function clearTwinWeapon(save, capacity = Infinity) {
  const w = save?.twinArms?.weapon; if (!w || typeof w !== "object") return { ok: false, message: "No second weapon is set." };
  const inv = Array.isArray(save.inventory) ? save.inventory : (save.inventory = []);
  if (inv.length >= capacity) return { ok: false, message: "Your pack is full: make room before taking the second weapon off." };
  inv.push(w); save.twinArms.weapon = null; return { ok: true, message: `${w.name} is back in your pack.` };
}

// ---------------------------------------------------------------- runtime (game.twinArms, never saved)
const newStrike = () => ({ on: false, raw: false, shape: "", x: 0, y: 0, dx: 1, dy: 0, left: 0, speed: 0, power: 0, n: 0, tick: 0, every: 0, age: 0, row: null, hit: Array.from({ length: TWIN_ARMS.pools.hits }, () => "") });
const newFlash = () => ({ life: 0, max: 1, x: 0, y: 0, x0: 0, y0: 0, r: 0, kind: "", color: "", core: "" });
export function twinState(game) {
  return (game.twinArms ||= { where: "", left: TWIN_ARMS.first, glow: 0, fired: 0, key: "", rate: 0, rateW: 0, own: 0, dealt: 0, raw: false, strikes: Array.from({ length: TWIN_ARMS.pools.strikes }, newStrike), flashes: Array.from({ length: TWIN_ARMS.pools.flashes }, newFlash) });
}
export function clearTwinArms(game) { const K = game?.twinArms; if (!K) return; for (const s of K.strikes) s.on = false; for (const f of K.flashes) f.life = 0; }
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !e.farBelow /* on a level she cannot reach (game.ts miteFoeOk) */ && !unharmablePerson(e) && Number(e.hp) > 0;
const ex = (e) => e.x + .5, ey = (e) => e.y + .45;
const bodyR = (e) => Math.max(0, Math.max(.28, Number(e?.bodyRadius) || .38) - .38);
// The target: the lock within range, else the nearest hittable foe within range, else null. No allocation.
export function twinTarget(game) {
  const p = game.player, cx = p.x + .5, cy = p.y + .45, R = TWIN_ARMS.range, t = typeof game.reachLock === "function" ? game.reachLock() : null;
  if (hittable(t) && Math.hypot(ex(t) - cx, ey(t) - cy) <= R + bodyR(t)) return t;
  let best = null, bd = Infinity; for (const e of game.enemies || []) { if (!hittable(e)) continue; const d = Math.hypot(ex(e) - cx, ey(e) - cy) - bodyR(e); if (d <= R && d < bd) { bd = d; best = e; } }
  return best;
}
function blocked(game) {
  const p = game.player; if (!(p?.hp > 0)) return true;
  return !!(game.droneUp?.() || game.mechUp?.() || game.droneLift || game.glide || game.heraldFlight);
}
function flash(K, kind, x, y, r, row, x0 = x, y0 = y, life = TWIN_ARMS.flash.life) {
  let f = K.flashes[0]; for (const q of K.flashes) { if (!(q.life > 0)) { f = q; break; } if (q.life < f.life) f = q; }
  f.life = life; f.max = life; f.x = x; f.y = y; f.x0 = x0; f.y0 = y0; f.r = r; f.kind = kind; f.color = row.color; f.core = row.core;
}
function strikeSlot(K) { let s = K.strikes[0]; for (const q of K.strikes) { if (!q.on) return q; if (q.age > s.age) s = q; } return s; }
// One phantom blow; what it took is noted so the rate leaves it out (K.own).
// The Ascetic's Headdress measures her damage too (its gauge and the Wave's snapshot): the second weapon's blows are left out of
// that as the Headdress's own blasts are (ascetic-headdress.ts K.own), so the two never feed each other.
function twinBlow(game, K, e, amount, now, raw = K.raw) { const before = Math.max(0, Number(e.hp) || 0), d = typeof game.twinBlow === "function" ? Number(game.twinBlow(e, amount, now, TWIN_ARMS.stun, raw)) || 0 : 0, took = Math.max(d, before - Math.max(0, Number(e.hp) || 0));
  K.own += took; if (game.ascetic && typeof game.ascetic === "object") game.ascetic.own = (Number(game.ascetic.own) || 0) + took; return d; }
const inArea = (e, x, y, r) => hittable(e) && Math.hypot(ex(e) - x, ey(e) - y) <= r + bodyR(e);
const onLine = (e, cx, cy, dx, dy, L, w) => { if (!hittable(e)) return false; const rx = ex(e) - cx, ry = ey(e) - cy, along = rx * dx + ry * dy; return along >= 0 && along <= L + bodyR(e) && Math.abs(rx * dy - ry * dx) <= w + bodyR(e); };
// `amount` shared among the foes inside (the move's power is the whole release's).
function areaBlow(game, x, y, r, amount, now, raw = game.twinArms?.raw) { const K = twinState(game); let n = 0; for (const e of game.enemies) if (inArea(e, x, y, r)) n++; if (!n) return 0; for (const e of game.enemies) if (inArea(e, x, y, r)) twinBlow(game, K, e, amount / n, now, raw); return n; }
// The stat factor (POWER above): the second weapon's own scaling over her best stat's, in [factor.min, 1]; 1 when it reads no stat.
const BEST = ["might", "magic", "stamina"], BEST_STAT = { might: "Might", magic: "Focus", stamina: "Finesse" };
export function bestScaling(save) { let k = "might", hi = -1; for (const q of BEST) { const v = Number(save?.stats?.[BEST_STAT[q]]) || 1; if (v > hi) { hi = v; k = q; } } return k; }
export function twinStatFactor(game, item) {
  if (!item || typeof game.twinHitBase !== "function") return 0; if (weaponScaling(item) === "none") return 1;
  const own = Number(game.twinHitBase(item)), best = Number(game.twinHitBase(item, bestScaling(game.save)));
  return Number.isFinite(own) && Number.isFinite(best) && best > 0 ? Math.max(TWIN_ARMS.factor.min, Math.min(1, own / best)) : TWIN_ARMS.factor.min;
}
// Her damage rate now (a second, the second weapon's own left out).
export const twinRate = (game) => { const K = game?.twinArms; return K && K.rateW > 1e-9 ? K.rate / K.rateW : 0; };
// The power one release of `item` carries in all, for row `row`: the rate's share times the stat factor, never below the floor.
// RAW.raw: the release's power came from the rate (damage already dealt: game.ts twinBlow applies no damage scale or damage-taken
// multiple again), not from the floor (a normal hit, which takes both). One reused record.
const RAW = { raw: false };
export function twinPower(game, item, row = twinMove(item)) {
  const hit = typeof game.twinHitBase === "function" ? Number(game.twinHitBase(item)) : 0, floor = Number.isFinite(hit) && hit > 0 ? hit * row.share : 0;
  const r = twinRate(game) * TWIN_ARMS.rateSecs * twinStatFactor(game, item), fromRate = Number.isFinite(r) ? r : 0;
  RAW.raw = fromRate > floor; return Math.max(floor, fromRate) * TWIN_ARMS.power;
}
// Release now at `t` (tests and the clock). True when it went.
export function fireTwin(game, now, t = twinTarget(game)) {
  const item = twinActive(game.save); if (!item || !t) return false;
  const K = twinState(game), row = twinMove(item), p = game.player, cx = p.x + .5, cy = p.y + .45, tx = ex(t), ty = ey(t);
  let dx = tx - cx, dy = ty - cy; const m = Math.hypot(dx, dy); if (m > 1e-6) { dx /= m; dy /= m; } else { dx = 1; dy = 0; }
  const power = twinPower(game, item, row); if (!(power > 0)) return false; K.raw = RAW.raw;
  if (row.shape === "burst") { areaBlow(game, tx, ty, row.radius, power, now); flash(K, "burst", tx, ty, row.radius, row, cx, cy); }
  else if (row.shape === "line") {
    let L = 0; const step = .25; while (L < row.length && (typeof game.artOpen !== "function" || game.artOpen(cx + dx * (L + step), cy + dy * (L + step)))) L += step; // walls stop it
    let n = 0; for (const e of game.enemies) if (onLine(e, cx, cy, dx, dy, L, row.width)) n++;
    for (const e of game.enemies) if (onLine(e, cx, cy, dx, dy, L, row.width)) twinBlow(game, K, e, power / Math.max(1, n), now);
    flash(K, "line", cx + dx * L, cy + dy * L, row.width, row, cx, cy);
  } else { const s = strikeSlot(K); // shot or stream
    s.on = true; s.shape = row.shape; s.row = row; s.raw = K.raw; s.age = 0; s.n = 0; for (let i = 0; i < s.hit.length; i++) s.hit[i] = "";
    if (row.shape === "stream") { s.x = tx; s.y = ty; s.left = row.hits; s.every = row.span / row.hits; s.tick = 0; s.power = power / row.hits; }
    else { s.x = cx + dx * .45; s.y = cy + dy * .45; s.dx = dx; s.dy = dy; s.left = row.range; s.speed = row.speed; let n = 0; if (!(row.burst > 0)) for (const e of game.enemies) if (onLine(e, s.x, s.y, dx, dy, row.range, row.radius + .38 /* its hit test below: the shot's radius and the foe's body */)) n++; s.power = power / Math.max(1, Math.min(row.pierce, n)); } // a piercing shot shares it among the foes on its path (as many as it can pierce)
  }
  K.glow = TWIN_ARMS.flash.ghost; K.fired++; return true;
}
function tickStrike(game, K, s, dt, now) {
  const row = s.row; s.age += dt; if (!row) { s.on = false; return; }
  if (s.shape === "stream") { s.tick -= dt; let k = 0; while (s.tick <= 0 && s.left > 0 && k++ < 4) { s.tick += s.every; s.left--; areaBlow(game, s.x, s.y, row.radius, s.power, now, s.raw); } if (s.left <= 0) { s.on = false; flash(K, "burst", s.x, s.y, row.radius, row); } return; }
  const dist = Math.min(s.left, s.speed * dt), n = Math.max(1, Math.ceil(dist / .2)), d = dist / n;
  for (let i = 0; i < n; i++) {
    const nx = s.x + s.dx * d, ny = s.y + s.dy * d;
    if (typeof game.artOpen === "function" && !game.artOpen(nx, ny)) { endShot(game, K, s, now); return; }
    s.x = nx; s.y = ny; s.left -= d;
    for (const e of game.enemies) {
      if (!hittable(e) || Math.hypot(ex(e) - s.x, ey(e) - s.y) >= row.radius + Math.max(.28, Number(e.bodyRadius) || .38)) continue;
      let seen = false; for (let j = 0; j < s.n; j++) if (s.hit[j] === e.id) { seen = true; break; } if (seen) continue;
      if (row.burst > 0) { endShot(game, K, s, now); return; }
      if (s.n < s.hit.length) s.hit[s.n++] = e.id; twinBlow(game, K, e, s.power, now, s.raw);
      if (s.n >= row.pierce) { endShot(game, K, s, now); return; }
    }
  }
  if (s.left <= 1e-6) endShot(game, K, s, now);
}
function endShot(game, K, s, now) { s.on = false; const row = s.row; if (row?.burst > 0) { areaBlow(game, s.x, s.y, row.burst, s.power, now, s.raw); flash(K, "burst", s.x, s.y, row.burst, row); } else if (row) flash(K, "burst", s.x, s.y, .45, row); }
// Every frame (game.ts update). The clock runs while a second weapon is active; at 0 it waits for a target, then releases.
export function tickTwinArms(game, dt, now) {
  const item = twinActive(game.save); if (!item && !game.twinArms) return;
  const K = twinState(game), where = typeof game.orreryWhere === "function" ? game.orreryWhere() : "";
  if (K.where !== where) { clearTwinArms(game); K.where = where; }
  const key = item ? weaponKey(item) : ""; if (key !== K.key) { K.key = key; K.left = TWIN_ARMS.first; }
  if (!(dt > 0)) return;
  measure(game, K, dt);
  K.glow = Math.max(0, K.glow - dt);
  for (const f of K.flashes) if (f.life > 0) f.life = Math.max(0, f.life - dt);
  for (const s of K.strikes) if (s.on) tickStrike(game, K, s, dt, now);
  if (!item) return;
  K.left = Math.max(0, K.left - dt);
  if (K.left <= 0 && !blocked(game) && fireTwin(game, now)) K.left = TWIN_ARMS.every;
}
// The rate (POWER above): what foes lost this frame, less the second weapon's own blows, into a bias-corrected average over
// `rate.window` s while a fight is under way (a foe within `rate.reach`) or damage was dealt. One record a foe, made the first time
// it is seen (a WeakMap: it goes with the foe); nothing else is allocated.
const SEEN = new WeakMap();
function measure(game, K, dt) {
  const p = game.player, cx = p.x + .5, cy = p.y + .45, R = TWIN_ARMS.rate.reach; let lost = 0, fighting = false;
  for (const e of game.enemies || []) { if (!e || typeof e !== "object") continue; const hp = Math.max(0, Number(e.hp) || 0); let r = SEEN.get(e);
    if (!r) { r = { hp, where: K.where }; SEEN.set(e, r); } else if (r.where === K.where && r.hp > hp) lost += r.hp - hp;
    r.hp = hp; r.where = K.where; if (!fighting && hittable(e) && e.aggro !== false && Math.hypot(ex(e) - cx, ey(e) - cy) <= R) fighting = true; }
  lost = Math.max(0, lost - K.own); K.dealt += K.own; K.own = 0;
  if (fighting || lost > 0) { const W = TWIN_ARMS.rate.window; K.rate += (lost - K.rate * dt) / W; K.rateW += (dt - K.rateW * dt) / W; }
}
export const liveTwinStrikes = (game) => { let n = 0; for (const s of game?.twinArms?.strikes || []) if (s.on) n++; return n; };

// ---------------------------------------------------------------- drawing (combat-visuals.ts, both views; no allocation)
const P = { x: 0, y: 0 };
// The ghost: a translucent silhouette of the second weapon behind her shoulder, brightening as it fires. In Close View it is lifted
// as a card through the capture (one reused spec), else painted over her in Standard View.
function drawGhost(c, x, y, u, look, row, a, still, t) {
  const L = TWIN_ARMS.ghost, sz = u * L.size, bob = still ? 0 : Math.sin(t * 2.2) * u * L.bob;
  c.save(); c.translate(x, y + bob); c.rotate(-.5); c.globalAlpha = a * .35; c.fillStyle = row.color; c.beginPath(); c.arc(0, 0, sz * .9, 0, 7); c.fill();
  c.globalAlpha = a; c.strokeStyle = row.core; c.fillStyle = row.color; c.lineCap = "round"; c.lineWidth = Math.max(1.5, u * .06);
  c.beginPath();
  if (look === "orb" || look === "moon" || look === "gourd") { c.arc(0, 0, sz * .42, 0, 7); c.stroke(); if (look === "moon") { c.beginPath(); c.arc(sz * .14, -sz * .08, sz * .34, 0, 7); c.fill(); } }
  else if (look === "mask") { c.ellipse(0, 0, sz * .32, sz * .44, 0, 0, 7); c.stroke(); c.fillRect(-sz * .16, -sz * .1, sz * .1, sz * .05); c.fillRect(sz * .06, -sz * .1, sz * .1, sz * .05); }
  else if (look === "fist") { c.arc(0, 0, sz * .3, 0, 7); c.fill(); c.stroke(); }
  else if (look === "bow") { c.arc(0, 0, sz * .7, -1.2, 1.2); c.stroke(); c.beginPath(); c.moveTo(Math.cos(-1.2) * sz * .7, Math.sin(-1.2) * sz * .7); c.lineTo(Math.cos(1.2) * sz * .7, Math.sin(1.2) * sz * .7); c.stroke(); }
  else { // a hafted or bladed weapon: a shaft, and a head by kind
    c.moveTo(0, sz * .8); c.lineTo(0, -sz * .8); c.stroke(); c.beginPath();
    if (look === "hammer") { c.fillRect(-sz * .34, -sz * .95, sz * .68, sz * .34); }
    else if (look === "cleaver") { c.moveTo(0, -sz * .8); c.quadraticCurveTo(sz * .55, -sz * .5, sz * .1, sz * .1); c.lineTo(0, sz * .1); c.fill(); }
    else if (look === "pike" || look === "staff") { c.moveTo(0, -sz * 1.05); c.lineTo(sz * .14, -sz * .75); c.lineTo(-sz * .14, -sz * .75); c.closePath(); c.fill(); }
    else if (look === "whip") { c.moveTo(0, -sz * .8); c.quadraticCurveTo(sz * .6, -sz * .2, sz * .2, sz * .5); c.stroke(); }
    else { c.moveTo(-sz * .1, -sz * .2); c.lineTo(0, -sz * 1.05); c.lineTo(sz * .1, -sz * .2); c.closePath(); c.fill(); c.fillRect(-sz * .25, -sz * .2, sz * .5, sz * .06); }
  }
  c.restore();
}
const SPEC = { source: null, x: 0, y: 0, lift: 0, height: 1.6, look: false /* never a Look tap target (close-view.ts) */, withHero: true /* Close View lifts it with her (decks, discs, blocks, leaps) */, solid: true /* Close View: lit as an actor, never dithered by fog (close-view.ts nativeAux.solid) */, draw: null, sample: () => null, _row: null, _look: "", _a: 0, _still: false, _t: 0, _x: 0, _y: 0 };
SPEC.draw = (c, u) => drawGhost(c, SPEC._x * u, SPEC._y * u, u, SPEC._look, SPEC._row, SPEC._a, SPEC._still, SPEC._t);
export function drawTwinArms(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.twinArms, item = twinActive(game?.save), p = game?.player; if (!p || (!K && !item)) return 0;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode); let n = 0;
  ctx.save(); try {
    if (K) {
      for (const f of K.flashes) { if (!(f.life > 0)) continue; const k = f.life / f.max; P.x = f.x; P.y = f.y; const [x, y] = toScreen(P), R = f.r * s * (still ? 1 : 1.1 - .2 * k); n++;
        if (f.kind === "line") { P.x = f.x0; P.y = f.y0; const [x0, y0] = toScreen(P); ctx.globalAlpha = .55 * k; ctx.strokeStyle = f.color; ctx.lineCap = "round"; ctx.lineWidth = Math.max(3, R * 2); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); ctx.globalAlpha = k; ctx.strokeStyle = f.core; ctx.lineWidth = Math.max(1.5, R * .5); ctx.stroke(); continue; }
        ctx.globalAlpha = .3 * k; ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.globalAlpha = k; ctx.strokeStyle = f.core; ctx.lineWidth = Math.max(2, s * .08 * k); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke(); }
      for (const st of K.strikes) { if (!st.on || !st.row) continue; P.x = st.x; P.y = st.y; const [x, y] = toScreen(P), row = st.row; n++;
        if (st.shape === "stream") { const R = row.radius * s, a0 = still ? 0 : st.age * 18; ctx.globalAlpha = .2; ctx.fillStyle = row.color; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.globalAlpha = .85; ctx.strokeStyle = row.core; ctx.lineWidth = Math.max(2, s * .06); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y, R * (.4 + .2 * i), a0 + i * 2.1, a0 + i * 2.1 + 1.4); ctx.stroke(); } }
        else { const L = s * .55; ctx.globalAlpha = .45; ctx.strokeStyle = row.color; ctx.lineCap = "round"; ctx.lineWidth = Math.max(3, s * .16); ctx.beginPath(); ctx.moveTo(x - st.dx * L, y - st.dy * L); ctx.lineTo(x, y); ctx.stroke(); ctx.globalAlpha = 1; ctx.fillStyle = row.core; ctx.beginPath(); ctx.arc(x, y, Math.max(2, s * row.radius * .4), 0, 7); ctx.fill(); } }
    }
    if (item && p.hp > 0) { // the ghost at her back, on the side away from her facing
      const row = twinMove(item), G = TWIN_ARMS.ghost, side = p.facing === "left" ? 1 : -1, a = G.alpha + (G.lit - G.alpha) * Math.min(1, (K?.glow || 0) / TWIN_ARMS.flash.ghost);
      const wx = p.x + .5 + side * G.back, wy = p.y + .45 - G.lift; n++;
      SPEC.source = SPEC; SPEC.x = p.x + .5; SPEC.y = p.y + .82; SPEC.lift = 0; /* Close View: the card stands exactly where she does (so it is never thinned as a body between the camera and her) and is tall and wide enough to hold the ghost at her shoulder */ SPEC._row = row; SPEC._look = row.look; SPEC._a = a; SPEC._still = still; SPEC._t = t; SPEC._x = wx; SPEC._y = wy;
      if (!capture?.captureActor?.(SPEC)) { P.x = wx; P.y = wy; const [x, y] = toScreen(P); drawGhost(ctx, x, y, s, row.look, row, a, still, t); }
    }
  } finally { ctx.restore(); }
  return n;
}
