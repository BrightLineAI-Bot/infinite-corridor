# The Relic Hunter "Talk" plugin

Tim, 2026-12-11 (plan approved in chat): the brass clockwork spider is his buddy on the road through the Corridor, the way a dog is
on a long journey. In time he can talk with it through the Claude API, on his own key, on his own device. Each phase is a small
release; phase 1 is offline only.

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
2. **Key and connection test.** A key field on the Companion page and a "Test connection" button: one tiny request, its cost shown.
3. **Typed chat.** A chat panel: streaming replies, the persona, lore pack and glossary as a cached system prompt, the memory as
   the turn's context, the daily and monthly caps enforced before every send, the running cost shown.
4. **The spider's own notes and bond.** It keeps short learned notes about Tim (what he likes, what he said), capped and editable;
   conversations count toward the friendship.
5. **Game check and field reports.** It can answer "what's wrong?" from the game's own state, and a field report (what happened,
   what it saw) goes into Copy diagnostics, with the key redacted.
6. **Voice.** Speak and listen, on the device's own speech where it is good enough.
7. **Outings and tales, and compaction.** It goes off alone now and then (`HUNTER_TALK.outings`) and comes back with a tale; long
   conversations are compacted so they stay small.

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

Moments (kind: weight): met 10, a world beast slain 4 (its first kill 10), escaped 2, a close call 3 (below 10% health, back above
40%, no death between; 180 s apart), a fall 2, a crossing cleared 2, the Deep 5 (the first floor 10; every 5 floors of record), the
White Mitre and the Crown 9, a relic find 5, a new kind of country 6, a quest 8, a thread 9, every fifth level 3 (every 25th 9). A
moment of weight 8 or more is a landmark.

Moods, first that holds: shaken (deaths rose, or health under 25%), proud (a beast, a clear, a quest or a level since you last
spoke), restless (over 90 minutes in the region with under 3 new sections), weary (over 3 hours in one sitting, or floor 20 of the
Deep or deeper), curious (new country, a live relic lead, a hunt), content.

The memory never reads `save.session.areas`, `save.digging`, `save.codex` or `save.atlas`; the region comes from the tracker (which
reads the current Atlas key only). The lore pack never states the narrative bible's section 1; a test fails when the bible changes.
