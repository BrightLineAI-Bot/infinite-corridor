// Moon Phase whiffs are free (Tim, 2026-12-11): "Swinging moonbeam without hitting anything won't spend the charges."
// An empowered action pays its one use on its first confirmed hit (its own shots, crescents, waves, blasts and dash
// contacts included), at most once; a whiffed full charge earns no receipt; copies never pay; reloads never charge twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOONBEAM as M, moonbeamPress, tickMoonbeam, savedMoonbeamRuntime, restoreMoonbeamRuntime } from '../src/moonbeam.ts';

function arena(options: any = {}) {
  const g: any = { save: { equipment: { primary: { id: M.key } }, activeWeaponSlot: 'primary', moonbeam: { v: 1, gauge: 0, uses: options.uses ?? 0, daggers: 0 } },
    player: { x: 0, y: 0, hp: 100, stamina: 100 }, enemies: [], area: 'test', map: { levelId: 'root' }, time: 0, hits: [], visuals: [], wall: Infinity,
    moonbeamPower: () => 100, moonbeamReach: (n: number) => n, moonbeamCooldownScale: () => 1, moonbeamAim: (d: any) => d || { x: 1, y: 0 },
    moonbeamChargeScale: () => 1, moonbeamRephraseOn: () => !!options.rephrase,
    moonbeamOpen(x: number) { return x < this.wall; },
    moonbeamMove(dx: number, dy: number) { if (this.player.x + .5 + dx >= this.wall) return false; this.player.x += dx; this.player.y += dy; return true; },
    moonbeamDrag(e: any, dx: number, dy: number) { e.x += dx; e.y += dy; },
    moonbeamBlow(e: any, n: number, now: number, context: any) { const actual = Math.min(e.hp, n); e.hp -= actual; this.hits.push({ id: e.id, n: actual, ...context }); return actual; },
    moonbeamVisual(move: string, now: number, dir: any, form: string) { this.visuals.push({ move, form }); },
    areaId: () => 'one' };
  return g;
}
const foe = (g: any, x: number, y = 0, extra = {}) => { const e = { id: `e${g.enemies.length}`, x, y, hp: 1e9, ...extra }; g.enemies.push(e); return e; };
function run(g: any, seconds: number, held = false, dt = .01) {
  for (let left = seconds; left > 1e-9;) { const step = Math.min(dt, left); left -= step; g.time += step * 1000; tickMoonbeam(g, step, g.time, { held: () => held }); }
}
const hold = (g: any, seconds: number) => { assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); run(g, seconds, true); };
const release = (g: any) => tickMoonbeam(g, 0, g.time, { held: () => false });
const full = M.hold.grace + M.hold.full;
// Each empowered move, played to its end (waves and crescents spent).
const MOVES: Record<string, (g: any) => void> = {
  tap: (g) => { assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }), true); run(g, 1.5); },
  light: (g) => { hold(g, M.hold.grace + M.hold.light + .05); release(g); run(g, 1.5); },
  medium: (g) => { hold(g, M.hold.grace + M.hold.medium + .05); release(g); run(g, 1.5); },
  full: (g) => { hold(g, full + .02); release(g); run(g, 2.5); },
};
function resume(g: any) {
  const r = arena(); r.save = structuredClone(g.save); r.player = structuredClone(g.player); r.enemies = structuredClone(g.enemies); r.time = g.time;
  restoreMoonbeamRuntime(r, savedMoonbeamRuntime(g)); return r;
}

test('a whiffed tap, light, medium or full spends nothing, and a whiffed full gives nothing back', () => {
  for (const [name, play] of Object.entries(MOVES)) for (const uses of [1, 5, M.uses]) {
    const g = arena({ uses }); play(g);
    assert.equal(g.moonbeam.action, null, name); assert.equal(g.hits.length, 0, `${name}: a true whiff`);
    assert.ok(g.visuals.some((v: any) => v.form === 'great'), `${name}: admitted empowered`);
    assert.equal(g.save.moonbeam.uses, uses, `${name} at ${uses}: nothing spent, nothing refunded`);
  }
  // At one use, a whiff keeps Moon Phase: the next action is still empowered.
  const g = arena({ uses: 1 }); MOVES.tap(g); g.visuals.length = 0; MOVES.tap(g);
  assert.equal(g.visuals.find((v: any) => v.move.startsWith('tap-')).form, 'great'); assert.equal(g.save.moonbeam.uses, 1);
});

test('a landed empowered action spends exactly one use however many foes or contacts it hits', () => {
  for (const name of ['tap', 'light', 'medium']) for (const count of [1, 3]) {
    const g = arena({ uses: 5 }); for (let i = 0; i < count; i++) foe(g, 1 + i * .2, (i - 1) * .2);
    MOVES[name](g);
    assert.ok(g.hits.length >= count, `${name}: struck`); if (count > 1) assert.ok(g.hits.length > 1, `${name}: several contacts`);
    assert.equal(g.save.moonbeam.uses, 4, `${name} with ${count} foe(s): one use`);
  }
  // A hit from the action's own wave alone pays (the swing itself misses).
  const wave = arena({ uses: 5 }); foe(wave, 4); foe(wave, 5); MOVES.tap(wave);
  assert.ok(wave.hits.length >= 2 && wave.hits.every((q: any) => q.phase === 'wave')); assert.equal(wave.save.moonbeam.uses, 4);
  // The rapier never spends: no uses, nothing to take.
  const rapier = arena({ uses: 0 }); foe(rapier, 1); MOVES.tap(rapier); assert.ok(rapier.hits.length); assert.equal(rapier.save.moonbeam.uses, 0);
});

test('a landed full charge nets +1, capped at ten with overflow lost', () => {
  for (const [uses, after] of [[5, 6], [9, 10], [M.uses, M.uses]]) {
    const g = arena({ uses }); foe(g, 1.5); foe(g, 1.6, .3); foe(g, 1.7, -.3); MOVES.full(g);
    assert.ok(g.hits.length > 3 && g.hits.some((q: any) => q.phase.startsWith('spin')), 'many contacts');
    assert.equal(g.save.moonbeam.uses, after, `from ${uses}`);
  }
});

test('a full charge admitted at one use that lands goes 1 -> 0 on its first hit, stays empowered, and ends at 2', () => {
  const g = arena({ uses: 1 }); foe(g, 1.5); hold(g, full + .02);
  assert.equal(g.save.moonbeam.uses, 0, 'a windup tick landed'); release(g); run(g, M.great.spin + .05);
  assert.equal(g.moonbeam.action.form, 'great'); assert.equal(g.moonbeam.action.mode, 'dash'); assert.equal(g.save.moonbeam.uses, 0);
  run(g, 1); assert.equal(g.moonbeam.action, null); assert.ok(g.hits.some((q: any) => q.phase.startsWith('spin')));
  assert.ok(g.visuals.filter((v: any) => v.move !== 'hold').every((v: any) => v.form === 'great')); assert.equal(g.save.moonbeam.uses, 2);
  // Only its spin's crescents land (the foe sits below, out of the windup line, the spin's reach and the dash): still one, then +2.
  const crescent = arena({ uses: 1 }); foe(crescent, 0, -4); MOVES.full(crescent);
  assert.ok(crescent.hits.length && crescent.hits.every((q: any) => q.phase.startsWith('spin-wave'))); assert.equal(crescent.save.moonbeam.uses, 2);
});

test('Echoes, clones and Rephrase returns never spend on their own', () => {
  // Echo: the foe is out of reach of the direct swing's moment, then a delayed Echo of the swing strikes it.
  const echo = arena({ uses: 5 }); echo.moonbeamEchoPlan = () => ({ copies: [{ delay: .2, share: .5 }] });
  const e = foe(echo, .75, 1.3, { untargetable: true }); moonbeamPress(echo, echo.time, { x: 1, y: 0 }); run(echo, .3); e.untargetable = false; run(echo, 1.5);
  assert.ok(echo.hits.length && echo.hits.every((q: any) => q.origin === 'echo'), 'only the Echo struck'); assert.equal(echo.save.moonbeam.uses, 5);
  // Clone: a copy from a far clone strikes a foe the Wayfarer's own swing and wave cannot reach.
  const clone = arena({ uses: 5 }); clone.moonbeamClone = () => ({ x: 20.5, y: .45, share: .5 }); foe(clone, 21);
  for (const play of [MOVES.tap, MOVES.medium]) play(clone);
  assert.ok(clone.hits.length && clone.hits.every((q: any) => q.origin === 'clone'), 'only the clone struck'); assert.equal(clone.save.moonbeam.uses, 5);
  // Rephrase: the wave rebounds off a wall and its return strikes a foe that stepped into the line after it passed.
  const back = arena({ uses: 5, rephrase: true }); back.wall = 3; const r = foe(back, .5, 6);
  moonbeamPress(back, back.time, { x: 1, y: 0 }); run(back, .6); r.y = 0; r.x = 1.2; run(back, 1.5);
  assert.ok(back.hits.length && back.hits.every((q: any) => q.origin === 'rephrase'), 'only the return struck'); assert.equal(back.save.moonbeam.uses, 5);
  // A Rephrase full charge whose own contacts land still pays once, however many returns and echo bursts follow.
  const both = arena({ uses: 5, rephrase: true }); both.moonbeamEchoPlan = () => ({ copies: [{ delay: .05, share: .5 }] }); foe(both, 1.5); foe(both, 4.5, .5);
  MOVES.full(both); run(both, 3); assert.ok(both.hits.some((q: any) => q.origin !== 'direct' && q.origin !== 'tick')); assert.equal(both.save.moonbeam.uses, 6);
});

test('a reload before the first hit, or after it and before completion, charges exactly once', () => {
  // Tap: saved during the windup, before contact.
  const tap = arena({ uses: 5 }); foe(tap, 1); moonbeamPress(tap, tap.time, { x: 1, y: 0 }); run(tap, .05);
  assert.equal(tap.save.moonbeam.uses, 5); const tapR = resume(tap); run(tap, 1.5); run(tapR, 1.5);
  assert.equal(tap.save.moonbeam.uses, 4); assert.equal(tapR.save.moonbeam.uses, 4); assert.deepEqual(tapR.hits, tap.hits);
  // Tap: saved after the swing landed, while its wave is still flying into a second foe.
  const wave = arena({ uses: 5 }); foe(wave, 1); foe(wave, 5); moonbeamPress(wave, wave.time, { x: 1, y: 0 }); run(wave, .25);
  assert.equal(wave.save.moonbeam.uses, 4); const waveR = resume(wave); run(waveR, 1.5); assert.ok(waveR.hits.some((q: any) => q.id === 'e1'));
  assert.equal(waveR.save.moonbeam.uses, 4);
  // Full charge paid by a spin crescent (a copy of the action object): the receipt still sees it through the reload.
  for (const at of ['before', 'after']) {
    const g = arena({ uses: 5 }); foe(g, 0, -4); hold(g, full + .02); release(g);
    if (at === 'after') { run(g, .8); assert.ok(g.hits.length); assert.equal(g.save.moonbeam.uses, 4); assert.ok(g.moonbeam.action); }
    else { assert.equal(g.hits.length, 0); assert.equal(g.save.moonbeam.uses, 5); }
    const r = resume(g); run(g, 2.5); run(r, 2.5);
    assert.equal(g.save.moonbeam.uses, 6, at); assert.equal(r.save.moonbeam.uses, 6, `${at}: one charge, one receipt`);
    const again = resume(r); run(again, 2); assert.equal(again.save.moonbeam.uses, 6, `${at}: a settled reload never replays`);
  }
  // Full charge landed in its windup, saved mid-spin and again mid-dash.
  const g = arena({ uses: 5 }); foe(g, 1.5); hold(g, full + .02); release(g); assert.equal(g.save.moonbeam.uses, 4);
  run(g, .3); const spin = resume(g); run(g, M.great.spin); const dash = resume(g);
  for (const q of [g, spin, dash]) run(q, 2.5);
  assert.deepEqual([g.save.moonbeam.uses, spin.save.moonbeam.uses, dash.save.moonbeam.uses], [6, 6, 6]);
});

test('an old snapshot\'s in-flight action that says spent: true is already paid for', () => {
  // Before whiffs went free, admission paid: the save already shows the use gone and the action carries spent: true.
  for (const [move, play] of [['tap', (g: any) => { moonbeamPress(g, g.time, { x: 1, y: 0 }); run(g, .05); }],
    ['full', (g: any) => { hold(g, full + .02); release(g); run(g, .1); }]] as const) {
    const g = arena({ uses: 5 }); if (move === 'full') foe(g, 0, -4); else foe(g, 1);
    play(g); assert.equal(g.hits.length, 0); const raw: any = savedMoonbeamRuntime(g);
    const old = (a: any) => { if (a) { delete a.committed; a.spent = true; } };
    old(raw.action); old(raw.hold?.a); for (const q of [...raw.queue, ...raw.shots]) old(q.a); delete raw.paid;
    const r = arena(); r.save = structuredClone(g.save); r.save.moonbeam.uses = 4; r.player = structuredClone(g.player); r.enemies = structuredClone(g.enemies); r.time = g.time;
    restoreMoonbeamRuntime(r, raw); run(r, 2.5); assert.ok(r.hits.length, move);
    assert.equal(r.save.moonbeam.uses, move === 'full' ? 6 : 4, `${move}: no second charge${move === 'full' ? ', the receipt still paid once' : ''}`);
  }
});
