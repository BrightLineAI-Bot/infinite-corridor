// Hammerfall: heavier, and Echo slaps (Tim, 2026-12-04). The hammer's blow and its awakened clap are about 40% heavier
// (brawler-spells.ts BRAWLER.hammerfall.share, HAMMER_CLAP.share), and with Echo glyphs each Echo copy of the blow is drawn as a
// slap of its own (HAMMER_ECHO_SLAP): one Echo, a second slap at 60% just after the first; two, a third at 25%. The copies keep
// their damage, timing and Echo identity; only what is drawn and the impact's hit-stop change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, BRAWLER_GEAR } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { BRAWLER, BRAWLER_ECHO, HAMMER_CLAP, HAMMER_ECHO_SLAP, hammerEchoSlap, hammerfallPresentation, drawBrawler } from '../src/brawler-spells.ts';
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

test('one slap per Echo glyph: the copies keep their shares, timing, fields and Echo identity', () => {
  const [, tool] = GLYPHS.echo.echo.tool, third = GLYPHS.echo.third.tool; assert.equal(tool, .6); assert.equal(third, .25);
  for (const n of [0, 1, 2]) {
    const g = arena(echoes(n)); let t = 1000; g.update(DT, idle, t); t += DT * 1000; g.brawlerTool('hammerfall', t, { x: 1, y: 0 });
    const blows = g.effects.filter((e) => e.kind === 'hammerfall'), main = blows.find((e) => !e.echo), copies = blows.filter((e) => e.echo);
    assert.equal(copies.length, n, `${n} Echo: ${n} extra slaps`);
    assert.equal(hammerEchoSlap(main), 0);
    copies.forEach((c, i) => {
      assert.equal(c.id, main.id + (i ? `-echo${i + 1}` : '-echo')); assert.equal(hammerEchoSlap(c), i + 1);
      assert.equal(c.damage, Math.max(1, Math.round(main.damage * [tool, third][i])), 'the Echo share');
      assert.ok(Math.abs(c.delay - (main.delay + BRAWLER_ECHO.toolGap * (i + 1))) < 1e-9, 'landing toolGap after the blow before it');
      assert.equal(c.x, main.x); assert.equal(c.y, main.y); assert.equal(c.radius, main.radius); assert.equal(c.stun, main.stun);
      assert.deepEqual(Object.keys(c).sort(), [...Object.keys(main), 'echo'].sort(), 'no new field on the copy (the slap is read from its id)');
    });
  }
  assert.equal(hammerEchoSlap({ kind: 'great-sweep', echo: true, id: 'x-echo2' }), 0, 'only Hammerfall\'s blows are slaps');
  assert.equal(hammerEchoSlap(null), 0);
});

test('every slap lands in turn; the Echo slaps count as Echo strikes and shake less', () => {
  for (const n of [0, 1, 2]) {
    const g = arena(echoes(n)), stops = [], frenzy = []; const connect = g.hitStopConnect.bind(g);
    g.hitStopConnect = (now, kind, foes, o = {}) => { if (kind === 'stagger') stops.push({ at: now, stun: o.stun }); return connect(now, kind, foes, o); };
    const blow = g.frenzyBlow.bind(g); g.frenzyBlow = (e) => { frenzy.push(e.id); return blow(e); };
    let t = 1000; g.update(DT, idle, t); t += DT * 1000; const at = t; g.brawlerTool('hammerfall', t, { x: 1, y: 0 });
    for (let i = 0; i < 80; i++) { t += DT * 1000; hold(g); g.update(DT, idle, t); }
    assert.deepEqual(stops.map((q) => +q.stun.toFixed(6)), [.6, .36, .24].slice(0, n + 1), 'one connect per slap, the Echo slaps\' shake scaled down');
    for (let i = 1; i < stops.length; i++) { const gap = stops[i].at - stops[i - 1].at; assert.ok(gap >= BRAWLER_ECHO.toolGap * 1000 - 1 && gap <= BRAWLER_ECHO.toolGap * 1000 + 101, `slap ${i} lands just after the one before (${gap} ms)`); }
    assert.ok(stops[0].at - at >= BRAWLER.hammerfall.delay * 1000 - 1, 'the first slap is the blow itself');
    assert.deepEqual(frenzy, ['target'], 'the Echo slaps are Echo strikes: only the blow itself counts as a new blow');
  }
});

test('the slaps\' presentation: each waits unseen, then falls, smaller and fainter; Reduced Motion shows only where it lands', () => {
  const S = HAMMER_ECHO_SLAP; assert.ok(S.fall > 0 && S.fall <= BRAWLER_ECHO.toolGap + 1e-9, 'it appears as the blow before it lands');
  for (const k of ['scale', 'alpha', 'ring', 'hitStop']) { assert.equal(S[k].length, 3); assert.equal(S[k][0], 1, `${k}: the blow itself unchanged`); assert.ok(S[k][1] < 1 && S[k][2] < S[k][1] && S[k][2] > 0, `${k}: each Echo slap a little less`); }
  const fx = (slap, extra = {}) => ({ kind: 'hammerfall', brawler: true, id: 'tool-7' + ['', '-echo', '-echo2'][slap], echo: slap ? true : undefined, x: 3, y: 4, delay: .1, life: .25, radius: 1.5, pulseIndex: 0, ...extra });
  const main = hammerfallPresentation(fx(0), {});
  for (const slap of [1, 2]) {
    assert.equal(hammerfallPresentation(fx(slap, { delay: S.fall + .01 }), {}), null, 'waiting its turn: nothing');
    const top = hammerfallPresentation(fx(slap, { delay: S.fall }), {}), low = hammerfallPresentation(fx(slap, { delay: S.fall / 2 }), {}), down = hammerfallPresentation(fx(slap, { delay: 0 }), {});
    assert.ok(top.lift > low.lift && low.lift > down.lift && down.lift === 0, 'it comes down');
    assert.ok(Math.abs(top.scale - main.scale * S.scale[slap]) < 1e-9); assert.equal(top.alpha, S.alpha[slap]);
    assert.equal(hammerfallPresentation(fx(slap, { delay: 0, pulseIndex: 1, life: .125 }), {}).alpha, S.alpha[slap] * .5, 'and fades after it lands');
    assert.equal(hammerfallPresentation(fx(slap, { delay: .05 }), {}, true), null, 'Reduced Motion: no fall');
    assert.equal(hammerfallPresentation(fx(slap, { delay: 0, pulseIndex: 1, life: .2 }), {}, true).lift, 0, 'only where it lands');
  }
  // Drawn: the press shows the blow alone; each Echo slap appears for its own fall, in both views (Close View captures it).
  const game = { effects: [fx(0, { delay: .32 }), fx(1, { delay: .54 }), fx(2, { delay: .76 })], map: {}, player: {} }, seen = () => { const r = []; drawBrawler(context().ctx, game, (q) => [q.x * 32, q.y * 32], 32, 1, { captureActor: (q) => (r.push(q.source.id), true) }); return r; };
  assert.deepEqual(seen(), ['tool-7']);
  game.effects[0].delay = 0; game.effects[0].pulseIndex = 1; game.effects[1].delay = .2; game.effects[2].delay = .42; assert.deepEqual(seen(), ['tool-7', 'tool-7-echo']);
  game.effects[1].delay = 0; game.effects[1].pulseIndex = 1; game.effects[2].delay = .2; assert.deepEqual(seen(), ['tool-7', 'tool-7-echo', 'tool-7-echo2']);
  // Standard View: an Echo slap falling is a smaller hammer head (no landing mark of its own); its shock ring is smaller and fainter.
  const one = (f, reduceMotion = false) => { const c = context(); drawBrawler(c.ctx, { effects: [f], map: {}, player: {}, presentation: { reduceMotion } }, (q) => [q.x * 32, q.y * 32], 32, 1); return c.calls; };
  const head = (calls) => calls.filter((q) => q[0] === 'fillRect')[0][3];
  assert.ok(Math.abs(head(one(fx(1, { delay: .1 }))) - head(one(fx(0, { delay: .1 }))) * S.scale[1]) < 1e-9);
  assert.equal(one(fx(1, { delay: .1 }), true).length, 0, 'Reduced Motion: no falling slap');
  const ring = (calls) => calls.filter((q) => q[0] === 'arc')[0][3];
  assert.ok(ring(one(fx(2, { delay: 0, pulseIndex: 1, life: .2 }), true)) < ring(one(fx(0, { delay: 0, pulseIndex: 1, life: .2 }))), 'a smaller ring where it lands');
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

test('exact resume with Echo slaps in flight: saved with the area\'s effects and landing the same', () => {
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
  const stops = []; const connect = back.hitStopConnect.bind(back); back.hitStopConnect = (now, kind, foes, o = {}) => { if (kind === 'stagger') stops.push(+o.stun.toFixed(6)); return connect(now, kind, foes, o); };
  let u = 200000; for (let i = 0; i < 40; i++) { t += DT * 1000; u += DT * 1000; hold(g); hold(back); g.update(DT, idle, t); back.update(DT, idle, u); }
  assert.deepEqual(stops, [.36, .24], 'both Echo slaps land after the resume, as Echo slaps');
  assert.equal(back.enemies[0].hp, g.enemies[0].hp, 'striking exactly as the original');
  assert.equal(back.effects.filter((e) => e.kind === 'hammerfall').length, 0, 'and gone');
});
