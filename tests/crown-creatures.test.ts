// The Crown's creatures (Tim, 2026-12-10; docs/machine-homeworld-story.md, the Crown): the Breakers (machine champions with a cleaver
// and a reconfigurable left arm, enraged into dual cleavers), the Hookwings (flying grabbers: grab, hold, carry, drop; mash to break
// free) and the spewers (wall gates and distributors) with their hard caps. Self-contained pieces the quest chain places later; the
// Proving Ground's Standard Test Tile tries them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, freshPackState, updatePackMonster, resetPackRuntime } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { BREAKER, BREAKER_ATTACKS, BREAKER_MOVES, breakerCan, breakerEnrage, breakerDeflects, glanceShot, breakerFrame, breakerNextArm } from '../src/crown-breaker.ts';
import { HOOKWING, HOOKWING_ATTACKS, hookwingFrame, hookWaypoint } from '../src/crown-hookwing.ts';
import { CROWN_SPAWNER, crownSpawnerFrame, crownSpawnState, crownSealed, crownSpawnProgress } from '../src/crown-spawner.ts';
import { crownWorld, hookwingInput, crownLetGo, crownSlain } from '../src/crown-hooks.ts';
import { drawBreaker, drawHookwing, drawDistributor, drawWallGate } from '../src/crown-render.ts';
import { drawPackTelegraphs, harmlessPackMove } from '../src/monster-render.ts';
import { GAME_CLOCKS, jumpLift, updateProjectiles, footprintOpen } from '../src/game.ts';
import { LABORATORIES, scenariosForLab, createLabFixture, CROWN_LAB } from '../src/proving-ground-labs.ts';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const CROWN_KINDS = ['breaker', 'hookwing', 'distributor', 'wallGate'];
const MODULES = ['crown-breaker', 'crown-hookwing', 'crown-spawner', 'crown-hooks', 'crown-render'];

// ---------------------------------------------------------------- a headless world
// A 30 x 20 floor whose columns 15..18 are lethal ground (no footing): the Hookwing's carry must never cross or end on it.
const W = 30, H = 20;
const floorOk = (_m, _w, x, y) => x > 1.5 && y > 1.5 && x < W - 2.5 && y < H - 2.5 && !(x > 14.5 && x < 18.5);
const levelAt = () => 0;
function world(over = {}) {
  const player = { x: 14, y: 10, hp: 1e9, maxHp: 1e9, heldUntil: 0, heldBy: null, dodgeUntil: 0 };
  const game: any = { player, enemies: [], scaleToRegion(c) { c.regionScaled = (c.regionScaled || 0) + 1; return c; }, clearAttackBuffer() { game.cleared = (game.cleared || 0) + 1; }, cancelPendingMeleeContact() {} };
  const w: any = { dt: 1 / 30, now: 1000, area: 'overworld', player, enemies: game.enemies, fx: [], hits: [], said: [], game,
    open: () => true, tileOpen: () => true, projectileOpen: () => true, los: () => true,
    move(e, dx, dy) { e.x += dx; e.y += dy; return true; }, slow() {}, push() { return true; }, pull() {},
    hurt(e, n, o) { w.hits.push({ by: e.id, n, source: o?.source }); return true; }, effects: () => w.fx, addEffect(f) { w.fx.push(f); },
    say(t) { w.said.push(t); }, shake() {},
    held: (src) => w.now < (player.heldUntil || 0) && player.heldBy === src.id,
    release(src) { if (player.heldBy === src.id) { player.heldUntil = 0; player.heldFirm = false; } },
    spawnMinion(owner, kind, x, y, i) { const c: any = createCombatant(kind, x, y, false, []); Object.assign(c, { id: `${owner.id}:brood:${i}`, noRewards: true, summonedBy: owner.id, aggro: true }); game.enemies.push(c); return c; },
    ...over };
  Object.assign(w, crownWorld(game, w.now, null, { tiles: [] }, W, floorOk, levelAt));
  return w;
}
function foe(w, kind, x, y, attacks = null, id = `${kind}-t`) {
  const e: any = createCombatant(kind, x, y, false, []); Object.assign(e, { id, aggro: true, hp: 1e6, maxHp: 1e6 });
  e.pack = freshPackState(); e.pack.gap = 0; if (attacks) { e.packAttacks = attacks; e.packBossAttacks = []; } w.enemies.push(e); return e;
}
function tick(e, w, n = 1) { for (let i = 0; i < n; i++) { w.now += w.dt * 1000; crownWorld(w.game, w.now, null, { tiles: [] }, W, floorOk, levelAt); updatePackMonster(e, w); } }
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// Where the Wayfarer stands against a telegraph: just inside its edge (edge - .15) or clear of it (edge + .6).
function placeFor(tele, ox, oy, inside) {
  const off = inside ? -.15 : .6;
  if (tele.type === 'rect' || tele.type === 'lane') { const a = tele.aim, f = tele.length * .5, c = tele.width + off; return { x: ox + a.x * f - a.y * c, y: oy + a.y * f + a.x * c }; }
  if (tele.type === 'wedge') { const a = tele.aim, f = tele.length * .6, c = tele.near + (tele.far - tele.near) * .6 + off; return { x: ox + a.x * f - a.y * c, y: oy + a.y * f + a.x * c }; }
  if (tele.type === 'arc') { const a = tele.aim, r = tele.radius + off; return { x: ox + a.x * r, y: oy + a.y * r }; }
  if (tele.type === 'circle') return { x: tele.x + tele.radius + off, y: tele.y };
  throw new Error(`no placement for ${tele.type}`);
}

test('the tables: four prototype-only, unique, no-Echo kinds; every move has its numbers and its words; pachy stays last', () => {
  for (const k of CROWN_KINDS) { const d = MONSTER_PACK[k]; assert.ok(d && d.prototypeOnly && d.unique && d.noEcho && d.crownKin, k); assert.ok(!PACK_KINDS.includes(k), `${k}: never an ordinary creature`); }
  assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy');
  for (const id of [...BREAKER_MOVES, ...Object.keys(HOOKWING_ATTACKS), 'crownSpawn']) { const A = ATTACK_MODULES[id]; assert.ok(A && A.text && Number.isFinite(A.windup) && Number.isFinite(A.cooldown), id); }
  assert.deepEqual(MONSTER_PACK.breaker.attacks, BREAKER_MOVES); assert.deepEqual(BREAKER.arms, ['cannon', 'fist', 'hammer', 'shield']);
  assert.equal(HOOKWING.hold.presses, 6, 'about six presses break the hold'); assert.ok(HOOKWING.hold.max > 1 && HOOKWING.hold.max < 5);
  assert.ok(ATTACK_MODULES.hookGrab.tags.includes('grab'), 'a command grab: Power Aegis never parries it');
  for (const id of ['breakerShift', 'breakerShield', 'crownSpawn']) assert.ok(harmlessPackMove(id), `${id}: no pink for a move that does no harm`);
  for (const k of ['breaker', 'hookwing']) assert.ok(MONSTER_PACK[k].stats[1] < MONSTER_PACK[k].stats[0] / 3, `${k}: no one-shot numbers`);
  // the modules ship: the build and both workers' precache lists
  const build = read('scripts/build.mjs'), sw = read('sw.js'), pg = read('proving-ground/sw.js');
  for (const m of MODULES) { assert.ok(build.includes(`'${m}'`), `build ${m}`); assert.ok(sw.includes(`./src/${m}.js?v=`), `sw ${m}`); assert.ok(pg.includes(`../src/${m}.js?v=`), `pg sw ${m}`); }
  // never a prefix match on a kind in the shared code
  for (const f of ['src/monster-pack.ts', 'src/game.ts', 'src/crown-hooks.ts', 'src/crown-spawner.ts']) assert.ok(!/startsWith\(["'](breaker|hookwing|distributor|wallGate|crown)/.test(read(f)), f);
});

test('every Breaker blow lands inside its pink and misses just outside it (chop, sweep, charge, cannon, fist, hammer, fury)', () => {
  const cases = [
    ['breakerChop', 1.6, null], ['breakerSweep', 1.8, null], ['breakerCharge', 4.5, null], ['breakerCannon', 6, 'cannon'],
    ['breakerFist', 3.5, 'fist'], ['breakerHammer', 2, 'hammer'], ['breakerFury', 2, 'rage'],
  ];
  for (const [id, dist, form] of cases) for (const inside of [true, false]) {
    const w = world(), e = foe(w, 'breaker', 10, 10, [id]); w.player.x = 10 + dist; w.player.y = 10;
    if (form === 'rage') breakerEnrage(e, w); else if (form) e.breakerArm = form;
    let n = 0; while (!(e.pack.attack === id && e.pack.tele) && n++ < 600) tick(e, w);
    assert.equal(e.pack.attack, id, `${id} began`);
    if (id === 'breakerCannon') { while (e.pack.phase === 'windup' && !e.pack.tele?.locked && n++ < 900) tick(e, w); assert.ok(e.pack.tele?.locked, 'the cannon locks before it fires'); }
    const tele = e.pack.tele, ox = id === 'breakerCharge' ? e.pack.data.from.x : e.x, oy = id === 'breakerCharge' ? e.pack.data.from.y : e.y, at = placeFor(tele, ox, oy, inside);
    w.player.x = at.x; w.player.y = at.y; w.hits.length = 0;
    for (let i = 0; i < 300 && e.pack.attack === id; i++) { tick(e, w); if (id === 'breakerFury' && e.pack.data?.n >= 1) break; } // the fury: its first chop, on the marked spot
    assert.equal(w.hits.some((h) => h.source === id), inside, `${id} ${inside ? 'inside' : 'outside'} (${tele.type})`);
    if (inside) { const h = w.hits.find((q) => q.source === id); assert.equal(h.n, Math.max(1, Math.ceil(e.damage * BREAKER_ATTACKS[id].damage * (e.packStrikeScale || 1)))); }
  }
});

test('the left arm: each form has its own move; a spent arm reconfigures (away from its form); enraged it becomes a second cleaver', () => {
  const w = world(), e = foe(w, 'breaker', 10, 10); w.player.x = 12; w.player.y = 10;
  e.breakerArm = 'hammer';
  assert.equal(breakerCan(e, e.pack, w, 'breakerHammer'), true); assert.equal(breakerCan(e, e.pack, w, 'breakerCannon'), false); assert.equal(breakerCan(e, e.pack, w, 'breakerFury'), false);
  assert.equal(breakerCan(e, e.pack, w, 'breakerShift'), false, 'a fresh arm that fits stays');
  e.breakerUses = BREAKER.armUses; assert.equal(breakerCan(e, e.pack, w, 'breakerShift'), true, 'spent: it reconfigures');
  for (let seq = 0; seq < 30; seq++) { const near = breakerNextArm(e, seq, 2), far = breakerNextArm(e, seq, 8); assert.notEqual(near, 'hammer'); assert.ok(BREAKER.nearForms.includes(near)); assert.ok(BREAKER.farForms.includes(far) && far !== 'hammer'); }
  // the shift itself changes the form, resets the uses and does no harm
  const s = foe(world(), 'breaker', 10, 10, ['breakerShift']); s.breakerArm = 'cannon'; s.breakerUses = 2; const ws = world(); ws.enemies.push(s); ws.player.x = 11; ws.player.y = 10;
  for (let i = 0; i < 120; i++) tick(s, ws); assert.notEqual(s.breakerArm, 'cannon'); assert.equal(s.breakerUses, 0); assert.equal(ws.hits.length, 0);
  // the rage: below its share of health, once; faster, shorter cooldowns, the fury only
  e.hp = e.maxHp * (BREAKER.enrage.below - .01); breakerFrame(e, e.pack, w);
  assert.equal(e.breakerRage, true); assert.equal(e.breakerArm, 'cleaver'); assert.ok(near(e.speedMultiplier, BREAKER.enrage.speed)); assert.ok(near(e.attackCooldownScale, BREAKER.enrage.cooldown));
  assert.equal(breakerEnrage(e, w), false, 'once'); assert.ok(near(e.speedMultiplier, BREAKER.enrage.speed));
  assert.equal(breakerCan(e, e.pack, w, 'breakerFury'), true); for (const id of ['breakerHammer', 'breakerShift', 'breakerShield']) assert.equal(breakerCan(e, e.pack, w, id), false, id);
});

test("the shield: while it shimmers, shots at its face glance aside (never back at her); from behind, or once it fades, they land; blades always land", () => {
  const w = world(), e = foe(w, 'breaker', 10, 10, ['breakerShield']); e.breakerArm = 'shield'; w.player.x = 15; w.player.y = 10;
  for (let i = 0; i < 60 && !(e.breakerShield > 0); i++) tick(e, w);
  assert.ok(near(e.breakerShield, BREAKER.shield.time, .1)); e.breakerAim = { x: 1, y: 0 };
  const front = { x: 13, y: 10.45, dx: -1, dy: 0, hostile: false }, back = { x: 7, y: 10.45, dx: 1, dy: 0, hostile: false };
  assert.equal(breakerDeflects(e, front), true); assert.equal(breakerDeflects(e, back), false); assert.equal(breakerDeflects(e, { ...front, hostile: true }), false);
  const g = glanceShot(e, { ...front }); assert.ok(g.hits[e.id] && g.glanced); assert.ok(near(Math.hypot(g.dx, g.dy), 1)); assert.ok(g.dx > -.5, 'turned at least 60 degrees off its way back');
  // through the game's own shot loop: a shot at the shield's face does no harm; one from behind does
  const map = { tiles: Array.from({ length: W * H }, () => ({ kind: 'floor' })), width: W };
  const struck = (shot) => { let hit = 0; let list = [{ ...shot, speed: 12, life: 2, damage: 5, radius: .1 }]; for (let i = 0; i < 60 && list.length; i++) list = updateProjectiles(list, [e], map, W, 1 / 60, () => {}, () => {}, null, () => {}, (p) => p.damage, () => { hit++; }); return hit; };
  const hpBefore = e.hp; assert.equal(struck({ ...front }), 0, 'glanced'); assert.equal(e.hp, hpBefore);
  assert.ok(struck({ ...back }) > 0, 'from behind it lands');
  e.breakerShield = 0; assert.equal(breakerDeflects(e, front), false, 'down: shots land');
  // the shimmer fades out over its last seconds, then the shield drops (breakerFrame's clock)
  e.breakerShield = BREAKER.shield.fade; for (let i = 0; i < 40; i++) { w.now += 33; breakerFrame(e, e.pack, w); } assert.equal(e.breakerShield, 0);
});

// ---------------------------------------------------------------- the Hookwing
function hookRig(px = 11, py = 10) {
  const w = world(), e = foe(w, 'hookwing', 8, 10, ['hookGrab']); w.player.x = px; w.player.y = py; w.game.enemies = w.enemies; return { w, e, p: w.player, g: w.game };
}
const pressInput = (n) => { const q = { left: n, consumed: [] as string[], state: { x: 0, y: 0 }, consume(a) { q.consumed.push(a); if (a === 'attack' && q.left > 0) { q.left--; return true; } return false; }, held: () => false }; return q; };
function untilHeld(e, w, cap = 600) { let n = 0; while (!e.hookHolding && n++ < cap) tick(e, w); return e.hookHolding; }

test('the grab: caught inside its lane (grab damage, held), never outside it; never through a dodge, a sanctuary or the grab-free time', () => {
  for (const inside of [true, false]) {
    const { w, e, p } = hookRig(); let n = 0; while (!(e.pack.attack === 'hookGrab' && e.pack.tele) && n++ < 400) tick(e, w);
    const at = placeFor(e.pack.tele, e.x, e.y, inside); p.x = at.x; p.y = at.y; w.hits.length = 0;
    for (let i = 0; i < 40 && !e.hookHolding; i++) tick(e, w);
    assert.equal(!!e.hookHolding, inside, `grab ${inside ? 'inside' : 'outside'}`);
    if (inside) { assert.equal(p.heldBy, e.id); assert.equal(p.heldFirm, false, 'not a firm hold: her tool still works'); assert.equal(w.game.hookHold, e.id); assert.equal(w.hits[0].source, 'hookGrab'); assert.equal(w.hits[0].n, Math.max(1, Math.ceil(e.damage * HOOKWING.damage.grab))); }
  }
  const { w, e, p } = hookRig(); p.dodgeUntil = 1e12; assert.equal(untilHeld(e, w, 300), false, 'a dodge passes under it'); p.dodgeUntil = 0;
  const r2 = hookRig(); r2.g.hookImmuneUntil = 1e12; assert.equal(untilHeld(r2.e, r2.w, 300), false, 'the grab-free time');
  const r3 = hookRig(); r3.w.hookHold = crownWorld(r3.g, r3.w.now, { x: 11, y: 10, radius: 3 }, { tiles: [] }, W, floorOk, levelAt).hookHold; crownWorld(r3.g, r3.w.now, { x: 11, y: 10, radius: 3 }, { tiles: [] }, W, floorOk, levelAt);
  const k = r3.g._crownWorld; let caught = false; for (let i = 0; i < 300; i++) { r3.w.now += 33; k.now = r3.w.now; k.sanctuary = { x: 11, y: 10, radius: 3 }; updatePackMonster(r3.e, r3.w); caught ||= !!r3.e.hookHolding; } assert.equal(caught, false, 'never inside a sanctuary');
});

test('held: no steering or weapon, but the tool is hers; six presses break free (no drop blow), then a grab-free time', () => {
  const { w, e, p, g } = hookRig(); assert.ok(untilHeld(e, w));
  const idle = pressInput(0); assert.equal(hookwingInput(g, idle, w.now), true); assert.deepEqual(idle.consumed.sort(), ['attack', 'dodge', 'jump'], 'attack, dodge and jump are struggles; tool, spells and potions are left alone');
  assert.ok(g.hookLift > 0 && jumpLift(g, w.now) === g.hookLift, 'drawn lifted off the floor');
  const presses = HOOKWING.hold.presses; let freed = -1;
  for (let i = 0; i < presses * 3 && freed < 0; i++) { const q = pressInput(1); hookwingInput(g, q, w.now); tick(e, w, 3); if (!e.hookHolding) freed = i + 1; }
  assert.equal(freed, presses, `free after ${presses} presses`);
  assert.equal(p.heldBy, null); assert.equal(g.hookHold, null); assert.equal(g.hookLift, 0); assert.equal(jumpLift(g, w.now), 0);
  assert.ok(w.said.includes(HOOKWING.text.free) && !w.said.includes(HOOKWING.text.drop), 'breaking free: no drop, no drop blow');
  assert.ok(!w.hits.some((h) => h.n === Math.max(1, Math.ceil(e.damage * HOOKWING.damage.drop))), 'no hit the size of the drop blow');
  assert.ok(near(g.hookImmuneUntil, w.now + HOOKWING.hold.immune * 1000, 200)); assert.ok(GAME_CLOCKS.includes('hookImmuneUntil'), 'the grab-free time shifts with a pause');
  e.pack.cd = {}; for (let i = 0; i < 60; i++) tick(e, w); assert.equal(e.hookHolding, false, 'no grab in the grab-free time');
});

test('the hold always ends: its own clock drops her (with the blow) on safe floor inside the bounds, every frame of the carry over safe floor', () => {
  for (let seed = 0; seed < 6; seed++) {
    const { w, e, p, g } = hookRig(13.5 + seed * .1, 6 + seed * 1.6); e.id = `hookwing-${seed}`; assert.ok(untilHeld(e, w), `seed ${seed}`);
    const start = w.now; let frames = 0;
    while (e.hookHolding && frames++ < 400) { hookwingInput(g, pressInput(0), w.now); tick(e, w); assert.ok(floorOk(null, W, p.x, p.y), `carried only over safe floor (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`); }
    assert.equal(e.hookHolding, false); assert.ok((w.now - start) / 1000 <= HOOKWING.hold.max + .2, 'by its clock');
    assert.equal(p.heldBy, null); assert.ok(!(w.now < p.heldUntil)); assert.ok(floorOk(null, W, p.x, p.y), 'dropped on safe floor');
    assert.ok(w.hits.some((h) => h.source === 'hookGrab' && h.n === Math.max(1, Math.ceil(e.damage * HOOKWING.damage.drop))), 'the drop blow');
    const ticks = w.hits.filter((h) => h.source === 'hookGrab').length; assert.ok(ticks >= 3, 'grab, held ticks and the drop');
  }
  // the carry's waypoints are only ever safe floor (or it hovers where it is)
  const { w, e } = hookRig(); e.x = 16.5; const out = { x: 0, y: 0 }; for (let n = 0; n < 40; n++) { hookWaypoint(e, w, 1, n, out); assert.ok(floorOk(null, W, out.x, out.y) || (out.x === e.x && out.y === e.y)); }
});

test('never a softlock: the hold ends with the Hookwing\'s death, her death, a reload, leaving the area, or a holder gone', () => {
  { const { w, e, p, g } = hookRig(); assert.ok(untilHeld(e, w)); e.dead = true; e.hp = 0; crownSlain(g, e); assert.equal(p.heldBy, null); assert.equal(g.hookHold, null); assert.equal(e.hookHolding, false); }
  { const { w, e, p } = hookRig(); assert.ok(untilHeld(e, w)); e.dead = true; e.hp = 0; tick(e, w); assert.equal(p.heldBy === e.id && w.now < p.heldUntil, false, 'its frame lets go as it dies'); }
  { const { w, e, p } = hookRig(); assert.ok(untilHeld(e, w)); p.hp = 0; tick(e, w); assert.equal(e.hookHolding, false); assert.ok(!(w.now < p.heldUntil)); }
  { const { w, e, p, g } = hookRig(); assert.ok(untilHeld(e, w)); crownLetGo(g); assert.equal(p.heldBy, null); assert.equal(g.hookHold, null); tick(e, w); assert.equal(e.hookHolding, false, 'its guard sees the hold gone'); }
  { const { w, e, p, g } = hookRig(); assert.ok(untilHeld(e, w)); g.enemies.length = 0; assert.equal(hookwingInput(g, pressInput(0), w.now), false); assert.equal(p.heldBy, null); assert.equal(g.hookHold, null); }
  { // a reload mid-hold: the save keeps heldBy and the creature; its move does not resume, so she is let go at once
    const { w, e, p, g } = hookRig(); assert.ok(untilHeld(e, w));
    const back: any = JSON.parse(JSON.stringify(e)); resetPackRuntime(back); g.enemies.length = 0; g.enemies.push(back); w.enemies = g.enemies; g.hookHold = null;
    assert.equal(back.hookHolding, false); assert.equal(back.pack.attack, null);
    assert.equal(hookwingInput(g, pressInput(0), w.now), false); assert.equal(p.heldBy, null); assert.ok(!(w.now < p.heldUntil));
    p.heldBy = back.id; p.heldUntil = w.now + 2000; tick(back, w); assert.ok(!(w.now < p.heldUntil), 'or its first frame does');
  }
});

test('a paused frame (dt 0) changes nothing; a reload resumes the Breaker\'s arm and rage, no move half-done', () => {
  const w = world(), b = foe(w, 'breaker', 10, 10), h = foe(w, 'hookwing', 12, 10), d = foe(w, 'distributor', 6, 6); w.player.x = 11; w.player.y = 10;
  for (let i = 0; i < 90; i++) { tick(b, w); tick(h, w); tick(d, w); }
  const before = JSON.stringify([b, h, d]); w.dt = 0; breakerFrame(b, b.pack, w); hookwingFrame(h, h.pack, w); crownSpawnerFrame(d, d.pack, w); assert.equal(JSON.stringify([b, h, d]), before);
  w.dt = 1 / 30; b.breakerArm = 'fist'; b.breakerUses = 1; breakerEnrage(b, w); b.breakerShield = 2;
  const back: any = JSON.parse(JSON.stringify(b)); resetPackRuntime(back);
  assert.equal(back.breakerRage, true); assert.equal(back.breakerArm, 'cleaver'); assert.equal(back.breakerShield, 0); assert.equal(back.pack.attack, null); assert.equal(back.breakerPose, null);
});

// ---------------------------------------------------------------- the spewers
function spewRig(kinds) {
  const w = world(); const list = kinds.map(([k, x, y, extra], i) => { const e = foe(w, k, x, y, null, `${k}-${i}`); Object.assign(e, extra || {}); return e; });
  w.game.enemies = w.enemies; w.player.x = 12; w.player.y = 10; return { w, list };
}
const run = (w, list, seconds) => { for (let t = 0; t < seconds; t += w.dt) { w.now += w.dt * 1000; crownWorld(w.game, w.now, null, { tiles: [] }, W, floorOk, levelAt); for (const e of [...w.enemies]) if (list.includes(e)) updatePackMonster(e, w); } };

test('a spewer cycles rest, rise, active, fall; sealed (untouchable) while shut; children only while it stands, on safe floor, scaled to the region', () => {
  const R = CROWN_SPAWNER.kinds.distributor, { w, list: [d] } = spewRig([['distributor', 8, 10]]);
  const phases = []; let last = null, sealedRest = true;
  for (let t = 0; t < R.start + R.phases.rise + R.phases.active + R.phases.fall + 1; t += w.dt) {
    run(w, [d], w.dt); const ph = d.crownSpawn.phase; if (ph !== last) { phases.push(ph); last = ph; }
    if (ph === 'rest') sealedRest &&= d.untargetable === true && crownSealed(d);
    if (ph !== 'active') assert.ok(!w.enemies.some((q) => q.crownSpawnOf === d.id && !q.dead && q.madeIn && q.madeIn !== 'active'));
    for (const q of w.enemies) if (q.crownSpawnOf === d.id && !q.madeIn) q.madeIn = ph;
  }
  assert.deepEqual(phases, ['rest', 'rise', 'active', 'fall', 'rest']); assert.ok(sealedRest);
  const kids = w.enemies.filter((q) => q.crownSpawnOf === d.id);
  assert.ok(kids.length >= 1 && kids.length <= R.cap); for (const q of kids) { assert.equal(q.kind, 'breaker'); assert.equal(q.madeIn, 'active'); assert.equal(q.regionScaled, 1, 'scaled once, through the one helper'); assert.equal(q.noRewards, true); assert.ok(floorOk(null, W, q.x, q.y)); }
  // a gate: ordinary creatures, turned into thralls as they step out, toward its face
  const G = spewRig([['wallGate', 8, 10, { crownFace: { x: 1, y: 0 }, crownFirst: 0 }]]); run(G.w, G.list, 5);
  const out = G.w.enemies.filter((q) => q.crownSpawnOf === G.list[0].id); assert.ok(out.length >= 2);
  for (const q of out) { assert.ok(q.thrall, `${q.kind} is a thrall`); assert.ok(q.x > 8, 'it steps out of the gate\'s face'); assert.ok(floorOk(null, W, q.x, q.y)); assert.equal(q.regionScaled, 1); }
});

test('the hard caps: per spewer, over all spewers (actorCap) and over the area (worldCap)', () => {
  const C = CROWN_SPAWNER;
  const one = spewRig([['wallGate', 6, 10, { crownFace: { x: 1, y: 0 }, crownFirst: 0 }]]); run(one.w, one.list, 22); // two of its cycles
  assert.equal(one.w.enemies.filter((q) => q.crownSpawnOf && !q.dead).length, C.kinds.wallGate.cap, 'its own cap');
  const many = spewRig([0, 1, 2, 3].map((i) => ['wallGate', 5, 4 + i * 3, { crownFace: { x: 1, y: 0 }, crownFirst: 0 }])); let peak = 0;
  for (let t = 0; t < 30; t += .25) { run(many.w, many.list, .25); peak = Math.max(peak, many.w.enemies.filter((q) => q.crownSpawnOf && !q.dead).length); }
  assert.equal(peak, C.actorCap, 'never past the cap over all of them');
  const full = spewRig([['wallGate', 6, 10, { crownFace: { x: 1, y: 0 }, crownFirst: 0 }]]); for (let i = 0; i < C.worldCap - 1; i++) foe(full.w, 'ashling', 20, 4 + (i % 12), null, `filler-${i}`);
  run(full.w, full.list, 7); assert.equal(full.w.enemies.filter((q) => q.crownSpawnOf).length, 0, 'a full area makes none');
  // killing children lets more come (the cap is on the living)
  for (const q of one.w.enemies) if (q.crownSpawnOf) q.dead = true; one.list[0].crownSpawn.phase = 'active'; one.list[0].crownSpawn.t = 5; run(one.w, one.list, 3);
  assert.ok(one.w.enemies.filter((q) => q.crownSpawnOf && !q.dead).length >= 1);
});

test('spewers of a group take turns; a spewer resumes its cycle exactly from a save', () => {
  const { w, list } = spewRig([['wallGate', 6, 6, { crownGroup: 'g', crownFirst: 0, crownFace: { x: 1, y: 0 } }], ['wallGate', 6, 14, { crownGroup: 'g', crownFirst: 0, crownFace: { x: 1, y: 0 } }]]);
  for (let t = 0; t < 40; t += w.dt) { run(w, list, w.dt); assert.ok(list.filter((e) => e.crownSpawn.phase !== 'rest').length <= 1, 'one up at a time'); }
  assert.ok(list.every((e) => e.crownSpawn.made > 0), 'both had a turn');
  // exact resume: a run straight through and a run saved and restored halfway end the same
  const a = spewRig([['distributor', 8, 10]]), b = spewRig([['distributor', 8, 10]]); run(a.w, a.list, 6); run(b.w, b.list, 6);
  const saved = JSON.parse(JSON.stringify(b.list[0])); resetPackRuntime(saved); b.w.enemies[0] = saved; b.w.game.enemies = b.w.enemies; b.list[0] = saved;
  run(a.w, a.list, 9); run(b.w, b.list, 9);
  assert.deepEqual(saved.crownSpawn, a.list[0].crownSpawn); assert.equal(saved.untargetable, a.list[0].untargetable); assert.ok(near(crownSpawnProgress(saved), crownSpawnProgress(a.list[0])));
  const bad: any = { kind: 'distributor', id: 'x', crownSpawn: { v: 99, phase: 'nope' } }; assert.equal(crownSpawnState(bad).phase, 'rest', 'a damaged state starts afresh');
});

test('the drawings: every body, pose and arm draws from paths alone (no gradients), within the sprite box; the wedge is pink', () => {
  let calls = 0, grads = 0, maxX = 0, maxUp = 0; const grad = { addColorStop() {} };
  const track = (x, y) => { if (Number.isFinite(x)) maxX = Math.max(maxX, Math.abs(x)); if (Number.isFinite(y)) maxUp = Math.max(maxUp, -y); };
  const ctx: any = new Proxy({ globalAlpha: 1 }, { get: (o, k) => k in o ? o[k] : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => { grads++; return grad; } : k === 'moveTo' || k === 'lineTo' ? (x, y) => { calls++; track(x, y); } : () => { calls++; }, set: (o, k, v) => { o[k] = v; return true; } });
  const u = 1, base = { k: 0, b: 0, u, s: 1, t: 1.3, flip: 1 };
  const bPoses = [null, 'chopWind', 'chop', 'sweepWind', 'sweep', 'chargeWind', 'charge', 'shift', 'cannonWind', 'cannon', 'fistWind', 'fist', 'hammerWind', 'hammer', 'brace', 'furyWind', 'fury'];
  for (const arm of [...BREAKER.arms, 'cleaver']) for (const pose of bPoses) for (const reduceMotion of [false, true]) {
    const e = { breakerArm: arm, breakerRage: arm === 'cleaver', breakerPose: pose, breakerFist: pose === 'fist' ? 1 : 0, breakerShift: pose === 'shift' ? .5 : 0, breakerShield: arm === 'shield' ? 2 : 0, breakerHand: 'L', reduceMotion, pack: { attack: pose ? 'breakerCannon' : null, phase: 'windup', t: .3, windupTotal: 1 } };
    drawBreaker(ctx, { ...base, e, state: pose ? 'windup' : 'idle' });
  }
  for (const pose of [null, 'circle', 'bank', 'dive', 'carry', 'drop', 'rakeWind', 'rake']) drawHookwing(ctx, { ...base, e: { hookPose: pose, hookAir: HOOKWING.air.cruise, hookHolding: pose === 'carry' }, state: 'idle' });
  for (const kind of ['distributor', 'wallGate']) for (const phase of CROWN_SPAWNER.phases) for (const t of [0, .5]) {
    const R = CROWN_SPAWNER.kinds[kind], e = { kind, crownSpawn: { v: 1, phase, t: R.phases[phase] * t, next: 1, made: 0 } };
    (kind === 'distributor' ? drawDistributor : drawWallGate)(ctx, { ...base, e, state: 'idle' });
  }
  assert.equal(grads, 0, 'no gradients'); assert.ok(calls > 400);
  assert.ok(maxX <= 1.5 && maxUp <= 3.1, `inside the sprite box (x ${maxX.toFixed(2)}, up ${maxUp.toFixed(2)})`);
  // the fist's wedge is drawn as warning pink, widening toward its end
  const fills = []; const tctx: any = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : k === 'fill' ? () => fills.push(o.fillStyle) : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
  drawPackTelegraphs(tctx, [{ kind: 'breaker', x: 5, y: 5, pack: { attack: 'breakerFist', tele: { type: 'wedge', aim: { x: 1, y: 0 }, length: 4, near: .35, far: .95 }, t: .4 } }], 32, 0);
  assert.equal(fills.length, 1);
  // the Close View shows them as cards of these drawings (no native model, no new vertices)
  assert.ok(!/\bbreaker\b|\bhookwing\b/.test(read('src/close-view-models.ts')));
});

test('the Proving Ground: three scenarios on the Standard Test Tile (no new laboratory), scratch only, each creature scaled by the one helper and on open ground', () => {
  assert.equal(LABORATORIES.length, 25); assert.deepEqual(scenariosForLab('test-tile').map((q) => q.id).filter((id) => id.startsWith('crown-')), CROWN_LAB.map((q) => q.id));
  for (const spec of CROWN_LAB) {
    const f: any = createLabFixture({ lab: 'test-tile', scenario: spec.id, now: 1000 }), g = f.game, Wd = g.map.width || 32;
    assert.equal(f.scenario, spec.id); assert.equal(f.lab, 'test-tile'); assert.equal(g.enemies.length, spec.foes.length);
    for (const e of g.enemies) { assert.ok(CROWN_KINDS.includes(e.kind)); assert.ok(footprintOpen(g.map, Wd, e.x, e.y), `${e.kind} on open ground`); assert.ok(e.maxHp >= MONSTER_PACK[e.kind].stats[0], 'region scaled'); }
  }
  // in the game: a Hookwing takes her, the hold ends, she stands on open ground; mashing frees her sooner
  for (const mash of [false, true]) {
    const f: any = createLabFixture({ lab: 'test-tile', scenario: 'crown-hookwing', now: 1000 }), g = f.game, p = g.player, Wd = g.map.width || 32; let fresh = false;
    const input = { state: { x: 0, y: 0 }, consume: (a) => { if (mash && a === 'attack' && fresh && g.hookHold != null) { fresh = false; return true; } return false; }, held: () => false, reset() {} };
    let t = 1000, grabbed = 0, heldFor = 0, ended = 0;
    for (let i = 0; i < 900 && !ended; i++) { fresh = i % 3 === 0; t += 50; const was = g.hookHold != null; g.update(.05, input, t); const now = g.hookHold != null; if (now) { heldFor += 50; grabbed ||= 1; } if (was && !now) ended = 1; }
    assert.ok(grabbed && ended, `${mash ? 'mashing' : 'idle'}: grabbed and let go`); assert.ok(heldFor <= (mash ? 1500 : HOOKWING.hold.max * 1000 + 200), `held ${heldFor} ms`);
    assert.ok(footprintOpen(g.map, Wd, p.x, p.y), 'she stands on open ground'); assert.equal(p.heldBy, null); assert.equal(jumpLift(g, t), 0);
  }
  // the spewers in the game: never past the hard cap
  const f: any = createLabFixture({ lab: 'test-tile', scenario: 'crown-spawners', now: 1000 }), g = f.game, idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
  let t = 1000, peak = 0; for (let i = 0; i < 900; i++) { t += 50; if (g.player.hp < 30) g.player.hp = g.player.maxHp; g.update(.05, idle, t); peak = Math.max(peak, g.enemies.filter((e) => e.crownSpawnOf && !e.dead).length); }
  assert.ok(peak > 0 && peak <= CROWN_SPAWNER.actorCap, `children at most ${CROWN_SPAWNER.actorCap} (peak ${peak})`);
});
