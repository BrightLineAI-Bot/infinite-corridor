// The Herald (Tim, 2026-12-28; herald.ts): Movement Mastery's affinity for the Cinder Pike. Her dodge is a flying dash over gaps
// with spears of light beside her, the pike's charge arms a double volley (a full charge plants the spears, pulsing), and a dodge
// whose pops land feeds the planted spears and looses great feathers that burst into small ones. With Cinder Javelin too, more spears.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HERALD, heraldSpearsLive, heraldPlantedLive, heraldFeathersLive, drawHerald, savedHeraldFlight, restoreHeraldFlight } from '../src/herald.ts';
import { MOVEMENT_MASTERY, MASTERY_TEXT, masteryAffinity } from '../src/movement-mastery.ts';
import { WEAPON_ARTS, HERALD_ART } from '../src/weapon-arts.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { BOSS_ECHO } from '../src/echoes.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { HERALD_MODELS, HERALD_TRIANGLES, CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';

const M = MOVEMENT_MASTERY, DT = .02, JAV = HERALD.javelin.key;
const pike = (id = 'primary-cinder-pike') => ({ id, name: 'Cinder Pike', slot: 'primary', power: 30, basePower: 30, property: 'reach', upgradeRank: 0, affixes: [] });
const ash = (i, w) => ({ x: i % w, y: Math.floor(i / w), kind: 'ash', blocked: false });
function arena({ passives = [M.key], foes = [], tiles = null, echoes = [], hp = 1e7 } = {}) {
  const s: any = freshSave(); s.seed = 'HERALD'; s.level = 30; s.equipment.primary = pike();
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 4, echo: 0 }; s.lattice.passives = [...passives];
  for (const id of echoes) s.echoes.owned[id] = true; s.echoes.equipped = [...echoes];
  const g: any = new Game(s, 0), W = 32;
  g.map = { ...g.map, width: W, height: W, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: W * W }, (_, i) => Object.assign(ash(i, W), tiles ? tiles(i % W, Math.floor(i / W)) : {})) };
  g.area = 'dungeon';
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', stamina: 500, hp: 500 }); s.maxStamina = 500; s.maxHp = 500; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp, maxHp: hp, damage: 0, cooldown: 1e9, speed: 0, speedMultiplier: 1e-6, aggro: true, meleePatterns: [] }));
  return { s, g, p: g.player, clock: { t: 1000 } };
}
const input = (o: any = {}) => ({ state: { x: o.x || 0, y: o.y || 0 }, held: (k) => k === 'attack' && !!o.held, consume: (k) => (k === 'dodge' && o.dodge && !(o.dodge = false)) || false });
const frame = (g, c, o: any = {}) => { g.update(DT, input(o), c.t); c.t += DT * 1000; };
const idle = (g, c, n) => { for (let i = 0; i < n; i++) frame(g, c); };
const dodge = (g, c, x = 1, y = 0) => frame(g, c, { dodge: true, x, y });
function press(g, c) { g.attackAction = 'attack'; try { g.primaryAttack(c.t, { x: 1, y: 0 }); } finally { g.attackAction = null; } }
function arm(g, c) { for (let i = 0; i < WEAPON_ARTS.arm.presses; i++) { press(g, c); idle(g, c, Math.max(30, Math.ceil(((g.player.attackReadyAt || 0) - c.t) / 1000 / DT) + 1)); } }
function charge(g, c, seconds) { press(g, c); for (let i = 0; i < Math.round((WEAPON_ARTS.hold.grace + seconds) / DT); i++) frame(g, c, { held: true }); frame(g, c); }
const dealt = (g) => g.enemies.reduce((a, e) => a + (e.maxHp - e.hp), 0);
const tileAt = (g, x, y) => g.map.tiles[Math.floor(y + .72) * g.map.width + Math.floor(x + .5)];

test('the affinity: Movement Mastery with the Cinder Pike is the Herald; its numbers live in frozen tables', () => {
  const s: any = freshSave(); s.equipment.primary = pike(); assert.equal(masteryAffinity(s), 'herald');
  s.equipment.primary = pike('milestone-cinder-pike'); assert.equal(masteryAffinity(s), 'herald', 'the level gift, by name');
  s.equipment.primary = pike('primary-cinder-pike-forged-3'); assert.equal(masteryAffinity(s), 'herald', 'a forged copy');
  s.magicSkills.slots = { ...(s.magicSkills.slots || {}), a: 'spell:cripple-vortex' }; assert.equal(masteryAffinity(s), 'herald', 'the weapon before the Cripple kit');
  assert.ok(M.order.indexOf('herald') === M.order.indexOf('star') + 1 && M.names.herald && M.notes.herald && M.herald.gapMs === HERALD.gapMs);
  assert.match(MASTERY_TEXT.mastery, /Cinder Pike \(Herald\)/);
  for (const o of [HERALD, HERALD.flight, HERALD.dash, HERALD.volley, HERALD.plant, HERALD.feed, HERALD.feathers, HERALD.javelin, HERALD.pools, HERALD.ribbons]) assert.ok(Object.isFrozen(o));
  assert.equal(HERALD.pools.planted, HERALD.plant.max);
});

test('flight: a dodge flies over a chasm and lands on the far side; without Movement Mastery the same dodge falls in', () => {
  const gap = (x) => (x === 12 || x === 13 ? { kind: 'abyss' } : {});
  { const { g, p, clock } = arena({ tiles: gap }); p.x = 11; frame(g, clock); dodge(g, clock); assert.ok(g.heraldFlight, 'a flight');
    let over = false; for (let i = 0; i < 30; i++) { frame(g, clock); if (tileAt(g, p.x, p.y)?.kind === 'abyss') over = true; assert.ok(p.hp > 0, 'alive in the air'); }
    assert.ok(over, 'she was over the abyss'); assert.equal(p.x, 14, 'landed past it'); assert.equal(tileAt(g, p.x, p.y).kind, 'ash'); assert.ok(p.hp > 0); assert.equal(g.heraldFlight, null); }
  { const { g, p, clock } = arena({ tiles: gap, passives: [] }); p.x = 11.6; frame(g, clock); dodge(g, clock); assert.equal(g.heraldFlight ?? null, null); idle(g, clock, 30); assert.ok(p.hp <= 0 || p.x < 12, 'the plain dodge: no flight'); }
});

test('flight: never ends over a void (a gap too wide holds her at its edge), stops at walls, fizzle zones and solid ground above', () => {
  { const { g, p, clock } = arena({ tiles: (x) => (x >= 12 ? { kind: 'abyss' } : {}) }); p.x = 10.5; frame(g, clock); dodge(g, clock); idle(g, clock, 30);
    assert.ok(p.hp > 0 && tileAt(g, p.x, p.y).kind === 'ash' && p.x <= 11.01, `held at the edge (${p.x})`); }
  { const { g, p, clock } = arena({ tiles: (x) => (x === 12 ? { blocked: true, kind: 'wall' } : {}) }); frame(g, clock); dodge(g, clock); idle(g, clock, 30);
    assert.ok(p.x + .76 <= 12 + 1e-6, `stopped short of the wall (${p.x})`); }
  { const { g, p, clock } = arena({ tiles: (x) => (x === 12 ? { towerAir: true } : {}) }); frame(g, clock); dodge(g, clock); idle(g, clock, 30);
    assert.ok(p.x + .76 <= 12 + 1e-6, `the sealed tower's air turns her (${p.x})`); }
  { const { g, p, clock } = arena({ tiles: (x) => (x === 12 ? { kind: 'abyss', pentagon: 'court' } : {}) }); p.x = 11; frame(g, clock); dodge(g, clock); idle(g, clock, 30);
    assert.ok(p.x <= 11.01 && p.hp > 0, 'never over the Pentagon'); }
  for (const ban of [(g) => { g.map.building = { base: 'x' }; }, (g) => { g.map.landscape = { pentagon: true }; }, (g) => { g.map.canopy = { top: 3 }; }, (g) => { g.jumpUntil = 1e12; }]) {
    const { g, clock } = arena(); ban(g); frame(g, clock); assert.equal(g.heraldFlightAllowed(clock.t), false); }
});

test('flight: at a foe ahead, stopping short of it; the dodge guard still recharges', () => {
  const { g, p, clock } = arena({ foes: [[13.6, 10.3]] }); frame(g, clock); dodge(g, clock, 1, 0);
  assert.ok(p.invulnerableUntil > clock.t, 'a guarded dodge'); const f = g.heraldFlight; assert.ok(f);
  assert.ok(Math.abs(Math.hypot(f.tx - 13.6, f.ty - 10.3) - HERALD.flight.stop) < .3, 'stops short of the foe');
  idle(g, clock, 25); dodge(g, clock); assert.equal(p.dodgeUnguarded, true, 'the guard recharges (DODGE_GUARD)');
});

test('dash spears fly beside her and strike her foe; the Spear Throw adds spears at other foes, harder', () => {
  { const { g, clock } = arena({ foes: [[14, 10]] }); frame(g, clock); const before = dealt(g); dodge(g, clock); assert.equal(heraldSpearsLive(g), HERALD.dash.count);
    const sp = g.herald.spears.filter((q) => q.on); assert.ok(sp.every((q) => q.dash && q.foe === g.enemies[0] && q.ride > 0));
    frame(g, clock); assert.ok(sp.every((q) => Math.hypot(q.x - (g.player.x + .5), q.y - (g.player.y + .45)) < HERALD.dash.side * 2), 'riding beside her');
    idle(g, clock, 40); assert.equal(heraldSpearsLive(g), 0); const one = (dealt(g) - before) / HERALD.dash.count;
    assert.ok(Math.abs(one - g.artPower(clock.t) * HERALD.dash.share) < g.artPower(clock.t) * .25, `a spear: ${one}`); }
  { const { g, clock } = arena({ passives: [M.key, JAV], foes: [[14, 10], [12, 13], [12, 7]] }); frame(g, clock); const before = g.enemies.map((e) => e.hp); dodge(g, clock);
    assert.equal(heraldSpearsLive(g), HERALD.dash.count + HERALD.javelin.dashExtra); idle(g, clock, 50);
    assert.ok(g.enemies.every((e, i) => e.hp < before[i]), 'the extra spears go at the other foes'); }
});

test('the charge arms a row and fires a double volley; an early release arms fewer', () => {
  for (const [held, n] of [[1.15, HERALD.volley.rows.perfect], [.3, HERALD.volley.rows.early]] as const) {
    const { g, clock } = arena({ foes: [[15, 10]] }); arm(g, clock); assert.equal(g.weaponArts.art, HERALD_ART); assert.ok(g.weaponArts.armed);
    press(g, clock); for (let i = 0; i < Math.round((WEAPON_ARTS.hold.grace + held) / DT); i++) frame(g, clock, { held: true });
    assert.ok(g.weaponArts.hold.on, 'charging on the shared ring'); frame(g, clock);
    assert.equal(g.herald.shots, 1, 'the salvo: its first spear at once (2026-12-28: one after another)'); for (let i = 0; i < Math.ceil((2 * n * HERALD.volley.gatling.every + HERALD.volley.rowGap) / DT) + 4; i++) frame(g, clock);
    assert.equal(g.herald.shots, 2 * n, 'both rows, one spear after another'); assert.equal(g.weaponArts.armed, false, 'spent');
  }
  { const { g, clock } = arena({ foes: [[15, 9], [15, 11], [16, 10]] }); arm(g, clock); charge(g, clock, 1.15);
    const foes = new Set(); for (let i = 0; i < 12; i++) { for (const q of g.herald.spears) if (q.on && q.foe) foes.add(q.foe.id); frame(g, clock); } assert.ok(foes.size >= 2, 'with no lock they spread over the foes ahead'); }
});

test('a full charge plants spears that pulse; a dodge whose pops land makes them pulse again, harder', () => {
  const { g, p, clock } = arena({ foes: [[13, 10]], echoes: [BOSS_ECHO.caveIn.id] }); arm(g, clock); charge(g, clock, 1.15); idle(g, clock, 45);
  assert.equal(heraldPlantedLive(g), HERALD.plant.max, 'a perfect volley plants the most: five (2026-12-28)'); assert.ok(g.herald.planted.filter((q) => q.on).every((q) => Math.hypot(q.x - 13.5, q.y - 10.45) < .6));
  let a = dealt(g); idle(g, clock, Math.round(1 / DT)); assert.ok(dealt(g) > a, 'they pulse');
  p.masteryBurstAt = 0; p.x = 10; p.y = 10; a = dealt(g); dodge(g, clock, 1, 0); idle(g, clock, 18);
  assert.ok(g.herald.planted.some((q) => q.on && q.fed > 0) || dealt(g) - a > 0, 'fed'); assert.ok(p.masteryBurstAt > 0, 'the feed spent the burst clock');
  idle(g, clock, Math.round(HERALD.plant.life / DT) + 5); assert.equal(heraldPlantedLive(g), 0, 'they fade');
  { const { g: g2, clock: c2 } = arena({ foes: [[13, 10]] }); arm(g2, c2); charge(g2, c2, .3); idle(g2, c2, 45); assert.equal(heraldPlantedLive(g2), HERALD.plant.min, 'an early release plants the fewest (2026-12-28: at least two)'); }
});

test('feathers: a dodge whose pops land looses great feathers that burst into small ones', () => {
  const { g, p, clock } = arena({ foes: [[13, 10], [10, 13], [8, 9]], echoes: [BOSS_ECHO.caveIn.id] }); p.x = 11.8; p.y = 10; frame(g, clock); dodge(g, clock, 0, 1);
  let big = 0, small = 0; for (let i = 0; i < 40; i++) { frame(g, clock); big = Math.max(big, heraldFeathersLive(g, true)); small = Math.max(small, heraldFeathersLive(g, false)); }
  assert.equal(big, HERALD.feathers.count, 'the great feathers'); assert.ok(small >= HERALD.feathers.split, `the small ones (${small})`); assert.equal(heraldFeathersLive(g), 0, 'all spent');
});

test('the Spear Throw: each row has more spears, and the javelin flies with the volley', () => {
  const { g, clock } = arena({ passives: [M.key, JAV], foes: [[15, 10]] }); arm(g, clock); assert.equal(g.weaponArts.art, 'cinder-javelin'); charge(g, clock, 1.15);
  assert.ok(g.weaponArts.windup.on || g.weaponArts.shots.some((s) => s.on), 'the javelin too'); idle(g, clock, 40);
  assert.equal(g.herald.shots, 2 * (HERALD.volley.rows.perfect + HERALD.javelin.rowExtra), 'two rows of five (the salvo, 2026-12-28)');
});

test('unchanged without Movement Mastery: a plain dodge, no charge on the pike, nothing of the Herald', () => {
  const { g, p, clock } = arena({ passives: [], foes: [[15, 10]] }); frame(g, clock); dodge(g, clock); idle(g, clock, 20);
  assert.ok(Math.abs(p.x - 10 - 4.8 * .26) < .3, `the plain dodge's length (${p.x - 10})`); arm(g, clock);
  assert.ok(!g.weaponArts?.armed, 'the plain pike has no charge'); assert.equal(g.herald, undefined); assert.equal(g.heraldFlight ?? null, null);
});

test('pause and resume: a flight saved mid-way lands where it would have; the spears are runtime (a reload drops them)', () => {
  const gap = (x) => (x === 12 || x === 13 ? { kind: 'abyss' } : {});
  const { s, g, p, clock } = arena({ tiles: gap, foes: [[20, 20]] }); p.x = 11; frame(g, clock); dodge(g, clock); frame(g, clock); frame(g, clock);
  assert.ok(g.heraldFlight && tileAt(g, p.x, p.y).kind === 'abyss', 'over the gap');
  const was = p.x; g.setPaused(true, clock.t); for (let i = 0; i < 20; i++) g.update(DT, input(), clock.t + i * 20); assert.equal(p.x, was, 'paused: held still');
  const saved = savedHeraldFlight(g); assert.ok(saved && saved.v === 1);
  const save: any = deserializeSave(serializeSave(g.exportSnapshot(clock.t + 10))); assert.deepEqual(save.session.playerRuntime.heraldFlight, saved, 'saved in playerRuntime');
  const back: any = new Game(save, clock.t + 1000); back.map = g.map; back.area = g.area; back.enemies = []; back.setPaused?.(false, clock.t + 1000); // the same ground (the arena's map is made by hand)
  assert.equal(restoreHeraldFlight(back, save.session.playerRuntime.heraldFlight), true); back.player.x = save.session.x; back.player.y = save.session.y;
  const c2 = { t: clock.t + 1000 }; for (let i = 0; i < 30; i++) frame(back, c2); assert.equal(back.player.x, 14, 'landed on the far side'); assert.ok(back.player.hp > 0);
  assert.equal(restoreHeraldFlight(back, { ...saved, area: 'overworld' }), false, 'only into the place it was flown');
  assert.equal(heraldSpearsLive(back), 0, 'no spears come back');
});

test('soak: 60 s of a dodge every frame, attacks and charges, every cooldown wiped: bounded pools, no NaN, never ending on a void', () => {
  const gap = (x, y) => ((x === 14 || x === 15) && y > 4 && y < 26 ? { kind: 'abyss' } : {});
  const { g, p, clock } = arena({ passives: [M.key, JAV], tiles: gap, foes: [[12, 9], [17, 11], [13, 13], [18, 8], [11, 12], [16, 14]], echoes: [BOSS_ECHO.caveIn.id, BOSS_ECHO.shear.id, BOSS_ECHO.gloam.id] });
  const P = HERALD.pools; let maxS = 0, maxP = 0, maxF = 0;
  for (let i = 0; i < 60 / DT; i++) {
    p.hp = 500; p.stamina = 500; p.masteryBurstAt = 0; p.dodgeReadyAt = 0; for (const k of ['echoCaveReadyAt', 'echoShearReadyAt', 'echoGloamReadyAt']) p[k] = 0;
    const hold = i % 120 >= 30 && i % 120 < 95; if (i % 7 === 0 && !hold) press(g, clock); if (g.weaponArts && i % 120 === 29) g.weaponArts.armed = true; if (i % 120 === 29) press(g, clock);
    const a = i * .37; frame(g, clock, { dodge: i % 120 < 15 && i % 3 === 0, x: Math.cos(a), y: Math.sin(a), held: hold });
    assert.ok(Number.isFinite(p.x + p.y), 'no NaN'); for (const e of g.enemies) assert.ok(Number.isFinite(e.hp + e.x + e.y));
    if (!g.heraldFlight) assert.notEqual(tileAt(g, p.x, p.y)?.kind, 'abyss', `never ends over the void (frame ${i})`);
    assert.ok(p.hp > 0);
    maxS = Math.max(maxS, heraldSpearsLive(g)); maxP = Math.max(maxP, heraldPlantedLive(g)); maxF = Math.max(maxF, heraldFeathersLive(g));
    if (p.x < 3 || p.x > 27 || p.y < 3 || p.y > 27) { p.x = 12; p.y = 10; }
  }
  const K = g.herald; assert.equal(K.spears.length, P.spears); assert.equal(K.planted.length, P.planted); assert.equal(K.feathers.length, P.feathers); assert.equal(K.flashes.length, P.flashes);
  assert.ok(maxS <= P.spears && maxP <= P.planted && maxF <= P.feathers); assert.ok(maxS > 4 && maxP > 0 && maxF > 0, `it all ran (${maxS} ${maxP} ${maxF})`);
  assert.ok((g.glyphVisuals || []).length < 600);
});

test('drawing: both views, reduced motion, the ribbons of light while she flies; nothing throws, nothing drawn when idle', () => {
  const { g, clock } = arena({ foes: [[14, 10], [12, 13]], echoes: [BOSS_ECHO.caveIn.id] }); arm(g, clock); charge(g, clock, 1.15); frame(g, clock); dodge(g, clock); frame(g, clock); frame(g, clock);
  const ops: string[] = []; const ctx: any = new Proxy({ canvas: { width: 1, height: 1 } }, { get: (o, k) => (k in o ? o[k] : (...a) => { ops.push(String(k)); }), set: (o, k, v) => { o[k] = v; return true; } }), toScreen = (q) => [q.x * 32, q.y * 32];
  assert.ok(drawHerald(ctx, g, toScreen, 32, 1) > 0); assert.ok(g.herald.ribbon.k > 0, 'the ribbons flare while she flies'); 
  let caught = 0; const floor = { captureActor: (spec) => { assert.equal(typeof spec.draw, 'function'); spec.draw(ctx, 32); caught++; return true; } };
  assert.ok(drawHerald(ctx, g, toScreen, 32, 1, floor) > 0 && caught > 0, 'Close View lifts them');
  g.presentation = { ...(g.presentation || {}), reduceMotion: true }; assert.ok(drawHerald(ctx, g, toScreen, 32, 1) > 0);
  idle(g, clock, 200); const n = ops.length; drawHerald(ctx, g, toScreen, 32, 1); assert.ok(g.herald.ribbon.k === 0 && heraldSpearsLive(g) === 0);
  assert.ok(ops.length - n < 5, 'idle: nothing to draw');
  for (const k of Object.keys(HERALD_MODELS)) { assert.ok(HERALD_TRIANGLES[k] > 0 && HERALD_TRIANGLES[k] <= 256, `${k}: ${HERALD_TRIANGLES[k]} triangles`); assert.equal(CLOSE_VIEW_EFFECT_MODELS[k], HERALD_MODELS[k]); }
  const lifted = new Set(); const floor2 = { captureActor: (v) => { if (v.pres?.kind) lifted.add(v.pres.kind); return true; } };
  arm(g, clock); charge(g, clock, 1.15); frame(g, clock); dodge(g, clock); frame(g, clock); frame(g, clock); drawHerald(ctx, g, toScreen, 32, 1, floor2);
  assert.ok(lifted.has('heraldRibbons') && lifted.has('heraldSpear'), `Close View lifts the ribbons and spears as models (${[...lifted]})`);
});
