// The progression table (docs/progression-design.md, revision 3; Phase 1, "the spine"). Pure data and pure reads: nothing
// in the table grants, gates, removes or saves anything, and nothing in the game reads it to decide what the Wayfarer may do.
// Phase 2 (at the end of this file) adds the two things that write: a new journey's start (startJourney: the mode, the start
// version, the chosen weapon and tool, Exploration's Aegis) and the mode switch (switchProgression), both on save.progression.
//
// One row per player ability in the design's inventory (section 1): disciplines, spells, Constellation nodes and their
// secondary forms, Lattice field passives, the Arcana passives, weapon arts and tool forms, awakened moves, weapons, tools,
// armour and charm, Echoes, the glyph families, marginalia and supplies, mounts and companions, traversal and utility. Each row:
//   id          the code's own key, in its own namespace: "skill:<id>" and "spell:<id>" (spell-slots.ts CASTABLES), a bare node id
//               (constellation.ts BRANCHES), "<node>:alt" (ALT_PASSIVES, as the Lattice keys it), "field:<id>" (lattice-fields.ts
//               FIELD_KEYS and TOOL_FORM_KEYS), "passive:<id>" (lore.ts ARCANA_UNLOCKS), "awakened:<id>" (weapon-arts.ts
//               AWAKENED_IDS), "gear:<key>" (items.ts WEAPON_SCALING / TOOL_SCALING keys; armour and charm by name), "echo:<id>"
//               (echoes.ts ECHO_IDS), "glyph:", "resonance:", "triad:", "pairing:", "tesseract:", "marginalia:", "potion:",
//               "meal:", "supply:", "mount:", "companion:", "utility:" and "seed:" likewise.
//   group       GROUPS below; archetypes: ARCHETYPES (the design's 2.5 table; empty means general).
//   v0          today's rules (Classic): { route, how, gate } — the route code (ROUTES), how it is obtained today, and the
//               power gate as data ({ aperture } | { tier } | { level } | { listeners }), or null.
//   v1          the Exploration proposal (section 3): { route, where }. Not live: Phase 3 onward reads it.
//   tier        where it waits under v1 (TIERS: a ring R0-R5 or a layer), or null when it is not placed.
//   pool        the v1 pool, from the v1 route: start, core, world, reliquary, viscera or found.
//   visibility  the v1 "Seen" column: D directed, H hinted, X hidden.
//   hint        the one-line first-use hint (section 4A.2); controls: how to use it, touch first, keys in brackets.
//   obtained    the compendium's "how it was obtained" phrasing under today's rules.
//   own         how ownershipV0 reads the save (today's rules): a kind and its argument.
// What each one does is read from the game's own tables (doesText), so the how-to never drifts from the game.
//
// The compendium (compendium()) and the Pace line (pace()) read the save as it is; nothing new is saved.
import { SPELLS, APERTURE_SKILLS, APERTURE_BANDS, apertureBand, skillRank, spellOpen, spellOpenClassic, explorationGateOpen, weaponKey, toolKey, WEAPON_SCALING, TOOL_SCALING, SCALING_LABELS, FOURFOLD_DAGGERS, QUANDRIX_STAFF } from "./items.js?v=r1561-a27f40507275";
import { ensureProgression, progressionMode, progressionKept, modeInfo, PROGRESSION_MODES, PROGRESSION_RECORD, START_FRAME, saveFrame, EXPLORATION, exploring } from "./journey-start.js?v=r1561-a27f40507275";
import { freshViewportState } from "./foundry.js?v=r1561-a27f40507275";
import { ensureSlots, PRESETS } from "./spell-slots.js?v=r1561-a27f40507275";
import { BRANCHES, ALT_PASSIVES, hasNode, altUnlocked } from "./constellation.js?v=r1561-a27f40507275";
import { FIELD_PASSIVES, TOOL_FORMS } from "./lattice-fields.js?v=r1561-a27f40507275";
import { wardOwned } from "./wards.js?v=r1561-a27f40507275"; // the ward passives (2026-12-28)
import { NIMBUS } from "./nimbus.js?v=r1561-a27f40507275"; // the Nimbus (2026-12-19): a Lattice passive found in the world
import { latticeOpen, TRANSIT_LATTICE } from "./transit-lattice.js?v=r1561-a27f40507275";
import { AWAKENED_ARTS } from "./weapon-arts.js?v=r1561-a27f40507275";
import { DRIVERS_WHIP_FIND } from "./drivers-whip.js?v=r1561-a27f40507275"; // the Driver's Whip's find (2026-11-29)
import { GREATBOW } from "./greatbow.js?v=r1561-a27f40507275"; // the Greatbow (2026-12-09)
import { GREATBOW_FIND } from "./greatbow-find.js?v=r1561-a27f40507275";
import { ARCHITECTS_COMPASS } from "./architects-compass.js?v=r1561-a27f40507275"; // the Architect's Compass (2026-12-12)
import { COMPASS_FIND } from "./architects-compass-find.js?v=r1561-a27f40507275";
import { TREPHINING_BLADE } from "./trephining-blade.js?v=r1561-a27f40507275";
import { RAMPART_STAFF, RAMPART_CURVE } from "./rampart-staff.js?v=r1561-a27f40507275"; import { CHARNEL_CENSER } from "./charnel-censer.js?v=r1561-a27f40507275"; import { CENSER_FIND } from "./charnel-censer-find.js?v=r1561-a27f40507275"; /* the Charnel Censer (2026-12-30) */ import { RAMPART_FIND } from "./rampart-staff-find.js?v=r1561-a27f40507275"; import { SKULL_CLAMP } from "./skull-clamp.js?v=r1561-a27f40507275"; import { CLAMP_FIND } from "./skull-clamp-find.js?v=r1561-a27f40507275"; /* the Skull Clamp (2026-12-19) */ // the Rampart Staff (2026-12-18) // the Trephining Blade and the Injector (2026-12-17)
import { BLADE_FIND } from "./trephining-blade-find.js?v=r1561-a27f40507275"; import { INJECTOR_FIND } from "./injector-find.js?v=r1561-a27f40507275";
import { BENDERS_GOURD, GOURD_FIND } from "./benders-gourd.js?v=r1561-a27f40507275"; // the Bender's Gourd (2026-12-08)
import { PLAGUE_MINES, PLAGUE_MINES_FIND, PLAGUE_SPIKES } from "./plague-mines.js?v=r1561-a27f40507275"; // Plague Mines' find (2026-11-29)
import { SKY_HAMMER } from "./sky-hammer.js?v=r1561-a27f40507275"; // the Sky Crash (2026-11-30)
import { STORM_WINDER } from "./storm-winder.js?v=r1561-a27f40507275"; // the Storm Winder (2026-11-30)
import { BROIL, EDGE } from "./sentinel-rig.js?v=r1561-a27f40507275"; // the Sentinel Rig's find, art and awakening (2026-11-30)
import { ZIPCASTER, ROCKET_RAIN } from "./zipcaster.js?v=r1561-a27f40507275"; // the Zipcaster's find (2026-11-30)
import { CLOUDFRONT } from "./cloudfront.js?v=r1561-a27f40507275"; // the Cloudfront's find and awakening (2026-12-04)
import { ATLAS } from "./atlas-stone.js?v=r1561-a27f40507275"; // the Atlas Stone (2026-12-03)
import { ASCETIC } from "./ascetic-headdress.js?v=r1561-a27f40507275"; // the Ascetic's Headdress (2026-11-30)
import { HAMMER_CLAP } from "./brawler-spells.js?v=r1561-a27f40507275";
import { ECHOES, MINION_ECHOES } from "./echoes.js?v=r1561-a27f40507275";
import { MONSTER_PACK } from "./monster-pack.js?v=r1561-a27f40507275";
import { GLYPHS, RESONANCES, TRIADS } from "./glyphs.js?v=r1561-a27f40507275";
import { PAIRINGS } from "./spell-slots.js?v=r1561-a27f40507275";
import { TESSERACTS, tesseractClass } from "./tesseracts.js?v=r1561-a27f40507275";
import { MARGINALIA } from "./marginalia.js?v=r1561-a27f40507275";
import { POTIONS, potionKnown, potionHealText } from "./potions.js?v=r1561-a27f40507275";
import { INGREDIENTS } from "./meals.js?v=r1561-a27f40507275";
import { MOUNT_BEASTS, BEASTMASTER } from "./beast-mounts.js?v=r1561-a27f40507275";
import { ARCANA_UNLOCKS, arcanaHas } from "./lore.js?v=r1561-a27f40507275";
import { SEEDS } from "./skylands.js?v=r1561-a27f40507275";
import { tierCap } from "./stages.js?v=r1561-a27f40507275"; // the Listener named where its rewards are (Paths, part 1)
import { WORLD_ROUTE_OF, MILESTONES, MILESTONE_FOR, RELIQUARY, worldWithheld, earnedWorld, formFound, featCount, milestoneLine, milestonesUnderWay } from "./world-routes.js?v=r1561-a27f40507275"; // Phase 6
import { STORY_ROUTE_OF, STORY_SEEN, STORY_SINCE, QUESTS, QUEST_FOR, QUEST_IDS, questOpen, questStep, threadReward, carrierOf, storyWithheld, VISCERA_SHOP, boughtRumour } from "./quests.js?v=r1561-a27f40507275"; // Phase 7; Phase 8

export const PROGRESSION_TABLE_VERSION = EXPLORATION.table; // 2 from Phase 3: Exploration's gates (journey-start.ts EXPLORATION)
export const ROUTES = Object.freeze({
  S: "Held from the start", a: "Levelling and the Arcanum", b: "A quest", c: "A milestone", d: "A thread's ending",
  R: "A reliquary", V: "Divine Viscera", F: "Found", U: "An upgrade", W: "The forge and the market",
});
export const TIERS = Object.freeze(["R0", "R1", "R2", "R3", "R4", "R5", "Sea", "Sky", "Under", "Strange"]);
export const POOL_OF = Object.freeze({ S: "start", a: "core", b: "world", c: "world", d: "world", R: "reliquary", V: "viscera", F: "found", U: "found", W: "found" });
export const VISIBILITY = Object.freeze({ D: "directed", H: "hinted", X: "hidden" });
export const ARCHETYPES = Object.freeze({ brawler: "Brawler", blade: "Blade", spellblade: "Spellblade", caster: "Caster", gunner: "Gunner", warden: "Warden", beastcaller: "Beastcaller" });
export const GROUPS = Object.freeze([
  { id: "disciplines", title: "Disciplines" }, { id: "spells", title: "Spells" }, { id: "nodes", title: "Constellation" },
  { id: "forms", title: "Secondary forms" }, { id: "lattice", title: "Lattice field passives" }, { id: "arcana", title: "Arcana passives" },
  { id: "arts", title: "Weapon arts and tool forms" }, { id: "awakened", title: "Awakenings" }, { id: "gear", title: "Weapons, tools, armour and charm" },
  { id: "echoes", title: "Echoes" }, { id: "glyphs", title: "Glyphs and their combinations" }, { id: "marginalia", title: "Marginalia" },
  { id: "supplies", title: "Supplies" }, { id: "mounts", title: "Mounts and companions" }, { id: "traversal", title: "Traversal and utility" },
].map((g) => Object.freeze(g)));
// The Pace line counts abilities; these groups are counted apart (Echoes) or are not abilities (supplies).
export const PACE_SKIPS = Object.freeze(["echoes", "supplies"]);

// Shared control lines (keys: input.ts; slot letters: spell-slots.ts SLOT_LABELS).
const SLOT = "Set it in slot A, B, C or D (Menu → Arcanum), then tap that slot [F, G, C, B]";
const SKILL = "Learn it in Menu → Arcanum, then set it in slot A, B, C or D and tap that slot [F, G, C, B] to start it.";
const CAST = `${SLOT} to cast it at your target.`;
const BUFF = `${SLOT}: it takes hold at once.`;
const PASSIVE = "Learn it in Menu → Arcanum. Always on; nothing to press.";
const WHILE = (s) => `Learn it in Menu → Arcanum. It works while ${s} holds: start ${s} from its slot.`;
const ALT = "From Infinite III, tap the learned node's switch in Menu → Arcanum to choose this form (free, any time), or set it in a Transit Lattice passive slot.";
const LATTICE = "Set it in a Transit Lattice passive slot (Menu → Arcanum → Lattice). Always on while it sits there.";
const ART = (w) => `Set it in a Transit Lattice passive slot, equip the ${w}, Attack [J] three times to arm it, then hold Attack and let go in the ring's gold window.`;
const FORM = (t) => `Set it in a Transit Lattice passive slot and equip the ${t}; it changes the tool's shot [Q].`;
const AWAKE = (w) => `Awakened ${w}: Attack [J] as usual; the move comes on its own.`;
const ECHO = "Menu → Arcanum → Echoes: set it in a notch (three notches, five once you reach the fifth Gate; Lattice Echo slots add more). It works by itself when its moment comes.";
const GEAR = (slot) => slot === "primary" ? "Equip it as your weapon (Pack → Gear). Attack [J]; hold to charge." : slot === "tool" ? "Equip it as your tool (Pack → Gear). Tool [Q]; hold to charge." : "Equip it in Pack → Gear. Always on while worn.";
const GLYPH = "Menu → Arcanum → Glyphs: inscribe it in a socket of a weapon, tool, spell, skill or armour.";
const MARGIN = "Fell a Margin Warden in a crossing and pick one of three; it is in the Scrapbook for good, and one pasted page runs a crossing.";

// Row builders. `v0` is [route, how, gate]; `v1` is [route, tier, seen, where].
const ROWS = [];
function add(group, id, name, arch, v0, v1, hint, controls, obtained, own, extra = {}) {
  const [r0, how, gate = null] = v0, [r1, tier, seen, where] = v1;
  ROWS.push(Object.freeze({ id, name, group, archetypes: Object.freeze(arch), v0: Object.freeze({ route: r0, how, gate: gate && Object.freeze(gate) }), v1: Object.freeze({ route: r1, where }),
    tier, pool: POOL_OF[r1], visibility: seen, hint, controls, obtained, own: Object.freeze(own), ...extra }));
}
const W = (r1, tier, seen, where) => [r1, tier, seen, where];

// ---------------------------------------------------------------- 1.1 Disciplines (6)
const discipline = (id, name, arch, gate, v1, hint, obtained) => add("disciplines", `skill:${id}`, name, arch, ["a", `A constellation point once Aperture reaches ${gate}`, { aperture: gate }], v1, hint, SKILL, obtained, ["skill", id]);
discipline("ember-form", "Ember Form", ["brawler", "spellblade"], 6, W("a", "R0", "D", "Aperture 6, at Sela's lens"), "Ember Form: your melee hits land harder and reach farther while it burns.", "Learned at Sela's lens for a constellation point, once Aperture reached 6.");
discipline("quickening", "Quickening", ["blade", "gunner"], 6, W("a", "R0", "D", "Aperture 6"), "Quickening: move faster and leap farther for a few seconds.", "Learned at Sela's lens for a constellation point, once Aperture reached 6.");
discipline("veil-guard", "Veil Guard", ["warden"], 18, W("a", "R1", "D", "Aperture 18"), "Veil Guard: a veil that softens every blow while it holds.", "Learned for a constellation point once Aperture reached 18.");
discipline("force-channel", "Force Channel", ["brawler", "gunner", "beastcaller"], 18, W("a", "R1", "D", "Aperture 18"), "Force Channel: a flat boost to melee, tool shots and spells while it holds.", "Learned for a constellation point once Aperture reached 18.");
discipline("rift-step", "Rift Step", ["blade"], 18, W("a", "R1", "D", "Aperture 18, as today; it combines with Aerial Step"), "Rift Step: tap where to step, or tap again to blink ahead.", "Learned for a constellation point once Aperture reached 18.");
add("disciplines", "skill:aerial-step", "Aerial Step", ["blade"], ["a", "The Motion capstone: Quickening mastered and Light Feet taken, for 2 points (Aperture 36 at the earliest)", { aperture: 36 }],
  W("a", "R0", "D", "Aperture 6, for one point, with no prerequisite: a discipline of its own"), "Aerial Step: walk on the air at the height you cast it. Twice before you touch ground.",
  `${SLOT} to step onto the air; jump to land back on it. Twice at most before your feet touch ground.`, "Taken as the Motion capstone, once Quickening was mastered.", ["skill", "aerial-step"]);

// ---------------------------------------------------------------- 1.2 Spells (14; the Cripple kit's two, 2026-11-29)
const spell = (id, name, arch, v0, v1, hint, controls, obtained, extra) => add("spells", `spell:${id}`, name, arch, v0, v1, hint, controls, obtained, ["spell", id], extra);
const FREE = ["S", "Open from the start, with no gate"], T13 = ["a", "Opens at Infinite III (Aperture tier 13)", { tier: 13 }];
spell("cinder-dart", "Cinder Dart", ["caster", "spellblade"], FREE, W("S", "R0", "D", "Held from the start: the short-cooldown starter spell (2.5 s)"), "Cinder Dart: a quick bolt of fire, ready again in seconds.", CAST, "Open to every Wayfarer from the first step.", { does: "A quick dart of fire that bursts where it lands; ready again in 2.5 s." });
spell("ember-ring", "Ember Ring", ["caster"], FREE, W("a", "R0", "D", "Level 3"), "Ember Ring: a ring of fire that burns whatever stands in it.", CAST, "Open to every Wayfarer from the first step.", { does: "A ring of fire on the ground near your target that burns every foe inside it for a few seconds." });
spell("grave-sun", "Grave Sun", ["caster"], FREE, W("a", "R1", "D", "Level 10"), "Grave Sun: a slow dark sun that scorches everything under it.", CAST, "Open to every Wayfarer from the first step.", { does: "A wide, lingering sun of dusk that strikes every foe beneath it again and again." });
spell("fire-burst", "Fire Burst", ["caster"], FREE, W("a", "R0", "D", "Level 6"), "Fire Burst: five cinder shells, each bursting into flame.", CAST, "Open to every Wayfarer from the first step.");
spell("aegis", "Aegis", ["warden", "brawler", "blade", "gunner"], T13, W("S", "R0", "D", "Held from the start, so parry builds work from minute one"), "Aegis: one second in which every blow is turned aside. Time it.", `${SLOT} just before a blow lands.`, "Opened at Infinite III.");
spell("shadow-boxing", "Shadow Boxing", ["brawler", "blade"], T13, W("a", "R4", "D", "Infinite III (tier 13), as today"), "Shadow Boxing: your swings carry you to your foe, and heal you a little.", BUFF, "Opened at Infinite III.");
spell("imbue-weapon", "Imbue Weapon", ["brawler", "spellblade"], T13, W("a", "R4", "D", "Infinite III (tier 13), as today"), "Imbue Weapon: every melee hit adds magic damage from your Focus.", BUFF, "Opened at Infinite III.");
spell("orbit-volley", "Orbit Volley", ["caster"], T13, W("a", "R4", "D", "Infinite III (tier 13), as today"), "Orbit Volley: press to gather orbs, press again to launch; gold is perfect.", `${SLOT} to gather orbs; tap it again to launch them. Launch while they glow gold.`, "Opened at Infinite III.");
spell("stillpoint", "Stillpoint", ["warden"], T13, W("a", "R4", "D", "Infinite III (tier 13), as today"), "Stillpoint: held time. Foes crawl, and shots inside it fall apart.", CAST, "Opened at Infinite III.");
spell("shadow-clone", "Shadow Clone", ["blade", "beastcaller"], T13, W("d", "R4", "X", "The Second Wayfarer: someone dressed as you leaves you, at the last, what they were"), "Shadow Clone: a shadow beside you copies your swings. Cast again to step into it.", `${SLOT} to cast it beside you; hold the slot to send it farther, and cast again to step into it.`, "Opened at Infinite III.");
spell("gravity-well", "Gravity Well", ["caster"], T13, W("d", "R2", "H", "The Well-Digger's Rope: the stone that never stops sinking, in your hand"), "Gravity Well: a vortex that drags foes to its eye.", CAST, "Opened at Infinite III.");
spell("essence-walk", "Essence Walk", ["caster"], T13, W("b", "R2", "D", "Tier 13. Eat any meal at Hollis Dray's; while it lasts, clear a Starfield crossing"), "Essence Walk: for 8 s a recovering spell casts anyway, for stamina, and 25% harder.", BUFF, "Opened at Infinite III.");
spell("heavenly-pact", "Heavenly Pact", ["brawler", "blade"], T13, W("a", "R2", "D", "Infinite III (tier 13), as Essence Walk opens"), "Heavenly Pact: for 8 s each swing costs stamina and strikes harder; heavy weapons pay more, hit far harder.", BUFF, "Opened at Infinite III.", { does: "A pact worn for 8 s: each weapon swing pays 5%, 8% or 13% of your maximum stamina (light, medium, heavy weapons) and strikes for 1.3 to 1.5 more ordinary hits per point paid; with too little stamina you cannot swing. The Nunchaku pays and strikes too (5%, 1.5 slashes a point, 3.5 with the Iron Fists)." });
spell("forestroke", "Forestroke", ["blade", "brawler", "spellblade"], T13, W("a", "R2", "D", "Infinite III (tier 13), as Essence Walk opens"), "Forestroke: stamina releases your weapon's art and awakened move at once, no swings first.", CAST, "Opened at Infinite III.", { does: "Releases at once your weapon's art or charge ladder (Transpose's seal, Mage Master's small band and a mage for a pip...), your awakened move and your weapon's own count, for 2.5% of your maximum stamina for each swing they still needed. Not cast when nothing can go. Under Essence Walk or Heavenly Pact it casts while recovering, for double." });
spell("cripple-vortex", "Cripple Vortex", ["warden", "blade"], T13, W("a", "R4", "D", "Infinite III (tier 13), with the Cripple kit"), "Cripple Vortex: an aura of rot round you; crippled foes inside hit softer and feed you.", BUFF, "Opened at Infinite III.", { does: "An aura that follows you for 12 s: foes inside deal up to 5% less damage by their Cripple stacks, catch a stack every 2 s, and their Cripple damage heals you a little." });
spell("kneecapper", "Kneecapper", ["blade", "gunner"], T13, W("a", "R4", "D", "Infinite III (tier 13), with the Cripple kit"), "Kneecapper: a lobbed ball that bursts and lays six Cripple stacks at once.", CAST, "Opened at Infinite III.", { does: "A ball of crippling energy lobbed in a short arc; it bursts where it lands and lays an intense Cripple on everything near." });

// ---------------------------------------------------------------- 1.3 Constellation nodes (24 rows; Aerial Step's capstone is skill:aerial-step)
const node = (id, name, branch, kind, arch, v1, hint, controls) => {
  const b = BRANCHES[branch], skill = APERTURE_SKILLS[b.active], cap = kind === "cap";
  add("nodes", id, name, arch, ["a", cap ? `2 constellation points once ${skill.name} is mastered and ${b.mod.name} is taken` : `A constellation point once ${skill.name} has a rank`, { aperture: skill.threshold }],
    v1, hint, controls, cap ? `Crowned the ${b.name} branch for 2 points, once ${skill.name} was mastered.` : `Joined the constellation for a point, once ${skill.name} had a rank.`, ["node", id, branch, kind]);
};
const A = (where, tier = "R1") => W("a", tier, "D", where);
node("ember-skin", "Ember Skin", "form", "mod", ["brawler", "spellblade"], A("A point, as today", "R0"), "Ember Skin: while Ember Form holds, your melee hits set foes burning.", WHILE("Ember Form"));
node("light-feet", "Light Feet", "motion", "mod", ["blade"], A("A point, as today", "R0"), "Light Feet: dodges cost 3 less stamina.", PASSIVE);
node("thorned-veil", "Thorned Veil", "veil", "mod", ["warden"], A("A point, as today"), "Thorned Veil: while Veil Guard holds, the nearest foe takes back part of each blow.", WHILE("Veil Guard"));
node("overflow", "Overflow", "force", "mod", ["caster", "spellblade", "gunner"], A("A point, as today"), "Overflow: while Force Channel holds, spells recover faster.", WHILE("Force Channel"));
node("rift-wake", "Rift Wake", "rift", "mod", ["blade"], A("A point, as today"), "Rift Wake: Rift Step tears a line that wounds foes you pass through.", PASSIVE);
node("colossus", "Colossus", "form", "cap", ["brawler"], A("Points, as today", "R2"), "Colossus: Ember Form lasts longer, and you take less damage in it.", WHILE("Ember Form"));
node("cinder-heart", "Cinder Heart", "form", "cap", ["brawler"], A("Points, as today", "R2"), "Cinder Heart: when Ember Form runs out, it bursts around you.", PASSIVE);
node("slipstream", "Slipstream", "motion", "cap", ["blade"], A("Points, as today", "R2"), "Slipstream: while Quickening holds, each dodge gives back stamina.", WHILE("Quickening"));
node("sanctuary", "Sanctuary", "veil", "cap", ["warden"], A("Points, as today", "R2"), "Sanctuary: while Veil Guard holds, your hits heal you.", WHILE("Veil Guard"));
node("mirror-veil", "Mirror Veil", "veil", "cap", ["warden"], A("Points, as today", "R2"), "Mirror Veil: the first blow during Veil Guard is undone.", WHILE("Veil Guard"));
node("amplifier", "Amplifier", "force", "cap", ["caster", "gunner", "beastcaller"], A("Points, as today", "R2"), "Amplifier: while Force Channel holds, Echo and glyph strikes deal half again.", WHILE("Force Channel"));
node("resonant-force", "Resonant Force", "force", "cap", ["brawler"], A("Points, as today", "R2"), "Resonant Force: kills during Force Channel extend it.", WHILE("Force Channel"));
node("fold", "Fold", "rift", "cap", ["blade"], A("Points, as today", "R2"), "Fold: Rift Step holds two charges.", PASSIVE);
node("anchor", "Long Step", "rift", "cap", ["blade"], A("Points, as today", "R2"), "Long Step: Rift Step reaches farther.", PASSIVE);
node("arcane-edge", "Arcane Edge", "form", "extra", ["spellblade"], W("d", "R2", "H", "The Toolmaker's Handles: the unshaped stave worn to your grip teaches the blade to carry the spell"), "Arcane Edge: each spell empowers your next three melee attacks.", PASSIVE);
node("casting-wind", "Casting Wind", "motion", "extra", ["caster"], W("c", "Sky", "D", "Cast 30 spells while gliding or air-walking"), "Casting Wind: each spell gives back stamina.", PASSIVE);
node("pocket-time", "Pocket Time", "veil", "extra", ["blade", "spellblade"], W("d", "R2", "H", "The Clockmaker's Hours: the last watch still runs, set to yours"), "Pocket Time: melee hits stretch your skill.", PASSIVE);
node("echoing-cast", "Echoing Cast", "force", "extra", ["caster"], W("d", "R2", "H", "A seeded thread (for example the Choir of Stones): the chord sings your spells back, quieter"), "Echoing Cast: every fourth spell repeats at half power.", PASSIVE);
node("glyph-mine", "Glyph Mine", "rift", "extra", ["caster"], W("b", "Strange", "D", "Defeat five Vein Wraiths in the Hollow Husk and collect their sigils; Sela sets one under your feet"), "Glyph Mine: spells leave sigils that burst; Rift Steps leave linking mines.", PASSIVE);

// ---------------------------------------------------------------- Secondary forms (16)
const form = (nodeId, arch, v1, hint) => add("forms", `${nodeId}:alt`, ALT_PASSIVES[nodeId]?.name, arch, ["a", "A free switch on a learned node, from Infinite III (tier 13)", { tier: 13 }], v1, hint, ALT,
  "Its node was learned, and Infinite III opened the switch.", ["alt", nodeId]);
form("ember-skin", ["brawler"], W("c", "R1", "H", "Survive being set burning 20 times. The fire learns to bite back"), "Ember Ward: while Ember Form holds, whatever wounds you is set burning.");
form("colossus", ["brawler"], W("b", "R5", "D", "Reach the Thornglass Caldera and survive there until the Questing Beast comes home"), "Ember Mend: Ember Form lasts longer and mends you over its run.");
form("cinder-heart", ["brawler"], W("R", null, "X", "A reliquary, from the seeded pool"), "Kindling: Ember Form bursts as it begins.");
form("light-feet", ["blade"], W("V", "R5", "D", "Divine Viscera"), "Second Wind: each dodge restores a little health.");
form("aerial-step", ["blade"], W("a", "R2", "D", "The Motion capstone that Aerial Step leaves (the save keeps the id aerial-step for the slot)"), "Long Quickening: Quickening lasts half again as long.");
form("quickening", ["blade"], W("c", "Sky", "D", "Reach the far end of a Cloud Hold summit skyway without touching ground"), "Quickened Stride: Aerial Step holds a second charge.");
form("slipstream", ["blade"], W("R", null, "X", "A reliquary, from the seeded pool"), "Afterimage: while Quickening holds, each dodge leaves a burst behind.");
form("thorned-veil", ["warden"], W("V", "R5", "D", "Divine Viscera"), "Veil Pulse: while Veil Guard holds, blows you take pulse back around you.");
form("sanctuary", ["warden"], W("R", null, "X", "A reliquary, from the seeded pool"), "Long Veil: Veil Guard lasts half again as long.");
form("mirror-veil", ["warden"], W("c", "Sea", "D", "Clear 10 dives"), "Stillwater: during Veil Guard you take less damage.");
form("overflow", ["caster"], W("b", "R5", "D", "In the Storm Halls, defeat a Coil Warden while Force Channel holds"), "Wellspring: while Force Channel holds, your skills recover faster.");
form("amplifier", ["warden"], W("V", "R5", "D", "Divine Viscera"), "Bulwark Channel: while Force Channel holds, you take less damage.");
form("resonant-force", ["brawler", "beastcaller"], W("c", "R2", "H", "Defeat 10 world beasts"), "Harvest: kills during Force Channel restore health.");
form("rift-wake", ["blade"], W("R", null, "X", "A reliquary, from the seeded pool"), "Rift Ward: after a Rift Step nothing can touch you for a moment.");
form("fold", ["blade"], W("V", "R5", "D", "Divine Viscera"), "Quick Fold: Rift Step recovers faster.");
form("anchor", ["blade"], W("c", "Under", "D", "Clear 10 Deep floors"), "Rift Echo: Rift Step leaves a burst where you stood.");

// ---------------------------------------------------------------- 1.4 Transit Lattice field passives (10: Aura Shards, Double Major, 2026-12-12) and the Arcana passives (3)
const LT = ["a", "A Transit Lattice pick: Infinite III and one Listener felled", { tier: TRANSIT_LATTICE.openTier, listeners: TRANSIT_LATTICE.openListeners }];
const field = (id, arch, v1, hint) => add("lattice", `field:${id}`, FIELD_PASSIVES[id]?.name, arch, LT, v1, hint, LATTICE, "Drawn into the Transit Lattice once it opened.", ["field", id]);
field("sanctum", ["warden"], W("a", "R4", "D", "Free when the Lattice opens"), "Sanctum: inside your own lingering spell, take less and mend.");
field("wellspring", ["caster"], W("d", "R2", "H", "A seeded thread (for example the Drowned Library): the water reads, and now so does the ground"), "Wellspring Ground: inside your lingering spell, everything recovers faster.");
field("charged-air", ["gunner"], W("a", "R4", "D", "Free when the Lattice opens"), "Charged Air: while a spell runs, tool shots grow and hit harder.");
field("spellblade", ["spellblade"], W("a", "R4", "D", "Free when the Lattice opens"), "Spellblade: while a spell runs, melee strikes deal more and reach farther.");
field("drift-field", ["caster"], W("c", "Sky", "D", "Glide 1,000 tiles"), "Drift Field: a dodge drags your nearest lingering spell along.");
// Movement Mastery and God Hand (Tim, 2026-12-27; movement-mastery.ts): free when the Lattice opens. Mastery: your dodge pops feed your
// build's own mechanic (one passive for every build). God Hand: Iron Fist, Shadow Boxing and Nunchaku blows fire your dodge pops.
field("movement-mastery", ["blade", "caster", "gunner"], W("a", "R4", "D", "Free when the Lattice opens"), "Movement Mastery: your dodge pops also feed your build's own mechanic.");
// The wards (Tim, 2026-12-28; wards.ts wardOwned): earned, never free ("they shouldn't just be free"). The Cloudward once the Aeromantle
// or Thunderbelly has fallen, Unbowed once the Ancient Ankylosaurus or the Wandering Belfry has (WARDS.*.from). Own kind "ward" in both modes.
add("lattice", "field:cloudward", FIELD_PASSIVES.cloudward?.name, ["warden", "caster", "blade", "brawler", "gunner"], ["F", "Drawn into the Transit Lattice once the Aeromantle or Thunderbelly has been slain"], W("F", null, "D", "Slay the Aeromantle or Thunderbelly"), "Cloudward: a ring of cloud takes part of the next heavy blow, then gathers again.", LATTICE, "Offered once the Aeromantle or Thunderbelly was slain.", ["ward", "field:cloudward"]);
add("lattice", "field:unbowed", FIELD_PASSIVES.unbowed?.name, ["warden", "blade", "brawler", "spellblade"], ["F", "Drawn into the Transit Lattice once the Ancient Ankylosaurus or the Wandering Belfry has been slain"], W("F", null, "D", "Slay the Ancient Ankylosaurus or the Wandering Belfry"), "Unbowed: mid-attack, a felling or knock-down blow leaves you standing to finish the swing.", LATTICE, "Offered once the Ancient Ankylosaurus or the Wandering Belfry was slain.", ["ward", "field:unbowed"]);
field("tempo", ["blade"], W("b", "Sky", "D", "Climb a Sky Stair at least 50 sections out, wind the metronome on its first island, then clear the Skyland on its beat (moved from an Ember Foundry Pentagon, a theme not in the world)"), "Tempo: every 5th hit on one foe opens a window. Hit it again, now.");
field("shatterpoint", ["blade", "brawler"], W("R", null, "X", "A reliquary, from the seeded pool"), "Shatterpoint: break a foe's poise and the next blows land heavier.");
field("power-aegis", ["warden"], W("b", "R3", "D", "At least 50 sections from the Ember Refuge, use Aegis to turn a Gate Revenant's blow, then defeat it"), "Power Aegis: a perfect Aegis parry strikes back.");
// Aura Shards (Tim, 2026-12-12; lattice-fields.ts AURA_SHARDS): found as Fire Lord and Mage Master are (Exploration: a reliquary's,
// from the seeded pool, world-routes.ts RELIQUARY.pool, so the Relic Hunter leads to it; Classic: a Lattice pick as the others).
field("aura-shards", ["caster", "warden", "spellblade"], W("R", null, "X", "A reliquary, from the seeded pool"), "Aura Shards: your auras (Cripple Vortex, Shadow Boxing, Essence Walk, Imbue Weapon) count as lingering spells.");
// Double Major (Tim, 2026-12-12; lattice-fields.ts DOUBLE_MAJOR): two skills active at once. Found as Mage Master is: a reliquary's,
// from the seeded pool (world-routes.ts RELIQUARY.pool); Classic: a Lattice pick as the others.
field("double-major", ["brawler", "spellblade", "warden"], W("R", null, "X", "A reliquary, from the seeded pool"), "Double Major: two Aperture skills can be active at once; a third ends the older.");
// The Nimbus (Tim, 2026-12-19; nimbus.ts, nimbus-find.ts): found at a cloud-rest a lead you earn points to; its own slot before the
// Lattice opens, a Lattice passive after. Owned once found (own kind "nimbus").
add("lattice", NIMBUS.key, NIMBUS.name, [], ["F", "Found once a world at a cloud-rest: a lead comes once you have travelled far and high enough (the Relic Hunter tells it, and hunts it)"], W("F", null, "H", "A cloud-rest a lead you earn points to"), "The Nimbus: ride a low cloud. You move faster, and your dodges go quicker and farther.", "Before the Transit Lattice opens: Arcanum → Wayfarer → Found passive, Equip. After: set it in a Transit Lattice passive slot (Menu → Arcanum → Lattice).", "Found at its cloud-rest.", ["nimbus"]);
// Beastmaster (Tim, 2026-12-27; beast-mounts.ts BEASTMASTER): the persistent Triceratops never falls. Offered once one is in the
// stable (caught from a herd, or grown from the hatchling); owned with it (own kind "mount").
add("lattice", BEASTMASTER.key, BEASTMASTER.name, ["beastcaller"], ["F", "Drawn into the Transit Lattice once a Triceratops of your own (or a forged mount) is in the stable"], W("F", null, "D", "Once a Triceratops is yours: caught from a herd, or grown from the hatchling"), "Beastmaster: your Triceratops never falls. It gets back up, and comes back for you.", "Set it in a Transit Lattice passive slot (Menu → Arcanum → Lattice), then ride your Triceratops (hold Act).", "Offered once a Triceratops of your own was in the stable.", ["mount", "triceratops"]);
const arcana = (key, from, hint, tier = "R1", where = `${from}, unchanged`) => add("arcana", key, ARCANA_UNLOCKS[key]?.name, [], ["d", `Completing ${from}`], W("d", tier, "D", where), hint, "Always on once opened; nothing to press.", `Opened by completing ${from}.`, ["arcana", key]);
arcana("passive:bell-toll", "the Seven Bells", "Bell Toll: a heavy blow tolls like a cracked bell, and foes near it reel.");
arcana("passive:lamplight", "the Lamplighter's Round", "Lamplighter's Light: whatever light you see by reaches farther.");
// 2026-12-09: the third, opened only by the Hiders of Pinfold Lane's end (a far thread, home west 1000 to 1100), in either mode.
arcana("passive:found-you", "the Hiders of Pinfold Lane", "Found You: the first blow you land on each foe deals more.", "R5", "The Hiders of Pinfold Lane, a far thread, west of the Refuge, 1000 to 1100 sections out");

// ---------------------------------------------------------------- 1.5 Weapon arts and tool forms (14)
const art = (id, controls, arch, v1, hint) => add("arts", `field:${id}`, TOOL_FORMS[id]?.name, arch, LT, v1, hint, controls, "Drawn into the Transit Lattice once it opened.", ["field", id]);
art("ki-blast", "Set it in a Transit Lattice passive slot, equip the Iron Fists, Attack [J] three times to arm it, then hold Attack: you spin until you let go. Earning it also gives the Ki Blast item (5, and more at Sela's forge).", ["brawler"], W("c", "R2", "D", "Defeat 15 foes with the Iron Fists' perfect-timing ball"), "Cyclone Heel: hold Attack to spin, striking all round as you walk; let go for a growing blast.");
art("cinder-javelin", ART("Cinder Pike"), ["blade"], W("d", "R1", "H", "The Ferryman's Fares: the pole he never needed, thrown across"), "Cinder Javelin: hurl the pike through a line of foes; it comes back.");
art("transpose", ART("Salvage Blade"), ["spellblade"], W("d", "R2", "H", "The Tollkeeper's Keys: the glass key's keyhole, set down as a seal"), "Transpose: a seal on the ground; inside it, magic hits much harder.");
art("blade-stream", ART("Fourfold Daggers"), ["blade"], W("b", "Strange", "D", "In a Pentagon, defeat three Grave Lanterns before the first relights its lamp (moved from a Lamplit City Pentagon's Lamplighters, a theme not in the world)"), "Blade Stream: a storm of light slashes around you.");
art("lava-slash", ART("Verge Cleaver"), ["brawler"], W("c", "R3", "D", "Defeat 30 foes in the Magma Rivers"), "Lava Slash: dash in and slam; the ground erupts.");
art("breach", ART("Driver's Whip"), ["blade"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Driver's Whip, found once a world at a Driver's post far out"), "Breach the Multiverse: every crippled foe near you explodes by its stacks.");
art("rephrase", "Set it in a Transit Lattice passive slot and equip Moon Phase. Land rapier attacks for light daggers; as Moonbeam, weaker crescent copies return.", ["caster", "blade", "brawler"], W("F", null, "H", "Drawn in once the Lattice opens; requires Moon Phase, found at its shrine on unexplored ground"), "Guiding Moonlight: returning moonlight, floating daggers, and a stronger hunting auger."); // id `rephrase` is historical (saves store field:rephrase)
art("predators-eye", `Set it in a Transit Lattice passive slot and equip the ${GREATBOW.name}: hurt a foe near a marked one to mark it too.`, ["gunner", "blade"], W("F", null, "H", `Drawn in once the Lattice opens; it needs the ${GREATBOW.name}, found once a world at a hunter's shrine far out`), "Predator's Eye: Hunter's Mark spreads to the foes you hurt beside a marked one.");
art("riptide-counter", "Set it in a Transit Lattice passive slot and equip the Bender's Gourd: a perfect parry with its ward [hold J] fills the charge at once.", ["caster"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Bender's Gourd, found once a world at a wayfarer's shrine far out"), "Riptide Counter: a perfect parry fills the gourd's charge and lengthens Riptide.");
art("conduit", "Set it in a Transit Lattice passive slot with Movement Mastery and equip the Bender's Gourd: each discharge of Static Tide leaves a crackling field on the foes it struck, longest on a lone foe.", ["caster"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Bender's Gourd, found once a world at a wayfarer's shrine far out"), "Conduit: Static Tide's discharges leave a lingering static field, longest on a lone foe.");
art("impact-crater", ART("Sky Crash"), ["brawler"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Sky Crash, a rare find at every Infinite tier"), "Impact Crater: slam a crater of light spears; blows taken while charging make it harder.");
art("broil", "Set it in a Transit Lattice passive slot, equip the Sentinel Rig, Attack [J] three times to arm it, then hold Attack: the arms stab down and eruptions burst under your foes until you let go.", ["brawler", "blade"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Sentinel Rig, found once a world at a fallen sentinel's harness"), `Technomancer's Broil: hold Attack to root the arms; eruptions burst under up to ${BROIL.eruptions} foes, then a final burst.`);
art("titans-hunger", "Set it in a Transit Lattice passive slot and equip the Atlas Stone. Its hits fill the hunger; full, hold Attack [J] to consume the stone.", ["brawler"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Atlas Stone, found at every Infinite tier"), "Titan's Hunger: stone hits fill it; full, hold Attack: a blast, rings at your target, a meteor rain.");
art(ATLAS.wrist.id, "Set it in a Transit Lattice passive slot and equip the Atlas Stone. Strike the rolling stone again (Attack beside it, or the Storm Winder's throw): its moon and rings jostle and strike; a touch-close or on-the-turn strike is perfect and bursts.", ["brawler"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Atlas Stone, found at every Infinite tier"), "Supple Wrist: re-hit the rolling stone; the moon and rings jostle, perfect hits burst.");
art(ATLAS.wreck.id, "Set it in a Transit Lattice passive slot and equip the Atlas Stone. The stone you strike again rolls through walls, and a Storm Winder tap on the ground steers it there.", ["brawler"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Atlas Stone, found at every Infinite tier"), "Wrecking Ball: a re-hit stone rolls through walls, steered by your shield taps.");
art("mages-hand", "Set it in a Transit Lattice passive slot, equip the Quandrix Staff, and hold Attack [J]: the last hand you cast clenches into a fist.", ["caster"], W("d", "R5", "H", "The Tall Child's Slates: a hand the size of a door, offered gently"), "Mage's Hand: hold Attack and your last hand grabs foes and drags them in.");
art("eclipse", "Set it in a Transit Lattice passive slot and equip Moon Phase: it takes its great form and keeps it.", ["caster", "blade", "brawler"], W("c", "R4", "D", "Fell the Sidelong five times"), "Eclipse: the Moon Phase keeps its great form for good.");
art("rapid-reload", "Set it in a Transit Lattice passive slot. Every charged release counts, whatever the weapon or tool.", ["gunner"], W("c", "R2", "D", "Land 200 charged releases"), "Rapid Reload: charged releases come back sooner.");
art("arc-wave", FORM("Blunderbuss"), ["gunner"], W("b", "Sea", "D", "Salvage three shipwrecks with the Blunderbuss equipped"), "Arc Wave: the Blunderbuss fires crescent waves through every foe.");
art("cluster-shell", FORM("Rift Bombard"), ["gunner"], W("R", null, "X", "A reliquary, from the seeded pool"), "Cluster Shell: Rift Bombard shells throw bomblets as they burst.");
art("corridor-golem", FORM("Hammerfall"), ["brawler", "beastcaller"], W("b", "Under", "D", "Defeat five Earth Golems in canyon craters, collect their hearts, and give them to the quarry keeper"), "Corridor Golem: a Hammerfall blow raises two stone golems that fight.");
art("lumen-sunburst", FORM("Lumen Spindle"), ["gunner"], W("R", null, "X", "A reliquary, from the seeded pool"), "Sunburst Ricochet: Spindle shots ricochet off walls and burst into shards.");
// Trick Shot (Tim, 2026-12-30; tool-forms.ts TRICK_SHOT): found as Sunburst Ricochet is (a reliquary's; Classic: a Lattice pick),
// and never from a reliquary before Sunburst Ricochet is yours (world-routes.ts RELIQUARY.after).
art("trick-shot", "Set it in a Transit Lattice passive slot with Sunburst Ricochet and equip the Lumen Spindle: the shards of a ricochet home on your target. Without Sunburst Ricochet it does nothing.", ["gunner"], W("R", null, "X", "A reliquary, from the seeded pool, once Sunburst Ricochet is yours"), "Trick Shot: with Sunburst Ricochet, the Spindle's shards home on your target.");
art("continuous-assault", FORM("Carbine"), ["gunner"], W("d", "R5", "X", "The Tinker's Tags: tag 7, burnt into the copper by the robots, and their sky lasers with it"), "Continuous Assault: a charged Carbine beam calls lasers from the sky.");
art("nanoknives", FORM("Great Sweep"), ["brawler"], W("R", null, "X", "A reliquary, from the seeded pool"), "Mirage of Blades: each Great Sweep throws a spinning blade that comes home.");
// Pyromancer (Tim, 2026-12-12; pyromancer.ts): the Verge Cleaver's fire passive. Exploration: a reliquary's, from the seeded pool
// (world-routes.ts RELIQUARY.pool), so the Relic Hunter leads to it; Classic: a Lattice pick as the others.
// Mage Master (Tim, 2026-12-12; mage-master.ts): the Salvage Blade's mage passive, found the same way (a reliquary's; Classic: a Lattice pick).
art("mage-master", "Set it in a Transit Lattice passive slot and equip the Salvage Blade: land swings [J] to fill the Mage meter; Attack three times to arm the charge, then hold Attack: let go early for a burst (or Transpose's seal), in the middle for your mages' great orbs, or at the end to summon a black mage.", ["spellblade", "caster"], W("R", null, "X", "A reliquary, from the seeded pool"), "Mage Master: summon black mages that cast orbs; the Salvage Blade's charge commands them.");
// Earth Mother (Tim, 2026-12-12; architects-compass.ts): the Architect's Compass's passive, found the same way (a reliquary's; Classic: a Lattice pick).
art("earth-mother", `Set it in a Transit Lattice passive slot and equip the ${ARCHITECTS_COMPASS.name}: the Great Spire grows as a great tree raining seeds, the awakened spinning tiles fling rocks, and the Engine Worm takes root, leaving briar patches.`, ["caster", "blade"], W("R", null, "X", "A reliquary, from the seeded pool"), "Earth Mother: the compass's spire becomes a seed-raining tree and its worm takes root.");
// Extinction (Tim, 2026-12-12; extinction.ts): the Driver's Whip's necromancer passive, found the same way (a reliquary's; Classic: a Lattice pick).
art("extinction", "Set it in a Transit Lattice passive slot and equip the Driver's Whip: foes carry twice the Cripple stacks; Attack three times to arm the charge, then hold Attack: let go early for a wraith's lunge, in the middle for Wraith Mode (Cripple ticks faster), or at the end for Breach and two slashing wraiths.", ["blade"], W("R", null, "X", "A reliquary, from the seeded pool"), "Extinction: the whip's charge looses wraiths; Cripple stacks twice as high.");
// The Trephining Blade's passives (Tim, 2026-12-17; trephining-blade.ts): both drawn in once the Lattice opens (as Predator's Eye),
// since each needs the Blade, itself a once-a-world find. (Not the reliquary pool: its order is pinned per seed.)
art("martyrs-edge", `Set it in a Transit Lattice passive slot and equip the ${TREPHINING_BLADE.name}: the blood costs no longer stop at ${Math.round(TREPHINING_BLADE.blood.floor * 100)}% and can kill you, and the blade grows stronger as your health falls.`, ["blade", "brawler"], W("F", null, "H", `Drawn in once the Lattice opens; it needs the ${TREPHINING_BLADE.name}, found once a world at a bloodletter's reliquary`), "Martyr's Edge: the blade's floor is gone; a berserker's hunger rises as your health falls.");
art("last-ember", `Set it in a Transit Lattice passive slot and equip the ${TREPHINING_BLADE.name}: below ${Math.round(TREPHINING_BLADE.lastEmber.below * 100)}% health, Kindled Blood costs no health.`, ["blade", "brawler"], W("F", null, "H", `Drawn in once the Lattice opens; it needs the ${TREPHINING_BLADE.name}, found once a world at a bloodletter's reliquary`), "Last Ember: Kindled Blood is free while you are badly hurt.");
// The Rampart Staff's passive (Tim, 2026-12-18; rampart-staff.ts): drawn in once the Lattice opens, as the Blade's (it needs the
// staff, a once-a-world find).
art("tenet", `Set it in a Transit Lattice passive slot and equip the ${RAMPART_STAFF.name}: Ballast holds up to ${RAMPART_STAFF.tenet.max}, the Riposte window is wider, and the Psionic Shield refills sooner after a blow.`, ["brawler"], W("F", null, "H", `Drawn in once the Lattice opens; it needs the ${RAMPART_STAFF.name}, found once a world at a fallen watch-wall`), "Tenet: more Ballast, a wider Riposte and a quicker Psionic Shield.");
// Fault Line and Afterthought (Tim, 2026-12-19): the staff's second passive and the Clamp's, drawn in once the Lattice opens, as Tenet.
art("fault-line", `Set it in a Transit Lattice passive slot with a Psionic Shield (the ${RAMPART_STAFF.name}, or the ${SKULL_CLAMP.name} alone): more damage as the shield empties, a burst when it breaks, and a Shield Charge that detonates or reforges it.`, ["brawler"], W("F", null, "H", `Drawn in once the Lattice opens; it needs the ${RAMPART_STAFF.name} or the ${SKULL_CLAMP.name}, each found once a world`), "Fault Line: the shield's loss is your gain; it shatters, detonates or reforges.");
art("afterthought", `Set it in a Transit Lattice passive slot and wear the ${SKULL_CLAMP.name}: each Perform also fires a free psychic move, and refrains last longer.`, ["caster", "brawler"], W("F", null, "H", `Drawn in once the Lattice opens; it needs the ${SKULL_CLAMP.name}, found once a world at a trepanner's chair`), "Afterthought: every refrain you Perform answers with a free psychic move.");
// Wandering Stars (Tim, 2026-12-22; tool-forms.ts ORRERY_STARS): the Aether Orrery's passive, drawn in once the Lattice opens, as
// Tenet (the Orrery is given at Infinite III, the Lattice's own band, and drops as loot).
art("wandering-stars", "Set it in a Transit Lattice passive slot and put the Aether Orrery in your tool slot: its orbs stay out round you and strike every foe in a ring about you, whatever you fight with; firing the Orrery [Q] swells them.", ["caster", "gunner"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Aether Orrery, given at Infinite III"), "Wandering Stars: the Orrery's orbs stay round you, weaving and darting, striking a ring of foes.");
// Viscera Spikes (Tim, 2026-12-24; ascetic-headdress.ts ASCETIC.spikes): the Ascetic's Headdress's passive, drawn in once the
// Lattice opens and a Headdress has been found (a find at every Infinite tier), as Tenet.
art("god-hand", "Set it in a Transit Lattice passive slot. With the Iron Fists, any melee weapon while Shadow Boxing runs, or the Nunchaku, a blow that lands fires your dodge pops as if you had dodged (at most once a second).", ["blade"], W("a", "R4", "D", "Free when the Lattice opens"), "God Hand: your fist, Shadow Boxing and Nunchaku blows fire your dodge pops.");
art("viscera-spikes", `Set it in a Transit Lattice passive slot and wear the ${ASCETIC.name}: it replaces the Viscera Wave with Smite Pop. Your damage builds Smite on each foe and the gauge feeds your damage as it fills; Attack pops every foe's Smite at once, and spikes of viscera erupt at each Smite threshold.`, ["caster", "gunner"], W("F", null, "H", `Drawn in once the Lattice opens; it needs the ${ASCETIC.name}, found at a hermit's shrine at every Infinite tier`), "Viscera Spikes: your damage builds Smite; filled, spikes of viscera erupt under the foe in quick succession.");
// Charnel Colossus (Tim, 2026-12-30; corpse-golem.ts): the Charnel Censer's Flesh Giant, drawn in once the Lattice opens, as the
// Trephining Blade's (it needs the Censer, itself a once-a-world find).
art("charnel-colossus", "Set it in a Transit Lattice passive slot and equip the Charnel Censer: a Requiem Slam (the full charge) with four heaps near raises a Flesh Giant from them; he eats corpses to live on, fights beside you with four arms, and Ossein Lances detonates him.", ["caster", "beastcaller"], W("F", null, "H", "Drawn in once the Lattice opens; it needs the Charnel Censer, found once a world at the Sexton's lychgate"), "Charnel Colossus: a Requiem Slam on four heaps raises a four-armed Flesh Giant that eats corpses to live on.");
// Night Hawk (Tim, 2026-12-12; night-hawk.ts): the Fourfold Daggers' blackbird passive, found the same way (a reliquary's; Classic: a Lattice pick).
art("night-hawk", "Set it in a Transit Lattice passive slot and equip the Fourfold Daggers: every cut [J] sends a blackbird; Attack three times to arm the charge, then hold Attack: let go early for the Wind Vortex, in the middle for a volley of birds, or at the end for the Tornado Flock.", ["blade"], W("R", null, "X", "A reliquary, from the seeded pool"), "Night Hawk: blackbirds dive with every dagger cut; the charge shields, volleys or raises a tornado flock.");
art("pyromancer", "Set it in a Transit Lattice passive slot and equip the Verge Cleaver: swing [J] to lay burning ground; with Spinosaur's Echo worn, jump [K] and Attack [J] in the air to slam down on the fire.", ["brawler"], W("R", null, "X", "A reliquary, from the seeded pool"), "Fire Lord: Verge Cleaver swings leave burning ground; a jump-attack slam on it erupts and raises fire clones.");

// ---------------------------------------------------------------- 1.6 Awakening and awakened moves
const FORGE = ["W", "At Sela's forge for 6 lumen dust, once the piece is at its cap and holds a Resonance"];
const awake = (id, name, arch, hint, controls, does, own) => add("awakened", `awakened:${id}`, name, arch, FORGE, W("W", "R3", "D", "An awakened piece's own move: awakening opens at Infinite II under v1"), hint, controls, "Awakened at Sela's forge.", own, does ? { does } : {});
add("awakened", "awakened:awakening", "Awakening", [], FORGE, W("a", "R3", "D", "Infinite II (tier 12): Sela's forge opens awakening; the work (cap, Resonance, dust) stays as it is"), "Awakening: a weapon or tool at its cap, holding a Resonance, can wake at Sela's forge.", "Strengthen a weapon or tool to its cap, socket a Resonance pair, then choose Awaken at Sela's forge (6 lumen dust).", "Awakened at Sela's forge.", ["awakened", "any"], { does: "An awakened weapon keeps its Resonance's name and gains a move of its own; an awakened tool changes its shot." });
const AWAKE_HINTS = { fissure: "Fissure: every third swing cracks the ground ahead, and it erupts.", "returning-blades": "Returning blades: every third press throws the pair out and back.",
  lance: "Lance: every third thrust extends a long line of cinder light.", roundhouse: "Roundhouse kick: the fourth step of the awakened combo.", "spell-runes": "Spell runes: every third swing runes a foe; your next spell detonates it.",
  "cripple-clones": "Cripple clones: every third lash calls a spectral copy of you that lashes crippled foes.",
  "starfall-wave": "Starfall wave: every third slam rolls a wave of light forward through every foe.",
  "technomancers-edge": `Technomancer's Edge: every chop leaves a crystalline slash in the air (up to ${EDGE.pool}).`,
  "ring-volley": "Ring volley: each launch throws two extra rings that grow as they fly, then fade; the stone keeps its own." };
for (const [id, arch, w] of [["fissure", ["brawler"], "Verge Cleaver"], ["returning-blades", ["blade"], "Fourfold Daggers"], ["lance", ["blade"], "Cinder Pike"], ["roundhouse", ["brawler"], "Iron Fists"], ["spell-runes", ["spellblade"], "Salvage Blade"], ["cripple-clones", ["blade"], "Driver's Whip"], ["starfall-wave", ["brawler", "spellblade"], "Sky Crash"], ["technomancers-edge", ["brawler", "blade"], "Sentinel Rig"], ["ring-volley", ["brawler"], "Atlas Stone"]]) {
  const m = AWAKENED_ARTS.moves[id];
  awake(id, m?.name, arch, AWAKE_HINTS[id], AWAKE(w), null, ["awakened", id]);
}
awake("hammerfall-clap", "Hammerfall clap", ["brawler"], "The awakened Hammerfall claps: two lines slide apart and slam together.", "Awakened Hammerfall: use the tool [Q] as usual; the clap comes with every landing.", null, ["awakened", "hammerfall"]);
awake("sweep-freeze", "Great Sweep freeze", ["brawler"], "The awakened Great Sweep freezes whatever its blade touches.", "Awakened Great Sweep: use the tool [Q] as usual.", "Whatever its blade touches freezes (with Mirage of Blades, whatever the blades cut); bosses freeze after many touches.", ["awakened", "great-sweep"]);
awake("quandrix-slam", "Quandrix slam", ["caster"], "The awakened Quandrix Staff: hold Attack to slam your last hand down.", "Awakened Quandrix Staff: hold Attack [J] to slam the last hand down; let go in the ring's gold window for a perfect burst.", "The held slam replaces the crescent: the last hand cast slams down and keeps working until its charge runs out.", ["awakened", "quandrix-staff"]);
awake("grinding-tiles", "Grinding Tiles", ["caster", "blade"], `The awakened ${ARCHITECTS_COMPASS.name}: every third Raise sets the top tiles of your blocks spinning in place.`, `Awakened ${ARCHITECTS_COMPASS.name}: every third tap of Attack [J], the tops of the standing blocks spin and grind nearby foes.`, `Every ${ARCHITECTS_COMPASS.awakened.every}rd tap, each standing block's top tile spins in place for ${ARCHITECTS_COMPASS.awakened.seconds} s, grinding foes within ${ARCHITECTS_COMPASS.awakened.radius} tiles every ${ARCHITECTS_COMPASS.awakened.tick} s.`, ["awakened", "architects-compass"]);
awake("keynote", "Keynote", ["brawler"], `The awakened ${RAMPART_STAFF.name}: every third slam rings out round you.`, `Awakened ${RAMPART_STAFF.name}: every ${RAMPART_STAFF.keynote.every}rd slam (the third step of Attack [J]) rings the Keynote.`, `Every ${RAMPART_STAFF.keynote.every}rd slam rings out from you: ${RAMPART_STAFF.keynote.share}x a hit to every foe within ${RAMPART_STAFF.keynote.radius} tiles, with a short stagger.`, ["awakened", "rampart-staff"]);
awake("heartstring", "Heartstring", ["blade", "brawler"], `The awakened ${TREPHINING_BLADE.name}: every third blood slash threads its foe; the thread snaps a moment later.`, `Awakened ${TREPHINING_BLADE.name}: every ${TREPHINING_BLADE.awakened.every}rd blood slash of Attack [J] threads the foe it strikes.`, `Every ${TREPHINING_BLADE.awakened.every}rd blood slash threads the foe it struck; ${TREPHINING_BLADE.awakened.delay} s later the thread snaps for ${TREPHINING_BLADE.awakened.share}x a hit, reclaiming Owed blood at ${TREPHINING_BLADE.awakened.reclaimMul}x the rate.`, ["awakened", "trephining-blade"]);
awake("spiral-volley", "Spiral Volley", ["gunner", "blade"], `The awakened ${GREATBOW.name}: the full draw's side arrows spiral around the great arrow.`, `Awakened ${GREATBOW.name}: hold Attack [J] to the full draw; the two side arrows spiral around the great arrow and drill the foe it stops on.`, `The full draw's two side arrows twist around the great arrow (${GREATBOW.awakened.radius} tiles out) instead of arcing wide, cutting everything they pass up to ${GREATBOW.awakened.cap} times a foe, then drill the target for ${GREATBOW.awakened.drill} s.`, ["awakened", "greatbow"]);
awake("tide-crash", "Tide Crash", ["caster"], `The awakened Bender's Gourd: every ${BENDERS_GOURD.crash.every}rd fist is a two-handed Tide Crash.`, "Awakened Bender's Gourd: tap Attack [J] as usual; every third fist crashes down with both hands.", `Every ${BENDERS_GOURD.crash.every}rd tap fist is brought down by both hands, striking everything within ${BENDERS_GOURD.crash.radius} tiles and leaving a tide pool that Soaks; Slipstream gives +${Math.round(BENDERS_GOURD.slipstream.awakenedPer * 100)}% a stack instead of +${Math.round(BENDERS_GOURD.slipstream.per * 100)}%.`, ["awakened", "benders-gourd"]);
awake("plague-spikes", "Plague spikes", ["blade"], `Awakened Plague Mines: every burst shoots ${PLAGUE_SPIKES.count} piercing bone spikes.`, "Awakened Plague Mines: lay and burst them [Q] as usual.", `Every mine that bursts also shoots ${PLAGUE_SPIKES.count} bone spikes, ahead, behind and to both sides; each pierces, strikes and lays Cripple.`, ["awakened", "plague-mines"]);
awake("mystical-armor", "Mystical Armor", ["brawler", "spellblade"], `Awakened Storm Winder: each teleport through a portal clads you in Mystical Armor (+${Math.round(STORM_WINDER.armor.damage * 100)}% attack damage).`, "Awakened Storm Winder: hold the tool [Q] to step through a portal to your target, as usual.", `Every teleport through a portal grants Mystical Armor: +${Math.round(STORM_WINDER.armor.damage * 100)}% attack damage for ${STORM_WINDER.armor.life} s, refreshed on each pass.`, ["awakened", "storm-winder"]);
awake("cloudfront-rain", "Rain cloud", ["caster", "spellblade"], "Awakened Cloudfront: your own cloud rains, soaking foes; tool presses also send a wave of water.", "Awakened Cloudfront: use the tool [Q] as usual; each press also sends a wave when it is ready.", `Your original cloud rains: foes under it are Soaked, and lightning on a Soaked foe chains farther and hits harder. The rain leaves puddles that carry a bolt to every foe standing in them. Each tool press also sends a wave of water at your target (every ${CLOUDFRONT.wave.cooldown} s) that pushes foes back and soaks them.`, ["awakened", "cloudfront"]);
awake("tool-fan", "Fanned shots", ["gunner"], "An awakened tool fans every shot into three.", "Awakened tool: fire it [Q] as usual.", "Every shot of an awakened tool (other than Hammerfall and the Great Sweep) fans into three.", ["awakened", "tool"]);

// ---------------------------------------------------------------- 1.7 Weapons, tools, armour and charm (never gated, in both modes)
const NEVER = W("F", null, "X", "Never gated: drops from enemies and loot at random, as now");
const gear = (key, name, slot, arch, v0, hint, obtained, v1 = NEVER, does = "") => add("gear", `gear:${key}`, name, arch, v0, v1, hint, GEAR(slot), obtained, ["gear", slot, key], { does: `${does}${WEAPON_SCALING[key] || TOOL_SCALING[key] ? ` Scales with ${SCALING_LABELS[WEAPON_SCALING[key] || TOOL_SCALING[key]]}.` : ""}`.trim() });
const START = ["S", "The starting kit"], LOOT = ["F", "Loot, at random"];
gear("salvage-blade", "Salvage Blade", "primary", ["spellblade"], START, "Salvage Blade: a short blade that grows with your magic.", "Carried from the start.", W("S", "R0", "D", "Chosen at the start (or any drop)"), "A short blade that grows with your Focus.");
gear("spark-coil", "Spark Coil", "tool", ["caster", "spellblade", "gunner"], START, "Spark Coil: a straight magic bolt. At +6 it becomes the Carbine.", "Carried from the start.", W("S", "R0", "D", "Chosen at the start (or any drop)"), "A straight magic bolt.");
gear("cinder-pike", "Cinder Pike", "primary", ["blade"], ["F", "The level 4 gift, and loot", { level: 4 }], "Cinder Pike: a long thrust. Keep them at the end of your reach.", "A level gift, or found as loot.", NEVER, "A long thrust.");
gear("needle-caster", "Needle Caster", "tool", ["blade", "gunner"], ["F", "The level 8 gift, and loot", { level: 8 }], "Needle Caster: quick needles. At +6 it becomes the Blunderbuss.", "A level gift, or found as loot.", NEVER, "Quick needles.");
gear("fourfold-daggers", "Fourfold Daggers", "primary", ["blade"], ["F", "The level 12 gift, and a share of weapon loot", { level: 12 }], "Fourfold Daggers: paired cuts crossing in an X. Bosses, not crowds.", "A level gift, or found as loot.", NEVER, "Paired cuts that cross in an X just ahead.");
gear("quandrix-staff", "Quandrix Staff", "primary", ["caster"], ["F", "The level 16 gift, and a share of weapon loot", { level: 16 }], "Quandrix Staff: slow spectral hands that strike again and again.", "A level gift, or found as loot.", NEVER, "Casts slow spectral hands that strike again and again, at range.");
gear("drivers-whip", "Driver's Whip", "primary", ["blade"], ["F", `Found once a world at a Driver's post, ${DRIVERS_WHIP_FIND.ring.min} to ${DRIVERS_WHIP_FIND.ring.max} sections out; then forged at Sela's forge`], "Driver's Whip: a long lash that lays Cripple; the third crack lays more.", "Found at a Driver's post, or forged at Sela's forge.", W("F", null, "H", "Found once a world at a Driver's post far out (drivers-whip.ts DRIVERS_WHIP_FIND), then forged"), "A long lash that lays Cripple stacks.");
gear("benders-gourd", BENDERS_GOURD.name, "primary", ["caster"], ["F", `Found once a world at a wayfarer's shrine, ${GOURD_FIND.ring.min} to ${GOURD_FIND.ring.max} sections out; then forged at Sela's forge`], "Bender's Gourd: water fists; hold to ward, then a Tide Fist, then a vortex you clap shut.", "Found at a wayfarer's shrine, or forged at Sela's forge.", W("F", null, "H", "Found once a world at a wayfarer's shrine on ground not yet explored (benders-gourd.ts GOURD_FIND)"), "Water fists at range, one hand then the other; hold Attack to raise a ward (a perfect parry starts Riptide), then a Tide Fist, then a vortex you clap shut. Landed hits build Slipstream.");
gear("architects-compass", ARCHITECTS_COMPASS.name, "primary", ["caster", "blade"], ["F", `Found once a world at an architect's cairn, ${COMPASS_FIND.ring.min} to ${COMPASS_FIND.ring.max} sections out; then forged at Sela's forge`], `${ARCHITECTS_COMPASS.name}: raise stone blocks under foes and stand on them; hold for tiles, a spire or a worm.`, "Found at an architect's cairn, or forged at Sela's forge.", W("F", null, "H", "Found once a world at an architect's cairn on ground not yet explored (architects-compass-find.ts COMPASS_FIND)"), "Tap Attack to raise a block under your target (stand on it); hold and let go early to fling the blocks' tops, in the middle for a Great Spire, or after three taps to the end for the Upheaval and its Engine Worm.");
gear("charnel-censer", CHARNEL_CENSER.name, "primary", ["caster"], ["F", `Found once a world at the Sexton's Lychgate, ${CENSER_FIND.ring.min} to ${CENSER_FIND.ring.max} sections out; then forged at Sela's forge`], `${CHARNEL_CENSER.name}: a thurible on a chain that smokes foes with Incense and makes corpses to spend.`, "Found at the Sexton's Lychgate, or forged at Sela's forge.", W("F", null, "H", "Found once a world at the Sexton's Lychgate on ground not yet explored (charnel-censer-find.ts CENSER_FIND)"), `Whirl, backwhirl and drop (Attack). Each hit lays Incense (up to ${CHARNEL_CENSER.incense.max} stacks, +${Math.round(CHARNEL_CENSER.incense.perStack * 100)}% a stack to your corpse damage on that foe). The drop sows a Grave Mark that rises into a corpse heap; foes you fell leave heaps, bosses shed husks as they are worn down, and a dodge through a heap kicks it homing into the nearest boss or foe, where it bursts (kicked heaps that meet merge into a Grave Bomb).`);
gear("rampart-staff", RAMPART_STAFF.name, "primary", ["brawler"], ["F", `Found once a world at a fallen watch-wall, ${RAMPART_FIND.ring.min} to ${RAMPART_FIND.ring.max} sections out; then forged at Sela's forge`], `${RAMPART_STAFF.name}: a Bo staff that turns your Defense into force; spin, twist and slam.`, "Found at a fallen watch-wall, or forged at Sela's forge.", W("F", null, "H", "Found once a world at a fallen watch-wall on ground not yet explored (rampart-staff-find.ts RAMPART_FIND)"), `Spin, twist and slam (Attack). While it is your weapon, Defense past the ${Math.round(RAMPART_CURVE.soft * 100)}% soft cap still counts: Fortitude turns it into damage, Tenacity into less damage taken, and your Resolve past the cap raises a Psionic Shield (up to ${Math.round(RAMPART_STAFF.shield.share * 100)}% of your maximum health) that takes blows first and breaks for ${RAMPART_STAFF.shield.breakCooldown} s when emptied. What your defence stops fills Ballast. Attack 3 times to arm the charge, then hold Attack: the Ironwood Guard (its first moment a Riposte), Groundswell or Stonewake, the last two spending Ballast.`);
gear("trephining-blade", TREPHINING_BLADE.name, "primary", ["blade", "brawler"], ["F", `Found once a world at a bloodletter's reliquary, ${BLADE_FIND.ring.min} to ${BLADE_FIND.ring.max} sections out; then forged at Sela's forge`], `${TREPHINING_BLADE.name}: a blade that spends your blood; the rising slash throws a blood crescent.`, "Found at a bloodletter's reliquary, or forged at Sela's forge.", W("F", null, "H", "Found once a world at a bloodletter's reliquary on ground not yet explored (trephining-blade-find.ts BLADE_FIND); the Injector's cart points the way to it"), `Its attacks cost your blood (a slash ${+(TREPHINING_BLADE.blood.slash * 100).toFixed(1)}% of your maximum health), never taking you below ${Math.round(TREPHINING_BLADE.blood.floor * 100)}%. Blood you spend shows as the striped Owed band on your health bar, won back by hitting before it fades. Leech heals your wounds (the bruise band), not spent blood; whatever Leech has left over wins back Owed. Attack ${3} times to arm the charge, then hold Attack: the Clotted Ward, the Red Undertow or Kindled Blood.`);
gear("injector", TREPHINING_BLADE.injector.name, "tool", ["blade", "brawler"], ["F", `Found once a world in an overturned infirmary cart, ${INJECTOR_FIND.ring.min} to ${INJECTOR_FIND.ring.max} sections out (never beside the reliquary); then forged at Sela's forge`], `${TREPHINING_BLADE.injector.name}: a hand crossbow of blood-glass ampoules that leave bleeding puddles.`, "Found in an overturned infirmary cart, or forged at Sela's forge.", W("F", null, "H", "Found once a world in an overturned infirmary cart on ground not yet explored (injector-find.ts INJECTOR_FIND); the Blade's reliquary points the way to it"), `Each ampoule costs ${Math.round(TREPHINING_BLADE.injector.cost * 100)}% of your health and leaves a puddle for ${TREPHINING_BLADE.injector.puddle.life} s: foes in it bleed ${Math.round(TREPHINING_BLADE.injector.bleedTaken * 100)}% harder, hitting them builds Frenzy (+${Math.round(TREPHINING_BLADE.injector.frenzy.per * 100)}% damage a stack, up to ${TREPHINING_BLADE.injector.frenzy.stacks}), and a kill in one adds Overflow, a ward of up to ${Math.round(TREPHINING_BLADE.injector.overflow.cap * 100)}% of your health.`);
gear("skull-clamp", SKULL_CLAMP.name, "tool", ["caster", "brawler"], ["F", `Found once a world at a ruined trepanner's chair, ${CLAMP_FIND.ring.min} to ${CLAMP_FIND.ring.max} sections out (never beside the watch-wall); then forged at Sela's forge`], `${SKULL_CLAMP.name}: worn on the head; psychic moves, notes and refrains.`, "Found at a ruined trepanner's chair, or forged at Sela's forge.", W("F", null, "H", "Found once a world at a ruined trepanner's chair on ground not yet explored (skull-clamp-find.ts CLAMP_FIND); the watch-wall points the way to it, and it to the wall"), `Tap Tool for a psychic move: Mind Lance from rest, Recoil Wave after a weapon attack (◆), Ring Pulse (a pull) after a Clamp move (○). Your last three notes spell a refrain; hold Tool a moment and let go to Perform it into your Litany (up to ${SKULL_CLAMP.litany.slots}). Play one again to raise it a tier; with the ${RAMPART_STAFF.name} a large one pins for ${SKULL_CLAMP.litany.pin} s (two at most). Hold longer for Thoughtquake (spends the Litany) or to the end for the Cyclops Lance. Alone it raises half a Psionic Shield and keeps refrains small. With the Ascetic's Headdress, your spells are your ◆ notes. Two refrains together sound a Harmony, written in your Canticle book (the How-tos).`);
gear("greatbow", GREATBOW.name, "primary", ["gunner", "blade"], ["F", `Found once a world at a hunter's shrine, ${GREATBOW_FIND.ring.min} to ${GREATBOW_FIND.ring.max} sections out; then forged at Sela's forge`], `${GREATBOW.name}: a huge bow; tap for a volley, hold to draw a marking arrow, a rain of arrows or three great arrows.`, "Found at a hunter's shrine, or forged at Sela's forge.", W("F", null, "H", "Found once a world at a hunter's shrine on ground not yet explored (greatbow-find.ts GREATBOW_FIND)"), "Tap Attack for a volley of three arrows; hold to draw: a fast arrow that lays Hunter's Mark, a sky arrow that rains on an area (marked foes bleed), or three great piercing arrows trailing burning rain.");
gear("moonbeam", "Moon Phase", "primary", ["caster", "blade", "brawler"], ["F", "A rare shrine find on unexplored ground, then forge copies"], "Moon Phase: a quick magic rapier; landed attacks fill the moon.", "Found at its shrine, then forged at Sela's forge.", W("F", null, "H", "Find its shrine on unexplored ground"), "Quick rapier cuts and charged flourishes. Awakened, fill the moon and fully charge to become Moonbeam for ten attack uses; completing its full spin/dash refunds two uses. Holding past the final window drops the charge and costs stamina.");
gear("plague-mines", PLAGUE_MINES.name, "tool", ["blade"], ["F", `Found once a world at a plague-sower's cairn, ${PLAGUE_MINES_FIND.ring.min} to ${PLAGUE_MINES_FIND.ring.max} sections out; then forged at Sela's forge`], `Plague Mines: lay up to ${PLAGUE_MINES.max} (one more bursts the oldest); hold to burst them, or let a foe step on one.`, "Found at a plague-sower's cairn, or forged at Sela's forge.", W("F", null, "H", "Found once a world at a plague-sower's cairn (plague-mines.ts PLAGUE_MINES_FIND), then forged"), "Mines that burst into crippling gas.");
gear("nunchaku", "Nunchaku", "tool", ["brawler"], ["F", "Found once a world on a wandering master's rack, 22 to 34 sections out, on ground not yet explored; then forged at Sela's forge"], "Nunchaku: a quick slash; woven with the Iron Fists it builds links and elemental crescents.", "Found on a wandering master's rack, or forged at Sela's forge.", W("F", null, "H", "Found once a world on a wandering master's rack (tool-nunchaku.ts NUNCHAKU_FIND), then forged"), "A quick slash that shares the Iron Fists' beat and builds elemental links."); // 2026-12-07 (ring: NUNCHAKU_FIND.ring; tests/nunchaku-find.test.ts)
gear("sky-hammer", SKY_HAMMER.name, "primary", ["brawler", "spellblade"], ["F", "A rare find at every Infinite tier: a fallen star in new ground; once found, it drops as loot too; never a milestone, never forged"], "Sky Crash: slow, heavy slams that raise spears of light to hunt your foes.", "Found in a fallen star's crater; then as loot.", W("F", null, "H", "A rare find at every Infinite tier (sky-hammer.ts SKY_HAMMER_FIND): a fallen star on ground not yet explored"), "Slow, heavy slams; each raises spears of light that home in, pierce and fly on.");
gear("storm-winder", STORM_WINDER.name, "tool", ["brawler", "spellblade"], ["F", "A rare find at every Infinite tier: a storm-struck cairn in new ground; once found, it drops as loot too; never a milestone, never forged"], "Storm Winder: tap to open a portal under a foe; hold to step through to your target.", "Found on a storm-struck cairn; then as loot.", W("F", null, "H", "A rare find at every Infinite tier (storm-winder.ts STORM_WINDER_FIND): a storm-struck cairn on ground not yet explored"), "A tap opens a bursting portal under a foe; a hold teleports you to your target and leaves a lasting portal.");
gear("sentinel-rig", "Sentinel Rig", "primary", ["brawler", "blade"], ["F", "A rare find at every Infinite tier: a fallen sentinel's harness in new ground; once found, it drops as loot too; never a milestone, never forged"], "Sentinel Rig: arms on your back chop left and right; Echo glyphs wake more (the third a cannon).", "Found at a fallen sentinel's harness; then as loot.", W("F", null, "H", "A rare find at every Infinite tier (sentinel-rig.ts SENTINEL_FIND): a fallen sentinel's harness on ground not yet explored"), "Mechanical arms on your back chop from either side; each Echo glyph wakes another arm, up to three (the third a cannon).");
gear("zipcaster", ZIPCASTER.name, "tool", ["gunner", "brawler"], ["F", "A rare find at every Infinite tier: a rocketeer's cache in new ground; once found, it drops as loot too; never a milestone, never forged"], `Zipcaster: homing rockets that spread over your foes; every ${ROCKET_RAIN.every}th shot calls Rocket Rain.`, "Found in a rocketeer's cache; then as loot.", W("F", null, "H", "A rare find at every Infinite tier (zipcaster.ts ZIP_FIND): a rocketeer's cache on ground not yet explored"), `Homing rockets, one a foe; Echo glyphs and awakening add more. Every ${ROCKET_RAIN.every}th shot calls a rain of rockets.`);
gear("cloudfront", CLOUDFRONT.name, "tool", ["caster", "spellblade"], ["F", "A rare find at every Infinite tier: a lightning-struck weathervane in new ground; once found, it drops as loot too; never a milestone, never forged"], "Cloudfront: a storm cloud follows you, striking nearby foes with chaining lightning; the tool splits it.", "Found at a lightning-struck weathervane; then as loot.", W("F", null, "H", "A rare find at every Infinite tier (cloudfront.ts CLOUD_FIND): a lightning-struck weathervane on ground not yet explored"), `A small storm cloud follows you and, on its own, darts to foes within ${CLOUDFRONT.cloud.sense} tiles and drops chaining lightning that Shocks them (your next hit on them lands harder). The tool splits it to three, then six (each extra hunts for ${CLOUDFRONT.split.life} s, then bursts in a thunderclap); at six it bursts every extra at once. Your first cloud never bursts.`);
gear("ascetic-headdress", ASCETIC.name, "primary", ["caster", "spellblade"], ["F", "A rare find at every Infinite tier: a hermit's shrine in new ground; once found, it drops as loot too; never a milestone, never forged"], `Ascetic's Headdress: no attack; +${Math.round(ASCETIC.bonus * 100)}-${Math.round(ASCETIC.power.top * 100)}% other damage; the gauge fires the Viscera Wave (or Smite Pop).`, "Found in a hermit's shrine; then as loot.", W("F", null, "H", "A rare find at every Infinite tier (ascetic-headdress.ts ASCETIC_FIND): a hermit's shrine on ground not yet explored"), "No basic attack: every other blow is stronger, and the gauge it fills bursts into a Viscera Wave that taints the ground; with Viscera Spikes set, Smite Pop instead.");
gear("atlas-stone", ATLAS.name, "primary", ["brawler"], ["F", "A rare find at every Infinite tier: a titan's plinth in new ground; once found, it drops as loot too; never a milestone, never forged"], "Atlas Stone: a great stone rolls behind you; Attack bowls it out and back. Echo glyphs add a moon, then rings.", "Found on a titan's plinth; then as loot.", W("F", null, "H", "A rare find at every Infinite tier (atlas-stone.ts ATLAS_FIND): a titan's plinth on ground not yet explored"), "One great stone rolls out through your foes and back, once each way; press again to recall it, and push it as it comes home within reach to send it straight back harder (pressing too early spends that chance). Hold Attack at rest to carry it overhead, chilling foes round you; let go to throw it. One Echo glyph adds a moon that bursts into a meteor shard; two add two icy rings that widen with distance and a third that circles you, striking.");
gear("verge-cleaver", "Verge Cleaver", "primary", ["brawler"], LOOT, "Verge Cleaver: a wide, heavy arc for crowds.", "Found as loot.", NEVER, "A wide, heavy arc.");
gear("lumen-spindle", "Lumen Spindle", "tool", ["caster", "spellblade", "gunner"], LOOT, "Lumen Spindle: a shot that flies out and comes back.", "Found as loot.", NEVER, "A shot that flies out and comes back.");
gear("rift-bombard", "Rift Bombard", "tool", ["gunner"], LOOT, "Rift Bombard: a lobbed shell that bursts.", "Found as loot.", NEVER, "A lobbed shell that bursts.");
gear("blunderbuss", "Blunderbuss", "tool", ["gunner"], ["U", "A Needle Caster strengthened to +6"], "Blunderbuss: three pellets at once.", "A Needle Caster strengthened to +6.", W("U", null, "D", "+6 on a Needle Caster, as today"), "Three pellets in a cone.");
gear("carbine", "Carbine", "tool", ["gunner"], ["U", "A Spark Coil strengthened to +6"], "Carbine: hold to charge a beam.", "A Spark Coil strengthened to +6.", W("U", null, "D", "+6 on a Spark Coil, as today"), "A charged beam.");
gear("iron-fists", "Iron Fists", "primary", ["brawler"], ["F", "Loot, and given at Infinite III (tier 13)", { tier: 13 }], "Iron Fists: a combo on a beat, charged punches, a perfect-timing ball.", "Given at Infinite III, or found as loot.", W("F", null, "X", "Loot from the start, on its own seeded stream (items.ts BRAWLER_LOOT, in both modes); the tier-13 gift stays a sure copy"), "A combo on a beat, charged punches and a perfect-timing ball.");
gear("hammerfall", "Hammerfall", "tool", ["brawler"], ["F", "Loot, and given at Infinite III (tier 13)", { tier: 13 }], "Hammerfall: a brawler's slam.", "Given at Infinite III, or found as loot.", W("F", null, "X", "Loot from the start, on its own seeded stream (items.ts BRAWLER_LOOT, in both modes); the tier-13 gift stays a sure copy"), "A brawler's slam.");
gear("great-sweep", "Great Sweep", "tool", ["brawler"], ["F", "Loot, and given at Infinite III (tier 13)", { tier: 13 }], "Great Sweep: a great blade sweeping around you.", "Given at Infinite III, or found as loot.", W("F", null, "X", "Loot from the start, on its own seeded stream (items.ts BRAWLER_LOOT, in both modes); the tier-13 gift stays a sure copy"), "A great sweeping blade around you.");
gear("aether-orrery", "Aether Orrery", "tool", ["caster", "gunner"], ["F", "Given at Infinite III (tier 13), and loot", { tier: 13 }], "Aether Orrery: orbs of spell power; hold for a great one.", "Given at Infinite III, or found as loot.", NEVER, "A magic tool of orbiting shots.");
gear("ash-wrap", "Ash Wrap", "armor", ["warden"], START, "Ash Wrap: plain armour that takes the edge off a blow.", "Worn from the start.", W("S", "R0", "D", "Worn from the start"), "Plain starting armour.");
gear("kiln-mantle", "Kiln Mantle", "armor", ["warden"], LOOT, "Kiln Mantle: heavy armour for taking blows.", "Found as loot.", NEVER, "Armour that guards.");
gear("glassweave-coat", "Glassweave Coat", "armor", ["blade"], LOOT, "Glassweave Coat: light armour that keeps your stamina up.", "Found as loot.", NEVER, "Armour that adds stamina.");
gear("quiet-compass", "Quiet Compass", "charm", [], LOOT, "Quiet Compass: a charm for finding things.", "Found as loot.", NEVER, "A charm for discovery.");

// ---------------------------------------------------------------- 1.8 Echoes (37): a first kill
const creatureOf = (id) => ECHOES[id]?.creature || MONSTER_PACK[id]?.name || id;
const ECHO_HINTS = {
  thunderhorn: "Thunderhorn's Charge: your dodge tramples what it passes through.", riftLynx: "Lynx Pounce: strike just after a dodge for much more.",
  pallidCrawler: "Pallid Skitter: dodging costs a third less stamina.", veilSpinner: "Spinner's Web: dodging leaves a web that slows foes.",
  strataEel: "Eel's Phase: your dodge stays untouchable a little longer.", sunderjaw: "Sunderjaw's Rupture: landing a jump ruptures the ground.",
  gnawingMaw: "Maw's Hunger: kills drag nearby foes to the body.", amalgam: "Flesh Bloom: kills leave flesh that slows foes.",
  cinderSeraph: "Seraph's Firefall: kills rain embers on nearby foes.", hangedChoir: "Choir's Lament: being hurt rings out striking sigils.",
  mirrorShade: "Mirror Swap: being hurt swaps you with the nearest foe.", lumenWraith: "Wraith Lantern: casting also fires a lantern beam.",
  siegeBeetle: "Beetle Mortar: every third tool shot lobs a mortar too.", weepingSaint: "Saint's Regard: foes you face move slower.",
  listener: "Listener's Answer: when hurt, the nearest foe takes the blow too.", questingBeast: "Beast's Spines: kills fling spines into nearby foes.",
  morphingBlob: "Blob's Spatter: being hurt spatters slowing ooze.", bloblet: "Bloblet Mend: each hit you land mends a little.",
  tremorWorm: "Worm's Upheaval: each dodge heaves the ground under a foe.", wormTentacle: "Tentacle Ember: every third hit on a foe bursts in embers.",
  mountainTurtle: "Turtle's Ward: being hurt grows ice over you for a second.", nanobotKnight: "Nanite Seekers: kills loose seekers into nearby foes.",
  lightningGiant: "Giant's Arc: kills arc lightning into nearby foes.", briarStag: "Bramble Wake: each dodge leaves brambles and roots.",
  ashenMoth: "Moth's Ember: kills loose a burning moth.", crimsonTyrant: "Tyrant's Heart: kills burst into flame.",
  doomChaser: "Chaser's Dark: kills loose a hunting dark.", psychicCrystal: "Mind Ward: being hurt throws nearby foes back.",
  voidWalker: "Rift Upheaval: dodging marks a foe with an erupting void spike.", earthGolem: "Golem's Landfall: landing a jump staggers foes around you.",
  crystalCrab: "Geode Shell: being hurt cracks off shards that strike back.", stalker: "Stalker's Mist: your dodge turns you to mist that drains foes.",
  graveLantern: "Lantern Stillness: stand still a moment and you mend.", wildStego: "Stegosaur's Grip: jump into a wall and hold on.",
  earthApato: "Earth Resolve: attack standing still and a root sigil grows under you.", spinoRex: "Spinosaur's Echo: your jump-attack slams echo.", pachy: "Dome Rush: after a dodge, three blows turn you into an Earth Golem for a moment.", ankylo: "Eye of the Ankylosaurus: every few seconds your gaze confuses the foes round you.",
  machineQueen: "The Queen's Etching: your hits leave a corroding mark that makes the foe take more damage.",
  kingCobra: "Shed Husk: now and then a blow falls on a husk of your skin instead, and the husk freezes foes that touch it.",
  sunTitan: "Nova Lion: now and then, while you move, a lion's flame pours from you at the nearest foe and sets it burning.",
  mimicEye: "Mimicry: now and then your tool fires the tool of your other preset too.",
  gnashmane: "Bristling Mane: now and then, when you are hurt, quills burst from you into the nearest foes.",
  triceratops: "Triceratops Chop: every third melee attack, two horn spikes chop down on your target.",
  // The lesser beasts' passives (Tim, 2026-12-12; beast-passives.ts): their beasts' Echoes, so the table and the spider know them.
  landCrab: "Electroshock: every dodge leaves crackling patches that shock foes; Soaked ones are Shocked.",
  mireCroc: "Mire Walk: the Aegis sends you under the ground instead, untouchable, under ordinary walls.",
  ironCroc: "Auger Leap: with Aerial Step slotted, jump again in the air for one of its charges.",
  hoopwarden: "Rebound: your thrown tools ricochet once off walls.",
  hitchcrown: "Usurper: felling a staggered foe gives 3 s of more damage and speed.",
  hingePair: "Pairing: a blow on a second foe within 1 s of the first deals 20% more.",
  wallwright: "Mason's Eye: your stone blocks stack three high and your builds stand 5 s longer.",
  kitefather: "Tether: your tool shots leave a line for 3 s that cuts foes crossing it.",
  // The Foundry Bailiffs (Tim, 2026-12-12; bruisers.ts CLOSED_CIRCUIT): one Echo for felling all three of a trio.
  foundryBailiffs: "Closed Circuit: melee hits wire foes; every fourth closes a current through them all.",
  // The lemurs (2026-12-16; lemurs.ts BORROWED_LIMBS): one Echo for felling the last of a troupe.
  lemur: "Borrowed Limbs: melee hits pluck an arm or a leg off a foe; three plucked, the next hit flings them.",
  // Thunderbelly (Tim, 2026-12-18; sky-whale.ts PAYLOAD_BAY): its first fall, as every world beast's.
  skyWhale: "Payload Bay: a spell loads homing rockets onto your next three hits; your hits trim spell cooldowns.",
  // The Unfolder (Tim, 2026-12-26; unfolder.ts FOLD): its first fall, as every world beast's.
  unfolder: "Fold: each Rift Step leaves a stone face where you stood that stamps down half a second later.",
  // The Wandering Belfry (2026-12-27; belfry.ts VESPER): its first fall.
  belfry: "Vesper: every fourth dodge rings a bell at your feet, striking and staggering the foes round you.",
  // The Gnomon (2026-12-28; gnomon.ts HOUR_STONE): its first fall.
  // The Stormwheel (2026-12-28; stormwheel.ts EYEWALL): its first fall.
  stormwheel: "Eyewall: after a dodge, a calm ring round you halves the damage of shots and ranged blows for two seconds.",
  gnomon: "Hour Stone: a 12 s clock under you; your damage climbs 2% a second to 24%, then starts again.",
  // The Errata (2026-12-28; errata.ts ERRATUM): its first fall.
  errata: "Erratum: every twenty seconds a blow that would fell you is struck out; you stand at 1 health, pushed clear.",
  // The Lodestar Keel (2026-12-28; lodestar-keel.ts LODESTONE): its first fall.
  lodestarKeel: "Lodestone: every fifth hit you land pulls the foes round the one you struck a tile toward it.",
  // The Sidelong (2026-12-28; sidelong.ts CORNER_EYE): its first fall.
  sidelong: "Corner of the Eye: foes behind you are marked at the edge; a first blow on an unaware foe deals 25% more.",
  // Lumenlynx (2026-12-29; lumen-lynx.ts STARQUILL): its first fall (or one come into another fight).
  lumenLynx: "Starquill: every third dodge looses quills of light that converge on the nearest foe and stagger it.",
  // The Joka (2026-12-29; kaiju.ts TITAN_TREAD, replacing Conduit Arc): its first fall (or one come into another fight).
  kaiju: "Titan Tread: walking, each step-beat shakes the foes round you, harder each beat until you dodge.",
  // The Aeromantle (Tim, 2026-12-18; great-octopus.ts EIGHT_MINDS): its first fall.
  greatOctopus: "Eight Minds: weapons, tools and skills also read your highest stat at 60%, when that is more.",
  // The Boss Echoes (2026-12-27; echoes.ts BOSS_ECHO): each its boss's first kill.
  lastForeman: "Cave-In: where your dodge ends, a shockwave staggers the foes round you; it grows with Might.",
  linesman: "Shear Line: your dodge strings a wire that snaps in quick cuts, Crippling; it grows with Finesse.",
  gloomvast: "Gloam Nova: your dodge leaves a nova that bursts a moment later and slows; it grows with Focus.",
  tollwarden: "Kiln Toll: with stamina to spare, a dodge pays more of it for a great burst where it ends.",
  helmSovereign: "Holding Course: while a spell or summon of yours runs, your dodge echoes it in a burst.",
  titheWagon: "The Tithe: melee hits lay tithes on foes; your next dodge collects them all.",
  mouldKeeper: "Second Casting: a charged release that lands is struck again by a clay copy of the blow.",
  ligature: "Bound Ward: casting binds a brief ward that takes the edge off blows, then bursts.",
};
for (const [id, hint] of Object.entries(ECHO_HINTS)) {
  const parent = MINION_ECHOES[id] ? creatureOf(MINION_ECHOES[id]) : null, who = creatureOf(id), the = /^the /i.test(who) ? who.replace(/^The /, "the ") : `${/^[AEIOU]/.test(who) ? "an" : "a"} ${who}`;
  const how = id === "triceratops" ? "The first kill of a hostile Triceratops" : id === "foundryBailiffs" ? "Felling the last of a trio of the Foundry Bailiffs" : id === "lemur" ? "Felling the last lemur of a troupe" : id === "greatOctopus" ? "The first fall of the Aeromantle, the great octopus" : parent ? `The first kill of ${the}, once ${parent.replace(/^The /, "the ")} has fallen` : `The first kill of ${the}`;
  add("echoes", `echo:${id}`, ECHOES[id]?.name, ["beastcaller"], ["F", how], W("F", null, "H", "A first kill, as today; a creature you have seen shows its Echo as rumoured"), hint, ECHO, `${how}.`, ["echo", id]);
}

// ---------------------------------------------------------------- 1.9 Glyphs and their combinations
const EMERGE = W("F", null, "X", "Unchanged: drops and discovery, as today");
const GLYPH_HINTS = { ignite: "Ignite: sets what it strikes burning.", chain: "Chain: its hits arc on to another foe.", pierce: "Pierce: shots go through foes.", echo: "Echo: the strike repeats.", leech: "Leech: hits give back health.", heavy: "Heavy: slower, harder blows.", swift: "Swift: quicker, lighter blows.", volatile: "Volatile: hits burst.", tether: "Tether: hits slow.", still: "Still: hits hold foes in place.", "gathered-breath": "Gathered Breath: charge longer for more.", brimming: "Brimming: gauges and meters fill faster." , benison: "Benison: in armor, a chance that a heavy blow lands lighter."};
for (const [id, hint] of Object.entries(GLYPH_HINTS)) add("glyphs", `glyph:${id}`, GLYPHS[id]?.name, [], id === "gathered-breath" || id === "brimming" || id === "benison" ? ["F", "A rare drop on its own stream; 12 dust to inscribe"] : ["F", "Drops, and certain from guardians"], EMERGE, hint, GLYPH, id === "gathered-breath" || id === "brimming" || id === "benison" ? "A rare drop." : "A drop.", ["glyph", id]);
for (const id of ["ember-choir", "wildfire", "storm-lattice", "afterimage", "grave-tether", "comet", "blood-tide", "quickstep"]) add("glyphs", `resonance:${id}`, RESONANCES[id]?.name, [], ["F", "Discovered by setting its two glyphs together"], EMERGE, `${RESONANCES[id]?.name}: ${RESONANCES[id]?.text}`, "Inscribe its two glyphs in the sockets of one weapon or tool.", "Discovered by setting its two glyphs together.", ["resonance", id]);
for (const id of ["inferno", "maelstrom", "requiem", "sanguine-storm", "starfall", "undertow"]) add("glyphs", `triad:${id}`, TRIADS[id]?.name, [], ["F", "Three glyphs in a three-socket item"], EMERGE, `${TRIADS[id]?.name}: ${TRIADS[id]?.text}`, "Inscribe its three glyphs in a three-socket weapon, tool or armour (a relic, or a smith's socket).", "Discovered by setting its three glyphs together.", ["resonance", id]);
for (const key of ["fire+fire", "dusk+dusk", "wind+wind", "ward+ward", "force+force", "rift+rift", "dusk+fire", "fire+wind", "fire+ward", "fire+force", "fire+rift", "dusk+wind", "dusk+ward", "dusk+force", "dusk+rift", "ward+wind", "force+wind", "rift+wind", "force+ward", "rift+ward", "force+rift"]) add("glyphs", `pairing:${key}`, PAIRINGS[key]?.name, ["caster"], ["F", "Emergent: the attributes slotted in A and B"], EMERGE, `${PAIRINGS[key]?.name}: ${PAIRINGS[key]?.text}`, "Slot spells or disciplines of these two attributes in slots A and B; it holds while both are there.", "Found the first time the pair was slotted.", ["pairing", key]);
for (const id of ["edge", "star", "ward", "gale"]) add("glyphs", `tesseract:${id}`, `Tesseract glyph (${TESSERACTS.classes[id]?.name})`, [], ["F", "Labyrinth vaults, Pentagon keepers, reliquaries, sealed chambers, the Regent's hoard, turtle-shell vaults"], EMERGE, `A ${TESSERACTS.classes[id]?.name} Tesseract: strong lines, with a cost or a curse.`, "Menu → Arcanum → Glyphs: set it in a Tesseract slot.", "Taken from a vault or a keeper.", ["tesseract", id], { does: `A rolled ${TESSERACTS.classes[id]?.name} glyph: its first line leads, the rest are bonuses and costs (a curse at the top grade).` });

// ---------------------------------------------------------------- 1.10 Marginalia (20) and supplies
const MARGIN_HINTS = { secondWind: "Second Wind: once a crossing, a blow that would fell you leaves you standing.", shadowStep: "Shadow Step: every dodge leaves your shadow behind, repeating your attacks." };
for (const id of ["glassEdge", "ironSpine", "fleetHand", "quickHand", "wideFocus", "emberWake", "redMargin", "quickInk", "secondWind", "shadowStep", "hourglass", "lifeblood", "deepLungs", "heavyHand", "inkwell", "longArm", "inkShield", "gildedMargin", "smithsNote", "sigilPage"])
  add("marginalia", `marginalia:${id}`, MARGINALIA[id]?.name, [], ["F", "From Infinite IV: fell a Margin Warden in a crossing and pick 1 of 3", { tier: 14 }], W("F", null, "X", "Unchanged: Margin Wardens, as today"), MARGIN_HINTS[id] || `${MARGINALIA[id]?.name}: ${MARGINALIA[id]?.text}`, MARGIN, "Picked from a fallen Margin Warden's pages.", ["marginalia", id]);
const supply = (id, name, v0, hint, controls, obtained, own, does) => add("supplies", id, name, [], v0, W(v0[0], null, "D", "Unchanged"), hint, controls, obtained, own, does ? { does } : {});
supply("potion:restorativeDraught", POTIONS.restorativeDraught.name, ["S", "Carried from the start; loot and chests"], "Restorative Draught: tap Potion to drink.", "Potion [H] drinks it.", "Carried from the start, and found.", ["potion", "restorativeDraught"]);
supply("potion:highPotion", POTIONS.highPotion.name, ["W", "Brewed from draughts (Pack → Supplies), and loot"], "High Potion: brewed from draughts; heals 120.", "Pack → Supplies: choose it for the Potion button [H].", "Brewed, or found.", ["potion", "highPotion"]);
supply("potion:maxPotion", POTIONS.maxPotion.name, ["W", "Brewed from draughts (Pack → Supplies), and loot"], "Max Potion: heals half your health.", "Pack → Supplies: choose it for the Potion button [H].", "Brewed, or found.", ["potion", "maxPotion"]);
supply("potion:elixir", POTIONS.elixir.name, ["W", `Brewed from draughts and lumen dust (Pack → Supplies), from ${POTIONS.elixir.ring} sections out; rare loot`], "Elixir: heals you fully.", "Pack → Supplies: choose it for the Potion button [H].", "Brewed, or found as rare loot.", ["potion", "elixir"]); // the ladder's top (potions.ts POTIONS); rare loot (ELIXIR_DROPS)
for (const id of ["emberPepper", "ironroot", "honeycomb", "windleaf", "quickgrain", "lumenCap", "bloodmoss"]) supply(`meal:${id}`, INGREDIENTS[id]?.name, ["W", "Bought from the Refuge cook or a Listener-town cook"], `${INGREDIENTS[id]?.name}: ${INGREDIENTS[id]?.text}, while the meal lasts.`, "Speak to a cook [E] and choose two ingredients; the same twice is a hearty helping.", "Bought from a cook.", ["meal", id]);
supply("supply:stegoBait", "Stego Bait", ["F", "Cut a Wild Stegosaurus's tail and pick it up"], "Stego Bait: set it down and beasts come to it.", "Set it in the preset's item slot (Menu → Arcanum) and tap that slot to place it.", "Cut from a Wild Stegosaurus.", ["consumable", "stegoBait"], "A severed tail set down as bait.");
supply("supply:empowered-rounds", "Empowered rounds", ["F", "Crossing chests and great-tree crowns"], "Empowered rounds: your next tool shots hit half again as hard.", "Carried in the pack; tool shots [Q] spend them.", "Found in chests and crowns.", ["rounds"], "Tool shots spend them for extra damage.");

// ---------------------------------------------------------------- 1.11 Mounts and companions
for (const id of ["stalker", "morphingBlob", "tremorWorm", "mountainTurtle", "astralWorm", "briarStag", "ashenMoth", "crimsonTyrant", "doomChaser"])
  add("mounts", `mount:${id}`, MOUNT_BEASTS[id]?.name, ["beastcaller"], ["F", "Close a pen on the hurt beast; a stable of three"], W("F", null, "D", "Pens, as today"), `${MOUNT_BEASTS[id]?.name}: build a pen round it when it is hurt, and it is yours to ride.`, "Hurt the beast, then Build [F] a pen around it. Call it from the stable and press Act [E] to mount.", "Penned when it was hurt.", ["mount", id], { does: "A mount from your stable: ride it across the Corridor." });
add("mounts", "mount:hodback", MOUNT_BEASTS.hodback?.name || "Hodback", ["beastcaller"], ["F", "Forged by Sela at the Boss Forge after five Wallwright kills"], W("F", null, "D", "The Boss Forge, phase 3 (release 1509)"), "Hodback: a stocky mason-beast Sela forges from Mortar Keystones; it is yours for good.", "Make it at the Boss Forge (Menu → Pack, or the table beside Sela). Call it from the stable and press Act [E] to mount.", "Forged at the Boss Forge.", ["mount", "hodback"], { does: "A forged mount: Trowel Smack, Lay Course, Mortar Lob and a Ramp Hop." });
add("mounts", "mount:littleKeel", MOUNT_BEASTS.littleKeel?.name || "Little Keel", ["beastcaller"], ["F", "Forged by Sela at the Boss Forge after four Lodestar Keel kills"], W("F", null, "D", "The Boss Forge, phase 3 (release 1509)"), "Little Keel: a small walking citadel Sela forges from Lode Iron; it is yours for good.", "Make it at the Boss Forge (Menu → Pack, or the table beside Sela). Call it from the stable and press Act [E] to mount.", "Forged at the Boss Forge.", ["mount", "littleKeel"], { does: "A forged mount: it climbs a level, with Root Lash, Lodestone Tug, a small booster and Keel Drop." });
add("mounts", "mount:lynxEngine", MOUNT_BEASTS.lynxEngine?.name || "Lynx Engine", ["beastcaller"], ["F", "Forged by Sela at the Boss Forge after two Lumenlynx, two Gnashmane, two Stalker and one Questing Beast kills"], W("F", null, "D", "The Boss Forge, the new world beasts (2026-12-29)"), "Lynx Engine: a clockwork lynx Sela forges from the four cats' parts; it is yours for good.", "Make it at the Boss Forge (Menu → Pack, or the table beside Sela). Call it from the stable and press Act [E] to mount.", "Forged at the Boss Forge.", ["mount", "lynxEngine"], { does: "A forged mount: Lightspike Volley, Silver Dash, Quill Shake and Horn Pounce." });
add("mounts", "mount:triceratops", MOUNT_BEASTS.triceratops?.name || "Triceratops", ["beastcaller"], ["F", "Wild herds and captures; the Beast Hotel"], W("F", null, "D", "Herds, as today"), "Triceratops: catch one from a wild herd and ride it.", "Catch one from a herd; press Act [E] to mount.", "Caught from a wild herd.", ["mount", "triceratops"], { does: "A Good or Silly Triceratops to ride, with horn attacks of its own." });
add("mounts", "companion:hatchling", "Triceratops hatchling", ["beastcaller"], ["b", "A rescue quest from the mother at the Beast Hotel"], W("b", "R1", "D", "From Infinite II: the mother comes to the Beast Hotel when the band opens, and her rescue runs as today"), "The hatchling: he fights beside you and grows as you do.", "He follows you once rescued; feed him by fighting. Choose his form when he has grown.", "Rescued from the pack for his mother at the Beast Hotel.", ["hatchling"], { does: "A companion who fights beside you and grows from baby to young to adult." });

// ---------------------------------------------------------------- 1.12 Traversal and utility
const util = (id, name, v0, v1where, hint, controls, obtained, own, does) => add("traversal", id, name, [], v0, W(v0[0], null, "D", v1where), hint, controls, obtained, own, { does });
const HELD = ["S", "Held from the start"];
util("utility:lantern", "Lantern", HELD, "As today", "Lantern: light the dark around you.", `${SLOT} to light or shutter it.`, "Carried from the start.", ["always"], "Lifts the dark around you in dungeons, and glows a little outside at night.");
util("utility:build", "Build", HELD, "As today", "Build: lay blocks, pens and shelters from wood and stone.", `${SLOT} and tap where to build.`, "Carried from the start.", ["always"], "Builds from wood and stone: blocks to climb, pens for beasts.");
util("utility:oculus", "Oculus", HELD, "As today", "Oculus: look through the layers Aperture reveals.", "The Oculus button under the compass [O].", "Carried from the start.", ["always"], "Shows the hidden layers of the place you stand in.");
util("utility:sling", "Sling", HELD, "As today", "Sling: ten pieces of gear kept out of the pack, safe from salvage.", "Pack → Gear: move a piece to the sling, or equip straight from it.", "Carried from the start.", ["always"], "Holds up to ten pieces of gear outside the pack.");
util("utility:robot", "Robot", ["W", "Forge a submersible frame (Pack → Supplies), then call it up ashore"], "As today", "The robot: a suit of plating; hold Jump to boost over chasms.", `${SLOT} to call it up or stow it; hold Jump [K] in the air to boost.`, "Forged as a submersible frame.", ["frame"], "A plated suit: it takes hits first, and its thrust carries you over chasms, water and lava.");
util("utility:drone", "Drone", ["W", "The same submersible frame, set to its drone form"], "As today", "The drone: the frame's flying form.", `${SLOT} to send it out or call it back.`, "Forged as a submersible frame.", ["frame"], "The frame's flying form, for places the suit cannot go.");
util("utility:glider", "Leaf glider", ["F", "Found on the landing of the first great tree climbed"], "As today: already place-tied", "Leaf glider: leave a great tree's crown and Jump to open it.", "Fall from a great tree's crown and press Jump [K] to open it; steer as you fall.", "Found on a great tree's crown.", ["glider"], "Carries you down from a great tree in any direction you steer.");
util("utility:tidemantle", "Tidemantle", ["b", "A flooded dungeon's guardian, or a Saint of the Low Water"], "As today: already a quest", "Tidemantle: you can swim.", "Walk into deep water.", "Earned from a guardian of the low water.", ["swim"], "Lets you swim through deep water.");
util("utility:skiff", "Skiff", ["W", "Bought from a Shipwright once you hold the Tidemantle, or built from wood"], "As today", "Skiff: a boat of your own.", "Board it at the shore with Act [E]; hold Act to leave it.", "Bought or built.", ["skiff"], "Carries you across open water.");
util("utility:diving", "Diving", ["W", "The Bathysal Lens at an island landmark, and a dive rig from a Shipwright"], "As today", "Diving: Act at a dive buoy to go under.", "Act [E] at a dive buoy.", "The Lens found and a rig bought.", ["dive"], "Takes you down at a dive site.");
util("utility:shovel", "Shovel", ["W", "Lashed from wood and stone"], "As today", "Shovel: dig a short way into a dungeon wall.", "Pack → Supplies: lash one from wood and stone, then use it facing a wall.", "Lashed from wood and stone.", ["shovel"], "Digs a shortcut through a wall, never a key.");
for (const k of ["fossilized", "opal", "pumice", "crimson", "abyssal"]) util(`seed:${k}`, SEEDS[k]?.name, ["F", k === "abyssal" ? "Rarer than any other seed: the bizarro world" : "Open ground, chests, Skyland clears, caches, Upwell seed hunts"], "As today", `${SEEDS[k]?.name}: a travel seed.`, "Carried in the seed pouch; a door or keeper that wants it asks.", "Found.", ["seed", k], SEEDS[k]?.text);
util("utility:crossingSigil", "Crossing Sigil", ["F", "Supplies and rewards"], "As today", "Crossing Sigil: travel to and from a crossing from the Atlas.", "From the Atlas, choose a crossing to travel.", "Found or bought.", ["consumable", "crossingSigil"], "Unseals dungeon travel for one trip.");
util("utility:returnEmber", "Return Ember", ["F", "The Deep's way out: chests and caches"], "As today", "Return Ember: the way up out of the Deep.", "Use it in the Deep to climb back out.", "Found.", ["returnEmber"], "Takes you out of the Deep.");

export const PROGRESSION_ROWS = Object.freeze(ROWS);
export const ROW_BY_ID = Object.freeze(Object.fromEntries(ROWS.map((r) => [r.id, r])));
// Code ids whose ability has its row under another id (the Motion capstone Aerial Step is the discipline skill:aerial-step).
export const ROW_ALIASES = Object.freeze({ "aerial-step": "skill:aerial-step" });

// ---------------------------------------------------------------- what it does (read from the game's own tables)
const nodeOf = (id) => Object.values(BRANCHES).flatMap((b) => [b.mod, ...b.caps, ...(b.extras || [])]).find((q) => q.id === id);
const glyphText = (g) => g && typeof g.text === "object" ? Object.entries(g.text).map(([host, t]) => `In ${host === "armor" ? "armour" : `a ${host}`}: ${t}`).join(" ") : String(g?.text || "");
export function doesText(row) {
  if (!row) return "";
  const [kind, arg] = row.own, key = row.id.split(":").slice(1).join(":");
  switch (row.group) {
    case "disciplines": return APERTURE_SKILLS[arg]?.description || "";
    case "spells": return SPELLS[arg]?.text || row.does || "";
    case "nodes": return nodeOf(row.id)?.text || "";
    case "forms": return ALT_PASSIVES[arg]?.text || "";
    case "lattice": return FIELD_PASSIVES[key]?.text || "";
    case "arcana": return ARCANA_UNLOCKS[row.id]?.text || "";
    case "arts": return TOOL_FORMS[key]?.text || "";
    case "awakened": return AWAKENED_ARTS.moves[key] ? `${AWAKENED_ARTS.moves[key].name}: ${AWAKENED_ARTS.moves[key].text}.` : row.id === "awakened:hammerfall-clap" ? `Clap: ${HAMMER_CLAP.text}.` : row.does || "";
    case "echoes": return ECHOES[key]?.text || "";
    case "glyphs": return kind === "glyph" ? glyphText(GLYPHS[key]) : kind === "pairing" ? PAIRINGS[key]?.text || "" : kind === "tesseract" ? row.does : RESONANCES[key]?.text || TRIADS[key]?.text || "";
    case "marginalia": return MARGINALIA[key]?.text || "";
    case "supplies": return kind === "potion" ? `${potionHealText(arg)}.` : kind === "meal" ? `In a meal: ${INGREDIENTS[arg]?.text}.` : row.does || "";
    default: return row.does || "";
  }
}
// The how-to page (design 4A.3): controls, what it does, and where it came from.
export const howTo = (row) => ({ controls: row.controls, does: row.doesV1 || doesText(row), obtained: row.obtained }); // doesV1: Exploration's words (viewV1, Phase 3)

// ---------------------------------------------------------------- ownership under today's rules (mode 0)
// States: "owned" (held, learned or open to use), "open" (today's rules make it available: take it in the Arcanum, or buy it),
// "rumoured" (its creature has been seen; Echoes only), "locked". Reads the save; never writes it.
const tierOf = (save) => APERTURE_BANDS.indexOf(apertureBand(save?.perception?.aperture || 0));
const apertureOf = (save) => Math.max(0, Number(save?.perception?.aperture) || 0);
const heldItems = (save) => [...Object.values(save?.equipment || {}), ...(Array.isArray(save?.inventory) ? save.inventory : []), ...(Array.isArray(save?.sling) ? save.sling : [])].filter((q) => q && typeof q === "object");
const PRIMARY_NAMES = Object.freeze({ "salvage-blade": "Salvage Blade", "cinder-pike": "Cinder Pike", "verge-cleaver": "Verge Cleaver", "iron-fists": "Iron Fists", "fourfold-daggers": "Fourfold Daggers", "quandrix-staff": "Quandrix Staff" });
function gearHeld(save, slot, key) {
  const items = heldItems(save);
  if (slot === "primary") return items.some((q) => q.slot === "primary" && weaponKey(q) === key && (key !== "salvage-blade" || q.id === "salvage-blade" || q.name === PRIMARY_NAMES[key]));
  if (slot === "tool") return items.some((q) => q.slot === "secondary" && toolKey(q) === key);
  const name = ROW_BY_ID[`gear:${key}`]?.name; return items.some((q) => q.name === name);
}
function awakenedHeld(save, which) {
  const woke = heldItems(save).filter((q) => q.awakened);
  if (which === "any") return woke.length > 0;
  if (AWAKENED_ARTS.moves[which]) return woke.some((q) => q.slot === "primary" && weaponKey(q) === AWAKENED_ARTS.moves[which].weapon);
  if (which === "quandrix-staff") return woke.some((q) => q.slot === "primary" && weaponKey(q) === "quandrix-staff");
  if (which === "moonbeam") return woke.some((q) => q.slot === "primary" && weaponKey(q) === "moonbeam");
  if (which === "architects-compass") return woke.some((q) => q.slot === "primary" && weaponKey(q) === "architects-compass");
  if (which === "trephining-blade") return woke.some((q) => q.slot === "primary" && weaponKey(q) === "trephining-blade");
  if (which === "rampart-staff") return woke.some((q) => q.slot === "primary" && weaponKey(q) === "rampart-staff");
  if (which === "greatbow") return woke.some((q) => q.slot === "primary" && weaponKey(q) === "greatbow");
  if (which === "benders-gourd") return woke.some((q) => q.slot === "primary" && weaponKey(q) === "benders-gourd");
  if (which === "cloudfront") return woke.some((q) => q.slot === "secondary" && toolKey(q) === "cloudfront");
  if (which === "hammerfall" || which === "great-sweep" || which === "nunchaku" || which === "skull-clamp") return woke.some((q) => q.slot === "secondary" && toolKey(q) === which); // the Nunchaku's Prismatic Burst (tool-nunchaku.ts) is its own, not the fan
  return woke.some((q) => q.slot === "secondary" && !["hammerfall", "great-sweep", "nunchaku", "skull-clamp"].includes(toolKey(q)));
}
const num = (v) => Math.max(0, Number(v) || 0);
export function stateV0(save, row) {
  if (!save || !row) return "locked";
  const [kind, a, b, c] = row.own, s = save;
  switch (kind) {
    case "skill": {
      if (skillRank(s, a) > 0) return "owned";
      if (a === "aerial-step") return skillRank(s, "quickening") >= APERTURE_SKILLS.quickening.maxRank && !!s.constellation?.mods?.["light-feet"] ? "open" : "locked";
      return apertureOf(s) >= (APERTURE_SKILLS[a]?.threshold ?? Infinity) ? "open" : "locked";
    }
    case "spell": return spellOpenClassic(s, a) ? "owned" : "locked"; // today's rule; Exploration's level gates: stateV1
    case "node": {
      if (hasNode(s, a)) return "owned";
      const br = BRANCHES[b], rank = skillRank(s, br.active);
      return c === "cap" ? (rank >= APERTURE_SKILLS[br.active].maxRank && s.constellation?.mods?.[br.mod.id] ? "open" : "locked") : rank > 0 ? "open" : "locked";
    }
    case "alt": {
      if (!altUnlocked(s) && !formFound(s, a)) return "locked"; // Phase 6: a form found (a milestone or a reliquary) opens before Infinite III
      const learned = a === "quickening" ? skillRank(s, "quickening") > 0 : hasNode(s, a);
      return learned ? "owned" : "locked";
    }
    case "field": return latticeOpen(s) ? "owned" : "locked";
    case "ward": return wardOwned(s, a) ? "owned" : "locked"; // wards.ts: the Cloudward and Unbowed, earned in either mode
    case "arcana": return arcanaHas(s, a) ? "owned" : "locked";
    case "awakened": return awakenedHeld(s, a) ? "owned" : "locked";
    case "gear": return gearHeld(s, a, b) ? "owned" : "locked";
    case "echo": return s.echoes?.owned?.[a] ? "owned" : s.codex?.creatures?.[a] ? "rumoured" : "locked";
    case "glyph": return s.glyphCodex?.glyphs?.[a] || num(s.glyphs?.[a]) > 0 ? "owned" : "locked";
    case "resonance": return s.glyphCodex?.resonances?.[a] ? "owned" : "locked";
    case "pairing": return s.magicSkills?.pairingsSeen?.[a] ? "owned" : "locked";
    case "tesseract": return (Array.isArray(s.tesseracts?.owned) ? s.tesseracts.owned : []).some((g) => g && (g.kind === a || tesseractClass(g) === TESSERACTS.classes[a])) ? "owned" : "locked";
    case "marginalia": return Array.isArray(s.marginalia?.found) && s.marginalia.found.includes(a) ? "owned" : "locked";
    case "potion": return potionKnown(s, a) ? "owned" : "open"; // carried, brewed or drunk before, or brewable now (potions.ts potionKnown)
    case "meal": return s.meal && num(s.meal.remaining) > 0 && (s.meal.a === a || s.meal.b === a) ? "owned" : "open";
    case "consumable": return num(s.consumables?.[a]) > 0 ? "owned" : "locked";
    case "rounds": return num(s.rounds?.empowered) > 0 ? "owned" : "locked";
    case "mount": return (Array.isArray(s.mounts?.stable) && s.mounts.stable.some((m) => m?.beast === a)) || num(s.mounts?.caught?.[a]) > 0 ? "owned" : "locked";
    case "hatchling": { const h = s.mounts?.hatchling; return h?.owned ? "owned" : h?.quest && h.quest.state && h.quest.state !== "none" ? "open" : "locked"; }
    case "always": return "owned";
    case "frame": return s.mech?.built || s.boat?.sub || num(s.consumables?.submersible) > 0 ? "owned" : "locked";
    case "glider": return s.glider ? "owned" : "locked";
    case "nimbus": return s.nimbus?.owned === true ? "owned" : "locked"; // nimbus-find.ts: found at its cloud-rest
    case "swim": return s.capabilities?.swim === true ? "owned" : "locked";
    case "skiff": return s.boat?.owned === true ? "owned" : "locked";
    case "dive": return s.capabilities?.dive === true ? "owned" : "locked";
    case "shovel": return num(s.digging?.shovel) > 0 ? "owned" : "locked";
    case "seed": return num(s.seedPouch?.[a]) > 0 || num(s.seedPouch?.used?.[a]) > 0 ? "owned" : "locked";
    case "returnEmber": return num(s.theDeep?.embers) > 0 ? "owned" : "locked";
    default: return "locked";
  }
}
// Every row's state, by id.
export const ownershipV0 = (save) => Object.fromEntries(ROWS.map((r) => [r.id, stateV0(save, r)]));
export const ownedV0 = (save, id) => stateV0(save, ROW_BY_ID[ROW_ALIASES[id] || id]) === "owned";

// ---------------------------------------------------------------- the Pace line (design section 7; every player)
// Read from the save: hours played (playSeconds), new sections (explored), abilities owned by their route today, Echoes, and
// deaths an hour (lastDeath.sequence counts every death).
export function pace(save, states = ownershipV0(save), v1 = false) {
  const seconds = num(save?.playSeconds), hours = seconds / 3600, sections = Object.keys(save?.explored && typeof save.explored === "object" ? save.explored : {}).length;
  const byRoute = {};
  for (const r of ROWS) if (!PACE_SKIPS.includes(r.group) && states[r.id] === "owned") { const k = (v1 ? r.v1 : r.v0).route; byRoute[k] = (byRoute[k] || 0) + 1; } // an Exploration journey counts by its own routes
  const echoes = ROWS.filter((r) => r.group === "echoes"), deaths = Math.floor(num(save?.lastDeath?.sequence));
  return { hours, sections, sectionsPerHour: hours > 0 ? sections / hours : null, byRoute, abilities: Object.values(byRoute).reduce((n, v) => n + v, 0),
    echoes: echoes.filter((r) => states[r.id] === "owned").length, echoTotal: echoes.length, deaths, deathsPerHour: hours > 0 ? deaths / hours : null };
}
const ROUTE_WORDS = Object.freeze({ S: "from the start", a: "by levelling", b: "by quests", c: "by milestones", d: "by threads", R: "from reliquaries", V: "for Viscera", F: "found", U: "by upgrades", W: "at the forge and market" });
const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export function paceText(p) {
  const routes = Object.keys(ROUTES).filter((k) => p.byRoute[k]).map((k) => `${p.byRoute[k]} ${ROUTE_WORDS[k]}`).join(", ");
  return [`${fmt(p.hours, 1)} hours played`, `${fmt(p.sections)} sections explored${p.sectionsPerHour != null ? ` (${fmt(p.sectionsPerHour)} an hour)` : ""}`,
    `${p.abilities} abilities${routes ? `: ${routes}` : ""}`, `Echoes ${p.echoes} of ${p.echoTotal}`,
    p.deathsPerHour != null ? `${fmt(p.deathsPerHour, 1)} deaths an hour` : `${p.deaths} deaths`].join(" · ");
}

// ---------------------------------------------------------------- the compendium (design section 5), Classic (v0)
const STATE_WORDS = Object.freeze({ owned: "Yours", open: "Open to you", rumoured: "Rumoured" });
const openWhere = (row, save) => WORLD_ROUTE_OF[row.id] || (STORY_ROUTE_OF[row.id] && (exploring(save) || earnedWorld(save, row.id))) ? worldWhere(save, row) : row.group === "supplies" ? "from a cook or the forge" : row.own[0] === "hatchling" ? (save?.mounts?.hatchling?.quest?.state === "active" ? "a quest is under way" : "the mother waits at the Beast Hotel") : row.group === "lattice" || row.group === "arts" ? "from the Transit Lattice" : row.group === "awakened" ? "at Sela's forge" : "from the Arcanum";
export const COMPENDIUM = Object.freeze({
  title: "What the Corridor Taught You",
  intro: "Everything you can do, and how you came by it. What you have not found stays hidden: only its count shows.",
  before: "Before the Corridor kept count: the line under each says how such a thing is earned.",
});
const AHEAD_GROUPS = Object.freeze(["disciplines", "spells"]);
// The model the Journal draws. Unknown rows are never named: a group shows only how many it holds.
export function compendium(save) {
  const states = ownership(save), groups = [], v1 = exploring(save);
  for (const g of GROUPS) {
    const rows = ROWS.filter((r) => r.group === g.id), entries = [];
    for (const r0 of rows) {
      const state = states[r0.id]; if (state === "locked") continue;
      const r = worldView(save, v1 ? viewV1(r0) : r0); // Exploration's own words for the rows it changes (Phase 3); how a milestone or a reliquary gave it (Phase 6)
      entries.push({ id: r.id, name: r.name, state, label: state === "open" ? `${STATE_WORDS.open}: ${openWhere(r, save)}` : state === "rumoured" ? `${STATE_WORDS.rumoured}: ${boughtRumour(save, r.id) ? boughtRumour(save, r.id).where : STORY_ROUTE_OF[r.id] ? STORY_RUMOUR : `${r.v0.how.charAt(0).toLowerCase()}${r.v0.how.slice(1)}`}` : STATE_WORDS.owned,
        ...(state === "rumoured" ? { hint: "", controls: "", does: "", obtained: "" } : { hint: r.hint, ...howTo(r) }) }); // a rumour names it, no more
    }
    groups.push({ id: g.id, title: g.title, total: rows.length, owned: entries.filter((e) => e.state === "owned").length, entries });
  }
  // Level-ups ahead: the directed gates not yet reached (disciplines by Aperture, spells and the Lattice by band; in Exploration
  // also spells by level, Aerial Step at Aperture 6, awakening and the hatchling at Infinite II and the Lattice's free passives).
  const ahead = [], tier = tierOf(save), ap = apertureOf(save), level = Math.max(1, Math.floor(Number(save?.level)) || 1);
  for (const r of ROWS) {
    const gt = v1 ? gateV1(r) : r.v0.gate; if (!gt || states[r.id] !== "locked" || !(AHEAD_GROUPS.includes(r.group) || (v1 && AHEAD_V1.includes(r.id)))) continue;
    const label = gt.level != null ? (level < gt.level ? `Level ${gt.level}` : null) : gt.aperture != null ? (ap < gt.aperture ? `Aperture ${gt.aperture}` : null) : gt.tier != null && tier < gt.tier ? `${APERTURE_BANDS[gt.tier]?.name || `tier ${gt.tier}`}${gt.listeners ? " and a Listener felled" : ""}` : null;
    if (!label) continue; const at = ahead.find((q) => q.label === label); if (at) at.names.push(r.name); else ahead.push({ label, names: [r.name], ...(gt.tier != null && !gt.listeners && gt.tier > tierCap(save) ? { note: "once a Listener falls" } : {}) }); // Paths part 1: the Aperture holds below it until then
  }
  const p = pace(save, states, v1);
  return { title: COMPENDIUM.title, intro: COMPENDIUM.intro, before: COMPENDIUM.before, mode: modeInfo(progressionMode(save)), pace: p, paceText: paceText(p), ahead, groups };
}

// ================================================================ Phase 2: modes, the start choice (design sections 4.0 and 6)
// The mode is save.progression.mode (journey-start.ts): 0 Classic, 1 Exploration. Classic reads today's rules (stateV0); from
// Phase 3 an Exploration journey on table 2 or later (exploring) reads its own (stateV1, below). An ability in
// save.progression.kept stays open in either mode for good: shown as yours once held, else as open to you (a discipline kept
// across a switch still has to be learned; awakening and the hatchling kept are open, not done).
export const progressionState = (save, row) => { if (!row) return "locked"; const st = exploring(save) ? stateV1(save, row) : stateV0(save, row); return progressionKept(save, row.id) && st !== "owned" ? "open" : st; };
export const ownership = (save) => Object.fromEntries(ROWS.map((r) => [r.id, progressionState(save, r)]));

// ---------------------------------------------------------------- switching (design section 6)
// Allowed any time out of combat; asks for confirmation (main.ts) and says plainly what it does. Never takes anything away.
//   Classic -> Exploration: everything owned, learned or open by today's rules at that moment goes into `kept` (those a mode
//     could ever gate: rows whose Exploration route is not "found", an upgrade or the forge and market) and stays yours.
//   Exploration -> Classic: today's rules apply at once (in this phase Exploration has closed nothing, so nothing waits to open);
//     what was kept stays kept.
export const SWITCH_TEXT = Object.freeze({
  keep: "Abilities you have stay yours in either mode.",
  toExploration: "Switch to Exploration? Everything you hold or could take now under Classic rules is kept for good; what you have not opened yet follows Exploration from now on.",
  toClassic: "Switch to Classic? Today's rules apply at once: whatever their levels and Aperture would give you opens now. Nothing is taken away.",
  fighting: "Not while you are fighting. Switch once the fight is over.",
  same: (name) => `This journey is already ${name}.`,
  done: (name, n) => `Progression is now ${name}.${n ? ` ${n} abilit${n === 1 ? "y is" : "ies are"} kept for good.` : ""}`,
});
const NEVER_GATED = Object.freeze(["F", "U", "W"]);
// Awakening and the hatchling's rescue are open at every moment under today's rules (Sela's forge; the mother at the Beast Hotel),
// so a switch to Exploration always keeps them (design section 6), as it keeps the three starter spells Classic opens at once.
const OPEN_IN_CLASSIC = Object.freeze(["awakened:awakening", "companion:hatchling"]);
export const switchKeeps = (save) => ROWS.filter((r) => !NEVER_GATED.includes(r.v1.route) && (OPEN_IN_CLASSIC.includes(r.id) || ["owned", "open"].includes(stateV0(save, r)))).map((r) => r.id);
export function switchText(save, to) { return `${to === 1 ? SWITCH_TEXT.toExploration : SWITCH_TEXT.toClassic} ${SWITCH_TEXT.keep}`; }
export function switchProgression(save, to, { fighting = false } = {}) {
  const p = ensureProgression(save), from = p.mode, mode = to === 1 ? 1 : 0, info = modeInfo(mode);
  if (from === mode) return { ok: false, message: SWITCH_TEXT.same(info.name) };
  if (fighting) return { ok: false, message: SWITCH_TEXT.fighting };
  let added = 0;
  if (mode === 1) { added = keepAll(p, switchKeeps(save)); p.table = Math.max(Number(p.table) || 1, EXPLORATION.table); } // Exploration from now on, on Phase 3's table
  else if (exploring(save)) added = leaveExploration(save, p); // Classic's rules at once; what only Exploration gave stays
  p.log = [...p.log, { from, to: mode, playSeconds: Math.floor(Math.max(0, Number(save.playSeconds) || 0)), section: `${save.session?.rx ?? 0},${save.session?.ry ?? 0}` }].slice(-PROGRESSION_RECORD.logMax);
  p.mode = mode;
  return { ok: true, from, to: mode, added, message: SWITCH_TEXT.done(info.name, added) };
}

// ---------------------------------------------------------------- the journey creator (design section 4.0)
// Two rows of cards, "Choose your weapon" and "Choose your tool". Weapons are never gated (Tim, 2026-11-20): the choice sets only
// the starting kit, at the starting tier; drops continue as now. The Aether Orrery stays a find. A default pair is chosen
// (today's kit), so Start works at once. Exploration also holds Aegis from the start, in slot B.
export const START_KIT = Object.freeze({
  weapons: Object.freeze(["salvage-blade", "cinder-pike", "verge-cleaver", "iron-fists", "fourfold-daggers", "quandrix-staff"]),
  tools: Object.freeze(["spark-coil", "needle-caster", "lumen-spindle", "rift-bombard", "hammerfall", "great-sweep"]),
  defaults: Object.freeze({ weapon: "salvage-blade", tool: "spark-coil", mode: PROGRESSION_RECORD.newMode }),
  // the item each card gives: today's starter keeps its own id; any other is the game's profile id for it (items.ts)
  ids: Object.freeze({ "salvage-blade": "salvage-blade", "spark-coil": "spark-coil" }),
  property: Object.freeze({ "salvage-blade": "steady", "cinder-pike": "reach", "verge-cleaver": "impact", "iron-fists": "brawler", "fourfold-daggers": FOURFOLD_DAGGERS.property, "quandrix-staff": QUANDRIX_STAFF.property,
    "spark-coil": "focus", "needle-caster": "quick", "lumen-spindle": "focus", "rift-bombard": "blast", hammerfall: "brawler", "great-sweep": "brawler" }),
  aegis: Object.freeze({ id: "spell:aegis", slot: "b", modes: Object.freeze([1]) }),
  dart: "spell:cinder-dart", // Exploration's starter spell (Phase 3), set where a slot held a spell not yet open
});
const goodWith = (row) => row.archetypes.map((a) => ARCHETYPES[a]).filter(Boolean);
// The cards, read from the game's data: the name and play style from the gear rows above, what it scales with from items.ts.
export function startCards(kind) {
  const keys = kind === "tool" ? START_KIT.tools : START_KIT.weapons;
  return keys.map((key) => { const row = ROW_BY_ID[`gear:${key}`], stat = (kind === "tool" ? TOOL_SCALING : WEAPON_SCALING)[key];
    return { key, name: row.name, scales: SCALING_LABELS[stat] || "", style: String(row.hint || "").replace(/^[^:]*:\s*/, "").replace(/^./, (c) => c.toUpperCase()), goodWith: goodWith(row), does: doesText(row) }; });
}
export const startChoice = (kind, key) => ((kind === "tool" ? START_KIT.tools : START_KIT.weapons).includes(key) ? key : START_KIT.defaults[kind === "tool" ? "tool" : "weapon"]);
function startItem(save, slot, key) {
  const base = save.equipment?.[slot] || {}, prefix = slot === "primary" ? "primary-" : "secondary-";
  return { ...base, id: START_KIT.ids[key] || `${prefix}${key}`, name: ROW_BY_ID[`gear:${key}`].name, slot, property: START_KIT.property[key] || base.property, upgradeRank: 0 };
}
// Sets a new journey's start: the mode, start version 1 (the frame turn), the table version, the chosen weapon and tool, and in
// Exploration Aegis held and set in slot B. The seed must already be set (the frame and the first hunt read it). Returns the save.
export function startJourney(save, options = {}) {
  const p = ensureProgression(save), mode = options.mode === 0 ? 0 : options.mode === 1 ? 1 : START_KIT.defaults.mode;
  const weapon = startChoice("weapon", options.weapon), tool = startChoice("tool", options.tool);
  Object.assign(p, { mode, start: START_FRAME.version, table: PROGRESSION_TABLE_VERSION, kit: { weapon, tool } });
  save.equipment ||= {};
  if (weapon !== START_KIT.defaults.weapon) save.equipment.primary = startItem(save, "primary", weapon);
  if (tool !== START_KIT.defaults.tool) save.equipment.secondary = startItem(save, "secondary", tool);
  const A = START_KIT.aegis;
  if (A.modes.includes(mode)) {
    if (!p.kept.includes(A.id)) p.kept = [...p.kept, A.id];
    const ms = save.magicSkills; ensureSlots(save);
    if (!Object.values(ms.slots).includes(A.id)) { ms.slots[A.slot] = A.id; for (let i = 0; i < PRESETS; i++) if (ms.presets?.[i] && !Object.values(ms.presets[i]).includes(A.id)) ms.presets[i][A.slot] = A.id; }
  }
  // Phase 3: Exploration holds Cinder Dart from the start and the later starter spells by level, so a slot holding one not yet
  // open (freshSave's Ember Ring in slot A) takes Cinder Dart instead, and it is the readied spell.
  if (exploring(save)) {
    const ms = save.magicSkills, dart = START_KIT.dart, closed = (k) => typeof k === "string" && k.startsWith("spell:") && !spellOpen(save, k.slice(6));
    for (const slots of [ms.slots, ...(ms.presets || [])]) for (const q of Object.keys(slots || {})) if (["a", "b", "c", "d"].includes(q) && closed(slots[q])) slots[q] = Object.values(slots).includes(dart) ? null : dart;
    if (!spellOpen(save, save.equippedSpell)) save.equippedSpell = dart.slice(6);
  }
  // The Viewport's hunts, from the journey's own seed and frame: freshSave made them before the seed was set (so every journey
  // made in the creator had CINDER-VERGE-47's hunts). A new journey has touched none of them yet; the first hunt is turned.
  // Journeys from before keep the hunts they have.
  save.viewport = freshViewportState(save.seed, saveFrame(save));
  return save;
}
export { PROGRESSION_MODES };

// ================================================================ Phase 3: the core kit (design sections 2.5, 3.1-3.9 and 7 row 3)
// Exploration's gates are data in journey-start.ts (EXPLORATION) and are kept by the code that grants each thing: items.ts
// spellOpen (Ember Ring, Fire Burst and Grave Sun by level), constellation.ts learnAerialStep / capstoneOf / longQuickeningOn
// (Aerial Step a discipline at Aperture 6; Long Quickening the Motion capstone), constellation.ts awakenCheck (awakening from
// Infinite II), game.ts hatchMamaHere (the hatchling's mother from Infinite II). Weapons are never gated: the Iron Fists,
// Hammerfall and Great Sweep already drop from their own seeded stream in both modes (items.ts BRAWLER_LOOT), so no roll moves.
// What waits for a later phase (quests, milestones, threads, reliquaries, Viscera) stays open by today's rules meanwhile.
const LQ = "aerial-step:alt"; // Long Quickening: Classic's secondary form of the Aerial Step capstone, Exploration's Motion capstone
const LATTICE_GATE = Object.freeze({ tier: TRANSIT_LATTICE.openTier, listeners: TRANSIT_LATTICE.openListeners });
// The rows "Level-ups ahead" also names in Exploration, beside the disciplines and spells.
const AHEAD_V1 = Object.freeze([...Object.keys(EXPLORATION.gates), ...EXPLORATION.latticeFree]);
// A row's directed gate under Exploration: its EXPLORATION gate, Aerial Step's Aperture, the Lattice's opening, or today's.
export function gateV1(row) {
  if (!row) return null;
  if (row.id === "skill:aerial-step") return { aperture: EXPLORATION.aerialStep.aperture };
  if (EXPLORATION.gates[row.id]) return EXPLORATION.gates[row.id];
  if (EXPLORATION.latticeFree.includes(row.id)) return LATTICE_GATE;
  return row.v0.gate;
}
// A row's state under Exploration's rules (owned, open, rumoured or locked). Reads the save; never writes it.
export function stateV1(save, row) {
  if (!save || !row) return "locked";
  const s = save;
  if (WORLD_ROUTE_OF[row.id] || STORY_ROUTE_OF[row.id]) return worldState(s, row); // Phase 6: the milestone and reliquary abilities; Phase 7: the quest and thread ones
  if (row.id === "skill:aerial-step") return skillRank(s, "aerial-step") > 0 ? "owned" : apertureOf(s) >= EXPLORATION.aerialStep.aperture ? "open" : "locked";
  if (row.id === LQ) return hasNode(s, "aerial-step") ? "owned" : skillRank(s, "quickening") >= APERTURE_SKILLS.quickening.maxRank && s.constellation?.mods?.[BRANCHES.motion.mod.id] ? "open" : "locked";
  if (row.group === "spells") return spellOpen(s, row.own[1]) ? "owned" : "locked";
  if (row.own[0] === "field") return !latticeOpen(s) ? "locked" : EXPLORATION.latticeFree.includes(row.id) ? "owned" : "open"; // the three are the core kit's; the rest stay open as today until their routes are built
  const st = stateV0(s, row);
  if (EXPLORATION.gates[row.id]) return st !== "locked" ? st : explorationGateOpen(s, row.id) ? "open" : "locked"; // awakening, the hatchling: open once their band is reached
  return st;
}
// Exploration's words for the rows it changes: how each was earned, and Long Quickening as a capstone.
const V1_VIEW = Object.freeze({
  "skill:aerial-step": Object.freeze({ obtained: `Learned for a constellation point once Aperture reached ${EXPLORATION.aerialStep.aperture}.` }),
  [LQ]: Object.freeze({ controls: "Crown the Motion branch with it in Menu → Arcanum (Quickening mastered, Light Feet taken). Always on; nothing to press.", obtained: "Crowned the Motion branch for 2 points, once Quickening was mastered.", does: EXPLORATION.aerialStep.cap.text }),
  "awakened:awakening": Object.freeze({ obtained: "Awakened at Sela's forge, from Infinite II." }),
  "spell:aegis": Object.freeze({ obtained: "Held from the start of the journey." }), // Phase 4: the how-to page says where it came from
  ...Object.fromEntries(Object.entries(EXPLORATION.gates).filter(([, g]) => g.level != null).map(([id, g]) => [id, Object.freeze({ obtained: `Opened at level ${g.level}.` })])),
  ...Object.fromEntries(EXPLORATION.latticeFree.map((id) => [id, Object.freeze({ obtained: "Free when the Transit Lattice opened." })])),
});
export const viewV1 = (row) => (V1_VIEW[row?.id] ? Object.freeze({ ...row, ...V1_VIEW[row.id], ...(V1_VIEW[row.id].does ? { doesV1: V1_VIEW[row.id].does } : {}) }) : row);
// Every row's state as the journey's own rules read it (Exploration's or Classic's), with what it keeps.
export const ownershipV1 = (save) => Object.fromEntries(ROWS.map((r) => [r.id, stateV1(save, r)]));

// Adds `ids` to save.progression.kept (never removes); returns how many were new.
function keepAll(p, ids) {
  const have = new Set(p.kept); let added = 0;
  for (const id of ids) if (!have.has(id)) { have.add(id); added++; }
  p.kept = [...have].slice(0, PROGRESSION_RECORD.keptMax); return added;
}
// Leaving Exploration for Classic: Classic's gates open at once by themselves. The one thing only Exploration's rules gave is
// the Motion capstone read as Long Quickening: under Classic that slot is the Aerial Step capstone, so Aerial Step is granted
// (as Classic's capstone always grants it) and Long Quickening is kept, so both stay. Returns how many ids were newly kept.
function leaveExploration(save, p) {
  if (!hasNode(save, "aerial-step")) return 0;
  save.magicSkills ||= {}; save.magicSkills.learned ||= {};
  if (skillRank(save, "aerial-step") < 1) save.magicSkills.learned["aerial-step"] = 1;
  return keepAll(p, [LQ]);
}
// An Exploration journey from before Phase 3 (Release 1036, table 1) took Phase 2's start with today's rules. On its first load
// under Phase 3 it keeps everything today's rules have open at that moment (as a switch to Exploration does), then reads
// table 2. Nothing it had closes; Aerial Step and Long Quickening it gains. A Classic journey is never touched. Returns the
// number of ids kept, or 0.
// Phase 8: likewise a journey on Phase 7's table (EXPLORATION.storyTable) keeps, on its first load under table 5, those of the
// abilities Phase 8 withholds (its quests' and the Viscera forms) that today's rules have open at that moment.
// Phase 6: an Exploration journey on Phase 3's table (EXPLORATION.coreTable) keeps, on its first load under table 3, those of the
// milestone and reliquary abilities today's rules have open at that moment (learned forms, Lattice picks, Casting Wind once its
// discipline has a rank), and nothing else: the core kit's gates it already reads.
export function adoptExploration(save) {
  const raw = save?.progression;
  if (!raw || raw.mode !== 1 || Number(raw.table) >= EXPLORATION.table) return 0;
  const from = Number(raw.table) || 1, p = ensureProgression(save);
  const later = [...(from < EXPLORATION.worldTable ? Object.keys(WORLD_ROUTE_OF) : []), ...Object.keys(STORY_ROUTE_OF).filter((id) => STORY_SINCE[id] > from)]; // Phase 7: from table 3, only the b and d ones are new; Phase 8: from table 4, only its own
  const ids = from < EXPLORATION.coreTable ? switchKeeps(save) : later.filter((id) => ["owned", "open"].includes(stateV0(save, ROW_BY_ID[id])));
  const added = keepAll(p, ids);
  p.table = EXPLORATION.table;
  return added;
}

// ================================================================ Phase 4: hints and how-to pages (design sections 4A.2, 4A.3, 4A.5)
// A first-use hint is one short line, shown once per journey per subject (hints.ts schedules them; save.hints.seen keeps the
// subjects shown or passed over). Every hint is text from this file: an ability's own row (`row:<id>`, its `hint`, when it is
// first yours), a gate opening on Exploration (`gate:<id>`: a spell at its level, awakening and the hatchling at Infinite II),
// or one of HINT_SUBJECTS below (a status, the first constellation point, the first lead). `kind` "ability" hints show under
// Options → Hints "Only new abilities" too; "status" ones only with hints On; "banner" ones are a one-time event banner.
export const HINT_SUBJECTS = Object.freeze({
  "status:encumbered": Object.freeze({ kind: "status", text: "Encumbered: pull damage fills their meter; full, they hit softer and take more." }),
  "point:constellation": Object.freeze({ kind: "banner", title: "A CONSTELLATION POINT", text: "Spend it at Sela's lens: Menu → Arcanum.", ability: true }),
  "lead:first": Object.freeze({ kind: "banner", title: "A LEAD", text: "Hold the compass to follow it, or don't: leads keep." }),
  "quest:first": Object.freeze({ kind: "ability", ability: true, text: "A quest: the Journal's Quests say what and where. Point the compass here to follow it." }), // Phase 7
});
// Gates that open on Exploration with a line of their own (design 3.6, 3.9): the rows go from locked to open at Infinite II.
export const GATE_HINTS = Object.freeze({
  "awakened:awakening": "Sela: \"Something in your steel is asleep, not dead. Bring it to me.\"",
  "companion:hatchling": "Infinite II: a mother Triceratops waits at the Beast Hotel. She needs help.",
});
const levelGate = (row) => EXPLORATION.gates[row?.id]?.level;
// The subject ids a journey has right now (owned rows; Exploration's opened gates), from its own rules' states.
export function hintSubjectsHeld(save, states = ownership(save)) {
  const out = [], v1 = exploring(save);
  for (const r of ROWS) {
    const st = states[r.id];
    if (st === "owned" && r.hint) out.push(`row:${r.id}`);
    if (v1 && GATE_HINTS[r.id] && (st === "open" || st === "owned")) out.push(`gate:${r.id}`);
  }
  if (milestonesUnderWay(save).length) out.push("milestone:first"); // Phase 6 (4A.5): "Relays restored: 1 of 5. Something answers at 5."
  if (QUEST_IDS.some((id) => questOpen(save, id))) out.push("quest:first"); // Phase 7
  return out;
}
// A subject's hint: { id, kind, text, title?, howTo? } (howTo: the row id whose page the card's "How to" opens), or null.
export function hintFor(save, id) {
  if (id === "milestone:first") { const q = milestonesUnderWay(save)[0]; return q ? { id, kind: "ability", text: `${q.line}. Something answers at ${q.need.toLocaleString("en-US")}.` } : null; }
  if (HINT_SUBJECTS[id]) { const H = HINT_SUBJECTS[id]; return { id, kind: H.kind, text: H.text, ...(H.title ? { title: H.title } : {}), ...(H.ability ? { ability: true } : {}) }; }
  const [kind, ...rest] = String(id).split(":"), rowId = rest.join(":"), row = ROW_BY_ID[rowId];
  if (!row) return null;
  if (kind === "gate") return GATE_HINTS[rowId] ? { id, kind: "ability", text: GATE_HINTS[rowId], howTo: rowId } : null;
  if (kind !== "row" || !row.hint) return null;
  const lv = exploring(save) ? levelGate(row) : null, from = storySource(save, rowId); // 4A.5: a quest's or thread's gift names where it came from
  return { id, kind: "ability", text: lv ? `Level ${lv}: ${row.name} is yours. Set it in a slot in Menu → Arcanum.` : from ? `${row.name}, ${from}: ${row.hint.replace(/^[^:]*:\s*/, "")}` : row.hint, howTo: rowId };
}

// The how-to page of one ability (4A.3): what the compendium knows of it, as a page. Null for anything not yet known to the
// player (locked) or only rumoured, so a page never spoils what is still to be found.
export function howToPage(save, id) {
  const row0 = ROW_BY_ID[ROW_ALIASES[id] || id]; if (!row0) return null;
  const state = progressionState(save, row0); if (state === "locked" || state === "rumoured") return null;
  const row = worldView(save, exploring(save) ? viewV1(row0) : row0), h = howTo(row), group = GROUPS.find((g) => g.id === row.group);
  return { id: row.id, name: row.name, group: group?.title || "", state, hint: row.hint || "",
    sections: [["Controls", h.controls], ["What it does", h.does], ["Where it came from", state === "owned" ? h.obtained : `Not yet yours: ${openWhere(row, save)}.`]].filter(([, t]) => t) };
}

// ================================================================ Phase 6: milestones, the Reliquary and pity (design 2.2, 2.5 G3, 3, 6, 7 row 6)
// The rules are world-routes.ts; world-finds.ts grants. Exploration withholds exactly the milestone (c) and reliquary (R) abilities
// until earned or kept (worldWithheld): a milestone under way reads as open (its count line), a reliquary's stays unknown (hidden,
// X). Found (earned or kept), an ability is yours once it can be used: a form once its node is learned (before Infinite III too),
// a Lattice pick once the Lattice opens, Casting Wind once learned; until then it reads as open, with what it waits for.
function usable(save, row) {
  const [kind, a] = row.own;
  if (kind === "alt") return a === "quickening" ? skillRank(save, "quickening") > 0 : hasNode(save, a);
  if (kind === "field") return latticeOpen(save);
  if (kind === "node") return hasNode(save, a);
  if (kind === "spell") return spellOpen(save, a); // Phase 7: a quest's or thread's spell, once found, is set in a slot
  return false;
}
function worldState(save, row) {
  if (STORY_ROUTE_OF[row.id] && storyWithheld(save, row.id)) return storyState(save, row); // Phase 7
  if (worldWithheld(save, row.id)) { const m = MILESTONE_FOR[row.id]; return m && featCount(save, m.key) > 0 ? "open" : boughtRumour(save, row.id) ? "rumoured" : "locked"; } // Phase 8: a rumour bought with Viscera
  if (!earnedWorld(save, row.id) && !progressionKept(save, row.id)) return stateV0(save, row); // not withheld and not found (an old table): today's rules
  return usable(save, row) ? "owned" : "open";
}
// What an open milestone or reliquary ability waits for (the compendium's "Open to you: ..." and a how-to page's "Not yet yours").
function worldWhere(save, row) {
  if (STORY_ROUTE_OF[row.id] && storyWithheld(save, row.id)) return storyWhere(save, row); // Phase 7
  const m = MILESTONE_FOR[row.id];
  if (worldWithheld(save, row.id)) return m ? `a milestone: ${milestoneLine(m, featCount(save, m.key))}` : "at the bottom of something";
  const [kind] = row.own;
  if (kind === "alt") return "found; learn its node in Menu → Arcanum to use it";
  if (kind === "field") return "found; it waits for the Transit Lattice (Infinite III and a Listener felled)";
  if (kind === "spell") return "found; set it in a slot in Menu → Arcanum";
  return "found; learn it in Menu → Arcanum";
}
// How a milestone or a reliquary gave it (save.feats.earned), for the compendium and the how-to page.
export function worldObtained(save, id) {
  const e = save?.feats?.earned?.[id]; if (!e) return "";
  const m = MILESTONE_FOR[id], when = Number.isFinite(Number(e.at)) ? ` after ${Math.max(0, Number(e.at) / 3600).toFixed(1)} hours` : "";
  if (e.route === "c" && m) return `Earned by a milestone${when}: ${m.name}, ${m.need.toLocaleString("en-US")}.`;
  if (e.route === "b") { const Q = QUESTS[e.from]; return `Earned by a quest${when}: ${Q ? `${Q.title}, for ${Q.giverName}. ${Q.done}` : "a quest."}`; }
  if (e.route === "d") { const t = threadReward(save, e.from); return `Given at the end of ${t ? `${t.title}${when}. ${t.hook}` : `a thread${when}.`}`; }
  if (e.route === "V") return `Bought for ${Number(e.paid) || VISCERA_SHOP.forms[id] || 0} Divine Viscera${when}, at ${e.from === "forge" ? "Sela's forge" : "a smith's"}.`; // Phase 8
  return `Found in a ${RELIQUARY.name.toLowerCase()} at ${RELIQUARY.places[e.from] || "the bottom of something"}${when}.`;
}
const worldView = (save, row) => (row && earnedWorld(save, row.id) ? Object.freeze({ ...row, obtained: worldObtained(save, row.id) }) : row);

// ================================================================ Phase 7: quests (b) and thread rewards (d) (design 2.2, 2.8, 3, 5, 6, 7 row 7)
// The rules are quests.ts; quest-places.ts resolves places; world-finds.ts grants. Exploration withholds exactly the b and d
// abilities whose quest or thread is built (storyWithheld): a quest's reads as open while the quest is (its step), a hinted thread
// reward (H) as rumoured once its thread is begun ("a thread's ending"), a hidden one (X) stays unknown until it is yours.
export const STORY_RUMOUR = "a thread's ending";
const begun = (save, set) => set === "second" ? Array.isArray(save?.lore?.second?.trail) && save.lore.second.trail.length > 0 : Array.isArray(save?.lore?.threads?.[set]) && save.lore.threads[set].length > 0;
// Phase 8: a Viscera form reads as open once refinement is (past 1,000 sections: on sale at Sela's forge and every smith), and any
// withheld ability still unknown reads as rumoured once a rumour about it was bought (quests.ts boughtRumour).
const refining = (save) => save?.refinement?.unlocked === true;
function storyState(save, row) {
  const route = STORY_ROUTE_OF[row.id], rumour = boughtRumour(save, row.id) ? "rumoured" : "locked";
  if (route === "b") return questOpen(save, QUEST_FOR[row.id]) ? "open" : rumour;
  if (route === "V") return refining(save) ? "open" : rumour;
  const set = carrierOf(save, row.id);
  return STORY_SEEN[row.id] === "H" && set && begun(save, set) ? "rumoured" : rumour;
}
function storyWhere(save, row) {
  if (STORY_ROUTE_OF[row.id] === "d") return STORY_RUMOUR;
  if (STORY_ROUTE_OF[row.id] === "V") return `for ${VISCERA_SHOP.forms[row.id]} Divine Viscera at Sela's forge or any smith`;
  const id = QUEST_FOR[row.id], Q = QUESTS[id], step = questOpen(save, id) ? questStep(save, id) : null, who = Q.giver ? `for ${Q.giverName}` : "out on the far road";
  const gate = `${APERTURE_BANDS[Q.gate.tier]?.name || `tier ${Q.gate.tier}`}${Q.gate.far ? `, once you have stood ${Q.gate.far.toLocaleString("en-US")} sections out` : ""}`;
  return step ? `a quest ${who}: ${step.text.charAt(0).toLowerCase()}${step.text.slice(1).replace(/\.$/, "")}` : `a quest that opens at ${gate}`;
}
// "from the Clockmaker's Hours" / "from Hollis Dray's quest" for an ability a quest or a thread gave (save.feats.earned), else "".
function storySource(save, id) {
  const e = save?.feats?.earned?.[id]; if (!e || !["b", "d", "V"].includes(e.route) || e.dust) return "";
  if (e.route === "V") return "bought with Divine Viscera"; // Phase 8
  if (e.route === "b") { const Q = QUESTS[e.from]; return Q ? `from ${Q.giverName}'s quest` : ""; }
  const t = threadReward(save, e.from); return t ? `from ${t.title.replace(/^The /, "the ")}` : "";
}
