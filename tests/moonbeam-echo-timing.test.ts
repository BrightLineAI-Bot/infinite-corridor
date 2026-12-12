// Moon Phase and the Echo glyph (Tim, live r1260: "when it's in the moonbeam form, it just continually keeps shooting"). glyphs.ts
// echoPlan gives melee Echo delays in milliseconds (250, and 500 for the third copy); moonbeam.ts reads its copies' delays in seconds
// and clamps them to 5, so every Echo copy of a swing, wave or crossed cut fired five seconds after the press: presses seemed banked
// and kept firing after he stopped. Game.moonbeamEchoPlan now hands moonbeam.ts seconds. Also: presses made while the Moon Phase is
// busy or body-locked never pile up; at most one is kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { normalizeSockets, socketGlyph, GLYPHS } from '../src/glyphs.ts';
import { arena, run, frame, hold } from './gourd-helpers.ts';

function room({ uses = 10, echoes = 1 } = {}) {
  const r: any = arena({ foeAt: 1.3, hp: 1e9 });
  r.s.equipment.primary = normalizeSockets({ ...moonbeamItem(r.s), awakened: { resonance: 'wildfire', version: 1 } });
  for (let i = 0; i < echoes; i++) { r.s.glyphs.echo = (r.s.glyphs.echo || 0) + 1; assert.equal(socketGlyph(r.s, 'melee', i, 'echo').ok, true); }
  r.g.player.attackReadyAt = 0; r.s.moonbeam = { v: 1, gauge: 0, uses, daggers: 0 };
  const taps: number[] = []; const v = r.g.moonbeamVisual.bind(r.g);
  r.g.moonbeamVisual = (m: string, ...rest: any[]) => { if (/^tap-|^flurry$|^crossed$/.test(m)) taps.push(r.clock.t); return v(m, ...rest); };
  return { ...r, taps };
}
// Every live echo-origin shot or queued copy, with its wait in seconds.
const pending = (g: any) => [...g.moonbeam.shots, ...g.moonbeam.queue].filter((q: any) => q.on && q.origin === 'echo');

test('the Echo glyph plan reaches moonbeam.ts in seconds, at its authored melee delays', () => {
  const two = room({ echoes: 2 }).g.moonbeamEchoPlan();
  const [ms] = GLYPHS.echo.echo.melee;
  assert.deepEqual(two.copies.map((c: any) => c.delay), [ms / 1000, 2 * ms / 1000]);
  assert.equal(room({ echoes: 0 }).g.moonbeamEchoPlan(), null);
});

for (const [form, uses] of [['Moonbeam', 10], ['rapier', 0]] as const) test(`${form}: one tap's Echo copies land within a second and nothing fires afterwards`, () => {
  const r = room({ uses, echoes: 2 });
  frame(r.g, r.clock, 'attack', 'attack'); frame(r.g, r.clock);
  run(r.g, r.clock, 300);
  const waits = pending(r.g).map((q: any) => q.wait);
  assert.ok(waits.length > 0, 'the Echo copies are queued');
  assert.ok(waits.every((w: number) => w <= .5 + 1e-9), `echo waits ${JSON.stringify(waits)} are the glyph's .25 s / .5 s, not five seconds`);
  run(r.g, r.clock, 1200);
  assert.equal(pending(r.g).filter((q: any) => q.wait > 0).length, 0, 'no echo copy still waiting 1.5 s after the press');
  const seen = new Set<any>(); let late = 0;
  for (const q of r.g.moonbeam.shots) if (q.on) seen.add(q);
  const end = r.clock.t + 10000;
  while (r.clock.t < end) { frame(r.g, r.clock); for (const q of r.g.moonbeam.shots) { if (q.on && !seen.has(q)) { seen.add(q); late++; } if (!q.on) seen.delete(q); } }
  assert.equal(late, 0, 'no shot spawns once input has stopped and the swing has resolved');
  assert.equal(r.taps.length, 1);
});

for (const [form, uses] of [['Moonbeam', 10], ['rapier', 0]] as const) test(`${form}: many quick presses while busy or body-locked leave at most one buffered tap`, () => {
  const r = room({ uses, echoes: 0 });
  hold(r.g, r.clock, 400); // a light step: the body is locked while it travels
  assert.equal(r.g.moonbeamBodyLocked(), true);
  const before = r.taps.length;
  for (let i = 0; i < 12; i++) { frame(r.g, r.clock, 'attack', 'attack'); frame(r.g, r.clock); }
  const stop = r.clock.t; run(r.g, r.clock, 5000);
  assert.ok(r.taps.filter((t: number) => t > stop).length <= 1, 'at most one press survives the lock');
  assert.ok(r.taps.length - before <= 2, `twelve presses during a step gave ${r.taps.length - before} taps`);
});

test('the Greatbow gets the same plan in seconds (its echo arrows landed five seconds late for the same reason)', () => {
  const g = room({ echoes: 2 }).g; const [ms] = GLYPHS.echo.echo.melee;
  assert.deepEqual(g.greatbowEchoPlan().copies.map((c: any) => c.delay), [ms / 1000, 2 * ms / 1000]);
  assert.equal(room({ echoes: 0 }).g.greatbowEchoPlan(), null);
});
