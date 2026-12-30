// Foes in sight in standard dungeons (Tim, 2026-12-29): "monsters in dungeons seem to like the fog... I'm not seeing barely any
// monsters, because my dodge pops and Smite are killing them before I get to see them... in standard dungeons let monsters be
// visible all the time again. We don't have to change the archaeologies, the keeps, the Pentagons or anything."
// Before: a creature in a crossing was drawn only on a discovered chunk (dungeon-framework.ts), along a clear line within the
// light's reach (labyrinths.ts SIGHT_LINES, 2026-11-18), as a silhouette farther off and as nothing within 8 tiles behind a wall.
// Version 2 (Tim, 2026-12-30): "the monsters shouldn't be visible in the black fog, but once you clear the black fog... you should be
// able to see the monsters": on discovered ground every creature is in sight; in the black fog it and its shots stay hidden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import * as DF from '../src/dungeon-framework.ts';
import { render, shownInDungeon } from '../src/renderer.ts';
import { creatureInSight, creatureSightLevel, sightFrame, SIGHT_LINES } from '../src/labyrinths.ts';
import { closeViewCreatureSight } from '../src/close-view.ts';
import { drawRangedEffects } from '../src/combat-visuals.ts';

// Read through the module so that, run against the code before this change, each test fails on what it checks.
const foesAlwaysShown = (g: any) => DF.foesAlwaysShown?.(g) ?? false;
const FOE = (DF as any).DUNGEON_FOE_SIGHT || { version: 0 };
const W = 360, H = 640, BAR = '#9b4d50'; // a wounded foe's health bar (renderer.ts drawEnemyHealthBars), drawn only when it is seen
function logCtx() {
  const rects: string[] = [];
  const ctx: any = new Proxy({ canvas: { width: W, height: H }, globalAlpha: 1, fillStyle: '', measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}), fillRect() { rects.push(String(ctx.fillStyle)); } },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
  return { ctx, rects };
}
let T = 5000; const frame = (g: any, n = 1) => { let L: any; for (let i = 0; i < n; i++) { L = logCtx(); render(L.ctx, g, W, H, (T += 16)); } return L; };
function enter(id: string, seed = 'SIGHTF', rx = 3, ry = 2) {
  const s: any = freshSave(); s.seed = seed; s.session.activeDungeonId = id; s.session.dungeonReturn = { rx, ry, x: 16, y: 16 }; s.closeView = false;
  const g: any = new Game(s, 0); g.loadArea('dungeon', false); return g;
}
// A live foe of the floor (its own kind, wounded so it shows a bar when seen) moved onto open ground the fog still covers, a few
// tiles off (inside the screen) and out of the Wayfarer's line of sight or reach.
function fogFoe(g: any) {
  const m = g.map, w = m.width, h = Math.floor(m.tiles.length / w), p = g.player; let best: any = null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = m.tiles[y * w + x]; if (!t || t.blocked) continue;
    const d = Math.hypot(x - p.x, y - p.y); if (d < 3 || d > 9 || DF.dungeonPointDiscovered(m, { x, y })) continue; if (!best || d < best.d) best = { x, y, d }; }
  assert.ok(best, 'open ground under fog near her');
  const proto = g.enemies.find((e: any) => !e.dead) || { kind: 'skeleton' }; for (const e of g.enemies) e.dead = true;
  const e = { ...proto, id: 'fog-probe', x: best.x, y: best.y, dead: false, hidden: false, ambient: false, aggro: false, hp: 25, maxHp: 50, worldBeast: undefined, passingBeast: undefined, retreating: false, gloomVeil: false, aloft: false };
  g.enemies.push(e); return e;
}

// A live foe moved to open discovered ground out of her line of sight: past the light's reach, inside the screen.
function farFoe(g: any, e: any) {
  const m = g.map, w = m.width, h = Math.floor(m.tiles.length / w), p = g.player; let best: any = null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = m.tiles[y * w + x]; if (!t || t.blocked) continue;
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d < SIGHT_LINES.indoor.range + 1.5 || Math.abs(dx) > 5 || Math.abs(dy) > 9 || !DF.dungeonPointDiscovered(m, { x, y })) continue; if (!best || d < best.d) best = { x, y, d }; }
  assert.ok(best, 'discovered open ground past her sight, on screen');
  e.x = best.x; e.y = best.y; return e;
}

test('a standard dungeon: on discovered ground a foe out of her line of sight is shown with its health bar; in the black fog it stays hidden', () => {
  const g = enter('dungeon:SIGHTF:g1:3:2:room'); assert.equal(foesAlwaysShown(g), true, 'an ordinary crossing is a standard dungeon');
  assert.equal(FOE.version, 2); assert.ok(!('foeFogAlpha' in DF), 'no dimmed draw in the fog');
  // the black fog: hidden, as before 1531 (no silhouette either)
  const e = fogFoe(g); sightFrame();
  assert.equal(shownInDungeon(g, e), false, 'in the black fog: not shown'); assert.equal(creatureInSight(g, e), false); assert.equal(creatureSightLevel(g, e), 0, 'not even the silhouette');
  assert.equal(closeViewCreatureSight(g, e), 0, 'Close View asks the same rule'); assert.ok(!frame(g, 3).rects.includes(BAR), 'no health bar in the black fog');
  // the fog cleared: shown fully past the light's reach (the old rule: the silhouette, no bar)
  g.map._dungeonRevealMode = 'full'; const f = farFoe(g, e); sightFrame();
  assert.equal(shownInDungeon(g, f), true); assert.equal(creatureInSight(g, f), true, 'in sight, whatever the walls and reach');
  assert.equal(creatureSightLevel(g, f), 2); assert.equal(closeViewCreatureSight(g, f), 2);
  assert.ok(frame(g, 3).rects.includes(BAR), 'its health bar is drawn (it is seen)');
  // the hometown's crossing and a floor of a Starfield Deep Annex count too
  assert.equal(foesAlwaysShown({ area: 'dungeon', map: { id: 'dungeon:S:g1' } }), true);
  assert.equal(foesAlwaysShown({ area: 'dungeon', map: { id: 'dungeon:S:g1:4:5:dungeon-g1-4-5-1234:annex2' } }), true);
  assert.equal(foesAlwaysShown({ area: 'dungeon', map: { id: 'dungeon:S:g1:4:5:canopy' } }), true, 'the canopy\'s Starfield crossing');
});

test('every other place keeps its rule: labyrinths and keeps, great buildings, castles, Pentagons, deep dungeons, groves, the Deep', () => {
  const ids = ['labyrinth:S:1:1:keep:f2', 'labyrinth:S:1:1:hive:f1', 'building:S:1:1:keep:3:f1', 'compound:S:1:1:keep:w1:2:f1', 'castle:S:1:1:k:2:f1',
    'pentagon:S:2:2:v3:f1', 'pentagon:S:2:2:arena', 'pentagon:S:2:2:finale', 'tower:S:1:1:2:5:1', 'watchkeep:S:1:1:2', 'the-deep:S:1:1:f1', 'canyon:S:1:1',
    'dungeon:S:g1:4:5:deep-v1', 'dungeon:S:g1:4:5:deep-v2:threefold', 'belfry-grove:S~1:2:3:f1', 'beast-hotel:v1:1,2'];
  for (const id of ids) assert.equal(foesAlwaysShown({ area: 'dungeon', map: { id } }), false, id);
  assert.equal(foesAlwaysShown({ area: 'dungeon', map: { id: 'dungeon:S:g1:4:5:x', groveAscent: { version: 1 } } }), false, 'a Grove Ascent');
  assert.equal(foesAlwaysShown({ area: 'dungeon', map: { id: 'dungeon:S:g1:4:5:x', building: { pentagon: true } } }), false, 'any map with a building');
  assert.equal(foesAlwaysShown({ area: 'overworld', map: { id: 'dungeon:S:g1:4:5:x' } }), false, 'the overworld');
  // the old rule, behind a wall 3 tiles off in a keep, a Pentagon hall and a labyrinth: hidden (the ambush); in the open: in sight
  const N = 16, tiles = Array.from({ length: N * N }, (_, i) => ({ x: i % N, y: (i / N) | 0, kind: 'stone', blocked: false }));
  for (let y = 0; y < N; y++) Object.assign(tiles[y * N + 8], { blocked: true, kind: 'wall' });
  for (const id of ['building:S:1:1:keep:3:f1', 'pentagon:S:2:2:v3:f1', 'labyrinth:S:1:1:keep:f2', 'dungeon:S:g1:4:5:deep-v1']) {
    const g: any = { area: 'dungeon', save: freshSave(), map: { id, width: N, tiles, lightRadius: 0 }, player: { x: 6, y: 5 } };
    sightFrame(); assert.equal(creatureSightLevel(g, { x: 10, y: 5, hp: 10 }), 0, `${id}: near, behind the wall, hidden`);
    sightFrame(); assert.equal(creatureSightLevel(g, { x: 4, y: 5, hp: 10 }), 2, `${id}: in the open, in sight`);
  }
  // and the same floor as a standard crossing: shown
  const g: any = { area: 'dungeon', save: freshSave(), map: { id: 'dungeon:S:g1:4:5:x', width: N, tiles, lightRadius: 0 }, player: { x: 6, y: 5 } };
  sightFrame(); assert.equal(creatureSightLevel(g, { x: 10, y: 5, hp: 10 }), 2, 'a standard dungeon: behind the wall, shown');
  // the overworld keeps version 1 (distance only)
  const o: any = { area: 'overworld', save: freshSave(), map: { id: 'region', width: N, tiles }, player: { x: 1, y: 1 } };
  sightFrame(); assert.equal(creatureInSight(o, { x: 1 + SIGHT_LINES.outdoor.range + 1, y: 1, hp: 10 }), false, 'outdoors: past the reach, out of sight as before');
});

test('a labyrinth keep, played: a foe in its fog stays hidden as before', () => {
  for (const [id, rx, ry] of [['labyrinth:LB5:5:5:keep:f2', 5, 5]] as const) {
    const g = enter(id, 'LB5', rx, ry); g.labFogTick?.(); assert.equal(foesAlwaysShown(g), false, id);
    const W2 = g.map.width, open = g.map.tiles.findIndex((t: any, k: number) => !t.blocked && Math.hypot(k % W2 - g.player.x, ((k / W2) | 0) - g.player.y) > 12);
    if (open < 0) continue; const e = { id: 'p', kind: 'skeleton', x: open % W2, y: (open / W2) | 0, hp: 10, maxHp: 20 };
    sightFrame(); assert.equal(shownInDungeon(g, e) && creatureInSight(g, e), false, `${id}: out of sight, not drawn`);
  }
});

test('wiring: visibility only, bounded; combat, aggro and spawning untouched', () => {
  const R = readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8'), L = readFileSync(new URL('../src/labyrinths.ts', import.meta.url), 'utf8');
  const D = readFileSync(new URL('../src/dungeon-framework.ts', import.meta.url), 'utf8'), C = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  assert.match(R, /export const shownInDungeon=\(g,e\)=>discoveredInDungeon\(g,e\)&&/, 'the black fog gates every creature, as before 1531');
  assert.doesNotMatch(R, /foeFogAlpha/); assert.match(R, /alpha: [^\n]*phaseShielded\(e\) \? PHASE_SHIELD\.alpha : undefined/);
  assert.doesNotMatch(readFileSync(new URL('../src/combat-visuals.ts', import.meta.url), 'utf8'), /foesAlwaysShown|fogGroups/, 'shots keep the fog rule');
  assert.match(L, /if \(foesAlwaysShown\(g\)\) return dungeonPointDiscovered\(g\.map, e\);/, 'no line walked in a standard dungeon: discovered ground is in sight');
  assert.match(C, /sightExempt\(g, e\) \|\| foesAlwaysShown\(g\)\) return creatureSightLevel\(g, e\);/);
  assert.match(D, /const FOE_SIGHT_MEMO = \{ map: null, v: false \};/, 'one answer kept per floor: no allocation a frame');
  assert.ok(Object.isFrozen(FOE));
  const G = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8'); assert.doesNotMatch(G, /foesAlwaysShown|DUNGEON_FOE_SIGHT/, 'the game\'s rules never ask it');
});

// Shots follow the ground: over the black fog a foe's bolt is hidden (as before 1531); over discovered ground it is drawn as ever.
test('a standard dungeon: a foe\'s shot over the black fog is hidden; over discovered ground it is drawn', () => {
  const shots = (g: any) => { const fills: number[] = []; const ctx: any = new Proxy({ canvas: { width: W, height: H }, globalAlpha: 1, fillStyle: '', measureText: () => ({ width: 10 }),
    createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), fill() { fills.push(ctx.globalAlpha); } },
    { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
    drawRangedEffects(ctx, g, W, H); return fills; };
  const g = enter('dungeon:SIGHTF:g1:3:2:room'), e = fogFoe(g); g.effects = [];
  const bolt = { id: 'b', x: e.x, y: e.y, dx: 1, dy: 0, hostile: true, damageType: 'magic', age: .1 };
  g.projectiles = [bolt]; assert.equal(shots(g).length, 0, 'over the black fog: hidden');
  g.updateDungeonDiscovery?.(true); const k = g.map.tiles.findIndex((t: any, i: number) => !t.blocked && DF.dungeonPointDiscovered(g.map, { x: i % g.map.width, y: (i / g.map.width) | 0 })); assert.ok(k >= 0, 'charted ground');
  g.projectiles = [{ ...bolt, x: k % g.map.width, y: (k / g.map.width) | 0 }]; const r = shots(g); assert.ok(r.length > 0 && r.every((a) => a === 1 || a === .28), `over discovered ground: drawn at full strength (${r})`);
});
