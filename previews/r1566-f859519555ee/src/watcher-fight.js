// The Watcher's arc, step 7: the eye and the fight, and the Lid ending (docs/narrative-bible.md section 9, "The eye and the fight",
// "The two endings", "After either ending"; Tim, 2026-12-08). The fight remade in three lives (Tim, 2026-12-30): see THE FIGHT, v2.
//
// Once the Tools are passed (watcher-tools.ts), the compass leads to the eye itself (save.watcher.target). Walking into the eye's
// section, the Wayfarer does not come onto its ground: they come into the eye's arena (`watcher-eye:<seed>:<rx>:<ry>:<n>`, laid from
// its id alone), the sigil mosaic of the Watcher's own dungeons (watcher.ts inlaySigil, `mosaic`) on a round floor over the dark,
// unfinished at its edges, where the stones fray out into nothing as if it were still being laid. The scene The Watcher Seen plays
// the first time. A way back at the entry leaves at any time. Nothing is laid on the overworld: the eye's section, walked into after
// the eye is felled, is the ground the save always had, so no generation changes anywhere (swept). The arena's floor is pinned at
// `arena.version` 1 (its hash keys and its history pin): it is byte for byte the floor it always was.
//
// THE FIGHT, v2 (Tim, 2026-12-30: "three phase five, it should be totally doable"; "the watchers should have more health, so it lasts
// longer. It's heavy hits are fine"). Three lives, one health bar each (`v2.bars` of the scaled health). A blow that would end life I or
// II is held (watcherLifeHold, game.ts defeatEnemy before anything is paid): it transforms for `v2.shift` s, untouchable, everything it
// laid cleared, and comes back on its next bar. A turn pays nothing; only life III ends in the Lid or Through the Gate.
//   I   The Shut Eye      the floor as laid. Its lid down first (the Gloomvast's Dark, game.ts gloomDarkness; "close the last line"
//                         darkens it): a sounding ring that hurts as it passes, pressure fields laid where the Wayfarer is going, the
//                         lid falling on the middle of the floor and then on its outer ring by turns. Then the eye opens ("leave it
//                         open" opens it sooner): the Listener's mirror (at most 10 shots frozen and thrown back), a gaze that tracks,
//                         locks, cuts and sweeps on after her, and rings of tears.
//   II  The Stroke        the eye split in two half-eyes orbiting the pupil (one actor). The floor breaks along the sigil's stroke, the
//                         halves joined only at the iris (watcher-floor.ts), and its rim crumbles inward at each fifth of the bar,
//                         cracking first; a fall costs a blow and sets her on the nearest open stone, never more. A cross cut through
//                         where she stands, sunder lines out from the iris that open the floor a while, the quarter fold with its
//                         crease, two gazes at once, tears.
//   III The Unread Page   the last floor gives way (a white fade; a cut under reduced motion) and the map is a page (watcher-floor.ts
//                         pageFloor), the way back at its foot. The Watcher is the Reader: the eye wide, the lid gone, the tools of the
//                         sigil hanging under it, drifting slowly over the page, trying to read the Wayfarer onto it. Writing lines
//                         run along the rules, her own tools step out of it (reflections), its reading gaze, the Last Line (the whole
//                         page struck but one blank place: stand in it, or dodge), the page folding over.
// In every life, standing at it too long makes it blink. Infinite dodge and potions are design inputs: every heavy blow is telegraphed
// and dodged through or walked out of; the fields, the rings and the lines deny ground.
//
// No mid-fight resume (Tim, 2026-12-30: "you can't save mid-fight; you have to complete the full fight"): a reload, leaving or dying
// starts the whole fight again at life I on the floor as laid, the Wayfarer at the entry (game.ts loadArea). Only its last breath is
// kept (Through the Gate is never lost to a reload). So the broken floor and the page are never saved: they are derived at run time.
//
// Tuning v2 (Tim, 2026-12-30): the Questing Beast's vitals at the Wayfarer's strength (questing-beast.ts tuneQuestingBeast) at the
// ring of her farthest step or the eye's own, whichever is farther, plus Immersion's rings (immersion.ts immersionRings), through its
// health and Torment tiers (stages.ts beastHealthTier, beastTorment): handed over by game.ts (setWatcherReference) so this module
// never imports the game. Health `v2.reference.hpScale` times it; damage `damageShare` of its blow (its heavy moves land as the Beast's
// heaviest does), no cap; the reopened eyes' stage on top (watcher-reopen.ts reopenScale); the v1 tuning (`tuning`) is the floor.
//
// Caps (mobile): one Watcher; reflections `caps.reflections`; fields `caps.fields`; frozen shots `caps.frozen` (the mirror's 10); its
// own shots in the air `caps.shots`; sunder lines `caps.sunder`, rim steps `caps.rim`, writing lines `caps.ink` (fixed pools made with
// the fight). Everything is counted down by the frame's dt (a paused frame changes nothing); every choice is hashed from the actor's
// own sequence: nothing here uses Math.random. No Math.hypot per frame.
//
// The felling: the Lid Comes Down (watcherFelled): save.watcher.felled, `at` (the ring it fell at), `depths` (the Immersion it fell at:
// watcher-depth.ts), three Watcher boons offered (WATCHER_ARC.boons, one chosen: chooseWatcherBoon), one more stage (stages.ts stageOf,
// the Watched stage), the world beasts catch up once (game.ts), the Threat Sigil's top step rises to 15 (stages.ts threatMax), and the
// Wayfarer wakes at Ember Refuge's Wayglass as after a death, everything kept; Through Your Own Eyes plays.
//
// Step 9 (2026-12-15), Through the Gate: watcherLastBreath asks the four hidden conditions (watcher-hidden.ts). With all four held,
// the blow that would fell it (on its last life) does not: it holds on its last breath (`breath` on its fight), shut of everything it
// was doing, at one point of health, and a Touch is laid beside it (the game: watcherBreath, touchWatcher). Touched, it is Through the
// Gate (watcherFelled with "gate"): everything the Lid gives, and `ascended`. Struck instead (any blow once `breath.grace` has run;
// a blow already in the air when it began is held), it is the Lid, and nothing is lost. A save made on its last breath resumes it
// exactly (the breath is on the fight, the Touch on the arena's objects), whatever version of the fight it was saved under.
//
// Save (additive, schema 14; ensureWatcher): watcher.seen, .felled (the eyes ended, either way), .at, .depths, .offer, .offers (offers
// waiting behind .offer, 2026-12-16), .boons, .woke, .ending ("lid" | "gate", the last), .ascended (true once through the gate),
// .gates (how many of the endings were the gate). Pure rules: no DOM.
import { hashSeed } from "./random.js?v=r1566-f859519555ee";
import { inlaySigil } from "./watcher.js?v=r1566-f859519555ee";
import { MIRROR_FORM } from "./listener-mirror.js?v=r1566-f859519555ee";
import { watcherFellings } from "./stages.js?v=r1566-f859519555ee";
import { ensureWatcher, watcherBeat, WATCHER_ARC, watcherEyeTarget, watcherBoonOffer } from "./watcher-arc.js?v=r1566-f859519555ee";
import { reopenScale } from "./watcher-reopen.js?v=r1566-f859519555ee";
import { watcherGateAsked } from "./watcher-hidden.js?v=r1566-f859519555ee";
import { watcherEyeStands, watcherDepthShut, watcherDepthNow } from "./watcher-depth.js?v=r1566-f859519555ee";
import { floorBase, brokenFloor, sunderKeeps, pageFloor } from "./watcher-floor.js?v=r1566-f859519555ee";
import { swordState, swordTick, swordClear } from "./watcher-sword.js?v=r1566-f859519555ee";

const f = Object.freeze;
export const WATCHER_FIGHT = f({
  version: 2, // the fight (its state on the actor, `watcherFight.v`); the floor keeps `arena.version`
  arena: f({ version: 1, size: 32, centre: f({ x: 16, y: 15 }), radius: 13.5, fray: f({ from: 11.2, chance: .75 }), entry: f({ x: 16, y: 27 }), floor: "dreamMarble", void: "starVoid" }),
  // v1 tuning, kept as the floor under v2 (Tim, 2026-12-30: never weaker than it was). Health: `hits` of the Wayfarer's own blow
  // (weapon power and melee bonus) and `level` per level, `perListener` more a Listener felled (to `listenerCap`). Damage: `share` of
  // the Wayfarer's maximum health after gear reduction.
  tuning: f({ hits: 110, perListener: 2, listenerCap: 20, level: 15, share: .2, scale: 1.6 }),
  turn: 1.4, // the seconds it holds shut (untouchable) as its lid lifts in life I
  blink: f({ near: 2.4, after: 1.3, telegraph: .85, radius: 3.1, damage: 1.4, rest: 2.5 }),
  lid: f({
    light: f({ inner: 2.2, edge: 2.2, alpha: .86, color: "6,4,16", lowRes: .5 }),
    closed: f({ inner: 1.45, edge: 1.7, alpha: .92, color: "4,2,10", lowRes: .5 }), // "close the last line": darker
  }),
  eye: f({ freeze: MIRROR_FORM.freeze }), // the Listener's mirror, as it is: radius, at most 10, hold, every, share, speed, life
  tools: f({ reflections: f({ hp: .04, life: 18, damage: .5, spread: .9, spreadSpeed: 3, shotEvery: f([1.6, 2.6]), shotRange: f([2.5, 7.5]), shotSpeed: 6.5, shotLife: 1.8, shotDamage: .6 }) }),
  caps: f({ reflections: 4, fields: 6, frozen: MIRROR_FORM.freeze.max, shots: 24, sunder: 4, rim: 4, ink: 3 }),
  // Step 9: its last breath (Through the Gate). `grace`: seconds a lethal blow is held again (a shot already in the air, a lingering
  // hurt); after it, a blow fells it (the Lid). `touch`: where the Touch lies, from it (tiles). `hp`: the health it holds at.
  breath: f({ grace: 1.2, hp: 1, touch: f({ dx: 0, dy: 1 }) }),
  // v2 (Tim, 2026-12-30). Every blow is `damage` times the Watcher's blow; seconds unless named.
  v2: f({
    // `hpScale`: health, times the Questing Beast's at that ring (Tim, 2026-12-30: 3, after duels on his save at 6 gave his whole
    // kit about 54 s for the fight); `damageShare`: its blow, of the Beast's, so a heavy move (x2) lands as the Beast's heaviest blow does (measured on the
    // same save: the Beast's biggest blow lands at about 0.12 of its blow, the Watcher's x2 move at about 0.5 of its own).
    reference: f({ hpScale: 3, damageShare: .24 }),
    bars: f([.5, .45, .55]), // its three lives' bars, shares of the scaled health
    shift: 3, // the transform between lives: untouchable, everything laid cleared
    one: f({
      eye: .55, openEye: .7, // the bar's share where the eye opens ("leave it open": sooner)
      sounding: f({ every: 1.6, speed: 7, reach: 13.5, width: .8, damage: .3 }), // a ring of sound that hurts as it passes (jump or dodge through)
      fields: f({ every: 2.6, count: 4, lead: .6, spread: 3, radius: 1.45, arming: 1.15, damage: .55 }), // laid where she is going (`lead` s ahead)
      fall: f({ every: 9, first: 5, telegraph: 1.5, inner: 5.5, outer: 13.5, damage: 2 }), // the inner disc, then the outer ring, by turns
      gaze: f({ every: 5.2, first: 1.8, track: 1.25, lock: .45, width: .85, length: 22, damage: 2, follow: 3.5, sweep: f({ arc: .9, time: .55, damage: 1.2 }) }),
      tears: f({ every: 3.4, count: 12, speed: 4.2, life: 3.4, damage: .5 }),
    }),
    // Life II (Tim, 2026-12-30, revised): the Reader, the eye with the four tools hanging under it, on the breaking floor. The tools
    // score the floor (sunder: the floor opens along them a while), it writes lines across the floor, her own tools step out of it, its
    // reading gaze, tears.
    two: f({
      at: f([.8, .6, .4, .2]), crack: 2, fall: .6, // the rim crumbles a step at each share of the bar, cracking `crack` s first; a fall's blow
      sunder: f({ every: 8, first: 5, telegraph: 1.4, lines: f([2, 4]), reach: 15, width: 1, damage: 1.6, hold: 4 }),
      drift: f({ radius: 3, speed: .23 }), // the Reader's slow drift (radians a second on its figure)
      ink: f({ every: 3.6, first: 2.5, telegraph: .9, speed: 7, width: .9, damage: .8, linger: 1.4, x0: 4, x1: 29, rows: f([5, 29]) }), // writing lines (on the floor between `rows`, the page's rules on the page)
      tools: f({ every: 5, first: 3, max: 3 }), // her own tools: reflections
      gaze: f({ every: 6, first: 3.5, track: 2, lock: .5, width: 1.25, length: 26, damage: 2.2, follow: 2.8 }), // the reading gaze
      tears: f({ every: 4.6, count: 10, speed: 4.2, life: 3.4, damage: .5 }),
    }),
    // Life III: the Swordsman on the Unread Page (watcher-sword.ts WATCHER_SWORD, its moves and combos); here only the page's own: the
    // white fade, the Last Line (one blank place) on its own beat, and the folds its cuts make (the page's half, the quarter).
    three: f({
      fade: 1.2, fadeEnd: .6, // the white fade (ending `fadeEnd` s before the shift does); the page laid at its middle
      last: f({ every: 18, first: 10, telegraph: 2.6, blank: 1.6, away: f([5, 8]), damage: 3 }), // the Last Line: one blank place
      fold: f({ telegraph: 1.4, crease: .7, damage: 1.4 }), // the page folding over along its middle, after the cut
      quarter: f({ telegraph: 1.3, crease: .7, damage: 1.4 }), // or a quarter of it over to the opposite one
    }),
    // The broken floor (watcher-floor.ts): the sigil's stroke (watcher.ts SIGIL_CELLS "orbit", (-5, 3) to (5, -3)), the chasm's half
    // width, the iris left whole, the rim's steps, the way back's stones (within `keep.half` of the entry's column, `keep.back` rows up).
    floor: f({ slash: f([5, -3]), chasm: .95, iris: 2.4, rim: f([12.5, 11.5, 10.5, 9.5]), keep: f({ half: 1, back: 3 }), sunder: f({ inner: 2.6, half: .55, max: 4 }) }),
    // The page (watcher-floor.ts pageFloor): its rectangle, its margin columns and foot rows, a rule every `rule` rows, the far edge's
    // ragged rows, its four carved corner stones (top-left x, y; 2 x 2) and the parts carved in them, the way back on its foot.
    page: f({ x0: 3, x1: 28, y0: 2, y1: 29, margin: 2, foot: 2, rule: 3, ragged: 3, raggedChance: .7, corners: f([f([6, 4]), f([25, 4]), f([6, 25]), f([25, 25])]), parts: f(["lid", "eye", "orbit", "tools"]), out: f({ x: 16, y: 29 }) }),
    names: f(["The Shut Eye", "The Stroke", "The Unread Page"]),
    heads: f([3, 3.6, 5.2]), // each form's head height in tiles, for Close View's framing of a tall threat (close-view.ts camera.threat: `closeViewHead`)
  }),
  text: f({
    name: "The Watcher", arena: "The Eye", out: "The way back", outLore: "The stones you came in on. Beyond them the ground you walked here.",
    notice: "THE WATCHER", seen: "The sigil is laid out under you in small stones, wider than a field, unfinished at its edges. In the middle of it, the eye is open.",
    enter: "The eye is open.", again: "The eye is open. It has been waiting, the way it always waits.",
    leave: "You step back off the stones onto ground you walked. Behind you the eye does not close.",
    phase: f({ lid: "The lid is down. It is dark, and it is listening.", eye: "The eye opens.", stroke: "It does not close. The stroke runs through it, and it comes apart in two, and the floor breaks along the stroke.", page: "It does not close. The floor gives way under everything, and there is only white: a page, and you on it. It is trying to read you onto it." }),
    lives: f(["THE SHUT EYE", "THE STROKE", "THE UNREAD PAGE"]), lifeDetail: f(["", "its second life · the floor breaks", "its last life · the page"]),
    fold: "The floor folds, and you with it.", pageFold: "The page folds over, and you with it.",
    crack: "The edge of the floor is cracking.", fall: "The floor goes from under you. You catch the stones further in.",
    last: "It comes to the last line. One place on the page is left blank.",
    fell: "THE LID COMES DOWN", fellDetail: "Journal → Quests → Main arcs · choose its boon",
    breath: "It does not close. The lid stays up, and the eye is very near, and it is not asking to be struck.", breathNotice: "ITS LAST BREATH", breathDetail: "Touch it, or strike",
    touchName: "The open eye", touchLabel: "Touch the eye", touch: "You put out your hand, and touch it.",
    gate: "THROUGH THE GATE", gateDetail: "Journal → Quests → Main arcs · choose its boon",
    wake: "You wake at Ember Refuge, by the Wayglass, as after a death. Everything you carried is with you.",
  }),
});
const A = WATCHER_FIGHT.arena, TU = WATCHER_FIGHT.tuning, V = WATCHER_FIGHT.v2;
// The phases: life I's lid and eye, life II's stroke, life III's page.
export const WATCHER_PHASES = f(["lid", "eye", "stroke", "page"]);
export const WATCHER_LIVES = V.bars.length;

// ------------------------------------------------------------------------------------------------ the arena's id and place
const ARENA_ID = /^watcher-eye:(.+):(-?\d+):(-?\d+):(\d+)$/;
export const watcherArenaId = (seed, rx, ry, n = 0) => `watcher-eye:${seed}:${rx}:${ry}:${n}`;
export const isWatcherArenaId = (id) => ARENA_ID.test(String(id || ""));
export function parseWatcherArenaId(id) { const m = String(id || "").match(ARENA_ID); return m ? { seed: m[1], rx: Number(m[2]), ry: Number(m[3]), n: Number(m[4]) } : null; }
// The eye stands open: the Tools are passed, every eye opened so far but this one has ended (step 10: it reopens farther out,
// watcher-reopen.ts; the first eye is open while none has ended; every reopening used, it stands again where the last one was), and,
// after a felling, Immersion is deeper than the felling's (watcher-depth.ts, Tim 2026-12-30).
export const watcherEyeOpen = (save) => watcherEyeStands(save) && !watcherDepthShut(save);
// Is (rx, ry) the eye's section while it stands open (walking into it, the Wayfarer comes into the arena)?
export function watcherEyeAt(save, rx, ry) { if (!watcherEyeOpen(save)) return false; const t = watcherEyeTarget(save); return !!t && t.rx === rx && t.ry === ry; }
// Is (rx, ry) the eye's section while it stands shut until Immersion is raised (game.ts says so on walking in)?
export function watcherShutAt(save, rx, ry) { if (!watcherDepthShut(save)) return false; const t = watcherEyeTarget(save); return !!t && t.rx === rx && t.ry === ry; }
// The arena the eye at the target opens on now.
export const watcherArenaFor = (save) => { const t = watcherEyeTarget(save); return watcherArenaId(save.seed, t.rx, t.ry, watcherFellings(save)); };
// A Wayfarer still in an arena whose eye has been felled since it opened wakes at the Refuge (game.ts; a save between the felling and
// the waking, or a load into it).
export function watcherWakeDue(save, id) { const P = parseWatcherArenaId(id); return !!P && watcherFellings(save) > P.n; }

// ------------------------------------------------------------------------------------------------ the arena
const W = A.size, CX = A.centre.x, CY = A.centre.y;
// Laid from its id alone: a round floor of marble over the dark, the sigil laid big in its middle (the pupil where the Watcher holds),
// the stones fraying out past `fray.from` (more often the farther out), then whatever the entry cannot walk to dropped into the dark.
// Its hash keys carry `arena.version` (1): the floor every journey has always had.
export function generateWatcherArena(seed, id) {
  const P = parseWatcherArenaId(id); if (!P) return null;
  const u = (k) => (hashSeed(`${id}:watcher-arena:v${A.version}:${k}`) % 10000) / 10000, tiles = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = x - CX, dy = y - CY, d = Math.sqrt(dx * dx + dy * dy), detail = hashSeed(`${id}:d:${x},${y}`) % 997;
    const keep = Math.abs(x - A.entry.x) <= 1 && y >= A.entry.y - 3 && y <= A.entry.y + 1;
    const frayed = d > A.fray.from && !keep && u(`f${x},${y}`) < A.fray.chance * (d - A.fray.from) / (A.radius - A.fray.from);
    tiles.push(d > A.radius || frayed ? { x, y, kind: A.void, blocked: true, landscape: "dream", detail } : { x, y, kind: A.floor, blocked: false, landscape: "dream", detail, elev: 0 });
  }
  // only what the entry walks to stays floor
  const seen = new Uint8Array(W * W), q = [A.entry.y * W + A.entry.x]; seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i - x) / W; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ax, ny = y + ay, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= W || seen[j] || tiles[j].blocked) continue; seen[j] = 1; q.push(j); } }
  for (let i = 0; i < tiles.length; i++) if (!tiles[i].blocked && !seen[i]) Object.assign(tiles[i], { kind: A.void, blocked: true });
  const map = {
    id, seed, name: WATCHER_FIGHT.text.arena, identity: "the eye's own floor", recipe: "watcher-arena", arena: true, watcherPlaced: true, theme: "dream",
    width: W, height: W, tiles, entry: { ...A.entry }, exit: { ...A.entry }, layoutVersion: 1, themePool: 0,
    watcherArena: { version: A.version, rx: P.rx, ry: P.ry, n: P.n },
    objects: [{ id: "watcher-arena-out", kind: "exit", name: WATCHER_FIGHT.text.out, x: A.entry.x, y: A.entry.y, state: "open", actions: ["exit"], watcherArenaOut: true, lore: WATCHER_FIGHT.text.outLore }],
    enemySpawns: [{ id: `${id}:watcher`, kind: "listener", x: CX, y: CY, boss: true, watcherBoss: true, dungeonRole: "finalBoss" }],
  };
  inlaySigil(map, W, CX, CY, { mosaic: true });
  return map;
}

// ------------------------------------------------------------------------------------------------ tuning
// The Questing Beast's vitals at the Watcher's ring ({ hp, damage, ring }), handed over by game.ts (setWatcherReference) so this
// module never imports the game; without it (a bare test) the v1 tuning alone applies.
const WATCHER_REFERENCE = { fn: null };
export function setWatcherReference(fn) { WATCHER_REFERENCE.fn = typeof fn === "function" ? fn : null; }
// The v1 tuning: health a number of the Wayfarer's own blows, damage a share of her health after gear reduction.
export function watcherV1Vitals(save, stats, n = 0) {
  const weapon = save.equipment?.[save.activeWeaponSlot], perHit = Math.max(6, (Number(weapon?.power) || 6) + (Number(stats?.weaponBonus ?? stats?.meleeBonus) || 0)), guard = Math.max(0, Math.min(.95, Number(stats?.damageReduction) || 0));
  const listeners = Math.min(TU.listenerCap, Math.max(0, Math.floor(Number(save?.farArray?.listeners) || 0))), k = reopenScale(Math.min(Math.max(0, Number(n) || 0), WATCHER_ARC.reopen.at.length));
  return { hp: Math.max(1, Math.round((perHit * (TU.hits + TU.perListener * listeners) + TU.level * Math.max(1, Number(save.level) || 1)) * k.health)), damage: Math.max(4, Math.round((Number(save.maxHp) || 60) * TU.share / (1 - guard) * k.damage)), k };
}
// The Watcher tuned to the Wayfarer, last (game.ts loadArea, over the region's scaling; the Threat Sigil's health is laid on after,
// then watcherLivesBegin splits it into its bars). `n`: the arena's count (step 10: a reopened eye is a stage higher, at most the
// reopenings' stages: past them the depth does the rest); `at`: the eye's section ({ rx, ry }).
export function tuneWatcher(c, save, stats, n = 0, at = null) {
  const v1 = watcherV1Vitals(save, stats, n), ref = WATCHER_REFERENCE.fn ? WATCHER_REFERENCE.fn(save, stats, at) : null, R = V.reference;
  const hp = ref ? Math.max(v1.hp, Math.round((Number(ref.hp) || 0) * R.hpScale * v1.k.health)) : v1.hp, damage = ref ? Math.max(v1.damage, Math.round((Number(ref.damage) || 0) * R.damageShare * v1.k.damage)) : v1.damage;
  c.maxHp = c.hp = hp; c.damage = damage;
  delete c.sigilHp; delete c.watcherFight; // the game lays the Threat Sigil's health over this (Game.applyThreatSigil); a fresh fight
  Object.assign(c, { name: WATCHER_FIGHT.text.name, foundryName: WATCHER_FIGHT.text.name, watcherBoss: true, worldBoss: true, aggro: true, scale: TU.scale, bodyRadius: .5 * TU.scale, noRewards: false, packAttacks: [], packBossAttacks: [], watcherTuning: WATCHER_FIGHT.version, ...(ref && Number.isFinite(ref.ring) ? { watcherRing: ref.ring } : {}) });
  return c;
}

// ------------------------------------------------------------------------------------------------ the lives
// Life I's lid and eye by its bar's share ("leave it open" opens the eye sooner, the Eye phase lengthened).
export function watcherBands(save) { return { eye: save?.farArray?.ending === "open" ? V.one.openEye : V.one.eye }; }
export function watcherPhaseFor(share, save, life = 1) { return life >= 3 ? "page" : life === 2 ? "stroke" : share > watcherBands(save).eye ? "lid" : "eye"; }
// A small deterministic sequence per Watcher (the mirror's way), so a fight plays the same from the same state.
const rand = (F, salt) => { F.seq = (Number(F.seq) || 0) + 1; const n = Math.sin(F.seq * 12.9898 + salt * 78.233) * 43758.5453; return n - Math.floor(n); };
const O1 = V.one, O2 = V.two, O3 = V.three;
const ink = () => ({ on: false, y: 0, dir: 1, x0: 0, x1: 0, head: 0, left: 0, total: 0, linger: 0, hit: false });
const fresh = () => ({ v: WATCHER_FIGHT.version, life: 1, phase: "lid", bars: null, total: 0, shift: null, turn: 0, seq: 0, t: 0, near: 0, blinkRest: 0, blink: null,
  px: null, py: null, vx: 0, vy: 0, cx: CX + .5, cy: CY + .45,
  sound: O1.sounding.every, ping: 0, ring: { on: false, r: 0, hit: false },
  fieldsIn: O1.fields.every, fields: [], fallIn: O1.fall.first, fall: null, fallK: 0,
  gazeIn: O1.gaze.first, gaze: null, gaze2In: 0, gaze2: null, tearsIn: O1.tears.every, frozen: [], throwIn: 0, throwing: false,
  broken: false, rim: 0, rimCrack: null, cut: null, sunderIn: O2.sunder.first, sunder: null, fold: null,
  fade: null, page: false, drift: 0, inkIn: O2.ink.first, ink: [ink(), ink(), ink()], reflectIn: O2.tools.first, reflected: 0, lastIn: O3.last.first, last: null, pfold: null, sw: swordState() });
// The fight's state on the actor (made once; a state from another version, or none, starts afresh). A last breath, saved under any
// version, is kept as it is: Through the Gate is never lost to a load (it is its last life).
export function watcherFightOf(e) {
  const F = e.watcherFight;
  if (F && typeof F === "object" && F.breath && typeof F.breath === "object") { if (!(F.life >= 1)) F.life = WATCHER_LIVES; return F; }
  if (F && typeof F === "object" && F.v === WATCHER_FIGHT.version && F.life >= 1 && F.life <= WATCHER_LIVES && WATCHER_PHASES.includes(F.phase)) return F;
  return (e.watcherFight = fresh());
}
// Its bars (game.ts, once its health is whole: after the Threat Sigil's): `total` split into the three lives, life I's up.
export function watcherLivesBegin(e) {
  const F = watcherFightOf(e); if (F.breath || Array.isArray(F.bars)) return F;
  const total = Math.max(WATCHER_LIVES, Math.round(Number(e.maxHp) || 1)); F.total = total; F.bars = V.bars.map((k) => Math.max(1, Math.round(total * k)));
  e.maxHp = e.hp = F.bars[0]; return F;
}
export const watcherLife = (e) => (e?.watcherFight && Number(e.watcherFight.life) >= 1 ? Number(e.watcherFight.life) : 1);
// A blow that would end life I or II (game.ts defeatEnemy, before anything is paid): held. It transforms (`shift`), untouchable,
// everything it laid cleared, onto its next bar. Returns the life it comes back on, or 0 (its last life: it falls, or breathes).
export function watcherLifeHold(e) {
  if (!e?.watcherBoss) return 0; const F = watcherFightOf(e); if (F.breath || !(F.life < WATCHER_LIVES)) return 0;
  if (!Array.isArray(F.bars)) watcherLivesBegin(e);
  F.life++; F.phase = watcherPhaseFor(1, null, F.life); F.shift = { left: V.shift, total: V.shift, to: F.life }; clearLaid(F);
  if (F.life === 2) { F.gazeIn = O2.gaze.first; F.tearsIn = O2.tears.every; } // its moves' first beats in the new life
  e.dead = false; e.maxHp = e.hp = F.bars[F.life - 1]; e.untargetable = true; e.hitFlash = 0;
  if (F.life === 3) { e.x = CX; e.y = CY; } // the Swordsman stands up where the eye was
  return F.life;
}
function clearLaid(F) {
  F.turn = 0; F.fields = []; F.fall = null; F.gaze = null; F.gaze2 = null; F.cut = null; F.fold = null; F.blink = null; F.frozen = []; F.throwing = false; F.throwIn = 0;
  F.ring.on = false; F.rimCrack = null; F.last = null; F.pfold = null; for (const q of F.ink) q.on = false;
  F.sunder = null; // a sunder line left open goes with the next floor laid (life III's page)
  if (F.sw) swordClear(F.sw); // the Swordsman's beams, rings, after-images and waves
}
// What the renderer darkens while the lid is down: { level, light } (one object per state, reused), or null.
export function watcherDarkness(e, save) {
  if (!e || e.dead) return null; const F = e.watcherFight; if (!F || F.phase !== "lid" || F.breath || F.life > 1) return null;
  return save?.farArray?.ending === "close" ? DARK_CLOSED : DARK_OPEN;
}
const DARK_OPEN = f({ level: 1, light: WATCHER_FIGHT.lid.light }), DARK_CLOSED = f({ level: 1, light: WATCHER_FIGHT.lid.closed });

// ------------------------------------------------------------------------------------------------ every frame
// `w`: { dt, now, save, player, enemies, projectiles, open(x, y), hurt(source, amount, { jumpable }), say(text), kit: { tool, spell },
//   reflect(owner, x, y, i, fields) (makes a reflection: game.ts), fold(x, y) (sets the Wayfarer down on the open tile nearest),
//   and in the game map, lay(tiles) (the arena's tiles replaced: the floor broken, or the page), moveOut(x, y) (the way back moved) }.
// Moves itself every frame (the pack AI never runs for it). Allocates only when something is laid.
const C = { x: 0, y: 0 }, P = { x: 0, y: 0 }, AIM = { x: 0, y: 0 };
const centreOf = (e, o) => { o.x = e.x + .5; o.y = e.y + .45; return o; };
const playerAt = (p, o) => { o.x = p.x + .5; o.y = p.y + .52; return o; };
const d2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
// Distance squared from (px, py) to the segment (ax, ay)-(bx, by).
function segD2(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return d2(px, py, ax + dx * t, ay + dy * t); }
const blow = (e, k) => Math.max(1, Math.round((Number(e.damage) || 10) * k));
const shotsUp = (w) => { let n = 0; for (const q of w.projectiles) if (q.watcherShot && !q.dead) n++; return n; };

export function tickWatcher(e, w) {
  const dt = Math.max(0, Number(w.dt) || 0); if (!(dt > 0) || e.dead) return true;
  const F = watcherFightOf(e), X = WATCHER_FIGHT;
  F.t += dt; e.closeViewHead = V.heads[Math.max(0, Math.min(V.heads.length, Number(F.life) || 1) - 1)];
  if (F.breath) { F.breath.t = (Number(F.breath.t) || 0) + dt; e.untargetable = false; return true; } // step 9: on its last breath it does nothing at all
  if (!Array.isArray(F.bars)) watcherLivesBegin(e);
  if (F.life === 2 && !F.shift) driftTick(e, F, dt); // the Reader floats over the breaking floor; the Swordsman (life III) walks itself
  const c = centreOf(e, C), p = playerAt(w.player, P); F.cx = c.x; F.cy = c.y;
  // her pace, so the fields are laid where she is going (a fold's jump is not a pace: it is capped)
  if (F.px == null) { F.px = p.x; F.py = p.y; } else { const k = Math.min(1, dt * 6), cap = 8; let vx = (p.x - F.px) / dt, vy = (p.y - F.py) / dt; if (vx * vx + vy * vy > cap * cap) vx = vy = 0; F.vx += (vx - F.vx) * k; F.vy += (vy - F.vy) * k; F.px = p.x; F.py = p.y; }
  if (F.shift) return shiftTick(e, w, F, dt);
  if (F.fade) fadeTick(e, w, F, dt);
  // Life I: the lid lifts at its band (it holds shut, untouchable, for `turn`, clears what was laid, and says so).
  if (F.life === 1 && F.phase === "lid" && watcherPhaseFor((Number(e.hp) || 0) / (Number(e.maxHp) || 1), w.save, 1) === "eye") { F.phase = "eye"; F.turn = X.turn; F.fields = []; F.fall = null; F.ring.on = false; F.blink = null; w.say?.(X.text.phase.eye); }
  if (F.turn > 0) { F.turn = Math.max(0, F.turn - dt); e.untargetable = F.turn > 0; if (F.turn > 0) return true; }
  e.untargetable = false;
  { const fc = e.facing && typeof e.facing === "object" ? e.facing : (e.facing = { x: 0, y: 0 }); fc.x = Math.sign(p.x - c.x) || 0; fc.y = Math.sign(p.y - c.y) || 0; } // turned toward the Wayfarer, in place
  if (F.life < 3) blinkTick(e, w, F, c, p, dt); // the lid's blink; the Swordsman answers closeness with its stance and its circles
  if (F.life === 1) { if (F.phase === "lid") lidTick(e, w, F, c, p, dt); else { mirrorTick(e, w, F, c, p, dt); gazeTick(e, w, F, "gaze", c, p, dt, O1.gaze, 0); tearsTick(e, w, F, c, dt, O1.tears); } }
  else if (F.life === 2) strokeTick(e, w, F, c, p, dt);
  else pageTick(e, w, F, c, p, dt);
  return true;
}
// The blink: too long at it, and the lid comes down round it.
function blinkTick(e, w, F, c, p, dt) {
  const B = WATCHER_FIGHT.blink, near = d2(p.x, p.y, c.x, c.y) <= B.near * B.near;
  F.blinkRest = Math.max(0, F.blinkRest - dt); F.near = near ? F.near + dt : Math.max(0, F.near - dt * 2);
  if (!F.blink && F.near >= B.after && !(F.blinkRest > 0)) { F.blink = { left: B.telegraph, total: B.telegraph }; F.near = 0; }
  if (F.blink && (F.blink.left -= dt) <= 0) { if (d2(p.x, p.y, c.x, c.y) <= B.radius * B.radius) w.hurt(e, blow(e, B.damage), { jumpable: false }); F.blink = null; F.blinkRest = B.rest; }
}
// The transform between lives: untouchable; into life II the floor cracks along the stroke and breaks as it ends; into life III the
// floor gives way, the white fade, the page laid at its middle.
function shiftTick(e, w, F, dt) {
  const S = F.shift; S.left -= dt; e.untargetable = true;
  if (S.to === 3 && !F.fade && !F.page && S.left <= O3.fade + O3.fadeEnd) F.fade = { left: O3.fade, total: O3.fade };
  if (F.fade) fadeTick(e, w, F, dt);
  if (S.left > 0) return true;
  F.shift = null; e.untargetable = false;
  if (S.to === 2 && !F.broken) { F.broken = true; lay(e, w, F, true); w.say?.(WATCHER_FIGHT.text.phase.stroke); }
  if (S.to === 3 && !F.page) { F.page = true; layPage(e, w, F); }
  return true;
}
function fadeTick(e, w, F, dt) {
  const Fd = F.fade; Fd.left -= dt;
  if (!F.page && Fd.left <= Fd.total / 2) { F.page = true; layPage(e, w, F); }
  if (Fd.left <= 0) F.fade = null;
}
// The floor laid again from the fight's state (watcher-floor.ts), and the Wayfarer, if the stones under her went, caught further in
// (`hurt`: a fall's blow).
const STATE = { rim: A.radius + 1, cuts: [0, 0, 0, 0], n: 0 };
function floorState(F) {
  STATE.rim = F.rim > 0 ? O2Rim(F.rim) : A.radius + 1; STATE.n = 0;
  if (F.sunder && F.sunder.open > 0) for (let i = 0; i < F.sunder.cn; i++) STATE.cuts[STATE.n++] = F.sunder.cut[i];
  return STATE;
}
const O2Rim = (k) => V.floor.rim[Math.max(0, Math.min(V.floor.rim.length, k) - 1)];
function lay(e, w, F, hurt) {
  if (typeof w.lay !== "function" || !w.map || F.page) return false;
  const base = floorBase(w.map); if (!base) return false;
  w.lay(brokenFloor(base, A, V.floor, floorState(F))); settle(e, w, hurt); return true;
}
function layPage(e, w, F) {
  for (const q of F.ink) q.on = false;
  if (typeof w.lay !== "function" || !w.map) return false;
  const base = floorBase(w.map); if (!base) return false;
  w.lay(pageFloor(base, A, V.page, w.map.id)); w.moveOut?.(V.page.out.x, V.page.out.y); settle(e, w, false); w.say?.(WATCHER_FIGHT.text.phase.page); return true;
}
function settle(e, w, hurt) {
  const p = w.player; if (w.open(p.x, p.y)) return;
  if (hurt) { w.hurt(e, blow(e, O2.fall), { jumpable: false }); w.say?.(WATCHER_FIGHT.text.fall); }
  w.fold(p.x, p.y);
}

// ------------------------------------------------------------------------------------------------ life I: the Shut Eye
function lidTick(e, w, F, c, p, dt) {
  const S = O1.sounding, K = O1.fields, R = F.ring;
  if ((F.sound -= dt) <= 0) { F.sound = S.every; F.ping = (Number(F.ping) || 0) + 1; R.on = true; R.r = .6; R.hit = false; } // a ring of sound from it (drawn), that hurts as it passes
  if (R.on) {
    R.r += S.speed * dt; const dd = d2(p.x, p.y, c.x, c.y), lo = Math.max(0, R.r - S.width / 2), hi = R.r + S.width / 2;
    if (!R.hit && dd >= lo * lo && dd <= hi * hi) { R.hit = true; w.hurt(e, blow(e, S.damage), { jumpable: true }); }
    if (R.r > S.reach) R.on = false;
  }
  if ((F.fieldsIn -= dt) <= 0) { // laid where she is going: the first on it, the rest round it
    F.fieldsIn = K.every; const ax = p.x + F.vx * K.lead, ay = p.y + F.vy * K.lead, lead = w.open(ax - .5, ay - .52);
    for (let i = 0; i < K.count && F.fields.length < WATCHER_FIGHT.caps.fields; i++) {
      const a = rand(F, 1) * Math.PI * 2, r = i === 0 ? 0 : K.spread * (.45 + .55 * rand(F, 2)), bx = lead ? ax : p.x, by = lead ? ay : p.y, x = bx + Math.cos(a) * r, y = by + Math.sin(a) * r;
      if (w.open(x - .5, y - .52)) F.fields.push({ x, y, left: K.arming, total: K.arming });
    }
  }
  for (let i = F.fields.length - 1; i >= 0; i--) { const q = F.fields[i]; if ((q.left -= dt) > 0) continue; if (d2(p.x, p.y, q.x, q.y) <= K.radius * K.radius) w.hurt(e, blow(e, K.damage), { jumpable: false }); F.fields.splice(i, 1); }
  const Fa = O1.fall; // the lid falls on the middle of the floor, then on its outer ring, by turns
  if (!F.fall && (F.fallIn -= dt) <= 0) { F.fallIn = Fa.every; F.fall = { left: Fa.telegraph, total: Fa.telegraph, outer: (F.fallK = (Number(F.fallK) || 0) + 1) % 2 === 0 }; }
  if (F.fall && (F.fall.left -= dt) <= 0) {
    const dd = d2(p.x, p.y, c.x, c.y), inner = Fa.inner * Fa.inner;
    if (F.fall.outer ? dd > inner && dd <= Fa.outer * Fa.outer : dd <= inner) w.hurt(e, blow(e, Fa.damage), { jumpable: false });
    F.fall = null;
  }
}
// A gaze (`slot` "gaze" or "gaze2"): it follows where the Wayfarer stands (or, with `lead`, where she is going) for `track` s at
// `follow` tiles a second, holds for `lock`, then cuts along the line from `o`; with `sweep` it sweeps on toward her side for `time`.
function gazeTick(e, w, F, slot, o, p, dt, G, lead) {
  const inKey = slot === "gaze" ? "gazeIn" : "gaze2In";
  if (!F[slot] && (F[inKey] -= dt) <= 0) { F[inKey] = G.every; F[slot] = { x: p.x + F.vx * lead, y: p.y + F.vy * lead, track: G.track, lock: G.lock, sweep: null, ox: o.x, oy: o.y }; }
  const g = F[slot]; if (!g) return;
  g.ox = o.x; g.oy = o.y;
  if (g.track > 0) { g.track -= dt; const tx = p.x + F.vx * lead, ty = p.y + F.vy * lead, dx = tx - g.x, dy = ty - g.y, m2 = dx * dx + dy * dy, step = G.follow * dt; if (m2 <= step * step) { g.x = tx; g.y = ty; } else { const m = Math.sqrt(m2); g.x += dx / m * step; g.y += dy / m * step; } return; }
  if (g.sweep) { // the follow-through: the beam swings on, once
    const s = g.sweep; s.a += s.step * dt; s.left -= dt; const L = G.length, r = G.width / 2 + .3;
    if (!s.hit && segD2(p.x, p.y, o.x, o.y, o.x + Math.cos(s.a) * L, o.y + Math.sin(s.a) * L) <= r * r) { s.hit = true; w.hurt(e, blow(e, G.sweep.damage), { jumpable: false }); }
    if (s.left <= 0) F[slot] = null; return;
  }
  if ((g.lock -= dt) > 0) return;
  const dx = g.x - o.x, dy = g.y - o.y, m = Math.sqrt(dx * dx + dy * dy) || 1, ex = o.x + dx / m * G.length, ey = o.y + dy / m * G.length, r = G.width / 2 + .3;
  if (segD2(p.x, p.y, o.x, o.y, ex, ey) <= r * r) w.hurt(e, blow(e, G.damage), { jumpable: false });
  if (G.sweep) { const side = (dx * (p.y - o.y) - dy * (p.x - o.x)) >= 0 ? 1 : -1; g.sweep = { a: Math.atan2(dy, dx), step: side * G.sweep.arc / G.sweep.time, left: G.sweep.time, hit: false }; }
  else F[slot] = null;
}
function tearsTick(e, w, F, c, dt, T) {
  if ((F.tearsIn -= dt) > 0) return; F.tearsIn = T.every;
  const room = WATCHER_FIGHT.caps.shots - shotsUp(w), n = Math.min(T.count, room), a0 = rand(F, 3) * Math.PI * 2;
  for (let i = 0; i < n; i++) { const a = a0 + i * Math.PI * 2 / T.count; w.projectiles.push({ id: `${e.id}:tear:${F.seq}:${i}`, x: c.x + Math.cos(a) * .7, y: c.y + Math.sin(a) * .7, dx: Math.cos(a), dy: Math.sin(a), speed: T.speed, life: T.life, damage: blow(e, T.damage), hostile: true, path: "straight", age: 0, hits: {}, watcherShot: true }); }
}
// The mirror: the Wayfarer's shots that come within `radius` stop in the air round it (at most `max`); after `hold` they come back one
// every `every` s, at `share` of their damage (listener-mirror.ts MIRROR_FORM.freeze, its numbers as they are).
function mirrorTick(e, w, F, c, p, dt) {
  const M = WATCHER_FIGHT.eye.freeze, R2 = M.radius * M.radius;
  if (!F.throwing) for (const q of w.projectiles) {
    if (q.hostile || q.dead || F.frozen.length >= WATCHER_FIGHT.caps.frozen || d2(q.x, q.y, c.x, c.y) > R2) continue;
    q.dead = true; F.frozen.push({ x: q.x, y: q.y, damage: Math.max(1, Number(q.damage) || 1) }); if (!(F.throwIn > 0)) F.throwIn = M.hold;
  }
  if (!F.frozen.length) { F.throwing = false; return; }
  if ((F.throwIn -= dt) > 0) return;
  F.throwing = true; const s = F.frozen.shift(), dx = p.x - s.x, dy = p.y - s.y, m = Math.sqrt(dx * dx + dy * dy) || 1;
  w.projectiles.push({ id: `${e.id}:mirror:${F.seq = (Number(F.seq) || 0) + 1}`, x: s.x, y: s.y, dx: dx / m, dy: dy / m, speed: M.speed, life: M.life, damage: Math.max(1, Math.round(s.damage * M.share)), hostile: true, path: "straight", age: 0, hits: {}, mirrored: true, watcherShot: true });
  F.throwIn = F.frozen.length ? M.every : 0; if (!F.frozen.length) F.throwing = false;
}

// ------------------------------------------------------------------------------------------------ life II: the Stroke (the Reader)
// The quarter of the floor (x, y) stands in: 0 north-west, 1 north-east, 2 south-west, 3 south-east of the pupil.
export const quarterOf = (x, y) => (x >= CX + .5 ? 1 : 0) + (y >= CY + .5 ? 2 : 0);
function strokeTick(e, w, F, c, p, dt) {
  // the rim, a step at each share of the bar, cracking first
  const share = (Number(e.hp) || 0) / (Number(e.maxHp) || 1);
  if (!F.rimCrack && F.rim < Math.min(O2.at.length, WATCHER_FIGHT.caps.rim) && share <= O2.at[F.rim]) { F.rimCrack = { left: O2.crack, total: O2.crack, k: F.rim + 1 }; w.say?.(WATCHER_FIGHT.text.crack); }
  if (F.rimCrack && (F.rimCrack.left -= dt) <= 0) { F.rim = F.rimCrack.k; F.rimCrack = null; lay(e, w, F, true); }
  sunderTick(e, w, F, c, p, dt);
  readerTick(e, w, F, c, p, dt);
  tearsTick(e, w, F, c, dt, O2.tears);
}
// Sunder: its tools score lines out from the iris, telegraphed, then cut; each opens the floor along it for `hold` s, unless opening
// it would strand floor (one reachability pass a line, watcher-floor.ts sunderKeeps). At most `caps.sunder` lines.
function sunderTick(e, w, F, c, p, dt) {
  const S = O2.sunder;
  if (!F.sunder && (F.sunderIn -= dt) <= 0) {
    F.sunderIn = S.every; const n = Math.min(WATCHER_FIGHT.caps.sunder, S.lines[0] + Math.floor(rand(F, 7) * (S.lines[1] - S.lines[0] + 1))), a0 = rand(F, 8) * Math.PI * 2, a = [];
    for (let i = 0; i < n; i++) a.push(a0 + i * Math.PI * 2 / n + (rand(F, 9) - .5) * .4);
    F.sunder = { a, n, left: S.telegraph, total: S.telegraph, open: 0, cut: [0, 0, 0, 0], cn: 0 };
  }
  const s = F.sunder; if (!s) return;
  const ax = CX + .5, ay = CY + .45; // from the iris, wherever the Reader drifts
  if (s.left > 0) {
    if ((s.left -= dt) > 0) return;
    const r = S.width / 2 + .3, inner = V.floor.sunder.inner; let hit = false;
    for (let i = 0; i < s.n; i++) { const ux = Math.cos(s.a[i]), uy = Math.sin(s.a[i]); if (segD2(p.x, p.y, ax + ux * inner, ay + uy * inner, ax + ux * S.reach, ay + uy * S.reach) <= r * r) hit = true; }
    if (hit) w.hurt(e, blow(e, S.damage), { jumpable: false });
    const base = w.map ? floorBase(w.map) : null; s.cn = 0;
    if (base && typeof w.lay === "function") { const st = floorState(F); for (let i = 0; i < s.n; i++) if (sunderKeeps(base, A, V.floor, st, s.a[i])) { s.cut[s.cn++] = s.a[i]; st.cuts[st.n++] = s.a[i]; } }
    s.open = S.hold; if (s.cn) lay(e, w, F, true); return;
  }
  if ((s.open -= dt) <= 0) { const had = s.cn > 0; F.sunder = null; if (had) lay(e, w, F, false); }
}
// The Reader drifts slowly over the broken floor, on a figure round the pupil (from it: the figure starts there). It floats: the
// chasm is nothing to it.
function driftTick(e, F, dt) {
  const D = O2.drift; F.drift = (Number(F.drift) || 0) + D.speed * dt;
  e.x = CX + Math.sin(F.drift) * D.radius; e.y = CY + Math.sin(F.drift * 2) * D.radius * .5;
}
// The Reader's own: writing lines across the floor, her own tools (reflections), its reading gaze.
function readerTick(e, w, F, c, p, dt) {
  const I = O2.ink;
  // writing lines: along the row nearest her, from one side across; the written line hurts while it is fresh (once a line)
  if ((F.inkIn -= dt) <= 0) {
    F.inkIn = I.every; let q = null; for (const k of F.ink) if (!k.on) { q = k; break; }
    if (q) { const dir = rand(F, 10) < .5 ? 1 : -1, y = Math.max(I.rows[0], Math.min(I.rows[1], Math.round(p.y - .5))) + .5; Object.assign(q, { on: true, y, dir, x0: dir > 0 ? I.x0 : I.x1, x1: dir > 0 ? I.x1 : I.x0, head: dir > 0 ? I.x0 : I.x1, left: I.telegraph, total: I.telegraph, linger: I.linger, hit: false }); }
  }
  for (const q of F.ink) {
    if (!q.on) continue;
    if (q.left > 0) { q.left -= dt; continue; }
    const done = q.dir > 0 ? q.head >= q.x1 : q.head <= q.x1;
    if (!done) q.head += q.dir * I.speed * dt; else if ((q.linger -= dt) <= 0) { q.on = false; continue; }
    const lo = Math.min(q.x0, q.head), hi = Math.max(q.x0, q.head), r = I.width / 2 + .2;
    if (!q.hit && Math.abs(p.y - q.y) < r && p.x >= lo - .3 && p.x <= hi + .3) { q.hit = true; w.hurt(e, blow(e, I.damage), { jumpable: true }); }
  }
  // her own tools: reflections of her step out of it
  const R = WATCHER_FIGHT.tools.reflections, T = O2.tools;
  if ((F.reflectIn -= dt) <= 0) {
    F.reflectIn = T.every; let mine = 0; for (const q of w.enemies) if (q.watcherReflection && !q.dead && q.summonedBy === e.id) mine++;
    if (mine < Math.min(T.max, WATCHER_FIGHT.caps.reflections)) {
      const i = (F.reflected = (Number(F.reflected) || 0) + 1), a = rand(F, 5) * Math.PI * 2;
      w.reflect(e, e.x, e.y, i, { hpShare: R.hp, life: R.life, spread: { x: Math.cos(a), y: Math.sin(a), left: R.spread }, packAttacks: ["clawSweep", "longStab", ...(w.kit?.spell ? ["shockwave"] : [])], archer: !!w.kit?.tool && rand(F, 6) < .5, shotIn: R.shotEvery[0] });
    }
  }
  gazeTick(e, w, F, "gaze", c, p, dt, O2.gaze, 0); // the reading gaze
}

// ------------------------------------------------------------------------------------------------ life III: the Unread Page (the Swordsman)
// Is y within `band` of one of the page's ruled lines (the plant's waves run along them)?
const P3 = V.page;
const onRule = (y, band) => { const ry = y - (P3.y0 + P3.rule - 1) - .82; const k = Math.round(ry / P3.rule); return Math.abs(ry - k * P3.rule) <= band && y > P3.y0 && y < P3.y1 - P3.foot + 1; };
// The folds its cuts make: the page's half she stands in over onto the other (its crease the page's middle), or her quarter.
function startFold(F, p) {
  if (F.pfold || F.fold) return; const ax = Math.abs(p.x - (CX + .5)) >= Math.abs(p.y - (CY + .5));
  if (rand(F, 13) < .5) { const Q = O3.quarter; F.fold = { q: quarterOf(p.x, p.y), left: Q.telegraph, total: Q.telegraph }; return; }
  const Fo = O3.fold; F.pfold = { axis: ax ? "x" : "y", side: ax ? Math.sign(p.x - (CX + .5)) || 1 : Math.sign(p.y - (CY + .5)) || 1, left: Fo.telegraph, total: Fo.telegraph };
}
function pageTick(e, w, F, c, p, dt) {
  swordTick(e, w, F, p, dt, (Number(e.hp) || 0) / (Number(e.maxHp) || 1), startFold, onRule);
  // the Last Line: the whole page struck but one blank place, away from her (on its own beat, between its moves)
  const L = O3.last;
  if (!F.last && (F.lastIn -= dt) <= 0 && F.sw.phase === "gap") {
    F.lastIn = L.every; let bx = p.x, by = p.y;
    for (let k = 0; k < 8; k++) { const a = rand(F, 11) * Math.PI * 2, r = L.away[0] + rand(F, 12) * (L.away[1] - L.away[0]), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (w.open(x - .5, y - .52)) { bx = x; by = y; break; } }
    F.last = { x: bx, y: by, left: L.telegraph, total: L.telegraph }; F.sw.gap = Math.max(F.sw.gap, L.telegraph); w.say?.(WATCHER_FIGHT.text.last);
  }
  if (F.last && (F.last.left -= dt) <= 0) { if (d2(p.x, p.y, F.last.x, F.last.y) > L.blank * L.blank) w.hurt(e, blow(e, L.damage), { jumpable: false }); F.last = null; }
  // the page folds over along its middle: the half she stands in, onto the other, and its crease
  const Fo = O3.fold;
  if (F.pfold && (F.pfold.left -= dt) <= 0) {
    const q = F.pfold, off = q.axis === "x" ? p.x - (CX + .5) : p.y - (CY + .5);
    if (Math.abs(off) < Fo.crease) w.hurt(e, blow(e, Fo.damage), { jumpable: false });
    if (Math.sign(off) === q.side && w.fold(q.axis === "x" ? 2 * (CX + .5) - p.x - .5 : p.x - .5, q.axis === "y" ? 2 * (CY + .5) - p.y - .52 : p.y - .52)) w.say?.(WATCHER_FIGHT.text.pageFold);
    F.pfold = null;
  }
  // or a quarter of it over to the opposite one, through the pupil, with its crease
  const Q = O3.quarter;
  if (F.fold && (F.fold.left -= dt) <= 0) {
    if (Math.abs(p.x - (CX + .5)) < Q.crease || Math.abs(p.y - (CY + .5)) < Q.crease) w.hurt(e, blow(e, Q.damage), { jumpable: false });
    if (quarterOf(p.x, p.y) === F.fold.q && w.fold(2 * (CX + .5) - p.x - .5, 2 * (CY + .5) - p.y - .52)) w.say?.(WATCHER_FIGHT.text.pageFold);
    F.fold = null;
  }
}
// A reflection's own turn (the mirror's reflections, counted down by dt). Returns true when it moved itself (the pack AI is skipped);
// otherwise its kit (the sweep, the lance, the shockwave) is the pack AI's.
export function tickWatcherReflection(q, w) {
  const R = WATCHER_FIGHT.tools.reflections, dt = Math.max(0, Number(w.dt) || 0), owner = w.enemies.find((o) => o.id === q.summonedBy);
  if (!owner || owner.dead || (q.life = (Number(q.life) || 0) - dt) <= 0) { q.dead = true; q.faded = true; q.noRewards = true; q.rewarded = true; return true; }
  const s = q.spread; if (s && s.left > 0) { s.left -= dt; const step = R.spreadSpeed * dt, x = q.x + s.x * step, y = q.y + s.y * step; if (w.open(x, y)) { q.x = x; q.y = y; } else s.left = 0; return true; }
  if (q.archer && (q.shotIn = (Number(q.shotIn) || 0) - dt) <= 0) {
    const pc = playerAt(w.player, AIM), qx = q.x + .5, qy = q.y + .45, dx = pc.x - qx, dy = pc.y - qy, m2 = dx * dx + dy * dy, r0 = R.shotRange[0], r1 = R.shotRange[1];
    if (m2 >= r0 * r0 && m2 <= r1 * r1 && shotsUp(w) < WATCHER_FIGHT.caps.shots) { const m = Math.sqrt(m2) || 1; w.projectiles.push({ id: `${q.id}:shot:${Math.round((Number(q.life) || 0) * 1000)}`, x: qx + dx / m * .4, y: qy + dy / m * .4, dx: dx / m, dy: dy / m, speed: R.shotSpeed, life: R.shotLife, damage: Math.max(1, Math.round((Number(q.baseDamage) || 1) * R.shotDamage)), hostile: true, path: "straight", age: 0, hits: {}, watcherShot: true }); }
    q.shotIn = R.shotEvery[0] + (R.shotEvery[1] - R.shotEvery[0]) * ((hashSeed(`${q.id}:${Math.round(q.life * 10)}`) % 1000) / 1000);
  }
  return false;
}

// ------------------------------------------------------------------------------------------------ the felling: the Lid Comes Down
// What its last breath asks for: "gate" (Touch, not the killing blow) with all four hidden conditions held (watcher-hidden.ts), else
// "lid".
export function watcherLastBreath(save) { return watcherGateAsked(save) ? "gate" : "lid"; }
// A blow that would fell it on its last life (game.ts defeatEnemy, before anything is paid; after watcherLifeHold): on a journey whose
// last breath asks for Touch, it is held. The first such blow begins the breath (everything it had laid cleared, the lid up); within
// `grace` of it a blow is held again. Returns "begun", "held", or null (it falls: the Lid, or the Touch itself). Leaves it alive at
// `breath.hp` when held.
export function watcherBreathHold(e, save) {
  if (!e?.watcherBoss || e.watcherTouched || watcherLastBreath(save) !== "gate") return null;
  const F = watcherFightOf(e), B = WATCHER_FIGHT.breath;
  if (!F.breath && F.v === WATCHER_FIGHT.version && F.life < WATCHER_LIVES) return null; // only its last life breathes
  if (F.breath && (Number(F.breath.t) || 0) >= B.grace) return null;
  const begun = !F.breath;
  if (begun) { F.breath = { t: 0 }; F.shift = null; F.fade = null; if (F.ring) clearLaid(F); else { F.turn = 0; F.fields = []; F.fall = null; F.gaze = null; F.fold = null; F.cut = null; F.blink = null; F.frozen = []; F.throwing = false; F.throwIn = 0; } }
  e.dead = false; e.hp = B.hp; e.untargetable = false; e.hitFlash = 0;
  return begun ? "begun" : "held";
}
// The Touch laid beside it while it breathes (game.ts watcherBreath; kept on the arena's objects, so a save resumes it). `e`: the
// Watcher (the Reader drifts on its page), or none (the pupil).
export function watcherTouchObject(e = null) {
  const B = WATCHER_FIGHT.breath, T = WATCHER_FIGHT.text, x = e && Number.isFinite(e.x) ? Math.round(e.x) : CX, y = e && Number.isFinite(e.y) ? Math.round(e.y) : CY;
  return { id: "watcher-touch", kind: "watcherTouch", name: T.touchName, x: x + B.touch.dx, y: y + B.touch.dy, state: "open", actions: ["touch"], actionLabels: { touch: T.touchLabel }, lore: T.breath };
}
export const watcherBreathing = (e) => !!(e?.watcherBoss && !e.dead && e.watcherFight?.breath);
// A save made on its last breath on the page (life III): the page laid again on load (game.ts loadArea), the way back on its foot.
// The only floor a load ever lays other than the floor as laid; true when it did.
export function watcherRestoreFloor(map, e) {
  if (!map?.watcherArena || !watcherBreathing(e) || e.watcherFight.page !== true) return false;
  const base = floorBase(map); if (!base) return false; map.tiles = pageFloor(base, A, V.page, map.id);
  const o = (map.objects || []).find((q) => q.watcherArenaOut); if (o) { o.x = V.page.out.x; o.y = V.page.out.y; } return true;
}
// The arena first seen: `seen`, its line and The Watcher Seen (once). True the first time.
export function watcherSeen(save) {
  if (!save?.narrative || save?.watcher?.begun !== true) return false; const w = ensureWatcher(save); if (w.seen === true) return false;
  w.seen = true; watcherBeat(save, "seen"); return true;
}
// The Watcher felled (the Lid): `felled` up, the ring it fell at, the depth (Immersion) it fell at, three boons offered; the beats
// (The Lid Comes Down, then Through Your Own Eyes, which waits behind it). Once per eye: false when this eye was already felled.
// `ring`: sections out, whole.
export function watcherFelled(save, ring, n = watcherFellings(save), ending = "lid") {
  if (!save?.narrative || save?.watcher?.begun !== true || watcherFellings(save) > n) return false;
  const w = ensureWatcher(save), count = watcherFellings(save) + 1, offer = watcherBoonOffer(save.seed, count);
  w.felled = count; w.at = [...(Array.isArray(w.at) ? w.at : []), Math.max(0, Math.round(Number(ring) || 0))];
  { const was = Array.isArray(w.depths) ? w.depths.slice(0, count - 1) : []; while (was.length < count - 1) was.push(0); w.depths = [...was, watcherDepthNow(save)]; } // watcher-depth.ts: the next eye opens deeper (eyes before depths were kept read as the surface; only the last is ever asked)
  if (Array.isArray(w.offer) && w.offer.length) w.offers = [...(Array.isArray(w.offers) ? w.offers : []), offer]; else w.offer = offer; // an unchosen boon is kept: this one waits behind it (2026-12-16)
  const gate = ending === "gate"; w.ending = gate ? "gate" : "lid"; // step 9: Through the Gate counts as an eye ended, as the Lid does
  if (gate) { w.ascended = true; w.gates = Math.max(0, Math.floor(Number(w.gates) || 0)) + 1; }
  watcherBeat(save, gate ? "gate" : "felled");
  return true;
}
// Waking at the Refuge (the game moves the Wayfarer, then calls this): `woke`, its line and Through Your Own Eyes (after the felling's).
export function watcherWoke(save) { if (!save?.narrative || watcherFellings(save) < 1) return false; const w = ensureWatcher(save), first = w.woke !== true; w.woke = true; watcherBeat(save, "woke"); return first; }
// One of the three offered, chosen: kept in `boons`, the offer gone. True when chosen.
export function chooseWatcherBoon(save, id) {
  const w = save?.watcher; if (!w || !Array.isArray(w.offer) || !w.offer.includes(id) || !Object.hasOwn(WATCHER_ARC.boons, id)) return false;
  w.boons = [...(Array.isArray(w.boons) ? w.boons : []), id];
  const next = Array.isArray(w.offers) ? w.offers.filter((o) => Array.isArray(o) && o.length) : []; w.offer = next.shift() || []; // the next waiting offer comes up
  if (next.length) w.offers = next; else delete w.offers; return true;
}
// What the boss bar shows (game.ts watcherMeter): one record, reused.
const METER = { name: WATCHER_FIGHT.text.name, title: "", hp: 0, maxHp: 1, life: 1, lives: WATCHER_LIVES, shifting: false, breath: false };
export function watcherMeterOf(e) {
  if (!e?.watcherBoss || e.dead) return null; const F = e.watcherFight, life = F?.breath ? WATCHER_LIVES : watcherLife(e);
  METER.hp = Math.max(0, Number(e.hp) || 0); METER.maxHp = Math.max(1, Number(e.maxHp) || 1); METER.life = life; METER.title = V.names[life - 1] || ""; METER.shifting = !!F?.shift; METER.breath = !!F?.breath;
  return METER;
}
