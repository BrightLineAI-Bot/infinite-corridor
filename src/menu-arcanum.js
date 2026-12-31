// The Arcanum (release 109; moved out of main.ts, code only): one shell (arcanumShell) for the Wayfarer, Spells and skills,
// Glyphs, Echoes, the Lattice, Paths and the How-tos (menus phase 6). Game rules live in constellation.ts, glyphs.ts, echoes.ts
// and their kin; the preset swap, stat allocation (game.allocate) and the compass pick from Paths (pathsCompass) stay outside.
import { relicArmorLines, relicArmorOf } from "./relic-armor.js?v=r1566-f859519555ee"; // relic armour (2026-12-24)
import { droneGate } from "./vehicle-gates.js?v=r1566-f859519555ee";
import { characterStats, syncCharacterStats, toughness, threatStep, threatMax, THREAT_SIGIL, DAMAGE_REDUCTION } from "./game.js?v=r1566-f859519555ee";
import { ESSENCE_WALK, essenceExempt, IMBUE, imbueAmount, HEAVENLY_PACT, pactCost, pactShare, pactReaches, FORESTROKE, forestrokeCost } from "./brawler-spells.js?v=r1566-f859519555ee";
import { wayfarerDamage, WAYFARER_DAMAGE } from "./combat.js?v=r1566-f859519555ee";
import { MONSTER_PACK } from "./monster-pack.js?v=r1566-f859519555ee";
import { APERTURE_SKILLS, apertureBand, SPELLS, spellOpen, skillRank, APERTURE_BANDS, SCALING_LABELS, scalingOf, scaledGearNames, weaponKey } from "./items.js?v=r1566-f859519555ee";
import { CRIPPLE_VORTEX, KNEECAPPER } from "./cripple-spells.js?v=r1566-f859519555ee";
import { EXPLORATION } from "./journey-start.js?v=r1566-f859519555ee";
import { pathsReason, bandOpensText, listenerGated, PATHS_WORDS, PATHS, pathsModel, pathsHeaderText } from "./paths.js?v=r1566-f859519555ee";
import { packDot, hintMode, clearPackDot } from "./hints.js?v=r1566-f859519555ee";
import { worldWithheld, MILESTONE_FOR, milestoneLine, featCount, WORLD_ROUTE_OF } from "./world-routes.js?v=r1566-f859519555ee";
import { storyWithheld } from "./quests.js?v=r1566-f859519555ee";
import { ensureTesseracts, TESSERACTS, setTesseract, tesseractClassText, tesseractLine, shatterTesseract } from "./tesseracts.js?v=r1566-f859519555ee";
import { GLYPHS, SPELL_SOCKETS, duplicateGlyphNotes, describeHost, LAYOUT_HOSTS, FIFTH_SOCKET, socketShown, socketOpen, saveGlyphLayout, applyGlyphLayout, socketGlyph, GLYPH_IDS, glyphFitsHost, glyphDustCost, craftGlyph, RESONANCES, TRIADS } from "./glyphs.js?v=r1566-f859519555ee";
import { notchesUsed, notchesFor, nextNotchUnlock, ECHO_IDS, ECHOES, toggleEcho, toggleLatticeEcho, BOSS_ECHO } from "./echoes.js?v=r1566-f859519555ee";
import { MOVEMENT_MASTERY, masteryOn, masteryAffinity } from "./movement-mastery.js?v=r1566-f859519555ee"; // Movement Mastery (2026-12-27): its affinity among the dials
import { ATTRIBUTES, ensureSlots, SLOTS, SLOT_ORDER, slotLabel, setSlot, PRESETS, LANTERN, lanternLit, slotToolName, slotted, slotTool, FRAME_TOOLS, activePairing, CASTABLES, PAIRINGS } from "./spell-slots.js?v=r1566-f859519555ee";
import { ALT_PASSIVES, NODE_EFFECTS, pointsFree, POINT_EVERY, BRANCH_IDS, BRANCHES, hasNode, WORLD_WAIT, branchCaps, learnRank, learnMod, capstoneOf, chooseCap, learnExtra, aerialDiscipline, learnAerialStep, altChosen, altOpen, toggleAlt, ALT_UNLOCK_TIER, respecCost, respec, passiveForm, toggleLatticePassive, latticePassiveGroups, PASSIVE_KEYS } from "./constellation.js?v=r1566-f859519555ee";
import { fieldForm, FIELD_KEYS, TOOL_FORM_KEYS } from "./lattice-fields.js?v=r1566-f859519555ee";
import { APERTURE_BOARD, BOARD_WORDS, NODE_IDS, KEYSTONE_IDS, boardOpen, boardSpent, boardHeaderText, nodeRow, ranksCost, buyRanks, buyKeystone, keystoneOn, keystoneOwned, toggleKeystone, keystoneOpen, respecBoard, respecMarks } from "./aperture-board.js?v=r1566-f859519555ee"; // the Aperture board (2026-12-20)
import { BEASTMASTER, beastmasterOffered } from "./beast-mounts.js?v=r1566-f859519555ee"; // Beastmaster (2026-12-27): offered once a Triceratops is in the stable
import { ASCETIC, spikesOffered, isAscetic, headdressGlyphText } from "./ascetic-headdress.js?v=r1566-f859519555ee"; import { spikesSlotted, passiveIdle } from "./lattice-fields.js?v=r1566-f859519555ee"; // Viscera Spikes (2026-12-24): offered once a Headdress is found; idle without it
import { NIMBUS, NIMBUS_WORDS, nimbusOwned, nimbusHeld, nimbusWear, nimbusSlot, nimbusOffered, nimbusText, nimbusWhyNot } from "./nimbus.js?v=r1566-f859519555ee"; import { drawNimbusIcon } from "./nimbus-view.js?v=r1566-f859519555ee"; // the Nimbus (2026-12-19): found in the world; its own slot on the Wayfarer page before the Lattice opens, a Lattice passive after
import { ensureLattice, latticeOpen, nextSlotCost, latticeCountLine, LATTICE_LORE, latticePassives, latticeEchoes, latticeSlots, TRANSIT_LATTICE, unlockSlot, farSlotLocked, farSlotWhy, KINDS as LATTICE_KINDS } from "./transit-lattice.js?v=r1566-f859519555ee";
import { journeyStats } from "./persistence.js?v=r1566-f859519555ee";
import { STATS } from "./types.js?v=r1566-f859519555ee";
import { compendium } from "./progression.js?v=r1566-f859519555ee";
import { arcanumTabs, arcanumHowtoGroups, wayfarerDials, menuNew, SLOT_DRAG, slotSwapPlan, slotDropIndex } from "./atlas-view.js?v=r1566-f859519555ee";
import { tabRowHints, menuTabs, rememberMenuTab, markSection, sectionHeadEl, infoFold, menuSound, newMark, seenNow, listSearch, menuAt } from "./menu-shell.js?v=r1566-f859519555ee";
// main.js?v=r1566-f859519555ee's own names, and the other menus', bound once by main.ts (bindMenus), before any panel can open; all are
// constants and functions that never change after load.
let uiButton, swapPresetNow, ITEM_NAMES, pausePanel, body, panel, save, settings, game, persist, pauseForOverlay, resume,
  pathsCompass, openForge, closeWardrobe, openPack, openJournal;
export function bindMenuArcanum(h) {
  ({uiButton, swapPresetNow, ITEM_NAMES, pausePanel, body, panel, save, settings, game, persist, pauseForOverlay, resume,
  pathsCompass, openForge, closeWardrobe, openPack, openJournal} = h);
}

// ---------------------------------------------------------------- the Arcanum (release 109)
// One place for spells, the Aperture Constellation, Glyphs and Echoes (Tim, 2026-10-16), styled understated at his
// request. Tabs share one shell; nodes, sockets and tiles are tapped instead of picked from lists.
// Game rules are unchanged and live in constellation.ts, glyphs.ts and echoes.ts.
let spellPathScroll=0; // release 497: the spell row's sideways scroll
let arcanumFocus=null,arcanumSocket=null,arcanumAtShrine=false,tessSlot=null,tessShatter=null;
export function el(tag,cls,text){ // small DOM helper for the Arcanum
 const q=document.createElement(tag);if(cls)q.className=cls;if(text!==undefined)q.textContent=text;return q}
function arcanumShell(tab,title,subtitle,fold=null){ // menus phase 2: `fold` [title, lines]: the long rule behind an ⓘ fold under the tabs
pauseForOverlay();if(pausePanel.open)pausePanel.close();closeWardrobe();body.replaceChildren(sectionHeadEl('arcanum')); // menus phase 4: the hub's section; phase 5: the Arcanum by its own name again
 const h=el('h2','',title),sub=el('p','',subtitle),tabs=el('div','codex-tabs arc-subtabs section-tabs');
 const fresh={echoes:menuNew(save,'echoes').length>0,glyphs:menuNew(save,'glyphs').length>0}; // menus phase 7: a new Echo or glyph, not yet looked at
 for(const[id,label]of arcanumTabs({lattice:latticeOpen(save),board:boardOpen(save)})){const b=uiButton(label,()=>{({wayfarer:()=>openWayfarer(),paths:()=>openPaths(),constellation:()=>openSkills(arcanumAtShrine),board:()=>openBoard(),glyphs:openGlyphs,echoes:openEchoes,lattice:openLattice,howto:()=>openHowtos()})[id]()});if(id===tab)b.setAttribute('aria-current','page');else newMark(b,fresh[id]);tabs.append(b)} // menus phase 6: no Lattice tab until it opens; phase 7: the tab ticks from main.js?v=r1566-f859519555ee's one listener
 markSection(panel,'arcanum',tab);rememberMenuTab('arcanum',tab);
 body.append(tabs,h,sub);tabRowHints(tabs); /* menus phase 4: the sub-tabs sit under the header, one sticky block, then the page's title */ /* menu phase 3: one sideways row, like the Pack's */if(fold)body.append(infoFold(fold[0],fold[1]));if(!panel.open)panel.showModal()}
// Menus phase 4: the Arcanum from the hub, on its last tab (phase 6: the Wayfarer the first time; a remembered Lattice tab
// that has not opened yet falls back to it, in openLattice).
const ARCANUM_OPEN={wayfarer:()=>openWayfarer(),constellation:()=>openSkills(),board:()=>openBoard(),glyphs:()=>openGlyphs(),echoes:()=>openEchoes(),lattice:()=>openLattice(),paths:()=>openPaths(),howto:()=>openHowtos()};
export function openArcanum(){return(ARCANUM_OPEN[menuTabs.arcanum]||ARCANUM_OPEN[menuTabs.build]||ARCANUM_OPEN.wayfarer)()} // menuTabs.build: the tab a phase 4 device remembered
function arcanumFooter(){const f=el('footer','arc-foot');f.append(uiButton('Forge',openForge),uiButton('Pack',openPack),uiButton('Resume',resume));body.append(f)}
// Menus phase 6: one card for Echoes, glyphs, Tesseracts and the Lattice's choices (styles.css .arc-card): a mark (a sigil,
// or an Echo's notch cost) with a small figure at its right, the name, one line, then its state or its buttons.
function arcCard(tag,cls,{mark='',meta='',name='',line='',state=''}={}){const c=el(tag,`arc-card ${cls}`);if(tag==='button')c.type='button';
 const top=el('span','arc-card-top');top.append(el('span','arc-card-sigil',mark));if(meta)top.append(el('small','arc-card-meta',meta));c.append(top,el('strong','arc-card-name',name));
 if(line)c.append(el('small','arc-card-line',line));if(state)c.append(el('em','arc-state',state));return c}
// Menus phase 6: the Wayfarer (moved in from the Pack, where it was a tab): level and XP, the readouts as they stand (atlas-view.ts
// wayfarerDials: only what counts), the five attributes with Increase while points wait, and the journey's figures folded away.
// Built when the tab opens; Increase redraws it.
const STAT_HELP={
 Might:"+2 damage per rank with Might gear.", // Tim 2026-11-12 (items.ts WEAPON_SCALING / TOOL_SCALING)
 Finesse:"+3 maximum stamina per rank, and +2 damage per rank with Finesse gear.",
 Focus:"About +2.3 spell damage per rank, +1 to magic shots and +2 to Focus weapons.",
 Vigor:"+8 maximum health per rank.",
 Resolve:"+2% damage resistance per rank up to "+Math.round(DAMAGE_REDUCTION.soft*100)+"% in all; past "+Math.round(DAMAGE_REDUCTION.soft*100)+"% every rank (and more armor) still adds, with diminishing returns toward a "+Math.round(DAMAGE_REDUCTION.cap*100)+"% cap.", // the numbers are the curve's own (stages.ts DAMAGE_REDUCTION; Tim 2026-12-18: the text said 75%)
};
function openWayfarer(){
 const d=characterStats(save),pts=Math.max(0,Number(save.statPoints)||0),fmt=(v)=>(Number(v)||0).toLocaleString("en-US"),primary=save.equipment?.primary;
 arcanumShell('wayfarer',String(save.name||'Wayfarer'),`Level ${save.level} · ${pts?`${pts} stat point${pts===1?'':'s'} to spend`:'no stat points to spend'}`);
 {const xp=el('div','wf-xp'),bar=el('div','quest-meter'),fill=el('span'),need=Math.max(1,Number(save.nextXp)||1);fill.style.width=`${Math.max(0,Math.min(100,(Number(save.xp)||0)/need*100)).toFixed(1)}%`;bar.append(fill);bar.setAttribute('role','img');bar.setAttribute('aria-label',`XP ${fmt(save.xp)} of ${fmt(need)}`);
  xp.append(el('small','',`XP ${fmt(save.xp)} / ${fmt(need)} to level ${(Number(save.level)||1)+1}`),bar);body.append(xp)}
 const dials=el('section','wf-dials');dials.setAttribute('aria-label','Readouts');
 for(const q of wayfarerDials({maxHp:save.maxHp,maxStamina:save.maxStamina,reduction:d.damageReduction,toughness:toughness(save.maxHp,d.damageReduction),melee:wayfarerDamage(d.meleeBonus),magic:wayfarerDamage(d.magicBonus),
  weapon:primary?{name:primary.name,bonus:wayfarerDamage(d.weaponBonus),scaling:SCALING_LABELS[scalingOf(primary)]||'Might'}:null,reach:d.attackReach,speed:d.moveSpeed,
  threat:{step:threatStep(save),max:threatMax(save),damage:THREAT_SIGIL.damage,health:THREAT_SIGIL.health}})){const r=el('div','wf-dial');r.append(el('small','wf-dial-label',q.label),el('strong','wf-dial-value',q.value));if(q.note)r.append(el('small','wf-dial-note',q.note));dials.append(r)}
 {const b=typeof game.dodgePopScale==='function'?game.dodgePopScale():null; // the dodge pops (game.ts DODGE_BURST, 2026-12-23): each source's pop, all grown by one shared bonus; shown once any is set
  if(b&&b.sources){const w=(v)=>wayfarerDamage(v).toLocaleString('en-US'),pops=[b.emberPop?`Ember Wake ${w(b.emberPop)}`:'',b.afterPop?`Afterimage ${w(b.afterPop)}`:'',b.thunderPop?`Thunder ${b.thunderTargets}× ${w(b.thunderPop)}`:'',b.wormPop?`Upheaval ${w(b.wormPop)}`:'',b.riftPop?`Rift ${w(b.riftPop)}`:'',b.cavePop?`Cave-In ${w(b.cavePop)}`:'',b.shearCut?`Shear ${BOSS_ECHO.shear.cuts}× ${w(b.shearCut)}`:'',b.gloamPop?`Gloam ${w(b.gloamPop)}`:'',b.tollPop?`Toll ${w(b.tollPop)}`:'',b.coursePop?`Course ${w(b.coursePop)}`:'',b.titheMark?`Tithe ${w(b.titheMark)}/tithe`:''].filter(Boolean) /* the Boss Echoes' pops (echoes.ts BOSS_ECHO) */,r=el('div','wf-dial');
   r.append(el('small','wf-dial-label','Dodge pops'),el('strong','wf-dial-value',pops.length?`+${Math.round(b.increase*100)}%`:'none'),el('small','wf-dial-note',pops.length?`a pop each: ${pops.join(' · ')}`:'no pop source: Ember Wake, Afterimage, Worm\'s or Rift Upheaval, or Thunder Step'));dials.append(r)}}
 if(masteryOn(save)){const k=masteryAffinity(save),M=MOVEMENT_MASTERY,r=el('div','wf-dial');r.append(el('small','wf-dial-label',M.name),el('strong','wf-dial-value',M.names[k]),el('small','wf-dial-note',M.notes[k]));dials.append(r)} // Movement Mastery: what the dodge pops feed (movement-mastery.ts masteryAffinity)
 body.append(dials);
 if(nimbusOwned(save)){const on=nimbusHeld(save),lat=nimbusSlot(save)==='lattice',card=el('section','arc-branch wf-nimbus'),icon=nimbusIcon(); // the Nimbus (2026-12-19): its own slot (free) until the Lattice opens; then a Lattice passive, linked there
  const b=lat?uiButton('Open the Lattice ›',()=>openLattice('passives')):uiButton(on?'Unequip':'Equip',()=>{game.message=nimbusWear(save,!on).message;syncCharacterStats(save);persist();openWayfarer()});
  b.setAttribute('aria-pressed',String(on));b.className='ctl-go wf-nimbus-toggle';b.style.marginTop='8px';const head=el('strong','',`${NIMBUS_WORDS.card} · ${NIMBUS.name}`),aside=on?nimbusWhyNot(game):'',state=el('em','arc-state',lat?(on?(aside?`${NIMBUS_WORDS.inLattice}. ${aside}`:NIMBUS_WORDS.inLattice):NIMBUS_WORDS.notInLattice):on?(aside?`Equipped. ${aside}`:'Equipped: you ride it'):'Unequipped: you walk') /* held but not ridden: what carries her in its place (nimbus.ts nimbusAside) */,text=el('small','',nimbusText());head.style.display='block';state.style.display='block';state.style.minHeight='22px';text.style.display='block';text.style.clear='both';if(icon)card.append(icon);card.append(head,state,text,b);body.append(card)}
 body.append(el('h3','wf-head',pts?`Attributes · ${pts} to spend`:'Attributes'));
 for(const stat of STATS){const row=el('div','wf-stat'),v=Number(save.stats?.[stat])||1;row.append(el('strong','wf-stat-name',stat),el('span','wf-stat-value',String(v)),el('small','wf-stat-help',STAT_HELP[stat]));
  {const kind={Might:'might',Finesse:'stamina',Focus:'magic'}[stat],gear=kind?scaledGearNames(kind):[];if(gear.length){const fold=infoFold(`${gear.length} weapons and tools scale with ${stat}`,[gear.join(', ')+'.']);fold.classList.add('stat-gear');row.append(fold)}} // menus phase 2: the gear list behind a fold
  if(pts){const up=uiButton('Increase',()=>{game.allocate(stat);persist();openWayfarer()});up.className='ctl-go wf-up';up.setAttribute('aria-label',`Increase ${stat}`);row.append(up)}
  body.append(row)}
 {const fold=el('details','paths-fold wf-journey'),rows=el('div','wf-journey-rows');fold.append(el('summary','','Your journey')); // release 387's figures
  for(const[label,value]of journeyStats(save)){const r=el('p','wf-journey-row');r.append(el('span','',label),el('strong','',String(value)));rows.append(r)}fold.append(rows);body.append(fold)}
 arcanumFooter()}
// The Aperture board (aperture-board.ts; Tim, 2026-12-20): the late sink for constellation points. Nodes in groups, each a compact
// row (its rank, what it gives now, the next rank and its cost, then +1 / +10 / +100 buttons, a capped node's last one filling it
// to its cap); keystones as cards, locked until their band, a bought one turned on or off for free (toggleKeystone); Unlearn
// (for marks) only where the constellation's respec is: Spells opened at a shrine (openSkills(true), boardRespecButton). Built when opened.
// The board's respec at a shrine (beside the constellation's): marks on the APERTURE_BOARD.respec curve; `after` redraws.
function boardRespecButton(after){const m=respecMarks(save),have=Math.max(0,Number(save.currency)||0),r=uiButton(`Unlearn the Aperture board · ${m.toLocaleString('en-US')} marks (you have ${have.toLocaleString('en-US')})`,()=>{const q=respecBoard(save,true);game.message=q.message;if(q.ok)game.refreshDerivedStats?.();persist();after()});r.className='arc-respec';if(have<m)r.disabled=true;return r}
function openBoard(){if(!boardOpen(save))return openSkills(arcanumAtShrine);
 const free=pointsFree(save),spent=boardSpent(save),value=save.perception?.aperture||0,fmt=(n)=>Number(n).toLocaleString('en-US');
 arcanumShell('board',BOARD_WORDS.title,`${BOARD_WORDS.line(free,spent)} Aperture ${fmt(value)} (${apertureBand(value).name}).`,['How the board works',BOARD_WORDS.fold]);
 const done=(r)=>{game.message=r.message;if(r.ok){menuSound('confirm');game.refreshDerivedStats?.()}persist();openBoard()};
 for(const[gid,gname]of APERTURE_BOARD.groups){body.append(el('h3','ab-group',gname));const list=el('div','ab-list');
  for(const id of NODE_IDS){if(APERTURE_BOARD.nodes[id].group!==gid)continue;const q=nodeRow(save,id),row=el('div','ab-node'+(q.capped?' capped':''));row.dataset.node=id;
   const head=el('div','ab-head');head.append(el('strong','ab-name',q.name),el('span','ab-rank',q.capped?`Rank ${q.rank} · cap`:`Rank ${q.rank}`));row.append(head);
   row.append(el('small','ab-what',`${q.what}: ${q.now}`),el('small','ab-next',q.capped?'At its cap.':`Rank ${q.rank+1}: ${q.next} · ${fmt(q.cost)} pt${q.cost===1?'':'s'}`));
   if(!q.capped){const btns=el('div','ab-buy'),room=q.max-q.rank,seen=new Set();
    for(const k of APERTURE_BOARD.steps){const n=Math.min(k,room);if(seen.has(n))continue;seen.add(n);const cost=ranksCost(id,q.rank,n),b=uiButton(`+${n} · ${fmt(cost)}`,()=>done(buyRanks(save,id,n)));b.className='ctl-go';b.setAttribute('aria-label',`${q.name}: buy ${n} rank${n===1?'':'s'} for ${fmt(cost)} points${n<k?' (to its cap)':''}`);if(q.cost>free)b.disabled=true;btns.append(b)}
    row.append(btns)}
   list.append(row)}
  body.append(list)}
 body.append(el('h3','ab-group','Keystones'),el('p','arc-hint','Big, build-defining nodes, each opened at a later Aperture band and bought once.'));
 {const grid=el('div','arc-grid ab-keys');for(const id of KEYSTONE_IDS){const K=APERTURE_BOARD.keystones[id],own=keystoneOwned(save,id),on=keystoneOn(save,id),open=keystoneOpen(save,id),band=APERTURE_BANDS[K.tier];
   const c=arcCard('div',on?'on':open?'':'unknown',{mark:'✧',meta:`${fmt(K.cost)} pts`,name:K.name,line:K.text});c.dataset.keystone=id;c.append(el('small','ab-trade',`Trade-off: ${K.trade}`));
   if(own){c.append(el('em','arc-state',on?'On':'Off · no effect, no trade-off'));const t=uiButton(on?'Turn off · free':'Turn on · free',()=>done(toggleKeystone(save,id)));t.className=on?'':'ctl-go';t.setAttribute('aria-pressed',String(on));t.setAttribute('aria-label',`${K.name}: ${on?'on; turn it off':'off; turn it on'} (free)`);c.append(t)}else if(!open)c.append(el('em','arc-state',`Opens at ${band.name} · Aperture ${fmt(band.threshold)}`));
   else{const b=uiButton(`Set it · ${fmt(K.cost)} pts`,()=>done(buyKeystone(save,id)));b.className='ctl-go';if(free<K.cost)b.disabled=true;c.append(b)}
   grid.append(c)}body.append(grid)}
 body.append(el('p','arc-why',spent?`Unlearn the whole board at a shrine (Attune; the button is under Spells, beside the constellation's respec) for ${respecMarks(save).toLocaleString('en-US')} marks: every point comes back. Turning a keystone off or on is free.`:'Nothing set yet. Points you spend here can be unlearned at a shrine, for marks.'));
 arcanumFooter()}
// Menus phase 6: the How-tos (the Reciter's Tome's "What the Corridor Taught You", progression.ts compendium) for what the
// Arcanum holds, one fold per group. An entry known only as a rumour is named, no more; nothing unknown is named or counted
// beyond its group's total, as in the Tome. Gear, supplies, mounts and marginalia stay in the Tome (World → Lore), which keeps
// the Pace line and each ability's full page with Try it.
const howtoFolds=new Set(); // open groups, this session only (never saved)
function openHowtos(){
 const c=compendium(save),wanted=arcanumHowtoGroups({lattice:latticeOpen(save)}),groups=wanted.map((id)=>c.groups.find((g)=>g.id===id)).filter((g)=>g&&g.entries.length);
 arcanumShell('howto','How-tos','How each thing in the Arcanum is used: its controls, what it does and where it came from. Only what you know is here.');
 for(const g of groups){const d=el('details','paths-fold howto-group'),sum=el('summary','',g.title),more=g.entries.length-g.owned;sum.append(el('small','',`${g.owned} of ${g.total} yours${more?` · ${more} more known`:''}`));d.append(sum);
  const fill=()=>{if(d.dataset.built)return;d.dataset.built='1';
   for(const e of g.entries){if(e.state==='rumoured'){d.append(el('p','howto-rumour',`${e.name} · ${e.label}`));continue}
    const q=el('details','howto-entry'),s=el('summary','',e.name);s.append(el('small','',e.state==='owned'?'':` · ${e.label}`));q.append(s);if(e.hint)q.append(el('p','arc-hint',e.hint));
    for(const[label,text]of[['How to',e.controls],['What it does',e.does],['How it came',e.obtained]])if(text){const p=el('p','');p.append(el('strong','',`${label}. `),text);q.append(p)}
    d.append(q)}};
  if(howtoFolds.has(g.id)){d.open=true;fill()}d.addEventListener('toggle',()=>{if(d.open){howtoFolds.add(g.id);fill()}else howtoFolds.delete(g.id)});body.append(d)}
 if(boardOpen(save)){const d=el('details','paths-fold howto-group'),sum=el('summary','',BOARD_WORDS.title),q=el('div','howto-entry');sum.append(el('small','',`${boardSpent(save).toLocaleString('en-US')} points set`));for(const t of BOARD_WORDS.howto)q.append(el('p','',t));d.append(sum,q);body.append(d)} // the Aperture board (aperture-board.ts): its own entry, outside the compendium's counted groups
 if(!groups.length)body.append(el('p','arc-why','Nothing yet. What you learn appears here.'));
 const tome=uiButton("Reciter's Tome ›",()=>openJournal('taught'));tome.className='arc-tome';tome.dataset.cue='confirm'; /* menus phase 7: main.js?v=r1566-f859519555ee's one listener confirms it */body.append(el('p','arc-hint howto-tome','Everything the Corridor taught you, with the Pace line and a page for each ability to try in the Training Yard, is in World → Lore.'),tome);
 arcanumFooter()}
// Release 157: element badges and Active/Passive tags so it is clear what each entry is and what it touches.
function elemBadge(attr){const a=ATTRIBUTES[attr],b=el('span','arc-elem',`${a.icon} ${a.name}`);b.style.setProperty('--elem',a.color);return b}
// Menus tighten: a heading over one kind of castable in Arcanum → Spells ("Spells", "Skills"), with one line on what they are.
function groupHead(title,kind,line){const h=el('header',`arc-group-head ${kind}`);h.dataset.group=kind;h.append(el('h3','',title),el('small','',line));return h}
function kindTag(text,active){return el('span',`arc-kind ${active?'active':'passive'}`,text)}
function nodeKind(n,skill){if(n.id==='active')return n.alt?[`Passive · changes how ${APERTURE_SKILLS[ALT_PASSIVES[n.ref]?.affects]?.name||skill.name} works`,false]:['Active · cast it from slot A, B, C or D',true];const k=n.kind||(n.alt?ALT_PASSIVES[n.ref]?.kind:NODE_EFFECTS[n.ref||n.id]?.kind);/* n.kind: Exploration's Long Quickening capstone and Aerial Step discipline (progression Phase 3) */return k==='cast'?['Active · a new ability for slot A, B, C or D',true]:k==='always'?['Passive · always on',false]:k==='changes'?[`Passive · changes how ${skill.name} works`,false]:[`Passive · works while ${skill.name}'s buff is running`,false]}
// Menus tighten: the slot rows' swap. slotPick is the slot whose letter was tapped (the next letter tapped swaps with it); slotMenu
// the slot whose ⋯ is open. Both are this page's only, never saved. A swap is the one setSlot call slotSwapPlan names (setSlot
// swaps what the other slot held), so the preset, its pairing, the HUD's buttons and the cooldowns (kept by spell, not slot)
// follow it exactly as they follow "Set in A".
let slotPick=null,slotMenu=null;
function slotSwapNow(from,to){slotPick=null;slotMenu=null;let r=null;for(const[q,key]of slotSwapPlan(ensureSlots(save),from,to)){r=setSlot(save,q,key);if(r.ok)break}
 if(r){game.message=r.ok&&!r.pairing?`Slots ${slotLabel(from)} and ${slotLabel(to)} swapped.`:r.message;if(r.ok)menuSound('confirm');persist()}openSkills(arcanumAtShrine)}
// The drag (pointer events, so touch and mouse alike): a press on a letter drags once it moves past SLOT_DRAG.slopPx; a press
// held still on the rest of a row for SLOT_DRAG.longPressMs drags too, and moving first is a scroll (the browser takes it and
// the press is dropped), so a plain swipe never starts one. The rows' spans are read once when a drag starts; a ghost of the row
// follows the finger and the row under it is lit; letting go there swaps. Nothing runs between drags: listeners on this list only.
function slotDrag(list){const rows=[...list.querySelectorAll('.arc-slot')];let d=null,eat=false;
 const end=()=>{if(!d)return;clearTimeout(d.timer);d.ghost?.remove();for(const r of rows)r.classList.remove('dragging','drop-target');list.classList.remove('is-dragging');d=null};
 const start=()=>{if(!d||d.on)return;d.on=true;if(!d.handle)try{d.row.setPointerCapture(d.id)}catch{}/* the letter holds its own capture from the press */const L=list.getBoundingClientRect(),R=d.row.getBoundingClientRect();d.spans=rows.map((r)=>{const b=r.getBoundingClientRect();return[b.top,b.bottom]});
  const g=d.row.cloneNode(true);g.querySelector('.arc-slot-tools')?.remove();g.classList.add('slot-ghost');g.setAttribute('aria-hidden','true');g.style.top=`${R.top-L.top}px`;d.ghost=g;list.append(g);d.row.classList.add('dragging');list.classList.add('is-dragging');try{navigator.vibrate?.(10)}catch{}};
 const over=(y)=>{const i=slotDropIndex(d.spans,y);d.to=i>=0?rows[i]:null;for(const r of rows)r.classList.toggle('drop-target',r===d.to&&r!==d.row);d.ghost.style.transform=`translateY(${y-d.y0}px)`};
 list.addEventListener('pointerdown',(e)=>{if(d||e.button>0)return;const row=e.target.closest('.arc-slot'),handle=!!e.target.closest('.slot-grip');if(!row||(!handle&&e.target.closest('button,a,input,select,details')))return;
  d={id:e.pointerId,row,x0:e.clientX,y0:e.clientY,handle,on:false,to:null,timer:0,ghost:null};if(handle){try{e.target.closest('.slot-grip').setPointerCapture(e.pointerId)}catch{}}else d.timer=setTimeout(start,SLOT_DRAG.longPressMs)});
 list.addEventListener('pointermove',(e)=>{if(!d||e.pointerId!==d.id)return;if(!d.on){if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<=SLOT_DRAG.slopPx)return;if(!d.handle)return end();start()}e.preventDefault();over(e.clientY)});
 list.addEventListener('pointerup',(e)=>{if(!d||e.pointerId!==d.id)return;if(!d.on)return end();const from=d.row.dataset.slot,to=d.to?.dataset.slot;eat=true;setTimeout(()=>{eat=false},0);end();if(to&&to!==from)setTimeout(()=>slotSwapNow(from,to),0)}); // after the click this release makes (eaten above), so the redraw never takes it
 list.addEventListener('pointercancel',end);list.addEventListener('lostpointercapture',(e)=>{if(d?.on&&e.pointerId===d.id)end()});
 list.addEventListener('touchmove',(e)=>{if(d?.on&&e.cancelable)e.preventDefault()},{passive:false}); // a drag holds the page still
 list.addEventListener('contextmenu',(e)=>{if(d)e.preventDefault()}); // a long press is the drag, not the browser's menu
 list.addEventListener('click',(e)=>{if(eat){eat=false;e.stopPropagation();e.preventDefault();return}if(slotPick&&!e.target.closest('button')){const row=e.target.closest('.arc-slot');if(row&&row.dataset.slot!==slotPick)slotSwapNow(slotPick,row.dataset.slot)}},true)}
// Constellation: each branch is a path of glowing nodes — the active (with rank pips), its modifier, then two capstones.
export function openSkills(atShrine=false){if(!redrawing('constellation')){slotPick=null;slotMenu=null}/* menus tighten: a fresh look starts with no slot picked or open */arcanumAtShrine=atShrine;if(packDot(save,hintMode(settings)))clearPackDot(save);/* Phase 4: the Pack's dot goes once the Arcanum is opened */const value=save.perception?.aperture||0,free=pointsFree(save);
 arcanumShell('constellation',`Spells & Constellation`,`${free} point${free===1?'':'s'} free · Aperture ${value} (${apertureBand(value).name}) · ${boardHeaderText(save)}. Tap an entry to read it.${atShrine?' This shrine can reset everything.':''}`,["How points work",[`You gain one point for every ${POINT_EVERY} Aperture${save.constellation.bonus?`, plus ${save.constellation.bonus} kept from before`:''}.`,"Ranks and modifiers cost 1 point; capstones cost 2.","A mastered branch can take both capstones.","Respec at a shrine."]]); // menus phase 2: the rule as short lines behind a fold
 const sky=el('div','arc-sky');ensureSlots(save);
 {const key=el('section','arc-key');key.append(el('p','','Elements:'));for(const a of Object.keys(ATTRIBUTES))key.append(elemBadge(a));key.append(el('p','',''),kindTag('⚡ Active',true),el('span','',' you cast it from slot A, B, C or D, then it recovers. '),kindTag('Passive',false),el('span','',' works by itself once learned: always, or while that skill\'s buff is running.'));sky.append(key)}
 // 2026-11-15 (Tim: "we can do a b c and d"): the four slots are lettered in their on-screen order (SLOT_ORDER, SLOT_LABELS).
 const inSlot=(key)=>SLOTS.find(q=>save.magicSkills.slots[q]===key),slotButtons=(key,after)=>{const row=el('div','arc-slot-set');row.append(...SLOT_ORDER.map(q=>{const here=save.magicSkills.slots[q]===key,n=slotLabel(q),b=uiButton(here?`In slot ${n}`:`Set in ${n}`,()=>{const r=setSlot(save,q,key);game.message=r.message;persist();after();openSkills(atShrine)});if(here)b.disabled=true;return b}));return row}; // release 309; 874: the Build button is slot C; 2026-11-15: D, the utility place; menus tighten: one row of its own under the words
 // The four slots (release 874: C; 2026-11-15: D, the utility button), and the Pairing the attributes of B and C (save keys a and b) make.
 {const box=el('section','arc-branch arc-slots');box.append(el('h3','','Spell slots'));
  // Release 261: two spell presets; the slots below belong to the active one (the HUD's preset button switches them too).
  {const row=el('div','codex-tabs arc-presets');for(let i=0;i<PRESETS;i++){const b=uiButton(`Preset ${i+1}`,()=>{if((save.magicSkills.preset||0)!==i)swapPresetNow()/* release 541; shared with the Wardrobe */;slotPick=null;slotMenu=null;openSkills(atShrine)});if((save.magicSkills.preset||0)===i)b.setAttribute('aria-current','page');row.append(b)}box.append(row)
   // Release 874's per-preset utility row is gone (2026-11-15): the utility button is slot A of each preset, set below like the
   // others, and the Oculus has its own button under the compass.
  }
  const toolSym={build:'⚒',lantern:LANTERN.symbol,robot:'⛭',drone:'✈',item:'◇'},toolText=(t)=>t.tool==='lantern'?`${LANTERN.name} (${lanternLit(save)?'lit':'shuttered'})`:t.tool==='item'?`Item${t.item?` (${ITEM_NAMES[t.item]||t.item})`:' (choose it in Supplies)'}`:slotToolName(t);
  // Menus tighten (Tim, 2026-12-18: "that section is primarily just for displaying information"): one compact row a slot (its
  // letter, mark, name and element), and one quiet ⋯ that opens Build, Item, the Lantern, the Robot and Clear under it. The
  // letter is a handle: drag it (or long-press the row) onto another slot to swap the two, or tap two letters (slotSwapNow).
  const list=el('div','arc-slot-list');
  for(const q of SLOT_ORDER){const c=slotted(save,q),t=!c&&slotTool(save,q),open=slotMenu===q,row=el('div','arc-slot'+(slotPick===q?' picked':slotPick?' pick-target':'')+(open?' open':''));row.dataset.slot=q;row.dataset.label=slotLabel(q);const sym=el('span','slot-sym',c?c.symbol:t?toolSym[t.tool]||'◇':'+');sym.style.color=c?c.color:t?.tool==='lantern'?LANTERN.color:'';
   const what=c?c.name:t?toolText(t):'Empty',grip=el('button','slot-grip');grip.type='button';grip.append(el('span','slot-grip-dots','⠿'),el('strong','',slotLabel(q)));grip.setAttribute('aria-label',slotPick===q?`Slot ${slotLabel(q)} picked: tap another slot's letter to swap, or this one to cancel`:slotPick?`Swap slot ${slotLabel(slotPick)} with slot ${slotLabel(q)} (${what})`:`Slot ${slotLabel(q)}: ${what}. Drag onto another slot, or tap it then another slot's letter, to swap the two`);
   grip.onclick=()=>{if(slotPick&&slotPick!==q)return slotSwapNow(slotPick,q);slotPick=slotPick===q?null:q;slotMenu=null;menuSound('tick');openSkills(atShrine)};
   row.append(grip,sym,el('span','slot-name',c?c.name:t?toolText(t):'Empty — set one below or ⋯'));if(c)row.append(elemBadge(c.attr));
   const more=uiButton('⋯',()=>{slotMenu=open?null:q;slotPick=null;openSkills(atShrine)});more.className='slot-more';more.setAttribute('aria-label',`${open?'Close':'Change'} slot ${slotLabel(q)}`);more.setAttribute('aria-expanded',String(open));row.append(more);
   if(open){const tools=el('div','arc-slot-tools');
   // Release 309 (Tim: "you can put build in any one of those three available slots"): Build or the preset's item in any slot.
   /* the Lantern (spell-slots.ts LANTERN) is carried from the start and goes in any slot like Build; 2026-11-15: so do the
      Robot and the Drone (the utility button's frame forms), the Drone once the drone can answer (the fourth Gate) */
   for(const tool of ['build','item','lantern',...FRAME_TOOLS]){if(tool==='drone'&&t?.tool!=='drone'&&!droneGate(save).ok)continue;const b=uiButton(tool==='build'?'Build':tool==='lantern'?LANTERN.name:tool==='item'?'Item':slotToolName({tool}),()=>{const r=setSlot(save,q,t?.tool===tool?null:tool);game.message=r.message;persist();openSkills(atShrine)});b.dataset.tool=tool;if(t?.tool===tool)b.setAttribute('aria-current','true');tools.append(b)}
   if(c||t){const clear=uiButton('Clear',()=>{const r=setSlot(save,q,null);game.message=r.message;persist();openSkills(atShrine)});tools.append(clear)}row.append(tools)}
   list.append(row)}
  box.append(list);slotDrag(list);
  box.append(el('p','arc-hint slot-hint',slotPick?`Swapping ${slotLabel(slotPick)}: tap another slot's letter.`:'Drag a slot by its letter onto another to swap them, or tap two letters.'));
  const pr=activePairing(save);box.append(el('p','',pr?`Pairing: ${pr.name} — ${pr.text}`:`Fill slots ${slotLabel('a')} and ${slotLabel('b')}: their two attributes form a Pairing, a small bonus while both stay set. ${slotLabel('d')} and ${slotLabel('c')} stand apart.`));
  sky.append(box)}
 // The spell branch: the cast-button spell, with its glyph sockets.
 sky.append(groupHead('Spells','spells','Cast from a slot, each with two glyph sockets.')); // menus tighten: the heading the card's own head was
 {const card=el('section','arc-branch spells');card.dataset.branch='spells';
  const path=el('div','arc-path spell-path'),detail=el('div','arc-detail'),focus=arcanumFocus?.branch==='spells'?SPELLS[arcanumFocus.node]:null,show=focus||SPELLS[presetCastables().find(c=>c.kind==='spell')?.id]||SPELLS[save.equippedSpell||'ember-ring']; /* release 335: the active preset's spell */
  for(const sp of Object.values(SPELLS)){const on=!!inSlot(`spell:${sp.id}`),row=el('button',`arc-node core ${on?'owned':spellOpen(save,sp.id)?'ready':'locked'}${focus===sp?' focus':''}`),n=row;row.type='button';row.dataset.slot='spell';const attr=CASTABLES[`spell:${sp.id}`]?.attr||'fire',orb=el('span','arc-node-orb',CASTABLES[`spell:${sp.id}`]?.symbol||'✶');orb.style.color=ATTRIBUTES[attr].color;n.append(orb,el('span','arc-node-name',`${sp.name} ${ATTRIBUTES[attr].icon}`),el('span','arc-sockets-mini',(save.spellGlyphs?.[sp.id]||[null,null]).map(g=>g?GLYPHS[g].sigil:'○').join(' ')));n.onclick=()=>{arcanumFocus={branch:'spells',node:sp.id};openSkills(atShrine)};path.append(n)}
  // Release 497 (Tim: "the spells have become... clumped together... they should just become a scrollable line where you can
  // just scroll left or right"): one row of full-width cards that scrolls sideways; where you left it survives a tap's redraw.
  path.onscroll=()=>{spellPathScroll=path.scrollLeft};requestAnimationFrame(()=>{path.scrollLeft=spellPathScroll});
  const sockets=(save.spellGlyphs?.[show.id]||[]).filter(Boolean).map(g=>`${GLYPHS[g].sigil} ${GLYPHS[g].name}`);
  {const tags=el('div','arc-tags');tags.append(elemBadge(CASTABLES[`spell:${show.id}`]?.attr||'fire'),kindTag('Active spell',true));detail.append(el('strong','',show.name),tags)}
  if(show.text)detail.append(el('p','',show.text)); // release 365
  detail.append(el('p','',show.primer?`${game.spellCooldownFor(show).toFixed(1).replace(/\.0$/,'')}s cooldown · releases at once your weapon's art or charge ladder, your awakened move and your weapon's own count, as if their swings were made · costs ${+(FORESTROKE.perSwing*100).toFixed(1)}% of your maximum stamina for each swing they still needed (${forestrokeCost(save.maxStamina,1)} a swing now, at least ${FORESTROKE.min}) · a move that cannot go is skipped and not paid for · under Essence Walk or Heavenly Pact it casts while recovering, for ${FORESTROKE.bypass.states.essenceUntil}x, its cooldown left as it was`:show.pact?`${game.spellCooldownFor(show).toFixed(1).replace(/\.0$/,'')}s cooldown · lasts ${HEAVENLY_PACT.seconds}s · while it lasts, every swing of your weapon costs stamina, and its first blow on a foe carries a strike of ordinary hits for each point it paid, whatever the weapon deals; without the stamina for a swing you cannot swing. By weapon: ${['light','medium','heavy'].map(c=>`${c} ${Math.round(HEAVENLY_PACT.classes[c].cost*100)}% of your stamina a swing, ${HEAVENLY_PACT.classes[c].perPoint} hits a point`).join('; ')}. ${pactReaches(weaponKey(save.equipment?.primary))?`Your ${save.equipment?.primary?.name||'weapon'} (${game.pactClass()}): ${pactCost(save.maxStamina,game.pactClass())} stamina a swing, a strike of ${+pactShare(save.maxStamina,game.pactClass()).toFixed(1)} hits.`:`Your ${save.equipment?.primary?.name||'weapon'} is outside the Pact: it presses as it always does, for no stamina and no strike.`} The Pact does not reach the Ascetic's Headdress, which is no stamina weapon. The Nunchaku counts too, beside any weapon: ${pactCost(save.maxStamina,'nunchaku')} stamina a press, a strike of ${+pactShare(save.maxStamina,'nunchaku').toFixed(1)} slashes (${+pactShare(save.maxStamina,'nunchaku',true).toFixed(1)} woven with the Iron Fists). Burnt Offering: while an armed charge is held, the Pact pays a swing every ${HEAVENLY_PACT.offering.every} s and banks its strike, up to ${HEAVENLY_PACT.offering.max}; the release lands them all on the first foe it strikes and ${Math.round(HEAVENLY_PACT.offering.splash*100)}% of them on up to ${HEAVENLY_PACT.offering.splashFoes} more; a release that strikes nothing, a dodge or a stun gives the stamina back. Other tools, spells and dodges are untouched; a recast refreshes the window.`:show.essence?`${game.spellCooldownFor(show).toFixed(1).replace(/\.0$/,'')}s cooldown · lasts ${ESSENCE_WALK.seconds}s · while it lasts, a spell still recovering casts anyway for stamina (${ESSENCE_WALK.cost.base} + ${ESSENCE_WALK.cost.perSecond} a second of its cooldown, ${ESSENCE_WALK.cost.min}–${ESSENCE_WALK.cost.max}), ${Math.round(ESSENCE_WALK.staminaCastPower*100)}% stronger, and its cooldown runs on as it was; a ready spell casts as usual; a recast refreshes the window. Aegis costs ${ESSENCE_WALK.costs.aegis}, and spent down too far for another it is locked for its whole cooldown. Not the disciplines. ${presetCastables().filter(c=>c.kind==='spell'&&!essenceExempt(c.id)).map(c=>`${SPELLS[c.id].name}: ${game.essencePrice(c.id)} stamina`).join(' · ')||'Slot a spell to see its cost.'}`:show.imbue?`${show.cooldown}s cooldown · lasts ${IMBUE.seconds}s · adds magic damage to every hit of a melee weapon (swings, arts, charge releases, awakened moves and its own shots) from your Focus alone: now +${wayfarerDamage(imbueAmount(save.stats?.Focus,characterStats(save).magicBonus))} a hit (a lesser hit or an Echo a share; before glyphs and spell-damage bonuses). Not the Greatbow, tools, spells or Pact strikes. Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`:show.brawler?`${show.cooldown}s cooldown · a brawler spell: its damage follows your melee damage, and it aims like a swing. Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`:show.vortex?`${game.spellCooldownFor(show).toFixed(1).replace(/\.0$/,'')}s cooldown · ${CRIPPLE_VORTEX.stamina} stamina · lasts ${CRIPPLE_VORTEX.duration}s · radius ${CRIPPLE_VORTEX.radius} · foes inside deal up to ${Math.round(CRIPPLE_VORTEX.cut*100)}% less, the full cut at their Cripple cap · a Cripple stack every ${CRIPPLE_VORTEX.trickle.every}s · you heal ${Math.round(CRIPPLE_VORTEX.leech*100)}% of the Cripple damage ticking inside, at most ${Math.round(CRIPPLE_VORTEX.healCap*100)}% of your health a second · grows with Finesse (stamina): its stacks tick for ${(game.spellPower(show,'stamina')*game.spellMul(show)*CRIPPLE_VORTEX.perStack*WAYFARER_DAMAGE.scale).toFixed(1)} each now. Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`:show.kneecap?`${game.spellCooldownFor(show).toFixed(1).replace(/\.0$/,'')}s cooldown · ${KNEECAPPER.stamina} stamina · power ${wayfarerDamage(game.spellPower(show,'stamina')*game.spellMul(show))} · reach ${KNEECAPPER.reach} · radius ${KNEECAPPER.radius} · lays ${KNEECAPPER.stacks} Cripple stacks, each ticking for ${(game.spellPower(show,'stamina')*game.spellMul(show)*KNEECAPPER.perStack*WAYFARER_DAMAGE.scale).toFixed(1)} · grows with Finesse (stamina), not Focus. Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`:show.id==='shadow-clone'?`${show.cooldown}s cooldown · lasts ${show.lifetime}s · hold to send it up to ${show.maxRange} tiles away · copies your blows at half damage.`:`${show.cooldown}s cooldown · power ${wayfarerDamage(show.damage)} · reach ${show.maxRange} · radius ${show.radius}. Glyphs: ${sockets.length?sockets.join(', '):'none set (Glyphs tab)'}.`));
  // What changes your spells: Focus, the Pairing, and the few constellation nodes that reach them (NODE_EFFECTS.spells).
  {const boosts=[show.scaling==='stamina'?`Finesse ${save.stats?.Finesse||1}: ${show.name} grows with Finesse (stamina) in Focus's place, as a Focus spell grows with Focus`:`Focus ${save.stats?.Focus||1}: +${wayfarerDamage(characterStats(save).magicBonus)} spell damage`],pr=activePairing(save);if(pr&&(pr.mods.spellDamage||pr.mods.cooldown))boosts.push(`Pairing ${pr.name}: ${pr.text}`);
   for(const bid of BRANCH_IDS){const b=BRANCHES[bid];for(const node of[b.mod,...b.caps]){const fx=NODE_EFFECTS[node.id];if(fx?.spells)boosts.push(`${node.name} (${b.name}, ${hasNode(save,node.id)?'learned':'not learned'}): ${fx.spells} Only while ${APERTURE_SKILLS[b.active].name} is active.`)}}
   const list=el('ul','arc-boosts');for(const t of boosts)list.append(el('li','',t));detail.append(el('small','arc-hint','What affects your spells:'),list,el('small','arc-hint','Other constellation entries change their own discipline, not your spells.'))}
  if(spellOpen(save,show.id))detail.append(slotButtons(`spell:${show.id}`,()=>{arcanumFocus={branch:'spells',node:show.id}}));else detail.append(el('small','arc-why',storyWithheld(save,`spell:${show.id}`)?pathsReason(save,`spell:${show.id}`)||WORLD_WAIT:show.unlockTier?bandOpensText(save,show.unlockTier):`Opens at level ${EXPLORATION.gates[`spell:${show.id}`]?.level} (Exploration).`)); // release 365; progression Phase 3: Exploration's spells by level
  card.append(path,detail);sky.append(card)}
 // Menus tighten (Tim, 2026-12-18: "there's no heading that says skills... Amber form? Just seems like a spell, but it's a skill"):
 // the Aperture disciplines (items.ts APERTURE_SKILLS, CASTABLES kind "skill"), each branch's skill and the passives it grows,
 // under their own heading, as the spells (SPELLS, kind "spell") are under theirs.
 sky.append(groupHead('Skills','skills','Aperture disciplines: a branch\'s skill (⚡) is cast from a slot; the rest of it is passive.'));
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
  if(show.can){const go=uiButton(`${show.verb} · ${show.cost} pt${show.cost>1?'s':''}`,()=>{const r=show.act();game.message=r.message;persist();arcanumFocus={branch:bid,node:show.id};openSkills(atShrine)});go.className='arc-go ctl-go';detail.append(go)}
  // A learned discipline (or Aerial Step, a castable capstone) can go in slot A or B.
  const castId=show.id==='active'&&rank>0&&!show.alt?skill.id:show.aerial&&show.state==='owned'?'aerial-step':show.id==='aerial-step'&&!show.lq&&caps.includes('aerial-step')&&!show.alt?'aerial-step':null;
  if(castId)detail.append(slotButtons(`skill:${castId}`,()=>{arcanumFocus={branch:bid,node:show.id}}));
  if(!show.can&&show.state==='locked')detail.append(el('small','arc-why',show.cap?(modOn?`Master ${skill.name} (${skill.maxRank} ranks) first.`:`Take ${b.mod.name} and master ${skill.name} first.`):show.aerial?`Opens at Aperture ${EXPLORATION.aerialStep.aperture}.`:show.extra&&worldWithheld(save,show.id)?pathsReason(save,show.id)||WORLD_WAIT/* Paths part 1: a world-withheld extra, not "Learn X first" */:show.id==='mod'||show.extra?`Learn ${skill.name} first.`:`Opens at Aperture ${skill.threshold}.`));
  card.append(head,path,detail);sky.append(card)}
 body.append(sky);
 const seen=Object.keys(PAIRINGS).filter(k=>save.magicSkills.pairingsSeen?.[k]);body.append(el('h3','',`Pairings · ${seen.length} of ${Object.keys(PAIRINGS).length} found`));
 for(const k of Object.keys(PAIRINGS)){if(!seen.includes(k))continue;const p=PAIRINGS[k],[x,y]=k.split('+');body.append(el('p','arc-pairing',`${p.name} (${ATTRIBUTES[x].name} + ${ATTRIBUTES[y].name}) — ${p.text}`))}
 if(seen.length<Object.keys(PAIRINGS).length)body.append(el('p','arc-why','Set two castables of different (or matching) attributes in slots B and C to find more.'));
 if(atShrine){const r=uiButton(`Respec everything · ${respecCost(save)} lumen dust (you have ${save.materials.lumenDust||0})`,()=>{const q=respec(save);game.message=q.message;persist();openSkills(true)});r.className='arc-respec';body.append(r);if(boardOpen(save)&&boardSpent(save))body.append(boardRespecButton(()=>openSkills(true)))}
 arcanumFooter()}
// Paths (the progression view, part 1; paths.ts): the Arcanum's first sub-tab. Built only when opened (the menu pauses the game),
// redrawn after a compass tap; folded families draw their rows only when opened. It reads and points: "Point compass here" goes
// through chooseGuidance / compassPin exactly as the Journal's Leads do, so following from either is one state.
const pathsFolds=new Set();let pathsFoldsSet=false; // open folds, this session only (never saved)
function pathsWhere(e){const bits=[];if(e.progress&&e.progress.need)bits.push(`${e.progress.n.toLocaleString("en-US")} of ${e.progress.need.toLocaleString("en-US")}`);
 if(e.at)bits.push(e.away?`${e.away} section${e.away===1?"":"s"} ${e.heading}`:"this section");else if(e.ring)bits.push(`${e.ring.toLocaleString("en-US")} sections out`);
 if(e.threat!=null)bits.push(`foes ×${e.threat.toFixed(1)}`);if(e.bold)bits.push("Bold");return bits.join(" · ")}
function pathsEntry(e,label=null){const st=PATHS.states[e.state],card=el('div',`item paths-entry paths-${e.state}`),head=el('strong','',`${st.glyph} ${e.name||'Not yet known'}`);
 card.append(head);if(label||e.route)card.append(el('small','paths-route',[label,PATHS.routes[e.route],e.kit?'for your kit':''].filter(Boolean).join(' · ')));
 if(e.hangs)card.append(el('small','arc-hint',`Hangs from ${e.hangs}.`));if(e.step)card.append(el('p','',e.step));const w=pathsWhere(e);if(w)card.append(el('small','arc-why',w));if(e.note)card.append(el('small','arc-hint',e.note));
 if(e.compass)card.append(uiButton(e.following?'Compass points here':'Point compass here',()=>pathsCompass(e.compass)));return card}
export function openPaths(){const m=pathsModel(save,{here:{rx:game.rx,ry:game.ry}}),L=m.ladder;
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
let glyphsFresh=null; // menus phase 7: the glyphs new at this look, kept while the page redraws under your taps
const redrawing=(tab)=>panel.open&&menuAt?.dialog===panel&&menuAt.section==='arcanum'&&menuAt.tab===tab; // the page drawn again under a tap
function openGlyphs(){if(!redrawing('glyphs')||!glyphsFresh){glyphsFresh=new Set(menuNew(save,'glyphs'));seenNow('glyphs')}arcanumShell('glyphs','Glyphs',`Glyph dust ${save.glyphDust||0}. Tap a socket, then a glyph to set it.`,["How glyphs work",["The same glyph acts differently in a weapon, a tool, a spell, an Aperture skill or armor; armor glyphs give steady bonuses.","Two glyphs in one host can wake a Resonance.","Glyphs always come back out intact."]]); // menus phase 2: the title matches its tab
 // one spell host per slotted spell (release 113); describeHost reads the readied spell, so it is set per host below
 const slotSpells=[...new Set(presetCastables().filter(c=>c.kind==='spell').map(c=>c.id))],spellIds=slotSpells,readied=save.equippedSpell; // release 335: only the active preset's spells (A, B and its Build button); none when it holds none
 for(const id of spellIds)save.spellGlyphs[id]||=Array(SPELL_SOCKETS).fill(null);
 // Release 297: an Aperture skill slotted in A or B has its own two sockets (glyphs.ts SKILL_GLYPHS).
 const slotSkills=[...new Set(presetCastables().filter(c=>c.kind==='skill').map(c=>c.id))];for(const id of slotSkills)save.spellGlyphs[`skill:${id}`]||=Array(SPELL_SOCKETS).fill(null);
 const hosts=[['melee','Primary',save.equipment.primary,save.equipment.primary?.glyphs],['tool','Tool',save.equipment.secondary,save.equipment.secondary?.glyphs],['armor','Armor',save.equipment.armor,save.equipment.armor?.glyphs],...spellIds.map(id=>[`spell:${id}`,'Spell',SPELLS[id],save.spellGlyphs[id]]),...slotSkills.map(id=>[`skill:${id}`,'Skill',APERTURE_SKILLS[id],save.spellGlyphs[`skill:${id}`]])];
 const altar=el('div','arc-altar');
 for(const[host,label,item,sockets]of hosts){const isSpell=host.startsWith('spell:');if(isSpell)save.equippedSpell=host.slice(6);const isSkill=host.startsWith('skill:'),d=isSkill?{glyphs:(sockets||[]).filter(Boolean).map(id=>({id,name:GLYPHS[id].name,text:GLYPHS[id].text.skill})),resonances:[],notes:duplicateGlyphNotes(sockets,'skill')}:sockets?.length?describeHost(save,isSpell?'spell':host):{glyphs:[],resonances:[]};save.equippedSpell=readied;const lit=d.resonances.length>0,card=el('section','arc-host'+(lit?' resonant':''));
  card.append(el('small','arc-host-label',label),el('strong','',item?.name||'Nothing equipped'));
  if(host==='armor'&&relicArmorOf(item))card.append(el('small','arc-relic-armor',relicArmorLines(item.relicArmor).join(' · '))); // relic-armor.ts: the worn relic piece's effects
  const ring=el('div','arc-socket-row');
  if(!sockets?.length)ring.append(el('span','arc-empty',item?'No sockets.':'Equip one to set glyphs.'));
  else{const gear=LAYOUT_HOSTS.includes(host),fifth=el('div','arc-socket-row arc-fifth-row');/* 2026-11-30 (Tim): the fifth socket (glyphs.ts FIFTH_SOCKET) is not drawn until it opens, then on its own row below the four; a glyph a save already holds there is drawn there, to be taken out */
   sockets.forEach((g,i)=>{const extra=gear&&i>=FIFTH_SOCKET.index;if(extra&&!socketShown(save,item,i))return;const shut=extra&&!socketOpen(save,i),sel=arcanumSocket&&arcanumSocket.host===host&&arcanumSocket.index===i,b=el('button','arc-socket'+(g?' filled':'')+(sel?' focus':'')+(shut?' locked':''),g?GLYPHS[g].sigil:'');b.type='button';if(g)b.style.setProperty('--glyph',GLYPHS[g].color);b.setAttribute('aria-label',`${label} socket ${i+1}: ${g?GLYPHS[g].name:'empty'}${shut?' (locked)':''}`);if(shut)b.title=FIFTH_SOCKET.hint;else if(g&&host==='melee'&&isAscetic(item)){const h=headdressGlyphText(g,spikesSlotted(save));if(h)b.title=`${GLYPHS[g].name}: ${h}`;} /* the Headdress's line, by mode */b.onclick=()=>{arcanumSocket=sel?null:{host,index:i};openGlyphs()};(extra?fifth:ring).append(b)});
   card.append(ring);if(fifth.children.length)card.append(fifth);
   if(gear&&sockets.length>FIFTH_SOCKET.index&&sockets[FIFTH_SOCKET.index]&&!socketOpen(save,FIFTH_SOCKET.index))card.append(el('small','arc-lock-hint',`This glyph still works; taken out, it waits for the fifth socket to open. ${FIFTH_SOCKET.hint}`))}
  if(!sockets?.length)card.append(ring);
  if(LAYOUT_HOSTS.includes(host)&&sockets?.length){const row=el('div','arc-layout');row.append(uiButton('Save layout',()=>{const r=saveGlyphLayout(save,host);game.message=r.message;persist();openGlyphs()}));if(save.glyphLayouts?.[host])row.append(uiButton('Apply saved layout',()=>{const r=applyGlyphLayout(save,host);game.message=r.message;if(host==='armor')syncArmorGlyphs();persist();openGlyphs()}));card.append(row)} // release 295
  const hd=host==='melee'&&isAscetic(item),hdMode=hd&&spikesSlotted(save)?'Smite mode':'Wave mode'; // the Ascetic's Headdress (2026-12-24): each glyph's own meaning there, by mode (ascetic-headdress.ts headdressGlyphText)
  for(const q of d.glyphs){const h=hd?headdressGlyphText(q.id,hdMode==='Smite mode'):null;card.append(el('p','arc-glyph-line',`${GLYPHS[q.id].sigil} ${q.name}: ${h?`${h} (Headdress, ${hdMode})`:q.text}`))}
  for(const n of d.notes||[])card.append(el('small','arc-lock-hint',n)); // glyphs.ts DUPLICATE_GLYPH_NOTE: a second copy that adds nothing
  for(const r of d.resonances)card.append(el('p','arc-reso-line',save.glyphCodex.resonances[r.id]?`✦ ${r.name}: ${r.text}`:'✦ These glyphs hum together. Use them to learn what they make.'));
  altar.append(card)}
 body.append(altar);
 const target=arcanumSocket,hostKey=target?(target.host.startsWith('spell:')?target.host.slice(6):target.host):null,current=target?hosts.find(h=>h[0]===target.host)?.[3]?.[target.index]:null;
 const hint=el('p','arc-hint',target?`Choose a glyph for the ${target.host==='melee'?'primary':target.host==='armor'?'armor':target.host.startsWith('spell:')?SPELLS[target.host.slice(6)].name:target.host.startsWith('skill:')?APERTURE_SKILLS[target.host.slice(6)]?.name||'skill':target.host} socket ${target.index+1}${current?`, or clear ${GLYPHS[current].name}`:''}.`:'Tap a socket above to start setting glyphs.');body.append(hint);
 if(target&&current){const clear=uiButton(`Clear ${GLYPHS[current].name}`,()=>{const r=socketGlyph(save,hostKey,target.index,null);game.message=r.message;if(hostKey==='armor')syncArmorGlyphs();persist();openGlyphs()});clear.className='arc-go ctl-go';body.append(clear)}
 const pouch=el('div','arc-grid');
 for(const id of[...GLYPH_IDS.filter(q=>save.glyphCodex.glyphs[q]),...GLYPH_IDS.filter(q=>!save.glyphCodex.glyphs[q])]){const known=save.glyphCodex.glyphs[id],n=save.glyphs[id]||0,t=arcCard('div','glyph-card'+(known?'':' unknown')+(target&&known&&n>0&&glyphFitsHost(id,hostKey)?' pickable':''),{mark:known?GLYPHS[id].sigil:'?',meta:known?`×${n}`:'',name:known?GLYPHS[id].name:'Unknown',line:known?'':'Find one to learn it'});if(glyphsFresh.has(id))newMark(t.querySelector('.arc-card-name'),true);t.style.setProperty('--glyph',GLYPHS[id].color); // menus phase 6: the one card
  if(known){const more=el('details','arc-tile-more'),sum=el('summary','','Effects');more.append(sum,el('p','',`Weapon: ${GLYPHS[id].text.melee}`),el('p','',`Tool: ${GLYPHS[id].text.tool}`),el('p','',`Spell: ${GLYPHS[id].text.spell}`),el('p','',`Armor: ${GLYPHS[id].text.armor}`),el('p','',`Skill: ${GLYPHS[id].text.skill}`));if(spikesOffered(save)||isAscetic(save.equipment.primary)){const w=headdressGlyphText(id,false),m=headdressGlyphText(id,true);if(w||m)more.append(el('p','',w===m?`${ASCETIC.name}: ${w}`:`${ASCETIC.name}: ${w} With Viscera Spikes: ${m}`))} /* 2026-12-24: its meaning in the Headdress */const ins=uiButton(`Inscribe · ${glyphDustCost(id)} dust`,()=>{const r=craftGlyph(save,id);game.message=r.message;persist();openGlyphs()});more.append(ins);t.append(more)}
  if(target&&known&&n>0&&!glyphFitsHost(id,hostKey))t.append(el('small','arc-lock-hint',GLYPHS[id].text[hostKey.startsWith('skill:')?'skill':'spell'])); // glyphs.ts glyphFitsHost: Gathered Breath is not offered to a spell or skill
  else if(target&&known&&n>0){const set=uiButton('Set here',()=>{const r=socketGlyph(save,hostKey,target.index,id);game.message=r.message;if(hostKey==='armor')syncArmorGlyphs();persist();arcanumSocket=null;openGlyphs()});set.className='arc-go ctl-go';t.append(set)}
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
  if(tessSlot!==null&&T.slots[tessSlot]){const c=uiButton('Clear this slot',()=>{const r=setTesseract(save,tessSlot,null);game.message=r.message;syncArmorGlyphs();persist();openGlyphs()});c.className='arc-go ctl-go';body.append(c)}
  const list=el('div','arc-grid');
  for(const g of T.owned){const K=TESSERACTS.kinds[g.kind],on=T.slots.includes(g.uid),t=arcCard('div','tess-card'+(on?' on':''),{mark:K.sigil,meta:on?'Set':'',name:g.name,line:g.from||''});t.style.setProperty('--glyph',K.color);{const c=el('p','tess-line',tesseractClassText(g));c.style.color=K.color;t.append(c)}/* roll 3: its class, and what its costs will be */
   for(const l of g.lines)t.append(el('p',l.bad||l.k==='selfHarm'?'tess-line tess-bad':'tess-line tess-good',tesseractLine(l)));
   if(!on){const at=tessSlot!==null?tessSlot:T.slots.indexOf(null),set=uiButton(at>=0?(tessSlot!==null?'Set here':'Set'):'Slots full',()=>{if(at<0)return;const r=setTesseract(save,at,g.uid);game.message=r.message;tessSlot=null;syncArmorGlyphs();persist();openGlyphs()});set.className='arc-go ctl-go';if(at<0)set.disabled=true;t.append(set)}
   const sh=uiButton(tessShatter===g.uid?`Tap again: shatter for ${TESSERACTS.dust} dust`:'Shatter',()=>{if(tessShatter!==g.uid){tessShatter=g.uid;openGlyphs();return}const r=shatterTesseract(save,g.uid);tessShatter=null;game.message=r.message;syncArmorGlyphs();persist();openGlyphs()});t.append(sh);
   list.append(t)}
  if(!T.owned.length)list.append(el('p','arc-why','None yet. They lie in labyrinth vaults and deep in the Pentagon; the gold ground cue points the way to one.'));
  body.append(list)}
 arcanumFooter()}
// Creature Echoes (release 99): defeated creatures' signature moves set into three notches (five from the fifth Gate, echoes.ts notchesFor).
let echoesFresh=null; // menus phase 7: the Echoes new at this look, kept while the page redraws under your taps
export function openEchoes(){const used=notchesUsed(save.echoes.equipped),cap=notchesFor(save),next=nextNotchUnlock(save);if(!redrawing('echoes')||!echoesFresh){echoesFresh=new Set(menuNew(save,'echoes'));seenNow('echoes')}
 arcanumShell('echoes',`Echoes`,`${used} of ${cap} notches set.`,["What an Echo is",["An Echo is a defeated creature’s signature move, carried in you.","It triggers on your own dodges, jumps, hits, kills, wounds, casts and shots.","Guardians always leave theirs."]]); // menus phase 2: the title matches its tab
 body.append(el('p','arc-notches',`Notches ${'◆'.repeat(Math.min(used,cap))}${'◇'.repeat(Math.max(0,cap-used))}`));if(next)body.append(el('p','arc-why',`${next.notches} more notches open when you reach ${next.name} (${next.opened}/${next.need} Gates unlocked).`)); /* echoes.ts NOTCH_UNLOCKS */
 const grid=el('div','arc-grid'),held=ECHO_IDS.filter(q=>save.echoes.owned[q]).length;
 if(!held)body.append(el('p','options-note list-empty','None held yet. Each Echo below is a creature\u2019s move: defeat one of them and its Echo is yours to set.')); // menus phase 7: an empty state
 const find=listSearch('echoes',grid,{rows:'.echo-card',label:'Search the Echoes',placeholder:'Search Echoes or creatures',none:'No Echo or creature goes by those words.'});body.append(find);
 for(const id of[...ECHO_IDS.filter(q=>save.echoes.owned[q]),...ECHO_IDS.filter(q=>!save.echoes.owned[q])]){const e=ECHOES[id],owned=save.echoes.owned[id],on=save.echoes.equipped.includes(id),creature=e.creature||MONSTER_PACK[id]?.name||id; // menus phase 6: the ones you hold first
  const c=arcCard(owned?'button':'div','echo-card'+(on?' on':'')+(owned?'':' unknown'),{mark:'◆'.repeat(e.cost),meta:`${e.cost} notch${e.cost===1?'':'es'}`,name:owned?e.name:'Unknown Echo',line:owned?`${creature} — ${e.text}`:(e.taken||`Defeat ${/^the /i.test(creature)?creature:`a ${creature}`} to take it.`),state:owned?(on?'Set · tap to set aside':'Tap to set'):''});
  if(owned)c.onclick=()=>{const r=toggleEcho(save,id);game.message=r.message;persist();openEchoes()};
  if(echoesFresh.has(id))newMark(c.querySelector('.arc-card-name'),true);
  grid.append(c)}
 body.append(grid);find.apply();arcanumFooter()}
// Release 363: the Transit Lattice. Passive forms and Echoes drawn in from other histories hold here beyond the usual rules.
// Release 575 (Tim: "split it up a little bit... passives based on the skill that they benefit... force channel... quickening...
// all the passives that are associated with that specific skill can just be underneath it... click on it... expand... the all
// view... the passive tab... echoes could be a separate subtab... these are just the passes for spells... skills... general"):
// three views. Passives: the passive slots, then the choices folded by what they serve (each skill's modifier and capstones in
// both forms, then Spells, Tools and General: what is always on), each fold saying how many of its passives are set. Echoes:
// the Echo slots and Echoes. All: everything in one list, as before.
// The Nimbus's drawn icon (nimbus-view.ts drawNimbusIcon), or null: a small canvas, drawn at twice its size.
function nimbusIcon(){try{const cv=document.createElement('canvas');cv.width=cv.height=80;cv.className='arc-passive-icon';cv.setAttribute('aria-hidden','true');cv.style.cssText='width:40px;height:40px;float:left;margin:0 8px 4px 0';const x=cv.getContext?.('2d');if(!x)return null;x.scale(2,2);drawNimbusIcon(x,40);return cv}catch{return null}}
const LATTICE_VIEWS=[['passives','Passives'],['echoes','Echoes'],['all','All']],latticeFolds=new Set();let latticeView='passives';
function openLattice(view=latticeView){if(!latticeOpen(save))return openWayfarer(); // menus phase 6: no Lattice page (or tab) until it opens; Paths and the Tome say when
 latticeView=view;const L=ensureLattice(save),cost=nextSlotCost(save);
 arcanumShell('lattice','Transit Lattice',latticeCountLine(save));/* 2026-11-30: the count, and the rule as it is (once per Gate), not release 363's per-kill rule */
 body.append(el('p','arc-lore',LATTICE_LORE));
 const views=el('div','codex-tabs arc-subtabs lattice-views');for(const[id,label]of LATTICE_VIEWS){const b=uiButton(label,()=>openLattice(id));if(id===view)b.setAttribute('aria-current','page');views.append(b)}body.append(views);
 const held=latticePassives(save),echoes=latticeEchoes(save),rerun=(r)=>{game.message=r.message;syncCharacterStats(save);persist();openLattice()};
 const passiveCard=(key,showUnknown)=>{if(key===NIMBUS.key&&!nimbusOffered(save))return null;if(key===ASCETIC.spikes.key&&!spikesOffered(save))return null;if(key===BEASTMASTER.key&&!beastmasterOffered(save))return null; /* Beastmaster: offered once a Triceratops is in the stable */ /* Viscera Spikes: offered once a Headdress is found */ /* the Nimbus: offered only once found in the world */const field=String(key).startsWith('field:'),f=field?fieldForm(key):passiveForm(key),on=held.includes(key);if(!f)return null;
  const shut=!on&&worldWithheld(save,key),mile=shut&&MILESTONE_FOR[key];if(shut&&!mile)return null; // Phase 6: a reliquary's pick stays unnamed until found; a milestone's shows its count
  const known=!shut&&(field||hasNode(save,f.id));if(!known&&!showUnknown)return null;
  const working=!field&&f.alt===altChosen(save,f.id),c=el('button','arc-card'+(on?' on':'')+(known?'':' unknown'));c.type='button';
  c.append(el('strong','',field?`${f.name} · only in the Lattice`:`${f.name}${f.alt?' · secondary':' · primary'}`),el('small','',f.text),el('em','arc-state',mile?`Not found yet: ${milestoneLine(mile,featCount(save,mile.key))}`:!known?'Learn it in the constellation first':on?(key===NIMBUS.key&&nimbusWhyNot(game)?`In the Lattice — ${nimbusWhyNot(game)} Tap to clear`:passiveIdle(save,key)?`In the Lattice — ${passiveIdle(save,key)}. Tap to clear`:'In the Lattice — tap to clear'):working?'Already working (your chosen form)':'Tap to draw it in'));
  if(!known||(working&&!on))c.disabled=true;c.onclick=()=>rerun(toggleLatticePassive(save,key));return c};
 const echoCard=(id)=>{const e=ECHOES[id],on=echoes.includes(id),notched=save.echoes.equipped.includes(id),c=el('button','arc-card echo-card'+(on?' on':''));c.type='button';c.append(el('strong','',e.name),el('small','',e.text),el('em','arc-state',on?'In the Lattice — tap to clear':notched?'Already set in your notches':'Tap to draw it in (no notches used)'));if(notched&&!on)c.disabled=true;c.onclick=()=>rerun(toggleLatticeEcho(save,id));return c};
 const slotsBox=(kind)=>{const slots=latticeSlots(save,kind),set=kind==='echo'?echoes:held,box=el('section','arc-branch arc-lattice');box.append(el('h3','',kind==='echo'?`Echo slots · ${set.length}/${slots}`:`Passive slots · ${set.length}/${slots}`));
  for(let i=0;i<slots;i++){const key=set[i],row=el('div','arc-slot');if(key){const f=kind==='echo'?{name:ECHOES[key]?.name,text:ECHOES[key]?.text}:passiveForm(key);const idle=kind==='passive'?passiveIdle(save,key):''; /* Viscera Spikes, Trick Shot */if(idle)row.classList.add('idle');row.append(el('strong','',`◈ ${f?.name||key}${kind==='passive'&&f?.alt?' (secondary)':''}`),el('small','',` ${f?.text||''} `),...(idle?[el('em','arc-state',idle)]:[]),uiButton('Clear',()=>rerun(kind==='echo'?toggleLatticeEcho(save,key):toggleLatticePassive(save,key))))}else row.append(el('span','','◇ Empty'));box.append(row)}
  if(L.extra[kind]<TRANSIT_LATTICE.extra[kind]&&farSlotLocked(save,kind))box.append(el('small','arc-why',farSlotWhy()));/* 2026-12-27: the far passive slots */
  else if(L.extra[kind]<TRANSIT_LATTICE.extra[kind]){const b=uiButton(cost===null?'No more slots':`Unlock another ${kind==='echo'?'Echo':'passive'} slot · ${cost} coordinates (${L.coordinates} held)`,()=>rerun(unlockSlot(save,kind)));if(cost===null||L.coordinates<cost){b.disabled=true;b.title=`${L.coordinates} held`}box.append(b)}
  return box};
 const echoChoices=(box)=>{const choices=el('div','arc-grid');for(const id of ECHO_IDS)if(save.echoes.owned[id])choices.append(echoCard(id));if(!choices.children.length)box.append(el('small','arc-why','Take an Echo first: guardians and great beasts leave theirs.'));box.append(choices)};
 if(view==='passives'){body.append(slotsBox('passive'));
  body.append(el('h3','lattice-head','Skills'));for(const g of latticePassiveGroups()){if(!g.skill&&!body.querySelector('.lattice-head.more'))body.append(el('h3','lattice-head more','Spells, tools and the rest'));const cards=g.keys.map((k)=>passiveCard(k,true)).filter(Boolean),set=g.keys.filter((k)=>held.includes(k)).length,known=cards.filter((c)=>!c.classList.contains('unknown')).length,d=el('details','arc-branch lattice-group'+(set?' on':''));d.dataset.group=g.id;if(latticeFolds.has(g.id))d.open=true;d.ontoggle=()=>{d.open?latticeFolds.add(g.id):latticeFolds.delete(g.id)};
   const sum=el('summary','',`${set?'◈':'◇'} ${g.title}`);sum.append(el('small','',`${g.sub?` · ${g.sub}`:''} · ${known}/${cards.length} known${set?` · ${set} set`:''}`));const grid=el('div','arc-grid');grid.append(...cards);d.append(sum,grid);body.append(d)}}
 else if(view==='echoes'){const box=slotsBox('echo');echoChoices(box);body.append(box)}
 else for(const kind of LATTICE_KINDS){const box=slotsBox(kind);if(kind==='passive'){const choices=el('div','arc-grid');for(const key of[...PASSIVE_KEYS,...FIELD_KEYS,...TOOL_FORM_KEYS]){const c=passiveCard(key,false);if(c)choices.append(c)}
   if(!choices.children.length)box.append(el('small','arc-why','Learn constellation passives first (Arcanum → Spells); either form of a passive you know can be drawn in.'));box.append(choices)}else echoChoices(box);body.append(box)}
 arcanumFooter()}
