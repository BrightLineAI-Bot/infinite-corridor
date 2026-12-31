// Tim, 2026-12-30: past ring 1000, in the Ink Wastes, the Astral Worm's kin "don't really do many of the astral worm's moves... they
// don't like launch balls... not even really a threat"; then "update all the inky monsters in that area... more aggressive... vary
// them across the creatures... do more damage and actually try and fight you and kill you". Every inky creature now fights with a
// cut of the Worm's kit (void-worms.ts VOID_WORM): volley, rings, beam, mirage, trample, pounce, stoop and pool, varied by creature.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VOID_WORM, VOID_WORM_KINDS, VOID_WORM_MOVES, voidWormShells, voidWormRoom, voidMirageRoom, drawVoidWormEffect, voidWormKit, voidWormRider, voidWormDamage } from '../src/void-worms.ts';
import { FAR_INK, farRealmAt } from '../src/far-realms.ts';
import { MONSTER_PACK, PACK_KINDS, ATTACK_MODULES, updatePackMonster, tickPackEffects, addPackEffect, PACK_EFFECT_CAP, packDeathFrame, effectFootprint } from '../src/monster-pack.ts';
import { PACK_ACTION_FAMILIES } from '../src/actor-presentation.ts';
import { createCombatant } from '../src/combat.ts';
import { regionalThreat } from '../src/world.ts';
import { regionalScale, Game } from '../src/game.ts';
import { freshSave } from '../src/types.ts';

// The Worm's moves at a creature's scale: its own four, and its trample, pounce, stoop and pool as the pack's.
const WORM_MOVES = new Set([...VOID_WORM_MOVES, 'ramCharge', 'leapSlam', 'diveBomb', 'groundRupture']);
const INK_FX = new Set(['inkBall', 'inkRing', 'inkBeam']);
const open = (x: number, y: number) => x >= 0 && y >= 0 && x < 40 && y < 40;
function fixture() {
  const w: any = { player: { x: 20, y: 20, hp: 1e9 }, dt: 1 / 30, now: 0, enemies: [], fx: [], hits: [], playerVelocity: { x: 0, y: 0 }, open, tileOpen: (x: number, y: number) => open(x - .5, y - .5), los: () => true,
    move(e: any, dx: number, dy: number) { if (!open(e.x + dx, e.y + dy)) return false; e.x += dx; e.y += dy; return true; },
    hurt(src: any, amount: number, o: any = {}) { if (src?.illusion) return false; w.hits.push({ by: src?.id || null, amount, source: o.source || src?.pack?.attack || '?', t: Math.round(w.now) }); return true; },
    slow() {}, push() { return true; }, pull() {}, poison() {}, stun() {}, addEffect(f: any) { addPackEffect(w.fx, f, w.now); }, effects: () => w.fx,
    // as game.ts packWorld.spawnIllusion: a one-hit copy of its maker
    spawnIllusion(owner: any, x: number, y: number, i: number) { const c = Object.assign(createCombatant(owner.kind, x, y, false, []), { id: `${owner.id}:illusion:${Math.round(w.now)}:${i}`, illusion: true, noRewards: true, summonedBy: owner.id, bornAt: w.now, hp: 1, maxHp: 1, aggro: true, ...(owner.farInk ? { farInk: true } : {}), packAttacks: (owner.packAttacks || []).filter((a: string) => !['mirrorClones', 'mirrorSwap'].includes(a)), packBossAttacks: [] }); w.enemies.push(c); return c; } };
  return w;
}
const worm = (kind: string, x: number, y: number, n = 1) => Object.assign(createCombatant(kind, x, y, false, []), { id: `${kind}-${n}`, aggro: true, farInk: true });
// The Wayfarer drifts about at the edge of their reach, as one fighting them does (never still, never far).
function run(w: any, seconds: number, log?: (w: any) => void) {
  const moves: Record<string, Record<string, number>> = {}, last: Record<string, any> = {};
  for (let t = 0; t < seconds; t += w.dt) {
    w.now += w.dt * 1000; const px = w.player.x; w.player.x = 20 + Math.sin(t / 2.3) * 3.2; w.player.y = 20 + Math.cos(t / 3.1) * 2.4; w.playerVelocity = { x: (w.player.x - px) / w.dt, y: 0 };
    for (const e of [...w.enemies]) { updatePackMonster(e, w); if (e.illusion) continue; const a = e.pack?.attack || null; if (a && a !== last[e.id]) ((moves[e.kind] ||= {})[a] = (moves[e.kind][a] || 0) + 1); last[e.id] = a; }
    w.enemies = w.enemies.filter((e: any) => !e.dead); w.fx = tickPackEffects(w.fx, w); log?.(w);
  }
  return moves;
}

test('the five kin each have their own identity from the Worm\'s kit, and together they carry all of it', () => {
  assert.deepEqual([...VOID_WORM_KINDS].sort(), [...FAR_INK.kinds].sort());
  const seen = new Set<string>(), shapes = new Set<string>();
  for (const k of VOID_WORM_KINDS) {
    const d = MONSTER_PACK[k]; assert.deepEqual(d.attacks, [...VOID_WORM.kits[k]], k); assert.ok(!PACK_KINDS.includes(k), 'still only in the Ink Wastes');
    const worm = d.attacks.filter((id: string) => WORM_MOVES.has(id)); assert.ok(worm.length >= 2, `${k}: ${worm}`); worm.forEach((id: string) => seen.add(id)); shapes.add(worm.slice().sort().join());
    for (const id of d.attacks) { assert.ok(ATTACK_MODULES[id], id); assert.ok(PACK_ACTION_FAMILIES[id], `${id} has a pose family`); }
  }
  assert.equal(shapes.size, VOID_WORM_KINDS.length, 'no two kin share a kit'); for (const id of WORM_MOVES) assert.ok(seen.has(id), `${id} is somewhere among the kin`);
  assert.ok(VOID_WORM_KINDS.some((k) => !VOID_WORM.kits[k].includes('inkVolley')), 'not every kin spits');
  assert.ok(VOID_WORM_KINDS.filter((k) => VOID_WORM.kits[k].includes('inkBeam')).every((k) => ['hover', 'fly'].includes(MONSTER_PACK[k].movement)), 'the beam is a flier\'s');
  for (const [k, add] of Object.entries(VOID_WORM.painted)) { assert.ok(MONSTER_PACK[k] && PACK_KINDS.includes(k) || k === 'duskBlob', k); for (const id of add) assert.ok(WORM_MOVES.has(id), id); }
  for (const k of FAR_INK.painted) assert.ok(VOID_WORM.painted[k], `${k} (painted by the realm) has its own Worm moves`);
  for (const id of VOID_WORM_MOVES) { const A = ATTACK_MODULES[id]; assert.ok(A.damage <= 1 && A.windup >= .4, `${id}: a creature's share, a fair tell`); }
  assert.ok(VOID_WORM.cooldownScale <= .6 && VOID_WORM.cooldownScale >= .5 && VOID_WORM.damageScale === 1.5);
});

test('over 30 s in range each kin uses at least two of the Worm\'s moves and lands blows', () => {
  for (const k of VOID_WORM_KINDS) {
    const w = fixture(), e = worm(k, 17, 20); w.enemies.push(e); const moves = run(w, 30)[k] || {};
    const used = Object.keys(moves).filter((id) => WORM_MOVES.has(id)); assert.ok(used.length >= 2, `${k}: ${JSON.stringify(moves)}`);
    for (const id of VOID_WORM.kits[k]) if (VOID_WORM_MOVES.includes(id)) assert.ok(moves[id] >= 2, `${k} uses its ${id}: ${JSON.stringify(moves)}`);
    assert.ok(w.hits.length >= 6, `${k} is a threat (${w.hits.length} blows)`);
    if (VOID_WORM.kits[k].includes('inkVolley')) assert.ok(w.hits.some((h: any) => h.source === 'inkVolley'), `${k}'s balls land`);
    if (VOID_WORM.kits[k].includes('inkBeam')) assert.ok(w.hits.some((h: any) => h.source === 'inkBeam'), `${k}'s beam finds her`);
  }
});

test('every painted creature adds its own Worm moves; the older creatures cast the Worm\'s ink beside their blows', () => {
  for (const [k, add] of Object.entries(VOID_WORM.painted)) {
    const w = fixture(), e = worm(k, 17, 20); w.enemies.push(e); const own = [...e.packAttacks];
    const moves = run(w, 30)[k] || {}; assert.equal(e.inkKit, VOID_WORM.version, k); for (const id of own) assert.ok(e.packAttacks.includes(id), `${k} keeps ${id}`);
    for (const id of add) { assert.ok(e.packAttacks.includes(id), `${k} has ${id}`); assert.ok(moves[id] >= 1, `${k} uses ${id}: ${JSON.stringify(moves)}`); }
  }
  const other = PACK_KINDS.find((k) => !VOID_WORM.painted[k] && !MONSTER_PACK[k].unique && MONSTER_PACK[k].brain === 'duelist')!, q = worm(other, 17, 20); voidWormKit(q);
  for (const id of VOID_WORM.paintedDefault) assert.ok(q.packAttacks.includes(id), `${other} takes the default`);
  const plain = Object.assign(createCombatant('thunderhorn', 17, 20, false, []), { id: 'plain', aggro: true }), w0 = fixture(); w0.enemies.push(plain); run(w0, 2);
  assert.ok(!plain.inkKit && !plain.packAttacks.includes('inkRings'), 'outside the realm, nothing changes');
  // An older creature (combat.ts kind, not the pack's brain): ink every `every` seconds in reach, its damage the realm's once.
  for (const kind of ['ashenHound', 'rootBrute', 'sparkWarden']) {
    const w = fixture(), e: any = Object.assign(createCombatant(kind, 18, 20, false, []), { id: `${kind}-old`, aggro: true, farInk: true }), d0 = e.damage; w.enemies.push(e);
    const cast: string[] = []; for (let t = 0; t < 20; t += w.dt) { w.now += w.dt * 1000; w.player.x = 20 + Math.sin(t / 2) * 1.5; const m = voidWormRider(e, w); if (m) cast.push(m); w.fx = tickPackEffects(w.fx, w); }
    assert.ok(cast.length >= 4 && cast.includes('inkVolley') && cast.includes('inkRings'), `${kind}: ${cast}`); assert.equal(e.damage, Math.round(d0 * VOID_WORM.damageScale), 'once');
    assert.ok(w.hits.some((h: any) => h.by === e.id), `${kind}'s ink lands`);
    assert.equal(voidWormRider(Object.assign(createCombatant(kind, 18, 20, false, []), { aggro: true }), w), '', 'not inky: nothing');
  }
});

test('in the game: the inky creatures past ring 1000 throw the Worm\'s moves at the Wayfarer', () => {
  const seed = 'FAR719'; let at: number[] | null = null;
  for (let a = 0; a < 6.28 && !at; a += .004) { const rx = Math.round(Math.cos(a) * 1150), ry = Math.round(Math.sin(a) * 1150); if (farRealmAt(seed, rx, ry)?.type === 'ink') at = [rx, ry]; }
  const s: any = freshSave(); s.seed = seed; Object.assign(s.session, { area: 'overworld', rx: at![0], ry: at![1], x: 16, y: 16 }); const g: any = new Game(s, 0); assert.equal(g.farRealm?.type, 'ink');
  const e = g.enemies.find((q: any) => VOID_WORM_KINDS.includes(q.kind) && VOID_WORM.kits[q.kind].includes('inkVolley') && !q.dead) || g.enemies.find((q: any) => FAR_INK.kinds.includes(q.kind) && !q.dead); assert.ok(e, 'a kin'); g.enemies = [e];
  const inp = { state: { x: 0, y: 0 }, consume: () => false, held: () => false }; let t = 5000, worm = 0, last = null;
  const px = e.x + 3, py = e.y; g.player.x = px; g.player.y = py; e.aggro = true;
  for (let f = 0; f < 30 * 60; f++) { g.player.hp = g.save.maxHp; g.player.x = px; g.player.y = py; e.hp = e.maxHp; g.update(1 / 60, inp, t += 1000 / 60); const a = e.pack?.attack || null; if (a && last !== a && WORM_MOVES.has(a)) worm++; last = a; }
  assert.ok(worm >= 4, `${e.kind} used the Worm's moves ${worm} times`); assert.equal(e.inkKit, VOID_WORM.version); assert.ok(e.farInk);
  assert.ok(g.enemies.filter((q: any) => q.farInk && !q.packKind).every((q: any) => true));
});

test('blows: 1.5 times a creature\'s regional hit in the realm, a creature\'s and never the Worm\'s, at ring 1000 and ring 2000', () => {
  const ordinary = PACK_KINDS.filter((k) => !MONSTER_PACK[k].unique && !MONSTER_PACK[k].worldBeast && MONSTER_PACK[k].attacks?.length);
  for (const ring of [1000, 2000]) {
    const q = regionalThreat(ring, 0), hit = (e: any, id: string) => Math.ceil(e.damage * (ATTACK_MODULES[id]?.damage ?? 1) * voidWormDamage(e));
    let top = 0; const bites: number[] = [];
    for (const k of ordinary) { const e = regionalScale(createCombatant(k, 5, 5, false, []), q); for (const id of MONSTER_PACK[k].attacks) if (ATTACK_MODULES[id]) top = Math.max(top, hit(e, id)); if (MONSTER_PACK[k].attacks.includes('bite')) bites.push(hit(e, 'bite')); }
    bites.sort((a, b) => a - b); const median = bites[Math.floor(bites.length / 2)];
    for (const k of [...VOID_WORM_KINDS, ...Object.keys(VOID_WORM.painted)]) {
      const plain = regionalScale(createCombatant(k, 5, 5, false, []), q), inky = Object.assign(regionalScale(createCombatant(k, 5, 5, false, []), q), { farInk: true });
      for (const id of [...(MONSTER_PACK[k].attacks || []), ...(VOID_WORM.kits[k] || VOID_WORM.painted[k] || [])]) { const a = ATTACK_MODULES[id]; if (!a || !(a.damage > 0)) continue;
        const h = hit(inky, id); assert.ok(Math.abs(h - Math.ceil(plain.damage * a.damage * 1.5)) <= 1, `${k} ${id} at ring ${ring}: 1.5x`); assert.ok(h <= top * VOID_WORM.damageScale, `${k} ${id}: ${h} past an ordinary top ${top} x1.5`); }
      for (const id of VOID_WORM_MOVES) if ((VOID_WORM.kits[k] || VOID_WORM.painted[k] || []).includes(id) && ATTACK_MODULES[id].damage > 0) { const h = hit(inky, id); assert.ok(h >= median * .25 && h <= median * 2.4, `${k} ${id} at ring ${ring}: ${h} vs ordinary bite ${median}`); }
      if (VOID_WORM_KINDS.includes(k)) assert.ok(plain.maxHp < regionalScale(createCombatant('thunderhorn', 5, 5, false, []), q).maxHp * 1.5, `${k}'s health an ordinary creature's`);
    }
  }
});

test('a pack at once: pools bounded, ink in the air and decoys under their area caps, the actor cap kept', () => {
  const w = fixture(); [...VOID_WORM_KINDS, 'inkMaw', 'inkWing', 'lumenWraith'].forEach((k, i) => w.enemies.push(worm(k, 20 + Math.cos(i) * 3, 20 + Math.sin(i) * 3, i)));
  const max: Record<string, number> = { fx: 0, inkBall: 0, inkRing: 0, inkBeam: 0, decoys: 0, actors: 0 };
  run(w, 40, (w) => { max.fx = Math.max(max.fx, w.fx.length); const n: Record<string, number> = { inkBall: 0, inkRing: 0, inkBeam: 0 }; for (const f of w.fx) if (INK_FX.has(f.kind) && (f.arming > 0 || f.life > 0)) n[f.kind]++; for (const k in n) max[k] = Math.max(max[k], n[k]);
    max.decoys = Math.max(max.decoys, w.enemies.filter((e: any) => e.illusion && !e.dead).length); max.actors = Math.max(max.actors, w.enemies.filter((e: any) => !e.dead).length); });
  assert.ok(max.fx <= PACK_EFFECT_CAP, `${max.fx} effects`);
  assert.ok(max.inkBall <= VOID_WORM.volley.airCap && max.inkBall >= VOID_WORM.volley.count, `${max.inkBall} balls`); assert.ok(max.inkRing <= VOID_WORM.rings.airCap, `${max.inkRing} rings`); assert.ok(max.inkBeam <= VOID_WORM.beam.airCap && max.inkBeam >= 1, `${max.inkBeam} beams`);
  assert.ok(max.decoys >= 1 && max.decoys <= VOID_WORM.mirage.areaCap, `${max.decoys} decoys`); assert.ok(max.actors <= 8 + VOID_WORM.mirage.areaCap);
  const fx: any[] = []; for (let i = 0; i < VOID_WORM.volley.airCap; i++) fx.push({ kind: 'inkBall', arming: 1 }); assert.equal(voidWormRoom(fx, 'inkBall', 3), false); assert.equal(voidWormRoom(fx.slice(3), 'inkBall', 3), true);
  const crowd = Array.from({ length: VOID_WORM.mirage.actorCap }, (_, i) => ({ id: `q${i}` })); assert.equal(voidMirageRoom(crowd, { id: 'q0' }), 0, 'no decoys past the actor cap');
  // Decoys are harmless: their blows never land.
  assert.ok(!w.hits.some((h: any) => String(h.by).includes(':illusion:')));
  // One volley at a Wayfarer standing still: the middle ball on her, the others clear of her.
  const e = { id: 'x', x: 0, y: 0 }, P = { x: 3, y: 0 }, shells = voidWormShells(e, P, { x: 0, y: 0 }, 1), reach = VOID_WORM.volley.radius + VOID_WORM.volley.pad;
  assert.equal(shells.filter((q) => Math.hypot(q.x - P.x, q.y - P.y) <= reach).length, 1);
  const close = voidWormShells(e, { x: .2, y: 0 }, { x: 0, y: 0 }, 1); assert.equal(close.filter((q) => Math.hypot(q.x - .2, q.y) <= reach).length, 1, 'point blank too');
});

test('a creature\'s death takes its balls, rings, beam and decoys with it, and nothing of it lands afterwards', () => {
  for (const kind of ['inkPool', 'inkStrider', 'inkWing', 'inkMaw']) {
    const w = fixture(), e = worm(kind, 18, 20); w.enemies.push(e); let killed = false, after = 0;
    for (let t = 0; t < 35; t += w.dt) {
      w.now += w.dt * 1000; w.player.x = 20 + Math.sin(t / 2.3) * 3.2; w.player.y = 20 + Math.cos(t / 3.1) * 2.4;
      const mine = w.fx.some((f: any) => f.owner === e.id && INK_FX.has(f.kind) && (f.arming > 0 || f.life > 0)) || w.enemies.some((q: any) => q.summonedBy === e.id && !q.dead);
      if (!killed && mine && t > 3) { killed = true; e.hp = 0; e.dead = true; after = w.hits.length; }
      for (const q of [...w.enemies]) { if (q === e && killed) packDeathFrame(e, w); else updatePackMonster(q, w); }
      w.fx = tickPackEffects(w.fx, w);
    }
    assert.ok(killed, `${kind} had ink or decoys up`); assert.equal(w.fx.filter((f: any) => f.owner === e.id && INK_FX.has(f.kind)).length, 0, 'its ink is gone');
    assert.equal(w.enemies.filter((q: any) => q.summonedBy === e.id && !q.dead).length, 0, 'its decoys are gone'); assert.equal(w.hits.length, after, 'nothing of it lands after its death');
  }
  const w = fixture(); w.addEffect({ kind: 'inkBeam', owner: 'gone', x: 20, y: 20, radius: .7, arming: .3, armTotal: .3, life: 2, total: 2, damage: 9 });
  for (let i = 0; i < 30; i++) w.fx = tickPackEffects(w.fx, w); assert.equal(w.fx.length, 0); assert.equal(w.hits.length, 0);
});

test('deterministic: the same fight twice is the same, blow for blow', () => {
  const fight = () => { const w = fixture(); ['inkPool', 'inkMaw', 'inkWing', 'thunderhorn'].forEach((k, i) => w.enemies.push(worm(k, 16 + i * 3, 17, i))); const moves = run(w, 20); return JSON.stringify({ moves, hits: w.hits, fx: w.fx, at: w.enemies.map((e: any) => [e.id, e.x, e.y, e.pack]) }); };
  assert.equal(fight(), fight());
});

test('an older kin (an earlier snapshot or the first kit) takes this kit on its first frame, once, never compounded', () => {
  const e: any = worm('inkGriffin', 18, 20); e.packAttacks = ['diveBomb', 'clawSweep']; delete e.inkKit; e.attackCooldownScale = 1;
  assert.equal(voidWormKit(e), true); assert.deepEqual(e.packAttacks, [...VOID_WORM.kits.inkGriffin]); assert.equal(e.attackCooldownScale, VOID_WORM.cooldownScale);
  assert.equal(voidWormKit(e), false); assert.equal(e.attackCooldownScale, VOID_WORM.cooldownScale, 'never compounded');
  const v1: any = worm('inkStrider', 18, 20); Object.assign(v1, { inkKit: 1, attackCooldownScale: .7, packAttacks: ['inkVolley', 'ramCharge', 'inkRings', 'bite'] });
  voidWormKit(v1); assert.ok(Math.abs(v1.attackCooldownScale - VOID_WORM.cooldownScale) < 1e-9, 'the first kit\'s scale undone'); assert.deepEqual(v1.packAttacks, [...VOID_WORM.kits.inkStrider]);
  assert.equal(voidWormKit({ kind: 'thunderhorn' }), false, 'only the realm\'s creatures'); assert.equal(voidWormKit({ kind: 'thunderhorn', farInk: true, boss: true }), false, 'never a boss');
  const decoy: any = { kind: 'inkMaw', illusion: true, packAttacks: [...VOID_WORM.kits.inkMaw] }; voidWormKit(decoy); assert.ok(decoy.packAttacks.every((id: string) => !VOID_WORM_MOVES.includes(id)), 'a decoy only bites');
});

test('its ink draws flat (no gradients); a ball\'s and a beam\'s footprint is its real hit; a ring draws its own band', () => {
  const calls: string[] = []; const ctx: any = new Proxy({}, { get: (_, k: string) => k === 'createLinearGradient' || k === 'createRadialGradient' ? (() => { calls.push('gradient'); return { addColorStop() {} }; }) : () => { calls.push(k); }, set: () => true });
  for (const f of [{ kind: 'inkBall', x: 3, y: 3, radius: .55, arming: .3, armTotal: .6, from: { x: 0, y: 0 }, life: .3, damage: 5 }, { kind: 'inkBall', x: 3, y: 3, radius: .55, arming: 0, life: .1, total: .3, damage: 5 }, { kind: 'inkRing', x: 3, y: 3, inner: 1, radius: 1.8, arming: .2, life: .1, damage: 5 }, { kind: 'inkRing', x: 3, y: 3, inner: 1, radius: 1.8, arming: 0, life: .1, damage: 5 },
    { kind: 'inkBeam', x: 3, y: 3, ox: 1, oy: 1, radius: .7, arming: .3, armTotal: .6, life: 2, damage: 5 }, { kind: 'inkBeam', x: 3, y: 3, ox: 1, oy: 1, radius: .7, arming: 0, life: 1, damage: 5 }]) drawVoidWormEffect(ctx, f, 32, 1000, {});
  assert.ok(!calls.includes('gradient')); assert.ok(calls.filter((c) => c === 'ellipse').length > 8);
  assert.equal(effectFootprint({ kind: 'inkBall', radius: .55, life: .3, damage: 5 }), .55 + VOID_WORM.volley.pad); assert.equal(effectFootprint({ kind: 'inkBeam', radius: .7, life: .3, damage: 5 }), .7 + VOID_WORM.beam.pad); assert.equal(effectFootprint({ kind: 'inkRing', radius: 1.8, life: .3, damage: 5 }), 0);
});

test('specials keep their own fights: a Hoopwarden or any flagged special in the Ink Wastes takes no ink kit and no ink damage (release 1543 review)', async () => {
  const V = await import('../src/void-worms.ts');
  for (const flag of ['hoopwarden', 'wayfarerTuned', 'elite', 'arenaId', 'watcherBoss']) {
    const e: any = { kind: 'graveLantern', farInk: true, packAttacks: ['bite'], [flag]: true };
    assert.equal(V.inkyFoe(e), false, flag); assert.equal(V.voidWormKit(e), false, flag); assert.deepEqual(e.packAttacks, ['bite'], flag); assert.equal(V.voidWormDamage(e), 1, flag);
  }
  const plain: any = { kind: 'graveLantern', farInk: true, packAttacks: ['bite'] };
  assert.equal(V.inkyFoe(plain), true); assert.equal(V.voidWormKit(plain), true); assert.ok(plain.packAttacks.length > 1);
});
