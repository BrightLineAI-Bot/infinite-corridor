// Tim, 2026-12-30: past ring 1000, in the Ink Wastes, the Astral Worm's kin "don't really do many of the astral worm's moves... they
// don't like launch balls... not even really a threat". The five kin (far-realms.ts FAR_INK) now carry a creature-scale cut of the
// Worm's kit (void-worms.ts VOID_WORM): the Ink Volley (its three ink balls), the Ink Rings, and its trample, pounce and pool.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VOID_WORM, VOID_WORM_KINDS, voidWormShells, voidWormRoom, drawVoidWormEffect, voidWormKit } from '../src/void-worms.ts';
import { FAR_INK, farRealmAt } from '../src/far-realms.ts';
import { MONSTER_PACK, PACK_KINDS, ATTACK_MODULES, updatePackMonster, tickPackEffects, addPackEffect, PACK_EFFECT_CAP, packDeathFrame, effectFootprint } from '../src/monster-pack.ts';
import { PACK_ACTION_FAMILIES } from '../src/actor-presentation.ts';
import { createCombatant } from '../src/combat.ts';
import { regionalThreat } from '../src/world.ts';
import { regionalScale, Game } from '../src/game.ts';
import { freshSave } from '../src/types.ts';

const WORM_MOVES = new Set(['inkVolley', 'inkRings', 'ramCharge', 'leapSlam', 'diveBomb', 'groundRupture']);
const open = (x: number, y: number) => x >= 0 && y >= 0 && x < 40 && y < 40;
function fixture() {
  const w: any = { player: { x: 20, y: 20, hp: 1e9 }, dt: 1 / 30, now: 0, enemies: [], fx: [], hits: [], playerVelocity: { x: 0, y: 0 }, open, tileOpen: (x: number, y: number) => open(x - .5, y - .5), los: () => true,
    move(e: any, dx: number, dy: number) { if (!open(e.x + dx, e.y + dy)) return false; e.x += dx; e.y += dy; return true; },
    hurt(src: any, amount: number, o: any = {}) { w.hits.push({ by: src?.id || null, amount, source: o.source || src?.pack?.attack || '?', t: Math.round(w.now) }); return true; },
    slow() {}, push() { return true; }, pull() {}, poison() {}, stun() {}, addEffect(f: any) { addPackEffect(w.fx, f, w.now); }, effects: () => w.fx };
  return w;
}
const worm = (kind: string, x: number, y: number, n = 1) => Object.assign(createCombatant(kind, x, y, false, []), { id: `${kind}-${n}`, aggro: true, farInk: true });
// The Wayfarer drifts about at the edge of their reach, as one fighting them does (never still, never far).
function run(w: any, seconds: number, log?: (w: any) => void) {
  const moves: Record<string, Record<string, number>> = {}, last: Record<string, any> = {};
  for (let t = 0; t < seconds; t += w.dt) {
    w.now += w.dt * 1000; const px = w.player.x; w.player.x = 20 + Math.sin(t / 2.3) * 3.2; w.player.y = 20 + Math.cos(t / 3.1) * 2.4; w.playerVelocity = { x: (w.player.x - px) / w.dt, y: 0 };
    for (const e of w.enemies) { updatePackMonster(e, w); const a = e.pack?.attack || null; if (a && a !== last[e.id]) ((moves[e.kind] ||= {})[a] = (moves[e.kind][a] || 0) + 1); last[e.id] = a; }
    w.fx = tickPackEffects(w.fx, w); log?.(w);
  }
  return moves;
}

test('each kin carries the Worm\'s kit: its volley and at least one more of its moves, every module known and posed', () => {
  assert.deepEqual([...VOID_WORM_KINDS].sort(), [...FAR_INK.kinds].sort());
  for (const k of VOID_WORM_KINDS) {
    const d = MONSTER_PACK[k]; assert.deepEqual(d.attacks, [...VOID_WORM.kits[k]], k); assert.ok(d.attacks.includes('inkVolley'), `${k} launches balls`);
    assert.ok(d.attacks.filter((id: string) => WORM_MOVES.has(id) && id !== 'inkVolley').length >= 1, `${k} has another Worm move`);
    for (const id of d.attacks) { assert.ok(ATTACK_MODULES[id], id); assert.ok(PACK_ACTION_FAMILIES[id], `${id} has a pose family`); }
    assert.ok(!PACK_KINDS.includes(k), 'still only in the Ink Wastes');
  }
  for (const id of ['inkVolley', 'inkRings']) { const A = ATTACK_MODULES[id]; assert.ok(A.damage <= 1 && A.cooldown < 5 && A.windup >= .4, `${id}: a creature's share, a short cooldown, a fair tell`); }
});

test('over 30 s in range each kin uses its ink volley and at least one other Worm move, and lands blows', () => {
  for (const k of VOID_WORM_KINDS) {
    const w = fixture(), e = worm(k, 17, 20); w.enemies.push(e); const moves = run(w, 30)[k] || {};
    assert.ok((moves.inkVolley || 0) >= 3, `${k} volleys: ${JSON.stringify(moves)}`);
    assert.ok(Object.keys(moves).some((id) => id !== 'inkVolley' && WORM_MOVES.has(id)), `${k} uses another Worm move: ${JSON.stringify(moves)}`);
    assert.ok(w.hits.some((h: any) => h.source === 'inkVolley'), `${k}'s balls land`); assert.ok(w.hits.length >= 6, `${k} is a threat (${w.hits.length} blows)`);
  }
});

test('in the game: an Ink Wastes kin past ring 1000 launches its balls at the Wayfarer', () => {
  const seed = 'FAR719'; let at: number[] | null = null;
  for (let a = 0; a < 6.28 && !at; a += .004) { const rx = Math.round(Math.cos(a) * 1150), ry = Math.round(Math.sin(a) * 1150); if (farRealmAt(seed, rx, ry)?.type === 'ink') at = [rx, ry]; }
  const s: any = freshSave(); s.seed = seed; Object.assign(s.session, { area: 'overworld', rx: at![0], ry: at![1], x: 16, y: 16 }); const g: any = new Game(s, 0); assert.equal(g.farRealm?.type, 'ink');
  const e = g.enemies.find((q: any) => FAR_INK.kinds.includes(q.kind) && !q.dead); assert.ok(e, 'a kin'); g.enemies = [e];
  const inp = { state: { x: 0, y: 0 }, consume: () => false, held: () => false }; let t = 5000, volleys = 0, balls = 0, last = null;
  const px = e.x + 3, py = e.y; g.player.x = px; g.player.y = py; e.aggro = true;
  for (let f = 0; f < 30 * 60; f++) { g.player.hp = g.save.maxHp; g.player.x = px; g.player.y = py; e.hp = e.maxHp; g.update(1 / 60, inp, t += 1000 / 60); const a = e.pack?.attack || null; if (a === 'inkVolley' && last !== a) volleys++; last = a; balls = Math.max(balls, (g.packEffects || []).filter((q: any) => q.kind === 'inkBall').length); }
  assert.ok(volleys >= 3, `${e.kind} volleyed ${volleys} times`); assert.ok(balls >= 1, 'its balls in the air'); assert.ok(e.inkKit === VOID_WORM.version);
});

test('a blow stays within ordinary-creature bounds at ring 1000 and ring 2000 (its regional scaling, never the Worm\'s)', () => {
  const ordinary = PACK_KINDS.filter((k) => !MONSTER_PACK[k].unique && !MONSTER_PACK[k].worldBeast && MONSTER_PACK[k].attacks?.length);
  for (const ring of [1000, 2000]) {
    const q = regionalThreat(ring, 0), hit = (e: any, id: string) => Math.ceil(e.damage * (ATTACK_MODULES[id]?.damage ?? 1));
    let top = 0; const bites: number[] = [];
    for (const k of ordinary) { const e = regionalScale(createCombatant(k, 5, 5, false, []), q); for (const id of MONSTER_PACK[k].attacks) if (ATTACK_MODULES[id]) top = Math.max(top, hit(e, id)); if (MONSTER_PACK[k].attacks.includes('bite')) bites.push(hit(e, 'bite')); }
    bites.sort((a, b) => a - b); const median = bites[Math.floor(bites.length / 2)];
    for (const k of VOID_WORM_KINDS) {
      const e = regionalScale(createCombatant(k, 5, 5, false, []), q);
      for (const id of VOID_WORM.kits[k]) { const h = hit(e, id); assert.ok(h <= top, `${k} ${id} at ring ${ring}: ${h} > ordinary top ${top}`); }
      for (const id of ['inkVolley', 'inkRings']) if (VOID_WORM.kits[k].includes(id)) { const h = hit(e, id); assert.ok(h >= median * .5 && h <= median * 1.6, `${k} ${id} at ring ${ring}: ${h} vs ordinary bite ${median}`); }
      assert.ok(e.maxHp < regionalScale(createCombatant('thunderhorn', 5, 5, false, []), q).maxHp * 1.5, `${k}'s health an ordinary creature's`);
    }
  }
});

test('six at once: pools stay bounded, the ink in the air keeps to its area cap, a still Wayfarer is caught by one ball a volley', () => {
  const w = fixture(); VOID_WORM_KINDS.concat(['inkStrider']).forEach((k, i) => w.enemies.push(worm(k, 20 + Math.cos(i) * 3, 20 + Math.sin(i) * 3, i)));
  let maxFx = 0, maxBalls = 0, maxRings = 0;
  run(w, 40, (w) => { maxFx = Math.max(maxFx, w.fx.length); let b = 0, r = 0; for (const f of w.fx) { if (f.kind === 'inkBall' && (f.arming > 0 || f.life > 0)) b++; if (f.kind === 'inkRing' && (f.arming > 0 || f.life > 0)) r++; } maxBalls = Math.max(maxBalls, b); maxRings = Math.max(maxRings, r); });
  assert.ok(maxFx <= PACK_EFFECT_CAP, `${maxFx} effects`); assert.ok(maxBalls <= VOID_WORM.volley.airCap && maxBalls >= VOID_WORM.volley.count, `${maxBalls} balls`); assert.ok(maxRings <= VOID_WORM.rings.airCap, `${maxRings} rings`);
  assert.equal(w.enemies.length, 6, 'no summons');
  const fx: any[] = []; for (let i = 0; i < VOID_WORM.volley.airCap; i++) fx.push({ kind: 'inkBall', arming: 1 }); assert.equal(voidWormRoom(fx, 'inkBall', 3), false); assert.equal(voidWormRoom(fx.slice(3), 'inkBall', 3), true);
  // One volley at a Wayfarer standing still: the middle ball on her, the others clear of her.
  const e = { id: 'x', x: 0, y: 0 }, P = { x: 3, y: 0 }, shells = voidWormShells(e, P, { x: 0, y: 0 }, 1), reach = VOID_WORM.volley.radius + VOID_WORM.volley.pad;
  assert.equal(shells.filter((q) => Math.hypot(q.x - P.x, q.y - P.y) <= reach).length, 1);
  const close = voidWormShells(e, { x: .2, y: 0 }, { x: 0, y: 0 }, 1); assert.equal(close.filter((q) => Math.hypot(q.x - .2, q.y) <= reach).length, 1, 'point blank too');
});

test('a worm\'s death takes its balls and rings with it, and they never land afterwards', () => {
  for (const kind of ['inkPool', 'inkStrider']) {
    const w = fixture(), e = worm(kind, 18, 20); w.enemies.push(e); let mine = 0;
    run(w, 30, (w) => { if (!mine && w.fx.some((f: any) => f.owner === e.id && (f.kind === 'inkBall' || f.kind === 'inkRing') && f.arming > 0)) mine = w.now; });
    assert.ok(mine, `${kind} had ink in the air`);
    const w3 = fixture(), e3 = worm(kind, 18, 20); w3.enemies.push(e3); let killed = false, after = 0;
    for (let t = 0; t < 35; t += w3.dt) {
      w3.now += w3.dt * 1000; w3.player.x = 20 + Math.sin(t / 2.3) * 3.2; w3.player.y = 20 + Math.cos(t / 3.1) * 2.4;
      if (!killed && w3.fx.some((f: any) => f.owner === e3.id && (f.kind === 'inkBall' || f.kind === 'inkRing') && f.arming > 0)) { killed = true; e3.hp = 0; e3.dead = true; after = w3.hits.length; }
      if (killed) packDeathFrame(e3, w3); else updatePackMonster(e3, w3);
      w3.fx = tickPackEffects(w3.fx, w3);
    }
    assert.ok(killed); assert.equal(w3.fx.filter((f: any) => f.owner === e3.id && (f.kind === 'inkBall' || f.kind === 'inkRing')).length, 0, 'its ink is gone'); assert.equal(w3.hits.length, after, 'nothing of it lands after its death');
  }
  // An owner simply gone (unloaded) leaves no ink either.
  const w = fixture(); w.addEffect({ kind: 'inkBall', owner: 'gone', x: 20, y: 20, radius: .5, arming: .3, armTotal: .3, life: .3, total: .3, damage: 9 });
  for (let i = 0; i < 30; i++) w.fx = tickPackEffects(w.fx, w); assert.equal(w.fx.length, 0); assert.equal(w.hits.length, 0);
});

test('deterministic: the same fight twice is the same, blow for blow', () => {
  const fight = () => { const w = fixture(); ['inkPool', 'inkMaw', 'inkWing'].forEach((k, i) => w.enemies.push(worm(k, 16 + i * 3, 17, i))); const moves = run(w, 20); return JSON.stringify({ moves, hits: w.hits, fx: w.fx, at: w.enemies.map((e: any) => [e.x, e.y, e.pack]) }); };
  assert.equal(fight(), fight());
});

test('an older kin (an earlier snapshot) takes the kit on its first frame, once', () => {
  const e: any = worm('inkGriffin', 18, 20); e.packAttacks = ['diveBomb', 'clawSweep']; delete e.inkKit; e.attackCooldownScale = 1;
  assert.equal(voidWormKit(e), true); assert.deepEqual(e.packAttacks, [...VOID_WORM.kits.inkGriffin]); assert.equal(e.attackCooldownScale, VOID_WORM.cooldownScale);
  assert.equal(voidWormKit(e), false); assert.equal(e.attackCooldownScale, VOID_WORM.cooldownScale, 'never compounded');
  assert.equal(voidWormKit({ kind: 'thunderhorn' }), false, 'only the kin');
});

test('its ink draws flat (no gradients), each ball\'s footprint is its real hit, a ring draws its own band', () => {
  const calls: string[] = []; const ctx: any = new Proxy({}, { get: (_, k: string) => k === 'createLinearGradient' || k === 'createRadialGradient' ? (() => { calls.push('gradient'); return { addColorStop() {} }; }) : () => { calls.push(k); }, set: () => true });
  for (const f of [{ kind: 'inkBall', x: 3, y: 3, radius: .55, arming: .3, armTotal: .6, from: { x: 0, y: 0 }, life: .3, damage: 5 }, { kind: 'inkBall', x: 3, y: 3, radius: .55, arming: 0, life: .1, total: .3, damage: 5 }, { kind: 'inkRing', x: 3, y: 3, inner: 1, radius: 1.8, arming: .2, life: .1, damage: 5 }, { kind: 'inkRing', x: 3, y: 3, inner: 1, radius: 1.8, arming: 0, life: .1, damage: 5 }]) drawVoidWormEffect(ctx, f, 32, 1000, {});
  assert.ok(!calls.includes('gradient')); assert.ok(calls.filter((c) => c === 'ellipse').length > 6);
  assert.equal(effectFootprint({ kind: 'inkBall', radius: .55, life: .3, damage: 5 }), .55 + VOID_WORM.volley.pad); assert.equal(effectFootprint({ kind: 'inkRing', radius: 1.8, life: .3, damage: 5 }), 0);
});
