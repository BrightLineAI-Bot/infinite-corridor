// Night Hawk (Tim, 2026-12-12): the Fourfold Daggers' blackbird passive, a Transit Lattice passive held as `field:night-hawk`
// (lattice-fields.ts TOOL_FORMS). Every number is in NIGHT_HAWK below; game.ts supplies the hooks (artPower, hawkBlow, artOpen,
// artAim, reachLock, orreryWhere, chargeQuicken, artVisual) and calls nightHawkCut once a dagger cut, nightHawkHurt from the
// frame's damage tally, tickNightHawk every frame; weapon-arts.ts hands the daggers' charge to this ladder (game.ts
// nightHawkLadder / nightHawkHoldTick / nightHawkRelease); combat-visuals.ts calls drawNightHawk (both views).
//
// 1. BLACKBIRDS (always on). Each dagger cut sends one blackbird: a swing step (melee-swing.ts) sends one a blade at its
//    contact (the quick right and left cuts one, the cross both hands two), and an Echo copy's two quick cuts one each (a copy
//    lands as its own attack, so its birds come at its share). Its foe: the first foe the cut struck, else her locked target
//    within `dive.range`, else the nearest foe ahead of her within it (the auto-target, as her swing's aim), else the point ahead.
//    It swoops in from above-behind her (`dive.time` s), strikes once for `dive.share` of the cut, and wheels away. At most
//    `dive.cap` dives fly at once (a new one takes the place of the oldest that has already struck; none has: it is dropped).
//    The Shadow Clone's swings send none.
// 2. THE CHARGE LADDER. The daggers' art charge (weapon-arts.ts: three presses arm it, hold past the grace) runs on these bands,
//    in seconds held past the grace (Blade Stream held or not). EVERY band spends the stored charge (she re-arms between bands).
//    - SMALL, released before `bands.small`: the Wind Vortex, a damage shield for `shield.seconds` s. While it is up she takes
//      `shield.reduction` less damage from every blow. The store: it keeps all the damage it prevents and `shield.through` of
//      what still gets through (so heavy blows fill it fast), at most `shield.storeCap` × her maximum health. Each of her own
//      dagger cuts that strikes a foe channels `channel.share` of the store into it as bonus damage, never more than
//      `channel.cap` × that cut's damage; what is channelled drains the store. A new shield refreshes the time, the store kept.
//    - MEDIUM, from `bands.small` to `bands.full`: the Blackbird Volley. `volley.count` birds cast forward in a staggered rank
//      `volley.width` tiles wide (alternate birds `volley.stagger` back), flying `volley.range` tiles and piercing every foe
//      they pass (each foe once a bird), `volley.min` → `volley.max` × a hit by how far through the band she held.
//    - FULL, from `bands.full` (held to `bands.max` it releases itself): the Tornado Flock. With Blade Stream held its storm
//      fires as today (`full.share` of a hit) and is `tornado.grow` tiles wider while the flock circles it, round her; without
//      it (Tim, 2026-12-12) the flock circles where she stands, with no blade storm. `tornado.birds` birds sweep in from four
//      directions and circle (`tornado.radius` + `tornado.grow` tiles: the damage area); every `tornado.tick` s each foe inside
//      takes `tornado.share` of a hit. After `tornado.linger` s the flock scatters outward, each bird striking whatever it
//      passes (`scatter`). With the Wind Vortex up at the release (Tim, 2026-12-12), the flock follows her and holds
//      `tornado.shielded.linger` s, its ticks and scatter `tornado.shielded.damage` × harder.
//    Gathered Breath (game.chargeQuicken(`breath.span`) = k ≤ 1) brings both thresholds to k × and holds the full band open
//    min(`breath.longCap`, 1 / k) × as long.
//
// Bounded: one bird pool (`birds.pool`), one puff pool (`view.puffs`), each bird's fixed hit list; nothing is allocated per
// frame. Runtime game.nightHawk; the shield's time and store are saved for exact resume (savedNightHawk); birds and the flock in
// flight are not (a reload ends them). A pause stops it all (update time). A new area clears the birds and the flock (the
// shield is hers and stays); death ends the shield. Reduced motion holds the wings and swirls still; the low tier draws
// simpler birds (no trails, no sheen) and fewer (no decorative birds in the flock, fewer feathers).
import { unharmablePerson } from "./townsfolk.js?v=r1476-edf517c9b8d3";
import { weaponKey } from "./items.js?v=r1476-edf517c9b8d3";
import { latticePassives } from "./transit-lattice.js?v=r1476-edf517c9b8d3";
import { WEAPON_ARTS, artFor, startBladeStream } from "./weapon-arts.js?v=r1476-edf517c9b8d3";
import { ladderPerfect, windowOf, perfectMul, perfectMessage, chargeRingSpec, ringFromBands, drawChargeRing, CHARGE_RING_PASS } from "./charge-ring.js?v=r1476-edf517c9b8d3"; // the shared charge ring and perfect window (2026-12-16)

const f = Object.freeze;
const STREAM = WEAPON_ARTS.arts["blade-stream"];
export const NIGHT_HAWK = f({
  key: "night-hawk", field: "field:night-hawk", name: "Night Hawk", weapon: "fourfold-daggers", weaponName: "Fourfold Daggers", stream: "blade-stream",
  birds: f({ pool: 24 }), // every bird in flight: dives, the volley, the flock
  // A dive: `share` of the cut; from `from` tiles behind her and `height` up, `time` s to strike, `away` s wheeling off at `awaySpeed`.
  // Its foe: the cut's first struck foe, else the lock within `range`, else the nearest within `range` ahead (aim · dir ≥ `cone`).
  dive: f({ cap: 7, share: .25, range: 4.5, cone: .35, from: 1.1, height: 1.4, time: .26, away: .42, awaySpeed: 5, turn: 2.6, reach: 1.2, stun: .05 }),
  bands: f({ small: .6, full: 2, max: 2.8 }),
  breath: f({ span: 2, longCap: 1.6 }),
  // The Wind Vortex. The store model: prevented damage + `through` × the damage that still lands, in health points, capped at
  // `storeCap` × maximum health. A cut channels min(store × `channel.share`, `channel.cap` × the cut's damage) as bonus damage.
  shield: f({ seconds: 6, reduction: .3, through: .5, storeCap: .6, channel: f({ share: .25, cap: 1.5, stun: .06 }) }),
  volley: f({ count: 5, width: 3, stagger: .45, speed: 12, range: 7, radius: .35, hits: 8, min: .6, max: 1.1, stun: .12, lift: .55 }),
  full: f({ share: WEAPON_ARTS.charge.perfectShare }), // Blade Stream's release share at the full band (a perfect release's)
  tornado: f({ birds: 12, radius: STREAM.radius, grow: 1, enter: .35, from: 3.4, linger: 1, tick: .2, share: .12, maxTicks: 4, spin: 5.2, stun: .05,
    shielded: f({ linger: 5, damage: 1.5 }), // the Wind Vortex up at the release: the flock follows her this long, this much harder
    scatter: f({ speed: 10, range: 4, radius: .4, share: .35, hits: 6, stun: .08 }) }),
  // Close View lifts each bird as a small card (`card`: its sprite box scale, height and foot below the body), so a flock fits the
  // shared sprite atlas and a bird's height stays inside its box.
  view: f({ size: f({ dive: 1.3, volley: 1.25, flock: 1.05 }), card: f({ scale: .45, height: .8, foot: .15, lift: .62 }), puffs: 16, feathers: 5, lowFeathers: 2, ghosts: 6, trail: 4, bandFlash: .35, puffLife: .55,
    // The birds (Tim, 2026-12-12): black with a faint violet-blue sheen, restrained red accents (a swoop on each wing, a slash on
    // the body), red feet and beak, clear blue eyes. The low tier keeps the blue eye and a red beak.
    body: "#0b0a12", wing: "#14121f", sheen: "#5f6ad6", sheen2: "#9a7ff0", eye: "#4fb8ff", eyeCore: "#d8f1ff", beak: "#d2232e", feet: "#c41f2a", accent: "#b3202b", shadow: "#06040c", feather: "#1a1726",
    wind: "#cfd6e2", windCore: "#f4f7ff", windDeep: "#8d97ab", storm: "#9aa3c8", trailCol: "#4a4f86",
    track: "#232238", small: "#cfd6e4", medium: "#7a82e6", full: "#c890ff", fill: "#f2f0ff", outline: "#05030a" }),
  messages: f({ shield: "Night Hawk: the Wind Vortex wraps round you.", volley: "Night Hawk: a volley of blackbirds!", tornado: "Night Hawk: the flock gathers into a storm!", tornadoShield: "Night Hawk: the flock rides your vortex!" }),
});
const N = NIGHT_HAWK;

// ---------------------------------------------------------------- who holds it (memoised: no allocation a frame)
const HELD = { item: undefined, list: undefined, len: -1, daggers: false, nh: false };
function held(save) {
  const item = save?.equipment?.primary || null, list = latticePassives(save);
  if (HELD.item !== item || HELD.list !== list || HELD.len !== list.length) { HELD.item = item; HELD.list = list; HELD.len = list.length;
    HELD.daggers = !!item && weaponKey(item) === N.weapon; HELD.nh = list.includes(N.field); }
  return HELD;
}
export const nightHawkHeld = (save) => held(save).nh;
// On: Night Hawk held and the Fourfold Daggers in hand. The charge ladder is this.
export const nightHawkOn = (save) => { const h = held(save); return h.nh && h.daggers; };

// ---------------------------------------------------------------- the ladder's bands (pure)
const BANDS = { small: 0, full: 0, max: 0 };
export function hawkBands(k = 1) {
  const q = Math.max(.05, Math.min(1, Number(k) || 1)), B = N.bands;
  BANDS.small = B.small * q; BANDS.full = B.full * q; BANDS.max = BANDS.full + (B.max - B.full) * Math.min(N.breath.longCap, 1 / q);
  return BANDS;
}
export const hawkBand = (heldFor, k = 1) => { const b = hawkBands(k), h = Number(heldFor) || 0; return h >= b.full ? "full" : h >= b.small ? "medium" : "small"; };
export const volleyShare = (heldFor, k = 1) => { const b = hawkBands(k), t = Math.max(0, Math.min(1, ((Number(heldFor) || 0) - b.small) / Math.max(1e-6, b.full - b.small))); return N.volley.min + (N.volley.max - N.volley.min) * t; };
const breathK = (game) => (typeof game?.chargeQuicken === "function" ? Number(game.chargeQuicken(N.breath.span)) || 1 : 1);

// ---------------------------------------------------------------- state (game.nightHawk)
const DIVE = 1, VOLLEY = 2, FLOCK = 3;
const HITS = Math.max(N.volley.hits, N.tornado.scatter.hits);
const enemyBodyRadius = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const extra = (e) => Math.max(0, enemyBodyRadius(e) - .38);
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Number(e.hp) > 0;
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
function makeBird(i) { return { i, on: false, kind: 0, phase: 0, t: 0, dur: 1, x: 0, y: 0, lift: 0, dx: 1, dy: 0, x0: 0, y0: 0, lift0: 0, tx: 0, ty: 0, foe: null, power: 0, struck: false, left: 0, speed: 0, side: 1, ang: 0, rad: 0, rk: 1, hk: .5, seq: 0, n: 0, hit: Array.from({ length: HITS }, () => null), spec: null }; }
export function nightHawkState(game) {
  return (game.nightHawk ||= {
    where: typeof game.orreryWhere === "function" ? game.orreryWhere() : "",
    birds: Array.from({ length: N.birds.pool }, (_, i) => makeBird(i)),
    puffs: Array.from({ length: N.view.puffs }, () => ({ life: 0, x: 0, y: 0, lift: 0, seed: 0, n: 0 })),
    shield: { left: 0, store: 0, pulse: 0, spin: 0, spec: null },
    storm: { on: false, age: 0, x: 0, y: 0, follow: false, stream: false, linger: 0, power: 0, mul: 1, tick: 0, scattered: false, spec: null },
    band: "", bandFlash: 0, seq: 0,
    stats: { dives: 0, diveHits: 0, drops: 0, volleys: 0, volleyHits: 0, storms: 0, stormTicks: 0, scatterHits: 0, channels: 0, channelled: 0, absorbed: 0, stored: 0, shields: 0, perfects: 0 }, // running counts (tests; never saved)
  });
}
// A new area: the birds and the flock end (the shield is hers).
export function clearNightHawkBirds(game) {
  const K = game.nightHawk; if (!K) return;
  for (const b of K.birds) { b.on = false; b.foe = null; b.n = 0; for (let i = 0; i < b.hit.length; i++) b.hit[i] = null; }
  for (const q of K.puffs) q.life = 0; K.storm.on = false;
}
export function liveNightHawk(game) {
  const K = game.nightHawk, n = { birds: 0, dives: 0, volley: 0, flock: 0, puffs: 0 }; if (!K) return n;
  for (const b of K.birds) if (b.on) { n.birds++; if (b.kind === DIVE) n.dives++; else if (b.kind === VOLLEY) n.volley++; else n.flock++; }
  for (const q of K.puffs) if (q.life > 0) n.puffs++;
  return n;
}
function puff(K, x, y, lift) { let q = K.puffs[0]; for (const z of K.puffs) { if (!(z.life > 0)) { q = z; break; } if (z.life < q.life) q = z; } q.life = N.view.puffLife; q.x = x; q.y = y; q.lift = lift; q.seed = (++K.seq * 2.399) % 6.283; }
// A free bird; with none, the oldest dive that has already struck gives way (or, `steal`, any dive). Null: dropped.
function slot(K, steal = false) {
  let old = null; for (const b of K.birds) { if (!b.on) return b; if (b.kind === DIVE && (b.struck || steal) && (!old || b.seq < old.seq)) old = b; }
  return old;
}
function resetBird(K, b, kind) { b.on = true; b.kind = kind; b.phase = 0; b.t = 0; b.struck = false; b.foe = null; b.n = 0; for (let i = 0; i < b.hit.length; i++) b.hit[i] = null; b.seq = ++K.seq; b.side = (K.seq & 1) ? 1 : -1; }
const blow = (game, e, amount, now, stun) => Number(typeof game.hawkBlow === "function" ? game.hawkBlow(e, amount, now, stun) : 0) || 0;
const power = (game, now) => Math.max(0, Number(typeof game.artPower === "function" ? game.artPower(now) : 0) || 0);
const open = (game, x, y) => typeof game.artOpen !== "function" || game.artOpen(x, y);
const struckBy = (b, e) => { for (let i = 0; i < b.n; i++) if (b.hit[i] === e) return true; return false; };

// ---------------------------------------------------------------- the blackbirds (game.ts primaryAttack, once a dagger cut)
// The foe a cut's bird dives on: the first foe the cut struck, else her lock within `dive.range`, else the nearest foe within it
// ahead along (dx, dy); null: none.
export function diveTarget(game, hits, dx, dy) {
  if (hits) for (const e of hits) if (hittable(e)) return e;
  const p = game.player, cx = p.x + .5, cy = p.y + .45, R = N.dive.range, lock = typeof game.reachLock === "function" ? game.reachLock() : null;
  if (lock && hittable(lock) && Math.hypot(fx(lock) - cx, fy(lock) - cy) - extra(lock) <= R) return lock;
  let best = null, bd = Infinity; const dl = Math.hypot(dx, dy) || 1;
  for (const e of game.enemies || []) { if (!hittable(e) || e.farBelow) continue; const ex = fx(e) - cx, ey = fy(e) - cy, d = Math.hypot(ex, ey);
    if (d - extra(e) > R || d >= bd) continue; if (d > 1e-6 && (ex * dx + ey * dy) / (d * dl) < N.dive.cone) continue; bd = d; best = e; }
  return best;
}
// A weighted swing step (melee-swing.ts) strikes in ticks, blade by blade: true the first time blade `b` of the step whose
// record is `payload` strikes something (its channel's once). One number a step, keyed by its record (no per-frame allocation).
const STRUCK = new WeakMap();
export function hawkFirstStrike(payload, b) {
  if (!payload || typeof payload !== "object") return true;
  const m = STRUCK.get(payload) || 0, bit = 1 << Math.max(0, Math.min(7, b | 0)); if (m & bit) return false; STRUCK.set(payload, m | bit); return true;
}
// One cut (`base` its own damage, an Echo copy's share included): `birds` blackbirds (a press's cut one; the daggers' cross two;
// a later tick of a swing none), and with `channelOk` (her own cut, never an Echo copy's) and the Wind Vortex up, its store
// channelled into the first foe it struck. Returns the last bird sent (or null).
export function nightHawkCut(game, now, hits, base, dx, dy, birds = 1, channelOk = true) {
  const save = game?.save; if (!save || !nightHawkOn(save)) return null;
  const K = nightHawkState(game);
  if (channelOk && K.shield.left > 0 && K.shield.store > 0 && hits) channel(game, K, hits, base, now);
  let last = null; for (let i = 0; i < birds; i++) last = sendDive(game, K, hits, base, dx, dy) || last;
  return last;
}
// Movement Mastery (movement-mastery.ts, Tim 2026-12-27: "the crow, Night Hawk, passive for the Fourfold Daggers"): a dodge pop struck
// `e`: `birds` blackbirds dive on it as a cut's would, each `N.dive.share` of `base` (the weapon's normal hit), from the same bird pool
// under the same `dive.cap`. Only while Night Hawk is on. Returns the birds sent.
const POP_HIT = [null]; // one foe, reused (no allocation a pop)
export function hawkPopDive(game, e, base, birds = 1) {
  if (!game?.save || !nightHawkOn(game.save) || !hittable(e)) return 0; const K = nightHawkState(game), p = game.player; POP_HIT[0] = e; let n = 0;
  const dx = fx(e) - (p.x + .5), dy = fy(e) - (p.y + .45); for (let i = 0; i < birds; i++) if (sendDive(game, K, POP_HIT, base, dx, dy)) n++;
  POP_HIT[0] = null; return n;
}
function sendDive(game, K, hits, base, dx, dy) {
  const p = game.player, cx = p.x + .5, cy = p.y + .45, dl = Math.hypot(dx, dy) || 1, ax = (Number(dx) || 1) / dl, ay = (Number(dy) || 0) / dl;
  let live = 0; for (const b of K.birds) if (b.on && b.kind === DIVE) live++;
  let b = null;
  if (live < N.dive.cap) b = slot(K); // a free bird (a full pool: the oldest dive that has struck)
  else for (const q of K.birds) if (q.on && q.kind === DIVE && q.struck && (!b || q.seq < b.seq)) b = q; // at the cap: the oldest that has struck gives way
  if (!b) { K.stats.drops++; return null; }
  resetBird(K, b, DIVE);
  const e = diveTarget(game, hits, ax, ay); b.foe = e;
  b.tx = e ? fx(e) : cx + ax * 1.4; b.ty = e ? fy(e) : cy + ay * 1.4;
  b.x0 = cx - ax * N.dive.from + b.side * -ay * .35; b.y0 = cy - ay * N.dive.from + b.side * ax * .35; b.lift0 = N.dive.height;
  b.x = b.x0; b.y = b.y0; b.lift = b.lift0; b.dur = N.dive.time; b.power = Math.max(0, Number(base) || 0) * N.dive.share;
  const ddx = b.tx - b.x0, ddy = b.ty - b.y0, dd = Math.hypot(ddx, ddy) || 1; b.dx = ddx / dd; b.dy = ddy / dd;
  K.stats.dives++; return b;
}
function channel(game, K, hits, base, now) {
  let e = null; for (const q of hits) if (hittable(q)) { e = q; break; } if (!e) return 0;
  const C = N.shield.channel, amt = Math.min(K.shield.store * C.share, C.cap * Math.max(0, Number(base) || 0)); if (!(amt > 0)) return 0;
  K.shield.store = Math.max(0, K.shield.store - amt); K.stats.channels++; K.stats.channelled += amt; K.shield.pulse = Math.max(K.shield.pulse, .6);
  blow(game, e, amt, now, C.stun); puff(K, fx(e), fy(e), .5); return amt;
}

// ---------------------------------------------------------------- the Wind Vortex (game.ts update's damage tally)
export const storeCap = (save) => N.shield.storeCap * Math.max(1, Number(save?.maxHp) || 100);
// The frame's blows took her from `hpStart` to `hp`: the shield takes `reduction` off and stores what it prevented and
// `through` of what lands. Returns her health after it.
export function nightHawkHurt(game, hpStart, hp) {
  const K = game?.nightHawk; if (!K || !(K.shield.left > 0) || !(hp < hpStart)) return hp;
  const loss = hpStart - hp, kept = loss * N.shield.reduction, through = loss - kept, add = kept + through * N.shield.through;
  K.shield.store = Math.min(storeCap(game.save), K.shield.store + add); K.shield.pulse = 1; K.stats.absorbed += kept; K.stats.stored += add;
  return hpStart - through;
}
export const shieldLeft = (game) => Math.max(0, Number(game?.nightHawk?.shield?.left) || 0);
export const shieldStore = (game) => Math.max(0, Number(game?.nightHawk?.shield?.store) || 0);

// ---------------------------------------------------------------- the ladder (weapon-arts.ts hands the charge here)
export function nightHawkHoldTick(game, dt, now, heldFor) { nightHawkState(game); void dt; void now; return (Number(heldFor) || 0) >= hawkBands(breathK(game)).max; }
// The release after `heldFor` s past the grace. Every band spends the stored charge (true).
export function nightHawkRelease(game, now, heldFor) {
  const K = nightHawkState(game), k = breathK(game), band = hawkBand(heldFor, k), d = game.artAim?.(null) || game.player.lastMoveVector || { x: 1, y: 0 };
  K.band = ""; const dx = Number(d.x) || 0, dy = Number(d.y) || 0, dl = Math.hypot(dx, dy) || 1, ax = dl > 1e-6 && (dx || dy) ? dx / dl : 1, ay = dl > 1e-6 && (dx || dy) ? dy / dl : 0;
  if (band === "small") {
    K.shield.left = N.shield.seconds; K.shield.pulse = 1; K.stats.shields++; game.message = N.messages.shield;
    game.artVisual?.(now, d, N.stream, STREAM.poseMs); return true;
  }
  if (band === "medium") { volley(game, K, now, ax, ay, power(game, now) * volleyShare(heldFor, k)); game.message = N.messages.volley; game.artVisual?.(now, d, N.stream, STREAM.poseMs); return true; }
  const b = hawkBands(k), perfect = ladderPerfect(heldFor, b.full, b.max, k, windowOf(game)); // a perfect release (charge-ring.ts): the storm and its Blade Stream strike harder
  tornado(game, K, now, perfectMul(perfect)); if (perfect) { K.stats.perfects++; game.message = perfectMessage(N.name); } return true;
}
function volley(game, K, now, ax, ay, pw) {
  const V = N.volley, p = game.player, cx = p.x + .5, cy = p.y + .45, ox = -ay, oy = ax, span = Math.max(0, V.width - 2 * V.radius);
  for (let i = 0; i < V.count; i++) {
    const b = slot(K, true); if (!b) { K.stats.drops++; continue; }
    resetBird(K, b, VOLLEY); const off = V.count > 1 ? (i / (V.count - 1) - .5) * span : 0, back = (i % 2) * V.stagger;
    let x = cx + ox * off - ax * back, y = cy + oy * off - ay * back; if (!open(game, x, y)) { x = cx - ax * back; y = cy - ay * back; if (!open(game, x, y)) { x = cx; y = cy; } }
    b.x = b.x0 = x; b.y = b.y0 = y; b.dx = ax; b.dy = ay; b.lift = b.lift0 = V.lift; b.left = V.range; b.speed = V.speed; b.power = pw; b.side = i - (V.count - 1) / 2;
  }
  K.stats.volleys++;
}
function tornado(game, K, now, mul = 1) {
  const T = N.tornado, S = K.storm, p = game.player, withStream = artFor(game.save) === N.stream, shielded = K.shield.left > 0;
  const pw = power(game, now) * mul;
  if (withStream) startBladeStream(game, now, pw * N.full.share * (STREAM.share ?? 1), T.grow);
  else game.artVisual?.(now, game.artAim?.(null) || { x: 1, y: 0 }, N.stream, STREAM.poseMs);
  S.on = true; S.age = 0; S.x = p.x + .5; S.y = p.y + .45; S.stream = withStream; S.follow = withStream || shielded; S.linger = shielded ? T.shielded.linger : T.linger;
  S.mul = shielded ? T.shielded.damage : 1; S.power = pw; S.tick = 0; S.scattered = false; K.stats.storms++;
  for (let i = 0; i < T.birds; i++) { // three a quarter, from the four directions, each a little apart
    const b = slot(K, true); if (!b) { K.stats.drops++; continue; }
    resetBird(K, b, FLOCK); const q = i % 4, j = Math.floor(i / 4), per = Math.ceil(T.birds / 4);
    b.ang = q * Math.PI / 2 + (j - (per - 1) / 2) * .32; b.rk = .62 + .38 * ((i * 7) % 10) / 9; b.hk = ((i * 5) % 12) / 11; b.rad = T.from + j * .4;
    b.x = S.x + Math.cos(b.ang) * b.rad; b.y = S.y + Math.sin(b.ang) * b.rad; b.lift = .4 + .8 * b.hk; b.dx = -Math.sin(b.ang); b.dy = Math.cos(b.ang); b.power = 0;
  }
  game.message = shielded ? N.messages.tornadoShield : N.messages.tornado;
}
export const stormRadius = () => N.tornado.radius + N.tornado.grow;

// ---------------------------------------------------------------- the frame
function strikeAlong(game, K, b, R, share, stun, now, stat) {
  for (const e of game.enemies || []) {
    if (b.n >= b.hit.length) return; if (!hittable(e) || struckBy(b, e) || Math.hypot(fx(e) - b.x, fy(e) - b.y) >= R + enemyBodyRadius(e)) continue;
    b.hit[b.n++] = e; blow(game, e, share, now, stun); K.stats[stat]++; puff(K, fx(e), fy(e), b.lift);
  }
}
function tickDive(game, K, b, dt, now) {
  const D = N.dive; b.t += dt;
  if (b.phase === 0) {
    if (b.foe && hittable(b.foe)) { b.tx = fx(b.foe); b.ty = fy(b.foe); } // it tracks its foe on the way down
    const k = Math.min(1, b.t / b.dur), e = k * k * (3 - 2 * k), px = b.x, py = b.y;
    b.x = b.x0 + (b.tx - b.x0) * e; b.y = b.y0 + (b.ty - b.y0) * e; b.lift = b.lift0 * (1 - k) * (1 - k) + .38 * k;
    const mx = b.x - px, my = b.y - py, md = Math.hypot(mx, my); if (md > 1e-4) { b.dx = mx / md; b.dy = my / md; }
    if (k < 1) return;
    b.struck = true; b.phase = 1; b.t = 0; b.dur = D.away;
    const e1 = b.foe; if (e1 && hittable(e1) && Math.hypot(fx(e1) - b.x, fy(e1) - b.y) <= D.reach + extra(e1)) { blow(game, e1, b.power, now, D.stun); K.stats.diveHits++; }
    puff(K, b.x, b.y, b.lift); b.foe = null; return;
  }
  // wheeling away: on along its line, turning to its side and climbing, fading out
  const a = Math.atan2(b.dy, b.dx) + b.side * D.turn * dt; b.dx = Math.cos(a); b.dy = Math.sin(a);
  b.x += b.dx * D.awaySpeed * dt; b.y += b.dy * D.awaySpeed * dt; b.lift = Math.min(D.height, b.lift + D.height * 2 * dt);
  if (b.t >= b.dur) b.on = false;
}
function tickVolley(game, K, b, dt, now) {
  const V = N.volley, dist = Math.min(b.left, V.speed * dt), n = Math.max(1, Math.ceil(dist / .2)), step = dist / n; b.t += dt;
  for (let i = 0; i < n; i++) {
    const nx = b.x + b.dx * step, ny = b.y + b.dy * step; if (!open(game, nx, ny)) { b.on = false; puff(K, b.x, b.y, b.lift); return; }
    b.x = nx; b.y = ny; b.left -= step; strikeAlong(game, K, b, V.radius, b.power, V.stun, now, "volleyHits");
  }
  if (b.left <= 1e-6) b.on = false;
}
function tickFlockBird(game, K, b, dt, now) {
  const T = N.tornado, S = K.storm; b.t += dt;
  if (b.phase === 0) { // circling the storm: sweeping in to its ring, then round and round
    const R = stormRadius() * b.rk, k = Math.min(1, S.age / T.enter), e = 1 - (1 - k) * (1 - k), r = (b.rad + (R - b.rad) * e) * (k < 1 ? 1 : 1 + .06 * Math.sin(S.age * 6 + b.i));
    b.ang += T.spin * (.85 + .3 * b.hk) * dt * (k < 1 ? .6 + .4 * k : 1);
    const nx = S.x + Math.cos(b.ang) * r, ny = S.y + Math.sin(b.ang) * r, mx = nx - b.x, my = ny - b.y, md = Math.hypot(mx, my);
    if (md > 1e-4) { b.dx = mx / md; b.dy = my / md; } b.x = nx; b.y = ny; b.lift = .4 + .8 * b.hk + .12 * Math.sin(S.age * 5 + b.i * 1.7);
    return;
  }
  const C = T.scatter, dist = Math.min(b.left, C.speed * dt), n = Math.max(1, Math.ceil(dist / .2)), step = dist / n;
  for (let i = 0; i < n; i++) {
    const nx = b.x + b.dx * step, ny = b.y + b.dy * step; if (!open(game, nx, ny)) { b.on = false; puff(K, b.x, b.y, b.lift); return; }
    b.x = nx; b.y = ny; b.left -= step; strikeAlong(game, K, b, C.radius, b.power, C.stun, now, "scatterHits");
  }
  b.lift = Math.min(1.5, b.lift + dt * .6); if (b.left <= 1e-6) b.on = false;
}
function scatter(K) {
  const S = K.storm, C = N.tornado.scatter; S.scattered = true;
  for (const b of K.birds) { if (!b.on || b.kind !== FLOCK || b.phase !== 0) continue;
    const a = Math.atan2(b.y - S.y, b.x - S.x) + .35 * Math.sin(b.i * 2.39); // outward, each its own way
    b.phase = 1; b.t = 0; b.dx = Math.cos(a); b.dy = Math.sin(a); b.left = C.range; b.speed = C.speed; b.power = S.power * C.share * S.mul; b.n = 0; for (let i = 0; i < b.hit.length; i++) b.hit[i] = null; }
}
function tickStorm(game, K, dt, now) {
  const S = K.storm, T = N.tornado, p = game.player; S.age += dt;
  if (S.follow) { S.x = p.x + .5; S.y = p.y + .45; }
  if (!S.scattered) {
    if (S.age >= T.enter) { S.tick -= dt; let n = 0; const R = stormRadius(), amt = S.power * T.share * S.mul;
      while (S.tick <= 0 && n < T.maxTicks) { S.tick += T.tick; n++;
        for (const e of game.enemies || []) if (hittable(e) && Math.hypot(fx(e) - S.x, fy(e) - S.y) - extra(e) <= R) { blow(game, e, amt, now, T.stun); K.stats.stormTicks++; } }
      if (S.tick <= 0) S.tick = T.tick; } // a long frame: the rest are dropped, never banked
    if (S.age >= T.enter + S.linger) scatter(K);
  }
  if (S.scattered) { let any = false; for (const b of K.birds) if (b.on && b.kind === FLOCK) { any = true; break; } if (!any) S.on = false; }
}
export function tickNightHawk(game, dt, now) {
  const K = game.nightHawk; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  const where = typeof game.orreryWhere === "function" ? game.orreryWhere() : ""; if (K.where !== where) { clearNightHawkBirds(game); K.where = where; }
  const save = game.save, on = nightHawkOn(save), p = game.player, H = game.weaponArts?.hold;
  for (const q of K.puffs) if (q.life > 0) q.life = Math.max(0, q.life - dt);
  if (K.bandFlash > 0) K.bandFlash = Math.max(0, K.bandFlash - dt / N.view.bandFlash);
  const sh = K.shield; if (sh.pulse > 0) sh.pulse = Math.max(0, sh.pulse - dt * 2.5); sh.spin += dt;
  if (sh.left > 0) { sh.left = Math.max(0, sh.left - dt); if (!on || !(p.hp > 0)) sh.left = 0; } // set aside, another weapon, or death: it ends
  if (!(sh.left > 0)) { sh.left = 0; sh.store = 0; }
  const band = on && H?.on ? hawkBand(H.held, breathK(game)) : ""; if (band && K.band && band !== K.band) K.bandFlash = 1; K.band = band;
  if (K.storm.on) tickStorm(game, K, dt, now);
  for (const b of K.birds) { if (!b.on) continue; if (b.kind === DIVE) tickDive(game, K, b, dt, now); else if (b.kind === VOLLEY) tickVolley(game, K, b, dt, now); else if (K.storm.on || b.phase === 1) tickFlockBird(game, K, b, dt, now); else b.on = false; }
}

// ---------------------------------------------------------------- save (exact resume): the shield's time and store
export const HAWK_RECORD = 1;
const r3 = (v) => Math.round(Number(v) * 1000) / 1000;
export function savedNightHawk(game) {
  const K = game?.nightHawk; if (!K || !(K.shield.left > 0)) return null;
  return { v: HAWK_RECORD, left: r3(K.shield.left), store: r3(K.shield.store) };
}
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
export function restoreNightHawk(game, rec) {
  if (!rec || typeof rec !== "object" || rec.v !== HAWK_RECORD) return false;
  const K = nightHawkState(game); clearNightHawkBirds(game);
  K.shield.left = num(rec.left, 0, N.shield.seconds); K.shield.store = K.shield.left > 0 ? num(rec.store, 0, storeCap(game.save)) : 0;
  return true;
}

// ---------------------------------------------------------------- presentation (both views)
// A blackbird at (x, y) pixels (its body's centre), heading `a` (screen radians), `u` a tile in pixels, `sc` its size. A sleek
// black silhouette: a tapered body, a pointed head and beak, a wedge tail, two swept wings whose beat `flap` (radians) lifts
// and folds; a violet-blue sheen along the wing tops and a pale glint of eye. A dark outline keeps it readable on any floor.
// No allocation (save/restore and transforms only); `low` drops the sheen and the outline.
export function drawBird(ctx, x, y, u, a, flap, alpha, sc = 1, low = false, eyeOn = true) {
  const V = N.view, L = u * .34 * sc, w = Math.sin(flap), span = L * (1.05 + .25 * w), fold = L * (.18 - .32 * w);
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = alpha; ctx.lineJoin = "round"; ctx.lineCap = "round";
  for (let s = -1; s <= 1; s += 2) { // the wings: from the shoulders, swept back to pointed tips, the beat lifting them
    ctx.beginPath(); ctx.moveTo(L * .2, 0); ctx.quadraticCurveTo(-L * .05, s * span * .55, -L * .55 + fold, s * span);
    ctx.quadraticCurveTo(-L * .25, s * span * .45, -L * .35, s * L * .06); ctx.closePath();
    if (!low) { ctx.strokeStyle = V.outline; ctx.lineWidth = Math.max(1, u * .03); ctx.stroke(); }
    ctx.fillStyle = V.wing; ctx.fill();
    if (!low) { ctx.globalAlpha = alpha * .75; ctx.strokeStyle = s < 0 ? V.sheen : V.sheen2; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(L * .12, s * L * .04); ctx.quadraticCurveTo(-L * .08, s * span * .5, -L * .5 + fold, s * span * .93); ctx.stroke();
      ctx.globalAlpha = alpha * .9; ctx.strokeStyle = V.accent; ctx.lineWidth = Math.max(1, u * .022); ctx.beginPath(); ctx.moveTo(-L * .12, s * span * .3); ctx.quadraticCurveTo(-L * .22, s * span * .52, -L * .4 + fold * .6, s * span * .62); ctx.stroke(); ctx.globalAlpha = alpha; } } // a red swoop on each wing
  // the feet: two red legs tucked back under the body
  ctx.strokeStyle = V.feet; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(-L * .12, -L * .06); ctx.lineTo(-L * .38, -L * .09); ctx.moveTo(-L * .12, L * .06); ctx.lineTo(-L * .38, L * .09); ctx.stroke();
  // the tail: a wedge behind
  ctx.fillStyle = V.body; ctx.beginPath(); ctx.moveTo(-L * .4, 0); ctx.lineTo(-L * .85, -L * .16); ctx.lineTo(-L * .78, 0); ctx.lineTo(-L * .85, L * .16); ctx.closePath(); ctx.fill();
  // the body and head, the beak
  ctx.beginPath(); ctx.ellipse(0, 0, L * .48, L * .14, 0, 0, 7); if (!low) { ctx.strokeStyle = V.outline; ctx.lineWidth = Math.max(1, u * .025); ctx.stroke(); } ctx.fillStyle = V.body; ctx.fill();
  ctx.beginPath(); ctx.arc(L * .44, 0, L * .12, 0, 7); ctx.fill();
  ctx.fillStyle = V.beak; ctx.beginPath(); ctx.moveTo(L * .52, -L * .05); ctx.lineTo(L * .78, 0); ctx.lineTo(L * .52, L * .05); ctx.closePath(); ctx.fill();
  if (!low) { ctx.globalAlpha = alpha * .6; ctx.strokeStyle = V.sheen; ctx.lineWidth = Math.max(1, u * .015); ctx.beginPath(); ctx.moveTo(-L * .3, -L * .1); ctx.quadraticCurveTo(L * .1, -L * .16, L * .4, -L * .1); ctx.stroke();
    ctx.globalAlpha = alpha * .85; ctx.strokeStyle = V.accent; ctx.lineWidth = Math.max(1, u * .016); ctx.beginPath(); ctx.moveTo(-L * .05, L * .02); ctx.lineTo(L * .22, -L * .05); ctx.stroke(); ctx.globalAlpha = alpha; } // a thin red slash on the flank
  if (eyeOn) { ctx.fillStyle = V.eye; ctx.beginPath(); ctx.arc(L * .48, -L * .045, Math.max(1.1, L * .045), 0, 7); ctx.fill(); if (!low) { ctx.fillStyle = V.eyeCore; ctx.beginPath(); ctx.arc(L * .49, -L * .055, Math.max(.5, L * .016), 0, 7); ctx.fill(); } }
  ctx.restore();
}
const P = { x: 0, y: 0 };
const birdAlpha = (b) => b.kind === DIVE ? (b.phase === 1 ? Math.max(0, 1 - b.t / b.dur) : Math.min(1, .35 + b.t / Math.max(.01, b.dur) * 2)) : b.kind === VOLLEY ? Math.min(1, b.left / .8 + .2, .4 + b.t * 8) : b.phase === 1 ? Math.min(1, b.left / 1.2) : 1;
const birdSize = (b) => N.view.size[b.kind === VOLLEY ? "volley" : b.kind === FLOCK ? "flock" : "dive"]; // drawn size (readable at gameplay zoom)
const LOOK = { t: 0, still: false, low: false };
const flapOf = (b, t, still) => still ? .6 : t * (b.kind === DIVE && b.phase === 0 ? 9 : 16) + b.i * 1.3;
function birdSpec(b) {
  return (b.spec ||= { source: b, x: 0, y: 0, lift: 0, height: N.view.card.height, spriteScale: N.view.card.scale, draw: (g2, unit) => drawBird(g2, b.x * unit, b.y * unit, unit, Math.atan2(b.dy, b.dx), flapOf(b, LOOK.t, LOOK.still), birdAlpha(b), birdSize(b), LOOK.low), sample: () => null });
}
// A bird drawn in the plain view: a soft shadow on the floor, a short motion trail (not on the low tier), the bird lifted.
function drawBirdFlat(ctx, b, toScreen, s, t, still, low) {
  P.x = b.x; P.y = b.y; const [x, y] = toScreen(P), al = birdAlpha(b), ly = y - b.lift * s, a = Math.atan2(b.dy, b.dx);
  if (!low) { const V = N.view, sp = b.kind === DIVE ? (b.phase === 0 ? 1 : .6) : 1; ctx.strokeStyle = V.trailCol; ctx.lineCap = "round";
    for (let i = 1; i <= V.trail; i++) { ctx.globalAlpha = al * .32 * (1 - i / (V.trail + 1)); ctx.lineWidth = Math.max(1, s * .07 * (1 - i / (V.trail + 2))); ctx.beginPath(); ctx.moveTo(x - b.dx * s * .12 * (i - 1) * sp, ly - b.dy * s * .12 * (i - 1) * sp); ctx.lineTo(x - b.dx * s * .12 * i * sp, ly - b.dy * s * .12 * i * sp + (b.kind === DIVE && b.phase === 0 ? -s * .05 * i : 0)); ctx.stroke(); } }
  drawBird(ctx, x, ly, s, a, flapOf(b, t, still), al, birdSize(b), low);
}
function drawPuff(ctx, q, toScreen, s, t, still, low) {
  const V = N.view; P.x = q.x; P.y = q.y; const [x, y0] = toScreen(P), k = q.life / N.view.puffLife, y = y0 - q.lift * s, n = low ? V.lowFeathers : V.feathers, spread = (1 - k) * s * .5;
  ctx.fillStyle = V.feather;
  for (let i = 0; i < n; i++) { const a = q.seed + i * 6.283 / n, fall = (1 - k) * (1 - k) * s * .45, rot = still ? a : a + (1 - k) * 4 * (i % 2 ? 1 : -1);
    ctx.globalAlpha = .9 * k; ctx.save(); ctx.translate(x + Math.cos(a) * spread, y + Math.sin(a) * spread * .6 + fall); ctx.rotate(rot);
    ctx.beginPath(); ctx.ellipse(0, 0, s * .075, s * .022, 0, 0, 7); ctx.fill(); if (!low) { ctx.strokeStyle = V.sheen; ctx.lineWidth = 1; ctx.globalAlpha = .5 * k; ctx.beginPath(); ctx.moveTo(-s * .07, 0); ctx.lineTo(s * .07, 0); ctx.stroke(); } ctx.restore(); }
  ctx.globalAlpha = 1;
}
// The Wind Vortex round her at (x, y) (her middle) on screen: a translucent grey-silver swirl of tilted rings and streaks
// turning round her, brighter as it absorbs (pulse) and fuller as the store grows.
function drawVortex(ctx, x, y, s, K, t, still, low, save) {
  const V = N.view, sh = K.shield, kL = Math.min(1, sh.left / .6), fill = Math.min(1, sh.store / Math.max(1, storeCap(save))), pu = sh.pulse, R = s * (.62 + .08 * pu), spin = still ? 0 : sh.spin * 3.2;
  ctx.globalAlpha = (.1 + .12 * fill + .1 * pu) * kL; ctx.fillStyle = V.wind; ctx.beginPath(); ctx.ellipse(x, y + s * .1, R, R * 1.15, 0, 0, 7); ctx.fill();
  const rings = low ? 3 : 5;
  for (let i = 0; i < rings; i++) { const h = (i / (rings - 1) - .5) * s * 1.1, rr = R * (.8 + .25 * Math.sin(i * 1.7)), a0 = spin * (1 + i * .18) + i * 1.3;
    ctx.globalAlpha = (.45 + .35 * pu) * kL; ctx.strokeStyle = i % 2 ? V.wind : V.windDeep; ctx.lineWidth = Math.max(1.2, s * (.035 + .02 * fill));
    ctx.beginPath(); ctx.ellipse(x, y + h * .7, rr, rr * .32, 0, a0, a0 + 3.6); ctx.stroke(); }
  if (!low) { ctx.strokeStyle = V.windCore; ctx.lineWidth = Math.max(1, s * .02);
    for (let i = 0; i < 7; i++) { const a = spin * 1.6 + i * .9, h = ((i * .37 + (still ? 0 : sh.spin * .6)) % 1 - .5) * s * 1.2, rr = R * (.95 + .1 * (i % 3));
      ctx.globalAlpha = .55 * kL; ctx.beginPath(); ctx.ellipse(x, y + h, rr, rr * .3, 0, a, a + .55); ctx.stroke(); } } // streaks riding the swirl
  if (pu > 0) { ctx.globalAlpha = .6 * pu * kL; ctx.strokeStyle = V.windCore; ctx.lineWidth = Math.max(1.5, s * .05 * pu); ctx.beginPath(); ctx.ellipse(x, y + s * .1, R * (1 + .25 * (1 - pu)), R * 1.15 * (1 + .25 * (1 - pu)), 0, 0, 7); ctx.stroke(); } // the pulse as it absorbs
  ctx.globalAlpha = .85 * kL; ctx.strokeStyle = V.sheen2; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.arc(x, y + s * .62, s * .22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill); ctx.stroke(); // the store, a small arc at her feet
  ctx.globalAlpha = 1;
}
function vortexSpec(K, game) {
  return (K.shield.spec ||= { source: K.shield, x: 0, y: 0, lift: 0, height: 1.8, draw: (g2, unit) => { const p = game.player; drawVortex(g2, (p.x + .5) * unit, (p.y + .45) * unit - unit * .45, unit, K, LOOK.t, LOOK.still, LOOK.low, game.save); }, sample: () => null });
}
// The ladder's ring: the shared ring (charge-ring.ts) in three bands (silver small, indigo medium, violet full), a tick at each
// threshold and the gold perfect window at the full band's start.
const RING = chargeRingSpec({ small: N.view.small, medium: N.view.medium, full: N.view.full, track: N.view.track });
function ladderRing(ctx, x, y, R, heldFor, k, still, t, flashK, widen = 1) {
  ringFromBands(RING, hawkBands(k), heldFor, k, widen); RING.flash = flashK; drawChargeRing(ctx, x, y, R, RING, still, t);
}
// The ring alone, at her feet (combat-visuals.ts draws it last, over every effect).
export function drawHawkRing(ctx, game, toScreen, s, t) {
  const p = game?.player, H = game?.weaponArts?.hold; if (!p || !(p.hp > 0) || !H?.on || !nightHawkOn(game.save)) return;
  P.x = p.x + .5; P.y = p.y + .45; const [px, py] = toScreen(P), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.save(); try { ladderRing(ctx, px, py, s * WEAPON_ARTS.view.ring, H.held, breathK(game), still, t, game.nightHawk?.bandFlash || 0, windowOf(game)); } finally { ctx.restore(); }
}
// The tornado's floor: its reach ring, wind arcs turning inside it; and (not on the low tier) decorative birds deeper in the swirl.
function drawStormFloor(ctx, K, toScreen, s, t, still, low) {
  const S = K.storm, V = N.view, T = N.tornado; P.x = S.x; P.y = S.y; const [x, y] = toScreen(P), R = stormRadius() * s;
  const fade = S.scattered ? .35 : Math.min(1, S.age / T.enter), spin = still ? 0 : S.age * T.spin;
  ctx.globalAlpha = .1 * fade * (S.mul > 1 ? 1.5 : 1); ctx.fillStyle = V.storm; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
  ctx.globalAlpha = .45 * fade; ctx.strokeStyle = S.mul > 1 ? V.wind : V.storm; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  const arcs = low ? 3 : 6; ctx.strokeStyle = V.windDeep;
  for (let i = 0; i < arcs; i++) { const r = R * (.35 + .6 * i / arcs), a0 = spin * (1.2 - i * .08) + i * 1.1; ctx.globalAlpha = .4 * fade; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.arc(x, y, r, a0, a0 + 1.6); ctx.stroke(); }
}
function drawGhosts(ctx, K, toScreen, s, t, still) {
  const S = K.storm, V = N.view, T = N.tornado; if (S.scattered) return; P.x = S.x; P.y = S.y; const [x, y] = toScreen(P), fade = Math.min(1, S.age / T.enter);
  for (let i = 0; i < V.ghosts; i++) { const a = (still ? 0 : S.age * T.spin * 1.15) + i * 6.283 / V.ghosts, r = stormRadius() * s * (.35 + .15 * (i % 3)), h = s * (.5 + .5 * ((i * 3) % 5) / 4);
    drawBird(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * .9 - h, s, a + Math.PI / 2, still ? .6 : t * 15 + i, .45 * fade, .65, true, false); }
}
export function drawNightHawk(ctx, game, toScreen, s, t, capture = null) {
  const K = game.nightHawk, on = nightHawkOn(game.save); if (!K && !on) return;
  const V = N.view, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low", p = game.player;
  LOOK.t = t; LOOK.still = still; LOOK.low = low;
  ctx.save(); try {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (K) {
      if (K.storm.on) drawStormFloor(ctx, K, toScreen, s, t, still, low);
      for (const b of K.birds) { if (!b.on) continue; P.x = b.x; P.y = b.y; const [x, y] = toScreen(P), lk = Math.max(.35, 1 - b.lift * .25); // shadows on the floor
        ctx.globalAlpha = .3 * birdAlpha(b) * lk; ctx.fillStyle = V.shadow; ctx.beginPath(); ctx.ellipse(x, y + s * .3, s * .16 * lk, s * .06 * lk, 0, 0, 7); ctx.fill(); }
      if (K.shield.left > 0 && p.hp > 0) { P.x = p.x + .5; P.y = p.y + .45; const [x, y] = toScreen(P), spec = vortexSpec(K, game); spec.x = p.x + .5; spec.y = p.y + .82;
        if (!capture?.captureActor?.(spec)) drawVortex(ctx, x, y - s * .45, s, K, t, still, low, game.save); }
      if (K.storm.on && !low) { if (capture) { /* Close View: the flock's own birds carry it */ } else drawGhosts(ctx, K, toScreen, s, t, still); }
      for (const b of K.birds) { if (!b.on) continue; const spec = birdSpec(b); spec.x = b.x; spec.y = b.y + N.view.card.foot; spec.lift = Math.min(N.view.card.lift, b.lift);
        if (capture?.captureActor?.(spec)) continue; drawBirdFlat(ctx, b, toScreen, s, t, still, low); }
      for (const q of K.puffs) if (q.life > 0) drawPuff(ctx, q, toScreen, s, t, still, low);
      ctx.globalAlpha = 1;
    }
    const H = game.weaponArts?.hold;
    if (on && p.hp > 0 && H?.on && !CHARGE_RING_PASS.deferred) { P.x = p.x + .5; P.y = p.y + .45; const [px, py] = toScreen(P); ladderRing(ctx, px, py, s * WEAPON_ARTS.view.ring, H.held, breathK(game), still, t, K?.bandFlash || 0, windowOf(game)); }
  } finally { ctx.restore(); }
}
