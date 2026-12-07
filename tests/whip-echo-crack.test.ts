// The Driver's Whip crack, follow-up to release 1185 (Tim, 2026-12-06): an Echo copy of the whip cracks at its tip the same way
// (DRIVERS_WHIP.crack: radius, share of the copy's own hit, the sweet spot, maxFoes, no stagger as an Echo, the flash), and a
// crack of her own lash (since 2026-12-07 not an Echo copy's) that lands on the sweet spot gives the view a small shake through the game's existing screen shake (game.spinoShake,
// renderer.ts shakeOffset), none with Options → Screen shake off, Reduce motion or Safe mode, and none off the sweet spot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIVERS_WHIP, whipItem, lashTouches } from '../src/drivers-whip.ts';
import { echoPlan, hostLoadout } from '../src/glyphs.ts';
import { shakeOffset, shakeQuiet } from '../src/spino-rex.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';

const DT = .02, C = DRIVERS_WHIP.crack, S = DRIVERS_WHIP.lash;
function arena(foes: number[][] = [], glyphs: (string | null)[] = [null, null, null], presentation: any = { screenShake: true }) {
  const s: any = freshSave(); s.seed = 'WHIP-ECHO-CRACK'; s.level = 15; s.equipment.primary = whipItem(s); s.equipment.primary.glyphs = glyphs.slice();
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.presentation = presentation;
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', fx, fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any) => g.primaryAttack(clock.t, { x: 1, y: 0 });
const echoCopy = (g: any, clock: any, share: number) => g.primaryStrike(clock.t, null, { share }); // the exact call tickGlyphs makes for a queued Echo copy
const lost = (e: any) => 1e7 - e.hp;
const place = (e: any, x: number, y: number) => { e.x = x - .5; e.y = y - .45; };
function tipOf() { const { g, clock } = arena(); press(g, clock); const L = g.whipLashes.lashes.find((q: any) => q.on); return { x: L.xs[L.n - 1], y: L.ys[L.n - 1], L }; }
function spyCrack(g: any) { const log: any[] = []; const own = g.whipCrackBlow.bind(g); g.whipCrackBlow = (e: any, amount: number, ...rest: any[]) => { log.push({ id: e.id, amount, echo: rest[3], at: rest[0] }); return own(e, amount, ...rest); }; return log; }
function spyLash(g: any) { const log: any[] = []; const own = g.meleeHitFoe.bind(g); g.meleeHitFoe = (e: any, H: any, ...rest: any[]) => { log.push({ id: e.id, base: H.base, echo: H.isEcho }); return own(e, H, ...rest); }; return log; }
const shaking = (g: any, now: number) => { const o = shakeOffset(g.spinoShake, now, shakeQuiet(g.presentation)); return Math.hypot(o.x, o.y) > 0; };
// Whether the view shakes at any moment of the shake's window (the wave can pass through zero at a single instant).
const shookAround = (g: any, from: number) => { for (let t = from; t < from + C.shakeMs; t += 7) if (shaking(g, t)) return true; return false; };

test('the shake lives in the crack table, small and brief', () => {
  assert.ok(Object.isFrozen(C));
  assert.ok(C.shake > 0 && C.shake <= .25, 'small: about a pixel or two (renderer amplitude 9 px × power)');
  assert.ok(C.shakeMs > 0 && C.shakeMs <= 200, 'brief');
});

test('an Echo glyph\'s copy of a lash cracks at its tip, as an Echo, its crack the same share of the copy\'s own hit', () => {
  const t = tipOf();
  for (const glyphs of [['echo', null, null], ['echo', 'echo', null]]) {
    const { s, g, clock } = arena([[0, 0]], glyphs), cracks = spyCrack(g), lashes = spyLash(g); place(g.enemies[0], t.x - .25, t.y);
    const plan = echoPlan(hostLoadout(s, 'melee'))!; assert.equal(plan.copies.length, glyphs.filter(Boolean).length);
    press(g, clock); idle(g, clock, Math.ceil((plan.copies[plan.copies.length - 1].delay / 1000 + S.unfurl) / DT) + 3);
    assert.equal(cracks.length, 1 + plan.copies.length, `${glyphs}: the lash's crack and one for each Echo copy`);
    assert.equal(cracks[0].echo, false); assert.ok(cracks.slice(1).every((q) => q.echo === true), 'each copy\'s crack is an Echo\'s');
    for (let i = 0; i < plan.copies.length; i++) assert.ok(Math.abs(cracks[i + 1].amount - cracks[0].amount * plan.copies[i].share) < 1e-9, `copy ${i + 1}: the crack at the copy's share (${plan.copies[i].share})`);
    // each crack is `share` of its own lash's hit (H.base: the copy's hit, its Echo share already in)
    const echoHits = lashes.filter((q) => q.echo), ownHit = lashes.find((q) => !q.echo)!;
    assert.equal(echoHits.length, plan.copies.length, 'the sweet-spot foe takes each copy\'s lash');
    assert.ok(Math.abs(cracks[0].amount - ownHit.base * C.share) < 1e-9);
    for (let i = 0; i < echoHits.length; i++) assert.ok(Math.abs(cracks[i + 1].amount - echoHits[i].base * C.share) < 1e-9, 'the same share of the copy\'s hit');
  }
});

test('an Echo copy\'s crack: the sweet spot takes the copy\'s hit and its crack, missed-by-the-S the crack alone, no stagger, bounded to maxFoes', () => {
  const t = tipOf(), { g, clock } = arena([[0, 0], [0, 0], [0, 0]]), [sweet, close, missed] = g.enemies, cracks = spyCrack(g);
  place(sweet, t.x - .25, t.y); place(close, 10.5 + 1.2, t.y); place(missed, t.x + .75, t.y + .35);
  assert.ok(lashTouches(t.L, sweet.x + .5, sweet.y + .45) && lashTouches(t.L, close.x + .5, close.y + .45) && !lashTouches(t.L, missed.x + .5, missed.y + .45));
  echoCopy(g, clock, 1); idle(g, clock, Math.ceil(S.unfurl / DT) + 2); // a full-share copy (Afterimage's resonance) for whole-point damage
  assert.deepEqual(cracks.map((q) => q.id).sort(), ['foe-0', 'foe-2'], 'the sweet spot and the foe by the tip');
  assert.ok(cracks.every((q) => q.echo === true));
  assert.ok(g.enemies.every((e: any) => !(e.hitStun > 0)), 'an Echo copy staggers nothing');
  assert.ok(lost(missed) > 0 && Math.abs(lost(sweet) - lost(close) - lost(missed)) <= 1, `sweet = hit + crack (${lost(sweet)} = ${lost(close)} + ${lost(missed)})`);
  assert.ok(Math.abs(lost(missed) - lost(close) * C.share) <= 1, `the crack ~${C.share} of the copy's hit (${lost(missed)} of ${lost(close)})`);
  const L = g.whipLashes.lashes.find((q: any) => q.on && q.cracked); assert.equal(L.hit.isEcho, true); assert.equal(L.sweet, 1); assert.equal(L.cn, 2);
  // maxFoes per copy's crack
  const b = arena(Array.from({ length: 12 }, () => [0, 0])), bl = spyCrack(b.g); b.g.enemies.forEach((e: any, i: number) => place(e, t.x + .4 * Math.cos(i), t.y + .4 * Math.sin(i)));
  echoCopy(b.g, b.clock, .5); idle(b.g, b.clock, 10); assert.equal(bl.length, C.maxFoes);
});

test('the sweet spot shakes the view a little through the existing screen shake; Screen shake off, Reduce motion or Safe mode: none', () => {
  const t = tipOf();
  const run = (presentation: any, at: number[]) => { const { g, clock } = arena([[0, 0]], [null, null, null], presentation); place(g.enemies[0], at[0], at[1]); const before = g.spinoShake; press(g, clock); const t0 = clock.t; idle(g, clock, Math.ceil(S.unfurl / DT) + 1); return { g, clock, t0, before, L: g.whipLashes.lashes.find((q: any) => q.on) }; };
  const on = run({ screenShake: true }, [t.x - .25, t.y]);
  assert.equal(on.L.sweet, 1, 'the setup: the sweet spot');
  assert.ok(on.g.spinoShake && Math.abs(on.g.spinoShake.power - C.shake) < 1e-12, 'the shake at the table\'s power');
  assert.ok(Math.abs(on.g.spinoShake.until - on.g.spinoShake.at - C.shakeMs) < 1e-9, 'for the table\'s time');
  assert.ok(shookAround(on.g, on.g.spinoShake.at), 'drawn: the view moves');
  const peak = (() => { let m = 0; for (let k = 0; k < 400; k++) { const o = shakeOffset(on.g.spinoShake, on.g.spinoShake.at + k * .25, false); m = Math.max(m, Math.hypot(o.x, o.y)); } return m; })();
  assert.ok(peak > 0 && peak <= 2.5, `small (${peak.toFixed(2)} px at most)`);
  assert.ok(!shaking(on.g, on.g.spinoShake.until + 1), 'and over');
  // the default settings (screenShake on) shake too
  const dflt = run({}, [t.x - .25, t.y]); assert.ok(dflt.g.spinoShake && shookAround(dflt.g, dflt.g.spinoShake.at));
  for (const quiet of [{ screenShake: false }, { screenShake: true, reduceMotion: true }, { screenShake: true, safeMode: true }]) {
    const r = run(quiet, [t.x - .25, t.y]); assert.equal(r.L.sweet, 1, 'still the sweet spot');
    assert.equal(r.g.spinoShake, r.before, `${JSON.stringify(quiet)}: no shake written`);
    for (let k = 0; k < C.shakeMs; k += 7) assert.ok(!shaking(r.g, r.t0 + k + S.unfurl * 1000), `${JSON.stringify(quiet)}: the view keeps still`);
  }
});

test('off the sweet spot no shake: a crack alone (the S missed), the S alone (nearer the hand), or no foe', () => {
  const t = tipOf();
  for (const [label, at] of [['crack alone', [t.x + .75, t.y + .35]], ['the S alone', [10.5 + 1.2, t.y]], ['no foe', null]] as const) {
    const { g, clock } = arena(at ? [[0, 0]] : []), cracks = spyCrack(g), lashes = spyLash(g); if (at) place(g.enemies[0], at[0], at[1]);
    const before = g.spinoShake; press(g, clock); idle(g, clock, 30);
    const L = g.whipLashes.lashes.find((q: any) => q.on); assert.equal(L.sweet, 0, label);
    if (label === 'crack alone') assert.ok(cracks.length === 1 && lashes.length === 0, 'the setup');
    if (label === 'the S alone') assert.ok(cracks.length === 0 && lashes.length === 1, 'the setup');
    assert.equal(g.spinoShake, before, `${label}: no shake`);
  }
});

test('an Echo copy\'s sweet spot does not shake (Tim, 2026-12-07: only her own lash); a stronger shake already running is never weakened', () => {
  const t = tipOf(), { g, clock } = arena([[0, 0]]); place(g.enemies[0], t.x - .25, t.y); const before = g.spinoShake;
  echoCopy(g, clock, .5); idle(g, clock, Math.ceil(S.unfurl / DT) + 1);
  const L = g.whipLashes.lashes.find((q: any) => q.on && q.cracked); assert.equal(L.hit.isEcho, true); assert.equal(L.sweet, 1, 'the copy hit the sweet spot');
  assert.equal(g.spinoShake, before, 'the copy\'s sweet spot writes no shake');
  const b = arena([[0, 0]]); place(b.g.enemies[0], t.x - .25, t.y); const big = { at: b.clock.t, until: b.clock.t + 5000, power: .8 }; b.g.spinoShake = big;
  press(b.g, b.clock); idle(b.g, b.clock, Math.ceil(S.unfurl / DT) + 1);
  assert.equal(b.g.spinoShake, big); assert.equal(big.power, .8); assert.equal(big.until, 1000 + 5000, 'a roar\'s shake stands');
  // a weaker running one is lifted to the crack's, in place (no new record)
  const c = arena([[0, 0]]); place(c.g.enemies[0], t.x - .25, t.y); const small = { at: c.clock.t, until: c.clock.t + 5000, power: .05 }; c.g.spinoShake = small;
  press(c.g, c.clock); idle(c.g, c.clock, Math.ceil(S.unfurl / DT) + 1);
  assert.equal(c.g.spinoShake, small); assert.equal(small.power, C.shake);
});

test('at the fastest real cadence (its own cooldown), every Echo copy cracks: a lash and two copies a press, none lost from the pool', () => {
  const t = tipOf(), { g, clock } = arena([[0, 0]], ['echo', 'echo', null]), log = spyCrack(g); place(g.enemies[0], t.x - .25, t.y);
  let presses = 0;
  for (let i = 0; i < 10 / DT; i++) { const ready = g.player.attackReadyAt || 0; press(g, clock); if ((g.player.attackReadyAt || 0) !== ready) presses++; frame(g, clock); g.enemies[0].hp = 1e7; place(g.enemies[0], t.x - .25, t.y); } // a press whenever its cooldown allows
  idle(g, clock, 40);
  assert.ok(presses > 10, `${presses} presses`);
  assert.equal(log.filter((q) => !q.echo).length, presses, 'a crack a lash');
  assert.equal(log.filter((q) => q.echo).length, presses * 2, 'and one for each of its two Echo copies');
});

test('bounded: 60 s of lashes and their Echo copies, cooldowns wiped each frame, foes packed round the tip: finite, pooled, one shake record', () => {
  const t = tipOf(), R = Math.hypot(t.x - 10.5, t.y - 10.45), { g, clock } = arena(Array.from({ length: 16 }, () => [0, 0]), ['echo', 'echo', null]), log = spyCrack(g);
  let rec: any = undefined;
  for (let i = 0; i < 60 / DT; i++) {
    g.player.attackReadyAt = 0; const a = i * .3; if (i < 30 / DT || i % 8 === 0) g.primaryAttack(clock.t, { x: Math.cos(a), y: Math.sin(a) }); frame(g, clock); // every frame (the pool's worst), then every 8th so copies live to crack
    g.enemies.forEach((e: any, j: number) => { e.hp = 1e7; e.dead = false; const b = a + j * Math.PI / 8; place(e, 10.5 + Math.cos(b) * R, 10.45 + Math.sin(b) * R); }); // a ring round the tip's reach: every lash's tip finds foes
    Object.assign(g.player, { x: 10, y: 10, hp: Math.max(1, g.player.hp) });
    assert.ok(g.whipLashes.lashes.length === S.pool && g.whipLashes.lashes.every((L: any) => L.cn <= C.maxFoes && [L.tx, L.ty, L.crackAge].every(Number.isFinite)));
    assert.ok((g.glyphTimers || []).length <= 64, 'Echo copies queued are bounded');
    if (g.spinoShake) { if (rec === undefined) rec = g.spinoShake; assert.equal(g.spinoShake, rec, 'the shake record is reused'); assert.ok([g.spinoShake.at, g.spinoShake.until, g.spinoShake.power].every(Number.isFinite)); }
  }
  assert.ok(log.some((q) => q.echo) && log.some((q) => !q.echo), 'both the lashes and their copies cracked');
  assert.ok(log.every((q) => Number.isFinite(q.amount) && q.amount > 0));
  assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp)));
});
