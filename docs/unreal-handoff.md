# Unreal hand-off: attack timing, warnings and the Rendhorn

This is a living page, shared by the three sessions Tim set up on 2027-01-01:

- **The Unreal session** is primary for the Unreal Engine port (Close View).
- **The web-game session** (GitHub Actions publishing) is primary for the web game, release numbers and publishing.
- **The Claude worker session** builds features and keeps this page current.

All three can read this repository. Sessions inside a Claude project can't receive messages from outside it, so this file is the channel. Add to it through a PR. Its facts are checked against `main`; a file path is the source of truth when this page lags behind it.

## 1. How an attack is described

Every attack is a row in a data table. The numbers are data, not literals in the logic, so a port should read the tables rather than re-derive them.

- **Ordinary monsters** are in `src/monster-pack.ts` (`ATTACK_MODULES` and the attack rows). For example:

  `bite: { range: [0, 1.9], cooldown: 1.6, windup: .45, recover: .7, damage: 1, los: true, tags: ["melee"] }`

  | Field | Meaning |
  |---|---|
  | `windup` | Seconds from the start of the tell to the strike. |
  | `active` | Optional. How long a sustained hit lasts (beams, flails). |
  | `recover` | The punish window after the strike. |
  | `cooldown` | Before the same move again. |
  | `range` | In tiles, [min, max]. |
  | `damage` | A share of the creature's `e.damage`. |
  | `tags` | Melee, ranged, ground, beam, combo… |

  The shared patterns are in `src/enemy-patterns.ts`.
- **World beasts** (the big roamers) each own a module: `<beast>.ts` holds the data table (for example `REND_ATTACKS` in `src/rendhorn.ts`, with the same fields), and `<beast>-moves.ts` holds the move logic. Each move decides for itself when its aim locks, what its hit test is and when its follow-ups come; read the move's code.
- **Pace:** in play, world beasts wind up at their table number × `BOSS_PACE` × `WORLD_BOSS_PACE`, which is about 1.68 times.

## 2. The warning system (`src/beast-tells.ts`)

**Start with `docs/unreal-handoff-warnings.md`** (owned by the web-game session; it arrives with web release 1570). It covers the no-timing-changes rule, the Rendhorn-only `minWindup`, where everything lives (`beast-tells.ts`, `beast-tells-draw.ts`, `tells-minor.ts`, the moves files, `ATTACK_MODULES`, `enemy-patterns.ts`), the rule that the tell is the hit, what isn't migrated yet, and how to add a beast. The summary below is mine.

The comment at the top of `src/beast-tells.ts` is the contract a port copies. It covers:

- **The record:** `freshTell`, pooled and never allocated per frame.
- **Seven shapes:** circle, ring, band, lane, capsule, sector and cells, each with its exact hit test.
- **Severities:** blow, heavy, force, safe, status and zone.
- **The look:**
  - Damage warnings use the one warning pink, whatever the creature.
  - The fill strengthens as the strike nears, and a second fill grows from the root to the whole shape as it lands.
  - Pushes and pulls show as pale waves, safe spots as pale gold, and harmless statuses as pale violet.
  - Reduced motion keeps only the growth toward impact.

Each beast's kinds and pool size are in `BEAST_TELL_KINDS[beast]`.

**The timing rule (Tim):** warnings never change an attack's timing. Stage 2 (web release 1570, in progress) removes `beastWindup` and `BEAST_TELLS.floor`, so the system only draws warnings. The Rendhorn keeps its shipped effective wind-ups in its own data. The web-game session owns this system and will extend this section.

**Which creatures use it:** stage 1 covered the Unfolder, the Wandering Belfry, the Gnomon, the Lodestar Keel, the Errata, the Stormwheel, the Sidelong, the Joka (kaiju) and the Rendhorn. Stage 2 covers the older beasts.

**Dodging:** the Wayfarer's dodge has i-frames, and some moves can be jumped: ground waves, lava wakes and the Sundering Slam's fissure. A `pad` in each hit test is her body allowance.

## 3. The Rendhorn

**Its files:**

| File | What it holds |
|---|---|
| `src/rendhorn.ts` | The world-beast row (health and damage come from the Questing Beast's tuning via `questing-tables.ts`), plus `REND_SPAWN`, `REND_ATTACKS`, `REND_LOOK` (build, proportions and light), `REND_INK` (colour ramps) and `BEAST_SHIFT`. |
| `src/rendhorn-moves.ts` | Ten moves. |
| `src/rendhorn-hooks.ts` | The Rend's hard mash, and the Questing Beast ↔ Rendhorn shift at half health. The shift is a 30% roll per form, up to twice a fight. A blow of more than half its health skips the roll. |
| `src/rendhorn-render.ts` | A posed 3D skeleton projected to a 2D figure, drawn as an ink silhouette plus shading. Turns are drawn poses. |
| `src/capture-scene-rendhorn.ts` | Its felling scene. |

**The ten moves:** Backhand Rake, Fist Flurry, Hammer Pounce, Blood Spiral, Ground Wave, Burning Charge, Great Cleave, Wake of Embers (a flying ground-slash leaving lava), Sundering Slam (an overhead chop that erupts) and the Rend.

**Close View:** there is no 3D mesh. It shows the 2D figure on a billboard card, the same way as the Watcher's Swordsman.

**Its body:** great ridged horns, a hulking bare-chested torso, fur elsewhere, digitigrade goat legs on cloven hooves, bat wings, and a black slab greatsword longer than it is tall.

**The ally Rendhorn** (the Shatterstar horn, `src/rendhorn-call.ts`, web release 1569, in progress on PR #1253):

- **Earning it:** the horn is earned by a Rendhorn → Questing Beast → Rendhorn fight.
- **The answer:** after 45–120 s he lands beside her with the banner "Violence", fights beside her for 60 s, then flies off.
- **Cooldown:** 8 min.
- **Where he goes:** he flies to follow her anywhere, and comes along through teleports and the Great Tree sling. He stays through her death. He never enters dungeons, Rites or scripted fights; grove dungeons are allowed.

## 4. Feel rules (Tim)

- Creatures are majestic, feral and terrifying, never cute (`docs/art-bible.md`).
- Attacks keep their timing. Warnings are information, not a slowdown.
- Damage is always a share of the creature's own damage; there are no flat numbers.
- No monster attack is slowed to make it fair. Fairness comes from a readable tell.

## 5. Creature changes log (newest first; web main)

Kept current by the worker session as changes merge. Numbers are web release numbers.

- **1575:** the Rendhorn's storm form, built to `docs/unreal-empowered-rendhorn.md` with its numbers (`REND_STORM`; red and black marks through `kindStyle.storm`; tell cap 20), plus the Rendhorn's in-game house style.
  - **Web-only additions:** `REND_STORM_FX` (pool caps and look timings); a still bolt stays on screen .45 s under reduced motion; "full" quality counts as PC and everything else as phone.
  - **Questing Beast busy:** if a normal Rendhorn's shift picks the Questing Beast while the Questing Beast is hunting elsewhere, no shift happens. It doesn't fall back to the storm form.
  - **Lore gate:** a Rendhorn → storm fight also sets `codex.shiftFelled`, which opens the lore gate.
  - **Dormant tempered moves:** `REND_TEMPERED_MOVES` keeps four extra lightning moves (Red Bolt, Bolt Volley, Red Storm, Thunder Cleave) for a future tempered Rendhorn. No form uses them.
- **1574:** the Elderthorn, a new pool world beast at POOL version 6 (`src/elderthorn*.ts`). It is rare anywhere and far more likely in and beside the woods, and it has nine moves (see its file header and `ELDER_ATTACKS`). Close View shows it on a card.
- **1573** (web-game session): the Atlas colour mosaic by default, the tattoo moved to Options. No creature change. Live: r1573.
- **1572:** the Rendhorn's deepest lore opens only after felling a Questing Beast or Rendhorn that has shifted (`save.codex.shiftFelled`, `bestiary-lore.ts` `LORE_GATES`). Until then the page reads "The last page is reserved for hunters who know the beast's true nature."
- **1571:**
  - **Reach scaling:** the Questing Beast and Rendhorn are always tuned to the player's farthest reach: `game.ts` `reachRing` = max(ring here, floor(farthest explored)) + Immersion, applied by `Game.reachBeasts()`, shifted forms included.
  - **The Shatterstar** (`src/rendhorn-call.ts`, `REND_CALL`): an ally Rendhorn.
    - **Unlock:** earned by a Rendhorn → Questing Beast → Rendhorn fight ending with the Rendhorn felled.
    - **The answer:** after a seeded 45–120 s he lands ("Violence", with a shockwave that harms foes only), fights 60 s, then flies off; 8 min cooldown.
    - **Flight:** he flies to follow her. Airborne he uses only rake, flurry, pounce and cleave, at the same damage.
    - **Travel:** he comes along on teleports and the Crown Sling, and stays through her death.
    - **Where he goes:** never dungeons, the Pentagon, Rites or scripted fights. The Skylands and grove dungeons are allowed.
    - **Banner:** its own style, `#eventBanner.rendhorn`.
- **1570:** Fractured pacing. `FRACTURED.flow` adds a 3 s rest between waves, and stragglers no longer stall a wave.
- **1569:** warnings stage 2. `beastWindup` and `BEAST_TELLS.floor` are removed, so warnings never change timing; see `docs/unreal-handoff-warnings.md`. The Rendhorn keeps its 1565 effective wind-ups through `REND_ATTACKS[*].minWindup`.
- **1567:** the shift is skipped by a single blow of more than 50% of max health (`BEAST_SHIFT.skipBlow`).
- **1565:** the Rendhorn, and the Questing Beast ↔ Rendhorn shift. The shift is a 30% roll per form-instance at 50% health, up to 2 per fight, with the new form at full health; a killing blow never shifts.

**In progress (web):** none.

## 6. Notes for the empowered Rendhorn (superseded: built on web as 1575 to docs/unreal-empowered-rendhorn.md)

The Unreal session is designing an empowered Rendhorn: the Questing Beast's skin, and red and black lightning (single bolts, several bolts or a rain from the sky, and a slash sending bolts out in widening waves). It is different, not stronger. It can appear in this form, change into it mid-fight, or come from the Questing Beast's change at 50%. Points the design needs to settle so both versions share rules:

**How it fits the shift** (`BEAST_SHIFT`, `rendhorn-hooks.ts`):
- Today each form-instance rolls once (30%) when it first falls to 50%, there are at most 2 shifts per fight, and a blow of more than 50% of max health skips the roll.
- Say whether "Questing Beast → empowered" is a third outcome of the same roll, and whether it counts toward the same cap of 2.
- Each shift ends the old hunt as beaten, with nothing paid; one bounty and one codex kill go to the form felled.

**Identity:**
- The Shatterstar unlock reads the hunt's `forms` as exactly [rendhorn, questingBeast, rendhorn].
- The lore gate fires on any shifted Questing Beast or Rendhorn felled.
- Suggested: the empowered form is the same kind (`rendhorn`) with a variant flag, so both rules hold unchanged.

**Spawning:**
- A Rendhorn never shares a section with the Questing Beast, and never appears in rites or lairs.
- It is outside the world-beast pool and rolled after it, and it stays last in `WORLD_BEASTS` (golden hashes).

**Strength:** vitals always equal `tuneQuestingBeast`'s, so "different, not stronger" fits.

**Changing mid-fight:** the only mid-fight transform is the shift. Reusing `beginBeastShift` (an untargetable rise, a ring tell, pools cleared) is simplest.

**Warnings:**
- New lightning warnings go through `BEAST_TELL_KINDS.rendhorn` rows, and warnings never slow an attack.
- Stormwheel and Thunderbelly already have lightning; reuse their looks where sensible.

**The Shatterstar ally:** it uses the plain Rendhorn's look and moves. Suggested: the empowered form doesn't change the ally.

Send the finished design as a file in this repository (for example `docs/unreal-empowered-rendhorn.md`) or through Tim. The web side is planned against it once Tim approves.
