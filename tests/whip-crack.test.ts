// The Driver's Whip's crack (Tim, 2026-12-06: "a crack-like explosion at the end of the whip ... when you attack, it's definitely
// a crack explosion at the end"; "if you space it correctly and hit an enemy with the crack, they should take the hit and the
// crack"; "about 20% extra damage"). Once per lash, when the hide is out, every foe within DRIVERS_WHIP.crack.radius of the S's
// tip takes `share` of the lash's hit: a foe the S struck there takes both (the sweet spot), one nearer the hand the S alone, one
// by the tip the S missed the crack alone. Bounded, drawn from the lash record, reduced motion a plain flash.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIVERS_WHIP, whipItem, whipCrack, drawWhipLashes, lashesLive, lashTouches } from '../src/drivers-whip.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';

const DT = .02, C = DRIVERS_WHIP.crack, S = DRIVERS_WHIP.lash;
function arena(foes: number[][] = []) {
  const s: any = freshSave(); s.seed = 'WHIP-CRACK'; s.level = 15; s.equipment.primary = whipItem(s);
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', fx, fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any, aim = { x: 1, y: 0 }) => g.primaryAttack(clock.t, aim);
const lost = (e: any) => 1e7 - e.hp;
const place = (e: any, x: number, y: number) => { e.x = x - .5; e.y = y - .45; };
// Where a lash east from (10, 10) ends: every step's S returns to the aim line at its tip (one full sine).
function tipOf() { const { g, clock } = arena(); press(g, clock); const L = g.whipLashes.lashes.find((q: any) => q.on); return { x: L.xs[L.n - 1], y: L.ys[L.n - 1], L }; }
function spyCrack(g: any) { const log: any[] = []; const own = g.whipCrackBlow.bind(g); g.whipCrackBlow = (e: any, amount: number, ...rest: any[]) => { log.push({ id: e.id, amount, echo: rest[3] }); return own(e, amount, ...rest); }; return log; }
function spyLash(g: any) { const log: any[] = []; const own = g.meleeHitFoe.bind(g); g.meleeHitFoe = (e: any, ...rest: any[]) => { log.push(e.id); return own(e, ...rest); }; return log; }

test('the crack: every number in one frozen table, a modest share and about a tile of radius', () => {
  assert.ok(Object.isFrozen(C));
  assert.equal(C.share, .2, 'about 20% of the lash\'s hit (Tim, 2026-12-06)');
  assert.ok(C.radius >= .8 && C.radius <= 1, 'about a tile');
  assert.ok(C.maxFoes > 0 && C.maxFoes <= 8 && C.sparks > 0 && C.sparks <= 12 && C.flash > 0 && C.flash < .5 && C.stillFlash > 0 && C.stillFlash <= C.flash && C.stun > 0 && C.sweet > 1 && C.pop > 0);
});

test('fires at the tip once the hide is out, once per lash, with share of the lash\'s hit', () => {
  const t = tipOf(), { g, clock } = arena([[0, 0]]), log = spyCrack(g); place(g.enemies[0], t.x + .3, t.y + .3);
  press(g, clock); const L = g.whipLashes.lashes.find((q: any) => q.on);
  assert.equal(L.cracked, false, 'not before the hide is out'); assert.equal(log.length, 0);
  idle(g, clock, Math.ceil(S.unfurl / DT) + 1); assert.equal(L.cracked, true); assert.equal(log.length, 1);
  assert.ok(Math.abs(L.tx - L.xs[L.n - 1]) < 1e-12 && Math.abs(L.ty - L.ys[L.n - 1]) < 1e-12, 'at the S\'s own tip');
  assert.ok(Math.abs(log[0].amount - L.hit.base * C.share) < 1e-9, 'share of the lash\'s hit, from the table');
  idle(g, clock, 60); assert.equal(log.length, 1, 'once a lash, however long it lingers');
  assert.equal(whipCrack(g, L, clock.t), 0, 'a spent (or ended) lash never cracks again');
  // one crack per lash across a combo
  const b = arena([[0, 0]]), log2 = spyCrack(b.g); place(b.g.enemies[0], t.x + .3, t.y + .3);
  for (let i = 0; i < 6; i++) { press(b.g, b.clock); idle(b.g, b.clock, 22); } assert.equal(log2.length, 6, 'six lashes, six cracks');
});

test('the sweet spot: a foe the S strikes by the tip takes the hit and the crack; one nearer the hand the hit alone; one by the tip the S missed the crack alone', () => {
  const t = tipOf(), { g, clock } = arena([[0, 0], [0, 0], [0, 0]]), [sweet, close, missed] = g.enemies, cracks = spyCrack(g), lashes = spyLash(g);
  place(sweet, t.x - .25, t.y); place(close, 10.5 + 1.2, t.y); place(missed, t.x + .75, t.y + .35);
  assert.ok(lashTouches(t.L, sweet.x + .5, sweet.y + .45) && lashTouches(t.L, close.x + .5, close.y + .45) && !lashTouches(t.L, missed.x + .5, missed.y + .45), 'the setup: the S covers the first two only');
  press(g, clock); idle(g, clock, 30);
  assert.deepEqual(lashes.filter((id) => id === 'foe-0').length, 1); assert.deepEqual(cracks.filter((q) => q.id === 'foe-0').length, 1, 'the sweet spot: both');
  assert.equal(lashes.filter((id) => id === 'foe-1').length, 1); assert.equal(cracks.filter((q) => q.id === 'foe-1').length, 0, 'nearer the hand: the hit alone');
  assert.equal(lashes.filter((id) => id === 'foe-2').length, 0); assert.equal(cracks.filter((q) => q.id === 'foe-2').length, 1, 'by the tip, missed by the S: the crack alone');
  const L = g.whipLashes.lashes.find((q: any) => q.on); assert.equal(L.cn, 2); assert.equal(L.sweet, 1);
  // whole points of damage: the crack rounds on its own (±1)
  assert.ok(Math.abs(lost(sweet) - lost(close) - lost(missed)) <= 1, `the sweet spot is the hit plus the crack (${lost(sweet)} = ${lost(close)} + ${lost(missed)})`);
  assert.ok(Math.abs(lost(missed) - lost(close) * C.share) <= 1, `the crack ~${C.share} of the hit (${lost(missed)} of ${lost(close)})`);
});

test('the crack\'s rules: no friend, summon or bystander; a wall shields; bounded to maxFoes; an Echo copy cracks as an Echo', () => {
  const t = tipOf(), { g, clock } = arena(Array.from({ length: 12 }, () => [0, 0])), log = spyCrack(g);
  g.enemies.forEach((e: any, i: number) => place(e, t.x + .4 * Math.cos(i), t.y + .4 * Math.sin(i)));
  g.enemies[0].friendly = true; g.enemies[1].astralAllyOf = 'player';
  press(g, clock); idle(g, clock, 10);
  assert.ok(!log.some((q) => q.id === 'foe-0' || q.id === 'foe-1'), 'no friend or ally');
  assert.equal(log.length, C.maxFoes, 'at most maxFoes a crack');
  // a wall between the tip and the foe shields it
  const w = arena([[0, 0]]); const wl = spyCrack(w.g); place(w.g.enemies[0], t.x + .8, t.y);
  w.g.map.tiles[10 * 32 + Math.floor(t.x + .45)].blocked = true; // a tile wall just past the tip, between it and the foe
  press(w.g, w.clock); idle(w.g, w.clock, 10); assert.equal(wl.length, 0, 'shielded');
  // an Echo copy's lash cracks too, as an Echo (no stagger), scaled by its share through the lash's hit
  const e = arena([[0, 0]]); const el = spyCrack(e.g); place(e.g.enemies[0], t.x + .6, t.y + .3);
  e.g.primaryStrike(e.clock.t, null, { share: .5 }); idle(e.g, e.clock, 10); // an Echo glyph's delayed copy (game.ts tickGlyphs)
  assert.equal(el.length, 1); assert.equal(el[0].echo, true); assert.equal(e.g.enemies[0].hitStun || 0, 0, 'no stagger from an Echo copy');
  assert.ok(lost(e.g.enemies[0]) > 0);
});

test('drawn: a flash, a ring and sparks at the tip; the sweet spot pops CRACK; reduced motion a brief flash alone', () => {
  const t = tipOf();
  const rec = () => { const calls: any[] = []; const o: any = { globalAlpha: 1 }; const ctx: any = new Proxy(o, { get: (_, k) => k in o ? o[k] : (...a: any[]) => { calls.push([k, ...a]); }, set: (_, k, v) => { o[k] = v; return true; } }); return { ctx, calls }; };
  const sx = (x: number) => x * 40, sy = (y: number) => y * 40;
  const run = (foeAt: number[] | null, still: boolean) => { const { g, clock } = arena(foeAt ? [[0, 0]] : []); if (foeAt) place(g.enemies[0], foeAt[0], foeAt[1]); if (still) g.presentation = { reduceMotion: true }; press(g, clock); idle(g, clock, Math.ceil(S.unfurl / DT) + 1); const r = rec(); drawWhipLashes(r.ctx, g, sx, sy, 40); return { r, g, clock }; };
  const sweet = run([t.x - .25, t.y], false), plain = run(null, false), still = run([t.x - .25, t.y], true);
  const texts = (r: any) => r.calls.filter((c: any) => c[0] === 'fillText').map((c: any) => c[1]);
  assert.deepEqual(texts(sweet.r), ['CRACK'], 'the sweet spot pops CRACK'); assert.deepEqual(texts(plain.r), [], 'a plain crack does not');
  assert.equal(texts(still.r).length, 0, 'reduced motion: no pop');
  const arcsAtTip = (r: any) => r.calls.filter((c: any) => c[0] === 'arc' && Math.abs(c[1] - sx(t.x)) < 1e-6 && Math.abs(c[2] - sy(t.y)) < 1e-6).length;
  assert.ok(arcsAtTip(plain.r) >= 2, 'a flash and a ring at the tip');
  const sparks = (r: any) => r.calls.filter((c: any) => c[0] === 'moveTo' && Math.hypot(c[1] - sx(t.x), c[2] - sy(t.y)) > 1 && Math.hypot(c[1] - sx(t.x), c[2] - sy(t.y)) < 40 * C.radius * C.sweet).length;
  assert.ok(sparks(plain.r) >= C.sparks, 'sparks thrown off');
  assert.ok(arcsAtTip(still.r) >= 1, 'reduced motion: a flash');
  idle(still.g, still.clock, Math.ceil(.5 / DT)); /* past the flash and the hide drawn back (its cracker no longer at the tip) */ const later = rec(); drawWhipLashes(later.ctx, still.g, sx, sy, 40); assert.equal(arcsAtTip(later), 0, 'and brief');
});

test('bounded: 60 s of lashes with cooldowns wiped each frame, foes packed round the tip: one crack a lash at most, every number finite', () => {
  const t = tipOf(), { g, clock } = arena(Array.from({ length: 20 }, () => [0, 0])), log = spyCrack(g);
  const ctx: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : () => {}, set: (o: any, k, v) => { o[k] = v; return true; } });
  let presses = 0;
  for (let i = 0; i < 60 / DT; i++) {
    g.player.attackReadyAt = 0; const a = i * .3; if (press(g, clock, { x: Math.cos(a), y: Math.sin(a) })) presses++; frame(g, clock);
    drawWhipLashes(ctx, g, (x: number) => x * 32, (y: number) => y * 32, 32);
    g.enemies.forEach((e: any, j: number) => { e.hp = 1e7; e.dead = false; place(e, 10.5 + Math.cos(a + j) * 3.2, 10.45 + Math.sin(a + j) * 3.2); });
    Object.assign(g.player, { x: 10, y: 10, hp: Math.max(1, g.player.hp) });
    assert.ok(lashesLive(g) <= S.pool);
    for (const L of g.whipLashes.lashes) assert.ok(L.cn <= C.maxFoes && [L.tx, L.ty, L.crackAge].every(Number.isFinite));
  }
  assert.ok(log.length > 0 && log.length <= 60 / DT * C.maxFoes, 'cracks landed, bounded');
  assert.ok(log.every((q) => Number.isFinite(q.amount) && q.amount > 0), 'finite');
  assert.equal(g.whipLashes.lashes.length, S.pool, 'no new pool');
  assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp)));
  void t; void presses;
});
