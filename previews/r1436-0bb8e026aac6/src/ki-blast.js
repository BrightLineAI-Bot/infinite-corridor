// The Ki Blast item (Tim, 2026-11-29: Ki Blast "becomes an item, like the Infector Mite"). The Iron Fists' Lattice art is the
// held Cyclone Heel now (weapon-arts.ts "ki-blast" keeps its id); the blast it fired is a carried, counted supply
// (save.consumables.kiBlast), used from a quick slot set to Item (A, B, C or D; the preset's item is chosen in Pack → Supplies,
// spell-slots.ts BUTTON_ITEMS). Each press fires one Ki Blast along the aim (the art's old shot, weapon-arts.ts kiShot and
// fireKiShot: it bursts on the first foe or wall) and spends one from the stack; a press inside `cooldown` s of the last is
// refused and spends nothing.
//
// Its damage is a melee blow that scales with Might, whatever is in hand (game.ts kiBlastPower): (`base` + the melee bonus read
// as Might, as the Iron Fists and the Verge Cleaver read it) x `share` x Might Mastery (brawler-spells.ts MIGHT_MASTERY) x every
// melee buff a punch takes (Ember Form's share, Shadow Boxing, Spellblade, armor's blow bonus, the melee glyphs' damage mod);
// it lands through game.ts artBlow, a melee source (hit-cast-passives.ts isMeleeSource: Arcane Edge, Pocket Time, Power Aegis,
// Ember Skin...). Focus and Finesse never raise it.
//
// Getting it: whoever has earned the Iron Fists' Lattice art (its progression row `field:ki-blast`, by either route) has the
// item unlocked and is given `grant` once (game.ts kiBlastGrant), so nobody who had Ki Blast loses it. More are forged in
// Pack → Supplies, Sela's forge work, from lumen dust only (`cost`), up to `cap` carried.
//
// Save (additive at schema 14, normalised by ensureKiBlast in freshSave and migrateSave): save.kiBlast = { v: 1, unlocked: bool,
// granted: bool }, and save.consumables.kiBlast (a whole number, absent until the first one). Unknown fields are kept. The
// cooldown is runtime only (game.kiBlastReadyAt, shifted by a pause); a shot in flight is runtime only (dropped on reload).
// A leaf (types.ts normalises the save from here): the shot itself is fired through game.kiShot (weapon-arts.ts fireKiShot).
//
// CHARGE TIERS (Tim, 2026-12-21: "the Ki Blast item [should] have charge attacks as well"). The slot's press is a hold-or-tap
// on the shared ladder (Moon Phase's and the Greatbow's timings, x Gathered Breath; the shared charge ring and perfect window,
// charge-ring.ts): let go inside `charge.grace` + `charge.short` and it is the tap above (one blast, fireKiBlast). Held on:
// - SHORT: `tiers.short.count` (2) Ki Blasts that weave round each other along the aim: each one's side-offset is
//   `weave.amplitude` x sin(2 pi `weave.frequency` x distance + its phase), eased in over `weave.ramp` tiles from the hands, so
//   the paths are smooth crossing curves (bounded curvature, never a zigzag) and fly the tap's range forward.
// - MEDIUM: `tiers.medium.count` (3) of them, interweaving the same way (phases a third of a turn apart).
// - FULL: a Ki shockwave round the Wayfarer (`shockwave`: grows to its radius over `life` s, one hit a foe), a large Ki beam that
//   flies forward and pierces (`beam`: each foe struck once a pass, at most `pierce`), and `orbit.count` Ki Blasts circling the
//   beam's head as it goes, each a tap's blast; where the beam stops they burst. A release in the perfect window strikes the
//   beam and the shockwave x PERFECT_BONUS (charge-ring.ts). Held past `overdraw` the full charge releases itself.
// Every blast does a tap's blast damage (game.kiBlastPower, weapon-arts.ts kiShot's burst); the beam `beam.share` and the
// shockwave `shockwave.share` of it, as the same melee blow (game.kiStrike: artBlow with the Ki Blast's own flag). Each tier
// spends `cost` Ki Blasts and starts `cooldown` s. A dodge, a stun, death, a curse on items or a new area drops a charge in
// progress (nothing spent); the slot's button must be let go first. Runtime only (game.kiCharge, fixed pools made once, never
// grown, nothing allocated per frame): the hold is elapsed frame time (a pause stops it; a reload drops it and anything in flight).

export const KI_BLAST_ITEM = Object.freeze({
  v: 1, item: "kiBlast", name: "Ki Blast",
  text: "A sealed breath of ki. Release it and a blast of force flies from your hands along your aim and bursts on the first foe it meets. It hits as a melee blow that grows with Might, and every melee buff raises it.",
  cap: 99, // the most carried (as every supply)
  grant: 5, // given once, with the unlock
  cost: Object.freeze({ lumenDust: 2 }), makes: 1, // forged in Pack → Supplies
  base: 10, share: 24, // power: (base + the Might melee bonus) x share (then Might Mastery and the melee buffs): one blast is about a second of a matched Might build's damage
  cooldown: 2, // seconds between blasts (a tap)
  charge: Object.freeze({
    // Seconds: `grace` after the press, then the short / medium / full tiers after it (Moon Phase's and the Greatbow's own ladder,
    // x Gathered Breath's quickening); held fully charged `overdraw` s more, it releases itself.
    grace: .12, short: .18, medium: .65, full: 1.3, overdraw: 1.5,
    step: .2, // tiles a collision sub-step (weapon-arts.ts WEAPON_ARTS.view.step)
    blastRadius: .45, // a woven or orbiting blast's touch (weapon-arts.ts WEAPON_ARTS.kiShot.radius, restated: a leaf)
    tiers: Object.freeze({
      short: Object.freeze({ count: 2, cost: 1, cooldown: 2.5 }), // cooldowns: the more a release strikes, the longer the ki gathers (balance, see the tests)
      medium: Object.freeze({ count: 3, cost: 1, cooldown: 3 }),
      // Tim, 2026-12-21 ("yes"): the full charge spends 2. Held to full with only 1 carried, it releases as `fallback` (the medium
      // tier, spending that tier's 1) and says so (`say.thin`): never a beam for free, never a wasted hold.
      full: Object.freeze({ cost: 2, cooldown: 4, fallback: "medium" }),
    }),
    // The woven paths: side-offset amplitude x sin(2 pi frequency x distance + phase), eased in over `ramp` tiles; `range` and
    // `speed` the tap's (WEAPON_ARTS.kiShot range 7, speed 12).
    weave: Object.freeze({ amplitude: .4, frequency: .35, ramp: 1.5, range: 7, speed: 12 }), // curvature at most about 2.8 a tile (a turn no tighter than about a third of a tile)
    // The beam: its head flies `range` at `speed`, `length` tiles of beam behind it, `width` wide; each foe it touches is struck
    // once a pass (at most `pierce`), `share` of a blast.
    beam: Object.freeze({ range: 9, speed: 10, length: 2.2, width: .9, pierce: 8, share: 1, stun: .25, knock: .3 }),
    orbit: Object.freeze({ count: 3, radius: .75, spin: 9 /* rad/s */, share: .6 }), // each orbiter a lighter blast: the full charge is the beam's
    // Round the Wayfarer at the release: grows to `radius` over `life` s; each foe inside is struck once (at most `hits`).
    shockwave: Object.freeze({ radius: 2.4, life: .25, share: .6, hits: 16, stun: .3, knock: .8 }),
    pools: Object.freeze({ blasts: 8, beams: 1, waves: 2 }),
    view: Object.freeze({ trail: 4, trailLow: 2, ki: "#9ff0ff", kiCore: "#ffffff", beam: "#7fe6ff", ring: Object.freeze({ small: "#cff8ff", medium: "#7fe0f0", full: "#ffffff", track: "#123038" }) }),
  }),
  say: Object.freeze({
    fired: (left) => `Ki Blast! (${left} left)`,
    none: "You have no Ki Blasts.",
    wait: "The ki is still gathering.",
    locked: "Earn the Iron Fists' Lattice art first: it teaches the Ki Blast.",
    tier: Object.freeze({ short: "Twin Ki Blasts!", medium: "Woven Ki Blasts!", full: "Ki Beam!" }),
    thin: (need) => `A Ki Beam takes ${need} Ki Blasts:`, // before the fallback tier's own message
  }),
});

import { ladderPerfect, ladderWindow, perfectMul, perfectMessage, chargeRingSpec, drawChargeRing, CHARGE_RING } from "./charge-ring.js?v=r1436-0bb8e026aac6"; // the shared charge ring and perfect window (a leaf)

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v) => Math.max(0, Math.min(KI_BLAST_ITEM.cap, Math.floor(Number(v) || 0)));
export const kiBlastsCarried = (save) => whole(save?.consumables?.[KI_BLAST_ITEM.item]);

// ---------------------------------------------------------------- the save
export function ensureKiBlast(save) {
  if (!plain(save)) return save;
  const r = plain(save.kiBlast) ? save.kiBlast : {};
  save.kiBlast = { ...r, v: KI_BLAST_ITEM.v, unlocked: r.unlocked === true, granted: r.granted === true };
  if (plain(save.consumables) && save.consumables[KI_BLAST_ITEM.item] !== undefined) save.consumables[KI_BLAST_ITEM.item] = kiBlastsCarried(save);
  return save;
}
export const kiBlastOpen = (save) => save?.kiBlast?.unlocked === true;
// The one-time unlock and stack for a journey that has earned the art (`earned`: its progression row owned). Returns how many
// were given (0 when already granted or not earned).
export function grantKiBlast(save, earned) {
  if (!earned || !plain(save)) return 0; ensureKiBlast(save); const k = save.kiBlast; if (k.granted) { k.unlocked = true; return 0; }
  const c = (save.consumables ||= {}), have = kiBlastsCarried(save), given = Math.min(KI_BLAST_ITEM.grant, KI_BLAST_ITEM.cap - have);
  c[KI_BLAST_ITEM.item] = have + given; k.unlocked = true; k.granted = true; return given;
}
export function forgeKiBlast(save) {
  const R = KI_BLAST_ITEM, m = (save.materials ||= {}), dust = Math.max(0, Number(m.lumenDust) || 0), have = kiBlastsCarried(save);
  if (!kiBlastOpen(save)) return { ok: false, message: R.say.locked };
  if (have >= R.cap) return { ok: false, message: `You carry as many Ki Blasts as you can (${R.cap}).` };
  if (dust < R.cost.lumenDust) return { ok: false, message: `A Ki Blast takes ${R.cost.lumenDust} lumen dust.` };
  m.lumenDust = dust - R.cost.lumenDust; (save.consumables ||= {})[R.item] = Math.min(R.cap, have + R.makes);
  return { ok: true, message: `You seal a Ki Blast (${kiBlastsCarried(save)} carried).` };
}

// ---------------------------------------------------------------- the press
// One press of a slot set to Item with the Ki Blast chosen (game.ts useConsumable). Fires along the aim (game.artAim: the lock,
// else auto aim, else the way she faces) with game.kiBlastPower(now).
export function fireKiBlast(game, now) {
  const save = game.save, have = kiBlastsCarried(save);
  if (!(have > 0)) return { ok: false, message: KI_BLAST_ITEM.say.none };
  if (now < (Number(game.kiBlastReadyAt) || 0)) return { ok: false, message: KI_BLAST_ITEM.say.wait };
  if (!(game.player?.hp > 0) || (typeof game.artBlocked === "function" && game.artBlocked(now))) return { ok: false, message: KI_BLAST_ITEM.say.wait };
  const power = Math.max(1, Number(game.kiBlastPower(now)) || 0), d = game.artAim(null);
  game.kiShot(power, d);
  save.consumables[KI_BLAST_ITEM.item] = have - 1; game.kiBlastReadyAt = now + KI_BLAST_ITEM.cooldown * 1000;
  return { ok: true, message: KI_BLAST_ITEM.say.fired(have - 1) };
}

// ---------------------------------------------------------------- the charge (KI_BLAST_ITEM.charge)
const C = KI_BLAST_ITEM.charge, EPS = 1e-6, TAU = Math.PI * 2;
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38); // combat.ts enemyBodyRadius, restated (a leaf)
const newBlast = () => ({ on: false, kind: "", ox: 0, oy: 0, dx: 1, dy: 0, s: 0, ph: 0, beam: -1, x: 0, y: 0, px: 0, py: 0, power: 0, age: 0 });
const newBeam = () => ({ on: false, ox: 0, oy: 0, dx: 1, dy: 0, s: 0, spin: 0, power: 0, age: 0, n: 0, hit: Array.from({ length: C.beam.pierce }, () => null) }); // foes struck, by identity (no key built per foe per step)
const newWave = () => ({ on: false, x: 0, y: 0, r: 0, age: 0, power: 0, n: 0, hit: Array.from({ length: C.shockwave.hits }, () => null) });
export function kiChargeState(game) {
  return (game.kiCharge ||= { where: "", hold: { on: false, slot: "", action: "", elapsed: 0, grace: 0, short: 0, medium: 0, full: 0, k: 1 }, latch: "",
    blasts: Array.from({ length: C.pools.blasts }, newBlast), beams: Array.from({ length: C.pools.beams }, newBeam), waves: Array.from({ length: C.pools.waves }, newWave) });
}
// The tier a hold of `held` s past the grace reaches on times `T` (the hold record, or the table): "tap" before the short tier.
export function kiTier(held, T = C) { const x = Number(held) || 0; return x + EPS >= T.full ? "full" : x + EPS >= T.medium ? "medium" : x + EPS >= T.short ? "short" : "tap"; }
// A woven blast's side-offset (tiles) at `s` tiles along the aim, blast `i` of `n`: eased in, then a smooth sine.
export function weaveOffset(s, i, n) {
  const W = C.weave, u = Math.max(0, Math.min(1, s / W.ramp)), ease = u * u * (3 - 2 * u);
  return W.amplitude * ease * Math.sin(TAU * W.frequency * s + TAU * i / Math.max(1, n));
}
const at = (b, s) => { const off = weaveOffset(s, Math.round(b.ph), b.n); b.x = b.ox + b.dx * s - b.dy * off; b.y = b.oy + b.dy * s + b.dx * off; };
function slot(pool, ageKey = "age") { let q = pool[0]; for (const x of pool) { if (!x.on) return x; if (x[ageKey] > q[ageKey]) q = x; } return q; } // full: the oldest gives way
const centre = (game) => ({ x: game.player.x + .5, y: game.player.y + .45 });
const blocked = (game, now) => !(game.player?.hp > 0) || now < (game.player.stunnedUntil || 0) || now < (game.player.dodgeUntil || 0) || (typeof game.cursed === "function" && game.cursed("items", now)) || (typeof game.artBlocked === "function" && game.artBlocked(now));
function dropHold(K, latch) { const H = K.hold; if (H.on && latch) K.latch = H.action; H.on = false; H.elapsed = 0; }
function clearField(K) { dropHold(K, true); for (const b of K.blasts) b.on = false; for (const b of K.beams) { b.on = false; clearHits(b); } for (const w of K.waves) { w.on = false; clearHits(w); } }

// The slot's press, held (spell-skills.ts pressSlot): begins the charge when a blast could be fired now. False: not begun (the
// press is the tap it always was, with its own reasons).
export function kiChargePress(game, slotId, action, now) {
  const K = kiChargeState(game), H = K.hold;
  if (H.on) return true; if (K.latch === action) return false;
  if (!(kiBlastsCarried(game.save) > 0) || now < (Number(game.kiBlastReadyAt) || 0) || blocked(game, now)) return false;
  const k = Math.max(.05, Math.min(1, Number(game.chargeQuicken?.(C.full)) || 1));
  H.on = true; H.slot = slotId; H.action = action; H.elapsed = 0; H.k = k; H.grace = C.grace * k; H.short = C.short * k; H.medium = C.medium * k; H.full = C.full * k;
  if (!K.where && typeof game.orreryWhere === "function") K.where = game.orreryWhere();
  return true;
}
// Whether a charge is held now (the HUD, tests), and its 0..1 fill.
export const kiCharging = (game) => !!game?.kiCharge?.hold?.on;
export const kiChargeHeld = (game) => { const H = game?.kiCharge?.hold; return H?.on ? Math.max(0, H.elapsed - H.grace) : 0; };

// A charged release of tier `tier` ("short", "medium" or "full"; a tap goes through fireKiBlast). { ok, message }.
export function fireKiTier(game, now, tier, perfect = false) {
  const T = C.tiers[tier]; if (!T) return fireKiBlast(game, now);
  const save = game.save, have = kiBlastsCarried(save);
  if (have < T.cost && T.fallback && C.tiers[T.fallback] && have >= C.tiers[T.fallback].cost) { // too few for this tier: the tier it falls back to (full → medium)
    const r = fireKiTier(game, now, T.fallback, false); return r.ok ? { ...r, message: `${KI_BLAST_ITEM.say.thin(T.cost)} ${r.message}`, fellBack: T.fallback } : r;
  }
  if (have < T.cost) return { ok: false, message: KI_BLAST_ITEM.say.none };
  if (now < (Number(game.kiBlastReadyAt) || 0) || blocked(game, now)) return { ok: false, message: KI_BLAST_ITEM.say.wait };
  const K = kiChargeState(game), power = Math.max(1, Number(game.kiBlastPower(now)) || 0), d = game.artAim(null), dx = Number(d?.x) || 0, dy = Number(d?.y) || 0, c = centre(game);
  const ox = c.x + dx * .45, oy = c.y + dy * .45;
  if (!K.where && typeof game.orreryWhere === "function") K.where = game.orreryWhere();
  if (tier === "full") {
    const B = slot(K.beams), mul = perfectMul(perfect);
    B.on = true; B.ox = ox; B.oy = oy; B.dx = dx; B.dy = dy; B.s = 0; B.spin = 0; B.power = power * C.beam.share * mul; B.age = 0; B.n = 0; clearHits(B);
    const bi = K.beams.indexOf(B);
    for (const b of K.blasts) if (b.on && b.kind === "orbit" && b.beam === bi) b.on = false; // a beam that gave way takes its orbiters with it
    for (let i = 0; i < C.orbit.count; i++) { const b = slot(K.blasts); b.on = true; b.kind = "orbit"; b.beam = bi; b.ph = TAU * i / C.orbit.count; b.n = C.orbit.count; b.power = power * C.orbit.share; b.age = 0; b.ox = ox; b.oy = oy; b.dx = dx; b.dy = dy; b.s = 0; orbitAt(b, B); b.px = b.x; b.py = b.y; }
    const W = slot(K.waves); W.on = true; W.x = c.x; W.y = c.y; W.r = 0; W.age = 0; W.power = power * C.shockwave.share * mul; W.n = 0; clearHits(W);
  } else for (let i = 0; i < T.count; i++) {
    const b = slot(K.blasts); b.on = true; b.kind = "weave"; b.beam = -1; b.ph = i; b.n = T.count; b.ox = ox; b.oy = oy; b.dx = dx; b.dy = dy; b.s = 0; b.power = power; b.age = 0; at(b, 0); b.px = b.x; b.py = b.y;
  }
  save.consumables[KI_BLAST_ITEM.item] = have - T.cost; game.kiBlastReadyAt = now + T.cooldown * 1000;
  game.artVisual?.(now, { x: dx, y: dy }, "ki-blast", 380);
  return { ok: true, message: perfect ? perfectMessage(KI_BLAST_ITEM.say.tier.full.replace("!", "")) : `${KI_BLAST_ITEM.say.tier[tier]} (${have - T.cost} left)` };
}
function orbitAt(b, B) { const a = B.spin + b.ph, r = C.orbit.radius, hx = B.ox + B.dx * B.s, hy = B.oy + B.dy * B.s, co = Math.cos(a), si = Math.sin(a); b.x = hx + r * (co * B.dx - si * B.dy); b.y = hy + r * (co * B.dy + si * B.dx); }
function touching(game, x, y, r) { for (const e of game.enemies || []) if (game.kiHittable(e) && Math.hypot(e.x + .5 - x, e.y + .45 - y) < r + bodyR(e)) return true; return false; }
function pop(game, b, now) { b.on = false; game.kiBurstAt(b.x, b.y, b.power, now); }
function tickWeave(game, b, dt, now) {
  const W = C.weave, dist = Math.min(W.range - b.s, W.speed * dt), n = Math.max(1, Math.ceil(dist / C.step)), d = dist / n; b.age += dt;
  for (let i = 0; i < n; i++) {
    b.px = b.x; b.py = b.y; const s0 = b.s; b.s += d; at(b, b.s);
    if (!game.artOpen(b.x, b.y)) { b.s = s0; at(b, s0); pop(game, b, now); return; }
    if (touching(game, b.x, b.y, C.blastRadius)) { pop(game, b, now); return; }
  }
  if (b.s >= W.range - EPS) pop(game, b, now);
}
const wasHit = (q, e) => { for (let i = 0; i < q.n; i++) if (q.hit[i] === e) return true; return false; };
function clearHits(q) { for (let i = 0; i < q.hit.length; i++) q.hit[i] = null; q.n = 0; } // a spent beam or wave keeps no foe alive
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0; return Math.hypot(px - ax - vx * t, py - ay - vy * t); }
function tickBeam(game, K, B, bi, dt, now) {
  const A = C.beam, dist = Math.min(A.range - B.s, A.speed * dt), n = Math.max(1, Math.ceil(dist / C.step)), d = dist / n; B.age += dt;
  let stop = false;
  for (let i = 0; i < n && !stop; i++) {
    const nx = B.ox + B.dx * (B.s + d), ny = B.oy + B.dy * (B.s + d);
    if (!game.artOpen(nx, ny)) { stop = true; break; }
    B.s += d; B.spin += C.orbit.spin * d / A.speed;
    const hx = B.ox + B.dx * B.s, hy = B.oy + B.dy * B.s, back = Math.max(0, B.s - A.length), tx = B.ox + B.dx * back, ty = B.oy + B.dy * back;
    for (const e of game.enemies || []) {
      if (B.n >= B.hit.length || !game.kiHittable(e) || wasHit(B, e)) continue;
      const ex = e.x + .5, ey = e.y + .45; if (segDist(ex, ey, tx, ty, hx, hy) >= A.width / 2 + bodyR(e)) continue;
      B.hit[B.n++] = e; game.kiStrike(e, B.power, now, A.stun, ex - B.dx, ey - B.dy, A.knock);
    }
    for (const b of K.blasts) { if (!b.on || b.kind !== "orbit" || b.beam !== bi) continue; b.px = b.x; b.py = b.y; orbitAt(b, B); b.age += dt / n;
      if (!game.artOpen(b.x, b.y) || touching(game, b.x, b.y, C.blastRadius)) pop(game, b, now); }
  }
  if (stop || B.s >= A.range - EPS) { B.on = false; clearHits(B); for (const b of K.blasts) if (b.on && b.kind === "orbit" && b.beam === bi) pop(game, b, now); } // where the beam stops, its orbiters burst
}
function tickWave(game, W, dt, now) {
  const S = C.shockwave; W.age += dt; W.r = S.radius * Math.min(1, W.age / S.life);
  for (const e of game.enemies || []) {
    if (W.n >= W.hit.length || !game.kiHittable(e) || wasHit(W, e)) continue;
    const ex = e.x + .5, ey = e.y + .45; if (Math.hypot(ex - W.x, ey - W.y) > W.r + Math.max(0, bodyR(e) - .38)) continue;
    W.hit[W.n++] = e; game.kiStrike(e, W.power, now, S.stun, W.x, W.y, S.knock);
  }
  if (W.age >= S.life + EPS) { W.on = false; clearHits(W); }
}
// Every frame (game.ts update) while game.kiCharge exists. `input`: the frame's input (held(action)).
export function tickKiCharge(game, dt, now, input) {
  const K = game.kiCharge; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  const where = typeof game.orreryWhere === "function" ? game.orreryWhere() : "";
  if (K.where !== where) { clearField(K); K.where = where; }
  const H = K.hold;
  if (K.latch && input?.held?.(K.latch) !== true) K.latch = "";
  if (H.on) {
    const held = input?.held?.(H.action) === true;
    if (blocked(game, now)) dropHold(K, held); // a dodge, a stun, death, a curse: nothing spent
    else {
      if (held) H.elapsed += dt;
      const x = H.elapsed - H.grace, tier = kiTier(x, H), over = held && x + EPS >= H.full + C.overdraw;
      if (!held || over) {
        const perfect = !over && tier === "full" && ladderPerfect(x, H.full, H.full + C.overdraw, H.k, typeof game.chargeWindow === "function" ? game.chargeWindow() : 1);
        dropHold(K, over);
        const r = tier === "tap" ? fireKiBlast(game, now) : fireKiTier(game, now, tier, perfect);
        game.message = r.message; game.sync?.();
      }
    }
  }
  for (const b of K.blasts) if (b.on && b.kind === "weave") tickWeave(game, b, dt, now);
  for (let i = 0; i < K.beams.length; i++) if (K.beams[i].on) tickBeam(game, K, K.beams[i], i, dt, now);
  for (const b of K.blasts) if (b.on && b.kind === "orbit" && !(K.beams[b.beam]?.on)) pop(game, b, now); // an orphan (its beam gave way) bursts
  for (const w of K.waves) if (w.on) tickWave(game, w, dt, now);
}
export function liveKiCharged(game) { const K = game?.kiCharge; let n = 0; if (!K) return 0; for (const b of K.blasts) if (b.on) n++; for (const b of K.beams) if (b.on) n++; for (const w of K.waves) if (w.on) n++; return n; }

// ---------------------------------------------------------------- presentation (both views' effects pass, combat-visuals.ts)
const RING = chargeRingSpec({ small: C.view.ring.small, medium: C.view.ring.medium, full: C.view.ring.full, track: C.view.ring.track });
const P = { x: 0, y: 0 }, pt = (x, y) => { P.x = x; P.y = y; return P; };
// The charge ring at her feet (combat-visuals.ts drawChargeRings, over every effect): the tap's part, then short, medium, full.
export function drawKiRing(ctx, game, toScreen, s, t) {
  const H = game?.kiCharge?.hold, p = game?.player; if (!H?.on || !p || !(p.hp > 0) || !(H.elapsed > H.grace)) return;
  const [x, y] = toScreen(pt(p.x + .5, p.y + .45)), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), W = ladderWindow(H.full, H.full + C.overdraw, H.k, typeof game.chargeWindow === "function" ? game.chargeWindow() : 1);
  RING.tap = H.short; RING.small = H.medium; RING.full = H.full; RING.max = H.full + C.overdraw; RING.held = H.elapsed - H.grace; RING.lo = W.lo; RING.hi = W.hi; RING.flash = 0;
  ctx.save(); try { drawChargeRing(ctx, x, y, s * CHARGE_RING.look.radius, RING, still, t); } finally { ctx.restore(); }
}
function orb(ctx, x, y, r, V, glow) { ctx.globalAlpha = .35 * glow; ctx.fillStyle = V.ki; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = V.kiCore; ctx.beginPath(); ctx.arc(x, y, r * .6, 0, 7); ctx.fill(); ctx.strokeStyle = V.ki; ctx.lineWidth = Math.max(2, r * .11); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
// The woven blasts (a short trail along their curve), the beam with its orbiters, and the shockwave's ring. Reduced motion and
// safe mode: no trails, no pulse, the ring drawn once at its reach and fading; the low quality tier: shorter trails.
export function drawKiCharge(ctx, game, toScreen, s, t) {
  const K = game?.kiCharge; if (!K) return 0;
  const V = C.view, pr = game.presentation || {}, still = !!(pr.reduceMotion || pr.safeMode), trail = still ? 0 : pr.effectiveQuality === "low" ? V.trailLow : V.trail, r = s * C.blastRadius;
  let drawn = 0; ctx.save(); try {
    for (const w of K.waves) { if (!w.on) continue; drawn++; const k = 1 - Math.min(1, w.age / C.shockwave.life), [x, y] = toScreen(pt(w.x, w.y)), R = (still ? C.shockwave.radius : Math.max(.2, w.r)) * s;
      if (!still) { ctx.globalAlpha = .22 * k; ctx.fillStyle = V.ki; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); }
      ctx.globalAlpha = .9 * (still ? .6 * k + .2 : k); ctx.strokeStyle = V.kiCore; ctx.lineWidth = Math.max(2, s * .12 * (still ? .6 : k + .3)); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
      if (!still) { ctx.strokeStyle = V.ki; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.arc(x, y, R * .82, 0, 7); ctx.stroke(); } }
    for (const B of K.beams) { if (!B.on) continue; drawn++; const back = Math.max(0, B.s - C.beam.length), [ax, ay] = toScreen(pt(B.ox + B.dx * back, B.oy + B.dy * back)), [hx, hy] = toScreen(pt(B.ox + B.dx * B.s, B.oy + B.dy * B.s)), w = C.beam.width * s, pulse = still ? 1 : .85 + .15 * Math.sin(t * 30);
      ctx.lineCap = "round"; ctx.globalAlpha = .35; ctx.strokeStyle = V.beam; ctx.lineWidth = w * 1.4 * pulse; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.globalAlpha = .9; ctx.strokeStyle = V.ki; ctx.lineWidth = w * .75; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = V.kiCore; ctx.lineWidth = w * .3; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy); ctx.stroke();
      orb(ctx, hx, hy, w * .62, V, pulse); }
    for (const b of K.blasts) { if (!b.on) continue; drawn++; const [x, y] = toScreen(b);
      if (trail > 0 && b.kind === "weave" && b.s > .05) { ctx.lineCap = "round"; ctx.strokeStyle = V.ki; ctx.lineWidth = Math.max(2, r * .5); ctx.globalAlpha = .3; ctx.beginPath(); // the curve behind it, a few points
        for (let i = 0; i <= trail; i++) { const q = Math.max(0, b.s - i * .35), off = weaveOffset(q, Math.round(b.ph), b.n), [tx, ty] = toScreen(pt(b.ox + b.dx * q - b.dy * off, b.oy + b.dy * q + b.dx * off)); if (i) ctx.lineTo(tx, ty); else ctx.moveTo(tx, ty); }
        ctx.stroke(); }
      orb(ctx, x, y, r * (b.kind === "orbit" ? .85 : 1), V, 1); }
  } finally { ctx.restore(); }
  return drawn;
}
