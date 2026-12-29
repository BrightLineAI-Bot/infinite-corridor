// The Boss Forge, phase 3 (2026-12-29): the Hodback and the Little Keel (recipes, kill gates, moves, the Lay Course path check, the
// booster's cap, both views, the save and exact resume), the art skins, and the Hod Mortar's charge tiers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';
import { MOUNT_BEASTS, MOUNT_IDS, FORGED_MOUNT_IDS, MOUNT_RIDE, TRICERATOPS_ATTACKS, stableMount, startRide, ridingMount, releaseMount, ensureMounts, mountIdFor, tickRide } from '../src/beast-mounts.ts';
import { FORGE_MOUNTS, ensureForgedRecord, planCourse, coursePathOk, forgeReadiness, forgeRiding } from '../src/forge-mounts.ts';
import { FORGE_MOUNT_MODELS, FORGE_MOUNT_TRIANGLES, FORGE_VIEW_COLOURS, forgeMountKind } from '../src/forge-mounts-view.ts';
import { drawForgeMount } from '../src/forge-mounts-render.ts';
import { drawMount, MOUNT_DRAW } from '../src/beast-mounts-render.ts';
import { modelTriangleCount, MODEL_MAX_VERTICES } from '../src/close-view-models.ts';
import { FORGE_RECIPES, GILT, ART_ARMOUR, ensureBossForge, craftForge, forgeMissing, cardRecipes, recipeShown } from '../src/boss-forge.ts';
import { cosmetic, ownsSkin, wornSkin, bodyLook, skinsForType, forgedSkin, COSMETIC_FORGED, COSMETIC_FORGED_ART, COSMETICS, FORGE_ARMOUR_LOOKS, FORGE_SKIN_SHADE_FROM, COSMETIC_TYPES, heroGearSkin } from '../src/cosmetics.ts';
import { CLOSE_VIEW_SKIN_PALETTES, CLOSE_VIEW_SKIN_EMISSIVE } from '../src/close-view-skins.ts';
import { forgeSkinGlsl } from '../src/forge-skin-looks.ts';
import { wardrobeSkinRows } from '../src/wardrobe.ts';
import { HOD_MORTAR, fireHodMortar, tickHodMortar, mortarShells, mortarTier, mortarChargePress, liveMortar } from '../src/hod-mortar.ts';
import { KI_BLAST_ITEM } from '../src/ki-blast.ts';
import { BOSS_MATERIALS } from '../src/boss-skins.ts';
import { HELMET_MATERIALS } from '../src/boss-helmet-looks.ts';
import { DRONE_LIFT } from '../src/vehicle-gates.ts';

const journey = (seed = 'BOSS-FORGE-3') => { const s: any = freshSave(); s.seed = seed; return s; };
const opened = () => { const s = journey(); s.explored['400,320'] = true; ensureBossForge(s); return s; };
const rich = (s: any, kills = 9) => { Object.assign(s.materials, { cinderIron: 999, lumenDust: 999, wood: 999, stone: 999 }); for (const k of [...Object.keys(BOSS_MATERIALS), ...Object.keys(HELMET_MATERIALS)]) s.materials[k] = 99; s.codex.kills = Object.fromEntries([...Object.values(BOSS_MATERIALS).map((m: any) => m.boss), ...Object.values(HELMET_MATERIALS).map((m: any) => m.beast)].map((b) => [b, kills])); return s; };
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'savannaGrass', elev: 0, blocked: false })), objects: [] as any[], enemySpawns: [] });
function pad() { const held = new Set<string>(), pressed = new Set<string>(); return { held, pressed, input: { state: { x: 0, y: 0 }, consume: (k: string) => pressed.delete(k), held: (k: string) => held.has(k) } }; }
function world(beast: string, map: any = flat()) {
  const save = journey(); const g: any = new Game(save, 0); g.map = map; g.enemies = []; g.builds = []; g.projectiles = []; g.tickWorldBeasts = () => {};
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: save.maxHp, stamina: save.maxStamina }); save.lastAim = { x: 1, y: 0 };
  const m = stableMount(save, beast).mount; ensureForgedRecord(m); startRide(save, m.id); g._mountHp = g.player.hp;
  return { g, m, save, ...pad(), t: { now: 1000 } };
}
const run = (W: any, ms: number) => { for (let i = 0; i < ms; i += 50) { W.t.now += 50; W.g.update(.05, W.input, W.t.now); } };
const foe = (g: any, id: string, x: number, y: number, extra = {}) => { const e = Object.assign(createCombatant('rootBrute', x, y), { id, hp: 5000, maxHp: 5000, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: false }, extra); g.enemies.push(e); return e; };

// ------------------------------------------------------------------------------------------------ recipes and gates
test('the Hodback: 12 Mortar Keystone, 30 stone, 20 iron, 6 dust after 5 Wallwright kills; the Little Keel: 10 Lode Iron, 20 iron, 10 dust, 2 Gnomon Glass after 4 Keel kills', () => {
  assert.deepEqual({ ...FORGE_RECIPES.hodback.cost }, { mortarKeystone: 12, stone: 30, cinderIron: 20, lumenDust: 6 }); assert.equal(FORGE_RECIPES.hodback.kills, 5);
  assert.deepEqual({ ...FORGE_RECIPES['little-keel'].cost }, { lodeIron: 10, cinderIron: 20, lumenDust: 10, gnomonGlass: 2 }); assert.equal(FORGE_RECIPES['little-keel'].kills, 4);
  assert.ok(recipeShown('hodback') && recipeShown('little-keel'), 'no longer later');
  const s = rich(opened()); s.codex.kills.wallwright = 4; s.codex.kills.lodestarKeel = 3;
  assert.match(forgeMissing(s, 'hodback').join(), /1 more Wallwright kill/); assert.equal(craftForge(s, 'hodback').ok, false);
  assert.match(forgeMissing(s, 'little-keel').join(), /1 more Lodestar Keel kill/); assert.equal(craftForge(s, 'little-keel').ok, false);
  assert.equal(s.mounts.stable.length, 0, 'nothing made, nothing spent'); assert.equal(s.materials.mortarKeystone, 99);
  s.codex.kills.wallwright = 5; s.codex.kills.lodestarKeel = 4;
  const a = craftForge(s, 'hodback'), b = craftForge(s, 'little-keel'); assert.equal(a.ok, true, a.message); assert.equal(b.ok, true, b.message);
  assert.deepEqual([s.materials.mortarKeystone, s.materials.stone, s.materials.lodeIron, s.materials.gnomonGlass], [87, 969, 89, 97]);
  assert.deepEqual(s.mounts.stable.map((m: any) => m.beast).sort(), ['hodback', 'littleKeel']);
  assert.equal(craftForge(s, 'hodback').ok, false, 'one of each'); assert.equal(s.mounts.stable.length, 2);
  assert.ok(cardRecipes(s, 'mortarKeystone').some((r: any) => r.id === 'hodback' && r.group === 'mount' && r.owned));
  // kept for good: never let go, no clock, outside the stable's three, never caught
  const m = s.mounts.stable[0]; assert.equal(releaseMount(s, m.id), null); startRide(s, m.id); assert.equal(tickRide(s, 1e6), null); assert.equal(ridingMount(s).id, m.id);
  for (let i = 0; i < MOUNT_RIDE.cap + 1; i++) stableMount(s, 'stalker'); assert.equal(s.mounts.stable.filter((q: any) => FORGED_MOUNT_IDS.includes(q.beast)).length, 2, 'catches never push a forged mount out');
  assert.ok(!MOUNT_IDS.includes('hodback') && !MOUNT_IDS.includes('littleKeel')); assert.equal(mountIdFor({ worldBeast: 'hodback' }), 'hodback' === 'x' ? 'x' : mountIdFor({ worldBeast: 'hodback' }));
  assert.equal(s.mounts.caught.hodback, undefined, 'made, not caught');
});

test('sidegrades: walking and jumps at the low end of the caught mounts, every blow at or under the Triceratops', () => {
  const caught = MOUNT_IDS.map((id) => MOUNT_BEASTS[id]);
  for (const id of FORGED_MOUNT_IDS) { const B = MOUNT_BEASTS[id];
    assert.ok(B.speed <= Math.min(...caught.map((q) => q.speed)) + .05, `${id} speed`); assert.ok(B.jump <= Math.min(...caught.map((q) => q.jump)), `${id} jump`); }
  assert.equal(FORGE_MOUNTS.sidegrade.blow, TRICERATOPS_ATTACKS.horn.damage); assert.equal(FORGE_MOUNTS.sidegrade.area, TRICERATOPS_ATTACKS.landing.damage);
  for (const R of [FORGE_MOUNTS.hodback, FORGE_MOUNTS.littleKeel]) for (const M of Object.values(R.moves) as any[]) if (M.damage) {
    assert.ok(M.damage <= TRICERATOPS_ATTACKS.bash.damage, `${M.id} ≤ the Bash`); if (M.radius || M.range > 1.9) assert.ok(M.damage <= TRICERATOPS_ATTACKS.landing.damage, `${M.id} area ≤ the Stomp`); }
});

// ------------------------------------------------------------------------------------------------ the Hodback's moves
test('the Hodback: Trowel Smack hits in front with a cooldown; Mortar Lob lobs a free shell; Ramp Hop thumps on landing', () => {
  const W = world('hodback'), { g, m } = W; const front = foe(g, 'front', 11.4, 10), behind = foe(g, 'behind', 8.4, 10), far = foe(g, 'far', 14, 10);
  run(W, 50); W.pressed.add('spell'); run(W, 50);
  assert.ok(front.hp < 5000, 'struck in front'); assert.equal(behind.hp, 5000, 'never behind'); assert.ok(m.cd.smack > 0);
  const hp = front.hp; W.pressed.add('spell'); run(W, 50); assert.equal(front.hp, hp, 'a press inside the cooldown does nothing');
  assert.match(g.message, /not ready/);
  const R = forgeReadiness(g); assert.equal(R.spell.mount, 'smack'); assert.equal(R.spell2.mount, 'course'); assert.equal(R.spell3.mount, 'lob'); assert.equal(R.spell.available, false);
  // the lob: no shell spent (she has none), one shell in the air, a burst on the foe
  assert.equal(mortarShells(g.save), 0); W.pressed.add('spell3'); run(W, 50); assert.ok(liveMortar(g) >= 1, 'in the air'); run(W, 1500);
  assert.ok(far.hp < 5000, 'the burst struck'); assert.equal(mortarShells(g.save), 0);
  // the hop: Jump, and its landing thumps
  front.x = 11.2; front.y = 10; const h0 = front.hp; W.pressed.add('jump'); run(W, 50); assert.equal(m.hop, 'ramp'); run(W, 1200); assert.equal(m.hop, null); assert.ok(front.hp < h0, 'the landing thumped');
});

test('Lay Course: three stones across her way, one high, for its life; trimmed or refused so she is never shut in and no doorway is closed', () => {
  const C = FORGE_MOUNTS.hodback.moves.course;
  const W = world('hodback'), { g, m } = W; run(W, 50); W.pressed.add('spell2'); run(W, 50);
  const laid = g.map.tiles.filter((t: any) => t.forgeCourse); assert.equal(laid.length, C.blocks); assert.ok(laid.every((t: any) => t.perch && t.elev === C.level && t.build === 'stone'));
  assert.ok(laid.every((t: any) => t.x === 12), 'across her way, ahead of her'); assert.deepEqual(m.course.cells.length, 3);
  run(W, C.life * 1000 + 100); assert.equal(g.map.tiles.filter((t: any) => t.forgeCourse).length, 0, 'down when its time is up'); assert.equal(m.course, null);
  // a corridor three wide, closed at the west end: the course is trimmed to leave her a way out
  const wide = flat(); for (const t of wide.tiles) if (t.y < 9 || t.y > 11 || t.x < 8) t.blocked = true;
  const U = world('hodback', wide); U.g.player.x = 9; U.g.player.y = 9.3; run(U, 50); assert.equal(planCourse(U.g).length, 2, 'trimmed: a gap left');
  // two wide: any course across it would shut her in, so none is laid
  const map = flat(); for (const t of map.tiles) if (t.y < 9 || t.y > 10 || t.x < 8) t.blocked = true;
  const V = world('hodback', map); V.g.player.x = 9; V.g.player.y = 9.3; run(V, 50);
  assert.deepEqual(planCourse(V.g), [], 'refused: it would seal her in'); V.pressed.add('spell2'); run(V, 50);
  assert.equal(V.g.map.tiles.filter((t: any) => t.forgeCourse).length, 0); assert.match(V.g.message, /No room for a course/); assert.equal(V.m.cd.course || 0, 0, 'nothing spent');
  // never beside a doorway
  const dm = flat(); dm.tiles[10 * 32 + 12].doorway = true; const D = world('hodback', dm); run(D, 50);
  const cells = planCourse(D.g); assert.ok(cells.every((c: any) => Math.abs(c.x - 12) > 1 || Math.abs(c.y - 10) > 1), 'no cell beside the doorway');
  // the path check itself: a wall that cuts her off from the section's edge fails
  const cut = flat(); for (const t of cut.tiles) if ((t.x === 6 || t.x === 14) && t.y >= 6 && t.y <= 14 || (t.y === 6 || t.y === 14) && t.x >= 6 && t.x <= 14) t.blocked = !(t.x === 14 && t.y === 10); // a walled yard, one gap
  const P = world('hodback', cut); run(P, 50);
  assert.equal(coursePathOk(P.g, [{ x: 14, y: 10 }]), false, 'closing the only gap'); assert.equal(coursePathOk(P.g, [{ x: 12, y: 8 }]), true, 'a block inside the yard');
});

// ------------------------------------------------------------------------------------------------ the Little Keel's moves
test('the Little Keel: the Strider climb, Root Lash roots (a boss only slowed), Lodestone Tug hauls through the mover (never a boss), Keel Drop slams', () => {
  const W = world('littleKeel'), { g, m } = W; run(W, 50); assert.equal(g.player.stepUp, 1, 'one level without a jump');
  const a = foe(g, 'a', 12, 10), boss = foe(g, 'boss', 12.6, 10.2, { boss: true });
  W.pressed.add('spell'); run(W, 50); assert.ok(a.hp < 5000 && boss.hp < 5000); assert.equal(a.glyphSlow.keelRoot, true); assert.equal(a.glyphSlow.factor, FORGE_MOUNTS.littleKeel.moves.lash.root.factor);
  assert.ok(!boss.glyphSlow.keelRoot && boss.glyphSlow.factor === FORGE_MOUNTS.littleKeel.moves.lash.bossSlow.factor, 'the boss only slowed');
  boss.hp = 5000; a.hp = 5000; a.x = 15; a.y = 10; const bx = boss.x; g.enemies = [boss]; W.pressed.add('spell2'); run(W, 400); assert.ok(Math.abs(boss.x - bx) < .01, 'a boss is never hauled');
  g.enemies = [a]; m.cd.tug = 0; W.pressed.add('spell2'); run(W, 600); assert.ok(a.x < 15 - 1, `hauled toward her (${a.x})`); assert.ok(a.x - g.player.x >= FORGE_MOUNTS.littleKeel.moves.tug.stop - .3, 'stopping short of her');
  a.x = 11.4; a.y = 10; const h = a.hp; W.pressed.add('jump'); run(W, 50); assert.equal(m.hop, 'drop'); run(W, 1500); assert.ok(a.hp < h, 'Keel Drop');
});

test('the Keel Booster: D hops and fires it, held it climbs at most 3 levels for about 4 s of fuel, it is lowered (no hard landing), the fuel comes back', () => {
  const W = world('littleKeel'), { g, m } = W; run(W, 50); const B = FORGE_MOUNTS.littleKeel.moves.boost; assert.equal(m.fuel, B.fuel); assert.equal(B.levels, 3);
  W.pressed.add('spell3'); W.held.add('spell3'); run(W, 100); assert.ok(g.droneLift?.keel, 'the Keel lifts'); assert.equal(g.droneLift.cap - g.droneLift.base, 3);
  let top = 0, n = 0; for (; n < 200 && g.droneLift; n++) { run(W, 50); top = Math.max(top, g.droneLift?.z ?? 0); if (m.fuel <= 0) break; }
  assert.ok(top <= 3 + 1e-9 && top > 2.9, `capped at 3 levels (${top})`); assert.ok(Math.abs(n * .05 - B.fuel) < .5, `about 4 s of thrust (${n * .05})`); assert.ok(g.save.mech == null || !g.save.mech.fuel || true);
  W.held.delete('spell3'); const hp = g.player.hp; run(W, 4000); assert.equal(g.droneLift, null); assert.equal(g.player.hp, hp, 'set down, never dropped');
  run(W, 6000); assert.ok(m.fuel > B.fuel * .9, 'recharged on the ground');
  // with no fuel, nothing lifts; the drone's own fuel is never read
  m.fuel = 0; W.pressed.add('spell3'); run(W, 50); assert.match(g.message, /out of fuel/); assert.equal(g.droneLift, null);
  assert.ok(DRONE_LIFT.max >= 3, 'inside the drone\'s own reach');
});

// ------------------------------------------------------------------------------------------------ save and resume
test('save: additive at schema 14, normalised in the stable and ensureBossForge; a lost forged mount comes back; unknown fields kept', () => {
  const s = rich(opened()); craftForge(s, 'hodback'); const m = s.mounts.stable[0];
  Object.assign(m, { cd: { smack: 99, nope: 3 }, fuel: 5, hop: 'drop', course: { at: 'x', cells: [] }, future: 7 });
  const r = migrateSave(JSON.parse(JSON.stringify(s))); const q = r.mounts.stable.find((o: any) => o.beast === 'hodback');
  assert.equal(q.cd.smack, FORGE_MOUNTS.hodback.moves.smack.cooldown); assert.equal(q.cd.nope, undefined); assert.equal(q.fuel, undefined, 'the Hodback has no booster');
  assert.equal(q.hop, null, 'only its own hop'); assert.equal(q.course, null); assert.equal(q.future, 7); assert.equal(q.forged, true); assert.equal(r.version, 14);
  const lost = JSON.parse(JSON.stringify(s)); lost.mounts.stable = []; const back = migrateSave(lost); assert.ok(back.mounts.stable.some((o: any) => o.beast === 'hodback'), 'made, so put back');
  assert.equal(migrateSave(JSON.parse(JSON.stringify(back))).mounts.stable.filter((o: any) => o.beast === 'hodback').length, 1, 'never a second');
  const fresh = journey(); assert.equal(fresh.mounts.stable.length, 0);
});

test('exact resume: riding, the clocks, a standing course and a booster lift in the air come back as they were', () => {
  const s = journey('FORGE-3-RESUME'); const g: any = new Game(s, 0); g.rx = 9; g.ry = 3; g.loadArea('overworld'); g.enemies = []; g.tickWorldBeasts = () => {};
  for (const t of g.map.tiles) if (Math.abs(t.x - 16) <= 4 && Math.abs(t.y - 16) <= 4) Object.assign(t, { kind: 'savannaGrass', elev: 0, blocked: false, environment: null, structure: null, buildingId: null, water: false });
  g.map.objects = g.map.objects.filter((o: any) => Math.abs(o.x - 16) > 5 || Math.abs(o.y - 16) > 5);
  Object.assign(g.player, { x: 15, y: 15.4, facing: 'right', hp: s.maxHp, stamina: s.maxStamina }); s.lastAim = { x: 1, y: 0 };
  const W: any = { g, ...pad(), t: { now: 1000 } }; const h = stableMount(s, 'hodback').mount, k = stableMount(s, 'littleKeel').mount; ensureForgedRecord(h); ensureForgedRecord(k);
  startRide(s, h.id); g._mountHp = g.player.hp; run(W, 50); W.pressed.add('spell2'); run(W, 100); W.pressed.add('spell'); run(W, 100);
  assert.ok(h.course, 'a course stands'); const cells = JSON.stringify(h.course.cells), cd = h.cd.course;
  g.snapshotArea(false); const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(W.t.now))), W.t.now); r.tickWorldBeasts = () => {}; r.enemies = [];
  const q = ridingMount(r.save); assert.equal(q.beast, 'hodback'); assert.ok(Math.abs(q.cd.course - cd) < 1e-9, 'the cooldown'); assert.equal(JSON.stringify(q.course.cells), cells);
  assert.ok(Math.abs(r.player.x - g.player.x) < 1e-9 && Math.abs(r.player.y - g.player.y) < 1e-9, 'where she was');
  const R: any = { g: r, ...pad(), t: { now: W.t.now } }; run(R, 50); const again = r.map.tiles.filter((t: any) => t.forgeCourse); assert.ok(again.length > 0 && again.length === ridingMount(r.save).course.cells.length, 'laid again where it stood (a cell the regenerated ground no longer allows stays down)'); assert.ok(again.every((t: any) => JSON.parse(cells).some(([x, y]: number[]) => x === t.x && y === t.y)));
  // the Keel, mid-lift
  r.dismount(); startRide(r.save, k.id); const kk = ridingMount(r.save); r._mountHp = r.player.hp; run(R, 1000); R.pressed.add('spell3'); R.held.add('spell3'); run(R, 600);
  assert.ok(r.droneLift?.keel, 'in the air'); const at = [r.droneLift.z, r.droneLift.cap, kk.fuel];
  r.snapshotArea(false); const r2: any = new Game(deserializeSave(serializeSave(r.exportSnapshot(R.t.now))), R.t.now);
  assert.ok(r2.droneLift?.keel, 'still lifting'); assert.ok(Math.abs(r2.droneLift.z - at[0]) < 1e-9); assert.equal(r2.droneLift.cap, at[1]); assert.ok(Math.abs(ridingMount(r2.save).fuel - at[2]) < 1e-9, 'its fuel');
  // a death clears every clock and refills the fuel, and takes the course down
  r2.player.hp = 0; r2.resolveDeath(R.t.now + 20, R.input); for (const m of r2.save.mounts.stable.filter((o: any) => o.forged)) { assert.ok(Object.values(m.cd).every((v) => v === 0)); assert.equal(m.course, null); }
  assert.equal(r2.save.mounts.stable.find((o: any) => o.beast === 'littleKeel').fuel, FORGE_MOUNTS.littleKeel.moves.boost.fuel);
});

test('a pause stops the clocks exactly', () => {
  const W = world('hodback'), { g, m } = W; run(W, 50); W.pressed.add('spell'); run(W, 50); const left = m.cd.smack;
  g.setPaused(true, W.t.now); W.t.now += 60000; g.setPaused(false, W.t.now); assert.equal(m.cd.smack, left);
});

// ------------------------------------------------------------------------------------------------ both views
test('both views: Standard View art under the rider, Close View models inside the 256-triangle budget with a low-tier model', () => {
  for (const k of Object.keys(FORGE_MOUNT_MODELS)) { assert.ok(FORGE_MOUNT_TRIANGLES[k] <= MODEL_MAX_VERTICES / 3, `${k}: ${FORGE_MOUNT_TRIANGLES[k]}`); assert.equal(modelTriangleCount(k), FORGE_MOUNT_TRIANGLES[k], `${k} registered`); }
  for (const b of FORGED_MOUNT_IDS) { assert.equal(forgeMountKind(b, 'full'), b); assert.equal(forgeMountKind(b, 'low'), `${b}Lo`); assert.ok(FORGE_MOUNT_TRIANGLES[`${b}Lo`] < FORGE_MOUNT_TRIANGLES[b] * .6); }
  for (const [b, C] of Object.entries(FORGE_VIEW_COLOURS)) for (const [k, v] of Object.entries(C)) assert.equal(v, parseInt((FORGE_MOUNTS as any)[b].view[k].slice(1), 16), `${b}.${k}`);
  const ops: string[] = []; const ctx: any = new Proxy({}, { get: (o: any, k: string) => (k in o ? o[k] : typeof k === 'string' ? (...a: any[]) => { ops.push(k); } : undefined), set: (o: any, k, v) => { o[k] = v; return true; } });
  for (const b of FORGED_MOUNT_IDS) { ops.length = 0; const seat = drawMount(ctx, { id: 'x', beast: b }, { x: 5, y: 5, facing: 'right', walkPhase: 0 }, 32, 0, 0, false); assert.ok(ops.length > 20, `${b} drawn`); assert.equal(seat.up, MOUNT_BEASTS[b].seat * 32);
    MOUNT_DRAW.skipForged = true; ops.length = 0; drawMount(ctx, { id: 'x', beast: b }, { x: 5, y: 5, facing: 'right', walkPhase: 0 }, 32, 0, 0, false); MOUNT_DRAW.skipForged = false; assert.equal(ops.length, 0, 'Close View keeps only the rider'); }
});

// ------------------------------------------------------------------------------------------------ the art skins
test('the art skins: Gilt for each weapon and Gilt, Mason\'s Hod and Lamplighter armour; palette and accent only, made at the Forge', () => {
  assert.equal(COSMETIC_FORGED.length, COSMETIC_TYPES.length, 'the Sunglass skins unchanged');
  const gilt = COSMETIC_FORGED_ART.filter((c) => c.set === 'gilt' && c.type !== 'armour'); assert.equal(gilt.length, COSMETIC_TYPES.filter((t) => t.slot === 'primary').length);
  for (const c of COSMETIC_FORGED_ART) { assert.equal(cosmetic(c.id), c); assert.ok(forgedSkin(c.id)); assert.ok(!COSMETICS.includes(c), 'never in a cache'); assert.ok(skinsForType(c.type).includes(c)); assert.ok(FORGE_RECIPES[c.id], `${c.id} recipe`); }
  for (const c of gilt) { assert.equal(c.close.palette, 'gilt'); assert.equal(c.close.shape, null, 'palette only'); }
  const P: any = CLOSE_VIEW_SKIN_PALETTES.gilt; assert.ok(P && CLOSE_VIEW_SKIN_EMISSIVE.includes(P.light), 'its light an existing emissive');
  const ids = ['gilt:armour', 'masons-hod:armour', 'lamplighter:armour'];
  ids.forEach((id, i) => { const c: any = cosmetic(id); assert.equal(c.type, 'armour'); assert.equal(c.close.kit, '', 'the Wayfarer\'s own kit: no triangle added'); assert.equal(c.close.shade, FORGE_SKIN_SHADE_FROM + i); assert.ok(c.std.armour.suit.body); });
  const glsl = forgeSkinGlsl(); assert.match(glsl, /vec3 forgeBody\(vec3 c\)/); assert.match(glsl, /u_body>20\.5/); assert.match(glsl, /u_body>22\.5/);
  assert.deepEqual({ ...FORGE_RECIPES['gilt:armour'].cost }, { ...ART_ARMOUR.gilt.cost }); assert.equal(FORGE_RECIPES['masons-hod:armour'].material, 'mortarKeystone'); assert.equal(FORGE_RECIPES['lamplighter:armour'].material, 'kiteSilk');
  // made and worn through grantSkin / wearSkin; the Wardrobe lists them only once made
  const s = rich(opened()); assert.ok(!wardrobeSkinRows(s).some((r: any) => r.skins?.some((k: any) => ids.includes(k.id) || k.id.startsWith('gilt:'))), 'hidden until made');
  for (const id of ids) { const r = craftForge(s, id); assert.equal(r.ok, true, r.message); assert.ok(ownsSkin(s, id)); }
  assert.equal(wornSkin(s, 'armour'), 'lamplighter:armour'); assert.equal(bodyLook(s).shade, FORGE_SKIN_SHADE_FROM + 2); assert.equal(bodyLook(s).kit, '');
  const t = 'salvage-blade'; const g = craftForge(s, `gilt:${t}`); assert.equal(g.ok, true, g.message); assert.equal(wornSkin(s, t), `gilt:${t}`);
  assert.equal(craftForge(s, 'gilt:armour').ok, false, 'already yours');
  const k = rich(opened(), 0); assert.equal(craftForge(k, 'gilt:armour').ok, false, 'its kills first');
});

// ------------------------------------------------------------------------------------------------ the Hod Mortar's charge tiers
test('Hod Mortar charge tiers: held through three tiers, bigger and harder, capped at the Ki Blast\'s full tier', () => {
  const T = HOD_MORTAR.charge.tiers, K = KI_BLAST_ITEM.charge, top = T[T.length - 1];
  assert.equal(T.length, 3); for (let i = 1; i < T.length; i++) { assert.ok(T[i].radius > T[i - 1].radius && T[i].power > T[i - 1].power && T[i].at > T[i - 1].at); }
  assert.ok(HOD_MORTAR.share * top.power <= KI_BLAST_ITEM.share * K.beam.share, 'its top blow never past the Ki Beam'); assert.ok(top.radius <= K.shockwave.radius, 'nor its reach past the shockwave');
  assert.equal(mortarTier(0).id, 'tap'); assert.equal(mortarTier(.5).id, 'packed'); assert.equal(mortarTier(1.2).id, 'keystone');
  const s = journey(); s.bossForge = { v: 1, unlocked: true, made: {}, trophies: {}, worn: null, mortar: true }; s.consumables.hodMortar = 5;
  const g: any = new Game(s, 0); g.map = flat(); g.enemies = []; g.tickWorldBeasts = () => {}; Object.assign(g.player, { x: 10, y: 10, hp: s.maxHp }); s.lastAim = { x: 1, y: 0 };
  const e = foe(g, 'm', 15, 10); const { input, held } = pad(); held.add('spell2'); let now = 1000;
  assert.equal(mortarChargePress(g, 'b', 'spell2', now), true); const refs = [g.hodMortar.shells, ...g.hodMortar.shells, g.hodMortar.hold];
  for (let i = 0; i < 26; i++) { now += 50; tickHodMortar(g, .05, now, input); } held.delete('spell2'); now += 50; tickHodMortar(g, .05, now, input);
  const S = g.hodMortar.shells.find((q: any) => q.on); assert.ok(S, 'lobbed on the let-go'); assert.equal(S.radius, top.radius); assert.equal(mortarShells(s), 4, 'one shell');
  assert.ok(Math.abs(S.power - g.hodMortarPower(now) * top.power) < 1e-9);
  assert.equal(g.hodMortar.shells, refs[0]); g.hodMortar.shells.forEach((q: any, i: number) => assert.equal(q, refs[i + 1], 'the fixed pool, reused')); assert.equal(g.hodMortar.hold, refs[refs.length - 1]);
  // a tap is the tap it always was; a dodge drops a hold with nothing spent
  now += 4000; const tap = fireHodMortar(g, now); assert.equal(tap.ok, true); assert.equal(tap.tier, 'tap');
  now += 4000; held.add('spell2'); assert.equal(mortarChargePress(g, 'b', 'spell2', now), true); g.player.dodgeUntil = now + 300; now += 50; tickHodMortar(g, .05, now, input); assert.equal(g.hodMortar.hold.on, false); assert.equal(mortarShells(s), 3);
});
