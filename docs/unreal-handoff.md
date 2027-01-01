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
