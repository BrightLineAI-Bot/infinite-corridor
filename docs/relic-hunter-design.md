# Relic leads and the Relic Hunter

Tim, 2026-12-09: "We have so much hidden all over the game. If you haven't found something in a long while, a hint." Then the
Relic Hunter, redesigned the same day as a small mechanical spider companion. His overriding priority is exploration and
randomness: this is gentle guidance, never a quest list. No objectives, no nagging, one lead at a time.

Code: `src/relic-hunter.ts` (data and rules, pure), `src/relic-hunter-run.ts` (on the Game), `src/relic-hunter-render.ts`
(drawing). Tests: `tests/relic-hunter.test.ts`.

## What the player sees

- **A relic lead.** After a long stretch with no relic found, or after a deed whose relic still waits, a banner reads
  RELIC LEAD IDENTIFIED with a short hint ("a fallen star · north-east · about 6 sections"). The lead sits quietly in the
  Journal's Leads like any rumour; if the player chooses to follow it from the compass menu, the Atlas shades its area (a
  rumour zone, about 3 sections across) and the compass narrows toward it. It never names the item.
- **The Relic Hunter.** A brass clockwork spider wakes the first time the player opens any relic-class find and climbs onto the
  Wayfarer's shoulder. While nothing is in range it rides there. When a relic, a unique site or a treasure comes within its
  range it hops down and walks beside her, standing on the side of the target relative to where she faces; as she turns, it
  walks round to keep that side. Reaching the target, it climbs back up.
- **Choosing a hunt.** A relic or unique site coming into range is told once (RELIC IN RANGE) with a small card, "Let's hunt
  for it". Tapping it locks the hunt: the spider keeps to that target even when another comes into range. Another relic during a
  hunt is told (ANOTHER RELIC IN RANGE) with "Hunt this one instead"; ignoring it keeps the current hunt. Ordinary chests, dig
  spots and glints are never announced; it just walks toward them when nothing better is near.
- **Levels.** It learns from finds made while it is out (30 a relic, 12 a unique site, 4 a treasure). Level 1 senses 12 tiles
  and tells only left, right, ahead or behind, near or far. Level 6 senses 32 tiles and four sections round her in the open
  world, points within about 11 degrees, and tells four distance bands.
- **Where it works.** Everywhere the Wayfarer goes: the open world, dungeons, the Deep, buildings, Pentagons (their relics),
  dig sites (disturbed earth, glinting wall blocks).

## Rules

### Relic-class finds

The world finds, read from their own records (no new placement): the Infector hive, the Driver's post, the plague-sower's cairn,
the Strider Rig's wreck, the Nunchaku's rack, the Bender's Gourd's shrine and the Moon Phase shrine (one a world), and the
fallen stars, storm cairns, hermit shrines, Sentinel harnesses, Zipcaster caches, titan plinths and storm bells (one a tier).
Reliquaries count too. `relicFoundCount` counts them opened.

### Leads (`RELIC_LEADS`)

| field | value | meaning |
|---|---|---|
| drought | 60 | new sections explored since the last relic-class find opened |
| gap | 30 | new sections between any two relic leads (the rate limit) |
| tierBehind | 2 | a tier find still waiting this many Infinite tiers later is a tracker lead |
| radius | 48 | sections searched for the drought's nearest waiting find |
| historyMax | 12 | leads kept in the history |
| zone | 2 | the rumour zone's difficulty (3 sections) |
| startDelay | 4 | seconds of play before a banner told as a journey opens shows (the arrival banners would cover it) |
| heldMax | 4 | banners held for that moment, at most |

Order: tracker (a tier passed, lowest tier first; then a reliquary won and left unopened in another place), then drought. One
relic lead stands at a time; it lives until its find is taken. A find whose section turned out to be a town moves on to its
next candidate; a live lead follows it.

The existing mercy rule (`world-routes.ts PITY`) is for withheld abilities, Exploration only, told by a person after 200 dry
sections. Relic leads are its sibling for gear finds: the same rumour store (`save.leads.rumours`, kind `relic`), the same
Journal, compass menu and Atlas zone (`leads.ts rumourZone`), in both modes, told by a banner.

### The spider (`RELIC_HUNTER`)

| level | xp | tiles | sections | directions | bands |
|---|---|---|---|---|---|
| 1 | 0 | 12 | 0 | 4 | 2 |
| 2 | 60 | 16 | 1 | 4 | 2 |
| 3 | 160 | 20 | 1 | 8 | 3 |
| 4 | 320 | 24 | 2 | 8 | 3 |
| 5 | 560 | 28 | 3 | 16 | 4 |
| 6 | 900 | 32 | 4 | 16 | 4 |

A look every 0.5 s over at most 40 candidates of the loaded area (relics, then unique sites, then treasure, then up to 12 dig
glints), plus the world finds of nearby sections in the open world. Its side is recomputed each frame from the cached target
point (no allocation). A site that stops holding something (opened, read, dug, or gone) within 3 tiles of her is hers:
experience, and the hunt ends if it was the hunted one.

Re-validation: an object's hunt ends when its area is left or the object is gone; a world find's hunt waits through dungeons
and ends when the find is taken or has moved.

## Saves

`save.relicHunt` (additive at schema 14, `ensureRelicHunt` in `freshSave` and `migrateSave`, unknown fields kept):
`{ v, drought { hw, mark }, leads { at, told, history[] }, spider { owned, out, level, xp, finds, perched, lock } }`.
A journey without the record starts its counts where it stands (no lead on its first load). The spider's place is not saved;
it is re-derived from `perched` and the lock, so a reload resumes the same pose and target.

## Acquisition

The first relic-class find opened. The nearest tier-0 finds lie 3 to 12 sections from Ember Refuge, so most journeys meet it in
the first hour by exploring; a journey that had already opened one gets it on its next overworld section. No new placement.

## Hooks for later

- Treasure annexes (branch `claude/treasure-annex`): an annex shrine's object kind goes into `RELIC_HUNTER.kinds.relic` (or
  `unique`), and if its record should drive leads, a row in `RELIC_RECORDS` with its save field.
- A smith's upgrade (lumen dust for experience) would fit `hunterGain`; not built.
- A Close View mesh: today Close View shows the same drawing as its card.
