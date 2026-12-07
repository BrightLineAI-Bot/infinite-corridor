// The Nunchaku's links (tool-nunchaku.ts): counting, tiers, the lapse, what clears them, Perfect Rhythm, the elements and their
// statuses, the crescent pool, Prismatic Burst, the Echo backswing, Chromatic Torrent, Gathered Breath, and the primaries that
// are not linked (the Atlas Stone and the Sky Crash).
import test from 'node:test';
import assert from 'node:assert/strict';
import { NUNCHAKU, linkTier, lapsedLinks, linkCap, nextElement, tickNunchaku, elementTouch, torrentCharge, torrentWindow, nunchakuTier, nunchakuState } from '../src/tool-nunchaku.ts';
import { IRON_FISTS } from '../src/brawler-spells.ts';
import { pullMeterOf } from '../src/hit-cast-passives.ts';
import { atlasItem } from '../src/atlas-stone.ts';
import { skyHammerItem, hammerPools } from '../src/sky-hammer.ts';
import { arena, frame, run, DT } from './nunchaku-helpers.ts';

const L = NUNCHAKU.link;
const gateOf = (g: any, btn: string) => Math.max(g.fistRecoverUntil || 0, btn === 'tool' ? g.toolReadyAt || 0 : 0);
// Press `btn` as soon as its gate opens.
function next(g: any, clock: any, btn: string, held: string | null = null) {
  while (clock.t < gateOf(g, btn)) frame(g, clock); const was = g.fistBeat; frame(g, clock, btn, held);
  for (let i = 0; i < 30 && btn === 'attack' && g.fistBeat === was; i++) frame(g, clock, null, held); // the punch's wind-up
}
// A landed fist, then a tool press `wait` ms into the fist's beat (null: as the beat opens; 'late': just after it closes).
function fistThenTool(g: any, clock: any, when: 'beat' | 'late') {
  next(g, clock, 'attack'); const B = g.fistBeat, t = when === 'beat' ? B.opens + 5 : B.closes + 30;
  while (clock.t < t) frame(g, clock); g.toolReadyAt = 0; frame(g, clock, 'tool');
}
const crescents = (g: any) => g.nunchaku.crescents.filter((c: any) => c.on);

test('tiers, the cap and the lapse table', () => {
  assert.deepEqual([0, 4, 5, 9, 10, 15, 16, 40].map(linkTier), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(linkCap(), 16);
  assert.deepEqual([3, 7, 12, 16].map(lapsedLinks), [0, 0, 5, 10], 'a lapse falls to the start of the tier below');
});

test('counting: +1 across the buttons, +2 on the beat; same button, a miss, a late press and Echo copies add nothing', () => {
  { const { g, clock } = arena(); fistThenTool(g, clock, 'late'); assert.equal(g.nunchaku.links, L.gain, 'fist then tool, off the beat'); }
  { const { g, clock } = arena(); fistThenTool(g, clock, 'beat'); assert.match(g.message, /Perfect timing/); assert.equal(g.nunchaku.links, L.beatGain, 'on the beat'); }
  { // tool then fist counts too (the fist on the nunchaku's beat)
    const { g, clock } = arena(); g.toolReadyAt = 0; frame(g, clock, 'tool'); const B = g.fistBeat; while (clock.t < B.opens + 5) frame(g, clock); frame(g, clock, 'attack'); run(g, clock, 150);
    assert.equal(g.nunchaku.links, L.beatGain);
  }
  { const { g, clock } = arena(); for (let i = 0; i < 4; i++) { g.toolReadyAt = 0; next(g, clock, 'tool'); } assert.equal(g.nunchaku.links, 0, 'the tool alone'); }
  { const { g, clock } = arena(); for (let i = 0; i < 6; i++) next(g, clock, 'attack'); assert.equal(g.nunchaku.links, 0, 'the fists alone'); }
  { // past the window
    const { g, clock } = arena(); next(g, clock, 'attack'); run(g, clock, L.window * 1000 + 300); g.toolReadyAt = 0; frame(g, clock, 'tool'); assert.equal(g.nunchaku.links, 0, 'too late');
  }
  { // a miss: the foe out of reach of both
    const { g, clock } = arena({ foeAt: 6 }); next(g, clock, 'attack'); g.toolReadyAt = 0; next(g, clock, 'tool'); next(g, clock, 'attack'); assert.equal(g.nunchaku.links, 0, 'misses');
  }
  { // Echo copies land later and add nothing: the same count with and without the glyph
    const count = (glyphs: string[]) => { const { g, clock } = arena({ toolGlyphs: glyphs }); fistThenTool(g, clock, 'late'); run(g, clock, 400); return g.nunchaku.links; };
    assert.equal(count(['echo']), count([])); assert.equal(count(['echo', 'echo']), L.gain);
  }
  { // weaving builds to the cap and stays there
    const { g, clock } = arena(); for (let i = 0; i < 40; i++) next(g, clock, i % 2 ? 'tool' : 'attack');
    assert.equal(g.nunchaku.links, linkCap()); assert.equal(nunchakuTier(g), 3);
  }
});

test('the lapse drops one tier; death, a new area and unequipping clear; a dodge or cast clears the beat only', () => {
  { const { g, clock } = arena(); nunchakuState(g).links = 12; g.nunchaku.idle = 0;
    run(g, clock, (L.lapse - .1) * 1000); assert.equal(g.nunchaku.links, 12, 'not yet');
    run(g, clock, 200); assert.equal(g.nunchaku.links, 5, 'one tier down'); run(g, clock, L.lapse * 1000 + 50); assert.equal(g.nunchaku.links, 0); }
  const linked = () => { const a = arena(); a.g.toolReadyAt = 0; frame(a.g, a.clock, 'tool'); a.g.nunchaku.links = 12; return a; };
  { const { g, clock } = linked(); g.player.hp = 0; tickNunchaku(g, DT, clock.t, false); assert.equal(g.nunchaku.links, 0, 'death'); }
  { const { g, clock } = linked(); g.area = 'town'; tickNunchaku(g, DT, clock.t, false); assert.equal(g.nunchaku.links, 0, 'a new area'); }
  { const { g, clock } = linked(); g.save.equipment.secondary = null; frame(g, clock); assert.equal(g.nunchaku.links, 0, 'the nunchaku put away'); }
  { const { g, clock } = linked(); g.save.equipment.primary = { id: 'p', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] }; frame(g, clock); assert.equal(g.nunchaku.links, 0, 'the fists put away'); }
  { const { g, clock } = linked(); assert.ok(g.fistBeat); g.cancelFists(clock.t); assert.equal(g.fistBeat, null, 'the beat goes'); assert.equal(g.nunchaku.links, 12, 'the links stay'); }
});

test('Perfect Rhythm: the nunchaku never adds stacks; a landed on-beat press holds them', () => {
  const at = (when: 'beat' | 'late') => {
    const { g, clock } = arena(); next(g, clock, 'attack'); const B = g.fistBeat, t = when === 'beat' ? B.opens + 5 : B.closes + 30;
    while (clock.t < t) frame(g, clock); g.fistRhythm = { stacks: 4, idle: 3, at: 0 }; g.toolReadyAt = 0; frame(g, clock, 'tool'); return g.fistRhythm;
  };
  const on = at('beat'), off = at('late');
  assert.equal(on.stacks, 4); assert.ok(on.idle < .1, `held: idle ${on.idle}`);
  assert.equal(off.stacks, 4); assert.ok(off.idle >= 3, 'off the beat: no hold');
});

test('the elements: flame -> frost -> void from tier 1; burn, the freeze meter, the pull (bosses hold) and Encumbered', () => {
  const { g, clock } = arena(); g.toolReadyAt = 0; frame(g, clock, 'tool'); assert.equal(crescents(g).length, 0, 'tier 0: no crescent');
  g.nunchaku.links = 5; const seen: number[] = [];
  for (let i = 0; i < 4; i++) { assert.equal(nextElement(g), NUNCHAKU.elements[i % 3]); g.toolReadyAt = 0; g.fistRecoverUntil = 0; g.lastUpdateNow = clock.t; g.brawlerTool('nunchaku', clock.t); seen.push(g.nunchaku.crescents.reduce((a: any, c: any) => c.seq > a.seq ? c : a).el); g.nunchaku.idle = 0; frame(g, clock); }
  assert.deepEqual(seen, [0, 1, 2, 0]);
  for (const t of [1, 2, 3]) {
    const T = NUNCHAKU.tiers[t], a = arena(), e = a.g.enemies[0], now = a.clock.t;
    elementTouch(a.g, e, 0, t, 50, 40, 1, now); assert.equal(e.glyphBurn.dps, Math.round(40 * NUNCHAKU.burnShare)); assert.equal(e.glyphBurn.until, now + T.burn * 1000);
    let frost = 0; a.g.sweepFreezeHit = (_: any, n: number) => { frost = n; return false; }; elementTouch(a.g, e, 1, t, 50, 40, .5, now); assert.equal(frost, T.frost * .5);
    e.x = 16; const x0 = e.x; elementTouch(a.g, e, 2, t, 50, 40, 1, now); assert.ok(Math.abs((x0 - e.x) - T.pull) < 1e-6, `pulled ${x0 - e.x}`); assert.ok(pullMeterOf(e) > 0, 'Encumbered fills');
    e.x = 10.8; elementTouch(a.g, e, 2, t, 50, 40, 1, now); assert.ok(e.x >= 10 + NUNCHAKU.crescent.keep - 1e-6 && e.x < 10.8, `never nearer than keep: ${e.x}`);
    const boss = Object.assign(a.g.enemies[0], { boss: true, x: 16 }); elementTouch(a.g, boss, 2, t, 50, 40, 1, now); assert.equal(boss.x, 16, 'a boss holds');
  }
});

test('crescents: from a fixed pool, through a bounded number of foes, stopped by walls', () => {
  const { g, clock } = arena({ foes: 9, foeAt: 2 }); frame(g, clock); nunchakuState(g).links = 16; const pool = g.nunchaku.crescents;
  for (let i = 0; i < 40; i++) { g.toolReadyAt = 0; g.fistRecoverUntil = 0; g.nunchaku.idle = 0; g.lastUpdateNow = clock.t; g.brawlerTool('nunchaku', clock.t); frame(g, clock); }
  assert.equal(g.nunchaku.crescents, pool); assert.equal(pool.length, NUNCHAKU.crescent.pool);
  for (const c of pool) assert.ok(c.n <= NUNCHAKU.crescent.pierce && c.ids.length === NUNCHAKU.crescent.pierce);
  // a wall stops one
  const w = arena({ foes: 0 }); frame(w.g, w.clock); nunchakuState(w.g).links = 5; for (let x = 12; x < 32; x++) w.g.map.tiles[10 * 32 + x].blocked = true;
  w.g.toolReadyAt = 0; w.g.lastUpdateNow = w.clock.t; w.g.brawlerTool('nunchaku', w.clock.t, { x: 1, y: 0 }); assert.equal(crescents(w.g).length, 1); run(w.g, w.clock, 300); assert.equal(crescents(w.g).length, 0);
});

test('Prismatic Burst: every third landed press when awakened, linked or not; no fan of shots', () => {
  for (const withFists of [true, false]) {
    const { g, clock } = arena({ awakenedTool: true, withFists }), shots = g.projectiles.length; let bursts = 0;
    for (let i = 0; i < 6; i++) { g.toolReadyAt = 0; g.fistRecoverUntil = 0; g.lastUpdateNow = clock.t; g.brawlerTool('nunchaku', clock.t); bursts += g.effects.filter((f: any) => f.kind === 'nunchaku-burst').length; frame(g, clock); }
    assert.equal(bursts, 2, `withFists ${withFists}`); assert.equal(g.projectiles.length, shots, 'no awakened fan');
  }
  const { g, clock } = arena(); for (let i = 0; i < 6; i++) { g.toolReadyAt = 0; g.fistRecoverUntil = 0; g.lastUpdateNow = clock.t; g.brawlerTool('nunchaku', clock.t); frame(g, clock); }
  assert.equal(g.effects.some((f: any) => f.kind === 'nunchaku-burst'), false, 'not awakened: none');
});

test('the Echo backswing: mirrored copies at their shares, carrying the element (frost halved), never linking', () => {
  const { g, clock } = arena({ toolGlyphs: ['echo'] }); frame(g, clock); nunchakuState(g).links = 5; g.nunchaku.el = 1; g.toolReadyAt = 0; g.lastUpdateNow = clock.t;
  g.brawlerTool('nunchaku', clock.t); const main = g.effects.filter((f: any) => f.kind === 'nunchaku').pop();
  const k = g.nunchaku.strikes.find((q: any) => q.on); assert.ok(k && k.echo && k.el === 1 && k.side === -g.nunchaku.side, 'a mirrored copy waits');
  const links = g.nunchaku.links; run(g, clock, 300);
  const copy = g.effects.find((f: any) => f.kind === 'nunchaku' && f.echo) || null;
  assert.ok(g.nunchaku.crescents.some((c: any) => c.echo && c.el === 1 && c.frost === NUNCHAKU.echo.frost), 'the copy looses its own frost crescent');
  assert.equal(k.damage, Math.max(1, Math.round(main.damage * .6)) || k.damage); assert.ok(copy === null || copy.echo === true);
  assert.ok(g.nunchaku.links <= links, 'copies never add links');
});

test('Chromatic Torrent: tier 1 or more; fills with Gathered Breath; perfect x1.5; spends links, ends the chain, no rhythm stacks; Rapid Reload', () => {
  const hold = (links: number, until: (g: any) => boolean, glyphs: string[] = [], max = 400) => {
    const { g, clock } = arena({ toolGlyphs: glyphs }); next(g, clock, 'attack'); run(g, clock, 150); nunchakuState(g).links = links; g.fistRhythm = null; g.toolReadyAt = 0;
    frame(g, clock, 'tool', 'tool'); let n = 0; while (!until(g) && n++ < max) frame(g, clock, null, 'tool');
    const view = torrentCharge(g) && { ...torrentCharge(g) }, H = { ...g.nunchaku.hold }; frame(g, clock); return { g, clock, view, H };
  };
  const fresh = (g: any) => g.nunchaku.crescents.filter((c: any) => c.on && c.rr > 0);
  { const { g } = hold(2, () => false, [], 60); assert.equal(linkTier(g.nunchaku.links), 0); assert.equal(fresh(g).length, 0, 'tier 0: nothing'); assert.ok(g.nunchaku.links >= 2, 'nothing spent'); } // 2 + the press's own link: still tier 0
  { const { g } = hold(5, () => false, [], 20); assert.equal(fresh(g).length, 0, 'too short (not armed): nothing'); }
  const perfect = hold(5, (g) => !!torrentCharge(g)?.perfect);
  { const { g, view } = perfect; assert.ok(view.perfect && view.armed); const c = fresh(g); assert.equal(c.length, 3); assert.deepEqual(c.map((q: any) => q.el).sort(), [0, 1, 2]);
    assert.match(g.message, /Perfect Timing/); assert.equal(g.nunchaku.links, 0, 'spent'); assert.equal(g.fistCombo, null, 'the chain ends'); assert.equal(g.fistRhythm, null, 'no rhythm stacks');
    assert.ok(c.every((q: any) => q.rr === c[0].rr), 'one charged release (Rapid Reload counts it once)'); }
  const late = hold(5, (g) => { const H = g.nunchaku.hold; return H.on && (H.t - NUNCHAKU.torrent.grace) / H.scale > torrentWindow(g)[1] + .1; });
  { const p = fresh(perfect.g)[0].damage, l = fresh(late.g)[0].damage; assert.match(late.g.message, /Chromatic Torrent!$/); assert.ok(Math.abs(p / l - NUNCHAKU.torrent.perfectMul) < .05, `${p} vs ${l}`); }
  { const t1 = fresh(perfect.g)[0].damage, t3 = fresh(hold(16, (g) => !!torrentCharge(g)?.perfect).g)[0].damage; assert.ok(t3 > t1, 'higher tier, more damage'); }
  // Gathered Breath (here in the nunchaku) shortens the Torrent's fill and the fists' charges alike
  const gb = hold(5, (g) => !!torrentCharge(g)?.perfect, ['gathered-breath']);
  assert.ok(gb.H.scale < 1, `chargeQuicken ${gb.H.scale}`); assert.ok(gb.H.t < perfect.H.t, `fills sooner: ${gb.H.t} < ${perfect.H.t}`);
  assert.ok(gb.g.chargeQuicken(IRON_FISTS.chargeTime) < 1, 'a fist charge fills sooner too');
  // a dodge, a cast or a punch thrown ends a held charge, keeping the links
  const { g, clock } = arena(); next(g, clock, 'attack'); run(g, clock, 150); nunchakuState(g).links = 6; g.toolReadyAt = 0; while (clock.t < g.fistRecoverUntil) frame(g, clock); frame(g, clock, 'tool', 'tool'); assert.equal(g.nunchaku.hold.on, true);
  g.player.castUntil = clock.t + 500; frame(g, clock, null, 'tool'); assert.equal(g.nunchaku.hold.on, false); assert.equal(g.nunchaku.links >= 6, true);
});

test('the Atlas Stone and the Sky Crash are not linked: a press is a plain slash and touches neither', () => {
  { const s0: any = { level: 15, seed: 'A' }; const { g, clock } = arena({ primary: atlasItem(s0) }); run(g, clock, 200);
    const A = g.atlas, before = A && JSON.stringify([A.launches, A.hunger, A.perfect, A.stone.mode, A.stone.spent, A.readyAt]);
    g.toolReadyAt = 0; g.lastUpdateNow = clock.t; assert.equal(g.brawlerTool('nunchaku', clock.t), true); frame(g, clock);
    assert.equal(g.atlas && JSON.stringify([g.atlas.launches, g.atlas.hunger, g.atlas.perfect, g.atlas.stone.mode, g.atlas.stone.spent, g.atlas.readyAt]), before, 'the stone untouched');
    assert.equal(g.nunchaku.links, 0); assert.equal(nunchakuTier(g), 0); }
  { const s0: any = { level: 15, seed: 'S' }; const { g, clock } = arena({ primary: skyHammerItem(s0) }); frame(g, clock); const K = hammerPools(g); K.senses.n = 3; K.senses.idle = 1;
    g.toolReadyAt = 0; g.lastUpdateNow = clock.t; assert.equal(g.brawlerTool('nunchaku', clock.t), true); const lost0 = g.enemies[0].hp; frame(g, clock);
    assert.ok(g.enemies[0].hp < lost0, 'the slash lands'); assert.ok(K.senses.idle > 1, `Heightened Senses not held by the nunchaku (idle ${K.senses.idle})`); }
});
