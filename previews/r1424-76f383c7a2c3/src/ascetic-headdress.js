// The Ascetic's Headdress (Tim, 2026-11-30; the tuned "T7" numbers): a primary with no basic attack. Worn in the weapon slot it
// gives no swing, no weapon art and no Transpose seal: Attack does nothing until the Viscera gauge is full. This module holds its
// numbers, its rare finds (one at every Infinite tier, through sky-hammer.js?v=r1424-76f383c7a2c3's shared tiered-find helpers), the gauge, the Wave,
// Tainted Ground and its awakened eruptions, the per-foe marks the hit rules read, the saved runtime and the drawings; game.ts,
// hit-cast-passives.ts (the damage-taken and damage-dealt multiples), cosmetics.ts (the body while worn) and the renderers call it.
//
// THE PASSIVE (ASCETIC.bonus): while it is worn every other blow of the Wayfarer's (spells, tool shots, Echo copies, companions
// and summons) deals `bonus` more. It is a foe-side mark refreshed each frame on every foe (FOE_MARK.worn), read where every
// damage-taken multiple is (hit-cast-passives.ts vulnScale for damage over time, procs, Echo copies and bites; passiveHit for
// hits), the route Tempo's "all your damage" takes. It does not scale with any stat. The gauge's own blasts never take it.
// 2026-12-02 (Tim): the mark names the save it was laid for and reads the Headdress worn there at the moment of the blow, so the
// bonus ends the instant it is taken off (asceticTakenScale), and a forged Headdress gives a little more (asceticBonus,
// ASCETIC.power). The gauge is kept while another weapon or preset is in hand; Tainted Ground still ends when it is taken off.
//
// THE VISCERA GAUGE (ASCETIC.gauge): fills from the damage the Wayfarer deals, normalised to her own recent damage rate (as the
// Strider Rig reads it: what foes lost since the last frame, the Headdress's own blasts excluded, a bias-corrected average over
// `window` s, measured while a fight is under way), so `fillSecs` of steady fighting fills it whatever the build; each Echo glyph
// in the Headdress (up to `echoMax`) makes it `echoFaster` quicker (two: 25 s). A burst counts at most `fillCap` times the rate.
// A fight that begins (a foe within `reach` takes aggro after `calm` s with none) starts the gauge at `start` if it is lower, so
// the payoff comes in a short boss fight. It does not fill while Tainted Ground is down.
//
// THE VISCERA WAVE (ASCETIC.wave): Attack with the gauge full. The Wayfarer's damage rate is snapshotted; every foe within `radius`
// shares `secs` seconds of it (magic, a plain blow: no on-hit effects, no damage-taken multiples). It lays Tainted Ground.
//
// TAINTED GROUND (ASCETIC.ground): a circle `radius` tiles round where she stood, for `secs` s. Foes inside take `taken` more from
// her (FOE_MARK.tainted, read with the passive), move `slow` slower (each frame's step, up to `maxStep`, is cut; a teleport is
// never touched) and deal `foeCut` less (hit-cast-passives.ts foeDealtScale). Standing inside, the Wayfarer's attack and cast
// speed rise by `speed` (armour's attackSpeed and spellCooldown through game.ts armorGlyphBonus, never past `speedCap`) and she
// heals `heal` of her maximum health a second. When it ends the gauge starts again from empty.
//
// AWAKENED (ASCETIC.awakened): the ground draws foes in, `pull` tiles a second toward its centre (anchored foes are never moved:
// game.ts asceticAnchored, the weapon arts' rule), and a Viscera Eruption bursts every `every` s at a random foe inside: `secs` s
// of the snapshotted rate (with the ground's `taken`), magic, shared among the foes within `radius` of it.
//
// FINDS (ASCETIC_FIND): rare world finds, one at every Infinite tier the Wayfarer reaches, through sky-hammer.js?v=r1424-76f383c7a2c3's tiered-find
// helpers (save.asceticHeaddress = { v: 1, unlocked, finds: [...] }); never a milestone, never forged, never given. Once one is
// taken it joins the drops (items.ts FOUND_LOOT, share .1).
//
// Save: save.asceticHeaddress (the finds; additive at schema 14, ensureAsceticHeaddress in freshSave and migrateSave) and
// playerRuntime.ascetic (savedAscetic / restoreAscetic): the gauge, the rate, the calm clock and Tainted Ground under way (in its
// own area), so a reload resumes mid-zone exactly. Bounds: one runtime record per Game, a fixed pool of eruption flashes, one
// wave flash; per-foe records live in a WeakMap (never on the foe, never saved). No per-frame allocation.
import { hashSeed } from "./random.js?v=r1424-76f383c7a2c3";
import { relicStatusDamage, relicStatusDuration, RELIC_STATUS_STRETCH_MAX } from "./relic-armor.js?v=r1424-76f383c7a2c3"; // the Timemaster's Garb: Tainted Ground lingers longer, its eruptions hit harder
import { registerTierFind, ensureTierFinds, layTierFinds, tierFindScent, openTierFind, chooseTierFinds } from "./sky-hammer.js?v=r1424-76f383c7a2c3";

export const ASCETIC = Object.freeze({
  name: "Ascetic's Headdress", key: "primary-ascetic-headdress", property: "ascetic",
  text: "A gold ceremonial mask with a serene face, crowned by a headdress. It strikes no blow of its own: worn, it starves the body and feeds every other blow, and the viscera it gathers burst out in a wave that taints the ground.",
  // items.ts PRIMARY_PROFILES["primary-ascetic-headdress"]: no basic attack (`none`); `damage` is what a Shadow Clone's arc reads.
  profile: Object.freeze({ shape: "none", range: 1.5, arc: 90, damage: 7, none: true }),
  bonus: .05, // flat: every other blow of the Wayfarer's while worn; no stat scaling
  // Tim, 2026-12-02: a higher-power Headdress scales the bonus a little. Its power above its base (the forge's ranks, upgradeRank)
  // lifts `bonus` evenly to `top` at `ranks` (items.ts REFINEMENT.max); never past it. A found Headdress (rank 0) gives `bonus`.
  power: Object.freeze({ top: .08, ranks: 20 }),
  gauge: Object.freeze({ fillSecs: 30, echoFaster: .1, echoMax: 2, window: 4, fillCap: 3, minRate: 1, start: .4, calm: 8, reach: 10 }),
  wave: Object.freeze({ secs: 3, radius: 4, poseMs: 560, life: .9 }),
  ground: Object.freeze({ radius: 4, secs: 10, taken: .3, slow: .3, foeCut: .2, speed: .25, speedCap: .6, heal: .01, linger: .25, maxStep: .5 }),
  awakened: Object.freeze({ pull: .5, rest: .3, every: 1.5, secs: .3, radius: 1.2, life: .62 }),
  pools: Object.freeze({ eruptions: 6 }),
  item: Object.freeze({ tier: "epic", above: 2 }), // a found Headdress: its tier and its power `above` the Wayfarer's level
  // Crimson and gold (Tim, 2026-11-30: "a visceral crimson-and-gold palette").
  look: Object.freeze({ crimson: "#a3122e", blood: "#d0243f", deep: "#3d0610", vein: "#ff4d5e", gold: "#e3b341", goldCore: "#fff1b0", goldDark: "#8a5a12",
    gaugeOff: "#2a0b11", mask: "#d9a53a", maskHi: "#ffe39a", maskDark: "#7a4d10" }),
});

// The body while it is worn (Tim, 2026-11-30): emaciated and gaunt, in tattered rags (a loincloth; her chest wrap too), the mask
// become a gold ceremonial mask with a serene face under a crown of gold rays. Read through cosmetics.ts bodyLook, so both views
// and the Wardrobe draw it as they draw a body skin, only while the Headdress is equipped. `kit`: close-view-player-forms.ts
// CLOSE_VIEW_ASCETIC_KIT (his) and CLOSE_VIEW_ASCETIC_KIT_F (hers, with the chest wrap); `shade` 3: the hero shader's gaunt skin
// and gold (close-view-hero-gl.ts u_body 3) and close-view-hero.js?v=r1424-76f383c7a2c3's gaunt fit; `std.ascetic`: Standard View's colours
// (renderer.ts drawAsceticStd).
export const ASCETIC_BODY = Object.freeze({ skin: "ascetic-headdress", kit: Object.freeze({ male: "ascetic", female: "asceticF" }), shade: 3,
  std: Object.freeze({ ascetic: Object.freeze({ skin: "#c09a74", skinLit: "#dcbb92", skinDark: "#866249", rib: "#74513b", rag: "#9a8562", ragDark: "#62513a", ragLit: "#bba882", band: "#5a4430",
    ash: "#a39483", gold: "#e0ad3c", goldLit: "#ffe08a", goldDark: "#8a5a12", lid: "#7a4d10", mark: "#a3122e", hair: "#d8d4c8", foot: "#6e5a48" }) }) });

// The rare finds: sky-hammer.js?v=r1424-76f383c7a2c3's tiered-find rules on their own versioned key (a new placement rule takes a new key).
export const ASCETIC_FIND = Object.freeze({
  v: 1, key: "ascetic-headdress-find:v1", kind: "hermitShrine", tiers: 40,
  ring: Object.freeze({ min: 4, max: 10, perTier: 1, perTier2: 2, cap: 60 }),
  tries: 48, scent: 1, away: 5, edge: 2,
  name: "A hermit's shrine", opened: "An empty hermit's shrine", action: "Take the headdress", drawn: 1.2,
  scentText: (way) => `Incense, old and cold, and a glint of gold on the wind: a hermit kept a shrine to the ${way}, a section off.`,
});

const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export const isAscetic = (item) => !!item && (item.id === ASCETIC.key || item.name === ASCETIC.name || String(item.id || "").startsWith(`${ASCETIC.key}-`));
export const asceticWorn = (save) => isAscetic(save?.equipment?.primary);
// The flat bonus of a Headdress `item` (0 for anything else): ASCETIC.bonus at rank 0, rising evenly to ASCETIC.power.top.
export function asceticBonus(item) {
  if (!isAscetic(item)) return 0; const P = ASCETIC.power, rank = Math.min(P.ranks, Math.max(0, Math.floor(Number(item.upgradeRank) || 0)));
  return ASCETIC.bonus + (P.top - ASCETIC.bonus) * rank / P.ranks;
}

// ---------------------------------------------------------------- the save and the item
export const ensureAsceticHeaddress = (save) => ensureTierFinds(save, "asceticHeaddress", ASCETIC_FIND);
export function asceticItem(save, t = 0) {
  const T = ASCETIC.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above;
  return { id: `${ASCETIC.key}-t${Math.max(0, Math.floor(Number(t) || 0))}`, name: ASCETIC.name, slot: "primary", power, basePower: power, upgradeRank: 0, property: ASCETIC.property, tier: T.tier, affixes: [] };
}
export const chooseAsceticFinds = (save, tier) => chooseTierFinds(save, "asceticHeaddress", ASCETIC_FIND, tier);
export const layAsceticFinds = (map, save, tier, rx, ry, firstSeen) => layTierFinds(map, save, "asceticHeaddress", ASCETIC_FIND, tier, rx, ry, firstSeen);
export const asceticScent = (save, rx, ry) => tierFindScent(save, "asceticHeaddress", ASCETIC_FIND, rx, ry);
export const openHermitShrine = (save, o, store) => openTierFind(save, "asceticHeaddress", ASCETIC_FIND, o, asceticItem, store,
  (t) => `A hermit's shrine, long cold: on its stone lies a gold mask with a calm face, crowned by a headdress (Infinite tier ${t}). The ${ASCETIC.name} is in your pack.`);

// ---------------------------------------------------------------- pure rules
// Seconds of steady fighting to fill the gauge with `echoes` Echo glyphs in the Headdress.
export const gaugeFillSeconds = (echoes = 0) => { const G = ASCETIC.gauge; return G.fillSecs / (1 + G.echoFaster * Math.min(G.echoMax, Math.max(0, Math.floor(Number(echoes) || 0)))); };
// The gauge gained from `lost` health dealt in `dt` s at a damage rate `rate` (a second), filling in `fillT` s.
export function gaugeGain(lost, dt, rate, fillT) { const G = ASCETIC.gauge; return rate > G.minRate && lost > 0 && dt > 0 && fillT > 0 ? Math.min(G.fillCap * dt, lost / rate) / fillT : 0; }
// The Wave's blow on each of `n` foes, and an eruption's, from the snapshotted rate.
export const waveShare = (snap, n) => Math.max(0, Number(snap) || 0) * ASCETIC.wave.secs / Math.max(1, n);
export const eruptionShare = (snap, n) => Math.max(0, Number(snap) || 0) * ASCETIC.awakened.secs * (1 + ASCETIC.ground.taken) / Math.max(1, n);
// The armour speed bonus standing in the ground: `speed` faster is a cooldown `1 - 1 / (1 + speed)` shorter.
export const GROUND_BUFF = Object.freeze({ attackSpeed: 1 - 1 / (1 + ASCETIC.ground.speed), spellCooldown: 1 - 1 / (1 + ASCETIC.ground.speed) });

// ---------------------------------------------------------------- per-foe marks (runtime only, never on the foe)
// One record a foe: its last-seen health and place (the rate and the slow), and until when (game ms) it carries the passive and
// the ground's mark. Made once per foe and reused; a foe gone from the game is collected with its record.
const FOE = new WeakMap();
const rec = (e) => { let r = FOE.get(e); if (!r) FOE.set(e, r = { hp: 0, x: 0, y: 0, stamp: 0, worn: -Infinity, tainted: -Infinity, now: 0, save: null }); return r; };
// The damage-taken multiple of the Headdress on `e` now (1 when none): the passive, and Tainted Ground's on top. The passive
// reads the Headdress worn at this moment (2026-12-02: only while it is worn; never the mark's linger after it is taken off).
export const asceticTakenScale = (e, now) => { const r = e && FOE.get(e); if (!r) return 1; const b = r.worn > now ? asceticBonus(r.save?.equipment?.primary) : 0; return (1 + b) * (r.tainted > now ? 1 + ASCETIC.ground.taken : 1); };
export const asceticTakenBonus = (e, now) => asceticTakenScale(e, now) - 1;
// The multiple a foe's own blows deal now: less while it stood in Tainted Ground at the last frame (its mark outlasts that frame).
export const asceticDealtScale = (e) => { const r = e && FOE.get(e); return r && r.tainted > r.now ? 1 - ASCETIC.ground.foeCut : 1; };
export const taintedNow = (e, now) => { const r = e && FOE.get(e); return !!r && r.tainted > now; };
// The armour bonus of standing in the ground (game.ts armorGlyphBonus), or null.
const BUFF = new WeakMap();
export const asceticBuff = (save) => (save && typeof save === "object" ? BUFF.get(save) || null : null);

// ---------------------------------------------------------------- the runtime (game.ascetic)
const freshFlash = () => ({ life: 0, max: 1, x: 0, y: 0, r: 0, seq: 0 });
export function createAsceticState(where = "") {
  return { where, gauge: 0, rate: 0, rateW: 0, own: 0, calm: ASCETIC.gauge.calm, fighting: false, stamp: 1, map: null, waves: 0,
    zone: { on: false, where: "", x: 0, y: 0, left: 0, max: 0, snap: 0, eruptT: 0, seed: 0, n: 0 },
    wave: freshFlash(), eruptions: Array.from({ length: ASCETIC.pools.eruptions }, freshFlash) };
}
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
export const asceticState = (game) => (game.ascetic ||= createAsceticState(whereOf(game)));
export const asceticRate = (K) => (K && K.rateW > 1e-9 ? K.rate / K.rateW : 0);
export const asceticGauge = (game) => Math.max(0, Math.min(1, Number(game?.ascetic?.gauge) || 0));
export const groundLeft = (game) => (game?.ascetic?.zone?.on ? Math.max(0, game.ascetic.zone.left) : 0);
export const groundOn = (game) => !!game?.ascetic?.zone?.on;
export const eruptionsLive = (game) => { let n = 0; for (const f of game?.ascetic?.eruptions || []) if (f.life > 0) n++; return n; };

const foeOk = (game, e) => !!e && !e.dead && !e.untargetable && !e.hidden && !e.friendly && Number(e.hp) > 0 && (typeof game.miteFoeOk !== "function" || game.miteFoeOk(e));
const bodyPad = (e) => Math.max(0, Math.max(.28, Number(e?.bodyRadius) || .38) - .38);
const cx = (e) => e.x + .5, cy = (e) => e.y + .45;
const blocked = (game, x, y) => { const M = game.map, w = M?.width || 32, t = M?.tiles?.[Math.floor(y + .6) * w + Math.floor(x + .5)]; return !t || t.blocked === true; };
const inGround = (Z, e) => Math.hypot(cx(e) - Z.x, cy(e) - Z.y) <= ASCETIC.ground.radius + bodyPad(e);
function endGround(game, K) { K.zone.on = false; K.zone.left = 0; K.gauge = 0; BUFF.delete(game.save); for (const e of game.enemies || []) { const r = e && FOE.get(e); if (r) r.tainted = -Infinity; } }
function flash(list, x, y, r, life, seq) { let f = list[0]; for (const q of list) if (q.life < f.life) f = q; f.x = x; f.y = y; f.r = r; f.life = life; f.max = life; f.seq = seq; }
// The Headdress's own blow (the Wave, an eruption): game.asceticBlast (a plain magic blow). Its damage never feeds the gauge.
function blast(game, K, e, amount, now) { const a = typeof game.asceticBlast === "function" ? Number(game.asceticBlast(e, amount, now)) || 0 : 0; if (a > 0) K.own += a; return a; }

// The Wave: Attack with the gauge full (game.ts primaryAttack). True when it fires.
export function asceticWave(game, now) {
  const K = asceticState(game), p = game.player; if (!asceticWorn(game.save) || !p || !(p.hp > 0) || K.zone.on || K.gauge < 1) return false;
  const snap = asceticRate(K), x = p.x + .5, y = p.y + .45, R = ASCETIC.wave.radius; let n = 0;
  for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(cx(e) - x, cy(e) - y) <= R + bodyPad(e)) n++;
  const per = waveShare(snap, n);
  if (n > 0 && per > 0) for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(cx(e) - x, cy(e) - y) <= R + bodyPad(e)) blast(game, K, e, per, now);
  const Z = K.zone; Z.on = true; Z.where = whereOf(game); Z.x = x; Z.y = y; Z.left = Z.max = ASCETIC.ground.secs * relicStatusDuration(game.save); Z.snap = snap; Z.eruptT = 0; Z.seed = ++K.waves; Z.n = 0; // the Garb's stretch, once, as it is laid
  K.gauge = 0; flash([K.wave], x, y, R, ASCETIC.wave.life, K.waves);
  return true;
}

// Every frame (game.ts update). `dt` s; `now` the game clock (ms).
export function tickAscetic(game, dt, now) {
  const worn = asceticWorn(game.save); let K = game.ascetic; if (!K && !worn) return;
  K = asceticState(game); const t = num(dt, 0, .25), G = ASCETIC.gauge, Gr = ASCETIC.ground, A = ASCETIC.awakened, Z = K.zone, p = game.player;
  K.wave.life = Math.max(0, K.wave.life - t); for (const f of K.eruptions) if (f.life > 0) f.life = Math.max(0, f.life - t);
  if (K.map !== game.map) { K.map = game.map; K.stamp = (K.stamp + 1) % 1e9; }
  const where = whereOf(game); K.where = where;
  if (Z.on && (!worn || Z.where !== where || !p || !(p.hp > 0))) endGround(game, K); // taken off, another area, or fallen: the ground ends
  if (!worn) { K.own = 0; return; }
  // the fight: a foe near with aggro after `calm` s with none starts the gauge at `start`
  let fighting = false;
  if (p) for (const e of game.enemies || []) if (e && !e.dead && e.aggro && !e.friendly && Number(e.hp) > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= G.reach) { fighting = true; break; }
  if (fighting) { if (!K.fighting && K.calm >= G.calm && !Z.on) K.gauge = Math.max(K.gauge, G.start); K.calm = 0; } else K.calm = Math.min(G.calm * 2, K.calm + t);
  K.fighting = fighting;
  // every foe: the health it lost (the rate), the passive's mark, and in the ground its mark, slow and (awakened) pull
  const st = K.stamp, until = now + Gr.linger * 1000, awake = !!game.save.equipment.primary?.awakened; let lost = 0;
  for (const e of game.enemies || []) {
    if (!e || typeof e !== "object") continue; const r = rec(e), hp = Math.max(0, Number(e.hp) || 0), seen = r.stamp === st;
    if (seen) { const d = r.hp - hp; if (d > 0) lost += d; }
    r.worn = until; r.now = now; r.save = game.save;
    if (Z.on && !e.dead && hp > 0 && inGround(Z, e)) {
      r.tainted = until;
      if (seen && t > 0) { const dx = e.x - r.x, dy = e.y - r.y, m = Math.hypot(dx, dy); // the slow: this frame's step cut (a teleport is never touched)
        if (m > 1e-6 && m <= Gr.maxStep) { const nx = r.x + dx * (1 - Gr.slow), ny = r.y + dy * (1 - Gr.slow); if (!blocked(game, nx, ny)) { e.x = nx; e.y = ny; } } }
      if (awake && t > 0 && !(typeof game.asceticAnchored === "function" && game.asceticAnchored(e))) { // the pull toward the centre
        const dx = Z.x - cx(e), dy = Z.y - cy(e), d = Math.hypot(dx, dy);
        if (d > A.rest) { const m = Math.min(d - A.rest, A.pull * t); if (typeof game.moveGrounded === "function") game.moveGrounded(e, dx / d * m, dy / d * m); } }
    } else if (r.tainted > now && !(Z.on && inGround(Z, e))) r.tainted = -Infinity; // stepped out: the mark goes with it
    r.hp = Math.max(0, Number(e.hp) || 0); r.x = e.x; r.y = e.y; r.stamp = st;
  }
  lost = Math.max(0, lost - K.own); K.own = 0;
  // the rate: a bias-corrected average over `window` s, kept while a fight is under way (or damage is dealt)
  if (t > 0 && (fighting || lost > 0)) { K.rate += (lost - K.rate * t) / G.window; K.rateW += (t - K.rateW * t) / G.window; }
  if (!Z.on) K.gauge = Math.min(1, K.gauge + gaugeGain(lost, t, asceticRate(K), gaugeFillSeconds(typeof game.asceticEchoes === "function" ? game.asceticEchoes() : 0)));
  if (!Z.on) { BUFF.delete(game.save); return; }
  // Tainted Ground under way
  Z.left -= t;
  const pin = p && p.hp > 0 && Math.hypot(p.x + .5 - Z.x, p.y + .45 - Z.y) <= Gr.radius;
  if (pin) { BUFF.set(game.save, GROUND_BUFF); const max = Number(game.save.maxHp) || 60; p.hp = Math.min(max, p.hp + max * Gr.heal * t); } else BUFF.delete(game.save);
  if (awake && (Z.eruptT += t) >= A.every) { Z.eruptT -= A.every; erupt(game, K, now); if (Z.eruptT >= A.every) Z.eruptT = 0; }
  if (Z.left <= 0) endGround(game, K);
}
// An eruption at a random foe inside (deterministic: the ground's seed and count), shared among the foes within `radius` of it.
function erupt(game, K, now) {
  const Z = K.zone, A = ASCETIC.awakened; let inside = 0;
  for (const e of game.enemies || []) if (foeOk(game, e) && inGround(Z, e)) inside++;
  const k = hashSeed(`ascetic-eruption:${Z.seed}:${Z.n++}`) % Math.max(1, inside); if (!inside) return 0;
  let c = null, i = 0; for (const e of game.enemies || []) if (foeOk(game, e) && inGround(Z, e) && i++ === k) { c = e; break; }
  if (!c) return 0; const x = cx(c), y = cy(c); let n = 0;
  for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(cx(e) - x, cy(e) - y) <= A.radius + bodyPad(e)) n++;
  const per = eruptionShare(Z.snap, n) * relicStatusDamage(game.save); let dealt = 0; // the Timemaster's Garb: a ground field's damage over time
  if (per > 0) for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(cx(e) - x, cy(e) - y) <= A.radius + bodyPad(e)) dealt += blast(game, K, e, per, now);
  flash(K.eruptions, x, y, A.radius, A.life, Z.n);
  return dealt;
}
// A death, or a new journey state: the ground ends, the flashes go; the gauge and the rate are kept unless `all`.
export function clearAscetic(game, all = false) {
  const K = game?.ascetic; if (!K) return;
  if (K.zone.on) endGround(game, K); K.wave.life = 0; for (const f of K.eruptions) f.life = 0;
  if (all) { K.gauge = 0; K.rate = 0; K.rateW = 0; K.calm = ASCETIC.gauge.calm; K.fighting = false; }
}

// ---------------------------------------------------------------- exact resume (playerRuntime.ascetic)
export function savedAscetic(game) {
  const K = game?.ascetic; if (!K) return null; const Z = K.zone;
  if (!(K.gauge > 0) && !(K.rateW > 0) && !Z.on) return null;
  return { v: 1, gauge: K.gauge, rate: K.rate, rateW: K.rateW, calm: K.calm, fighting: K.fighting === true, waves: K.waves,
    zone: Z.on ? { where: Z.where, x: Z.x, y: Z.y, left: Z.left, max: Z.max, snap: Z.snap, eruptT: Z.eruptT, seed: Z.seed, n: Z.n } : null };
}
export function restoreAscetic(game, r) {
  const K = asceticState(game); clearAscetic(game, true); K.where = whereOf(game);
  if (!r || typeof r !== "object" || r.v !== 1) return K;
  const G = ASCETIC.gauge; K.gauge = num(r.gauge, 0, 1); K.rate = num(r.rate, 0, 1e15); K.rateW = num(r.rateW, 0, 1); K.calm = num(r.calm, 0, G.calm * 2, G.calm); K.fighting = r.fighting === true; K.waves = Math.max(0, Math.floor(num(r.waves, 0, 1e9)));
  const z = r.zone; if (z && typeof z === "object" && z.where === K.where && num(z.left, 0, ASCETIC.ground.secs) > 0 && Number.isFinite(Number(z.x)) && Number.isFinite(Number(z.y))) {
    const Z = K.zone; Z.on = true; Z.where = z.where; Z.x = Number(z.x); Z.y = Number(z.y); Z.left = num(z.left, 0, ASCETIC.ground.secs * RELIC_STATUS_STRETCH_MAX); Z.max = Math.max(Z.left, num(z.max, ASCETIC.ground.secs, ASCETIC.ground.secs * RELIC_STATUS_STRETCH_MAX)); Z.snap = num(z.snap, 0, 1e15); Z.eruptT = num(z.eruptT, 0, ASCETIC.awakened.every); Z.seed = Math.max(0, Math.floor(num(z.seed, 0, 1e9))); Z.n = Math.max(0, Math.floor(num(z.n, 0, 1e9))); K.gauge = 0;
  }
  return K;
}
// The HUD's Attack button: the gauge as a cooldown that runs down as it fills, and its label.
export function asceticReadiness(game) {
  const K = game?.ascetic, Z = K?.zone, g = asceticGauge(game);
  if (Z?.on) return { remaining: Math.max(0, Z.left), duration: Z.max || ASCETIC.ground.secs, label: `GROUND ${Math.ceil(Math.max(0, Z.left))}s`, available: false };
  return { remaining: g >= 1 ? 0 : 1 - g, duration: 1, label: g >= 1 ? "WAVE" : `${Math.floor(g * 100)}%`, available: g >= 1 };
}

// ---------------------------------------------------------------- drawing (both views)
// The look (Tim, 2026-11-30: crimson and gold, visceral, crisp, never garish): the shapes and timings live here as data.
// `ground`: the pool's ragged edge (`edge` points, `noise` of its radius), how it grows in behind the Wave (`grow` s) and drains
// away (`drain` s), its heartbeat (`beat` s: a double pulse), its veins and motes; `gauge`: the ring of `segments` beads at her
// feet; `wave`: the gather (`gather` of its life), the burst's ease and droplets; `eruption`: the swelling, the thrust and the
// sinking of its spikes, and its spray. Reduced motion and safe mode hold every pulse, turn and mote still; the low quality tier
// drops the motes, droplets and dashes.
export const ASCETIC_LOOK = Object.freeze({
  ground: Object.freeze({ edge: 56, waves: Object.freeze([[3, 1, .035], [5, 2.3, .025], [9, .7, .014], [14, 4.1, .008]]), // the edge: sums of slow sine ripples [count, phase, share], organic, never a cog
    drain: .9, beat: 1.15, motes: 10, studs: 12, sq: 1, alpha: Object.freeze({ deep: .3, crimson: .15, heart: .14, fringe: .38 }) }),
  gauge: Object.freeze({ segments: 12, radius: .58, gap: .09, sqStd: .5, lift: .37 }),
  wave: Object.freeze({ gather: .14, burst: .55, drops: 18, streaks: 16, life: .9 }),
  eruption: Object.freeze({ swell: .2, thrust: .12, sink: .55, spikes: 7, drops: 9, life: .62 }),
});
const PT = { x: 0, y: 0 };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (v) => 1 - (1 - clamp01(v)) ** 3;
const easeBack = (v) => { const x = clamp01(v), c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const smooth = (a, b, v) => { const x = clamp01((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const beatAt = (t, still) => { if (still) return .5; const B = ASCETIC_LOOK.ground.beat, u = ((t % B) + B) % B; const g = (v) => Math.exp(-v * v); return g((u - .05) / .06) + .55 * g((u - .27) / .07); }; // lub-dub
// The ground's veins: fixed branching polylines in ground radii (u, v pairs) from the centre out to the rim.
const VEINS = [[0, 0, .22, .1, .46, .04, .7, .18, .93, .12], [0, 0, -.14, .26, -.3, .52, -.24, .78, -.32, .94], [0, 0, -.28, -.12, -.55, -.08, -.78, -.26, -.95, -.2], [0, 0, .1, -.3, .24, -.55, .18, -.8, .3, -.92],
  [.46, .04, .55, -.22, .72, -.4, .8, -.55], [-.3, .52, -.55, .48, -.72, .6], [-.55, -.08, -.6, -.38, -.7, -.6], [.7, .18, .62, .44, .66, .7]];
const quiet = (game) => !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
const lowTier = (game) => game.presentation?.effectiveQuality === "low";
// The pool's ragged edge as a path (radius R px, squash sq), its noise turning slowly.
function poolPath(ctx, x, y, R, sq, t, still, k = 1) {
  const G = ASCETIC_LOOK.ground, n = G.edge; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; let e = 0; for (const [c, ph, w] of G.waves) e += w * Math.sin(c * a + ph + (still ? 0 : t * .35 * (c % 3 + 1)));
    const r = R * (1 + e * k); i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * sq) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * sq); }
  ctx.closePath();
}
// How far the ground has spread `age` s after the Wave: it follows the Wave's own ring out (the same ease), never ahead of it.
export const groundSpread = (age) => { const W = ASCETIC_LOOK.wave, k = Math.max(0, age) / ASCETIC.wave.life; return .12 + .88 * easeOut((k - W.gather) / W.burst); };
function diamond(ctx, x, y, r, sq) { ctx.moveTo(x, y - r * sq * 1.4); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * sq * 1.4); ctx.lineTo(x - r, y); ctx.closePath(); }
// Tainted Ground (Standard View lays it under the actors: renderer.ts; Close View on its floor) and the gauge at her feet.
export function drawAsceticGround(ctx, game, toScreen, s, t, floor = null) {
  const K = game?.ascetic, p = game?.player, worn = asceticWorn(game?.save); if (!K && !worn) return;
  const L = ASCETIC.look, V = ASCETIC_LOOK, still = quiet(game), low = lowTier(game);
  ctx.save(); try {
    if (K?.zone.on) {
      const Z = K.zone, G = V.ground, sq = G.sq; PT.x = Z.x; PT.y = Z.y; const [x, y] = toScreen(PT), age = (Z.max || ASCETIC.ground.secs) - Z.left;
      const grow = still ? 1 : groundSpread(age), drain = clamp01(Z.left / G.drain), R = ASCETIC.ground.radius * s * grow * (.9 + .1 * drain), beat = beatAt(t, still), rot = still ? 0 : t * .05, Al = G.alpha;
      ctx.globalAlpha = Al.deep * drain; ctx.fillStyle = L.deep; poolPath(ctx, x, y, R * 1.02, sq, t, still); ctx.fill(); // the dark pool: the floor still shows through
      ctx.globalAlpha = (Al.crimson + .05 * beat) * drain; ctx.fillStyle = L.crimson; poolPath(ctx, x, y, R * .8, sq, t + 2, still, 1.5); ctx.fill();
      ctx.globalAlpha = (Al.heart + .12 * beat) * drain; ctx.fillStyle = L.blood; poolPath(ctx, x, y, R * (.38 + .04 * beat), sq, t + 4, still, 2.2); ctx.fill(); // the heart of it, beating
      ctx.globalAlpha = Al.fringe * drain; ctx.strokeStyle = L.crimson; ctx.lineWidth = Math.max(2, s * .2); poolPath(ctx, x, y, R * .95, sq, t, still); ctx.stroke(); // the wet fringe inside the rim
      const c = Math.cos(rot), sn = Math.sin(rot); ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (let pass = 0; pass < 2; pass++) { // the veins: a dark bed, then the lit vessel, a pulse running out along it on each beat
        ctx.globalAlpha = (pass ? .38 + .38 * beat : .42) * drain; ctx.strokeStyle = pass ? L.vein : L.deep; ctx.lineWidth = Math.max(1, s * (pass ? .022 : .07));
        if (pass && !low && !still) { ctx.setLineDash([s * .35, s * .5]); ctx.lineDashOffset = -((t % G.beat) / G.beat) * s * .85; }
        ctx.beginPath(); for (const v of VEINS) { let qx = 0, qy = 0; for (let i = 0; i < v.length; i += 2) { const u = v[i] * c - v[i + 1] * sn, w = v[i] * sn + v[i + 1] * c, px = x + u * R * .97, py = y + w * R * .97 * sq; // curved through the midpoints: vessels, not wires
          if (!i) ctx.moveTo(px, py); else if (i + 2 >= v.length) ctx.quadraticCurveTo(qx, qy, px, py); else ctx.quadraticCurveTo(qx, qy, (qx + px) / 2, (qy + py) / 2); qx = px; qy = py; } }
        ctx.stroke(); ctx.setLineDash([]); }
      ctx.globalAlpha = .5 * drain; ctx.strokeStyle = L.goldDark; ctx.lineWidth = Math.max(1.5, s * .07); poolPath(ctx, x, y, R * 1.02, sq, t, still); ctx.stroke(); // the rim: an old-gold bed
      ctx.globalAlpha = .9 * drain; ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1, s * .028); poolPath(ctx, x, y, R * 1.02, sq, t, still); ctx.stroke(); // and its bright line
      ctx.fillStyle = L.goldCore; ctx.beginPath(); for (let i = 0; i < G.studs; i++) { const a = i / G.studs * Math.PI * 2 + rot * 3; diamond(ctx, x + Math.cos(a) * R * 1.02, y + Math.sin(a) * R * 1.02 * sq, Math.max(1.5, s * .055), .8); } ctx.globalAlpha = .9 * drain; ctx.fill(); // gold studs, turning
      if (!low && !still) for (let i = 0; i < G.motes; i++) { const ph = (t * .32 + i * .137) % 1, a = i * 2.39996, rr = R * (.15 + .75 * ((i * .618) % 1)), lift = floor ? 0 : ph * s * 1.1;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * .8 * drain * grow; ctx.fillStyle = i % 3 ? L.vein : L.goldCore; ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr * sq - lift, Math.max(1, s * (i % 3 ? .035 : .045) * (1 - .5 * ph)), 0, 7); ctx.fill(); } // motes rising off it
    }
    if (worn && p && p.hp > 0) { // the gauge: a ring of beads at her feet that fill crimson, then all turn gold and beat; the ground's time while it is down
      const Gg = V.gauge, sq = floor ? 1 : Gg.sqStd; PT.x = p.x + .5; PT.y = p.y + .45 + (floor ? 0 : Gg.lift); const [x, y] = toScreen(PT), R = s * Gg.radius, n = Gg.segments, g = K ? asceticGauge(game) : 0, Z = K?.zone, full = !Z?.on && g >= 1, beat = beatAt(t * 1.4, still), span = Math.PI * 2 / n;
      const frac = Z?.on ? Math.max(0, Z.left) / (Z.max || ASCETIC.ground.secs) : g;
      ctx.lineCap = "butt"; ctx.lineWidth = Math.max(2, s * .085);
      for (let i = 0; i < n; i++) { const a0 = -Math.PI / 2 + i * span + Gg.gap / 2, a1 = a0 + span - Gg.gap, fill = clamp01(frac * n - i);
        ctx.globalAlpha = .38; ctx.strokeStyle = L.gaugeOff; ctx.beginPath(); ctx.ellipse(x, y, R, R * sq, 0, a0, a1); ctx.stroke();
        if (fill > 0) { ctx.globalAlpha = full ? .7 + .3 * beat : Z?.on ? .75 : .95; ctx.strokeStyle = full ? L.gold : Z?.on ? L.goldDark : L.blood; ctx.beginPath(); ctx.ellipse(x, y, R, R * sq, 0, a0, a0 + (a1 - a0) * fill); ctx.stroke(); } }
      if (!full && !Z?.on && g > 0) { const a = -Math.PI / 2 + g * Math.PI * 2; ctx.globalAlpha = .9; ctx.fillStyle = L.goldCore; ctx.beginPath(); ctx.arc(x + Math.cos(a) * R, y + Math.sin(a) * R * sq, Math.max(1.5, s * .05), 0, 7); ctx.fill(); } // the filling edge: a bright bead
      if (full) { ctx.globalAlpha = .25 + .35 * beat; ctx.strokeStyle = L.goldCore; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.ellipse(x, y, R * (1.16 + .06 * beat), R * (1.16 + .06 * beat) * sq, 0, 0, 7); ctx.stroke();
        if (!still && !low) { ctx.fillStyle = L.gold; for (let i = 0; i < 4; i++) { const ph = (t * .8 + i * .25) % 1, a = i * 1.7 + 1; ctx.globalAlpha = Math.sin(ph * Math.PI) * .9; ctx.beginPath(); ctx.arc(x + Math.cos(a) * R * .9, y + Math.sin(a) * R * .9 * sq - (floor ? 0 : ph * s * .9), Math.max(1, s * .04), 0, 7); ctx.fill(); } } } // gold sparks rising: ready
    }
  } finally { ctx.restore(); }
}
// The Wave and the eruptions (Standard View over the actors, combat-visuals.ts drawRangedEffects; Close View on its floor, after
// the ground: `floor` set, nothing lifted). One pass over the fixed records; no allocation (no gradients).
export function drawAsceticEffects(ctx, game, toScreen, s, t, floor = null) {
  if (floor) drawAsceticGround(ctx, game, toScreen, s, t, floor);
  const K = game?.ascetic; if (!K) return;
  const L = ASCETIC.look, V = ASCETIC_LOOK, still = quiet(game), low = lowTier(game), up = floor ? 0 : 1, sq = V.ground.sq;
  ctx.save(); try {
    if (K.wave.life > 0) { // the Wave: viscera drawn in to her, then a burst ring to its reach, droplets flung out and falling
      const W = K.wave, Wv = V.wave; PT.x = W.x; PT.y = W.y; const [x, y] = toScreen(PT), k = still ? .5 : 1 - W.life / W.max, R = W.r * s;
      if (k < Wv.gather + .06) { const u = clamp01(k / Wv.gather), rr = R * .35 * (1 - easeOut(u)) + s * .25; ctx.globalAlpha = .8 * (1 - smooth(Wv.gather, Wv.gather + .06, k)); ctx.strokeStyle = L.blood; ctx.lineWidth = Math.max(2, s * .12 * u); ctx.beginPath(); ctx.ellipse(x, y, rr, rr * sq, 0, 0, 7); ctx.stroke();
        ctx.globalAlpha = .5 * u; ctx.fillStyle = L.goldCore; ctx.beginPath(); ctx.arc(x, y - s * .45 * up, s * (.12 + .2 * u), 0, 7); ctx.fill(); } // the gather: a ring drawn in, a light at her heart
      const b = clamp01((k - Wv.gather) / Wv.burst), e = easeOut(b), fade = 1 - smooth(.5, .85, k);
      if (k >= Wv.gather) {
        const r = R * (.12 + .9 * e);
        ctx.globalAlpha = .18 * (1 - e) * fade; ctx.fillStyle = L.blood; ctx.beginPath(); ctx.ellipse(x, y, r, r * sq, 0, 0, 7); ctx.fill(); // the flash it leaves
        ctx.globalAlpha = .95 * fade; ctx.strokeStyle = L.crimson; ctx.lineWidth = Math.max(2, s * (.38 * (1 - e) + .07)); ctx.beginPath(); ctx.ellipse(x, y, r, r * sq, 0, 0, 7); ctx.stroke(); // the leading edge
        ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1, s * (.07 * (1 - e) + .025)); ctx.beginPath(); ctx.ellipse(x, y, r * 1.04 + s * .05, (r * 1.04 + s * .05) * sq, 0, 0, 7); ctx.stroke(); // its gold rim
        if (!low) { ctx.globalAlpha = .7 * fade * (1 - e); ctx.strokeStyle = L.deep; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); for (let i = 0; i < Wv.streaks; i++) { const a = i / Wv.streaks * Math.PI * 2 + W.seq * .3, r0 = r * .78, r1 = r * .98; ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * sq); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * sq); } ctx.stroke(); } // speed streaks inside the ring
        if (!low && !still) for (let i = 0; i < Wv.drops; i++) { const a = i / Wv.drops * Math.PI * 2 + W.seq * 1.7 + (i % 3) * .07, sp = .55 + .45 * ((i * 7 + W.seq) % 5) / 5, q = clamp01(b * 1.25 * sp), d = R * (.15 + .85 * easeOut(q)) * (.7 + .3 * sp), h = up * s * 1.1 * sp * 4 * q * (1 - q);
          ctx.globalAlpha = (q < 1 ? .95 : .6) * fade; ctx.fillStyle = i % 3 ? L.blood : L.gold; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * sq - h, Math.max(1.5, s * .07 * (1 - .3 * q)), Math.max(1.5, s * (q < 1 ? .09 : .04)), 0, 0, 7); ctx.fill(); } // droplets flung out in arcs, splatting where they land
      }
    }
    for (const f of K.eruptions) { if (!(f.life > 0)) continue; // an eruption: the ground swells and cracks, spikes of viscera thrust up tipped with gold, then sink
      const E = V.eruption; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = still ? .35 : 1 - f.life / f.max, R = f.r * s;
      const swell = smooth(0, E.swell, k), thrust = easeBack((k - E.swell) / E.thrust) * (1 - smooth(E.sink, 1, k)), fade = 1 - smooth(.75, 1, k);
      ctx.globalAlpha = .55 * fade; ctx.fillStyle = L.deep; ctx.beginPath(); ctx.ellipse(x, y, R * (.4 + .6 * swell), R * (.4 + .6 * swell) * sq, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = .55 * swell * fade; ctx.fillStyle = L.vein; ctx.beginPath(); ctx.ellipse(x, y, R * .55 * swell, R * .55 * swell * sq, 0, 0, 7); ctx.fill(); // the swelling, lit from within
      ctx.globalAlpha = .7 * fade; ctx.fillStyle = L.deep; ctx.beginPath(); ctx.ellipse(x, y, R * .28 * swell, R * .28 * swell * sq, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = (.5 + .5 * swell) * fade; ctx.strokeStyle = L.goldCore; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.047 + f.seq; ctx.moveTo(x + Math.cos(a) * R * .15, y + Math.sin(a) * R * .15 * sq); ctx.lineTo(x + Math.cos(a + .2) * R * .55 * swell, y + Math.sin(a + .2) * R * .55 * swell * sq); ctx.lineTo(x + Math.cos(a - .1) * R * .95 * swell, y + Math.sin(a - .1) * R * .95 * swell * sq); } ctx.stroke(); // cracks spreading
      if (k > E.swell) { const ring = easeOut((k - E.swell) / .35); ctx.globalAlpha = .8 * (1 - ring) * fade; ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1, s * .05 * (1 - ring) + 1); ctx.beginPath(); ctx.ellipse(x, y, R * (.5 + .7 * ring), R * (.5 + .7 * ring) * sq, 0, 0, 7); ctx.stroke(); } // the burst's gold ring
      if (thrust > 0) for (let i = 0; i < E.spikes; i++) { // the spikes: curved tapering blades, a lit side and a dark side, a gold bead at the tip
        const a = i / E.spikes * Math.PI * 2 + f.seq * .9, rr = R * (.12 + .4 * (((i * 37 + f.seq * 11) % 7) / 7)), bx = x + Math.cos(a) * rr, by = y + Math.sin(a) * rr * sq, H = s * (.6 + .6 * (((i * 13 + f.seq) % 5) / 5)) * thrust, w = s * .11;
        const tx = up ? bx + Math.cos(a) * H * .25 : bx + Math.cos(a) * H * .7, ty = up ? by - H : by + Math.sin(a) * H * .7 * sq, mx = (bx + tx) / 2 + (up ? Math.cos(a) * H * .18 : -Math.sin(a) * H * .12), my = (by + ty) / 2;
        ctx.globalAlpha = fade; ctx.fillStyle = L.crimson; ctx.beginPath(); ctx.moveTo(bx - w, by); ctx.quadraticCurveTo(mx - w * .4, my, tx, ty); ctx.quadraticCurveTo(mx + w * .5, my, bx + w, by); ctx.closePath(); ctx.fill();
        ctx.fillStyle = L.blood; ctx.beginPath(); ctx.moveTo(bx - w * .2, by); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.quadraticCurveTo(mx + w * .5, my, bx + w, by); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1, s * .022); ctx.beginPath(); ctx.moveTo(bx + w * .6, by); ctx.quadraticCurveTo(mx + w * .5, my, tx, ty); ctx.stroke(); // a gold-lit edge
        ctx.fillStyle = L.goldCore; ctx.beginPath(); ctx.arc(tx, ty, Math.max(1.2, s * .04), 0, 7); ctx.fill(); }
      if (!low && !still && k > E.swell) for (let i = 0; i < E.drops; i++) { const q = clamp01((k - E.swell) / .55), a = i * 2.4 + f.seq, d = R * (.2 + .8 * easeOut(q)) * (.6 + .4 * ((i * 3) % 5) / 5), h = up * s * (1.2 + .4 * (i % 3)) * 4 * q * (1 - q);
        ctx.globalAlpha = .9 * fade; ctx.fillStyle = i % 3 ? L.blood : L.gold; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * sq - h, Math.max(1, s * .04), 0, 7); ctx.fill(); } // spray
    }
  } finally { ctx.restore(); }
}
// The find in the world: a little stone shrine with the gold mask on its ledge, incense smoke; opened, the bare stone.
export function drawHermitShrine(ctx, o, s, now = 0) {
  const L = ASCETIC.look, x = (o.x + .5) * s, y = (o.y + .7) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 600 + o.x);
  ctx.save(); ctx.translate(x, y); ctx.scale(ASCETIC_FIND.drawn, ASCETIC_FIND.drawn); ctx.translate(-x, -y);
  ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(x, y, s * .42, s * .14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#6b6258"; ctx.fillRect(x - s * .34, y - s * .14, s * .68, s * .14); // the plinth
  ctx.fillStyle = "#857a6d"; ctx.beginPath(); ctx.moveTo(x - s * .28, y - s * .14); ctx.lineTo(x - s * .28, y - s * .62); ctx.quadraticCurveTo(x, y - s * .86, x + s * .28, y - s * .62); ctx.lineTo(x + s * .28, y - s * .14); ctx.closePath(); ctx.fill(); // the niche's stone
  ctx.fillStyle = "#2b2622"; ctx.beginPath(); ctx.moveTo(x - s * .18, y - s * .16); ctx.lineTo(x - s * .18, y - s * .55); ctx.quadraticCurveTo(x, y - s * .7, x + s * .18, y - s * .55); ctx.lineTo(x + s * .18, y - s * .16); ctx.closePath(); ctx.fill(); // its hollow
  if (!open) {
    ctx.globalAlpha = .18 + .15 * pulse; ctx.fillStyle = L.gold; ctx.beginPath(); ctx.arc(x, y - s * .36, s * .34, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    drawAsceticMask(ctx, x, y - s * .36, s * .15, 0, 1);
    ctx.globalAlpha = .35; ctx.strokeStyle = "#cfc6bb"; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.moveTo(x + s * .24, y - s * .2); ctx.quadraticCurveTo(x + s * .34, y - s * .5 - pulse * s * .05, x + s * .22, y - s * .8); ctx.stroke(); // a thread of incense
  }
  ctx.restore();
}
// The gold mask, face on, at (x, y) with half-height `r` (the find, the gear icon, Standard View): a serene oval face of our own
// design: a high smooth brow with a small lotus mark, closed crescent eyes, a long straight nose, a small calm mouth, framed by a
// crown of gold rays (the headdress). `turn` -1..1 shifts the features toward a profile; `face` 0 shows the back of the crown.
export function drawAsceticMask(ctx, x, y, r, turn = 0, face = 1) {
  const L = ASCETIC.look, w = r * .78, sh = turn * w * .35;
  ctx.save();
  ctx.fillStyle = L.goldDark; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .3; ctx.beginPath(); ctx.moveTo(x + Math.cos(a - .09) * r * .8, y - r * .2 + Math.sin(a - .09) * r * .8); ctx.lineTo(x + Math.cos(a) * r * (i % 2 ? 1.45 : 1.75), y - r * .2 + Math.sin(a) * r * (i % 2 ? 1.45 : 1.75)); ctx.lineTo(x + Math.cos(a + .09) * r * .8, y - r * .2 + Math.sin(a + .09) * r * .8); ctx.closePath(); ctx.fill(); } // the headdress's rays
  ctx.fillStyle = L.gold; for (let i = 0; i < 9; i += 2) { const a = -Math.PI / 2 + (i - 4) * .3; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 1.75, y - r * .2 + Math.sin(a) * r * 1.75, r * .1, 0, 7); ctx.fill(); }
  if (!face) { ctx.fillStyle = L.maskDark; ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, 7); ctx.fill(); ctx.restore(); return; }
  ctx.fillStyle = L.maskDark; ctx.beginPath(); ctx.ellipse(x, y + r * .04, w * 1.04, r * 1.04, 0, 0, 7); ctx.fill();
  ctx.fillStyle = L.mask; ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, 7); ctx.fill();
  ctx.fillStyle = L.maskHi; ctx.globalAlpha = .7; ctx.beginPath(); ctx.ellipse(x - w * .3 + sh * .5, y - r * .45, w * .32, r * .22, -.3, 0, 7); ctx.fill(); ctx.globalAlpha = 1; // the brow's shine
  ctx.strokeStyle = L.maskDark; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1, r * .08);
  ctx.beginPath(); ctx.arc(x - w * .38 + sh, y - r * .08, w * .2, .25, Math.PI - .25); ctx.moveTo(x + w * .38 + sh + w * .2 * Math.cos(.25), y - r * .08 + w * .2 * Math.sin(.25)); ctx.arc(x + w * .38 + sh, y - r * .08, w * .2, .25, Math.PI - .25); ctx.stroke(); // closed eyes
  ctx.beginPath(); ctx.moveTo(x + sh, y - r * .2); ctx.lineTo(x + sh * 1.2 + w * .05, y + r * .3); ctx.lineTo(x + sh - w * .08, y + r * .34); ctx.stroke(); // the nose
  ctx.beginPath(); ctx.moveTo(x + sh - w * .18, y + r * .56); ctx.quadraticCurveTo(x + sh, y + r * .64, x + sh + w * .18, y + r * .56); ctx.stroke(); // the calm mouth
  ctx.fillStyle = L.crimson; ctx.beginPath(); ctx.moveTo(x + sh, y - r * .62); ctx.lineTo(x + sh + w * .08, y - r * .5); ctx.lineTo(x + sh, y - r * .4); ctx.lineTo(x + sh - w * .08, y - r * .5); ctx.closePath(); ctx.fill(); // a small crimson mark on the brow
  ctx.restore();
}
registerTierFind("asceticHeaddress", ASCETIC_FIND); // (2026-12-21) a treasure annex may keep this tier's find (sky-hammer.ts registerTierFind)
