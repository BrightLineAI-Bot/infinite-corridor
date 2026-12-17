// The menu's shell (menus phases 1 and 4; moved out of main.ts, code only): the section header every panel wears, the remembered
// tab and scroll (MENU_TAB_KEY, menuScroll), the short fade and the three soft cues, a tile's route to its section (openSection),
// the hub's tile lines (refreshHub), the sideways tab rows' fades (tabRowHints), the banner kept below the open HUD
// (placeEventBanner), and what several panels share: the ⓘ fold (infoFold), the spider's name and the material words. The hub's wiring (the tiles, the listeners, showModal), toHub, menuSubView and backPressed stay in main.ts,
// which owns the pause state they change. The pure data is atlas-view.ts MENU_HUB. The other menu-*.ts modules import this one;
// it imports none of them.
import { MENU_HUB, questGroups, questTracked, hubLines } from "./atlas-view.ts";
import { getActiveSlot } from "./persistence.ts";
import { pointsFree } from "./constellation.ts";
// main.ts's own names, and the other menus', bound once by main.ts (bindMenuShell, just before the hub is wired), before any panel can open. They are
// constants and functions; the few values that change after load are read through `live` (main.ts).
let uiButton, panel, settings, $, save, pausePanel, questTrackedOther, sectionDialogs, menuScroll, toHub, live, noteError,
  openArcanum, questBoard, openWorld, openJournal, openOptions, openPackSection;
export function bindMenuShell(h) {
  ({uiButton, panel, settings, $, save, pausePanel, questTrackedOther, sectionDialogs, menuScroll, toHub, live, noteError,
  openArcanum, questBoard, openWorld, openJournal, openOptions, openPackSection} = h);
}

// Menu phase 1 (2026-12-17): a banner never covers the expanded HUD's buttons; while the HUD is open it sits just below it.
// Measured only when a banner shows or the HUD opens or closes, never per frame.
export function placeEventBanner() {
  const banner = document.getElementById("eventBanner"), box = document.getElementById("hud");
  if (!banner) return;
  banner.style.top = box?.classList.contains("expanded") ? `${Math.round(box.getBoundingClientRect().bottom + 8)}px` : "";
}
// Menu phase 1: a row of tabs that scrolls sideways shows a fade on the side that has more, and opens with the current tab in view
// (menus phase 6: clear of the fade too, so a tab half under it is centred).
export function tabRowHints(row) {
  const sync = () => { const max = row.scrollWidth - row.clientWidth; row.classList.toggle("more-left", row.scrollLeft > 2); row.classList.toggle("more-right", row.scrollLeft < max - 2); };
  if (!row.tabHints) { row.tabHints = true; row.addEventListener("scroll", sync, { passive: true }); } // menu phase 3: Options keeps one row across renders
  requestAnimationFrame(() => { const cur = row.querySelector("[aria-current],[aria-selected=\"true\"]"), max = row.scrollWidth - row.clientWidth, fadeL = row.scrollLeft > 2 ? 24 : 0, fadeR = row.scrollLeft < max - 2 ? 24 : 0, seen = cur && cur.offsetLeft >= row.scrollLeft + fadeL && cur.offsetLeft + cur.offsetWidth <= row.scrollLeft + row.clientWidth - fadeR; if (cur && !seen && row.scrollWidth > row.clientWidth) row.scrollLeft = Math.max(0, cur.offsetLeft - (row.clientWidth - cur.offsetWidth) / 2); sync(); });
}
// ---------------------------------------------------------------- menus phase 4: the menu hub (Tim, 2026-12-17; atlas-view.ts MENU_HUB)
// The pause menu is the hub: Resume, then Pack · Quests · Bestiary · World · Build · Options. A tile opens its section's panel as
// it always was (routing, not a rebuild). Every section panel wears one header: the section's icon and name, "‹ Menu" (up to the
// hub) and the X (to the game). Back goes up one level (backPressed, atlas-view.ts menuBackStep). A section's last tab is kept on
// this device (MENU_TAB_KEY, localStorage, never the save) and its scroll for the session (menuScroll: one number per tab). The
// tiles' lines are worked out as the hub opens (refreshHub), never per frame; a fade is one short opacity animation (menuFade).
const MENU_TAB_KEY="corridor-menu-tabs";
export const menuTabs=(()=>{try{const v=JSON.parse(localStorage.getItem(MENU_TAB_KEY)||"{}");return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}catch{return{}}})();
export function rememberMenuTab(section,tab){if(typeof tab!=="string"||menuTabs[section]===tab)return;menuTabs[section]=tab;try{localStorage.setItem(MENU_TAB_KEY,JSON.stringify(menuTabs))}catch{}}
export let menuAt=null; // the section on show ({dialog, section, tab})
const menuKey=(at)=>`${at.section}:${at.tab}`;
export function menuShowsSection(d){return d===panel?!!panel.querySelector("#panelBody > .section-head"):sectionDialogs.includes(d)}
export function markSection(dialog,section,tab){menuAt={dialog,section,tab:String(tab)}}
export function keepSectionScroll(d){if(d&&menuAt?.dialog===d&&d.open&&menuShowsSection(d))menuScroll.set(menuKey(menuAt),d.scrollTop)}
export function restoreSectionScroll(){const at=menuAt;if(at?.dialog?.open&&menuShowsSection(at.dialog))at.dialog.scrollTop=menuScroll.get(menuKey(at))||0}
const menuStill=()=>!!(settings.reduceMotion||settings.safeMode||globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
// The fade (MENU_HUB.fadeMs) is the browser's own animation of opacity, so no style rule changes under it. `parts`: a tab's page
// fades without its header and tab row, and only the children on screen (at most a screenful, never the whole list).
export function menuFade(el,parts=false){
  if(!el||menuStill()||typeof el.animate!=="function")return;const fade=(n)=>{try{n.animate(MENU_FADE,{duration:MENU_HUB.fadeMs,easing:"ease-out"})}catch{/* a nicety */}};
  if(!parts)return fade(el);const box=(el.closest("dialog")||el).getBoundingClientRect();
  for(const c of el.children){if(c.matches(".section-head,.section-tabs"))continue;const r=c.getBoundingClientRect();if(r.top>box.bottom)break;if(r.bottom>=box.top)fade(c)}
}
const MENU_FADE=[{opacity:0},{opacity:1}];
// The menu's three soft cues (MENU_HUB.sounds), synthesized like the notice sounds, on the Effects volume; silent in Safe mode,
// muted, or before the first tap has started the audio.
export function menuSound(kind){
  const{audio,audioGain,muted}=live,notes=MENU_HUB.sounds[kind],level=Number(settings.effectsVolume??1);if(!notes||!audio||!audioGain||muted||settings.safeMode||!(level>0))return;
  try{const t=audio.currentTime+.005;for(const[f,at,d,type,peak,to]of notes){const o=audio.createOscillator(),g=audio.createGain(),s=t+at;o.type=type;o.frequency.setValueAtTime(f,s);if(to)o.frequency.exponentialRampToValueAtTime(to,s+d);g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(peak*level,s+Math.min(.008,d/3));g.gain.exponentialRampToValueAtTime(.0001,s+d);o.connect(g).connect(audioGain);o.start(s);o.stop(s+d+.02)}}catch{/* sound is a nicety */}
}
// A section's header: the tile's own icon, the section's name and a small crumb (the panel behind it, for now).
export function fillSectionHead(head,section,crumb){
  if(!head)return;head.dataset.section=section;const icon=head.querySelector(".section-icon"),name=head.querySelector(".section-name"),small=head.querySelector(".section-crumb");
  if(icon&&icon.dataset.for!==section){icon.dataset.for=section;const svg=$(`#menuHub [data-section="${section}"] .hub-icon`);icon.replaceChildren(...(svg?[svg.cloneNode(true)]:[]))}
  if(name&&name.id!=="mapTitle")name.textContent=MENU_HUB.tiles.find(([s])=>s===section)?.[1]||name.textContent;
  if(small&&crumb!==undefined){small.textContent=crumb;small.hidden=!crumb}
}
// The Pack and Build share the panel that talks, shops and forges also use, so their header is built into the panel's body and
// goes with it; the panel's own X steps aside while it shows (styles.css).
export function sectionHeadEl(section,crumb=""){
  const h=document.createElement("header"),back=uiButton("‹ Menu",toHub),icon=document.createElement("span"),title=document.createElement("span"),name=document.createElement("h2"),small=document.createElement("small"),x=uiButton("×",()=>panel.close());
  h.className="section-head";back.className="section-back";icon.className="section-icon";icon.setAttribute("aria-hidden","true");title.className="section-title";name.className="section-name";small.className="section-crumb";x.className="close";x.setAttribute("aria-label","Close");
  title.append(name,small);h.append(back,icon,title,x);fillSectionHead(h,section,crumb);return h;
}
// A tile (or a HUD button) opens its section, on its remembered tab and scroll; `sub` a World sub-tab (the HUD's Map: the Atlas).
export function openSection(id,sub){
  const route=MENU_HUB.routes[id];if(!route)return;menuSound("confirm");
  const done=route==="pack"?openPackSection():route==="journal:quests"?openJournal("quests"):route==="world"?openWorld(sub):route==="arcanum"?openArcanum():openOptions();
  return Promise.resolve(done).then(()=>{restoreSectionScroll();menuFade(menuAt?.dialog)});
}
// The tiles' one-line summaries, each part guarded so one fault never blanks the hub.
export function refreshHub(){
  const f={},tryIt=(fn)=>{try{fn()}catch(error){noteError(error)}};
  tryIt(()=>{f.carried=(save.inventory||[]).filter(Boolean).length;f.marks=save.currency||0});
  tryIt(()=>{const board=questBoard();f.quests=board.length-questGroups(board).rumours.length;f.tracked=!!(questTracked(board)||questTrackedOther())});
  tryIt(()=>{f.met=Object.keys(save.codex?.creatures||{}).length});
  tryIt(()=>{f.place=$("#place")?.textContent||"";f.explored=Object.keys(save.explored||{}).length});
  tryIt(()=>{f.level=save.level;f.free=pointsFree(save)+Math.max(0,Number(save.statPoints)||0)}); // menus phase 6: stat points are spent in the Arcanum too
  tryIt(()=>{f.slot=getActiveSlot();f.muted=live.muted});
  const lines=hubLines(f);for(const line of pausePanel.querySelectorAll(".hub-line"))line.textContent=lines[line.dataset.line]||"";
}
export const SPIDER_NAME="The brass spider"; // menus phase 2
export const MATERIAL_WORDS={cinderIron:"cinder iron",lumenDust:"lumen dust",weaponSphere:"weapon sphere",armorSphere:"armor sphere"}; // menus phase 2: material keys as words
export function infoFold(title,lines){const d=document.createElement("details"),sum=document.createElement("summary");d.className="info-fold";sum.textContent=`ⓘ ${title}`;d.append(sum);for(const line of lines){const q=document.createElement("p");q.textContent=line;d.append(q)}return d}
