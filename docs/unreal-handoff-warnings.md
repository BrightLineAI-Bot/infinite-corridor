# Hand-off: warnings (beast tells) and attack timing

This is for the Unreal port of Infinite Corridor. It describes the web game as of release 1570 (shared warnings, stage 2). The full contract is the header comment of `src/beast-tells.ts`, and that file is the source of truth. This page gives the map.

## The rule on timing (Tim, 2027-01-01)

"We're not changing the way the monsters move to make them less powerful or slower."

A warning ("tell") never changes timing. Every wind-up and fixed lead is the value in that monster's own data, however quick. There is no shared minimum wind-up: `beastWindup` and `BEAST_TELLS.floor` were removed in 1570.

One exception keeps shipped behaviour exact. The Rendhorn shipped under the old floor, so its own data keeps `REND_ATTACKS[*].minWindup` = 0.62, applied after pacing in `rendhorn-moves.ts`.

## Where things live

| What | Where |
|---|---|
| The contract: record, shapes, severities, kinds per beast, pool, covering test | `src/beast-tells.ts` (imports nothing) |
| The one drawing path: pools, one tell, the shot-lane paint | `src/beast-tells-draw.ts` (imports only the contract) |
| Ordinary monsters and pack bosses: `s.tele` and legacy melee read as tells through a fixed scratch pool | `src/tells-minor.ts` (imports only the contract) |
| Each world beast's moves, damage, hit tests and timing | its own `src/<beast>-moves.ts` and data module |
| Ordinary monsters' attack timing | `ATTACK_MODULES` / `monster-pack.ts` (unchanged by tells) |
| Projectile warnings | `src/enemy-patterns.ts` shot plans, painted with `shotLanePaint` |

## What a tell is

A tell is one pooled record. Its fields:
- `kind`: the beast's own name for the tell;
- `shape`: one of `TELL_SHAPES`;
- `sev`: one of `TELL_SEV`;
- `x`, `y`: origin;
- `a`: heading;
- `span`, `r`, `r0`, `len`, `from`, `half`, `clip` and `cells`: geometry;
- `warn`: seconds until it lands;
- `total`: the whole lead.

**Shapes:** circle, ring (an annulus), band (a travelling ring), lane (a box), capsule (a rounded lane or reach), sector (a cone or an arc of an annulus), and cells (an unfolding net). The header gives the exact covering test for each.

**The tell is the hit.** Each tell's geometry equals the attack's real hit area. Tests probe points just inside each tell, which must be hit, and points just outside, which must be missed (`tests/beast-tells.test.ts`, `tests/beast-tells-2.test.ts`). No hit test reads a tell.

## The look

- **Damage:** every damage tell is the game's one warning pink (`DANGER`) for every beast. Its fill strengthens at 70% of the lead and its edge goes hot at 85%. A second fill grows from the tell's root to its whole shape as the blow lands. Heavy blows get a wider, doubled edge.
- **Other severities:**
  - pulls and pushes: thin pale waves, never pink;
  - safe spots: pale gold;
  - harmless status: pale violet;
  - pattern zones: a dashed edge only;
  - ordinary monsters (`minor`): the same pink with a thinner edge.
- **Reduced motion:** nothing moves with the clock; the growth toward impact stays.
- **Close View:** it captures the Standard View ground pass, so there is one path for both views.

## Who uses it

- **World beasts:**
  - Unfolder, Wandering Belfry, Gnomon, Lodestar Keel, Errata, Stormwheel, Sidelong and Joka (`kaiju`);
  - the Rendhorn;
  - Aeromantle (`octopus`), Thunderbelly (`skyWhale`), Lumenlynx, the lemurs and the Foundry Bailiffs (`bruiser`).
- **Ordinary monsters and pack bosses,** through `tells-minor.ts`.
- **Spot warnings:** the Crimson Tyrant, Doom Chaser and Briar Stag, through `drawWarnAt`.
- **Not yet migrated,** still drawn by their own code: the Stalker, Astral Worm, Listener, Watcher, sea bosses and dungeon traps.

## Adding a beast

1. Add a `BEAST_TELL_KINDS` row.
2. Call `ensureTells` in the beast's pools function.
3. Lay tells with `layTell` for each move's real lead (its `warn`).
4. Draw with `drawBeastTells`.
5. Add the beast to `BEASTS` in `tests/beast-tells.test.ts`. The tell-is-the-hit, timing-is-the-data and save tests then cover it.

Keep everything bounded: one pool per beast, and no allocation per frame.
