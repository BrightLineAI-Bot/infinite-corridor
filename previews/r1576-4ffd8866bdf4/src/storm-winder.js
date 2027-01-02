// The Storm Winder (Tim, 2026-11-30): a Might + Focus tool, a round Viking-style shield (iron-rimmed planks, an iron boss) with a
// storm wound into it, carried on the arm; every use is a throw of it (STORM_WINDER.throw: presentation only). This
// module holds its numbers, its rare finds (one at every Infinite tier, through sky-hammer.js?v=r1576-4ffd8866bdf4's tiered-find helpers), the
// portals' fixed pool, the hold's teleport, Mystical Armor and the drawings; game.ts calls it.
//
// TAP (STORM_WINDER.tap): a short-lived portal snaps open under a foe: the locked target, else the nearest foe within `range`
// not already under a portal (with every foe near under one, the nearest; with none, on the ground `empty` tiles ahead). It
// bursts `burstAt` s after it opens (magic, `share` of the tool's power on every foe within `radius`) and closes `life` s after
// opening. Repeated taps open portals under different foes; at most `cap` tap portals at once (a fifth closes the oldest). The
// tool's cadence is `cooldown` s.
//
// THE ATLAS STONE (Tim, 2026-12-29; atlas-stone.ts ATLAS.rehit): with the stone out, a tap whose throw crosses it, or a tap aimed
// on it, strikes it on (game.ts winderStone): the stone rolls a fresh pass at the shield's target, the shield clacks off it and
// comes home, and the tap's portal opens where it would have as ever (Tim, 2026-12-29); its cooldown is spent as ever. The
// hold's teleport never strikes the stone.
//
// HOLD (STORM_WINDER.hold): held past `hold` s, the Wayfarer teleports to her target (the locked target, else the nearest foe
// within `reach`): a targeted strike, never a free dash (no foe: nothing happens and nothing is spent; it never replaces the
// dodge, and it is not Shadow Boxing's carry). She lands `stop` tiles short of the foe's body on the side she came from, by Rift
// Step's rules (game.ts blinkFooting, blinkInProp, blinkPathClear, landBlink: never into a wall, a solid prop, lethal ground or
// forbidden air, never up a ledge; walls on the way turn it), on the nearest standable point of a ring round the foe (`ring`
// steps of `angles` points). She is untouchable for `guardMs`. Her arrival bursts (physical, `arrive.share` of the tool's
// power within `arrive.radius`; a foe that holds its ground is never knocked), and a lasting portal is left under the foe
// (`portal`: magic damage over time, `share` a tick every `tick` s within `radius`, for `life` s; one at a time). Then the hold
// waits `cooldown` s. Not in the robot or power suit, on the drone, a mount, a boat, the Strider Rig, gliding, swimming or diving
// (game.ts winderBlinkBlocked), as every blink.
//
// AWAKENED (Mystical Armor, STORM_WINDER.armor): every teleport through a portal (the hold) clads the Wayfarer in Mystical
// Armor: +`damage` attack damage for `life` s, refreshed on each pass (game.ts armorGlyphBonus reads mysticArmorBonus). It shows
// on her (a storm-lit mantle) and on the HUD's buff line.
//
// Save (additive at schema 14; ensureStormWinder, called by types.ts freshSave and migrateSave): save.stormWinder =
//   { v: 1, finds: [{ t, i, rx, ry, state, x?, y? }] } (one a tier, as the Sky Crash's). Exact resume (playerRuntime.stormWinder):
//   the hold's cooldown, Mystical Armor's time left and a lasting portal in its area; tap portals, flashes and a hold under way are dropped.
// Bounds: the portals and the flashes are fixed pools made once per Game and reused; no per-frame allocation.
import { registerTierFind, ensureTierFinds, layTierFinds, tierFindScent, openTierFind, chooseTierFinds, liftedView, liftedRecord } from "./sky-hammer.js?v=r1576-4ffd8866bdf4";
import { relicStatusDamage, relicStatusDuration, RELIC_STATUS_STRETCH_MAX } from "./relic-armor.js?v=r1576-4ffd8866bdf4"; // the Timemaster's Garb: the lasting portal

export const STORM_WINDER = Object.freeze({
  name: "Storm Winder", key: "secondary-storm-winder", property: "storm",
  text: "A round shield of iron-rimmed planks with a storm wound into its boss. Tap to hurl it at a foe: a portal tears open where it strikes and the shield flies back to your arm. Hold to throw it and step through the portal after it.",
  damage: 12, // items.ts RANGED_WEAPONS["secondary-storm-winder"].damage: the base of the tool's power
  tap: Object.freeze({ range: 7.5, empty: 3, radius: 1.1, share: 2.2, burstAt: .1, life: 1.3, cooldown: .55, cap: 6, stun: .15 }), // `life` past two taps' cadence: rapid taps keep two or three open, each under its own foe
  tapSlowLife: true, // (tool balance pass, 2026-12-04): a tap portal stays open `tap.life` × the tool's cooldown scale when that is above 1 (a Heavy glyph)
  // (a Heavy glyph: 1.25), never shorter. An open portal marks its foe (tapTarget seeks one not under a portal), so at Heavy's
  // slower cadence the same two or three stay open and taps still spread over a pack; before, only two were open, the taps
  // alternated between the same two foes and a packed group took ×0.64 (the 30 s survey), where one foe took ×1.11.
  hold: Object.freeze({ hold: .35, reach: 7.5, stop: .55, ring: .3, rings: 4, angles: 16, guardMs: 260, cooldown: 7 }),
  arrive: Object.freeze({ radius: 1.5, share: 3, stun: .35, knock: .35 }),
  portal: Object.freeze({ radius: 1.3, share: .6, tick: .5, life: 4 }),
  armor: Object.freeze({ damage: .25, life: 5 }),
  pools: Object.freeze({ portals: 7, flashes: 6, throws: 4 }), // portals: `tap.cap` and the one lasting portal
  // Echo glyphs (Tim, 2026-11-30): each Echo glyph in the tool opens one more portal a tap (up to `max`), under another foe near
  // (the same one when it stands alone), each at `shares` of the tap's burst. Within `tap.cap` (raised 4 -> 6 for them).
  echo: Object.freeze({ max: 2, shares: Object.freeze([.6, .4]) }),
  // The throw (Tim, 2026-11-30: "it looks like throwing the shield"): presentation only, the shield hurled from her to where the
  // portal opens (`out` s: the tap portal's `burstAt`, so it strikes as the portal bursts) and flying back to her arm (`back` s),
  // spinning `spin` turns a second, arcing `lift` tiles high at the middle (Standard View). A fixed pool of `pools.throws`; while
  // one is out the carried shield is not drawn on her arm.
  throw: Object.freeze({ out: .1, back: .32, spin: 3.5, lift: .35, radius: .26 }),
  // The throw's pose (the visual passes, 2026-12-02; presentation only, sampleShieldThrow): while the press is held the shield
  // arm is drawn back across her body (`cock`, full by `cockS` s of the hold; a hold winds it deeper); then on the throw's own
  // clock (its age, s) the arm whips out to the `release` by `release`, carries through into the `follow` by `follow`, eases off
  // by `drop`, reaches out ahead to `catch` the shield from `catch` s before it lands, and the catch is absorbed over `absorb` s.
  // Reduced motion: the release held still, faded in and out (`reduced`).
  pose: Object.freeze({ cockS: .12, release: .045, follow: .2, drop: .27, catch: .12, absorb: .18, reduced: .6 }),
  item: Object.freeze({ tier: "epic", above: 2 }),
  look: Object.freeze({ wood: "#8a5a32", woodDark: "#5c3a1f", plank: "#3e2716", iron: "#8d929a", ironDark: "#4b4f56", brass: "#c9a24f", brassDark: "#6e5326", storm: "#5fb8ff", stormCore: "#e6f4ff", sigil: "#6cc0ff" /* the Watcher's sigil on the boss, in blue (Tim, 2026-11-30) */, violet: "#ffc93c" /* the portals' gold (the palette's: sky-hammer.ts STAR_PALETTE) */, deep: "#0e1a30", bolt: "#d8f4ff", mantle: "#ffc93c" /* Mystical Armor: golden */, gold: "#ffc93c", goldCore: "#fff1b8", drawn: 1 }),
  messages: Object.freeze({ none: "No foe near enough to step through to.", blocked: "The portal will not hold here.", wait: (s) => `The Storm Winder is still winding (${s}s).`, path: "Something on the way turns the portal aside." }),
});
export const STORM_WINDER_FIND = Object.freeze({
  v: 1, key: "storm-winder-find:v1", kind: "stormCairn", tiers: 40,
  ring: Object.freeze({ min: 3, max: 9, perTier: 1, perTier2: 2, cap: 60 }), // at tier 0 inside every one-a-world find's ring (the nearest, the Infector hive, starts at 10)
  tries: 48, scent: 1, away: 5, edge: 2,
  name: "A storm-struck cairn", opened: "A scorched cairn", action: "Take the Storm Winder from the cairn", drawn: 1.2,
  scentText: (way) => `Ozone on the wind and a far roll of thunder with no cloud to make it: something winds a storm to the ${way}, a section off.`,
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export const isStormWinder = (item) => !!item && (item.id === STORM_WINDER.key || item.name === STORM_WINDER.name || String(item.id || "").startsWith(`${STORM_WINDER.key}-`));

// ---------------------------------------------------------------- the save, the item and the finds
export const ensureStormWinder = (save) => ensureTierFinds(save, "stormWinder", STORM_WINDER_FIND);
export function stormWinderItem(save, t = 0) {
  const T = STORM_WINDER.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above;
  return { id: `${STORM_WINDER.key}-t${Math.max(0, Math.floor(Number(t) || 0))}`, name: STORM_WINDER.name, slot: "secondary", power, basePower: power, upgradeRank: 0, property: STORM_WINDER.property, tier: T.tier, affixes: [] };
}
export const layStormWinderFinds = (map, save, tier, rx, ry, firstSeen) => layTierFinds(map, save, "stormWinder", STORM_WINDER_FIND, tier, rx, ry, firstSeen);
export const chooseStormWinderFinds = (save, tier) => chooseTierFinds(save, "stormWinder", STORM_WINDER_FIND, tier);
export const stormWinderScent = (save, rx, ry) => tierFindScent(save, "stormWinder", STORM_WINDER_FIND, rx, ry);
export const openStormCairn = (save, o, store) => openTierFind(save, "stormWinder", STORM_WINDER_FIND, o, stormWinderItem, store,
  (t) => `A storm-struck cairn: a round shield leans on it, a little storm still turning in its iron boss (Infinite tier ${t}). The ${STORM_WINDER.name} is in your pack.`);

// ---------------------------------------------------------------- Mystical Armor (read by game.ts armorGlyphBonus)
const ARMOR = new WeakMap(), ARMOR_BONUS = Object.freeze({ attackDamage: STORM_WINDER.armor.damage });
export const mysticArmorBonus = (save) => (save && typeof save === "object" ? ARMOR.get(save) || null : null);
function setArmor(game, on) { if (!game?.save) return; if (on) ARMOR.set(game.save, ARMOR_BONUS); else ARMOR.delete(game.save); }
export const mysticArmorLeft = (game) => Math.max(0, Number(game?.stormWinder?.armor) || 0);

// ---------------------------------------------------------------- the pools (runtime, game.stormWinder)
// `view`: the record's Close View capture (sky-hammer.ts liftedView), made once with the pool; never saved.
const freshPortal = () => liftedRecord({ on: false, seq: 0, kind: "tap", x: 0, y: 0, age: 0, life: 0, burst: false, tick: 0, power: 0, foe: null });
const freshFlash = () => ({ life: 0, max: 1, kind: "", x: 0, y: 0, x0: 0, y0: 0, r: 0 });
const freshThrow = () => liftedRecord({ on: false, seq: 0, x0: 0, y0: 0, x1: 0, y1: 0, age: 0, teleport: false }, (c, q, v, unit) => drawShieldBody(c, v.x * unit, (v.y - v.lift) * unit, unit * STORM_WINDER.throw.radius, .55, 0, 0, v.t, true)); // its card, if no model slot is free: the shield upright
export function createWinderPools(where = "") {
  return { where, seq: 0, cdUntil: 0, armor: 0, aim: { x: 1, y: 0 }, caught: 1 /* s since the shield came home (the catch's pose) */, mantle: liftedRecord({}),
    hold: { on: false, held: 0, action: "tool" },
    portals: Array.from({ length: STORM_WINDER.pools.portals }, freshPortal), throws: Array.from({ length: STORM_WINDER.pools.throws }, freshThrow), flashes: Array.from({ length: STORM_WINDER.pools.flashes }, freshFlash) };
}
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
export const winderPools = (game) => (game.stormWinder ||= createWinderPools(whereOf(game)));
export const portalsLive = (game, kind = null) => { let n = 0; for (const q of game?.stormWinder?.portals || []) if (q.on && (!kind || q.kind === kind)) n++; return n; };
export function clearStormWinder(game, all = false) {
  const K = game?.stormWinder; if (!K) return;
  for (const q of K.portals) { q.on = false; q.foe = null; } for (const f of K.flashes) f.life = 0; for (const q of K.throws) q.on = false; K.hold.on = false; K.hold.held = 0;
  if (all) { K.armor = 0; setArmor(game, false); }
}
// A thrown shield (presentation): the oldest gives way when all are out.
function throwShield(K, x0, y0, x1, y1, teleport) { let q = null; for (const o of K.throws) { if (!o.on) { q = o; break; } if (!q || o.seq < q.seq) q = o; } K.seq = (K.seq + 1) % 1e9; Object.assign(q, { on: true, seq: K.seq, x0, y0, x1, y1, age: 0, teleport }); }
export const shieldOut = (game) => { for (const q of game?.stormWinder?.throws || []) if (q.on) return true; return false; };
export const throwsLive = (game) => { let n = 0; for (const q of game?.stormWinder?.throws || []) if (q.on) n++; return n; };
// Where a thrown shield is (tiles) and how high (tiles, 0..lift), into `out` {x, y, z, spin}; the way home ends at (hx, hy). No allocation.
export function thrownShieldAt(q, hx, hy, out, at = q.age) { // `at`: its age then (s; a trail looks back along it)
  const S = STORM_WINDER.throw, age = Math.max(0, at), going = age < S.out, u = going ? age / S.out : Math.min(1, (age - S.out) / S.back), ax = going ? q.x0 : q.x1, ay = going ? q.y0 : q.y1, bx = going ? q.x1 : hx, by = going ? q.y1 : hy;
  out.x = ax + (bx - ax) * u; out.y = ay + (by - ay) * u; out.z = S.lift * 4 * u * (1 - u) + .35; out.spin = age * S.spin * Math.PI * 2; return out;
}
// Seconds before the hold's teleport is ready (0: ready).
export const winderCooldownLeft = (game, now) => Math.max(0, ((Number(game?.stormWinder?.cdUntil) || 0) - now) / 1000);
// The HUD's tool label: the hold's wait while it winds, else the tap portals out.
export const winderLabel = (game, now = game?.lastUpdateNow || 0) => {
  if (!isStormWinder(game?.save?.equipment?.secondary)) return null; const cd = winderCooldownLeft(game, now);
  return cd > 0 ? `⟲${Math.ceil(cd)}s` : `${portalsLive(game, "tap")}/${STORM_WINDER.tap.cap}`;
};

const foeOk = (game, e) => !!e && !e.dead && !e.untargetable && !e.hidden && Number(e.hp) > 0 && (typeof game.winderBelow === "function" && game.winderBelow() ? game.atlasFoeOk(e) /* under Mire Walk: the clack's target, as the stone's foes */ : typeof game.miteFoeOk !== "function" || game.miteFoeOk(e));
const pad = (e) => Math.max(0, (Math.max(.28, Number(e?.bodyRadius) || .38)) - .38);
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
function oldest(list, live) { let o = list[0]; for (const q of list) { if (!live(q)) return q; if (q.seq < o.seq) o = q; } return o; }
function flash(K, kind, x, y, r, life, x0 = x, y0 = y) { const f = K.flashes.reduce((a, q) => (q.life < a.life ? q : a)); f.kind = kind; f.x = x; f.y = y; f.x0 = x0; f.y0 = y0; f.r = r; f.life = life; f.max = life; }
const underPortal = (K, e) => { for (const q of K.portals) if (q.on && q.foe === e) return true; return false; };
const lockOf = (game) => { const t = typeof game.reachLock === "function" ? game.reachLock() : null; return foeOk(game, t) ? t : null; };
// The tap's foe: the lock (within range), else the nearest within range not under a portal, else the nearest within range.
export function tapTarget(game, extra = false) { // `extra`: an Echo glyph's portal, which seeks another foe rather than the lock
  const K = winderPools(game), p = game.player, R = STORM_WINDER.tap.range, cx = p.x + .5, cy = p.y + .45, lock = extra ? null : lockOf(game);
  if (lock && Math.hypot(fx(lock) - cx, fy(lock) - cy) <= R + bodyR(lock)) return lock;
  let best = null, bd = Infinity, any = null, ad = Infinity;
  for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const d = Math.hypot(fx(e) - cx, fy(e) - cy); if (d > R + bodyR(e)) continue; if (d < ad) { ad = d; any = e; } if (!underPortal(K, e) && d < bd) { bd = d; best = e; } }
  return best || any;
}
// The hold's foe: the lock (within reach), else the nearest within reach.
export function holdTarget(game) {
  const p = game.player, R = STORM_WINDER.hold.reach, cx = p.x + .5, cy = p.y + .45, lock = lockOf(game);
  if (lock && Math.hypot(fx(lock) - cx, fy(lock) - cy) <= R + bodyR(lock)) return lock;
  let best = null, bd = Infinity; for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const d = Math.hypot(fx(e) - cx, fy(e) - cy); if (d <= R + bodyR(e) && d < bd) { bd = d; best = e; } }
  return best;
}
function openPortal(game, kind, x, y, foe, power, pace = 1) { // `pace`: the tool's cooldown scale when a tap opens it (STORM_WINDER.tapSlowLife)
  const K = winderPools(game), T = STORM_WINDER.tap; let q;
  if (kind === "tap") { let n = 0; for (const o of K.portals) if (o.on && o.kind === "tap") n++; q = null;
    if (n >= T.cap) { for (const o of K.portals) if (o.on && o.kind === "tap" && (!q || o.seq < q.seq)) q = o; } // the cap: the oldest tap portal closes
    else for (const o of K.portals) if (!o.on) { q = o; break; } }
  else { for (const o of K.portals) if (o.on && o.kind === "lasting") { q = o; break; } if (!q) for (const o of K.portals) if (!o.on) { q = o; break; } if (!q) q = oldest(K.portals, (o) => o.on); } // one lasting portal: a new one replaces it
  K.seq = (K.seq + 1) % 1e9;
  Object.assign(q, { on: true, seq: K.seq, kind, x, y, age: 0, life: kind === "tap" ? T.life * (STORM_WINDER.tapSlowLife ? Math.max(1, Number(pace) || 1) : 1) : STORM_WINDER.portal.life * relicStatusDuration(game.save) /* the Timemaster's Garb: a lasting portal is a ground field, stretched once as it opens */, burst: false, tick: STORM_WINDER.portal.tick * .5, power: Math.max(0, Number(power) || 0), foe: foe || null });
  return q;
}
function burst(game, x, y, r, amount, now, stun, knock, physical) {
  let n = 0; for (const e of game.enemies || []) { if (!foeOk(game, e) || Math.hypot(fx(e) - x, fy(e) - y) > r + pad(e)) continue; if (typeof game.winderBlow === "function") game.winderBlow(e, amount, now, stun, x, y, knock, true, physical); n++; }
  return n;
}

// ---------------------------------------------------------------- the press
// game.ts fireSecondary with the Storm Winder in hand. `action`: the held button (null: a tap only). True: taken.
export function winderPress(game, now, dir, action = null) {
  const K = winderPools(game); if (K.where !== whereOf(game)) { clearStormWinder(game); K.where = whereOf(game); }
  K.aim.x = Number(dir?.x ?? game.save?.lastAim?.x) || 0; K.aim.y = Number(dir?.y ?? game.save?.lastAim?.y) || 0;
  if (action) { if (K.hold.on) return false; K.hold.on = true; K.hold.held = 0; K.hold.action = action; return true; }
  return tap(game, now);
}
export function tap(game, now) {
  const K = winderPools(game), T = STORM_WINDER.tap; if (now < (game.toolReadyAt || 0)) return false;
  const pace = typeof game.toolCooldownScale === "function" ? game.toolCooldownScale() : 1; game.toolReadyAt = now + T.cooldown * 1000 * pace;
  const p = game.player, foe = tapTarget(game), m = Math.hypot(K.aim.x, K.aim.y) || 1, power = typeof game.winderPower === "function" ? game.winderPower() : STORM_WINDER.damage;
  let x = p.x + .5 + K.aim.x / m * T.empty, y = p.y + .45 + K.aim.y / m * T.empty;
  if (foe) { x = fx(foe); y = fy(foe); } else if (typeof game.artOpen === "function" && !game.artOpen(x, y)) { x = p.x + .5 + K.aim.x / m; y = p.y + .45 + K.aim.y / m; }
  const st = typeof game.winderStone === "function" ? game.winderStone(now, p.x + .5, p.y + .45, x, y, foe) : null; // the Atlas Stone out: a throw that crosses it, or a tap on it, knocks it on (atlas-stone.ts ATLAS.rehit)
  if (typeof game.winderBelow === "function" && game.winderBelow()) { // under Mire Walk (game.ts winderBelow, Tim 2026-12-30): only the clack. No portal, no Echo portals: a throw that misses the stone deals nothing
    throwShield(K, p.x + .5, p.y + .45, st ? st.x : x, st ? st.y : y, false);
    const m2 = Math.hypot(K.aim.x, K.aim.y) || 1, d0 = { x: K.aim.x / m2, y: K.aim.y / m2 }; if (game.save) game.save.lastAim = d0;
    if (typeof game.winderUsed === "function") game.winderUsed(now, d0);
    return true;
  }
  openPortal(game, "tap", x, y, foe, power * T.share, pace); throwShield(K, p.x + .5, p.y + .45, st ? st.x : x, st ? st.y : y, false); // the shield hurled to where the portal opens (off the stone, it clacks there; the portal still opens: Tim, 2026-12-29)
  if (foe) { const E = STORM_WINDER.echo, n = Math.min(E.max, Math.max(0, Math.floor(Number(typeof game.winderEchoes === "function" ? game.winderEchoes() : 0) || 0)));
    for (let i = 0; i < n; i++) { const e = tapTarget(game, true) || foe; openPortal(game, "tap", fx(e), fy(e), e, power * T.share * E.shares[Math.min(i, E.shares.length - 1)], pace); } } // Echo glyphs: more portals, under other foes
  const d = foe ? { x: x - p.x - .5, y: y - p.y - .45 } : { x: K.aim.x / m, y: K.aim.y / m }, dm = Math.hypot(d.x, d.y) || 1; d.x /= dm; d.y /= dm;
  if (game.save) game.save.lastAim = d;
  if (typeof game.winderUsed === "function") game.winderUsed(now, d);
  return true;
}
// The hold's teleport. { ok, why? }: "cooldown", "blocked", "none" (no foe), "footing", "path". Nothing is spent unless ok.
export function winderTeleport(game, now) {
  const K = winderPools(game), H = STORM_WINDER.hold, p = game.player, M = STORM_WINDER.messages;
  if (now < K.cdUntil) { game.message = M.wait(Math.ceil((K.cdUntil - now) / 1000)); return { ok: false, why: "cooldown" }; }
  if (typeof game.winderBlinkBlocked === "function" && game.winderBlinkBlocked(now)) { game.message = M.blocked; return { ok: false, why: "blocked" }; }
  const foe = holdTarget(game); if (!foe) { game.message = M.none; return { ok: false, why: "none" }; }
  const fromLevel = typeof game.playerLevel === "function" ? Number(game.playerLevel(true)) || 0 : 0, /* not from a compass spire */ ox = p.x + .5, oy = p.y + .45, ex = fx(foe), ey = fy(foe);
  const base = Math.atan2(oy - ey, ox - ex); let best = null, why = "footing";
  for (let r = 0; r < H.rings && !best; r++) {
    const R = bodyR(foe) + H.stop + r * H.ring; let bd = Infinity;
    for (let k = 0; k < H.angles; k++) {
      const a = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI * 2 / H.angles, cx = ex + Math.cos(a) * R, cy = ey + Math.sin(a) * R, tx = cx - .5, ty = cy - .45;
      if (typeof game.blinkInProp === "function" && game.blinkInProp(tx, ty)) continue;
      const footing = typeof game.blinkFooting === "function" ? game.blinkFooting(tx, ty, fromLevel, 0) : { level: fromLevel, deck: null }; if (!footing) continue;
      if (typeof game.blinkPathClear === "function" && !game.blinkPathClear(p.x, p.y, tx, ty, 64, Math.max(fromLevel, footing.level))) { why = "path"; continue; }
      const d = Math.hypot(cx - ox, cy - oy); if (d < bd) { bd = d; best = { x: tx, y: ty, footing }; }
    }
  }
  if (!best) { game.message = why === "path" ? M.path : M.blocked; return { ok: false, why }; }
  const fromX = p.x, fromY = p.y; p.x = best.x; p.y = best.y;
  p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, now + H.guardMs);
  if (typeof game.landBlink === "function") game.landBlink(best.footing, fromLevel, now);
  const dx = ex - (p.x + .5), dy = ey - (p.y + .45), dm = Math.hypot(dx, dy) || 1; if (game.save) game.save.lastAim = { x: dx / dm, y: dy / dm };
  p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
  K.cdUntil = now + H.cooldown * 1000 * (typeof game.toolCooldownScale === "function" ? game.toolCooldownScale() : 1);
  const power = typeof game.winderPower === "function" ? game.winderPower() : STORM_WINDER.damage;
  throwShield(K, fromX + .5, fromY + .45, ex, ey, true); // thrown to the foe; she steps through after it
  flash(K, "vanish", fromX + .5, fromY + .45, .8, .4); flash(K, "streak", p.x + .5, p.y + .45, .3, .35, fromX + .5, fromY + .45); flash(K, "arrive", p.x + .5, p.y + .45, STORM_WINDER.arrive.radius, .45);
  openPortal(game, "lasting", ex, ey, foe, power * STORM_WINDER.portal.share);
  const A = STORM_WINDER.arrive; burst(game, p.x + .5, p.y + .45, A.radius, power * A.share, now, A.stun, A.knock, true);
  if (game.save?.equipment?.secondary?.awakened) { K.armor = STORM_WINDER.armor.life; setArmor(game, true); } // Mystical Armor, refreshed on each pass
  if (typeof game.winderUsed === "function") game.winderUsed(now, game.save?.lastAim || { x: 1, y: 0 }, true);
  if (typeof game.sync === "function") game.sync();
  return { ok: true, foe, x: p.x, y: p.y };
}

// ---------------------------------------------------------------- the frame
// Every frame (game.ts update). `held`: the hold's button is down. Everything on dt; nothing allocated.
export function tickStormWinder(game, dt, now, held = false) {
  const K = game.stormWinder; if (!K) return;
  const t = num(dt, 0, .25), where = whereOf(game);
  if (K.armor > 0) { K.armor = Math.max(0, K.armor - t); if (!(K.armor > 0)) setArmor(game, false); else if (!mysticArmorBonus(game.save)) setArmor(game, true); }
  if (K.where !== where) { clearStormWinder(game); K.where = where; return; }
  if (!(game.player?.hp > 0)) { clearStormWinder(game, true); return; }
  const H = K.hold;
  if (H.on) {
    if (!isStormWinder(game.save?.equipment?.secondary)) H.on = false;
    else if (held) { H.held += t; if (H.held >= STORM_WINDER.hold.hold) { H.on = false; winderTeleport(game, now); } }
    else { H.on = false; tap(game, now); }
  }
  for (const f of K.flashes) if (f.life > 0) f.life = Math.max(0, f.life - t);
  { const S = STORM_WINDER.throw; K.caught = Math.min(1, (Number(K.caught) || 0) + t); for (const q of K.throws) if (q.on && (q.age += t) >= S.out + S.back) { q.on = false; K.caught = 0; } } // the thrown shield, out and home (caught: the catch's pose)
  const T = STORM_WINDER.tap, P = STORM_WINDER.portal;
  for (const q of K.portals) {
    if (!q.on) continue;
    q.age += t;
    if (q.kind === "tap") { if (!q.burst && q.age >= T.burstAt) { q.burst = true; burst(game, q.x, q.y, T.radius, q.power, now, T.stun, 0, false); } }
    else { q.tick -= t; if (q.tick <= 0) { q.tick += P.tick; for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(fx(e) - q.x, fy(e) - q.y) <= P.radius + pad(e) && typeof game.winderBlow === "function") game.winderBlow(e, q.power * relicStatusDamage(game.save) /* the Garb: a ground field's damage over time */, now, 0, q.x, q.y, 0, false, false); } }
    if (q.age >= q.life) { q.on = false; q.foe = null; }
  }
}

// ---------------------------------------------------------------- exact resume (playerRuntime.stormWinder)
export function savedStormWinder(game, now) {
  const K = game?.stormWinder; if (!K) return null;
  const cd = Math.max(0, (Number(K.cdUntil) || 0) - now), lasting = K.portals.find((q) => q.on && q.kind === "lasting");
  if (!(cd > 0) && !(K.armor > 0) && !lasting) return null;
  return { v: 1, where: K.where, cd: Math.round(cd), armor: Math.round(K.armor * 1000) / 1000, portal: lasting ? { x: lasting.x, y: lasting.y, age: lasting.age, tick: lasting.tick, power: lasting.power } : null };
}
export function restoreStormWinder(game, r, now = 0) {
  if (!plain(r) && !game.stormWinder) return false;
  const K = winderPools(game); clearStormWinder(game, true); K.where = whereOf(game); K.cdUntil = 0;
  if (!plain(r) || r.v !== 1 || !(game.player?.hp > 0)) return false;
  K.cdUntil = now + num(r.cd, 0, STORM_WINDER.hold.cooldown * 1000); K.armor = num(r.armor, 0, STORM_WINDER.armor.life); if (K.armor > 0) setArmor(game, true);
  const q = r.portal; if (r.where === K.where && plain(q) && Number.isFinite(q.x) && Number.isFinite(q.y)) { const age = num(q.age, 0, STORM_WINDER.portal.life * RELIC_STATUS_STRETCH_MAX); if (age < STORM_WINDER.portal.life * relicStatusDuration(game.save)) { const o = openPortal(game, "lasting", q.x, q.y, null, num(q.power, 0, 1e7)); o.age = age; o.tick = num(q.tick, 0, STORM_WINDER.portal.tick); } }
  return true;
}

// ---------------------------------------------------------------- presentation
const PT = { x: 0, y: 0 }, SH = { x: 0, y: 0, z: 0, spin: 0 }, SH2 = { x: 0, y: 0, z: 0, spin: 0 };
// Close View: the thrown shield flies `flight` tiles over the floor beside its arc (her chest's height); Standard View's streak
// looks back `trail` s along the flight; Mystical Armor's bands turn `mantleSpin` rad a second; Close View brings the shield home
// `hand` tiles to her right of her middle, to the hand that catches it.
export const STORM_WINDER_VIEW = Object.freeze({ flight: .55, trail: .05, mantleSpin: 1.6, hand: .22 });
// The throw's pose now (STORM_WINDER.pose; both views read it: close-view-hero.ts shieldThrowPose, drawStormWinderStd): the
// share of each key pose, `cock` (drawn back across her body), `release` (flung out at the foe), `follow` (carried through) and
// `catch` (reached out ahead for it coming home), summing to at most 1 (the rest is the carry); `aim` the throw's heading
// (radians, world). Into `out`; no allocation. Pure over the pools.
const smooth = (u) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
export function sampleShieldThrow(game, out, still = false) {
  out.cock = out.release = out.follow = out.catch = 0; out.weight = 0; out.aim = Number.isFinite(out.aim) ? out.aim : 0;
  const K = game?.stormWinder, P = STORM_WINDER.pose, T = STORM_WINDER.throw; if (!K) return out;
  let q = null; for (const o of K.throws) if (o.on && (!q || o.seq > q.seq)) q = o;
  if (q) { const a = q.age; out.aim = Math.atan2(q.y1 - q.y0, q.x1 - q.x0);
    if (still) { out.release = P.reduced * Math.min(1, a / .06, (T.out + T.back - a) / .08); }
    else if (a < P.release) { const u = smooth(a / P.release); out.cock = 1 - u; out.release = u; }
    else if (a < P.follow) { const u = smooth((a - P.release) / (P.follow - P.release)); out.release = 1 - u; out.follow = u; }
    else { const land = T.out + T.back, c = smooth((a - (land - P.catch)) / P.catch); out.follow = (1 - smooth((a - P.follow) / (P.drop - P.follow))) * (1 - c); out.catch = c; } }
  else if (K.hold?.on) { const k = smooth(K.hold.held / P.cockS); if (still) out.release = 0; else out.cock = k; const m = Math.hypot(K.aim.x, K.aim.y); if (m > 1e-6) out.aim = Math.atan2(K.aim.y, K.aim.x); }
  else if (K.caught < P.absorb && !still) out.catch = 1 - smooth(K.caught / P.absorb);
  out.weight = out.cock + out.release + out.follow + out.catch; return out;
}
const STD_POSE = { cock: 0, release: 0, follow: 0, catch: 0, weight: 0, aim: 0 };
// A portal on the ground at (x, y) pixels, radius R: a dark eye, a swirl of storm-light arms round it, a brass-lit rim. `open`
// (0..1) grows it in and out; `spin` turns the arms (held still under reduced motion).
export function drawPortalBody(ctx, x, y, R, open = 1, spin = 0, lasting = false, low = false, lifted = false) { // `lifted`: Close View stands its rim and arms up (the model); the floor keeps the dark eye and its glow
  const L = STORM_WINDER.look, r = R * Math.max(0, Math.min(1, open)); if (!(r > .5)) return;
  ctx.save();
  ctx.globalAlpha = .28; ctx.fillStyle = L.violet; ctx.beginPath(); ctx.ellipse(x, y, r * 1.18, r * .7, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = .9; ctx.fillStyle = L.deep; ctx.beginPath(); ctx.ellipse(x, y, r * .8, r * .48, 0, 0, 7); ctx.fill();
  if (lifted) { ctx.fillStyle = L.goldCore; ctx.globalAlpha = .6; ctx.beginPath(); ctx.ellipse(x, y, r * .14, r * .09, 0, 0, 7); ctx.fill(); ctx.globalAlpha = .55; ctx.strokeStyle = L.storm; ctx.lineWidth = Math.max(1, r * .04); ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, 7); ctx.stroke(); ctx.restore(); return; } // its rim traced on the floor too (it reads if no model slot was free)
  ctx.lineCap = "round"; const arms = low ? 3 : lasting ? 6 : 4;
  for (let i = 0; i < arms; i++) { const a0 = spin + i * Math.PI * 2 / arms; ctx.strokeStyle = i % 2 ? L.storm : L.violet; ctx.globalAlpha = .9; ctx.lineWidth = Math.max(1.5, r * .09); ctx.beginPath();
    for (let k = 0; k <= 8; k++) { const u = k / 8, a = a0 + u * 2.2, rr = r * (.15 + .85 * u); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * .6; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.strokeStyle = L.storm; ctx.lineWidth = Math.max(1.5, r * .06); ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, 7); ctx.stroke(); // the blue rim
  ctx.fillStyle = L.goldCore; /* the gold heart */ ctx.globalAlpha = .8; ctx.beginPath(); ctx.ellipse(x, y, r * .12, r * .08, 0, 0, 7); ctx.fill();
  ctx.restore();
}
// A jagged bolt from (x0, y0) to (x1, y1) pixels (`seed` picks its kinks; `w` its width).
export function drawBolt(ctx, x0, y0, x1, y1, w, seed = 0) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  ctx.beginPath(); ctx.moveTo(x0, y0); for (let i = 1; i < 6; i++) { const u = i / 6, k = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453, j = (k - Math.floor(k) - .5) * L * .16; ctx.lineTo(x0 + dx * u + nx * j, y0 + dy * u + ny * j); } ctx.lineTo(x1, y1);
  ctx.lineWidth = w; ctx.stroke();
}
// The Watcher's sigil (landscape-render.ts watcherSigil), handed in by renderer.ts at load so this module never pulls in the
// landscape renderer (items.ts imports this one); until then the boss is drawn plain.
let SIGIL = null;
export const setShieldSigil = (fn) => { SIGIL = typeof fn === "function" ? fn : null; };
// The shield seen face-on at (x, y) pixels, radius r: planks with dark seams, an iron rim with rivets, the iron boss with the storm
// turning in it; `squash` (0..1] flattens it (a spinning throw, an edge-on carry); `glow` (0..1) Mystical Armor's storm light on
// the rim. No allocation beyond the path.
export function drawShieldBody(ctx, x, y, r, squash = 1, rot = 0, glow = 0, t = 0, still = false) {
  const L = STORM_WINDER.look, q = Math.max(.15, Math.min(1, squash));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, q);
  if (glow > 0) { ctx.globalAlpha = .35 * glow; ctx.fillStyle = L.storm; ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.fillStyle = L.wood; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.fillStyle = L.woodDark; ctx.fillRect(-r, -r * .2, r * 2, r * .4); // the painted band across its planks
  ctx.strokeStyle = L.plank; ctx.lineWidth = Math.max(1, r * .05); ctx.beginPath(); for (const k of [-.6, -.2, .2, .6]) { const h = Math.sqrt(1 - k * k) * r; ctx.moveTo(k * r, -h); ctx.lineTo(k * r, h); } ctx.stroke(); // plank seams
  ctx.strokeStyle = glow > 0 ? L.gold : L.iron; ctx.lineWidth = Math.max(1.5, r * .16); ctx.beginPath(); ctx.arc(0, 0, r * .93, 0, 7); ctx.stroke(); // the iron rim (gold inside the blue glow under Mystical Armor: a blue-to-gold edge)
  ctx.fillStyle = L.ironDark; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.fillRect(Math.cos(a) * r * .93 - r * .04, Math.sin(a) * r * .93 - r * .04, r * .08, r * .08); } // rivets
  ctx.fillStyle = L.iron; ctx.beginPath(); ctx.arc(0, 0, r * .3, 0, 7); ctx.fill(); ctx.fillStyle = L.ironDark; ctx.beginPath(); ctx.arc(r * .05, r * .05, r * .22, 0, 7); ctx.fill(); // the boss
  { // the inlay (Tim, 2026-12-02: "set into the boss and inlaid in the wood and iron, not a decal"): two channels cut along the
    // painted band, dark-lipped, the blue light down them; the sigil in a socket sunk into the boss, its lip lit below and shadowed
    // above, the light glowing up out of it onto the iron
    const breath = still ? .9 : .78 + .22 * Math.sin(t * 2.4); ctx.lineCap = "round";
    ctx.beginPath(); for (const k of [-1, 1]) { ctx.moveTo(k * r * .5, 0); ctx.lineTo(k * r * .86, 0); }
    ctx.strokeStyle = L.sigil; ctx.globalAlpha = .22 * breath; ctx.lineWidth = Math.max(2, r * .16); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.strokeStyle = "#24160c"; ctx.lineWidth = Math.max(1.5, r * .09); ctx.stroke(); ctx.strokeStyle = L.sigil; ctx.globalAlpha = .95 * breath; ctx.lineWidth = Math.max(1, r * .04); ctx.stroke(); ctx.globalAlpha = 1; }
  if (SIGIL) { ctx.fillStyle = L.ironDark; ctx.beginPath(); ctx.arc(0, 0, r * .46, 0, 7); ctx.fill(); ctx.strokeStyle = L.iron; ctx.lineWidth = Math.max(1, r * .05); ctx.stroke(); // the boss
    ctx.fillStyle = "#121419"; ctx.beginPath(); ctx.arc(0, 0, r * .37, 0, 7); ctx.fill(); // its socket
    ctx.lineWidth = Math.max(1, r * .045); ctx.strokeStyle = "#0a0b0e"; ctx.beginPath(); ctx.arc(0, 0, r * .37, Math.PI * .95, Math.PI * 1.95); ctx.stroke(); ctx.strokeStyle = "#b9bec6"; ctx.beginPath(); ctx.arc(0, 0, r * .37, -.05, Math.PI * .9); ctx.stroke(); // its lip: shadowed above, caught by the light below
    const breath = still ? .95 : .82 + .18 * Math.sin(t * 2.4); ctx.globalAlpha = .28 * breath; ctx.fillStyle = L.sigil; ctx.beginPath(); ctx.arc(0, 0, r * .3, 0, 7); ctx.fill(); ctx.globalAlpha = 1; // the light welling in it
    SIGIL(ctx, 0, -r * .06, r * .11, r * 1.2, breath, L.sigil); SIGIL(ctx, 0, -r * .06, r * .11, r * .5, .55 * breath, L.stormCore); } // the Watcher's sigil in blue, a hot core in its strokes
  else { ctx.strokeStyle = L.storm; ctx.lineWidth = Math.max(1, r * .06); const a0 = still ? 0 : t * 5; ctx.beginPath(); ctx.arc(0, 0, r * .16, a0, a0 + 3.6); ctx.stroke(); } // the storm in its boss
  if (glow > 0) { ctx.globalAlpha = glow; ctx.strokeStyle = L.goldCore; ctx.lineWidth = Math.max(1, r * .05); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (still ? 0 : t * 2) + i * 1.05; ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a + .25) * r * 1.12, Math.sin(a + .25) * r * 1.12); } ctx.stroke(); } // storm light along the rim
  ctx.restore();
}
// The shield carried (Standard View, renderer.ts): always, whenever it is the equipped tool, on the forearm at her side (the off
// arm while the primary is in hand: the caller passes the other facing), turned a little edge-on; not drawn while it is thrown
// (`out`). `glow`: Mystical Armor.
export function drawStormWinderStd(ctx, x, y, s, facing = "down", t = 0, still = false, out = false, glow = 0, game = null) {
  const side = facing === "left" || facing === "downOff" ? -1 : 1, up = facing === "up"; // "downOff": facing the viewer, on the off arm (the primary in the other hand)
  const P = game ? sampleShieldThrow(game, STD_POSE, still) : null;
  if (out) { if (P && P.release + P.follow > .05) drawThrowArm(ctx, x, y, s, side, P); return; } // the shield in the air: her empty arm flung after it
  // the pose (Standard View): drawn back across her body (cock), reached out ahead (catch), a small give on the catch
  const cock = P ? P.cock : 0, cat = P ? P.catch : 0, dx = side * s * (.3 - .5 * cock + .08 * cat), dy = s * (.08 - .14 * cock - .1 * cat);
  if (cock > .05 && !still) { ctx.save(); ctx.globalAlpha = .3 * cock; ctx.strokeStyle = STORM_WINDER.look.gold; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.arc(x + dx, y + dy, s * STORM_WINDER.throw.radius * 1.25, 0, 7); ctx.stroke(); ctx.restore(); } // the wind-up gathering in it
  drawShieldBody(ctx, x + dx, y + dy, s * STORM_WINDER.throw.radius, up ? .45 : .75 - .3 * cock, side * (.2 - .9 * cock), glow, t, still);
}
// The empty throwing arm (Standard View) flung out after the shield along the throw, then carried through.
function drawThrowArm(ctx, x, y, s, side, P) {
  const k = P.release + .6 * P.follow, a = P.aim + (P.follow > P.release ? -side * .5 * P.follow : 0), sx = x + side * s * .16, sy = y - s * .05, ex = sx + Math.cos(a) * s * .42 * k, ey = sy + Math.sin(a) * s * .3 * k;
  ctx.save(); ctx.lineCap = "round"; ctx.strokeStyle = "#00000066"; ctx.lineWidth = Math.max(3, s * .11); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = "#c69a74"; ctx.lineWidth = Math.max(2, s * .075); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.restore();
}
// The find in the world: a cairn of storm-blackened stones with the shield leaning on it and a little storm round it.
export function drawStormCairn(ctx, o, s, now = 0) {
  const L = STORM_WINDER.look, cx = (o.x + .5) * s, cy = (o.y + .62) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 380 + o.y);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(STORM_WINDER_FIND.drawn, STORM_WINDER_FIND.drawn); ctx.translate(-cx, -cy);
  ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .1, s * .38, s * .11, 0, 0, 7); ctx.fill();
  for (const [u, v, w, c] of [[-.18, 0, .16, "#3b3a44"], [.16, .02, .15, "#45434f"], [0, -.14, .14, "#34333c"], [-.06, -.27, .1, "#4c4a57"]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(cx + u * s, cy + v * s, w * s, w * s * .75, 0, 0, 7); ctx.fill(); }
  if (!open) { drawShieldBody(ctx, cx + s * .05, cy - s * .3, s * .26, .9, .15, 0, now / 1000, false); // the shield leaning on the stones
    ctx.strokeStyle = L.bolt; ctx.globalAlpha = .35 + .5 * pulse; drawBolt(ctx, cx, cy - s * .45, cx + s * .22, cy - s * 1.05, Math.max(1, s * .03), Math.floor(now / 160)); ctx.globalAlpha = 1; }
  ctx.restore();
}
// The portals, the teleport's flashes and Mystical Armor's mantle (Standard View; Close View's floor through the same pass).
// One pass over the fixed pools; no allocation. Reduced motion and safe mode hold the swirl and the mantle's flicker still.
export function drawStormWinder(ctx, game, toScreen, s, t, floor = null) { // `floor`: Close View lays this on its floor, so nothing is lifted
  const K = game.stormWinder; if (!K) return; const up = floor ? 0 : 1;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low", L = STORM_WINDER.look, p = game.player;
  ctx.save(); try {
    for (const q of K.portals) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), lasting = q.kind === "lasting", R = (lasting ? STORM_WINDER.portal.radius : STORM_WINDER.tap.radius) * s;
      const open = Math.min(1, q.age / .12, (q.life - q.age) / .18), spin = still ? q.seq : q.age * (lasting ? 3 : 7) + q.seq;
      const lifted = liftedView(floor, q, "stormPortal", q.x, q.y, 0, still ? q.seq : -spin, R / s * Math.max(.05, open), 1, t); // Close View: its rim and arms standing up off the floor
      drawPortalBody(ctx, x, y, R, open, spin, lasting, low, lifted);
      if (!lasting && q.burst && q.age < STORM_WINDER.tap.burstAt + .25) { const k = 1 - (q.age - STORM_WINDER.tap.burstAt) / .25; ctx.globalAlpha = .8 * k; ctx.strokeStyle = L.bolt; for (let i = 0; i < 4; i++) { const a = i * 1.57 + q.seq; drawBolt(ctx, x, y, x + Math.cos(a) * R * 1.1, y + Math.sin(a) * R * .66 - s * .4, Math.max(1.5, s * .04), q.seq + i); } ctx.globalAlpha = 1; } // the burst's bolts
      if (lasting && !still && !low && q.tick < .12) { ctx.globalAlpha = .7; ctx.strokeStyle = L.bolt; drawBolt(ctx, x, y - s * .9 * up - (floor ? s * .5 : 0), x, y, Math.max(1.5, s * .04), q.seq + Math.floor(q.age * 2)); ctx.globalAlpha = 1; } } // a tick's strike from above
    const aim = game.save?.lastAim, am = Math.hypot(Number(aim?.x) || 0, Number(aim?.y) || 0) || 1, hand = floor ? STORM_WINDER_VIEW.hand : 0, hx = p.x + .5 - (Number(aim?.y) || 0) / am * hand, hy = p.y + .45 + (Number(aim?.x) || 1) / am * hand; // Close View: home to her shield hand (her right, the aim turned a quarter), not her middle
    for (const q of K.throws) { if (!q.on) continue; thrownShieldAt(q, hx, hy, SH); PT.x = SH.x; PT.y = SH.y; const [x, y] = toScreen(PT), z = up ? SH.z * s : 0;
      ctx.globalAlpha = .3; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .2, s * .08, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; // its shadow
      if (liftedView(floor, q, "thrownShield", SH.x, SH.y, STORM_WINDER_VIEW.flight + SH.z, still ? 0 : SH.spin, 1, 1, t)) continue; // Close View: the shield itself spinning through the air at her chest's height
      if (!still) { thrownShieldAt(q, hx, hy, SH2, q.age - STORM_WINDER_VIEW.trail); PT.x = SH2.x; PT.y = SH2.y; const [tx, ty] = toScreen(PT), tz = up ? SH2.z * s : 0; // the streak of its flight
        ctx.lineCap = "round"; ctx.globalAlpha = .35; ctx.strokeStyle = L.storm; ctx.lineWidth = s * .3; ctx.beginPath(); ctx.moveTo(tx, ty - tz); ctx.lineTo(x, y - z); ctx.stroke(); ctx.globalAlpha = .7; ctx.strokeStyle = L.goldCore; ctx.lineWidth = s * .05; ctx.stroke(); ctx.globalAlpha = 1; }
      drawShieldBody(ctx, x, y - z, s * STORM_WINDER.throw.radius, still ? .5 : .35 + .3 * Math.abs(Math.sin(SH.spin)), still ? 0 : SH.spin * .15, K.armor > 0 ? .8 : 0, t, still); } // the shield hurled, spinning; then flying home
    for (const f of K.flashes) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(f), k = f.life / f.max;
      if (f.kind === "streak") { PT.x = f.x0; PT.y = f.y0; const [x0, y0] = toScreen(PT); ctx.globalAlpha = .9 * k; ctx.strokeStyle = L.storm; drawBolt(ctx, x0, y0 - s * .4 * up, x, y - s * .4 * up, Math.max(2, s * .08 * k), f.x0 * 7 + f.y0); ctx.strokeStyle = L.stormCore; drawBolt(ctx, x0, y0 - s * .4 * up, x, y - s * .4 * up, Math.max(1, s * .03), f.x0 * 7 + f.y0); continue; }
      const R = f.r * s * (still ? 1 : 1.15 - .35 * k); ctx.globalAlpha = .4 * k; ctx.fillStyle = f.kind === "vanish" ? L.storm : L.gold; /* where she left: blue; her arrival's burst: gold */ ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = k; ctx.strokeStyle = L.stormCore; ctx.lineWidth = Math.max(2, s * .07 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke(); }
    if (K.armor > 0 && p?.hp > 0) { PT.x = p.x + .5; PT.y = p.y + .45; const [x, y0] = toScreen(PT), y = y0 + (floor ? s * .35 : 0), fade = Math.min(1, K.armor / .6), fl = still ? .8 : .65 + .35 * Math.sin(t * 11); // Close View: a ring of storm-light round her feet
      if (liftedView(floor, K.mantle || (K.mantle = liftedRecord({})), "mysticMantle", p.x + .5, p.y + .82, 0, still ? 0 : t * STORM_WINDER_VIEW.mantleSpin, .7 + .3 * fade, 1, t)) { // Close View: bands of gold light turning round her
        ctx.globalAlpha = .3 * fade; ctx.fillStyle = L.mantle; ctx.beginPath(); ctx.ellipse(x, y, s * .5, s * .3, 0, 0, 7); ctx.fill(); ctx.globalAlpha = .8 * fade * fl; ctx.strokeStyle = L.goldCore; ctx.lineWidth = Math.max(1.5, s * .035); ctx.stroke(); } else {
      ctx.globalAlpha = .22 * fade; ctx.fillStyle = L.mantle; ctx.beginPath(); ctx.ellipse(x, y - s * .35, s * .48, s * .72, 0, 0, 7); ctx.fill(); // Mystical Armor's golden mantle round her
      ctx.globalAlpha = .85 * fade * fl; ctx.strokeStyle = L.goldCore; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.ellipse(x, y - s * .35, s * .48, s * .72, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = L.gold; for (let i = 0; i < (low ? 1 : 3); i++) { const a = (still ? 0 : t * 2.3) + i * 2.1; drawBolt(ctx, x + Math.cos(a) * s * .45, y - s * .35 + Math.sin(a) * s * .65, x + Math.cos(a + .7) * s * .48, y - s * .35 + Math.sin(a + .7) * s * .7, Math.max(1, s * .025), i + Math.floor((still ? 0 : t) * 8)); } }
    }
  } finally { ctx.restore(); }
}
registerTierFind("stormWinder", STORM_WINDER_FIND); // (2026-12-21) a treasure annex may keep this tier's find (sky-hammer.ts registerTierFind)
