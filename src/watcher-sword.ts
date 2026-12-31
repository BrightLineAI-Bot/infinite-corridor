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
// Pure rules, its state in the fight (`F.sw`, made once with the fight: fixed pools of `caps.beams` beams, two rings and their burst,
// `caps.blades` after-images, the waves). Everything counted down by dt; every choice from the fight's own sequence (no Math.random);
// nothing allocated a frame. Its pose for the drawing (`sw.pose`) is set in place every frame (watcher-sword-render.ts).
const f = Object.freeze;
export const WATCHER_SWORD = f({
  walk: 1.8, flurryWalk: 2.6, keep: 3, // tiles a second, and the distance it keeps between moves
  gap: f([.45, 1]), first: 1.2, // seconds between combos (at random between), and before its first
  combos: f([f(["lunge"]), f(["beams", "lunge"]), f(["feint", "whirl"]), f(["clap"]), f(["cross", "beams"]), f(["blades"]), f(["stance"]), f(["plant", "feint"]),
    f(["whirl", "lunge"]), f(["sunder", "fold"]), f(["beams", "clap"]), f(["lunge", "whirl", "cross"])]),
  link: .25, // seconds between the moves of a combo
  flurry: f({ at: .25, gap: .3, link: .1, chains: f([f(["lunge", "whirl", "feint"]), f(["beams", "lunge", "whirl"]), f(["feint", "whirl", "cross"]), f(["whirl", "lunge", "beams"])]), rest: 2.4 }),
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
  caps: f({ beams: 6, blades: 6 }),
  // Its animation (Tim, 2026-12-31: "a real character animation of a spin... everything tight"): a spin's full turn of the body (`spin`
  // s, hips leading, shoulders and blade after), how fast the chest's twist, the stepping foot and the roar settle back (a second's
  // share each frame), and its look: `mouth` a lipless mouth too wide for the face, open on its heavy blows and in the flurry (off by
  // default: Tim was unsure; watcher-sword-render.ts).
  anim: f({ spin: .46, whirl: .38, counter: .36, twistBack: 4, stepBack: 3.5, roarBack: 1.6 }),
  look: f({ mouth: false }),
  text: f({ flurry: "It is quicker now. It does not stop to breathe.", rest: "It stops, and breathes.", stance: "It waits, low, the blade along its leg." }),
});
const S = WATCHER_SWORD;
const beam = () => ({ on: false, x: 0, y: 0, dx: 0, dy: 0, t: 0, back: false, hang: 0, ret: false, hit: false });
const blade = () => ({ on: false, x: 0, y: 0, life: 0, act: 0, mode: "", t: 0, ax: 0, ay: 0, hit: false, stuck: 0, a: 0 });
// The Swordsman's state, made once with the fight (watcher-fight.ts fresh).
export function swordState() {
  return { id: "", phase: "gap", t: 0, gap: S.first, combo: -1, step: 0, flurry: false, chained: false, rest: 0, ax: 0, ay: 0, bx: 0, by: 0, n: 0, k: false, h1: false, h2: false, hpAt: 0, a: 0, said: "",
    pose: { blade: .6, lift: 0, lean: 0, swing: 0, spin: 0, crouch: 0, dir: 1, trail: 0, walk: 0, turn: -1, turnT: 0, turnLen: .46, twist: 0, step: 0, roar: 0 },
    beams: Array.from({ length: S.caps.beams }, beam), rings: [{ on: false, r: 0, x: 0, y: 0, dir: 1, hit: false }, { on: false, r: 0, x: 0, y: 0, dir: 1, hit: false }], burst: { on: false, r: 0, x: 0, y: 0, left: 0, hit: false }, clap: false, launchedB: 0,
    vB: 0, blades: Array.from({ length: S.caps.blades }, blade), waves: { on: false, x: 0, r: 0, hit: false }, lines: [0, 0, 0, 0], ln: 0 };
}
const rand = (F, salt) => { F.seq = (Number(F.seq) || 0) + 1; const n = Math.sin(F.seq * 12.9898 + salt * 78.233) * 43758.5453; return n - Math.floor(n); };
const d2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
function segD2(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return d2(px, py, ax + dx * t, ay + dy * t); }
const blow = (e, k) => Math.max(1, Math.round((Number(e.damage) || 10) * k));
const hurt = (e, w, k, jumpable = false) => w.hurt(e, blow(e, k), { jumpable });
// Every blade, beam, ring and wave gone (a turn, its last breath, its fall).
export function swordClear(sw) {
  if (!sw) return; for (const q of sw.beams) q.on = false; for (const q of sw.blades) q.on = false; for (const q of sw.rings) q.on = false; sw.burst.on = false; sw.waves.on = false;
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
// A blow struck: the arm thrown through, the chest twisted after it, the front foot stepped in; `heavy` opens its mouth (if it has one).
function strike(P, heavy) { P.swing = 1; P.trail = 1; P.twist = 1; P.step = 1; if (heavy) P.roar = 1; }
function begin(sw, id) { sw.id = id; sw.phase = "windup"; sw.t = 0; sw.h1 = false; sw.h2 = false; sw.h3 = false; sw.k = false; sw.k2 = false; sw.n = 0; }
function face(sw, x, y, p) { sw.pose.dir = p.x >= x ? 1 : -1; }

// One frame of the Swordsman (watcher-fight.ts pageTick). `F` the fight, `w` its world, `p` her centre, `share` its last bar's share,
// `fold(F, p)` starts the page's fold (watcher-fight.ts); `rule(y, band)`: is y within `band` of a ruled line of the page.
export function swordTick(e, w, F, p, dt, share, fold, rule) {
  const sw = F.sw, P = sw.pose; let x = cxOf(e), y = cyOf(e);
  // the pose eases back toward rest each frame; the moves set it below
  P.lift += (0 - P.lift) * Math.min(1, dt * 6); P.swing = Math.max(0, P.swing - dt * 3); P.spin = Math.max(0, P.spin - dt * 2); P.crouch += (0 - P.crouch) * Math.min(1, dt * 5); P.lean += (0 - P.lean) * Math.min(1, dt * 5); P.trail = Math.max(0, P.trail - dt * 4);
  const A = S.anim; P.twist += (0 - P.twist) * Math.min(1, dt * A.twistBack); P.step = Math.max(0, P.step - dt * A.stepBack); P.roar = Math.max(sw.flurry ? .35 : 0, P.roar - dt * A.roarBack);
  if (P.turn >= 0) { P.turnT += dt; P.turn = P.turnT / P.turnLen; if (P.turn >= 1) P.turn = -1; } // a full turn of the body, under way
  if (!sw.flurry && share <= S.flurry.at) { sw.flurry = true; sw.combo = -1; sw.step = 0; sw.chained = false; w.say?.(S.text.flurry); } // its own chains from here (the move under way finishes)
  poolsTick(e, w, sw, p, dt, rule);
  if (sw.rest > 0) { sw.rest -= dt; P.crouch = 1; P.lift = 0; if (sw.rest <= 0) sw.rest = 0; return; }
  if (sw.phase === "gap") {
    face(sw, x, y, p); const dx = p.x - x, dy = p.y - y, m = Math.sqrt(dx * dx + dy * dy) || 1, want = m - S.keep;
    if (Math.abs(want) > .4) { const step = (sw.flurry ? S.flurryWalk : S.walk) * dt * Math.sign(want); stepTo(e, w, x + dx / m * step, y + dy / m * step, Math.abs(step) + 1e-6); P.walk = (P.walk + dt * 4) % 1000; }
    if ((sw.gap -= dt) > 0) return;
    // the next move: the next in the combo, or a new combo (the flurry's longer chains below its share)
    const list = sw.flurry ? S.flurry.chains : S.combos;
    if (sw.combo < 0 || !list[sw.combo] || sw.step >= list[sw.combo].length) { if (sw.flurry && sw.combo >= 0 && sw.chained) { sw.chained = false; sw.combo = -1; sw.rest = S.flurry.rest; w.say?.(S.text.rest); return; } sw.combo = Math.floor(rand(F, 21) * list.length) % list.length; sw.step = 0; }
    const id = list[sw.combo][sw.step++]; sw.chained = sw.flurry; begin(sw, id); x = cxOf(e); y = cyOf(e);
    if (id === "stance") w.say?.(S.text.stance);
  }
  if (sw.phase !== "gap") moveTick(e, w, F, sw, p, dt, fold);
  if (sw.phase === "done") { const list = sw.flurry ? S.flurry.chains : S.combos, more = sw.combo >= 0 && !!list[sw.combo] && sw.step < list[sw.combo].length; sw.phase = "gap"; sw.id = ""; sw.gap = more ? (sw.flurry ? S.flurry.link : S.link) : sw.flurry ? S.flurry.gap : S.gap[0] + rand(F, 22) * (S.gap[1] - S.gap[0]); if (!more && !sw.flurry) sw.combo = -1; }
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
        for (const q of sw.beams) { if (k >= n) break; if (q.on) continue; const a = a0 + (k - (n - 1) / 2) * B.spread; Object.assign(q, { on: true, x, y, dx: Math.cos(a), dy: Math.sin(a), t: 0, back, hang: 0, ret: false, hit: false }); k++; }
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
    default: sw.phase = "done";
  }
}

// What it set loose: the beams, the rings and their burst, the after-images, the waves along the rules.
function poolsTick(e, w, sw, p, dt, rule) {
  const B = S.beams, x = cxOf(e), y = cyOf(e);
  for (const q of sw.beams) { if (!q.on) continue; q.t += dt;
    if (!q.ret && q.t <= B.out) { q.x += q.dx * B.speed * dt; q.y += q.dy * B.speed * dt; }
    else if (!q.ret) { if (!q.back) { q.on = false; continue; } q.hang += dt; if (q.hang >= B.hang) { q.ret = true; q.hit = false; } }
    else { const dx = x - q.x, dy = y - q.y, m = Math.sqrt(dx * dx + dy * dy); if (m < .6) { q.on = false; continue; } q.x += dx / m * B.backSpeed * dt; q.y += dy / m * B.backSpeed * dt; }
    const r = B.width / 2 + .3; if (!q.hit && !(q.hang > 0 && !q.ret) && d2(p.x, p.y, q.x, q.y) <= r * r) { q.hit = true; hurt(e, w, B.damage); } }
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
  const Pl = S.plant, W = sw.waves;
  if (W.on) { W.r += Pl.speed * dt; if (W.r > Pl.reach) W.on = false; else if (!W.hit && rule?.(p.y, Pl.band) && Math.abs(Math.abs(p.x - W.x) - W.r) <= .5) { W.hit = true; hurt(e, w, Pl.damage, true); } }
}
// How many of its pools are in use (tests: the caps).
export function swordLoose(sw) { let b = 0, k = 0, r = 0; for (const q of sw.beams) if (q.on) b++; for (const q of sw.blades) if (q.on) k++; for (const q of sw.rings) if (q.on) r++; return { beams: b, blades: k, rings: r }; }
