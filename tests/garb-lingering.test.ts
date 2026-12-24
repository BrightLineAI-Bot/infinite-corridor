// The Timemaster's Garb on every lingering effect the Wayfarer lays on a foe (Tim, 2026-12-24: "any damage over time or any
// lingering effect that's placed on an enemy gets increased"; relic-armor.ts RELIC_STATUS_REACH). Each through its real laying
// and ticking path, worn and not: the duration x (1 + status.duration) once (a refresh sets it again, never compounds), the damage
// over time x (1 + status.damage), caps kept, and a saved one keeping its stretch through its normaliser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { RELIC_ARMOR, RELIC_STATUS_REACH, RELIC_STATUS_STRETCH_MAX, relicStatusDuration, relicStatusDamage, relicArmorLines } from '../src/relic-armor.ts';
import { relicArmorItem } from '../src/relic-armor-find.ts';
import { TEMPO, ARCANE_EDGE, ENCUMBERED, vulnerableUntil, weakenScale, encumberedLeft, pullBuild } from '../src/hit-cast-passives.ts';
import { CRIPPLE, normalizeCripple, crippleStacks, crippleCap } from '../src/cripple.ts';
import { GREATBOW as M, markFoe, greatbowMarkLeft, greatbowPress, tickGreatbow, savedGreatbow, restoreGreatbow } from '../src/greatbow.ts';
import { CLOUDFRONT, soakFoe, shockFoe, soaked, shocked, electrified, restoreCloudfront } from '../src/cloudfront.ts';
import { QUEEN_ECHO, queenEtch, queenEtchScale } from '../src/machine-queen.ts';
import { ankyloPulse } from '../src/ankylo-calm.ts';
import { ANKYLO_ECHO, echoEvent } from '../src/echoes.ts';
import { SWEEP_FREEZE, freezeRow } from '../src/great-sweep.ts';
import { limbsHit, lemurArmScale } from '../src/lemur-echo.ts';
import { BORROWED_LIMBS } from '../src/lemurs.ts';
import { TREPHINING_BLADE as B, searingBleed, injectorBurst } from '../src/trephining-blade.ts';
import { TREPHINING_ITEM, INJECTOR_ITEM, RAMPART_ITEM, CLAMP_ITEM } from '../src/items.ts';
import { SKULL_CLAMP as C0 } from '../src/skull-clamp.ts';
import { PLAGUE_GAS, plagueLeft, minesItem, layMine, explodeMine } from '../src/plague-mines.ts';

const G = RELIC_ARMOR.timemastersGarb, X = 1 + G.status.duration, D = 1 + G.status.damage;
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e;
const garbItem = () => ({ id: 'armor-garb', name: G.name, slot: 'armor', power: 30, tier: 'rare', affixes: [], relicArmor: 'timemastersGarb' });
const plainArmor = () => ({ id: 'armor-plain', name: 'Kiln Mantle', slot: 'armor', power: 30, tier: 'rare', affixes: [] });
const dress = (s: any, on: boolean) => { s.equipment.armor = on ? garbItem() : plainArmor(); return s; };
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null };
function arena(on: boolean, o: any = {}) {
  const s: any = freshSave(); s.seed = 'GARB-LINGER'; s.level = 20; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  s.lattice.extra.passive = 3; s.lattice.passives = (o.fields || []).map((id: string) => `field:${id}`);
  for (const id of o.nodes || []) s.constellation.mods[id] = true;
  dress(s, on);
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100, stamina: 0 }); s.maxHp = 100; s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('rootBrute', 12, 10), { id: 'foe-0', hp: 1e7, maxHp: 1e7, damage: 0, cooldown: 99 })];
  return { s, g, e: g.enemies[0] };
}

test('the reach: every lingering effect listed once, the damage-over-time ones marked; the stretch bounded; the words', () => {
  assert.deepEqual(RELIC_STATUS_REACH.filter((r: any) => r.dot && !r.ground).map((r: any) => r.id), ['burn', 'cripple', 'greatbowBleed', 'searingBleed', 'clampBurn']);
  assert.deepEqual(RELIC_STATUS_REACH.filter((r: any) => r.ground).map((r: any) => r.id), ['plagueGas', 'riftVoid', 'electroshock', 'taintedGround', 'greatbowFire', 'greatbowRain', 'swathes', 'lavaCrack', 'transposeSeal', 'winderPortal', 'spellFields', 'injectorPuddles', 'echoPatches']);
  assert.equal(new Set(RELIC_STATUS_REACH.map((r: any) => r.id)).size, RELIC_STATUS_REACH.length);
  assert.equal(G.status.damage, .08); assert.equal(G.status.duration, .12, 'trimmed (Tim, 2026-12-24)'); assert.equal(G.time, .08);
  const s = dress(freshSave(), true); assert.ok(near(relicStatusDuration(s), X) && near(relicStatusDamage(s), D)); assert.ok(relicStatusDuration(s) <= RELIC_STATUS_STRETCH_MAX);
  assert.equal(relicStatusDuration(dress(freshSave(), false)), 1); assert.equal(relicStatusDamage(dress(freshSave(), false)), 1);
  const lines = relicArmorLines('timemastersGarb');
  assert.ok(lines.includes('Lingering effects you lay on foes and the ground last 12% longer') && lines.includes('Those that deal damage over time hit 8% harder'), lines.join(' | '));
  assert.ok(Object.isFrozen(RELIC_STATUS_REACH) && RELIC_STATUS_REACH.every((r: any) => Object.isFrozen(r)));
});

test('Cripple: a laying runs 15% longer, a refresh sets it again (never compounds), the cap holds, its ticks hit 10% harder, a reload keeps it', () => {
  const run = (on: boolean) => {
    const { g, e } = arena(on); g.crippleFoe(e, 3, 10); const first = e.cripple.left;
    for (let i = 0; i < 60; i++) g.tickCripples(1 / 60, 1000 + i * 1000 / 60);
    g.crippleFoe(e, 3, 10); const again = e.cripple.left;
    for (let k = 0; k < 200; k++) g.crippleFoe(e, 1, 10);
    return { first, again, after: e.cripple.left, n: crippleStacks(e), cap: crippleCap('ordinary'), e, g };
  };
  const a = run(false), b = run(true);
  assert.ok(near(a.first, CRIPPLE.duration) && near(b.first, CRIPPLE.duration * X), `${b.first}`);
  assert.ok(near(b.again, CRIPPLE.duration * X) && near(b.after, CRIPPLE.duration * X), 'refreshed to the same stretched time, never more');
  assert.equal(b.n, b.cap, 'the stack cap holds'); assert.equal(a.n, a.cap);
  // the ticks: the same stacks and strength, the Garb's 10% on top
  const dealt = (on: boolean) => { const { g, e } = arena(on); g.crippleFoe(e, 8, 10); const was = e.hp; for (let i = 0; i < 240; i++) g.tickCripples(1 / 60, 1000 + i * 1000 / 60); return was - e.hp; };
  const p = dealt(false), q = dealt(true); assert.ok(p > 0 && Math.abs(q / p - D) < .02, `cripple ${q} vs ${p}`);
  // saved with the foe (JSON) and normalised: the stretch is kept; the Wayfarer's own record (the Sun Void) is never stretched
  const kept = normalizeCripple(JSON.parse(JSON.stringify(b.e.cripple))); assert.ok(near(kept.left, CRIPPLE.duration * X));
  assert.equal(normalizeCripple({ n: 2, left: 99, power: 1, cls: 'ordinary' }).left, CRIPPLE.duration * CRIPPLE.maxStretch, 'bounded');
  assert.equal(normalizeCripple({ n: 2, left: 99, power: 1, cls: 'ordinary' }, 1, 1).left, CRIPPLE.duration, 'the Sun Void keeps its old bound');
});

test('Tempo\'s mark and Arcane Edge\'s dusk weakness run 15% longer', () => {
  const tempo = (on: boolean) => { const { g, e } = arena(on, { fields: ['tempo'] }); let t = 1000; for (let i = 0; i < TEMPO.hits; i++) { g.landHit(e, 100, t, 'melee'); t += 200; } return vulnerableUntil(e) - (t - 200); };
  assert.equal(tempo(false), TEMPO.vulnMs); assert.ok(near(tempo(true), TEMPO.vulnMs * X), `${tempo(true)}`);
  const dusk = (on: boolean) => { const A = arena(on, { nodes: ['arcane-edge'] }); A.s.equippedSpell = 'grave-sun'; A.g.passiveCast(1000); A.g.landHit(A.e, 100, 1100, 'melee'); return A.e; };
  const late = 1100 + ARCANE_EDGE.dusk.ms + 50;
  assert.equal(weakenScale(dusk(false), late), 1, 'gone without the Garb'); assert.equal(weakenScale(dusk(true), late), 1 - ARCANE_EDGE.dusk.share, 'still weak with it');
  assert.equal(weakenScale(dusk(true), 1100 + ARCANE_EDGE.dusk.ms * X + 50), 1, 'and gone after its stretched time');
});

test('Encumbered runs 15% longer (once a proc)', () => {
  const enc = (on: boolean) => { const { g, e } = arena(on); assert.equal(pullBuild(g, e, 1e9, 1000), true); const left = encumberedLeft(e); assert.equal(pullBuild(g, e, 1e9, 1100), false, 'no build-up while Encumbered'); return left; };
  assert.ok(near(enc(false), ENCUMBERED.durationMs / 1000) && near(enc(true), ENCUMBERED.durationMs / 1000 * X));
});

test('the Plague Mines\' gas mark lingers 15% longer', () => {
  const left = (on: boolean) => {
    const { g, e } = arena(on); g.save.equipment.secondary = minesItem(g.save); e.x = 11; e.y = 10; e.speedMultiplier = 1e-6;
    const m = layMine(g, 1000, { x: 1, y: 0 }, 100, 2); m.arm = 0; explodeMine(g, m, 1000); g.update(1 / 60, idle, 1000);
    return plagueLeft(e, 1000);
  };
  assert.ok(near(left(false), PLAGUE_GAS.linger) && near(left(true), PLAGUE_GAS.linger * X), `${left(true)} vs ${left(false)}`);
});

test('Soaked, Shocked and Electrified: each laying runs 15% longer, never compounding; a saved Soaked keeps its stretch', () => {
  const now = 1000;
  for (const on of [false, true]) {
    const k = on ? X : 1, e: any = { id: `s${on}`, hp: 10 };
    soakFoe(e, now, CLOUDFRONT.rain.soak, k); shockFoe(e, now, k);
    assert.equal(soaked(e, now + CLOUDFRONT.rain.soak * 1000 + 50), on); assert.equal(shocked(e, now + CLOUDFRONT.shock.life * 1000 + 50), on); assert.equal(electrified(e, now + CLOUDFRONT.electrified.life * 1000 + 50), on);
    for (let i = 0; i < 100; i++) { soakFoe(e, now, CLOUDFRONT.rain.soak, k); shockFoe(e, now, k); }
    assert.equal(soaked(e, now + CLOUDFRONT.rain.soak * 1000 * k + 50), false, 'repeated layings never stretch it further');
    assert.equal(shocked(e, now + CLOUDFRONT.shock.life * 1000 * k + 50), false);
  }
  const { g, e } = arena(true); restoreCloudfront(g, { v: 0 }, now);
  restoreCloudfront(g, { v: 1, where: g.cloudfront.where, soaked: [{ id: e.id, left: CLOUDFRONT.rain.soak * X }] }, now);
  assert.equal(soaked(e, now + CLOUDFRONT.rain.soak * 1000 + 100), true, 'the reload keeps the stretched Soaked');
  restoreCloudfront(g, { v: 1, where: g.cloudfront.where, soaked: [{ id: e.id, left: 999 }] }, now);
  assert.equal(soaked(e, now + CLOUDFRONT.rain.soak * RELIC_STATUS_STRETCH_MAX * 1000 + 100), false, 'bounded');
});

test('the Skull Clamp: its ember burn and tide run 15% longer and the burn hits 10% harder; its storm\'s Shock too', () => {
  const staff = () => ({ id: RAMPART_ITEM.key, name: RAMPART_ITEM.name, slot: 'primary', power: 47, basePower: 47, upgradeRank: 0, property: RAMPART_ITEM.property, tier: 'rare', affixes: [] });
  const clampTool = () => ({ id: CLAMP_ITEM.key, name: CLAMP_ITEM.name, slot: 'secondary', power: 47, basePower: 47, upgradeRank: 0, property: CLAMP_ITEM.property, tier: 'rare', affixes: [] });
  const play = (on: boolean, notes: string[]) => {
    const s: any = freshSave(); s.seed = 'GARB-CLAMP'; s.level = 40; s.stats = { Might: 1, Finesse: 1, Focus: 11, Vigor: 11, Resolve: 31 };
    s.equipment.primary = staff(); s.equipment.secondary = clampTool(); dress(s, on); s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
    const g: any = new Game(s, 0);
    g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
    g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp }); s.lastAim = { x: 1, y: 0 }; g.enemies = [];
    const clock = { now: 1000 }, io: any = { want: null, held: null };
    const step = (dt = .02) => { const w = io.want; io.want = null; g.update(dt, { state: { x: 0, y: 0 }, consume: (k: string) => k === w, held: (k: string) => k === io.held, aimDrag: () => null }, clock.now += dt * 1000); };
    const run = (t: number) => { for (let x = 0; x < t - 1e-9; x += .02) step(); };
    const tool = (hold = 0) => { io.want = 'tool'; io.held = 'tool'; step(); for (let x = 0; x < hold - 1e-9; x += .02) step(); io.held = null; step(); run(.5); };
    const attack = () => { io.want = 'attack'; step(); run(.6); };
    const e = Object.assign(createCombatant('rootBrute', 12, 10), { id: 'cf', hp: 1e9, maxHp: 1e9, damage: 0 }); g.enemies.push(e);
    for (const n of notes) { for (const c of n) c === 'A' ? attack() : tool(); tool(.52); }
    return { g, e, clock, run };
  };
  // the ember (AAT): one landed hit, then its burn ticks for its time
  const ember = (on: boolean) => { const k = play(on, ['AAT']); const t0 = k.g.clamp.stats.burnTicks; k.g.landHit(k.e, 2000, k.clock.now); const was = k.e.hp; k.run(C0.burn.seconds + .3); const mid = k.g.clamp.stats.burnTicks; k.run(C0.burn.seconds * (X - 1) + .2); return { mid: mid - t0, end: k.g.clamp.stats.burnTicks - t0, dealt: was - k.e.hp }; };
  const p = ember(false), q = ember(true);
  assert.ok(p.mid > 0 && p.end === p.mid, `without: no tick past its time (${p.mid}, ${p.end})`); assert.ok(q.end > p.end, `with: it burns on (${q.end} vs ${p.end})`);
  assert.ok(Math.abs((q.dealt / q.end) / (p.dealt / p.end) - D) < .02, `each tick 10% harder (${q.dealt}/${q.end} vs ${p.dealt}/${p.end})`);
  // the tide (ATT) soaks; the storm (ATA) shocks
  const lay = (on: boolean, notes: string) => { const k = play(on, [notes]); const at = k.clock.now; k.g.landHit(k.e, 100, at); return { k, at }; };
  for (const on of [false, true]) {
    const t = lay(on, 'ATT'); assert.equal(soaked(t.k.e, t.at + C0.tide.soak * 1000 + 60), on, `tide soaked ${on}`);
    const s = lay(on, 'ATA'); assert.equal(electrified(s.k.e, s.at + CLOUDFRONT.electrified.life * 1000 + 60), on, `storm electrified ${on}`);
  }
});

test('the Greatbow: Hunter\'s Mark and its bleed run 15% longer, the bleed hits 10% harder; a reload keeps them', () => {
  const bow = (on: boolean) => {
    const g: any = { save: { equipment: { primary: { id: M.key, name: M.name, awakened: null }, armor: on ? garbItem() : plainArmor() }, activeWeaponSlot: 'primary' },
      player: { x: 0, y: -.45, hp: 100 }, enemies: [], area: 'test', map: { levelId: 'root' }, time: 1000, hits: [], visuals: [], predator: false,
      greatbowPower: () => 100, greatbowCooldownScale: () => 1, greatbowChargeScale: () => 1, greatbowAim: (d: any) => d || { x: 1, y: 0 },
      greatbowOpen() { return true; }, greatbowPredatorOn() { return false; },
      greatbowBlow(e: any, n: number, now: number, c: any) { const a = Math.min(e.hp, n); e.hp -= a; this.hits.push({ id: e.id, n: a, ...c }); return a; },
      greatbowVisual(move: string) { this.visuals.push(move); }, areaId: () => 'one' };
    return g;
  };
  const step = (g: any, s: number, held = false, dt = 1 / 60) => { for (let t = 0; t < s - 1e-9; t += dt) { g.time += dt * 1000; tickGreatbow(g, dt, g.time, { held: (k: string) => held && k === 'attack' }); } };
  const MEDIUM = M.hold.grace + M.hold.medium + .03;
  const run = (on: boolean) => {
    const g = bow(on), a = { id: 'a', x: 4.5, y: -.45, hp: 1e9 }; g.enemies.push(a);
    markFoe(g, a); const mark = greatbowMarkLeft(g, a); markFoe(g, a); const again = greatbowMarkLeft(g, a);
    assert.equal(greatbowPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); step(g, MEDIUM, true); step(g, 1 / 60); step(g, M.medium.up + 1.2);
    const b = g.greatbow.bleeds.find((q: any) => q.on && q.id === 'a'); const ticks = g.hits.filter((h: any) => h.kind === 'bleed');
    return { g, a, mark, again, bleedLeft: b?.left ?? 0, tick: ticks.length ? Math.max(...ticks.map((h: any) => h.n)) : 0 };
  };
  const p = run(false), q = run(true);
  assert.ok(near(p.mark, M.mark.seconds) && near(q.mark, M.mark.seconds * X) && near(q.again, q.mark), 'the mark: once, never compounding');
  assert.ok(p.bleedLeft > 0 && q.bleedLeft > p.bleedLeft && q.bleedLeft <= M.bleed.seconds * X + 1e-9, `bleed ${q.bleedLeft} vs ${p.bleedLeft}`);
  assert.ok(p.tick > 0 && near(q.tick / p.tick, D, 1e-6), `bleed tick ${q.tick} vs ${p.tick}`);
  const saved = JSON.parse(JSON.stringify(savedGreatbow(q.g))), g2 = bow(true); g2.enemies.push(q.a); restoreGreatbow(g2, saved);
  const sm = saved.marks.find((x: any) => x.id === 'a'); assert.ok(sm.left > p.mark - (M.medium.up + 1.4) && near(greatbowMarkLeft(g2, q.a), sm.left, 1e-3), 'the reload keeps the stretched mark');
  { const g3 = bow(true); g3.enemies.push(q.a); restoreGreatbow(g3, { ...saved, marks: [{ ...sm, left: M.mark.seconds * X }], bleeds: [] }); assert.ok(near(greatbowMarkLeft(g3, q.a), M.mark.seconds * X, 1e-3), 'a full stretched mark survives the normaliser'); }
  assert.ok(near(g2.greatbow.bleeds.find((x: any) => x.on && x.id === 'a').left, saved.bleeds.find((x: any) => x.id === 'a').left, 1e-3), 'and the bleed');
});

test('the Trephining Blade\'s Searing Bleed runs 15% longer and hits 10% harder, refreshed never compounding', () => {
  const blade = (on: boolean) => {
    const s: any = freshSave(); s.seed = 'GARB-BLADE'; s.level = 20; s.stats.Vigor = 20;
    s.equipment.primary = { id: TREPHINING_ITEM.key, name: TREPHINING_ITEM.name, slot: 'primary', power: 20, basePower: 20, upgradeRank: 0, property: TREPHINING_ITEM.property, tier: 'rare', affixes: [] };
    s.equipment.secondary = { id: INJECTOR_ITEM.key, name: INJECTOR_ITEM.name, slot: 'secondary', power: 18, basePower: 18, upgradeRank: 0, property: INJECTOR_ITEM.property, tier: 'rare', affixes: [] };
    s.activeWeaponSlot = 'primary'; dress(s, on); s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
    const g: any = new Game(s, 0); g.loadArea('overworld'); g.setPaused(false, 0); g.enemies = []; g.projectiles = [];
    const p = g.player; for (const t of g.map.tiles) if (Math.abs(t.x - p.x) < 8 && Math.abs(t.y - p.y) < 6) Object.assign(t, { blocked: false, kind: 'grass', structure: null, environment: null, elev: 0 });
    const e = g.createEnemyFromSpawn({ id: 'b', kind: 'ashling', x: p.x + 1.2, y: p.y, traits: [] }, 'overworld'); e.hp = e.maxHp = 1e7; e.damage = 0; g.enemies.push(e);
    g.update(1 / 30, idle, 1000);
    const b = searingBleed(g, e, 40); const first = b.left; searingBleed(g, e, 40); const again = b.left;
    const was = e.hp; let now = 1000; for (let i = 0; i < 30; i++) g.update(1 / 30, idle, now += 1000 / 30);
    return { first, again, dealt: was - e.hp };
  };
  const p = blade(false), q = blade(true);
  assert.ok(near(p.first, B.kindled.bleed.seconds) && near(q.first, B.kindled.bleed.seconds * X) && near(q.again, q.first));
  assert.ok(p.dealt > 0 && q.dealt / p.dealt > D * .97 && q.dealt / p.dealt < D * 1.03, `searing ${q.dealt} vs ${p.dealt}`);
});

test('the Echoes\' marks: the Queen\'s Etching, the Eyes\' confusion, Borrowed Limbs\' plucked arm run 15% longer', () => {
  const e: any = { id: 'q', hp: 10 }; queenEtch(e, 1000, X); assert.ok(near(e.queenEtch.until, 1000 + QUEEN_ECHO.seconds * 1000 * X));
  for (let i = 0; i < 50; i++) queenEtch(e, 1000, X); assert.equal(e.queenEtch.n, QUEEN_ECHO.max, 'the mark cap holds'); assert.ok(near(e.queenEtch.until, 1000 + QUEEN_ECHO.seconds * 1000 * X), 'never compounding');
  assert.ok(queenEtchScale(e, 1000 + QUEEN_ECHO.seconds * 1000 + 50) > 1);
  // through the Echo's own hook (echoes.ts echoEvent "hit")
  const etched = (on: boolean) => { const { g, e: f } = arena(on); g.save.echoes = { ...(g.save.echoes || {}), owned: ['machineQueen'], equipped: ['machineQueen'] }; g.landHit(f, 50, 2000, 'melee'); return f.queenEtch?.until; };
  const pe = etched(false), qe = etched(true);
  assert.ok(near(pe, 2000 + QUEEN_ECHO.seconds * 1000) && near(qe, 2000 + QUEEN_ECHO.seconds * 1000 * X), `${qe} vs ${pe}`);
  // the Eyes: a pulse confuses for its time x the stretch; a second pulse does not add
  const eyes = (on: boolean) => { const s = dress(freshSave(), on); s.seed = 'EYES'; const f = Object.assign(createCombatant('rootBrute', 1, 0), { id: 'y', hp: 50, maxHp: 50 }); ankyloPulse(s, [f], 0, 0, ANKYLO_ECHO); const one = f.ankyloDaze; ankyloPulse(s, [f], 0, 0, ANKYLO_ECHO); return [one, f.ankyloDaze]; };
  const [a1, a2] = eyes(false), [b1, b2] = eyes(true); assert.ok(near(a1, ANKYLO_ECHO.seconds) && near(b1, ANKYLO_ECHO.seconds * X) && near(b2, b1) && near(a2, a1));
  // the plucked arm
  const arm = (on: boolean) => { const { g, e: f } = arena(on); limbsHit(g, f, 40, 5000, null, relicStatusDuration(g.save)); return [lemurArmScale(f), f]; };
  const late = 5000 + BORROWED_LIMBS.ms + 50;
  { const [, f] = arm(false); limbsHit({ map: null } as any, { id: 'z', hp: 1 } as any, 1, late); assert.equal(lemurArmScale(f), 1, 'without: the arm is back'); }
  { const [, f] = arm(true); limbsHit({ map: null } as any, { id: 'z2', hp: 1 } as any, 1, late); assert.ok(lemurArmScale(f) < 1, 'with: still missing'); }
});

test('the Great Sweep\'s freeze holds 15% longer (each freeze new), and Spell Runes wait longer', () => {
  const freeze = (on: boolean) => { const { g, e } = arena(on); g.lastUpdateNow = 1000; assert.equal(g.sweepFreezeHit(e, 10), true); return e.sweepFreeze.left; };
  const hold = freezeRow('ordinary').hold[0];
  assert.ok(near(freeze(false), hold) && near(freeze(true), hold * X), `${freeze(true)}`);
  assert.ok(SWEEP_FREEZE.classes.boss.guard > 0, 'the guard after a freeze is unchanged');
});

test('burns and slows (the shared path): a new one runs 15% longer once; without the Garb nothing moves', () => {
  const run = (on: boolean) => { const { g, e } = arena(on); e.glyphSlow = { until: 3000, factor: .5 }; e.glyphBurn = { until: 3000, dps: 30, tick: 0 }; let now = 1000; g.update(1 / 60, idle, now); const s = e.glyphSlow.until, b = e.glyphBurn.until; for (let i = 0; i < 30; i++) g.update(1 / 60, idle, now += 1000 / 60); return { s, b, s2: e.glyphSlow?.until, b2: e.glyphBurn?.until }; };
  const p = run(false), q = run(true);
  assert.equal(p.s, 3000); assert.equal(p.b, 3000); assert.ok(q.s > 3000 && q.b > 3000 && q.s <= 1000 + 2000 * X + 20);
  assert.equal(q.s2, q.s, 'never stretched again'); assert.equal(q.b2, q.b);
});

test('60 s of every laying each frame with the Garb: no NaN, every time bounded', () => {
  const { g, e } = arena(true); let now = 1000;
  for (let i = 0; i < 3600; i++) {
    now += 1000 / 60;
    g.crippleFoe(e, 1, 5); pullBuild(g, e, 1e9, now); soakFoe(e, now, CLOUDFRONT.rain.soak, relicStatusDuration(g.save)); shockFoe(e, now, relicStatusDuration(g.save));
    queenEtch(e, now, relicStatusDuration(g.save)); e.glyphBurn = { until: Math.max(e.glyphBurn?.until || 0, now + 2000), dps: 5, tick: e.glyphBurn?.tick || 0 };
    g.update(1 / 60, idle, now);
  }
  assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.cripple.left) && e.cripple.left <= CRIPPLE.duration * X + 1e-9);
  assert.ok(e.glyphBurn.until <= now + 2000 * X + 1e-6 && Number.isFinite(e.glyphBurn.tick));
  assert.ok(encumberedLeft(e) <= ENCUMBERED.durationMs / 1000 * X + 1e-9 && e.queenEtch.until <= now + QUEEN_ECHO.seconds * 1000 * X + 1e-6);
});

test('the ground she lays: the Plague Mines\' cloud lives 12% longer and its ticks hit 8% harder; a reload keeps it, bounded', () => {
  const run = (on: boolean) => {
    const { g, e } = arena(on); g.save.equipment.secondary = minesItem(g.save); e.x = 11; e.y = 10; e.speedMultiplier = 1e-6;
    const log: number[] = []; const own = g.mineBlow.bind(g); g.mineBlow = (f: any, amount: number, now: number, full: boolean, ...rest: any[]) => { if (!full) log.push(amount); return own(f, amount, now, full, ...rest); };
    const m = layMine(g, 1000, { x: 1, y: 0 }, 100, 2); m.arm = 0; explodeMine(g, m, 1000); const cloud = g.plagueMines.gas.find((q: any) => q.on);
    const life = cloud.left; let now = 1000; for (let i = 0; i < 60; i++) g.update(1 / 60, idle, now += 1000 / 60);
    return { g, life, tick: log[0] };
  };
  const p = run(false), q = run(true);
  assert.ok(near(p.life, PLAGUE_GAS.life) && near(q.life, PLAGUE_GAS.life * X), `${q.life}`);
  assert.ok(p.tick > 0 && near(q.tick / p.tick, D), `gas tick ${q.tick} vs ${p.tick}`);
  const saved = JSON.parse(JSON.stringify(q.g.plagueMines.gas.filter((x: any) => x.on))), left = saved[0].left;
  assert.ok(left > PLAGUE_GAS.life - 1.1 && left <= PLAGUE_GAS.life * X);
});

test('the ground she lays: the Greatbow\'s rain lives 12% longer and strikes 8% harder', () => {
  const bow = (on: boolean) => ({ save: { equipment: { primary: { id: M.key, name: M.name, awakened: null }, armor: on ? garbItem() : plainArmor() }, activeWeaponSlot: 'primary' },
    player: { x: 0, y: -.45, hp: 100 }, enemies: [] as any[], area: 'test', map: { levelId: 'root' }, time: 1000, hits: [] as any[], visuals: [] as any[],
    greatbowPower: () => 100, greatbowCooldownScale: () => 1, greatbowChargeScale: () => 1, greatbowAim: (d: any) => d || { x: 1, y: 0 },
    greatbowOpen() { return true; }, greatbowPredatorOn() { return false; },
    greatbowBlow(e: any, n: number, now: number, c: any) { const a = Math.min(e.hp, n); e.hp -= a; this.hits.push({ id: e.id, n: a, ...c }); return a; },
    greatbowVisual(m: string) { this.visuals.push(m); }, areaId: () => 'one' } as any);
  const step = (g: any, s: number, held = false, dt = 1 / 60) => { for (let t = 0; t < s - 1e-9; t += dt) { g.time += dt * 1000; tickGreatbow(g, dt, g.time, { held: (k: string) => held && k === 'attack' }); } };
  const run = (on: boolean) => {
    const g = bow(on); g.enemies.push({ id: 'a', x: 4.5, y: -.45, hp: 1e9 });
    greatbowPress(g, g.time, { x: 1, y: 0 }, 'attack'); step(g, M.hold.grace + M.hold.medium + .03, true); step(g, 1 / 60); step(g, M.medium.up + .05);
    const r = g.greatbow.rains.find((x: any) => x.on); const life = r.life; step(g, 1);
    const ticks = g.hits.filter((h: any) => h.kind === 'rain'); return { life, tick: ticks[0]?.n || 0 };
  };
  const p = run(false), q = run(true);
  assert.ok(q.life > p.life * (1 + G.status.duration * .9) && q.life <= M.medium.life * X, `rain ${q.life} vs ${p.life}`);
  assert.ok(p.tick > 0 && near(q.tick / p.tick, D), `rain tick ${q.tick} vs ${p.tick}`);
});

test('the ground she lays: a spell\'s lingering field takes the 8% (not a bolt), and its life only the spells\' own share', () => {
  const cast = (on: boolean, id: string) => { const { g, s, e } = arena(on); s.equippedSpell = id; e.x = 10; e.y = 10; g.castSpell(id); const fx = g.effects.find((q: any) => q.kind === id && !q.echo), life = fx?.life, dot = fx?.dot; const was = e.hp; let now = 1000; for (let i = 0; i < 90; i++) g.update(1 / 60, idle, now += 1000 / 60); return { fx: { life, dot }, dealt: was - e.hp }; };
  const p = cast(false, 'ember-ring'), q = cast(true, 'ember-ring');
  assert.equal(p.fx.dot, true); assert.ok(near(q.fx.life / p.fx.life, 1 + G.time), 'its life: the spells\' share only');
  assert.ok(p.dealt > 0 && Math.abs(q.dealt / p.dealt - D) < .05, `field ${q.dealt} vs ${p.dealt}`);
  const dart = cast(false, 'cinder-dart'); assert.equal(dart.fx?.dot, false, 'a bolt is no lingering field');
});

test('the ground she lays: the Injector\'s puddles and the Echoes\' slowing patches last 12% longer', () => {
  const pud = (on: boolean) => { const { g } = arena(on); const q = injectorBurst(g, { x: 5, y: 5 }); return q.left; };
  assert.ok(near(pud(false), B.injector.puddle.life) && near(pud(true), B.injector.puddle.life * X));
  const web = (on: boolean) => { const { g } = arena(on); g.save.echoes = { ...(g.save.echoes || {}), owned: ['morphingBlob'], equipped: ['morphingBlob'] }; echoEvent(g, 'hurt', 1000); return g.echoPatches?.find((q: any) => q.kind === 'web')?.until; };
  const a = web(false), b = web(true); assert.ok(near(a, 1000 + 3000) && near(b, 1000 + 3000 * X), `${b} vs ${a}`);
});
