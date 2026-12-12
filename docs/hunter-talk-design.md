# The Relic Hunter "Talk" plugin

Tim, 2026-12-11 (plan approved in chat): the brass clockwork spider is his buddy on the road through the Corridor, the way a dog is
on a long journey. In time he can talk with it through the Claude API, on his own key, on his own device. Each phase is a small
release; phase 1 is offline only. Phase 2 (built) adds the key and one connection test. Phase 3 (built) adds the chat with read-only
game tools, answered first from the spider's own memory. Phase 6, the voice (built ahead of 4 and 5), adds spoken replies and hold
to talk with the device's own speech.

Lore note (Tim, 2026-12-11): the Wayfarer knew the Corridor existed but could not bring the tools needed. Ember Refuge is the
landing place, where you get your legs, perhaps built from the Wayfarer's own intention and memories of home; the spider is that
intention to find tools and navigate, given a shape. It is implied, never explained: the spider may hint that it remembers being
wanted before it was made, never more. (Today it wakes with the first relic-class find; Tim's direction is that it comes from one of
the very first quests at Ember Refuge, a later change.) Until it is owned, the memory and the moments book are inactive and empty.

## Phases

1. **Offline memory and moments** (built). The shared-moments book in the save (`save.relicHunt.moments`, at most 300, landmarks
   kept), recorded only while the spider is owned; `buildSpiderMemory` (what it knows, at most 8 KB, deterministic, narrow reads);
   the mood table, friendship (bond) levels, model table, caps and cost formula; the persona, lore pack and glossary. Options →
   Companion shows the friendship and, read only, the memory; the Pack shows the book. No network, no key.
2. **Key and connection test** (built). Options → Companion, once the spider is owned: a masked key field with Save and Remove
   (only the last 4 characters shown once saved), the model choice (Opus 5.5 by default, Haiku 5.5 the cheap option) and a line
   advising a dedicated, spend-limited key. "Test connection" sends one tiny request (raw `fetch`, the persona as system text, a
   one-line hello, `max_tokens` 48, `output_config.effort` "low", no thinking, budget or sampling fields), runs `capCheck` first, and
   shows the reply and its cost (`talkCost` from `usage`), which goes into a small spend ledger kept with the key. Disabled when
   offline or with no key; refusal, 401, 403, 429, 5xx, network failure and a 20 s timeout each have their own message. Copy
   diagnostics and Copy probe report redact the key. `src/hunter-link.ts`.

### Later phases (Tim's vision, 2026-12-11)

The spider becomes the game's talking codex and witness. The phases below replace the earlier 3 to 7; each is still a small
release, and nothing runs without a key and a button press.

3. **Chat with game tools** (built, 2026-12-12; `src/hunter-rules.ts`, `src/hunter-chat.ts`; see "Phase 3 as built" below). A typed chat panel (streaming replies, the persona, lore pack and glossary as the cached system prompt,
   the memory as the turn's context, the caps checked before every send, the running cost shown). The spider is the codex,
   compendium and data layer: it answers anything the player can already know through read-only game-query tools (Claude tool use),
   for example lore and fragments read, creatures met (the mountain turtle and its kin), open quests and watches, relays left before
   the Listener, the Wayfarer's stats. The tools read only; they never change the save. No secrets, and no how-to-beat spoilers beyond
   the current hint level: a tool answers at the hint level the player has reached and no further. A typed chat log is kept
   (bounded, on the device, outside the save).
4. **Damage tests on request, and saved builds.** "Let's do a damage test" starts a measurement and "stop" ends it. The spider reports
   damage and DPS overall and per source (weapon, tools, spells, glyphs, echoes). The result is discarded, or kept with "save this"
   under the current build (weapon, tools, spells, glyphs, echoes as equipped), so builds can be compared later, perhaps with a chart.
   It is a measurement Tim asks for, never a running log; while none is running nothing is counted.
5. **Storyteller, and quest backdrops.** It recites lore and fragments aloud: verbatim text is spoken with the device's own speech, so
   it costs no API. It tells the story so far of finished and in-progress quests. Quests without one get an authored narrative
   backdrop (written content, in the game's tables) as the foundation, which the AI then embellishes and discusses without
   contradicting it.
6. **Voice** (built 2026-12-12, ahead of 4 and 5; `src/hunter-voice.ts`; see "Voice as built" below). Pick a voice, hold to talk,
   spoken replies with the device's own speech. Still to come: Tim's own "lilting lady" voice profile (from his PC), and the
   spider's learned notes about Tim (capped, editable) and conversations counting toward the friendship, as the chat settles.
7. **Activation by holding a button.** Proposal: a long-press on Pack opens the spider (the compass and the Oculus buttons are
   taken). **Confirm the button with Tim before building it.**

Also still planned, placed when the chat exists: outings and tales (`HUNTER_TALK.outings`), compaction of long conversations, and a
field report (what happened, what it saw) in Copy diagnostics, with the key redacted.

**Proposed order:** chat with game tools (3, built), then voice (6, built ahead at Tim's request), then damage tests and saved builds
(4), then storytelling and quest backdrops (5). Activation (7) can land with any of them once Tim picks the button; it is not part of
the voice phase.

### Phase 3 as built (Tim, 2026-12-12)

- **Talk** in Options → Companion and on the spider's book in Pack → Supplies, whenever the spider is owned (key or no key, online
  or offline). A `<dialog>` panel: the log, a typed input, the running cost of this conversation and today's remaining allowance.
- **Memory first.** `localAnswer` (hunter-rules.ts) answers "does X trigger / work with / count for Y", "what is / what does X do",
  "my stats / build", "how many relays left", "open quests" and "what do I know about X" from the read-only tools, in short
  templated lines tagged "answered from memory, no cost". No key, no network, no cost.
- **The star charts.** When memory cannot answer, the spider offers "Consult the star charts" (the model, on the key). While it
  works: "Reading the movements…"; the reply is tagged "from the star charts" with its cost. With no key, offline or no
  connection the spider says exactly "My vision is occluded." with a small plain hint under it.
- **Tools** (`HUNTER_TOOLS`): `lookup_rules(name, against?)`, `my_build()`, `my_progress()`, `known_lore(topic?)`. Read only;
  facts such as "counts as a lingering field" are computed with the game's own `inOwnField`/`spellRunning` (`spellPresence`).
  Cripple Vortex does not feed Wellspring Ground (its aura moves with you and its pulses are excluded); the constellation's
  Wellspring needs Force Channel and never reads spells.
- **API.** Streaming, the cached system prompt, the memory in the turn (when changed), a manual tool loop of at most 6 requests,
  `capCheck` before each, each `usage` in the ledger, the refusal fallback on Opus 5.5 only. The log: 60 lines in
  `ic-hunter-chat-v1`, outside the save, the key redacted. "Watches" in `my_progress` are what the compass, a pin or the
  spider's hunt are set on (there is no separate watch list in the save).

### Voice as built (Tim, 2026-12-12: "we'll just go with what we got")

- **Options → Companion**, once the spider is owned, no key needed: Spider voice (off by default), Voice (Device default and the
  phone's `speechSynthesis.getVoices()`, refilled on `voiceschanged`; an empty list or a saved voice the phone lacks falls back to
  the default voice, with a note), Pitch, Rate and Hear it (a short in-character line). Kept in `localStorage` under
  `ic-hunter-voice-v1` (`{ v, on, voiceURI, pitch, rate }`), never in the save. With no `speechSynthesis`, one short note instead.
- **Spoken replies.** With the voice on, every spider reply the Talk panel adds is spoken: memory answers, the offer, "My vision is
  occluded." (its hint is not), and a star-charts reply once its stream has ended (robust: no half sentences). The text is cleaned
  of markdown and symbols and queued sentence by sentence. Speech stops on a new question or a consult, when the panel closes, when
  the page hides (`visibilitychange`, `pagehide`) and on any game pause (`main.ts` `pause()`); the panel's head has a Voice on/off
  toggle.
- **Hold to talk.** A "Hold to talk" button in the panel (only where `SpeechRecognition`/`webkitSpeechRecognition` exists): press
  and hold to listen (the words appear in the input as they come), release to send them as the question through `firstReply`, so
  memory answers cost nothing and the star charts still need a press. The browser asks for the microphone on the first press.
  Offline, a denied microphone or a recognition error: "My vision is occluded." and a plain hint ("Voice input needs a
  connection."). Recognition is the browser's own (on Android Chrome it usually needs a connection) and never uses the key. The
  listening pulse is still under reduced motion.

## Decisions

- **Raw `fetch`, no SDK.** The game has no dependencies and no build step that bundles; requests are plain `fetch` to
  `https://api.anthropic.com/v1/messages` with `anthropic-version: 2026-10-21` (`HUNTER_TALK.api`).
- **The key stays on the device**, in `localStorage` under `ic-hunter-talk-v1`, never in the save, never in settings, never sent
  anywhere but the API. Copy diagnostics redacts it.
- **Tim should use a dedicated, spend-limited key** made for this alone, so a leak or a runaway loop costs little. The game's own caps
  (40 messages and $0.50 a day, $10 a month) sit on top of the key's limit.
- **Models:** `claude-opus-5-5` by default ($4 in, $20 out, $5 cache write (5 minutes), $0.20 cache read per million tokens);
  `claude-haiku-5-5` as the cheap alternative ($0.10 in, $0.50 out; its cache rates are TBD and priced at its input rate until known).
- **No Proving Ground.** No `proving-ground*.ts` imports the plugin; a test walks its imports.
- **No traffic unless pressed.** Nothing runs at load; the only request is the one a button sends.
- **Spend ledger.** `capCheck` takes the spend; the plugin keeps it (`messages`, `usdDay`, `usdMonth`, by local day and month) in
  the same `localStorage` entry as the key. Removing the key keeps the ledger, so the caps never reset that way. A refusal is billed
  and counted.
- **Balance numbers live in tables** (`HUNTER_MOMENTS`, `HUNTER_TALK`, `HUNTER_MEMORY`). No per-frame scans: a close call is a number
  compare each frame; the counters are read every 10 s.

## Phase 1 pieces

| module | what |
|---|---|
| `src/hunter-moments.ts` | `HUNTER_MOMENTS`, the book (`ensureHunterMoments`, `recordMoment`, `trimMoments`), `closeCallStep` |
| `src/hunter-watch.ts` | `watchHunter` (main.ts, once a frame), `momentsPoll`, the region tracker, the Companion and Pack rows |
| `src/hunter-memory.ts` | `buildSpiderMemory(save, live, track, prev)` → `{ text, facts, hash }` |
| `src/hunter-talk.ts` | `HUNTER_TALK`, `moodOf`, `talkCost`, `capCheck`, `bondOf` |
| `src/hunter-lore.ts` | `PERSONA`, `LORE_PACK`, `HUNTER_GLOSSARY`, `LORE_PACK_VERSION`, `LORE_BIBLE_HASH` |
| `src/hunter-rules.ts` | phase 3: `HUNTER_TOOLS`, `lookupRules`, `myBuild`, `myProgress`, `knownLore`, `spellPresence`, `pairVerdict`, `localAnswer` |
| `src/hunter-chat.ts` | phase 3: `HUNTER_CHAT`, `CHAT_SYSTEM`, `buildChatRequest`, the SSE parser, `askStarCharts`, `firstReply`, the log, `openHunterChat` |
| `src/hunter-voice.ts` | phase 6 (voice): `HUNTER_VOICE`, `readVoice`/`writeVoice`, `pickVoice`, `speakableText`, `speechChunks`, `speakText`, `stopSpiderVoice`, `chatVoice`, `holdToTalk`, `voiceRows` |
| `src/hunter-link.ts` | phase 2: `HUNTER_LINK`, the key record (`readLink`, `saveKey`, `removeKey`, `setTalkModel`), the ledger (`spentNow`, `recordSpend`), `buildTestRequest`, `testConnection`, `runConnectionTest`, `redactTalkKey`, `talkLinkRows` |

Moments (kind: weight): met 10, a world beast slain 4 (its first kill 10), escaped 2, a close call 3 (below 10% health, back above
40%, no death between; 180 s apart), a fall 2, a crossing cleared 2, the Deep 5 (the first floor 10; every 5 floors of record), the
White Mitre and the Crown 9, a relic find 5, a new kind of country 6, a quest 8, a thread 9, every fifth level 3 (every 25th 9). A
moment of weight 8 or more is a landmark.

Moods, first that holds: shaken (deaths rose, or health under 25%), proud (a beast, a clear, a quest or a level since you last
spoke), restless (over 90 minutes in the region with under 3 new sections), weary (over 3 hours in one sitting, or floor 20 of the
Deep or deeper), curious (new country, a live relic lead, a hunt), content.

The memory never reads `save.session.areas`, `save.digging`, `save.codex` or `save.atlas`; the region comes from the tracker (which
reads the current Atlas key only). The lore pack never states the narrative bible's section 1; a test fails when the bible changes.
