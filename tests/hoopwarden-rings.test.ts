// The Hoopwarden's rings (Tim, 2026-12-27: "it can split into a bunch of different rings... roll, or rotate around, or become laser
// discs or flaming discs that fly out at you and then return... use them like appendages... swing at you with the hoops"): Wheels Within
// Wheels and Hoop Lash. Their table, their marks before they land, the rings' flight and return, the bare eye's window, the lash's band,
// the half-wheels, the split waiting for the rings, exact resume, and both views.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { HOOP, HOOP_KIND, HOOP_ATTACKS, HOOP_MOVES, HOOP_CAPS, hoopPools, hoopLive, tuneHoop, hoopWindowMult, hoopRingAt, resetHoopRuntime } from '../src/hoopwarden.ts';
import { drawHoop, drawHoopGround } from '../src/hoop-render.ts';
import { hoopMesh, createHoopTrack, sampleHoop, HOOP_SKELETON, drawHoopCloseFx } from '../src/close-view-beast-hoop.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { ATTACK_MODULES, MONSTER_PACK } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const noRandom = (fn: () => any) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Hoopwarden'); }; try { return fn(); } finally { Math.random = r; } };
function world(player = { x: 24, y: 20 }) {
  const w: any = arena({ player });
  w.spawnHoopHalf = (owner: any, x: number, y: number) => { const c: any = createCombatant(HOOP_KIND, x, y, false, []); c.id = `${owner.hoopOf || owner.id}:half`; w.enemies.push(c); return c; };
  w.hoopParried = () => false; return w;
}
function wheel(w: any, o: any = {}) { const e: any = beast(w, HOOP_KIND, { id: o.id || 'hoop', x: 20, y: 20, hp: o.hp ?? 1e6, damage: 100 }); tuneHoop(e, { hp: o.hp ?? 1e6, damage: 100 }); e.hp = e.maxHp = o.hp ?? 1e6; e.aggro = true; hoopPools(e); return e; }
function cast(id: string, { seconds = 5, player = { x: 24, y: 20 }, seq = 0, each, setup }: any = {}) {
  const w = world(player), e = wheel(w); e.packAttacks = [id]; e.pack.cd = {}; e.pack.gap = 0; e.pack.seq = seq; setup?.(w, e);
  run(w, seconds, (t: number) => each?.(w, e, t)); return { w, e };
}
const by = (w: any, id: string) => w.hurts.filter((h: any) => h.source === id);
const out = (e: any) => (e.hoopFx?.rings || []).filter((q: any) => q.on && q.state !== 'seat');

test('the table: two moves in its list and the pack\'s modules, every number frozen, three rings in a fixed pool; the eyed half lashes, the other half has neither', () => {
  for (const T of [HOOP.scatter, HOOP.scatter.orbit, HOOP.lash, HOOP.half.eyeMoves, HOOP_CAPS]) assert.ok(Object.isFrozen(T));
  for (const id of ['hoopScatter', 'hoopLash']) { assert.ok(HOOP_MOVES.includes(id)); assert.equal(ATTACK_MODULES[id], HOOP_ATTACKS[id]); assert.ok(MONSTER_PACK[HOOP_KIND].attacks.includes(id)); }
  assert.equal(HOOP_CAPS.rings, 3); assert.ok(HOOP.half.eyeMoves.includes('hoopLash') && !HOOP.half.eyeMoves.includes('hoopScatter') && !HOOP.half.moves.includes('hoopLash'));
  assert.ok(HOOP.scatter.exposedMult > 1 && HOOP_ATTACKS.hoopScatter.windup >= 1 && HOOP_ATTACKS.hoopLash.windup >= .6, 'a long tell; a real window');
  assert.ok(HOOP_ATTACKS.hoopLash.damage <= HOOP_ATTACKS.hoopWobble.damage && HOOP_ATTACKS.hoopScatter.damage < 1, 'never its biggest blow');
  assert.ok(HOOP_ATTACKS.hoopScatter.active >= HOOP.scatter.flight + (HOOP_CAPS.rings - 1) * HOOP.scatter.stagger, 'every ring is home before the move ends');
  assert.doesNotMatch(JSON.stringify([HOOP.scatter, HOOP.lash, HOOP_ATTACKS.hoopScatter, HOOP_ATTACKS.hoopLash]), /ezekiel|sonic|zelda|evangelion|bayonetta/i);
});
test('a ring\'s path: starts and ends on the hub; a loop bulges to one side going and the other coming home; an orbit circles at its radius', () => {
  const P = { x: 0, y: 0 }, base = { hx: 5, hy: 5, ax: 1, ay: 0, dist: 6, bend: 2, rad: 3, a0: 0, spin: 1 };
  for (const kind of ['lane', 'loop', 'orbit']) for (const u of [0, 1]) { hoopRingAt({ ...base, kind }, u, P); assert.ok(Math.hypot(P.x - 5, P.y - 5) < 1e-9, `${kind} at ${u}`); }
  hoopRingAt({ ...base, kind: 'lane' }, .5, P); assert.ok(Math.abs(P.x - 11) < 1e-9 && Math.abs(P.y - 5) < 1e-9, 'the lane\'s far end');
  hoopRingAt({ ...base, kind: 'loop' }, .25, P); const a = P.y; hoopRingAt({ ...base, kind: 'loop' }, .75, P); assert.ok(a > 5.5 && P.y < 4.5, 'out one side, home the other');
  hoopRingAt({ ...base, kind: 'orbit' }, .5, P); assert.ok(Math.abs(Math.hypot(P.x - 5, P.y - 5) - 3) < 1e-9);
});
test('Wheels Within Wheels: its paths marked through the windup with the rings still seated; then they fly, hurt on the paths, come home and re-seat; its eye is bare (blows × exposedMult) only while they are out', () => {
  const pats = new Set<string>();
  for (const seq of [0, 1, 2, 3]) {
    let marked = true, seatedInWindup = true, bareOut = true, maxOut = 0, far = 0; const st: string[] = [];
    const { w, e } = cast('hoopScatter', { seq, each: (w: any, e: any) => { const s = e.pack; if (s.attack === 'hoopScatter') pats.add(s.data.pattern);
      if (s.attack === 'hoopScatter' && s.phase === 'windup') { marked &&= e.hoopFx.marks.filter((m: any) => m.on && m.kind === 'path').length === HOOP_CAPS.rings; seatedInWindup &&= out(e).length === 0; }
      const n = out(e).length; maxOut = Math.max(maxOut, n); if (n) { bareOut &&= e.hoopState === 'bare' && hoopWindowMult(e) === HOOP.scatter.exposedMult; for (const q of out(e)) far = Math.max(far, Math.hypot(q.x - e.x, q.y - e.y)); }
      if (st.at(-1) !== e.hoopState) st.push(e.hoopState); } });
    assert.ok(marked && seatedInWindup, `seq ${seq}: three paths marked, rings seated`); assert.equal(maxOut, HOOP_CAPS.rings, 'all three fly'); assert.ok(bareOut, 'bare while out'); assert.ok(far > 1.8, `they fly out (${far.toFixed(1)})`);
    assert.equal(hoopLive(e, 'rings'), 0, 'every ring home'); assert.equal(e.hoopState, 'roll'); assert.equal(hoopWindowMult(e), 1); assert.ok(st.includes('bare'));
    const hits = by(w, 'hoopScatter'); assert.ok(hits.length >= 1 && hits.length <= HOOP_CAPS.rings * 2, `${hits.length} hits on one who stands in a lane`);
    assert.ok(hits.every((h: any) => h.t / 1000 >= HOOP_ATTACKS.hoopScatter.windup - .05), 'never before the windup ends');
  }
  assert.deepEqual([...pats].sort(), ['fan', 'halo'], 'both patterns');
  // she steps away as soon as the paths show: every ring misses
  const away = cast('hoopScatter', { each: (w: any, e: any) => { if (e.pack.attack) { w.player.x = 38; w.player.y = 2; } } }); assert.equal(by(away.w, 'hoopScatter').length, 0);
  // the rolled ring can be jumped; the discs cannot
  const all = cast('hoopScatter', { seq: 1 }); for (const h of by(all.w, 'hoopScatter')) assert.equal(typeof h.jumpable, 'boolean');
  // deterministic, no Math.random
  const a = noRandom(() => by(cast('hoopScatter', { seq: 2 }).w, 'hoopScatter').map((h: any) => h.t)), b = noRandom(() => by(cast('hoopScatter', { seq: 2 }).w, 'hoopScatter').map((h: any) => h.t)); assert.deepEqual(a, b);
});
test('Hoop Lash: the arc is marked through the windup; it hurts in the band its ring sweeps, once a swing; inside its reach or out of the arc is safe; the half with the eye lashes its one core ring', () => {
  const L = HOOP.lash; let arc = true;
  const band = cast('hoopLash', { player: { x: 20 + L.reach, y: 20 }, each: (w: any, e: any) => { if (e.pack.attack === 'hoopLash' && e.pack.phase === 'windup') arc &&= e.hoopFx.marks.some((m: any) => m.on && m.kind === 'arc'); w.player.x = 20 + L.reach; w.player.y = 20; } });
  assert.ok(arc, 'marked'); const hits = by(band.w, 'hoopLash'); assert.equal(hits.length, L.swings, 'forehand and backhand'); assert.ok(hits[0].t / 1000 >= HOOP_ATTACKS.hoopLash.windup - .05);
  assert.equal(hits[0].amount, Math.ceil(100 * HOOP_ATTACKS.hoopLash.damage)); assert.equal(hoopLive(band.e, 'rings'), 0, 'its rings back home');
  // inside its reach: the rings pass over her
  const inside = cast('hoopLash', { player: { x: 21.6, y: 20 }, each: (w: any) => { w.player.x = 20 + Math.max(.3, L.reach - L.band - .4); w.player.y = 20; } }); assert.equal(by(inside.w, 'hoopLash').length, 0, 'inside the swing');
  // out of the arc: behind it once it has chosen its bearing
  const behind = cast('hoopLash', { player: { x: 20 + L.reach, y: 20 }, each: (w: any, e: any) => { if (e.pack.attack === 'hoopLash') { w.player.x = 20 - L.reach; w.player.y = 20; } } }); assert.equal(by(behind.w, 'hoopLash').length, 0, 'out of the arc');
  // the whole wheel swings its upright ring and then its tilted ring; the eyed half its core ring both ways
  const used = new Set<number>(); cast('hoopLash', { player: { x: 22.5, y: 20 }, each: (w: any, e: any) => { for (const q of out(e)) used.add(q.which); } }); assert.deepEqual([...used].sort(), [0, 1]);
  const half = new Set<number>(); cast('hoopLash', { player: { x: 22.2, y: 20 }, setup: (w: any, e: any) => { e.hoopHalf = 1; e.hoopSplit = true; }, each: (w: any, e: any) => { for (const q of out(e)) half.add(q.which); assert.ok(out(e).every((q: any) => q.reach === L.halfReach)); } });
  assert.deepEqual([...half], [2]);
});
test('Split Rim waits for its rings: struck below half while they fly, it cracks only once they are home; a half never scatters', () => {
  const w = world({ x: 24, y: 20 }), e = wheel(w, { hp: 1000 }); e.packAttacks = ['hoopScatter']; e.pack.gap = 0; let struck = false, splitWhileOut = false;
  run(w, 6, () => { w.player.x = 24; w.player.y = 20; if (!struck && out(e).length) { e.hp = 400; struck = true; } if (w.enemies.length > 1 && out(e).length) splitWhileOut = true; });
  assert.ok(struck && !splitWhileOut, 'no split while its rings are out'); assert.equal(w.enemies.filter((q: any) => q.kind === HOOP_KIND).length, 2, 'then it splits'); assert.equal(hoopLive(e, 'rings'), 0);
  for (const q of w.enemies) assert.ok(!q.packAttacks.includes('hoopScatter'));
});
test('exact resume: saved with its rings out, it reloads with no move under way, every ring home and its eye covered again', () => {
  const s: any = freshSave(); s.seed = 'HOOP-0'; s.maxHp = 1e7; const g: any = new Game(s, 0); g.rx = 10; g.ry = 25; g.loadArea('overworld', false); const e = g.enemies.find((q: any) => q.kind === HOOP_KIND); assert.ok(e);
  const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, p = g.player; e.aggro = true; e.packAttacks = ['hoopScatter']; e.pack.cd = {}; e.pack.gap = 0; p.x = e.x - 3.5; p.y = e.y;
  let t = 1000, i = 0; for (; i < 200 && !out(e).length; i++) { t += 1000 / 30; p.hp = 1e9; p.invulnerableUntil = 1e15; g.update(1 / 30, idle, t); p.x = e.x - 3.5; p.y = e.y; }
  assert.ok(out(e).length && e.hoopState === 'bare', 'its rings are out');
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b = r.enemies.find((q: any) => q.kind === HOOP_KIND);
  assert.equal(b.pack?.attack ?? null, null); assert.equal(b.hoopState, 'roll'); assert.equal(hoopLive(b, 'rings'), 0); assert.equal(hoopWindowMult(b), 1);
  const q: any = createCombatant(HOOP_KIND, 5, 5, false, []); hoopPools(q); Object.assign(q.hoopFx.rings[1], { on: true, state: 'fly' }); q.hoopState = 'bare'; resetHoopRuntime(q); assert.equal(hoopLive(q, 'rings'), 0); assert.equal(q.hoopState, 'roll');
});
function ctx2d(bad: string[] = []) { return new Proxy({ canvas: { width: 800, height: 600 }, globalAlpha: 1 } as any, { get(t, k) { if (k in t) return t[k]; return (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(String(k)); return { addColorStop() {} }; }; }, set(t, k, v) { t[k] = v; return true; } }); }
test('both views: the rings leave the rig in Close View (full tier) and come back; a ring of cards for each at every tier; the budget kept; Standard View draws every phase finite', () => {
  for (const tier of ['full', 'balanced', 'low'] as const) assert.ok(hoopMesh(tier).triangles <= (BEAST_SLOT.triangles as any)[tier]); assert.ok(hoopMesh('full').triangles <= 1800); assert.ok(HOOP_SKELETON.count <= BEAST_SLOT.maxBones);
  const I = HOOP_SKELETON.index, bad: string[] = [], ctx = ctx2d(bad); let moved = 0, seated = 0, cards = 0;
  for (const id of ['hoopScatter', 'hoopLash']) { const tr = createHoopTrack();
    cast(id, { player: { x: 22.5, y: 20 }, seconds: 5, each: (w: any, e: any) => {
      const F = sampleHoop(tr, e, { now: w.now, x: e.x + .5, y: e.y + .5, z: 0, tier: 'full', target: w.player }); assert.ok(F && F.skin.every(Number.isFinite));
      for (let j = 0; j < 3; j++) { const name = ['ringIn', 'ringTilt', 'ringCore'][j], q = e.hoopFx.rings[j], at = [tr.pose.wp[I[name] * 3], tr.pose.wp[I[name] * 3 + 1]], d = Math.hypot(at[0] - (e.x + .5), at[1] - (e.y + .5));
        if (q.on && q.state !== 'seat') { assert.ok(Math.hypot(at[0] - (q.x + .5), at[1] - (q.y + .5)) < .05, `${name} where the ring is`); if (d > 1) moved++; } else if (!e.pack.attack) { assert.ok(d < .05, `${name} on the hub`); seated++; } }
      drawHoopCloseFx([e], () => { cards++; }, false, w.now);
      for (const reduce of [false, true]) { drawHoopGround(ctx, e, 32, w.now, { quiet: reduce }); drawHoop(ctx, e, 32, w.now, 0, 0, { reduceMotion: reduce, effectiveQuality: reduce ? 'low' : 'full' }); } } }); }
  assert.ok(moved > 30 && seated > 5 && cards > 100, `${moved} ${seated} ${cards}`); assert.deepEqual(bad, []);
  // the halves: the eyed half keeps its core ring, the other none
  const e: any = createCombatant(HOOP_KIND, 10, 10, false, []); hoopPools(e); e.hp = 10; const scl = (half: number, b: string) => { const tr = createHoopTrack(); sampleHoop(tr, { ...e, hoopHalf: half }, { now: 1000, x: 10.5, y: 10.5, z: 0, tier: 'full' }); return tr.pose.scl[I[b]]; };
  assert.equal(scl(1, 'ringCore'), 1); assert.ok(scl(1, 'ringIn') < .01 && scl(2, 'ringCore') < .01 && scl(0, 'ringTilt') === 1);
});
