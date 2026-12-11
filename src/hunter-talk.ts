// Relic Hunter "Talk" (docs/hunter-talk-design.md; Tim, 2026-12-11): the brass spider as a companion you can talk to. Phase 1 is
// offline: this module holds the data tables and the pure rules every later phase reads (the moods, the model table and its prices,
// the daily and monthly caps, the cost formula, the friendship level). Nothing here touches the network, a key or the save.
const f = Object.freeze;

export const HUNTER_TALK = f({
  v: 1,
  // What the spider feels, picked by moodOf in this order (the first that holds). `hint`: how the mood colours its words; the persona
  // voices only the mood it is given.
  moods: f([
    f({ id: "shaken", label: "Shaken", hint: "It has just watched you fall, or you are badly hurt. Quiet, close, steadying." }),
    f({ id: "proud", label: "Proud", hint: "Something was won together since you last spoke. Warm, glad, a small celebration." }),
    f({ id: "restless", label: "Restless", hint: "You have lingered long in one country and seen little new. It ticks to be moving." }),
    f({ id: "weary", label: "Weary", hint: "A very long road today, or deep below. Slow words, a wish to rest." }),
    f({ id: "curious", label: "Curious", hint: "New ground, or a lead or a hunt in hand. Alert, its legs tapping." }),
    f({ id: "content", label: "Content", hint: "Nothing pressing. Easy company." }),
  ]),
  // The thresholds moodOf reads.
  mood: f({
    shakenHp: .25, // health share below which it is shaken
    restlessSeconds: 90 * 60, // play seconds in one region...
    restlessSections: 3, // ...with fewer than this many new sections explored there
    wearySession: 3 * 3600, // seconds in one sitting
    wearyDeep: 20, // a floor of the Deep this deep or deeper
  }),
  // Outings and tales (phase 7): the spider goes off alone and comes back with a tale. Off until then.
  outings: f({ enabled: false, everyMinutes: 45, perSession: 2, minDwellSeconds: 300, taleChars: 600 }),
  // The model table (phase 3). Prices in US dollars per million tokens; null is not yet known (priced at the input rate, see talkCost).
  api: f({ url: "https://api.anthropic.com/v1/messages", version: "2026-10-21", storageKey: "ic-hunter-talk-v1" }),
  defaultModel: "claude-opus-5-5",
  models: f({
    "claude-opus-5-5": f({ id: "claude-opus-5-5", name: "Claude Opus 5.5", input: 4, output: 20, cacheWrite: 5, cacheRead: .2 }), // cache write: 5-minute
    "claude-haiku-5-5": f({ id: "claude-haiku-5-5", name: "Claude Haiku 5.5", input: .1, output: .5, cacheWrite: null, cacheRead: null }), // cache rates TBD
  }),
  altModel: "claude-haiku-5-5",
  caps: f({ messagesPerDay: 40, usdPerDay: .5, usdPerMonth: 10 }),
  // The friendship (bond). Points: the weight of every shared moment kept, plus `hour` a play hour together (since it woke), plus
  // `talk` a conversation (0 in phase 1: there are none yet). `levels`: points needed, cumulative.
  bond: f({
    hour: 2, talk: 0, momentCap: 1200, hourCap: 1200,
    levels: f([
      f({ at: 0, name: "Wary" }),
      f({ at: 30, name: "Familiar" }),
      f({ at: 100, name: "Trusted" }),
      f({ at: 250, name: "Steadfast" }),
      f({ at: 500, name: "Kindred" }),
      f({ at: 900, name: "Inseparable" }),
    ]),
  }),
});
export const MOOD_IDS = f(HUNTER_TALK.moods.map((m) => m.id));
export const moodInfo = (id) => HUNTER_TALK.moods.find((m) => m.id === id) || HUNTER_TALK.moods[HUNTER_TALK.moods.length - 1];

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
// The mood from the memory's facts (hunter-memory.ts) and the facts as they stood when you last spoke (null: never).
export function moodOf(facts, prev = null) {
  const F = facts || {}, P = prev || null, M = HUNTER_TALK.mood;
  if ((P && num(F.deaths) > num(P.deaths)) || (Number.isFinite(F.hpShare) && F.hpShare < M.shakenHp)) return "shaken";
  if (P && (num(F.slain) > num(P.slain) || num(F.cleared) > num(P.cleared) || num(F.questsDone) > num(P.questsDone) || num(F.level) > num(P.level))) return "proud";
  if (num(F.regionSeconds) > M.restlessSeconds && num(F.regionNewSections) < M.restlessSections) return "restless";
  if (num(F.sessionSeconds) > M.wearySession || num(F.deepFloor) >= M.wearyDeep) return "weary";
  if (F.newRegion || F.lead || F.hunt) return "curious";
  return "content";
}

// The cost of one request in US dollars. `usage`: the API's usage counts { input_tokens, output_tokens,
// cache_creation_input_tokens, cache_read_input_tokens }. A rate not yet known (null) is priced at the model's input rate, and the
// answer says so (`estimate`).
export function talkCost(model, usage = {}) {
  const M = HUNTER_TALK.models[model] || HUNTER_TALK.models[HUNTER_TALK.defaultModel];
  const n = (k) => Math.max(0, num(usage[k]));
  const cw = M.cacheWrite ?? M.input, cr = M.cacheRead ?? M.input;
  const usd = (n("input_tokens") * M.input + n("output_tokens") * M.output + n("cache_creation_input_tokens") * cw + n("cache_read_input_tokens") * cr) / 1e6;
  const estimate = (M.cacheWrite == null && n("cache_creation_input_tokens") > 0) || (M.cacheRead == null && n("cache_read_input_tokens") > 0);
  return { usd, estimate, model: M.id };
}
// Whether one more message fits the caps. `spent`: { messagesToday, usdToday, usdMonth }.
export function capCheck(spent = {}) {
  const C = HUNTER_TALK.caps;
  if (num(spent.messagesToday) >= C.messagesPerDay) return { ok: false, reason: "messages" };
  if (num(spent.usdToday) >= C.usdPerDay) return { ok: false, reason: "day" };
  if (num(spent.usdMonth) >= C.usdPerMonth) return { ok: false, reason: "month" };
  return { ok: true, reason: null };
}

// The friendship level from the shared-moments book (hunter-moments.ts: { since, list }), the play seconds now and the
// conversations had. Returns { level (1-based), name, points, next (points for the next level, or null) }.
export function bondOf(book, playSeconds = 0, talks = 0) {
  const B = HUNTER_TALK.bond, list = Array.isArray(book?.list) ? book.list : [];
  let w = 0; for (const m of list) w += Math.max(0, num(m?.w));
  const since = Number.isFinite(book?.since) ? book.since : null;
  const hours = since === null ? 0 : Math.max(0, num(playSeconds) - since) / 3600;
  const points = Math.floor(Math.min(B.momentCap, w) + Math.min(B.hourCap, hours * B.hour) + Math.max(0, num(talks)) * B.talk);
  let i = 0; while (i + 1 < B.levels.length && points >= B.levels[i + 1].at) i++;
  return { level: i + 1, name: B.levels[i].name, points, next: B.levels[i + 1]?.at ?? null };
}
