# Treasure annexes: design (version 1)

Tim, 2026-12-09: "you go into a dungeon that starts off as a normal dungeon, but if it has a special item in it, a portion of the
dungeon starts turning into the special item room... somewhat like a shrine... really cool things that people who came before us
left, treasured items, with unique art and architecture around these specific annexes." And, the same day: the feeling of
exploration and randomness comes first; quests must not get overfilled. So an annex is a pure surprise. Nothing points to it:
no lead, rumour, compass, quest step, HUD tracker or Atlas marker before it is found. You stumble on it, and the Journal writes
it down only afterwards.

## 1. Selection: which crossings hold one

- Only **ordinary crossings first generated from this version on** can hold one. That means a `dungeon:` crossing that is not deep,
  and is not a Starfield annex floor, a Poison Crypt, a Sleeper's Hall, the canopy's crossing or a horde. The roll is made once, on
  the crossing's first generation, and is pinned on its history as `treasureAnnex` (1 = it holds one, 0 = it does not). A history
  generated before has no pin and never gains one.
- **The rate** (`TREASURE_ANNEX.rate`) is a seeded roll per crossing: `base` 5%, plus `step` 2.5% for each eligible crossing since
  the last annex that held none, capped at `cap` 40%. The count is read from the pinned histories alone, so generation never writes
  anything but the crossing's own pin. The roll alone would give about one annex in 6.5 crossings. About half the crossings whose
  roll succeeds have room for the footprint, so as played it is about **one annex in 10 eligible crossings**, the longest gap
  about 26 (measured by `tests/treasure-annex-sweep.test.ts`: 70 in 720 fresh crossings over 8 seeds). The 5% floor keeps a run
  of two in a row possible, and the rising chance keeps a long dry spell from happening. A player who enters a few crossings an
  hour meets one every few hours: often enough to know they exist, rare enough to feel lucky.
- A crossing whose roll succeeds but which has no room (see 3) holds none, and counts as a miss.

## 2. The transformation

The crossing is generated and played exactly as it would be without an annex: its tiles, objects and creatures are unchanged.
The annex is planned over **solid wall only**, so it can only add walkable ground, never take any away.

- **The trigger** is the annex's threshold: an existing floor tile, at least `site.depthShare` (35%) of the way from the entry
  to the crossing's farthest floor by walking distance, against the wall the annex lies behind. When the Wayfarer comes within
  `trigger.reach` (3) tiles of it, the annex wakes, once.
- **What changes:** the wall opens into a coffin door: a dark upright sarcophagus standing open, its lid swung aside, the Watcher's sigil lit inside it (`ANNEX_COFFIN`; every annex doorway is one but the lamp order's gate, which is the necropolis gate below; presentation only). The annex's tiles take their shrine kinds (worked stone, relief walls, a void or a
  maze, the shrine floor). The existing floor round the threshold (Chebyshev `sill.reach` 2) turns to worn shrine stone, so the
  old room visibly gives way to the new one. Its chunks are added to the crossing's discovery so it shows at once.
- **The effect:** a bounded bloom drawn from a fixed pool (`BLOOM.motes` 18 motes and two rings, about 1.6 s) at the
  threshold. Under reduced motion it is a single soft glow fading over 0.8 s, with nothing moving. It allocates nothing per frame.
  One line is said: "The wall gives, and something older shows through."
- **Close View** draws the annex's walls, void and floor through its ordinary tile scene (blocked walls, void as a drop). The coffin doors, the necropolis gate, the altar
  and the lamps stand as lit props (`CLOSE_VIEW_PROPS`, models in `close-view-models.ts`). In play, ordinary crossings are Standard View only (release 1084). The lab shows the annex in Close
  View.

## 3. The approach: one of three, seeded

Each annex is a 7-wide footprint of solid wall (`half` 2 plus the walls): the door row, the approach (3 rows for the lamps, 5 for
the walkway and the maze), the veil row with its gate or arch, the 4-deep shrine and the back wall. The approach type is seeded (`types` weights). If its footprint does not fit, the others are tried in a seeded order.

- **Lamp order (puzzle).** A short antechamber holds three lamp stands, each carved with one, two or three marks. Act lights a
  lamp. Lighting them in order opens the gate. A lamp out of order puts them all out ("The flames gutter. Begin again."). Nothing is
  lost and it can be retried at once. The lamps lit are saved.
  The gate is a **necropolis gate** (Tim, 2026-12-10: "a gate to a tomb... a necropolis"; `NECRO_GATE` in
  `treasure-annex-state.ts`, its look `ANNEX_NECRO` in `treasure-annex-render.ts`): a stone tomb portal standing in the veil wall,
  thick jambs on plinths under capitals, a massive lintel with bones inlaid either side of its keystone, a stepped pediment
  carrying a small Watcher's sigil, a skull in a niche on each jamb, and in the opening a solid slab carved with the great sigil,
  glowing faintly. When the last lamp is lit the sigil brightens (the first `brighten` 30% of `ms` 1 s), then the slab grinds down
  into the floor, leaving the portal open on dark steps going down; it stays an open portal. Under reduced motion it stands open
  at once with one glow (`quietMs` 0.7 s). The gate's tile and rule are as before: it blocks while sealed, exactly where the bars
  stood, and is walked through as soon as the lamps are lit. `site.openedAt` (play seconds) lets a reload in the middle of the
  opening finish it; one after it stands open.
- **The walkway.** A 1-tile bridge winds in an S across a void, with pillars standing in the dark. The void is solid: there is no
  fall and no death, only the look of one.
- **The maze.** A compact 3 x 3 cell maze of shrine walls (a seeded perfect maze), its way out the cell farthest from its way in.

Every approach is walkable both ways, the gate never shuts again, and the door never closes, so there is always a way out. A
solver in the tests walks every approach over thousands of generated crossings.

## 4. The shrine room

Five rows deep and seven wide: shrine flagstones, relief walls along both sides (figures of those who came before), two statues
at the back, lantern posts at the front corners and an altar on a dais in the middle of the back row, under a lantern glow. Three
architectural styles are seeded: **ember** (warm gold and umber), **verdigris** (green bronze) and **moonstone** (pale violet).
Each annex tile has its own Atlas colour (`ATLAS_TILE_COLORS.annex*`, gold), so a found annex stands out on the crossing's map.

**The treasured item** (`ANNEX_TREASURE`), chosen when the altar is opened:
1. A weapon or tool form the Wayfarer has never held (the loot and gift forms only; the one-time world finds keep their own finds),
   as a relic-tier piece at the Wayfarer's level plus `power`.
2. Otherwise the next Reliquary passive in the journey's seeded pool (`nextFromPool`, granted through `grantWorld`).
3. Otherwise a relic-tier piece of a form already held.

It is given once. The site's record is set to `claimed` in the same step as the grant, so a reload, a death or a second Act never
pays again.

## 5. Lore

One inscription per shrine, one or two lines, seeded from `INSCRIPTIONS`, in the bible's voice: quiet, grave, uncertain, never an
explanation. Act on the altar reads it. When the treasure is taken, the Journal records it once under "Shrines", with the
inscription and what lay there.

## 6. Save (schema 14, additive)

`save.treasureAnnexes = { v: 1, sites: { [crossingId]: { stage, lit, wokeAt, openedAt, gave, reach } } }`, normalised by `ensureTreasureAnnexes` in
`freshSave` and `migrateSave`. Unknown fields are kept. `stage` is `sealed`, `woken`, `open` or `claimed`. `lit` holds the lamps
lit so far, so a save mid-approach resumes exactly. `wokeAt` (play seconds) lets a save taken mid-bloom resume it, and `openedAt`
(play seconds) one taken while the necropolis gate opens. `reach` (turning
crossings only, section 8) is the deepest the Wayfarer has walked, in steps from the entry. The pins live on the crossing's history
(`treasureAnnex`, `turningAnnex` from the turning crossings' version on, and `annexEye` from the eye walls' version on, section 9).

## 7. Proving Ground

`Treasure Annex Lab`: scratch saves only. One scenario per approach (sealed, at the threshold), plus a woken one and a shrine one
for each, each a real ordinary crossing found for the seed, loaded through the production loader. Five turning crossing scenarios
(section 8): at its entry as generated, and at each of its three stages (the reach set past that stage's start and stagger, the
Wayfarer standing on the walk to the shrine at that reach), the last also in Close View. Three eye wall scenarios (section 9): a
walkway annex pinned to an eye wall, the Wayfarer at its threshold facing it (standing; opened; standing in Close View).

## 8. Turning crossings (version 1)

Tim, 2026-12-09: "But there can also be dungeons that slowly turn into treasure annexes as you traverse them." A rarer kind of
annex crossing (`TURNING` in `treasure-annex-state.ts`; every number below is in that table).

- **Selection.** Rolled before the annex roll, on the same crossings (ordinary, first generated from this version on), and pinned
  as `turningAnnex` (1 or 0). A history already pinned for an annex (generated from release 1218 to now) is never rolled, and a
  history from before never gains a pin. The roll is flat, `rate` 1 in 12; about half find room for the shrine that deep in, so as
  played about one crossing in 30 turns (measured: 24 in 720 fresh crossings over 8 seeds). A turning crossing holds no annex
  besides (`treasureAnnex` 0, which the annex's rising chance counts as a crossing without one).
- **The plan** is an annex plan (the same approaches, styles and footprint over solid wall), with its threshold at least
  `depthShare` (70%) of the crossing's deepest walk in, so the shrine waits near the far end. It also carries `turning`, a `salt`
  for each tile's stagger, and its dressing: up to `lanterns` (6) lantern spots against a wall and `sigils` (4) floor sigil spots,
  seeded on walked ground from the second stage's start to just short of the threshold, none where anything stands.
- **Nothing announces it.** At first it is an ordinary crossing. The Wayfarer's deepest reach (walking steps from the entry,
  `site.reach`) is all that is kept. A tile turns only once it lies behind her (by 1 to 1 + `lag` steps) and her reach has passed a
  stage's start (`stages`: 18%, 42% and 66% of the threshold's depth) plus the tile's own stagger (0 to `stagger` steps), so each
  stage spreads a tile at a time over a few steps of walking, behind and around her, never ahead:
  1. gold flecks in the floor and a warm light in the stone;
  2. gilt seams in the walls beside the turned floor, an inlay in the floor, the lanterns lit and the Watcher's sigil in the floor;
  3. the paving all the shrine's own.
  A tile that turns shimmers (a fixed pool of `shimmer.pool` 24, 0.9 s; none under reduced motion, where the tiles simply change).
- **The end** is the annex's: at the threshold the shrine wakes behind its coffin door (the bloom, and its own line: "The last of
  the old stone gives, and the shrine it was becoming stands open.", `TURNING.wake`), with its approach,
  gate and altar, and the treasure is the annex's, given once (claimed in the same step as the grant).
- **Presentation only until the shrine wakes.** No tile changes kind or walkability while it turns; the turned look is drawn over
  the floor each frame for the tiles in view (`drawTurningGround`), and the lanterns are render-only records (never map objects).
  Close View shows the turned floor on its ground and stands the lanterns up as the lamp model. Its walls take the gilt seams too
  (`TURNING.seams`): `turningGilt` marks the walls beside ground of stage 2 or more in a byte a tile, recounted only when the reach
  changes; Close View's tile mask carries the stage and the style in a wall's spare bits, re-uploaded only then, and its wall shader
  draws two gilt courses and a joint, lit from within, so the seams follow every wall's own shape, cut-away and fog.

## 9. Eye walls (version 1)

Tim, 2026-12-10: "treasure annexes that are behind illusory walls... a wall that has just the eye from the watcher sigil... the
circle with the slash going through it... if you hit the wall... it will open up to the treasure annex room." Then: "you should be
able to see it if you're paying attention, and shouldn't have to be looking so closely" (but not "overly illuminated"), and "there
can be an audio cue... that lets you know when the wall's broken". The coffin door stays as the other, secret entrance.

- **Which annexes.** An annex rolled from this version on draws its entry once, seeded per crossing (`EYE_WALL.share`, 50%), pinned
  on the crossing's history as `annexEye` (1: an eye wall; 0: the coffin door). An annex pinned before has no `annexEye` and keeps
  its coffin door; its plan is byte for byte as before. An eye wall's plan is the same plan with `entry: 'eye'`. Turning crossings
  never have one.
- **Before it is found** the door's tile is the crossing's own wall as generated: solid, walkable neither way. Only the Watcher's eye
  marks it, on the face toward the threshold: the sigil's ring, eye, pupil and orbit slash (`SIGIL_CELLS` parts; never the lid above
  or the tools below), softly lit from within in the sigil's violet and steady (no pulse, so reduced motion is the same), with a dim
  violet light on the stone in Close View. No line, marker or wake on approach.
- **A hit opens it**, once: a swing whose reach takes in the wall (`reach` 1.7 tiles from the swing's centre, within `arc` 110
  degrees of its aim), one of the Wayfarer's shots about to enter it, one of her spells or blasts (an effect that deals damage)
  touching it, or Act while facing it. The check only reads the swing, shots and effects and changes nothing in the fight: no damage,
  numbers or hit stop, and no shots made or removed. A wall dug away before it was found opens when she stands in its place.
- **The opening:** the stone fades (`fadeMs`) as the bloom's motes rise from the wall (the same fixed pool), the eye flares once
  (`flareMs`), and the line is "The wall was never there." Then the annex stands open as a woken one does (the door tile is the
  passage; no coffin there). Under reduced motion: one glow, the flare fading in place, no motes. A save taken mid-flare resumes it
  from `wokeAt`.
- **The sound** (`ANNEX_CUES`; battle-sfx.ts `annexEyeBreak`): a soft crumble and hiss, an airy swell and a chime in D minor (D,
  A, F, then a high quiet E), about 1.4 s, through the sound effects (their volume, and muted with them). The coffin door's wake has
  its own gentler cue (`annexWake`: a breath of hiss and two soft notes). Only the opening itself queues one, so never on a resume
  or a reload.
