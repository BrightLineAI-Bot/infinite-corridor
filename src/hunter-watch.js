// The Relic Hunter "Talk" plugin's eyes on the game (phase 1; docs/hunter-talk-design.md; Tim, 2026-12-11). main.ts calls
// watchHunter(game, now, kinds) once a frame from its notices step: a close call is checked every frame with plain numbers (nothing
// scanned, nothing allocated); every HUNTER_MOMENTS.poll seconds the region tracker and the moments poll run. The poll compares the
// counters the game already keeps (deaths, world beasts slain and escaped, crossings cleared, the Deep's record, relic finds, quests and
// threads finished, notable places, levels) with the book's mark and writes a moment for each rise, so no game path needs a hook. The
// tracker (time in this region, the recent road) is the plugin's own state, never saved. Also the Companion page and the Pack's
// shared-moments row. Never imported by the Proving Ground (tests/hunter-talk.test.ts).
import { sectionRegion, regionName, REGIONS, REGION_GROUNDS, LANDSCAPE_VERSION } from "./landscape.js?v=r1414-dc7515617379";
import { WORLD_BEASTS } from "./world-beasts.js?v=r1414-dc7515617379";
import { QUESTS } from "./quests.js?v=r1414-dc7515617379";
import { THREADS } from "./threads.js?v=r1414-dc7515617379";
import { relicFoundCount } from "./relic-hunter.js?v=r1414-dc7515617379";
import { HUNTER_MOMENTS, hunterBook, recordMoment, closeCallStep } from "./hunter-moments.js?v=r1414-dc7515617379";
import { buildSpiderMemory } from "./hunter-memory.js?v=r1414-dc7515617379";
import { bondOf, moodInfo } from "./hunter-talk.js?v=r1414-dc7515617379";
import { LORE_PACK_VERSION } from "./hunter-lore.js?v=r1414-dc7515617379";
import { talkLinkRows } from "./hunter-link.js?v=r1414-dc7515617379"; // phase 2: the key, the model and "Test connection" (no network unless pressed)
import { openHunterChat } from "./hunter-chat.js?v=r1414-dc7515617379"; // phase 3: the Talk panel (memory first; the star charts only when pressed)
import { relicTalk } from "./relic-hunter-run.js?v=r1414-dc7515617379"; // (2026-12-23) the hunt, asked in the chat
import { voiceRows } from "./hunter-voice.js?v=r1414-dc7515617379"; // the voice: Spider voice, the device voice, pitch, rate and "Hear it" (no key needed)

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0; };
const KINDS = HUNTER_MOMENTS.kinds;
const beastName = (id) => (id === "questingBeast" ? "the Questing Beast" : (WORLD_BEASTS[id]?.name || id).replace(/^The /, "the "));
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- the counters (the mark)
function beastCounts(save) {
  const slain = {}, escaped = {}, wb = plain(save.worldBeasts) ? save.worldBeasts : {};
  for (const id of Object.keys(wb).sort()) if (plain(wb[id])) { slain[id] = whole(wb[id].slain); escaped[id] = whole(wb[id].escaped); }
  if (plain(save.questingBeast)) { slain.questingBeast = whole(save.questingBeast.slain); escaped.questingBeast = whole(save.questingBeast.escaped); }
  return { slain, escaped };
}
function clearedCount(save) { let n = 0; const dg = save.consequences?.dungeons; if (plain(dg)) for (const id in dg) { const d = dg[id]; if (d?.resolved || d?.guardianDefeated) n++; } return n; }
function questsDone(save) { const out = [], o = save.quests?.open; if (plain(o)) for (const id of Object.keys(o).sort()) if (o[id]?.state === "done") out.push(id); return out; }
function threadsDone(save) { const out = [], t = save.lore?.threads; if (plain(t)) for (const id of Object.keys(t).sort()) if (THREADS[id] && Array.isArray(t[id]) && t[id].length >= THREADS[id].pieces.length) out.push(id); return out; }
const pathTrue = (save, path) => { let o = save; for (const k of path) { if (!plain(o)) return false; o = o[k]; } return o === true; };
function notableNow(save) { return HUNTER_MOMENTS.notable.filter((n) => pathTrue(save, n.path)).map((n) => n.id); }
export function hunterMark(save, here = {}) {
  const { slain, escaped } = beastCounts(save);
  return { deaths: whole(save.worldFlags?.deaths), level: whole(save.level), cleared: clearedCount(save), deep: whole(save.theDeep?.record), relics: relicFoundCount(save),
    slain, escaped, quests: questsDone(save), threads: threadsDone(save), notable: notableNow(save), types: here.type ? [here.type] : [], closeAt: -1e9, deathAt: -1e9 };
}

// ---------------------------------------------------------------- the poll: one moment for each rise since the mark
// `here`: { t, rx, ry, region (its name), type, typeName, place (the area's name, below ground) }. Returns the moments written.
export function momentsPoll(save, here = {}) {
  if (save?.relicHunt?.spider?.owned !== true) return [];
  const book = hunterBook(save); if (!book) return [];
  const t = Math.max(0, Number(here.t ?? save.playSeconds) || 0), at = { t, rx: here.rx, ry: here.ry, region: here.region || "" }, out = [];
  const put = (k, text, w) => { const m = recordMoment(save, k, text, at, w); if (m) out.push(m); return m; };
  if (!book.mark) { // it woke: the book begins here (nothing from before is counted)
    book.since = book.since ?? t; book.mark = hunterMark(save, here);
    const sp = save.relicHunt.spider, at2 = here.place ? ` in ${here.place}` : here.region ? ` in ${here.region}` : "";
    put("met", whole(sp.xp) > 0 || whole(sp.finds) > 0 ? `Our book begins${at2}; I had ridden with you a while already` : `I woke and climbed onto your shoulder${at2}`);
    return out;
  }
  const M = book.mark, now = hunterMark(save, here);
  // deaths (lastDeath says where and how)
  if (now.deaths > M.deaths) { const d = save.lastDeath, n = now.deaths - M.deaths, where = plain(d) ? d.label || `${d.rx}, ${d.ry}` : "";
    const m = recordMoment(save, "death", `You fell${d?.cause ? ` (${d.cause})` : ""}${where ? ` at ${where}` : ""}${n > 1 ? `, ${n} times` : ""}; I held on`, plain(d) && Number.isInteger(d.rx) ? { ...at, rx: d.rx, ry: d.ry } : at); if (m) out.push(m); }
  // world beasts
  for (const id of Object.keys(now.slain)) {
    const a = M.slain[id] || 0, b = now.slain[id]; if (b > a) put("beast", a === 0 ? `Our first kill of ${beastName(id)}` : `We slew ${beastName(id)}${b - a > 1 ? ` (${b - a} times)` : ""}; ${b} in all`, a === 0 ? KINDS.beast.first : KINDS.beast.w);
    const e = M.escaped[id] || 0, f = now.escaped[id] || 0; if (f > e) put("escaped", `${cap1(beastName(id))} got away from us`);
  }
  // crossings, the Deep, notable places
  if (now.cleared > M.cleared) put("clear", `We cleared ${here.place || "a crossing"}${now.cleared - M.cleared > 1 ? ` and ${now.cleared - M.cleared - 1} more` : ""}`);
  if (now.deep > M.deep) { const D = KINDS.deep, first = M.deep === 0; if (first || Math.floor(now.deep / D.step) > Math.floor(M.deep / D.step)) put("deep", first ? `Our first floor of the Deep: ${now.deep}` : `Floor ${now.deep} of the Deep, our deepest yet`, first ? D.first : D.w); }
  for (const id of now.notable) if (!M.notable.includes(id)) put("notable", HUNTER_MOMENTS.notable.find((n) => n.id === id).text);
  // finds, quests, threads
  if (now.relics > M.relics) put("find", now.relics - M.relics > 1 ? `We opened ${now.relics - M.relics} relic finds` : "We opened a relic find together");
  for (const id of now.quests) if (!M.quests.includes(id)) put("quest", `We finished the quest "${QUESTS[id]?.title || id}"`);
  for (const id of now.threads) if (!M.threads.includes(id)) put("thread", `We read the last of ${THREADS[id]?.title || id}`);
  // a new kind of country
  const types = [...M.types]; if (here.type && !types.includes(here.type)) { types.push(here.type); put("region", `First steps into ${here.typeName || here.type}${here.region && here.region !== here.typeName ? `: ${here.region}` : ""}`); }
  // levels (one moment for the highest milestone crossed)
  if (now.level > M.level) { const L = KINDS.level; let best = 0; for (let v = M.level + 1; v <= now.level; v++) if (v % L.every === 0) best = v; if (best) put("level", `You reached level ${best}`, best % L.bigEvery === 0 ? L.big : L.w); }
  book.mark = { ...M, ...now, types: types.slice(-HUNTER_MOMENTS.markLists), quests: [...new Set([...M.quests, ...now.quests])].slice(-HUNTER_MOMENTS.markLists), threads: [...new Set([...M.threads, ...now.threads])].slice(-HUNTER_MOMENTS.markLists), notable: [...new Set([...M.notable, ...now.notable])].slice(-HUNTER_MOMENTS.markLists), closeAt: M.closeAt, deathAt: book.mark.deathAt };
  return out;
}

// ---------------------------------------------------------------- where the Wayfarer is: the region (read from the current Atlas key only)
// `kinds`: the region kinds' words (game.ts REGION_BANNER.kinds, passed by main.ts).
export function hunterHere(game, kinds = {}) {
  const save = game.save, rx = game.rx, ry = game.ry, seen = save.atlas?.[`${rx},${ry}`], v = seen ? seen.landscapeVersion || 0 : LANDSCAPE_VERSION;
  const place = game.area !== "overworld" ? String(game.map?.name || "") : "";
  const label = (type) => kinds[type] || REGION_GROUNDS[type]?.name || cap1(String(type || "wild"));
  let id, region, type;
  if (Math.hypot(rx + .5, ry + .5) < REGIONS.heartland) { id = "heartland"; type = "heartland"; region = "the lands round Ember Refuge"; }
  else if (v >= 4) { const r = sectionRegion(save.seed, rx, ry, v); id = `r:${r.id}`; type = r.type; region = regionName(save.seed, r); }
  else { type = seen?.landscape || "wild"; id = `old:${type}`; region = label(type); }
  return { t: Math.max(0, Number(save.playSeconds) || 0), rx, ry, id, region, type, typeName: type === "heartland" ? "the Refuge lands" : label(type), place, area: game.area };
}

// ---------------------------------------------------------------- the region tracker (plugin-side, not saved)
export const HUNTER_TRACK = Object.freeze({ itinerary: 8 });
export const hunterTrack = { began: null, id: "", region: "", type: "", typeName: "", enteredAt: 0, sectionsAt: 0, fromStart: true, itinerary: [], newRegion: false };
const exploredCount = (save) => { let n = 0; if (plain(save.explored)) for (const _ in save.explored) n++; return n; };
export function trackRegion(T, here, explored) {
  if (T.began === null) { Object.assign(T, { began: here.t, id: here.id, region: here.region, type: here.type, typeName: here.typeName, enteredAt: here.t, sectionsAt: explored, fromStart: true, newRegion: false }); return T; }
  if (here.id !== T.id) {
    T.itinerary.push({ name: T.region, typeName: T.typeName, seconds: Math.max(0, here.t - T.enteredAt), partial: T.fromStart });
    if (T.itinerary.length > HUNTER_TRACK.itinerary) T.itinerary.shift();
    T.newRegion = !T.itinerary.some((q) => q.name === here.region);
    Object.assign(T, { id: here.id, region: here.region, type: here.type, typeName: here.typeName, enteredAt: here.t, sectionsAt: explored, fromStart: false });
  }
  return T;
}
export function trackView(T, now, explored) {
  return { region: T.region, type: T.type, typeName: T.typeName, regionSeconds: Math.max(0, now - T.enteredAt), fromStart: T.fromStart, regionNewSections: Math.max(0, explored - T.sectionsAt),
    sessionSeconds: T.began === null ? 0 : Math.max(0, now - T.began), newRegion: T.newRegion, itinerary: T.itinerary };
}

// ---------------------------------------------------------------- once a frame (main.ts)
const CLOSE = { low: false, deaths: 0 };
let polledAt = -1e12;
export function watchHunter(game, now, kinds) {
  const save = game?.save; if (save?.relicHunt?.spider?.owned !== true || !game.player) return;
  if (closeCallStep(CLOSE, game.player.hp, save.maxHp || game.player.maxHp, save.worldFlags?.deaths | 0)) { const here = hunterHere(game, kinds); recordMoment(save, "closeCall", `A close call${here.place ? ` in ${here.place}` : ""}: you were nearly gone, and came back`, here); }
  if (now - polledAt < HUNTER_MOMENTS.poll * 1000) return; polledAt = now;
  const here = hunterHere(game, kinds); trackRegion(hunterTrack, here, exploredCount(save)); momentsPoll(save, here);
}

// The memory now, as the Companion page shows it. "Since we last spoke" is measured from the last time it was shown (phase 1 has no
// conversations yet).
let lastFacts = null;
export function spiderMemoryNow(game, kinds) {
  const save = game.save, here = hunterHere(game, kinds), explored = exploredCount(save);
  if (save?.relicHunt?.spider?.owned === true) trackRegion(hunterTrack, here, explored);
  const live = { area: game.area, rx: game.rx, ry: game.ry, place: here.place, hp: game.player?.hp, maxHp: save.maxHp || game.player?.maxHp };
  const m = buildSpiderMemory(save, live, trackView(hunterTrack, here.t, explored), lastFacts); if (m.facts.owned) lastFacts = m.facts; return m;
}

// ---------------------------------------------------------------- the pages (DOM; built on demand, never every frame)
const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const hoursText = (t) => { const m = Math.floor(t / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
// Options → Companion: the friendship level, "Show what the spider knows", Talk, the voice (hunter-voice.ts) and (phase 2,
// hunter-link.ts) the key and the connection test.
export function companionRows(game, kinds) {
  const save = game.save, rows = [], owned = save?.relicHunt?.spider?.owned === true;
  const row = (title, note, ...controls) => { const r = el("div", "setting-row"), s = el("span"); s.append(el("strong", "", title)); if (note) { s.append(el("br"), el("small", "", note)); } r.append(s, ...controls); return r; };
  if (!owned) { rows.push(row("The brass spider", "Nothing here yet. The spider has not joined you; what it knows and what you share will gather here once it rides with you.")); return rows; }
  const book = hunterBook(save), b = bondOf(book, Number(save.playSeconds) || 0, 0);
  rows.push(row(`Friendship: ${b.name}`, `Level ${b.level} · ${b.points} points${b.next !== null ? ` (next at ${b.next})` : ""} · from ${book.list.length} shared moments and the hours together. Talking with it will count too, once it can talk.`));
  const pre = el("pre", "hunter-memory"); pre.hidden = true; pre.style.whiteSpace = "pre-wrap";
  const show = el("button", "", "Show what the spider knows"); show.type = "button";
  show.onclick = () => { if (!pre.hidden) { pre.hidden = true; show.textContent = "Show what the spider knows"; return; } const m = spiderMemoryNow(game, kinds); pre.textContent = m.text; pre.hidden = false; show.textContent = `Hide (${moodInfo(m.facts.mood).label.toLowerCase()} · ${new TextEncoder().encode(m.text).length} bytes)`; };
  rows.push(row("What the spider knows", `Read only. What it would bring to a conversation: where you are, where you are heading, what you have shared. Lore pack ${LORE_PACK_VERSION}.`, show), pre);
  rows.push(row("Talk", "Ask the spider what something does, whether two things work together, about your build, quests or lore. It answers from memory, free and offline; for the rest it can consult the star charts (your key, online).", talkButton(game, kinds)));
  rows.push(...voiceRows(row)); // the voice, shown once the spider is owned; no key needed
  rows.push(...talkLinkRows(row)); // shown only once the spider is owned
  return rows;
}
// The Talk button (Options → Companion and the Pack's spider row): opens the chat whenever the spider is owned, key or no key,
// online or offline (phase 3; Tim, 2026-12-12). The memory is built when the star charts are consulted, not before.
// Hold Pack to talk (Tim, 2026-12-12: "couldn't find the chat"): once the spider is owned, holding the HUD's Pack button (or its key,
// I) for `ms` opens the Talk panel; a release sooner opens the Pack, on the release (input.ts holdOrTap). `slop`: CSS px past the
// button's edge a finger may drift before the press is cancelled; `buzzMs`: the light haptic when the hold is made (where the
// device has one; none in Safe Mode). With no spider the Pack opens on the press, as before.
export const PACK_HOLD = Object.freeze({ ms: 450, slop: 10, buzzMs: 12 });
export const packHoldActive = (save, paused) => save?.relicHunt?.spider?.owned === true && !paused;
// (2026-12-23) `act`: the hunt, asked in the chat (relic-hunter-run.ts relicTalk). The conversation is the long-running one (hunter-chat.ts CONVO, the log).
export const talkContext = (game, kinds) => ({ save: game.save, memory: () => spiderMemoryNow(game, kinds), act: (q) => relicTalk(game, q) });
export function openTalk(game, kinds) { return openHunterChat(talkContext(game, kinds)); }
export function talkButton(game, kinds) { const b = el("button", "", "Talk"); b.type = "button"; b.onclick = () => openTalk(game, kinds); return b; }
// The Pack's shared-moments row (beside the Relic Hunter's): the book, newest first, opened on demand. `talk`: { game, kinds } adds
// the Talk button.
export function momentsRow(save, talk = null) {
  const book = hunterBook(save), r = el("div", "item consumable stable hunter-moments"), d = el("details"), s = el("summary", "", `Shared moments · ${book?.list.length || 0}`);
  r.append(el("strong", "", "The spider's book"), el("p", "", "What you and the spider have been through together. Old moments roll off; the great ones are kept."));
  if (talk?.game) r.append(talkButton(talk.game, talk.kinds));
  d.append(s); d.addEventListener("toggle", () => { if (!d.open || d.dataset.built) return; d.dataset.built = "1"; const ul = el("ul", "hunter-moment-list");
    for (let i = (book?.list.length || 0) - 1; i >= 0; i--) { const m = book.list[i]; ul.append(el("li", m.w >= HUNTER_MOMENTS.landmark ? "landmark" : "", `${hoursText(m.t)} · ${m.region ? `${m.region} · ` : ""}${m.text}`)); }
    if (!ul.childElementCount) ul.append(el("li", "", "Nothing yet.")); d.append(ul); });
  r.append(d); return r;
}
