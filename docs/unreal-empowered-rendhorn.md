# Design: the Rendhorn's storm form (red and black lightning)

**Status: a proposal. Nothing here is built.** Tim asked for it on 2027-01-01. The idea, the look and the kinds of attack are Tim's; the numbers and chances are suggestions, and the open choices are in section 8. It was written by the Unreal project's research session for the web-game session to build. One set of rules serves Standard View, Close View and Unreal, which runs these rules.

## 1. What it is

The same creature, a Rendhorn with a flag, in a second skin. The normal Rendhorn keeps its red cracked skin. The storm form wears the Questing Beast's scales, and three of its sword moves bring down red and black lightning instead. It is **a different fight, not a harder one**: same health, same damage for each blow, same warnings, cooldowns and pauses.

- `isRendhorn`, the codex, the bounty, the lore and the Shatterstar see an ordinary Rendhorn.
- The flag: `e.rhStorm` on the creature, `storm: true` on its hunt record (additive at schema 14, normalised to a boolean; absent means normal).

## 2. The moves

Seven moves stay as they are. Three are replaced, each by a row that **copies the warning, recovery, cooldown, range, weight and damage of the move it replaces**. Keep `REND_ATTACKS` untouched and give the form its own move list.

| New row | Replaces | `windup` (played at 1.68) | `cooldown` | `range` | `damage` | `recover` | weight |
|---|---|---|---|---|---|---|---|
| `rhSkyfall` Skyfall | `rhOverhead` | .85 (1.43 s) | 6 | 0 to 4.2 | 1.2 | .7 | 3 |
| `rhStormSlash` Storm Slash | `rhCleave` | .7 (1.18 s) | 3.6 | 0 to 3.8 | 1.15 | .45 | 4 |
| `rhBlackRain` Black Rain | `rhFlight` | .8 (1.34 s) | 9 | 2 to 12 | 1.2 | .6 | 2 |

All three keep `minWindup` .62 and `big: true`. No bolt is `jumpable`: it comes from above.

```js
export const REND_STORM = Object.freeze({
  version: 1,
  skyfall: { reach: 2.8, erupt: .45, // s before its recovery, as the Slam's eruption
    single: { r: 1.5, track: .55, share: 1 },
    triple: { chance: .4, r: 1, every: .9, track: .5, reach: 3.4, share: .45 } },
  slash: { rows: [1.7, 3.3, 4.9, 6.5], bolts: [3, 3, 4, 4], angle: [50, 42, 42, 36] /* degrees between bolts of a row */, r: .85, rowEvery: .16, share: 1 },
  rain: { volleys: 4, every: .8, lead: .85, around: 6, spacing: 2.6, r: .8, first: .45, share: .12, active: 1.2, rise: .9 },
  arrives: .2, fromQuesting: 1 / 3, fromRendhorn: 1 / 3,
});
```

Every bolt strikes within its mark's `r` plus the usual `PAD` (.3). `share` is a share of the move's damage. The .45 and .12 are the Sundering Slam's own shares for its eruption and its burning ground.

**Skyfall.** The blade goes up to the sky and is driven into the ground as the bolt lands. A hashed pick chooses one of two:
- *One bolt* (60%): a great mark on the Wayfarer, no farther than 2.8 tiles from him. It follows for the first 55% of the warning, then holds.
- *Three bolts* (40%): the first lands when the warning ends. The second and third are each marked as the one before lands, and land .9 s later. Each mark follows for its first half, up to 3.4 tiles from him, then holds.

No lava, no fissure.

**Storm Slash.** The first cut is the Great Cleave's, unchanged, blade and all. Where the second cut would come, the slash sends lightning outward instead. When the first sweep ends, four rows of marks open in a fan, aimed at the Wayfarer. The first row lands exactly when the second cut did, .62 s later. Each further row lands .16 s after the one before. One slash hits once at most, as the Ground Wave does.

**Black Rain.** He does not fly down a lane. He lifts .9 tiles on his wings, holds the blade to the sky and hangs there for 1.2 s, then recovers. Four volleys fall. The first lands when the warning ends, the others .8 s apart, so the last two fall while he moves on, as the lava wake does now. Each volley is seven marks: one on the Wayfarer, six around it at 2.6 tiles, turned by a hash. Each is shown .85 s ahead and does not follow. The first bolt to hit in a rain does .45, later ones .12. No lava.

**Ending early.** A stagger, his death, the shift, a flight home or a reload drops every bolt that has not landed.

## 3. Marks

Use `beast-tells.ts`, and lay each mark for its real lead. New kinds in `BEAST_TELL_KINDS.rendhorn`:

- `bolt: T_("circle", "blow")`
- `skyBolt: T_("circle", "heavy")`, for the single great bolt

At most **14 bolts are marked at once** (the slash). Raise the pool's `cap` from 14 to 20: this pool reuses its oldest mark when full, so a full one would silently lose a bolt. Old saved pools are already made again when their size differs.

**Color.** The contract paints every damage warning in one pink. Tim asked for red and black lightning. We suggest a style of its own for these two kinds: a near-black outer ring (`#0c0206`, .10 tile), a red line inside it (`#ff3c46`), black cracks, and a red fill (`#e2102c`) that grows from the middle as the strike nears. Shape, growth and the 70% and 85% steps stay the contract's.

By calculation, on flat sample colors, the black ring stands out at 6:1 on grass, 13:1 on sand and 18:1 on snow, and the pink edge at 1.3, 1.4 and 1.8. On dark ash the ring drops to 2:1 and the red line carries it at 2.9:1. Not tried on a phone in sunlight.

## 4. How it appears

| Moment | Rule | Chance |
|---|---|---|
| A Rendhorn is met | Its own hash, after `rendhornClaim` has claimed the section. Claims and pool picks do not move | 20% are already in the storm form |
| The Questing Beast reaches half health | The 30% roll stays. When it succeeds, a second hash picks the form | 2 in 3 normal Rendhorn, 1 in 3 storm form |
| A normal Rendhorn reaches half health | The same 30% roll. When it succeeds, a second hash picks | 2 in 3 Questing Beast, 1 in 3 storm form |
| A storm Rendhorn reaches half health | The same 30% roll | Always the Questing Beast |

So about 30% of fights that begin with a Rendhorn show the storm form at some point, and about 12% of those that begin with a Questing Beast.

Everything else is the existing shift: 1.4 s, the ring, .35 s, the new form at full health, at most two a fight, skipped by one blow of more than half its health, one bounty to the form felled. Suggested hash keys: `<seed>:rend-storm:v1:<cycle>:<rx>:<ry>` for a meeting, and `beastShiftRollKey(...) + ":storm"` for a shift. The existing keys stay as they are.

**Needs care in the code:**
- Rendhorn to storm Rendhorn is a shift between **the same kind**. `BEAST_SHIFT.forms`, `otherFree` and `beastShiftForms` all assume the two kinds alternate. A hunt with forms `["rendhorn", "rendhorn"]` fails the alternation check today and would be read back as `["questingBeast", "rendhorn"]`.
- That matters for the Shatterstar: a fight of Questing Beast, Rendhorn, storm Rendhorn would be read back as Rendhorn, Questing Beast, Rendhorn and would earn the horn by mistake. Let the check accept a Rendhorn after a Rendhorn when the later hunt is `storm`.
- `otherFree` refuses a shift to the Rendhorn while a Rendhorn hunt is active, and here that hunt is his own.
- The Shatterstar needs Rendhorn, Questing Beast, Rendhorn. The storm form counts as a Rendhorn in either place. Rendhorn, storm Rendhorn, Questing Beast does not earn it.
- The storm form and the Questing Beast never share a section, as now.

**The Shatterstar ally stays the normal Rendhorn.** Its marks would fall around the Wayfarer, and its blows are routed differently.

## 5. Look

- **Skin:** the Questing Beast's scales on the same body. Horns, blade, wings and eyes stay his. Small red and black arcs run along the blade and horns.
- **Change:** in the shift's crack, the red skin splits along its glowing cracks and falls away. The scales are underneath.
- **A bolt:** black outside, red inside, a thin pale core, lit for .12 s, then a scorch mark and a few sparks.
- **Flashes:** never light the whole screen. A slash is one light that travels outward with the rows, not four flashes; a rain flashes 1.25 times a second. Reduced motion: marks as they are, bolts as a still line with no flash.

| At most, at once | Phone | PC |
|---|---|---|
| Marks (the same everywhere: they are the rules) | 14 | 14 |
| Bolts lit | 7, no side branches | 7, with branches |
| Lights | 1 | 4 |
| Sparks | 60 | 300 |

These visual limits are estimates and have not been measured.

## 6. Poses it needs

1. Sky call: blade straight up, chest open, head back, wings half out; then the blade driven into the ground on the strike.
2. The second and third bolt: the free fist raised, then torn down, once for each.
3. Storm Slash: the Cleave's first cut, then a rising rip that ends with the blade pointing down the fan as the first row lands.
4. Black Rain: hanging on open wings, blade to the sky, body arched, one pulse through the spine for each volley, then a heavy landing.
5. The change: the red skin breaking away inside the existing 1.4 s rise.

## 7. What was tested

A prototype ran round the real rules (release 1571, real ground), without graphics. 28 fights of a minute at each distance, against a runner who circles and never dodges:

| Distance | Damage a minute against the normal Rendhorn |
|---|---|
| 1.8 tiles | 93% |
| 2.6 tiles | 102% |
| 4.5 tiles | 104% |

- **The rain always leaves a way out.** In 3,200 rains on eight grounds, someone who walks, never dodges and needs a quarter of a second to react was never caught.
- **Three bolts** are .9 s apart and the dodge is ready every .75 s, so each can be dodged.
- **Storm Slash:** any one spot is struck within .16 s, and a dodge is safe for .42 s, so one dodge clears it.
- His own warnings did not change. The shortest mark is .62 s, the one his second cut already has.

Not tested: the way it appears (section 4), the look, speed on a phone, a real player.

## 8. For Tim to decide

1. **Marks:** red and black for this form, or the game's pink as for every other danger? We suggest red and black, because the black ring shows up far better on bright ground.
2. **Chances:** 20% on meeting, 1 in 3 of the changes.
3. **The Shatterstar gets a little rarer.** Some fights that would have gone Rendhorn, Questing Beast, Rendhorn now turn to the storm form first: about 7% of Rendhorn fights can earn it, down from 9%. To keep 9%, let only the Questing Beast turn into the storm form.
