// Relic Hunter "Talk", the voice (docs/hunter-talk-design.md; Tim, 2026-12-12): spoken replies through speechSynthesis and hold to
// talk through SpeechRecognition, both stubbed here, with a tiny fake DOM for the Talk panel and the Companion rows. Proves the
// settings round trip (outside the save) and the missing-voice fallback, the text cleaned before speaking, speech cancelled when the
// panel closes, the game pauses, the page hides and a new question is sent, a recognised question routed through firstReply with no
// fetch for a local intent, offline and recognition errors giving "My vision is occluded." with a plain hint, and the row and the mic
// hidden when the browser has neither.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// ---------------------------------------------------------------- a tiny DOM (only what the panel and the rows use)
class El extends EventTarget {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null; this._text = ""; this.className = ""; this.attrs = {}; this.style = {}; this.dataset = {}; this.hidden = false; this.value = ""; this.disabled = false; this.scrollTop = 0; this.scrollHeight = 0; this.open = false; }
  get classList() { const me = this, list = () => me.className.split(/\s+/).filter(Boolean); return { add: (...c) => { me.className = [...new Set([...list(), ...c])].join(" "); }, remove: (...c) => { me.className = list().filter((x) => !c.includes(x)).join(" "); }, contains: (c) => list().includes(c) }; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); }
  set textContent(v) { for (const c of this.children) c.parentNode = null; this.children = []; this._text = String(v); }
  append(...nodes) { for (let n of nodes) { if (typeof n === "string") { const t = new El("#text"); t._text = n; n = t; } n.parentNode?.children.splice(n.parentNode.children.indexOf(n), 1); n.parentNode = this; this.children.push(n); } }
  remove() { if (this.parentNode) { this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; } }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === document.body; }
  get childElementCount() { return this.children.filter((c) => c.tagName !== "#TEXT").length; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; }
  focus() {} setPointerCapture() {}
  showModal() { this.open = true; } close() { if (!this.open) return; this.open = false; this.dispatchEvent(new Event("close")); }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  find(pred) { return this.all().find(pred) || null; }
  querySelector(sel) { return this.find((e) => (sel.startsWith(".") ? e.classList.contains(sel.slice(1)) : e.tagName === sel.toUpperCase())); }
}
const doc = new EventTarget(); doc.body = new El("body"); doc.hidden = false; doc.createElement = (t) => new El(t);
globalThis.document = doc;
const win = new EventTarget(); globalThis.addEventListener = win.addEventListener.bind(win); globalThis.removeEventListener = win.removeEventListener.bind(win);
const setOnline = (on) => Object.defineProperty(globalThis.navigator, "onLine", { value: on, configurable: true });
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };

// ---------------------------------------------------------------- the speech stubs
const VOICES = [{ voiceURI: "lilt-en-GB", name: "Lilting Lady", lang: "en-GB", localService: true }, { voiceURI: "deep-en-US", name: "Deep", lang: "en-US", localService: true }, { voiceURI: "fr", name: "Amélie", lang: "fr-FR", localService: false }];
const SP = { spoken: [], cancels: 0, voices: VOICES };
class Utterance { constructor(text) { this.text = text; } }
function installSynth() {
  const synth = new EventTarget(); Object.assign(synth, { paused: false, speak: (u) => SP.spoken.push(u), cancel: () => { SP.cancels++; }, getVoices: () => SP.voices, resume() {} });
  globalThis.speechSynthesis = synth; globalThis.SpeechSynthesisUtterance = Utterance; return synth;
}
const RECS = [];
class FakeRecognition { constructor() { RECS.push(this); } start() { this.started = true; } stop() { this.stopped = true; this.onend?.(); } abort() { this.aborted = true; this.onend?.(); } }
const result = (text, isFinal) => ({ results: [Object.assign([{ transcript: text }], { isFinal })] });
installSynth(); globalThis.webkitSpeechRecognition = FakeRecognition;

let fetches = 0;
globalThis.fetch = () => { fetches++; return Promise.reject(new Error("no network in tests")); };
const V = await import("../src/hunter-voice.ts");
const C = await import("../src/hunter-chat.ts");
const L = await import("../src/hunter-link.ts");
const { freshSave } = await import("../src/types.ts");
const atLoad = { spoken: SP.spoken.length, cancels: SP.cancels, recs: RECS.length, fetches };
const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const KEY = "sk-ant-api03-TESTKEYabcdefghijklmnopqrstuvwxyz0123456789-WXYZ";
const OCCLUDED = "My vision is occluded.";

const ownedSave = () => { const s = freshSave(); s.seed = "TALK-VOICE-1"; s.relicHunt.spider.owned = true; return s; };
const reset = () => { store.clear(); SP.spoken.length = 0; SP.cancels = 0; SP.voices = VOICES; RECS.length = 0; fetches = 0; setOnline(true); C.CONVO.now = C.newConversation(); V.stopSpiderVoice({ force: true }); SP.cancels = 0; };
const openPanel = (save = ownedSave()) => { const dlg = C.openHunterChat({ save, memory: () => null }); const q = (cls) => dlg.find((e) => e.classList.contains(cls)); return { dlg, form: q("hunter-chat-form"), input: dlg.find((e) => e.tagName === "INPUT"), mic: q("hunter-mic"), mute: q("hunter-voice-toggle"), log: q("hunter-chat-log") }; };
const ask = (p, text) => { p.input.value = text; p.form.onsubmit({ preventDefault() {} }); };
const spiderLines = (p) => p.log.children.filter((c) => c.classList.contains("spider")).map((c) => c.children[0].textContent);
const press = (mic, type) => mic.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId: 1 }));
const row = (title, note, ...controls) => { const r = new El("div"); r.className = "setting-row"; r.title = title; r.note = note; r.append(...controls); return r; };

test("the settings live outside the save, round-trip, clamp, and fall back to the default voice when the saved one is missing", () => {
  reset();
  assert.deepEqual(V.readVoice(), { v: 1, on: false, voiceURI: "", pitch: 1, rate: 1 }); // off by default
  V.writeVoice({ on: true, voiceURI: "lilt-en-GB", pitch: 1.3, rate: 0.8 });
  assert.deepEqual(JSON.parse(store.get(V.HUNTER_VOICE.storageKey)), { v: 1, on: true, voiceURI: "lilt-en-GB", pitch: 1.3, rate: 0.8 });
  assert.deepEqual(V.readVoice(), { v: 1, on: true, voiceURI: "lilt-en-GB", pitch: 1.3, rate: 0.8 });
  assert.equal(V.HUNTER_VOICE.storageKey, "ic-hunter-voice-v1");
  assert.deepEqual(V.normalizeVoice({ on: "yes", voiceURI: 7, pitch: 99, rate: -3 }), { v: 1, on: false, voiceURI: "", pitch: V.HUNTER_VOICE.pitch.max, rate: V.HUNTER_VOICE.rate.min });
  store.set(V.HUNTER_VOICE.storageKey, "{broken"); assert.equal(V.readVoice().on, false);
  // the saved voice is used; a missing one falls back to the default (no voice set on the utterance)
  V.writeVoice({ voiceURI: "lilt-en-GB" });
  assert.equal(V.speakText("Hello there."), 1); assert.equal(SP.spoken[0].voice.voiceURI, "lilt-en-GB"); assert.equal(SP.spoken[0].lang, "en-GB"); assert.equal(SP.spoken[0].pitch, 1); assert.equal(SP.spoken[0].pitch, V.readVoice().pitch);
  V.writeVoice({ voiceURI: "gone-voice", pitch: 1.2, rate: 1.1 }); SP.spoken.length = 0;
  assert.deepEqual(V.pickVoice(VOICES, "gone-voice"), { voice: null, missing: true });
  V.speakText("Hello again."); assert.equal(SP.spoken[0].voice, undefined); assert.equal(SP.spoken[0].pitch, 1.2); assert.equal(SP.spoken[0].rate, 1.1);
  // nothing of it reaches the save
  for (const f of ["src/types.ts", "src/persistence.ts"]) assert.ok(!src(f).includes("ic-hunter-voice"), f);
});

test("text is cleaned of markdown and symbols before it is spoken, and queued in sentence-sized pieces", () => {
  reset();
  const said = V.speakableText("## Verdict\n**Cripple Vortex** does *not* feed `Wellspring Ground` → it moves with you.\n- see [the codex](https://example.com/x) <b>now</b>\n> 3.5 damage × 2 ✕ ★");
  assert.equal(said, "Verdict Cripple Vortex does not feed Wellspring Ground to it moves with you. see the codex now 3.5 damage and 2");
  assert.ok(!/[*`#\[\]<>★✕→]|https?:/.test(said));
  assert.deepEqual(V.speechChunks("One. Two point 3.5 stays whole! Three?"), ["One.", "Two point 3.5 stays whole!", "Three?"]);
  const long = `${"word ".repeat(80).trim()}.`; for (const c of V.speechChunks(long)) assert.ok(c.length <= V.HUNTER_VOICE.chunkMax + 1, c.length);
  assert.equal(V.speakText("**   **"), 0); assert.equal(SP.spoken.length, 0);
  V.speakText("**Hello.** Next `line`."); assert.deepEqual(SP.spoken.map((u) => u.text), ["Hello.", "Next line."]);
});

test("with Spider voice on, every spider reply in the panel is spoken (memory, the occluded line, the offer); off, none is", () => {
  reset();
  let p = openPanel(); ask(p, "my build"); assert.equal(SP.spoken.length, 0, "off by default: silent"); p.dlg.close();
  V.writeVoice({ on: true }); reset(); V.writeVoice({ on: true });
  p = openPanel(); assert.equal(SP.spoken.length, 0, "the greeting and the old log are not read aloud");
  ask(p, "my build"); assert.ok(SP.spoken.length >= 1); assert.match(SP.spoken[0].text, /^Level \d+/); assert.ok(!SP.spoken.some((u) => /my build/.test(u.text)), "Tim's own words are not spoken");
  SP.spoken.length = 0; ask(p, "tell me a riddle about the moon"); // no key: the occluded line, the hint not spoken
  assert.deepEqual(SP.spoken.map((u) => u.text), [OCCLUDED]);
  L.saveKey(KEY); SP.spoken.length = 0; ask(p, "tell me a riddle about the moon");
  assert.equal(SP.spoken.map((u) => u.text).join(" "), "I don't know that one from memory. Shall I consult the star charts?");
  assert.equal(fetches, 0, "nothing was sent");
  // the panel's toggle mutes and unmutes (the same setting as Options)
  assert.equal(p.mute.textContent, "Voice on"); p.mute.onclick(); assert.equal(V.readVoice().on, false); assert.equal(p.mute.textContent, "Voice off");
  SP.spoken.length = 0; ask(p, "my build"); assert.equal(SP.spoken.length, 0);
  p.dlg.close();
});

test("a star-charts reply is spoken once its stream ends", async () => {
  reset(); V.writeVoice({ on: true }); L.saveKey(KEY);
  const sse = (events) => events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
  const body = sse([{ type: "message_start", message: { id: "m", type: "message", role: "assistant", content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 1 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }, { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "The moon **listens**. " } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "So do I." } }, { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 8 } }, { type: "message_stop" }]);
  globalThis.fetch = async () => { fetches++; return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } }); };
  try {
    const p = openPanel(); ask(p, "tell me a riddle about the moon"); SP.spoken.length = 0;
    const consult = p.log.find((e) => e.tagName === "BUTTON" && e.textContent === "Consult the star charts");
    assert.ok(consult); consult.onclick(); assert.equal(SP.spoken.length, 0, "nothing spoken while it streams");
    for (let i = 0; i < 50 && !SP.spoken.length; i++) await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(SP.spoken.map((u) => u.text), ["The moon listens.", "So do I."]); assert.equal(fetches, 1);
    p.dlg.close();
  } finally { globalThis.fetch = () => { fetches++; return Promise.reject(new Error("no network in tests")); }; }
});

test("speech is cancelled when the panel closes, the game pauses, the page hides and a new question is sent", () => {
  reset(); V.writeVoice({ on: true });
  let p = openPanel(); ask(p, "my build"); const c0 = SP.cancels;
  ask(p, "open quests"); assert.ok(SP.cancels > c0, "a new question stops the last reply");
  const c1 = SP.cancels; p.dlg.close(); assert.ok(SP.cancels > c1, "closing the panel stops it");
  p = openPanel(); ask(p, "my build"); const c2 = SP.cancels;
  doc.hidden = true; doc.dispatchEvent(new Event("visibilitychange")); doc.hidden = false; assert.ok(SP.cancels > c2, "the page going to the background stops it");
  ask(p, "my build"); const c3 = SP.cancels; win.dispatchEvent(new Event("pagehide")); assert.ok(SP.cancels > c3, "pagehide stops it");
  ask(p, "my build"); const c4 = SP.cancels; assert.equal(V.stopSpiderVoice(), true); assert.equal(SP.cancels, c4 + 1, "main.ts pause() calls this");
  assert.equal(V.stopSpiderVoice(), false, "with nothing spoken since, a pause leaves speechSynthesis alone"); assert.equal(SP.cancels, c4 + 1);
  p.dlg.close();
  const main = src("src/main.ts"), pause = main.slice(main.indexOf("function pause("), main.indexOf("function pauseForOverlay("));
  assert.match(pause, /stopSpiderVoice\(\)/, "the game's pause stops the spider's voice");
});

test("hold to talk: interim words show while listening; on release the question goes through firstReply (no fetch for a local intent)", () => {
  reset(); L.saveKey(KEY); V.writeVoice({ on: true });
  const p = openPanel(); assert.ok(p.mic, "the mic button is there"); assert.equal(RECS.length, 0, "no recognition (and no mic prompt) before the first press");
  ask(p, "my build"); SP.spoken.length = 0; const c0 = SP.cancels;
  press(p.mic, "pointerdown"); assert.equal(RECS.length, 1); const rec = RECS[0];
  assert.ok(rec.started); assert.equal(rec.interimResults, true); assert.ok(SP.cancels > c0, "pressing the mic stops the spider talking");
  assert.ok(p.mic.classList.contains("listening"));
  rec.onresult(result("open", false)); assert.equal(p.input.value, "open");
  rec.onresult(result("open quests", true)); assert.equal(p.input.value, "open quests");
  const before = p.log.childElementCount;
  press(p.mic, "pointerup"); assert.ok(rec.stopped);
  assert.ok(!p.mic.classList.contains("listening")); assert.equal(p.input.value, "");
  const added = p.log.children.slice(before);
  assert.equal(added[0].children[0].textContent, "open quests"); assert.ok(added[0].classList.contains("you"));
  assert.equal(added[1].find((e) => e.classList.contains("hunter-msg-tag"))?.textContent, "answered from memory, no cost");
  assert.equal(fetches, 0, "a local intent costs nothing, key or no key"); assert.ok(SP.spoken.length >= 1, "and the answer is spoken");
  // a release with nothing heard sends nothing
  const n = p.log.childElementCount; press(p.mic, "pointerdown"); press(p.mic, "pointerup"); assert.equal(p.log.childElementCount, n);
  p.dlg.close();
});

test("offline, a denied mic or a recognition error: 'My vision is occluded.' and a plain hint", () => {
  reset();
  const p = openPanel(); setOnline(false);
  press(p.mic, "pointerdown"); assert.equal(RECS.length, 0, "offline: recognition is not started");
  assert.equal(spiderLines(p).at(-1), OCCLUDED);
  assert.equal(p.log.children.at(-1).find((e) => e.classList.contains("hunter-msg-hint")).textContent, "Voice input needs a connection.");
  setOnline(true);
  for (const [error, hint] of [["network", V.HUNTER_VOICE.hints.offline], ["not-allowed", V.HUNTER_VOICE.hints.denied], ["no-speech", V.HUNTER_VOICE.hints.nothing], ["language-not-supported", V.HUNTER_VOICE.hints.failed]]) {
    press(p.mic, "pointerdown"); const rec = RECS.at(-1); rec.onresult(result("half a", false)); rec.onerror({ error });
    assert.equal(spiderLines(p).at(-1), OCCLUDED, error); assert.equal(p.log.children.at(-1).find((e) => e.classList.contains("hunter-msg-hint")).textContent, hint, error);
    assert.ok(!p.mic.classList.contains("listening")); press(p.mic, "pointerup");
    assert.ok(!p.log.children.some((c) => c.classList.contains("you") && /half a/.test(c.textContent)), "nothing half-heard is sent");
  }
  assert.equal(fetches, 0);
  p.dlg.close(); assert.equal(RECS.at(-1).aborted ?? true, true);
});

test("the Companion voice rows: picker from getVoices (async and empty lists), sliders, Hear it, and the fallback note", () => {
  reset(); const synth = globalThis.speechSynthesis;
  const page = new El("div"); doc.body.append(page); // the Options page the rows sit on (a closed page drops its voiceschanged listener)
  SP.voices = []; let rows = V.voiceRows(row); page.append(...rows);
  const flat = () => rows.flatMap((r) => [r, ...r.all()]);
  let pick = flat().find((e) => e.tagName === "SELECT"), note = flat().find((e) => e.classList.contains("hunter-voice-note"));
  assert.deepEqual(rows.filter((r) => r.title).map((r) => r.title), ["Spider voice", "Voice", "Pitch", "Rate"]);
  assert.equal(pick.children.length, 1); assert.match(note.textContent, /No voices listed yet/);
  SP.voices = VOICES; synth.dispatchEvent(new Event("voiceschanged"));
  assert.deepEqual(pick.children.map((o) => o.value), ["", "deep-en-US", "lilt-en-GB", "fr"], "the page's language first, then by name");
  const toggle = flat().find((e) => e.tagName === "INPUT" && e.type === "checkbox"); assert.equal(toggle.checked, false);
  toggle.checked = true; toggle.onchange(); assert.equal(V.readVoice().on, true);
  pick.value = "lilt-en-GB"; pick.onchange(); assert.equal(V.readVoice().voiceURI, "lilt-en-GB");
  const [pitch, rate] = flat().filter((e) => e.type === "range"); pitch.value = "1.4"; pitch.oninput(); rate.value = "0.7"; rate.oninput();
  assert.deepEqual(V.readVoice(), { v: 1, on: true, voiceURI: "lilt-en-GB", pitch: 1.4, rate: 0.7 });
  const hear = flat().find((e) => e.tagName === "BUTTON" && e.textContent === "Hear it"); hear.onclick();
  assert.equal(SP.spoken.map((u) => u.text).join(" "), V.HUNTER_VOICE.preview); assert.equal(SP.spoken[0].voice.voiceURI, "lilt-en-GB"); assert.equal(SP.spoken[0].pitch, 1.4);
  // a saved voice the device no longer has: the picker shows the default and says so
  V.writeVoice({ voiceURI: "gone" }); rows = V.voiceRows(row);
  pick = flat().find((e) => e.tagName === "SELECT"); note = flat().find((e) => e.classList.contains("hunter-voice-note"));
  assert.equal(pick.value, ""); assert.match(note.textContent, /not on this device; the default voice speaks/);
  page.remove(); SP.voices = []; synth.dispatchEvent(new Event("voiceschanged")); assert.equal(pick.children.length, 4, "a closed page is no longer refilled");
  // the rows sit on the Companion page once the spider is owned, beside Talk, with no key needed
  const watch = src("src/hunter-watch.ts"); assert.ok(watch.indexOf("voiceRows(row)") > watch.indexOf("if (!owned) {"));
});

test("unsupported: no speechSynthesis hides the row (a short note) and the panel's toggle; no recognition hides the mic", () => {
  reset();
  const synth = globalThis.speechSynthesis; delete globalThis.speechSynthesis; delete globalThis.webkitSpeechRecognition;
  try {
    const rows = V.voiceRows(row); assert.equal(rows.length, 1); assert.match(rows[0].note, /no speech voices/); assert.equal(rows[0].all().filter((e) => e.tagName !== "#TEXT").length, 0);
    assert.equal(V.speakText("Hello."), 0); assert.equal(V.chatVoice().on(), false);
    V.writeVoice({ on: true });
    const p = openPanel(); assert.equal(p.mic, null, "no mic button"); assert.equal(p.mute.hidden, true);
    ask(p, "my build"); assert.equal(SP.spoken.length, 0); assert.equal(spiderLines(p).length >= 1, true);
    assert.equal(V.holdToTalk({}).started, false);
    p.dlg.close();
  } finally { globalThis.speechSynthesis = synth; globalThis.webkitSpeechRecognition = FakeRecognition; }
  // the standard name works too
  globalThis.SpeechRecognition = FakeRecognition; delete globalThis.webkitSpeechRecognition;
  try { assert.equal(V.recognitionOf(), FakeRecognition); } finally { delete globalThis.SpeechRecognition; globalThis.webkitSpeechRecognition = FakeRecognition; }
});

test("nothing at load: no speech, no recognition, no fetch; the module is built, precached and kept out of the Proving Ground", () => {
  assert.deepEqual(atLoad, { spoken: 0, cancels: 0, recs: 0, fetches: 0 }, "importing the plugin does nothing");
  const s = src("src/hunter-voice.ts");
  assert.ok(!/fetch\(/.test(s), "no network of its own"); assert.ok(!/\bsave\.[A-Za-z]/.test(s), "never reads or writes the save");
  const build = src("scripts/build.mjs"), sw = src("sw.js"), pg = src("proving-ground/sw.js");
  assert.ok(build.includes("'hunter-voice'")); assert.match(sw, /"\.\/src\/hunter-voice\.js\?v=\d+"/); assert.match(pg, /"\.\.\/src\/hunter-voice\.js\?v=\d+"/);
  for (const f of ["proving-ground.ts", "proving-ground-mobile.ts"]) { let t = ""; try { t = src(`src/${f}`); } catch { continue; } assert.ok(!t.includes("hunter-voice"), f); }
  const css = src("styles.css"); assert.match(css, /body\.reduce-motion \.hunter-chat-form \.hunter-mic\.listening\{animation:none/); assert.match(css, /prefers-reduced-motion: reduce\)\{\.hunter-chat-form \.hunter-mic\.listening\{animation:none/);
});

// Presentation polish (2026-12-12): the panel's motion classes and the hold-to-talk state, and the CSS that carries them.
test("polish: restored lines do not animate in, new ones do; hold to talk marks the form while it listens; the styles keep one mic width and calm motion", () => {
  reset(); C.appendLog({ who: "you", text: "kept from before" }); C.appendLog({ who: "spider", text: "an old answer", from: "memory" });
  const p = openPanel(), msgs = () => p.log.children.filter((c) => c.classList.contains("hunter-msg"));
  assert.ok(msgs().length >= 2 && msgs().every((c) => !c.classList.contains("enter")), "the log restored on opening does not animate");
  p.input.value = "what does mire walk do"; p.form.onsubmit({ preventDefault() {} });
  const fresh = msgs().slice(2); assert.ok(fresh.length >= 2 && fresh.every((c) => c.classList.contains("enter")), "new lines ease in");
  press(p.mic, "pointerdown"); assert.ok(p.form.classList.contains("listening") && p.mic.classList.contains("listening"));
  RECS.at(-1).onresult(result("hello", true)); press(p.mic, "pointerup"); assert.ok(!p.form.classList.contains("listening") && !p.mic.classList.contains("listening"));
  p.dlg.close();
  const css = src("styles.css");
  assert.match(css, /\.hunter-chat-form \.hunter-mic\{position:relative;min-width:7\.6em/, "Hold to talk and Listening… share one width");
  assert.match(css, /\.hunter-mic\.listening::after\{[^}]*animation:hunter-listen-ring/, "the pulse is a composited ring");
  for (const sel of ["dialog.hunter-chat\\[open\\]", "\\.hunter-msg\\.enter"]) { assert.match(css, new RegExp(`body\\.reduce-motion [^{]*${sel}`), sel); }
  assert.match(css, /\.hunter-chat-form input,\.hunter-chat-form button,\.hunter-chat-offer button\{min-height:44px\}/, "44 px tap targets");
});
