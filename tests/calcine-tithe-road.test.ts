// The Calcine's outer quests, slice 1 (Machine Homeworld phase 2; docs/machine-homeworld-story.md Quest 1): the Tithe Road. The chain
// begins once (wandering in, or the Machine Queen's fall far out); its three places are chosen relative to the Calcine's centre and
// pinned; the Tithe-Wagon (crane, then cart) guards the cages; Wick, freed, leads to the slag sluice; the runner's path reaches only
// the Saggars, a walled backwater inside Sinter's bounds, past two patrols on short loops; the hearth ends the quest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave, normalizeCompassFollow } from '../src/types.ts';
import { Game, sectionTerrain } from '../src/game.ts';
import { generateRegion } from '../src/world.ts';
import { createCombatant } from '../src/combat.ts';
import { MONSTER_PACK, ATTACK_MODULES, freshPackState, updatePackMonster } from '../src/monster-pack.ts';
import { homeworldCentre, homeworldDistance, homeworldZone, isCapitalSection, wallSides, capitalSealed, HOMEWORLD_WALKABLE, HOMEWORLD_BLOCKED, HOMEWORLD_ATLAS } from '../src/machine-homeworld.ts';
import { HOMEWORLD_PAINT, STANDARD, CLOSE } from '../src/machine-homeworld-render.ts';
import { CALCINE, CALCINE_IDS, SAGGARS_LAYOUT, ensureCalcine, chooseCalcinePlaces, beginCalcine, advanceTithe, calcineTarget, calcineLead, applySaggars, saggarsStep, saggarsOutward, saggarsTurn } from '../src/calcine.ts';
import { calcineAct, calcineTick } from '../src/calcine-run.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { drawTitheWagon, drawCalcineObject, drawCalcineGround } from '../src/calcine-render.ts';
import { drawHomeworldPlant, homeworldSolidVerts } from '../src/machine-homeworld-render.ts';
import { OUTDOOR, outdoorMesh, outdoorRelief, outdoorOutcrop } from '../src/close-view-outdoor.ts';

const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SEEDS = Array.from({ length: 40 }, (_, i) => `CAL-${i}`);
const game = (seed) => { const s = freshSave(); s.seed = seed; const g = new Game(s, 0); return { g, s }; };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; }; // as a crossing does: the section left is kept first
const arrive = (seed) => { const { g, s } = game(seed), c = homeworldCentre(seed); g.rx = c.rx + 15; g.ry = c.ry; g.loadArea('overworld'); return { g, s }; };
const fall = (g, e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const flood = (m, from) => { const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx >= W || ny >= W || go[j] || m.tiles[j].blocked) continue; go[j] = 1; q.push(j); } }
  return go; };

test('ensureCalcine: a fresh save holds the chain unbegun; junk is normalised, unknown fields kept, a begun chain without its places begins again', () => {
  const s = freshSave(); assert.equal(s.calcine.begun, false); assert.equal(s.calcine.quests.tithe.status, 'none'); assert.equal(s.calcine.site, null);
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort());
  const old = freshSave(); delete old.calcine; assert.equal(migrateSave(old).calcine.begun, false, 'an older save gains it, unbegun');
  const junk = freshSave(); junk.calcine = { begun: true, site: { rx: 1.5 }, mine: 7, quests: { tithe: { step: 'nowhere', cages: ['x', 3], other: 'kept' } }, talk: { dorcas: -4, wick: 'x' } };
  const c = ensureCalcine(junk); assert.equal(c.begun, false, 'no places: not begun'); assert.equal(c.mine, 7); assert.equal(c.quests.tithe.other, 'kept');
  assert.deepEqual(c.quests.tithe.cages, []); assert.equal(c.talk.dorcas, 0); assert.equal(c.talk.wick, 0);
  const good = freshSave(); good.seed = 'CAL-0'; assert.ok(beginCalcine(good, 'wander')); good.calcine.quests.tithe.step = 'sneak'; good.calcine.quests.tithe.cages = [];
  const back = migrateSave(JSON.parse(JSON.stringify(good))).calcine; assert.equal(back.begun, true); assert.equal(back.quests.tithe.step, 'sneak');
  assert.ok(back.quests.tithe.cages.includes(CALCINE.cages[0].id), 'past the cages, Wick is out'); assert.equal(back.quests.tithe.wagonDown, true);
  assert.deepEqual(normalizeCompassFollow({ kind: 'quest', id: 'calcine', name: 'The Tithe Road' }), { kind: 'quest', id: 'calcine', name: 'The Tithe Road' });
});

test('the places: within 12 sections of the centre over many seeds, on the bearing, the road on unseen ground, chosen once and never moved', () => {
  for (const seed of SEEDS) {
    const P = chooseCalcinePlaces(seed), c = homeworldCentre(seed), K = CALCINE.site;
    assert.deepEqual(chooseCalcinePlaces(seed), P, 'deterministic');
    const d = (p) => homeworldDistance(seed, p.rx + .5, p.ry + .5);
    assert.ok(P.site && homeworldZone(seed, P.site.rx, P.site.ry) === 'reach' && !wallSides(seed, P.site.rx, P.site.ry), `${seed} road on the outer ring, clear of the wall`);
    assert.ok(d(P.site) >= K.min && d(P.site) <= K.max, `${seed} road distance ${d(P.site)}`);
    assert.ok(P.sluice && wallSides(seed, P.sluice.rx, P.sluice.ry) && d(P.sluice) <= K.keep, `${seed} sluice at the wall`);
    assert.ok(P.saggars && isCapitalSection(seed, P.saggars.rx, P.saggars.ry) && d(P.saggars) >= CALCINE.saggars.min && d(P.saggars) <= CALCINE.saggars.max, `${seed} Saggars inside Sinter`);
    for (const p of [P.site, P.sluice, P.saggars]) assert.ok(Math.max(Math.abs(p.rx - c.rx), Math.abs(p.ry - c.ry)) <= K.keep);
    // the road prefers ground not yet seen
    const other = chooseCalcinePlaces(seed, { seen: (x, y) => x === P.site.rx && y === P.site.ry });
    assert.notDeepEqual(other.site, P.site); assert.deepEqual(other.sluice, P.sluice);
  }
  const s = freshSave(); s.seed = 'CAL-3'; assert.equal(beginCalcine(s, 'wander'), true); const pinned = JSON.stringify(s.calcine);
  s.atlas = { [`${s.calcine.site.rx},${s.calcine.site.ry}`]: { landscapeVersion: 35 } };
  assert.equal(beginCalcine(s, 'queen'), false, 'once only'); assert.equal(JSON.stringify(s.calcine), pinned, 'never moved');
});

test('the Saggars: walled on every side inside Sinter; the outlet reaches the hearth past the patrols; every capital section round it stays sealed', () => {
  const sides = new Set();
  for (const seed of SEEDS) {
    const P = chooseCalcinePlaces(seed), { rx, ry } = P.saggars, m = generateRegion(seed, rx, ry), S = applySaggars(m, seed, rx, ry, { layout: 1 });
    sides.add(S.outward); assert.equal(S.outward, saggarsOutward(seed, rx, ry));
    for (let k = 0; k < 32; k++) for (const [x, y] of [[k, 0], [k, 31], [0, k], [31, k], [k, 1], [1, k], [k, 30], [30, k]]) assert.ok(m.tiles[idx(x, y)].blocked, `${seed} wall at ${x},${y}`);
    assert.equal(m.objects.length, 0); assert.equal(m.enemySpawns.length, 0);
    const inward = saggarsTurn(S.outward, 16, 28), reach = flood(m, inward);
    for (const k of ['hearth', 'dorcas', 'wick', 'outlet']) assert.ok(reach[idx(S[k].x, S[k].y)], `${seed} ${k} reached from the outlet`);
    for (const loop of S.patrols) for (const q of loop) assert.ok(reach[idx(q.x, q.y)], `${seed} patrol point`);
    assert.ok(m.tiles.some((t) => t.mhSky?.form === 'bishop'), 'the White Mitre on the skyline');
    for (const t of m.tiles) assert.ok(HOMEWORLD_WALKABLE.includes(t.kind) || HOMEWORLD_BLOCKED.includes(t.kind), t.kind);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) assert.ok(capitalSealed(freshSave(), seed, rx + dx, ry + dy), `${seed} neighbour ${dx},${dy} sealed`);
    assert.equal(saggarsStep({ seed, calcine: { begun: true, saggars: P.saggars, layout: 1 } }, rx + 1, ry), null, 'only its own section is laid');
  }
  assert.ok(sides.size >= 3, `the layout turns to its own side (${[...sides]})`);
  { const P = chooseCalcinePlaces('CAL-0'), m = generateRegion('CAL-0', P.saggars.rx, P.saggars.ry); applySaggars(m, 'CAL-0', P.saggars.rx, P.saggars.ry, { layout: 1 });
    const R = outdoorRelief(m), v = homeworldSolidVerts(m, R, OUTDOOR.terrain.level), mesh = outdoorMesh(m, OUTDOOR.skies.porcelain, R);
    assert.ok(v > 0 && v <= 60000, `${v} Close View vertices`); assert.ok(mesh.verts < 90000); for (const t of m.tiles) if (t.blocked) assert.ok(outdoorOutcrop(t), `${t.kind} stands`); }
  for (const k of ['clinkerYard', 'saggarStack']) { assert.ok(HOMEWORLD_PAINT[k] && HOMEWORLD_ATLAS[k], k); }
  assert.ok(STANDARD.plant.saggarStack > 0 && CLOSE.plant.saggarStack > 0);
});

test('older ground is untouched: no section but the Saggars\' own gains a step, and a begun chain changes no generated section', () => {
  const seed = 'CAL-5', { g, s } = arrive(seed), C = s.calcine;
  for (const p of [C.site, C.sluice, { rx: C.saggars.rx + 1, ry: C.saggars.ry }, { rx: 3, ry: 4 }]) {
    const before = game(seed).g.sectionTerrainSteps(p.rx, p.ry), after = g.sectionTerrainSteps(p.rx, p.ry); assert.equal(after.saggars, undefined); assert.deepEqual(Object.keys(after), Object.keys(before));
    const h = (m) => createHash('sha1').update(JSON.stringify(m.tiles)).digest('hex');
    assert.equal(h(sectionTerrain(seed, p.rx, p.ry, 1, before)), h(sectionTerrain(seed, p.rx, p.ry, 1, after)));
  }
  assert.ok(g.sectionTerrainSteps(C.saggars.rx, C.saggars.ry).saggars);
  for (const f of ['calcine.ts', 'calcine-run.ts', 'calcine-render.ts']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /Math\.random/, f);
});

test('the hooks: wandering in begins the chain once; the Queen\'s fall begins it only far out, and only if nothing has', () => {
  const { g, s } = arrive('CAL-1');
  assert.equal(s.calcine.begun, true); assert.equal(s.calcine.by, 'wander'); assert.deepEqual(s.guidance.follow, { kind: 'quest', id: 'calcine', name: 'The Tithe Road' });
  const lines = () => s.narrative.journal.filter((j) => String(j.recordId).startsWith('calcine:')).length; assert.equal(lines(), 1);
  const pinned = JSON.stringify(s.calcine); goTo(g, g.rx + 1, g.ry); goTo(g, g.rx - 1, g.ry); assert.equal(JSON.stringify(s.calcine), pinned); assert.equal(lines(), 1);
  const queen = (rx) => { const { g: q, s: qs } = game('CAL-2'); q.rx = rx; q.ry = 0; q.loadArea('overworld'); const e = createCombatant('machineQueen', 10, 10, true, []); Object.assign(e, { id: 'queen', worldBeast: 'machineQueen' }); q.enemies.push(e); fall(q, e); return qs; };
  assert.equal(queen(400).calcine.begun, false, 'not near home');
  const far = queen(1004); assert.equal(far.calcine.begun, true); assert.equal(far.calcine.by, 'queen'); assert.ok(far.narrative.journal.some((j) => /crest crack away/.test(j.text)));
});

test('the Tithe Road through to the hearth: crane, cart, cages, Wick, the sluice, the patrols, the Saggars; the compass and the Journal follow each step', () => {
  const { g, s } = arrive('CAL-7'), C = s.calcine, t = C.quests.tithe;
  assert.deepEqual(compassFollowTarget(s, s.guidance.follow, { here: { rx: g.rx, ry: g.ry } })?.rx, C.site.rx);
  goTo(g, C.site.rx, C.site.ry);
  const wagon = g.enemies.find((e) => e.id === CALCINE_IDS.wagon); assert.ok(wagon && wagon.kind === 'titheWagon' && wagon.calcineScaled);
  assert.equal(g.enemies.filter((e) => e.calcineOutrider).length, 2); assert.ok(g.enemies.filter((e) => e.calcineOutrider).every((e) => e.thrall), 'outriders are thralls');
  assert.ok(t.wagon && g.map.calcine.ruts); assert.equal(compassFollowTarget(s, s.guidance.follow).x, t.wagon.x);
  const wick = obj(g, 'calcine:cage:wick'); assert.equal(wick.state, 'locked'); assert.equal(calcineAct(g, wick).ok, false, 'locked while the cart moves');
  wagon.hp = Math.floor(wagon.maxHp * CALCINE.wagon.craneBreak) - 1; calcineTick(g, .05); assert.equal(t.craneBroken, true); assert.ok(!wagon.packAttacks.includes('craneGrab') && wagon.packAttacks.includes('ramCharge'));
  fall(g, wagon); assert.equal(t.step, 'cages'); assert.ok(obj(g, 'calcine:wreck')); assert.equal(obj(g, 'calcine:cage:wick').state, 'shut');
  assert.equal(calcineAct(g, obj(g, 'calcine:cage:0')).ok, true); assert.equal(t.step, 'cages', 'a beast\'s cage is only kindness');
  calcineAct(g, obj(g, 'calcine:cage:wick')); assert.equal(t.step, 'sluice'); assert.match(g.message, /Wick/);
  goTo(g, g.rx, g.ry + 1); goTo(g, C.site.rx, C.site.ry); assert.ok(!g.enemies.some((e) => e.id === CALCINE_IDS.wagon), 'the cart stays down'); assert.equal(obj(g, 'calcine:cage:wick').state, 'open');
  goTo(g, C.sluice.rx, C.sluice.ry); const mouth = obj(g, 'calcine:sluice'); assert.ok(mouth && obj(g, 'calcine:wick') && t.mouth);
  assert.equal(compassFollowTarget(s, s.guidance.follow, { here: { rx: g.rx, ry: g.ry } }).x, t.mouth.x);
  calcineAct(g, mouth); assert.equal(t.step, 'sneak'); assert.ok(g.map.saggars); assert.equal(g.rx, C.saggars.rx);
  assert.ok(g.enemies.every((e) => String(e.id).startsWith('calcine:') || e.worldBeast), 'only the patrols'); assert.ok(g.map.objects.every((o) => o.calcine));
  const patrols = g.enemies.filter((e) => e.calcinePatrol); assert.equal(patrols.length, 2);
  for (const [i, e] of patrols.entries()) assert.deepEqual(e.advLoop, g.map.saggars.patrols[Number(e.id.slice(-1))], `patrol ${i} walks its pinned loop`);
  assert.equal(g.transitionSection(1, 0), false); assert.equal(g.rx, C.saggars.rx, 'walled in');
  patrols[0].aggro = true; calcineTick(g, .05); assert.equal(t.seen, true); assert.equal(t.step, 'sneak', 'seen: a fight, never a failure');
  const h = g.map.saggars.hearth; Object.assign(g.player, { x: h.x + 1, y: h.y + 1 }); calcineTick(g, .05); assert.equal(t.step, 'done'); assert.equal(t.status, 'done');
  assert.ok(g.questNotices.some((n) => n.title === 'QUEST COMPLETE')); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:saggars' && j.title === 'The Calcine'));
  assert.equal(calcineLead(s).title, 'The Saggars');
  g.player.hp = 1; calcineAct(g, obj(g, 'calcine:hearth')); assert.equal(g.player.hp, s.maxHp, 'the hearth restores');
  const a = calcineAct(g, obj(g, 'calcine:dorcas')).message, b = calcineAct(g, obj(g, 'calcine:dorcas')).message; assert.notEqual(a, b);
  calcineAct(g, obj(g, 'calcine:outlet')); assert.equal(g.rx, C.sluice.rx); assert.deepEqual({ x: g.player.x, y: g.player.y }, t.mouth);
  calcineAct(g, obj(g, 'calcine:sluice')); assert.equal(g.rx, C.saggars.rx, 'the runner\'s path both ways, after the quest');
});

test('quiet way in: unseen, Wick says so; seen, he does not', () => {
  const run = (seen) => { const { g, s } = arrive('CAL-9'), C = s.calcine; advanceTithe(s, 'sluice'); goTo(g, C.sluice.rx, C.sluice.ry); calcineAct(g, obj(g, 'calcine:sluice'));
    if (seen) g.enemies.find((e) => e.calcinePatrol).aggro = true; calcineTick(g, .05); const h = g.map.saggars.hearth; Object.assign(g.player, { x: h.x, y: h.y + 1 }); calcineTick(g, .05); return g.message; };
  assert.match(run(false), /walk like one of us/); assert.doesNotMatch(run(true), /walk like one of us/);
});

test('save round trip and exact resume: the wounded wagon, the crane, the step, a patrol on its loop come back as they were', () => {
  const { g, s } = arrive('CAL-11'), C = s.calcine; goTo(g, C.site.rx, C.site.ry);
  const wagon = g.enemies.find((e) => e.id === CALCINE_IDS.wagon); wagon.hp = Math.round(wagon.maxHp * .3); wagon.x += 1.25; calcineTick(g, .05);
  g.snapshotArea(false); const s2 = migrateSave(JSON.parse(JSON.stringify(s))), g2 = new Game(s2, 0); g2.rx = C.site.rx; g2.ry = C.site.ry; g2.loadArea('overworld', false);
  const back = g2.enemies.find((e) => e.id === CALCINE_IDS.wagon); assert.equal(back.hp, wagon.hp); assert.equal(back.maxHp, wagon.maxHp); assert.equal(back.x, wagon.x); assert.equal(back.craneBroken, true);
  assert.equal(g2.enemies.filter((e) => e.id === CALCINE_IDS.wagon).length, 1); assert.deepEqual(s2.calcine, s.calcine);
  // in the Saggars
  advanceTithe(s2, 'sluice'); goTo(g2, C.sluice.rx, C.sluice.ry); calcineAct(g2, obj(g2, 'calcine:sluice'));
  const p = g2.enemies.find((e) => e.calcinePatrol); p.advLeg = 1; p.x += .5; g2.snapshotArea(false);
  const s3 = migrateSave(JSON.parse(JSON.stringify(s2))), g3 = new Game(s3, 0); g3.rx = C.saggars.rx; g3.ry = C.saggars.ry; g3.loadArea('overworld', false);
  const q = g3.enemies.find((e) => e.id === p.id); assert.equal(q.advLeg, 1); assert.equal(q.x, p.x); assert.ok(g3.map.saggars); assert.equal(g3.enemies.filter((e) => e.calcinePatrol).length, 2);
  assert.equal(s3.calcine.quests.tithe.step, 'sneak');
});

test('the Tithe-Wagon: a unique, prototype-only machine with a crane that sweeps and grabs; the grab hauls the Wayfarer in; no effects linger', () => {
  const d = MONSTER_PACK.titheWagon; assert.ok(d.unique && d.prototypeOnly && d.noEcho); assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy');
  for (const id of d.attacks) assert.ok(ATTACK_MODULES[id], id);
  const pulled = []; let hurt = 0;
  const run = (atk) => { const w = { dt: .05, now: 0, area: 'overworld', player: { x: 13, y: 12, hp: 1e9 }, enemies: [], fx: [], open: () => true, tileOpen: () => true, projectileOpen: () => true, los: () => true, move: () => true, slow() {}, push() { return true; }, pull(e, n) { pulled.push(n); }, hurt() { hurt++; return true; }, effects: () => w.fx, addEffect(f) { w.fx.push(f); } };
    const e = createCombatant('titheWagon', 10, 12, true, []); Object.assign(e, { id: 'w', aggro: true, hp: 1e6, maxHp: 1e6 }); e.pack = freshPackState(); e.pack.gap = 0; e.packAttacks = [atk]; e.packBossAttacks = []; w.enemies = [e];
    let tele = null; for (let t = 0; t < 5; t += w.dt) { w.now += 50; updatePackMonster(e, w); if (e.pack.attack === atk && e.pack.tele) tele = e.pack.tele; } return { tele, fx: w.fx.length }; };
  const sweep = run('craneSweep'); assert.equal(sweep.tele?.type, 'arc'); assert.ok(hurt > 0); assert.equal(sweep.fx, 0);
  const grab = run('craneGrab'); assert.equal(grab.tele?.type, 'rect'); assert.ok(pulled.length > 0, 'caught, hauled in'); assert.equal(grab.fx, 0);
});

test('the drawings: the wagon in each state, every quest object, the ruts, the Saggars\' clinker and stacks draw without fault', () => {
  let calls = 0; const grad = { addColorStop() {} };
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : () => { calls++; }, set: (o, k, v) => { o[k] = v; return true; } });
  for (const state of ['idle', 'windup', 'attack']) for (const craneBroken of [false, true]) drawTitheWagon(ctx, { k: 100, b: 100, u: 40, s: 32, t: 1.5, flip: -1, state, e: { craneBroken, reduceMotion: false } });
  for (const o of [{ kind: 'calcineCage', who: 'wick', state: 'locked' }, { kind: 'calcineCage', who: 'beast', state: 'shut' }, { kind: 'calcineCage', who: 'beast', state: 'open' }, { kind: 'calcineWreck' }, { kind: 'calcineSluice' }, { kind: 'calcineSluice', inside: true }, { kind: 'calcineHearth' }, { kind: 'calcineFolk', who: 'wick' }, { kind: 'calcineFolk', who: 'dorcas' }])
    for (const quiet of [false, true]) drawCalcineObject(ctx, { x: 4, y: 5, ...o }, 32, 1234, quiet);
  drawCalcineGround(ctx, { ruts: { x: 16, y: 16, angle: 1 } }, 32);
  let r = 1; const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
  HOMEWORLD_PAINT.clinkerYard(ctx, 32, rand); HOMEWORLD_PAINT.saggarStack(ctx, 32, rand); drawHomeworldPlant(ctx, { kind: 'saggarStack', detail: 7, mhPlant: true }, 3, 4, 32);
  assert.ok(calls > 200, `${calls} canvas calls`);
});
