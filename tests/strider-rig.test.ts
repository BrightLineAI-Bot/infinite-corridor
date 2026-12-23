// The Strider Rig (Tim, 2026-11-30; strider-rig.ts): a three-legged walker ridden from a slot set to Item (never spent). Riding,
// a hip gatling bursts with every attack and a rocket salvo fires every few seconds at foes near (the telegraph is only the
// blast's own circle); it steps up one height tier without a jump; every fifth dodge is a jet-boosted burst. The robot and the
// power suit ride it too; deep water puts the rider off. Found once a world as a wreck laid last on new ground; Sela builds spares.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRIDER_RIG, STRIDER_FIND, STRIDER_RECIPE, ensureStriderRig, forgeStriderRig, striderFindCandidate, chooseStriderFind, openStriderWreck, striderScent, striderInBlast, drawStrider, drawStriderLegsStd, drawStriderSeatStd, drawStriderDomeStd, striderGait, striderSettle, striderAbsorb, striderPlateCapacity, rebuildStriderRig, createStriderPool, striderJetPresentation } from '../src/strider-rig.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero, closeViewHeroBodyAsset } from '../src/close-view-hero.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { canStep } from '../src/landscape.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { BUTTON_ITEMS, assignPresetItem, setSlot, ensureSlots } from '../src/spell-slots.ts';
import { modelSupported, modelTriangleCount, writeCloseViewModel } from '../src/close-view-models.ts';

const DT = 1 / 50;
const R = STRIDER_RIG, G = R.gatling, RK = R.rockets, D = R.dodge;
const tiles = (f: (x: number, y: number) => any = () => ({})) => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false, elev: 0, ...f(i % 32, Math.floor(i / 32)) }));
const PIKE = () => ({ id: 'primary-cinder-pike', name: 'Cinder Pike', slot: 'primary', power: 30, property: 'reach', tier: 'epic', affixes: [] });
function arena({ rig = true, riding = false, foes = [] as number[][], map = null as any, area = 'dungeon', fin = 20 } = {}) {
  const s: any = freshSave(); s.seed = 'RIG-ARENA'; s.level = 30; s.stats.Finesse = fin; s.maxHp = 400; s.equipment.primary = PIKE();
  if (rig) s.consumables.striderRig = 1;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: {}, objects: [], enemySpawns: [], tiles: tiles(), ...(map || {}) };
  g.area = area; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 400, maxHp: 400, invulnerableUntil: 1e15, stamina: 999, maxStamina: 999 }); s.maxStamina = 999; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('ashling', x, y), { id: `foe-${i}`, hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true }));
  if (riding) assert.ok(g.useConsumable(R.item, 1000), g.message);
  return g;
}
function driver() {
  const pressed = new Set<string>(), held = new Set<string>();
  return { pressed, input: { state: { x: 0, y: 0 }, consume: (k: string) => pressed.delete(k), held: (k: string) => held.has(k), reset() {} } };
}
function step(g: any, now: { t: number }, n: number, input: any, each: (i: number) => void = () => {}) { for (let i = 0; i < n; i++) { each(i); now.t += DT * 1000; g.update(DT, input, now.t); } }
const lost = (g: any) => g.enemies.reduce((n: number, e: any) => n + (e.maxHp - e.hp), 0);
const shotsOn = (g: any) => (g.strider?.shots || []).filter((q: any) => q.on).length;

test('the item: a slot set to Item mounts the rig and the next press steps off; it is never spent; none, none to ride', () => {
  assert.ok(BUTTON_ITEMS.includes(R.item));
  const g = arena(); ensureSlots(g.save); setSlot(g.save, 'b', 'item'); assert.ok(assignPresetItem(g.save, g.save.magicSkills.preset || 0, R.item).ok);
  const item = g.save.magicSkills.presets[g.save.magicSkills.preset || 0].item; assert.equal(item, R.item);
  assert.ok(g.useButtonItem(item, 1000)); assert.equal(g.save.striderRig.riding, true); assert.equal(g.message, R.say.on);
  assert.equal(g.save.consumables.striderRig, 1, 'not spent');
  assert.ok(g.useButtonItem(item, 1100)); assert.equal(g.save.striderRig.riding, false); assert.equal(g.message, R.say.off); assert.equal(g.save.consumables.striderRig, 1);
  const none = arena({ rig: false }); assert.equal(none.useButtonItem(R.item, 1000), false); assert.equal(none.message, R.say.none); assert.equal(none.save.striderRig.riding, false);
  const main = readFileSync('src/main.ts', 'utf8'); assert.match(main, /striderRig: '<svg/); assert.match(main, /striderRig: "Strider Rig"/); assert.equal(R.name, 'Strider Rig');
});

test('the gatling fires only on attacks while riding: a burst of real shots along the aim that stop on a foe or a wall', () => {
  const now = { t: 1000 }, { pressed, input } = driver();
  const g = arena({ riding: true, foes: [[14, 10]] });
  step(g, now, 50, input); assert.equal(shotsOn(g), 0, 'riding, no attack: no shots'); assert.equal(lost(g), 0);
  pressed.add('attack'); step(g, now, 1, input); step(g, now, 9, input);
  const fired = g.strider.shots.filter((q: any) => q.on || q.left > 0).length; assert.equal(fired, G.count, 'one burst of three');
  step(g, now, 30, input); assert.ok(lost(g) > 0, 'the bullets strike the foe four tiles off (out of the pike\'s reach)'); assert.equal(shotsOn(g), 0, 'each stopped on it');
  // not riding: an attack fires nothing
  const h = arena({ riding: false, foes: [[14, 10]] }), d2 = driver(); d2.pressed.add('attack'); step(h, now, 30, d2.input); assert.equal(lost(h), 0); assert.equal(shotsOn(h), 0);
  // a wall stops them
  const w = arena({ riding: true, foes: [[16, 10]], map: { tiles: tiles((x) => (x === 12 ? { blocked: true } : {})) } }), d3 = driver(); d3.pressed.add('attack'); step(w, now, 40, d3.input); assert.equal(lost(w), 0, 'the wall took them');
  // at most one burst every `rate` s, however fast the presses
  const q = arena({ riding: true, foes: [] }), d4 = driver(); let bursts = 0, last = q.strider.queue; step(q, now, 100, d4.input, () => { d4.pressed.add('attack'); if (q.strider.queue > last) bursts++; last = q.strider.queue; });
  assert.ok(bursts <= Math.ceil(100 * DT / G.rate) + 1, `bursts ${bursts}`);
});

test('rockets fire on their clock when a foe is near; the telegraph is only the blast\'s own circle, and the blast hits only there', () => {
  const now = { t: 1000 }, { input } = driver();
  const far = arena({ riding: true, foes: [[10 + RK.near + 2, 10]] }); step(far, now, Math.ceil(RK.every / DT) + 5, input); assert.equal(far.strider.rockets.filter((r: any) => r.on).length, 0, 'no foe near: no salvo'); assert.equal(far.strider.salvo, 0);
  const g = arena({ riding: true, foes: [[14, 10], [14, 13]] });
  step(g, now, Math.round(RK.every / DT) - 3, input); assert.equal(g.strider.rockets.filter((r: any) => r.on).length, 0, 'not yet');
  step(g, now, 5, input); const live = g.strider.rockets.filter((r: any) => r.on); assert.equal(live.length, RK.count, 'a salvo of three');
  for (const r of live) assert.ok(g.enemies.some((e: any) => Math.hypot(e.x - r.tx, e.y - r.ty) < .05), 'each marks where a foe stood');
  // the telegraph: one circle per rocket, at its landing point, of exactly the blast's radius (pink)
  const arcs: any[] = []; const ctx: any = new Proxy({}, { get: (_t, k) => k === 'arc' ? (x: number, y: number, r: number) => arcs.push([x, y, r]) : k === 'canvas' ? {} : typeof k === 'string' && /^(fillStyle|strokeStyle|lineWidth|globalAlpha|lineCap)$/.test(k) ? undefined : () => {}, set: () => true });
  const s = 32, toScreen = (q: any) => [q.x * s, q.y * s]; drawStrider(ctx, g, toScreen, s, 0);
  for (const r of live) assert.ok(arcs.some(([x, y, rad]) => Math.abs(x - (r.tx + .5) * s) < 1e-6 && Math.abs(y - (r.ty + .45) * s) < 1e-6 && Math.abs(rad - RK.radius * s) < 1e-6), 'a circle of the blast\'s radius at the landing point');
  // a foe that walks out of the circle before it lands is not hit; one inside is
  const [a, b] = g.enemies; b.x = live.find((r: any) => Math.abs(r.ty - 13) < .05).tx + RK.radius + .3; const beforeB = b.hp, beforeA = a.hp;
  step(g, now, Math.ceil(RK.flight / DT) + 2, input); assert.ok(a.hp < beforeA, 'the foe in the circle took the blast'); assert.equal(b.hp, beforeB, 'the one that left it did not');
  assert.equal(striderInBlast({ tx: 0, ty: 0 }, { x: RK.radius - .01, y: 0 }), true); assert.equal(striderInBlast({ tx: 0, ty: 0 }, { x: RK.radius + .01, y: 0 }), false);
});

test('damage: the gatling and rockets add about 5% to a build\'s damage (Finesse pike, Might cleaver, Focus blade; one foe and a crowd)', () => {
  const builds = [['Finesse', PIKE()], ['Might', { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 30, property: 'impact', tier: 'epic', affixes: [] }], ['Focus', { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 30, property: 'steady', tier: 'epic', affixes: [] }]] as const;
  const out: string[] = [];
  for (const [stat, weapon] of builds) for (const crowd of [false, true]) {
    const dmg = (riding: boolean) => { const g = arena({ riding, foes: crowd ? [[11.2, 10], [11.6, 10.6], [11.6, 9.4], [12.2, 10], [10.8, 10.9]] : [[11.2, 10]] }); g.save.stats[stat] = 40; g.save.equipment.primary = { ...weapon };
      const now = { t: 1000 }, { pressed, input } = driver(); step(g, now, Math.round(30 / DT), input, () => { pressed.add('attack'); g.player.x = 10; g.player.y = 10; g.save.lastAim = { x: 1, y: 0 }; }); assert.equal(g.save.striderRig.riding, riding, 'still riding (no blows)'); return lost(g); };
    const base = dmg(false), rig = dmg(true), share = rig / base - 1; out.push(`${stat}${crowd ? ' crowd' : ''} ${(share * 100).toFixed(1)}%`);
    assert.ok(share >= .03 && share <= .08, `${stat}${crowd ? ' crowd' : ''}: +${(share * 100).toFixed(1)}% (base ${base}, rig ${rig})`);
  }
  console.log('strider rig damage share:', out.join(', '));
});

test('the rig steps up one height tier without a jump, never two; walking is a little faster', () => {
  const mk = (riding: boolean, second: number) => arena({ riding, rig: true, area: 'overworld', map: { landscape: true, tiles: tiles((x) => ({ kind: 'grass', elev: x >= 13 ? (x >= 16 ? second : 1) : 0 })) } });
  const walk = (g: any, secs: number) => { const now = { t: 1000 }, { input } = driver(); input.state.x = 1; step(g, now, Math.round(secs / DT), input); return g.player.x; };
  const on = mk(true, 3), off = mk(false, 3);
  const xOn = walk(on, 2.2), xOff = walk(off, 2.2);
  assert.ok(xOff < 12.5, `on foot the one-tier ledge stops her (${xOff})`); assert.ok(xOn > 13.2 && xOn < 15.55, `riding she walks up onto it, and the next (two tiers higher) stops her (${xOn})`);
  const two = mk(true, 3); two.map.tiles.forEach((t: any) => { if (t.x >= 13) t.elev = 2; }); const x2 = walk(two, 2); assert.ok(x2 < 12.5, `a two-tier step stops her riding (${x2})`);
  // the step rule itself
  const map: any = { landscape: true, width: 32, tiles: tiles((x) => ({ elev: x >= 11 ? (x - 10) : 0 })) };
  assert.equal(canStep({ isPlayer: true, stepUp: 1 }, map, 32, 10.4, 10, 10.6, 10), true); assert.equal(canStep({ isPlayer: true }, map, 32, 10.4, 10, 10.6, 10), false);
  const cliff: any = { landscape: true, width: 32, tiles: tiles((x) => ({ elev: x >= 11 ? 2 : 0 })) }; assert.equal(canStep({ isPlayer: true, stepUp: 1 }, cliff, 32, 10.4, 10, 10.6, 10), false);
  // pace: STRIDER_RIG.speed on flat ground
  const f1 = arena({ riding: true }), f0 = arena({ riding: false }); const a1 = walk(f1, 1), a0 = walk(f0, 1); assert.ok(Math.abs((a1 - 10) / (a0 - 10) - R.speed) < .02, `pace ${(a1 - 10) / (a0 - 10)}`);
});

test('burst dodge: every fifth dodge riding goes farther with longer i-frames and a jet; the count clears on stepping off', () => {
  const g = arena({ riding: true }), now = { t: 1000 }, { pressed, input } = driver();
  const dodgeOnce = () => { g.player.x = 10; g.player.y = 10; g.player.invulnerableUntil = 0; const x0 = g.player.x; input.state.x = 1; pressed.add('dodge'); step(g, now, 1, input); const burst = g.player.burstDodge === true, iframes = g.player.invulnerableUntil - now.t, jet = !!g.strider.flame.on; input.state.x = 0; step(g, now, 30, input); return { d: g.player.x - x0, burst, iframes, jet }; };
  const runs = Array.from({ length: 10 }, dodgeOnce);
  const normal = runs[0].d;
  for (const i of [0, 1, 2, 3, 5, 6, 7, 8]) { assert.equal(runs[i].burst, false, `dodge ${i + 1} is ordinary`); assert.ok(Math.abs(runs[i].d - normal) < .05); }
  for (const i of [4, 9]) { assert.equal(runs[i].burst, true, `dodge ${i + 1} bursts`); assert.ok(runs[i].jet, 'with its jet'); assert.ok(Math.abs(runs[i].d / normal - D.burstDistance) < .12, `distance ${runs[i].d / normal}`); assert.ok(runs[i].iframes >= D.burstIframes - 25, 'longer i-frames'); }
  // off the rig the count clears; dodges on foot never burst
  for (let i = 0; i < 3; i++) dodgeOnce(); assert.equal(g.save.striderRig.dodges, 3); g.useConsumable(R.item, now.t); assert.equal(g.save.striderRig.dodges, 0);
  for (let i = 0; i < 6; i++) assert.equal(dodgeOnce().burst, false, 'on foot');
  g.useConsumable(R.item, now.t); const after = Array.from({ length: 5 }, dodgeOnce).map((r) => r.burst); assert.deepEqual(after, [false, false, false, false, true], 'counted afresh');
  // reduced motion: one still flame, no smoke
  const q = arena({ riding: true }); q.presentation = { ...(q.presentation || {}), reduceMotion: true }; q.save.striderRig.dodges = D.burstEvery - 1; const d2 = driver(); d2.input.state.x = 1; d2.pressed.add('dodge'); step(q, now, 10, d2.input);
  assert.equal(q.strider.puffs.filter((p: any) => p.on).length, 0); assert.ok(q.strider.flame.on); const j = striderJetPresentation(q); assert.equal(j.scale, 1);
});

test('dodges ride up slopes tier by tier; a two-tier step stops them; a burst over a hole falls as an ordinary dodge does', () => {
  const slope = () => arena({ riding: true, area: 'overworld', map: { landscape: true, tiles: tiles((x) => ({ kind: 'grass', elev: Math.max(0, Math.min(4, x - 10)) })) } });
  const dodge = (g: any, burst: boolean) => { if (burst) g.save.striderRig.dodges = D.burstEvery - 1; const now = { t: 1000 }, { pressed, input } = driver(); input.state.x = 1; pressed.add('dodge'); step(g, now, 1, input); input.state.x = 0; step(g, now, 20, input); return g.player.x; };
  for (const burst of [false, true]) { const g = slope(); g.player.x = 10.2; const x = dodge(g, burst); assert.ok(x > 11.2, `${burst ? 'burst' : 'regular'} dodge climbs the slope (${x})`); }
  const cliff = arena({ riding: true, area: 'overworld', map: { landscape: true, tiles: tiles((x) => ({ kind: 'grass', elev: x >= 11 ? 2 : 0 })) } }); cliff.player.x = 10; assert.ok(dodge(cliff, true) < 10.55, 'a two-tier step stops even a burst');
  // a hole (abyss): the burst behaves as an ordinary dodge would (no protection added)
  const hole = (burst: boolean) => { const g = arena({ riding: true, map: { tiles: tiles((x) => (x === 11 ? { kind: 'abyss' } : {})) } }); g.player.invulnerableUntil = 0; g.player.x = 9.8; const hp = g.player.hp; dodge(g, burst); return { fell: g.player.hp < hp || !!g.fallen || g.save.worldFlags?.deaths > 0, x: g.player.x }; };
  const reg = hole(false), bur = hole(true); assert.equal(bur.fell, reg.fell, 'the same outcome at the hole'); assert.ok(reg.fell, 'an ordinary dodge into the abyss falls');
});

test('the robot and the power suit ride the rig too; deep water puts the rider off and forbids mounting; shallows are fine', () => {
  for (const empowered of [false, true]) {
    const g = arena({ rig: true }); g.save.mech = { ...(g.save.mech || {}), built: true, active: true, mode: 'robot', plate: 100, fuel: 1, cooldown: 0, empowered };
    assert.ok(g.mechUp(), 'the robot is up'); assert.ok(g.useConsumable(R.item, 1000), g.message); assert.equal(g.save.striderRig.riding, true);
    const now = { t: 1000 }, { pressed, input } = driver(); step(g, now, 3, input); assert.equal(g.player.stepUp, R.climb, `${empowered ? 'the power suit' : 'the robot'} climbs on it`);
    g.enemies = [Object.assign(createCombatant('ashling', 14, 10), { id: 'm', hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true })];
    pressed.add('attack'); step(g, now, 30, input); assert.ok(g.strider.shots.some((q: any) => q.left < G.range) || lost(g) > 0, 'and its gatling fires');
  }
  const deep = arena({ rig: true }); deep.swimming = true; assert.equal(deep.useConsumable(R.item, 1000), false); assert.equal(deep.message, R.say.deep); assert.equal(deep.save.striderRig.riding, false);
  const now = { t: 1000 };
  for (const swim of ['robot', 'swimmer']) { const slip = arena({ riding: true, area: 'overworld', map: { landscape: true, tiles: tiles((x) => (x >= 12 ? { kind: 'ocean', elev: 0 } : { kind: 'grass', elev: 0 })) } }), { input } = driver();
    if (swim === 'robot') slip.save.mech = { ...(slip.save.mech || {}), built: true, active: true, mode: 'robot', plate: 100, fuel: 1, cooldown: 0 }; else slip.save.capabilities = { ...(slip.save.capabilities || {}), swim: true };
    input.state.x = 1; step(slip, now, 120, input, () => { slip.player.hp = 400; }); assert.ok(slip.player.x > 12.3, `${swim}: into the water (${slip.player.x})`); assert.equal(slip.save.striderRig.riding, false, `${swim}: off the rig in deep water`); if (swim === 'swimmer') assert.equal(slip.swimming, true); }
  const sh = arena({ riding: true, area: 'overworld', map: { landscape: true, tiles: tiles(() => ({ kind: 'shallows', elev: 0 })) } }), d = driver(); d.input.state.x = 1; step(sh, now, 40, d.input); assert.equal(sh.save.striderRig.riding, true, 'wading the shallows'); assert.ok(sh.player.x > 11);
  const boat = arena({ rig: true }); boat.save.boat = { ...(boat.save.boat || {}), aboard: true }; assert.equal(boat.useConsumable(R.item, 1000), false);
});

test('both views draw it: machined legs, the seated rider, the robot\'s dome (bounded strokes); Close View models within budget; wired in', () => {
  let ops = 0; const ctx: any = new Proxy({}, { get: (_t, k) => k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : typeof k === 'string' && /^(fillStyle|strokeStyle|lineWidth|globalAlpha|lineCap|lineJoin)$/.test(k) ? undefined : () => { ops++; }, set: () => true });
  const walk = { ...striderGait(1.2, 1, 0, false, false) }; drawStriderLegsStd(ctx, 100, 100, 32, walk, 'right'); const legOps = ops;
  drawStriderLegsStd(ctx, 100, 100, 32, { ...striderGait(1.2, 1, 0, false, true) }, 'left'); assert.equal(ops - legOps, legOps, 'the same strokes with reduced motion'); assert.ok(legOps < 200);
  for (const rider of ['wayfarer', 'suit', 'dome']) drawStriderSeatStd(ctx, 100, 100, 32, 'right', true, rider, walk); drawStriderDomeStd(ctx, 100, 100, 32, 'down', 0, false, walk);
  for (const k of ['striderRig', 'striderDome', 'striderJet']) { assert.ok(modelSupported(k), k); assert.ok(modelTriangleCount(k) <= 256, `${k}: ${modelTriangleCount(k)} triangles`); }
  const r = readFileSync('src/renderer.ts', 'utf8'), cv = readFileSync('src/close-view.ts', 'utf8');
  assert.match(r, /drawStriderLegsStd\(/); assert.match(r, /drawStriderSeatStd\(/); assert.match(r, /else if \(rigDome\) drawStriderDomeStd\(/, 'the robot rides as a dome');
  assert.match(r, /drawPowerSuit\(ctx, p\.x, p\.y - \(lift \+ mechLift \+ hover \+ seat\)/, 'the suit sits up on the rig');
  assert.match(cv, /kind: 'striderRig'/); assert.match(cv, /closeViewStriding\(g\) \? STRIDER_RIG\.view\.seat/); assert.match(cv, /'striderDome' \/\* the robot rides the rig/); assert.match(cv, /input\.seat = closeViewStriding\(g\) \? 1 : 0/);
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) assert.match(readFileSync(f, 'utf8'), /strider-rig/, f);
});

test('the gait: the legs lift in turn with the walk and bob the body; idle shuffles; a dodge scurries; reduced motion holds them still', () => {
  const g0 = { ...striderGait(0, 1, 0, false, false) }, g1 = { ...striderGait(1, 1, 0, false, false) };
  assert.ok(g1.bob > 0 && g1.bob <= R.view.bob + 1e-9, 'a bob'); assert.equal(g0.bob, 0, 'none at the plant');
  const idleA = { ...striderGait(0, 0, 0, false, false) }, idleB = { ...striderGait(0, 0, 300, false, false) }; assert.ok(idleB.phase > idleA.phase && idleA.pace === R.view.idle.pace, 'the idle shuffle turns over slowly');
  const run = { ...striderGait(0, .5, 0, false, false) }, dodge = { ...striderGait(0, .5, 0 + 270, true, false) }; assert.equal(dodge.pace, 1); assert.ok(dodge.phase - run.phase >= 2.9, 'a dodge scurries');
  assert.deepEqual({ ...striderGait(2, 1, 900, true, true) }, { phase: 0, pace: 0, bob: 0 }, 'reduced motion: still');
  // climbing on, the rider settles onto the saddle, then sits still; reduced motion: no settle
  const g = arena({ riding: true }), now = { t: 1000 }, { input } = driver(); const s0 = striderSettle(g); assert.ok(Math.abs(s0 - R.view.settle.drop) < 1e-9, 'she starts a little high');
  step(g, now, 5, input); const s1 = striderSettle(g); assert.ok(s1 > 0 && s1 < s0, 'easing down'); step(g, now, Math.ceil(R.view.settle.s / DT), input); assert.equal(striderSettle(g), 0, 'settled');
  const q = arena({ riding: false }); q.presentation = { ...(q.presentation || {}), reduceMotion: true }; q.useConsumable(R.item, 1000); assert.equal(striderSettle(q), 0);
  // Close View: each leg turns on its own swing; the model's vertices change with the gait phase and not at pace 0
  const write = (phase: number, pace: number) => { const out = new Float32Array(256 * 3 * 16 * 4); const n = writeCloseViewModel(out, 0, { kind: 'striderRig', x: 0, y: 0, z: 0, yaw: 0, phase, pace, pose: pace ? 'walk' : 'idle', amount: 0, alpha: 1 }); return Array.from(out.subarray(0, n)); };
  assert.ok(write(0, 1).length > 0); const diff = (a: number[], b: number[]) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0); assert.ok(diff(write(.5, 1), write(2.6, 1)) > 10 * diff(write(.5, 0), write(2.6, 0)) + 1, 'the legs move through the stride, and only with the gait');
});

test('seated in Close View: hips on the saddle, thighs forward, shins down, both bodies; the arms are the action\'s own', () => {
  const meta = JSON.parse(readFileSync('assets/wayfarer/rogue-v2.json', 'utf8')), raw = readFileSync('assets/wayfarer/rogue-v2.bin'), base = decodeCloseViewHero(meta, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  for (const body of ['male', 'female']) {
    const asset = closeViewHeroBodyAsset(base, body);
    const pose = (seat: number, action: any = null) => { const state = createHeroPoseState(asset), frame = createHeroFrame(asset); assert.ok(sampleCloseViewHero(asset, state, { nowMs: 1000, reducedMotion: false, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.38, speed: 0, gaitPhase: 0, heldProfile: 'melee', handProfile: 'melee', seat, action }, frame)); return { g: Float64Array.from(state.global), p: Float64Array.from(state.pose), floor: state.drawFloor }; };
    const stand = pose(0), sit = pose(1), at = (q: any, n: number) => [q.g[n * 16 + 12], q.g[n * 16 + 13], q.g[n * 16 + 14]];
    for (const [knee, ankle] of [[29, 1], [31, 36]]) {
      const k0 = at(stand, knee), k1 = at(sit, knee), hip = at(sit, 33), hip0 = at(stand, 33), a1 = at(sit, ankle), L = hip0[1] - at(stand, ankle)[1];
      assert.ok((k1[2] - hip[2]) - (k0[2] - hip0[2]) > .2 * L, `${body}: the knee forward of the hip (${((k1[2] - hip[2]) / L).toFixed(2)} legs)`);
      assert.ok(k1[1] > k0[1], `${body}: the knee raised`); assert.ok(a1[1] < k1[1], `${body}: the shin hangs down from the knee`);
    }
    assert.ok(Math.abs(sit.floor - sit.g[33 * 16 + 13]) < 1e-9, `${body}: placed by the hips (liftZ is the saddle)`);
    const swing = { kind: 'melee', profile: 'melee', phase: .4, durationMs: 300, yaw: 0 }, a = pose(0, swing), b = pose(1, swing);
    for (const n of [12, 11, 22, 21]) for (let k = 3; k < 7; k++) assert.ok(Math.abs(a.p[n * 10 + k] - b.p[n * 10 + k]) < 1e-9, `${body}: the arm (node ${n}) is the swing's own while seated`);
  }
});

test('plating: the rig takes its share of blows to the rider, wears, breaks and sets her down; a press or Sela rebuilds it from cinder iron', () => {
  const P = R.plate; assert.ok(P.soak >= .2 && P.soak <= .25);
  const g = arena({ riding: true }); g.save.maxHp = 400; g.player.invulnerableUntil = 0; const now = { t: 1000 }, { input } = driver();
  const cap = striderPlateCapacity(g.save); assert.equal(cap, 400 * P.share);
  const hit = (n: number) => { const r = striderAbsorb(g, n); return r; };
  const r1 = hit(100); assert.ok(Math.abs(r1.kept - 100 * (1 - P.soak)) < 1e-9, 'the rider keeps the rest'); assert.ok(Math.abs(g.save.striderRig.plate - (1 - 100 * P.soak / cap)) < 1e-9, 'the plating wears');
  // in the game loop: a blow to the rider is softened
  const burn = (q: any) => { q.player.hp = 300; q.player.invulnerableUntil = 0; q.playerFire = { left: 3, dps: 100, tick: 0 }; q.update(DT, input, now.t += 20); return 300 - q.player.hp; };
  const foot = arena({ riding: false }), onRig = burn(g), onFoot = burn(foot); assert.ok(onFoot > 0 && Math.abs(onRig - onFoot * (1 - P.soak)) <= 1, `a burn's tick softened on the rig (${onRig} vs ${onFoot} on foot)`); g.playerFire = null;
  while (!g.save.striderRig.broken) hit(200);
  assert.equal(g.save.striderRig.riding, false, 'set down'); assert.equal(g.save.striderRig.plate, 0); assert.equal(g.message, R.say.broke);
  g.save.materials.cinderIron = P.rebuild - 1; assert.equal(g.useConsumable(R.item, now.t), false, 'too little iron'); assert.equal(g.save.striderRig.riding, false); assert.equal(g.save.striderRig.broken, true);
  g.save.materials.cinderIron = P.rebuild + 3; assert.ok(g.useConsumable(R.item, now.t), g.message); assert.equal(g.save.materials.cinderIron, 3); assert.deepEqual([g.save.striderRig.broken, g.save.striderRig.plate, g.save.striderRig.riding], [false, 1, true], 'rebuilt and ridden in one press (2026-12-23: like the robot)');
  assert.equal(g.message, R.say.rebuiltOn(P.rebuild));
  // Sela's forge re-plates a worn rig
  hit(300); const worn = g.save.striderRig.plate; assert.ok(worn < 1); g.save.materials.cinderIron = 10; assert.ok(rebuildStriderRig(g.save).ok); assert.equal(g.save.striderRig.plate, 1); assert.equal(g.save.materials.cinderIron, 10 - P.rebuild);
  assert.match(readFileSync('src/main.ts', 'utf8'), /rebuildStriderRig\(save\)/, 'the forge row');
  // save: additive, normalised, exact
  const m = migrateSave({ ...JSON.parse(JSON.stringify(freshSave())), striderRig: { plate: 7, broken: true, riding: true } }); assert.deepEqual([m.striderRig.plate, m.striderRig.broken, m.striderRig.riding], [0, true, false]);
  const f: any = freshSave(); assert.deepEqual([f.striderRig.plate, f.striderRig.broken], [1, false]);
  hit(100); const plate = g.save.striderRig.plate; g.snapshotArea(false); const back: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now.t))), now.t); assert.equal(back.save.striderRig.plate, plate, 'the plating resumes exactly'); assert.equal(back.save.striderRig.riding, true);
});

test('the find: one wreck per world on unexplored ground, laid last, salvaged once; versioned; its section otherwise unchanged', () => {
  assert.equal(STRIDER_FIND.key, 'strider-rig-find:v1');
  for (let i = 0; i < 40; i++) { const c = striderFindCandidate('SEED-A', i), d = Math.abs(c.rx) + Math.abs(c.ry); assert.ok(d >= STRIDER_FIND.ring.min && d <= STRIDER_FIND.ring.max); }
  const old: any = freshSave(); old.seed = 'RIG-1'; const c0 = striderFindCandidate('RIG-1', 0); old.explored[`${c0.rx},${c0.ry}`] = true; ensureStriderRig(old); const f2 = chooseStriderFind(old); assert.ok(f2.i > 0 && !old.explored[`${f2.rx},${f2.ry}`], 'never on seen ground');
  const s: any = freshSave(); s.seed = 'RIG-1'; ensureStriderRig(s);
  const g: any = new Game(s, 0); g.loadArea('overworld'); const F = g.save.striderRig.find; assert.equal(F.state, 'waiting');
  let laid = 0; for (const [rx, ry] of [[0, 1], [F.rx, F.ry], [F.rx + 1, F.ry]]) { g.rx = rx; g.ry = ry; g.loadArea('overworld'); laid += g.map.objects.filter((o: any) => o.kind === 'striderWreck').length; }
  assert.equal(laid, 1);
  g.rx = F.rx; g.ry = F.ry; g.loadArea('overworld'); const o = g.map.objects.find((q: any) => q.kind === 'striderWreck'); assert.ok(o);
  assert.equal(g.map.objects[g.map.objects.length - 1].kind, 'striderWreck', 'the very last object of its section');
  g.player.x = o.x; g.player.y = o.y + .6; const r = g.interact('open', o.id); assert.ok(r.ok && r.first, r.message); assert.equal(g.save.consumables.striderRig, 1); assert.equal(g.save.striderRig.unlocked, true);
  assert.ok(!openStriderWreck(g.save, o).first); assert.equal(g.save.consumables.striderRig, 1, 'once');
  const z: any = freshSave(); z.seed = 'RIG-1'; ensureStriderRig(z); const zf = chooseStriderFind(z); assert.match(striderScent(z, zf.rx + 1, zf.ry), /west/); assert.equal(striderScent(z, zf.rx + 9, zf.ry), null);
  assert.match(readFileSync('src/game.ts', 'utf8'), /layMinesFind\([^\n]*\n\s*if \(area === "overworld"\) \{ layStriderFind/, 'laid after the cairn, the last pass');
  // byte-identical section with the wreck absent, waiting or opened
  const reseed = () => { let a = 0x9e3779b9; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const J = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'function' ? undefined : x);
  const load = (seed: string, mode: string) => { const Rn = Math.random; reseed(); try { const s: any = freshSave(); s.seed = seed; ensureStriderRig(s); const f = chooseStriderFind(s); const { rx, ry } = f;
    if (mode === 'none') s.striderRig.find = { v: 1, i: 999, rx: 999, ry: 999, state: 'waiting' }; if (mode === 'opened') s.striderRig.find.state = 'opened';
    const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    return { n: g.map.objects.filter((o: any) => o.kind === 'striderWreck').length, objs: J(g.map.objects.filter((o: any) => o.kind !== 'striderWreck')), tiles: J(g.map.tiles), spawns: J(g.map.enemySpawns) }; } finally { Math.random = Rn; } };
  let compared = 0; for (const seed of ['RIG-1', 'RIG-2', 'RIG-3']) { const none = load(seed, 'none'), wait = load(seed, 'waiting'); if (!wait.n) continue; compared++; for (const k of ['objs', 'tiles', 'spawns'] as const) assert.equal(wait[k], none[k], `${seed} ${k}`); }
  assert.ok(compared >= 2, 'sections to compare');
});

test('the forge: locked until a wreck is salvaged; then cinder iron builds a spare, up to the cap', () => {
  const s: any = freshSave(); ensureStriderRig(s); s.materials.cinderIron = 100;
  assert.equal(forgeStriderRig(s).ok, false); assert.equal(s.materials.cinderIron, 100);
  s.striderRig.unlocked = true; s.consumables.striderRig = 1; assert.ok(forgeStriderRig(s).ok); assert.deepEqual([s.materials.cinderIron, s.consumables.striderRig], [100 - STRIDER_RECIPE.cinderIron, 2]);
  assert.equal(forgeStriderRig(s).ok, false, 'at the cap'); s.consumables.striderRig = 0; s.materials.cinderIron = 1; assert.equal(forgeStriderRig(s).ok, false, 'not enough iron');
  assert.match(readFileSync('src/main.ts', 'utf8'), /forgeStriderRig\(save\)/, 'Sela\'s forge row');
});

test('save: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept', () => {
  const f: any = freshSave(); assert.deepEqual([f.striderRig.v, f.striderRig.unlocked, f.striderRig.riding, f.striderRig.dodges, f.striderRig.find], [1, false, false, 0, null]); assert.ok(!('striderRig' in f.consumables));
  const old: any = freshSave(); delete old.striderRig; old.mystery = 7; const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.equal(m.version, 14); assert.equal(m.striderRig.riding, false); assert.equal(m.mystery, 7);
  const odd = migrateSave({ ...JSON.parse(JSON.stringify(old)), consumables: { ...old.consumables, striderRig: 9.4 }, striderRig: { keep: 'me', riding: true, dodges: 77, unlocked: 1, find: { rx: 2, ry: 5, state: 'opened', i: 1 } } });
  assert.deepEqual([odd.consumables.striderRig, odd.striderRig.keep, odd.striderRig.riding, odd.striderRig.dodges, odd.striderRig.unlocked, odd.striderRig.find.state], [R.cap, 'me', true, D.burstEvery - 1, false, 'opened']);
  const noRig = migrateSave({ ...JSON.parse(JSON.stringify(old)), striderRig: { riding: true } }); assert.equal(noRig.striderRig.riding, false, 'no rig kept: not riding');
});

test('exact resume: riding, the dodge count, the salvo clock and a burst dodge under way come back as they were', () => {
  const s: any = freshSave(); s.seed = 'RIG-RESUME'; s.consumables.striderRig = 1; const g: any = new Game(s, 0); g.rx = 9; g.ry = 3; g.loadArea('overworld');
  g.enemies = []; g.tickWorldBeasts = () => {}; g.player.invulnerableUntil = 0;
  assert.ok(g.useConsumable(R.item, 1000)); const now = { t: 1000 }, { pressed, input } = driver();
  g.enemies = [Object.assign(createCombatant('ashling', g.player.x + 3, g.player.y), { id: 'r', hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true })];
  step(g, now, 100, input); s.striderRig.dodges = D.burstEvery - 1; pressed.add('dodge'); step(g, now, 3, input); assert.equal(g.player.burstDodge, true, 'a burst under way');
  const at = [g.player.x, g.player.y, g.strider.salvo, g.save.striderRig.dodges, g.player.dodgeUntil - now.t];
  g.snapshotArea(false); const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now.t))), now.t);
  assert.equal(r.save.striderRig.riding, true); assert.equal(r.save.striderRig.dodges, at[3]); assert.equal(r.player.burstDodge, true, 'still bursting');
  assert.ok(Math.abs(r.strider.salvo - at[2]) < 1e-9, 'the salvo clock'); assert.ok(Math.abs(r.player.x - at[0]) < 1e-9 && Math.abs(r.player.y - at[1]) < 1e-9);
  assert.ok(Math.abs((r.player.dodgeUntil - now.t) - at[4]) < 1.5, 'the dodge time left');
  // a death ends its shots and its dodge count; she stays on it, as the robot stays up (2026-12-23)
  r.player.hp = 0; r.resolveDeath(now.t + 20, input); assert.equal(r.save.striderRig.riding, true); assert.equal(r.save.striderRig.dodges, 0); assert.equal(r.player.burstDodge, false); assert.equal(r.strider.shots.filter((q: any) => q.on).length, 0);
});

test('bounded: fixed pools, reused; nothing grows over a long fight; no per-frame allocation in the pools', () => {
  const g = arena({ riding: true, foes: [[13, 10], [13, 12], [12, 8], [14, 9]] }), now = { t: 1000 }, { pressed, input } = driver();
  step(g, now, 2, input); const K = g.strider, refs = [K.shots, K.rockets, K.puffs, K.flame, K.pick, ...K.shots, ...K.rockets, ...K.puffs];
  step(g, now, 1500, input, (i) => { pressed.add('attack'); if (i % 40 === 0) pressed.add('dodge'); g.player.x = 10; g.player.y = 10; });
  assert.equal(g.strider, K); const after = [K.shots, K.rockets, K.puffs, K.flame, K.pick, ...K.shots, ...K.rockets, ...K.puffs]; assert.equal(after.length, refs.length); after.forEach((x, i) => assert.equal(x, refs[i], 'the same records'));
  assert.deepEqual([K.shots.length, K.rockets.length, K.puffs.length], [G.pool, RK.pool, D.puffs]);
  const fresh = createStriderPool(); assert.deepEqual([fresh.shots.length, fresh.rockets.length, fresh.puffs.length, fresh.pick.length], [G.pool, RK.pool, D.puffs, RK.count]);
});

test('the damage rate is kept off the foes: nothing of the rig reaches an area snapshot or a saved journey', () => {
  const s: any = freshSave(); s.seed = 'RIG-SNAP'; s.consumables.striderRig = 1; const g: any = new Game(s, 0); g.rx = 9; g.ry = 3; g.loadArea('overworld');
  g.tickWorldBeasts = () => {}; g.player.invulnerableUntil = 1e15; assert.ok(g.useConsumable(R.item, 1000));
  g.enemies = [0, 1].map((i) => Object.assign(createCombatant('ashling', g.player.x + 1.2, g.player.y + i * .5), { id: `snap-${i}`, hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true }));
  const now = { t: 1000 }, { pressed, input } = driver(); step(g, now, 400, input, () => pressed.add('attack'));
  assert.ok(g.strider.dps > 0, 'the rate was read'); assert.ok(lost(g) > 0);
  for (const e of g.enemies) assert.deepEqual(Object.keys(e).filter((k) => /rig/i.test(k)), [], 'no rig fields on a foe');
  g.snapshotArea(false); const text = serializeSave(g.exportSnapshot(now.t));
  assert.doesNotMatch(text, /_rig(Hp|Seen)/, 'none in the saved journey'); assert.match(text, /snap-0/, 'the foes are in it');
});
