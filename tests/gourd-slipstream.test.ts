// Slipstream (benders-gourd.ts BENDERS_GOURD.slipstream): a base property of the Bender's Gourd. Each landed water hit of hers adds
// a movement stack (+2% each, awakened +3%), at most 8; vortex ticks at most one each .5 s; echoes and the clone none; all drop
// 3 s after the last. Movement only (never attack speed), added to her other bonuses and never past the ceiling. At the cap she
// slips through ordinary foes and elites (nudging the unanchored aside), never bosses or world beasts; it is neither damage nor
// invulnerability; below the cap the game's own separation eases any overlap. Survives a pause and an exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD, slipBonus, slipMove, slipStacks, gourdSlipSpeed, slipHit, gourdState, slipBlocks } from '../src/benders-gourd.ts';
import { Game } from '../src/game.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { arena, frame, run, hold, foe } from './gourd-helpers.ts';

const S = BENDERS_GOURD.slipstream;
const maxOut = (g: any, clock: any) => { frame(g, clock); const K = gourdState(g); // one frame first: the gourd notes where it is
  K.slip.n = S.cap; g.gourdSlipUntil = 1e15; frame(g, clock); assert.equal(K.slip.max, true); };

test('the numbers: +2% a stack, +3% awakened, cap 8; added to her other bonuses, never past the ceiling, never lowering them', () => {
  assert.equal(S.per, .02); assert.equal(S.awakenedPer, .03); assert.equal(S.cap, 8); assert.equal(S.dropMs, 3000); assert.equal(S.tickGapMs, 500);
  assert.ok(Math.abs(slipBonus(8) - .16) < 1e-12); assert.ok(Math.abs(slipBonus(8, true) - .24) < 1e-12); assert.equal(slipBonus(20), slipBonus(8)); assert.equal(slipBonus(-3), 0);
  assert.ok(Math.abs(slipMove(.1, .16) - .26) < 1e-12, 'added'); assert.equal(slipMove(.5, .24), S.ceiling, 'capped'); assert.equal(slipMove(.7, .24), .7, 'never lowers'); assert.equal(slipMove(NaN, NaN), 0);
});

test('stacks: one per landed fist, at most 8; a miss adds none; all drop 3 s after the last hit', () => {
  const { g, clock } = arena();
  for (let i = 0; i < 12; i++) { frame(g, clock, 'attack'); run(g, clock, BENDERS_GOURD.fist.cadenceMs); }
  assert.equal(slipStacks(g, clock.t), S.cap);
  assert.ok(Math.abs(gourdSlipSpeed(g, clock.t) - .16) < 1e-12);
  const last = g.gourdSlipUntil - S.dropMs; run(g, clock, last + S.dropMs - clock.t - 50); assert.equal(slipStacks(g, clock.t), S.cap, 'still up just before');
  run(g, clock, 100); assert.equal(slipStacks(g, clock.t), 0, 'all dropped together');
  const M = arena({ foes: 0 }); for (let i = 0; i < 4; i++) { frame(M.g, M.clock, 'attack'); run(M.g, M.clock, 400); } assert.equal(slipStacks(M.g, M.clock.t), 0, 'misses add none');
});

test('awakened: +3% a stack; the Tide Fist and the clap add a stack each; vortex ticks at most one each .5 s', () => {
  const A = arena({ awakened: true }); A.g.gourd = null; gourdState(A.g); slipHit(A.g, A.clock.t); assert.ok(Math.abs(gourdSlipSpeed(A.g, A.clock.t) - .03) < 1e-12);
  const { g, clock } = arena(); frame(g, clock, 'attack', 'attack'); const n0 = () => slipStacks(g, clock.t);
  run(g, clock, (BENDERS_GOURD.hold.grace + BENDERS_GOURD.tiers.full) * 1000 + 30, 'attack'); const atErupt = n0();
  run(g, clock, 480, 'attack'); assert.ok(n0() - atErupt <= 1, `ticks over .48 s: at most one stack (${atErupt} -> ${n0()})`);
  frame(g, clock); run(g, clock, 50); assert.ok(n0() >= atErupt + 1, 'the clap added one');
  const T = arena(); T.g.gourdVortexReadyAt = 1e12; hold(T.g, T.clock, 700); run(T.g, T.clock, 100); assert.ok(slipStacks(T.g, T.clock.t) >= 2, 'the press\'s fist and the Tide Fist');
  const t0 = 1e6; const k = gourdState(T.g).slip; k.n = 0; k.tickAt = -Infinity; T.g.gourdSlipUntil = 0;
  slipHit(T.g, t0, true); slipHit(T.g, t0 + 250, true); slipHit(T.g, t0 + 499, true); assert.equal(k.n, 1); slipHit(T.g, t0 + 500, true); assert.equal(k.n, 2);
});

test('movement only: she walks 16% (awakened 24%) faster at the cap; the fist cadence is unchanged', () => {
  const walk = (stacks: number, awakened = false) => { const { g, clock } = arena({ foes: 0, awakened }); frame(g, clock); const K = gourdState(g); K.slip.n = stacks; g.gourdSlipUntil = stacks ? 1e15 : 0; const x0 = g.player.x; run(g, clock, 500, null, { move: { x: 1, y: 0 } }); return g.player.x - x0; };
  const base = walk(0), slip = walk(8), awake = walk(8, true);
  assert.ok(Math.abs(slip / base - 1.16) < .02, `${(slip / base).toFixed(3)}`); assert.ok(Math.abs(awake / base - 1.24) < .02, `${(awake / base).toFixed(3)}`);
  const { g, clock } = arena(); const K = gourdState(g); K.slip.n = 8; g.gourdSlipUntil = 1e15; frame(g, clock, 'attack');
  assert.ok(Math.abs(g.player.attackReadyAt - (clock.t - 1000 / 60 + BENDERS_GOURD.fist.cadenceMs)) < 1, 'the cadence is the plain one');
});

test('at the cap she slips through ordinary foes and elites, nudging the ordinary aside; bosses and world beasts still block', () => {
  const pass = (setup: (e: any) => void, stacks = true) => { const { g, clock } = arena({ foes: 0 }); const e = foe('ashling', 11.2, 10, 'f'); setup(e); g.enemies = [e]; if (stacks) maxOut(g, clock);
    const y0 = e.y; run(g, clock, 1500, null, { move: { x: 1, y: 0 } }); return { x: g.player.x, dy: Math.abs(e.y - y0), hp: e.hp, e, g }; };
  const plain = pass(() => {}, false), ordinary = pass(() => {}), elite = pass((e) => { e.elite = true; e.eliteId = 'x'; }), boss = pass((e) => { e.boss = true; }), beast = pass((e) => { e.worldBeast = 'spinoRex'; });
  assert.ok(plain.x < 11, `below the cap the foe blocks (${plain.x})`);
  assert.ok(ordinary.x > 12, `through an ordinary foe (${ordinary.x})`); assert.ok(elite.x > 12, `through an elite (${elite.x})`);
  assert.ok(boss.x < 11, `a boss still blocks (${boss.x})`);
  // World beasts keep their own contact rules (actor-contact.ts ordinaryContactEnemy leaves them out); Slipstream changes nothing there.
  const beastPlain = pass((e) => { e.worldBeast = 'spinoRex'; }, false); assert.ok(Math.abs((beast.x - 10) / (beastPlain.x - 10) - (1 + slipBonus(8))) < .02, `a world beast: as without Slipstream, only faster (${beast.x} vs ${beastPlain.x})`);
  assert.ok(ordinary.dy > .1 && ordinary.dy <= S.through.nudge + .05, `nudged about a quarter tile (${ordinary.dy})`); assert.ok(elite.dy < .02, `an anchored elite is never nudged (${elite.dy})`);
  assert.equal(ordinary.hp, ordinary.e.maxHp, 'passing through does no damage');
  assert.ok(slipBlocks({ boss: true }) && slipBlocks({ worldBeast: 'x' }) && !slipBlocks({ elite: true }) && !slipBlocks({}));
});

test('not invulnerability: at the cap a foe\'s blow still lands on her', () => {
  const { g, clock } = arena({ foes: 0 }); const e = Object.assign(foe('ashling', 11, 10, 'f'), { damage: 20, cooldown: 0, aggro: true, speedMultiplier: 1 }); delete (e as any).meleePatterns; g.enemies = [e]; maxOut(g, clock);
  const hp = g.player.hp; let hit = false;
  for (let i = 0; i < 400 && !hit; i++) { g.player.invulnerableUntil = 0; gourdState(g).slip.n = S.cap; g.update(1 / 60, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, clock.t); clock.t += 1000 / 60; hit = g.player.hp < hp; }
  assert.ok(hit, 'struck at the cap');
});

test('below the cap again an overlap is eased apart by the game\'s own separation; she is never stuck', () => {
  const { g, clock } = arena({ foes: 0 }); const e = foe('ashling', 10.05, 10, 'f'); g.enemies = [e]; maxOut(g, clock);
  run(g, clock, 100); const d0 = Math.hypot(g.player.x - e.x, g.player.y - e.y);
  g.gourdSlipUntil = clock.t; run(g, clock, 600); assert.equal(gourdState(g).slip.max, false);
  const d1 = Math.hypot(g.player.x - e.x, g.player.y - e.y); assert.ok(d1 >= d0, `eased apart (${d0} -> ${d1})`);
  const x0 = g.player.x; run(g, clock, 800, null, { move: { x: -1, y: 0 } }); assert.ok(g.player.x < x0 - .5, 'she walks away freely');
});

test('a pause holds the stacks and their clock; an exact resume brings both back', () => {
  const { g, clock } = arena(); for (let i = 0; i < 4; i++) { frame(g, clock, 'attack'); run(g, clock, BENDERS_GOURD.fist.cadenceMs); }
  const n = slipStacks(g, clock.t), left = g.gourdSlipUntil - clock.t; assert.ok(n >= 3 && left > 0);
  g.setPaused(true, clock.t); clock.t += 60000; g.setPaused(false, clock.t); assert.ok(Math.abs(g.gourdSlipUntil - clock.t - left) < 1, 'the pause did not run the clock'); assert.equal(slipStacks(g, clock.t), n);
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(clock.t)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
  const later = 900000, h: any = new Game(v.save, later); h.map = g.map; h.area = g.area;
  assert.ok(Math.abs(h.gourdSlipUntil - (later + left)) < 1, 'the clock'); assert.equal(slipStacks(h, later), n, 'the stacks');
});
