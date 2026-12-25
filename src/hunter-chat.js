// Relic Hunter "Talk", phase 3 (docs/hunter-talk-design.md; Tim, 2026-12-12): the chat. The Talk panel opens whenever the spider is
// owned, key or no key, online or offline. A question goes first to the spider's own memory (hunter-rules.ts localAnswer: the
// read-only game tools behind a small intent matcher; no key, no network, no cost). Only when that cannot answer does the spider
// offer to "consult the star charts": the model (Claude, through raw fetch as phase 2 does), with the same tools, the key, the
// network and the caps. Nothing here runs at load or in the game loop; the one request is the one the button sends.
//
// The star charts (the API request):
//   - POST HUNTER_TALK.api.url, `stream: true`, the SSE parsed by hand (readSse, assembleEvent);
//   - the model from the phase-2 table; Opus 5.5 gets `output_config.effort` set, no `thinking` (it cannot be turned off), no
//     sampling fields, the refusal fallback (`anthropic-beta: server-side-fallback-2026-07-01`, `fallbacks: "default"`); Haiku 5.5
//     the same without the fallback, which it does not have; `tool_choice` is always auto (none on the last allowed round);
//   - the system prompt (persona, lore pack, glossary, the chat rules) is byte-stable and marked `cache_control`; top-level
//     automatic caching covers the growing conversation; the memory (buildSpiderMemory) goes in the user turn, and only when it has
//     changed since the last turn that carried it;
//   - a manual tool loop while `stop_reason` is "tool_use": the assistant `content` is appended as it came (thinking blocks too;
//     history is append-only), each call answered with a `tool_result`, at most HUNTER_CHAT.maxRounds requests a question;
//   - capCheck before every request, tool rounds included; each response's usage is recorded in the phase-2 ledger;
//   - `stop_reason` is checked before any content is read; a refusal gets a friendly line; on any failure the question is rolled
//     back out of the history (to a prefix of what was sent), so the conversation stays valid;
//   - the tools set `eager_input_streaming`; each parsed input is checked against its schema before the tool runs.
// The chat log (what the panel shows) lives in localStorage under HUNTER_CHAT.logKey, outside the save, at most HUNTER_CHAT.logMax
// entries, the key redacted from every line. Never imported by the Proving Ground.
// The voice (hunter-voice.ts): with Spider voice on, every spider reply the panel says is spoken once it is complete (a star-charts
// reply when its stream has ended), cleaned of markdown and queued sentence by sentence. Speech stops when the panel closes, the page
// hides or a new question is sent (main.ts pause() stops it too). The hold-to-talk button (shown only where the browser has speech
// recognition) sends what was heard through firstReply like typed text.
import { HUNTER_TALK, talkCost, capCheck } from "./hunter-talk.js?v=r1441-7a8e23b33a63";
import { PERSONA, LORE_PACK, HUNTER_GLOSSARY } from "./hunter-lore.js?v=r1441-7a8e23b33a63";
import { HUNTER_LINK, readLink, writeLink, recordSpend, spentNow, redactTalkKey, usdText, capFail, offlineFail, networkFail, timeoutFail, httpFail } from "./hunter-link.js?v=r1441-7a8e23b33a63";
import { HUNTER_TOOLS, validateToolInput, runHunterTool, localAnswer, LOCAL_VOICE } from "./hunter-rules.js?v=r1441-7a8e23b33a63";
import { chatVoice, holdToTalk, recognitionOf } from "./hunter-voice.js?v=r1441-7a8e23b33a63"; // the spider's voice: spoken replies and hold to talk (device speech)

const f = Object.freeze;
export const HUNTER_CHAT = f({
  v: 1,
  logKey: "ic-hunter-chat-v1", // localStorage: the chat log (never the save)
  logMax: 60, // entries kept
  maxTokens: 4096, // one reply: room for low-effort thinking and a few sentences, small enough that a runaway reply stays within the daily cap
  effort: f({ "claude-opus-5-5": "low", "claude-haiku-5-5": "low" }),
  fallback: f({ "claude-opus-5-5": "server-side-fallback-2026-07-01" }), // the beta header for the refusal fallback; Haiku 5.5 has none
  maxRounds: 6, // requests for one question (the tool loop); the last is sent with tool_choice none
  historyMax: 48, // API messages in one conversation; past this the next question starts a fresh one
  idleMs: HUNTER_LINK.timeoutMs, // no bytes for this long: timed out
  totalMs: 120000, // one request at most
  inputMax: 600, // characters of one question
  refusal: "My vision is occluded.",
});

// ---------------------------------------------------------------- the system prompt (byte-stable; cached)
export const CHAT_RULES = `HOW THIS CHAT WORKS

Tim is talking with you in the Talk panel. You have read-only tools that look into the game: lookup_rules (how a spell, skill, passive, glyph, tool form, weapon, item or other ability works, from the game's own tables and code, and whether two of them interact), my_build (what Tim has equipped and slotted), my_progress (open quests, what the compass is set on, milestones, relays left at the Far Array, sections explored) and known_lore (what Tim has read and met). Tim may call this "consulting the star charts".

Rules questions: answer only from what the tools return. Call lookup_rules for every ability you are asked about (with \`against\` when the question is whether one thing triggers, works with or counts for another), and say plainly what the facts say, naming the rule that decides it. If the tools do not settle the question, say only "My vision is occluded." rather than guess. Never invent numbers.

Spoilers: a tool marks what Tim has not found yet as not known; then say only "My vision is occluded." and nothing more. Never tell him how to beat something beyond what the tools give, and never what lies ahead.

The memory in a turn (between <spider-memory> tags) is what you know of the road; the newest one holds. Stay in your voice: a few sentences of plain prose. For a rules answer you may name the abilities involved and give the facts that decide it, still in prose.`;
export const CHAT_SYSTEM = f([
  f({ type: "text", text: PERSONA }),
  f({ type: "text", text: LORE_PACK }),
  f({ type: "text", text: `GLOSSARY\n${HUNTER_GLOSSARY}` }),
  f({ type: "text", text: CHAT_RULES, cache_control: f({ type: "ephemeral" }) }),
]);

// ---------------------------------------------------------------- the request
const isModel = (m) => Object.prototype.hasOwnProperty.call(HUNTER_TALK.models, m);
// `messages`: the conversation (read only here). `last`: the final allowed round (tool_choice none).
export function buildChatRequest(key, model, messages, { last = false } = {}) {
  const M = isModel(model) ? model : HUNTER_TALK.defaultModel, beta = HUNTER_CHAT.fallback[M];
  const body = { model: M, max_tokens: HUNTER_CHAT.maxTokens, stream: true, system: CHAT_SYSTEM, tools: HUNTER_TOOLS, tool_choice: { type: last ? "none" : "auto" },
    cache_control: { type: "ephemeral" }, messages };
  const effort = HUNTER_CHAT.effort[M]; if (effort) body.output_config = { effort };
  if (beta) body.fallbacks = "default";
  const headers = { "x-api-key": key, "anthropic-version": HUNTER_TALK.api.version, "content-type": "application/json", "anthropic-dangerous-direct-browser-access": "true" };
  if (beta) headers["anthropic-beta"] = beta;
  return { url: HUNTER_TALK.api.url, init: { method: "POST", headers, body: JSON.stringify(body) } };
}

// ---------------------------------------------------------------- the stream, by hand
// Splits SSE text into events; returns { events: [{ event, data }], rest } (rest: an unfinished event, kept for the next chunk).
export function splitSse(buffer) {
  const events = [], parts = buffer.replace(/\r\n/g, "\n").split("\n\n"), rest = parts.pop();
  for (const p of parts) {
    let event = "message", data = "";
    for (const line of p.split("\n")) { if (line.startsWith("event:")) event = line.slice(6).trim(); else if (line.startsWith("data:")) data += (data ? "\n" : "") + line.slice(5).replace(/^ /, ""); }
    if (data) { try { events.push({ event, data: JSON.parse(data) }); } catch { events.push({ event: "bad", data: null }); } }
  }
  return { events, rest };
}
// The message as the events build it. `acc`: { message, partial (tool input text by block index), badInput (tool_use id -> raw
// text that did not parse), usage, error }.
export const newAssembly = () => ({ message: null, partial: {}, badInput: {}, usage: {}, error: null, text: "" });
export function assembleEvent(acc, ev) {
  const d = ev?.data; if (!d) return acc;
  switch (d.type) {
    case "message_start": acc.message = { ...d.message, content: [] }; acc.usage = { ...(d.message?.usage || {}) }; break;
    case "content_block_start": if (acc.message) { const b = structuredClone(d.content_block); acc.message.content[d.index] = b; if (b?.type === "tool_use") acc.partial[d.index] = ""; } break;
    case "content_block_delta": {
      const b = acc.message?.content[d.index], x = d.delta || {}; if (!b) break;
      if (x.type === "text_delta") { b.text = (b.text || "") + x.text; acc.text += x.text; }
      else if (x.type === "thinking_delta") b.thinking = (b.thinking || "") + x.thinking;
      else if (x.type === "signature_delta") b.signature = (b.signature || "") + x.signature;
      else if (x.type === "input_json_delta") acc.partial[d.index] = (acc.partial[d.index] || "") + x.partial_json;
      else if (x.type === "citations_delta") (b.citations ||= []).push(x.citation);
      break;
    }
    case "content_block_stop": {
      const b = acc.message?.content[d.index]; if (b?.type !== "tool_use") break;
      const raw = acc.partial[d.index] || "";
      try { const v = raw.trim() ? JSON.parse(raw) : {}; b.input = v && typeof v === "object" && !Array.isArray(v) ? v : {}; if (b.input !== v) acc.badInput[b.id] = raw; }
      catch { b.input = {}; acc.badInput[b.id] = raw; } // an object is all the API takes back; the tool is not run (INVALID_JSON)
      break;
    }
    case "message_delta": if (acc.message) { Object.assign(acc.message, { stop_reason: d.delta?.stop_reason ?? acc.message.stop_reason, stop_details: d.delta?.stop_details ?? acc.message.stop_details }); } Object.assign(acc.usage, d.usage || {}); break;
    case "error": acc.error = d.error || { type: "error" }; break;
    default: break; // ping, message_stop, anything new
  }
  return acc;
}
// Reads a streamed response into an assembly. `onText(text)`: the reply so far. Rejects on abort (the caller's controller).
export async function readSse(res, acc, { onText, onChunk } = {}) {
  const reader = res.body?.getReader?.(); if (!reader) throw new Error("no body");
  const dec = new TextDecoder(); let buf = "";
  for (;;) {
    const { value, done } = await reader.read(); if (done) break;
    onChunk?.(); buf += dec.decode(value, { stream: true });
    const { events, rest } = splitSse(buf); buf = rest;
    const before = acc.text.length; for (const ev of events) assembleEvent(acc, ev);
    if (acc.text.length !== before) onText?.(acc.text);
  }
  buf += dec.decode(); if (buf.trim()) for (const ev of splitSse(`${buf}\n\n`).events) assembleEvent(acc, ev);
  return acc;
}

// ---------------------------------------------------------------- the conversation (this page's; the log keeps what was said)
export const newConversation = () => ({ history: [], usd: 0, memoryHash: null, id: Date.now() });
export const CONVO = { now: newConversation() };
// The user turn: the memory (when it changed since it was last sent) and the question.
export function userTurn(convo, question, memory) {
  const content = [];
  if (memory?.text && memory.hash !== convo.memoryHash) { content.push({ type: "text", text: `<spider-memory>\n${memory.text}\n</spider-memory>` }); convo.memoryHash = memory.hash; }
  content.push({ type: "text", text: String(question) });
  return { role: "user", content };
}
// The tool results for an assistant turn's tool_use blocks (all in one user message). `badInput`: tool_use ids whose input did not
// parse. Every input is checked against its schema first; a failure is an error result and the tool does not run.
export function toolResults(save, content, badInput = {}) {
  const out = [];
  for (const b of content) {
    if (b?.type !== "tool_use") continue;
    if (Object.prototype.hasOwnProperty.call(badInput, b.id)) { out.push({ type: "tool_result", tool_use_id: b.id, is_error: true, content: JSON.stringify({ INVALID_JSON: String(badInput[b.id]).slice(0, 400) }) }); continue; }
    const why = validateToolInput(b.name, b.input);
    if (why) { out.push({ type: "tool_result", tool_use_id: b.id, is_error: true, content: `Invalid input: ${why}. Call the tool again with input that matches its schema.` }); continue; }
    let text; try { text = runHunterTool(save, b.name, b.input); } catch { out.push({ type: "tool_result", tool_use_id: b.id, is_error: true, content: "The tool failed on this save." }); continue; }
    out.push({ type: "tool_result", tool_use_id: b.id, content: text });
  }
  return out;
}

// One question to the star charts. opts: { key, model, convo, question, memory ({ text, hash } | null), save, online, fetchImpl,
// signal (the panel's: closing it aborts), now, onText, onRound, idleMs, totalMs }. Returns { ok, kind, text?, message?, usd,
// cut?, rounds }. The ledger (hunter-link.ts) is read before and written after every request.
export async function askStarCharts(opts = {}, store) {
  const convo = opts.convo || CONVO.now, key = String(opts.key || ""), model = isModel(opts.model) ? opts.model : HUNTER_TALK.defaultModel, now = () => opts.now || new Date();
  if (!key) return { ok: false, kind: "nokey", message: LOCAL_VOICE.dark, hint: LOCAL_VOICE.hints.nokey, usd: 0 };
  if (opts.online === false) return { ...offlineFail("chat"), message: LOCAL_VOICE.dark, hint: LOCAL_VOICE.hints.offline, usd: 0 };
  const doFetch = opts.fetchImpl || globalThis.fetch; if (typeof doFetch !== "function") return { ...networkFail(), usd: 0 };
  const H = convo.history, start = H.length, hashWas = convo.memoryHash;
  const back = (out) => { H.length = start; convo.memoryHash = hashWas; return out; }; // roll the question back out (a prefix stays)
  H.push(userTurn(convo, String(opts.question || "").slice(0, HUNTER_CHAT.inputMax), opts.memory));
  let usd = 0;
  for (let round = 1; round <= HUNTER_CHAT.maxRounds; round++) {
    const cap = capCheck(spentNow(readLink(store), now())); if (!cap.ok) return back({ ...capFail(cap.reason), usd, rounds: round - 1 });
    opts.onRound?.(round);
    const req = buildChatRequest(key, model, H, { last: round === HUNTER_CHAT.maxRounds }), ctl = new AbortController();
    const outer = opts.signal, stop = () => ctl.abort(); if (outer) { if (outer.aborted) return back({ ok: false, kind: "aborted", message: "Closed.", usd, rounds: round - 1 }); outer.addEventListener("abort", stop, { once: true }); }
    let idle = null, timedOut = false; const arm = () => { clearTimeout(idle); idle = setTimeout(() => { timedOut = true; ctl.abort(); }, opts.idleMs || HUNTER_CHAT.idleMs); };
    const total = setTimeout(() => { timedOut = true; ctl.abort(); }, opts.totalMs || HUNTER_CHAT.totalMs);
    const done = () => { clearTimeout(idle); clearTimeout(total); outer?.removeEventListener?.("abort", stop); };
    const acc = newAssembly(); let res;
    arm();
    try { res = await doFetch(req.url, { ...req.init, signal: ctl.signal }); }
    catch (e) { done(); if (outer?.aborted) return back({ ok: false, kind: "aborted", message: "Closed.", usd, rounds: round }); return back({ ...(timedOut || e?.name === "AbortError" ? timeoutFail(opts.idleMs) : networkFail()), usd, rounds: round }); }
    const status = Number(res.status) || 0;
    if (!res.ok || status >= 400) { let data = null; try { data = await res.json(); } catch { data = null; } done(); return back({ ...httpFail(status, data, key), usd, rounds: round }); }
    let broke = null;
    try { await readSse(res, acc, { onChunk: arm, onText: opts.onText }); } catch (e) { broke = e; }
    done();
    // the spend first: whatever usage came back was billed, even when the reading broke off
    if (acc.message || Object.keys(acc.usage).length) { const c = talkCost(model, acc.usage); usd += c.usd; convo.usd += c.usd; writeLink(recordSpend(readLink(store), c.usd, now()), store); }
    if (broke) { if (outer?.aborted) return back({ ok: false, kind: "aborted", message: "Closed.", usd, rounds: round }); return back({ ...(timedOut ? timeoutFail(opts.idleMs) : networkFail()), usd, rounds: round }); }
    if (acc.error) return back({ ok: false, kind: "server", message: `The star charts clouded over (${String(acc.error.type || "error").slice(0, 40)}). Try again later.`, usd, rounds: round });
    const msg = acc.message;
    if (!msg || !Array.isArray(msg.content)) return back({ ok: false, kind: "bad-reply", message: "The star charts answered, but not in a form the spider can read.", usd, rounds: round });
    const why = msg.stop_reason; // checked before any content is read
    if (why === "refusal") return back({ ok: false, kind: "refusal", message: HUNTER_CHAT.refusal, usd, rounds: round });
    const calls = msg.content.filter((b) => b?.type === "tool_use");
    if (why === "tool_use" && calls.length) {
      H.push({ role: "assistant", content: msg.content }); // as it came, thinking blocks and all
      H.push({ role: "user", content: toolResults(opts.save, msg.content, acc.badInput) });
      continue;
    }
    if (why === "max_tokens" && calls.length) return back({ ok: false, kind: "cut", message: "The answer ran too long and was cut off before the spider could look anything up. Ask something narrower.", usd, rounds: round });
    H.push({ role: "assistant", content: msg.content });
    const text = msg.content.filter((b) => b?.type === "text" && typeof b.text === "string").map((b) => b.text).join("").trim();
    return { ok: true, kind: "ok", text: text || "…", cut: why === "max_tokens", usd, rounds: round };
  }
  return back({ ok: false, kind: "rounds", message: "The spider lost its thread among the charts. Ask again, more simply.", usd, rounds: HUNTER_CHAT.maxRounds });
}

// ---------------------------------------------------------------- what a question gets first (no network): the local layer
// Returns { kind: "memory", text } | { kind: "offer", text } (key and network: the star charts may be consulted) | { kind: "nokey" |
// "offline", text: "My vision is occluded.", hint }.
// `act` (2026-12-23, the hunt: relic-hunter-run.ts relicTalk, handed in by hunter-watch.ts openTalk): what the spider does itself
// when asked ("what are you hunting?", "hunt the hermit's shrine"), answered first, from memory.
export function firstReply(save, question, { hasKey, online, act = null }) {
  const did = typeof act === "function" ? act(question) : null; if (did?.text) return { kind: "memory", text: did.text, intent: did.intent || "hunt" };
  const local = localAnswer(save, question);
  if (local.ok) return { kind: "memory", text: local.text, intent: local.intent };
  if (!hasKey) return { kind: "nokey", text: LOCAL_VOICE.dark, hint: LOCAL_VOICE.hints.nokey, intent: local.intent };
  if (online === false) return { kind: "offline", text: LOCAL_VOICE.dark, hint: LOCAL_VOICE.hints.offline, intent: local.intent };
  return { kind: "offer", text: `${LOCAL_VOICE.notFromMemory} ${LOCAL_VOICE.offer}`, intent: local.intent };
}

// ---------------------------------------------------------------- the chat log (localStorage, outside the save)
const storeOf = (store) => { if (store) return store; try { return globalThis.localStorage || null; } catch { return null; } };
export function readLog(store) {
  const S = storeOf(store); let raw = null; try { raw = JSON.parse(S?.getItem(HUNTER_CHAT.logKey) || "null"); } catch { raw = null; }
  const list = Array.isArray(raw?.list) ? raw.list.filter((e) => e && typeof e.text === "string" && ["you", "spider", "note"].includes(e.who)) : [];
  return list.slice(-HUNTER_CHAT.logMax);
}
// Appends one entry ({ who: "you" | "spider" | "note", text, from?: "memory" | "charts", hint?, usd? }); the key never goes in. Returns the log.
export function appendLog(entry, store, key) {
  const S = storeOf(store), list = readLog(store), k = key ?? readLink(store).key;
  const e = { who: entry.who, text: redactTalkKey(String(entry.text || "").slice(0, 4000), k), ...(entry.from ? { from: entry.from } : {}), ...(entry.hint ? { hint: redactTalkKey(String(entry.hint).slice(0, 300), k) } : {}), ...(Number.isFinite(entry.usd) ? { usd: entry.usd } : {}) };
  list.push(e); const kept = list.slice(-HUNTER_CHAT.logMax);
  try { S?.setItem(HUNTER_CHAT.logKey, JSON.stringify({ v: HUNTER_CHAT.v, list: kept })); } catch { /* storage full or blocked: the panel still shows it */ }
  return kept;
}
export function clearLog(store) { const S = storeOf(store); try { S?.removeItem(HUNTER_CHAT.logKey); } catch { /* blocked */ } CONVO.now = newConversation(); }
// The Talk header (menus phase 2): one in-world line, only when the spider can't reach its star charts.
export const TALK_HEAD = Object.freeze({ nokey: "Answering from memory. Add a key in Options → Brass spider.", offline: "Offline: answering from memory.", capped: "Today's allowance is spent: answering from memory. See Options → Brass spider." });
export function allowanceText(spent) {
  const C = HUNTER_TALK.caps, left = (a, b) => Math.max(0, a - b);
  return `today ${left(C.messagesPerDay, spent.messagesToday)} of ${C.messagesPerDay} requests and ${usdText(left(C.usdPerDay, spent.usdToday))} of ${usdText(C.usdPerDay)} left`;
}

// ---------------------------------------------------------------- the panel (DOM; built when opened)
const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const btn = (text, onClick, cls = "") => { const b = el("button", cls, text); b.type = "button"; b.onclick = onClick; return b; };
let OPEN = null;
const DARK = new Set(["nokey", "offline", "network", "timeout"]); // no key, offline, no connection: "My vision is occluded."
// Opens the Talk panel. `ctx`: { save, memory: () => ({ text, hash }) }. Returns the dialog.
export function openHunterChat(ctx, store) {
  if (OPEN?.isConnected) { OPEN.close(); }
  const dlg = el("dialog", "hunter-chat"); dlg.setAttribute("aria-label", "Talk with the brass spider");
  const voice = chatVoice({ store });
  const head = el("div", "hunter-chat-head"), title = el("strong", "", "The brass spider"), close = btn("✕", () => dlg.close(), "close");
  close.setAttribute("aria-label", "Close");
  const mute = btn("", () => { voice.set(!voice.on()); refresh(); }, "hunter-voice-toggle"); mute.hidden = !voice.supported();
  head.append(title, el("span", "hunter-chat-spacer"), mute, close);
  const meta = el("small", "hunter-chat-meta"), log = el("div", "hunter-chat-log"); log.setAttribute("aria-live", "polite");
  const form = el("form", "hunter-chat-form"), input = el("input"), send = el("button", "", "Send");
  input.type = "text"; input.maxLength = HUNTER_CHAT.inputMax; input.placeholder = "Ask the spider…"; input.autocomplete = "off"; input.setAttribute("aria-label", "Your question"); send.type = "submit";
  const Rec = recognitionOf(), mic = Rec ? el("button", "hunter-mic", "Hold to talk") : null;
  if (mic) { mic.type = "button"; mic.setAttribute("aria-label", "Hold to talk"); form.append(input, mic, send); } else form.append(input, send);
  const foot = el("div", "hunter-chat-foot"), clear = btn("Clear", () => { clearLog(store); log.textContent = ""; refresh(); });
  foot.append(clear, el("small", "", "Kept only on this device, never in your save."));
  dlg.append(head, meta, log, form, foot);
  let ctl = null, busy = false;
  const online = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false);
  const refresh = () => {
    const rec = readLink(store), s = spentNow(rec);
    // Menus phase 2 (no machinery in the fiction): the header says only why the spider can't consult its charts, if it can't;
    // the model, the requests and the money left live with the key in Options → Brass spider (hunter-link.ts spendText).
    const capped = rec.key && !capCheck(s).ok;
    meta.textContent = !rec.key ? TALK_HEAD.nokey : !online() ? TALK_HEAD.offline : capped ? TALK_HEAD.capped : ""; meta.hidden = !meta.textContent;
    send.disabled = busy; input.disabled = busy; if (mic) mic.disabled = busy;
    const v = voice.on(); mute.textContent = v ? "Voice on" : "Voice off"; mute.setAttribute("aria-pressed", String(v)); mute.title = v ? "Mute the spider" : "Let the spider speak";
  };
  // Presentation polish (2026-12-12): a new bubble eases in (`enter`, styles.css; none for the log restored on opening, none under
  // Reduced Motion); the log follows the newest line only while the reader is at its foot (scrolled up to reread, it stays put);
  // a streamed reply is written at most once a frame (requestAnimationFrame) and its finished bubble takes the stream's place, so
  // nothing jumps.
  const atFoot = () => log.scrollHeight - log.scrollTop - log.clientHeight < 48;
  const toFoot = (force = false) => { if (force || atFoot()) log.scrollTop = log.scrollHeight; };
  const show = (e, { enter = true, replace = null } = {}) => {
    const follow = atFoot(), d = el("div", `hunter-msg ${e.who}${enter && !replace ? " enter" : ""}`), p = el("p", "", e.text); d.append(p);
    if (e.hint) d.append(el("small", "hunter-msg-hint", e.hint));
    if (e.who === "spider" && e.from) d.append(el("small", "hunter-msg-tag", e.from === "memory" ? "answered from memory, no cost" : `from the star charts · ${usdText(e.usd || 0)}`));
    if (replace?.isConnected && typeof replace.replaceWith === "function") replace.replaceWith(d); else log.append(d);
    toFoot(follow || e.who === "you"); return d; // her own question always brings the log to its foot
  };
  const say = (entry, opts) => { const text = redactTalkKey(appendLog(entry, store).at(-1)?.text ?? entry.text); if (entry.who === "spider") voice.say(text); return show({ ...entry, text }, opts); };
  const consult = async (question, offerRow) => {
    if (busy) return; busy = true; offerRow?.remove(); voice.cancel(); refresh();
    const live = show({ who: "spider", text: LOCAL_VOICE.reading }), p = live.querySelector("p"); live.classList.add("pending");
    ctl = new AbortController(); const rec = readLink(store);
    let latest = "", frame = 0; const raf = globalThis.requestAnimationFrame, caf = globalThis.cancelAnimationFrame;
    const paint = () => { frame = 0; const follow = atFoot(); if (live.classList.contains("pending")) { live.classList.remove("pending"); live.classList.add("streaming"); } p.textContent = latest; toFoot(follow); };
    const onText = (t) => { latest = t; if (typeof raf !== "function") { paint(); return; } if (!frame) frame = raf(paint); }; // at most one write a frame
    let out; try { out = await askStarCharts({ key: rec.key, model: rec.model, question, memory: ctx.memory?.() || null, save: ctx.save, online: online(), signal: ctl.signal, onText }, store); }
    catch { out = { ok: false, message: "The star charts failed unexpectedly." }; }
    if (frame && typeof caf === "function") caf(frame); frame = 0;
    ctl = null; busy = false;
    if (out.kind !== "aborted" && dlg.open) { const at = { replace: live }; if (out.ok) say({ who: "spider", text: `${out.text}${out.cut ? " (cut short)" : ""}`, from: "charts", usd: out.usd }, at); else if (DARK.has(out.kind)) say({ who: "spider", text: LOCAL_VOICE.dark, hint: out.kind === "nokey" ? LOCAL_VOICE.hints.nokey : out.kind === "offline" ? LOCAL_VOICE.hints.offline : `No connection. ${out.message}` }, at);
      else say({ who: "note", text: out.message }, at); }
    live.remove(); // replaced above, or (closed, aborted) simply gone
    refresh(); if (dlg.open) input.focus();
  };
  const ask = (q) => {
    q = String(q || "").trim().slice(0, HUNTER_CHAT.inputMax); if (!q || busy) return; input.value = "";
    voice.cancel(); say({ who: "you", text: q });
    const rec = readLink(store), r = firstReply(ctx.save, q, { hasKey: !!rec.key, online: online(), act: ctx.act });
    if (r.kind === "memory") say({ who: "spider", text: r.text, from: "memory" });
    else if (r.kind === "offer") { say({ who: "spider", text: r.text }); const row = el("div", "hunter-chat-offer enter"); row.append(btn("Consult the star charts", () => consult(q, row))); log.append(row); toFoot(true); }
    else say({ who: "spider", text: r.text, hint: r.hint });
    refresh();
  };
  form.onsubmit = (ev) => { ev.preventDefault(); ask(input.value); };
  // Hold to talk: press and hold to listen (interim words shown in the input), release to send. The browser asks for the microphone
  // on the first press; offline, a denied microphone or a recognition error gets "My vision is occluded." and a plain hint.
  let hold = null;
  const micOff = () => { if (mic) { mic.classList.remove("listening"); mic.textContent = "Hold to talk"; } input.placeholder = "Ask the spider…"; form.classList.remove("listening"); };
  const micStart = (ev) => {
    ev?.preventDefault?.(); if (!mic || busy || hold) return;
    voice.cancel(); const typed = input.value;
    hold = holdToTalk({ online: online(), lang: (typeof navigator !== "undefined" && navigator.language) || "en-US",
      onInterim: (t) => { input.value = t; },
      onDone: (t) => { hold = null; micOff(); ask(t); },
      onFail: (hint) => { hold?.abort?.(); hold = null; micOff(); input.value = typed; say({ who: "spider", text: LOCAL_VOICE.dark, hint }); },
      onEnd: () => { hold = null; micOff(); },
    });
    if (hold?.started) { mic.classList.add("listening"); mic.textContent = "Listening…"; input.value = ""; input.placeholder = "Listening…"; form.classList.add("listening"); } else hold = null;
  };
  const micStop = (ev) => { ev?.preventDefault?.(); hold?.stop(); };
  if (mic) {
    mic.addEventListener("pointerdown", (ev) => { try { mic.setPointerCapture?.(ev.pointerId); } catch { /* not a pointer we own */ } micStart(ev); });
    for (const t of ["pointerup", "pointercancel"]) mic.addEventListener(t, micStop);
    mic.addEventListener("keydown", (ev) => { if ((ev.key === " " || ev.key === "Enter") && !ev.repeat) micStart(ev); });
    mic.addEventListener("keyup", (ev) => { if (ev.key === " " || ev.key === "Enter") micStop(ev); });
    mic.addEventListener("contextmenu", (ev) => ev.preventDefault()); // a long press would open the browser's menu
  }
  const onHide = () => { voice.cancel(); hold?.abort(); }, onVisible = () => { if (document.hidden) onHide(); };
  const onNet = () => refresh();
  addEventListener("online", onNet); addEventListener("offline", onNet); addEventListener("pagehide", onHide); document.addEventListener?.("visibilitychange", onVisible);
  dlg.addEventListener("close", () => { ctl?.abort(); voice.cancel(); hold?.abort(); removeEventListener("online", onNet); removeEventListener("offline", onNet); removeEventListener("pagehide", onHide); document.removeEventListener?.("visibilitychange", onVisible); dlg.remove(); if (OPEN === dlg) OPEN = null; });
  for (const e of readLog(store)) show(e, { enter: false });
  if (!log.childElementCount) show({ who: "spider", text: "I'm here. Ask me what something does, whether two things work together, about your build, your quests or what we have found. What I don't know from memory, I can read in the star charts." });
  refresh(); document.body.append(dlg); OPEN = dlg;
  if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
  toFoot(true); // the newest line in view on opening
  input.focus();
  return dlg;
}
