// The Lodestar Keel reworked (2026-12-28, Tim's wave-2 notes): the walking citadel. Its new moves (the Bounding Slam's hops and rings,
// the Salvo Bays, the Lance Bays, the Hangar Doors and their jetpack flyers, the Big Prizes, the Lodestone Clamp), the Undercroft (caught
// under its Keel Drop she is inside it, and dodges out), its health above the Stalker's, its legs' gait, its flyers' Close View body and
// the Undercroft's view. Headless fights in the pack arena (tests/pachy-harness.ts); the game for the flyers' spawning, rewards and reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { KEEL, KEEL_ATTACKS, KEEL_MOVES, KEEL_PICKED, KEEL_CAPS, KEEL_KIND, KEEL_ID, KEEL_POWER, KEEL_PROFILE, KEEL_FLYER_KIND, KEEL_FLYER_MOVES, isKeelFlyer } from '../src/lodestar-keel.ts';
import { keelRunOf, resetKeelRuntime, keelDmg, keelFlyers, keelInside, onRing } from '../src/lodestar-keel-moves.ts';
import { keelEngaged } from '../src/lodestar-keel-hooks.ts';
import { drawKeel, drawKeelGround, drawKeelFlyer, drawKeelInside, legAngle } from '../src/lodestar-keel-render.ts';
import { keelFlyerMesh, createKeelFlyerTrack, sampleKeelFlyer, FLYER_CV, KEEL_BONES } from '../src/close-view-beast-keel.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastAllowance } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, neverInPacks } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, tuneWorldBeast } from '../src/world-beasts.ts';
import { BESTIARY_LORE } from '../src/bestiary-lore.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, stalkerBaseHp } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Lodestar Keel'); }; try { return fn(); } finally { Math.random = r; } };
// the arena, with the world pull and the throw recorded
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 16, y: 18 }, dodge: o.dodge }); w.width = 32; w.pulls = []; w.throws = [];
  w.pull = (src, step, radius, brink) => { const dx = src.x - w.player.x, dy = src.y - w.player.y, d = Math.hypot(dx, dy); if (!d || d > radius) return false; if ((w.player.dodgeUntil || 0) > w.now) return false; w.pulls.push({ step, brink, t: w.now }); const k = Math.min(step, Math.max(0, d - 1)); w.player.x += dx / d * k; w.player.y += dy / d * k; return true; };
  w.throwPlayer = (src, dir, dist) => { w.throws.push(dist); w.player.x += dir.x * dist; w.player.y += dir.y * dist; };
  return w; }
function keelIn(w, o: any = {}) { const e: any = beast(w, KEEL_KIND, { id: o.id || 'K', x: o.x ?? 16, y: o.y ?? 14, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const flyersIn = (w) => w.enemies.filter((q) => isKeelFlyer(q) && !q.dead);

// ------------------------------------------------------------------------------------------------ the data
test('the citadel\'s data: its new moves in one frozen table, each with a name, text and a positive blow; its flyers\' moves apart; its pool row kept; its biggest blows unchanged', () => {
  for (const id of ['keelClamp', 'keelHop', 'keelRockets', 'keelLaser', 'keelDoors', 'keelPrize', 'keelSlash']) { const A = KEEL_ATTACKS[id]; assert.ok(A && ATTACK_MODULES[id] === A && A.name && A.text.length > 40 && A.damage > 0 && A.windup > 0, id); assert.ok(KEEL_MOVES.includes(id), id); }
  assert.deepEqual([...KEEL_FLYER_MOVES].sort(), ['keelFlyLaser', 'keelFlyRocket']); for (const id of KEEL_FLYER_MOVES) assert.ok(!KEEL_MOVES.includes(id), `${id} is the flyers'`);
  assert.deepEqual([...KEEL_PICKED].sort(), ['keelClamp', 'keelDoors', 'keelHop', 'keelLaser', 'keelLash', 'keelPrize', 'keelPull', 'keelRockets', 'keelShed']);
  // the knife-edge: the Keel Drop stays the biggest blow (1.7), the boulders next (1.4); nothing new is above them
  const max = Math.max(...Object.values(KEEL_ATTACKS).filter((a: any) => !a.big).map((a: any) => a.damage)); assert.ok(max < KEEL_ATTACKS.keelShed.damage && KEEL_ATTACKS.keelShed.damage < KEEL_ATTACKS.keelDrop.damage);
  assert.equal(KEEL_ATTACKS.keelDrop.damage, 1.7); assert.equal(KEEL_ATTACKS.keelShed.damage, 1.4); assert.equal(KEEL_PROFILE.damageShare, .24, 'its blows\' calibration unchanged');
  assert.equal(WORLD_BEASTS[KEEL_ID], KEEL_PROFILE); assert.ok(WORLD_BEAST_IDS.includes(KEEL_ID)); assert.equal(KEEL_PROFILE.health, KEEL_ID, 'its health a share of the Stalker\'s');
  assert.ok(Object.isFrozen(KEEL) && Object.isFrozen(KEEL.hop) && Object.isFrozen(KEEL.flyer) && Object.isFrozen(KEEL_CAPS));
  const P = MONSTER_PACK[KEEL_FLYER_KIND]; assert.ok(P && P.prototypeOnly && P.unique && P.minion && neverInPacks(KEEL_FLYER_KIND)); assert.deepEqual(P.attacks, [...KEEL_FLYER_MOVES]);
  assert.ok(BESTIARY_LORE.keelFlyer?.met && BESTIARY_LORE.lodestarKeel?.met);
  assert.ok(/avatar/i.test(MONSTER_PACK.lodestarKeel.lore) && /underworks|air and water|life support/i.test(MONSTER_PACK.lodestarKeel.lore + KEEL_ATTACKS.keelLash.text), 'its lore: avatars above, the underclass below');
  assert.ok(/BIG MONEY, BIG PRIZES/.test(KEEL_ATTACKS.keelPrize.text));
});

// ------------------------------------------------------------------------------------------------ the moves
test('Bounding Slam: three hops (four once capsized), each landing marked, struck round its tip, and a ring out that can be jumped', () => noRandom(() => {
  for (const capsized of [false, true]) {
    const w = world({ player: { x: 16, y: 22 } }), e = keelIn(w, { moves: ['keelHop'], hp: 1000 }); if (capsized) { e.hp = 390; } let landings = 0, marked = 0, rings = 0, wasAir = false;
    run(w, 12, () => { const R = e.keelRun; if (R.move === 'keelHop' && R.d.stage === 'air') { wasAir = true; if (e.keelFx.marks.some((q) => q.on && q.kind === 'hop')) marked++; } if (R.move === 'keelHop') landings = Math.max(landings, R.d.hop);
      rings = Math.max(rings, e.keelFx.rings.filter((q) => q.on).length); if (R.move === 'keelHop' && R.d.hop >= (capsized ? 4 : 3)) e.packAttacks = []; });
    assert.equal(landings, capsized ? 4 : 3, `${landings} hops`); assert.ok(marked > 10, 'its landing marked through the flight'); assert.ok(rings >= 1 && rings <= KEEL_CAPS.rings);
  }
  // standing still under it: the landing strikes; a Wayfarer at the ring's radius is struck by the ring, which is jumpable
  const w = world({ player: { x: 16, y: 20 } }), e = keelIn(w, { moves: ['keelHop'] }); run(w, 8, () => { w.player.x = 16; w.player.y = 20; }); assert.ok(by(w, 'keelHop').length >= 1 && by(w, 'keelHop')[0].amount === Math.ceil(100 * 1.2));
  const r: any = { x: 0, y: 0, r: 3 }; assert.ok(onRing(3.2, 0, r, KEEL.hop.ring.half) && !onRing(4, 0, r, KEEL.hop.ring.half));
  const w2 = world({ player: { x: 16, y: 27 } }), e2 = keelIn(w2, { moves: ['keelHop'] }); run(w2, 4.5, () => { w2.player.x = 16; w2.player.y = 27; }); void e2; // out of its reach: it lands short of her, and its ring runs out to her
  const ring = by(w2, 'keelHopRing'); assert.ok(ring.length >= 1 && ring.every((h) => h.jumpable && h.amount === Math.ceil(Math.ceil(100 * 1.2) * KEEL.hop.ringShare)), 'the ring: jumpable, half the landing');
  const d = world({ player: { x: 16, y: 20 }, dodge: () => true }); keelIn(d, { moves: ['keelHop'] }); run(d, 8); assert.equal(d.hurts.length, 0, 'a roll takes nothing');
}));
test('Salvo Bays: its bays open; six rockets, each to a marked spot (some on her, the rest round her), landing one after another; a Wayfarer who moves off the marks takes nothing', () => noRandom(() => {
  const w = world(), e = keelIn(w, { moves: ['keelRockets'] }); let spots = 0, flying = 0, bays = 0; const marked = new Set();
  run(w, 5, () => { w.player.x = 16; w.player.y = 18; spots = Math.max(spots, e.keelFx.marks.filter((q) => q.on && q.kind === 'rocket').length); flying = Math.max(flying, e.keelFx.rockets.filter((q) => q.on).length); bays = Math.max(bays, e.keelBays); });
  assert.equal(spots, KEEL.rockets.rockets); assert.ok(flying >= 2 && flying <= KEEL_CAPS.rockets); assert.ok(bays > .9); const h = by(w, 'keelRockets'); assert.ok(h.length >= 1 && h.length <= 3 && h[0].amount === Math.ceil(100 * .8), `${h.length} rockets struck`); void marked;
  const m = world(); const e2 = keelIn(m, { moves: ['keelRockets'] }); let lane = 0; run(m, 5, (t) => { if (e2.keelRun.move === 'keelRockets' && e2.keelRun.phase === 'active') { lane++; m.player.x = 4 + (lane % 2) * .01; m.player.y = 4; } else { m.player.x = 16; m.player.y = 18; } }); assert.equal(by(m, 'keelRockets').length, 0, 'off the marks');
}));
test('Lance Bays: three marked lines from its girdle, the middle at her; they burn twice with a fresh warning between; between the lines is safe', () => noRandom(() => {
  const w = world({ player: { x: 16, y: 20 } }), e = keelIn(w, { moves: ['keelLaser'] }); let lines = 0, beams = 0, volleys = 0, was = 0;
  run(w, 6, () => { w.player.x = 16; w.player.y = 20; lines = Math.max(lines, e.keelFx.marks.filter((q) => q.on && q.kind === 'lance').length); const b = e.keelFx.beams.filter((q) => q.on && q.kind === 0).length; if (b && !was) volleys++; was = b; beams = Math.max(beams, b); });
  assert.equal(lines, KEEL.laser.beams); assert.equal(beams, KEEL.laser.beams); assert.equal(volleys, KEEL.laser.volleys); assert.ok(by(w, 'keelLaser').length >= 1 && by(w, 'keelLaser')[0].amount === Math.ceil(100 * .9));
  const g = world({ player: { x: 16, y: 20 } }), e2 = keelIn(g, { moves: ['keelLaser'] }); run(g, 6, () => { const R = e2.keelRun; if (R.move === 'keelLaser' && (R.phase === 'active' || e2.keelK > KEEL.laser.track + .05)) { const a = R.d.a + KEEL.laser.spread / 2, d = 4; g.player.x = e2.x + Math.cos(a) * d; g.player.y = e2.y + Math.sin(a) * d; } });
  assert.equal(by(g, 'keelLaser').length, 0, 'the gap between two lines is safe');
}));
test('Hangar Doors and its flyers: two launch (three once capsized), never more than four alive; each short-lived, killable, paying nothing; their lasers and rockets are marked first and a roll avoids them; they go with the Keel', () => noRandom(() => {
  const w = world(), e = keelIn(w, { moves: ['keelDoors'], hp: 1e6 }); let most = 0, made = 0, doors = 0;
  run(w, 30, () => { w.player.x = 16 + Math.sin(w.now / 900) * 3; w.player.y = 19; most = Math.max(most, flyersIn(w).length); made = Math.max(made, e.keelRun.flyersMade); doors = Math.max(doors, e.keelDoors); });
  assert.ok(doors > .9, 'its doors open'); assert.ok(most >= 2 && most <= KEEL_CAPS.flyers, `${most} alive at most`); assert.ok(made >= 4, `${made} made`);
  assert.ok(by(w, 'keelFlyLaser').length + by(w, 'keelFlyRocket').length >= 2, 'they shoot'); for (const h of [...by(w, 'keelFlyLaser'), ...by(w, 'keelFlyRocket')]) assert.ok(h.amount === Math.ceil(100 * KEEL_ATTACKS[h.source].damage), h.source);
  // short-lived: a flyer made now is gone by its life's end
  const f = flyersIn(w)[0]; assert.ok(f && f.keelLife <= KEEL.flyer.life && f.noRewards && f.summonedBy === e.id && f.hp === Math.max(1, Math.round(e.maxHp * KEEL.flyer.hpShare)));
  e.packAttacks = []; run(w, KEEL.flyer.life + 1); assert.equal(flyersIn(w).length, 0, 'every flyer spent its fuel');
  // killable
  const k = world(), e2 = keelIn(k, { moves: ['keelDoors'] }); run(k, 4); const q = flyersIn(k)[0]; assert.ok(q); k.hurtCreature(null, q, q.hp); assert.ok(q.dead && q.noRewards); run(k, .2); assert.ok(!k.enemies.includes(q), 'a slain flyer leaves');
  // marked first, and a roll avoids them
  const d = world({ dodge: () => true }); const e3 = keelIn(d, { moves: ['keelDoors'] }); let lined = false; run(d, 14, () => { if (e3.keelFx.beams.some((b) => b.on && b.kind === 1 && b.warn > 0) || e3.keelFx.marks.some((m) => m.on && m.kind === 'rocket')) lined = true; }); assert.ok(lined); assert.equal(d.hurts.length, 0);
  // they go with the Keel: its death ends them; a reload ends a flyer at once
  const z = world(), e4 = keelIn(z, { moves: ['keelDoors'] }); run(z, 4); assert.ok(keelFlyers(e4, z) >= 1); e4.dead = true; e4.hp = 0; run(z, .1); assert.equal(flyersIn(z).length, 0, 'gone with it');
  const r = world(), e5 = keelIn(r, { moves: ['keelDoors'] }); run(r, 4); const fl = flyersIn(r)[0], back = JSON.parse(JSON.stringify(fl)); resetKeelRuntime(back); assert.ok(back.dead && back.noRewards, 'a reloaded flyer ends'); void e5;
}));
test('Big Prizes: the fairground launcher fires three prize rockets to marked spots; each bursts (a middling blow on her) and lets out a flyer while fewer than four are out', () => noRandom(() => {
  const w = world(), e = keelIn(w, { moves: ['keelPrize'] }); let prizes = 0, launcher = 0;
  run(w, 4.5, () => { w.player.x = 16; w.player.y = 18; prizes = Math.max(prizes, e.keelFx.marks.filter((q) => q.on && q.kind === 'rocket' && q.n === 1).length); launcher = Math.max(launcher, e.keelPrizeK); });
  assert.equal(prizes, KEEL.prize.rockets, 'three prize spots, marked $'); assert.ok(launcher > .9); assert.equal(flyersIn(w).length, KEEL.prize.rockets, 'a flyer out of each'); const h = by(w, 'keelPrize'); assert.ok(h.length >= 1 && h[0].amount === Math.ceil(100 * .5));
  assert.ok(w.said.some((t) => /BIG MONEY! BIG PRIZES!/.test(t)));
}));
test('Lodestone Clamp: up close its eye flares (the ring marked round it), hauls her in hard, times her gear, then bursts; out of the ring, or rolling, she takes nothing', () => noRandom(() => {
  const w = world({ player: { x: 16, y: 17.5 } }), e = keelIn(w, { moves: ['keelClamp'] }); let ring = false, hauled = 0;
  run(w, 3, () => { if (e.keelFx.marks.some((q) => q.on && q.kind === 'clamp')) ring = true; if (e.keelRun.move === 'keelClamp' && e.keelRun.phase === 'active') hauled++; e.keelGear = 2; });
  assert.ok(ring && hauled > 5); const h = by(w, 'keelClamp'); assert.equal(h.length, 1); assert.equal(h[0].amount, Math.ceil(100 * 1)); assert.ok(w.pulls.some((p) => p.brink), 'the world pull, brink kept');
  const metal = world({ player: { x: 16, y: 18 } }), plain = world({ player: { x: 16, y: 18 } }); const a = keelIn(metal, { moves: ['keelClamp'] }), b = keelIn(plain, { moves: ['keelClamp'] });
  const sum = (W) => W.pulls.reduce((s, p) => s + p.step, 0); run(metal, 2.4, () => { a.keelGear = 2; a.x = 16; a.y = 14; }); run(plain, 2.4, () => { b.keelGear = 1; b.x = 16; b.y = 14; }); assert.ok(sum(metal) > sum(plain) * 1.5, 'metal hauled harder');
  const out = world({ player: { x: 16, y: 17.5 } }), c = keelIn(out, { moves: ['keelClamp'] }); run(out, 3, () => { if (c.keelRun.move === 'keelClamp' && c.keelRun.phase === 'active' && c.keelRun.mt < .1) { out.player.x = c.x + KEEL.clamp.burst + 1; out.player.y = c.y; } }); assert.equal(by(out, 'keelClamp').length, 0, 'out of the ring');
}));
test('the Undercroft: caught under the Keel Drop she takes the Drop\'s full blow and is inside it, its keepers\' blades cut every tick; a dodge breaks her out past its rim; it lets her go by itself; a roll under the shadow is never caught', () => noRandom(() => {
  const w = world(), e = keelIn(w, { moves: ['keelDrop'] }); let insideFor = 0, outAt = -1;
  run(w, 15, () => { if (!keelInside(e)) { w.player.x = 16; w.player.y = 18; } if (keelInside(e)) insideFor += w.dt; if (insideFor > 0 && !keelInside(e) && outAt < 0) outAt = w.now; });
  const land = by(w, 'keelDrop'); assert.equal(land.length, 1); assert.equal(land[0].amount, Math.ceil(Math.ceil(100 * 1.7) * KEEL.inside.landShare), 'the landing: the Drop\'s full blow');
  const cuts = by(w, 'keelSlash'); assert.ok(cuts.length >= 5 && cuts.every((h) => h.amount === Math.ceil(100 * .22) && !h.jumpable), `${cuts.length} cuts`);
  assert.ok(insideFor >= KEEL.inside.max - .1 && insideFor <= KEEL.inside.max + .1, `inside ${insideFor.toFixed(2)} s`); assert.ok(w.throws.length >= 1 && w.throws[0] > 0, 'thrown out past its rim'); assert.ok(w.said.includes(KEEL.text.inside));
  assert.ok(e.keelInside >= 0 && e.keelSlashN >= cuts.length);
  // a dodge breaks her out at once
  const d = world(), e2 = keelIn(d, { moves: ['keelDrop'] }); let cut = 0;
  let outAtD = -1; run(d, 13, () => { if (!keelInside(e2)) { if (d.throws.length === 0) { d.player.x = 16; d.player.y = 18; } else if (outAtD < 0) outAtD = Math.hypot(d.player.x - e2.x, d.player.y - e2.y); } else if (by(d, 'keelSlash').length >= 1) { d.player.dodgeUntil = d.now + 300; } cut = by(d, 'keelSlash').length; });
  assert.equal(cut, 1, 'one cut, then out'); assert.ok(d.said.includes(KEEL.text.out)); assert.ok(outAtD >= KEEL.drop.radius, `past its rim (${outAtD.toFixed(2)})`);
  // a roll under the shadow: never caught
  const r = world({ dodge: () => true }), e3 = keelIn(r, { moves: ['keelDrop'] }); let caught = false; run(r, 13, () => { r.player.x = 16; r.player.y = 18; if (keelInside(e3)) caught = true; }); assert.ok(!caught); assert.equal(r.hurts.length, 0);
  // a reload lets her out
  const q = world(), e4 = keelIn(q, { moves: ['keelDrop'] }); run(q, 12, () => { if (!keelInside(e4)) { q.player.x = 16; q.player.y = 18; } }); assert.ok(keelInside(e4)); resetKeelRuntime(e4); assert.ok(!keelInside(e4) && e4.keelInside === 0);
}));
test('deterministic with its flyers (no Math.random), every pool made once at its cap, actors bounded, a varied fight with every move', () => {
  const one = () => noRandom(() => { const w = world(), e = keelIn(w, { hp: 1e6 }); const log = []; let actors = 0;
    run(w, 150, (t) => { if (!keelInside(e)) { w.player.x = 16 + Math.sin(t * .6) * 5; w.player.y = 18 + Math.cos(t * .4) * 4; } if (t > 75 && t < 75.05) e.hp = 3e5; const R = e.keelRun; if (R.move && log.at(-1) !== R.move) log.push(R.move); actors = Math.max(actors, w.enemies.length); });
    return { log, actors, sizes: Object.fromEntries(['marks', 'boulders', 'thorns', 'bursts', 'rings', 'rockets', 'beams'].map((k) => [k, e.keelFx[k].length])), hurts: w.hurts.map((h) => `${h.source}${h.amount}`).join() }; });
  const a = one(), b = one(); assert.deepEqual(a, b, 'the same fight');
  assert.ok(a.actors <= KEEL_CAPS.actors, `${a.actors} actors`); assert.deepEqual(a.sizes, { marks: KEEL_CAPS.marks, boulders: KEEL_CAPS.boulders, thorns: KEEL_CAPS.thorns, bursts: KEEL_CAPS.bursts, rings: KEEL_CAPS.rings, rockets: KEEL_CAPS.rockets, beams: KEEL_CAPS.beams });
  for (const id of KEEL_PICKED) if (id !== 'keelPull' && id !== 'keelClamp') assert.ok(a.log.includes(id), `${id} in ${a.log.join()}`); assert.ok(a.log.includes('keelDrop')); // (the Pull and the Clamp: by her distance; their own tests above)
});

// ------------------------------------------------------------------------------------------------ the game
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function claimGame(seed, rx = 14) {
  for (let ry = 4; ry < 40; ry++) { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.lodestarKeel.cooldown = 0; s.worldBeasts.lodestarKeel.active = { rx, ry, tries: 0 };
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => q.kind === KEEL_KIND); if (e && !g.map.settlement) return { g, s, e }; }
  return { g: null, s: null, e: null };
}
test('a full beast: its health is a share of the Stalker\'s base health, above it at every stage (before the regional ramp)', () => {
  for (const [level, aperture] of [[10, 400], [30, 3255], [60, 39652], [100, 39652]]) { const s: any = freshSave(); s.seed = `KEEL-HP-${level}`; s.level = level; s.perception.aperture = aperture; const st = characterStats(s);
    const c: any = tuneWorldBeast(createCombatant(KEEL_KIND, 0, 0, true, []), s, KEEL_ID, st), base = stalkerBaseHp(s, st);
    assert.ok(Math.abs(c.maxHp - Math.round(base * KEEL_POWER.hpShare)) <= 1, `level ${level}: ${c.maxHp} against the Stalker's ${Math.round(base)}`); assert.ok(c.maxHp > base, 'above the Stalker'); }
});
test('in the game: its doors\' flyers are real creatures (the world\'s spawnMinion), short-lived and paying nothing; a save mid-fight comes back with no flyer, no move and her out of the Undercroft', () => {
  const { g, s, e } = claimGame('KEEL-FLY'); assert.ok(e); const p = g.player; p.hp = s.maxHp = 1e7; e.aggro = true; e.packAttacks = ['keelDoors']; let t = 1000, most = 0; const marks0 = Number(s.currency) || 0;
  for (let i = 0; i < 240; i++) { t += 1000 / 30; p.hp = 1e7; g.update(1 / 30, idle, t); most = Math.max(most, g.enemies.filter((q) => isKeelFlyer(q) && !q.dead).length); }
  assert.ok(most >= 2 && most <= KEEL_CAPS.flyers, `${most} flyers`); const f = g.enemies.find((q) => isKeelFlyer(q) && !q.dead); assert.ok(f && f.noRewards && f.summonedBy === e.id);
  f.hp = 0; f.dead = true; g.defeatEnemy(f); assert.equal(Number(s.currency) || 0, marks0, 'a flyer pays nothing');
  assert.equal(keelEngaged(g).inside, false);
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500); let t2 = t + 500; for (let i = 0; i < 5; i++) { t2 += 1000 / 30; r.player.hp = 1e9; r.update(1 / 30, idle, t2); }
  assert.equal(r.enemies.filter((q) => isKeelFlyer(q) && !q.dead).length, 0, 'no flyer comes back'); const b = r.enemies.find((q) => q.kind === KEEL_KIND); assert.ok(b && !keelInside(b) && (b.keelRun?.move ?? null) === null);
  assert.equal(r.enemies.filter((q) => q.kind === KEEL_KIND).length, 1, 'one Keel');
});

// ------------------------------------------------------------------------------------------------ the art
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|arc|ellipse|fill|stroke|closePath|fillRect|strokeRect|translate|rotate|scale|setLineDash|quadraticCurveTo|rect|fillText)$/.test(k) ? n : o[k]), set: (o, k, v) => { o[k] = v; return true; } }); };
test('the art: both views draw it walking, leaping, grounded and capsized, its flyers, every new mark, ring, rocket and beam; the Undercroft over the view while she is inside; its legs never straight at the viewer', () => {
  const w = world(), e = keelIn(w, { hp: 1000 }); const seen = new Set(); let k = 0, insideDrawn = 0, flyersDrawn = 0;
  run(w, 110, (t) => { if (!keelInside(e)) { w.player.x = 16 + Math.sin(t * .6) * 4; w.player.y = 18 + Math.cos(t * .4) * 3; } if (t > 55 && t < 55.05) e.hp = 350; seen.add(e.keelMove || 'walk'); if (e.keelAir > .1) seen.add('air'); if (keelInside(e)) seen.add('inside'); if (k++ % 4) return;
    for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawKeel(mockCtx(), e, 48, w.now, 0, 0, pres, w.player), true); drawKeelGround(mockCtx(), e, 48, w.now, { quiet: !!pres.reduceMotion, player: w.player }); }
    for (const f of flyersIn(w)) { assert.equal(drawKeelFlyer(mockCtx(), f, 48, w.now), true); flyersDrawn++; }
    if (drawKeelInside(mockCtx(), { enemies: w.enemies, presentation: {} }, 475, 661, w.now)) insideDrawn++; });
  for (const s of ['keelHop', 'keelRockets', 'keelLaser', 'keelDoors', 'keelPrize', 'keelDrop', 'air', 'inside', 'walk']) assert.ok(seen.has(s), `${s} drawn (${[...seen].join()})`);
  assert.ok(insideDrawn > 0 && flyersDrawn > 0); assert.equal(drawKeelInside(mockCtx(), { enemies: [] }, 475, 661, 0), false, 'nothing over the view without her inside');
  for (let i = 0; i < KEEL.legs.n; i++) assert.ok(Math.abs(Math.cos(legAngle(i)) - 0) > .1 || Math.sin(legAngle(i)) < 0, `leg ${i} not straight at the viewer`);
  assert.equal(drawKeel(mockCtx(), { kind: KEEL_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, { reduceMotion: true }), true, 'the portrait');
});
test('Close View: the citadel within the beast budget (31 bones at most, every tier\'s triangles); its flyers a small body in the minion allowance', () => {
  assert.ok(KEEL_BONES <= BEAST_SLOT.maxBones && KEEL_BONES >= 28, `${KEEL_BONES} bones`);
  assert.equal(closeViewBeastAllowance(KEEL_FLYER_KIND), 'minion'); assert.ok(CLOSE_VIEW_BEASTS[KEEL_FLYER_KIND]);
  for (const tier of ['full', 'balanced', 'low']) { const m = keelFlyerMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.minion.triangles[tier] && m.triangles <= FLYER_CV.triangles[tier], `${tier}: ${m.triangles}`); }
  const tr = createKeelFlyerTrack(), f: any = { kind: KEEL_FLYER_KIND, x: 3, y: 3, keelFlyZ: 1.1, keelFlyA: .4, keelFlyFire: 1, keelFlyLife: .1 };
  const fr = sampleKeelFlyer(tr, f, { now: 1000, x: 3.5, y: 3.7, z: 0, scale: 1, tier: 'full' }); assert.ok(fr && fr.skin.slice(0, 12).every((v) => Number.isFinite(v)) && fr.emitK[2] > 1); assert.equal(sampleKeelFlyer(tr, f, { now: 1100, x: 3.5, y: 3.7, z: 0, scale: 1 }), fr, 'the frame is reused');
  assert.equal(sampleKeelFlyer(tr, { ...f, dead: true }, { now: 1200, x: 3.5, y: 3.7, z: 0 }), null);
});
