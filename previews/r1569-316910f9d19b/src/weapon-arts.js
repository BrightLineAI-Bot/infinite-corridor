// Weapon arts (Tim, 2026-11-13: "each primary weapon gets its own selectable Lattice passive... like the Quandrix Staff's Mage's
// Hand"). Five tool forms (lattice-fields.ts TOOL_FORMS, keys `field:<id>`), each working only with its own primary weapon
// (items.ts weaponKey): Lava Slash (Verge Cleaver), Blade Stream (Fourfold Daggers), Cinder Javelin (Cinder Pike), the Cyclone
// Heel (Iron Fists; id "ki-blast", Ki Blast until 2026-11-29) and Transpose (Salvage Blade). Every number is in WEAPON_ARTS; game.ts supplies the hooks (artPower, artBlow,
// artOpen, artAim, artDash, artVisual, artFistStep, artFistTap, artBlocked, cycloneHoldBegin), counts presses (noteArtPress from
// primaryAttack and fistPunch) and calls tickWeaponArts every frame.
//
// The shared rule:
// - ARMING: `arm.presses` accepted primary presses arm the art (Echo copies, the daggers' second cut and the Verge Cleaver's
//   delayed contact are not presses). One charge is stored; swinging on keeps it armed.
// - CHARGE: armed, holding Attack past `hold.grace` s charges it (a tap stays an ordinary attack: the press that began the hold
//   swung as usual). A ring round the Wayfarer fills toward the perfect window; letting go releases the art at `artShare` of a
//   normal hit of the weapon (game.ts plungeBase: meleePower, or the Iron Fists' dash punch). Held to `charge.max` it
//   overcharges and releases itself. Releasing spends the charge; `arm.presses` more presses re-arm.
// - The Iron Fists wait instead: armed, a press holds its punch until Attack is let go (a tap within `hold.grace` throws the
//   next punch as ever); held past it, the held Cyclone Heel begins (game.ts cycloneHoldBegin) and spins until Attack is let
//   go; the stored charge is spent as it begins (2026-11-29; before, the charge fired Ki Blast with the punch).
// - A dodge, a knockdown or death cancels a charge in progress (the stored charge is kept); Attack must be let go before a
//   new charge begins. One exception (Tim, 2026-12-30): with Mage Master and Drift Field held and the Salvage Blade in hand
//   (game.artDodgeHold), a dodge keeps the hold, and it counts on through the dodge. Foes that hold their ground (QUANDRIX.anchored: bosses, world beasts, elites...) are never knocked but
//   take every blow.
// - Bounded: shots, streams, flashes, the wind-up and the seal are fixed pools made once (game.weaponArts), reused, never
//   grown; nothing is allocated per frame. Everything runs on frame time (dt). Runtime only, never saved: a reload drops the
//   armed charge, any charge in progress and anything in flight (nothing bursts); a new area drops what is in flight and the
//   seal, and keeps the stored charge.
//   The one exception is Lava Slash's rush (2026-11-14): a released slam still travelling to its foe is Game.artRush, saved at
//   playerRuntime.artRush (brawler-spells.ts LAVA_RUSH) and resumed exactly; a dodge, stun, jump, death or new area cancels it
//   and stores the charge again.
//
// Transpose's seal: standing in it, all the Wayfarer's magic damage (MAGIC_DAMAGE_SOURCES: spells, Imbue, dodge bursts, the
// Carbine and every magic tool, the Quandrix Staff) deals `spellDamage` more and she takes `damageTaken` more from every blow
// (game.ts armorGlyphBonus reads transposeBonus; quandrixPower adds transposeMagic).
import { unharmablePerson } from "./townsfolk.js?v=r1569-316910f9d19b"; // Tim (2026-11-20): no non-hostile person can be harmed
import { latticePassives } from "./transit-lattice.js?v=r1569-316910f9d19b";
import { weaponKey } from "./items.js?v=r1569-316910f9d19b";
import { perfectLo, perfectHi } from "./glyphs.js?v=r1569-316910f9d19b"; // Gathered Breath's wider perfect window (CHARGE_GLYPH.window)
import { QUANDRIX } from "./quandrix-staff.js?v=r1569-316910f9d19b";
import { BREACH, CRIPPLE_CLONE, breachRelease } from "./drivers-whip.js?v=r1569-316910f9d19b"; // the Driver's Whip's art and awakening (2026-11-29; its numbers live there)
import { SKY_HAMMER, craterRelease, craterWrath } from "./sky-hammer.js?v=r1569-316910f9d19b"; // the Sky Crash's art and awakening (2026-11-30; its numbers live there)
import { ATLAS } from "./atlas-stone.js?v=r1569-316910f9d19b"; // the Atlas Stone's art and awakening (2026-12-03; their numbers live there)
import { drawTransposeSigil } from "./transpose-sigil.js?v=r1569-316910f9d19b";
import { drawRingBacking, CHARGE_RING_PASS } from "./charge-ring.js?v=r1569-316910f9d19b"; // the shared ring's dark backing, and its last pass (2026-12-16) // Transpose's seal, drawn (2026-12-12)
import { BROIL, EDGE } from "./sentinel-rig.js?v=r1569-316910f9d19b"; // the Sentinel Rig's art and awakening (2026-11-30; their numbers live there)
import { relicStatusDamage, relicStatusDuration } from "./relic-armor.js?v=r1569-316910f9d19b"; // the Timemaster's Garb: Transpose's seal

const enemyBodyRadius = (e) => Math.max(.28, Number(e?.bodyRadius) || .38); // combat.ts enemyBodyRadius, restated (a leaf)

export const WEAPON_ARTS = Object.freeze({
  arm: Object.freeze({ presses: 3 }),
  hold: Object.freeze({ grace: .2 }), // as QUANDRIX.hold.grace: shorter, a tap
  // The charge (the Quandrix slam's windows): seconds held after the grace, and the share of a normal hit each window gives,
  // times the art's own `share` below. Balance pass 2026-11-13: an early release starts at .3 (was .8), so a tap-and-let-go
  // right after the grace is a small poke rather than a free extra hit every fourth press; the perfect window stays 2.6.
  charge: Object.freeze({ perfect: Object.freeze([1, 1.3]), max: 2, early: Object.freeze([.3, 1.2]), perfectShare: 2.6, late: 1.4, overcharge: 1.6 }),
  anchored: QUANDRIX.anchored, // the same foes the staff never drags
  arts: Object.freeze({
    // `share`: the art's own weight on the charge's share (balance pass 2026-11-13; a missing one is 1).
    // Dash toward the nearest foe (the lock first) within `dash` tiles, stopping `stop` short of it (straight ahead with none;
    // walls stop it), then the blade slams down `reach` ahead and the ground erupts within `radius`.
    // The dash is travelled, not a one-update move (Tim, 2026-11-14: "you should see the character charge toward the enemy"):
    // game.ts artRushBegin / artRushSteer / artRushLand on its own clock, brawler-spells.ts LAVA_RUSH; the slam lands on arrival.
    "lava-slash": Object.freeze({ weapon: "verge-cleaver", name: "Lava Slash", share: .7, dash: 4, stop: .9, reach: .9, radius: 1.9, stun: .5, knock: .45, poseMs: 460 }),
    // `hits` slashes of light over `span` s, on every foe within `radius` of the Wayfarer (who may move): together the share.
    "blade-stream": Object.freeze({ weapon: "fourfold-daggers", name: "Blade Stream", share: .5, radius: 2, hits: 6, span: .6, stun: .1, poseMs: 620 }),
    // A wind-up of `windup` s, then the pike flies `range` tiles at `speed`, striking up to `pierce` foes, and is back in hand.
    "cinder-javelin": Object.freeze({ weapon: "cinder-pike", name: "Cinder Javelin", share: 1, windup: .26, range: 8, speed: 16, pierce: 3, radius: .42, stun: .35, knock: .35, poseMs: 560 }),
    // The held Cyclone Heel (Tim, 2026-11-29; was Ki Blast, whose id it keeps so the Lattice slot, the unlock and saves stay):
    // armed, holding Attack past `hold.grace` spins the Cyclone Heel for as long as Attack is held (game.ts cycloneHoldBegin;
    // its numbers are brawler-spells.ts CYCLONE_HOLD). A tap is the chain's next punch as ever. Ki Blast itself is an item now
    // (ki-blast.ts), fired from a slot set to Item; its shot's numbers are WEAPON_ARTS.kiShot below.
    "ki-blast": Object.freeze({ weapon: "iron-fists", name: "Cyclone Heel", share: 1, poseMs: 380 }),
    // A seal on the ground round the Wayfarer: `base` s (`perfectBase` from a perfect release); each melee hit landed while it
    // lasts adds `perHit` s, the time left never above `cap`. Standing in it: +`spellDamage` spell damage, +`damageTaken` damage
    // taken; both linger `linger` s after stepping out. One at a time.
    // `stack` (Tim, 2026-12-27: "you can stack it up to 6 seconds"): a Transpose laid while its seal still stands (a recast, a
    // Forestroke, Mage Master's small band) is set where she stands with its own time ADDED to the time left, the sum never above
    // `stack` s; a recast never shortens a seal (melee hits may have carried it past `stack`, up to `cap`). Still one seal.
    // `burn` (Tim, 2026-12-12: "enemies in it should be hurt"; modest, the buff stays its job): every `tick` s while the seal
    // stands, each foe inside takes magic damage, `share` of the seal's power (the release's power, as any art's) times
    // 1 + `focusPer` a Focus rank past the first (at most +`focusMax`), through game.artBlow. At most `maxTicks` a frame.
    transpose: Object.freeze({ weapon: "salvage-blade", name: "Transpose", radius: 2.2, base: 4, perfectBase: 6, perHit: .6, cap: 10, stack: 6, linger: 3, spellDamage: .25, damageTaken: .05, poseMs: 460,
      burn: Object.freeze({ tick: .5, share: .06, focusPer: .03, focusMax: 1.5, maxTicks: 4 }) }),
    // Breach the Multiverse (Tim, 2026-11-29): every crippled foe near the Wayfarer explodes by its Cripple stacks, which are spent.
    // Its numbers are drivers-whip.ts BREACH; nothing crippled in reach keeps the charge.
    breach: Object.freeze({ weapon: "drivers-whip", name: BREACH.name, share: BREACH.share, reach: BREACH.reach, radius: BREACH.radius, poseMs: BREACH.poseMs }),
    // Impact Crater (Tim, 2026-11-30): the Sky Crash raised through the standard charge and slammed into a crater that erupts in
    // a ring of light spears. Its numbers are sky-hammer.ts SKY_HAMMER.crater; the damage taken while it charges stores wrath
    // (noteArtHurt, SKY_HAMMER.crater.wrath), multiplied on top of the release share, on both its blow and its spears.
    "impact-crater": Object.freeze({ weapon: "sky-hammer", name: "Impact Crater", share: SKY_HAMMER.crater.share, radius: SKY_HAMMER.crater.radius, poseMs: SKY_HAMMER.crater.poseMs }),
    // Technomancer's Broil (Tim, 2026-11-30): a held art like the Cyclone Heel. Armed, holding Attack past `hold.grace` spends the
    // charge (no ring: game.ts broilHoldBegin) and the rig's arms stab into the ground while Attack is held. Its numbers are
    // sentinel-rig.ts BROIL (the eruptions, the 4 s cap, Essence Walk's extension, the final burst).
    broil: Object.freeze({ weapon: "sentinel-rig", name: BROIL.name, share: BROIL.share, held: true, reach: BROIL.reach, radius: BROIL.final.radius, poseMs: BROIL.poseMs }),
    // Titan's Hunger (Tim, 2026-12-03): the Atlas Stone's art. Not armed by presses (`hunger`): the stone's hits fill its hunger
    // (atlas-stone.ts ATLAS.hunger, which sets `armed`); full, holding Attack past `hold.grace` consumes the stone (game.ts
    // atlasConsumeBegin), a held art's trigger, so a tap stays a send, a recall or a perfect strike.
    "titans-hunger": Object.freeze({ weapon: "atlas-stone", name: "Titan's Hunger", share: 1 /* its own weight; never released through release(): the nuke reads ATLAS.hunger.nuke.share */, held: true, hunger: true, radius: ATLAS.hunger.nuke.radius, poseMs: ATLAS.hunger.poseMs }),
  }),
  pools: Object.freeze({ shots: 4, streams: 2, flashes: 6, hits: 4 }),
  // The Ki Blast item's shot (ki-blast.ts; the art's old blast): `range` tiles at `speed`; it bursts on the first foe (or wall)
  // within `burst`, staggering `stun` s and knocking `knock`.
  kiShot: Object.freeze({ range: 7, speed: 12, radius: .45, burst: .9, stun: .4, knock: .55, poseMs: 380 }),
  flash: Object.freeze({ life: .45, dash: .3, primed: .7 /* Forestroke: the primed flash's radius (tiles) */ }),
  view: Object.freeze({ ring: .66, glint: .55, step: .2 }),
  colors: Object.freeze({
    ring: "#e8d4a8", track: "#3a2c20", perfect: "#fff2a8", glint: "#fff6d8",
    lava: "#ff6a1f", lavaCore: "#ffd27a", ember: "#a8321a",
    stream: "#e8f6ff", streamCore: "#9fd8ff",
    pike: "#4a3326", pikeHead: "#ffb35a", pikeTrail: "#ff8a3d",
    ki: "#9ff0ff", kiCore: "#ffffff",
    seal: "#b896cf", sealCore: "#f1e4ff", sealDeep: "#3d2a5c",
    primed: "#8ff0c0", primedCore: "#effff6", // Forestroke readied the art (brawler-spells.ts FORESTROKE)
  }),
  messages: Object.freeze({ perfect: "A perfect release!", overcharge: "Overcharged: it releases itself." }),
});
export const WEAPON_ART_IDS = Object.freeze(Object.keys(WEAPON_ARTS.arts));

// Awakened arts (Tim, 2026-11-13: "one unique awakened move per weapon"): the awakening (constellation.ts awaken) gives each
// primary weapon its own move in place of the shared crescent; awakened-arts.ts runs them. `share` is of a normal hit of the
// weapon (game.ts primaryAttack: the crescent's base; the Iron Fists' fistPower). Balance pass 2026-11-13 (headless harness:
// the art and the awakening together add about a quarter to the plain weapon's sustained damage, the daggers on top): below
// the crescent's .7 for the Verge Cleaver (.3), the Cinder Pike (.5) and the Fourfold Daggers (.25 a way); the Salvage Blade's
// runes keep .7 (they need a spell). The Iron Fists' kick is a full step of their combo (2026-11-13), a little above the uppercut (2.8; the headless bot keeps the awakened loop about a fifth below r941). Each move's `up` is the small extra it gains when the
// weapon's own art (WEAPON_ARTS.arts[passive]) is also selected. The Quandrix
// Staff keeps its own awakening (quandrix-staff.ts); tools keep their fan.
export const AWAKENED_ARTS = Object.freeze({
  every: 3, // every third accepted swing (no Echo copy, not the daggers' second cut), as the crescent was
  crescentShare: .7, // the fallback crescent (game.ts primaryAttackCore: a weapon with no move of its own): its share of a swing's blow, and of Imbue Weapon's
  moves: Object.freeze({
    // A crack runs `length` tiles along the aim from `start` ahead (walls stop it) and erupts `delay` s later on every foe within
    // `width` of it. Up: the eruption leaves a lava crack `life` s that strikes foes on it every `tick` s for `share`.
    fissure: Object.freeze({ weapon: "verge-cleaver", passive: "lava-slash", name: "Fissure", text: "every third swing cracks the ground ahead, and it erupts a beat later", share: .3, start: .5, length: 4, width: .55, delay: .3, stun: .3, knock: .25, poseMs: 420,
      up: Object.freeze({ life: 4, tick: .5, share: .04 }) }), // Tim, 2026-12-12: the lava crack lingers 4 s (was 3; 6 was too long), up to 4 at once (pools.fissures); each tick keeps its full share
    // The pair flies `range` tiles at `speed` and back to the Wayfarer's hand; each foe is cut once going out and once coming
    // back, `share` each (walls turn it back; on the way home a wall ends it). Up: Blade Stream's release also throws `count`
    // single blades out in a ring `range` tiles and home again, `share` a cut.
    "returning-blades": Object.freeze({ weapon: "fourfold-daggers", passive: "blade-stream", name: "Returning blades", text: "every third press throws the pair out and back, cutting both ways", share: .25, range: 4, speed: 11, radius: .45, stun: .1, poseMs: 380,
      up: Object.freeze({ count: 6, range: 3, speed: 10, share: .03 }) }),
    // A line of cinder light `length` tiles along the aim (walls stop it) strikes every foe within `width` of it at once.
    // Up: the Cinder Javelin flies back to the hand, striking every foe on the way home (up to the shot's hit list) for
    // `returnShare` of its throw.
    lance: Object.freeze({ weapon: "cinder-pike", passive: "cinder-javelin", name: "Lance", text: "every third thrust extends a long line of cinder light", share: .5, start: .4, length: 6, width: .45, stun: .25, knock: .2, life: .4, poseMs: 360,
      up: Object.freeze({ returnShare: .35 }) }),
    // The fourth step of the awakened fists' training combo (Tim, 2026-11-13: cross, jab, uppercut, kick, on one rhythm; "I
    // don't want it to be lower"): a spinning kick on every foe within `radius`, `share` of the fists' power (fistPower) like a
    // punch, `chargeShare` more at full charge (with `echoes` Echo glyphs it can be held); it staggers (`stun`) but never
    // knocks, so the loop keeps the foe in reach. It is thrown as a punch step (game.ts fistPunch, step 4).
    // `echoes` 0 (2026-11-29, the Might rework): the kick charges without Echo glyphs, as every step does. `up`: nothing more with
    // the fists' Lattice art (the held Cyclone Heel; Ki Blast's ground slam it once raised is retired).
    roundhouse: Object.freeze({ weapon: "iron-fists", passive: "ki-blast", name: "Roundhouse kick", text: "a spinning roundhouse kick becomes the fourth step of the combo", share: 1.96, chargeShare: 1.12, echoes: 0, dash: 0, radius: 1.6, stun: .3, // 2026-11-29 fists trim: 2.8 and 1.6 x.7 with the punches (brawler-spells.ts IRON_FISTS)
      up: Object.freeze({ share: 0 }) }),
    // The swing's struck foes take a rune (one a foe; `life` s); the next spell to strike a runed foe detonates it for `share`
    // on every foe within `burst`. Up: each spell cast standing in Transpose's seal sends a pulse from it, `share` of the art's
    // power on every foe in the seal, at most one each `gap` s.
    "spell-runes": Object.freeze({ weapon: "salvage-blade", passive: "transpose", name: "Spell runes", text: "every third swing runes the nearest foe it strikes (one not yet runed first); your next spell to hit one detonates it", share: .7, burst: .9, life: 8, stun: .2,
      up: Object.freeze({ share: .3, gap: .25 }) }),
    // The Driver's Whip (Tim, 2026-11-29): every third lash calls a Cripple clone (drivers-whip.ts CRIPPLE_CLONE holds its numbers:
    // `share` here is a lash's share of the hit, before the Cripple stacks and Ember Form). Up: with Breach selected, each lasts longer.
    "cripple-clones": Object.freeze({ weapon: "drivers-whip", passive: "breach", name: "Cripple clones", text: `every third lash calls a Cripple clone (up to ${CRIPPLE_CLONE.cap}), a spectral copy of you that lashes the foes near it, harder the more Cripple they carry`, share: CRIPPLE_CLONE.share,
      up: CRIPPLE_CLONE.up }),
    // The Sky Crash (Tim, 2026-11-30): every third slam also rolls a wave of light forward, the Blunderbuss's great Arc Wave
    // crescent (game.ts launchStarWave), `share` of the weapon's magic power. Up: with Impact Crater selected, wider and stronger.
    "starfall-wave": Object.freeze({ weapon: "sky-hammer", passive: "impact-crater", name: "Starfall wave", text: "every third slam rolls a wave of light forward through every foe", share: SKY_HAMMER.wave.share,
      up: SKY_HAMMER.wave.up }),
    // The Sentinel Rig (Tim, 2026-11-30): not every third swing but every chop leaves a crystalline slash hanging in the air
    // (sentinel-rig.ts EDGE holds its numbers: at most five live, a per-foe tick). game.ts primaryAttack lays them; the third
    // swing has nothing more of its own (awakened-arts.ts awakenedSwing takes it, so no crescent). Up: nothing more with Broil.
    "technomancers-edge": Object.freeze({ weapon: "sentinel-rig", passive: "broil", name: EDGE.name, text: `every arm chop leaves a crystalline blue slash hanging in the air for ${EDGE.life} s (up to ${EDGE.pool}); a foe that touches it is cut, again every ${EDGE.tick} s`, share: EDGE.share, everyChop: true,
      up: Object.freeze({ share: 0 }) }),
    // The Atlas Stone (Tim, 2026-12-03; follow-up the same day): on every launch two extra rings fly off `spread` either side of
    // the aim, growing with their distance from her, and dissipate; the stone keeps its own rings (atlas-stone.ts ATLAS.volley
    // holds the numbers and throws them, so every launch, not every third: awakenedSwing has nothing to do). Up: with Titan's
    // Hunger selected, `up.share` more.
    "ring-volley": Object.freeze({ weapon: "atlas-stone", passive: "titans-hunger", name: "Ring volley", text: "every launch throws two extra rings off in two directions, growing as they fly from you until they dissipate; the stone keeps its own rings (and your own ring stays)", share: ATLAS.volley.share, everyChop: true,
      up: ATLAS.volley.up }),
  }),
  pools: Object.freeze({ fissures: 4, blades: 8, lances: 2, runes: 6, flashes: 6, hits: 8 }),
  flash: Object.freeze({ life: .4, primed: 1.1 /* Forestroke: the ring round her (tiles) */, primedLife: .6 }),
  colors: Object.freeze({ crack: "#2a1a12", fissure: "#ff8a3d", fissureCore: "#ffe0a0", blade: "#e8f6ff", bladeEdge: "#9fd8ff", lance: "#ff8a3d", lanceCore: "#fff0c8",
    rune: "#c9a6ff", runeCore: "#f6eeff", kick: "#9ff0ff", kickCore: "#ffffff", pulse: "#b896cf", primed: "#8ff0c0", primedCore: "#effff6" /* Forestroke readied the awakened count */ }),
  messages: Object.freeze({ kick: "Roundhouse kick!", slam: "Ground slam!" }),
});
export const AWAKENED_IDS = Object.freeze(Object.keys(AWAKENED_ARTS.moves));
// The awakened move of the equipped primary (an id of AWAKENED_ARTS.moves), or null: not awakened, or the Quandrix Staff.
export function awakenedFor(save) {
  const item = save?.equipment?.primary; if (!item?.awakened) return null;
  const key = weaponKey(item); for (const id of AWAKENED_IDS) if (AWAKENED_ARTS.moves[id].weapon === key) return id;
  return null;
}
// Whether the awakened move `id` is upgraded: the weapon awakened and its own art selected.
export const awakenedUp = (save, id) => !!id && awakenedFor(save) === id && artFor(save) === AWAKENED_ARTS.moves[id].passive;

// ---------------------------------------------------------------- pure rules
// `widen`: Gathered Breath's window (game.ts chargeWindow; glyphs.ts CHARGE_GLYPH.window), widened about its middle.
export function artWindow(held, widen = 1) {
  const C = WEAPON_ARTS.charge, h = Number(held) || 0;
  return h >= C.max ? "overcharge" : h < perfectLo(C.perfect[0], C.perfect[1], widen) ? "early" : h <= perfectHi(C.perfect[0], C.perfect[1], widen) ? "perfect" : "late";
}
// The release's share of a normal hit for a charge held `held` s (after the grace).
export function artShare(held, widen = 1) {
  const C = WEAPON_ARTS.charge, h = Math.max(0, Number(held) || 0), w = artWindow(h, widen);
  if (w === "early") return C.early[0] + (C.early[1] - C.early[0]) * Math.min(1, h / C.perfect[0]);
  return w === "perfect" ? C.perfectShare : w === "late" ? C.late : C.overcharge;
}
export const artFill = (held) => Math.max(0, Math.min(1, (Number(held) || 0) / WEAPON_ARTS.charge.max));
export const artAnchored = (e) => { if (!e) return true; for (const k of WEAPON_ARTS.anchored) if (e[k]) return true; return false; };
// The seal's burn: one tick's magic damage on each foe inside, from its power (the release's) and the Wayfarer's Focus.
const focusRank = (save) => Math.max(1, Number(save?.stats?.Focus) || 1); // game.ts statRank(save, "Focus"), restated (a leaf)
export const sealFocusScale = (save) => { const B = WEAPON_ARTS.arts.transpose.burn; return 1 + Math.min(B.focusMax, B.focusPer * (focusRank(save) - 1)); };
export function sealTickDamage(game, S = game?.weaponArts?.seal) {
  if (!S?.on || !(S.power > 0)) return 0;
  return S.power * WEAPON_ARTS.arts.transpose.burn.share * sealFocusScale(game.save) * (1 + transposeMagic(game.save, "transpose-seal"));
}
// Transpose's seal lasts this long when placed by a release in window `w`.
export const sealBase = (w) => w === "perfect" ? WEAPON_ARTS.arts.transpose.perfectBase : WEAPON_ARTS.arts.transpose.base;
// The art the equipped primary carries, if its Lattice passive is selected: an id of WEAPON_ARTS.arts, or null.
export function artFor(save) {
  const item = save?.equipment?.primary; if (!item) return null;
  const key = weaponKey(item); let chosen = null;
  for (const id of WEAPON_ART_IDS) if (WEAPON_ARTS.arts[id].weapon === key) { chosen = id; break; }
  return chosen && latticePassives(save).includes(`field:${chosen}`) ? chosen : null;
}
// Mage Master (mage-master.ts; Tim, 2026-12-12): with it held and the Salvage Blade in hand, the blade's charge runs its ladder
// (game.ts mageLadder / mageHoldTick / mageRelease) whether Transpose is held too or not; the art id is "transpose" with
// Transpose held, else MAGE_ART. Without Mage Master nothing here changes. artFor stays Transpose's own (spell runes read it).
export const MAGE_ART = "mage-master";
const ladderOn = (game) => typeof game?.mageLadder === "function" && !!game.mageLadder();
// Extinction (extinction.ts; Tim, 2026-12-12): with it held and the Driver's Whip in hand, the whip's charge runs its ladder (game.ts
// extinctionLadder / extinctionHoldTick / extinctionRelease) whether Breach is held too or not; the art id is "breach" with Breach
// held, else EXTINCTION_ART. Without Extinction nothing here changes.
export const EXTINCTION_ART = "extinction";
const extOn = (game) => typeof game?.extinctionLadder === "function" && !!game.extinctionLadder();
// Night Hawk (night-hawk.ts; Tim, 2026-12-12): with it held and the Fourfold Daggers in hand, the daggers' charge runs its ladder
// (game.ts nightHawkLadder / nightHawkHoldTick / nightHawkRelease) whether Blade Stream is held too or not; the art id is
// "blade-stream" with Blade Stream held, else NIGHT_HAWK_ART. Without Night Hawk nothing here changes. Each weapon's ladder hands
// off on its own: the whip to Extinction, the daggers to Night Hawk, the Salvage Blade to Mage Master.
export const NIGHT_HAWK_ART = "night-hawk";
const hawkOn = (game) => typeof game?.nightHawkLadder === "function" && !!game.nightHawkLadder();
// The Trephining Blade (trephining-blade.ts; Tim, 2026-12-17): its own ladder, with no Lattice art: three presses arm it and the
// hold runs its bands (game.ts bladeLadder / bladeHoldTick / bladeRelease): the Clotted Ward, the Red Undertow, Kindled Blood.
export const BLADE_ART = "trephining-blade";
const bladeOn = (game) => typeof game?.bladeLadder === "function" && !!game.bladeLadder();
// The Rampart Staff (rampart-staff.ts; Tim, 2026-12-18): its own ladder, with no Lattice art: three presses arm it and the hold runs
// its bands (game.ts rampartLadder / rampartHoldTick / rampartRelease): the Ironwood Guard, Groundswell, Stonewake.
export const RAMPART_ART = "rampart-staff";
const rampartOn = (game) => typeof game?.rampartLadder === "function" && !!game.rampartLadder();
// The Charnel Censer (charnel-censer.ts; Tim, 2026-12-30): its own ladder, with no Lattice art: three presses arm it and the hold
// runs its bands (game.ts censerLadder / censerHoldTick / censerRelease): Charnel Burst, Ossein Lances, the Requiem Slam.
export const CENSER_ART = "charnel-censer";
const censerOn = (game) => typeof game?.censerLadder === "function" && !!game.censerLadder();
// The Herald (herald.ts; Tim, 2026-12-28): with Movement Mastery's Herald affinity (the Cinder Pike), the pike's charge arms the
// volley of light spears (game.ts heraldLadder / heraldRelease) on the shared ring, whether Cinder Javelin is held or not: with it,
// the javelin's release throws the volley with it; without it, the art id is HERALD_ART. Without the affinity nothing here changes.
export const HERALD_ART = "herald";
const heraldOn = (game) => typeof game?.heraldLadder === "function" && !!game.heraldLadder();
const artOf = (game) => artFor(game.save) || (ladderOn(game) ? MAGE_ART : extOn(game) ? EXTINCTION_ART : hawkOn(game) ? NIGHT_HAWK_ART : bladeOn(game) ? BLADE_ART : rampartOn(game) ? RAMPART_ART : censerOn(game) ? CENSER_ART : heraldOn(game) ? HERALD_ART : null);
// Transpose's seal radius now: its own, grown by the empowered mages standing in it (mage-master.ts writes seal.grow).
export const sealRadius = (game) => WEAPON_ARTS.arts.transpose.radius + Math.max(0, Number(game?.weaponArts?.seal?.grow) || 0);
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Number(e.hp) > 0;
const inside = (e, x, y, r) => Math.hypot(e.x + .5 - x, e.y + .45 - y) <= r + Math.max(0, enemyBodyRadius(e) - .38);

// ---------------------------------------------------------------- runtime state (game.weaponArts, never saved)
const newShot = () => ({ on: false, kind: "", x: 0, y: 0, dx: 1, dy: 0, left: 0, speed: 0, power: 0, n: 0, hit: Array.from({ length: WEAPON_ARTS.pools.hits }, () => ""), air: false, back: false, age: 0 });
const newFlash = () => ({ life: 0, max: 1, x: 0, y: 0, x0: 0, y0: 0, r: 0, kind: "" });
export function weaponArtsState(game) {
  return (game.weaponArts ||= {
    where: "", art: null, presses: 0, armed: false, full: false /* the Herald: Forestroke armed the ring full (heraldWindow) */, heldFor: 0, latch: false, linger: 0, buff: false, pikeOut: false, artRecord: null, hurt: 0,
    hold: { on: false, held: 0, dx: 1, dy: 0, step: 1 },
    fist: { on: false, held: 0, action: "attack", dx: 1, dy: 0, step: 1 }, // the punch the press will throw (fixed at the press)
    windup: { on: false, left: 0, dx: 1, dy: 0, power: 0 },
    seal: { on: false, x: 0, y: 0, left: 0, age: 0, grow: 0, power: 0, tick: 0 }, // power, tick: its burn (transpose.burn)
    shots: Array.from({ length: WEAPON_ARTS.pools.shots }, newShot),
    streams: Array.from({ length: WEAPON_ARTS.pools.streams }, () => ({ on: false, n: 0, tick: 0, every: 0, power: 0, age: 0, grow: 0 })), // grow: Night Hawk's tornado widens it
    flashes: Array.from({ length: WEAPON_ARTS.pools.flashes }, newFlash),
  });
}
// Transpose's buff is read by the save-only damage path (game.ts armorGlyphBonus): keyed by the live save, never stored in it.
const SEAL_BUFF = new WeakMap();
export function transposeBonus(save) { return save && typeof save === "object" ? SEAL_BUFF.get(save) || null : null; }
// Tim, 2026-11-14: "Transpose should buff magic damage... the Carbine, since that does magic damage, and other weapons that do
// magic damage. It shouldn't just be spells and skills. It should be all magic damage." Every source of the Wayfarer's magic
// damage, with the one route by which the seal's bonus reaches it, so it is applied once and never twice:
// - "spell-damage": the source already multiplies by armor's Spell Damage (game.ts armorGlyphBonus), which adds the seal's bonus.
// - "own": the source scales with armor's attack damage instead, so it adds the seal's bonus itself (transposeMagic).
// Copies made from a source's damage (Echo copies, the Carbine's fan, clone beam and Continuous Assault, Spindle shards, Fire
// Burst blasts) carry it already. The magic tools are the items.ts RANGED_WEAPONS profiles whose damageType is "magic" and the
// one magic primary is the Quandrix Staff (QUANDRIX.damageType); tests/transpose-magic.test.ts keeps this table in step with them.
// Physical damage (the other primaries, weapon arts, punches, Needle Caster, Blunderbuss, Bombard, Hammerfall, Great Sweep,
// Mirage of Blades, the golem) is never buffed.
export const MAGIC_DAMAGE_SOURCES = Object.freeze({
  spell: "spell-damage", // every spell: fields, Fire Burst, Orbit Volley, their Echo copies
  "imbue-weapon": "spell-damage", // Imbue Weapon's magic share on swings, punches and tool blows
  "dodge-burst": "spell-damage", // the dodge pops (game.ts DODGE_BURST): Ember Wake, Afterimage, Thunder Step
  "spark-coil": "spell-damage", // magic tool shots (game.ts fireSecondary)
  "secondary-lumen-spindle": "spell-damage",
  "secondary-aether-orrery": "spell-damage", // game.ts orreryPower
  "secondary-carbine": "spell-damage", // tool-forms.ts carbineBase
  "quandrix-staff": "own", // its hands, slam ticks and bursts (game.ts quandrixPower: meleePower, armor attack damage)
  "sky-hammer": "spell-damage", // the Sky Crash's light spears, novas and Starfall wave (game.ts hammerMagicPower)
  "secondary-storm-winder": "spell-damage", // the Storm Winder's portals (game.ts winderPower)
  "moonbeam": "own", // its accepted magic-primary power snapshot
  "greatbow": "own", // the Greatbow: volleys, the marking arrow, rain, great arrows, fire and bleeds (greatbow.ts; game.ts greatbowPower)
  "benders-gourd": "own", // the Bender's Gourd: fists, Tide Fist, vortex ticks, clap, Tide Crash (game.ts gourdPower: meleePower, armor attack damage)
  "secondary-cloudfront": "spell-damage", // the Cloudfront's bolts, chains, puddles, pops and wave (game.ts cloudPower)
  "secondary-skull-clamp": "spell-damage", // the Skull Clamp's psychic moves, Codas and refrain procs (game.ts clampPower)
  "mage-master": "spell-damage", // Mage Master's black mages: orbs, touch, great orbs' rings and the small burst (game.ts magePower)
  "transpose-seal": "own", // the seal's own burn (sealTickDamage): standing in it, the Wayfarer's buff reaches it as all her magic
});
// The seal's bonus a magic source of route "own" adds itself (0 for any other source, or outside the seal).
export function transposeMagic(save, source) {
  if (MAGIC_DAMAGE_SOURCES[source] !== "own") return 0;
  const b = transposeBonus(save); return b ? b.spellDamage : 0;
}
const BONUS = Object.freeze({ spellDamage: WEAPON_ARTS.arts.transpose.spellDamage, damageTaken: WEAPON_ARTS.arts.transpose.damageTaken });
function setBuff(game, on) { const K = game.weaponArts; K.buff = on; if (on) SEAL_BUFF.set(game.save, BONUS); else SEAL_BUFF.delete(game.save); }

function endHold(K) { K.hold.on = false; K.hold.held = 0; K.hurt = 0; } // Impact Crater's stored wrath goes with the hold
// Impact Crater (2026-11-30): health lost while its charge is held (game.ts update, after mitigation; plating soak included)
// stores wrath. Returns the total held now (0 when no Impact Crater charge is held).
export function noteArtHurt(game, amount) {
  const K = game?.weaponArts; if (!K?.hold?.on || K.art !== "impact-crater" || !(amount > 0)) return 0;
  K.hurt = (Number(K.hurt) || 0) + amount; return K.hurt;
}
// The wrath a held Impact Crater has stored: its bonus share (0..SKY_HAMMER.crater.wrath.cap).
export const artWrath = (game) => { const K = game?.weaponArts; return K?.hold?.on && K.art === "impact-crater" ? craterWrath(K.hurt, game.save?.maxHp) : 0; };
// A charge in progress is lost (a dodge, a knockdown, death): the stored charge stays; Attack must be let go first.
function cancelCharge(K) { endHold(K); K.fist.on = false; K.fist.held = 0; K.heldFor = 0; K.latch = true; }
// Drops everything in flight and the seal (a new area); keeps the stored charge.
function clearField(game) {
  const K = game.weaponArts; cancelCharge(K);
  K.windup.on = false; K.seal.on = false; K.seal.grow = 0; K.linger = 0; K.pikeOut = false; K.artRecord = null; setBuff(game, false);
  for (const s of K.shots) s.on = false;
  for (const s of K.streams) s.on = false;
  for (const f of K.flashes) f.life = 0;
}
export function clearWeaponArts(game) { if (game.weaponArts) { clearField(game); game.weaponArts.armed = false; game.weaponArts.full = false; game.weaponArts.presses = 0; } }
export const weaponArtArmed = (game) => !!game?.weaponArts?.armed && !!game.weaponArts.art && game.weaponArts.art === artOf(game);
// 0..1 while a charge is held (the Close View lean and the ring), else 0.
export const weaponArtCharge = (game) => game?.weaponArts?.hold?.on ? Math.max(.05, artFill(game.weaponArts.hold.held)) : 0;
export const liveArtShots = (game) => { let n = 0; for (const s of game.weaponArts?.shots || []) if (s.on) n++; return n; };
// Tim, 2026-11-13: while the Cinder Javelin flies (its awakened way home too) the pike is out of her hands (close-view.ts hides it).
// Tim: the throw can be cancelled (a dodge, another attack) at any time after the release: the pike is back in her hands at
// once and the javelin flies on, its awakened way home included, as a projectile.
const javelinOn = (K) => { for (const s of K?.shots || []) if (s.on && s.kind === "javelin") return true; return false; };
export const javelinInFlight = (game) => !!game?.weaponArts?.pikeOut && javelinOn(game.weaponArts);

function flash(K, kind, x, y, r, life = WEAPON_ARTS.flash.life, x0 = x, y0 = y) {
  let slot = K.flashes[0]; for (const f of K.flashes) { if (f.life <= 0) { slot = f; break; } if (f.life < slot.life) slot = f; }
  slot.life = life; slot.max = life; slot.kind = kind; slot.x = x; slot.y = y; slot.x0 = x0; slot.y0 = y0; slot.r = r;
}
function shotSlot(K) { let slot = K.shots[0]; for (const s of K.shots) { if (!s.on) return s; if (s.age > slot.age) slot = s; } return slot; } // full: the oldest gives way
const centre = (game) => ({ x: game.player.x + .5, y: game.player.y + .45 });

// ---------------------------------------------------------------- arming
// One accepted primary press (game.ts primaryAttack for a non-echo swing, fistPunch for a punch).
export function noteArtPress(game) {
  const id = artOf(game); if (!id) return false;
  const K = weaponArtsState(game);
  if (K.art !== id) { K.art = id; K.presses = 0; K.armed = false; K.full = false; cancelCharge(K); K.latch = false; }
  if (K.armed || WEAPON_ARTS.arts[id]?.hunger) return K.armed; // Titan's Hunger is armed by its hunger, never by presses (atlas-stone.ts)
  K.presses = Math.min(WEAPON_ARTS.arm.presses, K.presses + 1);
  if (K.presses >= WEAPON_ARTS.arm.presses) K.armed = true;
  return K.armed;
}
// Forestroke (brawler-spells.ts FORESTROKE; spell-cast.ts forestrokeMoves): the presses the art in hand still lacks before it
// could be released (0: armed already), or null when there is no art it can fire: none, Titan's Hunger (armed by its hunger), a
// held art (the Cyclone Heel, Broil: they run only while Attack is held), a charge already under way, or the weapon blocked now.
const forestrokeHeld = (id) => id === "ki-blast" || !!WEAPON_ARTS.arts[id]?.held;
export function artLack(game, now = 0) {
  const id = artOf(game), A = id ? WEAPON_ARTS.arts[id] : null; if (!id || A?.hunger || forestrokeHeld(id)) return null;
  const K = game.weaponArts; if (K?.hold?.on || (typeof game.artBlocked === "function" && game.artBlocked(now))) return null;
  if (K?.full && K.armed && K.art === id && heraldArt(game, id)) return null; // the Herald's ring is full already: nothing more Forestroke could give
  const n = WEAPON_ARTS.arm.presses; return !K || K.art !== id ? n : K.armed ? 0 : Math.max(0, n - Math.max(0, Number(K.presses) || 0));
}
// Forestroke fires the art at once, as if its presses had armed it and a charge held `held` s past the grace were let go (aimed
// where a release aims: game.artAim). A release that fizzles (Breach with nothing crippled, a ladder band on cooldown, a fizzled
// summoning) leaves the counter as it was and returns false. Fired, the stored charge is spent and the presses start from zero,
// as after any release; a "primed" flash lights at the weapon hand.
export function fireWeaponArt(game, now, held = 0) {
  if (artLack(game, now) == null) return false;
  const id = artOf(game), K = weaponArtsState(game); if (!K.where && typeof game.orreryWhere === "function") K.where = game.orreryWhere(); // made here: it belongs where she stands (as placeSeal)
  if (K.art !== id) { K.art = id; K.presses = 0; K.armed = false; K.full = false; cancelCharge(K); }
  if (heraldArt(game, id)) { // the Herald (herald.ts; Tim, 2026-12-28): Forestroke arms the ring at its full window, to let go standing or carry with a dash
    K.armed = true; K.presses = WEAPON_ARTS.arm.presses; K.full = true; const c = centre(game); flash(K, "primed", c.x, c.y, WEAPON_ARTS.flash.primed);
    game.message = HERALD_FULL.message; return true; }
  const was = { armed: K.armed, presses: K.presses, latch: K.latch, msg: game.message }, d = game.artAim(null);
  K.armed = true; K.presses = WEAPON_ARTS.arm.presses; K.hold.dx = d.x; K.hold.dy = d.y; K.hold.step = typeof game.artFistStep === "function" ? game.artFistStep(now) : 1;
  const ok = release(game, now, Math.max(0, Number(held) || 0));
  if (!ok) { K.armed = was.armed; K.presses = was.presses; K.latch = was.latch; return false; }
  K.latch = was.latch; // a cast is not a press: Attack held or not, the next charge needs only the next arming
  const c = centre(game); flash(K, "primed", c.x, c.y, WEAPON_ARTS.flash.primed);
  return true;
}
// The Herald's carried volley (herald.ts heraldDash; Tim, 2026-12-28: "you charge it and then if you dash... you have a volley of
// spears that fly with you"). heraldCharge: the window and share a release would have now, or null when no Herald charge is
// stored (or the weapon is blocked): armed but not yet held is the early window (as Forestroke's tap-and-let-go); a hold under
// way, the window it has reached. One reused record (no allocation). heraldSpendCharge: the charge is spent as a release spends
// it (the presses start over, Rapid Reload reads it), with no throw, no pose and no javelin: the volley rides with the flight.
// Forestroke's full ring (Tim, 2026-12-28: "Forestroke will give you all four of them"): a window of its own, `window`, whose rows
// are herald.ts HERALD.volley.rows[window] (the perfect count) at the perfect share; it plants HERALD.plant.primed of
// them (planting the most stays the timed perfect hold's). A hold that reaches the perfect window or overcharges is judged as it is.
export const HERALD_FULL = Object.freeze({ window: "primed", message: "Forestroke: the Herald's volley is armed, full.", release: "Forestroke's full volley!" });
const W_RANK = { early: 0, late: 1, primed: 2, perfect: 3, overcharge: 3 };
const HW = { w: "early", share: 0 };
function heraldWindow(K, w, share) { HW.w = w; HW.share = share; if (K.full && (W_RANK[w] ?? 0) < W_RANK.primed) { HW.w = HERALD_FULL.window; HW.share = Math.max(share, WEAPON_ARTS.charge.perfectShare); } return HW; }
const heraldArt = (game, id) => heraldOn(game) && (id === HERALD_ART || id === "cinder-javelin");
const CARRY = { w: "early", share: 0, held: 0 };
const heraldCarriable = (game, K) => !!K?.armed && !!K.art && K.art === artOf(game) && heraldOn(game) && (K.art === HERALD_ART || K.art === "cinder-javelin");
export function heraldCharge(game, now = 0) {
  const K = game?.weaponArts; if (!heraldCarriable(game, K) || (typeof game.artBlocked === "function" && game.artBlocked(now))) return null;
  const wd = typeof game.chargeWindow === "function" ? game.chargeWindow() : 1, held = K.hold.on ? Math.max(0, Number(K.hold.held) || 0) : 0;
  const hw = heraldWindow(K, artWindow(held, wd), artShare(held, wd)); CARRY.held = held; CARRY.w = hw.w; CARRY.share = hw.share; return CARRY;
}
export function heraldSpendCharge(game) {
  const K = game?.weaponArts; if (!heraldCarriable(game, K)) return false;
  const w = heraldWindow(K, K.hold.on ? artWindow(K.hold.held, typeof game.chargeWindow === "function" ? game.chargeWindow() : 1) : "early", 0).w;
  endHold(K); K.heldFor = 0; K.latch = true; K.armed = false; K.full = false; K.presses = 0; K.rr = typeof game.chargedRelease === "function" ? game.chargedRelease() : 0;
  game.message = w === "perfect" ? `Herald's volley rides with you: ${WEAPON_ARTS.messages.perfect}` : w === HERALD_FULL.window ? `Herald's volley rides with you: ${HERALD_FULL.release}` : "Herald's volley rides with you.";
  return true;
}
// The Iron Fists' press while the Cyclone Heel art is armed: the punch waits for Attack to be let go (a tap) or held past the grace (the spin) (game.ts fistPress). True: taken.
// Tim, 2026-11-30: "Three taps arm it. If you hold the third tap after it does the hit, the glyph should appear." The press that
// will arm the art (the third) waits the same way: let go, it is the punch it always was (and arms the art); held past the grace,
// it is the Cyclone Heel. The bladed primaries need nothing here: their third press arms at once and its hold charges.
export function artFistIntercept(game, now, dir, action) {
  const K = game.weaponArts; if (!K || !action || K.art !== "ki-blast" || artFor(game.save) !== "ki-blast") return false;
  if (!K.armed && K.presses < WEAPON_ARTS.arm.presses - 1) return false;
  if (K.fist.on || K.hold.on) return true; // already waiting or charging: the press is the same one
  const d = game.artAim(dir); K.fist.on = true; K.fist.held = 0; K.fist.action = action; K.fist.dx = d.x; K.fist.dy = d.y; K.fist.step = game.artFistStep(now); K.latch = false;
  return true;
}
// Each melee hit landed (game.ts primaryAttack): Transpose's seal grows, the time left never above `cap`.
export function artMeleeHit(game) {
  const S = game.weaponArts?.seal; if (!S?.on) return false;
  const T = WEAPON_ARTS.arts.transpose; S.left = Math.min(T.cap, S.left + T.perHit); return true;
}

// ---------------------------------------------------------------- the releases
function burst(game, x, y, r, amount, stun, knock, now) {
  let n = 0; for (const e of game.enemies) if (hittable(e) && inside(e, x, y, r)) { game.artBlow(e, amount, now, stun, x, y, knock); n++; }
  return n;
}
function release(game, now, held) {
  const K = game.weaponArts, id = K.art, A = WEAPON_ARTS.arts[id], H = K.hold, wd = typeof game.chargeWindow === "function" ? game.chargeWindow() : 1, w = artWindow(held, wd), share = artShare(held, wd), wrath = id === "impact-crater" ? craterWrath(K.hurt, game.save?.maxHp) : 0;
  const dx = H.dx, dy = H.dy, fistStep = H.step; endHold(K); K.latch = true;
  if (extOn(game)) { // Extinction's ladder (extinction.ts extinctionRelease): false keeps the charge stored (nothing near)
    if (game.artBlocked(now) || !game.extinctionRelease(now, held)) return false;
    K.armed = false; K.presses = 0; K.rr = typeof game.chargedRelease === "function" ? game.chargedRelease() : 0; return true;
  }
  if (hawkOn(game)) { // Night Hawk's ladder (night-hawk.ts nightHawkRelease): every band spends the stored charge
    if (game.artBlocked(now) || !game.nightHawkRelease(now, held)) return false;
    K.armed = false; K.presses = 0; K.rr = typeof game.chargedRelease === "function" ? game.chargedRelease() : 0; return true;
  }
  if (bladeOn(game)) { // the Trephining Blade's ladder (trephining-blade.ts bladeRelease): false keeps the charge (on cooldown, no blood)
    if (game.artBlocked(now) || !game.bladeRelease(now, held)) return false;
    K.armed = false; K.presses = 0; K.rr = typeof game.chargedRelease === "function" ? game.chargedRelease() : 0; return true;
  }
  if (rampartOn(game)) { // the Rampart Staff's ladder (rampart-staff.ts rampartRelease): false keeps the charge (a band on cooldown)
    if (game.artBlocked(now) || !game.rampartRelease(now, held)) return false;
    K.armed = false; K.presses = 0; K.rr = typeof game.chargedRelease === "function" ? game.chargedRelease() : 0; return true;
  }
  if (censerOn(game)) { // the Charnel Censer's ladder (charnel-censer.ts censerRelease): false keeps the charge (on cooldown, or no heap for the burst)
    if (game.artBlocked(now) || !game.censerRelease(now, held)) return false;
    K.armed = false; K.presses = 0; K.rr = typeof game.chargedRelease === "function" ? game.chargedRelease() : 0; return true;
  }
  if (ladderOn(game)) { // Mage Master's ladder (mage-master.ts mageRelease): false keeps the charge stored (a fizzle)
    if (game.artBlocked(now) || !game.mageRelease(now, held)) return false;
    K.armed = false; K.presses = 0; K.rr = typeof game.chargedRelease === "function" ? game.chargedRelease() : 0; return true;
  }
  const hw = heraldWindow(K, w, share); // the Herald: a ring Forestroke armed full is let go at its full window (HERALD_FULL)
  if (id === HERALD_ART) { // the Herald's volley (herald.ts heraldVolley): false keeps the charge stored
    if (game.artBlocked(now) || !game.heraldRelease(now, hw.w, hw.share)) return false;
    K.armed = false; K.full = false; K.presses = 0; K.rr = typeof game.chargedRelease === "function" ? game.chargedRelease() : 0; game.artVisual(now, game.artAim(null), "cinder-javelin", WEAPON_ARTS.arts["cinder-javelin"].poseMs * .6);
    if (hw.w === HERALD_FULL.window) game.message = `Herald's volley: ${HERALD_FULL.release}`; else if (w === "perfect") game.message = `Herald's volley: ${WEAPON_ARTS.messages.perfect}`; else if (w === "overcharge") game.message = `Herald's volley: ${WEAPON_ARTS.messages.overcharge}`;
    return true;
  }
  if (!A || game.artBlocked(now)) return false; // fizzles; the charge stays stored
  K.armed = false; K.presses = 0;
  K.rr = typeof game.chargedRelease === "function" ? game.chargedRelease() : 0; // hit-cast-passives.ts Rapid Reload: an art is a charged release (game.ts artBlow reads it)
  const power = Math.max(0, Number(game.artPower(now)) || 0) * share * (A.share ?? 1); // A.share: the art's own weight (balance)
  if (id === "lava-slash") {
    // 2026-11-14: the dash is travelled (game.artRush); the slam lands on arrival (landLavaSlash). In the air, or with nothing
    // to cross, it lands at once as before.
    const c0 = centre(game), d = game.artRushBegin(now, A.dash, A.stop, power);
    if (d) landLavaSlash(game, now, d, power, c0.x, c0.y);
  } else if (id === "blade-stream") {
    startBladeStream(game, now, power);
  } else if (id === "cinder-javelin") {
    const d = game.artAim(null), W = K.windup; W.on = true; W.left = A.windup; W.dx = d.x; W.dy = d.y; W.power = power;
    game.artVisual(now, d, id, A.poseMs); K.pikeOut = true; K.artRecord = game.player.attackVisual || null; // thrown: out of her hands until it is home or she cancels the throw
    if (heraldOn(game)) game.heraldRelease(now, hw.w, hw.share); // the Herald: the volley flies with the javelin
    K.full = false;
  } else if (id === "transpose") {
    placeSeal(game, now, w, power);
  } else if (id === "impact-crater") { // sky-hammer.ts: the crater and its ring of spears; the wrath stored while charging multiplies both
    const d = game.artAim(null), magic = (typeof game.hammerMagicPower === "function" ? game.hammerMagicPower() : 0) * share * (A.share ?? 1) * (1 + wrath);
    craterRelease(game, now, d, power * (1 + wrath), magic, wrath); game.artVisual(now, d, id, A.poseMs);
    K.lastWrath = wrath;
  } else if (id === "breach") { // drivers-whip.ts: every crippled foe near her explodes; nothing crippled keeps the charge
    if (!breachRelease(game, now, power)) { K.armed = true; K.presses = WEAPON_ARTS.arm.presses; game.message = BREACH.messages.none; return false; }
    game.artVisual(now, game.artAim(null), id, A.poseMs);
  }
  if (w === "perfect") game.message = `${A.name}: ${WEAPON_ARTS.messages.perfect}`;
  else if (w === "overcharge") game.message = `${A.name}: ${WEAPON_ARTS.messages.overcharge}`;
  return true;
}
// Blade Stream's storm round the Wayfarer with `power` in all (the oldest stream gives way when the pool is full). Night Hawk's
// full release starts it through here too (night-hawk.ts), with `grow` tiles more radius while its tornado flock circles.
export function startBladeStream(game, now, power, grow = 0) {
  const K = weaponArtsState(game), A = WEAPON_ARTS.arts["blade-stream"];
  let slot = K.streams[0]; for (const s of K.streams) { if (!s.on) { slot = s; break; } if (s.age > slot.age) slot = s; }
  slot.on = true; slot.n = A.hits; slot.every = A.span / A.hits; slot.tick = 0; slot.power = power / A.hits; slot.age = 0; slot.grow = Math.max(0, Number(grow) || 0);
  const d = game.artAim(null); game.artVisual(now, d, "blade-stream", A.poseMs);
  game.awakenedRelease?.("blade-stream", now, false); // awakened-arts.ts: awakened Fourfold Daggers also throw a ring of blades
  return slot;
}
// Transpose's seal set round the Wayfarer by a release in window `w` (a new seal replaces the old, its time stacked: transpose.stack). Mage Master's small band
// sets it through here too (mage-master.ts).
// `power`: the seal's power for its burn (transpose.burn): the release's; unset (Mage Master's early seal), an early release's.
export function placeSeal(game, now, w, power = NaN) {
  const K = weaponArtsState(game), A = WEAPON_ARTS.arts.transpose, c = centre(game), S = K.seal;
  if (!K.where && typeof game.orreryWhere === "function") K.where = game.orreryWhere(); // a seal set before the first frame belongs to where she stands (as fireKiShot's pool)
  const fresh = Math.min(A.cap, sealBase(w) * relicStatusDuration(game.save)) /* the Timemaster's Garb: a ground field, once as it is laid (never past its cap) */, was = S.on ? Math.max(0, Number(S.left) || 0) : 0;
  S.left = was > 0 ? Math.max(was, fresh, Math.min(A.stack, was + fresh)) : fresh; // `stack`: a seal laid over a standing one adds its time, up to `stack` s (never shorter than either)
  S.on = true; S.x = c.x; S.y = c.y; S.age = 0;
  S.power = Number.isFinite(power) ? Math.max(0, power) : Math.max(0, Number(game.artPower?.(now)) || 0) * WEAPON_ARTS.charge.early[0]; S.tick = A.burn.tick; // its burn: the first tick a full `tick` after it is laid
  flash(K, "seal", c.x, c.y, sealRadius(game)); game.artVisual(now, game.artAim(null), "transpose", A.poseMs);
}
// Lava Slash's slam on arrival: the blade comes down `reach` ahead along the heading and the ground erupts within `radius`
// (the lava streak back to where the dash set off, c0, if it went anywhere). Runs from release (no travel) or game.ts
// artRushLand; after a reload the runtime state is made afresh (only the rush is saved).
export function landLavaSlash(game, now, d, power, x0, y0) {
  const A = WEAPON_ARTS.arts["lava-slash"], K = weaponArtsState(game), c = centre(game), x = c.x + d.x * A.reach, y = c.y + d.y * A.reach;
  if (Math.hypot(c.x - x0, c.y - y0) > .2) flash(K, "dash", c.x, c.y, .35, WEAPON_ARTS.flash.dash, x0, y0);
  burst(game, x, y, A.radius, power, A.stun, A.knock, now); flash(K, "eruption", x, y, A.radius);
  game.severSharpen?.(now); // hit-cast-passives.ts SEVERED: the landed slam sharpens the blade
  game.artVisual(now, d, "lava-slash", A.poseMs);
}
// A rush cut short (a dodge, a stun, a jump, death, leaving the area): no blow, and the charge it spent is stored again (as a
// charge cancelled while held keeps it), so Attack held through the cancel must be let go before a new charge.
export function refundArtCharge(game, id) {
  if (!WEAPON_ARTS.arts[id]) return false; const K = weaponArtsState(game);
  if (K.art !== id && artFor(game.save) !== id) return false;
  K.art = id; K.armed = true; K.presses = WEAPON_ARTS.arm.presses; cancelCharge(K); return true;
}
// The Ki Blast item's shot (ki-blast.ts fireKiBlast): from the Wayfarer along `d` with `power`, in the shot pool (the oldest gives
// way when it is full). Runs on tickWeaponArts like the art's own shots did.
export function fireKiShot(game, power, d) {
  const K = weaponArtsState(game), A = WEAPON_ARTS.kiShot, c = centre(game), s = shotSlot(K), dx = Number(d?.x) || 0, dy = Number(d?.y) || 0; K.rr = 0; // no charged release
  if (!K.where && typeof game.orreryWhere === "function") K.where = game.orreryWhere(); // a pool made by this shot belongs to where she stands (tickWeaponArts clears it on a move)
  s.on = true; s.kind = "ki"; s.x = c.x + dx * .45; s.y = c.y + dy * .45; s.dx = dx; s.dy = dy; s.left = A.range; s.speed = A.speed;
  s.power = Math.max(0, Number(power) || 0); s.n = 0; s.air = false; s.back = false; s.age = 0; for (let i = 0; i < s.hit.length; i++) s.hit[i] = "";
  game.artVisual?.(game.lastUpdateNow || 0, { x: dx, y: dy }, "ki-blast", A.poseMs);
  return s;
}
// The Ki Blast item's charged tiers (ki-blast.ts): a woven or orbiting blast bursts as the tap's shot does (its burst, stun and
// knock, in the arts' flash pool), and the beam and the shockwave strike one foe at a time; both with the Ki Blast's own flag
// (never Severed). `kiHittable`: the arts' own foe test.
export const kiHittable = (e) => hittable(e);
export function kiBurstAt(game, x, y, power, now) {
  const K = weaponArtsState(game), A = WEAPON_ARTS.kiShot; if (!K.where && typeof game.orreryWhere === "function") K.where = game.orreryWhere();
  let n = 0; game._kiHit = true; try { n = burst(game, x, y, A.burst, Math.max(0, Number(power) || 0), A.stun, A.knock, now); } finally { game._kiHit = false; }
  flash(K, "ki", x, y, A.burst); return n;
}
export function kiStrike(game, e, power, now, stun, x, y, knock) { game._kiHit = true; try { return game.artBlow(e, Math.max(0, Number(power) || 0), now, stun, x, y, knock); } finally { game._kiHit = false; } }
function launchJavelin(game) {
  const K = game.weaponArts, W = K.windup, A = WEAPON_ARTS.arts["cinder-javelin"], c = centre(game), s = shotSlot(K);
  W.on = false;
  s.on = true; s.kind = "javelin"; s.x = c.x + W.dx * .5; s.y = c.y + W.dy * .5; s.dx = W.dx; s.dy = W.dy; s.left = A.range; s.speed = A.speed;
  s.power = W.power; s.n = 0; s.air = false; s.back = false; s.age = 0; for (let i = 0; i < s.hit.length; i++) s.hit[i] = "";
}
// Awakened Cinder Pike with Cinder Javelin (AWAKENED_ARTS.moves.lance.up): where the throw would end, the pike turns for home
// at `returnShare` of its power, its hit list cleared (every foe may be struck again). False: it ends as ever.
function turnBack(game, s) {
  if (s.kind !== "javelin" || s.back || !awakenedUp(game.save, "lance")) return false;
  s.on = true; s.back = true; s.n = 0; for (let i = 0; i < s.hit.length; i++) s.hit[i] = "";
  s.power *= AWAKENED_ARTS.moves.lance.up.returnShare; s.left = WEAPON_ARTS.arts["cinder-javelin"].range + 2; return true; // never further than the throw and a little
}
// The way home: toward the Wayfarer each step; caught within `catch` of her; a wall ends it; at most the hit list's foes.
function tickReturn(game, s, dt, now) {
  const K = game.weaponArts, A = WEAPON_ARTS.arts["cinder-javelin"], step = WEAPON_ARTS.view.step, dist = Math.min(s.left, s.speed * dt), n = Math.max(1, Math.ceil(dist / step)), d = dist / n;
  for (let i = 0; i < n; i++) {
    const c = centre(game), hx = c.x - s.x, hy = c.y - s.y, hd = Math.hypot(hx, hy);
    if (hd <= .5) { s.on = false; return; } // back in hand
    s.dx = hx / hd; s.dy = hy / hd; const nx = s.x + s.dx * d, ny = s.y + s.dy * d;
    if (!game.artOpen(nx, ny)) { s.on = false; flash(K, "javelin", s.x, s.y, .5); return; }
    s.x = nx; s.y = ny; s.left -= d;
    for (const e of game.enemies) {
      if (s.n >= s.hit.length || !hittable(e) || wasHit(s, e.id) || Math.hypot(e.x + .5 - s.x, e.y + .45 - s.y) >= A.radius + enemyBodyRadius(e)) continue;
      s.hit[s.n++] = e.id; game.artBlow(e, s.power, now, A.stun, s.x - s.dx, s.y - s.dy, 0);
    }
  }
  if (s.left <= 1e-6) s.on = false;
}
const wasHit = (s, id) => { for (let i = 0; i < s.n; i++) if (s.hit[i] === id) return true; return false; };
function tickShot(game, s, dt, now) {
  const K = game.weaponArts, step = WEAPON_ARTS.view.step; s.age += dt;
  if (s.back) { tickReturn(game, s, dt, now); return; }
  const dist = Math.min(s.left, s.speed * dt), n = Math.max(1, Math.ceil(dist / step)), d = dist / n;
  for (let i = 0; i < n; i++) {
    const nx = s.x + s.dx * d, ny = s.y + s.dy * d;
    if (!game.artOpen(nx, ny)) { end(game, s, now); return; }
    s.x = nx; s.y = ny; s.left -= d;
    if (s.kind === "ki") {
      const A = WEAPON_ARTS.kiShot;
      for (const e of game.enemies) if (hittable(e) && Math.hypot(e.x + .5 - s.x, e.y + .45 - s.y) < A.radius + enemyBodyRadius(e)) { end(game, s, now); return; }
    } else {
      const A = WEAPON_ARTS.arts["cinder-javelin"];
      for (const e of game.enemies) {
        if (!hittable(e) || wasHit(s, e.id) || Math.hypot(e.x + .5 - s.x, e.y + .45 - s.y) >= A.radius + enemyBodyRadius(e)) continue;
        s.hit[s.n++] = e.id; game.artBlow(e, s.power, now, A.stun, s.x - s.dx, s.y - s.dy, A.knock);
        if (s.n >= A.pierce) { if (!turnBack(game, s)) { flash(K, "javelin", s.x, s.y, .6); s.on = false; } return; }
      }
    }
  }
  if (s.left <= 1e-6) end(game, s, now);
}
function end(game, s, now) {
  const K = game.weaponArts; s.on = false;
  if (s.kind === "ki") { const A = WEAPON_ARTS.kiShot; game._kiHit = true; try { burst(game, s.x, s.y, A.burst, s.power, A.stun, A.knock, now); } finally { game._kiHit = false; } flash(K, "ki", s.x, s.y, A.burst); }
  else if (!turnBack(game, s)) flash(K, "javelin", s.x, s.y, .5);
}
function tickStream(game, st, dt, now) {
  const A = WEAPON_ARTS.arts["blade-stream"]; st.age += dt; st.tick -= dt;
  while (st.on && st.tick <= 0) {
    const c = centre(game); burst(game, c.x, c.y, A.radius + (st.grow || 0), st.power, A.stun, 0, now);
    st.tick += st.every; if (--st.n <= 0) st.on = false;
  }
}

// Transpose's burn (transpose.burn): every `tick` s each foe inside the seal takes sealTickDamage through game.artBlow (the
// weapon's glyphs and on-hit, never a charged release: Rapid Reload is held off for the tick). No allocation.
function sealBurn(game, K, S, dt, now) {
  const B = WEAPON_ARTS.arts.transpose.burn; S.tick -= dt;
  if (S.tick > 0) return;
  let n = 0; const R = sealRadius(game), rr = K.rr;
  try {
    K.rr = 0;
    while (S.tick <= 0 && n < B.maxTicks) {
      S.tick += B.tick; n++;
      const dmg = sealTickDamage(game, S); if (!(dmg > 0) || typeof game.artBlow !== "function") continue;
      for (const e of game.enemies || []) if (hittable(e) && inside(e, S.x, S.y, R)) game.artBlow(e, dmg * relicStatusDamage(game.save) /* the Garb: a ground field's damage over time */, now, 0, S.x, S.y, 0, false /* damage over time: no Imbue */);
    }
  } finally { K.rr = rr; }
  if (S.tick <= 0) S.tick = B.tick; // a long frame: the rest are dropped, never banked
}

// ---------------------------------------------------------------- the frame
// Every frame while game.weaponArts exists. `held`: whether the charge's button (or Attack) is down.
export function tickWeaponArts(game, dt, now, held) {
  const K = game.weaponArts; if (!K) return;
  const p = game.player, where = game.orreryWhere(), C = WEAPON_ARTS.charge, G = WEAPON_ARTS.hold.grace;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  if (K.where !== where) { clearField(game); K.where = where; }
  const id = artOf(game);
  if (id !== K.art) { K.art = id; K.presses = 0; K.armed = false; K.full = false; cancelCharge(K); }
  for (const f of K.flashes) if (f.life > 0) f.life = Math.max(0, f.life - dt);
  const H = K.hold, F = K.fist;
  if (!(p.hp > 0) || now < (p.stunnedUntil || 0) || (now < (p.dodgeUntil || 0) && (F.on || typeof game.artDodgeHold !== "function" || !game.artDodgeHold()))) { if (H.on || F.on || K.heldFor > 0) cancelCharge(K); } // a dodge keeps a charge only where game.artDodgeHold says (mage-master.ts mageDriftHold: Mage Master with Drift Field, Tim 2026-12-30)
  else if (!held) {
    K.heldFor = 0; K.latch = false;
    if (F.on) { F.on = false; game.artFistTap(now, { x: F.dx, y: F.dy }, F.step); } // a tap: the punch it would always have been
    else if (H.on) release(game, now, H.held);
  } else if (!K.latch && id) {
    K.heldFor += dt;
    if (F.on) { F.held += dt; if (F.held >= G) { F.on = false; // held past the grace: the held Cyclone Heel (game.ts cycloneHoldBegin); blocked, the punch it would have been
      if (typeof game.cycloneHoldBegin === "function" && game.cycloneHoldBegin(now, { x: F.dx, y: F.dy }, F.action)) { K.armed = false; K.presses = 0; K.latch = true; K.rr = 0; }
      else { K.latch = true; game.artFistTap(now, { x: F.dx, y: F.dy }, F.step); } } }
    else if (H.on && extOn(game)) { H.held += dt; if (game.extinctionHoldTick(dt, now, H.held)) release(game, now, H.held); } // Extinction's ladder: real seconds (Gathered Breath moves its bands); held to its cap it releases itself
    else if (H.on && hawkOn(game)) { H.held += dt; if (game.nightHawkHoldTick(dt, now, H.held)) release(game, now, H.held); } // Night Hawk's ladder: real seconds (Gathered Breath moves its bands); held to its cap it releases itself
    else if (H.on && bladeOn(game)) { H.held += dt; if (game.bladeHoldTick(dt, now, H.held)) release(game, now, H.held); } // the Trephining Blade's ladder: real seconds (Gathered Breath moves its bands); held to its end it releases itself
    else if (H.on && rampartOn(game)) { H.held += dt; if (game.rampartHoldTick(dt, now, H.held)) release(game, now, H.held); } // the Rampart Staff's ladder: real seconds (Gathered Breath moves its bands); held to its end it releases itself
    else if (H.on && censerOn(game)) { H.held += dt; if (game.censerHoldTick(dt, now, H.held)) release(game, now, H.held); } // the Charnel Censer's ladder: real seconds (Gathered Breath moves its bands); the full releases itself at its end
    else if (H.on && ladderOn(game)) { H.held += dt; if (game.mageHoldTick(dt, now, H.held)) release(game, now, H.held); } // Mage Master's ladder: real seconds (its bands take Gathered Breath); held to its cap it releases itself
    else if (H.on) { H.held += dt / (game.chargeQuicken ? game.chargeQuicken(C.perfect[0]) : 1); if (H.held >= C.max) release(game, now, H.held); } // Gathered Breath: the charge fills sooner
    else if (id === "broil" && K.armed && K.heldFor >= G && !game.artBlocked(now)) { // Technomancer's Broil: held past the grace, the charge is spent and the hold begins (game.ts broilHoldBegin)
      if (typeof game.broilHoldBegin === "function" && game.broilHoldBegin(now)) { K.armed = false; K.presses = 0; K.rr = 0; } K.latch = true; }
    else if (id === "titans-hunger" && K.armed && K.heldFor >= G && !game.artBlocked(now)) { // Titan's Hunger: held past the grace with the hunger full, the stone is consumed (game.ts atlasConsumeBegin)
      if (typeof game.atlasConsumeBegin === "function" && game.atlasConsumeBegin(now)) { K.armed = false; K.presses = 0; K.rr = 0; } K.latch = true; }
    else if (id !== "ki-blast" && id !== "broil" && id !== "titans-hunger" && K.armed && K.heldFor >= G && !game.artBlocked(now)) { H.on = true; H.held = 0; } // aimed when let go
  }
  if (K.pikeOut && (now < (p.dodgeUntil || 0) || p.attackVisual !== K.artRecord || (!K.windup.on && !javelinOn(K)))) { K.pikeOut = false; K.artRecord = null; } // cancelled, or home
  const W = K.windup; if (W.on) { if (!(p.hp > 0)) W.on = false; else if ((W.left -= dt) <= 0) launchJavelin(game); }
  for (const s of K.shots) if (s.on) tickShot(game, s, dt, now);
  for (const st of K.streams) if (st.on) tickStream(game, st, dt, now);
  const S = K.seal, T = WEAPON_ARTS.arts.transpose;
  if (S.on) { S.age += dt; S.left -= dt; if (S.left <= 0) { S.on = false; S.left = 0; } }
  if (S.on) sealBurn(game, K, S, dt, now);
  const within = S.on && Math.hypot(p.x + .5 - S.x, p.y + .45 - S.y) <= sealRadius(game); // grown by empowered mages (Mage Master)
  K.linger = within ? T.linger : Math.max(0, K.linger - dt);
  const buff = within || K.linger > 0; if (buff !== K.buff || (buff && !SEAL_BUFF.has(game.save))) setBuff(game, buff);
}

// ---------------------------------------------------------------- presentation (standard view; Close View draws it on the floor)
function ring(ctx, x, y, R, held, C, still, t, wd = 1) { // `wd`: Gathered Breath's wider window, drawn as it is judged
  const W = WEAPON_ARTS.charge, top = -Math.PI / 2, k = artFill(held), w = artWindow(held, wd), a0 = top + Math.PI * 2 * perfectLo(W.perfect[0], W.perfect[1], wd) / W.max, a1 = top + Math.PI * 2 * perfectHi(W.perfect[0], W.perfect[1], wd) / W.max;
  drawRingBacking(ctx, x, y, R, Math.max(3, R * .12) * .6); // the shared ring's dark bed (charge-ring.ts), so it reads over busy effects
  ctx.lineCap = "butt"; ctx.globalAlpha = .45; ctx.strokeStyle = C.track; ctx.lineWidth = Math.max(3, R * .12); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  ctx.globalAlpha = .95; ctx.strokeStyle = C.perfect; ctx.beginPath(); ctx.arc(x, y, R, a0, a1); ctx.stroke();
  ctx.strokeStyle = w === "perfect" ? C.perfect : C.ring; ctx.lineWidth = Math.max(2, R * .07); ctx.beginPath(); ctx.arc(x, y, R, top, top + Math.PI * 2 * k); ctx.stroke();
  if (w === "perfect") { ctx.globalAlpha = still ? .5 : .35 + .25 * Math.sin(t * 20); ctx.strokeStyle = C.perfect; ctx.lineWidth = Math.max(2, R * .05); ctx.beginPath(); ctx.arc(x, y, R * 1.12, 0, 7); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// The charge ring's colours turned bright gold by Impact Crater's wrath `k` (0..1): one fixed record, rewritten in place (no allocation).
const WRATH_C = { ring: "", track: "", perfect: "" }, mix = (a, b, k) => { const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); let o = "#"; for (let i = 0; i < 3; i++) o += Math.round(p(a, i) + (p(b, i) - p(a, i)) * k).toString(16).padStart(2, "0"); return o; };
function wrathColors(C, k) { WRATH_C.ring = mix(C.ring, SKY_HAMMER.look.wrath, k); WRATH_C.track = mix(C.track, "#5a4210", k); WRATH_C.perfect = mix(C.perfect, "#fff6c8", k * .7); return WRATH_C; }
function star(ctx, x, y, r) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .28 : r; i ? ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : ctx.moveTo(x + q, y); } ctx.closePath(); ctx.fill(); }
// The art's charge ring at her feet (px, py): the arts' own window and pulse; Mage Master's, Extinction's and Night Hawk's
// ladders draw their own rings (mage-master.ts, extinction.ts, night-hawk.ts).
function artRing(ctx, game, px, py, s, t, still) {
  const K = game.weaponArts, C = WEAPON_ARTS.colors, V = WEAPON_ARTS.view; if (ladderOn(game) || extOn(game) || hawkOn(game) || bladeOn(game)) return;
  const wr = K.art === "impact-crater" ? craterWrath(K.hurt, game.save?.maxHp) / SKY_HAMMER.crater.wrath.cap : 0;
  if (wr > 0) { ctx.globalAlpha = .18 + .4 * wr; ctx.fillStyle = SKY_HAMMER.look.wrath; ctx.beginPath(); ctx.arc(px, py, s * V.ring * (1 + .25 * wr), 0, 7); ctx.fill(); ctx.globalAlpha = 1; } // Impact Crater's stored wrath: the ring glows brighter gold
  ring(ctx, px, py, s * V.ring, K.hold.held, wr > 0 ? wrathColors(C, wr) : C, still, t, typeof game.chargeWindow === "function" ? game.chargeWindow() : 1);
}
// The ring alone (combat-visuals.ts draws it last, over every effect).
export function drawArtRing(ctx, game, toScreen, s, t) {
  const K = game?.weaponArts, p = game?.player; if (!K?.hold?.on || !p) return;
  const [px, py] = toScreen(centre(game)), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.save(); try { artRing(ctx, game, px, py, s, t, still); } finally { ctx.restore(); }
}
// Transpose's seal, painted on the ground (Tim, 2026-12-16): renderer.ts render calls this in its ground pass, before the
// telegraphs, projectiles, pickups and actors are drawn, in world pixels (`s` px a tile); Close View's ground texture captures
// the same pass, so both views walk over it. Returns the ring layers drawn (0: none; tests).
export function drawTransposeGround(ctx, game, s, now = 0) {
  const K = game?.weaponArts, S = K?.seal; if (!S?.on || !(s > 0)) return 0;
  const fade = Math.min(1, S.left / .6, S.age / .2), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  void now; return drawTransposeSigil(ctx, S.x * s, S.y * s, sealRadius(game) * s, S.age, fade, K.buff, still, game.presentation?.effectiveQuality === "low", WEAPON_ARTS.colors);
}
// One pass over the fixed pools; no allocation. Reduced motion and safe mode stop the turning and pulsing.
export function drawWeaponArts(ctx, game, toScreen, s, t) {
  const K = game.weaponArts; if (!K) return;
  const C = WEAPON_ARTS.colors, V = WEAPON_ARTS.view, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), p = game.player;
  ctx.save(); try {
    // (the seal's sigil is a ground decal: drawTransposeGround, from the renderer's ground pass, under the actors)
    for (const f of K.flashes) { if (!(f.life > 0)) continue; const k = f.life / f.max, [x, y] = toScreen(f), R = f.r * s * (still ? 1 : 1.15 - .3 * k);
      if (f.kind === "dash") { const [x0, y0] = toScreen({ x: f.x0, y: f.y0 }); ctx.globalAlpha = .7 * k; ctx.strokeStyle = C.lava; ctx.lineCap = "round"; ctx.lineWidth = Math.max(3, s * .28 * k); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); continue; }
      const fill = f.kind === "eruption" ? C.lava : f.kind === "ki" ? C.ki : f.kind === "seal" ? C.seal : f.kind === "primed" ? C.primed : C.pikeTrail, line = f.kind === "eruption" ? C.lavaCore : f.kind === "ki" ? C.kiCore : f.kind === "seal" ? C.sealCore : f.kind === "primed" ? C.primedCore : C.pikeHead;
      ctx.globalAlpha = .4 * k; ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      ctx.globalAlpha = k; ctx.strokeStyle = line; ctx.lineWidth = Math.max(2, s * .09 * k); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
      if (f.kind === "eruption") { ctx.strokeStyle = C.ember; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i * 2 * Math.PI / 7 + .4; ctx.moveTo(x + Math.cos(a) * R * .15, y + Math.sin(a) * R * .15); ctx.lineTo(x + Math.cos(a) * R * .9, y + Math.sin(a) * R * .9); } ctx.stroke(); // the cracks
        ctx.fillStyle = C.lavaCore; for (let i = 0; i < 6; i++) { const a = i * 1.05, h = (1 - k) * s * (.6 + .3 * (i % 3)); ctx.fillRect(x + Math.cos(a) * R * .5 - s * .04, y + Math.sin(a) * R * .5 - h - s * .04, s * .08, s * .08); } } // flung embers
    }
    for (const st of K.streams) { if (!st.on) continue; const [x, y] = toScreen(centre(game)), R = (WEAPON_ARTS.arts["blade-stream"].radius + (st.grow || 0)) * s, a0 = still ? st.n : st.age * 22;
      ctx.lineCap = "round"; for (let i = 0; i < 5; i++) { const a = a0 + i * 2 * Math.PI / 5, r = R * (.45 + .45 * ((i * 37 + st.n * 11) % 10) / 10); ctx.globalAlpha = .85; ctx.strokeStyle = i % 2 ? C.stream : C.streamCore; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.arc(x, y, r, a, a + .9); ctx.stroke(); }
      ctx.globalAlpha = .18; ctx.fillStyle = C.streamCore; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); }
    const W = K.windup;
    if (W.on) { const [x, y] = toScreen(centre(game)), L = s * 1.4, bx = x - W.dx * s * .55, by = y - W.dy * s * .55 - s * .25; // the pike drawn back over the shoulder
      ctx.globalAlpha = 1; ctx.strokeStyle = C.pike; ctx.lineWidth = Math.max(3, s * .08); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(bx - W.dx * L * .3, by - W.dy * L * .3); ctx.lineTo(bx + W.dx * L * .7, by + W.dy * L * .7); ctx.stroke();
      ctx.fillStyle = C.pikeHead; ctx.beginPath(); ctx.arc(bx + W.dx * L * .7, by + W.dy * L * .7, s * .09, 0, 7); ctx.fill(); }
    for (const sh of K.shots) { if (!sh.on) continue; const [x, y] = toScreen(sh), lift = sh.air ? s * .5 : 0;
      if (sh.kind === "javelin") { const L = s * 1.3; ctx.globalAlpha = .5; ctx.strokeStyle = C.pikeTrail; ctx.lineWidth = Math.max(3, s * .14); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - sh.dx * L * 1.6, y - sh.dy * L * 1.6); ctx.lineTo(x, y); ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = C.pike; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(x - sh.dx * L, y - sh.dy * L); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = C.pikeHead; ctx.beginPath(); ctx.moveTo(x + sh.dx * s * .3, y + sh.dy * s * .3); ctx.lineTo(x - sh.dy * s * .1, y + sh.dx * s * .1); ctx.lineTo(x + sh.dy * s * .1, y - sh.dx * s * .1); ctx.closePath(); ctx.fill(); }
      else { const r = s * WEAPON_ARTS.kiShot.radius * (sh.air ? 1.2 : 1); ctx.globalAlpha = .35; ctx.fillStyle = C.ki; ctx.beginPath(); ctx.arc(x, y - lift, r * 1.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = C.kiCore; ctx.beginPath(); ctx.arc(x, y - lift, r * .6, 0, 7); ctx.fill(); ctx.strokeStyle = C.ki; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.arc(x, y - lift, r, 0, 7); ctx.stroke(); }
    }
    const [px, py] = toScreen(centre(game));
    if (K.hold.on) { if (!CHARGE_RING_PASS.deferred) artRing(ctx, game, px, py, s, t, still); } // (combat-visuals.ts draws it last, over every effect)
    else if (K.armed && K.art && p.hp > 0) { const side = p.facing === "left" ? -1 : 1, gx = px + side * s * .3, gy = py - s * V.glint, k = still ? 1 : .75 + .25 * Math.sin(t * 5); // the armed glint at the weapon hand
      ctx.globalAlpha = .9 * k; ctx.fillStyle = C.glint; star(ctx, gx, gy, s * .13 * k); ctx.globalAlpha = .3 * k; ctx.beginPath(); ctx.arc(gx, gy, s * .12, 0, 7); ctx.fill(); }
  } finally { ctx.restore(); }
}
