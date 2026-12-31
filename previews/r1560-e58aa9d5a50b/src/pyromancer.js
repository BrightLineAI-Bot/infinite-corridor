// Pyromancer (Tim, 2026-12-12): the Verge Cleaver's fire passive, a Transit Lattice passive held as `field:pyromancer`
// (lattice-fields.ts TOOL_FORMS). Every number is in PYROMANCER below; game.ts supplies the hooks (artBlow, artPower, artOpen,
// reachLock, orreryWhere) and calls pyroSwing at a swing's contact, pyroSlam as a jump-attack slam lands, tickPyromancer every
// frame; combat-visuals.ts calls drawPyromancer (both views: Close View projects this floor layer and lifts the clones).
//
// 1. BURNING SWATHES. Held, with the Verge Cleaver in hand, every swing (at its contact; never an Echo copy, the Shadow Clone's or
//    the daggers' second cut) lays a swathe of burning ground along its arc: a band `width` tiles either side of an arc `along` × the
//    swing's reach from the Wayfarer, as wide as the swing (at most `arc` degrees), for `life` s. Sampled at `points` points; a
//    point over a wall is unlit (never drawn, never burning). At most `pool` at once: a new one takes the oldest's place. Every
//    `tick` s each foe standing in any swathe takes `share` × the swing's normal hit (game.artBlow: the weapon's glyphs, Severed and
//    on-hit as a weapon art's blow; one tick a foe however many swathes overlap) and is set burning by the game's own Burn
//    (glyphs.ts glyphBurn: `burn.share` of what the tick dealt each second, for `burn.seconds` s).
// 2. THE ERUPTION. With Pyromancer AND the leap-slam passive (`slamPassive`: Spinosaur's Echo, whose jump-attack slam is the
//    "leap slam") both held, a jump-attack slam of the Verge Cleaver that lands within `near` tiles of burning ground (a swathe, or
//    the awakened Fissure's lava crack while it burns) erupts: every foe within `radius` tiles takes `share` × a normal hit (more
//    the more swathes lie in that radius: `perSwathe` each past the first, up to `maxShare`), staggered `stun` s and set burning.
//    The fire within `consumeRadius` tiles of the landing is consumed (it bursts and gutters out); fire farther off stays.
// 3. THE CASCADE OF FIRE CLONES. That eruption raises `branching[0]` fire clones of the Wayfarer out of the fire (one cascade at
//    a time, at most once every `cooldown` s). Each rises, leaps in a visible arc and slams its foe: every foe within `radius`
//    takes `share` × `genShare[gen]` × the eruption's normal hit and is set burning. A clone picks, from where it rises: (first
//    clone of the first generation) the Wayfarer's locked target; else the nearest foe within `range` not yet struck or claimed
//    by this cascade (so a crowd is spread); else the nearest foe within `range` (a lone boss: they leap high and come down on it
//    again); with none, it hops where it stands and slams the empty ground (a flare of embers: a fizzle, on purpose).
//    When a clone's slam lands on its foe standing in burning ground at that moment, the spot erupts (`burst`) and
//    `branching[gen]` clones of the next generation leap out of it toward other foes, `stagger` s later: once per distinct foe a
//    generation (two clones striking one boss in fire send the next generation once). The cascade stops at `depth` generations
//    and never has more than `cap` clones in all (the pool is made at that size). What consumes fire is `consume` (Tim,
//    undecided): "slam" (the default), only the Wayfarer's erupting slam (the fire within `eruption.consumeRadius` of its
//    landing); "every", each branching clone hit also consumes the fire round its foe, so the next generation's hit on it spawns
//    more only if fire is there again (laid anew, or the foe walked into other fire). A lone boss the slam lands on (its fire
//    consumed): 2 clone hits either way; with fire left under it just outside the consume radius, or laid again, 5 under "slam"
//    (2 + 2 + 1), 4 under "every" (5 if it is lit again between the second and third generations).
//    Clones can't be targeted or hurt; they are effects, not actors.
// 4. Lava Slash and the Fissure stay as they are; the Fissure's lava crack counts as burning ground here, and is consumed whole
//    when consumed (`eruption.crack`).
//
// Bounded: fixed pools made once and reused (swathes `pool`, clones `clones.pool`, flashes `view.flashes`), nothing allocated per
// frame. Runtime game.pyromancer; the swathes and the cooldown are saved for exact resume (savedPyromancer, in the area they
// were laid), clones and a cascade in flight are not (a reload ends them, as a plunge in progress). A pause stops it all (update
// time). A new area clears it. Reduced motion and safe mode hold the flames still; the low quality tier drops the flame tongues.
import { unharmablePerson } from "./townsfolk.js?v=r1560-e58aa9d5a50b";
import { hasEcho } from "./echoes.js?v=r1560-e58aa9d5a50b";
import { weaponKey } from "./items.js?v=r1560-e58aa9d5a50b";
import { latticePassives } from "./transit-lattice.js?v=r1560-e58aa9d5a50b";
import { AWAKENED_ARTS } from "./weapon-arts.js?v=r1560-e58aa9d5a50b";
import { PLUNGE_AFTERIMAGE_VIEW } from "./brawler-spells.js?v=r1560-e58aa9d5a50b";
import { relicStatusDamage, relicStatusDuration, RELIC_STATUS_STRETCH_MAX } from "./relic-armor.js?v=r1560-e58aa9d5a50b"; // the Timemaster's Garb: the burning swathes
import { flameClonePose, drawFlameClone, drawFlameCloneCard } from "./flame-clone-view.js?v=r1560-e58aa9d5a50b"; // the clones' look (2026-12-12)

const f = Object.freeze;
export const PYROMANCER = f({
  key: "pyromancer", field: "field:pyromancer", name: "Fire Lord", weapon: "verge-cleaver", weaponName: "Verge Cleaver",
  // The leap-slam passive (Tim: "the passive that makes you do the leap slam"): Spinosaur's Echo, the Echo of the beast's Furrow
  // Leap, which makes every jump-attack slam slam twice. Keyed here so it can be changed in one place.
  slamPassive: f({ kind: "echo", id: "spinoRex", name: "Spinosaur's Echo" }),
  swathe: f({ pool: 12, life: 2.5, along: .8, width: .45, arc: 180, points: 5, tick: .5, share: .15, gutter: .45 }),
  burn: f({ share: .25, seconds: 3 }), // glyphs.js?v=r1560-e58aa9d5a50b's own Burn rule: a quarter of the blow each second
  eruption: f({ near: 1.5, radius: 3.5, consumeRadius: 1.25, share: 2.6, perSwathe: .25, maxShare: 3.6, stun: .4, crack: true }),
  // What consumes fire (Tim, 2026-12-12, undecided): "slam", only the Wayfarer's own erupting slam (the fire within
  // `eruption.consumeRadius` of its landing); "every", each clone hit that branches consumes the fire round its foe as well.
  consume: "slam",
  clones: f({ pool: 10, cap: 10, depth: 3, branching: f([2, 2, 1]), genShare: f([1, .8, .6]), share: .9, range: 7, radius: 1.2, stun: .25,
    stagger: .3, rise: .12, leap: .4, fade: .35, spread: .7, first: .06, cooldown: 5, burst: f({ share: .5, radius: 1.5 }),
    lift: f({ base: .9, perTile: .12, max: 1.8, high: 2.2, near: 1.5 }) }),
  view: f({ flashes: 10, scorch: "#2a1a12", flame: "#ff6a2a", core: "#ffd27a", ember: "#ff8a3d", clone: "#ff9a4acc", cloneCore: "#ffe0a0", fizzle: "#ffb070", flashLife: .4, floorLift: 1.6, cloneSolid: 1, heroMelt: .25, shock: 1.45, coreShare: .45 }),
});
const S = PYROMANCER.swathe, E = PYROMANCER.eruption, C = PYROMANCER.clones, V = PYROMANCER.view;
// The consumption rule in force (tests may set PYRO_MODE.consume to try the other; PYROMANCER.consume is the shipped default).
export const PYRO_MODE = { consume: PYROMANCER.consume };
const consumeMode = () => PYRO_MODE.consume === "every" ? "every" : "slam";

// ---------------------------------------------------------------- who holds it
export const pyromancerHeld = (save) => latticePassives(save).includes(PYROMANCER.field);
export const pyroWeapon = (save) => !!save?.equipment?.primary && weaponKey(save.equipment.primary) === PYROMANCER.weapon;
export const pyroOn = (save) => pyroWeapon(save) && pyromancerHeld(save);
export const slamPassiveHeld = (save) => PYROMANCER.slamPassive.kind === "echo" && hasEcho(save, PYROMANCER.slamPassive.id);

// ---------------------------------------------------------------- state (game.pyromancer)
const enemyBodyRadius = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const extra = (e) => Math.max(0, enemyBodyRadius(e) - .38);
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Number(e.hp) > 0;
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
function makeClone() { return { on: false, gen: 1, phase: 0, t: 0, wait: 0, x0: 0, y0: 0, x: 0, y: 0, tx: 0, ty: 0, foe: null, peak: 0, lift: 0, power: 0, ax: 1, ay: 0, struck: false, view: null }; }
export function pyroState(game) {
  return (game.pyromancer ||= {
    where: typeof game.orreryWhere === "function" ? game.orreryWhere() : "",
    swathes: Array.from({ length: S.pool }, () => ({ on: false, x: 0, y: 0, ang: 0, half: 0, r: 1, w: S.width, left: 0, power: 0, lit: 0, gut: 0, age: 0 })),
    clones: Array.from({ length: C.pool }, makeClone),
    flashes: Array.from({ length: V.flashes }, () => ({ life: 0, max: 1, kind: "", x: 0, y: 0, r: 0 })),
    claimed: Array.from({ length: C.cap }, () => null), nClaimed: 0, // this cascade's struck or claimed foes
    branched: Array.from({ length: C.depth }, () => Array.from({ length: C.cap }, () => null)), nBranched: Array.from({ length: C.depth }, () => 0), // per generation: the foes that already sent the next
    cascade: { on: false, spawned: 0, power: 0, hits: 0 },
    tick: S.tick, cool: 0, eruptions: 0,
    stats: { spawned: Array.from({ length: C.depth }, () => 0), hits: Array.from({ length: C.depth }, () => 0) }, // running counts by generation (tests; never saved)
  });
}
export function clearPyromancer(game) {
  const K = game.pyromancer; if (!K) return;
  for (const s of K.swathes) { s.on = false; s.gut = 0; } for (const c of K.clones) { c.on = false; c.foe = null; } for (const q of K.flashes) q.life = 0;
  endCascade(K);
}
function endCascade(K) {
  K.cascade.on = false; K.cascade.spawned = 0; K.cascade.hits = 0; for (let i = 0; i < K.claimed.length; i++) K.claimed[i] = null; K.nClaimed = 0;
  for (let g = 0; g < K.branched.length; g++) { const L = K.branched[g]; for (let i = 0; i < L.length; i++) L[i] = null; K.nBranched[g] = 0; }
}
// Branching counts per distinct foe a generation: a foe struck in fire by two clones of one generation sends the next once.
const branchedAt = (K, gen, e) => { const L = K.branched[gen - 1], n = K.nBranched[gen - 1]; for (let i = 0; i < n; i++) if (L[i] === e) return true; return false; };
function markBranched(K, gen, e) { const L = K.branched[gen - 1]; if (L && K.nBranched[gen - 1] < L.length) L[K.nBranched[gen - 1]++] = e; }
function flash(K, kind, x, y, r) { let q = K.flashes[0]; for (const z of K.flashes) { if (!(z.life > 0)) { q = z; break; } if (z.life < q.life) q = z; } q.life = V.flashLife; q.max = V.flashLife; q.kind = kind; q.x = x; q.y = y; q.r = r; }
// Live counts (tests: nothing piles up).
export function livePyro(game) {
  const K = game.pyromancer, n = { swathes: 0, clones: 0, guttering: 0 }; if (!K) return n;
  for (const s of K.swathes) { if (s.on) n.swathes++; else if (s.gut > 0) n.guttering++; } for (const c of K.clones) if (c.on) n.clones++; return n;
}

// ---------------------------------------------------------------- swathe geometry (no allocation)
const pointX = (s, i) => s.x + Math.cos(s.ang - s.half + 2 * s.half * i / (S.points - 1)) * s.r;
const pointY = (s, i) => s.y + Math.sin(s.ang - s.half + 2 * s.half * i / (S.points - 1)) * s.r;
const litAt = (s, i) => (s.lit >> i) & 1;
// Whether (px, py) stands in swathe `s` (a foe's body widens it by `pad`).
function inSwathe(s, px, py, pad = 0) {
  if (!s.on) return false;
  const dx = px - s.x, dy = py - s.y, d = Math.hypot(dx, dy); if (Math.abs(d - s.r) > s.w + pad) return false;
  let da = Math.atan2(dy, dx) - s.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
  if (Math.abs(da) > s.half + (s.w + pad) / Math.max(.3, s.r)) return false;
  const k = Math.max(0, Math.min(S.points - 1, Math.round((da + s.half) / Math.max(1e-6, 2 * s.half) * (S.points - 1)))); // the nearest sample: lit?
  return !!litAt(s, k);
}
// The distance from (px, py) to the nearest lit point of swathe `s`.
function swatheDist(s, px, py) { let best = Infinity; for (let i = 0; i < S.points; i++) if (litAt(s, i)) best = Math.min(best, Math.hypot(pointX(s, i) - px, pointY(s, i) - py)); return Math.max(0, best - s.w); }
// The awakened Fissure's lava cracks (awakened-arts.ts) while they burn: [x0, y0, x1, y1] segments.
const SEG = { x: 0, y: 0 };
function segDist(px, py, F) { const vx = F.x1 - F.x0, vy = F.y1 - F.y0, L = vx * vx + vy * vy, t = L > 1e-9 ? Math.max(0, Math.min(1, ((px - F.x0) * vx + (py - F.y0) * vy) / L)) : 0; SEG.x = F.x0 + vx * t; SEG.y = F.y0 + vy * t; return Math.hypot(px - SEG.x, py - SEG.y); }
const crackWidth = () => AWAKENED_ARTS.moves.fissure.width;
const cracks = (game) => game.awakenedArts?.fissures || null;
const burningCrack = (F) => !!F && F.on && F.lava && F.left > 0;
// Whether (px, py) stands in burning ground: a swathe or a burning lava crack.
export function inFire(game, px, py, pad = 0) {
  const K = game.pyromancer; if (K) for (const s of K.swathes) if (inSwathe(s, px, py, pad)) return true;
  const L = cracks(game); if (L) for (const F of L) if (burningCrack(F) && segDist(px, py, F) <= crackWidth() + pad) return true;
  return false;
}
// The fire within `r` tiles of (px, py): consumed (it bursts and gutters out). Returns how many pieces went.
function consumeFire(game, K, px, py, r) {
  let n = 0;
  for (const s of K.swathes) if (s.on && swatheDist(s, px, py) <= r) { s.on = false; s.gut = S.gutter; n++; }
  const L = E.crack ? cracks(game) : null; if (L) for (const F of L) if (burningCrack(F) && segDist(px, py, F) <= r + crackWidth()) { F.on = false; flash(K, "consume", SEG.x, SEG.y, crackWidth() * 2); n++; }
  return n;
}

// ---------------------------------------------------------------- 1. a swing lays a swathe
// At a swing's contact (game.ts primaryAttack: not an Echo copy, not a follow cut). `g`: the swing's geometry (x, y: the
// Wayfarer's centre; dx, dy: its aim); `reach` and `arcDeg`: the swing's profile. Returns the swathe, or null.
export function pyroSwing(game, now, g, reach, arcDeg) {
  if (!pyroOn(game.save) || !g) return null;
  const K = pyroState(game); let s = K.swathes[0];
  for (const q of K.swathes) { if (!q.on) { s = q; break; } if (q.age > s.age) s = q; } // the oldest gives way
  const half = Math.min(S.arc, Math.max(10, Number(arcDeg) || S.arc)) * Math.PI / 360, r = Math.max(.6, (Number(reach) || 1.75) * S.along);
  s.on = true; s.gut = 0; s.x = g.x; s.y = g.y; s.ang = Math.atan2(Number(g.dy) || 0, Number(g.dx) || 1); s.half = half; s.r = r; s.w = S.width; s.left = S.life * relicStatusDuration(game.save) /* the Timemaster's Garb: once, as it is laid */; s.age = 0;
  s.power = Math.max(0, Number(game.artPower?.(now)) || 0); s.lit = 0;
  for (let i = 0; i < S.points; i++) if (typeof game.artOpen !== "function" || game.artOpen(pointX(s, i), pointY(s, i))) s.lit |= 1 << i;
  if (!s.lit) { s.on = false; return null; } // all of it over walls
  return s;
}

// Movement Mastery (movement-mastery.ts, Tim 2026-12-27: "lava bursts... with the Verge Cleaver"): a dodge pop leaves a ring of
// burning ground round (x, y), a full-circle swathe `r` tiles out, from the same pool as a swing's (the oldest gives way), at a
// normal hit's power. It burns, sets burning and feeds the eruption exactly as a swing's swathe does. Returns the swathe, or null.
export function lavaRing(game, now, x, y, r) {
  if (!pyroWeapon(game.save) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const K = pyroState(game); let s = K.swathes[0];
  for (const q of K.swathes) { if (!q.on) { s = q; break; } if (q.age > s.age) s = q; }
  s.on = true; s.gut = 0; s.x = x; s.y = y; s.ang = 0; s.half = Math.PI; s.r = Math.max(.3, Number(r) || .9); s.w = S.width; s.left = S.life * relicStatusDuration(game.save); s.age = 0;
  s.power = Math.max(0, Number(game.artPower?.(now)) || 0); s.lit = 0;
  for (let i = 0; i < S.points; i++) if (typeof game.artOpen !== "function" || game.artOpen(pointX(s, i), pointY(s, i))) s.lit |= 1 << i;
  if (!s.lit) { s.on = false; return null; }
  return s;
}

// ---------------------------------------------------------------- 2. the slam erupts
// A jump-attack slam landed at (cx, cy) (game.ts plungeLand). Returns { erupted, swathes, clones } or null.
export function pyroSlam(game, now, cx, cy) {
  const save = game.save; if (!pyroOn(save) || !slamPassiveHeld(save)) return null;
  const K = pyroState(game);
  let near = false; for (const s of K.swathes) if (s.on && swatheDist(s, cx, cy) <= E.near) { near = true; break; }
  if (!near) { const L = cracks(game); if (L) for (const F of L) if (burningCrack(F) && segDist(cx, cy, F) <= E.near + crackWidth()) { near = true; break; } }
  if (!near) return null;
  let pieces = 0; for (const s of K.swathes) if (s.on && swatheDist(s, cx, cy) <= E.radius) pieces++;
  { const L = cracks(game); if (L) for (const F of L) if (burningCrack(F) && segDist(cx, cy, F) <= E.radius + crackWidth()) pieces++; }
  const base = Math.max(0, Number(game.artPower?.(now)) || 0), share = Math.min(E.maxShare, E.share + E.perSwathe * Math.max(0, pieces - 1));
  for (const e of game.enemies) if (hittable(e) && Math.hypot(fx(e) - cx, fy(e) - cy) <= E.radius + extra(e)) { const dealt = game.artBlow(e, base * share, now, E.stun, cx, cy, 0); ignite(game, e, dealt, now); }
  consumeFire(game, K, cx, cy, E.consumeRadius); flash(K, "erupt", cx, cy, E.radius); K.eruptions++;
  let clones = 0;
  if (!K.cascade.on && !(K.cool > 0)) {
    endCascade(K); K.cascade.on = true; K.cascade.power = base; K.cool = C.cooldown;
    const aim = game.player?.meleeAim || save.lastAim || { x: 1, y: 0 }, al = Math.hypot(aim.x, aim.y) || 1, nx = -aim.y / al, ny = aim.x / al;
    const lock = typeof game.reachLock === "function" ? game.reachLock() : null;
    for (let i = 0, n = C.branching[0]; i < n; i++) { const side = n > 1 ? (i / (n - 1) - .5) * 2 : 0; if (spawnClone(game, K, 1, cx + nx * C.spread * side, cy + ny * C.spread * side, C.first * i, i === 0 ? lock : null)) clones++; }
  }
  return { erupted: true, swathes: pieces, clones };
}
// The game's own Burn (glyphs.ts: e.glyphBurn), `burn.share` of what the blow dealt each second.
function ignite(game, e, dealt, now) {
  if (!e || !(dealt > 0)) return; const dps = Math.max(1, Math.round(dealt * PYROMANCER.burn.share));
  if (typeof game.greatbowIgnite === "function") game.greatbowIgnite(e, dps, PYROMANCER.burn.seconds, now);
  else { const b = e.glyphBurn; e.glyphBurn = { until: Math.max(b?.until || 0, now + PYROMANCER.burn.seconds * 1000), dps: Math.max(b?.dps || 0, dps), tick: b?.tick || 0 }; }
}

// ---------------------------------------------------------------- 3. the clones
const claimedBy = (K, e) => { for (let i = 0; i < K.nClaimed; i++) if (K.claimed[i] === e) return true; return false; };
function claim(K, e) { if (!e || claimedBy(K, e) || K.nClaimed >= K.claimed.length) return; K.claimed[K.nClaimed++] = e; }
// The foe a clone rising at (x, y) leaps at: `prefer` (the lock) if in range; else the nearest unclaimed within range; else the
// nearest within range; else null (it slams where it stands).
export function cloneTarget(game, K, x, y, prefer = null) {
  if (prefer && hittable(prefer) && Math.hypot(fx(prefer) - x, fy(prefer) - y) - extra(prefer) <= C.range && !claimedBy(K, prefer)) return prefer;
  let fresh = null, fd = Infinity, any = null, ad = Infinity;
  for (const e of game.enemies) {
    if (!hittable(e) || e.farBelow) continue; const d = Math.hypot(fx(e) - x, fy(e) - y) - extra(e); if (d > C.range) continue;
    if (d < ad) { ad = d; any = e; } if (d < fd && !claimedBy(K, e)) { fd = d; fresh = e; }
  }
  return fresh || any;
}
function spawnClone(game, K, gen, x, y, wait, prefer) {
  if (K.cascade.spawned >= C.cap) return null;
  let c = null; for (const q of K.clones) if (!q.on) { c = q; break; } if (!c) return null;
  const foe = cloneTarget(game, K, x, y, prefer); claim(K, foe);
  c.on = true; c.gen = gen; c.phase = 0; c.t = 0; c.wait = Math.max(0, wait); c.x0 = x; c.y0 = y; c.x = x; c.y = y; c.foe = foe; c.struck = false; c.lift = 0;
  c.tx = foe ? fx(foe) : x; c.ty = foe ? fy(foe) : y; c.power = K.cascade.power * C.share * (C.genShare[gen - 1] ?? C.genShare[C.genShare.length - 1]);
  const d = Math.hypot(c.tx - x, c.ty - y), L = C.lift; c.peak = d < L.near ? L.high : Math.min(L.max, L.base + L.perTile * d);
  if (d > 1e-3) { c.ax = (c.tx - x) / d; c.ay = (c.ty - y) / d; } else { const a = game.player?.meleeAim || game.save?.lastAim; c.ax = Number(a?.x) || 1; c.ay = Number(a?.y) || 0; }
  K.cascade.spawned++; K.stats.spawned[gen - 1]++; return c;
}
// One clone's slam at its landing.
function cloneSlam(game, K, c, now) {
  const x = c.x, y = c.y; let hit = 0;
  for (const e of game.enemies) if (hittable(e) && Math.hypot(fx(e) - x, fy(e) - y) <= C.radius + extra(e)) { const dealt = game.artBlow(e, c.power, now, C.stun, x, y, 0); ignite(game, e, dealt, now); hit++; if (e === c.foe) c.struck = true; }
  if (c.foe && !c.struck && Math.hypot(fx(c.foe) - x, fy(c.foe) - y) <= C.radius + extra(c.foe)) c.struck = true;
  if (c.struck) { K.cascade.hits++; K.stats.hits[c.gen - 1]++; }
  flash(K, c.foe ? "clone" : "fizzle", x, y, C.radius);
  // Branching: its foe in burning ground now; the fire under it is consumed and births the next generation from where it stands.
  const e = c.foe;
  if (c.struck && e && c.gen < C.depth && !branchedAt(K, c.gen, e) && inFire(game, fx(e), fy(e), extra(e))) {
    const ex = fx(e), ey = fy(e); markBranched(K, c.gen, e); if (consumeMode() === "every") consumeFire(game, K, ex, ey, E.consumeRadius);
    const B = C.burst; for (const q of game.enemies) if (hittable(q) && Math.hypot(fx(q) - ex, fy(q) - ey) <= B.radius + extra(q)) { const dealt = game.artBlow(q, K.cascade.power * B.share, now, 0, ex, ey, 0); ignite(game, q, dealt, now); }
    flash(K, "erupt", ex, ey, B.radius);
    for (let i = 0, n = C.branching[c.gen] || 0; i < n; i++) spawnClone(game, K, c.gen + 1, ex, ey, C.stagger + C.first * i, null);
  }
  return hit;
}

// ---------------------------------------------------------------- the frame
export function tickPyromancer(game, dt, now) {
  const K = game.pyromancer; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  const where = typeof game.orreryWhere === "function" ? game.orreryWhere() : ""; if (K.where !== where) { clearPyromancer(game); K.where = where; }
  if (K.cool > 0) K.cool = Math.max(0, K.cool - dt);
  for (const q of K.flashes) if (q.life > 0) q.life = Math.max(0, q.life - dt);
  let live = 0;
  for (const s of K.swathes) { if (s.gut > 0) s.gut = Math.max(0, s.gut - dt); if (!s.on) continue; s.age += dt; if ((s.left -= dt) <= 0) { s.on = false; s.gut = S.gutter * .5; } else live++; }
  // the burn: one tick a foe, at the strongest swathe it stands in
  if (live) {
    K.tick -= dt;
    while (K.tick <= 0) {
      K.tick += S.tick;
      for (const e of game.enemies) {
        if (!hittable(e)) continue; let power = 0; const ex = fx(e), ey = fy(e), pad = extra(e);
        for (const s of K.swathes) if (s.power > power && inSwathe(s, ex, ey, pad)) power = s.power;
        if (power > 0) { const dealt = game.artBlow(e, power * S.share * relicStatusDamage(game.save) /* the Garb: a ground field's damage over time */, now, 0, ex, ey, 0, false /* damage over time: no Imbue */); ignite(game, e, dealt, now); }
      }
    }
  } else K.tick = S.tick;
  // the clones
  let clones = 0;
  for (const c of K.clones) {
    if (!c.on) continue; clones++;
    if (c.wait > 0) { c.wait -= dt; if (c.wait > 0) continue; }
    c.t += dt;
    if (c.phase === 0) { c.lift = 0; if (c.t >= C.rise) { c.phase = 1; c.t -= C.rise; } else continue; } // rising out of the fire
    if (c.phase === 1) { // the leap: an arc up and down onto its foe, following it
      if (c.foe && hittable(c.foe)) { c.tx = fx(c.foe); c.ty = fy(c.foe); }
      const k = Math.min(1, c.t / C.leap); c.x = c.x0 + (c.tx - c.x0) * k; c.y = c.y0 + (c.ty - c.y0) * k; c.lift = 4 * c.peak * k * (1 - k);
      const d = Math.hypot(c.tx - c.x0, c.ty - c.y0); if (d > 1e-3) { c.ax = (c.tx - c.x0) / d; c.ay = (c.ty - c.y0) / d; }
      if (k >= 1) { c.lift = 0; c.phase = 2; c.t = 0; cloneSlam(game, K, c, now); }
      continue;
    }
    if (c.t >= C.fade) { c.on = false; c.foe = null; }
  }
  if (K.cascade.on && !clones) endCascade(K);
  else if (K.cascade.on) { let any = false; for (const c of K.clones) if (c.on) { any = true; break; } if (!any) endCascade(K); }
}

// ---------------------------------------------------------------- save (exact resume): the swathes and the cooldown, in their area
export const PYRO_RECORD = 1;
const r3 = (v) => Math.round(Number(v) * 1000) / 1000;
export function savedPyromancer(game) {
  const K = game?.pyromancer; if (!K) return null;
  const swathes = []; for (const s of K.swathes) if (s.on && s.left > 0) swathes.push({ x: r3(s.x), y: r3(s.y), ang: r3(s.ang), half: r3(s.half), r: r3(s.r), w: r3(s.w), left: r3(s.left), power: r3(s.power), lit: s.lit | 0, age: r3(s.age) });
  if (!swathes.length && !(K.cool > 0)) return null;
  return { v: PYRO_RECORD, where: K.where, cool: r3(K.cool), tick: r3(K.tick), swathes };
}
const num = (v, lo, hi, d = lo) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export function restorePyromancer(game, rec) {
  if (!rec || typeof rec !== "object" || rec.v !== PYRO_RECORD) return false;
  const K = pyroState(game); clearPyromancer(game); K.where = typeof game.orreryWhere === "function" ? game.orreryWhere() : K.where;
  K.cool = num(rec.cool, 0, C.cooldown); K.tick = num(rec.tick, 0, S.tick, S.tick);
  if (rec.where !== K.where) return true; // another area: the fire stayed there (the cooldown is the Wayfarer's)
  const list = Array.isArray(rec.swathes) ? rec.swathes : [];
  for (let i = 0; i < list.length && i < K.swathes.length; i++) {
    const q = list[i], s = K.swathes[i]; if (!q || typeof q !== "object") continue;
    const x = Number(q.x), y = Number(q.y); if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    s.on = true; s.gut = 0; s.x = x; s.y = y; s.ang = num(q.ang, -Math.PI * 2, Math.PI * 2, 0); s.half = num(q.half, 0, Math.PI, Math.PI / 2); s.r = num(q.r, .3, 6, 1.4); s.w = num(q.w, .05, 2, S.width);
    s.left = num(q.left, 0, S.life * RELIC_STATUS_STRETCH_MAX); s.power = num(q.power, 0, 1e9); s.lit = (Number(q.lit) | 0) & ((1 << S.points) - 1); s.age = num(q.age, 0, 1e6);
    if (!(s.left > 0) || !s.lit) s.on = false;
  }
  return true;
}

// ---------------------------------------------------------------- presentation (both views: Close View projects the floor and lifts the clones)
// The lit runs of swathe `s` at radius r, as one path of true arcs (the floor's transform is linear in both views).
const AC = { x: 0, y: 0 };
function arcPath(ctx, toScreen, s, r, unit) {
  ctx.beginPath(); AC.x = s.x; AC.y = s.y; const [cx, cy] = toScreen(AC), step = 2 * s.half / (S.points - 1), a0 = s.ang - s.half;
  for (let i = 0; i < S.points; ) {
    if (!litAt(s, i)) { i++; continue; }
    let j = i; while (j + 1 < S.points && litAt(s, j + 1)) j++;
    const from = a0 + step * Math.max(0, i - .5 * (i > 0 ? 1 : 0)), to = a0 + step * Math.min(S.points - 1, j + .5 * (j < S.points - 1 ? 1 : 0)); // a lone lit point still shows a short run
    ctx.moveTo(cx + Math.cos(from) * r * unit, cy + Math.sin(from) * r * unit); ctx.arc(cx, cy, r * unit, from, to);
    i = j + 1;
  }
}
const P = { x: 0, y: 0 };
export function drawPyromancer(ctx, game, toScreen, s, t, capture = null) {
  const K = game.pyromancer; if (!K) return;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low", lit = capture ? V.floorLift : 1; // Close View's projected floor is lit by the scene: the fire a little stronger to read the same
  ctx.save(); try {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const q of K.swathes) {
      if (q.on) {
        const fade = Math.min(1, q.left / .5, q.age / .12) * lit, flick = still ? .85 : .7 + .3 * Math.sin(t * 11 + q.x * 3 + q.y * 5);
        arcPath(ctx, toScreen, q, q.r, s);
        ctx.globalAlpha = .3 * fade; ctx.strokeStyle = V.scorch; ctx.lineWidth = Math.max(3, s * q.w * 2.1); ctx.stroke(); // the scorched ground
        ctx.globalAlpha = .42 * fade * flick; ctx.strokeStyle = V.flame; ctx.lineWidth = Math.max(2, s * q.w * 1.5); ctx.stroke(); // the burning band (the Volcanic ground's fire)
        ctx.globalAlpha = Math.min(1, .7 * fade); ctx.strokeStyle = V.core; ctx.lineWidth = Math.max(1, s * q.w * .3); ctx.stroke(); // the lava core (the Fissure's)
        if (!low) { ctx.strokeStyle = V.ember; ctx.lineWidth = Math.max(1, s * .05); ctx.globalAlpha = Math.min(1, .8 * fade); ctx.beginPath(); // flame tongues licking up
          for (let i = 0; i < S.points; i++) { if (!litAt(q, i)) continue; const [x, y] = toScreen({ x: pointX(q, i), y: pointY(q, i) }), h = s * (.22 + (still ? .08 : .1 * Math.sin(t * 13 + i * 2.1 + q.age * 7))); ctx.moveTo(x, y); ctx.lineTo(x + (still ? 0 : Math.sin(t * 7 + i) * s * .04), y - h); }
          ctx.stroke(); }
      } else if (q.gut > 0) { // consumed (or burnt out): it bursts and gutters out
        const k = q.gut / S.gutter, grow = still ? 1 : 1 + .5 * (1 - k);
        arcPath(ctx, toScreen, q, q.r, s); ctx.globalAlpha = .7 * k; ctx.strokeStyle = V.core; ctx.lineWidth = Math.max(2, s * q.w * 2.4 * grow); ctx.stroke();
        ctx.globalAlpha = .5 * k; ctx.strokeStyle = V.scorch; ctx.lineWidth = Math.max(2, s * q.w * 1.2); ctx.stroke();
      }
    }
    for (const q of K.flashes) { if (!(q.life > 0)) continue; const k = q.life / q.max, [x, y] = toScreen(q), R = q.r * s * (still ? 1 : 1.1 - .3 * k), col = q.kind === "fizzle" ? V.fizzle : V.flame;
      ctx.globalAlpha = (q.kind === "fizzle" ? .2 : .35) * k * lit; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      if (q.kind !== "fizzle") { ctx.globalAlpha = Math.min(1, .8 * k * k * lit); ctx.fillStyle = V.core; ctx.beginPath(); ctx.arc(x, y, R * V.coreShare * (still ? 1 : .6 + .4 * k), 0, 7); ctx.fill(); // the white-hot heart of the burst, gone first
        if (!still) { ctx.globalAlpha = .55 * k; ctx.strokeStyle = V.ember; ctx.lineWidth = Math.max(1, s * .05 * k); ctx.beginPath(); ctx.arc(x, y, q.r * s * (1 + (V.shock - 1) * (1 - k)), 0, 7); ctx.stroke(); } } // the shock ring running out past it
      ctx.globalAlpha = k; ctx.strokeStyle = V.core; ctx.lineWidth = Math.max(2, s * .08 * k); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
      if (!low && !still) { ctx.strokeStyle = V.ember; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t; ctx.moveTo(x + Math.cos(a) * R * .3, y + Math.sin(a) * R * .3); ctx.lineTo(x + Math.cos(a) * R * (1.25 - .3 * k), y + Math.sin(a) * R * (1.25 - .3 * k)); } ctx.stroke(); } }
    ctx.globalAlpha = 1;
    for (const c of K.clones) { if (!c.on || c.wait > 0) continue; drawClone(ctx, game, c, toScreen, s, still, capture, t, low); }
  } finally { ctx.restore(); }
}
// A clone's pose: 0..1 through Close View's hammer stomp (PLUNGE_AFTERIMAGE_VIEW.strikeAt: the stomp lands), and its opacity.
export function clonePose(c) {
  const A = PLUNGE_AFTERIMAGE_VIEW, at = A.strikeAt;
  if (c.phase === 0) { const k = Math.min(1, c.t / C.rise); return { amount: 0, alpha: .85 * k }; }
  if (c.phase === 1) { const k = Math.min(1, c.t / C.leap); return { amount: at * k, alpha: .85 }; }
  const k = Math.max(0, 1 - c.t / C.fade); return { amount: at + (1 - at) * (1 - k), alpha: .85 * k };
}
// One clone (flame-clone-view.ts): Standard View, the Wayfarer's own body in flame; Close View, her own hero model as translucent
// flame through captureActor (`fireHero`: close-view.ts and fire-clone-hero.ts; the old lit hammer-stomp model when the hero is not
// there, its wings and tongues on its card).
function drawClone(ctx, game, c, toScreen, s, still, capture, t, low) {
  const q = flameClonePose(c, C); if (!(q.alpha > 0)) return;
  P.x = c.x; P.y = c.y; const [x, y] = toScreen(P);
  ctx.globalAlpha = .45 * q.alpha; ctx.fillStyle = V.flame; ctx.beginPath(); ctx.ellipse(x, y + s * .3, s * .32 * (1 - Math.min(.6, c.lift / 3)), s * .14, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; // the fire under it
  // `fireHero`: Close View draws it on the Wayfarer's own hero model as translucent flame (fire-clone-hero.ts); without the hero
  // model, the lit hammer-stomp model (`kind`, `fire`) with the wings and tongues on its card (`decorate`, skipped while `heroDrawn`)
  const view = (c.view ||= { source: c, x: 0, y: 0, lift: 0, height: 1.9, solid: true /* Close View: never dithered by the torch or fog (close-view.ts nativeAux.solid) */, fireHero: true, heroDrawn: false, draw: null, sample: null, decorate: null,
    out: { kind: "playerHammerStomp", x: 0, y: 0, lift: 0, yaw: 0, shadow: false, fire: true, alpha: 1, pose: "attack", amount: 0, pace: 0, crouch: 0, tuck: 0, raise: 0, slam: 0, flash: 0, burn: 0, wings: 0, heroLift: 0, heroAlpha: 0 } });
  if (!view.draw) { view.draw = (g2, unit) => { drawFlameClone(g2, c, C, game.save, c.x * unit, c.y * unit, unit, VIEW_CLOCK.t, VIEW_CLOCK.still, VIEW_CLOCK.low); };
    view.decorate = (g2, unit) => { if (!view.heroDrawn) drawFlameCloneCard(g2, c, C, game.save, c.x * unit, (c.y + .37) * unit, unit, VIEW_CLOCK.t, VIEW_CLOCK.still, VIEW_CLOCK.low); };
    view.sample = () => { const p = flameClonePose(c, C), o = view.out; o.x = c.x; o.y = c.y + .37; o.lift = c.lift - p.sink; o.yaw = Math.atan2(c.ay, c.ax); o.alpha = p.alpha > 0 ? V.cloneSolid : 0; /* solid: no dithered translucency; she rises out of and melts back into the fire (sink) */ o.amount = p.amount; o.crouch = p.crouch; o.tuck = p.tuck;
      o.raise = p.raise; o.slam = p.slam; o.flash = p.flash; o.burn = p.burn; o.wings = p.wings; o.heroAlpha = Math.min(1, p.alpha / .85); o.heroLift = c.lift - (c.phase === 2 ? V.heroMelt * p.sink : p.sink); return o; }; } // the hero model burns away rather than sinking whole
  view.x = c.x; view.y = c.y + .37; view.lift = c.lift; view.heroDrawn = false; // close-view.ts sets it again when the hero model takes it this frame
  VIEW_CLOCK.t = t; VIEW_CLOCK.still = still; VIEW_CLOCK.low = low;
  const captured = capture?.captureActor?.(view);
  if (!captured) drawFlameClone(ctx, c, C, game.save, x, y, s, t, still, low);
  if (!still && c.phase === 1) { ctx.globalAlpha = .5; ctx.strokeStyle = V.ember; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.moveTo(x, y - c.lift * s); ctx.lineTo(x - c.ax * s * .4, y - c.lift * s - c.ay * s * .4 + s * .15); ctx.stroke(); ctx.globalAlpha = 1; } // a trail of flame
}
const VIEW_CLOCK = { t: 0, still: false, low: false }; // the frame's clock and look, read by the captured closures (no allocation)
