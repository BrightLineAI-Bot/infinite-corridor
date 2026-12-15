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
import { stageOf, tierCap, threatMax, threatStep, THREAT_SIGIL, STAGES, ensureThreatSigil } from '../src/stages.ts';
import { ensureWatcher, uncutKey, watcherBoonAdd, watcherKnown, WATCHER_ARC } from '../src/watcher-arc.ts';
import { watcherQuestTarget, watcherLead } from '../src/watcher-gate.ts';
import { eyeWayMessage } from '../src/watcher-eye.ts';
import { passWatcherSlash } from '../src/watcher-slash.ts';
import { passWatcherTools } from '../src/watcher-tools.ts';
import { WATCHER_FIGHT, WATCHER_PHASES, watcherArenaId, parseWatcherArenaId, isWatcherArenaId, generateWatcherArena, watcherEyeOpen, watcherEyeAt, watcherPhaseFor, watcherBands, tickWatcher, tickWatcherReflection, watcherDarkness, watcherFelled, chooseWatcherBoon, watcherLastBreath, watcherWakeDue, quarterOf, tuneWatcher } from '../src/watcher-fight.ts';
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
  for (let i = 0; i < Math.round(seconds * 30); i++) { now.t += 1000 / 30; if (at) { g.player.x = at.x; g.player.y = at.y; } g.update(1 / 30, idle, now.t); if (hold) { g.player.hp = 1e7; g.player.invulnerableUntil = 0; } }
  return now;
}
// The fight's rules alone: a Watcher at the pupil and a world that records what it does.
function bench({ hp = 1000, save = { seed: 'B', farArray: {} }, player = { x: 16, y: 24 } } = {}) {
  const e = { id: 'w', x: X.arena.centre.x, y: X.arena.centre.y, hp, maxHp: 1000, damage: 10 }, hits = [], said = [], reflections = [];
  const w = { dt: 1 / 30, save, player: { ...player }, enemies: [e], projectiles: [], kit: { tool: true, spell: true }, open: () => true,
    hurt: (_, n, o) => { hits.push({ n, ...o }); return true; }, say: (t) => said.push(t),
    reflect: (owner, x, y, i, f) => { const c = { id: `${owner.id}:reflection:${i}`, x, y, watcherReflection: true, summonedBy: owner.id, hp: 10, maxHp: 10, baseDamage: 5, ...f }; w.enemies.push(c); reflections.push(c); return c; },
    fold: (x, y) => { w.player.x = x; w.player.y = y; return true; } };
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

test('the lid: dark (darker for "close the last line"), its sound, pressure fields round the Wayfarer that burst, and the lid falling round it', () => {
  const B = bench(); assert.equal(watcherDarkness(B.e, B.w.save), null, 'no state, no dark'); B.tick(.1);
  assert.equal(B.e.watcherFight.phase, 'lid'); assert.equal(watcherDarkness(B.e, B.w.save).light, X.lid.light);
  assert.equal(watcherDarkness(B.e, { farArray: { ending: 'close' } }).light, X.lid.closed); assert.ok(X.lid.closed.inner < X.lid.light.inner, 'closing the last line darkens it');
  B.tick(X.lid.fields.every); assert.ok(B.e.watcherFight.fields.length >= 1, 'fields laid'); assert.ok(B.e.watcherFight.fields.some((f) => Math.abs(f.x - B.w.player.x - .5) < 1e-9 && Math.abs(f.y - B.w.player.y - .52) < 1e-9), 'one where the Wayfarer stands');
  const fieldBlow = Math.round(10 * X.lid.fields.damage); B.tick(X.lid.fields.arming + .1); assert.ok(B.hits.some((h) => h.n === fieldBlow), 'a field bursts on whoever stays in it');
  const C = bench({ player: { x: 16, y: 18 } }); C.tick(X.lid.fall.first + X.lid.fall.telegraph + .1); assert.ok(C.hits.some((h) => h.n === Math.round(10 * X.lid.fall.damage)), 'the lid falls on the middle of the floor');
  const D = bench({ player: { x: 16, y: 26 } }); D.e.watcherFight = null; D.tick(X.lid.fall.first + X.lid.fall.telegraph + .1); assert.ok(!D.hits.some((h) => h.n === Math.round(10 * X.lid.fall.damage)), 'out past its ring, the fall misses');
  const pings = B.e.watcherFight.ping; B.tick(X.lid.sound * 2); assert.ok(B.e.watcherFight.ping >= pings + 2, 'it is heard');
});

test('the eye: shots that come near freeze and come back (the mirror, at most 10); the gaze follows, locks, then cuts its line; tears', () => {
  const B = bench({ hp: 700 }); B.tick(X.turn + .1); assert.equal(B.e.watcherFight.phase, 'eye'); assert.ok(B.said.includes(X.text.phase.eye));
  assert.equal(X.eye.freeze, MIRROR_FORM.freeze, "the Listener's mirror, as it is");
  const c = { x: B.e.x + .5, y: B.e.y + .45 }; for (let i = 0; i < 15; i++) B.w.projectiles.push({ id: `s${i}`, x: c.x + 1, y: c.y, dx: 0, dy: 0, speed: 0, life: 9, damage: 40, hostile: false, path: 'straight', age: 0, hits: {} });
  B.tick(1 / 30); assert.equal(B.e.watcherFight.frozen.length, 10, 'ten at most'); assert.equal(B.w.projectiles.filter((q) => !q.hostile && !q.dead).length, 5);
  B.tick(MIRROR_FORM.freeze.hold + .1); const back = B.w.projectiles.filter((q) => q.mirrored); assert.ok(back.length >= 1 && back.every((q) => q.hostile && q.damage === Math.round(40 * MIRROR_FORM.freeze.share)), 'thrown back at its share');
  const G = bench({ hp: 700, player: { x: 16, y: 22 } }); G.tick(X.turn + X.eye.gaze.first + .05); assert.ok(G.e.watcherFight.gaze, 'the gaze opens'); assert.ok(G.e.watcherFight.gaze.track > 0);
  G.tick(X.eye.gaze.track + X.eye.gaze.lock + .1); assert.ok(G.hits.some((h) => h.n === Math.round(10 * X.eye.gaze.damage)), 'standing on its line, it cuts');
  const H = bench({ hp: 700, player: { x: 16, y: 22 } }); H.tick(X.turn + X.eye.gaze.first + X.eye.gaze.track + .05); H.w.player.x = 24; H.tick(X.eye.gaze.lock + .1); assert.ok(!H.hits.some((h) => h.n === Math.round(10 * X.eye.gaze.damage)), 'off its line once it has locked, it misses');
  const T = bench({ hp: 700 }); T.tick(X.turn + X.eye.tears.every + .05); assert.equal(T.w.projectiles.filter((q) => q.watcherShot).length, X.eye.tears.count, 'a ring of tears');
  // "leave it open" lengthens the eye
  assert.equal(watcherPhaseFor(.45, { farArray: {} }), 'slash'); assert.equal(watcherPhaseFor(.45, { farArray: { ending: 'open' } }), 'eye'); assert.ok(watcherBands({ farArray: { ending: 'open' } }).slash < watcherBands({}).slash);
  assert.deepEqual(['lid', 'eye', 'slash', 'tools'].map((p, i) => watcherPhaseFor([.9, .6, .4, .1][i], {})), [...WATCHER_PHASES]);
});

test('the slash: the quarter the Wayfarer stands in is marked, then folded over to the opposite one through the pupil; the cut across the floor', () => {
  const B = bench({ hp: 400, player: { x: 10, y: 9 } }); B.tick(X.turn + X.slash.fold.first + .05); assert.equal(B.e.watcherFight.phase, 'slash');
  const F = B.e.watcherFight.fold; assert.ok(F, 'a quarter marked'); assert.equal(F.q, quarterOf(10, 9)); assert.equal(F.q, 0);
  B.tick(X.slash.fold.telegraph + .05); assert.equal(quarterOf(B.w.player.x + .5, B.w.player.y + .52), 3, 'folded to the opposite quarter'); assert.ok(B.said.includes(X.text.fold));
  assert.ok(Math.abs(B.w.player.x + .5 - (2 * (X.arena.centre.x + .5) - 10.5)) < 1e-9, 'mirrored through the pupil');
  const S = bench({ hp: 400, player: { x: 10, y: 9 } }); S.tick(X.turn + X.slash.fold.first + .05); S.w.player.x = 24; S.tick(X.slash.fold.telegraph + .05); assert.equal(S.w.player.x, 24, 'stepped out of the marked quarter, nothing folds');
  const K = bench({ hp: 400, player: { x: 20, y: 20 } }); K.tick(X.turn + X.slash.cut.first + .05); assert.ok(K.e.watcherFight.cut, 'the cut laid through where they stood'); K.tick(X.slash.cut.telegraph + .05); assert.ok(K.hits.some((h) => h.n === Math.round(10 * X.slash.cut.damage)));
});

test('the tools: reflections of the Wayfarer with its own kit step out, at most four, and fade; the gaze and the cut go on', () => {
  const B = bench({ hp: 100 }); B.tick(X.turn + 20); assert.equal(B.e.watcherFight.phase, 'tools');
  const live = B.w.enemies.filter((q) => q.watcherReflection && !q.dead); assert.ok(live.length >= 1 && live.length <= X.caps.reflections, `${live.length}`);
  assert.ok(B.reflections.every((q) => q.packAttacks.includes('clawSweep') && q.packAttacks.includes('longStab') && q.packAttacks.includes('shockwave')), 'the sweep, the lance and (a spell slotted) the shockwave');
  B.tick(X.tools.reflections.life + 2); assert.ok(B.reflections.slice(0, 2).every((q) => q.dead && q.faded), 'they fade');
  assert.ok(B.hits.some((h) => h.n === Math.round(10 * X.eye.gaze.damage)) || B.hits.some((h) => h.n === Math.round(10 * X.slash.cut.damage)), 'the gaze and the cut go on');
  B.e.dead = true; B.tick(.1); assert.ok(B.reflections.every((q) => q.dead), 'with it gone, they go');
});

test('caps: fields, frozen shots, its own shots in the air, reflections; in every phase over a long fight; untouchable only while it turns', () => {
  for (const hp of [950, 700, 400, 100]) {
    const B = bench({ hp }); let maxF = 0, maxS = 0, maxR = 0, maxZ = 0;
    for (let i = 0; i < 90 * 30; i++) {
      if (i % 3 === 0) B.w.projectiles.push({ id: `p${i}`, x: B.e.x + 1.5, y: B.e.y + .45, dx: 0, dy: 0, speed: 0, life: 2, damage: 10, hostile: false, path: 'straight', age: 0, hits: {} });
      B.w.player.x = 16 + 6 * Math.cos(i / 40); B.w.player.y = 15 + 6 * Math.sin(i / 40); B.tick(1 / 30); const F = B.e.watcherFight;
      maxF = Math.max(maxF, F.fields.length); maxZ = Math.max(maxZ, F.frozen.length); maxS = Math.max(maxS, B.w.projectiles.filter((q) => q.watcherShot && q.hostile && !q.mirrored).length); maxR = Math.max(maxR, B.w.enemies.filter((q) => q.watcherReflection && !q.dead).length);
      if (F.turn > 0) assert.equal(B.e.untargetable, true); else assert.equal(!!B.e.untargetable, false);
    }
    assert.ok(maxF <= X.caps.fields && maxZ <= X.caps.frozen && maxS <= X.caps.shots && maxR <= X.caps.reflections, `${hp}: fields ${maxF}, frozen ${maxZ}, shots ${maxS}, reflections ${maxR}`);
  }
  assert.equal(X.caps.frozen, 10); assert.equal(X.caps.reflections, 4);
  for (const f of ['src/watcher-fight.ts', 'src/watcher-fight-render.ts']) { const t = src(f).replace(/\/\/.*$/gm, ''); assert.ok(!/Math\.hypot\(/.test(t), `${f}: no Math.hypot`); assert.ok(!/Math\.random\(/.test(t), `${f}: nothing random`); }
});

test('in the Game: the phases follow its health, the dark is the Gloomvast\'s, the blink punishes standing at its lid, and a paused frame changes nothing', () => {
  const { s } = atEye('W7-GAME'), g = walkIn(s), e = boss(g); s.scenes.pending = null;
  const now = run(g, 1, { at: { x: 16, y: 25 } }); assert.equal(e.watcherFight.phase, 'lid'); assert.ok(g.gloomDarkness(), 'dark');
  const F0 = JSON.stringify(e.watcherFight); g.paused = true; g.update(1 / 30, idle, now.t += 33); g.paused = false; assert.equal(JSON.stringify(e.watcherFight), F0, 'paused: nothing moves');
  g.player.hp = g.save.maxHp; const hp0 = g.player.hp; for (let i = 0; i < 30 * (X.blink.after + X.blink.telegraph + .4); i++) { now.t += 1000 / 30; g.player.x = 16; g.player.y = 16.4; g.player.invulnerableUntil = 0; e.watcherFight.fields = []; e.watcherFight.fall = null; e.watcherFight.fieldsIn = 99; e.watcherFight.fallIn = 99; g.update(1 / 30, idle, now.t); }
  assert.ok(g.player.hp < hp0, 'it blinks on whoever stands at its lid');
  for (const [share, phase] of [[.7, 'eye'], [.45, 'slash'], [.2, 'tools']]) { e.hp = Math.round(e.maxHp * share); run(g, X.turn + 1.5, { at: { x: 16, y: 25 }, now }); assert.equal(e.watcherFight.phase, phase); }
  assert.equal(g.gloomDarkness(), null, 'the dark is the lid\'s only');
  assert.ok(g.enemies.filter((q) => q.watcherReflection && !q.dead).length >= 1, 'reflections in the Game');
  assert.ok(g.enemies.filter((q) => q.watcherReflection).every((q) => q.noRewards && q.summonedBy === e.id && q.foundryName === 'A Reflection of You'));
});

test('the felling: the Lid Comes Down, three boons offered (one chosen), the Watched stage, the Threat Sigil to 15, the beasts catch up once; waking at the Refuge (Through Your Own Eyes); the eye stays shut', () => {
  const { s } = atEye('W7-FELL'); s.perception.aperture = 39652; const g = walkIn(s), e = boss(g), T = s.watcher.target; s.scenes.pending = null; s.scenes.waiting = [];
  const stage0 = stageOf(s), cap0 = tierCap(s), max0 = threatMax(s), melee0 = characterStats(s).meleeBonus ?? 0; assert.equal(max0, THREAT_SIGIL.max);
  assert.equal(watcherLastBreath(s), 'lid', 'step 9\'s hook: the Lid, by default');
  delete s.beastCeiling; e.hp = 0; e.dead = true; g.defeatEnemy(e);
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
  const R = s.watcher.reopened?.[0]?.target; assert.ok(R && Math.hypot(R.rx, R.ry) >= 2500, 'step 10: the eye opens again farther out'); assert.equal(watcherEyeOpen(s), true); assert.deepEqual(watcherQuestTarget(s), R); assert.ok(watcherLead(s)); /* step 10 (watcher-reopen.ts): the compass follows the reopened eye, not this one */
  s.scenes.pending = null; s.scenes.waiting = []; const back = walkIn(s); assert.equal(back.area, 'overworld'); assert.deepEqual([back.rx, back.ry], [T.rx, T.ry]);
  // the spider knows the lines written and the scenes seen, never more
  const lore = watcherKnown(s).map((q) => q.title); assert.ok(lore.includes('The Lid Comes Down')); assert.ok(!lore.includes('Through the Gate'));
  assert.ok(watcherKnown(s).some((q) => q.journal === WATCHER_ARC.beats.find((b) => b.id === 'felled').line), 'its line, once written');
});

test('before the Watcher falls the Threat Sigil tops out at 10 and no stage is added; a save holding 15 before then reads 10', () => {
  const s = fresh('W7-SIGIL'); s.farArray.listeners = 3; const t = ensureThreatSigil(s); t.step = 15; assert.equal(threatStep(s), 10); assert.equal(threatMax(s), 10);
  const st = stageOf(s); s.watcher = { ...s.watcher, felled: 1 }; assert.equal(stageOf(s), st + 1); assert.equal(threatStep(s), 15);
});

test('a save made mid-fight resumes exactly: the phase, its health, every timer, the fields, the frozen shots, the gaze, the reflections and their lives', () => {
  const { s } = atEye('W7-RESUME'), g = walkIn(s), e = boss(g); s.scenes.pending = null;
  run(g, 2, { at: { x: 16, y: 25 } }); e.hp = Math.round(e.maxHp * .2); const now = run(g, X.turn + 4, { at: { x: 12, y: 22 } });
  for (let i = 0; i < 3; i++) g.projectiles.push({ id: `mine${i}`, x: e.x + .5 + 1, y: e.y + .45, dx: 0, dy: 0, speed: 0, life: 9, damage: 30, hostile: false, path: 'straight', age: 0, hits: {}, owner: 'player' });
  run(g, 1 / 30, { at: { x: 12, y: 22 }, now });
  const F = copy(e.watcherFight), hp = e.hp, refl = g.enemies.filter((q) => q.watcherReflection && !q.dead).map((q) => ({ id: q.id, hp: q.hp, life: q.life, x: q.x, y: q.y }));
  assert.equal(F.phase, 'tools'); assert.ok(refl.length >= 1, 'reflections out'); assert.ok(F.frozen.length >= 1, 'shots held');
  g.snapshotArea(false); const s2 = migrateSave(copy(s)), g2 = new Game(s2, 0); g2.rx = g.rx; g2.ry = g.ry; g2.loadArea('dungeon', false);
  const e2 = boss(g2); assert.equal(e2.hp, hp); assert.deepEqual(e2.watcherFight, F); assert.equal(e2.maxHp, e.maxHp); assert.equal(e2.damage, e.damage);
  assert.deepEqual(g2.enemies.filter((q) => q.watcherReflection && !q.dead).map((q) => ({ id: q.id, hp: q.hp, life: q.life, x: q.x, y: q.y })), refl);
  // and runs on as the first does (the Watcher's own clock; its reflections held back so the pack AI does not differ)
  for (const k of [g, g2]) { k.enemies = k.enemies.filter((q) => !q.watcherReflection); k.projectiles = k.projectiles.filter((q) => q.watcherShot); }
  const n1 = { t: now.t }, n2 = { t: 9e5 }; run(g, 3, { at: { x: 12, y: 22 }, now: n1 }); run(g2, 3, { at: { x: 12, y: 22 }, now: n2 });
  const strip = (q) => { const o = copy(q); delete o.reflected; delete o.reflectIn; delete o.seq; return o; };
  assert.deepEqual(strip(e2.watcherFight), strip(e.watcherFight), 'the same three seconds on');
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
  const B = bench(); B.e.watcherFight = { v: 0, phase: 'nonsense' }; B.tick(.1); assert.equal(B.e.watcherFight.v, X.version);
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
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function wayfarer(points, [d, v, r], armour = 1) {
  const [level, power, arm, aperture] = STAGE[points], s = fresh('W7-DUEL'); s.level = level; s.perception.aperture = aperture; s.farArray.listeners = 3;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: Math.round(arm * armour) };
  s.maxHp = s.hp = characterStats(s).maxHp; return s;
}
test('a headless duel: early, mid, late and endgame builds; a heavy blow takes about a third of their health (three fell them), a lesser move under a tenth; about a minute of the weapon alone', { timeout: 600000 }, () => {
  for (const points of [20, 110, 460, 900]) for (const [name, b, arm] of [['average', [.5, .25, .25], 1], ['damage', [.7, .3, 0], 1], ['tank', [0, 2 / 3, 1 / 3], 1.5]]) {
    const s = wayfarer(points, b, arm), id = watcherArenaId(s.seed, 500, 1500, 0); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 499, ry: 1500, x: 30, y: 16 };
    const g = new Game(s, 0); g.rx = 499; g.ry = 1500; g.loadArea('dungeon', false); const e = boss(g), p = g.player, scale = BOSS_PACE.damage * damageTakenScale(s, false, characterStats(s));
    const heavy = Math.ceil(e.damage * X.eye.gaze.damage * scale) / s.maxHp, chip = Math.ceil(e.damage * X.eye.tears.damage * scale) / s.maxHp;
    assert.ok(heavy > .3 && heavy < .5, `${points} ${name}: a heavy blow takes ${(heavy * 100).toFixed(0)}%`); assert.ok(Math.ceil(1 / heavy) <= 3, 'three heavy blows fell it'); assert.ok(chip < .12, `${points} ${name}: a lesser move ${(chip * 100).toFixed(0)}%`);
    p.x = 16; p.y = 16.6; let now = 1000, t = 0;
    for (; t < 300 && !e.dead && e.hp > 0 && g.area === 'dungeon'; t += 1 / 30) { now += 1000 / 30; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      g.update(1 / 30, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); p.hp = g.save.maxHp; p.invulnerableUntil = 0; }
    assert.ok(e.dead || e.hp <= 0, `${points} ${name}: felled`); assert.ok(t > 30 && t < 100, `${points} ${name}: ${t.toFixed(1)} s of the weapon alone`);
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
  const g = walkIn(copy(s)); assert.equal(g.map.recipe, 'watcher-arena'); assert.equal(g.save.consequences.dungeons[g.areaId()].watcherArena, X.version);
});
