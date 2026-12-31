// The Charnel Censer, phase 2 (Tim, 2026-12-30; src/charnel-censer.ts, src/charnel-censer-rig.ts): the charge ladder (Charnel Burst,
// Ossein Lances, the Requiem Slam), the Orbit Spin, the chain's rope and the Close View models' budgets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { CHARNEL_CENSER as C, censerState, censerBand, censerBands, censerRelease, incenseOn, requiemOn, savedCenser, restoreCenser, addIncense } from '../src/charnel-censer.ts';
import { REMAINS as R, remainsState, remainsLay, liveRemains } from '../src/remains.ts';
import { CENSER_RIG, censerRig, tickCenserRig, censerMotion } from '../src/charnel-censer-rig.ts';
import { CENSER_ITEM } from '../src/items.ts';
import { PERFECT_BONUS } from '../src/charge-ring.ts';
import { censerChainPlan, censerEffectPlan, CENSER_MODEL_TRIANGLES, CENSER_HERO_GEAR } from '../src/charnel-censer-cv.ts';
import { remainsEffectPlan, remainsCvCount, remainsEffectTriangles, REMAINS_EFFECT_SLOTS, remainsEffectBudget } from '../src/remains-cv.ts';

const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
function arena() {
  const s: any = freshSave(); s.seed = 'CENSER-LADDER'; s.level = 30; s.stats = { Might: 1, Finesse: 1, Focus: 11, Vigor: 1, Resolve: 1 };
  s.equipment.primary = { id: CENSER_ITEM.key, name: CENSER_ITEM.name, slot: 'primary', power: 30, basePower: 30, upgradeRank: 0, property: CENSER_ITEM.property, tier: 'rare', affixes: [] };
  s.maxHp = characterStats(s).maxHp; s.maxStamina = 300;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: 300, hp: s.maxHp }); s.lastAim = { x: 1, y: 0 }; g.enemies = [];
  censerState(g); remainsState(g);
  return { g, s, p: g.player, clock: { now: 1000 } };
}
let nid = 0;
const foe = (g, dx, dy, o: any = {}) => { const e: any = Object.assign(createCombatant('rootBrute', g.player.x + dx, g.player.y + dy), { id: `f${nid++}`, hp: 1e9, maxHp: 1e9, damage: 0, speedMultiplier: 1e-6, cooldown: 99, meleePatterns: [] }, o); g.enemies.push(e); return e; };
function step(g, clock, o: any = {}) { let press = !!o.tap, dodge = !!o.dodge; const dt = o.dt ?? .02;
  g.update(dt, { state: { x: o.mx ?? 0, y: o.my ?? 0 }, consume: (k) => { if (k === 'attack' && press) { press = false; return true; } if (k === 'dodge' && dodge) { dodge = false; return true; } return false; }, held: (k) => k === 'attack' && !!o.held, aimDrag: () => null }, clock.now += dt * 1000); }
const run = (g, clock, sec, o: any = {}) => { for (let t = 0; t < sec - 1e-9; t += .02) step(g, clock, o); };

test('the ladder from its table: bands, the full\'s self-release, the hand-off from weapon-arts.ts', () => {
  const L = C.ladder; assert.deepEqual([L.presses, L.grace, L.bands.small, L.bands.full, L.auto], [3, .2, .6, 2, 2.8]);
  assert.equal(censerBand(.3), 'small'); assert.equal(censerBand(1.2), 'medium'); assert.equal(censerBand(2.1), 'full'); assert.equal(censerBands(1).max, 2.8);
  const { g, clock } = arena(); foe(g, 1.2, 0);
  for (let i = 0; i < 60 && !g.weaponArts?.armed; i++) step(g, clock, { tap: i % 4 === 0 }); assert.ok(g.weaponArts?.armed, 'three landed presses arm it'); assert.equal(g.weaponArts.art, 'charnel-censer');
  step(g, clock, { tap: true, held: true }); run(g, clock, 3.2, { held: true }); assert.equal(g.censer.stats.full, 1, 'held to its end, the full releases itself'); assert.ok(!g.weaponArts.armed);
});

test('small: Charnel Burst bursts every heap within 4.5 (3 s cooldown); with no heap it fizzles and keeps the charge', () => {
  const { g } = arena(), e = foe(g, 2, 0), now = 2000;
  assert.equal(censerRelease(g, now, .3), false, 'no heap: a fizzle'); assert.equal(g.censer.stats.fizzles, 1); assert.equal(g.censer.cd.small, 0);
  remainsLay(g, 12.5, 10.45, 'full'); remainsLay(g, 16, 10.45, 'full'); const h0 = e.hp; assert.equal(censerRelease(g, now, .3), true); assert.ok(e.hp < h0);
  assert.equal(liveRemains(g).heaps, 1, 'the one past 4.5 tiles stays'); assert.equal(g.censer.cd.small, C.ladder.small.cooldown); remainsLay(g, 11, 10.45, 'full'); assert.equal(censerRelease(g, now, .3), false, 'on cooldown');
});

test('medium: Ossein Lances cracks the heaps, throws three of its own, and sweeps 160 degrees in front (2 s cooldown)', () => {
  const { g } = arena(), front = foe(g, 1.5, 0), back = foe(g, -1.5, 0), now = 2000, hf = front.hp, hb = back.hp;
  assert.equal(censerRelease(g, now, 1.2), true, 'never a fizzle'); assert.equal(liveRemains(g).lances, C.ladder.medium.own, 'its own three with no heap');
  assert.ok(front.hp < hf, 'the sweep struck in front'); assert.equal(back.hp, hb, 'nothing behind'); assert.equal(g.censer.cd.medium, C.ladder.medium.cooldown);
  const b = arena(); foe(b.g, 2, 0); remainsLay(b.g, 11, 10.45, 'full'); remainsLay(b.g, 11, 11, 'husk'); censerRelease(b.g, 2000, 1.2); assert.equal(liveRemains(b.g).lances, R.lance.full + R.lance.husk + C.ladder.medium.own);
});

test('full: the Requiem Slam strikes within 2.5 with five Incense, raises three husks, bursts and cracks the heaps, opens Requiem; the perfect bonus', () => {
  const run1 = (perfect) => { const { g } = arena(), e = foe(g, 1.6, 0), far = foe(g, 4, 0); remainsLay(g, 14, 12, 'full'); const h0 = e.hp, f0 = far.hp;
    const L = C.ladder.full; censerRelease(g, 2000, perfect ? 2.1 : 2.6);
    return { g, e, dealt: h0 - e.hp, far: f0 - far.hp, L }; };
  const a = run1(false), b = run1(true);
  assert.equal(incenseOn(a.g, a.e), C.incense.max, 'the Slam sets its foes to full Incense'); assert.ok(requiemOn(a.g) && near(a.g.censer.requiem, C.requiem.seconds));
  assert.equal(a.g.censer.cd.full, C.ladder.full.cooldown); assert.equal(a.g.remains.stats.rises, C.ladder.full.husks, 'three husks rose');
  assert.ok(a.g.remains.stats.bursts >= C.ladder.full.husks + 1, 'the risen husks and the heap within 5 burst'); assert.ok(a.g.remains.stats.lances > 0, 'and cracked');
  assert.ok(b.g.censer.stats.perfects === 1 && a.g.censer.stats.perfects === 0); assert.ok(b.dealt > a.dealt, `perfect ${b.dealt} > late ${a.dealt}`);
  assert.ok(PERFECT_BONUS > 1); assert.equal(censerRelease(a.g, 2100, 2.6), false, 'on cooldown: the charge kept');
  const c = arena(); c.g.censer.requiem = 0; restoreCenser(c.g, JSON.parse(JSON.stringify(savedCenser(a.g)))); assert.ok(near(c.g.censer.requiem, a.g.censer.requiem, 1e-3) && near(c.g.censer.cd.full, a.g.censer.cd.full, 1e-3), 'Requiem and the cooldowns resume');
});

test('the Orbit Spin: hold past the grace; a tick every .25 s lays Incense; the ring grows 1.2 -> 2.4; walking, a cone; slower; a dodge cancels it', () => {
  const { g, clock, p } = arena(), near1 = foe(g, 1.1, 0), far = foe(g, 2.2, 0), back = foe(g, -2.2, 0);
  step(g, clock, { tap: true, held: true }); run(g, clock, .8, { held: true }); assert.ok(g.censer.spin.on, 'spinning'); assert.ok(g.censer.spin.reach < 2, 'the ring starts small');
  const n0 = g.censer.stats.spinTicks; run(g, clock, 1, { held: true }); assert.ok(near(g.censer.stats.spinTicks - n0, 1 / C.spin.tick, 1.01), 'a tick every .25 s');
  run(g, clock, 1.5, { held: true }); assert.ok(near(g.censer.spin.reach, C.spin.ring.to, 1e-6), 'grown to 2.4'); assert.ok(incenseOn(g, near1) > 0 && incenseOn(g, back) > 0, 'all round her');
  const y0 = p.y; run(g, clock, .5, { held: true, my: 1 }); assert.ok(g.censer.spin.walking, 'walking: the cone'); const v = (p.y - y0) / .5;
  const b = arena(); const yb = b.p.y; run(b.g, b.clock, .5, { my: 1 }); const vb = (b.p.y - yb) / .5; assert.ok(v < vb * .8 && v > vb * .4, `slower while spinning (${v.toFixed(2)} vs ${vb.toFixed(2)})`);
  p.stamina = 300; step(g, clock, { held: true, dodge: true, mx: 1 }); run(g, clock, .6, { held: true }); assert.ok(!g.censer.spin.on, 'a dodge cancels it while held'); run(g, clock, .1); step(g, clock, { tap: true, held: true }); run(g, clock, .8, { held: true }); assert.ok(g.censer.spin.on, 'let go and held again: it spins'); void far;
});

test('the chain: a rope of fixed nodes; finite, bounded and within its length through every motion for 60 s', () => {
  const { g, clock } = arena(); foe(g, 1.5, 0); const R = censerRig(g), P0 = R.p, O0 = R.o; let maxLen = 0;
  for (let f = 0; f < 3000; f++) { const ph = Math.floor(f / 300) % 4; step(g, clock, { tap: ph === 0 && f % 5 === 0, held: ph === 1 || ph === 3, mx: ph === 3 ? .5 : 0 }); if (ph === 2 && f % 300 === 0) g.censerVisual('slam', clock.now);
    const P = R.p; for (let i = 0; i < P.length; i++) assert.ok(Number.isFinite(P[i])); let L = 0; for (let i = 0; i < CENSER_RIG.nodes - 1; i++) L += Math.hypot(P[i * 3 + 3] - P[i * 3], P[i * 3 + 4] - P[i * 3 + 1], P[i * 3 + 5] - P[i * 3 + 2]); maxLen = Math.max(maxLen, L); }
  assert.ok(R.p === P0 && R.o === O0 && R.p.length === CENSER_RIG.nodes * 3, 'the same arrays'); assert.ok(maxLen <= CENSER_RIG.length.max + 1e-6, `never longer than its reach (${maxLen.toFixed(3)})`);
  const m = censerMotion(g, clock.now, {}); assert.ok(typeof m.mode === 'string');
});

test('Close View: the thurible and chain are planned first and fit the low tier; the models within budget', () => {
  const T = CENSER_MODEL_TRIANGLES; console.log(`# thurible ${T.body} + glow ${T.glow} triangles, a link ${T.link}, the held grip ${T.grip}`);
  assert.ok(T.grip <= 96, 'the held grip within the hero gear share'); assert.ok(T.body + T.glow + 2 * (CENSER_RIG.nodes - 1) * T.link <= remainsEffectBudget('low') / 2, 'chain and thurible take at most half the low tier');
  assert.equal(CENSER_HERO_GEAR.length, 2);
  const { g, clock } = arena(); foe(g, 1.5, 0); for (let i = 0; i < 8; i++) remainsLay(g, 11 + i * .3, 11, 'full'); run(g, clock, .5, { held: true });
  censerChainPlan(g, false, 'low', clock.now); const chain = remainsCvCount(); remainsEffectPlan(g, false, 'low', clock.now, false); censerEffectPlan(g, false, clock.now);
  let tri = 0; for (let i = 0; i < remainsCvCount(); i++) tri += remainsEffectTriangles(REMAINS_EFFECT_SLOTS[i].kind);
  assert.ok(chain >= 2 * (CENSER_RIG.nodes - 1) + 2, `the chain and thurible planned (${chain})`); assert.ok(tri <= remainsEffectBudget('low'), `${tri} triangles within the low tier`);
});
