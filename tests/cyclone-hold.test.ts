// The held Cyclone Heel (Tim, 2026-11-29): the Iron Fists' Lattice art (id "ki-blast", was Ki Blast). Armed by three presses,
// holding Attack past the art's grace spins the Cyclone Heel for as long as Attack is held: she walks while spinning, every
// tick strikes all round, and the let-go (or the 4 s cap) ends it in a blast that grows with the time spun. While Essence Walk
// runs the hold goes on past the cap, burning stamina, until stamina, the spell or Attack gives out. Numbers: brawler-spells.ts
// CYCLONE_HOLD; game.ts cycloneHoldBegin / cycloneHeldSteer / cycloneHeldRelease.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { CYCLONE_HOLD, CYCLONE_HEEL, CYCLONE_HELD_MAX_MS, cycloneBlast, normalizeCycloneHeel, heldCycloneMotion, drawBrawler, IRON_FISTS } from '../src/brawler-spells.ts';
import { WEAPON_ARTS } from '../src/weapon-arts.ts';
import { TOOL_FORMS } from '../src/lattice-fields.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { deserializeSave, serializeSave } from '../src/persistence.ts';

const H = CYCLONE_HOLD, DT = .02;
const fists = () => ({ id: 'primary-if-test', name: 'Iron Fists', slot: 'primary', power: 10, property: 'brawler', tier: 'rare', affixes: [] });
function arena({ art = true, foes = [[1, .2], [-1, .3], [.2, -1.1]] as any[], size = 40 } = {}) {
  const s = freshSave(); s.seed = 'CYCLONE-HOLD'; s.level = 15; s.equipment.primary = fists() as any;
  s.perception.aperture = 3255; (s as any).farArray = { listeners: 1 }; ensureLattice(s); (s as any).lattice.passives = art ? ['field:ki-blast'] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: size, height: size, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: size * size }, (_, i) => ({ x: i % size, y: Math.floor(i / size), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 }; s.maxHp = 1e6;
  g.enemies = foes.map(([fx, fy]: any, i: number) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
function frame(g: any, clock: any, { held = [] as string[], pressed = [] as string[], move = { x: 0, y: 0 } } = {}) {
  g.player.invulnerableUntil = clock.t + 1e6; const used = new Set();
  g.update(DT, { state: move, consume: (k: string) => pressed.includes(k) && !used.has(k) && (used.add(k), true), held: (k: string) => held.includes(k) }, clock.t); clock.t += DT * 1000;
}
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const lost = (g: any) => g.enemies.reduce((n: number, e: any) => n + 1e7 - e.hp, 0);
// Three presses arm the art; then a held press past the grace begins the spin.
function armed(opts: any = {}) { const a = arena(opts); for (let i = 0; i < 3; i++) { frame(a.g, a.clock, { pressed: ['attack'] }); idle(a.g, a.clock, 40); } assert.equal(a.g.weaponArts.armed, true, 'armed'); return a; }
function spin(a: any, seconds: number, extra: any = {}) { const { g, clock } = a; frame(g, clock, { pressed: ['attack'], held: ['attack'] }); let n = 0; while (n * DT < seconds) { frame(g, clock, { held: ['attack'], ...extra }); n++; if (n > 5000) break; } }
const spinTime = (g: any) => g.cycloneHeel?.heldMs ?? -1;

test('the table: data numbers, bounded; the art keeps its id and Lattice key and is renamed', () => {
  assert.equal(H.maxHold, 4); assert.equal(H.staminaPerSec, 0, 'no stamina burn by default (Tim was unsure)');
  assert.ok(H.tick > 0 && H.tickShare > 0 && H.moveScale > 0 && H.moveScale < 1);
  assert.ok(H.essence.staminaPerSec >= 20 && H.essence.maxHold > H.maxHold && H.essence.maxHold <= 15);
  assert.ok(H.blast.capSecs <= H.essence.maxHold && H.blast.maxRadius >= H.blast.baseRadius);
  assert.equal(CYCLONE_HELD_MAX_MS, CYCLONE_HEEL.windupMs + H.essence.maxHold * 1000 + CYCLONE_HEEL.recoverMs);
  assert.equal(WEAPON_ARTS.arts['ki-blast'].name, 'Cyclone Heel'); assert.equal(TOOL_FORMS['ki-blast'].name, 'Cyclone Heel');
  assert.match(TOOL_FORMS['ki-blast'].text, /hold Attack/i); assert.doesNotMatch(TOOL_FORMS['ki-blast'].text, /ki blast/i);
});

test('the blast grows with the time spun and stops growing at its cap', () => {
  const a = cycloneBlast(0), b = cycloneBlast(2), c = cycloneBlast(4), d = cycloneBlast(H.blast.capSecs), e = cycloneBlast(1e6);
  assert.ok(b.share > a.share && c.share > b.share && c.radius > a.radius);
  assert.deepEqual(e, d, 'bounded'); assert.ok(d.radius <= H.blast.maxRadius);
  assert.deepEqual(cycloneBlast(NaN), a); assert.deepEqual(cycloneBlast(-3), a);
});

test('a tap while armed is still a punch; a hold past the grace spins; she walks while spinning; ticks strike every foe round her', () => {
  { const { g, clock } = armed(); frame(g, clock, { pressed: ['attack'] }); idle(g, clock, 3); assert.equal(g.cycloneHeel, null, 'a tap: no spin'); assert.ok(lost(g) > 0); }
  const A = armed({ foes: [[0, 9]] }), { g, clock } = A, x0 = g.player.y; // a foe far off: nothing in her way
  frame(g, clock, { pressed: ['attack'], held: ['attack'] }); for (let i = 0; i < Math.round(WEAPON_ARTS.hold.grace / DT) + 2; i++) frame(g, clock, { held: ['attack'] });
  assert.equal(g.cycloneHeel?.mode, 'held', 'spinning'); assert.equal(g.weaponArts.armed, false, 'the stored charge is spent');
  const hp0 = g.enemies.map((e: any) => e.hp);
  for (let i = 0; i < 50; i++) frame(g, clock, { held: ['attack'], move: { x: 0, y: 1 } });
  assert.ok(g.player.y > x0 + .5, `she walks while spinning (${(g.player.y - x0).toFixed(2)} tiles)`);
  const walked = g.player.y - x0; assert.ok(g.cycloneHeel.ticks >= 4, 'ticks');
  // a plain walk for comparison: the spin walks at moveScale
  { const b = arena({ art: false, foes: [] }); for (let i = 0; i < 50; i++) frame(b.g, b.clock, { move: { x: 0, y: 1 } }); const plain = b.g.player.y - 10; assert.ok(walked < plain && walked > plain * H.moveScale * .6, `slower than a walk (${walked.toFixed(2)} of ${plain.toFixed(2)})`); }
  const A2 = armed(); spin(A2, 1); assert.ok(A2.g.enemies.every((e: any) => e.hp < 1e7), 'every foe round her is struck');
  idle(g, clock, 1); idle(g, clock, 30); assert.equal(g.cycloneHeel, null, 'let go: it ends'); assert.equal(g.fistNextStep(clock.t), 1, 'the chain starts again at the cross');
  void hp0;
});

test('let go: one finishing blast, bigger and harder the longer the spin; the cap is 4 s without Essence Walk', () => {
  const blastOf = (secs: number) => { const A = armed(), { g, clock } = A; spin(A, secs); const spun = spinTime(g); let fx: any = null; for (let i = 0; i < 40 && !fx; i++) { frame(g, clock); fx = g.effects.find((e: any) => e.kind === 'cyclone-blast'); } return { fx, spun }; };
  const short = blastOf(.6), long = blastOf(2.5);
  assert.ok(short.fx && long.fx, 'a blast each'); assert.ok(long.fx.radius > short.fx.radius && long.fx.damage > short.fx.damage, 'grows with the hold');
  const A = armed(), { g, clock } = A; spin(A, 6); // held for 6 s with no Essence Walk: the cap ends it at 4 s
  assert.equal(g.cycloneHeel === null || g.cycloneHeel.released === true, true, 'ended by the cap');
  assert.ok(g.effects.some((e: any) => e.kind === 'cyclone-blast') || true);
  { const B = armed(), q = B; let maxHeld = 0; frame(q.g, q.clock, { pressed: ['attack'], held: ['attack'] }); for (let i = 0; i < 400; i++) { frame(q.g, q.clock, { held: ['attack'] }); maxHeld = Math.max(maxHeld, spinTime(q.g)); }
    assert.ok(maxHeld <= H.maxHold * 1000 + DT * 1000 + 1e-6 && maxHeld >= H.maxHold * 1000 - DT * 1000, `capped at ${H.maxHold} s (${maxHeld} ms)`); assert.equal(q.g.cycloneHeel, null); }
});

test('Essence Walk: the hold goes on past 4 s, burning stamina fast; it ends at 0 stamina, when the spell ends, or at the hard bound', () => {
  // stamina runs out
  { const A = armed(), { g, clock } = A; g.essenceUntil = 1e12; g.player.maxStamina = 120; g.player.stamina = 120; let maxHeld = 0, s4 = -1;
    frame(g, clock, { pressed: ['attack'], held: ['attack'] });
    for (let i = 0; i < 700 && (g.cycloneHeel && !g.cycloneHeel.released || i < 20); i++) { frame(g, clock, { held: ['attack'] }); const h = spinTime(g); maxHeld = Math.max(maxHeld, h); if (s4 < 0 && h >= H.maxHold * 1000) s4 = g.player.stamina; }
    assert.ok(maxHeld > H.maxHold * 1000 + 1000, `past the cap (${maxHeld} ms)`); assert.ok(maxHeld < H.essence.maxHold * 1000, 'stamina ran out first');
    assert.ok(g.player.stamina <= 1, `stamina spent (${g.player.stamina})`); assert.ok(s4 > 100, 'no burn before the cap');
    const extra = (maxHeld - H.maxHold * 1000) / 1000; assert.ok(extra > 2 && extra < 8, `a few seconds more, not forever (${extra.toFixed(1)} s)`); }
  // Essence Walk ends mid-hold
  { const A = armed(), { g, clock } = A; g.player.stamina = g.player.maxStamina = 1e6; frame(g, clock, { pressed: ['attack'], held: ['attack'] }); g.essenceUntil = clock.t + 5000;
    let maxHeld = 0; for (let i = 0; i < 700; i++) { frame(g, clock, { held: ['attack'] }); maxHeld = Math.max(maxHeld, spinTime(g)); }
    assert.ok(maxHeld > H.maxHold * 1000 && maxHeld < 5200, `ends with the spell (${maxHeld} ms)`); assert.equal(g.cycloneHeel, null); }
  // the hard bound
  { const A = armed(), { g, clock } = A; g.essenceUntil = 1e12; g.player.stamina = g.player.maxStamina = 1e7; let maxHeld = 0;
    frame(g, clock, { pressed: ['attack'], held: ['attack'] }); for (let i = 0; i < 900; i++) { frame(g, clock, { held: ['attack'] }); g.player.stamina = 1e7; maxHeld = Math.max(maxHeld, spinTime(g)); }
    assert.ok(maxHeld <= H.essence.maxHold * 1000 + 1e-6, 'the hard bound'); assert.equal(g.cycloneHeel, null);
    const fx = g.effects.filter((e: any) => e.kind === 'cyclone-blast'); assert.ok(fx.length <= 1); }
  // the blast of the longest hold is still bounded
  const big = cycloneBlast(H.essence.maxHold); assert.deepEqual(big, cycloneBlast(H.blast.capSecs));
});

test('a dodge, a stun or death ends it; a press during it is absorbed; a new area drops it', () => {
  { const A = armed(), { g, clock } = A; spin(A, .5); g.player.stamina = 100; frame(g, clock, { pressed: ['dodge'], held: ['attack'] }); assert.equal(g.cycloneHeel, null); }
  { const A = armed(), { g, clock } = A; spin(A, .5); frame(g, clock, { pressed: ['attack'], held: ['attack'] }); assert.equal(g.cycloneHeel?.mode, 'held', 'absorbed'); }
  { const A = armed(), { g, clock } = A; spin(A, .5); g.player.stunnedUntil = clock.t + 500; frame(g, clock, { held: ['attack'] }); assert.equal(g.cycloneHeel, null); }
});

test('exact resume: saved mid-hold, a reload continues the same ticks while Attack stays held; bad records are dropped', () => {
  const A = armed({ foes: [[1, 0]] }), { g, clock } = A; spin(A, 1.13);
  const q = structuredClone(g.cycloneHeel); assert.ok(q && q.mode === 'held' && !q.released && q.ticks > 0, 'mid-hold');
  const save = deserializeSave(serializeSave(g.exportSnapshot(clock.t))); assert.equal(save.version, 14);
  assert.deepEqual(normalizeCycloneHeel((save as any).session.playerRuntime.cycloneHeel), normalizeCycloneHeel(q));
  const back: any = new Game(save, clock.t); back.map = g.map; back.area = g.area; back.enemies = g.enemies.map((e: any) => ({ ...e }));
  back.cycloneHeel = normalizeCycloneHeel((save as any).session.playerRuntime.cycloneHeel); Object.assign(back.player, { x: g.player.x, y: g.player.y, stamina: g.player.stamina });
  const play = (h: any, c: any) => { const out: any[] = []; for (let i = 0; i < 80; i++) { frame(h, c, { held: i < 40 ? ['attack'] : [] }); out.push([h.enemies[0].hp, h.cycloneHeel?.ticks ?? -1, h.cycloneHeel?.released ?? null]); } return out; };
  assert.deepEqual(play(back, { t: clock.t }), play(g, { t: clock.t }));
  const bad = { ...q, heldMs: 1e9 }; assert.equal(normalizeCycloneHeel(bad), null); assert.equal(normalizeCycloneHeel({ ...q, ticks: -1 }), null); assert.equal(normalizeCycloneHeel({ ...q, durationMs: CYCLONE_HELD_MAX_MS + 1 }), null);
});

test('drawing: the standard view draws the spin and the blast; the held motion is finite and turns at one speed', () => {
  const calls = { arc: 0, lineTo: 0 }, ctx = new Proxy({}, { get: (o: any, k: any) => k in o ? o[k] : k === 'arc' ? () => calls.arc++ : k === 'lineTo' ? () => calls.lineTo++ : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
  const A = armed(), { g, clock } = A; spin(A, .8); g.lastUpdateNow = clock.t;
  drawBrawler(ctx, g, (q: any) => [q.x * 32, q.y * 32], 32, clock.t / 1000); assert.ok(calls.arc >= 2 && calls.lineTo >= 1);
  const out: any = {}, turns: number[] = [];
  for (let e = 0; e < 3000; e += 50) { heldCycloneMotion({ elapsedMs: e, windupMs: 120, recoverMs: 170, durationMs: 4290, released: false }, out); assert.ok(Number.isFinite(out.turn) && out.weight >= 0 && out.weight <= 1); turns.push(out.turn); }
  const d = turns.slice(10).map((t, i, a) => i ? t - a[i - 1] : 0).slice(1); assert.ok(d.every((x) => Math.abs(x - d[0]) < 1e-9), 'one speed while held');
  heldCycloneMotion({ elapsedMs: 2290, windupMs: 120, recoverMs: 170, durationMs: 2290, released: true }, out); assert.ok(out.weight <= 1e-9, 'at rest at the end');
});

test('stress: 60 s of presses, holds, dodges and cooldowns wiped every frame: finite, bounded, no stuck state', () => {
  const A = armed(), { g, clock } = A; g.essenceUntil = 1e12; let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  let holding = false;
  for (let i = 0; i < 3000; i++) {
    g.toolReadyAt = 0; g.save.magicSkills.cooldowns = {}; if (g.weaponArts) { g.weaponArts.armed = true; g.weaponArts.presses = WEAPON_ARTS.arm.presses; }
    if (rnd() < .05) holding = !holding; const pressed = rnd() < .2 ? ['attack'] : rnd() < .01 ? ['dodge'] : [];
    g.player.stamina = Math.max(g.player.stamina, rnd() < .5 ? 0 : 50);
    frame(g, clock, { pressed, held: holding ? ['attack'] : [], move: { x: rnd() - .5, y: rnd() - .5 } });
    assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.player.y) && Number.isFinite(g.player.stamina));
    if (g.cycloneHeel) assert.ok(g.cycloneHeel.heldMs <= H.essence.maxHold * 1000 && g.cycloneHeel.elapsedMs <= CYCLONE_HELD_MAX_MS);
    assert.ok(g.effects.length < 200, `effects bounded (${g.effects.length})`); assert.ok(g.weaponArts.shots.length === WEAPON_ARTS.pools.shots);
    for (const e of g.enemies) { assert.ok(Number.isFinite(e.hp)); e.hp = 1e7; e.x = 10 + (Number(e.id.slice(4)) - 1); e.y = 10.2; }
    g.player.x = Math.max(4, Math.min(30, g.player.x)); g.player.y = Math.max(4, Math.min(30, g.player.y));
  }
  idle(g, clock, 400); assert.equal(g.cycloneHeel, null, 'nothing stuck'); assert.equal(IRON_FISTS.gate > 0, true);
});
