// The Watcher's arc, step 7 (docs/narrative-bible.md section 9, "The eye and the fight", "The two endings", "After either ending";
// 2026-12-15): the eye's arena, reached by walking into the eye's section once the Tools are passed (The Watcher Seen); the four-phase
// fight (the lid's dark, sound and pressure fields; the eye's mirror and gaze; the slash's folding quarters and cut; the tools'
// reflections), its caps, and the Listener's ending colouring it; the felling (The Lid Comes Down), the Watcher boon chosen from three,
// the Watched stage, the Threat Sigil to 15, the beasts catching up, waking at Ember Refuge's Wayglass (Through Your Own Eyes); a save
// made mid-fight resumes exactly; migration; a headless duel at four builds; and the sweep: no ground generates differently.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, damageTakenScale } from '../src/game.ts';
import { travelerPlan } from '../src/travelers.ts';
import { BOSS_PACE } from '../src/monster-pack.ts';
import { MIRROR_FORM } from '../src/listener-mirror.ts';
import { WATCHER_SWORD } from '../src/watcher-sword.ts';
import { stageOf, tierCap, threatMax, threatStep, THREAT_SIGIL, STAGES, ensureThreatSigil } from '../src/stages.ts';
import { ensureWatcher, uncutKey, watcherBoonAdd, watcherKnown, WATCHER_ARC } from '../src/watcher-arc.ts';
import { watcherQuestTarget, watcherLead } from '../src/watcher-gate.ts';
import { eyeWayMessage } from '../src/watcher-eye.ts';
import { passWatcherSlash } from '../src/watcher-slash.ts';
import { passWatcherTools } from '../src/watcher-tools.ts';
import { WATCHER_FIGHT, WATCHER_PHASES, watcherLivesBegin, watcherLifeHold, watcherArenaId, parseWatcherArenaId, isWatcherArenaId, generateWatcherArena, watcherEyeOpen, watcherEyeAt, watcherPhaseFor, watcherBands, tickWatcher, tickWatcherReflection, watcherDarkness, watcherFelled, chooseWatcherBoon, watcherLastBreath, watcherWakeDue, quarterOf, tuneWatcher, watcherV1Vitals } from '../src/watcher-fight.ts';
import { SCENE_DEFINITIONS } from '../src/scenes.ts';
import { GAME_STORY_SCENES, storyScene } from '../src/pixel-scenes.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';

const X = WATCHER_FIGHT, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
// A journey at the eye: the quest begun by the Game, then the Lid (the Queen's Lens), the Eye, the Slash and (unless `tools` is false)
// the Tools passed; the scenes that play then let go.
function atEye(seed, { tools = true } = {}) {
  const s = fresh(seed); s.lore.bells = '1'; uncutKey(s, 'bells'); s.farArray.listeners = 3;
  let g = null; for (let k = 0; k < 400 && !g; k++) { const rx = 1000 + k, ry = 200 + (k % 5); if (travelerPlan(seed, rx, ry, false)) g = load(s, rx, ry); }
  assert.equal(g.beginWatcherQuest(), true);
  s.calcine = { ...(s.calcine || {}), mitre: { stair: true, crown: { felled: true, lens: true } } }; g.holdQueensLens(); assert.equal(s.watcher.ways.lid, 'lens');
  g.watcherEyeWay(eyeWayMessage(s, 'sewer', null)); assert.equal(passWatcherSlash(s, 'seam'), true);
  if (tools) assert.equal(passWatcherTools(s, 'dig'), true);
  s.scenes.pending = null; s.scenes.waiting = [];
  return { s, g };
}
// Walking east into the eye's section from the one beside it.
function walkIn(s) { const T = s.watcher.target, k = load(s, T.rx - 1, T.ry); k.enemies = []; k.player.x = 31; k.player.y = 16; k.transitionSection(1, 0); return k; }
const boss = (g) => g.enemies.find((q) => q.watcherBoss);
function run(g, seconds, { hold = true, at = null, now = { t: 5000 } } = {}) {
  for (let i = 0; i < Math.round(seconds * 30); i++) { now.t += 1000 / 30; if (at) { g.player.x = at.x; g.player.y = at.y; } if (hold) g.player.invulnerableUntil = now.t + 1e6; /* the Watcher at the Questing Beast's strength (Tim, 2026-12-30) fells a fresh Wayfarer this far out with one blow */ g.update(1 / 30, idle, now.t); if (hold) { g.player.hp = 1e7; g.player.invulnerableUntil = 0; } }
  return now;
}
// The fight's rules alone: a Watcher at the pupil and a world that records what it does.
// Tim, 2026-12-30: `hp` is now thousandths of the bar of `life` (its three lives: watcherLivesBegin splits its health; watcherLifeHold
// turns it to the next, its shift run through).
function bench({ hp = 1000, life = 1, save = { seed: 'B', farArray: {} }, player = { x: 16, y: 24 } } = {}) {
  const e = { id: 'w', x: X.arena.centre.x, y: X.arena.centre.y, hp: 1000, maxHp: 1000, damage: 10, watcherBoss: true }, hits = [], said = [], reflections = [];
  const w = { dt: 1 / 30, save, player: { ...player }, enemies: [e], projectiles: [], kit: { tool: true, spell: true }, open: () => true,
    hurt: (_, n, o) => { hits.push({ n, ...o }); return true; }, say: (t) => said.push(t),
    reflect: (owner, x, y, i, f) => { const c = { id: `${owner.id}:reflection:${i}`, x, y, watcherReflection: true, summonedBy: owner.id, hp: 10, maxHp: 10, baseDamage: 5, ...f }; w.enemies.push(c); reflections.push(c); return c; },
    fold: (x, y) => { w.player.x = x; w.player.y = y; return true; } };
  watcherLivesBegin(e); while (e.watcherFight.life < life) { watcherLifeHold(e); e.watcherFight.shift.left = 1e-6; tickWatcher(e, w); } e.hp = Math.round(e.maxHp * hp / 1000);
  const tick = (seconds) => { for (let i = 0; i < Math.round(seconds * 30); i++) { tickWatcher(e, w); for (const q of w.enemies) if (q.watcherReflection && !q.dead) tickWatcherReflection(q, w); for (const q of w.projectiles) { q.x += q.dx * q.speed / 30; q.y += q.dy * q.speed / 30; if ((q.life -= 1 / 30) <= 0) q.dead = true; } w.projectiles = w.projectiles.filter((q) => !q.dead); } };
  return { e, w, hits, said, reflections, tick };
}

test('the eye opens only with the Tools passed: walking into its section then comes into the arena (The Watcher Seen, once); the way back leaves, and every entry is a fresh fight', () => {
  const { s } = atEye('W7-REACH', { tools: false }), T = s.watcher.target;
  assert.equal(watcherEyeOpen(s), false); const before = walkIn(copy(s)); assert.equal(before.area, 'overworld', 'before the Tools, the ground it always was'); assert.deepEqual([before.rx, before.ry], [T.rx, T.ry]);
  passWatcherTools(s, 'dig'); s.scenes.pending = null; s.scenes.waiting = [];
  assert.equal(watcherEyeOpen(s), true); assert.equal(watcherEyeAt(s, T.rx, T.ry), true); assert.equal(watcherEyeAt(s, T.rx + 1, T.ry), false);
  assert.deepEqual(watcherQuestTarget(s), { rx: T.rx, ry: T.ry }, 'the compass leads to the eye'); { const c = compassFollowTarget(s, { kind: 'quest', id: 'watcher' }); assert.deepEqual([c.rx, c.ry], [T.rx, T.ry]); }
  const g = walkIn(s), id = watcherArenaId(s.seed, T.rx, T.ry, 0);
  assert.equal(g.area, 'dungeon'); assert.equal(g.areaId(), id); assert.ok(g.map.watcherArena); assert.equal(g.map.name, X.text.arena); assert.equal(g.message, X.text.seen);
  assert.deepEqual(s.session.dungeonReturn, { rx: T.rx - 1, ry: T.ry, x: 31, y: 16 }, 'the way back is where they walked in from');
  assert.equal(s.watcher.seen, true); assert.equal(s.scenes.pending?.sceneId, 'watcher-seen'); assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-beat:seen'));
  const e = boss(g); assert.ok(e && !e.dead); assert.equal(e.name, X.text.name); assert.equal(g.enemies.length, 1, 'the Watcher alone: no intrusions, nothing else laid');
  assert.ok(!g.map.objects.some((o) => o.kind !== 'exit'), 'nothing laid on its floor but the way back');
  e.hp = Math.round(e.maxHp / 2); const out = g.map.objects.find((o) => o.watcherArenaOut); g.player.x = out.x; g.player.y = out.y;
  const r = g.interact(undefined, out.id); assert.equal(r.ok, true); assert.equal(g.area, 'overworld'); assert.deepEqual([g.rx, g.ry], [T.rx - 1, T.ry]); assert.equal(g.message, X.text.leave);
  assert.equal(s.session.areas[id], undefined, 'nothing of the fight is kept once left');
  s.scenes.pending = null; const again = walkIn(s); assert.equal(again.message, X.text.again); assert.equal(boss(again).hp, boss(again).maxHp, 'a fresh fight'); assert.equal(s.scenes.pending, null, 'The Watcher Seen plays once');
});

test('the arena: the sigil mosaic laid from its id alone, fraying at its edges into the dark, every floor tile walked to from the entry', () => {
  const id = watcherArenaId('ARENA', 700, -1500, 0); assert.equal(isWatcherArenaId(id), true); assert.deepEqual(parseWatcherArenaId(id), { seed: 'ARENA', rx: 700, ry: -1500, n: 0 }); assert.equal(isWatcherArenaId('watcher-eye:x:1:2'), false);
  const a = generateWatcherArena('ARENA', id), b = generateWatcherArena('ARENA', id); assert.equal(JSON.stringify(a), JSON.stringify(b), 'the same every time');
  const W = a.width, floor = a.tiles.filter((t) => !t.blocked), sigil = a.tiles.filter((t) => t.sigil);
  assert.ok(sigil.some((t) => t.sigil === 'pupil') && sigil.some((t) => t.sigil === 'border') && sigil.some((t) => t.sigil === 'tools'), 'the mosaic');
  const c = X.arena.centre, rim = floor.filter((t) => Math.hypot(t.x - c.x, t.y - c.y) > X.arena.fray.from), band = a.tiles.filter((t) => { const d = Math.hypot(t.x - c.x, t.y - c.y); return d > X.arena.fray.from && d <= X.arena.radius; });
  assert.ok(rim.length > 0 && rim.length < band.length * .8, `frayed at its edges (${rim.length} of ${band.length})`);
  const seen = new Set([`${a.entry.x},${a.entry.y}`]), q = [a.entry]; for (const p of q) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = a.tiles[(p.y + dy) * W + p.x + dx]; if (t && !t.blocked && !seen.has(`${t.x},${t.y}`)) { seen.add(`${t.x},${t.y}`); q.push(t); } }
  assert.equal(seen.size, floor.length, 'every floor tile joined to the entry'); assert.ok(!a.tiles[c.y * W + c.x].blocked);
  assert.equal(a.enemySpawns.length, 1); assert.equal(a.enemySpawns[0].watcherBoss, true);
  assert.notEqual(JSON.stringify(generateWatcherArena('ARENA', watcherArenaId('ARENA', 701, -1500, 0)).tiles), JSON.stringify(a.tiles), 'its own fraying per eye');
});

// Tim, 2026-12-30: the fight remade in three lives (watcher-fight.ts THE FIGHT, v2; tests/watcher-three.test.ts holds the rest). These
// four tests held v1's four phases by health (lid, eye, slash, tools); they now hold the same moves where v2 keeps them: the lid and the
// eye are life I, the quarter fold and the cut are life II (the cut a cross now), the reflections are life III (at most three).
test('the lid (life I): dark (darker for "close the last line"), its sounding ring, pressure fields round the Wayfarer that burst, and the lid falling round it', () => {
  const O = X.v2.one, B = bench(); assert.equal(watcherDarkness({ watcherBoss: true }, B.w.save), null, 'no state, no dark'); B.tick(.1);
  assert.equal(B.e.watcherFight.phase, 'lid'); assert.equal(watcherDarkness(B.e, B.w.save).light, X.lid.light);
  assert.equal(watcherDarkness(B.e, { farArray: { ending: 'close' } }).light, X.lid.closed); assert.ok(X.lid.closed.inner < X.lid.light.inner, 'closing the last line darkens it');
  B.tick(O.fields.every); assert.ok(B.e.watcherFight.fields.length >= 1, 'fields laid'); assert.ok(B.e.watcherFight.fields.some((f) => Math.abs(f.x - B.w.player.x - .5) < 1e-9 && Math.abs(f.y - B.w.player.y - .52) < 1e-9), 'one where the Wayfarer stands (still: where she is going is where she is)');
  const fieldBlow = Math.round(10 * O.fields.damage); B.tick(O.fields.arming + .1); assert.ok(B.hits.some((h) => h.n === fieldBlow), 'a field bursts on whoever stays in it');
  const C = bench({ player: { x: 16, y: 18 } }); C.tick(O.fall.first + O.fall.telegraph + .1); assert.ok(C.hits.some((h) => h.n === Math.round(10 * O.fall.damage)), 'the lid falls on the middle of the floor');
  const D = bench({ player: { x: 16, y: 26 } }); D.e.watcherFight = null; D.tick(O.fall.first + O.fall.telegraph + .1); assert.ok(!D.hits.some((h) => h.n === Math.round(10 * O.fall.damage)), 'out past its disc, the first fall misses');
  const pings = B.e.watcherFight.ping; B.tick(O.sounding.every * 2); assert.ok(B.e.watcherFight.ping >= pings + 2, 'it is heard');
});

test('the eye (life I): shots that come near freeze and come back (the mirror, at most 10); the gaze follows, locks, then cuts its line; tears', () => {
  const O = X.v2.one, B = bench({ hp: 400 }); B.tick(X.turn + .1); assert.equal(B.e.watcherFight.phase, 'eye'); assert.ok(B.said.includes(X.text.phase.eye));
  assert.equal(X.eye.freeze, MIRROR_FORM.freeze, "the Listener's mirror, as it is");
  const c = { x: B.e.x + .5, y: B.e.y + .45 }; for (let i = 0; i < 15; i++) B.w.projectiles.push({ id: `s${i}`, x: c.x + 1, y: c.y, dx: 0, dy: 0, speed: 0, life: 9, damage: 40, hostile: false, path: 'straight', age: 0, hits: {} });
  B.tick(1 / 30); assert.equal(B.e.watcherFight.frozen.length, 10, 'ten at most'); assert.equal(B.w.projectiles.filter((q) => !q.hostile && !q.dead).length, 5);
  B.tick(MIRROR_FORM.freeze.hold + .1); const back = B.w.projectiles.filter((q) => q.mirrored); assert.ok(back.length >= 1 && back.every((q) => q.hostile && q.damage === Math.round(40 * MIRROR_FORM.freeze.share)), 'thrown back at its share');
  const G = bench({ hp: 400, player: { x: 16, y: 22 } }); G.tick(X.turn + O.gaze.first + .05); assert.ok(G.e.watcherFight.gaze, 'the gaze opens'); assert.ok(G.e.watcherFight.gaze.track > 0);
  G.tick(O.gaze.track + O.gaze.lock + .1); assert.ok(G.hits.some((h) => h.n === Math.round(10 * O.gaze.damage)), 'standing on its line, it cuts');
  const H = bench({ hp: 400, player: { x: 16, y: 22 } }); H.tick(X.turn + O.gaze.first + O.gaze.track + .05); H.w.player.x = 24; H.tick(O.gaze.lock + .1); assert.ok(!H.hits.some((h) => h.n === Math.round(10 * O.gaze.damage)), 'off its line once it has locked, it misses');
  const T = bench({ hp: 400 }); T.tick(X.turn + O.tears.every + .05); assert.equal(T.w.projectiles.filter((q) => q.watcherShot).length, O.tears.count, 'a ring of tears');
  // "leave it open" lengthens the eye (it opens sooner in life I)
  assert.equal(watcherPhaseFor(.6, { farArray: {} }), 'lid'); assert.equal(watcherPhaseFor(.6, { farArray: { ending: 'open' } }), 'eye'); assert.ok(watcherBands({ farArray: { ending: 'open' } }).eye > watcherBands({}).eye);
  assert.deepEqual(['lid', 'eye', 'stroke', 'page'].map((p, i) => watcherPhaseFor([.9, .4, .5, .5][i], {}, [1, 1, 2, 3][i])), [...WATCHER_PHASES]);
});

// Tim, 2026-12-30 (revised): life II is the Reader (its reflections), life III the Swordsman (the cross cut is its blade's; the quarter
// fold one of the folds its cuts make). These two tests held life II's fold and cut, and life III's reflections.
test('the slash (life III): the quarter the Wayfarer stands in is marked, then folded over to the opposite one through the pupil; the Swordsman\'s cross cut through where she stood', () => {
  const Q = X.v2.three.quarter, B = bench({ life: 3, player: { x: 10, y: 9 } }); B.e.watcherFight.page = true; B.e.watcherFight.sw.gap = 99; B.e.watcherFight.fold = { q: quarterOf(10, 9), left: Q.telegraph, total: Q.telegraph }; assert.equal(B.e.watcherFight.fold.q, 0);
  B.tick(Q.telegraph + .05); assert.equal(quarterOf(B.w.player.x + .5, B.w.player.y + .52), 3, 'folded to the opposite quarter'); assert.ok(B.said.includes(X.text.pageFold));
  assert.ok(Math.abs(B.w.player.x + .5 - (2 * (X.arena.centre.x + .5) - 10.5)) < 1e-9, 'mirrored through the pupil');
  const S = bench({ life: 3, player: { x: 10, y: 9 } }); S.e.watcherFight.page = true; S.e.watcherFight.sw.gap = 99; S.e.watcherFight.fold = { q: 0, left: Q.telegraph, total: Q.telegraph }; S.w.player.x = 24; S.tick(Q.telegraph + .05); assert.equal(S.w.player.x, 24, 'stepped out of the marked quarter, nothing folds');
  const K = bench({ life: 3, player: { x: 20, y: 20 } }); K.e.watcherFight.page = true; const sw = K.e.watcherFight.sw; sw.combo = WATCHER_SWORD.combos.findIndex((c) => c[0] === 'cross'); sw.step = 0; sw.gap = 0;
  K.tick(WATCHER_SWORD.cross.windup + .1); assert.equal(sw.id, 'cross'); K.tick(WATCHER_SWORD.cross.telegraph + .05); assert.ok(K.hits.some((h) => h.n === Math.round(10 * WATCHER_SWORD.cross.damage)), 'the cross cut');
});

test('the tools (life II): reflections of the Wayfarer with its own kit step out of the Reader, at most three, and fade; the reading gaze goes on', () => {
  const B = bench({ life: 2 }); B.tick(30); assert.equal(B.e.watcherFight.phase, 'stroke');
  const live = B.w.enemies.filter((q) => q.watcherReflection && !q.dead); assert.ok(live.length >= 1 && live.length <= X.v2.two.tools.max, `${live.length}`);
  assert.ok(B.reflections.every((q) => q.packAttacks.includes('clawSweep') && q.packAttacks.includes('longStab') && q.packAttacks.includes('shockwave')), 'the sweep, the lance and (a spell slotted) the shockwave');
  B.tick(X.tools.reflections.life + 2); assert.ok(B.reflections.slice(0, 2).every((q) => q.dead && q.faded), 'they fade');
  assert.ok(B.hits.some((h) => h.n === Math.round(10 * X.v2.two.gaze.damage)), 'the reading gaze goes on');
  B.e.dead = true; B.tick(.1); assert.ok(B.reflections.every((q) => q.dead), 'with it gone, they go');
});

test('caps: fields, frozen shots, its own shots in the air, reflections; in every life over a long fight; untouchable only while it turns', () => {
  for (const [life, hp] of [[1, 950], [1, 300], [2, 500], [3, 500]]) {
    const B = bench({ hp, life }); if (life === 3) B.e.watcherFight.page = true; let maxF = 0, maxS = 0, maxR = 0, maxZ = 0;
    for (let i = 0; i < 90 * 30; i++) {
      if (i % 3 === 0) B.w.projectiles.push({ id: `p${i}`, x: B.e.x + 1.5, y: B.e.y + .45, dx: 0, dy: 0, speed: 0, life: 2, damage: 10, hostile: false, path: 'straight', age: 0, hits: {} });
      B.w.player.x = 16 + 6 * Math.cos(i / 40); B.w.player.y = 15 + 6 * Math.sin(i / 40); B.tick(1 / 30); const F = B.e.watcherFight;
      maxF = Math.max(maxF, F.fields.length); maxZ = Math.max(maxZ, F.frozen.length); maxS = Math.max(maxS, B.w.projectiles.filter((q) => q.watcherShot && q.hostile && !q.mirrored).length); maxR = Math.max(maxR, B.w.enemies.filter((q) => q.watcherReflection && !q.dead).length);
      if (F.turn > 0 || F.shift || (F.sw?.change?.on && !F.sw.change.out)) assert.equal(B.e.untargetable, true); else assert.equal(!!B.e.untargetable, false); // (2026-12-31: and warded while the Swordsman rises for its change)
    }
    assert.ok(maxF <= X.caps.fields && maxZ <= X.caps.frozen && maxS <= X.caps.shots && maxR <= X.caps.reflections, `${life}/${hp}: fields ${maxF}, frozen ${maxZ}, shots ${maxS}, reflections ${maxR}`);
  }
  assert.equal(X.caps.frozen, 10); assert.equal(X.caps.reflections, 4);
  for (const f of ['src/watcher-fight.ts', 'src/watcher-fight-render.ts']) { const t = src(f).replace(/\/\/.*$/gm, ''); assert.ok(!/Math\.hypot\(/.test(t), `${f}: no Math.hypot`); assert.ok(!/Math\.random\(/.test(t), `${f}: nothing random`); }
});

test('in the Game: life I\'s lid then its eye by its bar, the dark the Gloomvast\'s, the blink punishes standing at it, a paused frame changes nothing; its lives by its blows', () => {
  const { s } = atEye('W7-GAME'), g = walkIn(s), e = boss(g); s.scenes.pending = null;
  const now = run(g, 1, { at: { x: 16, y: 25 } }); assert.equal(e.watcherFight.phase, 'lid'); assert.ok(g.gloomDarkness(), 'dark');
  const F0 = JSON.stringify(e.watcherFight); g.paused = true; g.update(1 / 30, idle, now.t += 33); g.paused = false; assert.equal(JSON.stringify(e.watcherFight), F0, 'paused: nothing moves');
  const d0 = e.damage; e.damage = 1; /* a blink she survives */ g.player.hp = g.save.maxHp; const hp0 = g.player.hp; for (let i = 0; i < 30 * (X.blink.after + X.blink.telegraph + .4); i++) { now.t += 1000 / 30; g.player.x = 16; g.player.y = 16.4; g.player.invulnerableUntil = 0; g.player.hp = Math.max(g.player.hp, 1); e.watcherFight.fields = []; e.watcherFight.fall = null; e.watcherFight.fieldsIn = 99; e.watcherFight.fallIn = 99; e.watcherFight.ring.on = false; e.watcherFight.sound = 99; g.update(1 / 30, idle, now.t); }
  assert.ok(g.player.hp < hp0, 'it blinks on whoever stands at it'); e.damage = d0;
  e.hp = Math.round(e.maxHp * .4); run(g, X.turn + 1.5, { at: { x: 16, y: 25 }, now }); assert.equal(e.watcherFight.phase, 'eye'); assert.equal(g.gloomDarkness(), null, 'the dark is the lid\'s only');
  for (const [life, phase] of [[2, 'stroke'], [3, 'page']]) { e.hp = 0; e.dead = true; g.defeatEnemy(e); assert.equal(e.dead, false); run(g, X.v2.shift + 1.5, { at: { x: 16, y: 25 }, now }); assert.equal(e.watcherFight.life, life); assert.equal(e.watcherFight.phase, phase); if (life === 2) { run(g, 10, { at: { x: 16, y: 25 }, now }); assert.ok(g.enemies.some((q) => q.watcherReflection && !q.dead), 'reflections in the Game (life II: the Reader; Tim, 2026-12-30 revised)'); } }
  assert.ok(g.enemies.filter((q) => q.watcherReflection).every((q) => q.noRewards && q.summonedBy === e.id && q.foundryName === 'A Reflection of You'));
});

test('the felling: the Lid Comes Down, three boons offered (one chosen), the Watched stage, the Threat Sigil to 15, the beasts catch up once; waking at the Refuge (Through Your Own Eyes); the eye stays shut', () => {
  const { s } = atEye('W7-FELL'); s.perception.aperture = 39652; const g = walkIn(s), e = boss(g), T = s.watcher.target; s.scenes.pending = null; s.scenes.waiting = [];
  const stage0 = stageOf(s), cap0 = tierCap(s), max0 = threatMax(s), melee0 = characterStats(s).meleeBonus ?? 0; assert.equal(max0, THREAT_SIGIL.max);
  assert.equal(watcherLastBreath(s), 'lid', 'step 9\'s hook: the Lid, by default');
  delete s.beastCeiling; for (let k = 0; k < 2; k++) { e.hp = 0; e.dead = true; g.defeatEnemy(e); assert.equal(e.dead, false, 'a turn (Tim, 2026-12-30: three lives)'); assert.ok(!s.watcher.felled, 'a turn pays nothing'); } e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.equal(s.watcher.felled, 1); assert.equal(s.watcher.at.length, 1); assert.ok(s.watcher.at[0] >= 1400, `${s.watcher.at[0]}`); assert.equal(s.watcher.ending, 'lid');
  assert.equal(s.watcher.offer.length, 3); assert.ok(s.watcher.offer.every((id) => Object.hasOwn(WATCHER_ARC.boons, id))); assert.equal(new Set(s.watcher.offer).size, 3);
  assert.ok(s.beastCeiling && s.beastCeiling.kills === 3, 'the beasts catch up once'); assert.ok(s.narrative.journal.some((j) => j.recordId === 'beast-catch-up:watcher:1'));
  assert.equal(stageOf(s), stage0 + STAGES.watched, 'the Watched stage'); assert.equal(tierCap(s), cap0 + STAGES.tiersPerStage);
  assert.equal(threatMax(s), 15); assert.equal(WATCHER_ARC.threatMax, 15);
  assert.ok(!s.echoes?.owned?.listener, 'no Listener\'s Echo for the Watcher');
  assert.equal(watcherFelled(s, 1641, 0), false, 'once per eye');
  // the next frame: awake at Ember Refuge's Wayglass, everything kept
  const pack = JSON.stringify(s.inventory), eq = JSON.stringify(s.equipment); g.player.hp = 1; const nw = run(g, 1 / 30, { hold: false }); const woke = { hp: g.player.hp, x: g.player.x, y: g.player.y }; run(g, 1 / 30, { hold: false, now: nw });
  const C = s.checkpoints['0,0']; assert.equal(g.area, 'overworld'); assert.deepEqual([g.rx, g.ry], [C.rx, C.ry]); assert.deepEqual([woke.x, woke.y], [C.x, C.y]); assert.equal(woke.hp, s.maxHp);
  assert.equal(g.message, X.text.wake); assert.equal(JSON.stringify(s.inventory), pack); assert.equal(JSON.stringify(s.equipment), eq);
  assert.equal(s.session.activeDungeonId, null); assert.ok(!Object.keys(s.session.areas).some((k) => k.startsWith('watcher-eye:')), 'the arena left and forgotten');
  assert.equal(s.watcher.woke, true); assert.equal(s.scenes.pending?.sceneId, 'watcher-lid-down'); assert.deepEqual(s.scenes.waiting, ['watcher-own-eyes'], 'Through Your Own Eyes after it');
  for (const id of ['felled', 'woke']) assert.ok(s.narrative.journal.some((j) => j.recordId === `watcher-beat:${id}`));
  // the boon
  assert.equal(chooseWatcherBoon(s, 'nonsense'), false); const pick = s.watcher.offer.includes('lid-weight') ? 'lid-weight' : s.watcher.offer[0];
  const before = watcherBoonAdd({ melee: 0, magic: 0, hp: 0, guard: 0, speed: 0, stamina: 0 }, s); assert.deepEqual(before, { melee: 0, magic: 0, hp: 0, guard: 0, speed: 0, stamina: 0 });
  assert.equal(chooseWatcherBoon(s, pick), true); assert.deepEqual(s.watcher.boons, [pick]); assert.deepEqual(s.watcher.offer, []); assert.equal(chooseWatcherBoon(s, pick), false, 'one');
  const B = WATCHER_ARC.boons[pick], after = watcherBoonAdd({ melee: 0, magic: 0, hp: 0, guard: 0, speed: 0, stamina: 0 }, s); for (const k of Object.keys(after)) assert.equal(after[k], Number(B[k]) || 0);
  if (pick === 'lid-weight') assert.equal((characterStats(s).meleeBonus ?? 0) - melee0, 9);
  // the Threat Sigil: 15 at a Wayglass now
  const t = ensureThreatSigil(s); t.step = 10; assert.equal(threatStep(s), 10); g.threatSigilGlass = () => ({ kind: 'checkpoint' }); /* as if at a Wayglass (tests/defence-pack.test.ts covers standing at one) */ const r = g.setThreatSigil(1); assert.equal(r.ok, true); assert.equal(threatStep(s), 11); t.step = 99; assert.equal(threatStep(s), 15);
  // the eye stays shut: its section is the ground it always was; the compass rests
  const R = s.watcher.reopened?.[0]?.target; assert.ok(R && Math.hypot(R.rx, R.ry) >= 2500, 'step 10: the eye opens again farther out'); assert.equal(watcherEyeOpen(s), false, 'Tim, 2026-12-30: shut until Immersion is raised past the depth it fell at (watcher-depth.ts)'); s.immersion = { unlocked: 1, level: 1 }; assert.equal(watcherEyeOpen(s), true); assert.deepEqual(watcherQuestTarget(s), R); assert.ok(watcherLead(s)); /* step 10 (watcher-reopen.ts): the compass follows the reopened eye, not this one */
  s.scenes.pending = null; s.scenes.waiting = []; const back = walkIn(s); assert.equal(back.area, 'overworld'); assert.deepEqual([back.rx, back.ry], [T.rx, T.ry]);
  // the spider knows the lines written and the scenes seen, never more
  const lore = watcherKnown(s).map((q) => q.title); assert.ok(lore.includes('The Lid Comes Down')); assert.ok(!lore.includes('Through the Gate'));
  assert.ok(watcherKnown(s).some((q) => q.journal === WATCHER_ARC.beats.find((b) => b.id === 'felled').line), 'its line, once written');
});

test('before the Watcher falls the Threat Sigil tops out at 10 and no stage is added; a save holding 15 before then reads 10', () => {
  const s = fresh('W7-SIGIL'); s.farArray.listeners = 3; const t = ensureThreatSigil(s); t.step = 15; assert.equal(threatStep(s), 10); assert.equal(threatMax(s), 10);
  const st = stageOf(s); s.watcher = { ...s.watcher, felled: 1 }; assert.equal(stageOf(s), st + 1); assert.equal(threatStep(s), 15);
});

// Tim, 2026-12-30 ("you can't save mid-fight, you have to complete the full fight"): this test held that a save made mid-fight
// resumed it exactly; it now holds that it does not (a fresh fight from life I, on the floor as laid, the Wayfarer at the entry), and
// still that a load into an arena whose eye has been felled since wakes her at the Refuge. tests/watcher-three.test.ts holds every life
// and the last breath, which is kept.
test('a save made mid-fight loads a fresh fight: life I, whole, its reflections gone, the Wayfarer at the entry; a load into a felled eye\'s arena wakes at the Refuge', () => {
  const { s } = atEye('W7-RESUME'), g = walkIn(s), e = boss(g); s.scenes.pending = null;
  run(g, 2, { at: { x: 16, y: 25 } }); e.hp = Math.round(e.maxHp * .2); const now = run(g, X.turn + 4, { at: { x: 12, y: 22 } }); assert.equal(e.watcherFight.phase, 'eye');
  run(g, 1 / 30, { at: { x: 12, y: 22 }, now });
  g.snapshotArea(false); const s2 = migrateSave(copy(s)), g2 = new Game(s2, 0); g2.rx = g.rx; g2.ry = g.ry; g2.loadArea('dungeon', false);
  const e2 = boss(g2); assert.equal(e2.hp, e2.maxHp); assert.equal(e2.watcherFight.life, 1); assert.equal(e2.watcherFight.phase, 'lid'); assert.equal(e2.watcherFight.total, e.watcherFight.total);
  assert.ok(!g2.enemies.some((q) => q.watcherReflection)); assert.deepEqual([g2.player.x, g2.player.y], [X.arena.entry.x, X.arena.entry.y]);
  // a load into an arena whose eye has been felled since wakes the Wayfarer at the Refuge
  const s3 = copy(s2); s3.watcher.felled = 1; s3.watcher.at = [1500]; s3.watcher.offer = ['unread', 'unwritten', 'open-eye']; assert.equal(watcherWakeDue(s3, s3.session.activeDungeonId), true);
  const g3 = new Game(migrateSave(s3), 0); g3.rx = g.rx; g3.ry = g.ry; g3.loadArea('dungeon', false); run(g3, 1 / 30, { hold: false }); assert.equal(g3.area, 'overworld'); assert.deepEqual([g3.rx, g3.ry], [0, 0]);
});

test('migration: the new fields are kept when sound, mended when not, absent when never set; unknown fields kept; a journey from before is untouched', () => {
  const s = fresh('W7-MIG'), base = copy(migrateSave(copy(s)).watcher); assert.ok(!('felled' in base) && !('boons' in base) && !('offer' in base) && !('at' in base) && !('seen' in base) && !('woke' in base));
  assert.deepEqual(migrateSave(copy(s)).watcher, freshSave().watcher, 'fresh and migrated alike');
  s.watcher = { ...s.watcher, felled: '2.7', at: [1500.4, 'x', 1700, 9], boons: ['unread', 'toString', 'nope'], offer: ['open-eye', 'open-eye', 'unwritten', 'unread', 'coterminous'], seen: 'yes', woke: true, mystery: { kept: 1 } };
  const m = migrateSave(copy(s)).watcher; assert.equal(m.felled, 2); assert.deepEqual(m.at, [1500, 0]); assert.deepEqual(m.boons, ['unread']); assert.deepEqual(m.offer, ['open-eye', 'unwritten', 'unread']); assert.ok(!('seen' in m)); assert.equal(m.woke, true); assert.deepEqual(m.mystery, { kept: 1 });
  const n = migrateSave(copy({ ...s, watcher: { ...s.watcher, felled: 1, boons: ['unread'], offer: ['open-eye'] } })).watcher; assert.deepEqual(n.offer, [], 'no offer once its boon is chosen');
  assert.deepEqual(migrateSave(copy(migrateSave(copy(s)))).watcher, m, 'stable');
  // a Watcher saved mid-fight in an older state shape starts its rhythm afresh, never throws
  const B = bench(); B.e.watcherFight = { v: 0, phase: 'nonsense' }; B.tick(.1); assert.equal(B.e.watcherFight.v, X.version); assert.equal(X.version, 2, 'v2 (Tim, 2026-12-30)');
  const t = tuneWatcher({ maxHp: 1, hp: 1, damage: 1, sigilHp: 3 }, fresh('T'), {}); assert.ok(t.maxHp > 1 && !('sigilHp' in t) && t.watcherBoss);
});

test('scenes and paintings: The Watcher Seen, The Lid Comes Down, Through Your Own Eyes; the Watcher never speaks', () => {
  for (const [id, paint] of [['watcher-seen', 'watcherSeen'], ['watcher-lid-down', 'lidDown'], ['watcher-own-eyes', 'ownEyes']]) {
    const d = SCENE_DEFINITIONS[id]; assert.ok(d && d.shots.length === 3 && d.replay && d.skippable, id); assert.ok(d.shots.some((q) => q.scene === paint)); assert.ok(GAME_STORY_SCENES[paint]); assert.ok(storyScene(paint, 0)?.layers?.length);
    assert.ok(d.shots.every((q) => !/[“"]/.test(q.caption)), `${id}: no words spoken`);
  }
  for (const b of ['seen', 'felled', 'woke']) assert.ok(WATCHER_ARC.beats.some((q) => q.id === b && q.movement === 'Coda'));
});

// A stand-and-swing duel (tests/beast-endurance.test.ts's way): four builds, each tapping the weapon at the Watcher's lid, health held.
// Tim, 2026-12-30: this test held v1's tuning (a heavy blow about a third of her health, a minute of the weapon alone). v2 sets the
// Watcher at the Questing Beast's strength (tests/watcher-three.test.ts holds its parity, its health floor and the duels), with v1 the
// floor under it: here, never weaker than v1 (its health and blow at least v1's, a heavy blow at least v1's third), a lesser move well
// under a heavy one; and with its health set back to v1's, the weapon alone still fells it through all three lives.
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function wayfarer(points, [d, v, r], armour = 1) {
  const [level, power, arm, aperture] = STAGE[points], s = fresh('W7-DUEL'); s.level = level; s.perception.aperture = aperture; s.farArray.listeners = 3;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: Math.round(arm * armour) };
  s.maxHp = s.hp = characterStats(s).maxHp; return s;
}
test('a headless duel: early, mid, late and endgame builds; never weaker than v1 (a heavy blow at least a third of their health), a lesser move well under it; at v1\'s health the weapon alone fells it through its three lives', { timeout: 600000 }, () => {
  for (const points of [20, 110, 460, 900]) for (const [name, b, arm] of [['average', [.5, .25, .25], 1], ['damage', [.7, .3, 0], 1], ['tank', [0, 2 / 3, 1 / 3], 1.5]]) {
    const s = wayfarer(points, b, arm), id = watcherArenaId(s.seed, 500, 1500, 0); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 499, ry: 1500, x: 30, y: 16 };
    const g = new Game(s, 0); g.rx = 499; g.ry = 1500; g.loadArea('dungeon', false); const e = boss(g), p = g.player, st = characterStats(s), scale = BOSS_PACE.damage * damageTakenScale(s, false, st), v1 = watcherV1Vitals(s, st, 0);
    const heavy = Math.ceil(e.damage * X.v2.one.gaze.damage * scale) / s.maxHp, chip = Math.ceil(e.damage * X.v2.one.tears.damage * scale) / s.maxHp;
    assert.ok(e.damage >= v1.damage && e.watcherFight.total >= v1.hp, `${points} ${name}: never under v1`); assert.ok(heavy > .3, `${points} ${name}: a heavy blow takes ${(heavy * 100).toFixed(0)}%`); assert.ok(chip < heavy / 3, `${points} ${name}: a lesser move ${(chip * 100).toFixed(0)}%`);
    const F = e.watcherFight; F.bars = X.v2.bars.map((k) => Math.max(1, Math.round(v1.hp * k))); e.maxHp = e.hp = F.bars[0]; // at v1's health
    p.x = 16; p.y = 16.6; let now = 1000, t = 0;
    for (; t < 400 && !e.dead && e.hp > 0 && g.area === 'dungeon'; t += 1 / 30) { now += 1000 / 30; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      p.invulnerableUntil = now + 1e6; /* never felled here: a blow of v2 can take a whole early build at once */ g.update(1 / 30, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); p.hp = g.save.maxHp; p.invulnerableUntil = 0; p.stunnedUntil = 0; }
    assert.ok(e.dead || e.hp <= 0 || g.area === 'overworld', `${points} ${name}: felled (life ${F.life})`); assert.ok(t > 30 && t < 260, `${points} ${name}: ${t.toFixed(1)} s of the weapon alone`);
  }
});

test('the sweep: no ground generates differently with the eye open, felled or never reached; the arena is laid only from its own id', () => {
  const { s } = atEye('W7-SWEEP'), none = fresh('W7-SWEEP'), T = s.watcher.target, felled = copy(s); felled.watcher.felled = 1;
  const sites = s.watcher.sites, theirs = (q) => [sites.lid, sites.slash, sites.tools].some((c) => c && Math.max(Math.abs(q.rx - c.rx), Math.abs(q.ry - c.ry)) <= 6) || Math.max(Math.abs(q.rx - sites.eye.X), Math.abs(q.ry - sites.eye.Y)) <= 6;
  const hash = (g) => JSON.stringify({ t: g.map.tiles, o: g.map.objects.map((o) => (o.reciter ? { id: o.id, reciter: o.reciter, x: o.x, y: o.y } : { ...o, talk: undefined })), e: g.map.enemySpawns });
  // step 8 (watcher-after.ts): ground first seen after the felling stands its tombs open (their state and name); all else is as before
  const calm = (g) => { for (const o of g.map.objects) if (o.kind === 'watcherTomb' && o.stoodOpen) { o.state = 'sealed'; o.name = 'Pristine Tomb of the Watcher'; delete o.stoodOpen; } return g; };
  const around = []; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) around.push({ rx: T.rx + dx, ry: T.ry + dy }); for (let i = 0; i < 40; i++) around.push({ rx: 1000 + i * 3, ry: -200 + i * 7 });
  let n = 0; for (const q of around) { if (theirs(q)) continue; const a = hash(load(copy(s), q.rx, q.ry)), b = hash(load(copy(none), q.rx, q.ry)), c = hash(calm(load(copy(felled), q.rx, q.ry))); assert.equal(a, b, `${q.rx},${q.ry}`); assert.equal(c, b, `${q.rx},${q.ry} felled`); n++; }
  assert.ok(n >= 100, `${n}`);
  // the eye's own section, loaded (after the felling) is the ground it always was
  assert.equal(hash(calm(load(copy(felled), T.rx, T.ry))), hash(load(copy(none), T.rx, T.ry)));
  // generatePinnedDungeon dispatches an arena id to the arena alone, and pins only its own history
  const g = walkIn(copy(s)); assert.equal(g.map.recipe, 'watcher-arena'); assert.equal(g.save.consequences.dungeons[g.areaId()].watcherArena, X.arena.version); /* the floor's pin stays 1 (Tim, 2026-12-30: v2 is the fight's) */
});
