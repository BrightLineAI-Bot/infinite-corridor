import { unharmablePerson } from "./townsfolk.js?v=r1565-012cb274a256"; // Tim (2026-11-20): no non-hostile person can be harmed
import { stampAttackVisual } from "./action-motion.js?v=r1565-012cb274a256";
import { hashSeed } from "./random.js?v=r1565-012cb274a256";
import { hypot2 } from "./close-view-mesh.js?v=r1565-012cb274a256"; // Trick Shot's steering (allocation-free)
import { ladderPerfect, ladderWindow, perfectMul, perfectMessage, windowOf, chargeRingSpec, drawChargeRing, CHARGE_RING_PASS } from "./charge-ring.js?v=r1565-012cb274a256"; // the shared charge ring and perfect window (2026-12-16)
import { drawStarWave } from "./sky-hammer.js?v=r1565-012cb274a256"; // the Sky Crash's Starfall wave (its crest of light; lifted in Close View)
// Tool forms (release 533; Tim, 2026-10-28: "passive abilities... one can turn the blunderbuss's 3 shot cone spread into an
// arc... another can turn the great sweep... like 3 swords that float with you... they shoot at the nearest enemy... nanobot
// daggers... with a yellow sigil, so we can show that they are... physical").
//
// Two Lattice-only passives (lattice-fields.ts TOOL_FORMS, keys `field:arc-wave` and `field:nanoknives`) that change how
// a tool works. Both stay physical: they scale with Might like the tool they change.
// - Arc Wave: the Blunderbuss's three pellets become crescent waves along the same cone (release 549, Tim: "three larger
//   crescents that shoot out in... an arc... they would follow the same path of the blunderbuss's original shots"; 533 fired
//   one wave). Each wave is `share` × one pellet, catches foes `grow` tiles to either side of its path and passes through
//   `pierce` of them.
// - Mirage of Blades (release 649, in place of 533's Nanoknives; the Lattice key stays `field:nanoknives` so saves keep it):
//   each press of the Great Sweep throws one great blade (`MIRAGE`), spinning like a rotor, at your foe (the lock, else the
//   nearest within `range`, else where you aim). It flies `out` tiles, cutting through everything on the way, then turns and
//   homes on you wherever you have moved (`seekTurn`), cutting again on the way back, until it reaches you (`catch`) or `back`
//   s have passed. At most `max` fly at once: a press past that ends the oldest blade on its way home. Blades come in turn: a
//   great sword, a great axe, a great shuriken; an Echo glyph in the tool throws one more blade per copy. Each deals `share`
//   of the tool's power (Might), bursts with Volatile like any tool shot, and grows with Charged Air.
// - Corridor Golem (release 535; Tim: "when you hit the hammer, it'll summon a golem... dash to the nearest enemy and deliver
//   like 3 blows... if the enemy dies... to the next enemy... rises up out of the ground... melts back into the tiles"; the
//   quick golem): a Hammerfall blow raises a golem where it lands, unless one is already up or the last rose under
//   `cooldown` s ago (release 539: shortened by whatever shortens the tool's cooldown: its glyphs, armor's attack speed,
//   Wellspring Ground). After `rise` s it dashes to the nearest foe within `range` of it and punches (`share` of the tool's
//   power, `radius`, a `stun`), up to `punches` blows `gap` s apart, choosing the nearest again whenever its foe falls.
//   With no foe in reach, or its blows spent, it sinks back into the floor over `sink` s.
// - Cluster Shell (release 537; Tim: "for the rift bombard... its first initial explosion, two smaller explosions fly off of
//   it... a very short distance... and then they explode"): when a Bombard shell bursts, `count` bomblets fly off `angle`
//   radians to either side of its path at `speed`, then burst for `share` of the shell's damage in `radius` × its blast.
//   Release 539 (Tim: "a wider horizontal distance... the edges of their circles should touch... where the initial shell...
//   exploded"; then "random positions around the center... opposite poles of the circle"): they fly out at opposite ends
//   of a line through the burst whose angle changes from shell to shell, each exactly its own blast radius, so its blast's
//   edge meets the first burst's centre. Bomblets do not split again.
// Pure numbers and drawing; game.ts runs them (fireSecondary, mirageThrow, tickMirage, raiseGolem, tickGolem, sunburst,
// clusterShell).
// Tool balance pass (Tim, 2026-12-04): `punches` 3 -> 6. Its whole life is rise + punches x gap + one more gap to find no
// blow left + sink (.35 + 2.28 + .38 + .4 = 3.41 s), well inside `cooldown` (6 s; 4.5 with a Swift glyph), and a golem never rises
// while one is up (raiseGolem). The fists alternate on the count (golemPresentation's fistStep), so any number of blows reads.
// Twin golems (Tim, 2026-12-06: "instead of having one golem that does six punches, let's have two golems that do three
// punches each"): a blow raises `count` golems side by side, `offset` tiles left and right of where it lands (on the blow
// itself where that spot is a wall), each with `punches` blows: the same 2 x 3 = 6 punches of `share` a blow. They rise
// together; the second's blows come `stagger` s after the first's, so the pair reads as two. Each picks its own foe, another
// than its twin's while one is in reach. No new pair rises while either is up. Life: rise + stagger + punches x gap + gap +
// sink (.35 + .19 + 1.14 + .38 + .4 = 2.46 s). `golems` on the Game is runtime only, at most `count` long.
export const GOLEM = { share: .9, count: 2, punches: 3, offset: .55, stagger: .19, gap: .38, rise: .35, sink: .4, range: 4, radius: .9, stun: .25, cooldown: 6, reach: .7 };
// Fire Burst (release 547; Tim: "a spell... fire burst... launches out a series of fireballs that fly a short distance and
// explode... look exactly like those [cracked ember shells]"): `count` cinder shells in a fan `spread` radians wide toward the
// target, each flying `reach` tiles at `speed` (or to the first foe it meets) and bursting in the spell's radius for its
// damage. Magic: they grow with Focus, like the other spells. Drawn as dark shells with a glowing crack.
export const FIRE_BURST = { count: 5, spread: 1.4, reach: 2.6, speed: 9 };
export const CLUSTER = { count: 2, speed: 7, share: .45, radius: .55 };
// Release 549: per wave, three waves (was one wave at 2.2, grow .75). Tempo (Tim, 2026-11-14: "the arc wave should be slower
// and the great wave should fly faster. So the two great waves fly out and overtake the arc waves, and then the arc waves keep
// flying slowly... the smaller waves spread into a cone"): the three crescents fly `speed` tiles/s (was 11) for `range` tiles
// × the reach stat in a cone `spread` radians to a side (the plain Blunderbuss's is .26, unchanged without Arc Wave). The
// awakened fan's copies share the tempo. Reach (Tim, 2026-11-14: "The great waves should shoot out pretty quickly but dissipate
// rapidly... But the smaller arc waves should continue on for a far distance"): `range` 20 (was 9.35, release 549's 11 × .85 s),
// 1.6 × the great waves' 12.5 (ARC_WAVE_ECHO), so the crescents linger 3.6 s and keep spreading, ~17 tiles apart at the end,
// long after the great waves are gone; still inside a 32-tile section, so in the open they end there, not at its edge. Longer
// flight means more crescents alive at once: the press cap (fireSecondary: 32 live shots in a dungeon, 64 outside) bounds them.
// Their own cap (Tim, 2026-11-14: "give the crescents their own cap"): Arc Wave's crescents (the cone's, the awakened fan's,
// the Shadow Clone's copy and the Echo great waves: any shot with `arcWave` or `waveHalf`) do not count toward the shared
// live-shot cap a tool press checks (game.ts sharedShotCount: 32 in a dungeon, 64 elsewhere), as Sunburst shards do not.
// At most `maxLive` of them fly at once instead, and a press is never refused for them: a volley that would pass the cap
// retires the oldest live crescents first (retireArcWaves). 2026-11-14's 30 s hold with no walls peaked at 30 live crescents
// at the base cadence and 57 at a 40% faster one (two Echo glyphs), so both values sit above that.
export const ARC_WAVE = { share: 1, grow: .5, pierce: 12, speed: 5.5, range: 20, spread: .45, maxLive: Object.freeze({ dungeon: 60, overworld: 72 }) };
// Whether a shot is one of Arc Wave's crescents.
export const isArcCrescent = (p) => !p?.hostile && (p?.arcWave === true || Number(p?.waveHalf) > 0);
// Live shots that count toward the shared press cap: not Sunburst shards, not Arc Wave crescents. No allocation.
export function sharedShotCount(list) { let n = 0; for (const p of list) if (!p.dead && !p.shard && !isArcCrescent(p)) n++; return n; }
// Keeps at most ARC_WAVE.maxLive crescents alive in `area`: past it the oldest (earliest in the list, which keeps launch order)
// are retired (dead; they simply vanish, as a spent crescent does). Returns how many. No allocation.
export function retireArcWaves(list, area) {
  const cap = area === "dungeon" ? ARC_WAVE.maxLive.dungeon : ARC_WAVE.maxLive.overworld; let live = 0;
  for (const p of list) if (!p.dead && isArcCrescent(p)) live++;
  let over = live - cap, retired = 0;
  for (const p of list) { if (over <= 0) break; if (!p.dead && isArcCrescent(p)) { p.dead = true; p.retired = true; over--; retired++; } }
  return retired;
}
// A crescent's flight time (s) at reach multiplier `reach` (1 + characterStats().attackReach).
export const arcWaveLife = (reach) => ARC_WAVE.range * Math.max(0, Number(reach) || 1) / ARC_WAVE.speed;
// The crescent as drawn (both views: Close View draws drawToolForms on its floor through combat-visuals.ts): an arc `span`
// radians to either side of the heading about a centre `back` × its radius behind the wave, so its tips trail its front.
// `greatLine`: the stroke's thickness on an Echo's great wave (ARC_WAVE_ECHO), × `line`.
export const ARC_WAVE_SHAPE = Object.freeze({ span: 1.1, back: .6, line: .14, greatLine: 1.25, alpha: .85, color: "#e8c27a" });
// The great Echo wave (Tim, 2026-11-14: "when you have Arc Wave enabled, each Echo shot will be a large arc... about the same
// width as the 3 arcs combined (or slightly smaller) when they first come out. And then it'll just travel forward. So if you
// have 2 echoes on there, it'll do 2 of those arc waves after each shot"). With Arc Wave on, each Echo copy of a Blunderbuss
// shot (one per Echo glyph, at the Echo's own delay and damage share: glyphs.ts echoPlan) flies as one great crescent straight
// along the aim, in place of a copy of the middle wave. Its half-width `waveHalf` is `scale` × the half-width the three waves
// span `at` tiles past the muzzle (`muzzle` tiles out from the Wayfarer, where shots leave): the outer waves' paths stand
// (muzzle + at) × sin(spread) to either side, and each wave catches foes 0.1 + its grow beyond its path (game.ts
// updateProjectiles). With Arc Wave's .45 cone and a .5 wave, measured `at` .5 tiles out: .9 × (.85 × .435 + .6) = .87, a wave
// 1.75 tiles across where the three span 1.94 (release 964 measured the old .26 cone 1 tile out: 1.70). It strikes every foe
// whose body meets the crescent's line (within `depth` tiles of it; the tips trail as drawn), each foe once per wave, passing
// through as many as the middle wave would (its pierce). Tempo (Tim, 2026-11-14: "the great wave should fly faster... the two
// great waves fly out and overtake the arc waves"): it flies `speed` tiles/s for `range` tiles × the reach stat (a little past
// the plain Blunderbuss pellet's 14 × .85 = 11.9). Launched 150 and 300 ms after the shot, the two pass the middle crescent
// (ARC_WAVE.speed) 1.07 and 2.14 tiles past the muzzle: d = speed × delay × ARC_WAVE.speed / (speed − ARC_WAVE.speed).
// Walls and Close View's raised ground stop it at its centre like any shot. Without Arc Wave, Echo shots are unchanged.
export const ARC_WAVE_ECHO = Object.freeze({ at: .5, scale: .9, depth: .3, muzzle: .35, speed: 24, range: 12.5 });
// The great wave's half-width for a middle wave `shot` of a cone `spread` radians to a side (0 when it is not an Arc Wave).
export function arcWaveEchoHalf(shot, spread) {
  if (!shot?.arcWave) return 0;
  const E = ARC_WAVE_ECHO, grow = Number(shot.grow) || ARC_WAVE.grow, a = Math.max(0, Math.min(Math.PI / 2, Number(spread) || 0));
  return E.scale * ((E.muzzle + E.at) * Math.sin(a) + .1 + grow);
}
// The fields that make an Echo copy of the middle wave `shot` (cone `spread`) a great wave, or null when it is not an Arc Wave.
// The reach stat is read back from the crescent's own flight (ARC_WAVE.range × reach / its speed), so a held Close View release
// needs nothing new in its payload.
export function arcWaveEcho(shot, spread) {
  const waveHalf = arcWaveEchoHalf(shot, spread); if (!(waveHalf > 0)) return null;
  const E = ARC_WAVE_ECHO, reach = Math.max(0, (Number(shot.life) || 0) * (Number(shot.speed) || 0) / ARC_WAVE.range) || 1;
  return { waveHalf, speed: E.speed, life: E.range * reach / E.speed };
}
// Whether a great wave `p` (heading p.dx, p.dy; half-width p.waveHalf) at (p.x, p.y) touches a foe of body radius `body` centred
// at (ex, ey): the foe is within the half-width (plus its body) to the side, and its body meets the crescent's line (as drawn:
// forward offset −back·R + √(R² − l²) at side offset l, R = waveHalf / sin(span)) within `depth`. No allocation.
export function arcWaveTouches(p, ex, ey, body) {
  const H = Number(p.waveHalf) || 0; if (!(H > 0)) return false;
  const rx = ex - p.x, ry = ey - p.y, f = rx * p.dx + ry * p.dy, l = ry * p.dx - rx * p.dy, b = Math.max(0, Number(body) || 0);
  if (Math.abs(l) > H + b) return false;
  const S = ARC_WAVE_SHAPE, R = H / Math.sin(S.span), lc = Math.min(Math.abs(l), H), line = -S.back * R + Math.sqrt(Math.max(0, R * R - lc * lc));
  return Math.abs(f - line) < ARC_WAVE_ECHO.depth + b;
}
// Release 649 (Tim, 2026-11-01: "a large sword that... moves out and swings, and then comes back to you... great sword... great
// axe... a huge shuriken... they should Pierce through... home towards me... for like 3 seconds... I only have 3 maximum at a
// time... hit on the way out and... on the way in... spinning... like the blades of a helicopter... grow with... charged air").
export const MIRAGE = { share: .7, speed: 11, backSpeed: 13, out: 5, back: 2.5, seekTurn: 14, catch: .55, max: 3, cooldown: .55, range: 9, spread: .35, grow: .38, size: 2.1, spin: 15 };

// Sunburst Ricochet (Tim, 2026-11-04: "the passive for the Lumen Spindle: when the shots hit a wall they bounce — they ricochet
// — and break off into a bunch of little pieces, like a sunburst, and those little pieces do damage... the ricocheting shots do
// damage as well"). A Lattice tool form (lattice-fields.ts TOOL_FORMS["lumen-sunburst"]). A Spindle shot that meets a wall (a
// blocked tile or a structure's wall; never the map's edge, which is a section seam, not a wall) reflects off it and flies on,
// still cutting what it passes, up to `ricochets` times; past that it turns back or ends as before. Each ricochet throws
// `shards` small shards in a fan `spread` radians wide about the wall's outward face, each flying `speed` tiles/s for `life` s
// and dealing `share` of the shot that broke (so they grow with Focus like the shot), passing through up to `pierce` foes and
// striking each foe once; at most `perEnemy` shards of one burst strike the same foe. At most `maxLive` shards fly at once (a
// burst past that throws only the room left). Shards carry no glyph host (no Volatile or Echo procs) and do not ricochet.
// Because a reflection retraces under the Spindle's own turn, a shot that ricocheted on its way out comes back the way it went
// and ricochets again at the same wall.
export const SUNBURST = { ricochets: 2, shards: 6, share: .3, spread: 2.4, speed: 8, life: .32, pierce: 3, perEnemy: 2, maxLive: 24, lift: .06 };

// Trick Shot (Tim, 2026-12-30: "a passive for the Lumen Spindle... it only works when you have this other passive... when it
// hits the wall and they break into a bunch of pieces, those pieces will... home in on whatever enemy you're targeting... if
// the enemy dies... the next enemy you're targeting... they'll pass through, and then hit the wall, and then bounce, and then
// the streaks will come back and zoom in on the enemy"). A Lattice tool form (lattice-fields.ts TOOL_FORMS["trick-shot"]) that
// does nothing without Sunburst Ricochet (`needs`). With both set:
//   - a Sunburst Spindle shot with ricochets left passes through the foes on its way out (`passThrough`: it still strikes
//     them) instead of turning at the first, so it reaches the wall behind them and bursts;
//   - each shard, `delay` s after it breaks off, homes on the foe you are targeting (game.ts trickShotTarget: your lock, else
//     the foe auto aim picks, re-picked every `retarget` s or when it falls), turning at most `turn` rad/s (a streak curving
//     back, never a snap). The first time it homes it speeds to `speed` tiles/s and gains `extra` s of life, once (so a shard
//     lives at most SUNBURST.life + extra: it cannot orbit for ever). It homes only on a foe within `reach` tiles of it, and
//     only while it can still strike that foe (it has not struck it, and its burst's SUNBURST.perEnemy is not spent); else it
//     flies straight on, as before. With no foe at all the shards fly exactly as Sunburst's do.
// Shards keep SUNBURST's share, pierce and maxLive. `perTarget` (Tim, 2026-12-30: "all the shards should fly in at the target"):
// on the foe a shard is homing on (p.homeId), up to `perTarget` shards of one burst may strike it (SUNBURST.perEnemy, 2, everywhere
// else, and for every Sunburst shard without Trick Shot). A shard still strikes each foe at most once (its own hits). `trail`: the drawn streak (a
// curve `len` tiles long in `segs` pieces, bent by the shard's own turn) while it homes.
export const TRICK_SHOT = Object.freeze({ id: "trick-shot", needs: "lumen-sunburst", passThrough: true, delay: .05, turn: 14, speed: 11, extra: .6, reach: 9, retarget: .1, perTarget: 6,
  trail: Object.freeze({ len: .55, segs: 4, width: .07, head: .16 }) });
// Steers a homing Trick Shot shard `p` toward foe `e` over `dt` s (TRICK_SHOT): a bounded turn, deterministic, no allocation.
// Returns true when it homed this step. The caller has checked Trick Shot is on.
export function steerTrickShard(p, e, dt) {
  const T = TRICK_SHOT;
  if (!p?.shard || !e || e.dead || !(dt > 0) || (Number(p.age) || 0) < T.delay) return false;
  if (p.hits?.[e.id] || (p.burst && (p.burst.hits?.[e.id] || 0) >= Math.max(p.burst.cap || 0, T.perTarget))) return false; // it can no longer strike this foe (homing, the perTarget cap is its): fly on
  const ax = e.x + .5 - p.x, ay = e.y + .45 - p.y, d = hypot2(ax, ay);
  if (!(d > 1e-6) || d > T.reach) return false;
  if (p.trick !== 2) { p.trick = 2; p.speed = T.speed; p.life = (Number(p.life) || 0) + T.extra; } // once
  const dx = Number(p.dx) || 0, dy = Number(p.dy) || 0, ang = Math.atan2(dx * ay - dy * ax, dx * ax + dy * ay), max = T.turn * dt;
  const a = ang > max ? max : ang < -max ? -max : ang, c = Math.cos(a), s = Math.sin(a);
  let nx = dx * c - dy * s, ny = dx * s + dy * c; const m = hypot2(nx, ny) || 1; nx /= m; ny /= m;
  p.dx = nx; p.dy = ny; p.bend = a / dt; p.homeId = e.id; return true;
}
// How many shards of `p`'s burst may strike foe `e`: TRICK_SHOT.perTarget on the foe a Trick Shot shard is homing on, else the
// burst's own cap (SUNBURST.perEnemy). game.ts updateProjectiles asks it before each shard strike.
export const shardCap = (p, e) => (p.trick === 2 && p.homeId === e.id ? Math.max(p.burst?.cap || 0, TRICK_SHOT.perTarget) : p.burst?.cap || 0);

// The Carbine (Tim, 2026-11-12: "make another tool called the Carbine... it'll take that passive we put on the Lumen
// Spindle... the Carbine will just function that way... this will be a stamina weapon"; release 916's Lumen Carbine passive,
// "one powerful shot and then another powerful shot, kind of like a sniper... you can charge it up and shoot it"; then "spark
// coil... when you upgrade it past six, it turns into the carbine"). The Spark Coil's upgraded form, as the Needle Caster's is
// the Blunderbuss: a coil at +CARBINE_RANK (items.ts, the Blunderbuss's rank) is renamed Carbine and fires with the profile
// items.ts RANGED_WEAPONS["secondary-carbine"], built from these numbers. Below it the coil fires as it always has, and the
// Lumen Spindle is plain again.
// - The beam is a bolt flying `speed` tiles/s for `range` tiles (times the tool's reach), so it crosses the whole lock range
//   (game.ts TARGET_LOCK.range, past the Close View lock's) in a fifth of a second. Projectiles step every .2 tiles, so a beam
//   never skips a foe. 2026-12-04: it passes through every foe in its line (`pierce`) and ends at a wall or the map's edge.
// - A tap deals (`base` + `bonus` × the tool bonus) × armor's spell damage (× the magic buff) × the tool's glyph damage.
//   `base` and `bonus` re-derive release 916's "2.7 × one Lumen Spindle shot" as the tool's own numbers: 2.7 × the Spindle's
//   11 is 29.7 → 30, and the tool bonus counts 2.7 times. The tool bonus is release 918's single scaling table: items.ts
//   TOOL_SCALING.carbine "stamina" (Finesse; Tim: "this will be a stamina weapon"), read by game.ts toolBonus on the magic
//   `channel` (1 a rank, the channel of the Spark Coil it grew from and of the Lumen Carbine), so a Finesse build's Carbine
//   hits as a Focus build's Lumen Carbine did. A magic shot: the damage type stays the Spark Coil's.
// - A beam every `cadence` s (shortened like any tool: glyphs, armor's attack speed, Wellspring Ground). The Spindle: .36 s.
// - Tap: the beam fires on release (or at once, from auto attack). Hold past `charge.grace` s: a charge glows at the muzzle,
//   full at `charge.full` s, and the release fires a stronger beam: `charge.min` to `charge.max` × a tap, by how full it was.
//   Every beam passes through every foe in its line (`pierce`). Holding past full adds nothing (the cap). Walking is not slowed.
// - Rounds (ROUNDS): a tap takes `tap.rounds`; a charge takes 1 + ceil(fill × (charge.rounds − 1)): 2 up to half full, 3 past
//   that. With fewer to hand, the charge fires as full as the rounds paid allow (a single round fires a tap). An empowered
//   first round empowers the beam. Echo copies, the clone's copy and an awakened fan ride on those rounds.
// - Drawn as a beam of light from the muzzle to its head while it flies, and an afterglow `trace.life` s long along its path
//   (at most `trace.max` at once); the charge as a cyan glow growing at the muzzle (2D and Close View). Close View holds a
//   compact carbine (close-view-models.ts, the `carbine` appearance), shouldered in both hands with a cheek weld and held
//   steady through a charge (close-view-player-presentation.ts CARBINE_HOLD, 2026-11-14).
// - Obtained by upgrading a Spark Coil at Sela's forge (the starter, or one that drops: items.ts SPARK_COIL_LOOT).
// Runtime only (game.carbine); no save state beyond the item itself.
// Tool ranges (Tim, 2026-11-14: "Some weapons should have shorter ranges. The Rift Bombard... should go out and then fall to
// the ground eventually. The Lumen Spindle... should go out and, if it doesn't hit anything, just dissipate; if it hits
// something it should bounce back, and its bounce range is the same as its cast range... The Carbine should have infinite
// range, and the Orrery should have infinite range too"). Ranges are tiles at no reach bonus; like every tool shot they grow
// with the reach stat (1 + characterStats().attackReach), as the Verge Cleaver's reach does, so the order holds at any reach:
// the Cleaver's 1.75 < the Spindle's `range` < the Bombard's `range`.
// - `unlimited`: how far a shot "without a range" may fly. It is past a 32-tile section's diagonal (45.3) and a 64-tile
//   interior's width, so such a shot ends at a wall, a foe or the map's edge, never in the open; the number only bounds it.
// - Rift Bombard: the shell flies at most `range` tiles (or to the point aimed at, if nearer), then comes down and bursts there.
// - Lumen Spindle: the cast leg flies at most `range` tiles. With no hit it dissipates there, shrinking over its last `fade`
//   tiles. Striking a foe (or a wall) turns it back, and the return leg is `range` tiles too, piercing as before. `legs` bounds
//   its life: the cast leg, Sunburst Ricochet's wall bounces (SUNBURST.ricochets), and the return. Tim's follow-up
//   (2026-11-14): "about 8 out and 8 back" on his save (reach × 1.48): 5.4 × 1.48 = 8.0, still short of the Bombard's 9.6.
// Saved shots from before (no `legRange`) keep the old turn-by-age flight.
export const TOOL_RANGE = Object.freeze({
  unlimited: 64,
  "rift-bombard": Object.freeze({ range: 6.5 }),
  "lumen-spindle": Object.freeze({ range: 5.4, fade: .75, legs: 4 }),
  carbine: "unlimited",
  "aether-orrery": "unlimited",
});
// Close View terrain occlusion (Tim, 2026-11-14: "in Close View, projectiles shouldn't go through the rises/raised blocks...
// In Standard View that's fine — you should be able to shoot over elevation there"; then: "You should be able to shoot up at
// creatures that are up on plateaus; you just can't shoot through the plateaus or through rises. Rises that are waist/chest
// height and above, the ones that block your view or hide most of the enemy, should block the shot. If you can see the enemy,
// you should be able to shoot him"). A deliberate view difference: in Standard View every shot flies over elevation as before.
// While Close View applies (close-view.ts closeViewApplies), each of the Wayfarer's shots follows a line of sight: from the
// Wayfarer's chest (the drawn ground it left from + `chest` tiles) to the chest of the foe it was aimed at (the locked foe, else
// the nearest live foe within `lane` tiles of its body along the shot's path, on its own ground), or level when there is none;
// past the foe the line runs level. Ground the shot enters whose drawn top stands within `chest` − `waist` tiles below that
// line, or above it, stops the shot like a wall (a Spindle turns back): on level ground, a rise of waist height or more; on a
// line up to a foe on a plateau, an edge that hides it below the waist. Heights are the drawn ones: a level is LIFT_PER_LEVEL
// (0.34) tiles inside and close-view-outdoor.ts outdoorLevelHeight (1.2) outside, so inside a one-level step (0.34) is below
// the waist and passes and two levels (0.68) block, and outside any one-level rise blocks a level shot. `chest` is the drawn
// shot height (actor-presentation.ts DEFAULT_PROJECTILE_VISUAL_HEIGHT); `waist` is about two thirds of it. A ramp tile
// counts `slopeLevel` levels below its top (1: its foot), so a ramp is never a wall.
// A lobbed shell (path "grenade") keeps its arc instead: from `chest` up to an apex of `lob.apexPerTile` × its planned flight
// (at least `lob.minApex` tiles) and down to the ground where it lands; ground above the arc stops it and it bursts there.
// `pierce.carbine` "full": a fully charged Carbine beam (CARBINE.charge.full) passes through terrain; taps and partial charges
// follow the line of sight. Enemy shots are unchanged (`hostile: false`).
// Heights at launch and at the foe (Tim, 2026-11-14, yes to both): the shot leaves from the Wayfarer's actual height (game.ts
// shotLaunchFeet: her height in the air, a jump's arc peaking at `jump.peak` tiles, which is Close View's drawn jump,
// CLOSE_VIEW_LEAP.arcPeak × OUTDOOR.terrain.level, and the robot's boost lift) plus her chest, scaled for a taller form by its
// drawn head over `heroHead` (the drawn hero, 1.38 tiles); the drone's rockets leave the drone. A flying foe's chest is the
// middle of its drawn body (actor-presentation.ts actorPresentation), `flier.fallback` tiles with no profile, so a rise
// below it does not hide it.
export const RANGED_OCCLUSION = Object.freeze({
  closeViewOnly: true,
  hostile: false,
  chest: .66,
  waist: .45,
  lane: .35,
  slopeLevel: 1,
  heroHead: 1.38,
  jump: Object.freeze({ peak: .864 }),
  flier: Object.freeze({ fallback: 1 }),
  lob: Object.freeze({ apexPerTile: .25, minApex: 1 }),
  pierce: Object.freeze({ carbine: "full" }),
});
// The reach of a tool range entry, in tiles (`unlimited` for an unlimited one).
export const toolRange = (key) => { const r = TOOL_RANGE[key]; return r === "unlimited" ? TOOL_RANGE.unlimited : Number(r?.range) || 0; };
// How visible a ranged shot still is (1, shrinking to 0 over the last `fade` tiles of a Spindle leg). Drawing only.
export function shotFade(p) {
  const L = Number(p?.legRange); if (!(L > 0)) return 1;
  const f = TOOL_RANGE["lumen-spindle"].fade, left = L - (Number(p.legDist) || 0);
  return Math.max(0, Math.min(1, left / f));
}
// A lobbed shell's height (tiles above the drawn ground it left from) at `u` = age / its planned flight `span` (seconds).
export function shotClearance(p) {
  const O = RANGED_OCCLUSION; if (p?.path !== "grenade") return O.chest;
  const span = Number(p.lobSpan) > 0 ? Number(p.lobSpan) : Math.max(1e-3, (Number(p.age) || 0) + Math.max(0, Number(p.life) || 0));
  const u = Math.max(0, Math.min(1, (Number(p.age) || 0) / span)), apex = Math.max(O.lob.minApex, O.lob.apexPerTile * (Number(p.speed) || 0) * span);
  return O.chest * (1 - u) + apex * 4 * u * (1 - u);
}
// The sight line's drawn height at (x, y): `los` is [x0, y0, z0, x1, y1, z1], chest to chest; level past either end.
export function sightLineZ(los, x, y) {
  const dx = los[3] - los[0], dy = los[4] - los[1], L = dx * dx + dy * dy;
  const f = L > 1e-9 ? Math.max(0, Math.min(1, ((x - los[0]) * dx + (y - los[1]) * dy) / L)) : 0;
  return los[2] + (los[5] - los[2]) * f;
}
// Whether ground whose drawn top is `top` stops a shot whose sight line stands at `line` there: it reaches the waist.
export const sightBlocked = (top, line) => top > line - (RANGED_OCCLUSION.chest - RANGED_OCCLUSION.waist) + 1e-9;
// Whether occlusion lets this shot pass through terrain regardless (a fully charged Carbine beam; "charged": any charge).
export const shotPiercesTerrain = (p) => { const m = RANGED_OCCLUSION.pierce.carbine; return p?.carbine === true && (m === "full" ? Number(p.charge) >= 1 - 1e-9 : m === "charged" && p.carbineCharged === true); };
// The rifle (tool balance pass, Tim 2026-12-04: "much higher single-target damage... every shot pierces everything... the charged
// shot is the big hit, a critical kill shot"): `base` 30 -> 54 and `bonus` 2.7 -> 4.86 (1.8x a tap: about 150 a second tapping
// one foe at level 15, Finesse 10); `charge.min`/`max` 1.3/2.4 -> 1.5/3 (a full charge, released and charged again as fast as the
// cadence allows, about 200 a second); and `pierce`: every beam (tap or charge, its Echo, fan and clone copies) passes through
// every foe in its line (a count no line reaches; was 0 for a tap and up to `charge.pierce` 2 for a full charge).
export const CARBINE = {
  channel: "magic", // game.ts toolBonus channel; the stat is items.ts TOOL_SCALING.carbine ("stamina")
  base: 54, bonus: 4.86,
  range: 16, speed: 80, cadence: 1.05,
  pierce: 999, // every foe in the line
  // `firstChain` (with `pierce`): a beam's Chain arcs (and Storm Lattice's bursts, which ride on them) leap from the first foe it
  // strikes only; every foe it passes through takes the full beam and every other glyph (Volatile's burst, Ignite, Leech, Heavy's
  // stagger, Tether, Still). With arcs from every foe as well, a five-foe line took about ×10 a lone foe's damage with Chain, Heavy
  // and Volatile (7,564 a second at level 15; 11,173 awakened), past the best pack tool (the awakened Rift Bombard); with this
  // rule about 4,100 (5,300 awakened).
  firstChain: true,
  // `falloff` (with `pierce`): the beam keeps this share of its damage past each foe it strikes (the first full, then ×.85, ×.72,
  // ×.61, ×.52 down a five-foe line: about 3.7 lone foes' worth). Volatile's burst rides on every foe it passes through, so a full
  // beam down a line of five took ×1.7 more than a pack tool's best (5,901 a second at level 15 with Echo, Heavy and Volatile;
  // 7,744 awakened, past the awakened Rift Bombard's 6,873 on a packed group); one foe is untouched.
  falloff: .85,
  tap: { rounds: 1 },
  charge: { grace: .2, full: 1.25, min: 1.5, max: 3, rounds: 3, restampMs: 260 },
  poseMs: 600, // the raised-carbine visual each press (and charge restamp) holds
  trace: { life: .22, max: 6, width: .07 },
  colors: { beam: "#7fe7ff", core: "#eafcff", glow: 0x7fe7ff, breath: "#9fd9e6" /* glyphs.ts GLYPHS["gathered-breath"].color: the ring's beads */ },
  messages: { full: "The Carbine releases a full charge!", release: "The Carbine releases." },
};
// The glyph context of a tool shot's hit (game.ts, the projectile hit hook): { echo } as before; a Carbine beam past its first
// foe (CARBINE.firstChain) also marks the hit `chained`, which glyphHit reads as "no Chain arcs from here". The beam is marked on
// its first hit (`carbineStruck`; its Echo, fan and clone copies are made before it strikes, so each is marked on its own). Four
// fixed records: no allocation.
const SHOT_CTX = Object.freeze({ plain: Object.freeze({ echo: false }), echo: Object.freeze({ echo: true }), passed: Object.freeze({ echo: false, chained: true }), passedEcho: Object.freeze({ echo: true, chained: true }) });
export function carbineProcCtx(shot) {
  if (!shot?.carbine || !CARBINE.firstChain) return shot?.echo ? SHOT_CTX.echo : SHOT_CTX.plain;
  if (!shot.carbineStruck) { shot.carbineStruck = true; return shot.echo ? SHOT_CTX.echo : SHOT_CTX.plain; }
  return shot.echo ? SHOT_CTX.passedEcho : SHOT_CTX.passed;
}
// How full a charge held `held` s is: 0 below the grace, 1 at `full` and past it.
export const carbineFill = (held) => { const C = CARBINE.charge, h = Number(held) || 0; return h < C.grace ? 0 : Math.max(0, Math.min(1, (h - C.grace) / (C.full - C.grace))); };
export const carbineCharged = (held) => (Number(held) || 0) >= CARBINE.charge.grace;
// The beam's multiple of a tap after a hold of `held` s (1 for a tap, below the grace).
export const carbineShare = (held) => { const C = CARBINE.charge, k = carbineFill(held); return carbineCharged(held) ? C.min + (C.max - C.min) * k : 1; };
// A Carbine beam has struck a foe and passes on (game.ts, the end of the projectile hit hook): it keeps CARBINE.falloff of its
// damage. Any other shot is untouched.
export function carbineThrough(shot) { if (shot?.carbine && !shot.hostile && CARBINE.falloff < 1) shot.damage = Math.max(1, Math.round(shot.damage * CARBINE.falloff)); }
export const carbinePierce = (_held = 0) => CARBINE.pierce; // tool balance pass 2026-12-04: every beam, tap or charge, pierces every foe in its line
// Rounds a beam takes: 1 for a tap, 2 up to half full, 3 past half.
export const carbineRounds = (held) => carbineCharged(held) ? 1 + Math.ceil(carbineFill(held) * (CARBINE.charge.rounds - 1) - 1e-9) : CARBINE.tap.rounds;
// The hold (s) that `paid` rounds can afford for a charge held `held` s: the same hold, or less when fewer rounds were paid.
export function carbineAffordedHold(held, paid) {
  const C = CARBINE.charge, k = carbineFill(held), max = Math.max(0, (Math.floor(Number(paid) || 0) - 1) / (C.rounds - 1));
  if (!carbineCharged(held) || k <= max) return Number(held) || 0;
  return max <= 0 ? 0 : C.grace + max * (C.full - C.grace);
}
// A tap's damage before glyphs and the charge: (base + bonus × `toolBonus`, game.ts toolBonus(CARBINE.channel)) × armor's
// spell damage (`spellDamage`) × the magic buff's 1.4 while it runs, as any magic shot.
export function carbineBase(toolBonus, spellDamage = 0, magicBuff = false) {
  return (CARBINE.base + CARBINE.bonus * (Number(toolBonus) || 0)) * (1 + (Number(spellDamage) || 0)) * (magicBuff ? 1.4 : 1);
}

// The Carbine with the Shadow Clone out (Tim, 2026-11-14: "when you have the Shadow Clone out, the Shadow Clone will charge its
// blast with you. So when you charge your blast, the Shadow Clone charges its blast, and it'll increase its damage also").
// - While the clone stands out (late-spells.ts SHADOW_CLONE; not while it is being placed, not the Shadow Boxing echo) and the
//   Wayfarer holds a Carbine charge, the clone holds its own charge beside hers (game.ts carbine.charge.clone: the seconds it
//   has charged with her, so a clone cast mid-charge starts from nothing). It glows at the clone's muzzle `muzzle` tiles out,
//   the Wayfarer's charge glow in the clone's violet (`colors`), in the standard view and Close View.
// - On release the clone fires its own beam from where it stands at SHADOW_CLONE.share of a beam of its own charge: a tap
//   gives the clone's small tap copy, a full charge its full beam. It aims at the Wayfarer's foe (the lock, else the foe her
//   beam is aimed down); if its line to that foe is walled off, at the nearest foe it can see within `cone` of her aim (cos of
//   the half-angle) and the Carbine's reach; else along her aim. In Close View its shot leaves from the clone's own ground.
// - Charging together strengthens both beams: × (1 + `bonus` × how full the clone's charge was), so a tap gains nothing
//   and a full charge × (1 + bonus) on both. With no clone out nothing changes.
// - The clone's charge ends with hers (release, stagger, putting the Carbine away, falling), and is cancelled the moment the
//   clone ends or is stepped into. Runtime only (never saved): a reload starts with no charge, as the Wayfarer's does.
export const CLONE_CARBINE = Object.freeze({
  bonus: .15,
  cone: .7,
  muzzle: .42,
  colors: Object.freeze({ beam: "#b48cff", core: "#f1e8ff", glow: 0xb48cff, flash: 0xf1e8ff }),
});
// The multiple both beams take when the clone charged `cloneHeld` s with the Wayfarer (null: no clone out): 1 for a tap.
export const cloneCarbineBoost = (cloneHeld) => cloneHeld == null ? 1 : 1 + CLONE_CARBINE.bonus * carbineFill(cloneHeld);
// The clone's beam as a part of the Wayfarer's (before SHADOW_CLONE.share): its own charge's share over hers (1 when equal).
export const cloneCarbineRatio = (held, cloneHeld) => carbineShare(cloneHeld ?? 0) / carbineShare(held);

// Continuous Assault (Tim, 2026-11-12: "there can be a passive for the Carbine called Continuous Assault: when you charge up
// and fire the beam, three lasers come down from the sky and track into the enemy, boom boom boom, similar to the Hammerfall").
// A Lattice tool form (lattice-fields.ts TOOL_FORMS["continuous-assault"]) that does nothing unless the Carbine is held.
// - A charged beam released at least `threshold` full calls a volley: on the beam's first foe (the moment it strikes), or,
//   if it strikes none, the foe nearest where it ended within `seek` tiles (else that point itself).
// - `count` sky lasers come down there, the first `lead` s after the volley is called, then one every `gap` s: Hammerfall's
//   strike from above (an effect with a delay, then one blow), each tracking its foe until it lands (sliding at up to `track`
//   tiles/s). A foe that falls first hands the laser to the nearest foe within `seek` of it, else it lands where it is.
// - Each lands a blow on every foe within `radius` tiles for `share` × the charged beam's damage (so it grows with Finesse,
//   the charge, glyph damage and an empowered round), carrying no glyph procs (like Sunburst shards).
// - Bounded: one volley per charged release (not its Echo, clone or fan copies); at most `maxLive` lasers at once, held in a
//   fixed pool (game.carbine.lances) that is reused, never grown; a volley past that calls only the room left.
// - Drawn (tool-forms.ts drawCarbine): a dashed cyan ring where each will land, then a beam from the top of the screen down
//   onto it with an impact ring and a short scorch; in Close View a column of light from high above with a flash at its foot
//   (close-view.ts), the ring and scorch on the floor.
export const CONTINUOUS_ASSAULT = {
  key: "continuous-assault",
  threshold: .5, count: 5 /* 3 -> 5, tool balance pass 2026-12-04 */, lead: .2, gap: .2,
  share: .5, radius: 1, seek: 3, track: 12,
  life: .45, // s the impact ring and scorch stay after the blow
  maxLive: 10, // two volleys (9 -> 10 with `count` 5: a charged release can come every ~1.2 s with Swift and Gathered Breath)
  height: 7, width: .11, // Close View column: tiles above the floor, half-width
  colors: { beam: "#7fe7ff", core: "#eafcff", ring: "#7fe7ff", scorch: "#0d2a33", glow: 0x7fe7ff, flash: 0xeafcff },
};
// Whether a release held `held` s calls a volley.
export const assaultCharged = (held) => carbineCharged(held) && carbineFill(held) >= CONTINUOUS_ASSAULT.threshold;

// The Kill Shot (Tim, 2026-12-28: "I'm missing a beam, a kill shot, from a distance... there's no finishing blow... I want the
// Carbine to be: you can charge it and just kill something... a kill button"). The Carbine's tier past its full charge.
// - Input: hold the Tool button `hold` s (real time from the press: Gathered Breath quickens the full charge, not this). Taps and
//   every hold up to the full charge are unchanged; from `sight` s (just past the full charge and its cap) the Kill Shot's sight
//   comes up while it is ready: a thin line from the muzzle to the foe it has taken (her lock, else the nearest foe she can see
//   within `range`), or to the first wall along her aim, thickening as the charge fills; the screen's edges darken and the
//   frame narrows (two bars, `look.bars` of the height when full). Let go
//   before `hold` s and the full charge fires as always; let go after and the Kill Shot fires instead. On cooldown the hold is
//   the Carbine's as before (no sight, no Kill Shot).
// - The shot: one piercing beam of light, `speed` tiles/s out to `range` tiles, `width` tiles either side of its line. Walls
//   stop it (as every Carbine beam). It strikes at most `maxTargets` foes, and costs no rounds (its price is the cooldown).
// - Ordinary foes and elites: killed outright.
// - Bosses (monster-pack.ts staggerClass "boss" or "revenant", and the arena bosses below): `boss.share` of their maximum health
//   plus `beam` × a full-charge beam of her own Carbine (Finesse, glyph damage, armour, as carbineFire), never lethal; a boss at
//   or under `boss.execute` of its health when the beam lands is executed. World beasts (monster-pack.ts worldBossPaced: the
//   roaming world bosses and the great rooms' beasts) take `beast` instead: their fights are the long hunts, so a smaller bite.
//   Measured (a Carbine build, Finesse, Echo Echo Volatile Chain Heavy, full-charge loop, the Kill Shot fired as it comes ready):
//   a boss tuned to 60 / 90 / 120 s falls in 55 / 74 / 94 s (was proposed at 10% and 12%: 50 / 74 / 84 s, a third off the
//   two-minute fights); a world beast in 60 / 84 / 105 s. The execute is most of it: once under the line the boss waits for the
//   next Kill Shot, so the cooldown sets the pace of the finish, not a damage race.
// - Phase gates are never skipped (tool-carbine.ts killShotGate): a boss with a phase still to come takes the chunk only down to
//   that phase's threshold, and is never executed until every phase has run.
// - No glyph procs, Echo copies, awakened fan, clone beam, Continuous Assault volley or on-hit window extras ride on it (it is
//   the one blow, not a rotation piece); its kills are ordinary kills (loot, experience and no-loot rules as any blow).
// - Cooldown `cooldown` s, shown on the Tool button (a bar along its top) and on the TOOL line; game.killShotReadyAt is a game
//   clock (GAME_CLOCKS: a pause shifts it; RESUME_GAME_CLOCKS: saved as time left and restored, as the tool's other cooldowns).
// - Drawn (drawKillShot, both views; close-view.ts lifts the sight and the beam to chest height): a white-red glow and ring at the
//   muzzle, the sight, then a bright beam (glow, body and white core), a brief white flash over the screen (never with reduced
//   motion or safe mode), an impact burst on each foe struck and a scorched streak on the floor that fades over `look.scorch` s.
//   Fixed records (game.carbine.kill): nothing is allocated a frame.
export const KILL_SHOT = Object.freeze({
  hold: 2.5, sight: 1.45, cooldown: 20, range: 22, speed: 330, width: .3, maxTargets: 8,
  boss: Object.freeze({ share: .08, execute: .1, beam: 1 }),
  beast: Object.freeze({ share: .05, execute: .07, beam: 1 }),
  // Boss flags past staggerClass that also take the boss rule (never killed outright).
  bossFlags: Object.freeze(["pentBoss", "pentFinaleBeast", "buildingGuardian", "stalker", "worldBoss", "domainBoss"]),
  sightEvery: .1, // s between the sight's traces (its target and wall)
  look: Object.freeze({ beam: .32, scorch: 2.6, flash: .14, impact: .42, vignette: .55, bars: .055, sight: Object.freeze([.018, .09]), width: Object.freeze({ glow: .62, body: .26, core: .09 }),
    colors: Object.freeze({ sight: "#ff5d73", sightCore: "#ffd9de", glow: "#6fe3ff", body: "#c9f8ff", core: "#ffffff", scorch: "#1c1410", ember: "#ffb35c", impact: "#ffffff", ring: "#ff8a9a", vignette: "8,6,14",
      glowGL: 0x6fe3ff, bodyGL: 0xc9f8ff, coreGL: 0xffffff, sightGL: 0xff5d73, ringGL: 0xff8a9a }) }),
  messages: Object.freeze({ ready: "Kill Shot ready.", sight: "Kill Shot: let go to fire.", fire: "Kill Shot!", execute: "Kill Shot: executed!", gate: "Kill Shot: it holds at the edge of its next phase." }),
});
// How far into the Kill Shot's charge a hold of `long` s is: 0 until the sight, 1 once it is ready to fire.
export const killShotFill = (long) => { const K = KILL_SHOT, h = Number(long) || 0; return h <= K.sight ? 0 : Math.min(1, (h - K.sight) / (K.hold - K.sight)); };
export const killShotHeld = (long) => (Number(long) || 0) >= KILL_SHOT.hold - 1e-9;

// Release 643 (Tim: "I like the great sword, the shuriken and the great axe better"): the blades, by `blade`; 649: in Tim's order.
export const SWEEP_BLADES = ["greatsword", "greataxe", "shuriken"];
function sweepBlade(ctx, x, y, a, s, i, spinAt) {
  const kind = SWEEP_BLADES[i % SWEEP_BLADES.length];
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = "#ffd23f2e"; ctx.beginPath(); ctx.arc(0, 0, s * .24, 0, 7); ctx.fill();
  ctx.strokeStyle = "#4d555e"; ctx.lineWidth = Math.max(1, s * .025);
  if (kind === "shuriken") { ctx.rotate(spinAt * 14); ctx.fillStyle = "#c9d1d8"; ctx.beginPath(); for (let k = 0; k < 4; k++) { const r = k * Math.PI / 2; ctx.lineTo(Math.cos(r) * s * .26, Math.sin(r) * s * .26); ctx.lineTo(Math.cos(r + Math.PI / 4) * s * .07, Math.sin(r + Math.PI / 4) * s * .07); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(0, 0, s * .045, 0, 7); ctx.fill(); }
  else if (kind === "greataxe") { ctx.rotate(a); ctx.fillStyle = "#5a3d22"; ctx.fillRect(-s * .3, -s * .025, s * .52, s * .05); ctx.fillStyle = "#d9e0e6"; ctx.beginPath(); ctx.moveTo(s * .14, -s * .02); ctx.quadraticCurveTo(s * .32, -s * .2, s * .2, -s * .24); ctx.lineTo(s * .22, s * .24); ctx.quadraticCurveTo(s * .32, s * .2, s * .14, s * .02); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#ffd23f"; ctx.fillRect(s * .1, -s * .03, s * .04, s * .06); }
  else { ctx.rotate(a); ctx.fillStyle = "#e3e8ec"; ctx.beginPath(); ctx.moveTo(s * .42, 0); ctx.lineTo(s * .06, -s * .06); ctx.lineTo(-s * .12, -s * .05); ctx.lineTo(-s * .12, s * .05); ctx.lineTo(s * .06, s * .06); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#8a6a3a"; ctx.fillRect(-s * .16, -s * .12, s * .04, s * .24); ctx.fillRect(-s * .28, -s * .025, s * .12, s * .05); ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(-s * .3, 0, s * .03, 0, 7); ctx.fill(); }
  ctx.restore();
}
// A rounded rectangle drawn with arcs, so it works where ctx.roundRect is missing (older Safari and Chrome).
function rounded(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// Pure presentation from actual producer events. Repositioning remains instantaneous;
// a punch is already resolved at punchAt, so its visible motion starts extended.
export function golemPresentation(g, now) {
  if (!g || now < g.start) return null;
  const up=g.sinkAt?Math.max(0,1-(now-g.sinkAt)/(GOLEM.sink*1000)):Math.max(0,Math.min(1,(now-g.start)/(GOLEM.rise*1000)));
  const age=now-(g.punchAt??-1e9),recover=age>=0&&age<GOLEM.gap*1000;
  return {kind:'corridorGolem',x:g.x,y:g.y+.32,supportX:g.x,supportY:g.y,
    scale:1.05/1.49,lift:(up-1)*1.05,yaw:(g.face||1)<0?Math.PI:0,
    pose:recover?'fist':'idle',amount:recover?age/(GOLEM.gap*1000):0,
    fistStep:(GOLEM.punches-g.punches)%2===0?2:1,pace:0,alpha:up>0?1:0};
}
// The golem: a squat stone figure with yellow sigil eyes, rising out of the floor and sinking back.
export function drawGolem(ctx, game, toScreen, s, clock = game.lastUpdateNow || 0, shadow = true, g = game.golem) {
  const now = clock; if (!g || now < g.start) return;
  const up = g.sinkAt ? Math.max(0, 1 - (now - g.sinkAt) / (GOLEM.sink * 1000)) : Math.min(1, (now - g.start) / (GOLEM.rise * 1000)), [x, y] = toScreen(g), H = s * 1.05 * up, W = s * .75, f = g.face || 1;
  if(shadow){ctx.fillStyle = "#00000033"; ctx.beginPath(); ctx.ellipse(x, y + s * .3, W * .7, s * .16, 0, 0, 7); ctx.fill();}
  ctx.save(); try { ctx.beginPath(); ctx.rect(x - s, y + s * .32 - s * 1.6, s * 2, s * 1.6); ctx.clip(); // below the floor line it is still in the ground
  const top = y + s * .32 - H; ctx.fillStyle = "#857a68"; ctx.strokeStyle = "#3f382e"; ctx.lineWidth = 2;
  for(const side of [-1,1]){ctx.beginPath();rounded(ctx,x+side*s*.19-s*.15,y+s*.32-s*.18*up,s*.3,s*.18*up,s*.035);ctx.fill();ctx.stroke();}
  ctx.beginPath(); rounded(ctx, x - W / 2, top + s * .22, W, H, s * .12); ctx.fill(); ctx.stroke(); // body
  ctx.beginPath(); rounded(ctx, x - W * .3, top, W * .6, s * .3, s * .08); ctx.fill(); ctx.stroke(); // head
  const pose=golemPresentation(g,now),drive=pose.pose==='fist'?(1-pose.amount)*(1-pose.amount):0;
  const fx = x + f * (W / 2 + s * (.08 + .24 * drive)); ctx.beginPath(); ctx.arc(fx, top + s * .5, s * .17, 0, 7); ctx.fill(); ctx.stroke(); // the fist
  ctx.fillStyle = "#ffd23f"; ctx.fillRect(x - W * .18, top + s * .1, s * .07, s * .06); ctx.fillRect(x + W * .18 - s * .07, top + s * .1, s * .07, s * .06); // sigil eyes
  } finally { ctx.restore(); } // the clip never outlives the golem, whatever happens while drawing it
}

// Mirage of Blades in Close View: presentation only. The projectile (game.ts mirageThrow) owns its path, speed,
// hits and life; this reads its position and age. `lift` is the flying height above the floor (chest height),
// `spin` its turn rate (MIRAGE.spin, as the standard view's rotor), `shadow` the floor shadow's radius.
// `tilt` (2026-11-14, Tim): degrees the spinning blade's face is tipped up toward the camera from flat, so its outline reads
// from the low Close View camera (close-view-sweep-gear.ts writeMirageBladeModel); it still spins in its own plane.
export const MIRAGE_BLADE_VIEW = Object.freeze({ lift: .82, shadow: .34, scale: 1, tilt: 40, kinds: Object.freeze(['mirageSword', 'mirageAxe', 'mirageShuriken']) /* SWEEP_BLADES order (close-view-sweep-gear.ts MIRAGE_BLADE_MODELS) */ });
export function mirageBladePresentation(p) {
  if (!p?.mirage || p.dead || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  const age = Number.isFinite(p.age) ? Math.max(0, p.age) : 0, scale = MIRAGE_BLADE_VIEW.scale * (Number.isFinite(p.scale) && p.scale > 0 ? Math.min(3, p.scale) : 1);
  return { kind: MIRAGE_BLADE_VIEW.kinds[(Number(p.blade) || 0) % MIRAGE_BLADE_VIEW.kinds.length] /* 2026-11-14: Standard View's own blade (sweepBlade), in 3D */, x: p.x, y: p.y, supportX: p.x, supportY: p.y, lift: MIRAGE_BLADE_VIEW.lift, yaw: (age * MIRAGE.spin) % (Math.PI * 2), scale, pose: 'idle', pace: 0, phase: 0, amount: 0 };
}
export function drawToolForms(ctx, game, toScreen, s, t, capture = null) {
  const clock=capture?.now??game.lastUpdateNow??0;
  for(const g of game.golems||[]){ // the Hammerfall's twin golems (at most GOLEM.count)
    const captured=clock>=g.start&&capture?.captureActor?.({source:g,x:g.x,y:g.y+.32,height:1.5,
      draw:(c,unit)=>drawGolem(c,game,q=>[q.x*unit,q.y*unit],unit,clock,false,g),
      sample:(now)=>golemPresentation(g,now)});
    if(captured){const [x,y]=toScreen(g);ctx.fillStyle='#00000033';ctx.beginPath();ctx.ellipse(x,y+s*.3,s*.75*.7,s*.16,0,0,7);ctx.fill();}
    else drawGolem(ctx, game, toScreen, s, game.lastUpdateNow || 0, true, g);
  }
  for (const fx of game.effects) if (fx.fireBurst && fx.life > 0) { const [x, y] = toScreen(fx), k = 1 - fx.life / .32, R = fx.radius * s * (.5 + .6 * k); const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(255,236,160,${.9 * (1 - k)})`); g.addColorStop(.5, `rgba(255,128,40,${.7 * (1 - k)})`); g.addColorStop(1, "rgba(160,40,10,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); } // release 547: Fire Burst's flame
  { // Sunburst Ricochet's shards: one path for all of them (they are many and small); streaks only at full motion and quality
    const pr = game.presentation || {}, still = pr.reduceMotion || pr.safeMode || pr.effectiveQuality === "low"; let any = false;
    ctx.strokeStyle = "#ffe39a"; ctx.fillStyle = "#ffe39a"; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath();
    for (const p of game.projectiles) if (p.shard && !p.dead) { const [x, y] = toScreen(p); any = true;
      if (still) { const r = Math.max(1.5, s * .07); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); }
      else { const k = s * .22 * Math.min(1, (p.age || 0) * 12 + .4); ctx.moveTo(x, y); ctx.lineTo(x - p.dx * k, y - p.dy * k); } }
    if (any) { if (still) ctx.fill(); else ctx.stroke(); }
    // Trick Shot (TRICK_SHOT.trail): a homing shard draws as a short white-hot head over a fading curved trail, bent by its own
    // turn (p.bend), back along where it came. Two paths for all of them; no allocation. Still: the dots above only.
    if (any && !still) { const T = TRICK_SHOT.trail; let homing = false;
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (const p of game.projectiles) if (p.shard && !p.dead && p.trick === 2) { homing = true; const [x, y] = toScreen(p);
          if (pass === 1) { const k = s * T.head; ctx.moveTo(x + p.dx * s * .03, y + p.dy * s * .03); ctx.lineTo(x - p.dx * k, y - p.dy * k); continue; }
          const seg = T.len / T.segs, bend = Number(p.bend) || 0, sp = Math.max(1, Number(p.speed) || 1); let a = Math.atan2(p.dy, p.dx), px = x, py = y; ctx.moveTo(px, py);
          for (let i = 0; i < T.segs; i++) { a -= bend * seg / sp; px -= Math.cos(a) * seg * s; py -= Math.sin(a) * seg * s; ctx.lineTo(px, py); } }
        if (!homing) break;
        if (pass === 0) { ctx.strokeStyle = "rgba(255,196,84,.5)"; ctx.lineWidth = Math.max(2, s * T.width * 1.6); }
        else { ctx.strokeStyle = "#fffbe8"; ctx.lineWidth = Math.max(1.5, s * T.width); }
        ctx.stroke();
      } }
  }
  drawCarbine(ctx, game, toScreen, s, t, capture);
  for (const fx of game.effects) if (fx.kind === "golem-punch" && fx.life > 0) { const [x, y] = toScreen(fx); ctx.strokeStyle = "#e8d3a2"; ctx.lineWidth = 3; ctx.globalAlpha = Math.min(1, fx.life * 5); ctx.beginPath(); ctx.arc(x, y, fx.radius * s * (1.1 - fx.life * 2), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  for (const p of game.projectiles) {
    if (p.dead) continue;
    if (p.mirage) { const [x, y] = toScreen(p), k = MIRAGE.size * (p.scale || 1), spin = (p.age || 0) * MIRAGE.spin; // release 649: a rotor of steel
      // Close View (Tim, 2026-11-12): the blade flies through the air as a spinning 3D blade at chest height
      // (mirageBladePresentation); the floor keeps only its shadow. Elsewhere the flat rotor below, as before.
      if (capture?.captureActor?.({ source: p, x: p.x, y: p.y, lift: MIRAGE_BLADE_VIEW.lift, height: MIRAGE_BLADE_VIEW.lift + .4,
        draw: (c, unit) => { c.save(); c.translate(p.x * unit, p.y * unit); c.scale(k, k); sweepBlade(c, 0, 0, spin, unit, p.blade || 0, p.age || 0); c.restore(); },
        sample: () => mirageBladePresentation(p) })) {
        ctx.fillStyle = "#0000002e"; ctx.beginPath(); ctx.ellipse(x, y, s * MIRAGE_BLADE_VIEW.shadow * (p.scale || 1), s * MIRAGE_BLADE_VIEW.shadow * .45 * (p.scale || 1), 0, 0, 7); ctx.fill(); continue; }
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.strokeStyle = "#ffffff26"; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(0, 0, s * .38, 0, 7); ctx.stroke(); sweepBlade(ctx, 0, 0, spin, s, p.blade || 0, p.age || 0); ctx.restore(); }
    else if (p.fireBomb && !capture?.has?.(p)) { const [x, y] = toScreen(p), r = s * .2, spin = (p.age || 0) * 9; // release 547: a cinder shell, cracked and glowing
      ctx.fillStyle = "#ff7a2a33"; ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, 7); ctx.fill();
      ctx.fillStyle = "#5a2416"; ctx.strokeStyle = "#2a0e08"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#ff8a2a"; ctx.lineWidth = Math.max(1.5, s * .045); ctx.beginPath(); for (const a of [spin - 1.6, spin + .5, spin + 2.6]) { ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8); } ctx.stroke(); }
    else if (p.arcWave) { const S = ARC_WAVE_SHAPE, [x, y] = toScreen(p), a = Math.atan2(p.dy, p.dx), great = p.waveHalf > 0, R = (great ? p.waveHalf / Math.sin(S.span) : (p.grow || ARC_WAVE.grow)) * s; // ARC_WAVE_ECHO: an Echo's great wave is the same crescent at its own width
      if (p.starWave) { drawStarWave(ctx, p, x, y, a, R, s, S.span, S.back, !!(game.presentation?.reduceMotion || game.presentation?.safeMode), capture); continue; } // the Sky Crash's Starfall wave: its own crest of light (sky-hammer.ts)
      ctx.strokeStyle = p.waveColor || S.color; ctx.lineWidth = s * S.line * (great ? S.greatLine : 1); /* the Sky Crash's Starfall wave: its own light */ ctx.globalAlpha = S.alpha; ctx.beginPath(); ctx.arc(x - Math.cos(a) * R * S.back, y - Math.sin(a) * R * S.back, R, a - S.span, a + S.span); ctx.stroke(); ctx.globalAlpha = 1; }
  }
}

// The Carbine (CARBINE): each flying beam as a line of light from where it left the muzzle to its head, the afterglow of beams
// just spent, and the charge as a cyan glow at the muzzle with a ring that fills as it does; then Continuous Assault's sky
// lasers (CONTINUOUS_ASSAULT). One stroke per layer; no allocation. Reduced motion and safe mode keep the glow steady.
// `capture` is set when Close View draws this onto its floor: the lasers' columns are then Close View's own (close-view.ts),
// so only their rings and scorch go on the floor.
// Gathered Breath (glyphs.ts CHARGE_GLYPH; 2026-11-25, Tim: "maybe it lowered the charge time; I couldn't tell"): one bead per
// copy set, just outside the start of a charge ring, so a ring that fills sooner reads as quickened. No allocation.
export function drawBreathBeads(ctx, x, y, R, n, color) {
  const k = Math.min(6, Math.max(0, Math.floor(Number(n) || 0))); if (!k) return;
  ctx.globalAlpha = .95; ctx.fillStyle = color; const r = Math.max(2, R * .08), o = R * 1.2;
  for (let i = 0; i < k; i++) { const a = -Math.PI / 2 - .3 * (i + .5); ctx.beginPath(); ctx.arc(x + Math.cos(a) * o, y + Math.sin(a) * o, r, 0, 7); ctx.fill(); }
}
export function drawCarbine(ctx, game, toScreen, s, t, capture = null) {
  const C = CARBINE, K = game.carbine, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode); let any = false;
  ctx.save(); try {
    ctx.lineCap = "round"; ctx.strokeStyle = C.colors.beam; ctx.globalAlpha = .55; ctx.lineWidth = Math.max(3, s * C.trace.width * 2.2); ctx.beginPath();
    for (const p of game.projectiles) if (p.carbine && !p.shadow && !p.killShot && !p.dead && Number.isFinite(p.bx)) { const [ax, ay] = toScreen({ x: p.bx, y: p.by }), [bx, by] = toScreen(p); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); any = true; }
    if (any) { ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = C.colors.core; ctx.lineWidth = Math.max(1.5, s * C.trace.width); ctx.stroke(); }
    // The clone's beams, in its violet.
    any = false; ctx.strokeStyle = CLONE_CARBINE.colors.beam; ctx.globalAlpha = .55; ctx.lineWidth = Math.max(3, s * C.trace.width * 2.2); ctx.beginPath();
    for (const p of game.projectiles) if (p.carbine && p.shadow && !p.dead && Number.isFinite(p.bx)) { const [ax, ay] = toScreen({ x: p.bx, y: p.by }), [bx, by] = toScreen(p); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); any = true; }
    if (any) { ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = CLONE_CARBINE.colors.core; ctx.lineWidth = Math.max(1.5, s * C.trace.width); ctx.stroke(); }
    if (K?.traces) for (const q of K.traces) if (q.life > 0) { const a = q.life / C.trace.life, [ax, ay] = toScreen({ x: q.x0, y: q.y0 }), [bx, by] = toScreen({ x: q.x1, y: q.y1 });
      ctx.globalAlpha = .7 * a; ctx.strokeStyle = C.colors.beam; ctx.lineWidth = Math.max(2, s * C.trace.width * (1 + q.k) * 2); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.globalAlpha = a; ctx.fillStyle = C.colors.core; ctx.beginPath(); ctx.arc(bx, by, s * (.12 + .1 * q.k) * a, 0, 7); ctx.fill(); }
    const c = K?.charge; if (c && carbineCharged(c.held)) { const k = carbineFill(c.held), P = game.player, o = { x: P.x + .5 + c.dir.x * .42, y: P.y + .45 + c.dir.y * .42 }, [x, y] = toScreen(o), pulse = still ? 1 : 1 + .12 * Math.sin(t * 18), R = s * (.12 + .2 * k) * pulse;
      ctx.globalAlpha = .35 + .3 * k; ctx.fillStyle = C.colors.beam; ctx.beginPath(); ctx.arc(x, y, R * 1.8, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = C.colors.core; ctx.beginPath(); ctx.arc(x, y, R * .6, 0, 7); ctx.fill();
      const [px, py] = toScreen({ x: P.x + .5, y: P.y + .45 }); ctx.strokeStyle = k >= 1 ? C.colors.core : C.colors.beam; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, s * .58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
      drawBreathBeads(ctx, px, py, s * .58, game.chargeGlyphs?.() || 0, C.colors.breath); }
    // The Shadow Clone charging with her (CLONE_CARBINE): the same glow and ring at its muzzle, in its violet.
    const q = game.cloneCarbineGlow?.(); if (q) {
      const V = CLONE_CARBINE.colors, [x, y] = toScreen(q), pulse = still ? 1 : 1 + .12 * Math.sin(t * 18 + 1.3), R = s * (.12 + .2 * q.k) * pulse;
      ctx.globalAlpha = .35 + .3 * q.k; ctx.fillStyle = V.beam; ctx.beginPath(); ctx.arc(x, y, R * 1.8, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = V.core; ctx.beginPath(); ctx.arc(x, y, R * .6, 0, 7); ctx.fill();
      const [cx, cy] = toScreen({ x: q.cx, y: q.cy }); ctx.strokeStyle = q.k >= 1 ? V.core : V.beam; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, s * .58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q.k); ctx.stroke(); }
    drawAssault(ctx, game, toScreen, s, capture);
    drawKillShot(ctx, game, toScreen, s, t, capture);
  } finally { ctx.restore(); }
}
// The Kill Shot (KILL_SHOT; tool-carbine.ts game.carbine.kill): its scorched streak and impact bursts on the floor; then, in the
// standard view only (Close View lifts them to chest height, close-view.ts), its charge glow and ring, the sight and the beam.
// `capture`: Close View's floor pass. A few strokes; one scratch point; no allocation.
const KS_PT = { x: 0, y: 0 };
const ksAt = (toScreen, x, y) => { KS_PT.x = x; KS_PT.y = y; return toScreen(KS_PT); };
export function drawKillShot(ctx, game, toScreen, s, t, capture = null) {
  const X = game.carbine?.kill; if (!X) return; const L = KILL_SHOT.look, C = L.colors, B = X.beam, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.lineCap = "round"; const fy = capture ? .3 : 0; // Close View's floor: along the bodies' line (close-view.ts footY, .3 below the game's centre line)
  if (B.scorch > 0) { const a = B.scorch / L.scorch, [ax, ay] = ksAt(toScreen, B.x0, B.y0 + fy), [bx, by] = ksAt(toScreen, B.x1, B.y1 + fy);
    ctx.globalAlpha = .75 * Math.min(1, a * 1.8); ctx.strokeStyle = C.scorch; ctx.lineWidth = Math.max(3, s * .28); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    if (a > .4) { ctx.globalAlpha = .9 * (a - .4) / .6; ctx.strokeStyle = C.ember; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke(); } } // the streak still glowing
  for (const H of X.hits) if (H.life > 0) { const k = H.life / L.impact, [x, y] = ksAt(toScreen, H.x, H.y + fy), R = s * (H.boss ? .9 : .6) * (1.25 - .8 * k);
    ctx.globalAlpha = k; ctx.strokeStyle = C.ring; ctx.lineWidth = Math.max(2, s * .08 * k); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
    if (!capture) { ctx.globalAlpha = .9 * k; ctx.fillStyle = C.impact; ctx.beginPath(); ctx.arc(x, y, s * .3 * k, 0, 7); ctx.fill(); } }
  if (capture) { ctx.globalAlpha = 1; return; }
  const S = X.sight, c = game.carbine?.charge;
  if (S.on && c) { const k = S.k, P = game.player, [px, py] = ksAt(toScreen, P.x + .5, P.y + .45), [mx, my] = ksAt(toScreen, S.x0, S.y0), [ex, ey] = ksAt(toScreen, S.x1, S.y1), ready = k >= 1, pulse = still ? 1 : 1 + .15 * Math.sin(t * 22);
    ctx.globalAlpha = .4 + .5 * k; ctx.strokeStyle = C.sight; ctx.lineWidth = Math.max(1, s * (L.sight[0] + (L.sight[1] - L.sight[0]) * k)); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke(); // the sight, thickening
    if (ready) { ctx.globalAlpha = .9; ctx.strokeStyle = C.sightCore; ctx.lineWidth = Math.max(1, s * L.sight[0]); ctx.stroke(); }
    if (S.foe) { const R = s * (.5 - .18 * k) * pulse; ctx.globalAlpha = .9; ctx.strokeStyle = ready ? C.sightCore : C.sight; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ex, ey, R, 0, 7); ctx.moveTo(ex - R * 1.4, ey); ctx.lineTo(ex - R * .5, ey); ctx.moveTo(ex + R * .5, ey); ctx.lineTo(ex + R * 1.4, ey); ctx.moveTo(ex, ey - R * 1.4); ctx.lineTo(ex, ey - R * .5); ctx.moveTo(ex, ey + R * .5); ctx.lineTo(ex, ey + R * 1.4); ctx.stroke(); } // the reticle on its foe
    ctx.globalAlpha = .3 + .4 * k; ctx.fillStyle = C.sight; ctx.beginPath(); ctx.arc(mx, my, s * (.14 + .14 * k) * pulse, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = C.core; ctx.beginPath(); ctx.arc(mx, my, s * (.08 + .08 * k), 0, 7); ctx.fill(); // the charge glow, white-hot
    ctx.strokeStyle = ready ? C.core : C.ring; ctx.lineWidth = ready ? 3 : 2; ctx.beginPath(); ctx.arc(px, py, s * .78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke(); } // its ring, outside the full charge's
  if (B.life > 0) { const a = B.shot ? 1 : B.life / L.beam, [ax, ay] = ksAt(toScreen, B.x0, B.y0), [bx, by] = ksAt(toScreen, B.x1, B.y1), W = L.width, grow = .6 + .4 * a;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
    ctx.globalAlpha = .45 * a; ctx.strokeStyle = C.glow; ctx.lineWidth = Math.max(4, s * W.glow * grow); ctx.stroke();
    ctx.globalAlpha = .85 * a; ctx.strokeStyle = C.body; ctx.lineWidth = Math.max(2.5, s * W.body * grow); ctx.stroke();
    ctx.globalAlpha = a; ctx.strokeStyle = C.core; ctx.lineWidth = Math.max(1.5, s * W.core * grow); ctx.stroke();
    ctx.fillStyle = C.core; ctx.beginPath(); ctx.arc(ax, ay, s * .2 * a, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}
// The Kill Shot over the whole screen (renderer.ts, both views, after the world): while its sight is up the screen's edges close
// in (a steady vignette, deeper as it fills), and as it fires a brief white flash (none with reduced motion or safe mode).
const KS_VIG = { ctx: null, w: 0, h: 0, step: -1, g: null };
export function drawKillShotScreen(ctx, game, w, h) {
  const X = game?.carbine?.kill; if (!X || !(w > 0) || !(h > 0)) return; const L = KILL_SHOT.look, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  const k = X.sight.on && game.carbine?.charge ? Math.max(.25, X.sight.k) : 0, f = still ? 0 : X.flash / L.flash; if (!(k > 0) && !(f > 0)) return;
  ctx.save(); try {
    if (k > 0) { const step = Math.round(k * 10), V = KS_VIG; // made again only when the screen's size or the step (tenths) changes
      if (V.ctx !== ctx || V.w !== w || V.h !== h || V.step !== step) { const q = step / 10, r0 = Math.min(w, h) / 2 * (.62 - .3 * q), r1 = Math.max(w, h) / 2 * .92, g = ctx.createRadialGradient(w / 2, h / 2, r0, w / 2, h / 2, r1); g.addColorStop(0, `rgba(${L.colors.vignette},0)`); g.addColorStop(1, `rgba(${L.colors.vignette},${(L.vignette * q).toFixed(3)})`); V.ctx = ctx; V.w = w; V.h = h; V.step = step; V.g = g; }
      ctx.fillStyle = V.g; ctx.fillRect(0, 0, w, h);
      const bar = h * L.bars * k; ctx.globalAlpha = .6; ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, w, bar); ctx.fillRect(0, h - bar, w, bar); ctx.globalAlpha = 1; } // and the frame narrows, top and bottom
    if (f > 0) { ctx.globalAlpha = .5 * Math.min(1, f); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); }
  } finally { ctx.restore(); }
}
// Continuous Assault's lasers (effects of kind "assault-lance"; game.ts assaultVolley). Hammerfall's pattern, in cyan: a dashed
// ring where it will land while it waits; a laser from the top of the screen coming down over the last `lead` s (the standard
// view only); then, struck, the full laser fading, an impact ring opening and a scorch on the floor.
function drawAssault(ctx, game, toScreen, s, capture) {
  const A = CONTINUOUS_ASSAULT;
  for (const fx of game.effects) {
    if (fx.kind !== "assault-lance" || !(fx.life > 0)) continue;
    const [x, y] = toScreen(fx), R = fx.radius * s, top = Math.min(0, y - s * 8);
    if (fx.delay > 0) {
      ctx.globalAlpha = .75; ctx.strokeStyle = A.colors.ring; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      const fall = 1 - Math.min(1, fx.delay / A.lead);
      if (!capture && fall > 0) { const head = top + (y - top) * fall; ctx.globalAlpha = .35 + .45 * fall; ctx.strokeStyle = A.colors.beam; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, head); ctx.stroke();
        ctx.globalAlpha = 1; ctx.fillStyle = A.colors.core; ctx.beginPath(); ctx.arc(x, head, s * .1, 0, 7); ctx.fill(); }
      continue;
    }
    const k = Math.max(0, Math.min(1, fx.life / A.life));
    ctx.globalAlpha = .55 * k; ctx.fillStyle = A.colors.scorch; ctx.beginPath(); ctx.ellipse(x, y, R * .55, R * .38, 0, 0, 7); ctx.fill(); // the scorch
    if (!capture) { ctx.globalAlpha = k; ctx.strokeStyle = A.colors.beam; ctx.lineWidth = Math.max(3, s * .22 * k); ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = A.colors.core; ctx.lineWidth = Math.max(1.5, s * .08 * k); ctx.stroke(); }
    ctx.globalAlpha = k; ctx.strokeStyle = A.colors.core; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R * (1.15 - .45 * k), 0, 7); ctx.stroke(); // the impact ring
    ctx.globalAlpha = .3 * k; ctx.fillStyle = A.colors.ring; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ================================================================ the Aether Orrery
// The Aether Orrery (Tim, 2026-11-04: a magic-damage tool beside the Lumen Spindle; "an orb that flies relatively fast...
// as it flies it sheds little pellets slowly in different directions... a cone of magical sparks... a big magic orb... that
// passes through enemies... if you overcharge... you can't charge again for about 6 seconds... orbs that circle... fire small
// lasers toward enemies (like drones)... a triangle of energy between them... three lasers... turn at right angles... a
// two-hit combo... the clone gets its own orb... a laser tether connects the Wayfarer and the clone").
//
// A tool (secondary slot), magic: every number below is a share of `orreryPower` (game.ts), which is spell power
// (SPELL_POWER: Focus and magic bonus, as the 739 balance pass made spells match Might) times the tool's glyph damage, the
// Pairing's and armor's spell damage. It is not Might.
// - Tap: an orb (`tap`) flies fast and bursts on the first foe; every `shedEvery` s of flight it sheds a slow pellet
//   (`pellet`) a golden angle round from the last, so a few orbs fired ahead leave a drifting field of magic behind them.
// - Hold: after `charge.grace` s a cone of sparks (`cone`) streams from the Wayfarer toward the aim, pulsing magic damage,
//   and you may walk while charging. Let go: a great orb (`big`) flies out through every foe, stronger the longer it was
//   held (full at `charge.full` s). There is no charge cooldown, but holding past `charge.max` s overloads it: the charge
//   is lost and none can start for `charge.lockout` s (taps still fire). `orreryLockUntil` is a game clock (pause/resume).
// - Circling orbs, the tool's passive (Tim, 2026-11-05: one orb with no Echo, two with one Echo, three with two; a third Echo
//   adds nothing): `halo.base` + the Echo glyphs in the tool, `halo.max` at most. The first press deploys
//   them round the Wayfarer (`halo`); they burn what they touch. While they circle, each press also makes every orb fire a
//   small laser at a foe (`drone`). Charging spreads them out: three form a triangle of energy, two a single beam, burning
//   foes inside or touching it (`beam`); one orb has no beam and only burns what it touches. Letting a charge go fires one
//   laser per orb (`cube`, three at the full tier), each at a
//   foe ahead (a different one where it can): it passes through the first foe, runs on `overshoot` tiles, then turns at right
//   angles (a square, blocky path: `minSide`, `minLeg`, `onLine`, at most `turns` corners) back through a foe (the nearest its
//   sibling lasers have not claimed, else the same one), the second hit of its combo, and ends. The orbs
//   go after `halo.idle` s without a press, on a new floor, on death and on Wayglass travel; they are not saved.
// - With a Shadow Clone up: the clone carries an orb of its own (not part of the triangle) that fires a straight laser at
//   each press and each release, striking its foe twice (`clone`); while charging, a tether of light joins you and the clone
//   and burns what it touches (`beam`). A foe touched by several beams (triangle edges, the tether) takes one pulse per beam.
// Pellets, drone lasers and pulses carry the tool's glyph damage but no glyph procs (Ignite, Leech...), and are not blows for
// the frenzy; the orb, the great orb and the right-angle lasers are full tool hits. The clone's lasers, like its copies of
// other tool shots, carry no glyph procs.
// Bounded: at most `caps` of each kind live, all inside the area's projectile cap; a frame allocates nothing but new shots.
// game.ts runs it (fireSecondary → orreryPress, update → tickOrrery, the projectile hit hook → orreryOnHit); drawOrrery draws.

const LOCKOUT = 6; // s without charging after an overload (Tim: "about 6 seconds")
export const ORRERY = {
  item: { id: "secondary-aether-orrery", name: "Aether Orrery", slot: "secondary", power: 12, tier: "rare", property: "orrery" },
  flag: "gear:aether-orrery",
  band: 13, // given once at Infinite III, like the brawler gear (APERTURE_BANDS index)
  base: 10, // its spell damage (SPELL_POWER's `damage`)
  power: .75, // game.ts orreryPower's multiple (tool balance pass, 2026-12-04: 1 -> .75; it dealt 423 a second to one foe with no glyph at level 15, far above every other tool, and 1,261 with its best three glyphs)
  tap: { share: .66, cooldown: .4, speed: 10, life: .8, grow: .12, shedEvery: .08, shedFor: .8 }, // 2026-11-14: the orb flies TOOL_RANGE's unlimited range; it sheds pellets only over its first `shedFor` s (its old `life`), so a tap's pellet field is as before
  pellet: { share: .24, speed: 2.4, life: 1.5, grow: .06, turn: 2.39996 },
  charge: { grace: .2, full: 1.6, max: 2.6, lockout: LOCKOUT, pulse: .2, paced: true },
  cone: { share: .41, range: 3.3, half: .6 },
  big: { min: 1.2, max: 3.1, speed: 7.5, life: 1.4, grow: .5 }, // `life` is the pre-2026-11-14 flight; the great orb now flies TOOL_RANGE's unlimited range
  halo: { base: 1, max: 3, radius: 1.2, chargeRadius: 1.9, spin: 2.4, idle: 8, contact: .42, contactShare: .3, pulse: .3 },
  drone: { share: .43, speed: 18, life: .45, range: 7 },
  beam: { share: .36, touch: .3 },
  cube: { share: .72, speed: 12, out: 6, overshoot: 1, minSide: 1.1, minLeg: .4, onLine: .3, seek: 7, life: 2.4, turns: 5, grow: .16 },
  clone: { share: .66, gap: .12, speed: 16, life: .6, orbit: .7 },
  caps: { orbs: 12, pellets: 30, bigs: 4, lasers: 12 }, // 2026-11-14: orbs 6 → 12, bigs 2 → 4, as unlimited orbs stay longer in flight (still inside the area's projectile cap)
  sparks: { low: 6, balanced: 12, full: 20 },
  messages: { over: `The Orrery overloads: it cannot charge for ${LOCKOUT} s.`, locked: "The Orrery is still overloaded.", given: "In your pack: the Aether Orrery, a magic tool (Focus).", regift: "The Aether Orrery finds its way back to you: it is in your pack." },
  // 2026-11-14 (Tim): a save that was given the Orrery (`flag`) but no longer has one anywhere is given one more, once (`regift`).
  regift: "gear:aether-orrery-regift:v1",
  text: "A magic tool (Focus). Tap: an orb that sheds drifting pellets. Hold: a cone of sparks, then a great orb through every foe; holding too long overloads it for 6 s. An orb circles you (two with one Echo glyph, three with two): orbs burn what they touch and fire lasers with each press; while you charge, two form a burning beam and three a burning triangle; on release each looses a right-angle laser. With a Shadow Clone: its own orb and a burning tether.",
};

// ---------------------------------------------------------------- Wandering Stars (the Orrery's Transit Lattice passive)
// Tim, 2026-12-22: "There should be a passive ability in the Transit Lattice for the Aether Orrery... something around making the
// orbs that fly around you more persistent... as you use the orbs, they do beat 'em up damage around you. So as you're doing other
// stuff, it just does more beat 'em up damage around you. Maybe not right on you... a bit of an area around you... some
// interesting movements." The old name for the planets, the stars that wander.
// With `field:wandering-stars` set in the Lattice and the Orrery in the tool slot (game.ts orreryStars):
// - The circling orbs are always out. They gather round her at once (no press needed), never drift off for idleness, and gather
//   again on a new floor or after Wayglass travel (they still go on death, and come back with the next frame of life). Their
//   count is the Orrery's (`halo.base` + Echo glyphs, `halo.max` at most).
// - They weave as they circle: each swings in and out across the band (`ring.mid` ± `ring.weave`) on its own phase, and the
//   whole orbit tilts and turns slowly (`ring.squash`, `ring.tilt`). Every `dart.every` s one orb in turn darts at the nearest
//   foe in `dart.range` tiles and swings back to its place over `dart.time` s, striking it at the turn (`dart.share`).
// - The band strikes: every `strike.tick` s each foe whose body lies in the ring `strike.inner` to `strike.outer` tiles from
//   her centre (not on top of her) takes `strike.share` of the Orrery's power, at most once every `strike.perFoe[n - 1]` s
//   (fewer seconds with more orbs), at most `strike.max` foes a tick. A minor pulse (orreryStrike, not a full hit): glyph damage,
//   no glyph procs. It works whatever she is doing: another weapon, moving, dodging.
// - Using the Orrery strengthens them: each accepted tap orb or charged release adds `swell.perPress` Swell (at most
//   `swell.max`); each Swell makes the band and the darts `swell.perStack` stronger. With no press for `swell.quiet` s a Swell
//   fades every `swell.fade` s.
// - The band takes the place of the orbs' own touch pulse (`halo.contact`), so nothing strikes twice for one touch.
// - While a charge is held the orbs spread into the Orrery's own triangle as always (and the weave pauses).
// - Reduced motion or safe mode: no weave, no tilt (a plain ring at `ring.mid`); the dart still goes out and back in a straight
//   line, as it carries the hit, and the trail is not drawn. Damage is the same either way.
// Bounded: at most `halo.max` orbs (no projectiles: the band and the darts strike directly); `e.starCd` is a number on each foe,
// counted down by the band's own tick. State lives on game.orrery.stars ({ swell, quiet, tick, dartIn, dart }), made once;
// exact resume keeps Swell and its clock (savedStars / restoreStars, playerRuntime.orreryStars).
export const ORRERY_STARS = Object.freeze({
  id: "wandering-stars", field: "field:wandering-stars", name: "Wandering Stars", record: 1,
  ring: Object.freeze({ mid: 1.6, weave: .5, weaveRate: 1.7, spin: 1.9, squash: .72, squashSway: .14, swayRate: .45, tilt: .5, tiltRate: .3 }),
  strike: Object.freeze({ inner: .9, outer: 2.4, share: .3, perFoe: Object.freeze([.6, .5, .4]), tick: .1, max: 8 }),
  dart: Object.freeze({ every: 1.8, range: 3.2, time: .45, share: .75 }),
  swell: Object.freeze({ perPress: 1, max: 5, perStack: .1, quiet: 3, fade: 1.5 }),
});

// ---------------------------------------------------------------- pure rules
// The charge's tempo (`charge.paced`, tool balance pass 2026-12-04): the tool glyphs' cooldown multiple (Swift .75, Heavy 1.25), read
// once as a charge starts. The hold fills, the cone pulses and the overload comes that many times as long, so a Swift glyph quickens
// the charge as it quickens the taps (it cost ×0.85 when only the taps were quicker) and a Heavy glyph slows it. Armor's attack
// speed is not part of it. 1 when off or unknown.
export function chargePace(game) { if (!ORRERY.charge.paced || typeof game?.glyphLoadout !== "function") return 1; const m = Number(game.glyphLoadout("tool")?.mods?.cooldown); return m > 0 ? m : 1; }
export const orbTier = (echoes) => Math.min(ORRERY.halo.max, ORRERY.halo.base + Math.max(0, Math.floor(Number(echoes) || 0))); // 1, 2, 3 orbs for 0, 1, 2+ Echoes
export const chargeShare = (held) => { const B = ORRERY.big, k = Math.max(0, Math.min(1, (held - ORRERY.charge.grace) / (ORRERY.charge.full - ORRERY.charge.grace))); return B.min + (B.max - B.min) * k; };
export const overcharged = (held) => held > ORRERY.charge.max;
export function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, k = L > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0;
  return Math.hypot(px - ax - vx * k, py - ay - vy * k);
}
export function inTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by), d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy), d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}
export function inCone(px, py, ox, oy, dx, dy, range, half, body = 0) {
  const x = px - ox, y = py - oy, r = Math.hypot(x, y); if (r > range + body) return false; if (r < .5 + body) return true;
  return Math.acos(Math.max(-1, Math.min(1, (x * dx + y * dy) / r))) <= half + Math.atan2(body, r);
}
// How many beams touch a body at (x, y) of radius `body`: the triangle's edges (or the single beam between two orbs), and
// the tether; a body inside the triangle that no edge touches counts as one.
export function beamsTouching(x, y, body, pts, n, tether) {
  const T = ORRERY.beam.touch + body; let k = 0;
  if (n === 2 && segDist(x, y, pts[0].x, pts[0].y, pts[1].x, pts[1].y) <= T) k++;
  if (n >= 3) { for (let i = 0; i < 3; i++) { const a = pts[i], b = pts[(i + 1) % 3]; if (segDist(x, y, a.x, a.y, b.x, b.y) <= T) k++; } if (!k && inTriangle(x, y, pts[0].x, pts[0].y, pts[1].x, pts[1].y, pts[2].x, pts[2].y)) k = 1; }
  if (tether && segDist(x, y, tether.ax, tether.ay, tether.bx, tether.by) <= T) k++;
  return k;
}
const unit = (x, y, fx = 1, fy = 0) => { const m = Math.hypot(x, y); return m > 1e-3 ? { x: x / m, y: y / m } : { x: fx, y: fy }; };
const live = (e) => e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e);

// The runtime state (game.orrery), never saved: { halo: { n, angle, idle, where, pts }, charge: { held, action, dir, pulse },
// pulse (the halo's contact clock) }. `pts` holds the orb places, reused every frame.
function state(game) { return (game.orrery ||= { halo: null, charge: null, contact: 0, clonePt: { x: 0, y: 0 } }); }
export function orbCount(game) { const h = game.orrery?.halo; return h ? h.n : 0; }
function count(game, kind) { let n = 0; for (const p of game.projectiles) if (!p.dead && p.orrery === kind) n++; return n; }
function room(game) { let n = 0; for (const p of game.projectiles) if (!p.dead) n++; return (game.area === "dungeon" ? 32 : 64) - n; }
function centre(game) { const p = game.player; return { x: p.x + .5, y: p.y + .45 }; }
// The foes nearest to (x, y) within `range`, nearest first, at most `k` (a press-time scan, not per frame).
function nearest(game, x, y, range, k) {
  const out = [];
  for (const e of game.enemies) { if (!live(e)) continue; const d = Math.hypot(e.x + .5 - x, e.y + .45 - y); if (d > range) continue; out.push({ e, d }); }
  out.sort((a, b) => a.d - b.d); return out.slice(0, k).map((q) => q.e);
}
function aimFrom(game, at, fallback) {
  const t = game.lockedTarget?.(); if (live(t)) return unit(t.x + .5 - at.x, t.y + .45 - at.y, fallback.x, fallback.y);
  const f = nearest(game, at.x, at.y, ORRERY.drone.range, 1)[0]; return f ? unit(f.x + .5 - at.x, f.y + .45 - at.y, fallback.x, fallback.y) : fallback;
}
function id(game, kind) { return `orrery-${kind}-${(game.save.effectCounter = (game.save.effectCounter || 0) + 1)}`; }
function shot(game, kind, x, y, d, speed, life, damage, extra = {}) {
  const q = { id: id(game, kind), x, y, dx: d.x, dy: d.y, speed, life, damage: Math.max(1, Math.round(damage)), damageType: "magic", path: "straight", age: 0, hits: {}, pierce: 0, glyphHost: "tool", orrery: kind, ...extra };
  game.projectiles.push(q); return q;
}
export function placeHalo(game, h, spread = 0) {
  const P = game.player, cx = P.x + .5, cy = P.y + .45, R = ORRERY.halo.radius + (ORRERY.halo.chargeRadius - ORRERY.halo.radius) * spread;
  for (let i = 0; i < h.n; i++) { const a = h.angle + i * Math.PI * 2 / h.n; h.pts[i].x = cx + Math.cos(a) * R; h.pts[i].y = cy + Math.sin(a) * R * .8; }
}
const CLONE_AT = { x: 0, y: 0 };
function clonePlace(game, now) {
  if (!game.shadowCloneActive?.(now) || game.shadowClone.charging || game.shadowClone.boxing) return null;
  const c = game.shadowClone, p = game.player; CLONE_AT.x = p.x + (Number(c.ox) || 0) + .5; CLONE_AT.y = p.y + (Number(c.oy) || 0) + .45; return CLONE_AT; // one scratch point, read at once by each caller
}

// ---------------------------------------------------------------- Wandering Stars (ORRERY_STARS)
// Whether the passive works now: set in the Lattice (game.ts orreryStars) with the Orrery in the tool slot.
export const starsOn = (game) => !!game?.save?.equipment?.secondary && game.isOrrery?.() === true && game.orreryStars?.() === true;
// Its runtime state, made once per game.orrery (never per frame).
function starsState(S) { return (S.stars ||= { swell: 0, quiet: 0, tick: 0, clock: 0, dartIn: ORRERY_STARS.dart.every, next: 0, dart: { i: -1, foe: null, t: 0, hit: false } }); }
// The band's and the darts' multiple from Swell.
export const starsScale = (st) => 1 + ORRERY_STARS.swell.perStack * Math.max(0, Math.min(ORRERY_STARS.swell.max, Number(st?.swell) || 0));
const toPi = 2 * Math.PI / 3; // the weave's phase step between orbs
function swellUp(game, S) { if (!starsOn(game)) return; const W = ORRERY_STARS.swell, st = starsState(S); st.swell = Math.min(W.max, st.swell + W.perPress); st.quiet = 0; }
// The orbs' places while they wander: a weaving, tilting ring, with one orb out on its dart. `pts` reused.
export function placeStars(game, h, st, still) {
  const R = ORRERY_STARS.ring, P = game.player, cx = P.x + .5, cy = P.y + .45, t = st.clock, n = h.n, D = st.dart;
  const k = still ? .8 : R.squash + R.squashSway * Math.sin(R.swayRate * t), rot = still ? 0 : R.tilt * Math.sin(R.tiltRate * t), cr = Math.cos(rot), sr = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = h.angle + i * Math.PI * 2 / n, r = still ? R.mid : R.mid + R.weave * Math.sin(R.weaveRate * t + i * toPi * 1.5), lx = Math.cos(a) * r, ly = Math.sin(a) * r * k;
    let x = cx + lx * cr - ly * sr, y = cy + lx * sr + ly * cr;
    if (D.i === i && D.foe) { const u = Math.sin(Math.PI * Math.min(1, D.t / ORRERY_STARS.dart.time)), fx = D.foe.x + .5, fy = D.foe.y + .45; x += (fx - x) * u; y += (fy - y) * u; }
    h.pts[i].x = x; h.pts[i].y = y;
  }
}
// A frame of the passive (tickOrrery calls it while starsOn): keep the orbs out, fade Swell, the dart, the band's strikes.
function tickStars(game, S, dt, now, charging) {
  const O = ORRERY, Z = ORRERY_STARS, st = starsState(S), where = game.orreryWhere();
  if (!S.halo) { const tier = orbTier(game.glyphLoadout("tool").count("echo")); S.halo = { n: tier, angle: 0, idle: O.halo.idle, where, pts: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }] }; }
  const h = S.halo; if (h.where !== where) { h.where = where; st.dart.foe = null; st.dart.i = -1; } // a new floor: they gather round her again
  h.idle = O.halo.idle; st.clock = (st.clock + dt) % 3600;
  const W = Z.swell; st.quiet = Math.min(W.quiet + W.fade, st.quiet + dt); if (st.swell > 0 && st.quiet >= W.quiet + W.fade) { st.swell = Math.max(0, st.swell - 1); st.quiet -= W.fade; }
  const D = st.dart, Dz = Z.dart; let power = -1;
  if (D.foe) { D.t += dt; if (!live(D.foe) || D.i >= h.n) { D.foe = null; D.i = -1; }
    else { if (!D.hit && D.t >= Dz.time / 2) { D.hit = true; power = game.orreryPower(); game.orreryStrike(D.foe, power * Dz.share * starsScale(st), now); } if (D.t >= Dz.time) { D.foe = null; D.i = -1; } } }
  else { st.dartIn -= dt; if (st.dartIn <= 0 && !charging) { st.dartIn = Math.max(0, st.dartIn + Dz.every); const c = centre(game); let best = null, bd = Dz.range;
    for (const e of game.enemies) { if (!live(e)) continue; const d = Math.hypot(e.x + .5 - c.x, e.y + .45 - c.y); if (d <= bd) { bd = d; best = e; } }
    if (best) { D.foe = best; D.i = st.next % h.n; st.next = (st.next + 1) % 6; D.t = 0; D.hit = false; } else st.dartIn = Math.min(st.dartIn, Dz.every / 4); } }
  st.tick -= dt; if (st.tick > 0) return; st.tick = Math.max(0, st.tick + Z.strike.tick); // a long frame: the rest dropped, never banked
  const T = Z.strike, cd = T.perFoe[Math.max(0, Math.min(T.perFoe.length, h.n) - 1)], c = centre(game); let hits = 0, amt = 0;
  for (const e of game.enemies) {
    if (!live(e)) continue; if (e.starCd > 0) { e.starCd = Math.max(0, e.starCd - T.tick); if (e.starCd > 0) continue; }
    if (hits >= T.max) continue; const d = Math.hypot(e.x + .5 - c.x, e.y + .45 - c.y), b = bodyOf(game, e); if (d + b < T.inner || d - b > T.outer) continue;
    if (!amt) amt = (power >= 0 ? power : game.orreryPower()) * T.share * starsScale(st);
    game.orreryStrike(e, amt, now); e.starCd = cd; hits++;
  }
}
// Exact resume (playerRuntime.orreryStars): Swell and its quiet clock. The orbs themselves gather again on the first frame.
export function savedStars(game) { const st = game?.orrery?.stars; if (!st || !(st.swell > 0)) return null; return { v: ORRERY_STARS.record, swell: Math.round(st.swell * 1000) / 1000, quiet: Math.round(st.quiet * 1000) / 1000 }; }
export function restoreStars(game, raw) {
  if (game.orrery?.stars) { game.orrery.stars.swell = 0; game.orrery.stars.quiet = 0; }
  if (!raw || typeof raw !== "object" || raw.v !== ORRERY_STARS.record) return null;
  const W = ORRERY_STARS.swell, num = (v, hi) => Math.max(0, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : 0)), st = starsState(state(game));
  st.swell = Math.floor(num(raw.swell, W.max)); st.quiet = num(raw.quiet, W.quiet + W.fade); return st;
}

// ---------------------------------------------------------------- the press
// A press of the tool: the tap orb (on its cooldown), the drone lasers or the halo, the clone's laser, and the start of a
// charge (unless overloaded or already charging). `action` is the button that is held for the charge (null: a tap only).
export function orreryPress(game, now, dir, action = null) {
  const O = ORRERY, S = state(game), p = game.player, c = centre(game), power = game.orreryPower(), d = unit(dir?.x ?? game.save.lastAim?.x ?? 0, dir?.y ?? game.save.lastAim?.y ?? 0, 1, 0);
  game.save.lastAim = d; let fired = false;
  const echoes = typeof game.takeRound === "function" ? game.glyphLoadout("tool").count("echo") : 0; // ROUNDS: a tap orb takes a round
  const round = now >= (game.toolReadyAt || 0) && room(game) > 0 && count(game, "orb") < O.caps.orbs ? (typeof game.takeRound === "function" ? game.takeRound(echoes) : "ordinary") : null;
  if (round) {
    game.toolReadyAt = now + O.tap.cooldown * 1000 * game.toolCooldownScale();
    shot(game, "orb", c.x + d.x * .35, c.y + d.y * .35, d, O.tap.speed, toolRange("aether-orrery") / O.tap.speed, power * O.tap.share * roundDamage(round), { grow: O.tap.grow, shedAcc: 0, shedTurn: Math.atan2(d.y, d.x), ...(round === "empowered" ? { empowered: true } : ROUND_KINDS[round] ? tagRound({}, round) : {}) });
    p.attackUntil = now + 160; stampAttackVisual(p, "orrery-tap", 160, d); fired = true; swellUp(game, S); // Wandering Stars: a tap orb swells the orbs
    const tier = orbTier(game.glyphLoadout("tool").count("echo"));
    if (tier && S.halo && S.halo.where === game.orreryWhere()) { // the circling orbs fire, one laser each
      S.halo.idle = O.halo.idle; S.halo.n = tier; const foes = nearest(game, c.x, c.y, O.drone.range, S.halo.n);
      for (let i = 0; i < S.halo.n && room(game) > 0 && count(game, "drone") < O.caps.lasers; i++) { const at = S.halo.pts[i], f = foes.length ? foes[i % foes.length] : null, ld = f ? unit(f.x + .5 - at.x, f.y + .45 - at.y, d.x, d.y) : d; shot(game, "drone", at.x, at.y, ld, O.drone.speed, O.drone.life, power * O.drone.share, { glyphHost: null, minor: true }); }
    } else if (tier) { S.halo = { n: tier, angle: 0, idle: O.halo.idle, where: game.orreryWhere(), pts: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }] }; placeHalo(game, S.halo); }
    else S.halo = null;
    cloneLaser(game, now, d, power);
  }
  if (action && !S.charge) {
    if (now < (game.orreryLockUntil || 0)) { if (!fired) game.message = O.messages.locked; }
    else if (typeof game.takeRound === "function" && !canFireRound(game.save, echoes)) { if (!fired) game.message = `${ROUNDS.messages.empty} (${roundIronCost(echoes)} a round).`; } // ROUNDS: no charge with nothing to release
    else S.charge = { held: 0, action, dir: { x: d.x, y: d.y }, pulse: 0, pace: chargePace(game) };
  }
  return fired || !!S.charge;
}
function cloneLaser(game, now, d, power) {
  const at = clonePlace(game, now), O = ORRERY; if (!at || room(game) <= 0 || count(game, "clone") >= O.caps.lasers) return;
  const S = state(game), q = S.clonePt, cd = aimFrom(game, q.x || q.y ? q : at, d);
  shot(game, "clone", (q.x || at.x), (q.y || at.y), cd, O.clone.speed, O.clone.life, power * O.clone.share, { knife: true, combo: 0, glyphHost: null, shadow: true });
}

// ---------------------------------------------------------------- a frame
export function tickOrrery(game, dt, now, held) {
  let S = game.orrery; const O = ORRERY, armed = !!game.save.equipment?.secondary && game.isOrrery?.();
  if (S && !armed) { S.halo = null; S.charge = null; }  if (game.projectiles.length) tickShots(game, dt, now);
  const stars = armed && game.player?.hp > 0 && starsOn(game), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), charging = !!(S?.charge && S.charge.held >= O.charge.grace); // Wandering Stars
  if (stars) { S = state(game); tickStars(game, S, dt, now, charging); }
  if (!S) return;
  const h = S.halo;
  if (h) {
    h.idle -= dt; h.angle += (stars ? ORRERY_STARS.ring.spin : O.halo.spin) * dt * (still ? .5 : 1);
    if (h.idle <= 0 || h.where !== game.orreryWhere()) S.halo = null;
    else {
      if (stars && !charging) placeStars(game, h, S.stars, still); else placeHalo(game, h, charging ? Math.min(1, S.charge.held / O.charge.full) : 0);
      S.contact -= dt;
      if (stars) S.contact = 0; // Wandering Stars: the band (tickStars) is their burn; the touch pulse rests
      else if (S.contact <= 0) { S.contact += O.halo.pulse; const power = game.orreryPower() * O.halo.contactShare;
        for (const e of game.enemies) { if (!live(e)) continue; const ex = e.x + .5, ey = e.y + .45, R = O.halo.contact + bodyOf(game, e); for (let i = 0; i < h.n; i++) if (Math.hypot(h.pts[i].x - ex, h.pts[i].y - ey) <= R) game.orreryStrike(e, power, now); } }
    }
  }
  { const at = clonePlace(game, now); if (at) { const a = (h ? h.angle : now / 1000 * O.halo.spin) * 1.3; S.clonePt.x = at.x + Math.cos(a) * O.clone.orbit; S.clonePt.y = at.y + Math.sin(a) * O.clone.orbit * .8; } else S.clonePt.x = S.clonePt.y = 0; }
  const c = S.charge; if (!c) return;
  if (!held) { S.charge = null; if (c.held >= O.charge.grace) release(game, c, now); return; }
  const pace = Number(c.pace) > 0 ? c.pace : 1; // ORRERY.charge.paced: Swift and Heavy set its tempo
  c.held += (c.held < O.charge.grace ? dt : dt / (game.chargeQuicken ? game.chargeQuicken(O.charge.full - O.charge.grace) : 1)) / pace; // Gathered Breath: past the grace
  if (overcharged(c.held)) { S.charge = null; game.orreryLockUntil = now + O.charge.lockout * 1000; game.message = O.messages.over; return; }
  if (c.held < O.charge.grace) return;
  { const aim = game.lockedDirection?.() || game.save.lastAim; const m = aim ? Math.hypot(aim.x, aim.y) : 0; if (m > 1e-3) { c.dir.x = aim.x / m; c.dir.y = aim.y / m; } } // the cone follows the lock, else the aim (in place)
  c.pulse -= dt / pace; if (c.pulse > 0) return; c.pulse += O.charge.pulse;
  const power = game.orreryPower(), o = centre(game), pts = h ? h.pts : null, n = h ? h.n : 0, at = clonePlace(game, now), tether = at ? { ax: o.x, ay: o.y, bx: at.x, by: at.y } : null;
  for (const e of game.enemies) {
    if (!live(e)) continue; const ex = e.x + .5, ey = e.y + .45, b = bodyOf(game, e);
    if (inCone(ex, ey, o.x, o.y, c.dir.x, c.dir.y, O.cone.range, O.cone.half, b)) game.orreryStrike(e, power * O.cone.share, now);
    const k = n >= 2 || tether ? beamsTouching(ex, ey, b, pts, n, tether) : 0; if (k) game.orreryStrike(e, power * O.beam.share * k, now);
  }
}
function bodyOf(game, e) { return typeof game.bodyRadius === "function" ? game.bodyRadius(e) : .38; }
// The Orrery's perfect window (charge-ring.ts): it opens as the charge is full and lasts the shared width (on the charge's own
// clock, already quickened by Gathered Breath and paced by Swift and Heavy) × Gathered Breath's wider window, before the overload.
export const orreryPerfect = (game, held) => ladderPerfect(held, ORRERY.charge.full, ORRERY.charge.max, 1, windowOf(game));
function release(game, c, now) {
  const O = ORRERY, S = state(game), o = centre(game), perfect = orreryPerfect(game, c.held), power = game.orreryPower(), d = c.dir;
  if (room(game) > 0 && count(game, "big") < O.caps.bigs) { const round = typeof game.takeRound === "function" ? game.takeRound(game.glyphLoadout("tool").count("echo")) : "ordinary"; // ROUNDS: the great orb takes a round
    if (!round) { S.charge = null; return; }
    shot(game, "big", o.x + d.x * .4, o.y + d.y * .4, d, O.big.speed, toolRange("aether-orrery") / O.big.speed, power * chargeShare(c.held) * perfectMul(perfect) * roundDamage(round), { knife: true, grow: O.big.grow, ...(round === "empowered" ? { empowered: true } : ROUND_KINDS[round] ? tagRound({}, round) : {}), rr: typeof game.chargedRelease === "function" ? game.chargedRelease() : 0 /* hit-cast-passives.ts Rapid Reload: the great orb is a charged release */ }); }
  const h = S.halo;
  if (h && h.where === game.orreryWhere()) { h.idle = O.halo.idle; const volley = id(game, "volley"), ahead = nearest(game, o.x, o.y, O.cube.out, 6).filter((e) => (e.x + .5 - o.x) * d.x + (e.y + .45 - o.y) * d.y > 0); // forward: each laser at a foe ahead (a different one where it can), else a fan
    for (let i = 0; i < h.n && room(game) > 0 && count(game, "cube") < O.caps.lasers; i++) { const f = ahead.length ? ahead[i % ahead.length] : null, a = (i - (h.n - 1) / 2) * .18, cs = Math.cos(a), sn = Math.sin(a), ld = f ? unit(f.x + .5 - h.pts[i].x, f.y + .45 - h.pts[i].y, d.x, d.y) : { x: d.x * cs - d.y * sn, y: d.x * sn + d.y * cs };
      shot(game, "cube", h.pts[i].x, h.pts[i].y, ld, O.cube.speed, O.cube.life, power * O.cube.share, { knife: true, grow: O.cube.grow, combo: 0, cube: { phase: "out", dist: 0, leg: 0, turns: 0, side: i % 2 ? -1 : 1, targetId: null, volley, fx: ld.x, fy: ld.y, corners: [] } }); }
  }
  cloneLaser(game, now, d, power); swellUp(game, S); // Wandering Stars: a release swells the orbs
  game.player.attackUntil = now + 220; stampAttackVisual(game.player, "orrery-release", 220, d); game.message = perfect ? perfectMessage("The Orrery") : "The Orrery releases!";
}

// The shots' own motion: orbs shed pellets, the right-angle lasers turn, the clone's laser lands its second hit.
function tickShots(game, dt, now) {
  const O = ORRERY; let pellets = -1, space = -1;
  for (const p of game.projectiles) {
    if (p.dead || !p.orrery) continue;
    if (p.orrery === "orb") {
      if (!((Number(p.age) || 0) <= O.tap.shedFor)) continue; // sheds over its first `shedFor` s only
      p.shedAcc = (p.shedAcc || 0) + dt;
      while (p.shedAcc >= O.tap.shedEvery) { p.shedAcc -= O.tap.shedEvery;
        if (pellets < 0) { pellets = count(game, "pellet"); space = room(game); }
        if (pellets >= O.caps.pellets || space <= 0) continue;
        p.shedTurn = (p.shedTurn || 0) + O.pellet.turn; const d = { x: Math.cos(p.shedTurn), y: Math.sin(p.shedTurn) };
        shot(game, "pellet", p.x, p.y, d, O.pellet.speed, O.pellet.life, p.damage * O.pellet.share / O.tap.share, { grow: O.pellet.grow, glyphHost: null, minor: true }); pellets++; space--; }
    } else if (p.orrery === "clone" && p.combo === 1 && p.age - p.comboAt >= O.clone.gap) {
      const e = game.enemies.find((q) => q.id === p.firstId); if (live(e)) game.orreryStrike(e, p.damage, now); p.dead = true; p.combo = 2;
    } else if (p.cube) steerCube(game, p, dt);
  }
}
// The right-angle laser: "out" straight ahead until its first hit (or `out` tiles), "over" `overshoot` tiles on, then a
// right angle to the side its foe lies (at least `minSide` tiles), a right angle back along its first line, and a right angle
// across whenever it passes its foe's line, up to `turns` corners: a square, blocky path that comes back through the foe.
function steerCube(game, p, dt) {
  const O = ORRERY.cube, q = p.cube; q.dist += p.speed * dt;
  if (q.phase === "out") { if (q.dist >= O.out) { q.phase = "over"; q.dist = O.overshoot; } return; }
  if (q.phase === "over") { if (q.dist < O.overshoot) return; seek(game, p);
    const t = target(game, q), nx = -p.dy, ny = p.dx, side = t ? (t.x + .5 - p.x) * nx + (t.y + .45 - p.y) * ny : 0, s = Math.abs(side) > O.onLine ? (side >= 0 ? 1 : -1) : q.side;
    turn(p, nx * s, ny * s); q.phase = "side"; q.leg = Math.max(O.minSide, Math.abs(side)); return; }
  const t = target(game, q), nx = -p.dy, ny = p.dx;
  if (q.phase === "side") { if (q.dist < q.leg) return; const a = t ? (t.x + .5 - p.x) * nx + (t.y + .45 - p.y) * ny : -1, s = a >= 0 ? 1 : -1; turn(p, nx * s, ny * s); q.phase = "leg"; return; }
  if (!t || q.turns >= O.turns || q.dist < O.minLeg) return;
  const rx = t.x + .5 - p.x, ry = t.y + .45 - p.y; if (rx * p.dx + ry * p.dy > 0) return; // still short of its foe's line
  const lateral = rx * nx + ry * ny;
  if (Math.abs(lateral) <= O.onLine) { turn(p, nx * q.side, ny * q.side); q.phase = "side"; q.leg = O.minSide; return; } // went along it: a new square
  const s = lateral >= 0 ? 1 : -1; turn(p, nx * s, ny * s);
}
function target(game, q) { if (!q.targetId) return null; const e = game.enemies.find((o) => o.id === q.targetId); return live(e) ? e : null; }
function turn(p, dx, dy) { const c = p.cube.corners; if (c.length >= 6) c.shift(); c.push({ x: p.x, y: p.y }); p.dx = dx; p.dy = dy; p.cube.dist = 0; p.cube.turns++; }
// Its foe for the way back: the nearest within `seek` that no sibling of its volley has claimed, else the nearest.
function seek(game, p) {
  const q = p.cube, O = ORRERY.cube; let best = null, bd = Infinity, any = null, ad = Infinity;
  for (const e of game.enemies) { if (!live(e)) continue; const d = Math.hypot(e.x + .5 - p.x, e.y + .45 - p.y); if (d > O.seek) continue; if (d < ad) { ad = d; any = e; }
    let claimed = false; for (const o of game.projectiles) if (o !== p && !o.dead && o.cube && o.cube.volley === q.volley && o.cube.targetId === e.id) { claimed = true; break; }
    if (!claimed && d < bd) { bd = d; best = e; } }
  q.targetId = (best || any)?.id || null;
}

// The projectile hit hook (game.ts updateProjectiles onHit): the combos.
export function orreryOnHit(game, p, e, now) {
  if (p.orrery === "cube") { p.combo = (p.combo || 0) + 1; if (p.combo === 1 && p.cube.phase === "out") { p.cube.phase = "over"; p.cube.dist = 0; } if (p.combo >= 2) p.dead = true; }
  else if (p.orrery === "clone" && !p.combo) { p.combo = 1; p.comboAt = p.age; p.firstId = e.id; p.speed = 0; }
}

// ---------------------------------------------------------------- rounds
// Rounds (Tim, 2026-11-11: "tools that fire should fire rounds... ordinary rounds are made automatically from cinder iron as you
// shoot... each shot costs 2 cinder iron, +1 per active Echo... empowered rounds are found around the corridor... used first
// and do more damage... with no cinder iron and no empowered rounds, the tool can't fire").
// - Which tools: the firing tools (`tools`, by their RANGED_WEAPONS name). Hammerfall and the Great Sweep are brawler blows
//   (melee), and so is the Sweep's Mirage of Blades: they take no rounds.
// - Each accepted shot takes one round: an empowered round while any are held (`empowered.perShot` each, whatever the Echoes),
//   else a round from the belt (`save.rounds.loaded`), else one made on the spot from `iron.base` cinder iron plus `iron.perEcho`
//   for each Echo glyph in the tool (counted up to `iron.echoCap`, the Echo shots a tool actually fires). With none of these
//   the shot is refused and the HUD says EMPTY. One press of the Blunderbuss is one round (its three pellets are one shell); an
//   Echo copy and an awakened fan ride on the round that fired them. The Aether Orrery takes one per tap orb and one per
//   charged great orb (its lasers, beams and pulses ride on those).
// - An empowered round multiplies the shot's damage by `empowered.damage` (every copy of it: pellets, Echoes, fan, clone). It
//   is a multiplier on the shot itself, so it composes with any global damage scale applied where shots land.
// - Finds (`finds`): a crossing chest (`dungeon`) and a great tree's crown, reached at its Crown Rest (`crown`), each hold
//   empowered rounds by chance, rolled by journey seed and place (version-pinned), and pay once (worldFlags). Other sources
//   call grantEmpoweredRounds(save, n): the hook for the world caches' loot tables.
// - `belt`: ordinary rounds a journey carries before it has to make any (a new journey, or one from before rounds). Saved as
//   save.rounds = { v, empowered, loaded, ...unknown } (additive at schema 14; ensureRounds from freshSave and migrateSave).
export const ROUNDS = {
  v: 1,
  tools: ["Spark Coil", "Lumen Spindle", "Needle Caster", "Blunderbuss", "Rift Bombard", "Aether Orrery", "Carbine"],
  iron: { base: 2, perEcho: 1, echoCap: 2 },
  empowered: { damage: 1.5, perShot: 1 },
  belt: 40,
  max: 999999,
  finds: { version: 1, dungeon: { chance: .12, n: [6, 12] }, crown: { chance: .35, n: [12, 24] } },
  messages: { empty: "Out of rounds: no empowered rounds and not enough cinder iron to make one", hud: "EMPTY" },
};
// Special rounds (the Boss Forge, boss-forge.ts FORGE_RECIPES; 2026-12-28): made by Sela from boss materials, `makes` a batch, kept in
// save.rounds.special { kind: n }; the kind loaded (save.rounds.load) is spent before any other round (then empowered, the belt, cinder
// iron). A shot fired on one is tagged `round` (and `roundSeq`, shared by its pellets and copies: one round), and game.ts landHit
// lays its effect through boss-forge.ts applyRoundStatus. `damage` is the shot's multiplier (the guardrail: at most 1.15, under an
// empowered round's). `glyph` marks the HUD count.
//   snare  every hit slows (`slow.factor` for `slow.ms`); the `root.hits`-th hit within `root.windowMs` roots (`root.factor` for
//          `root.ms`), then not again on that foe for `root.cooldownMs`. Bosses are only slowed.
//   peal   every hit staggers `stagger.s` more (to `stagger.cap` s of hit stun); a boss is never staggered: it is knocked back
//          `knock.boss` tiles along the shot, at most once each `knock.cooldownMs`.
// Phase 2 (2026-12-28):
//   crease   `pierce` more foes a shot passes through (laid when it is fired, tagRound).
//   sinew    every hit lays `cripple` more Cripple stacks (cripple.ts, its own caps by class).
//   ballast  the shot deals `damage` (×1.15, laid when fired); an ordinary or elite foe is knocked `knock.tiles` along the shot,
//            at most once each `knock.cooldownMs`; a boss is never pushed by it.
//   sunglass every hit sets the foe burning for `burn.ms` at `burn.share` of the hit a second (Ignite's own share: glyphs.ts).
//   rime     every hit slows (`slow`); a Soaked foe (cloudfront.ts) is frozen `freeze.ms` (held still, its hit stun at least as
//            long), then not again on that foe for `freeze.cooldownMs`. Bosses are only slowed.
//   leafcut  every hit arcs `arc.share` of what it took to the one nearest other foe within `arc.reach` tiles (a plain blow: it
//            carries no round, so it never arcs again).
//   void     (Tim, 2026-12-29: "Void rounds add fracture; they pierce a percentage of enemy armor") every hit Fractures the foe,
//            bosses included (boss-forge.ts fractureFoe): one more crack (to `fracture.max`) for `fracture.ms` after the last, each
//            letting `fracture.taken` more of every blow of the Wayfarer's through (boss-like foes `fracture.bossShare` of it;
//            hit-cast-passives.ts vulnScale and passiveHit read the cracks). Its own hit pierces a braced foe's guard
//            (enemy-behaviour.ts, a blow from the front) by `guard.pierce` (50% → 30%). Both are armour pierce, apart from the
//            ×ROUND_DAMAGE_MAX cap on the shot's own multiplier (Void's `damage` stays 1).
// `fire`: what tagRound lays on the shot when it is fired (before its pellets and copies, which carry it).
export const ROUND_KINDS = Object.freeze({
  snare: Object.freeze({ id: "snare", name: "Snare Rounds", glyph: "≈", damage: 1,
    snare: Object.freeze({ slow: Object.freeze({ factor: .7, ms: 1500 }), root: Object.freeze({ hits: 3, windowMs: 3000, ms: 500, factor: .02, cooldownMs: 4000 }) }) }),
  peal: Object.freeze({ id: "peal", name: "Peal Rounds", glyph: "◎", damage: 1,
    peal: Object.freeze({ stagger: Object.freeze({ s: .12, cap: .4 }), knock: Object.freeze({ boss: .3, cooldownMs: 600 }) }) }),
  crease: Object.freeze({ id: "crease", name: "Crease Rounds", glyph: "⌇", damage: 1, fire: Object.freeze({ pierce: 1 }) }),
  sinew: Object.freeze({ id: "sinew", name: "Sinew Barbs", glyph: "ϟ", damage: 1, sinew: Object.freeze({ cripple: 1 }) }),
  ballast: Object.freeze({ id: "ballast", name: "Ballast Rounds", glyph: "●", damage: 1.15, ballast: Object.freeze({ knock: Object.freeze({ tiles: .3, cooldownMs: 400 }) }) }),
  sunglass: Object.freeze({ id: "sunglass", name: "Sunglass Rounds", glyph: "☼", damage: 1, sunglass: Object.freeze({ burn: Object.freeze({ ms: 2000, share: .25 }) }) }),
  rime: Object.freeze({ id: "rime", name: "Rime Rounds", glyph: "❄", damage: 1,
    rime: Object.freeze({ slow: Object.freeze({ factor: .75, ms: 1500 }), freeze: Object.freeze({ ms: 400, factor: .02, cooldownMs: 4000 }) }) }),
  leafcut: Object.freeze({ id: "leafcut", name: "Leafcut Rounds", glyph: "❦", damage: 1, leafcut: Object.freeze({ arc: Object.freeze({ share: .3, reach: 3 }) }) }),
  void: Object.freeze({ id: "void", name: "Void Rounds", glyph: "◌", damage: 1, void: Object.freeze({ guard: Object.freeze({ pierce: .2 }), fracture: Object.freeze({ taken: .04, max: 3, ms: 4000, bossShare: .5 }) }) }),
  // the new world beasts (2026-12-29; boss-forge.ts applyRoundStatus):
  //   lightspike (Lumenlynx's Lumen Fur) every hit drives a spike of light on through the foe: `share` of what it took to the first `foes`
  //              others within `length` tiles behind it along the shot and `half` either side (plain blows: they never spike again), and
  //              a `stagger` s on the foe struck (never a boss).
  //   conduit    (the Joka's Forge-Iron) every hit arcs `share` of what it took on to the `chain` nearest others within `reach` tiles of the
  //              foe struck (plain blows), and sets the foe struck smouldering (`burn`, the game's burning).
  lightspike: Object.freeze({ id: "lightspike", name: "Lightspike Rounds", glyph: "✦", damage: 1, lightspike: Object.freeze({ share: .35, foes: 2, length: 2.2, half: .6, stagger: .15 }) }),
  conduit: Object.freeze({ id: "conduit", name: "Arc Rounds", glyph: "↯", damage: 1, conduit: Object.freeze({ share: .25, chain: 2, reach: 3.5, burn: Object.freeze({ ms: 1500, share: .15 }) }) }),
});
export const ROUND_KIND_IDS = Object.freeze(Object.keys(ROUND_KINDS));
export const ROUND_DAMAGE_MAX = 1.15; // the guardrail: a special round never deals more than this (under an empowered round's 1.5)
let roundSeq = 0; // one number a round fired (its pellets, Echo copies and clone copy share it); never saved
// Tags a shot fired on special round `kind` (no-op for any other round), and lays what the kind does when fired: its damage
// (a shot that carries one: the Orrery multiplies its own power by roundDamage instead) and Crease's pierce (a shot that counts
// one). No allocation.
export function tagRound(shot, kind) {
  const K = ROUND_KINDS[kind]; if (!shot || !K) return shot;
  shot.round = kind; shot.roundSeq = roundSeq = (roundSeq + 1) % 1e9;
  const mul = roundDamage(kind); if (mul !== 1 && Number.isFinite(shot.damage)) shot.damage = Math.max(1, Math.round(shot.damage * mul));
  if (K.fire?.pierce > 0 && typeof shot.pierce === "number") shot.pierce = Math.max(0, shot.pierce) + K.fire.pierce;
  return shot;
}
// Special rounds of `kind` held.
export const specialRounds = (save, kind) => { const sp = save?.rounds?.special; return sp && typeof sp === "object" ? whole(sp[kind]) : 0; };
// The loaded kind while any of it is held, else null.
export const loadedRound = (save) => { const k = save?.rounds?.load; return typeof k === "string" && ROUND_KINDS[k] && specialRounds(save, k) > 0 ? k : null; };
// Load special kind `kind` (null: standard rounds). Returns { ok, message }.
export function setLoadedRound(save, kind) {
  const r = ensureRounds(save); if (!r) return { ok: false, message: "No rounds." };
  if (kind == null) { r.load = null; return { ok: true, message: "Standard rounds loaded." }; }
  if (!ROUND_KINDS[kind]) return { ok: false, message: "No such round." };
  r.load = kind; return { ok: true, message: `${ROUND_KINDS[kind].name} loaded (${specialRounds(save, kind)} held): fired before any other round.` };
}
const ROUND_TOOLS = new Set(ROUNDS.tools);
const whole = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(ROUNDS.max, n)) : 0; };
export function ensureRounds(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.rounds && typeof save.rounds === "object" && !Array.isArray(save.rounds) ? save.rounds : null;
  save.rounds = raw ? { ...raw, v: ROUNDS.v, empowered: whole(raw.empowered), loaded: whole(raw.loaded) } : { v: ROUNDS.v, empowered: 0, loaded: ROUNDS.belt }; // unknown fields kept
  // the Boss Forge's special rounds (written only once one is made or loaded): every kind's count whole (a kind not known here
  // kept, as an unknown field), `load` a kind name or null
  const r = save.rounds;
  if ("special" in r) { const sp = r.special && typeof r.special === "object" && !Array.isArray(r.special) ? r.special : {}, out = {}; for (const k in sp) if (k.length <= 32) { const n = whole(sp[k]); if (n > 0) out[k] = n; } r.special = out; }
  if ("load" in r) r.load = typeof r.load === "string" && r.load.length > 0 && r.load.length <= 32 ? r.load : null;
  return save.rounds;
}
// Whether a tool's profile (items.ts rangedWeapon) fires rounds.
export const usesRounds = (weapon) => !!weapon && !weapon.brawlerTool && ROUND_TOOLS.has(weapon.name);
// The cinder iron one ordinary round takes with `echoes` Echo glyphs in the tool: 2, 3, 4.
export const roundIronCost = (echoes) => ROUNDS.iron.base + ROUNDS.iron.perEcho * Math.min(ROUNDS.iron.echoCap, whole(echoes));
const ironHeld = (save) => whole(save?.materials?.cinderIron);
// Echo glyphs socketed in the equipped tool (the HUD's count; a shot counts its own loadout).
export function toolEchoes(save) { const g = save?.equipment?.secondary?.glyphs; let n = 0; if (Array.isArray(g)) for (let i = 0; i < g.length; i++) if (g[i] === "echo") n++; return n; }
// Ordinary rounds ready to fire: the belt plus what the cinder iron held would make.
export const ordinaryRounds = (save, echoes) => whole(save?.rounds?.loaded) + Math.floor(ironHeld(save) / roundIronCost(echoes));
export const canFireRound = (save, echoes) => !!loadedRound(save) || whole(save?.rounds?.empowered) >= ROUNDS.empowered.perShot || ordinaryRounds(save, echoes) > 0;
// Spend the round for one shot: the loaded special kind ("snare", "peal": ROUND_KINDS) while any is held, then "empowered",
// "ordinary", or null (nothing changed) when there is none. No allocation.
export function spendRound(save, echoes) {
  const r = save.rounds && typeof save.rounds === "object" ? save.rounds : ensureRounds(save);
  { const k = r.load, sp = r.special; if (typeof k === "string" && ROUND_KINDS[k] && sp && typeof sp === "object" && whole(sp[k]) > 0) { sp[k] = whole(sp[k]) - 1; return k; } }
  if (whole(r.empowered) >= ROUNDS.empowered.perShot) { r.empowered = whole(r.empowered) - ROUNDS.empowered.perShot; return "empowered"; }
  if (whole(r.loaded) > 0) { r.loaded = whole(r.loaded) - 1; return "ordinary"; }
  const cost = roundIronCost(echoes), iron = ironHeld(save); if (iron < cost) return null;
  save.materials.cinderIron = iron - cost; return "ordinary";
}
export const roundDamage = (kind) => kind === "empowered" ? ROUNDS.empowered.damage : Math.min(ROUND_DAMAGE_MAX, ROUND_KINDS[kind]?.damage ?? 1);
// The hook for any source of empowered rounds (finds here; the world caches' loot tables later). Returns the count now held.
export function grantEmpoweredRounds(save, n) { const r = save.rounds && typeof save.rounds === "object" ? save.rounds : ensureRounds(save); r.empowered = whole(whole(r.empowered) + whole(n)); return r.empowered; }
// How many empowered rounds the find `source` at `key` holds (0: none). Pure: the same journey seed and place answer the same.
export function roundsFindRoll(seed, source, key) {
  const F = ROUNDS.finds[source]; if (!F?.n) return 0;
  const v = ROUNDS.finds.version; if ((hashSeed(`${seed}:rounds-find:v${v}:${source}:${key}`) % 10000) / 10000 >= F.chance) return 0;
  return F.n[0] + hashSeed(`${seed}:rounds-count:v${v}:${source}:${key}`) % (F.n[1] - F.n[0] + 1);
}
export const roundsFindFlag = (source, key) => `rounds-find:${source}:${key}`;
const shortCount = (n) => n >= 10000 ? `${Math.floor(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
// The tool button's compact count: "✦12·340" (empowered · ordinary), "340" with no empowered, "EMPTY" with none; null for a
// tool that takes no rounds.
export function roundsLabel(save, weapon) {
  if (!usesRounds(weapon)) return null; const e = whole(save?.rounds?.empowered), o = ordinaryRounds(save, toolEchoes(save)), L = loadedRound(save);
  if (L) return `${ROUND_KINDS[L].glyph}${shortCount(specialRounds(save, L))}`; // the Boss Forge: the loaded kind's own count while it lasts ("≈25"; teal, main.ts special-round)
  return e > 0 ? `✦${shortCount(e)}·${shortCount(o)}` : o > 0 ? shortCount(o) : ROUNDS.messages.hud;
}

// ---------------------------------------------------------------- drawing
const VIOLET = "#b9a6ff", TEAL = "#7ff3e6", CORE = "#f2eeff";
// The Orrery's charge ring (charge-ring.ts): the tap's part to the grace, the charge to full (violet), full to the overload
// (teal; at its end the overload), the gold perfect window as it turns full.
const ORRERY_RING = chargeRingSpec({ small: VIOLET, medium: VIOLET, full: TEAL, track: "#1c1830" });
function orreryRing(ctx, game, x, y, s, t, still) {
  const c = game.orrery?.charge, C = ORRERY.charge; if (!c) return; const R = ORRERY_RING;
  R.tap = C.grace; R.small = C.grace; R.full = C.full; R.max = C.max; R.held = Math.max(0, Number(c.held) || 0); R.flash = 0;
  const W = ladderWindow(C.full, C.max, 1, windowOf(game)); R.lo = W.lo; R.hi = W.hi; // as orreryPerfect judges it
  drawChargeRing(ctx, x, y, s * .62, R, still, t);
}
// The ring alone (combat-visuals.ts draws it last, over every effect).
export function drawOrreryRing(ctx, game, toScreen, s, t) {
  const c = game?.orrery?.charge; if (!c || !(c.held >= ORRERY.charge.grace) || !(game.player?.hp > 0)) return;
  const [x, y] = toScreen(centre(game)), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.save(); try { orreryRing(ctx, game, x, y, s, t, still); } finally { ctx.restore(); }
}
export function drawOrrery(ctx, game, toScreen, s, t, capture = null) {
  const S = game.orrery, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), q = game.presentation?.effectiveQuality || "balanced", now = game.lastUpdateNow || 0;
  const captureOrb=(source,radius,color,waist=null)=>{ // waist (close-view.ts CLOSE_VIEW_ORB_WAIST): "hero", the ring round her at her waist; "here", a waist's height over the ground under it
    if(!capture?.captureActor)return false;
    const rgb=Number.parseInt(color.slice(1),16);
    const accepted=capture.captureActor({source,x:source.x,y:source.y,lift:radius,height:Math.max(.5,radius*3),
      draw:(c,unit)=>orb(c,[source.x*unit,source.y*unit],unit*radius,color,true,false),
      sample:()=>({kind:'nativeOrb',x:source.x,y:source.y,lift:radius,radius,waist,phase:0,pace:0,paletteMap:{[0xb9a6ff]:rgb},pose:'idle',amount:0})});
    if(accepted)orb(ctx,toScreen(source),s*radius,color,false);return accepted;
  };
  if (S?.charge && S.charge.held >= ORRERY.charge.grace) { // the cone of sparks
    const c = S.charge, [ox, oy] = toScreen(centre(game)), a0 = Math.atan2(c.dir.y, c.dir.x), N = ORRERY.sparks[q] ?? ORRERY.sparks.balanced, R = ORRERY.cone.range * s, H = ORRERY.cone.half, k = Math.min(1, c.held / ORRERY.charge.full), hot = c.held > ORRERY.charge.max - .5;
    ctx.fillStyle = hot ? "#ff9ad633" : "#b9a6ff22"; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.arc(ox, oy, R, a0 - H, a0 + H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = hot ? "#ffd1ee" : TEAL; ctx.beginPath();
    for (let i = 0; i < N; i++) { const u = still ? (i + .5) / N : ((i * .618 + t * 1.7) % 1), a = a0 + H * (((i * 7919) % 200) / 100 - 1) * .9, r = R * u, x = ox + Math.cos(a) * r, y = oy + Math.sin(a) * r, z = 1.5 + 2 * (1 - u); ctx.moveTo(x + z, y); ctx.arc(x, y, z, 0, 7); }
    ctx.fill();
    void k; void hot; if (!CHARGE_RING_PASS.deferred) orreryRing(ctx, game, ox, oy, s, t, still); // the shared charge ring (combat-visuals.ts draws it last)
  }
  const h = S?.halo;
  if (h) {
    if (S.charge && S.charge.held >= ORRERY.charge.grace && h.n >= 2) { // the triangle (or the beam)
      ctx.beginPath(); for (let i = 0; i < h.n; i++) { const [x, y] = toScreen(h.pts[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath();
      if (h.n >= 3) { ctx.fillStyle = "#7ff3e622"; ctx.fill(); } ctx.strokeStyle = TEAL; ctx.lineWidth = Math.max(2, s * .07); ctx.stroke();
    }
    const st = S.stars, wander = !!st && starsOn(game), big = wander ? .13 * (1 + .06 * st.swell) : .13; // Wandering Stars: the band, and orbs that swell
    if (wander) { const T = ORRERY_STARS.strike, [cx, cy] = toScreen(centre(game)); ctx.strokeStyle = VIOLET; ctx.globalAlpha = .07 + .025 * st.swell; ctx.lineWidth = (T.outer - T.inner) * s; ctx.beginPath(); ctx.ellipse(cx, cy, (T.outer + T.inner) / 2 * s, (T.outer + T.inner) / 2 * s * .8, 0, 0, 7); ctx.stroke();
      const D = st.dart; if (!still && D.foe && D.i >= 0 && D.i < h.n) { const [ox, oy] = toScreen(h.pts[D.i]), u = Math.sin(Math.PI * Math.min(1, D.t / ORRERY_STARS.dart.time)); ctx.globalAlpha = .55 * u; ctx.strokeStyle = TEAL; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + (cx - ox) * .35 * u, oy + (cy - oy) * .35 * u); ctx.stroke(); }
      ctx.globalAlpha = 1; }
    for (let i = 0; i < h.n; i++) if(!captureOrb(h.pts[i],big,VIOLET,"hero"))orb(ctx, toScreen(h.pts[i]), s * big, VIOLET);
  }
  const cp = S?.clonePt; if (cp && (cp.x || cp.y)) { if(!captureOrb(cp,.11,"#8f7ad8","here"))orb(ctx, toScreen(cp), s * .11, "#8f7ad8");
    if (S.charge && S.charge.held >= ORRERY.charge.grace) { const at = clonePlace(game, now); if (at) { const [ax, ay] = toScreen(centre(game)), [bx, by] = toScreen(at); ctx.strokeStyle = "#d7c9ff"; ctx.lineWidth = Math.max(2, s * .06); ctx.globalAlpha = still ? .8 : .6 + .3 * Math.sin(t * 20); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.globalAlpha = 1; } } }
  for (const p of game.projectiles) {
    if (p.dead || !p.orrery) continue; const [x, y] = toScreen(p);
    if (p.orrery === "orb") {if(!captureOrb(p,.17,VIOLET,"here"))orb(ctx, [x, y], s * .17, VIOLET);}
    else if (p.orrery === "pellet") { ctx.fillStyle = TEAL; ctx.globalAlpha = Math.min(1, p.life * 2); ctx.beginPath(); ctx.arc(x, y, s * .06, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    else if (p.orrery === "big") { const R = s * (.3 + ORRERY.big.grow * .5); ctx.fillStyle = "#b9a6ff40"; ctx.beginPath(); ctx.arc(x, y, R * 1.6, 0, 7); ctx.fill(); if(!captureOrb(p,R/s,VIOLET,"here"))orb(ctx, [x, y], R, VIOLET); if (!still) { ctx.strokeStyle = TEAL; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, R * 1.2, t * 6, t * 6 + 2); ctx.stroke(); } }
    else { const L = s * (p.orrery === "drone" ? .35 : .5); ctx.strokeStyle = p.orrery === "drone" ? TEAL : p.orrery === "clone" ? "#d7c9ff" : CORE; ctx.lineWidth = Math.max(2, s * (p.orrery === "drone" ? .05 : .08));
      ctx.beginPath(); const tail = p.cube?.corners; if (tail?.length && !still) { const [cx, cy] = toScreen(tail[tail.length - 1]); ctx.moveTo(cx, cy); ctx.lineTo(x, y); } else { ctx.moveTo(x - p.dx * L, y - p.dy * L); ctx.lineTo(x, y); } ctx.stroke(); }
  }
  const lock = (game.orreryLockUntil || 0) - now; if (lock > 0) { const [x, y] = toScreen(centre(game)); ctx.strokeStyle = "#ff7ac0aa"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, s * .6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lock / (ORRERY.charge.lockout * 1000)); ctx.stroke(); }
}
function orb(ctx, [x, y], r, color,body=true,halo=true) { if(halo){ctx.fillStyle = color + "55"; ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, 7); ctx.fill();} if(!body)return; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = CORE; ctx.beginPath(); ctx.arc(x, y, r * .45, 0, 7); ctx.fill(); }
