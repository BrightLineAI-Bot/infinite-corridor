// The Pack (moved out of main.ts, code only): its tabs (PACK_TABS: Gear, Wardrobe, Supplies and the rest), the salvage pick
// (gearPick, which main.ts clears on Resume and Back through packState) and the Wardrobe's live preview. Equip, the preset swap,
// the forge and the shop stay in main.ts, shared with the panels that talk, shop and forge.
import { RELIC_ARMOR, GOLDEN_NEEDLE, needleOwned, relicArmorGuard, relicArmorLines, relicArmorLooks, relicArmorOf, relicArmorShown, setRelicArmorLook } from "./relic-armor.js?v=r1576-4ffd8866bdf4"; // relic armour (2026-12-24)
import { BOAT, forgeSubmersible } from "./boats.js?v=r1576-4ffd8866bdf4";
import { bloodstormOwned, bloodstormOn, toggleBloodstorm } from "./bloodstorm.js?v=r1576-4ffd8866bdf4"; // the Bloodstorm's switch
import { subGate, MECH_POWER, droneGate, setMechMode } from "./vehicle-gates.js?v=r1576-4ffd8866bdf4";
import { mountWardrobe } from "./wardrobe.js?v=r1576-4ffd8866bdf4";
import { closeViewPlayerForm } from "./close-view-player-presentation.js?v=r1576-4ffd8866bdf4";
import { ensureSling, SLING, fromSling, toSling } from "./sling.js?v=r1576-4ffd8866bdf4";
import { SMITHY, salvageYieldText, salvagePaidText } from "./smithy.js?v=r1576-4ffd8866bdf4";
import { POTIONS, craftPotion, setPotionChoice, potionChoice, potionsReady, potionBrewOpen, potionBrewable, potionCostText, potionHealText, unlockHint, SUPPLY_RECIPES, supplyRecipeOpen, supplyCraftable, supplyCostText, craftSupply } from "./potions.js?v=r1576-4ffd8866bdf4";
import { ensureBuild, activeBuildKind, BUILD, BUILD_KINDS, setBuildKind, setContinuousBuild, PEN_COST, costText } from "./building.js?v=r1576-4ffd8866bdf4";
import { ensureMounts, persistentMount, keptMount, MOUNT_RIDE, mountName, SADDLE_NAMES, MOUNT_BEASTS, mountLifeText, beastmasterProgressText, BEASTMASTER } from "./beast-mounts.js?v=r1576-4ffd8866bdf4";
import { closeViewLookSet } from "./close-view.js?v=r1576-4ffd8866bdf4";
import { gearReadout, REGION_BANNER, EQUIPMENT_CAPACITY, salvageInventoryItems, salvageInventoryItem, keepMarked, toggleKeepMark, autoSalvageOn, autoSalvagePlan, autoSalvageNow, autoSalvageText } from "./game.js?v=r1576-4ffd8866bdf4";
import { AUTO_SALVAGE, AUTO_SALVAGE_ROWS, ensureAutoSalvage, setAutoSalvage, autoSalvageRowVerdict, noteUniqueFinds, clearUniqueFresh, uniqueKey } from "./smithy.js?v=r1576-4ffd8866bdf4"; // auto-salvage (2026-12-26); first finds (2026-12-29)
import { ALL_SEED_KINDS, seedCount, SEEDS, VISCERA_GUIDE, visceraGuide } from "./skylands.js?v=r1576-4ffd8866bdf4";
import { hunterProgress } from "./relic-hunter.js?v=r1576-4ffd8866bdf4";
import { momentsRow } from "./hunter-watch.js?v=r1576-4ffd8866bdf4";
import { HATCHLING, growthProgress, formUnlocked } from "./hatchling.js?v=r1576-4ffd8866bdf4";
import { STEGO } from "./monster-pack.js?v=r1576-4ffd8866bdf4";
import { STEGO_BAIT } from "./stego-bait.js?v=r1576-4ffd8866bdf4";
import { SCALING_LABELS, scalingOf, describeAffixes, itemTier, visceraHeld, explorationGateOpen, APERTURE_BANDS, ITEM_TIERS, itemScore, compareItemStats } from "./items.js?v=r1576-4ffd8866bdf4";
import { isAscetic, asceticBonus, ASCETIC } from "./ascetic-headdress.js?v=r1576-4ffd8866bdf4";
import { MITE, miteRecipeOpen, MITE_RECIPE, mitesCarried, craftInfectorMite } from "./infector-mite.js?v=r1576-4ffd8866bdf4";
import { STRIDER_RIG, striderRiding, striderRecipeOpen, STRIDER_RECIPE, rigsKept } from "./strider-rig.js?v=r1576-4ffd8866bdf4";
import { KI_BLAST_ITEM, kiBlastsCarried, kiBlastOpen } from "./ki-blast.js?v=r1576-4ffd8866bdf4";
import { HOD_MORTAR, mortarShells, mortarOwned } from "./hod-mortar.js?v=r1576-4ffd8866bdf4";
import { REND_CALL, hornWon } from "./rendhorn-call.js?v=r1576-4ffd8866bdf4"; // the Shatterstar (2027-01-01) // the Boss Forge's Hod Mortar (2026-12-28)
import { CRIPPLE } from "./cripple.js?v=r1576-4ffd8866bdf4";
import { EXPLORATION } from "./journey-start.js?v=r1576-4ffd8866bdf4";
import { DIG } from "./digging.js?v=r1576-4ffd8866bdf4";
import { mantleHeld, mantleOn, mantleResting, WATCHER_MANTLE } from "./watcher-mantle.js?v=r1576-4ffd8866bdf4";
import { WATCHER_ARC } from "./watcher-arc.js?v=r1576-4ffd8866bdf4";
import { BUTTON_ITEMS, PRESETS, assignPresetItem, SLOTS } from "./spell-slots.js?v=r1576-4ffd8866bdf4";
import { TWIN_ARMS, twinArmsOwned, twinWeapon, twinActive, twinMove, setTwinWeapon, clearTwinWeapon } from "./twin-arms.js?v=r1576-4ffd8866bdf4"; // Two Infinities (2026-12-29): the second weapon's card and its Set buttons
import { lensHeld, CROWN } from "./crown-finale.js?v=r1576-4ffd8866bdf4";
import { tabRowHints, menuTabs, rememberMenuTab, markSection, sectionHeadEl, SPIDER_NAME, MATERIAL_WORDS, menuAt, newMark, seenNow, listSearch } from "./menu-shell.js?v=r1576-4ffd8866bdf4";
import { menuNew, gearSeenKey } from "./atlas-view.js?v=r1576-4ffd8866bdf4";
import { bossForgeTab, bossForgeRemembered, openBossForge } from "./menu-boss-forge.js?v=r1576-4ffd8866bdf4"; // the Boss Forge (2026-12-28)
// main.js?v=r1576-4ffd8866bdf4's own names, and the other menus', bound once by main.ts (bindMenus), before any panel can open; all are
// constants and functions that never change after load.
let uiButton, ctl, fixedWidth, gearIcon, equipCarried, equipSlung, swapPresetNow, compareChips, ITEM_ICONS, body, panel, game,
  pausePanel, save, settings, inventoryView, persist, persistSoon, pauseForOverlay, noteError, openSigilAtlas, gearStatList,
  openForge, el, openArcanum, openJournal;
export function bindMenuPack(h) {
  ({uiButton, ctl, fixedWidth, gearIcon, equipCarried, equipSlung, swapPresetNow, compareChips, ITEM_ICONS, body, panel, game,
  pausePanel, save, settings, inventoryView, persist, persistSoon, pauseForOverlay, noteError, openSigilAtlas, gearStatList,
  openForge, el, openArcanum, openJournal} = h);
}

// Two Infinities (twin-arms.ts): the second weapon's card on the Gear tab: what is set, the move it releases and how often, what it
// scales with (Eight Minds noted when set), and Take off. A carried weapon's "Second" button sets one.
function twinCard() {
  const w = twinWeapon(save), on = twinActive(save), card = document.createElement("div"); card.className = "gear-card twin-arms-card"; card.dataset.slot = "twin";
  const label = el("small", "", `${TWIN_ARMS.slot.toUpperCase()} · ${TWIN_ARMS.name}`), name = el("strong", "", w ? `${w.name} +${w.upgradeRank || 0}` : "Empty: tap Second on a carried weapon");
  const sc = w ? scalingOf(w) : null, eight = Array.isArray(save.echoes?.equipped) && save.echoes.equipped.includes("greatOctopus");
  const detail = el("span", "", w ? (on ? `Releases ${twinMove(w).move} at your target every ${TWIN_ARMS.every} s (a foe within ${TWIN_ARMS.range} tiles), by itself. Power ${w.power || 0}${sc ? ` · scales with ${SCALING_LABELS[sc]}${eight ? " (Eight Minds: or your best stat)" : ""}` : ""}.` : TWIN_ARMS.messages.same) : TWIN_ARMS.text);
  card.append(gearIcon(w, "primary"), label, name, detail);
  if (w) card.append(uiButton("Take off", () => { const r = clearTwinWeapon(save, EQUIPMENT_CAPACITY); game.message = r.message; persist(); openPack(); }));
  return card;
}
// Release 151: each part of the Pack is built separately, so a fault in one (seen on a player's save, cause still
// unknown) shows a note naming the part and its error instead of stopping the whole Pack from opening.
function packSectionFailed(name,error){noteError(error);console.error(`Pack section ${name} failed`,error);const note=document.createElement("p");note.className="options-note options-danger";note.textContent=`${name} could not be shown (${error?.message||error}). Options → System → Copy diagnostics, then paste it to Claude.`;body.append(note)}
// Release 259 (Tim, 2026-10-21: "I get to the pack, I should just hit... Arcanum and it should just take me there... there
// should be just buttons to get through things... spells and echoes... under one tab, and then the armor and weapon
// upgrading system should be another tab"): the Pack is tabbed, and one tab bar runs across the Pack, the Forge and the
// Arcanum, so everything is a tap apart. The Arcanum keeps its own sub-tabs (Spells & Constellation, Glyphs, Echoes).
// Menus phase 4: the Arcanum left the Pack's row for the hub's Build tile (arcanumShell); the Pack opens on Gear, or the tab last used.
const PACK_TABS=[['gear','Gear'],['wardrobe','Wardrobe'],['forge','Forge'],['supplies','Supplies']]; // the Wardrobe (wardrobe.ts): after Gear; menus phase 6: the Wayfarer (level, readouts, attributes) moved to the Arcanum
let packTab=PACK_TABS.some(([id])=>id===menuTabs.pack&&id!=='forge')?menuTabs.pack:'gear';
export var gearPick=null; // release 469: the pieces chosen to salvage (null: not choosing)
// main.ts clears the pick on Resume and on Back from salvage picking (resume, menuSubView); an import cannot be assigned.
export const packState={get gearPick(){return gearPick},set gearPick(v){gearPick=v}};
let gearFresh=null; // menus phase 7: the pieces new when the Gear tab was opened
let uniqueFresh=null; // first finds (smithy.ts UNIQUE_FINDS): the uniques shown new at this look, an orange mark beside the name
let autoOpen=false; // auto-salvage: its panel stays open across the Gear tab's redraws
// Auto-salvage (game.ts autoSalvageWhy; smithy.ts AUTO_SALVAGE): its settings, its table and "Salvage now", on the Gear tab.
// Every control changes the save in place (no redraw), so the list keeps its scroll; Salvage now redraws the pack.
export function autoSalvagePanel(save, { persist, note, redraw }) {
  const button = uiButton;
  const S = ensureAutoSalvage(save), box = document.createElement("details"), sum = document.createElement("summary");
  box.className = "auto-salvage"; box.open = autoOpen; box.ontoggle = () => { autoOpen = box.open; };
  const head = () => { sum.textContent = `Auto-salvage · ${autoSalvageOn(save) ? "On" : "Off"}`; };
  head(); box.append(sum);
  // Salvage now: the first tap arms it ("Tap again"), a second within `armMs` salvages; nothing else waits on it (a UI timer only).
  let armed = 0;
  const now = button("", () => { if (!armed) { armed = setTimeout(() => { armed = 0; recount(); }, AUTO_SALVAGE.armMs); now.textContent = `Tap again to salvage ${autoSalvagePlan(save).length}`; return; }
    clearTimeout(armed); armed = 0; const r = autoSalvageNow(save); note(r.count ? `${autoSalvageText(save, r)}.` : "Nothing to salvage: every piece is kept by a rule."); persist(); redraw(); });
  ctl(now, "danger"); now.classList.add("auto-salvage-now");
  const recount = () => { if (armed) { clearTimeout(armed); armed = 0; } const plan = autoSalvagePlan(save), iron = plan.reduce((t, i) => t + (SMITHY.salvage.iron[itemTier(save.inventory[i])] ?? 1), 0); now.textContent = `Salvage now (${plan.length}) · ${salvageYieldText(save, iron)}`; now.disabled = !plan.length; head(); };
  const toggle = (key, label, hint) => { const row = document.createElement("label"), box2 = document.createElement("input"), text = document.createElement("span"), small = document.createElement("small");
    row.className = "auto-salvage-toggle"; box2.type = "checkbox"; box2.checked = S[key] === true; text.textContent = label; small.textContent = hint;
    box2.onchange = () => { setAutoSalvage(save, key, box2.checked); persist(); recount(); };
    const words = document.createElement("span"); words.className = "auto-salvage-words"; words.append(text, small); row.append(box2, words); return row; };
  box.append(
    toggle("on", "Auto-salvage gear as you pick it up", "Off by default. A piece no rule below keeps is salvaged on arrival, for what salvaging it by hand pays, in one short line."),
    toggle("relics", "Keep relic weapons and relic armour", "Moon Phase, the Headdress, the Greatbow and every relic weapon, tool and armour piece."),
    toggle("upgrades", "Keep upgrades of what I wear", "A piece with more power than what either preset has in its slot: the weapon or tool you hold, or the one your other preset keeps (armour and charms are shared), or any piece for a slot with nothing worn. Power alone decides. A better drop also gets its banner."));
  const table = document.createElement("div"); table.className = "auto-salvage-table";
  for (const g of AUTO_SALVAGE.groups) { const h = document.createElement("strong"); h.className = "auto-salvage-group"; h.textContent = g.label; table.append(h);
    for (const r of g.rows) { const line = document.createElement("div"), name = document.createElement("span"); line.className = "auto-salvage-row"; name.textContent = r.label;
      const b = button("", () => { const next = autoSalvageRowVerdict(save, r.id) === "keep" ? "salvage" : "keep"; setAutoSalvage(save, r.id, next); persist(); paint(); recount(); });
      const paint = () => { const v = autoSalvageRowVerdict(save, r.id); b.textContent = v === "keep" ? "Keep" : "Salvage"; b.dataset.verdict = v; b.setAttribute("aria-label", `${r.label}: ${b.textContent}`); };
      paint(); line.append(name, b); table.append(line); } }
  const never = document.createElement("p"); never.className = "options-note";
  never.textContent = "Never salvaged: ★ Kept pieces (the first copy of each relic you find comes kept, marked NEW); what you wear, preset and sling gear; a full pack's strongest piece of each kind; refined, awakened, masterwork, reforged or smith-socketed pieces; the Aether Orrery; your only copy of a brawler piece; purchases. Supplies and quest items are not gear.";
  box.append(table, never, now); recount();
  return box;
}
let wardrobe=null; // the open Wardrobe's preview (wardrobe.ts mountWardrobe), released whenever the Pack shows anything else
export function closeWardrobe(){wardrobe?.dispose();wardrobe=null}
export function packTabBar(current){closeWardrobe();const bar=document.createElement('nav');bar.className='codex-tabs pack-tabs section-tabs';bar.setAttribute('aria-label','Pack');
 const newGear=current!=='gear'&&menuNew(save,'gear').length>0; // menus phase 7: a piece carried and not yet looked at
 for(const[id,label]of PACK_TABS){const b=uiButton(label,()=>id==='forge'?openForge():openPack(id));if(id===current)b.setAttribute('aria-current','page');else if(id==='gear')newMark(b,newGear);bar.append(b)}
 bossForgeTab(bar,current); // the Boss Forge (menu-boss-forge.ts): greyed out until past ring 250
 tabRowHints(bar); // menu phase 1: scrolls sideways when the labels do not fit (large text)
 markSection(panel,'pack',current);rememberMenuTab('pack',current); // menus phase 4: the Pack section, its tab kept on this device
 return bar}
// Menus phase 4: the Pack from the hub or the HUD, on its last tab (the Forge too).
export function openPackSection(){if(bossForgeRemembered())return openBossForge();return menuTabs.pack==='forge'?openForge():openPack(packTab)}
export function openPack(tab) {
  closeViewLookSet(game, false, true); // a menu ends Look mode
  if (typeof tab === "string" && PACK_TABS.some(([id]) => id === tab && id !== "forge")) packTab = tab; // a click event is not a tab
  if (packTab === "forge") packTab = "gear";
  if (packTab === "gear" && (!gearFresh || !(panel.open && menuAt?.dialog === panel && menuAt.section === "pack" && menuAt.tab === "gear"))) { gearFresh = new Set(menuNew(save, "gear")); seenNow("gear"); uniqueFresh = new Set(noteUniqueFinds(save)); if (clearUniqueFresh(save, [...uniqueFresh])) persistSoon(); } // menus phase 7: new at this look, kept while the Gear redraws under your taps; first finds: shown new once, then seen
  pauseForOverlay();
  if (pausePanel.open) pausePanel.close();
  body.replaceChildren(sectionHeadEl("pack"), packTabBar(packTab)); // menus phase 4: the section's header, then its tabs: one sticky block
  body.append(Object.assign(document.createElement("h2"), { textContent: packTab === "gear" ? "Gear" : packTab === "wardrobe" ? "Wardrobe" : "Supplies" }));
  if (packTab === "wardrobe") try{ // its own small preview canvas and context, drawn only while this tab is open
    wardrobe = mountWardrobe(body, { save, fists: () => !!game.fistsEquipped?.(), reduceMotion: () => !!(settings.reduceMotion || settings.safeMode || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches), sling: () => ensureSling(save),
      equip: { carried: (i) => equipCarried(i), slung: (i) => equipSlung(i) },
      swapPreset: () => swapPresetNow(), note: (text) => { game.message = text; }, form: () => closeViewPlayerForm(game), persist: () => persistSoon() });
    if (mantleHeld(save)) { const row = document.createElement('div'), name = document.createElement('strong'), line = document.createElement('small'); row.className = 'item mantle-row'; // the Watcher's arc, step 10: the Mantle taken up as a form (watcher-mantle.ts)
      const say = () => { line.textContent = mantleOn(save) ? `On you: ${Math.ceil(save.watcher.mantle.left)} s left.` : mantleResting(save) > 0 ? WATCHER_MANTLE.text.resting(mantleResting(save)) : WATCHER_MANTLE.text.row(WATCHER_ARC.mantle); };
      name.textContent = WATCHER_MANTLE.text.name; line.style.display = 'block'; say(); row.append(name, line, uiButton(WATCHER_MANTLE.text.take, () => { const r = game.takeUpMantle(); say(); if (!r.ok) line.textContent = r.message; persist(); })); body.append(row); }
    if (needleOwned(save)) { const row = document.createElement('div'), name = document.createElement('strong'), line = document.createElement('small'), pick = document.createElement('div'); row.className = 'item needle-row'; pick.className = 'build-choice'; // relic-armor.ts: the Golden Needle's looks
      name.textContent = `${GOLDEN_NEEDLE.name} · armour look`; line.style.display = 'block'; const shown = relicArmorShown(save); line.textContent = `Showing: ${shown ? RELIC_ARMOR[shown].name : GOLDEN_NEEDLE.classicName}. Your armour's effects are always those of the piece you wear.`;
      const choose = (look) => { const r = setRelicArmorLook(save, look); game.message = r.message; persist(); openPack('wardrobe'); };
      const own = uiButton('As worn', () => choose(null)); if (save.goldenNeedle.look === null) own.setAttribute('aria-current', 'true'); pick.append(own);
      for (const q of relicArmorLooks(save)) { const b = uiButton(q.name, () => choose(q.id)); if (save.goldenNeedle.look === q.id) b.setAttribute('aria-current', 'true'); pick.append(b); }
      row.append(name, line, pick); body.append(row); }
  }catch(error){closeWardrobe();packSectionFailed("Wardrobe",error)}
  if (packTab === "supplies") try{
  for(const [kind,label] of [['weapon','Weapon sphere'],['armor','Armor sphere']]){const row=document.createElement('div'),key=kind+'Sphere';row.className='item sphere-row';row.textContent=`${label} ×${save.materials[key]||0} · strengthens fitted equipment at the Forge.`;body.append(row)}
  }catch(error){packSectionFailed("Spheres",error)}
  if (packTab === "supplies" && bloodstormOwned(save)) try{ const row = document.createElement("div"); row.className = "item"; row.textContent = "Bloodstorm · a small blood rain that follows you"; row.append(uiButton(bloodstormOn(save) ? "On" : "Off", () => { game.message = toggleBloodstorm(save) || ""; persist(); openPack("supplies"); })); body.append(row); }catch(error){packSectionFailed("Bloodstorm",error)} // the Bloodstorm (bloodstorm.ts): its switch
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
        ? `${(Number(item?.power || 0) * 2.5 * relicArmorGuard(item)).toFixed(1)}% resistance${relicArmorOf(item) ? ` · ${RELIC_ARMOR[item.relicArmor].flavour}` : ""}` /* relic-armor.ts: a relic piece's share, and its character */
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
  if (twinArmsOwned(save)) body.append(twinCard()); // Two Infinities (twin-arms.ts): shown only once the Infinite Trio has granted it
  }catch(error){packSectionFailed("Equipped gear",error)}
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
    ...["highPotion", "maxPotion", "elixir"].map((id) => [id, POTIONS[id].name, `${potionHealText(id)}. Brew one from ${potionCostText(id)}.${potionBrewOpen(save, id) ? "" : ` ${unlockHint(POTIONS[id].ring)}`}`]), // release 339; the ladder (potions.ts POTIONS)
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
  ].map(([type, name, description]) => [type, name, SUPPLY_RECIPES[type] ? `${description} Craft one from ${supplyCostText(type)}${supplyRecipeOpen(save, type) ? "; used with none carried, one is made on the spot." : `. ${unlockHint(SUPPLY_RECIPES[type].ring)}`}` : description]).concat([ // supply recipes (potions.ts SUPPLY_RECIPES)
    [STEGO_BAIT.item, STEGO_BAIT.name, `${STEGO_BAIT.text} Lasts ${STEGO.baitSeconds} s; the bait can be eaten. Bosses and finale beasts pay it no heed.`], // the Stego Bait (stego-bait.ts)
    [MITE.item, MITE.name, `${MITE.text} Up to ${MITE.live} out at once; each lives about ${Math.round(MITE.life / 60)} minutes and can be killed. Its bite and its ${CRIPPLE.name} grow with Finesse; ${CRIPPLE.name} stacks to ${CRIPPLE.stacks.ordinary} (fewer on elites and bosses). Set it on a preset (below) and press a slot set to Item.${miteRecipeOpen(save) ? ` Seal more here: ${MITE_RECIPE.cinderIron} cinder iron and ${MITE_RECIPE.lumenDust} lumen dust each.` : ""}`], // the Infector Mite (infector-mite.ts)
    [STRIDER_RIG.item, STRIDER_RIG.name, `${STRIDER_RIG.text} ${striderRiding(save) ? "You are riding it." : ""} Plating ${save.striderRig?.broken ? "broken: press it to rebuild" : `${Math.round(100 * (Number(save.striderRig?.plate ?? 1)))}%`} (it takes ${Math.round(STRIDER_RIG.plate.soak * 100)}% of the blows to you; rebuilt from ${STRIDER_RIG.plate.rebuild} cinder iron). Not spent: set it on a preset (below) and press a slot set to Item. Deep water puts you off it.${striderRecipeOpen(save) ? ` Sela's forge builds a spare: ${STRIDER_RECIPE.cinderIron} cinder iron.` : ""}`], // the Strider Rig (strider-rig.ts)
    [KI_BLAST_ITEM.item, KI_BLAST_ITEM.name, `${KI_BLAST_ITEM.text} One every ${KI_BLAST_ITEM.cooldown} s. Set it on a preset (below) and press a slot set to Item. Forge more at Sela's forge: ${KI_BLAST_ITEM.cost.lumenDust} lumen dust each.`], // the Ki Blast item (ki-blast.ts)
    [REND_CALL.item, REND_CALL.name, REND_CALL.text.describe], // the Shatterstar (rendhorn-call.ts)
    [HOD_MORTAR.item, HOD_MORTAR.name, `${HOD_MORTAR.text} One shell every ${HOD_MORTAR.cooldown} s. Set it on a preset (below) and press a slot set to Item. Pack more shells at the Boss Forge (Mortar Keystone card).`], // the Hod Mortar (hod-mortar.ts)
    ["hullShield","Hull Shield","Deploy aboard your skiff: the hull takes no damage for 3 minutes. The Shipwright sells them."],
    ["submersible","Submersible Frame",`${subGate(save).ok ? "" : subGate(save).why + " "}Fit it aboard your skiff and it becomes a silver submersible robot: ${BOAT.sub.hull} more hull, 5% less damage to you, Dodge dives under, and (from Infinite III, with the Void Walker and a Listener beaten) dive buoys take you down with no rig or lens. Used on land (from Infinite III, with the second Gate open) it becomes a robot you wear: plating, a guard, and Hold Jump to boost. It stays up until you stow it. Press the button again for Empowered mode: it burns 1 cinder iron every 20s for 25% more damage, a stronger guard and twice the boost; a third press stows it. Plating that gives out is re-forged from ${MECH_POWER.replate} cinder iron while you carry that much. From the fourth Gate it can be a drone instead, flying beside you with homing rockets, mending you on command or when you are low, and carrying you while you hold Jump. Another frame mends its plating. Forge one from ${BOAT.sub.cinderIron} cinder iron (you have ${save.materials?.cinderIron || 0}).`],
  ])) {
    if (type === STEGO_BAIT.item && !(save.consumables[type] > 0)) continue; // shown once one is carried
    if (type === STRIDER_RIG.item && !rigsKept(save) && !striderRecipeOpen(save)) continue; // shown once found
    if (type === MITE.item && !mitesCarried(save) && !miteRecipeOpen(save)) continue; // shown once one is carried or the recipe is known
    if (type === REND_CALL.item && !hornWon(save)) continue; // shown once earned
    if (type === HOD_MORTAR.item && !mortarShells(save) && !mortarOwned(save)) continue; // shown once Sela has built it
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
    if (SUPPLY_RECIPES[type]) { const make = uiButton("Craft", () => { const r = craftSupply(save, type); game.message = r.message; persist(); openPack("supplies"); }); if (!supplyRecipeOpen(save, type)) { make.disabled = true; make.title = unlockHint(SUPPLY_RECIPES[type].ring); row.classList.add("recipe-locked"); } else if (!(supplyCraftable(save, type) > 0)) { make.disabled = true; make.title = `Needs ${supplyCostText(type)}`; } row.append(make); } // supply recipes (potions.ts SUPPLY_RECIPES)
    if (POTIONS[type]) { // release 339: brew the higher tiers; choose what the Potion button drinks
      if (POTIONS[type].cost) { const brew = uiButton("Brew", () => { const r = craftPotion(save, type); game.message = r.message; persist(); openPack("supplies"); }); if (!potionBrewOpen(save, type)) { brew.disabled = true; brew.title = unlockHint(POTIONS[type].ring); row.classList.add("recipe-locked"); } else if (!(potionBrewable(save, type) > 0)) { brew.disabled = true; brew.title = `Needs ${potionCostText(type)}`; } row.append(brew); }
    }
    if (type === "restorativeDraught") { // release 341: one toggle for the Potion button's tier; higher tiers brew themselves from draughts as needed
      const pick = document.createElement("div"); pick.className = "potion-tiers"; pick.append(el("small", "", "Potion button drinks:"));
      Object.keys(POTIONS).forEach((id, i) => { const b = uiButton(`${i + 1} · ${POTIONS[id].short}`, () => { const r = setPotionChoice(save, id); game.message = r.message; persist(); openPack("supplies"); }); if (POTIONS[id].ring > 0 && !potionBrewOpen(save, id) && !(save.consumables[id] > 0)) { b.disabled = true; b.title = unlockHint(POTIONS[id].ring); } if (potionChoice(save) === id) b.setAttribute("aria-current", "true"); pick.append(b); });
      pick.append(el("small", "", potionChoice(save) === "restorativeDraught" ? "" : `Brewed from draughts as you drink: ${potionsReady(save)} ready.`)); row.append(pick);
    }
    // Release 291: put the item on a preset (used by its slots set to Item; release 874: A, B or C).
    if (BUTTON_ITEMS.includes(type)) for (let i = 0; i < PRESETS; i++) { const pr = save.magicSkills.presets[i], b = uiButton(`Preset ${i + 1}`, () => { const r = assignPresetItem(save, i, type); game.message = r.message; persist(); openPack("supplies"); }); b.classList.add("preset-pick"); if (!SLOTS.some((q) => pr?.[q] === "item")) { /* release 309: any slot set to Item */ b.disabled = true; b.title = `Preset ${i + 1} has no slot set to Item (set slot A, B, C or D to Item in Arcanum → Spell slots).`; } else if (pr?.item === type) b.setAttribute("aria-current", "true"); row.append(b); }
    if (type === "submersible") row.append(el("small", "", " Or set a preset's utility button to Robot or Drone in Arcanum → Spell slots.")); // release 874
    if (supplyCraftable(save, type) > 0 || potionBrewable(save, type) > 0) body.append(row); /* what can be made now stays in view */ else carriedOr(save.consumables[type], row, type === "restorativeDraught");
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
      const temporaryCount = q.stable.filter(m => !keptMount(m, save)).length;
      stt.textContent = `Stable · ${temporaryCount} of ${MOUNT_RIDE.cap} temporary mounts`;
      sp.textContent = q.stable.length ? `Ride one in the open world: faster, longer jumps that carry over chasms, and your own attacks, spells and tools from its back. A temporary mount gives about ${Math.round(MOUNT_RIDE.seconds / 60)} minutes of riding or ${MOUNT_RIDE.sections} sections before leaving. A Triceratops stays unlocked and recovers at your hometown’s Beast Hotel. With Beastmaster set, a kind you have caught ${BEASTMASTER.keep.catches} times and fully researched is yours for good. A ${MOUNT_RIDE.cap + 1}th catch lets the oldest go.` : "Empty. Close a pen on a hurt beast to catch it (the Questing Beast, the Psychic Crystal, the Void Walker, the Lightning Giant and the Nanobot Knight cannot be penned).";
      sr.append(stt, sp);
      for (const m of q.stable) { const line = document.createElement("div"), riding = q.riding === m.id; line.className = "stable-mount"; line.append(el("small", "", `${mountName(m)} · ${SADDLE_NAMES[MOUNT_BEASTS[m.beast]?.saddle] || "Saddled"} · ${mountLifeText(m, save)}${keptMount(m, save) ? "" : " left"}${riding ? " · riding" : ""}${beastmasterProgressText(save, m.beast) ? ` · ${beastmasterProgressText(save, m.beast)}` : ""}`)); // Beastmaster's keep: its catches and research (BEASTMASTER.keep)
        const ride = uiButton(riding ? "Dismount" : "Ride", () => { const r = riding ? game.dismount() : game.summonMount(m.id); game.message = r.message; persist(); panel.close(); }); const blocked = !riding && (m.recovery ? "Recover this companion at the Beast Hotel." : game.mountBlock(m));
        if (blocked) { ride.disabled = true; ride.title = blocked; }
        const let_ = uiButton("Release", () => { game.releaseStabled(m.id); persist(); openPack("supplies"); }); line.append(ride); if (!keptMount(m, save)) line.append(let_); sr.append(line); }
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
  body.append(autoSalvagePanel(save, { persist, note: (t) => { game.message = t; }, redraw: () => openPack() })); // auto-salvage (2026-12-26)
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
  const carried = save.inventory.filter((q) => q && typeof q === "object" && ["primary", "secondary", "armor", "charm"].includes(q.slot)).length;
  if (!carried) { const p = document.createElement("p"); p.className = "options-note list-empty"; p.textContent = `Nothing carried. What you find, win or buy is carried here, up to ${EQUIPMENT_CAPACITY} pieces.`; body.append(p); } // menus phase 7: an empty state
  else body.append(inventoryTools);
  // Release 469: Select all, tap a card to leave it out, then salvage the rest. The choice lasts while the Pack is open.
  gearPick = gearPick ? new Set([...gearPick].filter((q) => save.inventory.includes(q))) : null;
  const visibleItems = save.inventory.map((item, index) => ({ item, index }))
    .filter(({item}) => item && typeof item === "object") // release 151: a damaged entry must not hide the rest
    .filter(({item}) => inventoryView.slot === "all" || item.slot === inventoryView.slot)
    .filter(({item}) => inventoryView.tier === "all" || itemTier(item) === inventoryView.tier)
    .sort((a,b) => inventoryView.sort === "name" ? a.item.name.localeCompare(b.item.name)
      : inventoryView.sort === "slot" ? a.item.slot.localeCompare(b.item.slot) || itemScore(b.item)-itemScore(a.item)
      : inventoryView.sort === "power" ? b.item.power-a.item.power : itemScore(b.item)-itemScore(a.item));
  const list = document.createElement("div"); list.className = "carried-list";
  const find = carried ? listSearch("gear", list, { rows: ".inventory-card", label: "Search carried gear", placeholder: "Search carried gear", none: "No piece carried goes by those words." }) : null; // menus phase 7
  const shownItems = () => [...list.querySelectorAll(".inventory-card:not([hidden])")].map((r) => save.inventory[Number(r.dataset.i)]).filter((q) => q && !keepMarked(q)); /* auto-salvage: a kept piece is never picked */ // menus phase 7: Select all takes only what the search leaves shown
  if (carried) { const bar = document.createElement("div"); bar.className = "inventory-tools";
    if (!gearPick) bar.append(uiButton("Select all", () => { gearPick = new Set(shownItems()); openPack(); }));
    else { const n = gearPick.size, iron = [...gearPick].reduce((t, q) => t + (SMITHY.salvage.iron[itemTier(q)] ?? 1), 0) /* the same table salvage pays from */, go = uiButton(`Salvage selected (${n}) · ${salvageYieldText(save, iron)}`, () => { const r = salvageInventoryItems(save, [...gearPick]); gearPick = null; game.message = `Salvaged ${r.count} piece${r.count === 1 ? "" : "s"} for ${salvagePaidText(save, r)}.`; persist(); openPack(); }); go.disabled = !n; ctl(go, "danger"); /* 2026-11-18: in the chosen yield (smithy.ts SALVAGE_YIELD) */
      const tip = document.createElement("span"); tip.className = "options-note"; tip.textContent = "Tap a piece to leave it out (or put it back).";
      bar.append(go, uiButton("Select all", () => { gearPick = new Set(shownItems()); openPack(); }), uiButton("Cancel", () => { gearPick = null; openPack(); }), tip); }
    if (gearPick) find.querySelector("input").disabled = true; // the search holds still while pieces are picked, so nothing hidden is picked
    body.append(bar, find); }
  if (carried && !visibleItems.length) { const p = document.createElement("p"); p.className = "options-note list-empty"; p.textContent = "Nothing carried matches these choices."; body.append(p); }
  for (const { item, index: i } of visibleItems) {
    if (!["primary", "secondary", "armor", "charm"].includes(item.slot))
      continue;
    const row = document.createElement("div"),title=document.createElement("strong"),comparison=document.createElement("div");
    row.className = "item inventory-card";row.dataset.i = String(i);comparison.className="item-comparison";
    if (gearPick && keepMarked(item)) { row.style.opacity = ".6"; } else // auto-salvage: a kept piece cannot be picked
    if (gearPick) { const on = gearPick.has(item); row.style.outline = on ? "2px solid #f0c070" : "1px dashed #4a4a44"; row.style.opacity = on ? "1" : ".6"; row.style.cursor = "pointer"; row.onclick = (ev) => { if (ev.target.closest("button")) return; if (gearPick.has(item)) gearPick.delete(item); else gearPick.add(item); openPack(); }; } // release 469
    title.textContent = `${itemTier(item).toUpperCase()} · ${item.name} · ${item.slot}`; if (uniqueFresh?.has(uniqueKey(item))) newMark(title, true, null, "unique-new"); else if (gearFresh?.has(gearSeenKey(item))) newMark(title, true); // menus phase 7: new; first finds: the orange mark
    compareChips(comparison,compareItemStats(item,save.equipment[item.slot]),true); // menus phase 2: only what differs from what you wear
    { const pw = document.createElement("small"), P = Math.max(0, Math.floor(Number(item.power) || 0)), B = Math.max(0, Math.floor(Number(item.basePower ?? item.power) || 0)), R = Math.max(0, P - B); // (Tim, 2026-12-24) its power first, always: the number that matters most
      pw.className = "item-power"; pw.textContent = R > 0 ? `Power ${P} (base ${B} +${R})` : `Power ${P}`; comparison.prepend(pw); }
    if (relicArmorOf(item)) { const ln = document.createElement("small"); ln.className = "relic-armor-lines"; ln.textContent = `Relic armour · ${relicArmorLines(item.relicArmor).join(" · ")}`; comparison.append(ln); } // relic-armor.ts: what the piece does
    // Auto-salvage (2026-12-26): one tap marks a piece Keep (★): never salvaged, by hand, in bulk or automatically. In place, no redraw.
    const keepBtn = uiButton("", () => { const r = toggleKeepMark(save, i); if (!r.ok) return; game.message = r.message; persist(); paintKeep(); });
    keepBtn.classList.add("keep-mark");
    row.append( // menu phase 3: Salvage (danger) · To sling · Equip (advance), Equip at the thumb's edge; the Keep star at the card's top right (styles.css)
      title,
      comparison,
      keepBtn,
      ctl(uiButton("Salvage", () => {
        if (keepMarked(item)) return; // auto-salvage: a kept piece is unmarked first
        const paid = salvageInventoryItem(save, i);
        if (paid) game.message = `Salvaged ${paid.item.name} for ${salvagePaidText(save, paid)}.`; // 2026-11-18: the chosen yield
        persist();
        openPack();
      }), "danger"),
      uiButton("To sling", () => { const r = toSling(save, i); game.message = r.message; persist(); openPack(); }), // release 543
      ...(twinArmsOwned(save) && item.slot === "primary" ? [uiButton("Second", () => { const r = setTwinWeapon(save, i); game.message = r.message; persist(); openPack(); })] : []), // Two Infinities: set it as the second weapon
      fixedWidth(ctl(uiButton("Equip", () => {
        equipCarried(i); // the shared Equip (also the Wardrobe's quick swap)
        openPack();
      }), "go")),
    );
    const salvageBtn = row.querySelector(".ctl-danger");
    const badge = document.createElement("span"); badge.className = "keep-badge"; badge.textContent = "★ Kept"; title.append(badge); // shown on the card while marked
    const paintKeep = () => { const k = keepMarked(item); keepBtn.textContent = k ? "★" : "☆"; keepBtn.title = k ? "Kept: tap to unmark" : "Keep: never salvage"; badge.hidden = !k; keepBtn.setAttribute("aria-pressed", String(k)); keepBtn.setAttribute("aria-label", k ? `${item.name} is kept; tap to unmark` : `Mark ${item.name} Keep`); row.classList.toggle("kept", k); if (salvageBtn) { salvageBtn.disabled = k; salvageBtn.title = k ? "Marked Keep: unmark it to salvage" : ""; } };
    paintKeep();
    list.append(row);
  }
  body.append(list); find?.apply();
  }catch(error){packSectionFailed("Carried equipment",error)}
  if (!panel.open) panel.showModal();
}
