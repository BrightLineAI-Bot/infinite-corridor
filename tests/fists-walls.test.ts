// Iron Fists stop at walls (game.ts fistReaches; Tim, 2026-12-07: the fists kept hitting a Thunderhorn across a blocked wall
// column while the Nunchaku's slash stopped at it). A punch, charged or tapped, the uppercut, the awakened kick, the Cyclone
// Heel's turns and every afterimage copy reach a foe only when no blocked tile (quandrixOpen) stands on the line from the
// Wayfarer's centre to the foe's. Open ground, and a foe on her side of a wall, are struck exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatant } from '../src/combat.ts';
import { IRON_FISTS as F, rhythmStacks } from '../src/brawler-spells.ts';
import { NUNCHAKU } from '../src/tool-nunchaku.ts';
import { arena, frame, run, fists, lost } from './nunchaku-helpers.ts';

const HOLD = (F.tapGrace + F.perfect[0]) * 1000 + 1, L = NUNCHAKU.link;
// Wayfarer at (10, 10) aiming right; the foe on her row at `foeX`; `wallAt`: a blocked column at that x, top to bottom.
function setup({ wallAt = null as number | null, foeX = 11.75, kind = 'ashling', awakened = false, echoes = 0 } = {}) {
  const primary = { ...fists(10, awakened), ...(echoes ? { glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, 3) } : {}) };
  const A = arena({ primary });
  if (wallAt != null) for (const t of A.g.map.tiles) if (t.x === wallAt) { t.blocked = true; t.kind = 'rock'; }
  if (kind !== 'ashling') A.g.enemies = [Object.assign(createCombatant(kind, foeX, 10), { id: 'foe0', hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
  A.g.enemies[0].x = foeX;
  return A;
}
const gate = (g: any) => g.fistRecoverUntil || 0;
// A tapped step as soon as its gate opens, then its contact and a little after.
function tap(g: any, clock: any) {
  while (clock.t < gate(g)) frame(g, clock);
  const was = g.fistBeat; frame(g, clock, 'attack');
  for (let i = 0; i < 30 && g.fistBeat === was; i++) frame(g, clock);
  run(g, clock, 150);
}
// A charged step let go in its perfect window, then its contact.
function charged(g: any, clock: any) {
  while (clock.t < gate(g)) frame(g, clock);
  frame(g, clock, 'attack', 'attack'); assert.ok(g.fistCharge, 'a charge starts'); const start = g.fistCharge.start;
  while (g.fistCharge && clock.t - start < HOLD) frame(g, clock, null, 'attack');
  for (let i = 0; i < 12; i++) frame(g, clock);
  run(g, clock, 100);
}
const kindsMade = (g: any, seen: Set<string>, out: string[]) => { for (const e of g.effects) if (!seen.has(e.id)) { seen.add(e.id); out.push(e.kind + (e.fistEcho ? ':echo' : '')); } };

test('tapped punches: the cross, the jab and the uppercut never strike a foe behind a wall; open ground and her side of the wall still do', () => {
  { const { g, clock } = setup({ wallAt: 11 }); const seen = new Set<string>(), made: string[] = [];
    for (let i = 0; i < 6; i++) { tap(g, clock); kindsMade(g, seen, made); }
    assert.ok(made.includes('iron-fist') && made.includes('fist-uppercut'), `the steps were thrown (${made})`);
    assert.equal(lost(g), 0, 'behind the wall: no damage'); }
  { const { g, clock } = setup(); let before = 0;
    for (let i = 0; i < 6; i++) { tap(g, clock); assert.ok(lost(g) > before, `open ground: step ${i + 1} lands`); before = lost(g); } }
  { const { g, clock } = setup({ wallAt: 12, foeX: 11.1 }); let before = 0; // touching the wall, on her side
    for (let i = 0; i < 6; i++) { tap(g, clock); assert.ok(lost(g) > before, `her side of the wall: step ${i + 1} lands`); before = lost(g); } }
});

test('open ground is unchanged: the same blows, the same damage, with a wall elsewhere on the map', () => {
  const trace = (wallAt: number | null) => { const { g, clock } = setup({ wallAt }); const out: number[] = []; for (let i = 0; i < 6; i++) { tap(g, clock); out.push(lost(g)); } return out; };
  assert.deepEqual(trace(20), trace(null), 'a wall that is not between them changes nothing');
});

test('a charged (perfect) punch: no damage and no Perfect Rhythm stacks through a wall; in open ground both', () => {
  { const { g, clock } = setup({ wallAt: 11 }); charged(g, clock); charged(g, clock);
    assert.equal(lost(g), 0, 'behind the wall'); assert.equal(rhythmStacks(g), 0, 'a perfect punch that reached nothing earns no stacks'); }
  { const { g, clock } = setup(); charged(g, clock); const one = lost(g); assert.ok(one > 0, 'open ground'); charged(g, clock); assert.ok(lost(g) > one);
    assert.ok(rhythmStacks(g) > 0, 'open ground: the stacks'); }
});

test('the awakened kick and the afterimage copies follow the punch: never through a wall', () => {
  { const { g, clock } = setup({ wallAt: 11, awakened: true, echoes: 3 }); const seen = new Set<string>(), made: string[] = [];
    for (let i = 0; i < 4; i++) { tap(g, clock); kindsMade(g, seen, made); run(g, clock, 300); kindsMade(g, seen, made); }
    assert.ok(made.includes('fist-kick'), `the kick was thrown (${made})`); assert.ok(made.filter((k) => k.endsWith(':echo')).length >= 9, 'afterimages were made');
    assert.equal(lost(g), 0, 'behind the wall: neither the blows nor their copies'); }
  { const { g, clock } = setup({ awakened: true, echoes: 3 }); let before = 0;
    for (let i = 0; i < 4; i++) {
      while (clock.t < gate(g)) frame(g, clock);
      frame(g, clock, 'attack'); let blow = -1;
      for (let k = 0; k < 40; k++) { frame(g, clock); if (blow < 0 && lost(g) > before) { blow = lost(g); break; } }
      assert.ok(blow > before, `open ground: step ${i + 1} lands`);
      run(g, clock, 400); assert.ok(lost(g) > blow, `open ground: step ${i + 1}'s afterimages land after it`); before = lost(g);
    }
  }
});

test('the undelayed throw (fistPunch outside an Attack press) and its afterimages stop at the wall as well', () => {
  for (const [wallAt, hits] of [[11, false], [null, true]] as const) {
    const { g, clock } = setup({ wallAt, echoes: 2 }); g.attackAction = null;
    assert.equal(g.fistPunch(2, 0, clock.t, { x: 1, y: 0 }), true); assert.equal(g.pendingMeleeContact, null, 'thrown at once');
    const blow = g.effects.find((e: any) => e.kind === 'iron-fist' && !e.fistEcho); assert.ok(blow && Number.isFinite(blow.reachX), 'the punch carries where its reach runs from');
    assert.ok(g.effects.filter((e: any) => e.fistEcho).every((e: any) => e.reachX === blow.reachX && e.reachY === blow.reachY), 'its copies the same');
    run(g, clock, 400); assert.equal(lost(g) > 0, hits, wallAt ? 'behind the wall' : 'open ground');
  }
});

test('the reported case: a Thunderhorn about two tiles away across a wall column takes nothing; in the open it is struck', () => {
  { const { g, clock } = setup({ wallAt: 11, foeX: 12, kind: 'thunderhorn' }); for (let i = 0; i < 6; i++) tap(g, clock); charged(g, clock); assert.equal(lost(g), 0); }
  { const { g, clock } = setup({ foeX: 12, kind: 'thunderhorn' }); tap(g, clock); assert.ok(lost(g) > 0); }
});

test('the Cyclone Heel\'s turns stop at the wall too', () => {
  for (const [wallAt, hits] of [[11, false], [null, true]] as const) {
    const { g } = setup({ wallAt, foeX: 11.6 }); const p = g.player; p.x = 10.4; // her centre 10.9, the foe's 12.1: within the leg's 1.3
    g.cycloneSpin({ mode: 'plain', dirX: 1, dirY: 0, power: 50, splash: 0 }, null, 1000);
    const fx = g.effects.find((e: any) => e.kind === 'cyclone-heel'); assert.ok(fx && fx.reachX === p.x + .5 && fx.reachY === p.y + .45);
    run(g, { t: 1000 }, 50); assert.equal(lost(g) > 0, hits, wallAt ? 'behind the wall' : 'open ground');
  }
});

test('the beat and the links: in open ground a fist woven with the nunchaku links (+2 on the beat) and the three-step finisher lands; through a wall nothing links', () => {
  const weave = (wallAt: number | null) => {
    const { g, clock } = setup({ wallAt }); tap(g, clock); const B = g.fistBeat; while (clock.t < B.opens + 5) frame(g, clock);
    g.toolReadyAt = 0; frame(g, clock, 'tool'); run(g, clock, 200); return g.nunchaku.links;
  };
  assert.equal(weave(null), L.beatGain, 'open ground: on the beat, +2');
  assert.equal(weave(11), 0, 'behind the wall: neither blow lands, no link');
  { const { g, clock } = setup(); for (let i = 0; i < 3; i++) tap(g, clock); assert.deepEqual(g.fistCombo.landed, [true, true, true]); }
  { const { g, clock } = setup({ wallAt: 11 }); for (let i = 0; i < 3; i++) tap(g, clock); assert.deepEqual(g.fistCombo.landed, [false, false, false], 'no finisher through a wall'); }
});
