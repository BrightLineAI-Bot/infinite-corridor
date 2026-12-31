# Art bible: pixel scenes (Tim's standing decision, 2026-12-31)

Every pixel scene must reach **at least** the quality of the reference below. That covers capture scenes, story scenes, Glimpses, travel scenes like the Crown Sling flight, cutscenes, and any future painted scene.

- This is a floor. A scene below it is not finished, whatever its tests say.
- Read this document before starting any scene, and check the result against it before reporting.

## The reference: "Aurora Falls"

- **Source:** "Aurora Falls", an animated pixel-art GIF of a few seconds, posted to r/gifs by u/Polyphonic_Pirate. It is another artist's work. Use it as the quality and style bar only, and never copy its composition or details into the game.
- **Tim's copy:** four frames are in `USER FILES/art-reference/` (private reference, never shipped or copied into the game).
- **The scene:** a portrait frame (about 9:16) looking up a deep gorge.
  - A tall waterfall pours from a notch at the top into a mist-filled basin.
  - An aurora of teal, green and violet ribbons fills the sky above the falls.
  - Huge dark cliffs frame both sides, faceted into chunky planes with moss on their lit ledges.
  - Lower left, a small cloaked figure stands on a rock outcrop holding a lantern. Warm lamplight catches the ledge and the figure's rim.
- **The motion:** the aurora ripples, the waterfall streams, and the mist and spray boil, curl and wisp continuously. Every frame differs in the soft volumes while the rock holds still.

## What makes it professional

Every scene needs all of these.

1. **Hue-shifted colour ramps.**
   - Each material is built from a ramp of 5–7 related colours, with shadows shifting cool (blue and violet) and lights shifting warm.
   - No flat fills.
   - No single-colour polygons standing in for a form.
2. **Clustered pixels, not noise.** Colour sits in deliberate clusters and facets, with chunky planes on rock and vertical streaks in water. Use dithering only at the seams between ramp steps, never as an overall texture.
3. **A clear light plan.**
   - **Key light:** one strong source (moon, aurora, lava, lantern, sunset).
   - **Fill light:** a cooler ambient.
   - **Rim light:** a warm or bright edge where the light grazes a form. In the reference this is the lamplit ledge and the figure's edge.
   - **Value structure:** forms read as light against dark or dark against light, never mid against mid.
4. **Atmospheric depth.**
   - Far planes are paler, bluer and lower in contrast; near planes are darker and higher in contrast.
   - Mist and haze sit between the planes.
   - Every scene has at least three readable depth planes: foreground, middle ground and distance.
5. **Texture everywhere it belongs.** Rock facets with lit tops and moss, water streaks with highlight flecks, layered soft cloud and mist masses, scales and plates on creatures, veins in wing membranes.
6. **Living ambient motion.**
   - Mist, smoke, steam, spray, cloud, aurora, ash and embers drift and wisp in every shot, moving at different speeds in layers, with curling edges (domain-warped noise) and soft density changes.
   - Solid things hold still unless they act.
   - Under Reduced Motion and Safe Mode the scene holds as calm stills, with no flashes.
7. **Cinematic composition.**
   - A strong focal subject placed with intent (thirds, framing by dark masses).
   - Readable silhouettes against the brightest area.
   - Scale contrast (a small figure against vast terrain, or a vast creature filling the frame).
   - Shots that cut with purpose.
8. **Creatures painted like the world.**
   - Creatures are lit, shaded volumes with texture, rim light, specular glints on eyes, horns and teeth, and a selective dark outline on the shadow side only.
   - They are faithful, upgraded versions of their in-game Standard View model: same colours, silhouette, body plan and signature features. Do not invent new designs.

## Creature tone (Tim, 2026-12-31)

**Nothing is cute.** Every creature is majestic, regal, terrifying, godlike, wild and feral.
- **Who they are:** none of them exist to impress anyone. They live their own lives, almost trapped in the Corridor. Each is essentially a wayfarer of its own species; some are kings and queens, some the great wise elders of their kind.
- **How to show it:** low camera angles, slow deliberate motion, eyes that know you, scale, and creatures that own their space.
- **The exceptions:** the Aeromantle and Thunderbelly may carry a hint of charm, and even they stay dignified.

**Art direction that serves this:**
- **Staging:** dusk, night, storm, fog or backlight, never flat midday. A creature is mostly a strong silhouette with a hot rim light and a few lit planes, with the rest falling into shadow and mist.
- **Setting:** creatures sit in big environments, framed by dark foreground masses.
- **Close-ups:** only on lit detail.
- **Restraint:** understatement often beats showing everything. The Doom Chaser is only its eyes in the dark; the player has fought it and knows what it is.
- **Anatomy:** one continuous, weighty body. Never disjointed parts, inflated tubes or smooth balloon shapes.

**Mood references Tim has named.** Take mood and pose from them; never copy a design.
- The Questing Beast: Nosferatu Zodd from *Berserk*, a bestial demonic warrior-beast with hunched power, horns and a vast wing span.

## 2D animation: spins and turns (Tim, 2026-12-31)

- **No card flipping:** never show a spin or spinning attack by rotating, mirroring or squashing a flat 2D figure, so it goes thin edge-on like a card turning in 3D.
- **A sequence of drawn poses:** draw it as distinct key poses: front, three-quarter, side, back three-quarter, back, and around. Body, limbs, hair, beard and cloth are drawn correctly in each.
- **Timing:** each spin has anticipation, the turn, contact and follow-through, so it is believable.

## Lessons from the capture-scene reviews (Tim, December 2026)

These rules come from every note Tim gave while 43 capture scenes and the Watcher were reworked, and from what fixed each one. Apply them from the first draft of any new creature or scene.

### 1. One body, never parts
Tim's most repeated note was "jointed", "disjointed", "segments", "stacked tubes", "pasted on like card or paper".
- **One sculpted mass:** build every creature as one continuous form. Trunk, neck, head, tail and near limbs go in one sculpt group, blended where masses meet, with no creases or seams.
- **Tails, necks, serpents and worms:** one swept tube along a smooth spline (`sweptTail`), tapering continuously. Never chains of capsules with visible joints. This fixed the Lumenlynx, Sun Titan, King Cobra, Mimic Eye and Stegosaurus. The Tremor Worm is the exception: its ringed segments are its in-game design.
- **Limbs:** single tapering chains with round joint caps as wide as the limb. Muscle bellies taper into joints. Limb lengths stay constant through poses. Knees and elbows bend the right way (two-bone IK).
- **Hair, beards, cloth, wraps and armour:** grown from or wrapped around the body volume. They follow its turn, are shaded with its light, and are attached at their roots, swinging with weight but never flying off. No flat cards stuck on top.
- **Outline:** one silhouette outline around the whole figure, never lines between overlapping parts. Shading runs unbroken across joints.

### 2. Clean lines and a consistent finish
- **Silhouettes:** clean edges, no jagged or nibbled outline roughening. The Triceratops's "crumpled clay" look came from heavy texture, bump relief and edge noise on flat-lit hide.
- **Texture:** subtle, and only where light falls: fine pebbling, a few folds. Never noisy speckle or busy dither across a form.
- **Light:** broad clustered light and shadow planes with the hue-shifted ramp, real shadow areas, and a rim only on the edges that face the light (`edgeRim: false`), never a pale outline all the way round like a sticker.
- **Judge the set together:** hold a new creature next to the approved ones (Doom Chaser, Crimson Tyrant, Stalker, Pachydomus, Spinosaurus, Wild Stegosaurus). If it looks like a different art style, it isn't finished.

### 3. Proportion and anatomy
- **Legs:** no chunky legs. Legs are lean, tapering to narrow ankles and feet, unless the in-game model is genuinely stout (Ankylosaurus, Mountain Turtle, Hodback).
- **Real animals:** follow real anatomy. The Triceratops failed until it was rebuilt as the real animal: a deep barrel body, a huge low-held head with forward horns, a short thick tail and pillar legs.
- **References:** when Tim gives one (the Lumenlynx figure, a mood like Zodd for the Questing Beast), take its proportions and character, never copy it outright.
- **No misreads:**
  - no human-like tongue or pink open mouth (a snake's is a thin forked tongue, the threat is fangs);
  - nothing in the middle of a face that reads as a nose (beards rise unevenly, with no central peak);
  - eyes must read as eyes and teeth as teeth;
  - no ridiculous skull domes.

### 4. Faithful to the game's model
- **Match the model:** every creature is an upgraded version of its in-game Standard View model: colours, silhouette and signature features. Render the model with the game's own draw function first and keep the crop beside every review frame.
  - Tim caught every drift: the Crimson Tyrant is red, the Triceratops is yellow and orange, the Stegosaurus plates are broad pentagons, the Hodback is the turret beast it is in the game.
- **Close View model:** where Tim points to it, it is the reference for a feature (the Sun Titan's fire mane around a blazing light core).
- **Never invent a new design.** If a model and Tim's description disagree, ask.

### 5. Tone and staging
(See Creature tone above. These are the notes that recurred.)
- **Majestic, feral and terrifying, never cute or goofy.** A low camera, slow deliberate motion, scale.
- **Understatement:** the Doom Chaser is only its eyes; the Sun Titan's face is never seen, the screen whites out as it looks at you.
- **Light:** creatures that are light sources light their world (firelight on dunes, palms and water).
- **Staging:** dusk, night, storm, fog or backlight, with mist, smoke and cloud always drifting.
- **Story beats:** when Tim describes them, follow them exactly, as choreography (the Gnashmane's bites, the Kitefather's bay, the Machine Queen's alley, the Watcher's throne).

### 6. Protect what Tim approved
- **Approval locks it.** When Tim approves a creature, scene or detail ("perfect", "looking good", "leave it"), freeze it. Later passes touch only what he flagged.
- **Regressions cost time:** the Doom Chaser's added face, the Apatosaurus's reframing, the Tremor Worm's smoothing, the Sun Titan's spikes, and the earlier "everything got worse" round all came from changing approved work.
- **Keep the "before":** for every change, keep the version it replaced, so a reversal ("I liked the older one") is one step.
- **Make the smallest change that answers the note.** "We went too far" means undo, not push further.

### 7. Review hand-off
- Show Tim large full frames (540×960 tiles or a 4× hero), never thumbnails, with the in-game crop on each. Use pages of six for phone viewing, and before/after for every change he asked for.
- Report honestly what still falls short, scene by scene.

### Build checklist for every new creature or scene
1. Read this bible.
2. Render the in-game Standard View model (and the Close View model if it has one), and keep the crop.
3. Write down its signature features and colours.
4. Pick the staging (time of day, light source, environment, three depth planes, drifting volumes) and the creature's mood. Majestic, feral, never cute.
5. Sculpt one continuous body. Use swept splines for tails, necks and serpents, lean tapered limbs with round joints, and grown or wrapped hair and cloth.
6. Light it with ramps, shadow planes and a light-facing rim. Keep texture subtle and the outline clean.
7. Check for misreads (mouth, tongue, nose, eyes, teeth) and proportions (legs, head size) against the real animal or the reference.
8. Put the 4× hero beside ref1.jpg and beside two approved creatures. Iterate until it matches the set and the bar.
8a. Measure the build: the whole scene must build inside the calm wait's painting budget (see Process, item 5). Over budget is a defect.
9. Show Tim large frames with the in-game crop. After his notes, change only what he flagged, and keep the before.

## Process

1. **Reference.** Before drawing a creature, render it with the game's own Standard View draw function and keep that render as a reference crop.
2. **Iterate against the bar.** Render the hero frame at 4× scale next to the reference and judge honestly: is it in the same league? Iterate until it is, with several rounds of render, critique and fix. Thumbnails hide problems, so judge full-size frames.
3. **Show it to Tim.** Use large full frames, with the in-game reference crop on each, before anything ships.
4. **Engine.** The engine is src/pixel-scene.ts, whose header explains that it was first built after this same reference.
   - Use its rock, mist, aurora, water and light layers at full strength.
   - Paint creatures with lit, textured volumes, never flat `shapes`.
   - Phone budgets still apply: deterministic, cached static layers, bounded build time and memory.
5. **Build budget:** every scene's whole build fits inside the calm wait's painting budget (measure it; no catch-up slice, no stutter). Over budget is a defect, not a polish note. (Tim, 2026-12-31: "all scenes have to fit within that budget... no stuttering, no lag". The budget is CAPTURE_SCENE.delay × 60 frames × CAPTURE_RUN.prepMs, 420 ms on the reference machine; tests/capture-scenes.test.ts holds every scene to it by the painter's own work count, capture-scene-run.ts CAPTURE_BUILD.)

## History

- **2026-12-31:** Tim judged a batch of capture scenes "kindergarten art". They were flat-polygon creatures in full light.
- He re-sent this reference and made it the standing bar for every scene: "This needs to be hard coded so we don't forget it... whenever we go back to make a scene... it has to be at least this quality."
