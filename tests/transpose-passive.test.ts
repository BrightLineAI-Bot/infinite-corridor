// Tim, 2026-11-30: "The Transpose passive doesn't seem to be working consistently. I hit an enemy 3 times with Transpose
// enabled, then I hold the attack button, and it won't create the Transpose puddle/sigil on the ground."
// Root cause: a weapon art is armed by accepted presses (weapon-arts.ts noteArtPress). A press inside the primary's cadence
// (PRIMARY_PRESS.ms, 420 ms for the Salvage Blade) vanished in Standard View, and a press 104-120 ms early in Close View often
// fell between frames of its buffer window. So at an ordinary tapping pace the art was one press short when the hold began:
// the hold charged nothing and no seal was set. Now a press still held waits for the weapon (PRIMARY_PRESS.heldWaitMs) and the
// buffer keeps a press whose weapon came ready inside the frame. These tests drive the real game loop (Game.update with a
// button-like input) for every primary, in both views: three presses, then a held press, then let go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, PRIMARY_PRESS } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { normalizeSockets, socketGlyph } from '../src/glyphs.ts';
import { drawRangedEffects } from '../src/combat-visuals.ts';
import { drawTransposeGround } from '../src/weapon-arts.ts';
import { WEAPON_ARTS } from '../src/weapon-arts.ts';
import { ACTION_MOTION } from '../src/action-motion.ts';

const WEAPONS = {
  'verge-cleaver': () => ({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] }),
  'cinder-pike': () => ({ id: 'primary-cinder-pike', name: 'Cinder Pike', slot: 'primary', power: 10, property: 'reach', tier: 'rare', affixes: [] }),
  'fourfold-daggers': () => ({ id: 'primary-fd-test', name: 'Fourfold Daggers', slot: 'primary', power: 10, property: 'paired', tier: 'rare', affixes: [] }),
  'iron-fists': () => ({ id: 'primary-if-test', name: 'Iron Fists', slot: 'primary', power: 10, property: 'brawler', tier: 'rare', affixes: [] }),
  'salvage-blade': () => ({ id: 'primary-sb-test', name: 'Salvage Blade', slot: 'primary', power: 10, property: 'steady', tier: 'rare', affixes: [] }),
  'drivers-whip': () => ({ id: 'primary-dw-test', name: "Driver's Whip", slot: 'primary', power: 10, property: 'lash', tier: 'rare', affixes: [] }),
};
const ART_OF = { 'verge-cleaver': 'lava-slash', 'fourfold-daggers': 'blade-stream', 'cinder-pike': 'cinder-javelin', 'iron-fists': 'ki-blast', 'salvage-blade': 'transpose', 'drivers-whip': 'breach' };
const FPS = 60, frames = (ms) => Math.max(1, Math.round(ms * FPS / 1000));

// Standard View: an open dungeon floor. Close View: the combat-assets lab floor with Close View on (its interior rule holds).
function arena(weapon, view, { echo = false, passives = [`field:${ART_OF[weapon]}`] } = {}) {
  let g, s;
  if (view === 'close') {
    g = createLabFixture({ lab: 'combat-assets', scenario: 'blade-spark-ashling', now: 100000 }).game; s = g.save;
    s.closeView = true; s.activeWeaponSlot = 'primary';
    for (const t of g.map.tiles) { t.blocked = false; t.openAir = false; t.courtyard = false; t.pentRoof = false; t.pentBalcony = false; if (t.kind === 'yardGrass') t.kind = 'flagFloor'; }
  } else {
    s = freshSave(); s.seed = 'TRANSPOSE-PASSIVE'; g = new Game(s, 0);
    g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
    g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10 });
  }
  s.level = 15; s.equipment.primary = WEAPONS[weapon]();
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives;
  if (echo) { s.equipment.primary = normalizeSockets(s.equipment.primary); s.glyphs.echo = 1; assert.equal(socketGlyph(s, 'melee', 0, 'echo').ok, true); }
  Object.assign(g.player, { facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('ashling', g.player.x + 1.2, g.player.y), { id: 'foe', hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
  if (view === 'close') assert.equal(g.closeViewActionEligible(), true, 'Close View applies');
  const ctl = { t: view === 'close' ? 100000 : 1000, press: false, hold: false };
  // The Attack button as input.ts gives it: one consumable press, and held() while the finger is down.
  const input = { state: { x: 0, y: 0 }, consume: (k) => { if (k === 'attack' && ctl.press) { ctl.press = false; return true; } return false; }, held: (k) => k === 'attack' && ctl.hold, reset: () => {} };
  const step = (n) => { for (let i = 0; i < n; i++) { g.player.invulnerableUntil = ctl.t + 1e6; g.update(1 / FPS, input, ctl.t); ctl.t += 1000 / FPS; } };
  return { g, s, ctl, step };
}
// `n` taps (each down `downMs`, `gapMs` apart), then a held press for `holdS` s, then let go. Watches the art's charge.
function tapsThenHold(A, { n = 3, downMs = 80, gapMs = 300, holdS = 1.15 } = {}) {
  const { ctl, step, g } = A; let charged = false, cyclone = false;
  for (let i = 0; i < n; i++) { ctl.press = true; ctl.hold = true; step(frames(downMs)); ctl.hold = false; step(frames(gapMs - downMs)); }
  ctl.press = true; ctl.hold = true;
  for (let i = 0; i < frames(holdS * 1000); i++) { step(1); if (g.weaponArts?.hold?.on) charged = true; if (g.cycloneHeel) cyclone = true; }
  ctl.hold = false; step(2);
  return { charged, cyclone, K: g.weaponArts };
}
// A canvas stand-in that counts what is drawn (no DOM in node).
function recorder() {
  const calls = { arc: 0 }, noop = () => {}, grad = { addColorStop: noop };
  return { calls, ctx: new Proxy({ canvas: { width: 800, height: 600 } }, { get(t, k) { if (k in t) return t[k]; if (k === 'arc') return () => { calls.arc++; }; if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad; if (k === 'measureText') return () => ({ width: 10 }); return noop; }, set(t, k, v) { t[k] = v; return true; } }) };
}
// The seal is a ground decal since 2026-12-16 (weapon-arts.ts drawTransposeGround, the renderer's ground pass in both views): the
// ground pass and the effects pass together.
const sealArcs = (g, view) => { const r = recorder(); drawTransposeGround(r.ctx, g, 40); drawRangedEffects(r.ctx, g, 800, 600, view === 'close' ? new Set() : null); return r.calls.arc; };

test('the held press waits: a data-table number, longer than every primary cadence it covers', () => {
  assert.equal(PRIMARY_PRESS.ms, 420); assert.equal(PRIMARY_PRESS.heldWaitMs, 1000);
  assert.ok(PRIMARY_PRESS.heldWaitMs > PRIMARY_PRESS.ms + ACTION_MOTION.attackBufferMs);
});

for (const view of ['standard', 'close']) {
  for (const gapMs of [300, 450]) {
    test(`Transpose (${view} view, taps ${gapMs} ms apart): three hits, hold, let go: the seal is set, drawn and buffs`, () => {
      const A = arena('salvage-blade', view), hp = A.g.enemies[0].hp;
      const r = tapsThenHold(A, { gapMs });
      assert.ok(A.g.enemies[0].hp < hp, 'the taps hit the foe');
      assert.equal(r.charged, true, 'the hold charged the art');
      const S = r.K.seal; assert.equal(S.on, true, 'the seal is on the ground');
      assert.ok(Math.hypot(S.x - (A.g.player.x + .5), S.y - (A.g.player.y + .45)) < .01, 'under the Wayfarer');
      assert.equal(r.K.armed, false, 'the stored charge is spent'); assert.equal(r.K.presses, 0);
      assert.equal(r.K.buff, true, 'standing in it, the buff is on');
      const drawn = sealArcs(A.g, view); S.on = false; const without = sealArcs(A.g, view); S.on = true;
      assert.ok(drawn >= without + 3, `${view}: the seal is drawn (${drawn} arcs against ${without})`);
    });
  }
}

test('Transpose with Echo glyphs: Echo copies are no presses, yet three of her own taps and a hold still set the seal', () => {
  for (const view of ['standard', 'close']) { const A = arena('salvage-blade', view, { echo: true }); const r = tapsThenHold(A); assert.equal(r.K.seal.on, true, view); }
});

test('the hold begun inside the cadence is the third press: it waits, swings, arms and charges (the reported failure)', () => {
  // Taps at 250 ms on a 420 ms cadence (170 ms early, outside the 120 ms grace): the second tap is let go (no swing, no press), so after three taps only two presses
  // count, and the hold comes 300 ms after the last swing, inside the cadence. Before the fix the held press vanished too.
  const A = arena('salvage-blade', 'standard'), { g, ctl, step } = A;
  for (let i = 0; i < 3; i++) { ctl.press = true; ctl.hold = true; step(frames(80)); ctl.hold = false; step(frames(170)); } // 250 ms: earlier than Close View's grace, which Standard View now shares too
  assert.equal(g.weaponArts.presses, 2, 'a tap let go inside the cadence is still no press (mashing unchanged)');
  assert.equal(g.weaponArts.armed, false);
  ctl.press = true; ctl.hold = true; step(1);
  assert.equal(g.weaponArts.presses, 2, 'the held press waits for the weapon');
  assert.ok(g.attackBufferHoldOnly && g.attackBufferUntil > ctl.t, 'kept as a hold-only buffer');
  step(frames(PRIMARY_PRESS.ms));
  assert.equal(g.weaponArts.presses, 3, 'taken when the weapon is ready'); assert.equal(g.weaponArts.armed, true);
  step(frames(900)); assert.equal(g.weaponArts.hold.on, true, 'charging');
  ctl.hold = false; step(2); assert.equal(g.weaponArts.seal.on, true);
});

test('a held press let go before the weapon is ready is dropped; a tap inside the cadence still vanishes in Standard View', () => {
  const A = arena('salvage-blade', 'standard'), { g, ctl, step } = A;
  ctl.press = true; ctl.hold = true; step(1); ctl.hold = false; step(frames(150));
  const ready = g.player.attackReadyAt;
  ctl.press = true; ctl.hold = true; step(frames(60)); ctl.hold = false; step(frames(600));
  assert.equal(g.weaponArts.presses, 1, 'let go: nothing synthesized'); assert.equal(g.attackBufferUntil, 0);
  assert.equal(g.player.attackReadyAt, ready, 'no second swing');
});

test('Close View: a press 110 ms before the weapon is ready (a window narrower than a frame) is still taken', () => {
  const A = arena('salvage-blade', 'close'), { g, ctl, step } = A;
  ctl.press = true; ctl.hold = false; step(1); const ready = g.player.attackReadyAt, presses = g.weaponArts.presses;
  while (ctl.t < ready - 110) step(1);
  ctl.press = true; step(1); assert.ok(g.attackBufferUntil > 0, 'buffered');
  step(frames(200)); assert.equal(g.weaponArts.presses, presses + 1, 'the buffered press swung once');
  step(frames(600)); assert.equal(g.weaponArts.presses, presses + 1, 'and only once');
});

for (const weapon of Object.keys(WEAPONS)) {
  for (const view of ['standard', 'close']) {
    test(`${weapon} (${view} view): three taps at 300 ms and a hold release its art`, () => {
      const A = arena(weapon, view); let visuals = 0; const own = A.g.artVisual.bind(A.g); A.g.artVisual = (...a) => { visuals++; return own(...a); };
      const r = tapsThenHold(A);
      if (weapon === 'iron-fists') assert.equal(r.cyclone, true, 'the held Cyclone Heel spun');
      else { assert.equal(r.charged, true, 'charged'); if (weapon !== 'drivers-whip') assert.ok(visuals > 0, 'released with its pose'); }
      if (weapon === 'salvage-blade') assert.equal(r.K.seal.on, true);
      if (weapon === 'drivers-whip') assert.ok(visuals > 0 || r.K.armed, 'Breach blew the crippled foe, or (nothing crippled) kept the charge');
    });
  }
}

test('Transpose only with the Salvage Blade: another primary with Transpose chosen arms nothing', () => {
  for (const weapon of ['verge-cleaver', 'iron-fists', 'drivers-whip']) {
    const A = arena(weapon, 'standard', { passives: ['field:transpose'] }); const r = tapsThenHold(A);
    assert.ok(!r.K || !r.K.seal.on, weapon);
  }
});

test('bounded: holding Attack for 60 s with every press re-sent keeps one buffer slot, the pools fixed and every number finite', () => {
  const A = arena('salvage-blade', 'standard'), { g, ctl, step } = A, sizes = () => [g.weaponArts?.shots.length, g.weaponArts?.flashes.length, g.weaponArts?.streams.length].join();
  tapsThenHold(A); const before = sizes();
  ctl.hold = true; for (let i = 0; i < 60 * FPS; i++) { ctl.press = i % 7 === 0; step(1); }
  ctl.hold = false; step(2);
  assert.equal(sizes(), before);
  assert.ok([g.player.x, g.player.y, g.enemies[0].hp, g.attackBufferUntil, g.weaponArts.seal.left].every(Number.isFinite));
  assert.ok(g.weaponArts.seal.left <= WEAPON_ARTS.arts.transpose.cap + 1e-9);
});

// Tim, 2026-11-30: "Three taps arm it. If you hold the third tap after it does the hit, the glyph should appear." Taps 1 and 2
// plain (500 ms apart, each a swing), tap 3 held: that press arms the art and is the hold that charges and releases it.
function thirdTapHeld(A, { gapMs = 500, downMs = 80, holdS = 1.15 } = {}) {
  const { ctl, step, g } = A; let charged = false, cyclone = false, visuals = 0; const own = g.artVisual.bind(g); g.artVisual = (...a) => { visuals++; return own(...a); };
  const hp = g.enemies[0].hp;
  for (let i = 0; i < 2; i++) { ctl.press = true; ctl.hold = true; step(frames(downMs)); ctl.hold = false; step(frames(gapMs - downMs)); }
  ctl.press = true; ctl.hold = true;
  for (let i = 0; i < frames(holdS * 1000); i++) { step(1); if (g.weaponArts?.hold?.on) charged = true; if (g.cycloneHeel) cyclone = true; }
  ctl.hold = false; step(3);
  return { charged, cyclone, visuals, hit: g.enemies[0].hp < hp, K: g.weaponArts };
}
const releasedArt = (weapon, r) => weapon === 'iron-fists' ? r.cyclone : r.charged && (weapon === 'drivers-whip' ? (r.visuals > 0 || r.K.armed) : r.visuals > 0);
for (const weapon of Object.keys(WEAPONS)) {
  for (const view of ['standard', 'close']) {
    test(`${weapon} (${view} view): two taps, the third tap held: its art is released`, () => {
      const A = arena(weapon, view), r = thirdTapHeld(A);
      assert.equal(r.hit, true, 'the taps hit');
      assert.equal(releasedArt(weapon, r), true, `${weapon}: released (charged ${r.charged}, cyclone ${r.cyclone}, poses ${r.visuals})`);
      if (weapon === 'salvage-blade') { assert.equal(r.K.seal.on, true, 'the seal'); assert.equal(r.K.armed, false); }
    });
  }
}
test('the Iron Fists: the third tap let go is the punch it always was and arms the art; the next hold spins', () => {
  const A = arena('iron-fists', 'standard'), { g, ctl, step } = A;
  for (let i = 0; i < 3; i++) { ctl.press = true; ctl.hold = true; step(frames(80)); ctl.hold = false; step(frames(420)); }
  assert.equal(g.weaponArts.armed, true); assert.equal(g.cycloneHeel, null, 'no spin from taps');
  let spun = false; ctl.press = true; ctl.hold = true; for (let i = 0; i < frames(900); i++) { step(1); if (g.cycloneHeel) spun = true; } ctl.hold = false; step(frames(1500));
  assert.equal(spun, true); assert.equal(g.weaponArts.armed, false, 'the charge is spent');
});

// Tim, 2026-11-30: "it should work in the robot and power suit" (the power suit is the empowered robot).
const MECHS = { robot: { built: true, active: true, mode: 'robot', fuel: 100, plate: 50 }, suit: { built: true, active: true, mode: 'robot', fuel: 100, plate: 50, empowered: true } };
for (const [form, mech] of Object.entries(MECHS)) {
  for (const view of ['standard', 'close']) {
    test(`in the ${form} (${view} view): every art arms and releases, and Transpose's seal is set and drawn`, () => {
      for (const weapon of Object.keys(WEAPONS)) {
        for (const how of ['hold', 'third']) {
          const A = arena(weapon, view); A.s.mech = { ...mech }; assert.equal(A.g.mechUp(), true); assert.equal(A.g.artBlocked(A.ctl.t), false, 'not blocked');
          const r = how === 'hold' ? tapsThenHold(A, { gapMs: 500 }) : thirdTapHeld(A);
          assert.equal(weapon === 'iron-fists' ? r.cyclone : r.charged, true, `${form}/${weapon}/${how}: charged`);
          assert.ok([A.g.player.x, A.g.player.y].every(Number.isFinite));
          if (weapon === 'salvage-blade') { const S = r.K.seal; assert.equal(S.on, true, `${form}/${how}: seal`); const drawn = sealArcs(A.g, view); S.on = false; const without = sealArcs(A.g, view); S.on = true; assert.ok(drawn >= without + 3, `${form}: drawn`); assert.equal(r.K.buff, true); }
        }
      }
    });
  }
}
test('still blocked on the drone, a mount, the glider, swimming and with the tool out', () => {
  const A = arena('salvage-blade', 'standard'), g = A.g, t = A.ctl.t;
  assert.equal(g.artBlocked(t), false);
  g.save.mech = { built: true, active: true, mode: 'drone', fuel: 100, plate: 50 }; assert.equal(g.artBlocked(t), true, 'drone'); g.save.mech = { built: true, active: false, mode: 'robot' };
  g.glide = { z: 1, vx: 0, vy: 0, vz: 0 }; assert.equal(g.artBlocked(t), true, 'glider'); g.glide = null;
  g.swimming = true; assert.equal(g.artBlocked(t), true, 'swimming'); g.save.mech = { built: true, active: true, mode: 'robot', fuel: 100, plate: 50 }; assert.equal(g.artBlocked(t), false, 'the robot wading'); g.swimming = false; g.save.mech = { built: true, active: false, mode: 'robot' };
  g.save.activeWeaponSlot = 'secondary'; assert.equal(g.artBlocked(t), true, 'tool out'); g.save.activeWeaponSlot = 'primary';
  assert.equal(g.artBlocked(t), false);
});
