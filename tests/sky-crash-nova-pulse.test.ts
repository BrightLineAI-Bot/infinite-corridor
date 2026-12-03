// The Sky Crash's afterimage novas take the pulse route (follow-up, 2026-12-03): each foe a nova strikes takes the hammer's
// glyphs as Echo strikes and the on-hit Echoes (a source that is not melee), through the shared pulse gate (sky-hammer.ts
// pulseGate, the Atlas Stone's too) on the novas' own table (SKY_HAMMER.pulse); a striking nova throws one Volatile burst
// (Comet: PULSE_COMET). The crater blow and the spears are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKY_HAMMER, skyHammerItem, pulseGate, refillPulse, novaProc, PULSE_COMET, hammerPools } from '../src/sky-hammer.ts';
import { ATLAS, pulseProc } from '../src/atlas-stone.ts';
import { isMeleeSource } from '../src/hit-cast-passives.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const DT = .02, H = SKY_HAMMER, P = SKY_HAMMER.pulse;
function arena({ glyphs = ['echo', 'echo', null] as any[], foes = [[1.2, 0], [-1, .2]] as number[][] } = {}) {
  const s: any = freshSave(); s.seed = 'SKY-NOVA'; s.level = 15;
  s.equipment.primary = { ...skyHammerItem(s, 0), tier: 'relic', glyphs };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], unique: true }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any) => { g.attackAction = null; return g.primaryAttack(clock.t, { x: 1, y: 0 }); };
// One slam and its two afterimages (each makes a nova round her), run out.
const slamAll = (g: any, clock: any) => { press(g, clock); idle(g, clock, Math.ceil((H.slam.windupMs + H.echoes.firstMs + H.echoes.gapMs * 2) / 1000 / DT) + 4); };
function lands(g: any) { const log: any[] = []; const own = g.landHit.bind(g); g.landHit = (e: any, a: number, now: number, src: any) => { if (src?.hammerNova) log.push({ id: e.id, melee: isMeleeSource(src) }); return own(e, a, now, src); }; return log; }

test('one shared gate: a per-foe icd and a refilled budget; the stone and the novas each on their own table and budget', () => {
  assert.ok(Object.isFrozen(P) && Object.isFrozen(P.volatile) && Object.isFrozen(PULSE_COMET), 'data tables');
  assert.ok(P.icd < ATLAS.pulse.icd && P.icd * 1000 < H.echoes.gapMs, 'the second afterimage\'s nova may proc on the same foe');
  const K: any = { budget: 2 }, at = new WeakMap(), e = { id: 'a' }, f = { id: 'b' }, h = { id: 'c' };
  assert.equal(pulseGate(K, P, at, e, 0), true); assert.equal(pulseGate(K, P, at, e, P.icd * 1000 - 1), false, 'inside its icd');
  assert.equal(pulseGate(K, P, at, f, 0), true); assert.equal(pulseGate(K, P, at, h, 0), false, 'the budget is spent'); assert.equal(K.budget, 0);
  refillPulse(K, P, .5); assert.equal(K.budget, P.perSecond * .5); refillPulse(K, P, 99); assert.equal(K.budget, P.burst, 'saved up to `burst`');
  assert.equal(pulseGate(null, P, at, e, 0), false); assert.equal(pulseGate(K, P, at, null, 0), false);
  // the two weapons never share a budget or an icd
  const { g } = arena(); g.atlas = null; g.skyHammer = null; hammerPools(g); const x = { id: 'x' };
  assert.equal(novaProc(g, x, 1000), true); assert.equal(pulseProc(g, x, 1000), false, 'no stone: no atlas budget'); assert.equal(g.skyHammer.budget, P.burst - 1);
  const src = readFileSync('src/atlas-stone.ts', 'utf8'); assert.match(src, /export const pulseProc = \(game, e, now\) => pulseGate\(game\?\.atlas, ATLAS\.pulse, PROC_AT, e, now\)/, 'the stone reads the same gate');
});

test('the novas proc: the glyphs as Echo strikes (Tether slows the foe only the nova reaches) and the on-hit Echoes, not melee', () => {
  const { g, clock } = arena({ glyphs: ['echo', 'echo', 'tether'] }); const log = lands(g);
  const behind = g.enemies[1]; assert.equal(behind.glyphSlow, undefined);
  slamAll(g, clock);
  assert.ok(log.some((q) => q.id === 'foe-1'), 'the foe behind her (the nova\'s only) takes the on-hit Echoes'); assert.ok(log.every((q) => q.melee === false), 'a source that is not melee');
  assert.ok(behind.glyphSlow && behind.glyphSlow.until > 0, 'Tether, struck as an Echo strike by the nova');
  const body = readFileSync('src/game.ts', 'utf8'); assert.match(body, /if \(actual > 0 && novaProc\(this, e, now\)\) \{ const glyphs = this\.glyphLoadout\("melee"\); glyphHit\(this\.glyphWorld\(now\), glyphs, e, actual, \{ echo: true/, 'glyphHit with ctx.echo, gated');
  // no Echo glyphs: no afterimages, no novas, no procs (the slam itself is unchanged)
  const N = arena({ glyphs: [null, null, 'tether'] }); const l2 = lands(N.g); slamAll(N.g, N.clock); assert.equal(l2.length, 0); assert.equal(N.g.enemies[1].glyphSlow, undefined, 'the foe behind her untouched');
});

test('Volatile in the hammer: each striking nova throws one Volatile burst round her; Comet widens and strengthens it; none on an empty nova', () => {
  const run = (comet: boolean, foes: number[][], scale = 1) => { const { g, clock } = arena({ foes }); const blasts: any[] = []; const world = g.glyphWorld.bind(g);
    g.glyphWorld = (now: number) => { const w = world(now); return { ...w, blast: (x: number, y: number, r: number, a: number, o: any) => { blasts.push({ x, y, r, a, o }); return w.blast(x, y, r, a, o); } }; };
    g.hammerVolatile = () => ({ on: true, comet }); g.hammerBurstScale = () => scale; let nova = 0; const own = g.hammerNova.bind(g); g.hammerNova = (...a: any[]) => { nova = a[1]; return own(...a); };
    slamAll(g, clock); return { blasts: blasts.filter((b) => b.o?.burst), nova }; };
  const plain = run(false, [[1.2, 0], [-1, .2]]); assert.equal(plain.blasts.length, H.echoes.max, 'one a nova (two afterimages)');
  assert.ok(Math.abs(plain.blasts[0].r - P.volatile.radius) < 1e-9); assert.equal(plain.blasts[0].a, Math.max(1, Math.round(plain.nova * P.volatile.share)));
  const comet = run(true, [[1.2, 0], [-1, .2]], 1.5); assert.ok(Math.abs(comet.blasts[0].r - P.volatile.radius * PULSE_COMET.radius * 1.5) < 1e-9, 'Comet and burst radius widen it');
  assert.equal(comet.blasts[0].a, Math.max(1, Math.round(comet.nova * P.volatile.share * PULSE_COMET.damage)), 'Comet strengthens it');
  const none = run(false, [[6, 0]]); assert.equal(none.blasts.length, 0, 'a nova that strikes nothing throws none');
  const { g } = arena(); assert.equal(g.hammerVolatile(), null, 'no Volatile set: none');
});

test('the budget holds: a crowd round her, slams pressed every frame for 20 s; procs never pass the budget; no NaN', () => {
  const foes: number[][] = []; for (let i = 0; i < 14; i++) { const a = i * Math.PI * 2 / 14; foes.push([Math.cos(a) * 1.3, Math.sin(a) * 1.3]); }
  const { g, clock } = arena({ glyphs: ['echo', 'echo', 'volatile'], foes }); const log = lands(g); let novas = 0; const own = g.hammerNova.bind(g); g.hammerNova = (...a: any[]) => { novas++; return own(...a); };
  const secs = 20; for (let i = 0; i < secs / DT; i++) { press(g, clock); frame(g, clock); assert.ok(g.skyHammer.budget >= 0 && g.skyHammer.budget <= P.burst); }
  assert.ok(novas > log.length * 2, `most nova blows land without procs (${log.length} procs of ${novas})`);
  assert.ok(log.length <= P.burst + P.perSecond * secs + 1e-9, `${log.length} procs in ${secs} s: within the budget`);
  assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp)));
  const before = (g.skyHammer.novas.length), spears = g.skyHammer.spears.length; idle(g, clock, 10); assert.equal(g.skyHammer.novas.length, before); assert.equal(g.skyHammer.spears.length, spears, 'fixed pools');
});
