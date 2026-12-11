// Relic Hunter "Talk", phase 1 (docs/hunter-talk-design.md; Tim, 2026-12-11): the mood table, the friendship level, the cost formula
// and caps, the persona and lore pack (no section 1 secrets, the bible's hash, a byte-stable glossary), the module list, and that the
// Proving Ground never imports the plugin.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { HUNTER_TALK, MOOD_IDS, moodOf, talkCost, capCheck, bondOf } from "../src/hunter-talk.ts";
import { PERSONA, LORE_PACK, LORE_PACK_VERSION, LORE_BIBLE_HASH, HUNTER_GLOSSARY, buildGlossary } from "../src/hunter-lore.ts";
import { hashSeed } from "../src/random.ts";

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const base = { deaths: 3, hpShare: .8, slain: 2, cleared: 5, questsDone: 0, level: 9, regionSeconds: 600, regionNewSections: 4, sessionSeconds: 1200, deepFloor: 0, newRegion: false, lead: false, hunt: false };

test("the mood table, in order", () => {
  assert.deepEqual(MOOD_IDS, ["shaken", "proud", "restless", "weary", "curious", "content"]);
  const M = HUNTER_TALK.mood;
  assert.equal(moodOf(base, null), "content");
  assert.equal(moodOf(base, base), "content");
  assert.equal(moodOf({ ...base, deaths: 4 }, base), "shaken");
  assert.equal(moodOf({ ...base, hpShare: M.shakenHp - .01 }, null), "shaken");
  assert.equal(moodOf({ ...base, deaths: 4, slain: 3 }, base), "shaken", "a fall outweighs a win");
  for (const k of ["slain", "cleared", "questsDone", "level"]) assert.equal(moodOf({ ...base, [k]: base[k] + 1 }, base), "proud", k);
  assert.equal(moodOf({ ...base, slain: 9 }, null), "content", "pride needs a last time to compare with");
  assert.equal(moodOf({ ...base, regionSeconds: M.restlessSeconds + 1, regionNewSections: M.restlessSections - 1 }, base), "restless");
  assert.equal(moodOf({ ...base, regionSeconds: M.restlessSeconds + 1, regionNewSections: M.restlessSections }, base), "content");
  assert.equal(moodOf({ ...base, sessionSeconds: M.wearySession + 1 }, base), "weary");
  assert.equal(moodOf({ ...base, deepFloor: M.wearyDeep }, base), "weary");
  for (const k of ["newRegion", "lead", "hunt"]) assert.equal(moodOf({ ...base, [k]: true }, base), "curious", k);
  assert.equal(moodOf({}, null), "content");
});

test("the friendship level from shared moments and hours together (conversations count 0 for now)", () => {
  const B = HUNTER_TALK.bond;
  assert.deepEqual(bondOf(null, 0), { level: 1, name: B.levels[0].name, points: 0, next: B.levels[1].at });
  const book = { since: 0, list: [{ w: 10 }, { w: 4 }, { w: 2 }] };
  assert.equal(bondOf(book, 0).points, 16);
  assert.equal(bondOf(book, 7 * 3600).points, 16 + 7 * B.hour);
  assert.equal(bondOf(book, 7 * 3600, 50).points, 16 + 7 * B.hour, "talks weigh nothing in phase 1");
  const top = bondOf({ since: 0, list: Array.from({ length: 300 }, () => ({ w: 10 })) }, 1e7);
  assert.equal(top.level, B.levels.length); assert.equal(top.next, null);
  for (let i = 1; i < B.levels.length; i++) assert.ok(B.levels[i].at > B.levels[i - 1].at);
  assert.equal(bondOf({ since: null, list: [] }, 1e6).points, 0, "no hours before it woke");
});

test("the cost formula and the caps", () => {
  const O = HUNTER_TALK.models["claude-opus-5-5"], H = HUNTER_TALK.models["claude-haiku-5-5"];
  assert.equal(HUNTER_TALK.defaultModel, "claude-opus-5-5"); assert.equal(HUNTER_TALK.altModel, "claude-haiku-5-5"); assert.equal(HUNTER_TALK.api.version, "2026-10-21");
  assert.deepEqual([O.input, O.output, O.cacheWrite, O.cacheRead], [4, 20, 5, .2]);
  assert.deepEqual([H.input, H.output, H.cacheWrite, H.cacheRead], [.1, .5, null, null]);
  const c = talkCost("claude-opus-5-5", { input_tokens: 1e6, output_tokens: 1e6, cache_creation_input_tokens: 1e6, cache_read_input_tokens: 1e6 });
  assert.ok(Math.abs(c.usd - 29.2) < 1e-9); assert.equal(c.estimate, false);
  const typical = talkCost("claude-opus-5-5", { input_tokens: 800, output_tokens: 150, cache_read_input_tokens: 4000 });
  assert.ok(Math.abs(typical.usd - (800 * 4 + 150 * 20 + 4000 * .2) / 1e6) < 1e-12);
  const h = talkCost("claude-haiku-5-5", { input_tokens: 1000, cache_read_input_tokens: 1000 });
  assert.ok(Math.abs(h.usd - 2000 * .1 / 1e6) < 1e-12); assert.equal(h.estimate, true, "a cache rate not yet known is an estimate");
  assert.equal(talkCost("unknown-model", { input_tokens: 1e6 }).model, "claude-opus-5-5");
  assert.deepEqual(HUNTER_TALK.caps, { messagesPerDay: 40, usdPerDay: .5, usdPerMonth: 10 });
  assert.equal(capCheck({}).ok, true);
  assert.equal(capCheck({ messagesToday: 40 }).reason, "messages");
  assert.equal(capCheck({ usdToday: .5 }).reason, "day");
  assert.equal(capCheck({ usdMonth: 10 }).reason, "month");
});

test("the persona and the lore pack: the right size, the right voice, none of the bible's section 1 secrets", () => {
  const words = LORE_PACK.split(/\s+/).length;
  assert.ok(words >= 1700 && words <= 2700, `${words} words (about 2.5 to 3.5 thousand tokens)`);
  assert.match(PERSONA, /brass/); assert.match(PERSONA, /one to four sentences/); assert.match(PERSONA, /never a list/); assert.match(PERSONA, /cannot change the world/);
  assert.match(PERSONA, /only the mood you are given/); assert.match(PERSONA, /never say what lies ahead/);
  const secrets = [/coextensive/i, /\bunread\b/i, /silver key/i, /render/i, /viewport/i, /jacked in/i, /densit/i, /torn out/i, /all (of )?reality/i, /other realit/i,
    /\bmembrane\b/i, /the corridor (fears|is afraid)/i, /begun to read/i, /called out for a reader/i, /what answered/i, /the watcher is/i, /last place that remembered/i, /being read/i];
  for (const text of [PERSONA, LORE_PACK]) for (const re of secrets) assert.doesNotMatch(text, re);
  assert.ok(Number.isInteger(LORE_PACK_VERSION) && LORE_PACK_VERSION >= 1);
});

test("the lore pack was checked against the narrative bible as it stands", () => {
  assert.equal(hashSeed(src("docs/narrative-bible.md")), LORE_BIBLE_HASH,
    "docs/narrative-bible.md changed: review src/hunter-lore.ts LORE_PACK against it (never stating section 1), bump LORE_PACK_VERSION and set LORE_BIBLE_HASH");
});

test("the glossary is generated, sorted and byte-stable", () => {
  assert.equal(buildGlossary(), HUNTER_GLOSSARY);
  assert.match(HUNTER_GLOSSARY, /The Void Walker/); assert.match(HUNTER_GLOSSARY, /The Lamplighter's Round/); assert.match(HUNTER_GLOSSARY, /frost: Frostlands/);
  for (const line of HUNTER_GLOSSARY.split("\n")) { const items = line.replace(/^[^:]+: /, "").replace(/\.$/, "").split(/; |, /); assert.deepEqual([...items].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), items, line.slice(0, 30)); }
});

test("the plugin's modules are built and precached, and the Proving Ground never imports them", () => {
  const mods = ["hunter-moments", "hunter-talk", "hunter-memory", "hunter-lore", "hunter-watch"];
  const build = src("scripts/build.mjs"), sw = src("sw.js"), pg = src("proving-ground/sw.js");
  for (const m of mods) {
    assert.ok(build.includes(`'${m}'`), `${m} in build.mjs`);
    assert.match(sw, new RegExp(`"\\./src/${m}\\.js\\?v=\\d+"`), `${m} in sw.js`);
    assert.match(pg, new RegExp(`"\\.\\./src/${m}\\.js\\?v=\\d+"`), `${m} in proving-ground/sw.js`);
  }
  // no proving-ground*.ts imports a hunter module, and nothing it reaches imports the talk plugin (only the save's book, through types.ts)
  const files = readdirSync(new URL("../src/", import.meta.url)).filter((f) => /^proving-ground.*\.ts$/.test(f));
  assert.ok(files.length >= 3);
  const importsOf = (f) => { const s = src(`src/${f}`); return [...s.matchAll(/(?:import|export)\s*(?:[^"';]*?from\s*)?["']\.\/([\w.-]+\.ts)["']/g), ...s.matchAll(/import\(\s*["']\.\/([\w.-]+\.ts)["']\s*\)/g)].map((m) => m[1]); };
  for (const f of files) for (const i of importsOf(f)) assert.ok(!i.startsWith("hunter-"), `${f} imports ${i}`);
  const seen = new Set(), walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const i of importsOf(f)) walk(i); };
  for (const f of files) walk(f);
  for (const m of ["hunter-talk", "hunter-memory", "hunter-lore", "hunter-watch", "main"]) assert.ok(!seen.has(`${m}.ts`), `the Proving Ground reaches ${m}.ts`);
});
