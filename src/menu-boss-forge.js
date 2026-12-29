// The Boss Forge's menu (boss-forge.ts holds the rules): its Pack tab and Sela's "Boss Forge" action open the same page.
// Before the unlock (ring 250) the tab shows greyed out, and its page says only where it opens and how far she has been. After it: the
// loaded-round picker, the worn trophy, then one card a boss material (count, kills, recipes grouped Cosmetic / Rounds / Trophy; a deeper recipe greyed out, "Opens past ring 500", before ring 500).
// Every button changes the save through boss-forge.ts or tool-forms.ts and redraws the page.
import { BOSS_FORGE, BOSS_TROPHIES, COATINGS, ROUND_TEXT, bossName, TROPHY_IDS, bossForgeOpen, bossForgeReach, bossKills, bladeCoat, cardRecipes, costText, killsByText, craftForge, forgeCardMaterials, forgeMissing, materialInfo, trophyOwned, trophyWords, wearTrophy, wornTrophy } from "./boss-forge.js?v=r1527-8d2eab02c0ab";
import { HOD_MORTAR, mortarShells, mortarOwned } from "./hod-mortar.js?v=r1527-8d2eab02c0ab";
import { ROUND_KINDS, ROUND_KIND_IDS, loadedRound, setLoadedRound, specialRounds } from "./tool-forms.js?v=r1527-8d2eab02c0ab";
import { syncCharacterStats } from "./game.js?v=r1527-8d2eab02c0ab";
import { sectionHeadEl, menuTabs } from "./menu-shell.js?v=r1527-8d2eab02c0ab";
import { packTabBar } from "./menu-pack.js?v=r1527-8d2eab02c0ab";

let uiButton, body, panel, game, pausePanel, save, persist, pauseForOverlay, resume;
export function bindMenuBossForge(h) { ({ uiButton, body, panel, game, pausePanel, save, persist, pauseForOverlay, resume } = h); }

const el = (tag, cls = "", text = "") => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
// The tab (menu-pack.ts packTabBar): greyed out before the unlock (it still opens the page, which says why).
export function bossForgeTab(bar, current) {
  if (!uiButton) return; const open = bossForgeOpen(save), b = uiButton(BOSS_FORGE.text.tab, () => openBossForge());
  if (current === "bossforge") b.setAttribute("aria-current", "page");
  if (!open) { b.classList.add("tab-locked"); b.title = `${BOSS_FORGE.text.locked}.`; }
  bar.append(b);
}
// The HUD's Pack last left on this tab: the Boss Forge again (menu-pack.ts openPackSection).
export const bossForgeRemembered = () => menuTabs.pack === "bossforge";
let lastNote = "";
export function openBossForge(note = "") {
  pauseForOverlay(); if (pausePanel.open) pausePanel.close();
  if (note) lastNote = note;
  body.replaceChildren(sectionHeadEl("pack"), packTabBar("bossforge"));
  body.append(el("h2", "", BOSS_FORGE.text.tab), el("p", "panel-subtitle", "Sela’s"));
  if (!bossForgeOpen(save)) {
    const box = el("div", "item boss-forge-locked"); box.append(el("strong", "", `${BOSS_FORGE.text.locked}.`), el("p", "options-note", BOSS_FORGE.text.what), el("p", "options-note", BOSS_FORGE.text.reach(bossForgeReach(save))));
    body.append(box); lastNote = ""; if (!panel.open) panel.showModal(); return;
  }
  if (lastNote) { body.append(el("p", "boss-forge-note", lastNote)); lastNote = ""; }
  const redraw = (r) => { game.message = r.message; persist(); openBossForge(r.message); };
  // the loaded round
  { const box = el("div", "item boss-forge-load"), pick = el("div", "build-choice"), L = loadedRound(save);
    box.append(el("strong", "", "Loaded round"), el("small", "boss-forge-line", L ? `${ROUND_KINDS[L].name}: fired before any other round while they last. ${ROUND_TEXT[L] || ""}` : "Standard rounds: empowered first, then your belt, then cinder iron."));
    const std = uiButton("Standard", () => redraw(setLoadedRound(save, null))); if (!L) std.setAttribute("aria-current", "true"); pick.append(std);
    for (const k of ROUND_KIND_IDS) { const n = specialRounds(save, k); if (!n && L !== k) continue; /* only the kinds she holds (eleven in all) */ const b = uiButton(`${ROUND_KINDS[k].glyph} ${ROUND_KINDS[k].name} ×${n}`, () => redraw(setLoadedRound(save, k))); if (L === k) b.setAttribute("aria-current", "true"); pick.append(b); }
    if (!ROUND_KIND_IDS.some((k) => specialRounds(save, k) > 0)) box.append(el("small", "boss-forge-line", "No special rounds made yet: each boss material's card below has its own."));
    box.append(pick); body.append(box); }
  // the coating on her blade, and the Hod Mortar's shells
  { const c = bladeCoat(save), box = el("div", "item boss-forge-coat");
    box.append(el("strong", "", "Blade coating"), el("small", "boss-forge-line", c ? `${COATINGS[c.kind].name}: ${c.hits} melee hits left. ${COATINGS[c.kind].text} One at a time: a new one takes its place.` : "None. A coating lasts a number of your own melee hits; one at a time."));
    if (mortarOwned(save)) box.append(el("small", "boss-forge-line", `${HOD_MORTAR.name}: ${mortarShells(save)} shells carried.`));
    body.append(box); }
  // the worn trophy
  { const owned = TROPHY_IDS.filter((id) => trophyOwned(save, id)); if (owned.length) {
    const box = el("div", "item boss-forge-worn"), pick = el("div", "build-choice"), w = wornTrophy(save);
    box.append(el("strong", "", "Trophy worn"), el("small", "boss-forge-line", w ? `${BOSS_TROPHIES[w].name}: ${trophyWords(BOSS_TROPHIES[w])}. One is worn at a time.` : "None. One is worn at a time."));
    const off = uiButton("None", () => wear(null)); if (!w) off.setAttribute("aria-current", "true"); pick.append(off);
    for (const id of owned) { const T = BOSS_TROPHIES[id], b = uiButton(`${T.name} ${trophyWords(T)}`, () => wear(id)); if (w === id) b.setAttribute("aria-current", "true"); pick.append(b); }
    box.append(pick); body.append(box); } }
  // the material cards
  const mats = forgeCardMaterials(save);
  if (!mats.length) body.append(el("p", "options-note", BOSS_FORGE.text.empty));
  for (const k of mats) body.append(materialCard(k, redraw));
  body.append(uiButton("Resume", resume));
  if (!panel.open) panel.showModal();
}
function wear(id) { const r = wearTrophy(save, id); syncCharacterStats(save); game.player.maxStamina = save.maxStamina; game.player.hp = Math.min(game.player.hp, save.maxHp); game.sync?.(); game.message = r.message; persist(); openBossForge(r.message); }
function materialCard(k, redraw) {
  const M = materialInfo(k), card = el("section", "item boss-forge-card"), head = el("div", "boss-forge-head");
  head.append(el("strong", "", M.name), el("span", "boss-forge-count", `×${Math.max(0, Math.floor(Number(save.materials?.[k]) || 0))} · ${bossKills(save, k)} felled`));
  card.append(head, el("small", "boss-forge-line", M.text));
  const recipes = cardRecipes(save, k);
  for (const [group, label] of BOSS_FORGE.groups) {
    const rows = recipes.filter((r) => r.group === group); if (!rows.length) continue;
    card.append(el("h4", "boss-forge-group", label));
    for (const r of rows) {
      const row = el("div", r.tierGate ? "boss-forge-recipe boss-forge-tier-locked" : "boss-forge-recipe"), words = el("div", "boss-forge-words"), missing = r.owned ? [] : forgeMissing(save, r.id);
      words.append(el("span", "boss-forge-name", r.group === "trophy" ? `${r.name} · ${r.words}` : r.name),
        el("small", "boss-forge-cost", `${costText(r.cost)}${r.killsBy ? ` · after ${killsByText(r.killsBy)}` : r.kills ? ` · after ${r.kills} ${bossName(k)} ${r.kills === 1 ? "kill" : "kills"}` : ""}`));
      if (r.text) words.append(el("small", "boss-forge-line", r.text));
      if (r.tierGate) words.append(el("small", "boss-forge-missing", r.tierGate)); // a deeper recipe before its ring: greyed out (boss-forge.ts BOSS_FORGE.tiers)
      else if (!r.owned && missing.length) words.append(el("small", "boss-forge-missing", `Needs ${missing.join(", ")}`));
      const b = r.owned ? uiButton(r.group === "cosmetic" ? "Owned" : "Made", () => {}) : uiButton("Make", () => redraw(craftForge(save, r.id)));
      if (r.owned || missing.length) b.disabled = true;
      row.append(words, b); card.append(row);
    }
  }
  return card;
}
