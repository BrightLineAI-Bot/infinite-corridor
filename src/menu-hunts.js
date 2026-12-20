// The hunt board's page (hunts.ts; Tim, 2026-12-18): read at Viewport, in the Refuge and every town, and from a creature's Bestiary
// page, once the Wayfarer has gone beyond the thousandth crossing. One plain line of what it is; the hunt posted now (where, how it
// stands, the optional condition, the compass and calling it off); the creatures that can be called, each with "Post a hunt" or the
// reason it cannot be yet; and the hunts done. Built only as it opens; nothing here runs per frame.
import { HUNTS, activeHunt, huntBoardOpen, huntCandidates, huntDetail, huntName, huntPin } from "./hunts.js?v=r1339-7991761f3f89";
// main.js?v=r1339-7991761f3f89's own names, and the other menus', bound once by main.ts (bindMenus), before any panel can open; all are
// constants and functions that never change after load.
let uiButton, ctl, body, panel, save, game, persist, pauseForOverlay, pausePanel, resume, chooseGuidance, openJournal;
export function bindMenuHunts(h) {
  ({uiButton, ctl, body, panel, save, game, persist, pauseForOverlay, pausePanel, resume, chooseGuidance, openJournal} = h);
}
const el = (tag, cls = "", text = "") => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
// Where the hunt is from the Wayfarer's section, in words.
function huntWhere(a) {
  const dx = a.rx - game.rx, dy = a.ry - game.ry, d = Math.round(Math.hypot(dx, dy));
  if (!d && game.area === "overworld") return `Here, at ${a.rx}, ${a.ry}.`;
  const ns = dy < 0 ? "north" : dy > 0 ? "south" : "", ew = dx > 0 ? "east" : dx < 0 ? "west" : "";
  return `At ${a.rx}, ${a.ry}: about ${d} section${d === 1 ? "" : "s"} ${[ns, ew].filter(Boolean).join("-") || "off"}.`;
}
function head(card, title, tag) { const h = el("div", "quest-head"), t = el("strong", "", title), g = el("span", "quest-tag", tag); h.append(t, g); card.append(h); }
export function openHuntBoard(keep = false) {
  pauseForOverlay(); if (pausePanel.open) pausePanel.close();
  body.replaceChildren();
  const redraw = () => { persist(); const top = panel.scrollTop; openHuntBoard(true); panel.scrollTop = top; };
  body.append(el("h2", "", HUNTS.text.title));
  if (!huntBoardOpen(save)) { body.append(el("p", "options-note", HUNTS.text.locked), uiButton("Resume", resume)); if (!panel.open) panel.showModal(); return; }
  body.append(el("p", "hunt-intro", HUNTS.text.intro));
  // the hunt posted now
  body.append(el("h3", "", "Posted"));
  const a = activeHunt(save);
  if (a) {
    const card = el("article", "quest-card hunt-card is-tracked"), found = Number.isFinite(a.foundAt);
    head(card, huntName(a.kind), found ? "Found" : "Posted");
    card.append(el("p", "quest-next", huntDetail(save, game.area === "overworld" ? { rx: game.rx, ry: game.ry } : null)), el("p", "quest-where", huntWhere(a)));
    const acts = el("div", "hunt-actions"), pin = huntPin(a), pointed = save.guidance?.pin?.name === pin.name && save.guidance.pin.rx === pin.rx && save.guidance.pin.ry === pin.ry;
    if (pointed) card.append(el("p", "options-note", "The compass points here.")); else acts.append(ctl(uiButton("Point compass here", () => { chooseGuidance({ pin }); redraw(); }), "go"));
    acts.append(uiButton("Bestiary page", () => openJournal(`world:bestiary:${a.kind}`)), ctl(uiButton("Call off the hunt", () => { game.cancelHunt(); redraw(); }), "danger"));
    card.append(acts); body.append(card);
  } else body.append(el("p", "options-note", "Nothing is posted. Choose a creature below."));
  // the hunts done
  const done = Object.entries(save.hunts?.done || {}).filter(([, n]) => Number(n) > 0);
  if (done.length) {
    body.append(el("h3", "", "Completed"));
    for (const r of (save.hunts?.recent || []).slice().reverse()) body.append(el("p", "hunt-done", `${huntName(r.kind)} · +${r.marks} marks${r.swift ? " · swiftly" : ""}`));
    body.append(el("p", "options-note", `In all: ${done.map(([k, n]) => `${huntName(k)} ${n}`).join(", ")}.`));
  }
  // the creatures that can be called: ordinary ones, then the major threats
  body.append(el("h3", "", "Call a hunt"));
  const list = huntCandidates(save);
  if (!list.length) body.append(el("p", "options-note", `No creature is known well enough yet. Fell one, and it can be called here at research rank ${HUNTS.rank.ordinary}; a major threat at rank ${HUNTS.rank.major}.`));
  if (a && list.length) body.append(el("p", "options-note", `One hunt at a time: call off the hunt for ${huntName(a.kind)} to post another.`));
  for (const [major, label] of [[false, "Creatures"], [true, "Major threats"]]) {
    const rows = list.filter((c) => c.major === major); if (!rows.length) continue;
    body.append(el("h4", "quest-subhead", label));
    for (const c of rows) {
      const row = el("div", "hunt-row"), text = el("div", "hunt-row-text");
      text.append(el("strong", "", c.name), el("small", "", `Research rank ${c.rank}${c.done ? ` · hunted ${c.done === 1 ? "once" : `${c.done} times`}` : ""}${c.gate.ok || (c.gate.why === "active" && a?.kind !== c.kind) ? "" : ` · ${c.gate.text}`}`));
      row.append(text);
      if (c.gate.ok) row.append(ctl(uiButton("Post a hunt", () => { const r = game.postHunt(c.kind); if (r.ok) chooseGuidance({ pin: r.pin }); redraw(); }), "go"));
      body.append(row);
    }
  }
  body.append(uiButton("Resume", resume));
  if (!panel.open) panel.showModal();
  if (!keep) panel.scrollTop = 0;
}
