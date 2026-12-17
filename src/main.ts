import { BOAT, forgeSubmersible } from "./boats.ts"; // release 311
import { createSoundtrack } from "./soundtrack.ts";
import { MusicDirector, sampleMusic, DUEL, NOW_PLAYING, nowPlayingCue, nowPlayingSeconds } from "./soundtrack-director.ts";
import { createBackgroundMusic } from "./background-music.ts"; // 2026-11-19: Music in background
import { createBattleSfx } from "./battle-sfx.ts"; // the dino duel's sounds of battle (Tim, 2026-11-14)
import { swingIndicator, drawSwingSweep } from "./melee-swing.ts"; // the weighted swing's sweep, on the Close View floor (2026-11-14)
import { BLEED } from "./bleed.ts"; // the bleed status line
import { subGate, droneGate, setMechMode, MECH_POWER } from "./vehicle-gates.ts";
import { CANYON } from "./canyon.ts"; // 2026-11-30: the Atlas marks craters once the robot is yours (crater-gate.ts)
import { swapPreset, stashForOtherPreset } from "./build-presets.ts"; // release 393; 541: preset gear
import { mountWardrobe } from "./wardrobe.ts"; import { closeViewPlayerForm } from "./close-view-player-presentation.ts"; // the Wardrobe shows an active form // Pack → Wardrobe: the Wayfarer's live preview and quick swap
import { FRACTURED } from "./fractured.ts"; // release 651: Fractured mode
import { SLING, ensureSling, toSling, fromSling, equipFromSling } from "./sling.ts"; // release 543
import { surveyorChainPath, surveyorComplete, SURVEYOR, SURVEYOR_NOTES } from "./surveyor.ts"; // release 551; 559
import { SMITHY, smithOpen, salvageItem, reforgeAffix, addSocket, masterwork, reforgePreview, SALVAGE_YIELD, setSalvageYield, salvageYieldMode, salvageYieldText, salvagePaidText } from "./smithy.ts";
import { MEAL, INGREDIENTS, INGREDIENT_IDS, mealName, mealPrice, mealPercent } from "./meals.ts"; // release 447
import { MARGINALIA, RULES as MARGIN_RULES, marginRun, ensureMarginalia } from "./marginalia.ts"; // release 459 // release 395 // release 315; 321: the drone
import { POTIONS, potionChoice, setPotionChoice, craftPotion, potionToDrink, potionsReady } from "./potions.ts"; // release 339; 341
import { BUILD, BUILD_KINDS, ensureBuild, setBuildKind, setContinuousBuild, activeBuildKind, PEN_COST, costText } from "./building.ts";
import { MOUNT_RIDE, MOUNT_BEASTS, SADDLE_NAMES, ensureMounts, mountName, mountLifeText, persistentMount, TRICERATOPS_CONTROLS } from "./beast-mounts.ts"; // release 748: the stable
import { stageOf, tierCap, apertureCeiling, listenerKills, STAGES } from "./stages.ts";
import { drawRangedEffects as drawCombatEffects, VIEWPORT_CLOSED, VIEWPORT_QUIET_INPUT, viewportClosedTick, viewportClosedStage, viewportNoiseFrames, drawViewportClosed } from "./combat-visuals.ts";
import { screenToWorld, drawWaymarkIcon, rendererDiagnostics } from "./renderer.ts";
import { drawCreatureFigure } from "./renderer.ts"; // menus phase 5: the Bestiary's portraits
import { drawPentagonSigilIcon } from "./renderer.ts";
import { closeViewAimPick } from "./close-view.ts"; // roof decks: the aimed Rift Step's tap (RIFT_AIM_PLAY: the sky and wall faces too)
import { PLACE_LABEL_BOX, CLOSE_VIEW, CLOSE_VIEW_HOOKS, CLOSE_VIEW_PROPS, closeViewOn, closeViewSwitchStats, closeViewRenderDiagnostics, closeViewDrawsProps, closeViewPlaceAllowed, closeViewSteer, closeViewUnsteer, closeViewShowing, closeViewCompassRotation, closeViewBodyFacingYaw, compassFacingStep, closeViewScreenToWorld, mountCloseViewControls, closeViewLookActive, closeViewLookLabel, closeViewLookToggle, closeViewLookSet, closeViewLookActions, closeViewLookGuard, closeViewLookZoomBy, closeViewHomeZoomTake, createLookHold, closeViewPrewarmDue, prewarmCloseView, prewarmCloseViewGL } from "./close-view.ts"; // Close View (2026-11-06): interiors from behind the Wayfarer
import { renderTimings } from "./renderer.ts";
import { createProbe, createDodgeWatch, PROBE } from "./diagnostic-probe.ts";
import { vendorShop, buyFromVendor, walkerCrossingMap, shiftClocks, currentDungeonDoors, sectionTerrainCacheStats, greatTreeKnown, greatTreeProbe, pentagonSensed, restedWaystones, WAYSTONE_WARP, CROSSING_SIGIL, REGION_BANNER } from "./game.ts";
import { IMBUE, imbueAmount, ESSENCE_WALK, essenceExempt, FIST_CALLOUT, fistStatusLevel, PERFECT_RHYTHM, rhythmStacks, rhythmLabel, rhythmLeft, rhythmFading } from "./brawler-spells.ts"; // Imbue Weapon: the Arcanum shows what it adds now; Essence Walk its costs
import { sectionAtlasColor, ATLAS_TILE_COLORS } from "./atlas-colors.ts";
import { sectionRegion, regionName, REGIONS, biomeFor } from "./landscape.ts"; // release 573; biomeFor: a section a tall tower's lookout charted
import { skylandLabel, SEEDS, seedCount, ALL_SEED_KINDS, declaredMode, rerunLabel, SKY_MODES, VISCERA_GUIDE, visceraGuide } from "./skylands.ts";
import { TALL_TOWERS, nearestSeedHunt, activeSeedHunts } from "./tall-towers.ts";
import { RELIC_HUNTER, RELIC_LEADS, hunterProgress, relicKindsFound } from "./relic-hunter.ts";import { regionStatus, regionWords } from "./region-leads.ts"; // Region Leads: the gauge and the live lead on the Relic Hunter's row (2026-12-11) // the Relic Hunter: its card and its Pack row (2026-12-09)
import { stopSpiderVoice, readVoice, speakText } from "./hunter-voice.ts"; // the spider's voice stops with any pause (Relic Hunter "Talk", voice)
import { watchHunter, companionRows, momentsRow, openTalk, PACK_HOLD, packHoldActive } from "./hunter-watch.ts"; // the spider's memory and shared moments (Relic Hunter "Talk", phase 1) // the Relic Hunter: its card and its Pack row (2026-12-09)
import { redactTalkKey } from "./hunter-link.ts"; // Copy diagnostics never carries the spider's API key (Relic Hunter "Talk", phase 2)
import { calcineLeads, calcineKey } from "./calcine.ts"; // the Calcine's outer quests: the Journal's lead and the compass
import { HATCHLING, rescueGuidance, formUnlocked, growthProgress } from "./hatchling.ts"; // the Triceratops hatchling: the Pack row, the Atlas marker and the compass // the seed hunts: the Atlas marker and the compass
import { CREATURE_TRAITS, wayfarerDamage, WAYFARER_DAMAGE } from "./combat.ts";
import { PACK_KINDS, MONSTER_PACK, ATTACK_MODULES, MOVEMENT_MODES, BRAINS, isPackKind, staggerClass, FRENZY, STEGO, DANGER } from "./monster-pack.ts";
import { STEGO_BAIT } from "./stego-bait.ts"; // the Stego Bait (Pack → Supplies)
import { DRIVERS_WHIP, WHIP_RECIPE, whipRecipeOpen, drawWhipLashes } from "./drivers-whip.ts";
import { BENDERS_GOURD, GOURD_RECIPE, gourdRecipeOpen } from "./benders-gourd.ts"; // the Bender's Gourd (2026-12-08): its forge row and its charge buzz
import { moonbeamHud } from "./moonbeam.ts";
import { drawMoonbeamIcon } from "./moonbeam-view.ts";
import { drawGreatbowIcon } from "./greatbow-view.ts"; // the Greatbow (2026-12-09)
import { greatbowHud } from "./greatbow.ts";
import { compassHud } from "./architects-compass.ts"; // the Architect's Compass (2026-12-12)
import { drawCompassIcon } from "./architects-compass-view.ts";
import { COMPASS_RECIPE, compassRecipeOpen } from "./architects-compass-find.ts";
import { GREATBOW_RECIPE, greatbowRecipeOpen } from "./greatbow-find.ts";
import { isMoonbeam, isGreatbow, GREATBOW_NAME, isArchitectsCompass, COMPASS_NAME } from "./items.ts";
import { MOONBEAM_RECIPE, moonbeamRecipeOpen } from "./moonbeam-find.ts";
import { GOURD_LOOK, drawGourdIcon } from "./benders-gourd-view.ts"; // its item icon: the gourd upright, its framed writing in hand-drawn strokes
import { NUNCHAKU, nunchakuRecipeOpen, nunchakuLinked, nunchakuLinks, nextElement, linkCap, isNunchaku } from "./tool-nunchaku.ts"; // the Nunchaku (2026-12-07): its link pips and Sela's recipe
import { PLAGUE_MINES, MINES_RECIPE, minesRecipeOpen } from "./plague-mines.ts"; // Plague Mines (2026-11-29): its forge row // the Driver's Whip (2026-11-29): its forge row and its lash on the floor
import { isSkyHammer, sensesStacks, sensesBonus } from "./sky-hammer.ts"; import { ATLAS, drawAtlasStoneStd, hungerLabel, perfectStacks, isAtlasStone } from "./atlas-stone.ts"; /* the Atlas Stone (2026-12-03): its icon, the hunger and the perfect stacks on the buff line */ import { ASCETIC, isAscetic, asceticBonus, groundLeft, drawAsceticMask } from "./ascetic-headdress.ts"; // the Ascetic's Headdress (2026-11-30): its card line and Tainted Ground on the buff line
import { mysticArmorLeft } from "./storm-winder.ts"; // the Sky Crash's and Storm Winder's buffs on the HUD (2026-11-30)
import { MITE, MITE_RECIPE, craftInfectorMite, miteRecipeOpen, mitesCarried } from "./infector-mite.ts";
import { STRIDER_RIG, STRIDER_RECIPE, forgeStriderRig, rebuildStriderRig, striderRecipeOpen, rigsKept, striderRiding } from "./strider-rig.ts"; // the Strider Rig (2026-11-30): Pack → Supplies, its forge row at Sela's
import { KI_BLAST_ITEM, forgeKiBlast, kiBlastOpen, kiBlastsCarried } from "./ki-blast.ts"; // the Ki Blast item (2026-11-29): Pack → Supplies, its forge row at Sela's // the Infector Mite (Pack → Supplies, a slot set to Item)
import { CRIPPLE_VORTEX, KNEECAPPER } from "./cripple-spells.ts"; // the Cripple kit's spells: their cards in the Arcanum
import { CRIPPLE } from "./cripple.ts"; // Cripple damage (the Infector Mite's text)
import { ROOF_KINDS, ROOF_DWELLERS } from "./roof-dwellers.ts";
import { curseDef } from "./haunts.ts"; // release 737: the haunt curses on the HUD
import { activeFarQuest, farQuestInfo } from "./far-realms.ts"; // release 716 // release 403: staggerClass marks bosses on the dungeon map
import { drawPackPortrait, drawPackFigure } from "./monster-render.ts"; // drawPackFigure: the Bestiary's cropped portraits (menus phase 5)
import { landscapeAtlasColor, drawRockslides } from "./landscape-render.ts";
import { hashSeed } from "./random.ts";
import { ensureReciters, libraryBooks, setReciterMode, resetReciter } from "./travelers.ts";
import { compendium } from "./progression.ts"; // the progression table and its compendium (docs/progression-design.md, Phase 1)
import { startCards, START_KIT, PROGRESSION_MODES, switchProgression, switchText } from "./progression.ts"; // Phase 2: the creator's cards and the mode switch
import { modeInfo, progressionMode, EXPLORATION, WAYFARER_BODY, wayfarerBody } from "./journey-start.ts"; // and the Wayfarer's body (presentation only)
import { howToPage, hintFor } from "./progression.ts"; // Phase 4: how-to pages and hint text (docs/progression-design.md 4A)
import { pathsModel, pathsHeaderText, pathsReason, bandOpensText, listenerGated, PATHS, PATHS_WORDS } from "./paths.ts"; // Paths, the progression view (part 1): the model, the locked reasons
import { HINT_BUDGET, HINT_MODES, hintMode, hintQueue, hintScan, offerHint, hintStep, dismissHint, packDot, clearPackDot } from "./hints.ts"; // Phase 4: first-use hints
import { milestonesUnderWay, worldWithheld, WORLD_ROUTE_OF, MILESTONE_FOR, featCount, milestoneLine } from "./world-routes.ts"; // Phase 6: milestones under way; what Exploration withholds
import { questOfFollow, questStep, questState, threadReward, storyWithheld, STORY_SEEN, carrierOf, SEEDED_IDS, THREAD_REWARDS, QUESTS } from "./quests.ts"; import { deedsKnown } from "./hidden-deeds.ts"; /* menus phase 3: the Quests page's Done */ import { questLeads } from "./quest-places.ts"; // Phase 7: quests and thread rewards
import { refineView, REFINE_WORDS } from "./tesseract-refine.ts"; import { visceraShop, buyVisceraForm, buyVisceraRumour } from "./world-finds.ts"; // Phase 8: Divine Viscera at Sela's forge and every smith
import { rumourLeads, compassCaption, noteFollow, leadDot } from "./leads.ts"; // Phase 4: leads, rumours, the first-session caption, the Journal dot
import { READINGS, READING_ORDER, bookProgress, ensureLore, readingAt, readingKnown, takeCompletedReading, inArcanaHome, ARCANA_UNLOCKS, arcanaHas } from "./lore.ts";
import { hamletStands, legacyMouthHamlet, hamletIdentity } from "./settlements.ts";
import { linksKnown } from "./linked-dungeons.ts";
import { DIG } from "./digging.ts";
import { ATLAS_PENTAGONS, knownPentagons, pentagonOnSection, pentagonAtlasText, pentagonCorners, pentagonAtlasRadius } from "./atlas-view.ts";
import { zoneSections, ATLAS_ZOOM, clampZoom, sectionPixels, worldView, exploredSections, boundsOf, frame as frameSections, panStep, atlasPlaces, MAP_MARKS, mapMarkAt, toggleMapMark, dungeonWayfinding, dungeonNavigationDoors, QUEST_PAGE, questModeOf, questKind, MENU_HUB, hubLines, journalSection, menuBackStep, WORLD_PAGE, worldModeOf, worldTabPick, BESTIARY, bestiaryRow, bestiaryLine, bestiaryKillLine, bestiaryCounts, bestiaryKeeps, bestiaryGroups, portraitCrop, questGroups, questTabsShown, questTabPick, questTracked, questWhere, renderDungeonWayfindingPanel, compassGuidance, compassQuest, seedHuntGuidance, seedHuntObjectives, objectiveKey, compassMenuModel, COMPASS_ARRIVAL, compassTargetArrived, compassArrivalState, compassArrivalReset, compassArrivalStep, COMPASS_RIBBON, RIBBON_CARDINALS, RIBBON_SLOTS, ribbonLayout, compassReadoutState, compassReadout, compassDistanceText, ribbonArc, nearbyPlaces, compassDiscovery, senseRadius } from "./atlas-view.ts";
import { GLIMPSES, GLIMPSE_ORDER, glimpseFor, witnessGlimpse, witnessedGlimpses, glimpseAllowed, glimpseSeen } from "./glimpses.ts";
import { startGlimpse, paintRule } from "./glimpse-render.ts";
import { eldersHeard, elderProgress, ruleRows } from "./elders.ts";
import { relayRuleAt, crossingSection, knownRelaySections } from "./relay-network.ts";
import { questingBeastHoldNote } from "./questing-beast.ts";
import { ensureFarArray, piecesNeeded, relayLean, listenerForm, BOONS, chooseBoon, chooseEnding, relaysUntilReturn, killsToClimb, piecesToUnlock, listenerCycle, LISTENER_CYCLE, LISTENER_RETURN, relaysUntilMove } from "./far-array.ts";
import { ensureSceneState,scenePlaybackPlan,commitScene,replayableScenes,queueScene,sceneDefinition } from "./scenes.ts";
import { chooseWatcherBoon } from "./watcher-fight.ts"; // step 7: the Watcher boon, chosen in the Watcher tab
import { WATCHER_MANTLE, mantleHeld, mantleOn, mantleResting } from "./watcher-mantle.ts"; // step 10: the Watcher's Mantle, taken up in the Wardrobe
import { WATCHER_ARC, watcherBeat, watcherBeatsOwed, watcherScenesWitnessed, watcherEntries, watcherTabShown, watcherKeyStatus, watcherKeyOwed, uncutKey, watcherWatermarked } from "./watcher-arc.ts"; // the Watcher's arc, step 1 (2026-12-13): the Journal's Watcher tab
import { watcherLead, watcherFollowKey } from "./watcher-gate.ts"; // the Watcher's arc, step 3: the gate's Lead and the compass key
import { hasPixelStory,storySequence,createStoryPainter,theatreEntries,witnessedTheatreEntries,storyMenuTitle,playTheatreEntry,fitCanvas } from "./pixel-story.ts"; // 2026-12-08: story scenes, the Sky Glimpse and the Scene Theatre in pixels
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
function compareChips(box,stats,titles=false){
  const chip=(stat)=>{const value=document.createElement("span");value.className=`stat-${stat.direction}`;value.textContent=`${stat.direction==='up'?'↑ ':stat.direction==='down'?'↓ ':stat.direction==='empty'?'◇ ':''}${stat.label} ${stat.formatted}`;if(titles)value.title=stat.direction==='same'?`Matches equipped ${stat.label.toLowerCase()}`:stat.direction==='empty'?"Into an empty slot":`${Math.abs(stat.difference)} ${stat.direction==='up'?'more':'less'} than equipped`;return value};
  const{shown,rest}=compareSplit(stats);for(const q of shown)box.append(chip(q));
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
  h.textContent = names[vendorId] || "Waystation Supplies";
  const shop = vendorShop(save, vendorId);
  intro.textContent = shop.profile==="dungeon-relics"?`${save.currency} marks. This delver carries equipment recovered below: fewer necessities, but a markedly better chance of rare, epic, or relic-quality finds.${game.message ? ` ${game.message}` : ""}`:`${save.currency} marks. Restorative draughts remain dependable; limited stock and equipment rotate after every four newly charted sections.${game.message ? ` ${game.message}` : ""}`;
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
  for (const [id, name, price, stock] of shop.profile==="dungeon-relics"?[]:offers) {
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

import { loadSave, sizeText, journeySizeText, saveGame, autosaveDue, fightUnderway, setWriteTimingListener, flushSaves, loadSettings, saveSettings, effectiveQuality, getActiveSlot, setActiveSlot, listJourneySlots, journeyStats, createJourney, renameJourney, duplicateJourney, deleteJourney, exportJourney, importJourney, recoverJourney, storageReport, saveBlocked, markSlotDamaged, createExclusiveOperation, commitNewJourneyTransition } from "./persistence.ts";
import {
  Game,
  actionReadiness,
  enemyDangerRadius,
  enemyBlowByReach,
  characterStats,
  syncCharacterStats,
  EQUIPMENT_CAPACITY,
  salvageInventoryItem,
  salvageInventoryItems,
  gearReadout,
  compareReadouts,
  forgePreview,
  toughness,
  THREAT_SIGIL,
  threatStep,
  threatMax,
} from "./game.ts";
import { createInput } from "./input.ts";
import { render as baseRender, renderScaleForViewport } from "./renderer.ts";
import { STATS, freshSave, setCompassChoice, setCompassDoor, compassChoiceIs } from "./types.ts";
import { SPELLS, explorationGateOpen, ITEM_TIERS, itemTier, itemScore, describeAffixes, compareItemStats, compareSplit, upgradeCost, lateUpgradeOpen, LATE_UPGRADE, REFINEMENT, refinementOpen, refinementHint, visceraHeld, SMELT, smeltSphere, APERTURE_SKILLS, availableApertureSkills, skillRank, learnApertureSkill, apertureBand, APERTURE_BANDS, spellOpen, scalingOf, SCALING_LABELS, scaledGearNames } from "./items.ts";
import { TESSERACTS, ensureTesseracts, setTesseract, shatterTesseract, tesseractLine, tesseractClassText } from "./tesseracts.ts";
import { PENTAGON_LORE, PENTAGON_FINDING, inscriptionsRead } from "./pentagon.ts";
import { GLYPHS, GLYPH_IDS, RESONANCES, TRIADS, socketGlyph, craftGlyph, describeHost, glyphDustCost, DUST_PER_GLYPH, SPELL_SOCKETS, LAYOUT_HOSTS, saveGlyphLayout, applyGlyphLayout, FIFTH_SOCKET, socketOpen, socketShown, duplicateGlyphNotes, glyphFitsHost } from "./glyphs.ts";
import { ECHOES, ECHO_IDS, NOTCHES, notchesUsed, toggleEcho, toggleLatticeEcho } from "./echoes.ts";
// Release 291: names and HUD glyphs for items on a preset's Build button.
// Release 293 (Tim: "convincing symbols... relevant and easy to discern"): solid, filled item icons (spells stay line drawings).
const ITEM_NAMES = { restorativeDraught: "Restorative Draught", highPotion: "High Potion", maxPotion: "Max Potion", ironbarkTonic: "Ironbark Tonic", lumenPhial: "Lumen Phial", clearrootAmpoule: "Clearroot Ampoule", hullShield: "Hull Shield", submersible: "Submersible Frame", infectorMite: "Infector Mite", kiBlast: "Ki Blast", striderRig: "Strider Rig" }; // a literal, like the others: this table is read at startup (startup-ui-readiness runs it without imports); MITE.name says the same
const ITEM_ICONS = {
  // Strider Rig (2026-11-30, strider-rig.ts): a graphite hip cowl on three spindly legs with brass knees (the rig's own colours).
  striderRig: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12.5L6.2 7.6L2.6 21M12 12.5L17.8 7.6L21.4 21M12 12.5L12.6 21" fill="none" stroke="#3a3f46" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.2" cy="7.6" r="1.3" fill="#c9a24a"/><circle cx="17.8" cy="7.6" r="1.3" fill="#c9a24a"/><ellipse cx="12" cy="11" rx="5.4" ry="3.2" fill="#5d6670" stroke="#aab3bc" stroke-width="1"/><rect x="15.4" y="10.4" width="5" height="1.4" fill="#23272c"/></svg>',
  // Release 339: the potion tiers, the same bottle in red, amber and gold (a star on the Max Potion).
  restorativeDraught: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9.6" y="1.6" width="4.8" height="2.4" rx=".7" fill="#8a5a32" stroke="#4a2f17" stroke-width=".6"/><path d="M10.1 4h3.8v4.3a6.6 6.6 0 1 1-3.8 0z" fill="#1d2228" fill-opacity=".55" stroke="#ece2cc" stroke-width="1"/><path d="M5.9 14.6a6.1 6.1 0 0 0 12.2 0z" fill="#d8443e"/><path d="M6.6 13.4h10.8" stroke="#ff8a7a" stroke-width=".6"/><ellipse cx="9.4" cy="11.6" rx=".9" ry="1.7" fill="#fff" opacity=".55"/></svg>',
  highPotion: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9.6" y="1.6" width="4.8" height="2.4" rx=".7" fill="#8a5a32" stroke="#4a2f17" stroke-width=".6"/><path d="M10.1 4h3.8v4.3a6.6 6.6 0 1 1-3.8 0z" fill="#1d2228" fill-opacity=".55" stroke="#ece2cc" stroke-width="1"/><path d="M5.9 14.6a6.1 6.1 0 0 0 12.2 0z" fill="#e8862e"/><path d="M6.6 13.4h10.8" stroke="#ffc07a" stroke-width=".6"/><ellipse cx="9.4" cy="11.6" rx=".9" ry="1.7" fill="#fff" opacity=".55"/><path d="M17.6 3.2l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="#ffd9a0"/></svg>',
  maxPotion: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9.6" y="1.6" width="4.8" height="2.4" rx=".7" fill="#8a5a32" stroke="#4a2f17" stroke-width=".6"/><path d="M10.1 4h3.8v4.3a6.6 6.6 0 1 1-3.8 0z" fill="#1d2228" fill-opacity=".55" stroke="#ece2cc" stroke-width="1"/><path d="M5.9 14.6a6.1 6.1 0 0 0 12.2 0z" fill="#f2c33a"/><path d="M6.6 13.4h10.8" stroke="#fff0a8" stroke-width=".6"/><ellipse cx="9.4" cy="11.6" rx=".9" ry="1.7" fill="#fff" opacity=".55"/><path d="M18.4 1.6l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" fill="#fff3b0" stroke="#a07a14" stroke-width=".4"/></svg>',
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
  kiBlast: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="16.2" cy="9.4" r="4.6" fill="#9ff0ff" stroke="#3e8fa0" stroke-width="1.1"/><circle cx="16.2" cy="9.4" r="2" fill="#ffffff"/><path d="M3.4 20.4c1.6-3.4 3.4-5.6 5.6-6.6l1.4-4.2c.3-.9 1.6-.7 1.6.3l-.2 3.2 1.6-1.2c.7-.5 1.6.3 1.1 1l-2.6 3.6c-1 1.4-2.6 2.6-4.6 3.4z" fill="#d8b48c" stroke="#6e4a2c" stroke-width="1"/><path d="M11.4 13.6l1.6-1.4M12.6 15.2l1.4-.8" stroke="#9ff0ff" stroke-width="1.2" stroke-linecap="round"/></svg>',
  // Hull Shield: a skiff's hull under a shield (the hull takes no damage).
  // Release 311: a silver submersible with its great round window and a manipulator arm.
  submersible: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.6" width="2.6" height="7" rx=".8" fill="#8f979f"/><rect x="16.4" y="2.6" width="2.6" height="7" rx=".8" fill="#8f979f"/><circle cx="12" cy="10" r="7" fill="#c9cfd6" stroke="#3a4048" stroke-width="1"/><circle cx="12" cy="9.4" r="4.2" fill="#2a6f86" stroke="#3a4048" stroke-width="1"/><path d="M10 7.8a2.6 2.6 0 0 1 3-1" stroke="#ffffff" stroke-width="1" fill="none"/><path d="M5.6 11.6 2.8 14.4l.6 2.6M18.4 11.6l2.8 2.8-.6 2.6" stroke="#7d858e" stroke-width="1.6" fill="none" stroke-linecap="round"/><rect x="8.4" y="16.4" width="2.4" height="3.4" fill="#7d858e"/><rect x="13.2" y="16.4" width="2.4" height="3.4" fill="#7d858e"/><path d="M7.8 20.4h3.6M12.6 20.4h3.6" stroke="#4b525a" stroke-width="1.6" stroke-linecap="round"/></svg>',  // release 315: the robot
  hullShield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.6 14.4h18.8l-2.8 5.6H5.4z" fill="#8a5a32" stroke="#3e2614" stroke-width="1"/><path d="M12 2.4 17.4 4.4v4.3c0 3.3-2.3 5.4-5.4 6.6-3.1-1.2-5.4-3.3-5.4-6.6V4.4z" fill="#3fb6c8" stroke="#d8f6fb" stroke-width="1.2"/><path d="M12 5.4v6.4M9.4 7.8h5.2" stroke="#0f3a42" stroke-width="1.4" stroke-linecap="round"/><path d="M1.6 21.4c2-1 4-1 6 0s4 1 6 0 4-1 6 0 2.6.5 3 .3" stroke="#7fc6e6" stroke-width="1.2" fill="none"/></svg>',
};
import { LANTERN, lanternLit, slotToolName, buffLeft, slotTool, CASTABLES, ATTRIBUTES, PAIRINGS, pairKey, slotted, setSlot, availableCastables, activePairing, ensureSlots , togglePreset, PRESETS, BUTTON_ITEMS, assignPresetItem, SLOTS, SLOT_ACTIONS, SLOT_ORDER, slotLabel, FRAME_TOOLS, setPresetSlot } from "./spell-slots.ts";
import { OCULUS, drawOculusDais, oculusTarget, oculusAvailable } from "./oculus.ts"; // release 874: the Oculus's dais and warp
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
import { reloadPips, powerAegisLeft, encumberedAny } from "./hit-cast-passives.ts"; // Rapid Reload's pips (Tim, 2026-11-19)
import { WORLD_WAIT, BRANCHES, BRANCH_IDS, NODE_EFFECTS, POINT_EVERY, pointsEarned, pointsFree, hasNode, branchCaps, learnRank, learnMod, learnExtra, chooseCap, respec, respecCost, awakenCheck, awaken, awakenedText, AWAKEN_COST, ALT_PASSIVES, ALT_UNLOCK_TIER, altUnlocked, altOpen, altChosen, toggleAlt, passiveForm, PASSIVE_KEYS, toggleLatticePassive, latticePassiveGroups, learnAerialStep, capstoneOf, aerialDiscipline } from "./constellation.ts";
import { homeName, homeKey, homeCandidate, townAt, homePlaceName } from "./hometowns.ts";
import { crownTomeBook, lensHeld, CROWN } from "./crown-finale.ts"; // the Crown (phase 4b): the chain as a book in the Reciter's Tome; the Queen's Lens
// The Queen's Lens held up (a key item, in the pack's supplies): game.ts holdQueensLens (crown-finale-run.ts holdLens, then the Lid threshold)
import { DUNGEON_TRAPS } from "./dungeon-traps.ts";
import { FIELD_KEYS, TOOL_FORM_KEYS, fieldForm } from "./lattice-fields.ts";
import { ensureLattice, latticeOpen, latticeWhy, latticeCountLine, latticeSlots, nextSlotCost, unlockSlot, latticePassives, latticeEchoes, TRANSIT_LATTICE, LATTICE_LORE, KINDS as LATTICE_KINDS } from "./transit-lattice.ts";
import { currentObjective, validActions, dungeonHistory, journalOnce, journalDisplayEntries, chronicleLines, STAT_RESPEC, BODY_SWAP } from "./interactions.ts";
import { retiredJournalEntry } from "./townsfolk.ts"; // Tim (2026-11-20): townsfolk cannot be harmed
import { applyDungeonDiscovery, dungeonPointDiscovered, dungeonTileVisibility } from "./dungeon-framework.ts";
import { LAB_FOG, labFogOf, labFogAt, labFogState } from "./labyrinths.ts"; // LAB_FOG: a labyrinth chamber's map shows only what has been seen
import { worldStewardReport } from "./story.ts";
import { ensureViewportState,acceptViewportHunt,deferViewportHunt,archiveViewportHunt,foundryTrialDecision,foundryAdmission,huntIntegrationDiagnostics } from "./foundry.ts";
import {
  generateRegion as generateWorldRegion,
  generateDungeon,
  sectionSummary,
  sectionSites,
  regionalThreat,
  apertureTier,
  APERTURE_THRESHOLDS,
  perceived,
  wayfindingTargets, sectionSignals,
  wayfindingCues,
} from "./world.ts";
import { warmWayfindingSignals, keptSectionSignals } from "./world.ts";
import { bellsRung, BELLS, BELL_GLIMPSES, BELL_FINAL } from "./bells.ts"; // release 431
import { pagesFound, PAGE_TEXT, PAGES_FINAL, TORN_PAGES, PAGE_EYELID } from "./torn-pages.ts"; // release 595
import { THREADS, THREAD_ORDER, threadsStarted, threadFound, arcanaProgress, arcanaUnlockFrom } from "./threads.ts"; // release 627; arcana regions (2026-11-11)
import { trailLeads } from "./thread-trails.ts"; // 2026-11-21: a thread the compass can follow once begun (the Washing at Sallowby)
import { SECOND_WAYFARER, SECOND_SIGHTINGS, SECOND_ENDING, SECOND_FOOTPRINTS, secondBegun, secondFound, secondNext, secondTraceText } from "./second-wayfarer.ts"; // the Second Wayfarer
import { ILSE_MEETINGS, ilseMet } from "./ilse.ts"; // the Journal's Arcana tab
import { WORLD_BEASTS, retreatsUnderWay } from "./world-beasts.ts"; // release 605
import { createSimClock, simClockStep, simClockDraw } from "./sim-clock.ts"; // feel pass 1: fixed 60 Hz steps, interpolated drawing
import { PROVING_GROUND_HANDOFF, provingGroundOptionRows, provingGroundAccess, handoffRecord, writeHandoff } from "./proving-ground-handoff.ts"; // release 791
import { TRAINING_YARD, yardOffer, yardRequest, yardSetup } from "./training-yard.ts"; // progression Phase 5: the how-to page's Try it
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
    if (game.riftAimArmed?.()) { const at = closeViewAimPick(game, r.width, r.height, e.detail.clientX - r.left, e.detail.clientY - r.top, game.riftReach?.()); game.riftAimTap(at || q); persistSoon(); return; } // RIFT_AIM: the tap after arming Rift Step picks its point (the ground or a roof under the finger; RIFT_AIM_PLAY: the sky or a wall face is a point in the air, and a point past the reach is met at the reach)
    const hit = save.aimMode !== "build" && save.aimMode !== "act" && game.enemyAt(q.x, q.y); // release 309: tap a creature to lock on
    if (!hit && game.placeShadowClone?.(q.x, q.y)) { persistSoon(); return; } // release 365: the tap after a Shadow Clone sets it; 387: a tap on a creature locks it instead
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
    if (game.kitchenRequested) { const id = game.kitchenRequested; game.kitchenRequested = null; kitchenPick = []; openKitchen(id, game.message); } // release 447: Act at a cook opens the kitchen
    const tool = document.querySelector('[data-action="tool"]'),
      attack = document.querySelector('[data-action="attack"]'),
      act = document.querySelector('[data-action="interact"]');
    $("#attackInfo").textContent =
      `ATTACK ${save.equipment[save.activeWeaponSlot]?.name || "none"}`;
    $("#spellInfo").textContent =
      `SPELL ${(SPELLS[save.equippedSpell] || SPELLS["ember-ring"]).name}`;
    $("#toolInfo").textContent =
      `TOOL ${save.equipment.secondary?.name || "none"}${save.aimMode === "tool" ? " [ACTIVE]" : ""}${game.roundsSummary?.() || "" /* tool rounds (game.ts roundsSummary) */}${(game.orreryLockUntil || 0) > (game.lastUpdateNow || 0) ? ` · overloaded ${Math.ceil((game.orreryLockUntil - game.lastUpdateNow) / 1000)}s` : ""}`; // the Aether Orrery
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
  mapView = { x: game.rx, y: game.ry, zoom: 1, selected: null, panX: 0, panY: 0 },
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
// Menu phase 1 (2026-12-17): a banner never covers the expanded HUD's buttons; while the HUD is open it sits just below it.
// Measured only when a banner shows or the HUD opens or closes, never per frame.
function placeEventBanner() {
  const banner = document.getElementById("eventBanner"), box = document.getElementById("hud");
  if (!banner) return;
  banner.style.top = box?.classList.contains("expanded") ? `${Math.round(box.getBoundingClientRect().bottom + 8)}px` : "";
}
// Menu phase 1: a row of tabs that scrolls sideways shows a fade on the side that has more, and opens with the current tab in view.
function tabRowHints(row) {
  const sync = () => { const max = row.scrollWidth - row.clientWidth; row.classList.toggle("more-left", row.scrollLeft > 2); row.classList.toggle("more-right", row.scrollLeft < max - 2); };
  if (!row.tabHints) { row.tabHints = true; row.addEventListener("scroll", sync, { passive: true }); } // menu phase 3: Options keeps one row across renders
  requestAnimationFrame(() => { const cur = row.querySelector("[aria-current],[aria-selected=\"true\"]"), seen = cur && cur.offsetLeft >= row.scrollLeft && cur.offsetLeft + cur.offsetWidth <= row.scrollLeft + row.clientWidth; if (cur && !seen && row.scrollWidth > row.clientWidth) row.scrollLeft = Math.max(0, cur.offsetLeft - (row.clientWidth - cur.offsetWidth) / 2); sync(); });
}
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
  hintCard.t.textContent=h.text;hintCard.how.hidden=!h.howTo;hintCard.how.onclick=()=>{hideHint();openJournal(`howto:${h.howTo}`)};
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
  {const done=takeCompletedReading();if(done)showEventBanner("RECITATION COMPLETE",`${done==="elders"?"The Elder Wanderers":READINGS[done].name} · Mastered`,"discovery");} // release 191 (Tim)
  if(game.glimpseCue){const cue=game.glimpseCue;game.glimpseCue=null;const id=glimpseRun?null:glimpseFor(save,cue,game.rx,game.ry,Math.random,{family:settings.familySafe});if(id)playGlimpse(id)} // release 193
  for (const e of game.enemies) if (!e.dead && (e.boss || e.apertureEncounter) && !announcedThreats.has(e.id)) {
    announcedThreats.add(e.id);
    // Release 527 (Tim: "when you're in a dungeon, [it] should only say major threat when there's a world boss... there
    // shouldn't be any announcement when you get into the dungeon"): in a crossing only a world beast is announced.
    if (game.area !== "dungeon" || e.worldBeast || e.worldBoss) showEventBanner(e.boss ? "MAJOR THREAT" : "CORRIDOR BREACH", e.kind.replace(/([A-Z])/g," $1").trim() + " has entered this section", "danger");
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
    q = regionalThreat(game.rx, game.ry),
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
    detail.textContent = `Threat ring ${q.ring} · enemy vitality ×${q.hpMultiplier.toFixed(2)} · memories ${p.discoveries.memories}`;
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
function navigationTargets() {
  navigationStats.lookups++;syncGuidance();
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
// Active quests (Journal tab, release 155): every hunt, errand and story lead in progress, with where it is and a
// button that points the compass at it. Nothing here is drawn on the compass itself.
const LISTENER_LEAD="The Listener",MOUTH_PIN="The Far Array"; // menus phase 2: the Listener's lead, by its name; the pin name stays as saved compass choices hold it
function activeQuests(){
  // 2026-11-19 (Tim: the compass is sticky): an entry with `follow` is a source the compass can follow (types.ts
  // save.guidance.follow); the Journal's "Point compass here" and the compass menu choose it, and it no longer leads by itself.
  const out=[],add=(title,detail,at,follow=null,pin=null,kind="quest")=>out.push({title,detail,at:at&&Number.isInteger(at.rx)&&Number.isInteger(at.ry)?{rx:at.rx,ry:at.ry}:null,...(follow?{follow}:{}),...(pin?{pin}:{}),kind}); // menus phase 3: `kind` (atlas-view.ts QUEST_PAGE.kinds) files it on the Quests page
  for(const q of questLeads(save))add(q.title,q.detail,q.at,q.follow,null,save.quests?.open?.[q.id]?.by==="deed"?"deed":"quest"); // progression Phase 7: the quests (quest-places.ts), first
  for(const c of Object.values(save.viewport?.contracts||{}))if(["accepted","tracking","target-located"].includes(c?.status))add(`Hunt: ${c.title||"Viewport hunt"}`,`${c.id===save.viewport.activeHuntId?"Tracked hunt · ":""}${String(c.status).replace("-"," ")}${c.summary?` · ${c.summary}`:""}`,c.target,{kind:"hunt",id:c.id},null,"hunt");
  for(const[id,q]of Object.entries(save.farQuests||{}))if(q?.status==="open"){const name=farQuestInfo(id)?.name||id;add(name,"A far quest. Its people wait at the heart of their land.",q,{kind:"far",id,name},null,"far")}
  { const r=rescueGuidance(save.mounts?.hatchling);if(r)add(HATCHLING.quest.names.quest,"His mother at the Beast Hotel asked you to save him.",r,{kind:"rescue"},null,"rescue"); }
  for(const c of calcineLeads(save,game.area==="overworld"?{rx:game.rx,ry:game.ry}:null))add(c.title,c.detail,c.at,c.follow,null,"calcine"); // 2026-12-11: one Lead for each open outer quest // the Calcine's outer quests (calcine.ts): the Tithe Road, then the way back in to the Saggars
  const w=save.wanderer?.quest;if(w)add("Old Quillon's errand",w.done?"Done. Find Quillon on the road to collect your pay.":w.type==="hunt"?`Defeat creatures: ${w.progress}/${w.goal}.`:w.type==="cache"?"Find his buried satchel.":"Stand in any town square.",w.type==="cache"&&!w.done?w.target:null,null,null,"errand");
  const beast=save.questingBeast?.active;if(beast)add("The Questing Beast",`It roams this section. ${questingBeastHoldNote(save)}`,beast,null,null,"beast");
  const far=save.relayNetwork?.coordinate;if(far){/* menus phase 2: titled "The Listener"; its pin keeps the name "The Far Array" (atlas-view.ts MOUTH_PINS) */const f=ensureFarArray(save),n=relaysUntilReturn(save),pieces=`Gate ${f.gate}: ${f.toNext||0}/${piecesToUnlock(f.gate)} pieces`;/* 2026-11-05: the Listener's cycle (LISTENER_CYCLE v2) */const mv=f.cycle>=3?relaysUntilMove(save):null,moveIn=mv==null?"":` The Mouth moves in ${mv} relay${mv===1?"":"s"}.`;/* v3 (2026-11-25) *//* menus phase 3: what to do first (the Quests card's line), the pieces after */if(f.cycle>=3&&f.quiet&&f.moves)add(LISTENER_LEAD,`The Listener has left its Mouth at ${far.rx}, ${far.ry}; answer ${n} more relay${n===1?"":"s"} and the Mouth moves, with a Listener waiting at the new one. ${pieces}.`,far,null,MOUTH_PIN,"listener");else if(!f.quiet)add(LISTENER_LEAD,`A Listener waits at its Mouth: ${far.rx}, ${far.ry}.${moveIn} ${pieces}${LISTENER_CYCLE.sealsCall?` · seals ${f.pieces}/${piecesNeeded(f.gate)}`:""}.`,far,null,MOUTH_PIN,"listener");else if(!f.moves)add(LISTENER_LEAD,`The Listener is away; answer ${n} more relay${n===1?"":"s"} and one returns to its Mouth at ${far.rx}, ${far.ry}. ${pieces}.`,far,null,MOUTH_PIN,"listener");else add(LISTENER_LEAD,`Gate unlocked (tier ${f.gate}). No coordinate for the next Mouth yet: answer ${n} more relay${n===1?"":"s"}.`,null,null,MOUTH_PIN,"listener")}
  // Pentagon finding (Tim, 2026-11-05: "it's completely on you to find it"): neither a hunt nor a followed sigil is a quest entry,
  // a compass target or an Atlas pin; the Journal's own lines say, in words, which way and how far.
  { const w=watcherLead(save);if(w)add(w.title,w.detail,w.at,w.follow,null,"watcher"); } // the Watcher's arc, step 3 (watcher-gate.ts): Kept, Out There
  { const at=secondNext(save);if(at)add(SECOND_WAYFARER.title,`Someone dressed as you, a section ahead. Go where they marked: ${secondFound(save)} of ${SECOND_WAYFARER.sightings} found.`,at,{kind:"quest",id:"second"},null,"second"); } // the Second Wayfarer's trail: the compass follows it once taken up
  for(const t of trailLeads(save))add(t.title,t.detail,t.at,t.follow,null,"thread"); // 2026-11-21: a followed thread (thread-trails.ts): the crossing holding its next piece
  if(save.arcana?.starter==="set"&&!(save.lore?.surveyor?.links||[]).length)add("The Cairn Keeper's errand","Go into any crossing: the first link of Abel Corwin's chain lies in the first one you enter.",null,{kind:"quest",id:"errand"},null,"errand"); // 2026-11-11: the first quest
  const echo=save.story?.arcs?.cartographersEcho;if(echo?.site&&!echo.completed)add("The Unwritten Meridian","The cartographer's echo waits here.",echo.site,null,null,"story");
  if(save.narrative?.facts?.["leads.active"]&&!save.narrative.facts["leads.complete"])add("Relay leads","Follow the wayfinding marks toward the buried crossings.",null,{kind:"quest",id:"leads"},null,"relay");
  if(save.worldFlags?.worldBossAwake&&!save.worldFlags?.worldBossDead)add("A great enemy","Something vast waits at the heart of the Corridor.",{rx:0,ry:0},null,null,"enemy");
  return out;
}
// Progression Phase 7: threads begun whose ending holds a hinted reward (quests.ts, visibility H) and has not given it yet. A hidden
// one (X) is never listed: its reward arrives unannounced.
function threadLeads(){
  const out=[],claimed=save.lore?.arcanaClaimed||{};
  for(const set of [...Object.keys(THREAD_REWARDS),...SEEDED_IDS.map((id)=>carrierOf(save,id))]){const t=threadReward(save,set);if(!t||t.seen!=="H"||claimed[set]||!storyWithheld(save,t.ability))continue;
    const T=THREADS[set],n=T?threadFound(save,set).length:0;if(!T||!n||n>=T.pieces.length)continue;out.push({title:T.title,detail:`${n} of ${T.pieces.length} · something waits at the end`})}
  return out;
}
// Menus phase 3, the Quests page (Tim, 2026-12-17: "every kind of quest in one place"; atlas-view.ts QUEST_PAGE). The Journal's
// Quests tab: the Tracked card (what the compass follows, with Stop), then one sideways row of sub-tabs: Main arcs (the Watcher, the
// Listener, the Calcine, the Second Wayfarer), Quests, Stories, Relic hunts, Region & world, Rumours, Done. Every lead is the same
// card (questCard): title, a small type tag, the next step, where it lies, and "Point compass here". Folded in here: the old Stories,
// The Listener, The Watcher and Deep expeditions tabs (their pages, whole) and the Pack's Relic Hunter rows. Built only as it opens.
// questBoard: every live lead once. The compass's hold menu reads the same list (compassMenuData; `compass` marks the rows it offers,
// in the order it always had: the quests under way, then the rumours with a place); `page` adds the rows only this page shows.
function questBoard(page=true){
  const out=activeQuests().map((q)=>({...q,compass:true}));
  for(const r of rumourLeads(save))out.push({title:r.title,detail:r.detail,at:r.at||null,...(r.zone?{zone:r.zone}:{}),kind:r.title===RELIC_LEADS.name?"relic":"rumour",compass:!!r.at}); // Phase 4: rumours with a place (a hinted home's nearest edge, a wonder's section)
  if(page){
    for(const m of milestonesUnderWay(save))out.push({title:m.line,detail:`Something answers at ${m.need.toLocaleString("en-US")}.`,at:null,kind:"milestone"}); // Phase 6: each shown from its first count
    for(const t of threadLeads())out.push({title:t.title,detail:t.detail,at:null,kind:"thread"}); // Phase 7: a hinted thread reward, once its thread is begun
    for(const o of objectiveList())if(o.kind==="challenge")out.push({title:o.name,detail:`Not yet cleared. In ${regionWords(save,o.rx,o.ry)}.`,at:{rx:o.rx,ry:o.ry},kind:"challenge"}); // with the region's name, not only its section
  }
  for(const e of out)e.current=questPointed(e);
  return out;
}
// Whether the compass follows this lead now, and pointing it there: one matcher (types.ts compassChoiceIs). A lead shown under a new
// title keeps its old pin name (`pin`, menus phase 2), so a compass choice already saved still matches.
function questPointed(e){return e.follow?compassChoiceIs(save.guidance,{follow:e.follow}):e.at?compassChoiceIs(save.guidance,{pin:{rx:e.at.rx,ry:e.at.ry,name:e.pin||e.title}}):false}
function questPoint(e){if(e.follow)chooseGuidance({follow:e.follow});else if(e.at){compassPin={rx:e.at.rx,ry:e.at.ry,name:e.pin||e.title,...(e.zone?{zone:e.zone}:{})};rememberGuidance()}}
// The compass's choice when it is none of the board's leads: a pin (the Array Mouth), a marker, or an objective tapped to.
function questTrackedOther(){
  syncGuidance();
  if(compassPin)return{title:compassPin.name||"A place on the Atlas",tag:"Pinned",detail:"",at:Number.isInteger(compassPin.rx)?{rx:compassPin.rx,ry:compassPin.ry}:null,...(compassPin.zone?{zone:compassPin.zone}:{})};
  if(compassFollow?.kind==="marker"){const w=compassFollow.id==="waypoint"?save.manualWaypoint:(save.mapMarks||[]).find((m)=>`mark:${m.color}`===compassFollow.id);return{title:compassFollow.id==="waypoint"?(w?.label||"Your waypoint"):`${MAP_MARKS.names[w?.color]||"A"} mark`,tag:"Marker",detail:"",at:w&&Number.isInteger(w.rx)?{rx:w.rx,ry:w.ry}:null}}
  if(compassFollow)return{title:compassFollow.name||"A lead",tag:"Lead",detail:"",at:null};
  if(compassPick!=null){const o=objectiveList().find((q)=>objectiveKey(q)===compassPick);return{title:o?.name||"An objective",tag:"Objective",detail:"",at:o&&Number.isInteger(o.rx)?{rx:o.rx,ry:o.ry}:null}}
  return null;
}
// One card everywhere: the title and a small type tag, one line on what to do next (the rest behind an ⓘ fold), where it lies, and
// "Point compass here" (advance tier, the card's one action) or, on the Tracked card, Stop pointing.
function questCard(e,sub,{tracked=false}={}){
  const T=QUEST_PAGE.tracked,card=document.createElement("article"),head=document.createElement("div"),t=document.createElement("strong"),tag=document.createElement("span");
  card.className=`quest-card${tracked?" is-tracked":e.current?" is-current":""}`;head.className="quest-head";t.textContent=e.title;tag.className="quest-tag";tag.textContent=e.tag||questKind(e.kind).tag;head.append(t,tag);card.append(head);
  const [next,...more]=sentences(e.detail);
  if(next){const p=document.createElement("p");p.className="quest-next";p.textContent=next;card.append(p)}
  const where=questWhere(e,game.rx,game.ry);if(where){const p=document.createElement("p");p.className="quest-where";p.textContent=where;card.append(p)}
  if(more.length)card.append(infoFold("More",more));
  if(tracked)card.append(uiButton(T.stop,()=>{chooseGuidance();openJournal(`quests:${sub}`)}));
  else if(e.follow||e.at){const b=uiButton(e.current?T.pointed:T.point,()=>{questPoint(e);openJournal(`quests:${sub}`)});if(!e.current)ctl(b,"go");card.append(b)}
  return card;
}
function questEmpty(out,text){const p=document.createElement("p");p.className="options-note quest-empty";p.textContent=text;out.append(p)}
function questSubhead(out,text){const h=document.createElement("h4");h.className="quest-subhead";h.textContent=text;out.append(h)}
const QUEST_TAB_KEY="corridor-quest-tab"; // the last sub-tab: a per-device convenience, never the save
let questTab=(()=>{try{return localStorage.getItem(QUEST_TAB_KEY)}catch{return null}})();
function renderQuests(out,{sub=null,focus=null}={}){
  const board=questBoard(),groups=questGroups(board),done=questsDone(),relics=!!save.relicHunt?.spider?.owned||groups.relics.length>0||relicKindsFound(save).found>0;
  const shown=questTabsShown({relics,done:done.length}),tab=questTabPick(sub,questTab,shown);
  if(tab!==questTab){questTab=tab;try{localStorage.setItem(QUEST_TAB_KEY,tab)}catch{}}
  { const box=document.createElement("section"),h=document.createElement("h3"),e=questTracked(board)||questTrackedOther();box.className="quest-tracked";h.textContent=QUEST_PAGE.tracked.title;box.append(h); // the quest the compass follows
    if(e)box.append(questCard(e,tab,{tracked:true}));else questEmpty(box,QUEST_PAGE.tracked.none);out.append(box); }
  const nav=document.createElement("div");nav.className="codex-tabs arc-subtabs quest-subtabs";
  for(const[id,label]of shown){const b=uiButton(label,()=>openJournal(`quests:${id}`));if(id===tab)b.setAttribute("aria-current","page");nav.append(b)}
  out.append(nav);tabRowHints(nav);
  const body=document.createElement("div");body.className="quest-group";out.append(body);
  const cards=(list)=>{for(const e of list)body.append(questCard(e,tab))},kind=(list,k)=>list.filter((e)=>e.kind===k),not=(list,k)=>list.filter((e)=>e.kind!==k);
  if(tab==="arcs")renderArcs(body,groups.arcs,focus);
  else if(tab==="quests"){cards(groups.quests);if(!groups.quests.length)questEmpty(body,QUEST_PAGE.empty.quests)}
  else if(tab==="stories"){cards(groups.stories);renderArcana(body)}
  else if(tab==="relics")renderRelics(body,groups.relics);
  else if(tab==="region"){const ch=kind(groups.region,"challenge");cards(not(groups.region,"challenge"));if(ch.length){questSubhead(body,"Unfinished challenges you have found");cards(ch)}if(!groups.region.length)questEmpty(body,QUEST_PAGE.empty.region);renderDeep(body)}
  else if(tab==="rumours"){const ms=kind(groups.rumours,"milestone");cards(not(groups.rumours,"milestone"));if(ms.length){questSubhead(body,"Milestones");cards(ms)}if(!groups.rumours.length)questEmpty(body,QUEST_PAGE.empty.rumours)}
  else if(tab==="done")for(const e of done)body.append(questCard(e,tab));
  if(focus)requestAnimationFrame(()=>{const t=body.querySelector(`[data-focus="${focus}"]`);if(t&&journal.open)journal.scrollTop+=t.getBoundingClientRect().top-journal.getBoundingClientRect().top-72});
}
// Main arcs: each arc under its name, its lead as a card, then its whole page (the old Journal tab) behind one fold, opened when it
// waits on a choice (a boon, the last line, a key) or when a pointer led here (openJournal("watcher"), ("gate")).
function renderArcs(out,leads,focus){
  const of=(k)=>leads.filter((e)=>e.kind===k);
  const arc=(id,title,list,page,open,extra=null)=>{const sec=document.createElement("section"),h=document.createElement("h3");sec.className="quest-arc";sec.dataset.focus=id;h.textContent=title;sec.append(h);for(const e of list)sec.append(questCard(e,"arcs"));
    if(extra)extra(sec);
    if(page){const d=document.createElement("details"),s=document.createElement("summary");d.className="arc-page";d.open=!!open||focus===id;s.textContent=`${title}: the whole page`;d.append(s);page(d);d.querySelector(":scope > h3")?.remove();sec.append(d)}
    secs.push([title,sec])};
  const w=save.watcher||{},f=ensureFarArray(save),secs=[];
  if(watcherTabShown(save)||of("watcher").length)arc("watcher",WATCHER_ARC.heading,of("watcher"),renderWatcher,(Array.isArray(w.offer)&&w.offer.length>0)||watcherKeyOwed(save)); // as the Watcher tab was: shown once met
  arc("listener",LISTENER_LEAD,of("listener"),renderFarGate,f.offer.length>0||!!f.endingPending||!of("listener").length);
  if(of("calcine").length)arc("calcine","The Calcine",of("calcine"),null,false);
  if(secondBegun(save)||of("second").length)arc("second",SECOND_WAYFARER.title,of("second"),null,false,renderSecondArc);
  if(secs.length>1){const jump=document.createElement("div");jump.className="quest-jumps";for(const[title,sec]of secs)jump.append(uiButton(title,()=>{journal.scrollTop+=sec.getBoundingClientRect().top-journal.getBoundingClientRect().top-72}));out.append(jump)} // a long tab: one tap to each arc
  for(const[,sec]of secs)out.append(sec);
}
// Relic hunts (from the Pack's Supplies): the brass spider's level and sense, its triangulation gauge, the live relic lead, and the
// world's relics found out of all of them.
function renderRelics(out,leads){
  const sp=save.relicHunt?.spider,k=relicKindsFound(save);
  if(sp?.owned){
    const q=hunterProgress(save),g2=regionStatus(save),gauge=g2?g2.gauge:0,card=document.createElement("article"),head=document.createElement("div"),t=document.createElement("strong"),tag=document.createElement("span"),sense=document.createElement("p"),meter=document.createElement("div"),fill=document.createElement("span"),ml=document.createElement("p");
    card.className="quest-card relic-hunter";head.className="quest-head";t.textContent=`${SPIDER_NAME} · level ${q.level}`;tag.className="quest-tag";tag.textContent=sp.lock?"Hunting":"Senses";head.append(t,tag); // menus phase 2: the spider by its name in every menu
    sense.className="quest-next";sense.textContent=sp.lock?`Hunting ${sp.lock.name}.`:`It senses relics within ${q.stats.tiles} tiles${q.stats.sections?` and ${q.stats.sections} section${q.stats.sections===1?"":"s"} round you in the open world`:" here"}.`;
    meter.className="quest-meter";meter.setAttribute("role","img");meter.setAttribute("aria-label",`Triangulation ${gauge}%`);fill.style.width=`${Math.max(0,Math.min(100,gauge))}%`;meter.append(fill);
    ml.className="quest-where";ml.textContent=`Triangulation ${gauge}% · rank ${q.level} of ${RELIC_HUNTER.levels.length}${q.max?" · fully grown":` · ${q.xp}/${q.next} toward level ${q.level+1}`}`;
    card.append(head,sense,meter,ml,infoFold("How the spider hunts",[`A clockwork spider. It rides on your shoulder and hops down to walk you toward relics and unique sites it senses, in dungeons, digs and Pentagons too.`,`Its side tells ${q.stats.dirs===4?"left, right, ahead or behind":q.stats.dirs===8?"the eight ways":"the way within a few degrees"}.`,"It learns from every find, new section and crossing, never from fights.","New ground, crossings and great foes fill the gauge; when it is full it gives a lead."]));out.append(card);
  }
  questSubhead(out,"The live lead");
  for(const e of leads)out.append(questCard(e,"relics"));
  if(!leads.length)questEmpty(out,"No lead yet: new ground, crossings and great foes fill the gauge, and the spider leads you when it is full.");
  questSubhead(out,"Relics found");
  { const p=document.createElement("p"),dots=document.createElement("p");p.className="options-note";p.textContent=`${k.found} of the world's ${k.total} relics found${k.found?"":" yet"}.`;dots.className="quest-dots";dots.textContent=Array.from({length:k.total},(_,i)=>i<k.found?"●":"○").join(" ");dots.setAttribute("aria-label",`${k.found} of ${k.total}`);out.append(p,dots); }
}
// Region & world: the deep expeditions (the old tab, whole), after the leads.
function renderDeep(out){
  const heading=document.createElement("h3");heading.textContent="Deep expeditions";heading.dataset.focus="deep";out.append(heading);
  const records=Object.entries(save.consequences?.dungeons||{}).filter(([,h])=>h.deep?.name);
  if(!records.length){const empty=document.createElement("p");empty.className="options-note";empty.textContent="No deep landmark has been entered yet.";out.append(empty)}
  for(const[id,h]of records){const p=h.deep,article=document.createElement("article"),title=document.createElement("h3"),text=document.createElement("p"),story=document.createElement("p");article.className="item codex-card place-card";title.textContent=`${p.name} · ${p.archetype}`;text.textContent=`Objectives ${p.completedObjectiveIds?.length||p.defeatedWingIds?.length||0}/${p.requiredObjectiveIds?.length||3} · discovered levels ${p.discoveredLevelIds?.length||1} · recovery ${p.activeAnchor?.name||"entrance"} · opened routes ${p.openedShortcutIds?.length||p.defeatedWingIds?.length||0} · ${p.completed?"cleared":"unresolved"}.`;story.textContent=p.story?.started?`Story: ${p.story.storyId} · beats ${p.story.completedBeatIds?.length||0} · scenes ${p.story.scenesWitnessed?.length||0} · ${p.story.completed?"resolved":"in progress"}.`:"No formal story has been discovered here.";article.append(title,text,story);out.append(article)}
}
// Done: finished quests and threads with what they gave, built only from what the save already holds (no new record).
function questsDone(){
  const out=[],put=(title,kind,detail)=>out.push({title,kind,detail,at:null});
  for(const[id,q]of Object.entries(save.quests?.open||{})){const Q=QUESTS[id];if(Q&&q?.state==="done")put(Q.title,q.by==="deed"?"deed":"quest",`Reward: ${Q.name}. From ${Q.giverName}.`)}
  for(const d of deedsKnown(save))put(d.name,"deed",`${String(d.text||"").replace(/\.?$/,".")} It opened ${d.quest}.`);
  for(const c of Object.values(save.viewport?.contracts||{}))if(c?.status==="completed"){const r=Object.entries(c.reward||{}).filter(([,v])=>Number(v)>0).map(([k,v])=>`${v} ${MATERIAL_WORDS[k]||k.replace(/([A-Z])/g," $1").toLowerCase()}`).join(", ");put(`Hunt: ${c.title||"Viewport hunt"}`,"hunt",r?`Reward: ${r}.`:"Done.")}
  for(const[id,q]of Object.entries(save.farQuests||{}))if(q&&q.status!=="open")put(farQuestInfo(id)?.name||id,"far","Reached: its people met you at the heart of their land.");
  { const n=Number(save.wanderer?.completed)||0;if(n>0)put("Old Quillon's errands","errand",`${n} done, and paid.`); }
  const gave=(id)=>{const t=threadReward(save,id),u=arcanaUnlockFrom(id),U=u&&ARCANA_UNLOCKS[u];return save.lore?.arcanaClaimed?.[id]&&t?`Reward: ${t.name}.`:U&&arcanaHas(save,u)?`Reward: ${U.name}.`:"Its ending is written under Stories."};
  for(const id of THREAD_ORDER){const T=THREADS[id];if(threadFound(save,id).length>=T.pieces.length)put(T.title,"thread",gave(id))}
  if(bellsRung(save).split("").filter(Boolean).length>=BELLS.count)put("The Seven Bells","story",gave("bells"));
  if(surveyorComplete(save))put("The Surveyor's Chain","story",gave("surveyor"));
  if(pagesFound(save).length>=READING_ORDER.length)put(TORN_PAGES.title,"story",gave("pages"));
  if(secondFound(save)>=SECOND_WAYFARER.sightings)put(SECOND_WAYFARER.title,"second",gave("second"));
  { const f=ensureFarArray(save);if(f.listeners>0)put(LISTENER_LEAD,"listener",`${f.listeners} felled.${f.boons.length?` Boons: ${f.boons.map((id)=>BOONS[id]?.name).filter(Boolean).join(", ")}.`:""}`); }
  { const kept=(Array.isArray(save.watcher?.boons)?save.watcher.boons:[]).filter((id)=>Object.hasOwn(WATCHER_ARC.boons,id));if(kept.length)put(WATCHER_ARC.heading,"watcher",`Boon${kept.length===1?"":"s"}: ${kept.map((id)=>WATCHER_ARC.boons[id].name).join(", ")}.`); }
  return out;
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
packButton?.classList.add("pack-hold");packButton?.style.setProperty("--pack-hold-ms",`${PACK_HOLD.ms}ms`);
function openSpiderTalk(){
  if(!packHoldActive(save,false))return;
  const was=game.paused;if(!was)pauseForOverlay();
  const dlg=openTalk(game,REGION_BANNER.kinds);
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
  parry: [[1318.5, 0, 0.12, "square"], [1975.5, 0.02, 0.28, "triangle"], [987.77, 0.05, 0.4, "triangle"]] }; // Power Aegis: a bright struck-metal ring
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
function nowPlaying(event = null) { try { const cue = nowPlayingCue(nowPlayingMemo, nowPlayingState(), event); if (cue) showNowPlaying(cue.title); } catch (error) { console.warn("Now playing failed", error); } }
function showNowPlaying(title) {
  if (!nowPlayingEl || !nowPlayingText) return;
  clearTimeout(nowPlayingTimer);
  const reduce = document.body.classList.contains("reduce-motion"), ribbon = document.querySelector(".compass-ribbon"), box = placeBoxNow();
  nowPlayingEl.classList.toggle("in-box", !!box);
  if (box) { NOW_PLAYING_BOX.at.w = NaN; fitPlaceBox(box); }
  else { // the pill: below the HUD and its expand button, and below Close View's compass ribbon when it shows; never over the controls
    const bottom = (el) => el && el.offsetParent !== null && getComputedStyle(el).display !== "none" ? el.getBoundingClientRect().bottom : 0;
    nowPlayingEl.style.setProperty("--np-top", `${Math.round(Math.max(bottom($("#hud")), bottom($("#hudExpand")), bottom(ribbon)) + 6)}px`);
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
    director = new MusicDirector({ seed: hashSeed(`${save.seed}:director`), calmOnly: settings.soundtrack === "calm" });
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
    const r = s * .34; ctx.fillStyle = warn ? `rgba(255,${120 + 80 * pulse},40,.75)` : rest ? "#3a1e1488" : "#5a2a1499"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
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
  if (g.swing && layer) drawSwingSweep(ctx, g.swing, sx, sy, s); // Close View's floor; Standard View draws it with the Wayfarer (renderer.ts)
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
  overlayPause = false; gearPick = null; // release 469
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
// ---------------------------------------------------------------- menus phase 4: the menu hub (Tim, 2026-12-17; atlas-view.ts MENU_HUB)
// The pause menu is the hub: Resume, then Pack · Quests · Bestiary · World · Build · Options. A tile opens its section's panel as
// it always was (routing, not a rebuild). Every section panel wears one header: the section's icon and name, "‹ Menu" (up to the
// hub) and the X (to the game). Back goes up one level (backPressed, atlas-view.ts menuBackStep). A section's last tab is kept on
// this device (MENU_TAB_KEY, localStorage, never the save) and its scroll for the session (menuScroll: one number per tab). The
// tiles' lines are worked out as the hub opens (refreshHub), never per frame; a fade is one short opacity animation (menuFade).
const MENU_TAB_KEY="corridor-menu-tabs";
const menuTabs=(()=>{try{const v=JSON.parse(localStorage.getItem(MENU_TAB_KEY)||"{}");return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}catch{return{}}})();
function rememberMenuTab(section,tab){if(typeof tab!=="string"||menuTabs[section]===tab)return;menuTabs[section]=tab;try{localStorage.setItem(MENU_TAB_KEY,JSON.stringify(menuTabs))}catch{}}
const menuScroll=new Map(),sectionDialogs=[panel,atlas,journal,optionsPanel];
let menuAt=null,journalMode="chronicle"; // the section on show ({dialog, section, tab}); the Journal's open tab
const menuKey=(at)=>`${at.section}:${at.tab}`;
function menuShowsSection(d){return d===panel?!!panel.querySelector("#panelBody > .section-head"):sectionDialogs.includes(d)}
function markSection(dialog,section,tab){menuAt={dialog,section,tab:String(tab)}}
function keepSectionScroll(d){if(d&&menuAt?.dialog===d&&d.open&&menuShowsSection(d))menuScroll.set(menuKey(menuAt),d.scrollTop)}
function restoreSectionScroll(){const at=menuAt;if(at?.dialog?.open&&menuShowsSection(at.dialog))at.dialog.scrollTop=menuScroll.get(menuKey(at))||0}
const menuStill=()=>!!(settings.reduceMotion||settings.safeMode||globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
// The fade (MENU_HUB.fadeMs) is the browser's own animation of opacity, so no style rule changes under it. `parts`: a tab's page
// fades without its header and tab row, and only the children on screen (at most a screenful, never the whole list).
function menuFade(el,parts=false){
  if(!el||menuStill()||typeof el.animate!=="function")return;const fade=(n)=>{try{n.animate(MENU_FADE,{duration:MENU_HUB.fadeMs,easing:"ease-out"})}catch{/* a nicety */}};
  if(!parts)return fade(el);const box=(el.closest("dialog")||el).getBoundingClientRect();
  for(const c of el.children){if(c.matches(".section-head,.section-tabs"))continue;const r=c.getBoundingClientRect();if(r.top>box.bottom)break;if(r.bottom>=box.top)fade(c)}
}
const MENU_FADE=[{opacity:0},{opacity:1}];
// The menu's three soft cues (MENU_HUB.sounds), synthesized like the notice sounds, on the Effects volume; silent in Safe mode,
// muted, or before the first tap has started the audio.
function menuSound(kind){
  const notes=MENU_HUB.sounds[kind],level=Number(settings.effectsVolume??1);if(!notes||!audio||!audioGain||muted||settings.safeMode||!(level>0))return;
  try{const t=audio.currentTime+.005;for(const[f,at,d,type,peak,to]of notes){const o=audio.createOscillator(),g=audio.createGain(),s=t+at;o.type=type;o.frequency.setValueAtTime(f,s);if(to)o.frequency.exponentialRampToValueAtTime(to,s+d);g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(peak*level,s+Math.min(.008,d/3));g.gain.exponentialRampToValueAtTime(.0001,s+d);o.connect(g).connect(audioGain);o.start(s);o.stop(s+d+.02)}}catch{/* sound is a nicety */}
}
// A section's header: the tile's own icon, the section's name and a small crumb (the panel behind it, for now).
function fillSectionHead(head,section,crumb){
  if(!head)return;head.dataset.section=section;const icon=head.querySelector(".section-icon"),name=head.querySelector(".section-name"),small=head.querySelector(".section-crumb");
  if(icon&&icon.dataset.for!==section){icon.dataset.for=section;const svg=$(`#menuHub [data-section="${section}"] .hub-icon`);icon.replaceChildren(...(svg?[svg.cloneNode(true)]:[]))}
  if(name&&name.id!=="mapTitle")name.textContent=MENU_HUB.tiles.find(([s])=>s===section)?.[1]||name.textContent;
  if(small&&crumb!==undefined){small.textContent=crumb;small.hidden=!crumb}
}
// The Pack and Build share the panel that talks, shops and forges also use, so their header is built into the panel's body and
// goes with it; the panel's own X steps aside while it shows (styles.css).
function sectionHeadEl(section,crumb=""){
  const h=document.createElement("header"),back=uiButton("‹ Menu",toHub),icon=document.createElement("span"),title=document.createElement("span"),name=document.createElement("h2"),small=document.createElement("small"),x=uiButton("×",()=>panel.close());
  h.className="section-head";back.className="section-back";icon.className="section-icon";icon.setAttribute("aria-hidden","true");title.className="section-title";name.className="section-name";small.className="section-crumb";x.className="close";x.setAttribute("aria-label","Close");
  title.append(name,small);h.append(back,icon,title,x);fillSectionHead(h,section,crumb);return h;
}
// Up to the hub ("‹ Menu", and Back from a section).
function toHub(){menuSound("tick");const open=sectionDialogs.filter((d)=>d.open);overlayPause=false;for(const d of open)d.close();pause(true)}
// A tile (or a HUD button) opens its section, on its remembered tab and scroll; `sub` a World sub-tab (the HUD's Map: the Atlas).
function openSection(id,sub){
  const route=MENU_HUB.routes[id];if(!route)return;menuSound("confirm");
  const done=route==="pack"?openPackSection():route==="journal:quests"?openJournal("quests"):route==="world"?openWorld(sub):route==="arcanum"?openArcanum():openOptions();
  return Promise.resolve(done).then(()=>{restoreSectionScroll();menuFade(menuAt?.dialog)});
}
// The tiles' one-line summaries, each part guarded so one fault never blanks the hub.
function refreshHub(){
  const f={},tryIt=(fn)=>{try{fn()}catch(error){noteError(error)}};
  tryIt(()=>{f.carried=(save.inventory||[]).filter(Boolean).length;f.marks=save.currency||0});
  tryIt(()=>{const board=questBoard();f.quests=board.length-questGroups(board).rumours.length;f.tracked=!!(questTracked(board)||questTrackedOther())});
  tryIt(()=>{f.met=Object.keys(save.codex?.creatures||{}).length});
  tryIt(()=>{f.place=$("#place")?.textContent||"";f.explored=Object.keys(save.explored||{}).length});
  tryIt(()=>{f.level=save.level;f.free=pointsFree(save)});
  tryIt(()=>{f.slot=getActiveSlot();f.muted=muted});
  const lines=hubLines(f);for(const line of pausePanel.querySelectorAll(".hub-line"))line.textContent=lines[line.dataset.line]||"";
}
// Every way the hub opens (pause, Back, a panel closing, returning from the background) passes here: the lines, then the fade.
{const show=pausePanel.showModal.bind(pausePanel);pausePanel.showModal=()=>{try{refreshHub()}catch(error){noteError(error)}show();menuFade(pausePanel)}}
// Every way a section closes keeps its scroll first (a closed dialog reads a scroll of 0).
for(const d of sectionDialogs){const close=d.close.bind(d);d.close=(value)=>{keepSectionScroll(d);close(value)}}
for(const[id,,button]of MENU_HUB.tiles){const b=document.getElementById(button);if(b)b.onclick=()=>openSection(id)}
for(const head of document.querySelectorAll("dialog > .section-head")){head.querySelector(".section-back").onclick=toHub;fillSectionHead(head,head.dataset.section)}
// The cues, and a tab's fade and scroll, from two listeners per panel: a tab ticks, the X and Resume close, an advance button
// confirms. A section's own tab row (.section-tabs) keeps the old tab's scroll, then opens the new one where it was left.
for(const d of [...sectionDialogs,pausePanel]){
  d.addEventListener("click",(e)=>{const b=e.target?.closest?.("button");if(!b||b.disabled)return;if(b.closest(".codex-tabs,.options-tabs")){if(b.closest(".section-tabs"))keepSectionScroll(d);menuSound("tick")}else if(b.matches(".close,#resume"))menuSound("close");else if(b.matches(".ctl-go"))menuSound("confirm")},true);
  d.addEventListener("click",(e)=>{const b=e.target?.closest?.("button");if(!b||!d.open)return;if(b.closest(".quest-subtabs"))menuFade(d.querySelector(".quest-group"));if(!b.closest(".section-tabs")||menuAt?.dialog!==d)return;restoreSectionScroll();const page=d.querySelector("#journalBody,#panelBody,#optionsBody");menuFade(page,page?.id!=="optionsBody")});
}
// A sub-view goes back to its section: a how-to page to the compendium, the compendium to the Tome, salvage picking to the Gear.
function menuSubView(){
  if(journal.open&&journalMode==="taught")return()=>openJournal("tome");
  if(journal.open&&journalMode.startsWith("howto:"))return()=>openJournal("taught");
  if(journal.open&&worldModeOf(journalMode)?.creature)return()=>bestiaryBack(); // menus phase 5: a creature's page back to the Bestiary, where it was
  if(panel.open&&gearPick&&menuAt?.dialog===panel&&menuAt.tab==="gear"&&menuShowsSection(panel))return()=>{gearPick=null;openPack("gear")};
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
const SPIDER_NAME="The brass spider"; // menus phase 2
const MATERIAL_WORDS={cinderIron:"cinder iron",lumenDust:"lumen dust",weaponSphere:"weapon sphere",armorSphere:"armor sphere"}; // menus phase 2: material keys as words
const optionCategories=["Journeys","Challenge","Performance","Camera","Controls","Accessibility","Hints","Audio","Companion","System"];
let optionCategory=optionCategories.includes(menuTabs.options)?menuTabs.options:"Journeys"; // menus phase 4: the tab last used on this device
const OPTION_LABELS={Companion:"Brass spider"}; // menus phase 2: the spider by its name; the category id stays "Companion"
function optionMessage(text,isError=false){let p=$("#optionsStatus");if(!p){p=document.createElement("p");p.id="optionsStatus";optionsBody.prepend(p)}p.textContent=text;p.className=isError?"options-note options-danger":"options-note"}
function downloadText(name,text){const a=document.createElement("a"),url=URL.createObjectURL(new Blob([text],{type:"application/json"}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const journeyOperation=createExclusiveOperation();
async function switchJourney(slot){if(slot===getActiveSlot()&&!saveBlocked()){resume();return}/* release 734: a blocked slot reloads, so a recovered or imported journey is what plays */try{const result=await journeyOperation.run(async()=>{await persist();await flushSaves();setActiveSlot(slot)});if(result.busy)return optionMessage("Another journey operation is already finishing.",true);location.reload()}catch(error){optionMessage(`Journey switch failed: ${error?.message||error}`,true)}}
function journeyInput(label,value="",placeholder=""){const row=document.createElement("label"),caption=document.createElement("strong"),input=document.createElement("input");row.className="setting-row journey-input";caption.textContent=label;input.type="text";input.value=value;input.placeholder=placeholder;input.autocomplete="off";row.append(caption,input);return{row,input}}
// Progression Phase 2 (docs/progression-design.md 4.0): the creator also asks the progression mode (Exploration recommended) and
// shows "Choose your weapon" and "Choose your tool" cards read from the game's data (progression.ts startCards). Today's kit is
// chosen already, so Create works at once; the choice sets only the starting kit (weapons are never gated; drops go on as now).
function startCardGroup(title,kind,chosen){const box=document.createElement("fieldset"),legend=document.createElement("legend"),grid=document.createElement("div");box.className="start-choice";legend.textContent=title;grid.className="start-cards";for(const c of startCards(kind)){const label=document.createElement("label"),input=document.createElement("input"),text=document.createElement("span"),name=document.createElement("strong"),small=document.createElement("small");label.className="start-card";input.type="radio";input.name=`start-${kind}`;input.value=c.key;input.checked=c.key===chosen;name.textContent=c.name;small.textContent=`Scales with ${c.scales}. ${c.style}${c.goodWith.length?` Good with: ${c.goodWith.join(", ")}.`:""}`;text.append(name,small);label.append(input,text);grid.append(label)}box.append(legend,grid);return{box,value:()=>grid.querySelector("input:checked")?.value||chosen}}
// The Wayfarer's body (journey-start.ts WAYFARER_BODY, 2026-11-25): asked beside the weapon and tool; presentation only.
function startBodyGroup(chosen=WAYFARER_BODY.default){const box=document.createElement("fieldset"),legend=document.createElement("legend"),grid=document.createElement("div");box.className="start-choice";legend.textContent="Choose your Wayfarer";grid.className="start-cards";for(const key of WAYFARER_BODY.bodies){const label=document.createElement("label"),input=document.createElement("input"),text=document.createElement("span"),name=document.createElement("strong"),small=document.createElement("small");label.className="start-card";input.type="radio";input.name="start-body";input.value=key;input.checked=key===chosen;name.textContent=WAYFARER_BODY.labels[key];small.textContent=key==="female"?"Slighter build, long white braid.":"Broader build, white hair tied short.";text.append(name,small);label.append(input,text);grid.append(label)}box.append(legend,grid);return{box,value:()=>grid.querySelector("input:checked")?.value||chosen}}
function startModeGroup(){const box=document.createElement("fieldset"),legend=document.createElement("legend"),grid=document.createElement("div");box.className="start-choice";legend.textContent="Progression";grid.className="start-cards";for(const m of[...PROGRESSION_MODES].reverse()){const label=document.createElement("label"),input=document.createElement("input"),text=document.createElement("span"),name=document.createElement("strong"),small=document.createElement("small");label.className="start-card";input.type="radio";input.name="start-mode";input.value=String(m.mode);input.checked=m.mode===START_KIT.defaults.mode;name.textContent=m.mode===1?`${m.name} (recommended)`:m.name;small.textContent=m.mode===1?`${m.text} Aegis is yours from the start.`:m.text;text.append(name,small);label.append(input,text);grid.append(label)}box.append(legend,grid);return{box,value:()=>Number(grid.querySelector("input:checked")?.value??START_KIT.defaults.mode)}}
function renderJourneyCreator(meta){optionsBody.replaceChildren();const heading=document.createElement("h3"),note=document.createElement("p"),name=journeyInput("Journey name","Wayfarer"),seed=journeyInput("World seed","","Leave blank for a random world"),mode=startModeGroup(),weapon=startCardGroup("Choose your weapon","weapon",START_KIT.defaults.weapon),tool=startCardGroup("Choose your tool","tool",START_KIT.defaults.tool),body=startBodyGroup(),choices=[mode.box,body.box,weapon.box,tool.box],actions=document.createElement("div"),replace=!meta.empty;heading.textContent=replace?`Replace ${meta.name}`:`Start Journey ${meta.slot}`;note.className="options-note";note.textContent=replace?"The current journey will be retained as a recovery snapshot. Creation begins only after explicit confirmation.":"This creates an independent schema-14 journey and makes it active after the save completes.";actions.className="slot-actions";let confirmed=!replace,confirmInput=null;if(replace){const confirmRow=document.createElement("label");confirmInput=document.createElement("input");confirmInput.type="checkbox";confirmRow.className="setting-row";confirmRow.append("I understand this replaces the occupied slot",confirmInput);optionsBody.append(heading,note,name.row,seed.row,...choices,confirmRow)}else optionsBody.append(heading,note,name.row,seed.row,...choices);const create=uiButton(replace?"Confirm and start new journey":"Create journey",async()=>{confirmed=!replace||!!confirmInput?.checked;if(!confirmed)return optionMessage("Confirm replacement before creating the new journey.",true);create.disabled=true;cancel.disabled=true;optionMessage("Creating the new journey…");try{const result=await journeyOperation.run(()=>commitNewJourneyTransition({activeSlot:getActiveSlot(),targetSlot:meta.slot,targetEmpty:meta.empty,options:{name:name.input.value,seed:seed.input.value,replace,mode:mode.value(),weapon:weapon.value(),tool:tool.value(),body:body.value()},saveCurrent:persist}));if(result.busy){create.disabled=false;cancel.disabled=false;return optionMessage("Another journey operation is already finishing.",true)}location.reload()}catch(error){create.disabled=false;cancel.disabled=false;optionMessage(`New journey was not created: ${error?.message||error}`,true)}}),cancel=uiButton("Cancel",()=>renderOptions("Journeys"));if(replace){create.disabled=true;confirmInput.onchange=()=>{create.disabled=!confirmInput.checked}}actions.append(create,cancel);optionsBody.append(actions);name.input.focus()}
function renderJourneyRename(meta){optionsBody.replaceChildren();const heading=document.createElement("h3"),name=journeyInput("Journey name",meta.name),actions=document.createElement("div");heading.textContent=`Rename ${meta.name}`;actions.className="slot-actions";const saveName=uiButton("Save name",async()=>{const value=name.input.value.trim();if(!value)return optionMessage("Enter a journey name.",true);saveName.disabled=true;try{await renameJourney(meta.slot,value);await renderOptions("Journeys")}catch(error){saveName.disabled=false;optionMessage(`Rename failed: ${error?.message||error}`,true)}});actions.append(saveName,uiButton("Cancel",()=>renderOptions("Journeys")));optionsBody.append(heading,name.row,actions);name.input.focus()}
// Progression Phase 2 (docs/progression-design.md section 6): Options -> Journeys -> Progression, for the journey in play. A switch
// is allowed out of combat only, asks first, and says plainly what it does (progression.ts switchText); nothing is taken away.
function renderProgressionToggle(){
  const box=document.createElement("section"),h=document.createElement("h3"),p=document.createElement("p"),current=progressionMode(save),info=modeInfo(current),other=modeInfo(current===1?0:1);
  box.className="journey-progression";h.textContent="Progression";p.className="options-note";p.textContent=`This journey: ${info.name}. ${info.text}`;
  const button=uiButton(`Switch to ${other.name}`,async()=>{const fighting=!!game?.enemies?.some((e)=>e&&!e.dead&&e.aggro);if(!fighting&&!confirm(switchText(save,other.mode)))return;const r=switchProgression(save,other.mode,{fighting});if(r.ok){await persist();await renderOptions("Journeys")}optionMessage(r.message,!r.ok)});
  box.append(h,p,button);return box;
}
async function renderJourneys(){
  const active=getActiveSlot(),slots=await listJourneySlots(),grid=document.createElement("div");grid.className="slot-grid";if(!saveBlocked())optionsBody.append(renderProgressionToggle());
  for(const meta of slots){const card=document.createElement("section");card.className=`slot-card ${meta.health}${meta.slot===active?" active":""}`;const h=document.createElement("h3"),health=document.createElement("span"),details=document.createElement("p"),actions=document.createElement("div");h.textContent=meta.empty?`Empty Journey ${meta.slot}`:meta.name;health.className="health-badge";health.textContent=meta.slot===active?`${meta.health} · active`:meta.health;details.textContent=meta.empty?"Ready for a new Corridor.":`Level ${meta.level} · ${meta.location} · ${meta.explored} sections · ${meta.playSeconds?`${(meta.playSeconds/3600).toFixed(1)} h played · `:""}${journeySizeText(meta)}${meta.updatedAt?` · ${new Date(meta.updatedAt).toLocaleDateString()}`:""}`;actions.className="slot-actions";
    if(meta.empty){actions.append(uiButton("New journey",()=>renderJourneyCreator(meta)))}
    else if(meta.health==="healthy"){
      actions.append(ctl(uiButton(meta.slot===active?"Continue":"Continue here",()=>switchJourney(meta.slot)),"go"),uiButton("Start new here",()=>renderJourneyCreator(meta)),uiButton("Rename",()=>renderJourneyRename(meta)),uiButton("Duplicate",async()=>{const target=slots.find(q=>q.empty)?.slot;if(!target)return optionMessage("All three journey slots are occupied.",true);try{await duplicateJourney(meta.slot,target);await renderOptions("Journeys")}catch(e){optionMessage(e.message,true)}}),uiButton("Export",async()=>{try{downloadText(`infinite-corridor-${meta.slot}.json`,await exportJourney(meta.slot))}catch(e){optionMessage(e.message,true)}}));
    }else actions.append(uiButton("Recover",async()=>{try{await recoverJourney(meta.slot);await renderOptions("Journeys")}catch(e){optionMessage(e.message,true)}}));
    if(!meta.empty){const del=uiButton("Delete",async()=>{if(!confirm(`Delete ${meta.name}? A recovery snapshot is kept.`)||!confirm("Confirm deletion of this journey slot."))return;try{await flushSaves();await deleteJourney(meta.slot);if(meta.slot===active){setActiveSlot(slots.find(q=>q.slot!==meta.slot&&!q.empty)?.slot||slots.find(q=>q.slot!==meta.slot)?.slot||1);location.reload();return}await renderOptions("Journeys")}catch(e){optionMessage(e.message,true)}});del.className="options-danger";actions.append(del)}
    const importer=uiButton("Import",()=>{const file=document.createElement("input");file.type="file";file.accept="application/json,.json";file.onchange=async()=>{try{const text=await file.files[0].text(),replace=!meta.empty&&confirm("Replace this slot? Its healthy save will be kept as a recovery snapshot.");if(!meta.empty&&!replace)return;await importJourney(meta.slot,text,replace);await renderOptions("Journeys")}catch(e){optionMessage(e.message,true)}};file.click()});actions.append(importer);card.append(h,health,details,actions);grid.append(card)}
  optionsBody.append(grid);
}
function settingRow(label,control,description=""){const row=document.createElement("label"),text=document.createElement("span");row.className="setting-row";text.innerHTML=`<strong>${label}</strong>${description?`<br><small>${description}</small>`:""}`;row.append(text,control);return row}
function selectSetting(key,choices){const s=document.createElement("select");for(const[value,label]of choices){const o=document.createElement("option");o.value=value;o.textContent=label;s.append(o)}s.value=String(settings[key]);s.onchange=()=>updateSetting(key,s.value);return s}
function rangeSetting(key,min,max,step){const input=document.createElement("input");input.type="range";input.min=min;input.max=max;input.step=step;input.value=settings[key];input.oninput=()=>updateSetting(key,Number(input.value));return input}
function toggleSetting(key){const input=document.createElement("input");input.type="checkbox";input.checked=!!settings[key];input.onchange=()=>updateSetting(key,input.checked);return input}
function updateSetting(key,value){Object.assign(settings,saveSettings({...settings,[key]:value}));applyPresentationSettings();optionMessage(`${key.replace(/([A-Z])/g," $1")} updated. Quality changes apply without changing journey data.`)}
// The Far Gate (Journal tab, release 139): the Gate drawn as a ring of pieces that light as Listeners fall (guardians until 2026-11-05), with
// its tier, the Listener's form, chosen boons, any pending boon or ending choice, and the run history.
function drawGate(canvas,f){const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height,cx=w/2,cy=h/2+6,R=Math.min(w,h)*.36,need=piecesToUnlock(f.gate),have=f.toNext||0,seals=piecesNeeded(f.gate),open=!f.quiet&&(!LISTENER_CYCLE.sealsCall||f.pieces>=seals),t=performance.now()/1000;/* 2026-11-05: the ring is the Gate's pieces (Listener kills and broken hordes); the centre, where the Listener is */
  ctx.clearRect(0,0,w,h);const bg=ctx.createRadialGradient(cx,cy,R*.2,cx,cy,R*1.5);bg.addColorStop(0,open?"#3a2a5a":"#1a1722");bg.addColorStop(1,"#0b0a10");ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  for(let i=0;i<need;i++){const a0=-Math.PI/2+i*2*Math.PI/need+.04,a1=a0+2*Math.PI/need-.08,lit=i<have;ctx.beginPath();ctx.arc(cx,cy,R,a0,a1);ctx.arc(cx,cy,R*.72,a1,a0,true);ctx.closePath();ctx.fillStyle=lit?(open?"#d9b8ff":"#9f7ad9"):"#2a2633";ctx.fill();ctx.strokeStyle=lit?"#f3eaff":"#4a4458";ctx.lineWidth=2;ctx.stroke();
    if(lit){const am=(a0+a1)/2;ctx.fillStyle="#fff8";ctx.beginPath();ctx.arc(cx+Math.cos(am)*R*.86,cy+Math.sin(am)*R*.86,3,0,7);ctx.fill()}}
  ctx.beginPath();ctx.arc(cx,cy,R*.62,0,7);ctx.fillStyle=open?`rgba(201,166,255,${.35+.15*Math.sin(t*3)})`:"#120f18";ctx.fill();ctx.strokeStyle="#6b5a8a";ctx.stroke();
  ctx.fillStyle=open?"#f3eaff":"#8f86a6";ctx.font="bold 15px monospace";ctx.textAlign="center";ctx.fillText(`GATE ${f.gate}`,cx,cy-4);ctx.font="12px monospace";ctx.fillText(f.quiet?(f.moves?"UNLOCKED":"AWAY"):open?"IT WAITS":`seals ${f.pieces} / ${seals}`,cx,cy+14)}
// The Watcher (the Watcher's arc, step 1; docs/narrative-bible.md section 9): the Journal lines written under it, in order, the
// arc's scenes witnessed (each replays), and any beat this journey passed before its scene existed, offered to watch once.
function renderWatcher(out){
  const h=document.createElement("h3");h.textContent=WATCHER_ARC.heading;out.append(h);
  const key=watcherKeyStatus(save);if(key){const p=document.createElement("p");p.className="options-note";p.textContent=`${key.title}: ${key.cut} of ${key.of} wards.`;out.append(p)} // step 2 (2026-12-14): the Journal counts the wards, never says what it opens
  else if(watcherKeyOwed(save)){const b=uiButton("Something in your pack",()=>{uncutKey(save);persist();openJournal("watcher")});b.className="journal-replay";out.append(b)} // a journey from before: the key lay with a piece already taken
  { const w=save.watcher||{},offer=Array.isArray(w.offer)?w.offer.filter(id=>Object.hasOwn(WATCHER_ARC.boons,id)):[],kept=Array.isArray(w.boons)?w.boons.filter(id=>Object.hasOwn(WATCHER_ARC.boons,id)):[]; // step 7: the Watcher's boon, one of three, once it has fallen
    if(offer.length){const t=document.createElement("h3"),more=Array.isArray(w.offers)?w.offers.filter(o=>Array.isArray(o)&&o.length).length:0;t.textContent=`Choose the Watcher's boon${more?` (${more} more after this)`:""}`;out.append(t);/* 2026-12-16: offers owed queue (watcher-fight.ts), shown one at a time */for(const id of offer){const b=WATCHER_ARC.boons[id];out.append(settingRow(b.name,uiButton("Take",()=>{chooseWatcherBoon(save,id);syncCharacterStats(save);persist();openJournal("watcher")}),b.text))}}
    for(const id of kept){const b=WATCHER_ARC.boons[id],p=document.createElement("p");p.className="options-note";p.textContent=`${b.name}: ${b.text}`;out.append(p)} }
  const entries=watcherEntries(save);
  if(!entries.length){const p=document.createElement("p");p.className="options-note";p.textContent="Nothing written here yet.";out.append(p)}
  for(const e of entries){const article=document.createElement("article"),p=document.createElement("p");article.className="item";p.textContent=String(e.text||"");article.append(p);out.append(article)}
  const seen=watcherScenesWitnessed(save);if(seen.length){const sh=document.createElement("h3");sh.textContent="Witnessed scenes";out.append(sh);for(const sc of seen){const b=uiButton(`Replay · ${storyMenuTitle(sc.id)}`,()=>{journal.close();startScene(sc.id,{replay:true})});b.className="journal-replay";out.append(b)}}
  const owed=watcherBeatsOwed(save);if(owed.length){const sh=document.createElement("h3");sh.textContent="Not yet seen";out.append(sh);for(const beat of owed){const def=sceneDefinition(beat.scene);const b=uiButton(`Watch · ${def?.title||beat.id}`,()=>{watcherBeat(save,beat.id);journal.close();const p=save.scenes?.pending;if(p)startScene(p.sceneId)});b.className="journal-replay";out.append(b)}}
}
// Menus phase 2 (rules as paragraphs): short lines, one fact each, and the long explanation behind an ⓘ fold, content first.
function ruleLines(out,lines,cls="options-note"){for(const line of lines){if(!line)continue;const q=document.createElement("p");q.className=`${cls} rule-line`;q.textContent=line;out.append(q)}return out}
function sentences(text){return String(text||"").split(/(?<=[.!?])\s+(?=[A-Z0-9“"(])/).filter(Boolean)} // a paragraph, sentence by sentence
function infoFold(title,lines){const d=document.createElement("details"),sum=document.createElement("summary");d.className="info-fold";sum.textContent=`ⓘ ${title}`;d.append(sum);for(const line of lines){const q=document.createElement("p");q.textContent=line;d.append(q)}return d}
function renderFarGate(out){
  const f=ensureFarArray(save),h=document.createElement("h3"),p=document.createElement("p");h.textContent="The Listener";p.className="options-note";out.append(h,p); // menus phase 2: the page is named for the Listener; the Far Gate stays the place
  if(!save.relayNetwork?.coordinate){p.textContent="No Mouth yet: the relay line has not answered.";ruleLines(out,["Answer five relays (restore or sever them) and the network gives you the Listener's Mouth.",`Gate pieces: ${f.toNext||0} of ${piecesToUnlock(f.gate)}.`]);return}
  const c=save.relayNetwork.coordinate,lean=relayLean(save),form=listenerForm(save);
  const cyc=listenerCycle(save),n=cyc.relaysToMove,relays=`${n} more relay${n===1?"":"s"}`,left=cyc.piecesToUnlock-cyc.pieces,R=LISTENER_RETURN.returnRelays;/* 2026-11-05: one Mouth per Gate (LISTENER_CYCLE v2) */
  const mv=cyc.movesIn,moveIn=mv==null?"":`${mv} more relay${mv===1?"":"s"}`;/* LISTENER_CYCLE v3 (Tim, 2026-11-25): the Mouth moves every five relays */
  const where=cyc.cycle>=3?(cyc.state==="away"&&f.moves?`The Listener's Mouth: ${c.rx}, ${c.ry}. The Listener has left it; answer ${moveIn} (restore or sever) and the Mouth moves, with a Listener waiting at the new one.`:cyc.state==="away"?`The Listener's Mouth: ${c.rx}, ${c.ry}. The Listener is away; answer ${relays} (restore or sever) and a Listener returns to this Mouth. The Mouth moves in ${moveIn}.`:`The Listener's Mouth: ${c.rx}, ${c.ry}. A Listener waits there${f.listeners?", beyond the Listener's Dais beside the Mouth":", in the Mouth's next run"}. The Mouth moves in ${moveIn}.`):cyc.state==="unlocked"?`The Gate is unlocked. The Mouth at ${c.rx}, ${c.ry} is spent: a town and a way into the Deep. No coordinate for the next Mouth yet: answer ${relays} (restore or sever) and the line will give it.`:cyc.state==="away"?`The Listener's Mouth: ${c.rx}, ${c.ry}. The Listener is away; answer ${relays} (restore or sever) and a Listener returns to this Mouth.`:`The Listener's Mouth: ${c.rx}, ${c.ry}. A Listener waits there${f.listeners?", beyond the Listener's Dais beside the Mouth":", in the Mouth's next run"}${LISTENER_CYCLE.sealsCall&&f.pieces<piecesNeeded(f.gate)?` once the seals of its call are broken (${f.pieces}/${piecesNeeded(f.gate)})`:""}.`;
  // menus phase 2: where the Listener is, then the counts, one short line each; how the Gate works behind an ⓘ fold
  const [w0,...wRest]=sentences(where);p.textContent=w0;
  const face=form==="open"?"wears your face":form==="walled"?"starves behind walls":"is both, by turns";
  ruleLines(out,[...wRest,`Gate ${f.gate} pieces: ${cyc.pieces} of ${cyc.piecesToUnlock}; ${left} more unlock the Gate.`,`Relays answered: ${lean.answered} (${lean.restored} restored, ${lean.severed} severed).`,`Every relay answered makes the Listener stronger. It ${face}.`]);
  out.append(infoFold("How the Gate works",cyc.cycle>=3?["Each Listener you fell locks one piece of the Gate, and so does each Gate Revenant horde you break.",`Every ${LISTENER_CYCLE.moveRelays} relays the Mouth moves farther out, and a Listener waits at the new one. The pieces go with you.`,"A Mouth where you fell the Listener becomes a town and a way into the Deep."]:["Each Listener you fell locks one piece of the Gate, and so does each Gate Revenant horde you break.",`After every kill the Listener leaves; ${R} more relays call it back to this Mouth, until its Gate is unlocked.`,`Once the Gate is unlocked, ${R} more relays give a new Mouth.`]));
  if(cyc.coordinate){const pinned=compassChoiceIs(save.guidance,{pin:{rx:c.rx,ry:c.ry,name:"The Array Mouth"}});out.append(uiButton(pinned?"The compass points to the Mouth":"Point compass to the Array Mouth",()=>{compassPin={rx:c.rx,ry:c.ry,name:"The Array Mouth"};rememberGuidance();openJournal("gate")}));} // release 443 (Tim: "a button... make this your active compass... so I can just start navigating to it")
  const canvas=document.createElement("canvas");canvas.width=300;canvas.height=220;canvas.style.width="100%";canvas.style.maxWidth="300px";canvas.style.display="block";canvas.style.margin="8px auto";out.append(canvas);drawGate(canvas,f);
  const stats=document.createElement("p");stats.className="options-note";stats.textContent=`Runs ${f.runs} · Listeners felled ${f.listeners}${f.ending?` · You chose to ${f.ending==="close"?"close the last line":"leave the line open"}`:""}`;out.append(stats);
  {ensureLattice(save);const coords=document.createElement("div");coords.className="far-gate-coordinates";ruleLines(coords,sentences(`${latticeCountLine(save)} ${latticeOpen(save)?"Spend them in the Arcanum's Transit Lattice.":latticeWhy(save)}`));out.append(coords)} // menus phase 2: one sentence a line // 2026-11-30 (Tim): the Transit Coordinates held, where the Gate's pieces are
  if(f.offer.length){const t=document.createElement("h3");t.textContent="Choose a boon";out.append(t);for(const id of f.offer){const b=BOONS[id];out.append(settingRow(b.name,uiButton("Take",()=>{chooseBoon(save,id);syncCharacterStats(save);persist();openJournal("gate")}),b.text))}}
  if(f.endingPending){const t=document.createElement("h3"),q=document.createElement("p");t.textContent="The last line";q.className="options-note";q.textContent="The terminal waits for one answer. Either way, the Gate will climb again.";out.append(t,q,uiButton("Close the last line",()=>{chooseEnding(save,"close");journalOnce(save,"far-array-ending","You closed the last line. Relays across the Corridor fall quiet, but the Gate remembers, and climbs.","The Far Gate");persist();openJournal("gate")}),uiButton("Leave it open",()=>{chooseEnding(save,"open");journalOnce(save,"far-array-ending","You left the line open. Somewhere further out, another coordinate begins to hum.","The Far Gate");persist();openJournal("gate")}))}
  if(f.boons.length){const t=document.createElement("h3");t.textContent="Boons";out.append(t);for(const id of f.boons){const d=document.createElement("p");d.className="options-note";d.textContent=`${BOONS[id].name}: ${BOONS[id].text}`;out.append(d)}}
}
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
// The Arcana (Tim, 2026-11-02: "an arcana panel in the journal which has all these like threads. And all these little like story
// beats... I would like to see... where they're going"): every story told across crossings, how far you have followed it, what
// you have read of it, and where to look for the rest. Pieces not yet found are never shown, only counted.
const ARCANA_BANDS = { near: "crossings near the Refuge", middle: "crossings of the middle distance", far: "far crossings", deep: "the deep reaches", beyond: "the far realms, a thousand sections out and more", reaches: "the deep reaches, short of the far realms" };
// Arcana regions (2026-11-11; threads.ts arcanaProgress, lore.ts ARCANA_REGIONS): `hint` is the set's row there. With a home
// (regions live) the card says where the rest most likely lie, and whether you stand in that region now; the Torn Pages name
// the Readings still missing; otherwise the band words as before. The count names its unit ("5 of 7 bells rung").
function arcanaCard(out, title, count, total, where, read, ending, open = false, hint = null) {
  const card = document.createElement("article"), h = document.createElement("h4"), meta = document.createElement("p"), dots = document.createElement("p");
  card.className = "item arcana-card"; h.textContent = title; meta.className = "options-note";
  const unit = hint?.unit || "found", home = hint?.home && hint.where, here = home && inArcanaHome(hint.id, game.rx, game.ry) ? " · you are in that region now" : "", pages = hint?.id === "pages" && hint.where;
  if (home || pages) where = hint.where;
  meta.textContent = count >= total ? `Complete · ${total} of ${total} ${hint?.unit || ""}`.trim() : count ? `${count} of ${total} ${unit} · ${home ? `the rest most likely lie ${where}` : pages ? `still to find: ${where}` : `the rest lie in ${where}`}${here}` : `Not begun · ${home ? `most likely ${where}` : pages ? `one in each Reading: ${where}` : `look in ${where}`}${here}`;
  dots.textContent = Array.from({ length: total }, (_, i) => i < count ? "●" : "○").join(" "); dots.setAttribute("aria-label", `${count} of ${total}`);
  card.append(h, meta, dots);
  { const u = hint && arcanaUnlockFrom(hint.id), U = u && ARCANA_UNLOCKS[u]; if (U) { const p = document.createElement("p"); p.className = "options-note"; p.textContent = arcanaHas(save, u) ? `Opened: ${U.name}.` : `Completing it opens ${U.name}.`; card.append(p); } }
  { const t = hint && threadReward(save, hint.id), got = !!(hint && save.lore?.arcanaClaimed?.[hint.id]); if (t && (got || t.seen === "H")) { const p = document.createElement("p"); p.className = "options-note"; p.textContent = got ? `Its end gave: ${t.name}.` : "Something waits at the end."; card.append(p); } } // progression Phase 7: a thread's reward, hinted (H) or, hidden (X), only once given // 2026-11-11: lore.ts ARCANA_UNLOCKS
  if (read.length || ending) { const d = document.createElement("details"), sum = document.createElement("summary"); sum.textContent = count >= total ? "Read it again" : "What you have read"; d.open = open; d.append(sum);
    for (const [label, text] of read) { const q = document.createElement("p"); if (label) { const b = document.createElement("strong"); b.textContent = `${label}. `; q.append(b); } q.append(text); d.append(q); }
    if (ending) { const q = document.createElement("p"), b = document.createElement("strong"); b.textContent = "The ending. "; q.append(b, ending); d.append(q); }
    card.append(d); }
  out.append(card);
}
// Stories (the Quests page's sub-tab since menus phase 3; the Journal's Arcana tab before): every thread and story told across
// crossings, how far you have followed each, and the Scrapbook. The Second Wayfarer is a main arc now (renderSecondArc).
function renderArcana(out){
  out.append(infoFold("What the stories are",["The stories the Corridor tells across many crossings: how far you have followed each, what you have read, and where the rest lie.","What you have not found yet stays hidden."]));
  const section=(title)=>{const t=document.createElement("h3");t.textContent=title;out.append(t);};
  const hints=Object.fromEntries(arcanaProgress(save).map((r)=>[r.id,r]));
  section("Threads");
  for(const id of THREAD_ORDER){const T=THREADS[id],found=threadFound(save,id).length;arcanaCard(out,T.title,Math.min(found,T.pieces.length),T.pieces.length,ARCANA_BANDS[T.band]||"the crossings",T.pieces.slice(0,found).map((p,i)=>[`${i+1}`,p]),found>=T.pieces.length?T.ending:null,false,hints[id]);}
  section("Across the Corridor");
  const rung=bellsRung(save).split("").filter(Boolean);arcanaCard(out,"The Seven Bells",rung.length,BELLS.count,hints.bells.where,rung.map((k)=>[`The bell for ${BELL_GLIMPSES[k]?.who||"someone"}`,(BELL_GLIMPSES[k]?.lines||[]).join(" ")]),rung.length>=BELLS.count?BELL_FINAL:null,false,hints.bells);
  const links=Array.isArray(save.lore?.surveyor?.links)?save.lore.surveyor.links:[];arcanaCard(out,"The Surveyor's Chain",links.length,SURVEYOR.links,hints.surveyor.where,links.slice().sort((a,b)=>a-b).map((i)=>[`Link ${i+1}`,SURVEYOR_NOTES[i]||""]),surveyorComplete(save)?"With every link, the last map turned out to be the world itself. Abel Corwin's statue stands where the Far Sleep begins.":null,false,hints.surveyor);
  const pages=pagesFound(save);arcanaCard(out,TORN_PAGES.title,pages.length,READING_ORDER.length,hints.pages.where,pages.map((r)=>[READINGS[r]?.name||r,PAGE_TEXT[r]||""]),pages.length>=READING_ORDER.length?PAGES_FINAL:null,false,hints.pages);
  const met=ilseMet(save).split("").filter(Boolean),meetings=Object.keys(ILSE_MEETINGS);arcanaCard(out,"Ilse",met.length,meetings.length,"lit roads, now and then",met.map((k)=>[ILSE_MEETINGS[k]?.name||"Ilse",(ILSE_MEETINGS[k]?.lines||[]).join(" ")]),null);
  const glimpses=GLIMPSE_ORDER.filter((id)=>glimpseAllowed(id,settings.familySafe)),seen=witnessedGlimpses(save).filter((id)=>glimpses.includes(id));
  const g=document.createElement("article"),gh=document.createElement("h4"),gp=document.createElement("p");g.className="item arcana-card";gh.textContent="Glimpses";gp.className="options-note";gp.textContent=`${seen.length} of ${glimpses.length} seen · through other eyes, anywhere in the Corridor. The Reciter's Tome replays them.`;g.append(gh,gp);out.append(g);
  { const found=ensureMarginalia(save).found,sb=document.createElement("article"),st=document.createElement("h4"),sp=document.createElement("p");sb.className="item arcana-card scrapbook";st.textContent=`Scrapbook · ${found.length} of ${Object.keys(MARGINALIA).length} marginalia`;sp.className="options-note";sp.textContent=found.length?found.map((id)=>`${MARGINALIA[id].name}: ${MARGINALIA[id].text}`).join(" · "):`From Infinite IV, Margin Wardens in the crossings offer marginalia: rules that hold for one crossing. Each one you take is kept here, to paste in as you enter.`;sb.append(st,sp);out.append(sb); } // release 459; menus phase 3: moved here from the Pack's Supplies
}
// The Second Wayfarer (a main arc since menus phase 3): shown once the footprints are found (unknown until then).
function renderSecondArc(out){
  { const n=secondFound(save),begun=secondBegun(save),at=secondNext(save),read=begun?[["Footprints",SECOND_FOOTPRINTS.read(save.lore.second.trail[0])],...Array.from({length:n},(_,i)=>[`${i+1}`,save.lore.second.passed?.includes(i)?secondTraceText(save,i):`${SECOND_SIGHTINGS[i]} ${secondTraceText(save,i)}`])]:[];
    if(begun)arcanaCard(out,SECOND_WAYFARER.title,n,SECOND_WAYFARER.sightings,at?`the sections they marked; the next is ${at.rx}, ${at.ry}`:"the sections they marked",read,n>=SECOND_WAYFARER.sightings?SECOND_ENDING:null,false,{id:"second"}); } // the Second Wayfarer: shown once the footprints are found (unknown until then)
}
// The compendium (docs/progression-design.md section 5; Phase 1): a page of the Reciter's Tome, "What the Corridor Taught You".
// The Pace line sits at its top for every player. It reads the save (progression.ts compendium) and writes nothing; an ability
// not yet found is never named, only counted in its group's dots. Each known one opens to its hint, how-to and where it came from.
function renderTaught(out){
  const c=compendium(save),line=(cls,text)=>{const p=document.createElement("p");p.className=cls;p.textContent=text;return p};
  out.append(uiButton("← The Reciter's Tome",()=>openJournal("tome")));
  const h=document.createElement("h3");h.textContent=c.title;out.append(h);
  const pace=line("options-note compendium-pace","");const b=document.createElement("strong");b.textContent="Pace. ";pace.append(b,c.paceText);out.append(pace);if(c.mode)out.append(line("options-note",`Progression: ${c.mode.name}. Switch it in Options → Journeys.`));
  out.append(line("options-note",c.intro),line("options-note",c.before));
  if(c.ahead.length){const a=document.createElement("article"),ah=document.createElement("h4");a.className="item arcana-card";ah.textContent="Level-ups ahead";a.append(ah);for(const q of c.ahead)a.append(line("options-note",`${q.label}${q.note?` (${q.note})`:""}: ${q.names.join(", ")}`));out.append(a)}
  for(const g of c.groups){
    const card=document.createElement("article"),gh=document.createElement("h4"),dots=line("compendium-dots",Array.from({length:g.total},(_,i)=>i<g.entries.length?"●":"○").join(" "));card.className="item arcana-card";gh.textContent=g.title;
    const more=g.entries.length-g.owned;dots.setAttribute("aria-label",`${g.entries.length} of ${g.total} known`);card.append(gh,line("options-note",`${g.owned} of ${g.total} yours${more?` · ${more} more known`:""}`),dots);
    for(const e of g.entries){const d=document.createElement("details"),sum=document.createElement("summary");sum.textContent=`${e.name} · ${e.label}`;d.append(sum);if(e.hint)d.append(line("options-note",e.hint));
      for(const[label,text]of[["How to",e.controls],["What it does",e.does],["How it came",e.obtained]])if(text){const p=line("",""),k=document.createElement("strong");k.textContent=`${label}. `;p.append(k,text);d.append(p)}
      if(e.state!=="rumoured")d.append(uiButton("How-to page",()=>openJournal(`howto:${e.id}`))); // Phase 4 (4A.3)
      card.append(d)}
    out.append(card)}
}
// An ability's how-to page (docs/progression-design.md 4A.3; progression.ts howToPage): controls, what it does with the game's
// own numbers, and where it came from. Only for what the player knows (never a spoiler); readable at any time.
function renderHowTo(out,id){
  out.append(uiButton("← What the Corridor Taught You",()=>openJournal("taught")));
  const page=howToPage(save,id),h=document.createElement("h3");
  if(!page){h.textContent="How to";const p=document.createElement("p");p.className="options-note";p.textContent="Nothing known of this yet.";out.append(h,p);return}
  h.textContent=`How to: ${page.name}`;out.append(h);const g=document.createElement("p");g.className="options-note";g.textContent=page.group+(page.hint?` · ${page.hint}`:"");out.append(g);
  for(const[label,text]of page.sections){const sec=document.createElement("article"),sh=document.createElement("h4"),p=document.createElement("p");sec.className="item arcana-card howto-section";sh.textContent=label;p.textContent=text;sec.append(sh,p);out.append(sec)}
  // Phase 5 (4A.4): Try it, for an owned ability the Training Yard can show, while Proving Ground access is on.
  const offer=provingGroundAccess(settings)?yardOffer(save,id):null;
  if(offer){const box=document.createElement("div"),note=document.createElement("p"),status=document.createElement("p");box.className="howto-try";note.className="options-note";note.textContent=`${TRAINING_YARD.practice}. ${TRAINING_YARD.name}: ${yardSetup(offer.id).text}`;status.className="options-note";status.setAttribute("role","status");
    const b=uiButton(TRAINING_YARD.button,()=>{try{handOverJourney(b,{yard:yardRequest(save,offer.id),say:(text)=>{status.textContent=text},place:`the ${TRAINING_YARD.name}`})}catch(error){status.textContent=error?.message||String(error)}});b.id="howtoTryIt";box.append(b,note,status);out.append(box)}
}
// The Watcher's sigil as a watermark (the Watcher's arc, step 3b): the closed lid, the open eye, the stroke across and the tools
// below, drawn faint in the paper's own colour, a little darker, behind the words of a thread's book ended third or later.
const TOME_WATERMARK=`url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -70 120 160" fill="none" stroke="#8a7a62" stroke-opacity=".16" stroke-width="3.2" stroke-linecap="round"><path d="M-22 -52 Q0 -64 22 -52"/><circle r="30"/><path d="M-22 0 Q0 -16 22 0 Q0 16 -22 0Z"/><circle r="5" fill="#8a7a62" fill-opacity=".16"/><path d="M-50 30 L50 -30"/><path d="M-10 52 L10 62 L0 80 M10 42 L10 48"/></svg>')}")`;
function renderTome(out){
  ensureReciters(save);const rerender=()=>openJournal("tome");
  const h=document.createElement("h3"),intro=document.createElement("p"),status=document.createElement("p");h.textContent="The Reciter's Tome";
  intro.className="options-note";intro.textContent="The books you have heard in the Corridor. Reciters you have met appear under their book; choose how each one recites, or send them back to the first line.";status.className="options-note";out.append(h,intro,status);
  out.append(uiButton("What the Corridor Taught You",()=>openJournal("taught"))); // the compendium and the Pace line (renderTaught)
  // Release 191: what the Corridor remembers, one entry per Reading with its fragments found. Only Readings already
  // heard are listed, and nothing hints at how many others there are (Tim, 2026-10-19).
  ensureLore(save);const books=document.createElement("section"),bth=document.createElement("h3"),bnote=document.createElement("p");books.className="library-book lore-books";bth.textContent="What the Corridor Remembers";bnote.className="options-note";bnote.textContent="Every region holds the residue of lives that are gone. Its fragments are passages heard from travellers and reciters, things glimpsed, and words found in crossings.";books.append(bth,bnote);
  let shown=0;for(const id of READING_ORDER){const p=bookProgress(save,id);if(!readingKnown(save,id))continue;shown++;const row=document.createElement("p");row.className="lore-book"+(p.mastered?" mastered":"");row.textContent=`${READINGS[id].name} · ${p.found} of ${p.total} fragments${p.mastered?" · Mastered":""}`;books.append(row)}
  if(!shown){const none=document.createElement("p");none.className="options-note library-empty";none.textContent="Nothing yet. Listen to the people on the roads.";books.append(none)}
  out.append(books);
  // Release 595: the Torn Pages, once one is found: each page read so far; with all of them, the last book fills with the Journal.
  {const found=pagesFound(save);if(found.length){const ps=document.createElement("section"),ph=document.createElement("h3");ps.className="library-book";ph.textContent=TORN_PAGES.title;ps.append(ph);
    found.forEach((id,i)=>{const p=document.createElement("p");p.className="options-note";p.textContent=`"${PAGE_TEXT[id]}…"`;ps.append(p);if(i+1>=PAGE_EYELID.from){const m=document.createElement("p");m.className="options-note tome-margin";m.textContent=PAGE_EYELID.line;ps.append(m)}}); /* the Watcher's arc, step 3b: from the fourth page, the eyelid in the margin */
    if(found.length>=READING_ORDER.length){const last=document.createElement("p"),fill=document.createElement("p");last.className="lore-book mastered";last.textContent=PAGES_FINAL;fill.className="options-note";const lines=(save.narrative?.journal||[]).slice(-6).map((j)=>j.text||j.title).filter(Boolean);fill.textContent=lines.length?lines.join(" · "):"…";ps.append(last,fill)}
    out.append(ps)}}
  // The marks read in the Pentagons' walls, once any is: their words only, never a count (Tim, 2026-11-04: "it shouldn't be overdone").
  {const marks=inscriptionsRead(save);if(marks.length){const ms=document.createElement("section"),mh=document.createElement("h3");ms.className="library-book";mh.textContent=PENTAGON_LORE.title;ms.append(mh);for(const q of marks){const p=document.createElement("p");p.className="options-note";p.textContent=q.text;ms.append(p)}out.append(ms)}}
  const marked=watcherWatermarked(save); /* the Watcher's arc, step 3b: from the third thread ended, its book carries the sigil as a watermark */
  for(const id of threadsStarted(save)){const T=THREADS[id],found=threadFound(save,id),ts=document.createElement("section"),th=document.createElement("h3");ts.className="library-book";if(marked.has(id)){ts.classList.add("watermarked");ts.title="A watermark shows through the paper.";Object.assign(ts.style,{backgroundImage:TOME_WATERMARK,backgroundRepeat:"no-repeat",backgroundPosition:"center 60%",backgroundSize:"auto 78%"})}th.textContent=`${T.title} (${Math.min(found.length,T.pieces.length)} of ${T.pieces.length})`;ts.append(th); /* release 627: the threads */
    for(let i=0;i<Math.min(found.length,T.pieces.length);i++){const p=document.createElement("p");p.className="options-note";p.textContent=T.pieces[i];ts.append(p)}
    if(found.length>=T.pieces.length){const e=document.createElement("p");e.className="lore-book mastered";e.textContent=T.ending;ts.append(e)}
    out.append(ts)}
  {const cb=crownTomeBook(save);if(cb){const cs=document.createElement("section"),ch=document.createElement("h3");cs.className="library-book";ch.textContent=cb.title;cs.append(ch);for(const line of cb.lines){const p=document.createElement("p");p.className="options-note";p.textContent=line;cs.append(p)}const e=document.createElement("p");e.className="lore-book mastered";e.textContent=cb.ending;cs.append(e);out.append(cs)}} /* Machine Homeworld phase 4b: the chain kept as a book once it has ended (crown-finale.ts) */
  if(secondBegun(save)){const n=secondFound(save),ws=document.createElement("section"),wh=document.createElement("h3");ws.className="library-book";wh.textContent=`${SECOND_WAYFARER.title} (${n} of ${SECOND_WAYFARER.sightings})`;ws.append(wh); /* the Second Wayfarer: what they left, in order */
    for(let i=0;i<n;i++){const p=document.createElement("p");p.className="options-note";p.textContent=secondTraceText(save,i);ws.append(p)}
    if(n>=SECOND_WAYFARER.sightings){const e=document.createElement("p");e.className="lore-book mastered";e.textContent=SECOND_ENDING;ws.append(e)}
    out.append(ws)}
  // Release 197: the Elder Wanderers, once one has been heard: every rule heard, drawn small, and the count.
  const elderRules=eldersHeard(save);if(elderRules.length){const es=document.createElement("section"),eh=document.createElement("h3"),en=document.createElement("p"),grid=document.createElement("div"),p=elderProgress(save);es.className="library-book";eh.textContent="The Elder Wanderers";en.className="lore-book"+(p.mastered?" mastered":"");en.textContent=`${p.found} of ${p.total} patterns${p.mastered?" · Mastered":""}`;grid.className="elder-grid";es.append(eh,en,grid);out.append(es);
    for(const rule of elderRules){const c=document.createElement("canvas");c.title=`Rule ${rule}`;grid.append(c);requestAnimationFrame(()=>paintRule(c,rule,"single",{cols:31,rows:16,reduceMotion:true,rowsOf:ruleRows}))}}
  // Release 193: Glimpses already seen can be seen again here (replays record nothing).
  const seen=witnessedGlimpses(save).filter((id)=>glimpseAllowed(id,settings.familySafe));if(seen.length){const gs=document.createElement("section"),gh=document.createElement("h3");gs.className="library-book";gh.textContent="Glimpses";gs.append(gh);for(const id of seen){const row=settingRow(GLIMPSES[id].name,uiButton("See again",()=>playGlimpse(id,{replay:true,after:()=>openJournal("tome")})));gs.append(row)}out.append(gs)}
  // Release 191: a book appears only once you have heard it or met its reciter; the rest of the library stays unknown.
  for(const b of libraryBooks(save).filter((b)=>b.readers.length||b.voices.some((v)=>/[1-9a-f]/.test(save.lore.heard[v]||"")))){
    const sec=document.createElement("section"),bh=document.createElement("h3"),meta=document.createElement("p");sec.className="library-book";
    bh.textContent=b.book;meta.className="options-note";meta.textContent=`${b.sources.join(" · ")} · ${b.lines} lines`;sec.append(bh,meta);
    if(!b.readers.length){const none=document.createElement("p");none.className="options-note library-empty";none.textContent="You have not met anyone who recites this yet.";sec.append(none)}
    for(const q of b.readers){
      const mode=document.createElement("select");for(const[value,label]of[["random","Random"],["linear","Linear"]]){const o=document.createElement("option");o.value=value;o.textContent=label;mode.append(o)}
      mode.value=q.mode;mode.onchange=()=>{setReciterMode(save,q.id,mode.value);persist();status.textContent=`${q.voice}: ${mode.value}.`};
      const row=settingRow(`${q.voice}`,mode,`${q.name} · ${q.mode==="random"?"random lines":`in order, line ${q.at+1} of ${q.count}`}`);
      const reset=uiButton("Reset",()=>{resetReciter(save,q.id);persist();rerender()});reset.className+=" small";row.append(reset);
      sec.append(row);
    }
    out.append(sec);
  }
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
    const result=await journeyOperation.run(async()=>{await persist();await flushSaves();await writeHandoff(handoffRecord(save,{release:1311,slot:getActiveSlot(),returnUrl:location.href.split("#")[0],yard}))});
    if(result.busy){button.disabled=false;return say("Another journey operation is already finishing.",true)}
    leavingForProvingGround=true;setTimeout(()=>{leavingForProvingGround=false},5000);location.assign(target)}
  catch(error){button.disabled=false;say(`Could not enter ${place} (${error?.message||error}). Your journey is unchanged.`,true)}}
function provingGroundRows(grid){for(const row of provingGroundOptionRows(settings)){if(row==="access"){const box=document.createElement("input");box.type="checkbox";box.checked=settings.provingGround!==false;box.onchange=()=>{updateSetting("provingGround",box.checked);renderOptions("System")};grid.append(settingRow("Proving Ground access",box,"Shows Enter Proving Ground here. Turn it off to hide it."))}else{const b=uiButton("Enter Proving Ground",()=>enterProvingGround(b)),row=document.createElement("div"),text=document.createElement("span");b.id="enterProvingGround";row.className="setting-row";text.innerHTML="<strong>Proving Ground</strong><br><small>Try things on a scratch copy of this journey. Nothing done there is saved; Exit to game brings you back here, exactly as you left.</small>";row.append(text,b);grid.append(row)}}}
// Menus phase 5 (Tim, 2026-12-17): the Threat Sigil (game.ts THREAT_SIGIL) lives in Options → Challenge, out of the Atlas. Its step
// always shows; − and + work only while you stand at a Wayglass, as they always have (Game.setThreatSigil refuses elsewhere).
function threatSigilRow(){
  const row=document.createElement("div"),text=document.createElement("span"),dial=document.createElement("span"),down=uiButton("−",()=>turn(-1)),up=uiButton("+",()=>turn(1));
  const step=threatStep(save),max=threatMax(save),at=!!game.threatSigilGlass?.();
  const turn=(dir)=>{const r=game.setThreatSigil(dir);persist();renderOptions("Challenge").then(()=>optionMessage(r.message))};
  row.className="setting-row threat-sigil";row.id="threatSigilRow";dial.className="threat-dial";
  text.innerHTML=`<strong>Threat Sigil (this journey)</strong><br><small id="threatSigilLabel"></small>`;
  text.querySelector("small").textContent=`Step ${step} of ${max}${step?` · foes deal +${Math.round(THREAT_SIGIL.damage*step*100)}% damage and have +${Math.round(THREAT_SIGIL.health*step*100)}% health`:""}. ${at?"You stand at a Wayglass: set it here.":"Set it while you stand at a Wayglass."}`;
  down.setAttribute("aria-label","Lower the Threat Sigil");up.setAttribute("aria-label","Raise the Threat Sigil");down.disabled=!at||step<=0;up.disabled=!at||step>=max;
  dial.append(down,up);row.append(text,dial);return row;
}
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
  }
  if(category==="Camera"){/* 2026-11-27 (Tim): one Close View switch, everywhere but the dungeons of the world (close-view.ts CLOSE_VIEW_PLACES version 2); it sets both save fields */const cv=document.createElement("input");cv.type="checkbox";cv.checked=closeViewOn(save);cv.onchange=()=>{save.closeView=save.overworldCloseView=cv.checked;persist();game.message=cv.checked?(closeViewPlaceAllowed(game)?"Close View on.":"Close View on. Dungeons keep the Standard View; it returns when you leave."):"Close View off."};grid.append(settingRow("Close View (this journey)",cv,"Off by default. A camera behind the Wayfarer everywhere: the overworld, towns, buildings, keeps, castles and compounds, rooms included. Dungeons you find in the world (crossings, the Deep, labyrinths, dive sites) always use the Standard View; Close View returns as you leave. The left stick walks the way the view looks; drag the open screen to turn it; the bullseye locks on."));
    const ps=document.createElement("select");for(const[id,q]of Object.entries(CLOSE_VIEW.presets)){const o=document.createElement("option");o.value=id;o.textContent=q.label;ps.append(o)}ps.value=save.closeViewPreset||CLOSE_VIEW.defaultPreset;ps.onchange=()=>{save.closeViewPreset=ps.value;persist()};grid.append(settingRow("Close View camera",ps,"Over the shoulder (default): behind and above, looking down the way ahead. Standard: low and a little to the side. Close: tight and low. Wide: further back, a wider view."));/* release 793: the camera control, its sensitivity */const cc=document.createElement("select");for(const[id,label]of[["drag","Drag anywhere (default)"],["crescent","Pan crescent"]]){const o=document.createElement("option");o.value=id;o.textContent=label;cc.append(o)}cc.value=save.closeViewCamera==="crescent"?"crescent":"drag";cc.onchange=()=>{save.closeViewCamera=cc.value;persist()};grid.append(settingRow("Camera control",cc,"Drag anywhere: drag the open screen outside the left joystick to turn the view. Start inside the joystick to move. Each finger keeps its role until you lift it, and buttons keep their own touches. Quick turnaround: hold the stick back toward the camera and swipe down on the right, and the view swings round behind you. Pan crescent: slide along the arc round the action buttons instead."));const sv=document.createElement("input");sv.type="range";sv.min=String(CLOSE_VIEW.drag.sensitivity[0]);sv.max=String(CLOSE_VIEW.drag.sensitivity[1]);sv.step="0.1";sv.value=String(save.closeViewSensitivity||1);sv.oninput=()=>{save.closeViewSensitivity=Number(sv.value);persist()};grid.append(settingRow("Camera sensitivity",sv,"How far the view turns for a drag (or a slide along the crescent). 1 is the default."));const af=document.createElement("input");af.type="checkbox";af.checked=save.closeViewAutoFollow!==false;af.onchange=()=>{save.closeViewAutoFollow=af.checked;persist()};grid.append(settingRow("Close View auto-follow",af,"On: a moment after you last turn the view (a drag, or the crescent), it slowly follows your walk. Off: it turns only when you slide along the crescent (double tap it to put the view behind you; the bullseye at the right edge locks on)."))} // 2026-11-06
  if(category==="Controls")grid.append(settingRow("Drag sensitivity",rangeSetting("controlSensitivity",.7,1.8,.05),"Higher values reach full speed with a shorter finger drag."),settingRow("Movement deadzone",rangeSetting("controlDeadzone",0,.3,.01)),settingRow("Movement smoothing",rangeSetting("controlSmoothing",10,60,1),"Higher values respond more immediately."));
  if(category==="Accessibility")grid.append(settingRow("Damage numbers (what you deal, in gold; what you take, in red)",toggleSetting("damageNumbers")),settingRow("Status markers (icons over foes you have marked: Tempo, gas, Encumbered, Dusk, Cripple)",toggleSetting("foeMarks")),settingRow("Child-safe Glimpses (no horror or violence scenes; creatures stay)",toggleSetting("familySafe")),settingRow("Reduce motion",toggleSetting("reduceMotion")),settingRow("Screen shake (a heavy blow or a roar shakes the view; always off with Reduce motion or Safe mode)",toggleSetting("screenShake")),settingRow("High contrast",toggleSetting("highContrast")),settingRow("Interface scale",rangeSetting("uiScale",.85,1.3,.05)),settingRow("Text scale",rangeSetting("textScale",.9,1.35,.05)));
  // Progression Phase 4 (4A.2): Options → Hints, per device. Turning hints back on never replays one already seen.
  if(category==="Hints")grid.append(settingRow("Hints",selectSetting("hints",HINT_MODES),"One short line the first time you get or use something new, once each, never in a fight. Only new abilities leaves out statuses. The how-to pages under World → Lore stay readable either way."));
  if(category==="Audio")grid.append(settingRow("Master volume",rangeSetting("masterVolume",0,1,.05)),settingRow("Music volume",rangeSetting("musicVolume",0,1,.05)),settingRow("Effects volume",rangeSetting("effectsVolume",0,1,.05)),settingRow("Soundtrack",selectSetting("soundtrack",[["adaptive","Adaptive"],["calm","Calm only"]]),"Adaptive: the music grows urgent in a fight and settles after. Calm only: no combat lift."),settingRow("Show track titles",toggleSetting("trackTitles"),"When a new song begins, its title scrolls in under the HUD for a few seconds."),settingRow("Music in background",toggleSetting("backgroundMusic"),"Keeps the music playing when you switch apps or lock the screen. The game stays paused and effects are silent. Lock-screen play and pause control the music only."));
  if(category==="Companion")grid.append(...companionRows(game,REGION_BANNER.kinds)); // the brass spider: its friendship and what it knows (hunter-watch.ts)
  // Release 149: Copy diagnostics always works (performance recording is a separate, optional part) and carries what a
  // bug report needs: release, browser, screen, recent errors and the active journey's save.
  if(category==="System"){const report=await storageReport(),pre=document.createElement("pre"),browser=navigator.userAgent,standalone=matchMedia?.("(display-mode: standalone)")?.matches||false,copy=uiButton("Copy diagnostics",async()=>{const data={release:1311,copiedAt:new Date().toISOString(),browser,standalone,screen:{width:innerWidth,height:innerHeight,pixelRatio:devicePixelRatio},quality:currentQuality(),settings,storage:report,recentErrors,performance:perfEnabled?globalThis.corridorPerfReport():"off",closeView:{...closeViewSwitchStats,options:{indoor:save.closeView===true,overworld:save.overworldCloseView===true},render:closeViewRenderDiagnostics()}/* 2026-11-27: how often the camera changed, how often the device failed a frame, and the GPU state */,save},text=redactTalkKey(JSON.stringify(data));try{await navigator.clipboard.writeText(text);optionMessage(`Diagnostics copied (${Math.ceil(text.length/1024)} KB), including your save. Paste it to Claude.`)}catch{downloadText(`corridor-diagnostics-${Date.now()}.json`,text);optionMessage("Copying was blocked, so the diagnostics were downloaded as a file instead.")}});pre.textContent=`Release 1311\nBrowser: ${browser}\nInstalled app: ${standalone?"yes":"no"}\nActive journey: ${getActiveSlot()}\nJourney storage: ${sizeText(report.totalStoredBytes??report.totalJourneyBytes)} stored (${sizeText(report.totalJourneyBytes)} as JSON)\nBrowser storage: ${report.usage==null?"unavailable":`${Math.ceil(report.usage/1048576)} / ${Math.ceil(report.quota/1048576)} MB`}\nRecent errors: ${recentErrors.length?recentErrors.map((e)=>e.message).join(" | "):"none"}\nPerformance recording: ${perfEnabled?"on":"off (optional; Copy diagnostics works without it)"}`;// Release 185 (Tim): the home-screen app has no reload button. "Get latest release" asks the service worker to fetch
    // a new build, waits for it to take over (at most 15 s), saves, and reloads; with nothing new it simply reloads.
    const latest=uiButton("Get latest release",async()=>{latest.disabled=true;optionMessage("Checking for the latest release…");try{const reg=await navigator.serviceWorker?.getRegistration?.();if(reg){await reg.update();const worker=reg.installing||reg.waiting;if(worker){optionMessage("Downloading the latest release…");await new Promise((done)=>{const check=()=>{if(worker.state==="activated"||worker.state==="redundant")done()};worker.addEventListener("statechange",check);check();setTimeout(done,15000)})}}}catch(error){console.warn("Release check failed; reloading the current build.",error)}optionMessage("Reloading…");await persist();await flushSaves?.();location.reload()});
    grid.append(pre,copy,latest);provingGroundRows(grid); // release 791
    // Menus phase 5: the Scene Theatre moved to World → Lore (witnessed scenes only); the Glimpse previews went (seen Glimpses replay from the Tome).
   // Diagnostic probe (release 165): record five minutes of play, then copy the report.
   const probeNote=document.createElement("p");probeNote.className="options-note";const saved=storedProbeReport();
   probeNote.textContent=probe.running?`Probe running: ${Math.ceil(probe.remaining)} s left. Close this and keep playing.`:saved?`Last probe: ${saved.started} · ${saved.seconds} s · ${saved.frames} frames.`:`The diagnostic probe records ${PROBE.durationSeconds/60} minutes of play (frame times, what each part of the game costs, where you were, touches) so slowdowns can be traced. Start it, then play normally: walk, sail, fight, enter a dungeon.`;
   grid.append(probeNote);
   if(probe.running)grid.append(uiButton("Stop probe now",()=>{probe.stop();try{localStorage.setItem(PROBE_REPORT_KEY,JSON.stringify(probe.report))}catch{}renderOptions("System")}));
   else grid.append(uiButton(`Start diagnostic probe (${PROBE.durationSeconds/60} min)`,()=>{probeGround={builds:rendererDiagnostics().groundBuilds||0,patches:rendererDiagnostics().groundPatches||0};{const T=sectionTerrainCacheStats();probeTerrain={hits:T.hits,misses:T.misses,warms:crossWarms}}probePhases={};probePrevious=null;probe.start({release:1311,browser:navigator.userAgent,screen:{width:innerWidth,height:innerHeight,pixelRatio:devicePixelRatio},canvas:{width:canvas.width,height:canvas.height},quality:currentQuality(),settings:{...settings},standalone:matchMedia?.("(display-mode: standalone)")?.matches||false,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory});resume();game.message=`Diagnostic probe running for ${PROBE.durationSeconds/60} minutes: play normally. Menus pause it.`}));
   if(storedProbeReport()&&!probe.running)grid.append(uiButton("Copy probe report",async()=>{const text=redactTalkKey(JSON.stringify(storedProbeReport()));try{await navigator.clipboard.writeText(text);optionMessage(`Probe report copied (${Math.ceil(text.length/1024)} KB). Paste it to Claude.`)}catch{downloadText(`corridor-probe-${Date.now()}.json`,text);optionMessage("Copying was blocked, so the probe report was downloaded as a file instead.")}}));
}
  optionsBody.append(grid);
}
async function renderOptions(category=optionCategory){optionCategory=category;markSection(optionsPanel,"options",category);rememberMenuTab("options",category);optionsBody.replaceChildren();const tabs=$("#optionsTabs");tabs.replaceChildren();for(const name of optionCategories){const b=uiButton(OPTION_LABELS[name]||name,()=>renderOptions(name));b.setAttribute("aria-selected",String(name===category));tabs.append(b)}tabRowHints(tabs); /* menu phase 3: one sideways row again (Tim: "I like the horizontally scrolling bar") */if(category==="Journeys")await renderJourneys();else await renderSettings(category)}
async function openOptions(){pauseForOverlay();if(pausePanel.open)pausePanel.close();setHudExpanded(false);await renderOptions();if(!optionsPanel.open)optionsPanel.showModal()}
// Release 453 (Tim, on a crossing whose exit showed only as a cyan block: "there's no exit... now I'm kind of just trapped"):
// ways out and daises carry a word on the dungeon map.
function dungeonMapTag(o){if(o.kind==="exit")return String(game.areaId()).endsWith(":aperture-annex")?"WAY BACK":o.completionExit||o.id==="threshold-door"?"DOOR OUT":"EXIT";if(o.kind==="warpDais")return"DAIS";if(o.kind==="annexStair")return"STAIR DOWN";/* release 675 */if(o.kind==="labKey")return"KEY";if(o.kind==="buildingStair")return o.lock&&!o.unlocked?"SEALED":o.barred&&!o.opened?"BARRED":o.dir==="door"?"DOOR":o.dir==="roof"?"LADDER · ROOF":o.dir==="roofExit"?(o.sealed?"SEALED":o.roofExit?.roof?"STAIR · ROOF":"STAIR · OUT"):o.dir==="up"?"LADDER UP":"LADDER DOWN";/* great buildings */if(o.kind==="deepStair")return"DEEP STAIR";if(o.kind==="emberDoor")return"EMBER DOOR";/* release 677 */if(o.kind==="deepReturn")return"EXIT";return""}
let dungeonDoorMapHits = [];
const DUNGEON_DOOR_COLOR = { arrival: "#59cbff", visited: "#c285ff", known: "#f3d9a0" };
function drawDungeonDoorPins(doors, ox, oy, cell) {
  dungeonDoorMapHits = [];
  for(const door of doors){
    const x=ox+(door.x+.5)*cell,y=oy+(door.y+.5)*cell,r=Math.max(4,Math.min(9,cell*.35));
    dungeonDoorMapHits.push({door,x,y,radius:Math.max(12,r+4)});
    mctx.beginPath();mctx.arc(x,y,r,0,Math.PI*2);
    mctx.fillStyle=DUNGEON_DOOR_COLOR[door.mark]||DUNGEON_DOOR_COLOR.known;mctx.fill();
    mctx.lineWidth=2;mctx.strokeStyle="#0b1014";mctx.stroke();
    if(door.slot>0){
      mctx.beginPath();mctx.arc(x,y,r+2,0,Math.PI*2);mctx.strokeStyle="#f6ffff";mctx.stroke();
      mctx.font="bold 10px monospace";mctx.lineWidth=3;mctx.strokeStyle="#0b1014";mctx.fillStyle="#f6ffff";
      mctx.strokeText(String(door.slot),x+r+3,y-3);mctx.fillText(String(door.slot),x+r+3,y-3);
    }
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
  const colors={warpDais:"#c9a6ff",annexAltar:"#ffd27a"/* treasure annexes: a found shrine's altar (only once found and seen) */,pentShortcut:"#9fd0ae",annexStair:"#f2e6a8",buildingStair:"#f2e6a8",labKey:"#e8c45a",/* great buildings, labyrinths *//* release 675 */deepStair:"#e8c2ff",emberDoor:"#ffb35a",/* release 677 *//* release 401 (Tim: "the teleportation daises in dungeons should show on the map once you find them") */exit:"#72d7df",chest:"#d8bd83",supplyCache:"#7fc992",relayTerminal:"#b28cda",relayNode:"#ff7a7a",trap:"#d16b62",vine:"#77b98b",apertureDoor:"#c493dd",sealedGate:"#d16b62",deepReturn:"#7bc7d3",hubAnchor:"#e4cf7a",deepTransition:"#dbc18a",deepShortcut:"#9fd0ae",deepPortal:"#bbb4ef",storyActor:"#d9e7ef",storyScene:"#efb18f"};
  for(const o of map.objects||[]){if(map.building?.pentagon&&["buildingStair","pentShortcut","exit"].includes(o.kind)&&!wayfinding?.doors.some(q=>q.id===o.id))continue;if(wayfinding&&o.secretDoor&&!wayfinding.doors.some(q=>q.id===o.id))continue;if(!colors[o.kind]||o.state==="hidden"||!dungeonPointDiscovered(map,o)||(fog&&labFogState(map,o.x,o.y)===0))continue;const x=ox+(o.x+.5)*cell,y=oy+(o.y+.5)*cell;mctx.fillStyle=colors[o.kind];mctx.strokeStyle="#0b1014";mctx.lineWidth=2;mctx.beginPath();if(o.kind==="exit"||o.kind==="deepShortcut"){mctx.rect(x-cell*.32,y-cell*.42,cell*.64,cell*.84)}else if(o.kind==="trap"){mctx.moveTo(x,y-cell*.42);mctx.lineTo(x+cell*.4,y+cell*.35);mctx.lineTo(x-cell*.4,y+cell*.35);mctx.closePath()}else if(o.kind==="warpDais"){mctx.arc(x,y,Math.max(4,cell*.42),0,7);mctx.fill();mctx.stroke();mctx.beginPath();mctx.fillStyle="#f3eaff";mctx.arc(x,y,Math.max(1.5,cell*.13),0,7)}else{mctx.arc(x,y,Math.max(3,cell*.28),0,7)}mctx.fill();mctx.stroke();const route=wayfinding?.doors.find(q=>q.id===o.id),tag=route?`${wayfinding.doors.indexOf(route)+1} · ${route.tag}`:dungeonMapTag(o);if(tag){mctx.font="bold 11px monospace";const tw=mctx.measureText(tag).width,tx=x+cell*.6+tw>w-4?x-cell*.6-tw:x+cell*.6;mctx.lineWidth=3;mctx.strokeStyle="#0b1014";mctx.fillStyle=colors[o.kind];mctx.strokeText(tag,tx,y+4);mctx.fillText(tag,tx,y+4)}}
  if(map===game.map)for(const e of game.enemies||[]){const k=staggerClass(e);if(e.dead||(k!=="boss"&&k!=="revenant"))continue;const x=ox+(e.x+.5)*cell,y=oy+(e.y+.5)*cell,r=Math.max(5,cell*.5);mctx.fillStyle="#ff5ab4";mctx.strokeStyle="#1a0710";mctx.lineWidth=2;mctx.beginPath();mctx.moveTo(x,y-r);mctx.lineTo(x+r,y);mctx.lineTo(x,y+r);mctx.lineTo(x-r,y);mctx.closePath();mctx.fill();mctx.stroke();mctx.fillStyle="#1a0710";mctx.beginPath();mctx.arc(x,y,Math.max(1.5,r*.28),0,7);mctx.fill()} // release 403 (Tim: "the Psychic Crystal and the Void Walker... any bosses... should be indicated in the dungeon, where they are"): every living boss on this level, wherever it is
  drawDungeonDoorPins(map===game.map?activeDungeonDoors(game):[],ox,oy,cell);
  if(wayfinding?.arrival && !dungeonDoorMapHits.some(hit=>hit.door.mark==="arrival")){const a=wayfinding.arrival,x=ox+(a.x+.5)*cell,y=oy+(a.y+.5)*cell;mctx.strokeStyle="#89d7ed";mctx.lineWidth=2;mctx.strokeRect(x-5,y-5,10,10);mctx.fillStyle="#89d7ed";mctx.font="11px monospace";mctx.fillText(wayfinding.arrivalLabel,x+7,y+13)}
  if(map===game.map){const px=ox+(game.player.x+.5)*cell,py=oy+(game.player.y+.5)*cell;mctx.fillStyle="#fff4a8";mctx.strokeStyle="#17140b";mctx.lineWidth=2;mctx.beginPath();mctx.arc(px,py,Math.max(4,cell*.34),0,7);mctx.fill();mctx.stroke();mctx.fillStyle="#e7ece7";mctx.font="12px monospace";mctx.fillText("YOU",px+7,py-7);}else{mctx.fillStyle="#dbc18a";mctx.font="12px monospace";mctx.fillText(`INSPECTING ${map.levelName||map.levelId}`,12,18)}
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
    mctx.beginPath();mctx.moveTo(P[0],P[1]);for(let i=1;i<5;i++)mctx.lineTo(P[i*2],P[i*2+1]);mctx.closePath();
    mctx.fillStyle=S.fill;mctx.fill();mctx.strokeStyle=S.halo;mctx.lineWidth=S.width+2.5;mctx.stroke();mctx.strokeStyle=S.line;mctx.lineWidth=S.width;mctx.stroke()}
  mctx.restore();
}
function drawRelayOverlay(w,h,cell,cols,rows){
  const at=(rx,ry)=>({x:w/2+(rx-mapView.x)*cell+mapView.panX,y:h/2+(ry-mapView.y)*cell+mapView.panY}),answered=[];
  for(const[id,n]of Object.entries(save.relayNetwork?.nodes||{})){const c=crossingSection(id);if(c)answered.push({...c,choice:n.choice})}
  mctx.save();
  const known=knownRelaySections(save); // release 559: only explored crossings that really hold a relay
  for(let j=-rows;j<=rows;j++)for(let i=-cols;i<=cols;i++){const rx=mapView.x+i,ry=mapView.y+j;if(known.get(`${rx},${ry}`)!=="dormant")continue;const p=at(rx,ry),r=Math.max(2.5,cell*.09);mctx.fillStyle="#c9a6ffdd";mctx.beginPath();mctx.moveTo(p.x,p.y-r*1.6);mctx.lineTo(p.x+r*1.3,p.y+r*.9);mctx.lineTo(p.x-r*1.3,p.y+r*.9);mctx.closePath();mctx.fill()}
  mctx.lineWidth=Math.max(1.5,cell*.04);
  // Each answered relay links to its (at most) two nearest answered neighbours within two sections: chains, not webs.
  const links=new Set();for(const p of answered){const near2=answered.filter(q=>q!==p&&Math.max(Math.abs(p.rx-q.rx),Math.abs(p.ry-q.ry))<=2).sort((a,b)=>Math.hypot(a.rx-p.rx,a.ry-p.ry)-Math.hypot(b.rx-p.rx,b.ry-p.ry)).slice(0,2);for(const q of near2)links.add([p,q].sort((a,b)=>a.rx-b.rx||a.ry-b.ry).map(n=>`${n.rx},${n.ry},${n.choice}`).join("|"))}
  for(const l of links){const[p,q]=l.split("|").map(t=>{const[rx,ry,choice]=t.split(",");return{rx:+rx,ry:+ry,choice}}),A=at(p.rx,p.ry),B=at(q.rx,q.ry);mctx.strokeStyle=p.choice==="sever"&&q.choice==="sever"?"#6a5a7a99":"#7fe7ffaa";mctx.beginPath();mctx.moveTo(A.x,A.y);mctx.lineTo(B.x,B.y);mctx.stroke()}
  for(const n of answered){const p=at(n.rx,n.ry),r=Math.max(3,cell*.1);mctx.fillStyle=n.choice==="restore"?"#7fe7ff":"#2a2236";mctx.strokeStyle=n.choice==="restore"?"#e8fbff":"#9b86c4";mctx.beginPath();mctx.arc(p.x,p.y,r,0,7);mctx.fill();mctx.stroke();if(n.choice==="restore"){mctx.fillStyle="#7fe7ff33";mctx.beginPath();mctx.arc(p.x,p.y,r*2.4,0,7);mctx.fill()}}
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
      if (sighted) { mctx.fillStyle = landscapeAtlasColor(biomeFor(save.seed, rx, ry)) || "#51464a"; mctx.globalAlpha = .55; mctx.fillRect(x + 2, y + 2, cell - 4, cell - 4); mctx.globalAlpha = 1; mctx.setLineDash([3, 3]); mctx.strokeStyle = "#c9b98a"; mctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4); mctx.setLineDash([]); if (mapView.zoom >= 1.35) { mctx.fillStyle = "#e6dcc0"; mctx.font = `${Math.max(8, 8 * mapView.zoom)}px monospace`; mctx.fillText("CHARTED", x + 5, y + cell - 7); } continue; } // tall towers: a section a lookout charted, its ground as the land lies, not yet walked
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
          drawAtlasSite(atlasSiteKind(site), sx, sy, Math.max(3, Math.min(9, cell * .095)));
          if (detailed && mapView.zoom >= 2.2) labelSites.push({name:site.name,x:sx,y:sy});
        }
        if(labelSites.length)drawAtlasLabels(labelSites,{left:x+2,top:y+2,right:x+cell-2,bottom:y+cell-2},Math.max(8,5*mapView.zoom));
        mctx.fillStyle = "#d7dedb";
        mctx.font = `${Math.max(8, 10 * mapView.zoom)}px monospace`;
        mctx.fillText(`${rx},${ry}`, x + 5, y + 14);
      }
      if(signal&&!seen){mctx.save();mctx.globalAlpha=.9;mctx.translate(x+cell/2,y+cell/2);drawWaymarkIcon(mctx,signal.signalKind,Math.max(18,cell*.72));mctx.restore();if(mapView.zoom>=1.35){mctx.fillStyle="#cfc5de";mctx.font=`${Math.max(8,8*mapView.zoom)}px monospace`;mctx.fillText("UNRESOLVED SIGNAL",x+5,y+cell-7)}}
      if (rx === game.rx && ry === game.ry) {
        mctx.fillStyle = "#fff4a8";
        mctx.beginPath();
        mctx.arc(x + cell / 2, y + cell / 2, 5, 0, 7);
        mctx.fill();
      }
      if (atlasLayers.waypoints && save.manualWaypoint?.rx === rx && save.manualWaypoint?.ry === ry) {
        mctx.strokeStyle = "#5fe7ee";
        mctx.strokeRect(x + 8, y + 8, cell - 16, cell - 16);
      }
      if(atlasLayers.waypoints&&seen&&save.lastDeath?.rx===rx&&save.lastDeath?.ry===ry)drawDeathGlyph(mctx,x+cell-13,y+13,Math.max(5,cell*.1),save.lastDeath.valid===false);
      if(openSections.has(key)){mctx.save();mctx.strokeStyle=ATLAS_FRAMES.openChallenge;mctx.lineWidth=2;mctx.setLineDash([5,3]);mctx.strokeRect(x+5,y+5,cell-10,cell-10);mctx.restore()}
      if(key===targetKey){mctx.save();mctx.strokeStyle=ATLAS_FRAMES.compassTarget;mctx.lineWidth=3;mctx.strokeRect(x+1.5,y+1.5,cell-3,cell-3);mctx.restore()}
    }
  drawAtlasPentagons(w,h,cell);
  if(relayOverlay)drawRelayOverlay(w,h,cell,cols,rows);
  drawLinkedDungeons(w,h,cell);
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
const LINKED_COLOR="#7dff9e";
function drawLinkedDungeons(w,h,cell){
  if(!atlasLayers.sites)return;const links=linksKnown(save);if(!links.length)return;
  const at=(rx,ry)=>[w/2+(rx-mapView.x)*cell+mapView.panX,h/2+(ry-mapView.y)*cell+mapView.panY],r=Math.max(6,Math.min(14,cell*.32));
  mctx.save();mctx.strokeStyle=LINKED_COLOR;mctx.lineWidth=2;
  for(const l of links){const[ax,ay]=at(l.a.rx,l.a.ry),[bx,by]=at(l.b.rx,l.b.ry);mctx.setLineDash([6,5]);mctx.globalAlpha=.85;mctx.beginPath();mctx.moveTo(ax,ay);mctx.lineTo(bx,by);mctx.stroke();
    mctx.setLineDash([]);mctx.globalAlpha=1;for(const[x,y]of[[ax,ay],[bx,by]]){mctx.beginPath();mctx.arc(x,y,r,0,7);mctx.stroke();mctx.beginPath();mctx.arc(x,y,r*.45,0,7);mctx.stroke()}}
  mctx.restore();
}
// Release 223 (Tim): the waypoint and the quest marker stay on the Atlas at every zoom, at a fixed size, on top of
// everything. Off the map's edge, an arrow at the edge points to each with its distance in sections, so zooming out to
// find the quest marker always finds it.
const ATLAS_PIN={size:9,edge:18};
// 2026-11-26 (Tim: "show a rumour as an area, a region of sections where it will be found"): a compass target with a hint zone
// (a rumour, a thread's home) is drawn on the Atlas as the zone's sections (atlas-view.ts zoneSections: where the compass turns
// warm), its size the zone's radius (leads.ts rumourZone, by the rumour's difficulty), outlined in the compass target's gold.
const ATLAS_ZONE={fill:"rgba(255,211,77,.16)",line:"#ffd34d",width:2,dash:[6,4]};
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
    const chain=surveyorChainPath(save); if(chain.length>1){mctx.save();mctx.strokeStyle="#c79a3e";mctx.lineWidth=2;mctx.setLineDash([5,3]);mctx.beginPath();chain.forEach((q,i)=>{const[x,y]=at(q.rx,q.ry);if(i)mctx.lineTo(x,y);else mctx.moveTo(x,y)});mctx.stroke();mctx.setLineDash([]);mctx.fillStyle="#e6c46a";for(const q of chain.slice(0,-1)){const[x,y]=at(q.rx,q.ry);mctx.beginPath();mctx.ellipse(x,y,3.5,2,0,0,7);mctx.fill()}mctx.restore();const st=chain.at(-1);pins.push({rx:st.rx,ry:st.ry,color:"#d9d4c6",label:"Abel Corwin's statue",mark:true})}}
  for(const m of save.mapMarks||[])pins.push({rx:m.rx,ry:m.ry,color:MAP_MARKS.colors[m.color],label:`${MAP_MARKS.names[m.color]} mark`,mark:true}); // release 355: drawn under the waypoint and the quest
  {const r=rescueGuidance(save.mounts?.hatchling);if(r)pins.push({rx:r.rx,ry:r.ry,color:"#f2cf35",label:r.name,mark:true})} // the hatchling's rescue (hatchling.ts): a Triceratops-yellow flag
  for(const q of activeSeedHunts(save))pins.push({rx:q.rx,ry:q.ry,color:TALL_TOWERS.seedHunt.marker,inner:SEEDS[q.kind]?.color||"#ffffff",label:`Seed hunt: ${SEEDS[q.kind]?.name||"a seed"}`,seed:true}); // tall towers: each live seed hunt, a glinting seed-shaped marker
  // 2026-11-26 (Tim: "nothing should be pointed at or pinned unless the player chose it or it belongs to a quest the player accepted"):
  // release 674's automatic pins for the nearest unexplored skyway (blue), great tree (green) and Starfield crossing (violet) are gone.
  {const lair=game.stalkerLairPin?.();if(lair)pins.push({rx:lair.rx,ry:lair.ry,color:"#d8e2ee",label:"The Stalker"})} // release 699: where the Stalker is, while it hunts
  for(const r of retreatsUnderWay(save))pins.push({rx:r.rx,ry:r.ry,color:"#ff8f4a",label:`${WORLD_BEASTS[r.id].name}, retreating`}); // release 605: a retreat can be followed on the Atlas
  if(save.manualWaypoint&&Number.isInteger(save.manualWaypoint.rx))pins.push({rx:save.manualWaypoint.rx,ry:save.manualWaypoint.ry,color:"#5fe7ee",label:save.manualWaypoint.label||"Waypoint"});
  const zone=atlasTargetZone(t.guidance);if(zone){drawAtlasZone(w,h,cell,zone);pins.push({rx:zone.rx,ry:zone.ry,color:ATLAS_FRAMES.compassTarget,label:t.guidance.name||"Rumour",zone:true})} // a rumour: its area, never its section (off the map: the arrow points at the area)
  else if(t.guidance?.area==="overworld"&&!(save.manualWaypoint&&t.guidance.rx===save.manualWaypoint.rx&&t.guidance.ry===save.manualWaypoint.ry))pins.push({rx:t.guidance.rx,ry:t.guidance.ry,color:ATLAS_FRAMES.compassTarget,label:t.guidance.name||"Quest"});
  const S=ATLAS_PIN.size,E=ATLAS_PIN.edge;
  for(const p of pins){
    const[x,y]=at(p.rx,p.ry);mctx.save();mctx.lineJoin="round";
    if(x>=E&&y>=E&&x<=w-E&&y<=h-E){ // on the map: a pin standing on its section
      if(p.zone){mctx.restore();continue} // a rumour's area is drawn instead (drawAtlasZone)
      mctx.fillStyle="rgba(0,0,0,.35)";mctx.beginPath();mctx.ellipse(x,y,S*.55,S*.22,0,0,7);mctx.fill();
      if(p.mark){mctx.strokeStyle="#091018";mctx.lineWidth=2;mctx.beginPath();mctx.moveTo(x,y);mctx.lineTo(x,y-S*2.6);mctx.stroke();mctx.beginPath();mctx.moveTo(x,y-S*2.6);mctx.lineTo(x+S*1.6,y-S*2.1);mctx.lineTo(x,y-S*1.6);mctx.closePath();mctx.fillStyle=p.color;mctx.fill();mctx.stroke();mctx.restore();continue} // release 355: a map mark is a small flag
      if(p.seed){const cy=y-S*1.5;mctx.beginPath();mctx.moveTo(x,cy-S*1.3);mctx.quadraticCurveTo(x+S*.95,cy,x,cy+S*1.1);mctx.quadraticCurveTo(x-S*.95,cy,x,cy-S*1.3);mctx.closePath();mctx.fillStyle=p.color;mctx.strokeStyle="#091018";mctx.lineWidth=2;mctx.fill();mctx.stroke();mctx.fillStyle=p.inner;mctx.beginPath();mctx.ellipse(x,cy+S*.1,S*.32,S*.55,0,0,7);mctx.fill();mctx.restore();continue} // tall towers: a seed hunt is a seed-shaped marker, the seed's own colour at its heart
      mctx.beginPath();mctx.moveTo(x,y);mctx.bezierCurveTo(x-S*.2,y-S*.8,x-S,y-S*1.3,x-S,y-S*2);mctx.arc(x,y-S*2,S,Math.PI,0);mctx.bezierCurveTo(x+S,y-S*1.3,x+S*.2,y-S*.8,x,y);mctx.closePath();
      mctx.fillStyle=p.color;mctx.strokeStyle="#091018";mctx.lineWidth=2;mctx.fill();mctx.stroke();
      mctx.fillStyle="#091018";mctx.beginPath();mctx.arc(x,y-S*2,S*.38,0,7);mctx.fill();
    }else{ // off the map: an arrow at the edge, pointing to it, with how far it is
      const cx=w/2,cy=h/2,dx=x-cx,dy=y-cy,k=Math.min((w/2-E)/Math.abs(dx||1e-6),(h/2-E)/Math.abs(dy||1e-6)),ex=cx+dx*k,ey=cy+dy*k,a=Math.atan2(dy,dx);
      mctx.translate(ex,ey);mctx.rotate(a);mctx.beginPath();mctx.moveTo(S*1.3,0);mctx.lineTo(-S*.8,-S*.95);mctx.lineTo(-S*.35,0);mctx.lineTo(-S*.8,S*.95);mctx.closePath();
      mctx.fillStyle=p.color;mctx.strokeStyle="#091018";mctx.lineWidth=2;mctx.fill();mctx.stroke();mctx.rotate(-a);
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
    mctx.lineWidth=2;for(const p of answered)for(const q of answered.filter(q=>q!==p&&Math.max(Math.abs(p.rx-q.rx),Math.abs(p.ry-q.ry))<=2).sort((a,b)=>Math.hypot(a.rx-p.rx,a.ry-p.ry)-Math.hypot(b.rx-p.rx,b.ry-p.ry)).slice(0,2)){const[ax,ay]=at(p.rx,p.ry),[bx,by]=at(q.rx,q.ry);mctx.strokeStyle=p.choice==="sever"&&q.choice==="sever"?"#6a5a7a99":"#7fe7ffcc";mctx.beginPath();mctx.moveTo(ax,ay);mctx.lineTo(bx,by);mctx.stroke()}
    for(const n of answered){const[px,py]=at(n.rx,n.ry);mctx.fillStyle=n.choice==="restore"?"#7fe7ff":"#2a2236";mctx.strokeStyle=n.choice==="restore"?"#e8fbff":"#9b86c4";mctx.beginPath();mctx.arc(px,py,3.5,0,7);mctx.fill();mctx.stroke()}
    mctx.fillStyle="#cdb8ff";mctx.font="11px monospace";mctx.fillText(`Relays · ${world.relays?.count||0} waiting · ${answered.length} answered`,10,16)}
  // Fixed-size markers: Wayglasses and towns once there is room, signals, the waypoint, the compass target, the last death, you.
  const dot=(rx,ry,r,fill,stroke)=>{const[x,y]=at(rx,ry);if(x<-20||y<-20||x>w+20||y>h+20)return;mctx.beginPath();mctx.arc(x,y,r,0,7);if(fill){mctx.fillStyle=fill;mctx.fill();mctx.strokeStyle="#091018";mctx.lineWidth=1.5;mctx.stroke()}if(stroke){mctx.strokeStyle=stroke;mctx.lineWidth=2;mctx.stroke()}};
  if(world&&cell>=3)for(const g of world.places)for(const p of g.places){if(p.kind==="checkpoint"){if(atlasLayers.wayglasses)dot(p.rx,p.ry,4,"#5fe7ee")}else if((p.kind==="hamlet"||p.kind==="refuge")&&atlasLayers.sites)dot(p.rx,p.ry,4,"#f0c070");else if(p.kind==="architecturalDistrict"&&atlasLayers.sites)dot(p.rx,p.ry,4,"#c9a58b")}
  if(world&&atlasLayers.sites)for(const[rx,ry]of world.crossings){const[x,y]=at(rx,ry);if(x<-8||y<-8||x>w+8||y>h+8)continue;const r=Math.max(4.5,Math.min(7,cell*.45));mctx.fillStyle="#e0a050";mctx.strokeStyle="#091018";mctx.lineWidth=1.5;mctx.beginPath();mctx.moveTo(x,y-r);mctx.lineTo(x+r,y+r*.8);mctx.lineTo(x-r,y+r*.8);mctx.closePath();mctx.fill();mctx.stroke()} // crossings, glass kilns and arenas
  drawLinkedDungeons(w,h,cell);
  if(atlasLayers.signals)for(const s of signals)dot(s.targetRx,s.targetRy,2.5,"#b8a0e0");
  if(atlasLayers.waypoints&&save.lastDeath){const[x,y]=at(save.lastDeath.rx,save.lastDeath.ry);drawDeathGlyph(mctx,x,y,5,save.lastDeath.valid===false)}
  drawAtlasPentagons(w,h,cell); // the Pentagons found: over the small site marks (zoomed out they would hide it), under you and the pins
  if(mapView.selected)dot(mapView.selected.rx,mapView.selected.ry,5,null,"#ffffff");
  dot(game.rx,game.ry,4,"#fff4a8","#091018");dot(game.rx,game.ry,8,null,"rgba(255,244,168,.55)");
  // Region names over their explored land.
  if(world&&atlasLayers.regions){mctx.textAlign="center";mctx.font=`bold ${Math.max(11,Math.min(18,cell*4))}px system-ui, sans-serif`;mctx.lineWidth=4;
    const placed=[];for(const l of [...world.labels].sort((a,b)=>b.n-a.n)){const[x,y]=at(l.rx,l.ry),tw=mctx.measureText(l.name).width,box={l:x-tw/2-4,r:x+tw/2+4,t:y-14,b:y+4};if(x<0||x>w||y<0||y>h)continue;
      const clash=(q)=>q.l<box.r&&q.r>box.l&&q.t<box.b&&q.b>box.t;for(let k=0;k<6&&placed.some(clash);k++){box.t+=16;box.b+=16}if(placed.some(clash))continue;placed.push(box); // larger regions first; others step down or are left out
      const ly=box.b-4;mctx.strokeStyle="rgba(9,16,24,.85)";mctx.strokeText(l.name,x,ly);mctx.fillStyle=l.land?"#cfe3f0":"#f0d58a";mctx.fillText(l.name,x,ly)}mctx.textAlign="left"}
  drawAtlasPins(w,h,cell);
  mctx.font="11px monospace";mctx.fillStyle="#dce7e2";
  mctx.fillText(`World view · ${Object.keys(save.explored).length} sections explored · pinch or + to look closer`,10,h-10);
}
function drawDeathGlyph(context,x,y,size,faded=false){context.save();context.translate(x,y);context.globalAlpha=faded?.45:1;context.strokeStyle="#ff718f";context.lineWidth=Math.max(1.5,size*.2);context.beginPath();context.arc(0,0,size*.65,0,7);context.moveTo(-size*.42,-size*.42);context.lineTo(size*.42,size*.42);context.moveTo(size*.42,-size*.42);context.lineTo(-size*.42,size*.42);context.stroke();context.restore()}
function drawDungeonDeathMarker(){const death=save.lastDeath;if(!death||death.areaKind!=="dungeon"||death.dungeonId!==game.areaId())return;const selected=$("#dungeonLevelSelect")?.value||game.map.levelId||"root";if(death.levelId&&death.levelId!==selected)return;const map=game.map,d=Math.min(devicePixelRatio,2),w=Math.min(innerWidth*.9,680),h=atlasMapHeight(),cols=map.width||24,rows=map.height||Math.floor(map.tiles.length/cols),pad=18,cell=Math.max(2,Math.min((w-pad*2)/cols,(h-pad*2)/rows)),ox=(w-cell*cols)/2,oy=(h-cell*rows)/2;mctx.setTransform(d,0,0,d,0,0);drawDeathGlyph(mctx,ox+(death.x+.5)*cell,oy+(death.y+.5)*cell,Math.max(5,cell*.36),death.valid===false)}
const ATLAS_FRAMES={compassTarget:"#ffd34d",openChallenge:"#b48cff"};
const ATLAS_SYMBOLS=[
  {kind:"checkpoint",label:"Wayglass",description:"Activate it to add a fast-travel destination and make it your recovery point."},
  {kind:"shrine",label:"Singing Array",description:"A common rest point. Reaching it updates where death returns you, but it does not permit fast travel."},
  {kind:"dungeon",label:"Crossing / Glass Kiln",description:"An entrance to a bounded dungeon. A Glass Kiln is a sentinel den built around heat, traps, and stronger rewards."},
  {kind:"linkedDungeon",label:"Linked crossing",description:"Two mouths of one dungeon, joined in green. Past its second level, the guardian's door leads out of the other mouth."},
  {kind:"town",label:"Town",description:"Ember Refuge and the hamlets: people, trade and rest. Marked under Places."},
  {kind:"architecturalDistrict",label:"District / Ruin",description:"A larger enterable group of buildings, streets, residents, enemies, and architectural lore."},
  {kind:"bossCue",label:"Major Danger",description:"A boss-scale or exceptional threat is associated with this section."},
  {kind:"skyStair",label:"Sky Stair",description:"A way into the Skylands, and you never know what waits: a divine challenge of echoes of the beasts you have felled, a cloud hold of winged things whose gate drops you far off, both at once, or a sky gate that simply throws you across the map. The Ascension Dais at its foot takes Divine Viscera to choose what waits and be sure of a fight; up there, the islands can be run again harder, for more viscera. Marked under Places."}, // release 571; 589: four modes; 2026-11-30: the dais and the islands
  {kind:"canyonCrater",label:"Canyon Crater",description:"Where something fell from the sky. Marked once the robot is yours: its auger drills the crater's clods down to the wreck and its Divine Viscera. Before then its mouth is sealed with hard clay."}, // 2026-11-30 (crater-gate.ts)
  {kind:"watcherTomb",label:"Watcher's shrine",description:"A pristine tomb with the Watcher's sigil. Touched, it folds the Corridor and carries you somewhere far off, every time it is touched. Marked under Places."}, // release 465
  {kind:"ruinMarker",label:"Unusual Site",description:"An inspectable ruin or signal site that may reveal lore, objectives, or a distant lead."},
  {kind:"lastDeath",label:"Last death",description:"The latest place the Wayfarer fell. Dungeon deaths mark their entrance section here and their exact discovered floor locally; the mark is never a waypoint or travel target."},
];
function atlasSignal(kind){return kind==="town"?"town":kind==="checkpoint"?"beacon":kind==="shrine"?"array":kind==="dungeon"?"crossing":kind==="bossCue"?"danger":kind==="shack"?"shack":kind==="architecturalDistrict"?"district":kind==="supplyCache"?"cache":kind==="watcherTomb"?"watcher":kind==="skyStair"?"sky":kind==="canyonCrater"?"crater":"event"}
function drawAtlasGlyph(context,kind,x,y,size){
  const signal=atlasSignal(kind),colors={beacon:"#72d7df",array:"#8ed1c1",crossing:"#d5a464",danger:"#d16b62",event:"#a68ad2",shack:"#d8bd83",district:"#c9a58b",cache:"#d7b96f",town:"#f0c070",watcher:"#c9b8ff",sky:"#fff1c8",crater:"#ff9f4a"};context.save();context.translate(x,y);context.lineWidth=Math.max(1.4,size*.22);context.strokeStyle=colors[signal];context.fillStyle=context.strokeStyle;context.beginPath();
  if(signal==="beacon")context.arc(0,0,size*.7,0,Math.PI*1.65);else if(signal==="array"){context.arc(0,0,size*.62,0,Math.PI*2);context.moveTo(-size*.7,0);context.lineTo(size*.7,0);context.moveTo(0,-size*.7);context.lineTo(0,size*.7)}else if(signal==="cache"){context.rect(-size*.65,-size*.45,size*1.3,size*.9);context.moveTo(-size*.65,-size*.12);context.lineTo(size*.65,-size*.12)}else if(signal==="crossing"){context.moveTo(-size*.7,-size*.55);context.lineTo(size*.55,0);context.lineTo(-size*.7,size*.55)}else if(signal==="danger"){context.moveTo(-size*.65,size*.6);context.lineTo(0,-size*.75);context.lineTo(size*.65,size*.6);context.closePath()}else if(signal==="shack"||signal==="town"){context.moveTo(-size*.75,0);context.lineTo(0,-size*.7);context.lineTo(size*.75,0);context.lineTo(size*.55,0);context.lineTo(size*.55,size*.7);context.lineTo(-size*.55,size*.7);context.lineTo(-size*.55,0);context.closePath()}else if(signal==="watcher"){context.moveTo(-size*.85,0);context.quadraticCurveTo(0,-size*.8,size*.85,0);context.quadraticCurveTo(0,size*.8,-size*.85,0);context.moveTo(size*.3,0);context.arc(0,0,size*.3,0,Math.PI*2)}else if(signal==="crater"){context.arc(0,0,size*.72,0,Math.PI*2);context.moveTo(size*.32,0);context.arc(0,0,size*.32,0,Math.PI*2);context.moveTo(size*.55,-size*.55);context.lineTo(size*1.05,-size*1.05)}else if(signal==="district"){context.rect(-size*.65,-size*.65,size*1.3,size*1.3);context.moveTo(-size*.65,0);context.lineTo(size*.65,0);context.moveTo(0,-size*.65);context.lineTo(0,size*.65)}else{context.arc(0,0,size*.65,0,Math.PI*1.5);context.lineTo(size*.75,0)}context.stroke();if(signal==="danger"){context.beginPath();context.moveTo(0,-size*.75);context.lineTo(-size*.18,-size*.42);context.lineTo(size*.18,-size*.42);context.closePath();context.fill()}else if(["beacon","crossing","event"].includes(signal)){context.beginPath();context.moveTo(size*.72,0);context.lineTo(size*1.05,-size*.3);context.lineTo(size*1.05,size*.3);context.closePath();context.fill()}context.restore();
}
function drawAtlasSite(kind,x,y,size){drawAtlasGlyph(mctx,kind,x,y,size)}
// 2026-11-30 (crater-gate.ts): a Canyon Crater seen on the Atlas is marked as a crater once the robot is yours; before, a crossing.
function atlasSiteKind(site){return site?.kind==="dungeon"&&site.name===CANYON.name&&game.robotReady()?"canyonCrater":site?.kind}
function atlasMark(kind){const canvas=document.createElement("canvas");canvas.width=canvas.height=44;canvas.className="atlas-symbol";canvas.setAttribute("role","img");canvas.setAttribute("aria-label",ATLAS_SYMBOLS.find(q=>q.kind===kind)?.label||kind);const context=canvas.getContext("2d");if(context)drawAtlasGlyph(context,kind,22,22,13);return canvas}
function deathMark(){const canvas=document.createElement("canvas");canvas.width=canvas.height=44;canvas.className="atlas-symbol";canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Last death");drawDeathGlyph(canvas.getContext("2d"),22,22,13);return canvas}function frameMark(color,dashed){const canvas=document.createElement("canvas");canvas.width=canvas.height=44;canvas.className="atlas-symbol";const c=canvas.getContext("2d");if(c){c.strokeStyle=color;c.lineWidth=dashed?3:5;if(dashed)c.setLineDash([7,4]);c.strokeRect(8,8,28,28)}return canvas}
function linkMark(){const canvas=document.createElement("canvas");canvas.width=canvas.height=44;canvas.className="atlas-symbol";canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Linked crossing");const c=canvas.getContext("2d");if(c){c.strokeStyle=LINKED_COLOR;c.lineWidth=2.5;c.setLineDash([4,3]);c.beginPath();c.moveTo(11,33);c.lineTo(33,11);c.stroke();c.setLineDash([]);for(const[x,y]of[[11,33],[33,11]]){c.beginPath();c.arc(x,y,7,0,7);c.stroke()}}return canvas}
function pentagonMark(complete){const canvas=document.createElement("canvas");canvas.width=canvas.height=44;canvas.className="atlas-symbol";canvas.setAttribute("role","img");canvas.setAttribute("aria-label",complete?"Pentagon, completed":"Pentagon, not yet completed");const c=canvas.getContext("2d");if(c){const S=complete?ATLAS_PENTAGONS.done:ATLAS_PENTAGONS.open,P=pentagonCorners(22,24,17/pentagonAtlasRadius(),[]);c.lineJoin="round";c.beginPath();c.moveTo(P[0],P[1]);for(let i=1;i<5;i++)c.lineTo(P[i*2],P[i*2+1]);c.closePath();c.fillStyle=S.fill;c.fill();c.strokeStyle=S.halo;c.lineWidth=S.width*2+3;c.stroke();c.strokeStyle=S.line;c.lineWidth=S.width*2;c.stroke()}return canvas} // 2026-11-28: the Pentagons layer's two states
function renderAtlasLegend(){const legend=$("#mapLegend");legend.replaceChildren();for(const symbol of ATLAS_SYMBOLS){const item=document.createElement("span");item.className="atlas-legend-item";item.append(symbol.kind==="lastDeath"?deathMark():symbol.kind==="linkedDungeon"?linkMark():atlasMark(symbol.kind),document.createTextNode(symbol.label));legend.append(item)}
  for(const complete of[false,true]){const item=document.createElement("span");item.className="atlas-legend-item";item.append(pentagonMark(complete),document.createTextNode(complete?"Pentagon, completed (its Tesseract earned)":"Pentagon, not yet completed"));legend.append(item)}
  for(const[color,dashed,label]of[[ATLAS_FRAMES.compassTarget,false,"Compass target (tap the compass for the next)"],[ATLAS_ZONE.line,true,"A rumour: somewhere in this area"],[ATLAS_FRAMES.openChallenge,true,"Unfinished challenge"]]){const item=document.createElement("span");item.className="atlas-legend-item";item.append(frameMark(color,dashed),document.createTextNode(label));legend.append(item)}}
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
  $("#mapModeToggle").hidden=!dungeon;$("#mapModeToggle").textContent=local?"Atlas":"Dungeon Map";/* menus phase 2: "Atlas" in every title */$("#mapTitle").textContent=local?`${game.map.name||"Dungeon"} Map${game.chartLine?.()?` · ${game.chartLine()}`:""}`:"Atlas";/* DUNGEON_CHARTING: how much of the floor is charted */atlas.querySelector(".maptools").hidden=local;$("#mapHome").hidden=local;$("#mapWaypoint").hidden=local;mapMarkButton().hidden=local;$("#mapLegendFold").hidden=local;const picker=$("#dungeonLevelPicker"),select=$("#dungeonLevelSelect"),progress=game.map.deepProgress;picker.hidden=!local||!game.map.multiLevel;if(!picker.hidden){const selectedId=select.value,discovered=new Set(progress?.discoveredLevelIds||[game.map.levelId]);select.replaceChildren(...(game.map.levels||[]).filter(q=>discovered.has(q.id)).map(q=>{const option=document.createElement("option");option.value=q.id;option.textContent=`${q.index+1}. ${q.name}${q.id===game.map.levelId?" · current":""}`;return option}));select.value=[...select.options].some(q=>q.value===selectedId)?selectedId:game.map.levelId;}$("#mapInstructions").textContent=local&&game.map.building?.pentagon&&game.map.building.node>=0?"Gold marks you; cyan marks your saved arrival. Numbered routes match the list below. Discovered chambers persist; previous-chamber guidance lasts until you leave or reload. Unexplored destinations stay unnamed.":local?"A bounded floor plan. Gold marks your current position. Use Discovered level to inspect known floors; hidden routes and levels remain absent until found.":"Tap an explored section to set your waypoint. It is a marker only: to have the compass point at it, hold the compass and choose it.";
  if(local&&activeDungeonDoors(game).length)$("#mapInstructions").textContent="Blue: the door you came through. Purple: doors you’ve used. Tap a known door to set or clear a point (up to three). Tap the compass to cycle points; with none set it points north.";
  if(local){const cols=game.map.width||24,rows=game.map.height||Math.floor(game.map.tiles.length/cols),progress=game.map.deepProgress,required=progress?.requiredObjectiveIds?.length||game.map.objectives?.filter(q=>q.required).length||game.map.wings?.length||0,done=game.map.recipe==="deep-v1"?(progress?.defeatedWingIds?.length||0):(progress?.completedObjectiveIds?.length||0),deep=(game.map.deepDungeon||game.map.recipe==="deep-v1")?` · ${game.map.archetype||"threefold"}${game.map.multiLevel?` · level ${game.map.levelName}`:""} · objectives ${done}/${required}${progress?.gateOpened?" · final gate open":""}${progress?.activeAnchor?` · recovery ${progress.activeAnchor.name}`:""}`:"";$("#mapDetail").textContent=`${game.map.identity||"Dungeon"} · bounded ${cols} × ${rows} floor${deep} · position ${Math.floor(game.player.x)}, ${Math.floor(game.player.y)}`;}
  if(!local)renderDungeonWayfinding(null);
  updateMapWaypointButton();
  updateMapTravelButton();
}
// Release 355: the map-mark button sits under the waypoint button (created here, so both pages share it).
function mapMarkButton(){let b=$("#mapMark");if(!b){b=document.createElement("button");b.id="mapMark";b.type="button";$("#mapWaypoint").after(b);b.onclick=()=>{const q=mapView.selected;if(!q||!mapView.chosen)return;const r=toggleMapMark(save,q.rx,q.ry);optionMessageOnMap(r.message);updateMapWaypointButton();drawMap();persist()}}return b}
function optionMessageOnMap(text){const d=$("#mapDetail");if(d)d.textContent=text}
function updateMapMarkButton(){const b=mapMarkButton(),q=mapView.selected,here=q&&mapMarkAt(save,q.rx,q.ry),full=(save.mapMarks||[]).length>=MAP_MARKS.max;b.disabled=!q||!mapView.chosen||(!here&&full);b.textContent=here?`Clear ${MAP_MARKS.names[here.color]} mark`:full?`Marks ${MAP_MARKS.max}/${MAP_MARKS.max} set`:`Mark selected section (${(save.mapMarks||[]).length}/${MAP_MARKS.max})`;b.style.borderColor=here?MAP_MARKS.colors[here.color]:""}
function updateMapWaypointButton(){const button=$("#mapWaypoint"),selected=mapView.selected,same=selected&&save.manualWaypoint?.rx===selected.rx&&save.manualWaypoint?.ry===selected.ry;button.disabled=!selected||!mapView.chosen||!save.explored[`${selected.rx},${selected.ry}`];/* release 279: never on the section the Atlas opened on until the Wayfarer picks one */button.textContent=same?"Clear waypoint":"Set waypoint";updateMapMarkButton()}
function showMapDetail(rx, ry) {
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
  if(save.checkpoints?.[key])$("#mapWayglassSelect").value=key;
  const s = sectionSummary(save.seed, rx, ry, save.worldGeneration, save);
  const sites = s.sites.length ? ` · sites: ${s.sites.map((q) => q.name).join(", ")}` : " · no discovered sites";
  const death=save.lastDeath?.rx===rx&&save.lastDeath?.ry===ry?` · Last death${save.lastDeath.areaKind==="dungeon"?` inside ${save.lastDeath.label.replace(/^Inside /,"")}`:""}${save.lastDeath.valid===false?" (inaccessible)":""}`:"";
  const readingId=readingAt(rx,ry),reading=readingKnown(save,readingId)?` · ${READINGS[readingId].name}${bookProgress(save,readingId).mastered?" (mastered)":""}`:""; // release 191: only Readings already heard
  const pent=pentagonOnSection(atlasPentagonList(),rx,ry),pentText=pent?` · ${pentagonAtlasText(pent)}`:""; // 2026-11-28: the Pentagon found here, and whether it is complete
  $("#mapDetail").textContent =
    `Section ${rx}, ${ry}${reading} · ${s.terrain} terrain${sites}${pentText}${s.checkpoint ? " · checkpoint" : ""}${s.current ? " · current" : ""}${s.waypoint ? " · waypoint" : ""}${death}`;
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
// Release 151: each part of the Pack is built separately, so a fault in one (seen on a player's save, cause still
// unknown) shows a note naming the part and its error instead of stopping the whole Pack from opening.
function packSectionFailed(name,error){noteError(error);console.error(`Pack section ${name} failed`,error);const note=document.createElement("p");note.className="options-note options-danger";note.textContent=`${name} could not be shown (${error?.message||error}). Options → System → Copy diagnostics, then paste it to Claude.`;body.append(note)}
// Release 259 (Tim, 2026-10-21: "I get to the pack, I should just hit... Arcanum and it should just take me there... there
// should be just buttons to get through things... spells and echoes... under one tab, and then the armor and weapon
// upgrading system should be another tab"): the Pack is tabbed, and one tab bar runs across the Pack, the Forge and the
// Arcanum, so everything is a tap apart. The Arcanum keeps its own sub-tabs (Spells & Constellation, Glyphs, Echoes).
// Menus phase 4: the Arcanum left the Pack's row for the hub's Build tile (arcanumShell); the Pack opens on Gear, or the tab last used.
const PACK_TABS=[['wayfarer','Wayfarer'],['gear','Gear'],['wardrobe','Wardrobe'],['forge','Forge'],['supplies','Supplies']]; // the Wardrobe (wardrobe.ts): after Gear
let packTab=PACK_TABS.some(([id])=>id===menuTabs.pack&&id!=='forge')?menuTabs.pack:'gear';
var gearPick=null; // release 469: the pieces chosen to salvage (null: not choosing)
let wardrobe=null; // the open Wardrobe's preview (wardrobe.ts mountWardrobe), released whenever the Pack shows anything else
function closeWardrobe(){wardrobe?.dispose();wardrobe=null}
function packTabBar(current){closeWardrobe();const bar=document.createElement('nav');bar.className='codex-tabs pack-tabs section-tabs';bar.setAttribute('aria-label','Pack');
 for(const[id,label]of PACK_TABS){const b=uiButton(label,()=>id==='forge'?openForge():openPack(id));if(id===current)b.setAttribute('aria-current','page');bar.append(b)}
 tabRowHints(bar); // menu phase 1: scrolls sideways when the labels do not fit (large text)
 markSection(panel,'pack',current);rememberMenuTab('pack',current); // menus phase 4: the Pack section, its tab kept on this device
 return bar}
// Menus phase 4: the Pack from the hub or the HUD, on its last tab (the Forge too).
function openPackSection(){return menuTabs.pack==='forge'?openForge():openPack(packTab)}
function openPack(tab) {
  closeViewLookSet(game, false, true); // a menu ends Look mode
  if (typeof tab === "string" && PACK_TABS.some(([id]) => id === tab && id !== "forge")) packTab = tab; // a click event is not a tab
  if (packTab === "forge") packTab = "gear";
  pauseForOverlay();
  if (pausePanel.open) pausePanel.close();
  body.replaceChildren(sectionHeadEl("pack"), packTabBar(packTab)); // menus phase 4: the section's header, then its tabs: one sticky block
  if (packTab !== "wayfarer") body.append(Object.assign(document.createElement("h2"), { textContent: packTab === "gear" ? "Gear" : packTab === "wardrobe" ? "Wardrobe" : "Supplies" }));
  if (packTab === "wardrobe") try{ // its own small preview canvas and context, drawn only while this tab is open
    wardrobe = mountWardrobe(body, { save, fists: () => !!game.fistsEquipped?.(), reduceMotion: () => !!(settings.reduceMotion || settings.safeMode || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches), sling: () => ensureSling(save),
      equip: { carried: (i) => equipCarried(i), slung: (i) => equipSlung(i) },
      swapPreset: () => swapPresetNow(), note: (text) => { game.message = text; }, form: () => closeViewPlayerForm(game), persist: () => persistSoon() });
    if (mantleHeld(save)) { const row = document.createElement('div'), name = document.createElement('strong'), line = document.createElement('small'); row.className = 'item mantle-row'; // the Watcher's arc, step 10: the Mantle taken up as a form (watcher-mantle.ts)
      const say = () => { line.textContent = mantleOn(save) ? `On you: ${Math.ceil(save.watcher.mantle.left)} s left.` : mantleResting(save) > 0 ? WATCHER_MANTLE.text.resting(mantleResting(save)) : WATCHER_MANTLE.text.row(WATCHER_ARC.mantle); };
      name.textContent = WATCHER_MANTLE.text.name; line.style.display = 'block'; say(); row.append(name, line, uiButton(WATCHER_MANTLE.text.take, () => { const r = game.takeUpMantle(); say(); if (!r.ok) line.textContent = r.message; persist(); })); body.append(row); }
  }catch(error){closeWardrobe();packSectionFailed("Wardrobe",error)}
  if (packTab === "wayfarer") try{
  const heading = document.createElement("h2"),
    summary = document.createElement("p"),
    xp = document.createElement("progress"),
    derived = characterStats(save);
  heading.textContent = String(save.name);
  summary.textContent = `LEVEL ${save.level} · XP ${save.xp}/${save.nextXp} · ${save.statPoints} stat point${save.statPoints === 1 ? "" : "s"} available · ${save.currency} marks`;
  xp.className = "level-progress";
  xp.max = save.nextXp;
  xp.value = save.xp;
  const character = document.createElement("div");
  character.className = "character-summary";
  for (const text of [
    `${save.maxHp} maximum health`,
    `${save.maxStamina} maximum stamina`,
    `${Math.round(derived.damageReduction * 100)}% damage resistance · toughness ${toughness(save.maxHp, derived.damageReduction)}`, // defence pack: health ÷ damage taken
    `Threat Sigil ${threatStep(save)} of ${threatMax(save)}${threatStep(save) ? ` · foes +${Math.round(THREAT_SIGIL.damage * threatStep(save) * 100)}% damage, +${Math.round(THREAT_SIGIL.health * threatStep(save) * 100)}% health` : " (set at a Wayglass)"}`,
    `+${wayfarerDamage(derived.meleeBonus)} melee bonus`, // Tim 2026-11-11: damage text shows what lands (WAYFARER_DAMAGE), in whole numbers
    `+${wayfarerDamage(derived.magicBonus)} spell/projectile bonus`,
    `+${wayfarerDamage(derived.weaponBonus)} ${save.equipment?.primary?.name || "weapon"} bonus (scales with ${SCALING_LABELS[scalingOf(save.equipment?.primary)] || "Might"})`, // Tim 2026-11-12
    `+${Math.round(derived.attackReach*100)}% melee and projectile reach`,
  ]) {
    const span = document.createElement("span");
    span.textContent = text;
    character.append(span);
  }
  body.append(heading, summary, xp, character);
  { const box = document.createElement("div"), h3 = document.createElement("h3"); box.className = "character-summary journey-stats"; h3.textContent = "Your journey"; for (const [label, value] of journeyStats(save)) box.append(Object.assign(document.createElement("span"), { textContent: `${label}: ${value}` })); body.append(h3, box); } // release 387
  }catch(error){packSectionFailed("Character",error)}
  if (packTab === "supplies") try{
  for(const [kind,label] of [['weapon','Weapon sphere'],['armor','Armor sphere']]){const row=document.createElement('div'),key=kind+'Sphere';row.className='item sphere-row';row.textContent=`${label} ×${save.materials[key]||0} · strengthens fitted equipment at the Forge.`;body.append(row)}
  }catch(error){packSectionFailed("Spheres",error)}
  if (packTab === "supplies") try{ // travel seeds (skylands.ts SEEDS): rare, found lying in the open, in crossing chests and in the Skylands
  const held = ALL_SEED_KINDS.filter((k) => seedCount(save, k) > 0), row = document.createElement('div'); row.className = 'item seed-row';
  if (!held.length) row.textContent = 'Seeds: none yet. They are rare: some lie in the open, some in crossing chests and the Skylands.';
  else { const name = document.createElement('strong'); name.textContent = 'Seeds'; row.append(name); for (const k of held) { const line = document.createElement('small'); line.style.display = 'block'; line.textContent = `${SEEDS[k].name} ×${seedCount(save, k)} · ${SEEDS[k].text}`; row.append(line); } }
  body.append(row);
  }catch(error){packSectionFailed("Seeds",error)}
  if (packTab === "supplies" && lensHeld(save)) try{ // the Queen's Lens (crown-finale.ts), a key item: held up, it turns to one bearing
  const row = document.createElement('div'), name = document.createElement('strong'), line = document.createElement('small'); row.className = 'item lens-row';
  name.textContent = CROWN.names.lensItem; line.style.display = 'block'; line.textContent = CROWN.text.lensItem;
  row.append(name, line, uiButton('Hold it up', () => { const t = game.holdQueensLens(); if (t) line.textContent = t; persist(); })); body.append(row);
  }catch(error){packSectionFailed("Lens",error)}
  if (packTab === "wayfarer") try{
  const statHelp = {
    Might: "+2 damage per rank with Might gear.", // Tim 2026-11-12 (items.ts WEAPON_SCALING / TOOL_SCALING)
    Finesse: "+3 maximum stamina per rank, and +2 damage per rank with Finesse gear.",
    Focus: "About +2.3 spell damage per rank, +1 to magic shots and +2 to Focus weapons.",
    Vigor: "+8 maximum health per rank.",
    Resolve: "+2% damage resistance per rank up to 45% in all; past 45% every rank (and more armor) still adds, with diminishing returns toward a 75% cap.",
  };
  for (const stat of STATS) {
    const row = document.createElement("div"),
      name = document.createElement("strong"),
      help = document.createElement("small");
    row.className = "item stat-row";
    name.textContent = `${stat} ${save.stats[stat]}`;
    help.textContent = statHelp[stat];
    row.append(name, help);
    { const kind = { Might: "might", Finesse: "stamina", Focus: "magic" }[stat], gear = kind ? scaledGearNames(kind) : []; // menus phase 2: the gear list behind a fold, not one long line
      if (gear.length) { const fold = infoFold(`${gear.length} weapons and tools scale with ${stat}`, [gear.join(", ") + "."]); fold.classList.add("stat-gear"); row.append(fold); } }
    if (save.statPoints)
      row.append(
        uiButton("Increase", () => {
          game.allocate(stat);
          persist();
          openPack();
        }),
      );
    body.append(row);
  }
  }catch(error){packSectionFailed("Stats",error)}
  if (packTab === "supplies") try{
  // Release 283/287 (Tim: "much smaller... symbols... just next to each other... a dot between each one"): one quiet line
  // of counts, the shovel's digs beneath it, then the build section: "Build with", its choices underneath (the chosen one
  // gold, as everywhere in the menus), Continuous build, and every recipe.
  const m = save.materials || {}, line = document.createElement("p"); line.className = "resource-line";
  line.innerHTML = [["wood", "🪵", "Wood", m.wood], ["stone", "🪨", "Stone", m.stone], ["iron", "⛓", "Cinder Iron", m.cinderIron]].map(([k, icon, label, n]) => `<span class="res ${k}" title="${label}"><i aria-hidden="true">${icon}</i>${Number(n) || 0} <small>${label}</small></span>`).join('<span class="sep" aria-hidden="true">·</span>');
  const note = document.createElement("p"); note.className = "resource-note"; note.textContent = `⛏ Shovel: ${save.digging?.shovel ? `${save.digging.shovel} dig${save.digging.shovel === 1 ? "" : "s"} left` : "none yet (made as you dig)"} · Iron shovel: ${save.digging?.iron ? `${save.digging.iron} dig${save.digging.iron === 1 ? "" : "s"} left` : "made from 1 cinder iron and 1 wood when rock resists"} · Weapon +${save.weaponLevel || 0}`;
  { const first = body.querySelector(".sphere-row"); if (first) first.before(line, note); else body.append(line, note); } // the counts lead the tab
  const buildRow = document.createElement("div"); buildRow.className = "item build-pick";
  const chosen = ensureBuild(save).build.kind, now = activeBuildKind(save);
  const bt = document.createElement("strong"); bt.textContent = `Build with: ${BUILD.kinds[chosen].name}`;
  const pick = document.createElement("div"); pick.className = "build-choice";
  pick.append(...BUILD_KINDS.map((k) => { const b = uiButton(`${BUILD.kinds[k].name} · ${Object.entries(BUILD.kinds[k].cost).map(([mat, n]) => `${n} ${MATERIAL_WORDS[mat] || mat}`).join(", ") /* menus phase 2: words, not keys */}`, () => { setBuildKind(save, k); persist(); openPack("supplies"); }); if (k === chosen) b.setAttribute("aria-current", "true"); return b; }));
  const cont = document.createElement("label"); cont.className = "continuous-build";
  const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: !!save.build.continuous }); box.onchange = () => { setContinuousBuild(save, box.checked); persist(); openPack("supplies"); };
  cont.append(box, document.createTextNode(" Continuous build: when it runs out, build with the next material"));
  const status = document.createElement("small"); status.className = "build-status"; status.textContent = now ? `Build raises: ${BUILD.kinds[now].name}.` : "Nothing to build with: not enough materials for any build.";
  const rt = document.createElement("strong"); rt.className = "recipe-title"; rt.textContent = "Recipes";
  const recipes = document.createElement("ul"); recipes.className = "recipe-list";
  for (const line of [`Wood wall: ${BUILD.kinds.wood.cost.wood} wood. Blocks the way and one blow.`, `Stone block: ${BUILD.kinds.stone.cost.stone} stone. Takes two blows; jump onto it, and stack two (two high stops fliers).`, `Enclosure: 2 wood, 2 stone, 2 cinder iron. A 2×2 pen open toward you: inside, blows from the three walled sides don't land for 3 s (again after 3 s out); items still work, but you can't fight from it. Lure the Stalker or a world beast into one, then build a second across its opening to close it: that is the try to catch it (likelier the more it is hurt). Caught, it goes to your stable to ride. Near a big beast the pen is built to its size, and costs more (each of the two pieces): ${Object.entries(PEN_COST).map(([n, c]) => `${n}×${n} ${costText(c)}`).join("; ")}. If it slips out, the pen breaks and the materials of both pieces are lost.${game.area === "overworld" && game.penSize?.() > 2 ? ` A pen built here now would be ${game.penSize()}×${game.penSize()}.` : ""} Stands ${BUILD.kinds.enclosure.life} s.`, `Builds crumble after ${BUILD.life} s; ${BUILD.maxOut} stand at most (a sixth replaces the oldest).`, `Shovel: ${DIG.recipe.wood} wood and ${DIG.recipe.stone} stone (Act facing a dungeon wall).`, "Skiff: 3 wood (Act at deep water)."]) { const li = document.createElement("li"); li.textContent = line; recipes.append(li); }
  buildRow.append(bt, pick, cont, status, rt, recipes);
  body.append(buildRow);
  }catch(error){packSectionFailed("Resources",error)}
  if (packTab === "gear") try{
  const gearHeading = document.createElement("h3");
  gearHeading.textContent = "Equipped gear and effects";
  const gear = document.createElement("div");
  gear.className = "gear-grid";
  for (const slot of ["primary", "secondary", "armor", "charm"]) {
    const item = save.equipment[slot],
      card = document.createElement("div");
    card.className = "gear-card";
    card.dataset.slot = slot;
    const baseEffect =
      slot === "armor"
        ? `${(Number(item?.power || 0) * 2.5).toFixed(1)}% resistance`
        : slot === "charm"
          ? `${Number(item?.power || 0)}% resistance`
          : slot === "primary" && isAscetic(item)
            ? `power ${item?.power || 0}; no basic attack: +${Math.round(asceticBonus(item) * 1000) / 10}% to all your other damage (${Math.round(ASCETIC.bonus * 100)}% rising to ${Math.round(ASCETIC.power.top * 100)}% with its forged ranks), and Attack fires the Viscera Wave when its gauge is full` // ascetic-headdress.ts
          : slot === "primary"
            ? `power ${item?.power || 0}; contributes to melee damage`
            : `power ${item?.power || 0}; contributes to projectile and spell damage`,
      scaling = scalingOf(item), // Tim 2026-11-12 (items.ts WEAPON_SCALING / TOOL_SCALING)
      affixes = describeAffixes(item),
      effect = `${item ? itemTier(item).toUpperCase() + " · " : ""}${baseEffect}${scaling ? ` · scales with ${SCALING_LABELS[scaling]}` : ""}${affixes.length ? " · " + affixes.join(" · ") : ""}`;
    const label=document.createElement("small"),name=document.createElement("strong"),detail=document.createElement("span");label.textContent=slot.toUpperCase();name.textContent=item?`${item.name} +${item.upgradeRank||0}`:"Empty slot";detail.textContent=effect;card.append(gearIcon(item,slot),label,name,detail);
    if (item) card.append(gearStatList(gearReadout(save, slot, item))); // 2026-11-18 (Tim): what the piece does now (game.ts gearReadout)
    gear.append(card);
  }
  gear.classList.add("with-stats");
  body.append(gearHeading, gear);
  { // Release 541: the other preset's own pieces, kept out of the pack (no selling or salvage) until you switch to it.
    const other=1-(save.magicSkills?.preset||0),held=save.presetGear?.[other]||{},names=[["primary","Weapon"],["secondary","Tool"]].map(/* release 553: armor stays with you */([k,l])=>`${l}: ${held[k]?`${held[k].name} +${held[k].upgradeRank||0}`:"shares this preset's"}`);
    const note=document.createElement("p");note.className="arc-hint";note.textContent=`Preset ${other+1} keeps — ${names.join(" · ")}. Switch presets to use or change them; they cannot be sold or salvaged while kept.`;body.append(note);
  }
  }catch(error){packSectionFailed("Equipped gear",error)}
  if (packTab === "wayfarer") try{
  // Spells, disciplines and capstones live in one place: the Arcanum (release 109; tabbed in release 259; menus phase 4: the hub's
  // Arcanum tile, with a door from this row).
  const arcane=document.createElement('div');arcane.className='item';
  const sa=slotted(save,'a'),sb=slotted(save,'b'),pr=activePairing(save);
  arcane.textContent=`Slot ${slotLabel('a')}: ${sa?`${sa.symbol} ${sa.name}`:'empty'} · Slot ${slotLabel('b')}: ${sb?`${sb.symbol} ${sb.name}`:'empty'}${pr?` · Pairing: ${pr.name}`:''} · ${pointsFree(save)} constellation point${pointsFree(save)===1?'':'s'} free · Echoes ${notchesUsed(save.echoes?.equipped||[])}/${NOTCHES} notches`;
  { const text=document.createElement('p');text.textContent=arcane.textContent;arcane.replaceChildren(text,uiButton('Open Arcanum',()=>{menuSound('confirm');openArcanum()})); }
  body.append(arcane);
  }catch(error){packSectionFailed("Arcanum",error)}
  if (packTab === "supplies") try{
  // Menus phase 2: what you hold none of folds away under "Not carried" (its rows, buttons and recipes kept inside), so the
  // tab opens on what you carry. Restorative Draughts stay out: their row holds the Potion button's choice.
  const notCarried = document.createElement("details"), ncSum = document.createElement("summary"); notCarried.className = "not-carried"; notCarried.append(ncSum);
  const carriedOr = (n, row, keep = false) => ((Number(n) || 0) > 0 || keep ? body : notCarried).append(row);
  for (const [type, name, description] of [
    [
      "restorativeDraught",
      "Restorative Draught",
      "Heals 30 health; never consumed at full health.",
    ],
    ["highPotion", "High Potion", `Heals ${POTIONS.highPotion.heal} health. Brew one from ${POTIONS.highPotion.cost} Restorative Draughts.`], // release 339
    ["maxPotion", "Max Potion", `Heals you to full. Brew one from ${POTIONS.maxPotion.cost} Restorative Draughts.`],
    [
      "ironbarkTonic",
      "Ironbark Tonic",
      "Reduces incoming damage by 35% for 45 seconds.",
    ],
    [
      "lumenPhial",
      "Lumen Phial",
      "Empowers magic projectiles by 40% for 45 seconds.",
    ],
    ["clearrootAmpoule","Clearroot Ampoule","Immediately ends elite poison."],
    [STEGO_BAIT.item, STEGO_BAIT.name, `${STEGO_BAIT.text} Lasts ${STEGO.baitSeconds} s; the bait can be eaten. Bosses and finale beasts pay it no heed.`], // the Stego Bait (stego-bait.ts)
    [MITE.item, MITE.name, `${MITE.text} Up to ${MITE.live} out at once; each lives about ${Math.round(MITE.life / 60)} minutes and can be killed. Its bite and its ${CRIPPLE.name} grow with Finesse; ${CRIPPLE.name} stacks to ${CRIPPLE.stacks.ordinary} (fewer on elites and bosses). Set it on a preset (below) and press a slot set to Item.${miteRecipeOpen(save) ? ` Seal more here: ${MITE_RECIPE.cinderIron} cinder iron and ${MITE_RECIPE.lumenDust} lumen dust each.` : ""}`], // the Infector Mite (infector-mite.ts)
    [STRIDER_RIG.item, STRIDER_RIG.name, `${STRIDER_RIG.text} ${striderRiding(save) ? "You are riding it." : ""} Plating ${save.striderRig?.broken ? "broken: press it to rebuild" : `${Math.round(100 * (Number(save.striderRig?.plate ?? 1)))}%`} (it takes ${Math.round(STRIDER_RIG.plate.soak * 100)}% of the blows to you; rebuilt from ${STRIDER_RIG.plate.rebuild} cinder iron). Not spent: set it on a preset (below) and press a slot set to Item. Deep water puts you off it.${striderRecipeOpen(save) ? ` Sela's forge builds a spare: ${STRIDER_RECIPE.cinderIron} cinder iron.` : ""}`], // the Strider Rig (strider-rig.ts)
    [KI_BLAST_ITEM.item, KI_BLAST_ITEM.name, `${KI_BLAST_ITEM.text} One every ${KI_BLAST_ITEM.cooldown} s. Set it on a preset (below) and press a slot set to Item. Forge more at Sela's forge: ${KI_BLAST_ITEM.cost.lumenDust} lumen dust each.`], // the Ki Blast item (ki-blast.ts)
    ["hullShield","Hull Shield","Deploy aboard your skiff: the hull takes no damage for 3 minutes. The Shipwright sells them."],
    ["submersible","Submersible Frame",`${subGate(save).ok ? "" : subGate(save).why + " "}Fit it aboard your skiff and it becomes a silver submersible robot: ${BOAT.sub.hull} more hull, 5% less damage to you, Dodge dives under, and (from Infinite III, with the Void Walker and a Listener beaten) dive buoys take you down with no rig or lens. Used on land (from Infinite III, with the second Gate open) it becomes a robot you wear: plating, a guard, and Hold Jump to boost. It stays up until you stow it. Press the button again for Empowered mode: it burns 1 cinder iron every 20s for 25% more damage, a stronger guard and twice the boost; a third press stows it. Plating that gives out is re-forged from ${MECH_POWER.replate} cinder iron while you carry that much. From the fourth Gate it can be a drone instead, flying beside you with homing rockets, mending you on command or when you are low, and carrying you while you hold Jump. Another frame mends its plating. Forge one from ${BOAT.sub.cinderIron} cinder iron (you have ${save.materials?.cinderIron || 0}).`],
  ]) {
    if (type === STEGO_BAIT.item && !(save.consumables[type] > 0)) continue; // shown once one is carried
    if (type === STRIDER_RIG.item && !rigsKept(save) && !striderRecipeOpen(save)) continue; // shown once found
    if (type === MITE.item && !mitesCarried(save) && !miteRecipeOpen(save)) continue; // shown once one is carried or the recipe is known
    if (type === KI_BLAST_ITEM.item && !kiBlastsCarried(save) && !kiBlastOpen(save)) continue; // shown once one is carried or it is unlocked
    const row = document.createElement("div"),
      title = document.createElement("strong"),
      text = document.createElement("p");
    row.className = "item consumable";
    title.textContent = `${name} ×${save.consumables[type] || 0}`; if (ITEM_ICONS[type]) title.insertAdjacentHTML("afterbegin", `<span class="item-icon">${ITEM_ICONS[type]}</span>`); // release 293
    text.textContent = description;
    row.append(
      title,
      text,
      uiButton("Use", () => {
        game.useConsumable(type, performance.now());
        persist();
        openPack();
      }),
    );
    if (type === "submersible") { const forge = uiButton("Forge", () => { const r = forgeSubmersible(save); game.message = r.message; persist(); openPack("supplies"); }); if (!subGate(save).ok) { forge.disabled = true; forge.title = subGate(save).why; } row.append(forge);
      if (droneGate(save).ok) { const drone = save.mech?.mode === "drone", pick = uiButton(drone ? "Ashore: Drone" : "Ashore: Robot", () => { const r = setMechMode(save, drone ? "robot" : "drone"); game.message = r.message; persist(); openPack("supplies"); }); pick.title = "Choose what the frame calls up on land"; row.append(pick); } } // release 311; 315: unlocked by subGate; 321: robot or drone
    if (type === MITE.item && miteRecipeOpen(save)) { const seal = uiButton("Seal", () => { const r = craftInfectorMite(save); game.message = r.message; persist(); openPack("supplies"); }); const m = save.materials || {}; if ((Number(m.cinderIron) || 0) < MITE_RECIPE.cinderIron || (Number(m.lumenDust) || 0) < MITE_RECIPE.lumenDust || mitesCarried(save) >= MITE.cap) { seal.disabled = true; seal.title = `Needs ${MITE_RECIPE.cinderIron} cinder iron and ${MITE_RECIPE.lumenDust} lumen dust`; } row.append(seal); } // the Infector Mite's recipe (MITE_RECIPE)
    if (POTIONS[type]) { // release 339: brew the higher tiers; choose what the Potion button drinks
      if (POTIONS[type].cost) { const brew = uiButton("Brew", () => { const r = craftPotion(save, type); game.message = r.message; persist(); openPack("supplies"); }); if ((save.consumables.restorativeDraught || 0) < POTIONS[type].cost) { brew.disabled = true; brew.title = `Needs ${POTIONS[type].cost} Restorative Draughts`; } row.append(brew); }
    }
    if (type === "restorativeDraught") { // release 341: one toggle for the Potion button's tier; higher tiers brew themselves from draughts as needed
      const pick = document.createElement("div"); pick.className = "potion-tiers"; pick.append(el("small", "", "Potion button drinks:"));
      ["restorativeDraught", "highPotion", "maxPotion"].forEach((id, i) => { const b = uiButton(`${i + 1} · ${POTIONS[id].short}`, () => { const r = setPotionChoice(save, id); game.message = r.message; persist(); openPack("supplies"); }); if (potionChoice(save) === id) b.setAttribute("aria-current", "true"); pick.append(b); });
      pick.append(el("small", "", potionChoice(save) === "restorativeDraught" ? "" : `Brewed from draughts as you drink: ${potionsReady(save)} ready.`)); row.append(pick);
    }
    // Release 291: put the item on a preset (used by its slots set to Item; release 874: A, B or C).
    if (BUTTON_ITEMS.includes(type)) for (let i = 0; i < PRESETS; i++) { const pr = save.magicSkills.presets[i], b = uiButton(`Preset ${i + 1}`, () => { const r = assignPresetItem(save, i, type); game.message = r.message; persist(); openPack("supplies"); }); b.classList.add("preset-pick"); if (!SLOTS.some((q) => pr?.[q] === "item")) { /* release 309: any slot set to Item */ b.disabled = true; b.title = `Preset ${i + 1} has no slot set to Item (set slot A, B, C or D to Item in Arcanum → Spell slots).`; } else if (pr?.item === type) b.setAttribute("aria-current", "true"); row.append(b); }
    if (type === "submersible") row.append(el("small", "", " Or set a preset's utility button to Robot or Drone in Arcanum → Spell slots.")); // release 874
    carriedOr(save.consumables[type], row, type === "restorativeDraught");
  }
  { // Release 291 (Tim: "I don't see crossing sigils in the supplies menu anymore"): they are listed again.
    const row = document.createElement("div"), title = document.createElement("strong"), text = document.createElement("p");
    row.className = "item consumable"; title.textContent = `Crossing Sigil ×${save.consumables.crossingSigil || 0}`; text.textContent = "A sure way out of anywhere. Inside a dungeon, a labyrinth, the Deep, a building or the Pentagon it takes you out to the front door (a Pentagon's outer gate) and no farther, even from a boss fight. In the open world it takes you to the Wayglass you choose in the Atlas (none chosen: your active Wayglass), even from the Rite (that attempt is lost). It never reaches a Waystone.";
    // Release 449 (Tim: "Crossing sigil is still not something I can use"): Use opens the Atlas, ready to choose where it takes you.
    const use = uiButton("Use", () => { panel.close(); openSigilAtlas(); }); // CROSSING_SIGIL: anywhere
    use.disabled = !(save.consumables.crossingSigil > 0);
    row.append(title, text, use); carriedOr(save.consumables.crossingSigil, row);
    { // Tim, 2026-11-30: the Divine Viscera count, with where they come from and go (skylands.ts VISCERA_GUIDE)
      const vr = document.createElement("div"), vt = document.createElement("strong"), vp = document.createElement("p"); vr.className = "item consumable viscera";
      vt.textContent = `${VISCERA_GUIDE.title} ×${visceraHeld(save)}`; vp.textContent = visceraGuide(save); vr.append(vt, vp); carriedOr(visceraHeld(save), vr); }
    { const n = notCarried.childElementCount - 1; ncSum.textContent = `Not carried (${n})`; if (n) body.append(notCarried); }
    { // The Triceratops hatchling (hatchling.ts; Tim, 2026-11-19): his growth and which form a hold of Act calls.
      const h = ensureMounts(save).hatchling, hr = document.createElement("div"), ht = document.createElement("strong"), hp = document.createElement("p"); hr.className = "item consumable stable";
      if (!h.owned) { ht.textContent = "Triceratops hatchling"; hp.textContent = h.quest.state === "active" ? `${HATCHLING.quest.names.quest}: the pen is at ${h.quest.rx}, ${h.quest.ry} (marked on your Atlas). Drive off the pack and free him.` : explorationGateOpen(save, "companion:hatchling") ? "A sick mother Triceratops at your hometown's Beast Hotel needs help. Speak to her." : `In Exploration a mother Triceratops comes to your hometown's Beast Hotel at the ${APERTURE_BANDS[EXPLORATION.gates["companion:hatchling"].tier].name} band of the Aperture.`; hr.append(ht, hp); }
      else { const g2 = growthProgress(h), F = HATCHLING.forms[h.form]; ht.textContent = `Your Triceratops · ${F.name} form${h.out ? " · out" : ""}`;
        hp.textContent = `${g2.next ? `Growing: ${g2.have}/${g2.need} toward his ${HATCHLING.forms[g2.next].name.toLowerCase()} form (he grows from ${Math.round(HATCHLING.growth.share * 100)}% of the experience you earn from fights while he is out).` : "Fully grown."} Hold Act to call the chosen form, or send him to rest.`;
        hr.append(ht, hp); const line = document.createElement("div"); line.className = "stable-mount";
        for (const k of HATCHLING.formIds) { const F2 = HATCHLING.forms[k], b = uiButton(`${F2.name}${h.form === k ? " ✓" : ""}`, () => { const r = game.chooseHatchlingForm(k); game.message = r.message; persist(); openPack("supplies"); }); b.title = formUnlocked(h, k) ? F2.text : "Not grown yet"; b.disabled = !formUnlocked(h, k) || h.form === k; line.append(b); }
        hr.append(line); }
      body.append(hr); }
    if (save.relicHunt?.spider?.owned) { // The brass spider (relic-hunter.ts; Tim, 2026-12-09). Menus phase 3: its level, sense, gauge and the live lead moved to the Journal's Quests → Relic hunts; this row points there (its book and Talk stay below)
      const q = hunterProgress(save), sp = save.relicHunt.spider, rr = document.createElement("div"), rt = document.createElement("strong"), rp = document.createElement("p"); rr.className = "item consumable stable relic-hunter";
      rt.textContent = `${SPIDER_NAME} · level ${q.level}${sp.lock ? " · hunting" : ""}`; rp.textContent = "Its sense, its gauge and the live relic lead are under Journal → Quests → Relic hunts.";
      rr.append(rt, rp, ctl(uiButton("Relic hunts", () => { panel.close(); openJournal("relics"); }), "go")); body.append(rr); }
    if (save.relicHunt?.spider?.owned) body.append(momentsRow(save, { game, kinds: REGION_BANNER.kinds })); // the spider's shared-moments book and its Talk button (hunter-watch.ts)
    { // Release 748 (Tim, 2026-11-04): the stable, up to MOUNT_RIDE.cap caught beasts. Ride calls one beside you (as Act with nothing near does).
      const q = ensureMounts(save), sr = document.createElement("div"), stt = document.createElement("strong"), sp = document.createElement("p"); sr.className = "item consumable stable";
      const temporaryCount = q.stable.filter(m => !persistentMount(m)).length;
      stt.textContent = `Stable · ${temporaryCount} of ${MOUNT_RIDE.cap} temporary mounts`;
      sp.textContent = q.stable.length ? `Ride one in the open world: faster, longer jumps that carry over chasms, and your own attacks, spells and tools from its back. A temporary mount gives about ${Math.round(MOUNT_RIDE.seconds / 60)} minutes of riding or ${MOUNT_RIDE.sections} sections before leaving. A Triceratops stays unlocked and recovers at your hometown’s Beast Hotel. A ${MOUNT_RIDE.cap + 1}th catch lets the oldest go.` : "Empty. Close a pen on a hurt beast to catch it (the Questing Beast, the Psychic Crystal, the Void Walker, the Lightning Giant and the Nanobot Knight cannot be penned).";
      sr.append(stt, sp);
      for (const m of q.stable) { const line = document.createElement("div"), riding = q.riding === m.id; line.className = "stable-mount"; line.append(el("small", "", `${mountName(m)} · ${SADDLE_NAMES[MOUNT_BEASTS[m.beast]?.saddle] || "Saddled"} · ${mountLifeText(m)}${persistentMount(m) ? "" : " left"}${riding ? " · riding" : ""}`));
        const ride = uiButton(riding ? "Dismount" : "Ride", () => { const r = riding ? game.dismount() : game.summonMount(m.id); game.message = r.message; persist(); panel.close(); }); const blocked = !riding && (m.recovery ? "Recover this companion at the Beast Hotel." : game.mountBlock(m));
        if (blocked) { ride.disabled = true; ride.title = blocked; }
        const let_ = uiButton("Release", () => { game.releaseStabled(m.id); persist(); openPack("supplies"); }); line.append(ride); if (!persistentMount(m)) line.append(let_); sr.append(line); }
      body.append(sr); }
  }
  }catch(error){packSectionFailed("Consumables",error)}
  if (packTab === "gear") try{
  const inventoryHeading = document.createElement("h3");
  inventoryHeading.textContent = `Carried equipment (${save.inventory.length}/${EQUIPMENT_CAPACITY})`;
  { // Release 543 (sling.ts): up to ten pieces kept out of the pack, safe from selling and salvage.
    const sling = ensureSling(save), box = document.createElement("div"), h = document.createElement("h3"); h.textContent = `Sling (${sling.length}/${SLING.size})`; box.append(h);
    if (!sling.length) { const p = document.createElement("p"); p.className = "arc-hint"; p.textContent = "Keep up to ten pieces here, out of the pack: they take no pack space and can't be sold or salvaged. Use “To sling” on a piece below."; box.append(p); }
    sling.forEach((item, i) => { const row = document.createElement("div"); row.className = "item inventory-card"; const t = document.createElement("strong"); t.textContent = `${itemTier(item).toUpperCase()} · ${item.name} +${item.upgradeRank || 0} · ${item.slot}${item.masterwork ? " · masterwork" : ""}`;
      row.append(t, fixedWidth(ctl(uiButton("Equip", () => { equipSlung(i); openPack(); }), "go")), uiButton("To pack", () => { const r = fromSling(save, i, EQUIPMENT_CAPACITY); game.message = r.message; persist(); openPack(); })); box.append(row); });
    body.append(box); }
  body.append(inventoryHeading);
  const inventoryTools = document.createElement("div"),
    slotFilter = document.createElement("select"),
    tierFilter = document.createElement("select"),
    sortFilter = document.createElement("select"),
    makeOptions = (select, values, selected) => {
      select.replaceChildren(...values.map(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        option.selected = value === selected;
        return option;
      }));
    };
  inventoryTools.className = "inventory-tools";
  makeOptions(slotFilter, [["all","All gear"],["primary","Primary"],["secondary","Secondary"],["armor","Armor"],["charm","Charms"]], inventoryView.slot);
  makeOptions(tierFilter, [["all","All tiers"],...ITEM_TIERS.map((q) => [q, q.toUpperCase()])], inventoryView.tier);
  makeOptions(sortFilter, [["score","Best first"],["power","Power"],["name","Name"],["slot","Type"]], inventoryView.sort);
  slotFilter.onchange = () => { inventoryView.slot = slotFilter.value; openPack(); };
  tierFilter.onchange = () => { inventoryView.tier = tierFilter.value; openPack(); };
  sortFilter.onchange = () => { inventoryView.sort = sortFilter.value; openPack(); };
  inventoryTools.append(slotFilter, tierFilter, sortFilter);
  body.append(inventoryTools);
  // Release 469: Select all, tap a card to leave it out, then salvage the rest. The choice lasts while the Pack is open.
  gearPick = gearPick ? new Set([...gearPick].filter((q) => save.inventory.includes(q))) : null;
  const visibleItems = save.inventory.map((item, index) => ({ item, index }))
    .filter(({item}) => item && typeof item === "object") // release 151: a damaged entry must not hide the rest
    .filter(({item}) => inventoryView.slot === "all" || item.slot === inventoryView.slot)
    .filter(({item}) => inventoryView.tier === "all" || itemTier(item) === inventoryView.tier)
    .sort((a,b) => inventoryView.sort === "name" ? a.item.name.localeCompare(b.item.name)
      : inventoryView.sort === "slot" ? a.item.slot.localeCompare(b.item.slot) || itemScore(b.item)-itemScore(a.item)
      : inventoryView.sort === "power" ? b.item.power-a.item.power : itemScore(b.item)-itemScore(a.item));
  { const bar = document.createElement("div"); bar.className = "inventory-tools";
    if (!gearPick) bar.append(uiButton("Select all", () => { gearPick = new Set(visibleItems.map((q) => q.item)); openPack(); }));
    else { const n = gearPick.size, iron = [...gearPick].reduce((t, q) => t + (SMITHY.salvage.iron[itemTier(q)] ?? 1), 0) /* the same table salvage pays from */, go = uiButton(`Salvage selected (${n}) · ${salvageYieldText(save, iron)}`, () => { const r = salvageInventoryItems(save, [...gearPick]); gearPick = null; game.message = `Salvaged ${r.count} piece${r.count === 1 ? "" : "s"} for ${salvagePaidText(save, r)}.`; persist(); openPack(); }); go.disabled = !n; ctl(go, "danger"); /* 2026-11-18: in the chosen yield (smithy.ts SALVAGE_YIELD) */
      const tip = document.createElement("span"); tip.className = "options-note"; tip.textContent = "Tap a piece to leave it out (or put it back).";
      bar.append(go, uiButton("Select all", () => { gearPick = new Set(visibleItems.map((q) => q.item)); openPack(); }), uiButton("Cancel", () => { gearPick = null; openPack(); }), tip); }
    body.append(bar); }
  for (const { item, index: i } of visibleItems) {
    if (!["primary", "secondary", "armor", "charm"].includes(item.slot))
      continue;
    const row = document.createElement("div"),title=document.createElement("strong"),comparison=document.createElement("div");
    row.className = "item inventory-card";comparison.className="item-comparison";
    if (gearPick) { const on = gearPick.has(item); row.style.outline = on ? "2px solid #f0c070" : "1px dashed #4a4a44"; row.style.opacity = on ? "1" : ".6"; row.style.cursor = "pointer"; row.onclick = (ev) => { if (ev.target.closest("button")) return; if (gearPick.has(item)) gearPick.delete(item); else gearPick.add(item); openPack(); }; } // release 469
    title.textContent = `${itemTier(item).toUpperCase()} · ${item.name} · ${item.slot}`;
    compareChips(comparison,compareItemStats(item,save.equipment[item.slot]),true); // menus phase 2: only what differs from what you wear
    row.append( // menu phase 3: Salvage (danger) · To sling · Equip (advance), Equip at the thumb's edge
      title,
      comparison,
      ctl(uiButton("Salvage", () => {
        const paid = salvageInventoryItem(save, i);
        if (paid) game.message = `Salvaged ${paid.item.name} for ${salvagePaidText(save, paid)}.`; // 2026-11-18: the chosen yield
        persist();
        openPack();
      }), "danger"),
      uiButton("To sling", () => { const r = toSling(save, i); game.message = r.message; persist(); openPack(); }), // release 543
      fixedWidth(ctl(uiButton("Equip", () => {
        equipCarried(i); // the shared Equip (also the Wardrobe's quick swap)
        openPack();
      }), "go")),
    );
    body.append(row);
  }
  }catch(error){packSectionFailed("Carried equipment",error)}
  if (!panel.open) panel.showModal();
}
const CODEX = {
  creatures: {
    ashling:["Ashling","A scavenger shaped by furnace dust; closes carefully for a short strike."],glassMite:["Glass Mite","A low crystal feeder whose small frame hides a quick bite."],sparkWarden:["Spark Warden","A walking conductor that launches visible bolts across distance."],ashenHound:["Ashen Hound","A fast pack hunter following heat and fresh tracks."],veilMoth:["Veil Moth","A drifting predator that casts force from beyond sword reach."],rootBrute:["Root Brute","A slow, durable growth animated by buried machinery."],coilStalker:["Coil Stalker","A patient hybrid that pressures from the middle distance."],cinderWisp:["Cinder Wisp","A fragile ember-spirit dangerous while it remains at range."],voidSentinel:["Void Sentinel","A rare floating hunter whose independently curling appendages frame a long-range bolt."],hollowMarshal:["Hollow Marshal","A dungeon guardian carrying the authority of a dead crossing."],riftColossus:["Rift Colossus","A world-scale anomaly gathered into predatory mass."],mossGrazer:["Moss Grazer","A quiet corridor browser that grazes among ashwood growths."],lanternDoe:["Lantern Doe","A curious light-bearing animal that may follow a patient Wayfarer."],hushling:["Hushling","A shy violet presence that disappears when approached directly."],gateRevenant:["Gate Revenant","A relentless dungeon predator that follows through open gates. Rift-wraiths and rapid fire punish hesitation; shelter breaks its pursuit."]
  },
  places: {
    "terrain:ash":["Ash Verge","Dry chambers where furnace residue gathers."],"terrain:glass":["Glass Reach","Cold mineral corridors that hold light too long."],"terrain:ember":["Ember Vault","Heat-scarred rooms surrounding old power lines."],"dungeon:hollow":["Hollow Relay","Separated halls joined by a failing relay."],"dungeon:cistern":["Root-Sunk Cistern","A salvage vault overtaken by roots and standing water."],"dungeon:kiln":["Glass Kiln","A sentinel den built around heat and mechanical traps."],"settlement:glasshaven":["Glasshaven","A sparse settlement of traders and glassworkers."],"settlement:coilmarket":["Coilmarket","A waystation built around signal salvage."],"district:city":["Hollow Ward","An abandoned city block of enterable apartments and monster-haunted streets."],"district:arcology":["Lumen Arcology","Futuristic relay structures whose upper facades still carry stray current."],"district:cloister":["Thorn Cloister","An old shrine compound of courts, sanctums, and weathered ceremonial walls."]
  },
  features: {
    shrine:["Singing Array","A machine-shrine and intermediate rest point. Reaching it changes where death returns you, but does not unlock Atlas travel."],checkpoint:["Wayglass Beacon","An activated beacon permits Atlas fast travel and also becomes your active recovery point."],supplyCache:["Supply Cache","A one-use field cache containing a deterministic equipment or material drop."],ruinMarker:["Broken Observatory","A collapsed instrument still pointing beyond the visible corridor."],dungeon:["Buried Crossing","A sealed route into a self-contained dungeon. Named crossings such as Glass Kilns have their own traps, guardians, and rewards."],shack:["Wayfarer Shack","A roofed field shelter whose interior remains part of the overworld."],architecturalDistrict:["Architectural District","A rare overworld complex with enterable structures, streets, and its own unresolved history."],tree:["Ashwood Grove","Trees may be cut or ignited through Act."],rock:["Shiftstone","Boulders may be moved or broken with sufficient Might."],relayTerminal:["Crossing Terminal","A consequential relay interface."],"trap:fire":["Kiln Vent","Scorch marks warn of a directional fire trap."],"trap:spikes":["Crossing Spikes","Floor seams can reveal the trap before it rises."],vine:["Transit Vine","A living traversal line spanning an otherwise impassable gap."],bossCue:["Colossus Trace","A sign that something much larger inhabits the region."]
  }
};
// Dungeon Monster Pack bestiary records, generated from the shared attribute tables.
for(const id of PACK_KINDS){const d=MONSTER_PACK[id],attacks=[...d.attacks,...d.bossAttacks].map(a=>ATTACK_MODULES[a]?.name).filter(Boolean);CODEX.creatures[id]=[`${d.name} — ${d.epithet}`,`${d.lore} ${MOVEMENT_MODES[d.movement].name}; ${BRAINS[d.brain].name.toLowerCase()}. Abilities: ${attacks.join(', ')}. ${d.attacks.map(a=>ATTACK_MODULES[a]?.text).filter(Boolean).join(' ')}`]}
{const d=MONSTER_PACK.gloomvast;CODEX.creatures.gloomvast=[`${d.name} — ${d.epithet}`,d.lore]} // the Pentagon finale's haunt (haunts.ts GLOOM_FINALE): its lore only, sparse and uncertain
const STAT_GLOSSARY=[
  ["Power","An item's base strength. Primary-weapon Power contributes to melee damage; secondary-weapon Power contributes to projectile and spell damage; armor Power grants 2.5% resistance per point; charm Power grants 1% resistance per point."],
  ["Attack","A flat damage bonus supplied by an item affix. On a primary weapon it improves melee attacks; on a secondary weapon it improves projectiles and spells."],
  ["Reach","A percentage increase to both melee range and projectile travel distance. Reach does not enlarge explosions or spell areas."],
  ["Blast radius","The fixed area affected by a bomb or explosive projectile. It is determined by the weapon profile and is separate from Reach."],
  ["Spell radius","The fixed area affected by a spell pulse. Reach does not change it."],
  ["Weapon Sphere","A permanent forging material. Sela spends an increasing number to raise an equipped primary or secondary weapon by one bounded upgrade rank."],
  ["Armor Sphere","A permanent forging material. Sela spends an increasing number to raise equipped armor or a charm by one bounded upgrade rank."],
  ["Upgrade rank","A preserved +rank on one item. It raises Power without rerolling identity, tier, affixes, set membership, or special behavior."],
  ["Aperture band","Dormant, Stirring, Open, and Resonant thresholds unlock disciplines and add deterministic possibilities to future eligible encounters without scaling every creature."],
  ["Aerial Step","A short traversal discipline that permits movement across lethal water or pits. It cannot cross blocked walls or gates and returns the Wayfarer to stable ground if it expires over danger."],
  ["Might","Each rank adds 2 damage to the weapons and tools that scale with Might.","might"], // menus phase 2: the third field names the gear list shown behind a fold
  ["Focus","Each rank adds about 2.3 spell damage (spells hit for their base, the magic bonus and Focus, then a little more), 1 to magic shots, and 2 to blows of the weapons and tools that scale with Focus.","magic"],
  ["Finesse","The stamina stat. Each rank adds 3 maximum stamina and 2 damage to the weapons and tools that scale with it.","stamina"],
  ["Vigor","Each rank adds 8 maximum health."],
  ["Resolve","Each rank adds 2% damage resistance until resistance reaches 45%; past 45% each rank still adds, with diminishing returns toward the 75% cap."],
  ["Resistance","Reduces incoming damage. Armor, charms, Resolve, and Ward affixes add up in full to 45%; beyond that their total keeps raising it with diminishing returns, toward a hard cap of 75%."],
  ["Movement","A percentage increase to ordinary movement speed; it does not reduce stamina costs."],
];
const PLACE_LORE={
  "terrain:ash":"The Ash Verge is the Corridor after heat has departed: relay dust, exhausted furnaces, and paths repeatedly buried by their own residue. Its openness makes travel legible, but tracks remain visible to hunters.",
  "terrain:glass":"Glass Reaches formed where old transmission heat vitrified the Corridor walls. Light and motion persist in their mineral seams, causing signals to echo long after their senders have vanished.",
  "terrain:ember":"Ember Vaults surround dormant power lines that never cooled completely. Their warmth sustains unusual growth, wakes damaged machinery, and draws creatures that feed on residual current.",
  "dungeon:hollow":"The Hollow Relay was once a controlled transfer station between distant regions. Its missing operators left the route repeating incomplete commands, and each restored circuit risks teaching the wider Corridor how to find Ember Refuge.",
  "dungeon:cistern":"The Root-Sunk Cistern stored coolant and drinking water for a vanished settlement. Roots now brace its flooded chambers, conceal salvage vaults, and remember every vibration moving through the water.",
  "dungeon:kiln":"A Glass Kiln fused signal crystal, weapons, and architectural glass under sentinel supervision. Its mechanical wardens still treat living intruders as contaminated material to be sorted, burned, and recast.",
  "settlement:glasshaven":"Glasshaven survives by reading flaws in recovered signal glass. Its traders know that every polished lens can reveal a route—and that some routes look back.",
  "settlement:coilmarket":"Coilmarket is a temporary town that became permanent around piles of relay salvage. Its residents barter in repair, rumor, and the safe disposal of devices whose original purposes are better forgotten.",
  "district:city":"The Hollow Ward preserves the ordinary scale of lost Corridor life: apartments, markets, infirmaries, and civic halls. Its emptiness makes every intact room feel recently abandoned.",
  "district:arcology":"The Lumen Arcology concentrated housing, transit, and signal research into vertical relay blocks. Stray current still crosses its facades, and sealed laboratories continue experiments without witnesses.",
  "district:cloister":"The Thorn Cloister treated the Corridor as a sacred wound rather than a machine. Its courts and sanctums preserve rites meant to calm crossings, though many symbols now answer to something else."
};
function placeMark(id){const canvas=document.createElement("canvas"),context=canvas.getContext("2d"),kind=id.split(":")[0],h=hashSeed(id),colors={terrain:"#75928c",dungeon:"#d5a464",settlement:"#d8bd83",district:"#a98bd4"};canvas.width=canvas.height=64;canvas.className=`place-symbol place-${kind}`;canvas.setAttribute("role","img");canvas.setAttribute("aria-label",`${kind} place sigil`);context.translate(32,32);context.strokeStyle=colors[kind]||"#c8bda4";context.fillStyle=context.strokeStyle;context.lineWidth=4;context.beginPath();if(kind==="terrain"){for(let y=-12;y<=12;y+=12){context.moveTo(-20,y);context.quadraticCurveTo(-8+(h%7),y-8,2,y);context.quadraticCurveTo(12,y+8,20,y)}}else if(kind==="dungeon"){context.moveTo(-18,20);context.lineTo(-18,-4);context.quadraticCurveTo(0,-28,18,-4);context.lineTo(18,20);context.moveTo(-8,20);context.lineTo(-8,2);context.quadraticCurveTo(0,-9,8,2);context.lineTo(8,20)}else if(kind==="settlement"){context.moveTo(-23,2);context.lineTo(0,-18);context.lineTo(23,2);context.moveTo(-17,-1);context.lineTo(-17,20);context.lineTo(17,20);context.lineTo(17,-1);context.moveTo(0,-18);context.lineTo(0,20)}else{context.rect(-21,-21,17,17);context.rect(4,-21,17,17);context.rect(-21,4,17,17);context.rect(4,4,17,17)}context.stroke();return canvas}
function placeDetails(id,entry){const details=document.createElement("details"),summary=document.createElement("summary"),intro=document.createElement("p"),lore=document.createElement("p");details.className="place-details";summary.textContent=entry[0];intro.textContent=entry[1];lore.className="place-lore";lore.textContent=PLACE_LORE[id]||"This place has entered the Wayfarer's record, but its deeper relation to the Corridor remains unresolved.";details.append(summary,intro,lore);return details}
const FEATURE_LORE={
  shrine:"Singing Arrays translate old relay harmonics into memory and direction. Their field is stable enough to recover a fallen Wayfarer, but too local to carry a living traveler between sections.",
  checkpoint:"Wayglass uses paired signal glass to hold a route open across the Atlas. Activation records both the physical beacon and the Wayfarer's current recovery line.",
  supplyCache:"These sealed caches were distributed for maintenance crews who never returned. Their contents remain deterministic because each lock recognizes a single finder and then burns out.",
  ruinMarker:"Observatories and signal ruins do not transport travelers; they preserve intent. Inspecting one may expose a coordinate, story fact, or unresolved lead.",
  dungeon:"A buried Crossing is a bounded route folded away from the overworld. Its internal state persists independently until the Wayfarer resolves or abandons it.",
  shack:"Field shelters belong to the overworld rather than a separate instance. Their occupants can leave, pursue, trade, hide, or turn the structure into an ambush.",
  architecturalDistrict:"Districts preserve several enterable buildings and streets in one section. Their scale supports local histories, residents, merchants, and enemies beyond the roadside shelter system.",
  tree:"Ashwood stores heat and can alter traversal when cut near a bank. Some growths hide paths; others become crossings.",
  rock:"Shiftstone is dense relay aggregate. Sufficient force can move or break it, permanently changing the section.",
  relayTerminal:"A Crossing Terminal changes persistent story state. Its choices are consequential and cannot always be reversed.",
  relayNode:"A Dormant Relay sits in some crossings, held by the crossing's guardian. Restore or sever it to hear the next fragment of the far transmission. Five answered relays wake the buried network.",
  "trap:fire":"Kiln Vents announce a directional burn before ignition. Their scorch geometry is the warning and the damage boundary.",
  "trap:spikes":"Crossing Spikes hide below visible floor seams. Timing, jumping, and careful movement matter more than raw defense.",
  vine:"Transit Vines are living lines across otherwise impassable gaps. Traversal commits the Wayfarer until the crossing completes.",
  bossCue:"A Colossus Trace is evidence of an exceptional creature rather than the creature itself. Its presence marks a section where preparation or retreat is warranted."
};
const FEATURE_VISUAL={tree:"A branching ashwood silhouette rooted directly in the floor.",rock:"A low faceted boulder with an angular mineral outline.",relayTerminal:"A narrow console with a bright central command line.","trap:fire":"A vent grate marked by warm orange slits and old scorch lines.","trap:spikes":"A row of triangular floor seams; the points rise from those exact lines.",vine:"A curved living cable spanning a visible gap.",bossCue:"A large red triangular trace and disturbed ground marking a threat far larger than an ordinary creature."};
function featureMark(id){if(ATLAS_SYMBOLS.some(q=>q.kind===id))return atlasMark(id);const canvas=document.createElement("canvas"),context=canvas.getContext("2d");canvas.width=canvas.height=64;canvas.className="place-symbol feature-symbol";canvas.setAttribute("role","img");canvas.setAttribute("aria-label",FEATURE_VISUAL[id]||`${id} field silhouette`);context.translate(32,32);context.strokeStyle=id==="bossCue"?"#d16b62":id.startsWith("trap:")?"#df9a61":"#9fc1ae";context.fillStyle=context.strokeStyle;context.lineWidth=4;context.beginPath();
  if(id==="tree"){context.moveTo(0,24);context.lineTo(0,-20);context.moveTo(0,-9);context.lineTo(-17,-22);context.moveTo(0,-3);context.lineTo(18,-17);context.moveTo(0,8);context.lineTo(-13,0)}
  else if(id==="rock"){context.moveTo(-23,12);context.lineTo(-14,-13);context.lineTo(5,-22);context.lineTo(23,-3);context.lineTo(17,18);context.lineTo(-12,21);context.closePath();context.moveTo(-14,-13);context.lineTo(4,4);context.lineTo(23,-3)}
  else if(id==="relayTerminal"){context.rect(-16,-24,32,48);context.moveTo(-9,-11);context.lineTo(9,-11);context.moveTo(-9,0);context.lineTo(9,0);context.moveTo(-9,11);context.lineTo(2,11)}
  else if(id==="trap:fire"){context.rect(-22,8,44,13);for(let x=-15;x<=15;x+=10){context.moveTo(x,8);context.quadraticCurveTo(x-8,-5,x,-22);context.quadraticCurveTo(x+8,-6,x,8)}}
  else if(id==="trap:spikes"){for(let x=-24;x<24;x+=12){context.moveTo(x,19);context.lineTo(x+6,-19);context.lineTo(x+12,19)}}
  else if(id==="vine"){context.moveTo(-25,18);context.bezierCurveTo(-12,-27,8,28,25,-18);context.moveTo(-9,-9);context.lineTo(-18,-18);context.moveTo(10,8);context.lineTo(19,17)}
  else if(id==="bossCue"){context.moveTo(-24,21);context.lineTo(0,-26);context.lineTo(24,21);context.closePath();context.moveTo(-7,8);context.lineTo(0,-8);context.lineTo(7,8)}
  else{context.arc(0,0,21,0,7)}context.stroke();return canvas}
function featureDetails(id,entry){const details=document.createElement("details"),summary=document.createElement("summary"),functionText=document.createElement("p"),visual=document.createElement("p"),lore=document.createElement("p");details.className="place-details feature-details";summary.textContent=entry[0];functionText.textContent="FIELD FUNCTION — "+entry[1];visual.textContent="VISUAL CUE — "+(FEATURE_VISUAL[id]||"Its Atlas symbol and field silhouette are shown at left.");lore.className="place-lore";lore.textContent="CORRIDOR RECORD — "+(FEATURE_LORE[id]||"Its deeper purpose has not yet been recovered.");details.append(summary,functionText,visual,lore);return details}
const CREATURE_PORTRAITS={ashling:[0,0],glassMite:[1,0],sparkWarden:[2,0],coilStalker:[3,0],veilMoth:[0,1],rootBrute:[1,1],cinderWisp:[2,1],voidSentinel:[3,1],riftColossus:[3,1],ashenHound:[0,0],hollowMarshal:[2,0],mossGrazer:[1,1],lanternDoe:[0,0],hushling:[0,1],gateRevenant:[3,1]};
// Surface sea creatures (water world W3).
Object.assign(CODEX.creatures,{lanceeel:['Lanceeel — the wake that lunges','Hides below the surface, shows a pale wake line, then charges straight along it and dives. Step off the line.'],ringcoil:['Ringcoil Serpent — the closing circle','Circles a swimmer or skiff, tightening until it bites. Strike it and the coil is thrown wide.'],sinewake:['Sinewake Serpent — the weaving body','Weaves toward its prey in an S, a long segmented body trailing; bites, then backs off.'],breachfin:['Breachfin — the falling fin','Marks a dark landing shadow, leaps from the water in an arc and crashes down. It can only be struck in the air.'],mireLeech:['Mire Leech — the bog nip','Hops through fen water and nips at anything that wades.'],bogLurker:['Bog Lurker — the drowned ambush','Waits unseen in the mire. Bubbles rise, then it bites and drags its prey a step closer.']});
// Grotto beasts (water world W6).
Object.assign(CODEX.creatures,{grottoEel:['Grotto Eel — the cave lance','Hides in the grotto, shows a pale wake, then charges straight along it.'],angler:['Lantern Angler — the false light','Its glowing lure hangs in the dark even while it hides. Come close and it bites and drags you in.'],abyssalBeast:['Abyssal Beast — the weaving bulk','A heavy grotto predator that weaves toward divers and bites hard.'],elderWyrm:['Elder Wyrm — the coil in the deep','Guards the sunken cache in every grotto. Its long body weaves toward you; then it marks a line and lunges along it.']});
// Leviathans (water world W4).
Object.assign(CODEX.creatures,{greywhale:['Greywhale — the calm giant','Drifts through deep water and harms no one — until struck. Then it sounds beneath you, its vast shadow spreads, and it breaches.'],tyrantMosasaur:['Tyrant Mosasaur — the shadow that hunts','A sea-lizard as long as a boat: a pointed snout, jaws full of teeth, a heavy body rowed by four flippers and driven by a shark-like tail. It stalks below with only its shadow showing, locks on and lunges across the surface with its jaws open. After a lunge it lies exposed.'],undertowLeviathan:['Undertow Leviathan — the long pull of the deep','A long, segmented thing of the open ocean. Like the Mosasaur it hunts from below, locks on and lunges across the surface, then lies exposed for a moment.'],reefKraken:['Reef Kraken — the rising limbs','Marks rings in the water around its prey, and tentacles burst up through them. Each limb can be cut down.'],abyssalKraken:['Abyssal Kraken — the drowning grip','Marks its prey, then seizes and drags it toward its maw. Heavy blows break the grip.'],stormkraken:['Stormkraken — the ink in the dark','Raises a tentacle at a time and clouds the sea with ink, hiding everything beyond arm\'s reach.']});
Object.assign(CODEX.creatures,{vesperwing:['Vesperwing — The Ashen Meridian','A winged elite that dives and casts from range. Its additional aspects are fixed by the encounter seed.'],gravitantBell:['Gravitant Bell — The Weight Below','A hovering elite whose readable gravity field pulls loose bodies inward before a radial strike.'],mireApostle:['Mire Apostle — Saint of the Low Water','A plated ooze beast that leaves bounded venom pools and carries Clearroot in its drowned shell.'],knifeChoir:['Choir of Knives — The Divided Cantor','A segmented summoner whose orbiting shard-creatures are capped and yield no rewards.']});
for(const id of ROOF_KINDS){const d=MONSTER_PACK[id];CODEX.creatures[id]=[`${d.name} — ${d.epithet}`,`${d.lore} ${d.attacks.map(a=>ATTACK_MODULES[a]?.text).filter(Boolean).join(' ')} ${ROOF_DWELLERS.codex}`]} // the Pentagon roofs' dwellers (roof-dwellers.ts)
for(const[id,line]of Object.entries(PENTAGON_LORE.vent))if(CODEX.creatures[id])CODEX.creatures[id]=[CODEX.creatures[id][0],`${CODEX.creatures[id][1]} ${line}`]; // vent-life of the keeps and Pentagons (narrative bible, section 1)
const ELITE_PORTRAITS={vesperwing:[0,0],gravitantBell:[1,0],mireApostle:[2,0],knifeChoir:[3,0]};
function trailMark(kind){const canvas=document.createElement("canvas"),signal={ring:"beacon",chevron:"crossing",triangle:"danger",spiral:"event",pentagon:"pentagon"}[kind];canvas.width=canvas.height=96;const ctx=canvas.getContext("2d");canvas.className=`trail-symbol ${kind}`;canvas.setAttribute("role","img");canvas.setAttribute("aria-label",`${signal} floor mark pointing right`);if(ctx){ctx.translate(48,48);if(kind==="pentagon"){ctx.translate(-18,0);drawPentagonSigilIcon(ctx,82)}else drawWaymarkIcon(ctx,signal,82)}return canvas} // waymark guides: the Pentagon sigil drawn as on the ground, at the same tile size
const TRAIT_MARKS={plated:["◆","armor"],feral:["▲","damage"],swift:["»","speed"],vital:["●","vitality"],keen:["✦","precision"],farcasting:["⌁","range"],orbital:["◎","orbit"]};
function traitBadge(id){const meta=CREATURE_TRAITS[id]||{name:id,text:"Unknown trait."},mark=TRAIT_MARKS[id]||["·","unknown"],badge=document.createElement("span");badge.className=`trait-badge trait-${id}`;badge.textContent=`${mark[0]} ${meta.name}`;badge.title=`${mark[1]} — ${meta.text}`;return badge}
function openCreatureViewer(id,name,coords,elite){const dialog=$("#creatureViewer"),canvas=$("#creatureViewerCanvas"),context=canvas.getContext("2d"),image=new Image(),[column,row]=coords;$("#creatureViewerTitle").textContent=name;context.clearRect(0,0,canvas.width,canvas.height);image.onload=()=>{const columns=4,rows=2/* menus phase 5: the elites' atlas fills only its top row of square cells */,sw=image.naturalWidth/columns,sh=image.naturalHeight/rows,side=Math.min(sw,sh),sx=column*sw+(sw-side)/2,sy=row*sh+(sh-side)/2;context.imageSmoothingEnabled=false;context.clearRect(0,0,canvas.width,canvas.height);context.drawImage(image,sx,sy,side,side,0,0,canvas.width,canvas.height)};image.src=elite?"./assets/elite-bestiary-atlas-v1-wide.png":"./assets/bestiary-atlas-v1.png";if(!dialog.open)dialog.showModal()}
function creatureVariants(kind,baseName){const variants=Object.values(save.codex?.variants||{}).filter(v=>v.kind===kind&&v.traits?.length),details=document.createElement("details"),summary=document.createElement("summary"),list=document.createElement("div");details.className="creature-details";summary.textContent=baseName;list.className="variant-list";for(const variant of variants){const row=document.createElement("div"),name=document.createElement("strong"),badges=document.createElement("div");row.className="variant-entry";name.textContent=variant.traits.map(t=>CREATURE_TRAITS[t]?.name||t).join(" ")+" "+baseName;badges.className="trait-badges";for(const trait of variant.traits)badges.append(traitBadge(trait));row.append(name,badges);list.append(row)}if(!variants.length){const empty=document.createElement("p");empty.textContent="No variants of this creature have been recorded yet.";list.append(empty)}details.append(summary,list);return details}
// ---------------------------------------------------------------- menus phase 5: World and its Bestiary (Tim, 2026-12-17; atlas-view.ts WORLD_PAGE, BESTIARY)
// The Journal panel only hosts now: the Quests page (its own section, menus phase 3) and World's pages (the Bestiary, Regions &
// places, the Chronicle, Lore and the Map key). The Atlas is World's first sub-tab, in its own panel; one sideways row of sub-tabs
// (worldTabBar) runs across both, so the same row is in the Atlas and on every page. Every old Journal id still routes
// (questModeOf, worldModeOf): "creatures" is the Bestiary, "places" and "features" Regions & places, "rules" and "glossary" the
// Map key, "tome", "taught" and "howto:<id>" Lore. Each page is built only when it opens, never per frame.
function worldTabBar(current){
  const nav=document.createElement("nav");nav.className="codex-tabs world-tabs section-tabs";nav.setAttribute("aria-label","World");
  for(const[id,label]of WORLD_PAGE.tabs){const b=uiButton(label,()=>openWorld(id));if(id===current)b.setAttribute("aria-current","page");nav.append(b)}
  tabRowHints(nav);return nav;
}
// World from the hub opens its last sub-tab on this device (the Atlas the first time); the HUD's Map always opens the Atlas.
function openWorld(sub){const tab=worldTabPick(sub,menuTabs.world);return tab==="atlas"?openMap():openJournal(`world:${tab}`)}
function openJournal(mode = "chronicle") {
  closeViewLookSet(game, false, true); // a menu ends Look mode
  if(typeof mode!=="string")mode="chronicle";
  const quest=questModeOf(mode),world=quest?null:(worldModeOf(mode)||{sub:"chronicle"}); // menus phase 3: the Quests page; phase 5: World's pages
  if(world?.sub==="atlas")return openMap();
  pauseForOverlay();
  if (pausePanel.open) pausePanel.close();
  if (atlas.open) atlas.close(); // the World row moves between the Atlas and these pages
  bestiaryObserver?.disconnect(); // the last Bestiary list's lazy portraits
  const out = $("#journalBody");
  out.replaceChildren();
  const section=journalSection(mode),head=$("#journal > .section-head");journalMode=mode;
  if(quest){markSection(journal,section,"quests");fillSectionHead(head,section,"");renderQuests(out,quest);if(!journal.open)journal.showModal();return}
  const sub=world.sub,label=WORLD_PAGE.tabs.find(([id])=>id===sub)?.[1]||"";
  markSection(journal,section,world.creature?"bestiary-page":world.view?`lore-${world.view}`:sub);rememberMenuTab("world",sub); // menus phase 4: the section and its tab, kept on this device
  fillSectionHead(head,section,label);
  out.append(worldTabBar(sub)); // one sideways row, the open sub-tab in view
  if(sub==="bestiary"){if(world.creature)renderCreaturePage(out,world.creature);else renderBestiary(out)}
  else if(sub==="regions")renderRegions(out);
  else if(sub==="key")renderMapKey(out);
  else if(sub==="lore"){if(world.view==="taught")renderTaught(out);else if(world.view==="howto")renderHowTo(out,world.howto);else renderLore(out)} // Phase 4: an ability's how-to page, under Lore as the Tome's compendium
  else renderChronicle(out);
  if(!journal.open)journal.showModal();
  if(world.focus)requestAnimationFrame(()=>{const t=out.querySelector(`[data-focus="${world.focus}"]`);if(t&&journal.open)journal.scrollTop+=t.getBoundingClientRect().top-journal.getBoundingClientRect().top-120});
}
// The Chronicle: the journey in plain sentences (menus phase 2), the journal's entries, and the scenes witnessed, to replay.
function renderChronicle(out){
  for (const line of chronicleLines(save)) { const p = document.createElement("p"); p.className = "chronicle-line"; p.textContent = line; out.append(p); } // menus phase 2: plain sentences, no ids or counters (interactions.ts chronicleLines); Tim (2026-11-20): no standing or reputation to report
  const entries = journalDisplayEntries(save, save.narrative.journal.filter((j) => !retiredJournalEntry(j))); // Tim (2026-11-20): the old harm entries stay in the save, unshown; 2026-11-25: cleared crossings without a relay fold into one line (interactions.ts JOURNAL_CROSSINGS)
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.textContent = "No discoveries recorded yet.";
    out.append(empty);
  } else
    for (const entry of entries) {
      const article = document.createElement("article"),
        title = document.createElement("h3"),
        text = document.createElement("p");
      article.className = "item";
      title.textContent = `${String(entry.title || "Discovery")}${entry.category?` · ${String(entry.category).replaceAll("-"," ")}`:""}`;
      text.textContent = String(entry.text || "");
      article.append(title, text);
      out.append(article);
    }
  const witnessed=replayableScenes(save);if(witnessed.length){const heading=document.createElement("h3");heading.textContent="Witnessed scenes";out.append(heading);for(const scene of witnessed){const button=uiButton(`Replay · ${storyMenuTitle(scene.id)}`,()=>{journal.close();startScene(scene.id,{replay:true})});button.className="journal-replay";out.append(button)}}
}
// The records the Journal kept as cards: the map's symbols and controls, the Glossary, people and places, encountered features.
function renderCodexCards(out,mode){
    const entries=mode==="glossary"?STAT_GLOSSARY.map((entry,i)=>[`term-${i}`,entry]):mode==="rules"?[
      ["ring",["Open ring — Wayglass","Cyan marks lead toward an activated recovery point and Atlas destination. The open side of the ring faces the route."]],
      ["chevron",["Open chevron — Skyway","Amber marks lead toward a skyway: floating discs that climb to a door in the open air, the crossing into the Skylands. Follow them and you reach one, often some eight to ten sections on. The vertex where the two lines meet points toward the crossing."]],
      ["triangle",["Hollow triangle — World boss","Red marks lead toward a world boss: ground a world beast you have woken will claim when you arrive, or one that already holds its ground; before any has woken, the nearest crossing you have not entered. The corner filled with a red wedge faces the route."]],
      ["spiral",["Open spiral — Watcher's Shrine","Violet marks lead toward a Watcher's Shrine, the pristine tomb that folds the Corridor and carries you somewhere else. The open end of the spiral faces the route."]],
      ["pentagon",["Five-sided sigil — Pentagon","Gold sigils cut into the ground point toward a Pentagon not yet complete. The long point is the way; read one to learn how far."]],
      ["guidance-arrow",["Violet compass arrow — Guidance","Points at the one target you chose: a quest or hunt you accepted, a quest you pointed it at in Quests, an objective you tapped to, or a marker you chose in the compass's list (hold the compass). Nothing else moves it. When that target is finished or gone the compass has no needle until you choose again."]],
      ["manual-arrow",["Cyan compass arrow — Door point","In a dungeon, points at the door you numbered on its Map; tap the compass to switch between them. Your waypoint and marks on the Atlas only get a needle when you choose one in the compass's list."]],
      ...ATLAS_SYMBOLS.map(symbol=>[`atlas-${symbol.kind}`,[symbol.label,symbol.description]]),
      ["atlas",["Atlas controls","Drag with one finger to pan (Pan shows arrow buttons too). Pinch with two fingers, use the mouse wheel or +/− to zoom; double-tap a section to zoom in on it. Zoomed far out, the Atlas becomes a world view of everything you have explored, with the regions you have heard tinted and named. World shows all of it; Go to… jumps to a region, or to a town, district or Wayglass inside it. Tap a section with a Wayglass to choose it for travel. Tap an explored section to select it, then use Set waypoint to mark it; hold the compass and choose it to have the compass point there."]],
      ["travel",["Travel","Activate Wayglass beacons to travel to them from the Atlas. Dungeon travel remains sealed without a Crossing Sigil."]],
      ["combat",["Combat","Red or violet telegraphs show the exact threatened area. Dodge spends stamina; jumping avoids grounded impacts."]],
      ["aperture",["Aperture","Exploration, discoveries, and significant enemies raise Aperture, revealing hidden layers of known places."]],
      ["viscera",[VISCERA_GUIDE.title,visceraGuide(save)]] // 2026-11-30: where Divine Viscera come from and go
    ]:mode==="places"?[
      ...Object.entries(CODEX.places).filter(([id])=>save.codex?.places?.[id]),
      ...Object.entries(save.codex?.peoplePlaces||{}).map(([id,q])=>[`${q.type||"place"}:${id}`,[q.name||id,`${q.role?q.role+" · ":""}${q.summary||"A discovered Corridor record."} ${(q.facts||[]).join(" ")}${q.crossRefs?.length?` Related: ${q.crossRefs.join(", ")}.`:""}${q.outcome?` Status: ${q.outcome}.`:""}`]])
    ]:Object.entries(CODEX[mode]).filter(([id])=>save.codex?.[mode]?.[id]);
    const heading=document.createElement("h3"),scope=document.createElement("p");heading.dataset.focus={rules:"rules",glossary:"glossary",places:"people",features:"features"}[mode]||mode;heading.textContent=mode==="rules"?"Map symbols and controls":mode==="features"?"Encountered features":mode==="glossary"?"Glossary · Combat and equipment terms":"People & places";scope.textContent=mode==="rules"?"A universal reference for reading the Atlas, floor marks, and controls. Encounter-specific history belongs under Features (Regions & places).":mode==="features"?"Objects recorded through exploration. Open a feature for its field function and its place in the Corridor.":"";out.append(heading);if(scope.textContent)out.append(scope);
    if(!entries.length){const empty=document.createElement("p");empty.textContent="No entries recorded yet. Encounter them in the world to unlock this section.";out.append(empty);}
    for(const [id,entry] of entries){
      const article=document.createElement("article"),title=document.createElement("h3"),text=document.createElement("p");article.className="item codex-card";title.textContent=entry[0];text.textContent=entry[1];
      if(mode==="rules"&&["ring","chevron","triangle","spiral","pentagon"].includes(id)){const badge=document.createElement("span");badge.className="symbol-badge";badge.append(trailMark(id));article.classList.add("symbol-card");article.prepend(badge)}
      else if(mode==="rules"&&id.startsWith("atlas-")){const badge=document.createElement("span");badge.className="symbol-badge";badge.append(atlasMark(id.slice(6)));article.classList.add("symbol-card");article.prepend(badge)}
      if(mode==="places"){article.classList.add("place-card");article.prepend(placeMark(id));article.append(placeDetails(id,entry))}
      else if(mode==="features"){article.classList.add("place-card","feature-card");article.prepend(featureMark(id));article.append(featureDetails(id,entry))}
      else article.append(title,text);
      if(mode==="glossary"&&entry[2]){const gear=scaledGearNames(entry[2]);if(gear.length)article.append(infoFold(`${gear.length} weapons and tools scale with ${entry[0]}`,[gear.join(", ")+"."]))} // menus phase 2
      out.append(article);
    }
}
// The Map key: the symbols and controls, then the Glossary (a jump button at the top goes straight to it).
function renderMapKey(out){
  const jump=uiButton("Glossary ›",()=>{const g=out.querySelector('[data-focus="glossary"]');if(g)journal.scrollTop+=g.getBoundingClientRect().top-journal.getBoundingClientRect().top-120});jump.className="key-jump";
  out.append(jump);renderCodexCards(out,"rules");renderCodexCards(out,"glossary");
}
// Regions & places: each region heard (and "Elsewhere"), its sections and places, with Show on the Atlas; then the people and
// places met and the features encountered (the Journal's two old tabs). A region's places are listed only when its fold opens.
function renderRegions(out){
  const h=document.createElement("h3");h.textContent="Regions";h.dataset.focus="regions";out.append(h);
  const groups=atlasPlaces(save);
  if(!groups.length){const p=document.createElement("p");p.textContent="Nothing explored yet.";out.append(p)}
  for(const g of groups){
    const card=document.createElement("article"),name=document.createElement("strong"),line=document.createElement("p");card.className="item region-card";name.textContent=g.name;line.className="region-line";
    line.textContent=`${g.sections.length.toLocaleString("en-US")} section${g.sections.length===1?"":"s"} · ${g.places.length} place${g.places.length===1?"":"s"}`;
    const show=uiButton("Show on the Atlas",()=>{openMap();fitAtlas(g.bounds)});show.classList.add("ctl-fixed");card.append(name,line,show);
    if(g.places.length){const d=document.createElement("details"),s=document.createElement("summary");d.className="region-places";s.textContent=`Places (${g.places.length})`;d.append(s);
      d.addEventListener("toggle",()=>{if(!d.open||d.dataset.built)return;d.dataset.built="1";for(const p of g.places){const row=document.createElement("div"),t=document.createElement("span");row.className="region-place";t.textContent=`${p.name} · ${p.rx}, ${p.ry}`;const go=uiButton("Show",()=>{openMap();mapView.x=p.rx;mapView.y=p.ry;mapView.zoom=ATLAS_ZOOM.placeZoom;mapView.chosen=true;showMapDetail(p.rx,p.ry);drawMap()});go.setAttribute("aria-label",`Show ${p.name} on the Atlas`);row.append(t,go);d.append(row)}});
      card.append(d)}
    out.append(card);
  }
  renderCodexCards(out,"places");renderCodexCards(out,"features");
}
// Lore: the Reciter's Tome (its books, "What the Corridor Taught You" and the how-to pages under it, the Glimpses seen), then the
// Scene Theatre, which replays the scenes this journey has witnessed (it moved here from Options → System).
function renderLore(out){
  renderTome(out);
    // 2026-12-08: the Scene Theatre plays a witnessed scene full-screen. Nothing is recorded. Menus phase 5: witnessed story scenes only.
    const theatreList=document.createElement("div"),shown=witnessedTheatreEntries({stories:replayableScenes(save).map((q)=>q.id),sequences:[]});theatreList.className="settings-grid";for(const entry of shown)theatreList.append(uiButton(entry.title,()=>playTheatre(entry)));if(!shown.length)theatreList.append(Object.assign(document.createElement("small"),{textContent:"Nothing witnessed yet. Scenes you see on your journey appear here."}));
    const tRow=document.createElement("section"),tText=document.createElement("span");tRow.className="library-book theatre-row";tRow.id="sceneTheatreRow";tRow.dataset.focus="theatre";tText.innerHTML="<strong>Scene Theatre</strong><br><small>Play again the scenes you have witnessed. Tap to skip ahead or close. Nothing is recorded.</small>";tRow.append(tText,theatreList);out.append(tRow);
}
// ---------------------------------------------------------------- the Bestiary (menus phase 5; atlas-view.ts BESTIARY)
// Rows are built when the page opens; a chip or the search only hides and shows them. Each row's portrait is painted once, as it
// scrolls into view (an IntersectionObserver, disconnected when the page changes), into its own canvas: the creature drawn as the
// field draws it, on one shared scratch canvas, then cropped to the creature itself (portraitCrop) and fitted. Nothing runs per frame.
const bestiaryView={chip:"all",query:"",scroll:0}; // the Bestiary's filter, search and place for the session (never the save)
let bestiaryObserver=null,portraitScratch=null;
function bestiaryRecords(){
  const rows=[],met=save.codex?.creatures||{};
  for(const[id,entry]of Object.entries(CODEX.creatures))if(met[id])rows.push(bestiaryRow(save,id,entry,{pack:MONSTER_PACK[id]||null,echo:ECHOES[id]||null}));
  for(const[id,q]of Object.entries(save.codex?.foundry||{}))rows.push(bestiaryRow(save,`foundry:${id}`,[q.name||"Unclassified creature",`${q.role||"unknown"} · observed modules: ${(q.modules||[]).join(", ")}${q.defeated?" · defeated":" · unresolved"}`],{defeated:!!q.defeated,family:"foundry"}));
  return rows;
}
// One creature into `canvas`, `css` px square at the screen's pixel ratio, cropped to the creature (a figure drawn too large for the
// scratch canvas is drawn again smaller); a kind with no drawing of its own gets a drawn ring and its initial.
// The kinds a field painting shows (bestiary-atlas-v1.png and the elites' atlas) wear that painting instead; a cell the old
// Creatures page lent to other kinds (CREATURE_PORTRAITS) stays its owner's, so they are drawn as the field draws them.
const FIELD_PAINTED=new Set(["ashling","glassMite","sparkWarden","coilStalker","veilMoth","rootBrute","cinderWisp","voidSentinel","vesperwing","gravitantBell","mireApostle","knifeChoir"]),fieldPaintings={};
function paintFieldPainting(canvas,c,id,side){
  const elite=!!ELITE_PORTRAITS[id],[col,row]=elite?ELITE_PORTRAITS[id]:CREATURE_PORTRAITS[id],src=elite?"./assets/elite-bestiary-atlas-v1-wide.png":"./assets/bestiary-atlas-v1.png";
  const img=fieldPaintings[src]||=Object.assign(new Image(),{src}); // two images, loaded once
  const draw=()=>{const sw=img.naturalWidth/4,sh=img.naturalHeight/2,cut=Math.min(sw,sh);/* both atlases are 4 square cells a row (the elites' fill the top row) */c.imageSmoothingEnabled=true;c.clearRect(0,0,side,side);c.drawImage(img,col*sw+(sw-cut)/2,row*sh+(sh-cut)/2,cut,cut,0,0,side,side)};
  if(img.complete&&img.naturalWidth)draw();else img.addEventListener("load",draw,{once:true});canvas.dataset.drawn="painting";
}
function paintCreaturePortrait(canvas,id,css,name=""){
  const dpr=Math.min(3,globalThis.devicePixelRatio||1),side=Math.max(1,Math.round(css*dpr));canvas.width=canvas.height=side;
  const c=canvas.getContext("2d");if(!c)return;c.clearRect(0,0,side,side);
  if(FIELD_PAINTED.has(id))return paintFieldPainting(canvas,c,id,side);
  const S=384;portraitScratch||=Object.assign(document.createElement("canvas"),{width:S,height:S});
  const x=portraitScratch.getContext("2d",{willReadFrequently:true});let crop=null;
  if(x&&!id.startsWith("foundry:"))for(const tiles of [6,12,24]){
    const tile=S/tiles;x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.clearRect(0,0,S,S);x.imageSmoothingEnabled=false;
    let drew=false;try{drew=drawCreatureFigure(x,id,S/2/tile-.5,S*.6/tile-.82,tile,1200)||drawPackFigure(x,id,tile,S/2,S*.6,1200)}catch(error){noteError(error)}
    x.setTransform(1,0,0,1,0,0);if(!drew)break;crop=portraitCrop(x.getImageData(0,0,S,S),{floor:150});if(crop&&!crop.touches)break;
  }
  c.imageSmoothingEnabled=false;canvas.dataset.drawn=crop?"figure":"sigil";
  if(crop){c.drawImage(portraitScratch,crop.sx,crop.sy,crop.side,crop.side,0,0,side,side);return}
  c.strokeStyle="#c2a066";c.lineWidth=Math.max(1,side*.04);c.beginPath();c.arc(side/2,side/2,side*.38,0,7);c.stroke();
  c.fillStyle="#ead9b6";c.font=`600 ${Math.round(side*.36)}px Georgia, serif`;c.textAlign="center";c.textBaseline="middle";c.fillText((name.replace(/^The /,"")[0]||"?").toUpperCase(),side/2,side/2+side*.02);
}
function renderBestiary(out){
  const rows=bestiaryRecords();
  if(!rows.length){const p=document.createElement("p");p.className="options-note";p.textContent=BESTIARY.empty;out.append(p);return}
  const counts=bestiaryCounts(rows),bar=document.createElement("div"),chips=document.createElement("div"),search=document.createElement("input"),list=document.createElement("div"),none=document.createElement("p"),cards=[];
  bar.className="bestiary-filter";chips.className="bestiary-chips";chips.setAttribute("role","group");chips.setAttribute("aria-label","Show");
  search.type="search";search.className="bestiary-search";search.placeholder="Search names";search.setAttribute("aria-label","Search the Bestiary by name or epithet");search.value=bestiaryView.query;search.autocomplete="off";
  const apply=()=>{let any=false;for(const fam of list.children){if(!fam.dataset.family)continue;let n=0;for(const b of fam.querySelectorAll(".bestiary-row")){const keep=bestiaryKeeps(cards[b.dataset.i],bestiaryView.chip,bestiaryView.query);b.hidden=!keep;if(keep)n++}fam.hidden=!n;const count=fam.querySelector("h3 small");if(count)count.textContent=` ${n}`;if(n)any=true}none.hidden=any;for(const b of chips.children)b.setAttribute("aria-pressed",String(b.dataset.chip===bestiaryView.chip))};
  for(const[id,label]of BESTIARY.chips){const b=uiButton("",()=>{bestiaryView.chip=id;apply()}),n=document.createElement("span");b.className="bestiary-chip";b.dataset.chip=id;n.className="chip-count";n.textContent=String(counts[id]);b.append(label," ",n);chips.append(b)}
  search.addEventListener("input",()=>{bestiaryView.query=search.value;apply()});
  bar.append(chips,search);list.className="bestiary-list";none.className="options-note";none.textContent=BESTIARY.none;
  bestiaryObserver=typeof IntersectionObserver==="function"?new IntersectionObserver((seen)=>{for(const q of seen){if(!q.isIntersecting)continue;bestiaryObserver?.unobserve(q.target);const r=cards[q.target.closest(".bestiary-row")?.dataset.i];if(r)paintCreaturePortrait(q.target,r.id,BESTIARY.thumb,r.name)}},{root:journal,rootMargin:"160px 0px"}):null;
  for(const g of bestiaryGroups(rows)){
    const fam=document.createElement("section"),h=document.createElement("h3"),n=document.createElement("small"),grid=document.createElement("div");fam.className="bestiary-family";fam.dataset.family=g.id;h.textContent=g.label;n.textContent=` ${g.rows.length}`;h.append(n);grid.className="bestiary-grid";
    for(const r of g.rows){
      const b=document.createElement("button"),thumb=document.createElement("canvas"),text=document.createElement("span"),name=document.createElement("strong"),line=document.createElement("small");
      b.type="button";b.className="bestiary-row";b.dataset.i=String(cards.push(r)-1);thumb.className="bestiary-thumb";thumb.setAttribute("aria-hidden","true");thumb.width=thumb.height=1;
      name.textContent=r.name;line.textContent=bestiaryLine(r);text.className="bestiary-text";text.append(name,line);b.append(thumb,text);
      b.onclick=()=>{bestiaryView.scroll=journal.scrollTop;openJournal(`world:bestiary:${r.id}`);journal.scrollTop=0};
      grid.append(b);if(bestiaryObserver)bestiaryObserver.observe(thumb);else paintCreaturePortrait(thumb,r.id,BESTIARY.thumb,r.name);
    }
    fam.append(h,grid);list.append(fam);
  }
  out.append(bar,list,none);apply();
}
// Back from a creature's page: the list, with its chip, its search and where it was scrolled.
function bestiaryBack(){openJournal("world:bestiary");journal.scrollTop=bestiaryView.scroll}
// A creature's page (a sub-view: Back and "‹ Bestiary" return to the list): the painting enlarged, the kill line, the whole lore,
// its moves and recorded variants, and its Echo, held or not, with the way to set it.
function renderCreaturePage(out,id){
  const r=bestiaryRecords().find((q)=>q.id===id),back=uiButton("‹ Bestiary",()=>{menuSound("tick");bestiaryBack()});back.className="bestiary-back";out.append(back);
  if(!r){const p=document.createElement("p");p.className="options-note";p.textContent="This creature is not in your Bestiary.";out.append(p);return}
  const page=document.createElement("article"),head=document.createElement("header"),h=document.createElement("h3"),epi=document.createElement("p"),art=document.createElement("canvas"),kill=document.createElement("p"),lore=document.createElement("p");
  page.className="creature-page";head.className="creature-page-head";h.textContent=r.name;epi.className="creature-epithet";epi.textContent=r.epithet;head.append(h);if(r.epithet)head.append(epi);
  art.className="creature-painting";art.setAttribute("role","img");art.setAttribute("aria-label",`${r.name}, as you met it`);paintCreaturePortrait(art,r.id,200,r.name);
  kill.className="creature-kills";kill.textContent=bestiaryKillLine(r);lore.className="creature-lore";lore.textContent=r.lore;page.append(head,art,kill,lore);
  if(FIELD_PAINTED.has(id)){const b=uiButton("Full painting",()=>openCreatureViewer(id,r.name,ELITE_PORTRAITS[id]||CREATURE_PORTRAITS[id],!!ELITE_PORTRAITS[id]));b.className="creature-full";page.append(b)}
  const def=isPackKind(id)?MONSTER_PACK[id]:null,moves=def?[...new Set([...(def.attacks||[]),...(def.bossAttacks||[])])].map((a)=>ATTACK_MODULES[a]).filter((a)=>a?.name):[];
  if(moves.length){const mh=document.createElement("h4"),ul=document.createElement("ul");mh.textContent="Moves";ul.className="creature-moves";for(const m of moves){const li=document.createElement("li"),n=document.createElement("strong");n.textContent=m.name;li.append(n);if(m.text)li.append(` · ${m.text}`);ul.append(li)}page.append(mh,ul)}
  if(!id.startsWith("foundry:")){const v=creatureVariants(id,r.name),vs=v.querySelector("summary");if(vs)vs.textContent="Variants seen";page.append(v)}
  if(r.echo){const box=document.createElement("section"),eh=document.createElement("h4"),et=document.createElement("p"),es=document.createElement("p");box.className="creature-echo"+(r.held?" held":"");eh.textContent=`Echo · ${r.echo.name}`;et.textContent=r.echo.text;es.className="options-note";
    es.textContent=r.held?"Held. Set it in Menu → Arcanum → Echoes.":"Not yet held.";box.append(eh,et,es);if(r.held)box.append(ctl(uiButton("Open Echoes",()=>{menuSound("confirm");openEchoes()}),"go"));page.append(box)}
  out.append(page);
}
let displayedMessage = "";
export function tickerSeconds(distance) {
  return Math.max(10, Math.round((Math.max(0, distance) / 45 + 6) * 10) / 10);
}
function updateMessage(text, force = false) {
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
function hudSet(el,key,value){if(!el)return;let m=hudLast.get(el);if(!m)hudLast.set(el,m={});if(m[key]===value)return;m[key]=value;
  if(key==="text")el.textContent=value;else if(key==="max"||key==="value")el[key]=value;else if(key.startsWith("--")||key==="transform")key==="transform"?el.style.transform=value:el.style.setProperty(key,value);else if(key.startsWith("class:"))el.classList.toggle(key.slice(6),value);else if(key.startsWith("data-"))el.dataset[key.slice(5)]=value;else el.setAttribute(key,value)}
function updateHud(now) { closePan.sync(); // Close View's crescent and lock button: shown only while Close View is
  { const lv = fistStatusLevel(game, game.lastUpdateNow ?? now), el = hudEl("#fistStatus"), moon = game.moonbeamEquipped() ? moonbeamHud(game) : null;
    const bow = !moon && game.greatbowEquipped() ? greatbowHud(game) : null; // the Greatbow: the draw's tier while held, else the foes under Hunter's Mark
    const cmp = !moon && !bow && game.compassEquipped?.() ? compassHud(game) : null; // the Architect's Compass: the band while held (the full band only armed), else the blocks standing and the charge
    if (cmp) { hudSet(el,"text",cmp.holding ? `${COMPASS_NAME} · ${cmp.band === "small" ? "Tile Volley" : cmp.band === "medium" ? "Great Spire" : "Upheaval"}${cmp.armed ? "" : " · tap 3x to arm"}` : `${COMPASS_NAME} · ${cmp.blocks} block${cmp.blocks === 1 ? "" : "s"}${cmp.armed ? " · armed" : ` · ${cmp.presses}/3`}`); hudSet(el,"class:off",false); hudSet(el,"class:rhythm",false); }
    else if (bow) { hudSet(el,"text",bow.holding ? `${GREATBOW_NAME} · ${bow.tier === "tap" ? "drawing" : bow.tier === "light" ? "marking arrow" : bow.tier === "medium" ? "arrow rain" : "full draw"}` : `${GREATBOW_NAME}${bow.marked ? ` · ${bow.marked} marked` : ""}`); hudSet(el,"class:off",false); hudSet(el,"class:rhythm",false); }
    else if (moon) { hudSet(el,"text",(moon.form === "great" ? `Moonbeam · ${moon.uses}/10` : `Moon Phase · ${Math.floor(moon.gauge)}%`) + (moon.stance && moon.stanceRemaining > 0 ? ` · counter ${moon.stanceRemaining.toFixed(1)}s` : "")); hudSet(el,"class:off",false); hudSet(el,"class:rhythm",false); }
    else { hudSet(el,"text",FIST_CALLOUT.text[lv]); hudSet(el,"class:off",!lv); hudSet(el,"class:rhythm",lv===FIST_CALLOUT.rhythm); }
    hudSet(el,"class:moonbeam",!!moon || !!bow || !!cmp); hudSet(el,"--moon-fill",String(moon ? (moon.form === "great" ? moon.uses / 10 : moon.gauge / 100) : bow ? bow.charge : cmp ? cmp.charge : 0));
  } // both weapon meters share the existing status row; hudSet writes only on change

  const health = Math.max(0, Math.ceil(game.player.hp)),
    stamina = Math.max(0, Math.ceil(game.player.stamina)),
    next = Math.max(1, save.nextXp || 30);
  const rot = Math.floor(save.rot || 0);
  hudSet(hudEl("#healthText"),"text",(rot > 0 ? `${health}/${save.maxHp - rot} (rot −${rot})` : `${health}/${save.maxHp}`) + (game.map?.underwater ? ` · air ${Math.ceil(save.session.breath ?? 20)}s` : ""));
  hudSet(hudEl("#healthBar"),"max",save.maxHp);
  hudSet(hudEl("#healthBar"),"--rot",`${rot > 0 ? Math.min(100, rot / Math.max(1, save.maxHp) * 100).toFixed(1) : 0}%`); // release 283: the rotted share of the bar turns grey (styles.css)
  hudSet(hudEl("#healthBar"),"value",health);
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
  const short=(n)=>n>=10000?`${(n/1000).toFixed(n>=100000?0:1)}k`:String(n);hudSet(hudEl("#xpCompact"),"text",`LV ${save.level} · XP ${short(save.xp)}/${short(next)}`);hudSet(hudEl("#apCompact"),"text",`AP ${short(aperture)}${apertureNext ? "/" + short(apertureNext) : ""} · T${tier} · S${stageOf(save)}${game.map?.skyland ? ` · Viscera ${visceraHeld(save)}` : ""}`);/* 2026-11-30: the Divine Viscera count while in the Skylands *//* release 279: the creature stage */hudSet(hudEl("#apCompact"),"title",`${apertureBand(aperture).name} band`);
  const mountJump = game.triceratopsControls?.(), states = actionReadiness(game, now), SLOT_OF_ACTION = (slotOfAction ||= Object.fromEntries(SLOTS.map((q) => [SLOT_ACTIONS[q], q])));
  for (const [action, state] of Object.entries(states)) {
    const button = hudEl(`[data-action="${action}"]`), slotOf = SLOT_OF_ACTION[action];
    if (!button || (slotOf && !state.mount && UTILITY_TOOL_ICONS[slotTool(save, slotOf)?.tool])) continue; // a slot holding Build, Robot or Drone labels itself below

    const cooling = state.remaining > 0,
      fraction = cooling ? Math.min(1, state.remaining / state.duration) : 0,
      label = action === "tool" && state.rounds /* tool-forms.ts ROUNDS: the round count stays up through the short shot cooldown */
      ? state.rounds
      : state.label != null
      ? state.label // ascetic-headdress.ts: the Viscera gauge on Attack (its fill, WAVE, or the ground's seconds)
      : cooling
      ? `${state.remaining.toFixed(state.remaining < 1 ? 1 : 0)}s`
      : action === "potion"
        ? `×${state.count}`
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
    if (action === "tool") hudSet(button,"class:empowered",state.empowered === true && !!state.rounds); /* gold count while empowered rounds are held */
    hudSet(button,"aria-label",action === "jump" && mountJump ? `Jump: Triceratops ${mountJump.jump} ${label}` : `${action} ${label}`);
  }
  // Tim, 2026-11-18: riding a Triceratops, Jump reads as its landing (Stomp; the Silly Goose's Drill), and back to Jump on getting down.
  { const ab = hudEl('[data-action="interact"]'), h = game.mountHoldProgress?.() || 0; if (ab) { hudSet(ab, "class:holding", h > 0); hudSet(ab, "--hold", `${Math.round(h * 100)}%`); } } // hold Act: the call fills the button (MOUNT_RIDE.callHold)
  { const tb = hudEl('[data-action="tool"]'), key = isNunchaku(save.equipment?.secondary) ? "nunchaku" : ""; if (tb && key !== toolButtonIcon) { toolButtonIcon = key; if (TOOL_BUTTON_ICONS[key]) tb.innerHTML = `<span class="tool-icon">${TOOL_BUTTON_ICONS[key]}</span>Tool`; else tb.textContent = "Tool"; tb.classList.toggle("with-icon", !!TOOL_BUTTON_ICONS[key]); } } // the Tool button's icon (TOOL_BUTTON_ICONS)
  { const jb = hudEl('[data-action="jump"]'); if (jb) { hudSet(jb, "text", mountJump ? mountJump.jump : "Jump"); hudSet(jb, "class:mount-control", !!mountJump); } }
  { const pb = hudEl('[data-action="potion"]'); if (pb) hudSet(pb, "data-tier", potionToDrink(save)); } // release 339: the bottle takes the tier's colour
  // Release 261: the spell preset button shows which preset (1 or 2) is in the slots (the slots are lettered, so no clash).
  { const pb = hudEl('[data-action="preset"]'), n = String((save.magicSkills?.preset || 0) + 1); if (pb) { hudSet(pb, "text", n); hudSet(pb, "aria-label", `Spell preset ${n}: tap to switch`); } }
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
    const mc = states[action]?.mount && TRICERATOPS_CONTROLS[action]; // Tim, 2026-11-18: riding a Triceratops, B/C/D are its attacks
    if (mc) { const key = `mount:${mc.attack}`;
      if (button.dataset.slotKey !== key) { button.dataset.slotKey = key; const sym = Object.assign(document.createElement("span"), { className: "slot-sym mount-sym" }); sym.innerHTML = MOUNT_CONTROL_ICONS[mc.attack]; button.replaceChildren(sym, Object.assign(document.createElement("span"), { className: "slot-letter", textContent: n })); button.style.setProperty("--slot", MOUNT_CONTROL_COLOR); hudSet(button, "class:spent", false); hudSet(button, "data-kind", ""); }
      hudSet(button, "class:mount-control", true); hudSet(button, "class:mount-active", states[action].active === true); hudSet(button, "class:lantern-lit", false); setBuffFill(button, 0);
      hudSet(button, "aria-label", `Slot ${n}: Triceratops ${mc.name}, ${states[action].cost} stamina${states[action].available === false ? ", not ready" : ""}`); continue; }
    hudSet(button, "class:mount-control", false); hudSet(button, "class:mount-active", false);
    const key = c ? c.key : t ? `tool:${t.tool}:${t.item || ""}` : "empty", toolIcon = t && UTILITY_TOOL_ICONS[t.tool];
    if (toolIcon) { hudSet(button, "class:cooling", false); hudSet(button, "class:unavailable", false); hudSet(button, "--cooldown", "0%"); } // never set for these, unless the Triceratops borrowed the slot
    if (button.dataset.slotKey !== key) { button.dataset.slotKey = key;
      const sym = Object.assign(document.createElement("span"), { className: toolIcon && util ? "utility-icon" : "slot-sym", textContent: c ? c.symbol : t?.tool === "lantern" ? LANTERN.symbol : t ? "" : "+" });
      if (toolIcon) sym.innerHTML = toolIcon(); else if (t?.tool === "item") sym.innerHTML = ITEM_ICONS[t.item] || "?";
      button.replaceChildren(sym, Object.assign(document.createElement("span"), { className: "slot-letter", textContent: n }));
      button.style.setProperty("--slot", c ? c.color : t?.tool === "build" ? "#c08a52" : t?.tool === "lantern" ? LANTERN.color : t ? "#d8c49a" : "#76684e");
      if (util) hudSet(button, "data-utility", c ? "cast" : t ? t.tool : "empty");
      if (!toolIcon) { hudSet(button, "class:spent", false); hudSet(button, "data-kind", ""); } }
    let what = c ? c.name : t ? (t.tool !== "item" ? slotToolName(t) : t.item ? ITEM_NAMES[t.item] || t.item : "item (none chosen)") : "empty";
    if (t?.tool === "build") { const k = activeBuildKind(save), mend = !!game.mendTarget?.(); what = mend ? "repair the skiff" : k ? `build a ${BUILD.kinds[k].name.toLowerCase()}` : "Build (nothing to build with)"; hudSet(button, "data-cooldown", mend ? "REPAIR" : k ? k.toUpperCase() : ""); hudSet(button, "data-kind", k || "none"); hudSet(button, "class:spent", !mend && !k); }
    else if (t?.tool === "robot" || t?.tool === "drone") { const drone = t.tool === "drone", f = save.consumables?.submersible || 0, other = !!save.mech?.active && !save.boat?.aboard && (save.mech.mode === "drone") !== drone, robot = other ? "SWAP" : robotTag(save, "submersible"); /* the other form is out: the press puts it away */ hudSet(button, "class:spent", !f && !robot); hudSet(button, "data-cooldown", robot || `×${f}`); what = `${drone ? "drone" : "robot"}, ${robot || `${f} frame${f === 1 ? "" : "s"}`}`; }
    if (t?.tool === "item") hudSet(button, "data-cooldown", robotTag(save, t.item) || (t.item ? `×${save.consumables?.[t.item] || 0}` : "ITEM")); // release 507
    if (t?.tool === "lantern") hudSet(button, "data-cooldown", lanternLit(save) ? "ON" : "OFF"); // the Lantern: lit or shuttered
    hudSet(button, "class:lantern-lit", t?.tool === "lantern" && lanternLit(save));
    setBuffFill(button, c ? spellOrSkillLeft(c.key) : 0); // release 313; 517: spells too
    hudSet(button,"aria-label",`Slot ${n}: ${what}${toolIcon ? "" : ` ${button.dataset.cooldown || ""}`}`);
  }
}
// Release 313: while a skill's effect runs, its button glows gold, and the gold drains away from the left as it ends.
// Release 517: a skill's buff (spell-slots buffLeft), or a cast spell's time left (Game.spellBuffLeft).
function spellOrSkillLeft(key) { const c = CASTABLES[key]; return c?.kind === "spell" ? game.spellBuffLeft(c.id) : c?.id === "rift-step" ? Math.max(buffLeft(save, key), game.riftFlashLeft()) : buffLeft(save, key); } // release 519: Rift Step flashes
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
function startScene(id,{replay=false}={}){const plan=scenePlaybackPlan(save,id,{reduceMotion:settings.reduceMotion||settings.safeMode,quality:currentQuality(),replay});if(!plan)return false;sceneRuntime.active=id;sceneRuntime.plan=plan;sceneRuntime.shot=plan.startShot||0;sceneRuntime.started=performance.now();sceneRuntime.revealSkip=false;sceneRuntime.wasPaused=game.paused;sceneRuntime.lastNow=sceneRuntime.started;sceneRuntime.pixel=hasPixelStory(plan)?pixelSceneStart():null;if(!sceneRuntime.pixel){sceneRuntime.image=new Image();sceneRuntime.image.src="./assets/story-scenes-v1.png"}game.setPaused(true,performance.now());showSceneShot();return true}
function showSceneShot(){if(sceneRuntime.pixel){const shot=sceneRuntime.plan.shots[sceneRuntime.shot],p=sceneRuntime.pixel;$("#storyScene").hidden=false;p.canvas.setAttribute("aria-label",`${sceneRuntime.plan.title}: ${shot.caption}`);$("#sceneTitle").textContent=sceneRuntime.plan.title;$("#sceneCaption").textContent=shot.caption;$("#sceneSkip").hidden=!sceneRuntime.revealSkip;p.painter.refit();pixelSceneDraw(performance.now());return}const root=$("#storyScene"),shot=sceneRuntime.plan.shots[sceneRuntime.shot],[x,y]=scenePanelPosition(shot.panel),actors=$("#sceneActors");root.hidden=false;$("#sceneArt").style.backgroundImage="url('./assets/story-scenes-v1.png')";root.dataset.effect=shot.effect;root.dataset.camera=shot.camera;root.style.setProperty("--scene-duration",`${shot.duration}ms`);$("#sceneArt").style.setProperty("--scene-x",x);$("#sceneArt").style.setProperty("--scene-y",y);$("#sceneArt").setAttribute("aria-label",`${sceneRuntime.plan.title}: ${shot.caption}`);actors.replaceChildren();for(const cue of shot.choreography||[]){const actor=document.createElement("div");actor.className="scene-actor";actor.dataset.actor=cue.actor;actor.dataset.cue=cue.cue;actor.style.setProperty("--actor-x",`${cue.to?.[0]??50}%`);actor.style.setProperty("--actor-y",`${cue.to?.[1]??55}%`);actor.textContent=cue.actor==="wayfarer"?"◆":"◇";actors.append(actor)}$("#sceneTitle").textContent=sceneRuntime.plan.title;$("#sceneCaption").textContent=shot.caption;$("#sceneSkip").hidden=!sceneRuntime.revealSkip}
function finishScene(){const replay=sceneRuntime.plan?.replay,id=sceneRuntime.active;if(!replay)commitScene(save,id);pixelSceneStop();$("#storyScene").hidden=true;$("#sceneArt").style.backgroundImage="none";$("#sceneActors").replaceChildren();sceneRuntime.image=null;sceneRuntime.active=null;sceneRuntime.plan=null;if(!sceneRuntime.wasPaused)game.setPaused(false,performance.now());persist()}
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
function frame(now) {
  try {
  probeInterval = now - last;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); // release 736 (review F9): a frame stamped before resume() set `last` gave a negative step
  recordPerf("frame", now - last);
  last = now;
  measured("input",()=>input.update(dt));
  closeViewLookActions(game, input.state); // Look mode ends on Attack, Dodge, a spell (Rift Step too) or the Tool; Action and Jump keep it
  // Release 199: while a Glimpse plays nothing else runs: no keys, no update, whatever has tried to resume the game.
  if (glimpseRun || theatreRun) { game.setPaused(true, now); return; } // and while the Scene Theatre plays (2026-12-08)
  if (input.consume("pause")) game.paused ? resume() : pause();
  if (viewportSeq) input.reset(); // Viewport Closed: everything but pause is ignored until the Wayfarer wakes
  if (input.consume("map")) openSection("world", "atlas"); // menus phase 4: Map opens World, Journal opens Quests, Pack the Pack; phase 5: Map always on the Atlas
  if (input.consume("journal")) openSection("quests");
  if (input.consume("menu")) openSection("pack");
  if (input.consume("talk")) openSpiderTalk(); // hold Pack (input.ts holdOrTap; hunter-watch.ts PACK_HOLD)
  if(tickScene(now))return;
  const viewportBefore = viewportSeq ? viewportClosedStage(viewportSeq, viewportReduced()) : null;
  // Release 281 (Tim's Dodge probes): the probe records what became of every Dodge press: dodged (and how far), or why not.
  const dodgeAsked = probe.running && input.state.dodge; if (dodgeAsked) probeDodge.before(game.player, now); // the Briar Stag fight stutter (diagnostic-probe.ts createDodgeWatch): one event a press, the whole dodge's ground
  if (!viewportBefore || viewportBefore.world) measured("update", () => simClockStep(simClock, game, dt, now, (stepDt, stepNow) => { const steer = !viewportSeq && closeViewSteer(game, input.state, stepNow); try { game.update(stepDt, viewportSeq ? VIEWPORT_QUIET_INPUT : input, stepNow); } finally { if (steer) closeViewUnsteer(input.state); } })); /* feel pass 1 (sim-clock.ts): the clamped frame dt feeds fixed 60 Hz steps, each at its own time */ // Close View: movement relative to the view
  duelSounds(); // the dino duel's sounds of battle (battle-sfx.ts)
  annexSounds(); // a treasure annex opening (treasure-annex-state.ts ANNEX_CUES)
  if (game.gourdBuzz) { game.gourdBuzz = 0; if (!settings.safeMode) navigator.vibrate?.(BENDERS_GOURD.cue.vibrateMs); } // the Bender's Gourd: a light buzz at the medium and full points
  if (game.parryCue) { game.parryCue = false; playNoticeSound("parry"); } // Power Aegis: a perfect parry's ring (hit-cast-passives.ts POWER_AEGIS)
  if (probe.running) { const refused = dodgeAsked ? probeDodge.after(game.player, now, !input.state.dodge) : null, dodged = probeDodge.end(game.player, now); if (refused) probe.event("dodge", refused); if (dodged) probe.event("dodge", dodged); }
  closeViewLookGuard(game); // Look mode ends with a new area, death or leaving Close View (the pause menu, Pack, Map and Journal end it as they open)
  if (game.paused) return;
  const viewportStage = viewportFrame(probeInterval / 1000, now);
  warmCompassSignals();
  warmSpillTerrain();
  warmCrossingTerrain();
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
$("#mapWayglassSelect").onchange=()=>{const key=$("#mapWayglassSelect").value,stone=selectedWaystone(),c=save.checkpoints?.[key]||(stone&&{rx:stone.cx,ry:stone.cy});if(!c)return;/* Waystone warp: a Waystone shows its Pentagon */mapView.chosen=true;mapView.x=c.rx;mapView.y=c.ry;showMapDetail(c.rx,c.ry);drawMap()};
$("#mapModeToggle").onclick=()=>{mapMode=mapMode==="dungeon"?"atlas":"dungeon";mapView.x=game.rx;mapView.y=game.ry;updateMapModeUI();if(mapMode==="atlas")showMapDetail(game.rx,game.ry);drawMap()};
$("#dungeonLevelSelect").onchange=()=>{updateMapModeUI();drawMap()};
$("#mapCenter").onclick = () => {
  if(mapMode==="dungeon")return;
  mapView.x = game.rx;
  mapView.y = game.ry;
  drawMap();
};
$("#mapPlus").onclick = () => {
  if(mapMode==="dungeon")return;
  mapView.zoom = clampZoom(mapView.zoom * ATLAS_ZOOM.step);
  drawMap();
};
$("#mapMinus").onclick = () => {
  if(mapMode==="dungeon")return;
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
  const r = mapCanvas.getBoundingClientRect(),
    cell = sectionPixels(mapView.zoom),
    rx =
      mapView.x +
      Math.floor((e.clientX - r.left - r.width / 2 + cell / 2) / cell),
    ry =
      mapView.y +
      Math.floor((e.clientY - r.top - r.height / 2 + cell / 2) / cell);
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
mapCanvas.addEventListener("wheel", (e) => { if (mapMode === "dungeon") return; e.preventDefault(); mapView.zoom = clampZoom(mapView.zoom * Math.exp(-e.deltaY * .0015)); drawMap(); }, { passive: false });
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
    if (v === "world") fitAtlas(boundsOf(exploredSections(save)));
    else if (v === "here") { mapView.x = game.rx; mapView.y = game.ry; mapView.zoom = Math.max(mapView.zoom, ATLAS_ZOOM.placeZoom); drawMap(); }
    else { const [kind, i, j] = v.split(":").map((x, k) => k ? Number(x) : x), g = groups[i]; if (kind === "region") fitAtlas(g.bounds); else { const p = g.places[j]; mapView.x = p.rx; mapView.y = p.ry; mapView.zoom = ATLAS_ZOOM.placeZoom; showMapDetail(p.rx, p.ry); drawMap(); } }
  };
}
// Menus phase 5: drag already pans, so the four arrows wait behind Pan; the legend is a fold, drawn as it opens, with a way to the
// whole Map key (World → Map key).
$("#mapPanToggle").onclick = () => { const pan = $("#mapPan"), b = $("#mapPanToggle"); pan.hidden = !pan.hidden; b.setAttribute("aria-expanded", String(!pan.hidden)); b.classList.toggle("on", !pan.hidden); };
$("#mapLegendFold").addEventListener("toggle", () => { if ($("#mapLegendFold").open) renderAtlasLegend(); });
$("#mapKeyLink").onclick = () => { menuSound("tick"); openWorld("key"); };
$("#mapWorld").onclick = () => { if (mapMode === "dungeon") return; fitAtlas(boundsOf(exploredSections(save))); };
mapCanvas.addEventListener("pointerdown", (e) => {
  if(mapMode==="dungeon")return;
  atlasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  mapCanvas.setPointerCapture(e.pointerId);
  mapCanvas.classList.add("dragging");
  if (atlasPointers.size === 1)
    atlasDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  else if (atlasPointers.size === 2) {
    const [a, b] = [...atlasPointers.values()];
    atlasPinch = { distance: Math.hypot(b.x - a.x, b.y - a.y), zoom: mapView.zoom };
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
  const wasPinching = !!atlasPinch;
  atlasPointers.delete(e.pointerId);
  if (!wasPinching && atlasDrag?.id === e.pointerId && atlasDrag.moved) {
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
  showMapDetail(mapView.x, mapView.y);
}
mapCanvas.addEventListener("pointerup", finishAtlasDrag);
mapCanvas.addEventListener("pointercancel", finishAtlasDrag);
for (const id of ["mapCenter", "mapN", "mapS", "mapW", "mapE"])
  $("#" + id).addEventListener("click", () => {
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
  if(step==="sub"){menuSound("tick");sub();return}
  if(step==="hub"){toHub();return}
  if(step==="game"){menuSound("close");resume();return}
  pause(true);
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
// Release 734: a damaged or unreadable active journey opens on the Journeys screen, saying it is kept and not saved over.
if (saveBlocked()) { optionCategory = "Journeys"; openOptions().then(() => optionMessage(`${saveBlocked()} Nothing you do now is saved to Journey ${getActiveSlot()}. Recover it, import a journey, or choose another slot.`, true)); }
else if (game.paused) pausePanel.showModal();
requestAnimationFrame(frame);
setTimeout(() => { try { if (closeViewOn(save)) prewarmCloseViewGL(); } catch (error) { console.warn("Close View GPU pre-warm failed", error); } }, 1500); /* feel pass 1: with Close View on, its GPU programs are made while the journey settles, not on the first interior frame */
function viewportReward(q){const bits=[];if(q.reward?.marks)bits.push(`${q.reward.marks} marks`);if(q.reward?.weaponSphere)bits.push(`${q.reward.weaponSphere} weapon sphere`);if(q.reward?.armorSphere)bits.push(`${q.reward.armorSphere} armor sphere`);if(q.reward?.draughts)bits.push(`${q.reward.draughts} draughts`);return bits.join(' · ')||'field knowledge'}
function openViewport(){pauseForOverlay();if(pausePanel.open)pausePanel.close();const viewport=ensureViewportState(save);viewport.read=true;body.replaceChildren();const heading=document.createElement('h2'),intro=document.createElement('p');heading.textContent='Viewport';intro.textContent='Viewport gathers what the Corridor permits Ember to see. Some reports are clear. Others become legible only through travel.';body.append(heading,intro);
 const groups=[['active','Active hunt'],['available','Hunts & emerging threats'],['dormant','Resting in the rotation'],['recent','Recent arrivals'],['archive','Completed records']];
 for(const[group,label]of groups){const title=document.createElement('h3');title.textContent=label;body.append(title);let entries=[];if(group==='active')entries=Object.values(viewport.contracts).filter(q=>['accepted','tracking','target-located'].includes(q.status));else if(group==='available')entries=Object.values(viewport.contracts).filter(q=>['available','deferred'].includes(q.status));else if(group==='dormant')entries=Object.values(viewport.contracts).filter(q=>q.status==='dormant');else if(group==='recent')entries=viewport.recent;else entries=Object.values(viewport.contracts).filter(q=>['completed','archived'].includes(q.status));if(!entries.length){const empty=document.createElement('p');empty.className='viewport-empty';empty.textContent=group==='recent'?'Nothing meaningful has entered the record yet.':'No records in this section.';body.append(empty);continue}
  for(const q of entries){const card=document.createElement('article'),name=document.createElement('h3'),text=document.createElement('p'),meta=document.createElement('small'),actions=document.createElement('div');card.className='item viewport-card';name.textContent=q.title||q.id;text.textContent=q.text||q.summary||'The record remains incomplete.';meta.textContent=`${q.kind||'record'} · ${q.status||'recorded'}${q.target?` · ${q.target.rx},${q.target.ry}`:''}${q.reward?` · ${viewportReward(q)}`:''}`;actions.className='viewport-actions';if(['available','deferred'].includes(q.status)){actions.append(uiButton('Accept hunt',()=>{const r=acceptViewportHunt(save,q.id,{avoid:(x,y)=>game.huntSiteAvoided(x,y)});/* release 557: off explored ground */if(q.kind==='tracking'){save.narrative.facts['leads.active']=true}if(r.ok)chooseGuidance({follow:{kind:'hunt',id:q.id}});/* 2026-11-19 (Tim): accepting a hunt is a choice: the compass follows it */navigationCache.key=null;game.message=r.message;persist();openViewport()}));actions.append(uiButton('Archive',()=>{archiveViewportHunt(save,q.id);navigationCache.key=null;persist();openViewport()}))}else if(['accepted','tracking','target-located'].includes(q.status)){actions.append(uiButton('Guidance active',()=>{save.viewport.activeHuntId=q.id;chooseGuidance({follow:{kind:'hunt',id:q.id}});/* 2026-11-19: a choice */navigationCache.key=null;game.message=`The compass now follows ${q.title}.`;persist();openViewport()}),uiButton('Defer',()=>{deferViewportHunt(save,q.id);navigationCache.key=null;persist();openViewport()}))}else if((q.kind==='trial'||q.foundry)&&q.status==='completed'&&!q.decision){/* release 134: the decision now really admits the lifeform (Viewport bestiary) */for(const[d,l]of[['corridor','Let it enter the Corridor'],['rare','Let it roam, but rarely'],['dungeon','Reserve for dungeons'],...(q.kind==='trial'?[['rework','Rework and return later']]:[]),['archive','Archive']])actions.append(uiButton(l,()=>{if(q.kind==='trial')foundryTrialDecision(save,q.id,d);if(d!=='rework'){q.status='completed';foundryAdmission(save,q.id,d)}persist();openViewport()}))}else if(q.decision&&q.foundry||q.kind==='trial'&&q.decision){const done=document.createElement('p');done.className='viewport-empty';done.textContent={corridor:'Admitted: it now roams the Corridor.',rare:'Admitted: it roams, rarely.',dungeon:'Admitted to the dungeons.',archive:'Archived.',rework:'Set aside for rework.'}[q.decision]||'';actions.append(done)}card.append(name,text,meta,actions);body.append(card)}
 }
 body.append(uiButton('Resume',resume));if(!panel.open)panel.showModal();}
// ---------------------------------------------------------------- the Arcanum (release 109)
// One place for spells, the Aperture Constellation, Glyphs and Echoes (Tim, 2026-10-16), styled understated at his
// request. Tabs share one shell; nodes, sockets and tiles are tapped instead of picked from lists.
// Game rules are unchanged and live in constellation.ts, glyphs.ts and echoes.ts.
let spellPathScroll=0; // release 497: the spell row's sideways scroll
const ARCANUM_TABS=[['paths','Paths'],['constellation','Spells & Constellation'],['glyphs','Glyphs'],['echoes','Echoes'],['lattice','Transit Lattice']];
let arcanumFocus=null,arcanumSocket=null,arcanumAtShrine=false,tessSlot=null,tessShatter=null;
function el(tag,cls,text){ // small DOM helper for the Arcanum
 const q=document.createElement(tag);if(cls)q.className=cls;if(text!==undefined)q.textContent=text;return q}
function arcanumShell(tab,title,subtitle,fold=null){ // menus phase 2: `fold` [title, lines]: the long rule behind an ⓘ fold under the tabs
pauseForOverlay();if(pausePanel.open)pausePanel.close();closeWardrobe();body.replaceChildren(sectionHeadEl('arcanum')); // menus phase 4: the hub's section; phase 5: the Arcanum by its own name again
 const h=el('h2','',title),sub=el('p','',subtitle),tabs=el('div','codex-tabs arc-subtabs section-tabs');
 for(const[id,label]of ARCANUM_TABS){const b=uiButton(label,()=>({paths:()=>openPaths(),constellation:()=>openSkills(arcanumAtShrine),glyphs:openGlyphs,echoes:openEchoes,lattice:openLattice})[id]());if(id===tab)b.setAttribute('aria-current','page');tabs.append(b)}
 markSection(panel,'arcanum',tab);rememberMenuTab('arcanum',tab);
 body.append(tabs,h,sub);tabRowHints(tabs); /* menus phase 4: the sub-tabs sit under the header, one sticky block, then the page's title */ /* menu phase 3: one sideways row, like the Pack's */if(fold)body.append(infoFold(fold[0],fold[1]));if(!panel.open)panel.showModal()}
// Menus phase 4: the Arcanum from the hub, on its last tab (Spells & Constellation the first time).
const ARCANUM_OPEN={paths:()=>openPaths(),constellation:()=>openSkills(),glyphs:()=>openGlyphs(),echoes:()=>openEchoes(),lattice:()=>openLattice()};
function openArcanum(){return(ARCANUM_OPEN[menuTabs.arcanum]||ARCANUM_OPEN[menuTabs.build]||ARCANUM_OPEN.constellation)()} // menuTabs.build: the tab a phase 4 device remembered
function arcanumFooter(){const f=el('footer','arc-foot');f.append(uiButton('Forge',openForge),uiButton('Pack',openPack),uiButton('Resume',resume));body.append(f)}
// Release 157: element badges and Active/Passive tags so it is clear what each entry is and what it touches.
function elemBadge(attr){const a=ATTRIBUTES[attr],b=el('span','arc-elem',`${a.icon} ${a.name}`);b.style.setProperty('--elem',a.color);return b}
function kindTag(text,active){return el('span',`arc-kind ${active?'active':'passive'}`,text)}
function nodeKind(n,skill){if(n.id==='active')return n.alt?[`Passive · changes how ${APERTURE_SKILLS[ALT_PASSIVES[n.ref]?.affects]?.name||skill.name} works`,false]:['Active · cast it from slot A, B, C or D',true];const k=n.kind||(n.alt?ALT_PASSIVES[n.ref]?.kind:NODE_EFFECTS[n.ref||n.id]?.kind);/* n.kind: Exploration's Long Quickening capstone and Aerial Step discipline (progression Phase 3) */return k==='cast'?['Active · a new ability for slot A, B, C or D',true]:k==='always'?['Passive · always on',false]:k==='changes'?[`Passive · changes how ${skill.name} works`,false]:[`Passive · works while ${skill.name}'s buff is running`,false]}
// Constellation: each branch is a path of glowing nodes — the active (with rank pips), its modifier, then two capstones.
function openSkills(atShrine=false){arcanumAtShrine=atShrine;if(packDot(save,hintMode(settings)))clearPackDot(save);/* Phase 4: the Pack's dot goes once the Arcanum is opened */const value=save.perception?.aperture||0,free=pointsFree(save);
 arcanumShell('constellation',`Spells & Constellation`,`${free} point${free===1?'':'s'} free · Aperture ${value} (${apertureBand(value).name}). Tap an entry to read it.${atShrine?' This shrine can reset everything.':''}`,["How points work",[`You gain one point for every ${POINT_EVERY} Aperture${save.constellation.bonus?`, plus ${save.constellation.bonus} kept from before`:''}.`,"Ranks and modifiers cost 1 point; capstones cost 2.","A mastered branch can take both capstones.","Respec at a shrine."]]); // menus phase 2: the rule as short lines behind a fold
 const sky=el('div','arc-sky');ensureSlots(save);
 {const key=el('section','arc-key');key.append(el('p','','Elements:'));for(const a of Object.keys(ATTRIBUTES))key.append(elemBadge(a));key.append(el('p','',''),kindTag('⚡ Active',true),el('span','',' you cast it from slot A, B, C or D, then it recovers. '),kindTag('Passive',false),el('span','',' works by itself once learned: always, or while that skill\'s buff is running.'));sky.append(key)}
 // 2026-11-15 (Tim: "we can do a b c and d"): the four slots are lettered in their on-screen order (SLOT_ORDER, SLOT_LABELS).
 const inSlot=(key)=>SLOTS.find(q=>save.magicSkills.slots[q]===key),slotButtons=(key,after)=>[...SLOT_ORDER.map(q=>{const here=save.magicSkills.slots[q]===key,n=slotLabel(q),b=uiButton(here?`In slot ${n}`:`Set in ${n}`,()=>{const r=setSlot(save,q,key);game.message=r.message;persist();after();openSkills(atShrine)});if(here)b.disabled=true;return b})]; // release 309; 874: the Build button is slot C; 2026-11-15: D, the utility place
 // The four slots (release 874: C; 2026-11-15: D, the utility button), and the Pairing the attributes of B and C (save keys a and b) make.
 {const box=el('section','arc-branch arc-slots');box.append(el('h3','','Spell slots'));
  // Release 261: two spell presets; the slots below belong to the active one (the HUD's preset button switches them too).
  {const row=el('div','codex-tabs arc-presets');for(let i=0;i<PRESETS;i++){const b=uiButton(`Preset ${i+1}`,()=>{if((save.magicSkills.preset||0)!==i)swapPresetNow()/* release 541; shared with the Wardrobe */;openSkills(atShrine)});if((save.magicSkills.preset||0)===i)b.setAttribute('aria-current','page');row.append(b)}box.append(row)
   // Release 874's per-preset utility row is gone (2026-11-15): the utility button is slot A of each preset, set below like the
   // others, and the Oculus has its own button under the compass.
  }
  const toolSym={build:'⚒',lantern:LANTERN.symbol,robot:'⛭',drone:'✈',item:'◇'},toolText=(t)=>t.tool==='lantern'?`${LANTERN.name} (${lanternLit(save)?'lit':'shuttered'})`:t.tool==='item'?`Item${t.item?` (${ITEM_NAMES[t.item]||t.item})`:' (choose it in Supplies)'}`:slotToolName(t);
  for(const q of SLOT_ORDER){const c=slotted(save,q),t=!c&&slotTool(save,q),row=el('div','arc-slot');row.dataset.slot=q;row.dataset.label=slotLabel(q);const sym=el('span','slot-sym',c?c.symbol:t?toolSym[t.tool]||'◇':'+');sym.style.color=c?c.color:t?.tool==='lantern'?LANTERN.color:'';row.append(el('strong','',slotLabel(q)),sym,el('span','',c?c.name:t?toolText(t):'Empty — choose below'));if(c)row.append(elemBadge(c.attr));
   // Release 309 (Tim: "you can put build in any one of those three available slots"): Build or the preset's item in any slot.
   /* the Lantern (spell-slots.ts LANTERN) is carried from the start and goes in any slot like Build; 2026-11-15: so do the
      Robot and the Drone (the utility button's frame forms), the Drone once the drone can answer (the fourth Gate) */
   for(const tool of ['build','item','lantern',...FRAME_TOOLS]){if(tool==='drone'&&t?.tool!=='drone'&&!droneGate(save).ok)continue;const b=uiButton(tool==='build'?'Build':tool==='lantern'?LANTERN.name:tool==='item'?'Item':slotToolName({tool}),()=>{const r=setSlot(save,q,t?.tool===tool?null:tool);game.message=r.message;persist();openSkills(atShrine)});b.dataset.tool=tool;if(t?.tool===tool)b.setAttribute('aria-current','true');row.append(b)}
   if(c||t){const clear=uiButton('Clear',()=>{const r=setSlot(save,q,null);game.message=r.message;persist();openSkills(atShrine)});row.append(clear)}box.append(row)}
  const pr=activePairing(save);box.append(el('p','',pr?`Pairing: ${pr.name} — ${pr.text}`:`Fill slots ${slotLabel('a')} and ${slotLabel('b')}: their two attributes form a Pairing, a small bonus while both stay set. ${slotLabel('d')} and ${slotLabel('c')} stand apart.`));
  sky.append(box)}
 // The spell branch: the cast-button spell, with its glyph sockets.
 {const card=el('section','arc-branch spells');card.dataset.branch='spells';const head=el('header','arc-branch-head');head.append(el('h3','','Spells'),kindTag('Active',true));
  const path=el('div','arc-path spell-path'),detail=el('div','arc-detail'),focus=arcanumFocus?.branch==='spells'?SPELLS[arcanumFocus.node]:null,show=focus||SPELLS[presetCastables().find(c=>c.kind==='spell')?.id]||SPELLS[save.equippedSpell||'ember-ring']; /* release 335: the active preset's spell */
  for(const sp of Object.values(SPELLS)){const on=!!inSlot(`spell:${sp.id}`),row=el('button',`arc-node core ${on?'owned':spellOpen(save,sp.id)?'ready':'locked'}${focus===sp?' focus':''}`),n=row;row.type='button';row.dataset.slot='spell';const attr=CASTABLES[`spell:${sp.id}`]?.attr||'fire',orb=el('span','arc-node-orb',CASTABLES[`spell:${sp.id}`]?.symbol||'✶');orb.style.color=ATTRIBUTES[attr].color;n.append(orb,el('span','arc-node-name',`${sp.name} ${ATTRIBUTES[attr].icon}`),el('span','arc-sockets-mini',(save.spellGlyphs?.[sp.id]||[null,null]).map(g=>g?GLYPHS[g].sigil:'○').join(' ')));n.onclick=()=>{arcanumFocus={branch:'spells',node:sp.id};openSkills(atShrine)};path.append(n)}
  // Release 497 (Tim: "the spells have become... clumped together... they should just become a scrollable line where you can
  // just scroll left or right"): one row of full-width cards that scrolls sideways; where you left it survives a tap's redraw.
  path.onscroll=()=>{spellPathScroll=path.scrollLeft};requestAnimationFrame(()=>{path.scrollLeft=spellPathScroll});
  const sockets=(save.spellGlyphs?.[show.id]||[]).filter(Boolean).map(g=>`${GLYPHS[g].sigil} ${GLYPHS[g].name}`);
  {const tags=el('div','arc-tags');tags.append(elemBadge(CASTABLES[`spell:${show.id}`]?.attr||'fire'),kindTag('Active spell',true));detail.append(el('strong','',show.name),tags)}
  if(show.text)detail.append(el('p','',show.text)); // release 365
  detail.append(el('p','',show.essence?`${game.spellCooldownFor(show).toFixed(1).replace(/\.0$/,'')}s cooldown · lasts ${ESSENCE_WALK.seconds}s · while it lasts, a spell still recovering casts anyway for stamina (${ESSENCE_WALK.cost.base} + ${ESSENCE_WALK.cost.perSecond} a second of its cooldown, ${ESSENCE_WALK.cost.min}–${ESSENCE_WALK.cost.max}), ${Math.round(ESSENCE_WALK.staminaCastPower*100)}% stronger, and its cooldown runs on as it was; a ready spell casts as usual; a recast refreshes the window. Aegis costs ${ESSENCE_WALK.costs.aegis}, and spent down too far for another it is locked for its whole cooldown. Not the disciplines. ${presetCastables().filter(c=>c.kind==='spell'&&!essenceExempt(c.id)).map(c=>`${SPELLS[c.id].name}: ${game.essencePrice(c.id)} stamina`).join(' · ')||'Slot a spell to see its cost.'}`:show.imbue?`${show.cooldown}s cooldown · lasts ${IMBUE.seconds}s · adds magic damage to every melee hit from your Focus alone: now +${wayfarerDamage(imbueAmount(save.stats?.Focus,characterStats(save).magicBonus))} a hit (before glyphs and spell-damage bonuses). Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`:show.brawler?`${show.cooldown}s cooldown · a brawler spell: its damage follows your melee damage, and it aims like a swing. Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`:show.vortex?`${game.spellCooldownFor(show).toFixed(1).replace(/\.0$/,'')}s cooldown · ${CRIPPLE_VORTEX.stamina} stamina · lasts ${CRIPPLE_VORTEX.duration}s · radius ${CRIPPLE_VORTEX.radius} · foes inside deal up to ${Math.round(CRIPPLE_VORTEX.cut*100)}% less, the full cut at their Cripple cap · a Cripple stack every ${CRIPPLE_VORTEX.trickle.every}s · you heal ${Math.round(CRIPPLE_VORTEX.leech*100)}% of the Cripple damage ticking inside, at most ${Math.round(CRIPPLE_VORTEX.healCap*100)}% of your health a second · grows with Finesse (stamina): its stacks tick for ${(game.spellPower(show,'stamina')*game.spellMul(show)*CRIPPLE_VORTEX.perStack*WAYFARER_DAMAGE.scale).toFixed(1)} each now. Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`:show.kneecap?`${game.spellCooldownFor(show).toFixed(1).replace(/\.0$/,'')}s cooldown · ${KNEECAPPER.stamina} stamina · power ${wayfarerDamage(game.spellPower(show,'stamina')*game.spellMul(show))} · reach ${KNEECAPPER.reach} · radius ${KNEECAPPER.radius} · lays ${KNEECAPPER.stacks} Cripple stacks, each ticking for ${(game.spellPower(show,'stamina')*game.spellMul(show)*KNEECAPPER.perStack*WAYFARER_DAMAGE.scale).toFixed(1)} · grows with Finesse (stamina), not Focus. Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`:show.id==='shadow-clone'?`${show.cooldown}s cooldown · lasts ${show.lifetime}s · hold to send it up to ${show.maxRange} tiles away · copies your blows at half damage.`:`${show.cooldown}s cooldown · power ${wayfarerDamage(show.damage)} · reach ${show.maxRange} · radius ${show.radius}. Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`));
  // What changes your spells: Focus, the Pairing, and the few constellation nodes that reach them (NODE_EFFECTS.spells).
  {const boosts=[show.scaling==='stamina'?`Finesse ${save.stats?.Finesse||1}: ${show.name} grows with Finesse (stamina) in Focus's place, as a Focus spell grows with Focus`:`Focus ${save.stats?.Focus||1}: +${wayfarerDamage(characterStats(save).magicBonus)} spell damage`],pr=activePairing(save);if(pr&&(pr.mods.spellDamage||pr.mods.cooldown))boosts.push(`Pairing ${pr.name}: ${pr.text}`);
   for(const bid of BRANCH_IDS){const b=BRANCHES[bid];for(const node of[b.mod,...b.caps]){const fx=NODE_EFFECTS[node.id];if(fx?.spells)boosts.push(`${node.name} (${b.name}, ${hasNode(save,node.id)?'learned':'not learned'}): ${fx.spells} Only while ${APERTURE_SKILLS[b.active].name} is active.`)}}
   const list=el('ul','arc-boosts');for(const t of boosts)list.append(el('li','',t));detail.append(el('small','arc-hint','What affects your spells:'),list,el('small','arc-hint','Other constellation entries change their own discipline, not your spells.'))}
  if(spellOpen(save,show.id))detail.append(...slotButtons(`spell:${show.id}`,()=>{arcanumFocus={branch:'spells',node:show.id}}));else detail.append(el('small','arc-why',storyWithheld(save,`spell:${show.id}`)?pathsReason(save,`spell:${show.id}`)||WORLD_WAIT:show.unlockTier?bandOpensText(save,show.unlockTier):`Opens at level ${EXPLORATION.gates[`spell:${show.id}`]?.level} (Exploration).`)); // release 365; progression Phase 3: Exploration's spells by level
  card.append(head,path,detail);sky.append(card)}
 for(const bid of BRANCH_IDS){const b=BRANCHES[bid],skill=APERTURE_SKILLS[b.active],rank=skillRank(save,skill.id),modOn=!!save.constellation.mods[b.mod.id],caps=branchCaps(save,bid),mastered=rank>=skill.maxRank,open=value>=skill.threshold;
  const card=el('section','arc-branch'+(open?'':' sealed'));card.dataset.branch=bid;
  const attr=CASTABLES[`skill:${skill.id}`]?.attr,head=el('header','arc-branch-head'),slotOf=inSlot(`skill:${skill.id}`)||(bid==='motion'?inSlot('skill:aerial-step'):null),bound=!!slotOf;if(attr){card.dataset.elem=attr;card.style.setProperty('--elem',ATTRIBUTES[attr].color)}head.append(el('h3','',b.name),...(attr?[elemBadge(attr)]:[]),el('span','arc-branch-state',`${bound?`◉ Slot ${slotOf.toUpperCase()} · `:''}${!open?`Opens at Aperture ${skill.threshold}`:caps.length===2?'Fully crowned':mastered?'Mastered':`${rank}/${skill.maxRank}`}`));if(bound)card.classList.add('bound');
  const path=el('div','arc-path'),detail=el('div','arc-detail');
  const nodes=[{id:'active',...(ALT_PASSIVES[skill.id]?.discipline?{ref:skill.id}:{}),name:skill.name,text:skill.description,state:rank>=skill.maxRank?'owned':rank>0?'partial':open?'ready':'locked',pips:[rank,skill.maxRank],cost:1,can:open&&rank<skill.maxRank,act:()=>learnRank(save,bid),verb:`Learn rank ${rank+1}`},
   {id:'mod',ref:b.mod.id,name:b.mod.name,text:b.mod.text,state:modOn?'owned':rank>0?'ready':'locked',cost:1,can:rank>0&&!modOn,act:()=>learnMod(save,bid),verb:'Learn'},
   ...b.caps.map(c=>capstoneOf(save,c)).map(c=>({id:c.id,ref:c.id,cap:true,name:c.name,text:c.text,...(c.kind?{kind:c.kind,lq:true,ref:null}:{}),/* Exploration's Long Quickening: no secondary form to show or swap */state:caps.includes(c.id)?'owned':modOn&&mastered?'ready':'locked',cost:2,can:modOn&&mastered&&!caps.includes(c.id),act:()=>chooseCap(save,bid,c.id),verb:'Crown with'})),
   ...(b.extras||[]).map(x=>{const own=!!save.constellation.mods[x.id];return{id:x.id,ref:x.id,extra:true,name:x.name,text:x.text,state:own?'owned':rank>0&&!worldWithheld(save,x.id)?'ready':'locked',cost:1,can:rank>0&&!own&&!worldWithheld(save,x.id)/* Phase 6: Casting Wind is a milestone's */,act:()=>learnExtra(save,bid,x.id),verb:'Learn'}}), // Tim 2026-11-19: the branch's on-cast / on-hit node (hit-cast-passives.ts)
   ...(bid==='motion'&&aerialDiscipline(save)?[(()=>{const A=APERTURE_SKILLS['aerial-step'],own=skillRank(save,'aerial-step')>0,ok=value>=EXPLORATION.aerialStep.aperture;return{id:'aerial',extra:true,aerial:true,kind:'cast',name:A.name,text:A.description,state:own?'owned':ok?'ready':'locked',cost:EXPLORATION.aerialStep.cost,can:ok&&!own,act:()=>learnAerialStep(save),verb:'Learn'}})()]:[])]; // progression Phase 3: in Exploration Aerial Step is a discipline of its own (Aperture 6, no prerequisite)
  // Release 359: a passive whose secondary form is chosen shows that form (name, text and kind).
  for(const n of nodes)if(n.ref&&altChosen(save,n.ref)){const A=ALT_PASSIVES[n.ref];Object.assign(n,{primaryName:n.name,primaryText:n.text,name:`${A.name} ⇄`,text:A.text,alt:true})}
  const focus=arcanumFocus?.branch===bid?nodes.find(n=>n.id===arcanumFocus.node):null;
  nodes.forEach((n,i)=>{if(i===1||i===2)path.append(el('i','arc-link'+(n.state!=='locked'?' lit':'')));if(i===2)path.append(el('div','arc-caps'));if(n.extra&&!nodes[i-1].extra)path.append(el('div','arc-caps arc-extras'));
   const node=el('button',`arc-node ${n.cap?'cap':i===0?'core':'mod'} ${n.state}${focus===n?' focus':''}`);node.type='button';node.setAttribute('aria-label',`${n.name}: ${n.state}`);
   const orb=el('span','arc-node-orb',n.cap?'✦':i===0?'✶':'◆');if(attr&&n.state!=='locked')orb.style.color=ATTRIBUTES[attr].color;node.append(orb,el('span','arc-node-name',`${n.name}${nodeKind(n,skill)[1]?' ⚡':''}`));
   if(n.pips){const pips=el('span','arc-pips');for(let k=0;k<n.pips[1];k++)pips.append(el('i',k<n.pips[0]?'on':''));node.append(pips)}
   node.onclick=()=>{arcanumFocus={branch:bid,node:n.id};openSkills(atShrine)};(i>=2?path.lastElementChild:path).append(node)});
  const show=focus||nodes.find(n=>n.can)||nodes[0];
  {const[label,active]=nodeKind(show,skill),tags=el('div','arc-tags');if(attr)tags.append(elemBadge(attr));tags.append(kindTag(label,active));detail.append(el('strong','',show.name),tags,el('p','',show.text));if(NODE_EFFECTS[show.ref]?.spells)detail.append(el('small','arc-hint',`Also affects your spells: ${NODE_EFFECTS[show.ref].spells}`))}
  // Release 359: the other form of a passive, and the button that swaps them (from Infinite III, once learned).
  if(show.ref&&ALT_PASSIVES[show.ref]){const A=ALT_PASSIVES[show.ref],learned=show.id==='active'?rank>0:show.state==='owned',open=altOpen(save,show.ref),withheld=worldWithheld(save,`${show.ref}:alt`),/* 2026-11-15: Quickening's own secondary form, Quickened Stride, once it has a rank */other=show.alt?{name:show.primaryName,text:show.primaryText,label:'Primary'}:{name:A.name,text:A.text,label:'Secondary'};
   const box=el('div','arc-alt');box.append(el('small','arc-hint',`${show.alt?'Secondary form in use.':'Primary form in use.'} ${other.label} form: ${other.name} — ${other.text}`));
   const swap=uiButton(`⇄ Use ${other.label.toLowerCase()}: ${other.name}`,()=>{const r=toggleAlt(save,show.ref);game.message=r.message;syncCharacterStats(save);persist();arcanumFocus={branch:bid,node:show.id};openSkills(atShrine)});
   if(!open||!learned){swap.disabled=true;swap.title=withheld?'Not found yet.':!open?bandOpensText(save,ALT_UNLOCK_TIER):'Learn it first.'}box.append(swap);if(withheld){const m=MILESTONE_FOR[`${show.ref}:alt`];box.append(el('small','arc-why',pathsReason(save,`${show.ref}:alt`)||(m?`Not found yet: a milestone. ${milestoneLine(m,featCount(save,m.key))}.`:'Not found yet: it waits out in the world.')))}else if(!open)box.append(el('small','arc-why',`Secondary forms open at the ${APERTURE_BANDS[ALT_UNLOCK_TIER].name} band of the Aperture${listenerGated(save,ALT_UNLOCK_TIER)?`, ${PATHS_WORDS.listener}`:''}.`));if(!(withheld&&WORLD_ROUTE_OF[`${show.ref}:alt`]==='R'&&!show.alt))detail.append(box)} // Phase 6: a reliquary's form stays unnamed until found
  if(show.can){const go=uiButton(`${show.verb} · ${show.cost} pt${show.cost>1?'s':''}`,()=>{const r=show.act();game.message=r.message;persist();arcanumFocus={branch:bid,node:show.id};openSkills(atShrine)});go.className='arc-go';detail.append(go)}
  // A learned discipline (or Aerial Step, a castable capstone) can go in slot A or B.
  const castId=show.id==='active'&&rank>0&&!show.alt?skill.id:show.aerial&&show.state==='owned'?'aerial-step':show.id==='aerial-step'&&!show.lq&&caps.includes('aerial-step')&&!show.alt?'aerial-step':null;
  if(castId)detail.append(...slotButtons(`skill:${castId}`,()=>{arcanumFocus={branch:bid,node:show.id}}));
  if(!show.can&&show.state==='locked')detail.append(el('small','arc-why',show.cap?(modOn?`Master ${skill.name} (${skill.maxRank} ranks) first.`:`Take ${b.mod.name} and master ${skill.name} first.`):show.aerial?`Opens at Aperture ${EXPLORATION.aerialStep.aperture}.`:show.extra&&worldWithheld(save,show.id)?pathsReason(save,show.id)||WORLD_WAIT/* Paths part 1: a world-withheld extra, not "Learn X first" */:show.id==='mod'||show.extra?`Learn ${skill.name} first.`:`Opens at Aperture ${skill.threshold}.`));
  card.append(head,path,detail);sky.append(card)}
 body.append(sky);
 const seen=Object.keys(PAIRINGS).filter(k=>save.magicSkills.pairingsSeen?.[k]);body.append(el('h3','',`Pairings · ${seen.length} of ${Object.keys(PAIRINGS).length} found`));
 for(const k of Object.keys(PAIRINGS)){if(!seen.includes(k))continue;const p=PAIRINGS[k],[x,y]=k.split('+');body.append(el('p','arc-pairing',`${p.name} (${ATTRIBUTES[x].name} + ${ATTRIBUTES[y].name}) — ${p.text}`))}
 if(seen.length<Object.keys(PAIRINGS).length)body.append(el('p','arc-why','Set two castables of different (or matching) attributes in slots B and C to find more.'));
 if(atShrine){const r=uiButton(`Respec everything · ${respecCost(save)} lumen dust (you have ${save.materials.lumenDust||0})`,()=>{const q=respec(save);game.message=q.message;persist();openSkills(true)});r.className='arc-respec';body.append(r)}
 arcanumFooter()}
// Paths (the progression view, part 1; paths.ts): the Arcanum's first sub-tab. Built only when opened (the menu pauses the game),
// redrawn after a compass tap; folded families draw their rows only when opened. It reads and points: "Point compass here" goes
// through chooseGuidance / compassPin exactly as the Journal's Leads do, so following from either is one state.
const pathsFolds=new Set();let pathsFoldsSet=false; // open folds, this session only (never saved)
function pathsCompass(c){if(c.follow)chooseGuidance({follow:c.follow});else if(c.pin){compassPin={rx:c.pin.rx,ry:c.pin.ry,name:c.pin.name};rememberGuidance()}const top=panel.scrollTop;openPaths();panel.scrollTop=top}
function pathsWhere(e){const bits=[];if(e.progress&&e.progress.need)bits.push(`${e.progress.n.toLocaleString("en-US")} of ${e.progress.need.toLocaleString("en-US")}`);
 if(e.at)bits.push(e.away?`${e.away} section${e.away===1?"":"s"} ${e.heading}`:"this section");else if(e.ring)bits.push(`${e.ring.toLocaleString("en-US")} sections out`);
 if(e.threat!=null)bits.push(`foes ×${e.threat.toFixed(1)}`);if(e.bold)bits.push("Bold");return bits.join(" · ")}
function pathsEntry(e,label=null){const st=PATHS.states[e.state],card=el('div',`item paths-entry paths-${e.state}`),head=el('strong','',`${st.glyph} ${e.name||'Not yet known'}`);
 card.append(head);if(label||e.route)card.append(el('small','paths-route',[label,PATHS.routes[e.route],e.kit?'for your kit':''].filter(Boolean).join(' · ')));
 if(e.hangs)card.append(el('small','arc-hint',`Hangs from ${e.hangs}.`));if(e.step)card.append(el('p','',e.step));const w=pathsWhere(e);if(w)card.append(el('small','arc-why',w));if(e.note)card.append(el('small','arc-hint',e.note));
 if(e.compass)card.append(uiButton(e.following?'Compass points here':'Point compass here',()=>pathsCompass(e.compass)));return card}
function openPaths(){const m=pathsModel(save,{here:{rx:game.rx,ry:game.ry}}),L=m.ladder;
 arcanumShell('paths',PATHS_WORDS.title,`${pathsHeaderText(m)}. ${PATHS_WORDS.intro}`);
 if(!m.header.exploration)body.append(el('p','options-note',`${PATHS_WORDS.classic} ${PATHS_WORDS.switchNote}`));
 {const card=el('section','item paths-ladder');card.append(el('h3','','The Ladder'),el('p','',L.next?`You stand at ${L.band}. Next: ${L.next.band}${L.next.listener?`, ${PATHS_WORDS.listener}`:L.next.need?`, ${L.next.need.toLocaleString("en-US")} Aperture more`:''}.`:`You stand at ${L.band}. Every band reached.`));
  if(L.chain.length){const ul=el('ul','paths-chain');for(const c of L.chain)ul.append(el('li',c.done?'done':'',`${c.done?'✓':'○'} ${c.text}`));card.append(ul)}
  if(L.opens.length)card.append(el('p','arc-hint',`Opens: ${L.opens.join(' · ')}.`));const w=pathsWhere(L);if(w)card.append(el('small','arc-why',w));
  if(L.compass)card.append(uiButton(L.following?'Compass points here':'Point compass here',()=>pathsCompass(L.compass)));body.append(card)}
 if(m.next.length||m.longRoad){body.append(el('h3','','Next for you'));for(const e of m.next)body.append(pathsEntry(e));if(m.longRoad)body.append(pathsEntry(m.longRoad,'The long road'))}
 if(m.extra.length){const d=el('details','paths-fold');d.append(el('summary','',`Extra routes · ${m.extra.length}`));for(const e of m.extra)d.append(pathsEntry(e));body.append(d)}
 if(!pathsFoldsSet){pathsFoldsSet=true;const f=m.families.find(F=>F.counts.next);if(f)pathsFolds.add(f.id)}
 for(const F of m.families){const d=el('details','paths-fold'),c=F.counts,sum=el('summary','',[F.title,`${c.yours} yours`,c.next?`${c.next} next`:'',c.rumoured?`${c.rumoured} rumoured`:'',c.known?`${c.known} distant`:'',c.silhouette?`${c.silhouette} unknown`:''].filter(Boolean).join(' · '));d.append(sum);
  const fill=()=>{if(d.dataset.built)return;d.dataset.built='1';if(F.held.length)d.append(el('p','paths-held',F.held.map(h=>`● ${h.name}`).join('   ')));for(const e of F.entries)d.append(pathsEntry(e));if(!F.entries.length)d.append(el('p','arc-hint','Nothing more is known here yet.'))};
  if(pathsFolds.has(F.id)){d.open=true;fill()}d.addEventListener('toggle',()=>{if(d.open){pathsFolds.add(F.id);fill()}else pathsFolds.delete(F.id)});body.append(d)}
 {const box=el('section','item paths-summary');box.append(el('h3','','Also'));for(const S of m.summaries){box.append(el('p','',`${S.title}: ${S.owned} of ${S.total}${S.seen?` · ${S.seen} seen, not yet slain`:''}`));for(const e of S.steps)box.append(pathsEntry(e))}body.append(box)}
 arcanumFooter()}
// Release 295: armor glyphs change health and stamina, so the Wayfarer's maxima follow them at once.
// Release 335 (Tim: "the arcanum... glyphs that appear don't reflect the... spells that are actively selected for that preset"):
// what the active preset casts: slots A and B, then a castable bound to its Build button.
function presetCastables(){return[...new Set(SLOTS.map(q=>slotted(save,q)).filter(Boolean))]} // release 874: A, B and C
function syncArmorGlyphs(){syncCharacterStats(save);game.player.maxStamina=save.maxStamina;game.player.hp=Math.min(game.player.hp,save.maxHp);game.sync?.()}
// Glyphs: tap a socket, then tap a glyph tile to set it; resonating pairs glow.
function openGlyphs(){arcanumShell('glyphs','Glyphs',`Glyph dust ${save.glyphDust||0}. Tap a socket, then a glyph to set it.`,["How glyphs work",["The same glyph acts differently in a weapon, a tool, a spell, an Aperture skill or armor; armor glyphs give steady bonuses.","Two glyphs in one host can wake a Resonance.","Glyphs always come back out intact."]]); // menus phase 2: the title matches its tab
 // one spell host per slotted spell (release 113); describeHost reads the readied spell, so it is set per host below
 const slotSpells=[...new Set(presetCastables().filter(c=>c.kind==='spell').map(c=>c.id))],spellIds=slotSpells,readied=save.equippedSpell; // release 335: only the active preset's spells (A, B and its Build button); none when it holds none
 for(const id of spellIds)save.spellGlyphs[id]||=Array(SPELL_SOCKETS).fill(null);
 // Release 297: an Aperture skill slotted in A or B has its own two sockets (glyphs.ts SKILL_GLYPHS).
 const slotSkills=[...new Set(presetCastables().filter(c=>c.kind==='skill').map(c=>c.id))];for(const id of slotSkills)save.spellGlyphs[`skill:${id}`]||=Array(SPELL_SOCKETS).fill(null);
 const hosts=[['melee','Primary',save.equipment.primary,save.equipment.primary?.glyphs],['tool','Tool',save.equipment.secondary,save.equipment.secondary?.glyphs],['armor','Armor',save.equipment.armor,save.equipment.armor?.glyphs],...spellIds.map(id=>[`spell:${id}`,'Spell',SPELLS[id],save.spellGlyphs[id]]),...slotSkills.map(id=>[`skill:${id}`,'Skill',APERTURE_SKILLS[id],save.spellGlyphs[`skill:${id}`]])];
 const altar=el('div','arc-altar');
 for(const[host,label,item,sockets]of hosts){const isSpell=host.startsWith('spell:');if(isSpell)save.equippedSpell=host.slice(6);const isSkill=host.startsWith('skill:'),d=isSkill?{glyphs:(sockets||[]).filter(Boolean).map(id=>({id,name:GLYPHS[id].name,text:GLYPHS[id].text.skill})),resonances:[],notes:duplicateGlyphNotes(sockets,'skill')}:sockets?.length?describeHost(save,isSpell?'spell':host):{glyphs:[],resonances:[]};save.equippedSpell=readied;const lit=d.resonances.length>0,card=el('section','arc-host'+(lit?' resonant':''));
  card.append(el('small','arc-host-label',label),el('strong','',item?.name||'Nothing equipped'));
  const ring=el('div','arc-socket-row');
  if(!sockets?.length)ring.append(el('span','arc-empty',item?'No sockets.':'Equip one to set glyphs.'));
  else{const gear=LAYOUT_HOSTS.includes(host),fifth=el('div','arc-socket-row arc-fifth-row');/* 2026-11-30 (Tim): the fifth socket (glyphs.ts FIFTH_SOCKET) is not drawn until it opens, then on its own row below the four; a glyph a save already holds there is drawn there, to be taken out */
   sockets.forEach((g,i)=>{const extra=gear&&i>=FIFTH_SOCKET.index;if(extra&&!socketShown(save,item,i))return;const shut=extra&&!socketOpen(save,i),sel=arcanumSocket&&arcanumSocket.host===host&&arcanumSocket.index===i,b=el('button','arc-socket'+(g?' filled':'')+(sel?' focus':'')+(shut?' locked':''),g?GLYPHS[g].sigil:'');b.type='button';if(g)b.style.setProperty('--glyph',GLYPHS[g].color);b.setAttribute('aria-label',`${label} socket ${i+1}: ${g?GLYPHS[g].name:'empty'}${shut?' (locked)':''}`);if(shut)b.title=FIFTH_SOCKET.hint;b.onclick=()=>{arcanumSocket=sel?null:{host,index:i};openGlyphs()};(extra?fifth:ring).append(b)});
   card.append(ring);if(fifth.children.length)card.append(fifth);
   if(gear&&sockets.length>FIFTH_SOCKET.index&&sockets[FIFTH_SOCKET.index]&&!socketOpen(save,FIFTH_SOCKET.index))card.append(el('small','arc-lock-hint',`This glyph still works; taken out, it waits for the fifth socket to open. ${FIFTH_SOCKET.hint}`))}
  if(!sockets?.length)card.append(ring);
  if(LAYOUT_HOSTS.includes(host)&&sockets?.length){const row=el('div','arc-layout');row.append(uiButton('Save layout',()=>{const r=saveGlyphLayout(save,host);game.message=r.message;persist();openGlyphs()}));if(save.glyphLayouts?.[host])row.append(uiButton('Apply saved layout',()=>{const r=applyGlyphLayout(save,host);game.message=r.message;if(host==='armor')syncArmorGlyphs();persist();openGlyphs()}));card.append(row)} // release 295
  for(const q of d.glyphs)card.append(el('p','arc-glyph-line',`${GLYPHS[q.id].sigil} ${q.name}: ${q.text}`));
  for(const n of d.notes||[])card.append(el('small','arc-lock-hint',n)); // glyphs.ts DUPLICATE_GLYPH_NOTE: a second copy that adds nothing
  for(const r of d.resonances)card.append(el('p','arc-reso-line',save.glyphCodex.resonances[r.id]?`✦ ${r.name}: ${r.text}`:'✦ These glyphs hum together. Use them to learn what they make.'));
  altar.append(card)}
 body.append(altar);
 const target=arcanumSocket,hostKey=target?(target.host.startsWith('spell:')?target.host.slice(6):target.host):null,current=target?hosts.find(h=>h[0]===target.host)?.[3]?.[target.index]:null;
 const hint=el('p','arc-hint',target?`Choose a glyph for the ${target.host==='melee'?'primary':target.host==='armor'?'armor':target.host.startsWith('spell:')?SPELLS[target.host.slice(6)].name:target.host.startsWith('skill:')?APERTURE_SKILLS[target.host.slice(6)]?.name||'skill':target.host} socket ${target.index+1}${current?`, or clear ${GLYPHS[current].name}`:''}.`:'Tap a socket above to start setting glyphs.');body.append(hint);
 if(target&&current){const clear=uiButton(`Clear ${GLYPHS[current].name}`,()=>{const r=socketGlyph(save,hostKey,target.index,null);game.message=r.message;if(hostKey==='armor')syncArmorGlyphs();persist();openGlyphs()});clear.className='arc-go';body.append(clear)}
 const pouch=el('div','arc-tiles');
 for(const id of GLYPH_IDS){const known=save.glyphCodex.glyphs[id],n=save.glyphs[id]||0,t=el('div','arc-tile'+(known?'':' unknown')+(target&&known&&n>0&&glyphFitsHost(id,hostKey)?' pickable':''));t.style.setProperty('--glyph',GLYPHS[id].color);
  t.append(el('span','arc-tile-sigil',known?GLYPHS[id].sigil:'?'),el('strong','',known?GLYPHS[id].name:'Unknown'),el('small','',known?`×${n}`:'Find one to learn it'));
  if(known){const more=el('details','arc-tile-more'),sum=el('summary','','Effects');more.append(sum,el('p','',`Weapon: ${GLYPHS[id].text.melee}`),el('p','',`Tool: ${GLYPHS[id].text.tool}`),el('p','',`Spell: ${GLYPHS[id].text.spell}`),el('p','',`Armor: ${GLYPHS[id].text.armor}`),el('p','',`Skill: ${GLYPHS[id].text.skill}`));const ins=uiButton(`Inscribe · ${glyphDustCost(id)} dust`,()=>{const r=craftGlyph(save,id);game.message=r.message;persist();openGlyphs()});more.append(ins);t.append(more)}
  if(target&&known&&n>0&&!glyphFitsHost(id,hostKey))t.append(el('small','arc-lock-hint',GLYPHS[id].text[hostKey.startsWith('skill:')?'skill':'spell'])); // glyphs.ts glyphFitsHost: Gathered Breath is not offered to a spell or skill
  else if(target&&known&&n>0){const set=uiButton('Set here',()=>{const r=socketGlyph(save,hostKey,target.index,id);game.message=r.message;if(hostKey==='armor')syncArmorGlyphs();persist();arcanumSocket=null;openGlyphs()});set.className='arc-go';t.append(set)}
  pouch.append(t)}
 body.append(el('h3','','Glyph pouch'),pouch);
 const found=Object.keys(RESONANCES).filter(id=>save.glyphCodex.resonances[id]);body.append(el('h3','',`Resonances · ${found.length} of ${Object.keys(RESONANCES).length}`));
 const rs=el('div','arc-resos');for(const[id,r]of Object.entries(RESONANCES)){const k=save.glyphCodex.resonances[id],q=el('div','arc-reso'+(k?' known':''));q.append(el('strong','',k?`✦ ${r.name}`:'✧ Undiscovered'),el('small','',k?`${GLYPHS[r.pair[0]].sigil} ${GLYPHS[r.pair[0]].name} + ${GLYPHS[r.pair[1]].sigil} ${GLYPHS[r.pair[1]].name} — ${r.text}`:'Pair glyphs in one host and use it to find out.'));rs.append(q)}
 body.append(rs);
 // Release 529: triads, three different glyphs in one host (armor resonates only through these).
 {const tf=Object.keys(TRIADS).filter(id=>save.glyphCodex.resonances[id]);body.append(el('h3','',`Triads · ${tf.length} of ${Object.keys(TRIADS).length}`));const ts=el('div','arc-resos');for(const[id,r]of Object.entries(TRIADS)){const k=save.glyphCodex.resonances[id],q=el('div','arc-reso'+(k?' known':''));q.append(el('strong','',k?`✦ ${r.name}`:'✧ Undiscovered'),el('small','',k?`${r.pair.map(g=>`${GLYPHS[g].sigil} ${GLYPHS[g].name}`).join(' + ')} — ${r.text} In armor: ${r.armorText}`:'Set three different glyphs in one three-socket weapon, tool or armor and use it to find out.'));ts.append(q)}body.append(ts)}
 // Release 733: Tesseract glyphs (tesseracts.ts), one of a kind, three set at once; tap a slot, then a glyph to set it there.
 {ensureTesseracts(save);const T=save.tesseracts;body.append(el('h3','',`Tesseract glyphs · ${T.slots.filter(Boolean).length} of ${TESSERACTS.slots} set`));
  body.append(el('p','arc-hint','One-of-a-kind glyphs from labyrinth vaults and deep in the Pentagon: each has four lines, bonuses and costs. Each is Melee, Magic, Vitality or Motion, and its class tells you what its costs will be; the best carry one hard curse. Three can be set at once, and they work wherever you go.'));
  const row=el('div','arc-socket-row');T.slots.forEach((u,i)=>{const g=T.owned.find(q=>q.uid===u),K=g&&TESSERACTS.kinds[g.kind],b=el('button','arc-socket'+(g?' filled':'')+(tessSlot===i?' focus':''),g?K.sigil:'');b.type='button';if(g)b.style.setProperty('--glyph',K.color);b.setAttribute('aria-label',`Tesseract slot ${i+1}${g?`: ${g.name}`:''}`);b.onclick=()=>{tessSlot=tessSlot===i?null:i;openGlyphs()};row.append(b)});body.append(row);
  if(tessSlot!==null&&T.slots[tessSlot]){const c=uiButton('Clear this slot',()=>{const r=setTesseract(save,tessSlot,null);game.message=r.message;syncArmorGlyphs();persist();openGlyphs()});c.className='arc-go';body.append(c)}
  const list=el('div','arc-tiles');
  for(const g of T.owned){const K=TESSERACTS.kinds[g.kind],on=T.slots.includes(g.uid),t=el('div','arc-tile'+(on?' pickable':''));t.style.setProperty('--glyph',K.color);t.append(el('span','arc-tile-sigil',K.sigil),el('strong','',g.name),el('small','',on?'Set':g.from||''));{const c=el('p','tess-line',tesseractClassText(g));c.style.color=K.color;t.append(c)}/* roll 3: its class, and what its costs will be */
   for(const l of g.lines)t.append(el('p',l.bad||l.k==='selfHarm'?'tess-line tess-bad':'tess-line tess-good',tesseractLine(l)));
   if(!on){const at=tessSlot!==null?tessSlot:T.slots.indexOf(null),set=uiButton(at>=0?(tessSlot!==null?'Set here':'Set'):'Slots full',()=>{if(at<0)return;const r=setTesseract(save,at,g.uid);game.message=r.message;tessSlot=null;syncArmorGlyphs();persist();openGlyphs()});set.className='arc-go';if(at<0)set.disabled=true;t.append(set)}
   const sh=uiButton(tessShatter===g.uid?`Tap again: shatter for ${TESSERACTS.dust} dust`:'Shatter',()=>{if(tessShatter!==g.uid){tessShatter=g.uid;openGlyphs();return}const r=shatterTesseract(save,g.uid);tessShatter=null;game.message=r.message;syncArmorGlyphs();persist();openGlyphs()});t.append(sh);
   list.append(t)}
  if(!T.owned.length)list.append(el('p','arc-why','None yet. They lie in labyrinth vaults and deep in the Pentagon; the gold ground cue points the way to one.'));
  body.append(list)}
 arcanumFooter()}
// Creature Echoes (release 99): defeated creatures' signature moves set into three notches.
function openEchoes(){const used=notchesUsed(save.echoes.equipped);
 arcanumShell('echoes',`Echoes`,`${used} of ${NOTCHES} notches set.`,["What an Echo is",["An Echo is a defeated creature’s signature move, carried in you.","It triggers on your own dodges, jumps, hits, kills, wounds, casts and shots.","Guardians always leave theirs."]]); // menus phase 2: the title matches its tab
 body.append(el('p','arc-notches',`Notches ${'◆'.repeat(used)}${'◇'.repeat(Math.max(0,NOTCHES-used))}`));
 const grid=el('div','arc-grid');
 for(const id of ECHO_IDS){const e=ECHOES[id],owned=save.echoes.owned[id],on=save.echoes.equipped.includes(id),creature=e.creature||MONSTER_PACK[id]?.name||id,c=el(owned?'button':'div','arc-card echo-card'+(on?' on':'')+(owned?'':' unknown'));if(owned)c.type='button';
  c.append(el('span','arc-card-sigil','◆'.repeat(e.cost)),el('strong','',owned?e.name:'Unknown Echo'),el('small','',owned?`${creature} — ${e.text}`:(e.taken||`Defeat a ${creature} to take it.`)));
  if(owned){c.append(el('em','arc-state',on?'Set — tap to set aside':`Tap to set · ${e.cost} notch${e.cost===1?'':'es'}`));c.onclick=()=>{const r=toggleEcho(save,id);game.message=r.message;persist();openEchoes()}}
  grid.append(c)}
 body.append(grid);arcanumFooter()}
// Release 363: the Transit Lattice. Passive forms and Echoes drawn in from other histories hold here beyond the usual rules.
// Release 575 (Tim: "split it up a little bit... passives based on the skill that they benefit... force channel... quickening...
// all the passives that are associated with that specific skill can just be underneath it... click on it... expand... the all
// view... the passive tab... echoes could be a separate subtab... these are just the passes for spells... skills... general"):
// three views. Passives: the passive slots, then the choices folded by what they serve (each skill's modifier and capstones in
// both forms, then Spells, Tools and General: what is always on), each fold saying how many of its passives are set. Echoes:
// the Echo slots and Echoes. All: everything in one list, as before.
const LATTICE_VIEWS=[['passives','Passives'],['echoes','Echoes'],['all','All']],latticeFolds=new Set();let latticeView='passives';
function openLattice(view=latticeView){latticeView=view;const L=ensureLattice(save),open=latticeOpen(save),cost=nextSlotCost(save);
 arcanumShell('lattice','Transit Lattice',latticeCountLine(save));/* 2026-11-30: the count, and the rule as it is (once per Gate), not release 363's per-kill rule */
 body.append(el('p','arc-lore',LATTICE_LORE));
 if(!open){body.append(el('p','arc-why',latticeWhy(save)));arcanumFooter();return}
 const views=el('div','codex-tabs arc-subtabs lattice-views');for(const[id,label]of LATTICE_VIEWS){const b=uiButton(label,()=>openLattice(id));if(id===view)b.setAttribute('aria-current','page');views.append(b)}body.append(views);
 const held=latticePassives(save),echoes=latticeEchoes(save),rerun=(r)=>{game.message=r.message;syncCharacterStats(save);persist();openLattice()};
 const passiveCard=(key,showUnknown)=>{const field=String(key).startsWith('field:'),f=field?fieldForm(key):passiveForm(key),on=held.includes(key);if(!f)return null;
  const shut=!on&&worldWithheld(save,key),mile=shut&&MILESTONE_FOR[key];if(shut&&!mile)return null; // Phase 6: a reliquary's pick stays unnamed until found; a milestone's shows its count
  const known=!shut&&(field||hasNode(save,f.id));if(!known&&!showUnknown)return null;
  const working=!field&&f.alt===altChosen(save,f.id),c=el('button','arc-card'+(on?' on':'')+(known?'':' unknown'));c.type='button';
  c.append(el('strong','',field?`${f.name} · only in the Lattice`:`${f.name}${f.alt?' · secondary':' · primary'}`),el('small','',f.text),el('em','arc-state',mile?`Not found yet: ${milestoneLine(mile,featCount(save,mile.key))}`:!known?'Learn it in the constellation first':on?'In the Lattice — tap to clear':working?'Already working (your chosen form)':'Tap to draw it in'));
  if(!known||(working&&!on))c.disabled=true;c.onclick=()=>rerun(toggleLatticePassive(save,key));return c};
 const echoCard=(id)=>{const e=ECHOES[id],on=echoes.includes(id),notched=save.echoes.equipped.includes(id),c=el('button','arc-card echo-card'+(on?' on':''));c.type='button';c.append(el('strong','',e.name),el('small','',e.text),el('em','arc-state',on?'In the Lattice — tap to clear':notched?'Already set in your notches':'Tap to draw it in (no notches used)'));if(notched&&!on)c.disabled=true;c.onclick=()=>rerun(toggleLatticeEcho(save,id));return c};
 const slotsBox=(kind)=>{const slots=latticeSlots(save,kind),set=kind==='echo'?echoes:held,box=el('section','arc-branch arc-lattice');box.append(el('h3','',kind==='echo'?`Echo slots · ${set.length}/${slots}`:`Passive slots · ${set.length}/${slots}`));
  for(let i=0;i<slots;i++){const key=set[i],row=el('div','arc-slot');if(key){const f=kind==='echo'?{name:ECHOES[key]?.name,text:ECHOES[key]?.text}:passiveForm(key);row.append(el('strong','',`◈ ${f?.name||key}${kind==='passive'&&f?.alt?' (secondary)':''}`),el('small','',` ${f?.text||''} `),uiButton('Clear',()=>rerun(kind==='echo'?toggleLatticeEcho(save,key):toggleLatticePassive(save,key))))}else row.append(el('span','','◇ Empty'));box.append(row)}
  if(L.extra[kind]<TRANSIT_LATTICE.extra[kind]){const b=uiButton(cost===null?'No more slots':`Unlock another ${kind==='echo'?'Echo':'passive'} slot · ${cost} coordinates (${L.coordinates} held)`,()=>rerun(unlockSlot(save,kind)));if(cost===null||L.coordinates<cost){b.disabled=true;b.title=`${L.coordinates} held`}box.append(b)}
  return box};
 const echoChoices=(box)=>{const choices=el('div','arc-grid');for(const id of ECHO_IDS)if(save.echoes.owned[id])choices.append(echoCard(id));if(!choices.children.length)box.append(el('small','arc-why','Take an Echo first: guardians and great beasts leave theirs.'));box.append(choices)};
 if(view==='passives'){body.append(slotsBox('passive'));
  body.append(el('h3','lattice-head','Skills'));for(const g of latticePassiveGroups()){if(!g.skill&&!body.querySelector('.lattice-head.more'))body.append(el('h3','lattice-head more','Spells, tools and the rest'));const cards=g.keys.map((k)=>passiveCard(k,true)).filter(Boolean),set=g.keys.filter((k)=>held.includes(k)).length,known=cards.filter((c)=>!c.classList.contains('unknown')).length,d=el('details','arc-branch lattice-group'+(set?' on':''));d.dataset.group=g.id;if(latticeFolds.has(g.id))d.open=true;d.ontoggle=()=>{d.open?latticeFolds.add(g.id):latticeFolds.delete(g.id)};
   const sum=el('summary','',`${set?'◈':'◇'} ${g.title}`);sum.append(el('small','',`${g.sub?` · ${g.sub}`:''} · ${known}/${cards.length} known${set?` · ${set} set`:''}`));const grid=el('div','arc-grid');grid.append(...cards);d.append(sum,grid);body.append(d)}}
 else if(view==='echoes'){const box=slotsBox('echo');echoChoices(box);body.append(box)}
 else for(const kind of LATTICE_KINDS){const box=slotsBox(kind);if(kind==='passive'){const choices=el('div','arc-grid');for(const key of[...PASSIVE_KEYS,...FIELD_KEYS,...TOOL_FORM_KEYS]){const c=passiveCard(key,false);if(c)choices.append(c)}
   if(!choices.children.length)box.append(el('small','arc-why','Learn constellation passives first (Spells & Constellation); either form of a passive you know can be drawn in.'));box.append(choices)}else echoChoices(box);body.append(box)}
 arcanumFooter()}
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
function openForge(){pauseForOverlay();if(pausePanel.open)pausePanel.close();body.replaceChildren(sectionHeadEl('pack'),packTabBar('forge'));const h=document.createElement('h2'),who=document.createElement('p'),intro=document.createElement('p');h.textContent='Forge';who.className='panel-subtitle';who.textContent='Sela’s';/* menus phase 2: the title matches its tab, Sela's as the subtitle */intro.textContent=`Weapon Spheres ${save.materials.weaponSphere||0} · Armor Spheres ${save.materials.armorSphere||0}. Rank cost rises by one sphere each step; affixes and identity are preserved.`;body.append(h,who,intro);for(const slot of ['primary','secondary','armor','charm']){const item=save.equipment[slot];if(!item)continue;const cost=upgradeCost(item,save),/* release 457 */row=document.createElement('div'),title=document.createElement('strong'),rows=cost.eligible?forgePreview(save,slot,'upgrade'):null/* 2026-11-18: the smith's before → after (game.ts forgePreview), every stat coloured */,preview=rows?previewRows(rows):gearStatList(gearReadout(save,slot,item));row.className='item';title.textContent=`${slot.toUpperCase()} · ${item.name} +${item.upgradeRank||0}`;row.append(title,preview,(cost.eligible?fixedWidth:(q)=>q)(ctl(uiButton(upgradeLabel(cost),()=>{game.upgradeEquipmentSlot(slot);persist();openForge()}),'go'))/* menus phase 5: Strengthen in one width; a limit's words keep the full line */);body.append(row)}if(whipRecipeOpen(save)){const row=document.createElement('div'),t=document.createElement('strong');row.className='item';t.textContent=`Braid a ${DRIVERS_WHIP.name} · ${WHIP_RECIPE.cinderIron} cinder iron, ${WHIP_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton('Braid',()=>{game.forgeWhip();persist();openForge()}));body.append(row)} // the Driver's Whip, once its post was found (drivers-whip.ts WHIP_RECIPE)
  if(compassRecipeOpen(save)){const row=document.createElement("div"),t=document.createElement("strong");row.className="item";t.textContent=`Shape an ${COMPASS_NAME} · ${COMPASS_RECIPE.cinderIron} cinder iron, ${COMPASS_RECIPE.lumenDust} lumen dust`;row.append(t,uiButton("Shape",()=>{game.forgeCompass();persist();openForge()}));body.append(row)} // the Architect's Compass, once its cairn was found (architects-compass-find.ts)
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
 const iron=document.createElement('div');iron.className='item';iron.textContent=`Cinder Iron ${save.materials.cinderIron||0} · weapon +${save.weaponLevel||0}`;iron.append(uiButton('Reinforce weapon · 3 iron',()=>{game.upgrade();persist();openForge()}),uiButton(`Smelt weapon sphere · ${SMELT.cost} iron`,()=>{game.message=smeltSphere(save,'weaponSphere').message;persist();openForge()}),uiButton(`Smelt armor sphere · ${SMELT.cost} iron`,()=>{game.message=smeltSphere(save,'armorSphere').message;persist();openForge()}));body.append(iron,salvageYieldPicker(openForge)); // release 259: moved here from the Pack; 383: smelting; 2026-11-18: what salvage yields
 body.append(uiButton('Resume',resume));if(!panel.open)panel.showModal()}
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
  if (o.kind === "visceraAltar") { const d = declaredMode(save); description.textContent += ` You hold ${visceraHeld(save)} Divine Viscera.${o.stairDais ? (d ? ` Chosen for your next climb: ${SKY_MODES.names[d]}.` : " Nothing is chosen: the sky will decide your next climb.") : ""}`; } // 2026-11-30: the count, on every dais
  body.append(title);
  if (description.textContent) body.append(description);
  for (const action of validActions(o, save)) {
      const labels = {
        speak: o.elder ? "Listen" : "Speak",
        touch: (o.kind === "watcherTomb" && o.actionLabels?.touch) || "Touch", // WATCHER_REFOLD: the shrine's own label
        chip: "Chip stone",
        dig: "Dig",
        trade: "Trade",
        retrain: `Retrain stats (${STAT_RESPEC.marks} marks)`, // release 347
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
        uiButton(labels[action] || o.actionLabels?.[action] || (/^rerun(:\d+)?$/.test(action) ? rerunLabel(save, game.areaId(), action === "rerun" ? 1 : Number(action.split(":")[1])) : null) || skylandLabel(action, save) || (/^descend:\d+$/.test(action) ? (action === 'descend:1' ? 'Descend · floor 1' : `Descend · checkpoint, floor ${action.slice(8)}`) : null) || action, () =>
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
