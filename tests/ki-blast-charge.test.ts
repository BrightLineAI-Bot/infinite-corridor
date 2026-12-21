// The Ki Blast item's charge tiers (Tim, 2026-12-21): a tap is one blast; held, short is two woven blasts, medium three, full a
// piercing Ki beam with three blasts circling it and a Ki shockwave round the Wayfarer. ki-blast.ts KI_BLAST_ITEM.charge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, shiftClocks } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { KI_BLAST_ITEM, kiBlastsCarried, kiTier, weaveOffset, liveKiCharged, drawKiCharge, drawKiRing } from '../src/ki-blast.ts';
import { assignPresetItem, setSlot, ensureSlots } from '../src/spell-slots.ts';
import { WEAPON_ARTS } from '../src/weapon-arts.ts';

const K = KI_BLAST_ITEM, C = K.charge, DT = .02;
const foe = (id: string, x: number, y: number, hp = 1e8) => Object.assign(createCombatant('rootBrute', x, y), { id, hp, maxHp: hp, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] });
function arena({ count = 20, foes = null as any } = {}) {
  const s: any = freshSave(); s.seed = 'KI-CHARGE'; s.level = 20; s.stats = { Might: 21, Finesse: 1, Focus: 1, Vigor: 1, Resolve: 1 };
  s.equipment.primary = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power: 10, tier: 'rare', affixes: [] };
  s.kiBlast = { v: 1, unlocked: true, granted: true }; s.consumables.kiBlast = count;
  ensureSlots(s); setSlot(s, 'a', 'item'); assignPresetItem(s, s.magicSkills.preset || 0, 'kiBlast');
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 40, height: 30, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1200 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes || [foe('foe', 13, 10)];
  return { s, g, clock: { t: 1000 } };
}
// One input: `press` consumes "spell" once; `hold` frames it stays held.
function input() { const I: any = { pressed: false, down: false, state: { x: 0, y: 0 }, consume: (a: string) => a === 'spell' && I.pressed ? (I.pressed = false, true) : false, held: (a: string) => a === 'spell' && I.down, reset: () => {} }; return I; }
const step = (g: any, clock: any, I: any, n: number) => { for (let i = 0; i < n; i++) { g.update(DT, I, clock.t); clock.t += DT * 1000; } };
// Press slot A, hold `secs`, let go; then let it all land.
function release(g: any, clock: any, secs: number, after = 80) {
  const I = input(); I.pressed = true; I.down = secs > 0; step(g, clock, I, Math.max(1, Math.round(secs / DT))); I.down = false; step(g, clock, I, after); return I;
}
const dealt = (g: any) => g.enemies.reduce((n: number, e: any) => n + (e.maxHp - e.hp), 0);
const HOLD = { tap: 0, short: C.grace + (C.short + C.medium) / 2, medium: C.grace + (C.medium + C.full) / 2, full: C.grace + C.full + .1 };

test('the table: thresholds, counts, weave, beam, orbit, shockwave and cost per tier are data; the weave flies the tap\'s range', () => {
  assert.ok(C.grace < C.grace + C.short && C.short < C.medium && C.medium < C.full && C.overdraw > 0);
  assert.equal(C.tiers.short.count, 2); assert.equal(C.tiers.medium.count, 3); assert.equal(C.orbit.count, 3);
  for (const t of ['short', 'medium']) assert.equal((C.tiers as any)[t].cost, 1, 'one Ki Blast a release at the short and medium tiers'); assert.equal((C.tiers as any).full.cost, 2, 'the full charge spends 2 (Tim, 2026-12-21)');
  assert.equal(C.weave.range, WEAPON_ARTS.kiShot.range); assert.equal(C.weave.speed, WEAPON_ARTS.kiShot.speed); assert.equal(C.blastRadius, WEAPON_ARTS.kiShot.radius);
  assert.ok(C.beam.pierce > 1 && C.shockwave.radius > 1 && C.shockwave.share > 0 && C.beam.share > 0);
  assert.equal(kiTier(0), 'tap'); assert.equal(kiTier(C.short), 'short'); assert.equal(kiTier(C.medium), 'medium'); assert.equal(kiTier(C.full), 'full');
});

test('a tap fires one Ki Blast; short fires two, medium three, full a beam with three orbiters and a shockwave; one spent each, two for the full', () => {
  { const { s, g, clock } = arena(); const I = input(); I.pressed = true; step(g, clock, I, 1); assert.equal(g.weaponArts.shots.filter((x: any) => x.on && x.kind === 'ki').length, 1, 'the tap'); assert.equal(kiBlastsCarried(s), 19); assert.equal(liveKiCharged(g), 0); }
  for (const [tier, weaves] of [['short', 2], ['medium', 3]] as const) {
    const { s, g, clock } = arena({ foes: [] }); const I = input(); I.pressed = true; I.down = true; step(g, clock, I, Math.round(HOLD[tier] / DT)); I.down = false; step(g, clock, I, 1);
    assert.equal(g.kiCharge.blasts.filter((b: any) => b.on && b.kind === 'weave').length, weaves, tier); assert.equal(kiBlastsCarried(s), 19, `${tier}: one spent`);
    assert.ok(!g.weaponArts?.shots?.some((x: any) => x.on), `${tier}: no tap shot`); assert.match(g.message, /Ki Blasts/);
  }
  { const { s, g, clock } = arena({ foes: [] }); const I = input(); I.pressed = true; I.down = true; step(g, clock, I, Math.round(HOLD.full / DT)); I.down = false; step(g, clock, I, 1);
    assert.equal(g.kiCharge.beams.filter((b: any) => b.on).length, 1); assert.equal(g.kiCharge.blasts.filter((b: any) => b.on && b.kind === 'orbit').length, 3); assert.equal(g.kiCharge.waves.filter((w: any) => w.on).length, 1);
    assert.equal(kiBlastsCarried(s), 18, 'full: two spent'); }
});

test('the cooldown follows each tier; a press inside it or with too few spends nothing; held to the end it releases itself', () => {
  const { s, g, clock } = arena({ foes: [] }); release(g, clock, HOLD.full, 2);
  assert.ok(Math.abs(g.kiBlastReadyAt - clock.t) <= C.tiers.full.cooldown * 1000 && g.kiBlastReadyAt - clock.t > (C.tiers.full.cooldown - .2) * 1000);
  release(g, clock, HOLD.short, 2); assert.equal(kiBlastsCarried(s), 18, 'inside the cooldown: nothing');
  step(g, clock, input(), Math.ceil(C.tiers.full.cooldown / DT)); release(g, clock, HOLD.short, 2); assert.equal(kiBlastsCarried(s), 17);
  // overdraw: held on past full + overdraw, the full charge goes by itself while the button is still down, once
  step(g, clock, input(), Math.ceil(C.tiers.short.cooldown / DT) + 2); const I = input(); I.pressed = true; I.down = true; step(g, clock, I, Math.round((C.grace + C.full + C.overdraw + .3) / DT));
  assert.equal(kiBlastsCarried(s), 15); assert.ok(g.kiCharge.beams[0].on || g.kiCharge.waves.some((w: any) => w.on)); step(g, clock, I, 200); assert.equal(kiBlastsCarried(s), 15, 'held on: no second charge');
  { const z = arena({ count: 0, foes: [] }); release(z.g, z.clock, HOLD.full, 2); assert.equal(liveKiCharged(z.g), 0); assert.equal(kiBlastsCarried(z.s), 0); }
});

test('the woven paths cross, stay smooth (bounded curvature, always forward) and reach the tap\'s range', () => {
  for (const n of [2, 3]) {
    const pts = (i: number) => { const out: number[][] = []; for (let s = 0; s <= C.weave.range + 1e-9; s += .02) out.push([s, weaveOffset(s, i, n)]); return out; };
    const paths = Array.from({ length: n }, (_, i) => pts(i));
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { let flips = 0; for (let k = 2; k < paths[a].length; k++) if (Math.sign(paths[a][k][1] - paths[b][k][1]) !== Math.sign(paths[a][k - 1][1] - paths[b][k - 1][1])) flips++; assert.ok(flips >= 2, `${n}: blasts ${a} and ${b} cross (${flips})`); }
    for (const P of paths) { let kmax = 0; for (let k = 1; k < P.length - 1; k++) { const [x0, y0] = P[k - 1], [x1, y1] = P[k], [x2, y2] = P[k + 1], ax = x1 - x0, ay = y1 - y0, bx = x2 - x1, by = y2 - y1, cross = ax * by - ay * bx, L = Math.hypot(ax, ay) * Math.hypot(bx, by) * Math.hypot(x2 - x0, y2 - y0); kmax = Math.max(kmax, 2 * Math.abs(cross) / L); }
      assert.ok(kmax < 3, `curvature ${kmax.toFixed(2)} per tile`); }
  }
  // in play: with nothing in the way each woven blast bursts at the tap's range ahead
  const { g, clock } = arena({ foes: [] }); const I = input(); I.pressed = true; I.down = true; step(g, clock, I, Math.round(HOLD.medium / DT)); I.down = false; step(g, clock, I, 1);
  const bs = g.kiCharge.blasts.filter((b: any) => b.on && b.kind === 'weave'); let lastS = 0, min = 1e9, max = -1e9; for (let i = 0; i < 60 && bs.some((b: any) => b.on); i++) { for (const b of bs) if (b.on) { lastS = b.s; const off = b.y - b.oy; min = Math.min(min, off); max = Math.max(max, off); } step(g, clock, I, 1); }
  assert.ok(Math.abs(lastS - C.weave.range) < .3, `range ${lastS}`); assert.ok(max - min > C.weave.amplitude, 'they swing to both sides');
});

test('the beam pierces several foes in a line, each once; foes in the shockwave are hit once, foes outside are not', () => {
  const line = [foe('a', 14, 10), foe('b', 16, 10), foe('c', 18, 10)], far = foe('far', 10, 22), side = foe('side', 10, 8);
  const { g, clock } = arena({ foes: [...line, far, side] }); const hits: Record<string, number> = {}; const ks = g.kiStrike.bind(g); g.kiStrike = (e: any, ...r: any[]) => { hits[e.id] = (hits[e.id] || 0) + 1; return ks(e, ...r); };
  const B = g.kiCharge; release(g, clock, HOLD.full, 120);
  for (const e of line) assert.ok(e.hp < e.maxHp, `${e.id} struck`);
  // the beam's hit ledger holds every foe once; the shockwave struck only `side` (within its radius) and never `far`
  assert.equal(far.hp, far.maxHp, 'outside the shockwave and off the line: untouched');
  assert.equal(hits.side, 1, 'inside the shockwave: once'); assert.equal(hits.a + hits.b + hits.c, 3, 'the beam: each foe in the line once (no shockwave reach)');
  void B;
});

test('a boss right next to her takes the shockwave, the beam and the orbiting blasts', () => {
  const boss = Object.assign(foe('boss', 11, 10), { boss: true, bodyRadius: .8 });
  const { g, clock } = arena({ foes: [boss] }); const src: string[] = []; const ks = g.kiStrike.bind(g), kb = g.kiBurstAt.bind(g);
  g.kiStrike = (e: any, p: number, now: number, stun: number, x: number, y: number, k: number) => { src.push(x === g.kiCharge.waves[0].x && y === g.kiCharge.waves[0].y ? 'wave' : 'beam'); return ks(e, p, now, stun, x, y, k); };
  g.kiBurstAt = (...r: any[]) => { src.push('blast'); return kb(...r); };
  release(g, clock, HOLD.full, 120);
  assert.equal(src.filter((x) => x === 'wave').length, 1); assert.equal(src.filter((x) => x === 'beam').length, 1); assert.equal(src.filter((x) => x === 'blast').length, 3, src.join());
});

test('a pause during a charge: the hold stands still and the cooldown is shifted; a dodge drops the charge, nothing spent', () => {
  const { s, g, clock } = arena({ foes: [] }); const I = input(); I.pressed = true; I.down = true; step(g, clock, I, Math.round((C.grace + C.short + .05) / DT));
  const held = g.kiCharge.hold.elapsed; shiftClocks(g, 30000); clock.t += 30000; // paused 30 s
  assert.equal(g.kiCharge.hold.elapsed, held); step(g, clock, I, 1); assert.ok(Math.abs(g.kiCharge.hold.elapsed - held - DT) < 1e-9, 'it resumes where it was');
  I.down = false; step(g, clock, I, 1); assert.equal(kiBlastsCarried(s), 19); assert.equal(g.kiCharge.blasts.filter((b: any) => b.on).length, 2, 'the short tier it reached');
  const ready = g.kiBlastReadyAt; shiftClocks(g, 5000); assert.equal(g.kiBlastReadyAt, ready + 5000, 'the cooldown is a pause-shifted clock');
  // a dodge mid-charge: dropped, nothing spent, and the button must be let go first
  const z = arena({ foes: [] }), J = input(); J.pressed = true; J.down = true; step(z.g, z.clock, J, 30); z.g.player.dodgeUntil = z.clock.t + 200; step(z.g, z.clock, J, 20);
  assert.equal(z.g.kiCharge.hold.on, false); J.down = false; step(z.g, z.clock, J, 5); assert.equal(kiBlastsCarried(z.s), 20);
});

test('balance: per release a full charge is a few taps; spammed 60 s (cooldowns wiped each frame) nothing grows and nothing is NaN', () => {
  const per: Record<string, number> = {};
  const holds: any = { ...HOLD, overdraw: C.grace + C.full + C.overdraw + .2 }; // HOLD.full lands in the perfect window; an overdraw never is perfect
  for (const tier of ['tap', 'short', 'medium', 'full', 'overdraw']) { const boss = Object.assign(foe('boss', 12, 10), { bodyRadius: .8, boss: true }); const { g, clock } = arena({ foes: [boss] }); release(g, clock, holds[tier], 150); per[tier] = dealt(g); if (tier === 'full') assert.match(g.message, /perfect/); }
  const r = (k: string) => per[k] / per.tap; console.log(`ki charge per release vs tap: short ${r('short').toFixed(2)} medium ${r('medium').toFixed(2)} full perfect ${r('full').toFixed(2)} full ${r('overdraw').toFixed(2)}`);
  assert.ok(Math.abs(r('short') - 2) < .05); assert.ok(Math.abs(r('medium') - 3) < .05);
  const full = C.shockwave.share + C.beam.share + C.orbit.count * C.orbit.share; assert.ok(Math.abs(r('overdraw') - full) < .05, `full ${r('overdraw')} vs ${full}`); assert.ok(r('full') > r('overdraw') && r('full') < 5, 'a full charge stays reasonable');
  // spam: every tier in turn, the cooldown wiped each frame, a crowd round her
  const crowd = Array.from({ length: 12 }, (_, i) => foe(`c${i}`, 10 + Math.cos(i) * 3, 10 + Math.sin(i) * 3, 1e12));
  const { g, clock } = arena({ count: 99, foes: crowd }); const I = input(); let maxLive = 0; const order = [HOLD.tap, HOLD.short, HOLD.medium, HOLD.full];
  for (let f = 0, k = 0, left = 0; f < 3000; f++) { g.kiBlastReadyAt = 0; g.save.consumables.kiBlast = 99;
    if (left <= 0) { I.pressed = true; I.down = true; left = Math.max(1, Math.round(order[k++ % 4] / DT)); } else if (--left <= 0) I.down = false;
    g.update(DT, I, clock.t); clock.t += DT * 1000; maxLive = Math.max(maxLive, liveKiCharged(g)); }
  assert.ok(maxLive <= C.pools.blasts + C.pools.beams + C.pools.waves); assert.equal(g.kiCharge.blasts.length, C.pools.blasts); assert.equal(g.kiCharge.beams.length, C.pools.beams); assert.equal(g.kiCharge.waves.length, C.pools.waves);
  for (const e of crowd) assert.ok(Number.isFinite(e.hp), 'no NaN');
  for (const q of [...g.kiCharge.blasts, ...g.kiCharge.beams]) assert.ok(Number.isFinite(q.x ?? q.s) && Number.isFinite(q.s));
});

test('drawn in both motion modes: the woven blasts, the beam, its orbiters, the shockwave and the charge ring', () => {
  const calls = { arc: 0, stroke: 0 }; const ctx: any = new Proxy({}, { get: (_t, k) => k === 'arc' ? () => calls.arc++ : k === 'stroke' ? () => calls.stroke++ : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|fill|closePath)$/.test(k) ? () => {} : undefined, set: () => true });
  const toScreen = (q: any) => [q.x * 32, q.y * 32];
  for (const still of [false, true]) {
    const { g, clock } = arena({ foes: [] }); g.presentation = { reduceMotion: still };
    const I = input(); I.pressed = true; I.down = true; step(g, clock, I, Math.round(HOLD.full / DT)); calls.arc = 0; drawKiRing(ctx, g, toScreen, 32, 1); assert.ok(calls.arc > 3, 'the ring');
    I.down = false; step(g, clock, I, 3); assert.ok(drawKiCharge(ctx, g, toScreen, 32, 1) >= 5, 'beam, three orbiters and the wave');
  }
});
