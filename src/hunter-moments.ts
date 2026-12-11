// The shared-moments book (Relic Hunter "Talk", phase 1; docs/hunter-talk-design.md; Tim, 2026-12-11): what the brass spider and the
// Wayfarer have been through together, kept in the save so it survives every reload. Recorded only while the spider is owned (its
// first moment is the day it woke); before that the book is empty. hunter-watch.ts notices the moments (a poll every few seconds over
// counters the game already keeps, and a cheap per-frame check for a close call); this module holds the table and the record.
//
// Save (additive at schema 14; ensureHunterMoments in freshSave and migrateSave after ensureRelicHunt; unknown fields kept):
//   save.relicHunt.moments = { v, since (play seconds when it woke, or null), list: [moment], mark (the counters as last seen, or
//                              null before it woke) }
//   moment = { k: kind, t: play seconds, rx, ry, region, text (at most HUNTER_MOMENTS.text chars), w: weight }
// The list holds at most HUNTER_MOMENTS.cap. When full the oldest ordinary moment rolls off; landmarks (w >= HUNTER_MOMENTS.landmark:
// the first kill of each world beast, the first time in the Deep, a quest or thread finished...) are kept, unless more than
// HUNTER_MOMENTS.landmarkMax of them stand, when the oldest landmark goes instead.
const f = Object.freeze;
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);

export const HUNTER_MOMENTS = f({
  v: 1,
  cap: 300, // moments kept
  landmarkMax: 150, // landmarks kept before the oldest of them may roll off too
  landmark: 8, // a moment of this weight or more is a landmark
  text: 100, // characters of a moment's text
  region: 60, // characters of its region's name
  poll: 10, // seconds between two looks at the counters (hunter-watch.ts)
  // The kinds. w: weight; first: the weight of the first of its sort (a beast's first kill, the first time in the Deep); debounce:
  // seconds of play before another of the kind is written; every: levels between two level moments; step: Deep floors between two.
  kinds: f({
    met: f({ w: 10 }),
    beast: f({ w: 4, first: 10 }),
    escaped: f({ w: 2 }),
    closeCall: f({ w: 3, debounce: 180, below: .1, recover: .4 }),
    death: f({ w: 2, debounce: 30 }),
    clear: f({ w: 2 }),
    deep: f({ w: 5, first: 10, step: 5 }),
    notable: f({ w: 9 }),
    find: f({ w: 5 }),
    region: f({ w: 6 }),
    quest: f({ w: 8 }),
    thread: f({ w: 9 }),
    level: f({ w: 3, every: 5, big: 9, bigEvery: 25 }),
  }),
  // Notable places, read as true flags along a path of the save (the Calcine: the White Mitre and the Crown).
  notable: f([
    f({ id: "mitre-entered", path: f(["calcine", "mitre", "entered"]), text: "We stood at the foot of the White Mitre" }),
    f({ id: "mitre-glazier", path: f(["calcine", "mitre", "generals", "glazier"]), text: "We felled the Mitre's Glazier" }),
    f({ id: "mitre-concord", path: f(["calcine", "mitre", "generals", "concord"]), text: "We felled the Mitre's Concord" }),
    f({ id: "mitre-ligature", path: f(["calcine", "mitre", "generals", "ligature"]), text: "We felled the Mitre's Ligature" }),
    f({ id: "mitre-stair", path: f(["calcine", "mitre", "stair"]), text: "We reached the Crown Stair above the Mitre" }),
    f({ id: "crown-felled", path: f(["calcine", "mitre", "crown", "felled"]), text: "The Queen fell in the Crown, and we were there" }),
  ]),
  markLists: 64, // ids kept in each of the mark's lists (quests, threads, notable, region kinds)
});
const KINDS = HUNTER_MOMENTS.kinds;
export const isLandmark = (m) => Number(m?.w) >= HUNTER_MOMENTS.landmark;

function normalMoment(m) {
  if (!plain(m) || typeof m.k !== "string" || !m.k || m.k.length > 24) return null;
  const t = Number(m.t), w = Number(m.w);
  if (!Number.isFinite(t) || t < 0 || !Number.isFinite(w)) return null;
  return { ...m, t, rx: Number.isInteger(m.rx) ? m.rx : 0, ry: Number.isInteger(m.ry) ? m.ry : 0, region: String(m.region ?? "").slice(0, HUNTER_MOMENTS.region), text: String(m.text ?? "").slice(0, HUNTER_MOMENTS.text), w: Math.max(0, Math.min(20, w)) };
}
const idList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x && x.length <= 120).slice(-HUNTER_MOMENTS.markLists) : []);
const countMap = (v) => { const o = {}; if (plain(v)) for (const k of Object.keys(v)) { const n = Number(v[k]); if (k.length <= 64 && Number.isFinite(n) && n >= 0) o[k] = Math.floor(n); } return o; };
const whole = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0; };
function normalMark(m) {
  if (!plain(m)) return null;
  return { ...m, deaths: whole(m.deaths), level: whole(m.level), cleared: whole(m.cleared), deep: whole(m.deep), relics: whole(m.relics),
    slain: countMap(m.slain), escaped: countMap(m.escaped), quests: idList(m.quests), threads: idList(m.threads), notable: idList(m.notable), types: idList(m.types),
    closeAt: Number.isFinite(Number(m.closeAt)) ? Number(m.closeAt) : -1e9, deathAt: Number.isFinite(Number(m.deathAt)) ? Number(m.deathAt) : -1e9 };
}
// Normalises the book (after ensureRelicHunt). Returns it.
export function ensureHunterMoments(save) {
  if (!save || typeof save !== "object" || !plain(save.relicHunt)) return null;
  const raw = plain(save.relicHunt.moments) ? save.relicHunt.moments : {};
  const list = (Array.isArray(raw.list) ? raw.list : []).map(normalMoment).filter(Boolean);
  const since = Number(raw.since);
  const book = { ...raw, v: HUNTER_MOMENTS.v, since: raw.since !== null && raw.since !== undefined && Number.isFinite(since) && since >= 0 ? since : null, list, mark: normalMark(raw.mark) };
  trimMoments(book.list);
  save.relicHunt.moments = book;
  return book;
}
export const hunterBook = (save) => (plain(save?.relicHunt?.moments) && Array.isArray(save.relicHunt.moments.list) ? save.relicHunt.moments : ensureHunterMoments(save));

// Rolls the list down to the cap in place (one splice a moment over).
export function trimMoments(list) {
  const H = HUNTER_MOMENTS;
  while (list.length > H.cap) {
    let marks = 0, ordinary = -1, oldestMark = -1;
    for (let i = 0; i < list.length; i++) { if (isLandmark(list[i])) { marks++; if (oldestMark < 0) oldestMark = i; } else if (ordinary < 0) ordinary = i; }
    list.splice(marks > H.landmarkMax || ordinary < 0 ? oldestMark : ordinary, 1);
  }
  return list;
}
// Writes one moment. `at`: { t, rx, ry, region }; `w` defaults to the kind's weight. Returns the moment, or null when the spider is
// not owned or the kind's debounce has not run out (`mark[k + "At"]`, kept on the mark for those kinds that have one).
export function recordMoment(save, k, text, at = {}, w = KINDS[k]?.w ?? 1) {
  if (save?.relicHunt?.spider?.owned !== true) return null;
  const book = hunterBook(save); if (!book) return null;
  const t = Math.max(0, Number(at.t ?? save.playSeconds) || 0), K = KINDS[k];
  if (K?.debounce && book.mark) { const key = `${k === "closeCall" ? "close" : k}At`; if (t - (Number(book.mark[key]) || -1e9) < K.debounce) return null; book.mark[key] = t; }
  const m = { k, t, rx: Number.isInteger(at.rx) ? at.rx : 0, ry: Number.isInteger(at.ry) ? at.ry : 0, region: String(at.region ?? "").slice(0, HUNTER_MOMENTS.region), text: String(text ?? "").slice(0, HUNTER_MOMENTS.text), w };
  book.list.push(m); trimMoments(book.list); return m;
}

// A close call: health fell below `below` of its most in a fight and came back above `recover` with no death between. Called each
// frame with plain numbers (nothing allocated, nothing scanned); `state` is the caller's own { low, deaths } (hunter-watch.ts).
// Returns true when a close call has just been survived (the caller writes the moment).
export function closeCallStep(state, hp, maxHp, deaths) {
  const K = KINDS.closeCall; if (!(maxHp > 0)) return false;
  const share = hp / maxHp;
  if (!state.low) { if (hp > 0 && share < K.below) { state.low = true; state.deaths = deaths; } return false; }
  if (deaths !== state.deaths || hp <= 0) { state.low = false; return false; } // fell: a death, not a close call
  if (share >= K.recover) { state.low = false; return true; }
  return false;
}
