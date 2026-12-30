// Trick Shot (Tim, 2026-12-30): a Lumen Spindle passive that works only with Sunburst Ricochet. With both, the shot passes
// through the foes to the wall behind them, and the sunburst's shards streak back and home on the foe you are targeting (the
// lock, else the foe auto aim picks; the next one when it falls). tool-forms.ts TRICK_SHOT holds its numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, updateProjectiles, selectRangedAim, nearestRangedFoe, projectileDirection } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { normalizeItemUpgrade } from '../src/items.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS, fieldForm, trickShotIdle, passiveIdle } from '../src/lattice-fields.ts';
import { toggleLatticePassive } from '../src/constellation.ts';
import { SUNBURST, TRICK_SHOT, steerTrickShard } from '../src/tool-forms.ts';
import { RELIQUARY, reliquaryOrder, WORLD_WITHHELD } from '../src/world-routes.ts';
import { nextFromPool, grantWorld } from '../src/world-finds.ts';
import { ROW_BY_ID, startJourney } from '../src/progression.ts';

const KEY = 'field:trick-shot', SUN = 'field:lumen-sunburst';
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const W = 32;
const spindle = () => normalizeItemUpgrade({ id: 'secondary-lumen-spindle', name: 'Lumen Spindle', slot: 'secondary', property: 'focus', tier: 'relic', affixes: [{ id: 'reach', value: .2 }], power: 20, upgradeRank: 4 });
// A room with a wall along x = 16; the Wayfarer at (10, 9.55).
function arena({ passives = [SUN, KEY], foes = [] } = {}) {
  const s = freshSave(); s.seed = 'TRICK'; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; s.stats.Focus = 30; ensureLattice(s);
  s.lattice.passives = [...passives]; s.equipment.secondary = spindle(); s.activeWeaponSlot = 'secondary';
  const g = new Game(s, 0);
  g.map = { ...g.map, width: W, height: W, exits: null, objects: [], enemySpawns: [], landscape: false, tiles: Array.from({ length: W * W }, (_, i) => { const x = i % W, y = Math.floor(i / W); return { x, y, kind: 'ash', blocked: x === 16 }; }) };
  g.area = 'dungeon'; g.paused = false; g.projectiles = []; g.effects = []; Object.assign(g.player, { x: 10, y: 9.55, facing: 'right', hp: 1e6 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: 'foe' + i, hp: 1e9, maxHp: 1e9, damage: 0, cooldown: 99, speed: 0, aggro: false }));
  return { s, g };
}
const step = (g, frames, t0, each = (_t: number) => {}) => { let t = t0; for (let i = 0; i < frames; i++) { each(t); t += 50; g.update(.05, idle, t); g.player.x = 10; g.player.y = 9.55; } return t; };
// Every shard seen while `frames` frames run.
const watch = (g, frames, t0) => { const seen: any[] = []; const t = step(g, frames, t0, () => { for (const p of g.projectiles) if (p.shard && !seen.includes(p)) seen.push(p); }); for (const p of g.projectiles) if (p.shard && !seen.includes(p)) seen.push(p); return { seen, t }; };
const landed = (shards, id) => shards.filter((p) => p.hits?.[id]).length;
// One Spindle shot at `aim`, `frames` frames: { shards seen, shards that struck foe0 }.
function oneShot(passives, foes, aim, lock = false) {
  const { g } = arena({ passives, foes }); if (lock) g.lockTarget('foe0');
  g.player.attackReadyAt = 0; g.fireSecondary(1000, aim);
  const { seen } = watch(g, 40, 1000); return { shards: seen.length, hit: landed(seen, 'foe0'), g, seen };
}
const burst = (g, id = 'b') => g.sunburst({ id, x: 15.9, y: 9.5, damage: 100, damageType: 'magic', sunburst: true, ricochet: 1 }, -1, 0);

test('Trick Shot is a Lattice tool form: data in TRICK_SHOT, text naming Sunburst Ricochet, found as Sunburst is', () => {
  assert.ok(TOOL_FORM_KEYS.includes(KEY)); assert.equal(fieldForm(KEY).name, 'Trick Shot'); assert.match(TOOL_FORMS['trick-shot'].text, /Needs Sunburst Ricochet/);
  assert.equal(TRICK_SHOT.needs, 'lumen-sunburst'); assert.ok(Object.isFrozen(TRICK_SHOT));
  for (const k of ['delay', 'turn', 'speed', 'extra', 'reach', 'retarget']) assert.ok(TRICK_SHOT[k] > 0 && Number.isFinite(TRICK_SHOT[k]), k);
  assert.ok(RELIQUARY.pool.includes(KEY) && WORLD_WITHHELD.includes(KEY)); assert.equal(ROW_BY_ID[KEY].v1.route, 'R'); assert.equal(ROW_BY_ID[SUN].v1.route, 'R');
  const { s } = arena({ passives: [] }); assert.equal(toggleLatticePassive(s, KEY).ok, true); assert.ok(s.lattice.passives.includes(KEY));
});

test('without Sunburst Ricochet it does nothing, and the Lattice says so', () => {
  const { g, s } = arena({ passives: [KEY], foes: [[14.5, 9.1]] });
  assert.equal(g.trickShotOn(), false); assert.match(trickShotIdle(s), /Inactive: set Sunburst Ricochet too/); assert.equal(passiveIdle(s, KEY), trickShotIdle(s));
  g.player.attackReadyAt = 0; g.fireSecondary(1000, { x: 1, y: 0 }); const shot = g.projectiles[0];
  assert.equal(shot.sunburst, undefined); let turned = false;
  step(g, 30, 1000, () => { if (shot.returning) turned = true; assert.equal(g.projectiles.filter((p) => p.shard).length, 0); });
  assert.ok(turned, 'the foe turns the shot back as ever (no pass-through)');
  // Shards thrown anyway (a Sunburst shot from before the passive was cleared) fly straight: nothing homes.
  const { g: h } = arena({ passives: [KEY], foes: [[13, 6]] }); burst(h); const before = h.projectiles.map((p) => [p.dx, p.dy]);
  h.update(.05, idle, 1050); assert.deepEqual(h.projectiles.map((p) => [p.dx, p.dy]), before.slice(0, h.projectiles.length));
  const both = arena(); assert.equal(both.g.trickShotOn(), true); assert.equal(trickShotIdle(both.s), '');
});

test('with both: the shot passes through the foe to the wall, and the shards curve back onto it and strike it', () => {
  const r = oneShot([SUN, KEY], [[14.5, 9.1]], { x: 1, y: 0 }, true);
  assert.ok(r.shards >= SUNBURST.shards, `it reached the wall and burst (${r.shards} shards)`);
  assert.ok(r.hit >= 1, `shards struck the target (${r.hit})`);
  assert.ok(r.seen.every((p) => p.damage === r.seen[0].damage && p.pierce <= SUNBURST.pierce), 'no more damage a shard, pierce kept');
  // the shards turned: their headings changed by a bounded rate, never a snap
  const { g } = arena({ foes: [[12.5, 6.5]] }); g.lockTarget('foe0'); burst(g); const dirs = g.projectiles.map((p) => Math.atan2(p.dy, p.dx));
  let maxTurn = 0; for (let f = 0; f < 6; f++) { const was = g.projectiles.map((p) => Math.atan2(p.dy, p.dx)); g.update(.05, idle, 1050 + f * 50); g.player.x = 10; g.player.y = 9.55;
    g.projectiles.forEach((p, i) => { if (!p.shard || was[i] === undefined) return; let d = Math.abs(Math.atan2(p.dy, p.dx) - was[i]); if (d > Math.PI) d = 2 * Math.PI - d; maxTurn = Math.max(maxTurn, d); }); }
  assert.ok(maxTurn > .05, 'they turned'); assert.ok(maxTurn <= TRICK_SHOT.turn * .05 + 1e-9, `at most turn × dt a frame (${maxTurn.toFixed(3)})`);
  assert.ok(dirs.length === SUNBURST.shards);
});

test('shards landed per Spindle shot on a target by the wall: with Trick Shot against Sunburst alone', () => {
  // a foe beside the wall, off the shot's line (the shot reaches the wall and bursts in both cases)
  const off = [[14.6, 7.9]], aim = { x: 1, y: 0 };
  const a = oneShot([SUN], off, aim), b = oneShot([SUN, KEY], off, aim);
  // the foe right on the line, before the wall (the shot is aimed at it)
  const on = [[14.5, 9.1]], c = oneShot([SUN], on, aim, true), d = oneShot([SUN, KEY], on, aim, true);
  console.log(`# shards landed per shot (off the line): Sunburst ${a.hit}/${a.shards}, with Trick Shot ${b.hit}/${b.shards}; (on the line, locked): Sunburst ${c.hit}/${c.shards}, with Trick Shot ${d.hit}/${d.shards}`);
  assert.ok(b.hit > a.hit, `more land with Trick Shot (${a.hit} → ${b.hit})`); assert.ok(d.hit > c.hit, `on the line too (${c.hit} → ${d.hit})`);
  assert.ok(b.hit <= TRICK_SHOT.perTarget * SUNBURST.ricochets && d.hit <= TRICK_SHOT.perTarget * SUNBURST.ricochets, 'within TRICK_SHOT.perTarget a burst'); assert.ok(a.hit <= SUNBURST.perEnemy * SUNBURST.ricochets && c.hit <= SUNBURST.perEnemy * SUNBURST.ricochets, 'Sunburst alone keeps its cap');
});

test('every shard of a burst flies in and strikes the homed target, once each; Sunburst alone keeps its cap of 2', () => {
  assert.equal(TRICK_SHOT.perTarget, SUNBURST.shards);
  const run = (passives) => { const { g } = arena({ passives, foes: [[13.2, 9.0]] }); g.lockTarget('foe0'); burst(g); const shards = [...g.projectiles]; step(g, 24, 1000);
    const struck = shards.filter((p) => p.hits?.foe0).length; return { struck, counted: shards[0].burst.hits.foe0 || 0, other: shards.every((p) => Object.keys(p.hits).length <= SUNBURST.pierce) }; };
  const both = run([SUN, KEY]), sun = run([SUN]);
  assert.equal(both.struck, SUNBURST.shards, `all ${SUNBURST.shards} struck (${both.struck})`); assert.equal(both.counted, both.struck, 'no shard struck the foe twice');
  assert.ok(sun.struck <= SUNBURST.perEnemy && sun.counted === sun.struck, `Sunburst alone: ${sun.struck}`);
  // the raised cap is for the homed foe only: a foe a shard is not homing on keeps SUNBURST.perEnemy
  const { g } = arena({ foes: [[13.2, 9.0], [13.2, 11.0]] }); g.lockTarget('foe0'); burst(g); const shards = [...g.projectiles]; step(g, 24, 1000);
  assert.ok((shards[0].burst.hits.foe1 || 0) <= SUNBURST.perEnemy, 'the other foe: at most perEnemy');
});

test('re-target: when the target falls, the shards home on the next foe auto aim picks', () => {
  const { g } = arena({ foes: [[13.2, 9.0], [12.6, 11.6]] }); g.lockTarget('foe0'); burst(g);
  g.update(.05, idle, 1050); g.player.x = 10; g.player.y = 9.55; assert.equal(g._trickShot.target?.id, 'foe0');
  g.enemies[0].dead = true; g.enemies[0].hp = 0; const shards = [...g.projectiles];
  step(g, 20, 1050);
  assert.notEqual(g._trickShot.target?.id, 'foe0', 'never the fallen foe'); assert.ok(landed(shards, 'foe1') >= 1, `the next foe was struck (${landed(shards, 'foe1')})`);
  // the auto pick is the foe selectRangedAim aims at, found without its arrays
  for (let k = 0; k < 20; k++) { const foes = Array.from({ length: 5 }, (_, i) => [5 + ((k * 7 + i * 5) % 10), 4 + ((k * 3 + i * 11) % 11)]); const { g: h } = arena({ foes });
    const e = nearestRangedFoe(h.player, h.enemies, h.map, W, 12), d = selectRangedAim(h.player, h.enemies, h.map, W, 12);
    assert.deepEqual(e ? projectileDirection(e.x - h.player.x, e.y - h.player.y, h.player.facing) : null, d); }
});

test('no foe at all: the shards fly exactly as Sunburst\'s do', () => {
  const run = (passives) => { const { g } = arena({ passives }); burst(g); const out: number[][] = []; step(g, 10, 1000, () => out.push(g.projectiles.flatMap((p) => [p.x, p.y, p.dx, p.dy, p.life]))); return JSON.stringify(out); };
  assert.equal(run([SUN, KEY]), run([SUN]));
  // a foe beyond reach of the shard is no target for it either
  const p = { shard: true, x: 0, y: 0, dx: 1, dy: 0, age: 1, life: .3, speed: 8, hits: {} };
  assert.equal(steerTrickShard(p, { id: 'z', x: TRICK_SHOT.reach + 5, y: 0 }, .05), false); assert.equal(p.dx, 1);
});

test('caps hold: casting every frame for 60 s with both passives stays bounded and finite', () => {
  const { g } = arena({ foes: [[13, 9.5], [14.5, 8.5], [14.5, 10.5]] }); g.lockTarget('foe1');
  let t = 1000, maxShards = 0;
  for (let i = 0; i < 1200; i++) {
    g.player.attackReadyAt = 0; g.fireSecondary(t, { x: Math.cos(i * .37), y: Math.sin(i * .37) * .8 });
    t += 50; g.update(.05, idle, t); g.player.x = 10; g.player.y = 9.55; if (i === 600) g.enemies[1].dead = true;
    const shards = g.projectiles.filter((p) => p.shard); maxShards = Math.max(maxShards, shards.length);
    for (const p of shards) { assert.ok([p.x, p.y, p.dx, p.dy, p.life, p.speed].every(Number.isFinite)); assert.ok(p.life <= SUNBURST.life + TRICK_SHOT.extra + 1e-9); assert.ok(p.burst.cap === SUNBURST.perEnemy && Object.values(p.burst.hits).every((n: any) => n <= TRICK_SHOT.perTarget)); assert.ok(p.pierce >= 0 && p.pierce <= SUNBURST.pierce); }
  }
  assert.ok(maxShards > 0 && maxShards <= SUNBURST.maxLive, `shards ${maxShards}`); assert.ok(g.projectiles.length <= 32 + 4 + SUNBURST.maxLive);
});

test('deterministic: the same shot twice flies the same', () => {
  const run = () => { const r = oneShot([SUN, KEY], [[14.6, 7.9], [13, 11]], { x: 1, y: .1 }); return JSON.stringify(r.seen.map((p) => [p.x, p.y, p.dx, p.dy, p.life, p.trick, Object.keys(p.hits)])); };
  assert.equal(run(), run());
});

test('saves: additive at schema 14; old saves unchanged; homing shards round-trip; a reliquary gives Sunburst first', () => {
  const { s, g } = arena({ foes: [[13, 7]] }); g.lockTarget('foe0'); burst(g); g.update(.05, idle, 1050); g.update(.05, idle, 1100);
  assert.ok(g.projectiles.some((p) => p.trick === 2));
  const m = migrateSave(JSON.parse(JSON.stringify(s))); assert.ok(m.lattice.passives.includes(KEY) && m.lattice.passives.includes(SUN)); assert.equal(m.schemaVersion, s.schemaVersion);
  const old = freshSave(); old.seed = 'OLD'; const om = migrateSave(JSON.parse(JSON.stringify(old))); assert.ok(!(om.lattice?.passives || []).includes(KEY), 'nothing new in an old save'); assert.equal(JSON.stringify(migrateSave(JSON.parse(JSON.stringify(om)))), JSON.stringify(om), 'and it migrates the same again');
  g.snapshotArea(); const area = JSON.parse(JSON.stringify(s.session.areas[g.areaStateId()]));
  assert.ok(area.projectiles.every((p) => [p.x, p.dx, p.life].every(Number.isFinite) && (p.bend === undefined || Number.isFinite(p.bend))));
  assert.equal(updateProjectiles(area.projectiles.map((p) => ({ ...p })), [], { tiles: g.map.tiles }, W, 2).length, 0, 'they expire on their own');
  // Exploration: a reliquary never gives Trick Shot before Sunburst Ricochet is yours
  for (const seed of ['TS-A', 'TS-B', 'TS-C', 'TS-D', 'TS-E', 'TS-F', 'TS-G', 'TS-H']) {
    const v = freshSave(); v.seed = seed; startJourney(v, {}); const order = reliquaryOrder(seed);
    let guard = 0; while (guard++ < RELIQUARY.pool.length) { const id = nextFromPool(v); if (!id) break; if (id === KEY) { assert.ok(v.progression.kept.includes(SUN) || v.feats.earned[SUN], seed); break; } grantWorld(v, id, 'R', 'horde'); }
    assert.ok(order.indexOf(KEY) >= 0);
  }
});
