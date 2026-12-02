// The Storm Winder (Tim, 2026-11-30): a Might + Focus tool. A tap opens a short-lived portal under a foe (the lock, else the
// nearest not already under one) that bursts and closes; up to six at once (each Echo glyph opens one more a tap). A hold teleports the Wayfarer to her target by
// every blink's rules and leaves a lasting portal there; her arrival bursts; it waits a cooldown. Awakened, each teleport through
// a portal grants Mystical Armor (+25% attack damage for 5 s). Rare finds at every Infinite tier. storm-winder.ts STORM_WINDER.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STORM_WINDER, STORM_WINDER_FIND, isStormWinder, stormWinderItem, portalsLive, winderLabel, mysticArmorBonus, mysticArmorLeft, tapTarget, holdTarget, chooseStormWinderFinds, ensureStormWinder,
  layStormWinderFinds, openStormCairn, stormWinderScent, setShieldSigil, drawStormWinder, drawStormWinderStd, drawStormCairn, drawPortalBody, winderTeleport, shieldOut, throwsLive, thrownShieldAt, drawShieldBody } from '../src/storm-winder.ts';
import { tierFindCandidate } from '../src/sky-hammer.ts';
import { generateItem, FOUND_LOOT, foundLoot, rangedWeapon, toolKey, toolScaling, isValidItem, scaledGearNames, SCALING_BLENDS } from '../src/items.ts';
import { MAGIC_DAMAGE_SOURCES } from '../src/weapon-arts.ts';
import { simpleToolAppearanceKind, importedEmitterAppearance } from '../src/action-motion.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, scaledBonus, actionReadiness, statRank } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { heroGearParts } from '../src/close-view-models.ts';
import { CLOSE_VIEW_HELD_GEAR } from '../src/close-view-player-presentation.ts';
import { closeViewHeldToolKind, HELD_TOOL_TRIANGLES, HERO_STORM_SHIELD, writeCloseViewHeldTool } from '../src/close-view-sweep-gear.ts';
import { drawRangedEffects } from '../src/combat-visuals.ts';

const DT = .02, W = STORM_WINDER, AWAKE = { resonance: 'wildfire', version: 1 };
function arena({ lvl = 15, awake = false, foes = [[3, 0]] as number[][], walls = [] as number[][] } = {}) {
  const s: any = freshSave(); s.seed = 'STORM-WINDER'; s.level = lvl; s.stats = { Might: 8, Finesse: 1, Focus: 8, Vigor: 1, Resolve: 1 };
  s.equipment.secondary = { ...stormWinderItem(s, 0), ...(awake ? { awakened: { ...AWAKE } } : {}) }; s.activeWeaponSlot = 'secondary';
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  for (const [x, y] of walls) Object.assign(g.map.tiles[y * 32 + x], { blocked: true, kind: 'wall' });
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any, held = false) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'tool' && held }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const tap = (g: any, clock: any, dir = { x: 1, y: 0 }) => g.fireSecondary(clock.t, dir);
function hold(g: any, clock: any) { g.fireSecondary(clock.t, { x: 1, y: 0 }, 'tool'); for (let i = 0; i < Math.ceil(W.hold.hold / DT) + 2; i++) frame(g, clock, true); frame(g, clock, false); }
const lost = (e: any) => 1e7 - e.hp;
function spy(g: any) { const log: any[] = []; const own = g.winderBlow.bind(g); g.winderBlow = (e: any, amount: number, now: number, stun: number, x: number, y: number, knock: number, full: boolean, physical: boolean) => { log.push({ id: e.id, amount, full, physical, knock }); return own(e, amount, now, stun, x, y, knock, full, physical); }; return log; }
const centre = (g: any) => ({ x: g.player.x + .5, y: g.player.y + .45 });

test('the tool: Might + Focus through the shared blend; one data table; found, never rolled or forged', () => {
  const s: any = freshSave(), w = stormWinderItem(s, 2);
  assert.equal(toolKey(w), 'storm-winder'); assert.equal(toolScaling(w), 'might+magic'); assert.ok(SCALING_BLENDS['might+magic']);
  assert.ok(isStormWinder(w) && isValidItem(w)); assert.equal(rangedWeapon({ id: 'x', name: W.name, slot: 'secondary' }), rangedWeapon(w), 'known by name too');
  assert.equal(rangedWeapon(w).damageType, 'magic'); assert.equal(rangedWeapon(w).damage, W.damage); assert.equal(MAGIC_DAMAGE_SOURCES['secondary-storm-winder'], 'spell-damage');
  assert.ok(scaledGearNames('might').includes(W.name) && scaledGearNames('magic').includes(W.name));
  const q: any = freshSave(); q.stats = { Might: 9, Finesse: 1, Focus: 9, Vigor: 1, Resolve: 1 }; q.equipment.secondary = w;
  assert.equal(scaledBonus(q, 'might+magic', 'melee') - scaledBonus(q, 'might', 'melee'), (9 - 1) * 2, 'Focus points count too, at the channel\'s strength');
  q.stats.Focus = 1; assert.equal(scaledBonus(q, 'might+magic', 'melee'), scaledBonus(q, 'might', 'melee'), 'a build in Might alone reads its Might');
  assert.ok([W, W.tap, W.hold, W.arrive, W.portal, W.armor, STORM_WINDER_FIND].every(Object.isFrozen));
  assert.ok(PROGRESSION_ROWS.some((r: any) => r.id === 'gear:storm-winder') && PROGRESSION_ROWS.some((r: any) => r.id === 'awakened:mystical-armor'));
  assert.equal(simpleToolAppearanceKind(rangedWeapon(w)), 'storm-winder'); assert.equal(importedEmitterAppearance({ profile: 'emitter', toolKind: null, toolAppearance: { v: 1, kind: 'storm-winder' } }, rangedWeapon(w), true), 'storm-winder');
  assert.match(readFileSync('src/storm-winder.ts', 'utf8'), /export const STORM_WINDER = Object\.freeze/); assert.equal(statRank(q, 'Might'), 9);
});

test('tap: a portal snaps open under the nearest foe, bursts (magic) and closes; repeated taps open under different foes; the lock first', () => {
  const { g, clock } = arena({ foes: [[2, 0], [3, 2], [4, -2], [5, 1]] }), log = spy(g);
  assert.equal(tap(g, clock), true); const p0 = g.stormWinder.portals.find((q: any) => q.on); assert.equal(p0.foe.id, 'foe-0', 'the nearest');
  assert.ok(Math.hypot(p0.x - (g.enemies[0].x + .5), p0.y - (g.enemies[0].y + .45)) < 1e-6, 'under it');
  idle(g, clock, Math.ceil(W.tap.burstAt / DT) + 1); assert.ok(log.some((q) => q.id === 'foe-0' && q.full && !q.physical), 'it bursts for magic damage');
  idle(g, clock, Math.ceil(W.tap.life / DT)); assert.equal(portalsLive(g, 'tap'), 0, 'then it closes');
  const seen: string[] = []; for (let i = 0; i < 3; i++) { idle(g, clock, Math.ceil(W.tap.cooldown / DT) + 1); assert.equal(tap(g, clock), true); seen.push(g.stormWinder.portals.filter((q: any) => q.on).at(-1) && [...g.stormWinder.portals].filter((q: any) => q.on).sort((a: any, b: any) => b.seq - a.seq)[0].foe.id); }
  assert.equal(new Set(seen).size, 3, `different foes (${seen})`);
  const { g: g2, clock: c2 } = arena({ foes: [[2, 0], [6, 0]] }); g2.lockTarget('foe-1'); tap(g2, c2); assert.equal(tapTarget(g2), g2.enemies[1]); assert.equal(g2.stormWinder.portals.find((q: any) => q.on).foe.id, 'foe-1', 'the lock');
  const { g: g3, clock: c3 } = arena({ foes: [] }); assert.equal(tap(g3, c3), true, 'no foe: a portal on the ground ahead'); const e = g3.stormWinder.portals.find((q: any) => q.on); assert.ok(Math.abs(e.x - (centre(g3).x + W.tap.empty)) < 1e-6 && e.foe === null);
  assert.equal(tap(g3, c3), false, 'the tool\'s cadence');
});

test('tap: at most six portals at once, the oldest closing for a seventh; the pool never grows', () => {
  const { g, clock } = arena({ foes: [[2, 0], [3, 2], [4, -2], [5, 1], [6, 0], [2, 3]] }); const n = g.stormWinder?.portals?.length;
  for (let i = 0; i < 8; i++) { g.toolReadyAt = 0; tap(g, clock); frame(g, clock); assert.ok(portalsLive(g, 'tap') <= W.tap.cap, `tap ${i}`); }
  assert.equal(portalsLive(g, 'tap'), W.tap.cap); assert.equal(g.stormWinder.portals.length, W.pools.portals); void n;
  assert.match(winderLabel(g, clock.t) || '', /^6\/6$/, 'the HUD count'); assert.equal(actionReadiness(g, clock.t).tool.rounds, '6/6');
});

test('hold: she teleports beside her target on the side she came from, untouchable a moment; her arrival bursts; a lasting portal is left; then the cooldown', () => {
  const { g, clock } = arena({ foes: [[5, 0], [5, 1]] }), log = spy(g);
  const e = g.enemies[0], ex = e.x + .5, ey = e.y + .45; hold(g, clock); const c = centre(g), d = Math.hypot(c.x - ex, c.y - ey); // from where the foe stood (her arrival knocks it)
  assert.ok(d <= Math.max(.28, e.bodyRadius) + W.hold.stop + .05, `beside it (${d.toFixed(2)})`); assert.ok(c.x < ex, 'on the near side');
  assert.ok(g.player.invulnerableUntil >= clock.t - 200, 'untouchable as she arrives');
  assert.ok(log.some((q) => q.physical && q.id === 'foe-0'), 'her arrival bursts (physical)');
  assert.equal(portalsLive(g, 'lasting'), 1); const P = g.stormWinder.portals.find((q: any) => q.kind === 'lasting' && q.on); assert.ok(Math.hypot(P.x - ex, P.y - ey) < .01, 'under the foe');
  const before = lost(e); idle(g, clock, Math.ceil(2 / DT)); assert.ok(lost(e) > before, 'the lasting portal wounds it over time'); assert.ok(log.filter((q) => !q.full).length >= 3, 'ticks');
  idle(g, clock, Math.ceil((W.portal.life) / DT)); assert.equal(portalsLive(g, 'lasting'), 0, 'it lasts a few seconds');
  const x = g.player.x; g.player.x -= 3; hold(g, clock); assert.ok(Math.abs(g.player.x - (x - 3)) < 1e-6, 'the cooldown: no second teleport'); assert.match(g.message, /winding/);
  assert.match(winderLabel(g, clock.t) || '', /^⟲\d+s$/);
  clock.t += W.hold.cooldown * 1000; hold(g, clock); assert.ok(Math.abs(g.player.x - (x - 3)) > .5, 'ready again after the cooldown');
});

test('hold: a targeted strike, never a free dash: no foe, nothing happens and nothing is spent; the lock first; a tap is still the portal', () => {
  const { g, clock } = arena({ foes: [] }); hold(g, clock); assert.deepEqual([g.player.x, g.player.y], [10, 10]); assert.equal(g.stormWinder.cdUntil, 0, 'no cooldown spent'); assert.match(g.message, /No foe/);
  const { g: g2, clock: c2 } = arena({ foes: [[3, 0], [-6, 0]] }); g2.lockTarget('foe-1'); assert.equal(holdTarget(g2), g2.enemies[1]); hold(g2, c2); assert.ok(g2.player.x < 6, 'to the lock');
  const { g: g3, clock: c3 } = arena({ foes: [[12, 0]] }); hold(g3, c3); assert.deepEqual([g3.player.x, g3.player.y], [10, 10], 'out of reach: nothing');
  const { g: g4, clock: c4 } = arena({ foes: [[3, 0]] }); g4.fireSecondary(c4.t, { x: 1, y: 0 }, 'tool'); frame(g4, c4, true); frame(g4, c4, false); assert.equal(portalsLive(g4, 'tap'), 1, 'let go early: the tap'); assert.deepEqual([g4.player.x, g4.player.y], [10, 10]);
  assert.equal(g4.stormWinder.cdUntil, 0, 'a tap spends no teleport');
});

test('hold safety: walls turn it, it never lands in a wall, a hazard or on a ledge; blocked in the robot, on a mount, swimming or stunned', () => {
  // a wall between: the path is not clear (blinkPathClear)
  { const walls: number[][] = []; for (let y = 5; y < 16; y++) walls.push([12, y]); const { g, clock } = arena({ foes: [[5, 0]], walls }); hold(g, clock); assert.deepEqual([g.player.x, g.player.y], [10, 10], 'a wall turns it'); assert.equal(g.stormWinder.cdUntil, 0, 'nothing spent'); }
  // the near side is lava: she lands on standable ground round the foe, never in it
  { const { g, clock } = arena({ foes: [[5, 0]] }); for (let y = 7; y < 14; y++) for (let x = 13; x < 16; x++) Object.assign(g.map.tiles[y * 32 + x], { kind: 'lava' }); hold(g, clock);
    const c = centre(g), t = g.map.tiles[Math.floor(c.y) * 32 + Math.floor(c.x)]; assert.notEqual(t.kind, 'lava', 'never in lava'); assert.notDeepEqual([g.player.x, g.player.y], [10, 10], 'landed beside it'); }
  // a ledge up: never up a ledge
  { const { g, clock } = arena({ foes: [[5, 0]] }); for (const t of g.map.tiles) if (t.x >= 13) t.elev = 3; g.map.landscape = true; hold(g, clock); const c = centre(g); assert.ok(c.x < 13 || [g.player.x, g.player.y].join() === '10,10', 'no blink up onto the ledge'); }
  for (const [why, set] of [['robot', (g: any) => { g.save.mech = { built: true, active: true, mode: 'robot', fuel: 100, plate: 50 }; }], ['mount', (g: any) => { g.mountRide = () => ({ id: 'm' }); }], ['swimming', (g: any) => { g.swimming = true; }], ['stunned', (g: any, c: any) => { g.player.stunnedUntil = c.t + 5000; }]] as [string, any][]) {
    const { g, clock } = arena({ foes: [[4, 0]] }); set(g, clock); assert.equal(g.winderBlinkBlocked(clock.t), true, why); const r = winderTeleport(g, clock.t); assert.equal(r.ok, false, why); assert.deepEqual([g.player.x, g.player.y], [10, 10]);
  }
  // a foe that holds its ground is never knocked by her arrival; an ordinary one is
  { const { g, clock } = arena({ foes: [[4, 0], [4, .9]] }); g.enemies[0].boss = true; const b0 = [g.enemies[0].x, g.enemies[0].y], o0 = [g.enemies[1].x, g.enemies[1].y]; hold(g, clock);
    assert.ok(Math.hypot(g.enemies[0].x - b0[0], g.enemies[0].y - b0[1]) < .02, 'the boss holds'); assert.ok(Math.hypot(g.enemies[1].x - o0[0], g.enemies[1].y - o0[1]) > .05, 'the other is knocked'); }
});

test('Mystical Armor: awakened, a teleport through a portal grants +25% attack damage for 5 s, refreshed on each pass; shown on her and the HUD', () => {
  assert.equal(W.armor.damage, .25); assert.equal(W.armor.life, 5);
  const { g, clock } = arena({ awake: true, foes: [[5, 0]] });
  assert.equal(mysticArmorBonus(g.save), null); hold(g, clock); assert.deepEqual(mysticArmorBonus(g.save), { attackDamage: .25 }); assert.ok(mysticArmorLeft(g) > 4.5);
  // it adds to every attack's damage (armour attack damage): a hammer-free check through a plain swing's base
  const s2: any = freshSave(); assert.equal(mysticArmorBonus(s2), null);
  idle(g, clock, Math.ceil(3 / DT)); const left = mysticArmorLeft(g); clock.t += W.hold.cooldown * 1000; g.player.x = 9; hold(g, clock); assert.ok(mysticArmorLeft(g) > left + 1, 'refreshed');
  const r = recorder(); drawStormWinder(r.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1); const withArmor = r.calls.arc; g.stormWinder.armor = 0; const r2 = recorder(); drawStormWinder(r2.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1); assert.ok(withArmor > r2.calls.arc, 'drawn on her');
  g.stormWinder.armor = 3; assert.match(readFileSync('src/main.ts', 'utf8'), /MYSTICAL ARMOR/);
  idle(g, clock, Math.ceil(3.2 / DT)); assert.equal(mysticArmorLeft(g), 0); assert.equal(mysticArmorBonus(g.save), null, 'it wears off');
  const { g: g3, clock: c3 } = arena({ awake: false, foes: [[5, 0]] }); hold(g3, c3); assert.equal(mysticArmorBonus(g3.save), null, 'not awakened: none');
  // its +25% reaches a blow: the Wayfarer's hit with and without it
  const { g: g4, clock: c4 } = arena({ awake: true, foes: [[5, 0]] }); const base = g4.winderPower(true); hold(g4, c4); assert.ok(Math.abs(g4.winderPower(true) / base - 1.25) < 1e-6, 'attack damage +25%');
});

test('the finds: one at every Infinite tier on new ground, laid last, taken once; versioned', () => {
  assert.equal(STORM_WINDER_FIND.key, 'storm-winder-find:v1');
  const s: any = freshSave(); s.seed = 'CAIRN-1'; ensureStormWinder(s); const rec = chooseStormWinderFinds(s, 39); assert.equal(rec.finds.length, 40); assert.deepEqual(rec.finds.map((f: any) => f.t), [...Array(40).keys()]);
  const old: any = freshSave(); old.seed = 'CAIRN-1'; const c0 = tierFindCandidate(STORM_WINDER_FIND, 'CAIRN-1', 0, 0); old.explored[`${c0.rx},${c0.ry}`] = true; ensureStormWinder(old); const f0 = chooseStormWinderFinds(old, 0).finds[0]; assert.ok(f0.i > 0 && !old.explored[`${f0.rx},${f0.ry}`]);
  for (const tier of [0, 7, 20, 39]) {
    const q: any = freshSave(); q.seed = `CAIRN-T${tier}`; const g: any = new Game(q, 0); const R = chooseStormWinderFinds(q, tier);
    let laid: any = null; for (let k = 0; k < 6 && !laid; k++) { const F = R.finds.find((x: any) => x.t === tier); g.rx = F.rx; g.ry = F.ry; g.loadArea('overworld'); layStormWinderFinds(g.map, q, tier, g.rx, g.ry, true); laid = g.map.objects.find((o: any) => o.kind === 'stormCairn' && o.tier === tier); }
    assert.ok(laid, `tier ${tier}: laid`); g.player.x = laid.x; g.player.y = laid.y + .6; const r = g.interact('open', laid.id); assert.ok(r.ok && r.first, r.message); assert.ok(isStormWinder(q.inventory.at(-1)));
    assert.equal(openStormCairn(q, laid, () => true).first, false, 'once');
  }
  const z: any = freshSave(); z.seed = 'CAIRN-1'; ensureStormWinder(z); const zf = chooseStormWinderFinds(z, 0).finds[0]; assert.match(stormWinderScent(z, zf.rx, zf.ry + 1) || '', /north/);
  assert.equal(/stormWinder|storm-winder/i.test(readFileSync('src/world-routes.ts', 'utf8')), false, 'never a tier milestone');
});

test('save and exact resume: additive at schema 14; the cooldown, Mystical Armor and a lasting portal in its area come back', () => {
  const f: any = freshSave(); assert.deepEqual(f.stormWinder, { v: 1, unlocked: false, finds: [] });
  const old: any = freshSave(); delete old.stormWinder; old.extra = 1; const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.deepEqual(m.stormWinder.finds, []); assert.equal(m.extra, 1);
  const { g, clock } = arena({ awake: true, foes: [[5, 0]] }); hold(g, clock); idle(g, clock, 10);
  const cd = g.stormWinder.cdUntil - clock.t, armor = mysticArmorLeft(g), P = g.stormWinder.portals.find((q: any) => q.on && q.kind === 'lasting');
  g.setPaused(true, clock.t); const back: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(clock.t + 10))), clock.t + 1000);
  assert.ok(Math.abs((back.stormWinder.cdUntil - (clock.t + 1000)) - cd) < 30, 'the cooldown'); assert.ok(Math.abs(mysticArmorLeft(back) - armor) < .05, 'the armour'); assert.deepEqual(mysticArmorBonus(back.save), { attackDamage: .25 });
  const Q = back.stormWinder.portals.find((q: any) => q.on && q.kind === 'lasting'); assert.ok(Q && Math.abs(Q.x - P.x) < 1e-6 && Math.abs(Q.age - P.age) < .05, 'the lasting portal'); assert.equal(portalsLive(back, 'tap'), 0);
});

// A canvas stand-in that counts arcs and catches NaN.
function recorder() {
  const calls = { arc: 0, nan: 0 }, noop = () => {}, grad = { addColorStop: noop };
  const check = (args: any[]) => { for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) calls.nan++; };
  return { calls, ctx: new Proxy({ canvas: { width: 800, height: 600 }, globalAlpha: 1 } as any, { get(t, k) { if (k in t) return t[k]; if (k === 'arc' || k === 'ellipse') return (...a: any[]) => { calls.arc++; check(a); }; if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad; return (...a: any[]) => check(a); }, set(t, k, v) { if (typeof v === 'number' && !Number.isFinite(v)) calls.nan++; t[k] = v; return true; } }) };
}
test('bounded and drawn: taps and holds with every wait wiped for 60 s; fixed pools, no NaN; both views draw; Close View model within budget', () => {
  const { g, clock } = arena({ awake: true, foes: [[3, 0], [-3, 2], [4, -3], [0, 4]] }); tap(g, clock); const n = g.stormWinder.portals.length, f = g.stormWinder.flashes.length;
  for (let i = 0; i < 3000; i++) { g.toolReadyAt = 0; g.stormWinder.cdUntil = 0; if (i % 7 === 0) tap(g, clock); if (i % 50 === 0) g.fireSecondary(clock.t, { x: 1, y: 0 }, 'tool'); frame(g, clock, i % 50 < 25);
    assert.ok([g.player.x, g.player.y].every(Number.isFinite)); for (const q of g.stormWinder.portals) if (q.on) assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y)); for (const e of g.enemies) e.hp = 1e7; }
  assert.equal(g.stormWinder.portals.length, n); assert.equal(g.stormWinder.flashes.length, f); assert.ok(portalsLive(g) <= W.pools.portals);
  const r = recorder(); drawRangedEffects(r.ctx, g, 800, 600, null); assert.equal(r.calls.nan, 0); const c = recorder(); drawRangedEffects(c.ctx, g, 800, 600, new Set()); assert.equal(c.calls.nan, 0, 'Close View floor');
  const q = recorder(); for (const facing of ['left', 'right', 'up', 'down']) drawStormWinderStd(q.ctx, 100, 100, 40, facing, 1); drawStormCairn(q.ctx, { x: 2, y: 3, state: 'closed' }, 40, 900); drawStormCairn(q.ctx, { x: 2, y: 3, state: 'opened' }, 40, 900); drawPortalBody(q.ctx, 10, 10, 20, .5, 1, true, true); assert.equal(q.calls.nan, 0);
  g.presentation = { reduceMotion: true, safeMode: true }; const z = recorder(); drawStormWinder(z.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 7); assert.equal(z.calls.nan, 0);
  let tris = 0; for (const p of heroGearParts('storm-winder')) tris += p.mesh.length / 27; assert.ok(tris > 20 && tris <= 96, `the held cage within budget (${tris})`); assert.equal(CLOSE_VIEW_HELD_GEAR['storm-winder'].hand, 'right');
  assert.match(readFileSync('src/renderer.ts', 'utf8'), /drawStormWinderStd\(/); assert.match(readFileSync('src/combat-visuals.ts', 'utf8'), /drawStormWinder\(/);
});

test('loot: the Storm Winder never drops before its find; afterwards it drops as an ordinary tool; earlier drops unchanged; the unlock is saved', () => {
  const F = FOUND_LOOT['storm-winder']; assert.equal(F.slot, 'secondary'); assert.equal(F.share, .1); assert.equal(F.stream, 'storm-winder-loot:v1');
  const J = (v: unknown) => JSON.stringify(v);
  const before = Array.from({ length: 400 }, (_, i) => generateItem(`LOOT-W:foe:${i}`, 30, { orreryLoot: 1 }));
  assert.ok(!before.some((it) => isStormWinder(it)));
  const after = Array.from({ length: 400 }, (_, i) => generateItem(`LOOT-W:foe:${i}`, 30, { orreryLoot: 1, found: { 'storm-winder': true } }));
  const w = after.filter((it) => isStormWinder(it)); assert.ok(w.length > 0);
  for (let i = 0; i < 400; i++) if (!isStormWinder(after[i])) assert.equal(J(after[i]), J(before[i]), `drop ${i} unchanged`); else assert.equal(before[i].slot, 'secondary');
  for (const it of w) { assert.ok(isValidItem(it)); assert.equal(toolScaling(it), 'might+magic'); assert.equal(rangedWeapon(it).stormWinder, true); }
  const only = Array.from({ length: 400 }, (_, i) => generateItem(`LOOT-W:foe:${i}`, 30, { orreryLoot: 1, found: { 'sky-hammer': true } })); assert.ok(!only.some((it) => isStormWinder(it)), 'each gated on its own unlock');
  const s: any = freshSave(); s.seed = 'CAIRN-L'; assert.equal(foundLoot(s), null); const R = chooseStormWinderFinds(s, 0); Object.assign(R.finds[0], { x: 4, y: 4 });
  assert.ok(openStormCairn(s, { kind: 'stormCairn', tier: 0, id: 'c', state: 'closed', actions: ['open'] }, () => true).first); assert.equal(s.stormWinder.unlocked, true);
  const back: any = deserializeSave(serializeSave(s)); assert.equal(back.stormWinder.unlocked, true, 'saved and resumed'); assert.deepEqual(foundLoot(back), { 'storm-winder': true });
});

test('the shield throw (presentation): a tap hurls the round shield to where the portal opens, it flies home to her arm; a hold throws it to the foe; pooled; the carried shield hides while it is out', () => {
  const T = W.throw; assert.ok(Object.isFrozen(T)); assert.equal(T.out, W.tap.burstAt, 'it strikes as the portal bursts');
  const { g, clock } = arena({ foes: [[3, 0]] }); assert.equal(shieldOut(g), false); tap(g, clock);
  const q = g.stormWinder.throws.find((o: any) => o.on), P = g.stormWinder.portals.find((o: any) => o.on); assert.ok(q && shieldOut(g));
  assert.ok(Math.abs(q.x1 - P.x) < 1e-9 && Math.abs(q.y1 - P.y) < 1e-9, 'thrown to the portal'); const at: any = {}; q.age = T.out; thrownShieldAt(q, 10.5, 10.45, at); assert.ok(Math.abs(at.x - P.x) < 1e-9, 'it strikes there');
  q.age = T.out + T.back; thrownShieldAt(q, 10.5, 10.45, at); assert.ok(Math.abs(at.x - 10.5) < 1e-9, 'and comes back to her'); q.age = 0;
  idle(g, clock, Math.ceil((T.out + T.back) / DT) + 2); assert.equal(shieldOut(g), false, 'back on her arm');
  for (let i = 0; i < 12; i++) { g.toolReadyAt = 0; tap(g, clock); } assert.ok(throwsLive(g) <= W.pools.throws); assert.equal(g.stormWinder.throws.length, W.pools.throws, 'a fixed pool');
  const { g: h, clock: c } = arena({ foes: [[5, 0]] }); const ex = h.enemies[0].x + .5; hold(h, c); const t = h.stormWinder.throws.filter((o: any) => o.on || o.teleport).find((o: any) => o.teleport); assert.ok(t && Math.abs(t.x1 - ex) < .01 && Math.abs(t.x0 - 10.5) < .01, 'the hold: thrown from where she stood to the foe');
  const r = recorder(); drawStormWinderStd(r.ctx, 100, 100, 40, 'right', 1, false, true); assert.equal(r.calls.arc, 0, 'not on her arm while thrown');
  const r2 = recorder(); drawStormWinderStd(r2.ctx, 100, 100, 40, 'right', 1, false, false, 1); drawShieldBody(r2.ctx, 10, 10, 9, .3, 1, 1, 2, true); assert.ok(r2.calls.arc > 3); assert.equal(r2.calls.nan, 0);
  const z = recorder(); g.toolReadyAt = 0; tap(g, clock); frame(g, clock); drawStormWinder(z.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1); drawStormWinder(z.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1, new Set()); assert.equal(z.calls.nan, 0);
  assert.match(readFileSync('src/renderer.ts', 'utf8'), /shieldOut\(g\)/, 'Standard View hides the carried shield while it flies');
});

test('always out: equipped, the shield is carried in both views whatever is in hand (the off arm beside the primary), and leaves it only while thrown', () => {
  const { g, clock } = arena({ foes: [[3, 0]] }); g.save.activeWeaponSlot = 'primary'; g.save.equipment.primary = { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] };
  assert.equal(closeViewHeldToolKind(g.save), 'storm-winder', 'Close View: held in the right hand as the Great Sweep is, the primary in the left');
  assert.ok(HELD_TOOL_TRIANGLES['storm-winder'] > 30 && HELD_TOOL_TRIANGLES['storm-winder'] <= 96, `within the held tool budget (${HELD_TOOL_TRIANGLES['storm-winder']})`);
  const out = new Float32Array(5000 * 10), m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 4, 1, 1]; const end = writeCloseViewHeldTool(out, 0, { offhand: 'storm-winder', offhandSocket: m, alpha: 1 });
  assert.equal(end, HELD_TOOL_TRIANGLES['storm-winder'] * 3 * 10); for (let i = 0; i < end; i++) assert.ok(Number.isFinite(out[i]));
  const r = recorder(); drawStormWinderStd(r.ctx, 100, 100, 40, 'downOff', 1, true); assert.ok(r.calls.arc > 3, 'Standard View: on the off arm');
  const src = readFileSync('src/renderer.ts', 'utf8'); assert.match(src, /!handsFree && isStormWinder\(g\.save\.equipment\?\.secondary\)\) drawStormWinderStd/, 'drawn whatever slot is active');
  assert.match(readFileSync('src/close-view.ts', 'utf8'), /closeViewHeldToolKind\(g\.save\) === 'storm-winder' && shieldOut\(g\) \? ''/, 'Close View: off the arm while thrown');
  assert.match(readFileSync('src/close-view.ts', 'utf8'), /import \{ shieldOut \} from '\.\/storm-winder\.ts'/, 'and it is imported (a missing import aborted every Close View frame)');
  g.save.activeWeaponSlot = 'secondary'; tap(g, clock); assert.equal(shieldOut(g), true); idle(g, clock, 30); assert.equal(shieldOut(g), false);
  assert.equal(heroGearParts('storm-winder'), HERO_STORM_SHIELD);
});

test('the shield\'s boss bears the Watcher\'s sigil in blue in both views; Mystical Armor\'s storm light is the same blue', async () => {
  const { watcherSigil } = await import('../src/landscape-render.ts'); const colours: string[] = [];
  setShieldSigil(null); const a = recorder(); drawShieldBody(a.ctx, 50, 50, 20, 1, 0, 0, 1, true);
  setShieldSigil((c: any, ...rest: any[]) => { colours.push(rest[rest.length - 1]); return watcherSigil(c, ...(rest as [number, number, number, number, number, string])); });
  const b = recorder(); drawShieldBody(b.ctx, 50, 50, 20, 1, 0, 0, 1, true); assert.ok(b.calls.arc > a.calls.arc + 4, 'the sigil drawn'); assert.equal(b.calls.nan, 0);
  assert.equal(colours[0], W.look.sigil); assert.match(W.look.sigil, /^#[56][0-9a-f]c[0-9a-f]ff$/i, 'blue'); assert.equal(W.look.storm, '#5fb8ff');
  setShieldSigil(watcherSigil); assert.match(readFileSync('src/renderer.ts', 'utf8'), /setShieldSigil\(watcherSigil\)/, 'Standard View hands it in');
  const cv = HERO_STORM_SHIELD.filter((p: any) => { const m = p.mesh; return Math.abs(m[6] - 0x5a / 255) < 1e-3 && Math.abs(m[8] - 1) < 1e-3; }); assert.equal(cv.length, 3, 'Close View: the eye, lid and stroke lit blue on the boss');
  assert.ok(HELD_TOOL_TRIANGLES['storm-winder'] <= 96);
});

test('Echo glyphs: each opens one more portal a tap (up to two), under other foes, or the same foe when it stands alone; within the cap; pooled', () => {
  assert.deepEqual({ ...W.echo, shares: [...W.echo.shares] }, { max: 2, shares: [.6, .4] }); assert.equal(W.tap.cap, 6);
  const echoed = (n: number, foes: number[][]) => { const a = arena({ foes }); a.s.equipment.secondary.glyphs = [...Array(n).fill('echo'), null, null, null].slice(0, 3); a.s.equipment.secondary.tier = 'relic'; return a; };
  for (const n of [0, 1, 2, 3]) {
    const { g, clock } = echoed(n, [[2, 0], [3, 2], [4, -2], [5, 1]]); assert.equal(g.winderEchoes(), n); const log = spy(g);
    tap(g, clock); const open = g.stormWinder.portals.filter((q: any) => q.on && q.kind === 'tap'), made = 1 + Math.min(2, n);
    assert.equal(open.length, made, `${n} Echo glyphs: ${made} portals`); assert.equal(new Set(open.map((q: any) => q.foe.id)).size, made, 'each under its own foe');
    if (made > 1) { const base = open[0].power; open.slice(1).forEach((q: any, i: number) => assert.ok(Math.abs(q.power - base * W.echo.shares[i]) < 1e-6, 'at the Echo share')); }
    idle(g, clock, Math.ceil(W.tap.burstAt / DT) + 1); assert.equal(new Set(log.filter((q) => !q.physical).map((q) => q.id)).size, made, 'each bursts');
  }
  { const { g, clock } = echoed(2, [[3, 0]]); tap(g, clock); const open = g.stormWinder.portals.filter((q: any) => q.on && q.kind === 'tap'); assert.equal(open.length, 3); assert.ok(open.every((q: any) => q.foe.id === 'foe-0'), 'alone: all under the same foe'); }
  { const { g, clock } = echoed(2, [[2, 0], [3, 2], [4, -2], [5, 1]]); g.lockTarget('foe-3'); tap(g, clock); const open = g.stormWinder.portals.filter((q: any) => q.on && q.kind === 'tap'); assert.equal(open[0].foe.id, 'foe-3', 'the lock first'); assert.ok(open.slice(1).every((q: any) => q.foe.id !== 'foe-3'), 'the extras under others'); }
  { const { g, clock } = echoed(2, [[2, 0], [3, 2], [4, -2], [5, 1]]); for (let i = 0; i < 10; i++) { g.toolReadyAt = 0; tap(g, clock); frame(g, clock); assert.ok(portalsLive(g, 'tap') <= W.tap.cap); } assert.equal(g.stormWinder.portals.length, W.pools.portals, 'a fixed pool');
    const { g: h, clock: c } = echoed(2, []); tap(h, c); assert.equal(portalsLive(h, 'tap'), 1, 'no foe: the one portal on the ground'); }
});
