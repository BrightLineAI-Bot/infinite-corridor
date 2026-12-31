// The Herald (Tim, 2026-12-28): Movement Mastery's affinity for the Cinder Pike (movement-mastery.ts `herald`). With the pike in
// hand and Movement Mastery set, the Wayfarer fights as a herald of light: "you can fly over cliffs and chasms... Dodge around with
// it... it causes you to fly at your enemies... spears of light fly with you... charge it and arm more spears... like a Gatling
// gun... a fully charged attack, the spears land in the ground and do pulses... when you Dodge burst, the spears can pulse more...
// your Dodge bursts launch feathers that shoot out in different directions... larger, and they pop into smaller feathers".
// Light and feathers only: no wings and no halo on her (Tim's "heavenly" is the light).
//
// FLIGHT (HERALD.flight). Her dodge is a flying dash (heraldDash, from game.js?v=r1552-234ec715089e's accepted dodge): `reach` tiles along the dodge, or
// at a foe ahead of it (her lock, else the nearest within `seek` tiles and `arc` of the dodge's way), stopping `stop` short of it.
// The way is walked in `step` samples before she leaves (game.heraldPath): a wall, a solid prop, ground more than `rise` levels up,
// a fizzle zone (vehicle-gates.ts DRONE_FIZZLE: the Pentagon's walls, the Great Castle, a sealed tower's air) or the glider's
// forbidden Pentagon field ends it there; a gap (a chasm, the void, water, lava, ground more than `drop` levels down) is flown
// over. She lands on the last sample with footing at most `rise` up and `drop` down from where she left (game.blinkFooting; never
// a roof deck), so a dash never ends over a void: a gap too wide holds her at its edge. The flight is travelled over the dodge's own
// time (game.heraldFlight, game.ts update: the walk and the hazard check stand aside while it flies), and is saved mid-way
// (playerRuntime.heraldFlight) so a resume lands where it would have. No flight (the plain dodge) in a great building or tree, on
// sky discs, a roof, a boat, a mount, in the robot, with the drone or glider, in a jump or fall, underwater, or on the Pentagon's
// map. The dodge's guard, cost, pops and Echoes are the dodge's own (DODGE_GUARD still recharges).
//
// DASH SPEARS (HERALD.dash). Each flight raises `count` spears of light that ride at her sides for the flight, then fly at its
// foe (her lock, else the nearest within `range`), `share` of a normal hit of the pike each (game.artPower: its weapon damage,
// glyphs and attack bonuses), struck as an art blow (game.artBlow).
//
// THE VOLLEY (HERALD.volley). The pike's charge (weapon-arts.ts: three presses arm it, a hold past the grace charges the shared
// ring) arms a row of spears: `rows[window]` of them (an early let-go a few, the perfect window and an overcharge the most). Let
// go, the two rows fly as a salvo (startSalvo: spear by spear, `gatling.every` s apart, the second row `rowGap` s after the
// first; the double volley). Forestroke arms the ring full (weapon-arts.ts HERALD_FULL: `rows.primed`, planting `plant.primed`). Each spear is `share` of the
// release (artPower x the charge's share, weapon-arts.ts artShare). With her lock they all go at it; without, they spread over the
// foes within `seek` and `arc` of her aim, nearest first, round and round.
// A spear that does not plant runs on through up to `pierce` foes (each once; it stops homing after the first).
// PLANTED (HERALD.plant; Tim, 2026-12-28: "based on the amount that you charge it, you'll get more... at least two"). Every volley
// plants its first spears where they strike (heraldPlantCount): `fraction[window]` of `max`, rounded, at least `min`; a `full`
// window (perfect, overcharge) plants `max` (Tim: five, each stronger); Forestroke's full ring plants `primed`. `max` at once (the oldest
// giving way; a new spear takes a slot from one that will not plant first): each pulses every `every` s for `life` s on every
// foe within `radius`, `share` of its spear. One a new spear displaces bursts (`burst`: `share` of its spear on every foe within
// `radius`, a light burst). A carried spear flies from the formation straight at its foe.
// FED (HERALD.feed). A dodge whose pops strike (movement-mastery.ts masteryPopHit, once every `gapMs`) makes every planted spear
// within `reach` of the pop pulse again at once, harder: `share` of its spear x the shared dodge-pop bonus (game.dodgePopScale).
// FEATHERS (HERALD.feathers). The same dodge looses `count` great feathers of light from the pop, at the nearest foes, the rest
// spread round: each flies `range` tiles, strikes the first foe it meets for `share` of a normal hit x the pop bonus, and bursts
// (or bursts at its range's end) into `split` small feathers fanned `fan` rad about its way, `splitShare` each. Fewer, larger hits
// than the Headdress's Smite spikes, and they fly rather than rise. Pop-driven damage is no hit (glyphWorld.damage, never landHit).
//
// CARRIED (HERALD.carry; Tim, 2026-12-28: "you charge it and then if you dash... you have a volley of spears that fly with you",
// then "when you dash forward you do an attack, a spear attack, and it launches spears with you"). A dodge that becomes a flight
// while the volley is armed or charging carries it: the charge is spent at the window it has now (weapon-arts.ts heraldCharge:
// armed but not yet held is the early window) and its two rows ride with her in formation, the first `ahead` tiles before her and
// the second about her, `spread` tiles apart across her way, pointing the way she flies. As she lands the pike thrusts once at the
// flight's foe (game.heraldThrust: one normal swing, its own damage, reach, on-hit effects and cooldown; only if the attack is
// ready and the foe within the pike's reach; a flight that carries nothing never thrusts) and the salvo begins with it, spear by
// spear out of the formation: the counts, planting and power of a release in that window. A dodge that cannot fly keeps the charge as it was. The carry is saved with the
// flight (playerRuntime.heraldFlight.carry, additive) and its spears raised again on a resume. The dash's own spears come too.
//
// THE SPEAR THROW (HERALD.javelin). With Cinder Javelin (`field:cinder-javelin`) set too, the dash raises `dashExtra` more spears
// that go at other foes (spreading the dash's spears about), every dash spear strikes `dashDamage` times as hard, and each row of the
// volley has `rowExtra` more spears (a carried volley too). The javelin's own release is unchanged; the volley flies with it. A
// carried volley throws no javelin: the charge rides with the flight instead.
//
// Bounds: spears, planted spears and feathers are fixed pools made once (game.herald, HERALD.pools), reused (the oldest gives way),
// never grown; no per-frame allocation. Runtime only: a reload, a new area or a death clears them (only the flight in progress is
// saved). Everything runs on frame time, so a pause holds them still.
import { unharmablePerson } from "./townsfolk.js?v=r1552-234ec715089e";
import { liftedRecord, liftedView } from "./sky-hammer.js?v=r1552-234ec715089e"; // Close View: lifted effects (close-view-companion-models.ts HERALD_MODELS)

export const HERALD = Object.freeze({
  id: "herald", name: "Herald",
  flight: Object.freeze({ reach: 3, step: .25, seek: 6, arc: .87 /* rad either side of the dodge's way */, stop: .9, rise: 1, drop: 1.5, samples: 24 }),
  dash: Object.freeze({ count: 2, share: .3, side: .55, speed: 15, range: 7, turn: 10, radius: .4, stun: .05 }),
  volley: Object.freeze({ rows: Object.freeze({ early: 2, late: 3, primed: 4 /* Forestroke's full ring (weapon-arts.ts HERALD_FULL) */, perfect: 4, overcharge: 4 }), rowGap: .14 /* s between a salvo's rows */, pierce: 3 /* foes a spear that does not plant runs through (pack reach, 2026-12-28) */, gatling: Object.freeze({ every: .08 /* s between a row's spears */, flash: .12 }), share: .13, fan: .22 /* rad between spears */, speed: 16, range: 8.5, turn: 7, seek: 8, arc: 1.05, radius: .4, stun: .1 }),
  plant: Object.freeze({ full: Object.freeze(["perfect", "overcharge"]) /* plant every spear */, fraction: Object.freeze({ early: .4, late: .7 }) /* of `max` */, min: 2, primed: 2 /* Forestroke's full ring */, max: 5 /* Tim, 2026-12-28: five, each stronger */,
    burst: Object.freeze({ share: 1.2 /* of its spear (about 1.7 pulses) */, radius: 2, stun: .1 }) /* a planted spear a new one displaces bursts (Tim, 2026-12-28) */, life: 2.5, every: .5, radius: 1.6, share: .7, stun: .05 }),
  feed: Object.freeze({ reach: 5, share: 1.7 }),
  feathers: Object.freeze({ count: 3, share: .3, speed: 9, range: 4.5, radius: .5, seek: 6, split: 3, splitShare: .1, splitSpeed: 11, splitRange: 2.2, fan: .9, splitRadius: .35 }),
  // the landing thrust of a carried flight (game.heraldThrust): `damage` times that one swing (its pending blow's payload.thrust,
  // read at contact, never by an Echo copy or any other swing; `max` bounds a restored record). Tuned so charge-then-dash keeps
  // pace with charge-then-release (the swings lost in the air).
  thrust: Object.freeze({ damage: 1.6, max: 4 }),
  carry: Object.freeze({ ahead: .8, about: .15, spread: .34, bow: .12 /* tiles back per spear from the middle of a row */, v: 1 }),
  javelin: Object.freeze({ key: "field:cinder-javelin", dashExtra: 2, dashDamage: 1.4, rowExtra: 1 }),
  gapMs: 1000, // the pop feed (planted pulses and feathers) at most this often (movement-mastery.ts burst clock)
  pools: Object.freeze({ spears: 14, planted: 5 /* = plant.max */, feathers: 16, flashes: 8 }),
  look: Object.freeze({ spear: "#fff1b8", core: "#ffffff", glow: "#ffd76a", feather: "#fffbe8", quill: "#e9c25a", ring: "#ffe7a0", trail: "#fff4cf" }),
  view: Object.freeze({ spearLift: .55, plantLift: -.18, featherLift: .6, shoulders: 1.05 /* Close View: the ribbons' model lifted to her shoulders */ }),
  // Ribbons of light (Tim, 2026-12-28: "wisps of light or ribbons of light... that flare out behind you as you fly"): `count`
  // thin strips from her shoulders that stream back from the way she flies (`length` tiles, the upper pair `upper` times longer),
  // fanned `flare` rad out to each side, lifted `lift` tiles; they ease in at `rise` a second while she flies, swing round after
  // her heading at `follow` a second, and settle (shorten and fade) at `settle` a second once she lands. Not wings, no feathers.
  // Reduced motion: a still, faint flare (`stillAlpha`), no sway.
  ribbons: Object.freeze({ count: 4, length: 1.4, upper: 1.35, flare: .32, lift: .28, rise: 7, settle: 2.6, follow: 10, width: .15, alpha: .7, stillAlpha: .25, shoulder: .55, sway: .12,
    // the visual passes (2026-12-28): each ribbon drawn as `samples` points along its curve, a travelling flutter (`wave` rad a
    // tile along it, `waveHz` a second, growing toward the tip) in three layers: a wide soft glow (`glowWidth` x its width),
    // the strip and a bright core
    samples: 10, wave: 5.5, waveHz: 1.6, glowWidth: 2.6, bow: .3, frameHz: 5 /* Close View: its two flutter frames */ }),
  // the dash's streak of light (`width` tiles at her end, `sparks` motes along it) and the planted spears' rings (`every` s apart)
  streak: Object.freeze({ width: .34, sparks: 5 }), rings: Object.freeze({ every: .55, count: 2 }),
});

// ---------------------------------------------------------------- pools (game.herald, runtime only)
const H = HERALD;
const spearCard = (c, q, v, unit) => { const L = H.look, x = v.x * unit, y = (v.y - v.lift) * unit, a = v.pres.alpha; c.save(); c.lineCap = "round"; // Close View's card when no model slot is free: an upright spear of light (a glow, a thin shaft, a leaf head)
  c.globalAlpha = .35 * a; c.strokeStyle = L.glow; c.lineWidth = unit * .12; c.beginPath(); c.moveTo(x, y + unit * .3); c.lineTo(x, y - unit * .3); c.stroke();
  c.globalAlpha = a; c.strokeStyle = L.spear; c.lineWidth = unit * .035; c.beginPath(); c.moveTo(x, y + unit * .3); c.lineTo(x, y - unit * .22); c.stroke();
  c.fillStyle = L.core; c.beginPath(); c.moveTo(x, y - unit * .48); c.lineTo(x + unit * .05, y - unit * .27); c.lineTo(x, y - unit * .2); c.lineTo(x - unit * .05, y - unit * .27); c.closePath(); c.fill(); c.restore(); };
const newSpear = () => liftedRecord({ on: false, x: 0, y: 0, dx: 1, dy: 0, ride: 0, wait: 0, side: 0, foe: null, power: 0, left: 0, speed: 0, turn: 0, radius: .4, stun: 0, plant: false, age: 0, dash: false, spread: false, pierce: 1, last: null /* the foe it last ran through */, carry: 0 /* the carried row (1, 2) while it rides, else 0 */, form: 0 /* its place in the row */ }, spearCard);
const newPlanted = () => liftedRecord({ on: false, x: 0, y: 0, left: 0, tick: 0, power: 0, age: 0, pulse: 0, fed: 0 }, spearCard);
const newFeather = () => liftedRecord({ on: false, big: false, x: 0, y: 0, dx: 1, dy: 0, left: 0, speed: 0, power: 0, split: 0, age: 0, spin: 0 }, null);
const newFlash = () => ({ life: 0, max: 1, x: 0, y: 0, r: 0, kind: "" });
const solid = (rec) => { rec.view.solid = true; return rec; }; // Close View: light is never dithered by the fog or the dark (close-view.ts boardB)
export function heraldState(game) {
  const P = H.pools;
  return (game.herald ||= { where: "", spears: Array.from({ length: P.spears }, () => solid(newSpear())), planted: Array.from({ length: P.planted }, () => solid(newPlanted())),
    feathers: Array.from({ length: P.feathers }, () => solid(newFeather())), flashes: Array.from({ length: P.flashes }, newFlash),
    ribbon: solid(liftedRecord({ k: 0, hx: 1, hy: 0, age: 0 }, null)), // her ribbons of light: their flare and the heading they stream back from
    foes: Array.from({ length: 8 }, () => null), rows: { on: false, left: 0, n: 0, power: 0, plant: 0 /* the first `plant` spears of the salvo plant */, dx: 1, dy: 0, row: 1, i: 0, carried: false, foe: null, got: 0, a0: 0 }, // the salvo (startSalvo)
    thrusts: 0, shots: 0, plants: 0, bursts: 0, // counts for the tests (runtime only)
    carry: { on: false /* the carried rows ride */, n: 0, power: 0, plant: 0 /* spears it plants */ }, trail: { x: 0, y: 0, life: 0 } });
}
export function clearHerald(game) {
  const K = game?.herald; if (K) { for (const q of K.spears) { q.on = false; q.foe = null; q.last = null; q.carry = 0; } K.carry.on = false; K.rows.on = false; K.rows.carried = false; K.rows.foe = null; for (const q of K.planted) q.on = false; for (const f of K.feathers) f.on = false; for (const f of K.flashes) f.life = 0; K.rows.left = 0; K.foes.fill(null); }
  if (game) game.heraldFlight = null;
}
export const heraldSpearsLive = (game) => { let n = 0; for (const q of game?.herald?.spears || []) if (q.on) n++; return n; };
export const heraldPlantedLive = (game) => { let n = 0; for (const q of game?.herald?.planted || []) if (q.on) n++; return n; };
export const heraldFeathersLive = (game, big = null) => { let n = 0; for (const f of game?.herald?.feathers || []) if (f.on && (big == null || f.big === big)) n++; return n; };
const oldest = (pool, field = "age") => { let slot = pool[0]; for (const q of pool) { if (!q.on) return q; if (q[field] > slot[field]) slot = q; } return slot; };
function flash(K, kind, x, y, r, life = .3) { let slot = K.flashes[0]; for (const f of K.flashes) { if (f.life <= 0) { slot = f; break; } if (f.life < slot.life) slot = f; } slot.life = life; slot.max = life; slot.kind = kind; slot.x = x; slot.y = y; slot.r = r; }

// ---------------------------------------------------------------- whether it is on
// The affinity is Movement Mastery's (movement-mastery.ts masteryKind reads the save once a frame); game.heraldOn says it.
export const heraldOn = (game) => typeof game?.heraldOn === "function" && !!game.heraldOn();
// The spears a volley of `total` spears released in window `w` plants (the first of its salvo): see PLANTED above.
export function heraldPlantCount(w, total) {
  const P = H.plant, n = Math.max(0, Math.floor(Number(total) || 0)); if (!n) return 0;
  if (P.full.includes(w)) return Math.min(n, P.max); if (w === "primed") return Math.min(n, P.primed);
  return Math.min(n, P.max, Math.max(P.min, Math.round((P.fraction[w] ?? P.fraction.early) * P.max)));
}
export const javelinHeld = (save) => Array.isArray(save?.lattice?.passives) && save.lattice.passives.includes(H.javelin.key);
const foeOk = (e) => !!e && !e.dead && !(e.hp <= 0) && !e.untargetable && !e.hidden && !e.friendly && !e.farBelow && !unharmablePerson(e);
const pad = (e) => Math.max(0, (Number(e?.bodyRadius) || .38) - .38);
const cx = (e) => e.x + .5, cy = (e) => e.y + .45;
// The nearest foe to (x, y) within `range`, inside `arc` of (dx, dy) when `arc` is set, other than `not`; or null.
function nearest(game, x, y, range, dx = 0, dy = 0, arc = 0, not = null) {
  let best = null, bd = range; const ca = arc > 0 ? Math.cos(arc) : -2;
  for (const e of game.enemies || []) { if (e === not || !foeOk(e)) continue; const ex = cx(e) - x, ey = cy(e) - y, d = Math.hypot(ex, ey); if (d > bd) continue;
    if (arc > 0 && d > 1e-6 && (ex * dx + ey * dy) / d < ca) continue; bd = d; best = e; }
  return best;
}
const lockOf = (game) => { const t = typeof game.reachLock === "function" ? game.reachLock() : null; return foeOk(t) ? t : null; };

// ---------------------------------------------------------------- flight
// A dodge was accepted (game.ts): the flying dash and its spears. Returns the flight (or null: the plain dodge).
export function heraldDash(game, now, riding = false) {
  if (!heraldOn(game) || typeof game.heraldPath !== "function" || !game.heraldFlightAllowed?.(now, riding)) return null;
  const p = game.player, F = H.flight, ms = Math.max(60, (Number(p.dodgeUntil) || now) - now), x0 = p.x + .5, y0 = p.y + .45;
  let dx = Number(p.dodgeX) || 0, dy = Number(p.dodgeY) || 0; { const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m; }
  // her lock if it lies ahead of the dodge, else the nearest foe ahead
  let foe = lockOf(game); if (foe) { const ex = cx(foe) - x0, ey = cy(foe) - y0, d = Math.hypot(ex, ey); if (d > F.seek || (d > 1e-6 && (ex * dx + ey * dy) / d < Math.cos(F.arc))) foe = null; }
  foe ||= nearest(game, x0, y0, F.seek, dx, dy, F.arc);
  let len = F.reach;
  if (foe) { const ex = cx(foe) - x0, ey = cy(foe) - y0, d = Math.hypot(ex, ey); if (d > 1e-6) { dx = ex / d; dy = ey / d; } len = Math.max(0, Math.min(F.reach, d - F.stop)); }
  const end = game.heraldPath(p.x, p.y, dx, dy, len); if (!end) return null;
  const K = heraldState(game); if (!K.where) K.where = whereOf(game);
  if (K.carry.on) { looseCarry(game, K, now, null); finishSalvo(game, K); } // a carry still riding from the flight before: all of it loosed now
  game.heraldFlight = { v: 1, area: game.area, areaId: typeof game.areaId === "function" ? game.areaId() : "", fx: p.x, fy: p.y, tx: end.x, ty: end.y, ms, t: 0, foe: foe?.id ?? null, carry: null };
  p.dodgeX = dx; p.dodgeY = dy; p.lastMoveVector = { x: dx, y: dy };
  dashSpears(game, K, now, ms, foe, dx, dy);
  takeCarry(game, K, now);
  return game.heraldFlight;
}
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
const ease = (u) => 1 - (1 - u) * (1 - u); // quick away, eased onto the landing (never past 1)
// One frame of a flight (game.ts update, in place of the walk). Returns true while it flies. Landing, a carried volley is loosed
// with the pike's thrust.
export function heraldFlightStep(game, dt, now = game.lastUpdateNow || 0) {
  const q = game.heraldFlight, p = game.player; if (!q) return false;
  if (q.area !== game.area || (typeof game.areaId === "function" && q.areaId !== game.areaId()) || !(p.hp > 0)) { game.heraldFlight = null; return false; }
  q.t = Math.min(q.ms, q.t + Math.max(0, Number(dt) || 0) * 1000); const u = q.ms > 0 ? q.t / q.ms : 1, k = u >= 1 ? 1 : Math.max(0, Math.min(1, ease(u)));
  p.x = q.fx + (q.tx - q.fx) * k; p.y = q.fy + (q.ty - q.fy) * k;
  const K = game.herald; if (K) { K.trail.x = q.fx + .5; K.trail.y = q.fy + .45; K.trail.life = .35; }
  if (q.carry && K) raiseCarry(game, K, q.carry); // a resumed carry: its spears raised again
  if (u >= 1) { p.x = q.tx; p.y = q.ty; game.heraldFlight = null; if (q.carry && K?.carry.on) looseCarry(game, K, now, q); }
  return true;
}
// A saved plant count (0..2n; an early record's `true` was its first row).
const plantOf = (v, n) => v === true ? n : Math.max(0, Math.min(2 * n, Math.floor(Number(v) || 0)));
// The saved flight (playerRuntime.heraldFlight), or null; and its restore (only into the same place).
export function savedHeraldFlight(game) { const q = game?.heraldFlight; if (!q) return null; const r = (n) => Math.round(n * 1000) / 1000; const out = { v: 1, area: q.area, areaId: q.areaId, fx: r(q.fx), fy: r(q.fy), tx: r(q.tx), ty: r(q.ty), ms: r(q.ms), t: r(q.t) };
  if (q.carry) { out.carry = { n: q.carry.n, power: q.carry.power, plant: q.carry.plant }; if (q.foe != null) out.foe = String(q.foe); } // the carried volley (additive)
  return out; }
export function restoreHeraldFlight(game, r) {
  game.heraldFlight = null; if (!r || r.v !== 1 || r.area !== game.area || (typeof game.areaId === "function" && r.areaId !== game.areaId())) return false;
  const n = [r.fx, r.fy, r.tx, r.ty, r.ms, r.t].map(Number); if (!n.every(Number.isFinite) || !(n[4] > 0)) return false;
  const c = r.carry, cn = Math.floor(Number(c?.n)), cp = Number(c?.power), carry = c && cn >= 1 && cn <= H.volley.rows.perfect + H.javelin.rowExtra && Number.isFinite(cp) && cp > 0 ? { n: cn, power: cp, plant: plantOf(c.plant, cn) } : null;
  game.heraldFlight = { v: 1, area: r.area, areaId: r.areaId, fx: n[0], fy: n[1], tx: n[2], ty: n[3], ms: n[4], t: Math.max(0, Math.min(n[4], n[5])), foe: carry && r.foe != null ? String(r.foe) : null, carry };
  if (carry) { const K = heraldState(game); K.carry.on = false; } // raised on the next frame of the flight (heraldFlightStep), where she is
  return true;
}

// ---------------------------------------------------------------- spears
// A slot for a spear: a free one; else the oldest that neither rides in a carry nor will plant; else the oldest (bounded scans).
function spearSlot(K) { let slot = null; for (const q of K.spears) { if (!q.on) return q; if (!q.carry && !q.plant && (!slot || q.age > slot.age)) slot = q; } return slot || oldest(K.spears); }
function launchSpear(K, x, y, dx, dy, foe, power, spec, extra) {
  const q = spearSlot(K); q.on = true; q.x = x; q.y = y; q.dx = dx; q.dy = dy; q.foe = foe || null; q.power = power; q.left = spec.range; q.speed = spec.speed; q.turn = spec.turn; q.radius = spec.radius; q.stun = spec.stun; q.pierce = spec.pierce || 1; q.last = null;
  q.ride = extra.ride || 0; q.wait = extra.wait || 0; q.side = extra.side || 0; q.plant = !!extra.plant; q.dash = !!extra.dash; q.spread = !!extra.spread; q.carry = 0; q.form = 0; q.age = 0; return q;
}
const RIDE = { ride: 0, wait: 0, side: 0, plant: false, dash: true, spread: false };
function dashSpears(game, K, now, ms, foe, dx, dy) {
  const D = H.dash, J = H.javelin, jav = javelinHeld(game.save), p = game.player, base = Math.max(0, Number(game.artPower?.(now)) || 0) * D.share * (jav ? J.dashDamage : 1); if (!(base > 0)) return 0;
  const n = D.count + (jav ? J.dashExtra : 0), x0 = p.x + .5, y0 = p.y + .45; let made = 0;
  const main = foe || lockOf(game) || nearest(game, x0, y0, D.range);
  for (let i = 0; i < n; i++) {
    const extra = i >= D.count, to = extra ? otherFoe(game, x0, y0, D.range, main, i - D.count + 1) || main : main; // the Spear Throw's extra spears go at the next foes about her
    const side = (i % 2 ? -1 : 1) * D.side * (1 + Math.floor(i / 2) * .6), a = Math.atan2(dy, dx);
    RIDE.ride = ms / 1000; RIDE.side = side; RIDE.spread = extra && to !== main; launchSpear(K, x0 - dy * side, y0 + dx * side, Math.cos(a), Math.sin(a), to, base, D, RIDE); made++;
  }
  return made;
}
// ---------------------------------------------------------------- the carried volley (HERALD.carry)
// The stored charge rides with this flight (heraldDash): spent at its window now, its rows raised about her. Nothing without a charge.
function takeCarry(game, K, now) {
  const f = game.heraldFlight, c = typeof game.heraldCharge === "function" ? game.heraldCharge(now) : null; if (!f || !c) return false;
  const V = H.volley, n = (V.rows[c.w] || V.rows.early) + (javelinHeld(game.save) ? H.javelin.rowExtra : 0), power = Math.max(0, Number(game.artPower?.(now)) || 0) * Math.max(0, Number(c.share) || 0) * V.share;
  if (!(power > 0) || !game.heraldSpendCharge?.()) return false;
  f.carry = { n, power, plant: heraldPlantCount(c.w, n * 2) }; K.carry.on = false; raiseCarry(game, K, f.carry); return true;
}
const CARRIED = { ride: 0, wait: 0, side: 0, plant: false, dash: false, spread: false };
// Raises the carried rows into the spear pool (once a carry: K.carry.on says they are up).
function raiseCarry(game, K, c) {
  if (K.carry.on) return 0; if (!K.where) K.where = whereOf(game);
  const C = K.carry, p = game.player, x0 = p.x + .5, y0 = p.y + .45; C.on = true; C.n = c.n; C.power = c.power; C.plant = Math.max(0, Math.floor(Number(c.plant) || 0));
  for (let row = 1; row <= 2; row++) for (let i = 0; i < c.n; i++) { const q = launchSpear(K, x0, y0, K.ribbon.hx, K.ribbon.hy, null, c.power, H.volley, CARRIED); q.carry = row; q.form = i; formation(game, K, q); }
  return c.n * 2;
}
// A carried spear's place: row 1 ahead of her, row 2 about her, fanned across her way (bowed back toward the ends), pointing ahead.
function formation(game, K, q) {
  const C = H.carry, p = game.player, f = game.heraldFlight; let hx = K.ribbon.hx, hy = K.ribbon.hy;
  if (f) { const fx = f.tx - f.fx, fy = f.ty - f.fy, m = Math.hypot(fx, fy); if (m > 1e-6) { hx = fx / m; hy = fy / m; } }
  const n = Math.max(1, K.carry.n), off = q.form - (n - 1) / 2, fwd = (q.carry === 1 ? C.ahead : C.about) - Math.abs(off) * C.bow, side = off * C.spread * (q.carry === 1 ? 1 : 1.3) + (q.carry === 1 ? 0 : C.spread * .5 * (n % 2 ? 1 : 0));
  q.x = p.x + .5 + hx * fwd - hy * side; q.y = p.y + .45 + hy * fwd + hx * side; q.dx = hx; q.dy = hy;
}
// The flight `f` landed (or the carry must go now): the pike's thrust at its foe (once a flight: only from the landing), and the
// carried rows begin their salvo from her formation.
function looseCarry(game, K, now, f) {
  const C = K.carry, R = K.rows; if (!C.on || (R.on && R.carried)) return 0; const p = game.player;
  let foe = null; const id = f?.foe; if (id != null) for (const e of game.enemies || []) if (e.id === id) { foe = foeOk(e) ? e : null; break; }
  foe ||= lockOf(game) || nearest(game, p.x + .5, p.y + .45, H.volley.seek);
  let dx = K.ribbon.hx, dy = K.ribbon.hy; if (foe) { const ex = cx(foe) - p.x - .5, ey = cy(foe) - p.y - .45, m = Math.hypot(ex, ey); if (m > 1e-6) { dx = ex / m; dy = ey / m; } }
  if (f && foe && typeof game.heraldThrust === "function") K.thrusts += game.heraldThrust(now, foe) ? 1 : 0;
  return startSalvo(game, K, C.n, C.power, C.plant, dx, dy, true, foe);
}
// The k-th nearest foe other than `not` (k from 1), or null. Bounded (no allocation): a scan per rank, skipping those ranked.
const PICKED = [null, null, null, null, null, null, null, null];
const picked = (e, n) => { for (let i = 0; i < n; i++) if (PICKED[i] === e) return true; return false; };
function otherFoe(game, x, y, range, not, k) {
  let pick = null; const n = Math.min(k, PICKED.length);
  for (let r = 0; r < n; r++) { let best = null, bd = range; for (const e of game.enemies || []) { if (e === not || !foeOk(e) || picked(e, r)) continue; const d = Math.hypot(cx(e) - x, cy(e) - y); if (d > bd) continue; bd = d; best = e; } if (!best) break; PICKED[r] = pick = best; }
  PICKED.fill(null); return pick;
}
// Fills K.foes with the volley's foes: the lock alone, else up to `max` nearest within `seek` and `arc` of (dx, dy). Returns how many.
function volleyFoes(game, K, x, y, dx, dy, max) {
  K.foes.fill(null); const V = H.volley, lock = lockOf(game); if (lock) { K.foes[0] = lock; return 1; }
  const n = Math.min(max, K.foes.length); let got = 0;
  for (let r = 0; r < n; r++) { let best = null, bd = V.seek; for (const e of game.enemies || []) { if (!foeOk(e)) continue; let had = false; for (let i = 0; i < got; i++) if (K.foes[i] === e) { had = true; break; } if (had) continue; const ex = cx(e) - x, ey = cy(e) - y, d = Math.hypot(ex, ey); if (d > bd) continue; if (d > 1e-6 && (ex * dx + ey * dy) / d < Math.cos(V.arc)) continue; bd = d; best = e; } if (!best) break; K.foes[got++] = best; }
  if (!got) { const e = nearest(game, x, y, V.seek); if (e) K.foes[got++] = e; } // none ahead of the aim: the nearest foe about her
  return got;
}
// The pike's charge let go (weapon-arts.ts release, through game.heraldRelease): `w` the charge's window, `share` its share of a
// normal hit. The two rows' salvo begins; its first spear flies now. Returns the spears the salvo will fire.
export function heraldVolley(game, now, w, share) {
  if (!heraldOn(game)) return 0;
  const K = heraldState(game); if (!K.where) K.where = whereOf(game);
  const V = H.volley, n = (V.rows[w] || V.rows.early) + (javelinHeld(game.save) ? H.javelin.rowExtra : 0), power = Math.max(0, Number(game.artPower?.(now)) || 0) * Math.max(0, Number(share) || 0) * V.share; if (!(power > 0)) return 0;
  const d = typeof game.artAim === "function" ? game.artAim(null) : { x: 1, y: 0 }, m = Math.hypot(d.x, d.y) || 1;
  return startSalvo(game, K, n, power, heraldPlantCount(w, n * 2), d.x / m, d.y / m, false, null);
}
// THE SALVO (HERALD.volley.gatling; Tim, 2026-12-28: "bang bang bang bang, then 4 more after"): a volley's spears fly one after
// another, `every` s apart along each row's fan, the second row `rowGap` s after the first row's last. The schedule is one record
// (game.herald.rows); a salvo still running when another begins fires its rest at once. Its first `plant` spears plant.
function startSalvo(game, K, n, power, plant, dx, dy, carried, foe) {
  const R = K.rows; finishSalvo(game, K);
  R.on = true; R.n = n; R.power = power; R.plant = Math.max(0, Math.floor(Number(plant) || 0)); R.dx = dx; R.dy = dy; R.row = 1; R.i = 0; R.left = 0; R.carried = !!carried; R.foe = foe || null; R.got = 0; R.a0 = 0;
  salvoShot(game, K); return n * 2;
}
function finishSalvo(game, K) { const R = K.rows; let guard = 0; while (R.on && guard++ < 32) salvoShot(game, K); R.on = false; }
const ROW = { ride: 0, wait: 0, side: 0, plant: false, dash: false, spread: false };
// The salvo's next spear: a carried one leaves her formation; else one is loosed from her side of the fan.
function salvoShot(game, K) {
  const V = H.volley, G = V.gatling, R = K.rows, p = game.player, x0 = p.x + .5, y0 = p.y + .45;
  if (R.i === 0) { // a row begins: its foes (the thrust's foe leads a carried row) and the fan's middle
    let got = volleyFoes(game, K, x0, y0, R.dx, R.dy, R.n); if (R.foe && foeOk(R.foe) && !lockOf(game)) { K.foes[0] = R.foe; got = Math.max(1, got); }
    R.got = got; R.a0 = got ? Math.atan2(cy(K.foes[0]) - y0, cx(K.foes[0]) - x0) : Math.atan2(R.dy, R.dx); flash(K, "row", x0 + R.dx * .5, y0 + R.dy * .5, .45, .2); }
  const i = R.i, off = (i - (R.n - 1) / 2) * V.fan, a = R.a0 + off, foe = R.got ? K.foes[i % R.got] : null, plant = (R.row - 1) * R.n + i < R.plant; // the salvo's first spears plant
  let q = null; if (R.carried) for (const s of K.spears) if (s.on && s.carry === R.row && s.form === i) { q = s; break; }
  if (q) { let b = a; if (foe) { const wx = cx(foe) - q.x, wy = cy(foe) - q.y; if (Math.hypot(wx, wy) > 1e-6) b = Math.atan2(wy, wx); } // from the formation, straight at its foe (a fan this close would fly past)
    q.carry = 0; q.ride = 0; q.dx = Math.cos(b); q.dy = Math.sin(b); q.foe = foe; q.plant = plant; q.left = V.range; q.age = 0; }
  else { ROW.plant = plant; ROW.side = 0; q = launchSpear(K, x0 + Math.cos(a) * .35 - R.dy * off * 1.2, y0 + Math.sin(a) * .35 + R.dx * off * 1.2, Math.cos(a), Math.sin(a), foe, R.power, V, ROW); }
  flash(K, "shot", q.x, q.y, .22, G.flash); K.shots++; // a spark at each spear as it leaves (the Gatling's beat)
  R.i++; if (R.i < R.n) { R.left += G.every; return q; }
  R.i = 0; R.row++; R.left += V.rowGap; if (R.row > 2) { R.on = false; R.foe = null; if (R.carried) endCarry(K); }
  return q;
}
// The carry is over: any carried spear still riding (none, normally) is put out.
function endCarry(K) { for (const q of K.spears) if (q.carry) { q.on = false; q.carry = 0; } K.carry.on = false; K.rows.carried = false; }
// The salvo saved mid-way (playerRuntime.heraldSalvo, additive, schema 14) and its restore: the spears not yet fired, fired on in
// time from where she stands (a carried row's resume flies from her, not from the formation). Only into the same place.
export function savedHeraldSalvo(game) {
  const R = game?.herald?.rows; if (!R?.on) return null; const r = (n) => Math.round(n * 1000) / 1000;
  return { v: 1, area: game.area, areaId: typeof game.areaId === "function" ? game.areaId() : "", n: R.n, power: r(R.power), plant: R.plant, row: R.row, i: R.i, left: r(Math.max(0, R.left)), dx: r(R.dx), dy: r(R.dy) };
}
export function restoreHeraldSalvo(game, r) {
  if (!r || r.v !== 1 || r.area !== game.area || (typeof game.areaId === "function" && r.areaId !== game.areaId())) return false;
  const n = Math.floor(Number(r.n)), row = Math.floor(Number(r.row)), i = Math.floor(Number(r.i)), power = Number(r.power), left = Number(r.left), dx = Number(r.dx), dy = Number(r.dy);
  if (!(n >= 1 && n <= H.volley.rows.perfect + H.javelin.rowExtra) || !(row === 1 || row === 2) || !(i >= 0 && i < n) || !(power > 0) || !Number.isFinite(power) || !Number.isFinite(left) || !Number.isFinite(dx + dy)) return false;
  const K = heraldState(game); K.where = whereOf(game); const R = K.rows, m = Math.hypot(dx, dy) || 1;
  R.on = true; R.n = n; R.power = power; R.plant = plantOf(r.plant, n); R.row = row; R.i = i; R.left = Math.max(0, Math.min(1, left)); R.dx = dx / m; R.dy = dy / m; R.carried = false; R.foe = null; R.got = 0; R.a0 = Math.atan2(R.dy, R.dx);
  if (i > 0) { const p = game.player; R.got = volleyFoes(game, K, p.x + .5, p.y + .45, R.dx, R.dy, n); if (R.got) R.a0 = Math.atan2(cy(K.foes[0]) - p.y - .45, cx(K.foes[0]) - p.x - .5); } // mid-row: its foes again
  return true;
}
const segDist = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, k = L > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0; return Math.hypot(px - ax - vx * k, py - ay - vy * k); };
function tickSpear(game, K, q, t, now) {
  q.age += t; const p = game.player;
  if (q.carry) { formation(game, K, q); return; } // a carried row rides in formation until it is loosed
  if (q.ride > 0) { q.ride -= t; const f = game.heraldFlight; let hx = K.ribbon.hx, hy = K.ribbon.hy; // riding at her side, on her heading
    if (f) { const fx = f.tx - f.fx, fy = f.ty - f.fy, m = Math.hypot(fx, fy); if (m > 1e-6) { hx = fx / m; hy = fy / m; } }
    q.x = p.x + .5 - hy * q.side; q.y = p.y + .45 + hx * q.side; q.dx = hx; q.dy = hy; // pointing the way she flies
    if (q.spread && q.foe && foeOk(q.foe)) { const wx = cx(q.foe) - q.x, wy = cy(q.foe) - q.y, m = Math.hypot(wx, wy); if (m > 1e-6) { q.dx = wx / m; q.dy = wy / m; } } // the Spear Throw's spread spears already turned to their own foes
    return; }
  if (q.foe && !foeOk(q.foe)) q.foe = null;
  if (q.foe) { const wx = cx(q.foe) - q.x, wy = cy(q.foe) - q.y, want = Math.atan2(wy, wx), have = Math.atan2(q.dy, q.dx); let da = want - have; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    const a = have + Math.max(-q.turn * t, Math.min(q.turn * t, da)); q.dx = Math.cos(a); q.dy = Math.sin(a); }
  const step = q.speed * t, x1 = q.x + q.dx * step, y1 = q.y + q.dy * step;
  if (typeof game.artOpen === "function" && !game.artOpen(x1, y1)) { endSpear(game, K, q, now, q.x, q.y, null); return; }
  for (const e of game.enemies || []) { if (!foeOk(e) || e === q.last || (q.spread && q.foe && e !== q.foe)) continue; if (segDist(cx(e), cy(e), q.x, q.y, x1, y1) > q.radius + pad(e) + .2) continue; // a spread spear seeks its own foe
    if (typeof game.artBlow === "function") game.artBlow(e, q.power, now, q.stun, q.x, q.y, 0);
    if (q.pierce > 1 && !q.plant) { q.pierce--; q.last = e; q.foe = null; flash(K, "spark", cx(e), cy(e), .3, .15); continue; } // a volley spear runs on through (HERALD.volley.pierce); a planting one plants where it first strikes
    endSpear(game, K, q, now, cx(e), cy(e), e); return; }
  q.x = x1; q.y = y1; q.left -= step; if (!(q.left > 0)) endSpear(game, K, q, now, q.x, q.y, null);
}
function endSpear(game, K, q, now, x, y, struck) {
  q.on = false; q.foe = null; q.last = null; flash(K, "spark", x, y, .35, .18);
  if (q.plant) { plantSpear(game, K, x, y, q.power, now); K.plants++; } // a planting spear (the salvo's first, heraldPlantCount) plants where it strikes (a foe, a wall or its range's end)
}
function plantSpear(game, K, x, y, power, now) {
  const P = H.plant, s = oldest(K.planted); // a free one, else the oldest gives way (the pool holds plant.max)
  if (s.on) burstPlanted(game, K, s, now); // displaced: it bursts (at most one a planting spear, so at most plant.max a volley)
  s.on = true; s.x = x; s.y = y; s.left = P.life; s.tick = P.every; s.power = power; s.age = 0; s.pulse = 0; s.fed = 0; return s;
}
// A displaced planted spear's burst (HERALD.plant.burst): an art blow on every foe within `radius`, `share` of its spear, and a
// burst of light (the flash pool's "burst": a ring, a glow and a scatter of down, in both views). Returns the foes struck.
function burstPlanted(game, K, s, now) {
  const B = H.plant.burst; let n = 0; K.bursts++;
  for (const e of game.enemies || []) { if (!foeOk(e) || Math.hypot(cx(e) - s.x, cy(e) - s.y) > B.radius + pad(e)) continue; if (typeof game.artBlow === "function") game.artBlow(e, s.power * B.share, now, B.stun, s.x, s.y, 0); n++; }
  flash(K, "burst", s.x, s.y, B.radius, .45); return n;
}
function pulse(game, s, amount, now, hit) {
  const P = H.plant; s.pulse = .3; let n = 0; const world = hit ? null : (typeof game.glyphWorld === "function" ? game.glyphWorld(now) : null);
  for (const e of game.enemies || []) { if (!foeOk(e) || Math.hypot(cx(e) - s.x, cy(e) - s.y) > P.radius + pad(e)) continue;
    if (hit) { if (typeof game.artBlow === "function") game.artBlow(e, amount, now, P.stun, s.x, s.y, 0); } else world?.damage(e, amount); n++; }
  return n;
}

// ---------------------------------------------------------------- the pop feed (movement-mastery.ts masteryPopHit, "herald")
// A dodge's pops struck at (x, y): the planted spears near pulse again, harder, and the great feathers fly. Returns what it made.
export function heraldPop(game, x, y, now) {
  if (!heraldOn(game)) return 0;
  const K = heraldState(game); if (!K.where) K.where = whereOf(game);
  const pop = Math.max(1, Number(game.dodgePopScale?.(now)?.damage) || 1), F = H.feed; let made = 0;
  for (const s of K.planted) { if (!s.on || Math.hypot(s.x - x, s.y - y) > F.reach) continue; pulse(game, s, s.power * F.share * pop, now, false); s.fed = .45; made++; }
  const B = H.feathers, power = Math.max(0, Number(game.artPower?.(now)) || 0) * pop; if (!(power > 0)) return made;
  const a0 = Math.atan2(Number(game.save?.lastAim?.y) || 0, Number(game.save?.lastAim?.x) || 1); let got = 0;
  for (let i = 0; i < B.count; i++) {
    let best = null, bd = B.seek; for (const e of game.enemies || []) { if (!foeOk(e) || picked(e, got)) continue; const d = Math.hypot(cx(e) - x, cy(e) - y); if (d > bd) continue; bd = d; best = e; } // the next nearest foe, each feather its own
    let a = a0 + i * Math.PI * 2 / B.count; if (best) { a = Math.atan2(cy(best) - y, cx(best) - x); if (got < PICKED.length) PICKED[got++] = best; }
    const f = oldestFeather(K, true); f.on = true; f.big = true; f.x = x; f.y = y; f.dx = Math.cos(a); f.dy = Math.sin(a); f.left = B.range; f.speed = B.speed; f.power = power * B.share; f.split = power * B.splitShare; f.age = 0; f.spin = i * 2.1; made++;
  }
  PICKED.fill(null); flash(K, "pop", x, y, .9, .3);
  return made;
}
// A slot for a feather: a free one; else the oldest small one; else the oldest.
function oldestFeather(K, big) { let slot = null; for (const f of K.feathers) if (!f.on) return f; for (const f of K.feathers) if (!f.big && (!slot || f.age > slot.age)) slot = f; return slot || oldest(K.feathers); }
function tickFeather(game, K, f, t, now) {
  f.age += t; const B = H.feathers, step = f.speed * t, x1 = f.x + f.dx * step, y1 = f.y + f.dy * step, r = f.big ? B.radius : B.splitRadius;
  if (typeof game.artOpen === "function" && !game.artOpen(x1, y1)) { burstFeather(game, K, f, now, null); return; }
  for (const e of game.enemies || []) { if (!foeOk(e) || segDist(cx(e), cy(e), f.x, f.y, x1, y1) > r + pad(e) + .2) continue;
    const world = typeof game.glyphWorld === "function" ? game.glyphWorld(now) : null; world?.damage(e, f.power); burstFeather(game, K, f, now, e); return; }
  f.x = x1; f.y = y1; f.left -= step; if (!(f.left > 0)) burstFeather(game, K, f, now, null);
}
function burstFeather(game, K, f, now, struck) {
  f.on = false; flash(K, f.big ? "burst" : "spark", f.x, f.y, f.big ? .6 : .3, f.big ? .4 : .15); if (!f.big) return;
  const B = H.feathers, a0 = Math.atan2(f.dy, f.dx), x = f.x + f.dx * (struck ? .3 : 0), y = f.y + f.dy * (struck ? .3 : 0), power = f.split;
  for (let i = 0; i < B.split; i++) { const a = a0 + (i - (B.split - 1) / 2) * (B.fan / Math.max(1, B.split - 1)) * 2, s = oldestFeather(K, false);
    s.on = true; s.big = false; s.x = x + Math.cos(a) * .25; s.y = y + Math.sin(a) * .25; s.dx = Math.cos(a); s.dy = Math.sin(a); s.left = B.splitRange; s.speed = B.splitSpeed; s.power = power; s.split = 0; s.age = 0; s.spin = i * 1.3; }
}

// ---------------------------------------------------------------- the frame
export function tickHerald(game, dt, now) {
  const K = game.herald; if (!K) return;
  const t = Number.isFinite(dt) ? Math.max(0, Math.min(.25, dt)) : 0, where = whereOf(game);
  if (K.where !== where) { const f = game.heraldFlight; clearHerald(game); game.heraldFlight = f; K.where = where; return; } // a new area: the flight is the movement's own (it ends itself if it does not belong)
  if (!(game.player?.hp > 0)) { clearHerald(game); return; }
  K.trail.life = Math.max(0, K.trail.life - t);
  { const Rb = K.ribbon, RB = H.ribbons, f = game.heraldFlight; // the ribbons: in as she flies, settling once she lands; their heading eases after hers
    Rb.k = f ? Math.min(1, Rb.k + RB.rise * t) : Math.max(0, Rb.k - RB.settle * t); Rb.age = Rb.k > 0 ? Rb.age + t : 0;
    if (f) { const fx = f.tx - f.fx, fy = f.ty - f.fy, m = Math.hypot(fx, fy); if (m > 1e-6) { const e = Math.min(1, RB.follow * t), hx = Rb.hx + (fx / m - Rb.hx) * e, hy = Rb.hy + (fy / m - Rb.hy) * e, n = Math.hypot(hx, hy) || 1; Rb.hx = hx / n; Rb.hy = hy / n; } } }
  for (const f of K.flashes) if (f.life > 0) f.life = Math.max(0, f.life - t);
  { const C = K.carry, f = game.heraldFlight, R = K.rows; // the carried volley: raised again after a clear, loosed if its flight ended any other way
    if (!C.on && f?.carry && heraldOn(game)) raiseCarry(game, K, f.carry);
    if (C.on && !f && !(R.on && R.carried)) looseCarry(game, K, now, null);
    if (R.on && !heraldOn(game)) { R.on = false; if (R.carried) endCarry(K); }
    if (C.on && !heraldOn(game)) endCarry(K);
    if (R.on) { R.left -= t; let n = 0; while (R.on && R.left <= 0 && n++ < 16) salvoShot(game, K); } } // the salvo's beat (a long frame fires what fell due, in order)
  for (const q of K.spears) if (q.on) tickSpear(game, K, q, t, now);
  const P = H.plant;
  for (const s of K.planted) { if (!s.on) continue; s.age += t; s.pulse = Math.max(0, s.pulse - t); s.fed = Math.max(0, s.fed - t); s.left -= t; s.tick -= t;
    let n = 0; while (s.tick <= 0 && n < 2) { s.tick += P.every; n++; pulse(game, s, s.power * P.share, now, true); } if (s.tick <= 0) s.tick = P.every;
    if (!(s.left > 0)) s.on = false; }
  for (const f of K.feathers) if (f.on) tickFeather(game, K, f, t, now);
}

// ---------------------------------------------------------------- presentation (both views; Close View lifts spears off the floor)
const PT = { x: 0, y: 0 };
function featherShape(ctx, x, y, a, len, w, L, alpha, glow) { // a feather of light: a long leaf with its quill, pointing along `a`
  const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, tx = x + ux * len * .5, ty = y + uy * len * .5, bx = x - ux * len * .5, by = y - uy * len * .5;
  if (glow) { ctx.globalAlpha = .3 * alpha; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.ellipse(x, y, len * .65, w * 1.6, a, 0, 7); ctx.fill(); }
  ctx.globalAlpha = .95 * alpha; ctx.fillStyle = L.feather; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(x + nx * w, y + ny * w, bx, by); ctx.quadraticCurveTo(x - nx * w * .8, y - ny * w * .8, tx, ty); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = alpha; ctx.strokeStyle = L.quill; ctx.lineWidth = Math.max(1, w * .18); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx - ux * len * .12, by - uy * len * .12); ctx.stroke();
}
// The ribbons, drawn about her centre at (ox, oy) px, `s` px a tile, `lift` px up to her shoulders. Each is a long, thin,
// tapering strip of light from a shoulder: a quadratic curve streaming back from her heading and out to its side, sampled at
// `samples` points and fluttered by a wave running down it (stronger toward the tip), in the lighter blend: a wide soft glow,
// the strip and its white core (brightest at the shoulder). Reduced motion: no flutter, faint. No allocation.
function ribbonPoint(o, i, n, x0, y0, cx2, cy2, tx, ty, wx, wy, amp, ph) { // point i of n along the curve, fluttered across (wx, wy)
  const u = i / n, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u, f = Math.sin(ph - u * H.ribbons.wave) * amp * u;
  o.x = a * x0 + b * cx2 + c * tx + wx * f; o.y = a * y0 + b * cy2 + c * ty + wy * f; return o;
}
const RP = { x: 0, y: 0 };
function ribbonStrip(ctx, n, x0, y0, cx2, cy2, tx, ty, wx, wy, amp, ph, w) { // the tapering strip: up one edge, back down the other
  ctx.beginPath();
  for (let i = 0; i <= n; i++) { ribbonPoint(RP, i, n, x0, y0, cx2, cy2, tx, ty, wx, wy, amp, ph); const k = w * (1 - i / n * .92); i ? ctx.lineTo(RP.x + wx * k, RP.y + wy * k) : ctx.moveTo(RP.x + wx * k, RP.y + wy * k); }
  for (let i = n; i >= 0; i--) { ribbonPoint(RP, i, n, x0, y0, cx2, cy2, tx, ty, wx, wy, amp, ph); const k = w * (1 - i / n * .92); ctx.lineTo(RP.x - wx * k, RP.y - wy * k); }
  ctx.closePath(); ctx.fill();
}
function drawRibbons(ctx, K, ox, oy, s, lift, t, still, mul = 1) {
  const Rb = K.ribbon, RB = H.ribbons, L = H.look; if (!(Rb.k > 0)) return 0;
  const k = Rb.k, ease = 1 - (1 - k) * (1 - k), hx = Rb.hx, hy = Rb.hy, bx = -hx, by = -hy, n = RB.samples;
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let i = 0; i < RB.count; i++) {
    const side = i % 2 ? -1 : 1, tier = i >> 1, nx = -hy * side, ny = hx * side, len = RB.length * (tier ? RB.upper : 1) * (.35 + .65 * ease), th = RB.flare * (1 + tier * .6) * ease;
    const sw = still ? 0 : Math.sin(Rb.age * 9 + i * 1.9) * RB.sway;
    const x0 = ox + nx * s * .14, y0 = oy - lift + ny * s * .08 - tier * s * .06; // the shoulder
    const ca = Math.cos(th), sa = Math.sin(th), tx = ox + (bx * ca + nx * sa) * len * s, ty = oy - lift + (by * ca + ny * sa) * len * s * .7 - (RB.lift * (1 + tier) * ease) * s; // the tip, streaming back and out (the floor's depth squashed)
    const cx2 = (x0 + tx) / 2 + (nx * (RB.bow + sw) - bx * sw * .5) * len * s, cy2 = (y0 + ty) / 2 + (ny * (RB.bow + sw) - by * sw * .5) * len * s * .7 - s * .12; // a graceful bow, swaying
    const dx = tx - x0, dy = ty - y0, dm = Math.hypot(dx, dy) || 1, wx = -dy / dm, wy = dx / dm, w = s * RB.width * (1 - tier * .25) * .5;
    const amp = still ? 0 : s * .09 * len, ph = Rb.age * Math.PI * 2 * RB.waveHz + i * 1.3, a = (still ? RB.stillAlpha : RB.alpha) * k * mul;
    ctx.fillStyle = L.glow; ctx.globalAlpha = a * .22; ribbonStrip(ctx, n, x0, y0, cx2, cy2, tx, ty, wx, wy, amp, ph, w * RB.glowWidth); // the soft glow
    ctx.fillStyle = L.ring; ctx.globalAlpha = a * .7; ribbonStrip(ctx, n, x0, y0, cx2, cy2, tx, ty, wx, wy, amp, ph, w); // the strip
    ctx.fillStyle = L.core; ctx.globalAlpha = a; ribbonStrip(ctx, n, x0, y0, cx2, cy2, tx, ty, wx, wy, amp, ph, w * .38); // its core
    ctx.globalAlpha = a * .8; ctx.beginPath(); ctx.arc(x0, y0, w * 1.1, 0, Math.PI * 2); ctx.fill(); // where it springs from her shoulder
  }
  ctx.restore(); return RB.count;
}
// A spear of light at (x, y) px heading (dx, dy), `len` px: a glowing trail tapering behind it, its shaft and a bright leaf head.
function spearShape(ctx, x, y, dx, dy, len, s, L, glow) {
  const nx = -dy, ny = dx, hx = x + dx * s * .24, hy = y + dy * s * .24, bx = x - dx * len, by = y - dy * len;
  if (glow) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .3; ctx.fillStyle = L.glow; const tw = s * .11, ex = bx - dx * len * .9, ey = by - dy * len * .9;
    ctx.beginPath(); ctx.moveTo(x + nx * tw, y + ny * tw); ctx.lineTo(ex, ey); ctx.lineTo(x - nx * tw, y - ny * tw); ctx.closePath(); ctx.fill(); // its trail
    ctx.globalAlpha = .35; ctx.beginPath(); ctx.ellipse(x, y, s * .22, s * .14, Math.atan2(dy, dx), 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
  ctx.globalAlpha = .95; ctx.strokeStyle = L.spear; ctx.lineWidth = Math.max(2, s * .065); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke(); // the shaft
  ctx.fillStyle = L.core; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(x + nx * s * .085 - dx * s * .02, y + ny * s * .085 - dy * s * .02); ctx.lineTo(x - dx * s * .1, y - dy * s * .1); ctx.lineTo(x - nx * s * .085 - dx * s * .02, y - ny * s * .085 - dy * s * .02); ctx.closePath(); ctx.fill(); // the head
  ctx.globalAlpha = .9; ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(1, s * .02); ctx.stroke();
}
export function drawHerald(ctx, game, toScreen, s, t, floor = null) {
  const K = game.herald, q = game.heraldFlight, p = game.player; if (!K && !q) return 0;
  const L = H.look, V = H.view, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low", up = floor ? 0 : 1; let drawn = 0;
  ctx.save(); try {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    // her flight: a soft glow about her and a streak of light behind (no wings, no halo)
    const tr = K?.trail, fade = q ? 1 : tr && tr.life > 0 ? tr.life / .35 : 0; // the dash's streak, fading a moment after she lands
    if (fade > 0 && p) { PT.x = q ? q.fx + .5 : tr.x; PT.y = q ? q.fy + .45 : tr.y; const [ax0, ay0] = toScreen(PT); PT.x = p.x + .5; PT.y = p.y + .45; const [bx, by] = toScreen(PT), u = q && q.ms > 0 ? q.t / q.ms : 1, ay = ay0 - s * .3 * up, by2 = by - s * .3 * up;
      const dx = bx - ax0, dy = by2 - ay, dm = Math.hypot(dx, dy) || 1, nx = -dy / dm, ny = dx / dm, W = s * H.streak.width, ax = ax0 + dx * (q ? 0 : 1 - fade); // a tapering wedge of light, thick at her
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = .3 * fade; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx + nx * W, by2 + ny * W); ctx.lineTo(bx - nx * W, by2 - ny * W); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .6 * fade; ctx.fillStyle = L.trail; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx + nx * W * .4, by2 + ny * W * .4); ctx.lineTo(bx - nx * W * .4, by2 - ny * W * .4); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .9 * fade; ctx.strokeStyle = L.core; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by2); ctx.stroke();
      if (!low) { ctx.fillStyle = L.core; for (let i = 0; i < H.streak.sparks; i++) { const f = ((i + .5) / H.streak.sparks + (still ? 0 : t * .9)) % 1, j = (i % 2 ? 1 : -1) * W * .6 * (1 - f); ctx.globalAlpha = .8 * fade * (1 - f * .6); ctx.beginPath(); ctx.arc(ax + dx * f + nx * j, ay + dy * f + ny * j, s * .035, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = .28 * fade; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.ellipse(bx, by - s * .35 * up, s * .55, s * (floor ? .3 : .6), 0, 0, 7); ctx.fill(); }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = .4 * fade * (1 - u * .3); ctx.fillStyle = L.core; ctx.beginPath(); ctx.ellipse(bx, by + s * .25, s * .3, s * .1, 0, 0, 7); ctx.fill(); drawn++; } // her light on the ground under her
    if (K && K.ribbon.k > 0 && p) { // her ribbons of light: Close View lifts the lit model onto her shoulders; the standard view draws them over her
      const Rb = K.ribbon, e = 1 - (1 - Rb.k) * (1 - Rb.k), lifted = !!floor && liftedView(floor, Rb, !still && Math.floor(Rb.age * H.ribbons.frameHz) % 2 ? "heraldRibbonsB" : "heraldRibbons", p.x + .5, p.y + .82, H.view.shoulders, Math.atan2(Rb.hy, Rb.hx) + (still ? 0 : .06 * Math.sin(Rb.age * 7)), (.35 + .65 * e) * (still ? .8 : 1), 1, t); // lit and solid (a faded model dithers): it grows in and shrinks away // Close View: the lit ribbons model on her shoulders, grown with the flare
      PT.x = p.x + .5; PT.y = p.y + .45; const [x, y] = toScreen(PT);
      if (!lifted) drawn += drawRibbons(ctx, K, x, y, s, s * H.ribbons.shoulder * up, t, still);
      else { drawRibbons(ctx, K, x, y, s * 1.3, 0, t, still, .45); drawn += H.ribbons.count; } } // Close View: the model on her shoulders, and their light cast on the ground under them
    if (K) {
      for (const f of K.flashes) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.25 - .4 * k);
        ctx.globalAlpha = .55 * k; ctx.strokeStyle = f.kind === "pop" ? L.ring : L.spear; ctx.lineWidth = Math.max(1.5, s * .06 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke(); drawn++;
        if (f.kind === "burst") { const e = still ? .5 : 1 - k, yy = y - s * .45 * up; ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .45 * k; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.arc(x, yy, s * (.2 + .25 * e), 0, 7); ctx.fill(); // a great feather bursting: light and a scatter of down
          for (let i = 0; i < 6; i++) { const a = i * 1.047 + f.x * 3, r = s * (.15 + .55 * e); featherShape(ctx, x + Math.cos(a) * r, yy + Math.sin(a) * r * .7, a, s * .16, s * .04, L, k, false); } ctx.globalCompositeOperation = "source-over"; } }
      for (const pl of K.planted) { if (!pl.on) continue; PT.x = pl.x; PT.y = pl.y; const [x, y] = toScreen(PT), fade = Math.min(1, pl.left / .4, pl.age / .12), P = H.plant;
        for (let i = 0; i < H.rings.count; i++) { const ph = still ? .6 : (pl.age / H.rings.every + i / H.rings.count) % 1, R = P.radius * s * (.2 + .8 * ph); // its rings, running out over the ground
          ctx.globalAlpha = (still ? .3 : .45 * (1 - ph)) * fade; ctx.strokeStyle = L.ring; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke(); if (still) break; }
        if (pl.pulse > 0 || pl.fed > 0) { const k = Math.max(pl.pulse / .3, pl.fed / .45), R = P.radius * s * (still ? 1 : 1.1 - .5 * k); ctx.globalAlpha = (pl.fed > 0 ? .75 : .45) * k * fade; ctx.strokeStyle = pl.fed > 0 ? L.core : L.ring; ctx.lineWidth = Math.max(2, s * (pl.fed > 0 ? .1 : .06)); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke(); }
        ctx.globalAlpha = .35 * fade; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.ellipse(x, y, s * .22, s * .1, 0, 0, 7); ctx.fill(); // its well of light
        if (floor && liftedView(floor, pl, "heraldSpearRise", pl.x, pl.y, V.plantLift + .35, 0, 1, fade, t)) { drawn++; continue; }
        const h = s * .8 * up + s * .25; ctx.globalAlpha = .4 * fade; ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(3, s * .15); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s * .04, y - h); ctx.stroke();
        ctx.globalAlpha = fade; spearShape(ctx, x + s * .04, y - h, .05, -1, h * .8, s, L, false); drawn++; }
      for (const sp of K.spears) { if (!sp.on) continue; PT.x = sp.x; PT.y = sp.y; const [x, y] = toScreen(PT), a = Math.atan2(sp.dy, sp.dx);
        if (floor && liftedView(floor, sp, "heraldSpear", sp.x, sp.y, V.spearLift, a, .85, 1, t)) { ctx.globalAlpha = .2; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .18, s * .05, a, 0, 7); ctx.fill(); drawn++; continue; }
        const lift = s * .4 * up; spearShape(ctx, x, y - lift, sp.dx, sp.dy, s * .62, s, L, !low);
        if (up) { ctx.globalAlpha = .22; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .14, s * .05, 0, 0, 7); ctx.fill(); } drawn++; }
      for (const f of K.feathers) { if (!f.on) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), sway = still ? 0 : Math.sin(f.spin + f.age * 9) * .15;
        if (floor && liftedView(floor, f, "heraldFeather", f.x, f.y, V.featherLift, Math.atan2(f.dy, f.dx) + sway, f.big ? 1.4 : .6, 1, t)) { ctx.globalAlpha = .18; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * (f.big ? .25 : .12), s * .05, 0, 0, 7); ctx.fill(); drawn++; continue; }
        featherShape(ctx, x, y - s * .45 * up, Math.atan2(f.dy, f.dx) + sway, s * (f.big ? 1 : .45), s * (f.big ? .2 : .09), L, 1, !low); drawn++; }
    }
  } finally { ctx.restore(); }
  return drawn;
}
