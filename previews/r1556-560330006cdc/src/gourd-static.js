// Static Tide (Tim, 2026-12-29): Movement Mastery's affinity for the Bender's Gourd (movement-mastery.ts `static`), and Conduit,
// the gourd's second Lattice passive. Tim: "if you have movement mastery... it'll add soaked to all your enemies... and build a
// charge... whenever an enemy built enough charge, it will do like an electrical pulse... that goes through all the enemies [that
// are soaked]"; and "a second passive... called conduit... lingering... the more targets you have, the less it lingers".
//
// SOAK. With the gourd in hand and Movement Mastery held, every dodge pop that strikes a foe Soaks it (GOURD_STATIC.soak s; the
// Cloudfront's own Soaked, cloudfront.ts soakFoe, so a worn Cloudfront's bolts take it exactly as they take their rain's). With the
// Cloudfront worn too, the dodge also leaves Storm's puddle (movement-mastery.ts), so nothing of Storm is lost.
// CHARGE (GOURD_STATIC.charge). A Soaked foe builds static charge: `pop` from each pop that strikes it (the pop's per-foe gap,
// MOVEMENT_MASTERY.perFoeGapMs), `hit` from each landed water blow of hers (a fist, the Tide Fist, the clap, Tide Crash), `tick`
// from a vortex tick. Echo copies and the Shadow Clone's fist add none (as Slipstream and Storm Hands). A foe that is not Soaked
// builds none. Unfed for `keep` s, a foe's charge drains away at `drain` a second.
// DISCHARGE (GOURD_STATIC.discharge). A Soaked foe whose charge reaches `max` discharges on the next frame (at most once every
// `gapMs` per foe): a static pulse strikes it for `share` of the gourd's power and arcs outward, conduit to conduit: each step
// reaches every Soaked foe within `range` tiles of a foe already struck and within `reach` of the first, `arcs` arcs at most (so
// `arcs` + 1 foes); each it reaches takes `arcShare`. Never moved (bosses and world beasts included): no pull, no knock, only
// `stun`. The discharge CONSUMES THE SOAK of every foe it strikes (Tim's lean; see below) and its own foe's charge; the conduits
// keep what they built. Damage is magic, the gourd's (game.ts gourdStaticBlow: the foe's damage-taken multiples), and it is no
// hit: no glyphs, no on-hit rules, no Echo, no charge, no Storm Hands, no Slipstream.
// Why consume the Soak: it makes the loop Tim described (Soak with pops and the vortex, build, discharge, Soak again), and it ends
// a cascade by itself: a struck conduit is dry, so it builds nothing and cannot discharge until something Soaks it again.
// Consuming only the charge would let a pack chain discharges frame after frame off one Soak.
// CONDUIT (GOURD_STATIC.conduit; lattice-fields.ts TOOL_FORMS.conduit, `field:conduit`; the gourd in hand). Each discharge leaves a
// lingering static field on every foe it struck: `share` of the discharge's power every `tick` s for `life[n]` s, where n is the
// number of foes the discharge reached (1: 3 s on a lone boss, down to .75 s at six or more), and (`thin`) weaker by the same ratio:
// strong on a lone boss, modest in a pack. A new discharge on a foe refreshes its field (never stacked). The field is no hit either.
//
// Bounds: one record a Game (game.gourdStatic), fixed pools made once: `pools.marks` charge marks (the least charged replaced
// when full), `pools.fields`, the arcs' drawing records (`pools.arcs`), the chain's pick list (`discharge.arcs` + 1). Nothing is
// allocated a frame; every timer runs on the update's dt (a pause stops them). Runtime only, never saved: a reload starts every
// foe's charge, field and arc afresh (as the gourd's live water is dropped). The drawing is gourd-static-view.ts.
import { soaked, soakFoe, drySoak } from "./cloudfront.js?v=r1556-560330006cdc";
import { relicStatusDuration } from "./relic-armor.js?v=r1556-560330006cdc";
import { unharmablePerson } from "./townsfolk.js?v=r1556-560330006cdc";
import { hypot2 } from "./close-view-mesh.js?v=r1556-560330006cdc"; // Math.hypot without its argument array (bit for bit)
import { liftedRecord } from "./sky-hammer.js?v=r1556-560330006cdc"; // the arcs' Close View records (lifted as the Cloudfront's chain arcs)

export const GOURD_STATIC = Object.freeze({
  id: "static", name: "Static Tide", conduitKey: "field:conduit", conduitId: "conduit",
  soak: 2.5, // s of Soaked a pop lays (as Storm's)
  charge: Object.freeze({ max: 100, pop: 34, hit: 10, tick: 3, keep: 4, drain: 50 }),
  // `gapMs` per foe; `everyMs` between any two discharges; `conduitKeep`: the share of their charge the struck conduits keep.
  discharge: Object.freeze({ share: 2, arcShare: .9, range: 2.8, reach: 6, arcs: 6, gapMs: 1200, everyMs: 500, stun: .1, conduitKeep: .4 }),
  // Conduit: the field's life by the number of foes the discharge reached (index n - 1; the last for more), its tick and share.
  // `thin`: the field is also weaker by the same ratio (life[n - 1] / life[0]): its charge is spread over more foes. Without it the
  // packs kept every field up anyway (a discharge every ~.5 s refreshes them all), so the shorter life alone never told.
  conduit: Object.freeze({ life: Object.freeze([3, 2.4, 1.8, 1.35, 1, .75]), tick: .5, share: .6, thin: true }),
  pools: Object.freeze({ marks: 12, fields: 7, arcs: 8 }),
  // The drawing records' lives (s): an arc, the burst on the first foe. The rest of the look is gourd-static-view.ts GOURD_STATIC_VIEW.
  look: Object.freeze({ arcLife: .3, burstLife: .3 }),
});
const S = GOURD_STATIC;

// ---------------------------------------------------------------- pure rules
// Conduit's field life (s) for a discharge that reached `n` foes.
export function conduitLife(n) { const L = S.conduit.life, k = Math.max(1, Math.floor(Number(n) || 1)); return L[Math.min(L.length, k) - 1]; }
// Its strength (a multiple of `share`) for `n` foes: 1 on a lone foe, life[n - 1] / life[0] with `thin`.
export const conduitStrength = (n) => (S.conduit.thin ? conduitLife(n) / S.conduit.life[0] : 1);
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !e.friendly && !unharmablePerson(e) && Number(e.hp) > 0;
const cx = (e) => e.x + .5, cy = (e) => e.y + .45;
const bodySlack = (e) => Math.max(0, Math.max(.28, Number(e?.bodyRadius) || .38) - .38);

// ---------------------------------------------------------------- runtime state (game.gourdStatic; never saved)
const newMark = () => ({ foe: null, charge: 0, idle: 0, gap: 0, pending: false });
const newField = () => ({ foe: null, left: 0, max: 0, tick: 0, power: 0 });
const newArc = () => { const a = liftedRecord({ life: 0, max: 1, x0: 0, y0: 0, x1: 0, y1: 0, seed: 0, first: false }); a.view.solid = true; return a; }; // its Close View capture (the Cloudfront's chain arc model)
export function staticState(game) {
  return (game.gourdStatic ||= {
    seq: 0, discharges: 0, wait: 0, burst: { life: 0, x: 0, y: 0 },
    marks: Array.from({ length: S.pools.marks }, newMark), fields: Array.from({ length: S.pools.fields }, newField), arcs: Array.from({ length: S.pools.arcs }, newArc),
    picks: new Array(S.discharge.arcs + 1).fill(null), from: new Int8Array(S.discharge.arcs + 1),
  });
}
export function clearStatic(game) {
  const K = game?.gourdStatic; if (!K) return;
  K.wait = 0; for (const m of K.marks) { m.foe = null; m.charge = 0; m.pending = false; m.gap = 0; m.idle = 0; } for (const f of K.fields) { f.foe = null; f.left = 0; } for (const a of K.arcs) a.life = 0; K.burst.life = 0;
  for (let i = 0; i < K.picks.length; i++) K.picks[i] = null;
}
function markOf(K, e, make) {
  let free = null, low = null;
  for (const m of K.marks) { if (m.foe === e) return m; if (!m.foe) { if (!free) free = m; } else if (!low || m.charge < low.charge) low = m; }
  if (!make) return null;
  const m = free || low; m.foe = e; m.charge = 0; m.idle = 0; m.gap = 0; m.pending = false; return m;
}
// The charge on foe `e` now (0..max), and Conduit's field left on it (s).
export const staticCharge = (game, e) => { const K = game?.gourdStatic; if (!K || !e) return 0; for (const m of K.marks) if (m.foe === e) return m.charge; return 0; };
export const staticField = (game, e) => { const K = game?.gourdStatic; if (!K || !e) return 0; for (const f of K.fields) if (f.foe === e && f.left > 0) return f.left; return 0; };
export const liveMarks = (game) => { let n = 0; for (const m of game?.gourdStatic?.marks || []) if (m.foe) n++; return n; };
export const liveFields = (game) => { let n = 0; for (const f of game?.gourdStatic?.fields || []) if (f.foe && f.left > 0) n++; return n; };
export const liveArcs = (game) => { let n = 0; for (const a of game?.gourdStatic?.arcs || []) if (a.life > 0) n++; return n; };

// Adds `amount` charge to Soaked foe `e` (none to a foe that is not Soaked). Returns its charge.
function build(game, e, amount, now) {
  if (!hittable(e) || !soaked(e, now) || !(amount > 0)) return 0;
  const K = staticState(game), m = markOf(K, e, true), C = S.charge;
  m.charge = Math.min(C.max, m.charge + amount); m.idle = 0;
  if (m.charge >= C.max) m.pending = true; // discharges on the next tick (never inside the blow that filled it)
  return m.charge;
}
// A Static Tide pop struck foe `e` (movement-mastery.ts masteryPopHit, after its per-foe gap): Soaked, then charged.
export function staticPop(game, e, now) {
  if (!game || !hittable(e) || !Number.isFinite(now)) return 0;
  soakFoe(e, now, S.soak, relicStatusDuration(game.save));
  return build(game, e, S.charge.pop, now);
}
// A gourd blow of hers landed on `e` (game.ts gourdBlow, with the affinity in force; `o` its flags). Echo copies and the clone add none.
export function staticHit(game, e, now, o = null) {
  if (!game || o?.echo || o?.clone) return 0;
  return build(game, e, o?.tick ? S.charge.tick : S.charge.hit, now);
}
// The discharge's power: the gourd's (game.gourdPower) x the shared dodge-pop bonus (game.dodgePopScale: the pops' own growth), as
// the Herald's pop-fed pulses: it is pop-driven damage.
const power = (game, now) => { const g = Number(typeof game.gourdPower === "function" ? game.gourdPower(now) : 0) || 0, pop = Math.max(1, Number(game.dodgePopScale?.(now)?.damage) || 1); return Math.max(0, g * pop); };
const strike = (game, e, amount, now, stun) => (typeof game.gourdStaticBlow === "function" ? Number(game.gourdStaticBlow(e, amount, now, stun)) || 0 : 0);
const conduitOn = (game) => (typeof game.gourdConduit === "function" ? !!game.gourdConduit() : false);
const inPicks = (K, n, e) => { for (let i = 0; i < n; i++) if (K.picks[i] === e) return true; return false; };
function arcFx(K, x0, y0, x1, y1, first) {
  let a = K.arcs[0]; for (const q of K.arcs) { if (!(q.life > 0)) { a = q; break; } if (q.life < a.life) a = q; }
  K.seq = (K.seq + 1) % 1e9; a.life = S.look.arcLife; a.max = a.life; a.x0 = x0; a.y0 = y0; a.x1 = x1; a.y1 = y1; a.seed = K.seq; a.first = first;
}
function fieldOn(K, e, life, pw) {
  let f = null; for (const q of K.fields) if (q.foe === e) { f = q; break; }
  if (!f) { f = K.fields[0]; for (const q of K.fields) { if (!q.foe || !(q.left > 0)) { f = q; break; } if (q.left < f.left) f = q; } f.tick = 0; }
  f.foe = e; f.left = life; f.max = life; f.power = pw;
}
// The discharge from mark `m` (its foe Soaked and full). Returns the foes struck.
function discharge(game, K, m, now) {
  const D = S.discharge, src = m.foe, pw = power(game, now), enemies = game.enemies || [];
  K.picks[0] = src; K.from[0] = -1; let n = 1;
  for (let i = 0; i < n && n <= D.arcs; i++) { const a = K.picks[i], ax = cx(a), ay = cy(a);
    for (const e of enemies) { if (n > D.arcs) break; if (e === a || !hittable(e) || !soaked(e, now) || inPicks(K, n, e)) continue;
      const slack = bodySlack(e); if (hypot2(cx(e) - ax, cy(e) - ay) > D.range + slack || hypot2(cx(e) - cx(src), cy(e) - cy(src)) > D.reach + slack) continue;
      K.picks[n] = e; K.from[n] = i; n++; } }
  const life = conduitLife(n), thin = conduitStrength(n), field = conduitOn(game);
  for (let i = 0; i < n; i++) { const e = K.picks[i]; if (i > 0) { const a = K.picks[K.from[i]]; arcFx(K, cx(a), cy(a), cx(e), cy(e), K.from[i] === 0); }
    drySoak(e); // the Soak is spent
    const q = i ? markOf(K, e, false) : m; if (q && i > 0) { q.charge *= D.conduitKeep; q.pending = false; }
    if (pw > 0) { strike(game, e, pw * (i ? D.arcShare : D.share), now, D.stun); if (field && !e.dead) fieldOn(K, e, life, pw * thin); } }
  m.charge = 0; m.pending = false; m.gap = D.gapMs / 1000; K.wait = D.everyMs / 1000; K.discharges++;
  K.burst.life = S.look.burstLife; K.burst.x = cx(src); K.burst.y = cy(src);
  for (let i = 0; i < n; i++) K.picks[i] = null;
  return n;
}
// Every frame with the gourd in hand (benders-gourd.ts tickGourd). Discharges full marks, runs the fields, drains idle charge.
export function tickStatic(game, dt, now) {
  const K = game?.gourdStatic; if (!K || !(dt >= 0)) return;
  const on = typeof game.gourdStaticOn === "function" ? !!game.gourdStaticOn(now) : true, C = S.charge;
  for (const a of K.arcs) if (a.life > 0) a.life = Math.max(0, a.life - dt); if (K.wait > 0) K.wait = Math.max(0, K.wait - dt); if (K.burst.life > 0) K.burst.life = Math.max(0, K.burst.life - dt);
  for (const m of K.marks) { const e = m.foe; if (!e) continue;
    if (!hittable(e) || !on) { m.foe = null; m.charge = 0; m.pending = false; continue; }
    if (m.gap > 0) m.gap = Math.max(0, m.gap - dt);
    if (m.pending && m.gap <= 0 && K.wait <= 0 && soaked(e, now)) { discharge(game, K, m, now); continue; }
    m.idle += dt; if (m.idle > C.keep) { m.charge = Math.max(0, m.charge - C.drain * dt); if (m.charge <= 0) { m.foe = null; m.pending = false; } } }
  for (const f of K.fields) { if (!f.foe || !(f.left > 0)) continue; const e = f.foe;
    if (!hittable(e)) { f.foe = null; f.left = 0; continue; }
    f.left = Math.max(0, f.left - dt); f.tick += dt;
    while (f.tick >= S.conduit.tick) { f.tick -= S.conduit.tick; if (f.power > 0) strike(game, e, f.power * S.conduit.share, now, 0); }
    if (!(f.left > 0)) f.foe = null; }
}
