// Exact resume of a Gloomgorge (Tim, 2026-12-28: "fix the gloomgorge reload"). Gloomwisps that pour together make a Gloomgorge
// at run time (Game.hauntTick), so no spawn lays it again; saved and reloaded, it must come back once, as it was, while the wisps
// it swallowed stay gone. On the overworld (a haunted keep) and in a Hollow Grove tier (belfry-grove.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { HAUNT } from '../src/haunts.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { groveFloorId } from '../src/belfry-grove.ts';

const reload = (g) => new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(1500)))), 0); // the real save in place (exportSnapshot), then a cold load
const live = (g, kind) => g.enemies.filter((e) => e.kind === kind && !e.dead && e.hp > 0);

// Pours five wisps of the area into a Gloomgorge on a laid wisp's own tile (forcing a split or two when fewer were laid), and wounds it.
function gorge(g) {
  for (let i = 0; live(g, 'gloomwisp').length < HAUNT.merge.count && i < 20; i++) { const w = live(g, 'gloomwisp').find((e) => !e.hauntChild && (e.splits || 0) < HAUNT.split.max); assert.ok(w, 'a wisp that can split'); w.aggro = true; w.splitIn = 0; g._hauntCheck = 1; g.hauntTick(.01, 500); }
  const ws = live(g, 'gloomwisp').slice(0, HAUNT.merge.count), at = ws[0]; assert.equal(ws.length, HAUNT.merge.count);
  for (const w of ws) { w.x = at.x; w.y = at.y; w.aggro = true; }
  g._hauntCheck = 0; g.hauntGorged = false; const G = g.hauntTick(.01, 1000); assert.equal(G?.kind, 'gloomgorge');
  G.hp = Math.round(G.maxHp * .6); return { G, eaten: ws.map((w) => w.id) };
}

function check(g, G, eaten) {
  const was = { id: G.id, hp: G.hp, maxHp: G.maxHp, x: G.x, y: G.y, damage: G.damage, aggro: G.aggro };
  const g2 = reload(g), gs = g2.enemies.filter((e) => e.kind === 'gloomgorge');
  assert.equal(gs.length, 1, 'the Gloomgorge after a reload, once'); const R = gs[0];
  assert.deepEqual({ id: R.id, hp: R.hp, maxHp: R.maxHp, x: R.x, y: R.y, damage: R.damage, aggro: R.aggro }, was, 'as it was: health, place, state');
  for (const id of eaten) assert.ok(!g2.enemies.some((e) => e.id === id && !e.dead && e.hp > 0), `${id}: swallowed, not back`);
  assert.equal(g2.hauntGorged, true, 'the visit counts as gorged');
  const g3 = reload(g2); assert.equal(live(g3, 'gloomgorge').length, 1, 'and again, not doubled');
  for (const id of eaten) assert.ok(!g3.enemies.some((e) => e.id === id && !e.dead && e.hp > 0));
  return g3;
}

function fightsAndDies(g) {
  const G = live(g, 'gloomgorge')[0], p = g.player, hp0 = G.hp; p.x = G.x + 1; p.y = G.y; p.hp = p.maxHp = 1e6; g.save.hp = g.save.maxHp = 1e6;
  const input = { state: { x: 0, y: 0 }, consume: () => false, held: () => false }; let acted = false;
  for (let i = 0; i < 300 && !acted; i++) { g.update(1 / 30, input, 2000 + i * 33); acted = !!G.pack?.attack || p.hp < 1e6 || (p.confusedUntil || 0) > 0; }
  assert.ok(acted, 'it still fights'); G.hp = 0; G.dead = true; g.defeatEnemy(G); assert.ok(G.rewarded, 'and dies, paid'); assert.ok(hp0 > 0);
  const g2 = reload(g); assert.equal(live(g2, 'gloomgorge').length, 0, 'the slain Gloomgorge stays slain');
}

test('a Gloomgorge poured on the overworld (a haunted keep) survives save, reload and exact resume; its wisps stay gone', () => {
  const s = freshSave(); s.seed = 'GORGE1'; const g = new Game(s, 0); g.rx = 72; g.ry = 144; g.loadArea('overworld', false);
  assert.ok(live(g, 'gloomwisp').length >= 3, 'a haunted keep');
  const { G, eaten } = gorge(g); const g3 = check(g, G, eaten); fightsAndDies(g3);
});

test('a Gloomgorge poured in a Hollow Grove tier survives save, reload and exact resume; its wisps stay gone', () => {
  const s = freshSave(); s.seed = 'TIM1'; const g = new Game(s, 0); g.rx = 3; g.ry = 4; g.loadArea('overworld', false);
  const c = g.save.worldBeasts.belfry.cycle; g.save.worldBeasts.belfry.active = { rx: 3, ry: 4, tries: 0 };
  const b = g.createEnemyFromSpawn({ id: `world-beast:belfry:${c}`, kind: 'belfry', x: 8, y: 9, boss: true, worldBeast: 'belfry', traits: [] }); g.enemies.push(b); b.hp = 0; b.dead = true; g.defeatEnemy(b);
  const gate = g.map.objects.find((o) => o.groveGate); g.player.x = gate.x; g.player.y = gate.y; assert.ok(g.interact('enter', gate.id).ok);
  assert.equal(g.areaId(), groveFloorId(g.save.belfryGroves.list[0].base, 1));
  const { G, eaten } = gorge(g); const g3 = check(g, G, eaten); assert.equal(g3.areaId(), g.areaId()); fightsAndDies(g3);
});

test('no saved Gloomgorge, none restored; a reload of an ungorged haunt lays its wisps as before', () => {
  const s = freshSave(); s.seed = 'GORGE1'; const g = new Game(s, 0); g.rx = 72; g.ry = 144; g.loadArea('overworld', false);
  const ids = live(g, 'gloomwisp').map((e) => [e.id, e.x, e.y]), g2 = reload(g);
  assert.equal(g2.enemies.filter((e) => e.kind === 'gloomgorge').length, 0); assert.equal(g2.hauntGorged, false);
  assert.deepEqual(live(g2, 'gloomwisp').map((e) => [e.id, e.x, e.y]), ids);
});
