// The Bender's Gourd's press (benders-gourd.ts): fists on the press, the one-two spreading over a pack, the buffered press, the
// ward at the grace, the tiers (at 60 and 30 fps), the vortex's cooldown capping the charge, Gathered Breath's floor, walls,
// the Tide Fist (slam and dragged punch) and the clap's windows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD, gourdTierTimes, tideShare, clapWindow, clapShare, wardPerfectMs, liveRipples } from '../src/benders-gourd.ts';
import { MAGIC_DAMAGE_SOURCES } from '../src/weapon-arts.ts';
import { WEAPON_SCALING, primaryProfile, isValidItem, primaryCarryKind } from '../src/items.ts';
import { arena, frame, run, hold, lost, foe } from './gourd-helpers.ts';

const G = BENDERS_GOURD;

test('identity: a magic primary scaling with Focus; every number in the table; its own route through Transpose', () => {
  assert.equal(G.damageType, 'magic'); assert.equal(WEAPON_SCALING['benders-gourd'], 'magic'); assert.equal(MAGIC_DAMAGE_SOURCES['benders-gourd'], 'own');
  const { s } = arena(); assert.equal(primaryProfile(s.equipment.primary).shape, 'gourd'); assert.equal(isValidItem(s.equipment.primary), true);
  assert.equal(primaryCarryKind(s.equipment.primary), 'ascetic', 'nothing in hand in Close View');
  assert.ok(Object.isFrozen(G) && Object.isFrozen(G.fist) && Object.isFrozen(G.slipstream.through));
  assert.equal(G.ward.ms, 500); assert.equal(G.ward.perfectMs, 220); assert.equal(G.ward.recharge, 1.6); assert.equal(G.soakedFreeze, 1.5);
});

test('pure rules: tier times, Gathered Breath never squeezes the medium band below minWidth; the Tide Fist and clap shares', () => {
  assert.deepEqual(gourdTierTimes(1), { medium: G.tiers.medium, full: G.tiers.full });
  const q = gourdTierTimes(.2); assert.ok(Math.abs(q.full - q.medium - G.tiers.minWidth) < 1e-12, 'the floor'); assert.ok(q.medium < G.tiers.medium);
  assert.equal(tideShare(G.tiers.medium, G.tiers.medium, G.tiers.full), G.tide.share[0]); assert.equal(tideShare(5, G.tiers.medium, G.tiers.full), G.tide.share[1]);
  assert.equal(clapWindow(.5), 'perfect'); assert.equal(clapWindow(.2), 'early'); assert.equal(clapWindow(.2, 1, true), 'auto'); assert.equal(clapWindow(.35, 2), 'perfect', 'widened');
  assert.equal(clapShare('perfect'), G.clap.perfectShare); assert.ok(clapShare('perfect') > clapShare('auto') && clapShare('auto') > clapShare('early'));
  assert.equal(wardPerfectMs(1), 220); assert.equal(wardPerfectMs(9), G.ward.ms, 'never past the ward');
});

test('a tap throws a fist on the press, left then right; it lands on the target and sets the cadence', () => {
  const { g, clock } = arena();
  frame(g, clock, 'attack'); assert.equal(liveRipples(g), 1); const first = g.gourd.ripples.find((r) => r.on).hand;
  assert.ok(Math.abs(g.player.attackReadyAt - (clock.t - 1000 / 60 + G.fist.cadenceMs)) < 1, 'the cadence');
  run(g, clock, 400); assert.ok(lost(g) > 0, 'landed');
  frame(g, clock, 'attack'); const second = g.gourd.ripples.find((r) => r.on && r.phase === 'run').hand; assert.equal(second, -first, 'the other hand');
});

test('the one-two spreads over a pack: the next fist takes another foe within the angle', () => {
  const { g, clock } = arena({ foes: 2, foeAt: 2.5 }); g.enemies[1].y = 10.9;
  frame(g, clock, 'attack'); run(g, clock, 320); frame(g, clock, 'attack'); run(g, clock, 400);
  assert.ok(g.enemies.every((e: any) => e.hp < e.maxHp), `both struck: ${g.enemies.map((e: any) => e.maxHp - e.hp)}`);
});

test('mashing never raises the ward; a press inside the buffer is thrown when ready (even let go first)', () => {
  const { g, clock } = arena();
  for (let i = 0; i < 60; i++) { frame(g, clock, i % 3 === 0 ? 'attack' : null, i % 3 === 0 ? 'attack' : null); }
  assert.ok(!(g.gourdWardUntil > 0), 'no ward from mashing');
  const B = arena(); frame(B.g, B.clock, 'attack'); const ready = B.g.player.attackReadyAt;
  run(B.g, B.clock, G.fist.cadenceMs - 100); frame(B.g, B.clock, 'attack'); assert.equal(B.g.gourd.owed, 1, 'buffered');
  run(B.g, B.clock, 150); assert.equal(B.g.gourd.owed, 0); assert.ok(B.g.player.attackReadyAt > ready, 'the buffered fist was thrown');
});

test('the hold raises the ward at the grace: it outlives an early release and ends at .5 s; the charge goes on under it', () => {
  const { g, clock } = arena();
  frame(g, clock, 'attack', 'attack'); run(g, clock, 200, 'attack'); const until = g.gourdWardUntil;
  assert.ok(until > clock.t, 'the ward is up'); assert.ok(Math.abs(g.gourdPerfectUntil - (until - G.ward.ms + G.ward.perfectMs)) < 1e-6, 'the perfect part first');
  frame(g, clock); assert.equal(g.gourdWardUntil, until, 'let go: the ward stays'); run(g, clock, 400); assert.ok(clock.t > until && g.gourdWardUntil === until);
  assert.equal(g.gourdWardReadyAt, until + G.ward.recharge * 1000, 'its recharge from its end');
  const B = arena(); frame(B.g, B.clock, 'attack', 'attack'); run(B.g, B.clock, (G.hold.grace + G.tiers.medium) * 1000 + 40, 'attack');
  assert.equal(B.g.gourd.press.tier, 1, 'the Tide Fist is armed while the ward is up'); assert.ok(B.g.gourdWardUntil > B.clock.t);
});

test('the tiers come at the same held time at 60 and 30 fps; the vortex erupts at the full point', () => {
  for (const dt of [1 / 60, 1 / 30]) {
    const { g, clock } = arena(); let t1 = NaN, t2 = NaN; const t0 = clock.t;
    frame(g, clock, 'attack', 'attack', { dt });
    for (let i = 0; i < 90 && Number.isNaN(t2); i++) { frame(g, clock, null, 'attack', { dt }); const k = g.gourd.press.tier; if (k >= 1 && Number.isNaN(t1)) t1 = g.lastUpdateNow - t0; if (k === 2) t2 = g.lastUpdateNow - t0; } // in the frames' own time from the press frame
    assert.ok(Math.abs(t1 / 1000 - (G.hold.grace + G.tiers.medium)) <= dt + 1e-6, `medium at ${t1} (dt ${dt})`);
    assert.ok(Math.abs(t2 / 1000 - (G.hold.grace + G.tiers.full)) <= dt + 1e-6, `full at ${t2} (dt ${dt})`);
    assert.equal(g.gourd.vortex.on, true, 'erupted');
  }
});

test('on cooldown the vortex never comes: the charge stops at the medium band\'s top and the release is a Tide Fist', () => {
  const { g, clock } = arena(); g.gourdVortexReadyAt = 1e12;
  hold(g, clock, 2000); assert.equal(g.gourd.vortex.on, false); assert.ok(g.gourd.tide.life > 0, 'a Tide Fist'); assert.ok(lost(g) > 0);
});

test('walls stop the water: a fist rises at the wall and the foe behind it is untouched; the Tide Fist too', () => {
  const { g, clock } = arena(); for (const t of g.map.tiles) if (t.x === 11) t.blocked = true;
  frame(g, clock, 'attack'); run(g, clock, 500); assert.equal(lost(g), 0, 'the fist stopped at the wall');
  const r = g.gourd.ripples.find((q: any) => q.seq); assert.ok(r.x < 11, `it stopped short (${r.x})`);
  g.gourdVortexReadyAt = 1e12; hold(g, clock, 800); assert.equal(lost(g), 0, 'the Tide Fist stopped too');
});

test('the Tide Fist slams round the target by default and punches the first foe on a drag; neither drags an anchored foe', () => {
  const { g, clock } = arena({ foes: 2 }); g.enemies[1].x = 10; g.enemies[1].y = 7.5; g.gourdVortexReadyAt = 1e12;
  hold(g, clock, 700); assert.ok(g.enemies[0].hp < g.enemies[0].maxHp && g.enemies[1].hp === g.enemies[1].maxHp, 'the slam on the aimed foe');
  const before = g.enemies[1].hp; run(g, clock, 400);
  frame(g, clock, 'attack', 'attack', { drag: { x: 0, y: -60 } }); run(g, clock, 700, 'attack', { drag: { x: 0, y: -60 } }); frame(g, clock);
  assert.equal(g.gourd.tide.punch, true, 'dragged: a punch'); assert.ok(g.enemies[1].hp < before, 'the foe on the drag\'s line');
  const B = arena({ kind: 'ashling' }); B.g.enemies[0].elite = true; B.g.gourdVortexReadyAt = 1e12; const x0 = B.g.enemies[0].x; hold(B.g, B.clock, 700);
  assert.ok(Math.abs(B.g.enemies[0].x - x0) < 1e-3, 'an anchored foe holds its ground'); assert.ok(lost(B.g) > 0);
});

test('the clap: let go in the perfect band for the perfect clap; early is weaker; at the cap it claps itself; then the cooldown', () => {
  const at = (ms: number) => { const { g, clock } = arena(); hold(g, clock, ms); run(g, clock, 1200); return { g, kind: g.gourd.clap.kind, dmg: lost(g) }; };
  const perfect = at((G.hold.grace + G.tiers.full + .5) * 1000), early = at((G.hold.grace + G.tiers.full + .1) * 1000), auto = at(3000);
  assert.equal(perfect.kind, 'perfect'); assert.equal(early.kind, 'early'); assert.equal(auto.kind, 'auto');
  assert.ok(perfect.dmg > auto.dmg && perfect.dmg > early.dmg, `${perfect.dmg} ${auto.dmg} ${early.dmg}`);
  assert.ok(perfect.g.gourdVortexReadyAt > perfect.g.lastUpdateNow, 'on cooldown');
});

test('a dodge cancels the charge and drops the ward; the gourd put away clears everything', () => {
  const { g, clock } = arena(); frame(g, clock, 'attack', 'attack'); run(g, clock, 300, 'attack');
  g.player.dodgeUntil = clock.t + 300; frame(g, clock, null, 'attack'); assert.equal(g.gourd.press.on, false); assert.ok(g.gourdWardUntil <= clock.t);
  frame(g, clock, 'attack'); g.save.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6, property: 'steady' }; frame(g, clock);
  assert.equal(liveRipples(g), 0);
  void foe;
});
