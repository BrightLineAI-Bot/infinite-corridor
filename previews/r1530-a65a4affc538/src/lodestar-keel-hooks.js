// The Lodestar Keel's hooks into the game (lodestar-keel.ts holds the numbers, lodestar-keel-moves.ts the runtime). game.ts calls only
// these, each one line; this module never imports game.ts.
//   keelTick(game, dt, now)              each frame: her gear for Lodestone Pull (keelGear), whether she is airborne or underground (the
//                                        slope never carries her then), and its pull felt from a neighbouring section (the hunt hook:
//                                        "Your compass is pulled"); Lodestone's flash fades.
//   keelLandHit(game, e, actual, now)    a hit that landed (game.ts landHit): Lodestone, its Echo, pulls the foes round every 5th.
//   keelEngaged(game)                    for the soundtrack director and tests: whether one is fighting her now, and how.
//   keelHealthRule(stalkerHp)            its world-beast row's health rule (game.ts setBeastHealth): KEEL_POWER.hpShare of the Stalker's.
// Its spoils are the pool's (bounty, Sigil, its Echo) and its material, Lode Iron (boss-skins.ts bossMaterialDrop, one line already in
// game.ts defeatEnemy). Runtime only: game._lodestone (Lodestone's count and its fixed flash pool), game._keelGear (the gear factor and
// what it was read from), game._keelHeard (the section its pull was last felt from). Nothing allocated per frame.
import { KEEL, KEEL_ID, KEEL_GEAR, KEEL_POWER, LODESTONE, LODESTONE_ECHO_ID, isKeel } from "./lodestar-keel.js?v=r1530-a65a4affc538";
import { hasEcho } from "./echoes.js?v=r1530-a65a4affc538";
import { weaponKey } from "./items.js?v=r1530-a65a4affc538";
import { mireUnder } from "./beast-passive-run.js?v=r1530-a65a4affc538";

const hyp = (x, y) => Math.sqrt(x * x + y * y);
const liveKeel = (game) => { for (const e of game?.enemies || []) if (isKeel(e) && !e.dead && e.hp > 0) return e; return null; };

// ---------------------------------------------------------------- her gear (Lodestone Pull's factor)
// The Robot suit worn (save.mech active, not the drone) is metal; else the weapon in hand (KEEL_GEAR by items.ts weaponKey): metal,
// wood, bare hands (wood's factor), or anything else 1. Read again only when what it is read from changes.
export function keelGear(save) {
  const P = KEEL.pull, m = save?.mech; if (m?.active === true && m.mode !== "drone") return P.metal;
  const item = save?.equipment?.primary; if (!item) return P.wood; const k = weaponKey(item);
  return KEEL_GEAR.metal.includes(k) ? P.metal : KEEL_GEAR.wood.includes(k) ? P.wood : 1;
}
function gearOf(game) {
  const s = game.save, item = s?.equipment?.primary || null, mech = s?.mech?.active === true && s.mech.mode !== "drone", G = (game._keelGear ||= { item: undefined, mech: null, k: 1 });
  if (G.item !== item || G.mech !== mech) { G.item = item; G.mech = mech; G.k = keelGear(s); } return G.k;
}

// ---------------------------------------------------------------- each frame
export const KEEL_HEARD = Object.freeze({ reach: 1 });
export function keelTick(game, dt, now) {
  if (!(dt > 0) || !game?.save) return;
  const e = liveKeel(game); if (e) { e.keelGear = gearOf(game); e.keelHerAir = now < (Number(game.jumpUntil) || 0) || mireUnder(game); }
  const L = game._lodestone; if (L) for (const q of L.flash) if (q.on) { q.t += dt; if (q.t >= LODESTONE.flash) q.on = false; }
  const a = game.save.worldBeasts?.[KEEL_ID]?.active; if (game.area !== "overworld" || !a || e) return;
  const H = (game._keelHeard ||= { rx: NaN, ry: NaN }); if (H.rx === game.rx && H.ry === game.ry) return; H.rx = game.rx; H.ry = game.ry;
  if (!a.retreat && Math.max(Math.abs(a.rx - game.rx), Math.abs(a.ry - game.ry)) === KEEL_HEARD.reach) game.message = KEEL.text.compass;
}

// ---------------------------------------------------------------- Lodestone, its Echo
// Every `every`th hit that lands pulls the other foes within `radius` of the one struck `step` tiles toward it (game.moveGrounded: ground
// they can stand on), the nearest `foes` first; never a world beast, a boss, a unique creature, a summoned ally or one that cannot be
// moved. A flash per foe pulled (a fixed pool) for the art. Nothing without it set.
const NEAR = new Array(LODESTONE.foes), NEAR_D = new Float64Array(LODESTONE.foes);
export function lodestoneState(game) {
  let S = game._lodestone; if (!S || S.flash?.length !== LODESTONE.foes) S = game._lodestone = { n: 0, fired: 0, moved: 0, flash: Array.from({ length: LODESTONE.foes }, () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0 })) };
  return S;
}
const pullable = (f, hit) => f !== hit && !f.dead && f.hp > 0 && !f.worldBeast && !f.boss && !f.unique && !f.friendly && !f.ambient && !f.astralAllyOf && !f.untargetable && !f.immovable && !f.summonedBy && !isKeel(f);
export function keelLandHit(game, e, actual, now) {
  if (!(actual > 0) || !e || !hasEcho(game?.save, LODESTONE_ECHO_ID)) return false; const S = lodestoneState(game); S.n++; if (S.n % LODESTONE.every) return false;
  S.fired++; let n = 0; const R = LODESTONE.radius;
  for (const f of game.enemies || []) { if (!pullable(f, e)) continue; const d = hyp(f.x - e.x, f.y - e.y); if (!(d > .05) || d > R) continue;
    if (n < NEAR.length) { NEAR[n] = f; NEAR_D[n] = d; n++; } else { let far = 0; for (let i = 1; i < n; i++) if (NEAR_D[i] > NEAR_D[far]) far = i; if (d < NEAR_D[far]) { NEAR[far] = f; NEAR_D[far] = d; } } }
  for (let i = 0; i < n; i++) { const f = NEAR[i], d = NEAR_D[i], step = Math.min(LODESTONE.step, Math.max(0, d - .6)), x0 = f.x, y0 = f.y; NEAR[i] = null; if (!(step > 0)) continue;
    const dx = (e.x - f.x) / d * step, dy = (e.y - f.y) / d * step; if (typeof game.moveGrounded === "function") game.moveGrounded(f, dx, dy); else { f.x += dx; f.y += dy; }
    if (f.x !== x0 || f.y !== y0) { S.moved++; const q = S.flash[i]; q.on = true; q.x0 = x0 + .5; q.y0 = y0 + .5; q.x1 = e.x + .5; q.y1 = e.y + .5; q.t = 0; } }
  void now; return true;
}
export const lodestoneFlash = (game) => game?._lodestone?.flash || null;

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, keel: null, move: null, grounded: false, capsized: false, inside: false, hp: 1 };
export function keelEngaged(game) {
  const e = liveKeel(game); ENGAGED.keel = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.keelMove || null; ENGAGED.grounded = !!e?.keelGrounded;
  ENGAGED.capsized = !!e?.keelRun?.capsized; ENGAGED.inside = !!e?.keelRun?.inside; ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}

// ---------------------------------------------------------------- its health (the rework: a full beast, above the Stalker)
// Its world-beast row names this rule (KEEL_PROFILE.health); game.ts registers it with the Stalker's base health (stalkerBaseHp).
export function keelHealthRule(stalkerHp) { return (save, stats) => Math.max(1, (Number(stalkerHp(save, stats)) || 0) * KEEL_POWER.hpShare); }
