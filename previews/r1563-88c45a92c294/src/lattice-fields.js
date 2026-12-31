// Field passives for the Transit Lattice (release 515; Tim, 2026-10-28: "passives... that don't purely depend on... a skill
// active... while your spell's going... if you stand inside of it... you get some extra buffs... healing... damage
// reduction... increased cooldown... your tool shots are larger... the passives that modify the Dodge").
//
// They exist only in the Lattice: drawn in from other histories, they need nothing learned. A key is `field:<id>` in
// save.lattice.passives (no new save state). "Your field" is one of your own lingering spells (a spell that holds for at
// least FIELD.minLife s: Ember Ring, Grave Sun, Gravity Well, Stillpoint, the perfect Orbit Volley's vortex) and you are in
// it while your centre is inside its radius. "A spell running" is any of your spells still in play: a field or a burst,
// Aegis, Shadow Boxing, your Shadow Clone, or Orbit Volley's gathering orbs. Pure data and rules; game.ts applies them.
import { latticePassives } from "./transit-lattice.js?v=r1563-88c45a92c294";
import { WARDS, CLOUDWARD_TEXT, UNBOWED_TEXT } from "./wards.js?v=r1563-88c45a92c294"; // the wards (2026-12-28)
import { SPELLS } from "./items.js?v=r1563-88c45a92c294"; // Aura Shards' text names the auras; read lazily (a getter)
import { CRIPPLE_VORTEX } from "./cripple-spells.js?v=r1563-88c45a92c294"; // the Cripple Vortex aura's radius (Aura Shards)
import { SUNBURST, TRICK_SHOT, CONTINUOUS_ASSAULT, ORRERY, ORRERY_STARS } from "./tool-forms.js?v=r1563-88c45a92c294"; // ORRERY_STARS: Wandering Stars, the Orrery's passive (2026-12-22); read lazily (a getter)
import { QUANDRIX } from "./quandrix-staff.js?v=r1563-88c45a92c294";
import { WEAPON_ARTS } from "./weapon-arts.js?v=r1563-88c45a92c294";
import { CYCLONE_HOLD } from "./brawler-spells.js?v=r1563-88c45a92c294"; // the held Cyclone Heel (2026-11-29); read lazily (the "ki-blast" text getter)
import { BREACH } from "./drivers-whip.js?v=r1563-88c45a92c294"; // the Driver's Whip's art (2026-11-29)
import { EXTINCTION } from "./extinction.js?v=r1563-88c45a92c294"; // Extinction, the Driver's Whip's passive (2026-12-12); read lazily (a getter)
import { CRIPPLE } from "./cripple.js?v=r1563-88c45a92c294"; // the Cripple stack cap Extinction doubles
import { SKY_HAMMER } from "./sky-hammer.js?v=r1563-88c45a92c294"; // the Sky Crash's art (2026-11-30)
import { BROIL } from "./sentinel-rig.js?v=r1563-88c45a92c294";
import { ARCHITECTS_COMPASS } from "./architects-compass.js?v=r1563-88c45a92c294"; // Earth Mother (2026-12-12): the Compass's passive
import { GREATBOW } from "./greatbow.js?v=r1563-88c45a92c294";
import { RAMPART_STAFF } from "./rampart-staff.js?v=r1563-88c45a92c294"; import { SKULL_CLAMP } from "./skull-clamp.js?v=r1563-88c45a92c294"; /* Fault Line and Afterthought (2026-12-19): read lazily (getters) */ // the Rampart Staff's passive (2026-12-18); read lazily (a getter)
import { TREPHINING_BLADE } from "./trephining-blade.js?v=r1563-88c45a92c294"; // the Trephining Blade's two passives (2026-12-17); read lazily (getters) // the Greatbow's passive (2026-12-09)
import { BENDERS_GOURD } from "./benders-gourd.js?v=r1563-88c45a92c294"; // the Bender's Gourd's passive (2026-12-08)
import { GOURD_STATIC } from "./gourd-static.js?v=r1563-88c45a92c294"; // Conduit, the gourd's Static Tide passive (2026-12-29); read lazily (a getter)
import { PYROMANCER } from "./pyromancer.js?v=r1563-88c45a92c294";
import { NIGHT_HAWK } from "./night-hawk.js?v=r1563-88c45a92c294"; // Night Hawk, the Fourfold Daggers' blackbird passive (2026-12-12); read lazily (a getter)
import { CORPSE_GOLEM } from "./corpse-golem.js?v=r1563-88c45a92c294"; // Charnel Colossus, the Charnel Censer's Flesh Giant passive (2026-12-30); read lazily (a getter)
import { MAGE_MASTER } from "./mage-master.js?v=r1563-88c45a92c294"; // Mage Master, the Salvage Blade's mage passive (2026-12-12); read lazily (a getter) // Pyromancer, the Verge Cleaver's fire passive (2026-12-12); read lazily (a getter)
import { ATLAS } from "./atlas-stone.js?v=r1563-88c45a92c294"; // the Atlas Stone's art (2026-12-03) // the Sentinel Rig's art (2026-11-30)
import { PASSIVE_TEXT, TEMPO, SHATTERPOINT, RAPID_RELOAD, POWER_AEGIS } from "./hit-cast-passives.js?v=r1563-88c45a92c294"; // Tim's on-hit and charge passives (2026-11-19)
import { ASCETIC, asceticWorn } from "./ascetic-headdress.js?v=r1563-88c45a92c294"; // Viscera Spikes, the Ascetic's Headdress's passive (2026-12-24); read lazily (a getter)
import { BEASTMASTER } from "./beast-mounts.js?v=r1563-88c45a92c294"; // Beastmaster (Tim, 2026-12-27): the persistent Triceratops never falls; read lazily (a getter)
import { MASTERY_TEXT } from "./movement-mastery.js?v=r1563-88c45a92c294"; // Movement Mastery and God Hand (2026-12-27); read lazily (getters)
import { NIMBUS, nimbusText } from "./nimbus.js?v=r1563-88c45a92c294"; // the Nimbus (Tim, 2026-12-18): ride a low cloud; read lazily (a getter)

export const FIELD = { minLife: 1 };
// Aura Shards (Tim, 2026-12-12: "Aura spells, the ones that live on you and work over time... linger, but they don't count as
// lingering spells. With Aura Shards held, they count as lingering spells / spell fields"). An aura is a spell that lives on or
// round the Wayfarer for a time and goes where she goes, never placed on the ground. With `field:aura-shards` held, each aura
// while it lasts is one of her own lingering spell fields, centred on her (she is always inside it: Sanctum, Wellspring Ground),
// and a spell running (Charged Air, Spellblade). Drift Field drags placed fields only: an aura already moves with her.
// Without the passive nothing changes (spell-clone.ts ownAura answers null). spell-clone.ts reads this table; hunter-rules.ts
// computes its verdicts from it through the same functions.
//   auras: spell id -> where the Game keeps it: `clock` the Game field; `record` true for an object with `left` seconds
//          (Cripple Vortex: game.crippleVortex), else a timestamp in ms it lasts until; `radius` tiles round her centre
//          (`record`: the live record's own radius, Pierce included, else this), `why` the reason it counts (said to the
//          player: the Relic Hunter's lookup_rules reads it; no numbers, which live in the spells' own tables).
//   notAuras: the spells that live on or near her and do not count, with the reason (none of them is changed by the passive).
const AURA_BODY = 1; // tiles: the field an aura with no area of its own (a buff worn on her) gives, round her centre
export const AURA_SHARDS = Object.freeze({
  id: "aura-shards", name: "Aura Shards",
  auras: Object.freeze({
    "cripple-vortex": Object.freeze({ clock: "crippleVortex", record: true, radius: CRIPPLE_VORTEX.radius, why: "an aura of rot round you that goes where you go and pulses as it turns" }),
    "shadow-boxing": Object.freeze({ clock: "boxingUntil", record: false, radius: AURA_BODY, why: "worn on you: your blows follow your foe and heal you, and you take less" }),
    "essence-walk": Object.freeze({ clock: "essenceUntil", record: false, radius: AURA_BODY, why: "worn on you: your recovering spells cast for stamina" }),
    "heavenly-pact": Object.freeze({ clock: "pactUntil", record: false, radius: AURA_BODY, why: "worn on you: every weapon swing costs stamina and strikes harder" }),
    "imbue-weapon": Object.freeze({ clock: "imbueUntil", record: false, radius: AURA_BODY, why: "magic held in the weapon in your hand: every melee hit carries it" }),
  }),
  notAuras: Object.freeze({
    aegis: "a parry ward for a moment: it turns blows aside, it does not work over time (it already counts as a spell running)",
    "shadow-clone": "a body standing apart from you (sent up to 5 tiles off, stepped into): not on you (it already counts as a spell running)",
    "orbit-volley": "the orbs gather round you only until launched; the burst and the perfect vortex are placed where the ball lands",
  }),
});
// Which spells leave a field (spell fixes, Tim 2026-12-05: "Wellspring does nothing for short-lived spells... make the text say
// so"): a field passive asks for one to stand in, and a quick spell leaves none. Named in the texts below.
export const LINGERING_NOTE = "(Ember Ring, Grave Sun, Gravity Well, Stillpoint, or the vortex a perfect Orbit Volley leaves; quick spells such as Cinder Dart, Fire Burst, Kneecapper and Orbit Volley's burst leave none)";
// Double Major (Tim, 2026-12-12: "If you have Double Major as a passive, you can have two skills active at the same time"): a
// general Lattice passive (key field:double-major). Without it one Aperture skill holds at a time and a new one replaces it; with
// it `maxActive` hold (the save keeps two slots: magicSkills.active, the newer, and magicSkills.active2, the older, so 2 is the
// most it supports). The rules are constellation.js?v=r1563-88c45a92c294's (makeRoomForSkill, activeSkill, settleDoubleMajor).
export const DOUBLE_MAJOR = Object.freeze({ id: "double-major", field: "field:double-major", name: "Double Major", maxActive: 2,
  text: "Two skills can be active at once. Using a third ends the older of the two, and its ending goes off as if its time had run out; set Double Major aside and the newer one ends." });
export const FIELD_PASSIVES = {
  sanctum: { name: "Sanctum", text: `Standing inside one of your lingering spells ${LINGERING_NOTE}, you take 20% less damage and mend 2% of your health each second.`, guard: .2, mend: .02 },
  wellspring: { name: "Wellspring Ground", text: `Standing inside one of your lingering spells ${LINGERING_NOTE}, your spells, Aperture skills and tools recover 30% faster.`, rate: .3 },
  "charged-air": { name: "Charged Air", text: "While one of your spells is running, tool shots fly 50% bigger, deal 25% more and burst 30% wider; the Great Sweep deals 25% more and spreads 30% wider.", scale: 1.5, damage: .25, blast: 1.3, grow: .18 },
  spellblade: { name: "Spellblade", text: "While one of your spells is running, melee strikes (the Iron Fists, Hammerfall, the Great Sweep and your Shadow Clone's swings too) deal 20% more and reach 0.4 tiles farther.", damage: .2, reach: .4 },
  "drift-field": { name: "Drift Field", text: "A dodge drags your nearest lingering spell (within 6 tiles) along: it settles where you land. With Mage Master, your mages move with you, walking or dodging: they keep their places around you, keep casting, and a dodge no longer breaks your Salvage Blade charge.", reach: 6 },
  // On-hit (Tim, 2026-11-19; hit-cast-passives.ts): they need no spell in play, and work in every fight.
  tempo: { name: "Tempo", text: PASSIVE_TEXT.tempo, rules: TEMPO },
  shatterpoint: { name: "Shatterpoint", text: PASSIVE_TEXT.shatterpoint, rules: SHATTERPOINT },
  // The Aegis's perfect parry (Tim, 2026-11-19; hit-cast-passives.ts POWER_AEGIS, game.ts perfectParry): a spell's passive.
  "power-aegis": { name: "Power Aegis", text: PASSIVE_TEXT["power-aegis"], rules: POWER_AEGIS },
  // Aura Shards (Tim, 2026-12-12; AURA_SHARDS above). A getter: the spell names are read from items.ts SPELLS when the text is.
  "aura-shards": { name: AURA_SHARDS.name, rules: AURA_SHARDS, get text() { return `Your auras (${auraNames()}) count as lingering spells while they last: centred on you, so you always stand inside them, and each counts as a spell running. Every passive that works inside or with your lingering spells works with them (Sanctum, Wellspring Ground, Charged Air, Spellblade); Drift Field has nothing to drag, as an aura already goes where you go.`; } },
  "double-major": { name: DOUBLE_MAJOR.name, text: DOUBLE_MAJOR.text, rules: DOUBLE_MAJOR }, // Double Major (2026-12-12): two skills at once
  // The Nimbus (Tim, 2026-12-18; nimbus.ts NIMBUS): movement and the dodge, needing no spell; `general` puts it in the Lattice's
  // General group (constellation.ts latticePassiveGroups), not under Spells.
  nimbus: { name: NIMBUS.name, rules: NIMBUS, general: true, get text() { return nimbusText(); } },
  // Beastmaster (Tim, 2026-12-27; beast-mounts.ts BEASTMASTER): the Triceratops (and, 2026-12-29, the forged mounts: BEASTMASTER.mounts),
  // needing no spell; offered once one is in the stable.
  beastmaster: { name: BEASTMASTER.name, rules: BEASTMASTER, general: true, get text() { const B = BEASTMASTER;
    return `Your Triceratops never falls. Riding it, it takes only ${Math.round(B.share * 100)}% of the blows you take; brought to nothing, or given a punctured lung, it staggers and gets straight back up with ${Math.round(B.rally * 100)}% of its health, and you stay on its back: no fall is counted and no Beast Hotel stay begins. Set down by anything but your own choice (your fall, water, a skiff, the glider, the robot or a cramped room), it comes back for you ${B.returnSeconds} s after the way is clear. Climb down yourself and it waits in your stable. Its attacks are unchanged. Your forged mounts from the Boss Forge are kept the same way: never thrown off by a heavy blow, and they come back for you until you put them away. So is any beast you catch, once you have caught its kind ${B.keep.catches} times and its research is fully ranked: it is yours for good, with no riding clock, while Beastmaster is set.`; } },
  // Movement Mastery (Tim, 2026-12-27; movement-mastery.ts MOVEMENT_MASTERY): the dodge pops feed the build's own damage type. Always
  // on, so in the General group. The name is restated (movement-mastery.ts reads this module's neighbours; tests keep them equal).
  "movement-mastery": { name: "Movement Mastery", general: true, get text() { return MASTERY_TEXT.mastery; } },
  // The wards (Tim, 2026-12-28; wards.ts WARDS): a recharging cloud that takes part of a heavy blow, and the unflinching swing. Always
  // on, needing no spell, so in the General group.
  cloudward: { name: WARDS.cloudward.name, rules: WARDS.cloudward, general: true, text: CLOUDWARD_TEXT },
  unbowed: { name: WARDS.unbowed.name, rules: WARDS.unbowed, general: true, text: UNBOWED_TEXT },
};
// The auras' names, in AURA_SHARDS order ("A, B, C and D").
export function auraNames() { const n = Object.keys(AURA_SHARDS.auras).map((id) => SPELLS[id]?.name || id); return n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n.join(""); }
// Release 533 (tool-forms.ts): tool forms, Lattice-only passives that change how a tool works. Held like the field passives
// (keys `field:<id>`), listed apart from them.
export const TOOL_FORMS = {
  "arc-wave": { name: "Arc Wave", text: "The Blunderbuss's three shots become crescent waves along the same cone: each sweeps through every foe in its path. Still physical, and scales with Finesse like the Blunderbuss." /* Tim 2026-11-12: the Blunderbuss scales with the stamina stat */ },
  "cluster-shell": { name: "Cluster Shell", text: "When a Rift Bombard shell bursts, two bomblets fly off a short way and burst again. Still physical (Might)." }, // release 537
  "corridor-golem": { name: "Corridor Golem", text: "A Hammerfall blow raises two stone golems side by side where it lands: each dashes to the nearest foe (another than its twin's when it can) and punches up to three times, turning to the next when one falls, then sinks back into the floor. One pair at a time, at most every 6 s (less with faster tool recovery). Still physical (Might)." }, // release 535; twin golems 2026-12-06
  "lumen-sunburst": { name: "Sunburst Ricochet", text: `A Lumen Spindle shot that strikes a wall ricochets off it, cutting on through foes, and breaks into a sunburst of ${SUNBURST.shards} small shards, each striking a foe once for ${Math.round(SUNBURST.share * 100)}% of the shot. Up to ${SUNBURST.ricochets} ricochets a shot; one that ricocheted on its way out comes back the same way and bursts again. Still magic (Focus).` }, // tool-forms.ts SUNBURST
  // Trick Shot (Tim, 2026-12-30; tool-forms.ts TRICK_SHOT): Sunburst Ricochet's shards home on your target. Nothing without it.
  "trick-shot": { name: "Trick Shot", text: `Needs Sunburst Ricochet set too; without it, nothing. With both: a Lumen Spindle shot passes through the foes in its way to the wall behind them, and the sunburst's shards streak back and home on the foe you are targeting (your lock, else the foe auto aim picks); if it falls first, on your next target. They curve in, never snap, and fly on as before when no foe is near. Each shard still strikes a foe once for ${Math.round(SUNBURST.share * 100)}% of the shot; up to ${TRICK_SHOT.perTarget} of one burst can strike the foe they home on (${SUNBURST.perEnemy} on any other). Still magic (Focus).` },
  "continuous-assault": { name: "Continuous Assault", text: `With the Carbine: a charged beam released at least ${Math.round(CONTINUOUS_ASSAULT.threshold * 100)}% full calls ${CONTINUOUS_ASSAULT.count} lasers down from the sky, ${CONTINUOUS_ASSAULT.gap} s apart, onto the foe it strikes (or the one nearest where it ends). Each tracks its foe and strikes everything within ${CONTINUOUS_ASSAULT.radius} tile for ${Math.round(CONTINUOUS_ASSAULT.share * 100)}% of the beam. Nothing with any other tool. Grows with Finesse, as the Carbine does.` }, // tool-forms.ts CONTINUOUS_ASSAULT; 2026-11-12 replaces the Lumen Carbine (now the Carbine tool)

  "mages-hand": { name: "Mage's Hand", text: `With the Quandrix Staff: a tap still casts a hand; hold Attack and the hand you cast last clenches into a fist. It grabs every foe it touches (up to ${QUANDRIX.fist.maxGrab}) and drags them toward you, then bursts after ${QUANDRIX.fist.time} s wherever it is (let go early and it keeps dragging until then while you fight on), for ${Math.round(QUANDRIX.fist.burst.share * 100)}% of the staff within ${QUANDRIX.fist.burst.radius} tiles. Bosses, world beasts and elites hold their ground but take the burst. Awakened, the slammed hand becomes a suction cup instead: it yanks the foes about it in hard, then keeps drawing them in, while every other hand out flies to your target. Nothing with any other weapon. Grows with Focus, as the staff does.` }, // quandrix-staff.ts QUANDRIX.fist (2026-11-13)
  nanoknives: { name: "Mirage of Blades", text: "Each Great Sweep throws a great spinning blade (a great sword, then a great axe, then a great shuriken) that cuts through every foe out to 5 tiles, then homes back to you, cutting again, for up to 2.5 s. Up to 3 at once; Echo in the tool throws more. Bursts with Volatile, grows with Charged Air. Still physical (Might)." }, // release 649: was Nanoknives (the key stays for saves)
};
// Weapon arts (weapon-arts.ts, Tim 2026-11-13): one per primary weapon, each doing nothing with another weapon. Three presses
// arm it; hold Attack to charge it (a perfect window on a ring) and let go to release it.
const ART = WEAPON_ARTS.arts, CH = WEAPON_ARTS.charge, ARM = `Attack ${WEAPON_ARTS.arm.presses} times to arm it (one charge is kept); then hold Attack to charge it and let go inside the ring's gold window for ${CH.perfectShare}x.`;
Object.assign(TOOL_FORMS, {
  "lava-slash": { name: ART["lava-slash"].name, text: `With the Verge Cleaver: ${ARM} You dash at the nearest foe (within ${ART["lava-slash"].dash} tiles) and slam the blade down: the ground erupts within ${ART["lava-slash"].radius} tiles. Scales with Might.` },
  "blade-stream": { name: ART["blade-stream"].name, text: `With the Fourfold Daggers: ${ARM} A storm of ${ART["blade-stream"].hits} light slashes cuts every foe within ${ART["blade-stream"].radius} tiles of you over ${ART["blade-stream"].span} s. Scales with Finesse.` },
  "cinder-javelin": { name: ART["cinder-javelin"].name, text: `With the Cinder Pike: ${ARM} You wind up and hurl the pike ${ART["cinder-javelin"].range} tiles, through up to ${ART["cinder-javelin"].pierce} foes; it returns to your hand. Scales with Finesse.` },
  // 2026-11-29: the held Cyclone Heel (was Ki Blast; the key stays for saves). Ki Blast is an item now (ki-blast.ts).
  "ki-blast": { name: ART["ki-blast"].name, get text() { return `With the Iron Fists: Attack ${WEAPON_ARTS.arm.presses} times to arm it; then hold Attack and spin the Cyclone Heel for as long as you hold it (up to ${CYCLONE_HOLD.maxHold} s; longer while Essence Walk runs, burning stamina). You can walk while spinning, and the leg strikes every foe around you ${Math.round(1 / CYCLONE_HOLD.tick)} times a second. Let go and it ends in a blast round you that grows wider and harder the longer you spun. A tap is still a punch. Scales with Might.`; } }, // a getter: brawler-spells.ts may still be loading when this table is made (an import cycle)
  transpose: { name: ART.transpose.name, text: `With the Salvage Blade: ${ARM} You set a seal on the ground (${ART.transpose.radius}-tile radius) for ${ART.transpose.base} s (${ART.transpose.perfectBase} s from a perfect release); each melee hit adds ${ART.transpose.perHit} s, up to ${ART.transpose.cap} s; set again while it stands, its time is added, up to ${ART.transpose.stack} s. Standing in it all your magic damage is ${Math.round(ART.transpose.spellDamage * 100)}% greater (spells, Imbue Weapon, dodge bursts, and the Carbine, Spark Coil, Lumen Spindle, Aether Orrery and Quandrix Staff) and you take ${Math.round(ART.transpose.damageTaken * 100)}% more damage, for ${ART.transpose.linger} s after you step out. One seal at a time.` },
});
// Breach the Multiverse (Tim, 2026-11-29; drivers-whip.ts BREACH): the Driver's Whip's art.
TOOL_FORMS.breach = { name: BREACH.name, text: `With the Driver's Whip: ${ARM} Every crippled foe within ${BREACH.reach} tiles of you explodes (up to ${BREACH.maxBlasts}): each blast strikes that foe harder the more Cripple stacks it carries, and every foe within ${BREACH.radius} tiles of it for ${Math.round(BREACH.splash * 100)}% of that. ${BREACH.spend === .5 ? "Half its" : `${Math.round(BREACH.spend * 100)}% of its`} stacks are spent. With nothing crippled near, the charge is kept. Scales with Finesse.` };
// Impact Crater (Tim, 2026-11-30; sky-hammer.ts SKY_HAMMER.crater): the Sky Crash's art. The wrath stored while it charges
// multiplies on top of the release share.
{ const C = SKY_HAMMER.crater; TOOL_FORMS["impact-crater"] = { name: "Impact Crater", text: `With the Sky Crash: ${ARM} You raise the hammer while you hold, then slam a crater ${C.radius} tiles across that erupts in a ring of ${C.spears} light spears hunting the foes near. Every 1% of your maximum health lost while you charge it (the robot's or rig's plating counts) makes the slam ${C.wrath.perShare}% harder, up to +${Math.round(C.wrath.cap * 100)}%. Scales with Might and Focus.` }; }
// Technomancer's Broil (Tim, 2026-11-30; sentinel-rig.ts BROIL): the Sentinel Rig's art, held like the Cyclone Heel.
TOOL_FORMS.broil = { name: BROIL.name, text: `With the Sentinel Rig: Attack ${WEAPON_ARTS.arm.presses} times to arm it (one charge is kept); then hold Attack: the arms stab into the ground and you stand still while you hold (up to ${BROIL.maxHold} s; longer while Essence Walk runs, burning ${BROIL.essence.staminaPerSec} stamina a second). Eruptions burst beneath up to ${BROIL.eruptions} foes within ${BROIL.reach} tiles every ${BROIL.tick} s (all of them under one foe if it stands alone); letting go ends it in a final burst ${BROIL.final.radius} tiles round you. Scales with Might and Finesse.` };
// Titan's Hunger (Tim, 2026-12-03; atlas-stone.ts ATLAS.hunger): the Atlas Stone's art, armed by its hunger and held.
// Supple Wrist and Wrecking Ball (Tim, 2026-12-29; atlas-stone.ts ATLAS.wrist, ATLAS.wreck): the Atlas Stone's pinball passives.
// Getters, as Tenet's.
TOOL_FORMS[ATLAS.wrist.id] = { name: "Supple Wrist", get text() { const C = ATLAS.wrist, R = ATLAS.rehit;
  return `With the Atlas Stone: each time you strike the rolling stone again (Attack within about ${R.reach} tiles of it, or the Storm Winder's throw) its moon and rings are jostled and strike every foe within ${C.jostle.radius} tiles of it. Strike it just as it touches you, or as it turns at the far end of a roll, for a perfect hit: a burst ${C.burst.radius} tiles round the stone (${C.burst.share}× a hit) and a wider, harder jostle. Scales with Might.`; } };
TOOL_FORMS[ATLAS.wreck.id] = { name: "Wrecking Ball", get text() { const C = ATLAS.wreck;
  return `With the Atlas Stone: once you strike the rolling stone again it rolls through walls (never breaking them), up to ${C.reach} tiles from you, never off the map, into a fizzle zone or through a sealed gate; and a Storm Winder tap on the ground with the stone out knocks it straight to that spot.`; } };
{ const H = ATLAS.hunger; TOOL_FORMS["titans-hunger"] = { name: "Titan's Hunger", text: `With the Atlas Stone: the stone's hits fill a hunger (not Attack presses). Full, hold Attack: you lift the stone overhead and it swells with light for ${H.windup} s (let go and it is called off, the hunger kept), then bursts in a blast ${H.nuke.radius} tiles round you (${H.nuke.share}× a hit); its three rings weave round you for ${H.weave.seconds} s, striking and icing, and its moon shatters into ${H.meteors.count} meteors on your foes; then stone, rings and moon come back. Scales with Might.` }; }
// Riptide Counter (Tim, 2026-12-08; benders-gourd.ts BENDERS_GOURD.riptide): the Bender's Gourd's passive (it has no armed art).
{ const R = BENDERS_GOURD.riptide; TOOL_FORMS["riptide-counter"] = { name: "Riptide Counter", text: `With the Bender's Gourd: a perfect parry with its ward fills your charge at once (the Tide Fist is ready, or the vortex when it is off cooldown), and Riptide lasts ${R.counterMs / 1000} s longer (${(R.ms + R.counterMs) / 1000} s in all). Nothing with any other weapon. Grows with Focus, as the gourd does.` }; }
// Conduit (Tim, 2026-12-29; gourd-static.ts GOURD_STATIC.conduit): the Bender's Gourd's second passive, for Static Tide (Movement
// Mastery's gourd affinity). A getter, as Tenet's.
TOOL_FORMS[GOURD_STATIC.conduitId] = { name: "Conduit", get text() { const C = GOURD_STATIC.conduit, L = C.life;
  return `With the Bender's Gourd and Movement Mastery (Static Tide): every foe a discharge strikes keeps a crackling static field that strikes it again and again, ${Math.round(C.share / C.tick / GOURD_STATIC.discharge.share * 100)}% of the discharge's first strike a second. The field lasts longer the fewer foes the discharge reached: ${L[0]} s on a lone foe, ${L[1]} s on two, down to ${L[L.length - 1]} s on ${L.length} or more${C.thin ? ", and spread over more foes it strikes more lightly by the same measure" : ""}. Nothing with any other weapon. Grows with Focus, as the gourd does.`; } };
// Predator's Eye (Tim, 2026-12-09; greatbow.ts GREATBOW.predator): the Greatbow's passive (it has no armed art).
// Earth Mother (Tim, 2026-12-12; architects-compass.ts ARCHITECTS_COMPASS.earthMother): the Architect's Compass's passive, a reliquary's.
{ const E = ARCHITECTS_COMPASS.earthMother; TOOL_FORMS["earth-mother"] = { name: "Earth Mother", text: `With the ${ARCHITECTS_COMPASS.name}: the Great Spire grows as a great tree that rains bursting seeds for ${E.seeds.seconds} s; the awakened spinning tiles fling rocks in a ring; and the Engine Worm takes root, bursting thorned roots with its cables that leave briar patches (slowing foes and hurting them for ${E.briars.life} s). Tile Volley is unchanged. Nothing with any other weapon.`, rules: E }; }
{ const R = GREATBOW.predator; TOOL_FORMS["predators-eye"] = { name: "Predator's Eye", text: `With the ${GREATBOW.name}: damaging a foe within ${R.radius} tiles of a foe under Hunter's Mark marks it too (for ${R.seconds} s). Each mark spreads at most once every ${R.cooldown} s, and a spread mark spreads only ${R.generations} steps from the one your arrow laid.`, rules: R }; }
// Fire Lord (Tim, 2026-12-12: renamed from Pyromancer the same day; key field:pyromancer, pyromancer.ts PYROMANCER): the Verge Cleaver's fire passive (it has no armed art). A getter: the
// numbers are read when the text is, so an import cycle never leaves them unset.
const CORPSE_GOLEM_ID = "charnel-colossus"; // corpse-golem.ts CORPSE_GOLEM.id (restated: the table may be loading in an import cycle; tests keep them equal)
const PYROMANCER_NAME = "Fire Lord"; // pyromancer.ts PYROMANCER.name (restated: TOOL_FORMS is built before an import cycle may have set it; tests keep them equal)
TOOL_FORMS.pyromancer = { name: PYROMANCER_NAME, get text() { const P = PYROMANCER, W = P.swathe, E = P.eruption, C = P.clones;
  return `With the Verge Cleaver: every swing leaves a swathe of burning ground along its arc for ${W.life} s; foes standing in it take ${Math.round(W.share * 100)}% of a hit every ${W.tick} s and are set burning. With ${P.slamPassive.name} worn too, a jump-attack slam that lands on or near burning ground (the Fissure's lava crack counts) erupts: every foe within ${E.radius} tiles takes ${E.share}x a hit (more the more fire lies there), the fire round the landing is consumed, and ${C.branching[0]} fire clones of you rise from it, leap at your foes and slam them for ${Math.round(C.share * 100)}% of a hit. Each foe the clones strike while it stands in fire raises ${C.branching[1]} more from where it stands, and the next wave ${C.branching[2]} from each: ${C.depth} waves at most, ${C.cap} clones at most, one wave every ${C.cooldown} s. Nothing with any other weapon. Scales with Might.`; } };
// Mage Master (Tim, 2026-12-12; mage-master.ts MAGE_MASTER): the Salvage Blade's mage passive. A getter, as Pyromancer's.
TOOL_FORMS["mage-master"] = { name: "Mage Master", get text() { const M = MAGE_MASTER, B = M.bands, E = M.empowered;
  return `With the Salvage Blade: every ${M.meter.hitsPerPip} swings that land fill a pip of the Mage meter (${M.meter.pips} pips). ${ARM.split(";")[0]}; then hold Attack. Let go early: with Transpose held its seal is set, else a burst of magic round you; either way your magic damage rises ${Math.round(M.buff.spellDamage * 100)}% for ${M.buff.seconds} s (${Math.round(M.buff.transpose * 100)}% with Transpose), and your mages' with it. Hold on past ${B.small} s and your mages glow and charge with you, scorching any foe that touches them; let go and each lobs a great orb that bursts into a ring of energy, harder the longer you held (with no mage out you hurl one yourself). Hold to ${B.full} s and let go (or hold to ${B.max} s) to spend a pip and summon a black mage where you stand: it casts magic orbs at your target for ${M.mages.life} s (up to ${M.mages.cap}; a new one replaces the oldest), and standing near them gives a small share of Transpose's buff for each (at most +${Math.round(M.pylon.cap * 100)}% magic damage). Let go inside the gold perfect window at the full band's start and the mage is sublime: a red crystal tops its staff and it deals ${Math.round(M.sublime.damage * 100)}% more damage. ${M.noMageFull === "two" ? `With no mage out, a full charge summons ${M.noMage.mages} at once.` : `With no mage out and an empty meter, a full charge gathers ${M.noMage.pips} pips instead.`} Echo glyphs in the blade echo every orb. A mage in Transpose's seal is empowered: its hits deal ${E.damage}x, build Encumbered and pull foes toward it, the seal grows, and its buff rises ${Math.round(M.seal.perMage * 100)}% for each (at most +${Math.round(M.seal.cap * 100)}%). Gathered Breath reaches each band sooner and holds the last longer. ${M.forestroke.summon ? "Forestroke lets go early and then summons as a full charge would. " : ""}Nothing with any other weapon. Grows with Focus.`; } };
// Night Hawk (Tim, 2026-12-12; night-hawk.ts NIGHT_HAWK): the Fourfold Daggers' blackbird passive. A getter, as Mage Master's.
TOOL_FORMS["night-hawk"] = { name: "Night Hawk", get text() { const H = NIGHT_HAWK, B = H.bands, S = H.shield, V = H.volley, T = H.tornado;
  return `With the Fourfold Daggers: every cut sends a blackbird diving on what you strike (${Math.round(H.dive.share * 100)}% of the cut; Echo copies send theirs too; up to ${H.dive.cap} diving at once). ${ARM.split(";")[0]}; then hold Attack. Every release spends the charge. Let go before ${B.small} s for the Wind Vortex: for ${S.seconds} s you take ${Math.round(S.reduction * 100)}% less damage, and it stores what it stops and ${Math.round(S.through * 100)}% of what gets through (up to ${Math.round(S.storeCap * 100)}% of your maximum health); each cut that strikes channels ${Math.round(S.channel.share * 100)}% of the store into the foe (at most ${S.channel.cap}x the cut). Let go from ${B.small} s for the Blackbird Volley: ${V.count} birds in a staggered rank ${V.width} tiles wide fly ${V.range} tiles, piercing every foe (${V.min}x to ${V.max}x a hit, the longer you held). Hold to ${B.full} s (it releases itself at ${B.max} s) for the Tornado Flock: ${T.birds} blackbirds sweep in from four sides and circle ${T.radius + T.grow} tiles round you, striking every foe inside every ${T.tick} s, then scatter outward through your foes; with Blade Stream held its blade storm fires too, ${T.grow} tile wider. With the Wind Vortex up the flock follows you for ${T.shielded.linger} s, ${T.shielded.damage}x harder. Gathered Breath reaches each band sooner. Nothing with any other weapon. Scales with Might.`; } };
// The Trephining Blade's passives (Tim, 2026-12-17; trephining-blade.ts TREPHINING_BLADE.martyr / .lastEmber). Getters, as Night Hawk's.
TOOL_FORMS["martyrs-edge"] = { name: "Martyr's Edge", get text() { const T = TREPHINING_BLADE, M = T.martyr;
  return `With the ${T.name}: the reins come off. Its blood costs no longer stop at ${Math.round(T.blood.floor * 100)}% of your health: they can kill you (the health bar flashes when your next cut would), and your swings always carry blood. Instead of going plain when you run low, the blade grows hungrier: no bonus above ${Math.round(M.none * 100)}% health, rising to +${Math.round(M.max * 100)}% damage at ${Math.round(M.full * 100)}% and below. Nothing with any other weapon.`; } };
TOOL_FORMS["last-ember"] = { name: "Last Ember", get text() { const T = TREPHINING_BLADE;
  return `With the ${T.name}: below ${Math.round(T.lastEmber.below * 100)}% of your maximum health, Kindled Blood (the full charge) costs no health. Its cooldown still holds. Nothing with any other weapon.`; } };
// The Rampart Staff's passive (Tim, 2026-12-18; rampart-staff.ts RAMPART_STAFF.tenet). A getter, as Martyr's Edge's.
TOOL_FORMS.tenet = { name: "Tenet", get text() { const T = RAMPART_STAFF, N = T.tenet;
  return `With the ${T.name}: Ballast holds up to ${N.max} (not ${T.ballast.max}), the Ironwood Guard's Riposte window is ${Math.round((N.widen - 1) * 100)}% longer, and the Psionic Shield starts refilling ${N.idle} s after a blow (not ${T.shield.idle} s). Nothing with any other weapon.`; } };
// The Rampart Staff's second passive and the Skull Clamp's (Tim, 2026-12-19; rampart-staff.ts RAMPART_STAFF.faultLine, skull-clamp.ts
// SKULL_CLAMP.afterthought). Getters, as Tenet's.
TOOL_FORMS["fault-line"] = { name: "Fault Line", get text() { const T = RAMPART_STAFF, F = T.faultLine;
  return `With a Psionic Shield (the ${T.name}, or the ${SKULL_CLAMP.name} alone at half): you deal up to ${Math.round(F.pressure * 100)}% more damage as the shield empties (all of it while it is broken). When it breaks it shatters in a burst round you (${F.shatter.radius} tiles, ${F.shatter.factor}× the shield's size). What it absorbs fills a Shield Charge; full, Ironwood Guard (with the Clamp alone, a Perform with nothing spelled) spends it: with the shield up it detonates (a burst as big as the shield is full, then the break), broken it reforges whole at once.`; } };
TOOL_FORMS.afterthought = { name: "Afterthought", get text() { const C = SKULL_CLAMP;
  return `With the ${C.name}: every Perform that lands also fires a free psychic move, the one its refrain's last note answers (◆: Recoil Wave, ○: Ring Pulse's pull), with no cooldown and no note; and refrains last ${Math.round((C.afterthought.seconds - 1) * 100)}% longer, a pinned one too. Nothing without the Clamp.`; } };
// Wandering Stars (Tim, 2026-12-22; tool-forms.ts ORRERY_STARS): the Aether Orrery's passive. A getter, as Tenet's.
TOOL_FORMS["wandering-stars"] = { name: "Wandering Stars", get text() { const Z = ORRERY_STARS, T = Z.strike, D = Z.dart, W = Z.swell, H = ORRERY.halo;
  return `With the ${ORRERY.item.name} in your tool slot: its circling orbs never leave you. They gather round you at once and stay, whatever you fight with, on every floor (until you fall), weaving in and out as they circle. Every foe in the ring ${T.inner} to ${T.outer} tiles round you (not right on you) takes ${Math.round(T.share * 100)}% of the Orrery's power, at most once every ${T.perFoe[0]} s (${T.perFoe[T.perFoe.length - 1]} s with ${H.max} orbs). Every ${D.every} s an orb darts at the nearest foe within ${D.range} tiles and swings back, striking it for ${Math.round(D.share * 100)}%. Each tap orb or charged release you fire swells them: ${Math.round(W.perStack * 100)}% stronger a Swell, up to ${W.max}; ${W.quiet} s without one, a Swell fades every ${W.fade} s. Nothing with any other tool. Grows with Focus, as the Orrery does.`; } };
// Viscera Spikes (Tim, 2026-12-24; ascetic-headdress.ts ASCETIC.spikes): the Ascetic's Headdress's passive. A getter, as Tenet's.
TOOL_FORMS["viscera-spikes"] = { name: "Viscera Spikes", get text() { const A = ASCETIC, S = A.spikes, M = S.smite, P = A.pop;
  return `With the ${A.name} worn it replaces the Viscera Wave with Smite Pop. Your damage lays Smite on the foe it strikes; it lingers, fading only after ${A.smite.lull} s untouched. The gauge feeds your damage as it fills, up to +${Math.round(A.charge.spiked * 100)}% full. Attack pops every foe within ${P.radius} tiles: each takes a share of your damage plus ${Math.round(P.share * 100)}% of its Smite, the harder the fuller the gauge, and the gauge empties (with no foe near nothing happens and the gauge is kept). Hold Attack to charge it: x${P.charge.mul.slice(1).join(', x')} as hard (its reach stays the same) at ${P.charge.at.join(', ')} s (Gathered Breath sooner; a dodge or a stun lets it go unspent). Each time a foe's Smite fills (${M.every} s of your own damage) a spike is banked, up to ${M.cap}; when your blows on it settle, or when you pop it, they erupt under it one after another, each dealing ${Math.round(S.damage * 100)}% of the damage that filled it (${Math.round(S.chain * 100)}% more for each after the first). Nothing without the Headdress.`; } };
// God Hand (Tim, 2026-12-27; movement-mastery.ts GOD_HAND): the Iron Fists' and the Nunchaku's passive (Shadow Boxing lends it to any
// melee weapon): a melee blow fires the dodge pops. A getter, as Tenet's; the name restated as Movement Mastery's is.
TOOL_FORMS["god-hand"] = { name: "God Hand", get text() { return MASTERY_TEXT.godHand; } };
// Rapid Reload (Tim, 2026-11-19; hit-cast-passives.ts RAPID_RELOAD): every charged release counts, whatever the tool or weapon.
TOOL_FORMS["rapid-reload"] = { name: "Rapid Reload", text: PASSIVE_TEXT["rapid-reload"], rules: RAPID_RELOAD };
export const FIELD_KEYS = Object.keys(FIELD_PASSIVES).map((id) => `field:${id}`);
// The field passives that need no spell (FIELD_PASSIVES `general`): listed with the Lattice's General group, not its Spells group.
export const GENERAL_FIELD_KEYS = Object.keys(FIELD_PASSIVES).filter((id) => FIELD_PASSIVES[id].general === true).map((id) => `field:${id}`);
// Guiding Moonlight (Tim, 2026-12-09): the id `rephrase` is historical (the working name), kept because saves and lists store `field:rephrase`.
TOOL_FORMS.rephrase = { name: "Guiding Moonlight", text: "With Moon Phase: rapier hits gather three piercing light daggers; charged moves release extra daggers, the counter calls six falling light swords, and the auger hunts longer. As Moonbeam, weaker copies of your crescents return. Copies generate no new copies or moon charge. Nothing with another weapon." };

// Eclipse (Tim, 2026-12-28; moonfall.ts ECLIPSE, moonbeam.ts tickMoonbeam): the Moon Phase stays in its great form.
TOOL_FORMS.eclipse = { name: "Eclipse", text: "With Moon Phase: it takes its great form at once and keeps it. Its blows spend no uses, so it never turns back to the rapier until you unset Eclipse or put the Moon Phase away. The Moonfall builds and falls as ever; no new homing spirals form (those already out keep their power until they fade). Nothing with another weapon." };

// Charnel Colossus (Tim, 2026-12-30; corpse-golem.ts CORPSE_GOLEM): the Charnel Censer's Flesh Giant. A getter, as Mage Master's.
// (Set before Extinction so Extinction stays the last key, as tests/extinction.test.ts pins.)
TOOL_FORMS[CORPSE_GOLEM_ID] = { name: "Charnel Colossus", get text() { const G = CORPSE_GOLEM, F = G.feed, W = G.wraith;
  return `With the Charnel Censer: a Requiem Slam (the full charge) with at least ${G.form.need} heaps within ${G.form.reach} tiles (a Grave Bomb counts its weight) pulls them together into a ${G.golem} instead of bursting them. He lives ${G.life.min} s, ${G.life.perWeight} s more for each heap past ${G.form.need} (at most ${G.life.max} s), and eats the heaps near him to live on: ${F.full} s a corpse, ${F.husk} s a husk, never past ${F.cap} s left. He follows you, stands between you and your foes and fights with four arms (left, left, then right, right), spews bile on a crowd, and draws foes off you. Near him your corpse damage is ${Math.round((G.aura.corpse - 1) * 100)}% greater and your Incense lasts ${G.aura.incense} s longer. Smoke him with ${W.stacks} stacks of Incense (your spin or your chain) and he becomes a wraith for ${W.seconds} s: a great axe and a cleaver of wraith steel in his lower hands, each chop throwing smoke, smoke dashes, grabs. Ossein Lances (the medium charge) detonates him as a giant Grave Bomb; he leaves corpses when he bursts or falls. One at a time, as one of your summons; never in a town. Corpse damage (Incense scales it). Nothing with any other weapon.`; } };
// Extinction (Tim, 2026-12-12; extinction.ts EXTINCTION): the Driver's Whip's necromancer passive. A getter, as Mage Master's.
TOOL_FORMS.extinction = { name: "Extinction", get text() { const E = EXTINCTION, B = E.bands, L = E.lunge, W = E.wraiths;
  return `With the Driver's Whip: a foe carries up to ${E.capMul}x the Cripple stacks (${CRIPPLE.stacks.ordinary} become ${CRIPPLE.stacks.ordinary * E.capMul}). ${ARM.split(";")[0]}; then hold Attack. Let go before ${B.small} s: a wraith bursts from you and lunges ${L.range} tiles along your aim, chopping the first foe it meets (or the nearest where it ends) for ${L.share}x a hit and ${L.stacks} Cripple stacks. Let go between ${B.small} s and ${B.full} s: Wraith Mode for ${E.mode.seconds} s, every foe's Cripple ticking ${E.mode.tickRate}x as fast (entering it again refreshes it; it never runs longer). Hold to ${B.full} s and let go (or hold to ${B.max} s): Breach the Multiverse fires, and ${W.count} wraiths fly out of the burst, each slashing ${W.slashes} different foes in turn for ${Math.round(W.share * 100)}% of a hit and ${W.stacks} Cripple stacks a slash. Gathered Breath reaches each band sooner. Nothing with any other weapon. Scales with Finesse.`; } };

export const TOOL_FORM_KEYS = Object.keys(TOOL_FORMS).map((id) => `field:${id}`);
export function fieldForm(key) {
  const [kind, id] = String(key).split(":"), f = kind === "field" && (FIELD_PASSIVES[id] || TOOL_FORMS[id]);
  return f ? { id: key, field: true, alt: false, name: f.name, text: f.text } : null;
}
export const fieldOn = (save, id) => latticePassives(save).includes(`field:${id}`);

// Viscera Spikes (ascetic-headdress.ts ASCETIC.spikes): set in a Lattice passive slot, working only while the Headdress is worn,
// and the slot's word when it is set but idle (menu-arcanum.ts; '' while it works).
export const spikesSlotted = (save) => fieldOn(save, ASCETIC.spikes.id);
export const spikesOn = (save) => asceticWorn(save) && spikesSlotted(save);
// Trick Shot (tool-forms.ts TRICK_SHOT): set but idle without Sunburst Ricochet; the slot's word then ('' while it works).
export const TRICK_SHOT_KEY = `field:${TRICK_SHOT.id}`;
export const trickShotIdle = (save) => (fieldOn(save, TRICK_SHOT.id) && !fieldOn(save, TRICK_SHOT.needs) ? `Inactive: set ${TOOL_FORMS[TRICK_SHOT.needs].name} too` : "");
// The idle word for any Lattice passive key that has one (Viscera Spikes, Trick Shot), else ''.
export const passiveIdle = (save, key) => (key === ASCETIC.spikes.key ? spikesIdle(save) : key === TRICK_SHOT_KEY ? trickShotIdle(save) : "");
export const spikesIdle = (save) => (spikesSlotted(save) && !asceticWorn(save) ? `Inactive: wear the ${ASCETIC.name}` : "");
