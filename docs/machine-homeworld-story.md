# The Calcine: the Machine Queen's homeworld (story and quest design)

Draft 2, 2026-12-10. Approved by Tim as design (section 6); nothing here is built yet. Tim asked for a machine city far past a thousand: the Machine Queen's
home world, a traditional quest chain with several bosses. There are outer quests around the region, then a capital to cross with
stealth, then a citadel with generals, and the Queen at the top.

This document covers only the story and the quest design. The region's ground (palette, flora, architecture and layout) belongs to
`docs/machine-homeworld-design.md`, written in parallel. Where this document names a district or a building, it names a story role,
not a place on a map. The names here are proposals, to be reconciled with that document.

Tim's standing taste is exploration-first, with no nagging objective lists. This region is his explicit exception. The guidance is
clear but quiet:
- one line in the Journal at a time;
- the compass follows the step the player chose;
- the quest giver says what is next only when spoken to.

Nothing fails a journey. Being seen in the capital starts a fight; it never sends the Wayfarer back to the start.

---

## 1. Premise and motivation

### Who the Queen is (for us; never stated)

Today she is a roaming world beast (`src/machine-queen.ts`, `src/machine-thralls.ts`). Wherever she walks, the creatures change one
after another: porcelain plates close over them and red light runs in their seams. Her home is "the glass".

The reading this region adds is that **she keeps things by remaking them**. Clay holds the shape of the last hand on it, and firing
makes it hold that shape for good. Her city is everything she has ever fired: creatures, roads, a whole remade village, and the
faces of everyone taken. Nothing in Sinter wears or thins; it is the densest ground in the Corridor. The cost is that nothing in it
is itself any more.

This is section 1 of the bible ("made of what is read and remembered"; "density, not matter") turned hard and white. It is shown,
never said: no line in the game uses "remember" or "forget" about her.

Three readings stay open, as for the Pentagons:
- she was made, as a figure is made, to hold one face, and went on holding everything;
- she is the Corridor's own density gone wrong, a place that cannot let anything pass downstream (the river and its eddies);
- she is a seam from another page, a people that keeps its dead this way.

### Why the Wayfarer goes: three options

| | Premise | Tie to the bible | Strength | Risk |
|---|---|---|---|---|
| **A** | **The Lens.** At the top of her citadel the Queen keeps a lens cut from the same white as her crest: the open eye of the Watcher's sigil, copied by a hand that does not understand it. Whatever it looks at long enough is remade. She is trying to do what the Watcher does (hold every page by watching it), the only way she knows. Taking the Lens from her crown gives the Wayfarer something that can look toward the eye and not be remade by it. | Section 9 (the Watcher's arc): something that moves the Wayfarer toward the eye without spending section 1's truths. | Gives the chain a point beyond itself, which Tim asked for. | Must not compete with the Watcher's arc; the Lens has to be an extra way, never a required one. |
| **B** | **The Blanks.** She remakes everything she reads, and she cannot read the Wayfarer: there is nothing on the page to copy. So her moulders have been making blanks: figures in a muted green cloak with a bronze clasp and no face, a whole street of them. Her city has mobilised because the one thing it cannot keep has come. | The Wayfarer unread, and the dread undercurrent (section 1, 2026-11-15). | Eerie and specific. | Puts the Wayfarer at the centre, which the bible forbids as a main theme. Use it only as a seam. |
| **C** | **The Saggars' errand.** The Queen suffers no one to live outside her city, so the ones she has no use for hide inside it. They live in a backwater of Sinter that her order does not look at, in stacks of discarded saggars (the fireclay boxes ware is fired in). Some are refugees the remaking passed over. Others are failed models, meant to be broken and refired, who chose to live on. One of them, a potter called Dorcas Pyne, came after her son, who went to work the far kilns and did not come back. She asks the Wayfarer to bring him, or his face, home. | Single human lives (section 4); the river's eddies (what is passed over collects somewhere). | Gives the chain a human heart and a quest giver. | Not enough on its own to reason the whole citadel. |

**Recommendation: A, carried by C, with B as one quiet seam.**
- The Saggars give the quests and the reason to start (C).
- The Lens is what the Wayfarer comes away with that matters later (A).
- The blank figures are one district and one plinth, and are never explained (B).

### Who opposes her

| Option | Who | Role in the chain | Voice |
|---|---|---|---|
| **The Saggars** (decided: the quest hub, Tim 2026-12-10) | A hidden backwater inside Sinter's bounds, not far from the White Mitre, tucked where her order does not look: under the viaducts, in disused cooling vaults and the old slag quarter. Its people live in stacks of discarded saggars, because fire passes over a saggar. They are second- and third-class lives: refugees left behind (kiln-hands, a carter, children born there, Dorcas), and the Unfinished (below). All of them are meant for breaking and refiring, and all live on in hiding. | Quest giver (Dorcas), shelter, an early foothold at the capital's edge, and the place the aftermath changes. | Plain and practical; nobody talks about the Queen by name. |
| **The Unfinished** (decided: the Saggars' other half) | Failed models: creatures and a few people whose remaking stopped halfway or came out wrong, part porcelain and part themselves. They should have gone back to the kiln and refused. They live in the Saggars beside the left-behind, and run its hidden ways. | Wick is their speaker. Once their seconds are recovered (Quest 5), they open the city's underways and hold one door in the citadel. | Slow and careful, as if each word were checked first. |
| **The Turned King** (alternative: an imprisoned former consort) | A great wheel-bodied machine chained in the citadel's undercroft, kept unfired. Perhaps he shaped her first; perhaps he is only the oldest thing she has kept. | An optional meeting under the citadel, and an extra way up. | Speaks rarely and in turning images. |

Rebels in the usual sense are left out on purpose. Nobody in Sinter plans a rising: the left-behind endure, and the Unfinished refuse.
The Turned King stays an optional meeting.

---

## 2. Names and voices

Each person gets one line of voice in the bible's register: quiet, concrete and grave, never jokey. Lines are first drafts for Tim.

| Name | What it is | A line |
|---|---|---|
| **The Calcine** | The region: white fired ground, red in the cracks. | Arrival: "The ground is white and fired hard, and it rings like a plate underfoot. Red runs in the cracks. You are in the Calcine." |
| **Sinter** | The capital. | Wick, on the Tithe Road, pointing: "That's Sinter. Don't look at it too long from the road. It looks back." |
| **The White Mitre** | The citadel: smooth white foundations, red connective tissue, spires, domed roofs, bishop-cleft domes and organic windows. | Wick: "The Mitre has no stairs on the outside. It never needed anyone to come up." |
| **The Crown** | The Queen's chamber at the top of the Mitre, open to the sky, the Lens at its centre. | — |
| **The Saggars** | The hidden backwater inside Sinter, under the viaducts near the Mitre. | Dorcas: "Fire passes over a saggar. That's what they're for." |
| **Dorcas Pyne** | Potter, of Bratton Clay. The quest giver. | "Clay keeps the shape of the last hand on it. Firing only makes it keep it for good. I'd like my boy to have been touched by mine last." |
| **Amos Pyne** | Her son, a kiln-hand. Met only at the end. | (written in the firing book) "Fired today: four. Kept: four. The stool is too low for me now." |
| **Wick** | Speaker for the Unfinished, and the Saggars' runner: a lamp-boy, porcelain from the left shoulder to the fingertips, a failed model. | "The kiln went out when I was half done. I keep the half that's mine, and I carry the other." |
| **The Turned King** | The former consort (optional). | "I gave a shape once. Everything here has had it since." |
| **The Machine Queen** | — | She speaks only in borrowed voices, a different remade person each time, never her own. At the Crown, in an old woman's voice: "Sit down, love. You're letting the heat out." |
| **The Glazier** | General: her firer. | "Hold still. It only crazes if you move." |
| **The Concord** | General: five porcelain figures with one voice. | "We were one man. We keep better as five." |
| **The Ligature** | General (optional): red sinew strung between spires. | Never speaks. A sound like a rope taking weight. |
| **Breakers** | Machine champions: cleaver, reconfigurable left arm (section 3, the Crown). | Never speak. A Saggar: "When you hear plates clatter on its arm, it's choosing. Don't be there when it's chosen." |
| **Hookwings** | Flying grabbers. | Never speak. Wick: "They don't mean to drop you. They only forget they're carrying anything." |
| **The Assayer** | Capital boss: weighs what comes in. | "Everything is weighed before it is fired. You weigh nothing. I find that hard to write down." |
| Lidwardens (existing, proposed) | Section 9. | One hushed line past 1000: "We don't keep that one shut. She keeps herself." |

---

## 3. The arc

### Act 0: drawn in

There are three ways in, so no player is shut out. Any one of them begins the chain (Journal heading **The Calcine**).

1. **Her fall far out (the main hook).** Fell the roaming Machine Queen at 1000 or more straight-line. She does not stay fallen:
   - "The Machine Queen falls, but the plates of her crest crack away and drift off, all one way, like leaves on a current. Far
     out, something is calling them home. Your compass knows the way to the Calcine."
   - This is the far domains' pattern (`far-realms.ts` `openFarQuest`), and it fits her Shatter Step: she always gathers again
     somewhere.
2. **The white carts (a rumour).** A traveller 800 or more sections walked out: "There are white carts on the roads past the
   thousandth. They take the beasts away living, and nobody sees them come back." Following it leads to the region's edge.
3. **Wandering in.** Walking into the Calcine's ground unasked plays the arrival line, and Quest 1 begins on the first white cart
   seen.

**First contact (decided, Tim 2026-12-10).** Outside Sinter nobody lives; the Queen does not allow it. So the first person met is
an Unfinished runner, Wick, caged on a white cart (Quest 1). Freed, he leads the Wayfarer back by the Saggars' own way in: a slag
sluice under a viaduct. This is the region's first quiet sneak-in, past two patrols on short loops, teaching the awareness zones
where being seen costs little. It ends in the Saggars, inside Sinter's bounds, with the Mitre in sight.

The Saggars' way is a runner's path, too narrow and too watched for anything but slipping in and out. It reaches only the backwater
and the Calcine outside. The living districts are walled off from the backwater by the cooling vaults, so reaching them still needs
one of the three ways in (Act I).

The site is pinned in the save the first time any of these fires, on ground not yet explored. The ground rules belong to the design
document; the story only needs "past 1200 straight-line, on a seeded bearing".

### Act I: the outer Calcine (six quests)

Quest 1 must come first and ends with the sneak-in to the Saggars. The other five can be taken in any order, and they are offered
by Dorcas and Wick at the Saggars, one line each. Each one starts by slipping out along the runner's path into the Calcine.

Three of the five are **ways into Sinter's living districts** (gate, culvert, roofs): any one of them opens the capital beyond the
backwater, mirroring the bible's "three
ways into each threshold". The other two make the capital easier. Each reward matters later.

| # | Quest | Goal | Where (location type) | Encounter or mini-boss | Reward, and why it matters later |
|---|---|---|---|---|---|
| 1 | **The Tithe Road** (first) | Stop a white cart taking caged creatures and failed models back to Sinter for refiring; free Wick, and follow him in. | A kiln highway on the overworld, with ruts fired into the ground; then the slag sluice under a viaduct (a quiet sneak-in). | **The Tithe-Wagon**: a slab-sided ore-cart engine with a crane arm that sweeps and grabs, two thrall outriders. Break the crane, then the cages. Then two short patrol loops to slip past. | The Saggars open: Dorcas, the hub, a hearth to rest at, a foothold at the capital's edge, and the runner's path out. The Journal and compass take up the chain. |
| 2 | **The Slip Pits** | Foul the white slip the city is cast from. | An open clay quarry: terraced levels, pools of thin white slip that kill like deep water ("the Corridor too thin to hold you"). | **The Levigator**: a dredging engine that churns the pools and drags the Wayfarer toward them; its sluices are its weak points. | **Way in: the culvert** (the spent-slip channel under the Gate Quarter). In Sinter, thrall reinforcements in an alarm are halved (the slip runs grey). |
| 3 | **The Pattern Store** | Steal a warden's mould to make a likeness. | A compound (`compounds.ts`): racks of plaster moulds for every creature she remakes. | **The Mould-Keeper**: presses copies of the Wayfarer from wet clay mid-fight (at most 3; they crumble on the first blow). Seam: one rack holds a mould in the Wayfarer's shape, and nothing has ever set in it. | **The Likeness**: a porcelain mask and mantle. Patrols' awareness zones shrink while it is worn; it breaks on the Wayfarer's first blow and re-forms after a while. |
| 4 | **The Signal Pylons** | Climb three lamp-pylons and turn their lenses away from the city. | Tall towers (`tall-towers.ts`, Upwell-style), each a vertical climb. | **The Linesman**: a long-limbed maintenance machine that climbs after the Wayfarer and cuts ledges loose. Fought on the last pylon's crown. | **Way in: the roofs** (from the third pylon a line runs to Sinter's walls: glide or ride it). In Sinter an alarm now spreads only through its own district, and the roof routes are marked on the Atlas. |
| 5 | **The Seconds** | Bring back what was taken from Wick's people: the parts of them that did fire true, kept in a vault as seconds. | A crossing (a dungeon) dressed as a reliquary of seconds: shelves of flawed ware. | **The Finisher**: a lieutenant who completes thralls during the fight (hardens them; break the glaze first). | **Allies**: in Sinter the Unfinished open the underways (shortcut doors between districts); in the Mitre they hold the lift on one floor, a checkpoint. |
| 6 | **The Tollhouse** | Take a gate pass from the toll on the Kiln Road. | A keep (`keeps.ts`) astride the road, with signal fires on its crown. | **The Tollwarden**: a heavy shielded warden who closes the gate portcullises in turn; fight on the gate's two levels. | **Way in: the gate** (the Kiln Pass). In Sinter, checkpoints let the Wayfarer through while the Likeness is worn; without it the pass only opens the outer gate. |

Dorcas's lines move the story forward between quests, never as a list. For example, after any way in:

> "You've a road into Sinter now. Amos worked the kilns in the old quarter, where the houses are. If they kept anything of him, it'll
> be there."

### Act II: Sinter, the capital

**Districts.** These are story roles; their geometry is the design document's.

| District | What it is | Stealth character | Story beat |
|---|---|---|---|
| **The Gate Quarter** | Gatehouses and the great thoroughfares: highways and byways where the white carts run. | Wide and open; many patrols and long sightlines. The roofs are the way across. | Entry by gate, culvert or roofs. |
| **The Throwing Streets** | The works: wheels, belts, lifts and moulds in motion. | Noisy cover; moving platforms; patrols on fixed loops. | The underways (if the Unfinished are allies). |
| **The Glaze Market** | A plaza where thralls exchange nothing with each other, endlessly. | An open square crossed under awnings and over stalls. | A Saggar child hiding here gives the Gallery's way. |
| **The Kept Streets** | A whole human village, remade in white: lintels, pumps and washing lines, all porcelain. | Tight lanes and low roofs; the best rooftop district. | **The Gallery of Kept Faces**: the faces of everyone taken, as masks on a long wall. Amos's mask is blank: unfinished, still warm. |
| **The Blank Row** | One street of faceless figures in a muted green cloak with a bronze clasp. | They do not move. One does. | Never explained (premise B's seam). |
| **The Assay** | A hall where everything brought in is weighed and entered before firing. | Indoors; patrols with lamps (cones). | **The Assayer** holds the Mitre Seal. |
| **The Great Kiln** | The city's heart, with the bridge to the Mitre rising behind it. | Heat lanes; no patrols, only sentinels. | Open the bridge with the Seal. |

**Story goals inside, in order** (one Journal line at a time):
1. Reach the Kept Streets and find Amos's face in the Gallery. It is blank and warm: he is not finished, and the firing book is
   kept in the Mitre.
2. Take the Mitre Seal from the Assayer (boss: weighs the Wayfarer on great scale-pans; the floor tilts toward the heavier side;
   the Wayfarer weighs nothing, so the pans swing on everything else).
3. Cross the Great Kiln's bridge.

**The stealth layer.**
- **Patrols and their awareness zones.** A patrol is a thrall squad on a loop. Each has a near circle and a forward cone, drawn
  faintly on the ground (a pale wash; red once they are looking for the Wayfarer). This extends what exists: the Lamplighter
  creature's cone-and-line-of-sight test (`monster-pack.ts` `advSees`) and the ordinary creatures' unaware → notice → engaged
  awareness, with kin calls (`enemy-behaviour.ts`).
- **Sneaking past.** Loops are fixed and readable. Wait at a corner until the cone turns or the patrol walks far enough away, then
  cross. No new input is needed: standing still, distance, walls and height do the work.
- **Rooftops.** Ground patrols never look up. Rooftop watchers (porcelain kestrels; the Pentagon roof-dweller pattern) are seen
  only from the roofs and have short cones. Roof decks (`roof-decks.ts`) and the glider carry the Wayfarer across; there is always
  a way down.
- **The Likeness** shrinks every zone (first draft: near circle ×0.6, cone length ×0.6). It breaks on the Wayfarer's first blow.
- **Being spotted** is never a fail state. The patrol calls its kin, and the district's bells ring:
  - patrols converge;
  - reinforcements assemble out of the ground, as her spawner does today, capped and fewer if the slip was fouled;
  - after the Signal Pylons quest, the alarm stays in its own district.
- **Calming down.** Fight it out, or break line of sight and stay unseen for a while (first draft 12 s); then the alarm ebbs one
  step at a time. The only reward for going unseen is quiet: fewer fights, and Wick's line "You walk like one of us now."

### Act III: the White Mitre

**The climb.** The Mitre is built from what exists (great buildings, compounds and labyrinth floors) in its own architecture:
- smooth white foundations, red sinew in the joins;
- spires, domes and bishop-cleft domes;
- windows shaped like seed pods and ribs, which are also the outside climbing route.

Floors alternate between interiors (halls, galleries and lifts) and exteriors (window ledges and dome shoulders). The Unfinished's
lift is a checkpoint. Optionally, the undercroft holds the Turned King: speaking with him opens a service shaft that skips one floor.

**The generals.** Two are required: the Glazier and the Concord. The Ligature guards the outside route and is optional, recommended
for players who came in by the roofs. Numbers go in one table (`CALCINE.generals`); first drafts sit at about two-thirds of a world
beast's health.

| General | Concept | Moveset sketch (all telegraphed, hashed, bounded) | Arena |
|---|---|---|---|
| **The Glazier** | Her firer, in glaze-armour, carrying a long glazing ladle like a halberd. | *Glaze Pour*: arcs of molten glaze that harden into low walls after a beat (at most 6, oldest first); walls block shots and paths and can be shattered. *Firing*: the kilns round the court vent in sequence along floor channels (lanes to step out of). *Glost Coat*: armours itself until a poise break (Shatterpoint and heavy blows count). *Crazing*: cracks run through every standing wall and they burst into shards, so a wall is cover until it is not. | **The Kiln Court**: a round court ringed by bottle kilns and cut with floor channels. The walls the fight leaves change the ground as it goes on. |
| **The Concord** | Five identical porcelain figures sharing one health bar; one of them carries a red seam. | *Formation*: all five lunge down parallel lanes, with gaps to stand in. *Turn*: they shatter and swap places (her Shatter Step, five at once), and the seam moves. *Chorus*: all five point, and beams converge on one marked spot. *Kneel*: below half health, statues on the plinths step down as thralls (at most 3). Blows on the seamed figure do full damage; the others take a share. | **The Hall of Likenesses**: a long gallery of plinths and statues, some of them thralls. One plinth holds a blank figure in a green cloak (premise B's seam). |
| **The Ligature** (optional) | Red connective tissue made a general: a many-limbed thing hung in red cables between two spires. | *Tether*: a cable binds the Wayfarer to an anchor, with a leash radius, until it is struck or the anchor is cut. *Reel*: it draws the Wayfarer in. *Snap*: cables whip across marked lanes. *Drop*: it cuts a span segment, and the floor falls (marked well ahead; falls are lethal by standing decision). Cutting its anchors lowers it into reach. | **The Sinew Span**: a white bridge of segments hung from red cables between spires, high over Sinter. |

**The Crown: the Queen's arena (Tim's direction, 2026-12-10).** Everything in this subsection marked *Tim* is his spec, not an
option. The rest is this document's proposal for fitting it to the story.

- *Tim:* **The setting.** The arena is at the very top of the Mitre's tower, above the clouds. Through the clouds the Wayfarer looks
  down on the world below, as from the crown of a great tree. The floor and walls carry fine designs.
  - Proposal: the floor is an inlaid porcelain rose with red veining, and the walls are ribbed like the inside of a shell. The Lens
    stands at the centre on a plinth, dark until the fight begins. The open edge is a low parapet: the arena never drops the
    Wayfarer off it (falls are lethal by standing decision).
- *Tim:* **Wall gates.** Gates in the walls open in turn, one side and then another. Each spews her minions for a while and then
  closes. Gates can be destroyed.
  - Proposal: the minions are ordinary thralls, through her existing spawner and its cap. A destroyed gate stays shut for the rest
    of the fight.
- *Tim:* **Distributors.** Red-and-white reactor jewels set in the sides pop up periodically. While a distributor stands, it makes
  machine champions from time to time, not constantly. Destroy them, or the champions overrun the Wayfarer. The fight already
  escalates the longer it lasts (her thrall escalation tiers).
  - Proposal: a distributor rises with a chime and a red pulse that is readable across the arena. It is struck like a gate and
    sinks again after a while if left alone.
- *Tim:* **Machine champions** and **flying grabbers** (both below).

**Machine champions: the Breakers.** In Sinter the champions are called Breakers, for the kiln-hands who broke the ware that came
out wrong.

- *Tim:* **Build.** Bigger and stronger than minions, and they hit harder. A buff robot bruiser, built like a football player and a
  bodybuilder.
- **Head and face** (this document's design):
  - a small porcelain head sunk low between huge shoulder plates;
  - no mouth, only a grille of red slots at the jaw;
  - one vertical slit across the face, like a kiln's spy-hole, glowing red. The slit is the main tell.
- *Tim:* **The right hand** holds an oversized cleaver. Its moves are chops, swiping and sweeping cuts, and a charge like a football
  player's.
- *Tim:* **The left arm reconfigures.** Its forms are a cannon, an extending fist that grows huge as it reaches, a hammer that slams
  down, and a shield that deflects ranged shots for a while (not all the time).
- *Tim:* **Enraged.** The left arm becomes a second big cleaver. The Breaker chases the Wayfarer down with strings of chops.

**How each move telegraphs** (this document's design; every move is marked on the ground as the Queen's are):

| Move | Telegraph |
|---|---|
| Chop | The cleaver rises overhead and the slit flares. A short lane is marked before him. |
| Sweep | The cleaver is drawn back low across his body, the slit narrows, and a wide arc is marked. |
| Charge | He drops a shoulder and scrapes one foot twice (a lineman's stance). The lane is marked full length, then he runs it and does not turn. |
| Reconfigure | Plates on the left arm clatter apart and close into the new shape over about half a second. Each shape has its own silhouette, readable before it is used. |
| Cannon | The barrel glows from its root to its muzzle, and an aim line is drawn and locks before the shot. |
| Extending fist | The arm cocks back and the fist swells. The lane widens toward its end, because the fist grows as it reaches. |
| Hammer | The mallet is raised high and a circle is marked where it will land. |
| Shield | He braces, and the shield face shimmers while it deflects. Shots glance away; they are not sent back at the Wayfarer. Melee still lands. The shimmer fades before the shield drops. |
| Enraged | The left arm's plates fall away and a second cleaver unfolds. The slit turns solid red. Chop strings of three to five alternate hands, each lurching forward, each marked from the moment the last one lands. |

**Flying grabbers: the Hookwings.** These are porcelain fliers with long hooked limbs and red cable trailing.

- *Tim:* **They come by periodically.** A Hookwing picks the Wayfarer up, flies her around, and drops her.
- *Tim:* **Damage** comes on the grab, over time while held (a longer hold does more), and on the drop. It is moderate, not crazy.
- *Tim:* **While held**, the Wayfarer cannot steer and cannot use her weapon. She can still use her tool and shoot. She can mash to
  break free (presses of the buttons she already has, so no new input). Other foes can still hit her.
- **The hold is as safe as the Queen's Command Grab.** Today `queenGrab` always lets go: at the move's end, at the Queen's death, at
  the Wayfarer's death, on a reload, or when the hold's own clock runs out (`QUEEN.grab.hold`, the backstop). A Hookwing's hold is
  released by:
  - its own hold clock;
  - its death;
  - the Wayfarer's death;
  - a reload or leaving the area;
  - the Wayfarer breaking free.
- **Further limits** (proposal):
  - only one Hookwing may hold the Wayfarer at a time;
  - after any release, the Wayfarer cannot be grabbed again for a few seconds (no chain grabs);
  - the drop point is always open floor on the arena's own level, inside the parapet;
  - the drop deals its fixed damage and never counts as a fall.

**The Queen herself.** Her eight moves stay exactly as they are, and home adds to them. Only the fight in the Crown reads the home
table (`QUEEN.home`); every roaming fight stays as it is now. To keep a crowded fight readable, this draft drops the two new moves
proposed before Tim's spec (the Lens beam and the masks stepping down), and keeps light variants.

| Her move | What home adds or varies |
|---|---|
| 1 Claw Streaks | Unchanged. |
| 2 Command Grab | Never begun while a Hookwing holds the Wayfarer, or during the grab-immunity window. |
| 3 Blade Tail | Unchanged. |
| 4 Acid Volley | A pool that ends hardens into a low glaze ridge (at most 4, oldest first), which is cover from a Breaker's cannon. |
| 5 Shatter Step | She can gather out of an open wall gate (the gate's seams light first). |
| 6 Twin-Fist Fall | In phase 3 a second ring follows the first (cap 2, as now). |
| 7 The Frenzy | In phase 3 it chains straight into a Shatter Step. |
| 8 Stalking Lunge | Unchanged. |
| **Unfired** (phase 3, below 30%) | Her plates fall away and the red is bare: she is faster and takes more damage. Her borrowed voices run together. |

**The phases** (proposal; Tim's elements are in all of them, and the fight escalates with time as now):

| Phase | Health | What runs |
|---|---|---|
| 1 | 100–65% | The Queen and the wall gates. |
| 2 | 65–30% | Distributors begin to rise, Breakers come while one stands, and Hookwings pass by. |
| 3 | 30–0% | Unfired. Live Breakers enrage. |

**Caps** (first drafts in `QUEEN.home`):

| Actor | Cap |
|---|---|
| Thrall minions | `THRALL.spawner.cap`, 8 |
| Live Breakers | 2 |
| Standing distributors | 2 |
| Hookwings | 2, one holding |
| Open wall gates | 1 at a time |

A reload mid-fight keeps her health and phase, the gates destroyed and the distributors broken. Moves, holds and anything in the air
reset, as `resetQueenRuntime` does now.

**Breakers and Hookwings elsewhere** (proposal; both are taught before the Crown, never first met there):
- **Sinter.**
  - One Breaker guards the Great Kiln's bridge: the first meeting, alone, with no distributor.
  - In the Assay, the Assayer's fight adds one Breaker at half health.
  - Hookwings hunt the roofs only while a district's alarm is up, so the rooftop route has a cost once the Wayfarer is seen. Here a
    drop is always onto a roof deck or the street at a safe height, never more than a non-lethal fall.
- **The White Mitre.**
  - The Glazier's Kiln Court has one distributor, which teaches the mechanic before the Crown.
  - Hookwings ride the outside climb on the broad dome shoulders only, never over a narrow ledge.
  - The Concord's hall has neither, so that fight stays a clean duel.
- **The outer Calcine.** Neither appears there; the outer quests keep to thralls and their own mini-bosses.

### Act IV: aftermath

- **She falls in the Crown.** She kneels as she does now ("white as bone"). The wall gates close, the distributors sink, and the
  Breakers and Hookwings stand still where they are. Then her plates crack away and drift out over the parapet, all one way, and
  the red mist goes with them: somewhere far off, she gathers again (her Shatter Step). The throne is empty and stays empty. The
  Lens goes dark, and the clouds below open on the world.
- **She still roams (decided, Tim 2026-12-10: "she'll always keep roaming the world").** After the finale the Machine Queen is a
  roaming world beast everywhere, exactly as today: the same roll, the same thralls, on every ground, old or new. The Crown was her
  home throne, not her life. The only line that changes is the Journal's: "She gathered again, somewhere. She has no throne to come
  back to."
- **Sinter lets go.** The masks on the Gallery's wall crack and fall. In the streets the thralls stand still, their plates loosen,
  and they walk out of the gates slowly, each a different way. This is Sinter's own state after the finale; her roaming changes
  nothing here or elsewhere.
- **Amos.** Behind the Lens is a kiln-hand's stool and the firing book. Amos is there: porcelain to the knees, old, tending a fire
  that has gone out. He does not know the Wayfarer, and he cannot walk home. The book's last entry is the Wayfarer's ("Fired
  today: none"). Later, at the Saggars, Dorcas is gone: she has gone up to the Crown and is sitting beside him. Nobody is fetched
  home. The Journal's ending: "She did not bring him home. She sat with him, and the heat stayed in."
- **What changes in the world.**
  - Sinter becomes a town. The Saggars' folk come up out of the backwater and light a Wayglass in the Glaze Market, and it can be set as home (the Listener towns'
    hometown rule, `hometowns.ts`): a home 1200 or more sections out, toward the eye.
  - Hushed lines past 1000 gain one or two about "the one who put out the Mitre".
- **What the Wayfarer gains.**
  - **The Queen's Lens**, a key item. While the Watcher's arc is unbuilt, it does one quiet thing: held up at night, it turns toward
    one bearing and will not say why. Once the arc is built, it is a fourth way through the Lid threshold (section 9, "which
    way?"). It is never a required way, and it is not a ward on the Uncut Key, so the six wards stay six.
  - **One Queen boon**, chosen from three at about a Listener boon's worth (`far-array.ts` `BOONS`, first drafts in
    `CALCINE.boons`).
  - Her **Echo** (existing) is guaranteed if not yet owned.
  - The Journal and the Reciter's Tome keep the chain as a book.

---

## 4. Systems needed

| Part | What exists to reuse | What is new |
|---|---|---|
| The hook | `far-realms.ts` `openFarQuest` and `farDomainTarget` (a pinned site on unexplored ground); `machine-queen-hooks.ts` `queenSlain`; `leads.ts` rumours with `from`; the compass follow (`{ kind: "quest", id }`); `scenes.ts`. | `src/calcine.ts`: the data table `CALCINE`, the site, the chain's state and the Journal lines. |
| Outer quests | `quests.ts` steps and verbs (act, defeat, reach, clear) and `quest-places.ts` (places resolved once, never moved); compounds, keeps, tall towers and crossings; thralls as squads; `boss-kit.ts` for the mini-bosses; `hometowns.ts`-style hub folk (`townsfolk.ts`). | Six quest rows; five mini-bosses (Tithe-Wagon, Levigator, Mould-Keeper, Linesman, Finisher, Tollwarden: six counting the wagon); the Likeness (a wearable state, wardrobe-style). |
| Capital and stealth | `enemy-behaviour.ts` awareness (notice and call); `monster-pack.ts` `advSees` and `advWalkLoop` (cone, line of sight, loop patrol); roof decks; the roof-dweller pattern; glider; the thrall spawner and escalation (`THRALL.spawner`, capped). | Patrol loops with drawn awareness zones; district alarms (level, spread, ebb) saved with the section for exact resume; the city generator (design document); the Assayer boss. |
| Citadel | Great buildings, compounds and labyrinth floors; `TOWER_SEAL`-style sealed doors; `boss-kit.ts`; the pentagon-arena pattern for bespoke arenas. | The Mitre's floor plan (design document); three generals with art and Close View rigs; three arenas. |
| The finale | `machine-queen.ts` (8 moves, pools, corrosion), thrall spawner and escalation tiers (`THRALL.spawner`, `THRALL.escalation`), `far-array.ts` boon choice, `echoes.ts`; destructible objects as targets (gates and distributors). | `QUEEN.home` (the variants and Unfired), read only when `e.queenHome`; the Crown arena above the clouds (sky view, floor and wall designs); wall gates; distributors; the aftermath (hometown, the Lens, quiet ground). |
| **Machine champions (Breakers)** | Pack composition (`monster-pack.ts`: body, brain, attack modules); `enemy-behaviour.ts` tokens and poise; lane, arc and circle telegraphs (`s.tele`); the Queen's Frenzy (alternating slam strings) and Stalking Lunge (marked charge); tool and projectile reflection rules for the shield. | A new creature: cleaver chops, sweeps and charge; a left arm with four forms (cannon, extending fist, hammer, shield) and a reconfigure step; the enraged dual-cleaver strings; art and Close View rig. |
| **Flying grabbers (Hookwings)** | The hold used by `queenGrab` and the Spinosaurus (`w.spinoHold`, `w.held`, `w.carry`, `w.release`; the always-releases guard in `queenFrame`); flying movement modes. | A carry-and-drop move; a hold that blocks steering and weapon but allows the tool and shots; break-free by pressing existing buttons; one holder at a time; a grab-immunity window; safe drop points. |

**Save (additive at schema 14).** One `ensureCalcine` in `freshSave` and `migrateSave`; unknown fields are kept:

```
save.calcine = {
  v: 1,
  site: { rx, ry } | null,            // pinned once, on ground not yet explored
  begun: false, by: "queen" | "rumour" | "wander" | null,
  quests: { tithe, slip, mould, pylons, unfinished, toll: { status: "open" | "done", step, at?: { rx, ry } } },
  ways: { gate: false, culvert: false, roofs: false },
  likeness: false, allies: false,
  sinter: { entered: false, face: false, seal: false },
  mitre: { entered: false, generals: { glazier: false, concord: false, ligature: false }, lift: false, king: false },
  crown: { felled: false, boon: null, lens: false },
  amos: "unmet" | "met" | "sat",
}
```

- Atlas: `calcineVersion`, pinned on sections first seen with the region live. Ground seen before keeps none, and nothing on it
  changes.
- Runtime only: patrol state, alarm timers, generals' and the Queen's moves, and any Hookwing hold. A reload drops a move or hold
  half-done, as now.
- Saved with the section for exact resume: the Crown's destroyed gates and broken distributors, and live Breakers up to their cap.
- Saved with the section, as thralls are today: alarm level per district, and the live reinforcements up to the cap.
- Scenes use `save.scenes`; rumours use `save.leads.rumours`.

**Rules that hold throughout.**
- Every choice is hashed from stable ids (no `Math.random`).
- Balance numbers live in `CALCINE` and `QUEEN.home`.
- Mobile bounds (first drafts): at most 8 patrols active in a section; an awareness check per patrol every 0.2 s, staggered, with a
  line-of-sight ray only inside the cone; all pools are allocated once; reinforcements are capped by `THRALL.spawner.cap`.
- Not a thread. The Calcine is a place, not pieces in crossings, so it takes no slots from the story budget and no thread changes.

---

## 5. Phased build plan

Each phase is one or more small releases, previewed for Tim before the next.

### Phase 1: the hook and the outer quests

- **Scope:**
  - `save.calcine` and the site;
  - the three hooks, the arrival line, Wick's rescue and the sneak-in by the slag sluice, and the Saggars hub (Dorcas, Wick)
    inside Sinter's bounds;
  - a first slice of the awareness zones (one patrol type on fixed loops, with no district alarm yet) for the sneak-in;
  - Quests 1 to 6 with their six encounters;
  - the Likeness and the three ways (recorded, opening nothing yet);
  - the Journal heading and the scenes *White Carts* and *The Saggars*.
- **Files:** new `src/calcine.ts` and `src/calcine-bosses.ts` (and a render module); `machine-queen-hooks.ts` (the fall opens the
  quest); `leads.ts`; `quests.ts` or `quest-run.ts`; `scenes.ts`; `types.ts`; `main.ts` (the Journal); thin `game.ts` hooks. New
  modules go to the coordinator for `scripts/build.mjs` and both `sw.js` lists.
- **Tests:**
  - `ensureCalcine` normalises junk and keeps unknown fields;
  - the site lies only on unexplored ground, past 1200, over many seeds, and never moves;
  - each hook begins the chain once;
  - the Saggars lie inside Sinter's bounds and the runner's path reaches only the backwater and the Calcine, never the living
    districts, over many seeds;
  - the sneak-in's patrols are deterministic, and being seen there starts a fight and never fails the quest;
  - quest places resolve once and survive a reload;
  - each mini-boss's pools stay within caps over a long scripted fight;
  - no `Math.random` in the new modules;
  - older journeys produce identical world digests.

### Phase 2: Sinter and the stealth layer

- **Scope:**
  - the first Breaker (the bridge guard) and the rooftop Hookwings, which arrive here so they are taught before the Crown;
  - the city (layout from the design document);
  - patrols, awareness zones, rooftop watchers, district alarms and the ebb;
  - the Likeness and pylon effects;
  - the underways;
  - the Gallery, the Assayer and the Seal;
  - scenes *The Gallery of Kept Faces* and *The Bridge*.
- **Files:** new `src/sinter-watch.ts` (awareness and alarms) and a city module (design document); `enemy-behaviour.ts` (a patrol
  family, opt-in); `machine-thralls.ts` (a patrol class); `roof-decks.ts` (if the city's roofs need decks); renderer hooks for the
  zones.
- **Tests:**
  - awareness is a pure function of position, heading, line of sight, height and the Likeness;
  - ground patrols never see a roof;
  - an alarm spreads to its district only after the Pylons quest;
  - an alarm ebbs after the unseen timer;
  - the alarm and reinforcements resume exactly after a save and reload;
  - the patrol cap holds, and each frame's work stays bounded with a fixed number of line-of-sight rays;
  - any one way in opens the city;
  - Breaker: each of his moves is telegraphed before it strikes (the tell comes first by at least its windup), and the shield
    deflects only ranged shots and only while it shimmers;
  - Hookwing hold: released by its clock, its death, the Wayfarer's death, a reload, leaving the area and breaking free; no second
    hold during the immunity window; while held, weapon and steering are refused and the tool and shots are allowed; every drop
    over many seeds lands on open floor with no lethal fall.

### Phase 3: the White Mitre and the generals

- **Scope:**
  - the climb, the lift checkpoint and the Turned King;
  - the Glazier, the Concord and the Ligature, with their arenas, art and Close View rigs;
  - scene *The Hall of Likenesses*.
- **Files:** new `src/mitre.ts` and `src/generals.ts` (plus render and Close View modules); `boss-kit.ts`; `monster-pack.ts` (move
  registry).
- **Tests:**
  - each general's moves are telegraphed and stay within caps;
  - the Concord's shared health and the seam's share;
  - glaze walls are capped, oldest first;
  - the Ligature never drops the segment the Wayfarer stands on without its full warning;
  - exact resume mid-fight (health and phase kept, moves reset);
  - generals are recorded once and never respawn after a kill.

### Phase 4: the Queen's finale and the aftermath

- **Scope:**
  - the Crown arena to Tim's spec: above the clouds with the world visible below, floor and wall designs, wall gates opening in
    turn and destructible, and distributors making Breakers while they stand;
  - Breakers enraging in phase 3, and Hookwings in the arena;
  - `QUEEN.home` (the variants and Unfired) and the three phases;
  - her fall, the boon, the Lens and the Echo;
  - Amos and Dorcas, and Sinter as a hometown;
  - the Tome book and the scenes *The Crown* and *Walking Out*.
- **Files:** `machine-queen.ts` (the home table, read only when `e.queenHome`); `machine-queen-render.ts` and
  `close-view-beast-queen.ts` (the Unfired pose); `hometowns.ts`; `far-array.ts` (the boon pattern); `calcine.ts`; `scenes.ts`.
- **Tests:**
  - a roaming Queen's scripted fight trace is byte-identical before and after, and her world-beast roll and thrall conversion are
    identical with and without the finale done;
  - over a long scripted fight the caps hold (thralls 8, Breakers 2, distributors 2, Hookwings 2 with one holding, one gate open);
  - a destroyed gate stays shut and a broken distributor makes nothing, including after a reload;
  - while a distributor stands, Breakers keep coming, and with none standing no more come;
  - the boon is granted once and the Lens is held once;
  - Sinter can be set as home;
  - ground first seen before her fall regenerates byte-identically over tens of thousands of sections;
  - mid-fight exact resume.

---

## 6. Decided (Tim, 2026-12-10)

Tim approved the story and took every recommendation, with two changes of his own (items 4 and 9).

1. **The premise.** The Lens is carried by Dorcas's errand. The Lens is tied to the Watcher's arc as an optional extra way through
   the Lid threshold: never required, and never a ward on the Uncut Key.
2. **The ending** stays as written: Amos does not come home, and his mother sits with him.
3. **Generals.** The Glazier and the Concord are required. The Ligature is optional and guards the outside route.
4. **She keeps roaming** (Tim's correction). After the finale the Machine Queen still roams the world as a world beast, exactly as
   today, on every ground. Beating her in the Crown empties her throne: she gathers again somewhere far off (Act IV).
5. **Being spotted** raises an alarm with capped reinforcements that ebbs once the Wayfarer is unseen. There is no fail state.
6. **Sinter becomes a hometown** with a Wayglass, 1200 or more out.
7. **The names stand**: the Calcine, Sinter, the White Mitre, the Crown, the Saggars, Breakers and Hookwings. The Queen speaks only
   in borrowed voices.
8. **About 6 presses** of the buttons the Wayfarer already has break a Hookwing's hold.
9. **The Saggars move inside the city** (Tim's change). The Queen suffers no one to live outside Sinter. The Saggars are a hidden
   backwater within its bounds, near the Mitre, where left-behind refugees and failed models (the Unfinished) live on in hiding.
   First contact is Wick, freed from a white cart, and reaching the Saggars is a quiet sneak-in (Acts 0 and I).
10. **Breakers are introduced before the Crown**: the bridge guard in Sinter, then the Kiln Court's distributor.

## 7. Decided (Tim, 2026-12-11)

1. **The only traditional quest line.** The Machine Queen's chain (the Calcine, Sinter, the White Mitre, the Crown) stays the game's
   ONLY traditional quest line. Every other story in the game keeps the exploration-first rule: threads, glimpses and rumours found
   on the way, with no quest givers, no objective lists and no compass chains. Do not build a second chain like this one elsewhere.
2. **The outer quests in any order.** Once the Tithe Road is done, Dorcas and Wick offer every outer quest not yet taken, one a talk;
   several may be open at once. The compass and the Leads follow the quest the player chose to follow, or the nearest open one
   (built in slice 4: `calcine.ts` `CALCINE.outer`, `nearestOuter`, `calcineLeads`, compass ids `calcine:slip|mould|pylons`).
3. **The Likeness is worn.** It shows as a porcelain mask and mantle on the Wayfarer (a story skin in the Wardrobe's Armour row, put
   on when Dorcas fires it), and lowers Sinter patrol awareness once the city exists. Until Sinter's patrols are built the effect is a
   data hook only (`calcine.ts` `likenessAwareness`, numbers in `CALCINE.likeness`). Phase 3b (Tim 2026-12-11): it breaks on the
   Wayfarer's first blow that lands and re-forms after `CALCINE.likeness.reform` seconds of play (`calcine.likenessCrack`).

Built as of slice 4, and where it differs from the Quest 4 row above: the Signal Pylons are three switchback-runged pylons in one
yard (`src/calcine-pylons.ts`), each climbed a jump at a time, rather than `tall-towers.ts` towers. The Linesman comes up onto the
tall crown once the Wayfarer reaches it and fights only a Wayfarer on its own level; its "cuts ledges loose" is a telegraphed circle
(Cut Loose) where the Wayfarer stands, not a change to the ground, so the yard stays the same on every visit. The line to Sinter is
drawn and the roofs are recorded (`ways.roofs`); the Atlas roof routes and the district-only alarm wait for Sinter.

Built as of slice 5, and where it differs from the Quest 5 and 6 rows above. The Seconds (`src/calcine-seconds.ts`) is a walled vault
on the reach's overworld (one doorway, shelves of flawed ware as `secondsShelf` tiles), not a crossing: the three seconds (a child's
hand, half a face, a runner's lamp) can be taken from the shelves at any time, and the Finisher stands in the middle with four
half-made thralls. Its Finish (a glow round one thrall, then the glaze) hardens a thrall that is still standing when the windup ends,
so "break the glaze first" is played as breaking the thrall before it is finished. With the Finisher down and all three seconds
carried, Wick takes them in the Saggars, and the Unfinished are recorded as allies (`calcine.allies`); the underways and the Mitre's
lift wait for Sinter and the Mitre. The Tollhouse (`src/calcine-tollhouse.ts`) is a gatehouse section on the reach, not a
`keeps.ts` keep: two towers two levels high, climbed by one-level steps, with a signal fire on each top, and the gateway between them
where the Kiln Road's ruts run. The Tollwarden fights in the gateway. Its shield bash and its portcullises reach only a Wayfarer on
its own level; each portcullis is a telegraphed circle at one of three gate lines, never the same one twice running, and the ground
does not change. Its signal fire reaches the towers. With it down the fires go out and the gate pass is free: taking it records the
gate (`ways.gate`). The checkpoint rule waits for Sinter. When every outer quest is done, Dorcas says her word toward Sinter once
(`calcine.handoff`, the Journal entry `calcine:handoff`); Sinter itself is the next slice.

Built as of phase 3a (Sinter: the ways in, the districts, the watch), and where it differs from Act II and the systems table above.
The city is laid only once the journey holds a way in, over the capital sections no journey could enter before (`src/sinter.ts`;
`sinterStep` is absent on every other section, and on capital ground a journey saw before the homeworld). The districts split the
footprint by distance from the centre and by angle from the chain's bearing: the Great Kiln at the heart (shut until the Mitre Seal),
the Blank Row, the Kept Streets and the Assay round it, and the Gate Quarter (facing the Calcine), the Throwing Streets and the Glaze
Market on the rim. A district section is a grid of blocks with silver roofs two levels up (the Kept Streets' low roofs one up), each
run of roof climbed by a rung, with highways from each lane to a plaza; its sides toward the Kiln, the Saggars or the rim are walled.
The gate and the culvert are doors at the foot of a Seam Wall section outside a Gate Quarter section; the roofs go down the line from
the tall pylon's crown. Each lands by its walled side and leaves the same way. Patrols are the Saggars' lamplighters on loops round
blocks (`src/sinter-run.ts`): a near circle and a cone, drawn on the ground, a look every 0.2 s, and never a look up
(`src/sinter-watch.ts`). Without the Likeness the gate's two checkpoint posts watch the way in; with it they let the Wayfarer by,
and every zone shrinks. Spotted, the bells ring (city-wide before the Signal Pylons are done, one district after); reinforcements
rise out of the ground up to a cap that halves once the slip runs grey; unseen for 12 s at a time the alarm ebbs a level, and at
nothing they sink back. Nothing fails. The alarm is kept in the save by play-seconds, so it resumes exactly and ebbs while the
Wayfarer is away. With the allies, each district has one underway door to the next. The Blank Row's faceless figures stand still;
one has moved since you last looked. Not built yet: rooftop watchers, the Likeness breaking on a blow, the Gallery, the Assayer, the
Seal, the bridge, Sinter as a hometown and the route to the Mitre's foot.

Built as of phase 3b (Sinter's heart: the Gallery, the Assayer and the Seal, the Great Kiln's bridge), and where it differs from
Act II. The story goals inside come one at a time (`src/sinter-heart.ts`, `src/sinter-heart-run.ts`). A Saggar child under a stall in
one Glaze Market section tells the Gallery's way (the compass then points to it from anywhere in the city; without the child, the
Kept Streets still lead there). The Gallery of Kept Faces stands in one Kept Streets section and the Assayer's hall in one Assay
section, each pinned once on ground the journey has not seen (`sinter.gallery`, `sinter.assay`); only such a fresh section is laid
out as a hall (a long wall of masks over a court; one open floor), and a section seen in phase 3a keeps its streets with the things
standing in them. Amos's mask is blank and warm (`sinter.face`). The Assayer then stands between two scale-pans: its Weighing brings
the heavier pan down (its weights and the Assayer itself; the Wayfarer weighs nothing) and tilts the floor toward it; its Counterweight
sets a weight on the pan nearer the Wayfarer (at most three, kept in the save, `sinter.weights`), and a weight is tipped off by hand,
so the Wayfarer chooses where the floor goes; on its own pan it is weighed too. Down, it leaves the Mitre Seal on its ledger
(`sinter.seal`). The districts' walls toward the Great Kiln stay as they were: the Kiln Door, in one inner section's wall, knows the
Seal and leads in. The Kiln's sections (every one round the Mitre's own) are clinker under heat: heat lanes that glow, then burn, on a
five-second cycle; kiln housings; two standing sentinels that turn their heads and ring the Kiln's bells. In the section toward the
chain's bearing the bridge rises from the middle a level, then two, to the wall at the Mitre's foot; reaching its top is recorded
(`sinter.bridge`, the Journal's *The Bridge*). The Mitre's own section stays shut ("no stair on the outside"): the citadel, its
generals and the Crown are the next phase. Porcelain kestrels stand on the districts' roofs, turn their heads, and see only a
Wayfarer on their own roof. The Likeness breaks on the Wayfarer's first blow that lands and re-forms after 40 seconds of play
(`calcine.likenessCrack`), shown as shards round the Wayfarer's feet and a closing red arc. Not built: the Breaker at the bridge
and in the Assay, and the Hookwings on the roofs (the Crown's creatures arrived on main after this branch was cut; they are reused
in a later slice), the scenes *The Gallery of Kept Faces* and *The Bridge*, and Sinter as a hometown (after the Queen's fall, Act IV).

Built as of phase 4a (the White Mitre and its generals), and where it differs from Act III. Once the bridge's top is reached, the
Mitre's foot takes the Seal ("Set the seal in the hollow") and a red join opens (`src/mitre.ts`, `src/mitre-run.ts`). The Mitre's own
section is then laid as one of its floors, whichever the journey stands on (`mitre.floor`, layout pinned at first entry), so no other
section changes; each floor is a whole walled section and keeps its own state (`game.ts` `areaStateId` adds the floor), so a fight
left and come back to stands as it was. The floors: the Foot Hall (in and out by the red join); the Kiln Court (the Glazier, with one
distributor that keeps one Breaker); the Hall of Likenesses (the Concord, the blank figure in green on one south plinth); out of the
Hall's window the Sinew Span (the Ligature, optional, and the loose leaf of the firing book on the span's shoulder); and the Crown
Stair, whose round door is shut from above (the Crown is phase 4b). Each stair up stays shut while its floor's general stands; the
stair to the Crown only past both required generals. The Unfinished's lift, once they are allies, runs between the Foot Hall and the
highest floor stood on (a checkpoint by another name: no rest, only the ride). The Turned King and his service shaft are not built.
The generals (`src/mitre-generals.ts`; numbers in `MITRE_GENERALS`, health shares in `MITRE.generals`, not `CALCINE.generals`): the
Glazier's poured walls are low glaze walls on the ground (at most 6, oldest first) that stop its glob and burn while still hot; they
do not block paths or the Wayfarer's own shots, so the court's shape never changes. The Concord's five figures share one health
(the head figure's pool); the seamed one takes blows in full and the others pass on a share; any figure's fall fells all five, and
only one pays. The Ligature hangs out of reach until both cable anchors (creatures of their own) are cut; its Drop sags a whole span
segment with a heavy blow after a 2.4 s mark instead of letting the floor fall, so the span is the same on every visit and no fall is
lethal there. No Close View rigs (the generic fallback, as with the Assayer); the scene *The Hall of Likenesses* is not written yet.
Wick, once, on the Mitre; Dorcas, once each, on the leaf and on the stair.

Built as of phase 4b (the Crown and the aftermath), and where it differs from Acts III and IV. The Crown is the Mitre's sixth floor
(`MITRE.floors` "crown"; `src/crown-finale.ts`, `src/crown-finale-run.ts`, `src/crown-finale-render.ts`), through the Crown Stair's
round door, which now opens from above. A round floor of porcelain inlaid with a red rose, a low shell-ribbed parapet, cloud past it,
the throne at the north edge and the Lens on a plinth in the middle. The Queen fought there is the Crown's own (`mitre:queen`, a boss
at three times the region-scaled body, never the world beast): her eight moves exactly as they are, her acid corroding as anywhere,
no thralls changed and no spawner of hers. Four wall gates in the parapet take turns (one group, one open at a time), their thralls
eight at most over all four; a broken gate stays shut. Below two-thirds of her health two distributors rise (one Breaker each, two at
most) and Hookwings come in off the cloud (two at most, one holding). Below a third she is Unfired: quicker, and every blow on her
goes a quarter deeper; the Breakers standing enrage. Saved with the floor: her health, the gates' and distributors' cycles, the
children and Hookwings up to their caps; in the save, the phase and what is broken. `QUEEN.home` (the variants) is not built: her
moves in the Crown are the roaming Queen's.

Her fall: she kneels white as bone, the gates close, the distributors sink, what they made and the Hookwings go, and her plates drift
out over the parapet. The Journal keeps "She gathered again, somewhere. She has no throne to come back to." She goes on roaming exactly
as before (a scripted trace of the roaming Queen is pinned against phase 4a). The throne is empty, the Lens dark, two Breakers left
standing, and the cloud open on the world. Behind the Lens, Amos on a kiln-hand's stool at a cold firebox; spoken to, he does not
know the Wayfarer. The firing book has a line ruled for today, and the Wayfarer writes "Fired today: none." The next time the Wayfarer
comes into the Saggars, Dorcas has gone: her wheel stands under a cloth, and Wick says she took the good cushion. Back up in the Crown
she sits beside Amos on an upturned saggar; sitting with her ends the chain ("She did not bring him home. She sat with him, and the
heat stayed in."), and the Reciter's Tome keeps the chain's Journal entries as a book, *The White Mitre*. The Unfinished's lift is also
a rest, as Dorcas's hearth is. Sinter after her fall: no patrols, posts, kestrels or bells; the Gallery's masks lie fallen; and in the
Saggar child's Glaze Market section the Saggars' folk light a Wayglass, which lights as any Wayglass and can be made home
(`hometowns.ts` havens: home without a hamlet, nothing about the ground changes). After phase 4b (Tim, 2026-12-11): the Crown's own Queen hits
a fifth less hard (`CROWN.queen.damage`; the roaming Queen untouched). After her fall the empty throne holds three of her borrowed
things (a warm firebrick, a kiln-hand's apron, a fire rake: `CROWN.boons`, each a Listener boon's worth, in `crown-finale.ts` rather
than `CALCINE.boons`); one is taken, once, and the other two go to dust. The dark Lens is taken off its plinth, once: the Queen's
Lens, a key item in the pack's supplies. There is no day-night clock, so it is held up under open sky (above ground, or at the
Crown), where it turns to one bearing by the seed (`CROWN.lens.key`, "watcher:eye:v1:bearing") and keeps it; under a roof it
shows only your own eye. The Watcher's arc, when built, lays the eye on that bearing. Not built (noted for a later slice): the
Turned King and his service shaft (Tim: stays unbuilt), her Echo guaranteed, the scenes *The Crown* and *Walking
Out*, and the hushed lines about "the one who put out the Mitre".
