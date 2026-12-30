// What the brass spider knows (Relic Hunter "Talk", phase 1; docs/hunter-talk-design.md; Tim, 2026-12-11). One pure function,
// buildSpiderMemory(save, live, track, prev) -> { text, facts, hash }: short labelled lines about where you are, where you are going,
// what you have done and been through together, read from the save, from `live` (the moment's own state, which the game holds and the
// save does not: health, the area's name) and from `track` (hunter-watch.ts: time in this region and the recent itinerary; not
// saved). `prev` is the facts as they stood when you last spoke (null: never), for "since we last spoke" and the mood.
//
// Rules (tests/hunter-memory.test.ts proves them):
//   - deterministic: no clock, no randomness; objects are read in sorted key order;
//   - bounded: the text is at most HUNTER_MEMORY.maxBytes (UTF-8); lines past it are left off, least needed first;
//   - narrow: it never reads save.session.areas, save.digging, save.codex or save.atlas (not even one key: `live` and `track` carry
//     the region), and never the journal beyond its last few entries;
//   - inactive until the spider is owned: before that the text is empty and the facts say so.
import { hashSeed } from "./random.js?v=r1538-5658822c326e";
import { WORLD_BEASTS } from "./world-beasts.js?v=r1538-5658822c326e";
import { QUESTS } from "./quests.js?v=r1538-5658822c326e";
import { THREADS } from "./threads.js?v=r1538-5658822c326e";
import { REFUGE_NPCS, WAYSTATION_NPCS } from "./types.js?v=r1538-5658822c326e";
import { RELIC_HUNTER, hunterLevel, relicLeadLive, leadHidden } from "./relic-hunter.js?v=r1538-5658822c326e";
import { HUNTER_MOMENTS, isLandmark } from "./hunter-moments.js?v=r1538-5658822c326e";
import { moodOf, moodInfo, bondOf } from "./hunter-talk.js?v=r1538-5658822c326e";

const f = Object.freeze;
export const HUNTER_MEMORY = f({
  v: 1,
  maxBytes: 8192,
  journal: 8, // last Journal entries
  journalChars: 160,
  moments: f({ recent: 6, landmarks: 6 }),
  itinerary: 6,
  beasts: 24, // world beasts listed at most
  quests: 8,
  threads: 12,
  people: 8,
  line: 600, // characters of any one line
});
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const whole = (v) => Math.max(0, Math.floor(num(v)));
const keys = (o) => (plain(o) ? Object.keys(o).sort() : []);
const hm = (s) => { const m = Math.max(0, Math.floor(num(s) / 60)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
const clip = (s, n) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const PEOPLE = f(Object.fromEntries([...REFUGE_NPCS, ...WAYSTATION_NPCS].map((n) => [n.id, `${n.name} (${n.role})`])));

// The counts the facts keep (and the mood, and "since we last spoke", compare).
function counts(save) {
  let slain = 0, escaped = 0; const wb = plain(save.worldBeasts) ? save.worldBeasts : {};
  for (const id of keys(wb)) { slain += whole(wb[id]?.slain); escaped += whole(wb[id]?.escaped); }
  const qb = save.questingBeast; if (plain(qb)) { slain += whole(qb.slain); escaped += whole(qb.escaped); }
  let cleared = 0; const dg = save.consequences?.dungeons; if (plain(dg)) for (const id in dg) { const d = dg[id]; if (d?.resolved || d?.guardianDefeated) cleared++; } // as persistence.ts journeyStats counts them
  let questsDone = 0; const open = save.quests?.open; if (plain(open)) for (const id in open) if (open[id]?.state === "done") questsDone++;
  let threadsDone = 0; const th = save.lore?.threads; if (plain(th)) for (const id in th) if (THREADS[id] && Array.isArray(th[id]) && th[id].length >= THREADS[id].pieces.length) threadsDone++;
  let explored = 0; if (plain(save.explored)) for (const _ in save.explored) explored++;
  return { slain, escaped, cleared, questsDone, threadsDone, explored };
}
function deepFloorNow(save, live) {
  if (Number.isFinite(live?.deepFloor)) return live.deepFloor;
  const id = String(save.session?.activeDungeonId || ""); if (save.session?.area !== "dungeon" || !id.startsWith("the-deep:")) return 0;
  const rest = id.split(":").slice(2).join(":"), s = save.theDeep?.shafts?.[rest]; return whole(s?.floor);
}
function headingLines(save) {
  const out = [], g = plain(save.guidance) ? save.guidance : {};
  const fo = g.follow;
  if (plain(fo)) {
    const qid = typeof fo.id === "string" && fo.id.startsWith("progress:") ? fo.id.slice(9) : null;
    const r = Array.isArray(save.leads?.rumours) ? save.leads.rumours.find((q) => q?.id === fo.id) : null;
    if (qid && QUESTS[qid]) out.push(`following the quest "${QUESTS[qid].title}"`);
    else if (r) out.push(`following a lead: ${clip(r.name || r.text, 80)}${Number.isInteger(r.rx) ? ` (${r.rx}, ${r.ry})` : ""}`);
    else out.push(`following a ${String(fo.kind || "lead")} on the compass`);
  }
  if (typeof g.pick === "string") out.push(g.pick.startsWith("seed-hunt:") ? "the compass set on a seed hunt" : `the compass set on section ${g.pick.replace(",", ", ")}`);
  if (plain(g.pin)) out.push(`a pin on the Atlas${Number.isInteger(g.pin.rx) ? ` at ${g.pin.rx}, ${g.pin.ry}` : ""}`);
  const w = save.manualWaypoint; if (plain(w) && w.label) out.push(`waypoint: ${clip(w.label, 60)}`);
  const lock = save.relicHunt?.spider?.lock; if (plain(lock)) out.push(`my hunt: ${clip(lock.name, 60)}`);
  return out;
}
function liveLead(save) {
  const list = Array.isArray(save.leads?.rumours) ? save.leads.rumours : [];
  for (const r of list) if (r?.kind === "relic" && relicLeadLive(save, r) && !leadHidden(save, r)) return r; // (2026-12-27) LEAD_VIEW: a hidden lead is not spoken of
  return null;
}

// The facts: plain numbers and short strings, the same for the same inputs. `owned` false: the spider has not woken.
export function spiderFacts(save, live = {}, track = {}) {
  const owned = save?.relicHunt?.spider?.owned === true;
  if (!owned) return { owned: false };
  const c = counts(save), hp = num(live.hp, num(save.hp)), maxHp = num(live.maxHp, num(save.maxHp)), book = save.relicHunt.moments;
  const list = Array.isArray(book?.list) ? book.list : [];
  return {
    owned: true, playSeconds: Math.floor(num(save.playSeconds)), level: whole(save.level), deaths: whole(save.worldFlags?.deaths),
    hpShare: maxHp > 0 ? Math.round(Math.max(0, hp) / maxHp * 1000) / 1000 : 1, ...c, deepRecord: whole(save.theDeep?.record),
    deepFloor: deepFloorNow(save, live), region: String(track.region || live.region || ""), regionType: String(track.type || live.type || ""),
    regionSeconds: Math.floor(num(track.regionSeconds)), regionNewSections: whole(track.regionNewSections), sessionSeconds: Math.floor(num(track.sessionSeconds)),
    newRegion: !!track.newRegion, lead: !!liveLead(save), hunt: !!save.relicHunt.spider.lock,
    moments: list.length, lastMoment: list.length ? num(list[list.length - 1].t) : -1,
  };
}

// The memory. `live`: { area, rx, ry, place (the area's name), hp, maxHp, deepFloor? }. `track`: { region, type, typeName,
// regionSeconds, fromStart (true: the region has held since the tracker began), regionNewSections, sessionSeconds, newRegion,
// itinerary: [{ name, typeName, seconds }] (oldest first) }.
export function buildSpiderMemory(save, live = {}, track = {}, prev = null) {
  const facts = spiderFacts(save, live, track);
  if (!facts.owned) return { text: "", facts, hash: hashSeed("").toString(16) };
  const L = HUNTER_MEMORY, S = [], add = (label, body) => { if (body !== "" && body != null) S.push(`${label}: ${clip(body, L.line)}`); };
  const rx = Number.isInteger(live.rx) ? live.rx : whole(save.session?.rx), ry = Number.isInteger(live.ry) ? live.ry : whole(save.session?.ry);
  const area = live.area || save.session?.area || "overworld";
  // place
  const where = area === "dungeon" ? `below ground${live.place ? ` in ${live.place}` : ""}${facts.deepFloor ? `, on floor ${facts.deepFloor} of the Deep` : ""}` : live.place ? `in ${live.place}` : "in the open";
  add("Place", `${where}; section ${rx}, ${ry}; ${track.region ? `${track.region}${track.typeName && track.typeName.toLowerCase() !== track.region.toLowerCase() ? ` (${track.typeName})` : ""}` : "country unnamed"}; about ${Math.round(Math.hypot(rx, ry))} sections from Ember Refuge`);
  // time and itinerary
  add("Time here", track.region ? `${hm(track.regionSeconds)} in ${track.region}${track.fromStart ? " (since I began paying attention)" : ""}; ${whole(track.regionNewSections)} new sections here` : "");
  const it = Array.isArray(track.itinerary) ? track.itinerary.slice(-L.itinerary) : [];
  add("Recent road", it.map((q) => `${q.name} (${hm(q.seconds)}${q.partial ? "+" : ""})`).join(" ← ") );
  // heading
  const head = headingLines(save);
  const qOpen = []; const open = save.quests?.open;
  for (const id of keys(open)) { const q = open[id], Q = QUESTS[id]; if (q?.state !== "open" || !Q) continue; const step = Q.steps.find((s) => !(s.key in (q.steps || {}))), place = (q.places || []).filter((p) => p?.step === step?.key).pop(); qOpen.push(`"${Q.title}"${step ? `: ${clip(step.text, 90)}` : ""}${place && Number.isInteger(place.rx) ? ` (at ${place.rx}, ${place.ry})` : ""}`); }
  add("Heading", [...head, ...qOpen.slice(0, 3).map((q) => `open quest ${q}`)].join("; ") || "nowhere in particular");
  // the Wayfarer
  const st = plain(save.stats) ? keys(save.stats).map((k) => `${k} ${whole(save.stats[k])}`).join(", ") : "";
  add("The Wayfarer", `level ${facts.level}; ${st}; health ${Math.round(facts.hpShare * 100)}%; ${(facts.playSeconds / 3600).toFixed(1)} hours walked; ${facts.explored} sections explored`);
  // deaths
  const d = save.lastDeath;
  add("Deaths", `${facts.deaths}${plain(d) && d.valid !== false ? `; last at ${clip(d.label || `${d.rx}, ${d.ry}`, 50)} ${d.cause || d.areaKind === "dungeon" ? ` (${[d.cause, d.areaKind === "dungeon" ? "below ground" : ""].filter(Boolean).join(", ")})` : ""}` : ""}`);
  // world beasts
  const wb = plain(save.worldBeasts) ? save.worldBeasts : {}, beasts = [];
  for (const id of keys(wb)) { const q = wb[id], B = WORLD_BEASTS[id]; if (!B || !plain(q)) continue; const s = whole(q.slain), e = whole(q.escaped), engaged = plain(q.active) && whole(q.active.tries) > 0; if (!s && !e && !engaged) continue;
    beasts.push(`${B.name.replace(/^The /, "")} ${s} slain${e ? `, ${e} got away` : ""}${engaged && Number.isInteger(q.active.rx) ? `, holds ${q.active.rx}, ${q.active.ry} now` : ""}`); }
  const qb = save.questingBeast; if (plain(qb) && (whole(qb.slain) || whole(qb.escaped))) beasts.push(`Questing Beast ${whole(qb.slain)} slain${whole(qb.escaped) ? `, ${whole(qb.escaped)} got away` : ""}`);
  add("World beasts", beasts.slice(0, L.beasts).join("; ") || "none met");
  // dungeons
  add("Crossings", `${facts.cleared} cleared${facts.deepRecord ? `; deepest floor of the Deep: ${facts.deepRecord}` : ""}`);
  // quests and threads
  const done = []; for (const id of keys(open)) if (open[id]?.state === "done" && QUESTS[id]) done.push(QUESTS[id].title);
  add("Quests", `${qOpen.length} open${qOpen.length ? ` (${qOpen.slice(0, L.quests).join("; ")})` : ""}; ${done.length} done${done.length ? ` (${done.slice(0, L.quests).join(", ")})` : ""}`);
  const th = save.lore?.threads, threads = [];
  for (const id of keys(th)) { const T = THREADS[id]; if (!T || !Array.isArray(th[id]) || !th[id].length) continue; const n = th[id].length, of = T.pieces.length; threads.push(`${T.title} ${n >= of ? "finished" : `${n} of ${of}`}`); }
  add("Threads", threads.slice(0, L.threads).join("; ") || "none begun");
  // people changed
  const npcs = save.consequences?.npcs, people = [];
  for (const id of keys(npcs)) { const n = npcs[id]; if (!plain(n) || (n.status === "alive" && (n.disposition ?? "neutral") === "neutral")) continue; people.push(`${PEOPLE[id] || id}: ${n.status || "?"}, ${n.disposition || "?"}`); }
  add("People", people.slice(0, L.people).join("; ") || "everyone at the Refuge and the waystations is well and at peace with you");
  // the spider
  const sp = save.relicHunt.spider, lead = liveLead(save), bond = bondOf(save.relicHunt.moments, facts.playSeconds, 0);
  add("Me", `${RELIC_HUNTER.name}, level ${hunterLevel(whole(sp.xp))}; ${whole(sp.xp)} xp; ${whole(sp.finds)} finds together; ${sp.out === false ? "resting in your pack" : "on your shoulder"}; ${lead ? `a relic lead stands: ${clip(lead.detail || lead.text || lead.name, 90)}` : "no relic lead"}; our bond: ${bond.name}`);
  // shared moments
  const list = Array.isArray(save.relicHunt.moments?.list) ? save.relicHunt.moments.list : [];
  const recent = list.slice(-L.moments.recent), marks = list.filter((m) => isLandmark(m) && !recent.includes(m)).sort((a, b) => b.w - a.w || a.t - b.t).slice(0, L.moments.landmarks);
  const shown = [...marks, ...recent].sort((a, b) => a.t - b.t);
  add("Shared moments", shown.map((m) => `[${(m.t / 3600).toFixed(1)} h] ${m.text}${m.region ? ` (${m.region})` : ""}`).join("; ") || "none yet");
  // since we last spoke
  if (!prev?.owned) add("Since we last spoke", "we have not spoken before");
  else {
    const ch = [], diff = (k, word) => { const n = num(facts[k]) - num(prev[k]); if (n > 0) ch.push(`${n} ${word}`); };
    diff("deaths", "deaths"); diff("slain", "world beasts slain"); diff("cleared", "crossings cleared"); diff("questsDone", "quests done"); diff("threadsDone", "threads finished"); diff("level", "levels"); diff("explored", "new sections");
    const since = list.filter((m) => m.t > num(prev.lastMoment, -1)).length; if (since) ch.push(`${since} new moments`);
    add("Since we last spoke", `${hm(facts.playSeconds - num(prev.playSeconds))} of play; ${ch.join(", ") || "nothing much"}`);
  }
  // mood
  const mood = moodOf(facts, prev), M = moodInfo(mood); facts.mood = mood;
  add("Mood", `${M.label.toLowerCase()}. ${M.hint}`);
  // the Journal, last of all (left off first if the text runs long)
  const j = Array.isArray(save.narrative?.journal) ? save.narrative.journal : [];
  const jl = j.slice(-L.journal).map((e) => `- ${clip(e?.title, 40)}: ${clip(e?.text, L.journalChars)}`);
  // assemble within the byte cap: every labelled line in order, then the Journal lines while they fit
  const enc = new TextEncoder(), out = []; let bytes = 0;
  const put = (line) => { const b = enc.encode(line).length + 1; if (bytes + b > L.maxBytes) return false; out.push(line); bytes += b; return true; };
  for (const line of S) if (!put(line)) break;
  if (jl.length && put("Journal (latest last):")) for (const line of jl) if (!put(line)) break;
  const text = out.join("\n");
  return { text, facts, hash: hashSeed(text).toString(16) };
}
