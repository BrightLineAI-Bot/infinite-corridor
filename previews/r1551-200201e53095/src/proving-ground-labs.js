import { ensureMoonbeam } from "./items.js?v=r1551-200201e53095";
import { MACHINE_HOMEWORLD, homeworldCentre, homeworldZone, wallSides } from "./machine-homeworld.js?v=r1551-200201e53095"; // version 35: the Machine Homeworld scenarios
import { ensureTreasureAnnexes, TREASURE_ANNEX, TURNING, EYE_WALL, turningField } from "./treasure-annex.js?v=r1551-200201e53095"; // the Treasure Annex Lab
import { RELIC_HUNTER, ensureRelicHunt, hunterLevel } from "./relic-hunter.js?v=r1551-200201e53095"; // the Relic Hunter lab scenarios (on the Standard Test Tile)
import { bloodBusBegin, ensureBloodBus } from "./blood-bus.js?v=r1551-200201e53095"; // the Blood Bus lab scenarios (on the Standard Test Tile)
import { bladeItem } from "./trephining-blade-find.js?v=r1551-200201e53095"; // the Bloodstorm scenario's Trephining Blade
import { breakerEnrage } from "./crown-breaker.js?v=r1551-200201e53095"; // the Crown's creatures lab scenarios (on the Standard Test Tile)
import { setWayfarerBody } from "./journey-start.js?v=r1551-200201e53095"; // the lab Wayfarer's body (?wayfarer=female)
import { stableMount, startRide, damagePersistentMount } from "./beast-mounts.js?v=r1551-200201e53095";
import { RECOVERY_CONTEXT } from './proving-ground-recovery.js?v=r1551-200201e53095';
import { ordinaryContactEnemy } from './actor-contact.js?v=r1551-200201e53095';
import { Game, footprintOpen, hasLineOfSight, skySummitLanding, generatePinnedDungeon } from "./game.js?v=r1551-200201e53095";
import { PENTAGON, pentagonPlan, pentagonVaultId } from "./pentagon.js?v=r1551-200201e53095"; // the Close View lab
import { PENTAGON_ARENA, pentagonArenaId } from "./pentagon-arena.js?v=r1551-200201e53095";
import { ensureCloseView, CLOSE_VIEW_HOOKS, CLOSE_VIEW_PLACES, closeViewThemeLivedIn } from "./close-view.js?v=r1551-200201e53095";
import { BUILDINGS, buildingHere } from "./great-buildings.js?v=r1551-200201e53095";
import { CLOSE_VIEW_ROOM_ROUTING, routingKeepAppearance, roomPaddingFootprint, applyRoomPadding, carveCloseViewCrawl } from "./close-view-room-routing.js?v=r1551-200201e53095";
import { sectionRegion, LANDSCAPE_VERSION, interiorTileLevel, interiorSurfaceHeight, elevationAt } from "./landscape.js?v=r1551-200201e53095";
import { BUILD, buildRefusal, setBuildKind, activeBuildKind } from "./building.js?v=r1551-200201e53095";
import { DIG, planDig } from "./digging.js?v=r1551-200201e53095";
import { freshSave, migrateSave, setCompassChoice } from "./types.js?v=r1551-200201e53095";
import { TRAINING_YARD, yardRefusal, yardSetup, yardName, lendYardAbility } from "./training-yard.js?v=r1551-200201e53095"; // progression Phase 5
import { generateRegion, generateDungeon, deepDungeonId, WAYGLASS_LATTICE_SIZE, wayglassLatticeAnchor } from "./world.js?v=r1551-200201e53095";
import { generateVariedDungeon, generateUnifiedDungeon, generateBespokeArena, ARENA_FAMILIES } from "./arenas.js?v=r1551-200201e53095";
import { DEEP_ARCHETYPE_IDS, deepV2Id, generateDeepV2Dungeon } from "./deep-dungeons.js?v=r1551-200201e53095";
import { applyDungeonDiscovery, dungeonDiscoveryReport, revealDungeonAt } from "./dungeon-framework.js?v=r1551-200201e53095";
import { createCombatant, CREATURE_FORMS, MELEE_PATTERNS } from "./combat.js?v=r1551-200201e53095";
import { VIEWPORT_CLOSED } from "./combat-visuals.js?v=r1551-200201e53095";
import { varyDungeonLayout } from "./dungeon-variation.js?v=r1551-200201e53095";
import { ELITE_DEFINITIONS } from "./elites.js?v=r1551-200201e53095";
import { PACK_KINDS, isPackKind, MONSTER_PACK } from "./monster-pack.js?v=r1551-200201e53095";
import { isAdventureKind, adventureSpawnSpot } from "./adventure-creatures.js?v=r1551-200201e53095"; // adventure creatures: the combat lab places them by habitat
import { LETHAL_KINDS } from "./landscape.js?v=r1551-200201e53095";
import { BIOMES, biomeFor } from "./landscape.js?v=r1551-200201e53095";
import { GLYPH_IDS, RESONANCES, GLYPHS, ensureGlyphState, normalizeSockets } from "./glyphs.js?v=r1551-200201e53095";
import { ECHO_IDS, ensureEchoState } from "./echoes.js?v=r1551-200201e53095";
import { ensureConstellation, learnRank, learnMod, chooseCap } from "./constellation.js?v=r1551-200201e53095";
import { generateExpeditionDungeon, LAYOUTS, UNDER_THEMES } from "./underlands.js?v=r1551-200201e53095";
import { placeRelayNode, ensureRelayNetwork } from "./relay-network.js?v=r1551-200201e53095";
import { generateItem, ITEM_TIERS, APERTURE_SKILLS, APERTURE_BANDS, SPELLS, compareItemStats, upgradeEquipment, learnApertureSkill, apertureBand, normalizeItemUpgrade, primaryProfile, rangedWeapon } from "./items.js?v=r1551-200201e53095";
import { ensureMech, setEmpowered, DRONE } from "./vehicle-gates.js?v=r1551-200201e53095";
import { ensureLattice } from "./transit-lattice.js?v=r1551-200201e53095";
import { ensureSlots, setSlot } from "./spell-slots.js?v=r1551-200201e53095";
import { fieldOn } from "./lattice-fields.js?v=r1551-200201e53095";
import { ensureNimbus, NIMBUS } from "./nimbus.js?v=r1551-200201e53095"; // the Nimbus's lab scenario (2026-12-19)
import { foundryCandidate, admittedFoundrySpawn, validateFoundryCandidate } from "./foundry.js?v=r1551-200201e53095";
import { AFFIXES, SHAMAN } from "./affixes.js?v=r1551-200201e53095";
import { addDungeonReciter, addDungeonElder } from "./travelers.js?v=r1551-200201e53095";
import { validActions } from "./interactions.js?v=r1551-200201e53095";
import { openQuest } from "./quest-places.js?v=r1551-200201e53095";
import { questState, stepCount } from "./quests.js?v=r1551-200201e53095";
import { ensureSeeds } from "./skylands.js?v=r1551-200201e53095";

export const DEFAULT_PROVING_SEED = "CINDER-VERGE-47";

const PG_UNSUPPORTED_ACTIONS = new Set(["trade", "upgrade", "attune"]);
function unsupportedLabInteraction(object, action) {
  if (PG_UNSUPPORTED_ACTIONS.has(action)) return "Use this action in the main game; its full controller is not available in the Proving Ground.";
  if (object.kind === "viewport" && action === "inspect") return "Viewport opens its hunt controller only in the main game.";
  return "";
}
export function describeLabInteraction(game, objectId = game?.interactionRequested) {
  const object = game?.map?.objects?.find((q) => q.id === objectId && game.reachOf(q) < 1.5);
  if (!object) return null;
  const actions = validActions(object, game.save);
  if (!actions.length) return null;
  return { game, map: game.map, area: game.areaStateId(), objectId: object.id, object,
    name: object.name || object.label || object.kind || object.id, lore: object.lore || object.line || "Choose an action.",
    actions: actions.map((id) => ({ id, label: id === "enter" ? "Enter" : id === "exit" ? "Leave" : id.replaceAll(/[-:]/g, " ").replace(/^./, (c) => c.toUpperCase()), unsupported: unsupportedLabInteraction(object, id) })) };
}
export function dispatchLabInteraction(token, action) {
  const game = token?.game, current = game?.map?.objects?.find((q) => q.id === token.objectId);
  if (!game || game.map !== token.map || game.areaStateId() !== token.area || current !== token.object || game.reachOf(current) >= 1.5) return { ok: false, stale: true, message: "That interaction is no longer available here." };
  const available = validActions(current, game.save);
  if (!available.includes(action)) return { ok: false, stale: true, message: "That action is no longer available." };
  const unsupported = unsupportedLabInteraction(current, action);
  if (unsupported) return { ok: false, unsupported: true, message: unsupported };
  const result = game.interact(action, current.id);
  for (const key of ["shopRequested", "smithyRequested", "kitchenRequested"]) if (game[key]) { game[key] = null; return { ...result, unsupported: true, message: "This main-game controller is not available in the Proving Ground." }; }
  return result;
}
export function createLabInteractionLifecycle({ resetInput, now, canResume }) {
  let generation = 0, pausedGame = null;
  return {
    begin(game) {
      if (!game || pausedGame || game.paused) return null;
      const id = ++generation;
      pausedGame = game;
      game.setPaused(true, Number.isFinite(game.lastUpdateNow) ? game.lastUpdateNow : now());
      resetInput();
      return id;
    },
    close(id = generation) {
      if (id !== generation || !pausedGame) return false;
      const game = pausedGame;
      pausedGame = null;
      resetInput();
      if (canResume()) game.setPaused(false, now());
      return true;
    },
    get generation() { return generation; },
    get active() { return !!pausedGame; },
  };
}
export function labInteractionClockReady(game, requestClock) {
  return requestClock === null || game.lastUpdateNow !== requestClock;
}

function roundTripScratch(save) { return migrateSave(JSON.parse(JSON.stringify(save))); }

export const LABORATORIES = [
  { id: "shelters", label: "Shelter & Building Gallery", status: "implemented", description: "Production shelters, displacement devices, and architectural districts." },
  { id: "ordinary-dungeon", label: "Ordinary Dungeon Lab", status: "implemented", description: "Production v4 deterministic exploration topology, discovery, ecology, traps, guardians, and traversal." },
  { id: "forge", label: "Glyph Forge Lab", status: "implemented", description: "Every glyph in the pouch, three-socket relic weapons and a line of practice foes; one scenario per Resonance comes pre-socketed." },
  { id: "underlands", label: "Underlands & Relay Lab", status: "implemented", description: "Generator v5 crossings: six layout grammars, eleven bespoke underground environments with their weather, and a relay node ready to answer." },
  { id: "deep-dungeon", label: "Legacy & Deep Dungeon Lab", status: "implemented", description: "Production deep-v2 archetypes, objectives, levels, shortcuts, and finales." },
  { id: "threefold", label: "Threefold Dungeon Lab", status: "implemented", description: "The production three-wing sealed expedition and its wardens." },
  { id: "landscape", label: "Landscape Pack", status: "implemented", description: "Nearest production overland section of each landscape biome: mountains with stair trails, dune seas, coasts, alien wilds and castles." },
  { id: "test-tile", label: "Standard Test Tile", status: "implemented", description: "One fixed overworld section with water, a chasm, raised blocks with stairs, a building and a dungeon door, for trying creatures and interactions." },
  { id: "combat", label: "Monster & Elite Combat Arena", status: "implemented", description: "Pick an environment and a creature, then press Start test." },
  { id: "combat-assets", label: "Combat Asset Lab", status: "implemented", description: "Close View production gallery for representative weapons, tools, spells, and monster forms in a generated interior." },
  { id: "moonbeam", label: "Moon Phase Weapon Lab", status: "implemented", description: "Isolated rapier, transformation, Moonbeam, counter and Guiding Moonlight scenarios using production controls." },
  { id: "greatbow", label: "Greatbow Weapon Lab", status: "implemented", description: "Isolated volleys, the marking arrow, rain of arrows, the full draw's great arrows with their burning trail, the awakened spirals and Predator's Eye, using production controls." },
  { id: "creature-assets", label: "Creature Asset Lab", status: "implemented", description: "Close View production roster, Foundry morphology, and decorated-variant witnesses in generated interior geometry." },
  { id: "triceratops-recovery", label: "Triceratops Recovery Lab", status: "implemented", description: "Scratch capture dispositions, riding injury, and Beast Hotel recovery for the Triceratops." },
  { id: "wayglass", label: "Wayglass, Checkpoint & Compass Lab", status: "implemented", description: "Production navigation, recovery, migration, Atlas, and dual-arrow fixtures." },
  { id: "environment", label: "Bespoke Environment & District Lab", status: "implemented", description: "Production districts, overworld landmarks, domains, and arena families." },
  { id: "hunts", label: "Hunt, Domain & Boss Arena Lab", status: "implemented", description: "Scratch Viewport lifecycle, creature, elite, and boss-arena fixtures." },
  { id: "inventory", label: "Inventory, Equipment & Reward Lab", status: "implemented", description: "Production item, tier, affix, capacity, vendor, and progression states." },
  { id: "magic", label: "Magic & Aperture Progression Lab", status: "implemented", description: "Aperture bands, learnable buffs, traversal safety, cooldowns, and renewal fixtures." },
  { id: "performance", label: "Performance & Stress Lab", status: "implemented", description: "Controlled production overworld and dungeon workload presets." },
  { id: "recovery", label: "Save, Death & Recovery Lab", status: "implemented", description: "Memory-only recovery fixtures and an explicit candidate-scoped natural Lantern checkpoint." },
  { id: "scenes", label: "Narrative Scene Lab", status: "implemented", description: "Consequence-free production scene-state and ritual fixtures." },
  { id: "records", label: "Atlas, Journal, Bestiary & Symbols Lab", status: "implemented", description: "Dense Atlas, death marker, codex grouping, symbols, and place records." },
  { id: "treasure-annex", label: "Treasure Annex Lab", status: "implemented", description: "A real ordinary crossing holding a treasure annex (pinned to hold one on the scratch save): sealed at its threshold, woken, or at its shrine, for each approach; and in Close View. And a turning crossing at each of its stages." },
  { id: "close-view", label: "Close View Lab (prototype)", status: "implemented", description: "A Pentagon floor, or a great building's, seen through Close View: the low third-person camera of interiors, on a scratch save with Close View on." },
];

const SHELTERS = [
  ["timber", "Timber shelter", DEFAULT_PROVING_SEED, 0, -1],
  ["masonry", "Masonry house", DEFAULT_PROVING_SEED, -2, -2],
  ["gatehouse", "Ruined gatehouse", DEFAULT_PROVING_SEED, 1, 1],
  ["cyber", "Cyber relay", DEFAULT_PROVING_SEED, 1, -4],
  ["alien", "Alien geometric shelter", DEFAULT_PROVING_SEED, 3, 2],
  ["biomechanical", "Biomechanical shelter", DEFAULT_PROVING_SEED, 2, -3],
  ["signaled-displacement", "Signaled displacement shelter", DEFAULT_PROVING_SEED, 3, -2],
  ["hidden-displacement", "Hidden displacement shelter", DEFAULT_PROVING_SEED, 3, 9],
  ["fortress-district", "Broken Citadel district", "architectural-texture", -7, -21],
  ["city-district", "Hollow Ward district", "architectural-texture", -18, -20],
  ["arcology-district", "Lumen Arcology district", "architectural-texture", 1, -20],
  ["cloister-district", "Thorn Cloister district", "architectural-texture", -7, -19],
].map(([id,label,seed,rx,ry])=>({id,label,seed,rx,ry}));

const ORDINARY = ["hollow", "cistern", "kiln"].map((id) => ({ id, label: `${id[0].toUpperCase()}${id.slice(1)} topology` }));
const FORGE = [{ id: "sandbox", label: "Sandbox: every glyph, empty sockets" }, { id: "echoes", label: "Echoes: every Creature Echo owned, none set" }, { id: "awakening", label: "Awakening-ready: Aperture 90, lumen dust, max-rank relics holding Wildfire" }, ...Object.entries(RESONANCES).map(([id, r]) => ({ id: `resonance-${id}`, label: `${r.name} (${GLYPHS[r.pair[0]].name} + ${GLYPHS[r.pair[1]].name})` }))];
const UNDERLANDS = [...LAYOUTS.map((id) => ({ id: `layout-${id}`, label: `${id[0].toUpperCase()}${id.slice(1)} layout` })), ...Object.entries(UNDER_THEMES).map(([id, t]) => ({ id: `theme-${id}`, label: `${t.name || id} environment` })), { id: "relay-node", label: "Relay node, guardian defeated" }];
const DEEP = [{id:"legacy-v1",label:"Legacy v1 Threefold expedition"},...DEEP_ARCHETYPE_IDS.map((id) => ({ id, label: `${id[0].toUpperCase()}${id.slice(1)} deep expedition` }))];
const CREATURES = [...Object.keys(CREATURE_FORMS).filter(id=>!MONSTER_PACK[id]?.prototypeOnly||MONSTER_PACK[id]?.adventureKin||MONSTER_PACK[id]?.duelistKin /* the adventure creatures (and the Gaunt) can be tried here */), ...Object.keys(ELITE_DEFINITIONS).filter((id)=>!Object.hasOwn(CREATURE_FORMS,id)),...Object.keys(MELEE_PATTERNS).map(id=>`pattern-${id}`),"pattern-elite-combination","pattern-wall-interruption","pattern-multiple-attackers",...PACK_KINDS.map(id=>`pack-boss-${id}`)].map((id)=>({id,label:id.replace(/([A-Z])/g," $1").replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())}));
// The Greatbow's lab (greatbow.ts): a line of practice foes down the lane (`pack` of them, spread across it) so volleys, the
// rain and the great arrows' trail and fire have something to strike; the second scenario awakened, the third with Predator's Eye.
const GREATBOW_ASSETS = [
  { id: "greatbow-draw", label: "Greatbow · volley and the three draws", primary: "Greatbow", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", pack: 3, echoPrimary: true },
  { id: "greatbow-awakened", label: "Greatbow · awakened spiral volley", primary: "Greatbow", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", pack: 3, awakened: true, echoPrimary: true },
  { id: "greatbow-predator", label: "Greatbow · Hunter's Mark and Predator's Eye", primary: "Greatbow", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", pack: 5, passive: "predators-eye", echoPrimary: true },
];
const MOONBEAM_ASSETS = [
  { id: "moonbeam-rapier", label: "Moon Phase · rapier and charge tiers", primary: "Moon Phase", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", moonbeam: "rapier", echoPrimary: true },
  { id: "moonbeam-transform", label: "Moon Phase · full moon transformation", primary: "Moon Phase", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", moonbeam: "transform", echoPrimary: true },
  { id: "moonbeam-moon-phase", label: "Moon Phase · ten-use Moonbeam", primary: "Moon Phase", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", moonbeam: "great", echoPrimary: true },
  { id: "moonbeam-counter", label: "Moon Phase · counter window and overhold", primary: "Moon Phase", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", moonbeam: "counter", passive: "rephrase" },
  { id: "moonbeam-rephrase", label: "Moon Phase · Guiding Moonlight", primary: "Moon Phase", tool: "Cloudfront", spell: "shadow-clone", foe: "ashling", moonbeam: "rapier", passive: "rephrase", echoPrimary: true },
];
const COMBAT_ASSETS = [
  { id: "blade-spark-ashling", label: "Salvage Blade + Spark Coil · Ashling", primary: "Salvage Blade", tool: "Spark Coil", spell: "ember-ring", foe: "ashling" },
  { id: "pike-spindle-hound", label: "Cinder Pike + Lumen Spindle · Ashen Hound", primary: "Cinder Pike", tool: "Lumen Spindle", spell: "cinder-dart", foe: "ashenHound" },
  { id: "cleaver-bombard-crawler", label: "Verge Cleaver + Rift Bombard · Glass Mite", primary: "Verge Cleaver", tool: "Rift Bombard", spell: "fire-burst", foe: "glassMite" },
  { id: "blade-bombard-pallid-crawler", label: "Salvage Blade + Rift Bombard · Pallid Crawler", primary: "Salvage Blade", tool: "Rift Bombard", spell: "grave-sun", foe: "pallidCrawler" },
  { id: "blade-hammerfall-brute", label: "Salvage Blade + Hammerfall/Golem · Root Brute", primary: "Salvage Blade", tool: "Hammerfall", spell: "aegis", foe: "rootBrute", passive: "corridor-golem" },
  { id: "cleaver-sweep-marshal", label: "Verge Cleaver + Great Sweep · Hollow Marshal", primary: "Verge Cleaver", tool: "Great Sweep", spell: "ember-ring", foe: "hollowMarshal" },
  { id: "cleaver-mirage-stalker", label: "Verge Cleaver + Mirage of Blades · Coil Stalker", primary: "Verge Cleaver", tool: "Great Sweep", spell: "shadow-boxing", foe: "coilStalker", passive: "nanoknives" },
  { id: "blade-orrery-sentinel", label: "Salvage Blade + Aether Orrery · Void Sentinel", primary: "Salvage Blade", tool: "Aether Orrery", spell: "gravity-well", foe: "voidSentinel" },
  { id: "pike-blunder-caster", label: "Cinder Pike + Blunderbuss · Mire Apostle", primary: "Cinder Pike", tool: "Blunderbuss", spell: "stillpoint", foe: "mireApostle" },
  { id: "blade-arc-wave-wisp", label: "Salvage Blade + Blunderbuss/Arc Wave · Cinder Wisp", primary: "Salvage Blade", tool: "Blunderbuss", spell: "fire-burst", foe: "cinderWisp", passive: "arc-wave" },
  { id: "fists-spindle-flying", label: "Iron Fists + Lumen Spindle · Veil Moth", primary: "Iron Fists", tool: "Lumen Spindle", spell: "orbit-volley", foe: "veilMoth" },
  { id: "pike-echo-inspection", label: "Quiet Echo inspection · Cinder Pike", primary: "Cinder Pike", tool: "Lumen Spindle", spell: "cinder-dart", foe: "ashling", echoPrimary: true },
  { id: "cleaver-echo-inspection", label: "Quiet Echo inspection · Verge Cleaver", primary: "Verge Cleaver", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", echoPrimary: true },
  { id: "salvage-echo-inspection", label: "Quiet Echo inspection · Salvage Blade", primary: "Salvage Blade", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", echoPrimary: true },
  ...Object.values(SPELLS).map((spell) => ({ id: `cast-spell-${spell.id}`, label: `Cast inspection · ${spell.name}`, primary: "Salvage Blade", tool: "Spark Coil", spell: spell.id, foe: "ashling", castInspection: { kind: "spell", id: spell.id }, ...(spell.primer ? { passive: "transpose" } : {}) /* Forestroke readies Transpose: it needs an art to arm */ })),
  ...Object.values(APERTURE_SKILLS).map((skill) => ({ id: `cast-skill-${skill.id}`, label: `Cast inspection · ${skill.name}`, primary: "Salvage Blade", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", castInspection: { kind: "skill", id: skill.id } })),
  { id: "blade-needle-ashling", label: "Salvage Blade + Needle Caster · Ashling", primary: "Salvage Blade", tool: "Needle Caster", spell: "ember-ring", foe: "ashling" },
  // The Nimbus (2026-12-19; nimbus.ts): found (as if at its cloud-rest) and set in the scratch save's Lattice, so she rides the cloud; run and dodge to see it.
  { id: "nimbus-ride", label: "The Nimbus · ride, run and dodge", primary: "Salvage Blade", tool: "Spark Coil", spell: "ember-ring", foe: "ashling", nimbus: true },
];
const CREATURE_ASSET_KINDS = ["ashling","ashenHound","rootBrute","coilStalker","hollowMarshal","glassMite","sparkWarden","cinderWisp","veilMoth","voidSentinel","weepingSaint","hangedChoir","graveLantern","pallidCrawler","mirrorShade","amalgam","gnawingMaw","cinderSeraph","lumenWraith","veilSpinner","riftLynx","sunderjaw","thunderhorn","siegeBeetle","gloomwisp","gloomgorge","latticeHunter","archiveBehemoth","riftGrazer"];
const FOUNDRY_BODIES = ["quadruped","floating","segmented","tentacled","geometric","biomechanical"];
const ORDINARY_ASSET_PALETTES={ashling:["#87503f","#342727","#b78a62"],glassMite:["#607c79","#283b3b","#aab7aa"],sparkWarden:["#6b6472","#35313d","#c09b58"],ashenHound:["#765244","#302724","#c18a63"],veilMoth:["#786887","#302c39","#b8a7cd"],rootBrute:["#667052","#303629","#a99a67"],coilStalker:["#47716d","#263a39","#87c0ad"],cinderWisp:["#a95d3c","#4b2923","#efb15d"],voidSentinel:["#645375","#282333","#b896cf"],hollowMarshal:["#78434a","#332429","#b99b68"]};
const ORDINARY_ASSET_ACTIONS={ashling:["lunge"],ashenHound:["zigzag"],rootBrute:["slam"],coilStalker:["ranged"],hollowMarshal:["longReach","lunge"],glassMite:["hop"],sparkWarden:["arc","straightBolt"],cinderWisp:["threeShotCone"],veilMoth:["instantStrike"],voidSentinel:["grenade","threeShotCone"]};
const CREATURE_ASSETS = [
  ...CREATURE_ASSET_KINDS.map((kind) => ({ id: kind, label: MONSTER_PACK[kind]?.name || kind.replace(/([A-Z])/g," $1").replace(/^./,c=>c.toUpperCase()), kind, source: ["gloomwisp","gloomgorge"].includes(kind) ? "haunt-pack" : ["latticeHunter","archiveBehemoth","riftGrazer"].includes(kind) ? "admitted-foundry" : MONSTER_PACK[kind] ? "monster-pack" : "ordinary" })),
  ...FOUNDRY_BODIES.map((body) => ({ id: `foundry-${body}`, label: `Foundry morphology: ${body}`, kind: "latticeHunter", source: "admitted-foundry", foundryBody: body })),
  { id: "spark-shaman-ward", label: "Decorated: Spark Warden shaman + warded rare", kind: "sparkWarden", source: "affix-scene", variant: "shaman-ward" },
  { id: "rare-drone-swarm", label: "Decorated: rare Void Sentinel + Drone Swarm", kind: "voidSentinel", source: "affix-scene", variant: "drone-swarm" },
  { id: "guardian-volcanic", label: "Decorated: guardian Thunderhorn + Volcanic", kind: "thunderhorn", source: "affix-scene", variant: "guardian-volcanic" },
  { id: "wayfarer-iron-fists", label: "Visible actor: Wayfarer with Iron Fists", source: "primary-equipment", actor: "player" },
  { id: "wayfarer-active-robot", label: "Visible actor: active robot", source: "toggleMech", actor: "player" },
  { id: "wayfarer-empowered-suit", label: "Visible actor: empowered power suit", source: "setEmpowered", actor: "player" },
  { id: "wayfarer-ember-form", label: "Visible actor: Ember Form", source: "activateApertureSkill", actor: "player" },
  { id: "corridor-golem", label: "Visible actor: Corridor Golem", source: "Hammerfall+corridor-golem", actor: "companion" },
  { id: "shadow-clone", label: "Visible actor: Shadow Clone", source: "castSpell", actor: "companion" },
  { id: "aether-orrery", label: "Visible actor: Aether Orrery orbital tool", source: "fireSecondary", actor: "tool" },
  { id: "dungeon-reciter", label: "Visible actor: dungeon Reciter", source: "addDungeonReciter", actor: "traveler" },
  { id: "elder-wanderer", label: "Visible actor: Elder Wanderer", source: "addDungeonElder", actor: "traveler" },
];
const TRICERATOPS_RECOVERY = [
  { id: "triceratops-hotel", label: "Triceratops · Beast Hotel recovery", kind: "triceratops", source: "monster-pack", hotel: true },
  { id: "triceratops-good", label: "Triceratops · Good", kind: "triceratops", source: "monster-pack", triceratopsDisposition: "good" },
  { id: "triceratops-silly", label: "Triceratops · Silly Goose", kind: "triceratops", source: "monster-pack", triceratopsDisposition: "silly" },
  { id: "triceratops-bad", label: "Triceratops · Bad", kind: "triceratops", source: "monster-pack", triceratopsDisposition: "bad" },
];
const WAYGLASS_SCENARIOS=["unactivated-wayglass","activated-wayglass","travel-pair","rest-point","activated-rest-point","broken-observatory","manual-waypoint","quest-guidance","hunt-guidance","dual-compass","death-marker","save-reconstruction","legacy-migration","drought-corpus"].map(id=>({id,label:id.replaceAll("-"," ").replace(/^./,c=>c.toUpperCase())}));
const ENVIRONMENTS=[...SHELTERS.filter(q=>q.id.endsWith("district")),...ARENA_FAMILIES.map(id=>({id:`arena-${id}`,label:`${id.replaceAll("-"," ")} arena`})),{id:"temporary-hunt-arena",label:"Temporary hunt arena"},{id:"persistent-arena",label:"Persistent arena entrance"},{id:"sentinel-domain",label:"Sentinel manufactory domain"},{id:"rootbound-domain",label:"Rootbound crown domain"}];
const HUNTS=["empty-viewport","tracking-hunt","located-hunt","completed-hunt","failed-hunt","elite-attributes","projectile-patterns","aggro-pursuit","guardian-boss","foundry-review","temporary-arena","persistent-arena"].map(id=>({id,label:id.replaceAll("-"," ").replace(/^./,c=>c.toUpperCase())}));
const INVENTORY=["comparison-arrows","mixed-comparison","empty-slot","weapon-upgrade","armor-upgrade","upgraded-equipment","insufficient-currency","insufficient-spheres","all-slots","tier-affixes","sorting-salvage","salvage-upgraded","ordinary-vendor","vela-stock","dungeon-broker","sold-stock","full-pack","progression-scaling"].map(id=>({id,label:id.replaceAll("-"," ").replace(/^./,c=>c.toUpperCase())}));
const MAGIC=[...Object.keys(APERTURE_SKILLS).flatMap(id=>Array.from({length:APERTURE_SKILLS[id].maxRank},(_,i)=>({id:`${id}-rank-${i+1}`,label:`${APERTURE_SKILLS[id].name} rank ${i+1}`}))),...['enlargement-wall','enlargement-reversion','speed-buff','extended-leap','aerial-water','aerial-pit','invalid-landing','buff-expiration','active-buff-save','band-dormant','band-stirring','band-open','band-resonant'].map(id=>({id,label:id.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())}))];
const SIMPLE={performance:["overworld-baseline","overworld-stress","dungeon-baseline","projectile-stress"],recovery:["natural-lantern-leap-reload","quest-token-recovery","active-rest-point","active-wayglass","overworld-death","dungeon-death","serialized","legacy-migration","corrupted-state"],scenes:["idle","exceptional-arrival","deep-resolution","relay-transformation","aperture-ritual","interrupted"],records:["dense-atlas","all-symbols","navigation-symbols","death-marker","dungeon-map","journal-features","bestiary-groups","elite-vocabulary","creature-image","place-records"]};

export function scenariosForLab(lab) {
  if (lab === "test-tile") return [{ id: "standard", label: "Standard test tile" }, ...RELIC_HUNTER_LAB, ...CROWN_LAB, ...BLOOD_BUS_LAB];
  if (lab === "shelters") return SHELTERS;
  if (lab === "ordinary-dungeon") return ORDINARY;
  if (lab === "forge") return FORGE;
  if (lab === "underlands") return UNDERLANDS;
  if (lab === "deep-dungeon") return DEEP;
  if (lab === "threefold") return [{ id: "threefold", label: "Threefold sealed expedition" }];
  if (lab === "landscape") return LANDSCAPE_SCENARIOS;
  if (lab === "combat") return CREATURES;
  if (lab === "moonbeam") return MOONBEAM_ASSETS;
  if (lab === "greatbow") return GREATBOW_ASSETS;
  if (lab === "combat-assets") return COMBAT_ASSETS;
  if (lab === "creature-assets") return CREATURE_ASSETS;
  if (lab === "triceratops-recovery") return TRICERATOPS_RECOVERY;
  if(lab==="wayglass")return WAYGLASS_SCENARIOS;
  if(lab==="environment")return ENVIRONMENTS;
  if(lab==="hunts")return HUNTS;
  if(lab==="inventory")return INVENTORY;
  if(lab==="magic")return MAGIC;
  if(lab==="close-view")return CLOSE_VIEW_LAB;
  if(lab==="treasure-annex")return TREASURE_ANNEX_LAB;
  if(SIMPLE[lab])return SIMPLE[lab].map(id=>({id,label:id.replaceAll("-"," ").replace(/^./,c=>c.toUpperCase())}));
  return [];
}

function scratchSave(seed) {
  const save = freshSave();
  save.name = "Proving Ground Wayfarer";
  save.seed = seed;
  save.checkpoints = {};
  save.explored = {};
  setWayfarerBody(save, LAB_BODY); // ?wayfarer=female tries the female Wayfarer in any lab (scratch only)
  return save;
}

// Close View lab (Tim, 2026-11-06): drops the Wayfarer at the entrance of a Pentagon floor (or a great building's first
// floor) with save.closeView on. The save is the lab's scratch save (scratchSave); nothing is read from or written to a
// production journey. The floor is generated by the production loader (Game.loadArea), exactly as play enters it.
const LAB_CV_PARAMS = typeof location !== "undefined" ? new URLSearchParams(location.search) : null; // read before the page rewrites its address
const LAB_CV_PRESET = LAB_CV_PARAMS?.get("cvPreset") || null;
const LAB_BODY = LAB_CV_PARAMS?.get("wayfarer") || null; // journey-start.ts WAYFARER_BODY: unknown values stay male
// release 793: ?cvQuality=low|balanced|full picks the lab's quality tier, ?cvGL=0 keeps the 2D view (to compare), ?cvControl=crescent the pan crescent
const LAB_CV_QUALITY = LAB_CV_PARAMS?.get("cvQuality") || null, LAB_CV_CONTROL = LAB_CV_PARAMS?.get("cvControl") || null;
if (LAB_CV_PARAMS?.get("cvGL") === "0") CLOSE_VIEW_HOOKS.gl = false;
const CLOSE_VIEW_LAB = [
  { id: "outer", label: "Pentagon: an outer-ring hall", pick: (P) => P.nodes.find((n) => n.floorKind === "hall") },
  { id: "cellar", label: "Pentagon: a cellar maze", pick: (P) => P.nodes.find((n) => n.floorKind === "cellar") },
  { id: "inner", label: "Pentagon: an inner-ring chamber", pick: (P) => P.nodes.find((n) => n.id.startsWith("i")) },
  { id: "heart", label: "Pentagon: the Heart", pick: (P) => P.nodes.find((n) => n.id === "h0") },
  { id: "vault", label: "Pentagon: the Regent's Vault", pick: (P) => P.nodes.find((n) => n.id === `h${P.nh - 1}`) },
  { id: "grand-hall", label: "Pentagon: a grand hall", pick: (P) => P.nodes.find((n) => n.hall && n.hall.type !== "pitGallery") || P.nodes.find((n) => n.hall) },
  { id: "pit-gallery", label: "Pentagon: a grand hall with a shaft", pick: (P) => P.nodes.find((n) => n.hall?.type === "pitGallery") || P.nodes.find((n) => n.hall) },
  { id: "terrain-pentagon", label: "Traversal: current Pentagon rooms and ramps", latestPentagon: true, pick: (P) => P.nodes.find((n) => (n.kind === "outer" || n.kind === "inner") && !n.hall) },
  { id: "cube-doors", label: "Wayfinding: Cube room maze", cubeDoors: true },
  { id: "building", label: "Great building: a keep's first floor" },
  { id: "hazards", label: "Great building: an upper floor's holes, with lava stamped in (Close View's pits and lava)" }, // release 793
  { id: "terrain-ramps", label: "Traversal: broad indoor ramps", buildingFeature: "ramp" },
  { id: "build-blocks-legacy", label: "Build practice: legacy keep · stone and wood", buildVersion: 2 },
  { id: "build-blocks-current", label: "Build practice: current keep · stone and wood", buildVersion: 4 },
  { id: "terrain-dig-return", label: "Traversal: excavation ramp return", buildingFeature: "dig-return" },
  { id: "platform-chain", label: "Traversal: jumping-block platform chain", buildingFeature: "platform" },
  { id: "indoor-drone", label: "Traversal: active drone among indoor heights", buildingFeature: "drone" },
  // release 794: one floor for each of Close View's themes (CLOSE_VIEW.themes); the Pentagon's are "outer" (a tomb) and "cellar" (a root cellar)
  { id: "keep", label: "Theme: a keep (cold dressed stone)", style: "keep", lived: false },
  { id: "lived-in", label: "Theme: a lived-in keep (a household of ghosts)", style: "keep", lived: true },
  { id: "hive", label: "Theme: an alien hive's Second Gallery (chitin and resin)", style: "hive", floor: 2 },
  { id: "arcology", label: "Theme: a ruined arcology (an old machine, failing)", style: "apartment" },
  { id: "routing-keep-baseline", label: "Routing comparison: enterable keep (current)", roomRouting: "keep", candidate: false },
  { id: "routing-keep-candidate", label: "Routing experiment: enterable keep (branched rooms)", roomRouting: "keep", candidate: true },
  { id: "routing-keep-biomechanical-baseline", label: "Routing comparison: ribbed keep site (current stone)", roomRouting: "keep", candidate: false, biomechanical: true },
  { id: "routing-keep-biomechanical-candidate", label: "Routing experiment: biomechanical Old Keep", roomRouting: "keep", candidate: true, biomechanical: true },
  { id: "routing-pentagon-baseline", label: "Routing comparison: Pentagon (current)", roomRouting: "pentagon", candidate: false },
  { id: "routing-pentagon-candidate", label: "Routing experiment: Pentagon (branched rooms)", roomRouting: "pentagon", candidate: true },
  { id: "routing-crawl-keep", label: "Routing experiment: keep crawl and drop", roomRouting: "keep", candidate: true, crawlSeed: "CRAWL26" },
  { id: "routing-crawl-pentagon", label: "Routing experiment: Pentagon crawl and drop", roomRouting: "pentagon", candidate: true, crawlSeed: "CRAWL1" },
  { id: "routing-adoption-new-keep", label: "Routing adoption: cross into a new standalone keep", routingAdoption: "keep" },
  { id: "routing-adoption-new-pentagon", label: "Routing adoption: cross into a new Pentagon", routingAdoption: "pentagon" },
  { id: "healing-drink", label: "Healing drink: Restorative Draught", drinkInspection: true, pick: (P) => P.nodes.find((n) => n.hall && n.hall.type !== "pitGallery") || P.nodes.find((n) => n.hall) },
  { id: "cache-pickup-supply", label: "Cache pickup: supply cache", cachePickup: "supplyCache", pick: (P) => P.nodes.find((n) => n.hall && n.hall.type !== "pitGallery") || P.nodes.find((n) => n.hall) },
  { id: "cache-pickup-weapon", label: "Cache pickup: weapon cache", cachePickup: "weaponCache", pick: (P) => P.nodes.find((n) => n.hall && n.hall.type !== "pitGallery") || P.nodes.find((n) => n.hall) },
  { id: "stillworks-void-walker", label: "Stillworks baseline · Void Walker", stillworks: true },
  { id: "chest-opening", label: "Chest opening: corridor chest", cachePickup: "chest", pick: (P) => P.nodes.find((n) => n.hall && n.hall.type !== "pitGallery") || P.nodes.find((n) => n.hall) },
  { id: "padding-keep-reference", label: "Room clearance: keep reference", roomRouting: "keep", candidate: true, roomPadding: "reference" },
  { id: "padding-keep-pilot", label: "Room clearance: keep widened edge", roomRouting: "keep", candidate: true, roomPadding: "pilot" },
  { id: "padding-pentagon-reference", label: "Room clearance: Pentagon reference", roomRouting: "pentagon", candidate: true, roomPadding: "reference" },
  { id: "padding-pentagon-pilot", label: "Room clearance: Pentagon widened edge", roomRouting: "pentagon", candidate: true, roomPadding: "pilot" },
  { id: "wayfarer-defeat", label: "Wayfarer defeat: Ashling encounter", reactionInspection: "defeat", pick: (P) => P.nodes.find((n) => n.hall && n.hall.type !== "pitGallery") || P.nodes.find((n) => n.hall) },
  { id: "wayfarer-hurt", label: "Wayfarer hurt: Ashling encounter", reactionInspection: "hurt", pick: (P) => P.nodes.find((n) => n.hall && n.hall.type !== "pitGallery") || P.nodes.find((n) => n.hall) },
];
// release 793: the lab's lava pool and a deep drop, stamped onto open floor near the entrance (scratch state only), so the
// GPU scene's lava and pits can be seen without hunting for a room maze's gallery
function stampHazards(map, entry) {
  const w = map.width, h = map.height || Math.floor(map.tiles.length / w), open = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && !map.tiles[y * w + x].blocked && !map.tiles[y * w + x].hole;
  const fits = (x, y, cw, ch, near) => { for (let j = -1; j <= ch; j++) for (let i = -1; i <= cw; i++) if (!open(x + i, y + j)) return false; return Math.abs(x - entry.x) + Math.abs(y - entry.y) > near; };
  const place = (cw, ch, near, make) => { for (let r = near; r < 14; r++) for (let y = entry.y - r; y <= entry.y + r; y++) for (let x = entry.x - r; x <= entry.x + r; x++) if (fits(x, y, cw, ch, near)) { for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const k = (y + j) * w + x + i; map.tiles[k] = { ...map.tiles[k], ...make(x + i, y + j) }; } return true; } return false; };
  place(3, 2, 2, () => ({ kind: "lava", environment: "lava", volcanic: true, blocked: false }));
  place(2, 2, 4, () => ({ kind: "floorHole", hole: true, blocked: false }));
}
export function findLabPentagon(seed, now = 0) {
  const probe = new Game(scratchSave(seed), now);
  for (let d = 0; d <= 160; d += PENTAGON.every) for (let cx = -d; cx <= d; cx += PENTAGON.every) for (let cy = -d; cy <= d; cy += PENTAGON.every) if ((Math.abs(cx) === d || Math.abs(cy) === d) && probe.pentagonHere(cx, cy)) return { cx, cy, V: probe.pentagonVersion(cx, cy) };
  return null;
}
function findLabBuilding(seed) {
  for (let d = BUILDINGS.minRing; d < 48; d++) for (let x = -d; x <= d; x++) for (const y of [d - Math.abs(x), Math.abs(x) - d]) { const b = buildingHere(seed, x, y, sectionRegion(seed, x, y, LANDSCAPE_VERSION)); if (b?.style === "keep") return { rx: x, ry: y, ...b }; }
  return null;
}
const DIG_RETURN_DIRS = [{ facing: "down", dx: 0, dy: 1 }, { facing: "up", dx: 0, dy: -1 }, { facing: "right", dx: 1, dy: 0 }, { facing: "left", dx: -1, dy: 0 }];
function digReturnCandidate(game, preferred = null) {
  const map = game.map, key = game.areaStateId(), tryAt = (x, y, dir) => {
    const source = map.tiles[y * map.width + x], target = map.tiles[(y + dir.dy) * map.width + x + dir.dx];
    if (!source || source.blocked || !source.slope || !source.rampDir || !target?.blocked) return null;
    const plan = planDig(map, x, y, dir.facing, key), edgeX = x + .5 + dir.dx * .5, edgeY = y + .5 + dir.dy * .5, edgeSupport = interiorTileLevel(source, edgeX, edgeY), oldWallHeight = Number.isFinite(target.elev) ? target.elev : 0;
    return plan.ok && edgeSupport - oldWallHeight >= 2 ? { source, target, plan, edgeSupport, oldWallHeight, dir } : null;
  };
  if (preferred) { const exact = tryAt(preferred.x, preferred.y, DIG_RETURN_DIRS.find((q) => q.facing === preferred.facing)); if (exact) return exact; }
  for (const source of map.tiles) if (source?.slope && source.rampDir) for (const dir of DIG_RETURN_DIRS) { const found = tryAt(source.x, source.y, dir); if (found) return found; }
  return null;
}
function stillworksWalkerFixture(spec, seed, now) {
  const site = findLabPentagon(seed, now);
  if (!site) throw new Error(`No Pentagon near the origin for seed ${seed}.`);
  const plan = pentagonPlan(seed, site.cx, site.cy, site.V);
  const save = scratchSave(seed);
  save.closeView = true;
  save.consequences.dungeons[`${plan.base}:f1`] = {
    pentFinale: PENTAGON.finale.version,
    pentArena: PENTAGON_ARENA.version,
    pentArenaBeast: "voidWalker",
  };
  const game = new Game(save, now);
  game.installSystems();
  save.session.activeDungeonId = pentagonVaultId(plan);
  save.session.dungeonReturn = { rx: site.cx, ry: site.cy, x: 16, y: 16 };
  game.loadArea("dungeon", false);
  const wall = game.map.objects.find((object) => object.kind === "pentFinaleWall");
  if (!wall) throw new Error("The Stillworks entrance is missing from the vault.");
  game.player.x = wall.x;
  game.player.y = wall.y + 1;
  const entered = game.interact("use", wall.id);
  if (!entered.ok || game.areaId() !== pentagonArenaId(plan.base)) {
    throw new Error("The vault wall did not lead to the Stillworks.");
  }
  const map = game.map;
  const walker = game.enemies.find(enemy => enemy.pentFinaleBeast === "voidWalker");
  if (!walker) throw new Error("The Stillworks did not load its pinned Void Walker.");
  const origin = { x: walker.x + .5, y: walker.y + .5 };
  const cover = map.stillworks.pillars || [];
  const probes = [];
  for (const pillar of cover) {
    const nearby = map.tiles.filter(tile => tile.kind === "stillFloor" &&
      Math.hypot(tile.x - pillar.x, tile.y - pillar.y) <= 4 &&
      Math.hypot(tile.x - walker.x, tile.y - walker.y) > 5 &&
      footprintOpen(map, map.width, tile.x, tile.y));
    const exposed = nearby.filter(tile => hasLineOfSight(origin, { x: tile.x + .5, y: tile.y + .7 }, map, map.width, true));
    const shadow = nearby.find(tile => !exposed.includes(tile) &&
      exposed.some(other => Math.hypot(other.x - tile.x, other.y - tile.y) <= 2));
    if (!shadow) continue;
    const clear = exposed.find(tile => Math.hypot(tile.x - shadow.x, tile.y - shadow.y) <= 2);
    probes.push({ id: "stillworks-cover", label: "Stillworks · behind cover", x: shadow.x, y: shadow.y });
    probes.push({ id: "stillworks-exposed", label: "Stillworks · exposed", x: clear.x, y: clear.y });
    break;
  }
  return { lab: "close-view", scenario: spec.id, label: spec.label, seed, variant: 0, production: true,
    primary: map.entry, save, game, stillworksMap: map, stillworksProbes: probes,
    diagnostics: { stillworks: { arenaVersion: map.pentArena, monoliths: map.objects.filter(object => object.kind === "stillMonolith").length,
      pillars: cover.length, coverProbes: probes } },
    developerHint: "Production Stillworks baseline. Approach the heart to wake the Void Walker. Compare the covered and exposed test positions." };
}

function closeViewFixture(scenario, seed, now) {
  const spec = CLOSE_VIEW_LAB.find((q) => q.id === scenario) || CLOSE_VIEW_LAB[0];
  if (spec.stillworks) return stillworksWalkerFixture(spec, seed, now);
  if (spec.routingAdoption) return routingAdoptionFixture(spec, now);
  if (spec.roomRouting) return roomRoutingFixture(spec, seed, now);
  let id, back;
  if(spec.cubeDoors){
    id=`labyrinth:${seed}:0:0:keep~r2:f2`;back={rx:0,ry:0,x:16,y:16};
  }
  else if (spec.style) { // release 794: a theme's floor, built from a great building's id near the keep the lab finds (scratch only)
    const b = findLabBuilding(seed); if (!b) throw new Error(`No keep near the origin for seed ${seed}.`); const floors = 3; let rx = b.rx;
    if (spec.style === "keep") for (let k = 0; k < 200 && closeViewThemeLivedIn(`building:${seed}:${rx}:${b.ry}:keep:${floors}`) !== spec.lived; k++) rx++; // a keep that is (or is not) lived in
    id = `building:${seed}:${rx}:${b.ry}:${spec.style}:${floors}:f${spec.floor || 1}`; back = { rx: b.rx, ry: b.ry, x: 16, y: 16 }; }
  else if (spec.id === "building" || spec.id === "hazards" || spec.buildingFeature || spec.buildVersion) { const b = findLabBuilding(seed); if (!b) throw new Error(`No keep near the origin for seed ${seed}.`); id = spec.buildingFeature === "dig-return" && seed === "DIG-AUDIT0" ? `building:${seed}:1:1:keep:4:f1` : `building:${seed}:${b.rx}:${b.ry}:keep:${b.floors}:f${spec.id === "hazards" ? Math.min(2, b.floors) : 1}`; back = spec.buildingFeature === "dig-return" && seed === "DIG-AUDIT0" ? { rx: 1, ry: 1, x: 16, y: 16 } : { rx: b.rx, ry: b.ry, x: 16, y: 16 }; }
  else { const c = findLabPentagon(seed, now); if (!c) throw new Error(`No Pentagon near the origin for seed ${seed}.`); const P = pentagonPlan(seed, c.cx, c.cy, spec.latestPentagon ? c.V : Math.min(c.V, 8)), q = spec.pick(P) || P.nodes[0]; id = `${P.base}:f${q.n + 1}`; back = { rx: c.cx, ry: c.cy, x: 16, y: 16 }; }
  const save = scratchSave(seed); save.closeView = true; if (LAB_CV_PRESET) save.closeViewPreset = LAB_CV_PRESET; if (LAB_CV_CONTROL) save.closeViewCamera = LAB_CV_CONTROL; ensureCloseView(save); // ?cvPreset=close|wide tries a camera preset
  if (id.startsWith("building:")) save.consequences.dungeons[id] = { interiorVersion: spec.buildVersion || (spec.buildingFeature ? BUILDINGS.interior.version : 2) };
  // The platform-chain lab keeps the interior terrain v1 chain (great-buildings.ts INTERIOR_TERRAIN): the same six-cell shape
  // journeys begun before still hold, on the deterministic floors its contact calibration was measured on. Version 2 only
  // refuses some placements; it lays no other shape.
  if (id.startsWith("building:") && spec.buildingFeature === "platform") save.consequences.dungeons[id].terrainVersion = 1;
  if (spec.buildingFeature === "drone") {
    save.farArray.gate = 5;
    save.mech = { built: true, active: true, mode: "drone", plate: 60, fuel: DRONE.carry, cooldown: 0, healCd: 0, rocketCd: 0 };
    ensureMech(save);
  }
  Object.assign(save.session, { area: "overworld", rx: back.rx, ry: back.ry, x: 16, y: 16 }); Object.assign(save.position, { area: "overworld", rx: back.rx, ry: back.ry, x: 16, y: 16 });
  const game = new Game(save, now); game.installSystems();
  save.session.activeDungeonId = id; save.session.dungeonReturn = back; game.loadArea("dungeon", false);
  if (spec.buildingFeature || spec.latestPentagon || spec.buildVersion || spec.cubeDoors) {
    const loadArea = game.loadArea.bind(game);
    game.loadArea = (area, capture = true) => {
      const result = loadArea(area, capture);
      if (area === "dungeon") game.enemies = [];
      return result;
    };
    game.enemies = [];
    game.respawnOff = true; // a quiet floor stays quiet: no building respawns (fractured.ts RESPAWN) in this lab
  }
  let entry = game.map.entry || { x: 4, y: 5 };
  if ((spec.id === "grand-hall" || spec.id === "pit-gallery") && game.map.hall) {
    const { tiles, width, height } = game.map;
    const candidates = spec.id === "pit-gallery" && tiles.some((t) => t.balcony)
      ? tiles.filter((t) => t.balcony && !t.blocked)
      : tiles.filter((t) => !t.blocked && !t.doorway);
    const distance = (t) => Math.hypot(t.x - width / 2, t.y - height / 2);
    entry = candidates.reduce((best, t) => !best || distance(t) < distance(best) ? t : best, null) || entry;
  }
  game.player.x = entry.x; game.player.y = entry.y; game.player.attackReadyAt = now;
  if(spec.cubeDoors||game.map.building?.pentagon)game.labFogTick();
  let traversal = null;
  let buildPractice = null;
  if (spec.buildVersion) {
    const lane = buildPracticeLane(game); entry = lane.start;
    Object.assign(game.player, { x: entry.x, y: entry.y, facing: lane.facing, lastMoveVector: { x: lane.dx, y: lane.dy } });
    save.lastAim = { x: lane.dx, y: lane.dy }; save.materials.wood = 100; save.materials.stone = 100;
    setBuildKind(save, "stone"); save.build.continuous = false;
    buildPractice = { version: spec.buildVersion, lane, materials: ["stone", "wood"], startStock: 100, maxRecords: BUILD.maxOut, lifetime: BUILD.life };
  }
  if (spec.buildingFeature === "ramp") {
    const ramp = game.map.tiles.find((tile) => tile.slope && tile.rampDir);
    if (ramp) {
      const low = ramp.rampDir === "east" ? { x: ramp.x - 1, y: ramp.y } : ramp.rampDir === "west" ? { x: ramp.x + 1, y: ramp.y } : ramp.rampDir === "south" ? { x: ramp.x, y: ramp.y - 1 } : { x: ramp.x, y: ramp.y + 1 };
      const tile = game.map.tiles[low.y * game.map.width + low.x];
      entry = tile && !tile.blocked && !tile.hole ? low : ramp;
      game.player.x = entry.x; game.player.y = entry.y;
      traversal = { feature: "ramp", found: true, ramp: { x: ramp.x, y: ramp.y, elev: ramp.elev, dir: ramp.rampDir } };
    } else traversal = { feature: "ramp", found: false, note: "This deterministic floor generated no ramp marker." };
  } else if (spec.buildingFeature === "dig-return") {
    const found = digReturnCandidate(game, seed === "DIG-AUDIT0" ? { x: 18, y: 25, facing: "down" } : null);
    if (found) {
      const { source, target, plan, edgeSupport, oldWallHeight, dir } = found; entry = { x: source.x, y: source.y }; Object.assign(game.player, { x: source.x, y: source.y, facing: dir.facing, lastMoveVector: { x: dir.dx, y: dir.dy } });
      save.digging.shovel = DIG.shovelUses; save.materials.wood = 3; save.materials.stone = 3;
      traversal = { feature: "dig-return", found: true, origin: { x: source.x, y: source.y }, target: { x: target.x, y: target.y }, facing: dir.facing, oldWallHeight, edgeSupport, plannedSurface: plan.surface, opened: !!target.tunnel, liveElevation: target.elev };
    } else traversal = { feature: "dig-return", found: false, note: "No production ramp edge beside diggable rock with a two-level historical drop was found on this deterministic floor." };
  } else if (spec.buildingFeature === "platform" || spec.buildingFeature === "drone") {
    const steps = game.map.tiles.filter((tile) => tile.interiorPlatform).sort((a, b) => a.elev - b.elev || a.y - b.y || a.x - b.x);
    const first = steps[0];
    if (first) {
      const beside = [[-1, 0], [0, -1], [0, 1], [1, 0]].map(([dx, dy]) => game.map.tiles[(first.y + dy) * game.map.width + first.x + dx]).find((tile) => tile && !tile.blocked && !tile.hole && !tile.interiorPlatform && (tile.elev || 0) <= (first.elev || 0));
      entry = beside || first;
      game.player.x = entry.x; game.player.y = entry.y;
      traversal = { feature: spec.buildingFeature, found: true, steps: steps.map((tile) => ({ x: tile.x, y: tile.y, elev: tile.elev, top: tile.platformTop === true })), droneActive: game.droneUp?.() === true };
    } else traversal = { feature: spec.buildingFeature, found: false, droneActive: game.droneUp?.() === true, note: "The optional platform chain could not be placed safely on this deterministic floor; the lab remains at the production entry." };
  } else if (spec.latestPentagon) {
    traversal = { feature: "pentagon-terrain", found: game.map.interiorTerrain?.version === 1, version: game.map.building?.V || null, size: [game.map.width, game.map.height] };
  }
  if (spec.id === "hazards") stampHazards(game.map, { x: Math.round(entry.x), y: Math.round(entry.y) });
  if (spec.buildingFeature === "ramp") game.message = "Close View ramp lab: walk across the broad stepped strip and compare the camera at each height.";
  else if (spec.buildingFeature === "dig-return") game.message = traversal?.found ? "Face the cut wall, Act to dig, walk across and back." : traversal?.note;
  else if (spec.buildingFeature === "platform") game.message = traversal?.found ? "Close View platform lab: jump onto the +1 and +2 blocks, then up to the 2×2 top." : traversal?.note;
  else if (spec.buildingFeature === "drone") game.message = traversal?.found ? "Close View drone lab: Jump, then press Jump again and hold to boost over the indoor platform chain." : traversal?.note;
  else if (spec.latestPentagon) game.message = "Close View Pentagon terrain lab: explore the current mixed rooms, side cells, broad corridors, and ramps.";
  else if (buildPractice) game.message = "Stone selected. Build raises the block ahead; tap it to stack. Jump onto one, then Jump from one to two. Choose Wood wall in the lab menu to compare. Reset same restores materials.";
  if (spec.drinkInspection) {
    entry = assetLane(game).player;
    game.player.x = entry.x;
    game.player.y = entry.y;
    game.enemies = [];
    game.player.hp = Math.ceil(save.maxHp * .45);
    save.potionChoice = "restorativeDraught";
    save.consumables.restorativeDraught = 1;
    game.message = "Use Potion to drink the Restorative Draught. Reset same restores health and supplies for another test.";
  }
  if(spec.cachePickup){
    const {player,dx,dy}=assetLane(game);
    entry=player;
    const facing=dx>0?"right":dx<0?"left":dy>0?"down":"up";
    Object.assign(game.player,{x:player.x,y:player.y,facing});
    save.lastAim={x:dx,y:dy};
    game.enemies=[];
    const x=player.x+dx,y=player.y+dy;
    // Clear competing Act targets only in this scratch room.
    game.map.objects=game.map.objects.filter(o=>Math.hypot(o.x-player.x,o.y-player.y)>=2);
    if(spec.cachePickup==="chest"){
      game.map.objects.push({id:"lab-chest-opening",kind:"chest",rewardSource:"chest",x,y,state:"closed",actions:["open"]});
      game.message="Use Act to open the nearby chest. Reset same restores it.";
    }else{
      game.map.objects.push({id:"lab-cache-pickup",kind:spec.cachePickup,supplyType:spec.cachePickup==="weaponCache"?"secondary":"restorativeDraught",x,y,state:"ready",actions:["collect"]});
      game.message="Use Act to collect the nearby cache. Reset same restores it.";
    }
  }
  if (spec.reactionInspection) {
    const { player, foe, dx, dy } = assetLane(game);
    entry = player;
    const facing = dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up";
    const fatal = spec.reactionInspection === "defeat";
    Object.assign(game.player, { x: player.x, y: player.y, facing, hp: fatal ? 1 : save.maxHp, invulnerableUntil: now });
    const ashling = createCombatant("ashling", foe.x, foe.y, false, []);
    ashling.id = `lab-wayfarer-${spec.reactionInspection}-ashling`;
    game.enemies = [ashling];
    game.deathBeat = VIEWPORT_CLOSED.fall;
    game.message = "Stand still and let the Ashling land a hit. Reset same restarts the encounter.";
  }
  if (LAB_CV_QUALITY) game.presentation = { ...(game.presentation || {}), effectiveQuality: LAB_CV_QUALITY }; game.sync();
  return { lab: "close-view", scenario: spec.id, label: spec.label, seed, variant: 0, save, game, production: true, primary: entry, closeView: true, ...(spec.buildingFeature === "dig-return" ? { developerHint: "Face cut wall, Act to dig, walk across and back." } : {}), ...(traversal ? { diagnostics: { traversal } } : {}), ...(buildPractice ? { buildPractice, developerHint: game.message, diagnostics: { buildPractice } } : {}) };
}

const ROUTING_ADOPTION_SITES = {
  keep: { start: { rx:-4, ry:-2 }, destination: { rx:-4, ry:-1 }, dy:1, door:{ x:17, y:10 } },
  pentagon: { start: { rx:-8, ry:18 }, destination: { rx:-8, ry:17 }, centre:{ cx:-8, cy:16 }, dy:-1, door:{ x:7, y:11 } },
};
function adoptionBoundaryStart(map, dy) {
  const edge = dy > 0 ? 31 : 0, inner = dy > 0 ? 30 : 1, candidates = map.tiles.filter((t) => t.y === edge && !t.blocked && !t.hole && !t.environment && !map.tiles[inner * 32 + t.x]?.blocked);
  const tile = candidates.sort((a,b) => Math.abs(a.x-16)-Math.abs(b.x-16) || a.x-b.x)[0];
  if (!tile) throw new Error("The routing-adoption start map has no ordinary open boundary passage.");
  return { x:tile.x, y:dy>0?30.6:.4, edge:{x:tile.x,y:tile.y}, direction:dy>0?"down":"up" };
}
function routingAdoptionReceipt(fixture) {
  const {game,save,adoptionSpec:S}=fixture, key=`${S.destination.rx},${S.destination.ry}`, B=game.map?.greatBuilding, P=game.map?.pentagon, I=game.area==="dungeon"?game.map?.building:null, candidate=I?.base||B?.base||P?.base||null, expected=S.family==="keep"?`building:${fixture.seed}:${S.destination.rx}:${S.destination.ry}:keep:`:`pentagon:${fixture.seed}:${S.centre.cx}:${S.centre.cy}`, base=candidate?.startsWith(expected)?candidate:null, f1=base?`${base}:f1`:null;
  return { phase:game.area==="dungeon"?"interior":game.rx===S.destination.rx&&game.ry===S.destination.ry?"destination":"start", current:{area:game.area,rx:game.rx,ry:game.ry,mapId:game.map?.id||null}, target:{family:S.family,destination:S.destination,centre:S.centre||null}, actual:{base,version:I?.V??I?.interiorVersion??P?.V??save.consequences?.dungeons?.[f1]?.interiorVersion??null,atlasPin:save.atlas?.[key]?.pentVersion??null,interiorPin:f1?save.consequences?.dungeons?.[f1]?.interiorVersion??null:null,roomPaddingPin:f1?save.consequences?.dungeons?.[f1]?.roomPaddingVersion??null:null,appearance:I?.appearance||B?.appearance||null,door:game.map?.objects?.find(o=>o.buildingDoor||o.pentagonDoor)?.id||null}, protectedRecord:structuredClone(save.consequences.dungeons[fixture.protectedKey]) };
}
function routingAdoptionFixture(spec, now) {
  const seed="ROUTING0", S={...ROUTING_ADOPTION_SITES[spec.routingAdoption],family:spec.routingAdoption}, save=scratchSave(seed);save.closeView=true;ensureCloseView(save);
  const protectedKey=`proving:routing-adoption:${S.family}`;save.consequences.dungeons[protectedKey]={generatorVersion:77,layoutVersion:66,futureCanary:{kept:true}};
  Object.assign(save.session,{area:"overworld",...S.start,x:16,y:16});Object.assign(save.position,{area:"overworld",...S.start,x:16,y:16});
  const game=new Game(save,now);game.installSystems();game.rx=S.start.rx;game.ry=S.start.ry;game.loadArea("overworld",false);const primary=adoptionBoundaryStart(game.map,S.dy);Object.assign(game.player,{x:primary.x,y:primary.y});game.message=`Walk ${primary.direction} through the open section passage. The destination is generated only by the ordinary crossing.`;game.sync();
  const fixture={lab:"close-view",scenario:spec.id,label:spec.label,seed,variant:0,save,game,production:true,primary,closeView:true,developerHint:game.message,adoptionSpec:S,protectedKey,diagnostics:{routingAdoption:null}};fixture.diagnostics.routingAdoption=routingAdoptionReceipt(fixture);return fixture;
}

function buildPracticeLane(game) {
  const map = game.map, w = map.width, at = (x, y) => x >= 0 && y >= 0 && x < w ? map.tiles[y * w + x] : null;
  const starts = map.tiles.slice().sort((a, b) => Math.hypot(a.x - w / 2, a.y - map.height / 2) - Math.hypot(b.x - w / 2, b.y - map.height / 2) || a.y - b.y || a.x - b.x);
  for (const start of starts) for (const dir of DIG_RETURN_DIRS) {
    let fits = true;
    for (let step = 0; step < 4 && fits; step++) for (let side = 0; side < 2; side++) {
      const x = start.x + dir.dx * step - dir.dy * side, y = start.y + dir.dy * step + dir.dx * side, t = at(x, y);
      if (!t || t.hole || t.doorway || t.perch || buildRefusal(map, x, y, "stone", false) || (t.elev || 0) !== (start.elev || 0)
        || map.objects.some(o => Math.hypot(o.x - x, o.y - y) < 1.5)) { fits = false; break; }
    }
    if (fits) return { start: { x: start.x, y: start.y }, dx: dir.dx, dy: dir.dy, facing: dir.facing,
      one: { x: start.x + dir.dx, y: start.y + dir.dy }, two: { x: start.x + 2 * dir.dx, y: start.y + 2 * dir.dy } };
  }
  throw new Error("This floor has no clear level build-practice lane. Try another seed; its generated terrain was not changed.");
}
export function selectLabBuildMaterial(fixture, kind) {
  if (!fixture?.buildPractice || !fixture.buildPractice.materials.includes(kind)) return false;
  setBuildKind(fixture.game.save, kind); fixture.game.save.build.continuous = false; return true;
}

function roomPaddingWitness(game, mode) {
  const map = game.map;
  // World caches are laid after production plans its padding (game.ts loadArea), so the witness leaves them out as production does.
  const reserved = [map.entry, map.exit, ...map.objects.filter((o) => o.kind !== "worldCache" && o.kind !== "cacheLever"), ...map.enemySpawns, ...game.enemies, ...(map.wallGlints || [])];
  const footprint = roomPaddingFootprint(map, reserved);
  if (!footprint) return { mode, found: false };
  if (mode === "pilot") applyRoomPadding(map, footprint);
  const { cells, approach, direction } = footprint;
  return { mode, found: true, cells, approach, direction };
}

// Real exterior doors and production interactions on a fresh scratch save.
// The experimental Pentagon selector belongs only to this Game instance and site.
function roomRoutingFixture(spec, seed, now) {
  if (spec.crawlSeed && seed === DEFAULT_PROVING_SEED) seed = spec.crawlSeed;
  const save = scratchSave(seed); save.closeView = true;
  if (LAB_CV_PRESET) save.closeViewPreset = LAB_CV_PRESET;
  if (LAB_CV_CONTROL) save.closeViewCamera = LAB_CV_CONTROL;
  ensureCloseView(save);
  const game = new Game(save, now); game.installSystems();
  let door = null, site = null;
  const version = spec.roomRouting === "keep" ? (spec.candidate ? CLOSE_VIEW_ROOM_ROUTING.keepVersion : 4) : (spec.candidate ? CLOSE_VIEW_ROOM_ROUTING.pentagonVersion : 9);
  if (spec.roomRouting === "pentagon") {
    site = findLabPentagon(seed, now);
    if (!site) throw new Error(`No Pentagon near the origin for seed ${seed}.`);
    const selectVersion = game.pentagonVersion.bind(game);
    game.pentagonVersion = (cx, cy) => cx === site.cx && cy === site.cy ? version : selectVersion(cx, cy);
    const plan = pentagonPlan(seed, site.cx, site.cy, version);
    const entrance = plan.world.find((w) => !w.toGate && !w.sigil && !w.exterior && !w.balcony && !w.sealed && !w.gate && plan.nodes.some((n) => n.id === w.node && n.kind === "outer" && !n.hall));
    if (!entrance) throw new Error(`No ordinary outer Pentagon entrance for seed ${seed}.`);
    game.rx = site.cx - 1 + Math.floor(entrance.door.gx / 32); game.ry = site.cy - 1 + Math.floor(entrance.door.gy / 32);
    game.loadArea("overworld", false);
    door = game.map.objects.find((o) => o.id === `pent-${entrance.key}`);
  } else {
    // At most 24 actual section loads; rejected sites (a larger structure occupying the site,
    // or no legal footprint) are skipped identically in the baseline and candidate.
    let probes = 0;
    search: for (let d = BUILDINGS.minRing; d < 48; d++) for (let x = -d; x <= d; x++) for (const y of [d - Math.abs(x), Math.abs(x) - d]) {
      if (buildingHere(seed, x, y, sectionRegion(seed, x, y, LANDSCAPE_VERSION))?.style !== "keep") continue;
      game.rx = x; game.ry = y; game.loadArea("overworld", false); probes++;
      door = game.map.objects.find((o) => o.kind === "dungeon" && o.buildingDoor && !o.roofHatch && !o.enterAt && /^building:.*:keep:/.test(o.dungeonId || ""));
      if (door && (!spec.biomechanical || routingKeepAppearance(door.dungeonId.replace(/:f\d+$/,""), CLOSE_VIEW_ROOM_ROUTING.keepVersion))) { site = { rx: x, ry: y }; break search; }
      door = null;
      if (probes >= 24) break search;
    }
  }
  if (!door) throw new Error(`No usable ${spec.roomRouting} entrance for seed ${seed}.`);
  if (spec.roomRouting === "keep") save.consequences.dungeons[door.dungeonId] = { interiorVersion: version };
  else {
    // The matched experiments compare the routed base with their own scratch
    // projection. The separate adoption fixture exercises the real site pin.
    const history = save.consequences.dungeons[`${game.map.pentagon.base}:f1`];
    if (history) delete history.roomPaddingVersion;
  }
  const keepBase = spec.roomRouting === "keep" ? door.dungeonId.replace(/:f\d+$/, "") : null;
  const appearance = spec.candidate && keepBase ? routingKeepAppearance(keepBase, version) : null;
  if (appearance) {
    // Scratch-site visual metadata only. Reapplied after every exterior/roof reconstruction;
    // no production history attachment, tile mutation, storage or prototype override.
    const load=game.loadArea.bind(game), tag=()=>{ if(game.map?.greatBuilding?.base===keepBase) {
      game.map.greatBuilding.appearance={...appearance};
      const exterior=game.map.objects.find(o=>o.kind==="greatBuilding"&&o.id===game.map.greatBuilding.id);
      if(exterior)exterior.appearance={...appearance};
    }};
    game.loadArea=(...args)=>{const result=load(...args);tag();return result;};tag();
  }
  const entranceId = door.id, outside = { rx: game.rx, ry: game.ry, x: door.x, y: door.y };
  // Keep guardian/trial actors: removing them would bypass the progression this lab measures.
  // Pausing is available through the ordinary lab controls; this fixture grants no keys or kills.
  game.player.x = door.x; game.player.y = door.y;
  const entered = game.interact("enter", door.id);
  if (!entered.ok) throw new Error(`Routing fixture entrance failed: ${entered.message}`);
  const entry = { x: game.player.x, y: game.player.y };
  const roomPadding = spec.roomPadding ? roomPaddingWitness(game, spec.roomPadding) : null;
  const crawlMap = game.map;
  const crawl = spec.crawlSeed ? carveCloseViewCrawl(crawlMap, crawlMap.id, [crawlMap.entry, crawlMap.exit,
    ...crawlMap.objects, ...crawlMap.enemySpawns, ...game.enemies, ...(crawlMap.wallGlints || []), ...(crawlMap.murals || [])]) : null;
  if (crawl) crawlMap.closeViewCrawl = crawl;
  if (LAB_CV_QUALITY) game.presentation = { ...(game.presentation || {}), effectiveQuality: LAB_CV_QUALITY };
  game.message = spec.candidate ? "Explore the compact rooms and side ladders. The roof and courts use the ordinary outdoor view." : "Explore the current rooms and stairs. The roof and courts use the ordinary outdoor view.";
  game.sync();
  return { lab: "close-view", scenario: spec.id, label: spec.label, seed, variant: 0, save, game, production: true, primary: entry, closeView: true,
    ...(roomPadding ? { roomPadding, roomPaddingMap: game.map, developerHint: roomPadding.found
      ? "Teleport to Room clearance approach, then walk and orbit near the selected edge. Reset same restores the starting comparison."
      : "This entrance floor has no eligible room edge. Try another seed." } : {}),
    ...(spec.crawlSeed ? { crawl, crawlMap, developerHint: crawl
      ? "Teleport to Crawl approach, then walk the sloped side passage and drop to the far landing. There is a longer walk back."
      : "This floor has no eligible wall between two safe landings. Try the default seed for this scenario." } : {}),
    diagnostics: { ...(spec.crawlSeed ? { crawl: crawl ?? { found: false } } : {}), routing: { experiment: spec.candidate, family: spec.roomRouting, version, base:game.map.building.base, experimentRevision:CLOSE_VIEW_ROOM_ROUTING.revision, appearance, site, entranceId, outside, scratchOnly: true, productionExportSupported: false, selectorScope: spec.roomRouting === "pentagon" ? "this fixture and Pentagon site only" : null } } };
}

// Explicit scratch reconstruction only; never a production import/export path.
export function restoreRoomRoutingFixture(fixture, snapshot, now = 0) {
  if (fixture?.roomPadding) throw new Error("Room clearance comparisons restart from their scratch scenario.");
  const routing=fixture?.diagnostics?.routing;
  if(!routing?.scratchOnly || snapshot?.seed!==fixture.seed || snapshot?.session?.area!=="dungeon") throw new Error("Routing scratch resume requires the same seed and an interior snapshot.");
  const active=String(snapshot.session.activeDungeonId||"");
  if(!active.startsWith(`${routing.base}:f`))throw new Error("Routing snapshot belongs to another site.");
  if(routing.family === "keep" && (snapshot.consequences?.dungeons?.[`${routing.base}:f1`]?.interiorVersion ?? snapshot.consequences?.dungeons?.[active]?.interiorVersion) !== routing.version)
    throw new Error("Routing snapshot has another interior revision.");
  const game=new Game(migrateSave(structuredClone(snapshot)),now);game.installSystems();
  if(routing.family==="pentagon") { const select=game.pentagonVersion.bind(game);game.pentagonVersion=(cx,cy)=>cx===routing.site.cx&&cy===routing.site.cy?routing.version:select(cx,cy); }
  if(routing.appearance) {
    const base=game.map.building.base,load=game.loadArea.bind(game);
    game.loadArea=(...args)=>{const result=load(...args);if(game.map?.greatBuilding?.base===base){game.map.greatBuilding.appearance={...routing.appearance};const exterior=game.map.objects.find(o=>o.kind==="greatBuilding"&&o.id===game.map.greatBuilding.id);if(exterior)exterior.appearance={...routing.appearance};}return result;};
  }
  return {...fixture,game,save:game.save,primary:{x:game.player.x,y:game.player.y},diagnostics:{...fixture.diagnostics,routing:{...routing,reconstructed:true}}};
}

function combatAssetGear(slot, name) {
  if (slot === "primary") {
    if (name === "Greatbow") return normalizeItemUpgrade(normalizeSockets({ id: "primary-greatbow", name, slot, power: 12, property: "heft", tier: "relic", affixes: [] }));
    const id = name === "Moon Phase" ? "primary-moonbeam" : name === "Salvage Blade" ? "salvage-blade" : name === "Cinder Pike" ? "primary-cinder-pike" : name === "Iron Fists" ? "primary-iron-fists" : "primary-verge-cleaver";
    return normalizeItemUpgrade(normalizeSockets({ id, name, slot, power: 12, property: name === "Iron Fists" ? "brawler" : "impact", tier: "relic", affixes: [] }));
  }
  if (name === "Blunderbuss") return normalizeItemUpgrade(normalizeSockets({ id: "secondary-needle-caster", name: "Needle Caster", slot, basePower: 6, power: 12, upgradeRank: 6, property: "quick", tier: "relic", affixes: [] }));
  const id = name === "Spark Coil" ? "spark-coil" : `secondary-${name.toLowerCase().replaceAll(" ", "-")}`;
  return normalizeItemUpgrade(normalizeSockets({ id, name, slot, power: 12, property: name === "Aether Orrery" ? "orrery" : "focus", tier: "relic", affixes: [] }));
}

function assetLane(game) {
  const map=game.map,at=new Map(map.tiles.map((tile)=>[`${tile.x},${tile.y}`,tile])),clear=(tile)=>tile&&!tile.blocked&&!tile.hole&&!tile.environment&&!tile.doorway;
  const roomy=(tile)=>clear(tile)&&[[-1,0],[1,0],[0,-1],[0,1]].every(([dx,dy])=>clear(at.get(`${tile.x+dx},${tile.y+dy}`))&&(at.get(`${tile.x+dx},${tile.y+dy}`).elev||0)===(tile.elev||0));
  for(const player of map.tiles.filter(roomy).sort((a,b)=>Math.hypot(a.x-map.width/2,a.y-map.height/2)-Math.hypot(b.x-map.width/2,b.y-map.height/2)||a.y-b.y||a.x-b.x))for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const foe=at.get(`${player.x+dx*5},${player.y+dy*5}`);if(roomy(foe)&&(foe.elev||0)===(player.elev||0)&&Array.from({length:4},(_,i)=>at.get(`${player.x+dx*(i+1)},${player.y+dy*(i+1)}`)).every((tile)=>clear(tile)&&(tile.elev||0)===(player.elev||0)))return{player,foe,dx,dy,at,clear}}
  throw new Error(`Asset laboratory could not find an unobstructed same-height lane in ${map.id}.`);
}

// A generated Close View room is retained byte-for-byte. This only chooses two already-clear, same-height points in it,
// then equips and spawns through the production item/spell/enemy paths so the gallery exercises the real combat assets.
function combatAssetFixture(scenario, seed, now, moonbeamLab = false) {
  const bowLab = moonbeamLab === "greatbow", candidates = bowLab ? GREATBOW_ASSETS : moonbeamLab ? MOONBEAM_ASSETS : COMBAT_ASSETS;
  const spec = candidates.find((q) => q.id === scenario) || candidates[0], fixture = closeViewFixture("grand-hall", seed, now), { game, save } = fixture, map = game.map;
  const placement=assetLane(game);
  save.equipment.primary = combatAssetGear("primary", spec.primary);
  if (spec.moonbeam) { const M = ensureMoonbeam(save); M.gauge = spec.moonbeam === "transform" ? 100 : 0; M.uses = spec.moonbeam === "great" ? 10 : 0; save.equipment.primary.property = "lunar"; save.equipment.primary.awakened = { resonance: "afterimage" }; }
  if (spec.awakened) save.equipment.primary.awakened = { resonance: "afterimage" };
  if (spec.echoPrimary) { save.equipment.primary.glyphs[0] = "echo"; save.glyphCodex.glyphs.echo = true; }
  save.equipment.secondary = combatAssetGear("secondary", spec.tool);
  save.perception.aperture = APERTURE_BANDS[13].threshold;
  save.farArray.listeners = Math.max(1, Number(save.farArray.listeners) || 0);
  save.equippedSpell = spec.spell;
  save.magicSkills.slots = { a: `spell:${spec.spell}`, b: spec.spell === "ember-ring" ? "spell:cinder-dart" : "spell:ember-ring" };
  ensureSlots(save);
  if (spec.castInspection?.kind === "skill") {
    ensureConstellation(save);
    if (spec.castInspection.id === "aerial-step") {
      for (let rank = 0; rank < APERTURE_SKILLS.quickening.maxRank; rank++) {
        const learned = learnRank(save, "motion"); if (!learned.ok) throw new Error(learned.message);
      }
      const modified = learnMod(save, "motion"); if (!modified.ok) throw new Error(modified.message);
      const crowned = chooseCap(save, "motion", "aerial-step"); if (!crowned.ok) throw new Error(crowned.message);
    } else {
      const learned = learnApertureSkill(save, spec.castInspection.id); if (!learned.ok) throw new Error(learned.message);
    }
  }
  if (spec.castInspection) {
    const slotted = setSlot(save, "a", `${spec.castInspection.kind}:${spec.castInspection.id}`);
    if (!slotted.ok) throw new Error(slotted.message);
  }
  ensureLattice(save);
  save.lattice.passives = spec.passive ? [`field:${spec.passive}`] : [];
  { const n = ensureNimbus(save); n.owned = spec.nimbus === true; n.handed = n.owned; if (n.owned) save.lattice.passives = [NIMBUS.key]; } // the Nimbus: found and set in the (open) Lattice, only in its own scenario (scratch save)
  Object.assign(game.player, { x: placement.player.x, y: placement.player.y, facing: placement.dx < 0 ? "left" : placement.dx > 0 ? "right" : placement.dy < 0 ? "up" : "down" });
  save.lastAim = { x: placement.dx, y: placement.dy };
  game.enemies = [game.createEnemyFromSpawn({ id: `proving:combat-assets:${spec.id}`, kind: spec.foe, x: placement.foe.x, y: placement.foe.y }, "dungeon")];
  // A pack: more of the same foe beside the first, across the lane (the lane is clear one tile either side of it), then behind.
  for (let i = 1; i < (spec.pack || 1); i++) { const across = i % 2 ? 1 : -1, row = Math.ceil(i / 2), side = row <= 1 ? across * .9 : across * .6, back = row <= 1 ? 0 : 1.2;
    game.enemies.push(game.createEnemyFromSpawn({ id: `proving:combat-assets:${spec.id}:${i}`, kind: spec.foe, x: placement.foe.x - placement.dy * side + placement.dx * back, y: placement.foe.y + placement.dx * side + placement.dy * back }, "dungeon")); }
  // The Greatbow aims only at hostile foes (a practice foe is passive), so its lab keeps them hostile but still and harmless.
  if (bowLab) for (const e of game.enemies) Object.assign(e, { hp: 5000, maxHp: 5000, damage: 0, cooldown: 99, meleePatterns: [], speedMultiplier: 1e-6 });
  else if (spec.echoPrimary || spec.castInspection) for (const e of game.enemies) Object.assign(e, { hp: 5000, maxHp: 5000, passiveBehavior: 'practice' });
  game.projectiles = []; game.effects = []; game.eliteHazards = [];
  game.message = `${spec.label}. Attack, Tool, Slot B and Slot C use production controls; Pause freezes the inspection.`;
  if (spec.echoPrimary) game.message = `${spec.label}. Attack uses the real Echo glyph and its 250 ms repeat. The durable practice foe stays still and harmless; movement, attacks and Pause remain production controls.`;
  if (spec.castInspection) game.message = `${spec.label}. Slot B casts ${spec.castInspection.id === "shadow-clone" ? "Shadow Clone; hold and release to place it, then press again to swap" : spec.castInspection.id === "orbit-volley" ? "Orbit Volley; press again while the gathered orbs glow gold to launch" : spec.castInspection.kind === "skill" ? APERTURE_SKILLS[spec.castInspection.id].name : SPELLS[spec.castInspection.id].name}. The durable practice foe stays still and harmless; movement, Spell A, and Pause remain production controls.`;
  game.sync();
  const tool = rangedWeapon(save.equipment.secondary), spell = SPELLS[spec.spell];
  const form = tool?.brawlerTool === "great-sweep" && fieldOn(save, "nanoknives") ? "mirage-of-blades" : tool?.brawlerTool === "hammerfall" && fieldOn(save, "corridor-golem") ? "hammerfall+corridor-golem" : tool?.name === "Blunderbuss" && fieldOn(save, "arc-wave") ? "blunderbuss+arc-wave" : tool?.brawlerTool || (tool?.orrery ? "aether-orrery" : tool?.path || null);
  return { ...fixture, lab: bowLab ? "greatbow" : moonbeamLab ? "moonbeam" : "combat-assets", scenario: spec.id, label: spec.label, primary: placement.player,
    diagnostics: { resolved: { primary: { name: save.equipment.primary.name, ...primaryProfile(save.equipment.primary) }, tool: { name: save.equipment.secondary.name, profile: tool?.name || null, path: tool?.path || null, form }, spell: { id: spell.id, name: spell.name }, foe: { kind: game.enemies[0].kind, id: game.enemies[0].id } }, placement: { player: { x: placement.player.x, y: placement.player.y, elev: placement.player.elev || 0 }, foe: { x: placement.foe.x, y: placement.foe.y, elev: placement.foe.elev || 0 }, unobstructedTiles: 5 } } };
}

function admittedGallerySpawn(save,spec,at){
  const base=foundryCandidate(save.seed,11,7,`proving-${spec.id}`),role=spec.kind==="archiveBehemoth"?"boss":spec.kind==="riftGrazer"?"passive":"hostile",body=spec.foundryBody||({latticeHunter:"geometric",archiveBehemoth:"biomechanical",riftGrazer:"quadruped"}[spec.kind]),movement=role==="passive"?"stalking":body==="floating"?"hovering":body==="quadruped"?"hopping":body==="segmented"?"orbiting":"stalking",attack=role==="passive"?"none":body==="tentacled"?"sweepingBeam":body==="geometric"?"arcBurst":body==="floating"?"threeShotCone":body==="quadruped"?"meleeSwipe":"straightBolt";
  const candidate={...base,id:`proving-foundry:${spec.id}`,name:spec.label,baseKind:spec.kind,role,body,movement,attack};
  const validation=validateFoundryCandidate(candidate);if(!validation.ok)throw new Error(`Invalid Foundry gallery candidate ${spec.id}: ${validation.reason}`);
  save.viewport.bestiary||={};save.viewport.bestiary[candidate.id]={candidate,mode:"dungeon",name:candidate.name,from:"proving-ground"};
  for(let n=0;n<4096;n++){const spawn=admittedFoundrySpawn(save,`gallery:${spec.id}:${n}`,"dungeon",at);if(spawn)return{spawn,candidate,validation,key:`gallery:${spec.id}:${n}`}}
  throw new Error(`No deterministic admitted Foundry witness for ${spec.id}.`);
}

function triceratopsLab(spec, seed, now) {
  const { save, game } = gameForOverworld(seed, 0, 0, now);
  if (spec.hotel) {
    const { mount } = stableMount(save, "triceratops", { triceratopsDisposition: "good" });
    startRide(save, mount.id);
    damagePersistentMount(save, 1, { puncture: true, home: "0,0", location: "world:0,0" });
    game.loadArea("overworld", false);
    game.enemies = [];
    const door = game.map.objects.find(o => o.beastHotelDoor);
    if (door) Object.assign(game.player, { x: door.x, y: door.y + 1 });
  } else {
    Object.assign(save.materials, { wood: 80, stone: 80, cinderIron: 80 });
    setBuildKind(save, "enclosure");
    for (let y = 3; y <= 16; y++) for (let x = 5; x <= 19; x++) {
      Object.assign(game.map.tiles[y * (game.map.width || 32) + x], {
        kind: "grass", blocked: false, structure: null, buildingId: null,
        slope: false, elev: 0, chasm: false, hole: false, environment: null,
      });
    }
    game.map.objects = game.map.objects.filter(o => o.x < 5 || o.x > 19 || o.y < 3 || o.y > 16);
    Object.assign(game.player, { x: 10, y: 6, facing: "down" });
    const beast = game.createEnemyFromSpawn({
      id: "pg-triceratops:" + spec.triceratopsDisposition,
      kind: "triceratops", triceratopsDisposition: spec.triceratopsDisposition, x: 11.5, y: 8.5,
    }, "overworld");
    beast.hp = Math.max(1, Math.floor(beast.maxHp / 8));
    game.enemies = [beast];
    game.message = "Build an enclosure around the living Triceratops, then close the opening with another enclosure.";
  }
  game.sync();
  return { lab: "triceratops-recovery", scenario: spec.id, label: spec.label, seed, save, game, production: true,
    diagnostics: { triceratops: { scratch: true, stage: spec.hotel ? "hotel" : "capture", disposition: spec.triceratopsDisposition || null } } };
}
function creatureAssetFixture(scenario,seed,now){
  const spec=CREATURE_ASSETS.find((q)=>q.id===scenario)||CREATURE_ASSETS[0],fixture=closeViewFixture("grand-hall",seed,now),{game,save}=fixture,placement=assetLane(game),at={x:placement.foe.x,y:placement.foe.y};
  Object.assign(game.player,{x:placement.player.x,y:placement.player.y,facing:placement.dx<0?"left":placement.dx>0?"right":placement.dy<0?"up":"down"});save.lastAim={x:placement.dx,y:placement.dy};
  if(spec.actor){
    game.lastUpdateNow=now; // Producer APIs that read Game.now must share the fixture clock.
    game.enemies=[game.createEnemyFromSpawn({id:`proving:visible-actor:${spec.id}:target`,kind:"ashling",x:at.x,y:at.y},"dungeon")];game.projectiles=[];game.effects=[];game.eliteHazards=[];game.affixHazards=[];
    let state=null;
    if(spec.id==="wayfarer-iron-fists"){
      save.equipment.primary=combatAssetGear("primary","Iron Fists");
      state={fistsEquipped:game.fistsEquipped(),equipmentId:save.equipment.primary.id};
    }else if(spec.id==="wayfarer-active-robot"||spec.id==="wayfarer-empowered-suit"){
      save.perception.aperture=APERTURE_BANDS[13].threshold;save.farArray.gate=Math.max(3,save.farArray.gate||1);const mech=ensureMech(save);Object.assign(mech,{built:true,active:false,mode:"robot"});
      const activated=game.toggleMech();if(!activated)throw new Error(`Creature Asset Lab could not activate robot: ${game.message}`);
      let empowered=false;if(spec.id==="wayfarer-empowered-suit"){save.materials.cinderIron=Math.max(1,save.materials.cinderIron||0);const result=setEmpowered(save,true);if(!result.ok)throw new Error(result.message);empowered=true}
      state={mechUp:game.mechUp(),active:save.mech.active===true,mode:save.mech.mode||"robot",empowered:save.mech.empowered===true,expectedEmpowered:empowered};
    }else if(spec.id==="wayfarer-ember-form"){
      save.perception.aperture=APERTURE_SKILLS["ember-form"].threshold;const learned=learnApertureSkill(save,"ember-form");if(!learned.ok)throw new Error(learned.message);const activated=game.activateApertureSkill("ember-form");if(!activated)throw new Error(game.message);
      state={activeId:save.magicSkills.active?.id,rank:save.magicSkills.active?.rank,remaining:save.magicSkills.active?.remaining};
    }else if(spec.id==="corridor-golem"){
      save.equipment.secondary=combatAssetGear("secondary","Hammerfall");save.perception.aperture=APERTURE_BANDS[13].threshold;save.farArray.listeners=Math.max(1,save.farArray.listeners||0);ensureLattice(save);save.lattice.passives=["field:corridor-golem"];const activated=game.fireSecondary(now,save.lastAim,"tool");if(!activated||!game.golem)throw new Error("Creature Asset Lab could not raise the Corridor Golem through Hammerfall.");
      state={raised:!!game.golem,golems:game.golems.length/* the twin golems (2026-12-06) */,where:game.golem.where,start:game.golem.start,punches:game.golem.punches,tool:save.equipment.secondary.name,field:fieldOn(save,"corridor-golem")};
    }else if(spec.id==="shadow-clone"){
      const activated=game.castSpell("shadow-clone");if(!activated||!game.shadowCloneActive(now))throw new Error(`Creature Asset Lab could not cast Shadow Clone: ${game.message}`);
      state={active:game.shadowCloneActive(now),offset:{x:game.shadowClone.ox,y:game.shadowClone.oy},until:game.shadowClone.until,spell:save.equippedSpell};
    }else if(spec.id==="aether-orrery"){
      save.equipment.secondary=combatAssetGear("secondary","Aether Orrery");const activated=game.fireSecondary(now,save.lastAim,"tool");if(!activated)throw new Error(`Creature Asset Lab could not fire the Aether Orrery: ${game.message}`);
      state={isOrrery:game.isOrrery(),tool:save.equipment.secondary.name,orreryState:!!game.orrery,projectiles:game.projectiles.filter(q=>q.orrery).map(q=>q.orrery)};
    }else if(spec.id==="dungeon-reciter"||spec.id==="elder-wanderer"){
      const elder=spec.id==="elder-wanderer",add=elder?addDungeonElder:addDungeonReciter;let witness=null;
      for(let i=0;i<4096&&!witness;i++)witness=add(game.map,`proving:visible-actor:${spec.id}:${i}`,save,game.map.width);
      if(!witness)throw new Error(`Creature Asset Lab could not construct ${spec.id} through its production dungeon producer.`);
      state={objectId:witness.id,kind:witness.kind,elder:witness.elder===true,reciter:witness.reciter||null,look:witness.look,walkState:elder?!!game.map.elderWalk:!!game.map.reciterWalk};
    }
    game.message=`${spec.label}. Production actor state in a scratch Close View gallery; this fixture does not claim native-model completion.`;game.sync();
    return{...fixture,lab:"creature-assets",scenario:spec.id,label:spec.label,primary:placement.player,diagnostics:{visibleActor:{id:spec.id,actor:spec.actor,source:spec.source,resolvedSource:`production:${spec.source}`,state,capability:"production witness only; native completion not claimed"},placement:{player:{x:placement.player.x,y:placement.player.y,elev:placement.player.elev||0},foe:{x:placement.foe.x,y:placement.foe.y,elev:placement.foe.elev||0},unobstructedTiles:5}}};
  }
  let foundry=null,spawns=[];
  if(spec.source==="admitted-foundry"){foundry=admittedGallerySpawn(save,spec,at);spawns=[foundry.spawn]}
  else if(spec.variant==="shaman-ward"){
    const shamanTile=game.map.tiles.filter((q)=>placement.clear(q)&&(q.elev||0)===(placement.foe.elev||0)&&Math.hypot(q.x-at.x,q.y-at.y)>=SHAMAN.distance[0]&&Math.hypot(q.x-at.x,q.y-at.y)<=SHAMAN.distance[1]).sort((a,b)=>a.y-b.y||a.x-b.x)[0];if(!shamanTile)throw new Error("No deterministic shaman position in Creature Asset Lab.");
    const shamanId="proving:creature-assets:spark-shaman";spawns=[{id:"proving:creature-assets:warded-rare",kind:"voidSentinel",x:at.x,y:at.y,fractured:true,fracRank:"rare",affixes:["enraged"],wardBy:shamanId},{id:shamanId,kind:SHAMAN.kind,x:shamanTile.x,y:shamanTile.y,fractured:true,fracShaman:true}];
  }else if(spec.variant==="drone-swarm")spawns=[{id:"proving:creature-assets:drone-rare",kind:spec.kind,x:at.x,y:at.y,fractured:true,fracRank:"rare",affixes:["droneSwarm"]}];
  else if(spec.variant==="guardian-volcanic")spawns=[{id:"proving:creature-assets:volcanic-guardian",kind:spec.kind,x:at.x,y:at.y,dungeonRole:"gateWarden",fractured:true,fracRank:"rare",affixes:["volcanic"]}];
  else spawns=[{id:`proving:creature-assets:${spec.id}`,kind:spec.kind,x:at.x,y:at.y}];
  game.enemies=spawns.map((spawn)=>game.createEnemyFromSpawn(spawn,"dungeon"));
  game.projectiles=[];game.effects=[];game.eliteHazards=[];game.affixHazards=[];game.message=`${spec.label}. Production creature state in a scratch Close View gallery; this fixture does not claim native-model completion.`;game.sync();
  const enemy=game.enemies[0],pack=MONSTER_PACK[enemy.kind],hauntBlocked=spec.source==="haunt-pack"&&!enemy.packKind;
  return{...fixture,lab:"creature-assets",scenario:spec.id,label:spec.label,primary:placement.player,diagnostics:{roster:{kind:enemy.kind,name:enemy.packName||enemy.foundryName||spec.label,form:enemy.foundryBody||pack?.render||enemy.kind,scale:enemy.scale,palette:foundry?.candidate.palette??pack?.palette??ORDINARY_ASSET_PALETTES[enemy.kind]??null,movement:enemy.foundryMovement||enemy.movement||(enemy.range>0?"ranged":"grounded"),actions:enemy.foundryAttack?[enemy.foundryAttack]:[...(enemy.packAttacks||enemy.meleePatterns?.length?enemy.packAttacks||enemy.meleePatterns:ORDINARY_ASSET_ACTIONS[enemy.kind]||[])],source:spec.source,resolvedSource:foundry?{pipeline:"admittedFoundrySpawn",key:foundry.key,candidate:foundry.candidate,validation:foundry.validation}:"createEnemyFromSpawn",capability:hauntBlocked?"blocked: production haunt pack fields did not construct":"fixture witness only; native body/action/attachments/FX evidence remains separate",variant:spec.variant||null,affixes:[...(enemy.affixes||[])],wardBy:enemy.wardBy||null,foundryValidated:enemy.foundryValidated===true},placement:{player:{x:placement.player.x,y:placement.player.y,elev:placement.player.elev||0},foe:{x:placement.foe.x,y:placement.foe.y,elev:placement.foe.elev||0},unobstructedTiles:5},sceneEnemies:game.enemies.map((q)=>({id:q.id,kind:q.kind,fracRank:q.fracRank||null,fracShaman:!!q.fracShaman,affixes:[...(q.affixes||[])],wardBy:q.wardBy||null}))}};
}

function gameForOverworld(seed, rx, ry, now) {
  const save = scratchSave(seed);
  Object.assign(save.session, { area: "overworld", rx, ry, x: 16, y: 16 });
  Object.assign(save.position, { area: "overworld", rx, ry, x: 16, y: 16 });
  save.explored[`${rx},${ry}`] = true;
  const game = new Game(save, now); game.installSystems();
  return { save, game };
}

function installMap(game, map, now) {
  game.area = "dungeon";
  game.map = map;
  game.enemies = map.enemySpawns.map(spawn => game.createEnemyFromSpawn(spawn,"dungeon"));
  game.projectiles = [];
  game.effects = [];
  game.eliteHazards = [];
  game.player.x = map.entry?.x ?? 4;
  game.player.y = map.entry?.y ?? 5;
  game.player.attackReadyAt = now;
  game.sync();
  return game;
}

function gameForMap(seed, id, map, now) {
  if (!map.arena && !id.startsWith('proving:combat:')) varyDungeonLayout(map,seed,id);
  const save = scratchSave(seed);
  Object.assign(save.session, { area: "dungeon", activeDungeonId: id, dungeonReturn: { rx: 0, ry: 0, x: 16, y: 16 }, x: map.entry?.x ?? 4, y: map.entry?.y ?? 5 });
  Object.assign(save.position, { area: "dungeon", rx: 0, ry: 0, x: map.entry?.x ?? 4, y: map.entry?.y ?? 5 });
  if(map.levelId)save.session.activeDungeonLevelId=map.levelId;
  save.consequences.dungeons[id] = { discovered: true, visits: 1, visitOpen: true, generatorVersion: map.generatorVersion || 3, layoutVersion: map.layoutVersion || 0, dungeonRecipe: map.recipe, generationOptions:{variant:map.variant,sizeProfile:map.sizeProfile}, resolved: false };
  const game = new Game(save, now); game.installSystems(); installMap(game,map,now);
  delete save.consequences.dungeons[id].combatClear;
  game.prepareDungeonCompletion();
  game.updateDungeonDiscovery(true);
  return { save, game };
}

function shelterFixture(scenario, seed, now) {
  const spec = SHELTERS.find((q)=>q.id===scenario) || SHELTERS[0];
  const actualSeed = String(spec.seed);
  const { save, game } = gameForOverworld(actualSeed, Number(spec.rx), Number(spec.ry), now);
  const structures = game.map.objects.filter((o)=>o.kind==="shack"||o.kind==="architecturalBuilding");
  const primary = structures[0];
  if (!primary) throw new Error(`Scenario ${spec.id} generated no production structure.`);
  const approach = primary.entranceApproaches?.[0] || primary.entrances?.[0] || primary.door;
  if (approach) { game.player.x=approach.x; game.player.y=approach.y; game.sync(); }
  return { lab:"shelters",scenario:spec.id,label:spec.label,seed:actualSeed,variant:0,save,game,primary,structures,production:true };
}

function ordinaryFixture(scenario, seed, variant, now, sizeProfile="standard") {
  const recipe = ORDINARY.some(q=>q.id===scenario)?scenario:"hollow", id=`proving:ordinary:${recipe}:${variant}`;
  const map=generateUnifiedDungeon(seed,id,recipe,{variant,sizeProfile});
  const base=gameForMap(seed,id,map,now);
  return {lab:"ordinary-dungeon",scenario:recipe,label:map.name,seed,variant,sizeProfile,production:true,...base};
}

function forgeFixture(scenario, seed, variant, now) {
  const spec = FORGE.find((q) => q.id === scenario) || FORGE[0], id = `proving:forge:${spec.id}:${variant}`, map = generateVariedDungeon(seed, id, "hollow");
  const entry = map.entry || { x: 4, y: 5 }, open = map.tiles.filter((t) => !t.blocked && !t.environment && Math.hypot(t.x - entry.x, t.y - entry.y) >= 2.5 && Math.hypot(t.x - entry.x, t.y - entry.y) <= 6).sort((a, b) => Math.hypot(a.x - entry.x, a.y - entry.y) - Math.hypot(b.x - entry.x, b.y - entry.y));
  map.enemySpawns = Array.from({ length: 5 }, (_, i) => { const at = open[Math.min(open.length - 1, i * 3)]; return { id: `${id}:dummy:${i}`, kind: i % 2 ? "rootBrute" : "ashling", x: at.x, y: at.y }; });
  map.name = `Glyph Forge · ${spec.label}`;
  const base = gameForMap(seed, id, map, now), save = base.save;
  for (const e of base.game.enemies) { e.maxHp *= 6; e.hp = e.maxHp; } // practice foes last long enough to read the effects
  ensureGlyphState(save);
  for (const g of GLYPH_IDS) { save.glyphs[g] = 3; save.glyphCodex.glyphs[g] = true; }
  save.equipment.primary = normalizeSockets({ id: "primary-verge-cleaver", name: "Verge Cleaver", slot: "primary", power: 6, property: "impact", tier: "relic", affixes: [] });
  save.equipment.secondary = normalizeSockets({ id: "secondary-needle-caster", name: "Needle Caster", slot: "secondary", power: 6, property: "quick", tier: "relic", affixes: [] });
  save.glyphDust = 30;
  ensureEchoState(save); if (spec.id === "echoes") for (const e of ECHO_IDS) save.echoes.owned[e] = true;
  if (spec.id === "awakening") { save.perception.aperture = 90; save.materials.lumenDust = 40; for (const slot of ["primary", "secondary"]) { const it = save.equipment[slot]; it.basePower = it.power; it.upgradeRank = 6; it.power += 6; it.glyphs = ["ignite", "chain", null]; save.equipment[slot] = normalizeItemUpgrade(it); } ensureConstellation(save); }
  const r = RESONANCES[spec.id.replace("resonance-", "")];
  if (r) { for (const slots of [save.equipment.primary.glyphs, save.equipment.secondary.glyphs]) { slots[0] = r.pair[0]; slots[1] = r.pair[1]; } save.spellGlyphs[save.equippedSpell || "ember-ring"] = [...r.pair]; for (const g of r.pair) save.glyphs[g] = Math.max(0, save.glyphs[g] - 3); }
  return { lab: "forge", scenario: spec.id, label: map.name, seed, variant, production: true, ...base, diagnostics: { resonance: r ? spec.id.slice(10) : null, sockets: { primary: save.equipment.primary.glyphs, tool: save.equipment.secondary.glyphs } } };
}

function underlandsFixture(scenario, seed, variant, now) {
  const spec = UNDERLANDS.find((q) => q.id === scenario) || UNDERLANDS[0], recipe = ["hollow", "cistern", "kiln"][variant % 3], id = `proving:underlands:${spec.id}:${variant}`;
  const options = spec.id.startsWith("layout-") ? { layout: spec.id.slice(7), theme: "none", variant } : spec.id.startsWith("theme-") ? { theme: spec.id.slice(6), variant } : { variant };
  const map = generateExpeditionDungeon(seed, id, recipe, options), base = gameForMap(seed, id, map, now);
  if (spec.id === "relay-node") { base.save.consequences.dungeons[id].guardianDefeated = true; if (placeRelayNode(map, id, base.save)) ensureRelayNetwork(base.save).seen = true; }
  return { lab: "underlands", scenario: spec.id, label: map.name, seed, variant, production: true, ...base, diagnostics: { layout: map.diagnostic.layoutGrammar, theme: map.theme || "none", weather: map.weather || "none", size: map.sizeProfile } };
}

function deepFixture(scenario, seed, variant, now, forceThreefold=false) {
  if(!forceThreefold&&scenario==="legacy-v1"){const id=deepDungeonId(seed,1,variant,-variant),map=generateDungeon(seed,id),base=gameForMap(seed,id,map,now);return{lab:"deep-dungeon",scenario,label:map.name,seed,variant,sizeProfile:"threefold",production:true,...base}}
  const archetype=forceThreefold?"threefold":DEEP_ARCHETYPE_IDS.includes(scenario)?scenario:"threefold";
  const id=deepV2Id(seed,1,variant,-variant,archetype),map=generateDeepV2Dungeon(seed,id);
  const base=gameForMap(seed,id,map,now);
  return {lab:forceThreefold?"threefold":"deep-dungeon",scenario:archetype,label:map.name,seed,variant,production:true,...base};
}

const LANDSCAPE_SCENARIOS = [...Object.values(BIOMES).map((b) => ({ id: b.id, label: b.name })), { id: "volcano", label: "Erupting volcano" }, { id: "skybridge", label: "Sky bridge" }, { id: "great-tree-summit", label: "Great Tree summit · SKYTREE 38,18" },
  { id: "machine-homeworld", label: "Machine Homeworld · the Calcine" }, { id: "machine-homeworld-wall", label: "Machine Homeworld · the Seam Wall" }]; // version 35
// Version 35: the Machine Homeworld (machine-homeworld.ts), far out for any seed: the first outer-ring section (rings 8 to 18 sections
// from its centre, in a fixed order) holding three forms or more and some plants; or (`wall`) one beside the capital, raising the Seam
// Wall. Scratch state only, as every landscape fixture.
function homeworldFixture(scenario, seed, now) {
  const wall = scenario === "machine-homeworld-wall", c = homeworldCentre(seed);
  for (let ring = wall ? 5 : 8; ring <= (wall ? 8 : Math.min(18, Math.floor(MACHINE_HOMEWORLD.place.radius) - 2)); ring++) for (let k = 0; k < 8 * ring; k++) {
    const a = k / (8 * ring) * Math.PI * 2, x = c.rx + Math.round(Math.cos(a) * ring), y = c.ry + Math.round(Math.sin(a) * ring); if (homeworldZone(seed, x, y) !== "reach" || !!wallSides(seed, x, y) !== wall) continue;
    const base = gameForOverworld(seed, x, y, now), map = base.game.map, H = map.homeworld; if (!H || (wall ? !H.wall : H.forms < 3 || H.plants < 4)) continue;
    const label = `${wall ? "The Seam Wall" : "The Calcine"} at section ${x}, ${y}`;
    return { lab: "landscape", scenario, label, seed, variant: 0, production: true, ...base,
      developerHint: wall ? "The Seam Wall faces the capital; walk into its shut portal to hear the crossing refused." : "Porcelain ground, domes, bishop-cleft domes, spires and stepped halls on their daises; the biomechanical plants.",
      diagnostics: { section: { rx: x, ry: y }, centre: { rx: c.rx, ry: c.ry }, zone: H.zone, forms: H.forms, plants: H.plants, wall: H.wall, biome: map.landscape?.biome, weather: map.weather } };
  }
  throw new Error(`No Machine Homeworld ${wall ? "wall " : ""}section found for this seed`);
}
function landscapeFixture(scenario, seed, now) {
  if (scenario === "machine-homeworld" || scenario === "machine-homeworld-wall") return homeworldFixture(scenario, seed, now);
  if (scenario === "great-tree-summit") {
    const actualSeed = "SKYTREE", rx = 38, ry = 18, base = gameForOverworld(actualSeed, rx, ry, now), { game, save } = base;
    const landing = skySummitLanding(game.map), gate = landing && game.map.objects.find((o) => o.id === landing.gateId);
    if (!gate || save.atlas[`${rx},${ry}`]?.skySummitVersion !== 1) throw new Error("The Great Tree summit fixture has no verified current cloud door.");
    Object.assign(game.player, { x: gate.x, y: gate.y - .2 }); game.sync();
    return { lab: "landscape", scenario, label: "Great Tree summit · SKYTREE 38,18", seed: actualSeed, variant: 0, production: true, ...base, primary: gate,
      developerHint: "Fixed scratch summit: SKYTREE 38,18. Use Act to enter the Cloud Hold, defeat its ordinary waves, then take the exit to the next crown and its onward door.",
      diagnostics: { section: { rx, ry }, summit: { gateId: gate.id, height: game.map.canopy.top }, skySummitVersion: save.atlas[`${rx},${ry}`].skySummitVersion } };
  }
  const feature = scenario === "volcano" || scenario === "skybridge" ? scenario : null, biome = feature ? "mountains" : BIOMES[scenario] ? scenario : "mountains";
  for (let radius = 2; radius <= 40; radius++) for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
    if (Math.max(Math.abs(x), Math.abs(y)) !== radius || biomeFor(seed, x, y) !== biome) continue;
    const base = gameForOverworld(seed, x, y, now), map = base.game.map;
    if (biome === "castle" && !map.castle) continue;
    if (feature === "volcano" && !map.volcano) continue;
    if (feature === "skybridge" && !map.skyBridges?.length) continue;
    if (biome === "isles" ? map.landscape?.biome !== "isles" /* release 736 (review F11): an isles section's tiles are coast and sea, never "isles" */ : !feature && biome !== "castle" && map.tiles.filter((t) => t.landscape === biome).length < (biome === "alien" ? 220 : 400)) continue; // the heart of the biome, not its fringe
    const summit = map.objects.find((o) => o.landscapeSummit), counts = {};
    for (const t of map.tiles) if (t.landscape) counts[t.kind] = (counts[t.kind] || 0) + 1;
    if (feature === "volcano") Object.assign(base.game.player, { x: map.volcano.x + 4, y: map.volcano.y + 4 });
    if (feature === "skybridge") { const b = map.skyBridges[0]; Object.assign(base.game.player, { x: b.from[0], y: b.from[1] }); }
    return { lab: "landscape", scenario: feature || biome, label: `${feature === "volcano" ? "Erupting volcano" : feature === "skybridge" ? "Sky bridge" : BIOMES[biome].name} at section ${x}, ${y}`, seed, variant: 0, production: true, ...base,
      diagnostics: { section: { rx: x, ry: y }, biome: map.landscape?.biome, summit: summit ? { name: summit.name, x: summit.x, y: summit.y } : null, castle: map.castle || null,
        slopes: map.tiles.filter((t) => t.slope).length, tiles: counts } };
  }
  throw new Error(`No ${biome} section within 40 sections of the origin for this seed`);
}
// Release 279 (Tim, 2026-10-22: "one area of testing that's just a tile... a standard tile, but it has... water, a chasm, and some
// elevated blocks in it as well as a building... and also a dungeon door... we can keep this in place"). The Timber shelter
// section (its shack is the building) with a pond, a canyon, a two-level plateau with stairs and a crossing stamped on.
// Built from production tile kinds, so movement, jumping, falls, drowning and entry behave as they do in play.
export const TEST_TILE = { seed: DEFAULT_PROVING_SEED, rx: 0, ry: -1, start: { x: 20, y: 10 }, crossing: { x: 27, y: 24 } };
export function stampTestTile(map) {
  const W = map.width || 32, at = (x, y) => y * W + x, clear = [];
  const put = (x, y, t) => { map.tiles[at(x, y)] = { x, y, detail: 0, ...t }; clear.push(`${x},${y}`); };
  for (let y = 3; y <= 6; y++) for (let x = 15; x <= 19; x++) put(x, y, { kind: "lakeWater", blocked: true, elev: 0, landscape: "lake" }); // the pond
  for (let y = 2; y <= 7; y++) for (let x = 24; x <= 29; x++) { // the plateau: a ring at 1, a core at 2
    const core = x >= 25 && x <= 28 && y >= 3 && y <= 6;
    put(x, y, { kind: "alpineGrass", blocked: false, elev: core ? 2 : 1, landscape: "mountains" });
  }
  put(24, 4, { kind: "mountainTrail", blocked: false, elev: 1, landscape: "mountains", slope: true }); // stairs up
  put(25, 4, { kind: "mountainTrail", blocked: false, elev: 2, landscape: "mountains", slope: true });
  for (let y = 16; y <= 17; y++) for (let x = 24; x <= 29; x++) put(x, y, { kind: "canyon", blocked: true, environment: "canyon" }); // the chasm
  const keep = new Set(clear); keep.add(`${TEST_TILE.crossing.x},${TEST_TILE.crossing.y}`);
  map.objects = map.objects.filter((o) => !keep.has(`${Math.round(o.x)},${Math.round(o.y)}`) && o.id !== "test-tile-crossing");
  map.objects.push({ id: "test-tile-crossing", kind: "dungeon", x: TEST_TILE.crossing.x, y: TEST_TILE.crossing.y, state: "open", actions: ["enter", "bypass"], landmark: true, name: "Test Crossing", identity: "sentinel den" });
  map.landscape = true; map.testTile = true; map.name = "Standard test tile";
  return map;
}
function testTileFixture(now) {
  const { save, game } = gameForOverworld(TEST_TILE.seed, TEST_TILE.rx, TEST_TILE.ry, now);
  stampTestTile(game.map); game.enemies = []; Object.assign(game.player, TEST_TILE.start); game.sync();
  return { lab: "test-tile", scenario: "standard", label: "Standard test tile", seed: TEST_TILE.seed, variant: 0, save, game, testTile: true, production: true };
}
// The Relic Hunter (relic-hunter.ts; Tim, 2026-12-09), tried on scratch ground: the spider is given at a level on the copy, and a
// few relic and site objects are laid round the Wayfarer (a fallen star, a moonlit shrine, a chest; in the dungeon a Pentagon
// relic, disturbed earth and a reliquary beside the floor's own chests), so it hops down, walks beside her and offers a hunt.
// Nothing is written anywhere but the scratch save in memory.
export const RELIC_HUNTER_LAB = Object.freeze([
  { id: "relic-hunter", label: "Relic Hunter · level 1, open ground", level: 1 },
  { id: "relic-hunter-max", label: "Relic Hunter · full level, a hunt locked", level: RELIC_HUNTER.levels.length, lock: true },
  { id: "relic-hunter-dungeon", label: "Relic Hunter · in a dungeon", level: 3, dungeon: true },
]);
function relicHunterFixture(scenario, seed, now) {
  const spec = RELIC_HUNTER_LAB.find((q) => q.id === scenario) || RELIC_HUNTER_LAB[0];
  const base = spec.dungeon ? ordinaryFixture("hollow", seed, 0, now) : testTileFixture(now), { save, game } = base;
  const R = ensureRelicHunt(save), sp = R.spider; sp.owned = true; sp.out = true; sp.perched = true; sp.xp = RELIC_HUNTER.levels[spec.level - 1].xp; sp.level = hunterLevel(sp.xp);
  const p = game.player, W = game.map.width || 32, H = game.map.height || Math.floor(game.map.tiles.length / W), used = new Set((game.map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`));
  const open = game.map.tiles.filter((t) => t && !t.blocked && !t.structure && !t.environment && !(t.elev > 0) && t.x > 1 && t.y > 1 && t.x < W - 2 && t.y < H - 2 && !used.has(`${t.x},${t.y}`)).map((t) => ({ t, d: Math.hypot(t.x - p.x, t.y - p.y), a: Math.atan2(t.y - p.y, t.x - p.x) }));
  const near = (lo, hi, a) => open.filter((q) => q.d >= lo && q.d <= hi).sort((x, y) => Math.abs(Math.atan2(Math.sin(x.a - a), Math.cos(x.a - a))) - Math.abs(Math.atan2(Math.sin(y.a - a), Math.cos(y.a - a))) || x.d - y.d)[0]?.t;
  const lay = (o, lo, hi, a) => { const t = near(lo, hi, a); if (!t) return null; used.add(`${t.x},${t.y}`); open.splice(open.findIndex((q) => q.t === t), 1); const out = { ...o, x: t.x, y: t.y }; game.map.objects.push(out); return out; };
  const laid = spec.dungeon
    ? [lay({ id: "lab-relic:pent", kind: "pentRelic", relic: 0, name: "A relic of the Fivefold Court", state: "waiting", actions: ["read"], lore: "A lab relic." }, 5, 9, 0), lay({ id: "lab-relic:dig", kind: "digSpot", name: "Disturbed earth", state: "buried", actions: ["dig"] }, 4, 8, Math.PI), lay({ id: "lab-relic:reliquary", kind: "reliquary", site: "lab", name: "Reliquary", state: "closed", actions: ["open"] }, 7, 11, Math.PI / 2)]
    : [lay({ id: "lab-relic:star", kind: "fallenStar", tier: 0, name: "A fallen star", state: "closed", actions: ["open"], actionLabels: { open: "Look" } }, 6, 9, 0), lay({ id: "lab-relic:shrine", kind: "moonbeamShrine", name: "Moon Phase shrine", state: "closed", actions: ["open"] }, 7, 11, Math.PI), lay({ id: "lab-relic:chest", kind: "chest", name: "A lab chest", state: "closed", actions: ["open"] }, 3, 5, Math.PI / 2)];
  if (spec.lock && laid[1]) sp.lock = { id: `${game.areaStateId()}|${laid[1].id}`, src: "object", area: game.areaStateId(), object: laid[1].id, name: laid[1].name, cls: "relic" };
  game.relicHunt = null; game.sync();
  return { ...base, lab: "test-tile", scenario: spec.id, label: spec.label, relicHunter: { level: sp.level, laid: laid.filter(Boolean).map((o) => ({ id: o.id, kind: o.kind, x: o.x, y: o.y })) } };
}
// The Crown's creatures (crown-breaker.ts, crown-hookwing.ts, crown-spawner.ts; Tim, 2026-12-10), tried on the Standard Test Tile
// before the quest chain lays them in the Crown: each creature is made by the game (createEnemyFromSpawn) and scaled to the region
// (scaleToRegion, the one helper), on open level ground a few tiles from the Wayfarer. The pond and the chasm stay: a Hookwing's
// carry never crosses them. Nothing is written anywhere but the scratch save in memory.
export const CROWN_LAB = Object.freeze([
  { id: "crown-breaker", label: "Crown · two Breakers (one enraged)", foes: [["breaker", 6, 0], ["breaker", 6, Math.PI, "rage"]] },
  { id: "crown-hookwing", label: "Crown · two Hookwings by the chasm", foes: [["hookwing", 5, Math.PI * .5], ["hookwing", 6, Math.PI * .2]] },
  { id: "crown-spawners", label: "Crown · a distributor and two wall gates", foes: [["distributor", 6, 0], ["wallGate", 6, Math.PI * .88, "gate"], ["wallGate", 6, -Math.PI * .88, "gate"]] },
]);
function crownFixture(scenario, now) {
  const spec = CROWN_LAB.find((q) => q.id === scenario) || CROWN_LAB[0], base = testTileFixture(now), { game } = base, p = game.player, W = game.map.width || 32, H = game.map.height || Math.floor(game.map.tiles.length / W);
  const taken = new Set((game.map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)); // no creature on a door, a chest or a crossing
  const open = game.map.tiles.filter((t) => t && !t.blocked && !t.structure && !t.environment && !t.slope && !(t.elev > 0) && !LETHAL_KINDS.has(t.kind) && t.x > 2 && t.y > 2 && t.x < W - 3 && t.y < H - 3 && footprintOpen(game.map, W, t.x, t.y) && !taken.has(`${t.x},${t.y}`) && hasLineOfSight(t, p, game.map, W)); // in her sight: nothing starts walled off behind the shelter
  const used = new Set(), at = (r, a) => { let best = null, bd = Infinity; for (const t of open) { if (used.has(t)) continue; const d = Math.hypot(t.x - (p.x + Math.cos(a) * r), t.y - (p.y + Math.sin(a) * r)); if (d < bd) { bd = d; best = t; } } if (best) used.add(best); return best; };
  game.enemies = [];
  spec.foes.forEach(([kind, r, a, mode], i) => {
    const t = at(r, a); if (!t) return;
    const e = game.scaleToRegion(game.createEnemyFromSpawn({ id: `proving:crown:${kind}:${i}`, kind, x: t.x, y: t.y }, "overworld"));
    e.aggro = true;
    if (mode === "gate") { const dx = p.x - e.x, dy = p.y - e.y, m = Math.hypot(dx, dy) || 1; e.crownFace = { x: dx / m, y: dy / m }; e.crownGroup = "lab-gates"; e.crownFirst = 1 + i; }
    if (mode === "rage") breakerEnrage(e);
    game.enemies.push(e);
  });
  game.sync();
  return { ...base, lab: "test-tile", scenario: spec.id, label: spec.label, crown: { foes: game.enemies.map((e) => ({ id: e.id, kind: e.kind, x: e.x, y: e.y, hp: e.maxHp, damage: e.damage })) } };
}
// The Blood Bus (blood-bus.ts; Tim, 2026-12-30), summoned on the Standard Test Tile: it comes in `back` tiles outside an edge on a
// fixed lane and drives straight through (no wander), over the pond and the plateau, across the chasm on wings or by a bridge laid for
// the scenario, or through a few foes made by the game (createEnemyFromSpawn, scaleToRegion) round the Wayfarer to be empowered.
// The Bloodstorm scenario owns the Bloodstorm (switched on) with the Trephining Blade in hand among a few foes, and no bus.
// Only the scratch save in memory is written: its bloodBus record and the stamped tiles.
export const BLOOD_BUS_LAB = Object.freeze([
  { id: "blood-bus", label: "Blood Bus · over the pond and the plateau", side: "west", lane: 4.5 },
  { id: "blood-bus-chasm", label: "Blood Bus · over the chasm on wings", side: "north", lane: 26, wide: true },
  { id: "blood-bus-bridge", label: "Blood Bus · the chasm by a bridge", side: "north", lane: 26, wide: true, bridge: 28 },
  { id: "blood-bus-empowered", label: "Blood Bus · empowered foes and their bursts", side: "west", lane: 21, foes: ["ashling", "ashling", "rootBrute", "ashenHound"] },
  { id: "blood-bus-storm", label: "Bloodstorm · its rain, the Trephining Blade, the blood dash and wake", storm: true, foes: ["ashling", "ashling", "rootBrute"] },
]);
function bloodBusFixture(scenario, now) {
  const spec = BLOOD_BUS_LAB.find((q) => q.id === scenario) || BLOOD_BUS_LAB[0], base = testTileFixture(now), { save, game } = base, W = game.map.width || 32, p = game.player;
  if (spec.wide) for (let y = 16; y <= 17; y++) for (let x = 18; x <= 31; x++) { const i = y * W + x; game.map.tiles[i] = x === spec.bridge ? { x, y, detail: 0, kind: "bridge", blocked: false, elev: 0 } : { x, y, detail: 0, kind: "canyon", blocked: true, environment: "canyon" }; }
  ensureBloodBus(save); if (spec.storm) { save.bloodBus.storm = { owned: true, on: true }; save.equipment.primary = bladeItem(save); save.activeWeaponSlot = "primary"; } else bloodBusBegin(save, TEST_TILE.rx, TEST_TILE.ry, { side: spec.side, lane: spec.lane, back: 5, sections: 1, straight: true });
  if (spec.foes) spec.foes.forEach((kind, i) => { const a = i * 1.7, x = Math.round(p.x + Math.cos(a) * 4), y = Math.round(p.y + 4 + Math.sin(a) * 3); const e = game.scaleToRegion(game.createEnemyFromSpawn({ id: `proving:blood:${kind}:${i}`, kind, x, y }, "overworld")); e.aggro = true; game.enemies.push(e); });
  game.sync();
  return { ...base, lab: "test-tile", scenario: spec.id, label: spec.label, bloodBus: { side: spec.side, lane: spec.lane, foes: game.enemies.length } };
}
// Progression Phase 5 (docs/progression-design.md 4A.4): the Training Yard. A scratch copy of the handed-over journey (the
// Wayfarer's own kit: level, gear, slots, Echoes, passives) stands on the Standard Test Tile with practice dummies and the foes
// the ability's setup names (training-yard.ts). Only an owned ability is lent (readied in its slot, notch or hand), on the copy;
// an id that is not owned throws before anything is built. The copy leaves its world behind (the tile's seed and section, no
// remembered areas), so the yard is the same ground for every journey. The record and its save are never written.
export function createYardFixture(record, now = 0) {
  const ability = record?.yard?.ability, save = migrateSave(structuredClone(record.save));
  const refused = yardRefusal(save, ability); if (refused) throw new Error(refused);
  const lent = lendYardAbility(save, ability), setup = yardSetup(ability), Y = TRAINING_YARD;
  save.seed = TEST_TILE.seed; save.explored = { [`${TEST_TILE.rx},${TEST_TILE.ry}`]: true }; save.atlas = {};
  Object.assign(save.session, { area: "overworld", rx: TEST_TILE.rx, ry: TEST_TILE.ry, x: TEST_TILE.start.x, y: TEST_TILE.start.y, areas: {}, activeDungeonId: null, dungeonReturn: null, veilReturn: null });
  delete save.session.activeDungeonLevelId;
  Object.assign(save.session.playerRuntime, { traversal: null, roofDeck: null });
  Object.assign(save.position, { area: "overworld", rx: TEST_TILE.rx, ry: TEST_TILE.ry, x: TEST_TILE.start.x, y: TEST_TILE.start.y });
  const game = new Game(save, now); game.installSystems();
  if (game.paused) game.setPaused(false, now); // the how-to page paused it for the flush; the yard starts running
  stampTestTile(game.map); game.map.name = Y.name;
  Object.assign(game.player, TEST_TILE.start, { facing: "down" }); game.player.hp = Math.max(game.player.hp, save.maxHp || 0);
  game.projectiles = []; game.effects = []; game.eliteHazards = [];
  const p = game.player, W = game.map.width || 32, H = game.map.height || 32, R = Y.ring;
  const open = game.map.tiles.filter((t) => !t.blocked && !t.structure && !t.slope && !(t.elev > 0) && !t.environment && t.x > 2 && t.y > 2 && t.x < W - 3 && t.y < H - 3).map((t) => ({ t, d: Math.hypot(t.x - p.x, t.y - p.y) }));
  const ring = open.filter((q) => q.d >= R.near && q.d <= R.far).sort((a, b) => a.d - b.d || a.t.y - b.t.y || a.t.x - b.t.x).map((q) => q.t);
  const centre = ring[0], spots = setup.cluster && centre ? ring.slice().sort((a, b) => Math.hypot(a.x - centre.x, a.y - centre.y) - Math.hypot(b.x - centre.x, b.y - centre.y) || a.y - b.y || a.x - b.x) : ring.filter((_, i) => i % 4 === 0);
  const dummies = spots.slice(0, setup.dummies).map((t, i) => Object.assign(game.createEnemyFromSpawn({ id: `proving:yard:dummy:${i}`, kind: Y.dummy.kind, x: t.x, y: t.y }, "overworld"), { hp: Y.dummy.hp, maxHp: Y.dummy.hp, passiveBehavior: "practice", aggro: false, yardDummy: true }));
  const far = open.filter((q) => q.d >= R.foe - 1 && q.d <= R.foe + 1).sort((a, b) => a.d - b.d || a.t.y - b.t.y || a.t.x - b.t.x).map((q) => q.t);
  const foes = setup.foes.map((kind, i) => far[i * 3] && game.createEnemyFromSpawn({ id: `proving:yard:foe:${kind}:${i}`, kind, x: far[i * 3].x, y: far[i * 3].y }, "overworld")).filter(Boolean);
  game.enemies = [...dummies, ...foes];
  game.message = `${Y.name}: ${lent} ${setup.text} ${Y.practice}.`;
  game.sync();
  return { lab: "yard", scenario: ability, label: `${Y.name}: ${yardName(ability)}`, name: yardName(ability), seed: TEST_TILE.seed, variant: 0, production: "handoff", journey: true, yard: true, ability, lent, setup: setup.key, record, save, game, testTile: true };
}
// The environments a creature can be tried in (release 279: a dropdown instead of a typed seed).
export const COMBAT_ENVIRONMENTS = [
  { id: "test-tile", label: "Standard test tile" },
  ...["hollow", "cistern", "kiln"].map((r) => ({ id: `dungeon-${r}`, label: `Dungeon: ${r}` })),
  ...ARENA_FAMILIES.map((f) => ({ id: `arena-${f}`, label: `Arena: ${f.replaceAll("-", " ")}` })),
  ...Object.keys(BIOMES).map((b) => ({ id: `land-${b}`, label: `Overworld: ${b}` })),
  { id: "adventure-heights", label: "Adventure heights: tiered gallery, wall, sand flat" }, // the adventure creatures' heights (adventure-creatures.ts)
];
// The adventure creatures' test ground: the standard test tile with a tiered gallery (levels 1 to 3, stairs on its west face), a stone
// wall to cling to, and an open sand flat. Scratch state only. The Wayfarer starts in sight of the ground the creature lives on (the
// gallery for perchers, keepers and leapers; the open sand for the Sinkmaw, the Kite, the Lamplighter, the Medusa and the Glider), facing it, with open ground behind for the camera.
export const ADVENTURE_HEIGHTS = { gallery: { x: [3, 11], y: [10, 18] }, wall: { x: 14, y: [8, 13] }, sand: { x: [17, 23], y: [18, 25] }, start: { gallery: { x: 7, y: 22, facing: "up" }, sand: { x: 20, y: 27, facing: "up" } } };
export function stampAdventureHeights(map) {
  stampTestTile(map);
  const W = map.width || 32, H = ADVENTURE_HEIGHTS, put = (x, y, t) => { map.tiles[y * W + x] = { x, y, detail: 0, ...t }; };
  const [gx0, gx1] = H.gallery.x, [gy0, gy1] = H.gallery.y;
  for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) { const ring = Math.min(x - gx0, gx1 - x, y - gy0, gy1 - y), elev = ring >= 3 ? 3 : ring >= 2 ? 2 : 1; put(x, y, { kind: "alpineGrass", blocked: false, elev, landscape: "mountains" }); }
  const mid = Math.round((gy0 + gy1) / 2); for (let i = 0; i < 4; i++) put(gx0 + i, mid, { kind: "mountainTrail", blocked: false, elev: Math.min(3, i + 1), landscape: "mountains", slope: true }); // stairs up the west face
  for (let y = H.wall.y[0]; y <= H.wall.y[1]; y++) put(H.wall.x, y, { kind: "crag", blocked: true, elev: 0, landscape: "mountains" });
  for (let y = H.sand.y[0]; y <= H.sand.y[1]; y++) for (let x = H.sand.x[0]; x <= H.sand.x[1]; x++) put(x, y, { kind: "sand", blocked: false, elev: 0, landscape: "desert" });
  map.objects = (map.objects || []).filter((o) => { const t = map.tiles[Math.round(o.y) * W + Math.round(o.x)]; return o.id === "test-tile-crossing" || !(t && (t.elev > 0 || t.kind === "sand" || t.kind === "crag")); });
  map.name = "Adventure heights"; return map;
}
function adventureHeightsFixture(now, kind = "") {
  const base = testTileFixture(now), { game } = base; stampAdventureHeights(game.map); Object.assign(game.player, ["sinkmaw", "cinderKite", "lamplighter", "spindriftMedusa", "lakeGlider"].includes(kind) ? ADVENTURE_HEIGHTS.start.sand : ADVENTURE_HEIGHTS.start.gallery); game.sync();
  return { ...base, label: "Adventure heights" };
}
// Placement by habitat (adventure-creatures.ts adventureSpawnSpot) on an overworld map: open, safe floor, never a doorway, stairs, chest or object.
function adventureArea(map) {
  const W = map.width || 32, H = map.height || 32, at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? map.tiles[Math.round(y) * W + Math.round(x)] : null), objs = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`));
  return { width: W, height: H, open: (x, y) => { const t = at(Math.round(x), Math.round(y)); return !!t && !t.blocked && !t.structure && !t.pit && !t.hole && !LETHAL_KINDS.has(t.kind); }, level: (x, y) => at(Math.round(x), Math.round(y))?.elev || 0,
    safe: (x, y) => { const t = at(x, y); return !!t && !t.doorway && !t.stairs && !t.slope && !objs.has(`${x},${y}`); } };
}
function combatKind(scenario) {
  const packBoss = scenario.startsWith('pack-boss-') && isPackKind(scenario.slice(10)), patternScenario = scenario.startsWith('pattern-');
  return { packBoss, patternScenario, kind: packBoss ? scenario.slice(10) : patternScenario ? (scenario.includes('elite') ? 'hollowMarshal' : 'ashling') : CREATURES.some(q => q.id === scenario) ? scenario : "ashling" };
}
// An overworld environment (the test tile or a landscape section): the creature stands a few tiles from the Wayfarer.
function overworldCombat(scenario, variant, base, now) {
  const { packBoss, kind } = combatKind(scenario), { game } = base, W = game.map.width || 32, p = game.player;
  if (isAdventureKind(kind)) { // by habitat (perch, vantage, sand, sky), regionally scaled through the one helper
    const area = adventureArea(game.map), used = [], count = packBoss ? 1 : 1 + Math.min(2, Math.max(0, variant % 3));
    game.enemies = [];
    for (let i = 0; i < count; i++) { const at = adventureSpawnSpot(area, kind, p, used); if (!at) break; used.push(at); const e = game.scaleToRegion(game.createEnemyFromSpawn({ id: `proving:combat:${kind}:${variant}:${i}`, kind, x: at.x, y: at.y, boss: packBoss }, "overworld")); e.aggro = true; game.enemies.push(e); }
    game.sync();
    return { ...base, lab: "combat", scenario, label: `${MONSTER_PACK[kind].name} in ${base.label || game.map.name || "the overworld"}`, variant, diagnostics: { combatKind: kind, quantity: game.enemies.length, adventure: true } };
  }
  const open = game.map.tiles.filter((t) => !t.blocked && !t.structure && !t.slope && !(t.elev > 0) && t.x > 2 && t.y > 2 && t.x < W - 3 && t.y < 29 && Math.hypot(t.x - p.x, t.y - p.y) >= 4 && Math.hypot(t.x - p.x, t.y - p.y) <= 9);
  const count = packBoss ? 1 : scenario === 'pattern-multiple-attackers' ? 6 : 1 + Math.min(5, Math.max(0, variant % 6));
  game.enemies = Array.from({ length: Math.min(count, open.length) }, (_, i) => { const t = open[(i * 13 + variant) % open.length]; return game.createEnemyFromSpawn({ id: `proving:combat:${kind}:${variant}:${i}`, kind, x: t.x, y: t.y, boss: packBoss || !!ELITE_DEFINITIONS[kind], ...(kind === "gateRevenant" ? { gatePredator: true } : {}) }, "overworld"); });
  for (const e of game.enemies) e.aggro = true;
  game.sync();
  return { ...base, lab: "combat", scenario, label: `${kind} in ${base.label || game.map.name || "the overworld"}`, variant, diagnostics: { combatKind: kind, quantity: game.enemies.length } };
}
function combatFixture(scenario, seed, variant, now, environment = "dungeon-hollow") {
  const env = COMBAT_ENVIRONMENTS.some((q) => q.id === environment) ? environment : "dungeon-hollow";
  if (env === "test-tile") return { ...overworldCombat(scenario, variant, testTileFixture(now), now), environment: env, testTile: true };
  if (env === "adventure-heights") return { ...overworldCombat(scenario, variant, adventureHeightsFixture(now, combatKind(scenario).kind), now), environment: env, testTile: true };
  if (env.startsWith("land-")) return { ...overworldCombat(scenario, variant, landscapeFixture(env.slice(5), seed, now), now), environment: env };
  if (env.startsWith("arena-")) return { ...arenaCombat(scenario, seed, variant, now, env.slice(6)), environment: env };
  return { ...dungeonCombat(scenario, seed, variant, now, env.slice(8)), environment: env };
}
function arenaCombat(scenario, seed, variant, now, family) {
  const { kind } = combatKind(scenario), id = `proving:combat:${kind}:${variant}:arena`, map = generateBespokeArena(seed, id, { kind: "persistent", family });
  const open = map.tiles.filter((t) => !t.blocked && Math.hypot(t.x - (map.entry?.x ?? 4), t.y - (map.entry?.y ?? 5)) >= 4);
  map.enemySpawns = [{ id: `${id}:0`, kind, x: open[variant % open.length].x, y: open[variant % open.length].y, boss: !!ELITE_DEFINITIONS[kind] }];
  return { lab: "combat", scenario, label: `${kind} in the ${family.replaceAll("-", " ")} arena`, seed, variant, production: true, ...gameForMap(seed, id, map, now) };
}
function dungeonCombat(scenario, seed, variant, now, recipe = "hollow") {
  const {packBoss,patternScenario,kind}=combatKind(scenario),id=`proving:combat:${kind}:${variant}${recipe==="hollow"?"":`:${recipe}`}`,map=generateVariedDungeon(seed,id,recipe);
  const open=map.tiles.filter(t=>!t.blocked&&t.x>7&&t.x<23&&t.y>6&&t.y<19);
  const count=packBoss?1:scenario==='pattern-multiple-attackers'?6:1+Math.min(5,Math.max(0,variant%6));
  map.enemySpawns=Array.from({length:count},(_,index)=>({id:`${id}:${index}`,kind,x:open[(index*13+variant)%open.length].x,y:open[(index*13+variant)%open.length].y,boss:packBoss||!!ELITE_DEFINITIONS[kind]}));
  map.name=`${kind} combat arena`;map.diagnostic={...map.diagnostic,combatKind:kind,quantity:map.enemySpawns.length};
  const base=gameForMap(seed,id,map,now);if(patternScenario){const ids=scenario==='pattern-elite-combination'?['slam','lunge']:scenario==='pattern-multiple-attackers'||scenario==='pattern-wall-interruption'?['lunge']:scenario.replace('pattern-','').split('+');for(const e of base.game.enemies){e.meleePatterns=ids;e.range=0;e.cooldown=0}base.diagnostics={meleePatterns:ids,wallInterruption:scenario==='pattern-wall-interruption',attackPhase:base.game.enemies[0]?.meleePhase||null,activeEncounterCap:32}}
  return {lab:"combat",scenario,label:map.name,seed,variant,production:true,...base,diagnostics:base.diagnostics||null};
}

function findNavigationRegion(seed,kind,index=0){const found=[];for(let radius=1;radius<=20;radius++)for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){if(Math.max(Math.abs(x),Math.abs(y))!==radius)continue;const map=generateRegion(seed,x,y,1),object=map.objects.find(o=>o.kind===kind);if(object&&!found.some(q=>q.rx===x&&q.ry===y)){found.push({rx:x,ry:y,map,object});if(found.length>index)return found[index]}}throw new Error(`No ${kind} fixture found`)}
function navigationFixture(scenario,seed,now){const kind=scenario.includes("rest-point")?"shrine":scenario==="broken-observatory"?"ruinMarker":"checkpoint",site=findNavigationRegion(seed,kind),{save,game}=gameForOverworld(seed,site.rx,site.ry,now);game.map=site.map;const object=game.map.objects.find(o=>o.id===site.object.id);game.player.x=object.x;game.player.y=object.y+1;
 const diagnostics={semanticRole:object.semanticRole,spriteIdentity:object.spriteIdentity,atlasIcon:object.atlasIcon,fastTravelEligible:object.fastTravelEligible,respawnEligible:object.respawnEligible,latticeSize:WAYGLASS_LATTICE_SIZE,latticeAnchor:wayglassLatticeAnchor(seed,site.rx,site.ry,1),migrationSource:null};
 if(["activated-wayglass","travel-pair","save-reconstruction"].includes(scenario)){object.state="active";save.checkpoints[`${site.rx},${site.ry}`]={rx:site.rx,ry:site.ry,x:object.x,y:object.y,name:object.name};save.activeCheckpoint=save.checkpoints[`${site.rx},${site.ry}`]}
 if(scenario==="travel-pair"){const second=findNavigationRegion(seed,"checkpoint",1);save.checkpoints[`${second.rx},${second.ry}`]={rx:second.rx,ry:second.ry,x:second.object.x,y:second.object.y,name:second.object.name};diagnostics.travelDestinations=Object.keys(save.checkpoints)}
 if(scenario==="activated-rest-point"){save.activeCheckpoint={rx:site.rx,ry:site.ry,x:object.x,y:object.y,name:object.name};save.worldFlags[`rest:${site.rx},${site.ry}:${object.id}`]=true}
 if(["manual-waypoint","dual-compass"].includes(scenario))save.manualWaypoint={kind:"section",area:"overworld",rx:site.rx+2,ry:site.ry+1,label:"Manual test waypoint"};
 if(["hunt-guidance","dual-compass"].includes(scenario)){save.viewport.activeHuntId="lab-hunt";save.viewport.contracts["lab-hunt"]={id:"lab-hunt",title:"Proving Hunt",status:"tracking",target:{rx:site.rx-3,ry:site.ry+2}};setCompassChoice(save,{follow:{kind:"hunt",id:"lab-hunt"}})}/* 2026-11-19 (Tim): a hunt drives the compass only when chosen; the lab's hunt stands for one accepted */
 if(scenario==="manual-waypoint")setCompassChoice(save,{follow:{kind:"marker",id:"waypoint"}});/* 2026-11-19: markers are opt-in; this lab's waypoint is the chosen one */
 if(scenario==="quest-guidance")save.narrative.facts["crossing.objective"]=true;
 if(scenario==="death-marker")save.lastDeath={schema:1,sequence:1,areaKind:"overworld",rx:site.rx,ry:site.ry,x:object.x+2,y:object.y,label:"Last death",valid:true};
 if(scenario==="save-reconstruction"){const restored=roundTripScratch(save);diagnostics.reconstructed={checkpointKeys:Object.keys(restored.checkpoints),activeCheckpoint:restored.activeCheckpoint}}
 if(scenario==="legacy-migration"){const migrated=migrateSave({version:9,seed,checkpoint:save.activeCheckpoint,checkpoints:save.checkpoints,waypoint:{rx:site.rx+1,ry:site.ry+1}});diagnostics.migrationSource="save-v9";diagnostics.migrated={checkpointKeys:Object.keys(migrated.checkpoints),manualWaypoint:migrated.manualWaypoint}}
 if(scenario==="drought-corpus"){let wayglasses=0,rests=0,maxDistance=0,points=[];for(let y=-30;y<=30;y++)for(let x=-30;x<=30;x++){const map=generateRegion(seed,x,y,1);if(map.objects.some(o=>o.kind==="checkpoint")){wayglasses++;points.push({x,y})}if(map.objects.some(o=>o.kind==="shrine"))rests++}for(let y=-25;y<=25;y++)for(let x=-25;x<=25;x++)maxDistance=Math.max(maxDistance,Math.min(...points.map(p=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y)))));Object.assign(diagnostics,{corpusSections:3721,wayglasses,restPoints:rests,wayglassRate:wayglasses/3721,restRate:rests/3721,maxChebyshevDistance:maxDistance})}
 game.sync();return{lab:"wayglass",scenario,label:WAYGLASS_SCENARIOS.find(q=>q.id===scenario)?.label||scenario,seed,variant:0,save,game,primary:object,production:true,diagnostics};}

function environmentFixture(scenario,seed,variant,now){if(scenario.startsWith("arena-")||scenario.includes("arena")||scenario.includes("domain")){const family=scenario.startsWith("arena-")?scenario.slice(6):scenario.startsWith("rootbound")?"rootbound-crown":"sentinel-manufactory",id=`proving:environment:${scenario}:${variant}`,map=generateBespokeArena(seed,id,{kind:scenario.startsWith("temporary")?"temporary":"persistent",family});const base=gameForMap(seed,id,map,now);return{lab:"environment",scenario,label:map.name,seed,variant,production:true,diagnostics:{arenaFamily:map.arenaFamily,lifecycle:map.arenaKind,persistence:map.arenaKind==="persistent"},...base}}const spec=SHELTERS.find(q=>q.id===scenario)||SHELTERS.find(q=>q.id==="fortress-district"),base=shelterFixture(spec.id,seed,now);return{...base,lab:"environment",scenario,label:spec.label,diagnostics:{district:base.game.map.district,structureDiagnostics:base.game.map.structureDiagnostics}}}

// This fixture selects a natural production section and legal player start only.
// The Lantern's spawn, borrowed kit, cooldowns, selector and leap are never replaced.
export function naturalLanternRecoveryFixture(now = 0) {
  const save = scratchSave(RECOVERY_CONTEXT.seed);
  Object.assign(save.session, { area: 'overworld', rx: 7, ry: 4, x: 10, y: 20 });
  Object.assign(save.position, { area: 'overworld', rx: 7, ry: 4, x: 10, y: 20 });
  const game = new Game(save, now); game.installSystems();
  const actor = naturalLanternRecoveryActor(game);
  if (!actor || actor.kind !== 'graveLantern' || actor.hybridAttack !== 'leapSlam' || !actor.packAttacks?.includes('leapSlam'))
    throw new Error('The natural Lantern recovery witness was not generated; no substitute is allowed.');
  game.message = 'Natural Lantern recovery: Capture next natural leap watches real AI, pauses it, and saves only this candidate scratch checkpoint.';
  return naturalRecoveryFixture(game);
}
function naturalRecoveryFixture(game) {
  return { lab: RECOVERY_CONTEXT.lab, scenario: RECOVERY_CONTEXT.scenario, label: 'Natural Lantern borrowed-leap recovery',
    seed: RECOVERY_CONTEXT.seed, variant: 0, save: game.save, game, production: true, recoveryContext: RECOVERY_CONTEXT,
    diagnostics: { recovery: naturalLanternRecoveryWitness(game) } };
}
export function naturalLanternRecoveryActor(game) {
  if (game?.area !== 'overworld' || game.rx !== 7 || game.ry !== 4 || game.save?.seed !== RECOVERY_CONTEXT.seed) return null;
  return game.enemies?.find(e => e.id === RECOVERY_CONTEXT.actorId) || null;
}
export function naturalLanternRecoveryReady(game) {
  const e = naturalLanternRecoveryActor(game);
  return !!(e && e.kind === 'graveLantern' && e.hybridAttack === 'leapSlam' && e.packAttacks?.includes('leapSlam') &&
    !e.dead && e.hp > 0 && game.player.hp > 0 && e.pack?.attack === 'leapSlam' && e.pack.phase === 'active' &&
    e.aloft === true && Number.isFinite(e.hopLift) && e.hopLift > 0 &&
    footprintOpen(game.map, game.map.width || 32, e.x, e.y) &&
    footprintOpen(game.map, game.map.width || 32, game.player.x, game.player.y, false, false, false, true));
}
export function naturalLanternRecoveryWitness(game) {
  const e = naturalLanternRecoveryActor(game);
  return { seed: game?.save?.seed, rx: game?.rx, ry: game?.ry, areaStateId: game?.areaStateId?.(), paused: !!game?.paused,
    player: game?.player ? { x: game.player.x, y: game.player.y, hp: game.player.hp } : null,
    qualifies: naturalLanternRecoveryReady(game),
    stableEnemyFootprint: !!e && footprintOpen(game.map, game.map.width || 32, e.x, e.y),
    stablePlayerFootprint: !!game?.player && footprintOpen(game.map, game.map.width || 32, game.player.x, game.player.y, false, false, false, true), id: e?.id || null, kind: e?.kind || null,
    hybridAttack: e?.hybridAttack || null, packAttacks: e?.packAttacks?.slice() || [],
    x: e?.x, y: e?.y, hp: e?.hp, attack: e?.pack?.attack ?? null, phase: e?.pack?.phase ?? null,
    hopLift: Number.isFinite(e?.hopLift) ? e.hopLift : null, aloft: e?.aloft === true,
    cooldowns: e?.pack?.cd ? { ...e.pack.cd } : {}, materialContact: e ? ordinaryContactEnemy(e) : false };
}
export function restoreNaturalLanternRecoveryFixture(save, before, now = 0) {
  const game = new Game(save, now); game.installSystems();
  const after = naturalLanternRecoveryWitness(game), actor = naturalLanternRecoveryActor(game);
  const sameCooldowns = !!actor?.pack?.cd && Object.keys(before.cooldowns || {}).length === Object.keys(actor.pack.cd).length &&
    Object.entries(before.cooldowns || {}).every(([key, value]) => actor.pack.cd[key] === value);
  const checks = { sameSeedSection: game.save.seed === RECOVERY_CONTEXT.seed && game.area === 'overworld' && game.rx === 7 && game.ry === 4,
    sameActorKit: actor?.kind === 'graveLantern' && actor.hybridAttack === 'leapSlam' && actor.packAttacks?.includes('leapSlam'),
    sameActorPositionAndHP: !!actor && actor.x === before.x && actor.y === before.y && actor.hp === before.hp,
    samePlayerPositionAndHP: game.player.x === before.player?.x && game.player.y === before.player?.y && game.player.hp === before.player?.hp,
    sameCooldowns, retainedPause: game.paused === true, resetAttack: actor?.pack?.attack === null && actor.pack.phase === null,
    clearedLift: actor?.hopLift === 0 && actor.aloft === false, materialContact: after.materialContact === true };
  const fixture = naturalRecoveryFixture(game);
  fixture.diagnostics.restoration = { passed: Object.values(checks).every(Boolean), checks, before, after };
  return fixture;
}

function questTokenRecoveryDiagnostics(fixture) {
  const { save, game } = fixture, q = questState(save, "glyph-mine"), tokens = q?.tokens || [], realmId = save.session?.seedRealm?.id || null;
  const collected = stepCount(save, "glyph-mine", "wraiths"), need = 5;
  return { quest: "glyph-mine", questCount: collected, tokenQuota: { need, lying: tokens.length, remaining: Math.max(0, need - collected - tokens.length) },
    orphanCount: tokens.filter((t) => String(t.area || "").startsWith("seedrealm:") && t.area !== realmId).length, realmId,
    replacementTokens: game.map?.objects?.filter((o) => o.kind === "questToken" && o.quest === "glyph-mine").length || 0,
    compassUnchanged: JSON.stringify(save.guidance || null) === fixture.questTokenRecovery.compassBefore };
}

function questTokenRecoveryFixture(seed, now) {
  const save = scratchSave(seed), compassBefore = JSON.stringify(save.guidance || null); openQuest(save, "glyph-mine"); ensureSeeds(save).pumice = 2;
  const game = new Game(save, now); game.installSystems(); game.loadArea("overworld", false);
  const shrine = () => ({ id: `proving:quest-token-shrine:${ensureSeeds(save).used.pumice}`, kind: "watcherTomb", name: "Watcher's Shrine", x: game.player.x, y: game.player.y, state: "sealed", actions: ["touch"], where: "field" });
  let tomb = shrine(); game.map.objects.push(tomb);
  if (!game.enterSeedRealm(tomb, "pumice").ok) throw new Error("The recovery lab could not enter its first Pumice realm.");
  const endedRealmId = game.areaId(); game.enemies = [];
  for (let i = 0; i < 5; i++) {
    const wraith = game.createEnemyFromSpawn({ id: `proving:lost-vein-wraith:${i}`, kind: "veinWraith", x: game.player.x + 1, y: game.player.y }, "dungeon");
    game.enemies.push(wraith); wraith.hp = 0; wraith.dead = true; game.defeatEnemy(wraith);
  }
  const orphanBefore = questState(save, "glyph-mine").tokens.length;
  game.leaveSeedRealm();
  tomb = shrine(); game.map.objects.push(tomb);
  if (!game.enterSeedRealm(tomb, "pumice").ok) throw new Error("The recovery lab could not enter its replacement Pumice realm.");
  const spot = game.map.tiles.find((t) => !t.blocked && !t.environment && Math.hypot(t.x - game.player.x, t.y - game.player.y) >= 2 && Math.hypot(t.x - game.player.x, t.y - game.player.y) <= 4) || { x: game.player.x + 2, y: game.player.y };
  const wraith = game.createEnemyFromSpawn({ id: "proving:replacement-vein-wraith", kind: "veinWraith", x: spot.x, y: spot.y }, "dungeon");
  Object.assign(wraith, { hp: 1, maxHp: 1, damage: 0, cooldown: 99, passiveBehavior: "practice", aggro: false }); game.enemies = [wraith];
  const fixture = { lab: "recovery", scenario: "quest-token-recovery", label: "Quest token recovery · Hollow Husk", seed, variant: 0, save, game, production: true,
    primary: { x: game.player.x, y: game.player.y }, questTokenRecovery: { endedRealmId, orphanBefore, compassBefore },
    diagnostics: {}, developerHint: "The previous Hollow Husk ended with five sigils uncollected; its orphan records are repaired. Defeat the nearby harmless Vein Wraith, then Act on the replacement Vein Sigil." };
  fixture.diagnostics.questTokenRecovery = { endedRealmId, orphanBefore, ...questTokenRecoveryDiagnostics(fixture) };
  return fixture;
}

function stateFixture(lab,scenario,seed,variant,now){const {save,game}=gameForOverworld(seed,0,0,now),diagnostics={state:scenario,scratch:true};if(lab==="hunts"){if(scenario!=="empty-viewport"){save.viewport.activeHuntId="lab-hunt";save.viewport.contracts["lab-hunt"]={id:"lab-hunt",title:"Diagnostic Hunt",status:scenario.includes("completed")?"completed":scenario.includes("failed")?"failed":scenario.includes("located")?"target-located":"tracking",target:{rx:3,ry:-2}}}Object.assign(diagnostics,{viewport:save.viewport,creatures:Object.keys(CREATURE_FORMS),elites:Object.keys(ELITE_DEFINITIONS)})}if(lab==="inventory"){save.inventory=Array.from({length:scenario==="full-pack"?60:12},(_,i)=>generateItem(`${seed}:lab-item:${scenario}:${i}`,1+i));const candidate=save.inventory[0];if(scenario==='empty-slot')save.equipment[candidate.slot]=null;if(scenario.includes('upgrade')){save.materials.weaponSphere=20;save.materials.armorSphere=20;const slot=scenario.startsWith('armor')?'armor':'primary';diagnostics.upgrade=upgradeEquipment(save,slot)}if(scenario==='insufficient-spheres')diagnostics.upgrade=upgradeEquipment(save,'primary');Object.assign(diagnostics,{comparison:compareItemStats(candidate,save.equipment[candidate.slot]),tiers:ITEM_TIERS,inventoryCount:save.inventory.length,equipment:save.equipment,currency:save.currency})}if(lab==="magic"){let value=36;const bandScenario=scenario.match(/^band-(.+)$/);if(bandScenario)value=APERTURE_BANDS.find(b=>b.id===bandScenario[1])?.threshold||0;save.perception.aperture=value;save.apertureBand=apertureBand(value).id;const skill=Object.values(APERTURE_SKILLS).find(q=>scenario.startsWith(q.id));if(skill){const rank=Number(scenario.match(/rank-(\d+)/)?.[1]||1);for(let i=0;i<rank;i++)learnApertureSkill(save,skill.id);save.magicSkills.selected=skill.id}if(scenario.startsWith('aerial-')){save.magicSkills.learned['aerial-step']=1;save.magicSkills.selected='aerial-step';game.activateApertureSkill('aerial-step')}Object.assign(diagnostics,{aperture:value,band:save.apertureBand,skill:save.magicSkills.selected,rank:save.magicSkills.selected?save.magicSkills.learned[save.magicSkills.selected]:0,active:save.magicSkills.active,cooldowns:save.magicSkills.cooldowns,skills:Object.keys(APERTURE_SKILLS)})}if(lab==="performance"){diagnostics.workload={enemySpawns:game.map.enemySpawns.length,objects:game.map.objects.length,tiles:game.map.tiles.length,preset:scenario}}if(lab==="recovery"){if(scenario.includes("death"))save.lastDeath={schema:1,sequence:1,areaKind:scenario.startsWith("dungeon")?"dungeon":"overworld",rx:0,ry:0,x:16,y:16,label:"Diagnostic death",valid:true};if(scenario==="serialized")diagnostics.roundTrip=roundTripScratch(save).version;if(scenario==="legacy-migration")diagnostics.migrated=migrateSave({version:9,seed,checkpoints:save.checkpoints}).version;if(scenario==="corrupted-state")diagnostics.recovered=migrateSave({version:13,seed,manualWaypoint:{rx:"bad"},checkpoints:null}).version}if(lab==="scenes"){save.scenes.pending=scenario==="idle"?[]:[{id:scenario,variant:variant%3,status:scenario==="interrupted"?"interrupted":"queued"}];diagnostics.scenes=save.scenes}if(lab==="records"){save.lastDeath={schema:1,sequence:1,areaKind:"overworld",rx:0,ry:0,x:18,y:18,label:"Diagnostic death",valid:true};save.codex.features[scenario]={encountered:1,name:scenario};Object.assign(diagnostics,{atlasSymbols:["checkpoint","shrine","ruinMarker","dungeon","lastDeath"],codex:save.codex})}game.sync();return{lab,scenario,label:scenario.replaceAll("-"," "),seed,variant,save,game,production:true,diagnostics}}

// The Treasure Annex Lab (treasure-annex.ts): a real ordinary crossing for the seed, pinned on the scratch save to hold an annex
// (`treasureAnnex` set before its first generation, so the roll is skipped; the plan is the production one), loaded through the
// production loader. Sealed scenarios stand just outside the threshold's reach, so walking in wakes it; woken ones stand at the
// threshold; shrine ones before the altar. "Close View" scenarios let this lab's crossings use Close View (CLOSE_VIEW_HOOKS.places,
// this page only); in play ordinary crossings stay in Standard View. Scratch state only.
const TREASURE_ANNEX_LAB = Object.keys(TREASURE_ANNEX.types).flatMap((type) => [
  { id: `${type}-threshold`, label: `${type === "lamps" ? "Lamp order" : type === "walkway" ? "Walkway" : "Maze"}: sealed, before the threshold`, type, stage: "sealed", at: "near" },
  { id: `${type}-woken`, label: `${type === "lamps" ? "Lamp order" : type === "walkway" ? "Walkway" : "Maze"}: woken, at the threshold`, type, stage: "woken", at: "threshold" },
  { id: `${type}-shrine`, label: `${type === "lamps" ? "Lamp order" : type === "walkway" ? "Walkway" : "Maze"}: open, before the altar`, type, stage: "open", at: "altar" },
  { id: `${type}-close-view`, label: `${type === "lamps" ? "Lamp order" : type === "walkway" ? "Walkway" : "Maze"}: woken, in Close View`, type, stage: "woken", at: "threshold", close: true },
]).concat([ // turning crossings (TURNING): a real one for the seed, its Wayfarer partway along the way to its shrine, the ground behind her turned that far
  { id: "turning-start", label: "Turning crossing: at its entry, as generated", turning: 0 },
  { id: "turning-flecks", label: "Turning crossing: first stage (gold flecks, warm light)", turning: 1 },
  { id: "turning-seams", label: "Turning crossing: second stage (gilt seams, lanterns, sigils)", turning: 2 },
  { id: "turning-gold", label: "Turning crossing: third stage (the paving turned)", turning: 3 },
  { id: "turning-close-view", label: "Turning crossing: third stage, in Close View", turning: 3, close: true },
]).concat([ // eye walls (EYE_WALL): a real walkway annex for the seed, pinned to an eye wall; she stands at its threshold, facing it
  { id: "eye-wall", label: "Eye wall: standing, facing it (hit it, shoot it or Act to open it)", type: "walkway", eye: true, stage: "sealed", at: "threshold" },
  { id: "eye-opened", label: "Eye wall: opened, at the threshold", type: "walkway", eye: true, stage: "open", at: "threshold" },
  { id: "eye-close-view", label: "Eye wall: standing, in Close View", type: "walkway", eye: true, stage: "sealed", at: "threshold", close: true },
]);
const LAB_TURNING_SITES = new Map();
export function findLabTurning(seed) {
  if (LAB_TURNING_SITES.has(seed)) return LAB_TURNING_SITES.get(seed);
  let found = null;
  for (let k = 0; k < 400 && !found; k++) {
    const rx = 3 + (k % 17), ry = -2 - Math.floor(k / 17), id = `dungeon:${seed}:g1:${rx}:${ry}:dungeon-gate`, scratch = scratchSave(seed);
    scratch.consequences.dungeons[id] = { turningAnnex: TURNING.version };
    const plan = generatePinnedDungeon(scratch, id)?.treasureAnnex; if (plan?.turning && plan.lanterns.length && plan.sigils.length) found = { id, rx, ry, plan };
  }
  LAB_TURNING_SITES.set(seed, found); return found;
}
// The reach a turning stage is shown at: past that stage's start and its widest stagger, so every tile behind her shows it.
export const labTurningReach = (plan, stage) => stage <= 0 ? 0 : Math.min(plan.depth - TREASURE_ANNEX.trigger.reach - 1, Math.ceil(TURNING.stages[stage - 1] * plan.depth + TURNING.stagger) + TURNING.lag + 1);
function turningFixture(spec, seed, now) {
  const found = findLabTurning(seed); if (!found) throw new Error(`No turning crossing found for seed ${seed}.`);
  const save = scratchSave(seed), back = { rx: found.rx, ry: found.ry, x: 16, y: 16 };
  if (spec.close) { save.closeView = true; ensureCloseView(save); }
  CLOSE_VIEW_HOOKS.places = spec.close ? Object.freeze({ ...CLOSE_VIEW_PLACES.allowed, crossing: true }) : null; // this page only
  Object.assign(save.session, { area: "overworld", rx: back.rx, ry: back.ry, x: 16, y: 16 }); Object.assign(save.position, { area: "overworld", rx: back.rx, ry: back.ry, x: 16, y: 16 });
  save.consequences.dungeons[found.id] = { turningAnnex: TURNING.version };
  const reach = labTurningReach(found.plan, spec.turning); if (reach > 0) ensureTreasureAnnexes(save).sites[found.id] = { stage: "sealed", lit: [], reach };
  const game = new Game(save, now); game.installSystems();
  save.session.activeDungeonId = found.id; save.session.dungeonReturn = back; game.loadArea("dungeon", false);
  const plan = game.map.treasureAnnex, F = turningField(game.map), W = game.map.width;
  // stand on the walk toward the shrine, `reach` steps in (back from the threshold along falling steps)
  let i = plan.threshold.y * W + plan.threshold.x;
  while (F.dist[i] > reach) { const x = i % W, y = (i - x) / W; let next = -1; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W + x + dx; if (F.dist[j] === F.dist[i] - 1) { next = j; break; } } if (next < 0) break; i = next; }
  const at = reach > 0 ? { x: i % W, y: (i - i % W) / W } : { x: Math.round(game.map.entry.x), y: Math.round(game.map.entry.y) };
  game.player.x = at.x; game.player.y = at.y; game._annexTile = at.y * W + at.x; game.sync(); game.updateDungeonDiscovery(true);
  return { lab: "treasure-annex", scenario: spec.id, label: spec.label, seed, variant: 0, save, game, production: true,
    diagnostics: { annex: { id: found.id, type: plan.type, style: plan.style, turning: plan.turning, stage: spec.turning, reach, threshold: plan.threshold, altar: plan.altar, depth: plan.depth, far: plan.far, lanterns: plan.lanterns.length, sigils: plan.sigils.length } } };
}
const LAB_ANNEX_SITES = new Map();
const labAnnexPin = (eye) => eye ? { treasureAnnex: TREASURE_ANNEX.version, annexEye: EYE_WALL.version } : { treasureAnnex: TREASURE_ANNEX.version };
export function findLabAnnex(seed, type, eye = false) {
  const key = `${seed}|${type}${eye ? "|eye" : ""}`; if (LAB_ANNEX_SITES.has(key)) return LAB_ANNEX_SITES.get(key);
  let found = null;
  for (let k = 0; k < 400 && !found; k++) {
    const rx = 3 + (k % 17), ry = -2 - Math.floor(k / 17), id = `dungeon:${seed}:g1:${rx}:${ry}:dungeon-gate`, scratch = scratchSave(seed);
    scratch.consequences.dungeons[id] = labAnnexPin(eye);
    const plan = generatePinnedDungeon(scratch, id)?.treasureAnnex; if (plan?.type === type) found = { id, rx, ry, plan };
  }
  LAB_ANNEX_SITES.set(key, found); return found;
}
function treasureAnnexFixture(scenario, seed, now) {
  const spec = TREASURE_ANNEX_LAB.find((q) => q.id === scenario) || TREASURE_ANNEX_LAB[0]; if (spec.turning !== undefined) return turningFixture(spec, seed, now);
  const found = findLabAnnex(seed, spec.type, !!spec.eye);
  if (!found) throw new Error(`No ${spec.type} annex found for seed ${seed}.`);
  const save = scratchSave(seed), back = { rx: found.rx, ry: found.ry, x: 16, y: 16 };
  if (spec.close) { save.closeView = true; ensureCloseView(save); }
  CLOSE_VIEW_HOOKS.places = spec.close ? Object.freeze({ ...CLOSE_VIEW_PLACES.allowed, crossing: true }) : null; // this page only
  Object.assign(save.session, { area: "overworld", rx: back.rx, ry: back.ry, x: 16, y: 16 }); Object.assign(save.position, { area: "overworld", rx: back.rx, ry: back.ry, x: 16, y: 16 });
  save.consequences.dungeons[found.id] = labAnnexPin(!!spec.eye);
  if (spec.stage !== "sealed") ensureTreasureAnnexes(save).sites[found.id] = { stage: spec.stage === "woken" && spec.type === "lamps" ? "woken" : "open", lit: [] };
  const game = new Game(save, now); game.installSystems();
  save.session.activeDungeonId = found.id; save.session.dungeonReturn = back; game.loadArea("dungeon", false);
  const plan = game.map.treasureAnnex, W = game.map.width, T = game.map.tiles;
  let at = plan.threshold;
  if (spec.at === "altar") { const [ix, iy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][plan.dir]; at = { x: plan.altar.x - ix, y: plan.altar.y - iy }; }
  if (spec.at === "near") { // the nearest floor, by walking, just past the threshold's reach
    const R = TREASURE_ANNEX.trigger.reach + 1, seen = new Set([plan.threshold.y * W + plan.threshold.x]), q = [plan.threshold];
    for (let n = 0; n < q.length; n++) { const p = q[n]; if (Math.max(Math.abs(p.x - plan.threshold.x), Math.abs(p.y - plan.threshold.y)) >= R) { at = p; break; } for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x + dx, y = p.y + dy, i = y * W + x; if (x < 0 || y < 0 || x >= W || seen.has(i) || !T[i] || T[i].blocked) continue; seen.add(i); q.push({ x, y }); } }
  }
  game.player.x = at.x; game.player.y = at.y; game._annexTile = at.y * W + at.x;
  if (spec.eye) game.player.facing = ["down", "right", "up", "left"][plan.dir]; // facing the eye wall
  game.sync(); game.updateDungeonDiscovery(true);
  return { lab: "treasure-annex", scenario: spec.id, label: spec.label, seed, variant: 0, save, game, production: true,
    diagnostics: { annex: { id: found.id, type: plan.type, style: plan.style, entry: plan.entry || "coffin", door: plan.door, stage: ensureTreasureAnnexes(save).sites[found.id]?.stage || "sealed", threshold: plan.threshold, altar: plan.altar, depth: plan.depth, far: plan.far } } };
}
export function createLabFixture({lab="shelters",scenario="",seed=DEFAULT_PROVING_SEED,variant=0,sizeProfile="standard",revealMode="normal",environment="dungeon-hollow",now=0}={}) {
  const cleanSeed=String(seed||DEFAULT_PROVING_SEED).slice(0,80),cleanVariant=Math.max(0,Math.min(999,Number(variant)||0));
  if(lab===RECOVERY_CONTEXT.lab&&scenario===RECOVERY_CONTEXT.scenario)return naturalLanternRecoveryFixture(now);
  if(lab==="recovery"&&scenario==="quest-token-recovery")return questTokenRecoveryFixture(cleanSeed,now);
  if(lab==="shelters")return shelterFixture(scenario,cleanSeed,now);
  if(lab==="test-tile")return BLOOD_BUS_LAB.some(q=>q.id===scenario)?bloodBusFixture(scenario,now):RELIC_HUNTER_LAB.some(q=>q.id===scenario)?relicHunterFixture(scenario,cleanSeed,now):CROWN_LAB.some(q=>q.id===scenario)?crownFixture(scenario,now):testTileFixture(now);
  if(lab==="close-view")return closeViewFixture(scenario,cleanSeed,now);
  if(lab==="moonbeam")return combatAssetFixture(scenario,cleanSeed,now,true);
  if(lab==="greatbow")return combatAssetFixture(scenario,cleanSeed,now,"greatbow");
  if(lab==="combat-assets")return combatAssetFixture(scenario,cleanSeed,now);
  if(lab==="creature-assets")return creatureAssetFixture(scenario,cleanSeed,now);
  if(lab==="triceratops-recovery")return triceratopsLab(TRICERATOPS_RECOVERY.find(q=>q.id===scenario)||TRICERATOPS_RECOVERY[0],cleanSeed,now);
  let fixture;
  if(lab==="ordinary-dungeon")fixture=ordinaryFixture(scenario,cleanSeed,cleanVariant,now,["compact","standard","extended"].includes(sizeProfile)?sizeProfile:"standard");
  else if(lab==="forge")fixture=forgeFixture(scenario,cleanSeed,cleanVariant,now);
  else if(lab==="underlands")fixture=underlandsFixture(scenario,cleanSeed,cleanVariant,now);
  else if(lab==="deep-dungeon")fixture=deepFixture(scenario,cleanSeed,cleanVariant,now);
  else if(lab==="threefold")fixture=deepFixture("threefold",cleanSeed,cleanVariant,now,true);
  else if(lab==="treasure-annex")fixture=treasureAnnexFixture(scenario,cleanSeed,now);
  else if(lab==="landscape")fixture=landscapeFixture(scenario,cleanSeed,now);
  else if(lab==="combat"){fixture=combatFixture(scenario,cleanSeed,cleanVariant,now,environment);if(fixture.game.area!=="dungeon")return fixture}
  else if(lab==="wayglass")return navigationFixture(WAYGLASS_SCENARIOS.some(q=>q.id===scenario)?scenario:"unactivated-wayglass",cleanSeed,now);
  else if(lab==="environment")return environmentFixture(scenario,cleanSeed,cleanVariant,now);
  else if(["hunts","inventory","magic","performance","recovery","scenes","records"].includes(lab))return stateFixture(lab,scenario||scenariosForLab(lab)[0]?.id,cleanSeed,cleanVariant,now);
  if(fixture){fixture.revealMode=["normal","explored","full"].includes(revealMode)?revealMode:"normal";const map=fixture.game.map,history=fixture.save.consequences.dungeons[fixture.game.areaId()],level=map.levelStableId||map.levelId||"root",prior=history?.discovery?.levels?.[level]||revealDungeonAt(map,[],map.entry?.x||4,map.entry?.y||5,0);applyDungeonDiscovery(map,prior,fixture.revealMode==="full"?"full":"normal");return fixture}
  throw new Error(`Laboratory ${lab} is not implemented.`);
}

export function labReport(fixture) {
  const {game}=fixture,map=game.map,primary=fixture.primary;
  if (fixture.crawl) fixture.diagnostics.crawl = { ...fixture.crawl, active: map === fixture.crawlMap };
  if (fixture.roomPadding) fixture.diagnostics.roomPadding = { ...fixture.roomPadding, active: map === fixture.roomPaddingMap };
  if(fixture.recoveryContext)fixture.diagnostics.recovery=naturalLanternRecoveryWitness(game);
  if(fixture.questTokenRecovery)fixture.diagnostics.questTokenRecovery={...fixture.diagnostics.questTokenRecovery,...questTokenRecoveryDiagnostics(fixture)};
  if (fixture.adoptionSpec) fixture.diagnostics.routingAdoption=routingAdoptionReceipt(fixture);
  if(fixture.diagnostics?.routing) fixture.diagnostics.routing.floor={id:map.id,grammar:map.building?.routing?.grammar||null,rooms:map.building?.routing?.nodes?.length||0,optional:map.building?.optionalRoute||map.building?.optionalRoutes||null,appearance:map.building?.appearance||map.greatBuilding?.appearance||null};
  if (fixture.buildPractice) {
    const p = game.player;
    fixture.diagnostics.buildState = { selected: game.save.build.kind, available: activeBuildKind(game.save), materials: { wood: game.save.materials.wood, stone: game.save.materials.stone },
      supportLevel: elevationAt(map, map.width, p.x, p.y), nativeSupport: interiorSurfaceHeight(map, p.x + .5, p.y + .75), closeView: game.save.closeView === true,
      records: game.builds.map(b => ({ kind: b.kind, x: b.x, y: b.y, life: Number(b.life.toFixed(2)), hits: b.hits, level: map.tiles[b.y * map.width + b.x]?.buildLevel || 0 })) };
  }
  const digTraversal=fixture.diagnostics?.traversal; if(digTraversal?.feature==="dig-return"&&digTraversal.found){const t=map.tiles[digTraversal.target.y*map.width+digTraversal.target.x];digTraversal.opened=!!t?.tunnel;digTraversal.liveElevation=t?.elev;digTraversal.storedSurface=game.save.digging?.surfaces?.[game.areaStateId()]?.[`${digTraversal.target.x},${digTraversal.target.y}`]||null;}
  return {mode:"developer-proving-ground",lab:fixture.lab,scenario:fixture.scenario,label:fixture.label,seed:fixture.seed,variant:fixture.variant,sizeProfile:fixture.sizeProfile||map.sizeProfile||null,revealMode:fixture.revealMode||"normal",production:fixture.production,scratch:true,area:game.area,identity:map.id||`${game.rx},${game.ry}`,recipe:map.recipe||map.district?.style||primary?.family||"overworld",developerHint:fixture.developerHint||null,diagnostics:fixture.diagnostics||null,topology:map.diagnostic||null,topologyHash:map.dungeonContract?.topologyHash||null,discovery:map.dungeonContract?dungeonDiscoveryReport(map):null,level:map.levelId||null,objectives:(map.objectives||[]).map(q=>({id:q.id,type:q.type,name:q.name})),structures:fixture.structures?.map(o=>({id:o.id,kind:o.kind,family:o.family,shape:o.shape,theme:o.theme,entrances:o.entrances?.length||0,interior:o.interior?.length||0,boundary:o.boundary?.length||0}))||[],hazards:map.objects.filter(o=>o.kind==="trap").map(o=>({id:o.id,type:o.trapType,x:o.x,y:o.y,direction:[o.dirX||0,o.dirY||0],warning:o.warningDuration||.7,damage:o.damage||14})),interactables:map.objects.filter(o=>o.actions?.length).map(o=>({id:o.id,kind:o.kind,state:o.state,actions:o.actions,semanticRole:o.semanticRole,spriteIdentity:o.spriteIdentity,atlasIcon:o.atlasIcon,fastTravelEligible:o.fastTravelEligible,respawnEligible:o.respawnEligible})),enemies:{total:game.enemies.length,alive:game.enemies.filter(e=>!e.dead).length,kinds:[...new Set(game.enemies.map(e=>e.kind))]},player:{x:Number(game.player.x.toFixed(2)),y:Number(game.player.y.toFixed(2)),hp:game.player.hp},performance:{...game.performanceStats}};
}

export function teleportTargets(fixture) {
  const map=fixture.game.map,targets=[];
  if (fixture.stillworksMap && map?.id === fixture.stillworksMap.id && map.pentArena === fixture.stillworksMap.pentArena) targets.push(...fixture.stillworksProbes);
  if (fixture.crawl && map === fixture.crawlMap) {
    targets.push({ id: "crawl-approach", label: "Crawl approach", ...fixture.crawl.approach });
  }
  if (fixture.roomPadding?.found && map === fixture.roomPaddingMap) {
    targets.push({ id: "room-clearance", label: "Room clearance approach", ...fixture.roomPadding.approach });
  }
  if(fixture.lab==="close-view"&&fixture.scenario==="terrain-dig-return"&&fixture.diagnostics?.traversal?.found)targets.push({id:"excavation-ramp",label:"Excavation ramp",x:fixture.diagnostics.traversal.origin.x,y:fixture.diagnostics.traversal.origin.y});
  if(["combat-assets","creature-assets","moonbeam","greatbow"].includes(fixture.lab)&&fixture.diagnostics?.placement?.player)targets.push({id:"gallery-start",label:"Gallery start",x:fixture.diagnostics.placement.player.x,y:fixture.diagnostics.placement.player.y});
  if(map.entry)targets.push({id:"entry",label:"Entrance",x:map.entry.x,y:map.entry.y});
  if(map.treasureAnnex){const A=map.treasureAnnex;targets.push({id:"annex-threshold",label:"Annex threshold",x:A.threshold.x,y:A.threshold.y},{id:"annex-door",label:"Annex door",x:A.door.x,y:A.door.y})} // the Treasure Annex Lab
  const foe=fixture.lab==="combat"&&fixture.game.enemies?.find(e=>!e.dead&&!e.ambient),near=foe&&map.tiles.find(t=>!t.blocked&&!t.environment&&!["canyon","river","dungeonWater","bridge"].includes(t.kind)&&Math.hypot(t.x-foe.x,t.y-foe.y)>=3&&Math.hypot(t.x-foe.x,t.y-foe.y)<=4.5);
  if(near)targets.push({id:"near-combatant",label:"Near the combatants",x:near.x,y:near.y});
  if(map.hub)targets.push({id:"hub",label:"Hub",x:map.hub.x,y:map.hub.y});
  for(const q of map.objectives||[])targets.push({id:q.id,label:q.name||q.id,x:q.x,y:q.y});
  for(const e of map.enemySpawns||[])if(e.boss||["gateWarden","objectiveGuardian","finalBoss"].includes(e.dungeonRole))targets.push({id:e.id||e.kind,label:e.dungeonRole||e.kind,x:e.x,y:e.y});
  const exit=map.objects.find(o=>o.kind==="exit");if(exit)targets.push({id:exit.id,label:"Exit",x:exit.x,y:exit.y});
  for(const o of map.objects||[])if(o.actions?.length&&!targets.some(q=>q.id===o.id))targets.push({id:o.id,label:o.name||o.semanticRole||o.kind,x:o.x,y:o.y});
  return targets.filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.y));
}

export function refreshTeleportOptions(select,targets,previousSignature="",makeOption=(label,value)=>new Option(label,value)){
  const signature=targets.map(q=>`${q.id}\u0000${q.label}`).join("\u0001");
  if(signature===previousSignature)return previousSignature;
  const selected=select.value;
  select.replaceChildren(makeOption("Select target…",""));
  for(const q of targets)select.add(makeOption(q.label,q.id));
  select.value=targets.some(q=>q.id===selected)?selected:"";
  return signature;
}

export function resolveTeleportTarget(targets,id){return targets.find(q=>q.id===id)||null}
