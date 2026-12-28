// The Kitefather (Tim, 2026-12-28: "finish the bosses and make all those echoes and all their stuff available once they're defeated";
// design catalogue M4): a mid-boss of the Shattered Coast, the Scattered Isles and the windy peaks. A squat stone anchor-creature, half
// lighthouse and half spider (a 2 x 2 tile body on four short legs, a lamp in its crown), that flies four razor-edged silk kites on
// glowing tethers. Cut the strings.
//
// Its moves (each marked on the ground a beat before it lands; the marks are its own pool, drawn by kite-render.ts):
//   kiteStrafe  Kite Strafe: one kite dives along a marked lane through her and past.
//   kiteSweep   Line Sweep: two kites take stations either side of her and cross, so their tethers sweep the marked arc. The big hit:
//               jump it, or dodge through.
//   kiteTangle  Tangle: the kites circle her on a closing ring (it follows her until a beat before it closes); still inside when it
//               closes, she is bound by the lines (struggle with dodge) for KITE.tangle.hold s.
//   kiteReel    Reel In: the anchor reels one kite home along its glowing tether, and a Wayfarer touching that tether is dragged with it.
//   kiteFlash   Lamp Flash: its lamp flares in a marked ring round it; caught, she is struck and dazzled (a white glare over the view).
//   Loose Kites a cut tether does not end its kite: it goes feral for KITE.feral.seconds (fast dives at her), then blows away.
// The twist: tethers are line targets. Her swings (game.ts primaryAttack, kiteSwing) and her shots (kiteTick) that cross a tether wear its
// own small pool down (KITE.tether.share of the anchor's health); at nothing it is cut. Cut all four and the anchor is grounded: it stands
// still, its lamp dark, and takes every blow x KITE.grounded.mult for KITE.grounded.seconds, then spins new lines and flies its kites again.
// A kite cut while others still fly is flown again KITE.feral.regrow s after it blows away.
//
// Bounded for the phone: every pool lives on the creature, allocated once (KITE_CAPS: four kite slots, six marks, six bursts); nothing
// is allocated per frame. Every choice is hashed from stable ids (its id, its move count): no Math.random. One actor (the anchor); the
// kites are slots of its own record, never creatures. A reload resumes no move (resetKiteRuntime): what each kite is (flying with its
// tether's pool, feral with its time, blown away with its regrowth) and the grounding stay; a kite mid-dive comes back hovering.
//
// THE ECHO, Tether (beast-passives.ts TETHER; the catalogue's "Tether" for Grapple or Pull tools, which the Wayfarer does not carry: it is
// her thrown tools instead): every tool shot she throws pays out a line from where it left her hand; when the shot ends the line hangs
// TETHER.seconds s, and each foe that crosses it takes TETHER.share of the shot's hit, once a line. A fixed pool of TETHER.lines lines.
//
// Pure: imports random.ts, croc-burrow.ts and beast-passives.ts (data) only, so the pack, the game, both views and the tests may import it. game.ts calls the hooks
// at the end, each one line (kiteFieldInto, tuneKite, kiteWorld, kiteSwing, kiteTick, kiteLandHit, kiteSlain).
//
// The pose contract the art reads (never timing): e.kiteFx.kites[i] { st "fly" | "feral" | "gone", x, y, z (height, tiles), hp, max,
// mode ("" | "strafe" | "sweep" | "tangle" | "reel" | "hover" | "dive"), fade (0..1 blown away), spin }, e.kiteLamp (0..1 its lamp's
// flare), e.kiteGrounded (s left grounded), e.kiteHeading { x, y }, e.kiteStep (tiles walked: the legs' gait), e.kiteFx.marks, .bursts.
import { hashSeed } from "./random.js?v=r1493-f8c00c5ceba1";
import { crocGround, LESSER_BEASTS } from "./croc-burrow.js?v=r1493-f8c00c5ceba1";
import { TETHER } from "./beast-passives.js?v=r1493-f8c00c5ceba1"; // the Echo's numbers (pure data)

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
  body: Object.freeze({ radius: 1, hit: .9, lamp: 1.7 }),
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
  text: Object.freeze({
    cut: "A tether parts: the kite tears loose and turns on you!",
    grounded: "Its last line cut, the Kitefather crashes to the ground, its lamp dark!",
    rerig: "The Kitefather spins new lines: its kites climb again.",
    bound: "The lines close round you. Struggle: dodge, again and again!",
  }),
});
export const KITE_ATTACKS = {
  kiteStrafe: { id: "kiteStrafe", name: "Kite Strafe", range: [1.5, 8], cooldown: 4.5, windup: .7, active: 1, recover: .4, damage: .8, tags: ["ranged", "dive"], text: "One kite tips and dives along the marked lane, through where you stand and past. Step out of the lane." },
  kiteSweep: { id: "kiteSweep", name: "Line Sweep", range: [1.5, 6.5], cooldown: 9, windup: .9, active: .7, recover: .5, damage: 1.35, tags: ["melee", "sweep"], text: "Two kites take stations either side of you and cross: their tethers sweep the marked arc. Jump the line, or dodge through it." },
  kiteTangle: { id: "kiteTangle", name: "Tangle", range: [0, 6], cooldown: 12, windup: 1, active: 1.5, recover: .5, damage: .35, tags: ["control", "grab"], text: "The kites circle you on a closing ring. Get out before it closes, or the lines bind you." },
  kiteReel: { id: "kiteReel", name: "Reel In", range: [1.5, 8], cooldown: 8, windup: .8, active: 1.4, recover: .4, damage: .5, tags: ["control", "pull"], text: "Its lamp lights one tether and it reels that kite home. Touching the line, you are dragged in with it. Keep off the glowing line." },
  kiteFlash: { id: "kiteFlash", name: "Lamp Flash", range: [0, 4.2], cooldown: 10, windup: .6, active: .25, recover: .4, damage: .4, tags: ["ranged", "light"], text: "Its lamp swells and flashes in the marked ring, dazzling whoever it catches. Get out of the ring, or dodge the flash." },
  kiteFeral: { id: "kiteFeral", name: "Loose Kite", range: [0, 99], cooldown: 99, windup: .9, active: .6, recover: 0, damage: .6, tags: ["ranged", "dive"], text: "A cut kite flies loose for a while, diving at you, then blows away." },
};
export const KITE_MOVES = ["kiteStrafe", "kiteSweep", "kiteTangle", "kiteReel", "kiteFlash"];
// how many kites a move needs in the air
const NEEDS = Object.freeze({ kiteStrafe: 1, kiteSweep: 2, kiteTangle: 2, kiteReel: 1, kiteFlash: 0 });

// Where it turns up (kiteSpawns): new ground of the Shattered Coast, the Scattered Isles and the peaks (`biomes`), at `perThousand` of
// those sections, from ring `ring` out. Laid last, after every other creature of the section (game.ts loadArea, beside the Hinge Pair's
// field), and never beside a lesser beast, the Foundry Bailiffs, a lemur troupe, the Hoopwarden, the Hitchcrown or the Hinge Pair, so
// no other spawn moves and no section another would claim changes hands. Firm, level, open ground only, its spot's 5 x 5 so, on a
// stretch of at least `room` tiles joined, `fromEdge` tiles in and `clearOf` tiles from every object and creature.
export const KITE_SPAWN = Object.freeze({ version: 1, key: "kitefather", perThousand: 140, ring: 6,
  biomes: Object.freeze(["coast", "isles", "mountains"]), fromEdge: 5, clearOf: 2.5, room: 110, pad: 2,
  // ground that is water by its name (the coast is full of shallows, pools and reef flats), never stood on
  wet: "water|ocean|shallow|mire|bog|pool|river|reef|tide|brine|surf|lagoon|marsh" });
const WET = new RegExp(KITE_SPAWN.wet, "i");
const NOT_BESIDE = Object.freeze(["hoopwarden", "hitchcrown", "hingePair", "lemur", "unfolder", "belfry", KITE_KIND]);

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const KITE_CAPS = Object.freeze({ kites: 4, marks: 6, bursts: 6 });
export const KITE_FX_VERSION = 1;
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshKite = (i) => ({ st: "fly", x: 0, y: 0, z: 0, hp: 0, max: 0, t: 0, mode: "", tx: 0, ty: 0, ax: 1, ay: 0, run: 0, hit: false, fade: 0, spin: 0, slot: i, seq: 0, placed: false });
export function kitePools(e) {
  const F = e.kiteFx;
  if (F && F.v === KITE_FX_VERSION && Array.isArray(F.kites) && F.kites.length === KITE_CAPS.kites && Array.isArray(F.marks) && F.marks.length === KITE_CAPS.marks && Array.isArray(F.bursts)) return F;
  e.kiteFx = {
    v: KITE_FX_VERSION, clock: 0, fight: 0, cuts: 0,
    kites: Array.from({ length: KITE_CAPS.kites }, (_, i) => freshKite(i)),
    // a mark on the ground: "lane" (from x, y along ax, ay `len` tiles, `w` either side), "ring" (`r` round x, y), "arc" (a sector round
    // x, y centred on `a`, `span` wide, out to `r`), "line" (kite `kite`'s tether, drawn from it); `warn` s until it lands, `t` its age
    marks: pool(KITE_CAPS.marks, () => ({ on: false, kind: "", x: 0, y: 0, ax: 1, ay: 0, len: 0, w: 0, r: 0, a: 0, span: 0, kite: -1, warn: 0, total: 0, t: 0, life: 0 })),
    // drawn only: 0 a cut (silk shreds), 1 the flash, 2 the crash of the grounding, 3 dust
    bursts: pool(KITE_CAPS.bursts, () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, life: 0 })),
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
export function kitePoseDefaults() { return { kiteLamp: 0, kiteGrounded: 0, kiteStep: 0 }; }
export function kiteHeading(e) { const h = e.kiteHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.kiteHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.kiteHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = kiteHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes and no mark stays. Each kite stays what it was (flying, its tether's pool;
// feral, its time; blown away, its regrowth), and so does the grounding; a kite in a move or a dive comes back to its orbit.
export function resetKiteRuntime(e) {
  if (!isKite(e)) return e;
  const F = kitePools(e); for (const q of F.marks) q.on = false; for (const q of F.bursts) q.on = false;
  for (const k of F.kites) { if (!["fly", "feral", "gone"].includes(k.st)) k.st = "fly"; k.mode = k.st === "feral" ? "hover" : ""; k.run = 0; k.hit = false; for (const f of ["x", "y", "z", "hp", "max", "t", "fade", "spin"]) if (!Number.isFinite(k[f])) k[f] = 0; }
  e.kiteLamp = 0; e.kiteGrounded = Number.isFinite(e.kiteGrounded) ? Math.max(0, e.kiteGrounded) : 0; e.untargetable = false;
  return e;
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
  if (s.attack === "kiteTangle" && s.data?.bound) w0.release?.(e);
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
};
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
  tickPools(F, dt);
  if (e.dead) { if (s.attack) endMove(e, s, 0); clearMarks(e); for (const k of F.kites) if (k.st !== "gone") { k.st = "gone"; k.t = 1e9; k.fade = 0; k.mode = ""; } tickKites(e, s, w, F, dt); return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // an anchor of stone is never staggered: its grounding is its stagger
  s.cd = s.cd || {}; for (const id in s.cd) if (s.cd[id] > 0) s.cd[id] = Math.max(0, s.cd[id] - dt);
  s.gap = Math.max(0, (Number(s.gap) || 0) - dt);
  const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy);
  if (e.farBelow) { e.aggro = false; if (s.attack) endMove(e, s, .6); }
  else if (!e.aggro && p.hp > 0 && d <= KITE.sight) e.aggro = true;
  // grounded: every line cut. It stands, its lamp dark, until it spins new ones
  if (e.kiteGrounded > 0) { e.kiteGrounded = Math.max(0, e.kiteGrounded - dt); e.kiteLamp = 0;
    if (e.kiteGrounded <= 0) { for (const k of F.kites) if (k.st === "gone") k.t = 0; w.say?.(KITE.text.rerig); s.gap = Math.max(s.gap, .8); }
    tickKites(e, s, w, F, dt); return true; }
  if (F.kites.every((k) => k.placed) && !flying(F)) { if (s.attack) endMove(e, s, 0); e.kiteGrounded = KITE.grounded.seconds; burst(e, 2, e.x, e.y, 1.6, .7); w.shake?.(.16, .3); w.say?.(KITE.text.grounded); tickKites(e, s, w, F, dt); return true; }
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
  let n = 0; for (const id of list) if (KITE_ATTACKS[id] && NEEDS[id] !== undefined && !(s.cd[id] > 0) && d >= A(id).range[0] && d <= A(id).range[1] && up >= NEEDS[id] && (id !== s.last || list.length === 1)) READY[n++] = id;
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
  if (V !== T.version || !map || Math.floor(Math.hypot(rx, ry)) < T.ring) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.canopy || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm || map.bizarro) return [];
  if (!T.biomes.includes(map.landscape?.biome)) return [];
  if ((map.enemySpawns || []).some((q) => LESSER_BEASTS.includes(q.kind) || NOT_BESIDE.includes(q.kind) || q.bruiser || q.lemurTroupe || q.hoopwarden || q.hitchcrown || q.hingePair || q.kitefather)) return [];
  const key = `${seed}:${T.key}:v${T.version}:${rx}:${ry}`; if (hashSeed(key) % 1000 >= T.perThousand) return [];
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
  const F = e.kiteFx; if (F) { for (const q of F.marks) q.on = false; for (const k of F.kites) if (k.st !== "gone") { k.st = "gone"; k.t = 1e9; k.fade = 0; k.mode = ""; } }
  if (!e.noRewards && !e.kitePaid) { e.kitePaid = true; for (let i = 0; i < KITE.rewards.drops; i++) game.obtainDrop?.(e.kind); }
  return typeof e.id === "string" ? noteKiteSlain(game.save, e.id) : false;
}
