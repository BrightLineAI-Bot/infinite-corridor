// Relic Hunter "Talk", phase 2 (docs/hunter-talk-design.md; Tim, 2026-12-11): the API key on the device and "Test connection".
// A mocked fetch only: nothing here reaches the network. The key lives in localStorage alone (never the save, settings or
// diagnostics), the request has the documented shape for each model, the caps block before any send, every failure has its own
// message, the cost shown is talkCost's, nothing fetches at load, and the Proving Ground never reaches the module.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// Count every fetch from the moment the modules load (they are imported below, after the stub).
let loadFetches = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = () => { loadFetches++; return Promise.reject(new Error("no network in tests")); };
const store = new Map();
const fakeStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };
globalThis.localStorage = fakeStorage;

const L = await import("../src/hunter-link.ts");
const { HUNTER_TALK, talkCost } = await import("../src/hunter-talk.ts");
const { PERSONA } = await import("../src/hunter-lore.ts");
await import("../src/hunter-watch.ts");
const { freshSave, migrateSave } = await import("../src/types.ts");
const { normalizeSettings } = await import("../src/persistence.ts");
const fetchesAfterLoad = loadFetches;
globalThis.fetch = realFetch;

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const KEY = "sk-ant-api03-TESTKEYabcdefghijklmnopqrstuvwxyz0123456789-WXYZ";
const SK = HUNTER_TALK.api.storageKey;
const reset = () => store.clear();
const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const okBody = (over = {}) => ({ id: "msg_x", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason: "end_turn",
  content: [{ type: "thinking", thinking: "" }, { type: "text", text: "Tick, tick: hello, Wayfarer." }], usage: { input_tokens: 1200, output_tokens: 30, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }, ...over });
const capture = (res) => { const calls = []; const fn = async (url, init) => { calls.push({ url, init }); return typeof res === "function" ? res(url, init) : res; }; fn.calls = calls; return fn; };

test("nothing fetches at load", () => {
  assert.equal(fetchesAfterLoad, 0);
  // and the only fetch call in the plugin is the one in testConnection
  for (const f of ["hunter-talk", "hunter-memory", "hunter-lore", "hunter-watch", "hunter-moments"]) assert.doesNotMatch(src(`src/${f}.ts`), /\bfetch\s*\(/, f);
  assert.equal((src("src/hunter-link.ts").match(/\bdoFetch\s*\(/g) || []).length, 1);
});

test("the request: URL, headers (with the browser-access header) and the body for each model", () => {
  for (const model of [HUNTER_TALK.defaultModel, HUNTER_TALK.altModel]) {
    const { url, init } = L.buildTestRequest(KEY, model);
    assert.equal(url, "https://api.anthropic.com/v1/messages"); assert.equal(url, HUNTER_TALK.api.url);
    assert.equal(init.method, "POST");
    assert.deepEqual(init.headers, { "x-api-key": KEY, "anthropic-version": HUNTER_TALK.api.version, "content-type": "application/json", "anthropic-dangerous-direct-browser-access": "true" });
    const body = JSON.parse(init.body);
    assert.equal(body.model, model); assert.equal(body.max_tokens, L.HUNTER_LINK.maxTokens); assert.ok(body.max_tokens <= 64, "a tiny request");
    assert.equal(body.system, PERSONA);
    assert.deepEqual(body.messages, [{ role: "user", content: L.HUNTER_LINK.prompt }]);
    assert.deepEqual(body.output_config, { effort: "low" });
    for (const k of ["thinking", "temperature", "top_p", "top_k", "budget_tokens", "stream"]) assert.ok(!(k in body), `${model} sends no ${k}`);
    assert.doesNotMatch(init.body, /budget_tokens|"disabled"/);
  }
  assert.equal(JSON.parse(L.buildTestRequest(KEY, "not-a-model").init.body).model, HUNTER_TALK.defaultModel);
});

test("the key lives only in localStorage: masked to its last 4, removable, never in the save, settings or diagnostics", () => {
  reset();
  assert.equal(L.readLink().key, "");
  for (const [bad, why] of [["", "empty"], ["sk-ant short", "spaces"], ["sk-ant-123", "short"]]) assert.equal(L.saveKey(bad).reason, why);
  assert.equal(store.size, 0, "a refused key stores nothing");
  assert.deepEqual(L.saveKey(`  ${KEY}\n`), { ok: true, reason: null });
  assert.deepEqual([...store.keys()], [SK]); assert.equal(SK, "ic-hunter-talk-v1");
  const rec = JSON.parse(store.get(SK)); assert.equal(rec.key, KEY); assert.equal(rec.model, "claude-opus-5-5", "Opus 5.5 by default");
  assert.equal(L.keyTail(KEY), "••••WXYZ"); assert.ok(!L.keyTail(KEY).includes(KEY.slice(0, -4)));
  assert.equal(L.setTalkModel("claude-haiku-5-5"), true); assert.equal(L.readLink().model, "claude-haiku-5-5");
  assert.equal(L.setTalkModel("gpt"), false);
  // never in the save or the settings
  const save = freshSave(); save.seed = 7; save.relicHunt = { ...(save.relicHunt || {}), spider: { owned: true } };
  for (const text of [JSON.stringify(save), JSON.stringify(migrateSave(JSON.parse(JSON.stringify(save)))), JSON.stringify(normalizeSettings({ quality: "low" }))]) assert.ok(!text.includes(KEY) && !text.includes("WXYZ"));
  // Copy diagnostics: whatever carried it, the copied text does not
  const diag = JSON.stringify({ release: 1, settings: normalizeSettings({}), recentErrors: [{ message: `fetch failed for ${KEY}` }], save, stray: "sk-ant-api03-SOMEOTHERKEYzzzzzzzzzzzz" });
  const out = L.redactTalkKey(diag);
  assert.ok(!out.includes(KEY)); assert.ok(!out.includes("SOMEOTHERKEY")); assert.ok(out.includes(L.HUNTER_LINK.redacted)); assert.doesNotThrow(() => JSON.parse(out));
  const main = src("src/main.ts");
  assert.match(main, /import \{ redactTalkKey \} from "\.\/hunter-link\.ts"/);
  assert.match(main, /text=redactTalkKey\(JSON\.stringify\(data\)\)/, "Copy diagnostics redacts");
  assert.match(main, /text=redactTalkKey\(JSON\.stringify\(storedProbeReport\(\)\)\)/, "Copy probe report redacts");
  // removing it keeps the model and the ledger
  const spent = L.recordSpend(L.readLink(), .01, new Date(2026, 11, 12)); L.writeLink(spent);
  assert.equal(L.removeKey(), true); const after = L.readLink();
  assert.equal(after.key, ""); assert.equal(after.model, "claude-haiku-5-5"); assert.equal(after.spend.messages, 1);
  assert.ok(!store.get(SK).includes(KEY));
});

test("every storage access is wrapped: a throwing or missing localStorage never throws", () => {
  const boom = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("quota"); } };
  assert.equal(L.readLink(boom).key, "");
  assert.deepEqual(L.saveKey(KEY, boom), { ok: false, reason: "storage" });
  assert.equal(L.removeKey(boom), false); assert.equal(L.setTalkModel("claude-haiku-5-5", boom), false);
  const bad = { getItem: () => "{not json", setItem() {} }; assert.equal(L.readLink(bad).model, HUNTER_TALK.defaultModel);
  const saved = globalThis.localStorage; delete globalThis.localStorage;
  try { assert.equal(L.readLink().key, ""); assert.equal(L.writeLink({}), false); } finally { globalThis.localStorage = saved; }
  // unknown fields in the record are kept
  const S = new Map([[SK, JSON.stringify({ key: KEY, later: { notes: 1 } })]]), st = { getItem: (k) => S.get(k) ?? null, setItem: (k, v) => S.set(k, v) };
  L.setTalkModel("claude-haiku-5-5", st); assert.deepEqual(JSON.parse(S.get(SK)).later, { notes: 1 });
});

test("the caps block before any send; the ledger rolls over by local day and month", async () => {
  const C = HUNTER_TALK.caps;
  for (const [spent, reason] of [[{ messagesToday: C.messagesPerDay }, "messages"], [{ usdToday: C.usdPerDay }, "day"], [{ usdMonth: C.usdPerMonth }, "month"]]) {
    const f = capture(reply(200, okBody()));
    const out = await L.testConnection({ key: KEY, model: "claude-opus-5-5", spent, fetchImpl: f });
    assert.equal(out.kind, "cap"); assert.equal(out.reason, reason); assert.equal(f.calls.length, 0, `${reason}: no request`); assert.ok(out.message.length > 10);
  }
  // through the ledger, as the button runs it
  reset(); L.saveKey(KEY);
  const day = new Date(2026, 11, 12, 10), rec = L.readLink(); rec.spend = { day: L.dayKey(day), month: L.monthKey(day), messages: C.messagesPerDay, usdDay: 0, usdMonth: 0, total: 0 }; L.writeLink(rec);
  const f = capture(reply(200, okBody()));
  assert.equal((await L.runConnectionTest({ now: day, fetchImpl: f })).kind, "cap"); assert.equal(f.calls.length, 0);
  const tomorrow = new Date(2026, 11, 13, 9);
  assert.deepEqual(L.spentNow(L.readLink(), tomorrow), { messagesToday: 0, usdToday: 0, usdMonth: 0 });
  assert.equal((await L.runConnectionTest({ now: tomorrow, fetchImpl: f })).kind, "ok"); assert.equal(f.calls.length, 1);
  const r2 = L.recordSpend(L.recordSpend({}, .2, day), .1, new Date(2026, 11, 20));
  assert.deepEqual(L.spentNow(r2, new Date(2026, 11, 20)), { messagesToday: 1, usdToday: .1, usdMonth: .30000000000000004 });
  assert.equal(L.spentNow(r2, new Date(2027, 0, 1)).usdMonth, 0);
});

test("no key, or offline: nothing is sent", async () => {
  const f = capture(reply(200, okBody()));
  assert.equal((await L.testConnection({ key: "", fetchImpl: f })).kind, "nokey");
  assert.equal((await L.testConnection({ key: KEY, online: false, fetchImpl: f })).kind, "offline");
  assert.equal(f.calls.length, 0);
  // the button is disabled in both cases (hunter-link.ts talkLinkRows)
  assert.match(src("src/hunter-link.ts"), /test\.disabled = !r\.key \|\| !online/);
});

test("success: the reply text and its cost, which is talkCost's, recorded against the caps", async () => {
  for (const model of ["claude-opus-5-5", "claude-haiku-5-5"]) {
    reset(); L.saveKey(KEY); L.setTalkModel(model);
    const body = okBody({ model, usage: { input_tokens: 1500, output_tokens: 22, cache_read_input_tokens: 0 } }), f = capture(reply(200, body));
    const now = new Date(2026, 11, 12, 20), out = await L.runConnectionTest({ now, fetchImpl: f });
    assert.equal(out.ok, true); assert.equal(out.kind, "ok"); assert.equal(out.text, "Tick, tick: hello, Wayfarer.");
    const want = talkCost(model, body.usage); assert.deepEqual(out.cost, want); assert.ok(want.usd > 0);
    assert.equal(JSON.parse(f.calls[0].init.body).model, model);
    assert.ok(f.calls[0].init.signal, "an abort signal for the timeout");
    const s = L.spentNow(L.readLink(), now); assert.equal(s.messagesToday, 1); assert.ok(Math.abs(s.usdToday - want.usd) < 1e-15); assert.ok(Math.abs(s.usdMonth - want.usd) < 1e-15);
    assert.deepEqual(out.spent, s);
    assert.match(L.spendText(s), new RegExp(`Today 1 of ${HUNTER_TALK.caps.messagesPerDay} messages`));
  }
  const cut = await L.testConnection({ key: KEY, fetchImpl: capture(reply(200, okBody({ stop_reason: "max_tokens" }))) });
  assert.equal(cut.ok, true); assert.equal(cut.cut, true);
});

test("each failure has its own clear message, and none carries the key", async () => {
  const cases = [
    [401, { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }, "badkey", /refused \(401\)/],
    [403, { type: "error", error: { type: "permission_error", message: `not allowed for ${KEY}` } }, "forbidden", /403/],
    [429, { type: "error", error: { type: "rate_limit_error", message: "rate limited" } }, "rate", /429/],
    [500, { type: "error", error: { type: "api_error", message: "boom" } }, "server", /trouble \(500\)/],
    [529, { type: "error", error: { type: "overloaded_error", message: "overloaded" } }, "server", /529/],
    [400, { type: "error", error: { type: "invalid_request_error", message: "bad field" } }, "request", /400.*bad field/],
  ];
  for (const [status, body, kind, re] of cases) {
    const out = await L.testConnection({ key: KEY, fetchImpl: capture(reply(status, body)) });
    assert.equal(out.ok, false); assert.equal(out.kind, kind, String(status)); assert.match(out.message, re); assert.ok(!out.message.includes(KEY)); assert.equal(out.cost, undefined, "no cost recorded for an error");
  }
  const net = await L.testConnection({ key: KEY, fetchImpl: async () => { throw new TypeError("Failed to fetch"); } });
  assert.equal(net.kind, "network"); assert.match(net.message, /reach/);
  const junk = await L.testConnection({ key: KEY, fetchImpl: async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("x"); } }) });
  assert.equal(junk.kind, "bad-reply");
});

test("a refusal and a timeout", async () => {
  reset(); L.saveKey(KEY);
  const body = okBody({ stop_reason: "refusal", stop_details: { type: "refusal", category: null, explanation: null }, content: [], usage: { input_tokens: 1200, output_tokens: 0 } });
  const now = new Date(2026, 11, 12), ref = await L.runConnectionTest({ now, fetchImpl: capture(reply(200, body)) });
  assert.equal(ref.ok, false); assert.equal(ref.kind, "refusal"); assert.match(ref.message, /declined/);
  assert.deepEqual(ref.cost, talkCost("claude-opus-5-5", body.usage)); assert.equal(L.spentNow(L.readLink(), now).messagesToday, 1, "a refusal is still billed, so it is counted");
  // timeout: the fetch waits until the AbortController fires
  const hang = (url, init) => new Promise((_, reject) => init.signal.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; reject(e); }));
  const t0 = Date.now(), to = await L.testConnection({ key: KEY, fetchImpl: hang, timeoutMs: 30 });
  assert.equal(to.kind, "timeout"); assert.match(to.message, /No answer/); assert.ok(Date.now() - t0 < 2000);
  // a body that never finishes is also cut off
  const slowBody = (url, init) => Promise.resolve({ ok: true, status: 200, json: () => new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(Object.assign(new Error("a"), { name: "AbortError" })))) });
  assert.equal((await L.testConnection({ key: KEY, fetchImpl: slowBody, timeoutMs: 30 })).kind, "timeout");
});

test("built, precached, shown only once the spider is owned, and never reached by the Proving Ground", () => {
  const build = src("scripts/build.mjs"), sw = src("sw.js"), pg = src("proving-ground/sw.js");
  assert.ok(build.includes("'hunter-link'"));
  assert.match(sw, /"\.\/src\/hunter-link\.js\?v=\d+"/); assert.match(pg, /"\.\.\/src\/hunter-link\.js\?v=\d+"/);
  const watch = src("src/hunter-watch.ts"), rowsAt = watch.indexOf("talkLinkRows(row)"), notOwned = watch.indexOf("if (!owned) {");
  assert.ok(notOwned > 0 && rowsAt > notOwned, "the key rows come after the not-owned early return");
  const files = readdirSync(new URL("../src/", import.meta.url)).filter((f) => /^proving-ground.*\.ts$/.test(f));
  assert.ok(files.length >= 3);
  const importsOf = (f) => { const s = src(`src/${f}`); return [...s.matchAll(/(?:import|export)\s*(?:[^"';]*?from\s*)?["']\.\/([\w.-]+\.ts)["']/g), ...s.matchAll(/import\(\s*["']\.\/([\w.-]+\.ts)["']\s*\)/g)].map((m) => m[1]); };
  const seen = new Set(), walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const i of importsOf(f)) walk(i); };
  for (const f of files) walk(f);
  assert.ok(!seen.has("hunter-link.ts"), "the Proving Ground reaches hunter-link.ts");
  for (const m of ["hunter-talk", "hunter-lore", "hunter-watch", "main"]) assert.ok(!seen.has(`${m}.ts`), `the Proving Ground reaches ${m}.ts`);
});
