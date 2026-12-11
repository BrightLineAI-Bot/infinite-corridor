// The Crown, Machine Homeworld phase 4b (docs/machine-homeworld-story.md, the Crown and Act IV): the Mitre's sixth floor through the
// Crown Stair's door; the Machine Queen's fight on the rose (wall gates in turn, distributors and Hookwings from the second phase, the
// Queen Unfired in the third); her fall (she goes on roaming); Amos, the firing book, Dorcas going up; the ending in the Journal and the
// Tome; Sinter letting go, and its Wayglass made home. Every other section and every earlier floor stays byte-identical.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, sectionTerrain, walkerTerrainSteps } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { updatePackMonster } from '../src/monster-pack.ts';
import { capitalFootprint, homeworldCentre } from '../src/machine-homeworld.ts';
import { ensureCalcine, beginCalcine, advanceTithe, offerSlipPits, advanceSlip, offerSignalPylons, advancePylons, offerTollhouse, advanceToll, offerSeconds, advanceSeconds, sinterTarget, calcineLeads } from '../src/calcine.ts';
import { bridgeSection, childSection, isMitreSection } from '../src/sinter.ts';
import { calcineAct, calcineTick, enterSaggars } from '../src/calcine-run.ts';
import { MITRE, MITRE_IDS, applyMitre, mitreReach, mitreTarget } from '../src/mitre.ts';
import { CROWN, CROWN_IDS, CROWN_KINDS, CROWN_GATE_IDS, CROWN_DIST_IDS, ensureCrown, crownPhaseFor, crownTomeBook, sinterFreed } from '../src/crown-finale.ts';
import { crownTick } from '../src/crown-finale-run.ts';
import { drawCrownGround, drawCrownObject, CROWN_DRAWN } from '../src/crown-finale-render.ts';
import { CROWN_SPAWNER } from '../src/crown-spawner.ts';
import { queenEtch, queenEtchScale } from '../src/machine-queen.ts';
import { homeName, homeCandidate, ensureHometowns } from '../src/hometowns.ts';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const MODULES = ['crown-finale', 'crown-finale-run', 'crown-finale-render'];
const W = 32, idx = (x, y) => y * W + x;
const DONE = { slip: [offerSlipPits, advanceSlip], pylons: [offerSignalPylons, advancePylons], toll: [offerTollhouse, advanceToll], seconds: [offerSeconds, advanceSeconds] };
const journey = (seed) => { const s = Object.assign(freshSave(), { seed }); beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); for (const q of Object.keys(DONE)) { DONE[q][0](s, 'dorcas'); DONE[q][1](s, 'done'); } ensureCalcine(s); return s; };
const atBridge = (seed) => { const s = journey(seed); Object.assign(s.calcine.sinter, { entered: true, face: true, assayer: 'down', seal: true, bridge: true }); ensureCalcine(s); return s; };
const IDLE = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const foeOf = (g, id) => g.enemies.find((e) => e.id === id);
const fell = (g, e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };
const act = (g, id, action) => calcineAct(g, obj(g, id), action);
// In at the foot, both required generals down, up to the Crown Stair, then (unless `stop`) through the door onto the Crown.
function crown(seed = 'CAL-0', stop = false) {
  const s = atBridge(seed), g = new Game(s, 0), B = bridgeSection(seed, s.calcine.bearing); goTo(g, B.rx, B.ry); calcineAct(g, obj(g, 'sinter:foot'), 'enter');
  act(g, MITRE_IDS.up, 'climb'); fell(g, foeOf(g, MITRE_IDS.glazier)); act(g, MITRE_IDS.up, 'climb'); fell(g, foeOf(g, MITRE_IDS.concord(0))); act(g, MITRE_IDS.up, 'climb');
  assert.equal(g.map.mitre.floor, 'stair'); if (!stop) act(g, MITRE_IDS.door, 'enter');
  return { g, s, c: s.calcine, k: s.calcine.mitre.crown };
}
const live = (g, f) => g.enemies.filter((e) => !e.dead && f(e)).length;
const run = (g, frames, t0 = 0, each = null) => { for (let i = 0; i < frames; i++) { g.player.hp = g.save.maxHp = 1e18; g.player.invulnerableUntil = 1e15; /* her bite at the Mitre's distance is region-scaled past any ordinary health */ g.update(1 / 30, IDLE, t0 + (i + 1) * 33); each?.(i); } };

test('the tables, the build and both workers: the new modules after mitre-render; every thing drawn; no Math.random, no model names; the Crown a floor of the Mitre', () => {
  const build = read('scripts/build.mjs'), sw = read('sw.js'), pg = read('proving-ground/sw.js');
  assert.ok(build.includes("'mitre-render','crown-finale','crown-finale-run','crown-finale-render'"));
  for (const m of MODULES) { assert.ok(new RegExp(`"\\./src/${m}\\.js\\?v=\\d+"`).test(sw), m); assert.ok(new RegExp(`"\\.\\./src/${m}\\.js\\?v=\\d+"`).test(pg), m);
    const src = read(`src/${m}.ts`); assert.ok(!/Math\.random\s*\(/.test(src), m); assert.ok(!/claude|opus|sonnet|haiku|gpt/i.test(src), m); }
  assert.ok(sw.indexOf('mitre-render.js') < sw.indexOf('crown-finale.js'));
  for (const k of CROWN_KINDS) assert.ok(CROWN_DRAWN.has(k), k);
  assert.equal(MITRE.floors.at(-1), 'crown'); assert.equal(MITRE.points.crown, CROWN.points); assert.equal(MITRE.text.floor.crown, CROWN.text.floor);
  assert.equal(CROWN.points.gates.length, 4); assert.equal(CROWN.points.distributors.length * CROWN.distributors.cap, 2, 'two Breakers at most'); assert.equal(CROWN.hookwings.cap, 2);
  assert.ok(CROWN.phases.two > CROWN.phases.three && CROWN.unfired.taken > 1 && CROWN.unfired.speed > 1);
  assert.equal(crownPhaseFor(1), 1); assert.equal(crownPhaseFor(.6), 2); assert.equal(crownPhaseFor(.2), 3); assert.equal(crownPhaseFor(.9, 3), 3, 'never back');
});

test('generation: every earlier floor and every section of the capital byte-identical; the Crown walled, its open floor all reached, its Lens on a plinth', () => {
  const PIN = { 'CAL-0:foot': 'a12663a18bc4349d', 'CAL-0:court': 'eeffec334f01bef0', 'CAL-0:hall': '45a6cb33812d8537', 'CAL-0:span': '53b43384f0feadaf', 'CAL-0:stair': '562772e53f762afc',
    'CAL-5:foot': '160c1d55a227b31a', 'CAL-5:court': 'e4d2b14392c2ba85', 'CAL-5:hall': 'd477a199134523f7', 'CAL-5:span': 'c3624a4d1e3d06bd', 'CAL-5:stair': '549de129018d11bc' }; // as phase 4a laid them
  for (const [key, pin] of Object.entries(PIN)) { const [seed, floor] = key.split(':'), map = sectionTerrain(seed, 0, 0, 1, walkerTerrainSteps(Object.assign(freshSave(), { seed }), 0, 0)), M = applyMitre(map, seed, 0, 0, { layout: 1, floor });
    assert.equal(createHash('sha1').update(JSON.stringify(map.tiles) + JSON.stringify(M)).digest('hex').slice(0, 16), pin, key); }
  const CAP = { 'CAL-0': '183378fdbae8d208', 'CAL-4': 'a2c643b5330b4de0', 'CAL-7': '20467c0b2da66011' }; // the capital, as before phase 4a
  for (const seed of Object.keys(CAP)) { const s = atBridge(seed), pts = capitalFootprint(seed), h = createHash('sha1'); for (const p of pts) h.update(JSON.stringify(sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)).tiles)); assert.equal(h.digest('hex').slice(0, 16), CAP[seed], seed);
    Object.assign(s.calcine.mitre, { entered: true, floor: 'crown', stair: true, generals: { glazier: true, concord: true, ligature: false } }); ensureCalcine(s); assert.equal(s.calcine.mitre.floor, 'crown');
    for (const p of pts) if (!isMitreSection(seed, p.rx, p.ry)) assert.equal(JSON.stringify(sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)).tiles), JSON.stringify(sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(atBridge(seed), p.rx, p.ry)).tiles), `${seed} ${p.rx},${p.ry}`); }
  const map = sectionTerrain('CAL-0', 0, 0, 1, walkerTerrainSteps(Object.assign(freshSave(), { seed: 'CAL-0' }), 0, 0)), M = applyMitre(map, 'CAL-0', 0, 0, { layout: 1, floor: 'crown' }), P = CROWN.points;
  assert.ok(M.crown && M.crown.gates.length === 4); assert.ok(map.tiles[idx(P.lens.x, P.lens.y)].blocked, 'the Lens on its plinth');
  const kind = map.tiles.map((t) => t.kind), go = mitreReach(kind, idx(P.arrive.door.x, P.arrive.door.y));
  for (let i = 0; i < 1024; i++) if (!map.tiles[i].blocked) { assert.equal(go[i], 1); assert.ok(Math.hypot(i % W - 16, Math.floor(i / W) - 16) <= CROWN.ground.r, 'inside the parapet'); }
  assert.ok(kind.filter((k) => k === 'sinewVein').length > 40, 'a rose inlaid in red');
  for (const p of [P.queen, P.amos, P.book, P.dorcas, P.down, P.throne, ...P.gates, ...P.distributors, ...P.hooks, ...P.stills]) assert.equal(go[idx(p.x, p.y)], 1, `${p.x},${p.y}`);
});

test('ensureCrown: nothing before the Crown Stair; every step needs the one before; junk normalised, unknown fields kept; a fresh save unchanged (no havens)', () => {
  const s = atBridge('CAL-3'), m = s.calcine.mitre; assert.equal(m.crown.felled, false); assert.equal(m.crown.phase, 1);
  Object.assign(m.crown, { felled: true, amos: true, book: true, gone: true, ending: true, phase: 9, broken: ['mitre:crown:gate:1', 'nope', 'mitre:crown:gate:1'], mine: 3 });
  let k = migrateSave(JSON.parse(JSON.stringify(s))).calcine.mitre.crown; assert.equal(k.felled, false, 'not before the stair'); assert.equal(k.ending, false); assert.equal(k.mine, 3); assert.deepEqual(k.broken, []);
  Object.assign(m, { entered: true, stair: true, floor: 'crown', generals: { glazier: true, concord: true, ligature: false } }); m.crown.book = 'yes';
  k = migrateSave(JSON.parse(JSON.stringify(s))).calcine.mitre.crown; assert.equal(k.felled, true); assert.equal(k.phase, 3); assert.equal(k.amos, true); assert.equal(k.book, false); assert.equal(k.gone, false); assert.equal(k.ending, false); assert.deepEqual(k.broken, ['mitre:crown:gate:1']);
  m.stair = false; const m2 = migrateSave(JSON.parse(JSON.stringify(s))).calcine.mitre; assert.notEqual(m2.floor, 'crown', 'no standing on the Crown before its stair'); assert.ok(!m2.reached.includes('crown'));
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort());
  const f = freshSave(); ensureHometowns(f); assert.ok(!('havens' in f.hometowns), 'havens only once one is granted');
});

test('the door and the fight: the Queen on the rose (her own, not the world beast), four gates taking turns; the second phase brings two distributors and Hookwings; the third makes her Unfired and enrages the Breakers', () => {
  const st = crown('CAL-0', true); assert.deepEqual(obj(st.g, MITRE_IDS.door).actions, ['enter', 'look']); assert.equal(act(st.g, MITRE_IDS.door, 'look').message, MITRE.text.door);
  const r = act(st.g, MITRE_IDS.door, 'enter'), { g, s, k } = st; assert.ok(r.ok); assert.equal(g.map.mitre.floor, 'crown'); assert.match(r.message, /opened from above/); assert.match(r.message, /letting the heat out/);
  assert.deepEqual(g.player, { ...g.player, x: CROWN.points.arrive.door.x, y: CROWN.points.arrive.door.y });
  const q = foeOf(g, CROWN_IDS.queen); assert.ok(q && q.kind === 'machineQueen' && q.crownQueen && !q.worldBeast && q.boss); assert.equal(k.met, true); assert.equal(k.phase, 1);
  assert.equal(CROWN_GATE_IDS.filter((id) => foeOf(g, id)).length, 4); assert.equal(CROWN_DIST_IDS.filter((id) => foeOf(g, id)).length, 0, 'no distributor before the second phase');
  assert.deepEqual(mitreTarget(s), { ...mitreTarget(s), x: CROWN.points.queen.x, y: CROWN.points.queen.y }); assert.match(calcineLeads(s, { rx: g.rx, ry: g.ry }).at(-1).detail, /Unfired/);
  // one gate up at a time, and their children bounded
  let up = 0; run(g, 900, 0, () => { const n = CROWN_GATE_IDS.filter((id) => { const e = foeOf(g, id); return e && !e.dead && e.crownSpawn && e.crownSpawn.phase !== 'rest'; }).length; up = Math.max(up, n); assert.ok(n <= 1, 'one gate open at a time'); assert.ok(live(g, (e) => CROWN_GATE_IDS.includes(e.crownSpawnOf)) <= CROWN.gates.thralls); });
  assert.equal(up, 1, 'the gates do open'); assert.ok(CROWN_GATE_IDS.every((id) => foeOf(g, id).crownSpawn), 'every gate awake, wherever you stand'); assert.ok(live(g, (e) => CROWN_GATE_IDS.includes(e.crownSpawnOf)) > 0, 'and spew');
  const Q = foeOf(g, CROWN_IDS.queen); Q.hp = Math.round(Q.maxHp * .6); crownTick(g, 1 / 30); assert.equal(k.phase, 2); assert.equal(g.message, CROWN.text.two); assert.equal(CROWN_DIST_IDS.filter((id) => foeOf(g, id)).length, 2);
  for (const id of CROWN_DIST_IDS) assert.equal(foeOf(g, id).crownCap, CROWN.distributors.cap);
  let hooks = 0, breakers = 0; run(g, 1800, 40000, () => { Q.hp = Math.max(Q.hp, Math.round(Q.maxHp * .5)); hooks = Math.max(hooks, live(g, (e) => e.crownHook)); breakers = Math.max(breakers, live(g, (e) => e.kind === 'breaker'));
    assert.ok(live(g, (e) => e.crownHook) <= CROWN.hookwings.cap); assert.ok(live(g, (e) => CROWN_GATE_IDS.includes(e.crownSpawnOf)) <= CROWN.gates.thralls); assert.ok(live(g, (e) => e.kind === 'breaker') <= 2); assert.ok(live(g, (e) => e.kind === 'hookwing' && e.hookHolding) <= 1); assert.ok(live(g, () => true) <= CROWN_SPAWNER.worldCap + 1); });
  assert.ok(g.map.mitre?.floor === 'crown', 'still on the Crown'); assert.equal(hooks, 2, 'Hookwings come in off the cloud'); assert.ok(breakers >= 1, 'the distributors make Breakers');
  Q.hp = Math.round(Q.maxHp * .25); crownTick(g, 1 / 30); assert.equal(k.phase, 3); assert.equal(Q.queenUnfired, CROWN.unfired.taken); assert.equal(Q.speedMultiplier, CROWN.unfired.speed);
  assert.equal(queenEtchScale(Q, 0), CROWN.unfired.taken, 'every blow goes deeper'); for (const b of g.enemies.filter((e) => e.kind === 'breaker' && !e.dead)) assert.equal(b.breakerRage, true, 'the Breakers enrage');
  crownTick(g, 1 / 30); assert.equal(Q.speedMultiplier, CROWN.unfired.speed, 'Unfired once');
});

test('exact resume: her health and phase, broken gates and distributors, the children and Hookwings up to their caps; no move or hold resumes; a broken gate never comes back', () => {
  const { g, s, k } = crown('CAL-6'); const Q = foeOf(g, CROWN_IDS.queen); Q.hp = Math.round(Q.maxHp * .55); crownTick(g, 1 / 30); assert.equal(k.phase, 2);
  fell(g, foeOf(g, CROWN_GATE_IDS[2])); fell(g, foeOf(g, CROWN_DIST_IDS[0])); assert.deepEqual(k.broken.sort(), [CROWN_GATE_IDS[2], CROWN_DIST_IDS[0]].sort());
  run(g, 900, 0, () => { Q.hp = Math.max(Q.hp, Math.round(Q.maxHp * .5)); }); const hp = Q.hp, hooks = live(g, (e) => e.crownHook), kids = live(g, (e) => !!e.crownSpawnOf); assert.ok(hooks > 0);
  Q.pack.attack = 'queenClaw';
  act(g, MITRE_IDS.down, 'descend'); assert.equal(g.map.mitre.floor, 'stair'); assert.deepEqual(g.player, { ...g.player, x: MITRE.points.stair.arrive.door.x, y: MITRE.points.stair.arrive.door.y }); act(g, MITRE_IDS.door, 'enter');
  let R = foeOf(g, CROWN_IDS.queen); assert.equal(R.hp, hp); assert.equal(R.pack.attack, null, 'no move resumes mid-way'); assert.ok(!foeOf(g, CROWN_GATE_IDS[2]) && !foeOf(g, CROWN_DIST_IDS[0]), 'broken stay broken'); assert.ok(foeOf(g, CROWN_DIST_IDS[1]));
  assert.equal(live(g, (e) => e.crownHook), hooks); assert.equal(live(g, (e) => !!e.crownSpawnOf), kids);
  g.snapshotArea(); const s2 = migrateSave(JSON.parse(JSON.stringify(s))), g2 = new Game(s2, 0), h = homeworldCentre('CAL-6'); goTo(g2, h.rx, h.ry);
  assert.equal(g2.map.mitre.floor, 'crown'); R = foeOf(g2, CROWN_IDS.queen); assert.equal(R.hp, hp); assert.equal(s2.calcine.mitre.crown.phase, 2); assert.ok(!foeOf(g2, CROWN_GATE_IDS[2]));
  assert.ok(live(g2, (e) => e.crownHook) <= CROWN.hookwings.cap); assert.ok(g2.enemies.every((e) => !e.hookHolding && !e.pack?.attack), 'nothing held, nothing mid-way'); assert.ok(!(g2.player.heldUntil > 0) || g2.player.heldBy == null);
});

test('her fall: the gates close, the jewels sink, her makers\' children and the Hookwings go; she is never laid again; the Journal\'s line; she goes on roaming as before', () => {
  const { g, s, k } = crown('CAL-0'); const Q = foeOf(g, CROWN_IDS.queen); Q.hp = Math.round(Q.maxHp * .5); crownTick(g, 1 / 30); run(g, 600, 0, () => { Q.hp = Math.max(Q.hp, Math.round(Q.maxHp * .5)); });
  const beasts = JSON.stringify(s.worldBeasts || {}), began = s.calcine.by;
  fell(g, Q); assert.equal(k.felled, true); assert.equal(live(g, (e) => true), 0, 'nothing left fighting'); assert.equal(s.narrative.journal.find((j) => j.recordId === 'calcine:crown-fall').text, `${CROWN.text.record.fall}: ${CROWN.text.fall} ${CROWN.text.after}`); assert.ok(g.questNotices.some((n) => n.detail === CROWN.text.fall));
  assert.equal(obj(g, CROWN_IDS.throne).state, 'empty'); assert.equal(obj(g, CROWN_IDS.lens).state, 'dark'); assert.ok(obj(g, CROWN_IDS.amos) && obj(g, CROWN_IDS.book) && obj(g, CROWN_IDS.still(0)) && !obj(g, CROWN_IDS.dorcas));
  const texts = s.narrative.journal.map((j) => j.text); assert.equal(texts.filter((t) => t === CROWN.text.gathered).length, 1, 'She gathered again, somewhere.');
  assert.equal(JSON.stringify(s.worldBeasts || {}), beasts, 'the roaming Queen\'s record untouched'); assert.equal(s.calcine.by, began);
  act(g, MITRE_IDS.down, 'descend'); act(g, MITRE_IDS.door, 'enter'); assert.ok(!g.enemies.some((e) => e.id.startsWith('mitre:')), 'never laid again'); assert.equal(obj(g, CROWN_IDS.lens).state, 'dark');
  assert.ok(sinterFreed(s)); assert.deepEqual(s.hometowns.havens.map((t) => `${t.rx},${t.ry}`), [(({ rx, ry }) => `${rx},${ry}`)(childSection(s.seed, s.calcine.bearing, s.calcine.saggars))]);
  // the roaming Queen: her fight is as it was (a scripted trace pinned from phase 4a), her Echo too
  const h = createHash('sha1'); let moves = 0;
  for (const seed of [1, 2]) { const player = { x: 16, y: 20, hp: 1e9, maxHp: 1e9, dodgeUntil: 0 };
    const w: any = { dt: 1 / 30, now: 1000, player, enemies: [], map: { objects: [] }, open: () => true, tileOpen: () => true, los: () => true, move(e, dx, dy) { e.x += dx; e.y += dy; return true; }, detour() {}, push() { return true; }, hurt(e, n) { h.update(`hurt:${e.id}:${n}`); return true; }, say(t) { h.update(t); }, shake() {}, regionScale: (c) => c, held: () => false, release() {} };
    const r = createCombatant('machineQueen', 16, 12, false, []); r.id = `wb:${seed}`; r.worldBeast = 'machineQueen'; r.aggro = true; w.enemies.push(r);
    for (let i = 0; i < 1500; i++) { w.now = 1000 + i * 33; player.x = 16 + Math.sin(i / 40) * 4; player.y = 20 + Math.cos(i / 55) * 3; updatePackMonster(r, w); if (r.pack?.attack) moves++; h.update(`${i}:${r.x.toFixed(4)},${r.y.toFixed(4)}:${r.pack?.attack}:${r.queenPose}:${r.queenHide}`); }
    queenEtch(r, 5000); h.update(String(queenEtchScale(r, 5001))); h.update(String(queenEtchScale({}, 0))); }
  assert.ok(moves > 100); assert.equal(h.digest('hex').slice(0, 16), 'cc4c5c63d5c1ec99');
});

test('Amos, the book, Dorcas going up, the ending: each in order, each once; the Journal and the Tome keep the chain as a book; Wick\'s word once; the compass follows', () => {
  const { g, s, k, c } = crown('CAL-2'); fell(g, foeOf(g, CROWN_IDS.queen));
  assert.equal(act(g, CROWN_IDS.book, 'write').message, CROWN.text.book, 'nothing to write before you have met him'); assert.equal(k.book, false);
  assert.deepEqual(mitreTarget(s), { ...mitreTarget(s), x: CROWN.points.amos.x, y: CROWN.points.amos.y });
  assert.equal(act(g, CROWN_IDS.amos, 'talk').message, CROWN.text.amos); assert.equal(act(g, CROWN_IDS.amos, 'talk').message, CROWN.text.amosAgain); assert.deepEqual(obj(g, CROWN_IDS.book).actions, ['write', 'look']);
  assert.equal(act(g, CROWN_IDS.book, 'write').message, `${CROWN.text.book} ${CROWN.text.write}`); assert.equal(act(g, CROWN_IDS.book, 'write').message, CROWN.text.bookAgain); assert.equal(k.book, true);
  assert.match(calcineLeads(s, { rx: g.rx, ry: g.ry }).at(-1).detail, /Saggars/); assert.equal(sinterTarget(s, { rx: c.sluice.rx, ry: c.sluice.ry }).rx, c.sluice.rx, 'out, toward the Saggars');
  assert.equal(crownTomeBook(s), null, 'no book in the Tome before the end');
  const r = enterSaggars(g); assert.ok(r.ok); assert.equal(k.gone, true); assert.ok(!obj(g, 'calcine:dorcas'), 'Dorcas has gone up'); assert.equal(obj(g, CROWN_IDS.wheel).kind, 'crownWheel'); assert.equal(calcineAct(g, obj(g, CROWN_IDS.wheel), 'look').message, CROWN.text.wheel);
  const talk = () => calcineAct(g, obj(g, 'calcine:saggars-wick'), 'talk').message; const said = [talk(), talk(), talk()]; assert.equal(said.filter((t) => t === CROWN.text.wickGone).length, 1);
  const h = homeworldCentre('CAL-2'); s.calcine.mitre.floor = 'crown'; goTo(g, h.rx, h.ry); assert.equal(g.map.mitre.floor, 'crown'); assert.ok(obj(g, CROWN_IDS.dorcas), 'beside him');
  const end = act(g, CROWN_IDS.dorcas, 'talk'); assert.equal(end.message, `${CROWN.text.dorcas} ${CROWN.text.ending}`); assert.equal(k.ending, true); assert.equal(act(g, CROWN_IDS.dorcas, 'talk').message, CROWN.text.amosSat);
  const ids = s.narrative.journal.map((j) => j.recordId); for (const id of ['meet', 'fall', 'gathered', 'amos', 'book', 'gone', 'ending']) assert.equal(ids.filter((q) => q === `calcine:crown-${id}`).length, 1, id);
  assert.equal(s.narrative.journal.find((j) => j.recordId === 'calcine:crown-ending').text, 'She did not bring him home. She sat with him, and the heat stayed in.');
  const book = crownTomeBook(s); assert.equal(book.title, 'The White Mitre'); assert.equal(book.ending, CROWN.text.ending); assert.ok(book.lines.length > 10 && book.lines.includes(CROWN.text.gathered)); assert.ok(book.lines.length <= 80);
});

test('Sinter after her fall: no patrols, posts, kestrels or bells; the masks fallen; a Wayglass in the Glaze Market that lights and can be made home; before her fall, as it was', () => {
  const pre = crown('CAL-0'), cs = childSection(pre.s.seed, pre.c.bearing, pre.c.saggars); goTo(pre.g, cs.rx, cs.ry); assert.equal(pre.g.map.sinter?.district, 'market');
  assert.ok(pre.g.enemies.some((e) => /^sinter:patrol:/.test(e.id)), 'the watch, before'); assert.ok(!pre.g.map.objects.some((o) => o.id === CROWN_IDS.wayglass));
  const { g, s, c } = crown('CAL-0'); fell(g, foeOf(g, CROWN_IDS.queen)); goTo(g, cs.rx, cs.ry);
  assert.ok(!g.enemies.some((e) => typeof e.id === 'string' && e.id.startsWith('sinter:')), 'no watch'); assert.equal(s.calcine.mitre.crown.told.city, true);
  assert.equal(s.narrative.journal.filter((j) => j.recordId === 'calcine:crown-city').length, 1);
  const glass = obj(g, CROWN_IDS.wayglass); assert.ok(glass && glass.kind === 'checkpoint'); const key = `${g.rx},${g.ry}`; assert.ok(homeCandidate(s, key));
  Object.assign(g.player, { x: glass.x, y: glass.y + 1 }); assert.equal(g.makeHome(key).ok, false, 'light it first');
  g.interact('activate', glass.id); assert.ok(s.checkpoints[key], 'lit as any Wayglass'); const r = g.makeHome(key); assert.ok(r.ok, r.message); assert.equal(homeName(s), 'Sinter');
  goTo(g, c.sinter.gallery.rx, c.sinter.gallery.ry); assert.equal(obj(g, 'sinter:gallery').state, 'fallen'); assert.ok(!g.enemies.some((e) => e.sinterWatch), 'no kestrels');
  s.calcine.sinter.alarm = {}; for (let i = 0; i < 40; i++) calcineTick(g, .25, i * 250); assert.deepEqual(s.calcine.sinter.alarm, {}, 'no bell rings');
  goTo(g, cs.rx, cs.ry); assert.equal(g.map.objects.filter((o) => o.kind === 'checkpoint').length, 1, 'one Wayglass, kept');
});

test('the lift is also a rest; the drawings: the Crown\'s ground and every thing in every state, no throw, the cloud opening after her fall', () => {
  const { g, c } = crown('CAL-4'); assert.equal(c.allies, true); act(g, MITRE_IDS.down, 'descend'); const L = obj(g, MITRE_IDS.lift); assert.deepEqual(L.actions, ['ride', 'rest']);
  g.player.hp = 1; g.player.stamina = 0; const r = act(g, MITRE_IDS.lift, 'rest'); assert.ok(r.ok); assert.equal(r.message, MITRE.text.liftRest); assert.ok(g.player.hp >= Math.round(g.save.maxHp * 0.5)); assert.equal(g.map.mitre.floor, 'stair', 'resting moves nowhere');
  const calls = [], grad = { addColorStop() {} }, st = {}; const ctx: any = new Proxy({}, { get: (_, k) => k in st ? st[k] : String(k).startsWith('create') ? () => grad : (...a) => { calls.push(`${String(k)}`); }, set: (_, k, v) => { st[k] = v; if (k === 'fillStyle') calls.push(`fill:${v}`); return true; } });
  const map = sectionTerrain('CAL-0', 0, 0, 1, walkerTerrainSteps(Object.assign(freshSave(), { seed: 'CAL-0' }), 0, 0)), M = applyMitre(map, 'CAL-0', 0, 0, { layout: 1, floor: 'crown' });
  drawCrownGround(ctx, M, 24, 1000, false, false); const shut = calls.length; calls.length = 0; drawCrownGround(ctx, M, 24, 1000, true, true); assert.ok(calls.length > shut, 'the world below shows'); drawCrownGround(ctx, { floor: 'foot' }, 24, 0);
  for (const kind of CROWN_DRAWN) for (const state of ['still', 'held', 'empty', 'live', 'dark', 'tending', 'sat', 'open', 'written']) drawCrownObject(ctx, { kind, x: 3, y: 3, state }, 24, 1000, false);
  assert.ok(calls.length > 100);
});

test('determinism: the same scripted fight twice gives the same floor, frame for frame (nothing here uses Math.random)', () => {
  const trace = () => { const { g } = crown('CAL-8'); const Q = foeOf(g, CROWN_IDS.queen), h = createHash('sha1');
    run(g, 600, 0, (i) => { if (i === 200) Q.hp = Math.round(Q.maxHp * .5); h.update(g.enemies.map((e) => `${e.id}:${e.dead ? 'x' : ''}:${(+e.x).toFixed(3)},${(+e.y).toFixed(3)}:${e.pack?.attack || ''}`).join('|')); }); return h.digest('hex'); };
  assert.equal(trace(), trace());
});
