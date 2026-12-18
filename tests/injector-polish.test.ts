// The Injector's look (2026-12-18 polish passes; presentation only): the hand crossbow's aim, kick and load (close-view-hero.ts
// injectorPose; trephining-blade-view.ts drawInjectorHeld), its shots in flight, the burst by where it ended, puddles that pulse
// under foes, Frenzy round her, Overflow's drink, and the cart emptied once taken. Bounded pools, finite output, reduced motion.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { TREPHINING_ITEM, INJECTOR_ITEM } from '../src/items.ts';
import { TREPHINING_BLADE as B, bladeState, injectorBurst, bladeFoeFell, bladeLandHit } from '../src/trephining-blade.ts';
import * as CV from '../src/trephining-blade-cv.ts';
import { INJECTOR_CART_MODEL, INJECTOR_CART_OPEN_MODEL, meshTriangles, drawInjectorHeld, drawBladeEffects, drawBladeGround, drawInjectorCart, INJECTOR_STD_FIRE, PUDDLE_STD } from '../src/trephining-blade-view.ts';
import { CLOSE_VIEW_PROPS } from '../src/close-view.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero, INJECTOR_POSE } from '../src/close-view-hero.ts';

const DT = 1 / 30;
function arena() {
  const s: any = freshSave(); s.seed = 'INJ-POLISH'; s.level = 20; s.stats.Vigor = 20;
  s.equipment.primary = { id: TREPHINING_ITEM.key, name: TREPHINING_ITEM.name, slot: 'primary', power: 20, basePower: 20, upgradeRank: 0, property: TREPHINING_ITEM.property, tier: 'rare', affixes: [] };
  s.equipment.secondary = { id: INJECTOR_ITEM.key, name: INJECTOR_ITEM.name, slot: 'secondary', power: 18, basePower: 18, upgradeRank: 0, property: INJECTOR_ITEM.property, tier: 'rare', affixes: [] };
  s.activeWeaponSlot = 'secondary'; s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
  const g: any = new Game(s, 0); g.loadArea('overworld'); g.setPaused(false, 0); g.enemies = []; g.projectiles = [];
  const p = g.player; p.hp = s.maxHp; for (const t of g.map.tiles) if (Math.abs(t.x - p.x) < 8 && Math.abs(t.y - p.y) < 6) Object.assign(t, { blocked: false, kind: 'grass', structure: null, environment: null, elev: 0 });
  return { g, p, s, clock: { now: 1000 } };
}
const foe = (g: any, dx = 3, dy = 0, id = 'f') => { const p = g.player, e = g.createEnemyFromSpawn({ id, kind: 'ashling', x: p.x + dx, y: p.y + dy, traits: [] }, 'overworld'); e.hp = e.maxHp = 1e6; e.damage = 0; g.enemies.push(e); return e; };
const fakeCtx = () => new Proxy({ calls: 0 }, { get: (t: any, k) => (k in t ? t[k] : () => { t.calls++; }), set: (t: any, k, v) => { t[k] = v; return true; } });

test('the burst knows where it ended: on a foe it splashes up its body, on a wall back off it, else on the ground; the flash pool never grows', () => {
  const { g, p } = arena(); const K = bladeState(g), e = foe(g, 3, 0); const n = K.flashes.length;
  injectorBurst(g, { x: e.x + .5, y: e.y + .45, dx: 1, dy: 0 }); let f = K.flashes.find((q: any) => q.life > 0 && q.kind === 'ampoule'); assert.equal(f.z, B.injector.burst.foe.z); assert.equal(f.r, B.injector.burst.foe.r);
  for (const q of K.flashes) q.life = 0; injectorBurst(g, { x: p.x + .5, y: p.y + 3.5, dx: 0, dy: 1 }); f = K.flashes.find((q: any) => q.life > 0); assert.equal(f.z, B.injector.burst.end.z, 'open ground');
  const W = g.map.width || Math.round(Math.sqrt(g.map.tiles.length)), wx = Math.floor(p.x) + 1, wy = Math.floor(p.y) + 4; g.map.tiles[wy * W + wx].blocked = true;
  for (const q of K.flashes) q.life = 0; injectorBurst(g, { x: wx - .2, y: wy + .5, dx: 1, dy: 0 }); f = K.flashes.find((q: any) => q.life > 0); assert.equal(f.z, B.injector.burst.wall.z, 'a wall');
  for (let i = 0; i < 40; i++) injectorBurst(g, { x: p.x + 1 + (i % 5), y: p.y, dx: 1, dy: 0 }); assert.equal(K.flashes.length, n); assert.equal(K.puddles.length, B.injector.puddle.pool);
});

test('Close View: shots, bursts, pulses, Frenzy and the drink stay in the fixed pool under every budget, finite, fewer with reduced motion', () => {
  const { g, p, clock } = arena(); const K = bladeState(g); for (let i = 0; i < 6; i++) foe(g, 2 + (i % 3) * .6, (i - 2.5) * .4, `cv${i}`);
  const out = new Float32Array(CV.BLADE_EFFECT_TRIANGLES * 3 * 10 + 30), seen = new Set();
  for (let f = 0; f < 150; f++) {
    if (f % 6 === 0) g.fireSecondary(clock.now, { x: 1, y: 0 });
    if (f % 20 === 10) { injectorBurst(g, { x: p.x + 2.5, y: p.y + .45, dx: 1, dy: 0 }); bladeLandHit(g, g.enemies[0], clock.now); }
    if (f % 30 === 25) bladeFoeFell(g, g.enemies[0]);
    g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, clock.now += DT * 1000);
    for (const tier of ['full', 'balanced', 'low']) for (const reduce of [false, true]) {
      const n = CV.bladeEffectPlan(g, reduce, tier, clock.now); assert.ok(n <= (reduce ? CV.BLADE_CV.reduced : CV.BLADE_CV.slots));
      let tri = 0, off = 0; for (let i = 0; i < n; i++) { const S = CV.BLADE_EFFECT_SLOTS[i]; seen.add(S.kind); tri += CV.bladeEffectTriangles(S.kind); off = CV.writeBladeEffectSlot(out, off, out.length, S); }
      assert.ok(tri <= CV.bladeEffectBudget(tier)); for (let i = 0; i < off; i++) if (!Number.isFinite(out[i])) assert.fail(`NaN at ${i}`);
    }
  }
  for (const k of ['bolt', 'ampoule', 'boltTrail', 'shard', 'mote', 'ringBlood']) assert.ok(seen.has(k), `drawn: ${k} (${[...seen].join(', ')})`);
  assert.equal(CV.BLADE_EFFECT_SLOTS.length, CV.BLADE_CV.slots); assert.ok(CV.bladeEffectTriangles('shard') > 0 && CV.bladeEffectTriangles('mote') > 0);
});

test('Standard View: the kick, the string, the load, the burst, the drink, pulses and Frenzy pips draw without throwing, reduced motion too', () => {
  const { g, p, clock } = arena(); const K = bladeState(g), e = foe(g, 2.5, 0);
  injectorBurst(g, { x: e.x + .5, y: e.y + .45, dx: 1, dy: 0 }); K.frenzy.stacks = 3; bladeFoeFell(g, e); g.projectiles.push({ injector: true, ampoule: true, x: p.x + 1, y: p.y, dx: 1, dy: 0, age: .1 }, { injector: true, x: p.x + 1.5, y: p.y, dx: 1, dy: 0, age: .1 });
  for (const still of [false, true]) { g.presentation = { reduceMotion: still, effectiveQuality: still ? 'low' : 'full' };
    for (const k of [-1, 0, .05, .2, .5, .9, 1]) for (const load of [false, true]) { const c = fakeCtx(); drawInjectorHeld(c, 100, 100, 32, 'right', k >= 0, k, load, still); drawInjectorHeld(c, 100, 100, 32, 'left', k >= 0, k, load, still); assert.ok(c.calls > 5); }
    const c = fakeCtx(); drawBladeEffects(c, g, (q: any) => [q.x * 32, q.y * 32], 32, clock.now / 1000); drawBladeGround(c, g, 32, clock.now); assert.ok(c.calls > 20);
    for (const state of ['closed', 'opened']) drawInjectorCart(fakeCtx(), { x: 2, y: 2, state }, 32); }
  assert.ok(INJECTOR_STD_FIRE.kickAt < INJECTOR_STD_FIRE.recover && INJECTOR_STD_FIRE.load[0] < INJECTOR_STD_FIRE.load[1]); assert.ok(PUDDLE_STD.grow > 0 && PUDDLE_STD.grow < 1);
});

test('Close View hero: the Injector is aimed, kicks back on the shot and settles; the free hand comes up to seat an ampoule', () => {
  const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), raw = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
  const asset = decodeCloseViewHero(meta, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const at = (phase: number, load = false, reduce = false) => { const state = createHeroPoseState(asset), frame = createHeroFrame(asset);
    assert.ok(sampleCloseViewHero(asset, state, { nowMs: 2000, reducedMotion: reduce, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, alpha: 1, tint: [1, 1, 1], hitFlash: 0, heldProfile: 'emitter', handProfile: 'emitter', injectorHold: true,
      action: { kind: 'ranged', profile: 'emitter', phase, durationMs: 200, yaw: 0, injectorLoad: load } }, frame));
    return { clip: state.clip, grip: [frame.leftSocket[12], frame.leftSocket[13], frame.leftSocket[14]], free: [frame.rightSocket[12], frame.rightSocket[13], frame.rightSocket[14]] }; };
  const aim = at(.6), kick = at(INJECTOR_POSE.kickAt), d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  assert.equal(aim.clip, 'derived-injector'); assert.ok(aim.grip[0] > .2, `aimed forward (${aim.grip[0].toFixed(2)})`);
  assert.ok(d(aim.grip, kick.grip) > .03, `the kick moves the hand (${d(aim.grip, kick.grip).toFixed(3)})`); assert.ok(kick.grip[0] < aim.grip[0], 'back toward her');
  assert.ok(d(at(INJECTOR_POSE.kickAt, false, true).grip, aim.grip) < d(kick.grip, aim.grip), 'reduced motion: a smaller kick');
  const mid = (INJECTOR_POSE.load.from + INJECTOR_POSE.load.to) / 2 + .05, loaded = at(mid, true), plain = at(mid, false);
  assert.ok(d(loaded.free, plain.free) > .05, 'the free hand comes up to the magazine'); assert.ok(d(loaded.free, loaded.grip) < d(plain.free, plain.grip), 'toward the crossbow');
});

test('the cart: emptied, its own model (cloth thrown back, no crossbow); both inside one actor slot; the wheel faces up', () => {
  assert.ok(meshTriangles(INJECTOR_CART_MODEL) <= 256 && meshTriangles(INJECTOR_CART_OPEN_MODEL) <= 256); assert.ok(meshTriangles(INJECTOR_CART_OPEN_MODEL) < meshTriangles(INJECTOR_CART_MODEL));
  for (const parts of [INJECTOR_CART_MODEL, INJECTOR_CART_OPEN_MODEL]) for (const q of parts) assert.ok(q.mesh.every(Number.isFinite));
  assert.equal(CLOSE_VIEW_PROPS.objects.injectorCartOpen, 'injectorCartOpen'); assert.ok(CLOSE_VIEW_PROPS.glow.injectorCartOpen);
  let up = 0; for (const q of INJECTOR_CART_MODEL) for (let i = 0; i < q.mesh.length; i += 9) if (q.mesh[i + 2] > .55 && q.mesh[i + 5] > .9) up++; assert.ok(up >= 24, `the wheel's upward faces (${up})`);
});
