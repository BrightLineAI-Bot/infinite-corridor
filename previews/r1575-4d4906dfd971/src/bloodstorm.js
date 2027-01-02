// The Bloodstorm (Tim, 2026-12-30: "if you get enough [blood gems] you can build your own... a bloodstorm that follows you... blood
// rain in the section that you're in... it won't really give you lots of extra damage... a steady tick of damage to enemies around
// you... almost mostly cosmetic"; and on its cost: "a stupid amount... hard to get, like the passive that lets you use a second
// weapon"). Sela works BLOODSTORM.cost blood gems (the Blood Bus's empowered foes' drops, blood-bus.ts) into it, once; after that
// a small blood rain follows the Wayfarer everywhere she goes, while it is switched on (save.bloodBus.storm.on: the Pack and the
// forge both switch it). It does a little in play and mostly shows:
// - TICK: every `tick.every` s, the `tick.foes` nearest foes within `tick.radius` tiles take `tick.share` of one normal hit of her
//   weapon (game.artPower), at least 1. Never a hit (no on-hit effects); it can finish a foe, which then falls as any.
// - THE TREPHINING BLADE (trephining-blade.ts bladeHit): while it rains, each blade hit that lands lays the blade's own Searing
//   Bleed (its one pooled bleed a foe, refreshed, never stacked) at `blade.share` of the hit, burning blood, and throws a spray of
//   blood off the foe (the slashes read bloodier).
// - COSMETIC: her dodge turns her briefly to blood (a red smear over her and puddles left where she dashed); a blood wake ripples
//   round her feet as she moves, as if wading. They do nothing.
// CLEAR SKIES IN TOWN (1541): the rain falls everywhere but inside a town: a hamlet's own square (settlements.ts HAMLET, its
// footprint round map.settlement), or the whole section of any other town (Ember Refuge, the old settlements, a hometown). Inside
// it nothing of the storm runs or shows (bloodstormActive): no rain, no tick, no wake, no puddles, none of what follows.
// BLOOD AND WATER (Tim, 2026-12-30, release 1541; all only while it rains, bloodstormActive):
// - THE BLADE'S EDGE: the Trephining Blade deals `blade.damage` more (trephining-blade.ts bladeDamageScale, bloodstormBladeScale).
// - VISCERA (`viscera`): a blood-soaked foe (blood-soak, or Soaked) that falls while the blade's Searing Bleed burns on it erupts
//   and leaves a pile (a fixed pool of `piles`, `life` s, fading its last `fade` s). With the blade in hand she walks over one to
//   coat the blade: one blood-flame charge banked, at most `bank`. A blood swing with a charge banked deals `damage` more (in
//   place of the edge, never on top of it: `damage` is the most a hit gets) and its first landed hit spends the charge and throws
//   the volatile ring. Runtime only (a reload drops piles and charges, as the blade's bleeds).
// - VOLATILE: a foe already burning with the blade's Searing Bleed is volatile in the rain; a blade hit that lands on it throws a
//   coruscating ring of blood flame round it (`volatile`): `share` of the hit to at most `foes` other foes within `radius` tiles,
//   never a hit (as the tick), at most one wave each `every` s, `waves` rings in a fixed pool. Mostly show.
// - BLOOD-SOAKED (`soak`): the tick's foes take `per` of a Soak each tick, up to `cap` (below 1, a full Soak): it never makes a foe
//   Soaked by itself. On a foe that is Soaked already (the gourd, the Cloudfront, Static Tide) the rain spends its blood-soak to
//   stretch that Soaked by `extend` s x the level, never past one full Soak (cloudfront.ts CLOUDFRONT.rain.soak). With the Bender's
//   Gourd in hand a blood-soaked foe tingles: `tingle.share` of a hit on the tick, a faint spark, no stun, no slow, never a hit.
// - RED WATER, BLACK LIGHTNING (presentation only; one switch, bloodWater(game), and one table, BLOOD_WATER): the gourd's water,
//   the Cloudfront's rain, puddles and wave, Soaked's drops and sheen, all red; her lightning (the Cloudfront's bolts and arcs,
//   Storm Hands' crackle, Static Tide's sparks and arcs) black with gold accents; the Greatbow's trail fire in larger gouts (`bow`,
//   greatbow-view.ts: no rule touched, no more damage).
// Bounded: fixed pools of puddles, ripples, sprays, waves and blood-soak marks, made once on game._bloodstorm, reused oldest first;
// nothing allocated a frame.
// Runtime only, never saved but the owned and on flags (save.bloodBus.storm, additive at schema 14, normalised by ensureBloodBus).
import { soaked, soakFoe, soakLeft, CLOUDFRONT } from "./cloudfront.js?v=r1575-4d4906dfd971"; // Soaked is the Cloudfront's status (the gourd's too): blood-soak only stretches it
import { isBendersGourd, isTrephiningBlade } from "./items.js?v=r1575-4d4906dfd971";
import { HAMLET } from "./settlements.js?v=r1575-4d4906dfd971"; // a hamlet's square (its footprint): clear skies inside it
import { townAt } from "./hometowns.js?v=r1575-4d4906dfd971";
import { relicStatusDuration } from "./relic-armor.js?v=r1575-4d4906dfd971";
const f = Object.freeze;
// The cost (2026-12-30): at most 5 gems a Blood Bus pass (blood-bus.ts BLOOD_EMPOWER.gem.cap; about 3 in a chased pass, a third of
// empowered kills dropping one), about one pass in every 110 new sections: 75 gems is some 25 buses, near 2,750 new sections, the
// long road the second weapon's passive (twin-arms.ts, the Infinite Trio's end) asks for.
export const BLOODSTORM = f({
  cost: f({ bloodGem: 75 }),
  tick: f({ every: 1, radius: 3, foes: 3, share: .05 }),
  blade: f({ share: .06, sprays: 8, sprayLife: .5, damage: .05 /* Tim, 2026-12-30 (1541): "5-10% maximum": the edge +5% */ }),
  // Viscera piles and the blood-flame charges they bank (1541): `damage` the charged swing's share more (the whole bonus, not on
  // top of blade.damage); `armed` s a charge stays armed after the swing's contact; `reach` tiles to pick a pile up.
  viscera: f({ piles: 8, life: 50, fade: 8, reach: .75, bank: 3, damage: .1, armed: .6, burst: .5 }),
  // Volatile blood flame (1541): a ring off a bleeding foe the blade strikes again in the rain.
  volatile: f({ radius: 1.6, foes: 3, share: .05 /* tiny: mostly show */, every: .35, waves: 4, life: .5, tongues: 9 }),
  // Blood-soaked (1541): a weaker Soak, filled `per` a tick to `cap` (a full Soak is 1), draining `drain` a second; `extend` s of
  // regular Soaked x the level when spent on a foe already Soaked; the gourd's tingle (`tingle.share` of a hit on the tick).
  soak: f({ per: .2, cap: .6, drain: .05, marks: 6, extend: 2.5, tingle: f({ share: .02, life: .3 }) }),
  bow: f({ gout: 1.7, spread: 1.3 }), // the Greatbow's trail fire in the rain: taller (`gout`) and wider (`spread`) flames; presentation only
  rain: f({ haze: .4 /* its rain's strength, of the Blood Bus's */ }),
  dash: f({ puddles: 6, every: .08, life: 3.5, smear: .3 }),
  wake: f({ ripples: 8, every: .3, life: 1.1, move: .15 }),
  text: f({
    need: (n, have) => `The Bloodstorm takes ${n} blood gems (you have ${have}).`,
    made: "Sela pours the blood gems into a glass and breaks it over your head. A small red rain follows you now.",
    on: "The Bloodstorm gathers over you.", off: "The Bloodstorm thins and lets you go.", owned: "You already carry the Bloodstorm.",
  }),
});
const record = (save) => { const B = save?.bloodBus; return B && B.storm && typeof B.storm === "object" ? B.storm : null; };
export const bloodstormOwned = (save) => record(save)?.owned === true;
export const bloodstormOn = (save) => { const S = record(save); return !!S && S.owned === true && S.on !== false; };
// On and raining here: switched on, and not inside a town (bloodstormClear, kept on the runtime each frame by bloodstormTick).
export const bloodstormActive = (game) => bloodstormOn(game?.save) && !game._bloodstorm?.clear;
// Clear skies: inside a town's footprint (a hamlet's square; any other town's whole section). Overworld only.
export function bloodstormClear(game) {
  if (game?.area !== "overworld" || game.farRealm) return false; const map = game.map, st = map?.settlement, p = game.player;
  if (st && st.procedural && Number.isFinite(st.x) && p) { const x = p.x + .5, y = p.y + .75; return Math.abs(x - (st.x + .5)) <= HAMLET.halfW + 1 && Math.abs(y - (st.y + .5)) <= HAMLET.halfH + 1; }
  return !!st || (game.rx === 0 && game.ry === 0) || !!townAt(game.save, game.rx, game.ry);
}
// Normalised in place (ensureBloodBus calls it): { owned, on } kept only when true / false, unknown fields kept.
export function ensureBloodstorm(B) {
  if (!B || typeof B !== "object") return null; const raw = B.storm && typeof B.storm === "object" && !Array.isArray(B.storm) ? B.storm : null; if (!raw) { delete B.storm; return null; }
  B.storm = { ...raw, owned: raw.owned === true, on: raw.on !== false }; if (!B.storm.owned) { delete B.storm; return null; } return B.storm;
}
// Sela's forge: craft it from BLOODSTORM.cost. Returns { ok, message }.
export function craftBloodstorm(save) {
  const m = save.materials || (save.materials = {}), have = Math.max(0, Number(m.bloodGem) || 0), need = BLOODSTORM.cost.bloodGem;
  if (bloodstormOwned(save)) return { ok: false, message: BLOODSTORM.text.owned };
  if (have < need) return { ok: false, message: BLOODSTORM.text.need(need, have) };
  m.bloodGem = have - need; const B = save.bloodBus || (save.bloodBus = { v: 1 }); B.storm = { owned: true, on: true }; return { ok: true, message: BLOODSTORM.text.made };
}
export function toggleBloodstorm(save) { const S = record(save); if (!S || S.owned !== true) return null; S.on = S.on === false; return S.on ? BLOODSTORM.text.on : BLOODSTORM.text.off; }

// ------------------------------------------------------------------------------------------------ runtime
function runtime(game) {
  let K = game._bloodstorm;
  if (!K) { const Sk = BLOODSTORM.soak; K = game._bloodstorm = { on: false, clock: .5, rain: .5, dashAt: .5, wakeAt: .5, lx: .5, ly: .5, rx: NaN, ry: NaN, area: "", smear: .5, volAt: .5, kills: 0, dealt: 0, waved: 0, stretched: 0,
    puddles: new Float64Array(BLOODSTORM.dash.puddles * 3), ripples: new Float64Array(BLOODSTORM.wake.ripples * 3), sprays: new Float64Array(BLOODSTORM.blade.sprays * 3), waves: new Float64Array(BLOODSTORM.volatile.waves * 3),
    soakFoes: new Array(Sk.marks).fill(null), soakLv: new Float64Array(Sk.marks), soakSpark: new Float64Array(Sk.marks),
    piles: new Float64Array(BLOODSTORM.viscera.piles * 3), charges: 0, armedUntil: 0, coatAt: 0, viscera: 0, spent: 0, clear: false };
    for (const k of ["clock", "rain", "dashAt", "wakeAt", "lx", "ly", "smear", "volAt"]) K[k] = 0; K.volAt = -99; K.puddles.fill(-99); K.ripples.fill(-99); K.sprays.fill(-99); K.waves.fill(-99); K.soakSpark.fill(-99); K.piles.fill(-99); K.coatAt = -99; K.armedUntil = -99; }
  return K;
}
export const bloodstormView = (game) => game?._bloodstorm || null;
// One frame (game.ts updateFrame, after the Blood Bus's tick): the rain's strength, the tick, and the cosmetics' pools.
// `moving`: she walked this frame. Times are play seconds (a pause stops everything).
export function bloodstormTick(game, dt, now, moving) {
  const save = game?.save; if (!save || !(dt > 0)) return;
  const on = bloodstormOn(save); if (!on && !game._bloodstorm) return;
  const K = runtime(game), p = game.player, ps = Number(save.playSeconds) || 0; K.clear = on && bloodstormClear(game); const raining = on && !K.clear; K.on = raining;
  K.rain = raining ? Math.min(1, K.rain + dt / 2) : Math.max(0, K.rain - dt / 2);
  if (!on) K.charges = 0; // switched off: the coating dries
  if (!raining || !p) { if (K.soakFoes[0] !== null || K.soakLv[0] > 0) clearSoak(K); return; }
  if (K.rx !== game.rx || K.ry !== game.ry || K.area !== game.area) { K.rx = game.rx; K.ry = game.ry; K.area = game.area; K.puddles.fill(-99); K.ripples.fill(-99); K.sprays.fill(-99); K.waves.fill(-99); K.piles.fill(-99); clearSoak(K); } // a new place: its marks stay behind
  // viscera: piles fade; with the blade in hand she coats it from a pile she walks over (one charge, at most `bank`)
  { const Vs = BLOODSTORM.viscera, blade = bladeHeld(save), px = p.x + .5, py = p.y + .75;
    for (let i = 0; i < K.piles.length; i += 3) { const t = K.piles[i + 2]; if (t < -90) continue; if (ps - t > Vs.life) { K.piles[i + 2] = -99; continue; }
      if (blade && K.charges < Vs.bank && Math.hypot(K.piles[i] - px, K.piles[i + 1] - py) <= Vs.reach) { K.piles[i + 2] = -99; K.charges++; K.coatAt = ps; } } }
  // blood-soak drains; a foe gone gives its mark up
  for (let i = 0; i < K.soakFoes.length; i++) { const e = K.soakFoes[i]; if (!e) continue; if (e.dead || !(e.hp > 0)) { K.soakFoes[i] = null; K.soakLv[i] = 0; continue; } K.soakLv[i] = Math.max(0, K.soakLv[i] - BLOODSTORM.soak.drain * dt); if (!(K.soakLv[i] > 0)) K.soakFoes[i] = null; }
  const fx = p.x + .5, fy = p.y + .75;
  // the tick: the nearest few foes round her
  if ((K.clock += dt) >= BLOODSTORM.tick.every) { K.clock -= BLOODSTORM.tick.every; tickFoes(game, fx, fy, now); }
  // the dash in blood: puddles where she dashes, the smear over her
  const dodging = now < (p.dodgeUntil || 0); K.smear = dodging ? Math.min(1, K.smear + dt / .08) : Math.max(0, K.smear - dt / BLOODSTORM.dash.smear);
  if (dodging && ps - K.dashAt >= BLOODSTORM.dash.every) { K.dashAt = ps; put(K.puddles, fx, fy, ps); }
  // the wake: a ripple round her feet now and then as she walks
  const moved = Math.abs(fx - K.lx) + Math.abs(fy - K.ly); K.lx = fx; K.ly = fy;
  if ((moving || moved > .01) && !dodging && ps - K.wakeAt >= BLOODSTORM.wake.every) { K.wakeAt = ps; put(K.ripples, fx, fy, ps); }
}
function put(pool, x, y, t) { let o = 0, old = Infinity; for (let i = 0; i < pool.length; i += 3) if (pool[i + 2] < old) { old = pool[i + 2]; o = i; } pool[o] = x; pool[o + 1] = y; pool[o + 2] = t; } // the oldest gives way
const NEAR = [null, null, null], DIST = new Float64Array(3);
function clearSoak(K) { K.soakFoes.fill(null); K.soakLv.fill(0); K.soakSpark.fill(-99); }
const okFoe = (game, e) => !(typeof game.mortarHittable === "function" ? !game.mortarHittable(e) : !e || e.dead || !(e.hp > 0)) && !(e.friendly || e.playerAlly || e.ally || e.ambient || e.passiveBehavior || e.kind === "npc" || e.retreating || e.fleeTo);
// `amount` off foe `e` (never a hit: no on-hit effects), counted in K.dealt; it can finish a foe.
function graze(game, K, e, amount) { const before = Math.max(0, e.hp); e.hp -= amount; e.hitFlash = Math.max(e.hitFlash || 0, .08); K.dealt += Math.min(before, amount); if (e.hp <= 0 && !e.dead) { e.dead = true; K.kills++; game.defeatEnemy?.(e); } }
function soakMark(K, e, make) {
  let free = -1, low = -1; for (let i = 0; i < K.soakFoes.length; i++) { const q = K.soakFoes[i]; if (q === e) return i; if (!q) { if (free < 0) free = i; } else if (low < 0 || K.soakLv[i] < K.soakLv[low]) low = i; }
  if (!make) return -1; const i = free >= 0 ? free : low; K.soakFoes[i] = e; K.soakLv[i] = 0; K.soakSpark[i] = -99; return i;
}
export const gourdInHand = (save) => isBendersGourd(save?.equipment?.primary) && save?.activeWeaponSlot !== "secondary";
// The blood-soak on foe `e` (0..soak.cap; 0 without the storm).
export function bloodSoak(game, e) { const K = game?._bloodstorm; if (!K?.on || !e || !bloodstormOn(game.save)) return 0; const i = soakMark(K, e, false); return i < 0 ? 0 : K.soakLv[i]; }
// When foe `e`'s tingle last sparked (play seconds; -99 none).
export function bloodSpark(game, e) { const K = game?._bloodstorm; if (!K?.on || !e) return -99; const i = soakMark(K, e, false); return i < 0 ? -99 : K.soakSpark[i]; }
// The rain on foe `e` this tick: blood-soak, spent to stretch a regular Soaked, and the gourd's tingle. Returns the tingle's share.
function bloodSoakTick(game, K, e, now, gourd) {
  const Sk = BLOODSTORM.soak, i = soakMark(K, e, true); K.soakLv[i] = Math.min(Sk.cap, K.soakLv[i] + Sk.per);
  if (Number.isFinite(now) && soaked(e, now)) { const stretch = relicStatusDuration(game.save), full = CLOUDFRONT.rain.soak * stretch, left = soakLeft(e, now), add = K.soakLv[i] * Sk.extend;
    if (left < full - 1e-6 && add > 0) { soakFoe(e, now, Math.min(full, left + add)); K.stretched++; } K.soakLv[i] = 0; } // spent on the Soaked it found; never past one full Soak
  if (gourd && K.soakLv[i] > 0) { K.soakSpark[i] = Number(game.save?.playSeconds) || 0; return Sk.tingle.share; }
  return 0;
}
function tickFoes(game, fx, fy, now) {
  const T = BLOODSTORM.tick, K = game._bloodstorm; let n = 0;
  for (let i = 0; i < T.foes; i++) { NEAR[i] = null; DIST[i] = Infinity; }
  for (const e of game.enemies || []) {
    if (!okFoe(game, e)) continue;
    const d = Math.abs(e.x + .5 - fx) + Math.abs(e.y + .75 - fy); if (d > T.radius * 1.42) continue; const dd = Math.hypot(e.x + .5 - fx, e.y + .75 - fy); if (dd > T.radius) continue;
    for (let k = 0; k < T.foes; k++) if (dd < DIST[k]) { for (let m = T.foes - 1; m > k; m--) { DIST[m] = DIST[m - 1]; NEAR[m] = NEAR[m - 1]; } DIST[k] = dd; NEAR[k] = e; break; }
  }
  const power = Number(game.artPower?.()) || 0, hit = Math.max(1, Math.round(power * T.share)), gourd = gourdInHand(game.save);
  for (let k = 0; k < T.foes; k++) { const e = NEAR[k]; NEAR[k] = null; if (!e) continue; n++;
    const tingle = bloodSoakTick(game, K, e, now, gourd); graze(game, K, e, hit + (tingle > 0 ? Math.max(1, Math.round(power * tingle)) : 0)); }
  return n;
}
// The Trephining Blade struck `e` for `dealt` while it rains (trephining-blade.ts bladeHit): a spray of blood off the foe. Returns
// the Searing Bleed share to lay (0 when the Bloodstorm is not out).
export function bloodstormBladeHit(game, e, dealt) {
  if (!e || !(dealt > 0) || !bloodstormActive(game)) return 0;
  const K = runtime(game); put(K.sprays, e.x + .5, e.y + .45, Number(game.save.playSeconds) || 0); return dealt * BLOODSTORM.blade.share;
}
// The blade's damage multiple in the rain (trephining-blade.ts bladeDamageScale): 1 + blade.damage; a swing armed with a banked
// blood-flame charge 1 + viscera.damage instead (never both); else 1.
export function bloodstormBladeScale(game) {
  if (!bloodstormActive(game)) return 1; const K = game._bloodstorm;
  return K && K.armedUntil > (Number(game.save.playSeconds) || 0) ? 1 + BLOODSTORM.viscera.damage : 1 + BLOODSTORM.blade.damage;
}
const bladeHeld = (save) => isTrephiningBlade(save?.equipment?.primary) && save?.activeWeaponSlot !== "secondary";
// A blood swing of the blade reached its contact (trephining-blade.ts bladeContact): with a charge banked, the swing is armed (its
// hits take viscera.damage). Returns whether it is.
export function bloodstormArmFlame(game) {
  if (!bloodstormActive(game)) return false; const K = runtime(game); if (!(K.charges > 0)) { K.armedUntil = -99; return false; }
  K.armedUntil = (Number(game.save.playSeconds) || 0) + BLOODSTORM.viscera.armed; return true;
}
// The armed swing's first landed hit (trephining-blade.ts bladeHit): the charge is spent. Returns true when one was.
export function bloodstormSpendFlame(game) {
  const K = game?._bloodstorm; if (!K || !bloodstormActive(game) || !(K.armedUntil > (Number(game.save.playSeconds) || 0)) || !(K.charges > 0)) return false;
  K.charges--; K.armedUntil = -99; K.spent++; return true;
}
// Charges banked (0..viscera.bank), for the HUD and both views.
export const bloodFlameCharges = (game) => (bloodstormActive(game) ? game._bloodstorm?.charges || 0 : 0);
// A foe fell (trephining-blade.ts bladeFoeFell, from game.ts defeatEnemy): blood-soaked (blood-soak or Soaked) with the blade's
// Searing Bleed on it, it erupts into a viscera pile. Returns whether it did.
export function bloodstormFoeFell(game, e, bleeding, now) {
  if (!e || !bleeding || !bloodstormActive(game) || !game.player) return false; const K = runtime(game);
  if (!(bloodSoak(game, e) > 0) && !(Number.isFinite(now) && soaked(e, now))) return false;
  put(K.piles, e.x + .5, e.y + .75, Number(game.save.playSeconds) || 0); K.viscera++; return true;
}
// A blade hit of `dealt` landed on `e`, already burning with Searing Bleed, in the rain (trephining-blade.ts bladeHit): the volatile
// blood flame throws a ring round it. Returns the foes the ring scorched (0: none, or not yet, or no storm).
const RING = [null, null, null, null, null, null, null, null];
export function bloodstormVolatile(game, e, dealt, force = false) { // force: a spent blood-flame charge throws its ring whatever the gap
  if (!e || !(dealt > 0) || !bloodstormActive(game)) return 0;
  const V = BLOODSTORM.volatile, K = runtime(game), ps = Number(game.save.playSeconds) || 0; if (!force && ps - K.volAt < V.every - 1e-9) return 0;
  K.volAt = ps; const x = e.x + .5, y = e.y + .45; put(K.waves, x, y, ps); K.waved++;
  let n = 0; for (const q of game.enemies || []) { if (n >= V.foes || n >= RING.length) break; if (q === e || !okFoe(game, q)) continue; if (Math.hypot(q.x + .5 - x, q.y + .45 - y) <= V.radius) RING[n++] = q; }
  const amt = Math.max(1, Math.round(dealt * V.share)); for (let i = 0; i < n; i++) { graze(game, K, RING[i], amt); RING[i] = null; }
  return n;
}
// ------------------------------------------------------------------------------------------------ the one colour switch
// Presentation only: while it rains, her water is blood and her lightning black with gold accents. Every view reads bloodWater and
// BLOOD_WATER (benders-gourd-view.ts, cloudfront-view.ts, gourd-static-view.ts, greatbow-view.ts).
export const bloodWater = (game) => bloodstormActive(game);
export const BLOOD_WATER = f({
  // the gourd's Standard View colours over its own (benders-gourd-view.ts GOURD_LOOK.colors)
  gourd: f({ water: "#b0101e", waterLit: "#ff7a7a", waterDeep: "#4e040c", foam: "#ffd0d0", ward: "#e8404a", flash: "#ffb0b0", teal: "#ff6060" }),
  // the gourd's Close View palettes by material (body, lit streak, foam, deep core, veil): water, Riptide's flash, the copies
  close: f({ water: f(["#a80c1a", "#ff6a6a", "#ffc6c6", "#4a030a", "#e23a44"]), flash: f(["#ff6a6a", "#ffffff", "#ffffff", "#a80c1a", "#ffc6c6"]), echo: f(["#c84a52", "#ffb0b0", "#ffffff", "#6e1018", "#f08a90"]) }),
  // the Cloudfront's water (cloudfront.ts CLOUDFRONT.look) and its rain streaks
  cloud: f({ water: "#a80c1a", waterDeep: "#4a030a", foam: "#ffd0d0", soaked: "#e0303c", puddle: "#3a0208", puddleHi: "#ff8a8a", puddleRim: "#8a0a16", rainStreak: "rgba(220,40,52,", rainDark: "#3a0a10", rain: "#d0303a" }),
  sheen: "#e0303c", gloss: "#ffd0d0", // Soaked's sheen (gourd-static-view.ts)
  // black lightning with gold accents: the sheath gold, the body black, a thin dark core; sparks and flashes gold
  lightning: f({ deep: "#e0a628", glow: "#120d08", core: "#2a1d0c", spark: "#ffd04a", flash: "#ffe08a", field: "#c99420" }),
});
