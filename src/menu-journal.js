// The Journal's pages (moved out of main.ts, code only): the Quests page (activeQuests and questBoard, the one list the compass's
// hold menu also reads; renderQuests and its Main arcs, Relic hunts, Deep and Done pages; the Watcher, the Listener and the Stories
// pages) and World (openWorld, openJournal, the Chronicle, Regions, Lore with the Reciter's Tome and how-to pages, the Map key, the
// Bestiary and a creature's page, with CODEX and the lore tables they draw on). The pure helpers are in atlas-view.ts
// (QUEST_PAGE, WORLD_PAGE, BESTIARY). questPointed, questPoint and questTrackedOther stay in main.ts with the compass's guidance.
import { surveyorComplete, SURVEYOR, SURVEYOR_NOTES } from "./surveyor.js?v=r1576-4ffd8866bdf4";
import { DAMAGE_REDUCTION } from "./stages.js?v=r1576-4ffd8866bdf4"; // the resistance curve's soft cap and cap, shown as they are
import { ensureMarginalia, MARGINALIA } from "./marginalia.js?v=r1576-4ffd8866bdf4";
import { drawPentagonSigilIcon, drawWaymarkIcon, drawCreatureFigure } from "./renderer.js?v=r1576-4ffd8866bdf4";
import { closeViewLookSet } from "./close-view.js?v=r1576-4ffd8866bdf4";
import { syncCharacterStats } from "./game.js?v=r1576-4ffd8866bdf4";
import { VISCERA_GUIDE, visceraGuide } from "./skylands.js?v=r1576-4ffd8866bdf4";
import { RELIC_LEADS, relicKindsFound, hunterProgress, RELIC_HUNTER, guideOf, RELIC_HUNT, LEAD_VIEW, leadView, setLeadView } from "./relic-hunter.js?v=r1576-4ffd8866bdf4";
import { regionWords, regionStatus } from "./region-leads.js?v=r1576-4ffd8866bdf4";
import { relicPickList, pickRelicHunt, relicHuntNow, relicCatalogue } from "./relic-hunter-run.js?v=r1576-4ffd8866bdf4"; // 2026-12-21: the relic hunt picker; 2026-12-23: the hunt in one place
import { calcineLeads } from "./calcine.js?v=r1576-4ffd8866bdf4";
import { rescueGuidance, HATCHLING } from "./hatchling.js?v=r1576-4ffd8866bdf4";
import { CREATURE_TRAITS } from "./combat.js?v=r1576-4ffd8866bdf4";
import { PACK_KINDS, MONSTER_PACK, ATTACK_MODULES, MOVEMENT_MODES, BRAINS, isPackKind } from "./monster-pack.js?v=r1576-4ffd8866bdf4";
import { scaledGearNames } from "./items.js?v=r1576-4ffd8866bdf4";
import { ROOF_KINDS, ROOF_DWELLERS } from "./roof-dwellers.js?v=r1576-4ffd8866bdf4";
import { farQuestInfo } from "./far-realms.js?v=r1576-4ffd8866bdf4";
import { drawPackFigure } from "./monster-render.js?v=r1576-4ffd8866bdf4";
import { hashSeed } from "./random.js?v=r1576-4ffd8866bdf4";
import { ensureReciters, libraryBooks, setReciterMode, resetReciter } from "./travelers.js?v=r1576-4ffd8866bdf4";
import { compendium, howToPage } from "./progression.js?v=r1576-4ffd8866bdf4";
import { milestonesUnderWay } from "./world-routes.js?v=r1576-4ffd8866bdf4";
import { THREAD_REWARDS, SEEDED_IDS, carrierOf, threadReward, storyWithheld, QUESTS } from "./quests.js?v=r1576-4ffd8866bdf4";
import { deedsKnown } from "./hidden-deeds.js?v=r1576-4ffd8866bdf4";
import { questLeads } from "./quest-places.js?v=r1576-4ffd8866bdf4";
import { rumourLeads } from "./leads.js?v=r1576-4ffd8866bdf4";
import { ARCANA_UNLOCKS, arcanaHas, READING_ORDER, inArcanaHome, READINGS, ensureLore, bookProgress, readingKnown } from "./lore.js?v=r1576-4ffd8866bdf4";
import { MAP_KEY, MAP_KEY_GROUPS, MAP_KEY_ICON, drawMapKeyIcon } from "./atlas-view.js?v=r1576-4ffd8866bdf4"; // World → Map key (2026-12-18)
import { QUEST_PAGE, questKind, questWhere, questGroups, questTabsShown, questTabPick, questTracked, WORLD_PAGE, worldTabPick, questModeOf, worldModeOf, journalSection, atlasPlaces, ATLAS_ZOOM, bestiaryRow, portraitCrop, BESTIARY, bestiaryCategories, bestiaryCounts, bestiaryKeeps, bestiaryGroups, bestiaryLine, bestiaryKillLine, MENU_SEEN, menuNew, questSeenKey, storySeenKey } from "./atlas-view.js?v=r1576-4ffd8866bdf4";
import { GLIMPSE_ORDER, glimpseAllowed, witnessedGlimpses, GLIMPSES } from "./glimpses.js?v=r1576-4ffd8866bdf4";
import { RESEARCH, bestiaryLoreTiers, bestiaryPlainLine, bestiaryMoves, bestiaryNature, bestiaryDeep, researchGreat, researchKills, researchRank, researchNext } from "./bestiary-lore.js?v=r1576-4ffd8866bdf4"; // the Bestiary's lore and research ranks
import { paintRule } from "./glimpse-render.js?v=r1576-4ffd8866bdf4";
import { CAPTURE_SCENES, captureScenesOf, seenCaptureScenes } from "./capture-scenes.js?v=r1576-4ffd8866bdf4"; // the capture scenes seen: replayed from the Bestiary
import { HUNTS, activeHunt, huntBoardOpen, huntDetail, huntGate, huntPin, huntName, huntable } from "./hunts.js?v=r1576-4ffd8866bdf4"; // the hunt board: its lead on the Quests page, and posting from a creature's page
import { eldersHeard, elderProgress, ruleRows } from "./elders.js?v=r1576-4ffd8866bdf4";
import { trioTomeBook } from "./infinite-trio.js?v=r1576-4ffd8866bdf4"; // the Infinite Trio (2026-12-29)
import { questingBeastHoldNote } from "./questing-beast.js?v=r1576-4ffd8866bdf4";
import { ensureFarArray, relaysUntilReturn, piecesToUnlock, relaysUntilMove, LISTENER_CYCLE, piecesNeeded, BOONS, relayLean, listenerForm, listenerCycle, LISTENER_RETURN, chooseBoon, chooseEnding } from "./far-array.js?v=r1576-4ffd8866bdf4";
import { sceneDefinition, replayableScenes } from "./scenes.js?v=r1576-4ffd8866bdf4";
import { chooseWatcherBoon } from "./watcher-fight.js?v=r1576-4ffd8866bdf4"; import { watcherBoonLine } from "./watcher-depth.js?v=r1576-4ffd8866bdf4";
import { watcherTabShown, WATCHER_ARC, watcherKeyOwed, watcherKeyStatus, uncutKey, watcherEntries, watcherScenesWitnessed, watcherBeatsOwed, watcherBeat, watcherWatermarked } from "./watcher-arc.js?v=r1576-4ffd8866bdf4";
import { watcherLead } from "./watcher-gate.js?v=r1576-4ffd8866bdf4";
import { storyMenuTitle, witnessedTheatreEntries } from "./pixel-story.js?v=r1576-4ffd8866bdf4";
import { compassChoiceIs } from "./types.js?v=r1576-4ffd8866bdf4";
import { inscriptionsRead, PENTAGON_LORE } from "./pentagon.js?v=r1576-4ffd8866bdf4";
import { ECHOES } from "./echoes.js?v=r1576-4ffd8866bdf4";
import { crownTomeBook } from "./crown-finale.js?v=r1576-4ffd8866bdf4";
import { ensureLattice, latticeCountLine, latticeOpen, latticeWhy } from "./transit-lattice.js?v=r1576-4ffd8866bdf4";
import { journalOnce, chronicleLines, journalDisplayEntries } from "./interactions.js?v=r1576-4ffd8866bdf4";
import { retiredJournalEntry } from "./townsfolk.js?v=r1576-4ffd8866bdf4";
import { bellsRung, BELLS, BELL_GLIMPSES, BELL_FINAL } from "./bells.js?v=r1576-4ffd8866bdf4";
import { pagesFound, TORN_PAGES, PAGE_TEXT, PAGES_FINAL, PAGE_EYELID } from "./torn-pages.js?v=r1576-4ffd8866bdf4";
import { THREADS, threadFound, arcanaUnlockFrom, THREAD_ORDER, arcanaProgress, threadsStarted } from "./threads.js?v=r1576-4ffd8866bdf4";
import { trailLeads } from "./thread-trails.js?v=r1576-4ffd8866bdf4";
import { secondNext, SECOND_WAYFARER, secondFound, secondBegun, SECOND_FOOTPRINTS, secondTraceText, SECOND_SIGHTINGS, SECOND_ENDING } from "./second-wayfarer.js?v=r1576-4ffd8866bdf4";
import { ilseMet, ILSE_MEETINGS } from "./ilse.js?v=r1576-4ffd8866bdf4";
import { provingGroundAccess } from "./proving-ground-handoff.js?v=r1576-4ffd8866bdf4";
import { yardOffer, TRAINING_YARD, yardSetup, yardRequest } from "./training-yard.js?v=r1576-4ffd8866bdf4";
import { tabRowHints, menuTabs, rememberMenuTab, markSection, fillSectionHead, SPIDER_NAME, MATERIAL_WORDS, infoFold, newMark, seenNow, listSearch, jumpChips } from "./menu-shell.js?v=r1576-4ffd8866bdf4";
// main.js?v=r1576-4ffd8866bdf4's own names, and the other menus', bound once by main.ts (bindMenus), before any panel can open. They are
// constants and functions; the few values that change after load are read through `live` (main.ts).
let uiButton, ctl, save, game, journal, settings, $, pausePanel, atlas, mapView, rememberGuidance, chooseGuidance,
  objectiveList, questPointed, questPoint, questTrackedOther, persist, pauseForOverlay, live, noteError, playGlimpse,
  playTheatre, handOverJourney, drawMap, showMapDetail, openMap, startScene, fitAtlas, openEchoes,
  settingRow, openHuntBoard, openSpiderTalk, glyphs = (t) => t;
let playCaptureReplay=()=>{}; // the capture scenes' replay (main.ts, capture-scene-run.ts): presentation only
export function bindMenuJournal(h) {
  if (typeof h.playCaptureReplay === "function") playCaptureReplay = h.playCaptureReplay;
  ({uiButton, ctl, save, game, journal, settings, $, pausePanel, atlas, mapView, rememberGuidance, chooseGuidance,
  objectiveList, questPointed, questPoint, questTrackedOther, persist, pauseForOverlay, live, noteError, playGlimpse,
  playTheatre, handOverJourney, drawMap, showMapDetail, openMap, startScene, fitAtlas, openEchoes,
  settingRow, openHuntBoard, openSpiderTalk} = h); if (typeof h.glyphs === "function") glyphs = h.glyphs; // traversal round 4: the How-tos' keys as the controller's buttons after a controller (input.ts glyphText)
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
  { const h=activeHunt(save);if(h){const pin=huntPin(h);add(pin.name,huntDetail(save,game.area==="overworld"?{rx:game.rx,ry:game.ry}:null),h,null,pin.name,"hunt")} } // the hunt board (hunts.ts): the hunt posted now, its compass a pin on its section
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
export function questBoard(page=true){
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
// One card everywhere: the title and a small type tag, one line on what to do next (the rest behind an ⓘ fold), where it lies, and
// "Point compass here" (advance tier, the card's one action) or, on the Tracked card, Stop pointing.
function questCard(e,sub,{tracked=false}={}){
  const T=QUEST_PAGE.tracked,card=document.createElement("article"),head=document.createElement("div"),t=document.createElement("strong"),tag=document.createElement("span");
  card.className=`quest-card${tracked?" is-tracked":e.current?" is-current":""}`;head.className="quest-head";t.textContent=e.title;tag.className="quest-tag";tag.textContent=e.tag||questKind(e.kind).tag;head.append(t,tag);card.append(head);
  if(!tracked&&questFresh?.has(questSeenKey(e)))newMark(t,true); // menus phase 7: new and unseen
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
// Menus phase 7: the "new" dots on the Quests page (atlas-view.ts MENU_SEEN). A row's key is questSeenKey; a story's step is its
// title and how far it has gone (storySteps, the counts the Stories cards show). questNews: the unseen rows per sub-tab, for the
// hub's tile and the sub-tab row; the first time it runs on a journey (menuSeen.quests null) everything on the page is taken as seen.
let questFresh=null,storyFresh=null; // the unseen keys of the sub-tab being drawn, only while it is drawn
const questDrawn={tab:null,fresh:null}; // the sub-tab last drawn and what was new on it
function storySteps(){
  const out=[],put=(title,n)=>{if(n>0)out.push(storySeenKey(title,n))};
  for(const id of THREAD_ORDER){const T=THREADS[id];put(T.title,Math.min(threadFound(save,id).length,T.pieces.length))}
  put("The Seven Bells",bellsRung(save).split("").filter(Boolean).length);
  put("The Surveyor's Chain",Array.isArray(save.lore?.surveyor?.links)?save.lore.surveyor.links.length:0);
  put(TORN_PAGES.title,pagesFound(save).length);put("Ilse",ilseMet(save).split("").filter(Boolean).length);
  { const glimpses=GLIMPSE_ORDER.filter((id)=>glimpseAllowed(id,settings.familySafe));put("Glimpses",witnessedGlimpses(save).filter((id)=>glimpses.includes(id)).length); }
  put("Scrapbook",ensureMarginalia(save).found.length);
  return out;
}
function questKeys(board){
  const g=questGroups(board),out={};for(const tab of MENU_SEEN.questTabs)out[tab]=(g[tab]||[]).map(questSeenKey);
  out.stories.push(...storySteps());return out;
}
export function questNews(board=questBoard()){
  const keys=questKeys(board);
  if(!Array.isArray(save.menuSeen?.quests))seenNow("quests",Object.values(keys).flat()); // first look: all seen
  return Object.fromEntries(MENU_SEEN.questTabs.map((tab)=>[tab,menuNew(save,"quests",keys[tab]).length]));
}
const QUEST_TAB_KEY="corridor-quest-tab"; // the last sub-tab: a per-device convenience, never the save
let questTab=(()=>{try{return localStorage.getItem(QUEST_TAB_KEY)}catch{return null}})();
function renderQuests(out,{sub=null,focus=null}={}){
  const board=questBoard(),groups=questGroups(board),done=questsDone(),relics=!!save.relicHunt?.spider?.owned||groups.relics.length>0||relicKindsFound(save).found>0;
  const shown=questTabsShown({relics,done:done.length}),tab=questTabPick(sub,questTab,shown);
  if(tab!==questTab){questTab=tab;try{localStorage.setItem(QUEST_TAB_KEY,tab)}catch{}}
  { const box=document.createElement("section"),h=document.createElement("h3"),e=questTracked(board)||questTrackedOther();box.className="quest-tracked";h.textContent=QUEST_PAGE.tracked.title;box.append(h); // the quest the compass follows
    if(e)box.append(questCard(e,tab,{tracked:true}));else questEmpty(box,QUEST_PAGE.tracked.none);out.append(box); }
  const news=questNews(board),keys=questKeys(board),again=journal.open&&questDrawn.tab===tab&&!!questModeOf(journalMode),fresh=again?questDrawn.fresh:new Set(menuNew(save,"quests",keys[tab]||[])); // menus phase 7: the rows new at this look, kept while the page redraws under a tap
  questDrawn.tab=tab;questDrawn.fresh=fresh;
  const nav=document.createElement("div");nav.className="codex-tabs arc-subtabs quest-subtabs";
  for(const[id,label]of shown){const b=uiButton(label,()=>openJournal(`quests:${id}`));if(id===tab)b.setAttribute("aria-current","page");else newMark(b,news[id]>0);nav.append(b)}
  out.append(nav);tabRowHints(nav);
  const body=document.createElement("div");body.className="quest-group";out.append(body);
  questFresh=storyFresh=fresh;try{
  const cards=(list)=>{for(const e of list)body.append(questCard(e,tab))},kind=(list,k)=>list.filter((e)=>e.kind===k),not=(list,k)=>list.filter((e)=>e.kind!==k);
  if(tab==="arcs")renderArcs(body,groups.arcs,focus);
  else if(tab==="quests"){cards(groups.quests);if(!groups.quests.length)questEmpty(body,QUEST_PAGE.empty.quests)}
  else if(tab==="stories"){const find=listSearch("stories",body,{rows:".arcana-card,.quest-card",heads:":scope > h3",label:"Search the stories",placeholder:"Search stories",none:"No story holds those words."});body.append(find);cards(groups.stories);renderArcana(body);find.after(jumpChips(journal,[...body.querySelectorAll(":scope > h3")].map((h)=>[h.textContent,h])));find.apply()} // menus phase 7: a search and a jump to each part
  else if(tab==="relics")renderRelics(body,groups.relics);
  else if(tab==="region"){const ch=kind(groups.region,"challenge");cards(not(groups.region,"challenge"));if(ch.length){questSubhead(body,"Unfinished challenges you have found");cards(ch)}if(!groups.region.length)questEmpty(body,QUEST_PAGE.empty.region);renderDeep(body)}
  else if(tab==="rumours"){const ms=kind(groups.rumours,"milestone");cards(not(groups.rumours,"milestone"));if(ms.length){questSubhead(body,"Milestones");cards(ms)}if(!groups.rumours.length)questEmpty(body,QUEST_PAGE.empty.rumours)}
  else if(tab==="done")for(const e of done)body.append(questCard(e,tab));
  }finally{questFresh=storyFresh=null}
  if(keys[tab])seenNow("quests",keys[tab]); // menus phase 7: what this sub-tab shows is seen now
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
// (2026-12-27, Tim: "a toggle, a view thing") The leads view (relic-hunter.ts LEAD_VIEW): All, or Unfound only (no lead, hunt or
// pointing for a relic kind already found). One row, two buttons, on the Relic hunts page and in Options → Brass spider. A div (not
// a label) so a tap on the words never presses a button. `rerender` redraws the page it sits on.
export function leadViewRow(rerender){
  const row=document.createElement("div"),text=document.createElement("span"),t=document.createElement("strong"),n=document.createElement("small"),seg=document.createElement("div"),now=leadView(save);
  row.className="setting-row lead-view";t.textContent=LEAD_VIEW.label;n.textContent=LEAD_VIEW.note;text.append(t,document.createElement("br"),n);seg.className="lead-view-seg";seg.setAttribute("role","group");seg.setAttribute("aria-label",LEAD_VIEW.label);
  for(const mode of LEAD_VIEW.modes){const b=uiButton(LEAD_VIEW.names[mode],()=>{if(leadView(save)===mode)return;setLeadView(save,mode);persist();rerender?.()});b.dataset.mode=mode;b.setAttribute("aria-pressed",String(now===mode));seg.append(b)}
  row.append(text,seg);return row;
}
function renderRelics(out,leads){
  out.append(leadViewRow(()=>openJournal("quests:relics")));
  const sp=save.relicHunt?.spider,k=relicKindsFound(save);
  if(sp?.owned){
    const q=hunterProgress(save),g2=regionStatus(save),gauge=g2?g2.gauge:0,card=document.createElement("article"),head=document.createElement("div"),t=document.createElement("strong"),tag=document.createElement("span"),sense=document.createElement("p"),meter=document.createElement("div"),fill=document.createElement("span"),ml=document.createElement("p");
    card.className="quest-card relic-hunter";head.className="quest-head";t.textContent=`${SPIDER_NAME} · level ${q.level}`;tag.className="quest-tag";tag.textContent=sp.lock?"Hunting":"Senses";head.append(t,tag); // menus phase 2: the spider by its name in every menu
    sense.className="quest-next";sense.textContent=sp.lock?`Hunting ${sp.lock.name}.`:`It senses relics within ${q.stats.tiles} tiles${q.stats.sections?` and ${q.stats.sections} section${q.stats.sections===1?"":"s"} round you in the open world`:" here"}.`;
    meter.className="quest-meter";meter.setAttribute("role","img");meter.setAttribute("aria-label",`Triangulation ${gauge}%`);fill.style.width=`${Math.max(0,Math.min(100,gauge))}%`;meter.append(fill);
    ml.className="quest-where";ml.textContent=`Triangulation ${gauge}% · rank ${q.level} of ${RELIC_HUNTER.levels.length}${q.max?" · fully grown":` · ${q.xp}/${q.next} toward level ${q.level+1}`}`;
    card.append(head,sense,meter,ml,infoFold("How the spider hunts",[`A clockwork spider. It follows one relic at a time (a weapon, a tool, a passive, a skin, a lasting find) and walks you there, section by section, until you take it. Chests, dig spots and glints in the rock it leaves to you.`,guideOf(q.level).can,/* (2026-12-23) what it can tell at its level (RELIC_GUIDE) */`Its side tells ${q.stats.dirs===4?"left, right, ahead or behind":q.stats.dirs===8?"the eight ways":"the way within a few degrees"}.`,"It learns from every find, new section and crossing, never from fights.","New ground, crossings and great foes fill the gauge; when it is full it gives a lead."]));out.append(card);
  }
  renderHuntNow(out,leads);
  renderRelicPicker(out);
  questSubhead(out,"Relics found");
  { const p=document.createElement("p"),dots=document.createElement("p");p.className="options-note";p.textContent=`${k.found} of the world's ${k.total} relics found${k.found?"":" yet"}.`;dots.className="quest-dots";dots.textContent=Array.from({length:k.total},(_,i)=>i<k.found?"●":"○").join(" ");dots.setAttribute("aria-label",`${k.found} of ${k.total}`);out.append(p,dots); }
  // (2026-12-24) the relic catalogue: the relic weapons and tools found, by name, with their line and any upgrade copy waiting; the
  // undiscovered only counted, never named (relic-hunter-run.ts relicCatalogue)
  { const C=relicCatalogue(game);if(C){questSubhead(out,"Relic catalogue");const list=document.createElement("div");list.className="relic-picks";
    for(const r of C.found){const w=r.wait?`Upgrade waiting: ${r.wait.name}, Infinite tier ${r.wait.t}${r.wait.where?`, ${r.wait.where}`:""}.`:"No upgrade copy waits now.";const row=document.createElement("article"),t=document.createElement("strong"),d=document.createElement("p"),u=document.createElement("p");row.className="quest-card";t.textContent=`${r.name} · found`;d.className="quest-next";d.textContent=r.blurb.charAt(0).toUpperCase()+r.blurb.slice(1)+".";u.className="quest-where";u.textContent=r.waitHidden?LEAD_VIEW.catalogue:r.wait&&r.wait.t<0?`Upgrade waiting: ${r.wait.name}${r.wait.where?`, ${r.wait.where}`:""}.`:w;row.append(t,d,u);list.append(row)}
    if(!C.found.length)questEmpty(list,"No relic weapon or tool found yet.");out.append(list);
    const n=document.createElement("p");n.className="options-note";n.textContent=C.undiscovered?`${C.undiscovered} relic weapon${C.undiscovered===1?"":"s"} and tool${C.undiscovered===1?"":"s"} not yet discovered.`:"Every relic weapon and tool discovered.";out.append(n);} }
}
// Choose a hunt (2026-12-21, Tim: "go through the relic spider's interface, look for a relic... it gives me the start of the lead"):
// the relics still waiting, by their sites' words and the way to them, nearest first. A banked lead (or a full gauge) lets her pick
// one; it becomes the live lead (its Atlas area) and the spider's focus. Without one, how much triangulation is still needed.
// (2026-12-23, Tim: "I don't know what my spider is hunting") the hunt in one place: what the spider follows now, its step, its way at
// the spider's level and why, and the compass's choice in one line; then "Talk to the spider" (the long-running chat). A live lead
// that is not the hunt is listed as words only (its one action is the Hunt button on its row below).
function renderHuntNow(out,leads){
  const H=RELIC_HUNT,n=relicHuntNow(game);if(!n)return;
  questSubhead(out,H.title);
  const card=document.createElement("article");card.className=`quest-card relic-now${n.on?" is-current":""}`;
  const t=document.createElement("strong");t.textContent=n.on?n.name.charAt(0).toUpperCase()+n.name.slice(1):H.none;card.append(t);
  if(n.on){for(const line of [n.step,n.where,H.whyLine(n.why)].filter(Boolean)){const p=document.createElement("p");p.className="quest-next";p.textContent=line;card.append(p)}}
  const c=document.createElement("p");c.className="quest-where";c.textContent=n.compass;card.append(c);
  const talk=uiButton(H.talk,()=>openSpiderTalk?.());card.append(talk,infoFold("Talking to it",[H.talkNote]));
  out.append(card);
  for(const text of n.others||[]){const p=document.createElement("p");p.className="options-note";p.textContent=text;out.append(p)} void leads;
}
function renderRelicPicker(out){
  const P=relicPickList(game);if(!P)return;
  questSubhead(out,"Choose a hunt");
  const note=document.createElement("p");note.className="options-note";
  note.textContent=P.ready?(P.charges?`${P.charges} lead${P.charges===1?"":"s"} banked: choose the relic the spider hunts next.`:"Triangulation is full: choose the relic the spider hunts next."):`Triangulation ${P.gauge}%: at 100% the spider can take up a hunt you choose (a full gauge while a lead stands is banked).`;
  out.append(note);
  if(P.hidden){const h=document.createElement("p");h.className="options-note lead-view-hidden";h.textContent=LEAD_VIEW.hidden(P.hidden);out.append(h)}
  if(!P.rows.length){questEmpty(out,"Nothing the spider knows of waits now.");return}
  const list=document.createElement("div");list.className="relic-picks";const huntNow=relicHuntNow(game);
  for(const r of P.rows){
    let where=r.next?"a skin you do not own yet: the spider will find one near you":r.warn?`${r.way}, ${r.warn}`:r.where||(r.d>0?`${r.way}, about ${r.d} section${r.d===1?"":"s"}`:"in this section");/* (2026-12-23) what the spider can tell at its level */if(r.step)where+=` · ${r.step}`;/* (2026-12-22) a relic reached in steps */ // (2026-12-21) a far relic already laid: it stays where it lies (information only)
    // (2026-12-23) one action a row: Hunt (the spider and the compass both); the hunted row reads Hunting, and brings the compass back when a quest took it
    const back=r.hunting&&!huntNow?.compassOn,b=uiButton(r.hunting?(back?RELIC_HUNT.back:RELIC_HUNT.hunting):RELIC_HUNT.hunt,()=>{const res=pickRelicHunt(game,r.id);persist();openJournal("quests:relics");if(res?.message)game.message=res.message});
    b.disabled=r.hunting?!back:!P.ready;
    const rowEl=settingRow(`${r.name.charAt(0).toUpperCase()+r.name.slice(1)}${r.isNew?" · NEW":""}`,b,where);/* (2026-12-24) a relic never found: its site only, marked new, listed first */if(r.hunting)rowEl.classList?.add("is-hunting");list.append(rowEl);
  }
  out.append(list);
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
  { const d=Object.entries(save.hunts?.done||{}).filter(([,n])=>Number(n)>0);if(d.length)put(HUNTS.text.title,"hunt",`${d.map(([k,n])=>`${huntName(k)} ${n}`).join(", ")}.`); } // the hunt board: each creature's hunts done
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
export let journalMode="chronicle"; // the Journal's open tab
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
    if(offer.length){const t=document.createElement("h3"),more=Array.isArray(w.offers)?w.offers.filter(o=>Array.isArray(o)&&o.length).length:0;t.textContent=`Choose the Watcher's boon${more?` (${more} more after this)`:""}`;out.append(t);/* 2026-12-16: offers owed queue (watcher-fight.ts), shown one at a time */for(const id of offer){const b=WATCHER_ARC.boons[id];out.append(settingRow(b.name,uiButton("Take",()=>{chooseWatcherBoon(save,id);syncCharacterStats(save);persist();openJournal("watcher")}),watcherBoonLine(b.text,kept.length)))}} /* a re-fight's boon is a lesser one (watcher-depth.ts, Tim 2026-12-30) */
    kept.forEach((id,i)=>{const b=WATCHER_ARC.boons[id],p=document.createElement("p");p.className="options-note";p.textContent=`${b.name}: ${watcherBoonLine(b.text,i)}`;out.append(p)}) }
  const entries=watcherEntries(save);
  if(!entries.length){const p=document.createElement("p");p.className="options-note";p.textContent="Nothing written here yet.";out.append(p)}
  for(const e of entries){const article=document.createElement("article"),p=document.createElement("p");article.className="item";p.textContent=String(e.text||"");article.append(p);out.append(article)}
  const seen=watcherScenesWitnessed(save);if(seen.length){const sh=document.createElement("h3");sh.textContent="Witnessed scenes";out.append(sh);for(const sc of seen){const b=uiButton(`Replay · ${storyMenuTitle(sc.id)}`,()=>{journal.close();startScene(sc.id,{replay:true})});b.className="journal-replay";out.append(b)}}
  const owed=watcherBeatsOwed(save);if(owed.length){const sh=document.createElement("h3");sh.textContent="Not yet seen";out.append(sh);for(const beat of owed){const def=sceneDefinition(beat.scene);const b=uiButton(`Watch · ${def?.title||beat.id}`,()=>{watcherBeat(save,beat.id);journal.close();const p=save.scenes?.pending;if(p)startScene(p.sceneId)});b.className="journal-replay";out.append(b)}}
}
// Menus phase 2 (rules as paragraphs): short lines, one fact each, and the long explanation behind an ⓘ fold, content first.
function ruleLines(out,lines,cls="options-note"){for(const line of lines){if(!line)continue;const q=document.createElement("p");q.className=`${cls} rule-line`;q.textContent=line;out.append(q)}return out}
function sentences(text){return String(text||"").split(/(?<=[.!?])\s+(?=[A-Z0-9“"(])/).filter(Boolean)} // a paragraph, sentence by sentence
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
  if(cyc.coordinate){const pinned=compassChoiceIs(save.guidance,{pin:{rx:c.rx,ry:c.ry,name:"The Array Mouth"}});out.append(uiButton(pinned?"The compass points to the Mouth":"Point compass to the Array Mouth",()=>{live.compassPin={rx:c.rx,ry:c.ry,name:"The Array Mouth"};rememberGuidance();openJournal("gate")}));} // release 443 (Tim: "a button... make this your active compass... so I can just start navigating to it")
  const canvas=document.createElement("canvas");canvas.width=300;canvas.height=220;canvas.style.width="100%";canvas.style.maxWidth="300px";canvas.style.display="block";canvas.style.margin="8px auto";out.append(canvas);drawGate(canvas,f);
  const stats=document.createElement("p");stats.className="options-note";stats.textContent=`Runs ${f.runs} · Listeners felled ${f.listeners}${f.ending?` · You chose to ${f.ending==="close"?"close the last line":"leave the line open"}`:""}`;out.append(stats);
  {ensureLattice(save);const coords=document.createElement("div");coords.className="far-gate-coordinates";ruleLines(coords,sentences(`${latticeCountLine(save)} ${latticeOpen(save)?"Spend them in the Arcanum's Transit Lattice.":latticeWhy(save)}`));out.append(coords)} // menus phase 2: one sentence a line // 2026-11-30 (Tim): the Transit Coordinates held, where the Gate's pieces are
  if(f.offer.length){const t=document.createElement("h3");t.textContent="Choose a boon";out.append(t);for(const id of f.offer){const b=BOONS[id];out.append(settingRow(b.name,uiButton("Take",()=>{chooseBoon(save,id);syncCharacterStats(save);persist();openJournal("gate")}),b.text))}}
  if(f.endingPending){const t=document.createElement("h3"),q=document.createElement("p");t.textContent="The last line";q.className="options-note";q.textContent="The terminal waits for one answer. Either way, the Gate will climb again.";out.append(t,q,uiButton("Close the last line",()=>{chooseEnding(save,"close");journalOnce(save,"far-array-ending","You closed the last line. Relays across the Corridor fall quiet, but the Gate remembers, and climbs.","The Far Gate");persist();openJournal("gate")}),uiButton("Leave it open",()=>{chooseEnding(save,"open");journalOnce(save,"far-array-ending","You left the line open. Somewhere further out, another coordinate begins to hum.","The Far Gate");persist();openJournal("gate")}))}
  if(f.boons.length){const t=document.createElement("h3");t.textContent="Boons";out.append(t);for(const id of f.boons){const d=document.createElement("p");d.className="options-note";d.textContent=`${BOONS[id].name}: ${BOONS[id].text}`;out.append(d)}}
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
  card.className = "item arcana-card"; h.textContent = title; meta.className = "options-note"; if (storyFresh?.has(storySeenKey(title, Math.min(count, total)))) newMark(h, true); // menus phase 7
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
  const g=document.createElement("article"),gh=document.createElement("h4"),gp=document.createElement("p");g.className="item arcana-card";gh.textContent="Glimpses";if(storyFresh?.has(storySeenKey("Glimpses",seen.length)))newMark(gh,true);gp.className="options-note";gp.textContent=`${seen.length} of ${glimpses.length} seen · through other eyes, anywhere in the Corridor. The Reciter's Tome replays them.`;g.append(gh,gp);out.append(g);
  { const found=ensureMarginalia(save).found,sb=document.createElement("article"),st=document.createElement("h4"),sp=document.createElement("p");sb.className="item arcana-card scrapbook";st.textContent=`Scrapbook · ${found.length} of ${Object.keys(MARGINALIA).length} marginalia`;if(storyFresh?.has(storySeenKey("Scrapbook",found.length)))newMark(st,true);sp.className="options-note";sp.textContent=found.length?found.map((id)=>`${MARGINALIA[id].name}: ${MARGINALIA[id].text}`).join(" · "):`From Infinite IV, Margin Wardens in the crossings offer marginalia: rules that hold for one crossing. Each one you take is kept here, to paste in as you enter.`;sb.append(st,sp);out.append(sb); } // release 459; menus phase 3: moved here from the Pack's Supplies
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
  out.append(Object.assign(uiButton("← The Reciter's Tome",()=>openJournal("tome")),{className:"menu-back"})); // menus phase 7: a way back closes (main.js?v=r1576-4ffd8866bdf4's cue)
  const h=document.createElement("h3");h.textContent=c.title;out.append(h);
  const find=listSearch("taught",out,{rows:".arcana-card > details",groups:".arcana-card",label:"Search what the Corridor taught you",placeholder:"Search abilities",none:"Nothing you know goes by those words."}),jumps=[];out.append(find); // menus phase 7: a search, and a jump to each group
  const pace=line("options-note compendium-pace","");const b=document.createElement("strong");b.textContent="Pace. ";pace.append(b,c.paceText);out.append(pace);if(c.mode)out.append(line("options-note",`Progression: ${c.mode.name}. Switch it in Options → Journeys.`));
  out.append(line("options-note",c.intro),line("options-note",c.before));
  if(c.ahead.length){const a=document.createElement("article"),ah=document.createElement("h4");a.className="item arcana-card";ah.textContent="Level-ups ahead";a.append(ah);for(const q of c.ahead)a.append(line("options-note",`${q.label}${q.note?` (${q.note})`:""}: ${q.names.join(", ")}`));out.append(a)}
  for(const g of c.groups){
    const card=document.createElement("article");if(g.entries.length)jumps.push([g.title,card]);const gh=document.createElement("h4"),dots=line("compendium-dots",Array.from({length:g.total},(_,i)=>i<g.entries.length?"●":"○").join(" "));card.className="item arcana-card";gh.textContent=g.title;
    const more=g.entries.length-g.owned;dots.setAttribute("aria-label",`${g.entries.length} of ${g.total} known`);card.append(gh,line("options-note",`${g.owned} of ${g.total} yours${more?` · ${more} more known`:""}`),dots);
    for(const e of g.entries){const d=document.createElement("details"),sum=document.createElement("summary");sum.textContent=`${e.name} · ${e.label}`;d.append(sum);if(e.hint)d.append(line("options-note",e.hint));
      for(const[label,text]of[["How to",e.controls],["What it does",e.does],["How it came",e.obtained]])if(text){const p=line("",""),k=document.createElement("strong");k.textContent=`${label}. `;p.append(k,text);d.append(p)}
      if(e.state!=="rumoured")d.append(uiButton("How-to page",()=>openJournal(`howto:${e.id}`))); // Phase 4 (4A.3)
      card.append(d)}
    out.append(card)}
  if(jumps.length>1)find.after(jumpChips(journal,jumps));find.apply();
}
// An ability's how-to page (docs/progression-design.md 4A.3; progression.ts howToPage): controls, what it does with the game's
// own numbers, and where it came from. Only for what the player knows (never a spoiler); readable at any time.
function renderHowTo(out,id){
  out.append(Object.assign(uiButton("← What the Corridor Taught You",()=>openJournal("taught")),{className:"menu-back"}));
  const page=howToPage(save,id),h=document.createElement("h3");
  if(!page){h.textContent="How to";const p=document.createElement("p");p.className="options-note";p.textContent="Nothing known of this yet.";out.append(h,p);return}
  h.textContent=`How to: ${page.name}`;out.append(h);const g=document.createElement("p");g.className="options-note";g.textContent=glyphs(page.group+(page.hint?` · ${page.hint}`:""));out.append(g);
  for(const[label,text]of page.sections){const sec=document.createElement("article"),sh=document.createElement("h4"),p=document.createElement("p");sec.className="item arcana-card howto-section";sh.textContent=label;p.textContent=glyphs(text);sec.append(sh,p);out.append(sec)}
  // Phase 5 (4A.4): Try it, for an owned ability the Training Yard can show, while Proving Ground access is on.
  const offer=provingGroundAccess(settings)?yardOffer(save,id):null;
  if(offer){const box=document.createElement("div"),note=document.createElement("p"),status=document.createElement("p");box.className="howto-try";note.className="options-note";note.textContent=`${TRAINING_YARD.practice}. ${TRAINING_YARD.name}: ${yardSetup(offer.id).text}`;status.className="options-note";status.setAttribute("role","status");
    const b=uiButton(TRAINING_YARD.button,()=>{try{handOverJourney(b,{yard:yardRequest(save,offer.id),say:(text)=>{status.textContent=text},place:`the ${TRAINING_YARD.name}`})}catch(error){status.textContent=error?.message||String(error)}});b.id="howtoTryIt";box.append(b,note,status);out.append(box)}
}
// The Watcher's sigil as a watermark (the Watcher's arc, step 3b): the closed lid, the open eye, the stroke across and the tools
// below, drawn faint in the paper's own colour, a little darker, behind the words of a thread's book ended third or later.
const TOME_WATERMARK=`url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -70 120 160" fill="none" stroke="#8a7a62" stroke-opacity=".16" stroke-width="3.2" stroke-linecap="round"><path d="M-22 -52 Q0 -64 22 -52"/><circle r="30"/><path d="M-22 0 Q0 -16 22 0 Q0 16 -22 0Z"/><circle r="5" fill="#8a7a62" fill-opacity=".16"/><path d="M-50 30 L50 -30"/><path d="M-10 52 L10 62 L0 80 M10 42 L10 48"/></svg>')}")`;
let tomeSearch=null; // the Tome's search, applied once Lore has drawn its last book (renderLore)
function renderTome(out){
  ensureReciters(save);const rerender=()=>openJournal("tome");
  const h=document.createElement("h3"),intro=document.createElement("p"),status=document.createElement("p");h.textContent="The Reciter's Tome";
  intro.className="options-note";intro.textContent="The books you have heard in the Corridor. Reciters you have met appear under their book; choose how each one recites, or send them back to the first line.";status.className="options-note";out.append(h,intro,status);
  out.append(uiButton("What the Corridor Taught You",()=>openJournal("taught"))); // the compendium and the Pace line (renderTaught)
  out.append(tomeSearch=listSearch("tome",out,{rows:".library-book",label:"Search the Reciter's Tome",placeholder:"Search the Tome",none:"No book holds those words."})); // menus phase 7: the Tome runs to many screens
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
  // The Infinite Trio (infinite-trio.ts): once a crystal has been heard, its three texts, each passage heard so far in order.
  {const tb=trioTomeBook(save);if(tb){const ts=document.createElement("section"),th=document.createElement("h3"),tn=document.createElement("p");ts.className="library-book";th.textContent=tb.title;tn.className="lore-book"+(tb.done?" mastered":"");tn.textContent=tb.note;ts.append(th,tn);
    for(const w of tb.works){const wh=document.createElement("h4");wh.textContent=w.heading;ts.append(wh);for(const line of w.lines){const p=document.createElement("p");p.className="options-note";p.textContent=line;ts.append(p)}if(w.scene){const sb=uiButton(`Watch again · ${w.scene.title}`,()=>{journal.close();startScene(w.scene.id,{replay:true})});sb.className="journal-replay";ts.append(sb)} /* Omnividence (trio-behold.ts): replayable once its passage is heard */if(w.ending){const e=document.createElement("p");e.className="lore-book mastered";e.textContent=w.ending;ts.append(e)}}
    if(tb.ending){const e=document.createElement("p");e.className="lore-book mastered";e.textContent=tb.ending;ts.append(e)}out.append(ts)}}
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
  ["Resolve",`Each rank adds 2% damage resistance until resistance reaches ${Math.round(DAMAGE_REDUCTION.soft*100)}%; past ${Math.round(DAMAGE_REDUCTION.soft*100)}% each rank still adds, with diminishing returns toward the ${Math.round(DAMAGE_REDUCTION.cap*100)}% cap.`], // stages.ts DAMAGE_REDUCTION (Tim 2026-12-18: the text said 75%)
  ["Resistance",`Reduces incoming damage. Armor, charms, Resolve, and Ward affixes add up in full to ${Math.round(DAMAGE_REDUCTION.soft*100)}%; beyond that their total keeps raising it with diminishing returns, toward a hard cap of ${Math.round(DAMAGE_REDUCTION.cap*100)}%.`],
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
function featureMark(id){if(MAP_KEY.some(q=>q.icon.draw==="site"&&q.icon.kind===id))return mapKeyIcon({label:id,icon:{draw:"site",kind:id}});const canvas=document.createElement("canvas"),context=canvas.getContext("2d");canvas.width=canvas.height=64;canvas.className="place-symbol feature-symbol";canvas.setAttribute("role","img");canvas.setAttribute("aria-label",FEATURE_VISUAL[id]||`${id} field silhouette`);context.translate(32,32);context.strokeStyle=id==="bossCue"?"#d16b62":id.startsWith("trap:")?"#df9a61":"#9fc1ae";context.fillStyle=context.strokeStyle;context.lineWidth=4;context.beginPath();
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
// The Bestiary's lore (2026-12-18, Tim: "I'm not seeing all the creatures that I fought"): every other creature the game puts in the
// field had no record here, so the codex wrote it down and the Bestiary never showed it (the Land Crab, the crocodiles, the dinosaurs'
// kin, the far realms' folk, the Calcine, the Gaunt, adventure ground's creatures, the Stalker, a kraken's limb).
for(const[id,d]of Object.entries(MONSTER_PACK))if(!CODEX.creatures[id])CODEX.creatures[id]=[`${d.name} — ${d.epithet}`,d.lore];
Object.assign(CODEX.creatures,{stalker:["The Stalker — The Silver That Follows","Hunts the Wayfarer across the overworld, one at a time, and never inside a town, a shelter or a dungeon. A cat, an ape on bat's wings, a silver pool that cannot be struck; it leaves decoys, and calls silver copies of itself when hurt."],tentacle:["Kraken Tentacle — a limb risen","Rises where a kraken marked its ring, slams, sways, slams again and sinks. It can be cut down."]});
const ELITE_PORTRAITS={vesperwing:[0,0],gravitantBell:[1,0],mireApostle:[2,0],knifeChoir:[3,0]};
// World → Map key (2026-12-18): each key icon is drawn by the map's own drawer and colours (atlas-view.ts drawMapKeyIcon), at
// twice its shown size for sharp phones; the floor marks by renderer.ts drawWaymarkIcon and drawPentagonSigilIcon, as on the ground.
export function mapKeyIcon(entry){const icon=entry.icon;if(icon.draw==="waymark"||icon.draw==="sigil")return trailMark(icon,entry.label);const canvas=document.createElement("canvas"),B=MAP_KEY_ICON;canvas.width=canvas.height=B.box*2;canvas.className="atlas-symbol";canvas.setAttribute("role","img");canvas.setAttribute("aria-label",entry.label);const context=canvas.getContext("2d");if(context){context.scale(2,2);drawMapKeyIcon(context,icon)}return canvas}
function trailMark(icon,label){const canvas=document.createElement("canvas");canvas.width=canvas.height=96;const ctx=canvas.getContext("2d");canvas.className=`trail-symbol ${icon.kind||"pentagon"}`;canvas.setAttribute("role","img");canvas.setAttribute("aria-label",`${label}, pointing right`);if(ctx){ctx.translate(48,48);if(icon.draw==="sigil"){ctx.translate(-18,0);drawPentagonSigilIcon(ctx,82)}else drawWaymarkIcon(ctx,icon.kind,82)}return canvas} // waymark guides: the Pentagon sigil drawn as on the ground, at the same tile size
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
export function worldTabBar(current){
  const nav=document.createElement("nav");nav.className="codex-tabs world-tabs section-tabs";nav.setAttribute("aria-label","World");
  const met=current!=="bestiary"&&menuNew(save,"creatures").length+menuNew(save,"foundry").length>0; // menus phase 7: a creature met and not yet looked at
  for(const[id,label]of WORLD_PAGE.tabs){const b=uiButton(label,()=>openWorld(id));if(id===current)b.setAttribute("aria-current","page");else if(id==="bestiary")newMark(b,met);nav.append(b)}
  tabRowHints(nav);return nav;
}
// World from the hub opens its last sub-tab on this device (the Atlas the first time); the HUD's Map always opens the Atlas.
export function openWorld(sub){const tab=worldTabPick(sub,menuTabs.world);return tab==="atlas"?openMap():openJournal(`world:${tab}`)}
export function openJournal(mode = "chronicle") {
  closeViewLookSet(game, false, true); // a menu ends Look mode
  if(typeof mode!=="string")mode="chronicle";
  const quest=questModeOf(mode),world=quest?null:(worldModeOf(mode)||{sub:"chronicle"}); // menus phase 3: the Quests page; phase 5: World's pages
  if(world?.sub==="atlas")return openMap();
  if(!quest)questDrawn.tab=null;if(world?.sub!=="bestiary")bestiaryFresh=null; // menus phase 7: what was new is kept only while its own page redraws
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
    if(mode==="rules")return renderKeySymbols(out);
    const entries=mode==="glossary"?STAT_GLOSSARY.map((entry,i)=>[`term-${i}`,entry]):mode==="places"?[
      ...Object.entries(CODEX.places).filter(([id])=>save.codex?.places?.[id]),
      ...Object.entries(save.codex?.peoplePlaces||{}).map(([id,q])=>[`${q.type||"place"}:${id}`,[q.name||id,`${q.role?q.role+" · ":""}${q.summary||"A discovered Corridor record."} ${(q.facts||[]).join(" ")}${q.crossRefs?.length?` Related: ${q.crossRefs.join(", ")}.`:""}${q.outcome?` Status: ${q.outcome}.`:""}`]])
    ]:Object.entries(CODEX[mode]).filter(([id])=>save.codex?.[mode]?.[id]);
    const heading=document.createElement("h3"),scope=document.createElement("p");heading.dataset.focus={rules:"rules",glossary:"glossary",places:"people",features:"features"}[mode]||mode;heading.textContent=mode==="rules"?"Map symbols and controls":mode==="features"?"Encountered features":mode==="glossary"?"Glossary · Combat and equipment terms":"People & places";scope.textContent=mode==="rules"?"A universal reference for reading the Atlas, floor marks, and controls. Encounter-specific history belongs under Features (Regions & places).":mode==="features"?"Objects recorded through exploration. Open a feature for its field function and its place in the Corridor.":"";out.append(heading);if(scope.textContent)out.append(scope);
    if(!entries.length){const empty=document.createElement("p");empty.textContent="No entries recorded yet. Encounter them in the world to unlock this section.";out.append(empty);}
    for(const [id,entry] of entries){
      const article=document.createElement("article"),title=document.createElement("h3"),text=document.createElement("p");article.className="item codex-card";title.textContent=entry[0];text.textContent=entry[1];
      if(mode==="places"){article.classList.add("place-card");article.prepend(placeMark(id));article.append(placeDetails(id,entry))}
      else if(mode==="features"){article.classList.add("place-card","feature-card");article.prepend(featureMark(id));article.append(featureDetails(id,entry))}
      else article.append(title,text);
      if(mode==="glossary"&&entry[2]){const gear=scaledGearNames(entry[2]);if(gear.length)article.append(infoFold(`${gear.length} weapons and tools scale with ${entry[0]}`,[gear.join(", ")+"."]))} // menus phase 2
      out.append(article);
    }
}
// The Map key's symbols (2026-12-18, Tim: "this whole section, the symbols and the language isn't actually accurate"): every mark
// the Atlas, its world view, the floor and the dungeon map draw, in groups (atlas-view.ts MAP_KEY_GROUPS, MAP_KEY), each icon by
// the map's own drawer, then the compass and the controls as words.
const KEY_CONTROLS=[
  ["guidance-arrow","Violet compass arrow — Guidance","Points at the one target you chose: a quest or hunt you accepted, a quest you pointed it at in Quests, an objective you tapped to, or a marker you chose in the compass's list (hold the compass). Nothing else moves it. When that target is finished or gone the compass has no needle until you choose again."],
  ["manual-arrow","Cyan compass arrow — Door point","In a dungeon, points at the door you numbered on its Map; tap the compass to switch between them. Your waypoint and marks on the Atlas only get a needle when you choose one in the compass's list."],
  ["atlas","Atlas controls","Drag with one finger to pan (Pan shows arrow buttons too). Pinch with two fingers, use the mouse wheel or +/− to zoom; double-tap a section to zoom in on it. Zoomed far out, the Atlas becomes a world view of everything you have explored, with the regions you have heard tinted and named. World shows all of it; Go to… jumps to a region, or to a town, district or Wayglass inside it. Tap a section with a Wayglass to choose it for travel. Tap an explored section to select it, then use Set waypoint to mark it; hold the compass and choose it to have the compass point there. The buttons under the map show or hide each layer: Pentagons, Wayglasses, Places, Signals, Objectives, Waypoint & death and Regions."],
  ["territory","Territory (Atlas button)","Off until you turn it on. A faint gold ring shades your settled territory: around the ground you have explored most densely, out to where at least three in five land sections are explored (open sea not counted), with its radius in sections. When the Listener's Mouth moves, it stands first on unexplored land inside your territory, on its least explored side; once the inside is filled in, out past this ring's edge. Either way it is 35 to 100 sections from your nearest activated Wayglass."], // MOUTH v4/v5 (far-array.ts)
  ["travel","Travel","Activate Wayglass beacons to travel to them from the Atlas. Dungeon travel remains sealed without a Crossing Sigil."],
  ["combat","Combat","Red or violet telegraphs show the exact threatened area. Dodge spends stamina; jumping avoids grounded impacts."],
  ["aperture","Aperture","Exploration, discoveries, and significant enemies raise Aperture, revealing hidden layers of known places."],
];
function renderKeySymbols(out){
  const heading=document.createElement("h3"),scope=document.createElement("p");heading.dataset.focus="rules";heading.textContent="Map symbols and controls";scope.textContent="A universal reference for reading the Atlas, the dungeon map, floor marks and the compass, each symbol drawn as the map draws it. Encounter-specific history belongs under Features (Regions & places).";out.append(heading,scope);
  const parts=[],chips=document.createElement("div");out.append(chips);
  for(const g of MAP_KEY_GROUPS){
    const section=document.createElement("section"),title=document.createElement("h4");section.className="key-group";section.dataset.group=g.id;title.textContent=g.title;section.append(title);
    if(g.note){const note=document.createElement("p");note.className="key-note";note.textContent=g.note;section.append(note)}
    const rows=g.id==="controls"?[...KEY_CONTROLS.map(([id,label,text])=>({id,label,text,icon:null})),{id:"viscera",label:VISCERA_GUIDE.title,text:visceraGuide(save),icon:null}/* 2026-11-30: where Divine Viscera come from and go */]:MAP_KEY.filter(e=>e.group===g.id);
    for(const e of rows){const article=document.createElement("article"),name=document.createElement("h3"),text=document.createElement("p");article.className="item codex-card";article.dataset.key=e.id;name.textContent=e.label;text.textContent=e.text;
      if(e.icon){const badge=document.createElement("span");badge.className="symbol-badge";badge.append(mapKeyIcon(e));article.classList.add("symbol-card");article.prepend(badge)}
      article.append(name,text);section.append(article)}
    out.append(section);parts.push([g.short,section]);
  }
  chips.replaceWith(jumpChips(journal,parts));
}
// The Map key: the symbols and controls, then the Glossary (a jump button at the top goes straight to it).
function renderMapKey(out){
  const jump=uiButton("Glossary ›",()=>{const g=out.querySelector('[data-focus="glossary"]');if(g)journal.scrollTop+=g.getBoundingClientRect().top-journal.getBoundingClientRect().top-120});jump.className="key-jump";
  const find=listSearch("key",out,{rows:".codex-card",heads:":scope > h3, :scope > p:not(.list-none), :scope > .list-jumps, .key-note",groups:".key-group",label:"Search the Map key and the Glossary",placeholder:"Search symbols and terms",none:"No symbol or term goes by those words."}); // menus phase 7
  out.append(jump,find);renderCodexCards(out,"rules");renderCodexCards(out,"glossary");find.apply();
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
    tomeSearch?.apply();tomeSearch=null;
}
// ---------------------------------------------------------------- the Bestiary (menus phase 5; atlas-view.ts BESTIARY)
// Rows are built when the page opens; a chip or the search only hides and shows them. Each row's portrait is painted once, as it
// scrolls into view (an IntersectionObserver, disconnected when the page changes), into its own canvas: the creature drawn as the
// field draws it, on one shared scratch canvas, then cropped to the creature itself (portraitCrop) and fitted. Nothing runs per frame.
const bestiaryView={chip:"all",query:"",scroll:0}; // the Bestiary's filter, search and place for the session (never the save)
let bestiaryObserver=null,portraitScratch=null,bestiaryFresh=null;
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
  if(!journal.open||!bestiaryFresh)bestiaryFresh=new Set([...menuNew(save,"creatures"),...menuNew(save,"foundry").map((id)=>`foundry:${id}`)]); // menus phase 7: met since the last look, kept while the Journal stays open (a creature's page and back)
  const rows=bestiaryRecords(),fresh=bestiaryFresh;seenNow("creatures");seenNow("foundry");
  { const seen=seenCaptureScenes(save); if(seen.length){const d=document.createElement("details"),sm=document.createElement("summary"),grid=document.createElement("div");d.className="bestiary-scenes";sm.textContent=`Scenes seen (${seen.length})`;grid.className="settings-grid";for(const k of seen)grid.append(uiButton(CAPTURE_SCENES[k].title,()=>playCaptureReplay(k,"world:bestiary")));d.append(sm,grid);out.append(d)} } // every capture scene seen, to watch again
  if(!rows.length){const p=document.createElement("p");p.className="options-note";p.textContent=BESTIARY.empty;out.append(p);return}
  const counts=bestiaryCounts(rows),bar=document.createElement("div"),chips=document.createElement("div"),search=document.createElement("input"),list=document.createElement("div"),none=document.createElement("p"),cards=[];
  bar.className="bestiary-filter";chips.className="bestiary-chips";chips.setAttribute("role","group");chips.setAttribute("aria-label","Show");
  search.type="search";search.className="bestiary-search";search.placeholder="Search names";search.setAttribute("aria-label","Search the Bestiary by name or epithet");search.value=bestiaryView.query;search.autocomplete="off";
  const apply=()=>{let any=false;for(const cat of list.children){let shown=0;for(const fam of cat.querySelectorAll(".bestiary-family")){let n=0;for(const b of fam.querySelectorAll(".bestiary-row")){const keep=bestiaryKeeps(cards[b.dataset.i],bestiaryView.chip,bestiaryView.query);b.hidden=!keep;if(keep)n++}fam.hidden=!n;const count=fam.querySelector("h4 small");if(count)count.textContent=` ${n}`;shown+=n}cat.hidden=!shown;if(shown)any=true}none.hidden=any;for(const b of chips.children)b.setAttribute("aria-pressed",String(b.dataset.chip===bestiaryView.chip))}; // the Bestiary's lore: two categories, the families inside each
  for(const[id,label]of BESTIARY.chips){const b=uiButton("",()=>{bestiaryView.chip=id;apply()}),n=document.createElement("span");b.className="bestiary-chip";b.dataset.chip=id;n.className="chip-count";n.textContent=String(counts[id]);b.append(label," ",n);chips.append(b)}
  search.addEventListener("input",()=>{bestiaryView.query=search.value;apply()});
  bar.append(chips,search);list.className="bestiary-list";none.className="options-note";none.textContent=BESTIARY.none;
  bestiaryObserver=typeof IntersectionObserver==="function"?new IntersectionObserver((seen)=>{for(const q of seen){if(!q.isIntersecting)continue;bestiaryObserver?.unobserve(q.target);const r=cards[q.target.closest(".bestiary-row")?.dataset.i];if(r)paintCreaturePortrait(q.target,r.id,BESTIARY.thumb,r.name)}},{root:journal,rootMargin:"160px 0px"}):null;
  for(const c of bestiaryCategories(rows)){
   const cat=document.createElement("section"),ch=document.createElement("h3");cat.className="bestiary-category";cat.dataset.category=c.id;ch.className="bestiary-category-head";ch.textContent=c.label;cat.append(ch);
   if(c.intro){const ci=document.createElement("p");ci.className="bestiary-category-intro";ci.textContent=c.intro;cat.append(ci)}
   for(const g of c.groups){
    const fam=document.createElement("section"),h=document.createElement("h4"),n=document.createElement("small"),grid=document.createElement("div");fam.className="bestiary-family";fam.dataset.family=g.id;h.textContent=g.label;n.textContent=` ${g.rows.length}`;h.append(n);grid.className="bestiary-grid";
    for(const r of g.rows){
      const b=document.createElement("button"),thumb=document.createElement("canvas"),text=document.createElement("span"),name=document.createElement("strong"),line=document.createElement("small");
      b.type="button";b.className="bestiary-row";b.dataset.i=String(cards.push(r)-1);thumb.className="bestiary-thumb";thumb.setAttribute("aria-hidden","true");thumb.width=thumb.height=1;
      name.textContent=r.name;line.textContent=bestiaryLine(r);text.className="bestiary-text";text.append(name,line);b.append(thumb,text);if(fresh.has(r.id))newMark(name,true);
      b.onclick=()=>{bestiaryView.scroll=journal.scrollTop;openJournal(`world:bestiary:${r.id}`);journal.scrollTop=0};
      grid.append(b);if(bestiaryObserver)bestiaryObserver.observe(thumb);else paintCreaturePortrait(thumb,r.id,BESTIARY.thumb,r.name);
    }
    fam.append(h,grid);cat.append(fam);
   }
   list.append(cat);
  }
  out.append(bar,list,none);apply();
}
// The hunt board's row on a creature's page (hunts.ts): before the thousandth crossing, a quiet line on a researched creature the
// board could call; after it, "Post a hunt" (or why not yet), or, while its hunt is posted, where it is and the way to call it off.
function huntRow(page,kind,rank){
  if(!huntable(kind)||rank<1)return;
  const box=document.createElement("section"),h=document.createElement("h4"),p=document.createElement("p"),acts=document.createElement("div");box.className="creature-hunt";h.textContent="Hunt";p.className="options-note";acts.className="hunt-actions";box.append(h,p);
  if(!huntBoardOpen(save)){h.remove();p.textContent=HUNTS.text.locked;box.className="creature-hunt locked";page.append(box);return}
  const a=activeHunt(save),g=huntGate(save,kind),redraw=()=>{persist();openJournal(`world:bestiary:${kind}`)};
  if(a&&a.kind===kind){p.textContent=`Posted at ${a.rx}, ${a.ry}. ${huntDetail(save,game.area==="overworld"?{rx:game.rx,ry:game.ry}:null)}`;acts.append(ctl(uiButton("Call off the hunt",()=>{game.cancelHunt();redraw()}),"danger"))}
  else if(g.ok){p.textContent=`Call it out of the Corridor: the board names ground nearby. ${HUNTS.text.swift(HUNTS.swift.seconds)}`;acts.append(ctl(uiButton("Post a hunt",()=>{const r=game.postHunt(kind);if(r.ok)chooseGuidance({pin:r.pin});redraw()}),"go"))}
  else p.textContent=g.text;
  if(openHuntBoard)acts.append(uiButton("Hunt board",()=>openHuntBoard()));
  box.append(acts);page.append(box);
}
// Back from a creature's page: the list, with its chip, its search and where it was scrolled.
export function bestiaryBack(){openJournal("world:bestiary");journal.scrollTop=bestiaryView.scroll}
// A creature's page (a sub-view: Back and "‹ Bestiary" return to the list). The Bestiary's lore (2026-12-18): the name and its
// family, the painting, one plain line of what it does, its lore (tiers as research and the deep reaches open them, a quiet hint for
// each still closed), its moves (only those seen, "???" for the rest; detail as research rises), its nature at the last rank, the
// variants recorded, its research (kills, rank, the kills to the next) and its Echo, held or not, with the way to set it.
function renderCreaturePage(out,id){
  const r=bestiaryRecords().find((q)=>q.id===id),back=uiButton("‹ Bestiary",()=>bestiaryBack());back.className="bestiary-back menu-back";out.append(back);
  if(!r){const p=document.createElement("p");p.className="options-note";p.textContent="This creature is not in your Bestiary.";out.append(p);return}
  const foundry=id.startsWith("foundry:"),kind=foundry?save.codex?.foundry?.[id.slice(8)]?.kind||"":id,pack=isPackKind(id)?MONSTER_PACK[id]:null;
  const great=researchGreat(kind),kills=researchKills(save,kind,r.slain),rank=foundry?(r.slain?RESEARCH.lore.deeper:0):researchRank(kills,great),next=researchNext(kills,great);
  const page=document.createElement("article"),head=document.createElement("header"),h=document.createElement("h3"),epi=document.createElement("p"),fam=document.createElement("p"),art=document.createElement("canvas"),plain=document.createElement("p");
  page.className="creature-page";head.className="creature-page-head";h.textContent=r.name;epi.className="creature-epithet";epi.textContent=r.epithet;fam.className="creature-family";fam.textContent=(BESTIARY.families.find(([f])=>f===r.family)||[,""])[1];head.append(h);if(r.epithet)head.append(epi);if(fam.textContent)head.append(fam);
  art.className="creature-painting";art.setAttribute("role","img");art.setAttribute("aria-label",`${r.name}, as you met it`);paintCreaturePortrait(art,r.id,200,r.name);
  plain.className="creature-plain";plain.textContent=bestiaryPlainLine(r.lore,!!pack);page.append(head,art);
  if(FIELD_PAINTED.has(id)){const b=uiButton("Full painting",()=>openCreatureViewer(id,r.name,ELITE_PORTRAITS[id]||CREATURE_PORTRAITS[id],!!ELITE_PORTRAITS[id]));b.className="creature-full";page.append(b)}
  page.append(plain);
  { const seen=captureScenesOf(kind).filter((k)=>save.captureScenes?.seen?.includes(k)); if(seen.length){const sh=document.createElement("h4"),box=document.createElement("section");sh.textContent="Scenes";box.className="creature-scenes settings-grid";box.append(sh);for(const k of seen)box.append(uiButton(CAPTURE_SCENES[k].title,()=>playCaptureReplay(k,`world:bestiary:${id}`)));page.append(box)} } // capture scenes seen for this beast, to watch again
  const extra={met:ROOF_KINDS.includes(id)?[ROOF_DWELLERS.codex]:[],deeper:PENTAGON_LORE.vent[id]?[PENTAGON_LORE.vent[id]]:[],gated:save},tiers=bestiaryLoreTiers(kind,rank,bestiaryDeep(save),extra);
  if(tiers.length){const lh=document.createElement("h4"),box=document.createElement("section");lh.textContent="Lore";box.className="creature-lore";box.append(lh);for(const t of tiers){const p=document.createElement("p");p.className=t.text?`lore-tier lore-${t.tier}`:"lore-tier lore-locked options-note";p.textContent=t.text||t.hint;box.append(p)}page.append(box)}
  const moves=pack?bestiaryMoves(save,id,rank):[];
  if(moves.length){const mh=document.createElement("h4"),ul=document.createElement("ul");mh.textContent="Moves";ul.className="creature-moves";for(const m of moves){const li=document.createElement("li"),n=document.createElement("strong");if(m.unseen){li.className="move-unseen";n.textContent=RESEARCH.hints.unseen;li.append(n);ul.append(li);continue}n.textContent=m.name;li.append(n);if(m.text)li.append(` · ${m.text}`);if(m.detail){const d=document.createElement("small");d.className="move-detail";d.textContent=m.detail;li.append(d)}ul.append(li)}page.append(mh,ul)}
  if(pack&&rank>=RESEARCH.notes){const nature=bestiaryNature(id);if(nature){const nh=document.createElement("h4"),np=document.createElement("p");nh.textContent="Field notes";np.className="creature-nature";np.textContent=nature;page.append(nh,np)}}
  if(!foundry){const v=creatureVariants(id,r.name),vs=v.querySelector("summary");if(vs)vs.textContent="Variants seen";page.append(v)}
  const kill=document.createElement("p");kill.className="creature-kills";kill.textContent=bestiaryKillLine(r);
  if(!foundry){const rs=document.createElement("section"),rh=document.createElement("h4"),rl=document.createElement("p");rs.className="creature-research";rh.textContent=rank>0?`Research rank ${rank}`:"Research · seen";rl.className="options-note";rl.textContent=next?`${next.need===1?"1 more kill":`${next.need} more kills`} for rank ${next.rank}.`:"Research complete.";rs.append(rh,kill,rl);page.append(rs);huntRow(page,kind,rank)}else page.append(kill);
  if(r.echo){const box=document.createElement("section"),eh=document.createElement("h4"),et=document.createElement("p"),es=document.createElement("p");box.className="creature-echo"+(r.held?" held":"");
    if(r.held||rank>=RESEARCH.notes){eh.textContent=`Echo · ${r.echo.name}`;et.textContent=r.echo.text;es.className="options-note";
    es.textContent=r.held?"Held. Set it in Menu → Arcanum → Echoes.":"Not yet held.";box.append(eh,et,es);if(r.held)box.append(ctl(uiButton("Open Echoes",()=>openEchoes()),"go"))}
    else{eh.textContent="Echo";es.className="options-note";es.textContent=RESEARCH.hints.echo(RESEARCH.notes);box.append(eh,es)}page.append(box)}
  out.append(page);
}
