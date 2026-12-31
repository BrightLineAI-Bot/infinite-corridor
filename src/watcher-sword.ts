// The Watcher's last life, the Swordsman (Tim, 2026-12-30: "this humanoid form could be the final boss version... the form he chooses
// when he needs the scalpel"). On the Unread Page (watcher-fight.ts life III) it stands up out of the eye as a body: tall, thin, old,
// a loincloth and nothing else, and a rough iron blade, nicked, its grip wrapped in cloth. Not poor: chosen. "I have a body, I have a
// blade, I have a garment. Here is where I stand." Its fight is a duel: moves with their own windups and recoveries, chained two or
// three at a time (`combos`), every one telegraphed, and tuned so a panic dodge is caught and a read one escapes (a dodge guards for
// 0.42 s, combat.ts DODGE_GUARD: the second beat of each move lands after a dodge taken at the first cue has ended).
//
//   lunge     a dash at where she stood, a beat with the blade drawn back, then a full circle; a second, wider circle a beat later.
//   beams     a fan of blade-waves at where she stands at the throw (no homing); sometimes they hang, brighten, and come back to it.
//   clap      a ring out from it, then a second; sometimes the first turns and closes, and where the two meet the whole band bursts.
//   blades    the blade raised: up to six after-images of it, which hunt her a while (a spin, a thrust that sticks in the page a
//             second, a chop), each telegraphed.
//   cross     two cuts square to each other through where she stands.
//   sunder    lines out from it along the page, telegraphed, then cut.
//   feint     a great overhead, shown; it stops short, and thrusts at where she is as an early dodge ends.
//   stance    a low guard: struck while it holds, it answers with a circle; left alone, it rises.
//   whirl     a dash past her to stand behind her (no teleport: it runs), then a backhand.
//   plant     the blade driven into the page: a ring round it, and a wave running out along every ruled line.
//   fold      a cut along the page's middle, and the page folds over (watcher-fight.ts pfold).
// Below `flurry.at` of its last bar: shorter gaps and three-move chains, then one long rest (`flurry.rest`) to punish.
//
// Two halves of its one life (Tim, 2026-12-31). The FIRST HALF (red; `combos`): stately and floating, "a little less invested": it
// walks slower, waits longer, hovers a hand above the page, and takes its old moves and these:
//   echo      a slash at her, then its after-image replays it a beat later where she rolled (a panic dodge is caught: the
//             after-image takes aim `echo.aim` s after the slash, once that dodge has landed, and cuts after its guard is spent).
//   float     it rises and circles her in the air, sending after-image blades down at her (each shown as a line, then flying it).
//   great     the blade grows into a great energy blade: slashes in turn, downward (a beam straight out along the page, right
//             across it) and level (a line as wide as the page, travelling out at her), each aimed where her roll is taking her.
// THE CHANGE (`change`), once, at half its bar: it rises into the air and lets go a wave of light (a ring out from it: dodge it), and
// its skin turns from red to the grey-violet it first had. One way: only a fresh fight (life I again) brings the red back.
// The SECOND HALF (`frenzy`: everything above, and these), animated and wild:
//   dive      down on all fours, then a dive past her, its body corkscrewing as it goes, cutting as it passes and throwing blade
//             beams at her (the blade's touch harder than a beam's: `dive.swordDamage`, `dive.beamDamage`).
//   burst     a dash and a slash; its after-image runs the same path behind it and cuts again where she rolled.
//   palm      a leap, a cut in the air (a downward beam), then a beam from its open hand.
//   throw     an energy blade made in its free hand and thrown at her (then the cross: the combo).
//   dual      the energy blade kept: two blades, a run of wild cuts.
//   streak    a cut with the energy blade leaves its streak in the air, which bursts from the END of the cut back to its start
//             (the newest of it first).
// The flurry (below `flurry.at`) comes only in the second half.
// In both halves, its legs too (Tim, 2026-12-31: "a flying knee... a knee drop... a roundhouse kick"):
//   knee      a right knee driven up into her, in place.
//   flyknee   a dash across the page, knee first.
//   kneedrop  up into the air over where she is going, a moment there (its landing shown), then down knee first.
//   roundhouse  a spinning kick round it, the right leg out; `flyhouse` the same, leaping at her. Chained: the knee then the
//             roundhouse, the flying knee then the flying roundhouse.
// While it rises for the change it cannot be struck (a ward round it), until the wave goes out.
//
// Pure rules, its state in the fight (`F.sw`, made once with the fight: fixed pools of `caps.beams` beams, two rings and their burst,
// `caps.blades` after-images, the waves). Everything counted down by dt; every choice from the fight's own sequence (no Math.random);
// nothing allocated a frame. Its pose for the drawing (`sw.pose`) is set in place every frame (watcher-sword-render.ts).
const f = Object.freeze;
export const WATCHER_SWORD = f({
  walk: 1.8, flurryWalk: 2.6, keep: 3, // tiles a second, and the distance it keeps between moves
  gap: f([.45, 1]), first: 1.2, // seconds between combos (at random between), and before its first
  combos: f([f(["lunge"]), f(["beams", "lunge"]), f(["feint", "whirl"]), f(["clap"]), f(["cross", "beams"]), f(["blades"]), f(["stance"]), f(["plant", "feint"]),
    f(["whirl", "lunge"]), f(["sunder", "fold"]), f(["beams", "clap"]), f(["lunge", "whirl", "cross"]),
    // the first half's own (Tim, 2026-12-31: "stately... more floaty, a little less invested... more repose")
    f(["echo"]), f(["beams", "echo"]), f(["great"]), f(["float"]), f(["feint", "echo"]), f(["float", "great"]), f(["echo", "echo"]),
    // its legs (both halves)
    f(["knee", "roundhouse"]), f(["flyknee", "flyhouse"]), f(["kneedrop"]), f(["roundhouse"]), f(["flyknee", "kneedrop"])]),
  // the second half's, added to the first's (Tim, 2026-12-31: "more animated... wild strikes")
  wild: f([f(["dive"]), f(["burst", "burst"]), f(["palm"]), f(["throw", "cross"]), f(["dual"]), f(["streak", "burst"]), f(["echo", "whirl"]), f(["float", "dive"]), f(["dual", "streak"]), f(["great", "dive"])]),
  calm: f({ walk: 1.2, gap: f([.9, 1.6]), hover: .35, bob: .06 }),
  // The second half is faster in everything (Tim, 2026-12-31: "he should move quicker... everything should be faster"), the moves
  // it keeps from the first half too: its pace walking and dashing (`move`, times), its windups and telegraphs (`windup`, times their
  // length) never shorter than `minTele` s (or their own length, if shorter: still dodgeable on a phone), its recoveries (`recover`)
  // and the gaps and links between its moves (`gap`). Its after-images', beams' and waves' own timings are kept.
  frenzy: f({ move: 1.35, windup: .7, recover: .7, gap: .7, minTele: .25 }), // the first half: its walk (tiles a second), its gaps, how high it hovers and its bob
  // The change at half its bar: it rises `rise` s (the wave's ring shown round it), lets the wave go (a ring out at `speed` to `reach`,
  // `width` wide, `damage` of its blow as it passes her; dodge or jump it), holds `hold` s, comes down over `fall` s.
  change: f({ at: .5, rise: 1, speed: 9, reach: 17, width: 1, damage: 1.4, hold: .4, fall: .5 }),
  text: f({ flurry: "It is quicker now. It does not stop to breathe.", rest: "It stops, and breathes.", stance: "It waits, low, the blade along its leg.", change: "It rises off the page, and the light goes out of it all at once. Its skin is grey now, and violet." }),
  link: .25, // seconds between the moves of a combo
  flurry: f({ at: .25, gap: .3, link: .1, chains: f([f(["lunge", "whirl", "feint"]), f(["beams", "lunge", "whirl"]), f(["feint", "whirl", "cross"]), f(["whirl", "lunge", "beams"]), f(["burst", "dual", "streak"]), f(["dive", "burst", "palm"]), f(["flyknee", "flyhouse", "kneedrop"])]), rest: 2.4 }),
  lunge: f({ windup: .55, speed: 11, dash: .45, stop: 1.2, touch: .9, touchDamage: .9, beat: .3, r1: 2.4, d1: 1.4, gap2: .45, r2: 3, d2: 1, recover: .8 }),
  beams: f({ windup: .6, count: f([3, 5]), spread: .26, speed: 8, out: 1.1, width: .7, damage: .8, back: .5, hang: .35, backSpeed: 10, recover: .7 }),
  clap: f({ windup: .7, speedA: 6, reach: 8.5, after: .6, speedB: 3.5, near: 2, chance: .55, far: 15, width: .8, damage: .6, meet: .45, burst: 1.6, burstDamage: 1.8, burstLife: .35, recover: .6 }),
  blades: f({ windup: .9, count: f([4, 6]), life: 9, ring: 1.5, speed: 3.2, near: 1.6, act: f([1.1, 1.8]), spin: f({ tele: .45, r: 1.2, damage: .6 }), thrust: f({ tele: .5, len: 3.2, width: .7, damage: .9, stuck: 1 }), chop: f({ tele: .35, len: 1.6, width: .8, damage: .8 }), rest: .3, recover: .5 }),
  cross: f({ windup: .3, telegraph: 1, width: 1, length: 26, damage: 2, recover: .5 }),
  sunder: f({ windup: .3, lines: f([3, 4]), telegraph: 1.2, inner: 1.2, reach: 15, width: 1, damage: 1.5, recover: .5 }),
  feint: f({ windup: .75, stop: .5, reach: 2.6, thrust: .32, len: 4.5, width: 1, damage: 1.6, recover: .7 }),
  stance: f({ hold: 1.8, tell: .2, r: 2.6, damage: 1.6, recover: .4, counterRecover: .6 }),
  whirl: f({ windup: .3, speed: 12, dash: .4, behind: 1.5, tell: .3, r: 2.3, arc: 2.97, damage: 1.3, recover: .6 }),
  plant: f({ windup: .7, ring: 1.8, ringDamage: 1, speed: 7, reach: 28, band: .55, damage: .9, recover: .6 }),
  fold: f({ windup: .4, wait: 1.9, recover: .3 }),
  // Life II's own. Every `damage` (and `*Damage`) a share of its blow (e.damage), as above.
  echo: f({ windup: .5, r: 2.4, arc: 2.6, damage: 1.2, aim: .3, delay: .66, reach: 1.6, ghostDamage: 1, recover: .9 }), // the after-image: aims `aim` s after the slash, cuts at `delay`, from `reach` short of where she is
  float: f({ windup: .6, time: 3.4, glide: 3.2, radius: 4.5, orbit: .55, shots: 3, first: .6, every: .95, lead: .2, tele: .5, len: 9, speed: 20, width: .9, damage: .9, land: .45, recover: .6 }),
  great: f({ windup: .8, grow: .6, slashes: f([2, 3]), tele: .38, each: .62, lead: .25, vSpeed: 26, vReach: 30, vWidth: 1.1, hSpeed: 10, hReach: 26, hSpan: 30, hWidth: .9, damage: 1.3, recover: .9 }),
  // Life III's own.
  dive: f({ windup: .75, speed: 15, past: 3, dash: .9, touch: 1, swordDamage: 2, beams: f([3, 6]), beamSpeed: 9, beamOut: 1.3, beamDamage: .55, recover: .8 }),
  burst: f({ windup: .35, speed: 18, len: 4.5, stop: 1.2, dash: .3, r: 2.1, arc: 2.6, damage: 1.2, aim: .25, delay: .62, reach: 1.4, ghostDamage: 1, recover: .7 }),
  palm: f({ windup: .4, leap: .4, lead: .2, slashSpeed: 22, slashReach: 14, slashDamage: .9, tele: .5, len: 24, width: 1.1, damage: 1.4, flash: .3, fall: .4, recover: .7 }),
  throw: f({ windup: .55, lead: .15, speed: 13, reach: 14, width: .9, damage: 1, recover: .25 }),
  dual: f({ windup: .5, cuts: 4, each: .32, step: .8, r: 2.3, arc: 2.2, damage: .75, recover: .9 }),
  streak: f({ windup: .6, lead: .2, len: 9, tele: .35, bursts: 8, step: .07, r: 1.2, damage: 1.5, linger: .45, recover: .7 }), // bursts from the cut's end back to its start, `step` s apart
  // Its legs (both halves).
  knee: f({ windup: .45, r: 1.7, arc: 2, damage: 1.1, recover: .6 }),
  flyknee: f({ windup: .5, speed: 16, len: 7, past: 1.5, dash: .55, touch: 1, damage: 1.3, recover: .6 }),
  kneedrop: f({ windup: .4, rise: .45, lead: .25, tele: .3, drop: .16, r: 1.9, damage: 1.6, recover: .7, hold: .32, // `tele`: the moment it hangs over its landing (shown from the rise on); `hold`: the landing held, one knee in the floor
    // Tim (2026-12-31): its landing either bursts the floor into rubble flying out (`rubble`) or blasts at the knee alone (`blast`, the hit
    // above); chosen as it springs, by these weights (no extra delay either way). The rubble: `count` stones out along lines shown from the
    // rise, `speed` tiles a second to `reach`, each striking once within `r` for `damage` of its blow; `arc` how high they fly (drawn);
    // the rubble landing's own blast at the knee `localR` of the full one.
    variants: f({ rubble: 1, blast: 1 }), rubble: f({ count: 7, speed: 8.5, reach: 5.5, r: .5, damage: .55, arc: .9, localR: .7 }) }),
  roundhouse: f({ windup: .4, spin: .5, at: .55, r: 2.1, arc: 4.2, damage: 1.2, recover: .6 }), // the kick lands `at` of the way through its turn
  flyhouse: f({ windup: .4, speed: 13, len: 5.5, stop: 1.2, dash: .5, spin: .5, r: 1.9, damage: 1.3, recover: .65 }),
  ghost: f({ fade: .35 }), // an after-image's fade once it has cut
  caps: f({ beams: 6, blades: 6, ghosts: 4, arcs: 4, streaks: 2, rubble: 8 }),
  // Its animation (Tim, 2026-12-31: "a real character animation of a spin... everything tight"): a spin's full turn of the body (`spin`
  // s, hips leading, shoulders and blade after), how fast the chest's twist, the stepping foot and the roar (its brow lowered in a
  // heavy blow) settle back (a second's share each frame).
  anim: f({ spin: .46, whirl: .38, counter: .36, twistBack: 4, stepBack: 3.5, roarBack: 1.6 }),
});
const S = WATCHER_SWORD;
const FRENZY = Object.freeze([...S.combos, ...S.wild]); // the second half's list (the first's indices kept)
// The phases that are a move's telegraph (its windup, its shown line or ring, its beat before a cut), and the table key of each one's
// length; recoveries; everything else is motion (dashes, the float, a leap, the cuts' run).
const TELE = Object.freeze({ windup: "windup", tele: "tele", tell: "tell", beat: "beat", cuts: "each", hold: "hold" }), REST = Object.freeze({ recover: 1, counter: 1, fall: 1, land: 1 });
// How fast its clock runs for the move under way (1 in the first half): the frenzy's pace for its phase, a telegraph's never shorter
// than `minTele` (nor ever slower than the first half's). Tests: the speed-up and the floor.
export function swordPace(sw) {
  if (!sw?.half) return 1; const Fz = S.frenzy, ph = sw.phase;
  if (REST[ph]) return 1 / Fz.recover;
  const key = TELE[ph]; if (!key) return Fz.move;
  const M = S[sw.id] || null, len = M ? Number(M[key] ?? (key === "tele" ? M.telegraph : undefined)) : NaN, fast = 1 / Fz.windup;
  return len > 0 ? Math.max(1, Math.min(fast, len / Fz.minTele)) : fast; // a telegraph `len` long lasts len / pace >= min(len, minTele)
}
const beam = () => ({ on: false, x: 0, y: 0, dx: 0, dy: 0, t: 0, back: false, hang: 0, ret: false, hit: false, v: 0, out: 0, k: 0, kind: "" }); // `v`, `out`, `k`: its pace, flight and blow (the blade-waves', the dive's, a thrown blade's)
const blade = () => ({ on: false, x: 0, y: 0, life: 0, act: 0, mode: "", t: 0, ax: 0, ay: 0, hit: false, stuck: 0, a: 0 });
// An after-image: `slash` (it glides from where the body was to just short of where she is, then cuts its arc) or `dash` (a blade
// flying a line from the air, after its telegraph).
const ghost = () => ({ on: false, kind: "", x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, ax: 0, ay: 0, a: 0, t: 0, aimAt: 0, hitAt: 0, locked: false, k: 0, r: 0, arc: 0, reach: 0, len: 0, speed: 0, width: 0, d: 0, hit: false, dir: 1 });
// An energy beam: `v` straight out along the floor (its head travelling), `h` a level line as wide as the floor travelling out, `ray`
// the open hand's beam (struck at once; drawn while it fades).
const arc = () => ({ on: false, kind: "", x: 0, y: 0, ux: 0, uy: 0, d: 0, reach: 0, speed: 0, width: 0, span: 0, k: 0, hit: false, life: 0 });
// A streak left in the air by an energy cut, from (ax, ay) where the cut began to (bx, by) where it ended.
const streak = () => ({ on: false, ax: 0, ay: 0, bx: 0, by: 0, t: 0, k: 0, hit: false });
// A stone of the knee drop's rubble: flying out from (x0, y0) along `a`, `d` tiles so far.
const stone = () => ({ on: false, x0: 0, y0: 0, a: 0, d: 0, x: 0, y: 0, hit: false, k: 0 });
// The Swordsman's state, made once with the fight (watcher-fight.ts fresh).
export function swordState() {
  return { id: "", phase: "gap", t: 0, gap: S.first, combo: -1, step: 0, flurry: false, chained: false, rest: 0, ax: 0, ay: 0, bx: 0, by: 0, n: 0, k: false, h1: false, h2: false, hpAt: 0, a: 0, said: "",
    pose: { blade: .6, lift: 0, lean: 0, swing: 0, spin: 0, crouch: 0, dir: 1, trail: 0, walk: 0, turn: -1, turnT: 0, turnLen: .46, twist: 0, step: 0, roar: 0, hover: 0, great: 0, fours: 0, cork: -1, off: 0, offSwing: 0, air: 0, palm: 0, knee: 0, kick: 0 }, cnt: 0, half: false, change: { on: false, t: 0, out: false }, wave: { on: false, x: 0, y: 0, r: 0, hit: false },
    beams: Array.from({ length: S.caps.beams }, beam), rings: [{ on: false, r: 0, x: 0, y: 0, dir: 1, hit: false }, { on: false, r: 0, x: 0, y: 0, dir: 1, hit: false }], burst: { on: false, r: 0, x: 0, y: 0, left: 0, hit: false }, clap: false, launchedB: 0,
    vB: 0, blades: Array.from({ length: S.caps.blades }, blade), waves: { on: false, x: 0, r: 0, hit: false }, lines: [0, 0, 0, 0], ln: 0,
    ghosts: Array.from({ length: S.caps.ghosts }, ghost), arcs: Array.from({ length: S.caps.arcs }, arc), streaks: Array.from({ length: S.caps.streaks }, streak), rubble: Array.from({ length: S.caps.rubble }, stone), kv: "" };
}
// A Swordsman's state from before its two halves (2026-12-31): its new pools and pose fields, added once (kept as it is otherwise).
export function swordEnsure(sw) {
  if (!sw || typeof sw !== "object") return sw; const P = sw.pose && typeof sw.pose === "object" ? sw.pose : (sw.pose = {});
  for (const [k, v] of POSE_NEW) if (!Number.isFinite(P[k])) P[k] = v;
  if (!Array.isArray(sw.ghosts)) sw.ghosts = Array.from({ length: S.caps.ghosts }, ghost); if (!Array.isArray(sw.arcs)) sw.arcs = Array.from({ length: S.caps.arcs }, arc); if (!Array.isArray(sw.streaks)) sw.streaks = Array.from({ length: S.caps.streaks }, streak);
  if (!Array.isArray(sw.rubble)) sw.rubble = Array.from({ length: S.caps.rubble }, stone); if (typeof sw.kv !== "string") sw.kv = "";
  if (!Number.isFinite(sw.cnt)) sw.cnt = 0; if (typeof sw.half !== "boolean") sw.half = false;
  if (!sw.change || typeof sw.change !== "object") sw.change = { on: false, t: 0, out: false }; if (!sw.wave || typeof sw.wave !== "object") sw.wave = { on: false, x: 0, y: 0, r: 0, hit: false }; return sw;
}
const POSE_NEW = f([["hover", 0], ["great", 0], ["fours", 0], ["cork", -1], ["off", 0], ["offSwing", 0], ["air", 0], ["palm", 0], ["knee", 0], ["kick", 0], ["turn", -1], ["turnT", 0], ["turnLen", .46], ["twist", 0], ["step", 0], ["roar", 0], ["slam", 0]]);
const rand = (F, salt) => { F.seq = (Number(F.seq) || 0) + 1; const n = Math.sin(F.seq * 12.9898 + salt * 78.233) * 43758.5453; return n - Math.floor(n); };
const d2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
function segD2(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return d2(px, py, ax + dx * t, ay + dy * t); }
const blow = (e, k) => Math.max(1, Math.round((Number(e.damage) || 10) * k));
const hurt = (e, w, k, jumpable = false) => w.hurt(e, blow(e, k), { jumpable });
// Every blade, beam, ring and wave gone (a turn, its last breath, its fall).
export function swordClear(sw) {
  if (!sw) return; swordEnsure(sw); for (const q of sw.beams) q.on = false; for (const q of sw.blades) q.on = false; for (const q of sw.rings) q.on = false; sw.burst.on = false; sw.waves.on = false;
  for (const q of sw.ghosts) q.on = false; for (const q of sw.arcs) q.on = false; for (const q of sw.streaks) q.on = false; for (const q of sw.rubble) q.on = false; sw.wave.on = false; if (sw.change.on) { sw.change.on = false; sw.half = true; } const P = sw.pose; P.hover = 0; P.cork = -1; P.great = 0; P.off = 0; P.fours = 0; P.air = 0; P.palm = 0; P.slam = 0;
  sw.id = ""; sw.phase = "gap"; sw.t = 0; sw.combo = -1; sw.step = 0; sw.ln = 0;
}
// Its centre (the point it cuts from), from the actor's place.
const cxOf = (e) => e.x + .5, cyOf = (e) => e.y + .45;
// Move the actor toward (tx, ty) by up to `step`, only onto open page (geo.open); true when it got there.
function stepTo(e, w, tx, ty, step) {
  const x = cxOf(e), y = cyOf(e), dx = tx - x, dy = ty - y, m = Math.sqrt(dx * dx + dy * dy); if (m <= step || m < 1e-6) { if (m >= 1e-6 && w.open(tx - .5, ty - .45)) { e.x = tx - .5; e.y = ty - .45; } return true; }
  const nx = x + dx / m * step, ny = y + dy / m * step; if (!w.open(nx - .5, ny - .45)) return true; e.x = nx - .5; e.y = ny - .45; return false;
}
// A full turn of the body begins (the drawing: hips first, then shoulders, then the blade), `len` s long.
function spinTurn(P, len) { P.turn = 0; P.turnT = 0; P.turnLen = len; }
// A blow struck: the arm thrown through, the chest twisted after it, the front foot stepped in; `heavy` lowers its brow.
function strike(P, heavy) { P.swing = 1; P.trail = 1; P.twist = 1; P.step = 1; if (heavy) P.roar = 1; }
function begin(sw, id) { sw.id = id; sw.phase = "windup"; sw.t = 0; sw.h1 = false; sw.h2 = false; sw.h3 = false; sw.k = false; sw.k2 = false; sw.n = 0; }
function face(sw, x, y, p) { sw.pose.dir = p.x >= x ? 1 : -1; }
const TAU = Math.PI * 2;
// Is (px, py) within the arc of `r` round (x, y), `arc` wide, centred on angle `a` (or right on top of it)?
function cone(px, py, x, y, a, r, arc) { const dx = px - x, dy = py - y, m2 = dx * dx + dy * dy; if (m2 > r * r) return false; if (m2 < .25) return true; let da = Math.atan2(dy, dx) - a; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; return Math.abs(da) <= arc / 2; }
const slot = (list) => { for (const q of list) if (!q.on) return q; return null; };
// Where she will be `k` s on at her present pace (watcher-fight.ts keeps it, F.vx/F.vy): where a roll is taking her.
const AIM = { x: 0, y: 0 };
function aimAt(F, p, k) { AIM.x = p.x + (Number(F.vx) || 0) * k; AIM.y = p.y + (Number(F.vy) || 0) * k; return AIM; }
// The list its next combo comes from: the flurry's chains, the second half's, or the first half's.
const listOf = (F, sw) => (sw.flurry ? S.flurry.chains : sw.half ? FRENZY : S.combos);
// Its after-image of a slash: from (fx, fy), aiming `aim` s on, cutting at `hit` s (an arc `r` round, `arc` wide, `reach` short of her).
function ghostSlash(sw, fx, fy, a, aim, hit, k, r, arcW, reach) {
  const q = slot(sw.ghosts); if (!q) return null; q.on = true; q.kind = "slash"; q.fx = q.x = q.tx = fx; q.fy = q.y = q.ty = fy; q.a = a; q.t = 0; q.aimAt = aim; q.hitAt = hit; q.locked = false; q.k = k; q.r = r; q.arc = arcW; q.reach = reach; q.hit = false; q.dir = sw.pose.dir; return q;
}
// An after-image blade flying a line from (x, y) at (ax, ay): shown `tele` s, then flown `len` tiles at `speed`.
function ghostDash(sw, x, y, ax, ay, G) {
  const q = slot(sw.ghosts); if (!q) return null; const dx = ax - x, dy = ay - y, m = Math.sqrt(dx * dx + dy * dy) || 1; q.on = true; q.kind = "dash"; q.fx = q.x = x; q.fy = q.y = y; q.ax = x + dx / m * G.len; q.ay = y + dy / m * G.len; q.a = Math.atan2(dy, dx);
  q.t = 0; q.aimAt = G.tele; q.hitAt = G.tele + G.len / G.speed; q.len = G.len; q.speed = G.speed; q.width = G.width; q.k = G.damage; q.d = 0; q.hit = false; q.dir = sw.pose.dir; return q;
}
function arcOut(sw, kind, x, y, ux, uy, speed, reach, width, span, k, life = 0) {
  const q = slot(sw.arcs); if (!q) return null; q.on = true; q.kind = kind; q.x = x; q.y = y; q.ux = ux; q.uy = uy; q.d = 0; q.speed = speed; q.reach = reach; q.width = width; q.span = span; q.k = k; q.hit = false; q.life = life; return q;
}
// A beam thrown from (x, y) at (ax, ay): `v` tiles a second for `out` s, `k` of its blow; `kind` "" (a blade-wave) or "sword" (a thrown energy blade).
function throwBeam(sw, x, y, ax, ay, v, out, k, kind) {
  const q = slot(sw.beams); if (!q) return null; const dx = ax - x, dy = ay - y, m = Math.sqrt(dx * dx + dy * dy) || 1; q.on = true; q.x = x; q.y = y; q.dx = dx / m; q.dy = dy / m; q.t = 0; q.back = false; q.hang = 0; q.ret = false; q.hit = false; q.v = v; q.out = out; q.k = k; q.kind = kind; return q;
}
// The point of a streak where its `i`th burst goes off (i = 0 at the END of the cut, the newest of it, to bursts - 1 at its start),
// into `o`; and when (s after the cut). Tests: the order is end to start.
export function streakPoint(q, i, o) { const n = S.streak.bursts, k = n > 1 ? i / (n - 1) : 0; o.x = q.bx + (q.ax - q.bx) * k; o.y = q.by + (q.ay - q.by) * k; return o; }
export const streakBurstAt = (i) => S.streak.tele + i * S.streak.step;
const SP = { x: 0, y: 0 };

// One frame of the Swordsman (watcher-fight.ts pageTick). `F` the fight, `w` its world, `p` her centre, `share` its last bar's share,
// `fold(F, p)` starts the page's fold (watcher-fight.ts); `rule(y, band)`: is y within `band` of a ruled line of the page.
export function swordTick(e, w, F, p, dt, share, fold, rule) {
  const sw = F.sw; if (!Array.isArray(sw.rubble)) swordEnsure(sw); const P = sw.pose, two = !sw.half; let x = cxOf(e), y = cyOf(e);
  // the pose eases back toward rest each frame; the moves set it below
  P.lift += (0 - P.lift) * Math.min(1, dt * 6); P.swing = Math.max(0, P.swing - dt * 3); P.spin = Math.max(0, P.spin - dt * 2); P.crouch += (0 - P.crouch) * Math.min(1, dt * 5); P.lean += (0 - P.lean) * Math.min(1, dt * 5); P.trail = Math.max(0, P.trail - dt * 4);
  const A = S.anim; P.twist += (0 - P.twist) * Math.min(1, dt * A.twistBack); P.step = Math.max(0, P.step - dt * A.stepBack); P.roar = Math.max(sw.flurry ? .35 : 0, P.roar - dt * A.roarBack);
  if (P.turn >= 0) { P.turnT += dt; P.turn = P.turnT / P.turnLen; if (P.turn >= 1) P.turn = -1; } // a full turn of the body, under way
  // the energy blade, the off hand's, the leap, the open hand and all fours settle back; life II hovers (its moves may lift it higher)
  P.great = Math.max(0, P.great - dt * 2.5); P.off = Math.max(0, P.off - dt * 2); P.offSwing = Math.max(0, P.offSwing - dt * 3); P.air = Math.max(0, P.air - dt * 3); P.palm = Math.max(0, P.palm - dt * 3); P.fours = Math.max(0, P.fours - dt * 4); P.knee = Math.max(0, (Number(P.knee) || 0) - dt * 3); P.kick = Math.max(0, (Number(P.kick) || 0) - dt * 3); P.slam = Math.max(0, (Number(P.slam) || 0) - dt * 2);
  P.hover += ((two ? S.calm.hover : 0) - P.hover) * Math.min(1, dt * 3);
  // the change, once, at half its bar (its move under way finishes first)
  const Ch = S.change, cg = sw.change;
  if (!sw.half && !cg.on && share <= Ch.at && sw.phase === "gap") { cg.on = true; cg.t = 0; cg.out = false; sw.combo = -1; sw.step = 0; }
  if (cg.on) { poolsTick(e, w, sw, p, dt, rule); cg.t += dt; face(sw, x, y, p); e.untargetable = !cg.out; // warded while it rises (Tim, 2026-12-31: untouchable during the change)
    if (!cg.out) { P.hover = Math.max(P.hover, Math.min(1, cg.t / Ch.rise)); P.lift = .4; P.crouch = 0; P.twist = -Math.min(1, cg.t / Ch.rise) * .5;
      if (cg.t >= Ch.rise) { cg.out = true; sw.half = true; e.untargetable = false; const W = sw.wave; W.on = true; W.x = x; W.y = y; W.r = .5; W.hit = false; P.roar = 1; P.swing = 1; P.trail = 1; w.say?.(S.text.change); } } // the wave let go; the skin turns
    else { const k = cg.t - Ch.rise; P.hover = k < Ch.hold ? 1 : Math.max(0, 1 - (k - Ch.hold) / Ch.fall); if (k >= Ch.hold + Ch.fall) { cg.on = false; sw.gap = S.link; } }
    return; }
  if (sw.half && !sw.flurry && share <= S.flurry.at) { sw.flurry = true; sw.combo = -1; sw.step = 0; sw.chained = false; w.say?.(S.text.flurry); } // its own chains from here (the move under way finishes)
  poolsTick(e, w, sw, p, dt, rule);
  if (sw.rest > 0) { sw.rest -= dt; P.crouch = 1; P.lift = 0; if (sw.rest <= 0) sw.rest = 0; return; }
  if (sw.phase === "gap") {
    face(sw, x, y, p); const dx = p.x - x, dy = p.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1, want = m - S.keep;
    if (Math.abs(want) > .4) { const step = (sw.flurry ? S.flurryWalk : two ? S.calm.walk : S.walk) * (sw.half ? S.frenzy.move : 1) * dt * Math.sign(want); stepTo(e, w, x + dx / m * step, y + dy / m * step, Math.abs(step) + 1e-6); P.walk = (P.walk + dt * 4) % 1000; }
    if ((sw.gap -= dt) > 0) return;
    // the next move: the next in the combo, or a new combo (the flurry's longer chains below its share)
    const list = listOf(F, sw);
    if (sw.combo < 0 || !list[sw.combo] || sw.step >= list[sw.combo].length) { if (sw.flurry && sw.combo >= 0 && sw.chained) { sw.chained = false; sw.combo = -1; sw.rest = S.flurry.rest; w.say?.(S.text.rest); return; } sw.combo = Math.floor(rand(F, 21) * list.length) % list.length; sw.step = 0; }
    const id = list[sw.combo][sw.step++]; sw.chained = sw.flurry; begin(sw, id); x = cxOf(e); y = cyOf(e);
    if (id === "stance") w.say?.(S.text.stance);
  }
  if (sw.phase !== "gap") moveTick(e, w, F, sw, p, dt * swordPace(sw), fold); // (the frenzy's pace: its clock and its motion both)
  else if (two) P.hover = Math.max(P.hover, S.calm.hover);
  if (sw.phase === "done") { const list = listOf(F, sw), more = sw.combo >= 0 && !!list[sw.combo] && sw.step < list[sw.combo].length, G = two ? S.calm.gap : S.gap; sw.phase = "gap"; sw.id = ""; P.cork = -1; sw.gap = (more ? (sw.flurry ? S.flurry.link : S.link) : sw.flurry ? S.flurry.gap : G[0] + rand(F, 22) * (G[1] - G[0])) * (sw.half ? S.frenzy.gap : 1); if (!more && !sw.flurry) sw.combo = -1; }
}

function moveTick(e, w, F, sw, p, dt, fold) {
  const P = sw.pose, x = cxOf(e), y = cyOf(e); sw.t += dt; const t = sw.t;
  switch (sw.id) {
    case "lunge": { const L = S.lunge;
      if (sw.phase === "windup") { face(sw, x, y, p); P.lift = .6; P.lean = -.6 * P.dir; sw.ax = p.x; sw.ay = p.y; if (t >= L.windup) { sw.phase = "dash"; sw.t = 0; } break; }
      if (sw.phase === "dash") { P.lean = .8 * P.dir; P.lift = .3; const dx = sw.ax - x, dy = sw.ay - y, m = Math.sqrt(dx * dx + dy * dy) || 1, arrived = m <= L.stop || stepTo(e, w, x + dx / m * Math.max(0, m - L.stop), y + dy / m * Math.max(0, m - L.stop), L.speed * dt);
        if (!sw.k && d2(p.x, p.y, cxOf(e), cyOf(e)) <= L.touch * L.touch) { sw.k = true; hurt(e, w, L.touchDamage); } if (arrived || t >= L.dash) { sw.phase = "beat"; sw.t = 0; } break; }
      if (sw.phase === "beat") { P.lift = .2; P.crouch = .6; P.twist = Math.min(P.twist, -.9); // the blade drawn back low, the body wound against the turn
        if (!sw.k2) { sw.k2 = true; spinTurn(P, S.anim.spin); } // the turn begins with the beat: the blade comes round as the first circle lands
        if (!sw.h1 && t >= L.beat) { sw.h1 = true; P.spin = 1; P.trail = 1; P.roar = 1; if (d2(p.x, p.y, x, y) <= L.r1 * L.r1) hurt(e, w, L.d1); }
        if (!sw.h3 && t >= L.beat + L.gap2 - S.anim.spin * .6) { sw.h3 = true; spinTurn(P, S.anim.spin); }
        if (!sw.h2 && t >= L.beat + L.gap2) { sw.h2 = true; P.spin = 1; P.trail = 1; P.roar = 1; if (d2(p.x, p.y, x, y) <= L.r2 * L.r2) hurt(e, w, L.d2); }
        if (t >= L.beat + L.gap2 + L.recover) sw.phase = "done"; } break; }
    case "beams": { const B = S.beams;
      if (sw.phase === "windup") { face(sw, x, y, p); P.lift = .8; P.twist = -Math.min(1, t / B.windup); sw.ax = p.x; sw.ay = p.y; if (t >= B.windup) { // thrown at where she stands now: no homing
        const n = Math.min(S.caps.beams, B.count[0] + Math.floor(rand(F, 23) * (B.count[1] - B.count[0] + 1))), a0 = Math.atan2(p.y - y, p.x - x), back = rand(F, 24) < B.back; let k = 0;
        for (const q of sw.beams) { if (k >= n) break; if (q.on) continue; const a = a0 + (k - (n - 1) / 2) * B.spread; Object.assign(q, { on: true, x, y, dx: Math.cos(a), dy: Math.sin(a), t: 0, back, hang: 0, ret: false, hit: false, v: B.speed, out: B.out, k: B.damage, kind: "" }); k++; }
        sw.phase = "recover"; sw.t = 0; strike(P, false); } break; }
      if (t >= B.recover) sw.phase = "done"; break; }
    case "clap": { const Cl = S.clap;
      if (sw.phase === "windup") { P.lift = .5; P.crouch = .6; P.twist = -.5; if (t >= Cl.windup) { const A = sw.rings[0]; Object.assign(A, { on: true, r: .6, x, y, dir: 1, hit: false }); sw.clap = rand(F, 25) < Cl.chance; sw.launchedB = Cl.after;
        // the second ring's pace, so the two meet where she stands now (between `near` and the first's reach): they clap on her
        const dist = Math.max(Cl.near, Math.min(Cl.reach - 1, Math.sqrt(d2(p.x, p.y, x, y)))), tA = (Cl.reach - .6) / Cl.speedA, tau = (Cl.reach - dist) / Cl.speedA; sw.vB = sw.clap ? Math.max(.5, (dist - .6) / Math.max(.2, tA + tau - Cl.after)) : Cl.speedB;
        sw.phase = "recover"; sw.t = 0; strike(P, false); } break; }
      if (t >= Cl.recover) sw.phase = "done"; break; }
    case "blades": { const Bl = S.blades;
      if (sw.phase === "windup") { P.lift = 1; if (t >= Bl.windup) { const n = Math.min(S.caps.blades, Bl.count[0] + Math.floor(rand(F, 26) * (Bl.count[1] - Bl.count[0] + 1))); let k = 0;
        for (const q of sw.blades) { if (k >= n) break; if (q.on) continue; const a = k / n * Math.PI * 2; Object.assign(q, { on: true, x: x + Math.cos(a) * Bl.ring, y: y + Math.sin(a) * Bl.ring, life: Bl.life, act: Bl.act[0] + rand(F, 27) * (Bl.act[1] - Bl.act[0]), mode: "", t: 0, hit: false, stuck: 0, a }); k++; }
        sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Bl.recover) sw.phase = "done"; break; }
    case "cross": { const X = S.cross;
      if (sw.phase === "windup") { P.lift = .7; if (t >= X.windup) { sw.ax = p.x; sw.ay = p.y; sw.a = rand(F, 28) * Math.PI; sw.phase = "tele"; sw.t = 0; } break; }
      if (sw.phase === "tele") { P.lift = .9 + .1 * Math.min(1, t / X.telegraph); P.twist = -Math.min(1, t / X.telegraph) * .8; if (t >= X.telegraph) { const L = X.length / 2, r = X.width / 2 + .3, ux = Math.cos(sw.a), uy = Math.sin(sw.a);
        if (segD2(p.x, p.y, sw.ax - ux * L, sw.ay - uy * L, sw.ax + ux * L, sw.ay + uy * L) <= r * r || segD2(p.x, p.y, sw.ax + uy * L, sw.ay - ux * L, sw.ax - uy * L, sw.ay + ux * L) <= r * r) hurt(e, w, X.damage);
        strike(P, true); sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= X.recover) sw.phase = "done"; break; }
    case "sunder": { const U = S.sunder;
      if (sw.phase === "windup") { P.lift = .8; if (t >= U.windup) { const n = U.lines[0] + Math.floor(rand(F, 29) * (U.lines[1] - U.lines[0] + 1)), a0 = Math.atan2(p.y - y, p.x - x); sw.ln = Math.min(4, n); for (let i = 0; i < sw.ln; i++) sw.lines[i] = a0 + i * Math.PI * 2 / sw.ln; sw.bx = x; sw.by = y; sw.phase = "tele"; sw.t = 0; } break; }
      if (sw.phase === "tele") { P.lift = 1; if (t >= U.telegraph) { const r = U.width / 2 + .3; let hit = false; for (let i = 0; i < sw.ln; i++) { const ux = Math.cos(sw.lines[i]), uy = Math.sin(sw.lines[i]); if (segD2(p.x, p.y, sw.bx + ux * U.inner, sw.by + uy * U.inner, sw.bx + ux * U.reach, sw.by + uy * U.reach) <= r * r) hit = true; }
        if (hit) hurt(e, w, U.damage); sw.ln = 0; strike(P, true); sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= U.recover) sw.phase = "done"; break; }
    case "feint": { const Fe = S.feint;
      if (sw.phase === "windup") { face(sw, x, y, p); P.lift = 1; P.lean = -.4 * P.dir; if (t >= Fe.stop) { sw.ax = p.x; sw.ay = p.y; sw.phase = "thrust"; sw.t = 0; } break; } // the overhead shown, then stopped short
      if (sw.phase === "thrust") { P.lift = .1; P.lean = .9 * P.dir; P.step = Math.max(P.step, Math.min(1, t / Fe.thrust)); P.twist = -.3; if (t >= Fe.thrust) { const dx = sw.ax - x, dy = sw.ay - y, m = Math.sqrt(dx * dx + dy * dy) || 1, r = Fe.width / 2 + .3; if (segD2(p.x, p.y, x, y, x + dx / m * Fe.len, y + dy / m * Fe.len) <= r * r) hurt(e, w, Fe.damage); strike(P, true); P.lift = -.1; sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Fe.recover) sw.phase = "done"; break; }
    case "stance": { const St = S.stance;
      if (sw.phase === "windup") { sw.hpAt = Number(e.hp) || 0; sw.phase = "hold"; sw.t = 0; }
      if (sw.phase === "hold") { P.crouch = 1; P.lift = -.4; if ((Number(e.hp) || 0) < sw.hpAt) { sw.phase = "tell"; sw.t = 0; } else if (t >= St.hold) { sw.phase = "recover"; sw.t = 0; } break; } // struck in its guard: it answers
      if (sw.phase === "tell") { P.lift = .3; P.crouch = .8; if (!sw.k2) { sw.k2 = true; spinTurn(P, S.anim.counter); } if (t >= St.tell) { if (d2(p.x, p.y, x, y) <= St.r * St.r) hurt(e, w, St.damage); P.spin = 1; P.trail = 1; P.roar = 1; sw.phase = "counter"; sw.t = 0; } break; }
      if (sw.phase === "counter" && t >= St.counterRecover) sw.phase = "done";
      if (sw.phase === "recover" && t >= St.recover) sw.phase = "done"; break; }
    case "whirl": { const Wh = S.whirl;
      if (sw.phase === "windup") { P.crouch = .8; if (t >= Wh.windup) { const dx = p.x - x, dy = p.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1; sw.ax = p.x + dx / m * Wh.behind; sw.ay = p.y + dy / m * Wh.behind; sw.phase = "dash"; sw.t = 0; } break; }
      if (sw.phase === "dash") { P.lean = P.dir; P.crouch = .4; if (!sw.k2) { sw.k2 = true; spinTurn(P, S.anim.whirl); } const arrived = stepTo(e, w, sw.ax, sw.ay, Wh.speed * dt); if (arrived || t >= Wh.dash) { face(sw, cxOf(e), cyOf(e), p); sw.a = Math.atan2(p.y - cyOf(e), p.x - cxOf(e)); sw.phase = "tell"; sw.t = 0; } break; }
      if (sw.phase === "tell") { P.lift = .5; P.twist = -Math.min(1, t / Wh.tell); if (t >= Wh.tell) { const cx = cxOf(e), cy = cyOf(e), dx = p.x - cx, dy = p.y - cy; let da = Math.atan2(dy, dx) - sw.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        if (dx * dx + dy * dy <= Wh.r * Wh.r && Math.abs(da) <= Wh.arc / 2) hurt(e, w, Wh.damage); strike(P, false); sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Wh.recover) sw.phase = "done"; break; }
    case "plant": { const Pl = S.plant;
      if (sw.phase === "windup") { P.lift = 1; P.crouch = -.15 * Math.min(1, t / Pl.windup); if (t >= Pl.windup) { if (d2(p.x, p.y, x, y) <= Pl.ring * Pl.ring) hurt(e, w, Pl.ringDamage); P.roar = 1; P.step = 1; Object.assign(sw.waves, { on: true, x, r: 0, hit: false }); P.crouch = 1; P.lift = -1; sw.phase = "recover"; sw.t = 0; } break; }
      P.crouch = 1; P.lift = -1; if (t >= Pl.recover) sw.phase = "done"; break; }
    case "fold": { const Fo = S.fold;
      if (sw.phase === "windup") { P.lift = .8; P.twist = -Math.min(1, t / Fo.windup); if (t >= Fo.windup) { fold?.(F, p); strike(P, false); sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Fo.wait) sw.phase = "done"; break; }
    // ---------------------------------------------------------------------------------------------- life II's own
    case "echo": { const E = S.echo;
      if (sw.phase === "windup") { face(sw, x, y, p); P.lift = .7; P.lean = -.3 * P.dir; P.twist = -Math.min(1, t / E.windup); sw.a = Math.atan2(p.y - y, p.x - x);
        if (t >= E.windup) { if (cone(p.x, p.y, x, y, sw.a, E.r, E.arc)) hurt(e, w, E.damage); strike(P, false); ghostSlash(sw, x, y, sw.a, E.aim, E.delay, E.ghostDamage, E.r, E.arc, E.reach); sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= E.recover) sw.phase = "done"; break; }
    case "float": { const Fl = S.float;
      if (sw.phase === "windup") { P.hover = Math.max(P.hover, Math.min(1, t / Fl.windup)); P.crouch = .4 * (1 - t / Fl.windup); if (t >= Fl.windup) { sw.phase = "air"; sw.t = 0; sw.n = 0; sw.a = Math.atan2(y - p.y, x - p.x); } break; }
      if (sw.phase === "air") { P.hover = 1; sw.a += Fl.orbit * dt; stepTo(e, w, p.x + Math.cos(sw.a) * Fl.radius, p.y + Math.sin(sw.a) * Fl.radius, Fl.glide * dt); const cx = cxOf(e), cy = cyOf(e); face(sw, cx, cy, p);
        if (sw.n < Fl.shots && t >= Fl.first + sw.n * Fl.every) { sw.n++; const A = aimAt(F, p, Fl.lead); ghostDash(sw, cx, cy, A.x, A.y, Fl); P.swing = 1; P.trail = 1; P.twist = 1; }
        if (t >= Fl.time) { sw.phase = "land"; sw.t = 0; } break; }
      if (sw.phase === "land") { P.hover = Math.max(0, 1 - t / Fl.land); if (t >= Fl.land) { P.crouch = .6; sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Fl.recover) sw.phase = "done"; break; }
    case "great": { const G = S.great, kind = sw.cnt % 2 === 0 ? "v" : "h";
      if (sw.phase === "windup") { face(sw, x, y, p); P.lift = 1; P.great = Math.min(1, t / G.grow); if (t >= G.windup) { sw.cnt = 0; sw.n = G.slashes[0] + Math.floor(rand(F, 30) * (G.slashes[1] - G.slashes[0] + 1)); const A = aimAt(F, p, G.lead); sw.ax = A.x; sw.ay = A.y; sw.phase = "tele"; sw.t = 0; } break; }
      if (sw.phase === "tele") { P.great = 1; face(sw, x, y, p); P.lift = kind === "v" ? 1 : .35; P.twist = -Math.min(1, t / G.tele); if (t >= G.tele) { const dx = sw.ax - x, dy = sw.ay - y, m = Math.sqrt(dx * dx + dy * dy) || 1;
          if (kind === "v") arcOut(sw, "v", x, y, dx / m, dy / m, G.vSpeed, G.vReach, G.vWidth, 0, G.damage); else arcOut(sw, "h", x, y, dx / m, dy / m, G.hSpeed, G.hReach, G.hWidth, G.hSpan, G.damage);
          strike(P, true); P.lift = kind === "v" ? -.6 : .1; sw.cnt++; sw.phase = sw.cnt >= sw.n ? "recover" : "between"; sw.t = 0; } break; }
      if (sw.phase === "between") { P.great = 1; if (t >= G.each - G.tele) { const A = aimAt(F, p, G.lead); sw.ax = A.x; sw.ay = A.y; sw.phase = "tele"; sw.t = 0; } break; } // each slash aimed where her roll is taking her
      P.great = Math.max(0, 1 - t / G.recover); if (t >= G.recover) sw.phase = "done"; break; }
    // ---------------------------------------------------------------------------------------------- life III's own
    case "dive": { const D = S.dive;
      if (sw.phase === "windup") { face(sw, x, y, p); P.fours = Math.min(1, t / (D.windup * .6)); P.crouch = 1; P.lift = -.3; if (t >= D.windup) { const dx = p.x - x, dy = p.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1; sw.ax = p.x + dx / m * D.past; sw.ay = p.y + dy / m * D.past; sw.bx = x; sw.by = y;
          sw.cnt = D.beams[0] + Math.floor(rand(F, 31) * (D.beams[1] - D.beams[0] + 1)); sw.n = 0; P.cork = 0; sw.phase = "dive"; sw.t = 0; } break; }
      if (sw.phase === "dive") { P.fours = 0; P.cork = Math.min(.999, t / D.dash); P.trail = 1; const arrived = stepTo(e, w, sw.ax, sw.ay, D.speed * dt), cx = cxOf(e), cy = cyOf(e);
        if (!sw.k && d2(p.x, p.y, cx, cy) <= D.touch * D.touch) { sw.k = true; hurt(e, w, D.swordDamage); } // the blade's touch as it passes
        if (sw.n < sw.cnt && t >= (sw.n + .5) * D.dash / sw.cnt) { sw.n++; throwBeam(sw, cx, cy, p.x, p.y, D.beamSpeed, D.beamOut, D.beamDamage, ""); } // its blade-beams thrown at her as it turns
        if (arrived || t >= D.dash) { P.cork = -1; P.crouch = .8; face(sw, cx, cy, p); sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= D.recover) sw.phase = "done"; break; }
    case "burst": { const Bu = S.burst;
      if (sw.phase === "windup") { face(sw, x, y, p); P.crouch = .7; P.twist = -Math.min(1, t / Bu.windup); if (t >= Bu.windup) { sw.bx = x; sw.by = y; const dx = p.x - x, dy = p.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1, go = Math.max(0, Math.min(Bu.len, m - Bu.stop)); sw.ax = x + dx / m * go; sw.ay = y + dy / m * go; sw.phase = "dash"; sw.t = 0; } break; }
      if (sw.phase === "dash") { P.lean = P.dir; P.crouch = .3; const arrived = stepTo(e, w, sw.ax, sw.ay, Bu.speed * dt); if (arrived || t >= Bu.dash) { const cx = cxOf(e), cy = cyOf(e), a = Math.atan2(p.y - cy, p.x - cx);
          if (cone(p.x, p.y, cx, cy, a, Bu.r, Bu.arc)) hurt(e, w, Bu.damage); strike(P, true); ghostSlash(sw, sw.bx, sw.by, a, Bu.aim, Bu.delay, Bu.ghostDamage, Bu.r, Bu.arc, Bu.reach); sw.phase = "recover"; sw.t = 0; } break; } // its after-image runs the same path
      if (t >= Bu.recover) sw.phase = "done"; break; }
    case "palm": { const Pa = S.palm;
      if (sw.phase === "windup") { face(sw, x, y, p); P.crouch = .8 * Math.min(1, t / Pa.windup); if (t >= Pa.windup) { sw.phase = "leap"; sw.t = 0; } break; }
      if (sw.phase === "leap") { P.air = Math.min(1, t / Pa.leap); P.lift = 1; if (t >= Pa.leap) { const A = aimAt(F, p, Pa.lead), dx = A.x - x, dy = A.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1; arcOut(sw, "v", x, y, dx / m, dy / m, Pa.slashSpeed, Pa.slashReach, S.great.vWidth, 0, Pa.slashDamage); strike(P, false); P.lift = -.5;
          const B2 = aimAt(F, p, Pa.lead); sw.ax = B2.x; sw.ay = B2.y; sw.phase = "tele"; sw.t = 0; } break; }
      if (sw.phase === "tele") { P.air = 1; P.palm = Math.min(1, t / Pa.tele); face(sw, x, y, p); if (t >= Pa.tele) { const dx = sw.ax - x, dy = sw.ay - y, m = Math.sqrt(dx * dx + dy * dy) || 1, r = Pa.width / 2 + .3;
          if (segD2(p.x, p.y, x, y, x + dx / m * Pa.len, y + dy / m * Pa.len) <= r * r) hurt(e, w, Pa.damage); arcOut(sw, "ray", x, y, dx / m, dy / m, 0, Pa.len, Pa.width, 0, 0, Pa.flash); sw.phase = "fall"; sw.t = 0; } break; }
      if (sw.phase === "fall") { P.palm = 1; P.air = Math.max(0, 1 - t / Pa.fall); if (t >= Pa.fall) { P.crouch = .6; sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Pa.recover) sw.phase = "done"; break; }
    case "throw": { const Th = S.throw;
      if (sw.phase === "windup") { face(sw, x, y, p); P.off = Math.min(1, t / (Th.windup * .6)); P.twist = -Math.min(1, t / Th.windup); if (t >= Th.windup) { const A = aimAt(F, p, Th.lead); throwBeam(sw, x, y, A.x, A.y, Th.speed, Th.reach / Th.speed, Th.damage, "sword"); P.off = 0; P.offSwing = 1; P.twist = 1; P.step = 1; sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Th.recover) sw.phase = "done"; break; }
    case "dual": { const Du = S.dual;
      if (sw.phase === "windup") { face(sw, x, y, p); P.off = Math.min(1, t / Du.windup); P.lift = .6; if (t >= Du.windup) { sw.n = 0; sw.a = Math.atan2(p.y - y, p.x - x); sw.phase = "cuts"; sw.t = 0; } break; }
      if (sw.phase === "cuts") { P.off = 1; face(sw, x, y, p); sw.a = Math.atan2(p.y - y, p.x - x); if (t >= Du.each) { sw.t = 0; const dx = p.x - x, dy = p.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1; stepTo(e, w, x + dx / m * Math.min(Du.step, Math.max(0, m - 1)), y + dy / m * Math.min(Du.step, Math.max(0, m - 1)), Du.step + 1e-6);
          const cx = cxOf(e), cy = cyOf(e); if (cone(p.x, p.y, cx, cy, Math.atan2(p.y - cy, p.x - cx), Du.r, Du.arc)) hurt(e, w, Du.damage); if (sw.n % 2 === 0) strike(P, false); else { P.offSwing = 1; P.twist = -1; P.step = 1; } sw.n++; if (sw.n >= Du.cuts) { sw.phase = "recover"; sw.t = 0; } } break; }
      P.off = Math.max(P.off, 1 - t / Du.recover); if (t >= Du.recover) sw.phase = "done"; break; }
    case "streak": { const Sk = S.streak;
      if (sw.phase === "windup") { face(sw, x, y, p); P.great = Math.min(1, t / Sk.windup); P.lift = .9; P.twist = -Math.min(1, t / Sk.windup); if (t >= Sk.windup) { const A = aimAt(F, p, Sk.lead), dx = A.x - x, dy = A.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m * P.dir, ny = dx / m * P.dir, h = Sk.len / 2, q = slot(sw.streaks);
          if (q) { q.on = true; q.ax = A.x - nx * h; q.ay = A.y - ny * h; q.bx = A.x + nx * h; q.by = A.y + ny * h; q.t = 0; q.k = Sk.damage; q.hit = false; } // the cut's path across where she will be: from a to b
          strike(P, true); sw.phase = "recover"; sw.t = 0; } break; }
      P.great = Math.max(0, 1 - t / Sk.recover); if (t >= Sk.recover) sw.phase = "done"; break; }
    // ---------------------------------------------------------------------------------------------- its legs
    case "knee": { const Kn = S.knee;
      if (sw.phase === "windup") { face(sw, x, y, p); sw.a = Math.atan2(p.y - y, p.x - x); P.crouch = .5 * Math.min(1, t / Kn.windup); P.lean = -.3 * P.dir; P.knee = .25 * Math.min(1, t / Kn.windup); P.lift = .3;
        if (t >= Kn.windup) { if (cone(p.x, p.y, x, y, sw.a, Kn.r, Kn.arc)) hurt(e, w, Kn.damage); P.knee = 1; P.lean = .5 * P.dir; P.crouch = 0; P.step = 1; P.roar = 1; sw.phase = "recover"; sw.t = 0; } break; }
      P.knee = Math.max(P.knee, 1 - t / (Kn.recover * .7)); if (t >= Kn.recover) sw.phase = "done"; break; }
    case "flyknee": { const Fk = S.flyknee;
      if (sw.phase === "windup") { face(sw, x, y, p); P.crouch = .7 * Math.min(1, t / Fk.windup); P.lean = -.2 * P.dir; if (t >= Fk.windup) { const dx = p.x - x, dy = p.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1, go = Math.min(Fk.len, m + Fk.past); sw.ax = x + dx / m * go; sw.ay = y + dy / m * go; sw.phase = "dash"; sw.t = 0; } break; }
      if (sw.phase === "dash") { P.knee = 1; P.air = Math.max(P.air, .45); P.lean = .7 * P.dir; P.crouch = 0; P.trail = 1; const arrived = stepTo(e, w, sw.ax, sw.ay, Fk.speed * dt);
        if (!sw.k && d2(p.x, p.y, cxOf(e), cyOf(e)) <= Fk.touch * Fk.touch) { sw.k = true; hurt(e, w, Fk.damage); P.roar = 1; } if (arrived || t >= Fk.dash) { face(sw, cxOf(e), cyOf(e), p); sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Fk.recover) sw.phase = "done"; break; }
    case "kneedrop": { const Kd = S.kneedrop;
      if (sw.phase === "windup") { face(sw, x, y, p); P.crouch = Math.min(1, t / Kd.windup); P.lean = -.15 * P.dir; if (t >= Kd.windup) { const A = aimAt(F, p, Kd.lead + Kd.rise); sw.ax = A.x; sw.ay = A.y; sw.bx = x; sw.by = y; sw.phase = "rise"; sw.t = 0;
        const V = Kd.variants; sw.kv = rand(F, 31) * (V.rubble + V.blast) < V.rubble ? "rubble" : "blast"; sw.a = rand(F, 32) * Math.PI * 2; } break; } // its landing, and how it lands, chosen as it springs
      if (sw.phase === "rise") { const k = Math.min(1, t / Kd.rise); P.air = 1.6 * Math.sin(k * Math.PI / 2); P.knee = .6 * k; P.crouch = 0; stepTo(e, w, sw.bx + (sw.ax - sw.bx) * k, sw.by + (sw.ay - sw.by) * k, 99); if (t >= Kd.rise) { sw.phase = "tele"; sw.t = 0; } break; }
      if (sw.phase === "tele") { P.air = 1.6; P.knee = 1; P.lean = .3 * P.dir; if (t >= Kd.tele) { sw.phase = "drop"; sw.t = 0; } break; }
      if (sw.phase === "drop") { const k = Math.min(1, t / Kd.drop); P.air = 1.6 * (1 - k * k); P.knee = 1; P.lean = .45 * P.dir; P.slam = k * .6; if (t >= Kd.drop) { const R = sw.kv === "rubble" ? Kd.r * Kd.rubble.localR : Kd.r; if (d2(p.x, p.y, cxOf(e), cyOf(e)) <= R * R) hurt(e, w, Kd.damage);
          if (sw.kv === "rubble") { const Rb = Kd.rubble; let n = 0; for (const q of sw.rubble) { if (n >= Rb.count) break; if (q.on) continue; q.on = true; q.x0 = q.x = cxOf(e); q.y0 = q.y = cyOf(e); q.a = rubbleAngle(sw.a, n, Rb.count); q.d = 0; q.hit = false; q.k = Rb.damage; n++; } }
          P.air = 0; P.crouch = 1; P.knee = 0; P.slam = 1; P.roar = 1; P.lean = .5 * P.dir; sw.phase = "recover"; sw.t = 0; } break; }
      P.slam = t < Kd.hold ? 1 : Math.max(0, 1 - (t - Kd.hold) / (Kd.recover - Kd.hold)); P.crouch = P.slam; P.lean = .5 * P.dir * P.slam; if (t >= Kd.recover) { P.slam = 0; sw.phase = "done"; } break; } // held a beat on its knee, then rising
    case "roundhouse": { const Rh = S.roundhouse;
      if (sw.phase === "windup") { face(sw, x, y, p); sw.a = Math.atan2(p.y - y, p.x - x); P.twist = -Math.min(1, t / Rh.windup); P.knee = .5 * Math.min(1, t / Rh.windup); P.crouch = .3;
        if (t >= Rh.windup) { spinTurn(P, Rh.spin); sw.phase = "kick"; sw.t = 0; } break; }
      if (sw.phase === "kick") { const k = Math.min(1, t / Rh.spin); P.kick = Math.sin(Math.PI * Math.min(1, k * 1.15)); P.knee = 0; P.lean = -.25 * P.dir; P.crouch = .15;
        if (!sw.h1 && k >= Rh.at) { sw.h1 = true; if (cone(p.x, p.y, x, y, sw.a, Rh.r, Rh.arc)) hurt(e, w, Rh.damage); P.roar = 1; } if (t >= Rh.spin) { sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Rh.recover) sw.phase = "done"; break; }
    case "flyhouse": { const Fh = S.flyhouse;
      if (sw.phase === "windup") { face(sw, x, y, p); P.crouch = .7 * Math.min(1, t / Fh.windup); P.twist = -Math.min(1, t / Fh.windup); if (t >= Fh.windup) { const dx = p.x - x, dy = p.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1, go = Math.max(0, Math.min(Fh.len, m - Fh.stop)); sw.ax = x + dx / m * go; sw.ay = y + dy / m * go; spinTurn(P, Fh.spin); sw.phase = "dash"; sw.t = 0; } break; }
      if (sw.phase === "dash") { const k = Math.min(1, t / Fh.dash); P.air = .8 * Math.sin(Math.PI * k); P.kick = Math.sin(Math.PI * Math.min(1, k * 1.1)); P.crouch = 0; P.trail = 1; const arrived = stepTo(e, w, sw.ax, sw.ay, Fh.speed * dt);
        if ((arrived && t >= Fh.dash * .6) || t >= Fh.dash) { if (d2(p.x, p.y, cxOf(e), cyOf(e)) <= Fh.r * Fh.r) hurt(e, w, Fh.damage); P.roar = 1; face(sw, cxOf(e), cyOf(e), p); sw.phase = "recover"; sw.t = 0; } break; }
      if (t >= Fh.recover) sw.phase = "done"; break; }
    default: sw.phase = "done";
  }
}

// What it set loose: the beams, the rings and their burst, the after-images, the waves along the rules.
function poolsTick(e, w, sw, p, dt, rule) {
  const B = S.beams, x = cxOf(e), y = cyOf(e);
  for (const q of sw.beams) { if (!q.on) continue; q.t += dt;
    if (!q.ret && q.t <= (q.out || B.out)) { const v = q.v || B.speed; q.x += q.dx * v * dt; q.y += q.dy * v * dt; }
    else if (!q.ret) { if (!q.back) { q.on = false; continue; } q.hang += dt; if (q.hang >= B.hang) { q.ret = true; q.hit = false; } }
    else { const dx = x - q.x, dy = y - q.y, m = Math.sqrt(dx * dx + dy * dy); if (m < .6) { q.on = false; continue; } q.x += dx / m * B.backSpeed * dt; q.y += dy / m * B.backSpeed * dt; }
    const r = B.width / 2 + .3; if (!q.hit && !(q.hang > 0 && !q.ret) && d2(p.x, p.y, q.x, q.y) <= r * r) { q.hit = true; hurt(e, w, q.k || B.damage); } }
  const Cl = S.clap, A = sw.rings[0], Bq = sw.rings[1];
  if (A.on && sw.launchedB > 0 && (sw.launchedB -= dt) <= 0) Object.assign(Bq, { on: true, r: .6, x: A.x, y: A.y, dir: 1, hit: false });
  for (let i = 0; i < 2; i++) { const q = sw.rings[i]; if (!q.on) continue; q.r += q.dir * (i ? Number(sw.vB) || Cl.speedB : Cl.speedA) * dt;
    if (i === 0 && q.dir > 0 && q.r >= Cl.reach && sw.clap) { q.dir = -1; q.hit = false; }
    if (q.r > Cl.far || q.r < .3) { q.on = false; continue; }
    const dd = Math.sqrt(d2(p.x, p.y, q.x, q.y)); if (!q.hit && Math.abs(dd - q.r) <= Cl.width / 2) { q.hit = true; hurt(e, w, Cl.damage, true); } }
  if (A.on && Bq.on && A.dir < 0 && Math.abs(A.r - Bq.r) <= Cl.meet) { const r = (A.r + Bq.r) / 2; Object.assign(sw.burst, { on: true, r, x: A.x, y: A.y, left: Cl.burstLife, hit: false }); A.on = false; Bq.on = false; // the clap
    const dd = Math.sqrt(d2(p.x, p.y, sw.burst.x, sw.burst.y)); if (Math.abs(dd - r) <= Cl.burst) { sw.burst.hit = true; hurt(e, w, Cl.burstDamage); } }
  if (sw.burst.on && (sw.burst.left -= dt) <= 0) sw.burst.on = false;
  const Bl = S.blades;
  for (const q of sw.blades) { if (!q.on) continue; if ((q.life -= dt) <= 0) { q.on = false; continue; }
    if (q.stuck > 0) { q.stuck -= dt; continue; }
    if (!q.mode) { q.a += dt * 2; const dx = p.x - q.x, dy = p.y - q.y, m = Math.sqrt(dx * dx + dy * dy) || 1; if (m > Bl.near) { const s = Math.min(m - Bl.near, Bl.speed * dt); const nx = q.x + dx / m * s, ny = q.y + dy / m * s; q.x = nx; q.y = ny; }
      if ((q.act -= dt) <= 0) { const k = (Math.floor(q.life * 7) + Math.floor(q.x * 3) + Math.floor(q.y * 5)) % 3; q.mode = k === 0 ? "spin" : k === 1 ? "thrust" : "chop"; q.t = 0; q.hit = false; q.ax = p.x; q.ay = p.y; } continue; }
    q.t += dt; const M = Bl[q.mode];
    if (q.t < M.tele) continue;
    if (!q.hit) { q.hit = true;
      if (q.mode === "spin") { if (d2(p.x, p.y, q.x, q.y) <= M.r * M.r) hurt(e, w, M.damage); }
      else { const dx = q.ax - q.x, dy = q.ay - q.y, m = Math.sqrt(dx * dx + dy * dy) || 1, r = M.width / 2 + .3, ex = q.x + dx / m * M.len, ey = q.y + dy / m * M.len;
        if (segD2(p.x, p.y, q.x, q.y, ex, ey) <= r * r) hurt(e, w, M.damage); if (q.mode === "thrust") { q.x = ex; q.y = ey; q.stuck = M.stuck; } } }
    q.mode = ""; q.act = Bl.act[0] + ((Math.floor(q.life * 13) % 7) / 7) * (Bl.act[1] - Bl.act[0]) + Bl.rest; }
  // the after-images: a slash glides from where the body was to just short of where she went, then cuts; a blade flies its line
  for (const q of sw.ghosts) { if (!q.on) continue; q.t += dt;
    if (q.kind === "slash") {
      if (!q.locked) { if (q.t >= q.aimAt) { q.locked = true; q.ax = p.x; q.ay = p.y; const dx = q.ax - q.fx, dy = q.ay - q.fy, m = Math.sqrt(dx * dx + dy * dy) || 1, go = Math.max(0, m - q.reach); q.tx = q.fx + dx / m * go; q.ty = q.fy + dy / m * go; q.a = Math.atan2(dy, dx); q.dir = dx >= 0 ? 1 : -1; } }
      else if (q.t < q.hitAt) { const k = Math.min(1, (q.t - q.aimAt) / Math.max(.01, q.hitAt - q.aimAt)), s = k * k * (3 - 2 * k); q.x = q.fx + (q.tx - q.fx) * s; q.y = q.fy + (q.ty - q.fy) * s; }
      if (!q.hit && q.t >= q.hitAt) { q.hit = true; q.x = q.tx; q.y = q.ty; if (cone(p.x, p.y, q.x, q.y, q.a, q.r, q.arc)) hurt(e, w, q.k); }
      if (q.t >= q.hitAt + S.ghost.fade) q.on = false; continue; }
    if (q.t < q.aimAt) continue; const prev = q.d; q.d = Math.min(q.len, q.d + q.speed * dt); const ux = Math.cos(q.a), uy = Math.sin(q.a), r = q.width / 2 + .3; q.x = q.fx + ux * q.d; q.y = q.fy + uy * q.d;
    if (!q.hit && segD2(p.x, p.y, q.fx + ux * prev, q.fy + uy * prev, q.x, q.y) <= r * r) { q.hit = true; hurt(e, w, q.k); }
    if (q.t >= q.hitAt + S.ghost.fade) q.on = false; }
  // the energy beams: the downward one's head runs out along its line; the level one, as wide as the floor, travels out; the ray fades
  for (const q of sw.arcs) { if (!q.on) continue;
    if (q.kind === "ray") { if ((q.life -= dt) <= 0) q.on = false; continue; }
    const prev = q.d; q.d += q.speed * dt; const ox = p.x - q.x, oy = p.y - q.y, along = ox * q.ux + oy * q.uy, perp = -ox * q.uy + oy * q.ux;
    if (!q.hit) { const half = q.width / 2 + .3; if (q.kind === "v" ? along >= prev - half && along <= q.d + half && along > -half && Math.abs(perp) <= half : along >= prev - half && along <= q.d + half && Math.abs(perp) <= q.span / 2) { q.hit = true; hurt(e, w, q.k); } }
    if (q.d >= q.reach) { if (q.kind === "v") { q.kind = "ray"; q.life = S.ghost.fade; q.d = q.reach; } else q.on = false; } } // the downward beam stays drawn a moment, end to end
  // the knee drop's rubble: stones flying out along their lines, each striking once
  { const Rb = S.kneedrop.rubble, rr2 = Rb.r * Rb.r; for (const q of sw.rubble) { if (!q.on) continue; const prev = q.d; q.d = Math.min(Rb.reach, q.d + Rb.speed * dt); const ux = Math.cos(q.a), uy = Math.sin(q.a); q.x = q.x0 + ux * q.d; q.y = q.y0 + uy * q.d;
    if (!q.hit && segD2(p.x, p.y, q.x0 + ux * prev, q.y0 + uy * prev, q.x, q.y) <= rr2) { q.hit = true; hurt(e, w, q.k, true); } if (q.d >= Rb.reach) q.on = false; } }
  // the streaks: bursting from the end of the cut back to its start (the newest of it first)
  const Sk = S.streak, rr = Sk.r * Sk.r;
  for (const q of sw.streaks) { if (!q.on) continue; const t0 = q.t; q.t += dt;
    for (let i = 0; i < Sk.bursts; i++) { const at = streakBurstAt(i); if (at > t0 && at <= q.t && !q.hit) { streakPoint(q, i, SP); if (d2(p.x, p.y, SP.x, SP.y) <= rr) { q.hit = true; hurt(e, w, q.k); } } }
    if (q.t >= streakBurstAt(Sk.bursts - 1) + Sk.linger) q.on = false; }
  const Ch = S.change, Wv = sw.wave; // the change's wave of light
  if (Wv && Wv.on) { Wv.r += Ch.speed * dt; if (Wv.r > Ch.reach) Wv.on = false; else if (!Wv.hit && Math.abs(Math.sqrt(d2(p.x, p.y, Wv.x, Wv.y)) - Wv.r) <= Ch.width / 2 + .3) { Wv.hit = true; hurt(e, w, Ch.damage, true); } }
  const Pl = S.plant, W = sw.waves;
  if (W.on) { W.r += Pl.speed * dt; if (W.r > Pl.reach) W.on = false; else if (!W.hit && rule?.(p.y, Pl.band) && Math.abs(Math.abs(p.x - W.x) - W.r) <= .5) { W.hit = true; hurt(e, w, Pl.damage, true); } }
}
// How many of its pools are in use (tests: the caps).
export function swordLoose(sw) { let b = 0, k = 0, r = 0, g = 0, a = 0, st = 0; for (const q of sw.beams) if (q.on) b++; for (const q of sw.blades) if (q.on) k++; for (const q of sw.rings) if (q.on) r++;
  for (const q of sw.ghosts || []) if (q.on) g++; for (const q of sw.arcs || []) if (q.on) a++; for (const q of sw.streaks || []) if (q.on) st++; let rb = 0; for (const q of sw.rubble || []) if (q.on) rb++; return { beams: b, blades: k, rings: r, ghosts: g, arcs: a, streaks: st, rubble: rb }; }
// The knee drop's `i`th stone of `n`: its line out from the landing (spread round it from `a0`, a little uneven). Its drawing shows the
// lines from the rise on, so the stones' way is read before they fly.
export function rubbleAngle(a0, i, n) { return a0 + i * Math.PI * 2 / n + .32 * Math.sin(i * 2.3 + 1.1); }
