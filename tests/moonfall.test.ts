// Moonfall (Tim, 2026-12-28; src/moonfall.ts, moonbeam.ts, moonfall-view.ts): moonlit stacks, the pull, the falling moon and its
// meteorites, the charge over the Moon Phase gauge, the dash pops, the rapier's homing spirals, the Moonfall's transform and Eclipse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { migrateSave } from '../src/types.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { MOONBEAM, moonbeamState, moonbeamHud, savedMoonbeamRuntime, restoreMoonbeamRuntime, moonSpirals, spiralPower } from '../src/moonbeam.ts';
import { MOONFALL, moonfallState, moonlitHit, moonlitPop, moonlitStacks, moonfallRelease, liveMoonfall } from '../src/moonfall.ts';
import { masteryPopHit } from '../src/movement-mastery.ts';
import { earnedWorld, featCount } from '../src/world-routes.ts';
import { TOOL_FORMS } from '../src/lattice-fields.ts';
import { MOONFALL_TRIANGLES, MOONFALL_MESHES, writeMoonfallMeshes, drawMoonfallCloseFx, drawMoonfallEffects, moonfallMeshBudget } from '../src/moonfall-view.ts';
import { arena, foe, run, frame, DT } from './gourd-helpers.ts';

const F = MOONFALL;
function room(o: any = {}) {
  const r: any = arena({ foeAt: 1.3, hp: 1e9, passives: o.passives || [], ...o });
  r.s.equipment.primary = { ...moonbeamItem(r.s), ...(o.awake === false ? {} : { awakened: { resonance: 'wildfire', version: 1 } }) };
  r.g.player.attackReadyAt = 0; moonbeamState(r.g); frame(r.g, r.clock);
  return r;
}
const K = (g) => moonfallState(g.moonbeam);
const stack = (g, e, n) => { const k = K(g); for (let i = 0; i < n; i++) { const r = k.marks.find((q) => q.on && q.id === String(e.id)); if (r) r.gap = 0; moonlitHit(g, e); } };
const full = (g) => { K(g).charge = F.charge.full; K(g).cd = 0; };
const lost = (e) => e.maxHp - e.hp;
const add = (g, kind, x, y, id, extra = {}) => { const e = Object.assign(foe(kind, x, y, id, 1e9), extra); g.enemies.push(e); return e; };
const hold = (g, clock, ms) => { frame(g, clock, 'attack', 'attack'); run(g, clock, ms, 'attack'); frame(g, clock); };

test('stacks: a Moon Phase hit, a moon blade and a Mastery moon pop each lay moonlit stacks', () => {
  const { g, clock } = room({ passives: ['movement-mastery'] }), e = g.enemies[0];
  g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 200);
  assert.ok(moonlitStacks(g, e) >= F.stacks.hit, 'a rapier tap lays a stack');
  const before = moonlitStacks(g, e); K(g).marks.find((q) => q.on).gap = 0;
  g.save.moonbeam.uses = 10; masteryPopHit(g, e, 40, 10.5, 10.45, clock.t); // great form: moon blades fly
  assert.ok(moonlitStacks(g, e) >= before + F.stacks.pop - 1e-9, 'the pop itself lays `pop` stacks');
  const mid = moonlitStacks(g, e); run(g, clock, 600);
  assert.ok(g.moonbeam.shots.every((q) => !q.on || q.kind === 'dagger') && moonlitStacks(g, e) > mid, 'the moon blades lay stacks as they strike');
});

test('stacks: capped at `cap`, held `keep` s, then decay; the charge fills with every stack tried', () => {
  const { g, clock } = room(), e = g.enemies[0];
  stack(g, e, 25); assert.equal(moonlitStacks(g, e), F.stacks.cap);
  assert.equal(K(g).charge, Math.min(F.charge.full, 25 * F.charge.perStack), 'a capped foe still feeds the charge');
  run(g, clock, (F.stacks.keep - .2) * 1000); assert.equal(moonlitStacks(g, e), F.stacks.cap, 'held while fresh');
  run(g, clock, 1500); const n = moonlitStacks(g, e); assert.ok(n < F.stacks.cap && n > 0, `decaying (${n})`);
  run(g, clock, 6000); assert.equal(moonlitStacks(g, e), 0, 'gone');
  assert.equal(liveMoonfall(g).marks, 0);
});

test('pull: ordinary foes at any stack, heavy foes only at full stacks, world beasts never; all toward the anchor', () => {
  const { g, clock } = room(); g.enemies.length = 0;
  const boss = add(g, 'ashling', 14, 10, 'boss', { boss: true }), minion = add(g, 'ashling', 17.5, 10, 'minion'), elite = add(g, 'ashling', 14, 13.5, 'elite', { eliteId: 'x' }), beast = add(g, 'ashling', 11.5, 13, 'beast', { worldBeast: true });
  stack(g, boss, 10); stack(g, minion, 1); stack(g, elite, 5); stack(g, beast, 10);
  const m0 = minion.x, e0 = elite.y, b0 = [beast.x, beast.y];
  run(g, clock, 600);
  assert.equal(K(g).anchor, 'boss', 'the boss that holds its ground anchors the clump');
  assert.ok(minion.x < m0 - .1, 'an ordinary foe is drawn in at one stack'); assert.ok(Math.abs(elite.y - e0) < 1e-3, 'an elite holds at five stacks');
  stack(g, elite, 10); run(g, clock, 600); assert.ok(elite.y < e0 - .1, 'at full stacks the elite is drawn in too');
  assert.ok(Math.hypot(beast.x - b0[0], beast.y - b0[1]) < 1e-3, 'a world beast is never moved (its own idle drift aside)');
  assert.ok(Math.hypot(minion.x - boss.x, minion.y - boss.y) >= F.pull.rest - .05, 'it stops short of the anchor');
});

test('detonation: the central nuke, the splash, one meteorite per other moonlit foe (cap 8), stacks consumed', () => {
  const { g, clock } = room(); g.enemies.length = 0;
  const t = add(g, 'ashling', 13, 10, 'target'), near = add(g, 'ashling', 14.5, 10, 'near'), far = add(g, 'ashling', 25, 10, 'far');
  const lit = Array.from({ length: 10 }, (_, i) => add(g, 'ashling', 13 + Math.cos(i) * 4, 10 + Math.sin(i) * 4, `lit${i}`));
  stack(g, t, 10); for (const e of lit) stack(g, e, 3); full(g);
  assert.equal(moonfallRelease(g, { power: 100, rr: 0 }, clock.t), true);
  const k = K(g); assert.ok(k.moon.on && k.moon.tid === 'target', 'the most stacked foe is the target');
  assert.equal(k.rocks.filter((q) => q.on && !q.flavour).length, F.debris.count, 'one meteorite each, at most `count`');
  assert.equal(k.rocks.filter((q) => q.on && q.flavour).length, Math.min(F.debris.flavour, F.pools.rocks - F.debris.count), 'loose bits for flavour');
  assert.equal(moonlitStacks(g, t), 0, 'the target\'s stacks are consumed'); assert.equal(lit.filter((e) => moonlitStacks(g, e) === 0).length, F.debris.count, 'so are those it aims at');
  assert.equal(k.charge, 0); assert.equal(k.cd, F.cooldown);
  run(g, clock, (F.fall.seconds + .05) * 1000); assert.ok(!k.moon.on && k.scars.some((q) => q.on), 'landed, a crater left');
  run(g, clock, (F.debris.count * F.debris.stagger + F.debris.fall + .3) * 1000);
  assert.ok(lost(t) > 100 * F.nuke.share * (1 + F.nuke.perStack * 10) * .85, `the nuke (${lost(t)})`);
  assert.ok(lost(near) >= 100 * F.splash.share * .9, 'the splash strikes a foe in the radius'); assert.equal(lost(far), 0, 'nothing far off');
  const hitRocks = lit.filter((e) => lost(e) > 0); assert.ok(hitRocks.length >= F.debris.count, 'every meteorite landed on its foe');
  const one = lit.find((e) => lost(e) > 0 && Math.hypot(e.x - t.x, e.y - t.y) > F.splash.radius + .5);
  assert.ok(one && Math.abs(lost(one) - 100 * F.debris.share * (1 + F.debris.perStack * 3)) < 100 * F.debris.share, 'a meteorite scales with its foe\'s stacks');
});

test('boss cap: one Moonfall takes at most `boss.cap` of a boss\'s health', () => {
  const { g, clock } = room(); g.enemies.length = 0; const b = add(g, 'ashling', 13, 10, 'boss', { boss: true }); b.hp = b.maxHp = 1e6;
  stack(g, b, 10); full(g); moonfallRelease(g, { power: 1e7, rr: 0 }, clock.t); run(g, clock, 1500);
  assert.ok(lost(b) > 0 && lost(b) <= F.boss.cap * 1e6 * 1.25 + 1, `capped (${lost(b)} of 1e6)`);
});

test('the charge and the cooldown gate the call; no moonlit foe, no Moonfall and nothing spent', () => {
  const { g, clock } = room(), e = g.enemies[0];
  assert.equal(moonfallRelease(g, { power: 100 }, clock.t), false, 'no moonlit foe');
  stack(g, e, 3); K(g).charge = F.charge.full - 1; assert.equal(moonfallRelease(g, { power: 100 }, clock.t), false, 'the charge short of full');
  full(g); assert.equal(moonfallRelease(g, { power: 100 }, clock.t), true);
  run(g, clock, 1000); stack(g, e, 3); K(g).charge = F.charge.full; assert.equal(moonfallRelease(g, { power: 100 }, clock.t), false, 'on cooldown');
  run(g, clock, F.cooldown * 1000); stack(g, e, 3); K(g).charge = F.charge.full; assert.equal(moonfallRelease(g, { power: 100 }, clock.t), true, 'the cooldown spent');
});

test('unchanged without moonlit foes: a full charge does what it did, and the Moon Phase stubs see no Moonfall', () => {
  const { g, s, clock } = room({ awake: false }); g.enemies.length = 0;
  hold(g, clock, 1500); run(g, clock, 1000);
  assert.equal(K(g).moon.on, false); assert.equal(K(g).launches, 0); assert.equal(s.moonbeam.uses || 0, 0, 'no transform');
  assert.ok(!g.moonbeam.moonfall.marks.some((q) => q.on));
  const stub: any = { save: { equipment: { primary: { id: MOONBEAM.key } }, moonbeam: { v: 1, gauge: 0, uses: 0, daggers: 0 } }, player: { x: 0, y: 0, hp: 1 }, enemies: [{ id: 'a', x: 1, y: 0, hp: 9 }] };
  moonbeamState(stub); assert.equal(moonlitHit(stub, stub.enemies[0]), 0, 'without Game\'s moonfallOn nothing is laid'); assert.equal(stub.moonbeam.moonfall, undefined);
});

test('a full charge with the charge full calls the Moonfall: from the rapier it also takes the great form (once), the gauge kept', () => {
  const { g, s, clock } = room(); const e = g.enemies[0]; s.moonbeam.gauge = MOONBEAM.gauge.max;
  stack(g, e, 10); full(g); hold(g, clock, 1500);
  assert.equal(K(g).launches, 1, 'it fell'); assert.equal(s.moonbeam.uses, F.transform.uses, 'the great form for `uses` actions');
  assert.equal(s.moonbeam.gauge, MOONBEAM.gauge.max, 'the gauge is kept: no second transform from it');
  // In the great form a full release calls it again (on top of the spin), with no new uses.
  run(g, clock, F.cooldown * 1000 + 200); stack(g, e, 10); full(g); s.moonbeam.uses = 4;
  hold(g, clock, 1500); assert.equal(K(g).launches, 2); assert.ok(s.moonbeam.uses <= 4, 'the great form gains no uses');
});

test('dash pops: each charge tier fires the dodge pops; one gap shared with real dodges; nothing with no pop source', () => {
  const { g, clock } = room(); let pops = 0, fired = 0; const P = { popSources: 1 };
  g.dodgePopScale = () => P; const ph = g.phantomDodge.bind(g); g.phantomDodge = (now, rgb) => { pops++; return 0; }; g.fireDodgePops = () => { fired++; return 0; };
  for (const ms of [300, 800, 1500]) { const before = pops; hold(g, clock, ms); assert.equal(pops, before + 1, `the ${ms} ms charge pops`); run(g, clock, 1200); }
  // A real dodge just after a charge's pop lays none; a charge just after a real dodge pops none.
  hold(g, clock, 300); const f0 = fired; g.player.stamina = 999; frame(g, clock, 'dodge'); assert.equal(fired, f0, 'the dodge inside the gap lays no pops');
  run(g, clock, 1200); frame(g, clock, 'dodge'); assert.equal(fired, f0 + 1, 'outside it, it does'); const p0 = pops; run(g, clock, 300); hold(g, clock, 300); assert.equal(pops, p0, 'a charge inside the dodge\'s gap pops none');
  P.popSources = 0; run(g, clock, 1500); const p1 = pops; hold(g, clock, 300); assert.equal(pops, p1, 'no pop source, no pop'); g.phantomDodge = ph;
});

test('spirals: rapier pops release homing spirals, renewed by later pops, capped (the oldest bursts), laying stacks and bursting at their end', () => {
  const { g, clock } = room({ passives: ['movement-mastery'] }), e = g.enemies[0], S = F.spirals;
  masteryPopHit(g, e, 40, 10.5, 10.45, clock.t);
  const live = () => g.moonbeam.shots.filter((q) => q.on && q.spiral);
  assert.equal(live().length, S.count, 'a dodge whose pops land releases `count` spirals');
  run(g, clock, 2000); const aged = live()[0]?.life; assert.ok(aged < S.life, 'their life runs');
  for (let i = 0; i < 6; i++) moonSpirals(g, 10.5, 10.45, clock.t);
  assert.equal(live().length, S.cap, 'never past the cap'); assert.ok(live().every((q) => q.life === S.life), 'every release renews them all');
  assert.ok(moonlitStacks(g, e) > 0, 'their hits lay moonlit stacks');
  const hp = e.hp; run(g, clock, (S.life + .5) * 1000); assert.equal(live().length, 0, 'their life spent'); assert.ok(e.hp < hp, 'and they burst');
});

test('spirals outlive the transform: empowered in the great form, never renewed there; the rapier builds them again', () => {
  const { g, s, clock } = room({ passives: ['movement-mastery'] }), e = g.enemies[0], S = F.spirals;
  moonSpirals(g, 10.5, 10.45, clock.t); run(g, clock, 1000); assert.equal(spiralPower(g), 1);
  s.moonbeam.uses = 10; frame(g, clock); const q = g.moonbeam.shots.find((x) => x.on && x.spiral); assert.ok(q, 'still out after the transform');
  assert.equal(spiralPower(g), 1 + S.empowered, 'empowered while the great form lasts');
  const life = q.life; K(g).marks.forEach((r) => (r.gap = 0)); g.player.masteryBurstAt = 0; masteryPopHit(g, e, 40, 10.5, 10.45, clock.t);
  assert.ok(q.life <= life, 'a great-form pop renews none'); assert.equal(g.moonbeam.shots.filter((x) => x.on && x.spiral).length, S.count, 'and makes none');
  assert.ok(g.moonbeam.shots.some((x) => x.on && x.kind === 'dagger'), 'it throws moon blades instead');
});

test('HUD: the charge rides over the Moon Phase gauge (one meter), ready at full', () => {
  const { g } = room(), e = g.enemies[0]; stack(g, e, 10);
  const h = moonbeamHud(g); assert.ok(h.moonfall.fill > 0 && h.moonfall.fill < 1 && !h.moonfall.ready);
  full(g); assert.equal(moonbeamHud(g).moonfall.ready, true);
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(main, /hudSet\(mt,"--moonfall-fill"/); assert.match(main, /class:moonfall-ready/);
  assert.match(css, /\.weapon-meter\.moon\{background:linear-gradient\(90deg,#d14bff/); assert.match(css, /\.weapon-meter\.moonfall-ready\{/);
});

test('pause and exact resume: a moon mid-fall, its meteorites, stacks and the charge resume to the same result', () => {
  const setup = () => { const r = room(); r.g.enemies.length = 0; const t = add(r.g, 'ashling', 13, 10, 'target'); const o = add(r.g, 'ashling', 15, 11, 'other'); stack(r.g, t, 10); stack(r.g, o, 6); full(r.g); moonfallRelease(r.g, { power: 100, rr: 0 }, r.clock.t); return r; };
  const a = setup(); run(a.g, a.clock, 300);
  a.g.paused = true; const t0 = K(a.g).moon.t; frame(a.g, a.clock); assert.equal(K(a.g).moon.t, t0, 'paused, nothing falls'); a.g.paused = false;
  const snap = structuredClone(savedMoonbeamRuntime(a.g)); assert.ok(snap.moonfall?.moon, 'the falling moon is saved');
  const b = setup(); b.g.enemies.forEach((e, i) => { e.hp = a.g.enemies[i].hp; e.x = a.g.enemies[i].x; e.y = a.g.enemies[i].y; });
  restoreMoonbeamRuntime(b.g, structuredClone(snap)); assert.deepEqual(savedMoonbeamRuntime(b.g).moonfall, snap.moonfall, 'restored as saved');
  b.clock.t = a.clock.t; run(a.g, a.clock, 1500); run(b.g, b.clock, 1500);
  assert.deepEqual(b.g.enemies.map((e) => Math.round(e.hp)), a.g.enemies.map((e) => Math.round(e.hp)), 'the same blows land');
  restoreMoonbeamRuntime(b.g, { ...snap, moonfall: { v: 99 } }); assert.equal(K(b.g).moon.on, false, 'an unknown record restores nothing');
});

test('soak: 60 s of Moonfalls with every gate wiped each frame stays bounded and finite', () => {
  const { g, clock } = room({ passives: ['movement-mastery'] }); g.enemies.length = 0;
  for (let i = 0; i < 40; i++) add(g, 'ashling', 10 + (i % 8) * 1.2, 7 + Math.floor(i / 8) * 1.2, `f${i}`);
  let most = { marks: 0, rocks: 0, scars: 0, shots: 0 };
  for (let i = 0; i < 60 / DT; i++) {
    const k = K(g); k.cd = 0; k.charge = F.charge.full; g.player.masteryBurstAt = 0; g.player.dashPopReadyAt = 0;
    for (const e of g.enemies) { const r = k.marks.find((q) => q.on && q.id === String(e.id)); if (r) r.gap = 0; moonlitHit(g, e); moonlitPop(g, e); }
    moonfallRelease(g, { power: 50, rr: 0 }, clock.t); if (i % 10 === 0) moonSpirals(g, 12, 9, clock.t);
    if (i % 90 === 0) g.save.moonbeam.uses = g.save.moonbeam.uses ? 0 : 10;
    frame(g, clock); const L = liveMoonfall(g);
    most = { marks: Math.max(most.marks, L.marks), rocks: Math.max(most.rocks, L.rocks), scars: Math.max(most.scars, L.scars), shots: Math.max(most.shots, g.moonbeam.shots.filter((q) => q.on).length) };
    assert.equal(L.pools, F.stacks.pool + F.pools.rocks + F.pools.scars + F.pools.hurt, 'the pools never grow');
  }
  assert.ok(most.marks <= F.stacks.pool && most.rocks <= F.pools.rocks && most.scars <= F.pools.scars && most.shots <= MOONBEAM.pools.shots, JSON.stringify(most));
  for (const e of g.enemies) assert.ok([e.x, e.y, e.hp].every(Number.isFinite), 'no NaN');
  assert.ok(JSON.stringify(savedMoonbeamRuntime(g)).length < 60000, 'the saved record stays small');
  assert.ok(K(g).launches > 10);
});

test('views: the meshes fit their budget, the writers stay inside it, and both views draw without throwing', () => {
  const { g, clock } = room(); g.enemies.length = 0; const t = add(g, 'ashling', 13, 10, 't'); for (let i = 0; i < 9; i++) add(g, 'ashling', 13 + i * .4, 11, `o${i}`);
  for (const e of g.enemies) stack(g, e, 10); full(g); moonfallRelease(g, { power: 1, rr: 0 }, clock.t); run(g, clock, 300);
  assert.equal(MOONFALL_TRIANGLES, MOONFALL_MESHES.moon.length / 27 + F.pools.rocks * MOONFALL_MESHES.rock.length / 27); assert.ok(MOONFALL_TRIANGLES <= 620, 'well inside the effect budgets (the Moon Phase\'s own is 1024)');
  for (const tier of ['low', 'balanced', 'full']) { const out = new Float32Array(MOONFALL_TRIANGLES * 30 + 10).fill(7), end = moonfallMeshBudget(tier) * 30, at = writeMoonfallMeshes(out, 0, end, g, () => 0, tier, false, 0);
    assert.ok(at > 0 && at <= end, `${tier} within its budget`); for (let i = 0; i < at; i++) assert.ok(Number.isFinite(out[i])); }
  let cards = 0; const card = () => cards++, flat = () => cards++, rib = () => cards++; drawMoonfallCloseFx(g, card, flat, rib, false, 0); assert.ok(cards > 10 && cards < 200);
  const ctx: any = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  drawMoonfallEffects(ctx, g, (p) => [p.x * 32, p.y * 32], 32, false, 0); drawMoonfallEffects(ctx, g, (p) => [p.x * 32, p.y * 32], 32, true, 0);
});

test('Eclipse: earned by the fifth Sidelong felled (the bestiary count, kept through a reload), once', () => {
  const { g, s } = room(); s.codex ||= { creatures: {}, places: {}, features: {} };
  const kill = (i) => { const e = add(g, 'sidelong', 20, 20, `sdl${i}`); e.hp = 0; e.dead = true; g.defeatEnemy(e); };
  for (let i = 0; i < 4; i++) kill(i);
  assert.equal(featCount(s, 'sidelongKills'), 4); assert.equal(earnedWorld(s, 'field:eclipse'), false, 'four grant nothing');
  const again = migrateSave(structuredClone(s)); assert.equal(featCount(again, 'sidelongKills'), 4, 'the count survives a reload');
  kill(4); assert.equal(earnedWorld(s, 'field:eclipse'), true, 'the fifth grants Eclipse'); const at = s.feats.earned['field:eclipse'];
  kill(5); assert.deepEqual(s.feats.earned['field:eclipse'], at, 'only once');
  assert.equal(TOOL_FORMS.eclipse.name, 'Eclipse'); assert.match(TOOL_FORMS.eclipse.text, /great form/);
});

test('Eclipse: the great form kept, no blow drains it, the Moonfall still falls; unset (or put away) it ends', () => {
  const { g, s, clock } = room({ passives: ['eclipse'] }), e = g.enemies[0];
  frame(g, clock); assert.equal(s.moonbeam.uses, MOONBEAM.uses, 'the great form at once');
  for (let i = 0; i < 14; i++) { g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 700); }
  assert.ok(e.hp < e.maxHp); assert.equal(s.moonbeam.uses, MOONBEAM.uses, 'its blows spent nothing');
  stack(g, e, 10); full(g); hold(g, clock, 1500); assert.equal(K(g).launches, 1, 'the Moonfall falls in it');
  assert.equal(s.moonbeam.uses, MOONBEAM.uses);
  s.lattice.passives = []; frame(g, clock); assert.equal(s.moonbeam.uses, 0, 'unset: the rapier again');
  s.lattice.passives = ['field:eclipse']; frame(g, clock); assert.equal(s.moonbeam.uses, MOONBEAM.uses);
  s.activeWeaponSlot = 'secondary'; frame(g, clock); assert.equal(s.moonbeam.uses, 0, 'put away: it ends');
});

test('the gauge\'s words: "Moon Phase" and its fill; "Moonbeam" and the hits left as a percentage; Eclipse reads 100% steadily', () => {
  const pct = (h) => h.form === 'great' ? `Moonbeam · ${Math.round(h.uses / h.usesMax * 100)}%` : `Moon Phase · ${Math.floor(h.gauge)}%`; // main.ts updateHud's words
  const { g, s, clock } = room(); s.moonbeam.gauge = 40; assert.equal(pct(moonbeamHud(g)), 'Moon Phase · 40%');
  s.moonbeam.uses = 10; assert.equal(pct(moonbeamHud(g)), 'Moonbeam · 100%');
  g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 700); assert.equal(pct(moonbeamHud(g)), 'Moonbeam · 90%', 'a landed blow spends a tenth');
  const e = room({ passives: ['eclipse'] }); frame(e.g, e.clock);
  for (let i = 0; i < 4; i++) { e.g.primaryAttack(e.clock.t, { x: 1, y: 0 }); run(e.g, e.clock, 700); assert.equal(pct(moonbeamHud(e.g)), 'Moonbeam · 100%', 'Eclipse: steady'); }
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.ok(main.includes('`Moonbeam · ${Math.round(moon.uses / moon.usesMax * 100)}%`') && main.includes('`Moon Phase · ${Math.floor(moon.gauge)}%`'), 'main.ts writes these words');
  assert.ok(main.includes('" · MOONFALL"'), 'the ready cue rides alongside');
});
