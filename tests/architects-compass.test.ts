// The Architect's Compass (architects-compass.ts) and Earth Mother in the real Game: Raise and its blocks, standing on them, the
// ladder (small and medium unarmed, full only armed), the Tile Volley, the Great Spire, the Engine Worm, the awakened spin, Earth
// Mother, other weapons, bounded pools, save / resume / pause, the find, forge and relic drops, and the spider's lookup_rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { ARCHITECTS_COMPASS as M, compassTileOk, compassBand, compassFooting, liveCompass, SOLIDS } from '../src/architects-compass.ts';
import { COMPASS_ITEM, COMPASS_NAME, isArchitectsCompass, isValidItem, primaryProfile, weaponKey, primaryCarryKind, weaponScaling, scaledGearNames, SCALING_LABELS, SCALING_BLENDS } from '../src/items.ts';
import { COMPASS_FIND, COMPASS_RECIPE, chooseCompassFind, layCompassFind, openCompassCairn, forgeCompass, compassItem } from '../src/architects-compass-find.ts';
import { RELIC_DROP_FIELDS, relicDropPool } from '../src/relic-drops.ts';
import { RELIC_DROP_MAKERS } from '../src/relic-drops-run.ts';
import { TOOL_FORMS } from '../src/lattice-fields.ts';
import { RELIQUARY } from '../src/world-routes.ts';
import { REGION_CATALOGUE } from '../src/region-leads.ts';
import { findRecord } from '../src/relic-hunter.ts';
import { lookupRules } from '../src/hunter-rules.ts';
import { awakenedText } from '../src/constellation.ts';
import { compassEffectPlan, COMPASS_EFFECT_SLOTS, compassPoseAt, COMPASS_HERO_GEAR } from '../src/architects-compass-view.ts';
import { arena, frame, run, hold, tap, lost } from './compass-helpers.ts';
import { greatbowItem } from '../src/greatbow-find.ts';

const ms = (s: number) => s * 1000, B = M.bands, G = M.hold.grace;
const SMALL = ms(G + B.small * .5), MEDIUM = ms(G + (B.small + B.full) / 2), FULL = ms(G + B.full + .1);
const on = (list: any[]) => list.filter((q: any) => q.on);
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e;

test('the item: a valid primary with its own profile, carry, the Focus + Finesse blend and its label', () => {
  const w: any = { id: COMPASS_ITEM.key, name: COMPASS_NAME, slot: 'primary', power: 10, property: COMPASS_ITEM.property, tier: 'rare', affixes: [] };
  assert.equal(M.name, "Architect's Compass"); assert.equal(isArchitectsCompass(w), true); assert.equal(isArchitectsCompass({ ...w, id: `${COMPASS_ITEM.key}-forged-2` }), true);
  assert.equal(isValidItem(w), true); assert.equal(primaryProfile(w).shape, 'compass'); assert.equal(weaponKey(w), 'architects-compass'); assert.equal(primaryCarryKind(w), 'architects-compass');
  assert.equal(weaponScaling(w), 'magic+stamina'); assert.deepEqual({ ...SCALING_BLENDS['magic+stamina'] }, { magic: 1, stamina: 1 }); assert.equal(SCALING_LABELS['magic+stamina'], 'Focus + Finesse');
  for (const stat of ['magic', 'stamina']) assert.ok(scaledGearNames(stat).includes(COMPASS_NAME), stat); assert.ok(!scaledGearNames('might').includes(COMPASS_NAME));
  assert.ok(COMPASS_HERO_GEAR.reduce((n: number, p: any) => n + p.mesh.length / 27, 0) <= 96, 'inside the largest held gear');
});

test('a tap raises a block under the target: the eruption, the splash, the light slash, the cap of six and the lifetime', () => {
  const { g, clock } = arena({ foeAt: 3, foes: 3 }); const t = g.enemies[0], side = g.enemies[1];
  tap(g, clock); const k = g.compass, b = on(k.blocks)[0];
  assert.equal(g.player.attackVisual.weaponKind, 'architects-compass'); assert.match(g.player.attackVisual.compassMove, /^tap-[ab]$/);
  assert.ok(b, 'a block stands'); assert.equal(b.tx, Math.floor(10 + 3 + .5)); assert.ok(b.h > .99, 'risen one level');
  assert.ok(t.maxHp - t.hp > side.maxHp - side.hp && side.maxHp - side.hp > 0, 'the target takes the eruption, its neighbour the splash');
  // The light slash: a foe at her side, in front of her, is cut for its small share.
  const s2 = arena({ foeAt: 1, foes: 1 }); tap(s2.g, s2.clock); assert.ok(lost(s2.g) > 0);
  // The cap: blocks on six more tiles (a foe moved each time); never more than six; the oldest went first.
  const c = arena({ foeAt: 3, foes: 1 }), e = c.g.enemies[0]; const firstSeq: number[] = [];
  for (let i = 0; i < 8; i++) { e.x = 12 + (i % 4) * 2; e.y = 6 + Math.floor(i / 4) * 6; tap(c.g, c.clock); firstSeq.push(on(c.g.compass.blocks).length); }
  assert.equal(on(c.g.compass.blocks).length, M.block.cap); assert.ok(firstSeq.every((n) => n <= M.block.cap));
  assert.equal(c.g.compass.stats.blocks, 8);
  run(c.g, c.clock, ms(M.block.life + M.block.sink + .3)); assert.equal(on(c.g.compass.blocks).length, 0, 'each sinks after its life');
});

test('standing: a block raised under her lifts her; she steps off, or it sinks, and she is lowered gently, never hurt', () => {
  const { g, clock } = arena({ foeAt: 1.2, foes: 1 }); const p = g.player; g.enemies[0].y = p.y; // the target beside her: its tile is hers
  g.enemies[0].x = p.x + .2; tap(g, clock, 300);
  assert.ok(on(g.compass.blocks).length === 1, 'the block rose'); assert.equal(g.compass.stand.on, true, 'she was raised with it');
  assert.ok(near(compassFooting(g), 1, .02)); assert.ok(near(g.playerLevel(), 1, .02), 'the height rules read her footing');
  const hp = g.player.hp; g.enemies.length = 0;
  run(g, clock, ms(M.block.life + 1)); assert.equal(g.compass.stand.on, false, 'it sank and she came down with it');
  assert.equal(g.player.hp, hp); assert.equal(g.fall ?? null, null, 'never a fall');
  // Walking: a block in her way stops her on the ground; a jump takes her onto it and she walks across; off the edge she is lowered.
  const w = arena({ foeAt: 2, foes: 1 }); w.g.enemies[0].y = w.g.player.y; tap(w.g, w.clock, 300); w.g.enemies.length = 0; const blk = on(w.g.compass.blocks)[0];
  const x0 = w.g.player.x; run(w.g, w.clock, 900, null, { move: { x: 1, y: 0 } }); assert.ok(w.g.player.x + .76 <= blk.tx + M.block.inset + 1e-6 + .05, 'stopped at the block'); assert.ok(w.g.player.x > x0);
  assert.equal(w.g.compass.stand.on, false);
  frame(w.g, w.clock, 'jump', null, { move: { x: 1, y: 0 } }); run(w.g, w.clock, 500, null, { move: { x: 1, y: 0 } });
  assert.equal(w.g.compass.stand.on, true, 'the jump took her onto it'); const hp2 = w.g.player.hp;
  run(w.g, w.clock, 1500, null, { move: { x: 1, y: 0 } }); assert.equal(w.g.compass.stand.on, false, 'off its far edge'); assert.equal(w.g.player.hp, hp2);
});

test('the Great Spire: three levels, a lift she rides up, a pulse, at most three; when it sinks she is lowered safely', () => {
  const { g, clock } = arena({ foeAt: 1.2, foes: 1 }); const e = g.enemies[0]; e.y = g.player.y; e.x = g.player.x + .2;
  hold(g, clock, MEDIUM); assert.equal(g.player.attackVisual.compassMove, 'spire'); const s = on(g.compass.spires)[0]; assert.ok(s);
  run(g, clock, ms(M.spire.rise + 1.5)); assert.ok(near(s.h, M.spire.height), 'three blocks tall'); assert.ok(near(compassFooting(g), M.spire.height, .02), 'she rode it up');
  const before = e.maxHp - e.hp; run(g, clock, ms(M.spire.pulse.every * 2.1)); assert.ok(e.maxHp - e.hp > before, 'it pulses');
  const hp = g.player.hp; run(g, clock, ms(M.spire.life + M.spire.sink + 2)); assert.equal(on(g.compass.spires).length, 0); assert.equal(g.compass.stand.on, false); assert.equal(g.player.hp, hp); assert.equal(g.fall ?? null, null);
  const c = arena({ foeAt: 3, foes: 1 }), f = c.g.enemies[0]; for (let i = 0; i < 5; i++) { f.x = 12 + (i % 3) * 2; f.y = 7 + Math.floor(i / 3) * 5; hold(c.g, c.clock, MEDIUM); run(c.g, c.clock, 800); }
  assert.equal(on(c.g.compass.spires).length, M.spire.cap); assert.equal(c.g.compass.stats.spires, 5);
});

test('no block on walls, water, lava, the void, structures, objects or the edge; foes are shoved off, never trapped', () => {
  const { g, clock } = arena({ foeAt: 3, foes: 1 }); const W = 32, T = g.map.tiles;
  T[10 * W + 13].blocked = true; assert.equal(compassTileOk(g, 13, 10), false);
  for (const kind of ['water', 'lava', 'starVoid', 'deepSea']) { T[11 * W + 13] = { x: 13, y: 11, kind, blocked: false }; assert.equal(compassTileOk(g, 13, 11), false, kind); }
  T[12 * W + 13].structure = true; assert.equal(compassTileOk(g, 13, 12), false); assert.equal(compassTileOk(g, 0, 5), false); assert.equal(compassTileOk(g, 31, 5), false);
  g.map.objects.push({ x: 14, y: 14, kind: 'chest' }); assert.equal(compassTileOk(g, 14, 14), false); assert.equal(compassTileOk(g, 16, 16), true);
  // A foe on lava: the eruption strikes, but no block stands.
  T[10 * W + 13] = { x: 13, y: 10, kind: 'lava', blocked: false }; tap(g, clock); assert.equal(on(g.compass.blocks).length, 0); assert.ok(lost(g) > 0);
  // Every foe on the tile is shoved off it; an anchored foe (a boss) cannot be, so no block forms over it.
  const r = arena({ foeAt: 3, foes: 1 }), e = r.g.enemies[0]; tap(r.g, r.clock); const b = on(r.g.compass.blocks)[0];
  const over = (q: any) => q.x + .76 > b.tx + M.block.inset && q.x + .24 < b.tx + 1 - M.block.inset && q.y + .88 > b.ty + M.block.inset && q.y + .5 < b.ty + 1 - M.block.inset; assert.equal(over(e), false, 'shoved off');
  // A walker never steps into a block it is not already in; one already overlapping (as it rose) walks out freely.
  const walker: any = { x: b.tx - 1, y: b.ty - .6 };
  const { compassStepBlocked } = await_import; assert.equal(compassStepBlocked(walker, r.g.map, walker.x, walker.y, walker.x + .5, walker.y), true);
  assert.equal(compassStepBlocked(walker, r.g.map, b.tx, b.ty - .6, b.tx - .5, b.ty - .6), false, 'out of it');
  assert.equal(compassStepBlocked(walker, r.g.map, walker.x, walker.y, walker.x + .5, walker.y, true), false, 'fliers pass');
  const boss = arena({ foeAt: 3, foes: 1 }); boss.g.enemies[0].boss = true; tap(boss.g, boss.clock); assert.equal(on(boss.g.compass.blocks).length, 0); assert.ok(lost(boss.g) > 0);
});
import * as await_import from '../src/architects-compass.ts';

test('the ladder: small and medium work unarmed; the full band only armed, and it spends the charge', () => {
  assert.equal(compassBand(B.small * .5, 1, false), 'small'); assert.equal(compassBand((B.small + B.full) / 2, 1, false), 'medium');
  assert.equal(compassBand(B.full + .2, 1, false), 'medium', 'unarmed, the hold stays medium'); assert.equal(compassBand(B.full + .2, 1, true), 'full');
  const u = arena({ foeAt: 3, foes: 2 }); tap(u.g, u.clock); assert.equal(u.g.compass.armed, false);
  hold(u.g, u.clock, SMALL); assert.equal(u.g.player.attackVisual.compassMove, 'volley', 'small unarmed: the volley'); run(u.g, u.clock, 700);
  hold(u.g, u.clock, MEDIUM); assert.equal(u.g.player.attackVisual.compassMove, 'spire', 'medium unarmed'); run(u.g, u.clock, 900);
  hold(u.g, u.clock, FULL); assert.equal(u.g.player.attackVisual.compassMove, 'spire', 'unarmed, a full hold gives the medium release'); assert.equal(on(u.g.compass.worms).length, 0); run(u.g, u.clock, 900);
  for (let i = 0; i < 2; i++) tap(u.g, u.clock); assert.equal(u.g.compass.armed, true, 'three taps arm it');
  hold(u.g, u.clock, MEDIUM); assert.equal(u.g.compass.armed, true, 'a medium release keeps the charge'); run(u.g, u.clock, 900);
  hold(u.g, u.clock, FULL); assert.equal(u.g.player.attackVisual.compassMove, 'full'); assert.equal(on(u.g.compass.worms).length, 1); assert.equal(u.g.compass.armed, false, 'spent'); assert.equal(u.g.compass.presses, 0);
  // Held to the cap, it releases itself.
  const c = arena({ foeAt: 3 }); for (let i = 0; i < 3; i++) tap(c.g, c.clock); frame(c.g, c.clock, 'attack', 'attack'); run(c.g, c.clock, ms(G + B.max + .2), 'attack'); assert.equal(on(c.g.compass.worms).length, 1);
});

test('the Tile Volley takes the top of every standing block and pierces (each foe once a tile); the blocks stay', () => {
  const { g, clock } = arena({ foeAt: 3, foes: 1 }), e = g.enemies[0];
  for (const [x, y] of [[13, 6], [13, 14], [7, 10]]) { e.x = x; e.y = y; tap(g, clock); } assert.equal(on(g.compass.blocks).length, 3);
  e.x = 12; e.y = 10; const back = Object.assign(Object.create(Object.getPrototypeOf(e)), { ...e, id: 'behind', x: 15, y: 10 }); g.enemies.push(back); g.lockedTarget = () => e;
  hold(g, clock, SMALL); assert.equal(g.compass.stats.tiles, 3, 'one tile from each block'); assert.ok(on(g.compass.blocks).every((b: any) => !b.top), 'tops gone'); assert.equal(on(g.compass.blocks).length, 3, 'blocks stay');
  run(g, clock, 1500); assert.ok(g.compass.tiles.some((q: any) => q.hits.n >= 2), 'a tile pierces the target to the foe behind'); assert.ok(back.hp < back.maxHp);
  for (const q of g.compass.tiles) assert.ok(new Set(q.hits.ids.slice(0, q.hits.n)).size === q.hits.n, 'each foe once a tile');
  const none = arena({ foeAt: 3 }); hold(none.g, none.clock, SMALL); assert.equal(none.g.compass.stats.tiles, 0); assert.match(none.g.message, /No blocks/);
});

test('the Engine Worm: it heaves, thrashes, sweeps its beam, collapses and whips its cables out; at most two', () => {
  const { g, clock } = arena({ foeAt: 3, foes: 4 }); for (let i = 0; i < 3; i++) tap(g, clock);
  const hp0 = lost(g); hold(g, clock, FULL); assert.ok(lost(g) > hp0, 'the upheaval strikes'); const w = on(g.compass.worms)[0];
  run(g, clock, ms(M.worm.emerge + M.worm.thrash + M.worm.rear + M.worm.beam * .6)); assert.ok(g.compass.stats.beams > 0, 'the beam sweeps');
  run(g, clock, ms(M.worm.beam * .4 + M.worm.collapse + .1)); assert.equal(g.compass.stats.cables, M.worm.cables, 'its cables'); assert.ok(on(g.compass.cables).length > 0);
  assert.ok(on(g.compass.cables).every((q: any) => !q.root), 'no roots without Earth Mother'); run(g, clock, 2000); assert.equal(on(g.compass.worms).length, 0); assert.equal(on(g.compass.cables).length, 0); void w;
  const c = arena({ foeAt: 3 }); for (let n = 0; n < 3; n++) { for (let i = 0; i < 3; i++) tap(c.g, c.clock, 450); hold(c.g, c.clock, FULL); } assert.ok(on(c.g.compass.worms).length <= M.worm.cap);
});

test('awakened: every third tap sets the blocks\' top tiles spinning, grinding the foes near them', () => {
  const { g, clock } = arena({ foeAt: 3, foes: 1, awakened: true }); tap(g, clock); tap(g, clock);
  assert.ok(on(g.compass.blocks).every((b: any) => !(b.spin > 0)));
  tap(g, clock, 50); assert.ok(on(g.compass.blocks).some((b: any) => b.spin > 0), 'spinning'); const e = g.enemies[0], h = e.hp; run(g, clock, ms(M.awakened.tick * 3)); assert.ok(e.hp < h, 'it grinds');
  assert.match(awakenedText(g.save.equipment.primary), /Grinding Tiles/);
  const plain = arena({ foeAt: 3, foes: 1 }); for (let i = 0; i < 3; i++) tap(plain.g, plain.clock, 50); assert.ok(on(plain.g.compass.blocks).every((b: any) => !(b.spin > 0)), 'not awakened: no spin');
});

test('Earth Mother: the spire is a seed-raining tree, the spinning tiles fling rocks, the worm takes root and leaves briars', () => {
  const { g, clock } = arena({ foeAt: 3, foes: 2, awakened: true, passives: ['earth-mother'] }); assert.equal(g.compassEarthMother(), true);
  hold(g, clock, MEDIUM); const s = on(g.compass.spires)[0]; assert.equal(s.tree, true); run(g, clock, ms(M.spire.rise + 1.5)); assert.ok(g.compass.stats.seeds > 0, 'seeds fall');
  const t0 = g.enemies[0]; for (let i = 0; i < 3; i++) { t0.x = 12 + i * 2; t0.y = 6; tap(g, clock, i < 2 ? 500 : 50); } t0.x = 13; t0.y = 10; run(g, clock, ms(M.earthMother.rocks.every + .1)); assert.ok(g.compass.stats.rocks >= M.earthMother.rocks.count, 'rocks flung in a ring');
  hold(g, clock, FULL); const w = on(g.compass.worms)[0]; assert.equal(w.rooted, true);
  run(g, clock, ms(4.6)); assert.equal(g.compass.stats.cables, M.worm.cables + M.earthMother.roots.count, 'cables and roots together'); run(g, clock, 1200);
  assert.ok(g.compass.stats.briars > 0 && on(g.compass.briars).length > 0, 'briars where the roots end');
  const q = on(g.compass.briars)[0], foe = g.enemies[0]; foe.x = q.x - .5; foe.y = q.y - .45; foe.glyphSlow = null; const h = foe.hp; run(g, clock, ms(M.earthMother.briars.tick * 2.2));
  assert.ok(foe.hp < h, 'the briar hurts'); assert.ok(foe.glyphSlow && foe.glyphSlow.factor <= M.earthMother.briars.slow, 'and slows');
  // The Tile Volley is unchanged by it.
  assert.ok(/Nothing with any other weapon\.$/.test(TOOL_FORMS['earth-mother'].text)); assert.ok(TOOL_FORMS['earth-mother'].text.startsWith("With the Architect's Compass:"));
  assert.equal(RELIQUARY.pool[RELIQUARY.pool.length - 1], 'field:earth-mother');
});

test('nothing changes with any other weapon: Earth Mother is off, and the compass leaves no runtime', () => {
  const { g, s, clock } = arena({ foeAt: 3, passives: ['earth-mother'] }); s.equipment.primary = { ...greatbowItem(s, false), power: 10 };
  for (let i = 0; i < 6; i++) frame(g, clock, i % 2 ? null : 'attack', i % 2 ? null : 'attack'); run(g, clock, 600);
  assert.equal(g.compassEarthMother(), false); assert.equal(g.compass, undefined); assert.equal(SOLIDS.n === 0 || SOLIDS.map !== g.map, true);
  // Swapping away from the compass drops the armed charge; what stands stays until it sinks.
  const r = arena({ foeAt: 3 }); for (let i = 0; i < 3; i++) tap(r.g, r.clock); assert.equal(r.g.compass.armed, true); r.s.activeWeaponSlot = 'secondary'; run(r.g, r.clock, 100); assert.equal(r.g.compass.armed, false);
});

test('bounded: every move spammed with the cadence wiped each frame for 60 s; pools never grow, nothing goes NaN', () => {
  const { g, clock } = arena({ foeAt: 3, foes: 6, awakened: true, passives: ['earth-mother'], hp: 1e12 });
  const sizes = () => ['blocks', 'spires', 'tiles', 'worms', 'cables', 'seeds', 'rocks', 'briars', 'flashes'].map((n) => g.compass[n].length);
  let first: number[] | null = null, frames = 0, step = 0, held = 0; const end = clock.t + 60000, HOLDS = [1, 1, 1, 30, 50, 110, 1, 70]; // frames held: taps, a volley, a spire, a full, a tap, a spire
  while (clock.t < end) { if (g.compass) { g.compass.ready = 0; g.compass.releaseLatch = false; } g.player.attackReadyAt = 0;
    for (const [i, e] of g.enemies.entries()) { e.x = 11 + (frames * .013 + i * 1.7) % 8; e.y = 6 + (i * 1.3 + frames * .007) % 8; }
    const want = HOLDS[step % HOLDS.length], press = held === 0, down = held < want; frame(g, clock, press ? 'attack' : null, down ? 'attack' : null);
    if (++held > want) { held = 0; step++; } if (g.compass && !first) first = sizes(); frames++;
    if (frames % 300 === 0) { const L = liveCompass(g); assert.ok(L.blocks <= M.pools.blocks && L.spires <= M.pools.spires && L.worms <= M.pools.worms); } }
  assert.deepEqual(sizes(), first, 'the pools are the same arrays, never grown'); const L = liveCompass(g);
  for (const name of ['blocks', 'spires', 'tiles', 'worms', 'cables', 'seeds', 'rocks', 'briars']) for (const q of g.compass[name]) for (const [key, v] of Object.entries(q)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${name}.${key}`);
  assert.ok(Number.isFinite(g.player.x + g.player.y)); assert.ok(g.compass.stats.blocks > 10 && g.compass.stats.spires > 3 && g.compass.stats.worms > 3, JSON.stringify(g.compass.stats)); void L;
  const n = compassEffectPlan(g, false, 'full'); assert.ok(n <= COMPASS_EFFECT_SLOTS.length);
});

test('save, resume and pause: nothing the compass raised is saved; a reload, a new area or death clears it; a pause holds it', () => {
  const { g, clock } = arena({ foeAt: 3, foes: 1 }); for (let i = 0; i < 3; i++) tap(g, clock, 450); hold(g, clock, MEDIUM);
  const copy = g.exportSnapshot(clock.t); assert.doesNotMatch(JSON.stringify(copy), /"compass(Level)?"|architectsCompassRuntime/);
  assert.equal(copy.architectsCompass.v, 1); assert.equal(copy.architectsCompass.unlocked, false);
  const restored: any = new Game(migrateSave(structuredClone(copy)), clock.t); assert.equal(on(restored.compass?.blocks || []).length, 0, 'a reload starts clear');
  assert.equal(restored.compass?.armed ?? false, false, 'and the armed charge goes, as a weapon art\'s');
  // A pause: update time stops, so the blocks keep their life.
  const life = on(g.compass.blocks)[0].life; g.paused = true; g.pauseStarted = clock.t; for (let i = 0; i < 30; i++) { if (typeof g.updatePaused === 'function') g.updatePaused(clock.t); clock.t += 16; }
  assert.equal(on(g.compass.blocks)[0].life, life); g.paused = false;
  g.area = 'overworld'; frame(g, clock); assert.equal(on(g.compass.blocks).length + on(g.compass.spires).length, 0, 'a new area clears it');
  const d = arena({ foeAt: 3 }); tap(d.g, d.clock); d.g.player.hp = 0; frame(d.g, d.clock); assert.equal(on(d.g.compass.blocks).length, 0, 'death clears it');
  const fresh: any = freshSave(); assert.deepEqual(fresh.architectsCompass, { v: 1, unlocked: false, forged: 0, find: null });
  const newer: any = freshSave(); newer.architectsCompass = { v: 3, odd: 1 }; assert.deepEqual(migrateSave(structuredClone(newer)).architectsCompass, { v: 3, odd: 1 });
  const extra: any = freshSave(); extra.architectsCompass = { v: 1, unlocked: true, forged: 1, find: null, keep: 'me' }; assert.equal(migrateSave(structuredClone(extra)).architectsCompass.keep, 'me');
});

test('the find, the forge and relic drops: one cairn a world on new ground, deterministic; forged after; droppable once found', () => {
  const s: any = freshSave(); s.seed = 'COMPASS-FIND'; s.explored = {}; const a = chooseCompassFind(s), b = chooseCompassFind(structuredClone({ ...freshSave(), seed: 'COMPASS-FIND', explored: {} }));
  assert.deepEqual({ rx: a.rx, ry: a.ry, i: a.i }, { rx: b.rx, ry: b.ry, i: b.i }); const d = Math.max(Math.abs(a.rx), Math.abs(a.ry)); assert.ok(Math.abs(a.rx) + Math.abs(a.ry) >= COMPASS_FIND.ring.min && d <= COMPASS_FIND.ring.max);
  const map: any = { width: 32, objects: [], entry: { x: 16, y: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) };
  assert.equal(layCompassFind(structuredClone(map), structuredClone(s), a.rx, a.ry, false), null, 'ground already seen is never laid');
  const o = layCompassFind(map, s, a.rx, a.ry, true); assert.equal(o.kind, 'compassCairn');
  assert.equal(forgeCompass(s, () => true).ok, false, 'no forging before the find');
  const got: any[] = []; const r = openCompassCairn(s, o, (item: any) => { got.push(item); return true; }); assert.equal(r.ok, true); assert.equal(isArchitectsCompass(got[0]), true); assert.equal(s.architectsCompass.unlocked, true);
  assert.equal(openCompassCairn(s, o, () => true).first, false, 'once');
  s.materials = { cinderIron: COMPASS_RECIPE.cinderIron, lumenDust: COMPASS_RECIPE.lumenDust }; const f = forgeCompass(s, () => true); assert.equal(f.ok, true); assert.equal(s.materials.cinderIron, 0); assert.ok(isValidItem(f.item));
  // Relic drops: in the droppable list (appended), eligible only once found, made by its own maker.
  assert.equal(RELIC_DROP_FIELDS[RELIC_DROP_FIELDS.indexOf('architectsCompass') + 1], 'spiderSilkCloak'); /* relic armour's pieces appended after it (2026-12-24) */ assert.equal(typeof RELIC_DROP_MAKERS.architectsCompass, 'function');
  const locked: any = freshSave(); assert.ok(!relicDropPool(locked, RELIC_DROP_MAKERS).includes('architectsCompass')); assert.ok(relicDropPool(s, RELIC_DROP_MAKERS).includes('architectsCompass'));
  assert.equal(isArchitectsCompass(RELIC_DROP_MAKERS.architectsCompass(s)), true); assert.ok(isValidItem(compassItem(s, false)));
  // The spider: a peaks find it can lead to, its cairn registered as a relic source.
  assert.ok(REGION_CATALOGUE.peaks.includes('architectsCompass')); assert.equal(findRecord(s, 'architectsCompass'), s.architectsCompass.find, 'the spider reads its cairn');
});

test('lookup_rules knows the Architect\'s Compass and Earth Mother, from the tables', () => {
  const { s } = arena({ passives: ['earth-mother'] });
  const c: any = lookupRules(s, { name: "Architect's Compass" }), row = c.matches[0]; assert.equal(row.name, "Architect's Compass"); assert.equal(row.known, true);
  const e: any = lookupRules(s, { name: 'Earth Mother', against: 'Greatbow' }); assert.equal(e.matches[0].name, 'Earth Mother');
  const both: any = lookupRules(s, { name: 'Earth Mother', against: "Architect's Compass" }); assert.equal(both.pair[0].verdict, 'yes');
  const text = JSON.stringify([c, e]); assert.match(text, /Tile Volley/); assert.match(text, /Great Spire/); assert.match(text, /briar/); assert.match(text, /never fall damage/);
});

test('the poses: taps alternate backhands that end in the upward raise; the heave and the full sweep crouch', () => {
  for (const m of ['tap-a', 'tap-b']) { const end = compassPoseAt(m, .62); assert.ok(end.up > .8, `${m} resolves into the raise`); }
  assert.ok(compassPoseAt('tap-a', 0).up < 0 && compassPoseAt('tap-b', .28).up < 0, 'from low backhands'); assert.ok(compassPoseAt('tap-a', 0).side * compassPoseAt('tap-b', 0).side <= 0 || compassPoseAt('tap-b', 0).side > compassPoseAt('tap-a', 0).side, 'the loops run opposite ways');
  assert.ok(compassPoseAt('volley', .6).side > .8, 'the fling goes out'); assert.ok(compassPoseAt('spire', .2).crouch > .2 && compassPoseAt('spire', .2).two === 1);
  assert.ok(compassPoseAt('full', .2).crouch > compassPoseAt('spire', .2).crouch, 'the full release crouches deepest'); assert.ok(compassPoseAt('full', .9).up > .8, 'then sweeps up');
});
