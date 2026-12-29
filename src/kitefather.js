// The Kitefather (Tim, 2026-12-28: "finish the bosses and make all those echoes and all their stuff available once they're defeated";
// design catalogue M4): a mid-boss of the Shattered Coast, the Scattered Isles and the windy peaks. A spider with a lighthouse on its
// back (Tim's rework, 2026-12-28: "a spider with a lighthouse on its back and shoots webs from the lighthouse"): mostly it reads as a
// banded stone tower, a lamp in its crown, carried on eight spindly jointed legs; its spider face stays shut behind a stone visor under
// the tower and opens only for its bite. It flies four razor-edged silk kites on glowing tethers from its lamp, and spits silk from
// the same lamp housing. Cut the strings.
//
// Its moves (each marked on the ground a beat before it lands; the marks are its own pool, drawn by kite-render.ts):
//   kiteStrafe  Kite Strafe: one kite dives along a marked lane through her and past.
//   kiteSweep   Line Sweep: two kites take stations either side of her and cross, so their tethers sweep the marked arc. The big hit:
//               jump it, or dodge through.
//   kiteTangle  Tangle: the kites circle her on a closing ring (it follows her until a beat before it closes); still inside when it
//               closes, she is bound by the lines (struggle with dodge) for KITE.tangle.hold s.
//   kiteReel    Reel In: the anchor reels one kite home along its glowing tether, and a Wayfarer touching that tether is dragged with it.
//   kiteFlash   Lamp Flash: its lamp flares in a marked ring round it; caught, she is struck and dazzled (a white glare over the view).
//   kiteWeb     Web Shot (the rework): its lamp housing swells and it spits a fan of silk globs down marked lanes. A glob that strikes her
//               webs her (one stack, KITE.web); one that misses lands as a sticky web patch that webs whoever stands in it.
//   kiteBite    Bite (the rework): close in, its visor opens on its spider face (the telegraph), it lunges and bites: held a beat,
//               poisoned (the game's poison tick, w.poison) and it mends itself from the bite (KITE.bite.heal of its health).
//   Loose Kites a cut tether does not end its kite: it goes feral for KITE.feral.seconds (fast dives at her), then blows away.
//   Grounded    every line cut, it crashes down; its eight legs thrash at its sides (kiteFlail): only its front and back are safe.
// WEBBED (the rework; KITE.web): a graded status on her, kept on the creature (e.kiteWeb, so it resumes with it). Each stack slows her
// walk, shortens her dodge and makes it cost more stamina; at full stacks she is Stuck for KITE.web.stuck s: no step and no dodge (her
// attacks still work), then she tears free and is spared webbing for KITE.web.immune s. Stacks fall away with time, one every
// KITE.web.decay s, or to a hard mash (Tim, 2026-12-28: "you have to mash hard"; no prompt): every dodge or attack press counts, a
// blocked dodge while Stuck too; KITE.web.mash.strand presses each within KITE.web.mash.gap s of the last tear one strand off, and KITE.web.mash.free of them
// tear her out of Stuck early. One dodge alone does nothing. The game reads it through four one-line hooks (kiteWebMove,
// kiteDodgeCost, kiteStuck, kiteWebStruggle).
// The twist: tethers are line targets. Her swings (game.ts primaryAttack, kiteSwing) and her shots (kiteTick) that cross a tether wear its
// own small pool down (KITE.tether.share of the anchor's health); at nothing it is cut. Cut all four and the anchor is grounded: it lies
// still, its lamp dark, and takes every blow x KITE.grounded.mult for KITE.grounded.seconds, then spins new lines and flies its kites again.
// A kite cut while others still fly is flown again KITE.feral.regrow s after it blows away.
//
// Bounded for the phone: every pool lives on the creature, allocated once (KITE_CAPS: four kite slots, six marks, six bursts, three
// globs, four patches); nothing is allocated per frame. Every choice is hashed from stable ids (its id, its move count): no Math.random.
// One actor (the anchor); the kites, globs and patches are slots of its own record, never creatures. A reload resumes no move
// (resetKiteRuntime): what each kite is (flying with its tether's pool, feral with its time, blown away with its regrowth), the web
// patches, her web and the grounding stay; a kite mid-dive comes back hovering and a glob in the air is gone.
//
// THE ECHO, Tether (beast-passives.ts TETHER; the catalogue's "Tether" for Grapple or Pull tools, which the Wayfarer does not carry: it is
// her thrown tools instead): every tool shot she throws pays out a line from where it left her hand; when the shot ends the line hangs
// TETHER.seconds s, and each foe that crosses it takes TETHER.share of the shot's hit, once a line. A fixed pool of TETHER.lines lines.
//
// Pure: imports random.ts, croc-burrow.ts and beast-passives.ts (data) only, so the pack, the game, both views and the tests may import it. game.ts calls the hooks
// at the end, each one line (kiteFieldInto, tuneKite, kiteWorld, kiteSwing, kiteTick, kiteLandHit, kiteSlain, and the web's four).
//
// The pose contract the art reads (never timing): e.kiteFx.kites[i] { st "fly" | "feral" | "gone", x, y, z (height, tiles), hp, max,
// mode ("" | "strafe" | "sweep" | "tangle" | "reel" | "hover" | "dive"), fade (0..1 blown away), spin }, e.kiteLamp (0..1 its lamp's
// flare), e.kiteGrounded (s left grounded), e.kiteHeading { x, y }, e.kiteStep (tiles walked: the legs' gait), e.kiteFace (0..1 its
// visor open on its face), e.kiteFlail (s thrashing, grounded), e.kiteWeb { n, stuck, immune, x, y, flash }, e.kiteFx.marks, .bursts,
// .globs { on, x, y, z, ax, ay }, .patches { on, x, y, t, life }.
import { hashSeed } from "./random.js?v=r1527-8d2eab02c0ab";
import { crocGround, LESSER_BEASTS } from "./croc-burrow.js?v=r1527-8d2eab02c0ab";
import { TETHER } from "./beast-passives.js?v=r1527-8d2eab02c0ab"; // the Echo's numbers (pure data)

const TAU = Math.PI * 2;
export const KITE_KIND = "kitefather";
export const isKite = (e) => e?.kind === KITE_KIND;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------------------------------------------------------------- the numbers (every one here; the moves' own in KITE_ATTACKS)
export const KITE = Object.freeze({
  version: 1,
  // its power (tuneKite): base vitals the region's ordinary threat then takes, as every creature on its ground (game.ts scaleFresh,
  // regionalScale), as the Hoopwarden's; near the Refuge `early.hp` x more health, fading to x 1 by ring `early.until`
  profile: Object.freeze({ name: "The Kitefather", speed: 1, attackGap: .6, staggerResistance: .9 }),
  vitals: Object.freeze({ hp: 36000, damage: 84 }), early: Object.freeze({ hp: 1.8, until: 400 }),
  // its body: `radius` the drawn anchor (tiles), `hit` the body radius blows and contact use; `lamp` the lamp's height (tiles), where
  // the tethers leave it
  body: Object.freeze({ radius: 1, hit: .9, lamp: 2.1 }), // (the rework: 2.1, the lighthouse taller on its back; it was 1.7)
  sight: 9,
  // between moves it creeps round her: `speed` tiles a second, keeping `near`..`far` tiles off; idle it shuffles `idle`
  roam: Object.freeze({ speed: 1.2, turn: 2.2, near: 3, far: 6, idle: .3 }),
  // its kites: `count` slots; idle they orbit `orbit` tiles out (breathing by `breathe`), `rate` radians a second, at `alt` tiles up;
  // a tether reaches `reach` tiles at most (a kite past it is held on the circle); a kite flies to where it is wanted at `fly` tiles a
  // second (`rush` in a move's windup)
  kites: Object.freeze({ count: 4, orbit: 4.2, breathe: .12, rate: .55, alt: 2.4, reach: 8, fly: 7, rush: 14, edge: 1 }),
  // a tether: its pool `share` of the anchor's health; a shot crosses it within `r` tiles of its line; a swing's sector meets it
  // when any of `samples` points along it lies in the sector (its reach + `pad`)
  // `guard`: within this many tiles of the anchor the tether runs high from its lamp, out of reach (a swing at its body cuts nothing)
  tether: Object.freeze({ share: .045, r: .45, pad: .3, samples: 9, sag: .35, guard: 1.6 }),
  // grounded (all four cut): `seconds`, every blow x `mult`
  grounded: Object.freeze({ seconds: 7, mult: 2 }),
  // Kite Strafe: the kite dives `speed` tiles a second along the lane, through her and `over` tiles past; it hurts within `width`
  strafe: Object.freeze({ speed: 12, over: 2.5, width: .6, low: .35 }),
  // Line Sweep: two kites stationed `half` radians either side of her bearing, `past` tiles beyond her (never past the reach); in the
  // active phase each sweeps 2 x half across; the line hurts within `band` tiles, once a cast
  sweep: Object.freeze({ half: .8, past: 1.6, band: .5 }),
  // Tangle: a ring round her from `r0` to `r1` tiles across the windup, following her until `lock` s before it closes; inside within
  // `catch` of its centre when it closes, she is held `hold` s
  tangle: Object.freeze({ r0: 3.2, r1: .9, lock: .45, catch: 1.2, hold: 1.5, spin: 2.6 }),
  // Reel In: the kite comes home `speed` tiles a second; touching its tether (within `r`) she is dragged `pull` tiles a second toward the anchor
  reel: Object.freeze({ speed: 5.5, r: .5, pull: 1.6 }),
  // Lamp Flash: a ring `radius` round it; caught, she is dazzled `blur` s
  flash: Object.freeze({ radius: 4, blur: 2 }),
  // a feral kite: `seconds` loose; it hovers `hover` s at `ring` tiles from her (its bearing hashed), then dives `dive` tiles through her
  // at `speed` tiles a second, hurting within `r` once a dive; blown away it fades over `blow` s and is flown again `regrow` s later
  feral: Object.freeze({ seconds: 10, hover: .9, ring: 3.2, dive: 6.5, speed: 10, r: .55, blow: 1.2, regrow: 12 }),
  // what it pays on its fall (game.ts defeatEnemy, kiteSlain): this many more drops than a creature, once (save.kitefathers)
  rewards: Object.freeze({ drops: 2 }),
  // WEBBED, her graded status (e.kiteWeb): at most `max` stacks; each takes `walk` off her walking speed, `dodge` off her dodge's reach
  // and adds `cost` to its stamina (never below `floor` of her pace); at `max` she is Stuck `stuck` s (no step, no dodge; attacks
  // still work), then spared `immune` s; a stack falls away every `decay` s; the struggle (`mash`): dodge or attack presses each within `gap` s
  // of the last, `strand` of them tear one strand off, `free` of them tear her out of Stuck
  web: Object.freeze({ max: 4, walk: .15, dodge: .13, cost: .3, floor: .35, stuck: 1.1, immune: 2.6, decay: 2.8, mash: Object.freeze({ strand: 4, free: 7, gap: .35 }) }),
  // Web Shot: `count` globs fanned `spread` radians apart from the lamp toward her, `speed` tiles a second out to `reach` tiles; one
  // within `r` of her webs her `stacks`; one that lands (its reach run, or into a wall) leaves a patch
  webShot: Object.freeze({ count: 3, spread: .34, speed: 8.5, reach: 8.5, r: .55, stacks: 1, low: .35, clear: 1.2 }), // `clear`: tiles out of its own body before a wall stops a glob
  // a web patch: `r` tiles round, `seconds` long; standing in it (not dodging) webs her `stacks` every `every` s
  patch: Object.freeze({ r: .9, seconds: 7, every: .75, stacks: 1 }),
  // Bite: its visor opens over the windup; at the close it lunges `lunge` tiles and bites within `reach` tiles of its front, `span`
  // radians wide; landed, she is held `hold` s, poisoned `poison` s at `venom` of its blow a second (the game's poison tick), and it
  // mends `heal` of its health. It never starts on a Wayfarer who is Stuck (KITE.web.stuck: the web and the bite never chain)
  bite: Object.freeze({ lunge: .7, reach: 2.2, span: 1.7, hold: .9, poison: 4, venom: .06, heal: .025, open: 7 }),
  // grounded, its legs thrash at its sides: within `r` tiles (past its body) and more than `front` radians off its front-back line she
  // is struck every `every` s, after `warn` s of the crash
  flail: Object.freeze({ r: 2.4, front: .7, every: .6, warn: .5 }),
  text: Object.freeze({
    cut: "A tether parts: the kite tears loose and turns on you!",
    grounded: "Its last line cut, the Kitefather crashes to the ground, its lamp dark!",
    rerig: "The Kitefather spins new lines: its kites climb again.",
    bound: "The lines close round you.", // no struggle prompt (Tim, 2026-12-28: "everyone knows to mash")
    webbed: "Silk clings to you: slower steps, shorter, dearer dodges.",
    stuck: "Webbed fast! You cannot move or dodge, but you can still strike.",
    free: "You tear free of the web.",
    bite: "Its visor opens on a spider's face: it bites, poisons you, and drinks to mend itself!",
  }),
});
export const KITE_ATTACKS = {
  kiteStrafe: { id: "kiteStrafe", name: "Kite Strafe", range: [1.5, 8], cooldown: 4.5, windup: .7, active: 1, recover: .4, damage: .8, tags: ["ranged", "dive"], text: "One kite tips and dives along the marked lane, through where you stand and past. Step out of the lane." },
  kiteSweep: { id: "kiteSweep", name: "Line Sweep", range: [1.5, 6.5], cooldown: 9, windup: .9, active: .7, recover: .5, damage: 1.35, tags: ["melee", "sweep"], text: "Two kites take stations either side of you and cross: their tethers sweep the marked arc. Jump the line, or dodge through it." },
  kiteTangle: { id: "kiteTangle", name: "Tangle", range: [0, 6], cooldown: 12, windup: 1, active: 1.5, recover: .5, damage: .35, tags: ["control", "grab"], text: "The kites circle you on a closing ring. Get out before it closes, or the lines bind you." },
  kiteReel: { id: "kiteReel", name: "Reel In", range: [1.5, 8], cooldown: 8, windup: .8, active: 1.4, recover: .4, damage: .5, tags: ["control", "pull"], text: "Its lamp lights one tether and it reels that kite home. Touching the line, you are dragged in with it. Keep off the glowing line." },
  kiteFlash: { id: "kiteFlash", name: "Lamp Flash", range: [0, 4.2], cooldown: 10, windup: .6, active: .25, recover: .4, damage: .4, tags: ["ranged", "light"], text: "Its lamp swells and flashes in the marked ring, dazzling whoever it catches. Get out of the ring, or dodge the flash." },
  kiteWeb: { id: "kiteWeb", name: "Web Shot", range: [2, 8.5], cooldown: 7, windup: .85, active: 1.1, recover: .5, damage: .3, tags: ["ranged", "web"], text: "Its lamp housing swells and spits a fan of silk down the marked lanes. Each glob that strikes you webs you; one that misses lands as a sticky patch. Step out of the lanes, or dodge through them." },
  kiteBite: { id: "kiteBite", name: "Bite", range: [0, 2.6], cooldown: 9, windup: .8, active: .9, recover: .6, damage: 1, tags: ["melee", "grab", "poison"], text: "Close in, its visor opens on a spider's face: it lunges and bites, holding and poisoning you, and mends itself from the bite. When the face shows, dodge back or aside." },
  kiteFlail: { id: "kiteFlail", name: "Thrashing Legs", range: [0, 2.4], cooldown: 99, windup: .5, active: 7, recover: 0, damage: .3, tags: ["melee"], text: "Grounded, its eight legs thrash at its sides. Strike it from the front or the back." },
  kiteFeral: { id: "kiteFeral", name: "Loose Kite", range: [0, 99], cooldown: 99, windup: .9, active: .6, recover: 0, damage: .6, tags: ["ranged", "dive"], text: "A cut kite flies loose for a while, diving at you, then blows away." },
};
export const KITE_MOVES = ["kiteStrafe", "kiteSweep", "kiteTangle", "kiteReel", "kiteFlash", "kiteWeb", "kiteBite"];
// how many kites a move needs in the air
const NEEDS = Object.freeze({ kiteStrafe: 1, kiteSweep: 2, kiteTangle: 2, kiteReel: 1, kiteFlash: 0, kiteWeb: 0, kiteBite: 0 });

// Where it turns up (kiteSpawns), by the version a section was first seen at (its Atlas pin, kiteVersion):
//   1 (release 1491) new ground of the Shattered Coast, the Scattered Isles and the peaks (`biomes`), at `perThousand` of those sections;
//   2 (the rework: "roam everywhere, more often at home") new ground of any biome: its home biomes at `roam.home` of their sections, every
//     other at `roam.away`.
// From ring `ring` out. Laid last, after every other creature of the section (game.ts loadArea, beside the Hinge Pair's
// field), and never beside a lesser beast, the Foundry Bailiffs, a lemur troupe, the Hoopwarden, the Hitchcrown or the Hinge Pair, so
// no other spawn moves and no section another would claim changes hands. Firm, level, open ground only, its spot's 5 x 5 so, on a
// stretch of at least `room` tiles joined, `fromEdge` tiles in and `clearOf` tiles from every object and creature.
export const KITE_SPAWN = Object.freeze({ version: 2, versions: Object.freeze([1, 2]), key: "kitefather", perThousand: 140, ring: 6,
  biomes: Object.freeze(["coast", "isles", "mountains"]), roam: Object.freeze({ home: 170, away: 22 }), fromEdge: 5, clearOf: 2.5, room: 110, pad: 2,
  // ground that is water by its name (the coast is full of shallows, pools and reef flats), never stood on
  wet: "water|ocean|shallow|mire|bog|pool|river|reef|tide|brine|surf|lagoon|marsh" });
const WET = new RegExp(KITE_SPAWN.wet, "i");
const NOT_BESIDE = Object.freeze(["hoopwarden", "hitchcrown", "hingePair", "lemur", "unfolder", "belfry", KITE_KIND]);

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const KITE_CAPS = Object.freeze({ kites: 4, marks: 6, bursts: 6, globs: 3, patches: 4 });
export const KITE_FX_VERSION = 2; // 2: the globs and patches (a version-1 record gains them in place, its kites kept)
const freshGlob = () => ({ on: false, x: 0, y: 0, z: 0, ax: 1, ay: 0, run: 0, len: 0, t: 0 });
const freshPatch = () => ({ on: false, x: 0, y: 0, t: 0, life: 0, a: 0 });
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshKite = (i) => ({ st: "fly", x: 0, y: 0, z: 0, hp: 0, max: 0, t: 0, mode: "", tx: 0, ty: 0, ax: 1, ay: 0, run: 0, hit: false, fade: 0, spin: 0, slot: i, seq: 0, placed: false });
export function kitePools(e) {
  const F = e.kiteFx;
  if (F && F.v === 1 && Array.isArray(F.kites) && F.kites.length === KITE_CAPS.kites && Array.isArray(F.marks) && F.marks.length === KITE_CAPS.marks && Array.isArray(F.bursts)) { F.globs = pool(KITE_CAPS.globs, freshGlob); F.patches = pool(KITE_CAPS.patches, freshPatch); F.v = KITE_FX_VERSION; }
  if (F && F.v === KITE_FX_VERSION && Array.isArray(F.kites) && F.kites.length === KITE_CAPS.kites && Array.isArray(F.marks) && F.marks.length === KITE_CAPS.marks && Array.isArray(F.bursts)
    && Array.isArray(F.globs) && F.globs.length === KITE_CAPS.globs && Array.isArray(F.patches) && F.patches.length === KITE_CAPS.patches) return F;
  e.kiteFx = {
    v: KITE_FX_VERSION, clock: 0, fight: 0, cuts: 0,
    kites: Array.from({ length: KITE_CAPS.kites }, (_, i) => freshKite(i)),
    // a mark on the ground: "lane" (from x, y along ax, ay `len` tiles, `w` either side), "ring" (`r` round x, y), "arc" (a sector round
    // x, y centred on `a`, `span` wide, out to `r`), "line" (kite `kite`'s tether, drawn from it); `warn` s until it lands, `t` its age
    marks: pool(KITE_CAPS.marks, () => ({ on: false, kind: "", x: 0, y: 0, ax: 1, ay: 0, len: 0, w: 0, r: 0, a: 0, span: 0, kite: -1, warn: 0, total: 0, t: 0, life: 0 })),
    // drawn only: 0 a cut (silk shreds), 1 the flash, 2 the crash of the grounding, 3 dust, 4 the bite's mending, 5 a glob's splat
    bursts: pool(KITE_CAPS.bursts, () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, life: 0 })),
    // the Web Shot's globs in flight (from x, y along ax, ay; `run` tiles of `len`), and the web patches they leave
    globs: pool(KITE_CAPS.globs, freshGlob), patches: pool(KITE_CAPS.patches, freshPatch),
  };
  return e.kiteFx;
}
export function kiteLive(e, k) { let n = 0; for (const q of e.kiteFx?.[k] || []) if (k === "kites" ? q.st === "fly" : q.on) n++; return n; }
const oldest = (list) => { let q = list[0]; for (const c of list) { if (!c.on) return c; if (c.t > q.t) q = c; } return q; };
function mark(e, kind, x, y, o) { const q = oldest(kitePools(e).marks); q.on = true; q.kind = kind; q.x = x; q.y = y; q.ax = o.ax ?? 1; q.ay = o.ay ?? 0; q.len = o.len || 0; q.w = o.w || 0; q.r = o.r || 0; q.a = o.a || 0; q.span = o.span || 0; q.kite = o.kite ?? -1; q.warn = o.warn || 0; q.total = o.warn || 0; q.t = 0; q.life = o.life ?? (o.warn || 0) + .25; return q; }
function burst(e, kind, x, y, r, life) { const q = oldest(kitePools(e).bursts); q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.life = life; return q; }
function clearMarks(e) { for (const q of kitePools(e).marks) q.on = false; }
// the distance from (x, y) to the segment (ax, ay)-(bx, by)
export function segDist(x, y, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, m = dx * dx + dy * dy, k = m > 1e-9 ? clamp(((x - ax) * dx + (y - ay) * dy) / m, 0, 1) : 0; return hyp(x - ax - dx * k, y - ay - dy * k); }
// A kite's tether as the views draw it: three points from the lamp (x0, y0, z0) through a sagging middle to the kite (x2, y2, z2),
// written into `out` (9 numbers; pure). The rules test the straight line on the ground between the anchor and the kite.
export function kiteTetherPoints(e, k, out) {
  const B = KITE.body, x0 = e.x, y0 = e.y, z0 = B.lamp, x2 = k.x, y2 = k.y, z2 = k.z, L = hyp(x2 - x0, y2 - y0), sag = KITE.tether.sag * Math.min(1, L / KITE.kites.reach);
  out[0] = x0; out[1] = y0; out[2] = z0; out[3] = (x0 + x2) / 2; out[4] = (y0 + y2) / 2; out[5] = Math.max(.15, (z0 + z2) / 2 - sag * 2); out[6] = x2; out[7] = y2; out[8] = z2; return out;
}

// ---------------------------------------------------------------- the pose contract's defaults; a reload's reset
export function kitePoseDefaults() { return { kiteLamp: 0, kiteGrounded: 0, kiteStep: 0, kiteFace: 0, kiteFlail: 0 }; }
export function kiteHeading(e) { const h = e.kiteHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.kiteHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.kiteHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = kiteHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes and no mark stays. Each kite stays what it was (flying, its tether's pool;
// feral, its time; blown away, its regrowth), and so does the grounding; a kite in a move or a dive comes back to its orbit.
export function resetKiteRuntime(e) {
  if (!isKite(e)) return e;
  const F = kitePools(e); for (const q of F.marks) q.on = false; for (const q of F.bursts) q.on = false; for (const q of F.globs) q.on = false;
  for (const q of F.patches) for (const f of ["x", "y", "t", "life"]) if (!Number.isFinite(q[f])) q.on = false;
  for (const k of F.kites) { if (!["fly", "feral", "gone"].includes(k.st)) k.st = "fly"; k.mode = k.st === "feral" ? "hover" : ""; k.run = 0; k.hit = false; for (const f of ["x", "y", "z", "hp", "max", "t", "fade", "spin"]) if (!Number.isFinite(k[f])) k[f] = 0; }
  e.kiteLamp = 0; e.kiteFace = 0; e.kiteGrounded = Number.isFinite(e.kiteGrounded) ? Math.max(0, e.kiteGrounded) : 0; e.untargetable = false; kiteWebState(e);
  return e;
}

// ---------------------------------------------------------------- her web (e.kiteWeb: on the creature, so it resumes with it)
export function kiteWebState(e) {
  let W = e.kiteWeb; if (!W || typeof W !== "object") W = e.kiteWeb = { n: 0, stuck: 0, immune: 0, decay: 0, patch: 0, flash: 0, x: 0, y: 0, mash: 0, gap: 0 };
  for (const f of ["n", "stuck", "immune", "decay", "patch", "flash", "x", "y", "mash", "gap"]) if (!Number.isFinite(W[f])) W[f] = 0;
  W.n = clamp(Math.round(W.n), 0, KITE.web.max); W.stuck = Math.max(0, W.stuck); W.immune = Math.max(0, W.immune); return W;
}
// `n` stacks of web on her (a glob, a patch): at full stacks she is Stuck. False when she is Stuck or spared already.
export function addWeb(e, w, n = 1) {
  const W = kiteWebState(e), K = KITE.web; if (W.stuck > 0 || W.immune > 0 || !(n > 0)) return false;
  const was = W.n; W.n = Math.min(K.max, W.n + n); W.decay = K.decay; W.flash = .35;
  if (W.n >= K.max) { W.stuck = K.stuck; w?.say?.(KITE.text.stuck); } else if (!was) w?.say?.(KITE.text.webbed);
  return true;
}
function tickWeb(e, w, dt) {
  const W = kiteWebState(e), K = KITE.web, p = w.player; W.flash = Math.max(0, W.flash - dt); W.immune = Math.max(0, W.immune - dt); W.gap = Math.max(0, W.gap - dt); if (!(W.gap > 0)) W.mash = 0;
  if (p) { W.x = p.x; W.y = p.y; }
  if (W.stuck > 0) { W.stuck = Math.max(0, W.stuck - dt); if (W.stuck <= 0) { W.n = 0; W.immune = K.immune; w.say?.(KITE.text.free); } return; }
  if (W.n > 0) { W.decay -= dt; if (W.decay <= 0) { W.n--; W.decay = K.decay; } }
}
const clearWeb = (e) => { if (e.kiteWeb) { const W = kiteWebState(e); W.n = 0; W.stuck = 0; W.decay = 0; W.patch = 0; W.mash = 0; } };
// One dodge press against the web (kiteWebStruggle): counted while the presses come within KITE.web.mash.gap s of each other; `strand`
// of them tear a strand off, `free` of them tear her out of Stuck. True when this press tore something.
export function webStruggle(e, w = null) {
  const W = kiteWebState(e), M = KITE.web.mash; if (!(W.n > 0 || W.stuck > 0)) { W.mash = 0; return false; }
  W.mash = W.gap > 0 ? W.mash + 1 : 1; W.gap = M.gap; W.flash = Math.max(W.flash, .15);
  if (W.stuck > 0) { if (W.mash < M.free) return false; W.stuck = 0; W.n = 0; W.mash = 0; W.immune = KITE.web.immune; w?.say?.(KITE.text.free); return true; }
  if (W.mash < M.strand) return false; W.n = Math.max(0, W.n - 1); W.decay = KITE.web.decay; W.mash = 0; return true;
}

// ---------------------------------------------------------------- its power
export const kiteEarly = (ring) => 1 + (KITE.early.hp - 1) * Math.max(0, 1 - Math.max(0, Number(ring) || 0) / KITE.early.until);
export function tuneKite(c, v = KITE.vitals, ring = KITE.early.until) {
  const P = KITE.profile, hp = Math.max(1, Math.round((Number(v?.hp) || 1) * kiteEarly(ring))), damage = Math.max(1, Math.round(Number(v?.damage) || 1));
  Object.assign(c, { kitefather: true, boss: false, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, attackCooldownScale: 1, telegraphScale: 1,
    speedMultiplier: (Number(c.speedMultiplier) || 1) * P.speed, packName: P.name, aggro: false, bodyRadius: KITE.body.hit, packAttacks: [...KITE_MOVES] });
  Object.assign(c, kitePoseDefaults());
  return c;
}
export const kiteDmg = (e, id, share = 1) => Math.max(1, Math.ceil((Number(e.damage) || 1) * (KITE_ATTACKS[id]?.damage ?? 1) * share * (Number(e.strikeScale) || 1)));
const tetherMax = (e) => Math.max(1, Math.round((Number(e.maxHp) || 1) * KITE.tether.share));

// ---------------------------------------------------------------- the ground
function openAt(w, x, y, pad = .5) { if (w.width > 0 && (x < pad || y < pad || x > w.width - 1 - pad || y > (w.height || w.width) - 1 - pad)) return false; return !w.open || w.open(x, y); }
// a kite never leaves the section, and never strays past its tether's reach from the anchor
function hold(e, k, w) {
  const R = KITE.kites.reach, dx = k.x - e.x, dy = k.y - e.y, d = hyp(dx, dy); if (d > R) { k.x = e.x + dx / d * R; k.y = e.y + dy / d * R; }
  const W = w.width > 0 ? w.width : 0, H = w.height || W, m = KITE.kites.edge; if (W) { k.x = clamp(k.x, m, W - 1 - m); k.y = clamp(k.y, m, H - 1 - m); }
}
function flyTo(k, tx, ty, speed, dt) { const dx = tx - k.x, dy = ty - k.y, d = hyp(dx, dy), v = speed * dt; if (d <= v || d < 1e-6) { k.x = tx; k.y = ty; return true; } k.x += dx / d * v; k.y += dy / d * v; return false; }
const ease = (cur, want, rate, dt) => cur + (want - cur) * Math.min(1, rate * dt);

// ---------------------------------------------------------------- its kites
// launched from the lamp, the tether's pool full
function launch(e, k) { k.st = "fly"; k.max = k.hp = tetherMax(e); k.x = e.x; k.y = e.y; k.z = KITE.body.lamp; k.mode = ""; k.t = 0; k.fade = 0; k.run = 0; k.hit = false; k.placed = true; }
const flying = (F) => { let n = 0; for (const k of F.kites) if (k.st === "fly") n++; return n; };
// the flying kites free for a move, the first `n` in a hashed order (written into `out`, a fixed array)
const PICK = new Array(4);
function pickKites(e, n, salt) {
  const F = kitePools(e); let m = 0; for (const k of F.kites) if (k.st === "fly") PICK[m++] = k;
  for (let i = m - 1; i > 0; i--) { const j = hashSeed(`${e.id}:kite-pick:${salt}:${i}`) % (i + 1), t = PICK[i]; PICK[i] = PICK[j]; PICK[j] = t; }
  for (let i = m; i < 4; i++) PICK[i] = null; return m >= n ? m : 0;
}
// A tether worn down: `amount` off its pool; at nothing it is cut and its kite goes feral. True when this cut it.
export function cutTether(e, k, amount, w = null) {
  if (!isKite(e) || e.dead || !k || k.st !== "fly" || !(amount > 0)) return false;
  k.hp = Math.max(0, k.hp - amount); e.aggro = true; if (k.hp > 0) return false;
  const F = kitePools(e); F.cuts++; k.st = "feral"; k.t = KITE.feral.seconds; k.mode = "hover"; k.run = 0; k.hit = false; k.seq++;
  burst(e, 0, (e.x + k.x) / 2, (e.y + k.y) / 2, .8, .6); w?.say?.(KITE.text.cut);
  const s = e.pack; if (s?.attack && s.data && (s.data.k0 === k.slot || s.data.k1 === k.slot || s.attack === "kiteTangle")) endMove(e, s, .4);
  return true;
}
function tickKites(e, s, w, F, dt) {
  const K = KITE.kites, p = w.player, X = KITE.feral, clock = F.clock;
  for (const k of F.kites) {
    k.spin += dt * (k.st === "feral" ? 9 : 1.6);
    if (k.st === "gone") { k.fade = Math.min(1, k.fade + dt / X.blow); k.t -= dt; if (k.fade < 1) { k.x += dt * .9; k.z += dt * 1.2; } if (k.t <= 0 && !(e.kiteGrounded > 0) && !e.dead) launch(e, k); continue; }
    if (k.st === "feral") {
      k.t -= dt; if (k.t <= 0 || e.dead) { k.st = "gone"; k.t = X.regrow; k.fade = 0; k.mode = ""; continue; }
      if (k.mode === "dive") { k.x += k.ax * X.speed * dt; k.y += k.ay * X.speed * dt; k.run += X.speed * dt; k.z = ease(k.z, .45, 8, dt);
        if (!k.hit && p.hp > 0 && hyp(p.x - k.x, p.y - k.y) <= X.r) { k.hit = true; hurt(e, w, kiteDmg(e, "kiteFeral"), "kiteFeral"); }
        if (k.run >= X.dive || !openAt(w, k.x, k.y, 0)) { k.mode = "hover"; k.run = 0; k.seq++; } }
      else { const a = frac(`${e.id}:kite-feral:${k.slot}:${k.seq}`) * TAU, tx = p.x + Math.cos(a) * X.ring, ty = p.y + Math.sin(a) * X.ring; flyTo(k, tx, ty, K.rush, dt); k.z = ease(k.z, K.alt, 4, dt); k.run += dt;
        if (k.run >= X.hover && p.hp > 0) { const dx = p.x - k.x, dy = p.y - k.y, m = hyp(dx, dy) || 1; k.ax = dx / m; k.ay = dy / m; k.mode = "dive"; k.run = 0; k.hit = false; } }
      const W = w.width > 0 ? w.width : 0; if (W) { k.x = clamp(k.x, .5, W - 1.5); k.y = clamp(k.y, .5, (w.height || W) - 1.5); }
      continue;
    }
    if (!k.placed) launch(e, k);
    if (k.mode) continue; // a move places it (RUN below)
    const a = k.slot / K.count * TAU + clock * K.rate, r = K.orbit * (1 + K.breathe * Math.sin(clock * .8 + k.slot * 1.7)), sp = s?.phase === "windup" ? K.rush : K.fly;
    flyTo(k, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, e.kiteGrounded > 0 ? 0 : sp, dt); k.z = ease(k.z, e.kiteGrounded > 0 ? .1 : K.alt + .25 * Math.sin(clock * 1.3 + k.slot), e.kiteGrounded > 0 ? 3 : 2, dt); hold(e, k, w);
  }
}

// ---------------------------------------------------------------- its moves
const A = (id) => KITE_ATTACKS[id];
function hurt(e, w, n, id, opts = null) { return !!w.hurt?.(e, n, opts ? { ...opts, source: id } : { source: id }); }
function begin(e, s, w, id) {
  const p = w.player, M = A(id);
  s.attack = id; s.phase = "windup"; s.t = M.windup; s.seq = (Number(s.seq) || 0) + 1; s.state = "attack"; s.last = id; s.hitOnce = false; s.tele = null;
  s.cd = s.cd || {}; s.cd[id] = M.cooldown;
  const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; s.data = { aim: { x: dx / m, y: dy / m }, target: { x: p.x, y: p.y }, k0: -1, k1: -1, list: 0 };
  face(e, dx, dy); START[id](e, s, w); w.moveSeen?.(e, id);
}
function endMove(e, s, gap) {
  const F = kitePools(e); for (const k of F.kites) if (k.st === "fly") k.mode = "";
  if ((s.attack === "kiteTangle" || s.attack === "kiteBite") && s.data?.bound) w0.release?.(e);
  s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.tele = null; s.t = 0; s.gap = gap; e.kiteLamp = 0; clearMarks(e);
}
let w0 = null; // the world of the frame being run (endMove's release of a bound Wayfarer)
const slotOf = (e, i) => i >= 0 ? kitePools(e).kites[i] : null;
const START = {
  kiteStrafe(e, s, w) {
    const d = s.data, p = w.player; if (!pickKites(e, 1, `st:${s.seq}`)) return endMove(e, s, .3); const k = PICK[0]; d.k0 = k.slot; k.mode = "strafe"; k.run = 0; k.hit = false;
    // its lane from where the kite is through her and past (held inside the reach and the section as it flies)
    const dx = p.x - k.x, dy = p.y - k.y, m = hyp(dx, dy) || 1; d.ux = dx / m; d.uy = dy / m; d.len = m + KITE.strafe.over;
    mark(e, "lane", k.x, k.y, { ax: d.ux, ay: d.uy, len: d.len, w: KITE.strafe.width, warn: A("kiteStrafe").windup, life: A("kiteStrafe").windup + d.len / KITE.strafe.speed + .1 });
    d.sx = k.x; d.sy = k.y;
  },
  kiteSweep(e, s, w) {
    const d = s.data, p = w.player, S = KITE.sweep; if (!pickKites(e, 2, `sw:${s.seq}`)) return endMove(e, s, .3);
    const a = PICK[0], b = PICK[1]; d.k0 = a.slot; d.k1 = b.slot; a.mode = b.mode = "sweep";
    d.th = Math.atan2(p.y - e.y, p.x - e.x); d.L = Math.min(KITE.kites.reach, hyp(p.x - e.x, p.y - e.y) + S.past);
    mark(e, "arc", e.x, e.y, { a: d.th, span: S.half * 2, r: d.L, warn: A("kiteSweep").windup, life: A("kiteSweep").windup + A("kiteSweep").active });
  },
  kiteTangle(e, s, w) {
    const d = s.data, p = w.player; d.list = pickKites(e, 2, `tg:${s.seq}`); if (!d.list) return endMove(e, s, .3);
    for (let i = 0; i < d.list; i++) PICK[i].mode = "tangle"; d.slots = 0; for (let i = 0; i < d.list; i++) d.slots |= 1 << PICK[i].slot;
    d.cx = p.x; d.cy = p.y; d.r = KITE.tangle.r0; d.spin = frac(`${e.id}:kite-tangle:${s.seq}`) * TAU; d.dir = hashSeed(`${e.id}:kite-tangle-dir:${s.seq}`) % 2 ? 1 : -1;
    d.mk = mark(e, "ring", d.cx, d.cy, { r: d.r, warn: A("kiteTangle").windup, life: A("kiteTangle").windup + .2 });
  },
  kiteReel(e, s, w) {
    const d = s.data, p = w.player, F = kitePools(e); let best = null, bd = Infinity;
    for (const k of F.kites) if (k.st === "fly") { const q = segDist(p.x, p.y, e.x, e.y, k.x, k.y); if (q < bd) { bd = q; best = k; } }
    if (!best) return endMove(e, s, .3); d.k0 = best.slot; best.mode = "reel"; d.hx = best.x; d.hy = best.y; e.kiteLamp = .6;
    mark(e, "line", e.x, e.y, { kite: best.slot, w: KITE.reel.r, warn: A("kiteReel").windup, life: A("kiteReel").windup + A("kiteReel").active });
  },
  kiteFlash(e, s, w) { mark(e, "ring", e.x, e.y, { r: KITE.flash.radius, warn: A("kiteFlash").windup, life: A("kiteFlash").windup + .15 }); },
  // Web Shot: a lane marked for each glob of the fan, from the lamp's foot toward her
  kiteWeb(e, s, w) {
    const d = s.data, W = KITE.webShot, M = A("kiteWeb"); d.th = Math.atan2(d.aim.y, d.aim.x);
    for (let i = 0; i < W.count; i++) { const a = d.th + (i - (W.count - 1) / 2) * W.spread; mark(e, "lane", e.x, e.y, { ax: Math.cos(a), ay: Math.sin(a), len: W.reach, w: W.r, warn: M.windup, life: M.windup + W.reach / W.speed * .6 }); }
  },
  // Bite: the arc before its jaws marked; its visor opens over the windup (kiteFrame eases e.kiteFace)
  kiteBite(e, s, w) { const d = s.data, B = KITE.bite; d.th = Math.atan2(d.aim.y, d.aim.x); mark(e, "arc", e.x, e.y, { a: d.th, span: B.span, r: B.reach + B.lunge, warn: A("kiteBite").windup, life: A("kiteBite").windup + .2 }); },
};
function toPhase(s, phase, t) { s.phase = phase; s.t = t; }
const RUN = {
  kiteStrafe(e, s, w) {
    const d = s.data, k = slotOf(e, d.k0), dt = w.dt, p = w.player; if (!k || k.st !== "fly") return endMove(e, s, .3);
    if (s.phase === "windup") { flyTo(k, d.sx, d.sy, KITE.kites.rush, dt); k.z = ease(k.z, KITE.kites.alt + .6, 6, dt); if (s.t <= 0) toPhase(s, "active", d.len / KITE.strafe.speed); return; }
    if (s.phase === "active") { const v = KITE.strafe.speed * dt; k.x += d.ux * v; k.y += d.uy * v; k.run += v; k.z = ease(k.z, KITE.strafe.low, 10, dt); hold(e, k, w);
      if (!k.hit && p.hp > 0 && hyp(p.x - k.x, p.y - k.y) <= KITE.strafe.width) { k.hit = true; hurt(e, w, kiteDmg(e, "kiteStrafe"), "kiteStrafe"); }
      if (s.t <= 0) { k.mode = ""; toPhase(s, "recover", A("kiteStrafe").recover); } return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  kiteSweep(e, s, w) {
    const d = s.data, a = slotOf(e, d.k0), b = slotOf(e, d.k1), dt = w.dt, p = w.player, S = KITE.sweep, M = A("kiteSweep"); if (!a || !b || a.st !== "fly" || b.st !== "fly") return endMove(e, s, .3);
    const at = (k, ang, snap) => { const tx = e.x + Math.cos(ang) * d.L, ty = e.y + Math.sin(ang) * d.L; if (snap) { k.x = tx; k.y = ty; } else flyTo(k, tx, ty, KITE.kites.rush, dt); hold(e, k, w); };
    if (s.phase === "windup") { at(a, d.th - S.half, false); at(b, d.th + S.half, false); a.z = ease(a.z, 1, 5, dt); b.z = ease(b.z, 1, 5, dt); if (s.t <= 0) toPhase(s, "active", M.active); return; }
    if (s.phase === "active") { const u = clamp(1 - s.t / M.active, 0, 1); at(a, d.th - S.half + 2 * S.half * u, true); at(b, d.th + S.half - 2 * S.half * u, true); a.z = b.z = .6;
      if (!s.hitOnce && p.hp > 0) for (const k of [a, b]) if (!s.hitOnce && segDist(p.x, p.y, e.x, e.y, k.x, k.y) <= S.band) { s.hitOnce = true; hurt(e, w, kiteDmg(e, "kiteSweep"), "kiteSweep", { jumpable: true }); }
      if (s.t <= 0) { a.mode = b.mode = ""; toPhase(s, "recover", M.recover); } return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  kiteTangle(e, s, w) {
    const d = s.data, T = KITE.tangle, M = A("kiteTangle"), dt = w.dt, p = w.player, F = kitePools(e);
    let n = 0; for (const k of F.kites) if (d.slots & (1 << k.slot)) { if (k.st !== "fly") continue; n++; }
    if (!n) return endMove(e, s, .3);
    if (s.phase === "windup") { if (s.t > T.lock) { d.cx = p.x; d.cy = p.y; } const u = clamp(1 - s.t / M.windup, 0, 1); d.r = T.r0 + (T.r1 - T.r0) * u; d.spin += d.dir * T.spin * dt;
      if (d.mk?.on) { d.mk.x = d.cx; d.mk.y = d.cy; d.mk.r = d.r; }
      if (s.t <= 0) { const inside = p.hp > 0 && hyp(p.x - d.cx, p.y - d.cy) <= T.catch; if (inside) { d.bound = !!(w.grab?.(e) ?? w.spinoHold?.(e, T.hold)); if (d.bound) { w.say?.(KITE.text.bound); hurt(e, w, kiteDmg(e, "kiteTangle"), "kiteTangle", { grab: true }); } } // the hold first (a blow's i-frames would refuse it), then the lines' bite
        toPhase(s, "active", d.bound ? T.hold : .2); } }
    else if (s.phase === "active") { d.spin += d.dir * T.spin * .4 * dt; d.r = T.r1 * .8; if (d.bound && (s.t <= 0 || (w.held && !w.held(e)))) { w.release?.(e); d.bound = false; } if (s.t <= 0) { for (const k of F.kites) if (d.slots & (1 << k.slot) && k.st === "fly") k.mode = ""; toPhase(s, "recover", M.recover); } }
    else if (s.t <= 0) return endMove(e, s, gapOf(e));
    let i = 0; for (const k of F.kites) if (d.slots & (1 << k.slot) && k.st === "fly" && k.mode === "tangle") { const a = d.spin + i++ / n * TAU; flyTo(k, d.cx + Math.cos(a) * d.r, d.cy + Math.sin(a) * d.r, KITE.kites.rush * 1.4, dt); k.z = ease(k.z, .9, 5, dt); hold(e, k, w); }
  },
  kiteReel(e, s, w) {
    const d = s.data, k = slotOf(e, d.k0), R = KITE.reel, dt = w.dt, p = w.player; if (!k || k.st !== "fly") return endMove(e, s, .3);
    if (s.phase === "windup") { e.kiteLamp = ease(e.kiteLamp, .7, 6, dt); if (s.t <= 0) toPhase(s, "active", A("kiteReel").active); return; }
    if (s.phase === "active") { flyTo(k, e.x, e.y, R.speed, dt); k.z = ease(k.z, KITE.body.lamp, 4, dt);
      if (p.hp > 0 && hyp(k.x - e.x, k.y - e.y) > .9 && segDist(p.x, p.y, e.x, e.y, k.x, k.y) <= R.r) { if (!s.hitOnce) { s.hitOnce = true; hurt(e, w, kiteDmg(e, "kiteReel"), "kiteReel"); } w.pull?.(e, R.pull * dt, 99); }
      if (s.t <= 0) { k.mode = ""; e.kiteLamp = 0; toPhase(s, "recover", A("kiteReel").recover); } return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  kiteFlash(e, s, w) {
    const p = w.player, dt = w.dt;
    if (s.phase === "windup") { e.kiteLamp = ease(e.kiteLamp, 1, 5, dt); if (s.t <= 0) { e.kiteLamp = 1; burst(e, 1, e.x, e.y, KITE.flash.radius, .45);
      if (p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= KITE.flash.radius && hurt(e, w, kiteDmg(e, "kiteFlash"), "kiteFlash")) w.kiteGlare?.(KITE.flash.blur);
      toPhase(s, "active", A("kiteFlash").active); } return; }
    if (s.phase === "active") { if (s.t <= 0) toPhase(s, "recover", A("kiteFlash").recover); return; }
    e.kiteLamp = ease(e.kiteLamp, 0, 6, dt); if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  kiteWeb(e, s, w) {
    const d = s.data, dt = w.dt, W = KITE.webShot, M = A("kiteWeb"), F = kitePools(e);
    if (s.phase === "windup") { e.kiteLamp = ease(e.kiteLamp, .85, 6, dt);
      if (s.t <= 0) { for (let i = 0; i < W.count; i++) { const g = F.globs[i], a = d.th + (i - (W.count - 1) / 2) * W.spread; g.on = true; g.x = e.x; g.y = e.y; g.z = KITE.body.lamp; g.ax = Math.cos(a); g.ay = Math.sin(a); g.run = 0; g.len = W.reach; g.t = 0; }
        burst(e, 5, e.x, e.y, .5, .3); toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") { e.kiteLamp = ease(e.kiteLamp, .3, 4, dt); if (s.t <= 0) toPhase(s, "recover", M.recover); return; }
    e.kiteLamp = ease(e.kiteLamp, 0, 6, dt); if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  kiteBite(e, s, w) {
    const d = s.data, dt = w.dt, p = w.player, B = KITE.bite, M = A("kiteBite");
    if (s.phase === "windup") { if (s.t <= 0) {
        const ux = Math.cos(d.th), uy = Math.sin(d.th); if (openAt(w, e.x + ux * B.lunge, e.y + uy * B.lunge)) w.move?.(e, ux * B.lunge, uy * B.lunge); burst(e, 3, e.x + ux * .8, e.y + uy * .8, .7, .4);
        const dx = p.x - e.x, dy = p.y - e.y, dd = hyp(dx, dy), off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - d.th), Math.cos(Math.atan2(dy, dx) - d.th)));
        if (p.hp > 0 && dd <= B.reach && (dd < .6 || off <= B.span / 2)) { // the hold first (a blow's i-frames would refuse it), then the bite
          d.bound = !!(w.spinoHold?.(e, B.hold) ?? w.grab?.(e));
          if (hurt(e, w, kiteDmg(e, "kiteBite"), "kiteBite", { grab: true })) { w.poison?.(B.poison, Math.max(1, Math.ceil((Number(e.damage) || 1) * B.venom * (Number(e.strikeScale) || 1))));
            e.hp = Math.min(Number(e.maxHp) || e.hp, (Number(e.hp) || 0) + Math.round((Number(e.maxHp) || 0) * B.heal)); burst(e, 4, e.x, e.y, 1, .9); w.say?.(KITE.text.bite); d.bit = true; }
          else if (d.bound) { w.release?.(e); d.bound = false; } }
        toPhase(s, "active", d.bit ? B.hold : .25); } return; }
    if (s.phase === "active") { if (s.t <= 0) { if (d.bound) { w.release?.(e); d.bound = false; } toPhase(s, "recover", M.recover); } return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
};
// The Web Shot's globs and the patches they leave (every frame, whether a move runs or not).
function tickSilk(e, w, F, dt) {
  const p = w.player, W = KITE.webShot, P = KITE.patch, guard = p && (Number(w.now) || 0) < (Number(p.dodgeUntil) || 0);
  for (const g of F.globs) { if (!g.on) continue; const v = W.speed * dt; g.x += g.ax * v; g.y += g.ay * v; g.run += v; g.t += dt; g.z = ease(g.z, W.low, 3.2, dt);
    if (p && p.hp > 0 && hyp(p.x - g.x, p.y - g.y) <= W.r && hurt(e, w, kiteDmg(e, "kiteWeb"), "kiteWeb")) { g.on = false; addWeb(e, w, W.stacks); burst(e, 5, p.x, p.y, .6, .35); continue; }
    if (g.run >= g.len || (g.run > W.clear && !(w.projectileOpen ? w.projectileOpen(g.x + .5, g.y + .62) : openAt(w, g.x, g.y, 0)))) { g.on = false; const x = clamp(g.x - g.ax * .3, .5, (w.width || 32) - 1.5), y = clamp(g.y - g.ay * .3, .5, (w.height || w.width || 32) - 1.5);
      const q = oldest(F.patches); q.on = true; q.x = x; q.y = y; q.t = 0; q.life = P.seconds; q.a = frac(`${e.id}:kite-patch:${F.cuts}:${Math.round(x * 7)}:${Math.round(y * 7)}`) * TAU; burst(e, 5, x, y, .7, .3); } }
  let inPatch = false;
  for (const q of F.patches) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; } if (p && p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= P.r) inPatch = true; }
  const Wb = kiteWebState(e); if (inPatch && !guard) { Wb.patch += dt; if (Wb.patch >= P.every) { Wb.patch = 0; addWeb(e, w, P.stacks); } } else Wb.patch = Math.min(Wb.patch, P.every * .5);
}
// Grounded, its legs thrash at its sides: is she there (beside it, off its front-back line)?
export function kiteOnSide(e, x, y) {
  const h = kiteHeading(e), dx = x - e.x, dy = y - e.y, d = hyp(dx, dy); if (d > KITE.flail.r + KITE.body.hit * .5 || d < 1e-6) return false;
  const along = Math.abs(dx * h.x + dy * h.y), side = Math.abs(dx * h.y - dy * h.x); return Math.atan2(side, along) > KITE.flail.front;
}
const gapOf = (e) => Number(e.attackGap) || KITE.profile.attackGap;
function tickPools(F, dt) {
  for (const q of F.marks) if (q.on) { q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t >= q.life) q.on = false; }
  for (const q of F.bursts) if (q.on) { q.t += dt; if (q.t >= q.life) q.on = false; }
}

// ---------------------------------------------------------------- its frame (monster-pack.ts updatePackMonster hands it every frame)
// Everything is its own: it returns true, so the pack's own brain never moves it.
export function kiteFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const F = kitePools(e), p = w.player; w0 = w; F.clock += dt; if (!Number.isFinite(e.kiteLamp)) Object.assign(e, kitePoseDefaults());
  tickPools(F, dt); tickWeb(e, w, dt); if (!e.dead) tickSilk(e, w, F, dt);
  e.kiteFace = ease(Number(e.kiteFace) || 0, s.attack === "kiteBite" && !e.dead ? 1 : 0, KITE.bite.open, dt);
  if (e.dead) { if (s.attack) endMove(e, s, 0); clearMarks(e); clearWeb(e); for (const q of F.globs) q.on = false; for (const k of F.kites) if (k.st !== "gone") { k.st = "gone"; k.t = 1e9; k.fade = 0; k.mode = ""; } tickKites(e, s, w, F, dt); return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // an anchor of stone is never staggered: its grounding is its stagger
  s.cd = s.cd || {}; for (const id in s.cd) if (s.cd[id] > 0) s.cd[id] = Math.max(0, s.cd[id] - dt);
  s.gap = Math.max(0, (Number(s.gap) || 0) - dt);
  const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy);
  if (e.farBelow) { e.aggro = false; if (s.attack) endMove(e, s, .6); }
  else if (!e.aggro && p.hp > 0 && d <= KITE.sight) e.aggro = true;
  // grounded: every line cut. It stands, its lamp dark, until it spins new ones
  if (e.kiteGrounded > 0) { e.kiteGrounded = Math.max(0, e.kiteGrounded - dt); e.kiteLamp = 0; e.kiteFlail = (Number(e.kiteFlail) || 0) + dt;
    { const Fl = KITE.flail; e.kiteFlailT = Math.max(0, (Number(e.kiteFlailT) || 0) - dt); // its legs thrash at its sides (after the crash's beat)
      if (KITE.grounded.seconds - e.kiteGrounded >= Fl.warn && !(e.kiteFlailT > 0) && p.hp > 0 && kiteOnSide(e, p.x, p.y) && hurt(e, w, kiteDmg(e, "kiteFlail"), "kiteFlail")) e.kiteFlailT = Fl.every; }
    if (e.kiteGrounded <= 0) { for (const k of F.kites) if (k.st === "gone") k.t = 0; w.say?.(KITE.text.rerig); s.gap = Math.max(s.gap, .8); }
    tickKites(e, s, w, F, dt); return true; }
  if (F.kites.every((k) => k.placed) && !flying(F)) { if (s.attack) endMove(e, s, 0); e.kiteGrounded = KITE.grounded.seconds; e.kiteFlail = 0; e.kiteFlailT = 0; burst(e, 2, e.x, e.y, 1.6, .7); w.shake?.(.16, .3); w.say?.(KITE.text.grounded); tickKites(e, s, w, F, dt); return true; }
  if (s.attack) { s.t -= dt; F.fight += dt; RUN[s.attack]?.(e, s, w); tickKites(e, s, w, F, dt); return true; }
  tickKites(e, s, w, F, dt);
  if (!e.aggro) { const a = ((hashSeed(e.id) % 628) / 100 + F.clock * .2) % TAU, vx = Math.cos(a) * KITE.roam.idle * dt, vy = Math.sin(a * .7) * KITE.roam.idle * dt; if (openAt(w, e.x + vx, e.y + vy) && w.move(e, vx, vy)) { e.kiteStep += hyp(vx, vy); face(e, vx, vy); } return true; }
  F.fight += dt;
  // between moves: it creeps to keep her at its distance, circling a little
  const R = KITE.roam, speed = R.speed * (Number(e.speedMultiplier) || 1) * dt; let tx = p.x, ty = p.y;
  if (d < R.near) { tx = e.x - dx; ty = e.y - dy; } else if (d <= R.far) { const side = hashSeed(`${e.id}:kite-orbit`) % 2 ? 1 : -1; tx = e.x - dy / (d || 1) * side * 2; ty = e.y + dx / (d || 1) * side * 2; }
  const mx = tx - e.x, my = ty - e.y, mm = hyp(mx, my);
  if (mm > .2) { const ux = mx / mm * speed, uy = my / mm * speed; if (openAt(w, e.x + ux, e.y + uy) && w.move(e, ux, uy)) { e.kiteStep = (Number(e.kiteStep) || 0) + speed; face(e, d > .1 ? dx : ux, d > .1 ? dy : uy); } }
  if (s.gap > 0 || p.hp <= 0) return true;
  const up = flying(F), list = Array.isArray(e.packAttacks) && e.packAttacks.length ? e.packAttacks : KITE_MOVES;
  const stuck = (e.kiteWeb?.stuck || 0) > 0; // the bite never starts on a Wayfarer the web holds
  let n = 0; for (const id of list) if (KITE_ATTACKS[id] && NEEDS[id] !== undefined && !(s.cd[id] > 0) && d >= A(id).range[0] && d <= A(id).range[1] && up >= NEEDS[id] && (id !== s.last || list.length === 1) && !(stuck && id === "kiteBite")) READY[n++] = id;
  if (!n) return true;
  begin(e, s, w, READY[hashSeed(`${e.id}:kite-pick:${s.seq || 0}`) % n]);
  return true;
}
const READY = new Array(KITE_MOVES.length);
// its damage window (game.ts landHit through kiteLandHit): grounded, every blow x grounded.mult
export function kiteWindowMult(e) { return !isKite(e) || e.dead ? 1 : e.kiteGrounded > 0 ? KITE.grounded.mult : 1; }
export const kiteWindowExtra = (e, actual) => { const k = kiteWindowMult(e); return k > 1 && actual > 0 ? Math.round(actual * (k - 1)) : 0; };

// ---------------------------------------------------------------- the spawner (lightweight, pinned per section)
const NEIGH = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
// The Kitefather a section first seen at version `V` holds (none or one), deterministic per seed and section. Never in a town, far domain,
// great building, keep, Pentagon, underwater or the sky, nor beside another lesser beast or mid-boss.
export function kiteSpawns(map, seed, rx, ry, V = 0) {
  const T = KITE_SPAWN;
  if (!T.versions.includes(V) || !map || Math.floor(Math.hypot(rx, ry)) < T.ring) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.canopy || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm || map.bizarro) return [];
  const biome = map.landscape?.biome, home = T.biomes.includes(biome); if (V === 1 ? !home : !biome) return []; // version 2: any biome, more often at home
  const odds = V === 1 ? T.perThousand : home ? T.roam.home : T.roam.away;
  if ((map.enemySpawns || []).some((q) => LESSER_BEASTS.includes(q.kind) || NOT_BESIDE.includes(q.kind) || q.bruiser || q.lemurTroupe || q.hoopwarden || q.hitchcrown || q.hingePair || q.kitefather)) return [];
  const key = `${seed}:${T.key}:v${V}:${rx}:${ry}`; if (hashSeed(key) % 1000 >= odds) return [];
  const width = 32, tiles = map.tiles || [], busy = [...(map.objects || []), ...(map.enemySpawns || [])];
  const ok = (x, y) => { const t = tiles[y * width + x]; if (!t || t.structure || t.buildingId || t.canopy || t.environment || t.hazard || t.stair || t.door || t.chest || t.water || WET.test(String(t.kind || ""))) return false; const g = crocGround(t); return g === "soft" || g === "rock" || g === "frozen"; };
  const region = new Int16Array(width * width).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < width * width; i++) { if (region[i] >= 0 || !ok(i % width, (i / width) | 0)) continue; const id = sizes.length; let n = 0; region[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % width, y = (j / width) | 0; n++;
      for (const [ex, ey] of NEIGH) { const nx = x + ex, ny = y + ey, k = ny * width + nx; if (nx < 0 || ny < 0 || nx >= width || ny >= width || region[k] >= 0 || !ok(nx, ny)) continue; if ((Number(tiles[j]?.elev) || 0) !== (Number(tiles[k]?.elev) || 0)) continue; region[k] = id; stack.push(k); } }
    sizes.push(n); }
  const spots = [];
  for (const t of tiles) { if (!t || !(sizes[region[t.y * width + t.x]] >= T.room)) continue; if (t.x < T.fromEdge || t.y < T.fromEdge || t.x > width - 1 - T.fromEdge || t.y > width - 1 - T.fromEdge) continue;
    let fine = true; for (let qy = -T.pad; qy <= T.pad && fine; qy++) for (let qx = -T.pad; qx <= T.pad && fine; qx++) { const q = tiles[(t.y + qy) * width + t.x + qx]; fine = !!q && ok(t.x + qx, t.y + qy) && (Number(q.elev) || 0) === (Number(t.elev) || 0); }
    if (fine && busy.every((o) => hyp(o.x - t.x, o.y - t.y) >= T.clearOf)) spots.push(t); }
  if (!spots.length) return [];
  spots.sort((a, b) => hashSeed(`${key}:${a.x}:${a.y}`) - hashSeed(`${key}:${b.x}:${b.y}`) || a.y - b.y || a.x - b.x);
  const t = spots[0]; return [{ id: `${key}:0`, kind: KITE_KIND, x: t.x, y: t.y, kitefather: true, boss: false }];
}

// ---------------------------------------------------------------- the save record
// save.kitefathers (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept): { v: 1, slain: [spawn ids] }:
// the fallen, so none is laid again however its ground is reloaded (it pays once). At most `keep`, the newest last.
export const KITE_SAVE = Object.freeze({ keep: 400 });
export function ensureKiteState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.kitefathers && typeof save.kitefathers === "object" && !Array.isArray(save.kitefathers) ? save.kitefathers : {};
  const slain = Array.isArray(raw.slain) ? [...new Set(raw.slain.filter((q) => typeof q === "string" && q && q.length <= 240))].slice(-KITE_SAVE.keep) : [];
  save.kitefathers = { ...raw, v: 1, slain };
  return save.kitefathers;
}
export function noteKiteSlain(save, id) { const S = ensureKiteState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; S.slain.push(id); if (S.slain.length > KITE_SAVE.keep) S.slain.splice(0, S.slain.length - KITE_SAVE.keep); return true; }
export const kiteSlainBefore = (save, id) => Array.isArray(save?.kitefathers?.slain) && save.kitefathers.slain.includes(id);

// ---------------------------------------------------------------- the Echo: Tether (beast-passives.ts TETHER)
// game.kiteRun (runtime only, never saved): the shots being watched (a fixed pool: where each left her hand, where it is now) and the
// lines hanging (a fixed pool, the oldest gives way; each with the foes it has struck, at most TETHER.foes).
export function kiteRun(game) {
  const T = TETHER_NUM(); let R = game.kiteRun;
  if (!R || R.v !== 1) R = game.kiteRun = { v: 1, clock: 0, glare: 0, glareMax: 0,
    watch: pool(T.watch, () => ({ on: false, shot: null, x0: 0, y0: 0, x: 0, y: 0, dmg: 0 })),
    lines: pool(T.lines, () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, life: 0, dmg: 0, n: 0, foes: new Array(T.foes).fill(null) })) };
  return R;
}
const TETHER_NUM = () => TETHER;
const toolShot = (q) => !!q && !q.hostile && !q.dead && !q.echo && q.glyphHost === "tool" && Number(q.damage) > 0;
function layLine(R, x0, y0, x1, y1, dmg) {
  const T = TETHER_NUM(); if (hyp(x1 - x0, y1 - y0) < .3) return null; let q = R.lines[0];
  for (const c of R.lines) { if (!c.on) { q = c; break; } if (c.t > q.t) q = c; }
  q.on = true; q.x0 = x0; q.y0 = y0; q.x1 = x1; q.y1 = y1; q.t = 0; q.life = T.seconds; q.dmg = dmg; q.n = 0; for (let i = 0; i < q.foes.length; i++) q.foes[i] = null; return q;
}
export const tetherLinesLive = (game) => { let n = 0; for (const q of game?.kiteRun?.lines || []) if (q.on) n++; return n; };

// ---------------------------------------------------------------- the game's hooks (game.ts calls only these, each one line)
// The pack world's entries (game.ts packWorld spreads them in): the Lamp Flash's dazzle.
export function kiteWorld(game) {
  const k = game._kiteWorld || (game._kiteWorld = { kiteGlare(seconds) { const R = kiteRun(game); R.glare = Math.max(R.glare, seconds); R.glareMax = Math.max(R.glare, R.glareMax || 0); } });
  return k;
}
// The dazzle's strength now (0..1), for the views (kite-render.ts drawKiteGlare).
export function kiteGlareNow(game) { const R = game?.kiteRun; return R && R.glare > 0 ? Math.min(1, R.glare / Math.max(.01, R.glareMax || R.glare)) : 0; }
// New ground (game.ts loadArea, last of the section's creatures, beside the Hinge Pair's field): its spawn, unless it fell before.
export function kiteFieldInto(map, save, rx, ry, V) {
  if (!V || !map) return 0; let n = 0;
  for (const q of kiteSpawns(map, save?.seed, rx, ry, V)) if (!kiteSlainBefore(save, q.id) && !(map.enemySpawns || []).some((o) => o.id === q.id)) { (map.enemySpawns ||= []).push(q); n++; }
  return n;
}
// A swing (game.ts primaryAttack, after its blows): every tether its sector crosses loses the swing's hit off its pool. `G` the swing's
// geometry (x, y her centre, dx, dy its aim, range, arc degrees), `amount` the hit.
export function kiteSwing(game, G, amount) {
  if (!G || !(amount > 0)) return 0; let cut = 0; const T = KITE.tether, half = (Number(G.arc) || 90) * Math.PI / 360, reach = (Number(G.range) || 1) + T.pad, ox = G.x - .5, oy = G.y - .45;
  for (const e of game.enemies || []) { if (!isKite(e) || e.dead || !e.kiteFx) continue;
    for (const k of e.kiteFx.kites) { if (k.st !== "fly") continue; let hit = false;
      const L = hyp(k.x - e.x, k.y - e.y); if (L <= T.guard) continue;
      for (let i = 0; i <= T.samples && !hit; i++) { const u = T.guard / L + (1 - T.guard / L) * i / T.samples, x = e.x + (k.x - e.x) * u - ox, y = e.y + (k.y - e.y) * u - oy, r = hyp(x, y); if (r > reach) continue; if (r < .6 || Math.acos(clamp((x * G.dx + y * G.dy) / (r || 1), -1, 1)) <= half) hit = true; }
      if (hit) { if (cutTether(e, k, amount, game.kiteSay || null)) cut++; k.hitAt = e.kiteFx.clock; } } }
  return cut;
}
// Each frame (game.ts update): her shots crossing a tether wear it down (once a shot a tether); the Tether Echo's watched shots and
// hanging lines; the dazzle's clock.
export function kiteTick(game, dt, now = 0, echoOn = false) {
  if (!(dt > 0)) return; const shots = game.projectiles || [], foes = game.enemies || []; let any = null;
  for (const e of foes) if (isKite(e) && !e.dead && e.kiteFx) { any = e; break; }
  const R = game.kiteRun || (echoOn || any ? kiteRun(game) : null); if (!R) return;
  R.clock += dt; if (R.glare > 0) R.glare = Math.max(0, R.glare - dt); if (!(R.glare > 0)) R.glareMax = 0;
  if (any) for (const q of shots) { if (!q || q.hostile || q.dead || !(Number(q.damage) > 0)) continue;
    for (const e of foes) { if (!isKite(e) || e.dead || !e.kiteFx) continue;
      for (const k of e.kiteFx.kites) { if (k.st !== "fly") continue; const bit = 1 << k.slot, seen = (q.kiteCut | 0); if (seen & bit) continue;
        const L = hyp(k.x - e.x, k.y - e.y), sx = q.x - .5, sy = q.y - .45; if (L <= KITE.tether.guard || hyp(sx - e.x, sy - e.y) < KITE.tether.guard) continue;
        if (segDist(sx, sy, e.x, e.y, k.x, k.y) <= KITE.tether.r) { q.kiteCut = seen | bit; cutTether(e, k, Number(q.damage) || 0, null); k.hitAt = e.kiteFx.clock; } } } }
  // the Echo: shots watched from their first frame; when one ends, its line hangs
  const T = TETHER_NUM();
  for (const w of R.watch) { if (!w.on) continue; const q = w.shot, live = !!q && !q.dead && shots.includes(q); if (live) { w.x = q.x; w.y = q.y; continue; } layLine(R, w.x0, w.y0, w.x, w.y, w.dmg); w.on = false; w.shot = null; }
  if (echoOn) for (const q of shots) { if (!toolShot(q) || q.tetherSeen) continue; q.tetherSeen = true; let slot = null; for (const w of R.watch) if (!w.on) { slot = w; break; } if (!slot) break;
    slot.on = true; slot.shot = q; slot.x0 = slot.x = q.x; slot.y0 = slot.y = q.y; slot.dmg = Number(q.damage) || 0; }
  let world = null;
  for (const L of R.lines) { if (!L.on) continue; L.t += dt; if (L.t >= L.life) { L.on = false; continue; }
    for (const e of foes) { if (L.n >= L.foes.length) break; if (!e || e.dead || e.untargetable || e.friendly || e.isPlayer || !(Number(e.hp) > 0) || e.passiveBehavior === "townsperson") continue; if (L.foes.includes(e)) continue;
      if (segDist(e.x + .5, e.y + .45, L.x0, L.y0, L.x1, L.y1) > T.r + Math.max(.28, Number(e.bodyRadius) || .38) - .2) continue;
      L.foes[L.n++] = e; world ||= game.glyphWorld?.(now); const amt = Math.max(1, Math.round(L.dmg * T.share)); if (world?.damage) world.damage(e, amt); else { e.hp = Math.max(0, e.hp - amt); if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); } } } }
}
// A blow lands on it (game.ts landHit, after its damage): grounded, the blow takes its extra.
export function kiteLandHit(game, e, actual) {
  if (!isKite(e) || e.dead) return 0; const extra = kiteWindowExtra(e, actual); if (extra > 0) e.hp = Math.max(0, e.hp - extra);
  e.aggro = true; if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
  return extra;
}
// The Kitefather falls (game.ts defeatEnemy): its kites blow away, its marks go, a bound Wayfarer is let go, and it is noted
// (save.kitefathers), so its ground never lays it again; its spoils (KITE.rewards.drops more drops).
export function kiteSlain(game, e) {
  if (!isKite(e)) return false;
  const p = game.player; if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; }
  clearWeb(e); const F = e.kiteFx; if (F) { for (const q of F.marks) q.on = false; for (const q of F.globs || []) q.on = false; for (const q of F.patches || []) q.on = false; for (const k of F.kites) if (k.st !== "gone") { k.st = "gone"; k.t = 1e9; k.fade = 0; k.mode = ""; } }
  if (!e.noRewards && !e.kitePaid) { e.kitePaid = true; for (let i = 0; i < KITE.rewards.drops; i++) game.obtainDrop?.(e.kind); }
  return typeof e.id === "string" ? noteKiteSlain(game.save, e.id) : false;
}

// ---------------------------------------------------------------- her web, as the game reads it (game.ts, one line each)
// The web on her now: the first living Kitefather's that holds her (one is laid a section), or null. No allocation.
function webOn(game) { for (const e of game?.enemies || []) if (isKite(e) && !e.dead && e.kiteWeb && (e.kiteWeb.n > 0 || e.kiteWeb.stuck > 0)) return e.kiteWeb; return null; }
// Her pace (game.ts update's speed): Stuck, nothing; webbed, each stack off her walk (or her dodge's reach), never under KITE.web.floor.
export function kiteWebMove(game, dodging = false) { const W = webOn(game); if (!W) return 1; if (W.stuck > 0) return 0; const K = KITE.web; return Math.max(K.floor, 1 - W.n * (dodging ? K.dodge : K.walk)); }
// Her dodge's stamina (game.ts update's dodge): each stack adds KITE.web.cost.
export function kiteDodgeCost(game) { const W = webOn(game); return W && !(W.stuck > 0) ? 1 + W.n * KITE.web.cost : 1; }
// Stuck: no dodge at all (game.ts update's dodge gate). Her attacks are never refused.
export const kiteStuck = (game) => (webOn(game)?.stuck || 0) > 0;
// A dodge or attack press (game.ts update, every press, a refused dodge while Stuck too): the struggle against the web (webStruggle).
export function kiteWebStruggle(game) { for (const e of game?.enemies || []) if (isKite(e) && !e.dead && e.kiteWeb && (e.kiteWeb.n > 0 || e.kiteWeb.stuck > 0)) return webStruggle(e, { say: (t) => { if (t) game.message = t; } }); return false; }
