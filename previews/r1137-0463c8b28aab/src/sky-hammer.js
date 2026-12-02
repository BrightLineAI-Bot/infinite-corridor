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
// (`nova`: magic, `share` of the magic power, within `radius`).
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
import { hashSeed } from "./random.js?v=r1137-0463c8b28aab";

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
export const isSkyHammer = (item) => !!item && (item.id === SKY_HAMMER.key || item.name === SKY_HAMMER.name || String(item.id || "").startsWith(`${SKY_HAMMER.key}-`));

// ---------------------------------------------------------------- tiered finds (shared with storm-winder.ts)
function normalTierFind(f, F) {
  if (!plain(f) || !Number.isInteger(f.t) || f.t < 0 || f.t >= F.tiers || !["waiting", "opened", "none"].includes(f.state)) return null;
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
    if (prior) { Object.assign(prior, { i, rx: c.rx, ry: c.ry, state: "waiting" }); delete prior.x; delete prior.y; return prior; }
    const f = { t, i, rx: c.rx, ry: c.ry, state: "waiting" }; rec.finds.push(f); rec.finds.sort((a, b) => a.t - b.t); return f;
  }
  if (prior) { prior.state = "none"; delete prior.x; delete prior.y; return prior; }
  const f = { t, i: from, state: "none" }; rec.finds.push(f); rec.finds.sort((a, b) => a.t - b.t); return f;
}
// Every tier up to `tier` (the Aperture tier now) has its find chosen. Returns the record.
export function chooseTierFinds(save, field, F, tier) {
  const rec = plain(save?.[field]) && save[field].v === 1 && Array.isArray(save[field].finds) ? save[field] : ensureTierFinds(save, field, F); if (!rec) return null;
  const top = Math.min(F.tiers - 1, Math.max(0, Math.floor(Number(tier) || 0)));
  for (let t = 0; t <= top; t++) if (!findAt(rec, t)) chooseTierFind(save, rec, F, t);
  return rec;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openSpot(map, seed, rx, ry, F, t) {
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = F.edge;
  const used = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const q of map.tiles) if (q && !q.blocked && !q.environment && !q.structure && !q.chasm && !q.elev && q.x >= E && q.y >= E && q.x < w - E && q.y < h - E && Math.hypot(q.x - entry.x, q.y - entry.y) >= F.away && !used.has(`${q.x},${q.y}`) && !HAZARD.test(String(q.kind))) open.push(q);
  return open.length ? open[hashSeed(`${seed}:${F.key}-at:${t}:${rx},${ry}`) % open.length] : null;
}
export const tierFindObject = (F, f) => ({ id: `${F.kind}:${f.t}:${f.rx},${f.ry}`, kind: F.kind, tier: f.t, name: f.state === "opened" ? F.opened : F.name, x: f.x, y: f.y, state: f.state === "opened" ? "opened" : "closed", actions: f.state === "opened" ? [] : ["open"], actionLabels: { open: F.action } });
// game.ts loadArea, after every other find: the tier finds waiting in (rx, ry) (`firstSeen`: no atlas record before this load).
// A waiting find whose section turns out to be a town, or to have no open ground, passes to its next candidate. Returns how many
// were laid.
export function layTierFinds(map, save, field, F, tier, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return 0;
  const rec = chooseTierFinds(save, field, F, tier); if (!rec) return 0;
  let n = 0;
  for (const f of rec.finds) {
    if (f.state === "none" || f.rx !== rx || f.ry !== ry) continue;
    if (!Number.isFinite(f.x)) {
      if (f.state !== "waiting") continue;
      const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry, F, f.t) : null;
      if (!at) { chooseTierFind(save, rec, F, f.t, f.i + 1, f); continue; }
      f.x = at.x; f.y = at.y;
    }
    const id = `${F.kind}:${f.t}:${f.rx},${f.ry}`; if (map.objects?.some((o) => o.id === id)) continue;
    (map.objects ||= []).push(tierFindObject(F, f)); n++;
  }
  return n;
}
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
  const item = make(save, t);
  if (typeof store === "function" && store(item) === false) return { ok: false, first: false, message: "Your pack is full: make room first." };
  Object.assign(o, { state: "opened", actions: [], name: F.opened }); f.state = "opened"; rec.unlocked = true; // found: it joins the drops (items.ts FOUND_LOOT)
  return { ok: true, first: true, item, message: said(t) };
}

// ---------------------------------------------------------------- the save and the item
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
const freshSpear = () => ({ on: false, seq: 0, x: 0, y: 0, z: 0, dx: 1, dy: 0, rise: 0, life: 0, power: 0, target: null, homing: true, after: 0, n: 0, hits: new Array(SKY_HAMMER.spears.maxHits).fill(null), crater: false });
const freshHammer = () => ({ on: false, seq: 0, fired: false, wait: 0, life: 0, x: 0, y: 0, dx: 1, dy: 0, power: 0, nova: 0, share: 0 });
const freshFlash = () => ({ life: 0, max: 1, x: 0, y: 0, r: 0, kind: "", wrath: 0 });
export function createHammerPools(where = "") {
  const P = SKY_HAMMER.pools;
  return { where, seq: 0, swings: 0,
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
  flash(K, "impact", cx, cy, H.radius, .38);
  raiseSpears(game, cx, cy, SKY_HAMMER.spears.count, S.magic * SKY_HAMMER.spears.share, SKY_HAMMER.spears.ring, S.dx, S.dy);
  const echoes = Math.min(SKY_HAMMER.echoes.max, Math.max(0, Math.floor(Number(typeof game.hammerEchoes === "function" ? game.hammerEchoes() : 0) || 0)));
  for (let i = 0; i < echoes; i++) {
    const E = SKY_HAMMER.echoes, h = oldest(K.hammers, (o) => o.on); K.seq = (K.seq + 1) % 1e9;
    Object.assign(h, { on: true, seq: K.seq, wait: (E.firstMs + E.gapMs * i) / 1000, life: E.fall, x: cx, y: cy, dx: S.dx, dy: S.dy, share: E.shares[Math.min(i, E.shares.length - 1)], power: S.power, nova: S.magic * E.nova.share, fired: false });
  }
  if (typeof game.hammerAwakened === "function") game.hammerAwakened(now, S.dx, S.dy, first);
  return struck;
}
// An afterimage hammer comes down: an Echo copy of the slam on its spot and a nova round the Wayfarer. No spears.
function fireAfterimage(game, h, now) {
  const K = game.skyHammer, H = SKY_HAMMER.slam, E = SKY_HAMMER.echoes, p = game.player, ox = p.x + .5, oy = p.y + .45;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue;
    if (Math.hypot(e.x + .5 - h.x, e.y + .45 - h.y) <= H.radius + pad(e) && typeof game.hammerEcho === "function") game.hammerEcho(e, h.power * h.share, now, h.x, h.y);
    if (!e.dead && Math.hypot(e.x + .5 - ox, e.y + .45 - oy) <= E.nova.radius + pad(e) && typeof game.hammerMagic === "function") game.hammerMagic(e, h.nova, now, E.nova.stun);
  }
  nova(K, ox, oy, E.nova.radius, .42);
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
  flash(K, "crater", cx, cy, C.radius, .7, wrath);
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
// The star-rock head seen from above or the side at (x, y) pixels, radius `r`; `rot` turns its lumps; `heat` (0..1) lights its
// cracks; `wrath` (0..1) reddens them. A broken, misshapen meteorite: nine uneven lumps, a darker underside, glowing seams.
const LUMPS = [1, .78, .95, .7, 1.08, .82, .9, .66, .98];
export function drawMeteorHead(ctx, x, y, r, rot = 0, heat = .5, wrath = 0, still = false, t = 0) {
  const L = SKY_HAMMER.look, n = LUMPS.length;
  ctx.save();
  const glow = .18 + .25 * heat + .3 * wrath; ctx.globalAlpha = glow; ctx.fillStyle = wrath > .05 ? L.wrath : L.glow; ctx.beginPath(); ctx.arc(x, y, r * (1.45 + .3 * wrath), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = L.rockDark; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = rot + i * Math.PI * 2 / n, k = LUMPS[i % n] * r; i ? ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k) : ctx.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = L.rock; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = rot + i * Math.PI * 2 / n, k = LUMPS[(i + 3) % n] * r * .86; i ? ctx.lineTo(x - r * .08 + Math.cos(a) * k, y - r * .1 + Math.sin(a) * k) : ctx.moveTo(x - r * .08 + Math.cos(a) * k, y - r * .1 + Math.sin(a) * k); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = L.rockHi; ctx.beginPath(); ctx.ellipse(x - r * .32, y - r * .36, r * .3, r * .18, rot * .3 - .4, 0, 7); ctx.fill();
  ctx.fillStyle = L.rockDark; for (const [u, v, w] of [[.3, .2, .16], [-.2, .35, .12], [.1, -.25, .1]]) { ctx.beginPath(); ctx.arc(x + Math.cos(rot) * u * r - Math.sin(rot) * v * r, y + Math.sin(rot) * u * r + Math.cos(rot) * v * r, r * w, 0, 7); ctx.fill(); } // pits
  const pulse = still ? 1 : .8 + .2 * Math.sin(t * 7);
  // Blue veins of light running all through the rock (Tim, 2026-11-30), brighter with `heat` (a slam, Impact Crater's charge);
  // wrath turns them red. A wide soft stroke under a thin bright core, one path, rotated with the rock.
  const c = Math.cos(rot), sn = Math.sin(rot), P = (u, v) => [x + (u * c - v * sn) * r, y + (u * sn + v * c) * r];
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? L.crackCore : L.crack; /* the veins stay blue; stored wrath lights the gold glow round the head */ ctx.globalAlpha = Math.min(1, (pass ? .5 + .5 * heat : .35 + .45 * heat) * pulse); ctx.lineWidth = Math.max(1, r * (pass ? .05 : .13));
    ctx.beginPath();
    for (const vein of VEINS) { for (let i = 0; i < vein.length; i += 2) { const [px, py] = P(vein[i], vein[i + 1]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } }
    ctx.stroke();
  }
  ctx.restore();
}
// The hammer in hand (Standard View, renderer.ts, after the body): carried over the shoulder, the haft angled up and back and the
// star-rock behind the head; swinging (`k` 0..1 of the drawn swing), it rises overhead and comes down ahead along `aim`.
// `raise` (0..1): Impact Crater's charge holds it high; `wrath` reddens it.
export function drawSkyHammerStd(ctx, x, y, s, facing = "down", k = -1, aim = null, raise = 0, wrath = 0, t = 0, still = false) {
  const L = SKY_HAMMER.look, side = facing === "left" ? -1 : 1, ax = Number(aim?.x) || 0, ay = Number(aim?.y) || 0, am = Math.hypot(ax, ay);
  const hx = x + side * s * .2, hy = y - s * .12; // the hand, at the shoulder
  let a; // the haft's angle from the hand (screen radians; the head is at its end)
  const rest = side > 0 ? -2.35 : -.79; // up and back over the shoulder
  if (raise > 0) a = -Math.PI / 2 + side * .25 * (1 - raise);
  else if (k >= 0 && k <= 1) {
    const down = am > .01 ? Math.atan2(ay, ax) : side > 0 ? 0 : Math.PI, up = -Math.PI / 2;
    if (k < .45) { const u = k / .45; a = rest + (up - rest) * u * u; } else { const u = Math.min(1, (k - .45) / .2); let dd = down - up; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI; a = up + dd * (1 - (1 - u) * (1 - u)); }
  } else a = rest;
  const len = s * .78, ex = hx + Math.cos(a) * len, ey = hy + Math.sin(a) * len;
  ctx.save(); ctx.lineCap = "round";
  ctx.strokeStyle = "#00000055"; ctx.lineWidth = Math.max(3, s * .1); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = L.haft; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(hx - Math.cos(a) * s * .1, hy - Math.sin(a) * s * .1); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = L.band; ctx.lineWidth = Math.max(2, s * .085); ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * len * .82, hy + Math.sin(a) * len * .82); ctx.lineTo(hx + Math.cos(a) * len * .9, hy + Math.sin(a) * len * .9); ctx.stroke();
  drawMeteorHead(ctx, ex + Math.cos(a) * s * .1, ey + Math.sin(a) * s * .1, s * .23, a, k >= 0 && k <= 1 ? .9 : .45 + .5 * raise, wrath, still, t);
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
// The spears, afterimages, novas, impacts, craters and the Heightened Senses pips (Standard View; Close View's floor through the
// same pass: `floor` set, nothing is lifted off the ground, as Close View lays this layer on its floor). One pass over the fixed
// pools; no allocation. Reduced motion and safe mode hold the pulsing and shimmer still.
export function drawSkyHammerEffects(ctx, game, toScreen, s, t, floor = null) {
  const K = game.skyHammer; const L = SKY_HAMMER.look, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), p = game.player, up = floor ? 0 : 1;
  ctx.save(); try {
    if (K) {
      for (const f of K.flashes) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.12 - .3 * k), crater = f.kind === "crater";
        ctx.globalAlpha = .35 * k; ctx.fillStyle = crater ? (f.wrath > .05 ? L.wrath : L.crater) : L.impact; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = .95 * k; ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(2, s * .08 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = "#3a2414"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); for (let i = 0; i < (crater ? 9 : 6); i++) { const a = i * Math.PI * 2 / (crater ? 9 : 6) + .3; ctx.moveTo(x + Math.cos(a) * R * .15, y + Math.sin(a) * R * .1); ctx.lineTo(x + Math.cos(a) * R * .95, y + Math.sin(a) * R * .6); } ctx.stroke(); // the cracks
        if (crater) { ctx.globalAlpha = .6 * k; ctx.fillStyle = "#1c120b"; ctx.beginPath(); ctx.ellipse(x, y, R * .45, R * .28, 0, 0, 7); ctx.fill(); } }
      for (const f of K.novas) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.1 - .45 * k);
        ctx.globalAlpha = .3 * k; ctx.fillStyle = L.nova; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = k; ctx.strokeStyle = L.novaCore; ctx.lineWidth = Math.max(2, s * .07 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke(); }
      for (const h of K.hammers) { if (!h.on) continue; PT.x = h.x; PT.y = h.y; const [x, y] = toScreen(PT), E = SKY_HAMMER.echoes, fall = h.fired ? 0 : Math.max(0, Math.min(1, h.wait / (E.firstMs / 1000 + E.gapMs / 1000))), k = h.fired ? h.life / E.fall : 1;
        const hy = floor ? 0 : 1; ctx.globalAlpha = .55 * k; ctx.strokeStyle = L.ghost; ctx.lineWidth = Math.max(2, s * .06); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y - s * (.3 + 1.4 * fall) * hy); ctx.lineTo(x - h.dx * s * .5, y - s * (.9 * hy + 1.4 * fall * hy) - h.dy * s * .5); ctx.stroke(); // the ghost haft
        ctx.globalAlpha = .6 * k; drawMeteorHead(ctx, x, y - s * (.25 + 1.4 * fall) * hy, s * (.22 + (floor ? .15 * fall : 0)), h.seq * .7, .9, 0, true, t); // the ghost head falling onto the spot (Close View's floor: its shadow growing in)
        if (h.fired) { ctx.globalAlpha = .5 * k; ctx.strokeStyle = L.ghost; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.ellipse(x, y, SKY_HAMMER.slam.radius * s * (1.2 - .4 * k), SKY_HAMMER.slam.radius * s * .62 * (1.2 - .4 * k), 0, 0, 7); ctx.stroke(); } }
      ctx.lineCap = "round";
      for (const q of K.spears) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT);
        if (q.rise > 0 && floor) { ctx.globalAlpha = .4 + .5 * q.z; ctx.fillStyle = L.spearGlow; ctx.beginPath(); ctx.ellipse(x, y, s * (.12 + .18 * q.z), s * (.08 + .1 * q.z), 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = L.spearCore; ctx.beginPath(); ctx.arc(x, y, s * .06, 0, 7); ctx.fill(); continue; } // Close View's floor: a well of light opening
        if (q.rise > 0) { const h = s * (.25 + .9 * q.z); ctx.globalAlpha = .35 + .5 * q.z; ctx.strokeStyle = L.spearGlow; ctx.lineWidth = Math.max(3, s * .16); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
          ctx.globalAlpha = 1; ctx.strokeStyle = L.spearCore; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(x, y - h * .2); ctx.lineTo(x, y - h); ctx.stroke(); continue; } // rising out of the ground
        const len = s * .75, bx = x - q.dx * len, by = y - q.dy * len, lift = s * .35 * up, fade = q.homing ? 1 : Math.max(.2, Math.min(1, q.after / .5));
        ctx.globalAlpha = .3 * fade; ctx.strokeStyle = L.spearGlow; ctx.lineWidth = Math.max(4, s * .2); ctx.beginPath(); ctx.moveTo(bx, by - lift); ctx.lineTo(x, y - lift); ctx.stroke();
        ctx.globalAlpha = .95 * fade; ctx.strokeStyle = L.spear; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(bx, by - lift); ctx.lineTo(x, y - lift); ctx.stroke();
        ctx.fillStyle = L.spearCore; ctx.beginPath(); ctx.moveTo(x + q.dx * s * .18, y + q.dy * s * .18 - lift); ctx.lineTo(x - q.dy * s * .07, y + q.dx * s * .07 - lift); ctx.lineTo(x + q.dy * s * .07, y - q.dx * s * .07 - lift); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = .25 * fade; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .12, s * .05, 0, 0, 7); ctx.fill(); }
    }
    // Heightened Senses: eight small pips in an arc over the Wayfarer's head, lit one a stack (the hammer only).
    if (p && p.hp > 0 && isSkyHammer(game.save?.equipment?.primary) && game.save?.activeWeaponSlot !== "secondary") {
      const n = sensesStacks(game), max = sensesStacksMax(), held = sensesPaused(game); if (n > 0) { PT.x = p.x + .5; PT.y = p.y + .45; const [x, y] = toScreen(PT), idle = K && !held ? K.senses.idle / sensesDecay(game) : 0; // paused: no drain, and a ring round each lit pip
        for (let i = 0; i < max; i++) { const a = -Math.PI / 2 + (i - (max - 1) / 2) * .26, lit = i < n, r = s * .95; ctx.globalAlpha = lit ? (still ? .95 : .75 + .25 * Math.sin(t * 9 + i)) * (1 - .55 * idle) : .45; ctx.fillStyle = lit ? L.senses : L.sensesOff;
          ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y - s * .45 * up + Math.sin(a) * r * .6, s * (lit ? .065 : .045), 0, 7); ctx.fill();
          if (held && lit) { ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y - s * .45 * up + Math.sin(a) * r * .6, s * .095, 0, 7); ctx.stroke(); } } }
    }
  } finally { ctx.restore(); }
}
