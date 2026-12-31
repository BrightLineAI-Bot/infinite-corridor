// On-hit, on-cast and charge passives (Tim's batch, 2026-11-18/19). Pure data and rules; game.ts calls in.
//
// Where they live (no new economy, each mirrors how its neighbours are obtained):
// - Constellation nodes, learned with a constellation point once the branch's discipline has a rank (like its modifier), kept in
//   save.constellation.mods (no new save state; respec refunds them): Arcane Edge (Form), Casting Wind (Motion), Pocket Time
//   (Veil), Echoing Cast (Force), Glyph Mine (Rift). constellation.ts BRANCHES[*].extras.
// - Transit Lattice field passives (lattice-fields.ts FIELD_PASSIVES, keys `field:<id>`, nothing to learn): Tempo, Shatterpoint.
// - A Transit Lattice tool form (lattice-fields.ts TOOL_FORMS): Rapid Reload.
//
// Hit rules are the `hit` trigger's (game.ts landHit): the Wayfarer's own blows only (her Shadow Clone's swing counts as hers, Tim
// 2026-11-19), never a burn's tick, a proc (glyphWorld) or an Echo's copy; one attack counts once per foe (`gapMs`, as echoes.ts ON_HIT_ECHOES.perFoeGapMs). Extra damage these passives add
// goes straight to health and is never a hit itself, so nothing chains. Per-foe marks are runtime only (a non-enumerable symbol on
// the foe, never saved); the Game's own state is one object (`game._hcp`), so a hit allocates nothing.
import { relicStatusDamage, relicStatusDuration } from "./relic-armor.js?v=r1551-200201e53095"; // relic armour (2026-12-24)
import { lemurArmScale } from "./lemur-echo.js?v=r1551-200201e53095"; // Borrowed Limbs (the lemurs' Echo): a plucked arm deals less
import { greatbowMarkBonus } from "./greatbow.js?v=r1551-200201e53095"; // the Greatbow's Hunter's Mark: every ranged blow on a marked foe (2026-12-09)
import { takeShock } from "./cloudfront.js?v=r1551-200201e53095"; // the Cloudfront's Shock: a bonus on the next hit taken (2026-12-04)
import { PLAGUE_GAS, plagued, gasTakenScale, plagueLeft } from "./plague-mines.js?v=r1551-200201e53095";
import { queenEtchScale } from "./machine-queen.js?v=r1551-200201e53095"; // the Machine Queen's Echo: the Queen's Etching (Tim, 2026-12-04)
import { asceticTakenScale, asceticDealtScale } from "./ascetic-headdress.js?v=r1551-200201e53095"; // the Ascetic's Headdress: its +5% on every other blow and Tainted Ground's damage-taken and damage-dealt marks (2026-11-30) // the gas's damage-taken mark (Tim's Cripple kit, step 4)
import { unharmablePerson } from "./townsfolk.js?v=r1551-200201e53095"; // Tim (2026-11-20): no non-hostile person can be harmed
import { latticePassives } from "./transit-lattice.js?v=r1551-200201e53095";
import { liveSkill } from "./items.js?v=r1551-200201e53095"; // Double Major (2026-12-12): either active-skill slot
import { ARCANA_PASSIVES, arcanaHas } from "./lore.js?v=r1551-200201e53095"; // Found You (2026-12-09): an Arcana passive the Hiders of Pinfold Lane open
import { CRIPPLE, crippleStacks } from "./cripple.js?v=r1551-200201e53095"; // the overhead marks (FOE_MARKS): Cripple's stack pip
import { freezeRow } from "./great-sweep.js?v=r1551-200201e53095"; // Encumbered's calm-down: the freeze's own `calm` (SWEEP_FREEZE)

// Tempo: every `hits`th hit on one foe within `windowMs` opens a window of `vulnMs` in which it takes `vuln` more from every source
// of the Wayfarer's damage (hits, procs and Echoes through glyphWorld, burns, the Echo bursts). One window a foe at a time; hits
// during it do not count, and the count starts again when it opens.
export const TEMPO = { hits: 5, windowMs: 4000, vuln: .25, vulnMs: 2000, gapMs: 60 };
// Shatterpoint: hits on a foe whose poise is broken (enemy-behaviour.ts: `bhv.stagger` left; a boss's or beast's break, `poiseBreak`,
// or the Gate Revenant's, `gateBroken`) or that is staggered harder than any ordinary blow's flinch (`hitStun` at least `stun` s; a
// swing's own flinch is .22 s) deal `bonus` more.
export const SHATTERPOINT = { bonus: .4, stun: .3 };
// Pocket Time: each melee hit (fists, Hammerfall and the Great Sweep included) while a timed skill holds lengthens it `step` s, at
// most `cap` s over one activation. The Aperture discipline that is active, and the timed spells named in `spells` (the Game's
// clock field for each). Aegis is left out on purpose: it turns every blow aside.
export const POCKET_TIME = { step: .15, cap: 3, gapMs: 60, spells: { "imbue-weapon": "imbueUntil", "shadow-boxing": "boxingUntil", "essence-walk": "essenceUntil", "heavenly-pact": "pactUntil" } };
// Arcane Edge: a spell cast empowers the next `hits` melee attacks (each foe an attack strikes) with `bonus` more, and the spell's
// element (spell-slots.ts CASTABLES attr) adds its touch to each foe struck. The charges wait until spent (they never expire); a
// new cast sets them to `hits` again with its own element. Skills arm it too (Tim, 2026-11-19): an Aperture skill used (Ember
// Form, Quickening, Veil Guard, Force Channel, Aerial Step, and Rift Step once per step actually taken, never on arming its aim)
// arms it with the skill's own element (CASTABLES["skill:<id>"].attr) through edgeArm, from game.ts activateApertureSkill. A
// skill arms only Arcane Edge: never Casting Wind, Glyph Mine's sigil, Echoing Cast or the Echo "spell" event.
export const ARCANE_EDGE = {
  hits: 3, bonus: .3, gapMs: 60,
  fire: { ms: 2000, dps: 3, perLevel: .4 }, // a short burn
  dusk: { ms: 2000, share: .25 }, // a brief weaken: the foe's blows take `share` less from you
  rift: { pull: .45, keep: .6 }, // pulled `pull` tiles toward you, never closer than `keep` (bosses, world beasts and elites hold)
  ward: { guard: 1.5 }, // s of the guard (35% less from every blow, as a guard draught)
  wind: { seconds: 2, move: .1 }, // move faster
  force: { stun: .35, bossShare: .25 }, // a stagger (bosses and elites a share, as every Wayfarer stagger)
};
// Glyph Mine: each spell cast leaves a sigil at your feet; it bursts (a proc, never a hit) on the first foe within `trigger` tiles or after
// `lifeMs`, striking every foe within `radius` for `share` of a spell of `power` (it grows with Focus). Casting again bursts every
// sigil lying in the same place at once (Tim, 2026-12-02), then lays the new one. At most `max` at once: the oldest gives way.
// A sigil left in another place fades unburst.
export const GLYPH_MINE = { lifeMs: 4000, max: 3, trigger: .7, radius: 1.4, power: 8, share: .8 };
// Glyph Mine × Rift Step (Tim, 2026-11-19). With Glyph Mine learned, a Rift Step leaves a rift mine where it began and one where it
// lands (game.ts riftStepMine, called from constellation.ts riftCommit). A second step from (within `join` tiles of) the last
// landing adds only its landing: 1 step = 2 mines, 2 steps = 3. A step begun farther off adds its start too; at most `max` mines,
// the oldest giving way. Rift mines never burst: once the Rift Step charges are spent, or `graceMs` after the last step (charges
// left over), they link: 2 into a line, 3 into a filled triangle of inky void that lasts `voidMs`. Every `tickMs` it strikes every
// foe inside (the line: within `halfWidth` tiles of it; the triangle: inside it or within `halfWidth` of an edge) for `tickShare`
// of a spell of GLYPH_MINE.power (a proc through glyphWorld, never a hit: bosses and world beasts take it as every proc); a line
// strikes `lineScale` of that (Tim, 2026-11-19: the line softer than the triangle; the triangle is unchanged).
// One void at a time: a new one takes the old one's place. Leaving the place drops the mines and the void. Frame time (dt), so
// pause and background stop it; runtime only, like the sigils.
export const RIFT_MINE = { max: 3, join: 1, graceMs: 1500, voidMs: 6000, tickMs: 500, tickShare: .25, lineScale: .6, halfWidth: .45 };
// Encumbered (Tim, 2026-11-19: a pull build-up status, like bleed or frostbite build-up). Damage a pull deals (the Gravity Well's
// pulses and the perfect Orbit Volley's vortex, the awakened Hammerfall's clap, Mage's Hand's fist and suction cup, a Tether spell
// pulse, Maelstrom's dragging arcs, Arcane Edge's Rift touch; Maw's Hunger, a pull with no damage, adds `dry` of the Echo damage)
// fills a meter on every creature, bosses and the unmovable included, `gain` a point. At the creature's threshold (`threshold`:
// `share` of its maximum health times its class's `factor`, monster-pack.ts staggerClass; never under `min`) it is Encumbered for
// `durationMs`: it takes `takenMul` from every source of the Wayfarer's damage (as Tempo's window) and its blows deal `dealtMul`.
// The meter then empties, and fills nothing while Encumbered. With no pull damage for `decayDelayMs` it drains `decayPerSec` of
// the threshold a second. Frame time (dt); runtime only (the per-foe mark), as Tempo's window.
// Tiers (Tim, 2026-11-19: harder to Encumber after each proc, by the same tier mechanic as the freeze and the stagger): each proc
// raises the creature's tier, and the threshold is multiplied by `tiers[tier]`; from the third proc on the last entry, where the
// tier stops (great-sweep.ts SWEEP_FREEZE's `need` and monster-pack.ts BOSS_POISE's `hits` pick their tier the same way:
// list[min(length - 1, tier)]). The multipliers mirror BOSS_POISE.default.hits over its first entry (8, 12, 18). Every creature,
// as the freeze's tiers cover every class; the tier lives on the per-foe mark (runtime, never saved). It calms down as the freeze's
// does (Tim, 2026-11-19): every `calm` s (great-sweep.ts SWEEP_FREEZE.classes[class].calm, by the same stagger class: ordinary
// 6 s, elite 10 s, boss 15 s; others read the ordinary row, as the freeze does) without being Encumbered drops it one tier; a proc
// starts the count again. The meter building does not.
// Two stacks (Tim, 2026-12-28; `maxStacks`): with Movement Mastery's Pull and the Mage's Hand passive (game.ts encumberStacks) the
// meter goes on filling while a foe is Encumbered once; at the threshold of its tier then (one higher: the first proc raised it)
// a second stack of `durationMs` is laid, on its own clock (`enc2`). Each stack adds `takenMul` - 1 to what it takes and takes
// 1 - `dealtMul` off its blows (two: +10% taken, -10% dealt). Each proc raises the tier; the calm-down waits until no stack is
// left. Without that build one stack, as before.
export const ENCUMBERED = { durationMs: 10000, takenMul: 1.05, dealtMul: .95, maxStacks: 2, gain: 1, dry: .5, decayDelayMs: 3000, decayPerSec: .15,
  threshold: { share: .3, min: 12, factor: { ordinary: 1, elite: .7, revenant: .5, boss: .5 } }, tiers: [1, 1.5, 2.25] };
// Severed (Tim, 2026-11-29): the Verge Cleaver's own build-up status, built as Encumbered is. Every Verge Cleaver blow (its swings,
// its arts and awakened moves) that lands fills a meter on the foe by `gainShare` of the damage it dealt (so the Might-scaled
// blow, Might Mastery included, fills it: more Might, faster); an Echo copy of a swing by `echoShare` of that; while Ember Form
// holds x`emberMul`; for `sharpen.seconds` after Lava Slash lands x`sharpen.mul` (game.ts severSharpen). At the foe's threshold
// (`threshold`: `share` of its maximum health x its class `factor` (monster-pack.ts staggerClass), never under `min`, x
// `tiers[tier]`) the ground erupts under it: one extra blow, `burst[class]` of its maximum health x Might Mastery (never more
// than `bossCap` of it on a boss or revenant, `cap` on anything else), straight to health (no hit: no on-hit effects, glyphs or Echoes). The meter empties and fills nothing
// for `busyMs` while the eruption resolves; each proc raises the foe's tier (harder next time), and every `calm` s (the freeze's
// calm by class, as Encumbered's) without a proc drops it one. With no Cleaver blow for `decayDelayMs` the meter drains
// `decayPerSec` of the threshold a second. Runtime only (the per-foe mark, as Encumbered), on frame time.
export const SEVERED = { gainShare: 1, echoShare: .5, emberMul: 1.25, sharpen: { seconds: 8, mul: 2 }, busyMs: 400,
  threshold: { share: .3, min: 12, factor: { ordinary: 1, elite: .7, revenant: .45, boss: .45 } }, tiers: [1, 1.6, 2.5, 4],
  burst: { ordinary: .15, elite: .08, revenant: .03, boss: .03 }, bossCap: .1, cap: .3, decayDelayMs: 3000, decayPerSec: .15 }; // its flash: PROC_FLASH.severed (2026-11-30; no meter)
// Casting Wind (Tim's "Second Wind": that name is taken, Light Feet's secondary form): each spell cast gives back `share` of maximum
// stamina. A cast paid in stamina under Essence Walk gives back at most `essenceShare` of what it cost, so the walk always costs.
export const CASTING_WIND = { share: .15, essenceShare: .5 };
// Echoing Cast: every `every`th spell cast repeats `delayMs` later at `share` power: its pulses and shots again, free and with no
// cooldown. The repeat is an Echo copy (no on-hit, never counted). A cast with nothing to strike (a buff) repeats nothing.
import { riptideBonus } from "./benders-gourd.js?v=r1551-200201e53095"; // the Bender's Gourd's Riptide (2026-12-08)
export const ECHOING_CAST = { every: 4, share: .5, delayMs: 400 };
// Rapid Reload: every `shots`th charged release that hits gives back `share` of maximum stamina. One counter for every charged
// release (the Carbine's charged beam, the Aether Orrery's great orb, a charged or perfect Iron Fists punch, a weapon art, the
// Quandrix Staff's slam, a charged Orbit Volley launch (`orbitFill` of its charge or a perfect one), the Triceratops' horn). A
// release counts once however many foes it strikes; taps, misses, procs and Echo copies never. At most one refund every
// `cooldownMs` (a full count waits for it); each of the three gives at most a third of the refund, and one paid in stamina never
// more than it cost, so no stamina loop gains. `ring`: releases remembered at once.
export const RAPID_RELOAD = { shots: 3, share: .2, cooldownMs: 1500, ring: 8, orbitFill: .5 };

// Power Aegis (Tim, 2026-11-19: "a parry mechanic... a just-guard. The Aegis is a good vehicle for the parry... if you perfect-parry
// an attack with the Aegis, it refunds the Aegis's cooldown so you can use it again... if you time it perfectly, you parry the move...
// your next attack(s) — for the next 2–3 seconds — are empowered... Power Aegis. It's a passive"). A Transit Lattice field passive
// (lattice-fields.ts FIELD_PASSIVES, `field:power-aegis`: nothing to learn, like Tempo). With it held, a blow that would land in
// the first `windowMs` of an Aegis (game.ts castBrawler opens the window, `aegisPerfectUntil`) is a perfect parry (game.ts
// perfectParry): the blow is turned aside as the Aegis turns every blow; a foe that struck from within `reach` tiles is staggered `stun` s (bosses,
// world beasts, revenants and elites `bossShare` of it, monster-pack.ts staggerClass; the stagger governor still holds them);
// the Aegis is ready again at once (its cooldown and any Essence Walk lockout cleared); `staminaShare` of the stamina an Essence
// Walk cast of it cost comes back; and for `buffMs` the Wayfarer is empowered: melee attacks (swings, weapon arts, the Iron
// Fists, Hammerfall and the Great Sweep) deal `bonus` more, tool shots `toolBonus` more (Tim, 2026-11-19: tool shots get some
// of it). One parry an Aegis cast: the window closes on the first. Outside the window, or without the passive, the Aegis is
// exactly as before.
// `windowMs` is forgiving on purpose (Tim, 2026-11-19: "pretty generous"; touch latency on a phone): nearly half the 1 s ward.
// A blow counts by the frame its damage lands, which is when its wind-up ends, so a wind-up that ends inside the window parries.
// The reflect (Tim, 2026-11-19: "projectiles should be reflected back. It can reflect back basically anything — roars, beams,
// basically anything... you send the damage back"; game.ts parryBlow, aegisReflect, reflectBlow). The parried blow goes back:
//   a shot (the game's hostile projectiles, and a creature's moving bolt, orb, dart or debris) turns round, gold and friendly,
//   and flies `shotSpeed` times as fast (a creature's bolt: sent back from the Wayfarer at `boltSpeed` tiles/s) at the creature
//   that loosed it (else the nearest foe within `seek` tiles), homing `shotTurn`, for `shotLife` s, dealing `reflect` times its
//   damage to the foes it meets;
//   anything else (a blow, a roar, a beam, a breath, an aura, a shockwave, a blast on a marked spot) lands on the creature that
//   made it as direct damage, `reflect` times what the blow carried, with a gold flash on it. A boss, world beast or other
//   boss-class foe (monster-pack.ts staggerClass "boss") takes at most `bossCap` of its maximum health from one reflect; the
//   stagger governor still holds its poise. A blow with no creature behind it (a trap) has nothing to go back to.
// The parried blow's riders (burn, poison, bleed, confusion, slow, stun, curses, the frenzy) are not laid on the Wayfarer.
// The reflect is the Wayfarer's own hit (Tim, 2026-11-19: "reflected damage can count as your own hit"): a turned shot or a
// sent-back bolt strikes through the same projectile hit path as her tool shots, and direct reflected damage calls game.ts landHit
// as a hit does, so it gives the frenzy blow, on-hit Echoes, the on-hit passives' counts and marks (Tempo, Sanctuary's leech),
// kill credit and everything a kill sets off. It is not melee, not a tool shot and no charged release, and it carries no glyphs
// (nothing of hers loosed it). Its damage stays `reflect` times the blow (bosses `bossCap`), never scaled again: not by her
// damage scale, glyphs, Tempo's window, Shatterpoint or the Power Aegis empowerment (passiveHit adds no bonus strike to it).
// Command grabs are never parried (`grabs`, and any ATTACK_MODULES move tagged "grab"; `stalkerGrabs`: the Stalker's ape arm;
// `seaGrabs`: the sea creatures that bite and drag): the hold takes you even inside the window, and the Aegis blocks their
// damage exactly as it always did. Reflected shots are never reflected again (a psychic wall lets them by), and reflected damage,
// and anything its on-hit effects set off, never parries anything (game.ts `_reflecting`), so nothing ping-pongs.
export const POWER_AEGIS = { windowMs: 450, reach: 4, stun: .6, bossShare: .3, staminaShare: .5, buffMs: 2500, bonus: .4, toolBonus: .2,
  reflect: 1.5, bossCap: .15, /* Tim 2026-11-19: a perfect parry is a hard manoeuvre, so the reflect is substantial (Thorned Veil gives 30% passively) */ shotSpeed: 1.6, boltSpeed: 9, shotTurn: 10, shotLife: 2.4, seek: 12,
  grabs: ["psyGrab", "spinoGrab", "stegoJaws", "apatoWrap", "apatoCloneCoil", "wormGrab"], stalkerGrabs: ["grab", "grabPull"], seaGrabs: ["bogLurker", "angler"] };
export const CAST_NODE_IDS = ["arcane-edge", "casting-wind", "pocket-time", "echoing-cast", "glyph-mine"];
const pct = (v) => `${Math.round(v * 100)}%`;
export const PASSIVE_TEXT = {
  tempo: `Every ${TEMPO.hits}th hit you land on the same foe within ${TEMPO.windowMs / 1000} s marks it: for ${TEMPO.vulnMs / 1000} s it takes ${pct(TEMPO.vuln)} more from all your damage. One mark a foe at a time.`,
  shatterpoint: `Your hits on a staggered or poise-broken foe deal ${pct(SHATTERPOINT.bonus)} more.`,
  "rapid-reload": `Every ${RAPID_RELOAD.shots}rd charged release that hits (a charged Carbine beam, the Orrery's great orb, a charged punch, a weapon art, the staff's slam, a charged Orbit Volley) gives back ${pct(RAPID_RELOAD.share)} of your stamina, at most once every ${RAPID_RELOAD.cooldownMs / 1000} s. Taps and misses do not count.`,
  "arcane-edge": `Casting a spell or using a skill empowers your next ${ARCANE_EDGE.hits} melee attacks: ${pct(ARCANE_EDGE.bonus)} more, with its element (Fire burns, Dusk weakens, Rift pulls, Ward guards you, Wind speeds you, Force staggers). The charges wait until you use them.`,
  "casting-wind": `Each spell gives back ${pct(CASTING_WIND.share)} of your stamina (under Essence Walk, never more than half what the spell cost).`,
  "pocket-time": `Each melee hit while a timed skill holds (Veil Guard, Ember Form, Quickening, Force Channel, Aerial Step, Imbue Weapon, Shadow Boxing, Essence Walk) lengthens it ${POCKET_TIME.step} s, up to ${POCKET_TIME.cap} s a use.`,
  "echoing-cast": `Every ${ECHOING_CAST.every}th spell repeats ${ECHOING_CAST.delayMs / 1000} s later at ${pct(ECHOING_CAST.share)} power, free.`,
  "power-aegis": `Cast the Aegis just as a blow lands (within ${POWER_AEGIS.windowMs / 1000} s) to parry it: Perfect! The attacker staggers (bosses and elites briefly), the Aegis is ready again at once, the blow goes back (a shot turns round and flies at its shooter; a blow, roar, beam or blast lands on its maker; it counts as your own hit), its burn, poison or slow never takes hold, and for ${POWER_AEGIS.buffMs / 1000} s your melee attacks deal ${pct(POWER_AEGIS.bonus)} more (tool shots ${pct(POWER_AEGIS.toolBonus)}). Command grabs cannot be parried. Later in the ward it blocks as always.`,
  "glyph-mine": `Each spell leaves a sigil where it lands (a spell centred on you, at your feet); it bursts on the first foe to step in, after ${GLYPH_MINE.lifeMs / 1000} s, or the moment your next spell goes off. A Rift Step leaves a mine where you stood and where you land; once your steps are spent (or ${RIFT_MINE.graceMs / 1000} s after the last) they link into inky void (2 mines a line, 3 a triangle) that wounds every foe inside for ${RIFT_MINE.voidMs / 1000} s.`,
};

// ---------------------------------------------------------------- who has what
export const castNodeOn = (save, id) => !!save?.constellation?.mods?.[id];
const fieldHeld = (save, id) => latticePassives(save).includes(`field:${id}`);
const B_TEMPO = 1, B_SHATTER = 2, B_POCKET = 4, B_EDGE = 8, B_RELOAD = 16, B_AEGIS = 32, B_FOUND = 64;
function state(game) {
  let S = game._hcp;
  if (!S) {
    const n = RAPID_RELOAD.ring;
    const k = RIFT_MINE.max;
    S = game._hcp = { maskAt: NaN, maskSave: null, mask: 0, pocketAt: -Infinity, pocketSpells: {}, edge: { n: 0, el: null, at: -Infinity, riding: false },
      casts: 0, echoDue: false, windDue: 0, mines: [], encLive: false, encSeen: false, sevSeen: false,
      rift: { n: 0, xs: new Array(k).fill(0), ys: new Array(k).fill(0), left: 0, where: "" },
      void: { on: false, n: 0, xs: new Array(k).fill(0), ys: new Array(k).fill(0), left: 0, tick: 0, dmg: 0, where: "" }, rr: { next: 1, ids: new Array(n).fill(0), cost: new Array(n).fill(0), counted: new Array(n).fill(0), n: 0, paid: [0, 0, 0], readyAt: -Infinity, last: 0 } };
  }
  return S;
}
function mask(game, now) {
  const S = state(game);
  if (S.maskAt === now && S.maskSave === game.save) return S.mask;
  const s = game.save; let m = 0;
  if (fieldHeld(s, "tempo")) m |= B_TEMPO; if (fieldHeld(s, "shatterpoint")) m |= B_SHATTER; if (fieldHeld(s, "rapid-reload")) m |= B_RELOAD; if (fieldHeld(s, "power-aegis")) m |= B_AEGIS;
  if (castNodeOn(s, "pocket-time")) m |= B_POCKET; if (castNodeOn(s, "arcane-edge")) m |= B_EDGE;
  if (arcanaHas(s, "passive:found-you")) m |= B_FOUND; // lore.ts ARCANA_UNLOCKS: earned once, at the Hiders of Pinfold Lane's end
  S.maskAt = now; S.maskSave = s; S.mask = m; return m;
}
export const rapidReloadOn = (save) => fieldHeld(save, "rapid-reload");
export const powerAegisOn = (save) => fieldHeld(save, "power-aegis");
// Power Aegis's empowerment: ms left (0 when none, or without the passive).
export const powerAegisLeft = (game, now) => { const u = Number(game?.powerAegisUntil) || 0; return u > now && powerAegisOn(game.save) ? u - now : 0; };

// ---------------------------------------------------------------- per-foe marks (runtime only)
const MARK = Symbol("hitCastMark");
function mark(e) {
  let r = e[MARK];
  if (!r) { r = { found: false, n: 0, start: -Infinity, last: -Infinity, vuln: -Infinity, weak: -Infinity, pull: 0, idle: 0, enc: 0, enc2: 0, th: 0, tier: 0, calm: 0, cls: null, told: false, sev: 0, sevTh: 0, sevIdle: 0, sevTier: 0, sevCalm: 0, sevBusy: 0, sevCls: null }; Object.defineProperty(e, MARK, { value: r, writable: true, configurable: true, enumerable: false }); }
  return r;
}
export const passiveMarkOf = (e) => e?.[MARK] || null;
// Encumbered's stacks on a mark (0, 1 or 2: ENCUMBERED.maxStacks), the multiple it takes and the multiple its blows deal.
const encN = (r) => (r.enc > 0 ? 1 : 0) + (r.enc2 > 0 ? 1 : 0);
const encTaken = (r) => 1 + (ENCUMBERED.takenMul - 1) * encN(r);
export const encumberedStacks = (e) => { const r = e?.[MARK]; return r ? encN(r) : 0; };
export const vulnerableUntil = (e) => Math.max(0, Number(e?.[MARK]?.vuln) || 0);
// The damage multiple a foe takes now (Tempo's window), and the multiple a foe's blows deal (Arcane Edge's Dusk weaken).
// Fracture (Void Rounds, boss-forge.ts fractureFoe): the share more a Fractured foe takes, its cracks times what each lets through
// (`per`, set on the mark when laid, so no table is read here); 0 when the window has closed.
export const fractureTaken = (e, now) => { const m = e?.fracture; return m && m.until > now && m.n > 0 && m.per > 0 ? m.n * m.per : 0; };
export const vulnScale = (e, now) => { const r = e?.[MARK], g = (1 + fractureTaken(e, now)) * gasTakenScale(e, now) * asceticTakenScale(e, now) * queenEtchScale(e, now) * (e?.whaleTaken > 1 ? e.whaleTaken : 1) * (e?.foldTaken != null && Number.isFinite(e.foldTaken) ? e.foldTaken : 1); /* the Unfolder: shut nothing, open its core exposed (unfolder.ts UNFOLDER.taken) */ /* Thunderbelly low or sagging: its belly and torn gasbag exposed (sky-whale.ts SKY_WHALE_POWER.exposed) */ /* the Ascetic's Headdress (ascetic-headdress.ts) */ return !r ? g : (r.vuln > now ? 1 + TEMPO.vuln : 1) * encTaken(r) * g; }; // Tempo's window; Encumbered; Plague Mines' gas (plague-mines.ts PLAGUE_GAS.taken)
// A blow that is no new hit (an Echo copy, a shard, an afterimage, an Orrery pulse) takes every damage-taken multiple a hit takes:
// Tempo's window, Encumbered and Plague Mines' gas (Tim, 2026-11-29: Echo casts keep the Encumbered damage, and Tempo's mark raises
// "all your damage"). It counts toward nothing (not Tempo's hits): only a real hit builds a mark.
export const echoTakenScale = vulnScale;
export const weakenScale = (e, now) => { const r = e?.[MARK]; return r && r.weak > now ? 1 - ARCANE_EDGE.dusk.share : 1; };
// Encumbered: s left (0 when not), the meter's fill 0..1, and the multiple a foe's blows deal now.
export const encumberedLeft = (e) => { const r = e?.[MARK]; return r ? Math.max(r.enc > 0 ? r.enc : 0, r.enc2 > 0 ? r.enc2 : 0) : 0; };
export const pullMeterOf = (e) => { const r = e?.[MARK]; return r && r.pull > 0 && r.th > 0 ? Math.min(1, r.pull / r.th) : 0; };
export const foeDealtScale = (e) => { const r = e?.[MARK]; return (r ? 1 - (1 - ENCUMBERED.dealtMul) * encN(r) : 1) * asceticDealtScale(e) * lemurArmScale(e); }; // Encumbered; Tainted Ground (ascetic-headdress.ts)
export const encumberedAny = (game) => !!game?._hcp?.encLive;
// Tim (2026-11-29): a boss or world beast whose poise is broken (monster-pack.ts bossPoise and the Gloomvast's reel set `poiseBreak`
// 1..0 while it is down; the Gate Revenant's own break runs `gateBroken`) counts as staggered too.
export const staggered = (e) => (Number(e?.bhv?.stagger) || 0) > 0 || (Number(e?.hitStun) || 0) >= SHATTERPOINT.stun || (Number(e?.poiseBreak) || 0) > 0 || (Number(e?.gateBroken) || 0) > 0;

// Arcane Edge's Wind: move faster for a while (read by game.ts characterStats, which knows only the save).
const WIND = new WeakMap();
export const edgeMoveBonus = (save) => (WIND.get(save) || 0) > 0 ? ARCANE_EDGE.wind.move : 0;

// Extra damage straight to health: the Wayfarer's, never a hit.
function strike(game, e, amount) {
  const n = Math.round(amount); if (!(n >= 1) || e.dead || !(e.hp > 0)) return 0;
  const before = e.hp; e.hp -= n; e.hitFlash = .18;
  game.astralPlayerHit?.(e, Math.max(0, before - Math.max(0, e.hp)));
  if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
  return n;
}

// ---------------------------------------------------------------- melee or not (one rule)
// Tim, 2026-11-19: "whatever melee damage buffs, they should also work with the tools that do melee damage." The one line between
// melee and the rest, for every melee-scoped buff that reads the hit (Arcane Edge, Pocket Time, Power Aegis's melee share, Ember
// Skin's burn and a Tesseract's melee heal: game.ts landHit). Melee: a weapon swing ("melee"), a weapon art and the Shadow Clone's
// swing (`melee: true`; Tim, 2026-11-19: the clone's swing gets what hers gets; one in the same attack rides her charge), and
// every brawler blow (`brawler: true`): the Iron Fists' punches and kicks, Hammerfall (and its clap), the Great Sweep, the brawler
// spells' blows and the Triceratops' landing slam. Never melee: a tool's shot (the Blunderbuss's pellets, the Needle Caster, the
// Rift Bombard, the Spark Coil, the Lumen Spindle, the Carbine, the Orrery, the Mirage blades, the Quandrix Staff's hand), a spell
// pulse, a proc or a reflect. The stat side (the skills' melee bonus and reach) follows the same line: constellation.ts SKILL_MELEE.
export const MELEE_FLAGS = ["melee", "brawler"];
export function isMeleeSource(src) {
  if (src === "melee") return true;
  if (!src || typeof src !== "object" || src.aegisReflected === true) return false;
  for (let i = 0; i < MELEE_FLAGS.length; i++) if (src[MELEE_FLAGS[i]] === true) return true;
  return false;
}

// ---------------------------------------------------------------- the hit (game.ts landHit)
// `src`: "melee" (a swing or a weapon art), or the shot or effect that struck (`brawler` effects are melee: punches, Hammerfall,
// the Great Sweep; `rr`: the charged release it belongs to), or null.
export function passiveHit(game, e, actual, now, src = null) {
  if (!e || !(actual > 0) || !Number.isFinite(now)) return;
  const m = mask(game, now), r0 = e[MARK], vuln = !!r0 && r0.vuln > now, enc = r0 ? encN(r0) : 0, gas = plagued(e, now), asc = asceticTakenScale(e, now) - 1, frac = fractureTaken(e, now);
  const shk = src && typeof src === "object" && src.cloudfront === true ? 0 : takeShock(e, now); // the Cloudfront's Shock (cloudfront.ts): the next hit not a cloud's takes it
  const ripOn = (Number(game.gourdRiptideUntil) || 0) > now; // the Bender's Gourd's Riptide (benders-gourd.ts riptideBonus)
  const hunt = greatbowMarkBonus(game, e, src); // the Greatbow's Hunter's Mark: a ranged blow (a shot, a tool's) not the bow's own (those carry it already)
  if (!m && !vuln && !enc && !gas && !(asc > 0) && !(shk > 0) && !ripOn && !(hunt > 0) && !(frac > 0)) return;
  const reflected = !!src && typeof src === "object" && src.aegisReflected === true; // Power Aegis: a blow sent back (game.ts reflectBlow, turnShot)
  const S = state(game), melee = isMeleeSource(src); // a reflect is never melee (game.ts REFLECT_HIT)
  let bonus = (vuln ? TEMPO.vuln : 0) + (enc ? (ENCUMBERED.takenMul - 1) * enc : 0) + (gas ? PLAGUE_GAS.taken : 0) + (asc > 0 ? asc : 0) + shk + hunt + frac; /* Fracture (Void Rounds) */ // the Ascetic's Headdress: its passive and Tainted Ground // Tempo's window; Encumbered; Plague Mines' gas
  if (m & B_SHATTER && staggered(e)) bonus += SHATTERPOINT.bonus;
  if (m & B_FOUND && !reflected) { const r = mark(e); if (!r.found) { r.found = true; bonus += ARCANA_PASSIVES["found-you"].bonus; } } // Found You: the first hit you land on each foe
  if (m & B_EDGE && melee) bonus += edgeHit(game, S, e, now, actual);
  { const tool = !!src && typeof src === "object" && src.glyphHost === "tool" && !melee; // Power Aegis and the gourd's Riptide: the larger applies, never both
    const aegis = m & B_AEGIS && (Number(game.powerAegisUntil) || 0) > now ? (melee ? POWER_AEGIS.bonus : tool ? POWER_AEGIS.toolBonus : 0) : 0;
    bonus += Math.max(aegis, ripOn ? riptideBonus(game, now, melee, tool) : 0); }
  if (bonus > 0 && !reflected) strike(game, e, actual * bonus); // a Power Aegis reflect deals its own amount only (no double dip)
  if (m & B_TEMPO && !e.dead) tempoCount(e, now, relicStatusDuration(game.save)); // the Timemaster's Garb (relic-armor.ts): the window runs longer
  if (m & B_POCKET && melee) pocket(game, S, now);
  if (m & B_RELOAD && src && typeof src === "object" && src.rr > 0) reloadCount(S, src.rr);
}
function tempoCount(e, now, stretch = 1) {
  const T = TEMPO, r = mark(e);
  if (r.vuln > now || now - r.last < T.gapMs) return;
  r.last = now;
  if (r.n === 0 || now - r.start > T.windowMs) { r.start = now; r.n = 0; }
  if (++r.n >= T.hits) { r.n = 0; r.start = -Infinity; r.vuln = now + T.vulnMs * stretch; }
}
const POCKET_SPELLS = Object.entries(POCKET_TIME.spells);
function pocket(game, S, now) {
  const P = POCKET_TIME; if (now - S.pocketAt < P.gapMs) return; S.pocketAt = now;
  for (let i = 0; i < 2; i++) { const a = liveSkill(game.save, i); // each running skill, either slot (Double Major), on its own cap
    if (a) { const had = Number(a.pocket) || 0, add = Math.min(P.step, Math.max(0, P.cap - had)); if (add > 0) { a.remaining += add; a.pocket = had + add; } } }
  for (let i = 0; i < POCKET_SPELLS.length; i++) {
    const field = POCKET_SPELLS[i][1], until = Number(game[field]) || 0; if (!(until > now)) continue;
    const q = S.pocketSpells[field] ||= { until: -1, added: 0 };
    if (q.until !== until) q.added = 0; // a new casting
    const add = Math.min(P.step, Math.max(0, P.cap - q.added));
    if (add > 0) { game[field] = until + add * 1000; q.added += add; }
    q.until = game[field];
  }
}
function edgeHit(game, S, e, now, actual) {
  const A = ARCANE_EDGE, E = S.edge;
  if (!(E.riding && now - E.at < A.gapMs)) { // a new attack takes a charge; the rest of that attack's foes ride on it
    if (!(E.n > 0)) { E.riding = false; return 0; }
    E.n--; E.at = now; E.riding = true;
  }
  edgeTouch(game, e, E.el, now, actual);
  return A.bonus;
}
function edgeTouch(game, e, el, now, actual = 0) {
  const A = ARCANE_EDGE, p = game.player, big = !!(e.boss || e.eliteId || e.worldBeast);
  if (el === "fire") { const b = e.glyphBurn, dps = A.fire.dps + Math.round((game.save.level || 1) * A.fire.perLevel); e.glyphBurn = { until: Math.max(b?.until || 0, now + A.fire.ms), dps: Math.max(b?.dps || 0, dps), tick: b?.tick || 0 }; }
  else if (el === "dusk") mark(e).weak = now + A.dusk.ms * relicStatusDuration(game.save); // the Timemaster's Garb (relic-armor.ts)
  else if (el === "rift" && !e.dead) {
    if (actual > 0) game.pullBuild?.(e, actual, now); // Encumbered: the pull's hit counts, the foe held or not
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy), step = Math.min(A.rift.pull, d - A.rift.keep);
    if (!big && step > 0) game.glyphWorld?.(now)?.nudge(e, dx / d * step, dy / d * step);
  }
  else if (el === "ward") game.guardRemaining = Math.max(Number(game.guardRemaining) || 0, A.ward.guard);
  else if (el === "wind") WIND.set(game.save, A.wind.seconds);
  else if (el === "force") e.hitStun = Math.max(e.hitStun || 0, big ? A.force.stun * A.force.bossShare : A.force.stun);
}

// ---------------------------------------------------------------- the cast (echoes.ts echoEvent "spell")
// `attr`: the spell's element. `essence`: the stamina the cast costs under Essence Walk (0: it is free).
// Arcane Edge armed: `hits` charges with element `attr` (a spell's or a skill's). True when it armed. Allocates nothing.
export function edgeArm(game, attr) {
  if (!attr || !castNodeOn(game?.save, "arcane-edge")) return false;
  const E = state(game).edge; E.n = ARCANE_EDGE.hits; E.el = attr; E.riding = false; E.at = -Infinity;
  return true;
}
// Arcane Edge: charges left and their element (for views and tests).
export const edgeCharges = (game) => { const E = game?._hcp?.edge; return E && E.n > 0 ? { n: E.n, el: E.el } : null; };
// `at` (Tim, 2026-12-12): where a placed or targeted spell lands (its effect's centre: castSpellEffect's x/y, Kneecapper's
// landing); null for a spell centred on her or with no landing point. Glyph Mine's sigil goes there when it is ground she
// could stand on (glyphWorld canStand: open, no chasm, water or lava), else at her feet, as before.
export function passiveCast(game, now, attr = null, essence = 0, at = null) {
  const s = game.save, S = state(game), p = game.player;
  edgeArm(game, attr);
  if (castNodeOn(s, "glyph-mine")) {
    const G = GLYPH_MINE, list = S.mines, where = game.areaId?.() ?? "";
    // Recast (Tim, 2026-12-02): every sigil already lying here bursts now; one left elsewhere is the frame's to drop.
    for (let i = 0; i < list.length; i++) if (list[i].where === where) { const m = list[i]; list.splice(i--, 1); burstGlyphMine(game, m, now); }
    if (list.length >= G.max) list.shift();
    const ax = Number(at?.x), ay = Number(at?.y), there = Number.isFinite(ax) && Number.isFinite(ay) && !!game.glyphWorld?.(now)?.canStand?.(ax - .5, ay - .45);
    list.push({ x: there ? ax : p.x + .5, y: there ? ay : p.y + .45, born: now, until: now + G.lifeMs, where });
  }
  if (castNodeOn(s, "casting-wind") && p.hp > 0) {
    const C = CASTING_WIND, max = Number(s.maxStamina) || 0, want = max * C.share;
    if (essence > 0) S.windDue = Math.min(want, essence * C.essenceShare); // given back once the cost is paid (settleCastWind)
    else p.stamina = Math.min(max, (Number(p.stamina) || 0) + want);
  }
  if (castNodeOn(s, "echoing-cast") && ++S.casts >= ECHOING_CAST.every) { S.casts = 0; S.echoDue = true; }
}
// Essence Walk's cast, after its stamina is spent (true) or refused (false).
export function settleCastWind(game, paid) {
  const S = state(game), due = S.windDue; S.windDue = 0;
  if (paid && due > 0 && game.player.hp > 0) game.player.stamina = Math.min(Number(game.save.maxStamina) || 0, (Number(game.player.stamina) || 0) + due);
}
// The cast's repeat (game.ts castSpell, after a cast that went off): copies of the pulses and shots it made, `delayMs` later.
export function echoingRecast(game, fromEffects, fromShots, now) {
  const S = state(game); if (!S.echoDue) return 0; S.echoDue = false;
  const E = ECHOING_CAST, share = (v) => Math.max(1, Math.round((Number(v) || 0) * E.share));
  if (game.orbit && !game.orbit.flight) { game.orbit.recast = true; return 1; } // Orbit Volley gathered: its burst repeats
  let n = 0; const fx = game.effects || [], shots = game.projectiles || [], fxEnd = fx.length, shotEnd = shots.length;
  for (let i = Math.max(0, fromEffects); i < fxEnd; i++) { const f = fx[i]; if (!f || f.hostile || f.echo || !(f.damage > 0)) continue;
    fx.push({ ...f, id: `${f.id}-recast`, hits: {}, delay: (Number(f.delay) || 0) + E.delayMs / 1000, damage: share(f.damage), echo: true, recast: true }); n++; }
  for (let i = Math.max(0, fromShots); i < shotEnd; i++) { const q = shots[i]; if (!q || q.hostile || q.echo || !(q.damage > 0)) continue;
    (game.glyphTimers ||= []).push({ at: now + E.delayMs, kind: "shot", shot: { ...q, id: `${q.id}-recast`, hits: {}, damage: share(q.damage), echo: true, recast: true, rr: 0 } }); n++; }
  return n;
}
// Orbit Volley's burst repeated (game.ts tickOrbit).
export function recastBurst(burst) { const E = ECHOING_CAST; return { ...burst, id: `${burst.id}-recast`, hits: {}, delay: E.delayMs / 1000, damage: Math.max(1, Math.round(burst.damage * E.share)), echo: true, recast: true, rr: 0 }; }
export const glyphMinesOf = (game) => game?._hcp?.mines || [];
// A sigil's burst (a proc through glyphWorld, never a hit): its timer, a foe stepping in, or the next cast in the same place.
function burstGlyphMine(game, m, now) {
  const G = GLYPH_MINE, dmg = Math.max(1, Math.round((typeof game.spellPower === "function" ? Number(game.spellPower({ damage: G.power })) || G.power : G.power) * G.share));
  game.glyphWorld?.(now)?.blast(m.x, m.y, G.radius, dmg);
}

// ---------------------------------------------------------------- Glyph Mine × Rift Step (RIFT_MINE)
// A Rift Step taken (constellation.ts riftCommit): `from` and `to` are the Wayfarer's positions (top-left, as p.x/p.y) before and
// after; `charges`: Rift Step charges left. Nothing without Glyph Mine.
function riftPush(R, x, y) {
  const k = RIFT_MINE.max;
  if (R.n >= k) { for (let i = 1; i < k; i++) { R.xs[i - 1] = R.xs[i]; R.ys[i - 1] = R.ys[i]; } R.n = k - 1; } // the oldest gives way
  R.xs[R.n] = x; R.ys[R.n] = y; R.n++;
}
export function riftStepMine(game, from, to, charges, now) {
  if (!castNodeOn(game.save, "glyph-mine") || !from || !to) return false;
  const fx = Number(from.x) + .5, fy = Number(from.y) + .45, tx = Number(to.x) + .5, ty = Number(to.y) + .45;
  if (![fx, fy, tx, ty].every(Number.isFinite)) return false;
  const S = state(game), R = S.rift, where = game.areaId?.() ?? "";
  if (R.n > 0 && R.where !== where) R.n = 0; // mines left in another place are gone
  if (!(R.n > 0 && Math.hypot(R.xs[R.n - 1] - fx, R.ys[R.n - 1] - fy) <= RIFT_MINE.join)) riftPush(R, fx, fy); // a step from the last landing adds only where it lands
  riftPush(R, tx, ty);
  R.where = where; R.left = RIFT_MINE.graceMs / 1000;
  if (!(Number(charges) >= 1)) riftLink(game, now); // every charge spent: they link now
  return true;
}
// The pending mines link into the void (two or three of them); a lone mine fades.
function riftLink(game, now) {
  const S = state(game), R = S.rift, V = S.void, n = R.n; R.n = 0; R.left = 0;
  if (n < 2) return false;
  const power = typeof game.spellPower === "function" ? Number(game.spellPower({ damage: GLYPH_MINE.power })) || GLYPH_MINE.power : GLYPH_MINE.power;
  for (let i = 0; i < n; i++) { V.xs[i] = R.xs[i]; V.ys[i] = R.ys[i]; }
  V.n = n; V.on = true; V.left = RIFT_MINE.voidMs / 1000 * relicStatusDuration(game.save) /* the Timemaster's Garb: once, as it is laid */; V.tick = 0; V.where = R.where; V.dmg = Math.max(1, Math.round(power * RIFT_MINE.tickShare * (n === 2 ? RIFT_MINE.lineScale : 1))); // one at a time: the old one gives way
  return true;
}
// Distance from (px, py) to the segment a–b.
function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}
// Whether a point (a foe's middle, with `pad` for a big body) lies in the void `V`.
export function inRiftVoid(V, px, py, pad = 0) {
  if (!V?.on || !(V.n >= 2)) return false;
  const w = RIFT_MINE.halfWidth + Math.max(0, pad), x = V.xs, y = V.ys;
  if (V.n === 2) return segDist(px, py, x[0], y[0], x[1], y[1]) <= w;
  const d1 = (px - x[1]) * (y[0] - y[1]) - (x[0] - x[1]) * (py - y[1]), d2 = (px - x[2]) * (y[1] - y[2]) - (x[1] - x[2]) * (py - y[2]), d3 = (px - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (py - y[0]);
  if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true; // inside (or on) the triangle
  return segDist(px, py, x[0], y[0], x[1], y[1]) <= w || segDist(px, py, x[1], y[1], x[2], y[2]) <= w || segDist(px, py, x[2], y[2], x[0], y[0]) <= w;
}
// For the views: the pending rift mines ({ n, xs, ys }) and the void (or null).
export const riftMinesOf = (game) => game?._hcp?.rift || null;
export const riftVoidOf = (game) => game?._hcp?.void?.on ? game._hcp.void : null;
function tickRift(game, S, dt, now) {
  const R = S.rift, V = S.void, where = game.areaId?.() ?? "";
  if (R.n > 0) { if (R.where !== where) { R.n = 0; R.left = 0; } else if ((R.left -= dt) <= 0) riftLink(game, now); }
  if (!V.on) return;
  if (V.where !== where) { V.on = false; return; }
  V.left -= dt; V.tick += dt;
  const T = RIFT_MINE.tickMs / 1000;
  if (V.tick >= T) {
    V.tick -= T * Math.floor(V.tick / T); // one strike a tick however long the frame (never a burst of catch-up strikes)
    const list = game.enemies || []; let world = null;
    for (let i = 0; i < list.length; i++) {
      const e = list[i]; if (e.dead || e.untargetable || unharmablePerson(e) || !(e.hp > 0)) continue;
      if (!inRiftVoid(V, e.x + .5, e.y + .45, (Number(e.bodyRadius) || .38) - .38)) continue;
      (world ||= game.glyphWorld?.(now))?.damage(e, V.dmg * relicStatusDamage(game.save)); // the Timemaster's Garb: a damage over time
    }
  }
  if (V.left <= 0) V.on = false;
}

// ---------------------------------------------------------------- Encumbered (ENCUMBERED)
// The threshold of foe `e` of stagger class `cls` (monster-pack.ts staggerClass: "boss", "revenant", "elite" or null).
// `tier`: procs it has had (the creature's Encumbered tier; ENCUMBERED.tiers, the last entry from the third on).
export const encumberTierScale = (tier = 0) => { const L = ENCUMBERED.tiers, k = Math.max(0, Math.floor(Number(tier) || 0)); return L[Math.min(L.length - 1, k)]; };
export function encumberThreshold(e, cls = null, tier = 0) {
  const T = ENCUMBERED.threshold, max = Number(e?.maxHp) || Number(e?.hp) || 0, f = T.factor[cls || "ordinary"] ?? 1;
  return Math.max(T.min, max * T.share * f) * encumberTierScale(tier);
}
// The creature's Encumbered tier now (0 before its first proc).
export const encumberTierOf = (e) => e?.[MARK]?.tier || 0;
// Damage a pull dealt to `e` (or a pull's worth, for one with no damage): fills its meter; true when it becomes Encumbered.
export function pullBuild(game, e, amount, now, cls = null) {
  if (!e || e.dead || unharmablePerson(e) || !(amount > 0) || !Number.isFinite(amount)) return false;
  const E = ENCUMBERED, r = mark(e), cap = Math.max(1, Math.min(E.maxStacks, Math.floor(Number(game.encumberStacks?.(now)) || 1)));
  if (encN(r) >= cap) return false; // no build-up while Encumbered (its stacks full)
  const th = encumberThreshold(e, cls, r.tier);
  const S = state(game); r.th = th; r.cls = cls; r.pull += amount * E.gain; r.idle = 0; S.encLive = S.encSeen = true;
  if (r.pull < th) return false;
  procFlash(game, e, "encumbered"); // PROC_FLASH: the blue splash, once, as it becomes Encumbered
  const dur = E.durationMs / 1000 * relicStatusDuration(game.save) /* relic-armor.ts: the Timemaster's Garb */; r.pull = 0; if (r.enc > 0) r.enc2 = dur; else r.enc = dur; r.tier = Math.min(E.tiers.length - 1, r.tier + 1); r.calm = 0; // the next proc needs more (the tier stops at the last entry)
  if (!r.told && (cls === "boss" || cls === "revenant")) { r.told = true; game.message = `${e.name || "Your foe"} is Encumbered: for ${E.durationMs / 1000} s it takes ${pct(E.takenMul - 1)} more and deals ${pct(1 - E.dealtMul)} less.`; }
  return true;
}
function tickEncumbered(game, S, dt) {
  const E = ENCUMBERED, list = game.enemies || [], wait = E.decayDelayMs / 1000; let live = false;
  for (let i = 0; i < list.length; i++) {
    const r = list[i]?.[MARK]; if (!r) continue;
    if (r.enc2 > 0) { r.enc2 = Math.max(0, r.enc2 - dt); live = true; } // the second stack's own clock
    if (r.enc > 0) { r.enc = Math.max(0, r.enc - dt); live = true; }
    else if (r.enc2 > 0) { /* one stack left: no calm-down yet */ }
    else if (r.tier > 0 && (r.calm += dt) >= freezeRow(r.cls).calm) { r.tier--; r.calm = 0; } // the calm-down, one tier at a time (as the freeze's)
    if (r.pull > 0) { r.idle += dt; if (r.idle >= wait) r.pull = Math.max(0, r.pull - r.th * E.decayPerSec * dt); live = true; }
  }
  S.encLive = live; // read by encumberedAny (a foe's shots); the pass itself goes on every frame once any meter has filled (`encSeen`),
  // so a marked foe met again after leaving the place picks up where its clock stopped
}

// ---------------------------------------------------------------- the proc flashes (PROC_FLASH)
// Tim, 2026-11-30: no Severed meter; instead, the moment a foe becomes Severed a short, distinctly RED eruption flares round it
// (sharp shards thrown up and out, a hot core: not the orange lava eruptions of Lava Slash and Fissure), and the moment a foe
// becomes Encumbered a BLUE splash rings out round it (a ring and droplets). Presentation only: one flash a proc, from a fixed pool
// of `pool` made once per game (the oldest gives way), on the runtime hit-cast state (game._hcp), never saved; each follows its foe
// for `life` s. Reduced motion or safe mode: a brief tint disc of the same colour, no shards, rings or droplets. Both views:
// drawProcFlashes runs in combat-visuals.ts drawRangedEffects, which Close View draws on its floor.
export const PROC_FLASH = Object.freeze({ pool: 8,
  severed: Object.freeze({ life: .5, radius: 1.15, shards: 9, core: "#ff1e1e", edge: "#ff7a6a", dark: "#5a0006", tint: "#ff1e1e" }),
  encumbered: Object.freeze({ life: .55, radius: 1.2, drops: 8, ring: "#1f6bff", light: "#5fb0ff", tint: "#2f7dff" }) });
const newFlash = () => ({ life: 0, max: 1, kind: "", foe: null, x: 0, y: 0, r: 1, seed: 0 });
function procFlash(game, e, kind) {
  const P = PROC_FLASH[kind]; if (!P || !e) return null; const S = state(game), L = (S.flashes ||= Array.from({ length: PROC_FLASH.pool }, newFlash));
  let slot = L[0]; for (const f of L) { if (!(f.life > 0)) { slot = f; break; } if (f.life < slot.life) slot = f; }
  const body = Math.max(.28, Number(e.bodyRadius) || .38);
  slot.life = P.life; slot.max = P.life; slot.kind = kind; slot.foe = e; slot.x = e.x + .5; slot.y = e.y + .45; slot.r = P.radius * (body / .38); slot.seed = (S.flashSeed = ((S.flashSeed || 0) + 1) % 1024);
  return slot;
}
// The live flashes (tests and the Proving Ground); the pool itself, never a copy.
export const procFlashes = (game) => game?._hcp?.flashes || null;
export function drawProcFlashes(ctx, game, toScreen, s) {
  const L = game?._hcp?.flashes; if (!L) return;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  for (const f of L) {
    if (!(f.life > 0)) continue; const e = f.foe; if (e && !e.dead) { f.x = e.x + .5; f.y = e.y + .45; }
    const P = PROC_FLASH[f.kind]; if (!P) continue; const [x, y] = toScreen(f), k = 1 - f.life / f.max, fade = 1 - k, R = f.r * s;
    if (still) { ctx.globalAlpha = .35 * fade; ctx.fillStyle = P.tint; ctx.beginPath(); ctx.arc(x, y, R * .9, 0, 7); ctx.fill(); ctx.globalAlpha = 1; continue; }
    if (f.kind === "severed") {
      const grow = .35 + .65 * Math.min(1, k * 2.4); // it bursts out fast, then fades
      ctx.globalAlpha = .45 * fade; ctx.fillStyle = P.dark; ctx.beginPath(); ctx.arc(x, y, R * grow, 0, 7); ctx.fill();
      ctx.globalAlpha = .85 * fade; ctx.fillStyle = P.core; ctx.beginPath(); ctx.arc(x, y, R * .45 * grow, 0, 7); ctx.fill();
      ctx.strokeStyle = P.edge; ctx.lineWidth = Math.max(2, s * .07); ctx.lineCap = "round"; ctx.beginPath();
      for (let i = 0; i < P.shards; i++) { const a = (i + (f.seed % 7) * .13) * Math.PI * 2 / P.shards, r0 = R * .3 * grow, r1 = R * (.75 + .35 * ((i * 37 + f.seed) % 5) / 4) * grow; ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 - R * .15 * k); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 - R * .5 * k); }
      ctx.stroke(); ctx.globalAlpha = .9 * fade; ctx.strokeStyle = P.core; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.arc(x, y, R * grow, 0, 7); ctx.stroke();
    } else {
      const ring = .4 + .8 * k;
      ctx.globalAlpha = .42 * fade; ctx.fillStyle = P.ring; ctx.beginPath(); ctx.arc(x, y, R * ring * .8, 0, 7); ctx.fill();
      ctx.globalAlpha = .95 * fade; ctx.strokeStyle = P.light; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.arc(x, y, R * ring, 0, 7); ctx.stroke();
      ctx.strokeStyle = P.ring; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.arc(x, y, R * ring * .7, 0, 7); ctx.stroke();
      ctx.fillStyle = P.light; ctx.beginPath();
      for (let i = 0; i < P.drops; i++) { const a = (i + .5) * Math.PI * 2 / P.drops, d = R * (.5 + .7 * k), lift = R * .6 * Math.sin(Math.PI * Math.min(1, k * 1.2)), dx = x + Math.cos(a) * d, dy = y + Math.sin(a) * d * .7 - lift, rr = Math.max(2, s * .09 * fade); ctx.moveTo(dx + rr, dy); ctx.arc(dx, dy, rr, 0, 7); }
      ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.lineCap = "butt";
  }
}

// ---------------------------------------------------------------- the overhead marks (FOE_MARKS)
// Tim, 2026-11-30: "put different markers on top of the enemies' heads so I know they're marked". While a foe carries one of the
// Wayfarer's marks, a row of small icons floats over it (over its health bar in Standard View; over its head in Close View), one
// an active mark, in `order`, at most `cap` (the later ones give way). Each icon is a dark disc with its own colour AND its own
// shape (never colour alone), and a thin ring in that colour that runs down as the mark's time runs out:
//   tempo       Tempo's window (+25% taken): a gold metronome (a triangle, its needle ticking; still under Reduced Motion)
//   gas         Plague Mines' gas (+15% taken): a sickly green droplet (the ring stays full while it stands in gas)
//   encumbered  Encumbered (+5% taken, 10 s): a blue weight (a block with its handle)
//   dusk        Arcane Edge's Dusk weaken (its blows deal less): a violet crescent
//   cripple     Cripple's stacks: a red ringed disc with the stack count (Close View only: Standard View keeps its badge beside the foe)
// Presentation only: read from the marks themselves each frame (never saved, nothing new on the foe); one fixed row record
// (FOE_MARK_ROW) reused for every foe, so a frame allocates nothing. Options → Accessibility → Status markers turns them off.
export const FOE_MARKS = Object.freeze({
  cap: 4, // icons over one foe at most
  order: Object.freeze(["tempo", "gas", "encumbered", "dusk", "cripple"]),
  std: Object.freeze({ size: .17, min: 6, max: 9, lift: 3, label: .3 }), // Standard View: icon radius `size` of a tile (px clamp), `lift` px over the health bar
  // (over a named foe's label: `label` of a tile over where the label sits)
  close: Object.freeze({ size: .14, min: 6, max: 10, lift: 3, label: .32 }), // Close View: `size` of a tile at the foe's depth, `lift` px over the lock pip's place
  // (a named foe: `label` of a tile at its depth higher, over its label)
  gap: .35, // between icons, a share of the radius
  back: "rgba(10,8,14,.8)", ring: "rgba(255,255,255,.16)",
  tempo: Object.freeze({ color: "#ffc93a", ink: "#4a3000", swing: .55, hz: 2 }), // the needle's swing (rad) and beats a second
  gas: Object.freeze({ color: "#9be35a", ink: "#1d3a0c" }),
  encumbered: Object.freeze({ color: "#4f9dff", ink: "#0b2350" }),
  dusk: Object.freeze({ color: "#b886ff", ink: "#26103f" }),
  cripple: Object.freeze({ color: "#ff5a5a", ink: "#fff1f1" }),
});
const MARK_KINDS = FOE_MARKS.order.length;
// The one row record: `n` icons, each `kind` (an index into FOE_MARKS.order) and `left` (the share of its time left, 0..1);
// `count` Cripple's stacks. Filled by foeMarksOf, drawn by drawFoeMarks.
export const FOE_MARK_ROW = { n: 0, kind: new Uint8Array(MARK_KINDS), left: new Float32Array(MARK_KINDS), count: 0 };
const clamp01 = (v) => (v > 1 ? 1 : v > 0 ? v : 0);
function rowAdd(row, k, left) { if (row.n >= FOE_MARKS.cap) return; row.kind[row.n] = k; row.left[row.n] = clamp01(left); row.n++; }
// The marks `e` carries at `now`, in order and capped, into `row`; returns how many. `cripple` false leaves Cripple out.
export function foeMarksOf(e, now, row = FOE_MARK_ROW, cripple = true) {
  row.n = 0; row.count = 0;
  if (!e || e.dead || !Number.isFinite(now)) return 0;
  const r = e[MARK];
  if (r && r.vuln > now) rowAdd(row, 0, (r.vuln - now) / TEMPO.vulnMs);
  const gas = plagueLeft(e, now); if (gas > 0) rowAdd(row, 1, gas / PLAGUE_GAS.linger);
  if (r && (r.enc > 0 || r.enc2 > 0)) rowAdd(row, 2, Math.max(r.enc, r.enc2) / (ENCUMBERED.durationMs / 1000));
  if (r && r.weak > now) rowAdd(row, 3, (r.weak - now) / ARCANE_EDGE.dusk.ms);
  if (cripple && row.n < FOE_MARKS.cap) { const n = crippleStacks(e); if (n > 0) { rowAdd(row, 4, (Number(e.cripple.left) || 0) / CRIPPLE.duration); row.count = n; } }
  return row.n;
}
// Close View's list: the renderer's floor capture (which knows which foes are in sight and on the floor) notes each marked foe it
// would draw a health bar for, at most 16; Close View then draws their rows over its scene (close-view.ts foeMarksOverlay).
// A fixed list, emptied each capture; foe references only, never saved.
export const FOE_MARK_SEEN = { n: 0, foes: new Array(16).fill(null) };
export function foeMarksSeenReset() { const L = FOE_MARK_SEEN; for (let i = 0; i < L.n; i++) L.foes[i] = null; L.n = 0; }
export function foeMarksSeenAdd(e) { const L = FOE_MARK_SEEN; if (L.n < L.foes.length) L.foes[L.n++] = e; }
// Whether a foe carries a name label over it (an affix line, a rare pack's or a Fracture Warden's name: renderer.ts): the row
// then rises over the label.
export const foeLabelled = (e) => !!(e && (e.affixes?.length || e.warded || e.fracShaman || e.fracWarden || (e.fracRank === "rare" && e.packName)));
// Whether the Wayfarer's settings show them (on unless turned off).
export const foeMarksShown = (game) => game?.presentation?.foeMarks !== false;
const MARK_FONT = { one: { px: 0, font: "" }, two: { px: 0, font: "" } }; // the stack count's fonts (one digit, two), rebuilt only when a size changes
// Draws `row` centred on x, its icons' feet at y, each of radius R. `t` seconds (the metronome's tick); `still`: Reduced Motion
// or safe mode, nothing moves.
export function drawFoeMarks(ctx, row, x, y, R, t, still) {
  const n = row.n; if (!(n > 0) || !(R > 0)) return;
  const F = FOE_MARKS, step = R * (2 + F.gap), cy = y - R, lw = Math.max(1.2, R * .2);
  let cx = x - (n - 1) * step / 2;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let i = 0; i < n; i++, cx += step) {
    const k = row.kind[i], id = F.order[k], P = F[id];
    ctx.fillStyle = F.back; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.fill();
    ctx.lineWidth = lw; ctx.strokeStyle = F.ring; ctx.beginPath(); ctx.arc(cx, cy, R - lw * .5, 0, 6.2832); ctx.stroke(); // the clock's track
    const left = row.left[i]; if (left > 0) { ctx.strokeStyle = P.color; ctx.beginPath(); ctx.arc(cx, cy, R - lw * .5, -1.5708, -1.5708 + left * 6.2832); ctx.stroke(); } // time left
    const g = R * .62; ctx.fillStyle = P.color; ctx.strokeStyle = P.ink;
    if (k === 0) { // the metronome: a triangle, a needle from its foot
      ctx.beginPath(); ctx.moveTo(cx, cy - g); ctx.lineTo(cx + g * .78, cy + g * .72); ctx.lineTo(cx - g * .78, cy + g * .72); ctx.closePath(); ctx.fill();
      const a = still ? .35 : Math.sin(t * Math.PI * 2 * P.hz) * P.swing, fx = cx, fy = cy + g * .55;
      ctx.lineWidth = Math.max(1, R * .16); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.sin(a) * g * 1.05, fy - Math.cos(a) * g * 1.05); ctx.stroke();
    } else if (k === 1) { // the droplet
      ctx.beginPath(); ctx.moveTo(cx, cy - g * 1.05); ctx.quadraticCurveTo(cx + g * .85, cy + g * .05, cx + g * .62, cy + g * .45); ctx.arc(cx, cy + g * .3, g * .62, .25, Math.PI - .25); ctx.quadraticCurveTo(cx - g * .85, cy + g * .05, cx, cy - g * 1.05); ctx.closePath(); ctx.fill();
    } else if (k === 2) { // the weight: a handle ring over a block
      ctx.lineWidth = Math.max(1, R * .18); ctx.strokeStyle = P.color; ctx.beginPath(); ctx.arc(cx, cy - g * .55, g * .3, 0, 6.2832); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - g * .5, cy - g * .2); ctx.lineTo(cx + g * .5, cy - g * .2); ctx.lineTo(cx + g * .85, cy + g * .8); ctx.lineTo(cx - g * .85, cy + g * .8); ctx.closePath(); ctx.fill();
    } else if (k === 3) { // the crescent: a disc, a dark disc bitten out of it
      ctx.beginPath(); ctx.arc(cx, cy, g * .9, 0, 6.2832); ctx.fill();
      ctx.fillStyle = F.back; ctx.beginPath(); ctx.arc(cx + g * .45, cy - g * .3, g * .78, 0, 6.2832); ctx.fill();
    } else { // Cripple: the stack count
      const two = row.count > 9, px = Math.max(two ? 6 : 7, Math.round(R * (two ? .92 : 1.15))), cache = two ? MARK_FONT.two : MARK_FONT.one; if (cache.px !== px) { cache.px = px; cache.font = `bold ${px}px system-ui,sans-serif`; }
      ctx.lineWidth = Math.max(1, R * .14); ctx.strokeStyle = P.color; ctx.beginPath(); ctx.arc(cx, cy, g * 1.05, 0, 6.2832); ctx.stroke();
      ctx.font = cache.font; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = P.ink; ctx.fillText(COUNTS[Math.min(COUNTS.length - 1, row.count)], cx, cy + R * .06);
    }
  }
  ctx.restore();
}
const COUNTS = Array.from({ length: 21 }, (_, i) => String(i)); // the counts drawn, made once (Cripple caps at 10)

// ---------------------------------------------------------------- Severed (SEVERED)
const sevRow = (L, cls) => L[cls || "ordinary"] ?? L.ordinary;
export const severTierScale = (tier = 0) => { const L = SEVERED.tiers, k = Math.max(0, Math.floor(Number(tier) || 0)); return L[Math.min(L.length - 1, k)]; };
export function severThreshold(e, cls = null, tier = 0) {
  const T = SEVERED.threshold, max = Number(e?.maxHp) || Number(e?.hp) || 0;
  return Math.max(T.min, max * T.share * sevRow(T.factor, cls)) * severTierScale(tier);
}
// The eruption's damage on `e` (before nothing else: straight to health): its class's share of its maximum health x `mastery`.
export function severBurst(e, cls = null, mastery = 1) {
  const max = Number(e?.maxHp) || 0, k = Math.max(1, Number(mastery) || 1);
  const share = sevRow(SEVERED.burst, cls) * k, cap = cls === "boss" || cls === "revenant" ? SEVERED.bossCap : SEVERED.cap;
  return Math.max(1, Math.round(max * Math.min(cap, share)));
}
export const severMeterOf = (e) => { const r = e?.[MARK]; return r && r.sev > 0 && r.sevTh > 0 ? Math.min(1, r.sev / r.sevTh) : 0; };
export const severTierOf = (e) => e?.[MARK]?.sevTier || 0;
// A Verge Cleaver blow that dealt `amount` to `e`; `scale`: the gain's multiplier (echo, Ember Form, the sharpened blade). Fills the
// meter; at the threshold calls game.severedProc(e, cls) and returns true.
export function severBuild(game, e, amount, cls = null, scale = 1) {
  if (!e || e.dead || unharmablePerson(e) || !(amount > 0) || !Number.isFinite(amount) || !(scale > 0)) return false;
  const r = mark(e); if (r.sevBusy > 0) return false; // no build-up while the eruption resolves
  const S = state(game), th = severThreshold(e, cls, r.sevTier); r.sevTh = th; r.sevCls = cls; r.sev += amount * SEVERED.gainShare * scale; r.sevIdle = 0; S.sevSeen = true;
  if (r.sev < th) return false;
  r.sev = 0; r.sevBusy = SEVERED.busyMs / 1000; r.sevTier = Math.min(SEVERED.tiers.length - 1, r.sevTier + 1); r.sevCalm = 0;
  procFlash(game, e, "severed"); game.severedProc?.(e, cls); return true; // PROC_FLASH: the red eruption, once a proc
}
function tickSevered(game, dt) {
  const list = game.enemies || [], wait = SEVERED.decayDelayMs / 1000;
  for (let i = 0; i < list.length; i++) {
    const r = list[i]?.[MARK]; if (!r) continue;
    if (r.sevBusy > 0) r.sevBusy = Math.max(0, r.sevBusy - dt);
    if (r.sevTier > 0 && (r.sevCalm += dt) >= freezeRow(r.sevCls).calm) { r.sevTier--; r.sevCalm = 0; }
    if (r.sev > 0) { r.sevIdle += dt; if (r.sevIdle >= wait) r.sev = Math.max(0, r.sev - r.sevTh * SEVERED.decayPerSec * dt); }
  }
}

// ---------------------------------------------------------------- charged releases (Rapid Reload)
// A new charged release: its id, to set as `rr` on what it fires. `cost`: stamina it took (0 for most).
export function chargedRelease(game, cost = 0) {
  const R = state(game).rr, id = R.next++, k = id % RAPID_RELOAD.ring;
  R.ids[k] = id; R.cost[k] = Math.max(0, Number(cost) || 0); R.counted[k] = 0;
  return id;
}
function reloadCount(S, id) {
  const R = S.rr, k = id % RAPID_RELOAD.ring;
  if (R.ids[k] !== id || R.counted[k] || R.n >= RAPID_RELOAD.shots) return;
  R.counted[k] = 1; R.paid[R.n++] = R.cost[k];
}
// The pips (0..shots), or -1 when Rapid Reload is not held.
export const reloadPips = (game) => rapidReloadOn(game?.save) ? (game._hcp?.rr.n || 0) : -1;

// ---------------------------------------------------------------- a frame
export function tickHitCastPassives(game, dt, now) {
  const S = game._hcp; if (!S) return;
  const step = dt > 0 && Number.isFinite(dt) ? dt : 0;
  if (S.rift.n > 0 || S.void.on) tickRift(game, S, step, now); // Glyph Mine × Rift Step
  if (S.encSeen) tickEncumbered(game, S, step); // Encumbered: its clock and the meters' decay
  if (S.flashes) for (const f of S.flashes) if (f.life > 0) { f.life = Math.max(0, f.life - step); if (!(f.life > 0)) f.foe = null; } // PROC_FLASH
  if (S.sevSeen) tickSevered(game, step); // Severed: the eruption's busy time, the calm-down and the meters' decay
  const w = WIND.get(game.save); if (w > 0) WIND.set(game.save, Math.max(0, w - (dt > 0 ? dt : 0)));
  if (S.mines.length) {
    const G = GLYPH_MINE, where = game.areaId?.() ?? "", list = game.enemies || [];
    for (let i = 0; i < S.mines.length; i++) {
      const m = S.mines[i]; let go = now >= m.until;
      if (m.where !== where) { S.mines.splice(i--, 1); continue; }
      if (!go) for (let k = 0; k < list.length; k++) { const e = list[k]; if (!e.dead && !e.untargetable && !unharmablePerson(e) && Math.hypot(e.x + .5 - m.x, e.y + .45 - m.y) <= G.trigger) { go = true; break; } }
      if (!go) continue;
      S.mines.splice(i--, 1);
      burstGlyphMine(game, m, now);
    }
  }
  const R = S.rr, RR = RAPID_RELOAD;
  if (R.n >= RR.shots && now >= R.readyAt && rapidReloadOn(game.save)) {
    const p = game.player, max = Number(game.save.maxStamina) || 0, third = max * RR.share / RR.shots;
    let amount = 0; for (let i = 0; i < RR.shots; i++) amount += R.paid[i] > 0 ? Math.min(third, R.paid[i]) : third;
    if (p.hp > 0) p.stamina = Math.min(max, (Number(p.stamina) || 0) + amount);
    R.n = 0; R.readyAt = now + RR.cooldownMs; R.last = amount;
  }
}
