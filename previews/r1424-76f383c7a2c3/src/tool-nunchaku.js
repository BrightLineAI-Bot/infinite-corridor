// The Nunchaku (Tim, 2026-12-07): a melee tool that links with the Iron Fists. Game-first functions (no import of game.ts), as
// tool-hammerfall.ts and drivers-whip.ts: every function takes the Game and calls its own methods through `game.`; the runtime
// lives on `game.nunchaku` (made once per Game, fixed pools, never saved) and the find on `save.nunchaku`.
//
// THE SLASH (NUNCHAKU.slash): a press swings a near-vertical slash along the aim (drawn tilted `tilt`° to alternate sides each
// press). It strikes every foe in a capsule from `near` to `far` tiles ahead, `half` tiles to either side (plus the foe's body),
// cut where a wall stands, for toolPower() x `share` (physical, the tool's glyphs, Might: items.ts TOOL_SCALING). Cooldown
// `cooldown` s x the tool's cooldown scale. In Close View the blow lands `contactMs` after the press, as a fist's does. Shadow
// Boxing carries the press to the foe (spell-aegis.ts shadowBoxStep, as the fists' later steps), adds its damage and heal;
// Spellblade, Ember Form, Imbue Weapon and the Shadow Clone apply as for Hammerfall (tool-hammerfall.ts brawlerTool).
//
// LINKS (with a weapon in LINK_HOSTS; v1 the Iron Fists only): a nunchaku press shares the fists' gate (`fistRecoverUntil`,
// their buffer and holdWait; refused while a fist charge or the Cyclone Heel holds), so weaving the two never strikes more
// often than the fists alone. A fresh press inside the fists' beat window is on the beat (x IRON_FISTS.beatShare, the
// "Perfect Timing" meter); every nunchaku strike writes the next beat (`fistBeat`), so the fist press after it can be on the
// beat (and a charge started there can be a rhythm blow). It keeps the fist chain alive (its `until`) without moving its step.
// A landed press of one button within `link.window` s of a landed press of the other adds a link (`link.beatGain` on the
// beat); Echo copies, afterimages, misses and same-button presses add nothing and break nothing. With no link gained for
// `link.lapse` s the links fall one tier. A fist charge counts from its press: while it is held neither the window nor the lapse
// runs (tickNunchaku), so charged fists woven with the nunchaku link as tapped ones do. A death, a new area or unequipping either clears them; a dodge or cast clears the beat
// and any Torrent charge, never the links. Perfect Rhythm: the nunchaku never adds stacks; a landed on-beat press holds them.
//
// SIDEARM (Tim, 2026-12-24: "a big weapon in one hand and... in your off hand you just have a nunchaku"): beside any other weapon
// the nunchaku keeps the fist kit that is its own: Shadow Boxing's carry, damage and heal (above), Heavenly Pact (below), and a
// beat of its own: each press writes `fistBeat` from its own cooldown (fistBeatWindow(now, toolReadyAt)), so a press as it
// comes back is on the beat (x IRON_FISTS.beatShare, the gauntlet ball and its flash). No links, chain, crescents or Torrent:
// those are the weave with the fists (LINK_HOSTS). The weapon in hand keeps its own behaviour.
// HEAVENLY PACT (brawler-spells.ts HEAVENLY_PACT.tools; Tim, 2026-12-24: "the nunchaku should count under Heavenly Pact... a
// high-risk high-reward thing"): while the window is open each press, with any weapon, pays its own class's stamina (refused
// without it, before any carry or gate is taken) and its main slash carries a strike of pactShare x the plain slash (toolPower x
// `slash.share`, Spellblade's share; off the beat, without Shadow Boxing's) onto the first foe it reaches (game.ts pactLand);
// a whiff loses it; Echo copies, crescents, bursts and the Torrent carry none. Runtime only (the strike pool), never saved.
// CHROMATIC SLASH (NUNCHAKU.tiers, at `link.tiers` links): from tier 1 each press also looses a crescent of the next element
// (flame -> frost -> void): Arc Wave's shape, `crescent.speed` tiles/s, through up to `crescent.pierce` foes, from a pool of
// `crescent.pool`. Flame burns (glyphBurn) at `burnShare` of the slash a second; frost touches the freeze meter
// (tool-sweep.ts sweepFreezeHit); void pulls toward the Wayfarer (never nearer than `crescent.keep`; bosses, elites and world
// beasts hold) and fills Encumbered (game.pullBuild).
// AWAKENED (Prismatic Burst): every `prismatic.every`-th landed press implodes at the first foe struck. ECHO (the backswing):
// the tool's Echo copies, mirrored, at their shares; they carry the source element (frost at `echo.frost`), never link.
// CHARGE (Chromatic Torrent): with links at tier 1 or more, holding Tool past `torrent.grace` fills for `torrent.fill` s
// (Gathered Breath's chargeQuicken); let go: three crescents (flame, frost, void) at ±`spread` rad, each (`base` + `perTier` x
// tier) x the slash; let go in the perfect window x `perfectMul`. It spends the links, ends the fist chain, is a charged release
// (Rapid Reload) and adds no Perfect Rhythm stacks.
// FIND (NUNCHAKU_FIND) and forge (NUNCHAKU.recipe): the Driver's Whip's pattern, on its own versioned key.
import { homePass, registerFindObject } from "./relic-hunter.js?v=r1424-76f383c7a2c3"; // re-homing's pass-on (2026-12-21)
import { IRON_FISTS, BRAWLER, BRAWLER_ECHO, FIST_CALLOUT, fistBeatWindow, fistOnBeat, pactToolClass } from "./brawler-spells.js?v=r1424-76f383c7a2c3";
import { echoPlan, perfectLo, perfectHi } from "./glyphs.js?v=r1424-76f383c7a2c3";
import { ARC_WAVE_SHAPE, arcWaveTouches } from "./tool-forms.js?v=r1424-76f383c7a2c3";
import { FIELD_PASSIVES } from "./lattice-fields.js?v=r1424-76f383c7a2c3";
import { artAnchored } from "./weapon-arts.js?v=r1424-76f383c7a2c3";
import { unharmablePerson } from "./townsfolk.js?v=r1424-76f383c7a2c3";
import { projectileDirection, nextEffectId } from "./tool-kit.js?v=r1424-76f383c7a2c3";
import { stampAttackVisual } from "./action-motion.js?v=r1424-76f383c7a2c3";
import { hashSeed } from "./random.js?v=r1424-76f383c7a2c3";
import { FIND_PLACE, reachableFindTile, settleFindSpot } from "./landscape.js?v=r1424-76f383c7a2c3"; // where a find may stand (reachable ground)
import { NUNCHAKU_ITEM, isNunchaku, ensureNunchaku, primaryProfile, weaponKey } from "./items.js?v=r1424-76f383c7a2c3";
export { isNunchaku, ensureNunchaku }; // ensureNunchaku (save.nunchaku) lives in items.ts so types.ts imports no combat module
// combat.ts enemyBodyRadius, restated: importing combat.ts here would close an import cycle through combat-visuals.ts and
// monster-pack.ts (combat.ts reads PACK_FORMS as it loads). tests/nunchaku.test.ts pins the two equal.
export const enemyBodyRadius = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);

const tier3 = (share, range, burn, frost, pull, build) => Object.freeze({ share, range, burn, frost, pull, build });
export const NUNCHAKU = Object.freeze({
  ...NUNCHAKU_ITEM, // name, key, property (items.ts: the item's identity, read by isValidItem and rangedWeapon)
  item: Object.freeze({ tier: "epic", above: 2 }), // the found pair: tier, and its power `above` the Wayfarer's level
  forged: Object.freeze({ tier: "rare", above: 0 }), // a forged pair
  recipe: Object.freeze({ cinderIron: 10, lumenDust: 6 }), // Sela's forge, once the rack is found
  slash: Object.freeze({ share: .9, near: .3, far: 2.3, half: .4, stun: .15, cooldown: .42, tilt: 15, contactMs: 90, maxHits: 8, step: .25, life: .2, boxReach: 2 }),
  link: Object.freeze({ window: .9, gain: 1, beatGain: 2, lapse: .9, tiers: Object.freeze([5, 10, 16]) }), // cap: the last tier
  elements: Object.freeze(["flame", "frost", "void"]),
  colors: Object.freeze({ flame: "#ff8a3d", frost: "#9fe3ff", void: "#b07cff", steel: "#d8d2c4", chain: "#8d918f", wood: "#5a3a22", echo: "#c9a7ff" }),
  // index = tier (0 has no crescent): share of the slash, range (tiles), flame burn (s), frost touch, void pull (tiles), pullBuild x
  tiers: Object.freeze([null, tier3(.60, 3, 2, .25, .30, 1), tier3(1.15, 3.5, 2.5, .35, .45, 1.5), tier3(1.95, 4, 3, .50, .60, 2)]),
  burnShare: .25, // flame: the burn's damage a second as a share of the slash
  crescent: Object.freeze({ speed: 14, pierce: 6, pool: 6, half: .55, keep: .6, step: .25, out: .4 }),
  prismatic: Object.freeze({ every: 3, radius: 1.6, share: 1.2, life: .3 }),
  echo: Object.freeze({ frost: .5 }),
  torrent: Object.freeze({ grace: .12, fill: .8, perfect: Object.freeze([.8, 1.04]), perfectMul: 1.5, spread: .21, base: .6, perTier: .2, overHold: 1 }),
  pools: Object.freeze({ strikes: 6, slashes: 4, bursts: 3 }),
  // The animation cancel (Tim, 2026-12-24: "the nunchaku will function like an animation cancel for those weapons"): a press that
  // interrupts the weapon's pending blow lands it at once (game.ts resolvePendingBlow) instead of dropping it. `pact`: while
  // Heavenly Pact is open; `outside`: otherwise (no stamina, no strike there). Light-weaving (Tim, 2026-12-24: "cancel and then
  // attack again and then cancel then attack again... nunchaku has its own cooldown"): the cancelled swing's recovery and chain
  // wait are skipped, so the weapon swings again at once; swing, Nunchaku, swing is paced by the Nunchaku's own cooldown. Only a
  // weapon with a pending blow (the weighted swings, Close View contacts, the Moon Phase's plain light tap: moonbeam.ts
  // moonbeamCancelTap) is touched; the Moon Phase's other moves and the Atlas Stone are not.
  cancelResolvesBlow: Object.freeze({ pact: true, outside: true }), // Tim, 2026-12-24: both ("it works outside of Heavenly Pact")
  messages: Object.freeze({ press: "Nunchaku.", beat: "Nunchaku. Perfect timing!", torrent: "Chromatic Torrent!", perfect: "Chromatic Torrent! Perfect Timing!" }),
});
// The weapons a nunchaku press links with (by items.ts weaponKey). v1: the Iron Fists only (Tim: "fists only"); the Atlas Stone
// and the Sky Crash are not linked. A row here is the whole of adding one, once its own strikes call nunchakuFistLanded.
export const LINK_HOSTS = Object.freeze({ "iron-fists": true });

// ---------------------------------------------------------------- pure helpers
export const linkCap = () => NUNCHAKU.link.tiers[NUNCHAKU.link.tiers.length - 1];
export function linkTier(links) { const T = NUNCHAKU.link.tiers, n = Number(links) || 0; let t = 0; for (let i = 0; i < T.length; i++) if (n >= T[i]) t = i + 1; return t; }
// The links a lapse leaves from `links`: the start of the tier below (none below tier 1).
export function lapsedLinks(links) { const t = linkTier(links), T = NUNCHAKU.link.tiers; return t >= 2 ? T[t - 2] : 0; }
export const nunchakuOn = (game) => isNunchaku(game?.save?.equipment?.secondary);
export const linkHostOn = (game) => !!game?.save?.equipment?.primary && LINK_HOSTS[weaponKey(game.save.equipment.primary)] === true && !!game.fistsEquipped?.();
export const nunchakuLinked = (game) => nunchakuOn(game) && linkHostOn(game);
export const nunchakuLinks = (game) => Math.max(0, Number(game?.nunchaku?.links) || 0);
export const nunchakuTier = (game) => nunchakuLinked(game) ? linkTier(nunchakuLinks(game)) : 0;
export const nextElement = (game) => NUNCHAKU.elements[(Number(game?.nunchaku?.el) || 0) % 3];

// ---------------------------------------------------------------- runtime state (made once per Game; nothing per frame)
const freshStrike = () => ({ on: false, wait: 0, dx: 1, dy: 0, side: 1, damage: 0, base: 0, imbue: 0, heal: 0, echo: false, share: 1, main: false, onBeat: false, el: -1, tier: 0, far: 0, fists: false, pact: 0 });
const freshCrescent = () => ({ on: false, seq: 0, x: 0, y: 0, dx: 1, dy: 0, waveHalf: NUNCHAKU.crescent.half, left: 0, el: 0, side: 1 /* drawing only: the swoosh's head */, tier: 1, damage: 0, base: 0, frost: 1, n: 0, ids: ["", "", "", "", "", ""], rr: 0, echo: false, age: 0 });
const freshSlash = () => ({ on: false, life: 0, x: 0, y: 0, dx: 1, dy: 0, side: 1, el: -1, far: 0, echo: false });
const freshBurst = () => ({ on: false, life: 0, x: 0, y: 0, el: -1 });
const whereOf = (game) => `${game.area}:${game.areaId?.() ?? ""}`;
export function nunchakuState(game) {
  if (game.nunchaku) return game.nunchaku;
  const P = NUNCHAKU.pools;
  return game.nunchaku = { links: 0, idle: 0, last: "", since: 99, el: 0, hits: 0, side: 1, contactMs: 0 /* drawing only: the last press's Close View contact (close-view-hero.ts nunchakuStrikePose) */, seq: 0, buffered: false, where: whereOf(game), // made where it is first used
    queued: { on: false, wait: 0, x: 0, y: 0, dir: false, holdOnly: false },
    hold: { on: false, t: 0, scale: 1, dx: 1, dy: 0 },
    strikes: Array.from({ length: P.strikes }, freshStrike), crescents: Array.from({ length: NUNCHAKU.crescent.pool }, freshCrescent),
    slashes: Array.from({ length: P.slashes }, freshSlash), bursts: Array.from({ length: P.bursts }, freshBurst), scratch: [] };
}
// Everything thrown or held belongs to where it was: a new area, a death or Wayglass travel ends it all. The cycle restarts.
export function clearNunchaku(game) {
  const N = game?.nunchaku; if (!N) return;
  N.links = 0; N.idle = 0; N.last = ""; N.since = 99; N.el = 0; N.hits = 0; N.buffered = false; N.queued.on = false; N.hold.on = false;
  for (const k of N.strikes) k.on = false; for (const c of N.crescents) c.on = false; for (const v of N.slashes) v.on = false; for (const b of N.bursts) b.on = false;
}
// The links alone (unequipping either piece).
function dropLinks(N) { N.links = 0; N.idle = 0; N.last = ""; N.since = 99; N.hold.on = false; }
// A dodge or a cast (game.ts cancelFists): the beat and any Torrent charge go; the links stay.
export function nunchakuCancel(game) {
  if (!nunchakuOn(game)) return false;
  game.fistBeat = null; if (!nunchakuLinked(game)) return true; // a sidearm's beat goes too (SIDEARM)
  const N = game.nunchaku; if (N) { N.hold.on = false; N.queued.on = false; } return true;
}

// ---------------------------------------------------------------- links
function noteLink(N, src, onBeat) {
  const L = NUNCHAKU.link;
  if (N.last && N.last !== src && N.since <= L.window + 1e-9) { N.links = Math.min(linkCap(), N.links + (onBeat ? L.beatGain : L.gain)); N.idle = 0; }
  N.last = src; N.since = 0;
}
// A fist step reached (or missed) its foe (game.ts fistPunch, or its delayed contact): `onBeat` the press's beat.
export function nunchakuFistLanded(game, now, onBeat, landed) {
  if (!nunchakuLinked(game)) return false;
  const N = nunchakuState(game); N.hold.on = false; // a punch thrown ends a Torrent charge (its links stay)
  if (landed) noteLink(N, "fist", onBeat === true);
  return true;
}

// ---------------------------------------------------------------- the press
// `fromInput`: pressed on the Tool button (its hold can charge the Torrent); a world tap or auto attack never charges.
export function nunchakuPress(game, now = game.lastUpdateNow || 0, direction = null, fromInput = false) {
  if (!game._toolInputUpdate) game.releasePendingToolUse(now); game.reconcileHammerfallStartup(); if (game.toolUseBlocksPrimary()) return false;
  if (game.cursed("tools", now)) return false;
  const p = game.player; if (!p || !(p.hp > 0) || !nunchakuOn(game)) return false;
  const N = nunchakuState(game); if (N.where !== whereOf(game)) { clearNunchaku(game); N.where = whereOf(game); }
  const fists = linkHostOn(game), S = NUNCHAKU.slash;
  if (fists && (game.fistCharge || game.cycloneHeel)) return false; // the fists' charge or Cyclone Heel holds the shared gate
  const buffered = N.buffered === true, onBeat = !buffered && fistOnBeat(game.fistBeat, now); // as a sidearm the beat is its own (SIDEARM), linked the fists'
  const gate = Math.max(game.toolReadyAt || 0, fists ? game.fistRecoverUntil || 0 : 0);
  if (now < gate) { // the gate: a press in its last `buffer` s is thrown as it opens (and one held from up to holdWait s, if still held)
    const left = gate - now, dir = !!direction && Math.hypot(direction.x, direction.y) > .01, Q = N.queued;
    const queue = (holdOnly) => { Q.on = true; Q.wait = left / 1000; Q.dir = dir; Q.x = dir ? direction.x : 0; Q.y = dir ? direction.y : 0; Q.holdOnly = holdOnly; };
    if (left <= IRON_FISTS.buffer * 1000 + 1e-6) queue(false); else if (fromInput && left <= IRON_FISTS.holdWait * 1000) queue(true);
    return false;
  }
  N.queued.on = false;
  // Heavenly Pact (brawler-spells.ts HEAVENLY_PACT.tools), whatever the weapon in hand: a press costs its class's stamina and is
  // refused without it (before Shadow Boxing's carry: a refused press goes nowhere); its main slash carries the strike (resolveStrike).
  const pactCls = game.pactOn?.(now) ? pactToolClass("nunchaku") : null;
  if (pactCls && !game.pactAfford(now, pactCls)) return false;
  if ((game.pendingMeleeContact || game.moonbeam) && (game.pactOn?.(now) ? NUNCHAKU.cancelResolvesBlow.pact : NUNCHAKU.cancelResolvesBlow.outside)) game.resolvePendingBlow?.(now); // the animation cancel: the weapon's blow lands now, then the slash
  const boxing = now < (game.boxingUntil || 0) ? BRAWLER["shadow-boxing"] : null, blade = game.spellbladeOn(now), SB = FIELD_PASSIVES.spellblade;
  const skillReach = Number(game.derivedStats?.().skillReach) || 0, far = (S.far + (blade ? SB.reach : 0)) * (1 + skillReach);
  let d = direction && Math.hypot(direction.x, direction.y) > .01 && !game.reachLock() ? projectileDirection(direction.x, direction.y, p.facing) : null;
  if (boxing && !d) game.shadowBoxStep(S.boxReach, now); // Shadow Boxing carries the press to the foe, as it carries the fists' later steps
  d ||= game.brawlerAim(far + 1).d;
  game.toolReadyAt = now + S.cooldown * 1000 * game.toolCooldownScale();
  if (fists) { // the shared gate and the beat (brawler-spells.ts IRON_FISTS): the chain stays alive, its step unmoved
    game.fistRecoverUntil = Math.max(game.fistRecoverUntil || 0, now + game.fistGateMs());
    const c = game.fistCombo;
    game.fistBeat = { at: now, ...fistBeatWindow(now, game.fistRecoverUntil), step: c?.step || 1, ax: d.x, ay: d.y };
    if (c && now <= c.until) { c.until = now + IRON_FISTS.window * 1000; c.level = onBeat ? FIST_CALLOUT.timing : 0; }
    else if (onBeat) game.fistCombo = { step: 0, until: now + IRON_FISTS.window * 1000, landed: [], lead: "right", level: FIST_CALLOUT.timing };
    if (onBeat) game.fistFlash = { at: now, rhythm: false };
  } else { // SIDEARM: beside any other weapon the nunchaku keeps a beat of its own, on its own cooldown (no chain, no links)
    game.fistBeat = { at: now, ...fistBeatWindow(now, game.toolReadyAt), step: 1, ax: d.x, ay: d.y };
    if (onBeat) game.fistFlash = { at: now, rhythm: false };
  }
  const tier = fists ? linkTier(N.links) : 0, el = tier > 0 ? N.el % 3 : -1; if (tier > 0) N.el = (N.el + 1) % 3;
  const base = Math.max(1, Math.round(game.toolPower() * S.share * (onBeat ? IRON_FISTS.beatShare : 1) * (1 + (boxing?.damage || 0)) * (blade ? 1 + SB.damage : 1)));
  const imbue = game.imbueBonus(now), heal = boxing?.heal || 0, contact = game.closeViewActionEligible() ? S.contactMs / 1000 : 0;
  N.side = N.side > 0 ? -1 : 1; N.contactMs = contact * 1000;
  const pact = pactCls && game.pactPay(now, false, pactCls) ? game.pactToolStrikePower(game.toolPower() * S.share * (blade ? 1 + SB.damage : 1), pactCls, fists) : 0; // woven with the fists: `fistsPerPoint`
  queueStrike(game, N, now, contact, d, N.side, base, base, imbue, heal, false, 1, true, onBeat, el, tier, far, fists, pact);
  const plan = echoPlan(game.glyphLoadout("tool")); // the backswing: the tool's Echo copies, mirrored
  if (plan) for (const c of plan.copies) queueStrike(game, N, now, contact + c.delay / 1000, d, -N.side, Math.max(1, Math.round(base * c.share)), base, imbue * c.share, heal, true, c.share, false, false, el, tier, far, fists);
  game.cloneSwing({ ...BRAWLER_ECHO.cloneArc, damage: primaryProfile(game.save.equipment.primary).damage }, d, now, 1, true); // the Shadow Clone swings along
  if (fists && fromInput) { const H = N.hold; H.on = true; H.t = 0; H.scale = game.chargeQuicken(NUNCHAKU.torrent.fill); H.dx = d.x; H.dy = d.y; }
  else N.hold.on = false;
  pressVisual(game, now, d);
  game.message = onBeat ? NUNCHAKU.messages.beat : NUNCHAKU.messages.press;
  return true;
}
function pressVisual(game, now, d) {
  const p = game.player; p.attackUntil = now + NUNCHAKU_VIEW.swing.ms; p.meleeUntil = 0; p.meleeStrike = null;
  game.cancelConsumeVisual?.("tool");
  const v = stampAttackVisual(p, "emitter", NUNCHAKU_VIEW.swing.ms, d); if (v) v.toolAppearance = { v: 1, kind: "nunchaku" };
}
function queueStrike(game, N, now, wait, d, side, damage, base, imbue, heal, echo, share, main, onBeat, el, tier, far, fists, pact = 0) {
  let k = null; for (const q of N.strikes) if (!q.on) { k = q; break; }
  if (!k) { if (echo) return null; let first = N.strikes[0]; for (const q of N.strikes) if (q.wait < first.wait) first = q; resolveStrike(game, N, first, now); k = first; } // full: the nearest lands now (a main press always gets its slot)
  Object.assign(k, { on: true, wait, dx: d.x, dy: d.y, side, damage, base, imbue, heal, echo, share, main, onBeat, el, tier, far, fists, pact });
  if (!(wait > 0)) resolveStrike(game, N, k, now);
  return k;
}
// Who the slash reaches: the capsule ahead, cut at the first wall, as it stands now. Fills N.scratch (no allocation once grown).
function slashFoes(game, N, k) {
  const p = game.player, S = NUNCHAKU.slash, cx = p.x + .5, cy = p.y + .45, hits = N.scratch; hits.length = 0;
  let reach = k.far; for (let t = S.near; t <= k.far + 1e-9; t += S.step) if (!game.quandrixOpen(cx + k.dx * t, cy + k.dy * t)) { reach = Math.max(S.near, t - S.step); break; }
  for (const e of game.enemies) {
    if (!e || e.dead || e.untargetable || e.hidden || e.farBelow || unharmablePerson(e) || game.bodyReach?.(e) === false) continue;
    const rx = e.x + .5 - cx, ry = e.y + .45 - cy, f = rx * k.dx + ry * k.dy, l = ry * k.dx - rx * k.dy, b = Math.max(0, enemyBodyRadius(e) - .38);
    if (f < S.near - b || f > reach + b || Math.abs(l) > S.half + b) continue;
    if (hits.length < S.maxHits) hits.push(e);
  }
  return reach;
}
function hitEffect(game, kind, x, y, list, damage, extra) {
  const fx = { id: nextEffectId(game.save, "nunchaku"), kind, brawler: true, swingHit: true, x, y, life: 1e-4, radius: 99, pulse: 99, untilPulse: 0, pulseIndex: 0, hits: {}, only: list.slice(), damage: Math.max(1, Math.round(damage)), glyphHost: "tool", ...extra };
  game.effects.push(fx); return fx;
}
function resolveStrike(game, N, k, now) {
  k.on = false; const p = game.player; if (!p || !(p.hp > 0)) return;
  const reach = slashFoes(game, N, k), hits = N.scratch, cx = p.x + .5, cy = p.y + .45, S = NUNCHAKU.slash;
  if (hits.length) { hitEffect(game, "nunchaku", cx, cy, hits, k.damage, { healShare: k.heal, imbue: k.imbue, ...(k.echo ? { echo: true } : {}), ...(k.onBeat && k.main && !k.echo ? { onBeat: true } : {}) /* game.ts landHit: a kill on the beat counts for the beatKills feat (Tim, 2026-12-07) */ });
    for (const e of hits) e.hitStun = Math.max(e.hitStun || 0, e.boss || e.eliteId ? S.stun * .25 : S.stun); }
  drawSlash(N, cx, cy, k, reach);
  if (k.main && hits.length) {
    const first = hits[0];
    if (k.pact > 0 && !k.echo) game.pactLand?.(first, k.pact, now); // Heavenly Pact: the paid press's strike, on the first foe the slash reaches (a whiff loses it)
    if (k.fists && nunchakuLinked(game)) { noteLink(N, "tool", k.onBeat); if (k.onBeat && game.fistRhythm) game.fistRhythm.idle = 0; } // Perfect Rhythm held, never raised
    if (game.save.equipment.secondary?.awakened) { N.hits++; if (N.hits % NUNCHAKU.prismatic.every === 0) prismaticBurst(game, N, first, k, now); }
  }
  if (k.el >= 0 && k.tier > 0) { const T = NUNCHAKU.tiers[k.tier]; launchCrescent(game, N, cx, cy, k.dx, k.dy, k.el, k.tier, k.damage * T.share, k.base, k.echo ? NUNCHAKU.echo.frost : 1, k.echo, 0, T.range, k.side); }
}
function drawSlash(N, x, y, k, reach) {
  let v = N.slashes[0]; for (const q of N.slashes) { if (!q.on) { v = q; break; } if (q.life < v.life) v = q; }
  Object.assign(v, { on: true, life: NUNCHAKU.slash.life, x, y, dx: k.dx, dy: k.dy, side: k.side, el: k.el, far: reach, echo: k.echo });
}
// The awakened Nunchaku: an implosion at the first foe struck; linked, in the press's element with all three statuses.
function prismaticBurst(game, N, foe, k, now) {
  const P = NUNCHAKU.prismatic, x = foe.x + .5, y = foe.y + .45, hits = N.scratch; hits.length = 0;
  for (const e of game.enemies) { if (!e || e.dead || e.untargetable || e.hidden || e.farBelow || unharmablePerson(e)) continue; if (Math.hypot(e.x + .5 - x, e.y + .45 - y) <= P.radius + Math.max(0, enemyBodyRadius(e) - .38)) hits.push(e); }
  if (hits.length) hitEffect(game, "nunchaku-burst", x, y, hits, k.damage * P.share, {});
  if (k.tier > 0) for (const e of hits) for (let el = 0; el < 3; el++) elementTouch(game, e, el, k.tier, k.damage * P.share, k.base, 1, now);
  let b = N.bursts[0]; for (const q of N.bursts) { if (!q.on) { b = q; break; } if (q.life < b.life) b = q; }
  Object.assign(b, { on: true, life: P.life, x, y, el: k.tier > 0 ? k.el : -1 });
}

// ---------------------------------------------------------------- the elements
// One touch of element `el` (0 flame, 1 frost, 2 void) at `tier`'s strength on foe `e`; `amount` the blow, `base` the slash.
export function elementTouch(game, e, el, tier, amount, base, frost = 1, now = game.lastUpdateNow || 0) {
  const T = NUNCHAKU.tiers[tier]; if (!T || !e || e.dead || unharmablePerson(e)) return;
  if (el === 0) { const b = e.glyphBurn, dps = Math.max(1, Math.round(base * NUNCHAKU.burnShare)); e.glyphBurn = { until: Math.max(b?.until || 0, now + T.burn * 1000), dps: Math.max(b?.dps || 0, dps), tick: b?.tick || 0 }; }
  else if (el === 1) game.sweepFreezeHit?.(e, T.frost * frost);
  else if (el === 2) {
    game.pullBuild?.(e, Math.max(0, amount) * T.build, now);
    if (e.boss || e.eliteId || e.worldBeast || artAnchored(e)) return; // the great hold their ground
    const p = game.player, dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy), step = Math.min(T.pull, dist - NUNCHAKU.crescent.keep);
    if (step > 0 && dist > 1e-6) game.moveGrounded(e, dx / dist * step, dy / dist * step);
  }
}
function launchCrescent(game, N, cx, cy, dx, dy, el, tier, damage, base, frost, echo, rr, range, side = 1) {
  const C = NUNCHAKU.crescent; let c = null, old = null;
  for (const q of N.crescents) { if (!q.on) { c = q; break; } if (!old || q.seq < old.seq) old = q; }
  c ||= old; // the pool is full: the oldest gives way
  Object.assign(c, { on: true, seq: ++N.seq, x: cx + dx * C.out, y: cy + dy * C.out, dx, dy, waveHalf: C.half, left: range, el, tier, damage: Math.max(1, Math.round(damage)), base, frost, n: 0, rr, echo, age: 0, side: side < 0 ? -1 : 1 });
  for (let i = 0; i < c.ids.length; i++) c.ids[i] = "";
  return c;
}
function crescentHas(c, id) { for (let i = 0; i < c.n && i < c.ids.length; i++) if (c.ids[i] === id) return true; return false; }
function tickCrescents(game, N, dt, now) {
  const C = NUNCHAKU.crescent, hits = N.scratch;
  for (const c of N.crescents) {
    if (!c.on) continue; c.age += dt;
    let move = C.speed * dt;
    while (move > 1e-9 && c.on) {
      const st = Math.min(C.step, move, c.left); move -= C.step; c.x += c.dx * st; c.y += c.dy * st; c.left -= st;
      if (!game.quandrixOpen(c.x, c.y)) { c.on = false; break; } // a wall stops it at its centre, as any shot
      hits.length = 0;
      for (const e of game.enemies) {
        if (c.n + hits.length >= C.pierce) break;
        if (!e || e.dead || e.untargetable || e.hidden || e.farBelow || unharmablePerson(e)) continue;
        const id = String(e.id); if (crescentHas(c, id)) continue;
        if (!arcWaveTouches(c, e.x + .5, e.y + .45, Math.max(0, enemyBodyRadius(e) - .38))) continue;
        hits.push(e);
      }
      if (hits.length) {
        for (const e of hits) if (c.n < c.ids.length) c.ids[c.n++] = String(e.id);
        hitEffect(game, "nunchaku-crescent", c.x, c.y, hits, c.damage, { imbue: 0, ...(c.echo ? { echo: true } : {}), ...(c.rr ? { rr: c.rr } : {}) });
        for (const e of hits) elementTouch(game, e, c.el, c.tier, c.damage, c.base, c.frost, now);
        if (c.n >= C.pierce) c.on = false;
      }
      if (!(c.left > 1e-9)) c.on = false;
    }
  }
}

// ---------------------------------------------------------------- the Torrent
function torrentFill(H) { const T = NUNCHAKU.torrent, k = H.scale > 0 ? Math.min(1, H.scale) : 1; return Math.max(0, (H.t - T.grace) / k); }
export function torrentWindow(game) { const T = NUNCHAKU.torrent, w = game.chargeWindow?.() || 1; return [perfectLo(T.perfect[0], T.perfect[1], w), perfectHi(T.perfect[0], T.perfect[1], w)]; }
// How full the held Torrent is now (0..1, 1 armed) and whether it sits in the perfect window; null while none is held. No allocation.
const TORRENT_VIEW = { fill: 0, armed: false, perfect: false };
export function torrentCharge(game) {
  const N = game?.nunchaku, H = N?.hold; if (!H?.on || nunchakuTier(game) < 1) return null;
  const T = NUNCHAKU.torrent, f = torrentFill(H), [lo, hi] = torrentWindow(game), arm = Math.min(T.fill, lo);
  TORRENT_VIEW.fill = Math.min(1, f / arm); TORRENT_VIEW.armed = f >= arm; TORRENT_VIEW.perfect = f >= lo && f <= hi; return TORRENT_VIEW;
}
function releaseTorrent(game, N, now) {
  const H = N.hold; H.on = false;
  const tier = nunchakuTier(game); if (tier < 1) return false;
  const T = NUNCHAKU.torrent, f = torrentFill(H), [lo, hi] = torrentWindow(game); if (f < Math.min(T.fill, lo)) return false; // not yet armed: nothing, the links kept
  const perfect = f >= lo && f <= hi, p = game.player, S = NUNCHAKU.slash, boxing = now < (game.boxingUntil || 0) ? BRAWLER["shadow-boxing"] : null, blade = game.spellbladeOn(now);
  const slash = game.toolPower() * S.share * (1 + (boxing?.damage || 0)) * (blade ? 1 + FIELD_PASSIVES.spellblade.damage : 1), share = (T.base + T.perTier * tier) * (perfect ? T.perfectMul : 1);
  const rr = game.chargedRelease(), cx = p.x + .5, cy = p.y + .45, a0 = Math.atan2(H.dy, H.dx), R = NUNCHAKU.tiers[tier];
  for (let el = 0; el < 3; el++) { const a = a0 + (el - 1) * T.spread; launchCrescent(game, N, cx, cy, Math.cos(a), Math.sin(a), el, tier, slash * share, slash, 1, false, rr, R.range, el === 0 ? -1 : 1); }
  N.links = 0; N.idle = 0; // spent
  game.fistCombo = null; game.fistBeat = null; game.fistQueued = null; // the chain ends with it
  pressVisual(game, now, { x: H.dx, y: H.dy });
  game.message = perfect ? NUNCHAKU.messages.perfect : NUNCHAKU.messages.torrent;
  return true;
}

// ---------------------------------------------------------------- the frame (Game.update: dt in s, `held` the Tool button)
export function tickNunchaku(game, dt, now, held = false) {
  const N = game.nunchaku; if (!N) return;
  const where = whereOf(game); if (N.where !== where) { clearNunchaku(game); N.where = where; }
  const p = game.player; if (!p || !(p.hp > 0)) { clearNunchaku(game); return; }
  const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, .25) : 0;
  if (!nunchakuLinked(game)) dropLinks(N);
  // A fist charge counts from its press (Tim, 2026-12-07): while one is held the link window and the lapse wait for its let-go,
  // so a charged fist links as a tapped one does (the window then runs through its contact as for a tap).
  const fistHold = !!game.fistCharge && linkHostOn(game);
  if (!fistHold) N.since += step;
  if (N.links > 0 && !N.hold.on && !fistHold) { N.idle += step; if (N.idle >= NUNCHAKU.link.lapse) { N.links = lapsedLinks(N.links); N.idle = 0; } } // a lapse: one tier down
  for (const k of N.strikes) if (k.on && (k.wait -= step) <= 1e-9) resolveStrike(game, N, k, now);
  tickCrescents(game, N, step, now);
  for (const v of N.slashes) if (v.on && (v.life -= step) <= 0) v.on = false;
  for (const b of N.bursts) if (b.on && (b.life -= step) <= 0) b.on = false;
  const H = N.hold;
  if (H.on) {
    if (!nunchakuLinked(game) || now < (p.dodgeUntil || 0) || now < (p.castUntil || 0)) H.on = false;
    else if (!held) releaseTorrent(game, N, now);
    else { H.t += step; if (torrentFill(H) > torrentWindow(game)[1] + NUNCHAKU.torrent.overHold) releaseTorrent(game, N, now); } // held on long past the window: let go for her
  }
  const Q = N.queued;
  if (Q.on && (Q.wait -= step) <= 1e-9) {
    Q.on = false;
    if (!Q.holdOnly || held) { N.buffered = true; try { nunchakuPress(game, now, Q.dir ? { x: Q.x, y: Q.y } : null, held); } finally { N.buffered = false; } }
  }
}

// ---------------------------------------------------------------- the save and the find
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// One find per world, on its own key (a new placement rule takes a new key, never a change to this one): a wandering master's
// rack in the open world, laid as the very last object of its section, in a section chosen from the seed among those not yet
// explored when it is first chosen, so no ground a journey has seen changes.
export const NUNCHAKU_FIND = Object.freeze({
  v: 1, key: "nunchaku-find:v1", kind: "nunchakuRack",
  ring: Object.freeze({ min: 22, max: 34 }), // sections from Ember Refuge (|rx| + |ry|), as the Driver's post
  tries: 64, scent: 1, away: 5, edge: 2,
  name: "A wandering master's rack", opened: "A wandering master's rack, bare", action: "Take the nunchaku", drawn: 1.4,
});
const record = (save) => (plain(save?.nunchaku) && save.nunchaku.v === 1 ? save.nunchaku : ensureNunchaku(save));
export const nunchakuRecipeOpen = (save) => record(save)?.unlocked === true;
export function nunchakuItem(save, forged = false) {
  const T = forged ? NUNCHAKU.forged : NUNCHAKU.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above, n = forged ? record(save).forged : 0;
  return { id: forged ? `${NUNCHAKU.key}-forged-${n}` : NUNCHAKU.key, name: NUNCHAKU.name, slot: "secondary", power, basePower: power, upgradeRank: 0, property: NUNCHAKU.property, tier: T.tier, affixes: [] };
}
export function forgeNunchaku(save, store) {
  const R = NUNCHAKU.recipe, m = (save.materials ||= {}), iron = Math.max(0, Number(m.cinderIron) || 0), dust = Math.max(0, Number(m.lumenDust) || 0);
  if (!nunchakuRecipeOpen(save)) return { ok: false, message: "Find a wandering master's rack first: its nunchaku teach Sela the pattern." };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `A pair of Nunchaku takes ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const F = record(save); F.forged += 1; const item = nunchakuItem(save, true);
  if (typeof store === "function" && store(item) === false) { F.forged -= 1; return { ok: false, message: "Your pack is full." }; }
  m.cinderIron = iron - R.cinderIron; m.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Sela turns and chains a new pair of Nunchaku (${R.cinderIron} cinder iron, ${R.lumenDust} lumen dust). They are in your pack.` };
}
export function nunchakuFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${NUNCHAKU_FIND.key}:${i}`), R = NUNCHAKU_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
export function chooseNunchakuFind(save, from = 0) {
  const F = record(save); if (!F) return null;
  if (F.find && from <= F.find.i) return F.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + NUNCHAKU_FIND.tries; i++) { const c = nunchakuFindCandidate(save.seed, i); if (!explored[`${c.rx},${c.ry}`]) return (F.find = { v: NUNCHAKU_FIND.v, i, rx: c.rx, ry: c.ry, state: "waiting" }); }
  return F.find = null;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = NUNCHAKU_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= NUNCHAKU_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) open.push(t);
  return open;
}
// The find's tile (FIND_PLACE.v 2: reachable; landscape.ts reachableFindTile keeps the hash's own tile when it is).
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${NUNCHAKU_FIND.key}-at:${rx},${ry}`)); }
export const nunchakuRackObject = (find) => ({ id: `nunchaku-rack:${find.rx},${find.ry}`, kind: NUNCHAKU_FIND.kind, name: find.state === "opened" ? NUNCHAKU_FIND.opened : NUNCHAKU_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: NUNCHAKU_FIND.action } });
// The open world's rack (game.ts loadArea: the very last object laid in a section, after every other find). `firstSeen`: no atlas
// record of this section before this load. A waiting site that is a town or has no open ground passes to the next candidate.
export function layNunchakuFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const f = chooseNunchakuFind(save); if (!f || f.rx !== rx || f.ry !== ry || f.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, f, "nunchaku")) chooseNunchakuFind(save, f.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    f.x = at.x; f.y = at.y; f.place = FIND_PLACE.v;
  } else if (!(f.place >= FIND_PLACE.v)) settleFindSpot(map, f, openTiles(map)); // laid before FIND_PLACE.v 2: a waiting find in a walled pocket moves once to reachable ground
  if (map.objects?.some((o) => o.kind === NUNCHAKU_FIND.kind)) return null;
  const o = nunchakuRackObject(f); (map.objects ||= []).push(o); return o;
}
export function nunchakuScent(save, rx, ry) {
  const f = save?.nunchaku?.find; if (!f || f.state !== "waiting") return null;
  const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > NUNCHAKU_FIND.scent) return null;
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
  return `A clack of wood on wood on the wind, steady as a heartbeat: something waits to the ${way}, a section off.`;
}
export function openNunchakuRack(save, o, store) {
  const F = record(save), f = F?.find;
  if (o?.kind !== NUNCHAKU_FIND.kind || !f) return { ok: false, first: false, message: "Nothing here to take." };
  if (f.state === "opened") { Object.assign(o, { state: "opened", actions: [], name: NUNCHAKU_FIND.opened }); return { ok: true, first: false, message: "The rack is bare now." }; }
  const item = nunchakuItem(save, false);
  if (typeof store === "function" && store(item) === false) return { ok: false, first: false, message: "Your pack is full: make room to take the nunchaku." };
  Object.assign(o, { state: "opened", actions: [], name: NUNCHAKU_FIND.opened });
  f.state = "opened"; F.unlocked = true;
  return { ok: true, first: true, item, message: `A wandering master's rack: a pair of ${NUNCHAKU.name} hangs on it, the chain still warm. They are in your pack. Weave them with the Iron Fists to link the two. Sela can make more now: ${NUNCHAKU.recipe.cinderIron} cinder iron and ${NUNCHAKU.recipe.lumenDust} lumen dust at her forge.` };
}

// ---------------------------------------------------------------- drawing (Standard View; Close View's floor through combat-visuals.ts)
// The look (Tim, 2026-12-07: "the slashes don't look good ... thin straight lines from the character to the foe, like a whip").
// Drawing only: nothing here touches a hit shape, damage or timing. Every crescent and the slash's trail is a SWOOSH: a curved
// band narrow at its tail that sweeps out to a wide, blunt head (on the side the swing ends), built into one fixed buffer and
// filled in layers of solid colour (no gradients, no shadowBlur, nothing allocated a frame). Flame: a glow, an orange body, a
// yellow core and a white-hot heart, with flickering tongues licking back off its trailing edge. Frost: a pale-blue crystal,
// shard points along its leading edge, facet lines across it and a few glints. Void: a rent in space, a near-black tear with a
// magenta and violet rim, both edges jagged, faint stars inside. The pair itself whips round through the slash's angle (from
// `swing.from`° on the side it starts, to `swing.to`° past the aim on the other) in `swing.whip` ms, trailed by a short wide
// arc. Reduced motion or Safe mode: the swing is drawn at its end and nothing flickers or twinkles; the low quality tier keeps
// the shapes and drops the facets, glints and stars. Close View stands the crescents and the slash up as cards over the foes
// (close-view.ts captureActor, one card spec per pooled record, made once) instead of laying them on its floor.
const swooshStyle = (glow, body, core, hot, extra) => Object.freeze({ glow, body, core, hot, ...extra });
export const NUNCHAKU_VIEW = Object.freeze({
  swing: Object.freeze({ ms: 240, from: 80, to: 35, whip: 130, lead: .5, hand: .12, held: .28, chain: .12, free: .34, wood: "#7a4e2c", grain: "#b88552", outline: "#2a1a0e", cap: "#d8d2c4", link: "#9aa0a2" }),
  trail: Object.freeze({ radius: 1, width: .28, alpha: .78, echo: .45 }), // Close View's stood-up slash card (slashCard): its radius (tiles, x1.3) and width
  // Standard View's sweep (the triple-A pass, 2026-12-11; Tim: "a triple-A pass like the Verge Cleaver's"): the slash laid on the
  // floor at its real size: a faint footprint of the hit capsule (NUNCHAKU.slash `near` to the reach it struck, cut at a wall,
  // `half` to either side) under a crescent whose outer edge runs from `near` to that reach, bowed `half` out on the side the
  // swing began, its head racing out to the reach in `growMs` (eased out), held `holdMs`, then fading over the slash's life.
  // `width` the crescent's band (tiles); `foot` the footprint's alpha. Reduced motion or Safe mode: drawn whole, still.
  sweep: Object.freeze({ growMs: 70, holdMs: 50, width: .34, alpha: .82, echo: .45, foot: .16, footEcho: .07 }),
  // The pair's overshoot (Standard View): flung `over`° past `swing.to` at the end of the whip, then settled back over `settleMs`.
  pair: Object.freeze({ over: 24, settleMs: 80, reach: .26, follow: .55 }), // reach: the hand's distance out from her centre (tiles) along `follow` of the pair's angle
  // Her body and arm (Standard View): the sprite leans `lean` rad toward the aim's sideways share as the blow lands (in by
  // `inMs`, held to `holdMs`, upright again by the press visual's end); the stick arm drawn from the shoulder (`shoulder` tiles
  // out to the stick side, `rise` up) to the hand. Reduced motion or Safe mode: no lean (the swing is drawn at its end).
  body: Object.freeze({ lean: .2, inMs: 36, holdMs: 120, shoulder: .06, rise: .06, skin: "#d9a477", sleeve: "#3b3046" }),
  crescent: Object.freeze({ radius: 1, back: .66, arc: 1.12, width: .5, fadeIn: .05, fadeOut: .7, echo: .5 }), // radius/width in tiles; arc: half its sweep (rad)
  swoosh: Object.freeze({ seg: 15, lowSeg: 12, tail: .03, grow: 1.7, cap: .75, spiral: .14 }), // spiral: the tail sits this share nearer the centre than the head
  card: Object.freeze({ scale: 1, height: 1.2, lift: .9, reach: 1.4, radius: .85 }), // Close View: the card's size (x the actor sprite box, 2.1 tiles wide: the swoosh fits unclipped), the swoosh's height, the slash card's distance ahead, the crescent's radius there
  styles: Object.freeze({
    flame: swooshStyle("#ff3d14", "#ff7a24", "#ffc23d", "#fff3c4", { glowAlpha: .38, red: "#d62a10", tongue: .95, flicker: 17 }),
    frost: swooshStyle("#3f9dff", "#8fdcff", "#d9f6ff", "#ffffff", { glowAlpha: .32, shard: .85, every: 3, facet: "#e9fbff", deep: "#5ab4ea", glint: "#ffffff" }),
    void: swooshStyle("#6a1fd6", "#e04cff", "#07020f", "#ff8ae0", { glowAlpha: .34, jag: .5, inner: "#1c0a36", star: "#f6ecff" }),
    steel: swooshStyle("#bcd6f0", "#e3eaf0", "#ffffff", "#ffffff", { glowAlpha: .3 }),
    echo: swooshStyle("#7c58c8", "#c9a7ff", "#efe4ff", "#ffffff", { glowAlpha: .25 }),
  }),
});
const elColor = (el) => el >= 0 ? NUNCHAKU.colors[NUNCHAKU.elements[el]] : NUNCHAKU.colors.steel;
const DEG = Math.PI / 180;
const AT = { x: 0, y: 0 };
const screenOf = (toScreen, x, y) => { AT.x = x; AT.y = y; return toScreen(AT); };
// The swing's angle `elapsed` ms after the press: from the start side to past the aim, eased out (a whip), held at its end.
export function swingAngle(aim, side, elapsed, still = false) {
  const W = NUNCHAKU_VIEW.swing, k = still ? 1 : Math.max(0, Math.min(1, (Number(elapsed) || 0) / W.whip)), e = 1 - (1 - k) * (1 - k) * (1 - k);
  return aim + side * (-W.from + (W.from + W.to) * e) * DEG;
}
// The pair's angle in hand (Standard View): swingAngle's whip, flung NUNCHAKU_VIEW.pair.over° past its end and settled back.
export function pairAngle(aim, side, elapsed, still = false) {
  const W = NUNCHAKU_VIEW.swing, P = NUNCHAKU_VIEW.pair, e = Math.max(0, Number(elapsed) || 0);
  if (still || e >= W.whip + P.settleMs) return swingAngle(aim, side, W.whip);
  if (e <= W.whip) { const k = e / W.whip, q = 1 - (1 - k) * (1 - k) * (1 - k); return aim + side * (-W.from + (W.from + W.to + P.over) * q) * DEG; }
  const u = (e - W.whip) / P.settleMs; return aim + side * (W.to + P.over * (1 - u * u * (3 - 2 * u))) * DEG;
}
// Her lean toward the aim (Standard View, rad; positive tips her head toward +x on screen): `aimX` the aim's x share, `elapsed`
// ms since the press, `ms` the press visual's length. Zero at both ends; zero under reduced motion.
export function nunchakuStdLean(aimX, elapsed, still = false, ms = NUNCHAKU_VIEW.swing.ms) {
  const B = NUNCHAKU_VIEW.body, e = Number(elapsed), x = Math.max(-1, Math.min(1, Number(aimX) || 0));
  if (still || !(e >= 0) || !(e < ms)) return 0;
  const env = e < B.inMs ? smooth01(e / B.inMs) : e <= B.holdMs ? 1 : 1 - smooth01((e - B.holdMs) / Math.max(1, ms - B.holdMs));
  return B.lean * x * env;
}
// renderer.ts: her lean now (0 unless a nunchaku press's visual is running; `still` Reduced motion or Safe mode).
export function nunchakuStdLeanOf(game, now) {
  const p = game?.player, v = p?.attackVisual; if (v?.toolAppearance?.kind !== "nunchaku" || !isNunchaku(game.save?.equipment?.secondary)) return 0;
  const until = Math.max(p.attackUntil || 0, p.actionVisualUntil || 0), W = NUNCHAKU_VIEW.swing; if (!(now < until)) return 0;
  const a = v.aim || game.save?.lastAim, l = a ? Math.hypot(a.x, a.y) : 0;
  return nunchakuStdLean(l > .01 ? a.x / l : 0, W.ms - (until - now), !!(game.presentation?.reduceMotion || game.presentation?.safeMode));
}
const smooth01 = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// The sweep laid on the floor for slash record `v` (pure; writes `out`, tiles from her centre along the aim): `near`/`far` the
// capsule's ends (far: the reach it struck), `half` its half width, `bow` the side the crescent bows to (-v.side: where the swing
// began), `R` and `off` the crescent's circle (radius; its centre `mid` along the aim and `off` sideways), `grow` 0..1 the head
// out to `far`, `alpha`. Still: whole and constant.
export function nunchakuSweep(v, still = false, out = {}) {
  const S = NUNCHAKU.slash, SW = NUNCHAKU_VIEW.sweep, e = (S.life - Math.max(0, Number(v?.life) || 0)) * 1000;
  const near = S.near, far = Math.max(near + .05, Number(v?.far) || S.far), half = S.half, L = far - near, R = (L * L / 4 + half * half) / (2 * half), bow = (v?.side || 1) > 0 ? -1 : 1;
  const k = still ? 1 : Math.max(0, Math.min(1, e / SW.growMs)), grow = 1 - (1 - k) * (1 - k) * (1 - k), t0 = SW.growMs + SW.holdMs, life = S.life * 1000;
  out.near = near; out.far = far; out.half = half; out.bow = bow; out.R = R; out.mid = (near + far) / 2; out.off = -bow * (R - half); out.grow = grow;
  out.alpha = still || e <= t0 ? 1 : Math.max(0, 1 - (e - t0) / Math.max(1, life - t0));
  return out;
}
const SWEEP = {}; // nunchakuSweep's scratch (drawing only)
// One slash's sweep on Standard View's floor: the footprint, then the crescent (drawSwoosh) out to the reach.
function drawSweep(ctx, toScreen, s, v, t, still, low) {
  const Q = nunchakuSweep(v, still, SWEEP), SW = NUNCHAKU_VIEW.sweep, dx = v.dx, dy = v.dy, nx = -dy, ny = dx, a = Q.alpha;
  if (!(a > .01)) return;
  const [x0, y0] = screenOf(toScreen, v.x, v.y), reach = Q.near + (Q.far - Q.near) * Q.grow, hw = Q.half * s; // the footprint: the hit capsule as far as the head has reached
  ctx.globalAlpha = a * (v.echo ? SW.footEcho : SW.foot); ctx.fillStyle = elColor(v.el);
  ctx.beginPath(); ctx.moveTo(x0 + (dx * Q.near) * s + nx * hw, y0 + (dy * Q.near) * s + ny * hw); ctx.lineTo(x0 + dx * reach * s + nx * hw, y0 + dy * reach * s + ny * hw);
  ctx.lineTo(x0 + dx * reach * s - nx * hw, y0 + dy * reach * s - ny * hw); ctx.lineTo(x0 + dx * Q.near * s - nx * hw, y0 + dy * Q.near * s - ny * hw); ctx.closePath(); ctx.fill();
  const cx = x0 + (dx * Q.mid + nx * Q.off) * s, cy = y0 + (dy * Q.mid + ny * Q.off) * s; // the crescent's circle
  const aN = Math.atan2(y0 + dy * Q.near * s - cy, x0 + dx * Q.near * s - cx), aF0 = Math.atan2(y0 + dy * Q.far * s - cy, x0 + dx * Q.far * s - cx);
  let dA = aF0 - aN; while (dA > Math.PI) dA -= 2 * Math.PI; while (dA < -Math.PI) dA += 2 * Math.PI; // the short way round, through the bow
  drawSwoosh(ctx, v.el, v.echo, cx, cy, Q.R * s, aN, aN + dA * Math.max(.08, Q.grow), SW.width * s, (v.echo ? SW.echo : SW.alpha) * a, t, still, low);
}
// The swoosh buffer: the leading (outer) edge then the trailing (inner) edge, x/y pairs; one buffer for every swoosh drawn.
const SW_MAX = 16, SW = new Float64Array(4 * (SW_MAX + 1)), SW_CAP = { x: 0, y: 0, n: 0 };
const MODE = Object.freeze({ plain: 0, flame: 1, frost: 2, void: 3 });
const hashOf = (i, m) => ((i * 7 + m * 3) % 5) / 4 - .5; // a fixed jag per point (-.5 .. .5)
// Fills SW for a swoosh round (cx, cy) at radius R from angle a0 (tail) to a1 (head), `W` px wide at its head; `mode` shapes its
// edges (amplitude `amp` of the style's own), `t` the flicker clock (0 when still).
function buildSwoosh(cx, cy, R, a0, a1, W, n, mode, amp, t) {
  const S = NUNCHAKU_VIEW.swoosh, St = NUNCHAKU_VIEW.styles, IN = 2 * (n + 1);
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = a0 + (a1 - a0) * u, w = W * (S.tail + (1 - S.tail) * Math.pow(u, S.grow)), ca = Math.cos(a), sa = Math.sin(a);
    let ro = R * (1 - S.spiral * (1 - u)), ri = ro - w;
    if (mode === MODE.flame && i % 2 === 1 && i < n) ri -= amp * St.flame.tongue * w * (.55 + .45 * Math.sin(t * St.flame.flicker + i * 2.1)); // tongues lick back off the trailing edge
    else if (mode === MODE.flame && i < n) ro += amp * .12 * w * Math.sin(t * St.flame.flicker * .7 + i * 1.3);
    if (mode === MODE.frost && i > 0 && i < n) { if (i % St.frost.every === 1) ro += amp * St.frost.shard * W * (.3 + .7 * u); else if (i % St.frost.every === 2) ri -= amp * .25 * w; } // shard points on the leading edge, notches behind
    if (mode === MODE.void && i > 0 && i < n) { const sh = t ? .25 * Math.sin(t * 9 + i * 1.7) : 0; ro += amp * St.void.jag * W * (hashOf(i, 1) + sh); ri -= amp * St.void.jag * w * (hashOf(i, 4) + .5 - sh); }
    SW[2 * i] = cx + ca * ro; SW[2 * i + 1] = cy + sa * ro; SW[IN + 2 * i] = cx + ca * ri; SW[IN + 2 * i + 1] = cy + sa * ri;
  }
  const ah = a1 + Math.sign(a1 - a0) * S.cap * W / Math.max(1, R), rh = R - W * .45; // the blunt head: curved round past a1
  SW_CAP.x = cx + Math.cos(ah) * rh; SW_CAP.y = cy + Math.sin(ah) * rh; SW_CAP.n = n;
}
function traceSwoosh(ctx) {
  const n = SW_CAP.n, IN = 2 * (n + 1);
  ctx.beginPath(); ctx.moveTo(SW[0], SW[1]); for (let i = 1; i <= n; i++) ctx.lineTo(SW[2 * i], SW[2 * i + 1]);
  ctx.quadraticCurveTo(SW_CAP.x, SW_CAP.y, SW[IN + 2 * n], SW[IN + 2 * n + 1]); for (let i = n - 1; i >= 0; i--) ctx.lineTo(SW[IN + 2 * i], SW[IN + 2 * i + 1]);
  ctx.closePath();
}
function fillSwoosh(ctx, cx, cy, R, a0, a1, W, n, mode, amp, t, color, alpha) {
  if (!(W > .5) || !(R > 1) || !(alpha > .01)) return;
  buildSwoosh(cx, cy, R, a0, a1, W, n, mode, amp, t); ctx.globalAlpha = Math.min(1, alpha); ctx.fillStyle = color; traceSwoosh(ctx); ctx.fill();
}
// One styled swoosh: `el` 0 flame, 1 frost, 2 void, -1 steel; `echo` the Echo's violet ghost. Draws in layers; leaves alpha set.
export function drawSwoosh(ctx, el, echo, cx, cy, R, a0, a1, W, alpha, t = 0, still = false, low = false) {
  const V = NUNCHAKU_VIEW, St = V.styles, n = low ? V.swoosh.lowSeg : V.swoosh.seg, tt = still ? 0 : t, dir = Math.sign(a1 - a0) || 1;
  if (echo || el < 0) { const C = echo ? St.echo : St.steel;
    fillSwoosh(ctx, cx, cy, R + W * .12, a0 - dir * .06, a1, W * 1.35, n, 0, 0, 0, C.glow, alpha * C.glowAlpha);
    fillSwoosh(ctx, cx, cy, R, a0, a1, W, n, 0, 0, 0, C.body, alpha * .85);
    fillSwoosh(ctx, cx, cy, R - W * .08, a0 + dir * .08, a1, W * .42, n, 0, 0, 0, C.core, alpha); return; }
  if (el === 0) { const F = St.flame, fl = tt ? .08 * Math.sin(tt * 13) : 0;
    fillSwoosh(ctx, cx, cy, R + W * .18, a0 - dir * .08, a1, W * (1.45 + fl), n, MODE.flame, 1.2, tt + .4, F.glow, alpha * F.glowAlpha); // the heat's glow
    fillSwoosh(ctx, cx, cy, R + W * .06, a0 - dir * .03, a1, W * 1.12, n, MODE.flame, 1.1, tt + .2, F.red, alpha * .9); // red at the edges
    fillSwoosh(ctx, cx, cy, R, a0, a1, W, n, MODE.flame, 1, tt, F.body, alpha * .95);
    fillSwoosh(ctx, cx, cy, R - W * .05, a0 + dir * .1, a1, W * .62, n, MODE.flame, .6, tt + .9, F.core, alpha);
    fillSwoosh(ctx, cx, cy, R - W * .12, a0 + dir * .3, a1, W * .28, n, 0, 0, 0, F.hot, alpha); return; } // the white-hot heart
  if (el === 1) { const Fr = St.frost;
    fillSwoosh(ctx, cx, cy, R + W * .14, a0 - dir * .06, a1, W * 1.3, n, MODE.frost, .8, 0, Fr.glow, alpha * Fr.glowAlpha);
    fillSwoosh(ctx, cx, cy, R, a0, a1, W, n, MODE.frost, 1, 0, Fr.body, alpha * .92);
    if (!low) { const m = SW_CAP.n, IN = 2 * (m + 1); // facets: each shard's two faces, one lit, one in shadow
      for (let i = 1; i < m; i += Fr.every) { const j = Math.min(m, i + 1), h = Math.max(0, i - 1);
        ctx.globalAlpha = alpha * .85; ctx.fillStyle = Fr.facet; ctx.beginPath(); ctx.moveTo(SW[2 * h], SW[2 * h + 1]); ctx.lineTo(SW[2 * i], SW[2 * i + 1]); ctx.lineTo(SW[IN + 2 * i], SW[IN + 2 * i + 1]); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = alpha * .6; ctx.fillStyle = Fr.deep; ctx.beginPath(); ctx.moveTo(SW[2 * i], SW[2 * i + 1]); ctx.lineTo(SW[2 * j], SW[2 * j + 1]); ctx.lineTo(SW[IN + 2 * i], SW[IN + 2 * i + 1]); ctx.closePath(); ctx.fill(); } }
    fillSwoosh(ctx, cx, cy, R - W * .04, a0 + dir * .12, a1, W * .4, n, 0, 0, 0, Fr.core, alpha * .9);
    fillSwoosh(ctx, cx, cy, R - W * .06, a0 + dir * .35, a1, W * .16, n, 0, 0, 0, Fr.hot, alpha);
    if (!low) { ctx.fillStyle = Fr.glint; for (let k = 0; k < 4; k++) { // glints: four-point stars along it
      const u = .22 + k * .22, a = a0 + (a1 - a0) * u, r = R - W * (.1 + .3 * ((k * 3) % 4) / 3) * (.3 + u), g = W * (.16 + .1 * u) * (still ? .8 : .45 + .55 * Math.abs(Math.sin(t * 7 + k * 2.3))), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      ctx.globalAlpha = alpha; ctx.beginPath(); ctx.moveTo(x, y - g); ctx.lineTo(x + g * .22, y); ctx.lineTo(x, y + g); ctx.lineTo(x - g * .22, y); ctx.closePath(); ctx.moveTo(x - g, y); ctx.lineTo(x, y + g * .22); ctx.lineTo(x + g, y); ctx.lineTo(x, y - g * .22); ctx.closePath(); ctx.fill(); } }
    return; }
  const Vd = St.void; // a rent in space
  fillSwoosh(ctx, cx, cy, R + W * .2, a0 - dir * .1, a1, W * 1.5, n, MODE.void, 1.3, tt, Vd.glow, alpha * Vd.glowAlpha); // the distortion round it
  fillSwoosh(ctx, cx, cy, R + W * .04, a0, a1, W * 1.08, n, MODE.void, 1, tt, Vd.body, alpha); // the magenta rim
  fillSwoosh(ctx, cx, cy, R - W * .02, a0 + dir * .03, a1, W * .96, n, MODE.void, .95, tt + .3, Vd.hot, alpha * .8); // its pink inner lip
  fillSwoosh(ctx, cx, cy, R - W * .07, a0 + dir * .06, a1, W * .84, n, MODE.void, .9, tt + .6, Vd.core, alpha); // the dark of the tear
  if (!low) { fillSwoosh(ctx, cx, cy, R - W * .2, a0 + dir * .3, a1, W * .3, n, 0, 0, 0, Vd.inner, alpha * .9);
    ctx.fillStyle = Vd.star; for (let k = 0; k < 5; k++) { // faint stars inside
      const u = .3 + k * .15, a = a0 + (a1 - a0) * u, w = W * (NUNCHAKU_VIEW.swoosh.tail + Math.pow(u, NUNCHAKU_VIEW.swoosh.grow)), r = R - W * .1 - w * (.25 + .12 * (k % 3)), z = Math.max(1, W * (k % 2 ? .07 : .1));
      ctx.globalAlpha = alpha * (still ? .8 : .45 + .55 * Math.abs(Math.sin(t * 5 + k * 1.9))); ctx.fillRect(cx + Math.cos(a) * r - z / 2, cy + Math.sin(a) * r - z / 2, z, z); } }
}
const lowTier = (game) => game?.presentation?.effectiveQuality === "low";
// Close View cards: one spec per pooled slash or crescent, made the first time it is drawn there (the pools are fixed).
const CARDS = new WeakMap(), noModel = () => null;
function cardOf(q, slash) {
  let c = CARDS.get(q); if (c) return c;
  const K = NUNCHAKU_VIEW.card;
  c = { source: q, x: 0, y: 0, lift: 0, height: K.height, spriteScale: K.scale, solid: false, t: 0, still: false, low: false, sample: noModel, draw: null };
  c.draw = slash ? (ctx, unit) => slashCard(ctx, unit, q, c) : (ctx, unit) => crescentCard(ctx, unit, q, c);
  CARDS.set(q, c); return c;
}
const crescentAlpha = (c) => { const V = NUNCHAKU_VIEW.crescent; return Math.max(0, Math.min(1, c.age / V.fadeIn, c.left / V.fadeOut)) * (c.echo ? V.echo : 1); };
function crescentCard(ctx, unit, q, c) { // an arch standing over the floor, its tail on the side the swing began
  if (!q.on) return; const V = NUNCHAKU_VIEW, R = V.card.radius * unit, side = q.side || 1, up = -Math.PI / 2;
  ctx.save(); drawSwoosh(ctx, q.el, q.echo, q.x * unit, (q.y - V.card.lift) * unit + R * .55, R, up - side * V.crescent.arc, up + side * V.crescent.arc, V.crescent.width * unit, crescentAlpha(q), c.t, c.still, c.low); ctx.restore();
}
function slashCard(ctx, unit, v, c) { // the slash stood up: a near-vertical swoosh, tilted to the press's side, its head sweeping down
  if (!v.on) return; const V = NUNCHAKU_VIEW, S = NUNCHAKU.slash, R = V.trail.radius * 1.3 * unit, side = v.side || 1, base = side > 0 ? 0 : Math.PI, tilt = side * S.tilt * DEG;
  const e = (S.life - v.life) * 1000, k = c.still ? 1 : Math.max(.15, Math.min(1, e / V.swing.whip)), a0 = base - side * 1.0 + tilt, a1 = a0 + side * 2 * k;
  const fade = c.still ? 1 : Math.max(0, Math.min(1, v.life / Math.max(.01, S.life - V.swing.whip / 1000)));
  ctx.save(); drawSwoosh(ctx, v.el, v.echo, (v.x + v.dx * V.card.reach) * unit - side * R * .8, (v.y + v.dy * V.card.reach - V.card.lift) * unit, R, a0, a1, V.trail.width * 1.3 * unit, V.trail.alpha * fade, c.t, c.still, c.low); ctx.restore();
}
export function drawNunchaku(ctx, game, toScreen, s, t = 0, capture = null) {
  const N = game?.nunchaku; if (!N) return;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = lowTier(game), S = NUNCHAKU.slash, V = NUNCHAKU_VIEW, cap = capture?.captureActor;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const v of N.slashes) { // the slash's sweep on the floor, sized to what it struck (Close View: the slash stood up)
    if (!v.on) continue;
    if (cap && !v.echo) { const c = cardOf(v, true); c.x = v.x + v.dx * V.card.reach; c.y = v.y + v.dy * V.card.reach; c.t = t; c.still = still; c.low = low; if (cap(c)) continue; }
    drawSweep(ctx, toScreen, s, v, t, still, low);
  }
  for (const c of N.crescents) {
    if (!c.on) continue;
    if (cap) { const k = cardOf(c, false); k.x = c.x; k.y = c.y; k.t = t; k.still = still; k.low = low; if (cap(k)) continue; }
    const C = V.crescent, R = C.radius * s, h = Math.atan2(c.dy, c.dx), side = c.side || 1, [cx, cy] = screenOf(toScreen, c.x - c.dx * C.back * C.radius, c.y - c.dy * C.back * C.radius);
    drawSwoosh(ctx, c.el, c.echo, cx, cy, R, h - side * C.arc, h + side * C.arc, C.width * s, crescentAlpha(c), t, still, low);
  }
  ctx.globalAlpha = 1;
  for (const b of N.bursts) {
    if (!b.on) continue; const k = 1 - Math.max(0, b.life) / NUNCHAKU.prismatic.life, [x, y] = screenOf(toScreen, b.x, b.y), r = NUNCHAKU.prismatic.radius * s * (still ? 1 : 1 - .7 * k);
    ctx.globalAlpha = .8 * (1 - k * .6); ctx.lineWidth = Math.max(2, s * .07);
    for (let el = 0; el < 3; el++) { ctx.strokeStyle = b.el >= 0 ? elColor(el) : NUNCHAKU.colors.steel; ctx.beginPath(); ctx.arc(x, y, r * (1 - el * .18), 0, 7); ctx.stroke(); }
  }
  const tc = torrentCharge(game);
  if (tc && game.player) { const p = game.player, [x, y] = screenOf(toScreen, p.x + .5, p.y + .45); ctx.globalAlpha = .85; ctx.lineWidth = Math.max(2, s * .05); ctx.strokeStyle = tc.perfect ? "#ffd36a" : elColor(Math.floor(t * 6) % 3); ctx.beginPath(); ctx.arc(x, y, s * .62, -Math.PI / 2, -Math.PI / 2 + tc.fill * Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}
function stave(ctx, s, x0, y0, x1, y1) { // one stave mid-swing: a dark outline, the wood, a lighter grain
  const Wv = NUNCHAKU_VIEW.swing; ctx.strokeStyle = Wv.outline; ctx.lineWidth = Math.max(3, s * .1); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = Wv.wood; ctx.lineWidth = Math.max(2, s * .07); ctx.stroke(); ctx.strokeStyle = Wv.grain; ctx.lineWidth = Math.max(1, s * .02); ctx.stroke();
}
// The pair in her hand (Standard View): two short staves on a chain. `leftMs` (>= 0 while a press's visual runs: its
// actionVisualUntil less now) whips them round through the slash's angle (swingAngle), the held stave leading, the chain
// taut, the free stave flung out; `still` (Reduced motion, Safe mode) draws the swing at its end.
export function drawNunchakuStd(ctx, cx, cy, s, facing, swinging = false, aim = null, side = 1, leftMs = -1, still = false) {
  const C = NUNCHAKU.colors, Wv = NUNCHAKU_VIEW.swing, f = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[facing] || [0, 1];
  const al = swinging && aim ? Math.hypot(aim.x, aim.y) : 0, ax = al > .01 ? aim.x / al : f[0], ay = al > .01 ? aim.y / al : f[1];
  ctx.save(); ctx.lineCap = "round";
  if (swinging && leftMs >= 0) {
    const V = NUNCHAKU_VIEW, P = V.pair, B = V.body, e = Wv.ms - leftMs, aim = Math.atan2(ay, ax), sd = side < 0 ? -1 : 1, th = pairAngle(aim, sd, e, still), lead = th + sd * Wv.lead;
    const lean = nunchakuStdLean(ax, e, still), pv = cy + s * .45; if (lean) { ctx.translate(cx, pv); ctx.rotate(lean); ctx.translate(-cx, -pv); } // leaning with her body (renderer.ts tips the sprite the same way)
    const ha = aim + (th - aim) * P.follow, px = cx + Math.cos(ha) * s * P.reach, py = cy + Math.sin(ha) * s * P.reach * .6 + s * .08; // the hand carried round with the swing
    const sx = cx + Math.cos(ha) * s * B.shoulder, sy = cy + Math.sin(ha) * s * B.shoulder * .6 - s * B.rise; // her shoulder, turned toward the blow
    ctx.strokeStyle = Wv.outline; ctx.lineWidth = Math.max(3, s * .1); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(px, py); ctx.stroke(); // the arm thrown out
    ctx.strokeStyle = B.sleeve; ctx.lineWidth = Math.max(2, s * .075); ctx.stroke(); ctx.fillStyle = B.skin; ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, s * .045), 0, 7); ctx.fill(); // the fist on the stave
    const ex = px + Math.cos(lead) * s * Wv.held, ey = py + Math.sin(lead) * s * Wv.held, bx = ex + Math.cos(th) * s * Wv.chain, by = ey + Math.sin(th) * s * Wv.chain, tx = bx + Math.cos(th) * s * Wv.free, ty = by + Math.sin(th) * s * Wv.free;
    stave(ctx, s, px, py, ex, ey);
    ctx.strokeStyle = Wv.link; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(bx, by); ctx.stroke(); // the chain
    stave(ctx, s, bx, by, tx, ty);
    ctx.fillStyle = Wv.cap; ctx.beginPath(); ctx.arc(tx, ty, Math.max(1.5, s * .04), 0, 7); ctx.fill(); // the free stave's iron cap
    ctx.restore(); return;
  }
  const hx = cx + ax * s * .22 - ay * s * .14 * side, hy = cy + ay * s * .12 + s * .1, len = s * .26;
  ctx.strokeStyle = C.wood; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - ay * len * .2, hy + len * .9); ctx.stroke(); // the held stave
  const ex = hx - ay * len * .2, ey = hy + len * .9, bx = swinging ? ex + ax * len * 1.1 : ex + s * .06, by = swinging ? ey + ay * len * 1.1 : ey + s * .12;
  ctx.strokeStyle = C.chain; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(bx, by); ctx.stroke(); // the chain
  ctx.strokeStyle = C.wood; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + (swinging ? ax : .2) * len, by + (swinging ? ay : .9) * len); ctx.stroke(); // the free stave
  ctx.restore();
}
// The rack (renderer.ts world objects): a little wooden stand, the pair hanging from its bar; a soft three-colour glow while it waits.
export function drawNunchakuRack(ctx, o, s, now = 0) {
  const C = NUNCHAKU.colors, cx = (o.x + .5) * s, cy = (o.y + .7) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 460 + o.x);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(NUNCHAKU_FIND.drawn, NUNCHAKU_FIND.drawn); ctx.translate(-cx, -cy);
  if (!open) { ctx.globalAlpha = .16 + .12 * pulse; for (let el = 0; el < 3; el++) { ctx.fillStyle = elColor(el); ctx.beginPath(); ctx.arc(cx + (el - 1) * s * .14, cy - s * .42, s * .3, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .05, s * .3, s * .08, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#4a3220"; ctx.fillRect(cx - s * .28, cy - s * .7, s * .06, s * .72); ctx.fillRect(cx + s * .22, cy - s * .7, s * .06, s * .72); ctx.fillRect(cx - s * .3, cy - s * .72, s * .6, s * .06); // the stand and its bar
  if (!open) { ctx.lineCap = "round"; ctx.strokeStyle = C.chain; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(cx - s * .08, cy - s * .66); ctx.lineTo(cx, cy - s * .58); ctx.lineTo(cx + s * .08, cy - s * .66); ctx.stroke();
    ctx.strokeStyle = C.wood; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.moveTo(cx - s * .1, cy - s * .6); ctx.lineTo(cx - s * .12, cy - s * .26); ctx.moveTo(cx + s * .1, cy - s * .6); ctx.lineTo(cx + s * .12, cy - s * .26); ctx.stroke(); }
  ctx.restore();
}
registerFindObject("nunchaku", nunchakuRackObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
