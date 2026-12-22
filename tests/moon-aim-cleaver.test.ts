// MOON_AIM (Tim, 2026-12-22, r1374: "something is going on with my Moon Phase. It's not targeting: it's always targeting down...
// Just let it work like the Verge Cleaver"). The Moon Phase took its aim from its own path (heldAimNow, then gourdAim), not the
// swing's: a lock up to 16 tiles away won over the foe beside her, a tapped ground aim (the reticle's 1.2 s) won over both, and a
// charge let go while the stick moved went along the stick past every foe. Each case below sends the old Moon Phase down (the
// lock, the tap and the walk are all below her) while the Verge Cleaver, in the same place, swings at the foe beside her. Now the
// Moon Phase takes the swing's pick (Game.moonbeamAimNow: a lock in reach, else a foe in reach, else the stick). And since release
// 1365 the robot and the power suit fall off every terrace: a fall blocked the Moon Phase (artBlocked), so its presses were lost
// in the air, where the Cleaver swings. Synthetic journeys only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { arena, foe, frame, run, hold, lost } from './gourd-helpers.ts';

const CLEAVER = { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, basePower: 10, upgradeRank: 0, property: 'steady', glyphs: [null] };
const down = (d: any) => !!d && d.y > .7;
const angle = (a: any, b: any) => Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y))))) * 180 / Math.PI;

// One of each weapon in the same place: her at (10, 10), the foe beside her to the right, the stick last pointing down.
function room(weapon: 'moon' | 'cleaver', view: 'standard' | 'close') {
  const r: any = arena({ foeAt: 30 }), { g, s } = r;
  s.equipment.primary = weapon === 'moon' ? moonbeamItem(s) : { ...CLEAVER }; g.player.attackReadyAt = 0;
  if (view === 'close') { s.closeView = true; g.riftAimView = () => true; g.riftAimYaw = () => -Math.PI / 2; } // Close View's aim basis (screen up is the view's facing), as the Rift Step tests stand it in
  g.enemies = [foe('ashling', 11.3, 10, 'beside', 5000)]; s.lastAim = { x: 0, y: 1 }; g.player.facing = 'down';
  const aims: any[] = [], vis = g.moonbeamVisual.bind(g);
  g.moonbeamVisual = (move: string, now: number, d: any, ...rest: any[]) => { if (move !== 'hold') aims.push({ move, x: d.x, y: d.y }); return vis(move, now, d, ...rest); };
  return { ...r, aims };
}
// Where the weapon's blow went: the Moon Phase's first move, the Cleaver's swing (player.meleeAim, primaryAttack's wrapper).
const struck = (r: any, weapon: string) => weapon === 'moon' ? r.aims[0] : r.g.player.meleeAim;

const SETUPS: Record<string, (r: any) => void> = {
  // A lock on a foe eight tiles below (past the swing's reach), the stick at rest: a tap.
  'a far lock below, at rest': (r) => { r.g.enemies.push(foe('ashling', 10, 18, 'far-below', 5000)); r.g.lockTarget('far-below'); r.g.noteLockSeen(); run(r.g, r.clock, 50); frame(r.g, r.clock, 'attack'); run(r.g, r.clock, 400); },
  // A tap on the ground below her (aimAt: the reticle's aim for the next Tool or Spell), then Attack.
  'a ground tap below, then Attack': (r) => { run(r.g, r.clock, 50); r.g.aimAt(10.5, 14); frame(r.g, r.clock, 'attack'); run(r.g, r.clock, 400); },
  // Walking down past her with the button held, let go while still walking (a short charge: the light step).
  'walking down, a charge let go': (r) => { const move = { x: 0, y: 1 }; run(r.g, r.clock, 50, null, { move }); if (r.aims) r.aims.length = 0; hold(r.g, r.clock, 300, { move }); run(r.g, r.clock, 400, null, { move }); },
  // The same, with a lock on the foe beside her (in reach): the lock steers both.
  'walking down, a lock beside her': (r) => { r.g.lockTarget('beside'); r.g.noteLockSeen(); const move = { x: 0, y: 1 }; run(r.g, r.clock, 50, null, { move }); hold(r.g, r.clock, 300, { move }); run(r.g, r.clock, 400, null, { move }); },
};

for (const view of ['standard', 'close'] as const) for (const [name, act] of Object.entries(SETUPS)) {
  test(`${view} view, ${name}: the Moon Phase goes at the foe beside her, as the Verge Cleaver does, not down`, () => {
    const out: any = {};
    for (const weapon of ['cleaver', 'moon'] as const) { const r = room(weapon, view); act(r); out[weapon] = { d: struck(r, weapon), lost: lost(r.g) }; }
    assert.ok(out.cleaver.d && !down(out.cleaver.d) && out.cleaver.d.x > .5, `the Cleaver swings at the foe (${JSON.stringify(out.cleaver.d)})`);
    assert.ok(out.moon.d, 'the Moon Phase moved');
    assert.ok(!down(out.moon.d), `the Moon Phase is not sent down (${JSON.stringify(out.moon.d)})`);
    assert.ok(angle(out.moon.d, out.cleaver.d) < 30, `the Moon Phase goes the Cleaver's way (${JSON.stringify(out.moon.d)} vs ${JSON.stringify(out.cleaver.d)})`);
    assert.ok(out.moon.lost > 0 && out.cleaver.lost > 0, `both struck the foe (moon ${out.moon.lost}, cleaver ${out.cleaver.lost})`);
  });
}

test('the shared pick: with no foe or lock in reach, the Moon Phase and the Cleaver both use the stick; a lock in reach steers both', () => {
  for (const weapon of ['cleaver', 'moon'] as const) {
    const r = room(weapon, 'standard'); r.g.enemies[0].x = 25; r.s.lastAim = { x: -1, y: 0 };
    run(r.g, r.clock, 50); frame(r.g, r.clock, 'attack'); run(r.g, r.clock, 300);
    assert.ok(struck(r, weapon).x < -.99, `${weapon}: along the stick (${JSON.stringify(struck(r, weapon))})`);
  }
  const m = room('moon', 'standard'); m.g.enemies.push(foe('ashling', 10, 11.2, 'below', 5000)); m.g.lockTarget('below');
  assert.ok(m.g.moonbeamAimNow().y > .99, 'a lock in reach wins over the foe to the right'); assert.ok(m.g.moonbeamAim({ x: 1, y: 0 }).y > .99, 'and steers the action');
  m.g.enemies[1].y = 18; assert.ok(m.g.moonbeamAimNow().x > .99, 'the same lock out of reach does not (the foe beside her does)');
  assert.ok(m.g.moonbeamAim({ x: 1, y: 0 }).x > .99, 'nor turns an action');
  assert.equal(m.g.moonbeamPick() !== null, true); m.g.enemies[0].x = 25; m.g.lockTarget(null); assert.equal(m.g.moonbeamPick(), null, 'nothing in reach: no pick');
});

test('the Moon Phase strikes in a fall, as the Verge Cleaver swings (the robot falls off every terrace since 1365)', () => {
  for (const weapon of ['cleaver', 'moon'] as const) for (const mech of [false, true]) {
    const r = room(weapon, 'standard'), { g, s } = r;
    if (mech) { s.mech = { built: true, active: true, plate: 15, fuel: 3, cooldown: 0, empowered: true }; assert.equal(g.mechUp(), true); }
    g.map.landscape = { v: 1 }; for (const t of g.map.tiles) t.elev = 0; run(g, r.clock, 50);
    g.beginFall(1.5, 0); assert.ok(g.fall && g.fallApplies(), `${weapon}${mech ? ' (suit)' : ''}: in a fall`);
    g.beginFall(1.5, 0); frame(g, r.clock, 'attack'); assert.ok(g.fall, 'the press is in the air');
    for (let i = 0; i < 30; i++) frame(g, r.clock);
    assert.ok(lost(g) > 0, `${weapon}${mech ? ' (suit)' : ''}: the press in the air struck the foe beside her`);
  }
});

test('the Greatbow and the Compass keep the art\'s fall block; the Moon Phase\'s other blocks stay', () => {
  const r = room('moon', 'standard'), { g } = r; g.map.landscape = { v: 1 }; for (const t of g.map.tiles) t.elev = 0; run(g, r.clock, 50);
  g.beginFall(3, 0); assert.equal(g.moonbeamBlocked(), false, 'a fall does not block the Moon Phase');
  assert.equal(g.greatbowBlocked(), true); assert.equal(g.compassBlocked(), true);
  g.fall = null; g.player.dodgeUntil = (g.lastUpdateNow || 0) + 500; assert.equal(g.moonbeamBlocked(), true, 'a dodge still does');
});

test('Rift Step\'s aim mode is untouched: the camera aim lives only while Close View shows it, and a held armed aim waits; the Moon Phase ignores it', () => {
  const r = room('moon', 'standard'), { g } = r;
  assert.equal(g.aimCameraLive(), false, 'no camera aim in the standard view'); assert.equal(g.aimCameraPoint(5), null);
  g.riftAim = { left: .05, action: 'spellA', held: true, drag: null, preview: null, due: 1 };
  run(g, r.clock, 300, 'spellA'); assert.ok(g.riftAim && g.riftAim.left > 0, 'held, the armed aim does not run out (1362)');
  g.riftAim.held = false; run(g, r.clock, 200); assert.equal(g.riftAim, null, 'let go, it lapses as before');
  frame(g, r.clock, 'attack'); run(g, r.clock, 300); assert.ok(r.aims[0] && r.aims[0].x > .9, `the Moon Phase still goes at the foe (${JSON.stringify(r.aims[0])})`);
});
