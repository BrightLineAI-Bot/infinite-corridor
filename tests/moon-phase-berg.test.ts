// Release 1357 (pre-publish review of r1356): a charged Moon Phase dash afloat must stop at an iceberg, as sailing does,
// not carry the skiff into it (sail then hauled the skiff to its dock and a Wayfarer who can't swim drowned).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { BOAT, aboard, ensureBoatState } from '../src/boats.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { MOONBEAM_GIFT } from '../src/items.ts';
const DT = 1 / 60;
const input = (press, held, mx = 0, my = 0) => { let used = false; return { state: { x: mx, y: my }, consume: (k) => k === press && !used && (used = true), held: (k) => k === held }; };
function run(ms, swim, bergDx, weapon = true) {
  const s: any = freshSave(); s.seed = 'MOON-BERG'; s.level = 30; s.closeView = false;
  s.capabilities = { ...(s.capabilities || {}), swim };
  s.boat = { owned: true, hull: BOAT.maxHull, aboard: false, home: { rx: 0, ry: 0, x: 5, y: 5 }, moored: { rx: 0, ry: 0, x: 5, y: 5 } }; ensureBoatState(s);
  const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); g.enemies = []; g.paused = false; s.session.paused = false;
  g.map.tiles = g.map.tiles.map((t: any) => ({ ...t, kind: t.x < 6 ? 'ash' : 'ocean', blocked: false, structure: null, buildingId: null, environment: null, elev: 0, slope: false }));
  g.map.objects = []; Object.assign(g.player, { x: 14, y: 16, hp: 1000 }); s.maxHp = 1000;
  s.boat.aboard = true; s.boat.moored = null;
  const clock = { t: 1000 }; const step = (press = null, held = null, mx = 0, my = 0) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, input(press, held, mx, my), clock.t); clock.t += DT * 1000; };
  for (let i = 0; i < 30; i++) step();
  assert.ok(aboard(s));
  if (weapon) { s.equipment.primary = { ...moonbeamItem(s), id: MOONBEAM_GIFT.id, power: 60 }; s.activeWeaponSlot = 'primary'; } g.player.attackReadyAt = 0; s.lastAim = { x: 1, y: 0 };
  g.seaHazards = { whirlpools: [], wave: null, bergs: [{ x: g.player.x + .5 + bergDx, y: g.player.y + .7, radius: 1.5, vx: 0, vy: 0, spin: 0, shape: 1, cooldown: 0 }], cold: true, clock: 0 };
  const x0 = g.player.x; const log = [];
  step('attack', 'attack'); for (let t = 0; t < ms; t += DT * 1000) step(null, 'attack');
  let mode = null;
  for (let i = 0; i < 120; i++) { step(); mode ||= g.moonbeam?.action?.mode || null; if (!aboard(s) && !log.length) log.push(`frame ${i}: off the boat; msg=${g.message}; hp=${g.player.hp}; swimming=${g.swimming}`); }
  return { mode, moved: g.player.x - x0, aboard: aboard(s), hp: g.player.hp, msg: g.message, moored: s.boat.moored, log, bergs: g.seaHazards?.bergs?.length };
}
test('a charged Moon Phase dash afloat stops at an iceberg: the skiff stays aboard and unhurt', () => {
  let n = 0; const bad = [];
  for (const ms of [400, 900]) for (let d = 1.9; d < 4.6; d += .08) { const r = run(ms, false, d); n++; if (!r.aboard || r.hp < 1000) bad.push(`${ms} ms, berg ${d.toFixed(2)} ahead: ${r.log.join(' | ') || r.msg}`); }
  assert.ok(n > 60); assert.deepEqual(bad, [], 'every dash stops short of the berg');
});
