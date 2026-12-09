# The Greatbow

Tim's design (2026-12-09), built as written. Where the brief left a choice open, the decision taken and why are listed at the end. Every number below lives in a data table: rules in `src/greatbow.ts` `GREATBOW`, looks in `src/greatbow-view.ts` `GREATBOW_LOOK`, the find in `src/greatbow-find.ts` `GREATBOW_FIND` and `GREATBOW_RECIPE`. The display name lives once, in `src/items.ts` `GREATBOW_NAME`.

## The weapon

A Might + Finesse primary. A huge heavy bow of original design, about the Wayfarer's own height: dark recurved limbs with horn tips, an iron-bound riser and a leather grip. At rest it is carried low and slanted at her side; it is raised upright and drawn to fire. While drawn past the light tier she moves at `draw.moveScale` (55%) of her speed.

## The press (Moon Phase's tiers)

Timings are Moon Phase's: a grace of .12 s, then light at .18 s, medium at .65 s and full at 1.3 s after it, all quickened by Gathered Breath. Holding fully drawn past 1.5 s looses the full charge by itself.

| Input | What happens |
|---|---|
| Tap (released before light) | A volley of 3 quick arrows in a tight 6 degree fan, .48 of a hit each. |
| Light | One fast arrow (1.3 of a hit) that puts **Hunter's Mark** on the foe it strikes. |
| Medium | A sky arrow rises; .45 s later a **rain of arrows** falls round the target (or 5 tiles along the aim) for 3 s, radius 1.7. Every foe in it is struck each .25 s for .32 of a hit. A marked foe struck also **bleeds**. The area rain leaves **no fire**. |
| Full | Three large piercing arrows. The **primary** (3 hits) flies straight, marks every foe it passes and stops at the targeted foe. The two **side arrows** (1.8 each) sweep out 2.2 tiles wide on a smooth arc and curve back in to the target (see below). A **trail of falling arrows** 3 tiles wide follows the primary over its first 5 tiles, one strike every .5 tile (.3 each, radius 1.5). Whatever of that distance the arrow did not fly (it stopped at a close target or a wall) falls where it stopped, so a near target takes most of the rain and a far one leaves it on the ground between. Rain on a marked foe makes it bleed. Each trail strike leaves a **fire patch**. |

## Fire (full draw only; Tim, 2026-12-09)

Each strike of the full draw's trail leaves a fire patch where it lands.

- A patch has radius 1.5, covering the trail's 3-tile footprint, and lives 4 s. A new strike within 1.2 tiles of a live patch merges into it and renews its life, so the 10 strikes of a trail lay about 4 overlapping patches, one every 1.5 tiles, and a close target makes one strong patch rather than a stack. (Before Tim's 2026-12-09 widening: radius .8, merge .6.)
- Every .5 s every foe inside a patch takes .12 of a hit, **marked or not**, and is set burning with the game's own burn (`e.glyphBurn`, the Ignite glyph's status): 1.5 s at .1 of a hit a second, never shortening a longer or stronger burn already on it.
- Bounds: a fixed pool of 10 patches (when full, the oldest is replaced); at most 8 ticks per patch per foe; one patch's tick per foe every .45 s whichever patches overlap; the burn has its own duration.
- Only the full draw's trail makes fire. Medium rain does not (see Questions).
- Drawn in both views: Standard View draws flame tongues over a dark scorch; Close View draws five lit tongues (20 triangles) over a faint, unlit scorch disc (8 triangles). Reduced motion keeps the flames still.
- Saved in `playerRuntime.greatbow.fires` and resumed exactly in its area.

## The side arrows' curve (Tim, 2026-12-09)

The two side arrows fly an eased sine arc from the bow to the target: P(u) = S + (T - S) u + N w sin(pi u), with N the chord's normal and w the width.

- The width is 2.2 tiles at the middle of the flight, but never more than .6 times the distance to the target, so a close shot does not loop round in a hairpin.
- The curve has no corners, its curvature changes continuously, it is widest at the middle, and the two flanks mirror each other.
- The arrows advance by true arc length at 11 tiles a second along the curve, so they keep an even pace. A 7-tile shot takes about .75 s, about the old flight time.
- The heading is the curve's own tangent: the arrowhead faces along the curve, and hits are tested at the points on it.
- `greatbowSidePoint` (in `greatbow.ts`) is the one curve. Both views draw the arrow on it, and its streak bends with it in three short pieces, each laid back along the same arc and turned to the tangent there.
- The drawn side arrow is a little shorter than the primary (scale 1.45 against 1.7), so its rigid shaft does not cut across the bend.
- The earlier quadratic path was already smooth in shape (the two curves nearly coincide), but its arrow sped along the legs and slowed at the apex, and its straight streak and long shaft cut across the bend, so it read as angular.
- A side arrow saved in flight resumes on its arc. An older saved record, which kept the quadratic's control point, reads its width back from that point.
- The awakened Spiral Volley is unchanged.

## Hunter's Mark

A marked foe takes **22% more** from every ranged blow for 8 s: the bow's own arrows (applied in `greatbow.ts`) and any other ranged source (tools and shots; `hit-cast-passives.ts` `passiveHit` reads `greatbowMarkBonus`). Melee, spells and reflected blows are not boosted. The bow's own blows are counted once, never twice. The mark reads as a spinning red-gold diamond over the foe with a red ring at its feet, fading in its last .6 s. Marks are one fixed pool of 24.

## Bleed

4 s, a tick every .5 s at .1 of a hit. A fixed pool of 24, renewed rather than stacked. Drawn as two dark drops falling from the foe.

## Awakened: Spiral Volley

The side arrows no longer arc. They spiral round the primary .55 tiles out, spinning at 12 rad/s, and strike each foe they pass through every .1 s at .45 of a hit, at most 5 times a foe each. Where the primary stops they drill on for .5 s.

## Lattice passive: Predator's Eye

Only with the Greatbow in hand. Damaging a foe within 3 tiles of a marked foe marks it too, for 5 s. Bounded: one spread each .75 s, and only 2 steps from the mark the bow laid (a spread mark cannot start an endless chain). It shares the mark pool.

## Echoes (basic hooks)

Each Echo glyph in the weapon looses a copy of a tap volley or a light arrow at its own delay and share (at most 3 copies, a queue of 8). Copies carry no mark and no procs. Medium and full draws are not echoed.

## Unlock

As Moon Phase and the Bender's Gourd: one deterministic shrine per world, placed on unexplored overworld ground 36 to 52 tiles out (`greatbow-shrine-find:v1`; ground already generated is never changed), with a scent when near. Opening it grants the bow and opens the forge recipe "Shape a Greatbow" (12 cinder iron, 10 lumen dust). The durable record is `save.greatbow` (`ensureGreatbow`, additive at schema 14).

## Bounds and budgets

- Runtime pools (`GREATBOW.pools`): arrows 32, rains 6, trail strikes 16, fires 10, marks 24, bleeds 24, falling drops 32, echo queue 8, flashes 12. Each arrow keeps a 16-entry hit ledger. Movement is substepped (at most 16 substeps, steps of .2 tiles at most). Nothing is allocated per frame.
- Held gear: 86 triangles at rest, 92 drawn (cap 96), plus a 20-triangle nocked arrow on the string while drawing. Shrine: 122 triangles.
- Close View effects: 48 slots (24 under reduced motion) and a triangle budget per quality tier: full 960, balanced 640, low 320. The plan fills marks first, so a crowded frame never loses who is marked; then fire, arrows, rain, drops, bleeds and flashes.

## Decisions taken for Tim

- The bow's burning status is the game's existing `e.glyphBurn`, not a new one.
- Hunter's Mark is +22% (inside the 20 to 25% asked).
- Rain is its own blow kind, so the awakened spiral's per-foe cap counts only spiral strikes.
- Predator's Eye is limited by a cooldown and two generations rather than a per-fight count.
- Echoes copy only taps and the light arrow. Copying the heavy draws would double the fire and rain pools and the cost.
- The forge price matches Moon Phase's.
- The bow scales from Might and Finesse, listed under both.
- The light arrow's share was trimmed from 1.7 to 1.3 so that a light-arrow loop stays below the full draw and well below Iron Fists.
- (2026-12-09) The trail is 3 tiles wide and the fire patches match it (radius 1.5, merge 1.2). The medium rain (radius 1.7, 3.4 across) was already wider and is unchanged.
- (2026-12-09) The side arrows fly an eased sine arc at 11 tiles a second, by arc length, at most .6 times the shot's distance wide.

## Questions for Tim

- The name "Greatbow" (one constant, so easy to change).
- The trail's falling arrows: plain arrows (as built) or daggers?
- Bleed for the rain on marked foes (as built), or a small explosion?
- Echoes: are copies of taps and light arrows enough, or should the heavy draws echo as well?
- Hunter's Mark at 22%?
- Unlock by shrine and forge, as Moon Phase?
- Should the medium rain also leave fire (as built it does not)?
