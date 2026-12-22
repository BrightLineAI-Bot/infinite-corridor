// Pre-publish review of release 1365 (falls everywhere), two blockers. (1) A mount moves about 4.4 tiles a second and a one-level fall
// lasts 0.38 s, so riding down stepped one-level terraces stayed in one fall over the whole staircase and was charged it on landing
// (24/100 and a thrown rider on natural ground, where the old rule and walking cost nothing); a mount's leap from the top of a four-step
// slope killed. game.ts FALL_MODES.terrace: a fall, or a jump holding one, that leaves a terrace below where it began with the body
// within FALL.stepDown of it has touched it, and goes on from there. (2) The robot's booster catch in a fall could be tapped without
// end (each press reset the fall and held 140 ms, charging no fuel): FALL_MODES.boostFuel and one catch an airtime (`fall.boosted`).
// Every test here fails before the fix.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import * as GAME from '../src/game.ts';
import { fallDamage } from '../src/landscape.ts';
import { ensureMech } from '../src/vehicle-gates.ts';
import { stableMount } from '../src/beast-mounts.ts';

const { Game } = GAME as any, FALL_MODES: any = (GAME as any).FALL_MODES || {};
const W = 32, ROW = 27, HZ = 60;
const inp = (x: number, y = 0, jump = false, hold = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: (k: string) => k === 'jump' && hold }; };
const deaths = (g: any) => g.save.worldFlags.deaths || 0;
function rider(mode: 'mount' | 'foot' | 'robot', beast = 'briarStag') {
  const s: any = freshSave(); s.seed = 'ROOF'; s.maxHp = 100; Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  if (mode === 'robot') { s.mech = { built: true, active: true, fuel: 3, cooldown: 0, plate: 3 }; ensureMech(s); }
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = [];
  if (mode === 'mount') { stableMount(g.save, beast); g.summonMount(); assert.ok(g.mountRide(), 'mounted'); }
  g.update(1 / HZ, inp(0), 4000); g.enemies = []; g.player.hp = g.player.maxHp = g.save.maxHp; return g;
}
const open = (g: any, x: number, y: number, elev: number) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined, skyPlatform: undefined, canopy: undefined });
// Ground by column: `at(x)`; the Wayfarer at x0 on row ROW.
function lay(g: any, at: (x: number) => number, x0 = 3.6) { for (let y = ROW - 2; y <= ROW + 1; y++) for (let x = 1; x <= 28; x++) open(g, x, y, at(x)); g.player.x = x0; g.player.y = ROW - .25; g.player.hp = g.save.maxHp; }
const stairs = (top: number) => (x: number) => x <= 4 ? top : Math.max(0, top - (x - 4)); // one level a tile down from x 5
function ride(g: any, frames: number, jumpAt = -1, x = 1) {
  let t = 5000; const hp0 = g.player.hp, d0 = deaths(g); let low = hp0, air = 0;
  for (let i = 0; i < frames; i++) { t += 1000 / HZ; g.update(1 / HZ, inp(x, 0, i === jumpAt), t); g.enemies = []; low = Math.min(low, g.player.hp); if (g.fall) air++; if (deaths(g) > d0) break; }
  return { lost: hp0 - low, dead: deaths(g) > d0, air, mounted: !!g.mountRide?.(), x: g.player.x };
}

test('mounted, riding down a four-step one-tile staircase costs nothing and keeps the rider in the saddle, as on foot', () => {
  for (const beast of ['briarStag', 'triceratops']) for (const top of [4, 6]) {
    const g = rider('mount', beast); lay(g, stairs(top)); const r = ride(g, HZ * 3);
    assert.equal(r.dead, false, `${beast} from ${top}`); assert.equal(r.lost, 0, `${beast}: down ${top} one-level steps costs nothing (lost ${r.lost})`); assert.ok(r.mounted, 'still riding');
    assert.ok(g.player.x > 4 + top, 'at the bottom');
  }
  const f = rider('foot'); lay(f, stairs(4)); const r = ride(f, HZ * 4); assert.equal(r.lost, 0, 'on foot the same');
});

test('mounted, a leap down a four-step slope lands step by step and never kills', () => {
  for (const beast of ['briarStag', 'triceratops']) { const g = rider('mount', beast); lay(g, stairs(4)); const r = ride(g, HZ * 3, 2);
    assert.equal(r.dead, false, `${beast}: alive`); assert.ok(r.lost <= fallDamage(2, g.save.maxHp), `${beast}: a leap down the stairs is no long fall (${r.lost})`); }
});

test('mounted, a real cliff still falls and hurts by the table: three levels 40%, six levels death', () => {
  const g = rider('mount'); lay(g, (x) => x <= 4 ? 3 : 0); const r = ride(g, HZ * 3);
  assert.equal(r.lost, fallDamage(3, g.save.maxHp)); assert.equal(r.dead, false); // delta review of 1366: riders keep the old rule (no airtime), the same damage
  const k = rider('mount'); lay(k, (x) => x <= 4 ? 6 : 0); assert.equal(ride(k, HZ * 3).dead, true, 'six levels kill');
  const j = rider('mount'); lay(j, (x) => x <= 4 ? 3 : 0); assert.equal(ride(j, HZ * 3, 2).lost, fallDamage(3, j.save.maxHp), 'a leap off it the same');
});

test('the robot\'s booster catches a fall once an airtime and costs fuel: taps cannot hover, and a six-level fall tapped through still lands hurt', () => {
  assert.ok(FALL_MODES.boostFuel > 0, 'the catch has a fuel cost (data)');
  for (const rate of [3, 5]) { // taps a second
    const g = rider('robot'); lay(g, (x) => x <= 4 ? 6 : 0); let t = 5000; const d0 = deaths(g), hp0 = g.player.hp, fuel0 = g.save.mech.fuel; let air = 0, catches = 0, landed = false, low = hp0, burned = 0;
    for (let i = 0; i < HZ * 30; i++) { t += 1000 / HZ; const tap = !!g.fall && i % Math.round(HZ / rate) === 0; const f0 = g.save.mech.fuel; g.update(1 / HZ, inp(i < 40 ? 1 : 0, 0, tap, tap), t); g.enemies = []; low = Math.min(low, g.player.hp);
      if (g.message === FALL_MODES.boosted && tap && !catches) { catches++; burned = f0 - g.save.mech.fuel; } else if (g.message === FALL_MODES.boosted && tap && g.save.mech.fuel <= f0 - FALL_MODES.boostFuel + 1e-9) catches++; if (g.fall || t < g.jumpUntil) air++; else if (air) { landed = true; break; } if (deaths(g) > d0) { landed = true; break; } }
    assert.ok(landed, `${rate}/s: it comes down`); assert.ok(air < HZ * 2, `${rate}/s: no hover (${(air / HZ).toFixed(2)} s in the air)`); assert.equal(catches, 1, 'one catch');
    assert.ok(burned >= FALL_MODES.boostFuel - 1e-9, `the catch burned its fuel (${burned})`); assert.ok(fuel0 > 0);
    assert.ok(deaths(g) > d0 || low < hp0, `${rate}/s: it lands hurt (lost ${hp0 - low})`);
  }
  // with too little fuel there is no catch
  const k = rider('robot'); lay(k, (x) => x <= 4 ? 6 : 0); let t = 5000, caught = false, set = false;
  for (let i = 0; i < HZ * 3 && !caught; i++) { t += 1000 / HZ; const tap = !!k.fall; if (tap && !set) { k.save.mech.fuel = FALL_MODES.boostFuel / 2; set = true; } /* in the air, too little fuel left */ k.update(1 / HZ, inp(i < 40 ? 1 : 0, 0, tap, tap), t); k.enemies = []; caught = k.message === FALL_MODES.boosted; }
  assert.equal(caught, false, 'not enough fuel: no catch');
});

test('the catch is saved with the fall: a reload mid-fall cannot catch twice', () => {
  const g = rider('robot'); lay(g, (x) => x <= 4 ? 6 : 0); let t = 5000;
  for (let i = 0; i < HZ * 2 && !(g.fall && g.fall.z < 5); i++) { t += 1000 / HZ; g.update(1 / HZ, inp(1), t); }
  t += 1000 / HZ; g.update(1 / HZ, inp(0, 0, true, false), t); assert.equal(g.message, FALL_MODES.boosted);
  for (let i = 0; i < 20; i++) { t += 1000 / HZ; g.update(1 / HZ, inp(0), t); } assert.ok(g.fall, 'falling again after the catch');
  const snap = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(t)))); assert.equal(snap.session.playerRuntime.fall.boosted, true, 'saved (additive)');
  const back: any = new Game(snap, t); back.enemies = []; lay(back, (x) => x <= 4 ? 6 : 0, back.player.x); back.player.y = g.player.y; back.player.hp = g.player.hp;
  assert.equal(back.fall.boosted, true); t += 1000 / HZ; back.update(1 / HZ, inp(0, 0, true, true), t); assert.notEqual(back.message, FALL_MODES.boosted, 'no second catch after reload');
});
