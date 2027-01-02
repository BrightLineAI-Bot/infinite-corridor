import { createSoundtrack } from "./soundtrack.js?v=r1576-4ffd8866bdf4";
import { SONGS } from "./soundtrack-songs.js?v=r1576-4ffd8866bdf4"; // the playlist's track names (Options -> Audio -> Now playing)
import { MusicDirector, sampleMusic, DUEL, NOW_PLAYING, nowPlayingCue, nowPlayingSeconds, PLAYLIST, readPlaylistState } from "./soundtrack-director.js?v=r1576-4ffd8866bdf4";
import { createBackgroundMusic } from "./background-music.js?v=r1576-4ffd8866bdf4"; // 2026-11-19: Music in background
import { createBattleSfx } from "./battle-sfx.js?v=r1576-4ffd8866bdf4"; import { BLOOD_GEM, bloodQuench } from "./blood-bus.js?v=r1576-4ffd8866bdf4"; import { BLOODSTORM, bloodstormOwned, bloodstormOn, craftBloodstorm, toggleBloodstorm } from "./bloodstorm.js?v=r1576-4ffd8866bdf4"; // the Bloodstorm: crafted at her forge from blood gems, switched there or in the Pack // the Blood Bus's blood gems at Sela's forge (2026-12-30) // the dino duel's sounds of battle (Tim, 2026-11-14)
import { drawStormAtlas } from "./stormwheel-render.js?v=r1576-4ffd8866bdf4"; import { drawBloodAtlas } from "./blood-bus-render.js?v=r1576-4ffd8866bdf4"; // the Blood Bus on the Atlas // the Stormwheel's storm cloud on the Atlas (2026-12-28 rework)
import { swingIndicator, drawSwingSweep } from "./melee-swing.js?v=r1576-4ffd8866bdf4"; // the weighted swing's sweep, on the Close View floor (2026-11-14)
import { BLEED } from "./bleed.js?v=r1576-4ffd8866bdf4"; // the bleed status line
import { FRAME_CYCLE, frameState } from "./vehicle-gates.js?v=r1576-4ffd8866bdf4"; // Tim, 2026-12-23: the Robot slot's round (robot, power suit, drone, unequipped)
import { CANYON } from "./canyon.js?v=r1576-4ffd8866bdf4"; // 2026-11-30: the Atlas marks craters once the robot is yours (crater-gate.ts)
import { swapPreset, stashForOtherPreset } from "./build-presets.js?v=r1576-4ffd8866bdf4"; // release 393; 541: preset gear
import { FRACTURED } from "./fractured.js?v=r1576-4ffd8866bdf4"; // release 651: Fractured mode
import { equipFromSling } from "./sling.js?v=r1576-4ffd8866bdf4"; // release 543
import { surveyorChainPath, surveyorComplete } from "./surveyor.js?v=r1576-4ffd8866bdf4"; // release 551; 559
import { SMITHY, smithOpen, salvageItem, reforgeAffix, addSocket, masterwork, reforgePreview, SALVAGE_YIELD, setSalvageYield, salvageYieldMode, salvageYieldText } from "./smithy.js?v=r1576-4ffd8866bdf4";
import { MEAL, INGREDIENTS, INGREDIENT_IDS, mealName, mealPrice, mealPercent } from "./meals.js?v=r1576-4ffd8866bdf4"; // release 447
import { MARGINALIA, RULES as MARGIN_RULES, marginRun, ensureMarginalia } from "./marginalia.js?v=r1576-4ffd8866bdf4"; // release 459 // release 395 // release 315; 321: the drone
import { potionToDrink, POTIONS, SUPPLY_RECIPES, suppliesReady } from "./potions.js?v=r1576-4ffd8866bdf4"; // release 339; 341; supply recipes
import { BUILD, activeBuildKind } from "./building.js?v=r1576-4ffd8866bdf4";
import { TRICERATOPS_CONTROLS } from "./beast-mounts.js?v=r1576-4ffd8866bdf4";
import { forgeControlOf } from "./forge-mounts.js?v=r1576-4ffd8866bdf4"; // the Boss Forge's mounts (2026-12-29): their slot icons while riding // release 748: the stable
import { stageOf, tierCap, apertureCeiling, listenerKills, STAGES } from "./stages.js?v=r1576-4ffd8866bdf4";
import { drawRangedEffects as drawCombatEffects, VIEWPORT_CLOSED, VIEWPORT_QUIET_INPUT, viewportClosedTick, viewportClosedStage, viewportReopenStage, viewportNoiseFrames, drawViewportClosed } from "./combat-visuals.js?v=r1576-4ffd8866bdf4";
import { screenToWorld, drawWaymarkIcon, rendererDiagnostics } from "./renderer.js?v=r1576-4ffd8866bdf4";
import { standardAimTap } from "./renderer.js?v=r1576-4ffd8866bdf4"; // the aimed Rift Step and Shadow Clone tap, read on the surfaces as drawn (AIM_SURFACE)
import { shownInDungeon } from "./renderer.js?v=r1576-4ffd8866bdf4"; // the controller's standard-view target cycle skips foes a labyrinth's fog hides (input.ts PAD_STANDARD)
import { closeViewAimPick, closeViewTapPick, closeViewSurfacePick } from "./close-view.js?v=r1576-4ffd8866bdf4"; // roof decks: the aimed Rift Step's tap (RIFT_AIM_PLAY: the sky and wall faces too)
import { PLACE_LABEL_BOX, CLOSE_VIEW, CLOSE_VIEW_HOOKS, CLOSE_VIEW_PROPS, closeViewOn, closeViewSwitchStats, closeViewRenderDiagnostics, closeViewDrawsProps, closeViewPlaceAllowed, closeViewSteer, closeViewUnsteer, closeViewFeel, closeViewPadLook, closeViewShowing, closeViewCompassRotation, closeViewBodyFacingYaw, compassFacingStep, closeViewScreenToWorld, mountCloseViewControls, closeViewLookActive, closeViewLookLabel, closeViewLookToggle, closeViewLookSet, closeViewLookActions, closeViewLookGuard, closeViewLookZoomBy, closeViewHomeZoomTake, createLookHold, closeViewPrewarmDue, prewarmCloseView, prewarmCloseViewGL, MOVE_CAMERA } from "./close-view.js?v=r1576-4ffd8866bdf4"; // Close View (2026-11-06): interiors from behind the Wayfarer
import { renderTimings } from "./renderer.js?v=r1576-4ffd8866bdf4";
import { createProbe, createDodgeWatch, PROBE } from "./diagnostic-probe.js?v=r1576-4ffd8866bdf4";
import { vendorShop, buyFromVendor, walkerCrossingMap, shiftClocks, currentDungeonDoors, sectionTerrainCacheStats, greatTreeKnown, greatTreeProbe, pentagonSensed, restedWaystones, WAYSTONE_WARP, CROSSING_SIGIL, REGION_BANNER } from "./game.js?v=r1576-4ffd8866bdf4";
import { FIST_CALLOUT, fistStatusLevel, PERFECT_RHYTHM, rhythmStacks, rhythmLabel, rhythmLeft, rhythmFading } from "./brawler-spells.js?v=r1576-4ffd8866bdf4"; // Imbue Weapon: the Arcanum shows what it adds now; Essence Walk its costs
import { sectionAtlasColor, ATLAS_TILE_COLORS } from "./atlas-colors.js?v=r1576-4ffd8866bdf4";
import { sectionRegion, regionName, REGIONS, biomeFor } from "./landscape.js?v=r1576-4ffd8866bdf4"; // release 573; biomeFor: a section a tall tower's lookout charted
import { IMMERSION, immersionLevel, immersionUnlocked, immersionLabel, immersionActionLabel, immersionShrineText, immersionThreat, roman } from "./immersion.js?v=r1576-4ffd8866bdf4";
import { skylandLabel, SEEDS, seedCount, declaredMode, rerunLabel, SKY_MODES } from "./skylands.js?v=r1576-4ffd8866bdf4";
import { TALL_TOWERS, activeSeedHunts } from "./tall-towers.js?v=r1576-4ffd8866bdf4";
import { RELIC_TRADE, relicOffers, relicOfferId, priceText, isCanopyTrader } from "./relic-trade.js?v=r1576-4ffd8866bdf4"; import { RELIC_TRADE_MAKERS } from "./relic-drops-run.js?v=r1576-4ffd8866bdf4"; // relic trade (2026-12-24): the relic rows and the Bowerkin goods
import { RELIC_HUNTER, unfoundOnly } from "./relic-hunter.js?v=r1576-4ffd8866bdf4"; import { relicLaneWarm, relicPinHidden } from "./relic-hunter-run.js?v=r1576-4ffd8866bdf4"; // the spider's lane answers in idle time
import { stopSpiderVoice, readVoice, speakText } from "./hunter-voice.js?v=r1576-4ffd8866bdf4"; // the spider's voice stops with any pause (Relic Hunter "Talk", voice)
import { watchHunter, companionRows, openTalk, PACK_HOLD, packHoldActive } from "./hunter-watch.js?v=r1576-4ffd8866bdf4"; // the spider's memory and shared moments (Relic Hunter "Talk", phase 1) // the Relic Hunter: its card and its Pack row (2026-12-09)
import { redactTalkKey } from "./hunter-link.js?v=r1576-4ffd8866bdf4"; // Copy diagnostics never carries the spider's API key (Relic Hunter "Talk", phase 2)
import { calcineKey } from "./calcine.js?v=r1576-4ffd8866bdf4"; // the Calcine's outer quests: the Journal's lead and the compass
import { rescueGuidance } from "./hatchling.js?v=r1576-4ffd8866bdf4"; // the Triceratops hatchling: the Pack row, the Atlas marker and the compass // the seed hunts: the Atlas marker and the compass
import { wayfarerDamage } from "./combat.js?v=r1576-4ffd8866bdf4";
import { staggerClass, FRENZY, DANGER } from "./monster-pack.js?v=r1576-4ffd8866bdf4";
import { researchName } from "./bestiary-lore.js?v=r1576-4ffd8866bdf4"; // the arrival banner names the creature
import { DRIVERS_WHIP, WHIP_RECIPE, whipRecipeOpen, drawWhipLashes } from "./drivers-whip.js?v=r1576-4ffd8866bdf4";
import { BENDERS_GOURD, GOURD_RECIPE, gourdRecipeOpen } from "./benders-gourd.js?v=r1576-4ffd8866bdf4"; // the Bender's Gourd (2026-12-08): its forge row and its charge buzz
import { moonbeamHud } from "./moonbeam.js?v=r1576-4ffd8866bdf4";
import { drawMoonbeamIcon } from "./moonbeam-view.js?v=r1576-4ffd8866bdf4";
import { drawGreatbowIcon } from "./greatbow-view.js?v=r1576-4ffd8866bdf4"; // the Greatbow (2026-12-09)
import { greatbowHud } from "./greatbow.js?v=r1576-4ffd8866bdf4";
import { compassHud } from "./architects-compass.js?v=r1576-4ffd8866bdf4"; // the Architect's Compass (2026-12-12)
import { drawCompassIcon } from "./architects-compass-view.js?v=r1576-4ffd8866bdf4";
import { COMPASS_RECIPE, compassRecipeOpen } from "./architects-compass-find.js?v=r1576-4ffd8866bdf4";
import { GREATBOW_RECIPE, greatbowRecipeOpen } from "./greatbow-find.js?v=r1576-4ffd8866bdf4";
import { BLADE_RECIPE, INJECTOR_RECIPE, bladeRecipeOpen } from "./trephining-blade-find.js?v=r1576-4ffd8866bdf4"; import { injectorRecipeOpen } from "./injector-find.js?v=r1576-4ffd8866bdf4"; // the Trephining Blade and the Injector (2026-12-17)
import { bladeHud, bladeSwingLook } from "./trephining-blade-view.js?v=r1576-4ffd8866bdf4";
import { TREPHINING_BLADE } from "./trephining-blade.js?v=r1576-4ffd8866bdf4";
import { CHARNEL_CENSER } from "./charnel-censer.js?v=r1576-4ffd8866bdf4"; import { censerHud, censerSwingLook } from "./charnel-censer-view.js?v=r1576-4ffd8866bdf4"; import { CENSER_RECIPE, censerRecipeOpen } from "./charnel-censer-find.js?v=r1576-4ffd8866bdf4"; // the Charnel Censer (2026-12-30)
import { RAMPART_STAFF, faultLineOn } from "./rampart-staff.js?v=r1576-4ffd8866bdf4"; import { rampartHud, rampartSwingLook } from "./rampart-staff-view.js?v=r1576-4ffd8866bdf4"; import { RAMPART_RECIPE, rampartRecipeOpen } from "./rampart-staff-find.js?v=r1576-4ffd8866bdf4"; // the Rampart Staff (2026-12-18)
import { SKULL_CLAMP, REFRAINS, HARMONIES, clampHud, notesText, canticlesOf } from "./skull-clamp.js?v=r1576-4ffd8866bdf4"; import { CLAMP_RECIPE, clampRecipeOpen } from "./skull-clamp-find.js?v=r1576-4ffd8866bdf4"; // the Skull Clamp (2026-12-19)
import { isMoonbeam, isGreatbow, GREATBOW_NAME, isArchitectsCompass, COMPASS_NAME } from "./items.js?v=r1576-4ffd8866bdf4";
import { MOONBEAM_RECIPE, moonbeamRecipeOpen } from "./moonbeam-find.js?v=r1576-4ffd8866bdf4";
import { GOURD_LOOK, drawGourdIcon } from "./benders-gourd-view.js?v=r1576-4ffd8866bdf4"; // its item icon: the gourd upright, its framed writing in hand-drawn strokes
import { NUNCHAKU, nunchakuRecipeOpen, nunchakuLinked, nunchakuLinks, nextElement, linkCap, isNunchaku } from "./tool-nunchaku.js?v=r1576-4ffd8866bdf4"; // the Nunchaku (2026-12-07): its link pips and Sela's recipe
import { PLAGUE_MINES, MINES_RECIPE, minesRecipeOpen } from "./plague-mines.js?v=r1576-4ffd8866bdf4"; // Plague Mines (2026-11-29): its forge row // the Driver's Whip (2026-11-29): its forge row and its lash on the floor
import { isSkyHammer, sensesStacks, sensesBonus } from "./sky-hammer.js?v=r1576-4ffd8866bdf4"; import { ATLAS, drawAtlasStoneStd, hungerLabel, perfectStacks, isAtlasStone } from "./atlas-stone.js?v=r1576-4ffd8866bdf4"; /* the Atlas Stone (2026-12-03): its icon, the hunger and the perfect stacks on the buff line */ import { groundLeft, drawAsceticMask } from "./ascetic-headdress.js?v=r1576-4ffd8866bdf4"; // the Ascetic's Headdress (2026-11-30): its card line and Tainted Ground on the buff line
import { mysticArmorLeft } from "./storm-winder.js?v=r1576-4ffd8866bdf4"; // the Sky Crash's and Storm Winder's buffs on the HUD (2026-11-30)
import { STRIDER_RIG, STRIDER_RECIPE, forgeStriderRig, rebuildStriderRig, striderRecipeOpen, rigsKept } from "./strider-rig.js?v=r1576-4ffd8866bdf4"; // the Strider Rig (2026-11-30): Pack → Supplies, its forge row at Sela's
import { KI_BLAST_ITEM, forgeKiBlast, kiBlastOpen, kiBlastsCarried } from "./ki-blast.js?v=r1576-4ffd8866bdf4"; // the Ki Blast item (2026-11-29): Pack → Supplies, its forge row at Sela's // the Infector Mite (Pack → Supplies, a slot set to Item)
import { curseDef } from "./haunts.js?v=r1576-4ffd8866bdf4"; // release 737: the haunt curses on the HUD
import { landscapeAtlasColor, drawRockslides } from "./landscape-render.js?v=r1576-4ffd8866bdf4";
import { hashSeed } from "./random.js?v=r1576-4ffd8866bdf4";
import { wayfarerBody } from "./journey-start.js?v=r1576-4ffd8866bdf4"; // and the Wayfarer's body (presentation only)
import { hintFor } from "./progression.js?v=r1576-4ffd8866bdf4"; // Phase 4: how-to pages and hint text (docs/progression-design.md 4A)
import { listenerGated } from "./paths.js?v=r1576-4ffd8866bdf4"; // Paths, the progression view (part 1): the model, the locked reasons
import { HINT_BUDGET, HINT_MODES, hintMode, hintQueue, hintScan, offerHint, hintStep, dismissHint, packDot } from "./hints.js?v=r1576-4ffd8866bdf4"; // Phase 4: first-use hints
import { questOfFollow, questStep, questState } from "./quests.js?v=r1576-4ffd8866bdf4"; /* menus phase 3: the Quests page's Done */ // Phase 7: quests and thread rewards
import { refineView, REFINE_WORDS } from "./tesseract-refine.js?v=r1576-4ffd8866bdf4"; import { visceraShop, buyVisceraForm, buyVisceraRumour } from "./world-finds.js?v=r1576-4ffd8866bdf4"; // Phase 8: Divine Viscera at Sela's forge and every smith
import { compassCaption, noteFollow, leadDot } from "./leads.js?v=r1576-4ffd8866bdf4"; // Phase 4: leads, rumours, the first-session caption, the Journal dot
import { READINGS, bookProgress, readingAt, readingKnown, takeCompletedReading } from "./lore.js?v=r1576-4ffd8866bdf4";
import { hamletStands, legacyMouthHamlet, hamletIdentity } from "./settlements.js?v=r1576-4ffd8866bdf4";
import { linksKnown } from "./linked-dungeons.js?v=r1576-4ffd8866bdf4";
import { ATLAS_PENTAGONS, knownPentagons, pentagonOnSection, pentagonAtlasText, pentagonCorners, pentagonAtlasRadius, gearCompare } from "./atlas-view.js?v=r1576-4ffd8866bdf4";
// 2026-12-18 (an accurate Map key): every Atlas, world-view and dungeon-map mark is drawn by these shared drawers, which the Map key also uses.
import { drawAtlasGlyph, drawDeathGlyph, drawLinkedPair, drawAtlasPentagonShape, ATLAS_PIN, ATLAS_PIN_COLORS, drawAtlasPin, drawAtlasEdgeArrow, drawSurveyorChain, ATLAS_FRAMES, drawSectionFrame, ATLAS_ZONE, ATLAS_DOTS, drawAtlasDot, drawWorldCrossing, drawRelayWaiting, drawRelayNode, RELAY_MARKS, DUNGEON_MAP_COLORS, drawDungeonMapMark, drawDungeonBossMark, drawDungeonDoorMark, drawDungeonArrival, DUNGEON_ARRIVAL_COLOR, drawYouMark, atlasLegendEntries } from "./atlas-view.js?v=r1576-4ffd8866bdf4";
import { homeworldCentre } from "./machine-homeworld.js?v=r1576-4ffd8866bdf4"; // the Atlas: the Machine Queen's homeworld, an important place
import { ATLAS_PAGES, ATLAS_TIERS, tierLook, overviewFitCell, atlasAutoTier, tierSize, tierPage, pageOf, pageCentre, pageBounds, pageTitle, pageCompass, pageZoom, pageOpenZoom, atlasPageModel, modelPage, overviewOpen, overviewZoom, overviewScreen, overviewPageAt, octagonPath, pageOverviewImage, renderPageOverview, overviewClip, wayglassFinder, pageSummaryText, fitsWorldView, pageLandmarks, pageCells, drawOverviewTargets, pageOpenAt, knownBeastHomes, muralOpts, pageLabel, pageName, folioNumber, drawPageLabel, PAGE_MARKS, crownSlingCrown } from "./atlas-view.js?v=r1576-4ffd8866bdf4"; import { farRealmAt, FAR_DOMAINS, FAR_CIVS } from "./far-realms.js?v=r1576-4ffd8866bdf4"; // Atlas pages (2026-12-30)
import { zoneSections, ATLAS_ZOOM, clampZoom, sectionPixels, worldView, wayglassAtTap, exploredSections, boundsOf, frame as frameSections, panStep, atlasPlaces, MAP_MARKS, mapMarkAt, toggleMapMark, dungeonWayfinding, dungeonNavigationDoors, MENU_HUB, menuBackStep, worldModeOf, renderDungeonWayfindingPanel, compassGuidance, compassQuest, seedHuntObjectives, objectiveKey, compassMenuModel, COMPASS_ARRIVAL, compassTargetArrived, compassArrivalState, compassArrivalReset, compassArrivalStep, COMPASS_RIBBON, RIBBON_CARDINALS, RIBBON_SLOTS, ribbonLayout, compassReadoutState, compassReadout, compassDistanceText, ribbonArc, nearbyPlaces, compassDiscovery, senseRadius } from "./atlas-view.js?v=r1576-4ffd8866bdf4";
import { mouthTerritory, territoryCaption } from "./far-array.js?v=r1576-4ffd8866bdf4"; // MOUTH v4: the Atlas Territory overlay
import { GLIMPSES, glimpseFor, witnessGlimpse } from "./glimpses.js?v=r1576-4ffd8866bdf4";
import { startGlimpse, paintRule } from "./glimpse-render.js?v=r1576-4ffd8866bdf4";
import { ruleRows } from "./elders.js?v=r1576-4ffd8866bdf4";
import { relayRuleAt, crossingSection, knownRelaySections } from "./relay-network.js?v=r1576-4ffd8866bdf4";
import { scenePlaybackPlan,commitScene,queueScene } from "./scenes.js?v=r1576-4ffd8866bdf4";
import { watcherFollowKey } from "./watcher-gate.js?v=r1576-4ffd8866bdf4"; // the Watcher's arc, step 3: the gate's Lead and the compass key
import { hasPixelStory,storySequence,createStoryPainter,playTheatreEntry,fitCanvas } from "./pixel-story.js?v=r1576-4ffd8866bdf4";
import { createCaptureSceneRunner, holdSceneOnHide } from "./capture-scene-run.js?v=r1576-4ffd8866bdf4"; // capture scenes (2026-12-31): a first catch, forge or growth plays its pixel scene once // 2026-12-08: story scenes, the Sky Glimpse and the Scene Theatre in pixels
import { playThroneScene } from "./watcher-throne-scene.js?v=r1576-4ffd8866bdf4"; import { THRONE } from "./watcher-throne.js?v=r1576-4ffd8866bdf4"; // the Throne (2026-12-31): the scene as the Watcher's last life begins
function uiButton(label, click) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onclick = click;
  return b;
}
// Menu phase 3 (one control system, styles.css): a button's tier. "go" advances (a gold hairline), "danger" (Salvage,
// Delete) wears a muted red line that warms only on press; a plain button is the quiet secondary.
function ctl(b, tier) { b.classList.add(`ctl-${tier}`); return b; }
// Menus phase 5 (Tim: "the buy buttons... should all be the same size"): Buy, Equip and Strengthen take one fixed width
// (styles.css .ctl-fixed), so they line up down a list; a label with a cost after " · " keeps its verb on the first line.
function fixedWidth(b) { b.classList.add("ctl-fixed"); const t = b.textContent, i = t.indexOf(" · "); if (i > 0) { const small = document.createElement("small"); small.className = "ctl-sub"; small.textContent = t.slice(i); b.replaceChildren(t.slice(0, i), small); } return b; }
export function itemIconDescriptor(item, slot = item?.slot || "empty") {
  const name=String(item?.name||""),property=String(item?.property||"empty"),h=hashSeed(`${item?.id||name}:${property}:${item?.power||0}`),family=slot==="primary"?(isMoonbeam(item)?"moonbeam":isGreatbow(item)?"greatbow"/* the Greatbow */:isArchitectsCompass(item)?"compass"/* the Architect's Compass */:name.includes("Gourd")?"gourd"/* the Bender's Gourd */:name.includes("Staff")?"staff"/* the Quandrix Staff */:name.includes("Dagger")?"daggers":name.includes("Whip")?"whip"/* the Driver's Whip */:name.includes("Sky Crash")?"skyhammer"/* the Sky Crash */:name.includes("Ascetic")?"ascetic"/* the Ascetic's Headdress */:name.includes("Atlas")?"atlas"/* the Atlas Stone */:name.includes("Sentinel")?"rig"/* the Sentinel Rig */:name.includes("Pike")?"pike":name.includes("Cleaver")?"cleaver":"sword"):slot==="secondary"?(name.includes("Bombard")?"bombard":name.includes("Spindle")?"spindle":name.includes("Carbine")?"carbine"/* the Spark Coil at +6 */:name.includes("Plague")?"mines"/* Plague Mines */:name.includes("Zipcaster")?"rockets"/* the Zipcaster */:name.includes("Storm Winder")?"winder"/* the Storm Winder */:name.includes("Cloudfront")?"cloud"/* the Cloudfront (2026-12-04) */:"caster"):slot==="armor"?(name.includes("Mantle")?"mantle":"coat"):slot==="charm"?"charm":"empty",
    accent=name.match(/Carbine/i)?"#7fe7ff":name.match(/Gourd/i)?GOURD_LOOK.colors.mark/* the Gourd's yellow writing */:name.match(/Sentinel/i)?"#7fe7ff"/* the Sentinel Rig: its cyan core */:name.match(/Zipcaster/i)?"#ffc35a"/* the Zipcaster: its rockets' flame */:name.match(/Sky Crash/i)?"#ffd98a"/* the Sky Crash's star-glow */:name.match(/Ascetic/i)?"#e3b341"/* the Headdress's gold */:name.match(/Storm Winder/i)?"#7fd8ff"/* the Storm Winder's storm */:name.match(/Cloudfront/i)?"#9fd4ff"/* the Cloudfront's lightning */:name.match(/Plague/i)?"#9dff8a"/* Plague Mines: the pods' sickly green */:name.match(/Whip/i)?"#9dff8a"/* the Driver's Whip: its cracker's green */:name.match(/Quandrix/i)?"#b896cf":name.match(/Cinder|Ember|Kiln/i)?"#e47a48":name.match(/Glass|Needle/i)?"#72d7df":name.match(/Lumen|Rift|Quiet/i)?"#b28cda":({reach:"#7cc8b5",impact:"#d89a52",focus:"#a98bd4",quick:"#75cad8",blast:"#d56755",guard:"#d2ad68",stamina:"#7fbd8c",discovery:"#b28cda",steady:"#b8b1a2"}[property]||"#9e9b90");
  return{family,accent,rune:h%6,power:Math.max(0,Number(item?.power)||0),variant:(h>>>4)%4};
}
function gearIcon(item,slot){
  const q=itemIconDescriptor(item,slot),c=document.createElement("canvas"),hi=q.family==="gourd"?GOURD_LOOK.icon.scale:1;c.width=c.height=72*hi;const x=c.getContext("2d");if(x&&hi!==1)x.scale(hi,hi);/* the Gourd: drawn finer so its writing reads */c.className="gear-icon";c.dataset.family=q.family;c.dataset.accent=q.accent;c.setAttribute("role","img");c.setAttribute("aria-label",item?`${item.name} equipment icon`:`Empty ${slot} slot`);if(!x)return c;x.translate(36,36);x.lineCap="round";x.lineJoin="round";x.fillStyle="#11171b";x.strokeStyle="#665f52";x.lineWidth=2;x.beginPath();x.arc(0,0,31,0,7);x.fill();x.stroke();x.shadowColor=q.accent;x.shadowBlur=8;x.strokeStyle=q.accent;x.fillStyle=q.accent+"55";x.lineWidth=4;
  if(q.family==="sword"){x.beginPath();x.moveTo(-14,18);x.lineTo(15,-20);x.lineTo(20,-23);x.lineTo(18,-16);x.lineTo(-9,22);x.closePath();x.fill();x.stroke();x.beginPath();x.moveTo(-17,11);x.lineTo(-6,20);x.stroke();}
  else if(q.family==="moonbeam"){x.shadowBlur=0;drawMoonbeamIcon(x,0,0,64,false);}
  else if(q.family==="compass"){x.shadowBlur=0;drawCompassIcon(x,0,0,56);} // the Architect's Compass: brass and stone, its hooked leg
  else if(q.family==="greatbow"){x.shadowBlur=0;drawGreatbowIcon(x,0,0,60);} // the Greatbow: the bow with an arrow across it
  else if(q.family==="gourd"){x.shadowBlur=0;drawGourdIcon(x,0,0,70);} // the Bender's Gourd: upright, both writing groups framed (benders-gourd-view.ts GOURD_LOOK.icon)
  else if(q.family==="staff"){x.beginPath();x.moveTo(-18,24);x.lineTo(12,-14);x.stroke();x.beginPath();x.moveTo(15,-26);x.lineTo(22,-17);x.lineTo(15,-8);x.lineTo(8,-17);x.closePath();x.fill();x.stroke();} // the Quandrix Staff: a long shaft and a crystal head
  else if(q.family==="daggers"){for(const k of[1,-1]){x.beginPath();x.moveTo(-17*k,20);x.lineTo(12*k,-15);x.lineTo(16*k,-21);x.lineTo(15*k,-11);x.lineTo(-12*k,22);x.closePath();x.fill();x.stroke();}} // the Fourfold Daggers: two short blades crossed
  else if(q.family==="whip"){x.beginPath();x.moveTo(-20,22);x.lineTo(-11,12);x.stroke();x.beginPath();x.moveTo(-11,12);x.bezierCurveTo(10,-6,-14,-22,6,-20);x.quadraticCurveTo(22,-18,19,-4);x.stroke();x.beginPath();x.arc(19,-3,3,0,7);x.fill();} // the Driver's Whip: a short grip and the lash curling out to its cracker
  else if(q.family==="rig"){x.beginPath();x.rect(-6,-4,12,18);x.fill();x.stroke();for(const k of[1,-1]){x.beginPath();x.moveTo(5*k,-2);x.quadraticCurveTo(20*k,-20,22*k,4);x.stroke();x.beginPath();x.moveTo(22*k,4);x.lineTo(18*k,14);x.stroke();}x.beginPath();x.moveTo(0,-4);x.lineTo(0,-20);x.lineTo(10,-22);x.stroke();} // the Sentinel Rig: a harness plate, two arms reaching out and the cannon over it
  else if(q.family==="cloud"){x.beginPath();x.arc(-9,-6,9,Math.PI*.9,Math.PI*1.9);x.arc(3,-11,10,Math.PI*1.1,Math.PI*1.95);x.arc(13,-3,8,Math.PI*1.4,Math.PI*.4);x.lineTo(-14,5);x.arc(-12,-2,7,Math.PI*.5,Math.PI*1.2);x.closePath();x.fill();x.stroke();x.beginPath();x.moveTo(2,6);x.lineTo(-3,15);x.lineTo(3,15);x.lineTo(-2,25);x.stroke();} // the Cloudfront: a storm cloud and its bolt
  else if(q.family==="rockets"){for(const[cx,cy,a]of[[-10,8,-.9],[2,-2,-.6],[12,10,-1.1]]){x.save();x.translate(cx,cy);x.rotate(a);x.beginPath();x.rect(-3,-11,6,18);x.fill();x.stroke();x.beginPath();x.moveTo(-3,-11);x.lineTo(0,-17);x.lineTo(3,-11);x.stroke();x.restore();}} // the Zipcaster: three rockets in flight
  else if(q.family==="pike"){x.beginPath();x.moveTo(-19,23);x.lineTo(13,-17);x.stroke();x.beginPath();x.moveTo(13,-17);x.lineTo(23,-25);x.lineTo(19,-11);x.closePath();x.fill();x.stroke();}
  else if(q.family==="cleaver"){x.beginPath();x.moveTo(-19,23);x.lineTo(3,-5);x.stroke();x.beginPath();x.moveTo(2,-5);x.lineTo(7,-25);x.lineTo(23,-16);x.lineTo(12,1);x.closePath();x.fill();x.stroke();}
  else if(q.family==="caster"){x.beginPath();x.moveTo(-22,-5);x.lineTo(13,-5);x.lineTo(23,2);x.lineTo(8,7);x.lineTo(-20,7);x.closePath();x.fill();x.stroke();x.beginPath();x.moveTo(-2,8);x.lineTo(-7,20);x.stroke();}
  else if(q.family==="spindle"){x.beginPath();x.arc(-5,1,18,-1.1,1.15);x.stroke();x.beginPath();x.arc(8,-2,13,2.15,4.25);x.stroke();x.beginPath();x.arc(0,0,5,0,7);x.fill();}
  else if(q.family==="carbine"){x.beginPath();x.moveTo(-24,-3);x.lineTo(-6,-7);x.lineTo(24,-7);x.lineTo(24,-2);x.lineTo(-4,-1);x.lineTo(-8,4);x.lineTo(-22,6);x.closePath();x.fill();x.stroke();x.beginPath();x.moveTo(-9,0);x.lineTo(-13,16);x.stroke();for(const cx of[4,9,14]){x.beginPath();x.moveTo(cx,-10);x.lineTo(cx-2,1);x.stroke();}}/* the Carbine: a long barrel with a coil */
  else if(q.family==="atlas"){x.save();drawAtlasStoneStd(x,0,2,17,.5,.8,.6,.35,1,true);x.restore();} // the Atlas Stone: the granite sphere and its gold star-lines (atlas-stone.ts)
  else if(q.family==="ascetic"){x.save();drawAsceticMask(x,0,4,15,0,1);x.restore();} // the Ascetic's Headdress: its gold mask and crown of rays (ascetic-headdress.ts)
  else if(q.family==="skyhammer"){x.beginPath();x.moveTo(-18,22);x.lineTo(6,-6);x.stroke();x.beginPath();x.moveTo(2,-24);x.lineTo(16,-22);x.lineTo(24,-10);x.lineTo(20,2);x.lineTo(8,6);x.lineTo(-2,-2);x.lineTo(-4,-14);x.closePath();x.fill();x.stroke();x.beginPath();x.moveTo(4,-12);x.lineTo(12,-10);x.lineTo(16,-2);x.stroke();} // the Sky Crash: a haft and a broken lump of star-rock, a seam lit across it
  else if(q.family==="winder"){x.beginPath();x.arc(0,0,21,0,7);x.stroke();for(const k of[-10,0,10]){x.beginPath();x.moveTo(k,-Math.sqrt(441-k*k));x.lineTo(k,Math.sqrt(441-k*k));x.stroke();}x.beginPath();x.arc(0,0,7,0,7);x.fill();x.stroke();} // the Storm Winder: a round shield, planks, rim and boss
  else if(q.family==="mines"){for(const[cx,cy,r]of[[-9,6,11],[9,8,9],[1,-9,8]]){x.beginPath();x.ellipse(cx,cy,r,r*.72,0,0,7);x.fill();x.stroke();x.beginPath();x.moveTo(cx-r*.9,cy);x.lineTo(cx-r*1.35,cy-r*.35);x.moveTo(cx+r*.9,cy);x.lineTo(cx+r*1.35,cy-r*.35);x.stroke();}} // Plague Mines: three squat barbed pods
  else if(q.family==="bombard"){x.beginPath();x.arc(0,4,17,0,7);x.fill();x.stroke();x.beginPath();x.moveTo(8,-13);x.quadraticCurveTo(18,-24,23,-13);x.stroke();}
  else if(q.family==="mantle"||q.family==="coat"){x.beginPath();x.moveTo(-9,-21);x.lineTo(-22,-11);x.lineTo(-16,23);x.lineTo(0,16);x.lineTo(16,23);x.lineTo(22,-11);x.lineTo(9,-21);x.quadraticCurveTo(0,-12,-9,-21);x.closePath();x.fill();x.stroke();if(q.family==="coat"){x.beginPath();x.moveTo(0,-9);x.lineTo(0,17);x.stroke();}}
  else if(q.family==="charm"){x.beginPath();x.arc(0,0,20,0,7);x.stroke();x.rotate(q.variant*.18);x.beginPath();x.moveTo(0,-21);x.lineTo(6,-6);x.lineTo(21,0);x.lineTo(6,6);x.lineTo(0,21);x.lineTo(-6,6);x.lineTo(-21,0);x.lineTo(-6,-6);x.closePath();x.fill();x.stroke();}
  else{x.setLineDash([4,4]);x.beginPath();x.arc(0,0,18,0,7);x.stroke();x.beginPath();x.moveTo(-8,-8);x.lineTo(8,8);x.moveTo(8,-8);x.lineTo(-8,8);x.stroke()}
  x.setLineDash([]);x.shadowBlur=0;x.fillStyle=q.accent;x.font="bold 12px monospace";x.textAlign="center";x.fillText(["·","Ⅰ","Ⅱ","Ⅲ","Ⅳ","Ⅴ"][q.rune],0,5);for(let i=0;i<Math.min(5,Math.ceil(q.power/3));i++){x.globalAlpha=.55+i*.08;x.fillRect(-12+i*6,27,4,2)}x.globalAlpha=1;return c;
}
export function equipFromInventory(save, index) {
  const item = save.inventory[index];
  if (!item || !["primary", "secondary", "armor", "charm"].includes(item.slot))
    return false;
  const prior = save.equipment[item.slot] || null;
  save.equipment[item.slot] = { ...item };
  save.inventory.splice(index, 1);
  if (prior && !stashForOtherPreset(save, item.slot, prior)) save.inventory.push(prior); // release 541: or it stays the other preset's
  return true;
}
// The Pack's Equip, shared by the Gear tab and the Wardrobe's quick swap: equipFromInventory's rules, the hand's switch
// presentation cancelled, and saved. True when the piece went on.
function equipCarried(index) { const ok = equipFromInventory(save, index); if (ok) game.cancelConsumeVisual('equipment-switch'); persist(); return ok; }
// The sling's Equip, shared by the Gear tab and the Wardrobe (sling.ts equipFromSling).
function equipSlung(index) { const r = equipFromSling(save, index); game.message = r.message; game.refreshDerivedStats?.(); persist(); return r; }
// The preset switch, shared by the Arcanum's Preset buttons and the Wardrobe: build-presets.ts swapPreset with its effects.
function swapPresetNow() { const r = swapPreset(save); game.cancelConsumeVisual('equipment-switch'); game.message = r.message; game.refreshDerivedStats?.(); /* release 541 */ persist(); return r; }
function drawRangedEffects() { if (closeViewShowing(game)) return; /* Close View drew them on its floor */ drawCombatEffects(ctx,game,innerWidth,innerHeight); }
// Close View: traps and vines, aperture marks and shots in flight are drawn onto its floor texture, under the billboards.
const closeViewLayer = { ctx: null, w: 0, h: 0 };
const closePan = mountCloseViewControls(() => game, globalThis, { releaseMovement: (id) => input.releasePointer(id), persist: () => persist() /* 2026-11-18: Look mode's pinch on the Wayfarer keeps her Close View distance (save.closeViewZoom) */ }); // Look mode: a joystick finger joined for a pinch stops moving the Wayfarer // Close View: the pan crescent round the action buttons and its lock button, shown only in Close View
CLOSE_VIEW_HOOKS.groundLayers.push((c, W, H, projectedShots) => { closeViewLayer.ctx = c; closeViewLayer.w = W; closeViewLayer.h = H; drawDungeonSystems(closeViewLayer); drawApertureVisuals(closeViewLayer); if (game.oculus) drawOculus(closeViewLayer, performance.now()); /* release 874 */ drawCombatEffects(c, game, W, H, projectedShots); });
// Menus phase 2 (compare chips): a gear or shop card shows the stats that differ from the piece worn (or, into an empty slot,
// the ones it has); unchanged and zero values wait behind a "+N more" chip. ↑ better, ↓ worse, ◇ into an empty slot.
// Menus phase 7 (Tim: only what changes against what you wear, as small + and − chips, green and red; a 0% stat hidden):
// atlas-view.ts gearCompare words each chip ("+4 Power", "−3% Reach"); the unchanged stats that are not zero wait behind "+N more".
function compareChips(box,stats,titles=false){
  const chip=(c)=>{const value=document.createElement("span");value.className=`stat-${c.tone}`;value.textContent=c.text;if(titles)value.title=c.title;return value};
  const{shown,rest}=gearCompare(stats);for(const q of shown)box.append(chip(q));
  if(!shown.length&&rest.length){const same=document.createElement("span");same.className="stat-same compare-same";same.textContent="Same as worn";box.append(same)}
  if(rest.length){const more=document.createElement("button");more.type="button";more.className="compare-more";more.textContent=`+${rest.length} more`;more.setAttribute("aria-label",`Show ${rest.length} unchanged stat${rest.length===1?"":"s"}`);more.onclick=(ev)=>{ev.stopPropagation();more.replaceWith(...rest.map(chip))};box.append(more)}
  return box}
function openShop(vendorId = "vendor-vela") {
  pauseForOverlay();
  body.replaceChildren();
  const names = {
      "vendor-vela": "Vela’s Verge Supplies",
      "vendor-iona": "Glasshaven Exchange",
      "vendor-mora": "Coilmarket Provisions",
    },
    h = document.createElement("h2"),
    intro = document.createElement("p");
  h.textContent = names[vendorId] || (isCanopyTrader(vendorId) ? "Bowerkin Barter" : "Waystation Supplies");
  const shop = vendorShop(save, vendorId);
  intro.textContent = shop.profile===RELIC_TRADE.canopy.profile?`${save.materials?.cinderIron||0} cinder iron, ${save.materials?.lumenDust||0} lumen dust. The Bowerkin take no marks: they barter for iron, and keep a relic or two that came up the ropes.${game.message ? ` ${game.message}` : ""}`:shop.profile==="dungeon-relics"?`${save.currency} marks. This delver carries equipment recovered below: fewer necessities, but a markedly better chance of rare, epic, or relic-quality finds.${game.message ? ` ${game.message}` : ""}`:`${save.currency} marks. Restorative draughts remain dependable; limited stock and equipment rotate after every four newly charted sections.${game.message ? ` ${game.message}` : ""}`;
  body.append(h, intro);
  const
    offers = [
      [
        "restorativeDraught",
        "Restorative Draught",
        3,
        99 - (save.consumables.restorativeDraught || 0),
      ],
      ["ironbarkTonic", "Ironbark Tonic", 8, shop.limited.ironbarkTonic],
      ["lumenPhial", "Lumen Phial", 9, shop.limited.lumenPhial],
      ["crossingSigil", "Crossing Sigil", 30, shop.limited.crossingSigil],
    ];
  for (const [id, name, price, stock] of shop.profile==="dungeon-relics"||shop.profile===RELIC_TRADE.canopy.profile?[]:offers) {
    const row = document.createElement("div"),
      title = document.createElement("strong");
    row.className = "item";
    title.textContent = `${name} · ${price} marks · ${id === "restorativeDraught" ? "unlimited" : (stock || 0) + " left"}`;
    const buy = (n) => {
      const r = buyFromVendor(save, vendorId, id, n);
      game.message = r.message;
      persist();
      openShop(vendorId);
    };
    row.append(
      title,
      fixedWidth(ctl(uiButton("Buy 1", () => buy(1)), "go")), // menus phase 5: every Buy one width, so they line up
    );
    if (id === "restorativeDraught")
      row.append(fixedWidth(ctl(uiButton("Buy up to 5", () => buy(5)), "go")));
    body.append(row);
  }
  // Relic trade (relic-trade.ts): the relics this trader holds that the journey does not own yet, each bought once; the Bowerkin
  // trader's canopy goods, bartered for cinder iron.
  for (const o of relicOffers(save, vendorId, shop, RELIC_TRADE_MAKERS)) {
    const row = document.createElement("div"), title = document.createElement("strong"), comparison = document.createElement("div");
    row.className = "item shop-offer"; comparison.className = "item-comparison";
    title.textContent = `${o.item.name} · relic${o.strong ? " · stronger than yours" : ""} · power ${o.item.power} · ${o.sold ? "sold" : priceText(o.price)}`;
    compareChips(comparison, compareItemStats(o.item, save.equipment[o.item.slot]));
    const buyRelic = uiButton("Buy", () => { const r = buyFromVendor(save, vendorId, relicOfferId(o.id)); game.message = r.message; persist(); openShop(vendorId); });
    if (o.sold || !o.afford) buyRelic.disabled = true;
    row.append(title, comparison, fixedWidth(ctl(buyRelic, "go")));
    body.append(row);
  }
  if (shop.profile === RELIC_TRADE.canopy.profile) for (const g of RELIC_TRADE.canopy.goods) {
    const row = document.createElement("div"), title = document.createElement("strong"), left = shop.limited?.[g.id] || 0;
    row.className = "item"; title.textContent = `${g.name} · ${g.cinderIron} cinder iron · ${left} left`;
    row.append(title, fixedWidth(ctl(uiButton("Barter 1", () => { const r = buyFromVendor(save, vendorId, g.id, 1); game.message = r.message; persist(); openShop(vendorId); }), "go")));
    body.append(row);
  }
  for (const item of shop.equipment) {
    const row = document.createElement("div"),
      price = 12 + item.power * 4,
      title = document.createElement("strong"),comparison=document.createElement("div");
    row.className = "item shop-offer"; // menu phase 3: its Buy rides beside the name
    comparison.className="item-comparison";
    title.textContent = `${item.name} · ${item.tier||"common"} · power ${item.power} · ${price} marks${shop.purchased[item.id] ? " · sold" : ""}`;
    compareChips(comparison,compareItemStats(item,save.equipment[item.slot])); // menus phase 2: only what differs from what you wear; the rest behind "+N more"
    row.append(
      title,
      comparison,
      fixedWidth(ctl(uiButton("Buy", () => {
        const r = buyFromVendor(save, vendorId, item.id);
        game.message = r.message;
        persist();
        openShop(vendorId);
      }), "go")),
    );
    body.append(row);
  }
  if (!panel.open) panel.showModal();
}

import { loadSave, sizeText, saveGame, autosaveDue, fightUnderway, setWriteTimingListener, flushSaves, loadSettings, effectiveQuality, getActiveSlot, storageReport, saveBlocked, markSlotDamaged } from "./persistence.js?v=r1576-4ffd8866bdf4";
import {
  Game,
  actionReadiness,
  enemyDangerRadius,
  enemyBlowByReach,
  gearReadout,
  forgePreview,
  TARGET_LOCK,
} from "./game.js?v=r1576-4ffd8866bdf4";
import { createInput, padMapOnHold, padMenuDismiss, PAD_STANDARD, PAD_MENU, padStandardTarget, padCursorStep, padCursorEdge } from "./input.js?v=r1576-4ffd8866bdf4";
import { render as baseRender, renderScaleForViewport } from "./renderer.js?v=r1576-4ffd8866bdf4";
import { freshSave, setCompassChoice, setCompassDoor, compassChoiceIs } from "./types.js?v=r1576-4ffd8866bdf4";
import { SPELLS, itemTier, describeAffixes, compareItemStats, compareSplit, upgradeCost, lateUpgradeOpen, LATE_UPGRADE, REFINEMENT, refinementOpen, refinementHint, visceraHeld, SMELT, smeltSphere, apertureBand } from "./items.js?v=r1576-4ffd8866bdf4";
import { PENTAGON_FINDING } from "./pentagon.js?v=r1576-4ffd8866bdf4";
// Release 291: names and HUD glyphs for items on a preset's Build button.
// Release 293 (Tim: "convincing symbols... relevant and easy to discern"): solid, filled item icons (spells stay line drawings).
const ITEM_NAMES = { restorativeDraught: "Restorative Draught", highPotion: "High Potion", maxPotion: "Max Potion", elixir: "Elixir", ironbarkTonic: "Ironbark Tonic", lumenPhial: "Lumen Phial", clearrootAmpoule: "Clearroot Ampoule", hullShield: "Hull Shield", submersible: "Submersible Frame", infectorMite: "Infector Mite", kiBlast: "Ki Blast", striderRig: "Strider Rig", hodMortar: "Hod Mortar", shatterstar: "Shatterstar" }; // a literal, like the others: this table is read at startup (startup-ui-readiness runs it without imports); MITE.name says the same
const ITEM_ICONS = {
  // Strider Rig (2026-11-30, strider-rig.ts): a graphite hip cowl on three spindly legs with brass knees (the rig's own colours).
  striderRig: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12.5L6.2 7.6L2.6 21M12 12.5L17.8 7.6L21.4 21M12 12.5L12.6 21" fill="none" stroke="#3a3f46" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.2" cy="7.6" r="1.3" fill="#c9a24a"/><circle cx="17.8" cy="7.6" r="1.3" fill="#c9a24a"/><ellipse cx="12" cy="11" rx="5.4" ry="3.2" fill="#5d6670" stroke="#aab3bc" stroke-width="1"/><rect x="15.4" y="10.4" width="5" height="1.4" fill="#23272c"/></svg>',
  // Release 339: the potion tiers, the same bottle in red, amber and gold (a star on the Max Potion).
  restorativeDraught: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9.6" y="1.6" width="4.8" height="2.4" rx=".7" fill="#8a5a32" stroke="#4a2f17" stroke-width=".6"/><path d="M10.1 4h3.8v4.3a6.6 6.6 0 1 1-3.8 0z" fill="#1d2228" fill-opacity=".55" stroke="#ece2cc" stroke-width="1"/><path d="M5.9 14.6a6.1 6.1 0 0 0 12.2 0z" fill="#d8443e"/><path d="M6.6 13.4h10.8" stroke="#ff8a7a" stroke-width=".6"/><ellipse cx="9.4" cy="11.6" rx=".9" ry="1.7" fill="#fff" opacity=".55"/></svg>',
  highPotion: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9.6" y="1.6" width="4.8" height="2.4" rx=".7" fill="#8a5a32" stroke="#4a2f17" stroke-width=".6"/><path d="M10.1 4h3.8v4.3a6.6 6.6 0 1 1-3.8 0z" fill="#1d2228" fill-opacity=".55" stroke="#ece2cc" stroke-width="1"/><path d="M5.9 14.6a6.1 6.1 0 0 0 12.2 0z" fill="#e8862e"/><path d="M6.6 13.4h10.8" stroke="#ffc07a" stroke-width=".6"/><ellipse cx="9.4" cy="11.6" rx=".9" ry="1.7" fill="#fff" opacity=".55"/><path d="M17.6 3.2l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="#ffd9a0"/></svg>',
  maxPotion: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9.6" y="1.6" width="4.8" height="2.4" rx=".7" fill="#8a5a32" stroke="#4a2f17" stroke-width=".6"/><path d="M10.1 4h3.8v4.3a6.6 6.6 0 1 1-3.8 0z" fill="#1d2228" fill-opacity=".55" stroke="#ece2cc" stroke-width="1"/><path d="M5.9 14.6a6.1 6.1 0 0 0 12.2 0z" fill="#f2c33a"/><path d="M6.6 13.4h10.8" stroke="#fff0a8" stroke-width=".6"/><ellipse cx="9.4" cy="11.6" rx=".9" ry="1.7" fill="#fff" opacity=".55"/><path d="M18.4 1.6l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" fill="#fff3b0" stroke="#a07a14" stroke-width=".4"/></svg>',
  // The Elixir (2026-12-24): the same bottle, its draught a clear lumen blue with a gold star, for the full heal.
  elixir: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9.6" y="1.6" width="4.8" height="2.4" rx=".7" fill="#8a5a32" stroke="#4a2f17" stroke-width=".6"/><path d="M10.1 4h3.8v4.3a6.6 6.6 0 1 1-3.8 0z" fill="#1d2228" fill-opacity=".55" stroke="#ece2cc" stroke-width="1"/><path d="M5.9 14.6a6.1 6.1 0 0 0 12.2 0z" fill="#5ec8f0"/><path d="M6.6 13.4h10.8" stroke="#c8f2ff" stroke-width=".6"/><ellipse cx="9.4" cy="11.6" rx=".9" ry="1.7" fill="#fff" opacity=".55"/><path d="M18.4 1.6l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" fill="#fff3b0" stroke="#a07a14" stroke-width=".5"/></svg>',
  // Ironbark Tonic: a shield of bark, iron-rimmed (damage taken down).
  ironbarkTonic: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2 20 5v6.2c0 5-3.4 8.6-8 10.6-4.6-2-8-5.6-8-10.6V5z" fill="#6b4426" stroke="#9aa3ab" stroke-width="1.6"/><path d="M8.3 6.5c.8 3-.6 5.4.4 9M12 5.2c-.7 3.6.8 6.8-.2 12M15.7 6.5c-.6 2.6.7 5-.3 8.4" stroke="#3e2614" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M6.4 9.4 12 7.8l5.6 1.6" stroke="#c9ced3" stroke-width="1.2" fill="none"/></svg>',
  // Lumen Phial: a slim vial of light, rays around it (spells brighter).
  lumenPhial: '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#ffe9a3" stroke-width="1.3" stroke-linecap="round"><path d="M12 1.2v2.2M4.2 6.2l1.6 1.2M19.8 6.2l-1.6 1.2M3 13.5h2M19 13.5h2"/></g><rect x="10" y="3.6" width="4" height="2.4" rx=".6" fill="#8a5a32"/><path d="M9.6 6h4.8v3.2c2.2 1.1 3.4 3.1 3.4 5.5 0 3.5-2.6 6.3-5.8 6.3s-5.8-2.8-5.8-6.3c0-2.4 1.2-4.4 3.4-5.5z" fill="#f5c542" stroke="#fff3c4" stroke-width="1"/><path d="M12 11.2l1 2.4 2.5.2-1.9 1.6.6 2.5-2.2-1.4-2.2 1.4.6-2.5-1.9-1.6 2.5-.2z" fill="#fffdf0"/></svg>',
  // Clearroot Ampoule: a sealed green ampoule, pale roots in it (poison cleared).
  clearrootAmpoule: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6c1 2.2 1.6 3.6 1.6 5.2v1.4c2.6 1.3 4.2 3.8 4.2 6.7 0 4-2.6 7.5-5.8 7.5s-5.8-3.5-5.8-7.5c0-2.9 1.6-5.4 4.2-6.7V6.8c0-1.6.6-3 1.6-5.2z" fill="#4f9a5a" stroke="#c9f2c4" stroke-width="1"/><path d="M12 10.5v8.8M12 14.2l-2.6 2.6M12 15.6l2.8 2.2M12 12.4l2 1.6M12 17.6l-1.8 2" stroke="#eafbe3" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>',
  // Stego Bait: a blue spiked tail, cut (the beast's own colours: wild-stego-render.ts STEGO_ART).
  stegoBait: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 13.2c4-3.2 10-4.4 17-2.2-6.4 1.6-12 3.2-17 5.8z" fill="#2f6fd6" stroke="#0c2556" stroke-width="1"/><path d="M15.6 10.6l2.4-5.2 .6 5.6zM18.2 11l3-4.4-.4 4.8zM16 13.4l2 4.8-3.2-4zM18.6 12.6l3 3.8-4-3.2z" fill="#d8eeff" stroke="#5d86c8" stroke-width=".6"/><ellipse cx="4" cy="14.6" rx="1.6" ry="2.4" fill="#c8455a" stroke="#7a1c2c" stroke-width=".7"/><circle cx="4" cy="14.6" r=".8" fill="#f2ead8"/></svg>',
  // Infector Mite: a clay jar, cracked, a sickly green-violet mite climbing out (the mite's own colours: infector-mite.ts MITE.colors).
  infectorMite: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="11" cy="14.5" rx="6.4" ry="7" fill="#c9b07a" stroke="#6e5a35" stroke-width="1.2"/><rect x="7.6" y="5" width="6.8" height="3" rx=".8" fill="#7a4f2c"/><path d="M9.2 10.4l2.2 3-1.6 3.4M11.4 13.4l2.6 1.2" fill="none" stroke="#6e5a35" stroke-width="1"/><circle cx="17.6" cy="7.6" r="4.4" fill="#9fe35a" opacity=".35"/><g stroke="#1a0f26" stroke-width="1.1" stroke-linecap="round"><path d="M15 5.4l-1.6-1.4M15 7.6h-2M15.4 9.8l-1.4 1.4M20.2 5.4l1.6-1.4M20.2 7.6h2M19.8 9.8l1.4 1.4"/></g><ellipse cx="17.6" cy="7.8" rx="2.6" ry="3.2" fill="#2d1a3f" stroke="#9fe35a" stroke-width=".9"/><circle cx="17.6" cy="4.4" r="1.4" fill="#2d1a3f"/><circle cx="17" cy="4.1" r=".45" fill="#e6ff9c"/><circle cx="18.2" cy="4.1" r=".45" fill="#e6ff9c"/></svg>',
  // Ki Blast (2026-11-29, ki-blast.ts): an open palm, a pale-cyan burst of force leaving it (the shot's own colours: weapon-arts.ts colors.ki).
  // The Shatterstar (2027-01-01, rendhorn-call.ts): a broken-off horn, bone-pale and ridged, hollowed into a horn to blow, an ember glow in its bell.
  shatterstar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18.5c2.5-1 5.5-3.6 7.8-7.2 1.8-2.8 2.6-5.6 2.3-8.3 3 2.4 4.6 6 4.4 9.6-.1 2.6-1.1 4.9-2.6 6.6z" fill="#e6d8b8" stroke="#5a4630" stroke-width="1.1" stroke-linejoin="round"/><path d="M8.2 15.3l1.6 1.2M10.4 12.6l1.8 1M12.2 9.6l1.9.6M13.6 6.6l1.8.2" stroke="#8f7b5c" stroke-width="1" stroke-linecap="round"/><ellipse cx="17" cy="17.4" rx="2.6" ry="1.6" transform="rotate(-38 17 17.4)" fill="#ff6a3a" stroke="#5a2a14" stroke-width=".9"/><ellipse cx="17" cy="17.4" rx="1.2" ry=".7" transform="rotate(-38 17 17.4)" fill="#ffd27a"/><circle cx="4.3" cy="18.4" r="1" fill="#2a2220"/></svg>',
  // The Hod Mortar (2026-12-28, hod-mortar.ts): a squat mortar tube on a stone block, a shell arcing out of it to a marked ring.
  hodMortar: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="18" cy="19.5" rx="4.2" ry="1.8" fill="none" stroke="#ffb24a" stroke-width="1.3"/><path d="M8 9c3-5 8-6 10-1" fill="none" stroke="#e2b26a" stroke-width="1.1" stroke-dasharray="1.6 1.4"/><circle cx="18.2" cy="8.6" r="1.9" fill="#5a4a3a" stroke="#e2b26a" stroke-width=".9"/><rect x="2.6" y="16" width="9.8" height="5" rx=".8" fill="#6b5c50" stroke="#2e2a28" stroke-width="1"/><path d="M4.4 16.4l2.2-7.6h4l.6 7.6z" fill="#4a4038" stroke="#2e2a28" stroke-width="1"/><rect x="6.2" y="7.6" width="4.8" height="1.8" rx=".5" fill="#8a7d70"/></svg>',
  kiBlast: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="16.2" cy="9.4" r="4.6" fill="#9ff0ff" stroke="#3e8fa0" stroke-width="1.1"/><circle cx="16.2" cy="9.4" r="2" fill="#ffffff"/><path d="M3.4 20.4c1.6-3.4 3.4-5.6 5.6-6.6l1.4-4.2c.3-.9 1.6-.7 1.6.3l-.2 3.2 1.6-1.2c.7-.5 1.6.3 1.1 1l-2.6 3.6c-1 1.4-2.6 2.6-4.6 3.4z" fill="#d8b48c" stroke="#6e4a2c" stroke-width="1"/><path d="M11.4 13.6l1.6-1.4M12.6 15.2l1.4-.8" stroke="#9ff0ff" stroke-width="1.2" stroke-linecap="round"/></svg>',
  // Hull Shield: a skiff's hull under a shield (the hull takes no damage).
  // Release 311: a silver submersible with its great round window and a manipulator arm.
  submersible: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.6" width="2.6" height="7" rx=".8" fill="#8f979f"/><rect x="16.4" y="2.6" width="2.6" height="7" rx=".8" fill="#8f979f"/><circle cx="12" cy="10" r="7" fill="#c9cfd6" stroke="#3a4048" stroke-width="1"/><circle cx="12" cy="9.4" r="4.2" fill="#2a6f86" stroke="#3a4048" stroke-width="1"/><path d="M10 7.8a2.6 2.6 0 0 1 3-1" stroke="#ffffff" stroke-width="1" fill="none"/><path d="M5.6 11.6 2.8 14.4l.6 2.6M18.4 11.6l2.8 2.8-.6 2.6" stroke="#7d858e" stroke-width="1.6" fill="none" stroke-linecap="round"/><rect x="8.4" y="16.4" width="2.4" height="3.4" fill="#7d858e"/><rect x="13.2" y="16.4" width="2.4" height="3.4" fill="#7d858e"/><path d="M7.8 20.4h3.6M12.6 20.4h3.6" stroke="#4b525a" stroke-width="1.6" stroke-linecap="round"/></svg>',  // release 315: the robot
  hullShield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.6 14.4h18.8l-2.8 5.6H5.4z" fill="#8a5a32" stroke="#3e2614" stroke-width="1"/><path d="M12 2.4 17.4 4.4v4.3c0 3.3-2.3 5.4-5.4 6.6-3.1-1.2-5.4-3.3-5.4-6.6V4.4z" fill="#3fb6c8" stroke="#d8f6fb" stroke-width="1.2"/><path d="M12 5.4v6.4M9.4 7.8h5.2" stroke="#0f3a42" stroke-width="1.4" stroke-linecap="round"/><path d="M1.6 21.4c2-1 4-1 6 0s4 1 6 0 4-1 6 0 2.6.5 3 .3" stroke="#7fc6e6" stroke-width="1.2" fill="none"/></svg>',
};
import { LANTERN, lanternLit, slotToolName, buffLeft, slotTool, CASTABLES, slotted, SLOTS, SLOT_ACTIONS, slotLabel } from "./spell-slots.js?v=r1576-4ffd8866bdf4";
import { OCULUS, drawOculusDais, oculusTarget, oculusAvailable } from "./oculus.js?v=r1576-4ffd8866bdf4"; // release 874: the Oculus's dais and warp
// Release 874: the utility button's icons. Build keeps the release-265 hammer; the frame shows the robot or, in drone mode, a
// small rotor drone; the Oculus is an eye of light in a stone ring.
const UTILITY_ICONS = {
  build: '<svg class="icon hammer" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(-38 12 12)"><rect x="10.7" y="7.4" width="2.6" height="15" rx="1.2" fill="#c08a52" stroke="#4a2f17" stroke-width=".7"/><rect x="10.7" y="18.2" width="2.6" height="4.2" rx="1.1" fill="#6f4426"/><path d="M6 3.6h10.4l1.6 1.2v2.4l-1.6 1.2H6z" fill="#dfe3e8" stroke="#3f4448" stroke-width=".7"/><path d="M6 3.6 3.3 2.1l.8 3.9-1 3.1L6 8.4z" fill="#a9b0b8" stroke="#3f4448" stroke-width=".7"/><path d="M7.2 4.6h8.6" stroke="#fff" stroke-opacity=".7" stroke-width=".7"/></g></svg>',
  drone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8.5 9.4 11M19 8.5 14.6 11M5 17.5l4.4-2.5M19 17.5l-4.4-2.5" stroke="#7d858e" stroke-width="1.6" stroke-linecap="round"/><g fill="#c9cfd6" stroke="#3a4048" stroke-width=".8"><ellipse cx="5" cy="8" rx="3.6" ry="1.2"/><ellipse cx="19" cy="8" rx="3.6" ry="1.2"/><ellipse cx="5" cy="18" rx="3.6" ry="1.2"/><ellipse cx="19" cy="18" rx="3.6" ry="1.2"/></g><rect x="8.6" y="10" width="6.8" height="6" rx="2" fill="#c9cfd6" stroke="#3a4048" stroke-width="1"/><circle cx="12" cy="13" r="1.7" fill="#2a6f86" stroke="#3a4048" stroke-width=".6"/><path d="M10.4 16.6 9.6 19M13.6 16.6l.8 2.4" stroke="#ff9a5a" stroke-width="1.2" stroke-linecap="round"/></svg>',
  oculus: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.2" fill="#1c4a52" stroke="#5fe0d8" stroke-width="1.4"/><g stroke="#9ff4ee" stroke-width="1.1" stroke-linecap="round"><path d="M12 3.4v2.4M12 18.2v2.4M3.4 12h2.4M18.2 12h2.4M5.9 5.9l1.7 1.7M16.4 16.4l1.7 1.7M5.9 18.1l1.7-1.7M16.4 7.6l1.7-1.7"/></g><circle cx="12" cy="12" r="5.2" fill="none" stroke="#9ff4ee" stroke-width="1.1"/><ellipse cx="12" cy="12" rx="2.2" ry="4.2" fill="#e8fffd"/><ellipse cx="12" cy="12" rx=".8" ry="2.1" fill="#1c4a52"/></svg>',
};
// Slot D (2026-11-15): the tools that draw as an icon on whichever slot holds them (the utility button's three), and each slot
// button's input action back to its slot.
// Tim, 2026-11-18: the Triceratops's own slot icons while riding (TRICERATOPS_CONTROLS): a horn lunge, a lowered-head bash, a flying horn.
const MOUNT_CONTROL_COLOR = "#e0b45a";
const MOUNT_CONTROL_ICONS = {
  dash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h6M2 12h6M3 16h6" stroke="#e0b45a" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path d="M10 17c0-5 3-9 8-10l3-3-1 5c1 3 0 7-4 9z" fill="#c9a36a" stroke="#4a3418" stroke-width=".8"/><path d="M18 7l4-4M17 10l5-1" stroke="#f4ead2" stroke-width="1.5" stroke-linecap="round"/></svg>',
  bash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18c0-6 4-10 10-10 3 0 5 2 5 5 0 3-3 5-7 5z" fill="#c9a36a" stroke="#4a3418" stroke-width=".8"/><path d="M14 9l6-5M17 13l6-2M6 12l-3-4" stroke="#f4ead2" stroke-width="1.6" stroke-linecap="round"/><path d="M20 16l2 1M19 19l2 2M17 20l0 3" stroke="#ffe08a" stroke-width="1.4" stroke-linecap="round"/></svg>',
  // the Boss Forge's mounts (2026-12-29): the Hodback's trowel, course and mortar; the Little Keel's roots, lodestone and booster
  smack: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l7-7" stroke="#6b4a2c" stroke-width="2.4" stroke-linecap="round"/><path d="M10 14l9-9 2 6-6 5z" fill="#9aa3ac" stroke="#2e3338" stroke-width=".8"/><path d="M18 16l3 1M16 19l2 2" stroke="#ffe08a" stroke-width="1.4" stroke-linecap="round"/></svg>',
  course: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="12" width="6" height="6" fill="#a89886" stroke="#3c2a19" stroke-width=".8"/><rect x="9" y="12" width="6" height="6" fill="#8c857a" stroke="#3c2a19" stroke-width=".8"/><rect x="15" y="12" width="6" height="6" fill="#a89886" stroke="#3c2a19" stroke-width=".8"/><path d="M5 9h14" stroke="#e0b45a" stroke-width="1.4" stroke-dasharray="2 2"/></svg>',
  lob: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19C6 6 15 4 20 15" fill="none" stroke="#e0b45a" stroke-width="1.4" stroke-dasharray="2 2"/><circle cx="20" cy="16" r="3" fill="#5a4a3a" stroke="#e2b26a" stroke-width="1"/></svg>',
  lash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16c4-6 7 2 10-4s5 0 8-5" fill="none" stroke="#6a8a3a" stroke-width="2.2" stroke-linecap="round"/><path d="M8 14l-1-3M15 10l1-3" stroke="#3a4a20" stroke-width="1.4" stroke-linecap="round"/></svg>',
  tug: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="3.4" fill="#7fd0ff" stroke="#1e3a4a" stroke-width=".8"/><path d="M10 12h10M10 12l3-3M10 12l3 3" stroke="#e8f8ff" stroke-width="1.6" stroke-linecap="round"/></svg>',
  boost: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v8H7z" fill="#8d8477" stroke="#3a342e" stroke-width=".8"/><path d="M9 13l3 8 3-8z" fill="#ffb24a"/><path d="M11 13l1 4 1-4z" fill="#fff1c8"/></svg>',
  // the Lynx Engine (2026-12-29): its fan of light spikes, its silver dash, its ring of quills
  volley: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.6" fill="#b994ff" stroke="#3a2466" stroke-width=".8"/><path d="M8 12h13M8 11l12-5M8 13l12 5" stroke="#f0e6ff" stroke-width="1.5" stroke-linecap="round"/><path d="M21 12l-2-1.2v2.4zM20 6l-2.2.1 1.2 2zM20 18l-2.2-.1 1.2-2z" fill="#c8a6ff"/></svg>',
  silverDash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8h7M3 12h7M2 16h7" stroke="#d6dde6" stroke-width="1.5" stroke-linecap="round" opacity=".75"/><path d="M11 16c1-5 4-7 8-7l2-3v4l1 2-2 1c-1 3-4 4-9 3z" fill="#b08a4a" stroke="#2c3138" stroke-width=".8"/></svg>',
  shake: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="#b08a4a" stroke="#2c3138" stroke-width=".8"/><path d="M12 7V2M12 17v5M7 12H2M17 12h5M8.5 8.5L5 5M15.5 15.5L19 19M15.5 8.5L19 5M8.5 15.5L5 19" stroke="#ece4d0" stroke-width="1.5" stroke-linecap="round"/></svg>',
  horn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h9" stroke="#e0b45a" stroke-width="1.4" stroke-dasharray="2 2" stroke-linecap="round"/><path d="M10 9.5l11 2.5-11 2.5c-1-1.6-1-3.4 0-5z" fill="#f4ead2" stroke="#4a3418" stroke-width=".8"/><circle cx="21" cy="12" r="1.2" fill="#ffe08a"/></svg>',
};
// The Tool button's own icon for a tool that has one (2026-12-07, Tim: the Tool button "shows only TOOL"), keyed by the tool,
// drawn above the button's word. The first is the Nunchaku: two staves on a chain, one flung out on a gold arc. A tool without
// a row keeps the plain word.
const TOOL_BUTTON_ICONS = {
  nunchaku: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.6 2.6a9.6 9.6 0 0 1 9 8.6" fill="none" stroke="#ffd470" stroke-width="1.3" stroke-linecap="round" opacity=".75"/><g stroke-linecap="round"><path d="M4.6 21.4 8.4 9.8M13.4 6.6l7.4 6.8" stroke="#2a1a0e" stroke-width="4"/><path d="M4.6 21.4 8.4 9.8M13.4 6.6l7.4 6.8" stroke="#a8703f" stroke-width="2.6"/><path d="M5.2 19.6 8 11M14.6 7.2l5.4 5" stroke="#e0ac72" stroke-width=".8"/></g><path d="M8.6 9.2q1.4-3.6 4.6-2.8" fill="none" stroke="#d6dadd" stroke-width="1.3" stroke-dasharray="1.3 .8"/><circle cx="8.5" cy="9.6" r="1.1" fill="#d8d2c4"/><circle cx="13.3" cy="6.6" r="1.1" fill="#d8d2c4"/><circle cx="20.8" cy="13.4" r="1.1" fill="#d8d2c4"/></svg>',
};
let toolButtonIcon = ""; // the icon the Tool button shows now (updateHud writes it only when it changes)
const UTILITY_TOOL_ICONS = { build: () => UTILITY_ICONS.build, robot: () => ITEM_ICONS.submersible, drone: () => UTILITY_ICONS.drone };
let slotOfAction = null; // built on first use (updateHud), not at module load
import { reloadPips, powerAegisLeft, encumberedAny } from "./hit-cast-passives.js?v=r1576-4ffd8866bdf4"; // Rapid Reload's pips (Tim, 2026-11-19)
import { awakenCheck, awaken, awakenedText, AWAKEN_COST } from "./constellation.js?v=r1576-4ffd8866bdf4";
import { homeName, homeKey, homeCandidate, townAt, homePlaceName } from "./hometowns.js?v=r1576-4ffd8866bdf4";
// The Queen's Lens held up (a key item, in the pack's supplies): game.ts holdQueensLens (crown-finale-run.ts holdLens, then the Lid threshold)
import { DUNGEON_TRAPS } from "./dungeon-traps.js?v=r1576-4ffd8866bdf4";
import { currentObjective, validActions, dungeonHistory, STAT_RESPEC, BODY_SWAP } from "./interactions.js?v=r1576-4ffd8866bdf4";
import { applyDungeonDiscovery, dungeonPointDiscovered, dungeonTileVisibility } from "./dungeon-framework.js?v=r1576-4ffd8866bdf4";
import { LAB_FOG, labFogOf, labFogAt, labFogState } from "./labyrinths.js?v=r1576-4ffd8866bdf4"; // LAB_FOG: a labyrinth chamber's map shows only what has been seen
import { worldStewardReport } from "./story.js?v=r1576-4ffd8866bdf4";
import { ensureViewportState,acceptViewportHunt,deferViewportHunt,archiveViewportHunt,foundryTrialDecision,foundryAdmission,huntIntegrationDiagnostics } from "./foundry.js?v=r1576-4ffd8866bdf4";
import {
  generateRegion as generateWorldRegion,
  generateDungeon,
  sectionSummary,
  regionalThreat,
  apertureTier,
  APERTURE_THRESHOLDS,
  perceived,
  wayfindingTargets, sectionSignals,
  wayfindingCues,
} from "./world.js?v=r1576-4ffd8866bdf4";
import { warmWayfindingSignals, keptSectionSignals } from "./world.js?v=r1576-4ffd8866bdf4";
import { bellsRung, BELLS } from "./bells.js?v=r1576-4ffd8866bdf4"; // release 431
import { WORLD_BEASTS, retreatsUnderWay } from "./world-beasts.js?v=r1576-4ffd8866bdf4"; // release 605
import { createSimClock, simClockStep, simClockDraw } from "./sim-clock.js?v=r1576-4ffd8866bdf4"; // feel pass 1: fixed 60 Hz steps, interpolated drawing
import { PROVING_GROUND_HANDOFF, handoffRecord, writeHandoff } from "./proving-ground-handoff.js?v=r1576-4ffd8866bdf4"; // release 791
import { bindMenuShell, placeEventBanner, rememberMenuTab, menuAt, menuShowsSection, markSection, keepSectionScroll,
  restoreSectionScroll, menuFade, menuSound, fillSectionHead, sectionHeadEl, openSection, refreshHub } from "./menu-shell.js?v=r1576-4ffd8866bdf4";
import { bindMenuJournal, leadViewRow, questBoard, questNews, journalMode, worldTabBar, openWorld, openJournal, bestiaryBack, mapKeyIcon } from "./menu-journal.js?v=r1576-4ffd8866bdf4";
import { bindMenuOptions, optionsState, optionMessage, downloadText, journeyOperation, settingRow, selectSetting, rangeSetting,
  toggleSetting, provingGroundRows, padBindingSection, threatSigilRow, renderOptions, openOptions } from "./menu-options.js?v=r1576-4ffd8866bdf4";
import { bindMenuPack, packState, gearPick, closeWardrobe, packTabBar, openPackSection, openPack } from "./menu-pack.js?v=r1576-4ffd8866bdf4";
import { bindMenuCleavingRite, openCleavingRite, closeCleavingRite } from "./menu-cleaving-rite.js?v=r1576-4ffd8866bdf4"; import { CLEAVING_RITE } from "./cleaving-rite.js?v=r1576-4ffd8866bdf4"; // the Cleaving Rite (2027-01-02): the Refuge shrine's map of sling-reached ground
import { bindMenuBossForge, openBossForge } from "./menu-boss-forge.js?v=r1576-4ffd8866bdf4"; import { loadedRound } from "./tool-forms.js?v=r1576-4ffd8866bdf4"; // the Boss Forge (2026-12-28): its Pack tab and Sela's action
import { bindMenuArcanum, el, openArcanum, openSkills, openPaths, openEchoes } from "./menu-arcanum.js?v=r1576-4ffd8866bdf4";
import { bindMenuHunts, openHuntBoard } from "./menu-hunts.js?v=r1576-4ffd8866bdf4"; // the hunt board (hunts.ts), read at Viewport
import { huntBoardOpen } from "./hunts.js?v=r1576-4ffd8866bdf4";
import { CROWN_SLING, crownSlingPreview, crownSlingReady, looseCrownSling, seenRegionTypes, regionLabel, slingCost } from "./crown-sling.js?v=r1576-4ffd8866bdf4"; import { playSlingFlight } from "./crown-sling-render.js?v=r1576-4ffd8866bdf4"; import { playCrownSlingScene, warmCrownSlingScene } from "./crown-sling-scene.js?v=r1576-4ffd8866bdf4"; // the Crown Sling (crown-sling.ts) import { rendCallWithHer } from "./rendhorn-call.js?v=r1576-4ffd8866bdf4"; // the Shatterstar: the Rendhorn slung with her
const $ = (s) => document.querySelector(s),
  canvas = $("#game"),
  ctx = canvas.getContext("2d", { alpha: false }), // release 159: opaque; render() paints every pixel
  settings = loadSettings(),
  input = createInput(document, globalThis, settings),
  [save, game] = startGame(await loadSave()), // release 792
  panel = $("#panel"),
  body = $("#panelBody"),
  pausePanel = $("#pausePanel"),
  optionsPanel = $("#optionsPanel"),
  optionsBody = $("#optionsBody"),
  atlas = $("#atlas"),
  journal = $("#journal"),
  mapCanvas = $("#mapCanvas"),
  mctx = mapCanvas.getContext("2d");
// Register game-dependent UI only after the asynchronous journey load completes.
setTimeout(() => {
  canvas.addEventListener("worldtap", (e) => {
    if (game.paused || viewportSeq) return; // Viewport Closed: taps are ignored too
    const r = canvas.getBoundingClientRect(),
      q = closeViewScreenToWorld(game, r.width, r.height, e.detail.clientX - r.left, e.detail.clientY - r.top) || screenToWorld( // Close View: the billboard or floor under the tap
        game,
        r.width,
        r.height,
        e.detail.clientX - r.left,
        e.detail.clientY - r.top,
      );
    if (game.aimTapWanted?.()) { const at = e.detail.aimAt || closeViewTapPick(game, r.width, r.height, e.detail.clientX - r.left, e.detail.clientY - r.top, game.aimTapReach?.()) || standardAimTap(game, q); if (game.aimTap(at || q)) { persistSoon(); return; } } // AIM_TAP (2026-12-28): with an aim mode open, the tap aims where the finger is (the surface drawn under it); a spot it can take is taken at once, else the nearest it can is marked
    if (game.riftAimArmed?.()) { const at = closeViewAimPick(game, r.width, r.height, e.detail.clientX - r.left, e.detail.clientY - r.top, game.riftReach?.()) || standardAimTap(game, q); game.riftAimTap(at || q); persistSoon(); return; } // AIM_SURFACE: the standard view takes the deck, bough or ground drawn under the tap // RIFT_AIM: the tap after arming Rift Step picks its point (the ground or a roof under the finger; RIFT_AIM_PLAY: the sky or a wall face is a point in the air, and a point past the reach is met at the reach)
    const hit = save.aimMode !== "build" && save.aimMode !== "act" && game.enemyAt(q.x, q.y); // release 309: tap a creature to lock on
    const cq = !hit && game.cloneAimArmed?.() ? closeViewSurfacePick(game, r.width, r.height, e.detail.clientX - r.left, e.detail.clientY - r.top) || standardAimTap(game, q) : null; if (!hit && (cq ? game.placeShadowClone?.(cq.x, cq.y, undefined, cq.level) : game.placeShadowClone?.(q.x, q.y))) { persistSoon(); return; } // AIM_SURFACE: on the surface drawn under the tap // release 365: the tap after a Shadow Clone sets it; 387: a tap on a creature locks it instead
    if (hit) { game.lockTarget(hit.id); return; }
    game.aimAt(q.x, q.y);
    const direction = {
      x: q.x - game.player.x - 0.5,
      y: q.y - game.player.y - 0.45,
    };
    if (save.aimMode === "attack")
      game.primaryAttack(performance.now(), direction);
    else if (save.aimMode === "tool" || (!save.aimMode && save.activeWeaponSlot === "secondary"))
      game.fireSecondary(performance.now(), direction);
    else if (save.aimMode === "act") game.interactAt(q.x, q.y);
    else if (save.aimMode === "build") game.buildAt(q.x, q.y); // release 267: build mode
    persistSoon(); // the Briar Stag fight stutter: coalesced (AUTOSAVE), not a save a tap
  });
  setInterval(() => {
    if (game.interactionRequested) {
      const id = game.interactionRequested;
      game.interactionRequested = null;
      openInteraction(id);
    }
    if (game.shopRequested) {
      game.shopRequested = false;
      openShop();
    }
    if (game.smithyRequested) { game.smithyRequested = null; openSmithy(game.message); } // release 441: Act at the town smith opens the forge
    if (game.area === "dungeon" && !panel.open && !game.paused && marginRun(save, game.areaId())?.offer?.length) { game.marginOfferRequested = false; openMarginOffer(); } // release 459: a page left on offer by an older release (473 applies pages at once)
    if (game.marginPasteRequested) { game.marginPasteRequested = false; openScrapbookPaste(); } // release 459
    if (game.crownSlingRequested) { const id = game.crownSlingRequested; game.crownSlingRequested = null; openCrownSling(id); } // the Crown Sling: Act at an unbound sling opens its panel
    if (game.kitchenRequested) { const id = game.kitchenRequested; game.kitchenRequested = null; kitchenPick = []; openKitchen(id, game.message); } // release 447: Act at a cook opens the kitchen
    const tool = document.querySelector('[data-action="tool"]'),
      attack = document.querySelector('[data-action="attack"]'),
      act = document.querySelector('[data-action="interact"]');
    $("#attackInfo").textContent =
      `ATTACK ${save.equipment[save.activeWeaponSlot]?.name || "none"}`;
    $("#spellInfo").textContent =
      `SPELL ${(SPELLS[save.equippedSpell] || SPELLS["ember-ring"]).name}`;
    $("#toolInfo").textContent =
      `TOOL ${save.equipment.secondary?.name || "none"}${save.aimMode === "tool" ? " [ACTIVE]" : ""}${game.roundsSummary?.() || "" /* tool rounds (game.ts roundsSummary) */}${(game.orreryLockUntil || 0) > (game.lastUpdateNow || 0) ? ` · overloaded ${Math.ceil((game.orreryLockUntil - game.lastUpdateNow) / 1000)}s` : ""}${game.carbineOn?.() ? ` · Kill Shot ${game.killShotLeft() > 0 ? `${Math.ceil(game.killShotLeft())}s` : "ready"}` : "" /* the Carbine's Kill Shot (tool-forms.ts KILL_SHOT) */}`; // the Aether Orrery
    tool?.classList.toggle("selected", save.aimMode === "tool");
    attack?.classList.toggle("selected", save.aimMode === "attack");
    attack?.classList.toggle("art-armed", !!game.weaponArtArmed?.()); // weapon-arts.ts: the weapon's art is armed (a light glint)
    act?.classList.toggle("selected", save.aimMode === "act");
    document.querySelector('[data-action="utility"]')?.classList.toggle("selected", save.aimMode === "build" && slotTool(save, "d")?.tool === "build"); // release 874: Build on the utility button (slot D, shown as 1)
    // The Oculus button (2026-11-15) is dimmed where a tap would be refused (oculus.ts oculusAvailable: the same rules the
    // utility button's Oculus answered to); a tap there still says why. Checked here, ten times a second, not every frame.
    document.querySelector("#oculusButton")?.classList.toggle("unavailable", !game.paused && !!game.map && !oculusAvailable(game).ok);
  }, 100);
}, 0);
// Release 734 (S4): a journey that validates but still throws in new Game left only "could not start", with no way to the
// Journeys screen. Its slot is marked damaged (this page never writes it) and a fresh, unsaved journey starts instead,
// under the Journeys screen (opened below), where the player can Recover, Import, Delete or switch slots.
function startGame(loaded){try{const g=new Game(loaded,performance.now());try{g.giftMoonPhase()}catch(error){console.warn("Moon Phase gift skipped",error)}try{g.giftCinderIron()}catch(error){console.warn("Cinder iron gift skipped",error)}/* the one-time cinder iron gift (items.ts giftCinderIron) *//* the one-time Moon Phase gift (moonbeam-find.ts giftMoonPhase): production journeys only; a failure never stops the start */return[loaded,g]}catch(error){console.error("Journey failed to start",error);markSlotDamaged(getActiveSlot(),`This journey could not start (${error?.message||error}). It has been kept unchanged.`);const fresh=freshSave();return[fresh,new Game(fresh,performance.now())]}}
globalThis.corridorStewardReport=()=>worldStewardReport(save);
const perfEnabled = new URLSearchParams(location.search).has("perf") || settings.diagnostics,
  perfSamples = { frame: [], input: [], update: [], render: [], hud: [], notices: [], persist: [] },
  navigationStats = { lookups: 0, rebuilds: 0 };
function currentQuality(){return effectiveQuality(settings,{width:innerWidth,height:innerHeight,deviceMemory:navigator.deviceMemory,hardwareConcurrency:navigator.hardwareConcurrency})}
game.deathPause = true; // release 329: the played game pauses after a world beast fells the Wayfarer (Game.tickFallen)
game.deathBeat = VIEWPORT_CLOSED.fall; // Viewport Closed (2026-11-04): every death holds a short beat of the fall, then the sequence (viewportFrame)
game.deathBeastBeat = VIEWPORT_CLOSED.fall + VIEWPORT_CLOSED.close; // with a great beast there, the world stays live (it looms over the corpse) until black
function applyPresentationSettings(){/* release 345 beastTries: retired 2026-11-18 (world-beasts.ts BEAST_ENGAGEMENT); the setting is still kept in saved settings */game.damageNumbers=settings.damageNumbers!==false;/* release 461 */document.documentElement.style.setProperty("--ui-scale",String(settings.uiScale));document.documentElement.style.fontSize=`${16*settings.textScale}px`;document.body.classList.toggle("high-contrast",settings.highContrast);document.body.classList.toggle("reduce-motion",settings.reduceMotion||settings.safeMode);game.presentation={...settings,effectiveQuality:currentQuality()};if(audioGain)audioGain.gain.value=masterLevel();backgroundMusic.setMasterLevel(masterLevel());backgroundMusic.setEnabled(settings.backgroundMusic);if(musicBus)musicBus.gain.value=AUDIO_MIX.music*settings.musicVolume;if(director)director.calmOnly=settings.soundtrack==="calm";if(settings.trackTitles===false||!(masterLevel()*settings.musicVolume>0))hideNowPlaying();/* the now-playing label: off, or the music silent */if(soundtrack)soundtrack.setQuality(currentQuality());if(battleSfx){battleSfx.setVolume(settings.effectsVolume);battleSfx.setQuality(currentQuality())}resize()}
// Diagnostic probe (release 165): a timed recording started from Options → System; see diagnostic-probe.ts.
const probe = createProbe(), probeDodge = createDodgeWatch(), PROBE_REPORT_KEY = "corridor-probe-report";
setWriteTimingListener((t)=>probe.save(t)); // release 555: each save write, with the database's main-thread copy time
let probePhases = {}, probeGround = { builds: 0, patches: 0 }, probeInterval = 0, probePrevious = null;
// Perf spikes: what the render phase draws after render() (the dungeon systems and ranged effects; Viewport Closed), and the
// section terrain cache's hits and misses, so a long frame says whether it generated a section.
const probeRenderExtra = { effects: 0, viewport: 0 }; let probeTerrain = { hits: 0, misses: 0, warms: 0 };
for (const type of ["pointerdown", "pointerup", "pointercancel", "lostpointercapture", "touchstart", "touchend", "touchcancel"]) document.addEventListener(type, (e) => probe.pointer(e), { capture: true, passive: true });
function storedProbeReport(){if(probe.report)return probe.report;try{return JSON.parse(localStorage.getItem(PROBE_REPORT_KEY)||"null")}catch{return null}}
function probeSample(interval){
  const r=rendererDiagnostics(),builds=r.groundBuilds||0,patches=r.groundPatches||0,ground={builds:builds-probeGround.builds,patches:patches-probeGround.patches};probeGround={builds,patches};
  const T=sectionTerrainCacheStats(),terrain={hits:T.hits-probeTerrain.hits,misses:T.misses-probeTerrain.misses,warms:crossWarms-probeTerrain.warms};probeTerrain={hits:T.hits,misses:T.misses,warms:crossWarms};
  const parts={ground:renderTimings.ground,world:renderTimings.world,overlay:renderTimings.overlay,view:renderTimings.view,groundImage:renderTimings.groundImage,effects:probeRenderExtra.effects,viewport:probeRenderExtra.viewport};
  parts.other=Math.max(0,(probePhases.render||0)-parts.ground-parts.world-parts.overlay-parts.view-parts.effects-parts.viewport); // simClockDraw's own work, or anything else render() did not time (groundImage is inside ground)
  const current={phases:probePhases,render:parts,ground,terrain,context:{area:game.area,steps:simClock.steps/* the Briar Stag fight stutter: world steps this frame (0 on about half the frames of a 120 Hz screen, by design) */,aboard:!!save.boat?.aboard,openSea:!!game.map?.openSea,section:game.area==="overworld"?`${game.rx},${game.ry}`:String(game.areaId?.()||"").split(":").slice(-2).join(":"),enemies:game.enemies.length,projectiles:game.projectiles.length,effects:game.effects.length,visibleTiles:r.visibleTiles,visibleObjects:r.visibleObjects}};
  // Release 167: the interval ending at this frame's start covers the previous frame (its work and the browser painting
  // it), so it is paired with that frame's phases; release 165 paired it with this frame's and misplaced every hitch.
  if(probePrevious)probe.frame({interval,...probePrevious});
  probePrevious=current;probePhases={};
  if(!probe.running){const report=probe.report;try{localStorage.setItem(PROBE_REPORT_KEY,JSON.stringify(report))}catch{}game.message=`Diagnostic probe finished (${report.seconds}s, ${report.frames} frames). Options → System → Copy probe report, then paste it to Claude.`}
}
function recordPerf(kind, value) {
  if (!perfEnabled) return;
  const values = perfSamples[kind];
  values.push(value);
  if (values.length > 600) values.shift();
}
function measured(kind, fn) {
  if (!perfEnabled && !probe.running) return fn();
  const start = performance.now(), value = fn(), took = performance.now() - start;
  recordPerf(kind, took);
  if (probe.running) probePhases[kind] = (probePhases[kind] || 0) + took;
  return value;
}
function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
}
globalThis.corridorPerfReport = () => {
  const summary = {};
  for (const [kind, values] of Object.entries(perfSamples))
    summary[kind] = {
      samples: values.length,
      median: percentile(values, .5),
      p95: percentile(values, .95),
      p99: percentile(values, .99),
      over25: values.filter((q) => q > 25).length,
      over40: values.filter((q) => q > 40).length,
      over60: values.filter((q) => q > 60).length,
    };
  return {
    enabled: perfEnabled,
    area: game.area,
    quality: currentQuality(),
    canvas: { width: canvas.width, height: canvas.height, cssWidth: canvas.clientWidth, cssHeight: canvas.clientHeight },
    active: { objects: game.map.objects.length, enemies: game.enemies.filter((e) => !e.dead).length, projectiles: game.projectiles.length, effects: game.effects.length },
    navigation: { ...navigationStats, source: "cached-dual-targets" },
    renderer: rendererDiagnostics(),
    simulation: game.performanceStats ? { ...game.performanceStats } : null,
    hunts: huntIntegrationDiagnostics(save),
    scene: { active: sceneRuntime?.active || null, shot: sceneRuntime?.shot || 0, actors: sceneRuntime?.plan?.shots?.[sceneRuntime.shot]?.choreography?.length || 0 },
    summary,
  };
};
const inventoryView = { slot: "all", tier: "all", sort: "score" };
let last = performance.now(),
  clock = 0,
  simClock = createSimClock(), // feel pass 1 (sim-clock.ts): the world's fixed steps and the draw's interpolation
  prewarmHeld = null, // feel pass 1: the floor whose Close View walls are being built in their own task (one held frame a floor)
  mapView = { x: game.rx, y: game.ry, zoom: 1, selected: null, panX: 0, panY: 0, overview: false }, // overview: the Atlas pages (atlas-view.ts ATLAS_PAGES)
  mapMode = "atlas";
let atlasDrag = null,
  atlasPinch = null,
  overlayPause = false,
  suppressMapClick = false,
  bannerTimer = 0,
  nearbyNotice = "",
  atlasOpenedAt = -Infinity,
  sigilAtlas = false; // CROSSING_SIGIL: the Atlas was opened to use a Crossing Sigil (its travel button burns one, anywhere)
const atlasPointers = new Map();
const announcedThreats = new Set();
function showEventBanner(title, detail = "", kind = "discovery") {
  const banner = $("#eventBanner");
  banner.querySelector("strong").textContent = title;
  banner.querySelector("span").textContent = detail;
  banner.className = kind;
  placeEventBanner();
  requestAnimationFrame(() => banner.classList.add("visible"));
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => banner.classList.remove("visible"), 3200);
}
// Release 559 (Tim: "when you complete a hunt or... whatever quest you active quest you have, it's a quest complete... just
// get a banner"): QUEST COMPLETE banners wait in a queue and show one at a time, after any other banner of that moment.
// Hunts queue theirs (game.questNotices); the rest are noticed here: Old Quillon's errand done, the seventh bell rung, the
// Surveyor's Chain whole. The first look at a journey only notes where things stand.
const QUEST_BANNER={gap:3400,checkEvery:500},questQueue=[],questWatch={ready:false};let questBannerFreeAt=0,questCheckedAt=-1e9;
function watchQuests(now){
  if(game.questNotices?.length){questQueue.push(...game.questNotices);game.questNotices.length=0}
  if(game.spiderSay?.length){spiderSpeak(game.spiderSay.join(" "));game.spiderSay.length=0} // Hidden Deeds: the spider's murmurs, spoken when its voice is on (hidden-deeds-run.ts)
  if(now-questCheckedAt>=QUEST_BANNER.checkEvery){questCheckedAt=now;
  if(questWatch.save!==save)questWatch.ready=false; // another journey: look first, announce nothing
  const w=save.wanderer?.quest,lc=save.relayNetwork?.coordinate,sig={errand:w?.done?`${save.wanderer.stage}:${w.type}`:null,bells:bellsRung(save).length,surveyor:surveyorComplete(save),listener:save.narrative?.facts?.["relay.networkAnswered"]?(lc?`${lc.rx}, ${lc.ry}`:"answered"):null,returns:Math.floor(Number(save.farArray?.returns)||0)};
  if(questWatch.ready){
    if(sig.errand&&sig.errand!==questWatch.errand)questQueue.push({title:"QUEST COMPLETE",detail:"Old Quillon's errand · find him on the road for your reward",kind:"quest"});
    if(sig.bells>=BELLS.count&&questWatch.bells<BELLS.count)questQueue.push({title:"QUEST COMPLETE",detail:"The Seven Bells · all seven have rung",kind:"quest"});
    if(sig.surveyor&&!questWatch.surveyor)questQueue.push({title:"QUEST COMPLETE",detail:"The Surveyor's Chain · all its links recovered",kind:"quest"});
    // Release 649 (Tim: "when you unlock the fifth relay... a special... heading on the screen... listener revealed"): the network
    // answers with the Listener's Mouth, and again whenever the Listener moves on to a new one.
    if(sig.listener&&sig.listener!==questWatch.listener&&sig.listener!=="answered"&&questWatch.listener&&questWatch.listener!=="answered"&&save.farArray?.cycle>=3)questQueue.unshift({title:"THE MOUTH HAS MOVED",detail:`A Listener has entered the corridor · the Mouth stands now at ${sig.listener}`,kind:"listener"}); // LISTENER_CYCLE v3 (Tim, 2026-11-25): every five relays
    else if(sig.listener&&sig.listener!==questWatch.listener&&sig.listener!=="answered")questQueue.unshift({title:"LISTENER REVEALED",detail:`A Listener has entered the corridor · its Mouth stands at ${sig.listener}`,kind:"listener"});
    else if(sig.listener&&sig.returns>questWatch.returns)questQueue.unshift({title:"A LISTENER HAS ENTERED THE CORRIDOR",detail:`Return to the Listener's Mouth at ${sig.listener}`,kind:"listener"}); // Tim, 2026-11-05: every five relays it returns to the same Mouth
  }
  Object.assign(questWatch,sig,{ready:true,save});}
  if(questQueue.length&&now>=questBannerFreeAt){const q=questQueue.shift();showEventBanner(q.title,q.detail,q.kind);if(q.say)spiderSpeak(q.say);questBannerFreeAt=now+QUEST_BANNER.gap}
}
// Hidden Deeds: a banner's spider line (`say`) and its murmurs are spoken through the spider's voice, only when the player turned it on.
function spiderSpeak(text){try{const r=readVoice();if(r.on)speakText(text,{rec:r})}catch{/* no speech here */}}
// First-use hints (Progression Phase 4; docs/progression-design.md 4A.2, 4A.6; hints.ts): one short line on a small card under the
// message line, once per journey per subject, never in a fight, a scene, a menu, Look mode or dialogue, one at a time, at least
// 45 s apart and at most 4 in 10 minutes. ✕ dismisses it; "How to" opens the ability's page (the Journal pauses, as it always
// does); it fades by itself. A banner subject (the first constellation point, the first lead) goes through the banner queue.
// Checked on the banner queue's cadence (HINT_BUDGET.checkEvery); the holdings scan runs every HINT_BUDGET.scanEvery.
const hints=hintQueue(),hintPos={x:NaN,y:NaN,map:null};let hintCheckedAt=-1e9,hintScannedAt=-1e9,hintArrivedAt=-1e9,hintFade=0,hintGuidance=save.guidance;
const hintCard=(()=>{const c=document.createElement("aside"),t=document.createElement("span"),how=document.createElement("button"),x=document.createElement("button");c.id="hintCard";c.className="hint-card";c.setAttribute("role","status");c.hidden=true;t.className="hint-text";how.type="button";how.className="hint-how";how.textContent="How to";x.type="button";x.className="hint-close";x.setAttribute("aria-label","Dismiss hint");x.textContent="✕";c.append(t,how,x);($("#messageViewport")?.parentElement||document.body).append(c);return{c,t,how,x}})();
function hideHint(){clearTimeout(hintFade);hintCard.c.classList.remove("visible");hintCard.c.hidden=true;dismissHint(hints)}
hintCard.x.onclick=()=>hideHint();
// The Relic Hunter's card (relic-hunter-run.ts; Tim, 2026-12-09): "RELIC IN RANGE" with "Let's hunt for it", or, during a hunt,
// "ANOTHER RELIC IN RANGE" with "Hunt this one instead" (the hunt goes on unless it is tapped). The hint card's look and place; it
// fades by itself, ✕ lets it go. It shows only what game.relicOffer holds, and only one at a time.
const relicCard=(()=>{const c=document.createElement("aside"),t=document.createElement("span"),go=document.createElement("button"),x=document.createElement("button");c.id="relicCard";c.className="hint-card relic-card";c.setAttribute("role","status");c.hidden=true;t.className="hint-text";go.type="button";go.className="hint-how";x.type="button";x.className="hint-close";x.setAttribute("aria-label","Dismiss");x.textContent="✕";c.append(t,go,x);($("#messageViewport")?.parentElement||document.body).append(c);return{c,t,go,x,offer:null,fade:0}})();
function hideRelicCard(){clearTimeout(relicCard.fade);relicCard.c.classList.remove("visible");relicCard.c.hidden=true;relicCard.offer=null}
relicCard.x.onclick=()=>{game.relicOffer=null;hideRelicCard()};
relicCard.go.onclick=()=>{const r=game.huntRelic();hideRelicCard();if(r?.ok)persistSoon()};
function watchRelicOffer(){const o=game.relicOffer||null;if(o===relicCard.offer)return;if(!o){hideRelicCard();return}
  relicCard.offer=o;relicCard.t.textContent=o.text||`${o.another?"Another relic":"Relic"} in range: ${o.detail}`;/* a region lead's card carries its own words */relicCard.go.textContent=o.button;relicCard.c.hidden=false;relicCard.c.classList.toggle("still",!!(settings.reduceMotion||settings.safeMode));requestAnimationFrame(()=>relicCard.c.classList.add("visible"));
  clearTimeout(relicCard.fade);relicCard.fade=setTimeout(()=>{if(game.relicOffer===o)game.relicOffer=null;hideRelicCard()},RELIC_HUNTER.notice.gap*2000)}
function showHint(h){
  if(h.kind==="banner"){questQueue.push({title:h.title,detail:h.text,kind:"discovery"});return}
  hintCard.t.textContent=input.glyphs(h.text);hintCard.how.hidden=!h.howTo;hintCard.how.onclick=()=>{hideHint();openJournal(`howto:${h.howTo}`)};
  hintCard.c.hidden=false;hintCard.c.classList.toggle("still",!!(settings.reduceMotion||settings.safeMode));requestAnimationFrame(()=>hintCard.c.classList.add("visible"));
  clearTimeout(hintFade);hintFade=setTimeout(hideHint,HINT_BUDGET.showMs);
}
function hintBusy(){
  if(game.paused||glimpseRun||compassMenuOpen||closeViewLookActive()||game.rite||game.fall||[atlas,panel,journal,optionsPanel,pausePanel].some((d)=>d?.open))return true;
  for(const e of game.enemies)if(e&&!e.dead&&e.hp>0&&!e.ambient&&(e.aggro||e.pentArenaAwake))return true; // a foe aggroed or engaged (a boss, a Listener's, a Pentagon trial's)
  return false;
}
const packButton=document.querySelector('[data-action="menu"]'),pausedJournalButton=$("#pausedJournal"),pausedArcanumButton=$("#pausedArcanum");
function watchHints(now){
  if(now-hintCheckedAt<HINT_BUDGET.checkEvery)return;hintCheckedAt=now;
  const mode=hintMode(settings);
  if(save.guidance!==hintGuidance){hintGuidance=save.guidance;if(hintGuidance&&(hintGuidance.pick||hintGuidance.pin||hintGuidance.follow))noteFollow(save)} // 4.3: a lead followed (types.ts setCompassChoice makes a new record each choice)
  if(now-hintScannedAt>=HINT_BUDGET.scanEvery){hintScannedAt=now;for(const h of hintScan(save,mode))offerHint(save,hints,h,now,mode)}
  if(game.leadNotice){game.leadNotice=false;offerHint(save,hints,hintFor(save,"lead:first"),now,mode)}
  if(mode==="on"&&encumberedAny(game))offerHint(save,hints,hintFor(save,"status:encumbered"),now,mode);
  if(hintPos.map!==game.map)hintArrivedAt=now;const moving=hintPos.map===game.map&&Math.hypot(game.player.x-hintPos.x,game.player.y-hintPos.y)>.05;hintPos.map=game.map;hintPos.x=game.player.x;hintPos.y=game.player.y;
  const h=hintStep(save,hints,now,{busy:hintBusy(),moving,arrivedAt:hintArrivedAt,mode});if(h)showHint(h);
  updateCompassCaption(); // the idle compass's first-session caption (4.1)
  hudSet(packButton,"class:has-dot",packDot(save,mode)); // the first free constellation point (4A), until the Arcanum is opened
  hudSet(pausedArcanumButton,"class:has-dot",packDot(save,mode)); // menus phase 4: and on the hub's Arcanum tile (phase 5: "Build" is the Arcanum again)
  hudSet(pausedJournalButton,"class:has-dot",mode!=="off"&&game.area==="overworld"&&leadDot(save,!!(compassPin||compassFollow||compassPick))); // 4.3: no needle and no lead followed for a while
}
function updateWorldNotices() {
  if(game.defeatNotice){const notice=game.defeatNotice;game.defeatNotice=null;showEventBanner(notice.title,notice.detail,notice.kind);if(notice.sound)playNoticeSound(notice.sound);questBannerFreeAt=performance.now()+QUEST_BANNER.gap;}
  watchQuests(performance.now());
  watchHints(performance.now()); // Progression Phase 4
  watchRelicOffer(); // the Relic Hunter's card
  watchHunter(game, performance.now(), REGION_BANNER.kinds); // its shared moments (hunter-watch.ts: a close call each frame, the counters every few seconds)
  {const done=takeCompletedReading();if(done)showEventBanner("RECITATION COMPLETE",`${done==="elders"?"The Elder Wanderers":done==="trio"?"The Infinite Trio":READINGS[done].name} · Mastered`,"discovery");} // release 191 (Tim)
  if(game.throneCue){game.throneCue=false;playThrone()} /* the Throne: life III begins */ if(game.glimpseCue){const cue=game.glimpseCue;game.glimpseCue=null;const id=glimpseRun?null:glimpseFor(save,cue,game.rx,game.ry,Math.random,{family:settings.familySafe});if(id)playGlimpse(id)} // release 193
  for (const e of game.enemies) if (!e.dead && (e.boss || e.apertureEncounter) && !announcedThreats.has(e.id)) {
    announcedThreats.add(e.id);
    if (e.shifted) continue; // a beast the shift raised (rendhorn-hooks.ts): its own banner said so
    // Release 527 (Tim: "when you're in a dungeon, [it] should only say major threat when there's a world boss... there
    // shouldn't be any announcement when you get into the dungeon"): in a crossing only a world beast is announced.
    if (game.area !== "dungeon" || e.worldBeast || e.worldBoss) showEventBanner(e.boss ? "MAJOR THREAT" : "CORRIDOR BREACH", ((n) => n && n !== e.kind ? n : e.kind.replace(/([A-Z])/g," $1").trim())(researchName(e.kind)) + " has entered this section", "danger"); // its display name (bestiary-lore.ts researchName), else the kind spaced
    if(e.boss&&(e.eliteId||e.worldBoss||e.kind==="riftColossus"))queueScene(save,"rift-arrival",e.id);
  }
  const activatedHere=!!save.checkpoints?.[`${game.rx},${game.ry}`];let o=null,nearest=Infinity;for(const q of game.map.objects||[]){if(!["checkpoint","dungeon","shrine","ruinMarker","bossCue"].includes(q.kind)||(q.kind==="checkpoint"&&activatedHere))continue;const distance=Math.hypot(q.x-game.player.x,q.y-game.player.y);if(distance<nearest){nearest=distance;o=q}}const key=o&&nearest<2.4?game.areaId()+":"+o.id:"";
  if(key&&key!==nearbyNotice){nearbyNotice=key;let title=o.kind==="checkpoint"?"WAYGLASS REACHED":o.kind==="dungeon"?"CROSSING REACHED":o.kind==="bossCue"?"CORRIDOR BREACH":"SITE REACHED",detail=o.name||({dungeon:"Buried Crossing",checkpoint:"Wayglass Beacon",shrine:"Singing Array",ruinMarker:"Broken Observatory",bossCue:"Major Threat"}[o.kind]||"Unusual Site");if(o.kind==="shrine"){title="REST POINT REACHED";detail=`${detail} · respawn updated; no fast travel`;save.activeCheckpoint={rx:game.rx,ry:game.ry,x:o.x,y:o.y,name:o.name||"Singing Array"};save.worldFlags[`rest:${game.rx},${game.ry}:${o.id}`]=true;game.sync()}showEventBanner(title,detail,o.kind==="bossCue"?"danger":"discovery");}
  else if(!key)nearbyNotice="";
}
function apertureStatsCard() {
  const p = save.perception,
    tier = apertureTier(p.aperture),
    next = APERTURE_THRESHOLDS[tier],
    q = immersionThreat(save, game.rx, game.ry),
    card = document.createElement("section");
  card.className = "aperture-card item";
  card.dataset.aperture = "stats";
  const h = document.createElement("strong"),
    text = document.createElement("p");
  h.textContent = `APERTURE ${p.aperture} · ${apertureBand(p.aperture).name.toUpperCase()} (TIER ${tier})`;
  const held = p.aperture >= apertureCeiling(save); // release 279: the stage holds the Aperture
  text.textContent = held
    ? `Stage ${stageOf(save)}: the Aperture holds at tier ${tierCap(save)} until the Listener falls${listenerKills(save) >= STAGES.firstKills ? " again" : ""} at the Far Gate.`
    : next ? `${next - p.aperture} until the ${apertureBand(next).name} band.${listenerGated(save, tier + 1) ? ` It opens only once a Listener falls at the Far Gate: until then the Aperture holds at ${apertureCeiling(save)}.` : ""}` : "Every band reached."; // Paths part 1: the Listener named before the hold
  card.append(h, text);
  if (tier > 3) {
    const r = tier - 3, detail = document.createElement("p");
    detail.textContent = `Resonance ${r}: +${r * 6} maximum health, +${wayfarerDamage(r * 2)} melee and +${wayfarerDamage(r * 2)} spell damage. Aperture encounters grow stronger and more frequent with each band.`;
    card.append(detail);
  }
  if (tier >= 1) {
    const detail = document.createElement("p");
    detail.textContent = `Threat ring ${q.ring}${Number.isFinite(q.baseRing) ? ` (section ring ${q.baseRing}, ${immersionLabel(immersionLevel(save))})` : ""} · enemy vitality ×${q.hpMultiplier.toFixed(2)} · memories ${p.discoveries.memories}`;
    card.append(detail);
  }
  if (tier >= 2) {
    const detail = document.createElement("p");
    detail.textContent = `Unseen crossings found ${p.discoveries.doors}. Completed dungeons may now contain annex doors.`;
    card.append(detail);
  }
  if (tier >= 3) {
    const detail = document.createElement("p");
    detail.textContent = `Deep relics ${p.discoveries.relics}. Fine enemy and environmental structures are visible.`;
    card.append(detail);
  }
  return card;
}
new MutationObserver(() => {
  if (
    body.querySelector("h2")?.textContent === String(save.name) &&
    !body.querySelector('[data-aperture="stats"]')
  )
    body.querySelector("h2").after(apertureStatsCard());
}).observe(body, { childList: true, subtree: false });
function render(ctx, game, w, h, now) {
  const attackUntil = game.player.attackUntil,
    telegraphs = game.enemies.map((e) => e.telegraph);
  const frameTransform = ctx.getTransform(); // release 694
  try {
    game.renderObjectPredicate ||= (o) => perceived(o, game.save);
    game.player.attackUntil = 0;
    for (const e of game.enemies) e.telegraph = 0;
    baseRender(ctx, game, w, h, now);
    drawApertureVisuals();
    if (game.oculus) drawOculus(null, now); // release 874
  } catch (error) {
    // Release 694 (Tim's diagnostic: one draw threw mid-frame, the camera's ctx.restore() never ran, and every later frame was drawn
    // through the leaked translate, clip and alpha, the screen broken into shifted pieces): a frame that throws is noted and the
    // canvas is reset to the transform it began with, so one bad draw can never spoil the frames after it.
    noteError(error); resetCanvasState(ctx, frameTransform);
  } finally {
    game.player.attackUntil = attackUntil;
    for (let i = 0; i < game.enemies.length; i++)
      game.enemies[i].telegraph = telegraphs[i];
  }
}
// Close View draws these onto its ground texture (layer: { ctx, w, h }); otherwise they draw on the screen as always.
const screenCtx = () => ctx;
// Release 874: the Oculus's dais, on the screen or (in Close View) on the floor texture, placed like the aperture marks.
function drawOculus(layer, now) {
  const o = game.oculus; if (!o || o.map !== game.map || (!layer && closeViewShowing(game)) || (layer && closeViewDrawsProps())) return; /* 2026-11-11: the GPU scene stands it up as a blue dais (close-view.ts CLOSE_VIEW_PROPS) */
  const c = layer ? layer.ctx : screenCtx(), W = layer ? layer.w : globalThis.innerWidth, H = layer ? layer.h : globalThis.innerHeight, s = Math.round(Math.max(28, Math.min(44, W / 12))), p = game.player;
  drawOculusDais(c, o, now, (x) => W / 2 + (x - p.x) * s, (y) => H / 2 + (y - p.y) * s, s, !!(game.presentation?.reduceMotion || game.presentation?.safeMode));
}
function drawApertureVisuals(layer = null) {
  if (!layer && closeViewShowing(game)) return; // Close View drew these on its floor (CLOSE_VIEW_HOOKS.groundLayers)
  const ctx = layer ? layer.ctx : screenCtx(), innerWidth = layer ? layer.w : globalThis.innerWidth, innerHeight = layer ? layer.h : globalThis.innerHeight;
  const s = Math.round(Math.max(28, Math.min(44, innerWidth / 12))),
    sx = (x) => innerWidth / 2 + (x - game.player.x) * s,
    sy = (y) => innerHeight / 2 + (y - game.player.y) * s,
    t = performance.now() / 600;
  ctx.save();
  const solid = !!layer && closeViewDrawsProps(); /* 2026-11-11: in the GPU scene the crystals float as models (close-view.ts CLOSE_VIEW_PROPS) */
  for (const o of game.map.objects)
    if (perceived(o, save) && o.visualTier && !(solid && CLOSE_VIEW_PROPS.objects[o.kind])) {
      const x = sx(o.x + 0.5),
        y = sy(o.y + 0.5);
      // Release 479 (Tim: "the crystals that the rift... the guardians spawn... they're the same crystalline, it's kind of
      // confusing... like a starburst... or a different color... or a different outline"): the Unseen Crossing, the rift a
      // fallen guardian opens, is a slowly turning teal eight-pointed starburst; the inscription and relic stay violet diamonds.
      if (o.kind === "apertureDoor") {
        ctx.strokeStyle = "#8ff0e0"; ctx.fillStyle = "#1f8a7a55"; ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) { const a = t * 0.35 + (i * Math.PI) / 8, q = s * (i % 2 ? 0.24 : 0.6); ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#e6fffa"; ctx.beginPath(); ctx.arc(x, y, s * 0.09, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      ctx.strokeStyle = o.visualTier > 2 ? "#f0c8ff" : "#ad7bd6";
      ctx.fillStyle = o.visualTier > 2 ? "#7b3fa655" : "#563f7955";
      ctx.lineWidth = 2 + o.visualTier;
      ctx.beginPath();
      ctx.moveTo(x, y - s * 0.55);
      ctx.lineTo(x + s * 0.42, y);
      ctx.lineTo(x, y + s * 0.55);
      ctx.lineTo(x - s * 0.42, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  for (const e of game.enemies)
    if (!e.dead && e.traits?.includes("orbital")) {
      const x = sx(e.x + 0.5),
        y = sy(e.y + 0.45),
        r = s * Math.max(.68,(Number(e.scale)||1)*.62);
      ctx.strokeStyle = e.visualTier > 2 ? "#f1d6ff" : "#bb83df";
      ctx.lineWidth = 2.25;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = t + (i * Math.PI) / 5,
          q = r * (1.1 + (i % 2) * 0.25);
        ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  ctx.restore();
}
const objective = $("#objective"),
  hud = $("#hud"),
  hudDetails = $("#hudDetails"),
  hudToggles = [$("#hudExpand")].filter(Boolean), // release 113: the bottom-row Menu toggle became spell slot B
  navCompass = $("#navCompass"), navCompassSlot = $("#navCompassSlot"), lookSubject = $("#lookSubject"),
  navGuidanceArrow = $("#navGuidanceArrow"),
  navManualArrow = $("#navManualArrow");
let navigationCache = { key: null, map: null, guidance: null, manual: null };
const compassArrival = compassArrivalState(true); // quiet (2026-11-25): a journey resumed at its target gives no second banner; 2026-11-19 (Tim): WAYPOINT REACHED for the compass's target (atlas-view.ts COMPASS_ARRIVAL)
// Release 153: the compass always has somewhere to point. Objectives are ranked nearest first (ties by kind, in this
// order); tapping the compass steps to the next one. Explored sections still holding an unfinished challenge (an
// Atlas site whose dungeon or arena is not resolved) count as objectives, as do story targets and nearby signals.
const OBJECTIVE_KINDS={hunt:{rank:0,label:"Hunt"},story:{rank:1,label:"Story"},challenge:{rank:2,label:"Challenge"},danger:{rank:3,label:"Danger"},crossing:{rank:4,label:"Signal"},event:{rank:5,label:"Signal"}};
// Release 185 (Tim): a Major Danger (Colossus Trace) is evidence, not a task; nothing ever resolves it, so counting it
// kept its section framed gold on the Atlas forever. It still shows as a danger sign; only crossings and arenas are open.
const CHALLENGE_SITES={dungeon:"Crossing",arenaEntrance:"Arena"},COMPASS_OBJECTIVE_LIMIT=12;
let objectiveCache={key:null,list:[],all:[]},compassPick=save.guidance?.pick??null,compassPin=(q=>q?.name===PENTAGON_FINDING.retiredPin?null:q)(save.guidance?.pin??null); // compassPin: a quest chosen in the Journal (release 155); a pin a Pentagon sigil set before 2026-11-05 is let go
// Release 279 (Tim: "when you close the map... it changes whatever way marker... or whatever active quest you have... it doesn't
// maintain it"): the compass's choice and a Journal pin are kept in the save (save.guidance, additive), so nothing but the
// Wayfarer's own choice changes them.
// Tim, 2026-11-19: the compass is sticky. It points at exactly the one target last actively chosen (a pin, a followed source or a
// pick; types.ts setCompassChoice), and only an active choice changes it: the tap cycle, the compass menu, the Journal's "Point
// compass here", or accepting a hunt or quest (game.ts and the Viewport write save.guidance through setCompassChoice too, so
// syncGuidance picks their choice up). A pin outranks the others, a follow a pick, so one write always leaves one target.
let compassFollow=save.guidance?.follow??null,guidanceSeen=save.guidance;
function syncGuidance(){if(save.guidance===guidanceSeen)return;guidanceSeen=save.guidance;const g=save.guidance||{};compassPick=g.pick??null;compassPin=g.pin??null;compassFollow=g.follow??null;navigationCache.key=null}
function rememberGuidance(){compassArrivalReset(compassArrival);/* a new choice re-arms the arrival banner */if(compassPin){compassPick=null;compassFollow=null}else if(compassFollow)compassPick=null;guidanceSeen=setCompassChoice(save,{pick:compassPick,pin:compassPin,follow:compassFollow});compassFollow=save.guidance.follow??null;navigationCache.key=null;persist()}
function chooseGuidance({pick=null,pin=null,follow=null}={}){compassPick=pick;compassPin=pin;compassFollow=follow;rememberGuidance()}
// The section an area id belongs to: dungeon:seed:gN[:rx:ry:...] and arena:vN:seed:rx,ry.
function sectionOfAreaId(id){const d=/^dungeon:[^:]+:g\d+(?::(-?\d+):(-?\d+))?/.exec(id);if(d)return d[1]===undefined?"0,0":`${d[1]},${d[2]}`;const a=/^arena:v\d+:[^:]+:(-?\d+),(-?\d+)/.exec(id);return a?`${a[1]},${a[2]}`:null}
function openChallengeSections(){
  const resolved=new Set();for(const[id,h]of Object.entries(save.consequences?.dungeons||{}))if(h?.resolved){const at=sectionOfAreaId(id);if(at)resolved.add(at)}
  const open=new Map();for(const[key,record]of Object.entries(save.atlas||{})){if(resolved.has(key))continue;const site=(record?.sites||[]).find((q)=>CHALLENGE_SITES[q.kind]);if(site)open.set(key,site)}
  return open;
}
function objectiveList(){
  // Release 159: a cheap key first (section and one-second bucket), so the frame loop does no counting between rebuilds.
  const quick=`${game.rx},${game.ry},${Math.floor(performance.now()/1000)}`;if(objectiveCache.quick===quick)return objectiveCache.list;
  const resolvedCount=Object.values(save.consequences?.dungeons||{}).filter((h)=>h?.resolved).length,
    liveHunts=activeSeedHunts(save),key=[game.rx,game.ry,Object.keys(save.atlas||{}).length,resolvedCount,save.viewport?.activeHuntId,save.relayNetwork?.coordinate?.rx,save.questingBeast?.active?.rx,save.wanderer?.quest?.done,Math.floor(performance.now()/5000),liveHunts.map((h)=>`${h.tower}|${h.where}|${h.x}|${h.y}|${h.door?.x}|${h.door?.y}`).join(";"),compassPick].join(":");
  if(objectiveCache.key===key){objectiveCache.quick=quick;return objectiveCache.list}
  const byKey=new Map(),add=(o)=>{const k=`${o.rx},${o.ry}`,prior=byKey.get(k);if(!prior||OBJECTIVE_KINDS[o.kind].rank<OBJECTIVE_KINDS[prior.kind].rank)byKey.set(k,o)},open=openChallengeSections();
  for(const t of wayfindingTargets(save.seed,game.rx,game.ry,save.worldGeneration,save))if(t.kind!=="beacon"&&!(t.kind==="crossing"&&save.explored[`${t.rx},${t.ry}`]&&!open.has(`${t.rx},${t.ry}`)))add({kind:t.kind==="story"&&t.name===save.viewport?.contracts?.[save.viewport?.activeHuntId]?.title?"hunt":t.kind,rx:t.rx,ry:t.ry,name:t.name});
  for(const[k,site]of open){const[rx,ry]=k.split(",").map(Number);add({kind:"challenge",rx,ry,name:site.name&&site.name!==site.kind?`${CHALLENGE_SITES[site.kind]}: ${site.name}`:CHALLENGE_SITES[site.kind],x:site.x,y:site.y})}
  const here=(o)=>Math.max(Math.abs(o.rx-game.rx),Math.abs(o.ry-game.ry));
  const all=[...byKey.values()].filter((o)=>here(o)>0||o.kind==="challenge").sort((a,b)=>here(a)-here(b)||OBJECTIVE_KINDS[a.kind].rank-OBJECTIVE_KINDS[b.kind].rank);
  const hunts=seedHuntObjectives(liveHunts,Object.fromEntries(liveHunts.map((h)=>[h.kind,SEEDS[h.kind]?.name])),game.rx,game.ry); // 2026-11-19 (Tim): each live seed hunt is a quest the tap cycles through, first in the list (atlas-view.ts seedHuntObjectives)
  // 2026-11-25 (the compass, rebuilt): a chosen signal the Wayfarer has walked away from (the waymarks list only the near ones) stays
  // the target while its section is unexplored and still holds the signal; explored, it is done, as the list itself says.
  const kept=[];if(typeof compassPick==="string"&&/^-?\d+,-?\d+$/.test(compassPick)&&!all.some((o)=>`${o.rx},${o.ry}`===compassPick)&&!save.explored?.[compassPick]){const[prx,pry]=compassPick.split(",").map(Number),sig=sectionSignals(save.seed,prx,pry,save.worldGeneration||1);if(sig?.crossing||sig?.event)kept.push({kind:sig.crossing?"crossing":"event",rx:prx,ry:pry,name:sig.crossing?"a buried crossing":"an unusual site"})}
  objectiveCache={key,quick,list:[...hunts,...all.slice(0,COMPASS_OBJECTIVE_LIMIT)],all:[...hunts,...all,...kept]}; // release 279: the chosen target is looked up in all of them
  return objectiveCache.list;
}
function compassObjective(){if(compassPick===null)return null;objectiveList();return objectiveCache.all.find((o)=>objectiveKey(o)===compassPick)||null} // release 279: a pick that is merely far off is kept; 2026-11-12: a finished one leaves the compass without a needle (no nearest objective by default)
function compassHeading(dx,dy){if(!dx&&!dy)return"here";return`${dy<0?"north":dy>0?"south":""}${dy&&dx?"-":""}${dx<0?"west":dx>0?"east":""}`}
// (2026-12-27, relic-hunter.ts LEAD_VIEW) a pin on a relic lead the view hides ("Unfound only") is passed over by the needle and the
// Atlas, kept in the save; asked at most once a second (or when the pin, the view or the area changes), never every frame.
const compassPinChosen=()=>compassPin;const hiddenPinCache={pin:null,view:false,map:null,at:-1e9,hidden:false};
function pinShown(pin){if(!pin)return null;const view=unfoundOnly(save);if(!view)return pin;const now=performance.now(),C=hiddenPinCache;if(C.pin!==pin||C.view!==view||C.map!==game.map||now-C.at>1000){C.pin=pin;C.view=view;C.map=game.map;C.at=now;C.hidden=relicPinHidden(save,pin)}return C.hidden?null:pin}
function navigationTargets() {
  navigationStats.lookups++;syncGuidance();const compassPin=pinShown(compassPinChosen());
  // Tim, 2026-11-19: one needle, at exactly the target last actively chosen (atlas-view.ts compassGuidance): a pin, else a followed
  // source (a hunt or quest accepted, or a marker chosen in the compass menu), else a pick. The tracked hunt, a far quest, quest
  // waymarks, the nearest seed hunt, the hatchling's rescue and the Atlas waypoint no longer point the compass by themselves; the
  // player's own markers (save.manualWaypoint, save.mapMarks) draw a needle only when chosen (no second, manual needle).
  const f=compassPin?null:compassFollow,pick=game.area==="overworld"&&!compassPin&&!f?compassObjective():null;
  const hunt=f?.kind==="hunt"?save.viewport?.contracts?.[f.id]:null,far=f?.kind==="far"?save.farQuests?.[f.id]:null,rescueQ=f?.kind==="rescue"?save.mounts?.hatchling?.quest:null,
    mark=f?.kind==="marker"?(f.id==="waypoint"?save.manualWaypoint:(save.mapMarks||[]).find(m=>`mark:${m?.color}`===f.id)):null,quest=f&&(f.kind==="quest"||hunt?.kind==="tracking")?compassQuest(save):null;const sw=f?.kind==="quest"&&f.id==="second"?save.lore?.second:null,swKey=sw?`${sw.found}:${sw.spot?.i},${sw.spot?.x},${sw.spot?.y}`:"",pq=f?.kind==="quest"?questOfFollow(f.id):null,pqKey=pq?`${questStep(save,pq)?.key}:${(questState(save,pq)?.places||[]).length}`:"";/* progression Phase 7: a followed quest's step and place *//* the Second Wayfarer: its next sighting moves as traces are read */
  const key=[game.area,game.rx,game.ry,pick?.rx,pick?.ry,pick?.x,pick?.y,pick?.name,compassPin?.rx,compassPin?.ry,compassPin?.name,f?.kind,f?.id,hunt?.status,hunt?.target?.rx,hunt?.target?.ry,hunt?.title,far?.status,far?.rx,far?.ry,rescueQ?.state,rescueQ?.rx,rescueQ?.ry,rescueQ?.x,save.mounts?.hatchling?.owned,mark?.area,mark?.rx,mark?.ry,mark?.label,(save.mapMarks||[]).length,quest,swKey,pqKey,save.relayNetwork?.coordinate?.rx,save.relayNetwork?.coordinate?.ry,typeof f?.id==="string"&&f.id.startsWith("thread:")?(save.lore?.threads?.[f.id.slice(7)]||[]).length:"",typeof f?.id==="string"&&f.id.startsWith("calcine")?calcineKey(save):"",f?.id==="watcher"?watcherFollowKey(save):""].join(":"); // 2026-11-25: the live Mouth (a Mouth pin follows it) and a followed thread's pieces read
  if(navigationCache.map===game.map&&navigationCache.key===key)return navigationCache;
  navigationStats.rebuilds++;
  const cues=game.area==="overworld"&&quest?game.map.objects.filter(q=>q.kind==="wayfindingCue"):[];
  // `here` (Progression Phase 4, 4.1): on an Exploration journey the Cairn Keeper's errand points at the nearest crossing from here.
  const guidance=compassGuidance(save,{area:game.area,pin:compassPin,follow:f,pick,cues,rescue:rescueQ?rescueGuidance(save.mounts?.hatchling):null,here:{rx:game.rx,ry:game.ry,objects:game.map?.objects}});
  navigationCache={key,map:game.map,guidance,manual:null};
  return navigationCache;
}
// 2026-11-25 (the compass, rebuilt): with `r` (the frame's readout, atlas-view.ts compassReadout of this same target) the needle
// turns by the readout's own vector, so the dial, the Ribbon and the edge arrow can never disagree; a hinted lead aims at its zone
// and inside it the needle gives way to a warm glow with no direction.
function updateNavigationArrow(arrow,target,r=null){
  if(arrow.hidden!==!target)arrow.hidden=!target;if(!target)return null;
  const dormant=game.area!==target.area,warm=!!(r&&r.on&&r.warm),hinted=!!(r&&r.on&&r.hinted),arrived=!dormant&&!hinted&&target.rx===game.rx&&target.ry===game.ry&&!Number.isFinite(target.x);
  hudSet(arrow,"class:dormant",dormant);hudSet(arrow,"class:arrived",arrived||warm);hudSet(arrow,"class:warm",warm);hudSet(arrow,"class:hinted",hinted&&!warm);
  // A target with a known site position points at the site itself; otherwise at the middle of its section.
  if(!dormant&&!arrived&&!warm){const dx=r&&r.on&&!r.dormant?r.dx:(target.rx-game.rx)*32+(Number.isFinite(target.x)?target.x+.5:16)-game.player.x,dy=r&&r.on&&!r.dormant?r.dy:(target.ry-game.ry)*32+(Number.isFinite(target.y)?target.y+.5:16)-game.player.y;hudSet(arrow,"transform",`rotate(${compassRotation(dx,dy)}deg)`)}else hudSet(arrow,"transform","");
  const away=Math.max(Math.abs(target.rx-game.rx),Math.abs(target.ry-game.ry));
  if(hinted)return warm?`${target.name}: close, somewhere near here`:`${target.name}: somewhere ${compassHeading(Math.sign(Math.round(r.dx/16)),Math.sign(Math.round(r.dy/16)))}`;
  return dormant?`${target.name} resumes beyond this ${game.area}`:arrived?`${target.name} reached`:away?`${target.name}, ${away} section${away===1?"":"s"} ${compassHeading(target.rx-game.rx,target.ry-game.ry)}`:`${target.name}, in this section`;
}
let dungeonCompassPick = save.guidance?.door ?? null; // 2026-11-25: kept in the save (types.ts setCompassDoor), so a reload or an exact resume keeps the chosen door point
const activeDungeonDoors = g => g.area === "dungeon" ? dungeonNavigationDoors(g.save, g.map, g.areaId(), currentDungeonDoors(g.map,g.areaId())) : [];
CLOSE_VIEW_HOOKS.navigationDoors = activeDungeonDoors;
let compassDoorList = null, compassDoorPoints = [];
function dungeonCompassPoints() {
  const doors = activeDungeonDoors(game);
  if (doors !== compassDoorList) {
    compassDoorList = doors;
    compassDoorPoints = doors.filter(door => door.slot > 0).sort((a, b) => a.slot - b.slot);
  }
  return compassDoorPoints;
}
// Tim (2026-11-11): in Close View the compass turns with the way the Wayfarer faces, not the camera: ahead is the top of the
// dial, and the needles, door points and the dial's N keep their true world bearings in that frame. The standard view stays
// north-up ("north up is just standard for the map"). compassFrame is updated once a HUD frame; nothing here allocates.
const compassFrame = { yaw: NaN, turning: false, ready: false, map: null, at: NaN, target: NaN };
const navCompassDial = (() => { const dial = document.createElement("span"); dial.className = "nav-dial"; dial.setAttribute("aria-hidden", "true"); dial.innerHTML = '<i class="nav-dial-n">N</i><i class="nav-dial-tick e"></i><i class="nav-dial-tick s"></i><i class="nav-dial-tick w"></i>'; navCompass.prepend(dial); return dial; })();
// Tim (2026-11-13): the dial is always true north (N up), in both views; the needle points at the objective in that frame, and in
// Close View a small marker on the rim shows the way the Wayfarer faces (replaces 2026-11-11's dial turning with the facing).
const navCompassFacing = (() => { const m = document.createElement("span"); m.className = "nav-facing"; m.setAttribute("aria-hidden", "true"); navCompass.prepend(m); return m; })();
function updateCompassFrame(now) {
  if (compassFrame.map !== game.map) { compassFrame.map = game.map; compassFrame.ready = false; compassFrame.target = NaN; }
  const dt = Number.isFinite(compassFrame.at) ? (now - compassFrame.at) / 1000 : 0, close = closeViewShowing(game), body = close ? closeViewBodyFacingYaw() : NaN; compassFrame.at = now;
  /* the facing marker (Close View only): the body as drawn; a swing, cast or dodge that turns it for a moment keeps the way they were going */
  compassFrame.target = !close ? NaN : Number.isFinite(body) ? body : compassFrame.target;
  if (Number.isFinite(compassFrame.target)) compassFacingStep(compassFrame, compassFrame.target, dt, !!(settings.reduceMotion || settings.safeMode)); else compassFrame.ready = false;
  hudSet(navCompassDial, "transform", "rotate(0deg)"); // N is always up
  hudSet(navCompassFacing, "class:on", close && compassFrame.ready);
  if (close && compassFrame.ready) hudSet(navCompassFacing, "transform", `rotate(${closeViewCompassRotation(Math.cos(compassFrame.yaw), Math.sin(compassFrame.yaw))}deg)`);
}
function compassRotation(dx, dy) {
  return closeViewCompassRotation(dx, dy); // north-up: the needle points at the objective on the map's own bearing
}
// Tim, 2026-11-19 ("two norths"): with no door point chosen the dungeon compass is idle like the overworld's (idleCompass: no
// needle, no extra N badge beside the dial's own N) and says how to set one. Elsewhere outside the overworld there is no needle
// to north either.
const DUNGEON_COMPASS_IDLE = "No door point. Open the Map and tap a door you have found to number it (up to 3); the compass then points to it. Tap the compass to switch between them.";
function pointDungeonCompass(point) {
  if (!point) { compassArrivalStep(compassArrival, false); idleCompass(DUNGEON_COMPASS_IDLE); return; }
  updateNavigationArrow(navGuidanceArrow, null);
  if (navCompass.hidden) navCompass.hidden = false;
  if (navManualArrow.hidden) navManualArrow.hidden = false;
  const dx = point.x - game.player.x, dy = point.y - game.player.y;
  const arrived = Math.hypot(dx, dy) < COMPASS_ARRIVAL.radius;
  if (compassArrivalStep(compassArrival, arrived, point.id, NaN, NaN, point.x, point.y)) showEventBanner(COMPASS_ARRIVAL.banner, `Door point ${point.slot}: ${point.label}`, "discovery");
  hudSet(navCompass, "class:north", false);
  hudSet(navManualArrow, "class:dormant", false);
  hudSet(navManualArrow, "class:arrived", arrived);
  hudSet(navManualArrow, "transform", arrived ? "" : `rotate(${compassRotation(dx,dy)}deg)`);
  const label = `Door point ${point.slot}: ${point.label}${arrived ? " reached" : ""}`;
  hudSet(navCompass, "aria-label", label); hudSet(navCompass, "title", label);
}
// No objective (Tim, 2026-11-12: "Otherwise you can just wander"): the compass stays, its dial still turning to north, with no needle.
function idleCompass(label = "No objective. Tap to choose one nearby, or hold for the list") {
  updateNavigationArrow(navGuidanceArrow, null); updateNavigationArrow(navManualArrow, null);
  if (navCompass.hidden) navCompass.hidden = false;
  hudSet(navCompass, "class:north", false);
  hudSet(navCompass, "aria-label", label); hudSet(navCompass, "title", label);
}
// Progression Phase 4 (4.1): on a first session, while the compass has nothing to point at and no quest is taken yet, a small
// caption under it says where work is found (leads.ts compassCaption); hints off hides it.
const compassCaptionEl = (() => { const c = document.createElement("span"); c.className = "compass-caption"; c.setAttribute("aria-hidden", "true"); navCompassSlot?.append(c); return c; })();
function updateCompassCaption() { // on the hints' cadence (watchHints); idle: no needle drawn (idleCompass hides both)
  const cap = hintMode(settings) !== "off" ? compassCaption(save, { idle: !!navGuidanceArrow?.hidden && !!navManualArrow?.hidden, area: game.area }) : null;
  hudSet(compassCaptionEl, "text", cap || ""); hudSet(navCompassSlot, "class:captioned", !!cap);
}
function updateNavigationCompass(now = performance.now()) {
  updateCompassFrame(now);
  { const look = closeViewLookActive(), name = look ? closeViewLookLabel() : ""; hudSet(navCompassSlot, "class:look-on", look); hudSet(navCompass, "aria-pressed", look ? "true" : "false");
    hudSet(navCompassSlot, "class:look-named", !!name); hudSet(lookSubject, "text", name); } // the subject's name line (Look at everything)
  if (game.area === "dungeon") {
    const points = dungeonCompassPoints();
    pointDungeonCompass(points.find(door => door.id === dungeonCompassPick) || points[0]);
    { const point = points.find(door => door.id === dungeonCompassPick) || points[0] || null; readCompass(point ? doorTarget(point) : null); renderCompassViews(now); }
    return;
  }
  const targets=navigationTargets(),shown=targets.guidance||dormantPick(),reading=readCompass(shown),guidanceLabel=updateNavigationArrow(navGuidanceArrow,shown,reading),manualLabel=updateNavigationArrow(navManualArrow,targets.manual),labels=[];
  if(guidanceLabel)labels.push(`Guidance: ${guidanceLabel}`);if(manualLabel)labels.push(`Manual waypoint: ${manualLabel}`);
  // 2026-11-19 (Tim): "WAYPOINT REACHED" once per arrival at whatever the compass points at (a pick, a pin, a followed hunt, quest,
  // marker or seed hunt), by the needle's own rule; it re-arms after leaving or choosing again.
  { const g=targets.guidance;if(compassArrivalStep(compassArrival,compassTargetArrived(g,game.area,game.rx,game.ry,game.player.x,game.player.y),g?.name??null,g?.rx,g?.ry,g?.x??NaN,g?.y??NaN))showEventBanner(COMPASS_ARRIVAL.banner,g.name,"discovery"); }
  renderCompassViews(now); // the Ribbon (Close View), the edge arrow (standard view) and the nearby places, from the same readout
  if(!labels.length){idleCompass();return}hudSet(navCompass,"class:north",false);if(navCompass.hidden)navCompass.hidden=false;
  const label=labels.join(". ");hudSet(navCompass,"aria-label",label);hudSet(navCompass,"title",label);
}
// ---------------------------------------------------------------- the compass, rebuilt (Tim, 2026-11-25)
// One readout a frame (atlas-view.ts compassReadout) of the one target navigationTargets resolved (or the dungeon's door point):
// the dial's needle (updateNavigationArrow) and the Ribbon in Close View draw it (the standard view's edge arrow went 2026-11-27). The
// elements are made once; every write goes through hudSet or a number cache, so an unchanged frame writes and allocates nothing.
const compassNow=compassReadoutState(),compassHere={area:"overworld",rx:0,ry:0,x:.5,y:.5,yaw:NaN,elev:NaN,targetElev:NaN},compassPlaces=new Float64Array(RIBBON_SLOTS),compassArcOut={x0:0,x1:0};
const doorTargetOut={local:true,x:0,y:0,level:0,id:null};
function doorTarget(p){doorTargetOut.x=p.x;doorTargetOut.y=p.y;doorTargetOut.id=p.id;doorTargetOut.level=/^UP\b/.test(p.label||"")?1:/^DOWN\b/.test(p.label||"")?-1:0;return doorTargetOut}
const tileElev=(x,y)=>{const m=game.map,w=m?.width||32,t=m?.tiles?.[Math.floor(y)*w+Math.floor(x)];return Number.isFinite(t?.elev)?t.elev:NaN};
function readCompass(t){
  const h=compassHere;h.area=game.area;h.rx=game.rx;h.ry=game.ry;h.x=game.player.x;h.y=game.player.y;
  h.elev=tileElev(game.player.x,game.player.y);h.targetElev=t&&!t.local&&t.rx===game.rx&&t.ry===game.ry&&Number.isFinite(t.x)?tileElev(t.x,t.y):NaN;
  h.yaw=closeViewShowing(game)&&compassFrame.ready?compassFrame.yaw:NaN; // in `here`, not as an argument: V8 boxes a changing double passed to a call
  return compassReadout(compassNow,t,h);
}
// Outside the overworld a chosen objective (a pick) waits, shown dormant as a pin or a followed source is (one rule for all three).
function dormantPick(){if(game.area==="overworld"||compassPin||compassFollow||compassPick===null)return null;const o=objectiveCache.all.find((q)=>objectiveKey(q)===compassPick);if(!o)return null;dormantPickOut.rx=o.rx;dormantPickOut.ry=o.ry;dormantPickOut.name=o.name;return dormantPickOut}
const dormantPickOut={area:"overworld",rx:0,ry:0,kind:"guidance",name:""};
const compassRibbon=(()=>{const el=document.createElement("div");el.id="compassRibbon";el.className="compass-ribbon";el.hidden=true;el.setAttribute("aria-hidden","true");
  const track=document.createElement("div");track.className="cr-track";const cards=RIBBON_CARDINALS.map((c)=>{const i=document.createElement("i");i.className=c.major?"cr-card major":"cr-card";if(c.major)i.textContent=c.label;if(c.label==="N")i.classList.add("north");track.append(i);return i});
  const arc=document.createElement("i");arc.className="cr-arc";const warm=document.createElement("i");warm.className="cr-warm";track.prepend(arc,warm);
  const marks=Array.from({length:COMPASS_RIBBON.marksMax},()=>{const i=document.createElement("i");i.className="cr-mark off";track.append(i);return i});
  const target=document.createElement("span");target.className="cr-target off";const diamond=document.createElement("b");diamond.className="cr-diamond";const dist=document.createElement("span");dist.className="cr-dist";target.append(diamond,dist);
  el.append(track,target);document.body.append(el);return{el,cards,arc,marks,target,dist}})();
const compassWarmEl=(()=>{const el=document.createElement("div");el.className="compass-warm";el.setAttribute("aria-hidden","true");document.body.append(el);return el})();
// `q`: the place in thousandths of the bar (an integer: nothing boxed); the style is written only when it moves.
const compassNums=new WeakMap();function compassPct(el,q){if(compassNums.get(el)===q)return;compassNums.set(el,q);el.style.left=`${q/10}%`}
let compassDistKey=NaN,compassArrivals=compassArrival.count,compassCollapseUntil=0,compassMarks=[],compassMarksMap=null,compassMarksSense=-1,compassMarksCheck=0,compassSensed=new Set(),compassArcW=-1;
// The nearby places (atlas-view.ts nearbyPlaces): rebuilt only on a new section (a new map) or a new Aperture band, never a frame.
function refreshCompassMarks(now){
  if(game.area!=="overworld"){if(compassMarks.length)compassMarks=[];compassMarksMap=game.map;return}
  if(compassMarksMap===game.map&&now<compassMarksCheck)return;compassMarksCheck=now+1000;const sense=senseRadius(save);if(compassMarksMap===game.map&&sense===compassMarksSense)return;
  compassMarksMap=game.map;compassMarksSense=sense;compassMarks=nearbyPlaces(save,game.rx,game.ry,game.player.x,game.player.y,[],compassSenseProbe);
  if(compassMarks.pending.length)probeCompassTrees(); // 2026-11-26: a great tree is marked only once its section's terrain is built and holds one; a Wayglass once its region is generated (never inside the frame)
  const found=compassDiscovery(save,compassSensed,compassMarks);if(found&&now>=compassCollapseUntil)showEventBanner(COMPASS_RIBBON.discovered,found,"discovery"); // a hollow mark filled: DISCOVERED · <place>
  compassSensed=new Set(compassMarks.filter((m)=>!m.known).map((m)=>m.key));
}
// The compass's sensing probe (atlas-view.ts nearbyPlaces): kept answers only, never a build inside the frame.
const compassSenseProbe={tree:(x,y)=>greatTreeKnown(save,x,y),pentagon:(cx,cy)=>pentagonSensed(save,cx,cy),signals:(x,y)=>keptSectionSignals(save.seed,x,y,save.worldGeneration||1)};
// The sections that could still make the marks, one per idle slice: a great tree's terrain (game.ts greatTreeProbe keeps the answer)
// or a region's signals (world.ts sectionSignals, for its Wayglass); then the marks are built again. Stops when the Wayfarer moves on (the next list asks for its own).
let compassTreeProbing=false;
function probeCompassTrees(){
  if(compassTreeProbing)return;compassTreeProbing=true;const map=game.map;
  whenIdle(function step(){
    try{const next=compassMarks.pending?.[0];if(game.map!==map||!next){compassTreeProbing=false;return}
      if(next.kind==="tree")greatTreeProbe(save,next.rx,next.ry);else sectionSignals(save.seed,next.rx,next.ry,save.worldGeneration||1);compassMarks.pending.shift();
      if(!compassMarks.pending.length){compassTreeProbing=false;compassMarksMap=null;return} // built: the marks are made again on the next frame
      whenIdle(step)}
    catch(error){compassTreeProbing=false;console.warn("Compass tree probe failed",error)}
  });
}
function renderCompassViews(now){
  const r=compassNow,close=closeViewShowing(game),R=compassRibbon,P=compassPlaces;
  if(compassArrival.count!==compassArrivals){compassArrivals=compassArrival.count;compassCollapseUntil=now+COMPASS_RIBBON.collapseMs;navigator.vibrate?.(COMPASS_RIBBON.haptic)} // arrival: the diamond collapses into the centre, a short tick
  if(!Object.is(r.distKey,compassDistKey)){compassDistKey=r.distKey;const t=compassDistanceText(r);hudSet(R.dist,"text",t)}
  // Close View: the Ribbon
  if(R.el.hidden!==!close)R.el.hidden=!close;
  if(close){
    refreshCompassMarks(now);ribbonLayout(P,compassHere,compassMarks); // the cardinals, then the nearby places (atlas-view.ts)
    for(let i=0;i<R.cards.length;i++){const el=R.cards[i],on=P[i]===P[i];hudSet(el,"class:off",!on);if(on)compassPct(el,Math.round(P[i]*1000))}
    for(let i=0;i<R.marks.length;i++){const el=R.marks[i],j=R.cards.length+i,on=P[j]===P[j];hudSet(el,"class:off",!on);if(on){compassPct(el,Math.round(P[j]*1000));hudSet(el,"class:sensed",!compassMarks[i].known);hudSet(el,"class:boss",!!compassMarks[i].boss)}}
    const collapsing=now<compassCollapseUntil,reached=compassArrival.on&&!collapsing,show=r.on&&!reached;
    hudSet(R.target,"class:off",!show);hudSet(R.target,"class:dormant",r.dormant);hudSet(R.target,"class:collapse",collapsing);hudSet(R.target,"class:behind",r.behind&&!collapsing);hudSet(R.target,"class:hinted",r.hinted);
    if(show){const q=collapsing||r.dormant||r.warm?500:Math.round(r.x*1000);compassPct(R.target,q);hudSet(R.target,"class:at-left",q<160);hudSet(R.target,"class:at-right",q>840)}
    hudSet(R.el,"class:warm",r.on&&r.warm);
    const arc=ribbonArc(r,compassArcOut);hudSet(R.arc,"class:off",!arc);if(arc){compassPct(R.arc,Math.round(arc.x0*1000));const wq=Math.round((arc.x1-arc.x0)*1000);if(compassArcW!==wq){compassArcW=wq;R.arc.style.width=`${wq/10}%`}}
  }
  // the standard view: the dial alone shows the target and its distance (Tim, 2026-11-27: no edge arrow), and a soft all-round glow when warm
  hudSet(compassWarmEl,"class:on",!close&&r.on&&r.warm);
  if(game.area==="dungeon"&&dungeonCompassPick!==(save.guidance?.door??null)&&(dungeonCompassPick===null||dungeonCompassPoints().some((d)=>d.id===dungeonCompassPick)))setCompassDoor(save,dungeonCompassPick); // the chosen door point is kept (exact resume)
}
// Whether the compass follows this lead now, and pointing it there: one matcher (types.ts compassChoiceIs). A lead shown under a new
// title keeps its old pin name (`pin`, menus phase 2), so a compass choice already saved still matches.
function questPointed(e){return e.follow?compassChoiceIs(save.guidance,{follow:e.follow}):e.at?compassChoiceIs(save.guidance,{pin:{rx:e.at.rx,ry:e.at.ry,name:e.pin||e.title}}):false}
function questPoint(e){if(e.follow)chooseGuidance({follow:e.follow});else if(e.at){compassPin={rx:e.at.rx,ry:e.at.ry,name:e.pin||e.title,...(e.zone?{zone:e.zone}:{})};rememberGuidance()}}
// The compass's choice when it is none of the board's leads: a pin (the Array Mouth), a marker, or an objective tapped to.
function questTrackedOther(){
  syncGuidance();
  if(compassPin&&!pinShown(compassPin))return null; // LEAD_VIEW: a hidden relic lead's pin is not the tracked card
  if(compassPin)return{title:compassPin.name||"A place on the Atlas",tag:"Pinned",detail:"",at:Number.isInteger(compassPin.rx)?{rx:compassPin.rx,ry:compassPin.ry}:null,...(compassPin.zone?{zone:compassPin.zone}:{})};
  if(compassFollow?.kind==="marker"){const w=compassFollow.id==="waypoint"?save.manualWaypoint:(save.mapMarks||[]).find((m)=>`mark:${m.color}`===compassFollow.id);return{title:compassFollow.id==="waypoint"?(w?.label||"Your waypoint"):`${MAP_MARKS.names[w?.color]||"A"} mark`,tag:"Marker",detail:"",at:w&&Number.isInteger(w.rx)?{rx:w.rx,ry:w.ry}:null}}
  if(compassFollow)return{title:compassFollow.name||"A lead",tag:"Lead",detail:"",at:null};
  if(compassPick!=null){const o=objectiveList().find((q)=>objectiveKey(q)===compassPick);return{title:o?.name||"An objective",tag:"Objective",detail:"",at:o&&Number.isInteger(o.rx)?{rx:o.rx,ry:o.ry}:null}}
  return null;
}
// Tapping the compass names its target and steps to the next objective (release 153).
navCompass.setAttribute("role","button");navCompass.tabIndex=0;
navCompass.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.shiftKey){e.preventDefault();openCompassMenu();return}if(e.key==="Enter"||e.key===" "){e.preventDefault();navCompass.click()}});
// Look mode (Tim, 2026-11-13; close-view.ts CLOSE_VIEW.camera.look): in it a pinch on the game area zooms the camera and a drag
// orbits it. Attack, Dodge, a spell or the Tool end it (closeViewLookActions); Action and Jump keep it. Runtime only.
// 2026-11-19 (Tim): "holding the Oculus button turns Look mode on, and holding it again turns it off"; a short tap on the Oculus
// still switches the view. The compass's hold no longer touches Look mode: it opens the compass's quick menu (openCompassMenu),
// in either view. Both holds last CLOSE_VIEW.camera.look.holdMs (as the compass's did) and fill a ring while held (styles.css
// .holding; a plain highlight under Reduced Motion). The keyboard: Shift+Enter on the Oculus button (Look), on the compass (the menu).
let lookHinted=false;
navCompass.setAttribute("aria-describedby","navCompassHelp");
// The first time in a session the message line carries the one-line hint; after that a short word.
function toggleLook(){if(!closeViewShowing(game)){game.message="Look mode works in Close View.";return false}const on=closeViewLookToggle(game);
  game.message=on?(lookHinted?"Look mode on.":"Look mode: pinch to zoom, drag to look round, tap anything to look at it. Hold the Oculus again, or Attack, Dodge, a spell or Tool, to end it."):"Look mode off.";if(on)lookHinted=true;return on}
const lookStamp=e=>Number.isFinite(e.timeStamp)&&e.timeStamp>0?e.timeStamp:performance.now(); // when the finger moved, not when a busy frame got to it
// A long press on a HUD button (close-view.ts createLookHold): `can` says whether a hold would do anything now (else no ring, and
// the press stays a tap); `fire` is the hold; `tap` (the Oculus only) is the short press, made on the release. The compass's tap
// is its own click (below), which consults takeClick first. A hold's swallowed click (r945 review): only the click its own release
// makes. A press cancelled, or slid off while held, makes none, so the flag is dropped there; after a release it lapses within
// swallowMs, so a later Enter still works.
function wireHold(el,ring,{can,fire,tap=null}){
  const h=createLookHold();let timer=0,swallowTimer=0,downId=null;const ringOff=()=>ring.classList.remove("holding");
  el.addEventListener("pointerdown",e=>{if(e.button>0)return;downId=e.pointerId;h.down(e.pointerId,e.clientX,e.clientY,lookStamp(e));clearTimeout(timer);if(can())ring.classList.add("holding");
    timer=setTimeout(()=>{ringOff();if(h.due(performance.now())&&can()){h.hold();fire();navigator.vibrate?.(12)}},CLOSE_VIEW.camera.look.holdMs+10)});
  el.addEventListener("pointermove",e=>{h.move(e.pointerId,e.clientX,e.clientY);if(!h.pressing)ringOff()});
  for(const t of["pointerup","pointercancel","pointerleave","lostpointercapture"])el.addEventListener(t,e=>{clearTimeout(timer);ringOff();if(t==="pointercancel"||t!=="pointerup"&&h.pressing)h.drop();
    if(t==="pointercancel")downId=null;if(t==="lostpointercapture")return;if(h.up(e.pointerId,t==="pointerup"?lookStamp(e):NaN)&&can()){h.hold();fire()}
    if(t==="pointerup"){const mine=e.pointerId===downId;downId=null;if(tap&&mine&&!h.takeClick())tap();clearTimeout(swallowTimer);swallowTimer=setTimeout(()=>h.drop(),CLOSE_VIEW.camera.look.swallowMs)}});
  el.addEventListener("contextmenu",e=>e.preventDefault()); // a long press opens no browser menu
  return h;
}
// The Oculus button: the input's own press (input.ts, made on pointerdown) gives way to this one, so a hold is never also a view
// switch. Its tap latches the same "oculus" press (game.ts pressOculus, oculus.ts pressOculusButton) on the release; key O is unchanged.
const oculusButton=$("#oculusButton");
if(oculusButton){
  oculusButton.onpointerdown=e=>{e.preventDefault();oculusButton.classList.add("pressed");clearTimeout(oculusButton.pressedTimer);oculusButton.pressedTimer=setTimeout(()=>oculusButton.classList.remove("pressed"),160)};
  wireHold(oculusButton,oculusButton,{can:()=>!game.paused&&closeViewShowing(game),fire:toggleLook,tap:()=>{input.state.oculus=true}});
  oculusButton.setAttribute("aria-describedby","oculusHelp");
  oculusButton.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.shiftKey){e.preventDefault();toggleLook()}});
  oculusButton.addEventListener("click",e=>{if(e.detail===0)input.state.oculus=true}); // Enter or Space on the focused button (a pointer tap is made on its release above)
}
const compassHold=wireHold(navCompass,navCompassSlot,{can:()=>!game.paused,fire:()=>openCompassMenu()});
// Hold Pack to talk (Tim, 2026-12-12; hunter-watch.ts PACK_HOLD): with the spider owned, the Pack button (and key I) is a hold-or-tap
// (input.ts holdOrTap): a tap opens the Pack on its release, a hold of PACK_HOLD.ms latches "talk" (the frame opens the spider's Talk
// panel, paused under it). The button's fill bar runs over the same ms (styles.css .pack-hold). No spider: the Pack opens on the press.
input.holdOrTap("menu",{hold:"talk",ms:PACK_HOLD.ms,slop:PACK_HOLD.slop,active:()=>packHoldActive(save,game.paused),buzz:()=>{if(!settings.safeMode&&typeof navigator!=="undefined"&&typeof navigator.vibrate==="function")navigator.vibrate(PACK_HOLD.buzzMs)}});
// Traversal round 4 (Tim, 2026-12-24: "We need to have the Oculus"): in a controller layout with no Map button (Traversal: the Oculus
// on Back), the Oculus's controller button is a hold-or-tap: a tap is the Oculus, a hold of PACK_HOLD.ms opens the Map. Only after
// a controller press (key O and the touch button, which wires its own hold for Look mode, are unchanged), and never while paused.
input.holdOrTap("oculus",{hold:"map",ms:PACK_HOLD.ms,active:()=>input.lastDevice()==="pad"&&!game.paused&&padMapOnHold(settings.padBindings)});
packButton?.classList.add("pack-hold");packButton?.style.setProperty("--pack-hold-ms",`${PACK_HOLD.ms}ms`);
let talkDialog=null;
function openSpiderTalk(){
  if(!packHoldActive(save,false))return;
  const was=game.paused;if(!was)pauseForOverlay();
  const dlg=openTalk(game,REGION_BANNER.kinds);talkDialog=dlg||null; // a controller's menus know it (padMenuRoot)
  // a talk opened from play resumes play when it closes, unless something else has taken over the pause meanwhile
  if(!was)dlg?.addEventListener("close",()=>{if(overlayPause&&game.paused&&!document.hidden&&!pausePanel.open&&![atlas,panel,journal,optionsPanel].some((d)=>d.open))resume()},{once:true});
}
addEventListener("keydown",e=>{if(!closeViewLookActive()||e.repeat)return;if(e.key==="="||e.key==="+"){closeViewLookZoomBy(.25)}else if(e.key==="-"||e.key==="_"){closeViewLookZoomBy(-.25)}if(closeViewHomeZoomTake())persist()});
let overlayClosedAt=-1e9; // release 279: the tap that closes the Atlas (or any panel) must not land on the compass beneath
// The compass's quick menu (Tim, 2026-11-19; atlas-view.ts compassMenuModel): a hold on the compass opens a panel to the left of
// the compass and the Oculus listing what the compass can point at (quests, seed hunts, the nearby objectives the tap cycles
// through, the waypoint and marks you set on the Atlas; in a dungeon its door points). A tap on a row points the compass there,
// kept as the tap cycle's pick or the Journal's pin are (save.guidance), and closes it. It only chooses: it never makes, moves or
// clears a mark. The red X (top left), a tap outside, Escape or Back close it. The game pauses under it as under the Atlas and
// the Journal (pauseForOverlay; Look mode is kept) and resumes as it closes; the pause menu, if it opens, closes it.
const compassMenu=$("#compassMenu"),compassMenuList=$("#compassMenuList");let compassMenuOpen=false,compassMenuPaused=false;
function compassMenuData(){
  const here={rx:game.rx,ry:game.ry,x:game.player?.x,y:game.player?.y};
  if(game.area==="dungeon")return compassMenuModel({area:"dungeon",here,doors:dungeonCompassPoints(),doorPick:dungeonCompassPick});
  if(game.area!=="overworld")return compassMenuModel({area:game.area});
  syncGuidance();const objectives=objectiveList().map(o=>({...o,tag:OBJECTIVE_KINDS[o.kind]?.label||""}));
  return compassMenuModel({area:"overworld",here,quests:questBoard(false).filter((q)=>q.compass)/* menus phase 3: the Quests page's own list (the quests under way, then the rumours with a place) */,objectives,waypoint:save.manualWaypoint,marks:save.mapMarks,pin:compassPin,follow:compassPin?null:compassFollow,pickKey:compassPin||compassFollow?null:compassPick}); // exactly the choice (Tim, 2026-11-19)
}
function renderCompassMenu(){
  const m=compassMenuData(),out=[];
  for(const g of m.groups){const sec=document.createElement("section"),h=document.createElement("h3");sec.className="compass-menu-group";h.textContent=g.title;sec.append(h);
    for(const r of g.rows){const b=document.createElement("button"),name=document.createElement("span"),hint=document.createElement("span");b.type="button";b.className="compass-menu-row";b.dataset.row=r.id;b.setAttribute("aria-pressed",r.current?"true":"false");
      name.className="cm-name";name.textContent=r.label;hint.className="cm-hint";hint.textContent=[r.current?"Following":"",r.tag,r.hint].filter(Boolean).join(" · ");
      if(r.color){const sw=document.createElement("i");sw.className="cm-swatch";sw.style.background=r.color;b.append(sw)}b.append(name,hint);b.onclick=()=>chooseCompassTarget(r);sec.append(b)}
    out.push(sec)}
  if(!m.count){const p=document.createElement("p");p.className="compass-menu-empty";p.textContent=game.area==="overworld"?"Nothing for the compass to point at yet. Take a hunt or an errand, explore, or set a mark on the Atlas.":game.area==="dungeon"?DUNGEON_COMPASS_IDLE:"Nothing for the compass to point at here.";out.push(p)}
  if(m.clearable){const b=document.createElement("button");b.type="button";b.className="compass-menu-clear";b.textContent="Point nowhere";b.onclick=()=>chooseCompassTarget({label:"",choose:{kind:"none"}});out.push(b)}
  compassMenuList.replaceChildren(...out);compassMenuList.scrollTop=0;return m;
}
function openCompassMenu(){
  if(!compassMenu||compassMenuOpen||game.paused||glimpseRun)return false;
  renderCompassMenu();compassMenu.hidden=false;compassMenuOpen=true;pauseForOverlay();compassMenuPaused=true;
  const live=compassMenuList.querySelector('[aria-pressed="true"]');(live||$("#compassMenuClose"))?.focus?.({preventScroll:true});live?.scrollIntoView?.({block:"nearest"});return true;
}
function closeCompassMenu(resumeGame=true){
  if(!compassMenuOpen)return false;compassMenuOpen=false;compassMenu.hidden=true;compassMenuList.replaceChildren();overlayClosedAt=performance.now();
  const paused=compassMenuPaused;compassMenuPaused=false;if(resumeGame&&paused&&game.paused&&!pausePanel.open&&![atlas,panel,journal,optionsPanel].some(d=>d.open))resume();return true;
}
function chooseCompassTarget(r){
  const c=r.choose;
  if(c.kind==="door"){dungeonCompassPick=c.id;compassArrivalReset(compassArrival)}
  else if(c.kind==="pick")chooseGuidance({pick:c.key}); // 2026-11-19 (Tim): nothing leads a choice any more, so a pick is only a pick
  else if(c.kind==="pin")chooseGuidance({pin:{rx:c.rx,ry:c.ry,name:c.name,...(c.zone?{zone:c.zone}:{})}});
  else if(c.kind==="follow")chooseGuidance({follow:c.follow}); // a hunt or quest followed, or one of your markers (opt-in)
  else chooseGuidance();
  closeCompassMenu();
  game.message=c.kind==="none"?"The compass points nowhere now. Tap or hold it to choose again.":`Compass: ${r.label}${r.hint?` · ${r.hint}`:""}.`;
}
$("#compassMenuClose")?.addEventListener("click",()=>closeCompassMenu());
compassMenu?.querySelector(".compass-menu-backdrop")?.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();closeCompassMenu()}); // a tap outside only closes it
compassMenu?.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeCompassMenu()}});
navCompass.addEventListener("click",()=>{
  if(compassHold.takeClick())return; // the release of a long press (the compass menu) is not a tap
  if(performance.now()-overlayClosedAt<500)return;
  if(game.area==="dungeon"){
    const points=dungeonCompassPoints();
    const index=points.findIndex(door=>door.id===dungeonCompassPick);
    const next=points[index<0&&points.length>1?1:(index+1)%points.length];
    dungeonCompassPick=next?.id??null;compassArrivalReset(compassArrival); // a choice re-arms the arrival banner
    game.message=next?`Door point ${next.slot}: ${next.label}${points.length>1?". Tap again for the next.":""}`:DUNGEON_COMPASS_IDLE;
    return;
  }
  if(game.area!=="overworld"){game.message="Nothing for the compass to point at here.";return}
  syncGuidance(); // a hunt or quest just accepted is the current choice
  const list=objectiveList();if(!list.length){game.message="No objective nearby. Explore further to find one, or hold the compass for your quests and markers.";return}
  // The first tap names the nearest objective; each later tap moves on to the next one, and the tap after the last lets the
  // compass go (2026-11-12: with no objective it has no needle).
  const current=compassObjective(),at=compassPick===null?0:list.indexOf(current)+1;
  if(at>=list.length){compassPick=null;compassPin=null;compassFollow=null;rememberGuidance();game.message="The compass points nowhere now: no objective. Tap again to choose one.";return}
  const next=list[at];
  compassPick=objectiveKey(next);compassPin=null;compassFollow=null;rememberGuidance(); // a seed hunt's key is its tower's (atlas-view.ts objectiveKey); every other objective's is its section
  const away=Math.max(Math.abs(next.rx-game.rx),Math.abs(next.ry-game.ry));
  game.message=`Compass (${list.indexOf(next)+1}/${list.length}): ${next.name} · ${away?`${away} section${away===1?"":"s"} ${compassHeading(next.rx-game.rx,next.ry-game.ry)}`:"in this section"} · section ${next.rx},${next.ry}. Tap again for the next.`;
});
const mute = document.createElement("button");
mute.type = "button";
mute.textContent =
  localStorage.getItem("corridor-muted") === "1" ? "Unmute" : "Mute";
mute.dataset.audio = "toggle";
$("#hudMenu").prepend(mute);
function setHudExpanded(open) {
  hud.classList.toggle("expanded", open);
  hudDetails.hidden = !open;
  for (const b of hudToggles) b.setAttribute("aria-expanded", String(open));
  placeEventBanner();
}
for (const b of hudToggles) b.onclick = () => setHudExpanded(hudDetails.hidden);
// Release 327 (Tim: "the music and the game is too low... on my headphones... too understated, so it just needs to be
// louder"): the whole mix measured about -50 dBFS RMS. A gentler compressor with makeup gain, a higher master and a
// brighter filter bring the score to about -20 dBFS RMS (peaks near -11), roughly 30 dB louder, with room for the pulse.
// The soundtrack (2026-11-14) shapes its own tone, so the bus filter only trims the top (lowpass 2200 -> 9000).
const AUDIO_MIX = { master: 0.45, music: 0.72, makeup: 3, lowpass: 9000, compressor: { threshold: -30, knee: 18, ratio: 3 } };
let audio = null,
  audioGain = null,
  musicBus = null,
  soundtrack = null,
  director = null,
  battleSfx = null,
  muted = localStorage.getItem("corridor-muted") === "1";
const musicMemo = {};
// Music in background (background-music.ts): with the option on, a hidden page keeps the score playing (the game still pauses).
const backgroundMusic = createBackgroundMusic();
function masterLevel() { return muted ? 0 : AUDIO_MIX.master * settings.masterVolume; }
// The dino duel's sounds (battle-sfx.ts): the game's cues (game.dinoCues, the newest kept) handed over once a frame, then the
// footfalls, the rolling wheel and the undercurrent's heartbeat. The queue is emptied even with no sound, so it never grows.
function duelSounds() {
  const cues = game.dinoCues; if (cues?.length) game.dinoCues = [];
  if (!battleSfx || muted || !audio) return;
  try { for (const c of cues || []) battleSfx.cue(c, game.player); battleSfx.track(game.player); } catch (error) { console.warn("Battle sounds failed", error); }
}
// Treasure annexes (treasure-annex-state.ts ANNEX_CUES): the moment one opens, its cue (an eye wall breaking, a coffin door waking)
// through the sound effects (the effects volume, muted as they are). The queue is emptied even with no sound, so it never grows.
// The Stormwheel's thunder (stormwheel-hooks.ts thunderCue): the same way, through the effects bus; emptied every frame.
// The Listener's fight (game.ts listenerCue, battle-sfx.ts LISTENER_SOUNDS): the same way; emptied every frame.
function listenerSounds() { const cues = game.listenerCues; if (cues?.length) game.listenerCues = []; if (!battleSfx || muted || !audio || !cues?.length) return; try { for (const c of cues) battleSfx.listenerCue(c, game.player); } catch (error) { console.warn("Listener sounds failed", error); } }
function stormSounds() { const cues = game.stormCues; if (cues?.length) game.stormCues = []; if (!battleSfx || muted || !audio || !cues?.length) return; try { for (const c of cues) battleSfx.stormCue(c, game.player); } catch (error) { console.warn("Storm sounds failed", error); } }
function annexSounds() {
  const cues = game.annexCues; if (cues?.length) game.annexCues = [];
  if (!battleSfx || muted || !audio || !cues?.length) return;
  try { for (const c of cues) battleSfx.annexCue(c, game.player); } catch (error) { console.warn("Annex sounds failed", error); }
}
function voice(
  freq,
  when,
  duration,
  gain = 0.08,
  type = "triangle",
  destination = musicBus,
) {
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, when);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(gain, when + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  o.connect(g).connect(destination);
  o.start(when);
  o.stop(when + duration + 0.05);
}
// A short cue for a notice that carries one (the Pentagon's shortcuts): a clank and a low settle, through the music bus.
const NOTICE_SOUNDS = { shortcut: [[196, 0, 0.18, "square"], [146.83, 0.12, 0.3, "triangle"], [98, 0.3, 0.55, "triangle"]],
  parry: [[2637 / 2, 0, 0.12, "square"], [1975.5, 0.02, 0.28, "triangle"], [987.77, 0.05, 0.4, "triangle"]] }; // Power Aegis: a bright struck-metal ring
function playNoticeSound(kind) {
  const notes = NOTICE_SOUNDS[kind]; if (!audio || !notes || muted) return;
  try { const t = audio.currentTime; for (const [f, at, d, type] of notes) voice(f, t + at, d, 0.12, type); } catch { /* sound is a nicety */ }
}
// The soundtrack (Tim, 2026-11-14; soundtrack-songs.ts, soundtrack.ts, soundtrack-director.ts): an adaptive, synthesized
// dungeon-synth score. Four times a second the director reads the game (never changing it) and names the song, how
// urgent it is and any story beat; the engine schedules notes on the audio clock. Muted, nothing is scheduled at all.
function directMusic() {
  if (!soundtrack || !director || muted || !audio) return;
  try {
    const out = director.update(sampleMusic(game, musicMemo), audio.currentTime);
    soundtrack.setPaused(game.paused && !backgroundMusic.active); // in the background the score plays at full level
    soundtrack.setTarget(out);
    for (const s of out.stingers) soundtrack.stinger(s);
    // the dino duel: the score fades out under the battle and back after it (soundtrack-director.ts DUEL); its sounds follow the duel
    soundtrack.setHush(out.hush, out.hush ? DUEL.fadeIn : DUEL.fadeOut);
    battleSfx?.setPaused(game.paused); battleSfx?.setDuel(out.duel, musicMemo.duelPair);
    musicDuel = out.duel; if (out.duel !== "off") hideNowPlaying(); // the duel is music-free: no title over it
    nowPlaying(); // a title that waited for the game to resume
    followPlaceBox(); // the place box moved or changed width (a new section's label, a turned phone)
  } catch (error) { console.warn("Soundtrack director failed", error); }
}
// The now-playing label (Tim, 2026-11-27; soundtrack-director.ts NOW_PLAYING and nowPlayingCue): when the engine starts a new
// song, its title slides in, holds, slides out and fades. Driven by the engine's own events on the music timer, never by the game
// loop; one layout read per new song. Reduce motion: a still label that fades in and out.
// Where (Tim, 2026-11-28): in the place box under Map and Pack ("SECTION 0,0", or the dungeon's name), laid exactly over it in
// place of the place's name, then the box shows the place again. The renderers keep the box's position and width as they draw
// it (close-view.ts PLACE_LABEL_BOX, written by renderer.ts and close-view.ts as they draw it); with no box on screen (Close View on a map
// with no name) the title shows as before, in its own pill under the HUD.
const nowPlayingEl = $("#nowPlaying"), nowPlayingText = $("#nowPlayingTitle"), nowPlayingMemo = {};
let nowPlayingTimer = 0, musicDuel = "off";
const NOW_PLAYING_BOX = { fresh: 1000, at: { x: NaN, y: NaN, w: NaN } }; // the box counts as on screen if drawn within `fresh` ms
function placeBoxNow() { const B = PLACE_LABEL_BOX; return B && B.w > 0 && performance.now() - B.at < NOW_PLAYING_BOX.fresh ? B : null; }
// Lay the label over the box (true), or leave it a pill (false). A layout read only when the box has moved.
function fitPlaceBox(B) {
  const at = NOW_PLAYING_BOX.at; if (at.x === B.x && at.y === B.y && at.w === B.w) return;
  const r = canvas.getBoundingClientRect(); at.x = B.x; at.y = B.y; at.w = B.w;
  nowPlayingEl.style.setProperty("--np-x", `${Math.round(r.left + B.x)}px`); nowPlayingEl.style.setProperty("--np-y", `${Math.round(r.top + B.y)}px`);
  nowPlayingEl.style.setProperty("--np-w", `${Math.round(B.w)}px`); nowPlayingEl.style.setProperty("--np-h", `${B.h || 24}px`);
}
function followPlaceBox() {
  if (!nowPlayingEl || nowPlayingEl.hidden || !nowPlayingEl.classList.contains("in-box")) return;
  const B = placeBoxNow(); if (!B) { if (!game.paused && !document.hidden) hideNowPlaying(); return; } // the box left the screen (Close View on a nameless map): the title goes with it (a pause only stops the drawing)
  const w = NOW_PLAYING_BOX.at.w; fitPlaceBox(B);
  if (w !== B.w) nowPlayingEl.style.setProperty("--np-room", `${nowPlayingText.parentElement.clientWidth}px`);
}
function nowPlayingState() { return { muted: muted || backgroundMusic.musicPaused, level: masterLevel() * settings.musicVolume, enabled: settings.trackTitles !== false, duel: musicDuel, paused: game.paused || document.hidden }; }
// Options -> Audio -> Now playing (2026-12-30): the playlist's track (or the theme holding the music) and a Next track button,
// which moves the playlist on within a bar (MusicDirector.skip); it does nothing while a boss, beast or troupe theme plays.
function musicNowTitle() { const id = director?.songId; return !director ? "No soundtrack" : muted ? "Muted" : id ? SONGS[id]?.name || id : "Not started"; }
function musicNowRow() {
  const wrap = document.createElement("span"), name = document.createElement("span"); wrap.className = "setting-value"; name.textContent = musicNowTitle();
  const next = uiButton("Next track", (e) => { e.preventDefault(); if (director && audio && !muted && director.skip(audio.currentTime)) directMusic(); name.textContent = musicNowTitle(); });
  next.disabled = !director || muted || director.holding(); wrap.append(name, " ", next);
  // a div, not settingRow's <label>: a tap on the row's text must not press Next track
  const row = settingRow("Now playing", wrap, "The soundtrack plays every song in a shuffled order. Boss, beast and troupe themes play their own music, then the playlist goes on."), div = document.createElement("div");
  div.className = row.className; div.append(...row.childNodes); return div;
}
function nowPlaying(event = null) { try { const cue = nowPlayingCue(nowPlayingMemo, nowPlayingState(), event); if (cue) showNowPlaying(cue.title); } catch (error) { console.warn("Now playing failed", error); } }
function showNowPlaying(title) {
  if (!nowPlayingEl || !nowPlayingText) return;
  clearTimeout(nowPlayingTimer);
  const reduce = document.body.classList.contains("reduce-motion"), ribbon = document.querySelector(".compass-ribbon"), box = placeBoxNow();
  nowPlayingEl.classList.toggle("in-box", !!box);
  if (box) { NOW_PLAYING_BOX.at.w = NaN; fitPlaceBox(box); }
  else { // the pill: below the HUD and its expand button, and below Close View's compass ribbon when it shows; never over the controls
    const bottom = (el) => el && el.offsetParent !== null && getComputedStyle(el).display !== "none" ? el.getBoundingClientRect().bottom : 0;
    nowPlayingEl.style.setProperty("--np-top", `${Math.round(Math.max(bottom($("#hud")), bottom($("#hudExpand")), bottom(ribbon), bottom($("#weaponMeter")) /* the weapon meter under the HUD bar (2026-12-23) */) + 6)}px`);
  }
  nowPlayingText.textContent = title; nowPlayingEl.hidden = false;
  nowPlayingEl.classList.remove("visible", "scrolling");
  const room = nowPlayingText.parentElement.clientWidth, width = nowPlayingText.scrollWidth, seconds = nowPlayingSeconds(width, room, reduce);
  nowPlayingEl.style.setProperty("--np-room", `${room}px`); nowPlayingEl.style.setProperty("--np-width", `${width}px`);
  nowPlayingEl.style.setProperty("--np-seconds", `${seconds}s`); nowPlayingEl.style.setProperty("--np-fade", `${NOW_PLAYING.fade}s`);
  void nowPlayingEl.offsetWidth; // restart the slide for a song that follows quickly
  nowPlayingEl.classList.add("visible"); if (!reduce) nowPlayingEl.classList.add("scrolling");
  nowPlayingTimer = setTimeout(hideNowPlaying, Math.max(0, seconds - NOW_PLAYING.fade) * 1000);
}
function hideNowPlaying() {
  if (!nowPlayingEl || nowPlayingEl.hidden || !nowPlayingEl.classList.contains("visible")) return; // gone, or already fading
  clearTimeout(nowPlayingTimer);
  nowPlayingEl.classList.remove("visible");
  nowPlayingTimer = setTimeout(() => { nowPlayingEl.hidden = true; nowPlayingEl.classList.remove("scrolling"); }, NOW_PLAYING.fade * 1000);
}
function startAmbience() {
  if (audio) {
    if (audio.state === "suspended" && !muted) audio.resume();
    return;
  }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  audio = new A();
  audioGain = audio.createGain();
  musicBus = audio.createGain();
  const compressor = audio.createDynamicsCompressor(),
    filter = audio.createBiquadFilter(),
    delay = audio.createDelay(1),
    echo = audio.createGain(),
    makeup = audio.createGain();
  compressor.threshold.value = AUDIO_MIX.compressor.threshold;
  compressor.knee.value = AUDIO_MIX.compressor.knee;
  compressor.ratio.value = AUDIO_MIX.compressor.ratio;
  makeup.gain.value = AUDIO_MIX.makeup;
  audioGain.gain.value = masterLevel();
  musicBus.gain.value = AUDIO_MIX.music * settings.musicVolume;
  filter.type = "lowpass";
  filter.frequency.value = AUDIO_MIX.lowpass;
  filter.Q.value = 0.7;
  delay.delayTime.value = 0.37;
  echo.gain.value = 0.18;
  musicBus
    .connect(filter)
    .connect(compressor)
    .connect(makeup)
    .connect(audioGain)
    .connect(audio.destination);
  delay.connect(echo).connect(compressor);
  try {
    soundtrack = createSoundtrack(audio, { out: musicBus, echo: delay, quality: currentQuality(), seed: hashSeed(`${save.seed}:soundtrack`), onEvent: (e) => { if (e.type === "start" || e.type === "switch") nowPlaying(e); } });
    // The playlist (soundtrack-director.ts PLAYLIST, 2026-12-30): its shuffle is kept on this device, so a reload goes on with the next track.
    let storedPlaylist = null; try { storedPlaylist = readPlaylistState(localStorage.getItem(PLAYLIST.storeKey)); } catch { /* none */ }
    director = new MusicDirector({ seed: hashSeed(`${save.seed}:director`), calmOnly: settings.soundtrack === "calm", playlist: storedPlaylist, onPlaylist: (record) => { try { localStorage.setItem(PLAYLIST.storeKey, JSON.stringify(record)); } catch { /* storing is a nicety */ } } });
    // the battle's own bus into the master (mute and the master volume hold; Effects volume sets it; "Calm only" leaves it be)
    try { battleSfx = createBattleSfx(audio, { out: audioGain, musicOut: musicBus, noise: soundtrack.noise, seed: hashSeed(`${save.seed}:battle`), quality: currentQuality(), volume: settings.effectsVolume }); battleSfx.setMuted(muted); }
    catch (error) { console.warn("Battle sounds unavailable", error); battleSfx = null; }
    soundtrack.setMuted(muted);
    soundtrack.start();
    directMusic();
    setInterval(directMusic, 250);
  } catch (error) {
    console.warn("Soundtrack unavailable; the old drone plays instead", error);
    soundtrack = null; director = null;
    filter.connect(delay);
    legacyScore(filter);
  }
  backgroundMusic.attach({ ctx: audio, musicTail: makeup, master: audioGain, soundtrack, sfx: battleSfx, isMuted: () => muted, level: masterLevel() });
  if (muted) audio.suspend?.();
}
// The score before the soundtrack (release 327), kept only as a fallback if the soundtrack cannot start.
function legacyScore(filter) {
  const chords = [
      [55, 82.41, 110, 130.81],
      [49, 73.42, 98, 123.47],
      [43.65, 65.41, 87.31, 110],
      [51.91, 77.78, 103.83, 123.47],
    ],
    melody = [220, 261.63, 293.66, 329.63, 392, 329.63, 293.66, 246.94],
    drones = [audio.createOscillator(), audio.createOscillator()];
  drones[0].type = "triangle";
  drones[0].frequency.value = 55;
  drones[1].type = "sine";
  drones[1].frequency.value = 82.41;
  drones[1].detune.value = -7;
  const droneGain = audio.createGain();
  droneGain.gain.value = 0.055;
  for (const o of drones) {
    o.connect(droneGain);
    o.start();
  }
  droneGain.connect(filter);
  let bar = 0;
  const score = () => {
    if (!audio) return;
    const t = audio.currentTime + 0.03,
      chord = chords[bar % chords.length],
      dungeon = game.area === "dungeon";
    drones[0].frequency.exponentialRampToValueAtTime(chord[0], t + 0.8);
    drones[1].frequency.exponentialRampToValueAtTime(chord[1], t + 0.8);
    for (let i = 1; i < chord.length; i++)
      voice(
        chord[i],
        t + i * 0.035,
        5.8,
        dungeon ? 0.045 : 0.032,
        i === 2 ? "sine" : "triangle",
      );
    voice(
      melody[(bar * 3) % melody.length],
      t + 1.4,
      1.9,
      dungeon ? 0.055 : 0.04,
      "sine",
    );
    if (bar % 2)
      voice(
        melody[(bar * 3 + 2) % melody.length] / 2,
        t + 3.6,
        2.1,
        0.035,
        "triangle",
      );
    bar++;
    setTimeout(score, 6200);
  };
  score();
}
addEventListener("pointerdown", startAmbience, { once: true });
addEventListener("keydown", startAmbience, { once: true });
mute.onclick = () => {
  muted = !muted;
  localStorage.setItem("corridor-muted", muted ? "1" : "0");
  mute.textContent = muted ? "Unmute" : "Mute";
  if (!audio && !muted) startAmbience();
  if (audio && !muted && audio.state === "suspended") audio.resume();
  soundtrack?.setMuted(muted);
  if (muted) hideNowPlaying();
  if (backgroundMusic.musicPaused) soundtrack?.setMuted(true); // paused from the lock screen: the music stays paused
  battleSfx?.setMuted(muted);
  backgroundMusic.setMasterLevel(masterLevel(), 0.35);
  backgroundMusic.setPlaybackState();
  if (audioGain) {
    const t = audio.currentTime;
    audioGain.gain.cancelScheduledValues(t);
    audioGain.gain.setValueAtTime(Math.max(0.0001, audioGain.gain.value), t);
    audioGain.gain.linearRampToValueAtTime(muted ? 0 : AUDIO_MIX.master * settings.masterVolume, t + 0.35);
  }
  // Muted, the audio clock itself sleeps once the fade is done (nothing is scheduled, nothing is processed).
  if (muted) setTimeout(() => { if (muted && audio) audio.suspend?.(); }, 450);
};
setInterval(() => {
  const value = save.perception?.aperture || 0,
    tier = apertureTier(value),
    next = APERTURE_THRESHOLDS[tier],
    unlock = tier === 0 ? "inscriptions" : tier === 1 ? "annexes" : tier === 2 ? "deep relics" : `${apertureBand(value).name} · Resonance ${tier - 3}`;
  objective.textContent = `${currentObjective(save)} · Aperture ${value}${next ? "/" + next : ""}: ${unlock}`;
}, 250);
// Release 523 (dungeon-traps.ts): a pentagram etched in the floor, a cracked lava vent, a dart slit in a wall. Each glows
// while it warns.
function drawNewTrap(o, x, y, s, t, ctx = screenCtx()) { // ctx: the screen, or Close View's floor texture
  const warn = o.phase === "warning", rest = o.phase === "rest", pulse = .5 + .5 * Math.sin(t * 14);
  ctx.save(); ctx.lineWidth = 2;
  if (o.trapType === "sigil") {
    const r = s * .38; ctx.strokeStyle = warn ? `rgba(230,160,255,${.6 + .4 * pulse})` : rest ? "#5d4a6a" : "#8a6aa8"; ctx.fillStyle = warn ? "#b35cff33" : "#1a12228a";
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath();
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 4 / 5, px = x + Math.cos(a) * r * .9, py = y + Math.sin(a) * r * .9; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke();
  } else if (o.trapType === "lava") {
    const r = s * .34; ctx.fillStyle = warn ? `rgba(255,${120 + 80 * pulse},40,.75)` : rest ? "rgba(58,30,20,.533)" : "rgba(90,42,20,.6)" /* the live #3a1e1488 / #5a2a1499, written as rgba so a release bump never rewrites them */; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = warn ? "#ffd27a" : "#c4582a"; ctx.beginPath(); ctx.moveTo(x - r * .8, y - r * .2); ctx.lineTo(x - r * .1, y + r * .2); ctx.lineTo(x + r * .3, y - r * .3); ctx.lineTo(x + r * .8, y + r * .1); ctx.moveTo(x - r * .1, y + r * .2); ctx.lineTo(x, y + r * .8); ctx.stroke();
  } else if (o.trapType === "pit") { // release 525: cracks as it warns, then a black hole
    const h = s * .46;
    if (o.phase === "open") { ctx.fillStyle = "#050307"; ctx.fillRect(x - h, y - h, h * 2, h * 2); ctx.strokeStyle = "#3a2c22"; ctx.lineWidth = 3; ctx.strokeRect(x - h, y - h, h * 2, h * 2); ctx.fillStyle = "#00000088"; ctx.fillRect(x - h, y - h, h * 2, h * .5); }
    else { if (warn) { ctx.fillStyle = `rgba(220,40,20,${.25 + .3 * pulse})`; ctx.fillRect(x - h, y - h, h * 2, h * 2); } /* release 527: it glows red as it crumbles */ ctx.strokeStyle = warn ? `rgba(255,70,40,${.6 + .4 * pulse})` : "#5e5244"; ctx.lineWidth = warn ? 2.5 : 1.5; ctx.strokeRect(x - h, y - h, h * 2, h * 2); if (warn) { ctx.beginPath(); ctx.moveTo(x - h, y - h * .2); ctx.lineTo(x - h * .2, y + h * .1); ctx.lineTo(x + h * .3, y - h * .5); ctx.moveTo(x - h * .2, y + h * .1); ctx.lineTo(x + h * .1, y + h); ctx.moveTo(x + h * .3, y - h * .5); ctx.lineTo(x + h, y - h * .1); ctx.stroke(); } }
  } else if (o.trapType === "vortex") { // release 527: a rune ring that drags you to its eye
    const r = s * DUNGEON_TRAPS.vortex.radius, live = warn || o.phase === "pulling";
    ctx.strokeStyle = o.phase === "pulling" ? `rgba(255,120,60,${.7 + .3 * pulse})` : warn ? `rgba(120,200,255,${.5 + .5 * pulse})` : rest ? "#3c4a5a" : "#5b7590"; ctx.lineWidth = live ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.beginPath(); for (let i = 0; i < 3; i++) { const a0 = t * (live ? 6 : 1.2) + i * 2.09; ctx.moveTo(x + Math.cos(a0) * r * .9, y + Math.sin(a0) * r * .9); ctx.quadraticCurveTo(x + Math.cos(a0 + .9) * r * .45, y + Math.sin(a0 + .9) * r * .45, x, y); } ctx.stroke();
  } else if (o.trapType === "dart") {
    const bx = x - (o.dirX || 0) * s * .45, by = y - (o.dirY || 0) * s * .45, along = Math.atan2(o.dirY || 0, o.dirX || 1) + Math.PI / 2;
    ctx.strokeStyle = warn ? `rgba(255,220,120,${.6 + .4 * pulse})` : "#8c7a5a"; ctx.lineWidth = 3;
    for (const k of [-1, 0, 1]) { const ox = Math.cos(along) * k * s * .18, oy = Math.sin(along) * k * s * .18; ctx.beginPath(); ctx.moveTo(bx + ox, by + oy); ctx.lineTo(bx + ox + (o.dirX || 0) * s * .12, by + oy + (o.dirY || 0) * s * .12); ctx.stroke(); }
  }
  ctx.restore();
}
function drawDungeonSystems(layer = null) {
  if (!layer && closeViewShowing(game)) return; // Close View drew these on its floor (CLOSE_VIEW_HOOKS.groundLayers)
  const ctx = layer ? layer.ctx : screenCtx(), innerWidth = layer ? layer.w : globalThis.innerWidth, innerHeight = layer ? layer.h : globalThis.innerHeight;
  const s = Math.round(Math.max(28, Math.min(44, innerWidth / 12))),
    sx = (x) => innerWidth / 2 + (x - game.player.x) * s,
    sy = (y) => innerHeight / 2 + (y - game.player.y) * s;
  ctx.save();
  for (const o of game.map.objects) {
    if (o.kind === "trap" && o.newTrap) continue; // release 523: drawNewTraps
    if (o.kind === "trap") {
      const active = o.phase === "active",
        warning = o.phase === "warning";
      ctx.strokeStyle = o.gas ? (active ? "#9fe85a" : warning ? "#c8d86a" : "#5c6b48") : active ? "#e66a3d" : warning ? "#c99a58" : "#756b5a"; // release 303: green gas jets
      ctx.fillStyle = o.gas ? (active ? "#7cbf3a55" : "#17151288") : active ? "#a43c2638" : "#17151288";
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (o.trapType === "fire") {
        ctx.moveTo(sx(o.x), sy(o.y + 0.2));
        ctx.lineTo(sx(o.x + (active ? 3 : 1)), sy(o.y + 0.2));
      } else ctx.rect(sx(o.x) - s * 0.35, sy(o.y) - s * 0.35, s * 0.7, s * 0.7);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#29251f";
      ctx.beginPath();
      ctx.moveTo(sx(o.x) - s * 0.3, sy(o.y) + s * 0.15);
      ctx.lineTo(sx(o.x) + s * 0.3, sy(o.y) - s * 0.15);
      ctx.stroke();
    }
    if (o.kind === "vine") {
      ctx.strokeStyle = "#587052";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx(o.x), sy(o.y));
      ctx.quadraticCurveTo(
        (sx(o.x) + sx(o.toX)) / 2,
        Math.min(sy(o.y), sy(o.toY)) - s * 1.3,
        sx(o.toX),
        sy(o.toY),
      );
      ctx.stroke();
    }
  }

  if (
    performance.now() < (game.player.attackUntil || 0) &&
    game.player.meleeAim
  ) {
    const d = game.player.meleeAim,
      cx = sx(game.player.x + 0.5),
      cy = sy(game.player.y + 0.35),
      profile = game.attackProfile || { range: 1.7, arc: 100 };
    ctx.strokeStyle = "#d0aa6d";
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (profile.shape === "thrust") {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + d.x * s * profile.range, cy + d.y * s * profile.range);
    } else {
      const a = Math.atan2(d.y, d.x),
        half = (profile.arc * Math.PI) / 360;
      ctx.arc(cx, cy, s * profile.range, a - half, a + half);
    }
    ctx.stroke();
  }
  ctx.restore();
}
// (The old 792 ms bass pulse is gone: the soundtrack carries its own pulse, in time, and only in a fight.)
export function combatIndicatorGeometry(game, now = performance.now()) {
  const out = { melee: null, swing: null, enemies: [], traps: [], effects: [] };
  out.swing = swingIndicator(game, now, SWING_INDICATOR); // melee-swing.ts: the weighted swing draws its real blade, not the old sweep
  if (!out.swing && now < (game.player.meleeUntil || 0) && game.player.meleeStrike)
    out.melee = { ...game.player.meleeStrike };
  // Honest telegraphs (Tim, 2026-11-30: "We only need to see incoming damage"): the danger radius is drawn only for a blow that
  // lands by it (game.ts enemyBlowByReach). A shooter's radius is only how near it must be to fire; its shots draw their own
  // lanes, and a patterned blow its own shape (renderer.ts), so neither gets a circle round the creature here.
  for (const e of game.enemies)
    if (!e.dead && enemyBlowByReach(e) && dungeonPointDiscovered(game.map,e))
      out.enemies.push({
        kind: "circle",
        x: e.x + 0.5,
        y: e.y + 0.5,
        radius: enemyDangerRadius(e),
        large: (Number(e.scale) || 1) > 1.25,
      });
  for (const o of game.map.objects)
    if (o.kind === "trap" && !o.newTrap && dungeonPointDiscovered(game.map,o)) // release 523: drawNewTraps draws the new ones
      out.traps.push(
        o.trapType === "fire"
          ? {
              kind: "rect",
              x: o.x,
              y: o.y,
              dirX: Number(o.dirX)||1,
              dirY: Number(o.dirY)||0,
              width: (Number(o.range)||3)+1,
              height: 1.1,
              active: o.phase === "active",
            }
          : {
              kind: "circle",
              x: o.x,
              y: o.y,
              radius: 0.72,
              active: o.phase === "active",
            },
      );
  for (const fx of game.effects)
    if(dungeonPointDiscovered(game.map,fx))out.effects.push({ kind: "circle", x: fx.x, y: fx.y, radius: fx.radius });
  return out;
}
// Release 523: the new traps and the sigil orbs, on the live combat layer.
function drawNewTraps(s, sx, sy, ctx = screenCtx()) {
  if (game.area !== "dungeon") return;
  const t = performance.now() / 1000;
  for (const o of game.map.objects) if (o.kind === "trap" && o.newTrap && dungeonPointDiscovered(game.map, o)) drawNewTrap(o, sx(o.x + .5), sy(o.y + .5), s, t, ctx);
  for (const q of game.trapSeeds || []) { // the sigil orbs, landing and spinning
    const x = sx(q.x), y = sy(q.y), landed = q.t >= DUNGEON_TRAPS.sigil.flight, r = s * (landed ? .22 : .16);
    ctx.fillStyle = "#c46bff44"; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, 7); ctx.fill();
    ctx.fillStyle = "#f2d9ff"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    if (landed) { ctx.strokeStyle = "#d58bff"; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i <= 5; i++) { const a = q.spin + t * 9 + i * Math.PI * 4 / 5, px = x + Math.cos(a) * r * 2.4, py = y + Math.sin(a) * r * 2.4; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); }
  }}
// Close View (2026-11-06 review): this is what drawDungeonSystems is bound to below, so it takes the layer Close View hands its
// ground layers (its floor texture) and stays off the screen while Close View shows; it drew top-down over the 3D view before.
function drawTruthfulCombatGeometry(layer = null) {
  if (!layer && closeViewShowing(game)) return;
  const ctx = layer ? layer.ctx : screenCtx(), innerWidth = layer ? layer.w : globalThis.innerWidth, innerHeight = layer ? layer.h : globalThis.innerHeight;
  const s = Math.round(Math.max(28, Math.min(44, innerWidth / 12))),
    sx = (x) => innerWidth / 2 + (x - game.player.x) * s,
    sy = (y) => innerHeight / 2 + (y - game.player.y) * s,
    g = combatIndicatorGeometry(game);
  ctx.save();
  drawNewTraps(s, sx, sy, ctx); // release 523
  if (game.area === "overworld") drawRockslides(ctx, game.map, sx, sy, s, performance.now()); // the Great Ranges' rockslides
  for (const q of g.traps) {
    ctx.fillStyle = q.active ? "#a43c2638" : "#17151288";
    ctx.strokeStyle = q.active ? "#ef8158" : "#8c806d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (q.kind === "rect"){
      const angle=Math.atan2(q.dirY,q.dirX);ctx.save();ctx.translate(sx(q.x),sy(q.y));ctx.rotate(angle);ctx.rect(-s,-q.height*s/2,q.width*s,q.height*s);ctx.fill();ctx.stroke();ctx.restore();continue;
    }
    else ctx.arc(sx(q.x), sy(q.y), q.radius * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const q of g.enemies) {
    ctx.fillStyle = q.large ? "transparent" : DANGER.fill; // the one warning pink (release 397)
    ctx.strokeStyle = DANGER.edge;
    ctx.lineWidth = q.large ? 3 : 2.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(sx(q.x), sy(q.y), q.radius * s, 0, Math.PI * 2);
    if (!q.large) ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const q of g.effects) {
    ctx.strokeStyle = "#d99a5288";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx(q.x), sy(q.y), q.radius * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (g.swing && layer) drawSwingSweep(ctx, g.swing, sx, sy, s, g.swing.weapon === "trephining-blade" ? bladeSwingLook(game) : g.swing.weapon === "rampart-staff" ? rampartSwingLook(game) : g.swing.weapon === "charnel-censer" ? censerSwingLook() : undefined); /* the Trephining Blade's sweep in its wine (trephining-blade-view.ts) */ // Close View's floor; Standard View draws it with the Wayfarer (renderer.ts)
  drawWhipLashes(ctx, game, sx, sy, s, !!layer); // the Driver's Whip: each lash's S, lingering and fading, drawn from the very samples it strikes with (drivers-whip.ts)
  if (g.melee && g.melee.shape !== "lash" && g.melee.shape !== "rig") { // the Sentinel Rig draws its own chop: the sector the arm sweeps (sentinel-rig.ts drawSentinel)
    const q = g.melee,
      a = Math.atan2(q.dy, q.dx),
      half = (q.arc * Math.PI) / 360,
      cx = sx(q.x),
      cy = sy(q.y),
      r = q.range * s,
      progress =
        1 - Math.max(0, (game.player.meleeUntil - performance.now()) / 240),
      sweep = a - half + Math.min(1, progress) * half * 2;
    ctx.strokeStyle = "#e6bd78";
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 5]);
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(cx + q.innerRadius * s, cy);
    ctx.arc(cx, cy, q.innerRadius * s, 0, Math.PI * 2);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - half) * r, cy + Math.sin(a - half) * r);
    ctx.arc(cx, cy, r, a - half, a + half);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(215,149,72,.38)"; // release 469: a wide soft stroke under the edge instead of shadowBlur (costly on phone GPUs)
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, Math.max(a - half, sweep - 0.48), sweep);
    ctx.stroke();
    ctx.strokeStyle = "#ffe0a0";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, Math.max(a - half, sweep - 0.48), sweep);
    ctx.stroke();
    ctx.fillStyle = "#fff1c8";
    ctx.beginPath();
    ctx.arc(
      cx + Math.cos(sweep) * r * 0.9,
      cy + Math.sin(sweep) * r * 0.9,
      3,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();
}
const SWING_INDICATOR = {};
drawDungeonSystems = drawTruthfulCombatGeometry;
const generateRegion = (seed, rx, ry) =>
  generateWorldRegion(seed, rx, ry, save.worldGeneration);
let resizeFrame = 0;
function resize() {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    const rect = $("#app").getBoundingClientRect(),
      w = Math.max(1, Math.round(rect.width)),
      h = Math.max(1, Math.round(rect.height)),
      d = renderScaleForViewport(w, h, devicePixelRatio || 1, currentQuality());
    if (
      canvas.width !== Math.round(w * d) ||
      canvas.height !== Math.round(h * d)
    ) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.imageSmoothingEnabled = false;
    // The canvas area label sits just beneath Map and Pack (release 183, Tim), aligned with them, and stops short of the
    // first control to its right (the action cluster, or Potion where the bottom row holds it).
    const controls = document.querySelector(".left-controls")?.getBoundingClientRect();
    if (controls?.height) {
      const labelTop = controls.bottom + 5, right = [...document.querySelectorAll(".action-diamond, .quick-row button")].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.left > controls.left && r.bottom > labelTop && r.top < labelTop + 24).reduce((m, r) => Math.min(m, r.left), innerWidth);
      game.labelInset = Math.round(innerHeight - labelTop);
      game.labelX = Math.round(controls.left);
      game.labelMaxWidth = Math.max(90, Math.round(right - controls.left - 8));
    } else game.labelInset = 122;
    input.reset();
  });
}
addEventListener(
  "resize",
  () => {
    resize();
    updateMessage(game.messageLine?.() ?? game.message, true);
  },
  { passive: true },
);
visualViewport?.addEventListener("resize", resize, { passive: true });
screen.orientation?.addEventListener("change", resize);
new ResizeObserver(resize).observe($("#app"));
resize();
applyPresentationSettings();
let leavingForProvingGround = false; // release 791: the journey was flushed for the Proving Ground and the page is leaving
// Save hide fix (941 review): the save made as the page hides is written at once, not after a timer a hidden page throttles.
let saveWanted = false; // the Briar Stag fight stutter: a save asked for (persistSoon), made by the autosave below
const persist = (urgent = false) => { clock = 0; saveWanted = false; return leavingForProvingGround ? Promise.resolve() : measured("persist", () => saveGame(game.exportSnapshot(performance.now()), { urgent })); };
// The Briar Stag fight stutter (persistence.ts AUTOSAVE): a tap on the world or a resume asks for a save, and the autosave
// makes it at the next calm moment (in a fight, with the fight's own cadence) instead of one long frame a tap.
const persistSoon = () => { saveWanted = true; }, fightNow = () => fightUnderway(game); // fightNow: made once, asked only when a save is due
function pause(show = true, urgent = false) {
  if (show) { overlayPause = false; closeViewLookSet(game, false, true); } // the pause menu ends Look mode; a talk, a shop or another panel over the world keeps it
  if (show) closeCompassMenu(false); // 2026-11-19: the pause menu closes the compass's quick menu (it stays paused under the menu)
  game.setPaused(true, performance.now());
  stopSpiderVoice(); // only if the spider was speaking (hunter-voice.ts)
  input.reset();
  persist(urgent);
  if (show && !pausePanel.open) pausePanel.showModal();
}
function pauseForOverlay() {
  overlayPause = true;
  pause(false);
}
function resume() {
  overlayPause = false; packState.gearPick = null; // release 469
  closeCompassMenu(false); // 2026-11-19: resuming closes the compass's quick menu
  $("#pauseError")?.remove();
  for (const d of [pausePanel, atlas, panel, journal, optionsPanel]) if (d.open) d.close();
  game.setPaused(false, performance.now());
  input.reset();
  last = performance.now();
  persistSoon(); // the Briar Stag fight stutter: pause() saved as the game stopped; nothing has run since but the menus, which save their own changes
}
pausePanel.addEventListener("cancel",(event)=>event.preventDefault());
panel.addEventListener("close",closeWardrobe); // the Wardrobe's preview is released with the Pack
// Release 125: Android's back gesture can close the pause menu even though its cancel is prevented (Chrome skips the
// cancel event when there was no tap since the menu opened, e.g. after returning from the background). The game then
// stayed paused with no menu: a freeze. Back on the pause menu now means Continue. Overlay transitions close the menu
// after pauseForOverlay(), so they are not mistaken for a dismissal.
pausePanel.addEventListener("close",()=>{if(!pausePanel.open&&game.paused&&!overlayPause&&!document.hidden&&![atlas,panel,journal,optionsPanel].some((d)=>d.open))resume()});
// ---------------------------------------------------------------- menus phase 4: the hub's wiring (Tim, 2026-12-17; menu-shell.ts)
// The hub's code is menu-shell.ts; what changes the pause state stays here: toHub, the hub's showModal, menuSubView and
// backPressed. sectionDialogs are the four section panels; menuScroll keeps each tab's scroll for the session.
const menuScroll=new Map(),sectionDialogs=[panel,atlas,journal,optionsPanel];
// Up to the hub ("‹ Menu", and Back from a section).
function toHub(){menuSound("close");const open=sectionDialogs.filter((d)=>d.open);overlayPause=false;for(const d of open)d.close();pause(true)}
// The menus (menu-*.ts) take main.js?v=r1576-4ffd8866bdf4's names once, when bound below; the few that change after load they read (and, for the
// compass pin, write) through `live`: the audio the menu's cues play into, the mute, and the compass pin.
const live={get audio(){return audio},get audioGain(){return audioGain},get muted(){return muted},get compassPin(){return compassPin},set compassPin(v){compassPin=v}};
// The menu's shell takes main.js?v=r1576-4ffd8866bdf4's names here, before the hub below is wired (menu-shell.ts).
bindMenuShell({ uiButton, panel, settings, $, save, pausePanel, questTrackedOther, sectionDialogs, menuScroll, toHub, live,
  noteError, openArcanum, questBoard, openWorld, openJournal, openOptions, openPackSection, questNews, persistSoon });
// Every way the hub opens (pause, Back, a panel closing, returning from the background) passes here: the lines, then the fade.
{const show=pausePanel.showModal.bind(pausePanel);pausePanel.showModal=()=>{try{refreshHub()}catch(error){noteError(error)}show();menuFade(pausePanel)}}
// Every way a section closes keeps its scroll first (a closed dialog reads a scroll of 0).
for(const d of sectionDialogs){const close=d.close.bind(d);d.close=(value)=>{keepSectionScroll(d);close(value)}}
for(const[id,,button]of MENU_HUB.tiles){const b=document.getElementById(button);if(b)b.onclick=()=>openSection(id)}
for(const head of document.querySelectorAll("dialog > .section-head")){head.querySelector(".section-back").onclick=toHub;fillSectionHead(head,head.dataset.section)}
// The cues, and a tab's fade and scroll, from two listeners per panel: a tab ticks, the X and Resume close, an advance button
// confirms. A section's own tab row (.section-tabs) keeps the old tab's scroll, then opens the new one where it was left.
for(const d of [...sectionDialogs,pausePanel]){
  d.addEventListener("click",(e)=>{const b=e.target?.closest?.("button");if(!b||b.disabled)return;if(b.closest(".codex-tabs,.options-tabs")){if(b.closest(".section-tabs"))keepSectionScroll(d);menuSound("tick")}else if(b.closest(".quest-jumps,.bestiary-chips,.key-jump"))menuSound("tick");else if(b.matches(".close,#resume,.menu-back"))menuSound("close");else if(b.matches(".ctl-go,[data-cue=\"confirm\"]"))menuSound("confirm")},true); // menus phase 7: one cue per kind, from here only: a tab or a jump ticks, a way back closes, an advance confirms
  d.addEventListener("click",(e)=>{const b=e.target?.closest?.("button");if(!b||!d.open)return;if(b.closest(".quest-subtabs"))menuFade(d.querySelector(".quest-group"));if(!b.closest(".section-tabs")||menuAt?.dialog!==d)return;restoreSectionScroll();const page=d.querySelector("#journalBody,#panelBody,#optionsBody");menuFade(page,page?.id!=="optionsBody")});
}
// A sub-view goes back to its section: a how-to page to the compendium, the compendium to the Tome, salvage picking to the Gear.
function menuSubView(){
  if(journal.open&&journalMode==="taught")return()=>openJournal("tome");
  if(journal.open&&journalMode.startsWith("howto:"))return()=>openJournal("taught");
  if(journal.open&&worldModeOf(journalMode)?.creature)return()=>bestiaryBack(); // menus phase 5: a creature's page back to the Bestiary, where it was
  if(panel.open&&gearPick&&menuAt?.dialog===panel&&menuAt.tab==="gear"&&menuShowsSection(panel))return()=>{packState.gearPick=null;openPack("gear")};
  return null;
}
// Release 145: an overlay that throws while opening has already paused the game (and may have closed the pause menu),
// leaving nothing on screen. Wherever the error surfaces (the frame loop, a button handler, a promise), show the pause
// menu with the error, so play can continue and the cause can be reported.
// Release 149: the last few errors, newest last, for Copy diagnostics (repeats of the same message are counted, not stored).
const recentErrors=[];
function resetCanvasState(c,transform){ // release 694: undo whatever a throwing draw left behind (saved states, clip, transform, alpha, dashes)
  if(typeof c.reset==="function")c.reset();else{for(let i=0;i<64;i++)c.restore();c.globalAlpha=1;c.globalCompositeOperation="source-over";c.setLineDash?.([]);c.shadowBlur=0;c.filter="none"}
  c.setTransform(transform);c.imageSmoothingEnabled=false;
}
function noteError(error){
  const message=String(error?.message||error||"unknown error"),last=recentErrors[recentErrors.length-1];
  if(last?.message===message){last.count++;return}
  recentErrors.push({at:new Date().toISOString(),message,stack:String(error?.stack||"").split("\n").slice(0,8).join("\n"),count:1});
  if(recentErrors.length>8)recentErrors.shift();
}
function recoverOverlay(error){
  noteError(error);
  if(!game.paused||document.hidden||[pausePanel,atlas,panel,journal,optionsPanel].some((d)=>d.open))return;
  overlayPause=false;let note=$("#pauseError");
  if(!note){note=document.createElement("p");note.id="pauseError";note.className="options-note options-danger";pausePanel.append(note)}
  note.textContent=`That screen could not open (${error?.message||error||"unknown error"}). Resume to keep playing.`;
  try{pausePanel.showModal()}catch{resume()}
}
addEventListener("error",(event)=>recoverOverlay(event.error||event.message));
addEventListener("unhandledrejection",(event)=>recoverOverlay(event.reason));
// The Reciter's Tome (Journal tab; releases 122, 124): every book walking the Corridor and, under each, the reciters of
// it you have met, each with their own order (linear or random) and a reset. Books are added by the developer, not in game.
// Release 193: a Glimpse plays full-screen over the paused game. Tapping lets go of it (after a moment). A first
// sighting is recorded and may give the region a fragment; replays (Tome, Options) record nothing.
let glimpseRun=null;
function playGlimpse(id,{replay=false,after=null}={}){
  if(glimpseRun||!GLIMPSES[id])return;
  for(const d of [pausePanel,atlas,panel,journal,optionsPanel])if(d.open)d.close();
  pauseForOverlay();
  const root=$("#glimpse"),hint=$("#glimpseHint"),started=performance.now();root.hidden=false;hint.classList.remove("shown");
  const hintTimer=setTimeout(()=>hint.classList.add("shown"),2500);
  const finish=()=>{
    if(!glimpseRun)return;glimpseRun.stop();glimpseRun=null;clearTimeout(hintTimer);root.hidden=true;root.onclick=null;
    if(!replay){const found=witnessGlimpse(save,id,game.rx,game.ry);if(found&&!found.completed)game.message=readingKnown(save,found.readingId)?`A fragment of ${READINGS[found.readingId].name} is remembered.`:"A fragment is remembered.";persist()}
    if(after)after();else resume();
  };
  glimpseRun=startGlimpse($("#glimpseCanvas"),id,{reduceMotion:!!settings.reduceMotion,quality:currentQuality(),onEnd:finish});
  root.onclick=()=>{if(performance.now()-started>900)finish()};
}
// The Scene Theatre (2026-12-08, Tim: "I'm going to want to be able to dictate scenes to you"): one pixel scene or
// sequence full-screen over the paused game. A tap skips to the next shot (or closes a still scene and a finished
// story); going to the background closes it. It writes no facts, Journal entries or Glimpse sightings.
let theatreRun=null;
// Capture scenes (Tim, 2026-12-31; capture-scene-run.ts): played full-screen over the paused game when play is calm after a creature's
// first catch, a forged mount, the Triceratops's growth or a first felling; skippable, seen once (save.captureScenes).
let captureReopen=null; // a felling's scene has ended: the viewport opens again over the game (combat-visuals.ts viewportReopenStage)
const captureScenes=createCaptureSceneRunner({save:()=>save,reduced:()=>!!(settings.reduceMotion||settings.safeMode),pause:()=>pauseForOverlay(),resume:()=>resume(),persist:()=>persistSoon(),
  reopen:()=>{viewportPrepare();captureReopen={t:0};},recall:(n)=>{game.defeatNotice=n;},
  place:()=>game.area==="overworld"?{section:`${game.rx},${game.ry}`}:{dungeon:String(game.areaId())},foesNear:(r)=>{const p=game.player;return !!p&&(game.enemies||[]).some(e=>e&&!e.dead&&!e.friendly&&!(e.hp<=0)&&Math.hypot(e.x-p.x,e.y-p.y)<=r);},
  ready:()=>!game.paused&&!glimpseRun&&!theatreRun&&!sceneRuntime.active&&!save.scenes?.pending&&!viewportSeq&&!game.fallen&&game.player?.hp>0&&!document.hidden&&!compassMenuOpen});
// Its replay from the Bestiary (presentation only): the menus close for it, and the Journal opens again where it was when it ends.
function playCaptureReplay(id,back){if(theatreRun||glimpseRun||sceneRuntime.active||captureScenes.running)return;for(const d of [pausePanel,atlas,panel,journal,optionsPanel])if(d.open)d.close();pauseForOverlay();if(!captureScenes.replay(id,()=>openJournal(back||"world:bestiary")))openJournal(back||"world:bestiary")}
function playTheatre(entry){
  if(theatreRun||glimpseRun||sceneRuntime.active)return;
  for(const d of [pausePanel,atlas,panel,journal,optionsPanel])if(d.open)d.close();
  pauseForOverlay();
  const root=document.createElement("section"),canvas=document.createElement("canvas"),hint=document.createElement("p"),started=performance.now();
  root.className="glimpse";root.id="sceneTheatre";root.setAttribute("aria-label",`Scene Theatre: ${entry.title}`);canvas.setAttribute("role","img");canvas.setAttribute("aria-label",entry.title);canvas.style.imageRendering="pixelated";
  hint.className="glimpse-hint shown";hint.textContent=entry.kind==="scene"?"Tap to close":"Tap to skip";root.append(canvas,hint);document.body.append(root);fitCanvas(canvas);
  let player=null;
  const onHide=()=>{if(document.hidden)close()};
  const close=()=>{if(!theatreRun)return;theatreRun=null;document.removeEventListener('visibilitychange',onHide);player?.stop();root.remove();openJournal("world:lore:theatre")}; // menus phase 5: back to Lore, where the Theatre is
  theatreRun={entry,close};document.addEventListener('visibilitychange',onHide);
  player=playTheatreEntry(canvas,entry,{reduceMotion:!!(settings.reduceMotion||settings.safeMode),onEnd:close});
  root.onclick=()=>{if(performance.now()-started>400)player.skip()};
}
// The Throne (Tim, 2026-12-31; watcher-throne.ts, watcher-throne-scene.ts): as the Watcher's last life begins, every fight, the
// scene plays full-screen over the paused fight; a tap skips it after THRONE.skipAfter seconds; it ends into the fight (the white
// fade's second half clears onto the page). Reduced motion and safe mode: calm stills, no fades or shake.
let throneRun=null;
function playThrone(){
  if(throneRun||glimpseRun||theatreRun)return;
  for(const d of [pausePanel,atlas,panel,journal,optionsPanel])if(d.open)d.close();
  pauseForOverlay();
  const root=document.createElement("section"),canvas=document.createElement("canvas"),hint=document.createElement("p"),started=performance.now();
  root.className="glimpse";root.id="throneScene";root.setAttribute("aria-label","The Throne");canvas.setAttribute("role","img");canvas.setAttribute("aria-label","The floor gives way. Below, the Watcher sits on a stone throne under a floating orb, watching you. It stands, its sword held down, and steps forward.");canvas.style.imageRendering="pixelated";
  hint.className="glimpse-hint";hint.textContent="Tap to skip";root.append(canvas,hint);document.body.append(root);fitCanvas(canvas);
  const hintTimer=setTimeout(()=>hint.classList.add("shown"),THRONE.skipAfter*1000);
  let player=null;
  const hold=holdSceneOnHide(document,hint,()=>player,{onContinue:()=>{if(performance.now()-started>THRONE.skipAfter*1000)hint.classList.add("shown")}}); // the app in the background: held in place, "Tap to continue" on return (Tim, 2027-01-01)
  const close=()=>{if(!throneRun)return;throneRun=null;hold.release();clearTimeout(hintTimer);player?.stop();root.remove();resume()};
  throneRun={close};
  player=playThroneScene(canvas,{reducedMotion:!!(settings.reduceMotion||settings.safeMode),onEnd:close});
  root.onclick=()=>{if(performance.now()-started>THRONE.skipAfter*1000)close()};
  const skipTap=root.onclick;root.onclick=()=>{if(hold.tap())return;skipTap()}; // a tap on the held scene only runs it on
}
// Release 791 (Tim): Options → System → Enter Proving Ground, while "Proving Ground access" is on. The journey is saved and
// flushed first, then one copy goes to the Proving Ground's own handoff database (proving-ground-handoff.ts) and the
// laboratory page opens. Nothing comes back: Exit to game there reloads this page, which resumes the flushed journey.
addEventListener("pageshow",()=>{leavingForProvingGround=false}); // back from the laboratory with this page kept in memory: saving resumes
async function enterProvingGround(button){return handOverJourney(button)}
// Progression Phase 5: a how-to page's Try it goes the same way, with `yard` (training-yard.ts yardRequest: owned abilities only)
// in the one handoff record, and its own status line (`say`) in place of the Options message.
async function handOverJourney(button,{yard=null,say=optionMessage,place="the Proving Ground"}={}){
  if(saveBlocked())return say(`This journey is not being saved just now, so ${place} cannot take a copy of it.`,true);
  const target=new URL(PROVING_GROUND_HANDOFF.entryPath,location.href).href;button.disabled=true;say(`Saving your journey for ${place}…`);
  try{if(!navigator.onLine){const reg=await navigator.serviceWorker?.getRegistration?.(target);if(!reg?.scope?.endsWith("/proving-ground/"))throw new Error("it needs one online visit before it works offline")}
    const result=await journeyOperation.run(async()=>{await persist();await flushSaves();await writeHandoff(handoffRecord(save,{release: "r1576-4ffd8866bdf4",slot:getActiveSlot(),returnUrl:location.href.split("#")[0],yard}))});
    if(result.busy){button.disabled=false;return say("Another journey operation is already finishing.",true)}
    leavingForProvingGround=true;setTimeout(()=>{leavingForProvingGround=false},5000);location.assign(target)}
  catch(error){button.disabled=false;say(`Could not enter ${place} (${error?.message||error}). Your journey is unchanged.`,true)}}
async function renderSettings(category){const grid=document.createElement("div");grid.className="settings-grid";
  if(category==="Performance"){grid.append(settingRow("Quality mode",selectSetting("quality",[["auto","Auto"],["low","Low"],["balanced","Balanced"],["full","Full"]]),`Active: ${currentQuality()}. Low uses a stable 1× render scale; other modes cap at 2×.`),settingRow("Safe mode",toggleSetting("safeMode"),"Reversible low-load presentation mode."),settingRow("Weather detail",toggleSetting("weather"),"Allows ambient weather when the renderer supports it."),settingRow("Performance diagnostics",toggleSetting("diagnostics"),"Records frame timings after the next reload."))}
  if(category==="Challenge"){ // release 651: Fractured mode, per journey
    const sel=document.createElement("select");for(const[value,label]of[["","Off: the Corridor as it is"],...Object.entries(FRACTURED.modes).map(([k,m])=>[k,m.name])]){const o=document.createElement("option");o.value=value;o.textContent=label;sel.append(o)}
    sel.value=save.fractured||"";const note=FRACTURED.modes[save.fractured]?.text||"Creatures as they have always been: a cleared place stays cleared.";
    sel.onchange=()=>{save.fractured=sel.value||null;persist();game.message=save.fractured?`${FRACTURED.modes[save.fractured].name} mode: the Corridor is breaking open. Towns, home and cleared dungeons stay safe.`:"Fractured mode off."};
    grid.append(settingRow("Fractured mode (this journey)",sel,`${note} More creatures, in packs with champions and rares, and more keep coming; towns, home, the Refuge lands and cleared dungeons stay safe. Takes full effect in the next place you enter.`));
    // Spare gear (game.ts SPARE_GEAR, 2026-11-22): off by default, so spares are salvaged on pickup and once on load.
    const dup=document.createElement("input");dup.type="checkbox";dup.checked=save.keepDuplicateGear===true;dup.onchange=()=>{if(dup.checked)save.keepDuplicateGear=true;else delete save.keepDuplicateGear;persist();game.message=dup.checked?"Duplicate gear is kept in your Pack.":"Spare duplicate gear is salvaged as you pick it up."};
    grid.append(settingRow("Keep duplicate gear (this journey)",dup,"Off by default: a piece you pick up is salvaged at once when a piece of the same kind you keep matches or beats it on every count (tier, power, rank, sockets, glyphs, affixes), for what salvaging it by hand pays. Equipped, preset and sling gear is never touched."));
    grid.append(threatSigilRow()); // menus phase 5: moved here from the Atlas
    { const n=immersionLevel(save),u=immersionUnlocked(save),v=document.createElement("span");v.className="setting-value";v.id="immersionValue";v.textContent=immersionLabel(n);grid.append(settingRow("Immersion (this journey)",v,`${n?IMMERSION.levels[n].line+" ":""}Foes meet you as the Corridor ${IMMERSION.step*n} sections farther out, with its rewards. Opened: ${u?`to ${roman(u)}`:"none"}. Set or deepen it at a Shrine of Immersion, in the Ember Refuge and every Listener town.`)) } // immersion.ts
  }
  if(category==="Camera"){/* 2026-11-27 (Tim): one Close View switch, everywhere but the dungeons of the world (close-view.ts CLOSE_VIEW_PLACES version 2); it sets both save fields */const cv=document.createElement("input");cv.type="checkbox";cv.checked=closeViewOn(save);cv.onchange=()=>{save.closeView=save.overworldCloseView=cv.checked;persist();game.message=cv.checked?(closeViewPlaceAllowed(game)?"Close View on.":"Close View on. Dungeons keep the Standard View; it returns when you leave."):"Close View off."};grid.append(settingRow("Close View (this journey)",cv,"Off by default. A camera behind the Wayfarer everywhere: the overworld, towns, buildings, keeps, castles and compounds, rooms included. Dungeons you find in the world (crossings, the Deep, labyrinths, dive sites) use the Standard View, but for a Grove Ascent, the one crossing Close View can climb; it returns as you leave. The left stick walks the way the view looks; drag the open screen to turn it; the bullseye locks on."));
    const ps=document.createElement("select");for(const[id,q]of Object.entries(CLOSE_VIEW.presets)){const o=document.createElement("option");o.value=id;o.textContent=q.label;ps.append(o)}ps.value=save.closeViewPreset||CLOSE_VIEW.defaultPreset;ps.onchange=()=>{save.closeViewPreset=ps.value;persist()};grid.append(settingRow("Close View camera",ps,"Over the shoulder (default): behind and above, looking down the way ahead. Standard: low and a little to the side. Close: tight and low. Wide: further back, a wider view."));/* release 793: the camera control, its sensitivity */const cc=document.createElement("select");for(const[id,label]of[["drag","Drag anywhere (default)"],["crescent","Pan crescent"]]){const o=document.createElement("option");o.value=id;o.textContent=label;cc.append(o)}cc.value=save.closeViewCamera==="crescent"?"crescent":"drag";cc.onchange=()=>{save.closeViewCamera=cc.value;persist()};grid.append(settingRow("Camera control",cc,"Drag anywhere: drag the open screen outside the left joystick to turn the view. Start inside the joystick to move. Each finger keeps its role until you lift it, and buttons keep their own touches. Quick turnaround: hold the stick back toward the camera and swipe down on the right, and the view swings round behind you. Pan crescent: slide along the arc round the action buttons instead."));const sv=document.createElement("input");sv.type="range";sv.min=String(CLOSE_VIEW.drag.sensitivity[0]);sv.max=String(CLOSE_VIEW.drag.sensitivity[1]);sv.step="0.1";sv.value=String(save.closeViewSensitivity||1);sv.oninput=()=>{save.closeViewSensitivity=Number(sv.value);persist()};grid.append(settingRow("Camera sensitivity",sv,"How far the view turns for a drag (or a slide along the crescent). 1 is the default."));const af=document.createElement("input");af.type="checkbox";af.checked=save.closeViewAutoFollow!==false;af.onchange=()=>{save.closeViewAutoFollow=af.checked;persist()};grid.append(settingRow("Close View auto-follow",af,"On: a moment after you last turn the view (a drag, or the crescent), it slowly follows your walk. Off: it turns only when you slide along the crescent (double tap it to put the view behind you; the bullseye at the right edge locks on)."))} // 2026-11-06
  if(category==="Controls"){const pd=input.pad(),pc=document.createElement("span");pc.className="setting-value";pc.textContent=pd.connected?`Connected: ${pd.name.slice(0,60)}`:"None connected";grid.append(settingRow("Controller",pc,"Press any button on a connected controller for the browser to show it. Left stick moves, right stick turns the Close View camera (in the standard view it moves a cursor: R3 taps what is under it; with no cursor showing R3 targets the strongest foe in reach, again for the next); every button is yours to set below. In the menus: D-pad or left stick moves, A chooses, B goes back (again and again: back to play), LB and RB change tabs; on the Atlas the right stick pans and the triggers zoom."),padBindingSection())} // 2026-12-18: Controller buttons (menu-options.ts), remappable
  if(category==="Controls")grid.append(settingRow("Drag sensitivity",rangeSetting("controlSensitivity",.7,1.8,.05),"Higher values reach full speed with a shorter finger drag."),settingRow("Movement deadzone",rangeSetting("controlDeadzone",0,.3,.01)),settingRow("Movement smoothing",rangeSetting("controlSmoothing",10,60,1),"Higher values respond more immediately."));
  /* The Atlas tattoo style row (2027-01-01) is gone (Tim, 2027-01-02): the tattoo lives only in the Cleaving Manual (menu-cleaving-rite.ts); the stored setting is still normalised (persistence.ts) and ignored */
  if(category==="Accessibility")grid.append(settingRow("Damage numbers (what you deal, in gold; what you take, in red)",toggleSetting("damageNumbers")),settingRow("Status markers (icons over foes you have marked: Tempo, gas, Encumbered, Dusk, Cripple)",toggleSetting("foeMarks")),settingRow("Child-safe Glimpses (no horror or violence scenes; creatures stay)",toggleSetting("familySafe")),settingRow("Reduce motion",toggleSetting("reduceMotion")),settingRow("Screen shake (a heavy blow or a roar shakes the view; always off with Reduce motion or Safe mode)",toggleSetting("screenShake")),settingRow("High contrast",toggleSetting("highContrast")),settingRow("Interface scale",rangeSetting("uiScale",.85,1.3,.05)),settingRow("Text scale",rangeSetting("textScale",.9,1.35,.05)));
  // Progression Phase 4 (4A.2): Options → Hints, per device. Turning hints back on never replays one already seen.
  if(category==="Hints")grid.append(settingRow("Hints",selectSetting("hints",HINT_MODES),"One short line the first time you get or use something new, once each, never in a fight. Only new abilities leaves out statuses. The how-to pages under World → Lore stay readable either way."));
  if(category==="Audio")grid.append(settingRow("Master volume",rangeSetting("masterVolume",0,1,.05)),settingRow("Music volume",rangeSetting("musicVolume",0,1,.05)),settingRow("Effects volume",rangeSetting("effectsVolume",0,1,.05)),settingRow("Soundtrack",selectSetting("soundtrack",[["adaptive","Adaptive"],["calm","Calm only"]]),"Adaptive: the music grows urgent in a fight and settles after. Calm only: no combat lift."),musicNowRow(),settingRow("Show track titles",toggleSetting("trackTitles"),"When a new song begins, its title scrolls in under the HUD for a few seconds."),settingRow("Music in background",toggleSetting("backgroundMusic"),"Keeps the music playing when you switch apps or lock the screen. The game stays paused and effects are silent. Lock-screen play and pause control the music only."));
  if(category==="Companion")grid.append(leadViewRow(()=>renderOptions("Companion")));/* (2026-12-27) the relic leads view: All or Unfound only (relic-hunter.ts LEAD_VIEW; menu-journal.ts leadViewRow) */
  if(category==="Companion")grid.append(...companionRows(game,REGION_BANNER.kinds)); // the brass spider: its friendship and what it knows (hunter-watch.ts)
  // Release 149: Copy diagnostics always works (performance recording is a separate, optional part) and carries what a
  // bug report needs: release, browser, screen, recent errors and the active journey's save.
  if(category==="System"){const report=await storageReport(),pre=document.createElement("pre"),browser=navigator.userAgent,standalone=matchMedia?.("(display-mode: standalone)")?.matches||false,copy=uiButton("Copy diagnostics",async()=>{const data={release: "r1576-4ffd8866bdf4",copiedAt:new Date().toISOString(),browser,standalone,screen:{width:innerWidth,height:innerHeight,pixelRatio:devicePixelRatio},quality:currentQuality(),settings,storage:report,recentErrors,performance:perfEnabled?globalThis.corridorPerfReport():"off",closeView:{...closeViewSwitchStats,options:{indoor:save.closeView===true,overworld:save.overworldCloseView===true},render:closeViewRenderDiagnostics()}/* 2026-11-27: how often the camera changed, how often the device failed a frame, and the GPU state */,save},text=redactTalkKey(JSON.stringify(data));try{await navigator.clipboard.writeText(text);optionMessage(`Diagnostics copied (${Math.ceil(text.length/1024)} KB), including your save. Paste it to Claude.`)}catch{downloadText(`corridor-diagnostics-${Date.now()}.json`,text);optionMessage("Copying was blocked, so the diagnostics were downloaded as a file instead.")}});pre.textContent=`Release r1576-4ffd8866bdf4\nBrowser: ${browser}\nInstalled app: ${standalone?"yes":"no"}\nActive journey: ${getActiveSlot()}\nJourney storage: ${sizeText(report.totalStoredBytes??report.totalJourneyBytes)} stored (${sizeText(report.totalJourneyBytes)} as JSON)\nBrowser storage: ${report.usage==null?"unavailable":`${Math.ceil(report.usage/1048576)} / ${Math.ceil(report.quota/1048576)} MB`}\nRecent errors: ${recentErrors.length?recentErrors.map((e)=>e.message).join(" | "):"none"}\nPerformance recording: ${perfEnabled?"on":"off (optional; Copy diagnostics works without it)"}`;// Release 185 (Tim): the home-screen app has no reload button. "Get latest release" asks the service worker to fetch
    // a new build, waits for it to take over (at most 15 s), saves, and reloads; with nothing new it simply reloads.
    const latest=uiButton("Get latest release",async()=>{latest.disabled=true;optionMessage("Checking for the latest release…");try{const reg=await navigator.serviceWorker?.getRegistration?.();if(reg){await reg.update();const worker=reg.installing||reg.waiting;if(worker){optionMessage("Downloading the latest release…");await new Promise((done)=>{const check=()=>{if(worker.state==="activated"||worker.state==="redundant")done()};worker.addEventListener("statechange",check);check();setTimeout(done,15000)})}}}catch(error){console.warn("Release check failed; reloading the current build.",error)}optionMessage("Reloading…");await persist();await flushSaves?.();location.reload()});
    grid.append(pre,copy,latest);provingGroundRows(grid); // release 791
    // Menus phase 5: the Scene Theatre moved to World → Lore (witnessed scenes only); the Glimpse previews went (seen Glimpses replay from the Tome).
   // Diagnostic probe (release 165): record five minutes of play, then copy the report.
   const probeNote=document.createElement("p");probeNote.className="options-note";const saved=storedProbeReport();
   probeNote.textContent=probe.running?`Probe running: ${Math.ceil(probe.remaining)} s left. Close this and keep playing.`:saved?`Last probe: ${saved.started} · ${saved.seconds} s · ${saved.frames} frames.`:`The diagnostic probe records ${PROBE.durationSeconds/60} minutes of play (frame times, what each part of the game costs, where you were, touches) so slowdowns can be traced. Start it, then play normally: walk, sail, fight, enter a dungeon.`;
   grid.append(probeNote);
   if(probe.running)grid.append(uiButton("Stop probe now",()=>{probe.stop();try{localStorage.setItem(PROBE_REPORT_KEY,JSON.stringify(probe.report))}catch{}renderOptions("System")}));
   else grid.append(uiButton(`Start diagnostic probe (${PROBE.durationSeconds/60} min)`,()=>{probeGround={builds:rendererDiagnostics().groundBuilds||0,patches:rendererDiagnostics().groundPatches||0};{const T=sectionTerrainCacheStats();probeTerrain={hits:T.hits,misses:T.misses,warms:crossWarms}}probePhases={};probePrevious=null;probe.start({release: "r1576-4ffd8866bdf4",browser:navigator.userAgent,screen:{width:innerWidth,height:innerHeight,pixelRatio:devicePixelRatio},canvas:{width:canvas.width,height:canvas.height},quality:currentQuality(),settings:{...settings},standalone:matchMedia?.("(display-mode: standalone)")?.matches||false,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory});resume();game.message=`Diagnostic probe running for ${PROBE.durationSeconds/60} minutes: play normally. Menus pause it.`}));
   if(storedProbeReport()&&!probe.running)grid.append(uiButton("Copy probe report",async()=>{const text=redactTalkKey(JSON.stringify(storedProbeReport()));try{await navigator.clipboard.writeText(text);optionMessage(`Probe report copied (${Math.ceil(text.length/1024)} KB). Paste it to Claude.`)}catch{downloadText(`corridor-probe-${Date.now()}.json`,text);optionMessage("Copying was blocked, so the probe report was downloaded as a file instead.")}}));
}
  optionsBody.append(grid);
}
// Release 453 (Tim, on a crossing whose exit showed only as a cyan block: "there's no exit... now I'm kind of just trapped"):
// ways out and daises carry a word on the dungeon map.
function dungeonMapTag(o){if(o.kind==="exit")return String(game.areaId()).endsWith(":aperture-annex")?"WAY BACK":o.completionExit||o.id==="threshold-door"?"DOOR OUT":"EXIT";if(o.kind==="warpDais")return"DAIS";if(o.groveWay)return o.groveWay==="shrine"?"ANNEX":o.groveWay==="back"?"BACK":o.up?"WAY UP":"WAY DOWN";/* the Hollow Grove */if(o.kind==="annexStair")return"STAIR DOWN";/* release 675 */if(o.kind==="labKey")return"KEY";if(o.kind==="buildingStair")return o.lock&&!o.unlocked?"SEALED":o.barred&&!o.opened?"BARRED":o.dir==="door"?"DOOR":o.dir==="roof"?"LADDER · ROOF":o.dir==="roofExit"?(o.sealed?"SEALED":o.roofExit?.roof?"STAIR · ROOF":"STAIR · OUT"):o.dir==="up"?"LADDER UP":"LADDER DOWN";/* great buildings */if(o.kind==="deepStair")return"DEEP STAIR";if(o.kind==="emberDoor")return"EMBER DOOR";/* release 677 */if(o.kind==="deepReturn")return"EXIT";return""}
let dungeonDoorMapHits = [];
function drawDungeonDoorPins(doors, ox, oy, cell) {
  dungeonDoorMapHits = [];
  for(const door of doors){
    const x=ox+(door.x+.5)*cell,y=oy+(door.y+.5)*cell,r=Math.max(4,Math.min(9,cell*.35));
    dungeonDoorMapHits.push({door,x,y,radius:Math.max(12,r+4)});
    drawDungeonDoorMark(mctx,x,y,r,door.mark,door.slot); // atlas-view.ts: the Map key draws its door icons with it
  }
}
function drawDungeonMap() {
  const selectedLevel=$("#dungeonLevelSelect")?.value,currentLevel=game.map.levelId||"root",map=selectedLevel&&selectedLevel!==currentLevel?generateDungeon(save.seed,game.areaId(),{levelId:selectedLevel,deepPlacement:save.consequences?.dungeons?.[game.areaId()]?.deepPlacement}):game.map,d=Math.min(devicePixelRatio,2),w=Math.min(innerWidth*.9,680),h=atlasMapHeight(),cols=map.width||24,rows=map.height||Math.floor(map.tiles.length/cols),pad=18,cell=Math.max(2,Math.min((w-pad*2)/cols,(h-pad*2)/rows)),ox=(w-cell*cols)/2,oy=(h-cell*rows)/2;
  if(map!==game.map&&map.dungeonContract?.discoveryEnabled){const history=dungeonHistory(save,game.areaId()),level=map.levelStableId||map.levelId||"root";applyDungeonDiscovery(map,history.discovery?.levels?.[level]||[])}
  mapCanvas.width=w*d;mapCanvas.height=h*d;mapCanvas.style.width=w+"px";mapCanvas.style.height=h+"px";mctx.setTransform(d,0,0,d,0,0);mctx.imageSmoothingEnabled=false;mctx.fillStyle="#091018";mctx.fillRect(0,0,w,h);
  const fog=map===game.map?labFogOf(map):null;/* LAB_FOG: never-seen tiles dark, seen tiles out of sight dimmed */
  for(const tile of map.tiles){const x=ox+tile.x*cell,y=oy+tile.y*cell,lab=fog?labFogAt(fog,tile.x,tile.y):2,visibility=lab===0?"unseen":dungeonTileVisibility(map,tile.x,tile.y);mctx.fillStyle=visibility==="unseen"?(fog?LAB_FOG.map.unseen:"#05080b"):tile.annex?ATLAS_TILE_COLORS[tile.kind]||ATLAS_TILE_COLORS.annexFloor/* treasure annexes: their own gold */:tile.kind==="dungeonWater"?"#245967":tile.blocked?"#182129":({hollow:"#51484a",cistern:"#36565a",kiln:"#68463a"}[map.recipe]||"#51484a");mctx.fillRect(x,y,Math.ceil(cell),Math.ceil(cell));if(lab===1){mctx.fillStyle=`rgba(0,0,0,${1-LAB_FOG.map.remembered})`;mctx.fillRect(x,y,Math.ceil(cell),Math.ceil(cell))}if(visibility!=="unseen"&&!tile.blocked&&cell>9){mctx.strokeStyle="#ffffff0b";mctx.strokeRect(x,y,cell,cell)}}
  const wayfinding=dungeonWayfinding(save,map,game.player,{current:map===game.map,areaId:game.areaId(),previous:game.pentagonPrevious,candidates:map===game.map&&(map.building?.labyrinth||map.building?.pentagon)?currentDungeonDoors(map,game.areaId()):[]});
  renderDungeonWayfinding(wayfinding,map);
  const colors=DUNGEON_MAP_COLORS; // atlas-view.ts: each kind the dungeon map marks (the Map key lists them all)
  for(const o of map.objects||[]){if(map.building?.pentagon&&["buildingStair","pentShortcut","exit"].includes(o.kind)&&!wayfinding?.doors.some(q=>q.id===o.id))continue;if(wayfinding&&o.secretDoor&&!wayfinding.doors.some(q=>q.id===o.id))continue;if(!colors[o.kind]||o.state==="hidden"||!dungeonPointDiscovered(map,o)||(fog&&labFogState(map,o.x,o.y)===0))continue;const x=ox+(o.x+.5)*cell,y=oy+(o.y+.5)*cell;drawDungeonMapMark(mctx,o.kind,x,y,cell);const route=wayfinding?.doors.find(q=>q.id===o.id),tag=route?`${wayfinding.doors.indexOf(route)+1} · ${route.tag}`:dungeonMapTag(o);if(tag){mctx.font="bold 11px monospace";const tw=mctx.measureText(tag).width,tx=x+cell*.6+tw>w-4?x-cell*.6-tw:x+cell*.6;mctx.lineWidth=3;mctx.strokeStyle="#0b1014";mctx.fillStyle=colors[o.kind];mctx.strokeText(tag,tx,y+4);mctx.fillText(tag,tx,y+4)}}
  if(map===game.map)for(const e of game.enemies||[]){const k=staggerClass(e);if(e.dead||(k!=="boss"&&k!=="revenant"))continue;const x=ox+(e.x+.5)*cell,y=oy+(e.y+.5)*cell,r=Math.max(5,cell*.5);drawDungeonBossMark(mctx,x,y,r)} // release 403 (Tim: "the Psychic Crystal and the Void Walker... any bosses... should be indicated in the dungeon, where they are"): every living boss on this level, wherever it is
  drawDungeonDoorPins(map===game.map?activeDungeonDoors(game):[],ox,oy,cell);
  if(map===game.map){const m=game.relicHunt?.roomMark;if(m?.on&&m.area===game.areaStateId()){const x=ox+(m.x+.5)*cell,y=oy+(m.y+.5)*cell;mctx.save();mctx.strokeStyle="#e8c56a";mctx.fillStyle="rgba(232,197,106,.12)";mctx.lineWidth=2;mctx.setLineDash([5,4]);mctx.beginPath();mctx.arc(x,y,Math.max(cell,m.r*cell),0,Math.PI*2);mctx.fill();mctx.stroke();mctx.restore();mctx.fillStyle="#e8c56a";mctx.font="11px monospace";mctx.fillText("RELIC · SOMEWHERE HERE",x+4,y-m.r*cell-4)}} // (2026-12-23) the Relic Hunter's mark before its exact route (relic-hunter.ts RELIC_GUIDE inside "area")
  if(wayfinding?.arrival && !dungeonDoorMapHits.some(hit=>hit.door.mark==="arrival")){const a=wayfinding.arrival,x=ox+(a.x+.5)*cell,y=oy+(a.y+.5)*cell;drawDungeonArrival(mctx,x,y);mctx.fillStyle=DUNGEON_ARRIVAL_COLOR;mctx.font="11px monospace";mctx.fillText(wayfinding.arrivalLabel,x+7,y+13)}
  if(map===game.map){const px=ox+(game.player.x+.5)*cell,py=oy+(game.player.y+.5)*cell;drawYouMark(mctx,px,py,"dungeon",Math.max(4,cell*.34));mctx.fillStyle="#e7ece7";mctx.font="12px monospace";mctx.fillText("YOU",px+7,py-7);}else{mctx.fillStyle="#dbc18a";mctx.font="12px monospace";mctx.fillText(`INSPECTING ${map.levelName||map.levelId}`,12,18)}
}
function drawAtlasLabels(labels,bounds,fontSize){const placed=[],overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;mctx.font=`${fontSize}px system-ui`;mctx.fillStyle="#edf3df";for(const label of labels){let text=label.name,max=bounds.right-bounds.left-10;while(text.length>4&&mctx.measureText(text).width>max)text=text.slice(0,-2)+"…";const width=mctx.measureText(text).width,candidates=[[label.x+7,label.y-5],[label.x+7,label.y+fontSize+3],[label.x-width-7,label.y-5],[label.x-width-7,label.y+fontSize+3],[label.x-width/2,label.y-fontSize],[label.x-width/2,label.y+fontSize*2]],spots=candidates.map(([cx,cy])=>{const x=Math.max(bounds.left+5,Math.min(bounds.right-width-5,cx)),y=Math.max(bounds.top+fontSize+5,Math.min(bounds.bottom-6,cy));return{x,y,left:x-2,right:x+width+2,top:y-fontSize-2,bottom:y+3}}),spot=spots.find(q=>!placed.some(p=>overlap(p,q)));if(!spot)continue;mctx.fillText(text,spot.x,spot.y);placed.push(spot)}return placed}
// Atlas map height: leaves room for the title, level picker and map tools, so on short screens (the Fold's outer
// screen held sideways) the tools stay in view instead of falling below the dialog.
// Release 175 (Tim, 2026-10-17): the map also shrinks to leave its tools and layer buttons on screen, measured from the
// open Atlas, so any screen shows the whole working area without scrolling (the details below still scroll).
function atlasMapHeight(){const base=Math.max(140,Math.min(innerHeight*.65,innerHeight-(innerHeight<560?205:260),520));if(!atlas.open)return base;const A=atlas.getBoundingClientRect(),C=mapCanvas.getBoundingClientRect(),L=$("#mapLayers")?.getBoundingClientRect();if(!A.height||!C.height)return base;const above=C.top-A.top+atlas.scrollTop,below=Math.max(0,(L&&L.height?L.bottom:C.bottom)-C.bottom);return Math.max(140,Math.min(base,Math.floor(atlas.clientHeight-above-below-6)))}
// Relay overlay (release 142, Atlas button): the relays you have answered as bright nodes joined to answered neighbours
// within two sections. Release 559: violet triangles mark only explored crossings that really hold a relay still waiting
// (no longer every cell of the pattern, which read as relays that were not there).
let relayOverlay=false;
// Atlas layers (release 155): the buttons under the Atlas switch each kind of marking on or off. The choice is a
// per-device convenience kept in localStorage.
// Release 209/213 (Tim): Wayglasses have a layer of their own, so everything else can be hidden; Places are towns,
// crossings and the other sites worth finding; "Waypoint & death" is the manual waypoint and the last death.
const ATLAS_LAYERS=[[ATLAS_PENTAGONS.layer,ATLAS_PENTAGONS.label]/* 2026-11-28 (Tim): the Pentagons found, by whether each is complete (atlas-view.ts knownPentagons); first, beside Relays */,["wayglasses","Wayglasses"],["sites","Places"],["signals","Signals"],["objectives","Objectives"],["waypoints","Waypoint & death"],["regions","Regions"]],ATLAS_LAYER_KEY="corridor-atlas-layers";
const atlasLayers=(()=>{const all=Object.fromEntries(ATLAS_LAYERS.map(([k])=>[k,true]));try{return{...all,...JSON.parse(localStorage.getItem(ATLAS_LAYER_KEY)||"{}")}}catch{return all}})();
// Release 213 (Tim): supply caches and shelters are no longer marked on the Atlas.
const CROSSING_KINDS=new Set(["dungeon","arenaEntrance"]),UNMARKED_SITES=new Set(["supplyCache","shack"]);
function siteLayerOn(kind){return kind==="checkpoint"?atlasLayers.wayglasses:UNMARKED_SITES.has(kind)?false:atlasLayers.sites}
function renderAtlasLayerButtons(){
  const row=$("#mapLayers");if(!row)return;row.replaceChildren();
  const save_=()=>{try{localStorage.setItem(ATLAS_LAYER_KEY,JSON.stringify(atlasLayers))}catch{}renderAtlasLayerButtons();drawMap()};
  for(const[k,label]of ATLAS_LAYERS){const b=uiButton(label,()=>{atlasLayers[k]=!atlasLayers[k];save_()});b.setAttribute("aria-pressed",String(atlasLayers[k]));row.append(b)}
  const allOn=ATLAS_LAYERS.every(([k])=>atlasLayers[k]),all=uiButton(allOn?"All off":"All on",()=>{for(const[k]of ATLAS_LAYERS)atlasLayers[k]=!allOn;save_()});row.append(all);
  const land=uiButton("Territory",()=>{setTerritoryOverlay(!territoryOverlay);renderAtlasLayerButtons();drawMap()});land.id="mapTerritory";land.title="Show your settled territory";land.setAttribute("aria-pressed",String(territoryOverlay));row.append(land); // MOUTH v4: its own toggle, off by default, not under All on/off
}
// 2026-11-28 (Tim): each Pentagon found is drawn over the ground it stands on, a five-sided shape at its real footprint (atlas-view.ts
// pentagonCorners), never smaller than ATLAS_PENTAGONS.minRadius: an amber outline while unfinished, a jade fill (the land still
// showing) once its Tesseract is earned. From the save's records only (knownPentagons), under the pins and the Wayfarer.
// The list is read once each time the Atlas opens (a Pentagon is never found or completed with the Atlas open), not on every pan.
const atlasPentCorners=[];let atlasPentCache={save:null,at:NaN,list:[]};
function atlasPentagonList(){if(atlasPentCache.save!==save||atlasPentCache.at!==atlasOpenedAt)atlasPentCache={save,at:atlasOpenedAt,list:knownPentagons(save)};return atlasPentCache.list}
function drawAtlasPentagons(w,h,cell){
  if(!atlasLayers[ATLAS_PENTAGONS.layer])return;const list=atlasPentagonList();if(!list.length)return;
  mctx.save();mctx.lineJoin="round";
  for(const q of list){const x=w/2+(q.cx-mapView.x)*cell+mapView.panX,y=h/2+(q.cy-mapView.y)*cell+mapView.panY,P=pentagonCorners(x,y,cell,atlasPentCorners),r=Math.abs(P[1]-y)+4;
    if(x<-r||y<-r||x>w+r||y>h+r)continue;const S=q.complete?ATLAS_PENTAGONS.done:ATLAS_PENTAGONS.open;
    drawAtlasPentagonShape(mctx,P,S)}
  mctx.restore();
}
// MOUTH v4 (Tim, 2026-12-18: "I don't wanna see the ring... maybe there could be a toggleable display on the map... to see how
// large the territory is"): the Territory button at the end of the layer row (not one of the layers All on/off sets), off by default and kept per device, shades the settled ring
// around each anchor the next Mouth is placed from (far-array.ts mouthTerritory) and captions its radius. Off, nothing is
// measured or drawn. Measured once each time the Atlas opens (explored ground does not change with the Atlas open).
const ATLAS_TERRITORY_KEY="corridor-atlas-territory";
let territoryOverlay=(()=>{try{return localStorage.getItem(ATLAS_TERRITORY_KEY)==="1"}catch{return false}})(),atlasTerritoryCache={save:null,at:NaN,t:null};
function atlasTerritory(){if(atlasTerritoryCache.save!==save||atlasTerritoryCache.at!==atlasOpenedAt)atlasTerritoryCache={save,at:atlasOpenedAt,t:mouthTerritory(save)};return atlasTerritoryCache.t}
function drawAtlasTerritory(w,h,cell){
  if(!territoryOverlay)return;const t=atlasTerritory();
  mctx.save();mctx.textAlign="center";mctx.font="bold 11px system-ui, sans-serif";
  for(const a of t.anchors){if(!a.host)continue;const x=w/2+(a.rx-mapView.x)*cell+mapView.panX,y=h/2+(a.ry-mapView.y)*cell+mapView.panY,R=Math.max(3,(a.r||0)*cell);
    if(x+R<0||y+R<0||x-R>w||y-R>h)continue;
    mctx.beginPath();mctx.arc(x,y,R,0,Math.PI*2);mctx.fillStyle=ATLAS_TERRITORY.fill;mctx.fill();
    mctx.setLineDash([6,4]);mctx.lineWidth=2;mctx.strokeStyle=ATLAS_TERRITORY.line;mctx.stroke();mctx.setLineDash([]);
    mctx.beginPath();mctx.arc(x,y,3.5,0,Math.PI*2);mctx.fillStyle=ATLAS_TERRITORY.line;mctx.fill();
    const text=territoryCaption(a),ty=Math.max(14,Math.min(h-24,y-R-6));mctx.lineWidth=3;mctx.strokeStyle="rgba(9,16,24,.9)";mctx.strokeText(text,Math.max(60,Math.min(w-60,x)),ty);mctx.fillStyle=ATLAS_TERRITORY.text;mctx.fillText(text,Math.max(60,Math.min(w-60,x)),ty)}
  mctx.restore();
}
const ATLAS_TERRITORY={fill:"rgba(240,192,112,.10)",line:"rgba(240,192,112,.85)",text:"#f6dca6"};
function setTerritoryOverlay(on){territoryOverlay=!!on;try{localStorage.setItem(ATLAS_TERRITORY_KEY,territoryOverlay?"1":"0")}catch{}}
function drawRelayOverlay(w,h,cell,cols,rows){
  const at=(rx,ry)=>({x:w/2+(rx-mapView.x)*cell+mapView.panX,y:h/2+(ry-mapView.y)*cell+mapView.panY}),answered=[];
  for(const[id,n]of Object.entries(save.relayNetwork?.nodes||{})){const c=crossingSection(id);if(c)answered.push({...c,choice:n.choice})}
  mctx.save();
  const known=knownRelaySections(save); // release 559: only explored crossings that really hold a relay
  for(let j=-rows;j<=rows;j++)for(let i=-cols;i<=cols;i++){const rx=mapView.x+i,ry=mapView.y+j;if(known.get(`${rx},${ry}`)!=="dormant")continue;const p=at(rx,ry),r=Math.max(2.5,cell*.09);drawRelayWaiting(mctx,p.x,p.y,r)}
  mctx.lineWidth=Math.max(1.5,cell*.04);
  // Each answered relay links to its (at most) two nearest answered neighbours within two sections: chains, not webs.
  const links=new Set();for(const p of answered){const near2=answered.filter(q=>q!==p&&Math.max(Math.abs(p.rx-q.rx),Math.abs(p.ry-q.ry))<=2).sort((a,b)=>Math.hypot(a.rx-p.rx,a.ry-p.ry)-Math.hypot(b.rx-p.rx,b.ry-p.ry)).slice(0,2);for(const q of near2)links.add([p,q].sort((a,b)=>a.rx-b.rx||a.ry-b.ry).map(n=>`${n.rx},${n.ry},${n.choice}`).join("|"))}
  for(const l of links){const[p,q]=l.split("|").map(t=>{const[rx,ry,choice]=t.split(",");return{rx:+rx,ry:+ry,choice}}),A=at(p.rx,p.ry),B=at(q.rx,q.ry);mctx.strokeStyle=p.choice==="sever"&&q.choice==="sever"?RELAY_MARKS.severedLink:RELAY_MARKS.link;mctx.beginPath();mctx.moveTo(A.x,A.y);mctx.lineTo(B.x,B.y);mctx.stroke()}
  for(const n of answered){const p=at(n.rx,n.ry),r=Math.max(3,cell*.1);drawRelayNode(mctx,p.x,p.y,r,n.choice)}
  mctx.fillStyle="#cdb8ff";mctx.font="11px monospace";mctx.fillText(`Relays · ${[...known.values()].filter(v=>v==="dormant").length} waiting · ${answered.length} answered · ${relayRuleAt(save.seed,mapView.x,mapView.y)}`,10,16);
  mctx.restore();
}
function drawMap() {
  if(mapMode==="dungeon"&&game.area==="dungeon"){drawDungeonMap();drawDungeonDeathMarker();return}
  // Release 205: held sideways on a short screen, the map takes the left of the whole screen.
  const wide = matchMedia?.("(orientation: landscape) and (max-height: 540px)")?.matches && atlas.open,
    d = Math.min(devicePixelRatio, 2),
    w = wide ? Math.max(220, atlas.clientWidth - 300) : Math.min(innerWidth * 0.9, 680),
    h = wide ? Math.max(160, atlas.clientHeight - 20) : atlasMapHeight();
  mapCanvas.width = w * d;
  mapCanvas.height = h * d;
  mapCanvas.style.width = w + "px";
  mapCanvas.style.height = h + "px";
  mctx.setTransform(d, 0, 0, d, 0, 0);
  mctx.imageSmoothingEnabled = false;
  mctx.fillStyle = "#091018";
  mctx.fillRect(0, 0, w, h);
  if(mapView.overview){drawAtlasOverview(w,h,d);return} // Atlas pages: one zoom step past the widest world view
  const signals=wayfindingCues(save.seed,game.rx,game.ry,save.worldGeneration,save,game.area==="overworld"?game.map:null),signalBySection=new Map(signals.map(q=>[`${q.targetRx},${q.targetRy}`,q])),cell = sectionPixels(mapView.zoom),
    cols = Math.ceil(w / (2 * cell)) + 1,
    rows = Math.ceil(h / (2 * cell)) + 1;
  if(worldView(mapView.zoom)){drawAtlasWorld(w,h,cell,signals);return} // release 205
  // Release 153: the compass target gets a gold frame and unfinished challenges a dashed violet one.
  const openSections=atlasLayers.objectives?openChallengeSections():new Map(),compassTarget=atlasLayers.objectives?navigationTargets().guidance:null,targetKey=compassTarget?.area==="overworld"&&!atlasTargetZone(compassTarget)?`${compassTarget.rx},${compassTarget.ry}`:null; // a rumour's area, not its section (drawAtlasPins)
  for (let j = -rows; j <= rows; j++)
    for (let i = -cols; i <= cols; i++) {
      const rx = mapView.x + i,
        ry = mapView.y + j,
        key = `${rx},${ry}`,
        x = w / 2 + i * cell - cell / 2 + mapView.panX,
        y = h / 2 + j * cell - cell / 2 + mapView.panY,
        seen = !!save.explored[key],sighted=!seen&&!!save.towerSight?.[key]/* tall towers: charted from a lookout */,signal=atlasLayers.signals?signalBySection.get(key):null,
        frontier =
          !seen &&
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([a, b]) => save.explored[`${rx + a},${ry + b}`]);
      if (sighted) { mctx.fillStyle = landscapeAtlasColor(biomeFor(save.seed, rx, ry)) || "#51464a"; mctx.globalAlpha = .55; mctx.fillRect(x + 2, y + 2, cell - 4, cell - 4); mctx.globalAlpha = 1; drawSectionFrame(mctx, "charted", x, y, cell); if (mapView.zoom >= 1.35) { mctx.fillStyle = "#e6dcc0"; mctx.font = `${Math.max(8, 8 * mapView.zoom)}px monospace`; mctx.fillText("CHARTED", x + 5, y + cell - 7); } continue; } // tall towers: a section a lookout charted, its ground as the land lies, not yet walked
      if (!seen && !frontier && !signal && key !== targetKey) continue;
      const record = save.atlas?.[key], terrain = record?.terrain || (rx===game.rx&&ry===game.ry?game.map.dominant:"ash");
      const landscape = record?.landscape || (rx===game.rx&&ry===game.ry?game.map.landscape?.biome:null);
      mctx.fillStyle = seen
        ? record?.color || landscapeAtlasColor(landscape) || { ash: "#51464a", glass: "#315b62", ember: "#794735" }[
            terrain
          ]
        : signal ? "#241f31" : "#202833";
      mctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      mctx.strokeStyle = frontier ? "#596675" : "#9eb9b2";
      mctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
      if (seen) {
        const detailed=(rx===game.rx&&ry===game.ry)||(mapView.selected?.rx===rx&&mapView.selected?.ry===ry),sites=record?.sites||[],compact=[...new Map(sites.map(s=>[s.kind,s])).values()];
        // Release 213: a town (hamlet) in the section is marked like a site, under Places.
        const town=atlasLayers.sites&&((rx===0&&ry===0)||(record?.hamletVersion&&(hamletStands(save.seed,rx,ry,record.landscapeVersion||0)||legacyMouthHamlet(save,rx,ry)||townAt(save,rx,ry))))?{kind:"town",name:rx===0&&ry===0?"Ember Refuge":hamletIdentity(save.seed,rx,ry).name,x:16,y:16}:null;
        const displaySites=[...(town?[town]:[]),...(detailed?sites:compact).filter(s=>siteLayerOn(s.kind))],labelSites=[];
        for (const [n,site] of displaySites.entries()) {
          const sx = detailed?x + Math.max(0.1, Math.min(0.9, (site.x + .5) / 32)) * cell:x+cell*(.32+(n%3)*.18),
            sy = detailed?y + Math.max(0.1, Math.min(0.9, (site.y + .5) / 32)) * cell:y+cell*(.42+Math.floor(n/3)*.2);
          { const unlit = site.kind === "checkpoint" && !save.checkpoints?.[key]; if (unlit) { mctx.save(); mctx.globalAlpha = .45; } drawAtlasSite(atlasSiteKind(site), sx, sy, Math.max(3, Math.min(9, cell * .095))); if (unlit) mctx.restore(); } // the Wayglass repair: a Wayglass not lit yet is drawn faint
          if (detailed && mapView.zoom >= 2.2) labelSites.push({name:site.name,x:sx,y:sy});
        }
        if(labelSites.length)drawAtlasLabels(labelSites,{left:x+2,top:y+2,right:x+cell-2,bottom:y+cell-2},Math.max(8,5*mapView.zoom));
        mctx.fillStyle = "#d7dedb";
        mctx.font = `${Math.max(8, 10 * mapView.zoom)}px monospace`;
        mctx.fillText(`${rx},${ry}`, x + 5, y + 14);
      }
      if(signal&&!seen){mctx.save();mctx.globalAlpha=.9;mctx.translate(x+cell/2,y+cell/2);drawWaymarkIcon(mctx,signal.signalKind,Math.max(18,cell*.72));mctx.restore();if(mapView.zoom>=1.35){mctx.fillStyle="#cfc5de";mctx.font=`${Math.max(8,8*mapView.zoom)}px monospace`;mctx.fillText("UNRESOLVED SIGNAL",x+5,y+cell-7)}}
      if (rx === game.rx && ry === game.ry) drawYouMark(mctx, x + cell / 2, y + cell / 2);
      if (atlasLayers.waypoints && save.manualWaypoint?.rx === rx && save.manualWaypoint?.ry === ry) drawSectionFrame(mctx, "waypoint", x, y, cell);
      if(atlasLayers.waypoints&&seen&&save.lastDeath?.rx===rx&&save.lastDeath?.ry===ry)drawDeathGlyph(mctx,x+cell-13,y+13,Math.max(5,cell*.1),save.lastDeath.valid===false);
      if(openSections.has(key))drawSectionFrame(mctx,"openChallenge",x,y,cell);
      if(key===targetKey)drawSectionFrame(mctx,"compassTarget",x,y,cell);
    }
  drawAtlasTerritory(w,h,cell);
  drawAtlasPentagons(w,h,cell);
  if(relayOverlay)drawRelayOverlay(w,h,cell,cols,rows);
  drawLinkedDungeons(w,h,cell);
  drawStormAtlas(mctx,save,w,h,cell,mapView,performance.now()); // the Stormwheel's storm cloud over its claim and round it (stormwheel-render.ts)
  drawBloodAtlas(mctx,save,w,h,cell,mapView,performance.now()); // the Blood Bus's red haze over its section, a fainter one over the water it reddened (blood-bus-render.ts)
  drawAtlasPageGrid(w,h,cell); // Atlas pages: the page edges and the open page's name
  {const id=readingAt(mapView.x,mapView.y);if(atlasLayers.regions&&readingKnown(save,id)){mctx.font="bold 13px system-ui, sans-serif";mctx.textAlign="left";mctx.lineWidth=3;mctx.strokeStyle="#091018";mctx.strokeText(READINGS[id].name,10,22);mctx.fillStyle="#f0d58a";mctx.fillText(READINGS[id].name,10,22);mctx.font="11px monospace"}} // release 205: where you are looking
  drawAtlasPins(w,h,cell);
  mctx.fillStyle = "#dce7e2"; mctx.font = "11px monospace";
  mctx.fillText(
    `Center ${mapView.x},${mapView.y} · ${Object.keys(save.explored).length} sections explored · ${signals.length} unresolved signals`,
    10,
    h - 10,
  );
}
// Release 205: the world view. Every explored section is one pixel of a cached image (rebuilt when more of the world is
// explored or a region is heard), drawn scaled; regions you have heard are tinted and named; markers keep a fixed size.
const READING_TINT={longCampaign:"#c8743a",riverThatRemembers:"#3aa0c8",transparentEye:"#8ad06a",yellowCity:"#e0c040",pathAlone:"#a0a0b8",threeBrothers:"#c05a8a",bookOfImages:"#d8a060",underTheFloor:"#6a5ac0",secondCampaign:"#b05a3a",dreamlands:"#9a6fe0"};
let atlasWorldCache=null;
// Release 559 (Tim: "I want to see the world that I actually am exploring not like some fake picture"): a section's own
// colour (atlas-colors.ts, recorded on each visit) is what the Atlas draws; a heard Reading only tints it lightly. Sections
// explored before 559 have none yet: while the Atlas is open they are coloured from their pinned map, nearest the view
// first, one per frame (about 40 ms each on a desktop), and the world image is redrawn as they come in.
const ATLAS_READING_TINT={coloured:.14,plain:.38},ATLAS_BACKFILL={redrawEvery:8};
let atlasColoured=0,atlasBackfilling=false;
function atlasBackfill(){
  if(atlasBackfilling)return;atlasBackfilling=true;let done=0;
  const step=()=>{
    if(!atlas.open){atlasBackfilling=false;if(done)drawMap();return}
    let best=null,bd=Infinity;for(const key of Object.keys(save.explored||{})){const rec=save.atlas?.[key];if(!rec||rec.color)continue;const[rx,ry]=key.split(",").map(Number);if(!Number.isFinite(rx)||!Number.isFinite(ry))continue;const d=Math.abs(rx-mapView.x)+Math.abs(ry-mapView.y);if(d<bd){bd=d;best=[rx,ry,rec]}}
    if(!best){atlasBackfilling=false;if(done)drawMap();return}
    try{best[2].color=sectionAtlasColor(walkerCrossingMap(save,best[0],best[1]))||"#51464a"}catch(error){best[2].color="#51464a";console.warn("Atlas colour failed",error)}
    atlasColoured++;done++;if(done%ATLAS_BACKFILL.redrawEvery===0)drawMap();requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function atlasRgb(c){const h=String(c||"#51464a").replace("#",""),f=h.length===3?h.split("").map(x=>x+x).join(""):h,n=parseInt(f,16);return[(n>>16)&255,(n>>8)&255,n&255]}
// Release 573: a named land region is labelled once `min` of its sections are explored; readings outrank it (`weight`).
const ATLAS_REGION_NAMES={min:3,weight:.5};
function atlasWorldImage(){
  const list=exploredSections(save),key=`${save.seed}:${list.length}:${atlasColoured}:${Object.keys(save.consequences?.dungeons||{}).length}:${Object.keys(save.relayNetwork?.nodes||{}).length}:${Object.keys(save.lore?.entered||{}).join()}:${atlasLayers.regions}:${relayOverlay}`; // seed: another journey never reuses this image
  if(atlasWorldCache?.key===key)return atlasWorldCache;
  const b=boundsOf(list);if(!b)return null;
  const W=b.maxX-b.minX+1,H=b.maxY-b.minY+1,c=document.createElement("canvas");c.width=W;c.height=H;
  const g=c.getContext("2d"),img=g.createImageData(W,H),groups=new Map(),lands=new Map(),crossings=[];
  for(const[rx,ry]of list){const rec=save.atlas?.[`${rx},${ry}`],base=atlasRgb(rec?.color||landscapeAtlasColor(rec?.landscape)||{ash:"#51464a",glass:"#315b62",ember:"#794735"}[rec?.terrain||"ash"]),id=readingAt(rx,ry),known=atlasLayers.regions&&readingKnown(save,id),tint=known?atlasRgb(READING_TINT[id]):null,i=((ry-b.minY)*W+(rx-b.minX))*4;
    const tw=rec?.color?ATLAS_READING_TINT.coloured:ATLAS_READING_TINT.plain;for(let k=0;k<3;k++)img.data[i+k]=tint?Math.round(base[k]*(1-tw)+tint[k]*tw):base[k];img.data[i+3]=255;
    if(known){const q=groups.get(id)||{x:0,y:0,n:0};q.x+=rx;q.y+=ry;q.n++;groups.set(id,q)}
    if(atlasLayers.regions&&rec?.landscapeVersion>=4&&Math.hypot(rx+.5,ry+.5)>=REGIONS.heartland){const r=sectionRegion(save.seed,rx,ry,rec.landscapeVersion),q=lands.get(r.id)||{x:0,y:0,n:0,r};q.x+=rx;q.y+=ry;q.n++;lands.set(r.id,q)} // release 573: the land's own regions, named
    for(const s of rec?.sites||[])if(CROSSING_KINDS.has(s.kind)){crossings.push([rx,ry]);break}}
  g.putImageData(img,0,0);
  atlasWorldCache={key,canvas:c,bounds:b,places:atlasPlaces(save),crossings,relays:relayOverlay?atlasRelayImage(list,b):null,labels:[...groups.entries()].map(([id,q])=>({name:READINGS[id].name,rx:q.x/q.n,ry:q.y/q.n,n:q.n})).concat([...lands.values()].filter(q=>q.n>=ATLAS_REGION_NAMES.min).map(q=>({name:regionName(save.seed,q.r).replace(/^the /,"The "),rx:q.x/q.n,ry:q.y/q.n,n:q.n*ATLAS_REGION_NAMES.weight,land:true})))};
  return atlasWorldCache;
}
// Release 209 (Tim): the relay pattern stays visible zoomed out. Release 559 (Tim: "if there's no relays in the area, then
// it shouldn't show up on the map as a relay, because it's confusing"): only explored sections whose crossing really holds
// an unanswered relay are violet (relay-network.ts knownRelaySections); answered relays are drawn on top as before.
function atlasRelayImage(list,b){
  const M=1,W=b.maxX-b.minX+1+2*M,H=b.maxY-b.minY+1+2*M,c=document.createElement("canvas");c.width=W;c.height=H;
  const g=c.getContext("2d"),img=g.createImageData(W,H),done=new Set();
  for(const[k,state]of knownRelaySections(save)){if(state!=="dormant"||done.has(k))continue;done.add(k);const[rx,ry]=k.split(",").map(Number);if(rx<b.minX||rx>b.maxX||ry<b.minY||ry>b.maxY)continue;const i=((ry-b.minY+M)*W+(rx-b.minX+M))*4;img.data[i]=190;img.data[i+1]=150;img.data[i+2]=255;img.data[i+3]=235}
  g.putImageData(img,0,0);return{canvas:c,minX:b.minX-M,minY:b.minY-M,count:done.size};
}
// Release 217 (Tim): the two mouths of a linked dungeon, joined by a dashed green line with green rings, so they read
// as one crossing and never as a relay (violet) or an ordinary crossing (orange). Shown under Places.
function drawLinkedDungeons(w,h,cell){
  if(!atlasLayers.sites)return;const links=linksKnown(save);if(!links.length)return;
  const at=(rx,ry)=>[w/2+(rx-mapView.x)*cell+mapView.panX,h/2+(ry-mapView.y)*cell+mapView.panY],r=Math.max(6,Math.min(14,cell*.32));
  for(const l of links){const[ax,ay]=at(l.a.rx,l.a.ry),[bx,by]=at(l.b.rx,l.b.ry);drawLinkedPair(mctx,ax,ay,bx,by,r)} // atlas-view.ts, as the Map key draws it
}
// Release 223 (Tim): the waypoint and the quest marker stay on the Atlas at every zoom, at a fixed size, on top of
// everything. Off the map's edge, an arrow at the edge points to each with its distance in sections, so zooming out to
// find the quest marker always finds it.
// 2026-11-26 (Tim: "show a rumour as an area, a region of sections where it will be found"): a compass target with a hint zone
// (a rumour, a thread's home) is drawn on the Atlas as the zone's sections (atlas-view.ts zoneSections: where the compass turns
// warm), its size the zone's radius (leads.ts rumourZone, by the rumour's difficulty), outlined in the compass target's gold.
const atlasTargetZone=(g)=>g?.area==="overworld"&&g.zone&&Number.isFinite(g.zone.rx)&&Number.isFinite(g.zone.ry)?g.zone:null;
let atlasZoneCache={key:null,set:null,list:null};
function drawAtlasZone(w,h,cell,zone){
  const key=`${zone.rx},${zone.ry},${zone.r}`;if(atlasZoneCache.key!==key){const list=zoneSections(zone);atlasZoneCache={key,list,set:new Set(list.map(q=>`${q.rx},${q.ry}`))}}
  const{list,set}=atlasZoneCache,x0=w/2-cell/2+mapView.panX,y0=h/2-cell/2+mapView.panY;
  mctx.save();mctx.fillStyle=ATLAS_ZONE.fill;
  for(const q of list){const x=x0+(q.rx-mapView.x)*cell,y=y0+(q.ry-mapView.y)*cell;if(x>w||y>h||x+cell<0||y+cell<0)continue;mctx.fillRect(x,y,cell,cell)}
  mctx.strokeStyle=ATLAS_ZONE.line;mctx.lineWidth=ATLAS_ZONE.width;mctx.setLineDash(ATLAS_ZONE.dash);mctx.beginPath();
  for(const q of list){const x=x0+(q.rx-mapView.x)*cell,y=y0+(q.ry-mapView.y)*cell;if(x>w||y>h||x+cell<0||y+cell<0)continue; // the outline: each edge with no zone section beyond it
    if(!set.has(`${q.rx},${q.ry-1}`)){mctx.moveTo(x,y);mctx.lineTo(x+cell,y)}if(!set.has(`${q.rx},${q.ry+1}`)){mctx.moveTo(x,y+cell);mctx.lineTo(x+cell,y+cell)}
    if(!set.has(`${q.rx-1},${q.ry}`)){mctx.moveTo(x,y);mctx.lineTo(x,y+cell)}if(!set.has(`${q.rx+1},${q.ry}`)){mctx.moveTo(x+cell,y);mctx.lineTo(x+cell,y+cell)}}
  mctx.stroke();mctx.restore();
}
function drawAtlasPins(w,h,cell){
  const at=(rx,ry)=>[w/2+(rx-mapView.x)*cell+mapView.panX,h/2+(ry-mapView.y)*cell+mapView.panY],pins=[];
  const t=navigationTargets();
  { // Release 551 (surveyor.ts): with Corwin's twelve links, the crossings they lay in join into a brass chain on the Atlas, running on to his statue.
    const chain=surveyorChainPath(save); if(chain.length>1){drawSurveyorChain(mctx,chain.map(q=>at(q.rx,q.ry)));const st=chain.at(-1);pins.push({kind:"statue",rx:st.rx,ry:st.ry,color:ATLAS_PIN_COLORS.statue,label:"Abel Corwin's statue",mark:true})}}
  for(const m of save.mapMarks||[])pins.push({kind:"mark",rx:m.rx,ry:m.ry,color:MAP_MARKS.colors[m.color],label:`${MAP_MARKS.names[m.color]} mark`,mark:true}); // release 355: drawn under the waypoint and the quest
  {const r=rescueGuidance(save.mounts?.hatchling);if(r)pins.push({kind:"hatchling",rx:r.rx,ry:r.ry,color:ATLAS_PIN_COLORS.hatchling,label:r.name,mark:true})} // the hatchling's rescue (hatchling.ts): a Triceratops-yellow flag
  {const c=crownSlingCrown(save);if(c)pins.push({kind:"crown",rx:c.rx,ry:c.ry,color:ATLAS_PIN_COLORS.crown,label:"Nearest crown"})} // the Crown Sling's nearest crown after a blown landing (atlas-view.ts crownSlingCrown; none before that release)
  for(const q of activeSeedHunts(save))pins.push({kind:"seedHunt",rx:q.rx,ry:q.ry,color:TALL_TOWERS.seedHunt.marker,inner:SEEDS[q.kind]?.color||"#ffffff",label:`Seed hunt: ${SEEDS[q.kind]?.name||"a seed"}`,seed:true}); // tall towers: each live seed hunt, a glinting seed-shaped marker
  // 2026-11-26 (Tim: "nothing should be pointed at or pinned unless the player chose it or it belongs to a quest the player accepted"):
  // release 674's automatic pins for the nearest unexplored skyway (blue), great tree (green) and Starfield crossing (violet) are gone.
  {const lair=game.stalkerLairPin?.();if(lair)pins.push({kind:"stalker",rx:lair.rx,ry:lair.ry,color:ATLAS_PIN_COLORS.stalker,label:"The Stalker"})} // release 699: where the Stalker is, while it hunts
  for(const r of retreatsUnderWay(save))pins.push({kind:"retreat",rx:r.rx,ry:r.ry,color:ATLAS_PIN_COLORS.retreat,label:`${WORLD_BEASTS[r.id].name}, retreating`}); // release 605: a retreat can be followed on the Atlas
  if(save.manualWaypoint&&Number.isInteger(save.manualWaypoint.rx))pins.push({kind:"waypoint",rx:save.manualWaypoint.rx,ry:save.manualWaypoint.ry,color:ATLAS_PIN_COLORS.waypoint,label:save.manualWaypoint.label||"Waypoint"});
  const zone=atlasTargetZone(t.guidance);if(zone){drawAtlasZone(w,h,cell,zone);pins.push({kind:"compassTarget",rx:zone.rx,ry:zone.ry,color:ATLAS_FRAMES.compassTarget,label:t.guidance.name||"Rumour",zone:true})} // a rumour: its area, never its section (off the map: the arrow points at the area)
  else if(t.guidance?.area==="overworld"&&!(save.manualWaypoint&&t.guidance.rx===save.manualWaypoint.rx&&t.guidance.ry===save.manualWaypoint.ry))pins.push({kind:"compassTarget",rx:t.guidance.rx,ry:t.guidance.ry,color:ATLAS_FRAMES.compassTarget,label:t.guidance.name||"Quest"});
  const S=ATLAS_PIN.size,E=ATLAS_PIN.edge;
  for(const p of pins){
    const[x,y]=at(p.rx,p.ry);mctx.save();mctx.lineJoin="round";
    if(x>=E&&y>=E&&x<=w-E&&y<=h-E){ // on the map: a pin standing on its section
      if(p.zone){mctx.restore();continue} // a rumour's area is drawn instead (drawAtlasZone)
      drawAtlasPin(mctx,x,y,p,S); // atlas-view.ts: a flag (a map mark, the hatchling, the statue), a seed (a seed hunt) or a round-headed pin, as the Map key draws them
    }else{ // off the map: an arrow at the edge, pointing to it, with how far it is
      const cx=w/2,cy=h/2,dx=x-cx,dy=y-cy,k=Math.min((w/2-E)/Math.abs(dx||1e-6),(h/2-E)/Math.abs(dy||1e-6)),ex=cx+dx*k,ey=cy+dy*k,a=Math.atan2(dy,dx);
      mctx.translate(ex,ey);mctx.rotate(a);drawAtlasEdgeArrow(mctx,p.color,S);mctx.rotate(-a);
      const far=Math.max(Math.abs(p.rx-Math.round(mapView.x)),Math.abs(p.ry-Math.round(mapView.y))),txt=`${far}`;
      mctx.font="bold 11px monospace";mctx.textAlign="center";mctx.lineWidth=3;mctx.strokeStyle="#091018";const ty=ey>h/2?-S*1.6:S*2.2;mctx.strokeText(txt,0,ty);mctx.fillStyle=p.color;mctx.fillText(txt,0,ty);mctx.textAlign="left";
    }
    mctx.restore();
  }
}
function drawAtlasWorld(w,h,cell,signals){
  const at=(rx,ry)=>[w/2+(rx-mapView.x)*cell+mapView.panX,h/2+(ry-mapView.y)*cell+mapView.panY],world=atlasWorldImage();
  // With Relays on, the land dims so the relay pattern reads as one shape.
  if(world){const[x,y]=at(world.bounds.minX-.5,world.bounds.minY-.5);mctx.imageSmoothingEnabled=false;mctx.save();mctx.globalAlpha=relayOverlay?.28:1;mctx.drawImage(world.canvas,x,y,world.canvas.width*cell,world.canvas.height*cell);mctx.restore()}
  if(world&&relayOverlay&&world.relays){const R=world.relays,[x,y]=at(R.minX-.5,R.minY-.5);mctx.save();mctx.globalAlpha=1;mctx.drawImage(R.canvas,x,y,R.canvas.width*cell,R.canvas.height*cell);mctx.restore();
    // Answered relays and their links on top, at a fixed size.
    const answered=[];for(const[id,n]of Object.entries(save.relayNetwork?.nodes||{})){const s=crossingSection(id);if(s)answered.push({...s,choice:n.choice})}
    mctx.lineWidth=2;for(const p of answered)for(const q of answered.filter(q=>q!==p&&Math.max(Math.abs(p.rx-q.rx),Math.abs(p.ry-q.ry))<=2).sort((a,b)=>Math.hypot(a.rx-p.rx,a.ry-p.ry)-Math.hypot(b.rx-p.rx,b.ry-p.ry)).slice(0,2)){const[ax,ay]=at(p.rx,p.ry),[bx,by]=at(q.rx,q.ry);mctx.strokeStyle=p.choice==="sever"&&q.choice==="sever"?RELAY_MARKS.severedLink:"#7fe7ffcc";mctx.beginPath();mctx.moveTo(ax,ay);mctx.lineTo(bx,by);mctx.stroke()}
    for(const n of answered){const[px,py]=at(n.rx,n.ry);drawRelayNode(mctx,px,py,3.5,n.choice,false)}
    mctx.fillStyle="#cdb8ff";mctx.font="11px monospace";mctx.fillText(`Relays · ${world.relays?.count||0} waiting · ${answered.length} answered`,10,16)}
  // Fixed-size markers: Wayglasses and towns once there is room, signals, the waypoint, the compass target, the last death, you.
  const dot=(rx,ry,r,fill,stroke)=>{const[x,y]=at(rx,ry);if(x<-20||y<-20||x>w+20||y>h+20)return;drawAtlasDot(mctx,x,y,r,fill,stroke)};
  if(world&&cell>=3)for(const g of world.places)for(const p of g.places){if((p.kind==="hamlet"||p.kind==="refuge")&&atlasLayers.sites)dot(p.rx,p.ry,4,ATLAS_DOTS.town);else if(p.kind==="architecturalDistrict"&&atlasLayers.sites)dot(p.rx,p.ry,4,ATLAS_DOTS.district)}
  if(world&&atlasLayers.sites)for(const[rx,ry]of world.crossings){const[x,y]=at(rx,ry);if(x<-8||y<-8||x>w+8||y>h+8)continue;drawWorldCrossing(mctx,x,y,Math.max(4.5,Math.min(7,cell*.45)))} // crossings, glass kilns and arenas
  // The Wayglass repair (2026-12-28, Tim: "I'm not able to see them"): Wayglasses are drawn however far out the view is (towns
  // and districts still wait for room), each lit one (save.checkpoints, Crown Rests too) a cyan dot and one not lit yet a hollow
  // cyan ring. Before, none was drawn below 3 pixels a section (a journey hundreds of sections across opened with no Wayglass on
  // it), and lit and unlit looked the same. Drawn over the crossings' triangles, which zoomed out cover a section's
  // neighbours.
  if(world&&atlasLayers.wayglasses){const lit=save.checkpoints||{},r=cell>=3?4:3,town=atlasLayers.sites&&cell>=3;
    for(const g of world.places)for(const p of g.places)if(p.kind==="checkpoint"&&!lit[`${p.rx},${p.ry}`])dot(p.rx,p.ry,r-.5,null,ATLAS_DOTS.wayglass);
    for(const c of Object.values(lit))if(Number.isFinite(c?.rx)&&Number.isFinite(c?.ry)&&!(town&&c.rx===0&&c.ry===0))dot(c.rx,c.ry,r,ATLAS_DOTS.wayglass)}
  drawLinkedDungeons(w,h,cell);
  if(atlasLayers.signals)for(const s of signals)dot(s.targetRx,s.targetRy,2.5,ATLAS_DOTS.signal);
  if(atlasLayers.waypoints&&save.lastDeath){const[x,y]=at(save.lastDeath.rx,save.lastDeath.ry);drawDeathGlyph(mctx,x,y,5,save.lastDeath.valid===false)}
  drawAtlasTerritory(w,h,cell);
  drawAtlasPentagons(w,h,cell); // the Pentagons found: over the small site marks (zoomed out they would hide it), under you and the pins
  if(mapView.selected)dot(mapView.selected.rx,mapView.selected.ry,5,null,ATLAS_DOTS.selected);
  {const[x,y]=at(game.rx,game.ry);drawYouMark(mctx,x,y,"world")}
  // Region names over their explored land.
  if(world&&atlasLayers.regions){mctx.textAlign="center";mctx.font=`bold ${Math.max(11,Math.min(18,cell*4))}px system-ui, sans-serif`;mctx.lineWidth=4;
    const placed=[];for(const l of [...world.labels].sort((a,b)=>b.n-a.n)){const[x,y]=at(l.rx,l.ry),tw=mctx.measureText(l.name).width,box={l:x-tw/2-4,r:x+tw/2+4,t:y-14,b:y+4};if(x<0||x>w||y<0||y>h)continue;
      const clash=(q)=>q.l<box.r&&q.r>box.l&&q.t<box.b&&q.b>box.t;for(let k=0;k<6&&placed.some(clash);k++){box.t+=16;box.b+=16}if(placed.some(clash))continue;placed.push(box); // larger regions first; others step down or are left out
      const ly=box.b-4;mctx.strokeStyle="rgba(9,16,24,.85)";mctx.strokeText(l.name,x,ly);mctx.fillStyle=l.land?"#cfe3f0":"#f0d58a";mctx.fillText(l.name,x,ly)}mctx.textAlign="left"}
  drawAtlasPageGrid(w,h,cell); // Atlas pages
  drawAtlasPins(w,h,cell);
  mctx.font="11px monospace";mctx.fillStyle="#dce7e2";
  mctx.fillText(`World view · ${Object.keys(save.explored).length} explored · − for the pages`,10,h-10);
}
// ---------------------------------------------------------------- Atlas pages (2026-12-30; atlas-view.ts ATLAS_PAGES)
// Tim: past a thousand sections the widest world view still needs panning back and forth to find Wayglasses. The world is cut
// into pages of 51 × 51 sections (folios; atlas-view.ts ATLAS_TIERS for the larger layers). In any page view the page edges are drawn and the open page is named at the top
// right; one zoom step past the widest world view (−, a pinch or the wheel at the minimum, or World when the journey no longer
// fits) shows the pages themselves: each explored page an octagon, from a cached image (atlas-view.ts pageOverviewImage) rebuilt
// only when the explored pages, the cell size or the mural change. A tap opens a page at the zoom that fits it. The page bar
// steps to the next page, back to your own, and opens the Wayglass finder (every Wayglass by page, nearest first). Nothing here
// is saved: the view is runtime only, like the rest of mapView.
let atlasMuralMod=null,atlasFade=null,atlasOv=null,atlasPageCaches=[],atlasTier=0,atlasTierAuto={key:null,tier:0},atlasOverviewCache=null,atlasMural=null,atlasMuralTried=false;

// The mural is drawn into the cached overview image, so it can afford its full detail (the device's play quality, "low" on a phone,
// dropped its roots and stitching); only Safe mode or Low quality chosen by hand ask for less.
const atlasMuralQuality=()=>settings.safeMode||settings.quality==="low"?"balanced":"full";
// Each layer has its own look (atlas-view.ts ATLAS_TIERS.looks; Tim, 2026-12-31): the 51-section pages, the only layer that
// corresponds to markers on the map, the colour mosaic (Tim, 2027-01-01: the tattoo was too jarring between the colourful map and
// the stars; it is Options → Accessibility → Atlas tattoo style now, off by default); the 153 a star mural, the world
// dissolving into a sky; the 459 a Wolfram automaton that goes on and on.
const atlasLook=()=>tierLook(atlasTier),atlasOrganic=()=>!!atlasMural&&atlasLook()!=="mosaic";
const atlasTattoo=()=>false; // the Atlas draws the colour mosaic on its first layer; the tattoo is the Cleaving Manual's alone (Tim, 2027-01-02; the Options toggle is gone, settings.atlasTattoo is ignored)
// Labels (Tim, 2026-12-31: "be able to turn off the numbers... so we can just see the mural"): the pages' compass labels, Wayglass
// counts, explored arcs and the header. Off by default, so the overview is the mural, your page and the lit waypoints; per device.
const ATLAS_MARKS_KEY="corridor-atlas-labels";let atlasMarks=(()=>{try{return localStorage.getItem(ATLAS_MARKS_KEY)==="1"}catch{return false}})();
const atlasCanvasOf=(cw,ch)=>{const c=document.createElement("canvas");c.width=cw;c.height=ch;return c};
// The waypoints the pages light (Tim, 2026-12-30): every one the Atlas already pins (drawAtlasPins' sources): the compass target
// (a rumour's area by its centre), the waypoint, map marks, seed hunts and the hatchling's rescue, each with its pin colour.
function atlasQuestPoints(){const out=[],add=(rx,ry,kind,label,color)=>{if(Number.isInteger(rx)&&Number.isInteger(ry))out.push({rx,ry,kind,label,color})},g=navigationTargets().guidance;
  if(g?.area==="overworld"){const z=atlasTargetZone(g)||g;add(z.rx,z.ry,"compassTarget",g.name||"Compass target",ATLAS_FRAMES.compassTarget)}
  if(save.manualWaypoint)add(save.manualWaypoint.rx,save.manualWaypoint.ry,"waypoint",save.manualWaypoint.label||"Waypoint",ATLAS_PIN_COLORS.waypoint);
  for(const m of save.mapMarks||[])add(m.rx,m.ry,"mark",`${MAP_MARKS.names[m.color]} mark`,MAP_MARKS.colors[m.color]);
  {const c=crownSlingCrown(save);if(c)add(c.rx,c.ry,"crown","Nearest crown",ATLAS_PIN_COLORS.crown)}
  for(const q of activeSeedHunts(save))add(q.rx,q.ry,"seedHunt",`Seed hunt: ${SEEDS[q.kind]?.name||"a seed"}`,TALL_TOWERS.seedHunt.marker);
  {const r=rescueGuidance(save.mounts?.hatchling);if(r)add(r.rx,r.ry,"hatchling",r.name,ATLAS_PIN_COLORS.hatchling)}
  return out}
// A section's region for the pages (sampled; atlas-view.ts PAGE_LANDMARKS.regionSample a page): its far realm, on far-realm ground,
// else its land region outside the heartland, else "heartland". Only the section's own pinned versions are read.
function atlasRegionOf(rx,ry,rec){if(rec?.farVersion){const f=farRealmAt(save.seed,rx,ry,rec.farVersion);if(f)return f.type}if(rec?.landscapeVersion>=4&&Math.hypot(rx+.5,ry+.5)>=REGIONS.heartland)return sectionRegion(save.seed,rx,ry,rec.landscapeVersion).type;return"heartland"}
// The Atlas's hunts (atlas-view.ts PAGE_LANDMARKS.hunts): a Pentagon by the game's own rule, a great tree once its terrain is built.
const atlasHuntProbe={pentagon:(cx,cy)=>pentagonSensed(save,cx,cy),tree:(x,y)=>greatTreeKnown(save,x,y)};
function atlasPages(tier=atlasTier){const quests=atlasQuestPoints(),home=homeKey(save),beastHomes=knownBeastHomes(save),key=`${save.seed}:${Object.keys(save.explored||{}).length}:c${save.cleavingRite?.cleaves||0}:${Object.keys(save.checkpoints||{}).length}:${home}:${atlasColoured}:${(save.hometowns?.towns||[]).length}:${Object.keys(save.farQuests||{}).length}:${Object.keys(save.consequences?.dungeons||{}).length}:${beastHomes.join()}:${quests.map((q)=>`${q.kind}${q.rx},${q.ry}`).join(";")}:t${tier}`;let atlasPageCache=atlasPageCaches[tier]||{key:null};if(atlasPageCache.key!==key)atlasPageCache={key,model:atlasPageModel(save,{home,quests,key,tier,landmarks:pageLandmarks(save,{home,queenAt:homeworldCentre(save.seed)}),regionOf:atlasRegionOf,beastHomes,probe:atlasHuntProbe}),cells:null};atlasPageCaches[tier]=atlasPageCache;return atlasPageCache.model}
// The mural's cells (atlas-view.ts pageCells: { px, py, explored, kind, landmark, landmarkName, region }), built once per page model.
function atlasPageCells(){const m=atlasPages();return atlasPageCaches[atlasTier].cells||=pageCells(m)}
// The mural (src/atlas-mural.ts drawAtlasMural, built on its own branch) is drawn beneath the octagons when that module ships;
// until then, or if it fails to load, the octagons stand alone. Asked for once, the first time the pages open.
function loadAtlasMural(){if(atlasMuralTried)return;atlasMuralTried=true;import("./atlas-mural.js?v=r1576-4ffd8866bdf4").then((m)=>{if(typeof m?.drawAtlasMural!=="function")return;atlasMural=m.drawAtlasMural;atlasMuralMod=m;atlasOverviewCache=null;updatePageBar();if(atlas.open&&mapView.overview)drawMap()}).catch(()=>{/* not shipped: plain octagons */})}
const atlasViewSize=()=>[mapCanvas.clientWidth||600,mapCanvas.clientHeight||400];
// The overview's page scale (atlas-view.ts ATLAS_TIERS): chosen when the pages open, the smallest at which the journey reads
// (cells at least ATLAS_TIERS.minCell px); cached by the explored count and the view's size. − and + step it by hand.
function atlasChooseTier(w,h){const key=`${save.seed}:${Object.keys(save.explored||{}).length}:${Math.round(w)}x${Math.round(h)}`;if(atlasTierAuto.key!==key)atlasTierAuto={key,tier:atlasAutoTier(save,w,h).tier};return atlasTierAuto.tier}
// Step the overview a tier up (k = 1: larger pages) or down (k = −1), keeping the view where it is and the scale it shows.
function atlasStepTier(k){const t=Math.max(0,Math.min(ATLAS_TIERS.max,atlasTier+k));if(t===atlasTier)return false;const f=ATLAS_TIERS.factor**(atlasTier-t),[w,h]=atlasViewSize(),ov=atlasOv;atlasTier=t;atlasOverviewCache=null;const m=atlasPages();atlasOv=overviewOpen(m,w,h,{px:0,py:0});atlasOv.x=ov.x*f;atlasOv.y=ov.y*f;atlasOv.cell=Math.max(atlasOv.least,Math.min(ATLAS_PAGES.cell.max,ov.cell/f));updatePageBar();drawMap();return true}
function enterAtlasPages(whole=false){if(mapMode==="dungeon")return;const[w,h]=atlasViewSize();atlasTier=atlasChooseTier(w,h);atlasOverviewCache=null;const m=atlasPages();atlasOv=overviewOpen(m,w,h,pageOf(mapView.x,mapView.y,atlasTier));if(whole){atlasOv.cell=Math.max(atlasOv.least,Math.min(atlasOv.cell,overviewFitCell(m.bounds,w,h)));atlasOv.x=atlasOv.bx;atlasOv.y=atlasOv.by}/* World: the whole journey at once */mapView.overview=true;mapView.panX=mapView.panY=0;loadAtlasMural();updatePageBar();const word=ATLAS_TIERS.words[atlasTier].toLowerCase(),S=tierSize(atlasTier);$("#mapDetail").textContent=`Pages: ${m.list.length} ${word}${m.list.length===1?"":"s"} explored, each ${S} × ${S} sections. Tap one to open it; − shows more, + larger.`;drawMap()}
// A page opened from the overview: on its first waypoint when it holds one (that section is then the selection, as a tap on it
// would make it), else on its landmark's section, picking the lit Wayglass within reach of it (atlas-view.ts
// PAGE_LANDMARKS.wayglassReach) for Travel the way the finder does (it never travels by itself), else at its centre. The page bar
// and the finder's headings open at the centre ({onTarget:false}).
function openAtlasPage(px,py,{onTarget=true,tier=0}={}){const c=pageCentre(px,py,tier),[w,h]=atlasViewSize(),p=modelPage(atlasPages(tier),px,py),at=onTarget?pageOpenAt(p,px,py):{...c,target:null,landmark:null,wayglass:null};mapView.overview=false;mapView.x=at.x;mapView.y=at.y;mapView.zoom=pageOpenZoom(w,h,tier);mapView.panX=mapView.panY=0;mapView.chosen=false;updatePageBar();
  if(at.wayglass&&save.checkpoints?.[at.wayglass.key]){const sel=$("#mapWayglassSelect");if(![...sel.options].some((o)=>o.value===at.wayglass.key))refreshWayglassDestinations();sel.value=at.wayglass.key}
  const label=at.target?(at.target.label||"Waypoint"):at.landmark?(p.landmarkName||at.landmark):"";
  if((at.target||at.landmark)&&save.explored[`${at.x},${at.y}`]){mapView.chosen=true;showMapDetail(at.x,at.y,!at.wayglass);$("#mapDetail").textContent=`${label}${at.wayglass?` · ${at.wayglass.name} ${at.wayglass.far?`${at.wayglass.far} away`:"here"}, ready to travel`:""} · ${$("#mapDetail").textContent}`}
  else $("#mapDetail").textContent=`${at.target?`${label}${/^Section /.test(label)?"":` · section ${at.x}, ${at.y}`} · `:""}${pageSummaryText(p,px,py)}`;
  updateMapTravelButton();if(at.wayglass&&game.area!=="dungeon"){const b=$("#mapTravel");b.classList.remove("ready");void b.offsetWidth;b.classList.add("ready")}
  drawMap()}
// A page tapped on the overview: on the first layer it opens; on a larger one the overview zooms in a layer, centred on it (the
// larger layers are the same pages from farther off: landmarks, the Wayglass pick and travel live on the first layer).
function atlasOpenOrDescend(px,py){if(atlasTier>0){atlasOv.x=px;atlasOv.y=py;mapView.panX=mapView.panY=0;atlasStepTier(-1);return}openAtlasPage(px,py,{tier:0})}
function atlasCentrePage(){const[w,h]=atlasViewSize(),p=overviewPageAt(atlasPages(),atlasOv,w,h,w/2,h/2);return p?{px:p.px,py:p.py}:{px:Math.round(atlasOv.x),py:Math.round(atlasOv.y)}}
// One compact row either way: in a page view Pages, the four page steps (one cluster), My page and Wayglasses; in the overview
// Map, Labels, My page and Wayglasses. The overview hides the tools that do nothing there (the
// layers, Relays, Pan, Go to…), so the screen stays the mural.
function updatePageBar(){const ov=!!mapView.overview,b=$("#mapPages");if(b){b.setAttribute("aria-pressed",String(ov));b.textContent=ov?"Map":"Pages"}
  const l=$("#mapLabels");if(l){l.hidden=!ov;l.setAttribute("aria-pressed",String(atlasMarks))}
  const arrows=atlas.querySelector(".map-page-arrows");if(arrows)arrows.hidden=ov;
  for(const sel of["#mapLayers","#mapRelays","#mapPanToggle","#mapPlaces"]){const e=$(sel);if(e)e.hidden=ov}if(ov){const pan=$("#mapPan");if(pan&&!pan.hidden){pan.hidden=true;$("#mapPanToggle")?.setAttribute("aria-expanded","false");$("#mapPanToggle")?.classList.remove("on")}}}
function drawAtlasOverview(w,h,d){
  const m=atlasPages();if(!atlasOv)atlasOv=overviewOpen(m,w,h,pageOf(mapView.x,mapView.y,atlasTier));const ov=atlasOv;
  const tattoo=atlasTattoo(),organic=atlasOrganic(),organicStyle=organic?atlasLook():"",quality=atlasMuralQuality(),cells=atlasMural?atlasPageCells():null,yp=pageOf(game.rx,game.ry,atlasTier),marks=atlasMarks;
  if(tattoo){mctx.fillStyle="#ffffff";mctx.fillRect(0,0,w,h)}
  // the automaton layer is built a few ms a frame (atlas-mural.ts muralOrganicJob, ATLAS_TIERS.buildMs), a faint wash shown meanwhile,
  // then the finished pattern cross-fades in over ATLAS_TIERS.fadeMs
  if(organicStyle==="wolfram"&&atlasMuralMod?.muralOrganicJob){const job=atlasMuralMod.muralOrganicJob(cells,"wolfram");if(!job.done){job.step(Infinity,performance.now()+ATLAS_TIERS.buildMs);if(job.done){atlasFade={prev:atlasOverviewCache,t0:performance.now()};atlasOverviewCache=null}else requestAnimationFrame(()=>{if(atlas.open&&mapView.overview)drawMap()})}}
  if(!atlasPinch||!atlasOverviewCache)atlasOverviewCache=pageOverviewImage(atlasOverviewCache,m,ov.cell,d,atlasCanvasOf,{mural:atlasMural,seed:save.seed,cells,tattoo,quality,marks,organic,organicStyle,sliced:organic}); // mid-pinch the last image is drawn scaled
  const C=atlasOverviewCache,P=ATLAS_PAGES.colors,S=tierSize(atlasTier);
  if(C){const k=ov.cell/C.cell,[x,y]=overviewScreen(ov,w,h,C.minX,C.minY,mapView.panX,mapView.panY);mctx.imageSmoothingEnabled=true;const F=atlasFade,P0=F?.prev;if(P0&&P0.cell===C.cell){const f=Math.min(1,(performance.now()-F.t0)/ATLAS_TIERS.fadeMs);mctx.drawImage(P0.canvas,x,y,C.width*k,C.height*k);mctx.globalAlpha=f;mctx.drawImage(C.canvas,x,y,C.width*k,C.height*k);mctx.globalAlpha=1;if(f<1)requestAnimationFrame(()=>{if(atlas.open&&mapView.overview)drawMap()});else atlasFade=null}else{atlasFade=null;mctx.drawImage(C.canvas,x,y,C.width*k,C.height*k)}mctx.imageSmoothingEnabled=false}
  else{const[ox,oy]=overviewScreen(ov,w,h,0,0,mapView.panX,mapView.panY);mctx.save();renderPageOverview(mctx,m,{cell:ov.cell,ox,oy,width:w,height:h,mural:atlasMural,seed:save.seed,cells,tattoo,organic,organicStyle,sliced:organic,quality,marks,clip:overviewClip(ov,w,h,mapView.panX,mapView.panY)});mctx.restore()} // large cells: only the few pages in view, drawn directly
  if(atlasMural){const[ox,oy]=overviewScreen(ov,w,h,0,0,mapView.panX,mapView.panY);try{atlasMural(mctx,0,0,w,h,cells,muralOpts(ov.cell,ox,oy,w,h,{layer:"motion",tattoo,quality,here:yp,seed:save.seed,background:false,organic,organicStyle}))}catch(error){console.warn("Atlas mural failed",error)}} // its still motion layer: the Refuge's glow and your node
  { const [cx,cy]=overviewScreen(ov,w,h,yp.px,yp.py,mapView.panX,mapView.panY),[yx,yy]=overviewScreen(ov,w,h,game.rx/S,game.ry/S,mapView.panX,mapView.panY); // your page ringed, you where you stand in it
    mctx.beginPath();octagonPath(mctx,cx,cy,ov.cell/2+1.5);mctx.strokeStyle=P.here;mctx.globalAlpha=marks?1:.75;mctx.lineWidth=marks?2:1.5;mctx.stroke();mctx.globalAlpha=1;if(marks&&ov.cell>=PAGE_MARKS.chosen&&ov.cell<PAGE_MARKS.label)drawPageLabel(mctx,yp.px,yp.py,cx,cy,ov.cell,ov.cell/2,tattoo?"#000000":P.here,atlasTier); /* your page's compass label, where the others are hidden */drawOverviewTargets(mctx,m,ov,w,h,mapView.panX,mapView.panY,yp,!marks);drawYouMark(mctx,yx,yy,"world") } // the waypoints' pages lit, however far
  if(marks){mctx.font="11px system-ui, sans-serif";mctx.textAlign="left";mctx.lineWidth=3;mctx.strokeStyle=tattoo?"#ffffff":"#091018";const head=`${m.list.length} pages · ${m.sections} sections`;mctx.strokeText(head,8,15);mctx.fillStyle=tattoo?"#000000":"#dce7e2";mctx.fillText(head,8,15)} // with Labels only; the how-to is in the text under the map
}
// In the page views: each page's edge, the page you are looking at outlined, and its folio, name and compass at the top right.
function drawAtlasPageGrid(w,h,cell){
  const S=ATLAS_PAGES.size,G=ATLAS_PAGES.grid,sx=(rx)=>w/2+(rx-mapView.x)*cell+mapView.panX-cell/2,sy=(ry)=>h/2+(ry-mapView.y)*cell+mapView.panY-cell/2,here=pageOf(mapView.x,mapView.y);
  mctx.save();
  if(S*cell>=G.minPx){const x0=pageOf(mapView.x-(w/2+mapView.panX)/cell,0).px,x1=pageOf(mapView.x+(w/2-mapView.panX)/cell+1,0).px,y0=pageOf(0,mapView.y-(h/2+mapView.panY)/cell).py,y1=pageOf(0,mapView.y+(h/2-mapView.panY)/cell+1).py;
    mctx.strokeStyle=G.line;mctx.lineWidth=1;mctx.setLineDash(G.dash);mctx.beginPath();
    for(let px=x0;px<=x1+1;px++){const x=Math.round(sx(pageBounds(px,0).minX))+.5;mctx.moveTo(x,0);mctx.lineTo(x,h)}
    for(let py=y0;py<=y1+1;py++){const y=Math.round(sy(pageBounds(0,py).minY))+.5;mctx.moveTo(0,y);mctx.lineTo(w,y)}
    mctx.stroke();mctx.setLineDash([]);const b=pageBounds(here.px,here.py);mctx.strokeStyle=G.here;mctx.lineWidth=2;mctx.strokeRect(sx(b.minX),sy(b.minY),S*cell,S*cell)}
  const p=modelPage(atlasPages(0),here.px,here.py),line1=`${pageLabel(here.px,here.py)} · ${pageName(here.px,here.py)}`,line2=`Folio ${folioNumber(here.px,here.py)} · ${p?.n||0}/${S*S} explored${p?.wayglasses?` · ${p.wayglasses} Wayglass${p.wayglasses===1?"":"es"}`:""}`;
  mctx.textAlign="right";mctx.lineWidth=3;mctx.strokeStyle="#091018";mctx.font="bold 12px system-ui, sans-serif";mctx.strokeText(line1,w-8,16);mctx.fillStyle="#f0d58a";mctx.fillText(line1,w-8,16);
  mctx.font="11px system-ui, sans-serif";mctx.strokeText(line2,w-8,30);mctx.fillStyle="#dce7e2";mctx.fillText(line2,w-8,30);mctx.restore();
}
// The Wayglass finder takes the map's place while open: a filter, then every Wayglass known, by page, nearest page first.
function wayglassFinderOpen(){return !$("#mapFinderPanel").hidden}
function setWayglassFinder(open){const panel=$("#mapFinderPanel"),b=$("#mapFinder");if(open){panel.style.height=mapCanvas.style.height||`${mapCanvas.clientHeight||300}px`;mapCanvas.style.display="none";panel.hidden=false;renderWayglassFinder()}else{panel.hidden=true;mapCanvas.style.display=""}b.setAttribute("aria-expanded",String(open))}
function renderWayglassFinder(){
  const list=$("#mapFinderList"),filter=$("#mapFinderFilter").value,groups=wayglassFinder(save,{rx:game.rx,ry:game.ry},filter);list.replaceChildren();
  if(!groups.length){const p=document.createElement("p");p.className="map-finder-empty";p.textContent=filter?"No Wayglass matches.":"No Wayglass found yet. Each one you find is listed here by its page.";list.append(p);return}
  for(const g of groups){const sec=document.createElement("section");sec.className="map-finder-group";const head=document.createElement("button");head.type="button";head.className="map-finder-page";head.textContent=`${g.title} · ${g.compass}`;const n=document.createElement("small");n.textContent=` ${g.items.length} · ${g.near ? `${g.near} away` : "here"}`;head.append(n);head.onclick=()=>{setWayglassFinder(false);openAtlasPage(g.px,g.py,{onTarget:false})};sec.append(head);
    for(const it of g.items){const b=document.createElement("button");b.type="button";b.className=`map-finder-item${it.lit?"":" unlit"}`;b.textContent=`${it.name} · ${it.rx}, ${it.ry} · ${it.far?`${it.far} away`:"here"}${it.lit?"":" · not lit"}`;b.onclick=()=>pickFinderWayglass(it);sec.append(b)}
    list.append(sec)}
}
// A Wayglass picked in the finder: the Atlas opens on it (at least a page across) and, if it is lit, it becomes the travel
// choice exactly as a tap on its section does (the Wayglass list, the Travel button), so travel itself is unchanged.
function pickFinderWayglass(it){
  setWayglassFinder(false);const[w,h]=atlasViewSize();mapView.overview=false;mapView.x=it.rx;mapView.y=it.ry;mapView.panX=mapView.panY=0;mapView.zoom=Math.max(pageZoom(w,h),ATLAS_ZOOM.detail,worldView(mapView.zoom)?0:mapView.zoom);/* the detail view, where its glyph and name show */mapView.chosen=true;updatePageBar();
  if(it.lit){const sel=$("#mapWayglassSelect");if(![...sel.options].some((o)=>o.value===it.key))refreshWayglassDestinations();sel.value=it.key}
  showMapDetail(it.rx,it.ry);updateMapTravelButton();
  if(it.lit&&game.area!=="dungeon"){const b=$("#mapTravel");b.scrollIntoView?.({block:"nearest",behavior:"smooth"});b.classList.remove("ready");void b.offsetWidth;b.classList.add("ready")}
  drawMap();
}
// World and "The whole explored world": the pages, when the journey no longer fits the widest world view.
function showWholeWorld(){const b=boundsOf(exploredSections(save)),[w,h]=atlasViewSize();if(b&&!fitsWorldView(b,w,h))enterAtlasPages(true);else fitAtlas(b)}
function drawDungeonDeathMarker(){const death=save.lastDeath;if(!death||death.areaKind!=="dungeon"||death.dungeonId!==game.areaId())return;const selected=$("#dungeonLevelSelect")?.value||game.map.levelId||"root";if(death.levelId&&death.levelId!==selected)return;const map=game.map,d=Math.min(devicePixelRatio,2),w=Math.min(innerWidth*.9,680),h=atlasMapHeight(),cols=map.width||24,rows=map.height||Math.floor(map.tiles.length/cols),pad=18,cell=Math.max(2,Math.min((w-pad*2)/cols,(h-pad*2)/rows)),ox=(w-cell*cols)/2,oy=(h-cell*rows)/2;mctx.setTransform(d,0,0,d,0,0);drawDeathGlyph(mctx,ox+(death.x+.5)*cell,oy+(death.y+.5)*cell,Math.max(5,cell*.36),death.valid===false)}
function drawAtlasSite(kind,x,y,size){drawAtlasGlyph(mctx,kind,x,y,size)}
// 2026-11-30 (crater-gate.ts): a Canyon Crater seen on the Atlas is marked as a crater once the robot is yours; before, a crossing.
function atlasSiteKind(site){return site?.kind==="dungeon"&&site.name===CANYON.name&&game.robotReady()?"canyonCrater":site?.kind}
// The Atlas's "Map symbols" fold: the Map key's Atlas entries, each icon drawn by the map's own drawer (menu-journal.ts mapKeyIcon).
function renderAtlasLegend(){const legend=$("#mapLegend");legend.replaceChildren();for(const entry of atlasLegendEntries()){const item=document.createElement("span");item.className="atlas-legend-item";item.append(mapKeyIcon(entry),document.createTextNode(entry.label));legend.append(item)}}
function refreshWayglassDestinations(){
  const select=$("#mapWayglassSelect"),prior=select.value,entries=Object.entries(save.checkpoints||{}).sort((a,b)=>(a[1].rx-b[1].rx)||(a[1].ry-b[1].ry)||(a[1].name||a[0]).localeCompare(b[1].name||b[0])); // release 443 (Tim: "arranged numerically, so I can just scroll down"): by section, east-west then north-south
  select.replaceChildren(...entries.map(([key,c])=>{const option=document.createElement("option");option.value=key;option.textContent=`${c.rx}, ${c.ry} · ${c.name||"Wayglass"}`;return option}));
  // Waystone warp (game.ts WAYSTONE_WARP): the Waystones rested at, in a group of their own after the Wayglasses, by ring
  const stones=restedWaystones(save);if(stones.length){const group=document.createElement("optgroup");group.label=WAYSTONE_WARP.group;group.append(...stones.map((w)=>{const option=document.createElement("option");option.value=w.key;option.textContent=w.label;return option}));select.append(group)}
  const selected=mapView.selected&&`${mapView.selected.rx},${mapView.selected.ry}`,active=save.activeCheckpoint&&`${save.activeCheckpoint.rx},${save.activeCheckpoint.ry}`;
  select.value=save.checkpoints?.[selected]?selected:save.checkpoints?.[prior]||stones.some((w)=>w.key===prior)?prior:active||entries[0]?.[0]||"";
}
// Waystone warp: the Waystone picked in the Wayglass list, or null.
function selectedWaystone(){const v=$("#mapWayglassSelect")?.value;return typeof v==="string"&&v.startsWith(WAYSTONE_WARP.prefix)?restedWaystones(save).find((w)=>w.key===v)||null:null}
// Release 443: the Wayglass of a tapped section, or of the nearest section within ATLAS_WAYGLASS_REACH (a zoomed-out tap rarely lands on the exact one).
const ATLAS_WAYGLASS_REACH = 1;
function atlasWayglassNear(rx, ry){const exact=`${rx},${ry}`;if(save.checkpoints?.[exact])return exact;let best=null;for(const[k,c]of Object.entries(save.checkpoints||{})){const d=Math.max(Math.abs(c.rx-rx),Math.abs(c.ry-ry));if(d<=ATLAS_WAYGLASS_REACH&&(!best||d<best.d))best={k,d}}return best?.k||null}
// ATLAS_WAYGLASS_TAP: the Wayglass markers the world view draws (atlasWorldImage's places), lit or not.
function atlasWayglassSites(){const out=[];for(const g of atlasWorldImage()?.places||[])for(const p of g.places)if(p.kind==="checkpoint")out.push(p);return out}
function selectedWayglassKey(){const explicit=$("#mapWayglassSelect")?.value;if(save.checkpoints?.[explicit])return explicit;const q=mapView.selected,key=q&&`${q.rx},${q.ry}`;return save.checkpoints?.[key]?key:null}
function updateMapTravelButton() {
  const travel = $("#mapTravel"), selected = mapView.selected,
    checkpoint = save.checkpoints?.[selectedWayglassKey()] || (selected && save.checkpoints?.[`${selected.rx},${selected.ry}`]);
  const sigil = game.area === "dungeon" || sigilAtlas || !!game.rite; // CROSSING_SIGIL: out of anywhere, inside or out; the Rite of Ascendancy seals Wayglass travel, so its way out is the sigil
  const way = game.sigilWayOut(), left = save.consumables.crossingSigil || 0; // CROSSING_SIGIL (Tim, 2026-11-28): from inside, out to the front door only; no Wayglass is chosen
  const stone = way ? null : selectedWaystone(); // Waystone warp: only where Wayglass travel answers; a sigil never targets one
  travel.textContent = way ? CROSSING_SIGIL.messages.burn(way.where, left) : stone ? (sigil ? `${stone.label} · not by a Crossing Sigil` : `Travel to ${stone.label}`) : sigil
    ? `Use Crossing Sigil ×${save.consumables.crossingSigil || 0} → ${checkpoint ? checkpoint.name || "Wayglass" : game.area === "dungeon" ? "dungeon entrance" : save.activeCheckpoint?.name || "active Wayglass"}` // release 449
    : checkpoint
      ? `Travel to ${checkpoint.name || "Wayglass"}`
      : `Travel to ${save.activeCheckpoint?.name || "your active Wayglass"}`; // menus phase 2: one Travel verb in the Atlas
  travel.disabled = way ? !(left > 0) : stone ? sigil : sigil && !(left > 0);
  $("#mapHome").disabled = game.area === "dungeon" || !!game.rite; // ASCENDANCY.messages.sealed
  $("#mapHome").textContent = `Travel home · ${homeName(save)}`; // release 371; menus phase 2: one Travel verb
  // Release 541 (Tim: "I'm not seeing the option to set a listener town as my home... in the atlas"): the section you tapped,
  // the Wayglass picked in the list, or where you stand, whichever is a town that can be home; the Wayglass list used to win
  // even when you had tapped the town. A town whose Wayglass is unlit says so on the button.
  const homeTarget = () => [mapView.selected && `${mapView.selected.rx},${mapView.selected.ry}`, selectedWayglassKey(), `${game.rx},${game.ry}`].find((k) => k && homeCandidate(save, k) && k !== homeKey(save)) || null;
  { let b = $("#mapSetHome"); if (!b) { b = document.createElement("button"); b.id = "mapSetHome"; b.type = "button"; $("#mapHome").after(b); b.onclick = () => { const k = homeTarget(), r = game.makeHome(k); /* Make home at the Wayglass: Game.makeHome is setHome, and moves the Beast Hotel door at once */ game.message = r.message; const d = $("#mapDetail"); if (d) d.textContent = r.message; persist(); updateMapTravelButton(); drawMap(); }; }
    const k = homeTarget(), can = !!k;
    b.hidden = !can; if (can) { const [x, y] = k.split(",").map(Number), t = homePlaceName(save, x, y); b.disabled = !save.checkpoints?.[k]; b.textContent = `Make ${t || "Ember Refuge"} my home${b.disabled ? " (light its Wayglass first)" : ""}`; b.title = b.disabled ? "Light its Wayglass first." : ""; } }
  // Menus phase 5: the Threat Sigil moved to Options → Challenge (threatSigilRow).
  { let n = $("#mapTowns"); if (!n) { n = document.createElement("p"); n.id = "mapTowns"; n.className = "arc-hint"; $("#mapSetHome").after(n); } // release 541: where your Listener towns are
    const towns = save.hometowns?.towns || []; n.hidden = !towns.length; n.textContent = towns.length ? `Listener towns: ${towns.map((t) => `${t.name} (${t.rx}, ${t.ry})${homeKey(save) === `${t.rx},${t.ry}` ? " · home" : save.checkpoints?.[`${t.rx},${t.ry}`] ? "" : " · Wayglass unlit"}`).join("; ")}. Tap one on the map to make it home.` : ""; }
}
function toggleDungeonMapDoor(door){
  const point = activeDungeonDoors(game).find(q=>q.id===(door.doorId||door.id));
  if(!point)return;
  if(!point.slot&&dungeonCompassPoints().length>=3){
    $("#mapInstructions").textContent="Three door points are set. Tap a numbered door to clear it first.";
    return;
  }
  if(!game.toggleDungeonDoorWaypoint(point.id))return;
  if(!point.slot){dungeonCompassPick=point.id;compassArrivalReset(compassArrival)}
  else if(dungeonCompassPick===point.id)dungeonCompassPick=null;
  persist();
  updateMapModeUI();
  drawMap();
}
function renderDungeonWayfinding(view,map=game.map){
  let panel=$("#dungeonWayfinding");if(!panel){panel=document.createElement("div");panel.id="dungeonWayfinding";panel.setAttribute("aria-label","Dungeon wayfinding");$("#mapDetail").after(panel)}
  renderDungeonWayfindingPanel(panel,view,map,{onToggleDoor:toggleDungeonMapDoor});
}
function updateMapModeUI(){
  const dungeon=game.area==="dungeon",local=dungeon&&mapMode==="dungeon";
  $("#mapModeToggle").hidden=!dungeon;$("#mapModeToggle").textContent=local?"Atlas":"Dungeon Map";/* menus phase 2: "Atlas" in every title */$("#mapTitle").textContent=local?`${game.chartLine?.()?`${game.chartLine()} · `:""}${game.map.name||"Dungeon"} Map`:"Atlas";/* the share first: a long floor name ellipsised it off a phone's title (Tim, 2026-12-22: "it's not showing me the percentage") *//* DUNGEON_CHARTING: how much of the floor is charted */atlas.querySelector(".maptools").hidden=local;$("#mapHome").hidden=local;$("#mapWaypoint").hidden=local;mapMarkButton().hidden=local;$("#mapLegendFold").hidden=local;const picker=$("#dungeonLevelPicker"),select=$("#dungeonLevelSelect"),progress=game.map.deepProgress;picker.hidden=!local||!game.map.multiLevel;if(!picker.hidden){const selectedId=select.value,discovered=new Set(progress?.discoveredLevelIds||[game.map.levelId]);select.replaceChildren(...(game.map.levels||[]).filter(q=>discovered.has(q.id)).map(q=>{const option=document.createElement("option");option.value=q.id;option.textContent=`${q.index+1}. ${q.name}${q.id===game.map.levelId?" · current":""}`;return option}));select.value=[...select.options].some(q=>q.value===selectedId)?selectedId:game.map.levelId;}$("#mapInstructions").textContent=local&&game.map.building?.pentagon&&game.map.building.node>=0?"Gold marks you; cyan marks your saved arrival. Numbered routes match the list below. Discovered chambers persist; previous-chamber guidance lasts until you leave or reload. Unexplored destinations stay unnamed.":local?"A bounded floor plan. Gold marks your current position. Use Discovered level to inspect known floors; hidden routes and levels remain absent until found.":"Tap an explored section to set your waypoint. It is a marker only: to have the compass point at it, hold the compass and choose it.";
  if(local&&activeDungeonDoors(game).length)$("#mapInstructions").textContent="Blue: the door you came through. Purple: doors you’ve used. Tap a known door to set or clear a point (up to three). Tap the compass to cycle points; with none set it points north.";
  if(local){const cols=game.map.width||24,rows=game.map.height||Math.floor(game.map.tiles.length/cols),progress=game.map.deepProgress,required=progress?.requiredObjectiveIds?.length||game.map.objectives?.filter(q=>q.required).length||game.map.wings?.length||0,done=game.map.recipe==="deep-v1"?(progress?.defeatedWingIds?.length||0):(progress?.completedObjectiveIds?.length||0),deep=(game.map.deepDungeon||game.map.recipe==="deep-v1")?` · ${game.map.archetype||"threefold"}${game.map.multiLevel?` · level ${game.map.levelName}`:""} · objectives ${done}/${required}${progress?.gateOpened?" · final gate open":""}${progress?.activeAnchor?` · recovery ${progress.activeAnchor.name}`:""}`:"";$("#mapDetail").textContent=`${game.map.identity||"Dungeon"} · bounded ${cols} × ${rows} floor${deep} · position ${Math.floor(game.player.x)}, ${Math.floor(game.player.y)}`;}
  if(!local)renderDungeonWayfinding(null);
  $("#mapPageBar").hidden=local;if(local){mapView.overview=false;if(wayglassFinderOpen())setWayglassFinder(false)} // Atlas pages: the overworld's only
  updateMapWaypointButton();
  updateMapTravelButton();
}
// Release 355: the map-mark button sits under the waypoint button (created here, so both pages share it).
function mapMarkButton(){let b=$("#mapMark");if(!b){b=document.createElement("button");b.id="mapMark";b.type="button";$("#mapWaypoint").after(b);b.onclick=()=>{const q=mapView.selected;if(!q||!mapView.chosen)return;const r=toggleMapMark(save,q.rx,q.ry);optionMessageOnMap(r.message);updateMapWaypointButton();drawMap();persist()}}return b}
function optionMessageOnMap(text){const d=$("#mapDetail");if(d)d.textContent=text}
function updateMapMarkButton(){const b=mapMarkButton(),q=mapView.selected,here=q&&mapMarkAt(save,q.rx,q.ry),full=(save.mapMarks||[]).length>=MAP_MARKS.max;b.disabled=!q||!mapView.chosen||(!here&&full);b.textContent=here?`Clear ${MAP_MARKS.names[here.color]} mark`:full?`Marks ${MAP_MARKS.max}/${MAP_MARKS.max} set`:`Mark selected section (${(save.mapMarks||[]).length}/${MAP_MARKS.max})`;b.style.borderColor=here?MAP_MARKS.colors[here.color]:""}
function updateMapWaypointButton(){const button=$("#mapWaypoint"),selected=mapView.selected,same=selected&&save.manualWaypoint?.rx===selected.rx&&save.manualWaypoint?.ry===selected.ry;button.disabled=!selected||!mapView.chosen||!save.explored[`${selected.rx},${selected.ry}`];/* release 279: never on the section the Atlas opened on until the Wayfarer picks one */button.textContent=same?"Clear waypoint":"Set waypoint";updateMapMarkButton()}
function showMapDetail(rx, ry, pick = true) { // pick: false when only the view moved (a drag): the Wayglass list keeps what was chosen
  const key = `${rx},${ry}`;
  if (!save.explored[key]) {
    mapView.selected = null;
    $("#mapDetail").textContent =
      `Section ${rx}, ${ry} · uncharted. No terrain or landmark data has been recorded.`;
    updateMapWaypointButton();
    updateMapTravelButton();
    return false;
  }
  mapView.selected = { rx, ry };
  if(pick&&save.checkpoints?.[key])$("#mapWayglassSelect").value=key;
  const s = sectionSummary(save.seed, rx, ry, save.worldGeneration, save);
  const sites = s.sites.length ? ` · sites: ${s.sites.map((q) => q.name).join(", ")}` : " · no discovered sites";
  const death=save.lastDeath?.rx===rx&&save.lastDeath?.ry===ry?` · Last death${save.lastDeath.areaKind==="dungeon"?` inside ${save.lastDeath.label.replace(/^Inside /,"")}`:""}${save.lastDeath.valid===false?" (inaccessible)":""}`:"";
  const readingId=readingAt(rx,ry),reading=readingKnown(save,readingId)?` · ${READINGS[readingId].name}${bookProgress(save,readingId).mastered?" (mastered)":""}`:""; // release 191: only Readings already heard
  const pent=pentagonOnSection(atlasPentagonList(),rx,ry),pentText=pent?` · ${pentagonAtlasText(pent)}`:""; // 2026-11-28: the Pentagon found here, and whether it is complete
  $("#mapDetail").textContent =
    `Section ${rx}, ${ry}${reading} · ${s.terrain} terrain${sites}${pentText}${s.checkpoint ? " · checkpoint" : (save.atlas?.[key]?.sites || []).some((q) => q?.kind === "checkpoint") ? " · Wayglass not lit: light it there to travel to it" : ""}${s.current ? " · current" : ""}${s.waypoint ? " · waypoint" : ""}${death}`;
  updateMapWaypointButton();
  updateMapTravelButton();
  return true;
}
// Release 449: the Atlas opened from the Crossing Sigil: the corridor view, the Wayglass list ready, the sigil on the button.
function openSigilAtlas(){openMap();sigilAtlas=true;mapMode="atlas";updateMapModeUI();drawMap();updateMapTravelButton();const way=game.sigilWayOut();$("#mapDetail").textContent=way?`${CROSSING_SIGIL.messages.inside(way.where)} Press Burn a Crossing Sigil.`:"Choose a Wayglass (tap its section or pick it from the list), then press Use Crossing Sigil.";} // CROSSING_SIGIL: from inside, the front door only
function openMap() {
  atlasOpenedAt = performance.now(); sigilAtlas = false;
  closeViewLookSet(game, false, true); // a menu ends Look mode (a talk or a shop does not)
  pauseForOverlay();
  if (pausePanel.open) pausePanel.close();
  if (journal.open) journal.close(); // menus phase 5: from a World page by its row
  markSection(atlas, "world", "atlas"); rememberMenuTab("world", "atlas"); // menus phase 4: the World section; phase 5: its first sub-tab
  { const row = worldTabBar("atlas"); row.id = "atlasWorldTabs"; $("#atlasWorldTabs")?.replaceWith(row); } // the World row, as on its other pages
  mapView.x = game.rx;
  mapView.y = game.ry;
  mapView.overview = false; mapView.panX = mapView.panY = 0; if (wayglassFinderOpen()) setWayglassFinder(false); updatePageBar(); // Atlas pages: the Atlas opens on the map, at you
  mapMode = game.area === "dungeon" ? "dungeon" : "atlas";
  if (!atlas.open) atlas.showModal();
  refreshWayglassDestinations();
  refreshAtlasPlaces();
  if ($("#mapLegendFold")?.open) renderAtlasLegend(); // menus phase 5: the legend is a closed fold, drawn when it opens
  renderAtlasLayerButtons();
  updateMapModeUI();
  mapView.chosen=false;if(mapMode==="atlas")showMapDetail(game.rx, game.ry);
  drawMap();
  atlasBackfill(); // release 559
}
let displayedMessage = "";
export function tickerSeconds(distance) {
  return Math.max(10, Math.round((Math.max(0, distance) / 45 + 6) * 10) / 10);
}
function updateMessage(text, force = false) {
  text = input.glyphs(text); // traversal round 4: a hint's keys as the controller's buttons when a controller was used last (input.ts glyphText)
  const el = $("#message"),
    viewport = $("#messageViewport");
  if (text === displayedMessage && !force) return;
  displayedMessage = text;
  el.classList.remove("ticker");
  el.style.removeProperty("--ticker-distance");
  el.style.removeProperty("--ticker-duration");
  el.textContent = text;
  requestAnimationFrame(() => {
    const distance = Math.max(0, el.scrollWidth - viewport.clientWidth);
    if (distance > 4) {
      el.style.setProperty("--ticker-distance", `${distance}px`);
      el.style.setProperty("--ticker-duration", `${tickerSeconds(distance)}s`);
      el.classList.add("ticker");
    }
  });
}
// Release 159: the HUD ran every frame and rewrote text, attributes and styles even when nothing had changed, which
// forced a style recalculation and layout each frame. hudSet() writes a property only when its value differs from the
// last one written, and element lookups are cached.
const hudEls=new Map(),hudLast=new WeakMap();let oculusWarpShown=null; // release 874: the last Oculus warp flashed
function hudEl(sel){let e=hudEls.get(sel);if(!e||!e.isConnected){e=$(sel);hudEls.set(sel,e)}return e}
// Release 507: once built, the submersible on a button calls the robot (the frame count reads 0), so the button shows the
// robot's state instead: DRONE, EMP, ON, OFF or the seconds until it can be called. Null for anything else, or aboard.
function robotTag(save, item) {
  const m = save.mech; if (item !== "submersible" || !m?.built || (save.boat?.owned && save.boat?.aboard && !save.boat?.mechSub)) return null; // release 621: the robot at sea still shows
  return m.active ? (m.mode === "drone" ? "DRONE" : m.empowered ? "EMP" : "ON") : m.cooldown > 0 ? `${Math.ceil(m.cooldown)}s` : "OFF";
}
// The Robot slot's tag (Tim, 2026-12-23: one button goes round the frame): ROBOT, SUIT, DRONE or OFF (vehicle-gates.ts FRAME_CYCLE),
// or the seconds until the robot can be called while nothing is out. Null before the frame is built, or aboard (as robotTag).
function frameTag(save) {
  const m = save.mech; if (!m?.built || (save.boat?.owned && save.boat?.aboard && !save.boat?.mechSub)) return null;
  const st = frameState(save); return st === "off" && m.cooldown > 0 ? `${Math.ceil(m.cooldown)}s` : FRAME_CYCLE.tags[st];
}
function hudSet(el,key,value){if(!el)return;let m=hudLast.get(el);if(!m)hudLast.set(el,m={});if(m[key]===value)return;m[key]=value;
  if(key==="text")el.textContent=value;else if(key==="max"||key==="value")el[key]=value;else if(key.startsWith("--")||key==="transform")key==="transform"?el.style.transform=value:el.style.setProperty(key,value);else if(key.startsWith("class:"))el.classList.toggle(key.slice(6),value);else if(key.startsWith("data-"))el.dataset[key.slice(5)]=value;else el.setAttribute(key,value)}
function updateHud(now) { closePan.sync(); // Close View's crescent and lock button: shown only while Close View is
  { const lv = fistStatusLevel(game, game.lastUpdateNow ?? now), el = hudEl("#fistStatus"), mt = hudEl("#weaponMeter"), moon = game.moonbeamEquipped() ? moonbeamHud(game) : null; // mt: the weapon meter, under the HUD bar (Tim, 2026-12-23)
    const bow = !moon && game.greatbowEquipped() ? greatbowHud(game) : null; // the Greatbow: the draw's tier while held, else the foes under Hunter's Mark
    const cmp = !moon && !bow && game.compassEquipped?.() ? compassHud(game) : null;
    const tb = !moon && !bow && !cmp && game.bladeEquipped?.() ? bladeHud(game) : null; // the Trephining Blade: the band while held, else its cost, Owed and what burns // the Architect's Compass: the band while held (the full band only armed), else the blocks standing and the charge
    const rs = !moon && !bow && !cmp && !tb && game.rampartEquipped?.() ? rampartHud(game) : null; // the Rampart Staff: the band while held, else Ballast, the stance and the arts' cooldowns
    const cz = !moon && !bow && !cmp && !tb && !rs && game.censerEquipped?.() ? censerHud(game) : null; // the Charnel Censer: heaps, bombs, marks rising, the Drop's mark clock
    if (cz) { hudSet(mt,"text",cz.text); }
    else if (rs) { const C = rs.cd, name = RAMPART_STAFF.name; hudSet(mt,"text",rs.holding ? `${name} · ${rs.band === "small" ? "Ironwood Guard" : rs.band === "medium" ? `Groundswell · ballast ${rs.ballast}` : `Stonewake · ballast ${rs.ballast}`}` : `${name} · ballast ${rs.ballast}${rs.riposte ? " · RIPOSTE" : rs.stance > 0 ? ` · guard ${rs.stance.toFixed(1)}s` : ""}${rs.rebound ? " · rebound" : ""}${C && (C.stance > 0 || C.groundswell > 0 || C.stonewake > 0) ? ` · ${C.stance > 0 ? `G${Math.ceil(C.stance)}` : "G"} ${C.groundswell > 0 ? `S${Math.ceil(C.groundswell)}` : "S"} ${C.stonewake > 0 ? `W${Math.ceil(C.stonewake)}` : "W"}` : ""}${rs.armed ? " · armed" : ` · ${rs.presses}/3`}`); }
    else if (tb) { const C = tb.cd, name = TREPHINING_BLADE.name; hudSet(mt,"text",tb.holding ? `${name} · ${tb.band === "small" ? `Clotted Ward ${Math.round(TREPHINING_BLADE.ward.cost * 100)}%` : tb.band === "medium" ? `Red Undertow ${Math.round(TREPHINING_BLADE.undertow.cost * 100)}%` : `Kindled Blood ${Math.round(TREPHINING_BLADE.kindled.cost * 100)}%`} of health` : `${name} · ${tb.blood ? `slash ${tb.cost}%` : "no blood"}${tb.owed > .005 ? ` · owed ${Math.round(tb.owed * 100)}%` : ""}${tb.kindled > 0 ? ` · kindled ${Math.ceil(tb.kindled)}s` : ""}${tb.frenzy ? ` · frenzy ${tb.frenzy}` : ""}${C && (C.ward > 0 || C.undertow > 0 || C.kindled > 0) ? ` · ${C.ward > 0 ? `W${Math.ceil(C.ward)}` : "W"} ${C.undertow > 0 ? `U${Math.ceil(C.undertow)}` : "U"} ${C.kindled > 0 ? `K${Math.ceil(C.kindled)}` : "K"}` : ""}${tb.armed ? " · armed" : ` · ${tb.presses}/3`}${tb.flame > 0 ? ` · flame ${"●".repeat(tb.flame)}${"○".repeat(Math.max(0, tb.bank - tb.flame))}` : ""}`); }
    else if (cmp) { hudSet(mt,"text",cmp.holding ? `${COMPASS_NAME} · ${cmp.band === "small" ? "Tile Volley" : cmp.band === "medium" ? "Great Spire" : "Upheaval"}${cmp.armed ? "" : " · tap 3x to arm"}` : `${COMPASS_NAME} · ${cmp.blocks} block${cmp.blocks === 1 ? "" : "s"}${cmp.armed ? " · armed" : ` · ${cmp.presses}/3`}`); }
    else if (bow) { hudSet(mt,"text",bow.holding ? `${GREATBOW_NAME} · ${bow.tier === "tap" ? "drawing" : bow.tier === "light" ? "marking arrow" : bow.tier === "medium" ? "arrow rain" : "full draw"}` : `${GREATBOW_NAME}${bow.marked ? ` · ${bow.marked} marked` : ""}`); }
    else if (moon) { hudSet(mt,"text",(moon.form === "great" ? `Moonbeam · ${Math.round(moon.uses / moon.usesMax * 100)}%` /* Tim, 2026-12-28: the hits left as a share of the uses granted (Eclipse: 100% steadily) */ : `Moon Phase · ${Math.floor(moon.gauge)}%`) + (moon.stance && moon.stanceRemaining > 0 ? ` · counter ${moon.stanceRemaining.toFixed(1)}s` : "") + (moon.moonfall?.ready ? " · MOONFALL" : moon.moonfall?.fill > 0 ? ` · moonfall ${Math.floor(moon.moonfall.fill * 100)}%` : "")); /* Moonfall (moonfall.ts): its charge over the same gauge (styles.css .weapon-meter.moon), fuchsia-violet; ready, the meter glows */ }
    else { hudSet(mt,"class:off",true); hudSet(el,"text",FIST_CALLOUT.text[lv]); hudSet(el,"class:off",!lv); hudSet(el,"class:rhythm",lv===FIST_CALLOUT.rhythm); }
    if (cz) { hudSet(el,"class:off",true); hudSet(el,"class:rhythm",false); hudSet(mt,"class:off",false); } // the Charnel Censer's meter, as the others below
    if (moon || bow || cmp || tb || rs) { hudSet(el,"class:off",true); hudSet(el,"class:rhythm",false); hudSet(mt,"class:off",false); } hudSet(mt,"class:moon",!!moon); hudSet(mt,"--moonfall-fill",String(moon ? moon.moonfall?.fill || 0 : 0)); hudSet(mt,"class:moonfall-ready",!!moon?.moonfall?.ready); hudSet(mt,"class:under-ribbon",!compassRibbon.el.hidden); /* Close View: below its compass ribbon (styles.css .weapon-meter.under-ribbon) */ hudSet(mt,"--moon-fill",String(moon ? (moon.form === "great" ? moon.uses / 10 : moon.gauge / 100) : bow ? bow.charge : cmp ? cmp.charge : rs ? Math.min(1, rs.ballast / RAMPART_STAFF.ballast.max) : 0));
  } // the weapon meters (Moon Phase, Greatbow, Architect's Compass, Trephining Blade, Rampart Staff) sit in #weaponMeter under the HUD bar, off the message line (Tim, 2026-12-23: "positioned below the bar ... so we don't crowd the HUD"); #fistStatus keeps the Iron Fists' callout; hudSet writes only on change

  const health = Math.max(0, Math.ceil(game.player.hp)),
    stamina = Math.max(0, Math.ceil(game.player.stamina)),
    next = Math.max(1, save.nextXp || 30);
  const rot = Math.floor(save.rot || 0);
  hudSet(hudEl("#healthText"),"text",(rot > 0 ? `${health}/${save.maxHp - rot} (rot −${rot})` : `${health}/${save.maxHp}`) + (game.map?.underwater ? ` · air ${Math.ceil(save.session.breath ?? 20)}s` : ""));
  hudSet(hudEl("#healthBar"),"max",save.maxHp);
  hudSet(hudEl("#healthBar"),"--rot",`${rot > 0 ? Math.min(100, rot / Math.max(1, save.maxHp) * 100).toFixed(1) : 0}%`); // release 283: the rotted share of the bar turns grey (styles.css)
  hudSet(hudEl("#healthBar"),"value",health);
  { const B = game.blade, max = Math.max(1, save.maxHp), hpPct = Math.min(100, health / max * 100), owed = B ? Math.min(100 - hpPct, B.owed / max * 100) : 0, wounds = B && Number(B.wounds) > 0 ? Math.min(100 - hpPct - owed, B.wounds / max * 100) : 0, shield = B ? Math.min(100, ((B.ward.left > 0 ? B.ward.absorb : 0) + B.overflow.ward) / max * 100) : 0; // trephining-blade.ts: the Owed band after her health, the Ward and Overflow as a pale shell, the warning flash
    hudSet(hudEl("#healthBar"),"--hp",`${hpPct.toFixed(1)}%`); hudSet(hudEl("#healthBar"),"--owed",`${(hpPct + owed).toFixed(1)}%`); hudSet(hudEl("#healthBar"),"--wounds",`${(hpPct + owed + wounds).toFixed(1)}%`); /* her wounds (trephining-blade.ts syncWounds): a flat bruise band after the striped Owed */ hudSet(hudEl("#healthBar"),"--shield",`${shield.toFixed(1)}%`); hudSet(hudEl("#healthBar"),"class:owed",owed > .2 || wounds > .2); hudSet(hudEl("#healthBar"),"class:shielded",shield > .2); hudSet(hudEl("#healthBar"),"class:blood-warn",!!B && B.warn > 0); }
  { // the Rampart Staff's Psionic Shield (rampart-staff.ts): a second bar over the health bar while the staff is her weapon; its break shows as a
    // dim, cracked bar counting down its cooldown. Made once, the first time it is needed; hidden (not removed) while it is not.
    const S = game.rampart?.shield, on = !!S && S.max > 0; // S.max is 0 without the staff (rampart-staff.ts tickRampart)
    let row = hudEl("#psiRow"); if (!row && on) { const hp = hudEl("#healthBar")?.parentElement; if (hp) { row = document.createElement("div"); row.id = "psiRow"; row.className = "health-row psi-row"; row.setAttribute("role", "status"); row.setAttribute("aria-label", "Psionic Shield"); row.innerHTML = '<div class="psi-bar"><i></i><b class="psi-charge"></b></div><span class="psi-text"></span>'; hp.parentElement.insertBefore(row, hp); } }
    if (row) { hudSet(row,"class:hidden",!on); if (on) { const broken = S.broken > 0, pct = broken ? 100 * (1 - S.broken / RAMPART_STAFF.shield.breakCooldown) : Math.min(100, S.hp / Math.max(1, S.max) * 100);
      const fl = faultLineOn(save), ch = fl ? Math.max(0, Math.min(1, Number(game.rampart.charge) || 0)) : 0, full = fl && ch >= 1 - 1e-9; // Fault Line's Shield Charge: a gold line along the bar's foot; full, it pulses and the text says what Guard will do
      hudSet(row,"--psi",`${pct.toFixed(1)}%`); hudSet(row,"--charge",`${(ch * 100).toFixed(0)}%`); hudSet(row,"class:charged",full); hudSet(row,"class:fault",fl); hudSet(row,"class:broken",broken); hudSet(row.lastChild,"text",(broken ? `broken ${Math.ceil(S.broken)}s` : `${Math.ceil(S.hp)}/${Math.ceil(S.max)}`) + (full ? (broken || S.rebuild > 0 ? " · REFORGE" : " · DETONATE") : "")); } }
  }
  { // the Skull Clamp (skull-clamp.ts): the notes (◆ a weapon press or, with the Headdress, a spell; ○ a Clamp move), what they
    // spell (one refrain at three notes, the two it can still be at two), and the Litany's refrains as chips, each with its tier and a
    // bar of its time (a pinned one ringed). Made once; hidden while the Clamp is not worn. Writes only on change (hudSet).
    const H = clampHud(game), on = H.worn; let row = hudEl("#mindRow");
    if (!row && on) { const hp = hudEl("#healthBar")?.parentElement; if (hp) { row = document.createElement("div"); row.id = "mindRow"; row.className = "health-row mind-row"; row.setAttribute("role", "status"); row.setAttribute("aria-label", "Skull Clamp notes and Litany");
      row.innerHTML = '<span class="mind-notes"><b></b><b></b><b></b></span><span class="mind-next"></span><span class="mind-litany">' + '<span class="mind-chip"><em></em><i></i></span>'.repeat(SKULL_CLAMP.litany.slots) + '</span>'; hp.parentElement.insertBefore(row, hp.nextSibling); } }
    if (row) { hudSet(row,"class:hidden",!on); if (on) { const notes = row.firstChild.children, chips = row.lastChild.children, next = row.children[1];
      for (let i = 0; i < 3; i++) { const n = i < H.count ? H.notes[i] : 0; hudSet(notes[i],"text",n === 1 ? "◆" : n === 2 ? "○" : "·"); hudSet(notes[i],"data-note",n === 1 ? "weapon" : n === 2 ? "clamp" : ""); }
      const band = H.holding ? (H.band === "perform" ? (H.refrain >= 0 ? `Perform ${REFRAINS[H.refrain].name}` : "Perform: needs three notes") : H.band === "medium" ? "Thoughtquake" : "Cyclops Lance") : "";
      hudSet(next,"text",band || (H.refrain >= 0 ? `→ ${REFRAINS[H.refrain].name}` : H.count === 2 ? `→ ${REFRAINS[H.pair[0]].name.replace(" Refrain", "")} / ${REFRAINS[H.pair[1]].name.replace(" Refrain", "")}` : H.fizzle > 0 ? "…" : ""));
      hudSet(next,"class:holding",H.holding); hudSet(row,"class:fizzle",H.fizzle > 0);
      for (let i = 0; i < chips.length; i++) { const c = H.litany[i], el = chips[i]; hudSet(el,"class:hidden",!c.on); if (!c.on) continue; const R = REFRAINS[c.ref];
        hudSet(el.firstChild,"text",`${R.name.replace(" Refrain", "")}${c.tier === 2 ? " III" : c.tier === 1 ? " II" : ""}`); hudSet(el,"--chip",R.colour); hudSet(el,"--left",`${Math.min(100, c.left / Math.max(.1, c.max) * 100).toFixed(0)}%`); hudSet(el,"class:pinned",c.pinned); } } }
  }
  hudSet(hudEl("#staminaBar"),"max",save.maxStamina);
  hudSet(hudEl("#staminaBar"),"value",stamina);
  // Release 257: Lightning Giant shock pips (shown only while charged or knocked down).
  { const on = nunchakuLinked(game), n = on ? Math.min(linkCap(), nunchakuLinks(game)) : 0, el = hudEl("#linkPips"); hudSet(el,"class:off",!on); if (on && el) { hudSet(el,"data-el",nextElement(game)); const pips = el.children; for (let i = 0; i < pips.length && i < linkCap(); i++) hudSet(pips[i],"class:on",i < n); } } // the Nunchaku's links (tool-nunchaku.ts): a pip a link, coloured by the next element, the tier marks at NUNCHAKU.link.tiers
  { const n = rhythmStacks(game), el = hudEl("#rhythmPips"), nw = game.lastUpdateNow ?? now, R = PERFECT_RHYTHM; hudSet(el,"class:off",!n); hudSet(el,"data-count",String(n)); if (n) { hudSet(el,"class:fading",rhythmFading(game)); hudSet(el,"class:gain",nw - (Number(game.fistRhythm?.at) || 0) < R.cueMs); hudSet(el,"--rhythm-left",String(Math.round(rhythmLeft(game) / R.linger * 50) / 50)); hudSet(el.lastElementChild,"text",rhythmLabel(n)); } } // Perfect Rhythm (brawler-spells.ts PERFECT_RHYTHM): a pip a stack (violet: all damage; gold: the fists), the linger bar, a pulse as a stack is earned
  { const pips = hudEl("#reloadPips"), n = reloadPips(game); hudSet(pips,"class:off",n < 0); hudSet(pips,"data-count",String(Math.max(0, n))); } // Rapid Reload (hit-cast-passives.ts): charged releases that hit, toward the refund
  { const pips = hudEl("#shockPips"), stunned = now < (game.player.stunnedUntil || 0) && !(now < (game.player.dazedUntil || 0)) /* a Pachycephalosaurus daze is no lightning stun */, count = stunned ? 3 : Math.max(0, Math.min(3, game.player.shockCount || 0)); hudSet(pips,"class:off",!count); hudSet(pips,"class:stunned",stunned); hudSet(pips,"data-count",String(count)); }
  const aperture = save.perception?.aperture || 0,
    tier = apertureTier(aperture),
    apertureNext = APERTURE_THRESHOLDS[tier];
  const short=(n)=>n>=10000?`${(n/1000).toFixed(n>=100000?0:1)}k`:String(n);hudSet(hudEl("#xpCompact"),"text",`LV ${save.level} · XP ${short(save.xp)}/${short(next)}${immersionLevel(save) ? ` · IMM ${roman(immersionLevel(save))}` : ""/* immersion.ts: the depth set, on the shorter line */}`);hudSet(hudEl("#apCompact"),"text",`${game.area==="dungeon"&&game.chartLine?.()?`${game.chartLine()} · `:""/* DUNGEON_CHARTING: the floor's walkable squares charted, first on the line so a phone's width never cuts it off */}AP ${short(aperture)}${apertureNext ? "/" + short(apertureNext) : ""} · T${tier} · S${stageOf(save)}${game.map?.skyland ? ` · Viscera ${visceraHeld(save)}` : ""}`);/* 2026-11-30: the Divine Viscera count while in the Skylands *//* release 279: the creature stage */hudSet(hudEl("#apCompact"),"title",`${apertureBand(aperture).name} band`);
  const mountJump = game.triceratopsControls?.(), states = actionReadiness(game, now), SLOT_OF_ACTION = (slotOfAction ||= Object.fromEntries(SLOTS.map((q) => [SLOT_ACTIONS[q], q])));
  for (const [action, state] of Object.entries(states)) {
    const button = hudEl(`[data-action="${action}"]`), slotOf = SLOT_OF_ACTION[action];
    if (!button || (slotOf && !state.mount && UTILITY_TOOL_ICONS[slotTool(save, slotOf)?.tool])) continue; // a slot holding Build, Robot or Drone labels itself below

    const cooling = state.remaining > 0,
      fraction = cooling ? Math.min(1, state.remaining / state.duration) : 0,
      label = action === "jump" && state.pips && !mountJump ? state.pips /* game.ts AIR: the air budget's pips on the Jump button (in place of the airtime's seconds) */ : action === "tool" && state.rounds /* tool-forms.ts ROUNDS: the round count stays up through the short shot cooldown */
      ? state.rounds
      : state.label != null
      ? state.label // ascetic-headdress.ts: the Viscera gauge on Attack (its fill, WAVE, or the ground's seconds)
      : cooling
      ? `${state.remaining.toFixed(state.remaining < 1 ? 1 : 0)}s`
      : action === "potion"
        ? `${POTIONS[state.tier]?.tag || ""}×${state.count}` // the tier's letter (H, M, E) beside the count: the plain Potion has none
        : state.mount
          ? state.name // Tim, 2026-11-18: a Triceratops attack names itself under its icon
        : action === "dodge"
          ? `${state.cost} STA`
          : state.essence != null
            ? `${state.essence} STA` // Essence Walk: a recovering spell casts for this much stamina
            : state.staCost != null
            ? `${state.staCost} STA` // the Cripple spells (cripple-spells.ts): what a cast costs
            : state.charges != null
              ? `×${state.charges}` // Aerial Step's charges held (spell-slots.ts slotReadiness)
              : "READY";
    hudSet(button,"--cooldown",`${Math.round(fraction * 100)}%`);
    hudSet(button,"class:cooling",cooling);
    hudSet(button,"class:unavailable",state.available === false);
    hudSet(button,"data-cooldown",label);
    if (action === "tool") hudSet(button,"class:empowered",state.empowered === true && !!state.rounds && !loadedRound(save)); /* gold count while empowered rounds are held */
    if (action === "tool") hudSet(button,"class:special-round",!!state.rounds && !!loadedRound(save)); /* the Boss Forge: a loaded special round's count, in teal */
    if (action === "tool") setKillFill(button, state.kill, state.killDuration); /* the Carbine's Kill Shot: its cooldown along the button's top (tool-forms.ts KILL_SHOT) */
    hudSet(button,"class:air",action === "jump" && !!state.pips && !mountJump); // AIR: the pips' own look (styles.css)
    hudSet(button,"aria-label",action === "tool" && state.kill != null ? `tool ${label}, Kill Shot ${state.kill > 0 ? `in ${Math.ceil(state.kill)}s` : "ready"}` : action === "jump" && mountJump ? `Jump: Triceratops ${mountJump.jump} ${label}` : action === "jump" && state.pips ? `Jump: ${state.air} of ${state.airMax} air moves left` : action === "potion" ? `Potion: ${POTIONS[state.tier]?.short || "Potion"} ×${state.count}` : `${action} ${label}`);
  }
  // Tim, 2026-11-18: riding a Triceratops, Jump reads as its landing (Stomp; the Silly Goose's Drill), and back to Jump on getting down.
  { const ab = hudEl('[data-action="interact"]'), h = game.mountHoldProgress?.() || 0; if (ab) { hudSet(ab, "class:holding", h > 0); hudSet(ab, "--hold", `${Math.round(h * 100)}%`); } } // hold Act: the call fills the button (MOUNT_RIDE.callHold)
  { const tb = hudEl('[data-action="tool"]'), key = isNunchaku(save.equipment?.secondary) ? "nunchaku" : ""; if (tb && key !== toolButtonIcon) { toolButtonIcon = key; if (TOOL_BUTTON_ICONS[key]) tb.innerHTML = `<span class="tool-icon">${TOOL_BUTTON_ICONS[key]}</span>Tool`; else tb.textContent = "Tool"; tb.classList.toggle("with-icon", !!TOOL_BUTTON_ICONS[key]); } } // the Tool button's icon (TOOL_BUTTON_ICONS)
  { const jb = hudEl('[data-action="jump"]'); if (jb) { hudSet(jb, "text", mountJump ? mountJump.jump : "Jump"); hudSet(jb, "class:mount-control", !!mountJump); } }
  { const pb = hudEl('[data-action="potion"]'); if (pb) hudSet(pb, "data-tier", potionToDrink(save)); } // release 339: the bottle takes the tier's colour
  // Release 261: the spell preset button shows which preset (1 or 2) is in the slots (the slots are lettered, so no clash).
  { const pb = hudEl('[data-action="preset"]'), n = String((save.magicSkills?.preset || 0) + 1); if (pb) { hudSet(pb, "text", n); hudSet(pb, "aria-label", `Spell preset ${n}: tap to switch`); hudSet(pb, "class:flash", !!game.presetFlashing?.(game.lastUpdateNow ?? now)); } } // MOVE_FEEL.presetHold: a swap (the button or a held Dodge) flashes the number
  // The Oculus's own button under the compass (2026-11-15): one tap switches the view. Teal toward Close View, amber back
  // (data-to); pressed while Close View shows; dimmed through its cooldown or where it cannot open (refreshOculusButton).
  { const ob = hudEl("#oculusButton"); if (ob) { const to = oculusTarget(game), wait = (game.oculusReadyAt || 0) > now; hudSet(ob, "data-to", to); hudSet(ob, "aria-pressed", to === "top" ? "true" : "false"); hudSet(ob, "class:look-on", closeViewLookActive()); hudSet(ob, "class:spent", wait); hudSet(ob, "aria-label", `Oculus: switch to ${to === "close" ? "Close View" : "the top-down view"}`); hudSet(ob, "title", `Oculus (O): ${to === "close" ? "Close View" : "top-down view"}`); } }
  // Release 874: stepping through the Oculus flashes an iris over the screen (styles.css #oculusWarp; none under Reduced Motion).
  if (game.oculusWarp && game.oculusWarp !== oculusWarpShown) { oculusWarpShown = game.oculusWarp; let w = $("#oculusWarp"); if (!w) { w = Object.assign(document.createElement("div"), { id: "oculusWarp" }); w.setAttribute("aria-hidden", "true"); w.style.setProperty("--oculus-warp", `${OCULUS.warpMs}ms`); $("#app").append(w); } w.classList.remove("on"); w.classList.toggle("top", oculusWarpShown.to === "top"); void w.offsetWidth; w.classList.add("on"); }
  // The four slots (release 113: A and B; 874: C; 2026-11-15: D, the utility place), lettered A-D left to right on screen
  // (SLOT_LABELS). Each shows its castable's symbol in its attribute colour, or its tool's icon. Build names what it will raise
  // now (release 283), REPAIR beside a damaged skiff, and is barred when nothing can be built; the Robot or Drone shows the
  // frame's state (release 507: DRONE, EMP, ON, OFF or seconds; SWAP when the other form is out). Release 874's utility button
  // drew these; any slot draws them now.
  for (const slot of SLOTS) { const action = SLOT_ACTIONS[slot], n = slotLabel(slot), util = slot === "d";
    const button = hudEl(`[data-action="${action}"]`), c = slotted(save, slot), t = !c && slotTool(save, slot); // release 309: Build or the item in A or B
    if (!button) continue;
    const fc = forgeControlOf(states[action]), mc = fc || (states[action]?.mount && TRICERATOPS_CONTROLS[action]); // Tim, 2026-11-18: riding a Triceratops, B/C/D are its attacks (2026-12-29: a forged mount's, its moves)
    if (mc) { const key = `mount:${mc.attack}`;
      if (button.dataset.slotKey !== key) { button.dataset.slotKey = key; const sym = Object.assign(document.createElement("span"), { className: "slot-sym mount-sym" }); sym.innerHTML = MOUNT_CONTROL_ICONS[mc.attack]; button.replaceChildren(sym, Object.assign(document.createElement("span"), { className: "slot-letter", textContent: n })); button.style.setProperty("--slot", MOUNT_CONTROL_COLOR); hudSet(button, "class:spent", false); hudSet(button, "data-kind", ""); }
      hudSet(button, "class:mount-control", true); hudSet(button, "class:mount-active", states[action].active === true); hudSet(button, "class:lantern-lit", false); setBuffFill(button, 0);
      if (fc) { const S = states[action]; hudSet(button, "class:cooling", S.remaining > 0); hudSet(button, "--cooldown", S.duration > 0 ? `${Math.round(100 * Math.min(1, S.remaining / S.duration))}%` : "0%"); }
      hudSet(button, "aria-label", fc ? `Slot ${n}: ${fc.who} ${fc.name}${states[action].available === false ? ", not ready" : ""}` : `Slot ${n}: Triceratops ${mc.name}, ${states[action].cost} stamina${states[action].available === false ? ", not ready" : ""}`); continue; }
    hudSet(button, "class:mount-control", false); hudSet(button, "class:mount-active", false);
    const droneOut = t?.tool === "robot" && frameState(save) === "drone" && !save.boat?.aboard; // the Robot slot shows the drone's icon while the drone is out
    const key = c ? c.key : t ? `tool:${t.tool}:${t.item || ""}${droneOut ? ":drone" : ""}` : "empty", toolIcon = t && UTILITY_TOOL_ICONS[droneOut ? "drone" : t.tool];
    if (toolIcon) { hudSet(button, "class:cooling", false); hudSet(button, "class:unavailable", false); hudSet(button, "--cooldown", "0%"); } // never set for these, unless the Triceratops borrowed the slot
    if (button.dataset.slotKey !== key) { button.dataset.slotKey = key;
      const sym = Object.assign(document.createElement("span"), { className: toolIcon && util ? "utility-icon" : "slot-sym", textContent: c ? c.symbol : t?.tool === "lantern" ? LANTERN.symbol : t ? "" : "+" });
      if (toolIcon) sym.innerHTML = toolIcon(); else if (t?.tool === "item") sym.innerHTML = ITEM_ICONS[t.item] || "?";
      button.replaceChildren(sym, Object.assign(document.createElement("span"), { className: "slot-letter", textContent: n }));
      button.style.setProperty("--slot", c ? c.color : t?.tool === "build" ? "#c08a52" : t?.tool === "lantern" ? LANTERN.color : t ? "#d8c49a" : "#76684e");
      if (util) hudSet(button, "data-utility", c ? "cast" : t ? t.tool : "empty");
      if (!toolIcon) { hudSet(button, "class:spent", false); hudSet(button, "data-kind", ""); } }
    let what = c ? c.name : t ? (t.tool !== "item" ? slotToolName(t) : t.item ? ITEM_NAMES[t.item] || t.item : "item (none chosen)") : "empty";
    if (c && MOVE_CAMERA.hint.ids.includes(c.id) && !closeViewShowing(game)) what += ` (${MOVE_CAMERA.hint.text}${input.lastDevice() === "pad" && settings.padBindings?.aim >= 0 ? input.glyphs(", hold [aim]") : ""})`; // traversal round 4: with a controller, the aim button's glyph // MOVE_CAMERA.hint: the aim mode is Close View's (the standard view keeps its tap and drag aim)
    if (t?.tool === "build") { const k = activeBuildKind(save), mend = !!game.mendTarget?.(); what = mend ? "repair the skiff" : k ? `build a ${BUILD.kinds[k].name.toLowerCase()}` : "Build (nothing to build with)"; hudSet(button, "data-cooldown", mend ? "REPAIR" : k ? k.toUpperCase() : ""); hudSet(button, "data-kind", k || "none"); hudSet(button, "class:spent", !mend && !k); }
    else if (t?.tool === "robot" || t?.tool === "drone") { const drone = t.tool === "drone", f = save.consumables?.submersible || 0, other = drone && !!save.mech?.active && !save.boat?.aboard && save.mech.mode !== "drone", robot = other ? "SWAP" : drone ? robotTag(save, "submersible") : frameTag(save) || robotTag(save, "submersible"); /* the other form is out: the press puts it away */ hudSet(button, "class:spent", !f && !robot); hudSet(button, "data-cooldown", robot || `×${f}`); what = `${drone ? "drone" : `robot, power suit, drone: ${FRAME_CYCLE.names[frameState(save)]}`}, ${robot || `${f} frame${f === 1 ? "" : "s"}`}`; }
    if (t?.tool === "item") hudSet(button, "data-cooldown", robotTag(save, t.item) || (t.item ? `×${SUPPLY_RECIPES[t.item] ? suppliesReady(save, t.item) : save.consumables?.[t.item] || 0}` : "ITEM")); // release 507
    if (t?.tool === "lantern") hudSet(button, "data-cooldown", lanternLit(save) ? "ON" : "OFF"); // the Lantern: lit or shuttered
    hudSet(button, "class:lantern-lit", t?.tool === "lantern" && lanternLit(save));
    setBuffFill(button, c ? spellOrSkillLeft(c.key) : 0); // release 313; 517: spells too
    hudSet(button,"aria-label",`Slot ${n}: ${what}${toolIcon ? "" : ` ${button.dataset.cooldown || ""}`}`);
  }
}
// Release 313: while a skill's effect runs, its button glows gold, and the gold drains away from the left as it ends.
// Release 517: a skill's buff (spell-slots buffLeft), or a cast spell's time left (Game.spellBuffLeft).
function spellOrSkillLeft(key) { const c = CASTABLES[key]; return c?.kind === "spell" ? game.spellBuffLeft(c.id) : c?.id === "rift-step" ? Math.max(buffLeft(save, key), game.riftFlashLeft()) : buffLeft(save, key); } // release 519: Rift Step flashes
// The Carbine's Kill Shot (tool-forms.ts KILL_SHOT) on the Tool button: a bar along its top refilling as the cooldown runs out
// (`left` s of `duration`), white with a glow while it is ready; nothing with any other tool (`left` null).
function setKillFill(button, left, duration) {
  const on = left != null; let bar = button.querySelector(".kill-fill");
  if (on && !bar) { bar = document.createElement("span"); bar.className = "kill-fill"; bar.setAttribute("aria-hidden", "true"); button.append(bar); }
  hudSet(button, "class:kill-shot", on); hudSet(button, "class:kill-ready", on && !(left > 0));
  if (bar) hudSet(bar, "--kill", String(on && left > 0 ? Math.round((1 - Math.min(1, left / (duration || 1))) * 50) / 50 : 1)); // how far it has recharged, in fiftieths
}
function setBuffFill(button, f) {
  let fill = button.querySelector(".buff-fill");
  if (f > 0 && !fill) { fill = document.createElement("span"); fill.className = "buff-fill"; fill.setAttribute("aria-hidden", "true"); button.append(fill); }
  hudSet(button, "class:buffing", f > 0); if (fill) fill.style.width = `${Math.round(f * 1000) / 10}%`;
}
let nextSlowUiRefresh = 0;
const sceneRuntime={active:null,plan:null,shot:0,started:0,revealSkip:false,image:null,wasPaused:false,pixel:null,lastNow:0};
// 2026-12-08 (Tim: "Yes, let's put it in the game"): a plan whose shots all name a pixel `scene` is drawn by the pixel
// engine on a canvas (pixel-story.ts), painted from tickScene on the main loop's clock: no timer of its own, so closing,
// skipping, pausing or backgrounding leaves nothing running. The painted atlas (`panel`) stays the fallback.
const SCENE_PIXEL_HIDE=["#sceneArt","#sceneActors",".scene-vignette"];
function pixelSceneStart(){const seq=storySequence(sceneRuntime.plan);if(!seq)return null;const root=$("#storyScene"),canvas=document.createElement("canvas");canvas.id="scenePixels";canvas.setAttribute("role","img");canvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;display:block;image-rendering:pixelated;z-index:1";root.prepend(canvas);for(const q of SCENE_PIXEL_HIDE)root.querySelector(q).hidden=true;root.querySelector(".scene-copy").style.cssText="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";$("#sceneSkip").style.cssText="position:absolute;z-index:2;right:12px;top:max(12px,env(safe-area-inset-top))";return{canvas,painter:createStoryPainter(canvas,seq,{reducedMotion:!!(settings.reduceMotion||settings.safeMode)})}}
function pixelSceneStop(){const p=sceneRuntime.pixel;if(!p)return;sceneRuntime.pixel=null;p.painter.stop();p.canvas.remove();const root=$("#storyScene");for(const q of SCENE_PIXEL_HIDE)root.querySelector(q).hidden=false;root.querySelector(".scene-copy").style.cssText="";$("#sceneSkip").style.cssText=""}
function pixelSceneDraw(now){const p=sceneRuntime.pixel;if(p)p.painter.draw(p.painter.shotStart(sceneRuntime.shot)+Math.max(0,now-sceneRuntime.started)/1000)}
function scenePanelPosition(panel){return{0:["0%","0%"],1:["100%","0%"],2:["0%","100%"],3:["100%","100%"]}[panel]||["0%","0%"]}
function startScene(id,{replay=false}={}){const plan=scenePlaybackPlan(save,id,{reduceMotion:settings.reduceMotion||settings.safeMode,quality:currentQuality(),replay});if(!plan)return false;sceneFadeUpCancel();sceneRuntime.active=id;sceneRuntime.plan=plan;sceneRuntime.shot=plan.startShot||0;sceneRuntime.started=performance.now();sceneRuntime.revealSkip=false;sceneRuntime.wasPaused=game.paused;sceneRuntime.lastNow=sceneRuntime.started;sceneRuntime.pixel=hasPixelStory(plan)?pixelSceneStart():null;if(!sceneRuntime.pixel){sceneRuntime.image=new Image();sceneRuntime.image.src="./assets/story-scenes-v1.png"}game.setPaused(true,performance.now());showSceneShot();return true}
function showSceneShot(){if(sceneRuntime.pixel){const shot=sceneRuntime.plan.shots[sceneRuntime.shot],p=sceneRuntime.pixel;$("#storyScene").hidden=false;p.canvas.setAttribute("aria-label",`${sceneRuntime.plan.title}: ${shot.caption}`);$("#sceneTitle").textContent=sceneRuntime.plan.title;$("#sceneCaption").textContent=shot.caption;$("#sceneSkip").hidden=!sceneRuntime.revealSkip;p.painter.refit();pixelSceneDraw(performance.now());return}const root=$("#storyScene"),shot=sceneRuntime.plan.shots[sceneRuntime.shot],[x,y]=scenePanelPosition(shot.panel),actors=$("#sceneActors");root.hidden=false;$("#sceneArt").style.backgroundImage="url('./assets/story-scenes-v1.png')";root.dataset.effect=shot.effect;root.dataset.camera=shot.camera;root.style.setProperty("--scene-duration",`${shot.duration}ms`);$("#sceneArt").style.setProperty("--scene-x",x);$("#sceneArt").style.setProperty("--scene-y",y);$("#sceneArt").setAttribute("aria-label",`${sceneRuntime.plan.title}: ${shot.caption}`);actors.replaceChildren();for(const cue of shot.choreography||[]){const actor=document.createElement("div");actor.className="scene-actor";actor.dataset.actor=cue.actor;actor.dataset.cue=cue.cue;actor.style.setProperty("--actor-x",`${cue.to?.[0]??50}%`);actor.style.setProperty("--actor-y",`${cue.to?.[1]??55}%`);actor.textContent=cue.actor==="wayfarer"?"◆":"◇";actors.append(actor)}$("#sceneTitle").textContent=sceneRuntime.plan.title;$("#sceneCaption").textContent=shot.caption;$("#sceneSkip").hidden=!sceneRuntime.revealSkip}
// The hand back to play (2026-12-29, Tim: the scene closes to black): the empty black panel fades away over SCENE_FADE_UP_MS
// as play resumes under it, so the world comes up from black instead of popping in. A scene starting meanwhile cancels it.
const SCENE_FADE_UP_MS=650;let sceneFadeUp=0;
function sceneFadeUpStart(){const root=$("#storyScene");clearTimeout(sceneFadeUp);root.classList.add("scene-closing");sceneFadeUp=setTimeout(()=>{root.hidden=true;root.classList.remove("scene-closing")},SCENE_FADE_UP_MS)}
function sceneFadeUpCancel(){clearTimeout(sceneFadeUp);$("#storyScene").classList.remove("scene-closing")}
function finishScene(){const replay=sceneRuntime.plan?.replay,id=sceneRuntime.active;if(!replay)commitScene(save,id);pixelSceneStop();sceneFadeUpStart();$("#sceneArt").style.backgroundImage="none";$("#sceneActors").replaceChildren();sceneRuntime.image=null;sceneRuntime.active=null;sceneRuntime.plan=null;if(!sceneRuntime.wasPaused)game.setPaused(false,performance.now());persist()}
function tickScene(now){if(!sceneRuntime.active){const pending=save.scenes?.pending;if(pending)startScene(pending.sceneId);return false}const gap=now-(sceneRuntime.lastNow||now);sceneRuntime.lastNow=now;if(gap>250||pausePanel.open)sceneRuntime.started+=gap; // the shot clock holds while paused or in the background
  const shot=sceneRuntime.plan.shots[sceneRuntime.shot];if(now-sceneRuntime.started>=shot.duration){sceneRuntime.shot++;if(sceneRuntime.shot>=sceneRuntime.plan.shots.length)finishScene();else{sceneRuntime.started=now;if(!sceneRuntime.plan.replay){const pending=save.scenes?.pending;if(pending){pending.shot=sceneRuntime.shot;pending.elapsed=0}persist()}showSceneShot()}}if(sceneRuntime.active)pixelSceneDraw(now);return true}
$("#storyScene").onclick=()=>{if(!sceneRuntime.active)return;if(!sceneRuntime.revealSkip){sceneRuntime.revealSkip=true;showSceneShot()}else finishScene()};$("#sceneSkip").onclick=e=>{e.stopPropagation();finishScene()};
// Release 167: between frames, generate the sections the next crossing's compass cues will ask about, so crossing into
// a new section no longer generates five to ten of them inside one frame. Idle time is used while it lasts; a busy
// phone with none still gets one section every 300 ms.
const whenIdle = typeof requestIdleCallback === "function" ? (fn) => requestIdleCallback(fn, { timeout: 300 }) : (fn) => setTimeout(() => fn(null), 300);
let compassWarmFor = null, compassWarming = false;
function compassWarmKey() { return game.area === "overworld" ? `${save.seed}:${save.worldGeneration}:${game.rx},${game.ry}` : null; }
function warmCompassSignals() {
  const key = compassWarmKey();
  if (!key || key === compassWarmFor || compassWarming) return;
  compassWarming = true;
  whenIdle(function step(deadline) {
    try {
      if (compassWarmKey() !== key) { compassWarming = false; return; } // moved on: the next frame starts again from there
      let done = warmWayfindingSignals(save.seed, game.rx, game.ry, save.worldGeneration, 1, save);
      while (!done && deadline && !deadline.didTimeout && deadline.timeRemaining() > 4) done = warmWayfindingSignals(save.seed, game.rx, game.ry, save.worldGeneration, 1, save);
      if (done) { compassWarmFor = key; compassWarming = false; }
      else whenIdle(step);
    } catch (error) { compassWarmFor = key; compassWarming = false; console.warn("Compass warm-up failed", error); }
  });
}
// Perf pack (perf P7): while a Void Walker is in the section, its neighbours' terrain is laid in idle time (Game.warmSpillTerrain).
let spillWarmFor = null, spillWarming = false;
function warmSpillTerrain() {
  const key = compassWarmKey();
  if (!key || key === spillWarmFor || spillWarming) return;
  if (game.warmSpillTerrain(false)) return; // nothing to warm here (no Void Walker); asked again next frame
  spillWarming = true;
  whenIdle(function step() {
    try { if (compassWarmKey() !== key) { spillWarming = false; return; } if (game.warmSpillTerrain()) { spillWarmFor = key; spillWarming = false; } else whenIdle(step); }
    catch (error) { spillWarmFor = key; spillWarming = false; console.warn("Supernova warm-up failed", error); }
  });
}
// Perf spikes (Tim's r937 probe): near a section edge, the section beyond it is generated in idle time (Game.warmCrossingTerrain),
// so the crossing's frame copies kept terrain instead of generating it. One section per idle slice, and only the edges near.
// Asked every frame without allocating: which map and edges were last laid ahead for.
const crossWarmFor = { map: null, mask: 0 }; let crossWarming = false, crossWarms = 0;
function warmCrossingTerrain() {
  if (crossWarming) return;
  const mask = game.crossingEdgeMask?.() || 0; if (!mask || (crossWarmFor.map === game.map && crossWarmFor.mask === mask)) return;
  const map = game.map; crossWarming = true;
  whenIdle(function step() {
    try { if (game.map !== map || game.crossingEdgeMask() !== mask) { crossWarming = false; return; } crossWarms++; if (game.warmCrossingTerrain()) { crossWarmFor.map = map; crossWarmFor.mask = mask; crossWarming = false; } else whenIdle(step); }
    catch (error) { crossWarmFor.map = map; crossWarmFor.mask = mask; crossWarming = false; console.warn("Crossing warm-up failed", error); }
  });
}
// The Relic Hunter's lane answers (relic-hunter-run.ts relicLaneWarm): whether a crossing it would lead her through lands on open
// sea needs the next section's terrain, so it is asked here in idle time, one a slice, never in the look after a crossing.
let laneWarming = false;
function warmRelicLanes() {
  if (laneWarming || !game.relicHunt?.seaQ?.length) return;
  laneWarming = true;
  whenIdle(function step() {
    try { if (relicLaneWarm(game)) laneWarming = false; else whenIdle(step); }
    catch (error) { laneWarming = false; if (game.relicHunt) game.relicHunt.seaQ = []; console.warn("Relic Hunter lane warm-up failed", error); }
  });
}
// Viewport Closed (Tim, 2026-11-04). The Game holds a dead Wayfarer for a short beat of the fall (deathBeat), then recovers
// at the rest point exactly as before. viewportFrame tracks it: at the recovery it keeps a snapshot of the last frame
// (the fall), shows VIEWPORT CLOSED, light static and the fade to black over it with the world frozen, then re-opens on the
// rest point, shifting the world's clocks by the frozen time (so the recovery's protection is still there). Nothing of it
// is saved: a reload at any point lands at the rest point, or, inside the beat, dies and recovers once.
let viewportSeq = null, viewportKnownDeaths = Number(save.worldFlags?.deaths) || 0, viewportNoiseKey = "";
const viewportArt = { snapshot: null, sw: 0, sh: 0, noise: [], scan: null }, viewportLiveArt = { snapshot: null, sw: 0, sh: 0, noise: null, scan: null };
function viewportReduced() { return !!(settings.reduceMotion || settings.safeMode); }
function viewportCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function viewportPrepare() {
  const quality = currentQuality(), q = VIEWPORT_CLOSED.quality[quality] || VIEWPORT_CLOSED.quality.balanced, aspect = Math.round(innerHeight / Math.max(1, innerWidth) * 10) / 10, key = `${quality}:${aspect}`;
  if (key !== viewportNoiseKey) { viewportNoiseKey = key; viewportArt.noise = viewportNoiseFrames(viewportCanvas, quality, aspect); }
  if (!viewportArt.scan) { const c = viewportCanvas(1, 3), x = c.getContext("2d"); x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(0, 2, 1, 1); viewportArt.scan = ctx.createPattern(c, "repeat"); }
  const sw = Math.max(1, Math.round(canvas.width * q.snapshot)), sh = Math.max(1, Math.round(canvas.height * q.snapshot));
  if (!viewportArt.snapshot) viewportArt.snapshot = viewportCanvas(sw, sh);
  else if (viewportArt.snapshot.width < sw || viewportArt.snapshot.height < sh) { viewportArt.snapshot.width = Math.max(sw, viewportArt.snapshot.width); viewportArt.snapshot.height = Math.max(sh, viewportArt.snapshot.height); }
  viewportArt.sw = sw; viewportArt.sh = sh;
}
function viewportEnd() {
  viewportSeq = null; viewportKnownDeaths = Number(save.worldFlags?.deaths) || 0;
  document.body.classList.remove("viewport-closed");
  input.reset(); last = performance.now();
  updateMessage(game.messageLine?.() ?? game.message, true);
}
function viewportFrame(dt, now) {
  try {
    const deaths = Number(save.worldFlags?.deaths) || 0;
    const ev = viewportClosedTick(viewportSeq, { dt, fallen: !!game.fallen, live: !!game.fallen?.live, deaths, known: viewportKnownDeaths, reduceMotion: viewportReduced() });
    viewportSeq = ev.seq;
    if (ev.start) { viewportPrepare(); document.body.classList.add("viewport-closed"); }
    if (ev.snap) { const s = viewportArt.snapshot.getContext("2d"); s.setTransform(1, 0, 0, 1, 0, 0); s.imageSmoothingEnabled = true; s.drawImage(canvas, 0, 0, viewportArt.sw, viewportArt.sh); }
    if (ev.release && viewportSeq) shiftClocks(game, viewportSeq.frozen * 1000); // release 788's one clock list: the respawn's protection outlasts the black
    if (ev.end) { viewportEnd(); return null; }
    return viewportSeq ? viewportClosedStage(viewportSeq, viewportReduced()) : null;
  } catch (error) { console.warn("Viewport Closed sequence ended early", error); if (viewportSeq) viewportEnd(); return null; }
}
function captureReopenFrame(dt){if(!captureReopen||viewportSeq)return captureReopen=null;captureReopen.t+=Math.max(0,Math.min(.25,dt));const st=viewportReopenStage(captureReopen.t,viewportReduced());if(st.phase==="done"){captureReopen=null;return null;}return st;}
function frame(now) {
  try {
  probeInterval = now - last;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); // release 736 (review F9): a frame stamped before resume() set `last` gave a negative step
  recordPerf("frame", now - last);
  last = now;
  measured("input",()=>input.update(dt, !!game.paused)); // a controller is read only while one is connected, and paused only its Start
  { const lk = input.padLook(), lockPress = input.consume("lock"), padMenu = input.menuRoot(), menuPoint = input.consume("menuPoint"); if (padMenu) padMenuCursorFrame(padMenu, menuPoint, dt, now); else if (closeViewShowing(game)) { padCursorHide(); if (lk.x || lk.y) closeViewPadLook(game, lk.x, lk.y, dt, now); if (lockPress) closePan.lock?.click(); } else padStandardFrame(lockPress, dt, now); } // the right stick turns the Close View camera; its click is the lock-on. The standard view: the stick moves a cursor and the click taps under it, or cycles the strongest foes (PAD_STANDARD)
  closeViewLookActions(game, input.state); // Look mode ends on Attack, Dodge, a spell (Rift Step too) or the Tool; Action and Jump keep it
  // Release 199: while a Glimpse plays nothing else runs: no keys, no update, whatever has tried to resume the game.
  if (glimpseRun || theatreRun) { game.setPaused(true, now); return; } // and while the Scene Theatre plays (2026-12-08)
  if (captureScenes.running) { game.setPaused(true, now); return; } // and while a capture scene plays (capture-scene-run.ts)
  if (throneRun) { game.setPaused(true, now); return; } // and while the Throne plays (2026-12-31)
  if (input.consume("pause")) game.paused ? resume() : pause();
  if (viewportSeq) input.reset(); // Viewport Closed: everything but pause is ignored until the Wayfarer wakes
  if (input.consume("map")) openSection("world", "atlas"); // menus phase 4: Map opens World, Journal opens Quests, Pack the Pack; phase 5: Map always on the Atlas
  if (input.consume("journal")) openSection("quests");
  if (input.consume("menu")) openSection("pack");
  if (input.consume("talk")) openSpiderTalk(); // hold Pack (input.ts holdOrTap; hunter-watch.ts PACK_HOLD)
  if(tickScene(now))return;
  if(captureScenes.frame(now))return; // a capture scene's moment: it plays once play is calm (capture-scene-run.ts)
  const viewportBefore = viewportSeq ? viewportClosedStage(viewportSeq, viewportReduced()) : null;
  // Release 281 (Tim's Dodge probes): the probe records what became of every Dodge press: dodged (and how far), or why not.
  const dodgeAsked = probe.running && input.state.dodge; if (dodgeAsked) probeDodge.before(game.player, now); // the Briar Stag fight stutter (diagnostic-probe.ts createDodgeWatch): one event a press, the whole dodge's ground
  if (!viewportBefore || viewportBefore.world) measured("update", () => simClockStep(simClock, game, dt, now, (stepDt, stepNow) => { const steer = !viewportSeq && closeViewSteer(game, input.state, stepNow); if (steer) closeViewFeel(game, input.state, stepNow); /* CLOSE_VIEW_FEEL: the eased stick, the jump buffer and coyote time */ try { game.update(stepDt, viewportSeq ? VIEWPORT_QUIET_INPUT : input, stepNow); } finally { if (steer) closeViewUnsteer(input.state); } })); /* feel pass 1 (sim-clock.ts): the clamped frame dt feeds fixed 60 Hz steps, each at its own time */ // Close View: movement relative to the view
  duelSounds(); // the dino duel's sounds of battle (battle-sfx.ts)
  listenerSounds(); // the Listener's fight (battle-sfx.ts LISTENER_SOUNDS)
  stormSounds(); // the Stormwheel's thunder (battle-sfx.ts stormCue)
  annexSounds(); // a treasure annex opening (treasure-annex-state.ts ANNEX_CUES)
  if (game.padRumble) { input.rumble(game.padRumble); game.padRumble = 0; } // traversal round 4: a controller's pulse for the frame's strongest moment (input.ts PAD_RUMBLE; never paused or hidden)
  if (game.gourdBuzz) { game.gourdBuzz = 0; if (!settings.safeMode) navigator.vibrate?.(BENDERS_GOURD.cue.vibrateMs); } // the Bender's Gourd: a light buzz at the medium and full points
  if (game.parryCue) { game.parryCue = false; playNoticeSound("parry"); } // Power Aegis: a perfect parry's ring (hit-cast-passives.ts POWER_AEGIS)
  if (probe.running) { const refused = dodgeAsked ? probeDodge.after(game.player, now, !input.state.dodge) : null, dodged = probeDodge.end(game.player, now); if (refused) probe.event("dodge", refused); if (dodged) probe.event("dodge", dodged); }
  closeViewLookGuard(game); // Look mode ends with a new area, death or leaving Close View (the pause menu, Pack, Map and Journal end it as they open)
  if (game.paused) return;
  const viewportStage = viewportFrame(probeInterval / 1000, now) || captureReopenFrame(probeInterval / 1000);
  warmCompassSignals();
  warmSpillTerrain();
  warmCrossingTerrain();
  warmRelicLanes();
  // Feel pass 1 (pre-warm): a floor just loaded whose Close View walls are not built yet keeps the last frame on screen for one
  // frame, and the walls are built in a task of their own, so the floor's load and the walls' build fall in different frames.
  const holdForWalls = !viewportStage && game.map !== prewarmHeld && closeViewPrewarmDue(game);
  if (holdForWalls) { const g0 = game; prewarmHeld = game.map; setTimeout(() => { try { if (g0 === game) prewarmCloseView(game); } catch (error) { console.warn("Close View pre-warm failed", error); } }, 0); }
  if (!holdForWalls) measured("render", () => {
    const timed = renderTimings.on = probe.running;
    if (timed) { probeRenderExtra.effects = probeRenderExtra.viewport = 0; if (viewportStage && !viewportStage.world) renderTimings.ground = renderTimings.world = renderTimings.overlay = renderTimings.view = renderTimings.groundImage = 0; } // perf spikes: no part carries over from a frame before
    const tr = timed ? performance.now() : 0;
    if (!viewportStage || viewportStage.world) simClockDraw(simClock, game, () => { /* feel pass 1: drawn between the last two steps; every position is put back after */
      render(ctx, game, innerWidth, innerHeight, now);
      drawDungeonSystems();
      drawRangedEffects();
      if (timed && renderTimings.endedAt >= tr) probeRenderExtra.effects = performance.now() - renderTimings.endedAt; // what is drawn after render() returned
    });
    const tv = timed && viewportStage ? performance.now() : 0;
    if (viewportStage) drawViewportClosed(ctx, viewportStage, innerWidth, innerHeight, viewportSeq?.t || 0, viewportStage.live ? Object.assign(viewportLiveArt, { snapshot: canvas, sw: canvas.width, sh: canvas.height, noise: viewportArt.noise, scan: viewportArt.scan }) : viewportArt, currentQuality());
    if (tv) probeRenderExtra.viewport = performance.now() - tv;
  });
  if (!viewportSeq) updateMessage(game.messageLine?.() ?? game.message); // the recovery's message waits until the Wayfarer wakes
  measured("hud", () => {
    updateHud(now);
    updateNavigationCompass();
  });
  if (now >= nextSlowUiRefresh) {
    nextSlowUiRefresh = now + 100;
    measured("notices",updateWorldNotices);
    $("#place").textContent =
      game.area === "dungeon"
        ? game.map.name
        : game.rx === 0 && game.ry === 0
          ? "Ember Refuge"
          : `Cinder Verge · ${game.rx}, ${game.ry}`;
    const buffs = [];
    if (game.guardRemaining > 0)
      buffs.push(`IRONBARK ${Math.ceil(game.guardRemaining)}s`);
    if (game.magicBuffRemaining > 0)
      buffs.push(`LUMEN SURGE ${Math.ceil(game.magicBuffRemaining)}s`);
    {const pa=powerAegisLeft(game,game.lastUpdateNow||0);if(pa>0)buffs.push(`POWER AEGIS ${(pa/1000).toFixed(1)}s`);}
    {const ma=mysticArmorLeft(game);if(ma>0)buffs.push(`MYSTICAL ARMOR ${ma.toFixed(1)}s`);{const hl=hungerLabel(game);if(hl)buffs.push(hl);const pf=perfectStacks(game);if(pf>0&&isAtlasStone(save.equipment?.primary))buffs.push(`PERFECT STRIKE +${Math.round(pf*ATLAS.perfect.per*100)}%`);} /* the Atlas Stone (atlas-stone.ts) */const sn=sensesStacks(game);if(sn>0&&isSkyHammer(save.equipment?.primary))buffs.push(`HEIGHTENED SENSES +${Math.round(sensesBonus(sn)*100)}%`);const tg=groundLeft(game);if(tg>0)buffs.push(`TAINTED GROUND ${tg.toFixed(1)}s`);} // the Storm Winder's awakened armour; the Sky Crash's attack speed // Power Aegis (hit-cast-passives.ts): the parry's empowerment
    if(save.meal)buffs.push(`MEAL ${mealLeft(save.meal)}`); // release 447
    {const run=game.area==="dungeon"&&marginRun(save,game.areaId());if(run?.perks?.length)buffs.push(`MARGINALIA ${run.perks.map(id=>MARGINALIA[id]?.name||id).join(", ")}`)} // release 459
    if(save.bleed?.left>0)buffs.push(`BLEED ${Math.ceil(save.bleed.left)}s · STILL ${Math.floor(save.bleed.still||0)}/${BLEED.stillSeconds}`); // the Spinosaurus's bleed (bleed.ts): stand still to stop it
    if(save.elites?.status?.poison>0)buffs.push(`POISON ${Math.ceil(save.elites.status.poison)}s`);if(game.playerFire?.left>0)buffs.push(`BURNING ${Math.ceil(game.playerFire.left)}s`);{const nw=game.lastUpdateNow||0,cu=(game.player?.confusedUntil||0)-nw;if(cu>0)buffs.push(`CONFUSED ${Math.ceil(cu/1000)}s`);for(const c of game.player?.curses||[]){const l=c.until-nw;if(l>0)buffs.push(`${game.curseFlash?.id===c.id&&nw-game.curseFlash.at<600?'✕ ':''}${curseDef(c.id)?.label||c.id} ${Math.ceil(l/1000)}s`);}}/* release 731; 737: each haunt curse, flashing ✕ when it refuses a press *//* release 708 */if(game.frenzy?.active)buffs.push(`FRENZY ${Math.ceil(game.frenzy.left)}s · ${game.frenzy.cure}/${FRENZY.cure}`);else if(game.frenzy?.build>0)buffs.push(`FRENZY ${game.frenzy.build}/${FRENZY.build}`);/* release 710 */
    if(probe.running){const left=Math.ceil(probe.remaining);buffs.push(`PROBE ${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`)}
    $("#buff").textContent = buffs.join(" · ");
  }
  if (autosaveDue(clock += dt, saveWanted, fightNow)) persist(); // persistence.ts AUTOSAVE: 8 s calm, 30 s in a fight
  } catch(error) {
    console.error("Infinite Corridor frame recovered from an error",error);
    game.message="The Corridor stuttered, then found its rhythm again.";
    // Release 126: an overlay that throws while opening (Pack, Map, Journal) falls back to the pause menu (release 145:
    // which now names the error).
    recoverOverlay(error);
  } finally {
    requestAnimationFrame(frame);
    // Only real play counts: frames while paused, in a menu or hidden are left out of the probe.
    if (probe.running) { try { if (!game.paused && !document.hidden && ![pausePanel,atlas,panel,journal,optionsPanel].some((d)=>d.open)) probeSample(probeInterval); else { probePhases = {}; probePrevious = null; } } catch (error) { console.warn("Probe sample failed", error); } }
  }
}
$("#resume").onclick = resume; // menus phase 4: the hub's tiles are wired with the hub (openSection)
$("#optionsButton").onclick = () => openSection("options");
$("#optionsClose").onclick = () => optionsPanel.close();
$("#journalClose").onclick = () => journal.close();
$("#creatureViewerClose").onclick=()=>$("#creatureViewer").close();
$("#close").onclick = () => panel.close();
$("#mapClose").onclick = () => atlas.close();
$("#mapWayglassSelect").onchange=()=>{const key=$("#mapWayglassSelect").value,stone=selectedWaystone(),c=save.checkpoints?.[key]||(stone&&{rx:stone.cx,ry:stone.cy});if(!c)return;/* Waystone warp: a Waystone shows its Pentagon */if(mapView.overview){mapView.overview=false;mapView.zoom=Math.max(mapView.zoom,pageZoom(...atlasViewSize()));updatePageBar()}/* Atlas pages: the list's choice is shown on the map */mapView.chosen=true;mapView.x=c.rx;mapView.y=c.ry;showMapDetail(c.rx,c.ry);drawMap()};
$("#mapModeToggle").onclick=()=>{mapMode=mapMode==="dungeon"?"atlas":"dungeon";mapView.x=game.rx;mapView.y=game.ry;updateMapModeUI();if(mapMode==="atlas")showMapDetail(game.rx,game.ry);drawMap()};
$("#dungeonLevelSelect").onchange=()=>{updateMapModeUI();drawMap()};
$("#mapCenter").onclick = () => {
  if(mapMode==="dungeon")return;
  if(mapView.overview){mapView.overview=false;updatePageBar()} // Atlas pages: Center goes back to the map, on you
  mapView.x = game.rx;
  mapView.y = game.ry;
  drawMap();
};
$("#mapPlus").onclick = () => {
  if(mapMode==="dungeon")return;
  if(mapView.overview){if(overviewZoom(atlasOv,ATLAS_ZOOM.step)==="page"&&!atlasStepTier(-1)){const p=atlasCentrePage();openAtlasPage(p.px,p.py,{tier:atlasTier})}else drawMap();return} // Atlas pages: back in, a page scale down, then to the page at the centre
  mapView.zoom = clampZoom(mapView.zoom * ATLAS_ZOOM.step);
  drawMap();
};
$("#mapMinus").onclick = () => {
  if(mapMode==="dungeon")return;
  if(mapView.overview){if(atlasOv.cell<=atlasOv.least+1e-6&&atlasStepTier(1))return;overviewZoom(atlasOv,1/ATLAS_ZOOM.step);drawMap();return} // Atlas pages: smaller folios, down to the whole journey, then a page scale up
  if(mapView.zoom<=ATLAS_ZOOM.min){enterAtlasPages();return} // Atlas pages: one step past the widest world view
  mapView.zoom = clampZoom(mapView.zoom / ATLAS_ZOOM.step);
  drawMap();
};
$("#mapUnstick").onclick = () => {
  if (performance.now() - atlasOpenedAt < 500) return;
  const moved = game.unstick(performance.now());
  persist();
  if (moved) resume();
  else $("#mapDetail").textContent = game.message;
};
$("#mapTravel").onclick = () => {
  if (performance.now() - atlasOpenedAt < 500) return;
  const key = selectedWayglassKey(), stone = game.sigilWayOut() ? null : selectedWaystone(); // inside: the sigil, whatever is picked
  if (stone && (sigilAtlas || game.rite)) { $("#mapDetail").textContent = CROSSING_SIGIL.messages.waystone; return; } // a Crossing Sigil never targets a Waystone
  if (stone) { const warped = game.travelToWaystone(stone.key); persist(); if (warped) resume(); else { $("#mapDetail").textContent = game.message; drawMap(); } return; } // Waystone warp: refused wherever Wayglass travel is (game.ts WAYSTONE_WARP)
  const travelled=game.area === "dungeon" || sigilAtlas || game.rite
    ? game.useCrossingSigil(save.checkpoints?.[key] ? key : null) // release 449: on to the chosen Wayglass (CROSSING_SIGIL: from anywhere)
    : game.travelToCheckpoint(save.checkpoints?.[key] ? key : null);
  persist();
  if(travelled)resume();
  else{$("#mapDetail").textContent=game.message;drawMap()}
};
$("#mapHome").onclick = () => {
  if (performance.now() - atlasOpenedAt < 500) return;
  const travelled = game.returnHome(); // refused in the Rite of Ascendancy (ASCENDANCY.messages.sealed)
  persist();
  if (travelled) resume();
  else { $("#mapDetail").textContent = game.message; drawMap(); }
};
// Atlas pages: the page bar (Pages, the four folio steps, My page) and the Wayglass finder.
$("#mapPages").onclick=()=>{if(mapMode==="dungeon")return;if(wayglassFinderOpen())setWayglassFinder(false);if(mapView.overview){const p=atlasCentrePage();atlasOpenOrDescend(p.px,p.py)}else enterAtlasPages()};
for(const[id,dx,dy]of[["mapPageW",-1,0],["mapPageN",0,-1],["mapPageS",0,1],["mapPageE",1,0]])$("#"+id).onclick=()=>{if(mapMode==="dungeon")return;if(wayglassFinderOpen())setWayglassFinder(false);if(mapView.overview){atlasOv.x+=dx;atlasOv.y+=dy;drawMap();return}const p=pageOf(mapView.x,mapView.y);openAtlasPage(p.px+dx,p.py+dy,{onTarget:false})};
$("#mapMyPage").onclick=()=>{if(mapMode==="dungeon")return;if(wayglassFinderOpen())setWayglassFinder(false);const p=pageOf(game.rx,game.ry);openAtlasPage(p.px,p.py,{onTarget:false})};
$("#mapFinder").onclick=()=>{if(mapMode==="dungeon")return;setWayglassFinder(!wayglassFinderOpen());if(!wayglassFinderOpen())drawMap()};
$("#mapLabels").onclick=()=>{atlasMarks=!atlasMarks;try{localStorage.setItem(ATLAS_MARKS_KEY,atlasMarks?"1":"0")}catch{}updatePageBar();drawMap()}; // the page labels on or off: the mural alone
$("#mapFinderClose").onclick=()=>{setWayglassFinder(false);drawMap()};
$("#mapFinderFilter").oninput=()=>renderWayglassFinder();
$("#mapRelays").onclick=()=>{relayOverlay=!relayOverlay;$("#mapRelays").setAttribute("aria-pressed",String(relayOverlay));drawMap()};
$("#mapWaypoint").onclick=()=>{const selected=mapView.selected;if(!selected||!mapView.chosen||!save.explored[`${selected.rx},${selected.ry}`])return;const same=save.manualWaypoint?.rx===selected.rx&&save.manualWaypoint?.ry===selected.ry;save.manualWaypoint=same?null:{kind:"section",area:"overworld",rx:selected.rx,ry:selected.ry,label:`Section ${selected.rx}, ${selected.ry}`};navigationCache.key=null;updateMapWaypointButton();showMapDetail(selected.rx,selected.ry);drawMap();persist()};
for (const [id, dx, dy] of [
  ["mapN", 0, -1],
  ["mapS", 0, 1],
  ["mapW", -1, 0],
  ["mapE", 1, 0],
])
  $("#" + id).onclick = () => {
    if(mapMode==="dungeon")return;
    if(mapView.overview){atlasOv.x+=dx;atlasOv.y+=dy;drawMap();return} // Atlas pages: a folio a step
    const step = panStep(mapView.zoom, mapCanvas.clientWidth || 600); // release 205: a third of the view at any zoom
    mapView.x += dx * step;
    mapView.y += dy * step;
    drawMap();
  };
mapCanvas.onclick = (e) => {
  if(mapMode==="dungeon"){
    if(game.area!=="dungeon")return;
    const rect=mapCanvas.getBoundingClientRect();
    const x=e.clientX-rect.left,y=e.clientY-rect.top;
    let pick=null,distance=Infinity;
    for(const hit of dungeonDoorMapHits){const d=Math.hypot(x-hit.x,y-hit.y);if(d<=hit.radius&&d<distance){pick=hit.door;distance=d}}
    if(pick)toggleDungeonMapDoor(pick);
    return;
  }
  if (suppressMapClick) {
    suppressMapClick = false;
    return;
  }
  if (mapView.overview) { const r = mapCanvas.getBoundingClientRect(), p = overviewPageAt(atlasPages(), atlasOv, r.width, r.height, e.clientX - r.left, e.clientY - r.top); if (p) atlasOpenOrDescend(p.px, p.py); return; } // Atlas pages: a tapped folio opens
  const r = mapCanvas.getBoundingClientRect(),
    cell = sectionPixels(mapView.zoom),
    fx = mapView.x + (e.clientX - r.left - r.width / 2) / cell, fy = mapView.y + (e.clientY - r.top - r.height / 2) / cell,
    // ATLAS_WAYGLASS_TAP (Tim, 2026-12-27): zoomed out, a tap near a Wayglass marker means that Wayglass, however far out.
    snap = worldView(mapView.zoom) ? wayglassAtTap(save.checkpoints, atlasWayglassSites(), fx, fy, cell) : null,
    rx = snap ? snap.rx : mapView.x + Math.floor((e.clientX - r.left - r.width / 2 + cell / 2) / cell),
    ry = snap ? snap.ry : mapView.y + Math.floor((e.clientY - r.top - r.height / 2 + cell / 2) / cell);
  // Release 205: a second tap on the same section within a moment zooms in on it.
  const now = performance.now(), again = lastMapTap && now - lastMapTap.at < 350 && lastMapTap.rx === rx && lastMapTap.ry === ry;
  lastMapTap = again ? null : { at: now, rx, ry };
  if (again) { mapView.x = rx; mapView.y = ry; mapView.zoom = clampZoom(Math.max(mapView.zoom * 2.2, ATLAS_ZOOM.detail)); }
  if (save.explored[`${rx},${ry}`]) { mapView.chosen = true; showMapDetail(rx, ry); } // release 279: a tapped section is a choice
  // Release 213 (Tim): a tapped section with a Wayglass is chosen for travel and the Travel button comes into view.
  { const k = atlasWayglassNear(rx, ry); if (k) { const sel = $("#mapWayglassSelect"); if (![...sel.options].some((o) => o.value === k)) refreshWayglassDestinations(); sel.value = k; updateMapTravelButton(); } } // release 443 (Tim: "when I select a section that has a Wayglass... it should just automatically populate the... travel to Wayglass")
  if (atlasWayglassNear(rx, ry) && game.area !== "dungeon") { const b = $("#mapTravel"); b.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); b.classList.remove("ready"); void b.offsetWidth; b.classList.add("ready"); }
  drawMap();
  persist();
};
let lastMapTap = null;
mapCanvas.addEventListener("wheel", (e) => { if (mapMode === "dungeon") return; e.preventDefault();
  if (mapView.overview) { if (e.deltaY > 0 && atlasOv.cell <= atlasOv.least + 1e-6 && atlasStepTier(1)) return; if (overviewZoom(atlasOv, Math.exp(-e.deltaY * .0015)) === "page" && !atlasStepTier(-1)) { const p = atlasCentrePage(); openAtlasPage(p.px, p.py, { tier: atlasTier }); } else drawMap(); return; } // Atlas pages (and their scales)
  if (e.deltaY > 0 && mapView.zoom <= ATLAS_ZOOM.min) { enterAtlasPages(); return; }
  mapView.zoom = clampZoom(mapView.zoom * Math.exp(-e.deltaY * .0015)); drawMap(); }, { passive: false });
// The World button and the Places list (release 205): the whole explored world, each region heard, and the towns,
// shelters and Wayglasses inside it.
function fitAtlas(bounds) { const f = frameSections(bounds, mapCanvas.clientWidth || 600, mapCanvas.clientHeight || 400); if (!f) return; mapView.x = f.x; mapView.y = f.y; mapView.zoom = f.zoom; mapView.panX = mapView.panY = 0; drawMap(); }
function refreshAtlasPlaces() {
  const sel = $("#mapPlaces"); if (!sel) return;
  const groups = atlasPlaces(save), options = [new Option("Go to…", "")];
  options.push(new Option("The whole explored world", "world"), new Option("Where I am", "here"));
  sel.replaceChildren(...options);
  groups.forEach((g, i) => { const og = document.createElement("optgroup"); og.label = g.name; og.append(new Option(`All of ${g.name}`, `region:${i}`)); g.places.forEach((p, j) => og.append(new Option(`${p.name} (${p.rx},${p.ry})`, `place:${i}:${j}`))); sel.append(og); });
  sel.onchange = () => {
    const v = sel.value; sel.value = ""; if (!v) return;
    if (v === "world") showWholeWorld(); // Atlas pages: the pages, when the journey outgrows the world view
    else if (v === "here") { mapView.x = game.rx; mapView.y = game.ry; mapView.zoom = Math.max(mapView.zoom, ATLAS_ZOOM.placeZoom); drawMap(); }
    else { const [kind, i, j] = v.split(":").map((x, k) => k ? Number(x) : x), g = groups[i]; if (kind === "region") fitAtlas(g.bounds); else { const p = g.places[j]; mapView.x = p.rx; mapView.y = p.ry; mapView.zoom = ATLAS_ZOOM.placeZoom; showMapDetail(p.rx, p.ry); drawMap(); } }
  };
}
// Menus phase 5: drag already pans, so the four arrows wait behind Pan; the legend is a fold, drawn as it opens, with a way to the
// whole Map key (World → Map key).
$("#mapPanToggle").onclick = () => { const pan = $("#mapPan"), b = $("#mapPanToggle"); pan.hidden = !pan.hidden; b.setAttribute("aria-expanded", String(!pan.hidden)); b.classList.toggle("on", !pan.hidden); };
$("#mapLegendFold").addEventListener("toggle", () => { if ($("#mapLegendFold").open) renderAtlasLegend(); });
$("#mapKeyLink").onclick = () => { menuSound("tick"); openWorld("key"); };
$("#mapWorld").onclick = () => { if (mapMode === "dungeon") return; showWholeWorld(); };
mapCanvas.addEventListener("pointerdown", (e) => {
  if(mapMode==="dungeon")return;
  atlasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { mapCanvas.setPointerCapture(e.pointerId); } catch { /* a pointer the browser does not track: the controller's cursor (input.padTap) */ }
  mapCanvas.classList.add("dragging");
  if (atlasPointers.size === 1)
    atlasDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  else if (atlasPointers.size === 2) {
    const [a, b] = [...atlasPointers.values()];
    atlasPinch = { distance: Math.hypot(b.x - a.x, b.y - a.y), zoom: mapView.zoom, cell: atlasOv?.cell || 0 }; // cell: the Atlas pages' folio size
    atlasDrag = null;
    mapView.panX = mapView.panY = 0;
    suppressMapClick = true;
  }
});
mapCanvas.addEventListener("pointermove", (e) => {
  if(mapMode==="dungeon")return;
  if (!atlasPointers.has(e.pointerId)) return;
  atlasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (atlasPinch && atlasPointers.size >= 2) {
    const [a, b] = [...atlasPointers.values()], distance = Math.hypot(b.x - a.x, b.y - a.y);
    // Atlas pages: pinching in past the widest world view opens the pages, and out past their largest folios the page at the
    // centre; the pinch carries on from there (its start re-based), so one gesture crosses between them.
    if (mapView.overview && atlasPinch.distance > 0) {
      const want = atlasPinch.cell * distance / atlasPinch.distance;
      if (want > ATLAS_PAGES.cell.max * 1.3) { if (!atlasStepTier(-1)) { const p = atlasCentrePage(); openAtlasPage(p.px, p.py, { tier: atlasTier }); atlasPinch.zoom = mapView.zoom; } atlasPinch.cell = atlasOv?.cell || atlasPinch.cell; atlasPinch.distance = distance; }
      else if (want < atlasOv.least / 1.3 && atlasStepTier(1)) { atlasPinch.cell = atlasOv.cell; atlasPinch.distance = distance; }
      else { atlasOv.cell = Math.max(atlasOv.least, Math.min(ATLAS_PAGES.cell.max, want)); drawMap(); }
      return;
    }
    if (atlasPinch.distance > 0 && atlasPinch.zoom * distance / atlasPinch.distance < ATLAS_ZOOM.min / 1.3) { enterAtlasPages(); atlasPinch.cell = atlasOv.cell; atlasPinch.distance = distance; return; }
    if (atlasPinch.distance > 0)
      mapView.zoom = clampZoom(atlasPinch.zoom * distance / atlasPinch.distance);
    drawMap();
    return;
  }
  if (!atlasDrag || e.pointerId !== atlasDrag.id) return;
  const dx = e.clientX - atlasDrag.x, dy = e.clientY - atlasDrag.y;
  if (Math.hypot(dx, dy) > 7) atlasDrag.moved = true;
  if (!atlasDrag.moved) return;
  mapView.panX = dx;
  mapView.panY = dy;
  drawMap();
});
function finishAtlasDrag(e) {
  if(mapMode==="dungeon")return;
  if (!atlasPointers.has(e.pointerId)) return;
  const wasPinching = !!atlasPinch, tapped = !wasPinching && atlasDrag?.id === e.pointerId && !atlasDrag.moved; // a plain tap: the click that follows chooses (ATLAS_WAYGLASS_TAP)
  atlasPointers.delete(e.pointerId);
  if (!wasPinching && atlasDrag?.id === e.pointerId && atlasDrag.moved && mapView.overview) { atlasOv.x -= mapView.panX / atlasOv.cell; atlasOv.y -= mapView.panY / atlasOv.cell; suppressMapClick = true; } // Atlas pages: a drag pans the folios
  else if (!wasPinching && atlasDrag?.id === e.pointerId && atlasDrag.moved) {
    const cell = sectionPixels(mapView.zoom);
    mapView.x -= Math.round(mapView.panX / cell);
    mapView.y -= Math.round(mapView.panY / cell);
    suppressMapClick = true;
  }
  mapView.panX = mapView.panY = 0;
  atlasPinch = null;
  atlasDrag = null;
  if (atlasPointers.size === 1) {
    const [id, q] = [...atlasPointers.entries()][0];
    atlasDrag = { id, x: q.x, y: q.y, moved: false };
  } else if (!atlasPointers.size) mapCanvas.classList.remove("dragging");
  drawMap();
  if (mapView.overview) return; // Atlas pages: the folios choose no section
  if (!tapped) showMapDetail(mapView.x, mapView.y, false); // a tap that missed every Wayglass, or a drag, no longer snaps the Wayglass list back to the centre's
}
mapCanvas.addEventListener("pointerup", finishAtlasDrag);
mapCanvas.addEventListener("pointercancel", finishAtlasDrag);
for (const id of ["mapCenter", "mapN", "mapS", "mapW", "mapE"])
  $("#" + id).addEventListener("click", () => {
    if (mapView.overview) return; // Atlas pages: stepping the folios chooses no section
    mapView.chosen = true; showMapDetail(mapView.x, mapView.y); // release 279: so is one stepped to
  });
for (const d of [panel, atlas, journal, optionsPanel])
  d.addEventListener("close", () => {
    overlayClosedAt = performance.now(); // release 279
    // A dialog closed to make way for a Glimpse must not unpause the game under it (close fires asynchronously).
    if (
      !glimpseRun &&
      game.paused &&
      !document.hidden &&
      !pausePanel.open &&
      !atlas.open &&
      !panel.open &&
      !journal.open &&
      !optionsPanel.open
    ) {
      if (overlayPause) resume();
      else pausePanel.showModal();
    }
  });
// Release 259 (Tim, 2026-10-21: the phone's back button "just freezes the game... it should go back to pause or resume,
// it should give me that menu"). One back action, from either route a phone sends it by: a dialog's close request
// (cancel) or browser history (popstate, kept armed by a guard entry so back never leaves the game page).
// A menu open: close it and show the pause menu. Only the creature viewer: close it, back to the codex under it.
// The pause menu open: Continue (as release 125). In play: open the pause menu.
// Menus phase 4: up one level (atlas-view.ts menuBackStep): a sub-view to its section, a section to the hub, the hub to the game.
function backPressed(){
  if(glimpseRun)return;
  if(closeCompassMenu())return; // 2026-11-19: Back closes the compass's quick menu and resumes, as its X does
  const viewer=$("#creatureViewer");if(viewer?.open){viewer.close();return}
  const open=[panel,atlas,journal,optionsPanel].filter((d)=>d.open),sub=open.length?menuSubView():null;
  const step=menuBackStep({sub:!!sub,section:open.length>0,hub:pausePanel.open});
  if(step==="sub"){menuSound("close");sub();return}
  if(step==="hub"){toHub();return}
  if(step==="game"){menuSound("close");resume();return}
  pause(true);
}
// The standard view on a controller (input.ts PAD_STANDARD; Tim, 2026-12-25): the right stick moves a cursor (#padCursor) and R3 (the
// "lock" action) taps what is under it while it shows, or, with no cursor, locks the strongest foe in reach and on screen and then
// the next one down at each press (padTargetNext over staggerClass, the game's own boss/elite measure). The lock is the tap's own
// (game.lockTarget), so swings, shots, spells and the HUD treat it as a tapped target. Not while paused, in a menu (the D-pad ring
// and the cursor has those: padMenuCursorFrame below), in Close View (its own lock-on), during a Glimpse, the Scene Theatre or Viewport Closed; a touch hides the cursor.
const padCur={on:false,x:0,y:0,held:0,at:0},padCyc={ids:[],i:0,at:-Infinity},padCursorEl=$("#padCursor");
let padCursorFoeAt=-Infinity;
const padEdgeOut={x:0,y:0},padMapRect={left:0,top:0,right:0,bottom:0,at:-Infinity};let padAtlasPanned=false;
// Drawn above everything, the menus too: a modal dialog sits in the browser's top layer, which no z-index passes, so the cursor is a
// manual popover (where the browser has them), shown again above each menu that opens over it (`layer`: the menu it was raised
// over; undefined while it is not shown).
const padCursorPop=!!padCursorEl&&typeof padCursorEl.showPopover==="function";let padCursorLayer;
if(padCursorPop)padCursorEl.popover="manual";
function padCursorDraw(layer=null){if(!padCursorEl)return;padCursorEl.hidden=!padCur.on;
  if(padCur.on){if(padCursorPop&&padCursorLayer!==layer){padCursorLayer=layer;try{if(padCursorEl.matches(":popover-open"))padCursorEl.hidePopover();padCursorEl.showPopover()}catch{}}padCursorEl.style.transform=`translate(${Math.round(padCur.x)}px,${Math.round(padCur.y)}px)`}
  else{padCursorEl.classList.remove("on-foe");if(padCursorPop&&padCursorLayer!==undefined){padCursorLayer=undefined;try{padCursorEl.hidePopover()}catch{}}}}
function padCursorHide(){padAtlasSettle();if(!padCur.on)return;padCur.on=false;padCursorDraw()}
addEventListener("pointerdown",(e)=>{if(e.pointerId!==PAD_STANDARD.cursor.pointerId)padCursorHide()},true); // a touch hides it (padTap's own press does not)
function padTargetCycle(now){
  const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight,a=screenToWorld(game,w,h,0,0),b=screenToWorld(game,w,h,w,h);
  if(!padStandardTarget(game,padCyc,{l:a.x,t:a.y,r:b.x,b:b.y},{classOf:staggerClass,shown:shownInDungeon,range:TARGET_LOCK.range},now))game.message="No foe in reach to target.";
}
function padStandardFrame(lockPress,dt,now){
  padAtlasSettle();
  if(captureScenes.running){padCursorHide();return} // a capture scene playing (capture-scene-run.ts)
  if(game.paused||viewportSeq||glimpseRun||theatreRun||padMenuRoot()){padCursorHide();return}
  const pt=input.padPoint(),w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
  if((pt.x||pt.y||padCur.on)&&padCursorStep(padCur,pt.x,pt.y,dt,w,h,now)){
    padCursorDraw();
    if(padCur.on&&now-padCursorFoeAt>=PAD_STANDARD.cursor.foeCheckMs){padCursorFoeAt=now;const q=screenToWorld(game,w,h,padCur.x,padCur.y);padCursorEl?.classList.toggle("on-foe",!!game.enemyAt(q.x,q.y))} // red over a creature (what R3 would lock)
  }
  if(!lockPress)return;
  if(padCur.on){const r=canvas.getBoundingClientRect();padCur.at=now;input.padTap(r.left+padCur.x,r.top+padCur.y);return}
  padTargetCycle(now);
}
// Menus on a controller (Tim, 2026-12-25; input.ts PAD_MENU): which menu is open, topmost first (read once a frame while a controller
// is connected: a few flags, no lookup), B's way back from it (backPressed, so mashing B climbs all the way out to play), and the
// Atlas's triggers (zoom, as + and −; the right stick is the cursor's, below). A full-screen Glimpse, Scene Theatre or story
// scene is a menu too: A or B is its tap.
const padGlimpse=$("#glimpse"),padStory=$("#storyScene"),padViewer=$("#creatureViewer");
function padMenuRoot(){
  if(glimpseRun)return padGlimpse;
  if(theatreRun)return document.getElementById("sceneTheatre");
  if(captureScenes.running)return captureScenes.root();
  if(compassMenuOpen)return compassMenu;
  if(sceneRuntime.active&&!padStory.hidden)return padStory;
  if(padViewer?.open)return padViewer;
  if(!talkDialog?.open&&game.paused)talkDialog=document.querySelector("dialog.hunter-chat[open]"); // the spider's Talk panel, however it opened (the Pack's Talk button too): only while paused
  if(talkDialog?.open)return talkDialog;
  if(optionsPanel.open)return optionsPanel;if(journal.open)return journal;if(atlas.open)return atlas;if(panel.open)return panel;
  if(pausePanel.open)return pausePanel;
  return null;
}
function padMenuBack(root){
  if(root===padGlimpse||root===padStory||root?.id==="sceneTheatre"||root?.id==="captureScene"){root.click();return}
  if(root===talkDialog){padMenuDismiss(root);return}
  backPressed();
}
function padMenuAux(root,kind,x){ // 2026-12-25: the right stick is the cursor's (the map edge-scrolls under it: padMenuCursorFrame)
  if(root!==atlas)return;
  if(kind==="zoom")$(x>0?"#mapPlus":"#mapMinus")?.click();
}
input.setMenuHooks({root:padMenuRoot,back:padMenuBack,aux:padMenuAux});
// The cursor in menus (input.ts PAD_MENU; Tim, 2026-12-25: "Make the cursor work in menus too"): while a controller drives a menu the
// right stick moves the same cursor (padCursorStep: speed, clamp, idle hide; in the viewport's px) and R3 taps what is under it as a
// finger would (input.padTap: the control tapped takes the focus ring). With the cursor hidden, R3 shows it on the ring's control.
// On the Atlas the map edge-scrolls under it (padCursorEdge: pushed against the map's edge, the map pans that way) and R3 over a
// section chooses it through the map's own pointer events and click, as a tap; the triggers still zoom (padMenuAux). The map's
// rectangle is read at most every PAD_MENU.edge.rectMs while the cursor moves on the Atlas.
function padAtlasPan(dx,dy){ // the view moves (dx, dy) CSS px east and south: the map's content the other way, kept within half a section of its centre
  const cell=sectionPixels(mapView.zoom);if(!(cell>0))return;padAtlasPanned=true;mapView.panX-=dx;mapView.panY-=dy;
  while(mapView.panX<=-cell/2){mapView.x++;mapView.panX+=cell}while(mapView.panX>cell/2){mapView.x--;mapView.panX-=cell}
  while(mapView.panY<=-cell/2){mapView.y++;mapView.panY+=cell}while(mapView.panY>cell/2){mapView.y--;mapView.panY-=cell}
  drawMap();
}
function padAtlasSettle(){ // the push let go: the last part of a section snaps as a drag's release does
  if(!padAtlasPanned)return;padAtlasPanned=false;const cell=sectionPixels(mapView.zoom);
  if(cell>0){mapView.x-=Math.round(mapView.panX/cell);mapView.y-=Math.round(mapView.panY/cell)}mapView.panX=mapView.panY=0;if(atlas.open)drawMap();
}
function padMenuCursorFrame(root,tapPress,dt,now){
  const pt=input.padPoint(),w=innerWidth,h=innerHeight;let panned=false;
  if(pt.x||pt.y||padCur.on){
    const was=padCur.on,px=padCur.x,py=padCur.y;let hx=w/2,hy=h/2;
    if(!was){const f=input.menuFocus()?.getBoundingClientRect?.();if(f&&f.width>0){hx=(f.left+f.right)/2;hy=(f.top+f.bottom)/2}} // it shows on the ring's control
    if(padCursorStep(padCur,pt.x,pt.y,dt,w,h,now,hx,hy)){
      if(was&&padCur.on&&root===atlas&&mapMode!=="dungeon"){
        if(now-padMapRect.at>=PAD_MENU.edge.rectMs){padMapRect.at=now;const r=mapCanvas.getBoundingClientRect();padMapRect.left=r.left;padMapRect.top=r.top;padMapRect.right=r.right;padMapRect.bottom=r.bottom}
        if(padCursorEdge(padCur,px,py,pt.x,pt.y,dt,padMapRect,w,h,padEdgeOut)){panned=true;padAtlasPan(padEdgeOut.x,padEdgeOut.y)}
      }
      padCursorDraw(root);
    }
  }
  if(!panned)padAtlasSettle();
  if(padCur.on&&padCursorLayer!==root)padCursorDraw(root); // a menu opened over it: raised above that one too
  if(!tapPress)return;
  if(!padCur.on){padMapRect.at=-Infinity;const f=input.menuFocus()?.getBoundingClientRect?.();padCur.on=true;padCur.held=0;padCur.at=now;padCur.x=f&&f.width>0?(f.left+f.right)/2:w/2;padCur.y=f&&f.width>0?(f.top+f.bottom)/2:h/2;padCursorDraw(root);return}
  padCur.at=now;input.padTap(padCur.x,padCur.y);
}
for(const d of [panel,atlas,journal,optionsPanel,pausePanel,$("#creatureViewer")])d?.addEventListener("cancel",(event)=>{event.preventDefault();backPressed()}); // release 291: the pause menu too (back on it resumes; before, the dialog closed and play stayed frozen)
const backGuard=()=>{try{history.pushState({icBack:true},"")}catch{}};
if(!history.state?.icBack)backGuard();
// Release 291 (Tim: the back button "should open that pause menu... hit back again... unpause"): Chrome skips history
// entries made without a user gesture when the back button is pressed, so the guard made at load could be passed over and
// back left the app. The first touch or key arms a fresh guard that counts.
{let armed=false;const arm=()=>{if(armed)return;armed=true;backGuard();removeEventListener("pointerdown",arm,true);removeEventListener("keydown",arm,true)};addEventListener("pointerdown",arm,true);addEventListener("keydown",arm,true)}
addEventListener("popstate",()=>{backPressed();backGuard()});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    overlayPause = false;
    pause(false, true);
    // The soundtrack sleeps with the tab, unless Music in background is on: then only the music plays on (background-music.ts).
    backgroundMusic.onHidden();
  }
  else {
    backgroundMusic.onVisible();
    if (captureScenes.running || throneRun) return; // a scene held in place (capture-scene-run.ts holdSceneOnHide): its own "Tap to continue", never the pause menu over it (Tim, 2027-01-01)
    if (game.paused && !pausePanel.open && !glimpseRun) pausePanel.showModal();
  }
});
addEventListener("pagehide", (event) => {
  overlayPause = false;
  pause(false, true);
  backgroundMusic.onHidden({ frozen: !!event?.persisted }); // a page kept in the back-forward cache runs no script: it sleeps
});
addEventListener("freeze", () => {
  overlayPause = false;
  pause(false, true);
  backgroundMusic.onHidden({ frozen: true });
});
// bindMenus: the Pack, the Journal (Quests and World), Options and the Arcanum take main.js?v=r1576-4ffd8866bdf4's names (and each other's) here,
// after the last of them is declared and before the first panel can open (the Journeys screen just below).
bindMenuPack({ uiButton, ctl, fixedWidth, gearIcon, equipCarried, equipSlung, swapPresetNow, compareChips, ITEM_ICONS, body,
  panel, game, pausePanel, save, settings, inventoryView, persist, persistSoon, pauseForOverlay, noteError, openSigilAtlas,
  gearStatList, openForge, el, openArcanum, openJournal });
bindMenuBossForge({ uiButton, body, panel, game, pausePanel, save, persist, pauseForOverlay, resume });
bindMenuCleavingRite({ uiButton, body, panel, game, pausePanel, persist, pauseForOverlay, resume, pages: (tier) => { const model = atlasPages(tier); return { model, cells: atlasPageCaches[tier].cells ||= pageCells(model) }; } }); // the Cleaving Manual reads the Atlas's own page models and cells (the tattoo's froth, cached on them, is shared)
bindMenuJournal({ playCaptureReplay, uiButton, ctl, save, game, journal, settings, $, pausePanel, atlas, mapView, rememberGuidance, chooseGuidance,
  objectiveList, questPointed, questPoint, questTrackedOther, persist, pauseForOverlay, live, noteError, playGlimpse,
  playTheatre, handOverJourney, drawMap, showMapDetail, openMap, startScene, fitAtlas, openEchoes,
  settingRow, openHuntBoard, openSpiderTalk, glyphs: (t) => input.glyphs(t) }); // (2026-12-23) Relic hunts' "Talk to the spider"
bindMenuHunts({ uiButton, ctl, body, panel, save, game, persist, pauseForOverlay, pausePanel, resume, chooseGuidance, openJournal });
bindMenuOptions({ uiButton, ctl, $, optionsBody, save, game, settings, optionsPanel, pausePanel, applyPresentationSettings,
  setHudExpanded, persist, pauseForOverlay, resume, enterProvingGround, renderSettings, input });
bindMenuArcanum({ uiButton, swapPresetNow, ITEM_NAMES, pausePanel, body, panel, save, settings, game, persist, pauseForOverlay,
  resume, pathsCompass, openForge, closeWardrobe, openPack, openJournal });
// Release 734: a damaged or unreadable active journey opens on the Journeys screen, saying it is kept and not saved over.
if (saveBlocked()) { optionsState.optionCategory = "Journeys"; openOptions().then(() => optionMessage(`${saveBlocked()} Nothing you do now is saved to Journey ${getActiveSlot()}. Recover it, import a journey, or choose another slot.`, true)); }
else if (game.paused) pausePanel.showModal();
requestAnimationFrame(frame);
setTimeout(() => { try { if (closeViewOn(save)) prewarmCloseViewGL(); } catch (error) { console.warn("Close View GPU pre-warm failed", error); } }, 1.5e3) /* 1.5 s, written so a release bump never rewrites it */; /* feel pass 1: with Close View on, its GPU programs are made while the journey settles, not on the first interior frame */
function viewportReward(q){const bits=[];if(q.reward?.marks)bits.push(`${q.reward.marks} marks`);if(q.reward?.weaponSphere)bits.push(`${q.reward.weaponSphere} weapon sphere`);if(q.reward?.armorSphere)bits.push(`${q.reward.armorSphere} armor sphere`);if(q.reward?.draughts)bits.push(`${q.reward.draughts} draughts`);return bits.join(' · ')||'field knowledge'}
function openViewport(){pauseForOverlay();if(pausePanel.open)pausePanel.close();const viewport=ensureViewportState(save);viewport.read=true;body.replaceChildren();const heading=document.createElement('h2'),intro=document.createElement('p');heading.textContent='Viewport';intro.textContent='Viewport gathers what the Corridor permits Ember to see. Some reports are clear. Others become legible only through travel.';body.append(heading,intro);if(huntBoardOpen(save))body.append(ctl(uiButton('Hunt board',()=>openHuntBoard()),'go'));/* the hunt board (hunts.ts): past the thousandth crossing */
 const groups=[['active','Active hunt'],['available','Hunts & emerging threats'],['dormant','Resting in the rotation'],['recent','Recent arrivals'],['archive','Completed records']];
 for(const[group,label]of groups){const title=document.createElement('h3');title.textContent=label;body.append(title);let entries=[];if(group==='active')entries=Object.values(viewport.contracts).filter(q=>['accepted','tracking','target-located'].includes(q.status));else if(group==='available')entries=Object.values(viewport.contracts).filter(q=>['available','deferred'].includes(q.status));else if(group==='dormant')entries=Object.values(viewport.contracts).filter(q=>q.status==='dormant');else if(group==='recent')entries=viewport.recent;else entries=Object.values(viewport.contracts).filter(q=>['completed','archived'].includes(q.status));if(!entries.length){const empty=document.createElement('p');empty.className='viewport-empty';empty.textContent=group==='recent'?'Nothing meaningful has entered the record yet.':'No records in this section.';body.append(empty);continue}
  for(const q of entries){const card=document.createElement('article'),name=document.createElement('h3'),text=document.createElement('p'),meta=document.createElement('small'),actions=document.createElement('div');card.className='item viewport-card';name.textContent=q.title||q.id;text.textContent=q.text||q.summary||'The record remains incomplete.';meta.textContent=`${q.kind||'record'} · ${q.status||'recorded'}${q.target?` · ${q.target.rx},${q.target.ry}`:''}${q.reward?` · ${viewportReward(q)}`:''}`;actions.className='viewport-actions';if(['available','deferred'].includes(q.status)){actions.append(uiButton('Accept hunt',()=>{const r=acceptViewportHunt(save,q.id,{avoid:(x,y)=>game.huntSiteAvoided(x,y)});/* release 557: off explored ground */if(q.kind==='tracking'){save.narrative.facts['leads.active']=true}if(r.ok)chooseGuidance({follow:{kind:'hunt',id:q.id}});/* 2026-11-19 (Tim): accepting a hunt is a choice: the compass follows it */navigationCache.key=null;game.message=r.message;persist();openViewport()}));actions.append(uiButton('Archive',()=>{archiveViewportHunt(save,q.id);navigationCache.key=null;persist();openViewport()}))}else if(['accepted','tracking','target-located'].includes(q.status)){actions.append(uiButton('Guidance active',()=>{save.viewport.activeHuntId=q.id;chooseGuidance({follow:{kind:'hunt',id:q.id}});/* 2026-11-19: a choice */navigationCache.key=null;game.message=`The compass now follows ${q.title}.`;persist();openViewport()}),uiButton('Defer',()=>{deferViewportHunt(save,q.id);navigationCache.key=null;persist();openViewport()}))}else if((q.kind==='trial'||q.foundry)&&q.status==='completed'&&!q.decision){/* release 134: the decision now really admits the lifeform (Viewport bestiary) */for(const[d,l]of[['corridor','Let it enter the Corridor'],['rare','Let it roam, but rarely'],['dungeon','Reserve for dungeons'],...(q.kind==='trial'?[['rework','Rework and return later']]:[]),['archive','Archive']])actions.append(uiButton(l,()=>{if(q.kind==='trial')foundryTrialDecision(save,q.id,d);if(d!=='rework'){q.status='completed';foundryAdmission(save,q.id,d)}persist();openViewport()}))}else if(q.decision&&q.foundry||q.kind==='trial'&&q.decision){const done=document.createElement('p');done.className='viewport-empty';done.textContent={corridor:'Admitted: it now roams the Corridor.',rare:'Admitted: it roams, rarely.',dungeon:'Admitted to the dungeons.',archive:'Archived.',rework:'Set aside for rework.'}[q.decision]||'';actions.append(done)}card.append(name,text,meta,actions);body.append(card)}
 }
 body.append(uiButton('Resume',resume));if(!panel.open)panel.showModal();}
function pathsCompass(c){if(c.follow)chooseGuidance({follow:c.follow});else if(c.pin){compassPin={rx:c.pin.rx,ry:c.pin.ry,name:c.pin.name};rememberGuidance()}const top=panel.scrollTop;openPaths();panel.scrollTop=top}
// Release 395: the town smith (smithy.ts): salvage from the pack, reforge an affix, cut a socket, make a masterwork.
// Release 603 (Tim, 2026-10-31: "when you reforge it... the number should be green... if it's higher than your current value or
// red if it's lower"): the last reforge is shown as was → now, the new number green when it rose, red when it fell (the same
// affix); a different affix shows what was lost in red and what was gained in green.
export const REFORGE_COLORS={up:'#6fdc7a',down:'#ff7a72'};
function reforgeOutcome(r){if(!r?.ok||!r.before||!r.after)return null;const row=document.createElement('p'),span=(text,color)=>{const e=document.createElement('strong');e.textContent=text;if(color)e.style.color=color;return e},was=describeAffixes({affixes:[r.before]})[0],now=describeAffixes({affixes:[r.after]})[0],same=r.before.id===r.after.id,up=Number(r.after.value)>Number(r.before.value),down=Number(r.after.value)<Number(r.before.value);
 row.className='reforge-outcome';row.append('Reforged: ',span(was,same?null:REFORGE_COLORS.down),' → ',span(now,same?(up?REFORGE_COLORS.up:down?REFORGE_COLORS.down:null):REFORGE_COLORS.up),same?(up?' (higher)':down?' (lower)':' (the same)'):' (a different affix)');return row}
// 2026-11-18 (Tim: Reforge was a blind reroll; Masterwork and Add socket showed no preview; then: "no confirm for anything"):
// every smith action acts on one tap and shows its outcome on its button. Reforge names the exact roll it will give
// (smithy.ts reforgePreview: seeded by the piece's next reforge count, so looking never moves it), the button green when the
// affix rises, red when it falls, plain when it holds; with the changed stats beneath (game.ts forgePreview). Masterwork and
// Add socket show their before → after beneath the button, coloured as the Pack's compare.
function gearStatList(rows){const box=document.createElement('div');box.className='item-comparison gear-stats';for(const q of rows){if(q.id==='power')continue;const e=document.createElement('span');e.className='stat-same';e.textContent=`${q.label} ${q.text}`;box.append(e)}return box}
function previewRows(rows,onlyChanged=false){const box=document.createElement('div');box.className='item-comparison forge-preview';for(const q of rows){if(onlyChanged&&q.direction==='same')continue;const e=document.createElement('span');e.className=`stat-${q.direction}`;e.textContent=q.direction==='same'?`${q.label} ${q.after}`:`${q.direction==='up'?'↑':'↓'} ${q.label} ${q.before} → ${q.after}`;e.title=q.direction==='same'?'Unchanged':q.direction==='up'?'Better than now':'Worse than now';box.append(e)}return box}
function affixText(a){return describeAffixes({affixes:[a]})[0]}
function salvageYieldPicker(reopen){const row=document.createElement('div'),t=document.createElement('strong'),note=document.createElement('small'),pick=document.createElement('div'),mode=salvageYieldMode(save);row.className='item salvage-yield';pick.className='build-choice';t.textContent=`Salvage yields: ${SALVAGE_YIELD.labels[mode]}`;
 for(const m of SALVAGE_YIELD.modes){const b=uiButton(SALVAGE_YIELD.labels[m],()=>{const r=setSalvageYield(save,m);game.message=r.message;persist();reopen()});if(m===mode)b.setAttribute('aria-current','true');pick.append(b)}
 note.textContent=`Every salvage (by hand, at the smith or from a full pack) pays the one chosen. Lumen dust: ${SALVAGE_YIELD.lumenPerIron*5} for each 5 cinder iron a piece would pay (a relic ${SMITHY.salvage.iron.relic*SALVAGE_YIELD.lumenPerIron}, a common ${SMITHY.salvage.iron.common*SALVAGE_YIELD.lumenPerIron}), gathered until whole${mode==='lumenDust'&&save.salvageYield.carry?` (${save.salvageYield.carry} gathered)`:''}. Tool rounds still need cinder iron.`;row.append(t,pick,note);return row}
function openSmithy(note='',last=null){pauseForOverlay();if(pausePanel.open)pausePanel.close();body.replaceChildren();const h=document.createElement('h2'),intro=document.createElement('p');h.textContent='The Smith';intro.textContent=`${note&&!reforgeOutcome(last)?note+' ':''}Cinder Iron ${save.materials.cinderIron||0} · Lumen Dust ${save.materials.lumenDust||0} · ${save.currency||0} marks.`;body.append(h,intro);{const o=reforgeOutcome(last);if(o)body.append(o)}
 const act=(r)=>{game.message=r.message;persist();openSmithy(r.message,r)},lock=(svc)=>smithOpen(save,svc)?'':` (after ${SMITHY.unlock[svc]} Listener${SMITHY.unlock[svc]===1?'':'s'})`;
 for(const slot of ['primary','secondary','armor','charm']){const item=save.equipment[slot];if(!item)continue;const row=document.createElement('div'),t=document.createElement('strong');row.className='item';t.textContent=`${slot.toUpperCase()} · ${item.name} +${item.upgradeRank||0}${item.masterwork?' · masterwork':''}${item.extraSockets?' · +1 socket':''}`;row.append(t);
  const action=(label,run,rows,cls='')=>{const box=document.createElement('div'),b=uiButton(label,run);box.className='smith-action';if(cls)b.classList.add(cls);box.append(b);if(rows)box.append(previewRows(rows,true));row.append(box)};
  (item.affixes||[]).forEach((a,i)=>{const pv=reforgePreview(save,slot,i);if(!pv)return;
   action(`Reforge ${affixText(a)} → ${affixText(pv.after)} · ${SMITHY.reforge.iron} iron, ${SMITHY.reforge.marks} marks${lock('reforge')}`,()=>act(reforgeAffix(save,slot,i)),forgePreview(save,slot,'reforge',i),`reforge-${pv.direction}`)});
  if(slot!=='charm'&&!item.extraSockets)action(`Add a socket · ${SMITHY.socket.iron} iron, ${SMITHY.socket.lumenDust} lumen dust${lock('socket')}`,()=>act(addSocket(save,slot)),forgePreview(save,slot,'socket'));
  if(!item.masterwork)action(`Masterwork (+1 rank cap) · ${SMITHY.masterwork.iron} iron, ${SMITHY.masterwork.marks} marks${lock('masterwork')}`,()=>act(masterwork(save,slot)),forgePreview(save,slot,'masterwork'));
  {const cost=upgradeCost(item,save);/* refinement (items.ts REFINEMENT): past the normal cap, for Divine Viscera */if((cost.refine||cost.ascent)&&cost.eligible)action(upgradeLabel(cost),()=>act(game.upgradeEquipmentSlot(slot)),forgePreview(save,slot,'upgrade'));else if(!cost.eligible&&cost.rank>=cost.cap){const hint=document.createElement('small');hint.textContent=refinementOpen(save)?`Refined to its limit (+${REFINEMENT.max}).`:refinementHint(save);row.append(hint)}}
  body.append(row)}
 const sh=document.createElement('h3');sh.textContent='Salvage from your pack';body.append(sh,salvageYieldPicker(()=>openSmithy(note)));if(!(save.inventory||[]).length)body.append(Object.assign(document.createElement('p'),{textContent:'Nothing in your pack to salvage.'}));
 (save.inventory||[]).forEach((item,i)=>{const row=document.createElement('div');row.className='item';row.textContent=`${item.name} (${itemTier(item)}) `;row.append(uiButton(`Salvage · ${salvageYieldText(save,SMITHY.salvage.iron[itemTier(item)]||1)}${lock('salvage')}`,()=>act(salvageItem(save,i))));body.append(row)});
 visceraShelf(body,'smith',(m)=>openSmithy(m));
 tesseractRefineShelf(body,'smith',(m)=>openSmithy(m)); // 2026-11-30
 body.append(uiButton('Resume',resume));if(!panel.open)panel.showModal()}
// Progression Phase 8 (docs/progression-design.md 2.2 route V, 3.4): once refinement is open (past 1,000 sections), Sela's forge
// and every smith sell the four Viscera forms (quests.ts VISCERA_SHOP, prices as data) and a rumour of the nearest ability still
// unknown. A form already yours, or one Classic's rules give, is not on the shelf.
function visceraShelf(out,where,rerender){const shop=visceraShop(save);if(!shop.open)return;const h=document.createElement('h3'),p=document.createElement('p');h.textContent='Divine Viscera';p.className='options-note';p.textContent=`You hold ${shop.held} Divine Viscera. Four forms are cut from it, and it buys a rumour of something not yet known.`;out.append(h,p);
 for(const f of shop.forms){if(!f.sells)continue;const row=document.createElement('div');row.className='item';row.textContent=`${f.name} · a secondary form `;row.append(uiButton(`Buy · ${f.price} Divine Viscera`,()=>{const r=buyVisceraForm(save,f.id,where);game.message=r.message;if(r.notice)game.worldNotices([r.notice]);persist();rerender(r.message)}));out.append(row)}
 const row=document.createElement('div');row.className='item';row.textContent='A rumour of the nearest thing still unknown ';row.append(uiButton(`Buy · ${shop.rumour} Divine Viscera`,()=>{const at=game.questSection();const r=buyVisceraRumour(save,at.rx,at.ry);game.message=r.message;persist();rerender(r.message)}));out.append(row)}
// Tesseract refinement (tesseract-refine.ts; Tim, 2026-11-30): at Sela's forge and every smith, choose a Tesseract glyph, then the
// line to cut again; each line shows as it reads now, with the price of that glyph's next refinement and the Divine Viscera held.
var refinePick=null,refineLast=null; // refineLast: the last refinement's outcome (improved, or held), shown under the heading
function tesseractRefineShelf(out,where,rerender){const v=refineView(save);if(!v.glyphs.length)return;const h=document.createElement('h3'),p=document.createElement('p');h.textContent='Refine a Tesseract';p.className='options-note';p.textContent=`You hold ${v.held} Divine Viscera. Choose a glyph, then the line to cut again by the glyph's own rules: ${REFINE_WORDS}`;out.append(h,p);
 if(refineLast){const o=document.createElement('p'),b=document.createElement('strong');o.className='reforge-outcome';b.textContent=refineLast.message;b.style.color=refineLast.improved?REFORGE_COLORS.up:'#e6c47a';o.append(b);out.append(o)}
 const g=v.glyphs.find(q=>q.uid===refinePick);if(!g)refinePick=null;
 if(!g){for(const q of v.glyphs){const row=document.createElement('div');row.className='item tesseract-refine';row.textContent=`${q.name}${q.set?' · set':''} · refined ${q.refines}× · next ${q.price} Divine Viscera `;row.append(uiButton('Choose a line',()=>{refinePick=q.uid;rerender()}));out.append(row)}return}
 const box=document.createElement('div'),t=document.createElement('strong');box.className='item tesseract-refine';t.textContent=`${g.name} · refined ${g.refines}× · ${g.price} Divine Viscera a line (you hold ${v.held})`;box.append(t);
 for(const l of g.lines){const row=document.createElement('div'),cur=document.createElement('span');row.className='smith-action';cur.textContent=`Line ${l.i+1}: ${l.text}`;cur.className=l.bad?'stat-down':'stat-up';const b=uiButton(l.best?'At its best':`Refine · ${g.price} Divine Viscera`,()=>{const r=game.refineTesseractLine(g.uid,l.i,where);refineLast=r.ok?{message:r.message,improved:r.improved}:{message:r.message,improved:false};persist();rerender(r.message)});if(l.best){b.disabled=true;b.title='This line is at its best: refining cannot raise it'}else if(!g.afford){b.disabled=true;b.title=`Needs ${g.price} Divine Viscera`}row.append(cur,b);box.append(row)}
 box.append(uiButton('Choose another glyph',()=>{refinePick=null;refineLast=null;rerender()}));out.append(box)}
// Release 459 (marginalia.ts): a fallen Margin Warden's offer, and the Scrapbook on entering a crossing.
function marginCard(id,label,onPick){const g=MARGINALIA[id],row=document.createElement('div'),t=document.createElement('strong'),d=document.createElement('p');row.className='item';t.textContent=g.name;d.textContent=g.text;row.append(t,d,uiButton(label,onPick));return row}
function openMarginOffer(){const run=marginRun(save,game.areaId());if(!run?.offer?.length)return;pauseForOverlay();if(pausePanel.open)pausePanel.close();body.replaceChildren();const h=document.createElement('h2'),p=document.createElement('p'),found=ensureMarginalia(save).found;h.textContent='A Margin Warden falls';p.textContent='Its margin is written over with rules. Take one: it holds until you leave this crossing, and a new one goes into your Scrapbook. The crossing is calling reinforcements.';body.append(h,p);
 for(const id of run.offer)body.append(marginCard(id,found.includes(id)?'Take (in your Scrapbook)':'Take · new',()=>{game.chooseMarginaliaPage(id);persist();resume()}));if(!panel.open)panel.showModal()}
function openScrapbookPaste(){const run=marginRun(save,game.areaId()),found=ensureMarginalia(save).found;if(!run||!found.length)return;pauseForOverlay();if(pausePanel.open)pausePanel.close();body.replaceChildren();const h=document.createElement('h2'),p=document.createElement('p');h.textContent='Your Scrapbook';p.textContent=`Paste ${MARGIN_RULES.pasteSlots===1?'one page':MARGIN_RULES.pasteSlots+' pages'} into this crossing. It holds until you leave. Margin Wardens here offer more.`;body.append(h,p);
 for(const id of found)body.append(marginCard(id,'Paste in',()=>{game.pasteMarginaliaPage(id);persist();resume()}));body.append(uiButton('Go in without one',resume));if(!panel.open)panel.showModal()}
// Release 447 (meals.ts): the cook's kitchen. Pick two ingredients (the same one twice for a hearty helping), then eat.
var kitchenPick=[];
function mealLeft(m){const t=Math.ceil(m.remaining);return `${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`}
function openKitchen(cookId,note=''){pauseForOverlay();if(pausePanel.open)pausePanel.close();body.replaceChildren();const cook=game.map.objects.find((o)=>o.id===cookId),h=document.createElement('h2'),intro=document.createElement('p');h.textContent=`${cook?.name||'The Cook'}'s Kitchen`;
 intro.textContent=`${note?note+' ':''}Choose two things from the pantry. A meal lasts ${MEAL.seconds/60} minutes, is eaten here, and replaces the one before. You have ${save.currency||0} marks.`;body.append(h,intro);
 if(save.meal){const now=document.createElement('p');now.textContent=`Now: ${mealName(save.meal.a,save.meal.b)} · ${mealPercent(save.meal.a,save.meal.b)} · ${mealLeft(save.meal)} left.`;body.append(now)}
 const sh=document.createElement('h3');sh.textContent='The pantry';body.append(sh);
 for(const id of INGREDIENT_IDS){const g=INGREDIENTS[id],row=document.createElement('div'),n=kitchenPick.filter((k)=>k===id).length;row.className='item';row.textContent=`${g.name} · ${g.price} marks · ${g.text}${n?` · chosen${n>1?' twice':''}`:''} `;
  row.append(uiButton(kitchenPick.length<2?'Choose':'Choose instead',()=>{kitchenPick=kitchenPick.length<2?[...kitchenPick,id]:[kitchenPick[1],id];openKitchen(cookId)}));body.append(row)}
 if(kitchenPick.length===2){const [a,b]=kitchenPick,row=document.createElement('div'),t=document.createElement('strong');row.className='item';t.textContent=`${mealName(a,b)} · ${mealPrice(a,b)} marks`;const d=document.createElement('div');d.textContent=`${mealPercent(a,b)}, for ${MEAL.seconds/60} minutes.`;
  row.append(t,d,uiButton('Eat',()=>{const r=game.eatAt(cookId,a,b);persist();if(r.ok){kitchenPick=[];resume()}else openKitchen(cookId,r.message)}),uiButton('Clear',()=>{kitchenPick=[];openKitchen(cookId)}));body.append(row)}
 else{const p=document.createElement('p');p.textContent=kitchenPick.length?`${INGREDIENTS[kitchenPick[0]].name}, and…`:'Nothing chosen yet.';body.append(p)}
 body.append(uiButton('Resume',resume));if(!panel.open)panel.showModal()}
// Refinement (items.ts REFINEMENT): the forge's one-tap upgrade names its cost: spheres up to the normal cap, Divine Viscera above
// it (to +20) once refinement is open, and before then the hint of where it opens.
function upgradeLabel(cost){if(cost.eligible&&cost.ascent)return`Ascend to +${cost.rank+1} · ${cost.amount.toLocaleString('en-US')} cinder iron (you have ${Math.floor(Number(save.materials?.cinderIron)||0).toLocaleString('en-US')})`;/* the Moon Phase past every limit (items.ts MOON_PHASE_ASCENT) */if(cost.eligible)return cost.refine?`Refine to +${cost.rank+1} · ${cost.amount} Divine Viscera (you hold ${visceraHeld(save)})`:`Strengthen · ${cost.amount} ${cost.kind==='weaponSphere'?'weapon':'armor'} sphere${cost.amount===1?'':'s'}`;
 if(refinementOpen(save))return`Refinement limit reached (+${REFINEMENT.max})`;return`${lateUpgradeOpen(save)?'Upgrade limit reached':`Limit reached (Infinite IV + second Gate: +${LATE_UPGRADE.ranks})`} · ${refinementHint(save)}`}
// Menus tighten (Tim, 2026-12-18): the limit's words ("Limit reached · Refinement: reach a town beyond 1,000.") are a status,
// not an action: a quiet note in sentence case that wraps inside the row, where a full-width button ran off the panel's edge.
function forgeLimitNote(text){const p=document.createElement('p');p.className='forge-limit';p.textContent=text;return p}
function openForge(){pauseForOverlay();if(pausePanel.open)pausePanel.close();body.replaceChildren(sectionHeadEl('pack'),packTabBar('forge'));const h=document.createElement('h2'),who=document.createElement('p'),intro=document.createElement('p');h.textContent='Forge';who.className='panel-subtitle';who.textContent='Sela’s';/* menus phase 2: the title matches its tab, Sela's as the subtitle */intro.textContent=`Weapon Spheres ${save.materials.weaponSphere||0} · Armor Spheres ${save.materials.armorSphere||0}. Rank cost rises by one sphere each step; affixes and identity are preserved.`;body.append(h,who,intro);for(const slot of ['primary','secondary','armor','charm']){const item=save.equipment[slot];if(!item)continue;const cost=upgradeCost(item,save),/* release 457 */row=document.createElement('div'),title=document.createElement('strong'),rows=cost.eligible?forgePreview(save,slot,'upgrade'):null/* 2026-11-18: the smith's before → after (game.ts forgePreview), every stat coloured */,preview=rows?previewRows(rows):gearStatList(gearReadout(save,slot,item));row.className='item forge-row';title.textContent=`${slot.toUpperCase()} · ${item.name} +${item.upgradeRank||0}`;row.append(title,preview,cost.eligible?fixedWidth(ctl(uiButton(upgradeLabel(cost),()=>{game.upgradeEquipmentSlot(slot);persist();openForge()}),'go')):forgeLimitNote(upgradeLabel(cost)))/* menus phase 5: Strengthen in one width; menus tighten: a limit is a note that wraps, not a button */;body.append(row)}if(whipRecipeOpen(save)){const row=document.createElement('div'),t=document.createElement('strong');row.className='item';t.textContent=`Braid a ${DRIVERS_WHIP.name} · ${WHIP_RECIPE.cinderIron} cinder iron, ${WHIP_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton('Braid',()=>{game.forgeWhip();persist();openForge()}));body.append(row)} // the Driver's Whip, once its post was found (drivers-whip.ts WHIP_RECIPE)
  if(compassRecipeOpen(save)){const row=document.createElement("div"),t=document.createElement("strong");row.className="item";t.textContent=`Shape an ${COMPASS_NAME} · ${COMPASS_RECIPE.cinderIron} cinder iron, ${COMPASS_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton("Shape",()=>{game.forgeCompass();persist();openForge()}));body.append(row)} // the Architect's Compass, once its cairn was found (architects-compass-find.ts)
  if(clampRecipeOpen(save)){const row=document.createElement("div"),t=document.createElement("strong");row.className="item";t.textContent=`Forge a ${SKULL_CLAMP.name} · ${CLAMP_RECIPE.cinderIron} cinder iron, ${CLAMP_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton("Forge",()=>{game.forgeClamp();persist();openForge()}));body.append(row)} // the Skull Clamp, once its trepanner's chair is found (skull-clamp-find.ts)
  if(censerRecipeOpen(save)){const row=document.createElement("div"),t=document.createElement("strong");row.className="item";t.textContent=`Forge a ${CHARNEL_CENSER.name} · ${CENSER_RECIPE.cinderIron} cinder iron, ${CENSER_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton("Forge",()=>{game.forgeCenser();persist();openForge()}));body.append(row)} // the Charnel Censer, once its lychgate was searched (charnel-censer-find.ts)
  if(rampartRecipeOpen(save)){const row=document.createElement("div"),t=document.createElement("strong");row.className="item";t.textContent=`Forge a ${RAMPART_STAFF.name} · ${RAMPART_RECIPE.cinderIron} cinder iron, ${RAMPART_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton("Forge",()=>{game.forgeRampart();persist();openForge()}));body.append(row)} // the Rampart Staff, once its watch-wall was searched (rampart-staff-find.ts)
  {const rows=[];if(bladeRecipeOpen(save))rows.push([`Forge a ${TREPHINING_BLADE.name}`,BLADE_RECIPE,()=>game.forgeBlade()]);if(injectorRecipeOpen(save))rows.push([`Forge an ${TREPHINING_BLADE.injector.name}`,INJECTOR_RECIPE,()=>game.forgeInjector()]);for(const [label,R,fn] of rows){const row=document.createElement("div"),t=document.createElement("strong");row.className="item";t.textContent=`${label} · ${R.cinderIron} cinder iron, ${R.lumenDust} lumen dust`;row.append(t,uiButton("Forge",()=>{fn();persist();openForge()}));body.append(row)}} // the Trephining Blade once its reliquary is opened (trephining-blade-find.ts); the Injector once its cart is (injector-find.ts)
  if(greatbowRecipeOpen(save)){const row=document.createElement("div"),t=document.createElement("strong");row.className="item";t.textContent=`Shape a ${GREATBOW_NAME} · ${GREATBOW_RECIPE.cinderIron} cinder iron, ${GREATBOW_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton("Shape",()=>{game.forgeGreatbow();persist();openForge()}));body.append(row)} // the Greatbow, once its shrine was found (greatbow-find.ts)
  if(moonbeamRecipeOpen(save)){const row=document.createElement("div"),t=document.createElement("strong");row.className="item";t.textContent=`Shape a Moon Phase · ${MOONBEAM_RECIPE.cinderIron} cinder iron, ${MOONBEAM_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton("Shape",()=>{game.forgeMoonbeam();persist();openForge()}));body.append(row)}
  if(gourdRecipeOpen(save)){const row=document.createElement('div'),t=document.createElement('strong');row.className='item';{const px=GOURD_LOOK.icon.forgePx,d=Math.min(3,Math.max(1,Math.ceil(window.devicePixelRatio||1))),ic=document.createElement('canvas'),g=ic.getContext('2d');ic.width=ic.height=px*d;ic.style.width=ic.style.height=`${px}px`;ic.className='gourd-forge-icon';ic.setAttribute('role','img');ic.setAttribute('aria-label',`${BENDERS_GOURD.name} icon`);if(g){g.scale(d,d);drawGourdIcon(g,px/2,px/2,px*.94)}row.append(ic)} /* its icon, large enough to read 溺れ神 and 通路 */t.textContent=`Shape a ${BENDERS_GOURD.name} · ${GOURD_RECIPE.cinderIron} cinder iron, ${GOURD_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton('Shape',()=>{game.forgeGourd();persist();openForge()}));body.append(row)} // the Bender's Gourd, once its shrine was found (benders-gourd.ts GOURD_RECIPE)
if(nunchakuRecipeOpen(save)){const row=document.createElement('div'),t=document.createElement('strong');row.className='item';t.textContent=`Make a pair of ${NUNCHAKU.name} · ${NUNCHAKU.recipe.cinderIron} cinder iron, ${NUNCHAKU.recipe.lumenDust} lumen dust`;row.append(t,uiButton('Make',()=>{game.forgeNunchaku();persist();openForge()}));body.append(row)} // the Nunchaku, once its rack was found (tool-nunchaku.ts NUNCHAKU.recipe)
 if(kiBlastOpen(save)){const row=document.createElement('div'),t=document.createElement('strong');row.className='item';t.textContent=`Seal a ${KI_BLAST_ITEM.name} · ${KI_BLAST_ITEM.cost.lumenDust} lumen dust (${kiBlastsCarried(save)} carried)`;const b=uiButton('Seal',()=>{game.message=forgeKiBlast(save).message;persist();openForge()});if((Number(save.materials?.lumenDust)||0)<KI_BLAST_ITEM.cost.lumenDust||kiBlastsCarried(save)>=KI_BLAST_ITEM.cap){b.disabled=true;b.title=`Needs ${KI_BLAST_ITEM.cost.lumenDust} lumen dust`;}row.append(t,b);body.append(row)} // the Ki Blast item (ki-blast.ts), once the fists' Lattice art is earned
 if(rigsKept(save)&&(save.striderRig?.broken||Number(save.striderRig?.plate??1)<1)){const row=document.createElement('div'),t=document.createElement('strong');row.className='item';t.textContent=`${save.striderRig.broken?'Rebuild':'Re-plate'} the ${STRIDER_RIG.name} · ${STRIDER_RIG.plate.rebuild} cinder iron (plating ${Math.round(100*(Number(save.striderRig.plate)||0))}%)`;const b=uiButton('Rebuild',()=>{game.message=rebuildStriderRig(save).message;persist();openForge()});if((Number(save.materials?.cinderIron)||0)<STRIDER_RIG.plate.rebuild){b.disabled=true;b.title=`Needs ${STRIDER_RIG.plate.rebuild} cinder iron`;}row.append(t,b);body.append(row)} // the Strider Rig's plating (strider-rig.ts STRIDER_RIG.plate)
 if(striderRecipeOpen(save)){const row=document.createElement('div'),t=document.createElement('strong');row.className='item';t.textContent=`Build a ${STRIDER_RIG.name} · ${STRIDER_RECIPE.cinderIron} cinder iron (${rigsKept(save)} kept)`;const b=uiButton('Build',()=>{game.message=forgeStriderRig(save).message;persist();openForge()});if((Number(save.materials?.cinderIron)||0)<STRIDER_RECIPE.cinderIron||rigsKept(save)>=STRIDER_RIG.cap){b.disabled=true;b.title=`Needs ${STRIDER_RECIPE.cinderIron} cinder iron`;}row.append(t,b);body.append(row)} // the Strider Rig (strider-rig.ts), once a wreck was salvaged
 if(minesRecipeOpen(save)){const row=document.createElement('div'),t=document.createElement('strong');row.className='item';t.textContent=`Fire ${PLAGUE_MINES.name} · ${MINES_RECIPE.cinderIron} cinder iron, ${MINES_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton('Fire',()=>{game.forgeMines();persist();openForge()}));body.append(row)} // Plague Mines, once the cairn was found (plague-mines.ts MINES_RECIPE)
 for(const slot of ['primary','secondary']){const item=save.equipment[slot];if(!item)continue;const row=document.createElement('div'),t=document.createElement('strong'),c=awakenCheck(save,slot);row.className='item';t.textContent=item.awakened?`${slot.toUpperCase()} · ${item.name} · ${awakenedText(item)}`:`Awaken ${item.name}: ${c.message}`;row.append(t);if(c.ok)row.append(uiButton(`Awaken · ${AWAKEN_COST} lumen dust`,()=>{const r=awaken(save,slot);game.message=r.message;persist();openForge()}));body.append(row)}
 visceraShelf(body,'forge',()=>openForge()); // Phase 8: Divine Viscera
 tesseractRefineShelf(body,'forge',()=>openForge()); // 2026-11-30: Tesseract refinement
 const iron=document.createElement('div');iron.className='item';iron.textContent=`Cinder Iron ${save.materials.cinderIron||0} · weapon +${save.weaponLevel||0}`;iron.append(uiButton('Reinforce weapon · 3 iron',()=>{game.upgrade();persist();openForge()}),uiButton(`Smelt weapon sphere · ${SMELT.cost} iron`,()=>{game.message=smeltSphere(save,'weaponSphere').message;persist();openForge()}),uiButton(`Smelt armor sphere · ${SMELT.cost} iron`,()=>{game.message=smeltSphere(save,'armorSphere').message;persist();openForge()}));body.append(iron,salvageYieldPicker(openForge));if((Number(save.materials.bloodGem)||0)>0||save.bloodBus?.seen>0){const blood=document.createElement('div');blood.className='item';blood.textContent=`Blood gems ${save.materials.bloodGem||0} · from foes the Blood Bus empowered`;blood.append(uiButton(`Quench in blood · ${BLOOD_GEM.quench.gems} gems → weapon + armor sphere`,()=>{game.message=bloodQuench(save).message;persist();openForge()}));blood.append(bloodstormOwned(save)?uiButton(`Bloodstorm · ${bloodstormOn(save)?'on':'off'}`,()=>{game.message=toggleBloodstorm(save)||'';persist();openForge()}):uiButton(`Bloodstorm · ${BLOODSTORM.cost.bloodGem} gems`,()=>{game.message=craftBloodstorm(save).message;persist();openForge()}));body.append(blood)} /* the Blood Bus (blood-bus.ts BLOOD_GEM) */ // release 259: moved here from the Pack; 383: smelting; 2026-11-18: what salvage yields
 body.append(uiButton('Resume',resume));if(!panel.open)panel.showModal()}
// The Crown Sling's panel (crown-sling.ts): a 3x3 heading grid with Compass in its middle, or a Region (a country already walked) and a
// heading; the distance chips; the cost; "Read the wind" plans the landing (nothing spent); "Loose the sling" commits it, and the
// flight plays over the paused game (crown-sling-render.ts). Back closes it, spending nothing.
function slingPick(b,on){b.setAttribute("aria-pressed",on?"true":"false");if(on)Object.assign(b.style,{borderColor:"#c8a046",color:"#f0d27a",boxShadow:"0 0 6px #c8a04666 inset"});return b} // the Crown Sling panel: the chosen heading, distance and region
const slingUi={mode:"dir",dir:"N",steps:100,region:null,read:null,key:""};
function slingReq(){const t=slingUi.mode==="compass"?navigationTargets().guidance:null;return{mode:slingUi.mode,dir:slingUi.dir,steps:slingUi.steps,region:slingUi.region,target:t&&t.area==="overworld"&&Number.isInteger(t.rx)?{rx:t.rx,ry:t.ry}:null}}
function openCrownSling(id,note=''){pauseForOverlay();if(pausePanel.open)pausePanel.close();body.replaceChildren();const S=CROWN_SLING,h=document.createElement('h2'),intro=document.createElement('p'),seen=seenRegionTypes(save);
 if(slingUi.mode==="region"&&!seen.includes(slingUi.region))slingUi.region=seen[0]||null;
 h.textContent=S.name;intro.textContent=`${note?note+' ':''}A living bough, drawn back. Divine Viscera ${Number(save.skylands?.viscera)||0}.`;body.append(h,intro);
 const redo=()=>{slingUi.read=null;openCrownSling(id)};
 const modes=document.createElement('div');modes.className='crown-sling-modes';for(const [m,l] of [["dir","Heading"],["region","Region"]]){const b=uiButton(l,()=>{slingUi.mode=m==="dir"&&slingUi.mode==="compass"?"compass":m;if(m==="region"&&slingUi.dir==="compass")slingUi.dir="N";redo()});slingPick(b,(slingUi.mode==="region")===(m==="region"));modes.append(b)}body.append(modes);
 if(slingUi.mode==="region"){const row=document.createElement('div');row.className='crown-sling-regions';if(!seen.length)row.textContent=S.text.regionUnseen;for(const t of seen){const b=uiButton(regionLabel(t),()=>{slingUi.region=t;redo()});slingPick(b,slingUi.region===t);row.append(b)}body.append(row)}
 const grid=document.createElement('div');grid.className='crown-sling-grid';Object.assign(grid.style,{display:'grid',gridTemplateColumns:'repeat(3,6.2em)',gap:'.3em',margin:'.5em 0'});
 for(const d of S.grid){if(d==="compass"){const b=uiButton('Compass',()=>{slingUi.mode="compass";redo()});b.disabled=slingUi.mode==="region";slingPick(b,slingUi.mode==="compass");grid.append(b);continue}const b=uiButton(d,()=>{slingUi.dir=d;if(slingUi.mode==="compass")slingUi.mode="dir";redo()});slingPick(b,slingUi.mode!=="compass"&&slingUi.dir===d);grid.append(b)}body.append(grid);
 const req=slingReq(),cost=document.createElement('p');
 if(slingUi.mode!=="compass"){const chips=document.createElement('div');chips.className='crown-sling-steps';for(const n of S.steps){const b=uiButton(String(n),()=>{slingUi.steps=n;redo()});slingPick(b,slingUi.steps===n);chips.append(b)}body.append(chips)}
 if(slingUi.mode==="compass"){const t=req.target,d=t?Math.hypot(t.rx-game.rx,t.ry-game.ry):0;cost.textContent=t?`Toward the compass: ~${Math.round(Math.min(S.compassMax,d))} sections · ${slingCost(Math.min(S.compassMax,d))} Divine Viscera`:S.text.compassNone}
 else if(slingUi.mode==="region")cost.textContent=`${slingUi.region?regionLabel(slingUi.region):'A region'} toward ${slingUi.dir}, from ${slingUi.steps} out · ${S.regionCostScale} Divine Viscera for every ${S.perStep} sections it really lies (read the wind for the price)`;
 else cost.textContent=`${slingUi.dir} · ${slingUi.steps} sections · ${slingCost(slingUi.steps)} Divine Viscera`;
 body.append(cost);
 const key=JSON.stringify(req),readOk=slingUi.read&&slingUi.key===key&&slingUi.read.ok;
 if(slingUi.read&&slingUi.key===key){const p=document.createElement('p');p.className='crown-sling-read';p.textContent=slingUi.read.message;body.append(p)}
 body.append(ctl(uiButton('Read the wind',()=>{slingUi.read=crownSlingPreview(game,req);slingUi.key=key;if(slingUi.read.ok&&!(settings.reduceMotion||settings.safeMode))try{warmCrownSlingScene(rendCallWithHer(game))}catch{}/* the flight's first frame, ready */openCrownSling(id)}),'go'));
 const go=ctl(uiButton('Loose the sling',()=>{const pre=crownSlingReady(game,req);if(!pre.ok){slingUi.read=null;openCrownSling(id,pre.message);return}
  const P=pre.plan,label=P.region?`${regionLabel(P.region)} · ${P.dir} · ${P.sections}`:`${P.dir} · ${P.sections}`,reduce=!!(settings.reduceMotion||settings.safeMode),rend=rendCallWithHer(game);let r=null;/* the Shatterstar's Rendhorn at her side: slung with her, his silhouette beside hers in the flight */
  const work=()=>{r=looseCrownSling(game,req);slingUi.read=null;if(r.ok){game.slingFlight=null;persist()}return r.ok},failed=()=>openCrownSling(id,r?.message||'');
  if(panel.open)panel.close();
  if(reduce)playSlingFlight({reduce:true,mid:work},()=>r?.ok?resume():failed());/* reduced motion or safe mode: the white fade; the commit at its whitest */
  else{try{playCrownSlingScene({label,work,rend},()=>resume(),failed)}catch(error){console.warn('Crown Sling scene skipped',error);playSlingFlight({dir:P.dir,sections:P.sections,tree:!!P.tree,label,mid:work},()=>r?.ok?resume():failed())}}/* the flight: a pixel scene (crown-sling-scene.ts); the commit behind its first frame */
 }),'go');go.disabled=!readOk;body.append(go);
 body.append(uiButton('Back',resume));if(!panel.open)panel.showModal()}
function openInteraction(id) { // Tim (2026-11-20): no strike-a-resident confirmation any more
  const o = game.map.objects.find((q) => q.id === id);
  if (!o) return;
  if(o.kind==='viewport')return openViewport();
  pauseForOverlay();
  if (pausePanel.open) pausePanel.close();
  body.replaceChildren();
  const title = document.createElement("h2"),
    description = document.createElement("p");
  title.textContent =
    o.name || (o.kind === "dungeon" ? "Buried Crossing" : "Crossing Terminal");
  if (o.kind === "npc") {
    description.textContent = // Tim (2026-11-20): townsfolk cannot be harmed; no health, harm or death to show
      o.role +
      ". " +
      (id === "vendor-vela"
        ? "Vela supplies the refuge."
        : "Each resident helps hold the refuge together.");
  } else if(o.kind==="shelterMerchant")description.textContent=(o.role||"Wandering specialist")+" · Their stock is deterministic, rare, and rotates as you chart the Corridor.";
  else if(o.kind==="displacementDevice")description.textContent="A rare threshold into a finite sealed crossing. Defeat its guardian to emerge in a distant unexplored region, or use a Crossing Sigil to abort back here.";
  else if (o.kind === "relayNode")
    description.textContent =
      "Restore: open the line toward the far Array (a restorative draught). Sever: close it forever (two lumen dust). Either answer counts toward the Relay Network and reveals the next transmission fragment.";
  else if (o.kind === "relayTerminal")
    description.textContent =
      "Restore: reopen the line and recover two draughts. Sever: silence the line and recover three lumen dust. This decision is permanent; either resolves the Missing Crossing.";
  // Only crossings get the enter/leave text; travellers, villagers and other later kinds show their role (Tim, release 183).
  else if (o.kind === "dungeon" || validActions(o, save).some((a) => a === "enter" || a === "bypass"))
    description.textContent =
      "Enter now, or record that you are leaving this crossing unexplored. You may return later; defeated enemies and collected supplies stay changed.";
  // Release 191: written lore (summit stones, ruins, wrecks) is shown when you touch the object.
  else description.textContent = o.lore ? (o.role ? `${o.role}. ` : "") + o.lore : o.role || "";
  // Make home at the Wayglass (Tim, 2026-12-05: "add it to the Wayglass too"): a Listener town's lit Wayglass, not yet home.
  const wayHome = game.wayglassHome(o); if (wayHome) description.textContent = `Lit. ${wayHome.name} rose where a Listener fell, and it can be your home: the Atlas returns you here, the Beast Hotel stands here, and its farm, quarry and lands regrow as you explore.`;
  if (o.kind === IMMERSION.shrine.kind) description.textContent = immersionShrineText(save, visceraHeld(save)); // immersion.ts: the Shrine of Immersion
  if (o.kind === "visceraAltar") { const d = declaredMode(save); description.textContent += ` You hold ${visceraHeld(save)} Divine Viscera.${o.stairDais ? (d ? ` Chosen for your next climb: ${SKY_MODES.names[d]}.` : " Nothing is chosen: the sky will decide your next climb.") : ""}`; } // 2026-11-30: the count, on every dais
  body.append(title);
  if (description.textContent) body.append(description);
  for (const action of validActions(o, save)) {
      const labels = {
        speak: o.elder || o.kind === "trioCrystal" ? "Listen" : "Speak", // the Infinite Trio's crystals are listened to as well
        touch: (o.kind === "watcherTomb" && o.actionLabels?.touch) || "Touch", // WATCHER_REFOLD: the shrine's own label
        chip: "Chip stone",
        dig: "Dig",
        trade: "Trade",
        retrain: `Retrain stats (${STAT_RESPEC.marks} marks)`, // release 347
        bossforge: "Boss Forge",
        cleave: CLEAVING_RITE.text.label, // the Cleaving Rite (cleaving-rite.ts): at the Refuge's Shrine of Immersion // boss-forge.ts: Sela's, past ring 250
        reshape: `Change Wayfarer to ${wayfarerBody(save)==="female"?"male":"female"} (${BODY_SWAP.marks} marks)`, // Tim 2026-11-28
        enter: "Enter",
        transit: "Transit", // the Pentagon's finale: its dais
        bypass: "Leave unexplored",
        restore: "Restore the Relay",
        sever: "Sever the Relay",
        inspect: "Inspect terminal",
        upgrade:"Use the Forge",
        attune:"Attune (constellation)",
        buySkiff:"Buy a skiff",
        buyRig:"Buy a dive rig",
        buyShield:"Buy a hull shield (40 marks)",
        dive:"Dive",
        surface:"Surface",
        board:"Board the skiff",
        repair:"Repair the hull",
        plantFossil:`Plant a ${SEEDS.fossilized.name} (${seedCount(save, "fossilized")} held): a sure way to another crown`, // travel seeds
      };
      body.append(ctl( // menu phase 3: an object's actions advance; Resume stays quiet
        uiButton(labels[action] || o.actionLabels?.[action] || immersionActionLabel(action, save, visceraHeld(save)) || (/^rerun(:\d+)?$/.test(action) ? rerunLabel(save, game.areaId(), action === "rerun" ? 1 : Number(action.split(":")[1])) : null) || skylandLabel(action, save) || (/^descend:\d+$/.test(action) ? (action === 'descend:1' ? 'Descend · floor 1' : `Descend · checkpoint, floor ${action.slice(8)}`) : null) || action, () =>
          performInteraction(id, action),
        ), "go"),
      );
    }
  if (wayHome) { const b = uiButton(`Make ${wayHome.name} my home`, () => { const r = game.makeHomeAtWayglass(id); persist(); openInteraction(id); const m = document.createElement("p"); m.textContent = r.message; body.append(m); }); b.id = "wayglassSetHome"; body.append(b); }
  body.append(uiButton("Resume", resume));
  if (!panel.open) panel.showModal();
}
// Tim, 2026-12-07: an action that carried the Wayfarer away (a Watcher's fold, any crossing or travel) left this panel up on
// the old object's buttons, each press "Nothing nearby responds." Moved to another area or section, or the object gone from
// this map: the panel closes and the world shows where you are.
const interactionPlace = () => `${game.area}|${game.rx},${game.ry}|${game.areaStateId?.() ?? ""}`;
function performInteraction(id, action) {
  const before = interactionPlace();
  const result = game.interact(action, id);
  persist();
  if (interactionPlace() !== before || !game.map?.objects?.some((q) => q.id === id)) { resume(); return; }
  if (
    result?.ok &&
    ["enter", "exit", "bypass", "restore", "sever", "transit", "travelOut"].includes(action)
  ) {
    resume();
    return;
  }
  if (action === "trade" && result?.ok) {
    game.shopRequested = false;
    openShop(id);
    return;
  }
  if(action==='upgrade'&&result?.ok){openForge();return}
  if(action==='bossforge'&&result?.ok){openBossForge();return}
  if(action===CLEAVING_RITE.action&&result?.cleave){game.cleavingRiteRequested=null;closeCleavingRite();openCleavingRite();return} // the Cleaving Rite's map (menu-cleaving-rite.ts) // the Boss Forge (boss-forge.ts): Sela's action past ring 250
  if(result?.smithy){game.smithyRequested=null;openSmithy(result.message);return} // release 395
  if(result?.kitchen){game.kitchenRequested=null;kitchenPick=[];openKitchen(id,result.message);return} // release 447
  if(action==='attune'&&result?.ok){openSkills(!!result.shrine);return}
  openInteraction(id);
  // Release 197: an Elder Wanderer answers with a pattern, not words.
  if(result?.pattern){const c=document.createElement("canvas");c.className="elder-pattern";body.append(c);paintRule(c,result.pattern.rule,result.pattern.seed,{reduceMotion:!!settings.reduceMotion,rowsOf:ruleRows});if(result.message){const note=document.createElement("p");note.className="options-note";note.textContent=result.message;body.append(note)}return}
  const message = document.createElement("p");
  message.textContent = result?.message || game.message;
  body.append(message);
}
