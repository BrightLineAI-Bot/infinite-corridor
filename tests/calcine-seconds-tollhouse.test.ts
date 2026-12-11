// The Calcine's outer quests, slice 5 (Machine Homeworld phase 2; docs/machine-homeworld-story.md Quests 5 and 6): the Seconds and
// the Tollhouse, offered in any order with the others, and Dorcas's turn toward Sinter once every outer quest is done. The Seconds: a
// walled vault of flawed ware, the Finisher and its half-made thralls (glazed by its Finish, harder), three seconds carried back to
// Wick (the allies, recorded). The Tollhouse: a gatehouse astride the Kiln Road, the Tollwarden (its shield and portcullises reach
// only its own level; its signal fire reaches the towers), the gate pass (the gate, recorded). Both laid only on their own sections.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave, normalizeCompassFollow } from '../src/types.ts';
import { Game, sectionTerrain, walkerTerrainSteps } from '../src/game.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { MONSTER_PACK, ATTACK_MODULES, updatePackMonster, tickPackEffects, addPackEffect, glazeThrall } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { homeworldDistance, homeworldZone, wallSides, HOMEWORLD_WALKABLE, HOMEWORLD_BLOCKED, HOMEWORLD_ATLAS } from '../src/machine-homeworld.ts';
import { HOMEWORLD_PAINT, STANDARD, CLOSE, drawHomeworldPlant } from '../src/machine-homeworld-render.ts';
import { CALCINE, ensureCalcine, beginCalcine, advanceTithe, offerSlipPits, advanceSlip, offerPatternStore, offerSignalPylons, advancePylons, chooseSecondsVault, offerSeconds, advanceSeconds, chooseTollhouse, offerTollhouse, advanceToll, calcineTarget, calcineLeads, calcineKey, openOuter, nearestOuter, outerDone } from '../src/calcine.ts';
import { THE_SECONDS, SECONDS_LAYOUT, SECONDS_IDS, SECONDS_ITEM_IDS, secondsVaultStep } from '../src/calcine-seconds.ts';
import { TOLLHOUSE, TOLLHOUSE_LAYOUT, TOLL_IDS, tollhouseStep, tollGates } from '../src/calcine-tollhouse.ts';
import { calcineAct, calcineTick } from '../src/calcine-run.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { drawFinisher, drawHalfThrall, drawTollwarden, drawCalcineObject } from '../src/calcine-render.ts';
import { OUTDOOR, outdoorSurface } from '../src/close-view-outdoor.ts';

const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SEEDS = Array.from({ length: 40 }, (_, i) => `CAL-${i}`);
const doneTithe = (s) => { beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); return s; };
const journey = (seed) => doneTithe(Object.assign(freshSave(), { seed }));
const game = (seed) => { const s = freshSave(); s.seed = seed; const g = new Game(s, 0); return { g, s }; };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const foe = (g, id) => g.enemies.find((e) => e.id === id && !e.dead);
const talk = (g, who) => calcineAct(g, obj(g, who === 'dorcas' ? 'calcine:dorcas' : 'calcine:saggars-wick'), 'talk').message;
const atSaggars = (seed) => { const { g, s } = game(seed); doneTithe(s); goTo(g, s.calcine.saggars.rx, s.calcine.saggars.ry); return { g, s }; };
const open = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
// Reached by the real movement rules: a step a level up at most (a jump), a drop of a level at most (no hurt); `back`: the way down.
const walk = (m, from, back = false) => { const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W, a = m.tiles[i];
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx >= W || ny >= W || go[j]) continue; const b = m.tiles[j]; if (!open(b)) continue;
      const up = back ? (a.elev || 0) - (b.elev || 0) : (b.elev || 0) - (a.elev || 0); if (up > 1 || up < -1) continue; go[j] = 1; q.push(j); } }
  return go; };
const lanes = (m) => Object.entries(m.exits || {}).filter(([, k]) => Number.isInteger(k)).map(([side, k]) => side === 'north' ? { x: k, y: 0 } : side === 'south' ? { x: k, y: 31 } : side === 'west' ? { x: 0, y: k } : { x: 31, y: k });
const BANNED = /sea|pit|hole|void|abyss|lava|magma|cinder|ember|water|pool|river|gate|sky|star/i;

test('ensureCalcine: the Seconds and the Tollhouse stay unoffered until the Tithe Road is done; junk normalised, unknown fields kept; done records the allies and the gate', () => {
  const s = freshSave(); for (const q of ['seconds', 'toll']) assert.equal(s.calcine.quests[q].status, 'none'); assert.equal(s.calcine.seconds, null); assert.equal(s.calcine.toll, null);
  assert.equal(s.calcine.allies, false); assert.equal(s.calcine.ways.gate, false); assert.equal(s.calcine.handoff, false);
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort());
  const early = freshSave(); early.seed = 'CAL-2'; beginCalcine(early, 'wander'); early.calcine.seconds = { rx: 1, ry: 2 }; early.calcine.quests.seconds = { status: 'open', mine: 1 }; early.calcine.toll = { rx: 3, ry: 4 }; ensureCalcine(early);
  assert.equal(early.calcine.quests.seconds.status, 'none'); assert.equal(early.calcine.seconds, null); assert.equal(early.calcine.toll, null); assert.equal(early.calcine.quests.seconds.mine, 1, 'unknown fields kept');
  assert.equal(offerSeconds(early, 'dorcas'), false); assert.equal(offerTollhouse(early, 'dorcas'), false);
  const junk = journey('CAL-2'); junk.calcine.seconds = { rx: 4, ry: 5 }; junk.calcine.toll = { rx: 6, ry: 7 }; junk.calcine.handoff = true;
  junk.calcine.quests.seconds = { status: 'odd', step: 'x', by: 3, taken: ['calcine:second:1', 'nope', 'calcine:second:1'], finisher: 'yes', told: 'y' };
  junk.calcine.quests.toll = { status: 'odd', step: 'y', by: 'wick', told: true };
  const c = ensureCalcine(junk), e = c.quests.seconds, o = c.quests.toll;
  assert.deepEqual([e.status, e.step, e.by, e.finisher, e.told], ['open', 'vault', 'dorcas', false, false]); assert.deepEqual(e.taken, ['calcine:second:1'], 'deduplicated, known ids only');
  assert.deepEqual([o.status, o.step, o.by, o.told], ['open', 'toll', 'wick', false]); assert.equal(c.secondsLayout, THE_SECONDS.layout); assert.equal(c.tollLayout, TOLLHOUSE.layout);
  assert.equal(c.handoff, false, 'not before every outer quest is done');
  const home = JSON.parse(JSON.stringify(junk)); home.calcine.quests.seconds.step = 'home'; const h = migrateSave(home).calcine.quests.seconds; assert.deepEqual(h.taken, SECONDS_ITEM_IDS, 'home: every second carried'); assert.equal(h.finisher, true);
  const done = JSON.parse(JSON.stringify(junk)); done.calcine.quests.seconds.status = 'done'; done.calcine.quests.toll.status = 'done'; const ms = migrateSave(done), back = ms.calcine;
  assert.equal(back.quests.seconds.step, 'done'); assert.equal(back.allies, true, 'done: the Unfinished are allies'); assert.equal(back.quests.toll.step, 'done'); assert.equal(back.ways.gate, true, 'done: the way in at the gate');
  assert.equal(advanceSeconds(ms, 'home'), false); assert.equal(advanceToll(ms, 'pass'), false, 'a done quest never moves');
});

test('any order: all five outer quests offered one a talk, all open at once, each with its own Lead and compass choice; a slice-4 save keeps its progress', () => {
  const { g, s } = atSaggars('CAL-4'), c = s.calcine;
  const said = []; for (let i = 0; i < 5; i++) said.push(talk(g, i % 2 ? 'wick' : 'dorcas'));
  assert.deepEqual(said.slice(3), [THE_SECONDS.text.offerWick, TOLLHOUSE.text.offerDorcas]); assert.deepEqual(openOuter(s), CALCINE.outer); assert.deepEqual(CALCINE.outer, ['slip', 'mould', 'pylons', 'seconds', 'toll']);
  assert.deepEqual(s.guidance.follow, { kind: 'quest', id: 'calcine:toll', name: TOLLHOUSE.names.quest });
  const all = [c.site, c.sluice, c.saggars, c.pits, c.store, c.pylons, c.seconds, c.toll].map((p) => `${p.rx},${p.ry}`); assert.equal(new Set(all).size, 8, 'every place its own section');
  assert.equal(talk(g, 'wick'), TOLLHOUSE.text.wickOpen); s.guidance.follow = { kind: 'quest', id: 'calcine:seconds' }; assert.equal(talk(g, 'dorcas'), THE_SECONDS.text.dorcasOpen);
  const leads = calcineLeads(s, { rx: g.rx, ry: g.ry }); assert.deepEqual(leads.map((l) => l.follow.id), CALCINE.outer.map((q) => `calcine:${q}`));
  for (const l of leads) { assert.ok(l.detail.length > 20); assert.ok(normalizeCompassFollow(l.follow), l.follow.id); }
  const out = { rx: c.sluice.rx, ry: c.sluice.ry };
  assert.deepEqual([calcineTarget(s, out, 'calcine:seconds').rx, calcineTarget(s, out, 'calcine:toll').rx], [c.seconds.rx, c.toll.rx]);
  for (const [q, p] of [['seconds', c.seconds], ['toll', c.toll]]) { assert.equal(nearestOuter(s, p), q, `standing on its ground: ${q}`); assert.equal(compassFollowTarget(s, { kind: 'quest', id: `calcine:${q}` }, { rx: out.rx, ry: out.ry }, 'overworld')?.rx, p.rx); }
  const k = calcineKey(s); advanceSeconds(s, 'finisher'); assert.notEqual(calcineKey(s), k, 'the compass redraws as the Seconds move');
  // a slice-4 journey (three outer quests taken) loads as it was and is offered the new ones
  const { g: g2, s: s2 } = atSaggars('CAL-6'); offerSlipPits(s2, 'dorcas'); offerPatternStore(s2, 'dorcas'); offerSignalPylons(s2, 'wick'); advancePylons(s2, 'climb'); s2.calcine.quests.pylons.lenses = ['calcine:lens:0'];
  const before = JSON.stringify(s2.calcine.quests), m = migrateSave(JSON.parse(JSON.stringify(s2))).calcine;
  for (const q of ['tithe', 'slip', 'mould', 'pylons']) assert.deepEqual(m.quests[q], JSON.parse(before)[q], q);
  assert.equal(m.quests.seconds.status, 'none', 'nothing new opened by loading'); assert.equal(talk(g2, 'dorcas'), THE_SECONDS.text.offerDorcas); assert.equal(talk(g2, 'wick'), TOLLHOUSE.text.offerWick);
});

test('the places: chosen when offered, within 12 sections of the centre on the reach, off the wall and every other place of the chain, on unseen ground; pinned once', () => {
  for (const seed of SEEDS) {
    const s = journey(seed), c = s.calcine;
    for (const [choose, S] of [[chooseSecondsVault, THE_SECONDS.site], [chooseTollhouse, TOLLHOUSE.site]]) {
      const p = choose(seed, c.bearing); assert.deepEqual(choose(seed, c.bearing), p, 'deterministic');
      const d = homeworldDistance(seed, p.rx + .5, p.ry + .5); assert.ok(d >= S.min && d <= S.max && d <= CALCINE.site.keep, `${seed} distance ${d}`);
      assert.equal(homeworldZone(seed, p.rx, p.ry), 'reach'); assert.ok(!wallSides(seed, p.rx, p.ry), `${seed} off the Seam Wall`);
      assert.notDeepEqual(choose(seed, c.bearing, { seen: (x, y) => x === p.rx && y === p.ry }), p, 'unseen ground first');
    }
    offerSlipPits(s, 'dorcas'); offerPatternStore(s, 'dorcas'); offerSignalPylons(s, 'dorcas'); assert.ok(offerSeconds(s, 'wick')); assert.ok(offerTollhouse(s, 'dorcas'));
    const all = [c.site, c.sluice, c.saggars, c.pits, c.store, c.pylons, c.seconds, c.toll].map((p) => `${p.rx},${p.ry}`); assert.equal(new Set(all).size, 8, `${seed} every place its own`);
    const pinned = JSON.stringify(c); assert.equal(offerSeconds(s, 'dorcas'), false); assert.equal(offerTollhouse(s, 'wick'), false); assert.equal(JSON.stringify(c), pinned, 'never moved');
  }
});

test('the vault\'s ground: walled, one doorway, shelves of seconds; the Finisher, every half-made thrall and every second reached from every way in; nothing lethal; only its own section', () => {
  const L = SECONDS_LAYOUT[1];
  for (const seed of SEEDS) {
    const s = journey(seed); offerSeconds(s, 'dorcas'); const { rx, ry } = s.calcine.seconds;
    const m = sectionTerrain(seed, rx, ry, 1, walkerTerrainSteps(s, rx, ry)), V = m.secondsVault; assert.ok(V, `${seed} laid`);
    for (const t of m.tiles) if (t.x >= L.region[0] && t.x <= L.region[1] && t.y >= L.region[0] && t.y <= L.region[1]) { assert.ok(!LETHAL_KINDS.has(t.kind)); assert.ok(t.blocked ? HOMEWORLD_BLOCKED.includes(t.kind) : HOMEWORLD_WALKABLE.includes(t.kind), `${t.kind}`); }
    assert.ok(lanes(m).length >= 1, `${seed} has ways in`);
    for (const e of lanes(m)) { const go = walk(m, e); for (const p of [V.finisher, ...V.seconds, ...V.halves]) assert.ok(go[idx(p.x, p.y)], `${seed} ${p.x},${p.y} from ${e.x},${e.y}`); }
    assert.equal(secondsVaultStep(s, rx + 1, ry), null, 'only its own section'); assert.equal(m.objects.filter((o) => o.x >= L.region[0] && o.x <= L.region[1] && o.y >= L.region[0] && o.y <= L.region[1]).length, 0);
  }
  assert.ok(HOMEWORLD_BLOCKED.includes('secondsShelf') && HOMEWORLD_PAINT.secondsShelf && HOMEWORLD_ATLAS.secondsShelf && STANDARD.plant.secondsShelf && CLOSE.plant.secondsShelf); assert.doesNotMatch('secondsShelf', BANNED);
  assert.equal(L.halves.length, THE_SECONDS.finisher.halves, 'one spot for each half-made thrall');
});

test('the gatehouse\'s ground: two towers two levels up by one-level steps, the gateway between them; the Tollwarden\'s floor, the post and both fires reached from every way in, and back down without a hurt', () => {
  const L = TOLLHOUSE_LAYOUT[1]; assert.deepEqual(tollGates(L).map((g) => g.y), L.gates);
  for (const seed of SEEDS) {
    const s = journey(seed); offerTollhouse(s, 'dorcas'); const { rx, ry } = s.calcine.toll;
    const m = sectionTerrain(seed, rx, ry, 1, walkerTerrainSteps(s, rx, ry)), T = m.tollhouse; assert.ok(T, `${seed} laid`);
    for (const t of m.tiles) if (t.x >= L.region[0] && t.x <= L.region[1] && t.y >= L.region[0] && t.y <= L.region[1]) { assert.ok(open(t), `${seed} ${t.x},${t.y}`); assert.ok(HOMEWORLD_WALKABLE.includes(t.kind)); assert.doesNotMatch(t.kind, BANNED); }
    for (const f of T.fires) assert.equal(m.tiles[idx(f.x, f.y)].elev, L.top, 'the fires on the towers\' tops');
    for (const p of [T.warden, T.post]) assert.equal(m.tiles[idx(p.x, p.y)].elev, 0, 'the gateway on the ground');
    assert.ok(lanes(m).length >= 1, `${seed} has ways in`);
    for (const e of lanes(m)) { const go = walk(m, e), back = walk(m, e, true); for (const p of [T.warden, T.post, ...T.fires]) { assert.ok(go[idx(p.x, p.y)], `${seed} up to ${p.x},${p.y}`); assert.ok(back[idx(p.x, p.y)], `${seed} and back from ${p.x},${p.y}`); } }
    assert.equal(tollhouseStep(s, rx, ry + 1), null, 'only its own section');
  }
});

test('older ground is untouched: no section but the vault\'s and the gatehouse\'s gains a step; the Slip Pits, Pattern Store, Signal Pylons and Saggars are as slice 4 laid them', () => {
  const h = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);
  // slice 4 (e5328bf3a): the three places, then the Pits', the Store's, the Pylons' and the Saggars' ground (offered in that order)
  const S4 = {
    'CAL-1': ['[{"rx":-1286,"ry":348},{"rx":-1299,"ry":347},{"rx":-1284,"ry":350}]', 'eea8f02e2ef3', '74f20f4dd4d9', 'efe8d21357f9', '5586d028f0ad'],
    'CAL-2': ['[{"rx":-1184,"ry":-818},{"rx":-1186,"ry":-833},{"rx":-1183,"ry":-820}]', 'fa65950a6de6', '7b3c3b1be4d5', '73eef6265149', '1b27feca91f7'],
    'CAL-5': ['[{"rx":846,"ry":-1177},{"rx":845,"ry":-1192},{"rx":845,"ry":-1176}]', 'febd0725ffef', '442261451db0', 'db0c0b5581f5', '0b57e85b02b4'],
    'CAL-9': ['[{"rx":1213,"ry":682},{"rx":1223,"ry":674},{"rx":1209,"ry":682}]', '49e00a7d9133', 'b56eca8cb922', 'c9ce7cc42fdf', 'c07ca7af5a5c'],
  };
  for (const [seed, want] of Object.entries(S4)) {
    const s = journey(seed); offerSlipPits(s, 'dorcas'); offerPatternStore(s, 'dorcas'); offerSignalPylons(s, 'dorcas'); offerSeconds(s, 'dorcas'); offerTollhouse(s, 'dorcas');
    const T = (p, k) => { const m = sectionTerrain(seed, p.rx, p.ry, 1, walkerTerrainSteps(s, p.rx, p.ry)); return h([m.tiles, m[k], m.objects, m.enemySpawns]); }, c = s.calcine;
    assert.deepEqual([JSON.stringify([c.pits, c.store, c.pylons]), T(c.pits, 'slipPits'), T(c.store, 'patternStore'), T(c.pylons, 'signalPylons'), T(c.saggars, 'saggars')], want, seed);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, -1]]) for (const p of [c.seconds, c.toll]) { const st = walkerTerrainSteps(s, p.rx + dx, p.ry + dy); if (!(isAt(c, p.rx + dx, p.ry + dy))) assert.ok(!st.secondsVault && !st.tollhouse); }
  }
  for (const f of ['calcine.ts', 'calcine-run.ts', 'calcine-render.ts', 'calcine-seconds.ts', 'calcine-tollhouse.ts']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /Math\.random/, f);
});
const isAt = (c, rx, ry) => [c.seconds, c.toll].some((p) => p.rx === rx && p.ry === ry);

test('the Seconds: the Finisher and its half-made thralls on arrival; a glazed thrall kept glazed over an exact resume; the seconds taken any time; the Finisher down takes its thralls; Wick takes the seconds, the allies recorded', () => {
  const { g, s } = game('CAL-3'); doneTithe(s); offerSeconds(s, 'wick'); const c = s.calcine, q = c.quests.seconds, F = THE_SECONDS.finisher;
  goTo(g, c.seconds.rx, c.seconds.ry); assert.equal(q.step, 'finisher'); assert.equal(g.message, THE_SECONDS.text.arrive); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:vault'));
  const boss = foe(g, SECONDS_IDS.finisher); assert.ok(boss && boss.calcineScaled && boss.kind === 'finisher');
  const halves = g.enemies.filter((e) => e.calcineHalf); assert.equal(halves.length, F.halves);
  for (const e of halves) { assert.equal(e.halfOf, boss.id); assert.equal(e.hp, Math.max(1, Math.round(boss.maxHp * F.halfHp))); assert.equal(e.damage, Math.max(1, Math.round(boss.damage * F.halfDamage))); }
  assert.ok(glazeThrall(halves[0])); assert.equal(glazeThrall(halves[0]), false, 'once'); calcineTick(g, 1 / 60, 0); assert.equal(g.message, THE_SECONDS.text.glazed); assert.equal(halves[0].hp, halves[0].maxHp);
  assert.equal(calcineAct(g, obj(g, SECONDS_IDS.second(0)), 'take').message, THE_SECONDS.text.seconds[0]); assert.equal(calcineAct(g, obj(g, SECONDS_IDS.second(0)), 'take').ok, false, 'taken once');
  boss.hp = Math.round(boss.maxHp * .5); const { rx, ry } = c.seconds; goTo(g, rx + 1, ry); goTo(g, rx, ry);
  assert.equal(foe(g, SECONDS_IDS.finisher).hp, Math.round(boss.maxHp * .5), 'kept as hurt'); assert.equal(g.enemies.filter((e) => e.calcineHalf && e.glazed).length, 1, 'the glazed one stays glazed');
  assert.equal(obj(g, SECONDS_IDS.second(0)).state, 'taken'); assert.equal(g.enemies.filter((e) => e.calcineHalf).length, F.halves, 'never more');
  calcineAct(g, obj(g, SECONDS_IDS.second(1)), 'take'); assert.equal(calcineAct(g, obj(g, SECONDS_IDS.second(2)), 'take').message, `${THE_SECONDS.text.seconds[2]} ${THE_SECONDS.text.allTaken}`); assert.equal(q.step, 'finisher');
  const B = foe(g, SECONDS_IDS.finisher); B.hp = 0; B.dead = true; g.defeatEnemy(B);
  assert.equal(q.step, 'home'); assert.equal(q.finisher, true); assert.equal(g.enemies.filter((e) => e.calcineHalf).length, 0, 'its thralls go with it');
  goTo(g, rx + 1, ry); goTo(g, rx, ry); assert.equal(foe(g, SECONDS_IDS.finisher), undefined, 'it stays down'); assert.equal(g.enemies.filter((e) => e.calcineHalf).length, 0);
  assert.equal(calcineTarget(s, { rx, ry }).rx, c.sluice.rx, 'the compass: back in by the sluice');
  goTo(g, c.saggars.rx, c.saggars.ry); assert.equal(calcineTarget(s, { rx: g.rx, ry: g.ry }).name, THE_SECONDS.names.wick);
  assert.equal(talk(g, 'dorcas'), THE_SECONDS.text.dorcasHome, 'Dorcas sends you to Wick'); assert.equal(q.status, 'open');
  assert.equal(talk(g, 'wick'), THE_SECONDS.text.home); assert.equal(q.status, 'done'); assert.equal(c.allies, true);
  assert.ok(g.questNotices.some((n) => n.title === 'QUEST COMPLETE')); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:allies'));
  assert.equal(talk(g, 'dorcas'), THE_SECONDS.text.dorcasAfter); assert.notEqual(talk(g, 'dorcas'), THE_SECONDS.text.dorcasAfter, 'her word after, once');
});

test('the Seconds: the Finisher down first, then the last second taken, turns home too', () => {
  const { g, s } = game('CAL-8'); doneTithe(s); offerSeconds(s, 'dorcas'); const c = s.calcine, q = c.quests.seconds; goTo(g, c.seconds.rx, c.seconds.ry);
  const B = foe(g, SECONDS_IDS.finisher); B.hp = 0; B.dead = true; g.defeatEnemy(B); assert.equal(q.step, 'finisher'); assert.equal(q.finisher, true);
  for (const i of [0, 1]) calcineAct(g, obj(g, SECONDS_IDS.second(i)), 'take'); assert.equal(q.step, 'finisher');
  calcineAct(g, obj(g, SECONDS_IDS.second(2)), 'take'); assert.equal(q.step, 'home'); assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(s))).calcine.quests.seconds.taken, SECONDS_ITEM_IDS);
});

test('the Tollhouse: the Tollwarden in the gateway carrying its gates, the pass held till it falls, the fires out after; the pass taken records the gate; exact resume keeps it', () => {
  const { g, s } = game('CAL-5'); doneTithe(s); offerTollhouse(s, 'wick'); const c = s.calcine, q = c.quests.toll;
  goTo(g, c.toll.rx, c.toll.ry); assert.equal(q.step, 'warden'); assert.equal(g.message, TOLLHOUSE.text.arrive); assert.ok(g.map.calcine.ruts, 'the Kiln Road\'s ruts');
  const T = foe(g, TOLL_IDS.warden); assert.ok(T && T.calcineScaled); assert.deepEqual(T.tollGates, tollGates(TOLLHOUSE_LAYOUT[1]));
  for (const i of [0, 1]) { const f = obj(g, TOLL_IDS.fire(i)); assert.equal(f.state, 'lit'); assert.equal(f.cacheElev, TOLLHOUSE_LAYOUT[1].top); assert.equal(calcineAct(g, f, 'look').message, TOLLHOUSE.text.fire); }
  assert.equal(calcineAct(g, obj(g, TOLL_IDS.pass), 'take').message, TOLLHOUSE.text.passHeld);
  T.hp = Math.round(T.maxHp * .3); const { rx, ry } = c.toll; goTo(g, rx + 1, ry); goTo(g, rx, ry); assert.equal(foe(g, TOLL_IDS.warden).hp, Math.round(T.maxHp * .3)); assert.deepEqual(foe(g, TOLL_IDS.warden).tollGates, tollGates(TOLLHOUSE_LAYOUT[1]));
  const D = foe(g, TOLL_IDS.warden); D.hp = 0; D.dead = true; g.defeatEnemy(D); assert.equal(q.step, 'pass'); assert.equal(obj(g, TOLL_IDS.fire(0)).state, 'out'); assert.equal(obj(g, TOLL_IDS.pass).state, 'free');
  goTo(g, rx + 1, ry); goTo(g, rx, ry); assert.equal(foe(g, TOLL_IDS.warden), undefined, 'it stays down'); assert.equal(obj(g, TOLL_IDS.fire(1)).state, 'out');
  assert.equal(calcineTarget(s, { rx, ry }).name, TOLLHOUSE.names.pass);
  assert.equal(calcineAct(g, obj(g, TOLL_IDS.pass), 'take').message, TOLLHOUSE.text.taken); assert.equal(q.status, 'done'); assert.equal(c.ways.gate, true);
  assert.equal(calcineAct(g, obj(g, TOLL_IDS.pass), 'take').ok, false); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:gate'));
  goTo(g, rx + 1, ry); goTo(g, rx, ry); assert.equal(obj(g, TOLL_IDS.pass).state, 'taken');
});

test('every outer quest done: Dorcas has her word after each, then turns the chain toward Sinter once; the Lead says so', () => {
  const { g, s } = atSaggars('CAL-11'), c = s.calcine;
  offerSlipPits(s, 'dorcas'); advanceSlip(s, 'done'); offerPatternStore(s, 'dorcas'); Object.assign(c.quests.mould, { status: 'done', step: 'done' }); offerSignalPylons(s, 'dorcas'); advancePylons(s, 'done');
  offerSeconds(s, 'dorcas'); advanceSeconds(s, 'done'); assert.equal(outerDone(c), false, 'not with the Tollhouse unoffered'); assert.notEqual(calcineLeads(s)[0].detail, undefined);
  offerTollhouse(s, 'dorcas'); advanceToll(s, 'done'); ensureCalcine(s); assert.equal(outerDone(c), true);
  assert.match(calcineLeads(s)[0].detail, /Dorcas has something to say/);
  const said = []; for (let i = 0; i < 6; i++) said.push(talk(g, 'dorcas'));
  assert.equal(said.filter((x) => x === CALCINE.text.handoff).length, 1, 'once'); assert.ok(said.indexOf(CALCINE.text.handoff) === 4, 'after her four words for the finished quests');
  assert.equal(c.handoff, true); assert.ok(s.narrative.journal.some((j) => j.recordId === 'calcine:handoff')); assert.match(calcineLeads(s)[0].detail, /Sinter waits/);
  assert.equal(migrateSave(JSON.parse(JSON.stringify(s))).calcine.handoff, true, 'kept');
  assert.equal(calcineLeads(s)[0].title, 'The Saggars');
});

// A mock pack world (as tests/ashen-moth-706.test.ts): the Wayfarer at `px`, on level `level` where she stands, 0 elsewhere.
function world(px, level = 0) {
  const open = (x, y) => x > -.5 && y > -.5 && x < 31.5 && y < 31.5;
  const w: any = { player: { x: px, y: 10, hp: 1e9 }, dt: 1 / 30, now: 0, enemies: [], fx: [], hurts: [], playerVelocity: { x: 0, y: 0 }, open, tileOpen: (x, y) => open(x - .5, y - .5), los: () => true,
    move(e, dx, dy) { return true; }, hurt(src, n, o: any = {}) { w.hurts.push(o.source); return true; }, slow() {}, push() { return true; }, pull() { return true; }, poison() {}, stun() {},
    addEffect(f) { addPackEffect(w.fx, f, w.now); }, effects: () => w.fx, elevation: (x, y) => Math.hypot(x - w.player.x, y - w.player.y) < .3 ? level : 0 };
  return w;
}
const run = (w, seconds, pin) => { for (let t = 0; t < seconds; t += w.dt) { w.now += w.dt * 1000; if (pin) Object.assign(w.player, pin); for (const e of w.enemies) if (!e.dead) updatePackMonster(e, w); w.fx = tickPackEffects(w.fx, w); } };
const make = (w, kind, x, only, extra = {}) => { const e = createCombatant(kind, x, 10, true, []); Object.assign(e, { id: `${kind}-1`, aggro: true, hp: 5000, maxHp: 5000, damage: 40, ...extra }); e.packAttacks = [only]; e.packBossAttacks = []; w.enemies.push(e); return e; };

test('the Finisher: its Finish glazes a half-made thrall that still stands at the windup\'s end (never one broken first, never without one); its other moves telegraph and strike', () => {
  const K = MONSTER_PACK.finisher; assert.ok(K.prototypeOnly && K.noEcho && K.unique); assert.deepEqual(K.attacks, ['finishThrall', 'glazeSpray', 'trueBlow']); assert.ok(MONSTER_PACK.halfThrall.minion);
  assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the Pachycephalosaurus stays last');
  const w = world(13), f = make(w, 'finisher', 10, 'finishThrall'), h = createCombatant('halfThrall', 10, 13, false, []); Object.assign(h, { id: 'h0', halfOf: f.id, hp: 50, maxHp: 50, damage: 10 }); w.enemies.push(h); h.packAttacks = [];
  let tele = null; for (let t = 0; t < 4 && !h.glazed; t += w.dt) { run(w, w.dt); if (f.pack?.attack === 'finishThrall' && f.pack.tele) tele = f.pack.tele; }
  assert.equal(tele?.type, 'blink', 'a glow round the thrall, never pink'); assert.ok(h.glazed); assert.equal(h.maxHp, 50 * THE_SECONDS.finisher.glazeHp); assert.equal(h.hp, h.maxHp); assert.equal(h.damage, 10 * THE_SECONDS.finisher.glazeDamage);
  const w2 = world(13), f2 = make(w2, 'finisher', 10, 'finishThrall'), h2 = createCombatant('halfThrall', 10, 13, false, []); Object.assign(h2, { id: 'h1', halfOf: f2.id, hp: 50, maxHp: 50 }); h2.packAttacks = []; w2.enemies.push(h2);
  for (let t = 0; t < 4 && f2.pack?.attack !== 'finishThrall'; t += w2.dt) run(w2, w2.dt); assert.equal(f2.pack.attack, 'finishThrall'); h2.dead = true; h2.hp = 0; run(w2, 3); assert.ok(!h2.glazed, 'broken first: no glaze');
  const w3 = world(13), f3 = make(w3, 'finisher', 10, 'finishThrall'); run(w3, 4); assert.notEqual(f3.pack?.attack, 'finishThrall', 'nothing to finish: never starts');
  for (const [atk, px] of [['glazeSpray', 14], ['trueBlow', 11.2]]) { const v = world(px); make(v, 'finisher', 10, atk); run(v, 6, { x: px, y: 10 }); assert.ok(v.hurts.includes(atk), atk); }
  for (const id of [...K.attacks, ...MONSTER_PACK.tollwarden.attacks]) assert.ok(ATTACK_MODULES[id]?.text?.length > 20, id);
});

test('the Tollwarden: its shield and its portcullises strike only on its own level, a portcullis at the gate nearest the Wayfarer and never the same one twice running; its signal fire reaches the towers', () => {
  const K = MONSTER_PACK.tollwarden; assert.ok(K.prototypeOnly && K.noEcho && K.unique); assert.deepEqual(K.attacks, ['shieldBash', 'portcullis', 'signalFire']);
  const gates = [{ x: 10, y: 6 }, { x: 10, y: 10 }, { x: 10, y: 14 }];
  for (const [atk, px] of [['shieldBash', 11.2], ['portcullis', 11]]) {
    const on = world(px, 0); make(on, 'tollwarden', 10, atk, { tollGates: gates }); run(on, 8, { x: px, y: 10 }); assert.ok(on.hurts.includes(atk), `${atk} on its level`);
    const up = world(px, 2); make(up, 'tollwarden', 10, atk, { tollGates: gates }); run(up, 8, { x: px, y: 10 }); assert.ok(!up.hurts.includes(atk), `${atk} never up on the towers`);
  }
  const none = world(11); const t0 = make(none, 'tollwarden', 10, 'portcullis'); run(none, 4); assert.notEqual(t0.pack?.attack, 'portcullis', 'no gates: never');
  const v = world(11), T = make(v, 'tollwarden', 10, 'portcullis', { tollGates: gates }), picked = [];
  for (let t = 0; t < 30 && picked.length < 4; t += v.dt) { run(v, v.dt, { x: 11, y: 10 }); const tl = T.pack?.tele; if (T.pack?.attack === 'portcullis' && tl && picked.at(-1) !== `${tl.x},${tl.y}:${T.pack.seq}`) picked.push(`${tl.x},${tl.y}:${T.pack.seq}`); }
  const ys = [...new Set(picked)].map((p) => +p.split(',')[1].split(':')[0]); assert.ok(ys.length >= 3); assert.equal(ys[0], 10, 'the gate nearest her first');
  for (let i = 1; i < ys.length; i++) assert.notEqual(ys[i], ys[i - 1], 'never the same gate twice running');
  const up = world(12, 2); make(up, 'tollwarden', 10, 'signalFire', { tollGates: gates }); run(up, 8, { x: 12, y: 10 }); assert.ok(up.hurts.includes('signalFire'), 'the fire reaches the towers');
});

test('the drawings: the Finisher, a half-made thrall (glazed or not), the Tollwarden, the seconds, the pass, the fires and a shelf draw without error, calm under reduced motion', () => {
  const calls = { n: 0 }, ctx: any = new Proxy({}, { get: (_t, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : typeof k === 'string' && /^[a-z]/.test(k) ? (...a: any[]) => { calls.n++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v)); } : undefined, set: () => true });
  for (const state of ['move', 'windup', 'attack']) for (const quiet of [false, true]) { const q = { k: 40, b: 60, u: 30, t: 3.2, flip: 1, e: { reduceMotion: quiet }, state }; drawFinisher(ctx, q); drawTollwarden(ctx, q); drawHalfThrall(ctx, q); drawHalfThrall(ctx, { ...q, e: { reduceMotion: quiet, glazed: true } }); }
  for (const o of [{ kind: 'calcineSecond', id: 'calcine:second:2', state: 'shelved' }, { kind: 'calcineSecond', id: 'calcine:second:0', state: 'shelved' }, { kind: 'calcineSecond', id: 'calcine:second:1', state: 'taken' }, { kind: 'calcineTollPass', state: 'held' }, { kind: 'calcineTollPass', state: 'taken' }, { kind: 'calcineSignalFire', state: 'lit', lift: .68 }, { kind: 'calcineSignalFire', state: 'out', lift: .68 }]) drawCalcineObject(ctx, { x: 5, y: 6, ...o }, 32, 1000, true);
  drawHomeworldPlant(ctx, { kind: 'secondsShelf', x: 4, y: 4, detail: 7, mhPlant: true }, 128, 128, 32);
  assert.ok(calls.n > 60); assert.equal(outdoorSurface('porcelainCourt'), outdoorSurface('porcelainCourt'));
  assert.ok(OUTDOOR);
});
