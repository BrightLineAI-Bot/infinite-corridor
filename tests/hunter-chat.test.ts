// Relic Hunter "Talk", phase 3 (docs/hunter-talk-design.md; Tim, 2026-12-12): the chat with read-only game tools. No network: fetch
// is a stub that answers with a fake SSE stream. Proves the request shape (headers, cache_control, no thinking or sampling fields,
// the refusal fallback on Opus 5.5 only), the tool loop (assistant content appended unchanged, append-only history), the caps checked
// before every request (a send blocked mid-loop), refusal handling, the key kept out of the log, the log's bound, the Cripple Vortex ×
// Wellspring facts coming from lookup_rules (computed with the game's own code), the local answer layer (no fetch, no key, offline),
// and that no tool changes the save.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

let loadFetches = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = () => { loadFetches++; return Promise.reject(new Error("no network in tests")); };
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };

const C = await import("../src/hunter-chat.ts");
const R = await import("../src/hunter-rules.ts");
const L = await import("../src/hunter-link.ts");
const { HUNTER_TALK, talkCost } = await import("../src/hunter-talk.ts");
const { PERSONA } = await import("../src/hunter-lore.ts");
const { SPELLS } = await import("../src/items.ts");
const { FIELD } = await import("../src/lattice-fields.ts");
const { freshSave } = await import("../src/types.ts");
const fetchesAfterLoad = loadFetches;
globalThis.fetch = realFetch;

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const KEY = "sk-ant-api03-TESTKEYabcdefghijklmnopqrstuvwxyz0123456789-WXYZ";
const reset = () => { store.clear(); C.CONVO.now = C.newConversation(); };
const withKey = (model = "claude-opus-5-5") => { L.saveKey(KEY); L.setTalkModel(model); };

// A save that owns the spider, Cripple Vortex (Infinite III) and Wellspring Ground (the Lattice: Infinite III and a Listener felled),
// with an open quest, a thread half read, a creature met and the Listener away.
function richSave() {
  const s = freshSave(); s.seed = "TALK-CHAT-1";
  s.perception = { ...(s.perception || {}), aperture: 5000 };
  Object.assign(s.farArray, { listeners: 1, runs: 2, quiet: true, moves: true, relaysAt: 0, moveAt: 4 });
  s.relicHunt.spider.owned = true;
  s.lattice.passives = ["field:wellspring"];
  s.magicSkills.slots.b = "spell:cripple-vortex";
  s.quests.open["essence-walk"] = { state: "open", steps: {} };
  s.lore ||= {}; s.lore.threads = { ...(s.lore.threads || {}), lamplighter: ["d1", "d2"] };
  s.codex ||= {}; s.codex.creatures = { ...(s.codex.creatures || {}), lumenWraith: true };
  return s;
}

// ---------------------------------------------------------------- a fake SSE stream
const sse = (events) => events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
function streamed(text, status = 200) {
  const bytes = new TextEncoder().encode(text);
  const body = new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 37) c.enqueue(bytes.slice(i, i + 37)); c.close(); } }); // odd chunks: events split across reads
  return new Response(body, { status, headers: { "content-type": "text/event-stream" } });
}
const USAGE = { input_tokens: 900, output_tokens: 1, cache_creation_input_tokens: 4000, cache_read_input_tokens: 0 };
function reply(blocks, stop, usageOut = 60) {
  const ev = [{ type: "message_start", message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, usage: USAGE } }];
  blocks.forEach((b, i) => {
    if (b.type === "text") { ev.push({ type: "content_block_start", index: i, content_block: { type: "text", text: "" } }); for (const part of b.text.match(/.{1,9}/gs)) ev.push({ type: "content_block_delta", index: i, delta: { type: "text_delta", text: part } }); }
    else if (b.type === "thinking") { ev.push({ type: "content_block_start", index: i, content_block: { type: "thinking", thinking: "" } }); ev.push({ type: "content_block_delta", index: i, delta: { type: "thinking_delta", thinking: b.thinking } }); ev.push({ type: "content_block_delta", index: i, delta: { type: "signature_delta", signature: b.signature } }); }
    else if (b.type === "tool_use") { ev.push({ type: "content_block_start", index: i, content_block: { type: "tool_use", id: b.id, name: b.name, input: {} } }); const raw = b.raw ?? JSON.stringify(b.input); for (let k = 0; k < raw.length; k += 7) ev.push({ type: "content_block_delta", index: i, delta: { type: "input_json_delta", partial_json: raw.slice(k, k + 7) } }); }
    ev.push({ type: "content_block_stop", index: i });
  });
  ev.push({ type: "ping" }, { type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: usageOut } }, { type: "message_stop" });
  return sse(ev);
}
function fakeFetch(...texts) {
  const calls = []; let i = 0;
  const fn = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); const t = texts[Math.min(i++, texts.length - 1)]; return typeof t === "function" ? t(init) : streamed(t); };
  fn.calls = calls; return fn;
}
const THINK = { type: "thinking", thinking: "", signature: "sig-abc123" };
const CALL = { type: "tool_use", id: "toolu_1", name: "lookup_rules", input: { name: "Cripple Vortex", against: "Wellspring" } };

test("nothing fetches at load, and the modules are built and precached; the Proving Ground never reaches them", () => {
  assert.equal(fetchesAfterLoad, 0);
  const build = src("scripts/build.mjs"), sw = src("sw.js"), pg = src("proving-ground/sw.js");
  for (const m of ["hunter-rules", "hunter-chat"]) {
    assert.ok(build.includes(`'${m}'`), `${m} in build.mjs`);
    assert.match(sw, new RegExp(`"\\./src/${m}\\.js\\?v=\\d+"`)); assert.match(pg, new RegExp(`"\\.\\./src/${m}\\.js\\?v=\\d+"`));
  }
  for (const f of ["proving-ground.ts", "proving-ground-mobile.ts"]) { let s = ""; try { s = src(`src/${f}`); } catch { continue; } assert.ok(!/hunter-(chat|rules)/.test(s), f); }
});

test("the request: headers, cached system prompt, streaming, tools; Opus 5.5 has no thinking and the fallback, Haiku 5.5 neither", () => {
  const msgs = [{ role: "user", content: [{ type: "text", text: "hello" }] }];
  const o = C.buildChatRequest(KEY, "claude-opus-5-5", msgs), b = JSON.parse(o.init.body), h = o.init.headers;
  assert.equal(o.url, HUNTER_TALK.api.url); assert.equal(o.init.method, "POST");
  assert.equal(h["x-api-key"], KEY); assert.equal(h["anthropic-version"], HUNTER_TALK.api.version); assert.equal(h["anthropic-dangerous-direct-browser-access"], "true"); assert.equal(h["content-type"], "application/json");
  assert.equal(h["anthropic-beta"], "server-side-fallback-2026-07-01"); assert.equal(b.fallbacks, "default");
  assert.equal(b.model, "claude-opus-5-5"); assert.equal(b.stream, true); assert.deepEqual(b.output_config, { effort: "low" });
  for (const k of ["thinking", "temperature", "top_p", "top_k"]) assert.ok(!(k in b), `no ${k}`);
  assert.deepEqual(b.tool_choice, { type: "auto" }); assert.deepEqual(b.cache_control, { type: "ephemeral" });
  assert.equal(b.system[0].text, PERSONA); assert.deepEqual(b.system.at(-1).cache_control, { type: "ephemeral" });
  assert.equal(b.system.filter((x) => x.cache_control).length, 1);
  assert.deepEqual(b.tools.map((t) => t.name), ["lookup_rules", "my_build", "my_progress", "known_lore"]);
  for (const t of b.tools) assert.equal(t.eager_input_streaming, true, t.name);
  assert.deepEqual(b.messages, msgs);
  assert.equal(JSON.stringify(JSON.parse(C.buildChatRequest(KEY, "claude-opus-5-5", []).init.body).system), JSON.stringify(b.system), "the system prompt is the same bytes every time");
  const hk = C.buildChatRequest(KEY, "claude-haiku-5-5", msgs), hb = JSON.parse(hk.init.body);
  assert.equal(hb.model, "claude-haiku-5-5"); assert.ok(!("anthropic-beta" in hk.init.headers)); assert.ok(!("fallbacks" in hb)); assert.ok(!("thinking" in hb));
  assert.deepEqual(JSON.parse(C.buildChatRequest(KEY, "claude-opus-5-5", msgs, { last: true }).init.body).tool_choice, { type: "none" }, "the last round may not call tools; never a forced tool");
});

test("the tool loop appends the assistant content unchanged, answers with tool_result, and records each response's cost", async () => {
  reset(); withKey(); const save = richSave();
  const f = fakeFetch(reply([THINK, { type: "text", text: "Let me look." }, CALL], "tool_use"), reply([{ type: "text", text: "No: Cripple Vortex leaves no field." }], "end_turn"));
  const texts = [], out = await C.askStarCharts({ key: KEY, model: "claude-opus-5-5", question: "does Cripple Vortex trigger Wellspring?", memory: { text: "Place: here", hash: "h1" }, save, fetchImpl: f, onText: (t) => texts.push(t) });
  assert.equal(out.ok, true, out.message); assert.equal(out.text, "No: Cripple Vortex leaves no field."); assert.equal(out.rounds, 2); assert.equal(f.calls.length, 2);
  const [a, b] = f.calls.map((c) => c.body.messages);
  assert.deepEqual(b.slice(0, a.length), a, "append-only: the second request starts with the first's messages");
  assert.deepEqual(b[1], { role: "assistant", content: [THINK, { type: "text", text: "Let me look." }, CALL] }, "the assistant content as it came, thinking block and signature included");
  assert.equal(b[2].role, "user"); assert.equal(b[2].content.length, 1);
  const tr = b[2].content[0]; assert.equal(tr.type, "tool_result"); assert.equal(tr.tool_use_id, "toolu_1"); assert.ok(!tr.is_error);
  const res = JSON.parse(tr.content); assert.equal(res.pair.find((p) => p.b === "Wellspring Ground").verdict, "yes, with Aura Shards"); // 2026-12-12: Aura Shards (a Classic Lattice pick, in view) makes the aura count
  assert.match(a[0].content[0].text, /^<spider-memory>\nPlace: here/); assert.equal(a[0].content[1].text, "does Cripple Vortex trigger Wellspring?");
  assert.ok(texts.length > 1, "the reply streams in");
  const one = talkCost("claude-opus-5-5", { ...USAGE, output_tokens: 60 }).usd;
  assert.ok(Math.abs(out.usd - 2 * one) < 1e-12); assert.equal(L.spentNow(L.readLink()).messagesToday, 2, "each response counts against the caps");
  // the next question carries no memory when it has not changed
  const f2 = fakeFetch(reply([{ type: "text", text: "Yes." }], "end_turn"));
  await C.askStarCharts({ key: KEY, question: "and now?", memory: { text: "Place: here", hash: "h1" }, save, fetchImpl: f2 });
  const m2 = f2.calls[0].body.messages; assert.deepEqual(m2.slice(0, b.length + 1).slice(0, b.length), b); assert.equal(m2.at(-1).content.length, 1);
});

test("caps are checked before every request: a send blocked mid-loop rolls the question back", async () => {
  reset(); withKey();
  const day = new Date(2026, 11, 12, 10), rec = L.readLink(); rec.spend = { day: L.dayKey(day), month: L.monthKey(day), messages: HUNTER_TALK.caps.messagesPerDay - 1, usdDay: 0, usdMonth: 0, total: 0 }; L.writeLink(rec);
  const convo = C.newConversation(), f = fakeFetch(reply([CALL], "tool_use"), reply([{ type: "text", text: "never" }], "end_turn"));
  const out = await C.askStarCharts({ key: KEY, question: "does Cripple Vortex trigger Wellspring?", save: richSave(), fetchImpl: f, convo, now: day });
  assert.equal(out.ok, false); assert.equal(out.kind, "cap"); assert.equal(out.reason, "messages"); assert.match(out.message, /limit/);
  assert.equal(f.calls.length, 1, "the tool round's request was never sent"); assert.deepEqual(convo.history, [], "rolled back");
  assert.equal(L.spentNow(L.readLink(), day).messagesToday, HUNTER_TALK.caps.messagesPerDay, "the first response was still recorded");
  const f2 = fakeFetch(reply([{ type: "text", text: "x" }], "end_turn"));
  const out2 = await C.askStarCharts({ key: KEY, question: "hi", save: richSave(), fetchImpl: f2, convo, now: day });
  assert.equal(out2.kind, "cap"); assert.equal(f2.calls.length, 0, "a blocked cap sends nothing");
});

test("a refusal is checked before content, gets a friendly line, is billed, and leaves the history as it was", async () => {
  reset(); withKey(); const convo = C.newConversation();
  const f = fakeFetch(reply([{ type: "text", text: "partial words" }, CALL], "refusal"));
  const out = await C.askStarCharts({ key: KEY, question: "something", save: richSave(), fetchImpl: f, convo });
  assert.equal(out.ok, false); assert.equal(out.kind, "refusal"); assert.equal(out.message, C.HUNTER_CHAT.refusal); assert.ok(!out.message.includes("partial"));
  assert.deepEqual(convo.history, []); assert.equal(f.calls.length, 1, "no tool round after a refusal"); assert.ok(out.usd > 0); assert.equal(L.spentNow(L.readLink()).messagesToday, 1);
});

test("failures reuse phase 2's messages; an abort and a 401 roll back; no key or offline sends nothing", async () => {
  reset(); withKey();
  for (const [status, kind] of [[401, "badkey"], [403, "forbidden"], [429, "rate"], [503, "server"]]) {
    const convo = C.newConversation(), f = fakeFetch(() => new Response(JSON.stringify({ type: "error", error: { type: "x", message: `bad ${KEY}` } }), { status }));
    const out = await C.askStarCharts({ key: KEY, question: "q", save: richSave(), fetchImpl: f, convo });
    assert.equal(out.kind, kind); assert.equal(out.message, L.httpFail(status, { error: { message: `bad ${KEY}` } }, KEY).message); assert.ok(!out.message.includes(KEY)); assert.deepEqual(convo.history, []);
  }
  const net = await C.askStarCharts({ key: KEY, question: "q", save: richSave(), fetchImpl: async () => { throw new TypeError("Failed to fetch"); } });
  assert.equal(net.kind, "network"); assert.equal(net.message, L.networkFail().message);
  const ctl = new AbortController(), convo = C.newConversation();
  const hang = (_url, init) => new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))));
  const p = C.askStarCharts({ key: KEY, question: "q", save: richSave(), fetchImpl: hang, signal: ctl.signal, convo }); ctl.abort();
  const ab = await p; assert.equal(ab.kind, "aborted"); assert.deepEqual(convo.history, []);
  const to = await C.askStarCharts({ key: KEY, question: "q", save: richSave(), fetchImpl: hang, idleMs: 30 }); assert.equal(to.kind, "timeout"); assert.equal(to.message, L.timeoutFail(30).message);
  let n = 0; const count = async () => { n++; throw new Error("no"); };
  const nk = await C.askStarCharts({ key: "", question: "q", save: richSave(), fetchImpl: count }); assert.equal(nk.kind, "nokey"); assert.equal(nk.message, "My vision is occluded.");
  const off = await C.askStarCharts({ key: KEY, question: "q", save: richSave(), fetchImpl: count, online: false }); assert.equal(off.kind, "offline"); assert.equal(off.message, "My vision is occluded.");
  assert.equal(n, 0);
});

test("tool input is validated against its schema: bad JSON and wrong fields return an error result and the tool does not run", async () => {
  reset(); withKey(); const convo = C.newConversation();
  const bad = { type: "tool_use", id: "toolu_bad", name: "lookup_rules", raw: '{"name": "Cripple Vor' }, wrong = { type: "tool_use", id: "toolu_wrong", name: "lookup_rules", input: { nmae: "x" } }, odd = { type: "tool_use", id: "toolu_odd", name: "my_build", input: { extra: 1 } };
  const f = fakeFetch(reply([bad, wrong, odd], "tool_use"), reply([{ type: "text", text: "Not sure." }], "end_turn"));
  const out = await C.askStarCharts({ key: KEY, question: "q", save: richSave(), fetchImpl: f, convo });
  assert.equal(out.ok, true);
  const results = f.calls[1].body.messages[2].content; assert.equal(results.length, 3);
  assert.ok(results.every((r) => r.is_error === true));
  assert.deepEqual(JSON.parse(results[0].content), { INVALID_JSON: '{"name": "Cripple Vor' }); assert.match(results[1].content, /missing name/); assert.match(results[2].content, /unexpected extra/);
  assert.deepEqual(f.calls[1].body.messages[1].content[0], { type: "tool_use", id: "toolu_bad", name: "lookup_rules", input: {} });
  assert.equal(R.validateToolInput("lookup_rules", { name: "Ember Ring" }), null); assert.equal(R.validateToolInput("known_lore", {}), null);
  assert.match(R.validateToolInput("lookup_rules", { name: "x".repeat(81) }), /too long/);
});

test("lookup_rules: the Cripple Vortex × Wellspring facts come from the game's own tables and code", () => {
  const save = richSave();
  const r = JSON.parse(R.runHunterTool(save, "lookup_rules", { name: "Cripple Vortex", against: "Wellspring" }));
  const cv = r.matches[0]; assert.equal(cv.name, "Cripple Vortex"); assert.equal(cv.known, true); assert.match(cv.text, /aura of rot/);
  assert.equal(cv.facts.leavesLingeringField, false); assert.equal(cv.facts.countsAsSpellRunning, false); assert.ok(cv.facts.withFieldPassives.includes("Wellspring Ground: no"));
  const v = r.pair.find((p) => p.b === "Wellspring Ground"); assert.equal(v.verdict, "yes, with Aura Shards"); assert.match(v.text, /^Yes, with Aura Shards: /); assert.match(v.text, /Without it, no: Cripple Vortex is an aura that moves with you, not a field/); // 2026-12-12: Aura Shards
  const wg = JSON.parse(R.runHunterTool(save, "lookup_rules", { name: "Wellspring Ground" })).matches[0];
  assert.equal(wg.name, "Wellspring Ground"); assert.match(wg.facts.needs, /lingering spell field/);
  for (const n of ["Ember Ring", "Grave Sun", "Gravity Well", "Stillpoint", "Orbit Volley"]) assert.ok(wg.facts.spellsThatCount.includes(n), n);
  for (const n of ["Cripple Vortex", "Kneecapper", "Cinder Dart", "Fire Burst", "Shadow Clone"]) assert.ok(wg.facts.spellsThatDoNot.includes(n), n);
  assert.ok(wg.facts.onlyPartly.some((x) => /Orbit Volley: only the vortex a perfect launch/.test(x)));
  // computed, not hand-written: a spell cast as a placed effect is a field exactly when its lifetime reaches FIELD.minLife
  const P = R.spellPresence();
  for (const id of ["cinder-dart", "ember-ring", "grave-sun", "gravity-well", "stillpoint"]) assert.equal(P[id].field, SPELLS[id].lifetime >= FIELD.minLife, id);
  assert.ok(SPELLS["cripple-vortex"].lifetime >= FIELD.minLife && !P["cripple-vortex"].field, "Cripple Vortex lasts long but is the exception (vortexPulse, an aura)");
  assert.equal(P["orbit-volley"].phases.find((p) => /vortex/.test(p.what)).field, true); assert.equal(P["orbit-volley"].phases.find((p) => /burst/.test(p.what)).field, false);
  assert.equal(P["imbue-weapon"].running, false); assert.equal(P.aegis.running, true);
  // the constellation's Wellspring (Overflow's secondary form) needs Force Channel and never reads spells
  save.constellation.mods.overflow = 1; save.constellation.alt = { overflow: true };
  const ws = JSON.parse(R.runHunterTool(save, "lookup_rules", { name: "Wellspring", against: "Cripple Vortex" }));
  const alt = ws.matches.find((m) => m.name === "Wellspring"); assert.equal(alt.known, true); assert.match(alt.facts.needs, /Force Channel/); assert.equal(alt.facts.readsSpells, false);
  assert.equal(ws.pair.find((p) => p.a === "Wellspring").verdict, "unrelated");
  // spoilers: a locked entry is named but never described
  const fresh = freshSave(); const lk = JSON.parse(R.runHunterTool(fresh, "lookup_rules", { name: "Cripple Vortex" })).matches[0];
  assert.equal(lk.known, false); assert.ok(!("text" in lk) && !("facts" in lk));
});

test("the local layer answers common questions with no fetch, no key and offline; the rest go to the star charts or the dark line", () => {
  reset(); const save = richSave(); let n = 0; globalThis.fetch = () => { n++; return Promise.reject(new Error("no")); };
  try {
    const pair = C.firstReply(save, "Does Cripple Vortex trigger the Wellspring passive?", { hasKey: false, online: false });
    assert.equal(pair.kind, "memory"); assert.equal(pair.text, "Yes, with Aura Shards: Wellspring Ground needs you standing inside one of your own lingering spell fields; Cripple Vortex is an aura, and Aura Shards makes it count as one of your own lingering spells, centred on you (you are always inside it). Without it, no: Cripple Vortex is an aura that moves with you, not a field, and its pulses do not count."); // 2026-12-12: Aura Shards (in view in this Classic save, not held)
    assert.match(C.firstReply(save, "does ember ring work with wellspring ground?", { hasKey: false }).text, /^Yes: Wellspring Ground/);
    assert.match(C.firstReply(save, "what does Ember Ring do?", { hasKey: false }).text, /^Ember Ring: A ring of fire/);
    assert.match(C.firstReply(save, "my stats", { hasKey: false }).text, /^Level 1; .*Slots: .*C Cripple Vortex/);
    assert.match(C.firstReply(save, "how many relays left?", { hasKey: false }).text, /^\d+ more relays? to answer/);
    assert.match(C.firstReply(save, "open quests", { hasKey: false }).text, /The Wrong-Way Broth/);
    assert.match(C.firstReply(save, "what do I know about the lamplighter?", { hasKey: false }).text, /The Lamplighter's Round, 2 of 6 read/);
    assert.match(C.firstReply(save, "what is Cripple Vortex", { hasKey: false }).text, /aura of rot/);
    for (const q of ["what does Cripple Vortex do?", "my build", "open quests"]) assert.equal(C.firstReply(save, q, { hasKey: true, online: true }).kind, "memory", q);
    // unmatched: the offer with a key online; the dark line without a key or offline
    const odd = "why does the sky hum at night?";
    assert.deepEqual(C.firstReply(save, odd, { hasKey: true, online: true }), { kind: "offer", text: "I don't know that one from memory. Shall I consult the star charts?", intent: "none" });
    const nk = C.firstReply(save, odd, { hasKey: false, online: true }); assert.equal(nk.kind, "nokey"); assert.equal(nk.text, "My vision is occluded."); assert.match(nk.hint, /Options → Brass spider/);
    const off = C.firstReply(save, odd, { hasKey: true, online: false }); assert.equal(off.kind, "offline"); assert.equal(off.text, "My vision is occluded.");
    // a question about something not yet found answers without spoiling it
    assert.match(C.firstReply(freshSave(), "what does Cripple Vortex do?", { hasKey: false }).text, /My vision is occluded/);
    assert.match(C.firstReply(freshSave(), "how many relays are left", { hasKey: false }).text, /not reached the Far Array/);
  } finally { globalThis.fetch = realFetch; }
  assert.equal(n, 0, "no fetch");
});

test("no tool and no local answer changes the save", () => {
  const save = richSave(), before = structuredClone(save);
  for (const [t, i] of [["lookup_rules", { name: "Cripple Vortex", against: "Wellspring" }], ["lookup_rules", { name: "Salvage Blade" }], ["lookup_rules", { name: "Ignite" }], ["my_build", {}], ["my_progress", {}], ["known_lore", {}], ["known_lore", { topic: "lamp" }]]) R.runHunterTool(save, t, i);
  for (const q of ["does cripple vortex trigger wellspring", "my stats", "relays left", "open quests", "what do I know about wraiths", "what is Ember Ring"]) R.localAnswer(save, q);
  assert.deepEqual(save, before);
  const p = JSON.parse(R.runHunterTool(save, "my_progress", {})); assert.equal(p.openQuests[0].title, "The Wrong-Way Broth"); assert.ok(p.openQuests[0].step.length > 10);
  const k = JSON.parse(R.runHunterTool(save, "known_lore", {})); assert.equal(k.threads[0].pieces.length, 2, "only the pieces read"); assert.ok(!("ending" in k.threads[0]));
  assert.equal(k.creaturesMet[0].name, "Lumen Wraith");
});

test("the chat log: bounded, outside the save, the key never in it, Clear empties it", () => {
  reset(); withKey();
  C.appendLog({ who: "you", text: `my key is ${KEY} ok` });
  C.appendLog({ who: "spider", text: "Hello.", from: "memory" });
  const raw = store.get(C.HUNTER_CHAT.logKey); assert.ok(!raw.includes(KEY)); assert.match(raw, /\[hunter key removed\]/);
  for (let i = 0; i < 70; i++) C.appendLog({ who: "you", text: `q${i}` });
  const log = C.readLog(); assert.equal(log.length, C.HUNTER_CHAT.logMax); assert.equal(log.at(-1).text, "q69");
  assert.ok(!JSON.stringify(freshSave()).includes(C.HUNTER_CHAT.logKey));
  C.CONVO.now.history.push({ role: "user", content: [] }); C.clearLog(); assert.equal(C.readLog().length, 0); assert.equal(C.CONVO.now.history.length, 0);
  assert.match(C.allowanceText({ messagesToday: 3, usdToday: .1, usdMonth: 1 }), /^today 37 of 40 requests and \$0\.40 of \$0\.50 left$/);
});
