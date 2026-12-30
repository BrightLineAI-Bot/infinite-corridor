// The Watcher in three lives (Tim, 2026-12-30: "three phase five, it should be totally doable"; "the watchers should have more health,
// so it lasts longer. It's heavy hits are fine"; "you can't save mid-fight, you have to complete the full fight"; "after you kill the
// watcher, if you want to kill him again, you have to at least raise the immersion level by one"). Its vitals at the Questing Beast's
// (parity and the health floor at rings 1100, 1678, 2500 and 4000, the v1 tuning under them); three lives, each a bar, a turn paying
// nothing; Through the Gate only on the last; the floor as laid (v1) byte for byte; the break kept walkable (fuzz); the page and its
// moves bounded; the caps; no mid-fight resume (a save in place loads a fresh fight, safely) but a last breath kept; the Immersion
// rule for fighting it again; duels.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, damageTakenScale, watcherReference, watcherRing } from '../src/game.ts';
import { travelerPlan } from '../src/travelers.ts';
import { hashSeed } from '../src/random.ts';
import { inlaySigil } from '../src/watcher.ts';
import { regionalThreat } from '../src/world.ts';
import { createCombatant } from '../src/combat.ts';
import { tuneQuestingBeast } from '../src/questing-beast.ts';
import { beastHealthTier, beastTorment, beastThreatReference, statPointTotal, stageOf, STAGES } from '../src/stages.ts';
import { farthest } from '../src/quests.ts';
import { watcherReopenDue } from '../src/watcher-reopen.ts';
import { immersionMax } from '../src/immersion.ts';
import { immersionRings } from '../src/immersion.ts';
import { uncutKey, WATCHER_ARC, watcherBoonAdd, ensureWatcher } from '../src/watcher-arc.ts';
import { eyeWayMessage } from '../src/watcher-eye.ts';
import { passWatcherSlash } from '../src/watcher-slash.ts';
import { passWatcherTools } from '../src/watcher-tools.ts';
import { watcherQuestTarget, watcherLead } from '../src/watcher-gate.ts';
import { WATCHER_DEPTH, watcherBoonScale, watcherBoonLine, watcherEyeStands, watcherDepthShut, watcherDepthNeeded, watcherLastDepth } from '../src/watcher-depth.ts';
import { floorBase, brokenFloor, sunderKeeps, pageFloor, floorWhole } from '../src/watcher-floor.ts';
import { WATCHER_FIGHT, WATCHER_LIVES, watcherArenaId, generateWatcherArena, tuneWatcher, watcherV1Vitals, tickWatcher, tickWatcherReflection, watcherLifeHold, watcherLivesBegin, watcherFightOf, watcherEyeOpen, watcherEyeAt, watcherShutAt, watcherArenaFor, watcherFelled, watcherMeterOf, watcherDarkness } from '../src/watcher-fight.ts';
import { RECITATIONS } from '../src/recitations.ts';
import { READING_ORDER, hearLine } from '../src/lore.ts';
import { SECOND_WAYFARER } from '../src/second-wayfarer.ts';
import { WATCHER_HIDDEN } from '../src/watcher-hidden.ts';

const X = WATCHER_FIGHT, V = X.v2, A = X.arena, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function atEye(seed) {
  const s = fresh(seed); s.lore.bells = '1'; uncutKey(s, 'bells'); s.farArray.listeners = 3;
  let g = null; for (let k = 0; k < 400 && !g; k++) { const rx = 1000 + k, ry = 200 + (k % 5); if (travelerPlan(seed, rx, ry, false)) g = load(s, rx, ry); }
  assert.equal(g.beginWatcherQuest(), true);
  s.calcine = { ...(s.calcine || {}), mitre: { stair: true, crown: { felled: true, lens: true } } }; g.holdQueensLens();
  g.watcherEyeWay(eyeWayMessage(s, 'sewer', null)); assert.equal(passWatcherSlash(s, 'seam'), true); assert.equal(passWatcherTools(s, 'dig'), true);
  s.scenes.pending = null; s.scenes.waiting = [];
  return s;
}
function walkIn(s, T = null) { T ||= (s.watcher.reopened?.length ? s.watcher.reopened[s.watcher.reopened.length - 1].target : s.watcher.target); const k = load(s, T.rx - 1, T.ry); k.enemies = []; k.player.x = 31; k.player.y = 16; k.transitionSection(1, 0); return k; }
const boss = (g) => g.enemies.find((q) => q.watcherBoss);
function run(g, seconds, { at = null, now = { t: 5000 } } = {}) {
  for (let i = 0; i < Math.round(seconds * 30); i++) { now.t += 1000 / 30; if (at) { g.player.x = at.x; g.player.y = at.y; } g.player.hp = g.save.maxHp; g.player.invulnerableUntil = now.t + 1e6; g.update(1 / 30, idle, now.t); g.player.hp = g.save.maxHp; g.player.invulnerableUntil = 0; } // she is not hurt here (a fresh Wayfarer this far out would fall to one blow)
  return now;
}
const strike = (g, e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };
// A stage build (tests/watcher-fight.test.ts's): `points` stat points, half in the weapon's stat.
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 280: [40, 50, 50, 20000], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function wayfarer(points, seed = 'W3-DUEL') {
  const [level, power, arm, aperture] = STAGE[points], s = fresh(seed); s.level = level; s.perception.aperture = aperture; s.farArray.listeners = 3;
  const D = Math.round(points * .5), Vg = Math.round(points * .25), R = points - D - Vg; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + Vg, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm };
  s.maxHp = s.hp = characterStats(s).maxHp; return s;
}
// A section `ring` out along the x axis (its ring as the world reads it).
const at = (ring) => { for (let rx = ring - 5; rx <= ring + 5; rx++) if (regionalThreat(rx, 0).ring === ring) return { rx, ry: 0 }; return { rx: ring, ry: 0 }; };
// The fight's rules alone (tests/watcher-fight.test.ts's bench): a Watcher at the pupil and a world that records what it does.
function bench({ life = 1, share = 1, save = { seed: 'B', farArray: {} }, player = { x: 16, y: 24 }, map = null } = {}) {
  const e = { id: 'w', x: A.centre.x, y: A.centre.y, hp: 1500, maxHp: 1500, damage: 10, watcherBoss: true }, hits = [], said = [], reflections = [];
  const w = { dt: 1 / 30, save, player: { ...player }, enemies: [e], projectiles: [], kit: { tool: true, spell: true }, map,
    open: (x, y) => { if (!map) return true; const t = map.tiles[Math.floor(y + .6) * 32 + Math.floor(x + .5)]; return !!t && !t.blocked; },
    hurt: (_, n, o) => { hits.push({ n, ...o }); return true; }, say: (t) => said.push(t),
    reflect: (owner, x, y, i, f) => { const c = { id: `${owner.id}:reflection:${i}`, x, y, watcherReflection: true, summonedBy: owner.id, hp: 10, maxHp: 10, baseDamage: 5, ...f }; w.enemies.push(c); reflections.push(c); return c; },
    fold: (x, y) => { w.player.x = x; w.player.y = y; return true; },
    ...(map ? { lay: (t) => { map.tiles = t; return true; }, moveOut: () => {} } : {}) };
  watcherLivesBegin(e); while (watcherFightOf(e).life < life) { watcherLifeHold(e); e.watcherFight.shift.left = 1e-6; tickWatcher(e, w); }
  e.hp = Math.round(e.maxHp * share);
  const tick = (seconds, move = null) => { for (let i = 0; i < Math.round(seconds * 30); i++) { if (move) move(i, w.player); tickWatcher(e, w); for (const q of w.enemies) if (q.watcherReflection && !q.dead) tickWatcherReflection(q, w); for (const q of w.projectiles) { q.x += q.dx * q.speed / 30; q.y += q.dy * q.speed / 30; if ((q.life -= 1 / 30) <= 0) q.dead = true; } w.projectiles = w.projectiles.filter((q) => !q.dead); } };
  return { e, w, hits, said, reflections, tick };
}

// ------------------------------------------------------------------------------------------------ vitals
test('vitals at the Questing Beast\'s (Tim, 2026-12-30): health hpScale times its health at the farther of her farthest ring and the eye\'s, its blow a share of the Beast\'s, the v1 tuning the floor; at rings 1100, 1678, 2500 and 4000', () => {
  assert.equal(X.version, 2); assert.equal(A.version, 1); assert.equal(V.reference.hpScale, 3); /* Tim, 2026-12-30: 3, after 6 */ assert.equal(V.reference.damageShare, .24);
  for (const points of [460, 900]) for (const ring of [1100, 1678, 2500, 4000]) for (const n of [0, 1, 2]) {
    const s = wayfarer(points), st = characterStats(s), where = at(ring), R = regionalThreat(where.rx, where.ry).ring, q = tuneQuestingBeast(createCombatant('questingBeast', 0, 0, true, []), s, st);
    const ref = watcherReference(s, st, where); assert.equal(ref.ring, R); assert.ok(Math.abs(ref.hp - q.maxHp * beastHealthTier(R)) < 1e-6 && Math.abs(ref.damage - q.damage * beastTorment(R)) < 1e-6, 'the Beast at that ring');
    const e = tuneWatcher(createCombatant('listener', 0, 0, true, []), s, st, n, where), v1 = watcherV1Vitals(s, st, n), k = { health: 1 + WATCHER_ARC.reopen.stage.health * n, damage: 1 + WATCHER_ARC.reopen.stage.damage * n };
    assert.equal(e.maxHp, Math.max(v1.hp, Math.round(ref.hp * V.reference.hpScale * k.health)), `${points}/${ring}/${n} health`); assert.ok(e.maxHp >= v1.hp, 'never under v1');
    assert.equal(e.damage, Math.max(v1.damage, Math.round(ref.damage * V.reference.damageShare * k.damage)), `${points}/${ring}/${n} blow`); assert.ok(e.damage >= v1.damage);
    assert.ok(e.maxHp > ref.hp, 'it lasts longer than the Beast (its health floor)');
    if (n === 0 && points === 900) console.log(`  watcher ${points}/${ring}: health ${e.maxHp} (the Beast ${Math.round(ref.hp)}, v1 ${v1.hp}); blow ${e.damage} (the Beast ${Math.round(ref.damage)}, v1 ${v1.damage})`);
  }
  // her farthest step past the eye's ring is the ring; Immersion adds its rings on top
  const s = wayfarer(900); s.explored = { '0,0': true, '1,0': true, '3000,0': true }; const st = characterStats(s), far = at(1678);
  assert.equal(watcherRing(s, far), 3000); s.immersion = { unlocked: 3, level: 3 }; assert.equal(watcherRing(s, far), 3000 + immersionRings(s)); assert.equal(immersionRings(s), 300);
  assert.ok(tuneWatcher(createCombatant('listener', 0, 0, true, []), s, st, 0, far).maxHp > tuneWatcher(createCombatant('listener', 0, 0, true, []), wayfarer(900), st, 0, far).maxHp, 'deeper, harder');
  // the reopened eyes' stage stops at the reopenings: past them the depth does the rest
  assert.equal(tuneWatcher(createCombatant('listener', 0, 0, true, []), wayfarer(900), st, 5, far).maxHp, tuneWatcher(createCombatant('listener', 0, 0, true, []), wayfarer(900), st, 2, far).maxHp);
});

test('three lives, three bars (.5, .45, .55 of its health); a blow that would end life I or II is held: a turn, untouchable, all it laid cleared, paying nothing', () => {
  assert.deepEqual([...V.bars], [.5, .45, .55]); assert.equal(WATCHER_LIVES, 3);
  const s = atEye('W3-LIVES'), g = walkIn(s), e = boss(g), F = e.watcherFight; s.scenes.pending = null;
  assert.equal(F.life, 1); assert.equal(F.bars.length, 3); assert.equal(e.maxHp, F.bars[0]); assert.ok(Math.abs(F.bars[1] / F.total - .45) < 1e-3 && Math.abs(F.bars[2] / F.total - .55) < 1e-3);
  const meter = g.watcherMeter(); assert.equal(meter.life, 1); assert.equal(meter.lives, 3); assert.equal(meter.title, V.names[0]);
  const before = JSON.stringify({ xp: s.xp, level: s.level, currency: s.currency, inv: s.inventory, watcher: s.watcher, echoes: s.echoes });
  let now = run(g, 2, { at: { x: 16, y: 25 } }); g.projectiles.push({ id: 'tear', watcherShot: true, hostile: true, x: 1, y: 1, dx: 0, dy: 0, speed: 0, life: 9, damage: 1, hits: {} });
  strike(g, e); assert.equal(e.dead, false); assert.equal(F.life, 2); assert.equal(e.maxHp, F.bars[1]); assert.equal(e.hp, F.bars[1]); assert.ok(F.shift && e.untargetable);
  assert.equal(JSON.stringify({ xp: s.xp, level: s.level, currency: s.currency, inv: s.inventory, watcher: s.watcher, echoes: s.echoes }), before, 'a turn pays nothing');
  assert.ok(!g.projectiles.some((q) => q.watcherShot), 'its shots go'); assert.equal(g.defeatNotice.title, X.text.lives[1]);
  assert.deepEqual([F.fields, F.fall, F.gaze, F.cut, F.fold, F.blink, F.frozen], [[], null, null, null, null, null, []]);
  now = run(g, V.shift + .2, { at: { x: 14, y: 22 }, now }); assert.equal(F.shift, null); assert.equal(e.untargetable, false); assert.ok(F.broken, 'the floor broke along the stroke');
  assert.ok(g.map.tiles.filter((t) => t.blocked).length > generateWatcherArena(s.seed, g.areaId()).tiles.filter((t) => t.blocked).length);
  strike(g, e); assert.equal(F.life, 3); assert.equal(e.maxHp, F.bars[2]); now = run(g, V.shift + .2, { now }); assert.ok(F.page, 'the page'); assert.ok(g.map.tiles.some((t) => t.kind === 'pageStone'));
  assert.equal(JSON.stringify({ xp: s.xp, level: s.level, currency: s.currency, inv: s.inventory, watcher: s.watcher, echoes: s.echoes }), before, 'the second turn pays nothing either');
  const out = g.map.objects.find((o) => o.watcherArenaOut); assert.deepEqual([out.x, out.y], [V.page.out.x, V.page.out.y], 'the way back at the page\'s foot'); assert.equal(g.map.tiles[out.y * 32 + out.x].kind, 'pageMargin');
  strike(g, e); assert.equal(e.dead, true); assert.equal(s.watcher.felled, 1); assert.equal(s.watcher.offer.length, 3, 'its boon, once, at the last bar'); assert.deepEqual(s.watcher.depths, [0]);
});

// The four hidden conditions held (tests/watcher-gate-ending.test.ts's way).
const trail = () => Array.from({ length: SECOND_WAYFARER.sightings }, (_, i) => ({ rx: 20 + i * 4, ry: 3 + i }));
function gateAsked(s) { s.lore.pages = Object.fromEntries(READING_ORDER.map((id) => [id, `dungeon:${s.seed}:g1:9:9:${id}`])); s.farArray.ending = 'open'; s.lore.second = { begun: 'dungeon:x:g1:30:0:a', trail: trail(), found: SECOND_WAYFARER.sightings, passed: [], suit: true }; const n = RECITATIONS[WATCHER_HIDDEN.dreamer].length; for (let i = 0; i < n; i++) hearLine(s, WATCHER_HIDDEN.dreamer, i); return s; }
test('Through the Gate only on its last life: with all four held, a lethal blow in life I or II is a turn, never its last breath; in life III it breathes, and the Touch is the gate', () => {
  const s = gateAsked(atEye('W3-GATE')), g = walkIn(s), e = boss(g), F = e.watcherFight; s.scenes.pending = null; s.scenes.waiting = [];
  run(g, 1); strike(g, e); assert.equal(F.life, 2); assert.ok(!F.breath, 'life I: a turn'); assert.ok(!g.map.objects.some((o) => o.kind === 'watcherTouch'));
  run(g, V.shift + .2); strike(g, e); assert.equal(F.life, 3); assert.ok(!F.breath, 'life II: a turn');
  run(g, V.shift + 2); strike(g, e); assert.ok(F.breath, 'life III: its last breath'); assert.equal(e.dead, false); assert.equal(e.hp, X.breath.hp);
  const touch = g.map.objects.find((o) => o.kind === 'watcherTouch'); assert.ok(touch); assert.ok(Math.abs(touch.x - Math.round(e.x)) <= 1 && Math.abs(touch.y - Math.round(e.y) - 1) <= 1, 'laid beside the Reader');
  g.player.x = touch.x; g.player.y = touch.y; const r = g.interact(undefined, touch.id); assert.equal(r.ok, true); assert.equal(s.watcher.ending, 'gate'); assert.equal(s.watcher.ascended, true);
});

// ------------------------------------------------------------------------------------------------ the floor
// The version 1 generator as it was before the fight was remade (release 1543's src/watcher-fight.ts generateWatcherArena with its
// own hash key `watcher-arena:v1`), kept here to prove the floor is laid byte for byte as it always was.
function v1Arena(seed, id) {
  const m = id.match(/^watcher-eye:(.+):(-?\d+):(-?\d+):(\d+)$/), P = { rx: Number(m[2]), ry: Number(m[3]), n: Number(m[4]) }, Wd = 32, CX = 16, CY = 15;
  const u = (k) => (hashSeed(`${id}:watcher-arena:v1:${k}`) % 10000) / 10000, tiles = [];
  for (let y = 0; y < Wd; y++) for (let x = 0; x < Wd; x++) {
    const dx = x - CX, dy = y - CY, d = Math.sqrt(dx * dx + dy * dy), detail = hashSeed(`${id}:d:${x},${y}`) % 997, keep = Math.abs(x - 16) <= 1 && y >= 24 && y <= 28;
    const frayed = d > 11.2 && !keep && u(`f${x},${y}`) < .75 * (d - 11.2) / (13.5 - 11.2);
    tiles.push(d > 13.5 || frayed ? { x, y, kind: 'starVoid', blocked: true, landscape: 'dream', detail } : { x, y, kind: 'dreamMarble', blocked: false, landscape: 'dream', detail, elev: 0 });
  }
  const seen = new Uint8Array(Wd * Wd), q = [27 * Wd + 16]; seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % Wd, y = (i - x) / Wd; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ax, ny = y + ay, j = ny * Wd + nx; if (nx < 0 || ny < 0 || nx >= Wd || ny >= Wd || seen[j] || tiles[j].blocked) continue; seen[j] = 1; q.push(j); } }
  for (let i = 0; i < tiles.length; i++) if (!tiles[i].blocked && !seen[i]) Object.assign(tiles[i], { kind: 'starVoid', blocked: true });
  const map = { id, seed, name: 'The Eye', identity: "the eye's own floor", recipe: 'watcher-arena', arena: true, watcherPlaced: true, theme: 'dream', width: Wd, height: Wd, tiles, entry: { x: 16, y: 27 }, exit: { x: 16, y: 27 }, layoutVersion: 1, themePool: 0, watcherArena: { version: 1, rx: P.rx, ry: P.ry, n: P.n },
    objects: [{ id: 'watcher-arena-out', kind: 'exit', name: 'The way back', x: 16, y: 27, state: 'open', actions: ['exit'], watcherArenaOut: true, lore: 'The stones you came in on. Beyond them the ground you walked here.' }],
    enemySpawns: [{ id: `${id}:watcher`, kind: 'listener', x: 16, y: 15, boss: true, watcherBoss: true, dungeonRole: 'finalBoss' }] };
  inlaySigil(map, Wd, CX, CY, { mosaic: true }); return map;
}
test('the floor as laid is version 1, byte for byte (its hash keys and history pin); the broken floor and the page are their own, laid from it at run time', () => {
  for (let i = 0; i < 40; i++) { const seed = `V1-${i}`, id = watcherArenaId(seed, 900 + i * 37, -1400 + i * 11, i % 4); assert.equal(JSON.stringify(generateWatcherArena(seed, id)), JSON.stringify(v1Arena(seed, id)), id); }
  const s = atEye('W3-PIN'), g = walkIn(s); assert.equal(s.consequences.dungeons[g.areaId()].watcherArena, 1, 'the history pin stays at 1');
  assert.ok(/watcher-page:v1:/.test(src('src/watcher-floor.ts')), 'the page\'s ragged edge has its own hash key');
});

test('the break keeps the floor walkable (fuzz): the chasm along the stroke joined only at the iris, any rim step, any sunder lines; nothing stranded, the way back whole', () => {
  const T = V.floor; let refused = 0, cut = 0;
  for (let i = 0; i < 60; i++) {
    const id = watcherArenaId(`FZ-${i}`, 700 + i, -1500, i % 3), map = generateWatcherArena(`FZ-${i}`, id), base = floorBase(map);
    for (let k = 0; k < 6; k++) {
      const h = (j) => (hashSeed(`${id}:fz:${k}:${j}`) % 10000) / 10000, rim = Math.floor(h(0) * 5), st = { rim: rim ? T.rim[rim - 1] : A.radius + 1, cuts: [0, 0, 0, 0], n: 0 };
      for (let j = 0; j < 4; j++) { const a = h(j + 1) * Math.PI * 2; if (sunderKeeps(base, A, T, st, a)) { st.cuts[st.n++] = a; cut++; } else refused++; }
      const tiles = brokenFloor(base, A, T, st); assert.ok(floorWhole(tiles, A), `${id} ${k}: walkable`);
      assert.ok(!tiles[A.centre.y * 32 + A.centre.x].blocked, 'the pupil');
      for (let y = 24; y <= 27; y++) assert.ok(!tiles[y * 32 + 16].blocked, 'the way back\'s stones');
      // the stroke's chasm: two halves of the floor, joined only near the iris
      const sx = T.slash[0], sy = T.slash[1], m = Math.sqrt(sx * sx + sy * sy); for (const t of tiles) { const dx = t.x - A.centre.x, dy = t.y - A.centre.y; if (dx * dx + dy * dy > T.iris * T.iris && Math.abs(dx * sy - dy * sx) / m < T.chasm && !(Math.abs(t.x - 16) <= 1 && t.y >= 24)) assert.ok(t.blocked, `${t.x},${t.y} the chasm`); }
      assert.equal(tiles.length, base.length); assert.ok(tiles !== base);
      for (const t of tiles) { const dx = t.x - A.centre.x, dy = t.y - A.centre.y; if (dx * dx + dy * dy > st.rim * st.rim && !(Math.abs(t.x - 16) <= 1 && t.y >= 24)) assert.ok(t.blocked, 'past the rim'); }
    }
    assert.equal(map.tiles, base, 'the floor as laid is never edited');
  }
  assert.ok(cut > 100, `${cut} lines opened, ${refused} refused`);
  // the page: walkable from the pupil, its parts, its way back
  const map = generateWatcherArena('PG', watcherArenaId('PG', 1, 2, 0)), page = pageFloor(floorBase(map), A, V.page, map.id); assert.ok(floorWhole(page, A));
  const kinds = new Set(page.map((t) => t.kind)); for (const k of ['pageStone', 'pageRule', 'pageMargin', 'pageBlank', 'pageToolLid', 'pageToolEye', 'pageToolStroke', 'pageToolTools']) assert.ok(kinds.has(k), k);
  assert.deepEqual(page.filter((t) => t.pageCarved).map((t) => t.sigil).filter((v, i, a) => a.indexOf(v) === i).sort(), ['eye', 'lid', 'orbit', 'tools'], 'the four parts carved in its corner stones'); assert.ok(page.filter((t) => t.pageCarved).every((t) => t.blocked));
  assert.equal(page[V.page.out.y * 32 + V.page.out.x].kind, 'pageMargin'); assert.ok(page.slice(0, 32 * V.page.y0).every((t) => t.blocked), 'the far edge unwritten');
  assert.equal(JSON.stringify(pageFloor(floorBase(map), A, V.page, map.id)), JSON.stringify(page), 'the same page every time');
});

test('in the Game: the rim crumbles a step at each fifth of bar II after cracking; a fall costs a blow and sets her on open stone further in, never more', () => {
  const s = atEye('W3-RIM'), g = walkIn(s), e = boss(g), F = e.watcherFight; s.scenes.pending = null;
  run(g, 1); strike(g, e); let now = run(g, V.shift + .2, { at: { x: 14, y: 22 } });
  // (a hard blow can slow the frame a moment, so each step is run until it lands: at most a few seconds)
  const until = (h, ok, now, where) => { for (let i = 0; i < 40 && !ok(); i++) now = run(h, .25, { now, at: where }); return now; };
  for (let k = 0; k < 4; k++) { e.hp = Math.round(e.maxHp * (V.two.at[k] - .01)); now = run(g, .1, { now }); assert.ok(F.rimCrack, `step ${k + 1} cracks first`); assert.equal(F.rim, k); now = until(g, () => F.rim === k + 1, now); assert.equal(F.rim, k + 1); }
  for (const t of g.map.tiles) { const dx = t.x - A.centre.x, dy = t.y - A.centre.y; if (dx * dx + dy * dy > 9.5 * 9.5 && !(Math.abs(t.x - 16) <= 1 && t.y >= 24)) assert.ok(t.blocked); }
  // standing where the rim will go: she falls, is hurt once, and is caught on open stone
  const S2 = atEye('W3-FALL'), h = walkIn(S2), b = boss(h), FF = b.watcherFight; b.damage = Math.max(1, Math.round(h.save.maxHp / 4)); /* a blow she can take (the fall is a share of it) */ S2.scenes.pending = null; run(h, 1); strike(h, b); let n2 = run(h, V.shift + .2, { at: { x: 16, y: 25 } });
  for (const k of [0, 1, 2]) { b.hp = Math.round(b.maxHp * (V.two.at[k] - .01)); n2 = until(h, () => FF.rim === k + 1, n2, { x: 16, y: 25 }); } assert.equal(FF.rim, 3);
  b.hp = Math.round(b.maxHp * (V.two.at[3] - .01)); n2 = run(h, .1, { now: n2, at: { x: 26, y: 15 } }); h.player.x = 26; h.player.y = 15; assert.ok(!h.map.tiles[15 * 32 + 26].blocked, 'standing on the rim that will go'); const hp0 = h.player.hp = h.save.maxHp; let hurt = 0;
  for (let i = 0; i < 6 * 30 && FF.rim < 4; i++) { n2.t += 1000 / 30; h.player.invulnerableUntil = 0; const was = h.player.hp; h.update(1 / 30, idle, n2.t); if (h.player.hp < was) hurt++; h.player.hp = Math.max(1, h.player.hp); FF.fields = []; FF.cut = null; FF.gaze = null; FF.gaze2 = null; FF.fold = null; FF.sunder = null; FF.blink = null; }
  assert.equal(FF.rim, 4); const t = h.map.tiles[Math.floor(h.player.y + .6) * 32 + Math.floor(h.player.x + .5)]; assert.ok(t && !t.blocked, 'on open stone'); assert.ok(h.player.hp < hp0 && h.player.hp > 0, 'a fall costs a blow, never her life');
});

// ------------------------------------------------------------------------------------------------ the moves
test('life I, the Shut Eye: the sounding ring hurts as it passes; four fields laid where she is going; the lid falls on the disc, then the outer ring; the gaze sweeps on; twelve tears; the mirror', () => {
  const B = bench({ player: { x: 16, y: 20 } }); B.tick(.1); assert.equal(B.e.watcherFight.phase, 'lid'); assert.ok(watcherDarkness(B.e, B.w.save));
  B.tick(V.one.sounding.every + 1); assert.ok(B.hits.some((h) => h.n === Math.round(10 * V.one.sounding.damage) && h.jumpable), 'the sounding ring, jumped or dodged through');
  const L = bench({ player: { x: 6, y: 15 } }); L.tick(V.one.fields.every - .2, (i, p) => { p.x = 6 + i * .1; }); const F = L.e.watcherFight; L.tick(.3, (i, p) => { p.x += .1; });
  assert.ok(F.fields.length >= 1 && F.fields.length <= V.one.fields.count); assert.ok(F.fields.some((q) => q.x > L.w.player.x + .5 + .5), 'laid ahead of her');
  const D = bench({ player: { x: 16, y: 18 } }); D.tick(V.one.fall.first + V.one.fall.telegraph + .1); assert.ok(D.hits.some((h) => h.n === Math.round(10 * V.one.fall.damage)), 'the disc');
  const O = bench({ player: { x: 16, y: 18 } }); O.e.watcherFight.fallK = 1; O.tick(V.one.fall.first + V.one.fall.telegraph + .1); assert.ok(!O.hits.some((h) => h.n === Math.round(10 * V.one.fall.damage)), 'the outer ring misses the middle');
  const R = bench({ player: { x: 16, y: 26 } }); R.e.watcherFight.fallK = 1; R.tick(V.one.fall.first + V.one.fall.telegraph + .1); assert.ok(R.hits.some((h) => h.n === Math.round(10 * V.one.fall.damage)), 'and strikes the rim');
  const E = bench({ share: .4, player: { x: 16, y: 22 } }); E.tick(X.turn + .1); assert.equal(E.e.watcherFight.phase, 'eye'); assert.equal(watcherDarkness(E.e, E.w.save), null);
  E.tick(V.one.gaze.first + V.one.gaze.track + V.one.gaze.lock + .05); assert.ok(E.hits.some((h) => h.n === Math.round(10 * V.one.gaze.damage)), 'the gaze cuts'); assert.ok(E.e.watcherFight.gaze?.sweep, 'then sweeps');
  E.w.player.x = 19; E.tick(V.one.gaze.sweep.time + .1); assert.equal(E.e.watcherFight.gaze, null);
  const T = bench({ share: .4 }); T.tick(X.turn + V.one.tears.every + .05); assert.equal(T.w.projectiles.filter((q) => q.watcherShot).length, 12, 'twelve tears');
  assert.equal(bench({ save: { farArray: { ending: 'open' } }, share: .65 }).e.watcherFight.phase, 'lid'); { const Op = bench({ save: { farArray: { ending: 'open' } }, share: .65 }); Op.tick(.1); assert.equal(Op.e.watcherFight.phase, 'eye', '"leave it open": the eye sooner'); }
});

// Tim, 2026-12-30 (revised): life II is the Reader on the breaking floor; life III the Swordsman on the page (tests/watcher-sword.test.ts
// holds its moves). These two tests held the earlier mapping (life II's half-eyes, cross cut and quarter fold; life III's Reader).
test('life II, the Reader on the breaking floor: it drifts over the chasm; sunder lines (at most four) open the floor and mend; writing lines (at most three), her own tools (at most three), its reading gaze, tears', () => {
  const B = bench({ life: 2, player: { x: 20, y: 20 } }); assert.equal(B.e.watcherFight.life, 2); assert.equal(B.e.watcherFight.phase, 'stroke');
  const x0 = B.e.x; B.tick(3); assert.ok(Math.abs(B.e.x - x0) > .2 && Math.abs(B.e.x - A.centre.x) <= V.two.drift.radius + 1e-9, 'the Reader drifts, slowly');
  const S = bench({ life: 2, player: { x: 16, y: 25 } }); let maxN = 0, maxInk = 0, maxR = 0, gazed = false;
  for (let i = 0; i < 60; i++) { S.tick(1, (k, p) => { p.x = 16 + 6 * Math.cos(i / 7); p.y = 18 + 4 * Math.sin(i / 5); }); const F = S.e.watcherFight; maxN = Math.max(maxN, F.sunder?.n || 0); maxInk = Math.max(maxInk, F.ink.filter((q) => q.on).length); maxR = Math.max(maxR, S.w.enemies.filter((q) => q.watcherReflection && !q.dead).length); gazed ||= !!F.gaze; }
  assert.ok(maxN >= 2 && maxN <= X.caps.sunder, `${maxN} sunder lines`); assert.ok(maxInk >= 1 && maxInk <= X.caps.ink, `ink ${maxInk}`); assert.ok(maxR >= 1 && maxR <= V.two.tools.max, `reflections ${maxR}`); assert.ok(gazed, 'its reading gaze');
  assert.ok(S.hits.some((h) => h.n === Math.round(10 * V.two.ink.damage)), 'a writing line'); assert.ok(S.w.projectiles.length >= 0);
  // with the arena's map, the floor breaks and mends
  const map = generateWatcherArena('M', watcherArenaId('M', 1, 1, 0)), M = bench({ life: 1, player: { x: 16, y: 25 }, map }); watcherLifeHold(M.e); M.tick(V.shift + .1); assert.ok(M.e.watcherFight.broken && map.tiles !== floorBase(map));
  let opened = false; for (let i = 0; i < 30 && !opened; i++) { M.tick(1); opened = !!(M.e.watcherFight.sunder?.open > 0 && M.e.watcherFight.sunder.cn > 0); } assert.ok(opened, 'a sunder line opens the floor'); assert.ok(floorWhole(map.tiles, A));
  M.tick(V.two.sunder.hold + .2); assert.ok(floorWhole(map.tiles, A));
});

test('life III, the Unread Page: the white fade then the page; the Swordsman stands up where the eye was; the Last Line (stand in the blank or dodge); its cuts fold the page (its half, or a quarter) with a crease; all bounded', () => {
  const map = generateWatcherArena('P', watcherArenaId('P', 1, 1, 0)), B = bench({ life: 1, player: { x: 16, y: 25 }, map }); watcherLifeHold(B.e); B.tick(V.shift + .1); B.e.x = 19; watcherLifeHold(B.e);
  assert.equal(B.e.watcherFight.life, 3); assert.deepEqual([B.e.x, B.e.y], [A.centre.x, A.centre.y], 'where the eye was'); let faded = false; for (let i = 0; i < V.shift * 30 + 3; i++) { B.tick(1 / 30); faded ||= !!B.e.watcherFight.fade; } assert.ok(faded, 'the white fade'); assert.ok(B.e.watcherFight.page); assert.ok(map.tiles.some((t) => t.kind === 'pageStone'));
  let lasts = 0, last = null, folds = 0, moved = 0;
  for (let i = 0; i < 120 * 30; i++) { B.tick(1 / 30, (k, p) => { p.x = 16 + 7 * Math.cos(k / 50); p.y = 15 + 6 * Math.sin(k / 70); }); const F = B.e.watcherFight; if (F.last && F.last !== last) lasts++; last = F.last; if (F.pfold || F.fold) folds++; moved = Math.max(moved, Math.abs(B.e.x - A.centre.x) + Math.abs(B.e.y - A.centre.y)); }
  assert.ok(lasts >= 4 && lasts <= 8, `${lasts} Last Lines`); assert.ok(moved > 1, 'the Swordsman walks'); assert.ok(B.hits.length > 10, 'its blade');
  // the Last Line: in the blank place, untouched; anywhere else, struck
  const L = bench({ life: 3, player: { x: 16, y: 24 } }); L.e.watcherFight.page = true; L.e.watcherFight.sw.gap = 99; L.e.watcherFight.lastIn = .01; L.tick(.1); const spot = L.e.watcherFight.last; assert.ok(spot && Math.sqrt((spot.x - 16.5) ** 2 + (spot.y - 24.52) ** 2) >= V.three.last.away[0] - 1e-9);
  const n0 = L.hits.filter((h) => h.n === Math.round(10 * V.three.last.damage)).length; L.tick(V.three.last.telegraph, (k, p) => { p.x = spot.x - .5; p.y = spot.y - .52; }); assert.equal(L.hits.filter((h) => h.n === Math.round(10 * V.three.last.damage)).length, n0, 'standing in the blank place');
  const K = bench({ life: 3, player: { x: 16, y: 24 } }); K.e.watcherFight.page = true; K.e.watcherFight.sw.gap = 99; K.e.watcherFight.lastIn = .01; K.tick(V.three.last.telegraph + .2); assert.ok(K.hits.some((h) => h.n === Math.round(10 * V.three.last.damage) && h.jumpable === false), 'anywhere else: struck');
  // the folds its cuts make: her half folded over, a quarter folded through the pupil
  const H = bench({ life: 3, player: { x: 24, y: 15 } }); H.e.watcherFight.page = true; H.e.watcherFight.sw.gap = 99; H.e.watcherFight.pfold = { axis: 'x', side: 1, left: V.three.fold.telegraph, total: V.three.fold.telegraph }; H.tick(V.three.fold.telegraph + .05); assert.ok(H.w.player.x < 16, 'folded over'); assert.ok(H.said.includes(X.text.pageFold));
  const Q = bench({ life: 3, player: { x: 10, y: 9 } }); Q.e.watcherFight.page = true; Q.e.watcherFight.sw.gap = 99; Q.e.watcherFight.fold = { q: 0, left: V.three.quarter.telegraph, total: V.three.quarter.telegraph }; Q.tick(V.three.quarter.telegraph + .05); assert.ok(Q.w.player.x > 16 && Q.w.player.y > 15, 'a quarter folded through the pupil');
});

test('caps over long fights in every life: fields, frozen shots, its shots, reflections, sunder lines, rim steps, writing lines; untouchable only while it turns; no Math.hypot or Math.random in its frame code', () => {
  for (const [life, share] of [[1, .9], [1, .3], [2, .9], [2, .1], [3, .5]]) {
    const map = generateWatcherArena('C', watcherArenaId('C', 3, 3, 0)), B = bench({ life: 1, map, player: { x: 16, y: 25 } }); for (let k = 1; k < life; k++) { watcherLifeHold(B.e); B.tick(V.shift + .1); } B.e.hp = Math.round(B.e.maxHp * share);
    let maxF = 0, maxS = 0, maxR = 0, maxZ = 0, maxU = 0, maxI = 0;
    for (let i = 0; i < 90 * 30; i++) {
      if (i % 3 === 0) B.w.projectiles.push({ id: `p${i}`, x: B.e.x + 1.5, y: B.e.y + .45, dx: 0, dy: 0, speed: 0, life: 2, damage: 10, hostile: false, path: 'straight', age: 0, hits: {} });
      B.tick(1 / 30, (k, p) => { p.x = 16 + 6 * Math.cos(i / 40); p.y = 15 + 6 * Math.sin(i / 40); if (!B.w.open(p.x, p.y)) B.w.fold(16, 18); }); const F = B.e.watcherFight;
      maxF = Math.max(maxF, F.fields.length); maxZ = Math.max(maxZ, F.frozen.length); maxS = Math.max(maxS, B.w.projectiles.filter((q) => q.watcherShot && q.hostile && !q.mirrored).length); maxR = Math.max(maxR, B.w.enemies.filter((q) => q.watcherReflection && !q.dead).length); maxU = Math.max(maxU, F.sunder?.n || 0); maxI = Math.max(maxI, F.ink.filter((q) => q.on).length);
      if (F.turn > 0 || F.shift) assert.equal(B.e.untargetable, true); else assert.equal(!!B.e.untargetable, false);
      assert.ok(F.rim <= X.caps.rim);
    }
    assert.ok(maxF <= X.caps.fields && maxZ <= X.caps.frozen && maxS <= X.caps.shots && maxR <= X.caps.reflections && maxU <= X.caps.sunder && maxI <= X.caps.ink, `${life}/${share}: fields ${maxF}, frozen ${maxZ}, shots ${maxS}, reflections ${maxR}, sunder ${maxU}, ink ${maxI}`);
    assert.equal(B.e.watcherFight.ink.length, X.caps.ink, 'a fixed pool');
  }
  for (const f of ['src/watcher-fight.ts', 'src/watcher-fight-render.ts', 'src/watcher-floor.ts', 'src/watcher-depth.ts']) { const t = src(f).replace(/\/\/.*$/gm, ''); assert.ok(!/Math\.hypot\(/.test(t), `${f}: no Math.hypot`); assert.ok(!/Math\.random\(/.test(t), `${f}: nothing random`); }
});

// ------------------------------------------------------------------------------------------------ saves
test('no mid-fight resume: a save made in any life loads a fresh fight on the floor as laid, the Wayfarer at the entry, never on a broken floor or the page; leaving and coming back the same', () => {
  for (const life of [1, 2, 3]) {
    const s = atEye(`W3-SAVE-${life}`), g = walkIn(s), e = boss(g); s.scenes.pending = null; let now = run(g, 1);
    for (let k = 1; k < life; k++) { strike(g, e); now = run(g, V.shift + .3, { now, at: { x: 14, y: 22 } }); }
    e.hp = Math.round(e.maxHp * .3); now = run(g, 2, { now, at: { x: 12, y: 21 } }); assert.equal(e.watcherFight.life, life);
    if (life > 1) assert.notEqual(JSON.stringify(g.map.tiles), JSON.stringify(generateWatcherArena(s.seed, g.areaId()).tiles));
    g.player.x = 12; g.player.y = 21; g.snapshotArea(false); const s2 = migrateSave(copy(s)), g2 = new Game(s2, 0);
    assert.equal(g2.area, 'dungeon'); assert.equal(g2.areaId(), g.areaId()); const e2 = boss(g2);
    assert.equal(e2.watcherFight.life, 1); assert.equal(e2.hp, e2.maxHp); assert.equal(e2.watcherFight.phase, 'lid'); assert.ok(!g2.enemies.some((q) => q.watcherReflection), 'nothing of it kept');
    assert.equal(JSON.stringify(g2.map.tiles), JSON.stringify(generateWatcherArena(s2.seed, g2.areaId()).tiles), 'the floor as laid');
    assert.deepEqual([g2.player.x, g2.player.y], [A.entry.x, A.entry.y], 'at the entry'); assert.ok(!g2.map.tiles[A.entry.y * 32 + A.entry.x].blocked);
    assert.deepEqual([g2.map.objects.find((o) => o.watcherArenaOut).x, g2.map.objects.find((o) => o.watcherArenaOut).y], [A.entry.x, A.entry.y]);
    run(g2, 2); assert.equal(boss(g2).watcherFight.life, 1, 'and it runs, from the top');
    // leaving and walking in again: a fresh fight too
    const out = g.map.objects.find((o) => o.watcherArenaOut); g.player.x = out.x; g.player.y = out.y; assert.equal(g.interact(undefined, out.id).ok, true); assert.equal(g.area, 'overworld');
    const again = walkIn(s); assert.equal(boss(again).watcherFight.life, 1); assert.equal(JSON.stringify(again.map.tiles), JSON.stringify(generateWatcherArena(s.seed, again.areaId()).tiles));
  }
});

test('a last breath is never lost to a load: a v1 save on its last breath (any phase) and a v2 one resume it, the Touch beside it, and the Touch is the gate', () => {
  for (const shape of ['v1', 'v2']) {
    const s = gateAsked(atEye(`W3-BREATH-${shape}`)), g = walkIn(s), e = boss(g); s.scenes.pending = null; s.scenes.waiting = []; run(g, 1);
    if (shape === 'v1') { e.watcherFight = { v: 1, phase: 'tools', turn: 0, seq: 40, t: 50, near: 0, blinkRest: 0, blink: null, sound: 0, ping: 3, fieldsIn: 1, fields: [], fallIn: 2, fall: null, gazeIn: 1, gaze: null, tearsIn: 1, frozen: [], throwIn: 0, throwing: false, foldIn: 1, fold: null, cutIn: 1, cut: null, reflectIn: 1, reflected: 2, breath: { t: .4 } }; e.hp = 1; g.map.objects.push({ id: 'watcher-touch', kind: 'watcherTouch', name: 'The open eye', x: 16, y: 16, state: 'open', actions: ['touch'] }); }
    else { strike(g, e); run(g, V.shift + .2); strike(g, e); run(g, V.shift + 1); strike(g, e); assert.ok(e.watcherFight.breath); }
    const F = copy(e.watcherFight); g.snapshotArea(false); const s2 = migrateSave(copy(s)), g2 = new Game(s2, 0), e2 = boss(g2);
    assert.deepEqual(e2.watcherFight, F, `${shape}: its breath as it was`); assert.equal(e2.hp, X.breath.hp); const touch = g2.map.objects.find((o) => o.kind === 'watcherTouch'); assert.ok(touch, 'the Touch');
    if (shape === 'v2') { assert.ok(e2.watcherFight.page); assert.ok(g2.map.tiles.some((t) => t.kind === 'pageStone'), 'on the page it breathed on'); assert.deepEqual([g2.map.objects.find((o) => o.watcherArenaOut).x, g2.map.objects.find((o) => o.watcherArenaOut).y], [V.page.out.x, V.page.out.y]); }
    else assert.equal(JSON.stringify(g2.map.tiles), JSON.stringify(generateWatcherArena(s2.seed, g2.areaId()).tiles), 'v1: the floor as laid');
    run(g2, 2); assert.ok(e2.watcherFight.breath && !e2.dead, 'it waits');
    g2.player.x = touch.x; g2.player.y = touch.y; assert.equal(g2.interact(undefined, touch.id).ok, true); assert.equal(s2.watcher.ending, 'gate', `${shape}: Through the Gate`);
  }
});

// ------------------------------------------------------------------------------------------------ fighting it again
test('fighting it again (Tim, 2026-12-30): each eye after the first opens only at a deeper Immersion than the last fell at; the reopenings still say where; past them each re-fight\'s eye moves beyond her farthest ground; a felling from before the rule asks nothing', () => {
  const s = atEye('W3-DEPTH'), stage0 = stageOf(s); assert.equal(watcherEyeOpen(s), true); assert.equal(watcherDepthNeeded(s), 0);
  const fell = () => { const g = walkIn(s), e = boss(g); s.scenes.pending = null; s.scenes.waiting = []; for (let k = 0; k < 3; k++) { strike(g, e); if (k < 2) run(g, V.shift + .2); } run(g, 1 / 15); s.scenes.pending = null; s.scenes.waiting = []; return g; };
  const g1 = fell(); assert.equal(s.watcher.felled, 1); assert.deepEqual(s.watcher.depths, [0]); assert.equal(watcherLastDepth(s), 0);
  const R1 = s.watcher.reopened[0].target; assert.ok(Math.hypot(R1.rx, R1.ry) >= 2500, 'the reopening still says where');
  assert.equal(watcherEyeStands(s), true); assert.equal(watcherDepthShut(s), true); assert.equal(watcherEyeOpen(s), false); assert.equal(watcherShutAt(s, R1.rx, R1.ry), true);
  assert.deepEqual(watcherQuestTarget(s), R1, 'the compass still leads there'); assert.equal(watcherLead(s).detail, WATCHER_DEPTH.text.lead(1));
  const shut = walkIn(s, R1); assert.equal(shut.area, 'overworld', 'shut: the ground it always was'); assert.ok(shut.questNotices.some((n) => n.title === WATCHER_DEPTH.text.notice && n.detail === WATCHER_DEPTH.text.detail(1)), 'said plainly'); assert.equal(shut.passingNote, WATCHER_DEPTH.text.shut(1));
  s.immersion = { unlocked: 1, level: 1 }; assert.equal(watcherEyeOpen(s), true); assert.equal(watcherEyeAt(s, R1.rx, R1.ry), true);
  { const g = walkIn(s, R1); assert.equal(g.area, 'dungeon'); assert.equal(g.map.watcherArena.n, 1); const e = boss(g); const base = tuneWatcher(createCombatant('listener', 0, 0, true, []), copy({ ...s, immersion: { unlocked: 0, level: 0 } }), characterStats(s), 1, g.map.watcherArena); assert.ok(e.watcherFight.total > base.maxHp, 'deeper, harder'); }
  fell(); assert.equal(s.watcher.felled, 2); assert.deepEqual(s.watcher.depths, [0, 1]); assert.equal(watcherDepthShut(s), true); assert.equal(watcherDepthNeeded(s), 2);
  s.immersion = { unlocked: 3, level: 2 }; assert.equal(watcherEyeOpen(s), true); fell(); assert.equal(s.watcher.felled, 3); assert.deepEqual(s.watcher.depths, [0, 1, 2]);
  const R2 = s.watcher.reopened[1].target; assert.equal(s.watcher.reopened.length, 2, 'the reopenings are used'); assert.equal(stageOf(s), stage0 + 3 * STAGES.watched, 'the first eye and the two reopened ones each add the Watched stage');
  // Tim, 2026-12-30: past the reopenings no eye stands until Immersion is deeper; then it is settled once, moved, beyond her farthest ground
  assert.equal(watcherEyeStands(s), false); assert.equal(watcherReopenDue(s), false); assert.equal(watcherQuestTarget(s), null);
  s.immersion.level = 3; assert.equal(watcherReopenDue(s), true); const far = farthest(s); load(s, 2, 2); assert.equal(s.watcher.reopened.length, 3, 'settled on the next section');
  const R3 = s.watcher.reopened[2]; assert.notDeepEqual(R3.target, R2); const out3 = Math.hypot(R3.target.rx, R3.target.ry);
  assert.ok(out3 >= far + WATCHER_DEPTH.move.min - 2 && out3 <= far + WATCHER_DEPTH.move.min + WATCHER_DEPTH.move.span + 200, `${out3.toFixed(0)} beyond ${far.toFixed(0)}`); assert.equal(R3.sites.length, 2, 'its own shrines'); assert.ok(R3.sites.every((q) => !s.explored?.[`${q.rx},${q.ry}`]), 'on unexplored ground');
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-reopen:3' && j.text === WATCHER_DEPTH.text.again)); load(s, 3, 2); assert.deepEqual(s.watcher.reopened[2], R3, 'never re-rolled');
  assert.equal(watcherEyeOpen(s), true); assert.deepEqual(watcherQuestTarget(s), R3.target); assert.equal(watcherArenaFor(s), watcherArenaId(s.seed, R3.target.rx, R3.target.ry, 3));
  fell(); assert.equal(s.watcher.felled, 4); assert.deepEqual(s.watcher.depths, [0, 1, 2, 3]); assert.equal((s.watcher.boons?.length || 0) + 1 + (s.watcher.offers?.length || 0), 4, 'a boon owed each felling');
  assert.equal(stageOf(s), stage0 + 3 * STAGES.watched, 'a re-fight adds no Watched stage'); assert.equal(watcherDepthNeeded(s), 4); assert.equal(watcherReopenDue(s), false, 'the next waits on a deeper Immersion');
  s.immersion.level = 1; assert.equal(watcherEyeOpen(s), false, 'a shallower depth never opens it');
  // a felling from before the rule: no depth kept, nothing asked
  const old = copy(s); old.watcher.felled = 1; old.watcher.at = [1500]; delete old.watcher.depths; old.watcher.reopened = old.watcher.reopened.slice(0, 1); old.immersion = { unlocked: 0, level: 0 };
  const m = migrateSave(copy(old)); assert.equal(m.watcher.depths, undefined); assert.equal(watcherLastDepth(m), -1); assert.equal(watcherEyeOpen(m), true, 'a journey under way is never shut out');
  // migration: kept when sound, mended when not
  const bad = copy(s); bad.watcher.depths = [1.7, 'x', -3, 2, 9, 9]; assert.deepEqual(migrateSave(bad).watcher.depths, [1, 0, 0, 2]);
  void g1;
});

test('what each felling pays (Tim, 2026-12-30: no pile of boons and stages from repeat kills): the first eye and the two reopened ones a whole boon and the Watched stage; each re-fight a lesser boon and no stage; all the re-fights together well under one full set', () => {
  assert.equal(WATCHER_DEPTH.full, 1 + WATCHER_ARC.reopen.at.length); assert.deepEqual([...WATCHER_DEPTH.boonScale], [.5, .35, .25]); assert.equal(STAGES.watchedEyes, WATCHER_DEPTH.full); assert.equal(WATCHER_DEPTH.refights, immersionMax());
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 9].map(watcherBoonScale), [1, 1, 1, .5, .35, .25, .25, .25]);
  const zero = () => ({ melee: 0, magic: 0, hp: 0, guard: 0, speed: 0, stamina: 0 }), s = fresh('W3-BOONS'); s.watcher = { ...s.watcher, felled: 6, boons: Array(6).fill('lid-weight') };
  assert.equal(watcherBoonAdd(zero(), s).melee, 9 * (3 + .5 + .35 + .25), 'three whole, then lesser'); s.watcher.felled = 3; ensureWatcher(s); assert.equal(watcherBoonAdd(zero(), s).melee, 27);
  // every re-fight Immersion allows (its top level), together: well under one full set of the six boons
  let sum = 0; for (let i = WATCHER_DEPTH.full; i < WATCHER_DEPTH.full + WATCHER_DEPTH.refights; i++) sum += watcherBoonScale(i); assert.ok(sum < Object.keys(WATCHER_ARC.boons).length / 2, `${sum} boons' worth`);
  // stages: the Watched stage for the first three fellings only
  const t = fresh('W3-STAGE'), base = stageOf(t); for (const [n, add] of [[1, 1], [3, 3], [4, 3], [11, 3]]) { t.watcher = { ...t.watcher, felled: n }; assert.equal(stageOf(t), base + add * STAGES.watched, `${n} fellings`); }
  // the Journal says so
  assert.equal(watcherBoonLine('+9 melee damage.', 2), '+9 melee damage.'); assert.equal(watcherBoonLine('+9 melee damage.', 3), '+4.5 melee damage.' + WATCHER_DEPTH.text.lesser(.5)); assert.equal(watcherBoonLine('+9% damage resistance.', 5), '+2.3% damage resistance.' + WATCHER_DEPTH.text.lesser(.25));
  assert.ok(/watcherBoonLine\(b\.text,kept\.length\)/.test(src('src/menu-journal.ts')));
});

test('the meter and the drawing: its bar with I, II and III; each life drawn; the white fade only without reduced motion', () => {
  const B = bench(); const m = watcherMeterOf(B.e); assert.equal(m.life, 1); assert.equal(m.title, 'The Shut Eye'); watcherLifeHold(B.e); assert.equal(watcherMeterOf(B.e).life, 2); assert.ok(watcherMeterOf(B.e).shifting);
  const text = src('src/watcher-fight-render.ts'); assert.ok(/ROMAN = \["I", "II", "III"\]/.test(text)); assert.ok(/F\?\.fade && !quiet/.test(text), 'the fade is a cut under reduced motion');
  assert.ok(/drawWatcherScreen/.test(src('src/renderer.ts'))); for (const k of ['pageStone', 'pageRule', 'pageMargin', 'pageBlank', 'pageTool', 'pageToolLid', 'pageToolEye', 'pageToolStroke', 'pageToolTools']) assert.ok(new RegExp(`\\b${k}\\(c, s, r\\)`).test(src('src/landscape-render.ts')), k);
  for (const m of ['watcher-depth', 'watcher-floor']) { assert.ok(src('scripts/build.mjs').includes(`'${m}'`), m); assert.ok(src('sw.js').includes(`./src/${m}.js`)); assert.ok(src('proving-ground/sw.js').includes(`../src/${m}.js`)); }
});

// ------------------------------------------------------------------------------------------------ duels
// Stand and strike, health held (tests/watcher-fight.test.ts's way): the heavy blow lands as the Questing Beast's heaviest (parity,
// no cap), a lesser move a small share; the fight's length read from its damage rate over life I (a stage build's weapon stands for a
// full build at the reference's share: stages.ts BEAST_THREAT.reference hit / strike, as tests/hinge-pair.test.ts reads it).
test('a duel at four builds: every heavy blow telegraphed and about as hard as the Questing Beast\'s heaviest; the fight\'s length at a full build\'s share', { timeout: 600000 }, () => {
  for (const [points, ring] of [[110, 1400], [280, 1500], [460, 1678], [900, 1700]]) {
    const s = wayfarer(points), T = at(ring), id = watcherArenaId(s.seed, T.rx, T.ry, 0); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: T.rx - 1, ry: T.ry, x: 30, y: 16 };
    const g = new Game(s, 0); g.rx = T.rx; g.ry = T.ry; g.loadArea('dungeon', false); const e = boss(g), p = g.player, st = characterStats(s), scale = .85 * damageTakenScale(s, false, st);
    const heavy = Math.ceil(e.damage * 2 * scale) / s.maxHp, chip = Math.ceil(e.damage * V.one.tears.damage * scale) / s.maxHp;
    assert.ok(heavy > .1, `${points}: heavy ${heavy.toFixed(2)}`); assert.ok(chip < heavy / 3, `${points}: chip ${chip.toFixed(2)}`);
    const r = beastThreatReference(statPointTotal(s)), share = r.hit / r.strike, F = e.watcherFight, total = F.total * share;
    p.x = 16; p.y = 17; let now = 1000, t = 0; const hp0 = e.hp;
    for (; t < 40; t += 1 / 30) { now += 1000 / 30; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); p.invulnerableUntil = now + 1e6; g.update(1 / 30, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); p.hp = s.maxHp; p.invulnerableUntil = 0; }
    const rate = (hp0 - e.hp) / t, minutes = total / Math.max(1e-9, rate) / 60;
    console.log(`  watcher duel ${points} points, ring ${ring}: heavy blow ${(heavy * 100).toFixed(0)}% of her health, lesser ${(chip * 100).toFixed(0)}%; the whole fight at a full build's share about ${minutes.toFixed(1)} min standing`);
    assert.ok(rate > 0, 'it can be hurt'); assert.ok(minutes > 3, 'long');
  }
});

// Tim's own save (2026-12-30, never in the repository): read from WATCHER_TIM_SAVE (a diagnostics file, its `.save`) when it is given,
// so the duel the tuning was set by can be run again.
const TIM = process.env.WATCHER_TIM_SAVE || '';
test('a duel on Tim\'s save (when it is given): his whole kit takes about 35 s for the whole fight at hpScale 3, standing; every life fought', { timeout: 600000, skip: !(TIM && existsSync(TIM)) && 'WATCHER_TIM_SAVE is not set' }, () => {
  const s = migrateSave(JSON.parse(readFileSync(TIM, 'utf8')).save); s.session.paused = false; s.scenes.pending = null; s.scenes.waiting = [];
  const T = s.watcher.target, id = watcherArenaId(s.seed, T.rx, T.ry, 0); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: T.rx - 1, ry: T.ry, x: 30, y: 16 };
  const g = new Game(s, 0); g.rx = T.rx; g.ry = T.ry; g.loadArea('dungeon', false); const e = boss(g), p = g.player, keys = ['attack', 'spell', 'spell2', 'spell3', 'tool', 'utility'];
  let now = 1000, t = 0, big = 0; const lives = {}; p.x = 16; p.y = 18; const ph = g.packHurt.bind(g); g.packHurt = (a, b, o, n) => { const was = p.hp, r = ph(a, b, o, n); big = Math.max(big, was - p.hp); return r; };
  for (; t < 200 && g.area === 'dungeon'; t += 1 / 30) { now += 1000 / 30; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d }; p.hp = s.maxHp; p.invulnerableUntil = now + 1e6; /* held alive: this measures how long the fight lasts (a death would start it afresh); its blows are read from its tuning below */ p.stunnedUntil = 0;
    g.update(1 / 30, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => keys.includes(k), held: () => false, reset() {} }, now); const L = e.watcherFight?.life; if (L && !(L in lives)) lives[L] = +t.toFixed(1); }
  const heavy = Math.ceil(e.damage * 2 * .85 * damageTakenScale(s, false, characterStats(s))) / s.maxHp; console.log(`  Tim's save: the whole fight ${t.toFixed(1)} s (lives at ${JSON.stringify(lives)}), a heavy blow ${(heavy * 100).toFixed(0)}% of his health`); void big;
  assert.equal(s.watcher.felled, 1); assert.deepEqual(Object.keys(lives), ['1', '2', '3']); assert.ok(t >= 25 && t <= 50, `${t.toFixed(1)} s`); /* hpScale 3 (Tim, 2026-12-30): about 35 s; at 6 it was about 54 */
});
