// Tim, 2026-11-30: the Skylands and Divine Viscera. A dais at every Sky Stair's foot chooses the climb for viscera (an undeclared
// climb rolls as before, the sky gate included); a cleared Skyland runs again harder at the dais by its way out; Ascension Sigils
// are retired (converted to viscera once); new runs are laid out as 3-5 linked floating islands with a chest on the last and
// echoes that drop loot; the Viscera count shows in Supplies, in the Skylands and in a Journal entry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon, skyRoundSpawns } from '../src/game.ts';
import { validActions } from '../src/interactions.ts';
import { generateSkyIslands, generateBespokeArena } from '../src/arenas.ts';
import { mainSource } from "./main-source.ts";
import {
  SKY_DAIS, SKY_ISLES, VISCERA_PAYOUT, visceraPayout, rerunJumpCost, rerunJumps, SKY_ANNEX, SKY_MODES, SKYLANDS, RERUN, VISCERA, VISCERA_GUIDE, rerunCost, rerunId, rerunOffer, skyIslesOf, skyIsleCount, isleOfRound,
  rollSkylandMode, skylandSection, skylandPlan, skylandModeOf, skylandTierOf, ensureSkylands, declareSkyland, withdrawDeclared, stairDaisActions,
  skylandLabel, rerunLabel, visceraGuide, visceraEarned, completeSkyland, beginSkyland, skylandScale,
} from '../src/skylands.ts';

const SEED = 'VISCERA', beasts = { tremorWorm: { slain: 1 }, morphingBlob: { slain: 1 }, mountainTurtle: { slain: 1 }, lightningGiant: { slain: 1 } };
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const overworld = (seed, rx, ry, setup = (s) => s) => { const s = setup(Object.assign(freshSave(), { seed })); s.seed = seed; const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld'); return { g, s }; };
// The stairs of `seed` (placement 2 ground), nearest the start first.
const stairsOf = (seed, want) => { const out = []; for (let r = 6; r < 90 && out.length < want; r++) for (let x = -r; x <= r && out.length < want; x++) for (const y of new Set([r - Math.abs(x), Math.abs(x) - r])) { if (!skylandSection(seed, x, y, 2)) continue; const { g } = overworld(seed, x, y); const st = g.map.objects.find((o) => o.kind === 'skyStair'); if (st) out.push({ rx: x, ry: y, annex: !!st.skyAnnex }); } return out; };
let plain = null; const plainStair = () => plain ||= stairsOf(SEED, 12).find((q) => !q.annex);
// Stand at the stair's door (a skyway's top disc) and climb.
function climbAt(g, s) { const st = g.map.objects.find((o) => o.kind === 'skyStair'); g.player.x = st.x; g.player.y = st.y; if (st.disc) g.skyLevel = st.elev; g.skyAir = null; return g.interact('ascend:0', st.id); }
function atStair(setup = () => {}, mode = null) {
  const { rx, ry } = plainStair(), { g, s } = overworld(SEED, rx, ry, (q) => { q.worldBeasts = JSON.parse(JSON.stringify(beasts)); setup(q); return q; });
  if (mode) { const k = ensureSkylands(s); let run = k.runs + 1; while (rollSkylandMode(SEED, { rx, ry }, run) !== mode) run++; k.runs = run - 1; }
  return { g, s, rx, ry, dais: g.map.objects.find((o) => o.kind === 'visceraAltar' && o.stairDais) };
}
// Fight every round to the end (the harness fells them; the cloud hops you between islands). Returns each round's live foes.
function clearRun(g, s, t0 = 1000) {
  let t = t0; g.player.invulnerableUntil = 1e15; const id = g.areaId(), rounds = [];
  for (let k = 0; k < 20 && !s.consequences.dungeons[id]?.resolved; k++) {
    const live = g.enemies.filter((e) => !e.dead); if (live.length) rounds.push({ isle: g.playerIsle(), foes: live.map((e) => ({ kind: e.kind, echo: e.skyEcho, hp: e.maxHp, loot: e.skyLoot, x: e.x, y: e.y })) });
    for (const e of g.enemies) if (!e.dead) { e.hp = 0; e.dead = true; g.defeatEnemy(e); }
    for (let i = 0; i < 60; i++) { t += 50; g.update(.05, idle, t); }
  }
  return { rounds, t };
}
const reload = (g, now = 5000) => new Game(migrateSave(structuredClone(g.exportSnapshot(now))), now);

test('a dais stands at the foot of every Sky Stair, with its costs and effects written on it, even holding no viscera', () => {
  let n = 0;
  for (const seed of [SEED, 'SKY']) for (const q of stairsOf(seed, 14)) {
    const { g, s } = overworld(seed, q.rx, q.ry), st = g.map.objects.find((o) => o.kind === 'skyStair'), d = g.map.objects.find((o) => o.kind === 'visceraAltar' && o.stairDais);
    assert.ok(d, `a dais at ${seed} ${q.rx},${q.ry}`); n++;
    const foot = g.map.skyDiscs?.[0] || g.map.skyway?.pads?.[0] || st; assert.ok(Math.hypot(d.x - foot.x, d.y - foot.y) <= 6, 'at the foot of the climb');
    const t = g.map.tiles[d.y * 32 + d.x]; assert.ok(t && !t.blocked && !(t.elev > 0), 'on open ground');
    assert.ok(!(g.map.skyDiscs || []).some((c) => Math.hypot(d.x + .5 - c.x, d.y + .5 - c.y) < c.r), 'not under a disc');
    assert.equal('viscera' in s.skylands, false); assert.deepEqual(validActions(d, s), ['declare:rush', 'declare:cloud', 'declare:gauntlet'], 'shown with nothing to pay');
    for (const m of SKY_DAIS.modes) assert.match(d.lore, new RegExp(`${SKY_MODES.names[m]} ${SKY_DAIS.costs[m]}`));
    assert.match(skylandLabel('declare:rush', s), /Choose Divine Challenge · 2 viscera \(you hold 0\)/);
    const again = overworld(seed, q.rx, q.ry).g.map.objects.find((o) => o.stairDais); assert.deepEqual([again.x, again.y, again.id], [d.x, d.y, d.id], 'the same spot every time');
  }
  assert.ok(n >= 20, `${n} stairs`);
  assert.ok(Object.values(SKY_DAIS.costs).every((c) => c >= 1 && c <= 2), 'priced 1-2 viscera');
});

test('paying at the dais chooses the mode and guarantees a fight; the cost is charged once; a choice can be changed or taken back', () => {
  const s = freshSave(); assert.equal(declareSkyland(s, 'rush').ok, false, 'none held'); assert.equal('declared' in s.skylands, false);
  s.skylands.viscera = 3; assert.ok(declareSkyland(s, 'cloud').ok); assert.equal(s.skylands.viscera, 2);
  assert.ok(declareSkyland(s, 'rush').ok, 'switching refunds the first'); assert.equal(s.skylands.viscera, 1); assert.deepEqual(s.skylands.declared, { mode: 'rush', paid: 2 });
  assert.equal(declareSkyland(s, 'rush').ok, false, 'already chosen'); assert.deepEqual(stairDaisActions(s), ['declare:rush', 'declare:cloud', 'declare:gauntlet', 'withdraw']);
  assert.ok(withdrawDeclared(s).ok); assert.equal(s.skylands.viscera, 3); assert.equal('declared' in s.skylands, false);
  for (const mode of SKY_DAIS.modes) {
    // the climb's own roll would be the no-fight sky gate: the paid choice wins
    const { g, s: q, dais } = atStair((x) => { x.skylands = { sigils: 0, best: -1, runs: 0, clears: 0, viscera: 5 }; }, 'gate');
    g.player.x = dais.x; g.player.y = dais.y; const r = g.interact(`declare:${mode}`, dais.id); assert.ok(r.ok, r.message); assert.equal(q.skylands.viscera, 5 - SKY_DAIS.costs[mode]);
    const c = climbAt(g, q); assert.ok(c.ok, c.message); assert.equal(g.area, 'dungeon', 'a fight, not a sky gate'); assert.equal(skylandModeOf(g.areaId()), mode); assert.match(c.message, /As you chose at the dais/);
    assert.equal('declared' in q.skylands, false, 'taken up by the climb'); assert.ok(q.skylands.viscera === 5 - SKY_DAIS.costs[mode], 'charged once');
  }
});

test('an undeclared climb stays random, the sky gate included, at the old weights', () => {
  assert.deepEqual(SKY_MODES.weights, [['rush', 35], ['cloud', 25], ['gauntlet', 25], ['gate', 15]]);
  const seen = {}, N = 20000; for (let r = 1; r <= N; r++) { const m = rollSkylandMode('W', { rx: 7, ry: -3 }, r); seen[m] = (seen[m] || 0) + 1; }
  for (const [m, w] of SKY_MODES.weights) assert.ok(Math.abs(seen[m] / N - w / 100) < .02, `${m}: ${seen[m]}`);
  const { g, s, rx, ry } = atStair(() => {}, 'gate'); const r = climbAt(g, s); assert.ok(r.ok); assert.equal(g.area, 'overworld', 'the sky gate throws you far off'); assert.ok(Math.hypot(g.rx - rx, g.ry - ry) >= SKY_MODES.hop[0] - 1);
  const b = atStair(() => {}, 'cloud'); climbAt(b.g, b.s); assert.equal(skylandModeOf(b.g.areaId()), 'cloud', 'the roll as before');
});

test('Ascension Sigils become Divine Viscera, additively and once', () => {
  const old = { ...freshSave(), seed: 'S' }; old.skylands = { sigils: 7, best: 4, runs: 9, clears: 6, viscera: 2 };
  const a = migrateSave(structuredClone(old)); assert.equal(a.skylands.viscera, 2 + 7 * VISCERA.fromSigils); assert.equal(a.skylands.sigils, 0); assert.equal(a.skylands.sigilsConverted, 7);
  assert.equal(a.skylands.best, 4); assert.equal(a.skylands.runs, 9);
  const b = migrateSave(structuredClone(a)); assert.deepEqual(b.skylands, a.skylands, 'never twice');
  b.skylands.sigils = 3; ensureSkylands(b); assert.equal(b.skylands.viscera, a.skylands.viscera, 'the flag holds even if sigils reappear');
  const none = migrateSave(structuredClone({ ...freshSave(), seed: 'S' })); assert.deepEqual(none.skylands, { sigils: 0, best: -1, runs: 0, clears: 0 }, 'a save without sigils keeps its shape');
  const fresh = freshSave(); fresh.skylands.sigils = 1; fresh.skylands.declared = { mode: 'bogus', paid: 2 }; ensureSkylands(fresh); assert.equal(fresh.skylands.viscera, 3, 'one converted, a broken choice refunded'); assert.equal('declared' in fresh.skylands, false);
  assert.equal(completeSkyland(fresh, 3).sigils, undefined, 'clears pay no sigils');
  assert.ok(/s\.sigils -= t/.test(readFileSync(new URL('../src/skylands.ts', import.meta.url), 'utf8')) === false, 'the stair spends none');
});

test('the Viscera count: in Supplies, in the Skylands, and a Journal entry naming where it comes from and goes', () => {
  const s = freshSave(); s.skylands.viscera = 4; const text = visceraGuide(s);
  assert.match(text, /You hold 4/); assert.equal(VISCERA_GUIDE.title, 'Divine Viscera');
  for (const w of ['any Skyland fight', 'Divine Challenge', 'canyon crater', 'Rite of Ascendancy', 'seed realm', 'shell vault', 'Sky Stair', 'run it again', '1,000 sections', 'forge forms', 'Tesseract refinement']) assert.ok(text.includes(w), w);
  const main = mainSource(), game = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8');
  assert.match(main, /\{id:"viscera",label:VISCERA_GUIDE\.title,text:visceraGuide\(save\)/, 'a Journal entry (Symbols & controls; the Map key rows of release 1319)');
  assert.match(main, /\$\{VISCERA_GUIDE\.title\} ×\$\{visceraHeld\(save\)\}/, 'a Supplies row');
  assert.match(main, /game\.map\?\.skyland \? ` · Viscera \$\{visceraHeld\(save\)\}`/, 'the HUD line in the Skylands');
  assert.equal(game.includes("spend it in the Skylands' Divine Challenge"), false); assert.equal((game.match(/spend it at the Ascension Dais at a Sky Stair's foot/g) || []).length, 3);
});

test('new runs are on islands (v2): 3-5 linked islands, every island, landing, chest and way down reachable on foot, over thousands of maps', () => {
  let maps = 0; const counts = new Set();
  for (const seed of ['A', 'B', 'SKY', 'VISCERA']) for (let i = 0; i < 260; i++) for (const mode of ['rush', 'cloud', 'gauntlet']) {
    const tier = i % 9, id = `skyland:${seed}:${i % 23},${-(i % 17)}:m${mode}:v2:t${tier}:r${i}`, n = skyIsleCount(id, null);
    assert.equal(skyIslesOf(id), 2); assert.ok(n >= 3 && n <= 5); counts.add(n);
    const m = generateSkyIslands(seed, id, { islands: n, layout: SKY_ISLES.layout }); maps++;
    assert.equal(m.skyIsles.length, n); assert.ok(m.diagnostic.reachable, id);
    assert.equal(m.width * m.height, (SKY_ISLES.layout.cols * SKY_ISLES.layout.cell + 2 * SKY_ISLES.layout.pad) * (SKY_ISLES.layout.rows * SKY_ISLES.layout.cell + 2 * SKY_ISLES.layout.pad), 'a bounded map');
    // an independent walk: base movement only (open tiles, four ways)
    const W = m.width, seen = new Uint8Array(m.tiles.length), q = [m.entry.y * W + m.entry.x]; seen[q[0]] = 1;
    for (let k = 0; k < q.length; k++) { const x = q[k] % W, y = (q[k] / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W + x + dx; if (x + dx < 0 || x + dx >= W || !m.tiles[j] || seen[j] || m.tiles[j].blocked) continue; seen[j] = 1; q.push(j); } }
    for (const p of [...m.skyIsles, ...m.skyIsles.map((v) => v.landing), ...m.objects]) assert.ok(seen[p.y * W + p.x], `${id}: ${p.id || p.k} reachable`);
    for (const v of m.skyIsles) { assert.ok(v.open.length >= 12, 'room to fight'); assert.ok(v.open.every((t) => m.tiles[t.y * W + t.x].skyIsle === v.k)); }
    assert.ok(m.objects.some((o) => o.skyChest) && m.objects.some((o) => o.skyFinal) && m.objects.some((o) => o.id === 'arena-exit'));
    const last = m.skyIsles[n - 1], chest = m.objects.find((o) => o.skyChest); assert.equal(m.tiles[chest.y * W + chest.x].skyIsle, last.k, 'the chest on the last island');
  }
  assert.ok(maps >= 3000, `${maps} maps`); assert.deepEqual([...counts].sort(), [3, 4, 5]);
  assert.deepEqual(generateSkyIslands('A', 'skyland:A:1,2:mrush:v2:t0:r1', { islands: 4, layout: SKY_ISLES.layout }), generateSkyIslands('A', 'skyland:A:1,2:mrush:v2:t0:r1', { islands: 4, layout: SKY_ISLES.layout }), 'deterministic');
});

test('old runs (no :v2) keep the single arena, byte for byte; new climbs are v2, the annex keeps its skyways', () => {
  for (const id of ['skyland:S:3,1:t0:r1', 'skyland:S:3,1:mrush:t2:r4', 'skyland:S:3,1:mannexb:t0:r2']) {
    assert.equal(skyIslesOf(id), 1); const s = freshSave(); s.seed = 'S'; const m = generatePinnedDungeon(s, id); assert.equal(m.skyIsles, undefined); assert.equal(m.width, 36); assert.equal(m.height, 30);
    assert.equal(m.tiles.length, generateBespokeArena('S', id, { kind: 'temporary' }).tiles.length, 'the 571 arena');
  }
  // The same digest the code before islands produced for these run ids (computed from main at 3f7bb864d): 126 old runs, every mode.
  const digest = createHash('sha256'); let ids = 0;
  for (const seed of ['SKY', 'VISCERA', 'G1']) for (let r = 1; r <= 6; r++) for (const id of [`skyland:${seed}:${r * 3},${-r}:t${r % 3}:r${r}`, ...['rush', 'cloud', 'gauntlet', 'annexa', 'annexb', 'annexc'].map((m) => `skyland:${seed}:${r * 3},${-r}:m${m}:t${r % 4}:r${r}`)]) {
    const q = freshSave(); q.seed = seed; q.worldBeasts = { tremorWorm: { slain: 1 }, lightningGiant: { slain: 2 } }; const m = generatePinnedDungeon(q, id); ids++;
    digest.update(JSON.stringify([id, m.width, m.height, m.tiles, m.objects, m.enemySpawns, m.skyPlan, m.name, m.entry, m.objective]));
  }
  assert.equal(ids, 126); assert.equal(digest.digest('hex'), '0711f84ab1e25ca65d740aad712c4a7f7fc154e05a429b0e6f12aadd3428d8a9', 'old runs regenerate byte for byte');
  assert.equal(skylandPlan('skyland:S:3,1:mrush:t9:r4', { worldBeasts: beasts }).length, SKY_MODES.rushRounds.length, 'an old run gains no Ascension rounds');
  const s = freshSave(); s.seed = 'S'; const b = beginSkyland(s, { rx: 4, ry: 2 }, 0, 'rush'); assert.match(b.id, /:mrush:v3:t0:r1$/); // 2026-12-26: new climbs are named :v3 (the grand islands, SKY_GRAND)
  const a = beginSkyland(s, { rx: 4, ry: 2 }, 0, 'annexa'); assert.match(a.id, /:mannexa:t0:r2$/);
  const gate = beginSkyland(s, { rx: 4, ry: 2 }, 0, 'gate'); assert.ok(gate.gate);
});

test('islands in play: a fight per island, the cloud hops you on, the chest opens once on the last island, echoes drop loot', () => {
  const { g, s } = atStair(() => {}, 'rush'); assert.ok(climbAt(g, s).ok); const id = g.areaId(), n = g.map.skyIsles.length;
  assert.equal(skyIslesOf(id), SKY_ISLES.version); assert.match(g.map.name, new RegExp(`${n} islands`)); assert.equal(g.playerIsle(), 0, 'you arrive on the first island'); // 2026-12-26: v3
  const chest = g.map.objects.find((o) => o.skyChest); assert.equal(chest.state, 'sealed'); g.player.x = chest.x; g.player.y = chest.y; assert.equal(g.interact('open', chest.id).ok, false, 'sealed until cleared');
  g.player.x = g.map.entry.x; g.player.y = g.map.entry.y - 1;
  const items = s.inventory.length, counter = s.dropCounter, { rounds } = clearRun(g, s);
  assert.equal(s.consequences.dungeons[id].resolved, true); assert.equal(rounds.length, g.map.skyPlan.length);
  rounds.forEach((r, i) => { const k = isleOfRound(i, rounds.length, n); assert.equal(r.isle, k, `round ${i} fought on island ${k}`); for (const f of skyRoundSpawns(g.map, id, i, g.map.skyBoss)) assert.equal(g.map.tiles[f.y * g.map.width + f.x].skyIsle, k, 'placed on its island'); });
  const echoes = rounds.flatMap((r) => r.foes).filter((f) => f.echo); assert.ok(echoes.length >= 3 && echoes.every((f) => f.loot === SKY_ISLES.echoLoot.items));
  assert.ok(s.dropCounter - counter >= echoes.length, 'every echo dropped loot');
  assert.equal(chest.state, 'closed'); g.player.x = chest.x; g.player.y = chest.y; const before = s.dropCounter; const r = g.interact('open', chest.id); assert.ok(r.ok, r.message);
  assert.equal(s.dropCounter - before, SKY_ISLES.chest.items, 'Ascension 0 pays the base items'); assert.equal(g.interact('open', chest.id).ok, false, 'once');
  const back = reload(g); const c2 = back.map.objects.find((o) => o.skyChest); assert.equal(c2.state, 'used', 'a reload does not refill it'); back.player.x = c2.x; back.player.y = c2.y; assert.equal(back.interact('open', c2.id).ok, false);
  assert.ok(s.inventory.length >= items);
});

test('a paid rerun is harder, with more islands and better rewards, and is charged once', () => {
  assert.equal(rerunCost(1), RERUN.cost[0]); assert.ok(RERUN.cost.every((c, i) => i === 0 || c >= RERUN.cost[i - 1]), 'never cheaper higher up'); assert.equal(RERUN.cost.length, SKYLANDS.maxTier);
  assert.equal(rerunId('skyland:S:3,-1:mrush:v2:t0:r1', 5), 'skyland:S:3,-1:mrush:v3:t1:r5'); assert.equal(rerunId('skyland:S:3,-1:mcloud:t2:r1', 5), 'skyland:S:3,-1:mcloud:v3:t3:r5'); // 2026-12-26: a rerun is a new run, named :v3
  const { g, s } = atStair(() => {}, 'rush'); climbAt(g, s); const id0 = g.areaId(), hp0 = g.enemies.filter((e) => !e.dead)[0].maxHp; let { t } = clearRun(g, s);
  const dais = g.map.objects.find((o) => o.exitDais); assert.ok(dais, 'a dais by the way out'); assert.deepEqual(validActions(dais, s).slice(0, 2), ['rerun:0', 'rerun:1'], 'and it offers the reruns first');
  const down = g.map.objects.find((o) => o.skyFinal); assert.ok(Math.hypot(dais.x - down.x, dais.y - down.y) < 4, 'beside the last island\'s way down');
  g.player.x = dais.x; g.player.y = dais.y; s.skylands.viscera = 0; assert.equal(g.interact('rerun', dais.id).ok, false, 'not without the viscera'); assert.equal(g.areaId(), id0);
  s.skylands.viscera = 10; const r = g.interact('rerun', dais.id); assert.ok(r.ok, r.message); assert.equal(s.skylands.viscera, 10 - rerunCost(1) - 0, 'charged once');
  const id1 = g.areaId(); assert.equal(skylandTierOf(id1), 1); assert.equal(skylandModeOf(id1), 'rush'); assert.equal(s.consequences.dungeons[id0], undefined, 'the cleared run is dropped');
  assert.deepEqual(s.session.dungeonReturn ? Object.keys(s.session.dungeonReturn).length > 0 : false, true, 'the stair\'s way back is kept');
  // holding viscera, the Divine Challenge waits on its start dais; begin it
  assert.ok(g.beginSkyChallenge().ok); const hp1 = g.enemies.filter((e) => !e.dead)[0].maxHp; assert.ok(hp1 > hp0, `stronger: ${hp0} → ${hp1}`);
  assert.ok(skylandScale(1).hp > skylandScale(0).hp);
  const r0 = completeSkyland(freshSave(), 0), r6 = completeSkyland(freshSave(), 6); assert.ok(r6.marks > r0.marks && r6.weaponSphere + r6.armorSphere > r0.weaponSphere + r0.armorSphere, 'richer clears');
  assert.ok(visceraEarned({}, 6) > visceraEarned({}, 0), 'a harder Divine Challenge pays more viscera');
  assert.ok(skyIsleCount('skyland:S:1,1:mrush:v2:t6:r1') > skyIsleCount('skyland:S:1,1:mrush:v2:t0:r1'), 'more islands higher up');
  const C = SKY_ISLES.chest; assert.ok(Math.min(C.maxItems, C.items + Math.floor(6 / C.perTiers)) > C.items, 'a fuller chest');
  // and again, while it can be paid
  const before = s.skylands.viscera; ({ t } = clearRun(g, s, t)); const d2 = g.map.objects.find((o) => o.exitDais); g.player.x = d2.x; g.player.y = d2.y;
  assert.ok(g.interact('rerun', d2.id).ok); assert.equal(skylandTierOf(g.areaId()), 2); assert.ok(s.skylands.viscera < before + 5);
  const cap = freshSave(); cap.skylands.viscera = 99; assert.equal(rerunOffer(cap, `skyland:S:1,1:mrush:v2:t${SKYLANDS.maxTier}:r1`).ok, false, 'no higher than the cap');
  assert.equal(rerunOffer(cap, 'skyland:S:1,1:mannexc:t0:r1').ok, false, 'the annex is not rerun');
});

test('save and resume: on the stair dais, mid-climb, mid-Skyland on an island, after the clear, and after a rerun', () => {
  // on the dais, a choice paid
  const { g, s, dais } = atStair((x) => { x.skylands = { sigils: 0, best: -1, runs: 0, clears: 0, viscera: 4 }; }, 'gate');
  g.player.x = dais.x; g.player.y = dais.y; assert.ok(g.interact('declare:cloud', dais.id).ok);
  let h = reload(g); assert.deepEqual(h.save.skylands.declared, { mode: 'cloud', paid: 1 }); assert.equal(h.save.skylands.viscera, 3);
  assert.ok(h.map.objects.some((o) => o.stairDais), 'the dais is there after a reload');
  // mid-climb (on the discs): the choice waits
  const st = h.map.objects.find((o) => o.kind === 'skyStair'); if (st.disc) { h.player.x = st.x; h.player.y = st.y; h.skyLevel = Math.max(1, st.elev - 1); }
  h = reload(h); assert.equal(h.save.skylands.declared?.mode, 'cloud');
  assert.ok(climbAt(h, h.save).ok); assert.equal(skylandModeOf(h.areaId()), 'cloud'); const id = h.areaId();
  // mid-Skyland: clear the first island, hop, and save on the second island with its round half fought
  let t = 1000; const step = (gg, n) => { for (let i = 0; i < n; i++) { t += 50; gg.update(.05, idle, t); } };
  h.player.invulnerableUntil = 1e15; for (const e of h.enemies) { e.hp = 0; e.dead = true; h.defeatEnemy(e); } step(h, 60);
  assert.equal(h.playerIsle(), 1, 'hopped to island 2'); const live = h.enemies.filter((e) => !e.dead); assert.ok(live.length >= 2);
  live[0].hp = 0; live[0].dead = true; h.defeatEnemy(live[0]);
  const wave = h.save.consequences.dungeons[id].skyWave, tiles = JSON.stringify(h.map.tiles);
  const back = reload(h, t); assert.equal(back.areaId(), id); assert.equal(JSON.stringify(back.map.tiles), tiles, 'the same islands');
  assert.equal(back.save.consequences.dungeons[id].skyWave, wave); assert.equal(back.playerIsle(), 1, 'on the same island');
  assert.deepEqual(back.enemies.filter((e) => !e.dead).map((e) => e.id).sort(), live.slice(1).map((e) => e.id).sort(), 'the round as it was left: the fallen stay down');
  // finish after the reload; the reward is paid once
  const clears = back.save.skylands.clears; const r = clearRun(back, back.save, t); t = r.t; assert.equal(back.save.consequences.dungeons[id].resolved, true); assert.equal(back.save.skylands.clears, clears + 1);
  const paid = back.save.skylands.viscera, after = reload(back, t); assert.equal(after.save.skylands.clears, clears + 1, 'not paid again'); assert.equal(after.save.skylands.viscera, paid, 'nor its viscera'); step(after, 60); assert.equal(after.save.skylands.viscera, paid); assert.ok(after.map.objects.some((o) => o.exitDais), 'the dais by the way out is there again');
  assert.equal(after.map.objects.find((o) => o.skyChest).state, 'closed'); assert.equal(after.enemies.filter((e) => !e.dead).length, 0, 'nothing comes back');
  // a rerun, then a reload
  after.save.skylands.viscera = 5; const d = after.map.objects.find((o) => o.exitDais); after.player.x = d.x; after.player.y = d.y; assert.ok(after.interact('rerun', d.id).ok);
  const id2 = after.areaId(), again = reload(after, t + 100); assert.equal(again.areaId(), id2); assert.equal(again.save.skylands.viscera, 5 - rerunCost(1)); assert.ok(again.enemies.some((e) => !e.dead));
});

test('bounded: islands, foes a round and the map stay within fixed limits at every Ascension and pact', () => {
  for (const mode of ['rush', 'cloud', 'gauntlet']) for (let t = 0; t <= SKYLANDS.maxTier; t++) for (const pact of [null, { round: 3 }, { lighten: 1 }, { might: 5, reroll: 9 }]) {
    const id = `skyland:S:1,1:m${mode}:v2:t${t}:r1`, plan = skylandPlan(id, { worldBeasts: beasts }, 'x', pact), n = skyIsleCount(id, null);
    assert.ok(n >= SKY_ISLES.count[0] && n <= SKY_ISLES.count[1]); assert.ok(plan.every((w) => w.count <= SKY_ISLES.maxFoes)); assert.ok(plan.length <= 6 + 3, `${plan.length} rounds`); // the longest plan (a gauntlet at Ascension 6+) and a full pact
    plan.forEach((_, i) => { const k = isleOfRound(i, plan.length, n); assert.ok(k >= 0 && k < n); }); assert.equal(isleOfRound(plan.length - 1, plan.length, n), n - 1, 'the last round on the last island');
  }
  const src = readFileSync(new URL('../src/arenas.ts', import.meta.url), 'utf8'); assert.ok(!/new Map\(|setInterval/.test(src.slice(src.indexOf('export function generateSkyIslands'))), 'no caches kept');
  const { g, s } = atStair(() => {}, 'gauntlet'); climbAt(g, s); let most = 0, t = 1000; g.player.invulnerableUntil = 1e15;
  for (let k = 0; k < 20 && !s.consequences.dungeons[g.areaId()]?.resolved; k++) { most = Math.max(most, g.enemies.filter((e) => !e.dead).length); for (const e of g.enemies) if (!e.dead) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } for (let i = 0; i < 60; i++) { t += 50; g.update(.05, idle, t); } }
  assert.ok(most <= SKY_ISLES.maxFoes, `${most} at once`); assert.ok(g.enemies.length <= 40, `${g.enemies.length} kept in all`);
});

test('the rerun dais jumps several Ascensions at once, priced as the sum of the tiers it passes, offering only what you can pay', () => {
  assert.equal(rerunJumpCost(0, 3), rerunCost(1) + rerunCost(2) + rerunCost(3)); assert.equal(rerunJumpCost(4, 2), rerunCost(5) + rerunCost(6));
  const q = freshSave(), id = 'skyland:S:1,1:mrush:v2:t0:r1'; q.skylands.viscera = 0; assert.deepEqual(rerunJumps(q, id), [], 'nothing it cannot pay');
  q.skylands.viscera = 3; assert.deepEqual(rerunJumps(q, id), [0, 1, 2, 3]); q.skylands.viscera = 4; assert.deepEqual(rerunJumps(q, id), [0, 1, 2, 3], '+4 costs 5'); q.skylands.viscera = 5; assert.deepEqual(rerunJumps(q, id), [0, 1, 2, 3, 4]);
  q.skylands.viscera = 999; assert.equal(rerunJumps(q, id).length, SKYLANDS.maxTier + 1, '+0 and up to the cap of 20'); assert.deepEqual(rerunJumps(q, `skyland:S:1,1:mrush:v2:t18:r1`), [0, 1, 2]);
  assert.match(skylandLabel('offer:might', q), /viscera/); assert.equal(rerunOffer(q, id, true, 21).ok, false);
  const { g, s } = atStair(() => {}, 'cloud'); climbAt(g, s); clearRun(g, s); const dais = g.map.objects.find((o) => o.exitDais);
  s.skylands.viscera = rerunJumpCost(0, 3); assert.deepEqual(validActions(dais, s).filter((a) => a.startsWith('rerun')), ['rerun:0', 'rerun:1', 'rerun:2', 'rerun:3'], 'listed with what you hold');
  assert.match(dais.lore, new RegExp(`\\+3: costs ${rerunJumpCost(0, 3)}, a clear pays ${visceraPayout('cloud', 3)}`), 'prices written on it');
  g.player.x = dais.x; g.player.y = dais.y; assert.equal(g.interact('rerun:4', dais.id).ok, false, 'not beyond the viscera held');
  const r = g.interact('rerun:3', dais.id); assert.ok(r.ok, r.message); assert.equal(skylandTierOf(g.areaId()), 3, 'three Ascensions in one jump'); assert.equal(s.skylands.viscera, 0, 'the sum, charged once');
  assert.equal(skyIsleCount(g.areaId(), s), g.map.skyIsles.length); // 2026-12-29: with the save, whose history carries the run's stamp (skylands.ts SKY_WAVES)
});

test('a paid choice never overrides a Deep Annex stair: the annex climbs its own skyways and the choice waits for an ordinary stair', () => {
  let annex = null; for (const seed of [SEED, 'SKY', 'ANNEX', 'A2']) { annex = stairsOf(seed, 40).find((q) => q.annex); if (annex) { annex.seed = seed; break; } }
  assert.ok(annex, 'an annex stair to climb');
  const { g, s } = overworld(annex.seed, annex.rx, annex.ry, (q) => { q.skylands = { sigils: 0, best: -1, runs: 0, clears: 0, viscera: 4 }; return q; });
  const dais = g.map.objects.find((o) => o.stairDais); assert.ok(dais, 'the annex stair has its dais too');
  g.player.x = dais.x; g.player.y = dais.y; assert.ok(g.interact('declare:rush', dais.id).ok); assert.equal(s.skylands.viscera, 2);
  const r = climbAt(g, s); assert.ok(r.ok, r.message); assert.equal(skylandModeOf(g.areaId()), SKY_ANNEX.floors[0], 'its own first skyway'); assert.match(r.message, /waits for an ordinary Sky Stair/);
  assert.deepEqual(s.skylands.declared, { mode: 'rush', paid: 2 }, 'held, not spent'); assert.equal(s.skylands.viscera, 2);
  const { rx, ry } = plainStair(), h = new Game(migrateSave(structuredClone(s)), 0); Object.assign(h.save.session, {}); h.save.session.activeDungeonId = null; h.area = 'overworld'; h.rx = rx; h.ry = ry; h.loadArea('overworld');
  assert.ok(climbAt(h, h.save).ok); assert.equal(skylandModeOf(h.areaId()), 'rush', 'the next ordinary stair takes it up'); assert.equal('declared' in h.save.skylands, false); assert.equal(h.save.skylands.viscera, 2);
});

test('every clear pays viscera that grows with the Ascension; once; net-positive after the rerun from Ascension 2; jumps pay more a clear', () => {
  assert.deepEqual(VISCERA_PAYOUT, { base: 2, perAscension: 1, modeMult: { rush: 1.5, gauntlet: 1.5, annexc: 1.5, cloud: 1 } });
  const want = { cloud: { 0: 2, 3: 5, 5: 7, 10: 12, 15: 17, 20: 22 }, rush: { 0: 3, 3: 7, 5: 10, 10: 18, 15: 25, 20: 33 } };
  for (const [mode, row] of Object.entries(want)) for (const [t, v] of Object.entries(row)) assert.equal(visceraPayout(mode, Number(t)), v, `${mode} A${t}`);
  assert.equal(visceraPayout('gauntlet', 10), visceraPayout('rush', 10)); assert.equal(visceraPayout('gate', 10), 0, 'a sky gate pays nothing'); assert.equal(visceraPayout('annexa', 5), 0);
  assert.equal(visceraPayout('rush', 5, { might: 2, round: 1 }), 13, 'a pact on top'); assert.equal(visceraPayout('cloud', 5, { might: 2 }), 7, 'the pact is the Divine Challenge\'s');
  for (const mode of ['rush', 'cloud', 'gauntlet']) for (let t = 2; t <= SKYLANDS.maxTier; t++) {
    assert.ok(visceraPayout(mode, t) > rerunCost(t), `${mode} A${t}: pays ${visceraPayout(mode, t)}, its step cost ${rerunCost(t)}`);
    for (let k = 2; t - k >= 0; k++) assert.ok(visceraPayout(mode, t) > visceraPayout(mode, t - k + 1), 'a bigger jump pays more each clear'); }
  // in play: a cloud hold now pays, once
  const { g, s } = atStair(() => {}, 'cloud'); climbAt(g, s); const v0 = s.skylands.viscera || 0; const { t } = clearRun(g, s);
  assert.equal(s.skylands.viscera, v0 + visceraPayout('cloud', 0)); assert.equal(s.consequences.dungeons[g.areaId()].skyEarned, visceraPayout('cloud', 0));
  for (let i = 0; i < 40; i++) g.update(.05, idle, t + 50 * i); assert.equal(s.skylands.viscera, v0 + visceraPayout('cloud', 0), 'once');
  const dais = g.map.objects.find((o) => o.exitDais); assert.match(dais.lore, new RegExp(`This clear paid ${visceraPayout('cloud', 0)}`)); assert.match(dais.lore, /\+1: costs 1, a clear pays 3/);
  assert.match(rerunLabel(s, g.areaId(), 1), /costs 1, a clear pays 3/);
});

test('+0: the same Ascension again for its own tier\'s price (the first tier\'s at Ascension 0), paid once, paying that Ascension; the only option at Ascension 20', () => {
  assert.equal(rerunJumpCost(0, 0), rerunCost(1)); assert.equal(rerunJumpCost(7, 0), rerunCost(7)); assert.equal(rerunJumpCost(20, 0), rerunCost(20));
  assert.equal(rerunId('skyland:S:3,-1:mcloud:v2:t7:r1', 9, 0), 'skyland:S:3,-1:mcloud:v3:t7:r9'); // 2026-12-26: named :v3
  const top = freshSave(), id20 = `skyland:S:1,1:mrush:v2:t${SKYLANDS.maxTier}:r1`; top.skylands.viscera = 99; assert.deepEqual(rerunJumps(top, id20), [0], 'the only option at Ascension 20');
  assert.ok(rerunOffer(top, id20, true, 0).ok); assert.match(rerunLabel(top, id20, 0), new RegExp(`same Ascension · Ascension 20 · costs ${rerunCost(20)}, a clear pays ${visceraPayout('rush', 20)}`));
  top.skylands.viscera = rerunCost(20) - 1; assert.deepEqual(rerunJumps(top, id20), [], 'not without its price');
  const { g, s } = atStair(() => {}, 'cloud'); climbAt(g, s); let { t } = clearRun(g, s); const id0 = g.areaId(), dais = g.map.objects.find((o) => o.exitDais);
  s.skylands.viscera = 1; assert.deepEqual(validActions(dais, s).filter((a) => a.startsWith('rerun')), ['rerun:0', 'rerun:1']); assert.match(dais.lore, /\+0 \(the same Ascension\): costs 1/);
  g.player.x = dais.x; g.player.y = dais.y; const r = g.interact('rerun:0', dais.id); assert.ok(r.ok, r.message);
  assert.notEqual(g.areaId(), id0, 'a new run'); assert.equal(skylandTierOf(g.areaId()), 0, 'the same Ascension'); assert.equal(s.skylands.viscera, 0, 'charged once');
  const before = s.skylands.viscera; ({ t } = clearRun(g, s, t)); assert.equal(s.skylands.viscera, before + visceraPayout('cloud', 0), 'pays that Ascension');
  for (let i = 0; i < 40; i++) g.update(.05, idle, t + 50 * i); assert.equal(s.skylands.viscera, before + visceraPayout('cloud', 0), 'once');
});
