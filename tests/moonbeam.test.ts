import test from 'node:test';
import assert from 'node:assert/strict';
import { MOONBEAM as M, moonbeamState, moonbeamPress, tickMoonbeam, moonbeamCounterOpen, moonbeamCounter,
  moonbeamOvercharging, clearMoonbeam, savedMoonbeamRuntime, restoreMoonbeamRuntime, moonbeamHud } from '../src/moonbeam.ts';

function arena(options = {}) {
  const g = { save: { equipment: { primary: { id: M.key, awakened: options.awake ? { resonance: 'lunar', version: 1 } : null } }, activeWeaponSlot: 'primary',
    moonbeam: { v: 1, gauge: options.gauge || 0, uses: options.uses || 0, daggers: 0 } },
    player: { x: 0, y: 0, hp: 100, stamina: 100 }, enemies: [], area: 'test', map: { levelId: 'root' },
    time: 0, hits: [], visuals: [], moved: [], dragged: [], wall: Infinity,
    moonbeamPower: () => 100, moonbeamReach: n => n, moonbeamCooldownScale: () => 1, moonbeamAim: d => d || { x: 1, y: 0 },
    moonbeamChargeScale: () => options.scale || 1, moonbeamRephraseOn: () => !!options.rephrase,
    moonbeamOpen(x, y) { return x < this.wall; },
    moonbeamMove(dx, dy) { if (this.player.x + .5 + dx >= this.wall) return false; this.player.x += dx; this.player.y += dy; this.moved.push([dx, dy]); return true; },
    moonbeamDrag(e, dx, dy) { e.x += dx; e.y += dy; this.dragged.push(e.id); },
    moonbeamBlow(e, n, now, context) { const actual = Math.min(e.hp, n); e.hp -= actual; this.hits.push({ id: e.id, n: actual, ...context }); return actual; },
    moonbeamVisual(move, now, dir, form, duration, contact) { this.visuals.push({ move, form, duration, contact }); },
    chargedRelease() { return (this.releases = (this.releases || 0) + 1); }, areaId: () => 'one',
  };
  return g;
}
function foe(g, x = 1, y = 0, extra = {}) { const e = { id: `e${g.enemies.length}`, x, y, hp: 10000, ...extra }; g.enemies.push(e); return e; }
function run(g, seconds, held = false, dt = .01) {
  for (let left = seconds; left > 1e-9;) { const step = Math.min(dt, left); left -= step; g.time += step * 1000;
    tickMoonbeam(g, step, g.time, { held: () => held }); }
}
function runWithMove(g, seconds, held, move, dt = .01) {
  g.moonbeamMoveAim = () => move;
  run(g, seconds, held, dt);
}
function hold(g, seconds) { assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); run(g, seconds, true); }
function release(g) { tickMoonbeam(g, 0, g.time, { held: () => false }); }
const full = M.hold.grace + M.hold.full;
const augerWindow = distance => M.contact.auger + distance / M.auger.speed + .1;

test('tap has real startup, three-step order and confirmed-only gauge', () => {
  const g = arena(); foe(g); moonbeamPress(g); assert.equal(g.hits.length, 0); run(g, M.contact.rapier - .01); assert.equal(g.hits.length, 0);
  run(g, .02); assert.equal(g.hits.length, 1); assert.equal(g.save.moonbeam.gauge, M.gauge.tap);
  run(g, .3); moonbeamPress(g); run(g, .3); moonbeamPress(g); run(g, .3);
  assert.deepEqual(g.visuals.map(q => q.move), ['tap-1', 'tap-2', 'tap-3']);
  const w = arena(); moonbeamPress(w); run(w, .3); assert.equal(w.save.moonbeam.gauge, 0);
});
test('release tiers are light flurry, medium lunge, full auger', () => {
  const light = arena(); foe(light); hold(light, .45); release(light); run(light, .5);
  assert.equal(light.visuals.some(q => q.move === 'flurry'), true); assert.equal(light.hits.filter(q => q.origin === 'direct').length, 3);
  assert.ok(light.player.x < 0, 'default evasive step goes back');
  const medium = arena(); foe(medium, 1.8); hold(medium, .9); release(medium); run(medium, .5); assert.ok(medium.player.x > 2); assert.ok(medium.hits.length);
  const high = arena(); foe(high, 4); hold(high, full + .1); assert.ok(moonbeamCounterOpen(high)); release(high); run(high, augerWindow(4));
  assert.ok(high.visuals.some(q => q.move === 'auger')); assert.ok(high.hits.some(q => q.phase === 'auger'));
});

test('full-charge auger travels slowly across its unchanged bounded range', () => {
  const g = arena(); hold(g, full + .02); release(g); run(g, M.contact.auger + .01);
  const q = g.moonbeam.shots.find(q => q.on && q.kind === 'auger'); assert.ok(q); assert.equal(q.speed, 2.5); assert.ok(q.left <= M.auger.range && q.left > M.auger.range - .1);
  const x = q.x, left = q.left; run(g, .4); assert.ok(Math.abs((q.x - x) - M.auger.speed * .4) < .03); assert.ok(Math.abs(q.left - (left - M.auger.speed * .4)) < .03); assert.equal(M.auger.rehit, .3);
});
test('full awakened gauge transforms once without an attack-use charge', () => {
  const g = arena({ awake: true, gauge: 100 }); hold(g, full + .05);
  assert.equal(g.save.moonbeam.gauge, 0); assert.equal(g.save.moonbeam.uses, 10); assert.equal(g.moonbeam.hold, null);
  run(g, 3, true); assert.equal(g.save.moonbeam.uses, 10); release(g); foe(g); moonbeamPress(g); run(g, M.contact.great + .01); assert.equal(g.save.moonbeam.uses, 9);
});
test('finite stance and empowered full window impose exactly one stamina penalty', () => {
  for (const uses of [0, 4]) { const g = arena({ uses }); hold(g, full + M.hold.safe + .1);
    assert.equal(g.moonbeam.hold, null); assert.equal(g.player.stamina, 100 - M.hold.penalty); assert.equal(moonbeamCounterOpen(g), false);
    run(g, 5, true); assert.equal(g.player.stamina, 100 - M.hold.penalty); assert.equal(moonbeamOvercharging(g), false);
    release(g); assert.equal(g.moonbeam.action, null); assert.equal(g.moonbeam.shots.some(q => q.on), false); }
});
test('counter consumes stance once, delays contact and emits two-sided beam', () => {
  const g = arena(); const front = foe(g, 2, 1), back = foe(g, -2, 1); hold(g, full + .1);
  assert.equal(moonbeamCounter(g, g.time), true); assert.equal(moonbeamCounter(g, g.time), false); assert.equal(g.hits.length, 0);
  run(g, .2); assert.ok(g.hits.some(q => q.id === front.id && q.phase === 'counter-beam'));
  assert.ok(g.hits.some(q => q.id === back.id && q.phase === 'counter-beam'));
});
test('pulls skip anchored enemies and walls; movement stops at legal endpoint', () => {
  const g = arena(); const a = foe(g, 2), boss = foe(g, 2, 1, { boss: true }), blocked = foe(g, 4); g.wall = 3;
  hold(g, full + .1); assert.ok(g.dragged.includes(a.id)); assert.ok(!g.dragged.includes(boss.id)); assert.ok(!g.dragged.includes(blocked.id));
  const d = arena({ uses: 3 }); d.wall = 2; hold(d, .9); release(d); run(d, 1); assert.ok(d.player.x + .5 < 2); assert.ok(d.moonbeam.flashes.some(q => q.kind === 'burst'));
});
test('last empowered use snapshots its form through delayed wave and wall explosion', () => {
  const g = arena({ uses: 1 }); g.wall = 3; foe(g, 1); moonbeamPress(g); assert.equal(g.save.moonbeam.uses, 1, 'nothing is spent before contact');
  g.save.equipment.primary = { id: 'other' }; run(g, .65); assert.ok(g.hits.some(q => q.phase === 'tap')); assert.equal(g.save.moonbeam.uses, 0, 'the landed swing spent the last use');
  assert.ok(g.moonbeam.flashes.some(q => q.kind === 'burst')); assert.equal(g.visuals[0].form, 'great');
});
test('pierced bodies do not trigger wall explosions; range expiry does not explode', () => {
  const g = arena({ uses: 1 }); foe(g, 2); moonbeamPress(g); run(g, .7); assert.ok(g.hits.some(q => q.phase === 'wave'));
  assert.ok(!g.moonbeam.flashes.some(q => q.kind === 'burst')); run(g, 2); assert.ok(!g.moonbeam.flashes.some(q => q.kind === 'burst'));
});
test('empowered light crossed shots; full spin to dash consumes a single use', () => {
  const light = arena({ uses: 4 }); hold(light, .45); release(light); run(light, .2); assert.equal(light.save.moonbeam.uses, 4, 'a whiffed light spends nothing');
  assert.equal(light.moonbeam.shots.filter(q => q.on && q.kind === 'cross').length, 2);
  const fullg = arena({ uses: 4 }); foe(fullg, 1); hold(fullg, full + .1); release(fullg); run(fullg, 1.5);
  assert.equal(fullg.save.moonbeam.uses, 5); assert.ok(fullg.player.x > 4); assert.ok(fullg.hits.some(q => q.phase.startsWith('spin'))); assert.ok(fullg.hits.some(q => q.phase === 'dash'));
});
test('Gathered Breath shortens both windows, boosts only rapier final attacks', () => {
  const a = arena({ scale: 1 }), b = arena({ scale: .7 }); foe(a, 3); foe(b, 3);
  hold(a, full + .02); hold(b, full * .7 + .02); assert.ok(moonbeamCounterOpen(a) && moonbeamCounterOpen(b));
  release(a); release(b); run(a, augerWindow(3)); run(b, augerWindow(3)); assert.ok(b.hits.find(q => q.phase === 'auger').n > a.hits.find(q => q.phase === 'auger').n);
  const x = arena({ uses: 3 }), y = arena({ uses: 3, scale: .7 }); hold(x, .45); hold(y, .45 * .7); release(x); release(y); run(x, .2); run(y, .2);
  assert.equal(x.moonbeam.shots.find(q => q.on).share, y.moonbeam.shots.find(q => q.on).share);
  const expired = arena({ scale: .7 }); hold(expired, (full + M.hold.safe) * .7 + .01); assert.equal(expired.player.stamina, 70);
});
test('Rephrase banks confirmed tap hits and secondaries never generate resources', () => {
  const g = arena({ rephrase: true }); foe(g);
  for (let i = 0; i < 3; i++) { moonbeamPress(g); run(g, .31); }
  assert.equal(g.save.moonbeam.daggers, 0); assert.equal(g.save.moonbeam.gauge, M.gauge.tap * 3);
  assert.ok(g.hits.some(q => q.origin === 'dagger')); assert.ok(g.hits.filter(q => q.origin === 'dagger').every(q => !q.direct && !q.proc));
});
test('Rephrase light/medium daggers and counter falling swords are bounded', () => {
  for (const [seconds, count] of [[.45, 2], [.9, 3]]) { const g = arena({ rephrase: true }); hold(g, seconds); release(g);
    assert.equal(g.moonbeam.shots.filter(q => q.on && q.kind === 'dagger').length, count); }
  const g = arena({ rephrase: true }); foe(g, 2, 1); hold(g, full + .05); moonbeamCounter(g, g.time); run(g, .11);
  assert.equal(g.moonbeam.shots.filter(q => q.on && q.kind === 'sword').length, 6); run(g, 1); assert.ok(g.hits.some(q => q.origin === 'sword'));
});
test('glyph echoes and clone copies do not recurse or add gauge', () => {
  const g = arena(); foe(g); g.moonbeamEchoPlan = () => ({ copies: [{ delay: .05, share: .5 }] }); g.moonbeamClone = () => ({ x: .5, y: .45, share: .5 });
  moonbeamPress(g); run(g, 1); assert.equal(g.save.moonbeam.gauge, M.gauge.tap); assert.equal(g.hits.length, 3);
  assert.equal(g.hits.filter(q => q.direct).length, 1); assert.ok(g.hits.filter(q => !q.direct).every(q => !q.proc));
});
test('exact snapshots preserve delayed contact and mid-dash resources', () => {
  const g = arena({ uses: 1 }); foe(g); moonbeamPress(g); run(g, .05); const raw = savedMoonbeamRuntime(g);
  const r = arena(); r.save = structuredClone(g.save); r.player = structuredClone(g.player); r.enemies = structuredClone(g.enemies); restoreMoonbeamRuntime(r, raw);
  run(g, .5); run(r, .5); assert.deepEqual(r.hits, g.hits); assert.deepEqual(r.save.moonbeam, g.save.moonbeam);
  const d = arena({ uses: 3 }); foe(d, 3); hold(d, .9); release(d); run(d, .1); assert.equal(d.save.moonbeam.uses, 3); const resume = arena(); resume.save = structuredClone(d.save); resume.player = structuredClone(d.player); resume.enemies = structuredClone(d.enemies); restoreMoonbeamRuntime(resume, savedMoonbeamRuntime(d));
  run(d, .7); run(resume, .7); assert.equal(resume.player.x, d.player.x); assert.equal(resume.save.moonbeam.uses, 2); assert.equal(d.save.moonbeam.uses, 2);
});
test('swap/clear retains durable resources and cancels uncommitted holds', () => {
  const g = arena({ uses: 4, gauge: 35 }); hold(g, .3); g.save.equipment.primary = { id: 'other' }; run(g, .1, true);
  assert.equal(g.moonbeam.hold, null); assert.equal(g.save.moonbeam.uses, 4); assert.equal(g.save.moonbeam.gauge, 35);
  clearMoonbeam(g); assert.equal(g.save.moonbeam.uses, 4);
});
test('runtime decoding caps pools and ledgers, rejects nonfinite actions and preserves future durable records', () => {
  const g = arena({ uses: 1 }); moonbeamPress(g); run(g, .2); const raw = savedMoonbeamRuntime(g), sample = raw.shots[0];
  raw.shots = Array.from({ length: 500 }, () => ({ ...sample, inside: Array(500).fill('enemy') })); const r = arena(); restoreMoonbeamRuntime(r, raw);
  assert.equal(r.moonbeam.shots.length, M.pools.shots); assert.ok(r.moonbeam.shots.every(q => q.inside.length <= M.pools.hits));
  raw.action = { form: 'great', x: NaN, y: 0, dx: 1, dy: 0, power: 1 }; restoreMoonbeamRuntime(r, raw); assert.equal(r.moonbeam.action, null);
  const f = arena(); f.save.moonbeam = { v: 2, gauge: 999, future: true }; moonbeamPress(f); assert.deepEqual(f.save.moonbeam, { v: 2, gauge: 999, future: true });
});
test('HUD exports stable resource, form, charge and finite-window fields', () => {
  const g = arena({ uses: 4, gauge: 20 }); hold(g, .4); const hud = moonbeamHud(g);
  assert.equal(hud.form, 'great'); assert.equal(hud.uses, 4); assert.equal(hud.gauge, 20); assert.equal(hud.holding, true); assert.ok(hud.charge > 0); assert.ok(hud.stanceRemaining > 0);
});
test('auger repeated damage has a separate per-foe interval and capped resource credit', () => {
  for (const rephrase of [false, true]) { const g = arena({ rephrase }); const e = foe(g, 1.5); hold(g, full + .02); release(g); run(g, .19);
    const q = g.moonbeam.shots.find(q => q.on && q.kind === 'auger'); q.speed = .01; q.x = e.x + .5; q.y = e.y + .45; q.seek = false;
    run(g, 1); const hits = g.hits.filter(h => h.phase === 'auger'); assert.ok(hits.length >= 3); assert.equal(hits.filter(h => h.proc).length, 1);
    assert.equal(g.save.moonbeam.gauge, M.gauge.full * (rephrase ? M.auger.repeat : 1)); }
});
test('area identity and equipped hooks cancel body actions, future runtime stays opaque', () => {
  const g = arena(); g.orreryWhere = () => 'world:1,2'; hold(g, .3); g.orreryWhere = () => 'world:2,2'; run(g, .01, true); assert.equal(g.moonbeam.hold, null);
  const r = arena(); r.moonbeamEquipped = () => false; assert.equal(moonbeamPress(r), false);
  restoreMoonbeamRuntime(r, { v: 2, data: 'future' }); assert.equal(savedMoonbeamRuntime(r), null);
});
test('mobile drag evades after flurry and respects a blocked movement hook', () => {
  const g = arena(); foe(g); g.aimDragWorld = () => ({ x: 0, y: 1 }); hold(g, .4);
  tickMoonbeam(g, .01, g.time, { held: () => true, aimDrag: () => ({ x: 0, y: 40 }) }); release(g);
  run(g, .15); assert.equal(g.player.y, 0); run(g, .2); assert.ok(g.player.y > 1);
  const blocked = arena(); blocked.moonbeamMove = () => false; hold(blocked, .4); release(blocked); run(blocked, .5); assert.equal(blocked.player.x, 0);
});
test('restored auger keeps its cumulative gauge ledger and rehit clock', () => {
  const g = arena({ rephrase: true }); const e = foe(g, 1.5); hold(g, full + .01); release(g); run(g, .19);
  const q = g.moonbeam.shots.find(q => q.on && q.kind === 'auger'); q.speed = .01; q.x = e.x + .5; q.y = e.y + .45; q.seek = false; run(g, .4);
  const r = arena({ rephrase: true }); r.save = structuredClone(g.save); r.player = structuredClone(g.player); r.enemies = structuredClone(g.enemies); restoreMoonbeamRuntime(r, savedMoonbeamRuntime(g));
  run(g, .6); run(r, .6); assert.equal(r.save.moonbeam.gauge, 27); assert.equal(g.save.moonbeam.gauge, 27); assert.equal(r.enemies[0].hp, g.enemies[0].hp);
});
test('restored hold retains the captured shortened window; overdue records penalize once', () => {
  const g = arena({ scale: .7 }); hold(g, full * .7 + .1); const raw = savedMoonbeamRuntime(g), elapsed = raw.hold.elapsed;
  const r = arena(); restoreMoonbeamRuntime(r, raw); assert.equal(r.moonbeam.hold.elapsed, elapsed); assert.equal(r.moonbeam.hold.a.times.safe, .7);
  raw.hold.elapsed = full + M.hold.safe + 1; restoreMoonbeamRuntime(r, raw); release(r); assert.equal(r.player.stamina, 70); release(r); assert.equal(r.player.stamina, 70);
});
test('empowered spin launches piercing outward crescents before its dash, with weaker Rephrase returns', () => {
  const g = arena({ uses: 4, rephrase: true }); hold(g, full + .01); release(g); run(g, M.great.spinTick + .01);
  const waves = g.moonbeam.shots.filter(q => q.on && q.phase.startsWith('spin-wave'));
  assert.equal(waves.length, M.great.spinDirections); assert.ok(waves.some(q => q.dx > .9)); assert.ok(waves.some(q => q.dx < -.9));
  assert.ok(waves.some(q => q.dy > .9)); assert.ok(waves.some(q => q.dy < -.9));
  const q = waves[0], first = foe(g, q.x + q.dx * .3 - .5, q.y + q.dy * .3 - .45), second = foe(g, q.x + q.dx * .9 - .5, q.y + q.dy * .9 - .45);
  run(g, .16); assert.ok(g.hits.some(h => h.id === first.id && h.phase === q.phase)); assert.ok(g.hits.some(h => h.id === second.id && h.phase === q.phase));
  assert.ok(g.hits.filter(h => h.phase.startsWith('spin-wave')).every(h => h.direct && !h.proc));
  q.left = .01; run(g, .01); assert.equal(q.returning, true); assert.equal(q.origin, 'rephrase'); assert.equal(q.share, M.great.spinWaveShare * M.rephrase.echoShare);
  assert.ok(g.moonbeam.shots.length <= M.pools.shots); assert.equal(g.save.moonbeam.uses, 3);
});
test('counter staggers its attacker once with class resistance, or delegates to the canonical hook', () => {
  for (const boss of [false, true]) { const g = arena(), e = foe(g, 2, 0, { boss }); hold(g, full + .01); moonbeamCounter(g, g.time, e);
    assert.equal(e.hitStun, M.counter.stun * (boss ? M.counter.resistantStunShare : 1));
    e.hitStun = 0; assert.equal(moonbeamCounter(g, g.time, e), false); assert.equal(e.hitStun, 0); }
  const g = arena(), e = foe(g, 2); const calls = []; g.moonbeamStun = (...args) => calls.push(args); hold(g, full + .01); moonbeamCounter(g, g.time, e);
  assert.equal(calls.length, 1); assert.equal(calls[0][0], e); assert.equal(calls[0][1], M.counter.stun);
});
test('known runtime and hold records preserve extension fields across exact capture', () => {
  const g = arena(); hold(g, .5); const raw = savedMoonbeamRuntime(g); raw.futureMetadata = { flag: true }; raw.hold.futureHold = [1, 2]; raw.hold.a.futureAction = 'kept';
  raw.hold.a.times.futureTime = 'kept'; raw.hold.a.credit = [{ key: 'test:e', value: 1, futureCredit: 'kept' }];
  const r = arena(); restoreMoonbeamRuntime(r, raw); const next = savedMoonbeamRuntime(r);
  assert.deepEqual(next.futureMetadata, { flag: true }); assert.deepEqual(next.hold.futureHold, [1, 2]); assert.equal(next.hold.a.futureAction, 'kept');
  assert.equal(next.hold.a.times.futureTime, 'kept'); assert.equal(next.hold.a.credit[0].futureCredit, 'kept');
});
test('wall explosions retain independent direct, echo and clone attenuation; zero copies do no damage', () => {
  const g = arena({ uses: 1 }); g.wall = 2.5; foe(g, 1.8, .7);
  g.moonbeamEchoPlan = () => ({ copies: [{ delay: 0, share: .25 }, { delay: 0, share: 0 }] });
  g.moonbeamClone = () => ({ x: .5, y: .45, share: .5 }); moonbeamPress(g); run(g, .6);
  const bursts = g.hits.filter(q => q.phase === 'wave-wall');
  assert.ok(Math.abs(bursts.find(q => q.origin === 'direct').n - 55) < 1e-9);
  assert.ok(Math.abs(bursts.find(q => q.origin === 'echo').n - 13.75) < 1e-9);
  assert.ok(Math.abs(bursts.find(q => q.origin === 'clone').n - 27.5) < 1e-9);
  assert.equal(bursts.filter(q => q.origin === 'echo').length, 1);
  assert.ok(g.moonbeam.shots.every(q => !q.on || q.share > 0));
});
test('Rephrase return explosion uses its attenuated snapshot through reload', () => {
  const g = arena({ uses: 1, rephrase: true }); g.wall = 2.5; moonbeamPress(g); run(g, .5);
  const returning = g.moonbeam.shots.find(q => q.on && q.returning); assert.ok(returning);
  assert.equal(returning.wallBlastShare, M.great.blastShare * M.rephrase.echoShare);
  const raw = savedMoonbeamRuntime(g), r = arena({ rephrase: true }); r.save = structuredClone(g.save); r.player = structuredClone(g.player); restoreMoonbeamRuntime(r, raw);
  const q = r.moonbeam.shots.find(q => q.on && q.returning); q.x = 1; q.y = .45; q.homeX = -3; q.homeY = .45; q.dx = -1; q.dy = 0;
  r.moonbeamOpen = x => x > .8; foe(r, .4, .6); run(r, .1);
  const blast = r.hits.find(h => h.origin === 'rephrase' && h.phase === 'wave-wall'); assert.ok(blast);
  assert.ok(Math.abs(blast.n - 100 * M.great.blastShare * M.rephrase.echoShare) < 1e-9); assert.equal(blast.proc, false);
});
test('a crescent body radius cannot reach a foe through an adjacent wall', () => {
  const g = arena({ uses: 1 }); g.wall = 2; const beyond = foe(g, 2), near = foe(g, 1, .6); moonbeamPress(g); run(g, .6);
  assert.equal(beyond.hp, 10000); assert.ok(near.hp < 10000); assert.ok(!g.hits.some(h => h.id === beyond.id));
});
test('incoming lethal blow can use a live same-frame stance, never a corpse or later frame', () => {
  const g = arena(); hold(g, full + .01); g.player.hp = -10;
  assert.equal(moonbeamCounterOpen(g, g.time), false); assert.equal(moonbeamCounterOpen(g, g.time, true), true);
  assert.equal(moonbeamCounterOpen(g, g.time + 1, true), false); run(g, .01); assert.equal(moonbeamCounterOpen(g, g.time, true), false);
});
test('one next-charge intent buffers through flurry/recovery without cancelling its contacts or auto-repeating', () => {
  const g = arena(); foe(g); hold(g, .45); release(g);
  assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), true);
  assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), false);
  run(g, .2, true); assert.ok(g.moonbeam.buffer); assert.equal(g.moonbeam.hold, null);
  assert.ok(g.hits.filter(h => h.phase.startsWith('flurry')).length >= 2);
  run(g, .15, true); assert.equal(g.moonbeam.buffer, null); assert.ok(g.moonbeam.hold.elapsed >= .3);
  assert.equal(g.hits.filter(h => h.phase.startsWith('flurry')).length, 3);
  release(g); run(g, .5); const accepted = g.visuals.filter(q => q.move === 'flurry').length;
  run(g, 3, true); assert.equal(g.visuals.filter(q => q.move === 'flurry').length, accepted); assert.equal(g.player.dodgeUntil, undefined);
});
test('early-released buffered tap executes once after medium dash and uses post-admission form/power', () => {
  const g = arena({ uses: 1 }); foe(g, 1.5); hold(g, .9); release(g); assert.equal(g.save.moonbeam.uses, 1, 'the dash spends when it lands');
  assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); run(g, .05, true); release(g);
  g.moonbeamPower = () => 230; run(g, .7);
  const tap = g.visuals.find(v => v.move === 'tap-1'); assert.ok(tap); assert.equal(tap.form, 'rapier');
  assert.ok(g.moonbeam.queue.some(q => q.what === 'tap' && q.a.power === 230));
  assert.equal(g.moonbeam.buffer, null); assert.equal(g.moonbeam.hold, null); assert.equal(g.save.moonbeam.uses, 0);
  assert.equal(g.visuals.filter(v => v.move === 'tap-1').length, 1); run(g, 2, true); assert.equal(g.visuals.filter(v => v.move === 'tap-1').length, 1);
});
test('buffered full charge earns its finite window only after lawful admission', () => {
  const g = arena({ uses: 1, scale: .2 }); foe(g); moonbeamPress(g); moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack');
  run(g, .55, true); assert.ok(g.moonbeam.buffer); assert.equal(g.player.stamina, 100); assert.equal(moonbeamHud(g).charge, 1);
  run(g, .07, true); assert.equal(g.moonbeam.buffer, null); assert.ok(moonbeamCounterOpen(g)); assert.equal(g.player.stamina, 100);
  run(g, .1, true); assert.equal(g.player.stamina, 100); run(g, .15, true); assert.equal(g.player.stamina, 70);
});
test('buffer roundtrip preserves early release without manufacturing a held button or extra use', () => {
  const g = arena({ uses: 3 }); hold(g, .9); release(g); moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'); run(g, .15, true);
  const r = arena(); r.save = structuredClone(g.save); r.player = structuredClone(g.player); restoreMoonbeamRuntime(r, savedMoonbeamRuntime(g));
  foe(r, 6.5); // past the dash's endpoint blast, inside the buffered swing's reach
  assert.equal(r.moonbeam.buffer.released, true); const before = r.save.moonbeam.uses; run(r, 1, false);
  assert.equal(r.save.moonbeam.uses, before - 1); assert.equal(r.moonbeam.buffer, null); assert.equal(r.moonbeam.hold, null);
  const count = r.visuals.filter(v => v.move === 'tap-1').length; assert.equal(count, 1); run(r, 2, true); assert.equal(r.visuals.filter(v => v.move === 'tap-1').length, count);
});
test('released medium buffer keeps its last movement direction through admission and restore', () => {
  function prepared() {
    const g = arena({ uses: 3 }); hold(g, full + .02); release(g);
    assert.equal(g.moonbeam.action.mode, 'spin');
    assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), true);
    runWithMove(g, .85, true, { x: 0, y: 1 });
    tickMoonbeam(g, 0, g.time, { held: () => false });
    assert.equal(g.moonbeam.buffer.released, true);
    assert.deepEqual(g.moonbeam.buffer.move, { x: 0, y: 1 });
    runWithMove(g, .1, false, { x: -1, y: 0 });
    assert.ok(g.moonbeam.buffer, 'prior action still blocks admission');
    assert.deepEqual(g.moonbeam.buffer.move, { x: 0, y: 1 }, 'movement after release cannot retarget the buffer');
    return g;
  }
  function finish(g) {
    runWithMove(g, 1, false, null);
    assert.ok(g.player.y > 4, 'released buffer dashes along its recorded south stick');
    assert.ok(Math.abs(g.player.x - 4.5) < .05, 'only the preceding empowered dash travels east');
  }
  finish(prepared());
  const g = prepared(), raw = savedMoonbeamRuntime(g), r = arena();
  r.save = structuredClone(g.save); r.player = structuredClone(g.player); restoreMoonbeamRuntime(r, raw); finish(r);
});
test('buffer released at neutral clears earlier movement before freezing its targeting fallback', () => {
  const g = arena({ uses: 3 }); hold(g, full + .02); release(g);
  moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'); runWithMove(g, .85, true, { x: 0, y: 1 });
  g.moonbeamMoveAim = () => null; tickMoonbeam(g, 0, g.time, { held: () => false });
  assert.equal(g.moonbeam.buffer.released, true); assert.equal(g.moonbeam.buffer.move, null);
  runWithMove(g, .1, false, { x: -1, y: 0 });
  assert.equal(g.moonbeam.buffer.move, null, 'movement after release cannot replace neutral');
  runWithMove(g, 1, false, null);
  assert.ok(g.player.x > 6.5, 'neutral release falls back to east targeting after the prior east dash');
  assert.equal(g.player.y, 0);
});
test('live medium hold returning to neutral still falls back to captured targeting', () => {
  const g = arena(); g.moonbeamMoveAim = () => ({ x: 0, y: 1 });
  hold(g, .8); runWithMove(g, .1, true, null); release(g); run(g, .4);
  assert.ok(g.player.x > 2); assert.equal(g.player.y, 0);
});
test('swapping cancels buffered intent without spending its future empowered use', () => {
  const g = arena({ uses: 3 }); foe(g); moonbeamPress(g); moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'); run(g, .1, true);
  g.save.equipment.primary = { id: 'other' }; run(g, .1, true); assert.equal(g.moonbeam.buffer, null); assert.equal(g.save.moonbeam.uses, 2);
});
test('current movement stick controls any-direction light step and medium dash ahead of targeting', () => {
  const g = arena(); let direction = { x: -1, y: 0 }; g.moonbeamMoveAim = () => direction;
  hold(g, .45); release(g); direction = { x: 1, y: 0 }; run(g, .4); assert.ok(g.player.x > 1, 'current forward stick beats earlier retreat');
  const d = arena(); d.moonbeamMoveAim = () => ({ x: 0, y: 1 }); hold(d, .9); release(d); run(d, .4);
  assert.ok(d.player.y > 2); assert.equal(d.player.x, 0);
  const target = arena(); target.moonbeamMoveAim = () => null; hold(target, .9); release(target); run(target, .4); assert.ok(target.player.x > 2);
});
test('stationary rapier basics sweep twice then thrust, inheriting reach and eligibility without crossing walls', () => {
  const g = arena(), side = foe(g, 1, 1), front = foe(g, 1.3), hidden = foe(g, 1, .5, { hidden: true }), high = foe(g, 1, -.6, { high: true });
  g.moonbeamEligible = e => !e.high;
  for (let i = 0; i < 3; i++) { moonbeamPress(g); run(g, .3); }
  assert.equal(g.hits.filter(h => h.id === side.id).length, 2); assert.equal(g.hits.filter(h => h.id === front.id).length, 3);
  assert.equal(hidden.hp, 10000); assert.equal(high.hp, 10000); assert.equal(g.player.x, 0); assert.equal(g.player.y, 0);
  const reach = arena(); reach.moonbeamReach = n => n * 2; const far = foe(reach, 2, 1); moonbeamPress(reach); run(reach, .1); assert.ok(far.hp < 10000);
  const wall = arena(); wall.wall = 1; const behind = foe(wall, 1, .8); moonbeamPress(wall); run(wall, .1); assert.equal(behind.hp, 10000);
});
test('light evade grants only a brief step window with a vulnerable gap across buffered chains', () => {
  const g = arena(); hold(g, .45); release(g); moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'); run(g, .25, true);
  assert.equal(g.player.invulnerableUntil, undefined); run(g, .04, true); const first = g.player.invulnerableUntil;
  assert.ok(first > g.time && first - g.time <= M.light.invulnerability * 1000);
  run(g, .05, true); release(g); run(g, .12); assert.equal(g.player.invulnerableUntil, first); assert.ok(g.time > first, 'vulnerable before next reposition');
  run(g, .2); assert.ok(g.player.invulnerableUntil > first); const second = g.player.invulnerableUntil;
  run(g, 1, true); assert.equal(g.player.invulnerableUntil, second);
  const wall = arena(); wall.moonbeamMove = () => false; hold(wall, .45); release(wall); run(wall, .4); assert.equal(wall.player.invulnerableUntil, undefined);
});
test('empowered light keeps two crossed beams then evades in current stick direction, including its last use', () => {
  const g = arena({ uses: 1 }); foe(g, .8); let direction = { x: 1, y: 0 }; g.moonbeamMoveAim = () => direction;
  hold(g, .45); release(g); assert.equal(g.save.moonbeam.uses, 1, 'nothing spent before a beam lands'); run(g, M.contact.crossed + M.great.crossGap + .01); assert.equal(g.save.moonbeam.uses, 0);
  assert.equal(g.player.x, 0); assert.equal(g.player.y, 0); assert.equal(g.player.invulnerableUntil, undefined);
  assert.equal(g.moonbeam.shots.filter(q => q.on && q.kind === 'cross').length, 2); assert.ok(!g.moonbeam.queue.some(q => q.on && q.what === 'flurry'));
  direction = { x: 0, y: -1 }; run(g, .02); assert.ok(g.player.y < -1); assert.equal(g.player.x, 0);
  const until = g.player.invulnerableUntil; assert.ok(until > g.time); assert.ok(until - g.time <= M.light.invulnerability * 1000);
  moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'); run(g, .2, true); assert.ok(g.time > until); assert.equal(g.player.invulnerableUntil, until);
  assert.ok(g.moonbeam.buffer, 'great cadence still protects the lawful recovery');
  const blocked = arena({ uses: 2 }); blocked.moonbeamMove = () => false; hold(blocked, .45); release(blocked); run(blocked, .3);
  assert.equal(blocked.player.x, 0); assert.equal(blocked.player.invulnerableUntil, undefined);
});
test('both forms medium dash follow every stick direction without granting invulnerability', () => {
  for (const uses of [0, 2]) for (const direction of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
    const g = arena({ uses }); g.moonbeamMoveAim = () => direction; hold(g, .9); release(g); run(g, .6);
    const distance = uses ? M.great.dash : M.medium.dash;
    assert.ok(Math.abs(g.player.x - direction.x * distance) < 1e-7); assert.ok(Math.abs(g.player.y - direction.y * distance) < 1e-7);
    assert.equal(g.player.invulnerableUntil, undefined); assert.equal(g.player.dodgeUntil, undefined);
  }
});
test('full gauge is evaluated at the full threshold, and entering counter stance fixes that branch', () => {
  const filled = arena({ awake: true }); hold(filled, .5); filled.save.moonbeam.gauge = 100; run(filled, full - .5 + .01, true);
  assert.equal(filled.save.moonbeam.uses, M.uses); assert.equal(filled.moonbeam.hold, null); assert.ok(filled.visuals.some(v => v.move === 'transform'));
  const stance = arena({ awake: true }); hold(stance, full + .01); assert.equal(moonbeamCounterOpen(stance), true);
  stance.save.moonbeam.gauge = 100; run(stance, .1, true); assert.equal(stance.save.moonbeam.uses, 0); assert.equal(moonbeamCounterOpen(stance), true);
  release(stance); run(stance, .2); assert.ok(stance.moonbeam.shots.some(q => q.on && q.kind === 'auger')); assert.ok(!stance.visuals.some(v => v.move === 'transform'));
});
test('empowered light energy planes cross at right angles along one aim, overhead before horizontal', () => {
  const g = arena({ uses: 2, rephrase: true }); hold(g, .45); release(g); run(g, M.contact.crossed + .01);
  const vertical = g.moonbeam.shots.find(q => q.on && q.kind === 'cross' && q.plane === 'vertical');
  const horizontal = g.moonbeam.shots.find(q => q.on && q.kind === 'cross' && q.plane === 'horizontal');
  assert.ok(vertical && horizontal); assert.equal(vertical.dx, horizontal.dx); assert.equal(vertical.dy, horizontal.dy);
  assert.equal(vertical.dx, 1); assert.equal(vertical.dy, 0); assert.ok(vertical.x > horizontal.x);
  assert.equal(horizontal.age, 0); assert.ok(horizontal.wait > 0); assert.equal(vertical.width, M.great.crossVerticalWidth); assert.equal(horizontal.width, M.great.crossHorizontalWidth);
  run(g, M.great.crossGap + .02); assert.ok(horizontal.age > 0); assert.ok(horizontal.x > .5); assert.equal(g.save.moonbeam.uses, 2, 'a whiffed light spends nothing');
  assert.equal(vertical.returnEcho, true); assert.equal(horizontal.returnEcho, true);
  const r = arena(); r.save = structuredClone(g.save); r.player = structuredClone(g.player); restoreMoonbeamRuntime(r, savedMoonbeamRuntime(g));
  assert.equal(r.moonbeam.shots.find(q => q.on && q.plane === 'horizontal').width, M.great.crossHorizontalWidth);
});
test('completed landed empowered full attack refunds two uses once, net +1 up to ten independent of victim count or extras; a whiff nets 0', () => {
  for (const starting of [1, 5, 10]) for (const targets of [0, 3]) {
    const g = arena({ uses: starting, rephrase: true }); for (let i = 0; i < targets; i++) foe(g, 1.5 + i * .1);
    g.moonbeamEchoPlan = () => ({ copies: [{ delay: .05, share: .5 }] });
    hold(g, full + .01); release(g); assert.equal(g.save.moonbeam.uses, targets ? starting - 1 : starting, 'paid on its first windup hit; a whiff pays nothing'); run(g, 1.3);
    const expected = targets ? Math.min(M.uses, starting - 1 + M.great.fullRefund) : starting; if (targets) assert.equal(expected, Math.min(M.uses, starting + 1));
    assert.equal(g.save.moonbeam.uses, expected); assert.equal(g.moonbeam.action, null);
    run(g, 3); assert.equal(g.save.moonbeam.uses, expected, 'copies and returns cannot refund again');
  }
});
test('cancelled full attacks, missed overhold windows and medium attacks receive no refund', () => {
  for (const cancel of ['swap', 'death', 'clear', 'blocked']) {
    const g = arena({ uses: 3 }); foe(g, 1.5); hold(g, full + .01); release(g); run(g, .3);
    if (cancel === 'swap') g.save.equipment.primary = { id: 'other' };
    else if (cancel === 'death') g.player.hp = 0;
    else if (cancel === 'clear') clearMoonbeam(g);
    else g.moonbeamBlocked = () => true;
    run(g, 2); assert.equal(g.save.moonbeam.uses, 2, cancel);
  }
  const held = arena({ uses: 3 }); foe(held, 1.5); hold(held, full + M.hold.safe + .01); run(held, 2); assert.equal(held.save.moonbeam.uses, 2);
  const medium = arena({ uses: 3 }); foe(medium, 1.5); hold(medium, .9); release(medium); run(medium, 2); assert.equal(medium.save.moonbeam.uses, 2);
});
test('full completion refund survives a reload immediately before the endpoint and a paid receipt never replays', () => {
  const g = arena({ uses: 1 }); foe(g, 1.5); hold(g, full + .01); release(g); run(g, M.great.spin + .3);
  assert.equal(g.moonbeam.action.mode, 'dash'); assert.equal(g.save.moonbeam.uses, 0);
  const raw = savedMoonbeamRuntime(g), r = arena(); r.save = structuredClone(g.save); r.player = structuredClone(g.player); restoreMoonbeamRuntime(r, raw);
  run(g, .2); run(r, .2); assert.equal(g.save.moonbeam.uses, 2); assert.equal(r.save.moonbeam.uses, 2); assert.equal(g.player.x, r.player.x);
  const settled = savedMoonbeamRuntime(r), again = arena(); again.save = structuredClone(r.save); again.player = structuredClone(r.player); restoreMoonbeamRuntime(again, settled); run(again, 2); assert.equal(again.save.moonbeam.uses, 2);
  raw.action.fullRefundPaid = true; const paid = arena(); paid.save = structuredClone(r.save); paid.player = structuredClone(r.player); restoreMoonbeamRuntime(paid, raw); run(paid, .2); assert.equal(paid.save.moonbeam.uses, 2);
});
test('a next charge buffered behind the final empowered full attack sees the refunded empowered form', () => {
  const g = arena({ uses: 1 }); foe(g, 1.5); hold(g, full + .01); release(g); moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack');
  run(g, 1.03, true); assert.equal(g.moonbeam.action, null); assert.equal(g.save.moonbeam.uses, 2);
  run(g, .01, true); assert.ok(g.moonbeam.hold); assert.equal(g.moonbeam.hold.a.form, 'great');
});
test('real Game full-action dispatch and snapshot receipt refund the last use only at completion', async () => {
  const { arena: realArena, frame: realFrame, run: realRun } = await import('./gourd-helpers.ts');
  const { moonbeamItem } = await import('../src/moonbeam-find.ts');
  const { g, s, clock } = realArena({ foes: 1 }); // landed: a whiffed full charge spends nothing and earns no receipt
  s.equipment.primary = { ...moonbeamItem(s), awakened: { resonance: 'wildfire', version: 1 } }; s.moonbeam.uses = 1;
  realFrame(g, clock, 'attack', 'attack'); realRun(g, clock, 1500, 'attack'); realFrame(g, clock);
  assert.equal(s.moonbeam.uses, 0); assert.equal(g.moonbeam.action.mode, 'spin');
  realRun(g, clock, 950); assert.equal(g.moonbeam.action.mode, 'dash');
  const snapshot = g.exportSnapshot(clock.t); assert.equal(snapshot.session.playerRuntime.moonbeam.action.fullRefundEligible, true);
  assert.equal(snapshot.session.playerRuntime.moonbeam.action.fullRefundPaid, false);
  restoreMoonbeamRuntime(g, snapshot.session.playerRuntime.moonbeam); realRun(g, clock, 400);
  assert.equal(s.moonbeam.uses, 2); assert.equal(g.moonbeam.action, null);
  const done = g.exportSnapshot(clock.t); restoreMoonbeamRuntime(g, done.session.playerRuntime.moonbeam); realRun(g, clock, 1200); assert.equal(s.moonbeam.uses, 2);
});
