// Death cleanup (Tim, 2026-12-29: "after they die, some of their stuff is just left remaining on the floor"): a foe that dies takes
// everything it owns with it. The game simulates no dead foe (game.ts shouldSimulateEnemy), so a boss's own frame never ran its death
// branch: its pooled marks, lanes, ink, hail, rounds and grenades froze where they were and were drawn on (renderer.ts's ground layers
// draw dead foes too). Now game.ts hands each dead pack foe to monster-pack.ts packDeathFrame: its pools are swept at once (no blow lands
// after death), its own death branch settles it for DEATH_SWEEP.settle s (the Errata's pages fall, then fade), then a last sweep and it
// is done (e.fxSwept). Real drops are never touched. Covers the Errata, the Foundry Bailiffs (empowered too, with their trails, ball and
// own sentry), the Stormwheel (the Hailheart's lanes), a reload and a pause.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { WORLD_BEAST_IDS } from '../src/world-beasts.ts';
import { isErrata, ERRATA } from '../src/errata.ts';
import { STORMWHEEL_KIND } from '../src/stormwheel.ts';
import { TURRET_KIND, BRUISER_EMPOWERED } from '../src/bruisers.ts';
import { bruPools, empState } from '../src/bruiser-moves.ts';
import { DEATH_SWEEP, sweepFoeFx, foeFxLive, packDeathFrame } from '../src/monster-pack.ts';
import { drawErrataGround } from '../src/errata-render.ts';
import { drawBruiserGround } from '../src/bruiser-render.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { ensureFarArray, piecesNeeded } from '../src/far-array.ts';
import { relayCoordinate } from '../src/relay-network.ts';
import { MORPH_FORM } from '../src/listener-morph.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const DT = 1 / 30;
// Every pooled thing a foe has on right now: its `*Fx` pools, an empowered Bailiff's trail and ball.
// Gone from the field: taken out of the game's foes (a dungeon's fallen are), or nothing of it left on.
const gone = (g, e) => !g.enemies.includes(e) || live(e) === 0;
function live(e) { let n = foeFxLive(e); if (e.bruEmp) { n += e.bruEmp.trail.filter((q) => q.on).length; if (e.bruEmp.ball.stage) n++; } return n; }
// A canvas stand-in that counts draw calls.
function ctx() { const c: any = { n: 0, globalAlpha: 1 }; return new Proxy(c, { get(t, k) { if (k in t) return t[k]; return (..._a) => { t.n++; return { addColorStop() {} }; }; }, set(t, k, v) { t[k] = v; return true; } }); }
function step(g, now, seconds, each = null) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) { now += 1000 * DT; g.update(DT, idle, now); each?.(now); } return now; }
// A world beast laid in a fresh section, the rest of the section's foes taken away (only its blows count).
function beastGame(id, seed) {
  for (let ry = 4; ry < 40; ry++) { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const k of WORLD_BEAST_IDS) { s.worldBeasts[k].cooldown = 1e9; s.worldBeasts[k].active = null; } s.worldBeasts[id].cooldown = 0; s.worldBeasts[id].active = { rx: 16, ry, tries: 0 };
    g.rx = 16; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => q.worldBeast === id); if (!e || g.map.settlement) continue;
    g.enemies = g.enemies.filter((q) => q === e); const p = g.player; p.hp = s.maxHp = 1e9; p.x = e.x; p.y = e.y + 3; e.aggro = true; return { g, s, e }; }
  return null;
}
// Fight until `ready` holds (it is mid-attack), then kill it the game's way.
function fightUntil(g, e, ready, max = 40) { let now = 1000; const p = g.player; for (let i = 0; i < max * 30 && !ready(); i++) { now += 1000 * DT; p.hp = 1e9; p.invulnerableUntil = 0; g.update(DT, idle, now); } return now; }
function kill(g, e) { e.hp = 0; e.dead = true; g.defeatEnemy(e); }
// Health she loses from here on (nothing else is in the section).
function hurtAfter(g, now, seconds) { const p = g.player, full = Number(p.maxHp) > 0 ? p.maxHp : p.hp; p.hp = full; p.invulnerableUntil = 0; let lost = 0; const t = step(g, now, seconds, () => { lost += Math.max(0, full - p.hp); p.hp = full; p.invulnerableUntil = 0; }); return { lost, now: t }; }

test('the data: the settle and the sweep are a table; nothing is allocated a frame', () => {
  assert.ok(Object.isFrozen(DEATH_SWEEP) && DEATH_SWEEP.settle > ERRATA.fallen.after + ERRATA.fallen.fade, 'the settle outlasts the Errata\'s fall and fade');
  const e: any = { dead: true, xFx: { v: 1, marks: [{ on: true }, { on: false }], clock: 3 }, notFx: [{ on: true }], bruEmp: { trail: [{ on: true }], ball: { stage: 'fly' } }, pack: { tele: { type: 'lane' }, attack: 'x' }, telegraph: 2 };
  assert.equal(foeFxLive(e), 1); sweepFoeFx(e); assert.equal(foeFxLive(e), 0); assert.equal(e.notFx[0].on, true, 'only `*Fx` pools'); assert.equal(e.bruEmp.trail[0].on, false); assert.equal(e.bruEmp.ball.stage, '');
  assert.equal(e.pack.tele, null); assert.equal(e.telegraph, 0); assert.equal(e.xFx.clock, 3);
  const w: any = { dt: 0, enemies: [e], player: { x: 0, y: 0, hp: 1 } }; assert.equal(packDeathFrame(e, w), false, 'paused: nothing'); assert.ok(!e.fxSwept);
});

test('the Errata killed mid-attack: its marks, ink and bursts go at once, its pages fall and fade, no blow lands after; drops kept', () => {
  const B = beastGame('errata', 'LINGER-ERR'); assert.ok(B); const { g, s, e } = B;
  e.hp = Math.round(e.maxHp * .45); // Marginalia: its ink is laid too
  let now = fightUntil(g, e, () => (e.errFx?.marks.some((q) => q.on) && e.errFx.ink.some((q) => q.on)) || false, 60);
  if (!e.errFx.ink.some((q) => q.on)) { const q = e.errFx.ink[0]; Object.assign(q, { on: true, x0: g.player.x - 1, y0: g.player.y, x1: g.player.x + 1, y1: g.player.y, t: 1, life: 4 }); }
  assert.ok(live(e) > 0, `mid-attack: ${live(e)} pooled things on`);
  const drops = (g.drops || []).length, marks = s.currency; kill(g, e); assert.ok((g.drops || []).length >= drops, 'its drops are kept'); assert.ok(s.currency >= marks);
  now = step(g, now, DT); assert.equal(live(e), 0, 'swept on the first frame after its death');
  const after = hurtAfter(g, now, 1); assert.equal(after.lost, 0, 'no blow after death'); now = after.now;
  assert.equal(e.errShape, 'fallen'); now = step(g, now, DEATH_SWEEP.settle); assert.ok(e.fxSwept, 'settled'); assert.equal(e.errFade, 0, 'the fallen pages faded');
  const c = ctx(); drawErrataGround(c, e, 48, now, {}); assert.equal(c.n, 0, 'nothing drawn of it any more');
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 100); assert.ok(!r.enemies.some((q) => isErrata(q) && !q.dead), 'slain stays slain');
});

function trioGame(seed = 'LINGER-BRU') {
  for (let i = 0; i < 400; i++) { const at = [12 + (i % 20), -(i / 20 | 0)], s: any = freshSave(); s.seed = seed; s.perception.aperture = 400; s.maxHp = 1e9;
    const g: any = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false); const es = g.enemies.filter((q) => q.bruiser); if (es.length !== 3) continue;
    g.enemies = es; for (const e of es) e.aggro = true; const p = g.player; p.hp = 1e9; p.x = es[1].x; p.y = es[1].y + 3; return { g, s, es, at }; }
  return null;
}
test('the Foundry Bailiffs killed mid-fight: rounds, grenades, marks and bursts go at once; nothing lands after; their sentry powers down', () => {
  const T = trioGame(); assert.ok(T); const { g, es } = T;
  let now = fightUntil(g, es[0], () => es.some((e) => live(e) > 0), 30);
  const F = bruPools(es[0]); Object.assign(F.nades[0], { on: true, x0: es[0].x, y0: es[0].y, x1: g.player.x, y1: g.player.y, t: .1, flight: .5, fuse: .4, r: 1.4, dmg: 1e6, stage: 'fly' }); // a grenade on its way to her
  Object.assign(F.shots[0], { on: true, x: g.player.x - 2, y: g.player.y, vx: 8, vy: 0, life: 2, r: .2, dmg: 1e6, src: 'bruFire' }); // a round in the air
  for (const e of es) kill(g, e);
  now = step(g, now, DT); for (const e of es) assert.equal(live(e), 0, `${e.kind}: swept`);
  const after = hurtAfter(g, now, 2); assert.equal(after.lost, 0, 'the grenade and the round died with it'); now = after.now;
  now = step(g, now, DEATH_SWEEP.settle); for (const e of es) { assert.ok(e.fxSwept); const c = ctx(); drawBruiserGround(c, e, 48, now, {}); assert.equal(c.n, 0, `${e.kind}: nothing drawn`); }
  assert.ok(!g.enemies.some((q) => q.kind === TURRET_KIND && !q.dead), 'no sentry stands for a fallen trio');
});

// The Listener's empowered Bailiffs (listener-overhaul.test.ts's hall).
const FISTS = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', property: 'brawler' };
function hall(seed) {
  const s: any = freshSave(); s.seed = seed; s.level = 25; s.perception.aperture = 3255; s.stats = { Might: 56, Finesse: 1, Focus: 1, Vigor: 28, Resolve: 28 }; s.explored['150,0'] = true;
  s.equipment.primary = { ...FISTS, power: 30, basePower: 30, upgradeRank: 0, affixes: [] }; s.maxHp = s.hp = characterStats(s).maxHp;
  const nodes = {}; for (let i = 0; i < 14; i++) nodes[`n${i}`] = { choice: 'sever' }; s.relayNetwork = { version: 1, nodes, fragments: 0, coordinate: relayCoordinate(s) }; s.narrative.facts['relay.networkAnswered'] = true;
  ensureFarArray(s); Object.assign(s.farArray, { listeners: 1, gate: 3, pieces: piecesNeeded(3), quiet: false, moves: false, activeRun: null });
  const c = s.relayNetwork.coordinate, g: any = new Game(s, 0); g.rx = c.rx; g.ry = c.ry; g.loadArea('overworld'); g.paused = false;
  const dais = g.map.objects.find((o) => o.kind === 'listenerDais'); g.player.x = dais.x; g.player.y = dais.y; assert.ok(g.interact('enter', dais.id).ok); g.paused = false;
  const L = g.enemies.find((e) => e.farArrayBoss === 'listener'); g.listenerCall(L); const B = g.enemies.filter((q) => q.bruEmpowered && !q.bruiserTurret);
  L.x = 4; L.y = 4; L.morph = undefined; B.forEach((q, i) => { q.x = 13 + i * 5; q.y = 12; }); g.player.x = 15.5; g.player.y = 15; return { g, L, B, s };
}
function arm(g, B) { // each mid-fight: a burning trail under her, a ball in flight at her, its own sentry
  for (const [i, q] of B.entries()) { const st = empState(q); Object.assign(st.trail[0], { on: true, x0: g.player.x - 1, y0: g.player.y, x1: g.player.x + 1, y1: g.player.y, left: 3, hitAt: 0, born: st.clock });
    Object.assign(st.ball, { stage: 'fly', x: g.player.x - 3, y: g.player.y, vx: BRUISER_EMPOWERED.ball.speed, vy: 0, life: 2 });
    const t = g.createEnemyFromSpawn({ id: `${q.id}:turret:t${i}`, kind: TURRET_KIND, x: q.x + 1, y: q.y, traits: [] }, 'dungeon'); Object.assign(t, { bruTrio: q.bruTrio, bruiserTurret: true, bruOwner: q.id, bruEmpowered: q.bruEmpowered, summonedBy: q.id, noRewards: true, hp: 50, maxHp: 50, bruLife: 30, aggro: true }); g.enemies.push(t); }
}
test('the empowered Bailiffs: killed, their trails, ball and own sentry go with them; when the Listener falls, everything it called goes too', () => {
  try {
    MORPH_FORM.moves2 = ['beams'];
    { const { g, B } = hall('LINGER-EMP'); assert.equal(B.length, 2); let now = step(g, 1000, .5); arm(g, B); for (const q of B) kill(g, q);
      now = step(g, now, DT); for (const q of B) assert.ok(gone(g, q), 'trail and ball gone at once');
      const p = g.player; let lost = 0; now = step(g, now, 1, () => { lost += Math.max(0, p.maxHp - p.hp); p.hp = p.maxHp; p.invulnerableUntil = 0; });
      // (the Listener itself may still strike: only the Bailiffs' sources count)
      for (const q of B) assert.ok(!g.enemies.some((t) => t.bruiserTurret && t.bruOwner === q.id && !t.dead), 'its own sentry powers down with it');
      now = step(g, now, DEATH_SWEEP.settle); for (const q of B) { assert.ok(gone(g, q)); if (g.enemies.includes(q)) assert.ok(q.fxSwept); } }
    { const { g, L, B } = hall('LINGER-EMP2'); const srcs: any = {}; const ph = g.packHurt.bind(g); g.packHurt = (s, a, o, n) => { srcs[o?.source] = (srcs[o?.source] || 0) + 1; return ph(s, a, o, n); };
      let now = step(g, 1000, .5); arm(g, B); L.hp = 0; L.dead = true; g.defeatEnemy(L); now = step(g, now, DT);
      for (const q of B) { assert.ok(q.dead, 'the summons go with it'); assert.ok(gone(g, q)); } assert.ok(!g.enemies.some((t) => t.bruiserTurret && !t.dead), 'and their sentries');
      for (const k of Object.keys(srcs)) delete srcs[k]; now = step(g, now, 2, () => { g.player.invulnerableUntil = 0; });
      assert.ok(!srcs.bruTrail && !srcs.bruOrb && !srcs.bruFire, `nothing of theirs lands after (${JSON.stringify(srcs)})`); }
  } finally { delete MORPH_FORM.moves2; }
});

test('the Stormwheel (the Hailheart): its strike lanes and hail go when it dies, and a retreat clears them too', () => {
  const B = beastGame('stormwheel', 'LINGER-SW'); assert.ok(B); const { g, e } = B; assert.equal(e.kind, STORMWHEEL_KIND);
  let now = fightUntil(g, e, () => foeFxLive(e) > 0 && (e.swFx?.marks || []).some((q) => q.on), 60); assert.ok(foeFxLive(e) > 0, 'its lanes are marked');
  kill(g, e); now = step(g, now, DT); assert.equal(foeFxLive(e), 0, 'swept at once'); const after = hurtAfter(g, now, 2); assert.equal(after.lost, 0, 'no strike lands after'); now = step(g, after.now, DEATH_SWEEP.settle); assert.ok(e.fxSwept);
  const R = beastGame('stormwheel', 'LINGER-SW2'); const r = R.e; let t = fightUntil(R.g, r, () => foeFxLive(r) > 0, 60); r.retreating = true; t = step(R.g, t, .2); assert.equal(foeFxLive(r), 0, 'a retreat takes its marks');
});

test('orphans on load: a dead foe saved with its pools on is swept on its first frame; a long-settled one is left alone; pause changes nothing', () => {
  const T = trioGame('LINGER-LOAD'); const { g, es, at } = T; let now = step(g, 1000, .2);
  const F = bruPools(es[0]); Object.assign(F.hz[0], { on: true, kind: 'ring', x: g.player.x, y: g.player.y, r: 1.4, warn: .3, total: .3, dmg: 1e6, src: 'bruQuake', t: 0, life: 1 }); Object.assign(F.nades[1], { on: true, x0: 0, y0: 0, x1: g.player.x, y1: g.player.y, t: 0, flight: .5, fuse: .3, r: 1.4, dmg: 1e6, stage: 'fly' });
  es[0].hp = 0; es[0].dead = true; delete es[0].fxSwept; // as an old save held it: dead, its marks still on
  const saved = g.exportSnapshot(now); const r: any = new Game(deserializeSave(serializeSave(saved)), now + 100); r.rx = at[0]; r.ry = at[1];
  const dead = r.enemies.find((q) => q.id === es[0].id);
  if (dead) { r.enemies = r.enemies.filter((q) => q === dead || q.bruiser); r.paused = true; let t = now + 100; t += 1000 * DT; r.update(DT, idle, t); const before = live(dead);
    assert.ok(before > 0, 'paused: its orphans wait'); r.paused = false; const srcs: any = {}; const ph = r.packHurt.bind(r); r.packHurt = (a, b, o, n) => { srcs[o?.source] = (srcs[o?.source] || 0) + 1; return ph(a, b, o, n); };
    t = step(r, t, 2, () => { r.player.invulnerableUntil = 0; r.player.hp = r.player.maxHp; }); assert.equal(live(dead), 0, `swept after load (was ${before})`); assert.ok(!srcs.bruQuake && !srcs.bruGrenade, `its old ring and grenade never land (${JSON.stringify(srcs)})`); }
  // a pause: the sweep waits for a real frame
  const e: any = { dead: true, packKind: true, kind: 'bruiserScreen', xFx: { marks: [{ on: true }] } }; packDeathFrame(e, { dt: 0, enemies: [e], player: { x: 0, y: 0, hp: 1 } }); assert.equal(foeFxLive(e), 1, 'paused: untouched');
  const done: any = { dead: true, packKind: true, kind: 'errata', fxSwept: true, xFx: { marks: [{ on: true }] } }; packDeathFrame(done, { dt: DT, enemies: [done], player: { x: 0, y: 0, hp: 1 } }); assert.equal(foeFxLive(done), 1, 'a settled one is never visited again');
});
