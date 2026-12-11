# Moon Phase weapon design manifest

Status: implemented and live. r1207 (rapier and Moonbeam), r1208 (Moon Phase naming, left hand), r1209 (single-edged wedge, shoulder carry, slower auger) and r1210 (buffered dash direction) passed GitHub CI and Preview; r1210 is the live release. The Moon Phase refinements (unreleased, visuals only) reshape both forms on one golden hilt, re-key every attack and rename the Lattice passive to Guiding Moonlight; they need their own CI, Preview and Tim's in-app review. The Moon Phase balance pass (unreleased; see "Balance pass" below) changes reach, the counter's aim, the full-charge refund and damage shares. This is not a physical-phone performance claim; `AGENTS.md` still governs release authority.

## Fixed identity and boundaries

Moon Phase is a magic-primary weapon with smaller additive contributions from Might and Finesse. The provisional blend is full-weight Focus plus quarter-weight Might and quarter-weight Finesse; final curves and caps remain pending balance work. Both Moon Phase forms deal primarily magic damage and use this same blend unless a later approved tuning table explicitly divides a compound action. Focus must remain dominant rather than merely sharing an equal three-way scale.

The unempowered weapon is a long, thin rapier with a wide pale hilt and modest reach comparable to the existing Salvage Blade. Its quick basic sequence is slash, slash, thrust. The existing Wayfarer carries it forward with the point angled up in the anatomical **left hand**. Front and rear inspection must establish the hand assignment; screen position or a renamed socket is not sufficient. Do not replace the Wayfarer, invent a new wielder, or add setting lore as part of this feature.

Moon Phase has a base rapier form and an empowered form named Moonbeam. A full moon meter alone does not transform it. Transformation is checked when a hold reaches the full-charge threshold: the gauge must be full at that moment. A partial charge remains a base-form action. Moonbeam is a cyan/teal single-edged jagged triangular greatblade: the black spine forms its straight back, with the cyan mass only on one side rather than a symmetrical double edge. A black spine runs about 80% of the blade length, with the blade tip continuing beyond it, and finer white geometric inlay patterns both broad faces of the blade. The black spine is 2–2.5 times the initial prototype width. When idle or walking, the empowered blade rests over the anatomical left shoulder, angled back and clear of the head; accepted attacks blend out of and back into that carry. The approved dash movement and timing remain unchanged. The hilt must stay proportionate rather than becoming oversized.

Empowerment grants ten accepted attack uses. Each accepted normal combo step, light charge, medium charge or full charge spends one use when it first lands a confirmed hit on an eligible foe, regardless of how many enemies it hits; a multi-target swing, beam, crescent, explosion or repeating contact does not spend once per victim. The action's own hits count, including its spawned waves, crossed cuts, windup ticks, spin crescents, dash contacts and blasts. **A whiff spends nothing** (Tim, 2026-12-11: "Swinging moonbeam without hitting anything won't spend the charges"): an action that is released and completes with no hit costs no use. A charge that never releases is the exception: an overheld or cancelled empowered charge costs one use (see Settled owner decisions). Refused input spends none; Echoes, clones, Rephrase returns and other passive copies never spend, for themselves or for their parent. A full-charged empowered action issues one completion receipt that refunds **two** uses (`MOONBEAM.great.fullRefund`) only when its complete stationary spin → radial crescents → immediate dash → endpoint blast sequence finishes **and the action landed and spent its use**. A whiffed full charge spends nothing and gets nothing back (net 0), so whiffing is never profitable. Spending one and refunding two is net +1 (Tim, 2026-12-11, reversing the 2026-12-09 net-neutral pass): full charges top Moon Phase up, so a player who keeps landing them can stay in it indefinitely, at a damage cost for the slow charge. There is no bank and no per-phase limit. The ten-use cap still applies and any refund past it is lost, so a full charge at ten wastes its extra: the better play is a normal attack first, then the full charge to top up. The refund is independent of how many targets were hit, but it needs at least one landed hit, and cancellation, weapon swap or death before completion forfeits it. Extra enemies, Echoes, reflections, Rephrase copies and other derivatives cannot issue additional completion receipts or refunds.

The meter and remaining-use state survive equipment swaps and save/reload. Moon Phase being unequipped suspends its state: attacks with another weapon gain no Moon Phase damage, meter, Rephrase effect or use spending. Transformation consumes the filled meter. Form is chosen at admission (empowered while uses > 0), and any accepted action keeps its snapshotted empowered form until its lawful follow-ups finish even if its own first hit reduced the counter to zero. A landed normal, light or medium last-use action then leaves zero uses and subsequent attacks return to the rapier; a whiffed one leaves the use, so Moonbeam stays. A landed full-charged last-use action moves 1 → 0 on its first hit and refunds 0 → 2 on completion, so Moonbeam remains available for the next lawful admission.

The full rapier auger now travels at 2.5 tiles per second with unchanged range (7 tiles, or 10 with Rephrase), a 0.3-second repeat-hit interval and the existing per-foe credit cap. Its Close View spiral is approximately 0.4 tiles wide, near the Wayfarer's chest width.

## Meter and transformation contract

- Only confirmed hits made by base-form Moon Phase accrue moon meter. Whiffs cannot farm it.
- Charged base-form hits contribute more than ordinary confirmed hits. Exact contribution values for normal, light, medium, counter and full-charge contacts are tuning data, not fixed here.
- Confirmed hits on distinct enemies and separate authored flurry contacts can each fill the meter; the ten-use action-wide accounting is the empowered cost, not a cap on rapier meter gain. An auger has a separate cumulative per-enemy credit ledger: one normal credit, or at most 1.5 with Rephrase, despite repeated damage. Copies and reflected/passive derivatives never refill the meter. All ledgers remain bounded and deterministic.
- Transformation is sampled exactly when the hold reaches its full-charge threshold, not when the press or hold is first admitted. An already-running auger or another lawful confirmed base-form hit may fill the gauge during the new charge and allow transformation when that threshold is subsequently reached. A partial hold never transforms.
- Entering the base full counter stance locks that accepted action to the rapier. If its gauge fills after the counter stance has begun, it cannot flip into Moonbeam; the next eligible full charge may transform instead.
- Swapping away, saving, pausing, reloading or resuming at a phase boundary must preserve the meter, empowered state, remaining uses, full-action refund ledger and any lawful in-progress action without granting a second transformation, consumption or refund.

## Base-form actions

### Basic sequence

Three quick accepted inputs cycle slash → slash → thrust while the Wayfarer remains stationary, then repeat. The base sequence uses the ordinary primary-weapon reach scaling, including lawful reach modifiers, from its modest Salvage-like baseline. Each accepted step is one action for empowerment-use accounting if a saved or future transition makes that accounting relevant; contacts remain bounded independently of the number of enemies intersected.

### Light hold

Light charge performs a flurry while it repositions (Tim, 2026-12-11: "you should be doing the attack as you're moving"). The step is one action: the Wayfarer travels `MOONBEAM.light.step` (1.2 tiles) over `light.travel` (.28 s; Moonbeam's crossed cuts `light.greatTravel`, .32 s) through the ordinary collision-checked movement hook, in the movement-stick direction read as the charge is let go, else the attack drag, else the aim (never backwards by default). The cuts land at their authored contact times from where the step has carried the Wayfarer, aimed along the step and covering the line from its start through the reach ahead, so they strike what the step passes and what lies ahead; Moonbeam's crossed beams leave from the moving position. A wall stops the travel and the cuts still land. The step's one brief 0.11-second invulnerability window opens with its first moving tick and is never refreshed, so chained light steps keep a vulnerable gap. The committed direction, travel, clock, cuts dealt and invulnerability state survive exact resume without extending or replaying them.

### Medium hold

Medium charge performs a short piercing thrust in the current movement-stick direction. With no movement input it falls back to the normal target aim. It grants no invulnerability. It uses collision-safe movement and piercing contact; exact distance, damage, timing and maximum credited targets remain tuning data.

### Full hold while the moon meter is not full

The Wayfarer holds the rapier overhead with its point down, creating a moderate pull. This stance has two approved outcomes:

1. If a legal incoming attack enters the counter window, Moonbeam parries it, stuns that attack's source, performs a dodge into a thrust, and then releases a long bidirectional beam.
2. If no attack is countered and the hold is released, the Wayfarer remains stationary for a flourish that produces a spiral, piercing auger. Its repeating damage may contact an enemy more than once, but that enemy grants moon-meter credit at most once for this action.

The counter must identify and stun only the lawful source of the parried attack. After the one-tile perpendicular sidestep, the thrust and both beams aim at that source from the post-step position, so a lone attacker is struck; if the source is gone (dead, ineligible or none given) they keep the line held before the step. Timings, widths and damage shares are unchanged by the aim. Counter eligibility, invulnerability, stun duration, pull strength, beam dimensions, auger duration and tick rate remain pending tuning. Once this counter stance is entered, later meter gain cannot transform the current action.

The rapier counter stance has a finite safe full-charge window. At its end the stance drops automatically and applies one substantial stamina charge; it does **not** enter a continuous drain and cannot be held indefinitely. If the one-time charge exhausts stamina, the stance still ends normally. The window duration and stamina amount are provisional tuning data. Paused or backgrounded logical time does not advance the window, and save/reload must preserve its elapsed logical phase rather than restarting it to farm indefinite guarding.

The full stance and the no-hit auger remain stationary. Pulls and damage do not permit locomotion to drift the Wayfarer, and body collision remains active around the stationary body.

Gathered Breath shortens all Moonbeam charge timing, including this finite counter window. Because that leaves less counter opportunity, it also raises the base rapier full counter and no-hit auger damage. It does not add damage to the empowered full spin, radial crescents, immediate medium dash or endpoint blast; their shorter charge time is the complete Gathered Breath benefit.

## Empowered actions

The greatblade's basic attacks are slower horizontal swings. Each launches a long-range piercing crescent; on reaching a wall, that crescent explodes. World impact must be resolved from bounded collision queries, and one crescent cannot create unbounded impacts or projectiles.

- **Light hold:** the same travelling step as rapier light (over `light.greatTravel`), with the same brief 0.11-second invulnerability window; one overhead strike followed by one horizontal strike, each leaving from where the step has carried the Wayfarer, produces the crossed beams. The accepted light action spends one use for the entire authored sequence, not one per reposition, strike, beam, target or intersection.
- **Medium hold:** a moderate pull begins during windup. Blade-tip contact may deal bounded repeating ticks during that windup. The Wayfarer then performs a collision-safe damaging dash in the current movement-stick direction, falling back to normal target aim when neutral, with a blue wake and an endpoint blast. It grants no invulnerability. The whole medium action spends one use.
- **Full hold:** a one-second stationary spin applies a pull and releases radial crescents, then flows immediately into the medium dash and endpoint blast with no second windup. The whole accepted action spends one use on its first landed hit (windup tick, spin, crescent, dash or blast) and nothing if it whiffs. Completing the entire sequence through the endpoint blast after a landed hit produces one completion receipt and refunds two uses: net +1. A whiffed full charge spends nothing and earns no receipt: net 0. Cancellation, swap or death before endpoint completion grants no receipt or refund. Targets, copies, reflections and repeated contacts do not multiply the receipt.

Exact swing speed, ranges, pull strengths, damage shares, tick cadence, projectile counts, wall-blast radius, dash distance and crescent lifetime are pending tuning. “Long-range” must not be implemented as an unbounded world ray.

## Presentation: grips, charged thrust and effects (Tim, 2026-12-09)

These are visuals only; no timing, contact time, travel, pull, damage, use or save rule depends on them.

- **Two-handed Moonbeam.** The empowered greatblade is swung with both hands. In every cut, crossed cut, the full spin, the overhead strike, the charged thrust and the transformation the right hand joins the grip below the left, on the pommel, through windup, contact and follow-through, and lets go in recovery. The share comes from the pose's own weight (`MOONBEAM_TWO_HAND` in `moonbeam-view.ts`), so the shoulder rest, the guard and the counter stay one-handed. The right fist is the left fist mirrored and placed by `MOONBEAM_SUPPORT_GRIP` in `close-view-hero.ts`. The rapier is always one-handed, and its en garde rest and the gold hilt are unchanged.
- **Charged thrust (medium hold), both forms.** While charging, the blade is drawn back in the left hand (Moonbeam: both hands on the hilt), with a slight crouch and the feet set wide and stable (`MOONBEAM_STANCE`). The rapier's free right arm reaches forward like a fencer's aiming arm (`MOONBEAM_AIM_HAND`). On release the blade drives straight ahead, with the left leg forward and bent and the right leg extended behind. The rapier's right hand trails a little behind; Moonbeam keeps both hands on the sword. The lunge is held without a walk or run cycle for the whole glide, then recovers. Close View suppresses gait for that glide, and Standard View already freezes its walking bob while the body is committed. This replaces the earlier one-handed empowered dash pose.
- **Close View cuts (Tim, 2026-12-11), both forms.** In Close View every tap and every cut of the light step is a stepped, weighted sword cut on the Verge Cleaver's swing clock (`MOONBEAM_CLOSE_CUTS` and `applyMoonbeamCut` in `moonbeam-view.ts`): a wind-up and a held cock, the lead (left) foot stepping in as the hips and then the shoulders turn into the cut and the weight goes forward, a whip through the target, an overshooting follow-through and a recovery back to the carry (the rapier's en garde, Moonbeam's shoulder rest). The arm carries the blade from in front of the chest, so it is swung, not flicked from the wrist. The blade crosses the aim exactly at each contact time. Pattern: tap 1 cuts from the sword side across to the right, tap 2 back, tap 3 is a lunge jab; the rapier's light step is three jabs (level, high, low and deep) and Moonbeam's an overhead then a level cut, each landing where `moonbeam.ts` times its hit while the step carries the Wayfarer. The rapier's free hand counterbalances; Moonbeam's joins the grip as above. Reduced motion halves the step and turns, not the blade's path. Medium and full holds keep their keyed poses, and Standard View is unchanged.
- **Effects.** Effects are shaped, animated forms in the lunar palette (`MOONBEAM_FX`):
  - Crescents and crossed cuts open along the swing, lead from where the blade meets the target and fade with range. Returning copies are paler ghosts.
  - The counter lance is a tapered core inside a blooming sheath.
  - Blasts bloom as a dome inside a spreading shock ring, then collapse.
  - The auger is a turning double helix. Thrown and banked daggers orbit and fly.
  - The six falling swords drop point-first with a streak and land in a burst, staying stuck in the ground for a moment.
  - The dash leaves a tapered wake, and for Moonbeam a crescent wave follows close behind the lunge.
  - The Moonbeam thrust's pull draws rings inward while charging. The rapier gathers a glow at its feet.
  - The transformation sends out a shock ring and a rising crescent moon.
  - In Close View every strike leaves a fading ribbon along the arc the blade actually swept.

  All effects draw from the fixed 32-slot pool (12 in reduced motion) within the tier budgets 1024/640/320, and the blade trail reserves its 36 triangles inside the same budget. Reduced motion stops the auger roll, the dagger orbit and the ring motion.

## Buffered charge and manual chaining

Both forms allow the player to begin charging the **next** Moonbeam action while the current attack, authored sequence or dash is still playing. There is one finite buffered intent, never a queue: further presses cannot stack additional future attacks, dodges, dashes or invulnerability. Releasing the buffered hold records the tier selected by its lawful held duration. That selected action begins at the current action's first lawful recovery point, without truncating its owned contacts or follow-ups. This permits seamless manual chains but never automatic repeats.

The buffered intent preserves its held/released phase, committed movement direction, target-aim fallback and selected tier across pause and exact reload. It must not replay the current action or duplicate a release after resume. Swapping away cancels the pending Moonbeam intent without spending meter or an empowered use, while the durable meter and uses continue to survive the swap. A buffered intent does not reserve the form in which it began charging: its form is resolved only when it is lawfully admitted after the current action completes and any earned full-action refund has been applied. Thus a completed, landed full-charged last-use action refunds 0 → 2 before buffered admission and the buffered action remains empowered; a cancelled last-use full action earns no refund and cannot preserve Moonbeam. A refused or cancelled buffer grants no dodge, invulnerability, hit, meter or Rephrase copy.

## Lattice passive: Guiding Moonlight (internal id `rephrase`)

**Guiding Moonlight** (Tim, 2026-12-09) is the player-visible name and supersedes **Rephrase**, which superseded the working names **Recycle** and **Post Phase**. The internal id stays `rephrase` and saves keep storing `field:rephrase`; only displayed text changes. Elsewhere in this manifest, Rephrase means this passive.

Rephrase returns attenuated copies after the originating attack has travelled its outgoing distance. A returned copy is owned by its originating accepted Moonbeam action. It cannot recursively trigger Rephrase, add moon meter, spend another empowered use, or manufacture any other on-hit gauge credit.

Approved returned forms are:

- Base normal confirmed hits bank floating daggers, to a bank of three, then fire them as a volley. The precise release trigger if fewer than three are banked, and behavior when the weapon is swapped before release, remain design details to settle before implementation.
- Base light returns two daggers.
- Base medium returns three daggers.
- A successful base counter returns six slender light-greatswords descending onto the target area.
- The no-hit base full-release auger returns a longer, homing auger. Across all repeating outbound and returned contacts, one enemy may contribute at most 1.5 phase credit for that accepted action.
- Empowered attacks return attenuated copies after their outgoing distance. Their exact attenuation, returned geometry and whether compound actions copy every authored component or a single bounded summary are pending design choices; they must not silently double the original at full strength.

All spawned daggers, swords, beams, crescents, blasts, wakes and augers require explicit caps and deterministic ownership. Enemy work, active projectiles, repeated contacts and world-movement queries must remain bounded. Rephrase must coexist with existing form, tool, spell, Echo, clone and passive systems without taking their action ownership, copying their attacks, or allowing them to copy Moonbeam's spawned extras.

All Moonbeam forms inherently build the existing **Encumbered** condition from landed hits and successful pulls. Whiffs and pulls that move or affect no legal target build none. Use the existing Encumbered ownership, cap, resistance and boss rules rather than creating a Moonbeam-only status. Repeating ticks and multi-target actions require explicit bounded per-enemy credit so one accepted action cannot inflate buildup through frame rate or overlap count.

## HUD and player feedback

Use a compact moon gauge presented as combat status and positioned so it does not cover a touch control. Before transformation it shows meter fill. Once empowered it shows the ten remaining accepted uses. It must communicate full-meter readiness separately from an already empowered state and must restore exactly after reload. The final iconography, labels, colors outside the approved cyan/teal weapon identity, accessibility treatment and compact/portrait placement remain a UI design pass.

## Acquisition

Moonbeam is found once per world at a rare shrine, then additional copies can be forged after the shrine weapon is successfully stored. The version-pinned shrine candidate uses its own deterministic hash stream, selects an unexplored section in the Manhattan ring from 32 through 48 sections, and appends a bounded shrine object only on the section's first sight. It must not regenerate or edit terrain, move existing objects, alter pinned ground, grant the item merely by loading, or replace an unavailable/previously seen destination with a mutation to that section. An unavailable destination advances through the bounded candidate sequence.

Opening the shrine grants the base rare item exactly once and unlocks the recipe only after inventory storage succeeds. A full pack leaves the shrine waiting and grants nothing. Forged copies cost 12 cinder iron and 10 lumen dust, receive stable increasing forged IDs, and spend materials only after storage succeeds. This acquisition is not a new mandatory quest and adds no invented narrative beyond utility labels and directions.

### The Moon Phase gift (Tim, 2026-12-09; unreleased)

Tim: "give everyone in the game a free Moon Phase." Every production journey, old or new, is handed one ordinary, un-awakened Moon Phase once, at the level a shrine find has, in the pack and never equipped, with the line "A gift: Moon Phase has been added to your pack." and a Journal entry. The awakening stays an earned surprise. This is the single exception to "never grant the item merely by loading": it runs once per journey at the production start (`moonbeam-find.ts` `giftMoonPhase`, recorded in `save.moonPhaseGift`), never in the Proving Ground. A journey already holding a Moon Phase is only marked, since a second ordinary copy would be a spare. A full pack still takes the gift. The shrine is unchanged: it is still found, gives its own copy and unlocks forging.

## Persistence and compatibility contract

Any durable state is additive within save schema 14 and normalized through both fresh-save and migration paths. At minimum, the design anticipates a versioned Moonbeam record for meter, form, remaining uses, accepted-action ownership, full-action completion-receipt eligibility/already-applied state and any resume-critical phase data. Old saves must receive safe defaults. Unknown top-level and nested future fields must survive migration, import/export and exact resume. Malformed values must normalize conservatively without awarding meter, a transformation, extra uses or a refund.

Pause, backgrounding, JSON round-trip and reload must preserve committed direction, accepted action, elapsed logical phase, already-credited enemies, projectile/return ownership, counter source and movement receipt where those values are still live. Resume must neither replay already-applied damage nor lose still-pending lawful damage. Death behavior, interrupted actions and cross-area/projectile restoration need an explicit implementation decision and tests before runtime work is called complete.

## Balance pass (Tim, 2026-12-09; unreleased)

- **Reach.** Every Moon Phase contact test in both forms (sweeps, lines including the counter, flurry and dashes, and area hits such as the spin and endpoint blast) adds the foe's body past the standard .38 (`MOONBEAM.body`), as an ordinary swing does in `primaryAttackHits`; Game supplies the rule through `moonbeamBodyPad`. Large bosses are struck at the same reach as with other melee weapons. Travelling crescents, augers and daggers keep their own contact sizes; their wall blasts and Rephrase's falling swords are area hits and read the body too.
- **Counter aim.** See the full-hold section above: the counter re-aims at its parried source after the sidestep.
- **Refund.** Two uses per completed, landed empowered full charge (net +1, capped at ten, overflow lost; a whiffed full charge is net 0), as described under empowerment. Whiffs spend nothing (Tim, 2026-12-11); an overheld or cancelled empowered charge costs one use.
- **Shares (`MOONBEAM` table).** Rapier, a modest buff (Tim: "I guess we can buff the rapier a little bit"): taps [.8, .8, 1.1] → [.9, .9, 1.23] (+12%), light [.55, .55, .7] → [.6, .6, .75] (+8%), medium 1.8 → 1.98, counter 2.2 → 2.42 with beams 1.3 → 1.43, auger 2 → 2.2 (+10%). Moonbeam: swing 1.35 → 3.2 and the forward piercing crescent .75 → .95, with no pack ceiling (Tim: "Let Moonbeam do its thing. It's a big sword, it swings, let it hit all the enemies it hits. The slash beam that goes forward, let it hit"); crossed cuts 1.1 → 1.5, full-charge preparation ticks .12 → .2, dash 2 → 4.3, endpoint blast 1.2 → 2.6, spin .35 → .55; the wall blast (.55) and spin crescents (.18) are unchanged. Rephrase shares are unchanged.
- **Measured (real Game, mid build, single world beast; 60-second averages, transform hold included).** Rapier tap mash 316 → 356 (Bender's Gourd ~350, Verge Cleaver ~407), rapier light-hold loop 440 → 476 (its best loop), empowered taps 368 → 739. Buffered cycles of light fill → transform → empowered play: taps only 335 → 574 (1.21x the rapier's best loop), tap/medium/full 324 → 593 (1.25x), tap/tap/full 321 → 559 (1.17x), medium/full 353 → 627 (1.32x), chained full charges 370 → 666 (1.40x). Early and late builds give the same ratios. On a pack of five, pinned empowered taps 1997 → 3934 (4218 with Rephrase), above the Sentinel Rig with its kit (~3600) by Tim's choice; the taps-only cycle sustains about 2500. Iron Fists stays the most damaging weapon.

## Settled owner decisions (Tim, 2026-12-09)

- The awakening gate on the Moonbeam transformation is intended. There is no hint: discovering it is a surprise.
- Tim, 2026-12-11: an overheld or cancelled empowered charge costs one use; released charges follow the whiff-free rule ("Overheld and cancelled charges still cost 1 charge… it cost 1 to start the charge"). An empowered light, medium or full hold that is overheld past its safe window, or cancelled before release by weapon swap, death, area change, being blocked or anything else, pays `MOONBEAM.hold.abandonCost` (1) once through the paid-use ledger; if a windup tick already paid, it pays nothing more, and it never earns the full refund. A press still inside its tap window is not yet a charge and stays free, as does a charge admitted at zero uses (the rapier). Uses never go below zero. (This restores the 2026-12-09 decision, which the first 2026-12-11 whiff-free change had briefly superseded.)

## Pending design and balance decisions

These are intentionally unresolved and must not be guessed during implementation:

- Magic/Might/Finesse weights, stat curves, caps, upgrade interaction and buff/debuff order;
- damage, poise/stun, charge thresholds, counter safe-window/one-time stamina cost, Gathered Breath counter/auger compensation, Encumbered buildup, meter contributions, use-reset lifecycle and all timing/range/pull/projectile caps;
- exact Rephrase dagger-bank release behavior, empowered-copy summaries and attenuation;
- interaction details for Echo, clones, death, action interruption, area transitions and buffs where the existing system does not already dictate a single result;
- final HUD placement across phone layouts, reduced-motion/flash treatment, audio and accessibility feedback;
- final collision responses at thin walls, corners, ceilings, doors, ramps, moving bodies and dense enemy groups.

## Staged implementation plan

1. **Data and save contract:** add balance tables and versioned schema-14 normalization; prove defaults, unknown-field retention and round trips before connecting combat.
2. **Base weapon and presentation:** add left-handed rapier carry, slash/slash/thrust, charge admission and bounded base action receipts without transformation or Rephrase.
3. **Moon meter and transformation:** add confirmed-hit accrual, full-meter/full-hold gate, persisted form and ten-use accounting.
4. **Empowered action set:** add greatblade geometry, swings, crescents, collision-safe movement, pulls and bounded impacts.
5. **Rephrase:** add nonrecursive ownership, base returns and the approved 1.5 phase-credit cap, then empowered attenuated returns.
6. **HUD and Proving Ground exposure:** add compact touch-safe status and isolated fixtures for every action, interrupt and resume phase.
7. **Integration and acceptance:** run full regression, build, exact Preview and hosted/device checks. Balance and physical-phone performance require measured evidence; automated tests alone do not close them.

No stage may be described as delivered solely because this manifest exists or because an earlier stage's source checks pass.

## Acceptance matrix

| Area | Required evidence before completion |
| --- | --- |
| Save schema 14 | Fresh save, every supported migration, JSON round-trip, malformed normalization, unknown top-level and nested field preservation, and pause/reload at every live action phase. |
| Full resume | Resume before contact, after partial repeating contact, during pull, counter safe window and its one-time stamina charge, either light's 0.11-second invulnerability phase, dodge/thrust, beam/auger, transformation threshold, each empowered full phase before and after refund eligibility, dash, wake/blast, a held or released buffered intent and Rephrase return without duplicate or missing effects. Pause freezes the window; reload cannot reset it, extend invulnerability, reapply its one-time cost, duplicate the buffered release or duplicate/lose a refund. |
| Proving Ground | Isolated fixtures for base and empowered normal/light/medium/full actions, legal and refused counter, no-hit release, meter threshold, all ten uses, swap-away/off-weapon actions and Rephrase forms. Scratch storage must remain isolated from journeys. |
| Movement and body blocking | Base normals, the full stance and no-hit auger remain stationary. Both light repositions accept every stick direction including forward and grant exactly 0.11 seconds of invulnerability. Both medium movements use current stick direction or normal target aim when neutral and grant no invulnerability. Repositioning, counter movement and empowered dashes respect actual solid-body collision plus walls, doors, corners, elevation and endpoint recovery; no tunnelling, embedding or body-block bypass. |
| Counter stamina | The finite safe full-charge window auto-drops the stance and applies one substantial stamina charge exactly once, never a continuous drain. Verify provisional window/cost data, exhaustion, pause/background freeze and exact reload continuity. |
| Meter and uses | Confirmed base hits on distinct enemies and separate authored flurry contacts accrue; charged hits accrue more; whiffs and extras accrue none. Exercise gauge fill before press, during charge from an existing auger, immediately before the full threshold, and after counter-stance entry: only a full gauge sampled at the threshold transforms, and an entered counter stance cannot flip. Empowered normal/light/medium/full actions each spend once on their first landed hit regardless of targets/ticks, and released whiffs spend nothing; an overheld or cancelled empowered charge spends one use once (nothing more if a windup tick paid). One completed, landed full-action receipt refunds two regardless of target count, so a landed full charge is net +1 and a whiffed one net 0 (never above the cap of ten). Interruption, swap or death before completion refunds none; enemies, Echoes, reflections and derivatives add no receipts. Swap/reload preserves exact values and receipt state. |
| Buffered chaining | In both forms, begin the next hold during every current attack/sequence/dash, release at each tier, and prove exactly one intent starts at lawful recovery. Cover hold/release across reload, buffer cancellation on weapon swap, body-blocked movement, refusal with an occupied buffer and no stacked dodge/invulnerability. At the last use, prove landed normal/light/medium end at zero (a whiff keeps the use) and admit the buffered next action in base form, while a completed, landed full action spends 1 → 0 on its first hit, refunds 0 → 2 through one receipt before buffered admission and therefore admits the buffered next action empowered. |
| Echo and clones | Moonbeam Echo/clone copies retain captured damage and presentation but generate no meter, uses or further copies; attacks belonging to other weapons, tools, spells and forms receive no Moonbeam benefits. Spawned extras cannot be echoed, cloned or rephrased recursively. |
| Death and interruption | Test death, swap and every higher-priority interruption at each committed phase, including a pending counter, return and empowered-full completion receipt. Cancellation before full-sequence completion forfeits the one-use refund; completion applies one receipt once. No interruption, resume, enemy count, Echo, reflection or reordered follow-up may duplicate it. |
| Buffs and scaling | Table-driven Magic-primary plus lesser Might/Finesse contribution, upgrade and buff ordering, caps and negative/malformed values; measured comparison against existing weapons before final tuning. |
| Gathered Breath and Encumbered | Gathered Breath shortens every charge and the counter window, boosts only the base full counter/auger compensation, and adds no empowered-full damage. Every form's landed hits and successful pulls build existing Encumbered within its ordinary ownership/cap/resistance rules; whiffs do not. |
| Geometry and ownership | Left-hand carry from front/rear (rapier en garde, Moonbeam resting on the left shoulder), Moonbeam swung two-handed with the right hand landing on the pommel, the charged-thrust charge and held lunge in both forms, rapier and greatblade silhouettes on one golden hilt, 80% black spine, connected white inlay, proportionate hilt, wall impacts, piercing limits, counter-source identity and per-enemy repeat-credit ledger. |
| Bounds and performance | Maximum concurrent enemies, projectiles, returned copies, repeated contacts and world queries asserted under dense combat. Measure desktop and physical-phone frame rate, frame pacing, thermals and touch-control clearance at supported quality tiers; include reduced motion and background/resume. |
