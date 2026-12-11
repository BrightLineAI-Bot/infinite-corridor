// The White Mitre, Machine Homeworld phase 4a (docs/machine-homeworld-story.md Act III): in at the foot from the bridge's top, the Foot
// Hall, the Kiln Court and the Glazier (required), the Hall of Likenesses and the Concord (required), the Sinew Span and the Ligature
// (optional, with the firing book's loose leaf), the Crown Stair and its shut door; the Unfinished's lift. Every other section stays
// byte-identical; each floor keeps its own state; every general's move is marked before it lands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, sectionTerrain, walkerTerrainSteps } from '../src/game.ts';
import { MONSTER_PACK, ATTACK_MODULES, freshPackState, updatePackMonster, resetPackRuntime } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { capitalFootprint, HOMEWORLD_WALKABLE, HOMEWORLD_BLOCKED, homeworldCentre } from '../src/machine-homeworld.ts';
import { ensureCalcine, beginCalcine, advanceTithe, offerSlipPits, advanceSlip, offerSignalPylons, advancePylons, offerTollhouse, advanceToll, offerSeconds, advanceSeconds, calcineLeads, sinterTarget, calcineKey } from '../src/calcine.ts';
import { bridgeSection, isMitreSection } from '../src/sinter.ts';
import { calcineAct, calcineTick, calcineCrossing } from '../src/calcine-run.ts';
import { MITRE, MITRE_IDS, MITRE_KINDS, ensureMitre, mitreStep, mitreReach, applyMitre, courtKilns, hallPlinths, blankPlinth, mitreTarget } from '../src/mitre.ts';
import { MITRE_GENERALS, GENERAL_ATTACKS, GENERAL_KINDS, chooseGeneralMove, concordApply, concordReconcile, segDist, wallBetween, segmentAt, resetGeneralRuntime } from '../src/mitre-generals.ts';
import { MITRE_RUN, liftTo } from '../src/mitre-run.ts';
import { crownSpawnChild, crownSpawnState } from '../src/crown-spawner.ts';
import { drawGlazier, drawConcord, drawLigature, drawLigatureAnchor, drawMitreObject, drawMitreGround, MITRE_DRAWN } from '../src/mitre-render.ts';
import { drawPackTelegraphs } from '../src/monster-render.ts';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const MODULES = ['mitre', 'mitre-generals', 'mitre-run', 'mitre-render'];
const W = 32, idx = (x, y) => y * W + x;
const BANNED = /sea|pit|hole|void|abyss|lava|magma|cinder|ember|water|pool|river|gate|sky|star/i;
const DONE = { slip: [offerSlipPits, advanceSlip], pylons: [offerSignalPylons, advancePylons], toll: [offerTollhouse, advanceToll], seconds: [offerSeconds, advanceSeconds] };
const journey = (seed, quests = ['slip', 'pylons', 'toll', 'seconds']) => { const s = Object.assign(freshSave(), { seed }); beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); for (const q of quests) { DONE[q][0](s, 'dorcas'); DONE[q][1](s, 'done'); } ensureCalcine(s); return s; };
const atBridge = (seed, quests) => { const s = journey(seed, quests); Object.assign(s.calcine.sinter, { entered: true, face: true, assayer: 'down', seal: true, bridge: true }); ensureCalcine(s); return s; };
const IDLE = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const foeOf = (g, id) => g.enemies.find((e) => e.id === id);
function inside(seed = 'CAL-0', quests) { const s = atBridge(seed, quests), g = new Game(s, 0), B = bridgeSection(seed, s.calcine.bearing); goTo(g, B.rx, B.ry); const r = calcineAct(g, obj(g, 'sinter:foot'), 'enter'); return { g, s, c: s.calcine, r }; }
const climb = (g) => calcineAct(g, obj(g, MITRE_IDS.up), 'climb');
const fell = (g, e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };
const digest = (s, pts) => { const h = createHash('sha1'); for (const p of pts) h.update(JSON.stringify(sectionTerrain(s.seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)).tiles)); return h.digest('hex').slice(0, 16); };

test('the tables: the generals are prototype-only, unique, no-Echo kinds with their own moves; every move is scheduled and has its numbers and words; pachy stays last', () => {
  assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy');
  for (const k of GENERAL_KINDS) { const d = MONSTER_PACK[k]; assert.ok(d, k); assert.ok(d.prototypeOnly && d.unique && d.noEcho && d.crownKin, k); assert.equal(d.render, k); for (const id of d.attacks) assert.equal(ATTACK_MODULES[id], GENERAL_ATTACKS[id], id); }
  for (const [id, a] of Object.entries(GENERAL_ATTACKS)) { assert.equal(a.id, id); assert.equal(a.scheduled, true, id); assert.ok(a.text.length > 20 && a.name && a.range.length === 2 && a.cooldown > 0 && a.recover > 0, id); }
  assert.ok(GENERAL_ATTACKS.ligatureDrop.windup >= MITRE_GENERALS.ligature.drop.warn, 'the Drop is marked well ahead');
  assert.deepEqual(MITRE.required, ['glazier', 'concord']); assert.equal(MITRE.generals.ligature.required, false);
  for (const f of MITRE.floors) assert.ok(MITRE.text.floor[f] && MITRE.names[f], f);
  for (const k of MITRE_KINDS) assert.ok(MITRE_DRAWN.has(k), k);
});

test('the build and both workers list the new modules after sinter-heart-run; none uses Math.random or names a model', () => {
  const build = read('scripts/build.mjs'), sw = read('sw.js'), pg = read('proving-ground/sw.js');
  assert.ok(build.includes("'sinter-heart-run','mitre','mitre-generals','mitre-run','mitre-render'"));
  for (const m of MODULES) { assert.ok(new RegExp(`"\\./src/${m}\\.js\\?v=\\d+"`).test(sw), m); assert.ok(new RegExp(`"\\.\\./src/${m}\\.js\\?v=\\d+"`).test(pg), m);
    const src = read(`src/${m}.ts`); assert.ok(!/Math\.random\s*\(/.test(src), m); assert.ok(!/claude|opus|sonnet|haiku|gpt/i.test(src), m); }
});

test('ensureMitre: closed until the bridge\'s top; then entered, pinned and normalised; the stair only past both required generals; junk normalised, unknown fields kept, additive', () => {
  const s = journey('CAL-3'), c = s.calcine; assert.equal(c.mitre.entered, false); assert.equal(c.mitre.layout, null); assert.equal(c.mitre.floor, null);
  c.mitre.entered = true; ensureCalcine(s); assert.equal(c.mitre.entered, false, 'not before the bridge');
  Object.assign(c.sinter, { entered: true, face: true, assayer: 'down', seal: true, bridge: true }); ensureCalcine(s);
  Object.assign(c.mitre, { entered: true, floor: 'stair', reached: ['court', 'stair', 'nowhere'], generals: { glazier: true, concord: 'yes' }, leaf: true, stair: true, mine: 7, told: { wick: 1 } });
  let m = migrateSave(JSON.parse(JSON.stringify(s))).calcine.mitre;
  assert.equal(m.layout, MITRE.layout); assert.equal(m.floor, 'hall', 'no standing on the stair before both generals'); assert.deepEqual(m.reached, ['foot', 'court']); assert.deepEqual(m.generals, { glazier: true, concord: false, ligature: false });
  assert.equal(m.leaf, false, 'no leaf before the Ligature'); assert.equal(m.stair, false); assert.equal(m.mine, 7); assert.equal(m.told.wick, false);
  c.mitre.generals = { glazier: true, concord: true, ligature: true }; c.mitre.floor = 'stair'; m = migrateSave(JSON.parse(JSON.stringify(s))).calcine.mitre;
  assert.equal(m.floor, 'stair'); assert.equal(m.leaf, true); assert.equal(m.stair, true); assert.ok(m.reached.includes('stair')); assert.equal(m.low, true);
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort());
  const k0 = calcineKey(journey('CAL-3')); assert.ok(!k0.includes(':mitre:'), 'the compass key as it was until the Mitre is entered');
});

test('generation: every section of the capital is byte-identical until the Mitre is entered; then only the Mitre\'s own section changes; old ground never', () => {
  const PIN = { 'CAL-0': '183378fdbae8d208', 'CAL-4': 'a2c643b5330b4de0', 'CAL-7': '20467c0b2da66011' };
  for (const seed of Object.keys(PIN)) {
    const s = atBridge(seed), pts = capitalFootprint(seed); assert.equal(digest(s, pts), PIN[seed], `${seed}: as before phase 4a`);
    const each = (t) => pts.map((p) => createHash('sha1').update(JSON.stringify(sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(t, p.rx, p.ry)).tiles)).digest('hex'));
    const before = each(s); Object.assign(s.calcine.mitre, { entered: true }); ensureCalcine(s); assert.equal(s.calcine.mitre.floor, 'foot'); const after = each(s);
    pts.forEach((p, i) => assert.equal(after[i] === before[i], !isMitreSection(seed, p.rx, p.ry), `${seed} ${p.rx},${p.ry}`));
    for (const p of pts) if (!isMitreSection(seed, p.rx, p.ry)) assert.equal(mitreStep(s, p.rx, p.ry), null);
    const h = homeworldCentre(seed); assert.deepEqual(mitreStep(s, h.rx, h.ry), { mitre: { layout: 1, floor: 'foot' } });
    s.atlas = { ...(s.atlas || {}), [`${h.rx},${h.ry}`]: { landscapeVersion: 1 } }; assert.equal(mitreStep(s, h.rx, h.ry), null, 'ground seen before the homeworld stays as it was');
  }
});

test('every floor: walled all round, its kinds known and plainly named, every open tile reached from where the Wayfarer arrives, every point open or beside open ground', () => {
  const known = new Set([...HOMEWORLD_WALKABLE, ...HOMEWORLD_BLOCKED]);
  for (const seed of ['CAL-0', 'CAL-5']) for (const floor of MITRE.floors) {
    const map = sectionTerrain(seed, 0, 0, 1, walkerTerrainSteps(Object.assign(freshSave(), { seed }), 0, 0)); applyMitre(map, seed, 0, 0, { layout: 1, floor });
    const kind = map.tiles.map((t) => t.kind); for (const k of new Set(kind)) { assert.ok(known.has(k), `${floor}: ${k}`); assert.ok(!BANNED.test(k), k); }
    for (let i = 0; i < W; i++) for (const [x, y] of [[i, 0], [i, 31], [0, i], [31, i]]) assert.ok(map.tiles[idx(x, y)].blocked, `${floor}: edge ${x},${y}`);
    const P = MITRE.points[floor], arrive = Object.values(P.arrive), go = mitreReach(kind, idx(arrive[0].x, arrive[0].y));
    for (let i = 0; i < 1024; i++) if (!map.tiles[i].blocked) assert.equal(go[i], 1, `${floor}: ${i % W},${Math.floor(i / W)} reached`);
    for (const a of arrive) assert.equal(go[idx(a.x, a.y)], 1, `${floor}: arrive ${a.x},${a.y}`);
    const near = (p) => go[idx(p.x, p.y)] || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => go[idx(p.x + dx, p.y + dy)]);
    for (const [k, p] of Object.entries(P)) if (k !== 'arrive') for (const q of Array.isArray(p) ? p : [p]) assert.ok(near(q), `${floor}: ${k}`);
    assert.deepEqual(map.objects, []); assert.deepEqual(map.enemySpawns, []); assert.equal(map.mitre.floor, floor);
    if (floor === 'court') { assert.equal(map.mitre.channels.length, MITRE.ground.court.kilns); for (const k of courtKilns()) assert.ok(near({ x: k.x, y: k.y }) || near({ x: k.x + 1, y: k.y + 1 })); }
    if (floor === 'hall') { assert.equal(map.mitre.plinths.length, hallPlinths().length); assert.ok(map.mitre.blank >= 0 && map.mitre.blank < hallPlinths().length); assert.equal(map.mitre.blank, blankPlinth(seed)); }
    if (floor === 'span') { assert.ok(map.mitre.air.length <= 3 * W, 'the air in bounded runs'); for (const [x0, y, x1] of map.mitre.air) for (let x = x0; x <= x1; x++) assert.ok(map.tiles[idx(x, y)].blocked); }
  }
});

test('the way in and up: the foot opens to the seal; stairs stay shut while each floor\'s general stands; the generals fall once and are never laid again; the Ligature is optional; the stair and the leaf recorded once', () => {
  const { g, s, c, r } = inside('CAL-0'); const h = homeworldCentre('CAL-0');
  assert.ok(r.ok); assert.equal(g.rx, h.rx); assert.equal(g.ry, h.ry); assert.equal(g.map.mitre.floor, 'foot'); assert.equal(c.mitre.entered, true); assert.equal(c.mitre.layout, 1);
  assert.deepEqual(sinterTarget(s, { rx: g.rx, ry: g.ry }), mitreTarget(s)); assert.equal(mitreTarget(s).name, MITRE.names.up);
  assert.match(calcineLeads(s, { rx: g.rx, ry: g.ry }).at(-1).detail, /Glazier/);
  assert.equal(calcineCrossing(g, { x: 16, y: 16 }, 1, 0), true, 'walled all round');
  climb(g); assert.equal(g.map.mitre.floor, 'court'); const G = foeOf(g, MITRE_IDS.glazier), D = foeOf(g, MITRE_IDS.distributor); assert.ok(G && D); assert.equal(D.crownCap, MITRE_RUN.distributor.cap);
  assert.equal(obj(g, MITRE_IDS.up).state, 'shut'); assert.equal(climb(g).message, MITRE.text.upShut); assert.equal(g.map.mitre.floor, 'court');
  fell(g, G); assert.equal(c.mitre.generals.glazier, true); assert.ok(!foeOf(g, MITRE_IDS.distributor), 'the distributor sinks'); assert.equal(obj(g, MITRE_IDS.up).state, 'open');
  calcineAct(g, obj(g, MITRE_IDS.down), 'descend'); climb(g); assert.ok(!foeOf(g, MITRE_IDS.glazier), 'never laid again');
  climb(g); assert.equal(g.map.mitre.floor, 'hall'); const figs = Array.from({ length: 5 }, (_, i) => foeOf(g, MITRE_IDS.concord(i))); assert.ok(figs.every(Boolean));
  assert.equal(figs.filter((f) => f.concordSeamed).length, 1, 'one red seam'); assert.equal(climb(g).message, MITRE.text.upShut);
  fell(g, figs[3]); assert.equal(c.mitre.generals.concord, true); assert.ok(figs.every((f) => f.dead), 'the five stop together'); assert.ok(figs[0].rewarded && !figs[0].noRewards, 'one reward, the head\'s');
  calcineAct(g, obj(g, MITRE_IDS.window), 'climb'); assert.equal(g.map.mitre.floor, 'span');
  const L = foeOf(g, MITRE_IDS.ligature), A = [0, 1].map((i) => foeOf(g, MITRE_IDS.anchor(i))); assert.ok(L && A.every(Boolean)); assert.equal(L.untargetable, true);
  assert.equal(calcineAct(g, obj(g, MITRE_IDS.leaf), 'take').message, MITRE.text.leafHeld); assert.equal(c.mitre.leaf, false);
  calcineAct(g, obj(g, MITRE_IDS.window), 'climb'); assert.equal(g.map.mitre.floor, 'hall'); climb(g); assert.equal(g.map.mitre.floor, 'stair', 'the Ligature is optional'); assert.equal(c.mitre.stair, true);
  calcineAct(g, obj(g, MITRE_IDS.down), 'descend'); calcineAct(g, obj(g, MITRE_IDS.window), 'climb');
  const L2 = foeOf(g, MITRE_IDS.ligature); for (const a of g.enemies.filter((e) => e.ligAnchorOf)) fell(g, a); assert.equal(c.mitre.low, true); fell(g, L2); assert.equal(c.mitre.generals.ligature, true);
  assert.ok(calcineAct(g, obj(g, MITRE_IDS.leaf), 'take').ok); assert.equal(c.mitre.leaf, true); assert.equal(obj(g, MITRE_IDS.leaf).state, 'taken');
  const ids = s.narrative.journal.map((j) => j.recordId).filter((id) => id.startsWith('calcine:mitre-'));
  for (const id of ['enter', 'glazier', 'concord', 'ligature', 'leaf', 'stair', 'floor-court', 'floor-hall', 'floor-span', 'floor-stair']) assert.equal(ids.filter((q) => q === `calcine:mitre-${id}`).length, 1, id);
  calcineAct(g, obj(g, MITRE_IDS.window), 'climb'); calcineAct(g, obj(g, MITRE_IDS.down), 'descend'); calcineAct(g, obj(g, MITRE_IDS.down), 'descend'); assert.equal(g.map.mitre.floor, 'foot');
  const out = calcineAct(g, obj(g, MITRE_IDS.out), 'leave'), B = bridgeSection('CAL-0', c.bearing); assert.ok(out.ok); assert.equal(g.rx, B.rx); assert.equal(g.ry, B.ry); assert.ok(!g.map.mitre);
  assert.ok((g.map.tiles[idx(Math.round(g.player.x), Math.round(g.player.y))].elev || 0) >= 2, 'back on the bridge\'s top');
  assert.deepEqual(obj(g, 'sinter:foot').actions, ['enter', 'look']); assert.equal(obj(g, 'sinter:foot').actionLabels.enter, 'Go in through the red join');
  calcineAct(g, obj(g, 'sinter:foot'), 'enter'); assert.equal(g.map.mitre.floor, 'foot', 'always in to the Foot Hall');
});

test('the lift: only once the Unfinished are allies; from the Foot Hall to the highest floor stood on, and back; Wick and Dorcas speak of the Mitre once each', () => {
  const none = inside('CAL-4', ['slip', 'pylons', 'toll']); assert.equal(none.c.allies, false); assert.ok(!obj(none.g, MITRE_IDS.lift), 'no lift without allies');
  const { g, c } = inside('CAL-4'); assert.equal(c.allies, true); assert.equal(calcineAct(g, obj(g, MITRE_IDS.lift), 'ride').message, `${MITRE.text.lift} ${MITRE.text.liftNone}`);
  climb(g); fell(g, foeOf(g, MITRE_IDS.glazier)); climb(g); calcineAct(g, obj(g, MITRE_IDS.lift), 'ride'); assert.equal(g.map.mitre.floor, 'foot');
  calcineAct(g, obj(g, MITRE_IDS.lift), 'ride'); assert.equal(g.map.mitre.floor, 'hall'); assert.deepEqual(g.player, { ...g.player, x: MITRE.points.hall.arrive.lift.x, y: MITRE.points.hall.arrive.lift.y });
  assert.equal(liftTo({ reached: ['foot', 'court', 'hall', 'stair'], generals: { glazier: true, concord: false } }, 'foot'), 'hall', 'never to the stair before both generals');
  const s = g.save; s.calcine.mitre.leaf = true; s.calcine.mitre.generals.ligature = true; s.calcine.mitre.generals.concord = true; s.calcine.mitre.stair = true;
  const talk = (who) => calcineAct(g, { kind: 'calcineFolk', who, id: `calcine:${who}-x`, calcine: true }, 'talk').message;
  assert.equal(talk('wick'), MITRE.text.wickMitre); assert.notEqual(talk('wick'), MITRE.text.wickMitre);
  const said = Array.from({ length: 12 }, () => talk('dorcas')); for (const t of [MITRE.text.dorcasLeaf, MITRE.text.dorcasStair]) assert.equal(said.filter((q) => q === t).length, 1, t);
  assert.ok(said.indexOf(MITRE.text.dorcasLeaf) < said.indexOf(MITRE.text.dorcasStair));
});

test('exact resume: each floor keeps its own fight; the Glazier\'s health, walls and coat, the Concord\'s seam and one health, a felled anchor; no move resumes mid-way', () => {
  const t = inside('CAL-6'); climb(t.g); const T = foeOf(t.g, MITRE_IDS.glazier); T.hp = Math.round(T.maxHp * .6); T.glazierWalls = [{ x0: 10, y0: 10, x1: 12, y1: 10, hot: 1, burnt: false }, { x0: 14, y0: 18, x1: 16, y1: 19, hot: 0, burnt: true }]; T.glazierCoat = 99; T.pack = freshPackState(); T.pack.attack = 'glazePour'; T.pack.phase = 'windup'; T.pack.t = .4;
  const hp = T.hp; calcineAct(t.g, obj(t.g, MITRE_IDS.down), 'descend'); assert.equal(t.g.map.mitre.floor, 'foot'); climb(t.g);
  let K = foeOf(t.g, MITRE_IDS.glazier); assert.equal(K.hp, hp, 'left and come back: as it was'); assert.equal(K.glazierWalls.length, 2); assert.equal(K.glazierCoat, 99); assert.equal(K.pack.attack, null);
  t.g.snapshotArea(); const s2 = migrateSave(JSON.parse(JSON.stringify(t.s))), g2 = new Game(s2, 0), h = homeworldCentre('CAL-6'); goTo(g2, h.rx, h.ry);
  assert.equal(g2.map.mitre.floor, 'court'); K = foeOf(g2, MITRE_IDS.glazier); assert.equal(K.hp, hp); assert.equal(K.glazierCoat, 99); assert.ok(K.glazierWalls.every((w) => w.hot === 0 && w.burnt), 'walls cool on a reload'); assert.equal(K.pack.attack, null); assert.equal(K.pack.tele, null);
  fell(t.g, K = foeOf(t.g, MITRE_IDS.glazier)); climb(t.g); const head = foeOf(t.g, MITRE_IDS.concord(0)); head.concordPool = Math.round(head.concordMax * .7); head.concordSeam = 3;
  calcineAct(t.g, obj(t.g, MITRE_IDS.window), 'climb'); fell(t.g, foeOf(t.g, MITRE_IDS.anchor(0))); assert.equal(t.c.mitre.low, false);
  calcineAct(t.g, obj(t.g, MITRE_IDS.window), 'climb'); const H2 = foeOf(t.g, MITRE_IDS.concord(0)); assert.equal(H2.concordPool, Math.round(H2.concordMax * .7)); assert.equal(H2.concordSeam, 3); assert.equal(foeOf(t.g, MITRE_IDS.concord(3)).concordSeamed, true);
  calcineAct(t.g, obj(t.g, MITRE_IDS.window), 'climb'); assert.ok(!foeOf(t.g, MITRE_IDS.anchor(0)), 'a felled anchor stays down'); assert.ok(foeOf(t.g, MITRE_IDS.anchor(1))); assert.equal(foeOf(t.g, MITRE_IDS.ligature).untargetable, true);
});

// ---------------------------------------------------------------- a headless world for the moves
function world() {
  const player = { x: 16, y: 20, hp: 1e9, maxHp: 1e9, dodgeUntil: 0 };
  const w: any = { dt: 1 / 30, now: 1000, player, enemies: [], map: { objects: [] }, hits: [], said: [], pushes: 0,
    open: () => true, tileOpen: () => true, los: () => true, move(e, dx, dy) { e.x += dx; e.y += dy; return true; }, detour() {}, push(src, step) { w.pushes++; return true; },
    hurt(e, n, o) { w.hits.push({ by: e.id, n, source: o?.source, at: w.now }); return true; }, say(t) { w.said.push(t); }, shake() {}, regionScale: (c) => c,
    spawnMinion(owner, kind, x, y, i) { const c: any = createCombatant(kind, x, y, false, []); Object.assign(c, { id: `${owner.id}:brood:${i}`, noRewards: true, summonedBy: owner.id, aggro: true }); w.enemies.push(c); return c; } };
  return w;
}
function general(w, kind, x, y, id = `mitre:${kind}`) { const e: any = createCombatant(kind, x, y, true, []); Object.assign(e, { id, aggro: true, hp: 1e6, maxHp: 1e6 }); e.pack = freshPackState(); e.pack.gap = 0; w.enemies.push(e); return e; }
function concordIn(w, x = 16, y = 14) {
  const ids = [0, 1, 2, 3, 4].map((i) => `mitre:concord:${i}`), figs = ids.map((id, i) => general(w, 'concord', x + (i ? Math.cos(i) * 2 : 0), y + (i ? Math.sin(i) * 2 : 0), id));
  const head = figs[0]; Object.assign(head, { concordIds: ids, concordMax: 1000, concordPool: 1000, concordSeam: 2, concordStatues: [] }); figs.slice(1).forEach((f) => { f.concordOf = head.id; }); concordApply(head, figs); return { head, figs };
}
const step = (e, w, n = 1) => { for (let i = 0; i < n; i++) { w.now += w.dt * 1000; updatePackMonster(e, w); } };
// Only `id` may begin: every other move of its kind waits.
function only(e, id) { const s = e.pack; s.attack = null; s.phase = null; s.tele = null; s.data = null; s.cd = {}; for (const k of MONSTER_PACK[e.kind].attacks) if (k !== id) s.cd[k] = 999; s.gap = 0; }
const marked = (e, w) => !!e.pack.tele || w.enemies.some((q) => q.concordOf === e.id && q.pack?.tele) || ['glazePour', 'glazeFiring', 'glazeCrazing', 'ligatureSnap', 'ligatureDrop'].includes(e.pack.attack);
function runMove(e, w, id, place = null) { only(e, id); step(e, w); assert.equal(e.pack.attack, id, `${id} began`); assert.ok(marked(e, w), `${id}: marked from its first frame`); const began = w.now, hits = w.hits.length;
  if (place) place(e); let n = 0; while (e.pack.attack === id && n++ < 600) { const before = w.hits.length; step(e, w); if (w.hits.length > before && e.pack.phase === 'windup' && id !== 'glazeFiring') assert.fail(`${id}: struck inside its windup`); }
  return { hit: w.hits.length > hits, began, ms: w.hits.length > hits ? w.hits[hits].at - began : null }; }

test('the Glazier: pour (marked, then a wall: cover for the glob), glob, sweep, the firing\'s channels in turn, crazing bursts the walls, the coat; walls capped', () => {
  const w = world(), G = general(w, 'glazier', 16, 14); G.glazierChannels = courtKilns().map((k) => ({ ...k.channel })); const p = w.player;
  Object.assign(p, { x: 16, y: 18 }); let r = runMove(G, w, 'glazePour'); assert.ok(r.hit, 'stood on the bar: struck'); assert.equal(G.glazierWalls.length, 1); assert.ok(r.ms >= GENERAL_ATTACKS.glazePour.windup * 1000 - 40, 'after its whole windup');
  Object.assign(p, { x: 16, y: 18 }); only(G, 'glazePour'); step(G, w); const spot = G.pack.data.spot, n0 = w.hits.length; p.x = spot.x + 3; while (G.pack.attack) step(G, w); assert.equal(w.hits.length, n0, 'stepped off the bar: missed');
  for (let i = 0; i < 9; i++) { G.pack.attack = null; G.pack.phase = null; Object.assign(p, { x: 16 + (i % 3), y: 18 + (i % 2) }); runMove(G, w, 'glazePour'); } assert.equal(G.glazierWalls.length, MITRE_GENERALS.glazier.walls, 'at most six walls, oldest first');
  G.glazierWalls = [{ x0: 14, y0: 16, x1: 18, y1: 16, hot: 0, burnt: true }]; Object.assign(p, { x: 16, y: 19 }); assert.ok(wallBetween(G.glazierWalls, G.x, G.y, p.x, p.y)); only(G, 'glazeGlob'); step(G, w); assert.equal(G.pack.attack, null, 'no glob through a wall');
  G.glazierWalls = []; Object.assign(p, { x: 16, y: 19 }); r = runMove(G, w, 'glazeGlob'); assert.ok(r.hit, 'the glob down its lane');
  Object.assign(p, { x: 17.5, y: 14 }); r = runMove(G, w, 'ladleSweep'); assert.ok(r.hit);
  Object.assign(p, { x: 4, y: 4 }); r = runMove(G, w, 'glazeFiring'); assert.equal(r.hit, false, 'clear of every channel');
  G.pack.cd.glazeFiring = 0; only(G, 'glazeFiring'); step(G, w); const first = G.glazierChannels[G.pack.data.order[0]]; Object.assign(p, { x: (first.x0 + first.x1) / 2, y: (first.y0 + first.y1) / 2 });
  const t0 = w.now; let hitAt = null; while (G.pack.attack === 'glazeFiring') { const n = w.hits.length; step(G, w); if (w.hits.length > n && hitAt == null) hitAt = w.now; }
  assert.ok(hitAt != null && hitAt - t0 >= MITRE_GENERALS.glazier.fire.warn * 1000 - 40, 'a channel glows its whole warning before it burns');
  G.glazierWalls = [{ x0: 10, y0: 10, x1: 12, y1: 10, hot: 0, burnt: true }, { x0: 20, y0: 20, x1: 21, y1: 21, hot: 0, burnt: true }]; Object.assign(p, { x: 11, y: 10.5 }); r = runMove(G, w, 'glazeCrazing'); assert.ok(r.hit); assert.equal(G.glazierWalls.length, 0, 'the walls burst');
  G.hp = G.maxHp * .8; r = runMove(G, w, 'glostCoat'); assert.ok(G.glazierCoat > 0);
  const before = G.hp; G.hp -= 1000; step(G, w); assert.ok(Math.abs(G.hp - (before - 1000 * MITRE_GENERALS.glazier.coat.keep)) < 1e-6, 'a blow lands only in part'); assert.ok(G.glazierCoat > 0);
  G.hp -= G.maxHp * .1; step(G, w); assert.equal(G.glazierCoat, 0, 'a heavy blow shatters it'); assert.ok(w.said.includes(MITRE_GENERALS.text.coatOff));
});

test('the Concord: one health on five bodies (full on the seam, a share elsewhere); formation lanes with gaps; the turn moves the seam; chorus follows then locks; kneel capped; strike', () => {
  const w = world(), { head, figs } = concordIn(w), C = MITRE_GENERALS.concord;
  assert.equal(figs[2].hp, 1000); assert.equal(figs[1].hp, 1000 / C.share); figs[1].hp -= 100; concordReconcile(head, figs); assert.equal(head.concordPool, 1000 - 100 * C.share);
  figs[2].hp -= 100; concordReconcile(head, figs); assert.equal(head.concordPool, 1000 - 100 * C.share - 100); assert.equal(figs[2].hp, head.concordPool); assert.equal(figs[4].hp, head.concordPool / C.share);
  const p = w.player; Object.assign(p, { x: 16, y: 18 }); only(head, 'concordFormation'); step(head, w); const lanes = head.pack.data.lanes; assert.equal(lanes.length, 5); assert.ok(figs.every((f) => f.pack.tele?.type === 'lane'), 'every figure marks its lane');
  const xs = lanes.map((L) => L.x * -head.pack.data.aim.y + L.y * head.pack.data.aim.x).sort((a, b) => a - b); for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= C.formation.gap - 1e-6, 'gaps between the lanes');
  while (head.pack.attack) step(head, w); assert.ok(figs.every((f) => !f.pack.tele), 'the marks go with the move');
  const seam = head.concordSeam; runMove(head, w, 'concordTurn'); assert.notEqual(head.concordSeam, seam, 'the seam moved'); assert.equal(figs.filter((f) => f.concordSeamed).length, 1);
  Object.assign(p, { x: 16, y: 20 }); only(head, 'concordChorus'); step(head, w); const m0 = { ...head.pack.data.mark }; p.x = 19; step(head, w, 6); assert.ok(head.pack.data.mark.x > m0.x, 'the mark follows');
  step(head, w, Math.ceil(GENERAL_ATTACKS.concordChorus.windup * C.chorus.track * 30)); const locked = { ...head.pack.data.mark }; p.x = 25; step(head, w, 3); assert.deepEqual(head.pack.data.mark, locked, 'then it locks'); assert.equal(head.pack.tele.locked, true);
  while (head.pack.attack) step(head, w);
  w.map.objects = Array.from({ length: 6 }, (_, i) => ({ id: `mitre:statue:${i}`, kind: 'mitreStatue', x: 5 + i * 3, y: 10, state: 'standing' })); head.concordStatues = w.map.objects.map((o) => ({ id: o.id, x: o.x, y: o.y }));
  only(head, 'concordKneel'); step(head, w); assert.equal(head.pack.attack, null, 'no kneel above half');
  head.concordPool = 400; runMove(head, w, 'concordKneel'); const live = () => w.enemies.filter((q) => q.crownSpawnOf === head.id && !q.dead);
  assert.equal(live().length, C.kneel.cap, 'figures step down, up to the cap'); assert.equal(w.map.objects.filter((o) => o.state === 'empty').length, C.kneel.cap); assert.ok(live().every((q) => q.thrall || q.thrallClass || q.kind), 'thralls');
  only(head, 'concordKneel'); step(head, w); assert.equal(head.pack.attack, null, 'never past three alive'); live()[0].dead = true; runMove(head, w, 'concordKneel'); assert.equal(live().length, C.kneel.cap); assert.equal(w.map.objects.filter((o) => o.state === 'empty').length, C.kneel.cap + 1);
  Object.assign(p, { x: figs[1].x + 1, y: figs[1].y }); const r = runMove(head, w, 'concordStrike'); assert.ok(r.hit);
});

test('the Ligature: out of reach while either anchor stands; reel draws in, snap rows, the Drop\'s whole warning on a segment; dropped, it lashes; anchors are creatures that hold it', () => {
  const w = world(), L = general(w, 'ligature', 16, 8), segs = MITRE.ground.span.segments.map((s) => [s[0], s[1]]); Object.assign(L, { ligHang: { x: 16, y: 8 }, ligSegments: segs, ligSpan: [14, 18] });
  const A = [general(w, 'ligatureAnchor', 14, 11, 'mitre:anchor:0'), general(w, 'ligatureAnchor', 18, 11, 'mitre:anchor:1')]; A.forEach((a) => { a.ligAnchorOf = L.id; });
  const p = w.player; Object.assign(p, { x: 16, y: 14 }); step(L, w); assert.equal(L.untargetable, true); L.x = 3; step(L, w); assert.equal(L.x, 16, 'pinned in its cables');
  only(L, 'ligatureLash'); step(L, w); assert.equal(L.pack.attack, null, 'no lash while hung');
  Object.assign(p, { x: 16, y: 14 }); let r = runMove(L, w, 'ligatureReel'); assert.ok(r.hit); assert.ok(w.pushes > 0, 'drawn in');
  Object.assign(p, { x: 16, y: 14 }); only(L, 'ligatureSnap'); step(L, w); const rows = L.pack.data.rows; assert.ok(Math.abs(rows[0] - rows[1]) >= MITRE_GENERALS.ligature.snap.apart); p.y = rows[0]; while (L.pack.attack) step(L, w); assert.ok(w.hits.at(-1).source === 'ligatureSnap');
  Object.assign(p, { x: 16, y: 23 }); only(L, 'ligatureDrop'); step(L, w); const seg = L.pack.data.seg; assert.equal(seg, segmentAt(segs, 23)); const t0 = w.now, n = w.hits.length; while (L.pack.attack === 'ligatureDrop') step(L, w);
  assert.ok(w.hits.length > n && w.hits[n].at - t0 >= MITRE_GENERALS.ligature.drop.warn * 1000 - 40, 'the Drop always gets its full warning');
  A.forEach((a) => { a.dead = true; }); step(L, w); assert.equal(L.ligLow, true); assert.equal(L.untargetable, false); assert.ok(w.said.includes(MITRE_GENERALS.text.low));
  Object.assign(p, { x: L.x + 1.5, y: L.y }); r = runMove(L, w, 'ligatureLash'); assert.ok(r.hit);
  const kept = { ...L, pack: { ...L.pack, attack: 'ligatureReel', phase: 'active', tele: { type: 'rect' } } }; resetPackRuntime(kept); assert.equal(kept.pack.attack, null); assert.equal(kept.untargetable, false); assert.equal(kept.ligLow, true);
});

test('caps and pauses: the court\'s distributor keeps one Breaker; a paused frame changes nothing; reloads let every move go', () => {
  const w = world(), d = general(w, 'distributor', 9, 20, 'mitre:distributor'); d.crownCap = 1; const q = crownSpawnState(d);
  for (let i = 0; i < 5; i++) crownSpawnChild(d, w, q); assert.equal(w.enemies.filter((e) => e.crownSpawnOf === d.id).length, 1);
  const G = general(w, 'glazier', 16, 14); G.glazierChannels = courtKilns().map((k) => ({ ...k.channel })); only(G, 'ladleSweep'); w.player.x = 17; w.player.y = 14; step(G, w);
  const snap = JSON.stringify(G); w.dt = 0; step(G, w, 10); assert.equal(JSON.stringify(G), snap, 'paused: unchanged'); w.dt = 1 / 30;
  const r = resetGeneralRuntime(JSON.parse(snap)); assert.equal(r.pack.attack, null); assert.equal(r.pack.tele, null);
  assert.equal(segDist(0, 1, -1, 0, 1, 0), 1); assert.equal(segmentAt(MITRE.ground.span.segments, 30), null);
});

test('drawings: every general, thing and floor mark draws on a plain canvas; the marks are the shared danger colours; telegraphs drawn', () => {
  const calls = [], grad = { addColorStop() {} }; const ctx: any = new Proxy({}, { get: (_, k) => k === 'getTransform' ? undefined : (k in ctxState ? ctxState[k] : String(k).startsWith('create') ? () => grad : k === 'measureText' ? () => ({ width: 10 }) : (...a) => { calls.push(k); }), set: (_, k, v) => { ctxState[k] = v; if (k === 'fillStyle') calls.push(`fill:${v}`); return true; } }); const ctxState: any = {};
  for (const [fn, kind, extra] of [[drawGlazier, 'glazier', { glazierCoat: 5, generalPose: 'ladleSweep:wind' }], [drawConcord, 'concord', { concordSeamed: true, concordIds: ['a'] }], [drawLigature, 'ligature', { ligLow: false }], [drawLigature, 'ligature', { ligLow: true }], [drawLigatureAnchor, 'ligatureAnchor', {}]] as any) {
    const e = { id: kind, kind, x: 5, y: 5, pack: freshPackState(), ...extra }; fn(ctx, { k: 40, b: 40, u: 24, t: 1, flip: 1, e, state: 'idle' }); }
  for (const kind of MITRE_DRAWN) for (const state of ['still', 'shut', 'open', 'empty', 'taken', 'free']) drawMitreObject(ctx, { kind, x: 3, y: 3, state, dir: 'up' }, 24, 1000, false);
  const w = world(), G = general(w, 'glazier', 16, 14); G.glazierChannels = courtKilns().map((k) => ({ ...k.channel })); G.glazierWalls = [{ x0: 1, y0: 1, x1: 2, y1: 2, hot: 1 }]; only(G, 'glazeFiring'); step(G, w);
  const L = general(w, 'ligature', 16, 8); Object.assign(L, { ligSegments: MITRE.ground.span.segments, ligSpan: [14, 18], ligHang: { x: 16, y: 8 } }); only(L, 'ligatureDrop'); step(L, w);
  calls.length = 0; drawMitreGround(ctx, { floor: 'span', air: [[0, 0, 5, 0]] }, w.enemies, 24, 1000, true, w.player); assert.ok(calls.some((c) => String(c).startsWith('fill:rgba(255,80,190')), 'the danger colour');
  drawPackTelegraphs(ctx, w.enemies, 24, 1000);
});
