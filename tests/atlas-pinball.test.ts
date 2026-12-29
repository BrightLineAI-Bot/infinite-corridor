// The Atlas Stone's pinball (Tim, 2026-12-29): Attack with the Wayfarer beside the rolling stone strikes it again from where it
// is (a re-hit: a fresh roll at her target, a normal launch's power), mid-dash too, with a short gap so one press is one blow;
// the Storm Winder's thrown shield re-hits it from afar (a throw that crosses it, or a tap aimed on it; that tap's
// portal still opens). Two Lattice passives: Supple Wrist (re-hits jostle the moon and rings into foes round the stone; a touch-close or
// on-the-turn re-hit is perfect and bursts) and Wrecking Ball (a re-hit stone rolls through walls within her steer range, and
// Storm Winder taps on the ground steer it). atlas-stone.ts ATLAS.rehit, ATLAS.wrist, ATLAS.wreck; game.ts atlasPress, winderStone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS, atlasItem, savedAtlas, restoreAtlas, liveAtlas, rehitReady, drawAtlasEffects, shieldStone, streakScale, streakShown } from '../src/atlas-stone.ts';
import { STORM_WINDER, stormWinderItem, portalsLive } from '../src/storm-winder.ts';
import { TOOL_FORMS } from '../src/lattice-fields.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const DT = .02, RH = ATLAS.rehit, WR = ATLAS.wrist, WB = ATLAS.wreck, R = ATLAS.roll;
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
function arena({ foes = [[3, 0]] as number[][], echoes = 0, wrist = false, wreck = false, shield = false, walls = [] as number[][] } = {}) {
  const s: any = freshSave(); s.seed = 'ATLAS-PINBALL'; s.level = 15;
  s.equipment.primary = { ...atlasItem(s, 0), glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, 3) };
  if (shield) s.equipment.secondary = stormWinderItem(s, 0);
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [...(wrist ? [`field:${WR.id}`] : []), ...(wreck ? [`field:${WB.id}`] : [])];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  for (const [x, y] of walls) Object.assign(g.map.tiles[y * 32 + x], { blocked: true, kind: 'wall' });
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], unique: true }));
  const clock = { t: 1000 }; idle(g, clock, 3); return { s, g, clock };
}
function frame(g: any, clock: any) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; }
function idle(g: any, clock: any, n: number) { for (let i = 0; i < n; i++) frame(g, clock); }
const send = (g: any, clock: any) => { const d = g.atlasPress(clock.t, { x: 1, y: 0 }); if (d === 'launch') for (let i = 0; i < 40 && g.atlas.stone.mode === 'lift'; i++) frame(g, clock); return d; };
const cx = (g: any) => g.player.x + .5, cy = (g: any) => g.player.y + .45;
const dist = (g: any) => Math.hypot(g.atlas.stone.x - cx(g), g.atlas.stone.y - cy(g));
// Puts her `d` tiles (centre to centre) from the stone, on the side (ax, ay) of it (a dash arriving).
function beside(g: any, d: number, ax = -1, ay = 0) { const S = g.atlas.stone, m = Math.hypot(ax, ay) || 1; g.player.x = S.x + ax / m * d - .5; g.player.y = S.y + ay / m * d - .45; }
function spy(g: any) { const log: any[] = []; const own = g.atlasBlow.bind(g); g.atlasBlow = (e: any, amount: number, now: number, kind: string, ...rest: any[]) => { log.push({ id: e.id, kind, amount }); return own(e, amount, now, kind, ...rest); }; return log; }
// Sends the stone and rides it out until it has rolled `trav` tiles (the clock then stepped past the throw's re-hit gap).
function outTo(g: any, clock: any, trav = 3) { send(g, clock); for (let i = 0; i < 200 && !(g.atlas.stone.mode === 'out' && g.atlas.stone.trav >= trav); i++) frame(g, clock); assert.equal(g.atlas.stone.mode, 'out'); clock.t = Math.max(clock.t, g.atlas.rehitAt); } // and past the throw's gap
function recorder() {
  const calls = { arc: 0, nan: 0 }, noop = () => {}, grad = { addColorStop: noop };
  const check = (args: any[]) => { for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) calls.nan++; };
  return { calls, ctx: new Proxy({ canvas: { width: 800, height: 600 } } as any, { get(t, k) { if (k in t) return t[k]; if (k === 'arc' || k === 'ellipse') return (...a: any[]) => { calls.arc++; check(a); }; if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad; if (k === 'measureText') return () => ({ width: 10 }); return (...a: any[]) => check(a); }, set(t, k, v) { t[k] = v; return true; } }) };
}
const toScreen = (q: any) => [q.x * 32, q.y * 32];

test('the tables: frozen numbers; two passives, each a Lattice entry drawn in with the stone', () => {
  assert.ok([RH, RH.ring, RH.near, RH.shake, WR, WR.sweet, WR.burst, WR.jostle, WR.cue, WB].every(Object.isFrozen));
  assert.ok(RH.body + RH.reach > ATLAS.stone.radius + RH.body && RH.body + RH.reach < ATLAS.perfect.reach, 'forgiving, but inside the perfect strike\'s reach');
  assert.ok(RH.gap >= .25 && RH.gap <= .35, `a short gap (${RH.gap} s)`);
  assert.ok(WR.sweet.lo < WR.sweet.hi && WR.sweet.hi <= RH.body + RH.reach, 'the sweet band lies inside the re-hit reach');
  assert.equal(TOOL_FORMS[WR.id].name, 'Supple Wrist'); assert.equal(TOOL_FORMS[WB.id].name, 'Wrecking Ball');
  for (const id of [WR.id, WB.id]) { assert.match(TOOL_FORMS[id].text, /Atlas Stone/); assert.ok(PROGRESSION_ROWS.some((r: any) => r.id === `field:${id}`), `${id}: a progression row`); }
});

test('re-hit in radius: Attack beside the rolling stone strikes it again from where it is, a fresh pass at a normal launch\'s power', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone; outTo(g, clock);
  const p0 = S.power, at = [S.x, S.y], n0 = g.atlas.launches; beside(g, 1.3);
  assert.equal(g.atlasPress(clock.t, { x: 0, y: 1 }), 'rehit');
  assert.equal(S.mode, 'out'); assert.deepEqual([S.x, S.y], at, 'from where it was'); assert.ok(Math.abs(S.power - p0) < 1e-9, 'a normal launch\'s power: no multiplier');
  assert.equal(S.trav, 0); assert.equal(S.n, 0, 'a fresh pass'); assert.equal(g.atlas.launches, n0 + 1); assert.equal(g.atlas.rehits, 1);
  assert.ok(Math.abs(S.dy - 1) < 1e-9, 'along her aim (no foe)'); assert.ok(g.atlas.flashes.some((f: any) => f.kind === 'clack' && f.life > 0), 'the clack');
  assert.equal(g.player.attackVisual?.weaponArt, 'atlas-push', 'her push');
  const B = arena({ foes: [] }); const T = B.g.atlas.stone; send(B.g, B.clock); for (let i = 0; i < 200 && T.mode !== 'turn'; i++) frame(B.g, B.clock);
  beside(B.g, 1.2); assert.equal(B.g.atlasPress(B.clock.t, { x: -1, y: 0 }), 'rehit', 'as it turns at the far end too'); assert.equal(T.mode, 'out');
});

test('out of radius it is unchanged: a press recalls it; at her side a press throws it', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone; outTo(g, clock);
  beside(g, RH.body + RH.reach + .1); assert.equal(g.atlasPress(clock.t, { x: 1, y: 0 }), 'recall'); assert.equal(S.mode, 'turn'); assert.equal(g.atlas.rehits, 0);
  const B = arena({ foes: [] }); assert.equal(send(B.g, B.clock), 'launch', 'from rest: the throw'); frame(B.g, B.clock); assert.equal(send(B.g, B.clock), 'recall', 'just thrown (inside the gap): a recall, as ever');
});

test('mid-dash: dashing into the stone and pressing Attack re-hits it; the pinball chains', () => {
  const { g, clock } = arena({ foes: [[2, 2]] }); const S = g.atlas.stone; const log = spy(g); outTo(g, clock, 2); g.lockTarget('foe-0');
  let n = 0;
  for (let k = 0; k < 6; k++) {
    for (let i = 0; i < 40 && !(S.mode === 'out' && clock.t >= g.atlas.rehitAt); i++) frame(g, clock);
    beside(g, 1.4, -S.dx, -S.dy); g.player.dodgeUntil = clock.t + 200; g.player.dodgeX = S.dx; g.player.dodgeY = S.dy; // mid-dash, arriving behind it
    if (g.atlasPress(clock.t, { x: 1, y: 0 }) === 'rehit') n++;
    assert.ok(clock.t < g.player.dodgeUntil, 'the dash goes on'); idle(g, clock, 8);
  }
  assert.equal(n, 6, 'six re-hits in a row'); assert.ok(log.filter((q) => q.kind === 'roll').length >= 4, `the foe struck again and again (${log.length})`);
});

test('the gap: a press inside a re-hit\'s gap does nothing (one press, one blow); after it, a re-hit again', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone; outTo(g, clock); beside(g, 1.2);
  assert.equal(g.atlasPress(clock.t, { x: 1, y: 0 }), 'rehit'); const t0 = clock.t;
  assert.equal(g.atlasPress(clock.t, { x: 1, y: 0 }), 'none', 'the same instant'); frame(g, clock); beside(g, 1.2);
  assert.equal(g.atlasPress(clock.t, { x: 1, y: 0 }), 'none', 'inside the gap: not even a recall'); assert.equal(S.recall, false); assert.equal(g.atlas.rehits, 1);
  while (clock.t < t0 + RH.gap * 1000) frame(g, clock); beside(g, 1.2);
  assert.equal(g.atlasPress(clock.t, { x: 1, y: 0 }), 'rehit'); assert.equal(g.atlas.rehits, 2);
});

test('aim at the target: a re-hit heads straight from the stone at her lock', () => {
  const { g, clock } = arena({ foes: [[2, -4], [5, 3]] }); const S = g.atlas.stone; outTo(g, clock, 2.6);
  g.lockTarget('foe-1'); beside(g, 1.2); assert.equal(g.atlasPress(clock.t, { x: 1, y: 0 }), 'rehit');
  const e = g.enemies[1], vx = e.x + .5 - S.x, vy = e.y + .45 - S.y, m = Math.hypot(vx, vy);
  assert.ok(Math.abs(S.dx - vx / m) < 1e-6 && Math.abs(S.dy - vy / m) < 1e-6, 'straight at the lock'); assert.equal(S.target, e);
  let struck = false; const log = spy(g); for (let i = 0; i < 120 && !struck; i++) { frame(g, clock); struck = log.some((q) => q.id === 'foe-1' && q.kind === 'roll'); } assert.ok(struck, 'and it reaches it');
});

test('the shield: a Storm Winder throw that crosses the stone re-launches it at the shield\'s target; the tap\'s portal still opens', () => {
  const { g, clock } = arena({ foes: [[7, 0]], shield: true }); const S = g.atlas.stone; outTo(g, clock, 2.4);
  S.y = cy(g); const at = [S.x, S.y], rel0 = g.toolReadyAt || 0;
  assert.ok(g.fireSecondary(clock.t, { x: 1, y: 0 }), 'the tap is taken'); assert.equal(g.atlas.rehits, 1, 'the stone struck');
  assert.deepEqual([S.x, S.y], at); assert.equal(S.mode, 'out'); assert.equal(S.target, g.enemies[0], 'at the shield\'s target'); assert.equal(portalsLive(g, 'tap'), 1, 'the portal opens as a tap\'s does'); assert.ok(g.stormWinder.portals.some((q: any) => q.on && q.kind === 'tap' && q.foe === g.enemies[0]), 'under the shield\'s target');
  assert.ok(g.stormWinder.throws.some((q: any) => q.on && Math.abs(q.x1 - at[0]) < 1e-9), 'the shield flies to the stone'); assert.ok(g.toolReadyAt > rel0, 'its cooldown spent');
  const B = arena({ foes: [[4, 0]], shield: true }); outTo(B.g, B.clock, 2.4); B.g.atlas.stone.y = cy(B.g) + 3; B.g.fireSecondary(B.clock.t, { x: 1, y: 0 });
  assert.equal(B.g.atlas.rehits, 0, 'a throw that misses the stone'); assert.equal(portalsLive(B.g, 'tap'), 1, 'opens its portal as ever');
});

test('shield tap-target ping-pong: tapping on the stone from afar keeps it bouncing, one re-hit a tap at the tool\'s own pace', () => {
  const { g, clock } = arena({ foes: [[5, 3], [5, -3]], shield: true }); const S = g.atlas.stone; outTo(g, clock, 2.6); const log = spy(g);
  let hits = 0, taps = 0, maxD = 0;
  for (let i = 0; i < 300; i++) { // 6 s, a tap on the stone every 0.2 s (faster than the tool allows)
    if (i % 10 === 0 && S.mode !== 'follow' && Number.isFinite(S.x)) { g.aimAt(S.x + .2, S.y - .1); const before = g.atlas.rehits; if (g.fireSecondary(clock.t, { x: S.x - cx(g), y: S.y - cy(g) })) taps++; if (g.atlas.rehits > before) hits++; maxD = Math.max(maxD, dist(g)); }
    frame(g, clock);
  }
  assert.ok(hits >= 4, `the stone kept bouncing (${hits} re-hits)`); assert.ok(taps <= Math.ceil(6 / STORM_WINDER.tap.cooldown) + 1, `the tool's cooldown held (${taps} taps)`);
  const rolls = log.filter((q) => q.kind === 'roll').length; assert.ok(rolls >= hits, `the bounces struck the foes (${rolls})`); assert.ok(maxD <= STORM_WINDER.tap.range + ATLAS.stone.radius + 1e-6, `struck only within the shield's reach (${maxD.toFixed(2)})`);
});

test('cooldowns: the shield never strikes inside the stone\'s gap or its own cooldown', () => {
  const { g, clock } = arena({ foes: [[7, 0]], shield: true }); const S = g.atlas.stone; outTo(g, clock, 2.4);
  beside(g, 1.2); assert.equal(g.atlasPress(clock.t, { x: 1, y: 0 }), 'rehit');
  assert.equal(shieldStone(g, clock.t, S.x - 2, S.y, S.x + 3, S.y, null, 10, 5), null, 'inside its gap');
  idle(g, clock, Math.ceil(RH.gap / DT) + 1); g.player.x = 10; g.player.y = 10; S.mode = 'out'; S.x = cx(g) + 2.5; S.y = cy(g);
  g.toolReadyAt = clock.t + 5000; assert.equal(g.fireSecondary(clock.t, { x: 1, y: 0 }), false, 'the tool still winding: nothing'); assert.equal(g.atlas.rehits, 1);
  g.toolReadyAt = 0; assert.ok(g.fireSecondary(clock.t, { x: 1, y: 0 })); assert.equal(g.atlas.rehits, 2);
});

test('pause and resume: the gap, the counts and a wrecking ball in flight survive an exact resume; older records load', () => {
  const { g, clock } = arena({ foes: [], wreck: true }); const S = g.atlas.stone; outTo(g, clock); beside(g, 1.2); assert.equal(g.atlasPress(clock.t, { x: 0, y: 1 }), 'rehit'); frame(g, clock);
  const rec = JSON.parse(JSON.stringify(savedAtlas(g, clock.t))); assert.ok(rec.rehit > 0 && rec.quiet > 0 && rec.rehits === 1 && rec.stone.ghost === true);
  const B = arena({ foes: [], wreck: true }); B.g.atlas.where = g.atlas.where; restoreAtlas(B.g, rec, 5000); const K = B.g.atlas;
  assert.equal(K.rehits, 1); assert.equal(K.stone.ghost, true); assert.ok(Math.abs(K.rehitAt - (5000 + rec.rehit)) < 1e-6 && Math.abs(K.quietAt - (5000 + rec.quiet)) < 1e-6);
  assert.ok(Math.abs(K.stone.x - S.x) < 1e-5 && Math.abs(K.stone.y - S.y) < 1e-5 && K.stone.mode === S.mode, 'the stone where it was');
  const old = JSON.parse(JSON.stringify(rec)); delete old.rehit; delete old.quiet; delete old.rehits; delete old.perfectHits; delete old.stone.ghost; restoreAtlas(B.g, old, 6000);
  assert.equal(B.g.atlas.rehitAt, 6000); assert.equal(B.g.atlas.stone.ghost, false, 'an older record: no gap, no wrecking ball');
  g.paused = true; const x0 = S.x, n0 = g.atlas.rehits; idle(g, clock, 20); assert.equal(S.x, x0, 'paused: nothing moves'); assert.equal(g.atlas.rehits, n0);
});

test('Supple Wrist: a re-hit jostles the moon and rings into foes round the stone; a sweet-band re-hit is perfect and bursts', () => {
  const hit = (wrist: boolean, gap: number) => { const { g, clock } = arena({ foes: [[5, .9]], echoes: 2, wrist }); outTo(g, clock, 3); const S = g.atlas.stone; g.enemies[0].x = S.x - .5 + 1; g.enemies[0].y = S.y - .45 + .6; const log = spy(g);
    beside(g, gap, -1, 0); const n0 = g.atlas.perfectHits || 0; assert.equal(g.atlasPress(clock.t, { x: 1, y: 0 }), 'rehit'); return { log, g, perfect: (g.atlas.perfectHits || 0) - n0 }; };
  const plain = hit(false, 1.4), loose = hit(true, 1.4), sweet = hit(true, 1);
  assert.equal(plain.log.length, 0, 'no passive: nothing at the strike itself'); assert.equal(plain.perfect, 0);
  assert.ok(loose.log.some((q) => q.kind === 'ring') && loose.log.some((q) => q.kind === 'pulse'), 'jostled: the rings (ice) and the moon (a pulse)'); assert.equal(loose.perfect, 0, 'outside the band: not perfect');
  assert.equal(sweet.perfect, 1, 'in the sweet band: perfect'); assert.ok(sweet.g.atlas.flashes.some((f: any) => f.kind === 'wrist' && f.life > 0), 'the bright cue'); assert.equal(sweet.g.message, 'Perfect clack!');
  const sum = (l: any[]) => l.reduce((a, q) => a + q.amount, 0); assert.ok(sum(sweet.log) > sum(loose.log) * 2, `perfect hits far harder (${sum(loose.log).toFixed(1)} -> ${sum(sweet.log).toFixed(1)})`);
  const far = arena({ foes: [[5, 3]], echoes: 2, wrist: true }); outTo(far.g, far.clock, 3); const fl = spy(far.g); const S = far.g.atlas.stone; far.g.enemies[0].x = S.x - .5 + 3; far.g.enemies[0].y = S.y - .45;
  beside(far.g, 1, -1, 0); far.g.atlasPress(far.clock.t, { x: 0, y: -1 }); assert.equal(fl.length, 0, 'localised: a foe 3 tiles off is not jostled');
  const B = arena({ foes: [], wrist: true }); const T = B.g.atlas.stone; send(B.g, B.clock); for (let i = 0; i < 200 && T.mode !== 'turn'; i++) frame(B.g, B.clock);
  beside(B.g, 1.45); B.g.atlasPress(B.clock.t, { x: -1, y: 0 }); assert.equal(B.g.atlas.perfectHits, 1, 'on the beat (as it turns): perfect at any distance in reach');
  const W = arena({ foes: [], wreck: true }); outTo(W.g, W.clock); beside(W.g, 1); W.g.atlasPress(W.clock.t, { x: 1, y: 0 }); assert.equal(W.g.atlas.perfectHits, 0, 'Wrecking Ball alone: no perfect hits');
});

test('Supple Wrist: her ring pulses on every re-hit, harder with the streak (capped); a lull breaks it; a perfect hit throws a red burst round her', () => {
  const { g, clock } = arena({ foes: [[0, 1]], wrist: true }); const S = g.atlas.stone, K = g.atlas, e = g.enemies[0]; outTo(g, clock, 2); const log = spy(g);
  const pulse = () => { const before = log.length; return () => log.slice(before).filter((q) => q.kind === 'ring').reduce((a, q) => a + q.amount, 0); };
  const P = WR.pulse, St = WR.streak, amounts: number[] = [];
  for (let k = 0; k < 14; k++) {
    for (let i = 0; i < 40 && !(S.mode === 'out' && clock.t >= K.rehitAt); i++) frame(g, clock);
    beside(g, 1.4, 0, -1); e.x = g.player.x; e.y = g.player.y + 1; // she stands over the stone, the foe beside her (in her ring, off the stone's jostle)
    const got = pulse(); assert.equal(g.atlasPress(clock.t, { x: k % 2 ? -1 : 1, y: 0 }), 'rehit', `re-hit ${k} (${S.mode})`); amounts.push(got()); assert.equal(K.streak, k + 1, `streak ${k + 1}`);
    assert.ok(K.flashes.some((f: any) => f.kind === 'pulse' && f.life > 0), 'her ring pulses');
  }
  assert.ok(amounts[0] > 0, 'the first re-hit pulses round her'); assert.ok(Math.abs(amounts[5] / amounts[0] - streakScale(6)) < .02, `grows with the streak (${(amounts[5] / amounts[0]).toFixed(2)})`);
  assert.equal(streakScale(1), 1); assert.equal(streakScale(1e6), St.max, 'capped'); assert.ok(Math.abs(amounts[13] / amounts[0] - St.max) < .02, `capped at ×${St.max} (${(amounts[13] / amounts[0]).toFixed(2)})`);
  assert.equal(streakShown(g), 14, 'the count shows by her'); const { ctx, calls } = recorder(); drawAtlasEffects(ctx, g, toScreen, 32, 1); assert.equal(calls.nan, 0);
  const saved = savedAtlas(g, clock.t); assert.equal(saved.streak, 14);
  idle(g, clock, Math.ceil(St.gap / DT) + 2); assert.equal(K.streak, 0, 'a lull breaks it'); assert.equal(streakShown(g), 0);
  // a perfect hit: the red burst round her (and the stone's own)
  for (let i = 0; i < 400 && !(S.mode === 'out' && clock.t >= K.rehitAt); i++) { if (S.mode === 'follow') send(g, clock); frame(g, clock); }
  beside(g, 1, 0, -1); e.x = g.player.x - .5 + .5; e.y = g.player.y - 1.6; const n0 = log.length; assert.equal(g.atlasPress(clock.t, { x: 1, y: 0 }), 'rehit');
  assert.ok(K.flashes.some((f: any) => f.kind === 'red' && f.life > 0), 'the red burst'); assert.ok(log.slice(n0).some((q) => q.kind === 'pulse' && q.id === 'foe-0'), 'it strikes the foe 1.6 tiles from her, outside her ring');
  // without Supple Wrist: no pulse, no streak
  const B = arena({ foes: [[0, 1]] }); outTo(B.g, B.clock); const L2 = spy(B.g); beside(B.g, 1.4, 0, -1); B.g.enemies[0].x = B.g.player.x; B.g.enemies[0].y = B.g.player.y + 1; B.g.atlasPress(B.clock.t, { x: 1, y: 0 });
  assert.equal(L2.length, 0); assert.equal(B.g.atlas.streak, 0);
});

test('Wrecking Ball: a re-hit stone rolls through walls, never breaking them; without it (Supple Wrist alone too) walls stop it', () => {
  const wall: number[][] = []; for (let y = 0; y < 32; y++) wall.push([16, y]);
  const run = (o: any) => { const { g, clock } = arena({ foes: [], walls: wall, ...o }); const S = g.atlas.stone; outTo(g, clock, 2); beside(g, 1.2); g.atlasPress(clock.t, { x: 1, y: 0 }); let maxX = 0; for (let i = 0; i < 150 && S.mode !== 'follow'; i++) { frame(g, clock); maxX = Math.max(maxX, S.x); } return { g, maxX }; };
  const plain = run({}), wrist = run({ wrist: true }), wreck = run({ wreck: true }), both = run({ wrist: true, wreck: true });
  assert.ok(plain.maxX < 16 && wrist.maxX < 16, `stopped by the wall (${plain.maxX.toFixed(2)}, ${wrist.maxX.toFixed(2)})`); assert.ok(wreck.maxX > 17 && both.maxX > 17, `through the wall (${wreck.maxX.toFixed(2)})`);
  for (const A of [plain, wrist, wreck, both]) for (const [x, y] of wall) assert.equal(A.g.map.tiles[y * 32 + x].blocked, true, 'every wall stands');
  assert.equal(wreck.g.atlas.stone.mode, 'follow', 'and it came home through it');
  // a plain throw (not re-hit) is still stopped by walls, even with Wrecking Ball
  const T = arena({ foes: [], walls: [[13, 10]], wreck: true }); send(T.g, T.clock); let mx = 0; for (let i = 0; i < 150 && T.g.atlas.stone.mode !== 'follow'; i++) { frame(T.g, T.clock); mx = Math.max(mx, T.g.atlas.stone.x); } assert.ok(mx < 13, `the throw stops at the wall (${mx.toFixed(2)})`);
});

test('Wrecking Ball: the range bound (her steer reach, the map, fizzle zones and sealed gates); a shield tap steers it to the spot', () => {
  const { g, clock } = arena({ foes: [], wreck: true, shield: true }); const S = g.atlas.stone; outTo(g, clock, 2.4);
  const spot = { x: cx(g) - 3, y: cy(g) + 4 }; g.aimAt(spot.x, spot.y); assert.ok(g.fireSecondary(clock.t, { x: 0, y: 1 })); assert.equal(g.atlas.rehits, 1, 'a tap on the ground steers it'); assert.equal(g.save.pendingAim, null, 'the tap used');
  let near = Infinity; for (let i = 0; i < 80 && S.mode === 'out'; i++) { frame(g, clock); near = Math.min(near, Math.hypot(S.x - spot.x, S.y - spot.y)); } assert.ok(near < .3, `it reached the spot (${near.toFixed(2)})`); assert.ok(S.mode === 'turn' || S.mode === 'back', 'and its roll ended there');
  const N = arena({ foes: [], shield: true }); outTo(N.g, N.clock, 2.4); N.g.atlas.stone.y += 2.5; N.g.aimAt(cx(N.g) - 3, cy(N.g) + 4); N.g.fireSecondary(N.clock.t, { x: 0, y: 1 }); assert.equal(N.g.atlas.rehits, 0, 'without it a ground tap does not steer the stone');
  const B = arena({ foes: [], wreck: true }); const T = B.g.atlas.stone; outTo(B.g, B.clock, 2); beside(B.g, 1.2); B.g.atlasRange = () => 40; B.g.atlasPress(B.clock.t, { x: 1, y: 0 }); let far = 0;
  for (let i = 0; i < 200 && T.mode !== 'follow'; i++) { frame(B.g, B.clock); far = Math.max(far, dist(B.g)); } assert.ok(far <= WB.reach + .05, `within the steer reach (${far.toFixed(2)})`);
  assert.equal(B.g.atlasGhostOpen(-1, 5), false, 'off the map'); assert.equal(B.g.atlasGhostOpen(31.8, 5), false, 'past its edge'); assert.equal(B.g.atlasGhostOpen(5, 5), true);
  B.g.map.objects.push({ kind: 'sealedGate', state: 'sealed', x: 7, y: 7 }); assert.equal(B.g.atlasGhostOpen(7.5, 7.5), false, 'a sealed gate');
});

test('soak: 60 s of re-hits mashed while dashing round the stone and shield taps at it: bounded pools, no NaN', () => {
  const { g, clock } = arena({ foes: [[2, 1], [3, -1], [4, 2], [-2, 1]], echoes: 2, wrist: true, wreck: true, shield: true }); const S = g.atlas.stone; g.save.equipment.primary.awakened = { resonance: 'wildfire', version: 1 };
  let maxS = 0, maxR = 0, n = 0; const { ctx, calls } = recorder();
  for (let i = 0; i < 60 / DT; i++) {
    for (const k of Object.keys(g.save.magicSkills?.cooldowns || {})) g.save.magicSkills.cooldowns[k] = 0; // cooldowns wiped each frame
    if (i % 3 === 0) { if (S.mode === 'out' || S.mode === 'turn') beside(g, .9 + (i % 7) * .1, -S.dx, -S.dy); if (g.atlasPress(clock.t, { x: Math.cos(i), y: Math.sin(i) }) === 'rehit') n++; }
    if (i % 25 === 0 && Number.isFinite(S.x)) { g.aimAt(S.x + Math.cos(i) * 3, S.y + Math.sin(i) * 3); g.toolReadyAt = 0; g.fireSecondary(clock.t, { x: 1, y: 0 }); }
    frame(g, clock); const L = liveAtlas(g); maxS = Math.max(maxS, L.shards); maxR = Math.max(maxR, L.rings);
    assert.ok(Number.isFinite(S.x) || S.mode === 'follow'); assert.ok(Number.isFinite(S.power));
    if (i % 50 === 0) drawAtlasEffects(ctx, g, toScreen, 32, clock.t / 1000);
  }
  assert.ok(n > 20 && g.atlas.rehits > n, `re-hits by hand (${n}) and by the shield (${g.atlas.rehits - n})`); assert.equal(g.atlas.flashes.length, ATLAS.pools.flashes); assert.ok(maxS <= ATLAS.pools.shards && maxR <= ATLAS.pools.rings);
  assert.equal(g.atlas.stone.hits.length, R.hits); assert.equal(calls.nan, 0); assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp)));
  assert.ok(JSON.stringify(savedAtlas(g, clock.t)).length < 4000, 'its record stays small');
});

test('feedback: the ready ring shows only within reach; the clack draws in both views; reduced motion: no shake', () => {
  const { g, clock } = arena({ foes: [] }); outTo(g, clock); g.player.x = 10; g.player.y = 10; assert.equal(rehitReady(g, clock.t), false, 'far: no ring');
  beside(g, 1.2); assert.equal(rehitReady(g, clock.t), true, 'beside it: the ring');
  const { ctx, calls } = recorder(); drawAtlasEffects(ctx, g, toScreen, 32, 1); assert.ok(calls.arc > 0);
  g.spinoShake = null; g.presentation = { reduceMotion: true }; g.atlasPress(clock.t, { x: 1, y: 0 }); assert.equal(g.spinoShake, null, 'reduced motion: no shake');
  drawAtlasEffects(ctx, g, toScreen, 32, 1); drawAtlasEffects(ctx, g, toScreen, 32, 1, { take: () => null }); assert.equal(calls.nan, 0);
  const B = arena({ foes: [] }); outTo(B.g, B.clock); beside(B.g, 1.2); B.g.spinoShake = null; B.g.atlasPress(B.clock.t, { x: 1, y: 0 }); assert.ok(B.g.spinoShake && B.g.spinoShake.power === RH.shake.power, 'a small knock otherwise');
});
