// The Driver's Whip's S lash (Tim, 2026-11-30: "the whip's hit should be an S that lingers for about a second, wider at the far
// end, slimmer near the Wayfarer"). Each lash is an S swept from the hand (drivers-whip.ts DRIVERS_WHIP.lash and each step's
// curl and tip): the forehand and backhand mirror each other, the crack is nearly straight with the widest tip. The S lingers
// `lash.linger` s and strikes each foe that enters it once; walls cut it; a fixed pool, never saved; drawn from its own samples.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIVERS_WHIP, whipItem, createLashPool, traceLash, lashTouches, lashesLive, clearWhipLashes, drawWhipLashes, drawLashCrack, lashPresentation } from '../src/drivers-whip.ts';
import { crippleStacks } from '../src/cripple.ts';
import { freshSave } from '../src/types.ts';
import { Game, tileOpen } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { modelSupported, modelTriangleCount } from '../src/close-view-models.ts';

const DT = .02, S = DRIVERS_WHIP.lash, STEPS = DRIVERS_WHIP.steps;
// A flat open arena (32 x 32), the Wayfarer at (10, 10) aiming east, foes standing still at offsets from her.
function arena(foes: number[][] = [[1.2, 0]], blocked: (x: number, y: number) => boolean = () => false) {
  const s: any = freshSave(); s.seed = 'S-LASH'; s.level = 15; s.equipment.primary = whipItem(s);
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: blocked(i % 32, Math.floor(i / 32)) })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any, aim = { x: 1, y: 0 }) => g.primaryAttack(clock.t, aim);
const lost = (e: any) => 1e7 - e.hp;
const live = (g: any) => g.whipLashes.lashes.filter((L: any) => L.on);
// Puts a foe's centre (its x + .5, y + .45) at world point (x, y).
const place = (e: any, x: number, y: number) => { e.x = x - .5; e.y = y - .45; };

test('the S: data in one table; the forehand and backhand mirror; the crack is nearly straight; slim at the hand, wide at the tip', () => {
  assert.ok(Object.isFrozen(S) && S.linger === 1 && S.pool >= 3 && S.samples >= 9 && S.maxHits > 0);
  assert.deepEqual(STEPS.map((q) => Math.sign(q.curl)), [1, -1, 1]); assert.ok(Math.abs(STEPS[2].curl) < Math.abs(STEPS[0].curl) / 2, 'the crack straighter');
  assert.ok(STEPS[2].tip > STEPS[0].tip && STEPS[0].tip > S.widthNear, 'the crack widest at the tip; every step wider at the tip than at the hand');
  const P = createLashPool(), [a, b, c] = P.lashes, R = DRIVERS_WHIP.profile.range;
  traceLash(a, 0, 0, 1, 0, R, 1); traceLash(b, 0, 0, 1, 0, R, 2); traceLash(c, 0, 0, 1, 0, R, 3);
  assert.equal(a.n, S.samples); assert.equal(a.cut, false);
  for (let i = 0; i < a.n; i++) {
    assert.ok(Math.abs(a.xs[i] - b.xs[i]) < 1e-12 && Math.abs(a.ys[i] + b.ys[i]) < 1e-12, 'mirrored across the aim line');
    if (i) assert.ok(a.ws[i] > a.ws[i - 1] && c.ws[i] > c.ws[i - 1], 'wider toward the tip');
  }
  assert.equal(a.ws[0], S.widthNear); assert.ok(Math.abs(a.ws[a.n - 1] - STEPS[0].tip) < 1e-12); assert.ok(Math.abs(c.ws[c.n - 1] - STEPS[2].tip) < 1e-12);
  assert.ok(Math.abs(a.xs[a.n - 1] - R) < 1e-9 && Math.abs(a.ys[a.n - 1]) < 1e-9, 'it reaches the old reach along the aim');
  // an S: the forehand's first belly to the aim's right (+y aiming east), its second to the left
  const q1 = Math.round((a.n - 1) / 4), q3 = Math.round(3 * (a.n - 1) / 4);
  assert.ok(a.ys[q1] > .4 && a.ys[q3] < -.4, `S bellies ${a.ys[q1]}, ${a.ys[q3]}`); assert.ok(Math.max(...Array.from(c.ys).map(Math.abs)) <= STEPS[2].curl + 1e-9);
  // rotated aims rotate it (aiming south the forehand's first belly is to the west, the aim's right)
  traceLash(a, 5, 5, 0, 1, R, 1); assert.ok(a.xs[q1] < 5 - .4 && Math.abs(a.ys[a.n - 1] - (5 + R)) < 1e-9);
});

test('the hit: a foe overlapping the S is struck; one beside its belly or past the tip is not; narrow at the hand, wide at the tip', () => {
  const P = createLashPool(), L = P.lashes[0], R = DRIVERS_WHIP.profile.range; traceLash(L, 0, 0, 1, 0, R, 1);
  const q1 = Math.round((L.n - 1) / 4), x1 = L.xs[q1], y1 = L.ys[q1];
  assert.ok(lashTouches(L, x1, y1 + L.ws[q1] / 2 + .3, .38), 'its body overlaps the edge'); assert.equal(lashTouches(L, x1, y1 + L.ws[q1] / 2 + .4, .38), false, 'just clear');
  assert.equal(lashTouches(L, x1, -y1, .38), false, 'the far side of the belly is clear for the forehand');
  const B = P.lashes[1]; traceLash(B, 0, 0, 1, 0, R, 2); assert.ok(lashTouches(B, x1, -y1, .38), '...and struck by the backhand');
  assert.equal(lashTouches(L, R + .3, 0, .38), false, 'cut square at the reach'); assert.ok(lashTouches(L, R, 0, .38));
  const C = P.lashes[2]; traceLash(C, 0, 0, 1, 0, R, 3); const off = .38 + .35; // the crack (nearly straight): a body this far off its line
  assert.ok(lashTouches(C, R, C.ys[C.n - 1] + off, .38) && !lashTouches(C, .3, C.ys[1] + off, .38), 'wide at the tip, slim near the hand');
});

test('the linger: the first frame strikes what is there; a foe walking in during the linger is struck once; after it, never', () => {
  const { g, clock } = arena([[1.2, 0], [2, 3]]), [near, late] = g.enemies, R = DRIVERS_WHIP.profile.range;
  press(g, clock); assert.equal(crippleStacks(near), 1, 'the first frame'); const d0 = lost(near); assert.ok(d0 > 0); assert.equal(lost(late), 0);
  const L = live(g)[0]; assert.ok(L && L.hit, 'a lash lingering'); idle(g, clock, 10);
  const i = Math.round((L.n - 1) * .6); place(late, L.xs[i], L.ys[i]); // it walks into the S at 0.2 s
  frame(g, clock); const d1 = lost(late); assert.ok(d1 > 0, 'struck on entering'); assert.equal(crippleStacks(late), 1, 'with the lash\'s Cripple');
  assert.ok(late.hitStun > 0, 'and its stagger');
  idle(g, clock, 20); assert.equal(lost(late), d1, 'once a lash, however long it stands in it'); assert.equal(lost(near), d0, 'the first foe too');
  place(late, 10 + .5 + 2, 10 + 3); idle(g, clock, 2); place(late, L.xs[i], L.ys[i]); idle(g, clock, 2); assert.equal(lost(late), d1, 'out and back in: still once');
  assert.ok(Math.abs(d1 - d0) <= Math.max(1, d0 * .02), `the same hit (${d0} on the first frame, ${d1} entering later)`);
  idle(g, clock, Math.ceil(S.linger / DT)); assert.equal(live(g).length, 0, 'gone after its linger');
  // a fresh foe entering after the linger is not struck
  const b = arena([[2, 3]]); press(b.g, b.clock); const M = live(b.g)[0], j = Math.round((M.n - 1) * .6), x = M.xs[j], y = M.ys[j];
  idle(b.g, b.clock, Math.ceil(S.linger / DT) + 2); place(b.g.enemies[0], x, y); idle(b.g, b.clock, 5); assert.equal(lost(b.g.enemies[0]), 0, 'after the linger, nothing');
  // landHit (on-hit) fires for the late entry, as for the first frame
  const c = arena([[2, 3]]); let landed = 0; const own = c.g.landHit.bind(c.g); c.g.landHit = (...a: any[]) => { landed++; return own(...a); };
  press(c.g, c.clock); const N = live(c.g)[0]; idle(c.g, c.clock, 5); place(c.g.enemies[0], N.xs[6], N.ys[6]); idle(c.g, c.clock, 10); assert.equal(landed, 1);
});

test('single target: a foe standing in the lash takes one hit a lash, as before', () => {
  const { g, clock } = arena([[1.2, 0]]); let n = 0; const own = g.landHit.bind(g); g.landHit = (...a: any[]) => { n++; return own(...a); };
  for (let i = 0; i < 12; i++) { press(g, clock); idle(g, clock, 22); } assert.equal(n, 12, 'one hit a lash');
});

test('walls cut the S: it stops where it meets a blocked tile; a foe beyond is not struck', () => {
  const wall = (x: number) => x === 12, { g, clock } = arena([[3, 0]], (x) => wall(x)), e = g.enemies[0];
  press(g, clock); const L = live(g)[0]; assert.ok(L.cut, 'cut'); assert.ok(L.n < S.samples);
  for (let i = 0; i < L.n; i++) assert.ok(L.xs[i] < 12 && tileOpen(g.map, 32, L.xs[i], L.ys[i]), 'every sample on open ground');
  idle(g, clock, 30); assert.equal(lost(e), 0, 'beyond the wall');
  const open = arena([[3, 0]]); press(open.g, open.clock); assert.ok(lost(open.g.enemies[0]) > 0, 'with no wall it is struck');
  // a foe beside the S across a wall is shielded too
  const thin = (x: number, y: number) => !(y > 11 && y < 11.3), P = createLashPool(thin), M = P.lashes[0]; // a thin wall along y = 11-11.3
  traceLash(M, 10.5, 10.45, 1, 0, DRIVERS_WHIP.profile.range, 1, P.open); assert.ok(lashTouches(M, 11.3, 11.45, .38), 'touching with no wall between');
  assert.equal(lashTouches(M, 11.3, 11.45, .38, P.open), false, 'the wall between them shields it');
});

test('bounded: 60 s of lashes with cooldowns wiped each frame keep the pool, its arrays and its hit lists fixed and every number finite', () => {
  const ctx: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : () => {}, set: (o: any, k, v) => { o[k] = v; return true; } });
  const { g, clock } = arena(Array.from({ length: 30 }, (_, i) => [1 + (i % 6) * .5, (i / 6 | 0) - 2]));
  press(g, clock); const K = g.whipLashes, arrays = K.lashes.flatMap((L: any) => [L.xs, L.ys, L.ws, L.hits]);
  for (let i = 0; i < 60 / DT; i++) {
    g.player.attackReadyAt = 0; press(g, clock, { x: Math.cos(i * .3), y: Math.sin(i * .3) }); frame(g, clock);
    drawWhipLashes(ctx, g, (x: number) => x * 32, (y: number) => y * 32, 32);
    for (const e of g.enemies) { e.hp = 1e7; e.dead = false; e.x = 10 + Math.cos(i * .05 + e.x) * 2; e.y = 10 + Math.sin(i * .07 + e.y) * 2; }
    Object.assign(g.player, { x: 10, y: 10, hp: Math.max(1, g.player.hp) });
    assert.ok(lashesLive(g) <= S.pool);
  }
  assert.equal(K.lashes.length, S.pool, 'the pool never grows'); assert.deepEqual(K.lashes.flatMap((L: any) => [L.xs, L.ys, L.ws, L.hits]), arrays, 'the same arrays, reused');
  for (const L of K.lashes) { assert.ok(L.nh <= S.maxHits && L.hits.length === S.maxHits); assert.ok([...L.xs, ...L.ys, ...L.ws, L.age].every(Number.isFinite)); }
  assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp) && Number.isFinite(e.x)), 'finite'); assert.ok(g.effects.length < 200 && g.projectiles.length < 100);
  clearWhipLashes(g); assert.equal(lashesLive(g), 0); for (const L of K.lashes) assert.ok(L.hit === null && L.hits.every((q: any) => q === null), 'no foe kept');
});

test('never saved: a reload, a new area and a death clear the lingering lashes', () => {
  const { g, clock } = arena([[1.2, 0]]); press(g, clock); assert.equal(lashesLive(g), 1);
  g.setPaused(true, clock.t); const snap = serializeSave(g.exportSnapshot(clock.t + 10)); assert.ok(!snap.includes('whipLashes'), 'not in the save');
  const back: any = new Game(deserializeSave(snap), clock.t + 1000); assert.equal(lashesLive(back), 0, 'a reload clears it (runtime only)');
  const b = arena(); press(b.g, b.clock); b.g.area = 'overworld'; b.g.loadArea('overworld'); assert.equal(lashesLive(b.g), 0, 'a new area');
  const c = arena(); press(c.g, c.clock); c.g.player.hp = 0; frame(c.g, c.clock); assert.equal(lashesLive(c.g), 0, 'a death');
});

// A canvas that records the band (the first filled path) and the last stroked path of each drawing.
function recorder() {
  const paths: any[] = []; let cur: number[][] = [];
  const ctx: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : k === 'beginPath' ? () => { cur = []; } : k === 'moveTo' || k === 'lineTo' ? (x: number, y: number) => { cur.push([x, y]); } : k === 'fill' ? () => { paths.push({ kind: 'fill', pts: cur, style: o.fillStyle, alpha: o.globalAlpha }); } : k === 'stroke' ? () => { paths.push({ kind: 'stroke', pts: cur, style: o.strokeStyle, alpha: o.globalAlpha }); } : () => {}, set: (o: any, k, v) => { o[k] = v; return true; } });
  return { ctx, paths };
}
const inside = (pts: number[][], x: number, y: number) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };

test('the drawing is the hit: the band is the S\'s own samples and widths, the hide runs along it to the tip; it fades; reduced motion unfurls it too', () => {
  const { g, clock } = arena([[1.2, 0]]), U = 40, sx = (x: number) => x * U, sy = (y: number) => y * U;
  press(g, clock); idle(g, clock, 10); const L = live(g)[0];
  const r = recorder(); drawWhipLashes(r.ctx, g, sx, sy, U); const band = r.paths.find((p) => p.kind === 'fill' && p.style === DRIVERS_WHIP.look.glow);
  assert.ok(band && band.pts.length === 2 * L.n, 'one band from the samples');
  for (let i = 1; i < L.n - 1; i++) {
    const vx = L.xs[i + 1] - L.xs[i - 1], vy = L.ys[i + 1] - L.ys[i - 1], m = Math.hypot(vx, vy), nx = -vy / m, ny = vx / m;
    for (const f of [0, .8, -.8]) { const x = L.xs[i] + nx * L.ws[i] / 2 * f, y = L.ys[i] + ny * L.ws[i] / 2 * f; assert.ok(inside(band.pts, sx(x), sy(y)) && lashTouches(L, x, y, 0), `inside at ${i}, ${f}`); }
    for (const f of [1.25, -1.25]) { const x = L.xs[i] + nx * L.ws[i] / 2 * f, y = L.ys[i] + ny * L.ws[i] / 2 * f; assert.ok(!inside(band.pts, sx(x), sy(y)) && !lashTouches(L, x, y, 0), `outside at ${i}, ${f}`); }
  }
  const hide = r.paths.filter((p) => p.kind === 'stroke' && p.style === DRIVERS_WHIP.look.hide).at(-1), end = hide.pts.at(-1);
  assert.ok(Math.abs(end[0] - sx(L.xs[L.n - 1])) < 1e-6 && Math.abs(end[1] - sy(L.ys[L.n - 1])) < 1e-6, 'the hide reaches the S\'s tip');
  const a0 = band.alpha; idle(g, clock, 30); const r2 = recorder(); drawWhipLashes(r2.ctx, g, sx, sy, U); assert.ok(r2.paths.find((p) => p.kind === 'fill').alpha < a0, 'fading over the linger');
  // a wall-cut S is drawn cut: the hide ends where the hit area ends
  const w = arena([[3, 0]], (x) => x === 12); press(w.g, w.clock); idle(w.g, w.clock, 10); const r3 = recorder(); w.g.presentation = { reduceMotion: true }; /* 2026-12-02: reduced motion unfurls the hide too (Tim), so it is read once unfurled */ drawWhipLashes(r3.ctx, w.g, sx, sy, U); const M = live(w.g)[0];
  assert.ok(Math.abs(r3.paths.filter((p) => p.kind === 'stroke' && p.style === DRIVERS_WHIP.look.hide).at(-1).pts.at(-1)[0] - sx(M.xs[M.n - 1])) < 1e-6 && M.xs[M.n - 1] < 12);
  // reduced motion unfurls from the hand like full motion (2026-12-02); only the loop glow and the snap stay out
  const q = { x: 0, y: 0, dx: 1, dy: 0, range: 3.3, step: 1 }, still = recorder(), moving = recorder();
  drawLashCrack(still.ctx, q, sx, sy, U, 0, 1, true); drawLashCrack(moving.ctx, q, sx, sy, U, 0, 1, false);
  const tipOf = (rr: any) => rr.paths.filter((p: any) => p.kind === 'stroke' && p.style === DRIVERS_WHIP.look.hide).at(-1).pts.at(-1)[0];
  assert.ok(tipOf(moving) < sx(1) && Math.abs(tipOf(still) - tipOf(moving)) < 1e-6, 'reduced motion unfurls from the hand as well (2026-12-02, Tim: keep the motion)');
});

test('Close View: the lifted lash takes its step\'s S (the backhand the forehand\'s mirror), within the model budget', () => {
  for (const k of ['whipLash', 'whipLashFore', 'whipLashBack']) { assert.ok(modelSupported(k), k); assert.ok(modelTriangleCount(k) <= 64, `${k} ${modelTriangleCount(k)}`); }
  assert.equal(modelTriangleCount('whipLashFore'), modelTriangleCount('whipLashBack'));
  const p = (step: number) => lashPresentation({ player: { x: 1, y: 1, meleeUntil: 500, meleeStrike: { shape: 'lash', dx: 1, dy: 0, range: 3.3, step } } }, 400).kind;
  assert.deepEqual([p(1), p(2), p(3)], ['whipLashFore', 'whipLashBack', 'whipLash']);
});
