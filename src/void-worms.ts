// The Ink Wastes' kin as worms of the Astral Worm's kind (Tim, 2026-12-30: "I'm in the inky blackness... there's like many astral
// worms like, you know, as enemies... they don't really do many of the astral worm's moves... they don't like launch balls... they're
// not even really a threat... use more of the astral worm's toolkit... more aggressive").
//
// The five kin of far-realms.ts FAR_INK (inkPool, inkGriffin, inkWing, inkStrider, inkMaw) are drawn as the Worm's shapes
// (monster-render.ts inkKin, drawAstralWorm) but fought only with the ordinary bite, claw and dive. Each now carries a creature-scale
// cut of the Worm's own kit (astral-worm.ts ASTRAL): the Ink Volley (its three ink balls fanned at her, the inkWorm move), the Ink
// Rings (its rings, outward around itself, the rings move), and its trample, pounce and pool as the pack's charge, leap and rupture.
// Damage is the creature's own (its regional scaling, game.ts regionalScale, as every ordinary foe's) times the module's share in
// ATTACK_MODULES; never the Worm's. Runtime only: no spawn, section or save field changes beyond the creature's own `inkKit` mark.
// Bounded: its balls and rings are ordinary pack effects (monster-pack.ts PACK_EFFECT_CAP), with an area cap on how many are in the
// air at once (`airCap`), and they go with their owner (a dead or missing worm's ink is gone the next tick). No Math.random.
import { hypot2 } from "./close-view-mesh.ts";
import { hashSeed } from "./random.ts";

export const VOID_WORM = Object.freeze({
  version: 1,
  // Each kin's kit (MONSTER_PACK[kind].attacks reads this): the Worm's moves its shape would have.
  kits: Object.freeze({
    inkPool: Object.freeze(["inkVolley", "inkRings", "groundRupture", "bite"]), // the resting pool: balls, rings, the pool rising under her
    inkGriffin: Object.freeze(["inkVolley", "leapSlam", "diveBomb", "clawSweep"]), // the griffin: its pounce and stoop
    inkWing: Object.freeze(["inkVolley", "diveBomb", "bite"]), // the flight shape: shoots as it darts
    inkStrider: Object.freeze(["inkVolley", "ramCharge", "inkRings", "bite"]), // the trample shape: runs her down, rings round itself
    inkMaw: Object.freeze(["inkVolley", "leapSlam", "inkRings", "bite"]), // the biting shape
  }),
  cooldownScale: .7, // its other moves come round sooner than an ordinary creature's (ATTACK_MODULES cooldowns times this)
  attackGap: .45, // the breath between two moves (an ordinary creature's is its recover * .6 + .45)
  sight: 9.5, // it notices her this far off (an ordinary creature: 7)
  // The Ink Volley: three balls fanned about her (astral-worm.ts ASTRAL inkCount, inkFan), one led where she is heading.
  volley: Object.freeze({ count: 3, fan: .34, spread: 1.45, minReach: 1.6, maxReach: 6, lead: .55, flight: .62, stagger: .09, radius: .55, pad: .3, splat: .32, airCap: 6 }),
  // The Ink Rings: bands round itself lit in turn, outward (ASTRAL ring*), one hit a band.
  rings: Object.freeze({ count: 3, inner: .45, width: .8, spacing: 1.05, warn: .55, active: .16, gap: .18, airCap: 6 }),
});
export const VOID_WORM_KINDS = Object.freeze(Object.keys(VOID_WORM.kits));
export const VOID_WORM_EFFECTS = Object.freeze(["inkBall", "inkRing"]);
export const isVoidWorm = (e) => !!e && Object.hasOwn(VOID_WORM.kits, e.kind);
const isInk = (f) => f.kind === "inkBall" || f.kind === "inkRing";

// A kin made before this kit (an older snapshot): its kit, quicker moves and shorter breath, once (`inkKit` keeps the version).
export function voidWormKit(e) {
  if (!isVoidWorm(e) || e.inkKit === VOID_WORM.version) return false;
  const kit = VOID_WORM.kits[e.kind], extra = e.hybridAttack && !kit.includes(e.hybridAttack) ? [e.hybridAttack] : [];
  e.packAttacks = [...kit, ...extra];
  e.attackCooldownScale = (Number(e.attackCooldownScale) || 1) * VOID_WORM.cooldownScale;
  e.attackGap = VOID_WORM.attackGap; e.inkKit = VOID_WORM.version;
  return true;
}

// Room in the area for one more of `kind` (`need` more effects) under its air cap: its live effects, and those already promised by a
// kin winding up the same move (`enemies`, other than `self`). Counts in place (no allocation).
export function voidWormRoom(effects, kind, need, enemies = null, self = null) {
  const cap = kind === "inkRing" ? VOID_WORM.rings.airCap : VOID_WORM.volley.airCap, move = kind === "inkRing" ? "inkRings" : "inkVolley", per = kind === "inkRing" ? VOID_WORM.rings.count : VOID_WORM.volley.count; let n = 0;
  for (let i = 0; i < (effects?.length || 0); i++) { const f = effects[i]; if (f.kind === kind && (f.arming > 0 || f.life > 0)) n++; }
  for (let i = 0; i < (enemies?.length || 0); i++) { const q = enemies[i]; if (q !== self && !q.dead && q.pack?.attack === move && q.pack.phase === "windup") n += per; }
  return n + need <= cap;
}

// The volley's landing points: the middle ball on her (led by her motion, no farther than `maxReach`), the others either side of it
// across the line of fire, `fan` of the reach apart and never closer than `spread` (so one standing still is caught by one ball).
export function voidWormShells(e, target, v, seq) {
  const V = VOID_WORM.volley, lx = target.x + (Number(v?.x) || 0) * V.lead, ly = target.y + (Number(v?.y) || 0) * V.lead;
  const dx = lx - e.x, dy = ly - e.y, d = hypot2(dx, dy), a = d > 1e-6 ? Math.atan2(dy, dx) : ((hashSeed(`${e.id}:${seq}:ink`) % 628) / 100);
  const reach = Math.min(V.maxReach, d), ux = Math.cos(a), uy = Math.sin(a), mx = e.x + ux * reach, my = e.y + uy * reach;
  const side = Math.max(V.spread, Math.max(V.minReach, reach) * Math.tan(V.fan)), out = [];
  for (let i = 0; i < V.count; i++) { const k = i - (V.count - 1) / 2; out.push({ x: mx - uy * side * k, y: my + ux * side * k }); }
  return out;
}
// Loose the volley (each ball a pack effect: arming is its flight, then a splat that hits once).
export function voidWormVolley(e, shells, w, damage) {
  const V = VOID_WORM.volley;
  for (let i = 0; i < shells.length; i++) { const q = shells[i]; if (w.tileOpen && !w.tileOpen(q.x + .5, q.y + .5)) continue; const arm = V.flight + i * V.stagger;
    w.addEffect({ kind: "inkBall", owner: e.id, x: q.x, y: q.y, radius: V.radius, arming: arm, armTotal: arm, life: V.splat, total: V.splat, damage, from: { x: e.x, y: e.y } }); }
}
// The rings round it, lit outward one after another; each band is an effect that hits once while it is active.
export function voidWormRings(e, w, damage) {
  const R = VOID_WORM.rings, span = R.warn + R.active + R.gap;
  for (let i = 0; i < R.count; i++) { const inner = R.inner + i * R.spacing, arm = R.warn + i * span;
    w.addEffect({ kind: "inkRing", owner: e.id, x: e.x, y: e.y, inner, radius: inner + R.width, arming: arm, armTotal: arm, life: R.active, total: R.active, damage }); }
}
// tickPackEffects' branch for the kin's ink (after the arming countdown). True when it is one of ours. Its owner gone: gone at once.
export function tickVoidWormEffect(f, w, p) {
  if (!isInk(f)) return false;
  let owner = null; const E = w.enemies || []; for (let i = 0; i < E.length; i++) { const q = E[i]; if (q.id === f.owner && !q.dead && q.hp > 0) { owner = q; break; } }
  if (!owner) { f.life = 0; f.arming = 0; f.damage = 0; return true; }
  if (f.arming > 0 || f.hit || !(f.damage > 0)) return true;
  const d = hypot2(p.x - f.x, p.y - f.y);
  const inside = f.kind === "inkBall" ? d <= f.radius + VOID_WORM.volley.pad : d >= f.inner - .25 && d <= f.radius + .25;
  if (inside) { f.hit = true; w.hurt(owner, f.damage, { jumpable: false, source: f.kind === "inkBall" ? "inkVolley" : "inkRings" }); }
  return true;
}
// A dead worm's ink, gone with it (monster-pack.ts packDeadFrame): every effect it owns is spent. In place.
export function clearVoidWormInk(e, effects) {
  for (let i = 0; i < (effects?.length || 0); i++) { const f = effects[i]; if (f.owner === e.id && isInk(f)) { f.life = 0; f.arming = 0; f.damage = 0; } }
}

// Drawing (monster-render.ts drawPackEffects): flat fills, no gradients. A ball: a black ink drop arcing in, its landing marked in
// the danger pink; on landing, a splat. A ring: a pink dashed band while it warns, a black-and-pink band while it bites.
const TAU = Math.PI * 2;
export function drawVoidWormEffect(ctx, f, s, now, presentation = {}) {
  const x = (f.x + .5) * s, y = (f.y + .62) * s, r = (f.radius || .5) * s, quiet = !!(presentation?.reduceMotion || presentation?.safeMode);
  ctx.save();
  if (f.kind === "inkBall") {
    if (f.arming > 0) {
      const k = Math.max(0, Math.min(1, 1 - f.arming / (f.armTotal || 1)));
      ctx.fillStyle = `rgba(255,80,190,${.1 + .22 * k})`; ctx.strokeStyle = "rgba(255,130,210,.8)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .6 * k, 0, 0, TAU); ctx.fill();
      const fx = ((f.from?.x ?? f.x) + .5) * s, fy = ((f.from?.y ?? f.y) + .3) * s, bx = fx + (x - fx) * k, by = fy + (y - fy) * k - Math.sin(k * Math.PI) * s * 1.6, br = s * (.24 + .04 * Math.sin(k * 9));
      ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(fx + (x - fx) * k, fy + (y - fy) * k + s * .3, br, br * .45, 0, 0, TAU); ctx.fill(); // its shadow
      ctx.fillStyle = "rgba(196,186,255,.32)"; ctx.beginPath(); ctx.arc(bx, by, br * 1.7, 0, TAU); ctx.fill(); // a pale halo, so black ink reads on black ground
      ctx.fillStyle = "rgba(255,120,210,.3)"; ctx.beginPath(); ctx.arc(bx, by, br * 1.3, 0, TAU); ctx.fill();
      ctx.fillStyle = "#05070b"; ctx.beginPath(); ctx.ellipse(bx, by, br, br * 1.12, quiet ? 0 : k * 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = "#c9c2ff"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke();
      ctx.fillStyle = "#eef2ff"; ctx.beginPath(); ctx.arc(bx - br * .35, by - br * .4, br * .2, 0, TAU); ctx.fill();
    } else {
      const k = Math.max(0, Math.min(1, 1 - (f.life || 0) / (f.total || 1))), rr = r * (1 + .35 * k);
      ctx.globalAlpha = Math.max(0, 1 - k * .8); ctx.fillStyle = "#05070b";
      ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = rr * (.78 + .22 * ((i * 37) % 5) / 4); i ? ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * .6) : ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q * .6); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,130,210,.85)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = "#05070b"; for (let i = 0; i < 5; i++) { const a = i * 1.26 + .4, q = rr * (1.15 + .3 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * q, y + Math.sin(a) * q * .6 - s * .25 * (1 - k), s * .06, 0, TAU); ctx.fill(); }
    }
  } else if (f.kind === "inkRing") {
    const armed = !(f.arming > 0), ri = Math.max(0, f.inner || 0) * s, ro = r, pulse = quiet ? .5 : .5 + .5 * Math.sin(now / 90);
    ctx.beginPath(); ctx.ellipse(x, y, ro, ro * .6, 0, 0, TAU); ctx.ellipse(x, y, ri, ri * .6, 0, TAU, 0, true);
    ctx.fillStyle = armed ? "rgba(255,80,190,.34)" : "rgba(255,80,190,.1)"; ctx.fill("evenodd");
    ctx.strokeStyle = armed ? "rgba(255,150,220,.95)" : "rgba(255,130,210,.6)"; ctx.lineWidth = armed ? 2 : 1.5; if (!armed) ctx.setLineDash([s * .12, s * .1]);
    ctx.beginPath(); ctx.ellipse(x, y, ro, ro * .6, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y, ri, ri * .6, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    if (armed) { ctx.fillStyle = "#05070b"; ctx.globalAlpha = .7 + .3 * pulse; const n = 14, mid = (ri + ro) / 2; for (let i = 0; i < n; i++) { const a = i / n * TAU + (f.inner || 0); ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * mid, y + Math.sin(a) * mid * .6 - s * .12, s * .09, s * .2, 0, 0, TAU); ctx.fill(); } }
  }
  ctx.restore();
}
