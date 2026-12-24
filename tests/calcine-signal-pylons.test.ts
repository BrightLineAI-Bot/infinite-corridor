// The Calcine's outer quests, slice 4 (Machine Homeworld phase 2; docs/machine-homeworld-story.md Quest 4): the Signal Pylons, and
// the outer quests offered in any order (Tim, 2026-12-11). Three lamp-pylons on unseen reach ground within 12 sections of the
// Calcine's centre, laid only on their own section, climbed rung by rung (a jump each) to crowns with lenses on them; the Linesman,
// who comes up onto the tall crown after the Wayfarer and fights only there; the lenses turned, the roofs recorded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave, normalizeCompassFollow } from '../src/types.ts';
import { Game, sectionTerrain, walkerTerrainSteps } from '../src/game.ts';
import { LETHAL_KINDS, LIFT_PER_LEVEL, fallDamage } from '../src/landscape.ts';
import { MONSTER_PACK, ATTACK_MODULES, updatePackMonster, tickPackEffects, addPackEffect } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { homeworldCentre, homeworldDistance, homeworldZone, wallSides, HOMEWORLD_WALKABLE, HOMEWORLD_ATLAS } from '../src/machine-homeworld.ts';
import { HOMEWORLD_PAINT } from '../src/machine-homeworld-render.ts';
import { CALCINE, ensureCalcine, beginCalcine, advanceTithe, offerSlipPits, advanceSlip, offerPatternStore, chooseSignalPylons, offerSignalPylons, advancePylons, calcineTarget, calcineLeads, calcineLead, calcineKey, openOuter, nearestOuter, CALCINE_FOLLOW, advanceSeconds, advanceToll } from '../src/calcine.ts';
import { SIGNAL_PYLONS, SIGNAL_PYLONS_LAYOUT, PYLON_IDS, PYLON_LENS_IDS, signalPylonsStep, pylonPlan } from '../src/calcine-pylons.ts';
import { PATTERN_STORE } from '../src/calcine-store.ts';
import { SLIP_PITS } from '../src/calcine-slip.ts';
import { THE_SECONDS } from '../src/calcine-seconds.ts';
import { TOLLHOUSE } from '../src/calcine-tollhouse.ts';
import { calcineAct, calcineTick } from '../src/calcine-run.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { drawLinesman, drawCalcineObject } from '../src/calcine-render.ts';
import { OUTDOOR, outdoorSurface } from '../src/close-view-outdoor.ts';

const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SEEDS = Array.from({ length: 40 }, (_, i) => `CAL-${i}`);
const doneTithe = (s) => { beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); return s; };
const game = (seed) => { const s = freshSave(); s.seed = seed; const g = new Game(s, 0); return { g, s }; };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const talk = (g, who) => calcineAct(g, obj(g, who === 'dorcas' ? 'calcine:dorcas' : 'calcine:saggars-wick'), 'talk').message;
const atSaggars = (seed) => { const { g, s } = game(seed); doneTithe(s); goTo(g, s.calcine.saggars.rx, s.calcine.saggars.ry); return { g, s }; };
const atYard = (seed) => { const { g, s } = game(seed); doneTithe(s); offerSignalPylons(s, 'wick'); goTo(g, s.calcine.pylons.rx, s.calcine.pylons.ry); return { g, s }; };
const linesman = (g) => g.enemies.find((e) => e.id === PYLON_IDS.linesman && !e.dead);
const stand = (g, p) => Object.assign(g.player, { x: p.x, y: p.y });
const open = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
// Reached by the real movement rules: a step a level up at most (a jump), and (down) a drop that never hurts (one level).
const walk = (m, from, back = false) => { const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W, a = m.tiles[i];
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx >= W || ny >= W || go[j]) continue; const b = m.tiles[j]; if (!open(b)) continue;
      const up = back ? (a.elev || 0) - (b.elev || 0) : (b.elev || 0) - (a.elev || 0); if (up > 1 || up < -1) continue; go[j] = 1; q.push(j); } }
  return go; };
const lanes = (m) => Object.entries(m.exits || {}).filter(([, k]) => Number.isInteger(k)).map(([side, k]) => side === 'north' ? { x: k, y: 0 } : side === 'south' ? { x: k, y: 31 } : side === 'west' ? { x: 0, y: k } : { x: 31, y: k });

test('ensureCalcine: the Signal Pylons stay unoffered until the Tithe Road is done; junk normalised, unknown fields kept; done records the roofs; the tall lens only past the Linesman', () => {
  const s = freshSave(); assert.equal(s.calcine.quests.pylons.status, 'none'); assert.equal(s.calcine.pylons, null); assert.equal(s.calcine.ways.roofs, false);
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort());
  const early = freshSave(); early.seed = 'CAL-2'; beginCalcine(early, 'wander'); early.calcine.pylons = { rx: 1, ry: 2 }; early.calcine.quests.pylons = { status: 'open', mine: 1 }; ensureCalcine(early);
  assert.equal(early.calcine.quests.pylons.status, 'none', 'not before the Tithe Road is done'); assert.equal(early.calcine.pylons, null); assert.equal(early.calcine.quests.pylons.mine, 1, 'unknown fields kept');
  assert.equal(offerSignalPylons(early, 'dorcas'), false);
  const junk = doneTithe(Object.assign(freshSave(), { seed: 'CAL-2' })); junk.calcine.pylons = { rx: 4, ry: 5 };
  junk.calcine.quests.pylons = { status: 'odd', step: 'x', by: 3, lenses: ['calcine:lens:0', 'nope', 'calcine:lens:0', 'calcine:lens:2'], linesman: 'up', told: 'y' };
  const c = ensureCalcine(junk), p = c.quests.pylons; assert.equal(p.status, 'open'); assert.equal(p.step, 'pylons'); assert.equal(p.by, 'dorcas'); assert.equal(p.told, false);
  assert.deepEqual(p.lenses, ['calcine:lens:0'], 'deduplicated, known ids only, and the tall lens dropped while the Linesman stands'); assert.equal(p.linesman, 'up'); assert.equal(c.pylonsLayout, SIGNAL_PYLONS.layout);
  const done = JSON.parse(JSON.stringify(junk)); done.calcine.quests.pylons.status = 'done'; const ms = migrateSave(done), back = ms.calcine;
  assert.equal(back.quests.pylons.step, 'done'); assert.deepEqual(back.quests.pylons.lenses, PYLON_LENS_IDS); assert.equal(back.quests.pylons.linesman, 'down'); assert.equal(back.ways.roofs, true, 'done: the way over the roofs');
  assert.equal(advancePylons(ms, 'climb'), false, 'a done quest never moves');
});

test('any order (Tim 2026-12-11): once the Tithe Road is done, Dorcas and Wick offer each outer quest not yet taken, one a talk; all three may be open at once; each has its own Lead and compass choice', () => {
  const { g, s } = atSaggars('CAL-4'), c = s.calcine;
  assert.equal(talk(g, 'wick'), SLIP_PITS.text.offerWick); assert.equal(c.quests.slip.by, 'wick');
  assert.equal(talk(g, 'dorcas'), PATTERN_STORE.text.offerDorcas, 'the Pattern Store without the Slip Pits done'); assert.equal(c.quests.slip.status, 'open');
  assert.equal(talk(g, 'dorcas'), SIGNAL_PYLONS.text.offerDorcas);
  assert.deepEqual(openOuter(s), ['slip', 'mould', 'pylons']); assert.deepEqual(s.guidance.follow, { kind: 'quest', id: 'calcine:pylons', name: SIGNAL_PYLONS.names.quest }, 'the compass takes up the one just offered');
  const all = [c.site, c.sluice, c.saggars, c.pits, c.store, c.pylons].map((p) => `${p.rx},${p.ry}`); assert.equal(new Set(all).size, 6, 'every place its own section');
  assert.equal(talk(g, 'wick'), THE_SECONDS.text.offerWick, 'slice 5: the Seconds and the Tollhouse offered next'); assert.equal(talk(g, 'dorcas'), TOLLHOUSE.text.offerDorcas); s.guidance.follow = { kind: 'quest', id: 'calcine:pylons' };
  assert.equal(talk(g, 'wick'), SIGNAL_PYLONS.text.wickOpen, 'then a word for the followed one'); assert.equal(talk(g, 'dorcas'), SIGNAL_PYLONS.text.dorcasOpen);
  const leads = calcineLeads(s, { rx: g.rx, ry: g.ry }); assert.deepEqual(leads.map((l) => l.follow.id), ['calcine:slip', 'calcine:mould', 'calcine:pylons', 'calcine:seconds', 'calcine:toll']);
  for (const l of leads) { assert.ok(l.detail.length > 20); assert.equal(l.at.rx, c.saggars.rx, 'from the Saggars every quest goes out by the sluice'); assert.ok(normalizeCompassFollow(l.follow), l.follow.id); }
  assert.equal(normalizeCompassFollow({ kind: 'quest', id: 'calcine:nope' }), null); assert.equal(calcineLead(s).follow.id, 'calcine:slip');
  // outside, each quest's own place; the chain's own choice follows the nearest open one
  const out = { rx: c.sluice.rx, ry: c.sluice.ry };
  assert.deepEqual([calcineTarget(s, out, 'calcine:slip').rx, calcineTarget(s, out, 'calcine:mould').rx, calcineTarget(s, out, 'calcine:pylons').rx], [c.pits.rx, c.store.rx, c.pylons.rx]);
  for (const q of ['slip', 'mould', 'pylons']) { const here = c[q === 'slip' ? 'pits' : q === 'mould' ? 'store' : 'pylons']; assert.equal(nearestOuter(s, here), q, `standing on its ground: ${q}`); const t = calcineTarget(s, here); assert.deepEqual([t.rx, t.ry], [here.rx, here.ry]); }
  assert.equal(compassFollowTarget(s, { kind: 'quest', id: 'calcine:pylons' }, { rx: out.rx, ry: out.ry }, 'overworld')?.rx, c.pylons.rx);
  const k = calcineKey(s); s.guidance.follow = { kind: 'quest', id: 'calcine:mould' }; assert.notEqual(calcineKey(s), k, 'the compass redraws when the followed quest changes');
  // a followed quest finished falls back to the chain's own choice
  advanceSlip(s, 'done'); assert.equal(calcineTarget(s, out, 'calcine:slip').rx, calcineTarget(s, out).rx);
  // with every outer quest done: the way back in to the Saggars, one Lead
  offerPatternStore(s, 'dorcas'); Object.assign(c.quests.mould, { status: 'done', step: 'done' }); advancePylons(s, 'done'); advanceSeconds(s, 'done'); advanceToll(s, 'done'); ensureCalcine(s);
  assert.deepEqual(calcineLeads(s).map((l) => l.title), ['The Saggars', 'Sinter']); assert.deepEqual(openOuter(s), []);
});

test('existing journeys keep their progress: an r1231 save mid-chain loads as it was, and is offered what it had not taken', () => {
  const { g, s } = atSaggars('CAL-6'), c = s.calcine; offerSlipPits(s, 'dorcas'); advanceSlip(s, 'done'); c.quests.slip.told = true; offerPatternStore(s, 'wick'); c.quests.mould.step = 'take';
  const before = JSON.stringify({ pits: c.pits, store: c.store, slip: c.quests.slip, mould: c.quests.mould, ways: c.ways });
  const m = migrateSave(JSON.parse(JSON.stringify(s))).calcine; assert.equal(JSON.stringify({ pits: m.pits, store: m.store, slip: m.quests.slip, mould: m.quests.mould, ways: m.ways }), before, 'every place and step as it was');
  assert.equal(m.quests.pylons.status, 'none', 'nothing new opened by loading');
  assert.equal(talk(g, 'wick'), SIGNAL_PYLONS.text.offerWick, 'the next talk offers what it had not taken'); assert.equal(c.quests.mould.step, 'take');
  // an r1230 save with the Slip Pits open is now offered the Pattern Store as well
  const { g: g2, s: s2 } = atSaggars('CAL-7'); offerSlipPits(s2, 'dorcas'); const r = migrateSave(JSON.parse(JSON.stringify(s2))); assert.equal(r.calcine.quests.mould.status, 'none'); assert.equal(talk(g2, 'dorcas'), PATTERN_STORE.text.offerDorcas);
});

test('the yard\'s place: chosen when offered, within 12 sections of the centre on the reach, off the wall and every other place of the chain, on unseen ground; pinned once', () => {
  for (const seed of SEEDS) {
    const s = doneTithe(Object.assign(freshSave(), { seed })), c = s.calcine;
    const p = chooseSignalPylons(seed, c.bearing); assert.deepEqual(chooseSignalPylons(seed, c.bearing), p, 'deterministic');
    const d = homeworldDistance(seed, p.rx + .5, p.ry + .5); assert.ok(d >= SIGNAL_PYLONS.site.min && d <= SIGNAL_PYLONS.site.max && d <= CALCINE.site.keep, `${seed} distance ${d}`);
    assert.equal(homeworldZone(seed, p.rx, p.ry), 'reach'); assert.ok(!wallSides(seed, p.rx, p.ry), `${seed} off the Seam Wall`);
    offerSlipPits(s, 'dorcas'); offerPatternStore(s, 'dorcas'); assert.ok(offerSignalPylons(s, 'wick')); for (const q of [c.site, c.sluice, c.saggars, c.pits, c.store]) assert.notDeepEqual(c.pylons, q, `${seed} its own section`);
    const pinned = JSON.stringify(c); assert.equal(offerSignalPylons(s, 'dorcas'), false, 'once only'); assert.equal(JSON.stringify(c), pinned, 'never moved');
    const seen = chooseSignalPylons(seed, c.bearing, { seen: (x, y) => x === p.rx && y === p.ry }); assert.notDeepEqual(seen, p, 'unseen ground first');
  }
});

test('the yard\'s ground: three pylons climbed rung by rung from the ground to their crowns and back down without a hurt, reached from every way in; nothing lethal; only its own section', () => {
  const L = SIGNAL_PYLONS_LAYOUT[1];
  for (const P of L.pylons) { const pl = pylonPlan(P); // the climb, in order: level 1 first, a level up at most each rung, the last a level under the crown
    assert.equal(pl.rungs[0].elev, 1); for (let k = 1; k < pl.rungs.length; k++) { const a = pl.rungs[k - 1], b = pl.rungs[k]; assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 1); assert.ok(b.elev - a.elev === 0 || b.elev - a.elev === 1); }
    assert.equal(pl.rungs.at(-1).elev, P.top - 1); assert.equal(Math.abs(pl.rungs.at(-1).x - pl.arrive.x) + Math.abs(pl.rungs.at(-1).y - pl.arrive.y), 1);
    assert.ok(fallDamage(P.top, 100) >= fallDamage(4, 100), 'a crown is a hard fall (45% or more; MOVE_FEEL\'s softer falls kill only from six levels)'); }
  for (const seed of SEEDS) {
    const s = doneTithe(Object.assign(freshSave(), { seed })); offerSignalPylons(s, 'dorcas', { avoid: (x, y) => !!walkerTerrainSteps(s, x, y).landscape.hamlet }); const { rx, ry } = s.calcine.pylons;
    const m = sectionTerrain(seed, rx, ry, 1, walkerTerrainSteps(s, rx, ry)), Y = m.signalPylons; assert.ok(Y, `${seed} laid`);
    for (const t of m.tiles) if (t.x >= L.region[0] && t.x <= L.region[1] && t.y >= L.region[0] && t.y <= L.region[1]) { assert.ok(open(t), `${seed} ${t.x},${t.y} ${t.kind}`); assert.ok(HOMEWORLD_WALKABLE.includes(t.kind)); }
    for (const e of lanes(m)) { const go = walk(m, e), back = walk(m, e, true);
      for (const P of Y.pylons) { assert.ok(go[idx(P.foot.x, P.foot.y)] && go[idx(P.lens.x, P.lens.y)], `${seed} up to pylon ${P.x},${P.y}'s lens from ${e.x},${e.y}`); assert.ok(back[idx(P.lens.x, P.lens.y)], `${seed} and back down from it`); assert.equal(m.tiles[idx(P.lens.x, P.lens.y)].elev, P.top); } }
    assert.equal(signalPylonsStep(s, rx + 1, ry), null, 'only its own section is laid'); assert.equal(m.objects.filter((o) => o.x >= L.region[0] && o.x <= L.region[1] && o.y >= L.region[0] && o.y <= L.region[1]).length, 0);
  }
  for (const k of ['silverRung', 'silverCrown']) { assert.ok(HOMEWORLD_WALKABLE.includes(k) && HOMEWORLD_PAINT[k] && HOMEWORLD_ATLAS[k]); assert.doesNotMatch(k, /sea|pit|hole|void|abyss|lava|magma|cinder|ember|water|pool|river|gate|sky|star/i); assert.equal(outdoorSurface(k), OUTDOOR.surfaceIds.paved, `${k} paved in Close View`); }
  assert.equal(SIGNAL_PYLONS.lift, LIFT_PER_LEVEL);
});

test('older ground is untouched: no section but the yard\'s gains a step; the Saggars, the Slip Pits and the Pattern Store are as r1231 laid them', () => {
  const h = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);
  for (const seed of ['CAL-1', 'CAL-7']) {
    const { g, s } = game(seed); doneTithe(s); offerSlipPits(s, 'dorcas'); const c = homeworldCentre(seed), list = [[0, 0], [3, -2], [c.rx + 8, c.ry], [c.rx - 7, c.ry + 3], [c.rx, c.ry + 9], [c.rx + 4, c.ry - 6], [s.calcine.pits.rx, s.calcine.pits.ry]];
    const before = list.map(([rx, ry]) => JSON.stringify(g.sectionTerrainSteps(rx, ry))), tiles = list.map(([rx, ry]) => h(sectionTerrain(seed, rx, ry, 1, g.sectionTerrainSteps(rx, ry)).tiles));
    offerSignalPylons(s, 'dorcas'); const p = s.calcine.pylons;
    list.forEach(([rx, ry], i) => { if (rx === p.rx && ry === p.ry) return; assert.equal(JSON.stringify(g.sectionTerrainSteps(rx, ry)), before[i]); assert.equal(h(sectionTerrain(seed, rx, ry, 1, g.sectionTerrainSteps(rx, ry)).tiles), tiles[i]); });
    assert.ok(g.sectionTerrainSteps(p.rx, p.ry).signalPylons && walkerTerrainSteps(s, p.rx, p.ry).signalPylons);
  }
  // r1231 (6b897f141): the store's place, and the Slip Pits', Pattern Store's and Saggars' ground for four seeds (offered in r1231's order)
  const R1231 = { 'CAL-1': ['{"rx":-1299,"ry":347}', 'eea8f02e2ef3', '74f20f4dd4d9', 'f01d39a71443'], 'CAL-2': ['{"rx":-1186,"ry":-833}', 'fa65950a6de6', '7b3c3b1be4d5', '21749c4a0da7'],
    'CAL-5': ['{"rx":845,"ry":-1192}', 'febd0725ffef', '442261451db0', 'c452f350417c'], 'CAL-9': ['{"rx":1223,"ry":674}', '49e00a7d9133', 'b56eca8cb922', 'b258d82c3136'] };
  for (const [seed, want] of Object.entries(R1231)) {
    const s = doneTithe(Object.assign(freshSave(), { seed })); offerSlipPits(s, 'dorcas'); advanceSlip(s, 'done'); offerPatternStore(s, 'dorcas'); const p = s.calcine.pits, q = s.calcine.store, sg = s.calcine.saggars;
    const m = sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)), n = sectionTerrain(seed, q.rx, q.ry, 1, walkerTerrainSteps(s, q.rx, q.ry)), o = sectionTerrain(seed, sg.rx, sg.ry, 1, walkerTerrainSteps(s, sg.rx, sg.ry));
    assert.deepEqual([JSON.stringify(q), h([m.tiles, m.slipPits, m.objects, m.enemySpawns]), h([n.tiles, n.patternStore, n.objects, n.enemySpawns]), h([o.tiles, o.saggars])], want, seed);
  }
  for (const f of ['calcine.ts', 'calcine-run.ts', 'calcine-render.ts', 'calcine-pylons.ts']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /Math\.random/, f);
});

test('the quest: the yard reached, the Linesman comes up onto the tall crown after the Wayfarer, holds the tall lens until it falls; all three lenses turned record the roofs; exact resume keeps it', () => {
  const { g, s } = atYard('CAL-3'), py = s.calcine.quests.pylons, Y = g.map.signalPylons;
  assert.equal(py.step, 'climb'); assert.equal(g.message, SIGNAL_PYLONS.text.arrive); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:pylons-yard'));
  const lens = (i) => obj(g, PYLON_IDS.lens(i)); for (let i = 0; i < 3; i++) { assert.equal(lens(i).state, 'toward'); assert.equal(lens(i).cacheElev, Y.pylons[i].top); }
  assert.equal(linesman(g), undefined, 'not before the Wayfarer reaches its crown');
  stand(g, Y.pylons[0].foot); assert.equal(calcineAct(g, lens(0), 'turn').message, SIGNAL_PYLONS.text.lensBelow, 'turned from its own crown only');
  stand(g, Y.pylons[2].arrive.y < 0 ? Y.pylons[2].foot : { x: Y.pylons[2].x + 1, y: Y.pylons[2].y + Y.pylons[2].d - 1 }); calcineTick(g, 1 / 60, 0); assert.equal(py.linesman, 'none', 'a rung is not the crown');
  stand(g, Y.pylons[2].arrive); calcineTick(g, 1 / 60, 0); assert.equal(py.linesman, 'up'); assert.equal(g.message, SIGNAL_PYLONS.text.linesman); const L = linesman(g); assert.ok(L && L.calcineScaled);
  assert.equal(g.elevationHere(L.x, L.y), Y.pylons[2].top, 'on the crown'); calcineTick(g, 1 / 60, 0); assert.equal(g.enemies.filter((e) => e.id === PYLON_IDS.linesman).length, 1, 'once');
  stand(g, Y.pylons[2].lens); assert.equal(calcineAct(g, lens(2), 'turn').message, SIGNAL_PYLONS.text.lensHeld);
  // exact resume: the Linesman as hurt, the lenses as turned
  stand(g, Y.pylons[0].lens); assert.equal(calcineAct(g, lens(0), 'turn').message, SIGNAL_PYLONS.text.lens); L.hp = Math.round(L.maxHp * .4);
  const rx = g.rx, ry = g.ry; goTo(g, rx + 1, ry); goTo(g, rx, ry);
  assert.equal(linesman(g).hp, Math.round(L.maxHp * .4), 'kept as hurt'); assert.equal(obj(g, PYLON_IDS.lens(0)).state, 'away'); assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(s))).calcine.quests.pylons.lenses, [PYLON_LENS_IDS[0]]);
  const M = linesman(g); M.hp = 0; M.dead = true; g.defeatEnemy(M); assert.equal(py.linesman, 'down'); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:linesman-down'));
  stand(g, Y.pylons[2].lens); assert.equal(calcineAct(g, obj(g, PYLON_IDS.lens(2)), 'turn').message, SIGNAL_PYLONS.text.lens);
  stand(g, Y.pylons[1].lens); assert.equal(calcineAct(g, obj(g, PYLON_IDS.lens(1)), 'turn').message, SIGNAL_PYLONS.text.done);
  assert.equal(py.status, 'done'); assert.equal(s.calcine.ways.roofs, true); assert.ok(obj(g, PYLON_IDS.line), 'the line to Sinter'); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:roofs'));
  assert.equal(calcineAct(g, obj(g, PYLON_IDS.lens(1)), 'turn').ok, false, 'turned once');
  goTo(g, rx + 1, ry); goTo(g, rx, ry); assert.equal(linesman(g), undefined, 'it stays down'); assert.ok(obj(g, PYLON_IDS.line));
  // Dorcas's word after, once
  goTo(g, s.calcine.saggars.rx, s.calcine.saggars.ry); while (openOuter(s).length < 2 && ['slip', 'mould'].some((q) => s.calcine.quests[q].status === 'none')) talk(g, 'wick');
  assert.equal(talk(g, 'dorcas'), SIGNAL_PYLONS.text.dorcasAfter); assert.notEqual(talk(g, 'dorcas'), SIGNAL_PYLONS.text.dorcasAfter);
});

test('the Linesman: three telegraphed moves, each only at a Wayfarer on its own level; its numbers live in the tables', () => {
  const K = MONSTER_PACK.linesman; assert.ok(K.prototypeOnly && K.noEcho && K.unique); assert.deepEqual(K.attacks, ['lineLash', 'cutLoose', 'shearSweep']);
  const keys = Object.keys(MONSTER_PACK); assert.equal(keys.at(-1), 'pachy', 'the Pachycephalosaurus stays last');
  for (const id of K.attacks) { const A = ATTACK_MODULES[id]; assert.ok(A.sameLevel && A.windup >= .7 && A.text.length > 20, id); }
  // a mock pack world (as tests/ashen-moth-706.test.ts): the Wayfarer beside it, on its level or two levels below
  const run = (atk, level) => { const px = atk === 'lineLash' ? 13 : 11.2; const open = (x, y) => x > -.5 && y > -.5 && x < 31.5 && y < 31.5;
    const w: any = { player: { x: px, y: 10, hp: 1e9 }, dt: 1 / 30, now: 0, enemies: [], fx: [], hurts: [], playerVelocity: { x: 0, y: 0 }, open, tileOpen: (x, y) => open(x - .5, y - .5), los: () => true,
      move(e, dx, dy) { e.x += dx; e.y += dy; return true; }, hurt(src, n, o: any = {}) { w.hurts.push(o.source); return true; }, slow() {}, push() { return true; }, pull() { return true; }, poison() {}, stun() {},
      addEffect(f) { addPackEffect(w.fx, f, w.now); }, effects: () => w.fx, elevation: (x, y) => Math.hypot(x - w.player.x, y - w.player.y) < .3 ? level : 8 };
    const e = createCombatant('linesman', 10, 10, true, []); Object.assign(e, { id: 'L', aggro: true, hp: 5000, maxHp: 5000, damage: 40 }); e.packAttacks = [atk]; e.packBossAttacks = []; w.enemies.push(e);
    for (let t = 0; t < 12; t += w.dt) { w.now += w.dt * 1000; w.player.x = px; w.player.y = 10; if (!e.dead) updatePackMonster(e, w); w.fx = tickPackEffects(w.fx, w); } return w.hurts.filter((h) => h === atk).length; };
  for (const atk of ['lineLash', 'cutLoose', 'shearSweep']) { assert.ok(run(atk, 8) > 0, `${atk} strikes on its level`); assert.equal(run(atk, 6), 0, `${atk} never reaches down off the crown`); }
  assert.equal(SIGNAL_PYLONS.linesman.hp > 0, true);
});

test('the drawings: the Linesman, the lenses (toward and away, lifted onto their crowns) and the line draw without error, and calm under reduced motion', () => {
  const calls = { n: 0 }, ctx: any = new Proxy({}, { get: (_t, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : typeof k === 'string' && /^[a-z]/.test(k) ? (...a: any[]) => { calls.n++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v)); } : undefined, set: () => true });
  for (const state of ['move', 'windup', 'attack']) for (const quiet of [false, true]) drawLinesman(ctx, { k: 40, b: 60, u: 30, t: 3.2, flip: 1, e: { reduceMotion: quiet }, state });
  for (const o of [{ kind: 'calcineLens', state: 'toward', toward: 1.2, lift: 2.72, x: 5, y: 6 }, { kind: 'calcineLens', state: 'away', toward: -2, lift: 1.7, x: 5, y: 6 }, { kind: 'calcineLine', toward: .4, lift: 2.72, x: 13, y: 17 }]) drawCalcineObject(ctx, o, 32, 1000, true);
  assert.ok(calls.n > 40);
});
