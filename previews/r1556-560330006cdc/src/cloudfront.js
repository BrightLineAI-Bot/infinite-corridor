// The Cloudfront (Tim, 2026-12-04): a magic tool. A small dark storm cloud follows the Wayfarer and stays above her; when a foe
// comes near it darts over, drops a lightning bolt that chains on, and drifts back. The tool button splits it. This module holds
// the numbers (CLOUDFRONT and its tables), the find (one at every Infinite tier, sky-hammer.js?v=r1556-560330006cdc's shared tiered-find helpers), the
// clouds' runtime (fixed pools), Shock and Soaked, the exact-resume record and the HUD label; cloudfront-view.ts draws it all.
// game.ts holds only thin hooks: fireSecondary -> cloudPress, update -> tickCloudfront, the blow (cloudBlow), the power
// (cloudPower), the save (savedCloudfront / restoreCloudfront) and the find's laying and opening.
//
// THE CLOUD (CLOUDFRONT.cloud): the original cloud hovers `lift` tiles over her, following her. Every `every` s at most it looks
// for a foe within `sense` tiles of her (the extras: `hunt`), one no other cloud is after if it can, darts to it at `dart` tiles
// a second (`maxDart` s at most), drops a bolt and lingers `linger` s over it, then drifts home at `back`. It does this on its own.
// A BOLT (CLOUDFRONT.bolt): `share` of the tool's power on its foe, then it chains on to up to `chains` more foes, each the
// nearest not yet struck within `chainRange` of the last, for `chainShare`. Every foe it strikes is Shocked (CLOUDFRONT.shock):
// a micro-stagger (`stun`) and `bonus` more damage from the next hit it takes from anything but the clouds (hit-cast-passives.ts
// passiveHit takes it; it fades after `life` s untaken). Magic damage, the tool's stat (items.ts TOOL_SCALING: Focus), as every
// magic tool (game.ts cloudPower: spellPower of `damage`, the tool glyphs' damage, Spell Damage).
// THE PULSE GATE (CLOUDFRONT.pulse): every cloud blow (bolt, chain, puddle, pop, wave) takes the tool's glyphs as Echo strikes
// and the on-hit Echoes (a source that is not melee) only through sky-hammer.ts pulseGate, on the Cloudfront's own `icd` and
// budget; with Volatile in the tool a bolt's first strike throws one Volatile burst (`volatile`). A blow past the gate still lands.
//
// THE SPLIT (CLOUDFRONT.split; the tool button): a press with fewer than the most clouds splits them up to the next of `steps`
// (1 -> 3 -> 6); the extras each hunt on their own for `life` s, then pop. A press at the most pops every extra at once. Presses
// wait `cooldown` s (the tool's cooldown modifiers apply); a pop needs `popAfter` s since the last split. A POP (CLOUDFRONT.pop):
// a small thunderclap burst where the cloud was, `share` on every foe within `radius`. The ORIGINAL cloud never pops.
// ECHO BOLTS (CLOUDFRONT.echo; Tim, 2026-12-04, revised: replaces release 1152's split pulse): with Echo glyphs in the tool
// every bolt a cloud strikes is followed a moment later by an echo bolt from the same cloud on the same foe, as every tool's
// shot repeats (glyphs.ts echoPlan for the tool host: one Echo a copy at 60% after 150 ms, two a third at 25% after 300 ms;
// Afterimage full strength). An echo bolt is the bolt again at its share: it chains, Shocks and (Volatile) bursts as the bolt
// does, but conducts through no puddle. If its foe or its cloud is gone by then, it fizzles. Pops, puddles and waves never echo.
// Only an echo bolt (and its chain) is an Echo strike for the glyphs' resonances (Ember Choir, Requiem, Starfall: glyphs.ts
// ctx.echo); the bolt, its chain, puddles, pops and the wave are not (Tim, 2026-12-04, fixes). An echo bolt takes the Soaked
// damage bonus as the bolt does (`echo.soaked` true: Tim, 2026-12-08, Conductive; it was false from 2026-12-04) and chains
// Soaked's longer reach.
// THE STRIKE TEMPO (CLOUDFRONT.tempo; Tim, 2026-12-04, fixes): Swift in the tool makes the clouds strike more often: a cloud's
// whole strike cycle (the wait between its bolts `cloud.every`, its `linger` over the foe, and the times of its dart and its
// drift home) scales by the tool cooldown multiple of each glyph in `tempo.glyphs` (glyphs.ts GLYPHS.swift.mods.tool.cooldown,
// .75), as every other tool's shots come faster with it (game.ts cloudTempo, strikeTempo; read once per bolt, kept on the cloud).
// Only the tool button presses it: Attack never touches the Cloudfront, even with the tool as the active slot (Tim, 2026-12-04,
// revised: "it is a tool, not a weapon"; game.ts fireSecondary refuses Attack's press before cloudPress).
// THE DANCE (CLOUD_VIEW.dance; presentation only, never saved): each press that splits or pops strikes a pose, held and eased
// back: the first split both arms up to her upper left, the second to her upper right, the pop both straight up. A refused press
// strikes none; the wave alone strikes none. Close View (Tim, 2026-12-04): the hero is posed (close-view-hero.ts
// cloudDancePose) and holds a small black remote with four blue jewels in her right hand (close-view-sweep-gear.ts
// HERO_CLOUD_REMOTE). Standard View (the weight pass, 2026-12-11) draws her arms and the remote through the dance only
// (cloudfront-view.ts CLOUD_DANCE_STD); otherwise she holds nothing for it there and the cloud floats above.
//
// AWAKENED: the original cloud rains (CLOUDFRONT.rain); the extras never do. Foes under it (within `radius`) or standing in a
// puddle are Soaked (`soak` s). A bolt on a Soaked foe hits `soaked.damage` times harder and chains `soaked.range` times farther.
// CONDUCTIVE (Tim, 2026-12-08): that Soaked bonus is the Bender's Gourd's half of the pair (its vortex and Tide Crash pools Soak
// through soakFoe); a strike that takes it flashes on the foe (a "spark" burst). Every foe the lightning strikes is ELECTRIFIED
// for `electrified.life` s, which the gourd's Storm Hands reads (benders-gourd.ts GOURD_STORM).
// The rain leaves puddles (`every` s one, `life` s each, `radius`, a fixed pool of `pools.puddles`, the oldest replaced): a bolt
// striking a foe that stands in a puddle shocks every foe in that puddle (`conduct` of a bolt, Shocked), each puddle once a bolt.
// THE WAVE (CLOUDFRONT.wave; Tim, 2026-12-04, revised: the TOOL button, never Attack): awakened, a tool press also sends a wave
// of water from her toward her target (the lock, else the nearest foe within `seek`, else her aim), when its own `cooldown` is
// ready (on cooldown the press still splits or pops). It rushes `range` tiles at `speed`, `half` tiles either side of its line,
// striking each foe once (`share`), pushing it `knock` tiles on along its way (a foe that holds its ground is never moved) and
// Soaking it. Walls end it. Attack is never touched by the Cloudfront.
//
// FINDING IT (CLOUD_FIND): a rare world find, one at every Infinite tier the Wayfarer reaches (sky-hammer.ts tiered finds, its
// own key and ring), laid last of the tier finds on ground not yet explored; once one is taken it joins the drops (items.ts
// FOUND_LOOT). Never a milestone, never forged.
//
// Save: save.cloudfront (the finds; additive at schema 14, ensureCloudfront in types.ts freshSave and migrateSave) and
// playerRuntime.cloudfront (savedCloudfront / restoreCloudfront): the press and wave cooldowns, the pulse budget, every extra
// cloud's place and time left, the puddles, the waves in flight with their hit lists and the Soaked foes, in their area; the
// clouds re-form hovering (a dart under way starts again), bolts and bursts in the air and pending echo bolts are dropped (as
// every tool's pending Echo copies are: game.ts glyphTimers are never saved).
// Bounds: one runtime record per Game (game.cloudfront), fixed pools made once: `pools.clouds` clouds, `bolts`, `puddles`,
// `waves`, `bursts`, `echoes` (pending echo bolts), a `chains + 1` pick list. Nothing is allocated per frame; everything runs on the update's dt.
import { registerTierFind, ensureTierFinds, layTierFinds, tierFindScent, openTierFind, chooseTierFinds, liftedRecord, pulseGate, refillPulse, pulseVolatile } from "./sky-hammer.js?v=r1556-560330006cdc";
import { GLYPHS } from "./glyphs.js?v=r1556-560330006cdc";
import { relicStatusDuration, RELIC_STATUS_STRETCH_MAX } from "./relic-armor.js?v=r1556-560330006cdc"; // the Timemaster's Garb: Soaked, Shocked and Electrified run longer

// Balance (2026-12-04, against every tool at level 15, item power 17, its stat 10, 60 s): the shares below were cut to .4 of the
// first build's (bolt 1, chain .6, pop .9, conduct .55, wave .6), which kept up at six clouds dealt 2.4x the best tool on one foe;
// at .4 six clouds kept up sit just under the Storm Winder and the Aether Orrery (the cloud also strikes beside your weapon).
export const CLOUDFRONT = Object.freeze({
  name: "Cloudfront", key: "secondary-cloudfront", property: "tempest",
  text: "A small dark storm cloud that follows you and strikes nearby foes with chaining lightning on its own. Use the tool to split it into three, then six; at six, use it again to burst the extras in thunderclaps.",
  damage: 10, // items.ts RANGED_WEAPONS["secondary-cloudfront"].damage: the base of the tool's power (game.ts cloudPower: spellPower)
  // The cloud: `lift` tiles over her (the extras `extraLift`, on a ring `ring` tiles round her, turning `spin` rad a second); the
  // follow (`follow` tiles a second and `catchUp` more a tile of lag; past `snap` it is simply there); the hunt (`sense` tiles of
  // her for the original, `hunt` for the extras; `every` s between bolts, timed from the strike; `look` s between searches when
  // no foe is near); the dart (`dart` tiles a second, at most `maxDart` s, striking within `reach`), the `linger` over the foe,
  // the drift home (`back`), `born` s to grow in. `size` its drawn radius (tiles; the extras `extraSize`).
  cloud: Object.freeze({ lift: 1.75, extraLift: 1.45, ring: 1.6, spin: .35, follow: 4, catchUp: 6, snap: 8, sense: 5, hunt: 6, every: .75, look: .1, dart: 11, maxDart: 1.2, reach: .3, linger: .2, back: 8, born: .35, size: .55, extraSize: .42 }),
  bolt: Object.freeze({ share: .4, chains: 2, chainRange: 2.6, chainShare: .24, stun: .12 }),
  shock: Object.freeze({ life: 1.5, bonus: .1, stun: .1 }),
  split: Object.freeze({ steps: Object.freeze([3, 6]), cooldown: 3, popAfter: .6, life: 12 }),
  pop: Object.freeze({ radius: 1.3, share: .36, stun: .25 }),
  // ECHO BOLTS (Tim, 2026-12-04, revised): the delays and shares are the Echo glyph's own for the tool (glyphs.ts echoPlan, via
  // game.ts cloudEchoPlan); here only what the Cloudfront adds. `max` the copies a bolt takes at most (echoPlan gives one or
  // two); `chain` whether an echo bolt chains on as the bolt does (true: every tool's echo is the whole shot again at its share);
  // `conduct` whether it carries through puddles (false: puddle blows are never echoed). The pending echoes are a fixed pool
  // (`pools.echoes`, the soonest due replaced when full), dropped on save as every tool's pending Echo copies are.
  // `soaked` whether an echo bolt takes the Soaked damage multiple (true: Tim, 2026-12-08, Conductive covers the bolts, their
  // chains and their echo bolts; false from 2026-12-04 until then; Soaked's longer chain reach
  // still applies). Only echo bolts are Echo strikes for the glyphs (game.ts cloudBlow's `echo`).
  echo: Object.freeze({ max: 2, chain: true, conduct: false, soaked: true }),
  // THE STRIKE TEMPO (Tim, 2026-12-04, fixes): a cloud's strike cycle (`cloud.every`, `linger`, the dart's and drift's times) x
  // the tool cooldown multiple (glyphs.ts GLYPHS[id].mods.tool.cooldown) of each of `glyphs` in the tool (Swift: .75 each), never
  // below `min`. Heavy's slower cooldown is not among them: it slows only the presses, as before. (Scaling `every` alone left
  // Swift a net loss: the dart, linger and drift already took most of the .75 s.)
  tempo: Object.freeze({ glyphs: Object.freeze(["swift"]), min: .5 }),
  rain: Object.freeze({ radius: 1.35, tick: .2, soak: 2.5, every: .55, life: 4.5, puddle: .55, conduct: .22, scatter: .85 }),
  // CONDUCTIVE (Tim, 2026-12-08, the Bender's Gourd with the Cloudfront): Soaked already made a bolt (and its chain) hit harder;
  // `damage` was 1.35 before the gourd's synergy and is raised rather than stacked with a second rule. Soaked comes from the
  // awakened rain and wave, the gourd's vortex and its Tide Crash pools (benders-gourd.ts, through soakFoe). It covers the bolts,
  // their chains and their echo bolts (`echo.soaked`, Tim 2026-12-08); a puddle's conduction and a pop never take it. tests/gourd-cloudfront-balance.test.ts holds the pair in the top band.
  soaked: Object.freeze({ damage: 1.5, range: 1.6 }),
  // ELECTRIFIED (Tim, 2026-12-08): every foe a cloud's lightning strikes (a bolt, its chain, a puddle's conduction, a pop) is
  // electrified for `life` s. Unlike Shock it is not taken by the next hit: it is only read (the Bender's Gourd's Storm Hands,
  // benders-gourd.ts GOURD_STORM). Only lightning electrifies a foe: a cloud's, or Electroshock's discharge on a Soaked foe (shockFoe); never saved (as Shock).
  electrified: Object.freeze({ life: 1.5 }),
  wave: Object.freeze({ cooldown: 4, speed: 9, range: 6, half: .9, depth: .45, knock: 1.1, share: .24, stun: .25, seek: 7, step: .2, hits: 12, start: .5 }),
  pulse: Object.freeze({ icd: .3, perSecond: 6, burst: 8, volatile: Object.freeze({ radius: 1.1, share: .5 }) }),
  pools: Object.freeze({ clouds: 6, bolts: 24, puddles: 8, waves: 2, bursts: 12, echoes: 12 }),
  item: Object.freeze({ tier: "epic", above: 2 }),
  // A rolling dark cumulus (slate and storm-blue, a paler crown), lightning white-blue; the awakened rain cloud a deeper blue;
  // water and foam.
  look: Object.freeze({ dark: "#23272f", mid: "#353b46", crown: "#6b7687", rim: "#b4c0d0", belly: "#12151b", rainDark: "#263449", rainMid: "#3f5470", rainCrown: "#6e85a3",
    bolt: "#e9f6ff", boltGlow: "#7ec8ff", boltDeep: "#3d7dff", flash: "#cfe9ff", shock: "#bfe3ff", rainStreak: "rgba(170,200,235,", puddle: "#162a3e", puddleHi: "#8fc4ee", puddleRim: "#4c7ea8",
    water: "#3b86c4", waterDeep: "#1f5687", foam: "#eef8ff", soaked: "#6fb4ff",
    // an echo bolt (Tim, 2026-12-04, fixes: it should stand out from the bolts): a violet-white core and strands in the Echo
    // glyph's own violet (glyphs.ts GLYPHS.echo.color), a deeper violet sheath in Standard View
    echoCore: "#f6efff", echoGlow: "#c9a7ff", echoDeep: "#7a56d0" }),
});
// Presentation only (no rule reads it): the rolling puffs, the flash, the rain streaks, Close View's lift and light.
export const CLOUD_VIEW = Object.freeze({
  // A lightning strike on a Soaked foe (Conductive): a spark flash on it, `r` tiles, `life` s (a burst in the fixed pool).
  spark: Object.freeze({ r: .7, life: .32, rays: 7 }),
  roll: .9, flicker: .14, boltLife: .24, chainLife: .2, impact: .3, popLife: .45, waveFoam: 9, rainStreaks: 28, rainFall: 2.6,
  up: .8, // Standard View: screen px a tile of height (x s)
  light: Object.freeze({ peak: .55, still: .2, life: .22 }), // Close View: the torch reaches 1 + `peak` times as far as a bolt lands, fading over `life` s (reduced motion `still`)
  close: Object.freeze({ lift: 2, scale: .5, boltScale: 1, rainLift: 0, waveLift: 0 }), // `scale`: the clouds' size in Close View (a small cloud, never a wall)
  // THE DANCE (Tim, 2026-12-04): each press that splits or pops strikes a pose, held and eased back. `poses` by what the press
  // did: the first split (to steps[0]) both arms up-left (`nw`), the second (to steps[1]) up-right (`ne`), the pop straight up
  // (`up`). `rise` s in, `hold` s held, `fall` s back; reduced motion `still`: no ease, the hold alone (shorter). Close View only:
  // the hands, in arm reaches from each shoulder, are close-view-hero.ts CLOUD_DANCE_POSE.
  // The weight pass (Tim, 2026-12-11: "a triple-A pass like the Verge Cleaver's"): `rise` now opens with `beat.antic` s of
  // anticipation (the arms dip and wind the other way while the knees give: the `antic` share, the pose's weight still 0), then
  // snaps out past the pose (the `over` share, peaking as the rise ends) and settles onto it over `beat.settle` s; the hold
  // breathes (`breath`, -1..1 at `beat.breathHz`, eased in and out); the return lands with a small give of the knees over the
  // last `beat.land` of the fall (`land`). Standard View draws it too now (cloudfront-view.ts CLOUD_DANCE_STD): the arms and the
  // remote. Reduced motion (`still`): none of these, the pose held and released as before.
  dance: Object.freeze({ poses: Object.freeze(["nw", "ne"]), pop: "up", rise: .17, hold: .45, fall: .28, still: Object.freeze({ hold: .35 }),
    beat: Object.freeze({ antic: .07, settle: .14, breathHz: 1.5, land: .45 }) }),
  // An echo bolt (CLOUDFRONT.echo) is drawn as a bolt, thinner (`width` of a bolt's strokes) and fainter (`alpha`), with no fork,
  // a smaller impact (`impact` of a bolt's) and flash (`flash` s on the cloud, `light` of the torch's widening), in the Echo
  // violet (CLOUDFRONT.look echoCore / echoGlow / echoDeep); Close View its own slimmer violet-white models (cloudfront-view.ts
  // cloudfrontEchoBolt*, cloudfrontEchoArc) over a soft violet `glow` on the floor (that times the impact's flash).
  echo: Object.freeze({ width: .55, alpha: .75, impact: .7, flash: .18, light: .5, glow: 1.6 }),
});
export const CLOUD_FIND = Object.freeze({
  v: 1, key: "cloudfront-find:v1", kind: "stormBell", tiers: 40,
  ring: Object.freeze({ min: 4, max: 10, perTier: 1, perTier2: 2, cap: 61 }),
  tries: 48, scent: 1, away: 5, edge: 2,
  name: "A lightning-struck weathervane", opened: "A scorched, silent weathervane", action: "Call the cloud down from the vane", drawn: 1.2,
  scentText: (way) => `The air tastes of rain and a low growl of thunder rolls in from the ${way}, a section off, under a sky with no storm in it.`,
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const TAU = Math.PI * 2;
export const isCloudfront = (item) => !!item && (item.id === CLOUDFRONT.key || item.name === CLOUDFRONT.name || String(item.id || "").startsWith(`${CLOUDFRONT.key}-`));
export const cloudWorn = (save) => isCloudfront(save?.equipment?.secondary);
export const cloudAwake = (save) => cloudWorn(save) && !!save?.equipment?.secondary?.awakened;
// The next count a press splits to from `n` clouds, or 0 at the most (a press then pops the extras).
export function nextSplit(n) { for (const k of CLOUDFRONT.split.steps) if (k > n) return Math.min(k, CLOUDFRONT.pools.clouds); return 0; }

// ---------------------------------------------------------------- the save, the item and the finds
export const ensureCloudfront = (save) => ensureTierFinds(save, "cloudfront", CLOUD_FIND);
export function cloudItem(save, t = 0) {
  const T = CLOUDFRONT.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above;
  return { id: `${CLOUDFRONT.key}-t${Math.max(0, Math.floor(Number(t) || 0))}`, name: CLOUDFRONT.name, slot: "secondary", power, basePower: power, upgradeRank: 0, property: CLOUDFRONT.property, tier: T.tier, affixes: [] };
}
export const chooseCloudFinds = (save, tier) => chooseTierFinds(save, "cloudfront", CLOUD_FIND, tier);
export const layCloudFinds = (map, save, tier, rx, ry, firstSeen) => layTierFinds(map, save, "cloudfront", CLOUD_FIND, tier, rx, ry, firstSeen);
export const cloudScent = (save, rx, ry) => tierFindScent(save, "cloudfront", CLOUD_FIND, rx, ry);
export const openStormBell = (save, o, store) => openTierFind(save, "cloudfront", CLOUD_FIND, o, cloudItem, store,
  (t) => `A weathervane blackened by lightning (Infinite tier ${t}): a small dark cloud tears itself free of it and settles over your head, grumbling. The ${CLOUDFRONT.name} is yours.`);

// ---------------------------------------------------------------- Shock and Soaked (keyed by the foe: nothing kept for a foe that is gone)
const SHOCK = new WeakMap(), SOAK = new WeakMap(), ELEC = new WeakMap();
// Shock's bonus on foe `e`, taken: the next hit that is not a cloud's (hit-cast-passives.ts passiveHit). 0 when none.
export function takeShock(e, now) { if (!e || typeof e !== "object") return 0; const u = SHOCK.get(e); if (u === undefined) return 0; SHOCK.delete(e); return u > now ? CLOUDFRONT.shock.bonus : 0; }
export const shocked = (e, now) => { const u = e && typeof e === "object" ? SHOCK.get(e) : undefined; return u !== undefined && u > now; };
export const soaked = (e, now) => { const u = e && typeof e === "object" ? SOAK.get(e) : undefined; return u !== undefined && u > now; };
// `stretch` (relic-armor.ts relicStatusDuration: the Timemaster's Garb, 1 without it): each laying sets the full time x stretch, never compounding.
function shock(e, now, stretch = 1) { SHOCK.set(e, now + CLOUDFRONT.shock.life * 1000 * stretch); ELEC.set(e, now + CLOUDFRONT.electrified.life * 1000 * stretch); }
// Whether foe `e` is electrified now: struck by a cloud's lightning within CLOUDFRONT.electrified.life s (only read, never taken).
export const electrified = (e, now) => { const u = e && typeof e === "object" ? ELEC.get(e) : undefined; return u !== undefined && u > now; };
function soak(e, now, s = CLOUDFRONT.rain.soak, stretch = 1) { const u = SOAK.get(e) || 0; SOAK.set(e, Math.max(u, now + s * 1000 * stretch)); }
// Soaked laid by another source (the Bender's Gourd's vortex and tide pools, benders-gourd.ts, 2026-12-08): the same status, the
// same WeakMap, so a Cloudfront bolt reads it as its own rain's. `secs` of Soaked from `now` (never shortens one already longer).
export function soakFoe(e, now, secs = CLOUDFRONT.rain.soak, stretch = 1) { if (e && typeof e === "object" && Number.isFinite(now) && secs > 0) soak(e, now, secs, stretch); }
// Seconds of Soaked left on foe `e` at `now` (0 if none): the Bloodstorm's blood-soak stretches it (bloodstorm.ts, 2026-12-30).
export const soakLeft = (e, now) => { const u = e && typeof e === "object" ? SOAK.get(e) : undefined; return u !== undefined && u > now ? (u - now) / 1000 : 0; };
// Soaked spent (Static Tide's discharge, gourd-static.ts, Tim 2026-12-29: the pulse dries the foes it strikes): foe `e` is no longer Soaked.
export function drySoak(e) { if (e && typeof e === "object") SOAK.delete(e); }
// Shocked laid by another source (Electroshock, beast-passive-run.ts, Tim 2026-12-12: its discharge on a Soaked foe): the same Shock
// and Electrified as a cloud's lightning leaves, in the same WeakMaps, so every reader (Shock's next-hit bonus, the gourd's Storm Hands) sees it.
export function shockFoe(e, now, stretch = 1) { if (e && typeof e === "object" && Number.isFinite(now)) shock(e, now, stretch); }

// ---------------------------------------------------------------- the runtime (game.cloudfront)
const solid = (rec) => { rec.view.solid = true; return rec; }; // the cloud stands solid in Close View (never faded by the torch, never dithered)
const freshCloud = (i) => solid(liftedRecord({ i, on: false, mode: "home", x: NaN, y: NaN, z: 0, foe: null, t: 0, life: 0, dartT: 0, linger: 0, born: 0, flash: 0, phase: i * 1.7, hx: 0, hy: 0, tempo: 1 }));
const freshBolt = () => solid(liftedRecord({ on: false, life: 0, max: 1, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, seed: 0, chain: false, echo: false }));
const freshEcho = () => ({ on: false, wait: 0, cloud: null, foe: null, share: 0 }); // a pending echo bolt (runtime only; never saved)
const freshPuddle = () => ({ on: false, x: 0, y: 0, r: 0, life: 0, max: 1, zap: 0, seq: 0, used: -1, storm: false }); // `storm`: Movement Mastery's (stormPuddle)
const freshWave = () => solid(liftedRecord({ on: false, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0, age: 0, seq: 0, n: 0, hits: new Array(CLOUDFRONT.wave.hits).fill(null) }));
const freshBurst = () => solid(liftedRecord({ life: 0, max: 1, x: 0, y: 0, r: 0, kind: "" }));
export function createCloudState(where = "") {
  const P = CLOUDFRONT.pools;
  return { where, seq: 0, boltSeq: 0, readyAt: 0, popAt: 0, waveAt: 0, budget: CLOUDFRONT.pulse.burst, spin: 0, rainT: 0, puddleT: 0, light: 0, rainAnim: 0,
    clouds: Array.from({ length: P.clouds }, (_, i) => freshCloud(i)), bolts: Array.from({ length: P.bolts }, freshBolt), puddles: Array.from({ length: P.puddles }, freshPuddle),
    waves: Array.from({ length: P.waves }, freshWave), bursts: Array.from({ length: P.bursts }, freshBurst), rain: solid(liftedRecord({ on: false })),
    echoes: Array.from({ length: P.echoes }, freshEcho), picks: new Array(CLOUDFRONT.bolt.chains + 1).fill(null), std: null, dance: freshDance(), echoBolts: 0 };
}
const freshDance = () => ({ key: "", age: 0 }); // the pose of the last press that split or popped (presentation only; never saved)
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
export const cloudState = (game) => (game.cloudfront ||= createCloudState(whereOf(game)));
export const cloudsLive = (game) => { let n = 0; for (const c of game?.cloudfront?.clouds || []) if (c.on) n++; return n; };
export const liveCloudfront = (game) => { const K = game?.cloudfront; let clouds = 0, bolts = 0, puddles = 0, waves = 0, bursts = 0; if (K) { for (const q of K.clouds) if (q.on) clouds++; for (const q of K.bolts) if (q.life > 0) bolts++; for (const q of K.puddles) if (q.on) puddles++; for (const q of K.waves) if (q.on) waves++; for (const q of K.bursts) if (q.life > 0) bursts++; } return { clouds, bolts, puddles, waves, bursts }; };
export const echoesPending = (game) => { let n = 0; for (const q of game?.cloudfront?.echoes || []) if (q.on) n++; return n; }; // echo bolts queued, not yet struck

const foeOk = (game, e) => !!e && !e.dead && !e.untargetable && !e.hidden && !e.friendly && Number(e.hp) > 0 && (typeof game.miteFoeOk !== "function" || game.miteFoeOk(e));
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
const pcx = (p) => p.x + .5, pcy = (p) => p.y + .45;
const open = (game, x, y) => typeof game.artOpen !== "function" || game.artOpen(x, y);
const mix = (n) => { let h = (n | 0) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }; // 0..1, pure
function oldest(list, live, age) { let o = list[0]; for (const q of list) { if (!live(q)) return q; if (age(q) < age(o)) o = q; } return o; }
function burst(K, kind, x, y, r, life) { const b = oldest(K.bursts, (q) => q.life > 0, (q) => q.life); b.kind = kind; b.x = x; b.y = y; b.r = r; b.life = life; b.max = life; return b; }
function boltFx(K, x0, y0, z0, x1, y1, z1, chain, echo = false) { const b = oldest(K.bolts, (q) => q.life > 0, (q) => q.life), L = chain ? CLOUD_VIEW.chainLife : CLOUD_VIEW.boltLife; K.boltSeq = (K.boltSeq + 1) % 1e9; b.on = true; b.life = L; b.max = L; b.x0 = x0; b.y0 = y0; b.z0 = z0; b.x1 = x1; b.y1 = y1; b.z1 = z1; b.seed = K.boltSeq; b.chain = chain; b.echo = echo; }
// Movement Mastery's storm puddle (movement-mastery.ts, 2026-12-27): a dodge whose pops land lays one at (x, y), `r` tiles, `life` s,
// in the puddle pool (the oldest replaced; awake or not). It conducts every bolt as the rain's puddles do (conduct) and is drawn
// with a charged rim (`storm`). Returns the puddle, or null where the ground is closed.
export function stormPuddle(game, x, y, r, life) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !(r > 0) || !(life > 0) || !open(game, x, y)) return null;
  const K = cloudState(game); let d = null; for (const q of K.puddles) { if (!q.on) { d = q; break; } if (!d || q.life < d.life) d = q; }
  K.seq = (K.seq + 1) % 1e9; d.on = true; d.x = x; d.y = y; d.r = r; d.life = life; d.max = life; d.zap = .25; d.seq = K.seq; d.used = -1; d.storm = true; return d;
}
// A cloud's home: the original over her; the extras on a turning ring round her.
function homeOf(K, c, p) {
  const C = CLOUDFRONT.cloud; if (c.i === 0) { c.hx = pcx(p); c.hy = pcy(p) - .05; return; }
  const a = K.spin + (c.i - 1) * TAU / (CLOUDFRONT.pools.clouds - 1); c.hx = pcx(p) + Math.cos(a) * C.ring; c.hy = pcy(p) + Math.sin(a) * C.ring * .8;
}
const liftOf = (c) => (c.i === 0 ? CLOUDFRONT.cloud.lift : CLOUDFRONT.cloud.extraLift);

// ---------------------------------------------------------------- the tool button (game.ts fireSecondary)
// A press: a split (1 -> 3 -> 6) or, at six, the pop of every extra; awakened, the wave too when its own cooldown is ready.
// Only the tool button presses it (Tim, 2026-12-04, revised): Attack never touches the Cloudfront, even as the active slot
// (game.ts fireSecondary refuses it before this is called). A split or a pop strikes the dance's pose (CLOUD_VIEW.dance); the
// wave alone strikes none. Returns what it did: "split", "pop", "wave" (only the wave: the split was still waiting),
// "split+wave", "pop+wave" or "" (nothing).
export function cloudPress(game, now, dir = null) {
  const K = cloudState(game), p = game.player, S = CLOUDFRONT.split; if (K.where !== whereOf(game)) resetArea(game, K);
  if (!p || !(p.hp > 0) || !cloudWorn(game.save)) return "";
  ensureOriginal(game, K);
  let did = "";
  const n = cloudsLive(game), next = nextSplit(n);
  if (now >= K.readyAt) {
    if (next) { splitTo(game, K, next, now); did = "split"; K.readyAt = now + S.cooldown * 1000 * cooldownScale(game); K.popAt = now + S.popAfter * 1000; strikePose(K, next); }
    else if (now >= K.popAt) { popExtras(game, K, now); did = "pop"; K.readyAt = now + S.cooldown * 1000 * cooldownScale(game); strikePose(K, 0); }
  }
  if (cloudAwake(game.save) && now >= K.waveAt && sendWave(game, K, now, dir)) { K.waveAt = now + CLOUDFRONT.wave.cooldown * 1000 * cooldownScale(game); did = did ? `${did}+wave` : "wave"; }
  return did;
}
// The dance's pose for a split to `to` clouds (0: the pop): restarted on every press that splits or pops.
function strikePose(K, to) { const D = CLOUD_VIEW.dance, i = CLOUDFRONT.split.steps.indexOf(to); (K.dance ||= freshDance()).key = to ? D.poses[i] || D.poses[D.poses.length - 1] : D.pop; K.dance.age = 0; }
// The dance's pose now (Close View and Standard View read it; presentation only): `out.key` "nw", "ne", "up" or "" and
// `out.weight` 0..1 (after the anticipation eased in, held, eased out; `still`, reduced motion: the shorter hold alone, no ease),
// with the beats' shares (CLOUD_VIEW.dance.beat): `antic` 0..1, `over` 0..1, `breath` -1..1, `land` 0..1, all 0 when `still`.
// No allocation.
export function sampleCloudDance(game, out, still = false) {
  out.key = ""; out.weight = 0; out.antic = 0; out.over = 0; out.breath = 0; out.land = 0; const d = game?.cloudfront?.dance; if (!d || !d.key || !cloudWorn(game.save)) return out;
  return cloudDanceAt(Number(d.age) || 0, d.key, out, still);
}
// The dance at `a` s since the press (pure: tests and both views).
export function cloudDanceAt(a, key, out, still = false) {
  const D = CLOUD_VIEW.dance, B = D.beat, ease = (u) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
  out.key = ""; out.weight = 0; out.antic = 0; out.over = 0; out.breath = 0; out.land = 0;
  if (still) { if (a >= 0 && a < D.still.hold) { out.key = key; out.weight = 1; } return out; }
  const end = D.rise + D.hold + D.fall; if (!(a >= 0 && a < end)) return out;
  const snap = D.rise - B.antic, top = D.rise + B.settle, back = D.rise + D.hold;
  out.key = key;
  if (a < B.antic) out.antic = ease(a / B.antic); // the wind-up: the arms dip, the knees give
  else if (a < D.rise) { const u = (a - B.antic) / snap; out.antic = 1 - ease(u * 1.5); out.weight = ease(u); out.over = out.weight; } // the snap out, past the pose
  else if (a < back) { out.weight = 1; out.over = a < top ? 1 - ease((a - D.rise) / B.settle) : 0; // the settle onto it, then the breathing hold
    const env = Math.min(ease((a - D.rise) / B.settle), ease((back - a) / .08)); out.breath = env * Math.sin(2 * Math.PI * B.breathHz * (a - D.rise)); }
  else { const u = (end - a) / D.fall; out.weight = ease(u); const l = 1 - u, L = B.land; out.land = l > 1 - L ? Math.sin(Math.PI * (l - (1 - L)) / L) : 0; } // the return, landing with a give
  return out;
}
const cooldownScale = (game) => Math.max(.25, Math.min(4, Number(typeof game.toolCooldownScale === "function" ? game.toolCooldownScale() : 1) || 1));
function ensureOriginal(game, K) { const c = K.clouds[0], p = game.player; if (c.on) return; c.on = true; c.mode = "home"; homeOf(K, c, p); c.x = c.hx; c.y = c.hy; c.z = liftOf(c); c.t = 0; c.born = CLOUDFRONT.cloud.born; c.foe = null; }
function splitTo(game, K, target, now) {
  const C = CLOUDFRONT.cloud, o = K.clouds[0]; let made = cloudsLive(game);
  for (let i = 1; i < K.clouds.length && made < target; i++) {
    const c = K.clouds[i]; if (c.on) continue;
    homeOf(K, c, game.player); Object.assign(c, { on: true, mode: "home", x: o.x, y: o.y, z: liftOf(o), foe: null, t: .25 + .12 * i, life: CLOUDFRONT.split.life, dartT: 0, linger: 0, born: C.born, flash: .25 }); made++; // each peels off the original and drifts to its place
  }
  burst(K, "split", o.x, o.y, C.size * 1.6, .35);
  if (typeof game.cloudUsed === "function") game.cloudUsed(now, "split");
}
function popExtras(game, K, now) { for (let i = 1; i < K.clouds.length; i++) if (K.clouds[i].on) popCloud(game, K, K.clouds[i], now); if (typeof game.cloudUsed === "function") game.cloudUsed(now, "pop"); }
// A thunderclap where an extra cloud is: every foe within `pop.radius` of the spot under it.
function popCloud(game, K, c, now) {
  const P = CLOUDFRONT.pop, power = powerOf(game, now) * P.share;
  c.on = false; c.foe = null; c.mode = "home"; dropEchoes(K, c); // its echo bolts still pending fizzle with it
  for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(fx(e) - c.x, fy(e) - c.y) <= P.radius + bodyR(e) - .38) { blow(game, e, power, now, P.stun, c.x, c.y); shock(e, now, relicStatusDuration(game.save)); }
  burst(K, "pop", c.x, c.y, P.radius, CLOUD_VIEW.popLife); K.light = 1;
}
// The wave's heading: the lock, else the nearest foe within `seek`, else her aim (`dir`, else her last aim).
function sendWave(game, K, now, dir) {
  const W = CLOUDFRONT.wave, p = game.player, x = pcx(p), y = pcy(p); let tx = NaN, ty = NaN;
  const lock = typeof game.reachLock === "function" ? game.reachLock() : null;
  if (lock && foeOk(game, lock)) { tx = fx(lock); ty = fy(lock); }
  else { let best = W.seek + 1e-9; for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const d = Math.hypot(fx(e) - x, fy(e) - y); if (d < best) { best = d; tx = fx(e); ty = fy(e); } } }
  let dx = tx - x, dy = ty - y, m = Math.hypot(dx, dy);
  if (!(m > 1e-6)) { const ax = Number(dir?.x), ay = Number(dir?.y), ok = Number.isFinite(ax) && Number.isFinite(ay) && Math.hypot(ax, ay) > 1e-6, la = game.save?.lastAim;
    dx = ok ? ax : Number(la?.x) || 0; dy = ok ? ay : Number(la?.y) || 0; if (!(Math.hypot(dx, dy) > 1e-6)) { dx = 1; dy = 0; } m = Math.hypot(dx, dy); }
  const q = oldest(K.waves, (o) => o.on, (o) => -o.age); K.seq = (K.seq + 1) % 1e9;
  Object.assign(q, { on: true, x: x + dx / m * W.start, y: y + dy / m * W.start, dx: dx / m, dy: dy / m, left: W.range, power: powerOf(game, now) * W.share, age: 0, seq: K.seq, n: 0 }); q.hits.fill(null);
  if (typeof game.cloudUsed === "function") game.cloudUsed(now, "wave", q.dx, q.dy);
  return true;
}
const powerOf = (game, now) => Math.max(0, Number(typeof game.cloudPower === "function" ? game.cloudPower(now) : CLOUDFRONT.damage) || 0);
// A cloud blow: game.ts cloudBlow (magic; the tool glyphs' on-hit rules and the on-hit Echoes through the pulse gate). `echo`
// true only for an echo bolt's blows: those alone are Echo strikes for the glyphs' resonances (glyphs.ts ctx.echo).
function blow(game, e, amount, now, stun, x, y, echo = false) { return typeof game.cloudBlow === "function" ? Number(game.cloudBlow(e, amount, now, stun, x, y, echo)) || 0 : 0; }
// The strike tempo for a tool loadout (glyphs.ts hostLoadout(save, "tool")): the product of the tool cooldown multiples of the
// glyphs in CLOUDFRONT.tempo.glyphs it holds (Swift .75 each), never below `min`. game.ts cloudTempo asks it once per bolt.
export function strikeTempo(loadout) {
  const T = CLOUDFRONT.tempo; let k = 1; if (!loadout || typeof loadout.count !== "function") return k;
  for (const id of T.glyphs) { const m = Number(GLYPHS[id]?.mods?.tool?.cooldown); if (m > 0) for (let n = loadout.count(id); n > 0; n--) k *= m; }
  return Math.max(T.min, Math.min(1, k));
}
const tempoOf = (game) => num(typeof game.cloudTempo === "function" ? game.cloudTempo() : 1, CLOUDFRONT.tempo.min, 1, 1);
// The pulse gate's answer for foe `e` (game.ts cloudBlow asks): its own icd and budget (CLOUDFRONT.pulse).
const PROC_AT = new WeakMap();
export const cloudProc = (game, e, now) => pulseGate(game?.cloudfront, CLOUDFRONT.pulse, PROC_AT, e, now);

// ---------------------------------------------------------------- the bolt
// The bolt of cloud `c` on foe `e`: the strike, the chain (Soaked: farther and harder), Shock, the puddles' conduction; with Echo
// glyphs in the tool, its echo bolts queued (CLOUDFRONT.echo). `echo`: the share of an echo bolt (0: the bolt itself); an echo
// bolt's blows alone are Echo strikes; it takes the Soaked damage bonus as the bolt does (`echo.soaked`).
function strike(game, K, c, e, now, echo = 0) {
  const B = CLOUDFRONT.bolt, Sk = CLOUDFRONT.soaked, E = CLOUDFRONT.echo, scale = echo > 0 ? echo : 1, power = powerOf(game, now) * scale, P = K.picks; for (let i = 0; i < P.length; i++) P[i] = null;
  let n = 0, cur = e; P[n++] = e;
  while (n < P.length && (!echo || E.chain)) { // the chain: the nearest foe not yet struck within reach of the last
    const reach = B.chainRange * (soaked(cur, now) ? Sk.range : 1); let best = null, bd = Infinity;
    for (const q of game.enemies || []) { if (!foeOk(game, q)) continue; let seen = false; for (let i = 0; i < n; i++) if (P[i] === q) { seen = true; break; } if (seen) continue; const d = Math.hypot(fx(q) - fx(cur), fy(q) - fy(cur)); if (d <= reach + bodyR(q) - .38 && d < bd) { bd = d; best = q; } }
    if (!best) break; P[n++] = best; cur = best;
  }
  const sx = fx(e), sy = fy(e), V = CLOUD_VIEW.echo; boltFx(K, c.x, c.y, Math.max(.6, c.z - .2), sx, sy, 0, false, !!echo);
  burst(K, "impact", sx, sy, .55 * (echo ? V.impact : 1), CLOUD_VIEW.impact * (echo ? V.impact : 1));
  if (echo) { c.flash = Math.max(c.flash, V.flash); K.light = Math.max(K.light, V.light); K.echoBolts = (K.echoBolts + 1) % 1e9; } else { c.flash = .3; K.light = 1; }
  const seq = (K.seq = (K.seq + 1) % 1e9);
  for (let i = 0; i < n; i++) {
    const q = P[i]; if (!q) continue; const wet = soaked(q, now) && (!echo || E.soaked), share = i === 0 ? B.share : B.chainShare, amt = power * share * (wet ? Sk.damage : 1);
    if (i > 0) { const a = P[i - 1]; boltFx(K, fx(a), fy(a), .5, fx(q), fy(q), .5, true, !!echo); }
    if (wet) burst(K, "spark", fx(q), fy(q), CLOUD_VIEW.spark.r, CLOUD_VIEW.spark.life); // Conductive: the water flashes with the strike
    blow(game, q, amt, now, B.stun, fx(q), fy(q), echo > 0); shock(q, now, relicStatusDuration(game.save));
    if (!echo || E.conduct) conduct(game, K, q, now, power, seq);
  }
  if (n && typeof game.cloudVolatile === "function") pulseVolatile(game, game.cloudVolatile(), CLOUDFRONT.pulse.volatile, 1, sx, sy, power * B.share, now);
  for (let i = 0; i < P.length; i++) P[i] = null;
  if (!echo) queueEchoes(game, K, c, e);
}
// The echo bolts of a bolt just struck by cloud `c` on foe `e` (glyphs.ts echoPlan for the tool host, through game.ts
// cloudEchoPlan): each a pending record in the fixed pool, due after its delay. None without an Echo glyph in the tool.
function queueEchoes(game, K, c, e) {
  const plan = typeof game.cloudEchoPlan === "function" ? game.cloudEchoPlan() : null, copies = plan?.copies; if (!Array.isArray(copies)) return;
  for (let i = 0; i < copies.length && i < CLOUDFRONT.echo.max; i++) {
    const share = num(copies[i]?.share, 0, 1), wait = num(copies[i]?.delay, 0, 2000) / 1000; if (!(share > 0)) continue;
    const q = oldest(K.echoes, (o) => o.on, (o) => o.wait); q.on = true; q.wait = wait; q.cloud = c; q.foe = e; q.share = share;
  }
}
// Every pending echo bolt of cloud `c` fizzles (it popped); with no `c`, every one (a new area, a reset, put away).
function dropEchoes(K, c = null) { for (const q of K.echoes || []) if (q.on && (!c || q.cloud === c)) { q.on = false; q.cloud = null; q.foe = null; } }
// The pending echo bolts, on the update's dt: each due one strikes from its cloud on its foe, or fizzles if either is gone
// (the foe dead, or no longer among the foes; the cloud popped).
function tickEchoes(game, K, t, now) {
  for (const q of K.echoes) {
    if (!q.on) continue; q.wait -= t; if (q.wait > 0) continue;
    const c = q.cloud, e = q.foe, share = q.share; q.on = false; q.cloud = null; q.foe = null;
    if (c && c.on && Number.isFinite(c.x) && Number.isFinite(c.y) && foeOk(game, e) && (game.enemies || []).includes(e)) strike(game, K, c, e, now, share);
  }
}
// A bolt on foe `q` standing in a puddle: every foe in that puddle is shocked (once a puddle a bolt).
function conduct(game, K, q, now, power, seq) {
  const R = CLOUDFRONT.rain;
  for (const d of K.puddles) {
    if (!d.on || d.used === seq || Math.hypot(fx(q) - d.x, fy(q) - d.y) > d.r + bodyR(q) * .5) continue;
    d.used = seq; d.zap = .35;
    for (const e of game.enemies || []) { if (e === q || !foeOk(game, e) || Math.hypot(fx(e) - d.x, fy(e) - d.y) > d.r + bodyR(e) * .5) continue; let inBolt = false; for (const b of K.picks) if (b === e) { inBolt = true; break; } if (inBolt) continue; blow(game, e, power * R.conduct, now, CLOUDFRONT.shock.stun, d.x, d.y); shock(e, now, relicStatusDuration(game.save)); boltFx(K, d.x, d.y, .15, fx(e), fy(e), .3, true); }
  }
}

// ---------------------------------------------------------------- the frame
// The foe a cloud should go for: within `range` of her, the nearest no other cloud is after; else the nearest. Null when none.
function pickFoe(game, K, c, p, range) {
  let best = null, bd = Infinity, free = null, fd = Infinity; const x = pcx(p), y = pcy(p);
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue; const d = Math.hypot(fx(e) - x, fy(e) - y); if (d > range + bodyR(e)) continue;
    const dc = Math.hypot(fx(e) - c.x, fy(e) - c.y); if (dc < bd) { bd = dc; best = e; }
    let taken = false; for (const o of K.clouds) if (o !== c && o.on && o.foe === e) { taken = true; break; }
    if (!taken && dc < fd) { fd = dc; free = e; }
  }
  return free || best;
}
function moveTo(c, tx, ty, speed, t) { const vx = tx - c.x, vy = ty - c.y, d = Math.hypot(vx, vy); if (d <= 1e-6) return 0; const step = Math.min(d, speed * t); c.x += vx / d * step; c.y += vy / d * step; return d - step; }
function tickCloud(game, K, c, t, now) {
  const C = CLOUDFRONT.cloud, p = game.player; homeOf(K, c, p);
  if (c.born > 0) c.born = Math.max(0, c.born - t); if (c.flash > 0) c.flash = Math.max(0, c.flash - t);
  if (c.i > 0) { c.life -= t; if (c.life <= 0) { popCloud(game, K, c, now); return; } }
  if (!Number.isFinite(c.x) || !Number.isFinite(c.y) || Math.hypot(c.hx - c.x, c.hy - c.y) > C.snap) { c.x = c.hx; c.y = c.hy; c.mode = "home"; c.foe = null; }
  const zHome = liftOf(c); c.z += (zHome - c.z) * Math.min(1, 6 * t);
  if (c.foe && !foeOk(game, c.foe)) { c.foe = null; if (c.mode === "dart" || c.mode === "strike") c.mode = "back"; }
  if (c.mode === "home") {
    const d = Math.hypot(c.hx - c.x, c.hy - c.y); if (d > 1e-4) moveTo(c, c.hx, c.hy, C.follow + C.catchUp * d, t);
    c.t -= t;
    if (c.t <= 0) { const e = pickFoe(game, K, c, p, c.i === 0 ? C.sense : C.hunt); if (e) { c.foe = e; c.mode = "dart"; c.dartT = 0; } else c.t = C.look; }
    return;
  }
  if (c.mode === "dart") {
    c.dartT += t; const left = moveTo(c, fx(c.foe), fy(c.foe) - .05, C.dart / c.tempo, t);
    if (left <= C.reach) { strike(game, K, c, c.foe, now); c.tempo = tempoOf(game); c.mode = "strike"; c.linger = C.linger * c.tempo; c.t = C.every * c.tempo; } // Swift: the cycle quickens (CLOUDFRONT.tempo; the dart and the drift home at 1 / tempo the speed)
    else if (c.dartT >= C.maxDart) { c.mode = "back"; c.foe = null; c.t = C.look; }
    return;
  }
  c.t -= t;
  if (c.mode === "strike") { if (c.foe) moveTo(c, fx(c.foe), fy(c.foe) - .05, C.dart, t); c.linger -= t; if (c.linger <= 0) { c.mode = "back"; c.foe = null; } return; }
  if (moveTo(c, c.hx, c.hy, C.back / c.tempo, t) <= .3) c.mode = "home"; // drifting home
}
// The awakened rain under the original cloud: Soaked, and the puddles it leaves.
function tickRain(game, K, t, now) {
  const R = CLOUDFRONT.rain, c = K.clouds[0], on = cloudAwake(game.save) && c.on; K.rain.on = on;
  for (const d of K.puddles) { if (!d.on) continue; d.life -= t; if (d.zap > 0) d.zap = Math.max(0, d.zap - t); if (d.life <= 0) { d.on = false; d.zap = 0; } }
  if (!on) { K.rainT = 0; K.puddleT = 0; return; }
  K.rainAnim = (K.rainAnim + t) % 1000;
  K.rainT -= t;
  while (K.rainT <= 0) { K.rainT += R.tick;
    for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; if (Math.hypot(fx(e) - c.x, fy(e) - c.y) <= R.radius + bodyR(e) - .38) { soak(e, now, CLOUDFRONT.rain.soak, relicStatusDuration(game.save)); continue; } for (const d of K.puddles) if (d.on && Math.hypot(fx(e) - d.x, fy(e) - d.y) <= d.r + bodyR(e) * .5) { soak(e, now, CLOUDFRONT.rain.soak, relicStatusDuration(game.save)); break; } } }
  K.puddleT -= t;
  while (K.puddleT <= 0) { K.puddleT += R.every; K.seq = (K.seq + 1) % 1e9;
    const a = mix(K.seq * 2 + 1) * TAU, r = R.radius * R.scatter * Math.sqrt(mix(K.seq * 2 + 2)), x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
    if (!open(game, x, y)) continue;
    const d = oldest(K.puddles, (q) => q.on, (q) => q.life); Object.assign(d, { on: true, x, y, r: R.puddle * (.8 + .4 * mix(K.seq * 3)), life: R.life, max: R.life, zap: 0, seq: K.seq, used: -1, storm: false }); }
}
function tickWave(game, K, q, t, now) {
  const W = CLOUDFRONT.wave; q.age += t; const step = W.speed * t, n = Math.max(1, Math.ceil(step / W.step)), d = Math.min(q.left, step) / n;
  for (let i = 0; i < n && q.on; i++) {
    const x1 = q.x + q.dx * d, y1 = q.y + q.dy * d; if (!open(game, x1, y1)) { endWave(K, q); return; }
    q.x = x1; q.y = y1; q.left -= d;
    for (const e of game.enemies || []) {
      if (q.n >= q.hits.length) break; if (!foeOk(game, e)) continue; let seen = false; for (let k = 0; k < q.n; k++) if (q.hits[k] === e.id) { seen = true; break; } if (seen) continue;
      const rx = fx(e) - q.x, ry = fy(e) - q.y, along = rx * q.dx + ry * q.dy, side = Math.abs(-rx * q.dy + ry * q.dx), br = bodyR(e);
      if (along > W.depth + br || along < -W.depth - br || side > W.half + br) continue;
      q.hits[q.n++] = e.id; blow(game, e, q.power, now, W.stun, q.x, q.y); soak(e, now, CLOUDFRONT.rain.soak, relicStatusDuration(game.save));
      if (typeof game.cloudKnock === "function" && foeOk(game, e)) game.cloudKnock(e, q.dx * W.knock, q.dy * W.knock);
    }
    if (q.left <= 1e-6) { endWave(K, q); return; }
  }
}
function endWave(K, q) { q.on = false; burst(K, "splash", q.x, q.y, CLOUDFRONT.wave.half * 1.2, .45); }
function resetArea(game, K) { // a new area: the extras, bolts, puddles, waves and pending echo bolts go; the original is simply over her
  for (const c of K.clouds) { c.on = false; c.foe = null; c.mode = "home"; c.x = NaN; c.y = NaN; } if (!K.echoes) K.echoes = Array.from({ length: CLOUDFRONT.pools.echoes }, freshEcho); dropEchoes(K);
  for (const b of K.bolts) { b.on = false; b.life = 0; } for (const d of K.puddles) { d.on = false; d.zap = 0; } for (const q of K.waves) { q.on = false; q.hits.fill(null); q.n = 0; } for (const b of K.bursts) b.life = 0;
  for (let i = 0; i < K.picks.length; i++) K.picks[i] = null; K.light = 0; K.rain.on = false;
  if (K.dance) { K.dance.key = ""; K.dance.age = 0; } else K.dance = freshDance();
  K.where = whereOf(game);
}
// Every frame (game.ts update). Runs on dt; nothing is allocated.
export function tickCloudfront(game, dt, now) {
  const worn = cloudWorn(game.save); let K = game.cloudfront; if (!K && !worn) return;
  K = cloudState(game); const t = num(dt, 0, .25), p = game.player;
  if (K.where !== whereOf(game)) resetArea(game, K);
  if (!worn || !p || !(p.hp > 0)) { if (K.clouds[0].on || cloudsLive(game)) resetArea(game, K); return; } // put away (or fallen): nothing in play
  ensureOriginal(game, K);
  refillPulse(K, CLOUDFRONT.pulse, t);
  if (K.dance?.key) { const D = CLOUD_VIEW.dance; K.dance.age += t; if (K.dance.age >= Math.max(D.rise + D.hold + D.fall, D.still.hold)) { K.dance.key = ""; K.dance.age = 0; } } // the dance's pose runs on the update's dt (so it holds still while paused)
  K.spin = (K.spin + CLOUDFRONT.cloud.spin * t) % TAU; K.light = Math.max(0, K.light - t / CLOUD_VIEW.light.life);
  for (const b of K.bolts) if (b.life > 0) { b.life = Math.max(0, b.life - t); if (!(b.life > 0)) b.on = false; }
  for (const b of K.bursts) if (b.life > 0) b.life = Math.max(0, b.life - t);
  tickEchoes(game, K, t, now); // before the clouds: an echo queued this frame waits its whole delay
  for (const c of K.clouds) if (c.on) tickCloud(game, K, c, t, now);
  tickRain(game, K, t, now);
  for (const q of K.waves) if (q.on) tickWave(game, K, q, t, now);
}
// A death, or a journey reset: everything goes (the original re-forms over her when she next stands with the tool).
export function clearCloudfront(game) { const K = game?.cloudfront; if (K) resetArea(game, K); }
// The HUD's tool label: the clouds out of the most, or the split's wait; awakened, the wave's wait after it.
export function cloudLabel(game, now = game?.lastUpdateNow || 0) {
  if (!cloudWorn(game?.save)) return null; const K = game.cloudfront, n = Math.max(1, cloudsLive(game)), wait = K ? Math.max(0, K.readyAt - now) / 1000 : 0;
  const main = wait > 0 ? `⟲${Math.ceil(wait)}s` : `☁${n}/${CLOUDFRONT.pools.clouds}`;
  if (!cloudAwake(game.save)) return main; const w = K ? Math.max(0, K.waveAt - now) / 1000 : 0; return w > 0 ? `${main} ≈${Math.ceil(w)}s` : `${main} ≈`;
}
// Close View's torch reach as a bolt lands (close-view.ts lightR): a brief brightening of the scene, toned down under reduced motion.
export function cloudLight(game) { const K = game?.cloudfront; if (!K || !(K.light > 0) || !cloudWorn(game.save)) return 1; const L = CLOUD_VIEW.light, k = game.presentation?.reduceMotion || game.presentation?.safeMode ? L.still : L.peak; return 1 + k * K.light * K.light; }

// ---------------------------------------------------------------- exact resume (playerRuntime.cloudfront)
const r3 = (v) => Math.round((Number(v) || 0) * 1e6) / 1e6;
export function savedCloudfront(game, now = Number(game?.lastUpdateNow) || 0) {
  const K = game?.cloudfront; if (!K || !cloudWorn(game.save)) return null; const n = Number(now) || 0, enemies = game.enemies || [];
  const soakedFoes = []; for (const e of enemies) { if (soakedFoes.length >= 24) break; const u = SOAK.get(e); if (u !== undefined && u > n && e.id != null) soakedFoes.push({ id: String(e.id), left: r3((u - n) / 1000) }); }
  return { v: 1, where: K.where, seq: K.seq, ready: r3(Math.max(0, K.readyAt - n) / 1000), pop: r3(Math.max(0, K.popAt - n) / 1000), wave: r3(Math.max(0, K.waveAt - n) / 1000), budget: r3(K.budget), spin: r3(K.spin), rain: r3(K.rainT), puddle: r3(K.puddleT),
    clouds: K.clouds.filter((c) => c.on).map((c) => ({ i: c.i, x: r3(c.x), y: r3(c.y), t: r3(c.t), life: r3(c.life) })),
    puddles: K.puddles.filter((d) => d.on).map((d) => d.storm ? { x: r3(d.x), y: r3(d.y), r: r3(d.r), life: r3(d.life), storm: 1 } : { x: r3(d.x), y: r3(d.y), r: r3(d.r), life: r3(d.life) }), // `storm` (additive): a Movement Mastery puddle
    waves: K.waves.filter((q) => q.on).map((q) => ({ x: r3(q.x), y: r3(q.y), dx: r3(q.dx), dy: r3(q.dy), left: r3(q.left), power: r3(q.power), age: r3(q.age), hits: q.hits.slice(0, q.n).map(String) })),
    soaked: soakedFoes };
}
export function restoreCloudfront(game, r, now = Number(game?.lastUpdateNow) || 0) {
  if (!plain(r) && !game.cloudfront) return null;
  const K = cloudState(game); resetArea(game, K); const n = Number(now) || 0, S = CLOUDFRONT.split;
  if (!plain(r) || r.v !== 1) { ensureOriginal(game, K); return K; }
  K.readyAt = n + num(r.ready, 0, S.cooldown * 4) * 1000; K.waveAt = n + num(r.wave, 0, CLOUDFRONT.wave.cooldown * 4) * 1000; K.popAt = n + num(r.pop, 0, S.popAfter) * 1000; // the waits run on, wherever she is
  if (r.where !== K.where || !(game.player?.hp > 0)) { ensureOriginal(game, K); return K; } // another area: the clouds re-form over her
  K.seq = Math.floor(num(r.seq, 0, 1e9)); K.budget = num(r.budget, 0, CLOUDFRONT.pulse.burst, CLOUDFRONT.pulse.burst); K.spin = num(r.spin, 0, TAU); K.rainT = num(r.rain, -1, CLOUDFRONT.rain.tick); K.puddleT = num(r.puddle, -1, CLOUDFRONT.rain.every);
  for (const q of Array.isArray(r.clouds) ? r.clouds.slice(0, K.clouds.length) : []) {
    if (!plain(q) || !Number.isInteger(q.i) || q.i < 0 || q.i >= K.clouds.length || ![q.x, q.y].every(Number.isFinite)) continue; const c = K.clouds[q.i]; if (c.on) continue;
    homeOf(K, c, game.player); Object.assign(c, { on: true, mode: "home", x: q.x, y: q.y, z: liftOf(c), foe: null, t: num(q.t, 0, CLOUDFRONT.cloud.every), life: q.i === 0 ? 0 : num(q.life, 0, S.life), born: 0, flash: 0, dartT: 0, linger: 0 });
    if (c.i > 0 && !(c.life > 0)) c.on = false;
  }
  for (const [i, q] of (Array.isArray(r.puddles) ? r.puddles : []).slice(0, K.puddles.length).entries()) { if (!plain(q) || ![q.x, q.y].every(Number.isFinite)) continue; Object.assign(K.puddles[i], { on: true, x: q.x, y: q.y, r: num(q.r, .2, 2, CLOUDFRONT.rain.puddle), life: num(q.life, 0, CLOUDFRONT.rain.life), max: CLOUDFRONT.rain.life, zap: 0, seq: i, used: -1, storm: q.storm === 1 }); if (!(K.puddles[i].life > 0)) K.puddles[i].on = false; }
  for (const [i, q] of (Array.isArray(r.waves) ? r.waves : []).slice(0, K.waves.length).entries()) {
    if (!plain(q) || ![q.x, q.y, q.dx, q.dy].every(Number.isFinite)) continue; const o = K.waves[i], m = Math.hypot(q.dx, q.dy) || 1;
    Object.assign(o, { on: true, x: q.x, y: q.y, dx: q.dx / m, dy: q.dy / m, left: num(q.left, 0, CLOUDFRONT.wave.range), power: num(q.power, 0, 1e9), age: num(q.age, 0, 10), seq: i, n: 0 }); o.hits.fill(null);
    for (const id of Array.isArray(q.hits) ? q.hits.slice(0, o.hits.length) : []) if (typeof id === "string") o.hits[o.n++] = id;
  }
  for (const q of Array.isArray(r.soaked) ? r.soaked.slice(0, 24) : []) { if (!plain(q) || typeof q.id !== "string") continue; for (const e of game.enemies || []) if (String(e.id) === q.id && foeOk(game, e)) { SOAK.set(e, n + num(q.left, 0, CLOUDFRONT.rain.soak * RELIC_STATUS_STRETCH_MAX) * 1000) /* a Garb-stretched Soaked keeps its time */; break; } }
  ensureOriginal(game, K);
  return K;
}
registerTierFind("cloudfront", CLOUD_FIND); // (2026-12-21) a treasure annex may keep this tier's find (sky-hammer.ts registerTierFind)
