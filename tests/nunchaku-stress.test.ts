// The Nunchaku under load (tool-nunchaku.ts): 60 s of every press, Torrent and Echo with the cooldowns wiped each frame, and the
// damage rate of weaving it with the Iron Fists at level 15 against mashing the fists alone, tier by tier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NUNCHAKU, nunchakuState } from '../src/tool-nunchaku.ts';
import { arena, frame, lost } from './nunchaku-helpers.ts';

test('60 s with the cooldowns wiped every frame: no NaN, fixed pools, bounded effects', () => {
  const { g, clock } = arena({ foes: 8, foeAt: 1.6, toolGlyphs: ['echo', 'echo'], awakenedTool: true, hp: 1e12 }); frame(g, clock);
  const N = nunchakuState(g), sizes = () => [N.strikes.length, N.crescents.length, N.slashes.length, N.bursts.length], pools = sizes();
  let maxFx = 0, maxProj = 0;
  for (let i = 0; i < 3600; i++) {
    g.toolReadyAt = 0; g.fistRecoverUntil = 0; if (i % 240 === 0) N.links = 16;
    const press = i % 3 === 0 ? 'attack' : 'tool', held = i % 90 < 50 ? 'tool' : null; frame(g, clock, press, held);
    for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y), `foe ${e.id} at ${i}`);
    assert.ok(Number.isFinite(N.links) && Number.isFinite(N.idle) && Number.isFinite(N.since) && Number.isFinite(N.hold.t));
    for (const c of N.crescents) assert.ok(!c.on || (Number.isFinite(c.x) && Number.isFinite(c.damage) && c.n <= NUNCHAKU.crescent.pierce));
    maxFx = Math.max(maxFx, g.effects.length); maxProj = Math.max(maxProj, g.projectiles.length);
  }
  assert.deepEqual(sizes(), pools); assert.ok(N.scratch.length <= Math.max(NUNCHAKU.slash.maxHits, g.enemies.length));
  assert.ok(maxFx < 80, `effects ${maxFx}`); assert.equal(maxProj, 0, 'the nunchaku looses no projectiles');
  assert.ok(lost(g) > 0);
});

test('damage rate at level 15, weaving vs mashing the fists, per tier (the report\'s table)', () => {
  const SEC = 10;
  const rate = (mode: string, pin = -1) => {
    const { g, clock } = arena(); const end = clock.t + SEC * 1000; let i = 0;
    while (clock.t < end) {
      if (pin >= 0 && g.nunchaku) { g.nunchaku.links = pin ? NUNCHAKU.link.tiers[pin - 1] : 0; g.nunchaku.idle = 0; }
      frame(g, clock, mode === 'fists' ? 'attack' : i % 2 ? 'attack' : 'tool'); i++;
    }
    return lost(g) / SEC;
  };
  const base = rate('fists'), tiers = [0, 1, 2, 3].map((t) => rate('weave', t) / base - 1);
  console.log(`# fists ${base.toFixed(1)}/s; weave by tier ${tiers.map((r) => (r * 100).toFixed(1) + '%').join(' ')}`);
  assert.ok(tiers[0] > -.2 && tiers[0] < .05, `tier 0 near the fists: ${tiers[0]}`);
  assert.ok(tiers[1] > tiers[0] && tiers[2] > tiers[1] && tiers[3] > tiers[2], 'each tier more');
  // 2026-12-07 (Tim): the Chromatic crescents are the weave's extra over charged fists (NUNCHAKU.tiers shares .60/1.15/1.95), so
  // against mashed fists the tapped weave gains more than before (was < .45); still bounded, and below the fists' charged play
  // (tests/nunchaku-charged-links.test.ts).
  assert.ok(tiers[3] < 1, `tier 3 bounded: ${tiers[3]}`);
});
