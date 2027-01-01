// The Questing Beast and the Rendhorn always at full strength (Tim, 2027-01-01: "they will always be scaled to the farthest location
// you've traveled from the Ember Refuge ... never weaker than their maximum strength"; game.ts reachRing / Game.reachBeasts). Met near the
// Refuge after she has been far out, each is exactly as strong as one met at that far point; never weaker than the ground it stands on;
// the farthest reach comes from save.explored (an old journey's list of explored sections, made a map by migrateSave, gives its real
// reach); determinism; a shift's new form is scaled the same way; copies and other beasts are untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, reachRing, reachBeast, regionalScale } from '../src/game.ts';
import { ensureWorldBeasts, WORLD_BEASTS } from '../src/world-beasts.ts';
import { REND_ID, REND_KIND } from '../src/rendhorn.ts';
import { beastShiftRolls, beastShiftCheck } from '../src/rendhorn-hooks.ts';
import { farthest } from '../src/quests.ts';
import { regionalThreat } from '../src/world.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const DT = 1 / 30;
// A journey with `from`'s hunt at (rx, ry), loaded; `far`: a section she has stood in (save.explored), or none.
function meet(from, rx, ry, far = null, seed = 'REACH-1') {
  const s: any = freshSave(); s.seed = seed; s.level = 30; s.perception.aperture = 1e6; ensureWorldBeasts(s);
  if (far) s.explored[`${far[0]},${far[1]}`] = true;
  s.questingBeast = { v: 1, cycle: 0, cooldown: 0, active: from === 'questingBeast' ? { rx, ry, tries: 0 } : null, slain: 0, escaped: 0 };
  for (const id of Object.keys(WORLD_BEASTS)) { s.worldBeasts[id].active = null; s.worldBeasts[id].cooldown = 1e9; }
  if (from === REND_KIND) s.worldBeasts[REND_ID].active = { rx, ry, tries: 0 };
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
  g.update(DT, idle, 1000);
  const e = g.enemies.find((q) => from === 'questingBeast' ? q.questingBeast : q.kind === REND_KIND); assert.ok(e, `the ${from} is there`);
  return { g, s, e };
}
const vitals = (e) => [e.maxHp, e.damage, e.threatRing];

for (const from of ['questingBeast', REND_KIND]) {
  test(`${from}: met near the Refuge after she has been far out, it is as strong as one met at that far point`, () => {
    const far = [150, 3], near = meet(from, 20, 5, far), there = meet(from, far[0], far[1]);
    assert.equal(near.e.threatRing, Math.floor(Math.hypot(150, 3)), 'at her farthest ring');
    assert.deepEqual(vitals(near.e), vitals(there.e), 'its health, its blow and its ring: the far point\'s');
    assert.ok(near.e.maxHp > meet(from, 20, 5).e.maxHp && near.e.damage > meet(from, 20, 5).e.damage, 'stronger than the near ground alone would make it');
    assert.equal(near.e.hp, near.e.maxHp, 'unhurt');
  });
  test(`${from}: never weaker than the ground it stands on (her farthest step nearer than where it is)`, () => {
    const at = meet(from, 140, 5, [30, 2]), plain = meet(from, 140, 5);
    assert.equal(at.e.threatRing, regionalThreat(140, 5).ring); assert.deepEqual(vitals(at.e), vitals(plain.e));
    const home = meet(from, 20, 5); assert.equal(home.e.threatRing, reachRing(home.s, 20, 5)); assert.ok(home.e.threatRing >= regionalThreat(20, 5).ring);
  });
}

test('the reach: save.explored, the Listener\'s and the Watcher\'s source; an old journey\'s explored list is its real reach after migrateSave', () => {
  const s: any = freshSave(); s.seed = 'R'; assert.equal(reachRing(s, 0, 0), 0, 'a fresh journey: the Refuge');
  s.explored['0,0'] = true; s.explored['-90,120'] = true; assert.equal(reachRing(s, 3, 4), 150, 'the farthest section she stood in (ring 150)');
  assert.equal(reachRing(s, 200, 0), 200, 'or the ground here, if farther');
  // an old journey: explored as a list (release 736 made it a map), no reach field of its own to backfill
  const raw: any = JSON.parse(JSON.stringify(freshSave())); raw.seed = 'OLD'; raw.explored = ['0,0', '10,10', '-140,-7', '3,3'];
  const m: any = migrateSave(raw); assert.ok(m.explored && !Array.isArray(m.explored)); assert.equal(Math.floor(farthest(m)), 140); assert.equal(reachRing(m, 1, 1), 140, 'its real farthest reach, from the Atlas it already kept');
  assert.equal('farthestRing' in m, false, 'no new field: the existing record is the source');
});

test('determinism: the same journey meets the same beast at the same strength', () => {
  const a = meet('questingBeast', 20, 6, [160, 1], 'D-1'), b = meet('questingBeast', 20, 6, [160, 1], 'D-1');
  assert.deepEqual(vitals(a.e), vitals(b.e));
  const r1 = meet(REND_KIND, 21, 4, [160, 1], 'D-2'), r2 = meet(REND_KIND, 21, 4, [160, 1], 'D-2'); assert.deepEqual(vitals(r1.e), vitals(r2.e));
});

test('wounds are kept as a share; a beast already at the ring is left alone (nothing rescaled twice)', () => {
  const { g, e } = meet('questingBeast', 20, 5);
  e.hp = Math.round(e.maxHp * .4); g.save.explored['150,3'] = true; g._reachMap = null; // her reach grew (a section entered)
  const n = g.reachBeasts(); assert.equal(n, 1); assert.ok(Math.abs(e.hp / e.maxHp - .4) < .001, 'its wounds kept');
  const v = vitals(e); assert.equal(g.reachBeasts(), 0); assert.deepEqual(vitals(e), v);
});

test('only the hunted Questing Beast and Rendhorn: copies, summons, passers, other beasts and the called Rendhorn are never touched', () => {
  assert.equal(reachBeast({ questingBeast: true }), true); assert.equal(reachBeast({ worldBeast: REND_ID, kind: REND_KIND }), true);
  for (const o of [{ questingBeast: true, summonedBy: 'x' }, { questingBeast: true, illusion: true }, { worldBeast: REND_ID, passingBeast: REND_ID }, { kind: REND_KIND, rendAlly: true }, { worldBeast: 'stalker' }, { questingBeast: true, dead: true }])
    assert.equal(reachBeast(o), false, JSON.stringify(o));
  // another world beast near the Refuge keeps its own ground's scaling
  const s: any = freshSave(); s.seed = 'DUEL'; s.level = 30; s.perception.aperture = 1e6; ensureWorldBeasts(s); s.explored['150,3'] = true;
  for (const id of Object.keys(WORLD_BEASTS)) { s.worldBeasts[id].active = null; s.worldBeasts[id].cooldown = 1e9; } s.questingBeast.cooldown = 1e9; s.worldBeasts.lightningGiant.active = { rx: 20, ry: 5, tries: 0 };
  const g: any = new Game(s, 0); g.rx = 20; g.ry = 5; g.loadArea('overworld', false); g.update(DT, idle, 1000);
  const e = g.enemies.find((q) => q.worldBeast === 'lightningGiant'); assert.ok(e); assert.equal(e.threatRing, regionalThreat(20, 5).ring);
});

test('the shift: a new form risen at full health is at her farthest ring too', () => {
  let ry = 4; while (!beastShiftRolls('REACH-S', 'questingBeast', 0, 20, ry)) ry++;
  const { g, e } = meet('questingBeast', 20, ry, [150, 3], 'REACH-S'), there = meet(REND_KIND, 150, 3, null, 'REACH-S');
  g.enemies = g.enemies.filter((q) => q === e); e.aggro = true; const p = g.player; p.x = e.x; p.y = e.y + 2;
  e.hp = Math.floor(e.maxHp * .6); beastShiftCheck(g); e.hp = Math.floor(e.maxHp * .49); const c = beastShiftCheck(g); // two blows: one that carried it past half by more than half would ask no roll (BEAST_SHIFT.skipBlow) assert.ok(c && c.kind === REND_KIND, 'it became the Rendhorn');
  assert.equal(c.threatRing, there.e.threatRing); assert.equal(c.maxHp, there.e.maxHp); assert.equal(c.damage, there.e.damage); assert.equal(c.hp, c.maxHp, 'at its full, farthest strength');
});

test('regionalScale itself is unchanged: the reach is laid over it, never inside it', () => {
  const e = { worldBeast: REND_ID, kind: REND_KIND, maxHp: 1000, hp: 1000, damage: 10 }, q = regionalThreat(20, 5);
  const a = regionalScale({ ...e }, q), b = regionalScale({ ...e }, q); assert.deepEqual([a.maxHp, a.damage, a.threatRing], [b.maxHp, b.damage, b.threatRing]); assert.equal(a.threatRing, q.ring);
});
