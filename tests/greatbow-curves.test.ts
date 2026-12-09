// The Greatbow's full draw after Tim's 2026-12-09 changes (greatbow.ts): the trail's rain and its fire 3 tiles wide, and the
// side arrows on a smooth eased sine arc (greatbowSidePoint) that the hit path, the heading and the drawn streak all follow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GREATBOW as M, greatbowState, greatbowPress, tickGreatbow, greatbowSidePoint, savedGreatbow, restoreGreatbow } from '../src/greatbow.ts';
import { greatbowEffectPlan, GREATBOW_EFFECT_SLOTS } from '../src/greatbow-view.ts';

function arena() {
  const g: any = { save: { equipment: { primary: { id: M.key, name: M.name } }, activeWeaponSlot: 'primary' },
    player: { x: 0, y: -.45, hp: 100 }, enemies: [], area: 'test', map: { levelId: 'root' }, time: 1000, hits: [], wall: Infinity,
    greatbowPower: () => 100, greatbowCooldownScale: () => 1, greatbowChargeScale: () => 1, greatbowAim: (d: any) => d || { x: 1, y: 0 },
    greatbowOpen(x: number) { return x < this.wall; }, greatbowPredatorOn: () => false,
    greatbowBlow(e: any, n: number, now: number, c: any) { const a = Math.min(e.hp, n); e.hp -= a; this.hits.push({ id: e.id, n: a, ...c }); return a; },
    greatbowVisual() {}, areaId: () => 'one' };
  return g;
}
// A foe whose rules centre (x + .5, y + .45) is at (x, y).
function foe(g: any, x: number, y = 0) { const e = { id: `e${g.enemies.length}`, x: x - .5, y: y - .45, hp: 1e9 }; g.enemies.push(e); return e; }
const step = (g: any, s: number, held = false, dt = 1 / 60) => { for (let t = 0; t < s - 1e-9; t += dt) { g.time += dt * 1000; tickGreatbow(g, dt, g.time, { held: (k: string) => held && k === 'attack' }); } };
const FULL = M.hold.grace + M.hold.full + .03;
const full = (g: any) => { assert.equal(greatbowPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); step(g, FULL, true); step(g, 1 / 60, false); };
const hitsOf = (g: any, e: any, kind: string) => g.hits.filter((h: any) => h.id === e.id && h.kind === kind).length;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

test('the full draw\'s trail rains 3 tiles wide: a foe 1.4 off the line is struck, one 1.8 off is not; the medium rain is at least as wide', () => {
  assert.equal(M.full.trail.radius * 2, 3); assert.ok(M.medium.radius * 2 >= 3, 'the medium rain is already wider');
  const g = arena(), t = foe(g, 9.5), inside = foe(g, 3, 1.4), outside = foe(g, 3, -1.8); g.greatbowTarget = () => t; full(g); step(g, 1.5);
  assert.ok(hitsOf(g, inside, 'rain') > 0, 'within the 3-tile rain'); assert.equal(hitsOf(g, outside, 'rain'), 0, 'outside it');
});

test('the fire covers the trail\'s footprint: wide patches, spaced by the merge, inside the pool; a foe 1.4 off the line burns', () => {
  assert.equal(M.fire.radius, M.full.trail.radius, 'a patch as wide as the rain that lays it'); assert.ok(M.fire.merge < M.fire.radius * 2 && M.fire.merge >= M.full.trail.every);
  const g = arena(), t = foe(g, 9.5), beside = foe(g, 2.5, 1.4); g.greatbowTarget = () => t; full(g); step(g, .9);
  const live = g.greatbow.fires.filter((q: any) => q.on), n = Math.round(M.full.trail.distance / M.full.trail.every);
  assert.ok(live.length >= 3 && live.length <= Math.ceil(n * M.full.trail.every / M.fire.merge) + 1, `${live.length} patches along the trail`); assert.ok(live.length <= M.pools.fires);
  for (const q of live) { assert.equal(q.r, M.fire.radius); assert.ok(Math.abs(q.y) < .01 && q.x > 0 && q.x < M.full.trail.distance + 1); }
  const xs = live.map((q: any) => q.x).sort((a: number, b: number) => a - b); for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] > M.fire.merge - 1e-6, 'spaced by the merge');
  step(g, M.fire.life); assert.ok(hitsOf(g, beside, 'fire') > 0, 'the wider fire reaches a foe 1.4 off the line');
  assert.ok(hitsOf(g, beside, 'fire') <= Math.ceil((M.fire.life + 1) / M.fire.gap) + 1, 'one fire tick a foe each gap, however the patches overlap');
  // Many full draws: the pool holds.
  for (let i = 0; i < 12; i++) { full(g); step(g, M.full.cadence + .1); assert.equal(g.greatbow.fires.length, M.pools.fires); assert.ok(g.greatbow.fires.filter((q: any) => q.on).length <= M.pools.fires); }
});

test('the side arrows fly a smooth arc: no sharp turn between frames, heading along their motion, widest at the arc, landing on the target', () => {
  const g = arena(), D = 7, t = foe(g, D); g.greatbowTarget = () => t; full(g);
  const sides = g.greatbow.arrows.filter((a: any) => a.on && a.kind === 'side'); assert.equal(sides.length, 2);
  const track = sides.map(() => ({ px: [] as number[], py: [] as number[], h: [] as number[], wide: 0, t: 0 }));
  for (let f = 0; f < 120; f++) { for (const [i, a] of sides.entries()) if (a.on) { const r = track[i]; r.px.push(a.x); r.py.push(a.y); r.h.push(Math.atan2(a.dy, a.dx)); r.wide = Math.max(r.wide, Math.abs(a.y)); r.t = f / 60; } step(g, 1 / 60); }
  for (const r of track) {
    assert.ok(r.px.length > 20, 'sampled continuously over its flight');
    let worst = 0, kink = 0;
    for (let i = 1; i < r.h.length; i++) {
      const turn = Math.abs(wrap(r.h[i] - r.h[i - 1])); worst = Math.max(worst, turn);
      if (i > 1) kink = Math.max(kink, Math.abs(turn - Math.abs(wrap(r.h[i - 1] - r.h[i - 2]))));
      const mx = r.px[i] - r.px[i - 1], my = r.py[i] - r.py[i - 1]; if (Math.hypot(mx, my) > 1e-6) assert.ok(Math.abs(wrap(Math.atan2(my, mx) - (r.h[i] + r.h[i - 1]) / 2)) < .12, 'the arrowhead faces along the curve');
    }
    assert.ok(worst < .2, `no frame turns sharply (${worst.toFixed(3)} rad)`); assert.ok(kink < .05, `the turning changes smoothly (${kink.toFixed(3)})`);
    assert.ok(Math.abs(r.wide - M.full.arc) < .2, `widest ~${M.full.arc} out (${r.wide.toFixed(2)})`);
    assert.ok(r.t > .5 && r.t < 1.1, `a flight of about the old time (${r.t.toFixed(2)} s)`);
    assert.ok(Math.hypot(r.px.at(-1) - D, r.py.at(-1)) < .5, 'it closes on the target');
  }
  assert.ok(Math.abs(track[0].wide - track[1].wide) < 1e-6, 'the two flanks mirror');
});

test('hits follow the curve: a foe on the arc is struck by a side arrow; one off it, beside the old straight legs, is not', () => {
  const g = arena(), D = 7, t = foe(g, D); g.greatbowTarget = () => t; full(g);
  const a = g.greatbow.arrows.find((q: any) => q.on && q.kind === 'side'), P = { x: 0, y: 0, dx: 1, dy: 0 };
  greatbowSidePoint(a, .5, P); const apex = foe(g, P.x, P.y); greatbowSidePoint(a, .2, P); const early = foe(g, P.x, P.y);
  const off = foe(g, 1.2, 2.2 * Math.sign(a.w)); // where an arrow running straight out to the apex would pass early, not the arc
  step(g, 2);
  assert.ok(hitsOf(g, apex, 'hit') > 0, 'struck at the apex'); assert.ok(hitsOf(g, early, 'hit') > 0, 'and early on the arc'); assert.equal(hitsOf(g, off, 'hit'), 0, 'not off the curve');
});

test('the drawn arrow and its bending streak are laid on the same curve, turned to its tangent there; the slots stay bounded', () => {
  const g = arena(), t = foe(g, 7); g.greatbowTarget = () => t; full(g); step(g, .25);
  const a = g.greatbow.arrows.find((q: any) => q.on && q.kind === 'side'), P = { x: 0, y: 0, dx: 1, dy: 0 };
  const n = greatbowEffectPlan(g, false, 'full', g.time); assert.ok(n <= GREATBOW_EFFECT_SLOTS.length);
  const near = (S: any) => { let best = Infinity, bu = 0; for (let i = 0; i <= 400; i++) { greatbowSidePoint(a, i / 400, P); const d = Math.hypot(P.x - S.x, P.y - S.y); if (d < best) { best = d; bu = i / 400; } } greatbowSidePoint(a, bu, P); return best; };
  const mine = GREATBOW_EFFECT_SLOTS.slice(0, n).filter((S: any) => (S.kind === 'arrow' || S.kind === 'streak') && near(S) < .02);
  assert.ok(mine.filter((S: any) => S.kind === 'arrow').length >= 1 && mine.filter((S: any) => S.kind === 'streak').length >= 2, 'the arrow and a streak of several pieces on the arc');
  for (const S of mine) { near(S); assert.ok(Math.abs(wrap(S.yaw - Math.atan2(P.dy, P.dx))) < .02, `${S.kind} turned to the tangent`); }
});

test('bounds: close, point-blank and walled shots stay finite; u stays in [0, 1]; a saved side arrow (and an older quadratic one) resumes on its arc', () => {
  const g = arena(); const k = greatbowState(g);
  for (const d of [.45, .6, 1, 2.5, 10, 14]) { g.enemies.length = 0; const t = foe(g, d); g.greatbowTarget = () => t; g.wall = d > 9 ? 4 : Infinity; full(g);
    for (let f = 0; f < 90; f++) { step(g, 1 / 60); for (const a of k.arrows) if (a.on) { assert.ok([a.x, a.y, a.dx, a.dy, a.u, a.w].every(Number.isFinite), `finite at ${d}`); assert.ok(a.u >= 0 && a.u <= 1); assert.ok(Math.abs(a.w) <= M.full.arc + 1e-9); } }
    assert.equal(k.arrows.length, M.pools.arrows); }
  g.enemies.length = 0; g.wall = Infinity; const t = foe(g, 7); g.greatbowTarget = () => t; full(g); step(g, .2);
  const before = k.arrows.find((q: any) => q.on && q.kind === 'side'), w = before.w, rec: any = savedGreatbow(g); const r = rec.arrows.find((q: any) => q.kind === 'side');
  const h = arena(); h.enemies = g.enemies; restoreGreatbow(h, structuredClone(rec)); const back = h.greatbow.arrows.find((q: any) => q.on && q.kind === 'side');
  assert.ok(Math.abs(back.w - w) < 1e-3 && Math.abs(back.u - before.u) < 1e-3, 'resumed on the same arc');
  // An older record kept the quadratic's control point (cx, cy), twice the width out from the chord's middle.
  const old = structuredClone(rec), q = old.arrows.find((x: any) => x.kind === 'side'); delete q.w; const mx = (q.sx + q.tx) / 2, my = (q.sy + q.ty) / 2, D = Math.hypot(q.tx - q.sx, q.ty - q.sy);
  q.cx = mx - (q.ty - q.sy) / D * r.w * 2; q.cy = my + (q.tx - q.sx) / D * r.w * 2;
  const o = arena(); o.enemies = g.enemies; restoreGreatbow(o, old); const ob = o.greatbow.arrows.find((x: any) => x.on && x.kind === 'side'); assert.ok(Math.abs(ob.w - r.w) < 1e-3, 'an older side arrow reads back its width');
  for (let f = 0; f < 90; f++) { step(o, 1 / 60); for (const a of o.greatbow.arrows) if (a.on) assert.ok([a.x, a.y, a.u].every(Number.isFinite)); }
});
