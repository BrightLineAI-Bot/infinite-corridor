import test from 'node:test';
import assert from 'node:assert/strict';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import * as CV from '../src/close-view.ts';
import * as G from '../src/game.ts';

// AIM_STEADY (Tim, 2026-12-24: "it'll kind of just oscillate back and forth between various targets... I'm trying to aim right at a
// target, and it switches to another target that's in a completely different direction, and [I end up] going in circles"). Close
// View, production camera, controls and Game.update (no GPU): foes round her stepping in and out of the blade's contact, Attack
// pressed every 40 frames, the foe each swing takes (aimMark) and the swing's direction (meleeAim) recorded.
const ctx = new Proxy({ canvas: null, measureText: () => ({ width: 10 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) }, {
  get: (o, k) => k in o ? o[k] : () => {},
  set: (o, k, v) => { o[k] = v; return true; },
});
CV.setCloseViewCanvasFactory(() => ({ width: 1, height: 1, getContext: () => ctx }));
let now = 700000;
const DT = .016, DEG = 180 / Math.PI, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const frame = (g) => { now += 16; assert.equal(CV.closeViewFrame(ctx, g, 390, 844, now, () => {}), true); };
// A scratch Heart floor widened to an open 41 x 41 hall, the Wayfarer in the middle, the camera settled.
function fixture() {
  const g = createLabFixture({ lab: 'close-view', scenario: 'heart', now: 1000 }).game;
  g.enemies = []; const floor = g.map.tiles[g.player.y * g.map.width + g.player.x], wall = g.map.tiles.find((t) => t.blocked), w = 41, h = 41, tiles = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push(x && y && x < w - 1 && y < h - 1 ? { ...floor, x, y, blocked: false } : { ...wall, x, y });
  Object.assign(g.map, { width: w, height: h, tiles }); g.player.x = 20; g.player.y = 20; g.player.hp = g.player.maxHp = 1e6;
  CV.resetCloseViewCamera(); for (let i = 0; i < 40; i++) frame(g); return g;
}
const foe = (g, id) => { const e = { id, kind: 'hollowMarshal', x: 20, y: 20, hp: 1e6, maxHp: 1e6, scale: 1, dead: false, passiveBehavior: 'practice' }; g.enemies.push(e); return e; };
// Place a foe `dist` tiles from her (centre to centre, as the aim measures) at `deg` degrees (world: 0 is +x, 90 is +y).
const put = (g, e, deg, dist) => { const a = deg / DEG; e.x = g.player.x + Math.cos(a) * dist; e.y = g.player.y + Math.sin(a) * dist; };
// `swings` presses, 40 frames apart. `stick`: the world direction held (degrees), or null at rest; `before(i)` sets the foes for
// swing i. She is pressed in among them (her position held), as when they crowd her. Returns each swing's foe and direction.
function fight(g, swings, stick, before = () => {}) {
  const out = []; let press = false;
  for (let i = 0; i < swings * 40; i++) {
    if (i % 40 === 0) { before(i / 40); press = true; }
    g.player.x = 20; g.player.y = 20;
    const raw = stick == null ? { x: 0, y: 0 } : (() => { const s = { x: Math.cos(stick / DEG), y: Math.sin(stick / DEG) }; return s; })();
    const st = { ...raw }; // world-space: the steer is bypassed so the direction held is exact
    g.update(DT, { state: st, consume: (k) => k === 'attack' && press ? (press = false, true) : false, held: () => false }, now); frame(g);
    if (i % 40 === 1) { const a = g.player.meleeAim; out.push({ id: g.aimMark?.until > now ? g.aimMark.id : null, deg: a ? Math.atan2(a.y, a.x) * DEG : NaN }); }
  }
  return out;
}
const flips = (r) => r.reduce((n, q, i) => n + (i && q.id !== r[i - 1].id ? 1 : 0), 0);
const turned = (r) => r.reduce((n, q, i) => n + (i ? Math.abs(wrap((q.deg - r[i - 1].deg) / DEG)) * DEG : 0), 0);

test('AIM_STEADY: at rest, two foes on opposite sides stepping in and out of reach no longer flip the swing between them (no spin over 30 swings)', () => {
  const g = fixture(), A = foe(g, 'A'), B = foe(g, 'B'), C = foe(g, 'C');
  const r = fight(g, 30, null, (i) => { put(g, A, 0, i % 2 ? 2.1 : 1.4); put(g, B, 180, i % 2 ? 1.4 : 2.1); put(g, C, 90, 3.2); });
  assert.equal(r.length, 30); assert.ok(r.every((q) => q.id), 'every swing takes a foe');
  assert.equal(r[0].id, 'A', 'the first swing takes the foe in contact, as before');
  assert.equal(flips(r), 0, `the swing keeps to its foe (${r.map((q) => q.id).join('')})`);
  assert.ok(turned(r) < 30, `her facing holds (${turned(r).toFixed(0)} deg turned over 30 swings)`);
});

test('AIM_STEADY: the stick held toward a foe takes it over a nearer one in contact behind her, and over a nearer one off the line', () => {
  const g = fixture(), A = foe(g, 'A'), C = foe(g, 'C'), D = foe(g, 'D');
  put(g, A, 0, 2.0); put(g, C, 35, 1.45); put(g, D, 135, 1.3);
  const r = fight(g, 30, 0, (i) => { put(g, A, 0, i % 2 ? 1.9 : 2.1); put(g, D, 135, i % 2 ? 1.6 : 1.3); });
  assert.deepEqual([...new Set(r.map((q) => q.id))], ['A'], `stick intent wins over distance (${r.map((q) => q.id).join('')})`);
  assert.ok(turned(r) < 10, `no spin with the stick held (${turned(r).toFixed(0)} deg)`);
});

test('AIM_STEADY: a decisive push of the stick toward another foe switches to it; a nudge does not', () => {
  const g = fixture(), A = foe(g, 'A'), B = foe(g, 'B'); put(g, A, 0, 1.5); put(g, B, 60, 1.5);
  assert.deepEqual(fight(g, 2, 10).map((q) => q.id), ['A', 'A']);
  assert.deepEqual(fight(g, 2, 25).map((q) => q.id), ['A', 'A'], 'a stick between them keeps the foe she is on');
  assert.deepEqual(fight(g, 2, 58).map((q) => q.id), ['B', 'B'], 'pushed at the other foe, the swing goes there');
});

test('AIM_STEADY: switch margin (steadyMeleePick): a foe a little better ahead does not take the swing; one clearly better does', () => {
  const S = G.AIM_STEADY, mk = (id, deg, distance, rank = 0) => ({ e: { id, bodyRadius: .4, scale: 1 }, d: { x: Math.cos(deg / DEG), y: Math.sin(deg / DEG) }, distance, alignment: 0, rank, score: 0 });
  const heading = { x: 1, y: 0 }, core = 2.9;
  const cur = mk('A', 0, 1.6), near = mk('B', 30, 1.6 - (S.switchMargin * .5)), much = mk('B', 30, .05);
  assert.equal(G.steadyMeleePick([near, cur], { heading, cur: 'A', core }).e.id, 'A', 'within the margin: kept');
  assert.equal(G.steadyMeleePick([much, cur], { heading, cur: 'A', core }).e.id, 'B', 'clearly better ahead: switched');
  assert.equal(G.steadyMeleePick([mk('B', 170, .3), cur], { heading, cur: 'A', core }).e.id, 'A', 'never to a foe behind while hers is valid');
  assert.equal(G.steadyMeleePick([near, cur], { heading, cur: null, core }).e.id, 'B', 'with no foe yet: pickMeleeTarget\'s own first, as before');
  assert.equal(G.steadyMeleePick([], { heading, cur: 'A', core }), null);
});

test('AIM_STEADY: her foe falls: the next swing takes the best foe ahead, not the one in contact behind her', () => {
  const g = fixture(), A = foe(g, 'A'), B = foe(g, 'B'), C = foe(g, 'C');
  put(g, A, 0, 1.3); put(g, B, 180, 1.3); put(g, C, 50, 2.0);
  const r = fight(g, 6, null, (i) => { if (i === 2) { A.dead = true; A.hp = 0; } if (i === 1) put(g, A, 0, 1.25); });
  assert.deepEqual(r.map((q) => q.id), ['A', 'A', 'C', 'C', 'C', 'C'], 'C is ahead; B is behind her');
  assert.ok(turned(r) < 60, `one turn, to the next foe (${turned(r).toFixed(0)} deg)`);
});

test('AIM_STEADY: no switch behind her while her foe is valid, even to a nearer foe in contact', () => {
  const g = fixture(), A = foe(g, 'A'), B = foe(g, 'B'); put(g, A, 0, 1.3); put(g, B, 160, 5);
  const r = fight(g, 8, null, (i) => { if (i === 1) { put(g, A, 0, 2.3); put(g, B, 160, 1.2); } });
  assert.deepEqual([...new Set(r.map((q) => q.id))], ['A']);
});

test('AIM_STEADY: an explicit lock-on still wins over the stick and the steady foe', () => {
  const g = fixture(), A = foe(g, 'A'), B = foe(g, 'B'); put(g, A, 0, 1.4); put(g, B, 180, 1.6);
  assert.deepEqual(fight(g, 3, 0).map((q) => q.id), ['A', 'A', 'A']);
  assert.equal(g.lockTarget('B')?.id, 'B');
  const r = fight(g, 4, 0); assert.deepEqual(r.map((q) => q.id), ['B', 'B', 'B', 'B'], 'the lock takes every swing');
  g.lockTarget(null); assert.deepEqual(fight(g, 2, 0).map((q) => q.id), ['A', 'A'], 'let go: the stick again');
});
