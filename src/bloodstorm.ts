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
// Bounded: fixed pools of puddles, ripples and sprays, made once on game._bloodstorm, reused oldest first; nothing allocated a frame.
// Runtime only, never saved but the owned and on flags (save.bloodBus.storm, additive at schema 14, normalised by ensureBloodBus).
const f = Object.freeze;
// The cost (2026-12-30): at most 5 gems a Blood Bus pass (blood-bus.ts BLOOD_EMPOWER.gem.cap; about 3 in a chased pass, a third of
// empowered kills dropping one), about one pass in every 110 new sections: 75 gems is some 25 buses, near 2,750 new sections, the
// long road the second weapon's passive (twin-arms.ts, the Infinite Trio's end) asks for.
export const BLOODSTORM = f({
  cost: f({ bloodGem: 75 }),
  tick: f({ every: 1, radius: 3, foes: 3, share: .05 }),
  blade: f({ share: .06, sprays: 8, sprayLife: .5 }),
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
  if (!K) { K = game._bloodstorm = { on: false, clock: .5, rain: .5, dashAt: .5, wakeAt: .5, lx: .5, ly: .5, rx: NaN, ry: NaN, area: "", smear: .5, kills: 0, dealt: 0,
    puddles: new Float64Array(BLOODSTORM.dash.puddles * 3), ripples: new Float64Array(BLOODSTORM.wake.ripples * 3), sprays: new Float64Array(BLOODSTORM.blade.sprays * 3) };
    for (const k of ["clock", "rain", "dashAt", "wakeAt", "lx", "ly", "smear"]) K[k] = 0; K.puddles.fill(-99); K.ripples.fill(-99); K.sprays.fill(-99); }
  return K;
}
export const bloodstormView = (game) => game?._bloodstorm || null;
// One frame (game.ts updateFrame, after the Blood Bus's tick): the rain's strength, the tick, and the cosmetics' pools.
// `moving`: she walked this frame. Times are play seconds (a pause stops everything).
export function bloodstormTick(game, dt, now, moving) {
  const save = game?.save; if (!save || !(dt > 0)) return;
  const on = bloodstormOn(save); if (!on && !game._bloodstorm) return;
  const K = runtime(game), p = game.player, ps = Number(save.playSeconds) || 0; K.on = on;
  K.rain = on ? Math.min(1, K.rain + dt / 2) : Math.max(0, K.rain - dt / 2);
  if (!on || !p) return;
  if (K.rx !== game.rx || K.ry !== game.ry || K.area !== game.area) { K.rx = game.rx; K.ry = game.ry; K.area = game.area; K.puddles.fill(-99); K.ripples.fill(-99); K.sprays.fill(-99); } // a new place: its marks stay behind
  const fx = p.x + .5, fy = p.y + .75;
  // the tick: the nearest few foes round her
  if ((K.clock += dt) >= BLOODSTORM.tick.every) { K.clock -= BLOODSTORM.tick.every; tickFoes(game, fx, fy); }
  // the dash in blood: puddles where she dashes, the smear over her
  const dodging = now < (p.dodgeUntil || 0); K.smear = dodging ? Math.min(1, K.smear + dt / .08) : Math.max(0, K.smear - dt / BLOODSTORM.dash.smear);
  if (dodging && ps - K.dashAt >= BLOODSTORM.dash.every) { K.dashAt = ps; put(K.puddles, fx, fy, ps); }
  // the wake: a ripple round her feet now and then as she walks
  const moved = Math.abs(fx - K.lx) + Math.abs(fy - K.ly); K.lx = fx; K.ly = fy;
  if ((moving || moved > .01) && !dodging && ps - K.wakeAt >= BLOODSTORM.wake.every) { K.wakeAt = ps; put(K.ripples, fx, fy, ps); }
}
function put(pool, x, y, t) { let o = 0, old = Infinity; for (let i = 0; i < pool.length; i += 3) if (pool[i + 2] < old) { old = pool[i + 2]; o = i; } pool[o] = x; pool[o + 1] = y; pool[o + 2] = t; } // the oldest gives way
const NEAR = [null, null, null], DIST = new Float64Array(3);
function tickFoes(game, fx, fy) {
  const T = BLOODSTORM.tick, K = game._bloodstorm; let n = 0;
  for (let i = 0; i < T.foes; i++) { NEAR[i] = null; DIST[i] = Infinity; }
  for (const e of game.enemies || []) {
    if (typeof game.mortarHittable === "function" ? !game.mortarHittable(e) : !e || e.dead || !(e.hp > 0)) continue;
    if (e.friendly || e.playerAlly || e.ally || e.ambient || e.passiveBehavior || e.kind === "npc" || e.retreating || e.fleeTo) continue;
    const d = Math.abs(e.x + .5 - fx) + Math.abs(e.y + .75 - fy); if (d > T.radius * 1.42) continue; const dd = Math.hypot(e.x + .5 - fx, e.y + .75 - fy); if (dd > T.radius) continue;
    for (let k = 0; k < T.foes; k++) if (dd < DIST[k]) { for (let m = T.foes - 1; m > k; m--) { DIST[m] = DIST[m - 1]; NEAR[m] = NEAR[m - 1]; } DIST[k] = dd; NEAR[k] = e; break; }
  }
  const hit = Math.max(1, Math.round((Number(game.artPower?.()) || 0) * T.share));
  for (let k = 0; k < T.foes; k++) { const e = NEAR[k]; NEAR[k] = null; if (!e) continue; n++;
    const before = Math.max(0, e.hp); e.hp -= hit; e.hitFlash = Math.max(e.hitFlash || 0, .08); K.dealt += Math.min(before, hit);
    if (e.hp <= 0 && !e.dead) { e.dead = true; K.kills++; game.defeatEnemy?.(e); } }
  return n;
}
// The Trephining Blade struck `e` for `dealt` while it rains (trephining-blade.ts bladeHit): a spray of blood off the foe. Returns
// the Searing Bleed share to lay (0 when the Bloodstorm is not out).
export function bloodstormBladeHit(game, e, dealt) {
  if (!e || !(dealt > 0) || !bloodstormOn(game?.save)) return 0;
  const K = runtime(game); put(K.sprays, e.x + .5, e.y + .45, Number(game.save.playSeconds) || 0); return dealt * BLOODSTORM.blade.share;
}
