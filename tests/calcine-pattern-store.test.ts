// The Calcine's outer quests, slice 3 (Machine Homeworld phase 2; docs/machine-homeworld-story.md Quest 3): the Pattern Store. Offered
// at the Saggars once the Slip Pits are done; a walled store of plaster moulds pinned on unseen reach ground within 12 sections of the
// Calcine's centre, laid only on its own section; the Mould-Keeper, who presses wet-clay copies of the Wayfarer (at most 3, gone at a
// blow); the warden's mould, taken once it falls and carried to Dorcas, who fires the Likeness (recorded, changing nothing yet); the
// seam: an empty mould in the Wayfarer's shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, sectionTerrain, walkerTerrainSteps } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { MONSTER_PACK, ATTACK_MODULES, freshPackState, updatePackMonster } from '../src/monster-pack.ts';
import { homeworldCentre, homeworldDistance, homeworldZone, wallSides, HOMEWORLD_BLOCKED, HOMEWORLD_ATLAS } from '../src/machine-homeworld.ts';
import { HOMEWORLD_PAINT, STANDARD, CLOSE, drawHomeworldPlant, homeworldSolidVerts } from '../src/machine-homeworld-render.ts';
import { CALCINE, ensureCalcine, beginCalcine, advanceTithe, offerSlipPits, advanceSlip, choosePatternStore, offerPatternStore, advanceMould, calcineTarget, calcineLead, calcineKey } from '../src/calcine.ts';
import { PATTERN_STORE, PATTERN_STORE_LAYOUT, STORE_IDS, patternStoreStep } from '../src/calcine-store.ts';
import { calcineAct } from '../src/calcine-run.ts';
import { SIGNAL_PYLONS } from '../src/calcine-pylons.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { drawMouldKeeper, drawClayCopy, drawCalcineObject } from '../src/calcine-render.ts';
import { OUTDOOR } from '../src/close-view-outdoor.ts';

const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SEEDS = Array.from({ length: 40 }, (_, i) => `CAL-${i}`);
const doneSlip = (s) => { beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); offerSlipPits(s, 'dorcas'); advanceSlip(s, 'done'); return s; };
const game = (seed) => { const s = freshSave(); s.seed = seed; const g = new Game(s, 0); return { g, s }; };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; }; // a crossing: the section left is kept first
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const talk = (g, who) => calcineAct(g, obj(g, who === 'dorcas' ? 'calcine:dorcas' : 'calcine:saggars-wick'), 'talk').message;
const offered = (seed, who = 'wick') => { const { g, s } = game(seed); doneSlip(s); s.calcine.quests.slip.told = true; goTo(g, s.calcine.saggars.rx, s.calcine.saggars.ry); talk(g, who); return { g, s }; };
const atStore = (seed) => { const { g, s } = offered(seed); goTo(g, s.calcine.store.rx, s.calcine.store.ry); return { g, s }; };
const keeper = (g) => g.enemies.find((e) => e.id === STORE_IDS.keeper && !e.dead);
const open = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const walk = (m, from, back = false) => { const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W, a = m.tiles[i];
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx >= W || ny >= W || go[j]) continue; const b = m.tiles[j]; if (!open(b)) continue;
      const up = back ? (a.elev || 0) - (b.elev || 0) : (b.elev || 0) - (a.elev || 0); if (up > 1) continue; go[j] = 1; q.push(j); } }
  return go; };
const lanes = (m) => Object.entries(m.exits || {}).filter(([, k]) => Number.isInteger(k)).map(([side, k]) => side === 'north' ? { x: k, y: 0 } : side === 'south' ? { x: k, y: 31 } : side === 'west' ? { x: 0, y: k } : { x: 31, y: k });

test('ensureCalcine: the Pattern Store stays unoffered until the Tithe Road is done (any order, Tim 2026-12-11); junk normalised, unknown fields kept; done records the Likeness', () => {
  const s = freshSave(); assert.equal(s.calcine.quests.mould.status, 'none'); assert.equal(s.calcine.store, null); assert.equal(s.calcine.likeness, false);
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort());
  const early = freshSave(); early.seed = 'CAL-2'; beginCalcine(early, 'wander');
  early.calcine.store = { rx: 1, ry: 2 }; early.calcine.quests.mould = { status: 'open', mine: 1 }; ensureCalcine(early);
  assert.equal(early.calcine.quests.mould.status, 'none', 'not before the Tithe Road is done'); assert.equal(early.calcine.store, null); assert.equal(early.calcine.quests.mould.mine, 1);
  assert.equal(offerPatternStore(early, 'dorcas'), false);
  const junk = doneSlip(Object.assign(freshSave(), { seed: 'CAL-2' })); junk.calcine.store = { rx: 4, ry: 5 }; junk.calcine.quests.mould = { status: 'odd', step: 'x', by: 3, seam: 'y' }; junk.calcine.likeness = 'yes';
  const c = ensureCalcine(junk); assert.equal(c.quests.mould.status, 'open'); assert.equal(c.quests.mould.step, 'store'); assert.equal(c.quests.mould.by, 'dorcas'); assert.equal(c.quests.mould.seam, false);
  assert.equal(c.storeLayout, PATTERN_STORE.layout); assert.equal(c.likeness, false);
  const done = JSON.parse(JSON.stringify(junk)); done.calcine.quests.mould.status = 'done'; const back = migrateSave(done).calcine;
  assert.equal(back.quests.mould.step, 'done'); assert.equal(back.likeness, true, 'done: the Likeness is Dorcas\'s gift');
});

test('the store\'s place: chosen when offered, within 12 sections of the centre on the reach, off the wall and every other place of the chain, on unseen ground; pinned once', () => {
  for (const seed of SEEDS) {
    const s = doneSlip(Object.assign(freshSave(), { seed })), c = s.calcine, C = homeworldCentre(seed);
    const p = choosePatternStore(seed, c.bearing); assert.deepEqual(choosePatternStore(seed, c.bearing), p, 'deterministic');
    const d = homeworldDistance(seed, p.rx + .5, p.ry + .5); assert.ok(d >= PATTERN_STORE.site.min && d <= PATTERN_STORE.site.max, `${seed} distance ${d}`);
    assert.ok(Math.max(Math.abs(p.rx - C.rx), Math.abs(p.ry - C.ry)) <= CALCINE.site.keep);
    assert.equal(homeworldZone(seed, p.rx, p.ry), 'reach'); assert.ok(!wallSides(seed, p.rx, p.ry));
    assert.ok(offerPatternStore(s, 'wick')); for (const q of [c.site, c.sluice, c.saggars, c.pits]) assert.notDeepEqual(c.store, q, `${seed} its own section`);
    const other = choosePatternStore(seed, c.bearing, { seen: (x, y) => x === p.rx && y === p.ry }); assert.notDeepEqual(other, p, 'unseen ground first');
    const pinned = JSON.stringify(c); assert.equal(offerPatternStore(s, 'dorcas'), false, 'once only'); assert.equal(JSON.stringify(c), pinned, 'never moved');
  }
});

test('the store\'s ground: a walled court of mould racks with a door north and south; every exit reaches the Keeper\'s floor, the warden\'s mould and the empty mould, and back', () => {
  const L = PATTERN_STORE_LAYOUT[1];
  for (const seed of SEEDS) {
    const s = doneSlip(Object.assign(freshSave(), { seed })); offerPatternStore(s, 'dorcas', { avoid: (x, y) => !!walkerTerrainSteps(s, x, y).landscape.hamlet }); const { rx, ry } = s.calcine.store;
    const m = sectionTerrain(seed, rx, ry, 1, walkerTerrainSteps(s, rx, ry)), S = m.patternStore; assert.ok(S, `${seed} laid`);
    let racks = 0; for (const t of m.tiles) { const inR = t.x >= L.region[0] && t.x <= L.region[1] && t.y >= L.region[0] && t.y <= L.region[1];
      if (inR) assert.ok(['porcelainPlate', 'porcelainCourt', 'sutureWall', 'mouldRack'].includes(t.kind), `${seed} ${t.kind}`); else assert.notEqual(t.kind, 'mouldRack'); if (t.kind === 'mouldRack') racks++; }
    assert.ok(racks > 50, `${seed} racks ${racks}`);
    for (const t of m.tiles) if (t.mhForm) { const r = (t.mhR || 0) + (t.mhLv || 0); assert.ok(t.mhCx + r < L.region[0] || t.mhCx - r > L.region[1] + 1 || t.mhCy + r < L.region[0] || t.mhCy - r > L.region[1] + 1, `${seed} no form reaches into the store`); }
    const from = walk(m, S.keeper), home = walk(m, S.keeper, true);
    for (const k of ['warden', 'empty']) assert.ok(from[idx(S[k].x, S[k].y)] && home[idx(S[k].x, S[k].y)], `${seed} ${k}`);
    for (const e of lanes(m)) assert.ok(from[idx(e.x, e.y)] && home[idx(e.x, e.y)], `${seed} exit ${e.x},${e.y}`);
    // the wall holds but for its two doors: shut them and the inside is cut off
    const shut = { ...m, tiles: m.tiles.map((t) => (t.y === L.wall || t.y === 31 - L.wall) && t.x >= L.doors[0] && t.x <= L.doors[1] ? { ...t, blocked: true } : t) };
    for (const e of lanes(m)) assert.equal(walk(shut, S.keeper)[idx(e.x, e.y)], 0, `${seed} only the doors lead in`);
    assert.equal(m.enemySpawns.filter((p) => p.x >= L.region[0] && p.x <= L.region[1] && p.y >= L.region[0] && p.y <= L.region[1]).length, 0);
    assert.equal(patternStoreStep(s, rx + 1, ry), null, 'only its own section is laid');
  }
  assert.ok(HOMEWORLD_BLOCKED.includes('mouldRack') && HOMEWORLD_PAINT.mouldRack && HOMEWORLD_ATLAS.mouldRack && STANDARD.plant.mouldRack && CLOSE.plant.mouldRack);
  assert.doesNotMatch('mouldRack', /sea|pit|hole|void|abyss|lava|magma|cinder|ember|water|pool|river|gate|sky|star/i);
  assert.ok(OUTDOOR.outcrops.some((r) => r.test.test('mouldRack')) && !OUTDOOR.outcrops.find((r) => r.test.test('mouldRack')).test.test('mouldRackX'), 'an exact rule, no prefix');
});

test('older ground is untouched: no section but the store\'s gains a step; the Slip Pits\' ground is as r1229 laid it (the clearing helpers shared, unchanged)', () => {
  const h = (m) => createHash('sha1').update(JSON.stringify(m.tiles)).digest('hex').slice(0, 12);
  for (const seed of ['CAL-1', 'CAL-7']) {
    const { g, s } = game(seed); doneSlip(s); const c = homeworldCentre(seed), list = [[0, 0], [3, -2], [c.rx + 8, c.ry], [c.rx - 7, c.ry + 3], [c.rx, c.ry + 9], [c.rx + 4, c.ry - 6], [s.calcine.pits.rx, s.calcine.pits.ry]];
    const before = list.map(([rx, ry]) => JSON.stringify(g.sectionTerrainSteps(rx, ry))), tiles = list.map(([rx, ry]) => h(sectionTerrain(seed, rx, ry, 1, g.sectionTerrainSteps(rx, ry))));
    offerPatternStore(s, 'dorcas'); const p = s.calcine.store;
    list.forEach(([rx, ry], i) => { if (rx === p.rx && ry === p.ry) return; assert.equal(JSON.stringify(g.sectionTerrainSteps(rx, ry)), before[i]); assert.equal(h(sectionTerrain(seed, rx, ry, 1, g.sectionTerrainSteps(rx, ry))), tiles[i]); });
    assert.ok(g.sectionTerrainSteps(p.rx, p.ry).patternStore && walkerTerrainSteps(s, p.rx, p.ry).patternStore);
  }
  // r1229/r1230's Slip Pits for four seeds (tiles, its record, objects and spawns), before the clearing moved into shared helpers
  const PITS = ['eea8f02e2ef3', 'fa65950a6de6', 'febd0725ffef', '49e00a7d9133'];
  ['CAL-1', 'CAL-2', 'CAL-5', 'CAL-9'].forEach((seed, i) => { const s = freshSave(); s.seed = seed; beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); offerSlipPits(s, 'dorcas'); const p = s.calcine.pits;
    const m = sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)); assert.equal(createHash('sha1').update(JSON.stringify([m.tiles, m.slipPits, m.objects, m.enemySpawns])).digest('hex').slice(0, 12), PITS[i], seed); });
  for (const f of ['calcine.ts', 'calcine-run.ts', 'calcine-render.ts', 'calcine-slip.ts', 'calcine-store.ts']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /Math\.random/, f);
});

test('the offer: after the Slip Pits, Dorcas speaks of Amos first, then either of them offers the Pattern Store; the compass leads out, then to the store', () => {
  const { g, s } = game('CAL-4'); doneSlip(s); goTo(g, s.calcine.saggars.rx, s.calcine.saggars.ry);
  assert.equal(talk(g, 'dorcas'), '"You\'ve a road into Sinter now. Amos worked the kilns in the old quarter, where the houses are. If they kept anything of him, it\'ll be there."');
  assert.equal(s.calcine.quests.mould.status, 'none');
  assert.equal(talk(g, 'dorcas'), PATTERN_STORE.text.offerDorcas); const c = s.calcine;
  assert.equal(c.quests.mould.status, 'open'); assert.equal(c.quests.mould.by, 'dorcas');
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:mould' && j.text.includes(PATTERN_STORE.text.begun)));
  assert.deepEqual(s.guidance.follow, { kind: 'quest', id: 'calcine:mould', name: PATTERN_STORE.names.quest }); // any order (Tim 2026-12-11): each outer quest its own compass choice
  assert.equal(calcineTarget(s, { rx: g.rx, ry: g.ry }).name, PATTERN_STORE.names.outlet);
  assert.equal(compassFollowTarget(s, s.guidance.follow, { here: { rx: c.sluice.rx, ry: c.sluice.ry } })?.rx, c.store.rx);
  assert.equal(calcineLead(s).title, PATTERN_STORE.names.quest); assert.match(calcineKey(s), /open:store/);
  assert.equal(talk(g, 'wick'), SIGNAL_PYLONS.text.offerWick, 'any order (Tim 2026-12-11): the Signal Pylons offered next'); talk(g, 'wick'); talk(g, 'wick'); /* slice 5: the Seconds and the Tollhouse */ s.guidance.follow = { kind: 'quest', id: 'calcine:mould' };
  assert.equal(talk(g, 'wick'), PATTERN_STORE.text.wickOpen); assert.equal(talk(g, 'dorcas'), PATTERN_STORE.text.dorcasOpen);
  const w = offered('CAL-4', 'wick'); assert.equal(w.s.calcine.quests.mould.by, 'wick'); assert.match(w.g.message, /store out on the reach/);
});

test('the Pattern Store through to the Likeness: the Keeper on its floor, the mould held till it falls, its copies gone with it; the mould to Dorcas; the seam', () => {
  const { g, s } = atStore('CAL-6'), m = s.calcine.quests.mould, c = s.calcine;
  assert.equal(m.step, 'keeper'); const e = keeper(g); assert.ok(e && e.kind === 'mouldKeeper' && e.calcineScaled);
  assert.deepEqual([e.x, e.y], [PATTERN_STORE_LAYOUT[1].keeper.x, PATTERN_STORE_LAYOUT[1].keeper.y]);
  assert.ok(MONSTER_PACK.mouldKeeper.prototypeOnly && MONSTER_PACK.mouldKeeper.noEcho && MONSTER_PACK.clayCopy.minion); assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy');
  const warden = obj(g, STORE_IDS.warden); assert.equal(calcineAct(g, warden, 'take').ok, false, 'not while it stands'); assert.equal(m.step, 'keeper');
  assert.equal(calcineAct(g, obj(g, STORE_IDS.empty), 'look').message, PATTERN_STORE.text.empty); assert.equal(m.seam, true);
  calcineAct(g, obj(g, STORE_IDS.empty), 'look'); assert.equal(s.narrative.journal.filter((j) => j.recordId === 'calcine:empty-mould').length, 1);
  // exact resume mid-fight
  e.hp = Math.round(e.maxHp * .4); const hp = e.hp, { rx, ry } = c.store; goTo(g, rx + 1, ry); goTo(g, rx, ry); assert.equal(keeper(g).hp, hp);
  // a copy standing when it falls goes with it
  const copy = createCombatant('clayCopy', 14, 15, false, []); Object.assign(copy, { id: 'calcine:mould-keeper:brood:1:0', clayCopyOf: STORE_IDS.keeper, hp: 1, maxHp: 1 }); g.enemies.push(copy);
  const k = keeper(g); k.hp = 0; k.dead = true; g.defeatEnemy(k);
  assert.equal(m.step, 'take'); assert.ok(!g.enemies.some((q) => q.clayCopyOf)); assert.equal(obj(g, STORE_IDS.warden).state, 'free');
  goTo(g, rx + 1, ry); goTo(g, rx, ry); assert.equal(keeper(g), undefined, 'it stays down');
  assert.equal(calcineAct(g, obj(g, STORE_IDS.warden), 'take').message, PATTERN_STORE.text.taken); assert.equal(m.step, 'home');
  assert.equal(calcineAct(g, obj(g, STORE_IDS.warden), 'take').ok, false);
  assert.equal(calcineTarget(s, { rx, ry }).rx, c.sluice.rx, 'the compass: back in by the sluice');
  goTo(g, c.saggars.rx, c.saggars.ry); assert.equal(calcineTarget(s, { rx: g.rx, ry: g.ry }).name, PATTERN_STORE.names.dorcas);
  assert.equal(talk(g, 'wick'), PATTERN_STORE.text.wickHome); assert.equal(m.status, 'open');
  assert.equal(talk(g, 'dorcas'), PATTERN_STORE.text.home); assert.equal(m.status, 'done'); assert.equal(c.likeness, true);
  assert.ok(g.questNotices.some((n) => n.title === 'QUEST COMPLETE')); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:likeness'));
  assert.equal(calcineLead(s).title, 'The Saggars'); assert.equal(advanceMould(s, 'home'), false, 'never back');
  goTo(g, rx, ry); assert.equal(obj(g, STORE_IDS.warden).state, 'taken');
});

test('the Mould-Keeper\'s copies: pressed two at a time, never more than three standing, each with 1 health and a share of its damage; its moves telegraph', () => {
  const K = PATTERN_STORE.keeper, made = [];
  const w = { dt: .05, now: 0, area: 'overworld', player: { x: 13, y: 12, hp: 1e9 }, enemies: [], fx: [], open: () => true, tileOpen: () => true, projectileOpen: () => true, los: () => true, move: () => true, slow() {}, push() { return true; }, pull() {}, hurt() { return true; }, effects: () => w.fx, addEffect(f) { w.fx.push(f); },
    spawnMinion(owner, kind, x, y, i) { const c = createCombatant(kind, x, y, false, []); Object.assign(c, { id: `${owner.id}:brood:${made.length}:${i}`, summonedBy: owner.id }); made.push(c); w.enemies.push(c); return c; } };
  const e = createCombatant('mouldKeeper', 10, 12, true, []); Object.assign(e, { id: STORE_IDS.keeper, aggro: true, hp: 1e6, maxHp: 1e6, damage: 40 }); e.pack = freshPackState(); e.pack.gap = 0; e.packAttacks = ['pressCopies']; e.packBossAttacks = []; w.enemies = [e];
  let tele = null; for (let t = 0; t < 30; t += w.dt) { w.now += 50; updatePackMonster(e, w); if (e.pack.attack === 'pressCopies' && e.pack.tele) tele = e.pack.tele; }
  assert.equal(tele?.type, 'ring'); const alive = w.enemies.filter((q) => q.clayCopyOf === e.id && !q.dead);
  assert.equal(alive.length, K.copies, 'capped'); for (const q of alive) { assert.equal(q.hp, K.copyHp); assert.equal(q.damage, Math.round(40 * K.copyDamage)); assert.equal(q.kind, 'clayCopy'); }
  alive[0].dead = true; for (let t = 0; t < 12; t += w.dt) { w.now += 50; updatePackMonster(e, w); } assert.equal(w.enemies.filter((q) => q.clayCopyOf === e.id && !q.dead).length, K.copies, 'one more pressed to the cap');
  for (const id of MONSTER_PACK.mouldKeeper.attacks) assert.ok(ATTACK_MODULES[id]?.text, id);
});

test('the drawings: the Keeper, a copy, the moulds and the racks draw without error; the store\'s solids stay within the Close View\'s budget', () => {
  let calls = 0; const grad = { addColorStop() {} };
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : () => { calls++; }, set: (o, k, v) => { o[k] = v; return true; } });
  for (const state of ['idle', 'windup', 'attack']) for (const reduceMotion of [false, true]) { drawMouldKeeper(ctx, { k: 100, b: 100, u: 40, s: 32, t: 1.5, flip: -1, state, e: { reduceMotion } }); drawClayCopy(ctx, { k: 100, b: 100, u: 30, s: 32, t: 1.5, flip: 1, state, e: { reduceMotion } }); }
  for (const o of [{ kind: 'calcineMould', who: 'warden', state: 'held' }, { kind: 'calcineMould', who: 'warden', state: 'taken' }, { kind: 'calcineMould', who: 'empty', state: 'empty' }]) drawCalcineObject(ctx, { x: 3, y: 4, ...o }, 32, 1000, true);
  HOMEWORLD_PAINT.mouldRack(ctx, 32, () => .4); drawHomeworldPlant(ctx, { kind: 'mouldRack', detail: 7, mhPlant: true }, 3, 4, 32); assert.ok(calls > 50);
  const { g } = atStore('CAL-6'); assert.ok(homeworldSolidVerts(g.map) <= 60000, `Close View verts ${homeworldSolidVerts(g.map)}`);
});
