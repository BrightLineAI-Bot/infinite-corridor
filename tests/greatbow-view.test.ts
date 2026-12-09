// The Greatbow's presentation budgets and pools (greatbow-view.ts): held gear inside the 96 triangles of held gear, the
// effect plan bounded by its slots and each tier's budget, reduced motion still and smaller, the writer inside its room, the
// hero's draw clock, the Close View wiring and the Standard View drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GREATBOW_LOOK, GREATBOW_HERO_GEAR, GREATBOW_DRAWN_GEAR, GREATBOW_SHRINE_MODEL, GREATBOW_EFFECT_SLOTS, GREATBOW_EFFECT_TRIANGLES, GREATBOW_NOCK_TRIANGLES,
  greatbowGearTriangles, greatbowEffectPlan, greatbowEffectBudget, greatbowEffectTriangles, writeGreatbowEffectSlot, writeGreatbowNock, greatbowDrawState, greatbowHeldProfile,
  drawGreatbowHeld, drawGreatbowEffects, drawGreatbowIcon, drawGreatbowShrine } from '../src/greatbow-view.ts';
import { GREATBOW as M, greatbowState, markFoe } from '../src/greatbow.ts';
import { heroGearParts, HERO_EQUIPMENT_MAX_TRIANGLES } from '../src/close-view-models.ts';
import { closeViewHeldGear } from '../src/close-view-player-presentation.ts';
import { CLOSE_VIEW_PROPS } from '../src/close-view.ts';
import { MODEL_FLOATS } from '../src/close-view-models.ts';
import { readFileSync } from 'node:fs';

const saturated = () => { const g: any = { save: { equipment: { primary: { id: M.key } } }, player: { x: 0, y: 0, hp: 1 }, enemies: [], lastUpdateNow: 5000 }, k = greatbowState(g);
  for (let i = 0; i < 40; i++) g.enemies.push({ id: `e${i}`, x: i % 8, y: Math.floor(i / 8), hp: 10, bodyRadius: i % 5 ? .38 : 1.2 });
  for (const [i, a] of k.arrows.entries()) Object.assign(a, { on: true, kind: ['tap', 'light', 'great', 'side', 'spiral', 'sky'][i % 6], x: i * .3, y: 1, dx: 1, dy: 0, age: .2, ang: i, origin: i % 3 ? 'direct' : 'echo' });
  for (const r of k.rains) Object.assign(r, { on: true, x: 3, y: 3, r: M.medium.radius, life: 2 });
  for (const [i, q] of k.fires.entries()) Object.assign(q, { on: true, x: i, y: 2, r: M.fire.radius, life: 3, max: M.fire.life });
  for (const [i, m] of k.marks.entries()) Object.assign(m, { on: true, id: `e${i}`, left: 5, foe: g.enemies[i] });
  for (const [i, b] of k.bleeds.entries()) Object.assign(b, { on: true, id: `e${i}`, left: 3, foe: g.enemies[i] });
  for (const [i, q] of k.drops.entries()) Object.assign(q, { on: true, x: i * .2, y: 4, t: .5, kind: i % 2 ? 'rain' : 'trail' });
  for (const [i, q] of k.flashes.entries()) Object.assign(q, { on: true, x: i, y: 5, life: .1, max: .25, kind: ['hit', 'land', 'stop', 'mark'][i % 4] });
  return g; };

test('held gear: braced and drawn bows stay inside the 96 triangles of held gear (and the suit\'s 220 with armour)', () => {
  const braced = greatbowGearTriangles(GREATBOW_HERO_GEAR), drawn = greatbowGearTriangles(GREATBOW_DRAWN_GEAR);
  assert.ok(braced <= 96 && drawn <= 96, `${braced} / ${drawn}`); assert.ok(drawn + 124 /* the suit's armour */ <= HERO_EQUIPMENT_MAX_TRIANGLES);
  assert.equal(heroGearParts('greatbow'), GREATBOW_HERO_GEAR); assert.equal(heroGearParts('greatbow-drawn'), GREATBOW_DRAWN_GEAR);
  assert.equal(closeViewHeldGear('greatbow')?.hand, 'left'); assert.equal(closeViewHeldGear('greatbow-drawn')?.hand, 'left');
  assert.ok(greatbowGearTriangles(GREATBOW_SHRINE_MODEL) <= 256, 'the shrine fits one actor slot'); assert.equal(CLOSE_VIEW_PROPS.objects.greatbowShrine, 'greatbowShrine');
  // the bow is about the Wayfarer's height: tip to tip in source units (.82 a recipe unit)
  let lo = Infinity, hi = -Infinity; for (const p of GREATBOW_HERO_GEAR) for (let i = 2; i < p.mesh.length; i += 9) { lo = Math.min(lo, p.mesh[i]); hi = Math.max(hi, p.mesh[i]); }
  assert.ok((hi - lo) * .82 > 1.4 && (hi - lo) * .82 < 1.9, `${((hi - lo) * .82).toFixed(2)}`);
});
test('the effect plan never passes its slots or the tier\'s triangle budget, marks first; reduced motion uses fewer slots', () => {
  const g = saturated();
  for (const tier of ['full', 'balanced', 'low']) for (const reduce of [false, true]) {
    const n = greatbowEffectPlan(g, reduce, tier); let tri = 0; for (let i = 0; i < n; i++) tri += greatbowEffectTriangles(GREATBOW_EFFECT_SLOTS[i].kind);
    assert.ok(n <= (reduce ? GREATBOW_LOOK.fx.reduced : GREATBOW_LOOK.fx.slots)); assert.ok(tri <= greatbowEffectBudget(tier), `${tier} ${tri}`);
    assert.equal(GREATBOW_EFFECT_SLOTS[0].kind, 'mark', 'marks come first');
    for (let i = 0; i < n; i++) { const S = GREATBOW_EFFECT_SLOTS[i]; for (const v of [S.x, S.y, S.z, S.yaw, S.pitch, S.scale, S.sx, S.sz, S.alpha]) assert.ok(Number.isFinite(v)); }
  }
  assert.equal(GREATBOW_EFFECT_TRIANGLES, greatbowEffectBudget('full'));
  const a = greatbowEffectPlan(g, true, 'full', 1000), snapA = JSON.stringify(GREATBOW_EFFECT_SLOTS.slice(0, a)); greatbowEffectPlan(g, true, 'full', 9000);
  assert.equal(JSON.stringify(GREATBOW_EFFECT_SLOTS.slice(0, a)), snapA, 'reduced motion: still (no flicker, spin or bob)');
  assert.equal(greatbowEffectPlan({}, false, 'full'), 0);
});
test('the writer stays inside its room and the nock arrow follows the two hands', () => {
  const g = saturated(), n = greatbowEffectPlan(g, false, 'full'), out = new Float32Array((GREATBOW_EFFECT_TRIANGLES + GREATBOW_NOCK_TRIANGLES) * 3 * MODEL_FLOATS);
  let o = 0; for (let i = 0; i < n; i++) o = writeGreatbowEffectSlot(out, o, out.length, GREATBOW_EFFECT_SLOTS[i]); assert.ok(o <= out.length); for (let i = 0; i < o; i++) assert.ok(Number.isFinite(out[i]));
  const tight = new Float32Array(10 * MODEL_FLOATS); assert.equal(writeGreatbowEffectSlot(tight, 0, tight.length, GREATBOW_EFFECT_SLOTS[0]), 0, 'a slot that does not fit is left out whole');
  const A = new Float64Array(16), B = new Float64Array(16); A[12] = 1; A[13] = 1; A[14] = 1; B[12] = 1.6; B[13] = 1; B[14] = 1.05;
  const end = writeGreatbowNock(out, 0, out.length, A, B, 1); assert.equal(end, GREATBOW_NOCK_TRIANGLES * 3 * MODEL_FLOATS);
  assert.equal(writeGreatbowNock(out, 0, out.length, A, B, .2), 0, 'not drawn: no arrow on the string');
});
test('the hero\'s draw clock: drawn within its pull, the snap after a loose, braced and drawn profiles', () => {
  const g: any = { greatbow: { hold: { elapsed: 0 }, loose: null }, lastUpdateNow: 1000 };
  assert.equal(greatbowDrawState(g).draw, 0); assert.equal(greatbowHeldProfile(g), 'greatbow');
  g.greatbow.hold.elapsed = GREATBOW_LOOK.pose.drawSec; assert.equal(greatbowDrawState(g).draw, 1); assert.equal(greatbowHeldProfile(g), 'greatbow-drawn');
  g.greatbow.hold = null; g.greatbow.loose = { at: 1000 }; assert.equal(greatbowDrawState(g, 1000).snap, 1); assert.equal(greatbowDrawState(g, 1000 + GREATBOW_LOOK.pose.snapSec * 1000).snap, 0);
});
test('Close View reserves the room once and wires the bow, its pose and its effects', () => {
  const cv = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8'), hero = readFileSync(new URL('../src/close-view-hero.ts', import.meta.url), 'utf8');
  assert.match(cv, /GREATBOW_EFFECT_TRIANGLES \* 3 \+ GREATBOW_NOCK_TRIANGLES \* 3/); assert.match(cv, /greatbowEffectPlan\(g, reduce, tier\)/); assert.match(cv, /'moonbeam','greatbow'\]\.includes/);
  assert.match(hero, /function greatbowPose\(/); assert.match(hero, /if\(bowHeld\)greatbowPose\(/);
});
test('Standard View draws the bow, its effects, its icon and its shrine without throwing', () => {
  const calls: string[] = [], ctx: any = new Proxy({}, { get: (t: any, k: string) => k in t ? t[k] : (typeof k === 'string' ? (...a: any[]) => { calls.push(k); } : undefined), set: (t: any, k: string, v: any) => { t[k] = v; return true; } });
  const g = saturated(); g.presentation = { quality: 'balanced' }; g.save.lastAim = { x: 1, y: 0 };
  drawGreatbowHeld(ctx, 10, 10, 32, 'right', g); g.greatbow.hold = { elapsed: .5 }; drawGreatbowHeld(ctx, 10, 10, 32, 'left', g);
  drawGreatbowEffects(ctx, g, (p: any) => [p.x * 32, p.y * 32], 32); drawGreatbowIcon(ctx, 0, 0, 64); drawGreatbowShrine(ctx, { x: 1, y: 1, state: 'closed' }, 32);
  assert.ok(calls.includes('stroke') && calls.includes('fill'));
  const before = calls.length; drawGreatbowEffects(ctx, g, (p: any) => [p.x, p.y], 32, []); assert.equal(calls.length, before, 'Close View draws them itself');
  markFoe;
});
