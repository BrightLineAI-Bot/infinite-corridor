// The Herald's carried volley (Tim, 2026-12-28; herald.ts HERALD.carry): "you charge it and then if you dash... you have a volley of
// spears that fly with you", "when you dash forward you do an attack, a spear attack, and it launches spears with you", the
// Gatling salvo ("bang bang bang bang, then 4 more after") and Forestroke arming the ring full.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HERALD, heraldPlantCount, heraldSpearsLive, heraldPlantedLive, savedHeraldFlight, restoreHeraldFlight, savedHeraldSalvo, restoreHeraldSalvo, drawHerald } from '../src/herald.ts';
import { MOVEMENT_MASTERY } from '../src/movement-mastery.ts';
import { WEAPON_ARTS, HERALD_ART, HERALD_FULL, fireWeaponArt, artLack } from '../src/weapon-arts.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const M = MOVEMENT_MASTERY, DT = .02, JAV = HERALD.javelin.key, V = HERALD.volley;
const pike = () => ({ id: 'primary-cinder-pike', name: 'Cinder Pike', slot: 'primary', power: 30, basePower: 30, property: 'reach', upgradeRank: 0, affixes: [] });
function arena({ passives = [M.key], foes = [[13.6, 10]] as number[][], hp = 1e7 } = {}) {
  const s: any = freshSave(); s.seed = 'HERALD-CARRY'; s.level = 30; s.equipment.primary = pike();
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 4, echo: 0 }; s.lattice.passives = [...passives];
  const g: any = new Game(s, 0), W = 32;
  g.map = { ...g.map, width: W, height: W, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: W * W }, (_, i) => ({ x: i % W, y: Math.floor(i / W), kind: 'ash', blocked: false })) };
  g.area = 'dungeon';
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', stamina: 500, hp: 500 }); s.maxStamina = 500; s.maxHp = 500; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp, maxHp: hp, damage: 0, cooldown: 1e9, speed: 0, speedMultiplier: 1e-6, aggro: true, meleePatterns: [] }));
  return { s, g, p: g.player, clock: { t: 1000 } };
}
const input = (o: any = {}) => ({ state: { x: o.x || 0, y: o.y || 0 }, held: (k) => k === 'attack' && !!o.held, consume: (k) => (k === 'dodge' && o.dodge && !(o.dodge = false)) || false });
const frame = (g, c, o: any = {}) => { g.update(DT, input(o), c.t); c.t += DT * 1000; };
const idle = (g, c, n) => { for (let i = 0; i < n; i++) frame(g, c); };
function press(g, c) { g.attackAction = 'attack'; try { g.primaryAttack(c.t, { x: 1, y: 0 }); } finally { g.attackAction = null; } }
function arm(g, c) { for (let i = 0; i < WEAPON_ARTS.arm.presses; i++) { press(g, c); idle(g, c, Math.max(30, Math.ceil(((g.player.attackReadyAt || 0) - c.t) / 1000 / DT) + 1)); } }
function hold(g, c, seconds) { press(g, c); for (let i = 0; i < Math.round((WEAPON_ARTS.hold.grace + seconds) / DT); i++) frame(g, c, { held: true }); }
const salvoFrames = (n) => Math.ceil((2 * n * V.gatling.every + V.rowGap) / DT) + 6;
const carried = (g) => g.herald.spears.filter((q) => q.on && q.carry).length;
const dealt = (g) => g.enemies.reduce((a, e) => a + (e.maxHp - e.hp), 0);

test('a dash while armed carries the volley: the rows ride with her and fly at flight end, the counts of each window', () => {
  for (const [label, secs, w] of [['armed, not held', null, 'early'], ['an early hold', .3, 'early'], ['a perfect hold', 1.15, 'perfect'], ['a late hold', 1.6, 'late']] as const) {
    const { g, p, clock } = arena(); arm(g, clock); if (secs != null) { hold(g, clock, secs); assert.ok(g.weaponArts.hold.on, `${label}: charging`); }
    frame(g, clock, { dodge: true, x: 1, y: 0, held: secs != null }); const f = g.heraldFlight, n = V.rows[w];
    assert.ok(f && f.carry, `${label}: the flight carries it`); assert.equal(f.carry.n, n, `${label}: ${n} a row`); assert.equal(g.weaponArts.armed, false, `${label}: the charge is spent`);
    assert.equal(carried(g), 2 * n, `${label}: both rows ride`); assert.equal(g.herald.shots, 0, `${label}: nothing fired in the air`);
    frame(g, clock); for (const q of g.herald.spears) if (q.on && q.carry) assert.ok(Math.hypot(q.x - p.x - .5, q.y - p.y - .45) < 1.3, `${label}: in formation about her`);
    const ahead = g.herald.spears.filter((q) => q.on && q.carry === 1).every((q) => q.x > p.x + .5); assert.ok(ahead, `${label}: the first row ahead of her`);
    while (g.heraldFlight) frame(g, clock); idle(g, clock, salvoFrames(n));
    assert.equal(g.herald.shots, 2 * n, `${label}: both rows fired`); assert.equal(carried(g), 0); assert.equal(g.herald.carry.on, false);
    assert.equal(heraldPlantedLive(g), heraldPlantCount(w, 2 * n), `${label}: plants its share`); assert.equal(g.herald.plants, heraldPlantCount(w, 2 * n));
  }
});

test('the Gatling salvo: a row\'s spears fly one after another, the second row after a beat (standing and carried)', () => {
  for (const carry of [false, true]) {
    const { g, clock } = arena({ foes: [[16, 10]] }); arm(g, clock); hold(g, clock, 1.15); const n = V.rows.perfect, at: number[] = []; let last = 0;
    if (carry) { frame(g, clock, { dodge: true, x: 1, y: 0, held: true }); while (g.heraldFlight) frame(g, clock); } else frame(g, clock);
    for (let i = 0; i < salvoFrames(n) && at.length < 2 * n; i++) { if (g.herald.shots > last) { for (let k = last; k < g.herald.shots; k++) at.push(clock.t); last = g.herald.shots; } frame(g, clock); }
    assert.equal(at.length, 2 * n, `${carry ? 'carried' : 'standing'}: every spear`);
    const gaps = at.slice(1).map((t, i) => t - at[i]); const ev = V.gatling.every * 1000;
    for (let i = 0; i < n - 1; i++) assert.ok(Math.abs(gaps[i] - ev) <= DT * 1000 + 1, `in-row gap ${gaps[i]}`);
    assert.ok(Math.abs(gaps[n - 1] - V.rowGap * 1000) <= DT * 1000 + 1, `the beat between rows ${gaps[n - 1]}`);
    assert.ok(V.gatling.every >= .07 && V.gatling.every <= .09 && Object.isFrozen(V.gatling));
  }
});

test('the landing thrust: one pike swing at the foe when the attack is ready; none when it is not, and the spears still go', () => {
  { const { g, clock } = arena(); arm(g, clock); idle(g, clock, 40); const before = dealt(g), presses = g.weaponArts.presses;
    frame(g, clock, { dodge: true, x: 1, y: 0 }); const ready = g.player.attackReadyAt; while (g.heraldFlight) frame(g, clock);
    assert.equal(g.herald.thrusts, 1, 'thrust once'); assert.ok(g.player.attackReadyAt > ready, 'a real swing: its cooldown runs'); idle(g, clock, salvoFrames(2));
    assert.ok(dealt(g) > before, 'struck'); assert.equal(g.herald.shots, 2 * V.rows.early); assert.ok(presses === WEAPON_ARTS.arm.presses && g.weaponArts.presses === 1, 'spent, and the thrust is a press like any swing (toward the next arming)'); }
  { const { g, clock } = arena(); arm(g, clock); frame(g, clock, { dodge: true, x: 1, y: 0 }); const cd = g.player.attackReadyAt = clock.t + 60000;
    while (g.heraldFlight) frame(g, clock); assert.equal(g.herald.thrusts, 0, 'not ready: no thrust'); assert.equal(g.player.attackReadyAt, cd, 'the cooldown untouched');
    idle(g, clock, salvoFrames(2)); assert.equal(g.herald.shots, 2 * V.rows.early, 'the spears still go'); }
  { const { g, clock } = arena({ foes: [[19, 10]] }); arm(g, clock); idle(g, clock, 40); frame(g, clock, { dodge: true, x: 1, y: 0 }); while (g.heraldFlight) frame(g, clock);
    assert.equal(g.herald.thrusts, 0, 'out of the pike\'s reach: no thrust'); }
  { const { g, clock } = arena(); idle(g, clock, 40); frame(g, clock, { dodge: true, x: 1, y: 0 }); assert.ok(g.heraldFlight && !g.heraldFlight.carry); while (g.heraldFlight) frame(g, clock);
    assert.equal(g.herald.thrusts, 0, 'a flight with no charge: no thrust (the plain Herald dash)'); }
});

test('no flight, no carry: the charge stays as it was (a ban, or without Movement Mastery the plain dodge)', () => {
  const { g, clock } = arena(); arm(g, clock); g.map.building = { base: 'x' }; assert.equal(g.heraldFlightAllowed(clock.t), false);
  frame(g, clock, { dodge: true, x: 1, y: 0 }); assert.equal(g.heraldFlight ?? null, null); assert.equal(g.weaponArts.armed, true, 'still armed');
  idle(g, clock, 30); assert.equal(g.herald?.shots || 0, 0); assert.equal(g.weaponArts.armed, true);
  delete g.map.building; idle(g, clock, 30); hold(g, clock, .3); frame(g, clock); idle(g, clock, salvoFrames(2)); assert.equal(g.herald.shots, 2 * V.rows.early, 'then let go standing, as ever');
});

test('a release without a dash is unchanged: the standing volley, no thrust, no carry; the javelin throws only then', () => {
  const { g, clock } = arena({ passives: [M.key, JAV], foes: [[15, 10]] }); arm(g, clock); assert.equal(g.weaponArts.art, 'cinder-javelin'); hold(g, clock, 1.15); frame(g, clock);
  assert.ok(g.weaponArts.windup.on || g.weaponArts.shots.some((s) => s.on), 'the javelin flies with a standing release'); idle(g, clock, salvoFrames(5));
  assert.equal(g.herald.shots, 2 * (V.rows.perfect + HERALD.javelin.rowExtra)); assert.equal(g.herald.thrusts, 0); assert.equal(g.herald.carry.on, false);
  { const { g: g2, clock: c2 } = arena({ passives: [M.key, JAV] }); arm(g2, c2); hold(g2, c2, 1.15); frame(g2, c2, { dodge: true, x: 1, y: 0, held: true });
    assert.equal(g2.heraldFlight.carry.n, V.rows.perfect + HERALD.javelin.rowExtra, 'the Spear Throw\'s extra spear a row, carried too');
    assert.ok(!g2.weaponArts.windup.on && !g2.weaponArts.shots.some((s) => s.on && s.kind === 'javelin'), 'a carried volley throws no javelin'); }
});

test('Forestroke arms the ring full: four a row (planting two) standing, or carried with a dash; Cinder Javelin adds its spear', () => {
  for (const jav of [false, true]) {
    const { g, clock } = arena({ passives: jav ? [M.key, JAV] : [M.key], foes: [[15, 10]] }); idle(g, clock, 2); const n = V.rows[HERALD_FULL.window] + (jav ? HERALD.javelin.rowExtra : 0);
    assert.equal(V.rows[HERALD_FULL.window], V.rows.perfect); assert.ok(!HERALD.plant.full.includes(HERALD_FULL.window)); assert.equal(heraldPlantCount(HERALD_FULL.window, 2 * n), HERALD.plant.primed, 'Forestroke\'s full ring plants two');
    assert.equal(fireWeaponArt(g, clock.t, 0), true); assert.equal(g.weaponArts.armed, true); assert.equal(g.weaponArts.full, true); assert.equal(g.herald?.shots || 0, 0, 'armed, not fired');
    assert.equal(artLack(g, clock.t), null, 'full already: nothing more for Forestroke');
    idle(g, clock, 30); hold(g, clock, .3); frame(g, clock); idle(g, clock, salvoFrames(n));
    assert.equal(g.herald.shots, 2 * n, 'let go early, standing: the full count'); assert.equal(g.herald.plants, HERALD.plant.primed, 'two planted'); assert.equal(g.weaponArts.full, false);
    idle(g, clock, 60); g.herald.shots = 0; g.herald.plants = 0; assert.equal(fireWeaponArt(g, clock.t, 0), true); frame(g, clock, { dodge: true, x: 1, y: 0 });
    assert.equal(g.heraldFlight?.carry?.n, n, 'carried with a dash, full'); assert.equal(g.heraldFlight.carry.plant, HERALD.plant.primed); assert.equal(g.weaponArts.full, false);
    while (g.heraldFlight) frame(g, clock); idle(g, clock, salvoFrames(n)); assert.equal(g.herald.shots, 2 * n); assert.equal(g.herald.plants, HERALD.plant.primed, 'carried: two planted');
  }
  { const { g, clock } = arena({ foes: [[15, 10]] }); idle(g, clock, 2); fireWeaponArt(g, clock.t, 0); idle(g, clock, 30); hold(g, clock, 1.15); frame(g, clock); idle(g, clock, salvoFrames(4));
    assert.equal(heraldPlantedLive(g), HERALD.plant.max, 'a perfect hold of a full ring plants the most'); }
});

test('pause and resume mid-carry: the carry is saved with the flight and its spears raised again; a salvo mid-way resumes on its beat', () => {
  const { g, clock } = arena({ foes: [[13.6, 10]] }); arm(g, clock); hold(g, clock, 1.15); frame(g, clock, { dodge: true, x: 1, y: 0, held: true }); frame(g, clock);
  assert.ok(g.heraldFlight?.carry); const ride = g.herald.spears.filter((q) => q.on && q.carry).map((q) => [q.x, q.y]);
  g.setPaused(true, clock.t); for (let i = 0; i < 20; i++) g.update(DT, input(), clock.t + i * 20);
  assert.deepEqual(g.herald.spears.filter((q) => q.on && q.carry).map((q) => [q.x, q.y]), ride, 'paused: held still');
  const saved = savedHeraldFlight(g); assert.deepEqual(saved.carry, { n: V.rows.perfect, power: g.heraldFlight.carry.power, plant: HERALD.plant.max });
  const save: any = deserializeSave(serializeSave(g.exportSnapshot(clock.t + 10))); assert.deepEqual(save.session.playerRuntime.heraldFlight, saved, 'saved in playerRuntime.heraldFlight');
  const back: any = new Game(save, clock.t + 1000); back.map = g.map; back.area = g.area; back.enemies = g.enemies.map((e) => ({ ...e })); back.setPaused?.(false, clock.t + 1000);
  assert.equal(restoreHeraldFlight(back, save.session.playerRuntime.heraldFlight), true); back.player.x = save.session.x; back.player.y = save.session.y;
  const c2 = { t: clock.t + 1000 }; frame(back, c2); assert.equal(carried(back), 2 * V.rows.perfect, 'the carried rows ride again');
  while (back.heraldFlight) frame(back, c2); idle(back, c2, salvoFrames(4)); assert.equal(back.herald.shots, 2 * V.rows.perfect, 'and fly as she lands'); assert.ok(heraldPlantedLive(back) > 0, 'planting kept');
  // mid-salvo
  const { g: g3, clock: c3 } = arena({ foes: [[16, 10]] }); arm(g3, c3); hold(g3, c3, 1.15); frame(g3, c3); idle(g3, c3, 6); const fired = g3.herald.shots; assert.ok(fired > 1 && fired < 8);
  const sv = savedHeraldSalvo(g3); assert.ok(sv && sv.v === 1); const save3: any = deserializeSave(serializeSave(g3.exportSnapshot(c3.t))); assert.deepEqual(save3.session.playerRuntime.heraldSalvo, sv);
  const b3: any = new Game(save3, c3.t + 1000); b3.map = g3.map; b3.area = g3.area; b3.enemies = g3.enemies.map((e) => ({ ...e })); b3.setPaused?.(false, c3.t + 1000);
  assert.equal(restoreHeraldSalvo(b3, save3.session.playerRuntime.heraldSalvo), true); const c4 = { t: c3.t + 1000 }; idle(b3, c4, salvoFrames(4));
  assert.equal(b3.herald.shots, 2 * V.rows.perfect - fired, 'the rest of the salvo, no more, no fewer');
  assert.equal(restoreHeraldSalvo(b3, { ...sv, area: 'overworld' }), false, 'only into the place it was fired');
  assert.equal(restoreHeraldSalvo(b3, { ...sv, n: 99 }), false, 'bounded');
});

test('soak: 60 s of charge-and-dash with Forestroke and the Spear Throw, every cooldown wiped: the spear pool holds, no NaN', () => {
  const { g, p, clock } = arena({ passives: [M.key, JAV], foes: [[12, 9], [17, 11], [13, 13], [18, 8], [11, 12], [16, 14]] }); const P = HERALD.pools; let most = 0, carries = 0;
  for (let i = 0; i < 60 / DT; i++) {
    p.hp = 500; p.stamina = 500; p.dodgeReadyAt = 0; p.attackReadyAt = 0; if (g.weaponArts) { if (i % 9 === 0) { g.weaponArts.armed = true; g.weaponArts.presses = WEAPON_ARTS.arm.presses; } if (i % 50 === 0) fireWeaponArt(g, clock.t, 0); }
    if (i % 9 === 1 && i % 100 >= 60) press(g, clock); /* presses away from the dashes: a blow still pending at a landing refuses the thrust, as any swing */ const a = i * .37;
    frame(g, clock, { dodge: i % 4 === 0 && i % 100 < 50, x: Math.cos(a), y: Math.sin(a), held: i % 9 > 1 });
    if (g.heraldFlight?.carry) carries++;
    assert.ok(Number.isFinite(p.x + p.y)); for (const e of g.enemies) assert.ok(Number.isFinite(e.hp + e.x + e.y));
    for (const q of g.herald?.spears || []) if (q.on) assert.ok(Number.isFinite(q.x + q.y + q.dx + q.dy + q.power));
    most = Math.max(most, heraldSpearsLive(g)); if (p.x < 3 || p.x > 27 || p.y < 3 || p.y > 27) { p.x = 12; p.y = 10; }
  }
  assert.equal(g.herald.spears.length, P.spears); assert.equal(g.herald.planted.length, P.planted); assert.equal(g.herald.flashes.length, P.flashes);
  assert.ok(most <= P.spears && most >= 10, `the pool (${most})`); assert.ok(carries > 0 && g.herald.shots > 50 && g.herald.thrusts > 0, `it all ran (${carries} ${g.herald.shots} ${g.herald.thrusts})`);
  assert.ok(2 * (V.rows.perfect + HERALD.javelin.rowExtra) + HERALD.dash.count + HERALD.javelin.dashExtra <= P.spears, 'a full carry and its dash fit the pool');
});

test('drawing: the carried spears are drawn with her in both views', () => {
  const { g, clock } = arena(); arm(g, clock); hold(g, clock, 1.15); frame(g, clock, { dodge: true, x: 1, y: 0, held: true }); frame(g, clock);
  const ctx: any = new Proxy({ canvas: { width: 1, height: 1 } }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }), toScreen = (q) => [q.x * 32, q.y * 32];
  assert.ok(drawHerald(ctx, g, toScreen, 32, 1) >= 2 * V.rows.perfect); let lifted = 0; const floor = { captureActor: (v) => { if (v.pres?.kind === 'heraldSpear') lifted++; return true; } };
  drawHerald(ctx, g, toScreen, 32, 1, floor); assert.ok(lifted >= 2 * V.rows.perfect + HERALD.dash.count, `Close View lifts every riding spear (${lifted})`);
  assert.equal(HERALD_ART, 'herald');
});

test('the landing thrust\'s bonus (HERALD.thrust) is that one swing\'s only: never a press before or after it', () => {
  assert.ok(Object.isFrozen(HERALD.thrust) && HERALD.thrust.damage > 1 && HERALD.thrust.damage <= HERALD.thrust.max);
  const { g, clock } = arena({ foes: [[11.2, 10]] }); g.artBlow = () => 0; // the spears strike nothing: only the pike's swings count
  const swing = () => { const before = dealt(g); for (let i = 0; i < 40; i++) frame(g, clock); return dealt(g) - before; };
  idle(g, clock, 40); press(g, clock); const plain = swing(); assert.ok(plain > 0, 'a plain swing lands');
  arm(g, clock); idle(g, clock, 60); g.enemies[0].x = 12.6; frame(g, clock, { dodge: true, x: 1, y: 0 }); while (g.heraldFlight) frame(g, clock);
  assert.equal(g.herald.thrusts, 1); assert.equal(g.pendingMeleeContact?.payload?.thrust, HERALD.thrust.damage, 'the thrust carries its multiple');
  const thrust = swing(); assert.ok(Math.abs(thrust / plain - HERALD.thrust.damage) < .15, `the thrust strikes ${HERALD.thrust.damage}x (${(thrust / plain).toFixed(2)})`);
  assert.equal(g._heraldThrustMul, 0, 'the multiple is let go at once');
  idle(g, clock, 40); press(g, clock); assert.equal(g.pendingMeleeContact?.payload?.thrust, undefined, 'the next press has none'); const after = swing();
  assert.ok(after / plain < 1.3, `the next swing is plain, its combo step's own (${(after / plain).toFixed(2)})`);
});

test('planted spears scale with the charge: a share of five, at least two, five at perfect, Forestroke two; the pool of five, the oldest giving way', () => {
  const P = HERALD.plant; assert.ok(Object.isFrozen(P.fraction) && P.min === 2 && P.max === 5 && HERALD.pools.planted === P.max);
  assert.equal(heraldPlantCount('early', 4), 2); assert.equal(heraldPlantCount('late', 6), 4); assert.equal(heraldPlantCount('perfect', 8), 5); assert.equal(heraldPlantCount('overcharge', 10), 5);
  assert.equal(heraldPlantCount('primed', 8), 2); assert.equal(heraldPlantCount('primed', 10), 2); assert.equal(heraldPlantCount('early', 1), 1, 'never more than it has'); assert.equal(heraldPlantCount('late', 0), 0);
  assert.ok(heraldPlantCount('early', 10) >= P.min, 'at least two'); assert.ok([heraldPlantCount('early', 8), heraldPlantCount('late', 8), heraldPlantCount('perfect', 8)].every((v, i, a) => !i || v >= a[i - 1]), 'more charge, more planted');
  for (const [secs, w] of [[.3, 'early'], [1.6, 'late'], [1.15, 'perfect']] as const) { // standing, each window
    const { g, clock } = arena({ foes: [[14, 10]] }); arm(g, clock); hold(g, clock, secs); frame(g, clock); idle(g, clock, salvoFrames(4));
    assert.equal(g.herald.plants, heraldPlantCount(w, 2 * V.rows[w]), `standing ${w}`); assert.equal(heraldPlantedLive(g), heraldPlantCount(w, 2 * V.rows[w])); }
  // the javelin's perfect volley plants five; the next volley's two push the two oldest out, never past the pool
  const { g, clock } = arena({ passives: [M.key, JAV], foes: [[13, 10]] }); arm(g, clock); hold(g, clock, 1.15); frame(g, clock); idle(g, clock, salvoFrames(5));
  assert.equal(heraldPlantedLive(g), 5, 'a perfect volley with the Spear Throw: five'); assert.equal(g.herald.plants, 5, 'the first five of the salvo, no more');
  const plants = g.herald.plants; g.weaponArts.armed = true; g.weaponArts.presses = WEAPON_ARTS.arm.presses; idle(g, clock, 2); hold(g, clock, .3); frame(g, clock); idle(g, clock, salvoFrames(3));
  assert.equal(g.herald.plants - plants, heraldPlantCount('early', 6), 'two more planted'); assert.equal(heraldPlantedLive(g), 5, 'still five: the oldest gave way'); assert.equal(g.herald.planted.length, HERALD.pools.planted);
  const ages = g.herald.planted.filter((q) => q.on).map((q) => q.age).sort((a, b) => a - b); assert.ok(ages[1] < ages[2] - .3, `the two newest replaced two of the first volley (${ages.map((a) => a.toFixed(2))})`);
  // pause and resume: a salvo saved mid-way keeps its plant count
  const { g: g3, clock: c3 } = arena({ foes: [[14, 10]] }); arm(g3, c3); hold(g3, c3, 1.6); frame(g3, c3); idle(g3, c3, 3); const sv = savedHeraldSalvo(g3); assert.equal(sv.plant, heraldPlantCount('late', 6));
  const b3: any = new Game(deserializeSave(serializeSave(g3.exportSnapshot(c3.t))), c3.t + 1000); b3.map = g3.map; b3.area = g3.area; b3.enemies = g3.enemies.map((e) => ({ ...e })); b3.setPaused?.(false, c3.t + 1000);
  assert.equal(restoreHeraldSalvo(b3, sv), true); const c4 = { t: c3.t + 1000 }; idle(b3, c4, salvoFrames(3)); const fired = (sv.row - 1) * sv.n + sv.i; assert.ok(fired > 0 && fired < sv.plant); assert.equal(b3.herald.plants, sv.plant - fired, 'the plants it still owed, after the resume');
});

test('a planted spear a new one displaces bursts: an area art blow of `burst.share` of its spear within `burst.radius`, a light burst; one a displaced spear', () => {
  const B = HERALD.plant.burst; assert.ok(Object.isFrozen(B) && B.share > 0 && B.radius > HERALD.plant.radius - 1e-9);
  const { g, clock } = arena({ foes: [[13, 10], [13, 11.2], [18, 18]] }); arm(g, clock); hold(g, clock, 1.15); frame(g, clock); idle(g, clock, salvoFrames(4));
  assert.equal(heraldPlantedLive(g), HERALD.plant.max); assert.equal(g.herald.bursts, 0, 'nothing displaced yet');
  const blows: any[] = [], art = g.artBlow.bind(g); g.artBlow = (e, amt, ...r) => { blows.push([e.id, amt, r[1]]); return art(e, amt, ...r); };
  const power = g.herald.planted.find((q) => q.on).power;
  g.weaponArts.armed = true; g.weaponArts.presses = WEAPON_ARTS.arm.presses; idle(g, clock, 2); hold(g, clock, .3); frame(g, clock); idle(g, clock, salvoFrames(3));
  const n = heraldPlantCount('early', 4); assert.equal(g.herald.bursts, n, 'one burst a displaced spear (two)'); assert.equal(heraldPlantedLive(g), HERALD.plant.max);
  const burstBlows = blows.filter((b) => Math.abs(b[1] - power * B.share) < 1e-6 && b[2] === B.stun); assert.ok(burstBlows.length >= n, `burst blows (${burstBlows.length})`);
  assert.ok(burstBlows.every((b) => b[0] !== 'foe-2'), 'never past its radius');
  assert.ok(n <= HERALD.plant.max, 'at most five a volley');
});
