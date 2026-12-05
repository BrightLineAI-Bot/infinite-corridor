// Hammerfall heavier (Tim, 2026-12-04): the hammer's blow and its awakened clap are about 40% heavier (brawler-spells.ts
// BRAWLER.hammerfall.share, HAMMER_CLAP.share). Release 1165 also redrew the Echo copies as smaller, later slaps; Tim (2026-12-05)
// kept the full-size falling hammers as Hammerfall's look, so release 1166 restores that drawing and keeps the damage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, BRAWLER_GEAR } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { BRAWLER, HAMMER_CLAP, drawBrawler } from '../src/brawler-spells.ts';
import { GLYPHS } from '../src/glyphs.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';

const DT = .02, AWAKE = { resonance: 'wildfire', version: 1 };
const hammer = (glyphs = [], awakened = false) => ({ ...BRAWLER_GEAR.find((g) => g.item.name === 'Hammerfall').item, glyphs, ...(awakened ? { awakened: { ...AWAKE } } : {}) });
const echoes = (n) => Array.from({ length: n }, () => 'echo');
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
const foe = (id, x, y) => Object.assign(createCombatant('rootBrute', x, y), { id, hp: 5e6, maxHp: 5e6, damage: 0, cooldown: 99 });
function arena(glyphs, awakened = false) {
  const s = freshSave(); s.seed = 'SLAPS'; s.perception.aperture = 3255; s.equipment.secondary = hammer(glyphs, awakened); const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100 }); s.maxHp = 100; s.lastAim = { x: 1, y: 0 };
  g.enemies = [foe('target', 12, 10)]; g.effects = []; g.projectiles = []; g.targetId = 'target';
  return g;
}
const hold = (g) => { for (const e of g.enemies) { e.x = e.homeX ??= e.x; e.y = e.homeY ??= e.y; e.hitStun = 99; } };
const context = () => { const calls = []; return { calls, ctx: new Proxy({ setLineDash() {} }, { get: (o, k) => k in o ? o[k] : (...a) => calls.push([k, ...a]), set: (o, k, v) => (o[k] = v, true) }) }; };

test('Hammerfall is about 40% heavier: the blow and the awakened clap, from the data table', () => {
  assert.ok(Math.abs(BRAWLER.hammerfall.share - 1.8 * 1.4) < 1e-9, 'the blow: 1.8 -> 2.52');
  assert.ok(Math.abs(HAMMER_CLAP.share - .6 * 1.4) < 1e-9, 'the clap: .6 -> .84');
  for (const awakened of [false, true]) {
    const g = arena([], awakened); let t = 1000; g.update(DT, idle, t); t += DT * 1000;
    assert.equal(g.brawlerTool('hammerfall', t, { x: 1, y: 0 }), true);
    const main = g.effects.find((e) => e.kind === 'hammerfall'), clap = g.effects.find((e) => e.kind === 'hammer-clap');
    assert.equal(main.damage, Math.max(1, Math.round(g.toolPower() * 2.52)));
    if (awakened) assert.equal(clap.damage, Math.max(1, Math.round(g.toolPower() * .84))); else assert.equal(clap, undefined);
    assert.equal(g.effects.filter((e) => e.echo).length, 0, 'no glyph: no Echo slap');
  }
});

test('60 s of presses with the cooldown wiped each frame: no NaN, effects bounded, nothing grows', () => {
  const g = arena(echoes(2), true); g.enemies.push(foe('b', 12, 11), foe('c', 13, 10)); let t = 1000; g.update(DT, idle, t);
  const lens = [], cv = context(), spare = { captureActor: (q) => { const p = q.sample(t, false); if (p) for (const k of ['lift', 'scale', 'alpha', 'x', 'y']) assert.ok(Number.isFinite(p[k]), k); return true; } };
  for (let i = 0; i < 60 / DT; i++) {
    t += DT * 1000; g.toolReadyAt = 0; g.brawlerTool('hammerfall', t, { x: 1, y: 0 }); hold(g); g.update(DT, idle, t);
    lens.push(g.effects.length);
    if (i % 25 === 0) { drawBrawler(cv.ctx, g, (q) => [q.x * 32, q.y * 32], 32, t / 1000, spare); cv.calls.length = 0; }
  }
  for (const fx of g.effects) for (const k of ['x', 'y', 'delay', 'life', 'damage', 'radius']) assert.ok(Number.isFinite(fx[k]), `${fx.kind}.${k}`);
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp), 'foe hp');
  const bound = 4 * Math.ceil(1.3 / DT), half = lens.length / 2, first = Math.max(...lens.slice(0, half)), second = Math.max(...lens.slice(half));
  assert.ok(first <= bound && second <= bound, `effects bounded (${first}, ${second} <= ${bound})`); assert.ok(second <= first + 4, 'and not growing');
  assert.ok((g.glyphTimers || []).length < 50, 'no pending Echo timers pile up');
});

test('exact resume with Echo copies in flight: saved with the area\'s effects and landing the same', () => {
  const make = () => { const g = createLabFixture({ lab: 'combat-assets', scenario: 'blade-spark-ashling', now: 100000 }).game; g.enemies = []; g.effects = []; g.projectiles = []; g.save.closeView = false; g.save.equipment.secondary = hammer(echoes(2));
    for (const t of g.map.tiles) { t.blocked = false; t.openAir = false; t.courtyard = false; t.pentRoof = false; t.pentBalcony = false; } return g; };
  const g = make(), at = 100000; assert.equal(g.brawlerTool('hammerfall', at, { x: 1, y: 0 }), true);
  const main = g.effects.find((e) => e.kind === 'hammerfall' && !e.echo); assert.ok(main);
  const place = (game) => { game.enemies = [foe('target', main.x - .5, main.y - .45)]; hold(game); };
  place(g); let t = at; while (t < at + (BRAWLER.hammerfall.delay + .1) * 1000) { t += DT * 1000; hold(g); g.update(DT, idle, t); }
  const flying = g.effects.filter((e) => e.echo); assert.equal(flying.length, 2, 'both Echo slaps still to land'); assert.ok(flying.every((e) => e.delay > 0));
  const saved = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(t)))); assert.equal(saved.version, 14);
  const back = new Game(saved, 200000);
  const strip = (game) => JSON.parse(JSON.stringify(game.effects.filter((e) => e.kind === 'hammerfall')));
  assert.deepEqual(strip(back), strip(g), 'the slaps in flight resume byte for byte');
  place(back); back.enemies[0].hp = g.enemies[0].hp; Object.assign(back.player, { x: g.player.x, y: g.player.y });
  let u = 200000; for (let i = 0; i < 40; i++) { t += DT * 1000; u += DT * 1000; hold(g); hold(back); g.update(DT, idle, t); back.update(DT, idle, u); }
  assert.equal(back.enemies[0].hp, g.enemies[0].hp, 'striking exactly as the original');
  assert.equal(back.effects.filter((e) => e.kind === 'hammerfall').length, 0, 'and gone');
});
