// Afterimage punches (Tim, 2026-11-29: "punch, echo echo, punch, echo echo, uppercut, echo echo, kick, echo echo"): each Echo
// glyph in the Iron Fists adds one afterimage copy of every step, landing just after it, at the Echo's share; an Echo copy (no new
// hit), drawn fainter, from a bounded count. brawler-spells.ts FIST_AFTERIMAGE; game.ts fistAfterimages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { FIST_AFTERIMAGE, drawBrawler } from '../src/brawler-spells.ts';
import { GLYPHS } from '../src/glyphs.ts';

const A = FIST_AFTERIMAGE, DT = .02;
function arena(echoes: number, awakened = false) {
  const s: any = freshSave(); s.seed = 'FIST-ECHO'; s.level = 15;
  s.equipment.primary = { id: 'primary-if-test', name: 'Iron Fists', slot: 'primary', power: 10, property: 'brawler', tier: 'relic', affixes: [], glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, 3), ...(awakened ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 30, height: 30, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 900 }, (_, i) => ({ x: i % 30, y: Math.floor(i / 30), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('ashling', 11, 10.2), { id: 'foe', hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
  return { g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any, pressed: string[] = []) => { const used = new Set(); g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => pressed.includes(k) && !used.has(k) && (used.add(k), true), held: () => false }, clock.t); clock.t += DT * 1000; };
function punch(g: any, clock: any) { const seen = new Set(g.effects.map((e: any) => e.id)); frame(g, clock, ['attack']); let made: any[] = []; for (let i = 0; i < 6; i++) { frame(g, clock); for (const e of g.effects) if (!seen.has(e.id)) { seen.add(e.id); made.push({ ...e }); } } for (let i = 0; i < 20; i++) frame(g, clock); return made; }

test('the table: data numbers, the copies land just after the blow, bounded', () => {
  assert.ok(A.firstMs > 0 && A.firstMs < 150 && A.gapMs > 0 && A.gapMs < 150); assert.ok(A.perStep >= 3 && A.maxLive >= A.perStep * 2 && A.maxLive <= 24);
  assert.deepEqual([...A.shares], [.5, .25, .15], 'Tim, 2026-11-29: 50%, 25%, 15%'); assert.ok(A.alpha > 0 && A.alpha < 1);
  assert.match(GLYPHS.echo.text.melee, /\w/);
});

test('none, one, two, three Echo glyphs: that many afterimages of each step, each a little later, at the Echo share; no new hit', () => {
  for (const n of [0, 1, 2, 3]) {
    const { g, clock } = arena(n), made = punch(g, clock), blow = made.find((e) => !e.fistEcho && /fist|uppercut|kick/.test(e.kind)), copies = made.filter((e) => e.fistEcho);
    assert.ok(blow, `the punch (${n})`); assert.equal(copies.length, n, `${n} Echo glyphs: ${n} afterimages`);
    copies.forEach((c, i) => { assert.equal(c.echo, true); assert.equal(c.kind, blow.kind); assert.ok(Math.abs(c.delay - (A.firstMs + A.gapMs * i) / 1000) < DT + 1e-9 || c.delay <= (A.firstMs + A.gapMs * i) / 1000, 'later each'); assert.ok(c.damage < blow.damage && c.damage > 0); assert.ok(Math.abs(c.damage - Math.max(1, Math.round(blow.damage * A.shares[i]))) <= 1, `copy ${i + 1}: ${c.damage} of ${blow.damage}`); assert.equal(c.rr, undefined); assert.equal(c.onBeat, undefined); assert.equal(c.stun, 0); });
  }
});

test('every step has its copies, the awakened kick too; they strike the foe after the blow', () => {
  const { g, clock } = arena(2, true), kinds: string[] = [];
  for (let k = 0; k < 4; k++) { const before = 1e7 - g.enemies[0].hp, made = punch(g, clock); kinds.push(...made.filter((e) => e.fistEcho).map((e) => e.kind)); assert.ok(1e7 - g.enemies[0].hp > before); }
  for (const kind of ['iron-fist', 'fist-uppercut', 'fist-kick']) assert.ok(kinds.includes(kind), kind);
  assert.equal(kinds.length, 8, 'two a step, four steps');
});

test('an afterimage builds no on-hit effect (landHit is for new hits) and is drawn fainter, only once it lands', () => {
  const { g, clock } = arena(1); let hits = 0; const lh = g.landHit.bind(g); g.landHit = (...a: any[]) => { if (a[3]?.fistEcho) hits++; return lh(...a); };
  punch(g, clock); assert.equal(hits, 0);
  const alphas: number[] = []; const ctx = new Proxy({}, { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { if (k === 'globalAlpha') alphas.push(v); o[k] = v; return true; } });
  const fx = { id: 'x', kind: 'iron-fist', brawler: true, x: 10, y: 10, life: .25, radius: 1, delay: .05, fistEcho: true, echo: true };
  g.effects = [fx]; drawBrawler(ctx, g, (q: any) => [q.x, q.y], 32, 0); assert.ok(!alphas.some((a) => a > 0 && a !== 1), 'waiting: not drawn');
  fx.delay = 0; alphas.length = 0; drawBrawler(ctx, g, (q: any) => [q.x, q.y], 32, 0); assert.ok(alphas.some((a) => a > 0 && a <= A.alpha + 1e-9), 'fainter');
});

test('bounded: a minute of punches every frame with three Echo glyphs never holds more than maxLive afterimages', () => {
  const { g, clock } = arena(3, true); let most = 0;
  for (let i = 0; i < 3000; i++) { g.fistRecoverUntil = 0; frame(g, clock, i % 2 ? ['attack'] : []); const live = g.effects.filter((e: any) => e.fistEcho).length; most = Math.max(most, live); assert.ok(live <= A.maxLive); g.enemies[0].hp = 1e7; }
  assert.ok(most >= A.perStep, `copies were made (${most})`); assert.ok(g.effects.length < 100);
});
