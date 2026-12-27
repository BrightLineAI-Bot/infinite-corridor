// The Hinge Pair (Tim, 2026-12-27: "Okay, keep going with the bosses"; his catalogue's M5). A mid-boss of two ceramic masks, one smiling and
// one weeping, each set in a hinged frame that opens and shuts like the covers of a book, joined by a beam of light. They share one life,
// and only a hit on both within `pair.window` s of each other wounds it: a lone hit rings off the glaze ("ting") and is held on that mask
// (its crack glows) until the window passes; strike the other in time and both land together ("both!").
//
// Where (pinned once, on ground first generated from this version on; HINGE_PLACES): a Pentagon grand hall, a crossing that holds a
// treasure annex (the pair keeps its threshold) and, as the guardian, a floor below the first of a Deep Annex, each from ring HINGE.ring.
// A place generated before has no pin and never gains one; the pair is laid at load over the place as laid (hingeLayInto), after every
// other creature, so no other spawn changes.
//
// Its moves (each marked on the ground a beat before it lands; the marks are its own pools, drawn by hinge-render.ts):
//   hingeBeam    Bridge Beam (passive): the beam between them burns what it crosses, a tick at a time.
//   hingeScissor Scissor: they fly round past each other and the beam sweeps the marked circle. Jump it or dodge through.
//   hingeRain    Weeping Rain (the weeping mask): five tears mark tiles round her, then fall.
//   hingeCharge  Smiling Charge (the smiling mask): a lunge along a marked lane.
//   hingeBook    Close the Book: they swing out to either side of her and slam shut across the marked strip. Step out of it, forward
//                or back; after the slam they hang together a moment, open to one blow on both.
// Torn Hinge (at `torn.at` of the life): the beam breaks and each mask has its own health (half the rest each). The one left standing
//   when the other falls takes up its partner's move and moves `torn.speed` faster.
//
// Bounded for the phone: two actors; per mask fixed pools allocated once (HINGE_CAPS: 4 marks, 5 tears, 4 bursts); no per-frame allocation;
// every choice hashed from stable ids (no Math.random). A reload resumes no move and holds no banked hit (resetHingeRuntime); the torn
// state, its halves and a survivor stay.
//
// Pure: imports random.ts only, so the pack, the game, both views and the tests may import it.
//
// The pose contract the art reads (never timing): e.hingeSide (0 smiling, 1 weeping), e.hingeAlt (tiles over the floor), e.hingeOpen (0 .. 1,
// the covers' opening), e.hingeWind (0 .. 1, a windup's gather), e.hingeFace { x, y }, e.hingeTorn, e.hingeAlone, e.hingeTing / e.hingeBoth
// (s since the last lone or paired hit), e.hingeCrack (0 .. 1, the held hit's glow), e.hingeArmed (s left on its window), e.hingeFx (pools).
import { hashSeed } from "./random.js?v=r1473-02d78187420c";

const TAU = Math.PI * 2;
export const HINGE_KIND = "hingePair";
export const isHinge = (e) => e?.kind === HINGE_KIND;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const f = (o) => { for (const v of Object.values(o)) if (v && typeof v === "object" && !Object.isFrozen(v)) f(v); return Object.freeze(o); };

// ---------------------------------------------------------------- the numbers (every one here; the moves' own in HINGE_ATTACKS)
export const HINGE = f({
  version: 1,
  ring: 8, // from this ring out (the ring of the place's section: world.ts regionalThreat)
  profile: { name: "The Hinge Pair", names: ["The Smiling Mask", "The Weeping Mask"], attackGap: 1.15, staggerResistance: .9 },
  // its base vitals by place (one life, both masks hold it): the place's own scaling then takes them as it takes every creature there
  // (game.ts createEnemyFromSpawn: a crossing's dungeon threat and boost, a Pentagon chamber's floor, a Deep Annex floor's scale and its
  // guardian's share; regionalScale's ordinary threat)
  vitals: { hall: { hp: 590, damage: 37 }, annex: { hp: 530, damage: 36 }, guard: { hp: 390, damage: 30 }, field: { hp: 800, damage: 60 } },
  // near the Refuge its life is `early.hp` times as much, the boost fading to nothing by ring `early.until` (the regional ramp is gentle there)
  early: { hp: 3.5, until: 300 },
  // a mask: `hit` the radius blows use, `alt` its hover over the floor (tiles; the art's too), `bob` its hover's sway
  body: { hit: .62, alt: .95, bob: .06 },
  sight: 9,
  // the paired rule: a hit counts when the other mask was struck within `window` s; a lone hit is held on its mask (at most `bank` of the
  // life) until then; the cues last `ting` and `both` s
  pair: { window: 1, bank: .08, ting: .45, both: .7 },
  // between moves: the pair hangs `near`..`far` off her, side by side, `gap` apart (it breathes between the two over `breathe` s), its
  // bearing round her turning `turn` radians a second; a mask flies `speed` tiles a second (a move's gather `rush`); torn, one closer than
  // `close` (inside its moves' reach) drifts back at `backOff` of its speed, slower than she walks
  drift: { speed: 2.3, rush: 9, near: 3.1, far: 4.3, close: 2.1, backOff: .6, gap: [2.6, 3.8], breathe: 5.5, turn: .22, follow: 6 },
  // Bridge Beam: `width` either side of the line between them, a tick every `tick` s; none longer than `maxLen`
  beam: { width: .3, tick: .5, maxLen: 8 },
  scissor: { radius: 3.6, minRadius: 1.8, width: .45 },
  rain: { tears: 5, spread: 1.9, r: .6, fall: .5, stagger: .14 },
  charge: { speed: 9, reach: 6, hit: .5, width: .55 },
  book: { reach: 2.7, band: 1.5, meet: .62 },
  torn: { at: .5, share: .5, speed: 1.3, gap: .7 },
  // what each mask pays on its fall (game.ts defeatEnemy): × a creature's experience and this many more drops (the pair: twice that)
  rewards: { xp: 3, drops: 1 },
  text: {
    ting: "Ting! The glaze rings hollow: strike the other mask within a second.",
    both: "Both!",
    torn: "The hinge tears! The beam breaks, and each mask goes its own way.",
    alone: "Its partner shattered, the last mask takes up both their parts, and quickens.",
  },
});
export const HINGE_ATTACKS = {
  hingeBeam: { id: "hingeBeam", name: "Bridge Beam", range: [0, 0], cooldown: 0, windup: 0, active: 0, recover: 0, damage: .35, tags: ["beam"], text: "The beam of light between the masks burns whatever crosses it. Go round it, never through." },
  hingeScissor: { id: "hingeScissor", name: "Scissor", range: [0, 7], cooldown: 9, windup: .8, active: .55, recover: .6, damage: 1.3, tags: ["beam", "sweep"], text: "The masks fly round past each other and the beam sweeps the marked circle. Jump it, or dodge through it." },
  hingeRain: { id: "hingeRain", name: "Weeping Rain", range: [2, 8], cooldown: 6.5, windup: .7, active: .9, recover: .5, damage: .5, tags: ["ranged"], text: "The weeping mask's tears mark five tiles round you, then fall. Stand clear of the marks." },
  hingeCharge: { id: "hingeCharge", name: "Smiling Charge", range: [2, 8], cooldown: 6, windup: .6, active: .7, recover: .55, damage: 1, tags: ["melee", "charge"], text: "The smiling mask leans back, then lunges down the marked lane. Step off the lane." },
  hingeBook: { id: "hingeBook", name: "Close the Book", range: [0, 6], cooldown: 12, windup: 1.2, active: .3, recover: .9, damage: 1.5, tags: ["melee"], text: "The masks swing out to either side of you, covers open, and slam shut across the marked strip. Step out of it, forward or back; then strike them while they hang together." },
};
export const HINGE_MOVES = ["hingeScissor", "hingeRain", "hingeCharge", "hingeBook"];
const SHARED = Object.freeze(["hingeScissor", "hingeBook"]);
const SOLO = Object.freeze(["hingeCharge", "hingeRain"]); // by side: 0 smiling, 1 weeping

// Where it is laid (pinned on the place's history at its first generation: `hinge` the version, `hingePlace` the place). `perThousand` of
// the eligible places, each its own hashed roll. The pair stands on floor walked to from the way in (never lethal ground, a doorway, a
// stair, water, a plate, a shaft or its rail), its masks `gap` apart on one level, each with `space` of the 9 tiles round it open, at least `fromEntry`
// from the way in, `clearOf` from every object and `apart` from every other creature. By a treasure annex it keeps the threshold:
// `near` tiles off it. As a Deep Annex floor's guardian the smiling mask takes the guardian's place and the weeping one stands `partner`
// tiles from it.
export const HINGE_PLACES = f({
  version: 1, stream: "hinge-pair:v1",
  hall: { perThousand: 200 }, annex: { perThousand: 330, near: [2, 10] }, guard: { perThousand: 200, floors: [2, 3] },
  gap: 3.2, fromEntry: 6, clearOf: 1.6, apart: 1.5, space: 7, partner: [2.4, 7],
  lethal: /^(lava|abyss|void|chasm|canyon|river|pit|ocean|sea|deepWater|dungeonWater|toxicWater|swampWater|mireWater|acidPool|lavaPool|slip|whiteSlip|hallVoid)$|Lava$|Abyss$|Void$|Chasm$|Pit$|Water$/,
});

// ---------------------------------------------------------------- the pools (one allocation per mask, on first sight)
export const HINGE_CAPS = f({ marks: 4, tears: 5, bursts: 4 });
export const HINGE_FX_VERSION = 1;
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function hingePools(e) {
  const F = e.hingeFx; if (F && F.v === HINGE_FX_VERSION && Array.isArray(F.marks) && F.marks.length === HINGE_CAPS.marks && Array.isArray(F.tears) && F.tears.length === HINGE_CAPS.tears) return F;
  e.hingeFx = {
    v: HINGE_FX_VERSION, clock: 0, bearing: NaN, hx: NaN, hy: NaN, axis: 0, beamT: 0, k: 0, a0: 0, cx: 0, cy: 0, r: 0, ax: 1, ay: 0, prev: 0, said: 0,
    // a mark on the ground: "lane" (from x, y along ax, ay `len` tiles, `w` either side), "disc" (the Scissor's circle, `r` round x, y),
    // "strip" (Close the Book: `len` either side of x, y along ax, ay, `w` across); `warn` s until it lands, `total`, `t` its age, `life`
    marks: pool(HINGE_CAPS.marks, () => ({ on: false, kind: "", x: 0, y: 0, ax: 1, ay: 0, len: 0, w: 0, r: 0, warn: 0, total: 0, t: 0, life: 0 })),
    // a tear: its mark at (x, y), `warn` s until it lands (`total` its warning), then a splash `life` long; `dmg` its blow
    tears: pool(HINGE_CAPS.tears, () => ({ on: false, x: 0, y: 0, r: 0, warn: 0, total: 0, t: 0, life: 0, dmg: 0, fell: false })),
    // drawn only: 0 a ceramic ting, 1 both (a paired hit), 2 the clash of the covers, 3 the hinge's tear / a shattering
    bursts: pool(HINGE_CAPS.bursts, () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, life: 0 })),
  };
  return e.hingeFx;
}
export function hingeLive(e, k) { let n = 0; for (const q of e.hingeFx?.[k] || []) if (q.on) n++; return n; }
const oldest = (list) => { let q = list[0]; for (const c of list) { if (!c.on) return c; if (c.t > q.t) q = c; } return q; };
function mark(e, kind, x, y, o) { const q = oldest(hingePools(e).marks); q.on = true; q.kind = kind; q.x = x; q.y = y; q.ax = o.ax ?? 1; q.ay = o.ay ?? 0; q.len = o.len || 0; q.w = o.w || 0; q.r = o.r || 0; q.warn = o.warn || 0; q.total = o.warn || 0; q.t = 0; q.life = o.life ?? (o.warn || 0) + .25; return q; }
function burst(e, kind, x, y, r, life) { const q = oldest(hingePools(e).bursts); q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.life = life; return q; }
function clearMarks(e, kind = null) { for (const q of hingePools(e).marks) if (q.on && (!kind || q.kind === kind)) q.on = false; }

// ---------------------------------------------------------------- the pose contract's defaults; a reload's reset
export function hingePoseDefaults() { return { hingeAlt: HINGE.body.alt, hingeOpen: .15, hingeWind: 0, hingeTing: 99, hingeBoth: 99, hingeCrack: 0, hingeArmed: 0, hingeBank: 0, hingeHitAt: null, hingeTorn: false, hingeAlone: false }; }
export function hingeFace(e) { const h = e.hingeFace; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.hingeFace = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.hingeFace; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = hingeFace(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes and no lone hit stays held. What it is stays: torn, alone, its life.
export function resetHingeRuntime(e) {
  if (!isHinge(e)) return e;
  const keep = { hingeTorn: e.hingeTorn === true, hingeAlone: e.hingeAlone === true, hingeSide: e.hingeSide === 1 ? 1 : 0 };
  Object.assign(e, hingePoseDefaults(), keep); if (Number.isFinite(e.hp)) e.hingeHp = e.hp;
  if (e.hingeFx) { for (const k of Object.keys(HINGE_CAPS)) for (const q of e.hingeFx[k] || []) q.on = false; e.hingeFx.beamT = 0; }
  return e;
}

// ---------------------------------------------------------------- its power
// `place`: "hall" | "annex" | "guard" (HINGE.vitals), `ring` its section's (HINGE.early); the place's scaling takes it from there.
export const hingeEarly = (ring) => 1 + (HINGE.early.hp - 1) * Math.max(0, 1 - Math.max(0, Number(ring) || 0) / HINGE.early.until);
export function tuneHinge(c, place = "hall", side = 0, ring = HINGE.early.until) {
  const P = HINGE.profile, v = HINGE.vitals[place] || HINGE.vitals.hall, hp = Math.max(1, Math.round(v.hp * hingeEarly(ring))), damage = Math.max(1, Math.round(v.damage));
  Object.assign(c, { hingePair: true, hingeSide: side === 1 ? 1 : 0, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, attackCooldownScale: 1, telegraphScale: 1,
    packName: P.names[side === 1 ? 1 : 0], aggro: false, bodyRadius: HINGE.body.hit, packAttacks: [...HINGE_MOVES] });
  if (c.hingeOpen === undefined) Object.assign(c, hingePoseDefaults());
  return c;
}
// A mask laid alone (its partner fell before, save.hingePairs): already torn, the survivor, its own half.
export function hingeLone(c) { const hp = Math.max(1, Math.round((Number(c.maxHp) || 1) * HINGE.torn.at * HINGE.torn.share)); Object.assign(c, { hp, maxHp: hp, hingeTorn: true, hingeAlone: true }); return c; }
export const hingeDmg = (e, id) => Math.max(1, Math.ceil((Number(e.damage) || 1) * (HINGE_ATTACKS[id]?.damage ?? 1) * (Number(e.strikeScale) || 1)));

// ---------------------------------------------------------------- the pair
export function hingePartnerOf(e, list) { const id = e?.hingePartner; if (!id) return null; for (const q of list || []) if (q.id === id) return q.dead || !(q.hp > 0) ? null : q; return null; }
// The paired rule. A mask's hit this frame (`drop`, already taken back off it): it lands, with both masks' held hits, when its partner
// was struck within the window; else it is held on this mask (its crack glows) and rings off the glaze. The life never falls past the
// Torn Hinge in one go (the tear comes there). `now` in ms.
export function hingeStrike(e, q, drop, now, w = null) {
  const P = HINGE.pair, max = Number(e.maxHp) || 1, floor = Math.ceil(max * HINGE.torn.at);
  e.hingeHitAt = now; e.hingeArmed = P.window; e.aggro = true; if (q) q.aggro = true;
  const qArmed = !!q && Number.isFinite(q.hingeHitAt) && now - q.hingeHitAt <= P.window * 1000 && q.hingeArmed > 0;
  if (!qArmed) { e.hingeBank = Math.min(max * P.bank, (Number(e.hingeBank) || 0) + drop); e.hingeTing = 0; e.hingeCrack = Math.min(1, e.hingeBank / (max * P.bank)); burst(e, 0, e.x, e.y, .7, P.ting);
    const F = hingePools(e); if (w?.say && F.said < 1) { F.said++; w.say(HINGE.text.ting); } return 0; }
  const land = drop + (Number(e.hingeBank) || 0) + (Number(q.hingeBank) || 0), life = Number(e.hingeHp) || 0, next = Math.max(Math.min(life, floor), life - land), dealt = life - next;
  e.hingeBank = 0; q.hingeBank = 0; e.hingeCrack = 0; q.hingeCrack = 0; e.hingeBoth = 0; q.hingeBoth = 0; e.hingeTing = 99; q.hingeTing = 99;
  const pending = Math.max(0, (Number(q.hingeHp) || 0) - (Number(q.hp) || 0)); // its own hit this frame, not yet taken back (its frame comes after)
  e.hingeHp = e.hp = next; q.hingeHp = next; q.hp = next - pending;
  burst(e, 1, (e.x + q.x) / 2, (e.y + q.y) / 2, 1.2, P.both); e.hitFlash = .18; q.hitFlash = .18;
  return dealt;
}
// Each frame, before its moves: the health it lost since last frame is a hit (by any path: blades, shots, spells, burns); taken back and
// routed through the paired rule. Torn, each mask's health is its own.
export function hingeReconcile(e, q, now, w = null) {
  if (e.hingeTorn) { e.hingeHp = e.hp; return 0; }
  if (!Number.isFinite(e.hingeHp)) { if (q && !q.hingeTorn && Number.isFinite(q.hingeHp)) { e.maxHp = q.maxHp; e.hp = q.hingeHp; } e.hingeHp = e.hp; return 0; } // first sight: one life (the partner's, if it has looked already)
  const drop = e.hingeHp - (Number(e.hp) || 0); if (!(drop > 1e-6)) { if (e.hp > e.hingeHp) e.hingeHp = e.hp; return 0; }
  e.hp = e.hingeHp; return hingeStrike(e, q, drop, now, w);
}
// The Torn Hinge: the beam breaks, each mask takes half the life left as its own.
export function hingeTear(e, q, w = null) {
  for (const m of [e, q]) { if (!m) continue; const hp = Math.max(1, Math.round((Number(m.hingeHp ?? m.hp) || 1) * HINGE.torn.share)); m.hingeTorn = true; m.maxHp = hp; m.hp = hp; m.hingeHp = hp; m.hingeBank = 0; m.hingeCrack = 0; m.hingeArmed = 0;
    const s = m.pack; if (s?.attack) { s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.t = 0; } if (s) s.gap = .8; m.hingeWind = 0; clearMarks(m); burst(m, 3, m.x, m.y, 1.1, .7); }
  w?.shake?.(.1, .25); w?.say?.(HINGE.text.torn);
}

// ---------------------------------------------------------------- its moves
const A = (id) => HINGE_ATTACKS[id];
function hurt(e, w, n, id, opts = null) { return !!w.hurt?.(e, n, opts ? { ...opts, source: id } : { source: id }); }
const open = (w, x, y) => !w.open || w.open(x, y);
const speedOf = (e) => (Number(e.speedMultiplier) || 1) * (e.hingeAlone ? HINGE.torn.speed : 1);
// fly toward (tx, ty) at `v` tiles a second (never into closed ground: it slides along it)
function flyTo(e, w, tx, ty, v) {
  const dx = tx - e.x, dy = ty - e.y, d = hyp(dx, dy); if (!(d > .02)) return; const st = Math.min(d, v * w.dt), ux = dx / d * st, uy = dy / d * st;
  if (open(w, e.x + ux, e.y + uy)) w.move(e, ux, uy); else if (open(w, e.x + ux, e.y)) w.move(e, ux, 0); else if (open(w, e.x, e.y + uy)) w.move(e, 0, uy);
}
function place(e, x, y) { e.x = x; e.y = y; }
function begin(e, s, w, id, data = null) {
  const p = w.player, M = A(id);
  s.attack = id; s.phase = "windup"; s.t = M.windup; s.seq = (Number(s.seq) || 0) + 1; s.state = "attack"; s.last = id; s.hitOnce = false; s.tele = null;
  s.cd = s.cd || {}; s.cd[id] = M.cooldown;
  const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; s.data = data || { ax: dx / m, ay: dy / m, left: 0 };
  START[id](e, s, w); w.moveSeen?.(e, id);
}
const toPhase = (s, phase, t) => { s.phase = phase; s.t = t; };
const gapOf = (e) => (Number(e.attackGap) || HINGE.profile.attackGap) * (e.hingeAlone ? HINGE.torn.gap : 1);
function endMove(e, s, gap, q = null) { if (e.hingeFx) e.hingeFx.bearing = NaN; /* the pair's centre is taken again from where they are */ s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.tele = null; s.t = 0; s.gap = gap; e.hingeWind = 0; clearMarks(e); if (q) { q.hingeWind = 0; if (q.pack) q.pack.gap = Math.max(Number(q.pack.gap) || 0, gap); } }
// the nearest open spot to (x, y) along the line from (cx, cy), at most `r` out and at least `r0`
function openAlong(w, cx, cy, ux, uy, r, r0) { for (let k = r; k >= r0; k -= .3) { const x = cx + ux * k, y = cy + uy * k; if (open(w, x, y)) return k; } return r0; }
const START = {
  hingeCharge(e, s, w) { const C = HINGE.charge, d = s.data, p = w.player; d.left = Math.min(C.reach, hyp(p.x - e.x, p.y - e.y) + 1); face(e, d.ax, d.ay); mark(e, "lane", e.x, e.y, { ax: d.ax, ay: d.ay, len: d.left + .3, w: C.width, warn: A("hingeCharge").windup, life: A("hingeCharge").windup + A("hingeCharge").active }); },
  hingeRain(e, s, w) {
    const R = HINGE.rain, F = hingePools(e), p = w.player, turn = frac(`${e.id}:hinge-rain:${s.seq}`) * TAU, M = A("hingeRain"); face(e, p.x - e.x, p.y - e.y);
    for (let i = 0; i < R.tears; i++) { const q = F.tears[i], a = turn + (i - 1) * TAU / (R.tears - 1), r = i === 0 ? 0 : R.spread * (.55 + .45 * frac(`${e.id}:hinge-tear:${s.seq}:${i}`));
      q.on = true; q.x = p.x + Math.cos(a) * r; q.y = p.y + Math.sin(a) * r; q.r = R.r; q.warn = q.total = M.windup + R.fall + i * R.stagger; q.t = 0; q.life = q.warn + .35; q.dmg = hingeDmg(e, "hingeRain"); q.fell = false; }
  },
  hingeScissor(e, s, w) {
    const S = HINGE.scissor, d = s.data, q = hingePartnerOf(e, w.enemies), p = w.player, F = hingePools(e); if (!q) return;
    let ax = e.x - q.x, ay = e.y - q.y; const m = hyp(ax, ay) || 1; ax /= m; ay /= m;
    const r = Math.min(openAlong(w, p.x, p.y, ax, ay, S.radius, S.minRadius), openAlong(w, p.x, p.y, -ax, -ay, S.radius, S.minRadius));
    F.cx = p.x; F.cy = p.y; F.r = r; F.a0 = Math.atan2(ay, ax); F.prev = F.a0; d.spin = hashSeed(`${e.id}:hinge-scissor:${s.seq}`) & 1 ? 1 : -1;
    mark(e, "disc", p.x, p.y, { r: r + S.width, warn: A("hingeScissor").windup, life: A("hingeScissor").windup + A("hingeScissor").active });
  },
  hingeBook(e, s, w) {
    const B = HINGE.book, q = hingePartnerOf(e, w.enemies), p = w.player, F = hingePools(e); if (!q) return;
    let ax = e.x - q.x, ay = e.y - q.y; const m = hyp(ax, ay) || 1; ax /= m; ay /= m;
    F.cx = p.x; F.cy = p.y; F.ax = ax; F.ay = ay; F.r = Math.min(openAlong(w, p.x, p.y, ax, ay, B.reach, 1.2), openAlong(w, p.x, p.y, -ax, -ay, B.reach, 1.2));
    mark(e, "strip", p.x, p.y, { ax, ay, len: F.r + .3, w: B.band / 2, warn: A("hingeBook").windup + A("hingeBook").active * .5, life: A("hingeBook").windup + A("hingeBook").active });
  },
};
const RUN = {
  hingeCharge(e, s, w) {
    const C = HINGE.charge, d = s.data, M = A("hingeCharge"), p = w.player;
    if (s.phase === "windup") { e.hingeWind = Math.min(1, 1 - s.t / M.windup); if (s.t <= 0) { e.hingeWind = 0; toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") {
      let step = Math.min(d.left, C.speed * speedOf(e) * w.dt); while (step > 1e-6) { const st = Math.min(.25, step); step -= st; if (!open(w, e.x + d.ax * st, e.y + d.ay * st) || !w.move(e, d.ax * st, d.ay * st)) { d.left = 0; break; } d.left -= st; }
      e.hingeOpen = .6;
      if (!s.hitOnce && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= HINGE.body.hit + C.hit) { s.hitOnce = true; if (hurt(e, w, hingeDmg(e, "hingeCharge"), "hingeCharge", { jumpable: false })) { burst(e, 2, p.x, p.y, .6, .3); w.shake?.(.06, .12); } }
      if (d.left <= 1e-6 || s.t <= 0) { clearMarks(e, "lane"); toPhase(s, "recover", M.recover); }
      return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hingeRain(e, s, w) {
    const M = A("hingeRain");
    if (s.phase === "windup") { e.hingeWind = Math.min(1, 1 - s.t / M.windup); if (s.t <= 0) { e.hingeWind = 0; toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") { if (s.t <= 0) toPhase(s, "recover", M.recover); return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hingeScissor(e, s, w) {
    const S = HINGE.scissor, d = s.data, M = A("hingeScissor"), q = hingePartnerOf(e, w.enemies), F = hingePools(e), p = w.player;
    if (!q || e.hingeTorn) { endMove(e, s, gapOf(e), q); return; }
    if (s.phase === "windup") { // gather: both fly to either end of the circle's diameter along the beam
      const k = 1 - Math.exp(-w.dt * 9), ux = Math.cos(F.a0), uy = Math.sin(F.a0);
      place(e, e.x + (F.cx + ux * F.r - e.x) * k, e.y + (F.cy + uy * F.r - e.y) * k); place(q, q.x + (F.cx - ux * F.r - q.x) * k, q.y + (F.cy - uy * F.r - q.y) * k);
      e.hingeWind = q.hingeWind = Math.min(1, 1 - s.t / M.windup); face(e, -ux, -uy); face(q, ux, uy);
      if (s.t <= 0) { place(e, F.cx + ux * F.r, F.cy + uy * F.r); place(q, F.cx - ux * F.r, F.cy - uy * F.r); e.hingeWind = q.hingeWind = 0; F.prev = F.a0; toPhase(s, "active", M.active); }
      return; }
    if (s.phase === "active") { // round past each other: the beam turns half a turn about the circle's middle
      const k = Math.min(1, 1 - Math.max(0, s.t) / M.active), ease = k * k * (3 - 2 * k), a = F.a0 + d.spin * Math.PI * ease, ux = Math.cos(a), uy = Math.sin(a);
      place(e, F.cx + ux * F.r, F.cy + uy * F.r); place(q, F.cx - ux * F.r, F.cy - uy * F.r); e.hingeOpen = q.hingeOpen = .9;
      if (!s.hitOnce && p.hp > 0) { const px = p.x - F.cx, py = p.y - F.cy, r = hyp(px, py);
        if (r <= F.r + S.width) { const c0 = Math.cos(F.prev) * py - Math.sin(F.prev) * px, c1 = ux * py - uy * px, onLine = Math.abs(c1) <= S.width;
          if (onLine || (c0 > 0) !== (c1 > 0) || r < S.width) { s.hitOnce = true; if (hurt(e, w, hingeDmg(e, "hingeScissor"), "hingeScissor", { jumpable: true })) { burst(e, 1, p.x, p.y, .7, .35); w.shake?.(.08, .14); } } } }
      F.prev = a;
      if (s.t <= 0) { clearMarks(e, "disc"); toPhase(s, "recover", M.recover); }
      return; }
    if (s.t <= 0) endMove(e, s, gapOf(e), q);
  },
  hingeBook(e, s, w) {
    const B = HINGE.book, M = A("hingeBook"), q = hingePartnerOf(e, w.enemies), F = hingePools(e), p = w.player;
    if (!q) { endMove(e, s, gapOf(e)); return; }
    if (s.phase === "windup") { // out to either side of the strip's middle, covers swinging open
      const k = 1 - Math.exp(-w.dt * 7); place(e, e.x + (F.cx + F.ax * F.r - e.x) * k, e.y + (F.cy + F.ay * F.r - e.y) * k); place(q, q.x + (F.cx - F.ax * F.r - q.x) * k, q.y + (F.cy - F.ay * F.r - q.y) * k);
      const g = Math.min(1, 1 - s.t / M.windup); e.hingeWind = q.hingeWind = g; e.hingeOpen = q.hingeOpen = .15 + .85 * g; face(e, -F.ax, -F.ay); face(q, F.ax, F.ay);
      if (s.t <= 0) { e.hingeWind = q.hingeWind = 0; toPhase(s, "active", M.active); }
      return; }
    if (s.phase === "active") { // slam: both rush to the middle; what stands between them in the strip is struck
      const k = Math.min(1, 1 - Math.max(0, s.t) / M.active), half = F.r + (B.meet / 2 - F.r) * k * k; place(e, F.cx + F.ax * half, F.cy + F.ay * half); place(q, F.cx - F.ax * half, F.cy - F.ay * half);
      e.hingeOpen = q.hingeOpen = 1 - k;
      if (!s.hitOnce && p.hp > 0 && k >= .5) { const px = p.x - F.cx, py = p.y - F.cy, along = px * F.ax + py * F.ay, across = -px * F.ay + py * F.ax;
        if (Math.abs(across) <= B.band / 2 && Math.abs(along) <= half + HINGE.body.hit) { s.hitOnce = true; if (hurt(e, w, hingeDmg(e, "hingeBook"), "hingeBook", { jumpable: false })) { w.shake?.(.12, .2); } } }
      if (s.t <= 0) { clearMarks(e, "strip"); burst(e, 2, F.cx, F.cy, 1, .45); w.shake?.(.06, .1); toPhase(s, "recover", M.recover); }
      return; }
    e.hingeOpen = q.hingeOpen = 0; if (s.t <= 0) endMove(e, s, gapOf(e), q);
  },
};

// ---------------------------------------------------------------- the beam and the tears
// The Bridge Beam's ends this frame (the masks' places), or false: torn, or one is gone, or it is gathering for a Scissor.
export function hingeBeamOn(e, q) { if (!e || !q || e.hingeTorn || q.hingeTorn || e.dead || q.dead) return false; const s = e.pack?.attack ? e.pack : q.pack; return !(s?.attack === "hingeScissor" && s.phase === "windup") && !(s?.attack === "hingeBook" && s.phase !== "windup") && hyp(e.x - q.x, e.y - q.y) <= HINGE.beam.maxLen; }
// a point's distance from the segment (ax, ay)-(bx, by)
export function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, k = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0; return hyp(px - ax - vx * k, py - ay - vy * k); }
function tickPools(e, w, F) {
  const dt = w.dt, p = w.player;
  for (const q of F.marks) if (q.on) { q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t >= q.life) q.on = false; }
  for (const q of F.bursts) if (q.on) { q.t += dt; if (q.t >= q.life) q.on = false; }
  for (const q of F.tears) { if (!q.on) continue; q.t += dt; if (q.warn > 0) { q.warn = Math.max(0, q.warn - dt); if (q.warn <= 0 && !q.fell) { q.fell = true; if (p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= q.r) hurt(e, w, q.dmg, "hingeRain", { jumpable: false }); } } if (q.t >= q.life) q.on = false; }
}

// ---------------------------------------------------------------- its frame (monster-pack.ts updatePackMonster hands it every frame)
// Everything is its own: it returns true, so the pack's own brain never moves it.
export function hingeFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const F = hingePools(e), p = w.player, now = Number(w.now) || 0, D = HINGE.drift; F.clock += dt; if (e.hingeOpen === undefined) Object.assign(e, hingePoseDefaults());
  tickPools(e, w, F);
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // glazed ceramic: never flinched
  e.hingeTing = Math.min(99, (Number(e.hingeTing) || 0) + dt); e.hingeBoth = Math.min(99, (Number(e.hingeBoth) || 0) + dt);
  e.hingeArmed = Math.max(0, (Number(e.hingeArmed) || 0) - dt); if (e.hingeArmed <= 0 && e.hingeBank > 0) { e.hingeBank = 0; } e.hingeCrack = e.hingeArmed > 0 ? Math.min(1, (Number(e.hingeBank) || 0) / Math.max(1, (Number(e.maxHp) || 1) * HINGE.pair.bank)) * Math.min(1, e.hingeArmed * 3) : 0;
  s.cd = s.cd || {}; for (const id in s.cd) if (s.cd[id] > 0) s.cd[id] = Math.max(0, s.cd[id] - dt);
  s.gap = Math.max(0, (Number(s.gap) || 0) - dt);
  const q = hingePartnerOf(e, w.enemies);
  hingeReconcile(e, q, now, w);
  if (!e.hingeTorn && e.maxHp > 0 && (Number(e.hingeHp) || 0) <= Math.ceil(e.maxHp * HINGE.torn.at)) hingeTear(e, q, w);
  if (e.hingeTorn && !q && !e.hingeAlone) { e.hingeAlone = true; w.say?.(HINGE.text.alone); burst(e, 3, e.x, e.y, 1, .6); }
  // hover (a gentle bob, the alt the art reads)
  e.hingeAlt = HINGE.body.alt + Math.sin(F.clock * 1.7 + (e.hingeSide ? 1.6 : 0)) * HINGE.body.bob;
  const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy);
  if (!e.aggro && p.hp > 0 && (d <= HINGE.sight || q?.aggro)) { e.aggro = true; if (q) q.aggro = true; }
  // held by its partner's shared move: the lead moves both
  const lead = !q || e.hingeSide === 0, qs = q?.pack;
  if (q && qs?.attack && SHARED.includes(qs.attack)) return true;
  if (s.attack) { s.t -= dt; RUN[s.attack]?.(e, s, w); return true; }
  e.hingeOpen += (.15 - e.hingeOpen) * Math.min(1, dt * 4);
  if (!e.aggro) return true;
  // between moves: side by side about a centre that comes to her when she is far and holds when she closes (it never backs away),
  // the pair turning slowly about it like a wheel, the beam sweeping as it turns (alone or torn: on its own, the same)
  if (q && !e.hingeTorn) {
    const L = lead ? F : hingePools(q);
    if (lead) { if (!Number.isFinite(F.bearing)) { F.bearing = 1; F.hx = (e.x + q.x) / 2; F.hy = (e.y + q.y) / 2; F.axis = Math.atan2(e.y - q.y, e.x - q.x); }
      const cx = p.x - F.hx, cy = p.y - F.hy, dc = hyp(cx, cy), Dm = (D.near + D.far) / 2; if (dc > D.far) { const st = Math.min(dc - Dm, D.speed * speedOf(e) * dt); F.hx += cx / dc * st; F.hy += cy / dc * st; }
      F.axis += D.turn * dt * (hashSeed(`${e.id}:hinge-turn`) & 1 ? 1 : -1); }
    if (Number.isFinite(L.hx)) { const gap = D.gap[0] + (D.gap[1] - D.gap[0]) * (.5 + .5 * Math.sin(L.clock * TAU / D.breathe)), side = e.hingeSide === 0 ? 1 : -1, ux = Math.cos(L.axis) * side * gap / 2, uy = Math.sin(L.axis) * side * gap / 2;
      flyTo(e, w, L.hx + ux, L.hy + uy, D.speed * speedOf(e)); }
    face(e, dx, dy);
  } else {
    const side = e.hingeSide === 0 ? 1 : -1, v = D.speed * speedOf(e), k = d > D.far ? 1 : d < D.close ? -1 : 0, ox = -dy / (d || 1) * side * .45, oy = dx / (d || 1) * side * .45;
    flyTo(e, w, e.x + dx / (d || 1) * k * 2 + ox, e.y + dy / (d || 1) * k * 2 + oy, d > D.far ? v : d < D.close ? v * D.backOff : v * .35); face(e, dx, dy);
  }
  // Bridge Beam (the lead keeps its clock): a tick when she stands in it
  if (lead && q && hingeBeamOn(e, q)) { F.beamT = Math.max(0, F.beamT - dt);
    if (F.beamT <= 0 && p.hp > 0 && segDist(p.x, p.y, e.x, e.y, q.x, q.y) <= HINGE.beam.width + .25) { F.beamT = HINGE.beam.tick; hurt(e, w, hingeDmg(e, "hingeBeam"), "hingeBeam", { jumpable: false, beam: true }); } }
  if (s.gap > 0 || p.hp <= 0) return true;
  // one move at a time for the pair: the lead picks for both while the hinge holds; torn, each its own
  if (q && (qs?.attack || (Number(qs?.gap) || 0) > 0)) return true;
  if (q && !e.hingeTorn) { if (lead) pairPick(e, s, q, w); return true; }
  const list = q && lead ? [SOLO[e.hingeSide], "hingeBook"] : e.hingeAlone ? SOLO : [SOLO[e.hingeSide]];
  pick(e, s, w, list, d);
  return true;
}
function ready(e, s, id, d) { const M = A(id); return !(s.cd[id] > 0) && d >= M.range[0] && d <= M.range[1] && !(id === "hingeRain" && hingeLive(e, "tears")); }
function pairPick(e, s, q, w) {
  const p = w.player, qs = q.pack || (q.pack = { cd: {} }); qs.cd ||= {};
  const opts = []; for (const id of HINGE_MOVES) { const m = id === "hingeCharge" ? (e.hingeSide === 0 ? e : q) : id === "hingeRain" ? (e.hingeSide === 1 ? e : q) : e, ms = m === e ? s : qs, dd = hyp(p.x - m.x, p.y - m.y); if (ready(m, ms, id, dd)) opts.push([id, m, ms]); }
  if (!opts.length) return false; let n = 0; for (const o of opts) if (o[0] !== s.last) n++;
  const skip = n > 0, total = skip ? n : opts.length; let k = hashSeed(`${e.id}:hinge-pick:${s.seq || 0}:${qs.seq || 0}`) % total;
  for (const [id, m, ms] of opts) { if (skip && id === s.last) continue; if (k-- === 0) { begin(m, ms, w, id); s.last = id; if (m !== e) s.gap = gapOf(e) + A(id).windup + A(id).active; return true; } }
  return false;
}
function pick(e, s, w, list, d) {
  let n = 0, other = 0; for (const id of list) { if (!ready(e, s, id, d)) continue; n++; if (id !== s.last) other++; }
  if (!n) return false; const skipLast = other > 0, total = skipLast ? other : n; let k = hashSeed(`${e.id}:hinge-pick:${s.seq || 0}`) % total;
  for (const id of list) { if (!ready(e, s, id, d) || (skipLast && id === s.last)) continue; if (k-- === 0) { begin(e, s, w, id); return true; } }
  return false;
}

// ---------------------------------------------------------------- where it is laid (pure, pinned per place)
const RING = (x, y) => Math.floor(Math.hypot(Number(x) || 0, Number(y) || 0));
// Whether a place first generated now holds the pair: `kind` "hall" | "annex" | "guard", `ring` its section's, `floor` (a Deep Annex floor).
export function hingeRoll(seed, id, kind, ring, floor = 0) {
  const P = HINGE_PLACES, T = P[kind]; if (!T || (Number(ring) || 0) < HINGE.ring) return false;
  if (kind === "guard" && !T.floors.includes(Number(floor))) return false;
  return hashSeed(`${seed}:${P.stream}:${kind}:${id}`) % 1000 < T.perThousand;
}
export const hingePairId = (seed, id) => `${seed}:${HINGE_PLACES.stream}:${id}`;
// The pair's spawns on `map` (as loaded, with every other creature and object in place), or []. `kind` the pinned place; `slain(id)`:
// a mask felled before (save.hingePairs), never laid again (its partner alone, as the survivor). For "guard" the smiling mask takes the
// floor's guardian's place and id (so the floor's clear still names it); the guardian spawn is returned changed in place.
export function hingeSpawns(map, seed, id, kind, slain = null) {
  const P = HINGE_PLACES; if (!map?.tiles?.length || !P[kind]) return [];
  const w = map.width, h = map.height || Math.floor(map.tiles.length / w), T = map.tiles, entry = map.entry || { x: 1, y: 1 }, pid = hingePairId(seed, id);
  const reach = new Uint8Array(w * h), st = [], e0 = Math.floor(entry.y) * w + Math.floor(entry.x); const walkable = (t) => !!t && !t.blocked && !t.hole && !t.hallVoid && !P.lethal.test(String(t.kind || ""));
  if (e0 >= 0 && e0 < w * h && walkable(T[e0])) { reach[e0] = 1; st.push(e0); }
  while (st.length) { const i = st.pop(), x = i % w, y = (i - x) / w; for (let k = 0; k < 4; k++) { const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0), j = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= h || reach[j] || !walkable(T[j])) continue; reach[j] = 1; st.push(j); } }
  const floor = (x, y) => { if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return null; const t = T[y * w + x]; return t && reach[y * w + x] && !t.doorway && !t.hazard && !t.environment && !t.water && !t.pit && !t.chasm && !t.slope && !t.plate && !t.pentFinaleClear && !t.balcony && !t.stair && !t.trap && !["bridge", "sealedGate", "dungeonWater", "canyon"].includes(t.kind) ? t : null; };
  const roomy = (x, y) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (floor(x + dx, y + dy)) n++; return n >= P.space && !!floor(x, y); };
  const things = (map.objects || []).filter((o) => Number.isFinite(o?.x) && Number.isFinite(o?.y)), guardian = kind === "guard" ? (map.enemySpawns || []).find((q) => q.dungeonRole === "gateWarden" && !q.hingePair) : null, others = (map.enemySpawns || []).filter((q) => q !== guardian && Number.isFinite(q?.x) && Number.isFinite(q?.y));
  let loose = 0; const clear = (x, y) => Math.hypot(x - entry.x, y - entry.y) >= P.fromEntry && things.every((o) => Math.hypot(x - o.x, y - o.y) >= P.clearOf * (loose ? .65 : 1)) && others.every((q) => Math.hypot(x - q.x, y - q.y) >= P.apart * (loose ? .7 : 1)); // a second pass a little looser (a crowded guardian's room)
  const lone = (k) => slain?.(`${pid}:${k}`) || (k === "smile" && guardian && slain?.(guardian.id));
  const make = (side, x, y, extra = {}) => ({ id: side === 0 ? `${pid}:smile` : `${pid}:weep`, kind: HINGE_KIND, x, y, hingePair: true, hingeSide: side, hingeOf: pid, hingePlace: kind, boss: false, traits: [], ...extra });
  const key = `${seed}:${P.stream}:spot:${id}`, order = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (floor(x, y)) order.push([hashSeed(`${key}:${x}:${y}`), x, y]);
  order.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  const pair = (smile, weep) => { const a = smile, b = weep; a.hingePartner = b.id; b.hingePartner = a.id; const out = []; if (!lone("smile")) out.push(a); if (!lone("weep")) out.push(b); if (out.length === 1) out[0].hingeLone = true; return out; };
  if (kind === "guard") {
    if (!guardian) return [];
    const gx = Math.round(guardian.x), gy = Math.round(guardian.y), [r0, r1] = P.partner;
    for (loose = 0; loose < 2; loose++) for (const [, x, y] of order) { const d = Math.hypot(x - gx, y - gy); if (d < r0 || d > r1 || !roomy(x, y) || !clear(x, y) || (Number(floor(x, y).elev) || 0) !== (Number(T[gy * w + gx]?.elev) || 0)) continue;
      const smile = make(0, guardian.x, guardian.y, { id: guardian.id, boss: true, dungeonRole: guardian.dungeonRole }), weep = make(1, x, y, { boss: true, dungeonRole: guardian.dungeonRole });
      return pair(smile, weep); }
    return [];
  }
  const th = kind === "annex" ? map.treasureAnnex?.threshold : null; if (kind === "annex" && !th) return [];
  const turn = frac(`${key}:turn`) * TAU, ux = Math.cos(turn) * P.gap / 2, uy = Math.sin(turn) * P.gap / 2;
  for (const [, cx, cy] of order) {
    if (th) { const d = Math.hypot(cx - th.x, cy - th.y); if (d < P.annex.near[0] || d > P.annex.near[1]) continue; }
    const ax = Math.round(cx + ux), ay = Math.round(cy + uy), bx = Math.round(cx - ux), by = Math.round(cy - uy), A0 = floor(ax, ay), B0 = floor(bx, by);
    if (!A0 || !B0 || (Number(A0.elev) || 0) !== (Number(B0.elev) || 0) || !roomy(ax, ay) || !roomy(bx, by) || !clear(ax, ay) || !clear(bx, by) || (ax === bx && ay === by)) continue;
    return pair(make(0, ax, ay), make(1, bx, by));
  }
  return [];
}
// Lays the pinned pair into `map.enemySpawns` (game.ts loadArea, last before the creatures are made).
// `history`: the place's dungeon history ({ hinge, hingePlace }); `save` for the fallen. Returns the spawns laid.
export function hingeLayInto(map, save, id, history) {
  if (!(history?.hinge >= 1) || !HINGE_PLACES[history.hingePlace] || !map) return [];
  const list = (map.enemySpawns ||= []); if (list.some((q) => q.hingePair)) return [];
  const laid = hingeSpawns(map, save.seed, id, history.hingePlace, (k) => hingeSlainBefore(save, k));
  if (history.hingePlace === "guard" && laid.length) { const g = list.findIndex((q) => q.dungeonRole === "gateWarden" && !q.hingePair); const smile = laid.find((q) => q.hingeSide === 0);
    if (g >= 0) { if (smile) list[g] = { ...list[g], ...smile, kind: HINGE_KIND }; else list.splice(g, 1); } for (const q of laid) if (q !== smile) list.push(q); return laid; }
  for (const q of laid) if (!list.some((o) => o.id === q.id)) list.push(q);
  return laid;
}

// ---------------------------------------------------------------- on the overworld (Tim, 2026-12-27: not only in special places)
// New ground in any biome from ring HINGE.ring (an Atlas pin, `hingeVersion`, set only on a section first seen from this version on), at
// `perThousand` of those sections. Laid last of all the section's creatures (game.ts loadArea), so no other spawn changes, and never on a
// section that already holds a lesser beast, the Foundry Bailiffs, a lemur troupe, the Hoopwarden or the Hitchcrown. Never in a town, far
// domain, great building, keep, Pentagon, underwater, the sky or a seed realm (on a great tree's section, on the ground, never its decks). Its spot: open, safe, level ground joined to at
// least `room` such tiles, `fromEdge` in from the section's edge, the masks HINGE_PLACES.gap apart, each with `space` of its 9 tiles open,
// `clearOf` from every object and creature.
export const HINGE_SPAWN = f({ version: 1, key: "hinge-pair", perThousand: 50, fromEdge: 4, room: 40, space: 8, clearOf: 2.5,
  avoid: /water|lava|abyss|void|chasm|canyon|river|pit|toxic|acid|mire|bog|slip|sea|ocean|ice|rail/i });
const FIELD_NEAR = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
const NOT_BESIDE = Object.freeze(["landCrab", "mireCroc", "ironCroc", "hoopwarden", "hitchcrown", "lemur", "unfolder", "belfry"]);
export function hingeFieldSpawns(map, seed, rx, ry, V = 0, slain = null) {
  const T = HINGE_SPAWN; if (V !== T.version || !map || RING(rx, ry) < HINGE.ring) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm) return [];
  if ((map.enemySpawns || []).some((q) => NOT_BESIDE.includes(q.kind) || q.landCrab || q.croc || q.bruiser || q.lemurTroupe || q.hoopwarden || q.hitchcrown || q.hingePair || q.worldBeast)) return [];
  const key = `${seed}:${T.key}:v${T.version}:${rx}:${ry}`; if (hashSeed(key) % 1000 >= T.perThousand) return [];
  const W = 32, tiles = map.tiles || [], busy = [...(map.objects || []), ...(map.enemySpawns || [])].filter((o) => Number.isFinite(o?.x) && Number.isFinite(o?.y));
  const ok = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= W) return false; const t = tiles[y * W + x]; return !!t && !t.blocked && !t.structure && !t.buildingId && !t.canopy && !t.environment && !t.hazard && !t.stair && !t.door && !t.water && !t.pit && !t.slope && !T.avoid.test(String(t.kind || "")); };
  const elev = (x, y) => Number(tiles[y * W + x]?.elev) || 0;
  const region = new Int16Array(W * W).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < W * W; i++) { if (region[i] >= 0 || !ok(i % W, (i / W) | 0)) continue; const id = sizes.length; let n = 0; region[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % W, y = (j / W) | 0; n++;
      for (const [ex, ey] of FIELD_NEAR) { const nx = x + ex, ny = y + ey, k = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= W || region[k] >= 0 || !ok(nx, ny) || elev(nx, ny) !== elev(x, y)) continue; region[k] = id; stack.push(k); } }
    sizes.push(n); }
  const fits = (x, y, r) => { if (x < T.fromEdge || y < T.fromEdge || x > W - 1 - T.fromEdge || y > W - 1 - T.fromEdge || !ok(x, y) || region[y * W + x] !== r) return false;
    let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (ok(x + dx, y + dy) && region[(y + dy) * W + x + dx] === r) n++; return n >= T.space && busy.every((o) => Math.hypot(o.x - x, o.y - y) >= T.clearOf); };
  const turn = frac(`${key}:turn`) * TAU, ux = Math.cos(turn) * HINGE_PLACES.gap / 2, uy = Math.sin(turn) * HINGE_PLACES.gap / 2, order = [];
  for (let y = T.fromEdge; y < W - T.fromEdge; y++) for (let x = T.fromEdge; x < W - T.fromEdge; x++) if (ok(x, y) && sizes[region[y * W + x]] >= T.room) order.push([hashSeed(`${key}:${x}:${y}`), x, y]);
  order.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  for (const [, cx, cy] of order) { const r = region[cy * W + cx], ax = Math.round(cx + ux), ay = Math.round(cy + uy), bx = Math.round(cx - ux), by = Math.round(cy - uy);
    if ((ax === bx && ay === by) || !fits(ax, ay, r) || !fits(bx, by, r)) continue;
    const pid = key, make = (side, x, y) => ({ id: `${pid}:${side ? "weep" : "smile"}`, kind: HINGE_KIND, x, y, hingePair: true, hingeSide: side, hingeOf: pid, hingePlace: "field", hingePartner: `${pid}:${side ? "smile" : "weep"}`, boss: false, traits: [] });
    const out = [make(0, ax, ay), make(1, bx, by)].filter((q) => !slain?.(q.id)); if (out.length === 1) out[0].hingeLone = true; return out; }
  return [];
}
// Lays a section's pinned pair into `map.enemySpawns` (game.ts loadArea, last before the creatures are made); `V` the Atlas pin.
export function hingeFieldInto(map, save, rx, ry, V) {
  if (!V || !map) return []; const list = (map.enemySpawns ||= []); if (list.some((q) => q.hingePair)) return [];
  const laid = hingeFieldSpawns(map, save.seed, rx, ry, V, (k) => hingeSlainBefore(save, k)); for (const q of laid) list.push(q); return laid;
}

// ---------------------------------------------------------------- the save record
// save.hingePairs (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept): { v: 1, slain: [mask ids] } — the
// fallen masks (each pays once), so none is laid again however its place is reloaded; a mask whose partner fell comes back alone.
export const HINGE_SAVE = f({ keep: 400 });
export function ensureHingeState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.hingePairs && typeof save.hingePairs === "object" && !Array.isArray(save.hingePairs) ? save.hingePairs : {};
  const slain = Array.isArray(raw.slain) ? [...new Set(raw.slain.filter((q) => typeof q === "string" && q && q.length <= 260))].slice(-HINGE_SAVE.keep) : [];
  save.hingePairs = { ...raw, v: 1, slain };
  return save.hingePairs;
}
export function noteHingeSlain(save, id) { const S = ensureHingeState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; S.slain.push(id); if (S.slain.length > HINGE_SAVE.keep) S.slain.splice(0, S.slain.length - HINGE_SAVE.keep); return true; }
export const hingeSlainBefore = (save, id) => Array.isArray(save?.hingePairs?.slain) && save.hingePairs.slain.includes(id);

// ---------------------------------------------------------------- Pairing (its Echo: beast-passives.ts PAIRING)
// A hit on a foe other than the last one struck, within `window` s of that hit, deals `bonus` more. Runtime only (game.pairingLast).
export function pairingExtra(game, e, actual, now, P) {
  if (!P || !e || !(actual > 0)) return 0; const L = game.pairingLast || (game.pairingLast = { id: null, at: -Infinity });
  const extra = L.id && L.id !== e.id && now - L.at <= P.window * 1000 ? Math.round(actual * P.bonus) : 0; L.id = e.id; L.at = now; return extra;
}

// ---------------------------------------------------------------- the game's hooks (game.ts calls only these, each one line)
// A blow that took a mask to nothing (game.ts defeatEnemy, first): while the hinge holds, the life is shared and the blow goes through
// the paired rule; the mask stands on (returns true: not felled).
export function hingeSpare(game, e) {
  if (!isHinge(e) || e.hingeTorn || !Number.isFinite(e.hingeHp) || !(e.hingeHp > 0)) return false;
  e.dead = false; const q = hingePartnerOf(e, game.enemies);
  hingeReconcile(e, q, Number(game.lastUpdateNow) || 0, { say: (t) => { game.message = t; } });
  if (!(e.hp > 0)) e.hp = e.hingeHp = Math.max(1, Number(e.hingeHp) || 1);
  return true;
}
// A mask falls (game.ts defeatEnemy, the paying one): its pools go and it is noted (save.hingePairs), so its place never lays it again.
export function hingeSlain(game, e) {
  if (!isHinge(e)) return false;
  const F = e.hingeFx; if (F) for (const k of Object.keys(HINGE_CAPS)) for (const q of F[k] || []) q.on = false;
  if (e.pack?.attack) { e.pack.attack = null; e.pack.phase = null; }
  return typeof e.id === "string" ? noteHingeSlain(game.save, e.id) : false;
}
// What the health bar and the damage numbers read: the shared life while the hinge holds (a lone hit is taken back next frame).
export const hingeShownHp = (e) => isHinge(e) && !e.hingeTorn && Number.isFinite(e.hingeHp) ? e.hingeHp : e.hp;
