// Relic Hunter "Talk", phase 2 (docs/hunter-talk-design.md; Tim, 2026-12-11): the API key on this device and one "Test connection"
// request. The key lives only in localStorage under HUNTER_TALK.api.storageKey (with the chosen model and a tiny spend ledger), never
// in the save, the settings, an export or Copy diagnostics (redactTalkKey). Nothing here runs at load: the one fetch happens only when
// Tim presses "Test connection". Raw fetch, no SDK. Never imported by the Proving Ground (tests/hunter-talk.test.ts walks its imports).
import { HUNTER_TALK, talkCost, capCheck } from "./hunter-talk.js?v=r1290-0578e083852c";
import { PERSONA } from "./hunter-lore.js?v=r1290-0578e083852c";

const f = Object.freeze;
export const HUNTER_LINK = f({
  v: 1,
  maxTokens: 48, // the test reply: a line of hello, with a little room for the model's own short thinking
  timeoutMs: 20000,
  // Opus 5.5 and Haiku 5.5 think adaptively and cannot turn it off; low effort keeps the test cheap. No thinking, budget or sampling fields.
  effort: f({ "claude-opus-5-5": "low", "claude-haiku-5-5": "low" }),
  prompt: "Say hello to me in character, in one short sentence.",
  keyMin: 20, // characters: a shorter paste is not a key
  tail: 4, // characters shown once saved
  redacted: "[hunter key removed]",
});

// ---------------------------------------------------------------- the record in localStorage (every access wrapped)
const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : 0);
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const storeOf = (store) => { if (store) return store; try { return globalThis.localStorage || null; } catch { return null; } };
export const isTalkModel = (id) => Object.prototype.hasOwnProperty.call(HUNTER_TALK.models, id);
export function normalizeLink(raw) {
  const r = plain(raw) ? raw : {}, s = plain(r.spend) ? r.spend : {};
  return { ...r, v: HUNTER_LINK.v, key: typeof r.key === "string" ? r.key : "", model: isTalkModel(r.model) ? r.model : HUNTER_TALK.defaultModel,
    spend: { ...s, day: typeof s.day === "string" ? s.day : "", messages: Math.floor(num(s.messages)), usdDay: num(s.usdDay), month: typeof s.month === "string" ? s.month : "", usdMonth: num(s.usdMonth), total: num(s.total) } };
}
export function readLink(store) {
  const S = storeOf(store); let raw = null;
  try { raw = JSON.parse(S?.getItem(HUNTER_TALK.api.storageKey) || "null"); } catch { raw = null; }
  return normalizeLink(raw);
}
export function writeLink(rec, store) {
  const S = storeOf(store); if (!S) return false;
  try { S.setItem(HUNTER_TALK.api.storageKey, JSON.stringify(normalizeLink(rec))); return true; } catch { return false; }
}
// A pasted key: trimmed; refused when too short or when it holds spaces. Returns { ok, reason }.
export function checkKey(key) {
  const k = String(key ?? "").trim();
  if (!k) return { ok: false, reason: "empty" };
  if (/\s/.test(k)) return { ok: false, reason: "spaces" };
  if (k.length < HUNTER_LINK.keyMin) return { ok: false, reason: "short" };
  return { ok: true, reason: null };
}
export function saveKey(key, store) {
  const c = checkKey(key); if (!c.ok) return c;
  const rec = readLink(store); rec.key = String(key).trim();
  return writeLink(rec, store) ? { ok: true, reason: null } : { ok: false, reason: "storage" };
}
// Removing the key keeps the model and the spend ledger (so removing and re-adding a key never resets the caps).
export function removeKey(store) { const rec = readLink(store); rec.key = ""; return writeLink(rec, store); }
export function setTalkModel(model, store) { if (!isTalkModel(model)) return false; const rec = readLink(store); rec.model = model; return writeLink(rec, store); }
export const keyTail = (key) => (key ? `••••${String(key).slice(-HUNTER_LINK.tail)}` : "");

// ---------------------------------------------------------------- the spend ledger (local days and months)
const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
// What capCheck reads: { messagesToday, usdToday, usdMonth }, zero once the day or month has turned.
export function spentNow(rec, now = new Date()) {
  const s = normalizeLink(rec).spend, today = s.day === dayKey(now), month = s.month === monthKey(now);
  return { messagesToday: today ? s.messages : 0, usdToday: today ? s.usdDay : 0, usdMonth: month ? s.usdMonth : 0 };
}
export function recordSpend(rec, usd, now = new Date()) {
  const r = normalizeLink(rec), was = spentNow(r, now), add = num(usd);
  r.spend = { ...r.spend, day: dayKey(now), month: monthKey(now), messages: was.messagesToday + 1, usdDay: was.usdToday + add, usdMonth: was.usdMonth + add, total: r.spend.total + add };
  return r;
}

// ---------------------------------------------------------------- the request
export function buildTestRequest(key, model) {
  const M = isTalkModel(model) ? model : HUNTER_TALK.defaultModel;
  const body = { model: M, max_tokens: HUNTER_LINK.maxTokens, system: PERSONA, messages: [{ role: "user", content: HUNTER_LINK.prompt }] };
  const effort = HUNTER_LINK.effort[M]; if (effort) body.output_config = { effort };
  return { url: HUNTER_TALK.api.url, init: { method: "POST", headers: {
    "x-api-key": key, "anthropic-version": HUNTER_TALK.api.version, "content-type": "application/json", "anthropic-dangerous-direct-browser-access": "true",
  }, body: JSON.stringify(body) } };
}
// Every occurrence of the key in a text, and anything shaped like an Anthropic key, replaced (Copy diagnostics, error messages).
export function redactTalkKey(text, key = null, store) {
  let s = String(text ?? ""); const k = key ?? readLink(store).key;
  if (k && k.length >= 8) s = s.split(k).join(HUNTER_LINK.redacted);
  return s.replace(/sk-ant-[A-Za-z0-9_-]{8,}/g, HUNTER_LINK.redacted);
}
const cents = (usd) => (!(usd > 0) ? "$0" : usd >= .1 ? `$${usd.toFixed(2)}` : usd >= .01 ? `$${usd.toFixed(3)}` : `$${usd.toFixed(5)}`);
export const usdText = cents;

// The failure messages the connection test and the chat (hunter-chat.ts, phase 3) share. `what`: "test" or "chat".
export const offlineFail = (what = "test") => ({ ok: false, kind: "offline", message: `You are offline. The ${what} needs a connection.` });
export function capFail(reason) {
  return { ok: false, kind: "cap", reason, message: reason === "messages" ? `Today's limit of ${HUNTER_TALK.caps.messagesPerDay} messages is reached. It resets tomorrow.` : reason === "day" ? `Today's spend limit (${cents(HUNTER_TALK.caps.usdPerDay)}) is reached. It resets tomorrow.` : `This month's spend limit (${cents(HUNTER_TALK.caps.usdPerMonth)}) is reached. It resets next month.` };
}
export const networkFail = () => ({ ok: false, kind: "network", message: "Could not reach the API (no connection, or the request was blocked)." });
export const timeoutFail = (ms) => ({ ok: false, kind: "timeout", message: `No answer within ${Math.round((Number(ms) || HUNTER_LINK.timeoutMs) / 1000)} seconds. Try again later.` });
// A refused request (status 400 and up). `data`: the parsed error body, if any; the key is redacted from the API's message.
export function httpFail(status, data, key) {
  const apiMsg = redactTalkKey(String(data?.error?.message || "").slice(0, 160), key);
  if (status === 401) return { ok: false, kind: "badkey", status, message: "The key was refused (401). Check it, or make a new one." };
  if (status === 403) return { ok: false, kind: "forbidden", status, message: `The key is not allowed to do this (403)${apiMsg ? `: ${apiMsg}` : ""}.` };
  if (status === 429) return { ok: false, kind: "rate", status, message: `Too many requests, or the key's spend limit is reached (429)${apiMsg ? `: ${apiMsg}` : ""}.` };
  if (status >= 500) return { ok: false, kind: "server", status, message: `The API is having trouble (${status}). Try again later.` };
  return { ok: false, kind: "request", status, message: `The request was refused (${status})${apiMsg ? `: ${apiMsg}` : ""}.` };
}

// The connection test. `opts`: { key, model, spent ({ messagesToday, usdToday, usdMonth }), online, fetchImpl, timeoutMs }.
// Returns { ok, kind, message, text?, cost?, status? }. kind: ok, nokey, offline, cap, refusal, badkey, forbidden, rate, server,
// request, network, timeout, bad-reply. A reply that came back (ok or refusal) carries `cost` (talkCost), to be recorded.
export async function testConnection(opts = {}) {
  const key = String(opts.key || ""), model = isTalkModel(opts.model) ? opts.model : HUNTER_TALK.defaultModel;
  if (!key) return { ok: false, kind: "nokey", message: "Save a key first." };
  if (opts.online === false) return offlineFail("test");
  const cap = capCheck(opts.spent || {});
  if (!cap.ok) return capFail(cap.reason);
  const doFetch = opts.fetchImpl || globalThis.fetch;
  if (typeof doFetch !== "function") return { ok: false, kind: "network", message: "This browser cannot make the request." };
  const req = buildTestRequest(key, model), ctl = typeof AbortController === "function" ? new AbortController() : null;
  let timedOut = false; const timer = setTimeout(() => { timedOut = true; ctl?.abort(); }, Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : HUNTER_LINK.timeoutMs);
  let res;
  try { res = await doFetch(req.url, { ...req.init, signal: ctl?.signal }); }
  catch (e) {
    clearTimeout(timer);
    if (timedOut || e?.name === "AbortError") return timeoutFail(opts.timeoutMs);
    return networkFail();
  }
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  clearTimeout(timer);
  if (timedOut) return { ok: false, kind: "timeout", message: "The answer came too slowly and was dropped. Try again later." };
  const status = Number(res.status) || 0;
  if (!res.ok || status >= 400) return httpFail(status, data, key);
  if (!plain(data)) return { ok: false, kind: "bad-reply", status, message: "The API answered, but not in a form the game can read." };
  const cost = talkCost(model, data.usage || {});
  const text = (Array.isArray(data.content) ? data.content : []).filter((b) => b?.type === "text" && typeof b.text === "string").map((b) => b.text).join("").trim();
  if (data.stop_reason === "refusal") return { ok: false, kind: "refusal", status, cost, message: "The connection works, but the model declined to answer this one." };
  return { ok: true, kind: "ok", status, cost, text, cut: data.stop_reason === "max_tokens",
    message: text ? `Connected. ${data.stop_reason === "max_tokens" ? "(cut short) " : ""}` : "Connected (the reply was empty)." };
}
// The test as the button runs it: the caps from the ledger, the request, and any cost recorded back into the ledger.
export async function runConnectionTest(opts = {}, store) {
  const now = opts.now || new Date(), rec = readLink(store);
  const out = await testConnection({ ...opts, key: rec.key, model: rec.model, spent: spentNow(rec, now) });
  if (out.cost) { const r = recordSpend(readLink(store), out.cost.usd, now); writeLink(r, store); out.spent = spentNow(r, now); }
  return out;
}

// ---------------------------------------------------------------- Options → Companion rows (DOM; built on demand)
const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const btn = (text, onClick) => { const b = el("button", "", text); b.type = "button"; b.onclick = onClick; return b; };
export function spendText(spent) {
  const C = HUNTER_TALK.caps;
  return `Today ${spent.messagesToday} of ${C.messagesPerDay} messages, ${cents(spent.usdToday)} of ${cents(C.usdPerDay)}; this month ${cents(spent.usdMonth)} of ${cents(C.usdPerMonth)}.`;
}
// `row(title, note, ...controls)`: the Companion page's row maker (hunter-watch.ts). Returns the rows to append.
export function talkLinkRows(row, store) {
  const rows = [], rec = readLink(store), wrap = el("div", "hunter-key");
  const input = el("input"); input.type = "password"; input.autocomplete = "off"; input.spellcheck = false; input.placeholder = "sk-ant-…"; input.setAttribute("aria-label", "Claude API key");
  const status = el("small", "hunter-key-status"), msg = el("p", "options-note hunter-test-result"); msg.setAttribute("aria-live", "polite");
  const save = btn("Save", () => { const r = saveKey(input.value, store); input.value = ""; msg.textContent = r.ok ? "Key saved on this device." : r.reason === "storage" ? "This browser would not store the key." : r.reason === "short" ? "That is too short to be a key." : r.reason === "spaces" ? "A key has no spaces." : "Paste a key first."; refresh(); });
  const remove = btn("Remove", () => { removeKey(store); msg.textContent = "Key removed from this device."; refresh(); });
  const test = btn("Test connection", async () => {
    test.disabled = true; msg.className = "options-note hunter-test-result"; msg.textContent = "Asking the spider…";
    let out; try { out = await runConnectionTest({ online: navigator.onLine !== false }, store); } catch { out = { ok: false, message: "The test failed unexpectedly." }; }
    msg.textContent = ""; if (!out.ok) msg.classList.add("options-danger");
    if (out.ok && out.text) { const q = el("q", "", out.text); msg.append(document.createTextNode(out.message), q); } else msg.append(document.createTextNode(out.message));
    if (out.cost) msg.append(el("br"), el("small", "", `Cost ${cents(out.cost.usd)}${out.cost.estimate ? " (estimate)" : ""} · ${HUNTER_TALK.models[out.cost.model]?.name || out.cost.model}`));
    refresh();
  });
  const pick = el("select"); pick.setAttribute("aria-label", "Model");
  for (const id of [HUNTER_TALK.defaultModel, HUNTER_TALK.altModel]) { const M = HUNTER_TALK.models[id], o = el("option", "", `${M.name}${id === HUNTER_TALK.defaultModel ? " (default)" : " (cheaper)"} · $${M.input} / $${M.output} per M tokens`); o.value = id; pick.append(o); }
  pick.value = rec.model; pick.onchange = () => { setTalkModel(pick.value, store); };
  const spend = el("small", "hunter-spend");
  const refresh = () => {
    const r = readLink(store), online = navigator.onLine !== false;
    status.textContent = r.key ? `Saved: ${keyTail(r.key)}` : "No key saved."; remove.disabled = !r.key;
    test.disabled = !r.key || !online; test.title = !r.key ? "Save a key first" : !online ? "You are offline" : "";
    spend.textContent = spendText(spentNow(r));
  };
  const onNet = () => { if (!wrap.isConnected) { removeEventListener("online", onNet); removeEventListener("offline", onNet); return; } refresh(); };
  addEventListener("online", onNet); addEventListener("offline", onNet);
  const line = el("div", "hunter-key-line"); line.append(input, save, remove);
  wrap.append(line, status);
  rows.push(row("Claude API key", "Kept only on this device, never in your save or diagnostics. Use a dedicated key with a low spend limit, made for this alone.", wrap));
  rows.push(row("Model", "Opus 5.5 is the default; Haiku 5.5 costs far less.", pick));
  const tw = el("div", "hunter-test"); tw.append(test, spend);
  rows.push(row("Test connection", "Sends one tiny request; the spider says hello and you see what it cost. Nothing is sent unless you press it.", tw), msg);
  refresh();
  return rows;
}
