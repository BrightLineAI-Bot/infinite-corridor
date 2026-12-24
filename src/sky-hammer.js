// The Sky Crash (Tim, 2026-11-30): a Might + Focus primary, a broken lump of fallen star on a haft, carried over one shoulder in
// one hand. This module holds its numbers, its rare finds (one at every Infinite tier), the slam's fixed pools (light spears,
// Echo afterimage hammers and their novas, the impact flashes), Heightened Senses and the drawings; game.ts, weapon-arts.ts
// (Impact Crater) and awakened-arts.ts (the Starfall wave) call it.
//
// THE SLAM (SKY_HAMMER.slam): the slowest primary per swing, with the biggest hits. A press raises the hammer and, `windupMs`
// later, brings it down `reach` ahead: every foe within `radius` of the impact takes a physical blow (game.ts hammerBlow ->
// artBlow: the weapon's glyphs, on-hit Echoes, the stagger; a foe that holds its ground is never knocked). The next press waits
// `ms` (glyph cooldown, armour speed and Heightened Senses shorten it). Scales with Might and Focus together (items.ts
// SCALING_BLENDS["might+magic"]).
//
// LIGHT SPEARS (SKY_HAMMER.spears): every slam raises `count` spears of light from the ground in a ring round the impact. Each
// rises for `rise` s, then flies at `speed`, turning at most `turn` rad/s toward its foe: the locked target if there is one
// (every spear), else the nearest foes within `seek` of the impact, one spear each in turn. It pierces (a per-foe hit list of
// `maxHits`), and once it has struck its own foe (or that foe is gone) it flies straight on for `after` tiles and fades. Walls
// end it. Magic damage (game.ts hammerMagic: `share` of the weapon's magic power, hammerMagicPower).
//
// ECHO GLYPHS (SKY_HAMMER.echoes): each Echo glyph in the hammer (up to `max`) adds an afterimage hammer that falls on the same
// spot `firstMs` (then `gapMs` more) after the slam, at the Echo's share (`shares`), as the Iron Fists' afterimage punches do. An
// afterimage is an Echo copy (no new hit; no stagger) and raises no spears; instead each makes a small nova round the Wayfarer
// (`nova`: magic, `share` of the magic power, within `radius`). The novas are pulses (Tim, 2026-12-03, follow-up: the Atlas
// Stone's route): each foe a nova strikes takes the weapon's glyphs as Echo strikes and the on-hit Echoes (game.ts hammerNova,
// a source that is not melee), through the pulse gate below on the novas' own table (`pulse`: a per-foe `icd`, a `perSecond`
// budget saved up to `burst`); a nova that strikes throws one Volatile burst with Volatile in the hammer (Comet: PULSE_COMET).
//
// AWAKENED (the Starfall wave, weapon-arts.ts AWAKENED_ARTS.moves["starfall-wave"]): every third slam also rolls a wave of light
// forward, the Blunderbuss's great Arc Wave crescent (tool-forms.ts arcWaveTouches; game.ts launchStarWave), `wave.share` of the
// magic power, piercing. Up (Impact Crater selected too): wider and a little stronger.
//
// IMPACT CRATER (SKY_HAMMER.crater; weapon-arts.ts WEAPON_ARTS.arts["impact-crater"]): armed by three presses like every art, held
// to raise the hammer through the standard charge (the ring, the perfect window at 2.6, Gathered Breath), let go to slam a crater
// that erupts: a physical blow on every foe within `radius`, and a ring of `spears` light spears (magic, `spearShare` of the
// release's magic power, homing as the slam's). Damage taken while it charges (after mitigation; what the robot's plating or the
// Strider Rig's soaks counts too) stores wrath (weapon-arts.ts): +`perShare` slam damage per share of maximum health taken, up to
// `cap`, multiplied on top of the release share, on both the blow and the spears. Released empty-handed of wrath it is a plain art.
//
// HEIGHTENED SENSES (SKY_HAMMER.senses; the hammer only): each slam that lands raises the hammer's attack speed by `per`, up to
// `cap`; `decay` s without a hammer hit (slam, spear, afterimage or crater) and the stacks are lost. It speeds the Sky Crash's
// cadence alone. Saved (playerRuntime.skyHammer) so a reload resumes it.
//
// FINDS (SKY_HAMMER_FIND): rare world finds, one at every Infinite tier (Aperture tier) the Wayfarer reaches: never a tier
// milestone, never forged. The tier-t find is chosen, the first time tier t is reached, from the seed among sections not yet
// explored on a ring that widens with the tier; it is laid after generation as the very last object of its section, on new ground
// only (game.ts loadArea, after the Strider Rig's wreck). Versioned key; a new placement rule takes a new key.
//
// Save (additive at schema 14; ensureSkyHammer, called by types.ts freshSave and migrateSave): save.skyHammer =
//   { v: 1, unlocked: bool, finds: [{ t, i, rx, ry, state: "waiting" | "opened" | "none", x?, y? }] } (at most one a tier). Unknown
//   fields kept. `unlocked`: a find has been taken, so the hammer drops as loot from then on (items.ts FOUND_LOOT).
// Bounds: spears, afterimages, novas and flashes are fixed pools made once per Game and reused; runtime only (a reload, a new
// area or a death clears them; the slam's wind-up is dropped too, as a whip's lingering lash is). No per-frame allocation.
import { homePass, registerFindObject, annexHome } from "./relic-hunter.js?v=r1420-eb48fc1129be"; // re-homing's pass-on (2026-12-21)
import { hashSeed, rng } from "./random.js?v=r1420-eb48fc1129be";
import { strongRelicItem, strongChance } from "./relic-trade.js?v=r1420-eb48fc1129be"; // (2026-12-24) RELIC_POWER: now and then a find stronger than her equipped piece
import { FIND_PLACE, reachableFindTile, settleFindSpot } from "./landscape.js?v=r1420-eb48fc1129be"; // where a find may stand (reachable ground)

export const SKY_HAMMER = Object.freeze({
  name: "Sky Crash", key: "primary-sky-hammer", property: "star",
  text: "A broken lump of fallen star bound to an iron haft. Each slow, heavy slam calls spears of light up out of the ground that hunt your foes.",
  // items.ts PRIMARY_PROFILES["primary-sky-hammer"]: the base of a hit; `range`/`arc` are what other copies of a swing read.
  profile: Object.freeze({ shape: "slam", range: 1.9, arc: 150, damage: 14 }),
  // The slam: `ms` between presses (the slowest primary: the Verge Cleaver's steps are .4-.95 s), the raise before the impact,
  // the impact `reach` ahead and its `radius`, the blow's `share` of a normal hit, its stagger and knock. `durationMs`: the drawn swing.
  slam: Object.freeze({ ms: 1150, windupMs: 300, reach: .95, radius: 1.45, share: 2, stun: .4 /* on an ordinary foe; game.ts artBlow gives a boss or elite a quarter */, knock: .3, durationMs: 640 }),
  magic: Object.freeze({ base: 8 }), // the weapon's magic power: `base` + the magic channel's bonus (the blend), × glyph damage × armour spell damage
  spears: Object.freeze({ count: 3, share: .7, ring: .7, rise: .16, speed: 12, turn: 9, seek: 7, radius: .34, maxHits: 6, after: 1.6, life: 1.6, stun: .06 }),
  echoes: Object.freeze({ max: 2, firstMs: 150, gapMs: 140, shares: Object.freeze([.5, .3]), fall: .26, nova: Object.freeze({ radius: 1.7, share: .4, stun: .08 }) }),
  // The novas' pulse gate (pulseGate below; follow-up 2026-12-03): their glyph and on-hit procs reach a foe at most once each
  // `icd` s (shorter than the stone's: the two afterimages fall `gapMs` apart) and `perSecond` in all, `burst` saved up; a nova
  // past either still lands its damage. `volatile`: the one Volatile burst a striking nova throws round her (`radius` tiles,
  // `share` of the nova's blow; Charged Air and armour burst radius widen it, game.ts hammerBurstScale).
  pulse: Object.freeze({ icd: .1, perSecond: 6, burst: 6, volatile: Object.freeze({ radius: 1.2, share: .5 }) }),
  wave: Object.freeze({ share: .8, speed: 8.5, range: 6.5, half: 1.15, pierce: 16, color: "#ffc93c", up: Object.freeze({ half: 1.5, share: .15 }) }), // `share` of the magic power: at the crescent's weight (weapon-arts.ts AWAKENED_ARTS balance pass)
  crater: Object.freeze({ radius: 2.2, share: 1, spears: 6, spearShare: .6, ring: 1.3, stun: .5, knock: .4, poseMs: 640,
    wrath: Object.freeze({ perShare: 1, cap: 1 }) }), // +1% slam damage per 1% of maximum health taken while charging, up to +100%
  // Heightened Senses: `per` a landed slam up to `cap`; lost `decay` s after the last hammer hit, `long` with Gathered Breath (any
  // charge glyph: game.ts chargeQuicken below 1) so there is room to arm and charge between swings. While Impact Crater charges
  // the clock stands still (Tim, 2026-11-30), and its release is a hit.
  senses: Object.freeze({ per: .05, cap: .4, decay: 1.5, long: 2.5 }),
  pools: Object.freeze({ spears: 24, hammers: 4, novas: 6, flashes: 6 }),
  item: Object.freeze({ tier: "epic", above: 2 }), // a found hammer: its tier and its power `above` the Wayfarer's level
  look: Object.freeze({ haft: "#4a3a2c", band: "#c9a45c", rock: "#4d4852", rockHi: "#7c7684", rockDark: "#221f27", crack: "#5fb8ff", crackCore: "#dff3ff", glow: "#bfe4ff", /* Tim, 2026-11-30: blue veins of light all through the rock */
    // Tim, 2026-11-30: blue and gold. The gear is blue (the veins, the shield's sigil); what the Wayfarer's strength makes is
    // golden magic with blue accents: STAR_PALETTE's gold core and blue rim on the spears, novas, the wave, impacts and craters.
    spear: "#ffc93c", spearCore: "#fff1b8", spearGlow: "#4fa8ff", nova: "#ffc93c", novaCore: "#4fa8ff", impact: "#ffc93c", crater: "#ffb02e", ghost: "#7cc4ff",
    senses: "#ffd36b", sensesOff: "#4a3f2a", wrath: "#ffe066" /* Impact Crater's stored damage: brighter gold */, drawn: 1 }),
});

// The visual passes (Tim, 2026-12-02: "a AAA feel" in both views). Presentation only: no hit area, timing or number above reads
// it. `std`: Standard View's swing as shares of the drawn swing (slam.durationMs): a dip back (`dip`, the head lowered `dipBack`
// rad behind her) for anticipation, the raise to overhead by `raise`, the fall accelerating onto the ground at `contact` (the
// impact: slam.windupMs of durationMs), a held contact with a small rebound (`rebound` rad) to `settle`, then home onto the shoulder by
// `home`. `impact`: the impact frame (a hard gold-white burst for its first `frame` s), the dust (`dust` puffs) and the shock
// ring; `shake`: Standard View's existing screen shake (game.spinoShake, renderer.ts; none under reduced motion or safe mode),
// `power` for `ms`. `close`: Close View's lifted effects (close-view.ts captureActor; close-view-companion-models.ts
// SKY_EFFECT_MODELS): a spear rises out of the ground from `sunk` tiles under it to `stand`, tips over for `tilt` s, then flies
// at `lift`; an afterimage hammer falls from `fall` tiles; the shock ring spreads from `shock[0]` to `shock[1]` of the impact's
// radius and sinks `sink` tiles into the ground as it fades (a lit model is never dithered: it shrinks or sinks instead). `veins`: the Close View veins' heat (close-view-models.ts writeCloseViewHeroGear): `idle` at rest breathing by `breath`
// at `breathHz`, `windup` at the top of the raise, 1 on the impact, `charge` while Impact Crater is held (to 1 at full).
export const SKY_HAMMER_VIEW = Object.freeze({
  std: Object.freeze({ dip: .09, dipBack: .42, raise: .36, contact: SKY_HAMMER.slam.windupMs / SKY_HAMMER.slam.durationMs, settle: .62, rebound: .14, home: .82 }),
  impact: Object.freeze({ frame: .07, rays: 8, dust: 7, shock: Object.freeze([.35, 1.2]) }),
  shake: Object.freeze({ power: .22, ms: 150, crater: .4 }),
  close: Object.freeze({ sunk: .62, stand: .22, tilt: .06, lift: .62, fall: 1.7, ghostAlpha: .72, shock: Object.freeze([.4, 1.15]), sink: .3, height: 1.3 }),
  veins: Object.freeze({ idle: .38, breath: .1, breathHz: .35, windup: .85, charge: .55 }),
});

// The rare finds (SKY_HAMMER_FIND; the Storm Winder's STORM_WINDER_FIND uses the same rules through these helpers): `ring` is
// the distance band (|rx| + |ry| sections from Ember Refuge) for tier t: [min + perTier × t, max + perTier2 × t], capped at
// `cap`. `tiers`: the most tiers kept (APERTURE_BANDS has 40).
export const SKY_HAMMER_FIND = Object.freeze({
  v: 1, key: "sky-hammer-find:v1", kind: "fallenStar", tiers: 40,
  ring: Object.freeze({ min: 3, max: 9, perTier: 1, perTier2: 2, cap: 60 }), // at tier 0 inside every one-a-world find's ring (the nearest, the Infector hive, starts at 10)
  tries: 48, scent: 1, away: 5, edge: 2,
  name: "A fallen star", opened: "A cooled star crater", action: "Pull the hammer from the crater", drawn: 1.25,
  scentText: (way) => `Starlight pooled on the ground and a smell of struck flint: something fell from the sky to the ${way}, a section off.`,
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

// ---------------------------------------------------------------- the pulse gate (shared: atlas-stone.ts pulseProc, the novas)
// A pulse (a burst, a ring, a nova) takes the glyphs as Echo strikes and the on-hit Echoes only through this gate: foe `e` at most
// once each `P.icd` s (its last proc in `procAt`, a WeakMap: nothing kept for a foe that is gone, never saved) and `K.budget`
// procs in all, refilled `P.perSecond` a second up to `P.burst` (refillPulse, every frame). True when the proc goes through.
export function pulseGate(K, P, procAt, e, now) {
  if (!K || !e || typeof e !== "object") return false;
  const last = procAt.get(e); if (Number.isFinite(last) && now - last < P.icd * 1000 && now >= last) return false;
  if (!(K.budget >= 1)) return false;
  K.budget -= 1; procAt.set(e, now); return true;
}
export const refillPulse = (K, P, t) => { K.budget = Math.min(P.burst, (Number(K.budget) || 0) + P.perSecond * t); };
// Glyphs.ts Comet on a pulse's Volatile burst: `radius` times as wide, `damage` times as strong.
export const PULSE_COMET = Object.freeze({ radius: 1.6, damage: 1.5 });
// One Volatile burst at (x, y): `v` the host's Volatile ({ on, comet }, or null), `P` its table ({ radius, share }), `scale` the
// burst radius (Charged Air, armour), `amount` the blow it bursts from. True when it burst.
export function pulseVolatile(game, v, P, scale, x, y, amount, now) {
  if (!v || !v.on || typeof game?.glyphWorld !== "function") return false;
  const k = v.comet ? PULSE_COMET.damage : 1, r = P.radius * (v.comet ? PULSE_COMET.radius : 1) * scale;
  game.glyphWorld(now).blast(x, y, r, Math.max(1, Math.round(amount * P.share * k)), { burst: true, chained: true }); return true;
}
// The novas' gate (game.ts hammerNova asks), on the hammer's own budget and table.
const NOVA_AT = new WeakMap();
export const novaProc = (game, e, now) => pulseGate(game?.skyHammer, SKY_HAMMER.pulse, NOVA_AT, e, now);
export const isSkyHammer = (item) => !!item && (item.id === SKY_HAMMER.key || item.name === SKY_HAMMER.name || String(item.id || "").startsWith(`${SKY_HAMMER.key}-`));

// ---------------------------------------------------------------- tiered finds (shared with storm-winder.ts)
function normalTierFind(f, F) {
  if (!plain(f) || !Number.isInteger(f.t) || f.t < 0 || f.t >= F.tiers || !["waiting", "opened", "none", TIER_KEEP.retired].includes(f.state)) return null;
  if (f.state !== "none" && !(Number.isInteger(f.rx) && Number.isInteger(f.ry))) return null;
  const out = { ...f, i: Math.max(0, Math.floor(Number(f.i) || 0)) };
  if (!(Number.isFinite(out.x) && Number.isFinite(out.y))) { delete out.x; delete out.y; }
  return out;
}
// Normalises save[field] = { v: 1, finds: [...] } (one record a tier, in tier order; unknown fields kept).
export function ensureTierFinds(save, field, F) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save[field]) ? save[field] : {}, seen = new Set(), finds = [];
  for (const f of Array.isArray(raw.finds) ? raw.finds.slice(0, F.tiers * 2) : []) { const q = normalTierFind(f, F); if (q && !seen.has(q.t)) { seen.add(q.t); finds.push(q); } }
  finds.sort((a, b) => a.t - b.t);
  save[field] = { ...raw, v: 1, unlocked: raw.unlocked === true || finds.some((f) => f.state === "opened"), finds }; // `unlocked`: found once, it joins the drops (items.ts FOUND_LOOT)
  return save[field];
}
// The i-th candidate section for tier t: a ring for the tier, a place round it, both from the seed. Pure.
export function tierFindCandidate(F, seed, t, i) {
  const R = F.ring, lo = Math.min(R.cap, R.min + R.perTier * t), hi = Math.max(lo, Math.min(R.cap, R.max + R.perTier2 * t));
  const h = hashSeed(`${seed}:${F.key}:${t}:${i}`), d = lo + (h % (hi - lo + 1)), q4 = (h >>> 8) % (4 * d), q = Math.floor(q4 / d), k = q4 % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
const findAt = (rec, t) => { for (const f of rec.finds) if (f.t === t) return f; return null; };
const taken = (rec, rx, ry, not = null) => { for (const f of rec.finds) if (f !== not && f.state !== "none" && f.rx === rx && f.ry === ry) return true; return false; };
// Chooses tier t's find (the first candidate from `from` not explored and not another tier's section), or re-chooses from `from`.
function chooseTierFind(save, rec, F, t, from = 0, prior = null) {
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + F.tries; i++) {
    const c = tierFindCandidate(F, save.seed, t, i); if (explored[`${c.rx},${c.ry}`] || taken(rec, c.rx, c.ry, prior)) continue;
    if (prior) { Object.assign(prior, { i, rx: c.rx, ry: c.ry, state: "waiting" }); delete prior.x; delete prior.y; delete prior.place; delete prior.from; return prior; }
    const f = { t, i, rx: c.rx, ry: c.ry, state: "waiting" }; rec.finds.push(f); rec.finds.sort((a, b) => a.t - b.t); return f;
  }
  if (prior) { prior.state = "none"; delete prior.x; delete prior.y; delete prior.place; delete prior.from; return prior; }
  const f = { t, i: from, state: "none" }; rec.finds.push(f); rec.finds.sort((a, b) => a.t - b.t); return f;
}
// One waiting copy a relic (Tim, 2026-12-24: "we don't need 3 repeats of the same weapon... if we get a new relic tier... just
// replace the old tier with the newer tier... I didn't realize I was hunting the same relic over and over again"). TIER_KEEP: of a
// relic's tier finds only the highest tier still counts; every find still waiting below the highest tier chosen or taken (a
// `waiting` or `opened` record) is retired (`state: "retired"`, `by`: the tier that replaced it): it no longer shows, leads, is
// sensed or is laid. One laid in the section being loaded (`keep`: she may be standing beside it) waits for the next load
// elsewhere; an object of one already in a loaded area can still be taken (openTierFind). Opened finds stay opened; the kept
// copy's choice and placement are unchanged. Runs on every load where the finds are chosen and laid (layTierFinds → chooseTierFinds with `keep`), so it is in the save
// and a reload resumes it exactly.
export const TIER_KEEP = Object.freeze({ version: 1, retired: "retired" });
export function retireTierFinds(rec, keep = null) {
  let top = -1, n = 0; for (const f of rec.finds) if ((f.state === "waiting" || f.state === "opened") && f.t > top) top = f.t;
  for (const f of rec.finds) {
    if (f.state !== "waiting" || f.t >= top) continue;
    if (keep && f.rx === keep.rx && f.ry === keep.ry && Number.isFinite(f.x)) continue;
    f.state = TIER_KEEP.retired; f.by = top; n++;
  }
  return n;
}
// Every tier up to `tier` (the Aperture tier now) has its find chosen; given `keep` (the section being loaded, or null), the older
// copies still waiting are retired (TIER_KEEP). Returns the record.
export function chooseTierFinds(save, field, F, tier, keep = undefined) {
  const rec = plain(save?.[field]) && save[field].v === 1 && Array.isArray(save[field].finds) ? save[field] : ensureTierFinds(save, field, F); if (!rec) return null;
  const top = Math.min(F.tiers - 1, Math.max(0, Math.floor(Number(tier) || 0)));
  for (let t = 0; t <= top; t++) if (!findAt(rec, t)) chooseTierFind(save, rec, F, t);
  if (keep !== undefined) retireTierFinds(rec, keep); // the game's loads (layTierFinds) retire; a bare choice (a probe, a lead's look) only chooses
  return rec;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map, F) { // the tiles a tier find's own rule allows, in map order
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = F.edge;
  const used = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const q of map.tiles) if (q && !q.blocked && !q.environment && !q.structure && !q.chasm && !q.elev && q.x >= E && q.y >= E && q.x < w - E && q.y < h - E && Math.hypot(q.x - entry.x, q.y - entry.y) >= F.away && !used.has(`${q.x},${q.y}`) && !HAZARD.test(String(q.kind))) open.push(q);
  return open;
}
// The find's tile (FIND_PLACE.v 2: reachable; landscape.ts reachableFindTile keeps the hash's own tile when it is).
function openSpot(map, seed, rx, ry, F, t) { return reachableFindTile(map, openTiles(map, F), hashSeed(`${seed}:${F.key}-at:${t}:${rx},${ry}`)); }
export const tierFindObject = (F, f) => ({ id: `${F.kind}:${f.t}:${f.rx},${f.ry}`, kind: F.kind, tier: f.t, name: f.state === "opened" ? F.opened : F.name, x: f.x, y: f.y, state: f.state === "opened" ? "opened" : "closed", actions: f.state === "opened" ? [] : ["open"], actionLabels: { open: F.action } });
// game.ts loadArea, after every other find: the tier finds waiting in (rx, ry) (`firstSeen`: no atlas record before this load).
// A waiting find whose section turns out to be a town, or to have no open ground, passes to its next candidate. Returns how many
// were laid.
export function layTierFinds(map, save, field, F, tier, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return 0;
  const rec = chooseTierFinds(save, field, F, tier, { rx, ry }); if (!rec) return 0;
  let n = 0;
  for (const f of rec.finds) {
    if (f.state === "none" || f.state === TIER_KEEP.retired || f.rx !== rx || f.ry !== ry || annexHome(f)) continue; // (2026-12-21) one kept in a crossing is laid there (treasure-annex.ts), never in the open
    if (!Number.isFinite(f.x)) {
      if (f.state !== "waiting") continue;
      const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry, F, f.t) : null;
      if (!at) { if (!homePass(save, f, field, f.t)) chooseTierFind(save, rec, F, f.t, f.i + 1, f); continue; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
      f.x = at.x; f.y = at.y; f.place = FIND_PLACE.v;
    } else if (!(f.place >= FIND_PLACE.v)) settleFindSpot(map, f, openTiles(map, F)); // laid before FIND_PLACE.v 2: a waiting find in a walled pocket moves once to reachable ground
    const id = `${F.kind}:${f.t}:${f.rx},${f.ry}`; if (map.objects?.some((o) => o.id === id)) continue;
    (map.objects ||= []).push(tierFindObject(F, f)); n++;
  }
  return n;
}
// (2026-12-21, follow-up) A tier's find may be kept as a treasure annex's prize (relic-hunter.ts RELIC_LEADS.rehome.annexShare): each
// tier module registers how its object is made from its record, the same object it lays in the open; its own open takes it, once.
export function registerTierFind(field, F) { registerFindObject(field, (q) => tierFindObject(F, q)); }
// A line when a waiting find lies within F.scent sections of (rx, ry) but not in it; else null.
export function tierFindScent(save, field, F, rx, ry) {
  const rec = save?.[field]; if (!plain(rec) || !Array.isArray(rec.finds)) return null;
  for (const f of rec.finds) {
    if (f.state !== "waiting") continue; const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > F.scent) continue;
    return F.scentText(`${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`);
  }
  return null;
}
// Taking a find: `make()` builds the item, `store(item)` puts it in the pack (false: full; the find keeps it). { ok, first, item?, message }.
export function openTierFind(save, field, F, o, make, store, said) {
  const rec = save?.[field], t = Number(o?.tier), f = plain(rec) && Array.isArray(rec.finds) ? findAt(rec, t) : null;
  if (o?.kind !== F.kind || !f || f.rx === undefined) return { ok: false, first: false, message: "Nothing here to take." };
  if (f.state === "opened") { Object.assign(o, { state: "opened", actions: [], name: F.opened }); return { ok: true, first: false, message: "Nothing is left here now." }; }
  let item = make(save, t); { const r = rng(`${save.seed}:${F.key}:strong:${t}`); if (r() < strongChance("find")) item = strongRelicItem(save, item, r()); } // (2026-12-24) RELIC_POWER: its own power, now and then above her equipped piece in its slot
  if (typeof store === "function" && store(item) === false) return { ok: false, first: false, message: "Your pack is full: make room first." };
  Object.assign(o, { state: "opened", actions: [], name: F.opened }); f.state = "opened"; rec.unlocked = true; // found: it joins the drops (items.ts FOUND_LOOT)
  return { ok: true, first: true, item, message: said(t) };
}

// ---------------------------------------------------------------- the save and the item
registerTierFind("skyHammer", SKY_HAMMER_FIND);
export const ensureSkyHammer = (save) => ensureTierFinds(save, "skyHammer", SKY_HAMMER_FIND);
// A found hammer (the tier-t find): an epic piece at the Wayfarer's level and `above`.
export function skyHammerItem(save, t = 0) {
  const T = SKY_HAMMER.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above;
  return { id: `${SKY_HAMMER.key}-t${Math.max(0, Math.floor(Number(t) || 0))}`, name: SKY_HAMMER.name, slot: "primary", power, basePower: power, upgradeRank: 0, property: SKY_HAMMER.property, tier: T.tier, affixes: [] };
}
export const laySkyHammerFinds = (map, save, tier, rx, ry, firstSeen) => layTierFinds(map, save, "skyHammer", SKY_HAMMER_FIND, tier, rx, ry, firstSeen);
export const skyHammerScent = (save, rx, ry) => tierFindScent(save, "skyHammer", SKY_HAMMER_FIND, rx, ry);
export const openFallenStar = (save, o, store) => openTierFind(save, "skyHammer", SKY_HAMMER_FIND, o, skyHammerItem, store,
  (t) => `A fallen star, still warm: a hammer of star-rock stands in the crater (Infinite tier ${t}). The ${SKY_HAMMER.name} is in your pack.`);

// ---------------------------------------------------------------- Heightened Senses (pure)
export const sensesStacksMax = () => Math.round(SKY_HAMMER.senses.cap / SKY_HAMMER.senses.per);
export const sensesBonus = (n) => Math.min(SKY_HAMMER.senses.cap, SKY_HAMMER.senses.per * Math.max(0, Math.floor(Number(n) || 0)));
// The slam's cadence (ms) at `n` stacks, from the base after glyphs and armour (`scale`).
export const slamCadenceMs = (n = 0, scale = 1) => SKY_HAMMER.slam.ms * Math.max(.05, Number(scale) || 1) / (1 + sensesBonus(n));
// Impact Crater's wrath: the bonus share for `taken` health lost while charging, of `maxHp`.
export const craterWrath = (taken, maxHp) => { const W = SKY_HAMMER.crater.wrath, m = Math.max(1, Number(maxHp) || 1); return Math.min(W.cap, Math.max(0, Number(taken) || 0) / m * W.perShare); };

// ---------------------------------------------------------------- the pools (runtime, game.skyHammer)
// `view`: the record's Close View capture (made once with the pool; presentation only, never saved: liftedView below).
const freshSpear = () => withView({ on: false, seq: 0, x: 0, y: 0, z: 0, dx: 1, dy: 0, rise: 0, life: 0, power: 0, target: null, homing: true, after: 0, n: 0, hits: new Array(SKY_HAMMER.spears.maxHits).fill(null), crater: false }, drawSpearCard);
const freshHammer = () => withView({ on: false, seq: 0, fired: false, wait: 0, life: 0, x: 0, y: 0, dx: 1, dy: 0, power: 0, nova: 0, share: 0 }, drawGhostCard);
const freshFlash = () => withView({ life: 0, max: 1, x: 0, y: 0, r: 0, kind: "", wrath: 0 }, null);
export function createHammerPools(where = "") {
  const P = SKY_HAMMER.pools;
  return { where, seq: 0, swings: 0, budget: SKY_HAMMER.pulse.burst, // the novas' pulse budget (pulseGate)
    slam: { on: false, left: 0, dx: 1, dy: 0, power: 0, magic: 0, at: 0, swing: 0 },
    senses: { n: 0, idle: 0 },
    spears: Array.from({ length: P.spears }, freshSpear), hammers: Array.from({ length: P.hammers }, freshHammer),
    novas: Array.from({ length: P.novas }, freshFlash), flashes: Array.from({ length: P.flashes }, freshFlash),
    foes: Array.from({ length: Math.max(SKY_HAMMER.spears.count, SKY_HAMMER.crater.spears) }, () => null) };
}
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
export const hammerPools = (game) => (game.skyHammer ||= createHammerPools(whereOf(game)));
export const spearsLive = (game) => { let n = 0; for (const q of game?.skyHammer?.spears || []) if (q.on) n++; return n; };
export const hammersLive = (game) => { let n = 0; for (const q of game?.skyHammer?.hammers || []) if (q.on) n++; return n; };
export function clearSkyHammer(game, keepSenses = true) {
  const K = game?.skyHammer; if (!K) return;
  K.slam.on = false; for (const q of K.spears) { q.on = false; q.target = null; q.n = 0; q.hits.fill(null); }
  for (const h of K.hammers) h.on = false; for (const f of K.novas) f.life = 0; for (const f of K.flashes) f.life = 0;
  for (let i = 0; i < K.foes.length; i++) K.foes[i] = null;
  if (!keepSenses) { K.senses.n = 0; K.senses.idle = 0; }
}
// Heightened Senses' window (s): `long` with Gathered Breath, else `decay`.
export const sensesDecay = (game) => (typeof game?.chargeQuicken === "function" && game.chargeQuicken(1) < 1 ? SKY_HAMMER.senses.long : SKY_HAMMER.senses.decay);
// Whether its clock stands still: Impact Crater is charging.
export const sensesPaused = (game) => !!game?.weaponArts?.hold?.on && game.weaponArts.art === "impact-crater";
// Heightened Senses: a hammer hit keeps the stacks (`stack`: a slam that landed adds one).
export function noteHammerHit(game, stack = false) {
  const K = hammerPools(game); K.senses.idle = 0;
  if (stack) K.senses.n = Math.min(sensesStacksMax(), K.senses.n + 1);
}
export const sensesStacks = (game) => Number(game?.skyHammer?.senses?.n) || 0;

const foeOk = (game, e) => !!e && !e.dead && !e.untargetable && !e.hidden && Number(e.hp) > 0 && (typeof game.miteFoeOk !== "function" || game.miteFoeOk(e));
const pad = (e) => Math.max(0, (Math.max(.28, Number(e?.bodyRadius) || .38)) - .38);
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
function oldest(list, live) { let o = list[0]; for (const q of list) { if (!live(q)) return q; if (q.seq < o.seq) o = q; } return o; }
function flash(K, kind, x, y, r, life, wrath = 0) { const f = K.flashes.reduce((a, q) => (q.life < a.life ? q : a)); f.kind = kind; f.x = x; f.y = y; f.r = r; f.life = life; f.max = life; f.wrath = wrath; }
function nova(K, x, y, r, life) { const f = K.novas.reduce((a, q) => (q.life < a.life ? q : a)); f.kind = "nova"; f.x = x; f.y = y; f.r = r; f.life = life; f.max = life; }

// The spears' foes: the lock (every spear), else up to `n` nearest foes within `seek` of (x, y), into K.foes. Returns how many.
function spearFoes(game, K, x, y, n) {
  for (let i = 0; i < K.foes.length; i++) K.foes[i] = null;
  const lock = typeof game.reachLock === "function" ? game.reachLock() : null, S = SKY_HAMMER.spears;
  if (lock && foeOk(game, lock) && Math.hypot(lock.x + .5 - x, lock.y + .45 - y) <= S.seek * 1.6 + bodyR(lock)) { K.foes[0] = lock; return -1; } // -1: the lock, for every spear
  let m = 0; const cap = Math.min(n, K.foes.length);
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue; const d = Math.hypot(e.x + .5 - x, e.y + .45 - y); if (d > S.seek + bodyR(e)) continue;
    if (m < cap) { K.foes[m++] = e; continue; }
    let far = 0, fd = -1; for (let i = 0; i < m; i++) { const q = K.foes[i], qd = Math.hypot(q.x + .5 - x, q.y + .45 - y); if (qd > fd) { fd = qd; far = i; } }
    if (d < fd) K.foes[far] = e;
  }
  return m;
}
// Raises `count` spears in a ring of radius `ring` round (x, y), each with `power`; `aim` the heading with no foe to hunt.
export function raiseSpears(game, x, y, count, power, ring, dx = 1, dy = 0, crater = false) {
  const K = hammerPools(game), S = SKY_HAMMER.spears, m = spearFoes(game, K, x, y, count); let made = 0;
  for (let i = 0; i < count; i++) {
    const a = Math.atan2(dy, dx) + (i + .5) * Math.PI * 2 / count, q = oldest(K.spears, (o) => o.on); K.seq = (K.seq + 1) % 1e9;
    const sx = x + Math.cos(a) * ring, sy = y + Math.sin(a) * ring, open = typeof game.artOpen !== "function" || game.artOpen(sx, sy);
    const target = m === -1 ? K.foes[0] : m > 0 ? K.foes[i % m] : null;
    Object.assign(q, { on: true, seq: K.seq, x: open ? sx : x, y: open ? sy : y, z: 0, dx: Math.cos(a), dy: Math.sin(a), rise: S.rise, life: S.life, power: Math.max(0, Number(power) || 0), target, homing: !!target, after: S.after, n: 0, crater });
    q.hits.fill(null); made++;
  }
  return made;
}

// ---------------------------------------------------------------- the slam
// game.ts hammerSlam, at the press: the wind-up begins. `power`: the slam's physical blow; `magic`: the weapon's magic power.
export function startSlam(game, now, d, power, magic) {
  const K = hammerPools(game), S = K.slam; if (K.where !== whereOf(game)) { clearSkyHammer(game); K.where = whereOf(game); }
  S.on = true; S.left = SKY_HAMMER.slam.windupMs / 1000; S.dx = Number(d?.x) || 1; S.dy = Number(d?.y) || 0; S.power = Math.max(0, Number(power) || 0); S.magic = Math.max(0, Number(magic) || 0); S.at = now; S.swing = now;
  return S;
}
// The impact: the blow, the spears, the Echo afterimages and (awakened, every third) the wave. Returns the foes struck.
export function landSlam(game, now) {
  const K = hammerPools(game), S = K.slam, H = SKY_HAMMER.slam, p = game.player; S.on = false;
  const cx = p.x + .5 + S.dx * H.reach, cy = p.y + .45 + S.dy * H.reach; let struck = 0, first = null;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e) || Math.hypot(e.x + .5 - cx, e.y + .45 - cy) > H.radius + pad(e)) continue;
    if (typeof game.hammerBlow === "function") game.hammerBlow(e, S.power, now, H.stun, cx, cy, H.knock);
    struck++; first ||= e;
  }
  if (struck) noteHammerHit(game, true);
  flash(K, "impact", cx, cy, H.radius, .38); slamShake(game, now, SKY_HAMMER_VIEW.shake.power);
  raiseSpears(game, cx, cy, SKY_HAMMER.spears.count, S.magic * SKY_HAMMER.spears.share, SKY_HAMMER.spears.ring, S.dx, S.dy);
  const echoes = Math.min(SKY_HAMMER.echoes.max, Math.max(0, Math.floor(Number(typeof game.hammerEchoes === "function" ? game.hammerEchoes() : 0) || 0)));
  for (let i = 0; i < echoes; i++) {
    const E = SKY_HAMMER.echoes, h = oldest(K.hammers, (o) => o.on); K.seq = (K.seq + 1) % 1e9;
    Object.assign(h, { on: true, seq: K.seq, wait: (E.firstMs + E.gapMs * i) / 1000, life: E.fall, x: cx, y: cy, dx: S.dx, dy: S.dy, share: E.shares[Math.min(i, E.shares.length - 1)], power: S.power, nova: S.magic * E.nova.share, fired: false });
  }
  if (typeof game.hammerAwakened === "function") game.hammerAwakened(now, S.dx, S.dy, first);
  return struck;
}
// An afterimage hammer comes down: an Echo copy of the slam on its spot and a nova round the Wayfarer. No spears. The nova is a
// pulse (game.ts hammerNova: the glyphs as Echo strikes and the on-hit Echoes through novaProc); striking, it throws one Volatile.
function fireAfterimage(game, h, now) {
  const K = game.skyHammer, H = SKY_HAMMER.slam, E = SKY_HAMMER.echoes, p = game.player, ox = p.x + .5, oy = p.y + .45;
  const blow = typeof game.hammerNova === "function" ? "hammerNova" : typeof game.hammerMagic === "function" ? "hammerMagic" : ""; let struck = 0;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue;
    if (Math.hypot(e.x + .5 - h.x, e.y + .45 - h.y) <= H.radius + pad(e) && typeof game.hammerEcho === "function") game.hammerEcho(e, h.power * h.share, now, h.x, h.y);
    if (!e.dead && blow && Math.hypot(e.x + .5 - ox, e.y + .45 - oy) <= E.nova.radius + pad(e)) { game[blow](e, h.nova, now, E.nova.stun, ox, oy); struck++; }
  }
  if (struck) { const v = typeof game.hammerVolatile === "function" ? game.hammerVolatile() : null, sc = Math.max(.5, Math.min(3, Number(typeof game.hammerBurstScale === "function" ? game.hammerBurstScale(now) : 1) || 1)); pulseVolatile(game, v, SKY_HAMMER.pulse.volatile, sc, ox, oy, h.nova, now); }
  nova(K, ox, oy, E.nova.radius, .42);
}
// The slam's weight in Standard View: the game's existing screen shake (game.spinoShake, which the beasts' blows use; renderer.ts
// shakeOffset gives none with Options → Screen shake off, reduced motion or safe mode: spino-rex.ts shakeQuiet), never weaker than
// one already running. Presentation only.
function slamShake(game, now, power) {
  const S = SKY_HAMMER_VIEW.shake, was = game.spinoShake && now < game.spinoShake.until ? Number(game.spinoShake.power) || 0 : 0;
  if (was >= power) return; const q = game.spinoShake && typeof game.spinoShake === "object" ? game.spinoShake : (game.spinoShake = { at: 0, until: 0, power: 0 });
  q.at = now; q.until = now + S.ms; q.power = power;
}
// Impact Crater's release (weapon-arts.ts): a physical blow on every foe within `radius` of the crater and a ring of spears.
// `power`: the release's power (the charge's share, the art's own weight and the wrath already in); `magic` the release's magic.
export function craterRelease(game, now, d, power, magic, wrath = 0) {
  const K = hammerPools(game), C = SKY_HAMMER.crater, p = game.player; if (K.where !== whereOf(game)) { clearSkyHammer(game); K.where = whereOf(game); }
  const dx = Number(d?.x) || 0, dy = Number(d?.y) || 0, cx = p.x + .5 + dx * SKY_HAMMER.slam.reach, cy = p.y + .45 + dy * SKY_HAMMER.slam.reach; let n = 0;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e) || Math.hypot(e.x + .5 - cx, e.y + .45 - cy) > C.radius + pad(e)) continue;
    if (typeof game.hammerBlow === "function") game.hammerBlow(e, power, now, C.stun, cx, cy, C.knock); n++;
  }
  noteHammerHit(game, n > 0); // the release is a hit: the Senses' clock starts again (a stack when it struck)
  flash(K, "crater", cx, cy, C.radius, .7, wrath); slamShake(game, now, SKY_HAMMER_VIEW.shake.crater);
  raiseSpears(game, cx, cy, C.spears, magic * C.spearShare, C.ring, dx || 1, dy, true);
  return n;
}

// ---------------------------------------------------------------- the frame
const segDist = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, k = L > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0; return Math.hypot(px - ax - vx * k, py - ay - vy * k); };
function tickSpear(game, q, t, now) {
  const S = SKY_HAMMER.spears;
  if (q.rise > 0) { q.rise = Math.max(0, q.rise - t); q.z = 1 - q.rise / S.rise; return; }
  q.life -= t; if (!(q.life > 0)) { endSpear(q); return; }
  if (q.homing && q.target && !foeOk(game, q.target)) { q.homing = false; q.target = null; }
  if (q.homing && q.target) {
    const e = q.target, wx = e.x + .5 - q.x, wy = e.y + .45 - q.y, want = Math.atan2(wy, wx), have = Math.atan2(q.dy, q.dx);
    let da = want - have; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    const turn = Math.max(-S.turn * t, Math.min(S.turn * t, da)), a = have + turn; q.dx = Math.cos(a); q.dy = Math.sin(a);
  }
  const step = S.speed * t, x0 = q.x, y0 = q.y, x1 = x0 + q.dx * step, y1 = y0 + q.dy * step;
  if (typeof game.artOpen === "function" && !game.artOpen(x1, y1)) { endSpear(q); return; }
  for (const e of game.enemies || []) {
    if (q.n >= S.maxHits) break; if (!foeOk(game, e)) continue; let seen = false; for (let i = 0; i < q.n; i++) if (q.hits[i] === e.id) { seen = true; break; } if (seen) continue;
    if (segDist(e.x + .5, e.y + .45, x0, y0, x1, y1) > S.radius + pad(e) + .2) continue;
    q.hits[q.n++] = e.id;
    if (typeof game.hammerMagic === "function") game.hammerMagic(e, q.power, now, S.stun);
    if (e === q.target) { q.homing = false; q.target = null; }
  }
  q.x = x1; q.y = y1;
  if (!q.homing) { q.after -= step; if (!(q.after > 0)) endSpear(q); }
  else if (q.n >= S.maxHits) endSpear(q);
}
function endSpear(q) { q.on = false; q.target = null; q.n = 0; q.hits.fill(null); }
// Every frame (game.ts update). Everything runs on dt; nothing is allocated.
export function tickSkyHammer(game, dt, now) {
  const K = game.skyHammer; if (!K) return;
  const t = num(dt, 0, .25), where = whereOf(game);
  if (K.where !== where) { clearSkyHammer(game); K.where = where; }
  if (!(game.player?.hp > 0)) { clearSkyHammer(game, false); return; }
  const Sn = K.senses; if (Sn.n > 0 && !sensesPaused(game)) { Sn.idle += t; if (Sn.idle >= sensesDecay(game)) { Sn.n = 0; Sn.idle = 0; } } // held still while Impact Crater charges
  for (const f of K.flashes) if (f.life > 0) f.life = Math.max(0, f.life - t);
  for (const f of K.novas) if (f.life > 0) f.life = Math.max(0, f.life - t);
  refillPulse(K, SKY_HAMMER.pulse, t);
  const S = K.slam;
  if (S.on) {
    const p = game.player;
    if (now < (p.dodgeUntil || 0) || now < (p.stunnedUntil || 0) || !isSkyHammer(game.save?.equipment?.primary)) S.on = false; // a dodge, a stun or the hammer put away: no slam
    else if ((S.left -= t) <= 0) landSlam(game, now);
  }
  for (const h of K.hammers) {
    if (!h.on) continue;
    if (!h.fired) { h.wait -= t; if (h.wait <= 0) { h.fired = true; fireAfterimage(game, h, now); } continue; }
    h.life -= t; if (!(h.life > 0)) h.on = false;
  }
  for (const q of K.spears) if (q.on) tickSpear(game, q, t, now);
}

// ---------------------------------------------------------------- exact resume (playerRuntime.skyHammer): Heightened Senses
export function savedSkyHammer(game) { const n = sensesStacks(game); return n > 0 ? { v: 1, senses: n, idle: Math.round(num(game.skyHammer.senses.idle, 0, 99) * 1000) / 1000 } : null; }
export function restoreSkyHammer(game, r) {
  if (!plain(r) && !game.skyHammer) return 0;
  const K = hammerPools(game); clearSkyHammer(game, false); K.where = whereOf(game);
  if (!plain(r) || r.v !== 1) return 0;
  K.senses.n = Math.floor(num(r.senses, 0, sensesStacksMax())); K.senses.idle = num(r.idle, 0, SKY_HAMMER.senses.long);
  return K.senses.n;
}

// ---------------------------------------------------------------- presentation
const PT = { x: 0, y: 0 };
// Blue and gold (Tim, 2026-11-30): the one palette of the Wayfarer's golden magic, shared with storm-winder.ts.
export const STAR_PALETTE = Object.freeze({ gold: "#ffc93c", goldCore: "#fff1b8", blue: "#4fa8ff", blueCore: "#cfe8ff" });
// The veins' polylines in head radii (u, v pairs), a fixed table.
const VEINS = [[-.62, .08, -.25, -.1, .05, .12, .32, -.05, .66, .1], [-.25, -.1, -.18, -.45, .02, -.7], [.05, .12, .1, .45, -.12, .66], [.32, -.05, .48, -.38, .4, -.62], [-.45, .48, -.2, .28, .05, .12], [.66, .1, .55, .42]];
// Fine branches off the main veins (u, v from, u, v to), a fixed table: the light forking into hairline cracks.
const TWIGS = [[-.25, -.1, -.4, -.3], [.05, .12, .28, .3], [.32, -.05, .2, -.32], [-.45, .48, -.55, .22], [.48, -.38, .66, -.3], [.1, .45, .3, .55], [-.18, -.45, -.38, -.55]];
// The star-rock head seen from above or the side at (x, y) pixels, radius `r`; `rot` turns its lumps; `heat` (0..1) lights its
// cracks; `wrath` (0..1) lights the gold glow round it. A broken, misshapen meteorite: nine uneven lumps, a darker underside, pits.
// The veins are inside the stone (Tim, 2026-12-02: "woven into the rock, the light seeping through cracks"): drawn clipped to the
// rock, each a dark crack whose lips frame the light, the blue light down its middle with a white-hot core, a soft blue bleed onto
// the rock either side, hairline branches off it; all brighter with `heat` and breathing slowly (still under reduced motion).
const LUMPS = [1, .78, .95, .7, 1.08, .82, .9, .66, .98];
function rockPath(ctx, x, y, r, rot, k, dx, dy, shift) { const n = LUMPS.length; ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = rot + i * Math.PI * 2 / n, q = LUMPS[(i + shift) % n] * r * k; i ? ctx.lineTo(x + dx + Math.cos(a) * q, y + dy + Math.sin(a) * q) : ctx.moveTo(x + dx + Math.cos(a) * q, y + dy + Math.sin(a) * q); } ctx.closePath(); }
export function drawMeteorHead(ctx, x, y, r, rot = 0, heat = .5, wrath = 0, still = false, t = 0) {
  const L = SKY_HAMMER.look, h = Math.max(0, Math.min(1, heat)), pulse = still ? 1 : .85 + .15 * Math.sin(t * 2.6);
  ctx.save();
  const glow = .12 + .16 * h + .3 * wrath; ctx.globalAlpha = glow; ctx.fillStyle = wrath > .05 ? L.wrath : L.glow; ctx.beginPath(); ctx.arc(x, y, r * (1.3 + .3 * wrath), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = L.rockDark; rockPath(ctx, x, y, r, rot, 1, 0, 0, 0); ctx.fill();
  ctx.save(); rockPath(ctx, x, y, r, rot, 1, 0, 0, 0); ctx.clip(); // everything below lies inside the stone
  ctx.fillStyle = L.rock; rockPath(ctx, x, y, r, rot, .86, -r * .08, -r * .1, 3); ctx.fill();
  ctx.fillStyle = L.rockHi; ctx.beginPath(); ctx.ellipse(x - r * .32, y - r * .36, r * .3, r * .18, rot * .3 - .4, 0, 7); ctx.fill();
  ctx.fillStyle = L.rockDark; for (const [u, v, w] of [[.3, .2, .16], [-.2, .35, .12], [.1, -.25, .1]]) { ctx.beginPath(); ctx.arc(x + Math.cos(rot) * u * r - Math.sin(rot) * v * r, y + Math.sin(rot) * u * r + Math.cos(rot) * v * r, r * w, 0, 7); ctx.fill(); } // pits
  const c = Math.cos(rot), sn = Math.sin(rot), X = (u, v) => x + (u * c - v * sn) * r, Y = (u, v) => y + (u * sn + v * c) * r;
  const veins = () => { ctx.beginPath(); for (const vein of VEINS) for (let i = 0; i < vein.length; i += 2) i ? ctx.lineTo(X(vein[i], vein[i + 1]), Y(vein[i], vein[i + 1])) : ctx.moveTo(X(vein[i], vein[i + 1]), Y(vein[i], vein[i + 1])); };
  const twigs = () => { ctx.beginPath(); for (const [u0, v0, u1, v1] of TWIGS) { ctx.moveTo(X(u0, v0), Y(u0, v0)); ctx.lineTo(X(u1, v1), Y(u1, v1)); } };
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = L.crack; ctx.globalAlpha = (.1 + .22 * h) * pulse; ctx.lineWidth = r * .42; veins(); ctx.stroke(); // the light bleeding into the stone round the cracks
  ctx.globalAlpha = (.14 + .24 * h) * pulse; ctx.lineWidth = r * .22; ctx.stroke();
  ctx.globalAlpha = 1; ctx.strokeStyle = "#141218"; ctx.lineWidth = Math.max(1.2, r * .13); ctx.stroke(); // the crack's dark lips
  ctx.lineWidth = Math.max(.8, r * .055); twigs(); ctx.stroke();
  ctx.strokeStyle = L.crack; ctx.globalAlpha = Math.min(1, (.45 + .5 * h) * pulse); ctx.lineWidth = Math.max(1, r * .07); veins(); ctx.stroke(); // the blue light down the cracks
  ctx.globalAlpha = Math.min(1, (.3 + .55 * h) * pulse); ctx.lineWidth = Math.max(.6, r * .03); twigs(); ctx.stroke();
  ctx.strokeStyle = L.crackCore; ctx.globalAlpha = Math.min(1, (.35 + .6 * h) * pulse); ctx.lineWidth = Math.max(.6, r * .028); veins(); ctx.stroke(); // its white-hot core
  ctx.restore();
  ctx.strokeStyle = "#16141a"; ctx.lineWidth = Math.max(1, r * .05); rockPath(ctx, x, y, r, rot, 1, 0, 0, 0); ctx.stroke(); // a crisp edge
  ctx.restore();
}
// The hammer in hand (Standard View, renderer.ts, after the body): carried over the shoulder, the haft angled up and back and the
// star-rock behind the head; swinging (`k` 0..1 of the drawn swing, SKY_HAMMER_VIEW.std), it dips back, rises overhead,
// falls accelerating onto the ground ahead along `aim` at the impact, holds there with a small rebound and is shouldered again.
// `raise` (0..1): Impact Crater's charge holds it high; `wrath` lights it gold. Reduced motion (`still`): no dip, no rebound.
const ease = (u) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
const turnTo = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
export function skyHammerStdAngle(k, side, down, still = false) { // the haft's screen angle at share k (pure; tests)
  const V = SKY_HAMMER_VIEW.std, rest = side > 0 ? -2.35 : -.79, up = -Math.PI / 2, back = rest - side * (still ? 0 : V.dipBack);
  if (!(k >= 0 && k <= 1)) return rest;
  if (k < V.dip) return rest + (back - rest) * Math.sin(Math.PI / 2 * k / V.dip);
  if (k < V.raise) return back + turnTo(back, up) * ease((k - V.dip) / (V.raise - V.dip));
  if (k < V.contact) { const u = (k - V.raise) / (V.contact - V.raise); return up + turnTo(up, down) * u * u; } // accelerating onto the ground
  if (k < V.settle) return down - (still ? 0 : side * V.rebound * Math.sin(Math.PI * (k - V.contact) / (V.settle - V.contact)));
  if (k < V.home) return down + turnTo(down, rest) * ease((k - V.settle) / (V.home - V.settle));
  return rest;
}
export function drawSkyHammerStd(ctx, x, y, s, facing = "down", k = -1, aim = null, raise = 0, wrath = 0, t = 0, still = false) {
  const V = SKY_HAMMER_VIEW.std, side = facing === "left" ? -1 : 1, ax = Number(aim?.x) || 0, ay = Number(aim?.y) || 0, am = Math.hypot(ax, ay), swinging = k >= 0 && k <= 1;
  const down = am > .01 ? Math.atan2(ay, ax) : side > 0 ? 0 : Math.PI;
  const lift = swinging && k > V.dip && k < V.contact ? Math.sin(Math.PI * (k - V.dip) / (V.contact - V.dip)) : raise; // the hand rises with the raise
  const hx = x + side * s * .2, hy = y - s * (.12 + .1 * lift); // the hand, at the shoulder
  const a = raise > 0 ? -Math.PI / 2 + side * .25 * (1 - raise) : skyHammerStdAngle(k, side, down, still);
  const len = s * .78, ex = hx + Math.cos(a) * len, ey = hy + Math.sin(a) * len;
  const hot = swinging ? (k < V.contact ? .55 + .45 * ease(k / V.contact) : Math.max(.45, 1 - (k - V.contact) * 1.6)) : .45 + .5 * raise;
  ctx.save(); ctx.lineCap = "round";
  if (swinging && !still && k > V.raise && k < V.contact + .04) { // the fall's smear: the arc the head swept through this beat
    const a0 = skyHammerStdAngle(Math.max(V.raise, k - .07), side, down), r = len + s * .1; ctx.globalAlpha = .35; ctx.strokeStyle = SKY_HAMMER.look.glow; ctx.lineWidth = s * .2;
    ctx.beginPath(); const d = turnTo(a0, a); ctx.arc(hx, hy, r, d >= 0 ? a0 : a, d >= 0 ? a : a0); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.strokeStyle = "#00000055"; ctx.lineWidth = Math.max(3, s * .1); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
  const L = SKY_HAMMER.look; ctx.strokeStyle = L.haft; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(hx - Math.cos(a) * s * .1, hy - Math.sin(a) * s * .1); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = L.band; ctx.lineWidth = Math.max(2, s * .085); ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * len * .82, hy + Math.sin(a) * len * .82); ctx.lineTo(hx + Math.cos(a) * len * .9, hy + Math.sin(a) * len * .9); ctx.stroke();
  drawMeteorHead(ctx, ex + Math.cos(a) * s * .1, ey + Math.sin(a) * s * .1, s * .23, a, hot, wrath, still, t);
  ctx.restore();
}
// The find in the world: a scorched crater, the hammer's haft standing out of a star-rock still glowing; opened, the crater alone.
export function drawFallenStar(ctx, o, s, now = 0) {
  const L = SKY_HAMMER.look, cx = (o.x + .5) * s, cy = (o.y + .6) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 520 + o.x);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(SKY_HAMMER_FIND.drawn, SKY_HAMMER_FIND.drawn); ctx.translate(-cx, -cy);
  if (!open) { ctx.globalAlpha = .16 + .12 * pulse; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.arc(cx, cy - s * .15, s * .85, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.fillStyle = "#2a2018"; ctx.beginPath(); ctx.ellipse(cx, cy, s * .42, s * .17, 0, 0, 7); ctx.fill(); // the scorched crater
  ctx.strokeStyle = "#6a5236"; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(cx, cy, s * .42, s * .17, 0, 0, 7); ctx.stroke();
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + .2; ctx.strokeStyle = "#1a120c"; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * s * .42, cy + Math.sin(a) * s * .17); ctx.lineTo(cx + Math.cos(a) * s * .62, cy + Math.sin(a) * s * .25); ctx.stroke(); }
  if (!open) {
    drawMeteorHead(ctx, cx, cy - s * .02, s * .2, .4, .8 * pulse + .2, 0, false, now / 1000);
    ctx.strokeStyle = L.haft; ctx.lineWidth = Math.max(2, s * .07); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(cx + s * .05, cy - s * .12); ctx.lineTo(cx + s * .28, cy - s * .7); ctx.stroke();
    ctx.strokeStyle = L.band; ctx.beginPath(); ctx.moveTo(cx + s * .07, cy - s * .18); ctx.lineTo(cx + s * .1, cy - s * .25); ctx.stroke();
  }
  ctx.restore();
}
// The Senses' pips centred over (x, y) pixels, a tile `s` px.
function drawSensesPips(ctx, game, x, y, s, t, still) {
  const L = SKY_HAMMER.look, K = game.skyHammer, n = sensesStacks(game), max = sensesStacksMax(), held = sensesPaused(game), idle = K && !held ? K.senses.idle / sensesDecay(game) : 0; // paused: no drain, and a ring round each lit pip
  for (let i = 0; i < max; i++) { const a = -Math.PI / 2 + (i - (max - 1) / 2) * .26, lit = i < n, r = s * .95, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .6;
    ctx.globalAlpha = lit ? (still ? .95 : .75 + .25 * Math.sin(t * 9 + i)) * (1 - .55 * idle) : .45; ctx.fillStyle = lit ? L.senses : L.sensesOff;
    ctx.beginPath(); ctx.arc(px, py, s * (lit ? .065 : .045), 0, 7); ctx.fill();
    if (lit) { ctx.globalAlpha *= .35; ctx.beginPath(); ctx.arc(px, py, s * .11, 0, 7); ctx.fill(); } // a soft gold halo
    if (held && lit) { ctx.globalAlpha = 1; ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.arc(px, py, s * .095, 0, 7); ctx.stroke(); } }
  ctx.globalAlpha = 1;
}
// Close View's Senses halo (close-view-companion-models.ts sensesPips): pip i is colour 0xffd300 + i; map n lights the first n
// gold (`senses`) and dims the rest (`sensesOff`). Made once.
const hex = (c) => parseInt(c.slice(1), 16);
export const SENSES_PIP_MAPS = Object.freeze(Array.from({ length: 9 }, (_, n) => Object.freeze(Object.fromEntries(Array.from({ length: 8 }, (_, i) => [0xffd300 + i, hex(i < n ? SKY_HAMMER.look.senses : SKY_HAMMER.look.sensesOff)])))));
// ---------------------------------------------------------------- Close View's lifted effects
// Each pooled record carries one capture, made with the pool (`view`): the spec close-view.ts captureActor takes (its `draw` the
// billboard card when no model slot is free, its `sample` the model record), refilled in place each frame. No per-frame allocation.
function withView(rec, card) {
  const pres = { kind: "", x: 0, y: 0, lift: 0, yaw: 0, scale: 1, alpha: 1, pose: "idle", pace: 0 };
  const v = { source: rec, x: 0, y: 0, lift: 0, height: SKY_HAMMER_VIEW.close.height, pres, t: 0, draw: null, sample: null };
  v.draw = card ? (c, unit) => card(c, rec, v, unit) : () => {}; v.sample = () => (v.pres.kind ? v.pres : null);
  return Object.assign(rec, { view: v });
}
// A pooled record of another module's (storm-winder.ts) with its capture and no card.
export const liftedRecord = (rec, card = null) => withView(rec, card);
// Fills a record's view with model `kind` at (x, y) tiles, `lift` up, turned `yaw`, at `scale` and `alpha`, and hands it to the
// capture. True: Close View took it (lifted); false: draw it on the floor as Standard View does.
export function liftedView(floor, rec, kind, x, y, lift, yaw, scale, alpha, t = 0) {
  if (!floor?.captureActor || !rec?.view || !Number.isFinite(x + y + lift + yaw + scale + alpha)) return false;
  const v = rec.view, P = v.pres; P.kind = kind; P.x = x; P.y = y; P.lift = lift; P.yaw = yaw; P.scale = scale; P.alpha = Math.max(0, Math.min(1, alpha));
  v.x = x; v.y = y; v.lift = Math.max(0, lift); v.t = t;
  return floor.captureActor(v) === true;
}
// The billboard cards (no model slot free): an upright spear of light; a ghost head falling.
function drawSpearCard(c, q, v, unit) { const L = SKY_HAMMER.look, x = v.x * unit, y = (v.y - v.lift) * unit; c.save(); c.lineCap = "round"; c.globalAlpha = .4 * v.pres.alpha; c.strokeStyle = L.spearGlow; c.lineWidth = unit * .16; c.beginPath(); c.moveTo(x, y + unit * .3); c.lineTo(x, y - unit * .4); c.stroke(); c.globalAlpha = v.pres.alpha; c.strokeStyle = L.spear; c.lineWidth = unit * .06; c.beginPath(); c.moveTo(x, y + unit * .3); c.lineTo(x, y - unit * .4); c.stroke(); c.restore(); }
function drawGhostCard(c, h, v, unit) { c.save(); c.globalAlpha = .6 * v.pres.alpha; drawMeteorHead(c, v.x * unit, (v.y - v.lift) * unit, unit * .24, h.seq * .7, .9, 0, true, v.t); c.restore(); }
// The Close View veins' heat (0..1; close-view.ts hands it to close-view-models.ts writeCloseViewHeroGear as gear.veinGlow): a slow
// breath at rest, rising through the raise to a flare on the impact, and Impact Crater's charge (`charge` 0..1). Still under
// reduced motion and safe mode (no breath). Pure over the pools; no allocation.
export function skyHammerVeinGlow(game, now, still = false, charge = 0) {
  const V = SKY_HAMMER_VIEW.veins, K = game?.skyHammer; let h = V.idle + (still ? 0 : V.breath * Math.sin((Number(now) || 0) / 1000 * Math.PI * 2 * V.breathHz));
  if (K?.slam?.on) h = Math.max(h, V.idle + (V.windup - V.idle) * (1 - Math.max(0, K.slam.left) / (SKY_HAMMER.slam.windupMs / 1000)));
  for (const f of K?.flashes || []) if (f.life > 0 && (f.kind === "impact" || f.kind === "crater")) h = Math.max(h, V.windup + (1 - V.windup) * f.life / f.max);
  const c = Math.max(0, Math.min(1, Number(charge) || 0)); if (c > 0) h = Math.max(h, V.idle + V.charge * c + (still ? 0 : .06 * Math.sin((Number(now) || 0) / 90)));
  return Math.max(0, Math.min(1, h));
}

// The spears, afterimages, novas, impacts, craters and the Heightened Senses pips (Standard View; Close View's floor through the
// same pass, `floor` set: there the spears, the falling afterimages and the slam's shock ring are lifted off the floor as models,
// liftedView, and the floor keeps their wells, shadows and scorch). One pass over the fixed pools; no allocation. Reduced motion
// and safe mode hold the pulsing and shimmer still.
export function drawSkyHammerEffects(ctx, game, toScreen, s, t, floor = null) {
  const K = game.skyHammer; const L = SKY_HAMMER.look, VC = SKY_HAMMER_VIEW.close, VI = SKY_HAMMER_VIEW.impact, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), p = game.player, up = floor ? 0 : 1;
  ctx.save(); try {
    if (K) {
      for (const f of K.flashes) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, age = f.max - f.life, e = 1 - k, R = f.r * s * (still ? 1 : 1.12 - .3 * k), crater = f.kind === "crater";
        const lifted = !still && liftedView(floor, f, "skyShock", f.x, f.y, -VC.sink * e * e, f.x * 3.1, f.r * (VC.shock[0] + (VC.shock[1] - VC.shock[0]) * (1 - k * k)), 1, t); // spreading, then sinking into the ground (no dithered fade)
        ctx.globalAlpha = (crater ? .3 : .18) * k * k; ctx.fillStyle = crater ? (f.wrath > .05 ? L.wrath : L.crater) : L.impact; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill(); // a light wash: never hiding the foes in it
        { const Rs = f.r * s * (still ? 1 : VI.shock[0] + (VI.shock[1] - VI.shock[0]) * (1 - k * k)); // the shock ring racing out, a blue rim on a gold core (lifted: a faint trace under the model, so it still reads if no model slot was free)
          ctx.globalAlpha = (lifted ? .25 : .7) * k; ctx.strokeStyle = L.spearGlow; ctx.lineWidth = Math.max(3, s * .14 * k); ctx.beginPath(); ctx.ellipse(x, y, Rs, Rs * .62, 0, 0, 7); ctx.stroke();
          ctx.globalAlpha = .95 * k; ctx.strokeStyle = L.spearCore; ctx.lineWidth = Math.max(1.5, s * .05 * k); ctx.beginPath(); ctx.ellipse(x, y, Rs, Rs * .62, 0, 0, 7); ctx.stroke(); }
        ctx.globalAlpha = Math.min(1, .95 * k + .2); ctx.strokeStyle = "#3a2414"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); for (let i = 0; i < (crater ? 9 : 6); i++) { const a = i * Math.PI * 2 / (crater ? 9 : 6) + .3; ctx.moveTo(x + Math.cos(a) * R * .15, y + Math.sin(a) * R * .1); ctx.lineTo(x + Math.cos(a) * R * .95, y + Math.sin(a) * R * .6); } ctx.stroke(); // the cracks
        ctx.globalAlpha = .8 * k; ctx.strokeStyle = crater && f.wrath > .05 ? L.wrath : L.spear; ctx.lineWidth = Math.max(1, s * .02); ctx.stroke(); // gold light in them
        if (crater) { ctx.globalAlpha = .6 * k; ctx.fillStyle = "#1c120b"; ctx.beginPath(); ctx.ellipse(x, y, R * .45, R * .28, 0, 0, 7); ctx.fill(); }
        if (!lifted && !floor) for (let i = 0; i < VI.dust; i++) { const a = i * Math.PI * 2 / VI.dust + f.x * 1.7, d = R * (.35 + .7 * Math.sqrt(e)), r = s * (.1 + .17 * e) * (crater ? 1.3 : 1); // the dust thrown up
          ctx.globalAlpha = .42 * k * k; ctx.fillStyle = i % 2 ? "#8a7a62" : "#6d6050"; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .62 - s * .3 * e * (still ? 0 : 1), r, 0, 7); ctx.fill(); }
        if (age < VI.frame) { const q = 1 - age / VI.frame, Rr = f.r * s * (crater ? .9 : .65); // the impact frame: a hard gold-white burst, its first instant
          ctx.globalAlpha = .9 * q; ctx.fillStyle = L.spearCore; ctx.beginPath(); ctx.ellipse(x, y - s * .1 * up, Rr * .32, Rr * .22, 0, 0, 7); ctx.fill();
          ctx.strokeStyle = L.spear; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); for (let i = 0; i < VI.rays; i++) { const a = i * Math.PI * 2 / VI.rays + .2, r0 = Rr * .25, r1 = Rr * (i % 2 ? .75 : 1.05); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .62); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * .62); } ctx.stroke(); } }
      for (const f of K.novas) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.1 - .45 * k);
        ctx.globalAlpha = .3 * k; ctx.fillStyle = L.nova; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = k; ctx.strokeStyle = L.novaCore; ctx.lineWidth = Math.max(2, s * .07 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = L.spearCore; ctx.lineWidth = Math.max(1, s * .025 * k); ctx.stroke(); }
      for (const h of K.hammers) { if (!h.on) continue; PT.x = h.x; PT.y = h.y; const [x, y] = toScreen(PT), E = SKY_HAMMER.echoes, fall = h.fired ? 0 : Math.max(0, Math.min(1, h.wait / (E.firstMs / 1000 + E.gapMs / 1000))), k = h.fired ? h.life / E.fall : 1;
        if (liftedView(floor, h, "skyHammerGhost", h.x, h.y, VC.fall * (1 - (1 - fall) * (1 - fall)), Math.atan2(h.dy, h.dx), 1, VC.ghostAlpha * (h.fired ? k : .4 + .6 * (1 - fall)), t)) {
          ctx.globalAlpha = .35 * (1 - fall) * k; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .3 * (1.4 - fall), s * .14 * (1.4 - fall), 0, 0, 7); ctx.fill(); } // Close View: the ghost lifted, its shadow closing in under it
        else { const hy = floor ? 0 : 1; ctx.globalAlpha = .55 * k; ctx.strokeStyle = L.ghost; ctx.lineWidth = Math.max(2, s * .06); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y - s * (.3 + 1.4 * fall) * hy); ctx.lineTo(x - h.dx * s * .5, y - s * (.9 * hy + 1.4 * fall * hy) - h.dy * s * .5); ctx.stroke(); // the ghost haft
          ctx.globalAlpha = .6 * k; drawMeteorHead(ctx, x, y - s * (.25 + 1.4 * fall) * hy, s * (.22 + (floor ? .15 * fall : 0)), h.seq * .7, .9, 0, true, t); } // the ghost head falling onto the spot
        if (h.fired) { ctx.globalAlpha = .5 * k; ctx.strokeStyle = L.ghost; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.ellipse(x, y, SKY_HAMMER.slam.radius * s * (1.2 - .4 * k), SKY_HAMMER.slam.radius * s * .62 * (1.2 - .4 * k), 0, 0, 7); ctx.stroke(); } }
      ctx.lineCap = "round";
      for (const q of K.spears) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), S = SKY_HAMMER.spears, flown = S.life - q.life;
        if (floor) { // Close View: the spear itself lifted (it rises out of the ground, tips over, then flies at chest height)
          const rising = q.rise > 0, u = rising ? q.z : 1, fade = q.homing ? 1 : Math.max(.2, Math.min(1, q.after / .5)), kind = rising ? "skySpearRise" : flown < VC.tilt ? "skySpearTilt" : "skySpear";
          const lift = rising ? -VC.sunk + (VC.sunk + VC.stand) * (1 - (1 - u) * (1 - u)) : flown < VC.tilt ? VC.stand + (VC.lift - VC.stand) * flown / VC.tilt : VC.lift;
          if (liftedView(floor, q, kind, q.x, q.y, lift, Math.atan2(q.dy, q.dx), .35 + .65 * fade, 1, t)) { // a spent spear shrinks away (lit parts are never dithered)
            if (rising) { ctx.globalAlpha = .5 + .4 * u; ctx.fillStyle = L.spearGlow; ctx.beginPath(); ctx.ellipse(x, y, s * (.14 + .16 * u), s * (.09 + .09 * u), 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = L.spearCore; ctx.beginPath(); ctx.ellipse(x, y, s * .07, s * .045, 0, 0, 7); ctx.fill(); } // the well of light it rises from
            else { ctx.globalAlpha = .22 * fade; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .2, s * .05, Math.atan2(q.dy, q.dx), 0, 7); ctx.fill(); } // its shadow
            continue; }
          if (q.rise > 0) { ctx.globalAlpha = .4 + .5 * q.z; ctx.fillStyle = L.spearGlow; ctx.beginPath(); ctx.ellipse(x, y, s * (.12 + .18 * q.z), s * (.08 + .1 * q.z), 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = L.spearCore; ctx.beginPath(); ctx.arc(x, y, s * .06, 0, 7); ctx.fill(); continue; } } // no model slot: the floor's well of light
        if (q.rise > 0) { const u = 1 - (1 - q.z) * (1 - q.z), h = s * (.25 + .9 * u); // rising out of the ground: a pillar of light, its head leading
          ctx.globalAlpha = .5 * (1 - q.z) + .2; ctx.fillStyle = L.spearGlow; ctx.beginPath(); ctx.ellipse(x, y, s * .2, s * .1, 0, 0, 7); ctx.fill();
          ctx.globalAlpha = .35 + .5 * q.z; ctx.strokeStyle = L.spearGlow; ctx.lineWidth = Math.max(3, s * .16); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
          ctx.globalAlpha = 1; ctx.strokeStyle = L.spear; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(x, y - h * .15); ctx.lineTo(x, y - h); ctx.stroke();
          ctx.fillStyle = L.spearCore; ctx.beginPath(); ctx.moveTo(x, y - h - s * .16); ctx.lineTo(x - s * .06, y - h + s * .02); ctx.lineTo(x + s * .06, y - h + s * .02); ctx.closePath(); ctx.fill(); continue; }
        const len = s * .75, bx = x - q.dx * len, by = y - q.dy * len, lift = s * .35 * up, fade = q.homing ? 1 : Math.max(.2, Math.min(1, q.after / .5));
        ctx.globalAlpha = .18 * fade; ctx.strokeStyle = L.spearGlow; ctx.lineWidth = Math.max(3, s * .12); ctx.beginPath(); ctx.moveTo(bx - q.dx * len * .6, by - q.dy * len * .6 - lift); ctx.lineTo(bx, by - lift); ctx.stroke(); // the trail
        ctx.globalAlpha = .3 * fade; ctx.lineWidth = Math.max(4, s * .2); ctx.beginPath(); ctx.moveTo(bx, by - lift); ctx.lineTo(x, y - lift); ctx.stroke();
        ctx.globalAlpha = .95 * fade; ctx.strokeStyle = L.spear; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(bx, by - lift); ctx.lineTo(x, y - lift); ctx.stroke();
        ctx.fillStyle = L.spearCore; ctx.beginPath(); ctx.moveTo(x + q.dx * s * .18, y + q.dy * s * .18 - lift); ctx.lineTo(x - q.dy * s * .07, y + q.dx * s * .07 - lift); ctx.lineTo(x + q.dy * s * .07, y - q.dx * s * .07 - lift); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = .25 * fade; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .12, s * .05, 0, 0, 7); ctx.fill(); }
    }
    // Heightened Senses: eight small gold pips in an arc over the Wayfarer's head, lit one a stack (the hammer only). Close View:
    // a card standing over her head (close-view.ts captureActor with no model: the billboard), so it reads above the fight.
    if (p && p.hp > 0 && isSkyHammer(game.save?.equipment?.primary) && game.save?.activeWeaponSlot !== "secondary" && sensesStacks(game) > 0) {
      const rec = floor?.captureActor ? (K.sensesHalo ||= withView({}, null)) : null;
      if (rec && liftedView(floor, rec, "sensesPips", p.x + .5, p.y + .82, 0, still ? 0 : t * (sensesPaused(game) ? .3 : 1.2), 1, 1, t)) rec.view.pres.paletteMap = SENSES_PIP_MAPS[Math.min(8, sensesStacks(game))]; // Close View: a halo of pips over her head, the first n lit gold
      else { PT.x = p.x + .5; PT.y = p.y + .45; const [x, y] = toScreen(PT); drawSensesPips(ctx, game, x, y - s * .45 * up, s, t, still); }
    }
  } finally { ctx.restore(); }
}
// The Starfall wave (game.ts launchStarWave; tool-forms.ts drawToolForms hands every `starWave` shot here): the floor's crescent
// (the Arc Wave's own shape: `R` px, centred `back` of it behind the shot at (x, y), +-`span` rad of heading `a`) as a crest of light,
// a blue rim round a gold core and a white-gold edge, its sparks trailing. Close View (`capture`) stands it up as a crescent wall
// (close-view-companion-models.ts starWave, scaled to the same radius) and keeps a soft glow on the floor under it. The shot's
// view is made once with its first draw, kept beside the shot (STAR_VIEWS; one a shot, shots are capped: retireArcWaves).
const STAR_VIEWS = new WeakMap();
function drawStarWaveCard(c, rec, v, unit) { const L = SKY_HAMMER.look, x = v.x * unit, y = v.y * unit, R = rec.R * unit * .8; c.save(); c.lineCap = "round";
  c.globalAlpha = .5; c.strokeStyle = L.spearGlow; c.lineWidth = unit * .18; c.beginPath(); c.ellipse(x, y, R, R * .45, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
  c.globalAlpha = 1; c.strokeStyle = SKY_HAMMER.wave.color; c.lineWidth = unit * .08; c.stroke(); c.strokeStyle = L.spearCore; c.lineWidth = unit * .03; c.stroke(); c.restore(); }
export const STAR_WAVE_VIEW = Object.freeze({ glow: .2, rim: .3, core: .13, edge: .045, sparks: 7 });
export function drawStarWave(ctx, p, x, y, a, R, s, span, back, still = false, capture = null) {
  const L = SKY_HAMMER.look, V = STAR_WAVE_VIEW, cx = x - Math.cos(a) * R * back, cy = y - Math.sin(a) * R * back, fade = Math.max(0, Math.min(1, (Number(p.life) || 0) / .25)), born = Math.min(1, (Number(p.age) || 0) / .08);
  let w = capture ? STAR_VIEWS.get(p) : null; if (capture && !w) STAR_VIEWS.set(p, w = withView({ source: p, R: 1 }, drawStarWaveCard)); w && (w.R = R / s); // its card (no model slot free): the crest standing as an arch of light // never on the shot itself: shots are copied into the area's snapshot
  const lifted = !!capture && liftedView(capture, w, "starWave", p.x, p.y, -.5 * (1 - Math.min(fade, born)), a, R / s, 1); // rising out of the ground as it rolls out, sinking back as it fades
  ctx.save(); ctx.lineCap = "round";
  ctx.globalAlpha = (lifted ? .35 : .5) * fade; ctx.strokeStyle = L.spearGlow; ctx.lineWidth = s * V.rim * (lifted ? 1.4 : 1); ctx.beginPath(); ctx.arc(cx, cy, R, a - span, a + span); ctx.stroke();
  { ctx.globalAlpha = (lifted ? .45 : .95) * fade; ctx.strokeStyle = SKY_HAMMER.wave.color; // lifted: its foot of light still on the floor (and the whole crest, if no model slot was free) ctx.lineWidth = s * V.core; ctx.beginPath(); ctx.arc(cx, cy, R, a - span, a + span); ctx.stroke();
    ctx.strokeStyle = L.spearCore; ctx.lineWidth = s * V.edge; ctx.beginPath(); ctx.arc(cx, cy, R + s * .04, a - span * .9, a + span * .9); ctx.stroke();
    ctx.fillStyle = L.spearCore; for (let i = 0; i < V.sparks; i++) { const u = (i + .5) / V.sparks, th = a - span + 2 * span * u, back2 = s * (.18 + .3 * ((i * 7) % 5) / 5) * (still ? 1 : .7 + .3 * Math.sin((Number(p.age) || 0) * 18 + i)); // sparks shed behind the crest
      ctx.globalAlpha = .7 * fade; ctx.beginPath(); ctx.arc(cx + Math.cos(th) * (R - back2), cy + Math.sin(th) * (R - back2), s * .035, 0, 7); ctx.fill(); } }
  ctx.restore(); return lifted;
}
