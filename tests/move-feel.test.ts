// The traversal-feel pass, round 1 (Tim, 2026-12-24: "how to make a game where traversal is an integral part of it"; both views).
// game.ts MOVE_FEEL: coyote time and a jump buffer in the simulation (both views; Close View's own no longer doubles them), a jump
// cut short when Jump is let go, a mantle onto one-level ledges (never two), a dodge's carry eased in the air, softer falls
// (landscape.ts FALL_DAMAGE: 10/25/45%, fatal from 5 since round 2; round 1 had 70% at five and fatal from 6) with a wider landing roll and its cue, and Dodge held to swap the preset.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game, FALL, JUMP, MOVE_FEEL, jumpLift, fallAirtime, PLAYER_CLOCKS, GAME_CLOCKS } from '../src/game.ts';
import { fallDamage, FALL_DAMAGE, FALL_LETHAL } from '../src/landscape.ts';
import { CLOSE_VIEW_FEEL } from '../src/close-view-polish.ts';
import * as CV from '../src/close-view.ts';
import { render } from '../src/renderer.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';

const W = 32, ROW = 27, DT = 1000 / 60;
// One frame's input: `press` actions consumed once, `held` actions held.
function inp(x = 0, y = 0, press: string[] = [], held: string[] = []) { const once = new Set(press); return { state: { x, y }, consume: (k: string) => once.has(k) ? (once.delete(k), true) : false, held: (k: string) => held.includes(k) }; }
function wayfarer(seed = 'ROOF') {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 100; Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = []; g.update(1 / 60, inp(), 4000); g.enemies = []; g.player.hp = g.player.maxHp = g.save.maxHp; g.player.stamina = 999; return g;
}
const open = (g: any, x: number, y: number, elev: number) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined, skyPlatform: undefined, roofLift: undefined, greatBuilding: undefined, canopy: undefined });
// A strip on rows ROW-2..ROW+2: elevation by column.
function strip(g: any, elev: (x: number) => number, at: number) { for (let y = ROW - 2; y <= ROW + 2; y++) for (let x = 1; x <= 28; x++) open(g, x, y, elev(x)); g.player.x = at; g.player.y = ROW - .25; g.fall = null; g.player.hp = g.player.maxHp; }
function drive(g: any, t0 = 5000) { let t = t0; return { step(x = 0, y = 0, press: string[] = [], held: string[] = []) { t += DT; g.update(1 / 60, inp(x, y, press, held), t); g.enemies = []; g.player.stamina = 999; return t; }, get t() { return t; }, set t(v: number) { t = v; } }; }
const dead = (g: any) => g.player.hp <= 0 || g._fatalFall === true || (g.save.worldFlags?.deaths || 0) > 0;

// ------------------------------------------------------------------------------------------------ the tables
test('MOVE_FEEL is one frozen table; Close View keeps no jump buffer or coyote time of its own; the fall table is softer', () => {
  assert.ok(Object.isFrozen(MOVE_FEEL) && Object.values(MOVE_FEEL).every((v) => typeof v !== 'object' || Object.isFrozen(v)));
  const J = MOVE_FEEL.jump; assert.ok(J.coyoteMs >= 100 && J.coyoteMs <= 110 && J.bufferMs >= 120 && J.bufferMs <= 150);
  assert.ok(MOVE_FEEL.mantle.ms >= 150 && MOVE_FEEL.mantle.ms <= 200 && Math.abs(MOVE_FEEL.mantle.reach - .4) < 1e-9);
  assert.equal(MOVE_FEEL.carry.decayMs, 150); assert.equal(FALL.roll, MOVE_FEEL.roll.window); assert.ok(FALL.roll >= .3 && FALL.roll <= .34);
  assert.equal((CLOSE_VIEW_FEEL as any).jump, undefined, 'Close View defers to the simulation');
  const src = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /closeViewCoyoteMs|bufAt = clock/, 'no presentation-side buffer or coyote');
  // the table (round 2, Tim 2026-12-24: falls kill after a certain point): 1 free, 10 / 25 / 45 %, fatal from 5, rising each level
  assert.deepEqual([1, 2, 3, 4].map((n) => fallDamage(n, 100)), [0, 10, 25, 45]); assert.equal(FALL_LETHAL, 5);
  assert.equal(fallDamage(5, 100), Infinity); assert.equal(fallDamage(9, 100), Infinity); assert.equal(fallDamage(3.5, 100), 35); assert.equal(fallDamage(4.5, 100), 45);
  let prev = -1; for (let n = 2; n < FALL_LETHAL; n++) { const d = (FALL_DAMAGE as any)[n] - (FALL_DAMAGE as any)[n - 1]; assert.ok(d > prev, 'each level costs more than the last'); prev = d; }
  // no stamina for any of it: the dodge's cost and i-frames are untouched (the clocks lists carry the new timers)
  assert.ok(GAME_CLOCKS.includes('jumpBufferAt') && !PLAYER_CLOCKS.includes('jumpBufferAt'));
});

// ------------------------------------------------------------------------------------------------ buffer and coyote
// A flat strip; jump, then press Jump `early` ms before the jump lands. Returns whether a second jump began on the landing.
function bufferRun(early: number, feel?: (g: any, st: any, t: number) => void) {
  const g = wayfarer(); strip(g, () => 0, 6); const d = drive(g); d.step(0, 0, ['jump']); const first = g.jumpStart, until = g.jumpUntil;
  while (d.t + DT < until - early) d.step(); d.step(0, 0, ['jump']); const msg = g.message; let second = NaN;
  for (let i = 0; i < 40 && !Number.isFinite(second); i++) { d.step(); if (g.jumpStart !== first && d.t - g.jumpStart < DT + 1) second = g.jumpStart; }
  return { second, until, msg, g };
}
test('jump buffer (both views): Jump pressed within bufferMs before landing jumps on the landing; earlier is dropped quietly', () => {
  for (const early of [16, 60, 110]) { const r = bufferRun(early); assert.ok(Number.isFinite(r.second), `${early} ms early: a second jump`); assert.ok(r.second >= r.until && r.second - r.until <= 2 * DT + 1, `on the landing (${(r.second - r.until).toFixed(0)} ms after)`); assert.doesNotMatch(String(r.msg), /Already airborne/); }
  const late = bufferRun(MOVE_FEEL.jump.bufferMs + 40); assert.ok(!Number.isFinite(late.second), 'too early: dropped'); assert.doesNotMatch(String(late.msg), /Already airborne/, 'round 2 (CHAIN "buffer"): kept quietly, then dropped; nothing said');
});

function coyoteRun(lateMs: number) {
  const g = wayfarer(); strip(g, (x) => x <= 4 ? 2 : x >= 6 ? 2 : 0, 3.6); const d = drive(g); let fellAt = NaN, jumped = false, from = NaN, hp0 = g.player.hp;
  for (let i = 0; i < 240; i++) { const want = !jumped && Number.isFinite(fellAt) && d.t + DT - fellAt >= lateMs; d.step(i < 150 ? 1 : 0, 0, want ? ['jump'] : []);
    if (want) { jumped = true; from = g.jumpUntil > d.t ? g.jumpFrom : NaN; } if (g.fall && !Number.isFinite(fellAt)) fellAt = d.t; }
  return { from, level: g.playerLevel(), hurt: hp0 - g.player.hp };
}
test('coyote time (both views): Jump just after walking off a ledge jumps from it; past coyoteMs it is the fall\'s Jump', () => {
  const soon = coyoteRun(16), mid = coyoteRun(80), late = coyoteRun(MOVE_FEEL.jump.coyoteMs + 50);
  for (const r of [soon, mid]) { assert.equal(r.from, 2, 'from the ledge'); assert.equal(r.level, 2, 'onto the far ledge'); assert.equal(r.hurt, 0); }
  assert.ok(!Number.isFinite(late.from) && late.level === 0 && late.hurt > 0, 'later: a fall');
});

// The same in Close View, through main.ts's steer / feel / update / unsteer step: the buffer is made once (not doubled).
function recorder() { return new Proxy({ canvas: null, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) } as any, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } }); }
CV.setCloseViewCanvasFactory(() => ({ width: 1, height: 1, getContext: () => recorder() }));
function room(now = 200000) {
  const f = createLabFixture({ lab: 'close-view', scenario: 'heart', now: 1000 }), g: any = f.game, w = g.map.width, h = g.map.height, ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !g.map.tiles[y * w + x].blocked;
  let best: any = null; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0; while (r < 5) { let k = true; for (let dy = -r - 1; dy <= r + 1 && k; dy++) for (let dx = -r - 1; dx <= r + 1 && k; dx++) k = ok(x + dx, y + dy); if (!k) break; r++; } if (!best || r > best.r) best = { x, y, r }; }
  for (const e of g.enemies) e.dead = true; g.enemies = []; g.player.x = best.x; g.player.y = best.y; g.player.facing = 'up'; CV.resetCloseViewCamera(); render(recorder(), g, 390, 844, now); return g;
}
test('Close View: the same buffer through the feel step, made once; the feel step no longer holds a Jump back', () => {
  const g = room(); let t = 200016; const press = (st: any) => ({ state: st, consume: (k: string) => { const v = !!st[k]; st[k] = false; return v; }, held: () => false });
  const step = (st: any) => { const s = CV.closeViewSteer(g, st, t); if (s) CV.closeViewFeel(g, st, t); try { g.update(1 / 60, press(st), t); } finally { CV.closeViewUnsteer(st); } t += DT; };
  step({ x: 0, y: 0, jump: true }); const first = g.jumpStart, until = g.jumpUntil; assert.ok(until > t - DT);
  while (t + DT < until - 60) step({ x: 0, y: 0 });
  { const st: any = { x: 0, y: 0, jump: true }; const s = CV.closeViewSteer(g, st, t); if (s) { CV.closeViewFeel(g, st, t); assert.equal(st.jump, true, 'the feel step passes the press on'); } CV.closeViewUnsteer(st); g.update(1 / 60, press(st), t); t += DT; }
  let jumps = 0, last = first; for (let i = 0; i < 60; i++) { step({ x: 0, y: 0 }); if (g.jumpStart !== last) { jumps++; last = g.jumpStart; } }
  assert.equal(jumps, 1, 'one buffered jump, on the landing'); assert.ok(last - until >= 0 && last - until <= 2 * DT + 1);
});

// ------------------------------------------------------------------------------------------------ variable height
function heightRun(holdFrames: number, quickening = 0) {
  const g = wayfarer(); strip(g, () => 0, 6); const d = drive(g);
  d.step(0, 0, ['jump'], holdFrames > 0 ? ['jump'] : []); const start = g.jumpStart; if (quickening) { g.jumpDur += quickening; g.jumpUntil += quickening; }
  let peak = 0, frames = 1; for (let i = 0; i < 200 && g.jumpUntil > d.t; i++) { d.step(0, 0, [], i + 1 < holdFrames ? ['jump'] : []); peak = Math.max(peak, jumpLift(g, d.t)); frames++; }
  return { dur: g.jumpUntil - start, peak, frames, durField: g.jumpDur };
}
test('variable height: a tap is a short hop, a held press the full jump; Quickening\'s hang is cut by a let-go; never pressed-and-held, no change', () => {
  const tap = heightRun(4), held = heightRun(999), never = heightRun(0);
  assert.equal(held.dur, JUMP.base, 'held: the full jump'); assert.equal(never.dur, JUMP.base, 'a press never seen held (a test harness, a lost frame): unchanged');
  assert.ok(tap.dur >= 2 * MOVE_FEEL.height.minPeakMs - 1 && tap.dur < JUMP.base * .7, `a tap: ${tap.dur.toFixed(0)} ms`); assert.ok(tap.peak < held.peak * .95, `lower (${tap.peak.toFixed(3)} < ${held.peak.toFixed(3)})`);
  assert.equal(tap.durField, tap.dur, 'jumpDur follows (a reload resumes it)');
  const mid = heightRun(12); assert.ok(mid.dur > tap.dur && mid.dur < held.dur, 'released later, higher and longer');
  // Quickening's flat hang (here 420 ms, three ranks): let go in the hang, it comes down at once
  const qHeld = heightRun(999, 420), qCut = heightRun(25, 420);
  assert.equal(qHeld.dur, JUMP.base + 420); assert.ok(qCut.dur <= 25 * DT + JUMP.base / 2 + DT && qCut.dur < qHeld.dur - 250, `the hang cut: ${qCut.dur.toFixed(0)} ms`);
  assert.ok(Math.abs(qCut.peak - JUMP.arc) < 1e-6, 'it had reached the top');
});

// ------------------------------------------------------------------------------------------------ mantle
// A face at column 10 (`up` levels), the Wayfarer's right edge `gap` tiles short of it, running at it with one jump.
function mantleRun(up: number, gap: number, jump = true) {
  const g = wayfarer(); strip(g, (x) => x >= 10 ? up : 0, 10 - .76 - gap); const d = drive(g); let mantled = 0, mantleMs = 0;
  d.step(1, 0, jump ? ['jump'] : []); for (let i = 0; i < 90; i++) { d.step(1); if (g.mantle) { mantled++; mantleMs += DT; } }
  return { up: g.playerLevel(), x: g.player.x, mantled, mantleMs, hurt: g.player.maxHp - g.player.hp };
}
test('mantle: a jump that comes up short of a one-level face pulls up onto it; never two levels, never without a jump', () => {
  for (const gap of [.1, .9]) { const r = mantleRun(1, gap); assert.equal(r.up, 1, `gap ${gap}: up`); assert.equal(r.mantled, 0, 'reached in the jump: no mantle needed'); }
  for (const gap of [1.2, 1.4]) { const r = mantleRun(1, gap); assert.equal(r.up, 1, `gap ${gap}: up by a mantle (it was stuck at the face)`); assert.ok(r.mantled > 0 && r.mantleMs <= MOVE_FEEL.mantle.ms + DT, `a short mantle (${r.mantleMs.toFixed(0)} ms)`); assert.equal(r.hurt, 0); }
  const far = mantleRun(1, 2.2); assert.equal(far.up, 0, 'beyond reach: stopped at the face'); assert.equal(far.mantled, 0);
  for (const gap of [.1, 1.2, 1.4]) { const r = mantleRun(2, gap); assert.equal(r.up, 0, `+2 at gap ${gap}: a wall`); assert.equal(r.mantled, 0); }
  const walk = mantleRun(1, .3, false); assert.equal(walk.up, 0, 'no jump, no mantle'); assert.equal(walk.mantled, 0);
});
test('mantle: never on a great tree\'s wood or a skyway platform (the footing rules stay the tree\'s)', () => {
  for (const tag of ['canopy', 'skyPlatform']) { const g = wayfarer(); strip(g, (x) => x >= 10 ? 1 : 0, 10 - .76 - 1.3); for (let y = ROW - 2; y <= ROW + 2; y++) for (let x = 10; x <= 28; x++) g.map.tiles[y * W + x][tag] = true;
    const d = drive(g); d.step(1, 0, ['jump']); let m = 0; for (let i = 0; i < 90; i++) { d.step(1); if (g.mantle) m++; } assert.equal(m, 0, tag); }
});

// ------------------------------------------------------------------------------------------------ momentum
test('momentum: a dodge that ends in the air eases back to the walk over decayMs; on the ground it still snaps; a jump out of a dodge keeps it', () => {
  const speeds = (air: boolean) => { const g = wayfarer(); strip(g, () => 0, 4); const d = drive(g); if (air) { d.step(1, 0, ['jump']); g.jumpDur += 600; g.jumpUntil += 600; }
    d.step(1, 0, ['dodge']); while (d.t < g.player.dodgeUntil) d.step(1); const out: number[] = []; for (let i = 0; i < 14; i++) { const x0 = g.player.x; d.step(1); out.push((g.player.x - x0) * 60); } return out; };
  const ground = speeds(false), air = speeds(true), walk = 2.4;
  assert.ok(Math.abs(ground[0] - walk) < .05, `ground: back to the walk at once (${ground[0].toFixed(2)})`);
  assert.ok(air[0] > walk * 1.6 && air[0] < walk * 2, `air: still carried (${air[0].toFixed(2)})`);
  for (let i = 1; i < 9; i++) assert.ok(air[i] <= air[i - 1] + 1e-9, 'easing down');
  const settle = Math.ceil(MOVE_FEEL.carry.decayMs / DT) + 1; assert.ok(Math.abs(air[settle] - walk) < .05, `walk speed after decayMs (${air[settle].toFixed(2)})`);
  // a jump straight out of a dodge travels further than a walking jump, by about the carry's integral (no stamina spent for it)
  const run = (dodge: boolean) => { const g = wayfarer(); strip(g, () => 0, 4); const d = drive(g); if (dodge) { d.step(1, 0, ['dodge']); while (d.t < g.player.dodgeUntil) d.step(1); }
    const st = g.player.stamina = 50; const x0 = g.player.x; d.step(1, 0, ['jump']); while (g.jumpUntil > d.t) d.step(1); return { dx: g.player.x - x0, spent: st - g.player.stamina }; };
  const plain = run(false), chained = run(true); const gain = chained.dx - plain.dx, expect = walk * MOVE_FEEL.carry.extra * MOVE_FEEL.carry.decayMs / 2000;
  assert.ok(gain > expect * .6 && gain < expect * 1.5, `a dodge-jump carries about ${expect.toFixed(2)} tiles more (${gain.toFixed(2)})`); assert.ok(chained.spent <= 0 + 1e-9, 'the jump costs no stamina');
});

// ------------------------------------------------------------------------------------------------ falls and the roll
function fallRun(levels: number, rollAt = NaN) {
  const g = wayfarer(); strip(g, (x) => x <= 4 ? levels : 0, 3.6); const d = drive(g); let rolled = false, cueMax = 0, cueAtStart = -1;
  for (let i = 0; i < 300; i++) { const f = g.fall; let press: string[] = [];
    if (f && cueAtStart < 0) cueAtStart = g.rollCue();
    if (f && !rolled && Number.isFinite(rollAt) && fallAirtime(f.z - g.elevationHere(g.player.x, g.player.y), f.vz) <= rollAt) { press = ['dodge']; rolled = true; }
    cueMax = Math.max(cueMax, g.rollCue()); d.step(i < 40 ? 1 : 0, 0, press); if (!g.fall && i > 45) break; }
  return { dead: dead(g), lost: Math.round((g.player.maxHp - g.player.hp) / g.save.maxHp * 100), cueMax, cueAtStart };
}
test('falls: four levels hurt (45%), five kill (round 2); the roll counts a level less in a wider window, with a cue at the feet', () => {
  assert.equal(fallRun(2).lost, 10); assert.equal(fallRun(3).lost, 25); assert.equal(fallRun(4).lost, 45);
  assert.ok(fallRun(5).dead, 'five levels kill (round 2)'); assert.ok(fallRun(6).dead, 'six levels kill'); assert.ok(!fallRun(4).dead);
  // the roll: a dodge .3 s before the landing (outside the old .22 s window) counts the fall a level less
  assert.equal(fallRun(4, .3).lost, 25, 'rolled: 4 levels as 3'); assert.equal(fallRun(5, .3).lost, 45, 'rolled: 5 levels as 4, survived'); assert.ok(fallRun(6, .3).dead, 'rolled: 6 as 5, still fatal'); assert.equal(fallRun(4, .45).lost, 45, 'too early: no roll');
  // the cue: none at the fall's start, shown near the landing when a roll helps; never for a free drop
  const c = fallRun(4); assert.equal(c.cueAtStart, 0); assert.ok(c.cueMax > 0 && c.cueMax <= MOVE_FEEL.roll.cueAlpha + 1e-9, `cue ${c.cueMax}`);
  assert.equal(fallRun(1).cueMax, 0, 'one level: nothing to roll'); assert.equal(fallRun(4, .3).cueMax > 0, true);
  const src = readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8') + readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  assert.equal((src.match(/g\.rollCue\?\.\(\)/g) || []).length, 2, 'both views draw it');
});

// ------------------------------------------------------------------------------------------------ pause, resume and reload
test('exact resume: a pause mid-buffer, mid-carry and mid-mantle carries on exactly as the uninterrupted run; a reload keeps the carry and the mantle and drops the input-only state', () => {
  // the script: a jump, an air dodge (its carry), a buffered press, then a mantle onto a ledge at column 12
  const script = (i: number) => ({ x: 1, press: i === 0 ? ['jump'] : i === 8 ? ['dodge'] : i === 24 ? ['jump'] : [] as string[], held: i < 30 || (i >= 24 && i < 34) ? ['jump'] : [] as string[] }); // a full jump, an air dodge (frame 8), Jump kept at 24 and made on the landing (a short hop), then the mantle
  const make = () => { const g = wayfarer(); strip(g, (x) => x >= 12 ? 1 : 0, 8.35); return g; };
  const go = (g: any, d: any, from: number, to: number, out: number[]) => { for (let i = from; i < to; i++) { const s = script(i); d.step(s.x, 0, s.press, s.held); out.push(+g.player.x.toFixed(9), +g.player.y.toFixed(9), g.mantle ? 1 : 0, g.playerLevel()); } };
  const A: number[] = []; { const g = make(), d = drive(g); go(g, d, 0, 90, A); }
  assert.ok(A.some((v, i) => i % 4 === 2 && v === 1), 'the script mantles'); assert.equal(A[A.length - 1], 1, 'and ends up on the ledge');
  for (const at of [10, 27, 29, 53]) { const B: number[] = []; const g = make(), d = drive(g); go(g, d, 0, at, B); g.setPaused(true, d.t); d.t += 3000; g.setPaused(false, d.t); go(g, d, at, 90, B); assert.deepEqual(B, A, `paused at frame ${at}`); }
  // reload: the buffer, the carry and the let-go are runtime only and dropped; the jump itself (and a mantle's way) resume
  const g = make(), d = drive(g); go(g, d, 0, 27, []); assert.ok(g.jumpBufferAt != null || g.mantle, 'mid-buffer');
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(d.t))), g2: any = new Game(snap, d.t);
  assert.equal(g2.jumpBufferAt ?? null, null); assert.equal(g2.jumpRel ?? null, null); assert.equal(g2.presetHold ?? null, null);
  assert.ok(g.moveCarry, 'mid-carry too'); assert.deepEqual([g2.moveCarry.x, g2.moveCarry.y, g2.moveCarry.at], [g.moveCarry.x, g.moveCarry.y, g.moveCarry.at], 'the carry (physical, not input) resumes on its clock');
  assert.equal(JSON.stringify(snap).includes('jumpBufferAt'), false, 'nothing new saved for the buffer');
  // a reload mid-mantle resumes the pull-up and lands on the ledge
  { const g3 = make(), d3 = drive(g3); let i = 0; for (; i < 90 && !g3.mantle; i++) { const s = script(i); d3.step(s.x, 0, s.press, s.held); } assert.ok(g3.mantle, 'mid-mantle');
    const s3 = JSON.parse(JSON.stringify(g3.exportSnapshot(d3.t))); assert.ok(s3.session.playerRuntime.jumpAir?.mantle, 'its way saved with the jump (additive)');
    const g4: any = new Game(s3, d3.t); g4.enemies = []; for (let y = ROW - 2; y <= ROW + 2; y++) for (let x = 1; x <= 28; x++) open(g4, x, y, x >= 12 ? 1 : 0); /* the test's own strip (the section regenerates from its seed) */ assert.deepEqual(g4.mantle, g3.mantle); const d4 = drive(g4, d3.t);
    for (let k = 0; k < 20; k++) { d3.step(1); d4.step(1); } assert.deepEqual([g4.player.x, g4.player.y, g4.playerLevel()], [g3.player.x, g3.player.y, g3.playerLevel()], 'the same landing'); assert.equal(g4.playerLevel(), 1); }
  // a death clears it all
  { const g5 = make(), d5 = drive(g5); go(g5, d5, 0, 12, []); g5.clearCarriedStates(); assert.equal(g5.moveCarry, null); assert.equal(g5.jumpBufferAt, null); assert.equal(g5.mantle, null); }
});

// ------------------------------------------------------------------------------------------------ Dodge held: the preset
test('Dodge held swaps the preset: a tap dodges and does not swap; a hold dodges once and swaps once; again swaps back; not mid-cast; exact resume', () => {
  const hold = (g: any, d: any, frames: number) => { let dodges = 0; const u0 = g.player.dodgeUntil || 0; let last = u0; for (let i = 0; i < frames; i++) { d.step(0, 0, i === 0 ? ['dodge'] : [], ['dodge']); if ((g.player.dodgeUntil || 0) !== last) { dodges++; last = g.player.dodgeUntil; } } d.step(); return dodges; };
  const g = wayfarer(); strip(g, () => 0, 6); const d = drive(g), p0 = g.save.magicSkills.preset || 0;
  const t0 = d.t; d.step(0, 0, ['dodge'], ['dodge']); assert.ok(g.player.dodgeUntil > t0, 'the press dodges at once'); for (let i = 0; i < 5; i++) d.step(0, 0, [], ['dodge']); d.step(); for (let i = 0; i < 60; i++) d.step();
  assert.equal(g.save.magicSkills.preset || 0, p0, 'a tap: no swap');
  assert.equal(hold(g, d, 40), 1, 'a hold: one dodge'); assert.equal(g.save.magicSkills.preset, 1 - p0, 'swapped once'); assert.ok(g.presetFlashing(d.t - DT) || g.presetFlashing(d.t), 'the Preset button flashes');
  for (let i = 0; i < 60; i++) d.step(); assert.equal(hold(g, d, 80), 1); assert.equal(g.save.magicSkills.preset, p0, 'a second hold swaps back (once, however long)');
  for (let i = 0; i < 60; i++) d.step(); g.player.castUntil = d.t + 5000; hold(g, d, 40); assert.equal(g.save.magicSkills.preset, p0, 'mid-cast: no swap'); g.player.castUntil = 0;
  // the swap frame, with a 2 s pause in the middle of the hold, is the same hold time as without
  const at = (pauseAt: number) => { const h = wayfarer(); strip(h, () => 0, 6); const e = drive(h), q0 = h.save.magicSkills.preset || 0; let n = -1;
    for (let i = 0; i < 40 && n < 0; i++) { if (i === pauseAt) { h.setPaused(true, e.t); e.t += 2000; h.setPaused(false, e.t); } e.step(0, 0, i === 0 ? ['dodge'] : [], ['dodge']); if ((h.save.magicSkills.preset || 0) !== q0) n = i; } return n; };
  const plain = at(-1); assert.ok(plain > 0 && Math.abs(plain * DT - MOVE_FEEL.presetHold.ms) <= DT + 1, `swapped after about ${MOVE_FEEL.presetHold.ms} ms (frame ${plain})`); assert.equal(at(12), plain, 'paused mid-hold: the same');
});

test('a kept Jump never fires while she is stunned or held (review of release 1407)', () => {
  for (const hold of ['stun', 'firm', 'crystal']) {
    const g = wayfarer(); strip(g, () => 0, 6); const d = drive(g); d.step(0, 0, ['jump']); const first = g.jumpStart, until = g.jumpUntil;
    while (d.t + DT < until - 50) d.step(); d.step(0, 0, ['jump']); assert.notEqual(g.jumpBufferAt, null, `${hold}: the press is kept`);
    const p = g.player, t = d.t; if (hold === 'stun') p.stunnedUntil = t + 2000; else { p.heldUntil = t + 2000; p.heldFirm = hold === 'firm'; }
    let again = false; for (let i = 0; i < 30; i++) { d.step(); if (g.jumpStart !== first) again = true; }
    assert.equal(again, false, `${hold}: no jump while held or stunned`); assert.equal(g.jumpBufferAt, null);
  }
});
