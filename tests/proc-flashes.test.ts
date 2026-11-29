// The proc flashes (Tim, 2026-11-30): no Severed meter; a distinctly RED eruption flares round a foe the moment it becomes Severed,
// and a BLUE splash rings out round a foe the moment it becomes Encumbered. Once a proc, from a fixed pool, never saved; reduced
// motion draws a brief tint instead. hit-cast-passives.ts PROC_FLASH / drawProcFlashes; combat-visuals.ts draws them in both views.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { PROC_FLASH, procFlashes, drawProcFlashes, severBuild, severThreshold, pullBuild, encumberThreshold, tickHitCastPassives } from '../src/hit-cast-passives.ts';
import { drawRangedEffects } from '../src/combat-visuals.ts';

function arena(n = 1) {
  const s: any = freshSave(); s.seed = 'PROC-FLASH'; s.level = 20; s.equipment.primary = { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, tier: 'rare', affixes: [] };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 30, height: 30, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 900 }, (_, i) => ({ x: i % 30, y: Math.floor(i / 30), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 });
  g.enemies = Array.from({ length: n }, (_, i) => Object.assign(createCombatant('ashling', 12 + i, 10), { id: `f${i}`, hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return g;
}
const live = (g: any, kind?: string) => (procFlashes(g) || []).filter((f: any) => f.life > 0 && (!kind || f.kind === kind));
function recorder() { const log: any = { fill: [] as string[], stroke: [] as string[], arcs: 0, lines: 0 }; let fs = '', ss = '';
  const ctx = new Proxy({}, { get: (o: any, k: any) => k in o ? o[k] : k === 'fill' ? () => log.fill.push(fs) : k === 'stroke' ? () => log.stroke.push(ss) : k === 'arc' ? () => log.arcs++ : k === 'lineTo' ? () => log.lines++ : () => {},
    set: (o: any, k: any, v: any) => { if (k === 'fillStyle') fs = v; if (k === 'strokeStyle') ss = v; o[k] = v; return true; } });
  return { ctx, log }; }

test('the table: two kinds, red and blue, short, a fixed pool', () => {
  assert.ok(PROC_FLASH.pool >= 4 && PROC_FLASH.pool <= 16);
  for (const k of ['severed', 'encumbered'] as const) assert.ok(PROC_FLASH[k].life > .2 && PROC_FLASH[k].life <= .8, k);
  const red = (c: string) => { const n = parseInt(c.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const [r1, g1, b1] = red(PROC_FLASH.severed.core), [r2, g2, b2] = red(PROC_FLASH.encumbered.ring);
  assert.ok(r1 > 200 && g1 < 80 && b1 < 80, 'Severed is red'); assert.ok(b2 > 200 && r2 < 100, 'Encumbered is blue');
});

test('once a proc: Severed flares red as its meter fills, Encumbered splashes blue as it procs; nothing on the build-up', () => {
  const g = arena(), e = g.enemies[0];
  severBuild(g, e, severThreshold(e, null, 0) * .5, null, 1); assert.equal(live(g).length, 0, 'building: no flash (and no meter)');
  severBuild(g, e, severThreshold(e, null, 0), null, 1); assert.equal(live(g, 'severed').length, 1, 'the proc: one red flash');
  severBuild(g, e, 1e9, null, 1); assert.equal(live(g, 'severed').length, 1, 'busy: no second');
  pullBuild(g, e, encumberThreshold(e, null, 0) * .5, 1000); assert.equal(live(g, 'encumbered').length, 0);
  pullBuild(g, e, encumberThreshold(e, null, 0), 1000); assert.equal(live(g, 'encumbered').length, 1, 'the proc: one blue splash');
  pullBuild(g, e, 1e9, 1000); assert.equal(live(g, 'encumbered').length, 1, 'while Encumbered: no second');
});

test('a real Cleaver swing that fills Severed makes exactly one red flash; they fade in their own time and follow the foe', () => {
  const g = arena(); let t = 1000, procs = 0; const p0 = g.severedProc.bind(g); g.severedProc = (...a: any[]) => { procs++; return p0(...a); };
  const input = (p: boolean) => { let used = false; return { state: { x: 0, y: 0 }, consume: (k: string) => p && k === 'attack' && !used && (used = true), held: () => false }; };
  g.enemies[0].x = 11.2; g.enemies[0].maxHp = 3000; g.enemies[0].hp = 3000;
  for (let i = 0; i < 2000 && procs === 0; i++) { g.update(.02, input(i % 30 === 0), t); t += 20; g.enemies[0].hp = 3000; }
  assert.equal(procs, 1); assert.equal(live(g, 'severed').length, 1);
  const f = live(g)[0]; g.enemies[0].x += 2; const { ctx } = recorder(); drawProcFlashes(ctx, g, (q: any) => [q.x * 32, q.y * 32], 32); assert.ok(Math.abs(f.x - (g.enemies[0].x + .5)) < 1e-9, 'it follows its foe');
  for (let i = 0; i < 40; i++) tickHitCastPassives(g, .02, t + i * 20); assert.equal(live(g).length, 0, 'gone after its life'); assert.equal(f.foe, null, 'and lets go of the foe');
});

test('bounded: procs on many foes at once never grow the pool; the oldest gives way', () => {
  const g = arena(12);
  for (let round = 0; round < 5; round++) for (const e of g.enemies) { pullBuild(g, e, 1e9, 1000); severBuild(g, e, 1e9, null, 1); for (let i = 0; i < 30; i++) tickHitCastPassives(g, .02, 1000); }
  assert.equal(procFlashes(g).length, PROC_FLASH.pool); assert.ok(live(g).length <= PROC_FLASH.pool);
});

test('never saved: a reload has no flashes; nothing of them is in the save', () => {
  const g = arena(), e = g.enemies[0]; severBuild(g, e, 1e9, null, 1); pullBuild(g, e, 1e9, 1000); assert.equal(live(g).length, 2);
  const json = JSON.stringify(g.exportSnapshot ? g.exportSnapshot(1000) : g.save); assert.doesNotMatch(json, /"flashes"|"kind":"(severed|encumbered)"/);
  const back: any = new Game(JSON.parse(JSON.stringify(g.save)), 1000); assert.equal(procFlashes(back), null);
});

test('drawn: Severed red with shards, Encumbered blue with a ring and droplets; reduced motion: only a tint disc', () => {
  const draw = (kind: 'severed' | 'encumbered', reduce: boolean) => { const g = arena(), e = g.enemies[0]; if (kind === 'severed') severBuild(g, e, 1e9, null, 1); else pullBuild(g, e, 1e9, 1000);
    tickHitCastPassives(g, .1, 1100); g.presentation = { ...(g.presentation || {}), reduceMotion: reduce }; const r = recorder(); drawProcFlashes(r.ctx, g, (q: any) => [q.x * 32, q.y * 32], 32); return r.log; };
  const sv = draw('severed', false), en = draw('encumbered', false), svR = draw('severed', true), enR = draw('encumbered', true);
  assert.ok(sv.lines >= PROC_FLASH.severed.shards && sv.fill.includes(PROC_FLASH.severed.core) && sv.stroke.includes(PROC_FLASH.severed.edge), 'red shards');
  assert.ok(en.stroke.includes(PROC_FLASH.encumbered.light) && en.fill.includes(PROC_FLASH.encumbered.light) && en.arcs >= PROC_FLASH.encumbered.drops, 'a blue ring and droplets');
  for (const [r, k] of [[svR, 'severed'], [enR, 'encumbered']] as const) { assert.equal(r.lines, 0, `${k}: no shards`); assert.equal(r.stroke.length, 0, `${k}: no rings`); assert.deepEqual(r.fill, [PROC_FLASH[k].tint], `${k}: one tint`); }
});

test("both views: the combat layer (Standard View, and Close View's floor through it) draws them", () => {
  const g = arena(), e = g.enemies[0]; severBuild(g, e, 1e9, null, 1); const { ctx, log } = recorder();
  try { drawRangedEffects(ctx, g, 800, 600); } catch { /* the rest of the layer may want a browser canvas; the flash is drawn first enough */ }
  assert.ok(log.fill.includes(PROC_FLASH.severed.core) || log.stroke.includes(PROC_FLASH.severed.edge), 'drawn by the shared combat layer');
});
