// SEA_WEAPONS (pre-publish review of r1357): the open sea's own shoves (game.ts tickSeaHazards' `move`: a whirlpool's pull and
// fling, the storm's wind, a rogue wave's push, an iceberg's bounce) kept the hull on sailable water but did not keep it out of
// an iceberg, as sail and the Moon Phase's moves afloat do (bergAt). A shove into a berg's margin made sail take its
// carried-onto-ground branch next frame and haul the skiff to its dock (a Wayfarer who cannot swim then drowned). Now the
// shove stops at the berg's margin, and the berg's own push sees the hull clear.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { BOAT, aboard, ensureBoatState } from '../src/boats.ts';
import { bergAt, SEA_HAZARDS } from '../src/open-sea.ts';

const DT = 1 / 60;
const still = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function afloat() {
  const s: any = freshSave(); s.seed = 'SEA-SHOVE'; s.level = 30; s.closeView = false; s.capabilities = { ...(s.capabilities || {}), swim: false };
  s.boat = { owned: true, hull: BOAT.maxHull, aboard: false, home: { rx: 0, ry: 0, x: 5, y: 5 }, moored: { rx: 0, ry: 0, x: 5, y: 5 } }; ensureBoatState(s);
  const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); g.enemies = []; g.paused = false; s.session.paused = false;
  g.map.tiles = g.map.tiles.map((t: any) => ({ ...t, kind: t.x < 3 ? 'ash' : 'ocean', blocked: false, structure: null, buildingId: null, environment: null, elev: 0, slope: false }));
  g.map.objects = []; Object.assign(g.player, { x: 10, y: 16, hp: 1000 }); s.maxHp = 1000; s.boat.aboard = true; s.boat.moored = null; g.storm = null; g._stormCheck = 1e9;
  const clock = { t: 1000 }; const step = () => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, still, clock.t); clock.t += DT * 1000; };
  g.seaHazards = { whirlpools: [], wave: null, bergs: [], cold: true, clock: 0 }; for (let i = 0; i < 5; i++) step();
  assert.ok(aboard(s)); return { s, g, step };
}
// Two bergs side by side across the push (still, and the second one's cooldown never lets the hull bounce off it): the push or
// its bounce that clears the first lands the hull in the second's margin unless the shove itself refuses the berg.
const berg = (x: number, y: number, radius: number) => ({ x, y, radius, vx: 0, vy: 0, spin: 0, shape: 1, cooldown: 0 });

test('a rogue wave\'s push stops at an iceberg\'s margin: the skiff stays aboard, never hauled to its dock', () => {
  let n = 0; const bad: string[] = [];
  for (let d = 1.2; d < 4.4; d += .1) for (const r of [.9, 1.4, 1.8]) {
    const { s, g, step } = afloat(), p = g.player, px = p.x + .5, py = p.y + .7;
    g.seaHazards.bergs = [berg(px + d + r, py, r), berg(px + d + 3 * r + .2, py, r)];
    const along = px - 16; g.seaHazards.wave = { dx: 1, dy: 0, period: 30, phase: (along + .05 + 23) / SEA_HAZARDS.wave.speed, cycle: -1, hit: -1 }; g.seaHazards.clock = 0;
    for (let i = 0; i < 60; i++) { step(); if (i === 0) assert.ok(g.seaHazards.wave.hit >= 0, 'the wave struck'); if (!aboard(s)) break; if (bergAt(g.seaHazards, p.x, p.y)) { bad.push(`berg ${d.toFixed(1)} ahead (r ${r}): frame ${i} the hull sits in a berg`); } }
    n++; if (!aboard(s)) bad.push(`berg ${d.toFixed(1)} ahead (r ${r}): hauled off (${g.message})`);
  }
  assert.ok(n > 60); assert.deepEqual(bad, [], `every shove stops short of the berg (${bad.filter((b) => b.includes('hauled')).length} of ${n} hauled off)`);
});

test('a whirlpool\'s fling stops at an iceberg\'s margin; the skiff stays aboard', () => {
  let n = 0; const bad: string[] = [];
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
    const { s, g, step } = afloat(), p = g.player; Object.assign(p, { x: 16, y: 16 }); const px = p.x + .5, py = p.y + .7;
    // In the eye: the fling throws the skiff 2.6 tiles out along a = (where it is from the eye) + 1.2 (dir 1).
    const vx = px - Math.cos(a) * .3, vy = py - Math.sin(a) * .3, out = a + 1.2;
    g.seaHazards.whirlpools = [{ x: vx, y: vy, radius: 3.5, dir: 1, eyeClock: 0 }];
    g.seaHazards.bergs = [berg(px + Math.cos(out) * 3.2, py + Math.sin(out) * 3.2, 1.2)];
    for (let i = 0; i < 30; i++) { step(); if (!aboard(s)) break; if (bergAt(g.seaHazards, p.x, p.y)) { bad.push(`fling at ${a.toFixed(2)}: frame ${i} the hull sits in a berg`); } }
    n++; if (!aboard(s)) bad.push(`fling at ${a.toFixed(2)}: hauled off (${g.message})`);
  }
  assert.ok(n >= 24); assert.deepEqual(bad, [], `no fling lands in a berg (${bad.filter((b) => b.includes('hauled')).length} of ${n} hauled off)`);
});

test('open water is unchanged: a wave with no berg near still carries the skiff its full push', () => {
  const { s, g, step } = afloat(), p = g.player, x0 = p.x, along = p.x + .5 - 16;
  g.seaHazards.wave = { dx: 1, dy: 0, period: 30, phase: (along + .05 + 23) / SEA_HAZARDS.wave.speed, cycle: -1, hit: -1 };
  step(); assert.ok(Math.abs(p.x - x0 - SEA_HAZARDS.wave.push) < 1e-6, `pushed ${p.x - x0}`); assert.ok(aboard(s));
});
