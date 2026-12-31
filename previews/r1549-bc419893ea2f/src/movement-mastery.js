// Movement Mastery and God Hand (Tim, 2026-12-27): two Transit Lattice passives that make dodge play work with a build
// instead of beside it. Tim: "his bursts now kill everything before the Ascetic Headdress's Smite spikes even land... dodge bursts
// [should] feed whatever damage type or ability your build uses", and "a passive for the iron fist so that... when you attack... it
// does all your dodge burst passives... so the fists and melee weapons actively are fire".
//
// MOVEMENT MASTERY (MOVEMENT_MASTERY; `field:movement-mastery`, the Lattice's General group). Every dodge pop (game.ts DODGE_BURST:
// Ember Wake, Afterimage, Thunder Step, Bramble Wake's roots, Worm's and Rift Upheaval, Vesper, the Boss Echoes' pops, Shear Line's
// cuts and the Tithe's collection) that strikes a foe also feeds the build's own mechanic, its AFFINITY: the first rule of `order`
// the Wayfarer's gear, spells or stats meet (masteryAffinity; Tim, 2026-12-27, named each one). The pop's damage is unchanged.
//   smite    the Ascetic's Headdress. In Smite mode each pop lays `share` of its damage again as Smite on its foe; a foe a pop fells
//            hands `inherit` of its Smite to the nearest foe within `reach`; in either mode a dodge whose pops land fills the
//            Viscera gauge by `gauge` (once every `gaugeGapMs`). ascetic-headdress.ts smiteFeed, smiteHandOn, gaugeFeed.
//   static   the Bender's Gourd (Tim, 2026-12-29: Static Tide): foes a pop strikes are Soaked (the Cloudfront's status) and build static
//            charge, as do her water blows on Soaked foes; a full foe discharges, arcing through the Soaked foes near it (gourd-static.ts).
//            With the Cloudfront worn too the dodge still leaves Storm's puddle.
//   storm    the Cloudfront: foes a pop strikes are Soaked `soak` s; a dodge leaves a storm puddle that conducts bolts (cloudfront.ts stormPuddle).
//   hunt     the Greatbow: a marked foe a pop strikes bleeds (the Rain of Arrows' bleed); an unmarked one near a marked foe is marked (greatbow.ts greatbowPopFeed).
//   blood    the Trephining Blade: Searing Bleed on the foe, spread to the nearest foe not bleeding (trephining-blade.ts bladePopBleed).
//   lava     the Verge Cleaver: a molten splash (the game's burn) and a ring of burning ground (pyromancer.ts lavaRing), Fire Lord's fire.
//   moon     Moon Phase: moon blades from the pop (moonbeam.ts moonBlades, its daggers) and its stance's pull, building Encumbered.
//            Each pop also lays moonlit stacks (moonfall.ts moonlitPop, MOONFALL.stacks.pop) for the Moonfall; in the rapier form the
//            once-a-dodge feed releases homing spirals instead of moon blades (moonbeam.ts moonPopFeed, MOONFALL.spirals).
//   star     the Sky Crash ("the hammer builds should not add cripple... it makes all these light spheres"): its light spears rise
//            from the pop (sky-hammer.ts raiseSpears via game.ts masterySpears). Hammerfall (the tool) has no affinity.
//   herald   the Cinder Pike (Tim, 2026-12-28: "a heavenly herald"): dodges fly over gaps with spears of light, the charge arms a double
//            volley that plants more spears the longer it is charged; a dodge whose pops land feeds the planted spears and looses feathers (herald.ts).
//   cannon   the Sentinel Rig: its cannon fires a pulse at the struck foe (sentinel-rig.ts fireRigPulse).
//   hawk     the Fourfold Daggers with Night Hawk held: blackbirds dive on the struck foe (night-hawk.ts hawkPopDive).
//   refrain  the Skull Clamp (a tool): each foe a pop strikes takes the Litany's on-hit refrains (skull-clamp.ts clampLandHit).
//   ballast  the Rampart Staff: a dodge whose pops land adds Ballast (rampart-staff.ts rampartPopBallast).
//   cripple  a Cripple kit (the Driver's Whip, the Plague Mines, Cripple Vortex, Kneecapper; never a stat alone): `stacks` Cripple to `max`.
//   pull     the Quandrix Staff, or Focus highest: foes drawn `tiles` toward the pop's centre (never bosses or anchored foes), building Encumbered.
//            With the staff in hand (Tim, 2026-12-28) the dodge also raises a great hand (up to three, a lone foe too) and feeds them all
//            (`hands`; quandrix-staff.ts QUANDRIX.giant, giantPop via game.ts masteryHand); with Mage's Hand held too, Encumbered
//            stacks twice on a foe (game.ts encumberStacks, hit-cast-passives.ts ENCUMBERED.maxStacks).
// The once-a-dodge feeds (a puddle, spears, a lava ring, moon blades, a cannon pulse, blackbirds) share the player clock
// masteryBurstAt; the per-foe feeds (Soaked, a mark or bleed, Cripple, a pull, a molten splash) a foe takes at most every `perFoeGapMs`.
// Each lands in its own system's fixed pool and is saved (or not) by that system's own exact-resume record.
// None of them is a hit: nothing here calls landHit, so no feed starts an on-hit Echo, a passive or another feed. A foe takes the
// state-changing feeds (Soaked, Cripple, the pull) at most once every `perFoeGapMs` (several pops of one dodge land together).
//
// GOD HAND (GOD_HAND; `field:god-hand`, the Lattice's Tools group; Tim, 2026-12-27: "the passive for the fist will be called God
// Hand... Shadow Boxing makes your dodge passives attack out... it can work with nunchaku"). With the Iron Fists in hand, while Shadow
// Boxing runs (any melee weapon), or with any Nunchaku strike, a melee blow that lands fires every dodge pop and dodge-pop Echo as if
// she had dodged (game.ts phantomDodge: echoes.ts echoEvent "dodge" with `phantom`, Vesper, the pops of fireDodgePops, Lingering
// Self): at most once every `gapMs` in all, and a foe sets it off at most once every `perFoeMs`, only within `reach` tiles. It is no
// dodge: no movement, no stamina spent on the dodge, no guard or invulnerability, and the Echoes that change the dodge itself
// (Thunderhorn's charge, Lynx Pounce, Dome Rush, Pallid Skitter, Spinner's Web, Eel's Phase, Stalker's Mist) and the dodge's other
// riders (Drift Field, Shadow Step, Electroshock's trail) stay with real dodges. Each Echo keeps its own gap; Kiln Toll still pays.
// Movement Mastery feeds its pops as it feeds a real dodge's.
//
// State: Movement Mastery's per-foe gap lives in a WeakMap (never on the foe, never saved: a resume lets one feed through early);
// its two clocks (masteryGaugeAt, masteryBurstAt) and God Hand's are player clocks (game.ts PLAYER_CLOCKS / RESUME_PLAYER_CLOCKS: paused with the game, saved as
// time remaining). The affinity is worked out once a frame into a fixed record. Nothing is allocated a frame.
import { latticePassives } from "./transit-lattice.js?v=r1549-bc419893ea2f";
import { asceticWorn, smiteFeed, smiteHandOn, gaugeFeed } from "./ascetic-headdress.js?v=r1549-bc419893ea2f";
import { cloudWorn, soakFoe, stormPuddle, CLOUDFRONT } from "./cloudfront.js?v=r1549-bc419893ea2f";
import { crippleStrength, crippleStacks } from "./cripple.js?v=r1549-bc419893ea2f";
import { artAnchored } from "./weapon-arts.js?v=r1549-bc419893ea2f";
import { staggerClass } from "./monster-pack.js?v=r1549-bc419893ea2f";
import { relicStatusDuration } from "./relic-armor.js?v=r1549-bc419893ea2f";
import { greatbowPopFeed } from "./greatbow.js?v=r1549-bc419893ea2f"; // Hunt: the Hunter's Mark and the Rain's bleed
import { bladePopBleed } from "./trephining-blade.js?v=r1549-bc419893ea2f"; // Blood: Searing Bleed
import { lavaRing } from "./pyromancer.js?v=r1549-bc419893ea2f"; // Lava: the Verge Cleaver's burning ground
import { moonPopFeed } from "./moonbeam.js?v=r1549-bc419893ea2f"; // Moon: Moon Phase's light daggers (great form) or homing spirals (rapier; Moonfall, 2026-12-28)
import { moonlitPop } from "./moonfall.js?v=r1549-bc419893ea2f"; // Moon: the pop lays moonlit stacks (Moonfall, 2026-12-28)
import { fireRigPulse } from "./sentinel-rig.js?v=r1549-bc419893ea2f"; // Cannon: the Sentinel Rig's cannon
import { hawkPopDive } from "./night-hawk.js?v=r1549-bc419893ea2f"; // Night Hawk's blackbirds
import { clampLandHit } from "./skull-clamp.js?v=r1549-bc419893ea2f"; // Refrain: the Skull Clamp's Litany
import { rampartPopBallast } from "./rampart-staff.js?v=r1549-bc419893ea2f"; // Ballast: the Rampart Staff
import { QUANDRIX } from "./quandrix-staff.js?v=r1549-bc419893ea2f"; // Pull: the great hands' numbers (the text only; the hands are made through game.ts masteryHand)
import { HERALD } from "./herald.js?v=r1549-bc419893ea2f"; // Herald: the Cinder Pike's flight, spears and feathers
import { GOURD_STATIC, staticPop } from "./gourd-static.js?v=r1549-bc419893ea2f"; // Static Tide: the Bender's Gourd's Soak, charge and discharge
const CLAMP_POP = Object.freeze({ masteryPop: true }); // the Clamp's source for a pop's delivery (no melee, no shot: never God Hand, never the bow's mark bonus)

export const MOVEMENT_MASTERY = Object.freeze({
  id: "movement-mastery", key: "field:movement-mastery", name: "Movement Mastery",
  // The affinities in the order they are tried: the first whose rule the build meets is its affinity. The Headdress and the
  // Cloudfront (a weapon-slot and a tool-slot form that change how she fights) come first; then the weapons with a mechanic of
  // their own; then the Cripple kit; the magic pull last (a staff, or Focus highest).
  order: Object.freeze(["smite", "static", "storm", "refrain", "hunt", "blood", "lava", "moon", "star", "herald", "cannon", "hawk", "ballast", "cripple", "pull"]),
  names: Object.freeze({ smite: "Smite", static: GOURD_STATIC.name, storm: "Storm", hunt: "Hunt", blood: "Blood", lava: "Lava", moon: "Moon", star: "Starlight", herald: "Herald", cannon: "Cannon", hawk: "Night Hawk", refrain: "Refrain", ballast: "Ballast", cripple: "Cripple", pull: "Pull", none: "none" }),
  // The Arcanum's line for each (menu-arcanum.ts, the Wayfarer page's dials).
  notes: Object.freeze({ smite: "your pops lay Smite, hand it on from the fallen and fill the Viscera gauge", static: "your pops Soak foes and build static charge, as your water does on Soaked foes; a full foe discharges through the Soaked foes near it", storm: "your pops Soak foes for your bolts and leave storm puddles",
    hunt: "your pops spread the Hunter's Mark and make marked foes bleed", blood: "your pops lay Searing Bleed and spread it", lava: "your pops leave rings of burning ground",
    moon: "your pops lay moonlit stacks, draw foes in and release homing spirals (moon blades in the great form)", star: "your pops raise the Sky Crash's light spears", herald: "your dodges fly, with spears of light; your pops loose feathers of light and feed your planted spears", cannon: "your pops fire the Rig's cannon", hawk: "your pops send Night Hawk's blackbirds", refrain: "your pops carry the Skull Clamp's refrains to every foe they strike", ballast: "your dodges build the Rampart Staff's Ballast",
    cripple: "your pops lay Cripple", pull: "your pops draw foes in and build Encumbered; with the Quandrix Staff they raise great hands your hold slams home",
    none: "no affinity: your weapon or tool has none to feed (the Headdress, the Bender's Gourd, the Cloudfront, the Greatbow, the Trephining Blade, the Verge Cleaver, Moon Phase, the Sky Crash, the Cinder Pike, the Sentinel Rig, the Fourfold Daggers with Night Hawk, the Skull Clamp, the Rampart Staff, a Cripple kit or the Quandrix Staff have)" }),
  perFoeGapMs: 200, // a foe takes the per-foe feeds (Soaked, a mark or bleed, Cripple, a pull) at most this often
  burstGapMs: 1000, // the once-a-dodge feeds (a puddle, spears, a lava ring, moon blades, a cannon pulse, blackbirds) at most this often, unless the affinity sets its own `gapMs`
  smite: Object.freeze({ share: .6, inherit: .6, reach: 3, gauge: .025, gaugeGapMs: 600 }),
  storm: Object.freeze({ soak: 2.5, gapMs: 1000, puddle: Object.freeze({ radius: .85, life: 3 }) }),
  // The Greatbow: a marked foe a pop strikes bleeds `bleed` of the pop a tick (greatbow.ts GREATBOW.bleed's clock); an unmarked one
  // within `spread` tiles of a marked foe is marked for `seconds`.
  hunt: Object.freeze({ spread: 2.2, seconds: 3, bleed: .1 }),
  // The Trephining Blade: Searing Bleed at `share` of the pop a tick (its own clock), spread to the nearest foe within `spread` not bleeding.
  blood: Object.freeze({ share: .08, spread: 2.2 }),
  // The Verge Cleaver: each foe a pop strikes is splashed molten, burning `burn` of the pop a second for `burnSecs` s (the game's own
  // burn, as Ember Wake's embers), and a dodge whose pops land leaves a ring of burning ground `radius` tiles out from the pop
  // (pyromancer.ts lavaRing: the swathe's life, burn and power; it feeds Fire Lord's eruption as a swing's swathe does).
  lava: Object.freeze({ burn: .2, burnSecs: 2, radius: 1.2, gapMs: 1000 }),
  // Moon Phase: `count` moon blades from the pop (moonbeam.ts daggers, `share` of the weapon's power each, the shot pool), and the
  // pull of its stance (MOONBEAM.stance, MOONBEAM.encumber.pullShare): `tiles` in, never nearer than `rest`, building Encumbered by `build`.
  moon: Object.freeze({ count: 3, share: .3, gapMs: 1000, pull: Object.freeze({ tiles: .5, rest: .8, build: .15 }) }),
  star: Object.freeze({ count: 2, share: .5, gapMs: 1200 }),
  // The Cinder Pike (the Herald; herald.ts HERALD holds its numbers): dodges fly with spears of light (heraldDash), the charge arms
  // the volley, and a dodge whose pops land feeds the planted spears and looses great feathers (game.heraldPop), once every `gapMs`.
  herald: Object.freeze({ gapMs: HERALD.gapMs }),
  // The Sentinel Rig: its cannon fires a pulse at the struck foe, `share` of a normal hit before the cannon's own share (sentinel-rig.ts SENTINEL_RIG.cannon).
  cannon: Object.freeze({ share: .5, gapMs: 1000 }),
  // Night Hawk: `birds` blackbirds dive on the struck foe, each night-hawk.ts NIGHT_HAWK.dive.share of a normal hit.
  hawk: Object.freeze({ birds: 2, gapMs: 1000 }),
  // The Skull Clamp (a tool, near-reaching): each foe a pop strikes takes the Litany's on-hit refrains (Ember's burn, Storm's shock and
  // chains, Tide's soak, Withering's Cripple: skull-clamp.ts clampLandHit) as a blow of `share` of the pop would, refreshing the
  // refrains as her hits do: the pops carry the Clamp's effects round her.
  refrain: Object.freeze({ share: .5 }),
  // The Rampart Staff: a dodge whose pops land adds `ballast` Ballast (rampart-staff.ts rampartPopBallast), once every `gapMs`.
  ballast: Object.freeze({ ballast: 12, gapMs: 1000 }),
  cripple: Object.freeze({ stacks: 1, max: 6 }),
  pull: Object.freeze({ tiles: .45, rest: .8, build: .5, hands: true }), // `hands`: the Quandrix Staff's great hands (quandrix-staff.ts QUANDRIX.giant) as well as the draw
  // The rules (masteryAffinity): `primary` / `secondary` item ids or keys (a prefix: forged and tiered copies), `primaryNames` the
  // same by name, `field` a Lattice passive that must be held too, `spells` slotted spell ids, `stat` a damage stat that is the
  // highest of Might, Finesse and Focus. Hammerfall and the Sky Crash never take Cripple (Tim, 2026-12-27), and no stat alone does.
  rules: Object.freeze({
    smite: Object.freeze({ headdress: true }),
    static: Object.freeze({ primary: Object.freeze(["primary-benders-gourd"]), primaryNames: Object.freeze(["Bender's Gourd"]) }),
    storm: Object.freeze({ cloudfront: true }),
    refrain: Object.freeze({ secondary: Object.freeze(["secondary-skull-clamp"]) }),
    hunt: Object.freeze({ primary: Object.freeze(["primary-greatbow"]), primaryNames: Object.freeze(["Greatbow"]) }),
    blood: Object.freeze({ primary: Object.freeze(["primary-trephining-blade"]), primaryNames: Object.freeze(["Trephining Blade"]) }),
    lava: Object.freeze({ primary: Object.freeze(["primary-verge-cleaver"]), primaryNames: Object.freeze(["Verge Cleaver"]) }),
    moon: Object.freeze({ primary: Object.freeze(["primary-moonbeam"]), primaryNames: Object.freeze(["Moon Phase", "Moonbeam"]) }),
    star: Object.freeze({ primary: Object.freeze(["primary-sky-hammer"]), primaryNames: Object.freeze(["Sky Crash"]) }),
    herald: Object.freeze({ primary: Object.freeze(["primary-cinder-pike"]), primaryNames: Object.freeze(["Cinder Pike"]) }),
    cannon: Object.freeze({ primary: Object.freeze(["primary-sentinel-rig"]), primaryNames: Object.freeze(["Sentinel Rig"]) }),
    hawk: Object.freeze({ primary: Object.freeze(["primary-fourfold-daggers"]), primaryNames: Object.freeze(["Fourfold Daggers"]), field: "field:night-hawk", only: true }),
    ballast: Object.freeze({ primary: Object.freeze(["primary-rampart-staff"]), primaryNames: Object.freeze(["Rampart Staff"]) }),
    cripple: Object.freeze({ primary: Object.freeze(["primary-drivers-whip"]), primaryNames: Object.freeze(["Driver's Whip"]), secondary: Object.freeze(["secondary-plague-mines"]), spells: Object.freeze(["cripple-vortex", "kneecapper"]) }),
    pull: Object.freeze({ primary: Object.freeze(["primary-quandrix-staff"]), primaryNames: Object.freeze(["Quandrix Staff"]), stat: "Focus" }),
  }),
});
export const GOD_HAND = Object.freeze({ id: "god-hand", key: "field:god-hand", name: "God Hand", gapMs: 1000, perFoeMs: 2000, reach: 4, nunchaku: "nunchaku", rgb: "190,160,255" }); // `rgb`: the phantom step's flash at her feet
const pct = (v) => Math.round(v * 100);
export const MASTERY_TEXT = Object.freeze({
  get mastery() { const M = MOVEMENT_MASTERY, S = M.smite, C = M.cripple, P = M.pull, QG = QUANDRIX.giant;
    return `Your dodge pops feed your build's own damage; the first of these that fits your build applies. The Ascetic's Headdress (Smite): each pop lays ${pct(S.share)}% of its damage again as Smite, a foe a pop fells hands ${pct(S.inherit)}% of its Smite on, and a dodge whose pops land fills the Viscera gauge ${pct(S.gauge)}%. The Bender's Gourd (${GOURD_STATIC.name}): foes your pops strike are Soaked and build static charge, as does your water striking Soaked foes; a full foe discharges, a static pulse that arcs to up to ${GOURD_STATIC.discharge.arcs} Soaked foes near it and dries every foe it strikes (Soak them again to charge them again). The Cloudfront (Storm): foes your pops strike are Soaked (your bolts strike them ${pct(CLOUDFRONT.soaked.damage - 1)}% harder and chain farther), and the dodge leaves a storm puddle that conducts your bolts. The Greatbow (Hunt): pops spread the Hunter's Mark to foes near a marked one, and marked foes they strike bleed. The Trephining Blade (Blood): pops lay Searing Bleed and spread it to the next foe. The Verge Cleaver (Lava): pops splash foes molten and leave a ring of burning ground. Moon Phase (Moon): pops lay moonlit stacks and draw foes in; in the rapier form they release homing spirals, in the great form ${M.moon.count} moon blades. The Sky Crash (Starlight): pops raise ${M.star.count} of its light spears. The Cinder Pike (Herald): your dodges become flying dashes over gaps and chasms, with ${HERALD.dash.count} spears of light flying beside you at your foe; the pike's charge arms two rows of spears that fly one after another as a double volley, planting more of them in the ground the longer you charge (all of them at a perfect release; at least two), where they pulse, and Forestroke arms it full; dash while it is armed or charging and the volley flies with you, loosed with a thrust of the pike as you land; your pops loose ${HERALD.feathers.count} great feathers of light that burst into smaller ones, and make planted spears pulse again. The Sentinel Rig (Cannon): pops fire its cannon at a struck foe. The Fourfold Daggers with Night Hawk: pops send ${M.hawk.birds} blackbirds diving. A Cripple kit (the Driver's Whip, the Plague Mines, Cripple Vortex or Kneecapper): each pop lays ${C.stacks} Cripple, up to ${C.max}. The Skull Clamp (Refrain): your pops carry its refrains to every foe they strike. The Rampart Staff (Ballast): your dodges build Ballast. The Quandrix Staff, or Focus your highest stat (Pull): pops draw foes ${P.tiles} tiles in and build Encumbered; with the staff in hand a dodge whose pops strike raises a great Mage Hand (up to ${QG.max}, even against one foe), and every pop grows them all, as does time; the hands creep toward your target, and holding the staff's charge (any staff) brings them all in to slam it as one, or each collapses on its own after ${QG.life} s. With Mage's Hand set too each great hand draws foes in and Encumbered stacks twice.`; },
  get godHand() { const F = GOD_HAND; return `With the Iron Fists, with any melee weapon while Shadow Boxing runs, or with the Nunchaku: a blow that lands fires all your dodge pops and dodge-pop Echoes as if you had dodged (at most once every ${F.gapMs / 1000} s, the same foe once every ${F.perFoeMs / 1000} s, within ${F.reach} tiles). It is no dodge: no movement and no guard, and the Echoes that change the dodge itself still wait for a real one.`; },
});

// ---------------------------------------------------------------- the affinity
const startsAny = (id, list) => { const s = String(id || ""); for (const k of list) if (s === k || s.startsWith(`${k}-`)) return true; return false; };
const named = (item, names) => !!item && names.includes(item.name);
function topStat(save) { const st = save?.stats || {}, m = Number(st.Might) || 0, f = Number(st.Finesse) || 0, c = Number(st.Focus) || 0; return f > m && f >= c ? "Finesse" : c > m && c > f ? "Focus" : m > 0 ? "Might" : ""; }
function slottedSpell(save, ids) { const sl = save?.magicSkills?.slots; if (!sl || typeof sl !== "object") return false; for (const k of ["a", "b", "c", "d"]) { const v = String(sl[k] || ""); if (v.startsWith("spell:") && ids.includes(v.slice(6))) return true; } return false; }
// Whether `save` meets affinity `id`'s rule.
export function meetsAffinity(save, id) {
  const R = MOVEMENT_MASTERY.rules[id], eq = save?.equipment || {}; if (!R) return false;
  if (R.headdress) return asceticWorn(save);
  if (R.cloudfront) return cloudWorn(save);
  const inHand = !!R.primary && (startsAny(eq.primary?.id, R.primary) || named(eq.primary, R.primaryNames));
  if (R.only) return inHand && (!R.field || latticePassives(save).includes(R.field)); // the weapon and its passive together
  if (inHand) return true;
  if (R.secondary && startsAny(eq.secondary?.id, R.secondary)) return true;
  if (R.spells && slottedSpell(save, R.spells)) return true;
  return !!R.stat && topStat(save) === R.stat;
}
// The build's affinity (one of MOVEMENT_MASTERY.order, or "none"), whether the passive is held or not.
export function masteryAffinity(save) { for (const id of MOVEMENT_MASTERY.order) if (meetsAffinity(save, id)) return id; return "none"; }
export const masteryOn = (save) => latticePassives(save).includes(MOVEMENT_MASTERY.key); // lattice-fields.ts fieldOn, restated (that module reads this one)
export const godHandOn = (save) => latticePassives(save).includes(GOD_HAND.key);
// Once a frame: the passive held and the affinity, in a fixed record on the game.
function state(game, now) {
  const M = (game._mastery ||= { at: NaN, save: null, on: false, kind: "none", landed: false, strength: 0, strengthAt: NaN });
  if (M.at !== now || M.save !== game.save) { M.at = now; M.save = game.save; M.on = masteryOn(game.save); M.kind = M.on ? masteryAffinity(game.save) : "none"; }
  return M;
}
export const masteryKind = (game, now = game?.lastUpdateNow || 0) => state(game, now).kind;

// ---------------------------------------------------------------- the feed
const GAP = new WeakMap(); // foe -> the last state-changing feed (ms)
// A dodge pop struck foe `e` for `amount` (its damage as laid), from a pop centred at (x, y). `world`: game.glyphWorld(now), or null.
// Returns the affinity that fed ("" for none).
export function masteryPopHit(game, e, amount, x, y, now, world = null) {
  if (!game || !e || !(amount > 0) || !Number.isFinite(now)) return "";
  const M = state(game, now); if (!M.on || M.kind === "none") return "";
  const T = MOVEMENT_MASTERY; M.landed = true;
  if (M.kind === "smite") { const S = T.smite; smiteFeed(game, e, amount * S.share); if (e.dead || !(e.hp > 0)) smiteHandOn(game, e, 0, S.inherit, S.reach, now); /* felled: its banked spikes curve on by their own rule; its pool goes to the nearest foe */ feedGauge(game, now); return "smite"; }
  if (e.dead || !(e.hp > 0)) return M.kind;
  const last = GAP.get(e); if (last !== undefined && now - last < T.perFoeGapMs && now >= last) return M.kind; GAP.set(e, now);
  switch (M.kind) {
    case "static": staticPop(game, e, now); if (cloudWorn(game.save) && burstReady(game, now)) burstDone(game, now, T.storm.gapMs, !!stormPuddle(game, x, y, T.storm.puddle.radius, T.storm.puddle.life)); return "static"; // the Cloudfront worn too: Storm's puddle as well
    case "storm": soakFoe(e, now, T.storm.soak, relicStatusDuration(game.save)); if (burstReady(game, now, T.storm.gapMs) && cloudWorn(game.save)) burstDone(game, now, T.storm.gapMs, !!stormPuddle(game, x, y, T.storm.puddle.radius, T.storm.puddle.life)); return "storm";
    case "hunt": greatbowPopFeed(game, e, amount, T.hunt.spread, T.hunt.seconds, T.hunt.bleed); return "hunt";
    case "blood": bladePopBleed(game, e, amount, T.blood.share, T.blood.spread); return "blood";
    case "lava": { const L = T.lava, b = e.glyphBurn, dps = Math.max(1, Math.round(amount * L.burn)); e.glyphBurn = { until: Math.max(b?.until || 0, now + L.burnSecs * 1000), dps: Math.max(b?.dps || 0, dps), tick: b?.tick || 0 }; } // a molten splash (one small record a foe, the game's burn)
      if (burstReady(game, now, T.lava.gapMs)) burstDone(game, now, T.lava.gapMs, !!lavaRing(game, now, x, y, T.lava.radius)); return "lava";
    case "moon": moonlitPop(game, e); pullIn(game, e, amount, x, y, now, world, T.moon.pull); if (burstReady(game, now, T.moon.gapMs)) burstDone(game, now, T.moon.gapMs, moonPopFeed(game, x, y, T.moon.count, T.moon.share, now) > 0); return "moon";
    case "star": if (burstReady(game, now, T.star.gapMs) && typeof game.masterySpears === "function") burstDone(game, now, T.star.gapMs, game.masterySpears(x, y, T.star.count, T.star.share, now) > 0); return "star";
    case "herald": if (burstReady(game, now) && typeof game.heraldPop === "function") burstDone(game, now, T.herald.gapMs, game.heraldPop(x, y, now) > 0); return "herald";
    case "cannon": if (burstReady(game, now, T.cannon.gapMs)) { const p = game.player, power = (Number(game.artPower?.(now)) || 0) * T.cannon.share; burstDone(game, now, T.cannon.gapMs, power > 0 && !!fireRigPulse(game, now, e.x + .5 - (p.x + .5), e.y + .45 - (p.y + .45), power)); } return "cannon";
    case "hawk": if (burstReady(game, now, T.hawk.gapMs)) burstDone(game, now, T.hawk.gapMs, hawkPopDive(game, e, Number(game.artPower?.(now)) || 0, T.hawk.birds) > 0); return "hawk";
    case "refrain": clampLandHit(game, e, amount * T.refrain.share, now, CLAMP_POP); return "refrain";
    case "ballast": if (burstReady(game, now)) burstDone(game, now, T.ballast.gapMs, rampartPopBallast(game, T.ballast.ballast) > 0); return "ballast";
    case "cripple": { const C = T.cripple, have = crippleStacks(e); if (have < C.max && typeof game.crippleFoe === "function") { if (!(M.strengthAt === now)) { M.strength = crippleStrength(Number(game.miteBonus?.()) || 0); M.strengthAt = now; } game.crippleFoe(e, Math.min(C.stacks, C.max - have), M.strength); } return "cripple"; }
    case "pull": pullIn(game, e, amount, x, y, now, world, T.pull); if (T.pull.hands && !e.dead && typeof game.masteryHand === "function") game.masteryHand(e, amount, now); return "pull";
  }
  return "";
}
function feedGauge(game, now) { const S = MOVEMENT_MASTERY.smite, p = game.player; if (!p || now < (Number(p.masteryGaugeAt) || 0)) return; if (gaugeFeed(game, S.gauge) > 0) p.masteryGaugeAt = now + S.gaugeGapMs; }
// The once-a-dodge feeds share one player clock (game.ts PLAYER_CLOCKS masteryBurstAt): only one affinity is ever in force.
const burstReady = (game, now) => !!game.player && now >= (Number(game.player.masteryBurstAt) || 0);
function burstDone(game, now, gap, made) { if (made) game.player.masteryBurstAt = now + (Number(gap) || MOVEMENT_MASTERY.burstGapMs); }
function pullIn(game, e, amount, x, y, now, world, P = MOVEMENT_MASTERY.pull) {
  const dx = x - (e.x + .5), dy = y - (e.y + .45), d = Math.hypot(dx, dy);
  if (typeof game.pullBuild === "function") game.pullBuild(e, amount * P.build, now); // the pull builds Encumbered even on a foe it cannot move
  const cls = staggerClass(e); if (cls === "boss" || cls === "revenant" || artAnchored(e) || !(d > P.rest)) return;
  const m = Math.min(P.tiles, d - P.rest), w = world || (typeof game.glyphWorld === "function" ? game.glyphWorld(now) : null);
  if (w?.nudge) w.nudge(e, dx / d * m, dy / d * m);
}

// ---------------------------------------------------------------- God Hand
// A melee blow of hers landed on `e` (game.ts landHit). Fires the dodge pops when the passive is held, the blow qualifies and the gap
// is over. Returns true when they fired.
const HAND_FOE = new WeakMap(); // foe -> when it last set God Hand off (runtime only)
export function godHandHit(game, e, now, src = null) {
  const p = game?.player; if (!p || !(p.hp > 0) || !e || !Number.isFinite(now) || now < (Number(p.godHandReadyAt) || 0)) return false;
  if (!godHandOn(game.save)) return false;
  const fists = typeof game.fistsEquipped === "function" && game.fistsEquipped(), boxing = now < (Number(game.boxingUntil) || 0), nunchaku = !!src && typeof src === "object" && String(src.kind || "").startsWith(GOD_HAND.nunchaku);
  if (!fists && !boxing && !nunchaku) return false;
  const last = HAND_FOE.get(e); if (last !== undefined && now >= last && now - last < GOD_HAND.perFoeMs) return false; // this foe set it off a moment ago
  if (Math.hypot(e.x + .5 - (p.x + .5), e.y + .45 - (p.y + .45)) > GOD_HAND.reach) return false;
  if (typeof game.phantomDodge !== "function") return false;
  p.godHandReadyAt = now + GOD_HAND.gapMs; HAND_FOE.set(e, now); // set first: nothing the pops do can fire it again
  game.phantomDodge(now); return true;
}
export const godHandReady = (game, now = game?.lastUpdateNow || 0) => now >= (Number(game?.player?.godHandReadyAt) || 0);
