// The lemurs (Tim, 2026-12-16): a playful pack creature that comes as a troupe of three to five. They bounce and hop about, they are
// silly, and their blows still hurt. What makes them a pack is LIMB TRANSFER: one lemur pops off its arms or its legs and tosses them to
// another, who wears them (four arms for a fruit volley and a heavier slap, four legs for speed and a long bounding pounce) while the
// donor flops or hops about comically until they come back. Killing the one wearing them drops them, and they hop home. They run to
// trees for berries and throw them, run to water for a mouthful and spray you back (a push, no harm), throw leaves in the morning by
// the trees, throw snowballs on snow and roll a big one down a slope at you. Up in a great tree or on a skyway they swarm you, or
// sometimes (chosen per ascent, by hash) they climb up and just hang out with you. Some hide up in trees and drop on you. They do not
// always hunt you to the end: a troupe loses interest and goes off to play.
//
// This module is the data (every number), the save record, the spawner, the power and the Echo's numbers. Pure: it imports random.ts
// and croc-burrow.ts (the world's ground classes) only. The runtime (every move, the troupe board, limbs, climbing, pools) is
// lemur-moves.ts; the pose rig both views read is lemur-rig.ts; the Standard View lemur-render.ts; the Close View
// close-view-beast-lemur.ts; the game's hooks and the Echo lemur-hooks.ts. Original design: a ring-tailed, big-eyed, grey-brown
// stylised lemur; nothing borrowed from any film or cartoon.
import { hashSeed } from "./random.ts";
import { crocGround } from "./croc-burrow.ts";

export const LEMUR_KIND = "lemur";
export const isLemur = (e) => e?.kind === LEMUR_KIND;
export const TROUPE_NAME = "a lemur troupe";

// ---------------------------------------------------------------- the looks (each troupe member varies a little: look, size, tail rings)
// Fur (back), fur light (flanks), fur dark (limb ends), belly (cream), mask (the dark face), the eye's amber, the tail's light and dark
// rings. `frost`: the snow troupes' paler coat.
export const LEMUR_LOOKS = Object.freeze([
  Object.freeze({ name: "ash", fur: "#8f8a84", furLight: "#b3ada6", furDark: "#5e5a56", belly: "#ece4d6", mask: "#2b2725", eye: "#ffae2a", ringLight: "#f2eee8", ringDark: "#24201f", nose: "#151313" }),
  Object.freeze({ name: "smoke", fur: "#7c7f86", furLight: "#a7aab0", furDark: "#4f525a", belly: "#e6e2da", mask: "#22232a", eye: "#ffc23a", ringLight: "#eeeeea", ringDark: "#1d1e24", nose: "#121216" }),
  Object.freeze({ name: "umber", fur: "#8e7563", furLight: "#b39a86", furDark: "#5c4638", belly: "#efe0c8", mask: "#2e221c", eye: "#ff9a1e", ringLight: "#f4ead8", ringDark: "#2a1d17", nose: "#181210" }),
  Object.freeze({ name: "frost", fur: "#b9bcc2", furLight: "#dcdee2", furDark: "#80848c", belly: "#f8f8f6", mask: "#3a3c44", eye: "#ffcc4a", ringLight: "#ffffff", ringDark: "#3a3d46", nose: "#1a1b20" }),
]);
export const FROST_LOOK = 3;
// A member's variation: its look (by hash among the first three; a snow troupe wears frost), size `size` [lo, hi] × the kind's scale,
// tail rings `rings` [lo, hi].
export const LEMUR_VARY = Object.freeze({ size: Object.freeze([.92, 1.08]), rings: Object.freeze([6, 8]) });

// ---------------------------------------------------------------- the power (an ordinary pack creature at its ring)
// Its health and blow are the pack entry's stats ([hp, damage, range]; monster-pack.ts MONSTER_PACK.lemur), taken through the
// ordinary regional scaling every ordinary creature takes (game.ts regionalScale, ordinaryThreat): a strong build tears through a
// troupe, a level build takes a few hits each. Its blows are shares of its damage (LEMUR_ATTACKS); none of them alone is a third of a
// par build's health. Measured against the Rift Lynx and the Veil Spinner (tests/lemurs.test.ts, the power table).
export const LEMUR_POWER = Object.freeze({ stats: Object.freeze([24, 7, 0]), scale: .9, speed: 1.12, staggerResistance: 0, attackGap: .55 });

// ---------------------------------------------------------------- every other number
export const LEMUR = Object.freeze({
  version: 1,
  turn: 7, // radians a second it turns between moves
  radius: .3,
  // The hop (presentation and pace): a lemur moving bounds in hops `gait` hops a tile, each `hop` tiles high.
  gait: 1.6, hop: .22,
  // The troupe (lemur-moves.ts troupeFrame): kept apart `apart` tiles; a scan of the area's creatures every `scan` s; at most
  // `maxWindups` of a troupe winding up a blow at once; `sight` tiles: a member this near her (or hurt) wakes the whole troupe.
  troupe: Object.freeze({ apart: 1.2, push: 1.6, scan: .5, maxWindups: 2, sight: 6.5, size: Object.freeze([3, 5]), nearSize: Object.freeze([3, 4]), nearDepth: 8 }),
  // Moods (Tim, 2026-12-17: "you just don't know what they're gonna do"): each time a troupe notices her it rolls one, hashed from its id
  // and that encounter's count (no tell; every move keeps its own telegraph). `weights` in 100: rowdy (it hunts her: the fight),
  // friendly (it hangs out with her on any ground: sits near her, grooms, chatters, follows her a little, at most `follow` tiles from
  // home, until one of it is hurt), skittish (it scatters: a moment of pranks, `parting` [lo, hi] s of throws only, then it runs `flee`
  // tiles off from her and comes home after `away` [lo, hi] s), brawly (it picks a fight with an ordinary creature within `brawl.range`
  // tiles of its home instead of her: no such creature, and it rolls again among the others), fickle (it starts as one of the others
  // and flips to another after `flip` [lo, hi] s). A blow on any of them makes it rowdy. A friendly mood lasts `friendFor` [lo, hi] s,
  // then plays at home and, noticing her again, is friendly again (it stays friendly until hurt). A lone lemur is always rowdy.
  // `prank`: the throws' spacing while pranking.
  temper: Object.freeze({ weights: Object.freeze({ rowdy: 45, friendly: 15, skittish: 15, brawly: 15, fickle: 10 }), flip: Object.freeze([6, 15]),
    friendFor: Object.freeze([25, 45]), follow: 7, parting: Object.freeze([1.5, 3]), flee: 7, away: Object.freeze([10, 18]), prank: Object.freeze([5, 8]) }),
  // A world beast or a boss near (Tim, 2026-12-17: "they can join the fight or they can fight you or they can run away"): within
  // `range` tiles of its home, each new one the troupe meets rolls (hashed from the troupe, the beast and the meeting) one of `weights`
  // in 100: join (it fights her beside the beast, its own moves and their marks), fight (it harries the beast: cuffs, `share` of a
  // lemur's blow each, `every` s apart, never past `cap` of the beast's health in all from one troupe, never below `floor` of it, never
  // the blow that fells it; for `last` [lo, hi] s), flee (it scatters `flee` tiles off from the beast and keeps away while it is near;
  // home again `away` [lo, hi] s after it goes), or ignore (as it was). A beast gone (fallen, or `range` × 1.5 off) ends it. A blow of
  // hers makes it rowdy.
  bossMoods: Object.freeze({ weights: Object.freeze({ join: 35, fight: 25, flee: 30, ignore: 10 }), range: 10, share: .5, every: 1.4, cap: .05, floor: .1, last: Object.freeze([15, 25]), flee: 9 }),
  // The brawl: its fighters bound to the creature and cuff it, `reach` tiles, one blow every `every` s each, `share` of a lemur's
  // blow (as a skirmish's blows: game.ts gives her nothing for its fall); for `last` [lo, hi] s at most, or until it falls. Only an
  // ordinary creature (lemur-moves.ts brawlOk: no boss, world beast, guardian, elite, keep, quest or skirmish creature, no person) of
  // health at most `hpCap` × the lemur's.
  brawl: Object.freeze({ range: 9, reach: 1.1, every: 1.2, share: .5, last: Object.freeze([10, 16]), hpCap: 4 }),
  // Interest (Tim: "they probably won't always hunt you to a completion"): engaged, a troupe fights `fight` [lo, hi] s (rowdy; playful
  // after provocation `provoked`); when it is spent and none of them has been hurt for `calm` s, it loses interest and goes to play
  // for `play` [lo, hi] s near its home, then looks again (a rowdy troupe re-engages if she is within `rejoin` tiles; a playful one only
  // if hurt). Any blow on one of them renews the fight at once.
  interest: Object.freeze({ fight: Object.freeze([26, 40]), provoked: Object.freeze([18, 28]), calm: 6, play: Object.freeze([12, 20]), rejoin: 5 }),
  // Play (lost interest, or a playful troupe unprovoked): each member picks a game every `every` [lo, hi] s: chase (a mate, `chase`
  // tiles a second × its pace), sit (sit up, tail curled), groom (beside a mate), sunbathe (arms out, mornings), within `range` of home.
  play: Object.freeze({ every: Object.freeze([2.5, 4.5]), chase: 1.25, range: 4, wander: .55 }),
  // LIMB TRANSFER (the troupe board plans it): with at least `min` fighting, every `every` [lo, hi] s (the first after `first` s of
  // fighting) a donor and a receiver are chosen (the receiver: one with fruit, or far from her, takes arms or legs; the donor: the
  // free mate nearest it within `reach` tiles (one at least `apart` tiles away first, so the toss's arc reads), in sight). The donor pops its pair off over `windup` s (its tell: it pulls them off with
  // a wiggle; a dotted arc is marked to the receiver), tosses them over `flight` s (they spin through the air), the receiver catches
  // them over `catch` s (arms up). A blow on the receiver while they are in the air or being caught fumbles them: they drop where it
  // stands and hop home over `hop` s. Worn for `hold` [lo, hi] s, then tossed back (`flight` s). Killing the one wearing them drops
  // them; they hop home (`hop` s) to their owner if it lives, else they fade. (Tim, 2026-12-16, round 2: no flop and no penalty for the
  // donor: it hands them over and stays on its feet. Limbs in the air are projectiles: LEMUR.throw.)
  transfer: Object.freeze({ min: 2, every: Object.freeze([8, 12]), first: 5, reach: 6, apart: 1.4, windup: .65, flight: .55, catch: .3, hop: 1.4, hold: Object.freeze([7, 10]), far: 4.2 }),
  // Wearing four legs: `speed` × its pace, the pounce reaching `pounce` tiles and striking `pounceMul` ×. Four arms: the fruit volley
  // throws `volley` (two arms: `pair`) and the slap strikes `slapMul` × in a wider `slapArc`. Missing its legs: it scoots at `short` ×
  // its pace (it bounces upright on its haunches, no flop) and cannot pounce; missing its arms: it hops (`hopOnly` × pace) and cannot
  // slap or throw.
  limbs: Object.freeze({ speed: 1.55, pounce: 7, pounceMul: 1.3, volley: 4, pair: 2, slapMul: 1.45, slapArc: 150, short: .8, hopOnly: .85, band: Object.freeze([2.2, 4.8]) }),
  // Limbs in the air are projectiles (Tim, round 2): tossed to a mate, tossed back home, or thrown AT her (Limb Throw), a pair that crosses
  // her strikes once a flight for lemurLimbThrow's damage (`r`: their reach). Limb Throw: the target where she stands at the wind-up's
  // start (`lead` s of her motion ahead, at most `leadMax` tiles, at most `reach` tiles away); out over `flight` s, `arc` tiles high, then
  // home over `back` s (homing on its owner), where they snap back on. The pair it throws: its legs (flung with its arms) or its arms
  // (shrugged off), hashed per throw.
  throw: Object.freeze({ flight: .5, back: .55, reach: 6.5, lead: .3, leadMax: 1, r: .34, arc: .9, lane: .3 }),
  // Puppet Burst (Tim, round 2: "break apart into a bunch of different pieces like puppets... a series of explosions"): a lemur puffs up
  // and wobbles (`windup` s, the ring `pop` tiles round it marked), then flies apart: a pop on the ring (`popShare` of its damage) and
  // its seven pieces (head, torso, arms, legs, tail) fly out `out` [lo, hi] tiles over `outT` s, one straight at her and the rest round
  // it, hang `hold` s, then arc back over `backT` s and reform where it stood. Every piece is a projectile out and back (`pieceShare`
  // each, `hitR` reach, once each way). Flying out and hanging it cannot be struck (untargetable); once its pieces turn for home it
  // can, at the marked reforming point (Tim, 2026-12-17: the counter window), and a blow then leaves it `stagger` s dazed once whole. The troupe chains it:
  // with `min` or more fighting within `near` tiles of her, up to `max` burst one after another, `gap` [lo, hi] s apart (nearest her
  // first); one cascade per troupe every `every` [lo, hi] s (the first after `first` s of fighting); a member late for its turn by more
  // than `late` s (`wait` s while it finishes a move) is skipped. Only a whole lemur flies apart: when a cascade is called, worn limbs are tossed home at once and members
  // waiting on their own limbs go last, no sooner than `recall` s after the call.
  burst: Object.freeze({ pop: 1.1, popShare: .45, pieceShare: .2, hitR: .32, out: Object.freeze([1.8, 2.6]), outT: .35, hold: .3, backT: .45, arc: .7, spin: 2.2,
    min: 2, near: 6, max: 5, gap: Object.freeze([.4, .6]), every: Object.freeze([14, 20]), first: 7, late: 1, wait: 2.5, recall: .9, stagger: .7 }),
  // The Tail Spear (Tim, 2026-12-17: "they can take their tails off and throw them like spears ... a strong move"): it pulls its tail
  // off at the tail's joint, rears back with it held stiff (a thin aim line `lane` wide marked `reach` tiles toward where she will be,
  // `lead` s of her motion ahead, at most `leadMax`), then hurls it: straight and fast (`speed` tiles a second), through everything in
  // its line to `reach` (a wall stops it), striking her once (`r` reach). It sticks where it stops for `stick` s, wiggles free and
  // flies home over `back` s to snap on again, a projectile on the way (`backShare` of the throw's blow). The lemurs' heavy blow: Tim
  // lifted the fifth-of-a-par-build cap for the tail moves alone. At most `solo` tails of a troupe in the air from solo throws.
  tail: Object.freeze({ lane: .09, reach: 7.5, lead: .25, leadMax: 1.2, speed: 15, r: .3, stick: 1, back: .6, backShare: .2, solo: 1, hold: .55 }),
  // The Tail Volley (Tim, 2026-12-17: "one lemur could take the tails off the others ... they could all line up ... rapid fire"): with
  // `min` or more whole, free lemurs fighting within `near` tiles of her, the troupe board picks the nearest her to throw and up to
  // `mates` of the others nearest it; they scamper into a row at its side, facing her (`form` s, and up to `formMore` s more until the row is in place: the row is the tell; `spacing` tiles apart), then
  // it plucks each tail in turn and fires it (its own last, Tim 2026-12-17), `gap` s apart, each one's aim line flashed `flash` s before (`fan` degrees either way of
  // her, `lead` s ahead). Each spear the volley's `share` of a lemur's blow; its post-hit grace short (the game's beam window, shorter
  // than `gap`), so every spear can land: all of them can kill a par build; dodge between them. A blow on the thrower ends it (the
  // tails it has not thrown hop home). Once every `every` [lo, hi] s per troupe (the first after `first`), never with a cascade or a
  // limb transfer under way.
  tailVolley: Object.freeze({ min: 3, mates: 4, near: 8, form: 1.3, formMore: 1.2, spacing: .55, gap: .62, flash: .62 /* each spear's lane and the beat between: the world-beast floor (beast-tells.ts; were .38 and .3) */, fan: 7, lead: .2, every: Object.freeze([18, 25]), first: 9 }),
  // The slap: an arc `radius` round its front, `arc` degrees.
  slap: Object.freeze({ radius: 1.35, arc: 110, band: Object.freeze([1.1, 2.4]) }), // `band`: the ring it bounds round her between blows
  // The pounce: a circle `r` marked where she stands at the wind-up's start (`lead` s of her motion ahead, at most `leadMax` tiles), the
  // leap over `flight` s, `air` tiles high at the top.
  pounce: Object.freeze({ r: .85, lead: .35, leadMax: 1.2, flight: .42, air: .9, range: 4.2 }),
  // Fruit (berries): thrown along marked lanes (`lane` half width) at `speed` tiles a second for `life` s, `spread` radians between
  // two; `r` a berry's reach. A berry run: a tree within `tree` tiles; it runs to its foot, picks for `pick` s and carries `ammo`
  // throws; at most `runners` of a troupe forage at once; each lemur runs at most once every `gap` [lo, hi] s.
  fruit: Object.freeze({ band: Object.freeze([3.4, 5.4]), near: 0, lane: .2, speed: 8.5, life: .95, spread: .17, wideSpread: .5, r: .22, tree: 7.5, pick: .9, ammo: 3, runners: 2, gap: Object.freeze([4, 7]), chance: 55 }),
  // (Each `band` [near, far]: the ring it keeps round her carrying that: lemur-moves.ts lemurVector.)
  // Water: a shore within `range` tiles; it runs to it, gulps for `gulp` s and carries one spray. The spray: a cone `cone` degrees,
  // `reach` tiles, over `time` s, pushing her `push` tiles (total; a little each frame); `share` of its damage (0: Tim, push only).
  water: Object.freeze({ band: Object.freeze([2.2, 3.6]), range: 8, gulp: .85, cone: 38, reach: 4.2, time: .5, push: 2.4, share: 0, chance: 45 }),
  // Leaves (mornings, by a tree within `tree` tiles): a flurry of `count` leaves in a `cone` degree fan, fluttering at `speed` tiles a
  // second for `life` s, each `r` reach.
  leaves: Object.freeze({ tree: 3, count: 5, cone: 46, speed: 4.6, life: 1.25, r: .26, flutter: .35 }),
  // The morning (there is no clock of day in the Corridor yet): its own day of `day` s of play (save.playSeconds), the first `morning`
  // share of each its morning.
  clock: Object.freeze({ day: 720, morning: .3 }),
  // A snowball (snow underfoot): lobbed over `flight` s, `arc` tiles high, to a ring `r` marked where she stands (`lead` s ahead);
  // it bursts, striking and chilling her (`slow` × pace for `slowFor` s).
  snowball: Object.freeze({ flight: .7, arc: 1.3, r: .75, lead: .45, leadMax: 1.4, slow: .7, slowFor: 1.2 }),
  // The rolling snowball (snow underfoot, on a slope: it stands `slope` levels or more above her, or on mountain ground): it packs a
  // ball for the wind-up (growing from `r0` to `r1` tiles), the lane marked all the while, then shoves it down: it rolls `speed` →
  // `top` tiles a second (`accel`) for at most `length` tiles, bursting on a wall; struck, she is knocked `knock` tiles and chilled.
  // One rolls at a time in a troupe (`gap` s between any two).
  boulder: Object.freeze({ r0: .2, r1: .85, speed: 3.6, top: 7, accel: 6, length: 10, knock: 1.8, slow: .65, slowFor: 1.5, slope: 1, gap: 14 }),
  // The canopy drop (an ambush from a tree): she comes within `trigger` tiles of its tree on the ground; a ring `r` is marked under
  // her (its shadow growing) for the wind-up, then it lands there. One in the tree while the troupe fights drops beside its tree to
  // join after `join` s.
  drop: Object.freeze({ trigger: 3.2, r: .9, join: 4, air: 1.8 }),
  // Climbing (Tim: "if you're in a tree, they'll swarm the tree"): with her on a great tree's branches or a skyway (a perch), each lemur
  // runs toward a free spot near her (within `spot` tiles of her, her level ± 1); within `reach` tiles of it, it scrambles up from where
  // it stands (it is a lemur) over `base` + `perLevel` s a level (at most `max` s). Stuck `stuck` s on the way, it gives up and waits
  // below, looking up and chattering. She comes down: it drops to open ground within `down` tiles over `fall` s. Far along the canopy from her (`follow`
  // tiles), it bounds to a new spot near her.
  climb: Object.freeze({ spot: 3.2, base: .45, perLevel: .1, max: 1.5, reach: 3.2, stuck: 3, down: 4, fall: .5, follow: 5, levels: 2 }),
  // The pile-on (a swarm in the tree): with `min` or more of the troupe within `near` tiles of her on her perch, they all crouch
  // (`windup` s, the ring `r` marked on her) and leap in together; the first to land strikes. Shared cooldown `gap` s; gathering
  // for it (no new move while enough of them finish theirs) lasts at most `wait` s.
  pile: Object.freeze({ min: 3, near: 3.6, r: 1, gap: 9, wait: 2 }),
  // Peace (Tim: "sometimes ... you can just hang out in the trees with the lemurs"): each time she climbs onto a great tree or a
  // skyway, the troupe hashes this ascent: `chance` in 100 they hang out (sit within `near` tiles of her, groom, chatter, sunbathe)
  // and do not attack while she stays up and leaves them be; a blow on any of them ends it. A troupe that hung out with her stays
  // friendly (it plays) until hurt.
  peace: Object.freeze({ chance: 30, near: Object.freeze([1.4, 3]), every: Object.freeze([3, 5]) }),
  text: Object.freeze({
    arrive: "A troupe of lemurs bounces out of the undergrowth, chattering.",
    toss: "A lemur pops its arms off and tosses them to another!",
    tossLegs: "A lemur pops its legs off and tosses them to another!",
    throwLimbs: "A lemur pulls its limbs off and hurls them at you!",
    burst: "The lemurs puff up and fly apart, one after another!",
    tailSpear: "A lemur pulls off its tail and hurls it like a spear!",
    tailVolley: "The lemurs line up beside one of them, tails high!",
    fumble: "The lemur fumbles the catch; the limbs bounce away home.",
    drop: "Something drops out of the tree!",
    peace: "The lemurs settle around you, grooming and chattering. They seem to like it up here.",
    bored: "The lemurs lose interest and bound off to play.",
    swarm: "The lemurs swarm up the tree after you!",
    troupeFallen: "The last lemur of the troupe falls.",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × the lemur's damage. `needs`: what it must have (ammo, ground, the morning) — lemur-moves.ts lemurCan reads it.
// `scheduled`: only the troupe board starts it. Every move is marked before it lands; none is a grab.
export const LEMUR_ATTACKS = Object.freeze({
  lemurSlap: { id: "lemurSlap", name: "Slap Flurry", range: [0, 1.5], cooldown: 2.2, windup: .5, active: .25, recover: .45, damage: .8, los: true, tags: ["melee"], text: "It rears up and slaps across the marked arc in front of it, both hands (four, if it has borrowed some). Step back." },
  lemurPounce: { id: "lemurPounce", name: "Bounding Pounce", range: [1.6, LEMUR.pounce.range], cooldown: 4.5, windup: .65, active: LEMUR.pounce.flight + .05, recover: .5, damage: 1.1, los: true, tags: ["leap"], text: "It crouches, tail high, and bounds onto the marked circle. On borrowed legs it reaches much farther and lands harder. Move off the circle." },
  lemurFruit: { id: "lemurFruit", name: "Berry Toss", range: [2, 7.5], cooldown: 3.8, windup: .55, active: .3, recover: .45, damage: .55, los: true, tags: ["ranged"], needs: "fruit", text: "It throws the berries it picked, one from each hand along the marked lines (four with borrowed arms). Step off the lines." },
  lemurLeaves: { id: "lemurLeaves", name: "Leaf Flurry", range: [1.4, 5.5], cooldown: 6, windup: .6, active: .3, recover: .45, damage: .3, los: true, tags: ["ranged"], needs: "leaves", text: "In the morning by the trees it grabs a fistful of leaves and flings them in the marked fan. They flutter; step aside." },
  lemurSnowball: { id: "lemurSnowball", name: "Snowball", range: [2.4, 7.5], cooldown: 3.6, windup: .6, active: LEMUR.snowball.flight + .05, recover: .45, damage: .75, los: true, tags: ["ranged", "ground"], needs: "snow", text: "On snow it packs a snowball and lobs it onto the marked ring; it bursts and chills you. Get out of the ring." },
  lemurBoulder: { id: "lemurBoulder", name: "Rolling Snowball", range: [3, 10], cooldown: 16, windup: 1.6, active: 2.2, recover: .6, damage: 1.6, tags: ["ground"], jumpable: true, needs: "slope", text: "Above you on a snowy slope it rolls a snowball bigger and bigger, its path marked down toward you, then shoves it. It rolls fast and knocks you flat: step out of its path, or jump it." },
  lemurSpray: { id: "lemurSpray", name: "Water Spray", range: [1, 3.6], cooldown: 4, windup: .55, active: LEMUR.water.time, recover: .45, damage: 0, tags: ["ranged"], needs: "water", text: "Cheeks full of water from the pond, it sprays you down the marked cone. It does not hurt; it pushes you away." },
  lemurDrop: { id: "lemurDrop", name: "Canopy Drop", range: [0, 99], cooldown: 0, windup: .8, active: .25, recover: .55, damage: 1.1, scheduled: true, tags: ["leap"], text: "A lemur hiding in a tree drops on you: a shadow grows on the marked ring under you. Step out of it." },
  lemurPile: { id: "lemurPile", name: "Pile-On", range: [0, LEMUR.pile.near], cooldown: 0, windup: .85, active: LEMUR.pounce.flight + .05, recover: .55, damage: 1, scheduled: true, tags: ["leap"], text: "Up in the tree the troupe crouches round you on the marked ring and they all leap in together. Roll out of the ring." },
  lemurLimbThrow: { id: "lemurLimbThrow", name: "Limb Throw", range: [2, LEMUR.throw.reach], cooldown: 8, windup: .6, active: LEMUR.throw.flight + .05, recover: .35, damage: .5, los: true, tags: ["ranged"], text: "It pulls off its legs (or shrugs off its arms) and hurls them at you along the marked lane; they fly home to it after and can strike you on the way back too. Step off the lane." },
  lemurBurst: { id: "lemurBurst", name: "Puppet Burst", range: [0, 99], cooldown: 0, windup: .7, active: LEMUR.burst.outT + LEMUR.burst.hold + LEMUR.burst.backT + .1, recover: .4, damage: 1, scheduled: true, tags: ["ground"], text: "It puffs up and wobbles inside a marked ring, then flies apart: a pop, and its pieces shoot out, hang, and arc back to reform, striking you both ways. The troupe does it one after another: step out between the pops." },
  lemurTailSpear: { id: "lemurTailSpear", name: "Tail Spear", range: [2.2, LEMUR.tail.reach], cooldown: 10.5, windup: .7, active: LEMUR.tail.reach / LEMUR.tail.speed + .05, recover: .5, damage: 2.2, los: true, tags: ["ranged"], text: "It pulls off its ringed tail at the joint, stiff as a spear, rears back behind a thin aim line, and hurls it straight through everything in its line: the lemurs' heaviest blow. The tail sticks, wiggles free and flies home, striking again on the way." },
  lemurTailVolley: { id: "lemurTailVolley", name: "Tail Volley", range: [0, 99], cooldown: 0, windup: LEMUR.tailVolley.form, active: (LEMUR.tailVolley.mates + 1) * LEMUR.tailVolley.gap + .45, recover: .6, damage: 2.15, scheduled: true, tags: ["ranged"], text: "The troupe lines up in a row beside one of them; it plucks their tails one by one, its own last, and fires them at you, each aim line flashed first. Take them all and you may not get up. Strike the thrower to end it." },
  lemurToss: { id: "lemurToss", name: "Limb Toss", range: [0, 99], cooldown: 0, windup: LEMUR.transfer.windup, active: LEMUR.transfer.flight + LEMUR.transfer.catch, recover: .35, damage: 0, scheduled: true, tags: ["support"], text: "It pops its arms or legs off and tosses them to another lemur along a dotted arc. Strike the catcher before it catches them and it fumbles them." },
});
export const LEMUR_MOVES = Object.freeze(["lemurSlap", "lemurPounce", "lemurFruit", "lemurLeaves", "lemurSnowball", "lemurBoulder", "lemurSpray", "lemurLimbThrow", "lemurDrop", "lemurPile", "lemurToss", "lemurBurst", "lemurTailSpear", "lemurTailVolley"]);
export const LEMUR_SCHEDULED = Object.freeze(LEMUR_MOVES.filter((id) => LEMUR_ATTACKS[id].scheduled));

// ---------------------------------------------------------------- the spawner (pinned per section: atlas lemurVersion)
// Where (Tim: wooded, jungle-like ground, by trees and water; snowy and mountain ground for the snowballs): a section first seen at
// `version`, `minDepth` rings out. Its habitat by its ground: `wood` (forest, jungle, karst, savanna; or `trees` or more standing
// trees) at `wood` ‰; `snow` (frost, glacier, ranges, mountains, floes; or `frozen` share of frozen ground) at `snow` ‰, a frost-coated
// troupe; `wet` (`wetTrees` trees and `wetWater` water tiles: lakes, swamps, coasts) at `wet` ‰. One troupe a section, round a standing
// tree (on snow without one: anywhere open), on open floor of one open stretch of at least `room` tiles that it can move about, never
// on lethal ground, a doorway, a stair, a chest or another object (`clear` tiles off them; `treeClear` off trees), `spread` [lo, hi]
// tiles round its tree (by a great tree's foot, within `greatTree` tiles, when the section has one). Up to `perched` of a wooded troupe hide in trees (`perchTrees` tiles from the first). Never in a town, a far
// domain, a building, a keep, the Pentagon, underwater, the sky, a seed realm, or beside a lesser beast.
export const LEMUR_SPAWN = Object.freeze({ version: 1, key: "lemur-troupe", minDepth: 3, fromEdge: 3, room: 60,
  wood: 230, snow: 120, wet: 70, trees: 40, frozen: .12, wetTrees: 6, wetWater: 40,
  woodBiomes: Object.freeze(["forest", "jungle", "karst", "savanna"]), snowBiomes: Object.freeze(["frost", "glacier", "ranges", "mountains", "floes"]), mountainBiomes: Object.freeze(["mountains", "ranges", "glacier"]),
  spread: Object.freeze([1.2, 3.2]), greatTree: 10, clear: 2, treeClear: .9, spawnClear: 1.4, perched: 2, perchTrees: 9, perchChance: 60,
  lesser: Object.freeze(["landCrab", "mireCroc", "ironCroc", "bruiserScreen", "bruiserSkull", "bruiserCone"]) });
const NEIGH = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const frac = (key) => (hashSeed(key) % 10000) / 10000;
export const standingTree = (o) => !!o && o.kind === "tree" && o.state !== "fallen" && o.state !== "felled" && o.state !== "stump" && !o.crossingTiles?.length && !o.canopy && !o.strange;
const openTile = (t) => !!t && !t.blocked && !t.structure && !t.buildingId && !t.canopy && !t.environment && !t.hazard && !t.stairs && !t.door && !t.exit && !t.trail && !t.road && !t.lethal && crocGround(t) !== "none";
// The habitat of a section's map: "wood", "snow", "wet" or null (the biome and the ground decide).
export function lemurHabitat(map) {
  const T = LEMUR_SPAWN, biome = map?.landscape?.biome || null, tiles = map?.tiles || [];
  let frozen = 0, water = 0; for (const t of tiles) { if (!t) continue; if (crocGround(t) === "frozen") frozen++; if (t.water || /water|river|shallow|pool|lake|tarn|cenote/i.test(String(t.kind || ""))) water++; }
  let trees = 0; for (const o of map?.objects || []) if (standingTree(o)) trees++;
  if (T.snowBiomes.includes(biome) || frozen >= tiles.length * T.frozen) return "snow";
  if (T.woodBiomes.includes(biome) || trees >= T.trees) return "wood";
  if (trees >= T.wetTrees && water >= T.wetWater) return "wet";
  return null;
}
// The troupe a section first seen at version `V` holds ([] or 3–5 spawn records), deterministic per seed and section. Never changes
// the map. Each record: { id, kind, x, y, lemurTroupe, lemurN (the troupe's size), lemurIndex, lemurLook, lemurSize, lemurRings,
// lemurSnow, lemurMountain, lemurPerch (a tree it hides in: { x, y } or null), lemurHome { x, y } }.
export function lemurSpawns(map, seed, rx, ry, V = 0) {
  const T = LEMUR_SPAWN;
  if (V !== T.version || !map || Math.abs(rx) + Math.abs(ry) < T.minDepth) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm) return []; // (a great tree's section, map.canopy, is welcome: they climb it)
  if ((map.enemySpawns || []).some((q) => T.lesser.includes(q.kind))) return [];
  const habitat = lemurHabitat(map); if (!habitat) return [];
  const key = `${seed}:${T.key}:v${T.version}:${rx}:${ry}`;
  if (hashSeed(key) % 1000 >= T[habitat]) return [];
  const width = 32, tiles = map.tiles || [], ok = (x, y) => x >= 0 && y >= 0 && x < width && y < width && openTile(tiles[y * width + x]);
  const objects = map.objects || [], trees = objects.filter(standingTree), others = objects.filter((o) => !standingTree(o)), spawns = map.enemySpawns || [];
  const clearAt = (x, y) => others.every((o) => hyp(o.x - x, o.y - y) >= T.clear) && trees.every((o) => hyp(o.x - x, o.y - y) >= T.treeClear) && spawns.every((q) => hyp(q.x - x, q.y - y) >= T.spawnClear);
  // the open stretches (4-neighbour regions of open tiles), so the troupe stands where it can move
  const region = new Int16Array(width * width).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < width * width; i++) { if (region[i] >= 0 || !ok(i % width, (i / width) | 0)) continue; const id = sizes.length; let n = 0; region[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % width, y = (j / width) | 0; n++;
      for (const [dx, dy] of NEIGH) { const nx = x + dx, ny = y + dy, k = ny * width + nx; if (!ok(nx, ny) || region[k] >= 0) continue; region[k] = id; stack.push(k); } }
    sizes.push(n); }
  const roomy = (x, y) => ok(x, y) && sizes[region[y * width + x]] >= T.room && x >= T.fromEdge && y >= T.fromEdge && x <= width - 1 - T.fromEdge && y <= width - 1 - T.fromEdge;
  const depth = Math.abs(rx) + Math.abs(ry), [lo, hi] = depth < LEMUR.troupe.nearDepth ? LEMUR.troupe.nearSize : LEMUR.troupe.size, n = lo + hashSeed(`${key}:n`) % (hi - lo + 1);
  // the home: a standing tree with room round it (hashed order), else (snow) an open tile
  const order = (list, f) => list.slice().sort((a, b) => hashSeed(`${key}:${f(a)}`) - hashSeed(`${key}:${f(b)}`) || a.y - b.y || a.x - b.x);
  const ring = (cx, cy, i) => { const a = frac(`${key}:a:${i}`) * Math.PI * 2, r = T.spread[0] + (T.spread[1] - T.spread[0]) * frac(`${key}:r:${i}`); return [Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)]; };
  const place = (cx, cy) => { const got = [], rid = new Set();
    for (let tries = 0; tries < 60 && got.length < n; tries++) { const [x, y] = ring(cx, cy, tries); if (!roomy(x, y) || !clearAt(x, y) || got.some((q) => hyp(q.x - x, q.y - y) < 1.2)) continue;
      if (got.length && region[y * width + x] !== region[got[0].y * width + got[0].x]) continue; got.push({ x, y }); rid.add(region[y * width + x]); }
    return got.length >= Math.min(n, LEMUR.troupe.size[0]) ? got : null; };
  let home = null, spots = null;
  const cx = Number(map.canopy?.x0), cy = Number(map.canopy?.y0), byGreat = Number.isFinite(cx) && Number.isFinite(cy) ? (o) => hyp(o.x - cx, o.y - cy) <= T.greatTree ? 0 : 1 : () => 0; // a great tree in the section: home near its foot first
  for (const o of order(trees, (q) => `${q.x}:${q.y}`).sort((a, b) => byGreat(a) - byGreat(b))) { const s = place(o.x, o.y); if (s) { home = { x: o.x, y: o.y, tree: o }; spots = s; break; } }
  if (!home && habitat === "snow") { const open = []; for (const t of tiles) if (t && roomy(t.x, t.y) && clearAt(t.x, t.y)) open.push(t); for (const t of order(open, (q) => `${q.x}:${q.y}`)) { const s = place(t.x, t.y); if (s) { home = { x: t.x, y: t.y, tree: null }; spots = s; break; } } }
  if (!home) return [];
  const snow = habitat === "snow", mountain = snow && T.mountainBiomes.includes(map?.landscape?.biome);
  // perches: up to `perched` members hide in trees near home (wooded ground only), the last members of the troupe
  const perches = []; if (!snow && trees.length) for (const o of order(trees.filter((q) => hyp(q.x - home.x, q.y - home.y) <= T.perchTrees), (q) => `perch:${q.x}:${q.y}`)) { if (perches.length >= T.perched || perches.length >= n - 2) break; if (hashSeed(`${key}:perch:${o.x}:${o.y}`) % 100 < T.perchChance) perches.push({ x: o.x, y: o.y }); }
  const out = [];
  for (let i = 0; i < n; i++) {
    const perch = i >= n - perches.length ? perches[i - (n - perches.length)] : null, at = perch || spots[i % spots.length];
    if (!perch && i >= spots.length) break;
    const h = hashSeed(`${key}:member:${i}`), look = snow ? FROST_LOOK : h % 3, size = LEMUR_VARY.size[0] + (LEMUR_VARY.size[1] - LEMUR_VARY.size[0]) * ((h >>> 4) % 100) / 99, rings = LEMUR_VARY.rings[0] + (h >>> 11) % (LEMUR_VARY.rings[1] - LEMUR_VARY.rings[0] + 1);
    out.push({ id: `${key}:${i}`, kind: LEMUR_KIND, x: at.x, y: at.y, lemurTroupe: key, lemurN: n, lemurIndex: i, lemurLook: look, lemurSize: Math.round(size * 100) / 100, lemurRings: rings, lemurSnow: snow, lemurMountain: mountain, lemurPerch: perch ? { x: perch.x, y: perch.y } : null, lemurHome: { x: home.x, y: home.y } });
  }
  return out.length >= LEMUR.troupe.size[0] ? out.map((q) => ({ ...q, lemurN: out.length })) : [];
}
// The troupe's id from a member's spawn id (its last ":<n>" dropped).
export const troupeOf = (id) => typeof id === "string" ? id.replace(/:\d+$/, "") : "";

// The fields a spawn record carries onto its live lemur (game.ts createEnemyFromSpawn). A lemur made without a record (the Proving
// Ground) is a lone, rowdy, ash-coated one.
export function lemurFromSpawn(c, q) {
  const look = Number.isInteger(q?.lemurLook) && LEMUR_LOOKS[q.lemurLook] ? q.lemurLook : 0, size = Math.max(.8, Math.min(1.2, Number(q?.lemurSize) || 1));
  Object.assign(c, { lemurTroupe: typeof q?.lemurTroupe === "string" ? q.lemurTroupe : null, lemurN: Math.max(1, Math.min(8, Number(q?.lemurN) || 1)), lemurIndex: Number(q?.lemurIndex) || 0, lemurLook: look, lemurSize: size,
    lemurRings: Math.max(5, Math.min(9, Number(q?.lemurRings) || 7)), lemurSnow: !!q?.lemurSnow, lemurMountain: !!q?.lemurMountain, lemurHome: q?.lemurHome ? { x: Number(q.lemurHome.x) || c.x, y: Number(q.lemurHome.y) || c.y } : { x: c.x, y: c.y },
    lemurPerch: q?.lemurPerch ? { x: Number(q.lemurPerch.x) || 0, y: Number(q.lemurPerch.y) || 0 } : null, lemurState: q?.lemurPerch ? "perch" : "", scale: Math.round((Number(c.scale) || LEMUR_POWER.scale) * size * 100) / 100 });
  c.bodyRadius = .3 + Math.max(0, c.scale - 1) * .3;
  return c;
}

// ---------------------------------------------------------------- the save record
// save.lemurs (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept):
//   { v: 1, slain: [lemur spawn ids], paid: [troupe ids] } — a lemur felled is never laid again; a troupe whose last member fell is
//   `paid` (its Echo given, once: save.echoes.owned keeps it, and a reload can never pay it again). At most `keep` / `keepPaid`.
export const LEMUR_SAVE = Object.freeze({ keep: 600, keepPaid: 200 });
const idList = (a, max) => Array.isArray(a) ? [...new Set(a.filter((q) => typeof q === "string" && q && q.length <= 240))].slice(-max) : [];
export function ensureLemurState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.lemurs && typeof save.lemurs === "object" && !Array.isArray(save.lemurs) ? save.lemurs : {};
  save.lemurs = { ...raw, v: 1, slain: idList(raw.slain, LEMUR_SAVE.keep), paid: idList(raw.paid, LEMUR_SAVE.keepPaid) };
  return save.lemurs;
}
const push = (list, id, max) => { list.push(id); if (list.length > max) list.splice(0, list.length - max); };
export function noteLemurSlain(save, id) { const S = ensureLemurState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; push(S.slain, id, LEMUR_SAVE.keep); return true; }
export const lemurSlainBefore = (save, id) => Array.isArray(save?.lemurs?.slain) && save.lemurs.slain.includes(id);
export const troupeFallen = (save, troupe, n) => !!troupe && n > 0 && Array.from({ length: n }, (_, i) => `${troupe}:${i}`).every((id) => lemurSlainBefore(save, id));
export function noteTroupePaid(save, troupe) { const S = ensureLemurState(save); if (!S || !troupe || S.paid.includes(troupe)) return false; push(S.paid, troupe, LEMUR_SAVE.keepPaid); return true; }
export const troupePaid = (save, troupe) => Array.isArray(save?.lemurs?.paid) && save.lemurs.paid.includes(troupe);

// ---------------------------------------------------------------- their Echo: Borrowed Limbs (Tim asked for one; this is a proposal)
// Given when the last lemur of a troupe falls (lemur-hooks.ts lemurSlain; once: save.echoes.owned and save.lemurs.paid). Its rules
// (lemur-hooks.ts limbsHit; game.ts landHit calls it for the Wayfarer's melee hits only, never a shot, spell, proc or Echo's copy):
//   Each melee hit PLUCKS a limb off the foe it lands on (one foe at most once every `gapMs`): first an arm, then a leg, alternating
//   per foe. A plucked arm: that foe deals `arm` less damage for `ms`; a plucked leg: it moves `leg` slower for `ms` (bosses, elites
//   and world beasts: half each). Each plucked limb is tossed to you and orbits you (at most `orbit`, each for `orbitMs`). With
//   `orbit` orbiting, your next melee hit FLINGS them all: each at a different foe within `reach` tiles (nearest first; the foe you
//   just struck last), each striking for `share` of that hit. A fling is no hit itself (nothing chains, nothing is plucked).
// Unlike the other on-hit Echoes (a mark that raises damage taken, stacks that burst, a current through wired foes, a heal): it weakens
// what it strikes (their blows or their legs) and turns that into a juggled volley you choose the moment of by where you stand.
export const LIMBS_ECHO_ID = LEMUR_KIND;
export const BORROWED_LIMBS = Object.freeze({ gapMs: 1500, ms: 4000, arm: .25, leg: .35, big: .5, orbit: 3, orbitMs: 6000, reach: 5, share: .4, flight: .28, color: "#f2c36a" });
export const BORROWED_LIMBS_TEXT = `Your melee hits pluck a limb off the foe they land on (at most once every ${BORROWED_LIMBS.gapMs / 1000} s a foe): an arm, then a leg. Without its arm a foe deals ${Math.round(BORROWED_LIMBS.arm * 100)}% less damage, without its leg it moves ${Math.round(BORROWED_LIMBS.leg * 100)}% slower, for ${BORROWED_LIMBS.ms / 1000} s (half on bosses). Plucked limbs orbit you; with ${BORROWED_LIMBS.orbit}, your next melee hit flings them at up to ${BORROWED_LIMBS.orbit} foes within ${BORROWED_LIMBS.reach} tiles for ${Math.round(BORROWED_LIMBS.share * 100)}% of that hit each.`;
export const LIMBS_ECHO = Object.freeze({ name: "Borrowed Limbs", cost: 2, trigger: "hit", module: "lemurLimbs", creature: "Lemur", text: BORROWED_LIMBS_TEXT });
