// The Atlas Stone (Tim, 2026-12-03): a Might primary, a great round stone about the Wayfarer's height across. It is never held:
// equipped, it rolls along behind her wherever she goes (no chain), and Attack bowls it out. This module holds its numbers (ATLAS),
// its rare finds (one at every Infinite tier, through sky-hammer.js?v=r1538-5658822c326e's shared tiered-find helpers), the stone's runtime (the follow,
// the roll, the moon, the rings, the shards, Titan's Hunger), its saved runtime and the drawings; game.ts, weapon-arts.ts (Titan's
// Hunger is the stone's weapon art), awakened-arts.ts (the ring volley) and the renderers call it.
//
// THE FOLLOW (ATLAS.stone): at rest the stone rolls `gap` tiles behind her along the way she last moved, catching up faster the
// further it lags, turning over as it goes (its roll angle is the distance it travelled over its radius). Too far (`snap`: a
// teleport, a new area) it is simply there. It strikes nothing while it follows.
//
// THE ROLL (ATLAS.roll; Tim, 2026-12-03): one stone. Attack bowls it out along the aim from just ahead of her, `range` tiles (her
// melee reach lengthens it: characterStats attackReach and the glyphs' range, as every melee reach; its width, the stone, never
// changes) at `out` tiles a second; at the end it stands `turn` s turning about and rolls home at `back`, caught within `catch`.
// Attack while it rolls out recalls it: it turns about at once if it has rolled `minRecall` tiles, else when it reaches them. Attack
// while it turns or comes home does nothing, except in the perfect window. Every foe it rolls through takes a blow once a pass (a
// per-pass hit list cleared at the turn): out, and again home, recalled or not. A wall on the way out turns it about; a wall on
// the way home and it rematerialises at her side. A blow is game.ts atlasBlow -> artBlow (the weapon's glyphs, on-hit Echoes, the
// stagger; a MELEE source, so every melee-scoped buff reads it). Once caught, the next plain send waits `recoverMs`.
// THE PERFECT STRIKE (ATLAS.perfect; Tim, 2026-12-03: once the returning stone is within her striking range she kicks or
// punches it right back out): while the stone rolls home, Attack with it within her striking range (`reach` tiles, centre to
// centre, widened by her melee reach: game.ts atlasStrikeReach) kicks it straight back out from where it is, at once (no turn,
// no wait), with a kick pose and an impact ring, and adds a stack of `per` power, up to `cap`; the launch carries it into all it
// makes (roll, moon, shard, rings, volley; never the nuke). Coming home outside the range a press does nothing (and spoils
// nothing). A stone that reaches her side unstruck has come to rest: the stacks are lost, and the next send is a plain one.
// THE RE-HIT (ATLAS.rehit; Tim, 2026-12-29: "dash to where the stone is and hit attack... you can pinball it back and forth"):
// while the stone is out (rolling out or turning about), Attack with her within `reach` tiles of it (her body's edge to its
// centre: about touching, forgiving) strikes it again from where it is: a fresh roll (a new pass, its hit list cleared), aimed
// straight at her target (the lock, else the foe auto aim chose, else along her aim), at a normal launch's power (no stack, no
// extra share). Mid-dash too, so dashing into the stone and pressing Attack chains rolls. After any launch out the stone cannot
// be re-hit for `gap` s, and a press inside a re-hit's gap is spent on nothing (one press, one blow). Coming home it is the
// perfect strike's (its reach holds the re-hit's). The Storm Winder's thrown shield re-hits it too (game.ts winderStone ->
// shieldStone): a tap whose throw crosses the stone, or a tap aimed on it (`tap` tiles), knocks it on at the shield's target
// (else, tapped on it, along her throw, at the lock or the foe nearest the stone within `seek`); the shield clacks off it and
// comes home, and the tap's portal still opens at its target as ever. The tool's own cooldown paces it. Each re-hit is one launch: nothing chains.
// SUPPLE WRIST and WRECKING BALL (Tim, 2026-12-29: passives "that make the pinball style hit hard"; two Lattice passives,
// "field:supple-wrist" and "field:wrecking-ball", drawn in once the Lattice opens as the stone's own art is; each works alone and
// with the other).
// - SUPPLE WRIST (ATLAS.wrist): every strike of the rolling stone (a re-hit by hand or by the shield, and the perfect strike or a
//   relaunch as it comes home) jostles its moon and rings, which strike every foe within `jostle.radius` of the stone (rings: ice;
//   the moon: a pulse; each only while it is on the stone: Echo 1, Echo 2). A strike by hand with the stone in the sweet band of
//   her reach (`sweet`, her centre to its), or any re-hit as it turns about at the far end of a roll (the beat), is perfect: a bright cue, a burst round the stone (`burst`) and the jostle wider and harder.
//   And her own ring pulses (Tim, 2026-12-29: "the character also becomes a wrecking ball"): every re-hit strikes every foe within
//   `pulse.radius` of her (ice, as her aura ring), and re-hits in a row build a streak (`streak`: broken after `gap` s with none),
//   each one `per` more, up to `max` times; the streak shows by her and her ring burns brighter with it. A perfect hit also throws
//   a red burst round her (`red`).
// - WRECKING BALL (ATLAS.wreck): once struck as it rolls (as Supple Wrist reads it) the stone rolls through walls (it never breaks or changes them, and comes out the
//   other side), turning about at the edge of the steer range (`reach` tiles from her: about the screen's half-width), at the
//   map's edge, and at a fizzle zone or a sealed gate (game.ts atlasGhostOpen); and the Storm Winder's tap, aimed at a spot on the
//   ground with the stone out, knocks it there (straight to the spot, in any direction, its roll ending there). Without it walls
//   stop the stone as ever.
// ECHO GLYPHS (Tim: Echo 1 a moon, Echo 2 three Saturn rings):
// - THE MOON (ATLAS.moon; one Echo glyph or more): a small moon orbits the stone. Rolling, when it touches a foe it explodes
//   (`blast`, every foe within its radius) and throws a meteor shard (ATLAS.shard) straight out from the stone through that foe:
//   it pierces `pierce` foes, flies `range` tiles and bursts where it ends (walls end it). The moon reforms `reform` s later.
// - THE RINGS (ATLAS.rings; two Echo glyphs or more): three rings round the stone. Rolling, they widen with its distance from
//   her (from `rest` to `max` at full range) and narrow as it comes home, the stone itself never changing size; every foe inside
//   them takes a ring blow once a pass. Ring blows are ice: physical damage as the Great Sweep's (not melee: the full hit route
//   with glyphHost "melee"), and each touches the Great Sweep's freeze meter (game.ts sweepFreezeHit, `freeze`), stacking as it.
// AWAKENED (the ring volley, weapon-arts.ts AWAKENED_ARTS.moves["ring-volley"]; Tim, 2026-12-03, follow-up: "it'll still maintain
// the original ring structure... they'll just be two extra rings that fly off in two different directions"): the awakened stone
// always wears its rings, and they stay on it (widening out and narrowing home as ever; her aura ring stays round her). Each
// launch throws two EXTRA rings off in two directions (`spread` either side of the aim): each flies `range` tiles, growing with
// its distance from her (`grow`: from `rest` to `max` tiles at full range), striking every foe inside it once (at most `pierce`),
// then dissipates over `fade` s and is gone; it never comes back. Ice, as every ring, through the same pulse gate. With Echo 2
// too each extra ring is `echoUp` stronger; with Titan's Hunger selected, `up.share` more.
//
// TITAN'S HUNGER (ATLAS.hunger; the stone's weapon art, a Lattice passive: "field:titans-hunger"): selected, the stone's hits fill
// a hunger (`roll` a foe the stone itself strikes, `other` for the moon, shards and rings; at most `perRoll` a roll) instead of the
// three presses every other art is armed by. Full, holding Attack past the grace consumes the stone (weapon-arts.ts tickWeaponArts
// -> game.ts atlasConsumeBegin, the held art's convention, as Technomancer's Broil): the stone sinks into her for `windup` s, then
// a great blast (`nuke`, a weapon art's blow: melee, a charged release) round her, the three rings fly at her target (the lock,
// else the nearest foe within `seek`), the moon shatters into `meteors` meteors falling one each `gap` s on her targets (the lock,
// else the nearest `spread`), and then stone, rings and moon rematerialise round her.
//
// FINDS (ATLAS_FIND): rare world finds, one at every Infinite tier the Wayfarer reaches (sky-hammer.ts tiered finds, own key and
// ring); once one is taken it joins the drops (items.ts FOUND_LOOT, share .1). Never a milestone, never forged.
//
// Save: save.atlasStone (the finds; additive at schema 14, ensureAtlasStone in freshSave and migrateSave) and
// playerRuntime.atlasStone (savedAtlas / restoreAtlas): the stone where it is (following, mid-roll with its hit list), the moon,
// the rings, every shard, volley ring and meteor in flight, the hunger and a consume under way, in its own area, so a reload
// resumes mid-roll or mid-consume exactly. Bounds: one runtime record per Game, fixed pools made once (shards, flying rings,
// meteors, flashes, hit lists), reused. No per-frame allocation.
import { hashSeed } from "./random.js?v=r1538-5658822c326e";
import { SWEEP_FREEZE } from "./great-sweep.js?v=r1538-5658822c326e"; // the rings' ice: the Great Sweep's own freeze build-up (Tim, 2026-12-03)
import { registerTierFind, ensureTierFinds, layTierFinds, tierFindScent, openTierFind, chooseTierFinds, liftedView, liftedRecord, pulseGate, refillPulse, pulseVolatile } from "./sky-hammer.js?v=r1538-5658822c326e";

const ATLAS_AURA_RADIUS = 1.5; // ATLAS.aura.radius: her ring's (Supple Wrist's pulse strikes within it)
export const ATLAS = Object.freeze({
  name: "Atlas Stone", key: "primary-atlas-stone", property: "titan",
  text: "A great round stone of weathered granite, carved with faint gold star-lines. It rolls along behind you, and Attack bowls it out through your foes and back again.",
  // items.ts PRIMARY_PROFILES["primary-atlas-stone"]: `range` is the roll's reach (the Reach row), `damage` the base of a hit.
  profile: Object.freeze({ shape: "roll", range: 5, arc: 30, damage: 12 }),
  // The stone: its `radius` (Tim: about her height across), the follow's `gap` behind her, its pace (`follow` tiles a second and
  // `catchUp` more a tile of lag), `snap` (farther than this it is simply there) and `born` (s: a new stone grows in).
  stone: Object.freeze({ radius: .62, gap: 1.05, follow: 3.4, catchUp: 4, snap: 6, born: .35 }),
  // The roll: `range` tiles out at `out`, home at `back`, caught within `catch`; `share` of a normal hit each pass; `step` the
  // sweep's sub-step (no foe is jumped); `maxBack` s at most homing; `hits` the per-pass list (and its cap); `poseMs` her heave.
  // Control (Tim, 2026-12-03): one stone. A press sends it out; a press while it rolls out recalls it, but never before it has
  // rolled `minRecall` tiles (an early press waits for it); it then stands `turn` s turning about and comes home. A press while it
  // comes home does nothing. Steady tapping is therefore out `minRecall`, the turn, and home (see the report's cadence table).
  roll: Object.freeze({ range: 5, minRecall: 2.4, turn: .12, out: 9, back: 11, catch: .5, recoverMs: 160, share: .8, stun: .25, knock: .2, step: .2, maxBack: 3, hits: 12, poseMs: 320 }),
  // The perfect strike (Tim, 2026-12-03): a press while the stone comes home within `reach` tiles of her (her striking range,
  // widened by melee reach) kicks it back out at once; each in a row adds `per` to the launch's power, up to `cap` stacks; lost
  // when it reaches her side unstruck. `ring`: the impact's shockwave (tiles, s).
  // when it reaches her side unstruck. `ring`: the impact's shockwave (tiles, s). Mashing (Tim, 2026-12-03, round 2): a press
  // while the returning stone is still beyond her range uses up that return's strike; the next press in range is then an
  // ordinary relaunch (no stack, and the stacks held are lost).
  // The roll's pace (weapon fixes, Tim 2026-12-05): game.ts atlasPace (1 / the glyphs' cooldown and armour attack speed, as every
  // swing's clock) times the roll's out, back and turn, within [`min`, `max`]: Swift rolls it faster, Heavy slower. Before, its own
  // clocks ignored Swift's speed while Swift's damage cut applied, so Swift was a loss on the stone.
  pace: Object.freeze({ min: .5, max: 3 }),
  // The target (weapon fixes, Tim 2026-12-05: the stone could not hit a moving foe, its sends went to the place, not the foe): a
  // send keeps the foe it was aimed at (the lock, else the foe auto aim chose: game.ts atlasTarget). Pushed on as it comes home
  // (a perfect strike or a relaunch), it goes from where it is straight at that foe when the foe lies within `kick` rad of her aim
  // (else along her aim, as before: a foe behind the returning stone is not chased). Rolling out, it turns toward the foe at most
  // `turn` rad a second while the foe lies within `cone` rad of its heading, until it strikes that foe this pass (then it rolls
  // straight on). Rolling home it comes to her as ever. One foe reference on the stone; nothing allocated.
  seek: Object.freeze({ kick: 2, turn: 5, cone: 1.4 }),
  perfect: Object.freeze({ reach: 2.1, per: .1, cap: 3, kickMs: 260, ring: Object.freeze({ radius: 1, life: .3 }) }),
  // The re-hit (Tim, 2026-12-29; see THE RE-HIT above): `reach` tiles from her body's edge (`body` tiles round her centre) to the
  // stone's centre (they touch at about .24: the stone's radius less her body's); `gap` s after any launch out before it can be
  // re-hit (and a press inside a re-hit's gap does nothing); `kick` rad: a re-hit heads straight at her target from wherever it
  // lies. The shield: a tap within `tap` tiles of the stone's edge is aimed on it; a throw passing within the shield's radius of
  // its edge strikes it; tapped on it, it goes at the lock, else the foe nearest it within `seek` tiles. `ring`: the clack's impact (tiles, s); `near`: the ring round the stone while a press would re-hit it
  // (tiles out from its edge, alpha); `shake`: a small knock to the screen (none under reduced motion or safe mode).
  rehit: Object.freeze({ reach: 1.1, body: .38, gap: .3, kick: Math.PI, tap: .45, seek: 6, ring: Object.freeze({ radius: 1.15, life: .32 }),
    near: Object.freeze({ out: .14, alpha: .55 }), shake: Object.freeze({ power: .12, ms: 90 }) }),
  // Supple Wrist (see above): `sweet` the perfect band (tiles, her centre to the stone's: about touching); `burst` the perfect
  // hit's blast round the stone (`share` of a normal hit); `jostle` the moon's and the rings' blows round the stone on every
  // re-hit (`ring` and `moon` shares, `cap` foes each; perfect: `perfectRadius` and × `perfect`); `knock` rad the jostle turns
  // them by (the look); `cue` the perfect flash (tiles, s). Balance: the report's table.
  wrist: Object.freeze({ id: "supple-wrist", sweet: Object.freeze({ lo: .8, hi: 1.2 }), burst: Object.freeze({ radius: 1.6, share: 1.5, stun: .3 }),
    jostle: Object.freeze({ radius: 1.25, perfectRadius: 1.8, ring: .4, moon: .35, perfect: 1.6, cap: 8, stun: .06, knock: 1.1 }), cue: Object.freeze({ radius: 1.6, life: .5 }),
    // Her ring's pulse on every re-hit (`share` of a normal hit within `radius` tiles of her centre, at most `cap` foes, ice), its
    // streak (`gap` s to the next re-hit or it breaks; `per` a re-hit after the first, at most `max` times; shown from `show`
    // re-hits), and the perfect hit's red burst round her (`red`: tiles, share, stun, the flash's life).
    pulse: Object.freeze({ radius: ATLAS_AURA_RADIUS, share: .6, cap: 8, stun: .05 }), streak: Object.freeze({ gap: 1.8, per: .1, max: 2, show: 2 }),
    red: Object.freeze({ radius: 2.4, share: 2, stun: .35, life: .55 }) }),
  // Wrecking Ball (see above): `reach` tiles from her the struck stone may roll (the screen's half-width: renderer.ts shows about
  // twelve tiles across), `min` the shortest steered roll.
  wreck: Object.freeze({ id: "wrecking-ball", reach: 6, min: 1 }),
  // The launch from rest (Tim, 2026-12-03, round 2: "the Wayfarer has it above her head with both arms up and then throws it
  // forward"): the stone appears over her head (`height` tiles of its centre above the floor) and is held `liftMs`, then thrown
  // out from `release` tiles ahead of her; it falls to the floor over `air` s and bounces once (`bounce` s, `bounceH` tiles) and
  // rolls on (it strikes from the throw on: the rules never read its height). `poseMs` her whole throw (close-view-hero.ts
  // ART_POSE["atlas-throw"]). Every other launch (a strike or a relaunch as it comes home) is a one-handed push (`push.poseMs`).
  throw: Object.freeze({ liftMs: 200, height: 1.5, release: .55, air: .2, bounce: .16, bounceH: .14, poseMs: 460 }),
  push: Object.freeze({ poseMs: 260 }),
  // The carry (Tim, 2026-12-03, round 2): from rest, Attack held past the lift (the hunger not full: full, the hold consumes it)
  // keeps the stone over her head for as long as it is held, and letting go throws it (the first launch, into the roll); a tap
  // throws it at once. Nothing charges. Carrying, she walks at `move` of her pace, and her body is a frost aura: every `tick` s up
  // to `cap` foes within `radius` tiles (body edge) take `share` of a normal hit, ice (the Great Sweep's freeze, `freeze` a
  // touch). It feeds no hunger, and stays far below plain tapping (tests/atlas-stone.test.ts; the report's table). A dodge or a
  // knockdown sets it down at her side (`dropMs` before it can be thrown again); putting the stone away sets it down too.
  // Close View: the carried stone's star-lines glow and the torch reaches `light` times as far (close-view.ts, a lantern).
  carry: Object.freeze({ radius: 1.1, tick: .5, share: .1, cap: 6, stun: .03, freeze: SWEEP_FREEZE.touch.mirage, move: .85, dropMs: 400, light: 1.3 }),
  moon: Object.freeze({ orbit: 1.02, radius: .2, spin: 5.5, tilt: .55, reform: .7, blast: Object.freeze({ radius: .85, share: .4, stun: .15 }) }),
  shard: Object.freeze({ speed: 12, range: 4, radius: .25, pierce: 2, share: .3, stun: .08, burst: Object.freeze({ radius: .95, share: .3 }) }),
  // The rings (Tim, 2026-12-03, round 2): of the three, `count` ride the stone, from `rest` (round it at rest) to `max` at full
  // range; `share` a ring blow; `freeze` each blow's touch on the Great Sweep's freeze meter (great-sweep.ts SWEEP_FREEZE: the
  // Mirage blades' touch, as often-striking as they are). Every ring blow is Might damage (a normal hit's power) and ice.
  rings: Object.freeze({ count: 2, rest: .95, max: 2.3, spacing: .16, share: .35, stun: .06, freeze: SWEEP_FREEZE.touch.mirage }),
  // The third ring stays round her as an aura: every `tick` s it strikes up to `cap` foes within `radius` tiles of her centre
  // (their body's edge) for `share` of a normal hit, ice as every ring. It stands `lift` tiles up (the drawing). It feeds no hunger.
  aura: Object.freeze({ radius: ATLAS_AURA_RADIUS, tick: .5, share: .2, cap: 8, stun: .04, lift: .55 }),
  // Awakened (follow-up, Tim 2026-12-03): each launch throws `count` extra rings off (the aim `spread` either side); the stone
  // keeps its own and her aura ring stays. Each grows with its distance from her (`grow`, tiles of radius: `rest` at her side,
  // `max` at `range`; never shrinking), flies `range` tiles at `speed`, strikes at most `pierce` foes, and dissipates over `fade` s
  // (no blows then). `life` caps a ring's whole flight and fade (s). `share` .45 -> .2 with the extras (the stone no longer gives
  // up its pair): at .45 awakened rose 46% over Echo 2 alone at one foe; at .2 about 20% (Might 10, level 15, item power 17).
  volley: Object.freeze({ count: 2, spread: .55, speed: 11, range: 5.5, pierce: 4, share: .2, echoUp: .15, life: 1.2, fade: .35,
    grow: Object.freeze({ rest: .55, max: 2.1 }), up: Object.freeze({ share: .1 }) }),
  // Pulses (Tim, 2026-12-03, round 2: the passives that work on pulses and bursts work on the moon and rings): the moon's burst,
  // the shard (its flight and its burst) and every ring blow (the stone's pair, the aura, the volley, the hunger's weave) take the
  // weapon's glyphs as Echo strikes (glyphs.ts glyphHit, ctx.echo: they are the Echo glyphs' own strikes) and the on-hit Echoes
  // (game.ts landHit, a source that is not melee). Bounded: a foe takes those procs from them at most once each `icd` s, and at
  // most `perSecond` a second in all (`burst`: the most saved up); a blow past either still lands its damage, without procs.
  // `volatile`: with Volatile in the stone, the moon's burst and the shard's burst each throw one Volatile burst (`radius`
  // tiles, `share` of the burst's blow; glyphs.ts Comet widens and strengthens it as every Volatile burst). The moon's and the
  // shard's burst radius grow with Charged Air (while a spell runs) and armour burst radius (game.ts atlasBurstScale).
  pulse: Object.freeze({ icd: .25, perSecond: 10, burst: 10, volatile: Object.freeze({ radius: 1.2, share: .5 }) }),
  // The start (Tim, 2026-12-03, round 2): held with the hunger full, she lifts the stone over her head (the carry's pose) and its
  // star-lines swell to white-gold for `windup` s; let go before that and it is called off (set down at her side, the hunger
  // still full). Then the blast bursts from the stone over her head, centred on her.
  hunger: Object.freeze({ need: 16, perRoll: 4, roll: 1, other: .5, windup: .5, seek: 8, remat: .3, poseMs: 520,
    nuke: Object.freeze({ radius: 3, share: 3, stun: .6, knock: .5 }),
    // The weave (round 2: "an interesting interlocking pattern"): from the blast on, the three rings orbit her as an armillary,
    // each tipped `tilt` rad and turned a third of a turn from the next, the whole turning `spin` rad a second, for `seconds` s;
    // every `tick` s each foe within `radius` tiles of her (body edge) takes `share` of a normal hit, at most `cap` a tick, ice.
    weave: Object.freeze({ rings: 3, radius: 2.3, tick: .25, share: .3, seconds: 1.8, tilt: .62, spin: 2.6, cap: 10, stun: .05 }),
    meteors: Object.freeze({ count: 10, gap: .07, fall: .3, radius: .75, share: .3, spread: 3, stun: .1 }) }),
  pools: Object.freeze({ shards: 6, rings: 4, meteors: 10, flashes: 12 }), // rings: two volleys of two in flight at once (a perfect strike soon after a throw)
  item: Object.freeze({ tier: "epic", above: 2 }), // a found stone: its tier and its power `above` the Wayfarer's level
  // Weathered grey granite with faint gold carved star-lines (Atlas bearing the heavens), a pale silver cratered moon, icy
  // blue-white rings; the hunger and the nuke in the star-lines' gold.
  look: Object.freeze({ granite: "#7d7a76", graniteHi: "#a9a59e", graniteDark: "#45423f", speck: "#5c5955", gold: "#e8c25a", goldCore: "#fff1bf", goldDim: "#8a6f2c",
    moon: "#d4d8de", moonHi: "#f4f6f8", moonDark: "#8c929b", ring: "#bfe6ff", ringCore: "#f2fbff", ringGlow: "#6cc4ff", ringDeep: "#4f8fc4", ice: "#9fdcff", dust: "#9c8f7c",
    nuke: "#ffd36b", nukeCore: "#fff6d8", hunger: "#e8c25a", hungerOff: "#3a3428", red: "#ff3b2f", redCore: "#ffd0c4" /* Supple Wrist's perfect burst round her */ }),
});

// The look's motion (presentation only: no hit area or timing reads it). `close`: Close View's lifted models (close-view.ts
// captureActor; close-view-companion-models.ts ATLAS_MODELS): the stone's roll frames (`frames` of `frameRad` each, the star-lines'
// period), the rings' lift and the meteors' drop. `shake`: Standard View's screen shake on the nuke (none under reduced motion or
// safe mode: renderer.ts).
export const ATLAS_VIEW = Object.freeze({
  close: Object.freeze({ frames: 4, frameRad: Math.PI / 12, ringLift: 1, meteorHeight: 3.2, shardLift: .55, scale: 1, carryScale: .48, weaveLift: .4, auraLift: .3, heroY: .82, overheadZ: 1.1 }), // overhead the stone is drawn at `carryScale` with its moon and rings drawn in (the camera sits behind her); the aura rides low
  // Standard View: `up` screen px a tile of height, `squash` a flat ring's depth, `feet` (tiles) her feet below her centre,
  // `shoulder`/`shoulderW` her shoulders over her feet, `carryScale` the stone drawn over her head, `sort` the aura halves'
  // sort either side of her, `pair` the stone's two rings' tilt and turn apart, `ringSteps` a ring's path.
  std: Object.freeze({ up: .8, squash: .36, feet: .37, shoulder: .78, shoulderW: .14, carryScale: .82, sort: .3, weaveLift: .9, ringSteps: 32,
    pair: Object.freeze({ tilt: .16, phi: 1.1 }), sleeve: "#3b3f4a", skin: "#c99a74" }),
  // The bands (tiles): `glow` the penumbra's width, `band` the ring's, the dark division `gap` at `gapAt` in, the bright lane
  // `lane` at `laneAt`, the glints `glint` rad long.
  band: Object.freeze({ glow: .26, glowA: .22, band: .1, bandA: .92, gap: .02, gapAt: .02, gapA: .5, lane: .03, laneAt: .022, glint: .5 }),
  motes: 10,
  // The awakened volley's extra rings in flight (both views): `lift` tiles up, Standard View's `tilt` and band `width`, the floor's
  // `glow`; Close View's `thin` models in turn as a ring dissipates (close-view-companion-models.ts: each band finer than the last).
  // Close View rides them lower (`closeLift`): from behind her they would otherwise lie over the stone's own pair.
  fly: Object.freeze({ lift: .55, closeLift: .2, tilt: .3, width: .85, glow: 1.2, thin: Object.freeze(["atlasRing", "atlasRingThin", "atlasRingFaint"]) }),
  shake: Object.freeze({ power: .35, ms: 220 }),
  // Her pose's held record (game.ts atlasPoseTick): one long record while the stone is over her head, refreshed before it ends;
  // close-view-hero.ts ART_POSE["atlas-carry"] rises into it over its first `rise` of the record.
  pose: Object.freeze({ holdMs: 4000 }),
  hungerArc: 1.15,
});

// The rare finds: sky-hammer.js?v=r1538-5658822c326e's tiered-find rules on their own versioned key and ring (a new placement rule takes a new key).
export const ATLAS_FIND = Object.freeze({
  v: 1, key: "atlas-stone-find:v1", kind: "titanPlinth", tiers: 40,
  ring: Object.freeze({ min: 4, max: 11, perTier: 1, perTier2: 2, cap: 60 }),
  tries: 48, scent: 1, away: 5, edge: 2,
  name: "A titan's plinth", opened: "An empty titan's plinth", action: "Roll the stone off its plinth", drawn: 1.2,
  scentText: (way) => `The ground hums under your feet, slow and heavy, as if something vast once stood to the ${way}, a section off.`,
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export const isAtlasStone = (item) => !!item && (item.id === ATLAS.key || item.name === ATLAS.name || String(item.id || "").startsWith(`${ATLAS.key}-`));
export const atlasWorn = (save) => isAtlasStone(save?.equipment?.primary);

// ---------------------------------------------------------------- the save and the item
export const ensureAtlasStone = (save) => ensureTierFinds(save, "atlasStone", ATLAS_FIND);
export function atlasItem(save, t = 0) {
  const T = ATLAS.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above;
  return { id: `${ATLAS.key}-t${Math.max(0, Math.floor(Number(t) || 0))}`, name: ATLAS.name, slot: "primary", power, basePower: power, upgradeRank: 0, property: ATLAS.property, tier: T.tier, affixes: [] };
}
export const chooseAtlasFinds = (save, tier) => chooseTierFinds(save, "atlasStone", ATLAS_FIND, tier);
export const layAtlasFinds = (map, save, tier, rx, ry, firstSeen) => layTierFinds(map, save, "atlasStone", ATLAS_FIND, tier, rx, ry, firstSeen);
export const atlasScent = (save, rx, ry) => tierFindScent(save, "atlasStone", ATLAS_FIND, rx, ry);
export const openTitanPlinth = (save, o, store) => openTierFind(save, "atlasStone", ATLAS_FIND, o, atlasItem, store,
  (t) => `A titan's plinth, worn smooth: on it rests a great round stone traced with faint gold star-lines (Infinite tier ${t}). It rolls down after you: the ${ATLAS.name} is yours.`);

// ---------------------------------------------------------------- pure rules
export const atlasEchoes = (game) => Math.max(0, Math.floor(Number(typeof game?.atlasEchoes === "function" ? game.atlasEchoes() : 0) || 0));
export const moonOn = (game) => atlasEchoes(game) >= 1;
export const awakenedStone = (game) => !!game?.save?.equipment?.primary?.awakened && atlasWorn(game.save);
export const ringsOn = (game) => atlasEchoes(game) >= 2 || awakenedStone(game);
// The rings' radius with the stone `d` tiles from her, the roll `range` long (Echo 2: widening out, narrowing home).
export const ringRadius = (d, range = ATLAS.roll.range) => { const R = ATLAS.rings, k = Math.max(0, Math.min(1, (Number(d) || 0) / Math.max(.5, Number(range) || ATLAS.roll.range))); return R.rest + (R.max - R.rest) * k; };
// The seconds a roll of `range` takes out and home (a still Wayfarer).
export const rollSeconds = (range = ATLAS.roll.range) => { const R = ATLAS.roll, L = Math.max(0, Number(range) || 0); return L / R.out + Math.max(0, L + .55 - R.catch) / R.back; };

// ---------------------------------------------------------------- the runtime (game.atlas)
const hitList = () => new Array(ATLAS.roll.hits).fill(null);
// Granite and its moon and rings stand solid in Close View: never faded by the torch's reach (close-view.ts reads `view.solid`
// as it does a townsperson's body); like any body they still thin where they stand between the camera and the Wayfarer.
const solidRecord = (rec) => { rec.view.solid = true; return rec; };
const freshShard = () => liftedRecord({ on: false, seq: 0, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0, n: 0, hits: hitList() });
const freshRing = () => solidRecord(liftedRecord({ on: false, seq: 0, x: 0, y: 0, dx: 1, dy: 0, left: 0, life: 0, fade: 0, r: 0, power: 0, spin: 0, n: 0, hits: hitList() })); // solid (the flying rings): never screen-door dithered at the fog's edge (visual pass 6)
const freshMeteor = () => liftedRecord({ on: false, seq: 0, wait: 0, fall: 0, x: 0, y: 0, target: null, tid: "", power: 0 });
const freshFlash = () => liftedRecord({ life: 0, max: 1, x: 0, y: 0, r: 0, dx: 0, dy: 0, kind: "" });
export function createAtlasState(where = "") {
  const P = ATLAS.pools;
  return { where, seq: 0, launches: 0, hunger: 0, gain: 0, hx: 1, hy: 0, lx: NaN, ly: NaN, perfect: 0, readyAt: 0, rehitAt: 0, quietAt: 0, rehits: 0, perfectHits: 0, streak: 0, streakT: 0, budget: ATLAS.pulse.burst, carryT: 0, thrown: 0,
    stone: solidRecord(liftedRecord({ mode: "follow", x: NaN, y: NaN, z: 0, dx: 1, dy: 0, left: 0, trav: 0, recall: false, turnT: 0, range: ATLAS.roll.range, roll: 0, power: 0, backT: 0, born: 0, liftT: 0, air: 9, spent: false, ghost: false, target: null, tid: "", n: 0, hits: hitList() })),
    moon: solidRecord(liftedRecord({ on: true, a: 0, cool: 0, x: 0, y: 0, z: 0 })),
    rings: solidRecord(liftedRecord({ r: ATLAS.rings.rest, cool: 0, spin: 0, n: 0, hits: hitList() })),
    ringsB: solidRecord(liftedRecord({ i: 1 })), // the pair's second band (Close View: one model a band, each within the triangle budget)
    aura: solidRecord(liftedRecord({ t: 0, spin: 0 })),
    weave: Array.from({ length: ATLAS.hunger.weave.rings }, () => solidRecord(liftedRecord({ i: 0 }))),
    consume: { on: false, t: 0, x: 0, y: 0, power: 0, rr: 0, nuked: false, fired: 0, next: 0, weaveT: 0, tick: 0, tid: "", target: null },
    shards: Array.from({ length: P.shards }, freshShard), flying: Array.from({ length: P.rings }, freshRing),
    meteors: Array.from({ length: P.meteors }, freshMeteor), flashes: Array.from({ length: P.flashes }, freshFlash),
    foes: [null, null, null], std: null };
}
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
export const atlasState = (game) => (game.atlas ||= createAtlasState(whereOf(game)));
export const atlasHunger = (game) => Math.max(0, Math.min(1, (Number(game?.atlas?.hunger) || 0) / ATLAS.hunger.need));
export const hungerSelected = (game) => typeof game?.atlasHungerOn === "function" && !!game.atlasHungerOn();
export const consuming = (game) => !!game?.atlas?.consume?.on;
export const stoneOut = (game) => { const m = game?.atlas?.stone?.mode; return m === "out" || m === "turn" || m === "back"; };
export const liveAtlas = (game) => { const K = game?.atlas; let shards = 0, rings = 0, meteors = 0, flashes = 0; if (K) { for (const q of K.shards) if (q.on) shards++; for (const q of K.flying) if (q.on) rings++; for (const q of K.meteors) if (q.on) meteors++; for (const q of K.flashes) if (q.life > 0) flashes++; } return { shards, rings, meteors, flashes }; };

const foeOk = (game, e) => !!e && !e.dead && !e.untargetable && !e.hidden && !e.friendly && Number(e.hp) > 0 && (typeof game.atlasFoeOk === "function" ? game.atlasFoeOk(e) : typeof game.miteFoeOk !== "function" || game.miteFoeOk(e)); // game.ts atlasFoeOk: the mites' rule, and under Mire Walk the foes above her too
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const pad = (e) => Math.max(0, bodyR(e) - .38);
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
const open = (game, x, y) => typeof game.artOpen !== "function" || game.artOpen(x, y);
const seen = (q, id) => { for (let i = 0; i < q.n; i++) if (q.hits[i] === id) return true; return false; };
const mark = (q, id) => { if (q.n < q.hits.length) q.hits[q.n++] = id; };
const clearHits = (q) => { q.n = 0; q.hits.fill(null); };
function oldest(list, live) { let o = list[0]; for (const q of list) { if (!live(q)) return q; if (q.seq < o.seq) o = q; } return o; }
function flash(K, kind, x, y, r, life, dx = 0, dy = 0) { let f = K.flashes[0]; for (const q of K.flashes) { if (!(q.life > 0)) { f = q; break; } if (q.life < f.life) f = q; } f.kind = kind; f.x = x; f.y = y; f.r = r; f.life = life; f.max = life; f.dx = dx; f.dy = dy; }
// Her centre, and the spot behind her the stone follows to.
const cx = (p) => p.x + .5, cy = (p) => p.y + .45;
function restSpot(K, p) { const S = ATLAS.stone; return [cx(p) - K.hx * S.gap, cy(p) - K.hy * S.gap]; }

// The hunger (Titan's Hunger selected): `amount` from a stone hit, at most `perRoll` a roll; full arms the art.
function feed(game, K, amount) {
  if (!hungerSelected(game) || K.consume.on || !(amount > 0)) return;
  const H = ATLAS.hunger, add = Math.min(amount, Math.max(0, H.perRoll - K.gain)); if (!(add > 0)) return;
  K.gain += add; K.hunger = Math.min(H.need, K.hunger + add);
}
// A blow of the stone's (game.ts hooks): "roll" (artBlow: melee, glyphs, on-hit Echoes), "ring" (ice: physical, the full hit
// route, not melee, the Great Sweep's freeze), "nuke" (the art's own blow: artBlow, a charged release) or "plain" (the moon, shards, meteors: a plain blow).
// `kind` the blow (game.ts atlasBlow): "roll", "nuke", "ring" (ice), "pulse" (the moon's and the shard's: the glyphs as Echo
// strikes) or "plain" (the meteors); `fed` false for the aura and the weave, which never feed the hunger.
function strike(game, K, e, amount, now, kind, stun = 0, x = e.x + .5, y = e.y + .45, knock = 0, fed = true, ice = ATLAS.rings.freeze) {
  const a = typeof game.atlasBlow === "function" ? Number(game.atlasBlow(e, amount, now, kind, stun, x, y, knock)) || 0 : 0;
  if (kind === "ring" && typeof game.sweepFreezeHit === "function") game.sweepFreezeHit(e, ice); // ice: the Great Sweep's freeze, stacking as it does
  if (a > 0 && fed && kind !== "nuke") feed(game, K, kind === "roll" ? ATLAS.hunger.roll : ATLAS.hunger.other);
  return a;
}
function blast(game, K, x, y, r, amount, now, stun, kind = "plain") {
  let n = 0; for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(fx(e) - x, fy(e) - y) <= r + pad(e)) { strike(game, K, e, amount, now, kind, stun, x, y); n++; }
  return n;
}
// A pulse's glyph and on-hit procs on foe `e` (game.ts atlasBlow asks): at most one each `icd` s a foe, `perSecond` in all.
// The foe's last proc lives in a WeakMap (nothing kept for a foe that is gone; never saved: a reload starts its `icd` afresh).
const PROC_AT = new WeakMap();
export const pulseProc = (game, e, now) => pulseGate(game?.atlas, ATLAS.pulse, PROC_AT, e, now); // sky-hammer.js?v=r1538-5658822c326e's shared gate (the Sky Crash's novas use it too)
// Burst scale (Charged Air, armour burst radius: game.ts atlasBurstScale) and the Volatile burst a moon's or shard's burst throws.
const burstScale = (game, now) => Math.max(.5, Math.min(3, Number(typeof game.atlasBurstScale === "function" ? game.atlasBurstScale(now) : 1) || 1));
function volatileBurst(game, x, y, amount, now) {
  const v = typeof game.atlasVolatile === "function" ? game.atlasVolatile() : null;
  return pulseVolatile(game, v, ATLAS.pulse.volatile, burstScale(game, now), x, y, amount, now);
}

// ---------------------------------------------------------------- Attack (game.ts atlasPress): send, recall, the perfect strike
// The press, by where the one stone is (Tim, 2026-12-03):
// - at her side: thrown (once the catch's `recoverMs` has passed): it appears over her head, is held `throw.liftMs` and thrown;
// - held overhead: nothing (the throw is under way);
// - rolling out: recalled (it turns about once it has rolled `minRecall` tiles; an earlier press waits for that);
// - turning about: nothing;
// - coming home beyond her striking range: nothing, but that return's strike is used up (mashing, round 2);
// - coming home within `strike` tiles (ATLAS.perfect.reach widened by her melee reach): pushed straight back out from where it
//   is along the aim: the perfect strike (a stack of the perfect buff), or, its strike used up, an ordinary relaunch.
// - rolling out or turning about within her re-hit reach (ATLAS.rehit), its gap passed: struck again from where it is (a re-hit).
// Returns what the press did: "launch", "recall", "perfect", "relaunch", "rehit", "spent" or "none".
export function pressStone(game, now, d, power, range = ATLAS.roll.range, strike = ATLAS.perfect.reach, foe = null) {
  const K = atlasState(game), S = K.stone, R = ATLAS.roll, p = game.player; if (K.where !== whereOf(game)) resetArea(game, K);
  if (!p || K.consume.on || S.mode === "gone" || S.mode === "lift" || S.mode === "carry") return "none"; // over her head: the hold decides (let go: thrown)
  if ((S.mode === "out" || S.mode === "turn" || S.mode === "back") && now < K.quietAt) return "none"; // inside a re-hit's gap: one press, one blow
  if ((S.mode === "out" || S.mode === "turn") && rehitNear(K, p, now)) { const C = ATLAS.wrist.sweet, g0 = stoneGap(K, p), sweet = S.mode === "turn" || (g0 >= C.lo - 1e-9 && g0 <= C.hi + 1e-9); return launch(game, K, now, d, power, range, "rehit", foe, null, sweet) ? "rehit" : "none"; } // ATLAS.rehit: struck again from where it is (Supple Wrist: in the sweet band, or on the beat, perfect)
  if (S.mode === "out") { if (S.trav >= R.minRecall - 1e-9) turnAbout(K); else S.recall = true; return "recall"; }
  if (S.mode === "turn") return "none";
  if (S.mode === "back") {
    if (Math.hypot(cx(p) - S.x, cy(p) - S.y) > Math.max(R.catch, Number(strike) || 0) + 1e-9) { const was = S.spent; S.spent = true; return was ? "none" : "spent"; } // beyond her reach: this return's strike is used up
    const kind = S.spent ? "relaunch" : "perfect", C = ATLAS.wrist.sweet, g0 = stoneGap(K, p); return launch(game, K, now, d, power, range, kind, foe, null, g0 >= C.lo - 1e-9 && g0 <= C.hi + 1e-9) ? kind : "none"; // Supple Wrist reads it as a re-hit too (its sweet band)
  }
  if (now < K.readyAt) return "none";
  return launch(game, K, now, d, power, range, "rest", foe) ? "launch" : "none";
}
// ATLAS.seek: the send's foe (kept on the stone), and, pushed on from where the stone is (`kick`: rad, or true for ATLAS.seek.kick),
// its heading straight at it when the foe lies within `kick` of the aim.
function aimTarget(game, S, foe, kick) {
  S.target = foeOk(game, foe) ? foe : null; S.tid = S.target ? String(S.target.id ?? "") : "";
  if (!kick || !S.target || !Number.isFinite(S.x) || !Number.isFinite(S.y)) return;
  const vx = fx(S.target) - S.x, vy = fy(S.target) - S.y, L = Math.hypot(vx, vy); if (!(L > 1e-6)) return;
  if (Math.acos(Math.max(-1, Math.min(1, (vx * S.dx + vy * S.dy) / L))) <= (kick === true ? ATLAS.seek.kick : Number(kick) || 0) + 1e-9) { S.dx = vx / L; S.dy = vy / L; }
}
// ATLAS.rehit: her centre's distance to the stone's, and whether she is within re-hit reach with its gap since the last launch past.
export const wristOn = (game) => typeof game?.atlasWristOn === "function" && !!game.atlasWristOn(); // Supple Wrist set in the Lattice
export const wreckOn = (game) => typeof game?.atlasWreckOn === "function" && !!game.atlasWreckOn(); // Wrecking Ball set in the Lattice
const stoneGap = (K, p) => Math.hypot(cx(p) - K.stone.x, cy(p) - K.stone.y);
function rehitNear(K, p, now) { const S = K.stone, R = ATLAS.rehit; return !!p && now >= K.rehitAt && Number.isFinite(S.x) && stoneGap(K, p) <= R.body + R.reach + 1e-9; }
// Whether a press now would strike the stone where it is (the re-hit, or the perfect strike within the re-hit's reach as it
// comes home): the drawings' ring round it. Read only.
export function rehitReady(game, now = Number(game?.lastUpdateNow) || 0) {
  const K = game?.atlas, S = K?.stone, p = game?.player; if (!K || !p || K.consume.on || !atlasWorn(game.save) || now < K.quietAt) return false;
  if (S.mode === "back") { const R = ATLAS.rehit; return Number.isFinite(S.x) && stoneGap(K, p) <= R.body + R.reach + 1e-9; }
  return (S.mode === "out" || S.mode === "turn") && rehitNear(K, p, now);
}
// Rolling out: the heading turns toward the send's foe, at most `turn` rad a second, while it lies within `cone` of the heading
// and the stone has not struck it this pass.
function seekTarget(game, S, t) {
  const e = S.target; if (!e) return;
  if (!foeOk(game, e) || seen(S, e.id)) { S.target = null; return; }
  const vx = fx(e) - S.x, vy = fy(e) - S.y, L = Math.hypot(vx, vy); if (!(L > 1e-6)) return;
  const a = Math.atan2(S.dx * vy - S.dy * vx, S.dx * vx + S.dy * vy), Q = ATLAS.seek; if (Math.abs(a) > Q.cone) return;
  const k = Math.max(-Q.turn * t, Math.min(Q.turn * t, a)), c = Math.cos(k), n = Math.sin(k), x = S.dx * c - S.dy * n, y = S.dx * n + S.dy * c, m = Math.hypot(x, y) || 1;
  S.dx = x / m; S.dy = y / m;
}
// `kind`: "rest" (the overhead throw), "perfect" or "relaunch" (pushed on from where it is as it comes home), "rehit" (struck
// again by hand where it rolls) or "shield" (struck by the Storm Winder's throw; `kick` its own cone).
function launch(game, K, now, d, power, range, kind, foe = null, kick = null, sweet = false) {
  const S = K.stone, p = game.player, P = ATLAS.perfect, perfect = kind === "perfect", clack = kind === "rehit" || kind === "shield";
  K.perfect = perfect ? Math.min(P.cap, K.perfect + 1) : 0;
  const dx = Number(d?.x) || 0, dy = Number(d?.y) || 0, m = Math.hypot(dx, dy) || 1;
  S.dx = dx / m; S.dy = dy / m; aimTarget(game, S, foe, kick ?? (clack ? ATLAS.rehit.kick : kind !== "rest")); S.range = Math.max(1, Number(range) || ATLAS.roll.range); S.left = S.range; S.trav = 0; S.recall = false; S.turnT = 0; S.spent = false; S.ghost = false;
  S.power = Math.max(0, Number(power) || 0) * perfectScale(K.perfect); S.backT = 0; clearHits(S); clearHits(K.rings); K.gain = 0; K.launches++;
  if (kind === "rest") { // over her head: held, then thrown (tickStone releases it)
    if (Number.isFinite(S.x)) flash(K, "lift", S.x, S.y, ATLAS.stone.radius, .3); // where it rested: a puff of dust as it goes
    S.mode = "lift"; S.liftT = ATLAS.throw.liftMs / 1000; S.x = cx(p); S.y = cy(p); S.z = ATLAS.throw.height - ATLAS.stone.radius; S.born = Math.min(ATLAS.stone.born, .12); S.air = 9;
    return true;
  }
  S.mode = "out"; S.liftT = 0; S.air = 9; S.born = 0; // pushed on from where she met it
  const RH = ATLAS.rehit; K.rehitAt = now + RH.gap * 1000; // no re-hit for its gap after any launch out
  if (clack) { K.rehits = (K.rehits + 1) % 1e9; if (kind === "rehit") K.quietAt = K.rehitAt; flash(K, "clack", S.x, S.y, RH.ring.radius, RH.ring.life, S.dx, S.dy); if (typeof game.atlasShake === "function") game.atlasShake(now, RH.shake.power, RH.shake.ms); // the clack
  }
  else flash(K, perfect ? "perfect" : "push", S.x, S.y, perfect ? P.ring.radius : P.ring.radius * .7, perfect ? P.ring.life : P.ring.life * .8, S.dx, S.dy); // the impulse
  // Every strike of the rolling stone (a re-hit, the shield's, or the perfect strike or a relaunch as it comes home): Supple Wrist
  // jostles its moon and rings and pulses her ring (perfect in the sweet band or on the beat); Wrecking Ball sends it through walls.
  S.ghost = wreckOn(game); if (wristOn(game)) jostle(game, K, now, S.x, S.y, S.power, !!sweet);
  if (awakenedStone(game)) volley(game, K, now);
  return true;
}
// The throw lets go: the stone leaves her hands `release` tiles ahead, falling to the floor (and bouncing once) as it rolls.
// The carry's throw goes where she aims as she lets go (game.ts atlasAim), else where she was aiming.
function aimAgain(game, S) { const d = typeof game.atlasAim === "function" ? game.atlasAim() : null, m = Math.hypot(Number(d?.x) || 0, Number(d?.y) || 0); if (m > 1e-6) { S.dx = d.x / m; S.dy = d.y / m; } }
// Sets the carried (or lifted) stone down at her side: a dodge, a knockdown. It can be thrown again `dropMs` later.
function setDown(game, K, now) {
  const S = K.stone, p = game.player; if (S.mode !== "carry" && S.mode !== "lift") return false;
  const [x, y] = p ? restSpot(K, p) : [S.x, S.y]; S.mode = "follow"; S.x = x; S.y = y; S.z = 0; S.liftT = 0; S.air = 9; S.left = 0; clearHits(S); K.perfect = 0;
  K.readyAt = Math.max(K.readyAt, now + ATLAS.carry.dropMs); flash(K, "lift", x, y, ATLAS.stone.radius * 1.2, .4); return true;
}
export const carrying = (game) => game?.atlas?.stone?.mode === "carry";
// Close View's torch reach while the stone is carried overhead (close-view.ts lightR): the star-lines as a lantern.
export const atlasCarryLight = (game) => { if (!atlasWorn(game?.save)) return 1; if (carrying(game)) return ATLAS.carry.light; const k = hungerSwell(game); return k > 0 ? 1 + (ATLAS.carry.light - 1) * (1 + k) : 1; }; // and brighter still as Titan's Hunger swells
function release(game, K, now) {
  const S = K.stone, p = game.player, T = ATLAS.throw; S.mode = "out"; S.liftT = 0; S.air = 0; S.born = 0; K.thrown = (K.thrown + 1) % 1e9; K.rehitAt = now + ATLAS.rehit.gap * 1000; // game.ts atlasPoseTick: her throw; no re-hit for its gap
  S.x = cx(p) + S.dx * T.release; S.y = cy(p) + S.dy * T.release; flash(K, "throw", S.x, S.y, ATLAS.stone.radius, .28, S.dx, S.dy); // the rush of the throw
  if (awakenedStone(game)) volley(game, K, now);
}
// Its centre's height above where it rests (presentation only): held overhead, falling from the throw, the one bounce.
export function stoneHeight(S) {
  const T = ATLAS.throw; if (!S) return 0;
  if (S.mode === "lift") { const k = 1 - Math.max(0, S.liftT) / (T.liftMs / 1000); return (T.height - ATLAS.stone.radius) * (.82 + .18 * Math.min(1, k * 2.5)); }
  if (S.mode === "carry") return T.height - ATLAS.stone.radius;
  const a = Number(S.air); if (!(a >= 0) || a >= T.air + T.bounce) return 0;
  if (a < T.air) { const k = a / T.air; return (T.height - ATLAS.stone.radius) * (1 - k * k); }
  return T.bounceH * Math.sin(Math.PI * (a - T.air) / T.bounce);
}
export const perfectScale = (n) => 1 + ATLAS.perfect.per * Math.max(0, Math.min(ATLAS.perfect.cap, Math.floor(Number(n) || 0)));
export const perfectStacks = (game) => Math.max(0, Math.floor(Number(game?.atlas?.perfect) || 0));
// Bowls the stone out along `d` (tests and the harness: a plain send from rest, whatever the catch's wait; thrown at once).
export function launchStone(game, now, d, power, range = ATLAS.roll.range) {
  const K = atlasState(game); if (K.where !== whereOf(game)) resetArea(game, K);
  if (K.consume.on || K.stone.mode !== "follow" || !game.player) return false;
  if (!launch(game, K, now, d, power, range, "rest")) return false; release(game, K, now); return true;
}
// The Storm Winder's thrown shield (storm-winder.ts tap -> game.ts winderStone): a throw from (x0, y0) toward (x1, y1) that crosses
// the stone out (rolling out, turning about or coming home; within `shield` tiles of its edge), or a tap point `tap` aimed on it
// (ATLAS.rehit.tap), strikes it on from where it is: at `foe` (the shield's target) or along the throw to (x1, y1); tapped on
// it, at the lock, else the foe nearest it (ATLAS.rehit.seek), else along her throw through it. Only within `reach` of her (the
// shield's own: STORM_WINDER.tap.range); not inside its gap, nor while Titan's Hunger draws it in. Returns where it was struck ({ x, y, aimed }) or null.
export function shieldStone(game, now, x0, y0, x1, y1, tap, power, range, foe = null, shield = .26, reach = Infinity) {
  const K = game?.atlas, S = K?.stone, p = game?.player, R = ATLAS.rehit, St = ATLAS.stone;
  if (!K || !p || !atlasWorn(game.save) || K.where !== whereOf(game) || K.consume.on || !(S.mode === "out" || S.mode === "turn" || S.mode === "back") || now < K.rehitAt || !Number.isFinite(S.x) || !Number.isFinite(S.y) || Math.hypot(S.x - x0, S.y - y0) > St.radius + (Number(reach) || 0)) return null; // beyond the shield's reach
  const tapped = !!tap && Number.isFinite(tap.x) && Number.isFinite(tap.y), aimed = tapped && Math.hypot(tap.x - S.x, tap.y - S.y) <= St.radius + R.tap;
  if (tapped && !aimed && wreckOn(game)) { // Wrecking Ball: steered to the tapped spot, in any direction, its roll ending there
    const C = ATLAS.wreck, vx = tap.x - S.x, vy = tap.y - S.y, L = Math.hypot(vx, vy), x = S.x, y = S.y; D1.x = vx; D1.y = vy; S.spent = false;
    if (!launch(game, K, now, D1, power, Math.max(C.min, Math.min(C.reach * 2, L)), "shield", null, false, S.mode === "turn")) return null;
    return { x, y, aimed: false, steered: true };
  }
  if (!aimed && !(segDist(S.x, S.y, x0, y0, x1, y1) <= St.radius + Math.max(0, Number(shield) || 0))) return null;
  let dx = aimed ? S.x - x0 : x1 - S.x, dy = aimed ? S.y - y0 : y1 - S.y; if (!(Math.hypot(dx, dy) > 1e-6)) { dx = S.x - x0; dy = S.y - y0; } if (!(Math.hypot(dx, dy) > 1e-6)) { dx = S.dx; dy = S.dy; }
  let target = foe, kick = R.kick;
  if (aimed) { const lock = typeof game.reachLock === "function" ? game.reachLock() : null; target = foeOk(game, lock) ? lock : nearFoe(game, S.x, S.y, R.seek); }
  const x = S.x, y = S.y; D1.x = dx; D1.y = dy; S.spent = false;
  if (!launch(game, K, now, D1, power, range, "shield", target, kick, S.mode === "turn")) return null;
  return { x, y, aimed };
}
const D1 = { x: 1, y: 0 };
// Supple Wrist: the moon and rings jostled round the stone at (x, y) on a re-hit, and, perfect, a burst and the bright cue.
function jostle(game, K, now, x, y, power, perfect) {
  const C = ATLAS.wrist, J = C.jostle, r = perfect ? J.perfectRadius : J.radius, k = perfect ? J.perfect : 1;
  if (ringsOn(game) && K.rings.cool <= 0) zone(game, K, x, y, r, power * J.ring * k, now, J.stun, J.cap, ATLAS.rings.freeze);
  if (moonOn(game) && K.moon.on) { let n = 0; for (const e of game.enemies || []) { if (n >= J.cap) break; if (foeOk(game, e) && Math.hypot(fx(e) - x, fy(e) - y) <= r + pad(e)) { strike(game, K, e, power * J.moon * k, now, "pulse", J.stun, x, y); n++; } } }
  K.moon.a = (K.moon.a + J.knock) % (Math.PI * 2); K.rings.spin = (K.rings.spin + J.knock) % (Math.PI * 2); moonAt(K); // the look: knocked round
  flash(K, "jostle", x, y, r, .3);
  const p = game.player, P = C.pulse, St = C.streak; // her ring pulses, harder with the streak
  K.streak = K.streakT > 0 ? Math.min(1e6, K.streak + 1) : 1; K.streakT = St.gap;
  if (p) { const m = streakScale(K.streak); zone(game, K, cx(p), cy(p), P.radius, power * P.share * m, now, P.stun, P.cap, ATLAS.rings.freeze); flash(K, "pulse", cx(p), cy(p), P.radius, .35); }
  if (!perfect) return;
  if (p) { const Rd = C.red; blast(game, K, cx(p), cy(p), Rd.radius, power * Rd.share, now, Rd.stun, "pulse"); flash(K, "red", cx(p), cy(p), Rd.radius, Rd.life); } // the perfect hit's red burst round her
  K.perfectHits = (K.perfectHits + 1) % 1e9; const B = C.burst, br = B.radius * burstScale(game, now); blast(game, K, x, y, br, power * B.share, now, B.stun, "pulse"); volatileBurst(game, x, y, power * B.share, now);
  flash(K, "wrist", x, y, C.cue.radius, C.cue.life);
}
// Supple Wrist's streak: the pulse's multiple after `n` re-hits in a row (1 at the first, `per` more each, at most `max`).
export const streakScale = (n) => { const S = ATLAS.wrist.streak, k = Math.max(0, Math.floor(Number(n) || 0) - 1); return Math.min(S.max, 1 + S.per * k); };
export const streakShown = (game) => { const K = game?.atlas, n = Math.floor(Number(K?.streak) || 0); return K && K.streakT > 0 && n >= ATLAS.wrist.streak.show ? n : 0; };
// Wrecking Ball (a re-hit stone): it may pass (x, y) when it lies inside the map, outside every fizzle zone
// and sealed gate (game.ts atlasGhostOpen) and within `steer.reach` tiles of her. Walls are passed, never changed.
function ghostOk(game, x, y) { const p = game.player; return !!p && Math.hypot(x - cx(p), y - cy(p)) <= ATLAS.wreck.reach + 1e-9 && (typeof game.atlasGhostOpen !== "function" || !!game.atlasGhostOpen(x, y)); }
function nearFoe(game, x, y, r) { let best = null, bd = Infinity; for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const d = Math.hypot(fx(e) - x, fy(e) - y); if (d <= r + bodyR(e) && d < bd) { bd = d; best = e; } } return best; }
function turnAbout(K) { const S = K.stone; S.mode = "turn"; S.turnT = ATLAS.roll.turn; S.recall = false; clearHits(S); clearHits(K.rings); K.gain = Math.min(K.gain, ATLAS.hunger.perRoll); }
// The awakened ring volley: two extra rings thrown off from the stone, `spread` either side of the aim; they never come back. The
// stone keeps its own rings and her aura stays. The oldest ring in the pool gives way when it is full.
// An extra ring's radius `d` tiles from her (never past `max`).
export const volleyRadius = (d) => { const G = ATLAS.volley.grow, k = Math.max(0, Math.min(1, (Number(d) || 0) / ATLAS.volley.range)); return G.rest + (G.max - G.rest) * k; };
function volley(game, K, now) {
  const V = ATLAS.volley, S = K.stone, up = typeof game.atlasVolleyUp === "function" && game.atlasVolleyUp(), share = V.share * (1 + (atlasEchoes(game) >= 2 ? V.echoUp : 0) + (up ? V.up.share : 0)), a0 = Math.atan2(S.dy, S.dx);
  for (let i = 0; i < V.count; i++) {
    const q = oldest(K.flying, (o) => o.on), a = a0 + (V.count > 1 ? (i / (V.count - 1) * 2 - 1) : 0) * V.spread; K.seq = (K.seq + 1) % 1e9;
    const p = game.player, d0 = p ? Math.hypot(S.x - cx(p), S.y - cy(p)) : 0;
    Object.assign(q, { on: true, seq: K.seq, x: S.x, y: S.y, dx: Math.cos(a), dy: Math.sin(a), left: V.range, life: V.life, fade: 0, r: volleyRadius(d0), power: S.power * share, spin: i * 2.1 }); clearHits(q);
  }
  void now;
}

// ---------------------------------------------------------------- Titan's Hunger (weapon-arts.ts -> game.ts atlasConsumeBegin)
export const hungerFull = (game) => (Number(game?.atlas?.hunger) || 0) >= ATLAS.hunger.need - 1e-9;
// Her targets: the lock (every one of them), else up to `n` nearest foes within `seek` of (x, y), into K.foes. Returns how many.
function targets(game, K, x, y, n) {
  for (let i = 0; i < K.foes.length; i++) K.foes[i] = null; const seek = ATLAS.hunger.seek;
  const lock = typeof game.reachLock === "function" ? game.reachLock() : null;
  if (lock && foeOk(game, lock) && Math.hypot(fx(lock) - x, fy(lock) - y) <= seek * 1.5) { K.foes[0] = lock; return 1; }
  let m = 0; const cap = Math.min(n, K.foes.length);
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue; const d = Math.hypot(fx(e) - x, fy(e) - y); if (d > seek + bodyR(e)) continue;
    if (m < cap) { K.foes[m++] = e; continue; }
    let far = 0, fd = -1; for (let i = 0; i < m; i++) { const q = K.foes[i], qd = Math.hypot(fx(q) - x, fy(q) - y); if (qd > fd) { fd = qd; far = i; } }
    if (d < fd) K.foes[far] = e;
  }
  for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) if (Math.hypot(fx(K.foes[j]) - x, fy(K.foes[j]) - y) < Math.hypot(fx(K.foes[i]) - x, fy(K.foes[i]) - y)) { const t = K.foes[i]; K.foes[i] = K.foes[j]; K.foes[j] = t; } // nearest first
  return m;
}
// Begins the consume: the hunger full, the stone home or out (it is drawn in either way). `power`: a normal hit; `rr` the
// charged release (hit-cast-passives.ts Rapid Reload). True when it begins.
export function consumeStone(game, now, power, rr = 0) {
  const K = atlasState(game), p = game.player; if (K.where !== whereOf(game)) resetArea(game, K);
  if (!p || !(p.hp > 0) || K.consume.on || !hungerFull(game)) return false;
  const C = K.consume, m = targets(game, K, cx(p), cy(p), 1);
  Object.assign(C, { on: true, t: 0, x: cx(p), y: cy(p), power: Math.max(0, Number(power) || 0), rr: Number(rr) || 0, nuked: false, fired: 0, next: 0, weaveT: 0, tick: 0, target: m ? K.foes[0] : null, tid: m ? String(K.foes[0].id ?? "") : "" });
  const S = K.stone; if (S.mode !== "gone" && S.mode !== "lift" && S.mode !== "carry" && Number.isFinite(S.x)) flash(K, "absorb", S.x, S.y, ATLAS.stone.radius, .3); // out on the floor: drawn up into her hands
  S.mode = "gone"; S.liftT = 0; S.air = 9; clearHits(S); for (const q of K.shards) if (q.on) endShard(game, K, q, now); // over her head (drawn with the swell); the hunger is spent at the blast
  return true;
}
function consumeTick(game, K, t, now) {
  const C = K.consume, H = ATLAS.hunger, M = H.meteors, p = game.player; C.t += t;
  if (p) { C.x = cx(p); C.y = cy(p); }
  if (!C.nuked && !game.atlasHeld && C.t < H.windup) { cancelConsume(game, K, now); return; } // let go during the swell: called off
  if (!C.nuked && C.t >= H.windup) {
    C.nuked = true; K.hunger = 0; K.gain = 0; K.moon.on = false; const N = H.nuke; blast(game, K, C.x, C.y, N.radius, C.power * N.share, now, N.stun, "nuke");
    if (typeof game.atlasShake === "function") game.atlasShake(now);
    flash(K, "nuke", C.x, C.y, N.radius, .9);
    if (C.target && !foeOk(game, C.target)) C.target = null;
    if (!C.target) { const m = targets(game, K, C.x, C.y, 1); C.target = m ? K.foes[0] : null; C.tid = C.target ? String(C.target.id ?? "") : ""; }
    C.weaveT = H.weave.seconds; C.tick = 0; // the three rings weave round her from the blast on
    C.next = 0;
  }
  if (C.nuked && C.weaveT > 0) { // the weave: every `tick` s the foes inside its reach take a ring blow (ice)
    const W = H.weave; C.weaveT = Math.max(0, C.weaveT - t); C.tick -= t;
    while (C.tick <= 0) { C.tick += W.tick; let n = 0;
      for (const e of game.enemies || []) { if (n >= W.cap) break; if (!foeOk(game, e) || Math.hypot(fx(e) - C.x, fy(e) - C.y) > W.radius + bodyR(e)) continue; strike(game, K, e, C.power * W.share, now, "ring", W.stun, C.x, C.y, 0, false); n++; } }
  }
  if (C.nuked && C.fired < M.count) { // the moon's shards, one each `gap` s, on her targets in turn
    C.next -= t;
    while (C.fired < M.count && C.next <= 0) {
      C.next += M.gap; const m = targets(game, K, C.x, C.y, M.spread), e = m ? K.foes[C.fired % m] : null, q = oldest(K.meteors, (o) => o.on);
      const j = (hashSeed(`atlas-meteor:${K.launches}:${C.fired}`) % 1000) / 1000, ang = j * Math.PI * 2, off = e ? .25 * j : 1.2 + 1.5 * j; K.seq = (K.seq + 1) % 1e9;
      Object.assign(q, { on: true, seq: K.seq, wait: 0, fall: M.fall, x: (e ? fx(e) : C.x + K.hx * 2.5) + Math.cos(ang) * off, y: (e ? fy(e) : C.y + K.hy * 2.5) + Math.sin(ang) * off, target: e, tid: e ? String(e.id ?? "") : "", power: C.power * M.share });
      C.fired++;
    }
  }
  if (C.nuked && C.fired >= M.count && C.weaveT <= 0 && C.t >= H.windup + Math.max(M.count * M.gap + M.fall, H.weave.seconds) + H.remat) remat(game, K);
}
// The swell let go early: the stone is set down at her side and the hunger stays full (weapon-arts.ts re-arms it).
function cancelConsume(game, K, now) {
  const C = K.consume, S = K.stone, p = game.player; C.on = false; C.target = null; C.t = 0;
  if (p) { const [x, y] = restSpot(K, p); S.x = x; S.y = y; } S.mode = "follow"; S.z = 0; S.left = 0; clearHits(S);
  K.readyAt = Math.max(K.readyAt, now + ATLAS.carry.dropMs); flash(K, "lift", S.x, S.y, ATLAS.stone.radius * 1.2, .4);
}
export const hungerSwell = (game) => { const C = game?.atlas?.consume; return C?.on && !C.nuked ? Math.max(0, Math.min(1, C.t / ATLAS.hunger.windup)) : 0; };
// Stone, rings and moon come back round her.
function remat(game, K) {
  const p = game.player, S = K.stone; K.consume.on = false; K.consume.target = null;
  if (p) { const [x, y] = restSpot(K, p); S.x = x; S.y = y; }
  S.mode = "follow"; S.born = ATLAS.stone.born; S.left = 0; clearHits(S); K.moon.on = true; K.moon.cool = 0; K.rings.cool = 0;
  flash(K, "remat", S.x, S.y, ATLAS.stone.radius * 2.2, .55);
}

// ---------------------------------------------------------------- the frame
const segDist = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, k = L > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0; return Math.hypot(px - ax - vx * k, py - ay - vy * k); };
// The stone's sweep at its new place (x, y): every foe it touches not yet struck this pass; then the moon and the rings.
function sweep(game, K, now, x, y) {
  const S = K.stone, R = ATLAS.roll, p = game.player;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e) || seen(S, e.id)) continue;
    if (Math.hypot(fx(e) - x, fy(e) - y) > ATLAS.stone.radius + bodyR(e)) continue;
    mark(S, e.id); strike(game, K, e, S.power * R.share, now, "roll", R.stun, x, y, R.knock);
  }
  const Mo = K.moon;
  if (moonOn(game) && Mo.on && Mo.cool <= 0) for (const e of game.enemies || []) {
    if (!foeOk(game, e) || Math.hypot(fx(e) - Mo.x, fy(e) - Mo.y) > ATLAS.moon.radius + bodyR(e)) continue;
    const B = ATLAS.moon.blast, br = B.radius * burstScale(game, now); blast(game, K, Mo.x, Mo.y, br, S.power * B.share, now, B.stun, "pulse"); flash(K, "moon", Mo.x, Mo.y, br, .45); volatileBurst(game, Mo.x, Mo.y, S.power * B.share, now);
    let dx = Mo.x - x, dy = Mo.y - y; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    const q = oldest(K.shards, (o) => o.on); K.seq = (K.seq + 1) % 1e9;
    Object.assign(q, { on: true, seq: K.seq, x: Mo.x, y: Mo.y, dx, dy, left: ATLAS.shard.range, power: S.power }); clearHits(q);
    Mo.on = false; Mo.cool = ATLAS.moon.reform; break;
  }
  if (ringsOn(game) && K.rings.cool <= 0 && p) {
    const r = K.rings.r, Ri = ATLAS.rings;
    for (const e of game.enemies || []) {
      if (!foeOk(game, e) || seen(K.rings, e.id)) continue;
      const d = Math.hypot(fx(e) - x, fy(e) - y); if (d > r + pad(e) + .15) continue;
      mark(K.rings, e.id); strike(game, K, e, S.power * Ri.share, now, "ring", Ri.stun);
    }
  }
}
export const rollPace = (game) => { const P = ATLAS.pace, v = typeof game?.atlasPace === "function" ? Number(game.atlasPace()) : 1; return Number.isFinite(v) ? Math.max(P.min, Math.min(P.max, v)) : 1; };
function tickStone(game, K, t, now) {
  const S = K.stone, R = ATLAS.roll, p = game.player, Mo = K.moon, St = ATLAS.stone;
  if (S.born > 0) S.born = Math.max(0, S.born - t);
  if (Mo.cool > 0) { Mo.cool = Math.max(0, Mo.cool - t); if (Mo.cool <= 0) Mo.on = true; }
  if (K.rings.cool > 0) K.rings.cool = Math.max(0, K.rings.cool - t);
  Mo.a = (Mo.a + ATLAS.moon.spin * t) % (Math.PI * 2); K.rings.spin = (K.rings.spin + 1.3 * t) % (Math.PI * 2);
  if (S.mode === "gone") return;
  if (!Number.isFinite(S.x) || !Number.isFinite(S.y)) { const [x, y] = restSpot(K, p); S.x = x; S.y = y; }
  if (S.air < 9) { const T = ATLAS.throw, a0 = S.air; S.air = Math.min(9, S.air + t); if ((a0 < T.air && S.air >= T.air) || (a0 < T.air + T.bounce && S.air >= T.air + T.bounce)) flash(K, "dust", S.x, S.y, ATLAS.stone.radius * (a0 < T.air ? 1.3 : .9), a0 < T.air ? .45 : .3, S.dx, S.dy); } // its landing and its bounce kick up dust
  if (S.mode === "lift" || S.mode === "carry") { // over her head, with her wherever she goes
    S.x = cx(p); S.y = cy(p); K.rings.r = ATLAS.rings.rest; moonAt(K);
    const held = !!game.atlasHeld;
    if (S.mode === "lift") { S.liftT = Math.max(0, S.liftT - t);
      if (S.liftT <= 0) { if (!held) { aimAgain(game, S); release(game, K, now); } else if (!(hungerFull(game) && hungerSelected(game))) { S.mode = "carry"; K.carryT = 0; } } // let go: thrown; held: carried (full, the hold is the consume's)
    } else if (!held) { aimAgain(game, S); release(game, K, now); } // the carry let go: thrown where she aims now
    S.z = stoneHeight(S); return;
  }
  if (S.mode === "follow") {
    const [tx, ty] = restSpot(K, p), vx = tx - S.x, vy = ty - S.y, d = Math.hypot(vx, vy);
    if (d > St.snap) { S.x = tx; S.y = ty; }
    else if (d > 1e-4) { const step = Math.min(d, (St.follow + St.catchUp * d) * t); S.x += vx / d * step; S.y += vy / d * step; S.dx = vx / d; S.dy = vy / d; S.roll += step / St.radius; }
    K.rings.r = ATLAS.rings.rest; S.z = 0;
    return;
  }
  const pace = rollPace(game);
  if (S.mode === "turn") { S.turnT -= t * pace; S.roll += t * 2; if (S.turnT <= 0) { S.mode = "back"; S.turnT = 0; } moonAt(K); return; } // turning about where it stopped
  if (S.mode === "out") seekTarget(game, S, t * pace); // ATLAS.seek: toward the send's foe
  const dist = (S.mode === "out" ? R.out : R.back) * t * pace; let left = dist;
  while (left > 1e-9 && (S.mode === "out" || S.mode === "back")) {
    if (S.mode === "out") {
      const d = Math.min(R.step, left, Math.max(1e-3, S.left), S.recall ? Math.max(1e-3, R.minRecall - S.trav) : Infinity); left -= d;
      const nx = S.x + S.dx * d, ny = S.y + S.dy * d;
      const ghost = S.ghost && wreckOn(game);
      if (ghost ? !ghostOk(game, nx, ny) : !open(game, nx, ny)) { turnAbout(K); break; } // a wall turns it home (the wrecking ball: the edge of its range, the map, a fizzle zone)
      S.x = nx; S.y = ny; S.left -= d; S.trav += d; S.roll += d / St.radius; moonAt(K); ringAt(game, K, p);
      sweep(game, K, now, S.x, S.y);
      if (S.left <= 1e-6 || (S.recall && S.trav >= R.minRecall - 1e-9)) { turnAbout(K); break; } // full range, or a recall once it may
    } else {
      const d = Math.min(R.step, left); left -= d;
      const hx = cx(p) - S.x, hy = cy(p) - S.y, hd = Math.hypot(hx, hy);
      if (hd <= R.catch) { caught(game, K, now); break; }
      S.dx = hx / hd; S.dy = hy / hd; const nx = S.x + S.dx * Math.min(d, hd), ny = S.y + S.dy * Math.min(d, hd);
      if (S.ghost && wreckOn(game) ? !ghostOk(game, nx, ny) : !open(game, nx, ny)) { caught(game, K, now, true); break; } // a wall on the way home: it rematerialises at her side (the wrecking ball rolls on through)
      S.x = nx; S.y = ny; S.roll += d / St.radius; moonAt(K); ringAt(game, K, p);
      sweep(game, K, now, S.x, S.y);
    }
  }
  if (S.mode === "back" && (S.backT += t) > R.maxBack) caught(game, K, now, true);
  S.z = stoneHeight(S); moonAt(K);
}
// Her aura ring (the third ring, with the rings on) and, carried, the frost of the stone over her head: each on its own tick.
function tickAuras(game, K, t, now) {
  const p = game.player, A = K.aura, carry = K.stone.mode === "carry", ring = ringsOn(game) && !K.consume.on;
  A.spin = (A.spin + 1.1 * t) % (Math.PI * 2);
  if (!p || !(carry || ring)) { A.t = 0; K.carryT = 0; return; }
  const power = typeof game.atlasAuraPower === "function" ? Math.max(0, Number(game.atlasAuraPower(now)) || 0) : 0;
  if (ring) { const R = ATLAS.aura; A.t -= t; while (A.t <= 0) { A.t += R.tick; zone(game, K, cx(p), cy(p), R.radius, power * R.share, now, R.stun, R.cap, ATLAS.rings.freeze); } }
  else A.t = 0;
  if (carry) { const C = ATLAS.carry; K.carryT = (Number(K.carryT) || 0) - t; while (K.carryT <= 0) { K.carryT += C.tick; zone(game, K, cx(p), cy(p), C.radius, power * C.share, now, C.stun, C.cap, C.freeze); } }
  else K.carryT = 0;
}
// Every foe within `r` of (x, y) (its body's edge), at most `cap`: an ice blow that feeds no hunger.
function zone(game, K, x, y, r, amount, now, stun, cap, ice) {
  if (!(amount > 0)) return 0; let n = 0;
  for (const e of game.enemies || []) { if (n >= cap) break; if (!foeOk(game, e) || Math.hypot(fx(e) - x, fy(e) - y) > r + bodyR(e)) continue; strike(game, K, e, amount, now, "ring", stun, x, y, 0, false, ice); n++; }
  return n;
}
const moonAt = (K) => { const M = ATLAS.moon, S = K.stone, a = K.moon.a; K.moon.x = S.x + Math.cos(a) * M.orbit; K.moon.y = S.y + Math.sin(a) * M.orbit * Math.cos(M.tilt); K.moon.z = ATLAS.stone.radius + (Number(S.z) || 0) + Math.sin(a) * M.orbit * Math.sin(M.tilt); };
function ringAt(game, K, p) { const S = K.stone; K.rings.r = ringsOn(game) && K.rings.cool <= 0 ? ringRadius(Math.hypot(S.x - cx(p), S.y - cy(p)), S.range) : ATLAS.rings.rest; }
function caught(game, K, now, remade = false) {
  const S = K.stone, p = game.player; S.mode = "follow"; S.ghost = false; S.left = 0; S.backT = 0; S.trav = 0; S.recall = false; S.target = null; S.tid = ""; clearHits(S); clearHits(K.rings); K.rings.r = ATLAS.rings.rest;
  K.perfect = 0; K.readyAt = now + ATLAS.roll.recoverMs * (typeof game.atlasRecoverScale === "function" ? game.atlasRecoverScale() : 1);
  if (remade && p) { const [x, y] = restSpot(K, p); S.x = x; S.y = y; S.born = ATLAS.stone.born; flash(K, "remat", x, y, ATLAS.stone.radius * 1.8, .4); }
}
function tickShard(game, K, q, t, now) {
  const Sh = ATLAS.shard, step = Sh.speed * t, n = Math.max(1, Math.ceil(step / ATLAS.roll.step)), d = Math.min(q.left, step) / n;
  for (let i = 0; i < n && q.on; i++) {
    const x1 = q.x + q.dx * d, y1 = q.y + q.dy * d;
    if (!open(game, x1, y1)) { endShard(game, K, q, now); return; }
    for (const e of game.enemies || []) {
      if (q.n >= Sh.pierce) break; if (!foeOk(game, e) || seen(q, e.id)) continue;
      if (segDist(fx(e), fy(e), q.x, q.y, x1, y1) > Sh.radius + bodyR(e)) continue;
      mark(q, e.id); strike(game, K, e, q.power * Sh.share, now, "pulse", Sh.stun);
    }
    q.x = x1; q.y = y1; q.left -= d;
    if (q.left <= 1e-6) { endShard(game, K, q, now); return; }
  }
}
function endShard(game, K, q, now) { const B = ATLAS.shard.burst, br = B.radius * burstScale(game, now); q.on = false; blast(game, K, q.x, q.y, br, q.power * B.share, now, ATLAS.shard.stun, "pulse"); flash(K, "shard", q.x, q.y, br, .4); volatileBurst(game, q.x, q.y, q.power * B.share, now); clearHits(q); }
// An extra ring in flight: it grows with its distance from her (never shrinking) and strikes every foe inside it once (at most
// `pierce`); at the end of its range (or a wall) it dissipates over `fade` s, drifting on and widening a little, and is gone.
function tickRing(game, K, q, t, now) {
  const V = ATLAS.volley, p = game.player; q.spin = (q.spin + 9 * t) % (Math.PI * 2);
  q.life -= t; if (!(q.life > 0)) { endRing(K, q); return; }
  if (q.fade > 0) { q.fade = Math.max(0, q.fade - t); q.r = Math.min(V.grow.max * 1.15, q.r + V.grow.max * .3 * t); q.x += q.dx * V.speed * .25 * t; q.y += q.dy * V.speed * .25 * t; if (!(q.fade > 0)) endRing(K, q); return; }
  const step = V.speed * t, n = Math.max(1, Math.ceil(step / ATLAS.roll.step)), d = Math.min(q.left, step) / n;
  for (let i = 0; i < n && q.on; i++) {
    const x1 = q.x + q.dx * d, y1 = q.y + q.dy * d;
    if (!open(game, x1, y1)) { dissipate(K, q); return; }
    if (p) q.r = Math.max(q.r, volleyRadius(Math.hypot(x1 - cx(p), y1 - cy(p))));
    for (const e of game.enemies || []) {
      if (q.n >= V.pierce) break; if (!foeOk(game, e) || seen(q, e.id)) continue;
      if (segDist(fx(e), fy(e), q.x, q.y, x1, y1) > q.r + pad(e) + .15) continue; // inside the ring, as the stone's own
      mark(q, e.id); strike(game, K, e, q.power, now, "ring", ATLAS.rings.stun);
    }
    q.x = x1; q.y = y1; q.left -= d;
    if (q.left <= 1e-6) { dissipate(K, q); return; }
  }
}
function dissipate(K, q) { q.left = 0; q.fade = ATLAS.volley.fade; flash(K, "ring", q.x, q.y, Math.min(1.2, q.r * .5), .35); }
function endRing(K, q) { q.on = false; q.fade = 0; clearHits(q); }
function tickMeteor(game, K, q, t, now) {
  const M = ATLAS.hunger.meteors;
  if (q.target && foeOk(game, q.target)) { q.x += (fx(q.target) - q.x) * Math.min(1, 10 * t); q.y += (fy(q.target) - q.y) * Math.min(1, 10 * t); } // tracking its foe as it falls
  q.fall -= t; if (q.fall > 0) return;
  q.on = false; blast(game, K, q.x, q.y, M.radius, q.power, now, M.stun); flash(K, "meteor", q.x, q.y, M.radius, .38); q.target = null; q.tid = "";
}
function resetArea(game, K) { // a new area: everything in flight goes; the stone is simply at her side; the hunger is kept
  for (const q of K.shards) { q.on = false; clearHits(q); } for (const q of K.flying) { q.on = false; clearHits(q); } for (const q of K.meteors) { q.on = false; q.target = null; }
  for (const f of K.flashes) f.life = 0; K.consume.on = false; K.consume.target = null;
  const S = K.stone; S.mode = "follow"; S.x = NaN; S.y = NaN; S.z = 0; S.target = null; S.tid = ""; S.trav = 0; S.recall = false; S.turnT = 0; S.liftT = 0; S.air = 9; S.spent = false; S.ghost = false; K.aura.t = 0; K.carryT = 0; K.consume.weaveT = 0; clearHits(S); K.perfect = 0; clearHits(K.rings); K.moon.on = true; K.moon.cool = 0; K.rings.cool = 0; K.rings.r = ATLAS.rings.rest; K.lx = NaN; K.ly = NaN; K.rehitAt = 0; K.quietAt = 0; K.streak = 0; K.streakT = 0;
  K.where = whereOf(game);
}
// Every frame (game.ts update). Runs on dt; nothing is allocated.
export function tickAtlas(game, dt, now) {
  const worn = atlasWorn(game.save); let K = game.atlas; if (!K && !worn) return;
  K = atlasState(game); const t = num(dt, 0, .25), p = game.player;
  if (K.where !== whereOf(game)) resetArea(game, K);
  if (!worn || !p) { if (K.consume.on || stoneOut(game) || K.stone.mode === "lift" || K.stone.mode === "carry") resetArea(game, K); K.stone.x = NaN; return; } // put away: nothing in play (in flight or over her head, it is set down)
  if (!(p.hp > 0)) { resetArea(game, K); return; }
  // her heading: the way she last moved (the follow trails behind it)
  const mx = cx(p) - K.lx, my = cy(p) - K.ly, mm = Math.hypot(mx, my);
  if (Number.isFinite(mm) && mm > 1e-3 && mm < 2) { K.hx = mx / mm; K.hy = my / mm; } K.lx = cx(p); K.ly = cy(p);
  for (const f of K.flashes) if (f.life > 0) f.life = Math.max(0, f.life - t);
  refillPulse(K, ATLAS.pulse, t);
  if (K.streakT > 0) { K.streakT = Math.max(0, K.streakT - t); if (!(K.streakT > 0)) K.streak = 0; } // Supple Wrist: a streak broken by a lull
  if ((K.stone.mode === "carry" || K.stone.mode === "lift") && (now < (p.dodgeUntil || 0) || now < (p.stunnedUntil || 0) || now < (p.heldUntil || 0))) setDown(game, K, now); // a dodge or a knockdown: set down at her side
  tickStone(game, K, t, now);
  tickAuras(game, K, t, now);
  for (const q of K.shards) if (q.on) tickShard(game, K, q, t, now);
  for (const q of K.flying) if (q.on) tickRing(game, K, q, t, now);
  for (const q of K.meteors) if (q.on) tickMeteor(game, K, q, t, now);
  if (K.consume.on) consumeTick(game, K, t, now);
  if (!game.weaponArts && hungerSelected(game) && typeof game.atlasArtReady === "function") game.atlasArtReady(); // the art's state, for its hold
  if (game.weaponArts && game.weaponArts.art === "titans-hunger") game.weaponArts.armed = hungerFull(game) && !K.consume.on; // the HUD's armed glint
}
// A death, or a journey reset: everything in flight goes; the hunger is kept unless `all`.
export function clearAtlas(game, all = false) { const K = game?.atlas; if (!K) return; resetArea(game, K); if (all) { K.hunger = 0; K.gain = 0; } }

// ---------------------------------------------------------------- exact resume (playerRuntime.atlasStone)
const r3 = (v) => Math.round((Number(v) || 0) * 1e6) / 1e6;
const ids = (q) => q.hits.slice(0, q.n).map(String);
export function savedAtlas(game, now = Number(game?.lastUpdateNow) || 0) {
  const K = game?.atlas; if (!K || !atlasWorn(game.save)) return null; const S = K.stone, C = K.consume;
  const out = { v: 1, where: K.where, launches: K.launches, hunger: r3(K.hunger), gain: r3(K.gain), hx: r3(K.hx), hy: r3(K.hy), perfect: K.perfect, ready: r3(Math.max(0, K.readyAt - (Number(now) || 0))), rehit: r3(Math.max(0, K.rehitAt - (Number(now) || 0))), quiet: r3(Math.max(0, K.quietAt - (Number(now) || 0))), rehits: K.rehits, perfectHits: K.perfectHits, streak: K.streak, streakT: r3(K.streakT), budget: r3(K.budget), aura: r3(K.aura.t), carry: r3(K.carryT),
    stone: { mode: S.mode, x: Number.isFinite(S.x) ? r3(S.x) : null, y: Number.isFinite(S.y) ? r3(S.y) : null, dx: r3(S.dx), dy: r3(S.dy), left: r3(S.left), trav: r3(S.trav), recall: S.recall, turnT: r3(S.turnT), range: r3(S.range), roll: r3(S.roll % (Math.PI * 2)), power: r3(S.power), backT: r3(S.backT), born: r3(S.born), liftT: r3(S.liftT), air: r3(S.air), spent: S.spent, ghost: S.ghost, tid: S.target ? S.tid : "", hits: ids(S) },
    moon: { on: K.moon.on, a: r3(K.moon.a), cool: r3(K.moon.cool) }, rings: { r: r3(K.rings.r), cool: r3(K.rings.cool), spin: r3(K.rings.spin), hits: ids(K.rings) },
    shards: K.shards.filter((q) => q.on).map((q) => ({ x: r3(q.x), y: r3(q.y), dx: r3(q.dx), dy: r3(q.dy), left: r3(q.left), power: r3(q.power), hits: ids(q) })),
    flying: K.flying.filter((q) => q.on).map((q) => ({ x: r3(q.x), y: r3(q.y), dx: r3(q.dx), dy: r3(q.dy), left: r3(q.left), life: r3(q.life), fade: r3(q.fade), r: r3(q.r), power: r3(q.power), spin: r3(q.spin), hits: ids(q) })),
    meteors: K.meteors.filter((q) => q.on).map((q) => ({ fall: r3(q.fall), x: r3(q.x), y: r3(q.y), tid: q.tid, power: r3(q.power) })),
    consume: C.on ? { t: r3(C.t), x: r3(C.x), y: r3(C.y), power: r3(C.power), rr: r3(C.rr), nuked: C.nuked, fired: C.fired, next: r3(C.next), weaveT: r3(C.weaveT), tick: r3(C.tick), tid: C.tid } : null };
  return out;
}
const foeById = (game, id) => { if (!id) return null; for (const e of game.enemies || []) if (String(e.id) === id && foeOk(game, e)) return e; return null; };
function fillHits(q, list) { clearHits(q); if (Array.isArray(list)) for (const id of list.slice(0, q.hits.length)) if (typeof id === "string") mark(q, id); }
export function restoreAtlas(game, r, now = Number(game?.lastUpdateNow) || 0) {
  if (!plain(r) && !game.atlas) return null;
  const K = atlasState(game); resetArea(game, K); K.hunger = 0; K.gain = 0;
  if (!plain(r) || r.v !== 1) return K;
  K.hunger = num(r.hunger, 0, ATLAS.hunger.need); K.gain = num(r.gain, 0, ATLAS.hunger.perRoll); K.launches = Math.floor(num(r.launches, 0, 1e9));
  const hm = Math.hypot(Number(r.hx) || 0, Number(r.hy) || 0); if (hm > 1e-6) { K.hx = r.hx / hm; K.hy = r.hy / hm; }
  if (r.where !== K.where) return K; // another area: only the hunger comes along
  K.perfect = Math.floor(num(r.perfect, 0, ATLAS.perfect.cap)); K.readyAt = (Number(now) || 0) + num(r.ready, 0, Math.max(ATLAS.roll.recoverMs * 3, ATLAS.carry.dropMs));
  { const gap = ATLAS.rehit.gap * 1000; K.rehitAt = (Number(now) || 0) + num(r.rehit, 0, gap); K.quietAt = (Number(now) || 0) + num(r.quiet, 0, gap); K.rehits = Math.floor(num(r.rehits, 0, 1e9)); K.perfectHits = Math.floor(num(r.perfectHits, 0, 1e9)); K.streakT = num(r.streakT, 0, ATLAS.wrist.streak.gap); K.streak = K.streakT > 0 ? Math.floor(num(r.streak, 0, 1e6)) : 0; } // ATLAS.rehit's gap (an older record: none)
  K.budget = num(r.budget, 0, ATLAS.pulse.burst, ATLAS.pulse.burst); K.aura.t = num(r.aura, 0, ATLAS.aura.tick); K.carryT = num(r.carry, 0, ATLAS.carry.tick);
  const s = plain(r.stone) ? r.stone : {}, S = K.stone, R = ATLAS.roll;
  if (["follow", "out", "turn", "back", "gone", "lift", "carry"].includes(s.mode) && Number.isFinite(s.x) && Number.isFinite(s.y)) {
    S.mode = s.mode; S.x = s.x; S.y = s.y; const m = Math.hypot(Number(s.dx) || 0, Number(s.dy) || 0) || 1; S.dx = (Number(s.dx) || 1) / m; S.dy = (Number(s.dy) || 0) / m;
    S.range = num(s.range, 1, R.range * 4, R.range); S.left = num(s.left, 0, S.range); S.trav = num(s.trav, 0, S.range); S.recall = s.recall === true; S.turnT = num(s.turnT, 0, R.turn); S.roll = num(s.roll, -1e3, 1e3); S.power = num(s.power, 0, 1e9); S.backT = num(s.backT, 0, R.maxBack); S.born = num(s.born, 0, ATLAS.stone.born); S.liftT = num(s.liftT, 0, ATLAS.throw.liftMs / 1000); S.air = num(s.air, 0, 9, 9); S.spent = s.spent === true; S.ghost = s.ghost === true; S.z = stoneHeight(S); fillHits(S, s.hits); S.tid = typeof s.tid === "string" ? s.tid.slice(0, 200) : ""; S.target = foeById(game, S.tid); if (!S.target) S.tid = ""; // ATLAS.seek's foe (an older record: none)
  }
  if (plain(r.moon)) { K.moon.on = r.moon.on !== false; K.moon.a = num(r.moon.a, 0, Math.PI * 2); K.moon.cool = num(r.moon.cool, 0, ATLAS.moon.reform); }
  if (plain(r.rings)) { K.rings.r = num(r.rings.r, 0, ATLAS.rings.max, ATLAS.rings.rest); K.rings.cool = 0; /* the stone keeps its rings through a volley now (an older record's re-forming wait is dropped) */ K.rings.spin = num(r.rings.spin, 0, Math.PI * 2); fillHits(K.rings, r.rings.hits); }
  for (const [i, q] of (Array.isArray(r.shards) ? r.shards : []).slice(0, K.shards.length).entries()) { if (!plain(q) || ![q.x, q.y, q.dx, q.dy].every(Number.isFinite)) continue; const o = K.shards[i]; Object.assign(o, { on: true, seq: ++K.seq, x: q.x, y: q.y, dx: q.dx, dy: q.dy, left: num(q.left, 0, ATLAS.shard.range), power: num(q.power, 0, 1e9) }); fillHits(o, q.hits); }
  for (const [i, q] of (Array.isArray(r.flying) ? r.flying : []).slice(0, K.flying.length).entries()) { if (!plain(q) || ![q.x, q.y, q.dx, q.dy].every(Number.isFinite)) continue; const o = K.flying[i], tid = typeof q.tid === "string" ? q.tid : "";
    Object.assign(o, { on: true, seq: ++K.seq, x: q.x, y: q.y, dx: q.dx, dy: q.dy, left: num(q.left, 0, 50), life: num(q.life, 0, ATLAS.volley.life), fade: num(q.fade, 0, ATLAS.volley.fade), r: num(q.r, ATLAS.volley.grow.rest, ATLAS.volley.grow.max * 1.15, ATLAS.volley.grow.rest), power: num(q.power, 0, 1e9), spin: num(q.spin, 0, Math.PI * 2) }); fillHits(o, q.hits); }
  for (const [i, q] of (Array.isArray(r.meteors) ? r.meteors : []).slice(0, K.meteors.length).entries()) { if (!plain(q) || !Number.isFinite(q.x) || !Number.isFinite(q.y)) continue; const o = K.meteors[i], tid = typeof q.tid === "string" ? q.tid : "";
    Object.assign(o, { on: true, seq: ++K.seq, wait: 0, fall: num(q.fall, 0, ATLAS.hunger.meteors.fall), x: q.x, y: q.y, tid, target: foeById(game, tid), power: num(q.power, 0, 1e9) }); }
  const c = r.consume; if (plain(c) && Number.isFinite(c.x) && Number.isFinite(c.y)) { const H = ATLAS.hunger, C = K.consume, tid = typeof c.tid === "string" ? c.tid : "";
    Object.assign(C, { on: true, t: num(c.t, 0, 10), x: c.x, y: c.y, power: num(c.power, 0, 1e9), rr: num(c.rr, 0, 1e3), nuked: c.nuked === true, fired: Math.floor(num(c.fired, 0, H.meteors.count)), next: num(c.next, -1, 1), weaveT: num(c.weaveT, 0, H.weave.seconds), tick: num(c.tick, -1, H.weave.tick), tid, target: foeById(game, tid) }); S.mode = "gone"; if (C.nuked) K.moon.on = false; } // the moon shatters at the blast, not before
  moonAt(K);
  return K;
}
// The HUD's buff line: the hunger, or ready.
export function hungerLabel(game) { if (!hungerSelected(game) || !atlasWorn(game?.save)) return null; if (consuming(game)) return "TITAN'S HUNGER!"; return hungerFull(game) ? "TITAN'S HUNGER: HOLD ATTACK" : `TITAN'S HUNGER ${Math.floor(atlasHunger(game) * 100)}%`; }

// ---------------------------------------------------------------- drawing (both views)
// Standard View's camera: the stone's 3D points (x east, y south, z up, tiles) seen from above and the south at `VIEW_A` from
// straight down: screen x = x, screen y = y cos A - z sin A; a point faces the camera when y sin A + z cos A > 0.
const VIEW_A = .6, VC = Math.cos(VIEW_A), VS = Math.sin(VIEW_A);
// The star-lines: three meridians round the roll's axle (every `MER` rad) and the band over the top along the roll, and a small
// constellation of stars (unit vectors in the stone's own frame: x forward, y the axle, z up) joined by carved lines.
const MER = Math.PI / 3;
const STARS = [[.62, .3, .72], [.2, .55, .81], [-.3, .42, .86], [-.7, .2, .68], [.48, -.5, .72], [-.1, -.62, .78], [.85, -.15, .5]];
const LINKS = [[0, 1], [1, 2], [2, 3], [4, 5], [0, 6], [6, 4]];
const SPECKS = [[.35, -.2, .3], [-.25, .3, .22], [.1, .4, -.35], [-.45, -.25, .4], [.5, .3, -.1], [-.1, -.5, .2], [.2, .05, .55]];
const P3 = { x: 0, y: 0, z: 0, vis: 0 };
// A point of the stone's frame (u forward, v axle, w up; unit sphere), turned by `roll` about the axle and `h` (hx, hy) to the
// world, into P3 (screen offsets in radii and its facing).
function stonePoint(u, v, w, roll, hx, hy) {
  const c = Math.cos(roll), s = Math.sin(roll), u1 = u * c + w * s, w1 = -u * s + w * c; // about the axle: the top rolls forward
  const X = u1 * hx - v * hy, Y = u1 * hy + v * hx, Z = w1; // the axle (v) lies across the heading
  P3.x = X; P3.y = Y * VC - Z * VS; P3.vis = Y * VS + Z * VC; return P3;
}
// The stone at screen (x, y) (its centre), radius `r` px; `roll`, heading (hx, hy); `scale` (0..1 as a new stone grows in);
// `glow` (0..1) the star-lines' light (the hunger, the consume).
export function drawAtlasStoneStd(ctx, x, y, r, roll, hx, hy, glow = 0, scale = 1, still = false) {
  const L = ATLAS.look; if (!(r > 0) || !(scale > 0)) return; r *= scale;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.globalAlpha = .3; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y + r * VS * 1.25, r * 1.02, r * .38, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; // its shadow
  if (glow > .02) { ctx.globalAlpha = Math.min(.6, .12 + .25 * glow); ctx.fillStyle = L.gold; ctx.beginPath(); ctx.arc(x, y, r * (1.18 + .12 * Math.min(1, glow)), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  if (glow > 1) { const k = Math.min(1, glow - 1); ctx.globalAlpha = .45 * k; ctx.fillStyle = L.goldCore; ctx.beginPath(); ctx.arc(x, y, r * (1.25 + .4 * k), 0, 7); ctx.fill(); ctx.globalAlpha = 1; } // swelling to white-gold
  ctx.fillStyle = L.graniteDark; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = L.granite; ctx.beginPath(); ctx.arc(x - r * .1, y - r * .12, r * .86, 0, 7); ctx.fill();
  ctx.fillStyle = L.graniteHi; ctx.globalAlpha = .55; ctx.beginPath(); ctx.ellipse(x - r * .34, y - r * .4, r * .36, r * .24, -.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = L.speck; for (const [u, v, w] of SPECKS) { const n = Math.hypot(u, v, w) || 1, q = stonePoint(u / n, v / n, w / n, roll, hx, hy); if (q.vis > .05) { ctx.globalAlpha = Math.min(1, q.vis * 1.5) * .8; ctx.beginPath(); ctx.arc(x + q.x * r * .97, y + q.y * r * .97, r * .07, 0, 7); ctx.fill(); } } ctx.globalAlpha = 1;
  // the star-lines: each drawn segment by segment where it faces us, a dim carved groove under a gold line
  const seg = (u0, v0, w0, u1, v1, w1, lw) => { const a = stonePoint(u0, v0, w0, roll, hx, hy), ax = a.x, ay = a.y, av = a.vis, b = stonePoint(u1, v1, w1, roll, hx, hy); if (av <= 0 || b.vis <= 0) return; ctx.globalAlpha = Math.min(1, Math.min(1, Math.min(av, b.vis) * 2.2) * (.55 + .45 * glow)); ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x + ax * r, y + ay * r); ctx.lineTo(x + b.x * r, y + b.y * r); ctx.stroke(); };
  for (const [col, lw] of [[L.goldDim, Math.max(1.6, r * .085)], [glow > .5 ? L.goldCore : L.gold, Math.max(.9, r * .04)]]) {
    ctx.strokeStyle = col; const N = 18;
    for (let k = 0; k < 3; k++) { const ph = k * MER, cp = Math.cos(ph), sp = Math.sin(ph); for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N; seg(Math.cos(a0) * cp, Math.sin(a0), Math.cos(a0) * sp, Math.cos(a1) * cp, Math.sin(a1), Math.cos(a1) * sp, lw); } } // meridians through the axle
    for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N; seg(Math.cos(a0), 0, Math.sin(a0), Math.cos(a1), 0, Math.sin(a1), lw); } // the band over the top along the roll
    for (const [i, j] of LINKS) { const A = STARS[i], B = STARS[j], na = Math.hypot(...A), nb = Math.hypot(...B); seg(A[0] / na, A[1] / na, A[2] / na, B[0] / nb, B[1] / nb, B[2] / nb, lw * .8); }
  }
  ctx.fillStyle = L.goldCore; for (const S of STARS) { const n = Math.hypot(...S), q = stonePoint(S[0] / n, S[1] / n, S[2] / n, roll, hx, hy); if (q.vis > .05) { ctx.globalAlpha = Math.min(1, Math.min(1, q.vis * 2) * (.7 + .3 * glow)); ctx.beginPath(); ctx.arc(x + q.x * r, y + q.y * r, Math.max(1, r * (.055 + .03 * Math.min(2, glow))), 0, 7); ctx.fill(); } }
  ctx.globalAlpha = 1; ctx.strokeStyle = "#2a2826"; ctx.lineWidth = Math.max(1, r * .045); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); // a crisp edge
  void still; ctx.restore();
}
export function drawAtlasMoonStd(ctx, x, y, r) {
  const L = ATLAS.look; ctx.save(); ctx.fillStyle = L.moonDark; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = L.moon; ctx.beginPath(); ctx.arc(x - r * .12, y - r * .12, r * .86, 0, 7); ctx.fill();
  ctx.fillStyle = L.moonHi; ctx.globalAlpha = .7; ctx.beginPath(); ctx.arc(x - r * .38, y - r * .38, r * .3, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = L.moonDark; for (const [u, v, w] of [[.3, .1, .2], [-.2, .35, .15], [.05, -.35, .12]]) { ctx.beginPath(); ctx.arc(x + u * r, y + v * r, r * w, 0, 7); ctx.fill(); } // craters
  ctx.restore();
}
// ---- rings as luminous bands (round 2, Tim: "a little bit wiry"): every ring (the stone's pair, her aura, the hunger's weave,
// a ring in flight) is a 3D circle seen by Standard View's camera, split into its far half (drawn before what it circles) and
// its near half (after), and drawn as a band: a soft glow (the penumbra), the icy band itself, a dark division and a bright
// lane inside it (Saturn's banding), and two glints travelling round it (the shimmer; still under reduced motion). Under it,
// a faint glow on the ground. ATLAS_VIEW.band holds the widths (tiles) and alphas. No allocation: the path is built in place.
const TAU = Math.PI * 2;
// The path of the ring of radius `R` tiles centred at screen (x, y) px, `s` px a tile, its plane tipped `tilt` rad about the
// horizontal axis at `phi`; `side` 1 its near half, -1 the far half, 0 all; from angle `a0` to `a1`.
function ringPath(ctx, x, y, s, R, tilt, phi, side, a0 = 0, a1 = TAU) {
  const V = ATLAS_VIEW.std, n = V.ringSteps, kx = Math.cos(phi), ky = Math.sin(phi), ct = Math.cos(tilt), st = Math.sin(tilt), vx = -ky * ct, vy = kx * ct, da = (a1 - a0) / n;
  let pen = false, prevOk = false, qx = 0, qy = 0; ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = a0 + i * da, c = Math.cos(a), sn = Math.sin(a), X = R * (c * kx + sn * vx), Y = R * (c * ky + sn * vy), Z = R * sn * st;
    const d = Y * V.up + Z * V.squash, ok = side === 0 || (side > 0 ? d >= 0 : d <= 0), px = x + X * s, py = y + (Y * V.squash - Z * V.up) * s;
    if (ok) { if (!pen) { if (i > 0 && !prevOk) ctx.moveTo(qx, qy), ctx.lineTo(px, py); else ctx.moveTo(px, py); pen = true; } else ctx.lineTo(px, py); }
    else if (pen) { ctx.lineTo(px, py); pen = false; } // carried one step past the turn, so the halves meet
    prevOk = ok; qx = px; qy = py;
  }
}
// One ring drawn as a band (see above). `alpha` its fade, `shine` (0..) the glints' angle, `w` a width scale.
export function drawRingBand(ctx, x, y, s, R, tilt, phi, side, alpha = 1, shine = 0, w = 1) {
  const L = ATLAS.look, B = ATLAS_VIEW.band; if (!(R > 0) || !(alpha > 0)) return;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ringPath(ctx, x, y, s, R, tilt, phi, side);
  ctx.globalAlpha = B.glowA * alpha; ctx.strokeStyle = L.ringGlow; ctx.lineWidth = Math.max(4, s * B.glow * w); ctx.stroke(); // the penumbra
  ctx.globalAlpha = B.bandA * alpha; ctx.strokeStyle = L.ring; ctx.lineWidth = Math.max(2.5, s * B.band * w); ctx.stroke(); // the band
  ringPath(ctx, x, y, s, R * (1 - B.gapAt * w), tilt, phi, side); ctx.globalAlpha = B.gapA * alpha; ctx.strokeStyle = L.ringDeep; ctx.lineWidth = Math.max(.8, s * B.gap * w); ctx.stroke(); // the division
  ringPath(ctx, x, y, s, R * (1 + B.laneAt * w), tilt, phi, side); ctx.globalAlpha = alpha; ctx.strokeStyle = L.ringCore; ctx.lineWidth = Math.max(1, s * B.lane * w); ctx.stroke(); // the bright lane
  for (let k = 0; k < 2; k++) { const a = shine + k * Math.PI; ringPath(ctx, x, y, s, R * (1 + B.laneAt * w), tilt, phi, side, a, a + B.glint); ctx.globalAlpha = .95 * alpha; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1.4, s * B.lane * 1.8 * w); ctx.stroke(); } // the glints
}
// The ground's glow under a ring of `R` tiles at floor point (x, y) px.
function ringGlow(ctx, x, y, s, R, alpha) { const L = ATLAS.look, V = ATLAS_VIEW.std; if (!(alpha > 0)) return; ctx.fillStyle = L.ringGlow; ctx.globalAlpha = .07 * alpha; ctx.beginPath(); ctx.ellipse(x, y, R * s * 1.12, R * s * V.squash * 1.12, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = .1 * alpha; ctx.beginPath(); ctx.ellipse(x, y, R * s * .8, R * s * V.squash * .8, 0, 0, TAU); ctx.fill(); }
// The stone's ring pair round its centre (x, y) px: radius `R` tiles, tipped either way (ATLAS_VIEW.std.pair), turning slowly.
export function drawAtlasRingsStd(ctx, x, y, R, s, half, alpha = 1, spin = 0, still = false) {
  const P = ATLAS_VIEW.std.pair; ctx.save();
  for (let i = 0; i < ATLAS.rings.count; i++) drawRingBand(ctx, x, y, s, R * (1 - i * ATLAS.rings.spacing), P.tilt * (i ? -1 : 1), (still ? 0 : spin * .35) + i * P.phi, half, alpha, still ? .8 + i : spin * 2.2 + i * 1.7, 1 - i * .12);
  ctx.restore();
}
// Over her head: where the stone sits (lifted, carried, the hunger's swell), as a height (tiles) above the floor point.
const overheadZ = () => ATLAS.throw.height - ATLAS.stone.radius;
const swelling = (K) => !!K?.consume?.on && !K.consume.nuked;
// Her arms up to the stone (Standard View; Close View poses her own arms): from her shoulders to its lower sides.
function drawArmsStd(ctx, x, floorY, cyS, r, s, k) {
  const V = ATLAS_VIEW.std, sy = floorY - V.shoulder * s; if (!(k > 0)) return;
  ctx.save(); ctx.lineCap = "round"; ctx.globalAlpha = k;
  for (let side = -1; side <= 1; side += 2) { const x0 = x + side * V.shoulderW * s, x1 = x + side * r * .62, y1 = cyS + r * .55, mx = (x0 + x1) / 2 + side * s * .07, my = (sy + y1) / 2;
    ctx.strokeStyle = V.sleeve; ctx.lineWidth = Math.max(3, s * .13); ctx.beginPath(); ctx.moveTo(x0, sy); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
    ctx.strokeStyle = V.skin; ctx.lineWidth = Math.max(2.4, s * .09); ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo((mx + x1) / 2, (my + y1) / 2, x1, y1); ctx.stroke(); }
  ctx.restore();
}
// The motes drawn into the stone as Titan's Hunger swells (`k` 0..1), round its centre (x, y) px.
function drawMotesStd(ctx, x, y, s, k, t, still) {
  const L = ATLAS.look, n = ATLAS_VIEW.motes; ctx.save(); ctx.fillStyle = L.goldCore;
  for (let i = 0; i < n; i++) { const f = still ? (i / n) : ((k * 1.7 + i / n) % 1), r = (1 - f) * 1.9 * s, a = i * TAU / n + (still ? 0 : t * 1.3); ctx.globalAlpha = Math.min(1, f * 2.2) * (.5 + .5 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * .6, Math.max(1, s * (.04 + .03 * f)), 0, TAU); ctx.fill(); }
  ctx.restore();
}
// The stone with its moon and rings (Standard View's y-sorted draw: renderer.ts pushes atlasStdDraws' records with the actors).
function drawStoneGroup(ctx, game, s, toPx, t) {
  const K = game.atlas, S = K?.stone, p = game.player; if (!S || !Number.isFinite(S.x)) return;
  const swell = swelling(K); if (S.mode === "gone" && !swell) return;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), St = ATLAS.stone, V = ATLAS_VIEW.std, scale = S.born > 0 ? 1 - S.born / St.born : 1;
  const over = swell || S.mode === "lift" || S.mode === "carry", sx = over && p ? cx(p) : S.x, sy = over && p ? cy(p) : S.y, z = swell ? overheadZ() : Math.max(0, Number(S.z) || 0);
  const [x, y] = toPx(sx, sy), r = St.radius * s * (over ? V.carryScale : 1), cyS = y - r * VS * .95 - z * V.up * s; // the stone's centre stands its radius (and its height) up
  const k = hungerSwell(game), glow = swell ? 1 + k : S.mode === "carry" ? .9 + (still ? 0 : .1 * Math.sin(t * 3)) : hungerSelected(game) ? (hungerFull(game) ? .75 + (still ? 0 : .25 * Math.sin(t * 5)) : atlasHunger(game) * .5) : 0;
  const rings = ringsOn(game) && K.rings.cool <= 0 && !K.consume.on, R = K.rings.r * scale, moon = moonOn(game) && K.moon.on && !swell, M = ATLAS.moon;
  const mx = x + Math.cos(K.moon.a) * M.orbit * s, my = cyS + Math.sin(K.moon.a) * M.orbit * s * Math.cos(M.tilt) * V.squash * 2.4 - Math.sin(K.moon.a) * M.orbit * Math.sin(M.tilt) * s * VS, mBehind = Math.sin(K.moon.a) < 0;
  const sh = Math.max(.25, 1 - z / 2.2); ctx.save(); ctx.globalAlpha = .3 * sh; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y + r * VS * .3, r * 1.02 * sh, r * .38 * sh, 0, 0, TAU); ctx.fill(); ctx.restore(); // its shadow on the floor, small and faint when it is high
  if (rings) { ctx.save(); ringGlow(ctx, x, y + r * VS * .3, s, R, scale); ctx.restore(); drawAtlasRingsStd(ctx, x, cyS, R, s, -1, scale, K.rings.spin, still); }
  if (moon && mBehind) drawAtlasMoonStd(ctx, mx, my, M.radius * s * scale);
  if (over && p) drawArmsStd(ctx, x, y + V.feet * s, cyS, r, s, 1);
  drawAtlasStoneStd(ctx, x, cyS, r, S.roll, S.dx, S.dy, glow, scale, still);
  if (swell) drawMotesStd(ctx, x, cyS, s, k, t, still);
  if (rings) drawAtlasRingsStd(ctx, x, cyS, R, s, 1, scale, K.rings.spin, still);
  if (moon && !mBehind) drawAtlasMoonStd(ctx, mx, my, M.radius * s * scale);
}
// Her aura ring and the hunger's weave round her (Standard View): `side` -1 the far halves (sorted before her), 1 the near.
function drawAuraStd(ctx, game, s, toPx, t, side) {
  const K = game.atlas, p = game.player; if (!K || !p || !(p.hp > 0)) return; const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), V = ATLAS_VIEW.std, A = ATLAS.aura, C = K.consume, W = ATLAS.hunger.weave;
  const [x, y] = toPx(cx(p), cy(p)), fy = y + V.feet * s; ctx.save();
  if (ringsOn(game) && !C.on) { const lift = fy - A.lift * V.up * s; if (side < 0) ringGlow(ctx, x, fy, s, A.radius, 1); drawRingBand(ctx, x, lift, s, A.radius, 0, 0, side, .7, still ? 2 : K.aura.spin * 2, .62); }
  if (C.on && C.nuked && C.weaveT > 0) { const e = W.seconds - C.weaveT, fade = Math.min(1, e / .15, C.weaveT / .25), lift = fy - V.weaveLift * V.up * s, spin = still ? 0 : e * W.spin;
    if (side < 0) ringGlow(ctx, x, fy, s, W.radius, fade);
    for (let i = 0; i < W.rings; i++) drawRingBand(ctx, x, lift, s, W.radius * (1 - .04 * i), W.tilt, spin + i * TAU / W.rings, side, fade, still ? i : e * 6 + i * 2, 1); }
  if (K.stone.mode === "carry" || swelling(K)) { const C2 = ATLAS.carry, k = swelling(K) ? hungerSwell(game) : 1; if (side < 0) { ctx.fillStyle = ATLAS.look.ice; ctx.globalAlpha = .1 + (still ? 0 : .04 * Math.sin(t * 4)); ctx.beginPath(); ctx.ellipse(x, fy, C2.radius * s, C2.radius * s * V.squash, 0, 0, TAU); ctx.fill(); ctx.fillStyle = ATLAS.look.gold; ctx.globalAlpha = .1 * k; ctx.beginPath(); ctx.ellipse(x, fy, s * .9, s * .9 * V.squash, 0, 0, TAU); ctx.fill(); } } // the carry's frost on the ground, the stone's light
  ctx.restore();
}
// Standard View's draw records (renderer.ts: pushed into the y-sorted actors), made once and refilled: the stone group, and her
// aura (and weave) halves either side of her. Pushes what there is to draw into `draws`.
export function atlasStdDraws(game, ctx, s, now, draws) {
  const K = game?.atlas, p = game?.player; if (!K || !p || !atlasWorn(game.save)) return 0; let n = 0;
  const A = atlasStdDraw(game, ctx, s, now); if (A) { draws.push(A); n++; }
  const D = (K.stdAura ||= { back: { x: 0, y: 0, lift: 0, fn: null }, front: { x: 0, y: 0, lift: 0, fn: null }, ctx: null, s: 1, t: 0 });
  D.ctx = ctx; D.s = s; D.t = (Number(now) || 0) / 1000;
  const any = (ringsOn(game) && !K.consume.on) || (K.consume.on && K.consume.nuked && K.consume.weaveT > 0) || K.stone.mode === "carry" || swelling(K); if (!any) return n;
  const toPx = D.toPx ||= (px, py) => [px * D.s, py * D.s];
  D.back.x = D.front.x = p.x; D.back.y = p.y - ATLAS_VIEW.std.sort; D.front.y = p.y + ATLAS_VIEW.std.sort;
  D.back.fn ||= () => drawAuraStd(D.ctx, game, D.s, toPx, D.t, -1); D.front.fn ||= () => drawAuraStd(D.ctx, game, D.s, toPx, D.t, 1);
  draws.push(D.back, D.front); return n + 2;
}
export function atlasStdDraw(game, ctx, s, now) {
  const K = game?.atlas, S = K?.stone; if (!K || !S || (S.mode === "gone" && !swelling(K)) || !Number.isFinite(S.x) || !atlasWorn(game.save)) return null;
  const D = (K.std ||= { x: 0, y: 0, lift: 0, ctx: null, s: 1, t: 0, fn: null }), p = game.player, over = swelling(K) || S.mode === "lift" || S.mode === "carry";
  D.x = (over && p ? p.x : S.x - .5); D.y = over && p ? p.y + ATLAS_VIEW.std.sort * .6 : S.y - .45 + .2; D.ctx = ctx; D.s = s; D.t = (Number(now) || 0) / 1000;
  D.fn ||= () => drawStoneGroup(D.ctx, game, D.s, (px, py) => [px * D.s, py * D.s], D.t);
  return D;
}
// The hunger round her feet (Titan's Hunger selected): an arc of gold segments filling as it grows, bright and pulsing when full.
function drawHunger(ctx, game, x, y, s, t, still) {
  const L = ATLAS.look, k = atlasHunger(game), full = hungerFull(game), N = 16, A = ATLAS_VIEW.hungerArc;
  ctx.save(); ctx.lineCap = "round";
  for (let i = 0; i < N; i++) { const a0 = Math.PI / 2 + A - (i + .12) * 2 * A / N, a1 = Math.PI / 2 + A - (i + .88) * 2 * A / N, lit = (i + 1) / N <= k + 1e-9;
    ctx.globalAlpha = lit ? (full && !still ? .75 + .25 * Math.sin(t * 6 + i * .4) : .9) : .45; ctx.strokeStyle = lit ? L.hunger : L.hungerOff; ctx.lineWidth = Math.max(2, s * (lit ? .07 : .05));
    ctx.beginPath(); ctx.ellipse(x, y, s * .62, s * .26, 0, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke(); }
  ctx.restore();
}
// The shards, flying rings, meteors, flashes and the hunger (Standard View; Close View's floor through the same pass, `floor` set:
// the stone, its moon and rings, the shards, rings and meteors lifted off the floor as models, liftedView, the floor keeping their
// shadows). One pass over the fixed pools; no allocation. Reduced motion and safe mode hold the pulsing and the spin still.
const PT = { x: 0, y: 0 };
const STONE_KINDS = ["atlasStone0", "atlasStone1", "atlasStone2", "atlasStone3"], STONE_LIT = ["atlasStoneLit0", "atlasStoneLit1", "atlasStoneLit2", "atlasStoneLit3"];
export function drawAtlasEffects(ctx, game, toScreen, s, t, floor = null) {
  const K = game.atlas; if (!K) return; const L = ATLAS.look, V = ATLAS_VIEW.close, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), p = game.player, up = floor ? 0 : 1, worn = atlasWorn(game.save);
  ctx.save(); try {
    const S = K.stone;
    if (floor && worn && Number.isFinite(S.x) && (S.mode !== "gone" || swelling(K))) { // Close View: the stone itself, lifted as a model with its moon and rings
      // Close View's hero stands at her support point (y + `heroY`) and is about `overheadZ` / .7 tall: overhead, the stone rides
      // over her raised hands there, drawn in to `carryScale` (the camera sits behind her), and grows back to full size as it falls.
      const swell = swelling(K), over = swell || S.mode === "lift" || S.mode === "carry", sx = over && p ? cx(p) : S.x, sy = over && p ? p.y + V.heroY : S.y, T = ATLAS.throw, a = Number(S.air);
      const fall = !over && a >= 0 && a < T.air ? 1 - a / T.air : 0, z = over ? V.overheadZ * (swell ? 1 : stoneHeight(S) / overheadZ()) : Math.max(0, Number(S.z) || 0) * V.overheadZ / overheadZ();
      PT.x = sx; PT.y = sy; const [x, y] = toScreen(PT), St = ATLAS.stone, born = S.born > 0 ? 1 - S.born / St.born : 1, scale = born * (over ? V.carryScale : 1 - (1 - V.carryScale) * fall), frame = ((Math.floor((((S.roll % TAU) + TAU) % TAU) / V.frameRad) % V.frames) + V.frames) % V.frames;
      const sh = Math.max(.25, 1 - z / 2.2); ctx.globalAlpha = .32 * sh; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, St.radius * s * 1.05 * sh, St.radius * s * .5 * sh, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; // its shadow on the floor
      const bright = swell || S.mode === "carry"; if (bright) { const k = swell ? .6 + .4 * hungerSwell(game) : .55; ctx.fillStyle = swell ? L.goldCore : L.gold; ctx.globalAlpha = .16 * k; ctx.beginPath(); ctx.ellipse(x, y, s * 2.2, s * 1.4, 0, 0, 7); ctx.fill(); ctx.globalAlpha = .22 * k; ctx.beginPath(); ctx.ellipse(x, y, s * 1.1, s * .7, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } // its light on the floor (a lantern; close-view.ts widens the torch)
      const lifted = liftedView(floor, S, (bright ? STONE_LIT : STONE_KINDS)[frame], sx, sy, z, Math.atan2(S.dy, S.dx), scale, 1, t);
      if (!lifted) drawAtlasStoneStd(ctx, x, y - St.radius * s * .5, St.radius * s, S.roll, S.dx, S.dy, bright ? 1.2 : 0, scale, still);
      const k = scale / born; // overhead and falling, the moon's orbit and the rings are drawn in with the stone
      if (moonOn(game) && K.moon.on && !swell) liftedView(floor, K.moon, "atlasMoon", sx + (K.moon.x - S.x) * k, sy + (K.moon.y - S.y) * k, z + (K.moon.z - (Number(S.z) || 0) - ATLAS.moon.radius) * k, K.moon.a, born * k, 1, t);
      if (ringsOn(game) && K.rings.cool <= 0 && !K.consume.on) { if (!over) ringGlow(ctx, x, y, s, K.rings.r * born, 1.4); const rz = z + St.radius * scale * V.ringLift, ry = still ? 0 : K.rings.spin * .3, rs = K.rings.r * born * k; liftedView(floor, K.rings, "atlasRings", sx, sy, rz, ry, rs, 1, t); if (K.ringsB) liftedView(floor, K.ringsB, "atlasRingsB", sx, sy, rz, ry, rs, 1, t); }
    }
    if (worn && p && Number.isFinite(S.x) && rehitReady(game)) { // ATLAS.rehit.near: a press now would strike it: a thin gold ring round the stone on the floor (both views; still under reduced motion)
      PT.x = S.x; PT.y = S.y; const [x, y] = toScreen(PT), N = ATLAS.rehit.near, R = (ATLAS.stone.radius + N.out) * s, k = still ? 1 : .8 + .2 * Math.sin(t * 9);
      ctx.globalAlpha = N.alpha * k; ctx.strokeStyle = L.goldCore; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha = N.alpha * .5 * k; ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(3, s * .12); ctx.beginPath(); ctx.ellipse(x, y, R * 1.06, R * 1.06 * .62, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (floor && worn && p && p.hp > 0) { // her aura ring, the hunger's weave and the carry's frost round her
      PT.x = cx(p); PT.y = cy(p); const [x, y] = toScreen(PT), A = ATLAS.aura, C = K.consume, W = ATLAS.hunger.weave;
      if (ringsOn(game) && !C.on) { ringGlow(ctx, x, y, s, A.radius, 1.3); liftedView(floor, K.aura, "atlasAura", PT.x, PT.y, A.lift * V.auraLift, still ? 0 : K.aura.spin * .5, A.radius, 1, t); }
      if (C.on && C.nuked && C.weaveT > 0) { const e = W.seconds - C.weaveT, fade = Math.max(0, Math.min(1, e / .15, C.weaveT / .25)), spin = still ? 0 : e * W.spin; ringGlow(ctx, x, y, s, W.radius, 1.5 * fade);
        for (let i = 0; i < W.rings; i++) liftedView(floor, K.weave[i], "atlasWeave", PT.x, PT.y, V.weaveLift, spin + i * TAU / W.rings, W.radius * (1 - .04 * i) * (.55 + .45 * fade), 1, t); } // solid (a faded model dithers): it opens out from her and closes in
      if (K.stone.mode === "carry") { ctx.fillStyle = L.ice; ctx.globalAlpha = .12 + (still ? 0 : .04 * Math.sin(t * 4)); ctx.beginPath(); ctx.ellipse(x, y, ATLAS.carry.radius * s, ATLAS.carry.radius * s * .62, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    }
    for (const f of K.flashes) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, e = 1 - k;
      if (f.kind === "nuke") { const R = f.r * s * (still ? 1 : .35 + .75 * Math.sqrt(e));
        if (floor) liftedView(floor, f, "skyShock", f.x, f.y, 0, f.x * 2, f.r * (.3 + .8 * Math.sqrt(e)), 1, t);
        ctx.globalAlpha = .4 * k; ctx.fillStyle = L.nuke; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = .9 * k; ctx.strokeStyle = L.nukeCore; ctx.lineWidth = Math.max(3, s * .16 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + .13, r0 = R * .2, r1 = R * (i % 2 ? .7 : 1.05); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .62); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * .62); } ctx.stroke(); // star-lines thrown out
        if (e < .25) { ctx.globalAlpha = 1 - e * 4; ctx.fillStyle = L.nukeCore; ctx.beginPath(); ctx.arc(x, y - s * .5 * up, f.r * s * .45, 0, 7); ctx.fill(); } // the white-gold flash at its heart
        continue; }
      if (f.kind === "perfect") { // the strike's impact: a white-gold shockwave ring thrown out from the stone and star sparks (still: one calm ring)
        const R = f.r * s * (still ? .8 : .3 + .9 * Math.sqrt(e)), lift = s * ATLAS.stone.radius * .6 * up; ctx.globalAlpha = .9 * k; ctx.strokeStyle = L.goldCore; ctx.lineWidth = Math.max(2, s * .12 * k); ctx.beginPath(); ctx.ellipse(x, y - lift, R, R * .62, 0, 0, 7); ctx.stroke();
        ctx.globalAlpha = .55 * k; ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.ellipse(x, y - lift, R * .7, R * .7 * .62, 0, 0, 7); ctx.stroke();
        if (!still) { ctx.fillStyle = L.goldCore; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .4, d = R * (1.05 + .25 * e); ctx.globalAlpha = k; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y - lift + Math.sin(a) * d * .62, Math.max(1, s * .05), 0, 7); ctx.fill(); } }
        if (e < .3) { ctx.globalAlpha = (1 - e / .3) * .8; ctx.fillStyle = L.goldCore; ctx.beginPath(); ctx.arc(x, y - lift, f.r * s * .35, 0, 7); ctx.fill(); }
        if (floor) liftedView(floor, f, "skyShock", f.x, f.y, ATLAS.stone.radius * .6, f.x, f.r * (still ? .8 : .3 + .9 * Math.sqrt(e)), 1, t);
        continue; }
      if (f.kind === "clack" || f.kind === "wrist") { // the re-hit's clack (ATLAS.rehit.ring): a white flash at the point of impact, a hard ring and
        // short spikes thrown out; Supple Wrist's perfect hit (ATLAS.wrist.cue) the same in gold, wider, with a second ring. Still: one calm ring.
        const gold = f.kind === "wrist", lift = s * ATLAS.stone.radius * .6 * up, R = f.r * s * (still ? .85 : .25 + .85 * Math.sqrt(e));
        if (e < .35) { ctx.globalAlpha = (1 - e / .35) * .95; ctx.fillStyle = gold ? L.goldCore : "#ffffff"; ctx.beginPath(); ctx.arc(x, y - lift, f.r * s * (gold ? .5 : .34), 0, 7); ctx.fill(); }
        ctx.globalAlpha = .95 * k; ctx.strokeStyle = gold ? L.gold : L.goldCore; ctx.lineWidth = Math.max(2, s * (gold ? .15 : .1) * k); ctx.beginPath(); ctx.ellipse(x, y - lift, R, R * .62, 0, 0, 7); ctx.stroke();
        if (gold) { ctx.globalAlpha = .6 * k; ctx.strokeStyle = L.nukeCore; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.ellipse(x, y - lift, R * .62, R * .62 * .62, 0, 0, 7); ctx.stroke(); }
        if (!still) { ctx.strokeStyle = gold ? L.goldCore : "#ffffff"; ctx.lineWidth = Math.max(1.2, s * .05); ctx.lineCap = "round"; ctx.globalAlpha = k; ctx.beginPath(); const n = gold ? 10 : 8;
          for (let i = 0; i < n; i++) { const a = i * TAU / n + .2, r0 = R * .55, r1 = R * (i % 2 ? .95 : 1.25); ctx.moveTo(x + Math.cos(a) * r0, y - lift + Math.sin(a) * r0 * .62); ctx.lineTo(x + Math.cos(a) * r1, y - lift + Math.sin(a) * r1 * .62); } ctx.stroke(); }
        if (floor) liftedView(floor, f, "skyShock", f.x, f.y, ATLAS.stone.radius * .6, f.x, f.r * (still ? .85 : .25 + .85 * Math.sqrt(e)), 1, t);
        continue; }
      if (f.kind === "pulse" || f.kind === "red") { // Supple Wrist round her: her ring's icy pulse (brighter with the streak), the perfect hit's red burst
        const red = f.kind === "red", R = f.r * s * (still ? 1 : .45 + .6 * Math.sqrt(e)), heat = red ? 1 : Math.min(1, .45 + .55 * (streakScale(K.streak) - 1) / Math.max(1e-6, ATLAS.wrist.streak.max - 1));
        ctx.globalAlpha = (red ? .4 : .18 * heat) * k; ctx.fillStyle = red ? L.red : L.ice; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = .9 * k; ctx.strokeStyle = red ? L.red : L.ringCore; ctx.lineWidth = Math.max(2, s * (red ? .16 : .06 + .06 * heat) * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
        if (red) { ctx.globalAlpha = .7 * k; ctx.strokeStyle = L.redCore; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.ellipse(x, y, R * .66, R * .66 * .62, 0, 0, 7); ctx.stroke(); if (e < .3) { ctx.globalAlpha = (1 - e / .3) * .7; ctx.fillStyle = L.redCore; ctx.beginPath(); ctx.arc(x, y - s * .4 * up, f.r * s * .25, 0, 7); ctx.fill(); }
          if (floor) liftedView(floor, f, "skyShock", f.x, f.y, 0, f.x, f.r * (still ? 1 : .45 + .6 * Math.sqrt(e)), 1, t); }
        continue; }
      if (f.kind === "jostle") { // Supple Wrist: the moon and rings knocked about: an icy ripple on the floor where they struck
        const R = f.r * s * (still ? 1 : .6 + .45 * e); ctx.globalAlpha = .35 * k; ctx.strokeStyle = L.ring; ctx.lineWidth = Math.max(1.5, s * .07); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = .12 * k; ctx.fillStyle = L.ice; ctx.fill(); continue; }
      if (f.kind === "dust" || f.kind === "lift") { // the landing, the bounce, a stone lifted off the floor or set down: puffs of dust
        ctx.fillStyle = L.dust; for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + .3, d = f.r * s * (.55 + (still ? .4 : .9) * e), w = s * (.1 + .12 * e) * (i % 2 ? .8 : 1.1); ctx.globalAlpha = .5 * k; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * d - f.dx * s * .3 * e, y + Math.sin(a) * d * .45 - s * .12 * e * up, w, w * .6, 0, 0, 7); ctx.fill(); }
        continue; }
      if (f.kind === "push" || f.kind === "throw") { // the push's impulse (a pale shock ring off her palm) and the throw's rush: streaks along its way
        const lift = s * ATLAS.stone.radius * .6 * up, R = f.r * s * (still ? .7 : .35 + .6 * e); ctx.lineCap = "round";
        if (f.kind === "push") { ctx.globalAlpha = .8 * k; ctx.strokeStyle = L.ringCore; ctx.lineWidth = Math.max(1.5, s * .08 * k); ctx.beginPath(); ctx.ellipse(x, y - lift, R, R * .62, 0, 0, 7); ctx.stroke(); }
        ctx.strokeStyle = f.kind === "push" ? L.ring : L.graniteHi; ctx.lineWidth = Math.max(1.2, s * .05); for (let i = -1; i <= 1; i++) { const ox = -f.dy * i * s * .28, oy = f.dx * i * s * .28 * .62, a0 = .2 + .5 * e, a1 = a0 + .55 * k; ctx.globalAlpha = .7 * k; ctx.beginPath(); ctx.moveTo(x + ox - f.dx * s * a0, y - lift + oy - f.dy * s * a0 * .62); ctx.lineTo(x + ox - f.dx * s * a1, y - lift + oy - f.dy * s * a1 * .62); ctx.stroke(); }
        continue; }
      const col = f.kind === "moon" || f.kind === "shard" || f.kind === "meteor" ? L.moonHi : f.kind === "ring" ? L.ring : L.gold, R = f.r * s * (still ? 1 : .5 + .6 * e);
      ctx.globalAlpha = .45 * k; ctx.fillStyle = f.kind === "ring" ? L.ice : f.kind === "remat" || f.kind === "absorb" ? L.gold : f.kind === "meteor" ? "#ffb35a" : L.moon; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = k; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * .06 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
      if (f.kind === "remat" || f.kind === "absorb") { ctx.fillStyle = L.goldCore; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * (still ? 0 : 2), d = f.kind === "remat" ? R * (1.4 - e) : R * (.4 + e); ctx.globalAlpha = k; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .62 - s * .4 * up, Math.max(1, s * .05), 0, 7); ctx.fill(); } } }
    for (const q of K.shards) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), a = Math.atan2(q.dy, q.dx);
      if (liftedView(floor, q, "atlasShard", q.x, q.y, V.shardLift, a, 1, 1, t)) { ctx.globalAlpha = .25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .14, s * .05, 0, 0, 7); ctx.fill(); continue; }
      const lift = s * .45 * up, len = s * .7; ctx.globalAlpha = .35; ctx.strokeStyle = L.ringGlow; ctx.lineWidth = Math.max(3, s * .12); ctx.beginPath(); ctx.moveTo(x - q.dx * len, y - q.dy * len - lift); ctx.lineTo(x, y - lift); ctx.stroke();
      ctx.globalAlpha = .9; ctx.strokeStyle = L.moonHi; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke();
      ctx.save(); ctx.translate(x, y - lift); ctx.rotate(a); ctx.globalAlpha = 1; ctx.fillStyle = L.moon; ctx.beginPath(); ctx.moveTo(s * .16, 0); ctx.lineTo(0, s * .09); ctx.lineTo(-s * .12, s * .02); ctx.lineTo(-s * .05, -s * .08); ctx.closePath(); ctx.fill(); ctx.strokeStyle = L.moonDark; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); }
    for (const q of K.flying) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), F = ATLAS_VIEW.fly, fk = q.fade > 0 ? q.fade / ATLAS.volley.fade : 1, R = Math.max(.1, Number(q.r) || ATLAS.volley.grow.rest);
      ringGlow(ctx, x, y, s, R, F.glow * fk); // its frost light on the floor, fading as it dissipates
      if (floor) { // Close View: a solid lit band (never alpha: a faded model dithers); dissipating, it thins through the fade models and sinks
        const stage = fk >= 1 ? 0 : Math.min(F.thin.length - 1, Math.floor((1 - fk) * F.thin.length));
        if (liftedView(floor, q, F.thin[stage], q.x, q.y, F.closeLift * (.4 + .6 * fk), still ? 0 : q.spin * .2, R, 1, t)) continue; }
      const lift = s * F.lift * up; ctx.globalAlpha = .3 * fk; ctx.strokeStyle = L.ringGlow; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.moveTo(x - q.dx * s * .9, y - q.dy * s * .9 - lift); ctx.lineTo(x, y - lift); ctx.stroke(); // its trail of frost
      drawRingBand(ctx, x, y - lift, s, R, F.tilt, Math.atan2(q.dy, q.dx) + Math.PI / 2, 0, fk, still ? 1 : q.spin, F.width * (.4 + .6 * fk)); }
    for (const q of K.meteors) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), M = ATLAS.hunger.meteors, k = Math.max(0, q.fall / M.fall), h = V.meteorHeight * k;
      ctx.globalAlpha = .25 + .4 * (1 - k); ctx.strokeStyle = "#ffb35a"; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(x, y, M.radius * s * (.4 + .6 * (1 - k)), M.radius * s * .62 * (.4 + .6 * (1 - k)), 0, 0, 7); ctx.stroke(); // where it lands
      if (liftedView(floor, q, "atlasMeteor", q.x, q.y, h, 0, 1, 1, t)) continue;
      const hx = x + s * .6 * h * .5, hy = y - s * h * up - s * .2; ctx.globalAlpha = .5; ctx.strokeStyle = "#ffb35a"; ctx.lineWidth = Math.max(3, s * .14); ctx.beginPath(); ctx.moveTo(hx + s * .7, hy - s * 1.1); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.globalAlpha = .95; ctx.strokeStyle = L.goldCore; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke(); drawAtlasMoonStd(ctx, hx, hy, s * .12); }
    { const n = p && p.hp > 0 && worn ? streakShown(game) : 0; if (n) { // Supple Wrist's streak: her ring burns brighter with it, and the count by her
      PT.x = cx(p); PT.y = cy(p); const [x, y] = toScreen(PT), heat = Math.min(1, (streakScale(n) - 1) / Math.max(1e-6, ATLAS.wrist.streak.max - 1)), R = ATLAS.aura.radius * s, k = Math.min(1, K.streakT / .4) * (still ? 1 : .85 + .15 * Math.sin(t * 8));
      ctx.globalAlpha = (.25 + .45 * heat) * k; ctx.strokeStyle = heat >= 1 ? L.red : L.ringCore; ctx.lineWidth = Math.max(2, s * (.05 + .07 * heat)); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha = k; ctx.font = `bold ${Math.round(Math.max(11, s * (.42 + .12 * heat)))}px sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = Math.max(2, s * .08); ctx.strokeStyle = "#1a1410"; ctx.fillStyle = heat >= 1 ? L.redCore : L.goldCore;
      const ty = y - s * (floor ? 1.9 : 1.6); ctx.strokeText(`×${n}`, x + s * .75, ty); ctx.fillText(`×${n}`, x + s * .75, ty); ctx.globalAlpha = 1; } }
    if (p && p.hp > 0 && worn && hungerSelected(game)) { PT.x = p.x + .5; PT.y = p.y + .82; const [x, y] = toScreen(PT); drawHunger(ctx, game, x, y, s, t, still); }
  } finally { ctx.restore(); }
}
// The find in the world: a squat plinth of old stone with the Atlas Stone on it, its star-lines glinting; taken, the plinth alone.
export function drawTitanPlinth(ctx, o, s, now = 0) {
  const L = ATLAS.look, cxp = (o.x + .5) * s, cyp = (o.y + .7) * s, taken = o.state === "opened", pulse = taken ? 0 : .5 + .5 * Math.sin(now / 600 + o.x);
  ctx.save(); ctx.translate(cxp, cyp); ctx.scale(ATLAS_FIND.drawn, ATLAS_FIND.drawn); ctx.translate(-cxp, -cyp);
  ctx.fillStyle = "#3d3a36"; ctx.fillRect(cxp - s * .42, cyp - s * .22, s * .84, s * .24); ctx.fillStyle = "#5e5a54"; ctx.fillRect(cxp - s * .42, cyp - s * .3, s * .84, s * .1); // the plinth
  ctx.strokeStyle = L.goldDim; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(cxp - s * .3, cyp - s * .1); ctx.lineTo(cxp + s * .3, cyp - s * .1); ctx.stroke();
  if (!taken) { ctx.globalAlpha = .12 + .12 * pulse; ctx.fillStyle = L.gold; ctx.beginPath(); ctx.arc(cxp, cyp - s * .62, s * .55, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    drawAtlasStoneStd(ctx, cxp, cyp - s * .62, s * .34, .5, .7, .7, .3 + .5 * pulse, 1, false); }
  ctx.restore();
}
registerTierFind("atlasStone", ATLAS_FIND); // (2026-12-21) a treasure annex may keep this tier's find (sky-hammer.ts registerTierFind)
