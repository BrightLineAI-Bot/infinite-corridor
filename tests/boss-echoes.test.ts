// The Boss Echoes (2026-12-27; echoes.ts BOSS_ECHO): eight Echoes taught by bosses that taught none, filling the build gaps Tim named:
// dodge bursts for Might (Cave-In), Finesse (Shear Line), Focus (Gloam Nova), a stamina-paid one (Kiln Toll), a dodge that echoes a running
// spell (Holding Course), a melee on-hit that a dodge cashes in (the Tithe), a charged-release copy (Second Casting) and a cast ward (Bound Ward).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ECHOES, ECHO_IDS, BOSS_ECHO, BOSS_ECHO_ROWS, BOSS_POP_IDS, echoDrop, echoEvent, titheOf, bindGuard, bossEchoFxOf, kilnTollCost, ensureEchoState, notchesUsed } from '../src/echoes.ts';
import { MONSTER_PACK } from '../src/monster-pack.ts';
import { WORLD_BEASTS } from '../src/world-beasts.ts';
import { freshSave } from '../src/types.ts';
import { Game, PLAYER_CLOCKS, RESUME_PLAYER_CLOCKS, GAME_LIST_CLOCKS, shiftClocks } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { crippleStacks } from '../src/cripple.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { SPELLS } from '../src/items.ts';

const B = BOSS_ECHO, IDS = Object.keys(BOSS_ECHO_ROWS);
function arena(echoes, foes = [[11.6, 10]], hp = 5000) {
  const s = freshSave(); s.seed = 'BOSS-ECHO'; s.level = 30; const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon';
  for (const id of echoes) s.echoes.owned[id] = true;
  s.echoes.equipped = [...echoes];
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', stamina: 60, hp: 80 }); s.maxStamina = 60; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp, maxHp: hp, damage: 0, cooldown: 1e9, speed: 0 }));
  return { s, g, p: g.player };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false };
const run = (g, ms, from, input = idle) => { for (let t = 0; t < ms; t += 50) g.update(.05, input, from + t); return from + ms; };
const once = (key, x = 1, y = 0) => { let done = false; return { state: { x, y }, consume: (k) => k === key && !done && (done = true) }; };
const lost = (g) => g.enemies.map((e) => e.maxHp - e.hp);

test('eight Boss Echoes: each its boss\'s own, certain on the first kill, 1-2 notches, named and described; none is a world beast\'s', () => {
  assert.equal(IDS.length, 8);
  for (const id of IDS) {
    const e = ECHOES[id]; assert.ok(ECHO_IDS.includes(id), id); assert.ok(MONSTER_PACK[id], `${id} is a pack kind`); assert.equal(WORLD_BEASTS[id], undefined, `${id}: not a world beast`);
    assert.ok(e.cost >= 1 && e.cost <= 2 && e.name && e.text && e.trigger && e.certain && e.creature === MONSTER_PACK[id].name, id);
    assert.ok(MONSTER_PACK[id].unique, `${id}: a unique boss`);
    const s = freshSave(); assert.equal(echoDrop(s, { id: `${id}-1`, kind: id, packKind: true, boss: true }, true, 1), id, `${id}: the first kill leaves it`);
    assert.equal(echoDrop(s, { id: `${id}-2`, kind: id, packKind: true, boss: true }, true, 2), null, 'owned once');
    assert.equal(echoDrop(freshSave(), { id: `${id}-3`, kind: id, packKind: true, summonedBy: 'x' }, true, 3), null, 'never a summon');
  }
  assert.deepEqual([...BOSS_POP_IDS].sort(), IDS.filter((id) => id !== B.casting.id && id !== B.bind.id).sort(), 'the six dodge pop sources');
  assert.equal(ECHOES.astralWorm, undefined, 'the Astral Worm stays bounty-only');
});

test('a real boss kill in the game teaches its Echo (the Last Foreman, the Tollwarden, the Ligature)', () => {
  for (const kind of ['lastForeman', 'tollwarden', 'ligature', 'gloomvast']) {
    const s = freshSave(); s.seed = `BOSS-KILL-${kind}`; const g = new Game(s, 0);
    const e = createCombatant(kind, 10, 10, true, []); e.id = `${kind}-boss`; g.enemies.push(e); e.hp = 0; e.dead = true; g.defeatEnemy(e);
    assert.equal(s.echoes.owned[kind], true, kind);
  }
});

test('Cave-In: where the dodge ends a shockwave strikes and staggers the foes round her, at most once every gapMs; it grows with Might', () => {
  const { g, p } = arena([B.caveIn.id], [[11.4, 10], [11.6, 10.6]]);
  g.update(.05, once('dodge'), 1000); assert.equal(bossEchoFxOf(g).filter((q) => q.on && q.kind === 'cave').length, 1, 'laid for the dodge\'s end');
  const end = p.dodgeUntil; assert.ok(lost(g).every((n) => n === 0), 'nothing until the dodge ends');
  run(g, Math.max(100, end - 1050 + 100), 1050); assert.ok(lost(g).every((n) => n > 0), `struck ${lost(g)}`); assert.ok(g.enemies.some((e) => e.hitStun >= B.caveIn.stagger - .1), 'staggered');
  const weak = arena([B.caveIn.id]).g.dodgePopScale(1000).cavePop, strong = arena([B.caveIn.id]); strong.s.stats.Might = 60; assert.ok(strong.g.dodgePopScale(1000).cavePop > weak * 2, 'Might grows it');
  const t = arena([B.caveIn.id]); t.g.update(.05, once('dodge'), 1000); t.p.dodgeUntil = 0; t.p.dodgeReadyAt = 0; t.p.stamina = 60; t.g.update(.05, once('dodge'), 1300);
  assert.equal(t.p.echoCaveReadyAt, 1000 + B.caveIn.gapMs, 'the gap stands'); assert.equal(bossEchoFxOf(t.g).filter((q) => q.on && q.kind === 'cave' && q.at > 1300).length, 0, 'a second dodge inside the gap lays none');
});

test('Shear Line: the dodge\'s path snaps in `cuts` cuts along it, the first Crippling; a short dash reaches on to minLen', () => {
  const { g, p } = arena([B.shear.id], [[11, 10], [14, 10]]);
  g.update(.05, once('dodge'), 1000); const q = bossEchoFxOf(g).find((r) => r.on && r.kind === 'shear'); assert.ok(q); assert.equal(q.n, B.shear.cuts);
  run(g, 900, 1050); const near = g.enemies[0], far = g.enemies[1];
  assert.ok(near.maxHp - near.hp >= g.dodgePopScale(2000).shearCut * .5 * B.shear.cuts, `cut ${near.maxHp - near.hp}`); assert.ok(crippleStacks(near) >= B.shear.cripple, 'Crippled');
  assert.equal(far.hp, far.maxHp, 'off the line: untouched'); assert.ok(!q.on, 'spent');
  const len = Math.hypot(q.x2 - q.x, q.y2 - q.y); assert.ok(len >= B.shear.minLen - 1e-6, `the wire ${len}`);
});

test('Gloam Nova: a nova where the dodge began bursts delayMs later and slows; it grows with Focus', () => {
  const { g } = arena([B.gloam.id], [[9.6, 10]]);
  g.update(.05, once('dodge'), 1000); run(g, B.gloam.delayMs - 100, 1050); assert.equal(lost(g)[0], 0, 'not yet');
  run(g, 300, 1000 + B.gloam.delayMs); const e = g.enemies[0]; assert.ok(lost(g)[0] > 0, 'burst'); assert.ok(e.glyphSlow?.factor <= B.gloam.slow + 1e-9, 'slowed');
  const a = arena([B.gloam.id]).g.dodgePopScale(1000).gloamPop, b = arena([B.gloam.id]); b.s.stats.Focus = 60; assert.ok(b.g.dodgePopScale(1000).gloamPop > a * 2, 'Focus grows it');
});

test('Kiln Toll: with stamina to spare a dodge pays `toll` more for a burst where it ends; short of it, an ordinary dodge', () => {
  let { g, p } = arena([B.toll.id], [[11.4, 10]]);
  g.update(.05, once('dodge'), 1000); const after = p.stamina; run(g, 600, 1050); assert.ok(lost(g)[0] > 0, 'the toll burst');
  const plain = arena([]); plain.g.update(.05, once('dodge'), 1000); assert.ok(Math.abs(plain.p.stamina - (after + kilnTollCost(g.save.maxStamina))) < 1.5, `it cost the toll more (${plain.p.stamina} vs ${after})`);
  ({ g, p } = arena([B.toll.id], [[11.4, 10]])); p.stamina = 15 + kilnTollCost(g.save.maxStamina) + B.toll.keep - 1; // after the dodge's 15: one short
  g.update(.05, once('dodge'), 1000); run(g, 600, 1050); assert.equal(lost(g)[0], 0, 'too little stamina: no toll, no burst');
  assert.ok(kilnTollCost(400) > kilnTollCost(100) && kilnTollCost(400) - kilnTollCost(100) === B.toll.tollPerMax * 300, 'Tim 2026-12-27: the toll grows with the stamina pool');
  const big = arena([B.toll.id]); big.s.maxStamina = 400; assert.ok(big.g.dodgePopScale(1000).tollPop > arena([B.toll.id]).g.dodgePopScale(1000).tollPop, 'a larger pool grows it');
});

test('Holding Course: only while a spell or summon of hers runs does the dodge echo it', () => {
  let { g } = arena([B.course.id], [[11.4, 10]]);
  g.update(.05, once('dodge'), 1000); run(g, 600, 1050); assert.equal(lost(g)[0], 0, 'no spell running: nothing');
  ({ g } = arena([B.course.id], [[11.4, 10]])); g.aegisUntil = 1e9; assert.ok(g.spellRunning(1000));
  g.update(.05, once('dodge'), 1000); run(g, 600, 1050); assert.ok(lost(g)[0] > 0, 'the Aegis running: the dodge echoes it');
});

test('the Tithe: melee hits lay tithes (once an attack, to max; lapsing), a dodge collects them all near her; tool shots lay none', () => {
  const { g, p } = arena([B.tithe.id], [[11.4, 10], [11.4, 11]]), [a, b] = g.enemies;
  for (let k = 0; k < 7; k++) g.landHit(a, 10, 1000 + k * 100, 'melee');
  assert.equal(titheOf(a, 1700), B.tithe.max, 'capped'); g.landHit(a, 10, 1720, 'melee'); assert.equal(titheOf(a, 1720), B.tithe.max);
  g.landHit(b, 10, 1700, { ranged: true }); assert.equal(titheOf(b, 1700), 0, 'a tool shot lays none');
  g.landHit(b, 10, 1700, { brawler: true }); g.landHit(b, 10, 1800, { melee: true }); assert.equal(titheOf(b, 1800), 2, 'punches and arts are melee');
  assert.equal(titheOf(a, 1720 + B.tithe.lapseMs + 1), 0, 'lapsed');
  const hpA = a.hp, hpB = b.hp; g.update(.05, once('dodge'), 1900);
  const each = g.dodgePopScale(1900).titheMark; assert.ok(hpA - a.hp >= each * B.tithe.max * .8, `collected ${hpA - a.hp}`); assert.ok(hpB - b.hp >= each * 2 * .8 && hpB - b.hp < hpA - a.hp, 'two tithes: less');
  assert.equal(titheOf(a, 1950), 0, 'spent'); assert.equal(titheOf(b, 1950), 0);
});

test('Second Casting: a charged release that lands is struck again delayMs later for `share` of it, once a release a foe', () => {
  const { g } = arena([B.casting.id], [[11.4, 10]]), e = g.enemies[0];
  g.landHit(e, 100, 1000, { melee: true, rr: 0 }); run(g, 600, 1000); assert.equal(e.hp, e.maxHp, 'no release: no copy');
  const rr = g.chargedRelease(); g.landHit(e, 100, 1000, { melee: true, rr }); g.landHit(e, 100, 1010, { melee: true, rr });
  run(g, B.casting.delayMs - 100, 1050); assert.equal(e.hp, e.maxHp, 'not yet');
  run(g, 400, 1000 + B.casting.delayMs); assert.equal(e.maxHp - e.hp, Math.round(100 * B.casting.share), 'one copy for half the blow, straight to health');
  const { g: h } = arena([], [[11.4, 10]]), f = h.enemies[0]; h.landHit(f, 100, 1000, { melee: true, rr: h.chargedRelease() }); run(h, 800, 1050); assert.equal(f.hp, f.maxHp, 'not set: nothing');
});

test('Bound Ward: a cast binds `seconds` s of guard (no sooner than its cooldown), then it bursts round her', () => {
  const { g, p } = arena([B.bind.id], [[11, 10]]);
  echoEvent(g, 'spell', 1000); assert.equal(p.echoBindUntil, 1000 + B.bind.seconds * 1000); assert.equal(bindGuard(p, 1100), 1 - B.bind.guard); assert.equal(bindGuard(p, p.echoBindUntil), 1);
  echoEvent(g, 'spell', 1200); assert.equal(p.echoBindUntil, 1000 + B.bind.seconds * 1000, 'resting: no new ward');
  run(g, B.bind.seconds * 1000 + 200, 1050); assert.ok(lost(g)[0] > 0, 'it burst'); assert.equal(p.echoBindUntil, 0);
  echoEvent(g, 'spell', 1000 + B.bind.cooldown); assert.ok(p.echoBindUntil > 1000 + B.bind.cooldown, 'binds again after its rest');
});

test('every boss dodge pop is a pop source: the shared bonus grows with each one set, and each grows the others', () => {
  const one = arena([B.caveIn.id]).g.dodgePopScale(1000), two = arena([B.caveIn.id, B.shear.id]).g.dodgePopScale(1000);
  assert.equal(one.popSources, 1); assert.equal(two.popSources, 2); assert.ok(two.damage > one.damage, 'stacking'); assert.ok(two.cavePop > one.cavePop);
  const none = arena([]).g.dodgePopScale(1000); for (const k of ['cavePop', 'shearCut', 'gloamPop', 'tollPop', 'coursePop', 'titheMark', 'bindPop']) assert.equal(none[k], 0, k);
});

test('pause and exact resume: the clocks are player clocks (saved as time left), a pause shifts the waiting pops, a reload drops them', () => {
  for (const k of ['echoCaveReadyAt', 'echoShearReadyAt', 'echoGloamReadyAt', 'echoTollReadyAt', 'echoCourseReadyAt', 'echoBindUntil', 'echoBindReadyAt']) assert.ok(PLAYER_CLOCKS.includes(k) && RESUME_PLAYER_CLOCKS.includes(k), k);
  assert.deepEqual(GAME_LIST_CLOCKS.bossEchoFx, ['at']);
  const { g, p } = arena([B.gloam.id, B.bind.id]); g.update(.05, once('dodge'), 1000); const q = bossEchoFxOf(g).find((r) => r.on); const at = q.at;
  shiftClocks(g, 700); assert.equal(q.at, at + 700, 'a pause shifts a waiting pop');
  echoEvent(g, 'spell', 40000); const roundTrip = (game, now) => { const { main, puts } = splitSnapshot(snapshotSave(game.exportSnapshot(now))); const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error); return v.save; };
  const later = 9e6, h = new Game(structuredClone(roundTrip(g, 40400)), later), r = h.player;
  assert.equal(r.echoBindUntil - later, B.bind.seconds * 1000 - 400, 'the ward\'s time left'); assert.equal(r.echoBindReadyAt - later, B.bind.cooldown - 400);
  assert.equal(bossEchoFxOf(h).filter((x) => x.on).length, 0, 'waiting pops are runtime only');
  const s2 = new Game(structuredClone(roundTrip(new Game(freshSave(), 0), 1000)), later); assert.ok(!(s2.player.echoBindUntil > 0), 'none: nothing saved');
});

test('60 s stress: every Boss Echo set, a dodge and a cast every frame, every cooldown wiped: no NaN, pools and visuals bounded', () => {
  const { s, g, p } = arena(IDS, [[11, 10], [12, 10.5], [11.5, 9.4], [13, 10], [10, 11.5]], 1e9);
  s.stats.Might = 40; s.stats.Finesse = 40; s.stats.Focus = 40; s.maxStamina = 5000; s.maxHp = 1e6; s.echoes.equipped = IDS; // past the notches on purpose: the worst case
  const spells = Object.keys(SPELLS); let now = 1000, i = 0, maxFx = 0, maxVis = 0;
  for (let t = 0; t < 60; t += 1 / 30, i++) {
    now += 1000 / 30; p.hp = 1e6; p.stamina = 5000; p.dodgeReadyAt = 0; p.dodgeUntil = Math.min(p.dodgeUntil || 0, now);
    for (const k of ['echoCaveReadyAt', 'echoShearReadyAt', 'echoGloamReadyAt', 'echoTollReadyAt', 'echoCourseReadyAt', 'echoBindReadyAt']) p[k] = 0;
    s.equippedSpell = spells[i % spells.length]; const cds = (s.magicSkills ||= {}).cooldowns ||= {}; for (const k of Object.keys(cds)) cds[k] = 0;
    g.update(1 / 30, { state: { x: i % 2 ? 1 : -1, y: .3 }, held: () => false, reset() {}, consume: (k) => k === 'dodge' || k === 'spell' || (k === 'attack' && i % 3 === 0) }, now);
    if (i % 7 === 0) for (const e of g.enemies) g.landHit(e, 50, now, { melee: true, rr: g.chargedRelease() });
    for (const e of g.enemies) assert.ok(Number.isFinite(e.hp), `NaN health at ${t.toFixed(2)} s`);
    assert.ok(Number.isFinite(p.stamina) && Number.isFinite(p.hp));
    maxFx = Math.max(maxFx, bossEchoFxOf(g).length); maxVis = Math.max(maxVis, (g.glyphVisuals || []).length);
  }
  assert.equal(maxFx, B.pool, 'the pool never grows'); assert.ok(maxVis < 400, `visuals bounded (${maxVis})`);
  assert.ok(g.enemies.every((e) => e.hp < e.maxHp), 'they all did something');
});

test('notches: set together they cost what their rows say, and the base three hold at most one dodge pop and a ward', () => {
  const s = freshSave(); for (const id of IDS) s.echoes.owned[id] = true; s.echoes.equipped = IDS.slice(); ensureEchoState(s);
  assert.ok(notchesUsed(s.echoes.equipped) <= 3, 'trimmed to the notches');
  assert.equal(ECHOES[B.bind.id].cost, 1); for (const id of IDS) if (id !== B.bind.id) assert.equal(ECHOES[id].cost, 2, id);
});
