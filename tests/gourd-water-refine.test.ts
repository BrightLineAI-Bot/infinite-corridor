// The Bender's Gourd's water refinement passes (Tim: "six more visual refinement passes", on the water hands and every water
// animation): her body bends with the water in Close View (close-view-hero.ts GOURD_BEND_POSE through benders-gourd-view.ts
// gourdBodyAction) and holds nothing in hand; Standard View draws no sword arc for a gourd blow; the water is opaque (no dithered
// mesh) and banded, not striped; the Tide Fist is thrown out of the gathered fist over her shoulder; the vortex's end shoots a
// geyser; Riptide shows on her fists and round her feet; Soaked foes drip; Close View moves the rule-placed water onto the actors.
// Drawing only: nothing here changes a rule, a clock or a save.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BENDERS_GOURD as G, gourdState } from '../src/benders-gourd.ts';
import { soakFoe } from '../src/cloudfront.ts';
import { GOURD_LOOK, GOURD_BODY, GOURD_WATER_MODELS, GOURD_WATER_SLOTS, gourdBodyAction, gourdWaterPlan, gourdWaterTriangles, writeGourdWaterSlot, WATER_FLOATS } from '../src/benders-gourd-view.ts';
import { GOURD_BEND_POSE, createHeroPoseState, createHeroFrame, decodeCloseViewHero, sampleCloseViewHero } from '../src/close-view-hero.ts';
import { arena, frame, run } from './gourd-helpers.ts';

const W = GOURD_LOOK.water;
const base = (now = 5000) => { const game: any = { player: { x: 10, y: 10, facing: 'right', hp: 10 }, lastUpdateNow: now, enemies: [], save: { equipment: {} } }; gourdState(game); return game; };
const plan = (game: any, now = 5000, tier = 'full', reduce = false) => { const n = gourdWaterPlan(game, 10.5, 10.8, 0, .3, now, reduce, tier); return GOURD_WATER_SLOTS.slice(0, n).map((q) => ({ ...q })); };
const src = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('her body bends with the water: the move and hand from the gourd\'s record, the clap, and the hold (ward, gather, churn); nothing allocated', () => {
  const g = base(), out = { move: '', p: 0, lead: 1, ward: 0, gather: 0, churn: 0, spin: 0 };
  assert.equal(gourdBodyAction(g, 5000, null, out), false, 'nothing to do: nothing');
  assert.equal(gourdBodyAction(g, 5000, { weaponKind: 'salvage-blade' }, out), false, 'another weapon\'s blow is not hers');
  assert.equal(gourdBodyAction(g, 5000, { weaponKind: 'benders-gourd', gourdMove: 'slam', gourdLead: -1 }, out), true); assert.equal(out.move, 'slam'); assert.equal(out.lead, -1);
  assert.equal(gourdBodyAction(g, 5000, { weaponKind: 'benders-gourd' }, out), true); assert.equal(out.move, 'tap', 'a record without a move: a tap');
  Object.assign(g.gourd.clap, { life: G.clap.life * .5, echo: false }); assert.equal(gourdBodyAction(g, 5000, null, out), true); assert.equal(out.move, 'clap'); assert.ok(Math.abs(out.p - .5) < 1e-9);
  g.gourd.clap.life = 0; Object.assign(g.gourd.press, { on: true, released: false, held: 2 }); g.gourd.times = { medium: .3, full: .8 };
  assert.equal(gourdBodyAction(g, 5000, null, out), true); assert.equal(out.move, 'hold'); assert.ok(out.ward > 0 && out.gather > 0, `ward ${out.ward}, gather ${out.gather}`);
  assert.ok(GOURD_BODY.ward > 0 && GOURD_BODY.gather > 0 && GOURD_BODY.churn > 0);
  for (const k of ['tap', 'slam', 'punch', 'crash', 'clap']) assert.ok(GOURD_BEND_POSE.moves[k], k);
});

test('Close View: every bend pose samples finite, names its clip, and the gourd\'s blows hold nothing in hand', () => {
  const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url));
  const meta = JSON.parse(read('../assets/wayfarer/rogue-v2.json').toString('utf8')), file = read('../assets/wayfarer/rogue-v2.bin');
  const a = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), f = createHeroFrame(a), st = createHeroPoseState(a);
  const input = (action: any, reducedMotion = false) => ({ nowMs: 1e5, reducedMotion, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: .4, height: 1.3776, speed: 0, gaitPhase: 0, action, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true });
  for (const reduce of [false, true]) for (const move of ['tap', 'slam', 'punch', 'crash', 'clap', 'hold']) for (const p of [0, .2, .35, .6, .95]) {
    const action = { kind: 'melee', profile: 'gourd', phase: p, poseMs: 1e5 - 100, durationMs: 300, gourdMove: move, gourdLead: p > .5 ? -1 : 1, gourdWard: move === 'hold' ? .8 : 0, gourdGather: move === 'hold' ? p : 0, gourdChurn: move === 'hold' && p > .5 ? 1 : 0, gourdSpin: p * 3 };
    assert.ok(sampleCloseViewHero(a, st, input(action, reduce), f), `${move} ${p}`);
    assert.ok(f.positionsNormals.every(Number.isFinite), `${move} ${p}: finite`);
    assert.equal(st.clip, `derived-gourd-${move}`, `${move}: its own clip, not a stab`); }
  const cv = src('../src/close-view.ts');
  assert.match(cv, /visualRecord\?\.weaponKind==='benders-gourd'\?currentPrimary/, 'nothing in hand (the gourd\'s own carry), never the generic blade');
  assert.match(cv, /gourdBodyAction\(g, now, visualRecord, GOURD_BODY_ACTION\)/, 'a blow\'s body from its record');
  assert.match(cv, /S\.y \+= GOURD_LOOK\.water\.closeDy/, 'the rule-placed water moved onto the actors');
  assert.match(src('../src/renderer.ts'), /attackVisual\?\.weaponKind !== 'benders-gourd'/, 'Standard View: no sword arc for a gourd blow');
  assert.match(src('../src/game.ts'), /v\.gourdMove = move; v\.gourdLead = lead < 0 \? -1 : 1;/, 'the record names the move and the hand');
});

test('the water is solid (no dithered mesh) and every model fits an actor slot', () => {
  assert.ok(W.mats.alpha.every((a: number) => a > .97), `materials ${W.mats.alpha}`);
  assert.ok(W.slip.alpha.every((a: number) => a > .97), 'Slipstream\'s ribbon too (its stacks show in width and rise)');
  for (const k of Object.keys(GOURD_WATER_MODELS)) assert.ok(gourdWaterTriangles(k) > 0 && gourdWaterTriangles(k) <= 256, `${k}: ${gourdWaterTriangles(k)}`);
  assert.ok(Math.abs(W.closeDy - .37) < 1e-9, 'the same move as the Moonbeam\'s (actors stand at y + .82, the rules\' centre is y + .45)');
});

test('the Tide Fist leaves the gathered fist over her shoulder, swells and arcs onto the mark', () => {
  const T = W.tide, at = (k: number, punch = false) => { const g = base(); Object.assign(g.gourd.tide, { life: G.tide.life * (1 - k), x: 13, y: 10.8, ax: 1, ay: 0, r: G.tide.slam, punch }); return plan(g).find((q) => q.kind === 'waterFist')!; };
  const start = at(0), mid = at(T.arrive * .5), end = at(T.arrive);
  assert.ok(Math.hypot(start.x - 10.5, start.y - 10.8) < .5, `it starts at her (${start.x.toFixed(2)}, ${start.y.toFixed(2)})`);
  assert.ok(Math.abs(start.lift - T.gather.at[2]) < 1e-6 && Math.abs(start.sx - T.gather.size[1]) < 1e-6, 'at the gathered fist\'s height and size');
  assert.ok(start.x < mid.x && mid.x < end.x, 'it flies out along the aim');
  assert.equal(end.sx, T.size); assert.ok(Math.abs(end.x - (13 - T.size * T.ahead)) < 1e-9, 'and lands on the mark');
  assert.ok(mid.lift > T.gather.at[2] * .5 + T.size * .25, 'arcing over');
  for (let k = 0; k <= 1; k += .05) for (const p of [false, true]) { const s = at(k, p); assert.ok([s.x, s.y, s.lift, s.sx, s.pitch].every(Number.isFinite)); }
});

test('the vortex\'s end shoots a geyser out of the eye with the burst (none under reduced motion)', () => {
  const VW = W.vortex, at = (k: number, reduce = false) => { const g = base(), C = g.gourd.clap; Object.assign(C, { life: G.clap.life * (1 - k), x: 13, y: 10.5, ax: 1, ay: 0, neg: .8, pos: .8, kind: 'auto', vortex: true }); return plan(g, 5000, 'full', reduce); };
  const sp = at(VW.collapse + (1 - VW.collapse) * .4).find((q) => q.kind === 'waterSpout');
  assert.ok(sp && sp.x === 13 && sp.y === 10.5 && sp.sz > .5, 'out of the eye, tall');
  assert.ok(!at(VW.collapse * .5).some((q) => q.kind === 'waterSpout'), 'not while it falls in');
  assert.ok(!at(VW.collapse + .2, true).some((q) => q.kind === 'waterSpout'), 'reduced motion: none');
  const late = at(.999).find((q) => q.kind === 'waterSpout'); assert.ok(!late || late.sz < sp!.sz, 'falling back');
  assert.ok(VW.inR > .3, 'it sinks more than it narrows (no spiky knot)');
});

test('Riptide: her fists in the flash\'s white and pale cyan and a current round her feet while it runs', () => {
  const g = base(); const r = g.gourd.ripples[0]; Object.assign(r, { on: true, kind: 'own', phase: 'rise', x: 13, y: 10.5, dx: 1, dy: 0, t: .03, hand: 1, scale: 1 });
  const off = plan(g); g.gourdRiptideUntil = 6000; const on = plan(g);
  const fist = (s: any[]) => s.find((q) => q.kind === 'waterFist');
  assert.equal(fist(off).palette, 0); assert.notEqual(fist(on).palette, 0, 'the flash palette');
  assert.ok(!off.some((q) => q.kind === 'waterSlipRing') && on.some((q) => q.kind === 'waterSlipRing' && q.x === 10.5 && q.sx === W.riptide.ring), 'the current at her feet');
  g.gourdRiptideUntil = 4999; assert.ok(!plan(g).some((q) => q.kind === 'waterSlipRing'), 'gone when it ends');
});

test('Soaked foes drip onto a puddle (at most soak.max); Storm Hands crackles on them; nothing without Soaked', () => {
  const g = base(); g.enemies = Array.from({ length: 7 }, (_, i) => ({ x: 12 + i, y: 10, hp: 10 }));
  assert.ok(!plan(g).some((q) => q.kind === 'waterDrips'), 'dry: nothing');
  for (const e of g.enemies) soakFoe(e, 5000, 3);
  const s = plan(g), drips = s.filter((q) => q.kind === 'waterDrips'), pud = s.filter((q) => q.kind === 'waterPuddle');
  assert.equal(drips.length, W.soak.max); assert.equal(pud.length, W.soak.max);
  assert.ok(pud.every((q, i) => q.x === g.enemies[i].x + .5 && q.y === g.enemies[i].y + .45), 'at their feet (rule positions; close-view.ts moves them onto the actors)');
  assert.ok(drips.every((q) => q.lift <= 0 && q.lift >= -W.soak.top / 3), 'the drops slide down one step and wrap');
  for (const t of [0, 300, 600, 900]) { const d = plan(g, 5000 + t).find((q) => q.kind === 'waterDrips')!; assert.ok(Number.isFinite(d.lift)); }
  g.gourdStormUntil = 1e9; g.save.equipment = { primary: { id: G.key, name: G.name, slot: 'primary', power: 1, property: G.property }, secondary: { id: 'secondary-cloudfront-t1', name: 'Cloudfront', slot: 'secondary', power: 1, property: 'tempest' } };
  assert.ok(plan(g).some((q) => q.kind === 'waterCrackle' && q.lift > 0), 'Storm Hands: the crackle on the soaked foes');
});

test('60 s of every gourd move with cooldowns wiped each frame: the plan stays finite and bounded, the body action too', () => {
  const { g, clock } = arena({ foes: 3 }); const out = { move: '', p: 0, lead: 1, ward: 0, gather: 0, churn: 0, spin: 0 }; let worst = 0;
  for (let f = 0; f < 3600; f++) {
    g.gourdVortexReadyAt = 0; g.gourdWardReadyAt = 0; if (f % 300 === 0) { g.gourdRiptideUntil = clock.t + 2000; for (const e of g.enemies) soakFoe(e, clock.t, 2); }
    const ph = f % 120; frame(g, clock, ph === 0 || ph === 70 ? 'attack' : null, ph < 60 || (ph >= 70 && ph < 74) ? 'attack' : null, { move: f % 600 > 500 ? { x: Math.cos(f / 30), y: Math.sin(f / 30) } : null });
    for (const tier of ['full', 'balanced', 'low']) { const n = gourdWaterPlan(g, g.player.x + .5, g.player.y + .45, 0, f * .01, clock.t, f % 900 > 850, tier); worst = Math.max(worst, n); assert.ok(n <= GOURD_WATER_SLOTS.length);
      for (let i = 0; i < n; i++) { const q = GOURD_WATER_SLOTS[i]; for (const v of [q.x, q.y, q.z, q.lift, q.sx, q.sy, q.sz, q.yaw, q.pitch, q.roll, q.alpha, q.wave, q.t]) assert.ok(Number.isFinite(v), `${q.kind} at frame ${f}`); } }
    if (gourdBodyAction(g, clock.t, g.player.attackVisual, out)) assert.ok([out.p, out.ward, out.gather, out.churn, out.spin].every(Number.isFinite), `body at frame ${f}`);
  }
  assert.ok(worst > 0, 'something was drawn');
});

test('a fading piece settles into its centre, still solid, instead of thinning into the dither', () => {
  // lit materials carry +2 (WATER_LIT_ALPHA) on their alpha
  const m = GOURD_WATER_MODELS.waterFist, n = m.length / 8, out = new Float32Array(n * WATER_FLOATS);
  const draw = (alpha: number) => { const S = { kind: 'waterFist', x: 0, y: 0, z: 0, yaw: .3, pitch: .2, roll: 0, sx: 1, sy: 1, sz: 1, alpha, wave: 0, t: 0, palette: 0 };
    assert.equal(writeGourdWaterSlot(out, 0, out.length, S), out.length); let top = 0, lo = 9;
    for (let i = 0; i < n; i++) { const o = i * WATER_FLOATS; top = Math.max(top, Math.abs(out[o + 2])); const a = out[o + 9]; lo = Math.min(lo, a >= 2 ? a - 2 : a); assert.ok(out.slice(o, o + WATER_FLOATS).every(Number.isFinite)); }
    return { top, lo }; };
  const full = draw(1), late = draw(W.solid * .25);
  assert.ok(late.lo > .97 && full.lo > .97, `solid alpha ${late.lo}`);
  assert.ok(late.top < full.top * .6, 'flatter as it goes');
});
