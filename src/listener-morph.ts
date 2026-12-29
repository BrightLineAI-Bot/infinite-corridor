// The Listener's walled form, reworked as the Morphling (release 385; Tim, 2026-10-24): "like one of the Night Lords from
// Elden Ring... more like Shub-Niggurath, the goat with a thousand young... it just keeps making things... it won't have one
// particular form... a big imposing, strong, muscular type thing. But when it attacks... its arms will shoot out like putty
// and turn into different forms... tentacles... cables... like Akira, at the end... It can do an attack where it shoots
// cables from itself in a bunch of different directions... across the entire [screen], and then its cables can ride
// back and forth... shoots its hand and it turns into a dragon mouth that clamps down... sink into the floor and then
// reappear at a different place... or come out through the walls... break off its tentacles to form worms... they try to
// come back to it. But if you get close to them, they'll do a little attack... spins around with his arm tentacles spread
// out... bounce around the screen... dives forward at you... a writhing mass of tentacles... you've closed all the
// relays... all his connections have been severed... consolidated into this one form".
//
// Every few seconds (`every`) the Morphling takes one of six moves (never the same twice running); between them it walks
// and strikes with its plain walled kit (the pack AI):
// - Cables: `cables.count` cables shoot out in every direction to the walls. After `telegraph` s a pulse rides each one
//   back and forth for `live` s; a pulse that reaches you hurts (jump it).
// - Jaw: an arm stretches to where you stand and opens into a dragon's mouth that clamps down after `reach` + `clamp` s.
// - Sink: it sinks into the floor (untouchable) and rises `near` tiles from you, often from beside a wall, in an eruption.
// - Worms: it tears off `worms.count` tentacles that fall as worms. They wriggle back to it (each one it takes back heals it
//   `worms.heal` of its health), nip you when you are close, and dry up after `worms.life` s. Kill them before they return.
// - Spin: arms spread, it spins and bounces around the hall off the walls for `spin.time` s (jump or dodge it).
// - Lunge: it rears, then dives along a line at you as a writhing wave of tentacles.
// - Beams, orbs and barbs (release 389): its ranged patterns, below.
// Version 2 (Tim, 2026-12-29, the severed relays: "the grotesque big boss monster... he has like spinning attacks... but he needs to
// have more like tentacle attacks that like are summoned from the ground and like rise and attack you... slams like, he's pretty big...
// he summons things... up to 4 of them at once... more health and be more active in the fight. Like right now, he disappears a lot...
// pop in and out... His laser beams more frequently... toss out three, that'll do like the laser beams that are like a cross. And they
// spin... at different places around the arena"):
// - Tentacles: `tentacles.count` rings marked on the floor round her (one under her); each tentacle bursts up after `telegraph` s and
//   strikes what stands in its ring; a second wave follows where she has gone.
// - Slam: both fists over the marked circle before it (a heavy blow), then a ripple runs out from it (jump it).
// - Emitters: it throws `emitters.count` spinning emitters to spots round the hall; each shows its cross thin for `telegraph` s, then
//   spins a live cross of beams for `live` s and fades.
// - Call: it rears and calls its guardians and the empowered Foundry Bailiffs (game.ts listenerCall; far-array.ts LISTENER_FIGHT.call).
// - The sink is short now (`sink2.under`), and it rises into a slam; the beams are picked more often (`weights`); it never hides.
// Exact resume (version 2): every clock is the fight's own (`e.morph.clock`, counted by dt) and all of it is on the actor, so a save made
// mid-fight resumes exactly; version 1's moves restarted on a reload. Pools are fixed: `tentacles.max`, `emitters.count`.
export const MORPH_FORM = {
  scale: 1.35, every: [2.2, 3.4], moves: ["cables", "jaw", "sink", "worms", "spin", "lunge", "beams", "orbs", "barbs"],
  // Release 389 (Tim: "a bunch of beams... I send out like 4 beams, and then they'll rotate around him... several orbs...
  // in a spiral pattern around him... come up with some convincing and unique ranged patterns"):
  // - Beams: four beams in a cross, shown thin for `telegraph` s, then live and turning round it at `turn` rad/s.
  // - Orbs: `arms` arms of orbs wound out in a spiral, one ring every `every` s for `time` s.
  // - Barbs: `volleys` fans of cable barbs that bend toward you for `homingUntil` s.
  beams: { count: 4, telegraph: .7, live: 3, length: 9, turn: 1.1, width: .5, damage: .6, hitEvery: .5 },
  orbs: { arms: 3, every: .11, time: 1.8, twist: 3.2, speed: 4.2, life: 3, damage: .45 },
  barbs: { volleys: 2, gap: .55, count: 5, spread: .95, speed: 6, life: 2.4, damage: .6, homing: 1.1, homingUntil: .8 },
  cables: { count: 8, telegraph: .8, live: 3.4, pulseSpeed: 8, width: .55, damage: .7, hitEvery: .6, length: 18 },
  jaw: { range: 8, reach: .65, clamp: .45, radius: 1.15, damage: 1.6, after: .35 },
  sink: { under: 1.3, near: [2.5, 4], erupt: 2.3, damage: 1 },
  worms: { count: [3, 5], max: 8, hp: .02, life: 14, speed: 1.7, spread: .6, spreadSpeed: 3.5, nipRange: 1.1, nip: .45, nipEvery: 1.2, heal: .015, rejoin: .75, scale: .42 },
  spin: { time: 3.2, speed: 6.5, radius: 1.35, damage: .9, hitEvery: .6 },
  lunge: { telegraph: .6, speed: 13, distance: 9, width: 1.5, damage: 1.5 },
  // version 2
  version: 2, every2: [1.5, 2.3], first2: 1.2, worms2: 6, sink2: { under: .8, rise: "slam" },
  weights: { cables: 1, jaw: 1, sink: .6, worms: .6, spin: 1, lunge: 1, beams: 1.7, orbs: .8, barbs: .8, tentacles: 1.7, slam: 1.4, emitters: 1.2, call: 1.6 },
  tentacles: { count: [3, 5], max: 10, spread: [1.6, 2.6], telegraph: .85, rise: .2, up: 1, radius: .85, damage: 1.1, waves: 2, waveGap: .9, hold: .55 },
  slam: { telegraph: .95, reach: 1.8, radius: 2.3, damage: 1.6, ripple: { delay: .35, speed: 7, outer: 4.6, width: .55, damage: .6 }, after: .45 },
  emitters: { count: 3, flight: .6, telegraph: .9, live: 3.6, fade: .4, length: 4.5, width: .45, turn: 1.4, damage: .55, hitEvery: .5, ring: [3, 6.5], hold: .7 },
  call: { telegraph: .9, every: 15, first: 5 },
};
const between = (r, [a, b]) => a + (b - a) * r;
const unit = (x, y) => { const m = Math.sqrt(x * x + y * y) || 1; return { x: x / m, y: y / m }; };
const rand = (e, salt) => { const n = Math.sin((e.morph.seq = (e.morph.seq || 0) + 1) * 12.9898 + salt * 78.233) * 43758.5453; return n - Math.floor(n); };
const hyp = (x, y) => Math.sqrt(x * x + y * y);
// The fight's own clock (ms) on the actor (version 2), for the renderers too.
export const morphClock = (e) => Number(e?.morph?.clock) || 0;
// The state, made (or, from a version-1 save, made afresh) on its first frame. Pools fixed.
export function morphState(e) {
  const M = MORPH_FORM;
  if (!e.morph || e.morph.v !== M.version || !Array.isArray(e.morph.tent)) e.morph = { v: M.version, clock: 0, next: M.first2 * 1000, seq: 0, callAt: M.call.first * 1000,
    tent: Array.from({ length: M.tentacles.max }, () => ({ on: false, x: 0, y: 0, riseAt: 0, downAt: 0, hit: false })), tentWave: null,
    emit: Array.from({ length: M.emitters.count }, () => ({ on: false, x0: 0, y0: 0, x: 0, y: 0, landAt: 0, liveAt: 0, until: 0, a0: 0, turn: 1, hitAt: 0, landed: false })) };
  return e.morph;
}
export const isMorph = (e) => e?.farArrayBoss === "listener" && !e.dead && e.listenerPhase === "walled";
export const wormsOf = (enemies, e) => enemies.filter((q) => q.morphWorm && !q.dead && q.summonedBy === e.id);
const centre = (e) => ({ x: e.x + .5, y: e.y + .45 });
const segDist = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)); const x = p.x - a.x - dx * t, y = p.y - a.y - dy * t; return Math.sqrt(x * x + y * y); };
// Where a cable from `a` along `d` meets a wall (or `max` tiles).
function castTo(w, a, d, max) { let s = .5; for (; s < max; s += .25) if (!w.open(a.x + d.x * s - .5, a.y + d.y * s - .45)) break; return { x: a.x + d.x * s, y: a.y + d.y * s, len: s }; }
// A cable's pulse position (0..1, back and forth).
export function pulseAt(c, now) { const p = ((now - c.liveAt) / 1000) * MORPH_FORM.cables.pulseSpeed / Math.max(1, c.len), f = p - 2 * Math.floor(p / 2); return f <= 1 ? f : 2 - f; }

// `w`: the mirror world (game.ts mirrorWorld) with `hurtAs(source, amount, { jumpable })` and `spawnWorm(owner, x, y, i, fields)`.
// Returns true while the Morphling moves itself this frame (the pack AI is skipped).
export function tickMorphListener(e, w) {
  const M = MORPH_FORM, dt = Math.max(0, Number(w.dt) || 0), st = morphState(e), now = (st.clock += dt * 1000), pc = { x: w.player.x + .5, y: w.player.y + .52 };
  if (!e.morphScaled) { e.scale = (e.scale || 1) * M.scale; e.bodyRadius = (e.bodyRadius || .5) * M.scale; e.morphScaled = true; }
  const dmg = (f) => Math.max(1, Math.round((Number(e.damage) || 10) * f));
  // Live cables keep their pulses running after the move ends.
  if (st.cables) {
    for (const c of st.cables) if (now >= c.liveAt && now < c.until && now >= (c.hitAt || 0)) { const f = pulseAt(c, now), at = { x: c.a.x + (c.b.x - c.a.x) * f, y: c.a.y + (c.b.y - c.a.y) * f }; if (hyp(pc.x - at.x, pc.y - at.y) <= M.cables.width && w.hurtAs(e, dmg(M.cables.damage), { jumpable: true })) c.hitAt = now + M.cables.hitEvery * 1000; }
    if (st.cables.every((c) => now >= c.until)) st.cables = null;
  }
  tickTentacles(e, w, st, now, pc, dmg); tickEmitters(e, w, st, now, pc, dmg);
  if (!st.move) {
    if (now < st.next) return false;
    const ec = centre(e), far = hyp(pc.x - ec.x, pc.y - ec.y), wormCap = M.worms2, allowed = M.moves2 || MOVES2;
    const ok = (m) => allowed.includes(m) && m !== st.last && !(m === "jaw" && far > M.jaw.range) && !(m === "worms" && wormsOf(w.enemies, e).length >= wormCap) && !(m === "cables" && st.cables) && !(m === "emitters" && st.emit.some((q) => q.on)) && !(m === "call" && (now < st.callAt || !(w.callRoom?.(e) > 0))) && !(m === "tentacles" && st.tentWave);
    if (st.follow) { st.move = st.follow; st.follow = null; }
    else { let total = 0; for (const m of MOVES2) if (ok(m)) total += M.weights[m] || 0; if (!(total > 0)) { st.next = now + 250; return false; } // nothing it may do now: a beat, then look again
      let r = rand(e, 1) * total; st.move = null; for (const m of MOVES2) { if (!ok(m)) continue; r -= M.weights[m] || 0; if (r < 0) { st.move = m; break; } } if (!st.move) for (const m of MOVES2) if (ok(m)) st.move = m; }
    st.last = st.move; st.t0 = now;
    if (st.move === "cables") { const off = rand(e, 2) * Math.PI * 2; st.cables = Array.from({ length: M.cables.count }, (_, i) => { const a = off + i * Math.PI * 2 / M.cables.count, d = { x: Math.cos(a), y: Math.sin(a) }, end = castTo(w, ec, d, M.cables.length); return { a: { ...ec }, b: { x: end.x, y: end.y }, len: end.len, liveAt: now + M.cables.telegraph * 1000, until: now + (M.cables.telegraph + M.cables.live) * 1000, phase: i }; }); }
    if (st.move === "jaw") st.jaw = { from: ec, to: { ...pc }, clampAt: now + (M.jaw.reach + M.jaw.clamp) * 1000, bit: false };
    if (st.move === "sink") {
      let to = null;
      for (let k = 0; k < 12 && !to; k++) { const a = rand(e, 3) * Math.PI * 2, r = between(rand(e, 4), M.sink.near), x = pc.x + Math.cos(a) * r - .5, y = pc.y + Math.sin(a) * r - .45; if (w.open(x, y)) to = { x, y, wall: !w.open(x + Math.cos(a) * .9, y + Math.sin(a) * .9) }; }
      st.sink = { from: { x: e.x, y: e.y }, to: to || { x: e.x, y: e.y }, up: now + M.sink2.under * 1000 }; e.untargetable = true; st.sunk = true; w.cue?.("morphSink", e.x + .5, e.y + .45);
    }
    if (st.move === "worms") {
      const n = Math.min(M.worms.max - wormsOf(w.enemies, e).length, Math.round(between(rand(e, 5), M.worms.count)));
      for (let i = 0; i < n; i++) { const a = rand(e, 6) * Math.PI * 2; w.spawnWorm(e, e.x, e.y, (st.worms = (st.worms || 0) + 1), { hpShare: M.worms.hp, lifeUntil: now + M.worms.life * 1000, spread: { x: Math.cos(a), y: Math.sin(a), until: now + M.worms.spread * 1000 } }); }
      st.moveUntil = now + 700;
    }
    if (st.move === "spin") { const d = unit(pc.x - ec.x, pc.y - ec.y); st.spin = { vx: d.x, vy: d.y, until: now + M.spin.time * 1000, hitAt: 0 }; }
    if (st.move === "lunge") { const d = unit(pc.x - ec.x, pc.y - ec.y); st.lunge = { dir: d, from: ec, goAt: now + M.lunge.telegraph * 1000, gone: 0, hit: false }; }
    if (st.move === "beams") st.beams = { a0: rand(e, 8) * Math.PI * 2, turn: rand(e, 9) < .5 ? -1 : 1, liveAt: now + M.beams.telegraph * 1000, until: now + (M.beams.telegraph + M.beams.live) * 1000, hitAt: 0 };
    if (st.move === "orbs") st.orbs = { a: Math.atan2(pc.y - ec.y, pc.x - ec.x), nextAt: now, until: now + M.orbs.time * 1000, ring: 0 };
    if (st.move === "barbs") st.barbs = { fired: 0 };
    if (st.move === "tentacles") { layTentacles(e, w, st, now, pc, Math.round(between(rand(e, 12), M.tentacles.count))); st.tentWave = { at: now + M.tentacles.waveGap * 1000, left: M.tentacles.waves - 1 }; w.cue?.("morphTentacles", pc.x, pc.y); }
    if (st.move === "slam") { const d = unit(pc.x - ec.x, pc.y - ec.y), reach = Math.min(M.slam.reach, far); st.slam = { x: ec.x + d.x * reach, y: ec.y + d.y * reach, hitAt: now + M.slam.telegraph * 1000, hit: false, ripple: 0, rippleHit: false }; w.cue?.("morphSlamWind", ec.x, ec.y); }
    if (st.move === "emitters") { throwEmitters(e, w, st, now, pc, ec); w.cue?.("morphThrow", ec.x, ec.y); }
    if (st.move === "call") st.call = { at: now + M.call.telegraph * 1000, done: false };
  }
  const done = () => { st.move = null; st.jaw = st.sink = st.spin = st.lunge = st.beams = st.orbs = st.barbs = st.slam = st.call = null; st.next = now + between(rand(e, 7), M.every2) * 1000; return false; };
  switch (st.move) {
    case "cables": if (now >= st.t0 + (M.cables.telegraph + .4) * 1000) return done(); return true;
    case "jaw": { const j = st.jaw; if (!j.bit && now >= j.clampAt) { j.bit = true; if (hyp(pc.x - j.to.x, pc.y - j.to.y) <= M.jaw.radius) w.hurtAs(e, dmg(M.jaw.damage), {}); } if (now >= j.clampAt + M.jaw.after * 1000) return done(); return true; }
    case "sink": { const s = st.sink, k = Math.min(1, (now - st.t0) / (M.sink2.under * 1000)); e.x = s.from.x + (s.to.x - s.from.x) * k; e.y = s.from.y + (s.to.y - s.from.y) * k;
      if (now >= s.up) { e.untargetable = false; st.sunk = false; w.shock(e, M.sink.erupt, dmg(M.sink.damage)); w.cue?.("morphErupt", e.x + .5, e.y + .45); done(); st.follow = M.sink2.rise; st.next = now + 120; return false; } return true; }
    case "worms": if (now >= st.moveUntil) return done(); return true;
    case "tentacles": if (now >= st.t0 + M.tentacles.hold * 1000) return done(); return true;
    case "emitters": if (now >= st.t0 + M.emitters.hold * 1000) return done(); return true;
    case "call": { const c = st.call; if (!c.done && now >= c.at) { c.done = true; w.call?.(e); st.callAt = now + M.call.every * 1000; w.cue?.("morphCall", e.x + .5, e.y + .45); } if (now >= c.at + 400) return done(); return true; }
    case "slam": { const S = st.slam, R = M.slam;
      if (!S.hit && now >= S.hitAt) { S.hit = true; if (hyp(pc.x - S.x, pc.y - S.y) <= R.radius + .2) w.hurtAs(e, dmg(R.damage), { src: "morphSlam" }); w.shake?.(.2, .3); w.cue?.("morphSlam", S.x, S.y); }
      if (S.hit) { S.ripple = R.radius + Math.max(0, now - S.hitAt - R.ripple.delay * 1000) / 1000 * R.ripple.speed;
        if (!S.rippleHit && now >= S.hitAt + R.ripple.delay * 1000 && S.ripple <= R.ripple.outer) { const d = hyp(pc.x - S.x, pc.y - S.y); if (Math.abs(d - S.ripple) <= R.ripple.width) { S.rippleHit = true; w.hurtAs(e, dmg(R.ripple.damage), { jumpable: true, src: "morphRipple" }); } }
        if (S.ripple > R.ripple.outer && now >= S.hitAt + R.after * 1000) return done(); }
      return true; }
    case "spin": { const s = st.spin, step = M.spin.speed * dt; let x = e.x + s.vx * step, y = e.y + s.vy * step;
      if (!w.open(x, y)) { if (w.open(e.x - s.vx * step, y)) { s.vx = -s.vx; x = e.x + s.vx * step; } else if (w.open(x, e.y - s.vy * step)) { s.vy = -s.vy; y = e.y + s.vy * step; } else { s.vx = -s.vx; s.vy = -s.vy; x = e.x; y = e.y; } }
      if (w.open(x, y)) { e.x = x; e.y = y; }
      const c = centre(e); if (now >= s.hitAt && hyp(pc.x - c.x, pc.y - c.y) <= M.spin.radius && w.hurtAs(e, dmg(M.spin.damage), { jumpable: true })) s.hitAt = now + M.spin.hitEvery * 1000;
      if (now >= s.until) return done(); return true; }
    case "lunge": { const l = st.lunge; if (now < l.goAt) return true;
      const step = M.lunge.speed * dt, x = e.x + l.dir.x * step, y = e.y + l.dir.y * step;
      if (l.gone >= M.lunge.distance || !w.open(x, y)) return done();
      e.x = x; e.y = y; l.gone += step;
      if (!l.hit && segDist(pc, centre(e), { x: centre(e).x - l.dir.x * 1.2, y: centre(e).y - l.dir.y * 1.2 }) <= M.lunge.width / 2 + .3) { l.hit = true; w.hurtAs(e, dmg(M.lunge.damage), {}); }
      return true; }
    case "beams": { const b = st.beams; if (now >= b.until) return done(); if (now < b.liveAt) return true;
      const c = centre(e);
      for (let i = 0; i < M.beams.count; i++) { const a = beamAngle(b, i, now), end = { x: c.x + Math.cos(a) * M.beams.length, y: c.y + Math.sin(a) * M.beams.length }; if (now >= b.hitAt && segDist(pc, c, end) <= M.beams.width && w.hurtAs(e, dmg(M.beams.damage), {})) b.hitAt = now + M.beams.hitEvery * 1000; }
      return true; }
    case "orbs": { const o = st.orbs; if (now >= o.until) return done();
      while (now >= o.nextAt && now < o.until) { const c = centre(e); o.ring++; o.a += M.orbs.twist * M.orbs.every;
        for (let i = 0; i < M.orbs.arms; i++) { const a = o.a + i * Math.PI * 2 / M.orbs.arms; w.projectiles.push({ id: `${e.id}:orb:${Math.round(o.nextAt)}:${i}`, x: c.x + Math.cos(a) * .6, y: c.y + Math.sin(a) * .6, dx: Math.cos(a), dy: Math.sin(a), speed: M.orbs.speed, life: M.orbs.life, damage: dmg(M.orbs.damage), hostile: true, path: "straight", age: 0, hits: {}, morphOrb: true }); }
        o.nextAt += M.orbs.every * 1000; }
      return true; }
    case "barbs": { const b = st.barbs, B = M.barbs;
      while (b.fired < B.volleys && now >= st.t0 + b.fired * B.gap * 1000) { const c = centre(e), aim = Math.atan2(pc.y - c.y, pc.x - c.x) + (b.fired % 2 ? B.spread / (B.count * 2) : 0);
        for (let i = 0; i < B.count; i++) { const a = aim + (i - (B.count - 1) / 2) * B.spread / (B.count - 1); w.projectiles.push({ id: `${e.id}:barb:${b.fired}:${i}:${Math.round(now)}`, x: c.x + Math.cos(a) * .7, y: c.y + Math.sin(a) * .7, dx: Math.cos(a), dy: Math.sin(a), speed: B.speed, life: B.life, damage: dmg(B.damage), hostile: true, path: "straight", age: 0, hits: {}, homingTurnRate: B.homing, homingUntil: B.homingUntil, morphBarb: true }); }
        b.fired++; }
      if (now >= st.t0 + ((B.volleys - 1) * B.gap + .4) * 1000) return done(); return true; }
  }
  return done();
}
const MOVES2 = ["cables", "jaw", "sink", "worms", "spin", "lunge", "beams", "orbs", "barbs", "tentacles", "slam", "emitters", "call"];
// Tentacles: rings marked round her, one under her; a slot of the fixed pool each (the oldest gives way).
function layTentacles(e, w, st, now, pc, n) {
  const T = MORPH_FORM.tentacles, a0 = rand(e, 13) * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    let x = pc.x, y = pc.y; if (i) { const a = a0 + i * Math.PI * 2 / Math.max(1, n - 1), r = between(rand(e, 14), T.spread); x += Math.cos(a) * r; y += Math.sin(a) * r; }
    if (!w.open(x - .5, y - .45)) continue;
    let q = null; for (const t of st.tent) if (!t.on) { q = t; break; } if (!q) { q = st.tent[0]; for (const t of st.tent) if (t.riseAt < q.riseAt) q = t; }
    q.on = true; q.x = x; q.y = y; q.riseAt = now + T.telegraph * 1000; q.downAt = now + (T.telegraph + T.rise + T.up) * 1000; q.hit = false;
  }
}
function tickTentacles(e, w, st, now, pc, dmg) {
  const T = MORPH_FORM.tentacles;
  for (const q of st.tent) { if (!q.on) continue; if (now >= q.downAt) { q.on = false; continue; }
    if (!q.hit && now >= q.riseAt + T.rise * 1000) { q.hit = true; if (hyp(pc.x - q.x, pc.y - q.y) <= T.radius + .25) w.hurtAs(e, dmg(T.damage), { src: "morphTentacle" }); w.cue?.("morphTentacleRise", q.x, q.y); } }
  const W = st.tentWave; if (W && now >= W.at) { if (W.left > 0) { layTentacles(e, w, st, now, pc, Math.round(between(rand(e, 12), T.count))); W.left--; W.at = now + T.waveGap * 1000; w.cue?.("morphTentacles", pc.x, pc.y); } else st.tentWave = null; }
}
// Emitters: thrown to spots round her (open floor, `ring` tiles off), landing after `flight` s; a cross shown thin, then spinning live.
function throwEmitters(e, w, st, now, pc, ec) {
  const E = MORPH_FORM.emitters, a0 = rand(e, 15) * Math.PI * 2;
  for (let i = 0; i < st.emit.length; i++) { const q = st.emit[i];
    let x = pc.x, y = pc.y, got = false;
    for (let k = 0; k < 8 && !got; k++) { const a = a0 + i * Math.PI * 2 / E.count + k * .4, r = between(rand(e, 16), E.ring); x = pc.x + Math.cos(a) * r; y = pc.y + Math.sin(a) * r; got = w.open(x - .5, y - .45); }
    if (!got) { x = ec.x; y = ec.y; }
    q.on = true; q.x0 = ec.x; q.y0 = ec.y; q.x = x; q.y = y; q.landAt = now + E.flight * 1000; q.liveAt = now + (E.flight + E.telegraph) * 1000; q.until = now + (E.flight + E.telegraph + E.live) * 1000; q.a0 = rand(e, 17) * Math.PI; q.turn = rand(e, 18) < .5 ? -1 : 1; q.hitAt = 0; q.landed = false;
  }
}
// The angle of arm `i` of emitter `q` at `now`, and where an emitter is (in flight, or landed) (shared with the renderers).
export const emitterAngle = (q, i, now) => q.a0 + i * Math.PI / 2 + q.turn * MORPH_FORM.emitters.turn * Math.max(0, now - q.liveAt) / 1000;
export function emitterAt(q, now, out) { const E = MORPH_FORM.emitters, k = Math.max(0, Math.min(1, 1 - (q.landAt - now) / (E.flight * 1000))); out.x = q.x0 + (q.x - q.x0) * k; out.y = q.y0 + (q.y - q.y0) * k; out.z = Math.sin(Math.PI * k) * 1.6; return out; }
const END = { x: 0, y: 0 };
function tickEmitters(e, w, st, now, pc, dmg) {
  const E = MORPH_FORM.emitters;
  for (const q of st.emit) { if (!q.on) continue; if (now >= q.until + E.fade * 1000) { q.on = false; continue; }
    if (now >= q.landAt && !q.landed) { q.landed = true; w.cue?.("morphEmitterLand", q.x, q.y); }
    if (now < q.liveAt || now >= q.until || now < q.hitAt) continue;
    for (let i = 0; i < 4; i++) { const a = emitterAngle(q, i, now); END.x = q.x + Math.cos(a) * E.length; END.y = q.y + Math.sin(a) * E.length; if (segDist(pc, q, END) <= E.width && w.hurtAs(e, dmg(E.damage), { src: "morphEmitter" })) { q.hitAt = now + E.hitEvery * 1000; break; } }
  }
}
// The angle of beam `i` at `now` (shared with the renderer).
export const beamAngle = (b, i, now) => b.a0 + i * Math.PI * 2 / MORPH_FORM.beams.count + b.turn * MORPH_FORM.beams.turn * Math.max(0, now - b.liveAt) / 1000;

// A worm's own turn. Always moves itself (returns true).
export function tickWorm(c, w) {
  const M = MORPH_FORM.worms, owner = w.enemies.find((q) => q.id === c.summonedBy), now = morphClock(owner);
  if (now >= c.lifeUntil || !owner || owner.dead) { c.dead = true; c.faded = true; return true; }
  const pc = { x: w.player.x + .5, y: w.player.y + .52 }, me = centre(c);
  if (c.spread && now < c.spread.until) { const step = M.spreadSpeed * w.dt, x = c.x + c.spread.x * step, y = c.y + c.spread.y * step; if (w.open(x, y)) { c.x = x; c.y = y; } else c.spread.until = 0; return true; }
  if (hyp(pc.x - me.x, pc.y - me.y) <= M.nipRange && now >= (c.nipAt || 0)) { c.nipAt = now + M.nipEvery * 1000; c.nipUntil = now + 250; w.hurtAs(c, Math.max(1, Math.round((Number(owner.damage) || 10) * M.nip)), {}); }
  if (owner.morph?.sunk) return true; // it waits while its body is under the floor
  const oc = centre(owner), d = hyp(oc.x - me.x, oc.y - me.y);
  if (d <= M.rejoin + (owner.bodyRadius || .5) * .5) { c.dead = true; c.faded = true; c.rejoined = true; owner.hp = Math.min(owner.maxHp, owner.hp + owner.maxHp * M.heal); return true; }
  const u = unit(oc.x - me.x, oc.y - me.y), step = M.speed * w.dt, wig = Math.sin(now / 90 + (c.seed || 1)) * .6, x = c.x + (u.x - u.y * wig) * step, y = c.y + (u.y + u.x * wig) * step;
  if (w.open(x, y)) { c.x = x; c.y = y; } else if (w.open(c.x + u.x * step, c.y + u.y * step)) { c.x += u.x * step; c.y += u.y * step; }
  c.facing = u; return true;
}
