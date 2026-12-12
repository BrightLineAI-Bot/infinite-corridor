// Relic Hunter "Talk", phase 6 (built ahead of 4 and 5): the spider's voice (docs/hunter-talk-design.md; Tim, 2026-12-12: "we'll just go with what we got").
// Two browser features, both free and on the device, neither touching the API key:
//   - spoken replies: the Web Speech API's speechSynthesis, with a voice Tim picks from the phone's own list, and pitch and rate;
//   - hold to talk: SpeechRecognition (webkitSpeechRecognition on Android Chrome). Recognition is the browser's own; on Android it
//     usually needs a connection. The recognised text goes through the chat's firstReply like typed text, so memory answers cost nothing.
// The settings live in localStorage under HUNTER_VOICE.storageKey, never in the save. Nothing here runs at load or in the game loop:
// speech starts from a reply or the "Hear it" button, the microphone only while the button is held (the browser asks for it on the
// first press). Never imported by the Proving Ground.

const f = Object.freeze;
export const HUNTER_VOICE = f({
  v: 1,
  storageKey: "ic-hunter-voice-v1", // localStorage: { v, on, voiceURI, pitch, rate } (never the save)
  pitch: f({ min: 0.5, max: 1.6, step: 0.05, def: 1 }),
  rate: f({ min: 0.6, max: 1.5, step: 0.05, def: 1 }),
  chunkMax: 220, // characters of one utterance: long ones stop part way on some Chrome builds, so a reply is queued sentence by sentence
  speakMax: 4000, // characters of one reply spoken at most
  preview: "Tick, tick. I am here, Wayfarer, and this is how I sound.",
  hints: f({
    offline: "Voice input needs a connection.",
    denied: "The microphone is blocked. Allow it for this game in the browser's site settings.",
    nothing: "Nothing was heard. Hold the button while you speak.",
    failed: "Voice input did not work this time.",
  }),
});

// ---------------------------------------------------------------- the settings (localStorage; every access wrapped)
const storeOf = (store) => { if (store) return store; try { return globalThis.localStorage || null; } catch { return null; } };
const clamp = (v, r) => { const n = Number(v); return Number.isFinite(n) ? Math.min(r.max, Math.max(r.min, n)) : r.def; };
export function normalizeVoice(raw) {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return { v: HUNTER_VOICE.v, on: r.on === true, voiceURI: typeof r.voiceURI === "string" ? r.voiceURI.slice(0, 300) : "", pitch: clamp(r.pitch, HUNTER_VOICE.pitch), rate: clamp(r.rate, HUNTER_VOICE.rate) };
}
export function readVoice(store) {
  const S = storeOf(store); let raw = null; try { raw = JSON.parse(S?.getItem(HUNTER_VOICE.storageKey) || "null"); } catch { raw = null; }
  return normalizeVoice(raw);
}
// Merges `patch` into the record and stores it. Returns the record (stored or not: a blocked store still works for this page).
export function writeVoice(patch, store) {
  const rec = normalizeVoice({ ...readVoice(store), ...(patch || {}) });
  try { storeOf(store)?.setItem(HUNTER_VOICE.storageKey, JSON.stringify(rec)); } catch { /* blocked or full */ }
  return rec;
}

// ---------------------------------------------------------------- what the browser has
export function synthOf(g = globalThis) {
  try { const s = g.speechSynthesis; return s && typeof s.speak === "function" && typeof s.cancel === "function" && typeof g.SpeechSynthesisUtterance === "function" ? s : null; } catch { return null; }
}
export function recognitionOf(g = globalThis) {
  try { const R = g.SpeechRecognition || g.webkitSpeechRecognition; return typeof R === "function" ? R : null; } catch { return null; }
}
export function listVoices(synth) { try { const v = synth?.getVoices?.(); return Array.isArray(v) ? v.filter((x) => x && typeof x.voiceURI === "string") : []; } catch { return []; } }
// The voice to speak with: the saved one when the device has it; otherwise null (the browser's default voice). `missing`: a voice
// was chosen but is not on this device (or not listed yet).
export function pickVoice(voices, voiceURI) {
  const v = voiceURI ? voices.find((x) => x.voiceURI === voiceURI) || null : null;
  return { voice: v, missing: !!voiceURI && !v };
}
// The picker's order: voices in the page's language first, then by name.
export function sortVoices(voices, lang = "en") {
  const base = String(lang || "en").slice(0, 2).toLowerCase(), mine = (v) => (String(v.lang || "").slice(0, 2).toLowerCase() === base ? 0 : 1);
  return [...voices].sort((a, b) => mine(a) - mine(b) || String(a.name).localeCompare(String(b.name)));
}

// ---------------------------------------------------------------- the words, cleaned for speech
// Markdown and symbols out, prose in: code fences and inline code, links (their text kept), emphasis, headings, quotes, bullets,
// tags and bare URLs. Arrows become words; anything not a letter, digit or ordinary punctuation is dropped.
export function speakableText(text) {
  let t = String(text ?? "").slice(0, HUNTER_VOICE.speakMax * 2);
  t = t.replace(/```[\s\S]*?```/g, " ").replace(/`([^`]*)`/g, "$1");
  t = t.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  t = t.replace(/<[^>]{1,80}>/g, " ").replace(/\bhttps?:\/\/\S+/gi, " ");
  t = t.replace(/^\s{0,3}#{1,6}\s+/gm, "").replace(/^\s{0,3}>\s?/gm, "").replace(/^\s*(?:[-*+•]|\d+[.)])\s+/gm, "");
  t = t.replace(/(\*\*|__|\*|~~)(?=\S)([\s\S]*?\S)\1/g, "$2").replace(/(^|\s)_(\S[^_]*?)_(?=\s|[.,;:!?]|$)/g, "$1$2");
  t = t.replace(/\s*(?:→|->|⇒)\s*/g, " to ").replace(/\s*(?:←|<-)\s*/g, " from ").replace(/\s+×\s+/g, " and ").replace(/\s+&\s+/g, " and ");
  t = t.replace(/[^\p{L}\p{N}\s.,;:!?'"’‘“”()\-–—…%$+/]/gu, " ").replace(/[*_#~|]/g, " ");
  t = t.replace(/\s+([.,;:!?])/g, "$1").replace(/\s+/g, " ").trim();
  return t.slice(0, HUNTER_VOICE.speakMax);
}
// A cleaned text in utterance-sized pieces, cut at sentence ends (then at commas, then at spaces).
export function speechChunks(text, max = HUNTER_VOICE.chunkMax) {
  const out = [], sentences = String(text || "").match(/[\s\S]+?(?:[.!?…]+["'”’)]*(?=\s|$)|$)/g) || []; // "3.5" stays whole
  for (let s of sentences) {
    s = s.trim(); if (!s) continue;
    while (s.length > max) { let cut = s.lastIndexOf(", ", max); if (cut < max / 3) cut = s.lastIndexOf(" ", max); if (cut < max / 3) cut = max; out.push(s.slice(0, cut + 1).trim()); s = s.slice(cut + 1).trim(); }
    if (s) out.push(s);
  }
  return out;
}

// ---------------------------------------------------------------- speaking
const SPOKE = { active: false }; // set while this module may have speech queued, so a pause cancels only the spider's
// Speaks `text` with the saved voice, pitch and rate (or `rec`), queued after anything already speaking. Returns the number of
// utterances queued (0: nothing to say or no speech here).
export function speakText(text, { g = globalThis, store, rec } = {}) {
  const synth = synthOf(g); if (!synth) return 0;
  const r = rec || readVoice(store), parts = speechChunks(speakableText(text)); if (!parts.length) return 0;
  const { voice } = pickVoice(listVoices(synth), r.voiceURI);
  try {
    if (synth.paused) synth.resume?.();
    for (const p of parts) {
      const u = new g.SpeechSynthesisUtterance(p);
      if (voice) { u.voice = voice; if (voice.lang) u.lang = voice.lang; }
      u.pitch = r.pitch; u.rate = r.rate;
      synth.speak(u);
    }
  } catch { return 0; }
  SPOKE.active = true;
  return parts.length;
}
// Stops the spider's speech (the panel closing, a pause, the page hiding, a new question). Touches speechSynthesis only when this
// module spoke since the last stop, unless `force`.
export function stopSpiderVoice({ g = globalThis, force = false } = {}) {
  if (!SPOKE.active && !force) return false;
  SPOKE.active = false; const synth = synthOf(g); try { synth?.cancel(); } catch { /* nothing to stop */ }
  return true;
}
// The chat panel's mouth: speaks spider replies while the setting is on.
export function chatVoice({ g = globalThis, store } = {}) {
  return {
    supported: () => !!synthOf(g),
    on: () => !!synthOf(g) && readVoice(store).on,
    set: (on) => { const r = writeVoice({ on: !!on }, store); if (!r.on) stopSpiderVoice({ g }); return r.on; },
    say: (text) => (readVoice(store).on ? speakText(text, { g, store }) : 0),
    cancel: () => stopSpiderVoice({ g }),
  };
}

// ---------------------------------------------------------------- hold to talk
// The transcript so far from a SpeechRecognition result event: every result, final or not (the list is read whole each time).
export function transcriptOf(ev) {
  const R = ev?.results; if (!R) return { text: "", final: false };
  let text = "", final = true;
  for (let i = 0; i < (R.length || 0); i++) { const r = R[i]; text += r?.[0]?.transcript || ""; if (!r?.isFinal) final = false; }
  return { text: text.replace(/\s+/g, " ").trim(), final: final && text.trim().length > 0 };
}
export function recognitionHint(error) {
  const e = String(error || "");
  if (e === "network") return HUNTER_VOICE.hints.offline;
  if (e === "not-allowed" || e === "service-not-allowed" || e === "audio-capture") return HUNTER_VOICE.hints.denied;
  if (e === "no-speech") return HUNTER_VOICE.hints.nothing;
  return HUNTER_VOICE.hints.failed;
}
// One hold of the mic button. `cb`: { onInterim(text), onDone(text) (released or ended with words), onFail(hint), lang, online }.
// Returns { stop(), abort(), started } — or { started: false } when offline (onFail is called) or unsupported. The microphone is
// asked for by the browser on the first start(); nothing is requested before the button is pressed.
export function holdToTalk(cb = {}, g = globalThis) {
  const R = recognitionOf(g); if (!R) return { started: false, stop() {}, abort() {} };
  if (cb.online === false) { cb.onFail?.(HUNTER_VOICE.hints.offline); return { started: false, stop() {}, abort() {} }; }
  let rec, text = "", ended = false, failed = false, aborted = false;
  const finish = () => { if (ended) return; ended = true; if (!failed && !aborted && text) cb.onDone?.(text); cb.onEnd?.(); };
  try {
    rec = new R(); rec.lang = cb.lang || "en-US"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onresult = (ev) => { const t = transcriptOf(ev); text = t.text; cb.onInterim?.(text); };
    rec.onerror = (ev) => { const e = ev?.error; if (e === "aborted") return; failed = true; cb.onFail?.(recognitionHint(e)); };
    rec.onend = finish;
    rec.start();
  } catch { cb.onFail?.(HUNTER_VOICE.hints.failed); ended = true; return { started: false, stop() {}, abort() {} }; }
  return {
    started: true,
    stop: () => { try { rec.stop(); } catch { finish(); } },
    abort: () => { aborted = true; try { rec.abort(); } catch { /* gone */ } finish(); },
  };
}

// ---------------------------------------------------------------- Options → Companion: the voice rows (DOM; built on demand)
const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const fix = (n) => Number(n).toFixed(2).replace(/0$/, "");
// `row(title, note, ...controls)`: the Companion page's row maker. Returns the rows (one short note when the browser has no speech).
export function voiceRows(row, store, g = globalThis) {
  const synth = synthOf(g);
  if (!synth) { const r = row("Spider voice", "This browser has no speech voices, so the spider stays silent here."); r.classList?.add("hunter-voice-none"); return [r]; }
  let rec = readVoice(store);
  const on = el("input"); on.type = "checkbox"; on.checked = rec.on; on.setAttribute("aria-label", "Spider voice");
  const pick = el("select", "hunter-voice-pick"); pick.setAttribute("aria-label", "Voice");
  const note = el("small", "hunter-voice-note"); note.setAttribute("aria-live", "polite");
  const slider = (key) => { const R = HUNTER_VOICE[key], s = el("input"); s.type = "range"; s.min = String(R.min); s.max = String(R.max); s.step = String(R.step); s.value = String(rec[key]); s.setAttribute("aria-label", key === "pitch" ? "Pitch" : "Rate"); return s; };
  const pitch = slider("pitch"), rate = slider("rate"), pitchOut = el("small", "hunter-voice-val", fix(rec.pitch)), rateOut = el("small", "hunter-voice-val", fix(rec.rate));
  const hear = el("button", "", "Hear it"); hear.type = "button";
  const fill = () => {
    const voices = sortVoices(listVoices(synth), g.navigator?.language), { missing } = pickVoice(voices, rec.voiceURI);
    pick.textContent = ""; const d = el("option", "", "Device default"); d.value = ""; pick.append(d);
    for (const v of voices) { const o = el("option", "", `${v.name}${v.lang ? ` (${v.lang})` : ""}${v.localService === false ? " · online" : ""}`); o.value = v.voiceURI; pick.append(o); }
    pick.value = missing ? "" : rec.voiceURI;
    note.textContent = !voices.length ? "No voices listed yet; the device's default voice speaks." : missing ? "The chosen voice is not on this device; the default voice speaks." : `${voices.length} voices on this device.`;
  };
  const onVoices = () => { if (pick.isConnected === false) { synth.removeEventListener?.("voiceschanged", onVoices); return; } fill(); };
  synth.addEventListener?.("voiceschanged", onVoices);
  on.onchange = () => { rec = writeVoice({ on: on.checked }, store); if (!rec.on) stopSpiderVoice({ g }); };
  pick.onchange = () => { rec = writeVoice({ voiceURI: pick.value }, store); fill(); };
  pitch.oninput = () => { rec = writeVoice({ pitch: Number(pitch.value) }, store); pitchOut.textContent = fix(rec.pitch); };
  rate.oninput = () => { rec = writeVoice({ rate: Number(rate.value) }, store); rateOut.textContent = fix(rec.rate); };
  hear.onclick = () => { stopSpiderVoice({ g, force: true }); speakText(HUNTER_VOICE.preview, { g, store }); };
  fill();
  const pw = el("div", "hunter-voice-slider"), rw = el("div", "hunter-voice-slider"), vw = el("div", "hunter-voice-pickrow");
  pw.append(pitch, pitchOut); rw.append(rate, rateOut); vw.append(pick, hear);
  return [
    row("Spider voice", "Off by default. The spider speaks its replies in the Talk panel with your phone's own voice: free, usually offline, never your key.", on),
    row("Voice", "Pick one of this device's voices, then press Hear it.", vw), note,
    row("Pitch", "", pw), row("Rate", "", rw),
  ];
}
