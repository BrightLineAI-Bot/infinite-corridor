// The Cloudfront fixes (Tim, 2026-12-04): (1) only echo bolts are Echo strikes for the glyphs' resonances (game.ts cloudBlow's
// `echo`; glyphs.ts ctx.echo: Ember Choir, Requiem, Starfall); the bolt, its chain, puddles, pops and the wave are not, and the
// tool glyphs' damage still applies to every blow. (2) An echo bolt takes the Soaked damage bonus as the bolt does (CLOUDFRONT.echo.soaked; Tim, 2026-12-08, Conductive:
// until then it took none).
// (3) Swift makes the clouds strike sooner (CLOUDFRONT.tempo, strikeTempo, game.ts cloudTempo). (4) Echo bolts are violet:
// Close View's violet-white models and floor glow, Standard View's violet strokes, within the old triangle budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUDFRONT, CLOUD_VIEW, cloudItem, cloudPress, tickCloudfront, cloudState, cloudsLive, echoesPending, strikeTempo } from '../src/cloudfront.ts';
import { drawCloudfront, CLOUD_MODELS, CLOUD_TRIANGLES } from '../src/cloudfront-view.ts';
import { echoPlan, hostLoadout, GLYPHS } from '../src/glyphs.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';

const DT = .02, B = CLOUDFRONT.bolt, [, SHARE] = GLYPHS.echo.echo.tool, near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
// A stub game with `glyphs` in the tool (the hooks cloudfront.ts calls, cloudTempo and cloudEchoPlan the game's own rules); every
// blow recorded with its `echo` flag. Her centre is (10.5, 10.45).
function stub(glyphs: (string | null)[] = [], foes = [[3, 0]] as number[][], { awake = false } = {}) {
  const save: any = { level: 15, equipment: { secondary: { ...cloudItem({ level: 15 }), glyphs: [...glyphs, null, null, null].slice(0, 3), ...(awake ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) } }, lastAim: { x: 1, y: 0 } };
  const blows: any[] = [];
  const g: any = { save, player: { x: 10, y: 10, hp: 100 }, presentation: {}, lock: null,
    enemies: foes.map(([x, y], i) => ({ id: `foe-${i}`, x: 10 + x, y: 10 + y, hp: 1e9, maxHp: 1e9, bodyRadius: .38 })),
    orreryWhere: () => 'dungeon:test', cloudPower: () => 10, toolCooldownScale: () => 1, reachLock() { return this.lock; }, artOpen: () => true,
    cloudEchoPlan: () => echoPlan(hostLoadout(save, 'tool')), cloudTempo: () => strikeTempo(hostLoadout(save, 'tool')), cloudKnock: () => true,
    cloudBlow(e: any, amount: number, now: number, stun: number, _x: number, _y: number, echo: boolean) { blows.push({ id: e.id, amount, now, stun, echo }); return amount; } };
  return { g, blows, clock: { t: 1000 } };
}
const tick = (g: any, clock: any, n = 1) => { for (let i = 0; i < n; i++) { tickCloudfront(g, DT, clock.t); clock.t += DT * 1000; } };

test('the fixes live in the frozen tables', () => {
  assert.equal(CLOUDFRONT.echo.soaked, true); assert.ok(Object.isFrozen(CLOUDFRONT.tempo) && Object.isFrozen(CLOUDFRONT.tempo.glyphs));
  assert.deepEqual([...CLOUDFRONT.tempo.glyphs], ['swift']); assert.ok(CLOUDFRONT.tempo.min > 0 && CLOUDFRONT.tempo.min < 1);
  assert.equal(CLOUDFRONT.look.echoGlow, GLYPHS.echo.color, 'the echo bolt wears the Echo glyph\'s violet');
  assert.ok(CLOUD_VIEW.echo.glow >= 1);
});

test('fix 1: only the echo bolt and its chain are Echo strikes; the bolt, its chain, pops and the wave are not', () => {
  const s = stub(['echo', 'echo'], [[3.5, 0], [5, .5]]); let i = 0; while (!s.blows.length && i++ < 500) tick(s.g, s.clock);
  const t0 = s.blows[0].now; tick(s.g, s.clock, 20);
  const first = s.blows.filter((b) => b.now === t0), later = s.blows.filter((b) => b.now > t0 && b.now - t0 < 400);
  assert.equal(first.length, 2, 'the bolt and its chain hop'); assert.ok(first.every((b) => b.echo === false), 'the bolt is no Echo strike');
  assert.equal(later.length, 4, 'two echo bolts, each with its hop'); assert.ok(later.every((b) => b.echo === true), 'the echo bolts are Echo strikes');
  assert.ok(B.stun !== CLOUDFRONT.pop.stun && B.stun !== CLOUDFRONT.wave.stun);
  // a pop and the wave: never Echo strikes
  const p = stub(['echo'], [[9, 9]], { awake: true }); tick(p.g, p.clock, 3);
  for (let k = 0; k < 2; k++) { p.g.cloudfront.readyAt = 0; p.g.cloudfront.waveAt = 1e15; cloudPress(p.g, p.clock.t, { x: 1, y: 0 }); tick(p.g, p.clock, 40); }
  assert.equal(cloudsLive(p.g), 6); for (const c of p.g.cloudfront.clouds) if (c.on) { c.x = 13; c.y = 10.45; }
  p.g.enemies[0].x = 12.5; p.g.enemies[0].y = 10; p.g.cloudfront.readyAt = 0; p.g.cloudfront.popAt = 0; p.g.cloudfront.waveAt = 0; let n = p.blows.length;
  assert.match(cloudPress(p.g, p.clock.t, { x: 1, y: 0 }), /pop/); tick(p.g, p.clock, 30);
  const popAndWave = p.blows.slice(n).filter((b) => b.stun === CLOUDFRONT.pop.stun || b.stun === CLOUDFRONT.wave.stun); // a bolt's stun is bolt.stun
  assert.ok(popAndWave.length >= 2, JSON.stringify(p.blows.slice(n))); assert.ok(popAndWave.every((b) => b.echo === false));
});

// A real Game with `glyphs` in the Cloudfront and one foe that never acts.
function realGame(glyphs: string[]) {
  const s: any = freshSave(); s.seed = 'CLOUDFIX'; s.level = 15;
  s.equipment.secondary = { ...cloudItem(s, 0), power: 17, basePower: 17, glyphs: [...glyphs, null, null, null].slice(0, 3) };
  const g: any = new Game(s, 0); g.area = 'dungeon';
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  Object.assign(g.player, { x: 10, y: 10, invulnerableUntil: 1e15 });
  const foe = () => Object.assign(createCombatant('rootBrute', 12, 10), { hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [], unique: true });
  g.enemies = [Object.assign(foe(), { id: 'foe-0' }), Object.assign(foe(), { id: 'foe-1' })];
  return g;
}

test('fix 1 in the game: Ember Choir doubles only an echo bolt on a burning foe; Requiem freezes only on an echo; the tool glyphs\' damage applies to every blow', () => {
  { const g = realGame(['echo', 'ignite']), [a, b] = g.enemies; for (const e of [a, b]) e.glyphBurn = { until: 1e15, dps: 1, tick: 0 };
    g.cloudBlow(a, 100, 1000); g.cloudBlow(b, 100, 1000, 0, b.x + .5, b.y + .45, true); const plain = 1e9 - a.hp, echo = 1e9 - b.hp;
    assert.ok(plain > 0 && Math.abs(echo / plain - 2) < .02, `${plain} ${echo}`); }
  { const g = realGame(['echo', 'heavy', 'still']), [a, b] = g.enemies; a.hitStun = 0; b.hitStun = 0; cloudState(g); // the pulse gate's budget
    g.cloudBlow(a, 100, 1000); g.cloudBlow(b, 100, 1000, 0, b.x + .5, b.y + .45, true);
    assert.ok(a.hitStun < 1, `no Requiem on a plain blow (${a.hitStun})`); assert.equal(b.hitStun, 1, 'Requiem on an echo'); }
  { const none = realGame([]), heavy = realGame(['heavy']); assert.ok(Math.abs(heavy.cloudPower() / none.cloudPower() - GLYPHS.heavy.mods.tool.damage) < 1e-9, 'Heavy\'s damage on the power every blow is cut from'); }
});

test('fix 2 (Conductive, 2026-12-08): an echo bolt on a Soaked foe takes the Soaked damage bonus as the bolt does', () => {
  const s = stub(['echo'], [[0, 0]], { awake: true }); let i = 0; while (!s.blows.length && i++ < 500) tick(s.g, s.clock);
  const t0 = s.blows[0].now; tick(s.g, s.clock, 15);
  const bolt = s.blows.find((b) => b.now === t0), echo = s.blows.find((b) => b.echo);
  assert.ok(near(bolt.amount, 10 * B.share * CLOUDFRONT.soaked.damage), `the bolt is Soaked-hard (${bolt.amount})`);
  assert.ok(echo && near(echo.amount, 10 * B.share * SHARE * CLOUDFRONT.soaked.damage), `the echo is too (${echo?.amount})`);
});

test('fix 3: Swift quickens a cloud\'s strike cycle by its tool cooldown multiple; Heavy does not slow it', () => {
  const L = (gl: string[]) => hostLoadout({ equipment: { secondary: { ...cloudItem({ level: 15 }), glyphs: [...gl, null, null, null].slice(0, 3) } } } as any, 'tool');
  const sw = GLYPHS.swift.mods.tool.cooldown;
  assert.equal(strikeTempo(L([])), 1); assert.equal(strikeTempo(L(['heavy', 'heavy'])), 1); assert.ok(near(strikeTempo(L(['swift'])), sw));
  assert.ok(near(strikeTempo(L(['swift', 'swift'])), Math.max(CLOUDFRONT.tempo.min, sw * sw))); assert.equal(strikeTempo(null), 1);
  const bolts = (gl: string[]) => { const s = stub(gl, [[0, 0]]); tick(s.g, s.clock, Math.round(30 / DT)); return s.blows.length; };
  const base = bolts([]), swift = bolts(['swift']), heavy = bolts(['heavy']);
  assert.ok(Math.abs(swift / base - 1 / sw) < .06, `${base} -> ${swift}`); assert.equal(heavy, base);
  // the whole cycle quickens: the wait, the linger over the foe (and the dart and drift, at 1 / tempo the speed), kept on the cloud
  { const s = stub(['swift'], [[2, 0]]); let i = 0; while (!s.blows.length && i++ < 500) tick(s.g, s.clock); const c = s.g.cloudfront.clouds[0];
    assert.ok(near(c.tempo, sw)); assert.ok(Math.abs(c.t - (CLOUDFRONT.cloud.every * sw - DT)) < 1e-9 || Math.abs(c.t - CLOUDFRONT.cloud.every * sw) < 1e-9, String(c.t));
    assert.ok(c.linger <= CLOUDFRONT.cloud.linger * sw + 1e-9, String(c.linger)); }
  assert.ok(near(realGame(['swift']).cloudTempo(), sw) && realGame([]).cloudTempo() === 1, 'game.ts cloudTempo reads the tool');
  // the press cooldown keeps the tool's cooldown modifiers as before (game.ts toolCooldownScale)
  const s = stub(['swift']); s.g.toolCooldownScale = () => sw; tick(s.g, s.clock); cloudPress(s.g, s.clock.t, { x: 1, y: 0 });
  assert.ok(Math.abs(s.g.cloudfront.readyAt - s.clock.t - CLOUDFRONT.split.cooldown * 1000 * sw) < 1e-6);
});

test('60 s with cooldowns wiped, Swift twice and Echo awakened: fixed pools, every number finite', () => {
  const { g, blows, clock } = stub(['swift', 'swift', 'echo'], [[0, 0], [1, 1], [-1, .5], [2, -1], [3, 2], [4, 0], [-3, -2]], { awake: true });
  tick(g, clock); const K0 = cloudState(g), sizes = () => [K0.clouds, K0.bolts, K0.bursts, K0.echoes, K0.puddles, K0.waves, K0.picks].map((a) => a.length), s0 = sizes();
  for (let i = 0; i < 3000; i++) { const K = cloudState(g); K.readyAt = 0; K.popAt = 0; K.waveAt = 0; cloudPress(g, clock.t, { x: 1, y: 0 }); tick(g, clock); assert.ok(echoesPending(g) <= CLOUDFRONT.pools.echoes); }
  assert.deepEqual(sizes(), s0); assert.ok(blows.length > 100);
  for (const b of blows) assert.ok(Number.isFinite(b.amount) && b.amount >= 0);
  for (const c of g.cloudfront.clouds) if (c.on) assert.ok([c.x, c.y, c.z, c.t].every(Number.isFinite));
});

test('fix 4: echo bolts are violet: Standard View strokes, Close View models and a floor glow; no more triangles than before', () => {
  for (const k of ['cloudfrontEchoBolt0', 'cloudfrontEchoBolt1']) assert.ok(CLOUD_TRIANGLES[k] <= 100 && CLOUD_TRIANGLES[k] < CLOUD_TRIANGLES.cloudfrontBolt0, `${k}: ${CLOUD_TRIANGLES[k]}`);
  assert.ok(CLOUD_TRIANGLES.cloudfrontEchoArc <= 36);
  // the models carry the violet (the mesh's vertex colours) and a bolt's do not
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const wears = (kind: string, c: string) => { const [r, g, b] = rgb(c); return CLOUD_MODELS[kind].some((p: any) => { for (let i = 0; i + 2 < p.mesh.length; i++) if (Math.abs(p.mesh[i] - r) < 1e-3 && Math.abs(p.mesh[i + 1] - g) < 1e-3 && Math.abs(p.mesh[i + 2] - b) < 1e-3) return true; return false; }); };
  for (const k of ['cloudfrontEchoBolt0', 'cloudfrontEchoBolt1']) { assert.ok(wears(k, CLOUDFRONT.look.echoCore) && wears(k, CLOUDFRONT.look.echoGlow), k); }
  assert.ok(wears('cloudfrontEchoArc', CLOUDFRONT.look.echoCore)); assert.ok(!wears('cloudfrontBolt0', CLOUDFRONT.look.echoGlow));
  const { g, clock } = stub([]); tick(g, clock, 1); const K = g.cloudfront; for (const b of K.bolts) b.life = 0; for (const f of K.bursts) f.life = 0;
  const styles: string[] = []; const ctx: any = new Proxy({}, { get: (_t, k) => typeof k === 'string' && /^[a-z]/.test(k) && !['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin'].includes(k) ? () => {} : undefined, set: (_t, k, v) => { if (k === 'strokeStyle' || k === 'fillStyle') styles.push(v); return true; } });
  const toScreen = (p: any) => [p.x * 32, p.y * 32]; const b = K.bolts[0]; Object.assign(b, { on: true, life: .2, max: .24, x0: 10.5, y0: 10.4, z0: 1.5, x1: 13.5, y1: 10.45, z1: 0, seed: 7, chain: false, echo: true });
  const L = CLOUDFRONT.look; drawCloudfront(ctx, g, toScreen, 32, 1);
  assert.ok(styles.includes(L.echoCore) && styles.includes(L.echoGlow) && !styles.includes(L.bolt), `Standard View: ${styles}`);
  styles.length = 0; b.echo = false; drawCloudfront(ctx, g, toScreen, 32, 1); assert.ok(styles.includes(L.bolt) && !styles.includes(L.echoGlow), 'a bolt keeps its blue-white');
  const kinds: string[] = []; const floor = { captureActor: (v: any) => { kinds.push(v.pres.kind); return true; } };
  styles.length = 0; b.echo = true; drawCloudfront(ctx, g, toScreen, 32, 1, floor as any);
  assert.ok(kinds.some((k) => /^cloudfrontEchoBolt\d$/.test(k)) && styles.includes(L.echoGlow) && styles.includes(L.echoCore), `Close View: ${kinds} ${styles}`);
});
