// The Ascetic's Headdress (Tim, 2026-11-30; the tuned "T7" numbers): a primary with no basic attack. Worn, every other blow of the
// Wayfarer's deals +5% (flat, never scaled); a Viscera gauge fills from her damage, normalised to her own recent damage rate (30 s
// of steady fighting, 25 s with two Echo glyphs), starting 40% full when a fight begins; Attack with it full fires the Viscera
// Wave (3 s of her damage rate, snapshotted, shared within 4 tiles) and lays Tainted Ground for 10 s (foes +30% taken, 30% slower,
// 20% less dealt; she +25% attack and cast speed and 1% health a second). Awakened, the ground draws foes in (never anchored
// ones) and erupts every 1.5 s. A rare find at every Infinite tier; then loot. Numbers: ascetic-headdress.ts ASCETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ASCETIC, ASCETIC_FIND, ASCETIC_BODY, ASCETIC_LOOK, GROUND_BUFF, isAscetic, asceticItem, asceticGauge, asceticRate, asceticReadiness, gaugeFillSeconds, gaugeGain, waveShare, eruptionShare,
  asceticTakenScale, asceticDealtScale, asceticBuff, groundOn, groundLeft, eruptionsLive, chooseAsceticFinds, layAsceticFinds, openHermitShrine, asceticScent, ensureAsceticHeaddress,
  savedAscetic, restoreAscetic, drawAsceticEffects, drawAsceticGround, drawHermitShrine, drawAsceticMask, tickAscetic } from '../src/ascetic-headdress.ts';
import { generateItem, FOUND_LOOT, foundLoot, weaponKey, scalingOf, SCALING_LABELS, isValidItem, primaryProfile, primaryCarryKind } from '../src/items.ts';
import { artFor, awakenedFor } from '../src/weapon-arts.ts';
import { vulnScale, foeDealtScale } from '../src/hit-cast-passives.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, gearReadout, actionReadiness } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { bodyLook, BODY_PLAIN, grantSkin, wearSkin } from '../src/cosmetics.ts';
import { HERO_BODY_KITS } from '../src/close-view-hero.ts';
import { CLOSE_VIEW_ASCETIC_KIT, CLOSE_VIEW_ASCETIC_KIT_TRIANGLES, CLOSE_VIEW_ASCETIC_KIT_F, CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES } from '../src/close-view-player-forms.ts';
import { HERO_KIT_MAX_TRIANGLES } from '../src/close-view-models.ts';
import { drawWayfarerSprite } from '../src/renderer.ts';
import { drawRangedEffects } from '../src/combat-visuals.ts';

const DT = .02, G = ASCETIC.gauge, Gr = ASCETIC.ground, AW = ASCETIC.awakened, AWAKE = { resonance: 'wildfire', version: 1 };
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
function arena({ primary = 'ascetic' as any, echoes = 0, awake = false, foes = [[1.2, 0]] as number[][], aggro = true, lvl = 30, anchored = true, extra = {} as any, tool = null as any } = {}) {
  const s: any = freshSave(); s.seed = 'ASCETIC'; s.level = lvl; s.stats = { Might: 6, Finesse: 4, Focus: 16, Vigor: 4, Resolve: 2 };
  s.equipment.primary = primary === 'ascetic' ? { ...asceticItem(s, 0), glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, 3), ...(awake ? { awakened: { ...AWAKE } } : {}) } : primary;
  if (tool) s.equipment.secondary = tool;
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro }, anchored ? { unique: true } : {}, extra));
  return { s, g, clock: { t: 1000 } };
}
const input = (held = false) => ({ state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held, reset() {} });
const frame = (g: any, clock: any, held = false) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, input(held), clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any) => g.primaryAttack(clock.t, { x: 1, y: 0 });
// Steady damage at `dps` on foe 0, dealt inside each update (as every blow lands) so the frame's rate sees it.
function bleed(g: any, dps: number) { const own = g.tickCripples.bind(g); g.tickCripples = (...a: any[]) => { const e = g.enemies[0]; if (e && !e.dead) e.hp -= dps * DT; return own(...a); }; }
const lost = (e: any) => 1e7 - e.hp;
const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const fill = (g: any, gauge: number, rate: number) => { restoreAscetic(g, { v: 1, gauge, rate, rateW: 1, calm: 0, fighting: true, waves: 0, zone: null }); };
const SALVAGE = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6, basePower: 6, upgradeRank: 0, property: 'steady' };

test('the item: one frozen table; a primary with no stat scaling; found at every tier, never forged or given; a card that says what it does', () => {
  const s: any = freshSave(), w = asceticItem(s, 4);
  assert.ok([ASCETIC, ASCETIC.profile, G, ASCETIC.wave, Gr, AW, ASCETIC.pools, ASCETIC.look, ASCETIC_FIND, ASCETIC_BODY, ASCETIC_LOOK, GROUND_BUFF].every(Object.isFrozen));
  assert.equal(ASCETIC.bonus, .05); assert.deepEqual([G.fillSecs, G.echoFaster, G.echoMax, G.start], [30, .1, 2, .4]); assert.deepEqual([ASCETIC.wave.secs, ASCETIC.wave.radius], [3, 4]);
  assert.deepEqual([Gr.radius, Gr.secs, Gr.taken, Gr.slow, Gr.foeCut, Gr.speed, Gr.heal], [4, 10, .3, .3, .2, .25, .01]); assert.deepEqual([AW.every, AW.secs, AW.radius], [1.5, .3, 1.2]);
  assert.ok(isAscetic(w) && isValidItem(w) && w.slot === 'primary' && w.id === 'primary-ascetic-headdress-t4'); assert.equal(weaponKey(w), 'ascetic-headdress'); assert.equal(primaryCarryKind(w), 'ascetic', 'nothing in hand');
  assert.ok(primaryProfile(w).none, 'its profile has no attack'); assert.equal(scalingOf(w), 'none'); assert.match(SCALING_LABELS.none, /no stat/);
  assert.equal(FOUND_LOOT['ascetic-headdress'].field, 'asceticHeaddress'); assert.equal(FOUND_LOOT['ascetic-headdress'].share, .1); assert.equal(FOUND_LOOT['ascetic-headdress'].slot, 'primary');
  const row = PROGRESSION_ROWS.find((r: any) => r.id === 'gear:ascetic-headdress'); assert.ok(row); assert.ok(!/forged at/i.test(JSON.stringify(row.v0)) && /never forged/.test(JSON.stringify(row.v0)));
  const card = gearReadout({ ...s, equipment: { ...s.equipment, primary: { ...w, glyphs: ['echo', 'echo', null] } } }, 'primary');
  const by = Object.fromEntries(card.map((r: any) => [r.id, r]));
  assert.equal(by.bonus.text.startsWith('+5%'), true); assert.equal(by.gauge.value, 25, 'two Echo glyphs: 25 s'); assert.ok(by.wave && by.ground && !by.hit && !by.pace, 'no hit, no pace: it has no attack');
  for (const r of card) assert.ok(Number.isFinite(r.value), r.id);
});

test('no basic attack, no weapon art, no Transpose seal: Attack does nothing until the gauge is full', () => {
  const { s, g, clock } = arena(); s.lattice.passives = ['field:transpose', 'field:lava-slash']; idle(g, clock, 2); g.ascetic.gauge = .5;
  const ready = g.player.attackReadyAt || 0;
  for (let i = 0; i < 6; i++) { assert.deepEqual(press(g, clock), []); idle(g, clock, 5); }
  assert.equal(lost(g.enemies[0]), 0, 'no swing ever lands'); assert.equal(g.player.attackReadyAt || 0, ready, 'no cadence started'); assert.ok(!g.player.attackVisual, 'no swing drawn');
  assert.equal(artFor(s), null, 'no art answers to it'); assert.equal(g.weaponArts?.presses ?? 0, 0); assert.equal(awakenedFor({ ...s, equipment: { ...s.equipment, primary: { ...s.equipment.primary, awakened: { ...AWAKE } } } }), null, 'no awakened weapon move');
  for (let i = 0; i < 80; i++) frame(g, clock, true); assert.ok(!g.weaponArts?.hold?.on, 'a hold charges nothing'); assert.equal(lost(g.enemies[0]), 0);
  assert.equal(g.primaryAttack(clock.t, { x: 1, y: 0 }, { echoed: true }).length, 0, 'an Echo copy of a press is nothing');
  const R = actionReadiness(g, clock.t).attack; assert.equal(R.available, false); assert.equal(R.label, '50%', 'the HUD shows the gauge');
});

// The +5%: the same build with the Salvage Blade and with the Headdress, each source alone, the ground never laid.
function measure(primary: any, act: (g: any, clock: any) => void, frames = 150, tool: any = null) {
  const { g, clock } = arena({ primary, foes: [[1.4, 0]], tool, aggro: false }); idle(g, clock, 2); if (g.ascetic) g.ascetic.gauge = 0;
  act(g, clock); for (let i = 0; i < frames; i++) frame(g, clock); return lost(g.enemies[0]);
}
test('worn, every other blow deals +5%: spells, tool shots, Echo copies, summons (never scaled)', () => {
  const cases: [string, (g: any, c: any) => void, any][] = [
    ['spell (Cinder Dart field)', (g) => { g.save.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; g.save.equippedSpell = 'cinder-dart'; assert.ok(g.castSpell('cinder-dart')); }, null],
    ['tool shots (Spark Coil)', (g, c) => { for (let i = 0; i < 4; i++) { g.toolReadyAt = 0; g.player.attackReadyAt = 0; g.fireSecondary(c.t + i, { x: 1, y: 0 }); } }, null],
    ['Echo copies (Spark Coil, two Echo glyphs)', (g, c) => { for (let i = 0; i < 4; i++) { g.toolReadyAt = 0; g.player.attackReadyAt = 0; g.fireSecondary(c.t + i, { x: 1, y: 0 }); } }, { id: 'spark-coil', name: 'Spark Coil', slot: 'secondary', power: 9, basePower: 9, upgradeRank: 0, property: 'focus', glyphs: ['echo', 'echo'] }],
    ['summon (the Corridor Golem)', (g, c) => { assert.ok(g.raiseGolem({ x: g.player.x + .5, y: g.player.y + .45 }, c.t)); }, null],
  ];
  for (const [name, act, tool] of cases) {
    const plain = measure({ ...SALVAGE, power: 0 } /* its power feeds no blow, as the Headdress's does not */, act, 150, tool), worn = measure('ascetic', act, 150, tool);
    assert.ok(plain > 0, `${name}: deals damage`); const r = worn / plain;
    assert.ok(r > 1.035 && r < 1.065, `${name}: ${worn} / ${plain} = ${r.toFixed(4)}`);
  }
  const { g, clock } = arena(); idle(g, clock, 2); assert.ok(near(vulnScale(g.enemies[0], clock.t), 1.05 + ASCETIC.charge.top * asceticGauge(g)), 'the damage-taken multiple every source reads (with the gauge bonus, 2026-12-24)');
  g.save.equipment.primary = SALVAGE; idle(g, clock, 20); assert.equal(vulnScale(g.enemies[0], clock.t), 1, 'taken off: gone within its linger');
});

test('the gauge: normalised to her own damage rate (30 s at any rate; 25 s with two Echo glyphs), 40% when a fight begins', () => {
  assert.equal(gaugeFillSeconds(0), 30); assert.ok(near(gaugeFillSeconds(1), 30 / 1.1)); assert.equal(gaugeFillSeconds(2), 25); assert.equal(gaugeFillSeconds(5), 25, 'two at most');
  assert.ok(near(gaugeGain(100, 1, 100, 30), 1 / 30)); assert.equal(gaugeGain(1e6, .02, 100, 30, 0), G.fillCap * .02 / 30, 'a burst with its allowance spent counts at most fillCap times the rate'); assert.ok(near(gaugeGain(1e6, .02, 100, 30), (G.fillCap * .02 + G.burst) / 30), 'with it: up to `burst` s more (2026-12-24)'); assert.equal(gaugeGain(5, .02, 0, 30), 0, 'no rate yet: nothing');
  const time = (dps: number, echoes = 0) => { const { g, clock } = arena({ echoes }); bleed(g, dps); let n = 0; idle(g, clock, 1); assert.ok(near(asceticGauge(g), G.start, 1e-9), 'the fight begins at 40%'); while (asceticGauge(g) < 1 && n < 3000) { frame(g, clock); n++; } return n * DT; };
  for (const dps of [40, 2000, 250000]) { const t = time(dps); assert.ok(t > 30 * .6 * .97 && t < 30 * .6 * 1.05, `${dps}/s fills the rest in ${t.toFixed(2)} s`); }
  const t2 = time(2000, 2); assert.ok(t2 > 25 * .6 * .97 && t2 < 25 * .6 * 1.05, `two Echo glyphs: ${t2.toFixed(2)} s`);
  // the 40% start: only after a calm of G.calm s with no foe in a fight
  const { g, clock } = arena({ foes: [[G.reach + 4, 0]] }), e = g.enemies[0], away = () => { e.x = 10 + G.reach + 4; }, close = () => { e.x = 11.5; };
  idle(g, clock, 10); assert.equal(asceticGauge(g), 0, 'a foe out of reach is no fight');
  close(); frame(g, clock); assert.equal(asceticGauge(g), G.start, 'a foe with aggro near: the fight begins, 40%');
  g.ascetic.gauge = .1; away(); idle(g, clock, Math.round((G.calm - 1) / DT)); close(); frame(g, clock); assert.equal(asceticGauge(g), .1, 'a lull shorter than the calm: no restart');
  away(); idle(g, clock, Math.round((G.calm + .1) / DT)); close(); frame(g, clock); assert.equal(asceticGauge(g), G.start, 'after the calm: a new fight starts at 40%');
  g.ascetic.gauge = .7; away(); idle(g, clock, Math.round((G.calm + .1) / DT)); close(); frame(g, clock); assert.equal(asceticGauge(g), .7, 'never lowered');
});

test('the Wave: the rate snapshotted as it fires, 3 s of it shared among the foes within 4 tiles; its blows never feed the gauge', () => {
  const { g, clock } = arena({ foes: [[1.2, 0], [2.5, 1.5], [-3, 1], [6, 0]] }); idle(g, clock, 2); fill(g, 1, 4000);
  const snap = asceticRate(g.ascetic); assert.equal(snap, 4000);
  assert.deepEqual(press(g, clock), []); const per = waveShare(4000, 3);
  assert.ok(near(per, 4000), '3 s of 4000 a second, shared by three'); for (const i of [0, 1, 2]) assert.ok(near(lost(g.enemies[i]), per, 1e-9), `foe ${i}`); assert.equal(lost(g.enemies[3]), 0, 'out of reach');
  assert.equal(g.player.attackVisual?.profile, 'hammer'); assert.ok(g.player.attackVisual.asceticWave); assert.ok(groundOn(g)); assert.equal(g.ascetic.zone.snap, 4000); assert.equal(asceticGauge(g), 0);
  const solo = arena(); idle(solo.g, solo.clock, 2); fill(solo.g, 1, 4000); press(solo.g, solo.clock); assert.ok(near(lost(solo.g.enemies[0]), 12000), 'one foe takes all of it');
  // the snapshot holds through the ground, whatever her rate does after
  const before = solo.g.ascetic.zone.snap; bleed(solo.g, 90000); idle(solo.g, solo.clock, 60); assert.equal(solo.g.ascetic.zone.snap, before);
  assert.ok(asceticRate(solo.g.ascetic) < 91000, 'the Wave\'s 12000 was not counted in the rate'); assert.equal(asceticGauge(solo.g), 0, 'and the gauge waits for the ground to end');
  const empty = arena(); idle(empty.g, empty.clock, 2); fill(empty.g, .99, 4000); press(empty.g, empty.clock); assert.equal(lost(empty.g.enemies[0]), 0, 'short of full: nothing');
  // the Attack button, through the update, while the tool's shared cooldown is running (a fast tool sets attackReadyAt every shot)
  const busy = arena(); idle(busy.g, busy.clock, 2); fill(busy.g, 1, 4000); busy.g.player.attackReadyAt = busy.clock.t + 5000; let once = true;
  busy.g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => { if (k === 'attack' && once) { once = false; return true; } return false; }, held: () => false, reset() {} }, busy.clock.t);
  assert.ok(groundOn(busy.g), 'the Wave fires at once: the Headdress has no cadence to wait for'); assert.ok(near(lost(busy.g.enemies[0]), 12000, .02), `${lost(busy.g.enemies[0])}`); // the frame's own rate update comes first
});

test('Tainted Ground: 10 s; foes inside take +30% (with the +5%), move 30% slower and deal 20% less; she is faster and heals inside', () => {
  const { s, g, clock } = arena({ foes: [[1.2, 0], [5.5, 0]], anchored: false }); idle(g, clock, 2); fill(g, 1, 1000); press(g, clock); frame(g, clock);
  const [inside, outside] = g.enemies; assert.ok(near(vulnScale(inside, clock.t), 1.05 * 1.3), 'inside: the ground and the passive'); assert.ok(near(vulnScale(outside, clock.t), 1.05), 'outside: the passive alone');
  assert.ok(near(asceticTakenScale(inside, clock.t), 1.365)); assert.equal(foeDealtScale(inside), .8); assert.equal(foeDealtScale(outside), 1); assert.equal(asceticDealtScale(outside), 1);
  // the slow: a foe's own step inside is cut by 30%
  const step = (e: any, dx: number) => { const own = g.tickCripples.bind(g); g.tickCripples = (...a: any[]) => { e.x += dx; return own(...a); }; };
  const own0 = g.tickCripples; step(inside, .05); idle(g, clock, 5); const x0 = inside.x; idle(g, clock, 10); assert.ok(near((inside.x - x0) / 10, .05 * (1 - Gr.slow), 1e-6), `a step ${(inside.x - x0) / 10}`); g.tickCripples = own0;
  step(outside, .05); idle(g, clock, 5); const o0 = outside.x; idle(g, clock, 10); assert.ok(near((outside.x - o0) / 10, .05, 1e-6), 'outside: not slowed'); g.tickCripples = own0; outside.x = 15.5; inside.x = 11.2;
  // her: armour attack speed and spell cooldown (a quarter faster), and 1% health a second
  const A = asceticBuff(s); assert.ok(A && near(A.attackSpeed, .2) && near(A.spellCooldown, .2), '+25% speed: cooldowns 1/1.25');
  g.player.hp = s.maxHp * .5; const hp0 = g.player.hp; idle(g, clock, 50); assert.ok(near(g.player.hp - hp0, s.maxHp * Gr.heal * 1, .03), `healed ${g.player.hp - hp0}`);
  g.player.x = 16; idle(g, clock, 2); assert.equal(asceticBuff(s), null, 'stepped out: no speed'); const hp1 = g.player.hp; idle(g, clock, 20); assert.equal(g.player.hp, hp1, 'and no heal');
  g.player.x = 10; idle(g, clock, 1);
  // ten seconds, then it ends and the gauge starts again from empty
  const left = groundLeft(g); assert.ok(left > 6 && left < 10, `${left}`); idle(g, clock, Math.ceil(left / DT) - 3); assert.ok(groundOn(g)); idle(g, clock, 5); assert.equal(groundOn(g), false, 'ended at 10 s');
  assert.equal(asceticGauge(g), 0); assert.equal(asceticBuff(s), null); idle(g, clock, 15); assert.equal(foeDealtScale(inside), 1, 'the marks go with it'); assert.ok(near(vulnScale(inside, clock.t), 1.05));
  bleed(g, 1000); idle(g, clock, 50); assert.ok(asceticGauge(g) > 0 && asceticGauge(g) < .3, `filling again from empty (a second, with the burst allowance: ${asceticGauge(g).toFixed(3)})`);
});

test('awakened: the ground draws foes in (never an anchored one) and erupts every 1.5 s at a random foe inside, shared among those within 1.2 tiles', () => {
  const { g, clock } = arena({ awake: true, foes: [[3, 0], [3.3, .4], [-3, 0], [0, 3.5]], anchored: false }); g.enemies[2].unique = true; g.enemies[3].boss = true;
  idle(g, clock, 2); fill(g, 1, 3000); press(g, clock); const after = g.enemies.map((e: any) => [e.x, e.y, lost(e)]); const Z = g.ascetic.zone;
  const dist = (e: any) => Math.hypot(e.x + .5 - Z.x, e.y + .45 - Z.y);
  const d0 = dist(g.enemies[0]); idle(g, clock, 50); assert.ok(dist(g.enemies[0]) < d0 - .3, `drawn in ${d0.toFixed(2)} -> ${dist(g.enemies[0]).toFixed(2)}`);
  for (const [i, why] of [[2, 'an anchored foe is never moved'], [3, 'nor a boss']] as [number, string][]) assert.ok(Math.hypot(g.enemies[i].x - after[i][0], g.enemies[i].y - after[i][1]) < 1e-4, why); // (its own crawl, slowed, aside)
  // eruptions: one every 1.5 s, each .3 s of the snapshot (with the ground's +30%), shared among the foes within 1.2 tiles of it
  const seen: number[] = [], log: any[] = []; const own = g.asceticBlast.bind(g); g.asceticBlast = (e: any, a: number, now: number) => { log.push({ id: e.id, a, now }); return own(e, a, now); };
  for (let i = 0; i < Math.round(8 / DT); i++) { const n = log.length; frame(g, clock); if (log.length > n) seen.push(clock.t); }
  const gaps = seen.slice(1).map((t, i) => t - seen[i]); assert.ok(seen.length >= 5 && seen.length <= 6, `${seen.length} eruptions in 8 s`); for (const d of gaps) assert.ok(Math.abs(d - AW.every * 1000) <= DT * 1000 + 1, `gap ${d}`);
  for (const t of seen) { const at = log.filter((q) => q.now === t - DT * 1000 || q.now === t); const sum = at.reduce((a, q) => a + q.a, 0); assert.ok(near(sum, eruptionShare(3000, 1), 1e-9), `an eruption's whole is ${sum}`); for (const q of at) assert.ok(near(q.a, eruptionShare(3000, at.length), 1e-9)); }
  assert.ok(new Set(log.map((q) => q.id)).size >= 2, 'random foes inside'); assert.ok(eruptionsLive(g) <= ASCETIC.pools.eruptions);
  const plain = arena({ foes: [[3, 0]], anchored: false }); idle(plain.g, plain.clock, 2); fill(plain.g, 1, 3000); press(plain.g, plain.clock); const x0 = plain.g.enemies[0].x; const l0 = lost(plain.g.enemies[0]); idle(plain.g, plain.clock, 150);
  assert.equal(plain.g.enemies[0].x, x0, 'not awakened: no pull'); assert.equal(lost(plain.g.enemies[0]), l0, 'and no eruptions');
});

test('finds: one at every Infinite tier from the shared tiered-find helpers; taken, it joins the loot (share .1) and never before', () => {
  const s: any = freshSave(); s.seed = 'ASCETIC-FINDS'; s.explored = { '0,0': true };
  const rec = chooseAsceticFinds(s, 39); assert.equal(rec.finds.length, 40); assert.deepEqual(rec.finds.map((f: any) => f.t), [...Array(40).keys()]);
  assert.ok(rec.finds.every((f: any) => f.state === 'waiting' && Math.abs(f.rx) + Math.abs(f.ry) >= ASCETIC_FIND.ring.min), 'every tier, on the ring');
  assert.equal(new Set(rec.finds.map((f: any) => `${f.rx},${f.ry}`)).size, 40, 'each tier its own section');
  const again: any = freshSave(); again.seed = 'ASCETIC-FINDS'; again.explored = { '0,0': true }; assert.deepEqual(chooseAsceticFinds(again, 39).finds, rec.finds, 'from the seed');
  const f = rec.finds[39], map: any /* (2026-12-24) the newest tier: older copies still waiting are retired on a load (sky-hammer.ts TIER_KEEP); was rec.finds[3] */ = { width: 32, tiles: TILES(), objects: [], entry: { x: 16, y: 16 } };
  assert.equal(layAsceticFinds(map, s, 39, f.rx, f.ry, false), 0, 'ground seen before: never laid'); assert.equal(layAsceticFinds(map, s, 39, f.rx, f.ry, true), 1); const o = map.objects[0];
  assert.equal(o.kind, 'hermitShrine'); assert.equal(o.tier, 39); assert.ok(asceticScent(s, f.rx + 1, f.ry), 'its scent a section off');
  let stored: any = null; const r = openHermitShrine(s, o, (item: any) => { stored = item; return true; }); assert.ok(r.ok && r.first); assert.ok(isAscetic(stored)); assert.equal(s.asceticHeaddress.unlocked, true);
  assert.equal(openHermitShrine(s, o, () => true).first, false, 'once');
  // loot: never before the find (and every drop byte-identical without it); a tenth of the table's primaries after
  let n = 0, prim = 0, same = true;
  for (let i = 0; i < 4000; i++) { const seed = `ASC-LOOT:${i}`, a = generateItem(seed, 20, null), b = generateItem(seed, 20, { found: {} }), c = generateItem(seed, 20, { found: { 'ascetic-headdress': true } });
    if (JSON.stringify(a) !== JSON.stringify(b)) same = false; if (isAscetic(a)) n = -1e9; if (a.slot === 'primary' && a.name !== c.name) { assert.ok(isAscetic(c)); n++; } if (a.slot === 'primary' && ['Cinder Pike', 'Verge Cleaver'].includes(a.name)) prim++; }
  assert.ok(same, 'no find: the same drops'); assert.ok(n > 0, 'found: it drops'); const share = n / prim; assert.ok(share > .08 && share < .12, `about a tenth of the primaries that stayed table items: ${share.toFixed(3)}`);
  assert.deepEqual(foundLoot(s), { 'ascetic-headdress': true });
  const m = migrateSave(JSON.parse(JSON.stringify({ ...s, asceticHeaddress: { ...s.asceticHeaddress, extra: 7 } }))); assert.equal(m.asceticHeaddress.extra, 7, 'unknown fields kept'); assert.equal(m.asceticHeaddress.unlocked, true);
  const plain: any = freshSave(); assert.deepEqual(plain.asceticHeaddress, { v: 1, unlocked: false, finds: [] }); assert.deepEqual(ensureAsceticHeaddress({ asceticHeaddress: 'junk' }), { v: 1, unlocked: false, finds: [] });
});

test('exact resume mid-ground: the gauge, rate, ground, snapshot and eruption clock come back, and play on identically', () => {
  const mk = () => { const a = arena({ awake: true, foes: [[1.5, 0], [2.6, .8], [-1, 2]], anchored: false }); idle(a.g, a.clock, 2); bleed(a.g, 2500); idle(a.g, a.clock, 100); a.g.ascetic.gauge = 1; press(a.g, a.clock); idle(a.g, a.clock, 137); return a; };
  const A = mk(); const raw = serializeSave(A.g.exportSnapshot(A.clock.t)); const s2: any = deserializeSave(raw);
  const B: any = new Game(s2, A.clock.t); B.map = A.g.map; B.area = A.g.area; B.enemies = A.g.enemies.map((e: any) => ({ ...e })); restoreAscetic(B, s2.session.playerRuntime.ascetic);
  const Ra = savedAscetic(A.g), Rb = savedAscetic(B); assert.deepEqual(Rb, Ra, 'every runtime number back'); assert.ok(Ra.zone && Ra.zone.left > 0 && Ra.zone.left < Gr.secs);
  Object.assign(B.player, { x: A.g.player.x, y: A.g.player.y, hp: A.g.player.hp, invulnerableUntil: 1e15 }); bleed(B, 2500);
  const cb = { t: A.clock.t }; for (let i = 0; i < 300; i++) { frame(A.g, A.clock); frame(B, cb); }
  assert.deepEqual(B.enemies.map((e: any) => Math.round(e.hp)), A.g.enemies.map((e: any) => Math.round(e.hp)), 'the same eruptions on the same foes');
  const a2 = savedAscetic(A.g), b2 = savedAscetic(B); assert.deepEqual({ ...b2, rate: 0, rateW: 0 }, { ...a2, rate: 0, rateW: 0 }, 'the ground, its clocks and the gauge exactly');
  assert.ok(near(b2.rate / b2.rateW, a2.rate / a2.rateW, .01), 'the rate within a frame (the foes\' health is first read on the reload)');
  const other: any = new Game(deserializeSave(raw), 0); other.area = 'overworld'; restoreAscetic(other, s2.session.playerRuntime.ascetic); assert.equal(groundOn(other), false, 'another area: the ground is not laid there');
  assert.equal(restoreAscetic(other, { v: 9, gauge: 1 }).gauge, 0, 'an unknown record is dropped'); restoreAscetic(other, { v: 1, gauge: 7, rate: -5, rateW: NaN }); assert.deepEqual([asceticGauge(other), other.ascetic.rate, other.ascetic.rateW], [1, 0, 0], 'clamped');
});

test('bounded: every spell and the Wave cast each frame for 60 s (cooldowns wiped, the gauge refilled): no NaN, fixed pools', () => {
  const { s, g, clock } = arena({ awake: true, foes: [[1.5, 0], [2, 1], [-1, 2], [3, -1], [0, -3]], anchored: false }); idle(g, clock, 2);
  const spells = ['cinder-dart', 'ember-ring', 'grave-sun', 'shadow-clone', 'gravity-well', 'stillpoint'];
  for (let i = 0; i < 60 / DT; i++) {
    s.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; s.equippedSpell = spells[i % spells.length]; try { g.castSpell(s.equippedSpell); } catch { /* a spell the save lacks */ }
    if (!groundOn(g)) g.ascetic.gauge = 1; press(g, clock); frame(g, clock);
    for (const e of g.enemies) if (e.hp < 1e5) { e.hp = 1e7; e.dead = false; }
  }
  const K = g.ascetic; assert.equal(K.eruptions.length, ASCETIC.pools.eruptions); assert.ok(eruptionsLive(g) <= ASCETIC.pools.eruptions);
  for (const v of [K.gauge, K.rate, K.rateW, K.calm, K.zone.left, K.zone.snap, K.zone.eruptT, K.zone.x, K.zone.y]) assert.ok(Number.isFinite(v), String(v));
  for (const e of g.enemies) assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.hp));
  assert.ok(K.waves >= 5, `${K.waves} waves`); assert.ok(g.projectiles.length < 400 && g.effects.length < 400);
});

// A canvas that records every number it is handed (and fails on a non-finite one).
function mockCtx() { const bad: string[] = []; let calls = 0;
  const ctx: any = new Proxy({}, { get(t: any, k: string) { if (k in t) return t[k]; if (k === 'canvas') return { width: 800, height: 800 }; if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} }); return (...a: any[]) => { calls++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}(${a.join(',')})`); }; },
    set(t: any, k: string, v: any) { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}=${v}`); t[k] = v; return true; } });
  return { ctx, bad, calls: () => calls }; }
test('drawn in both views, every phase, with no NaN; reduced motion holds it still; the shrine and the mask', () => {
  const { g, clock } = arena({ awake: true, foes: [[1.5, 0], [2, 1], [-1, 2]] }); idle(g, clock, 2); fill(g, .6, 3000);
  const at = (q: any) => [400 + (q.x - g.player.x) * 40, 400 + (q.y - g.player.y) * 40];
  const draw = () => { for (const floor of [null, {}]) for (const t of [0, .3, 1.7, 9.2]) { const m = mockCtx(); drawAsceticGround(m.ctx, g, at, 40, t, floor as any); drawAsceticEffects(m.ctx, g, at, 40, t, floor as any); assert.deepEqual(m.bad, []); assert.ok(m.calls() > 0); } };
  draw(); g.ascetic.gauge = 1; draw(); press(g, clock); for (let i = 0; i < 40; i++) { frame(g, clock); draw(); }
  g.presentation = { reduceMotion: true }; draw(); g.presentation = { effectiveQuality: 'low' }; draw(); g.presentation = {};
  const m = mockCtx(); drawRangedEffects(m.ctx, g, 412, 860); drawRangedEffects(m.ctx, g, 412, 860, { now: clock.t } as any); assert.deepEqual(m.bad, []);
  const sh = mockCtx(); drawHermitShrine(sh.ctx, { x: 3, y: 4, state: 'closed' }, 40, 1234); drawHermitShrine(sh.ctx, { x: 3, y: 4, state: 'opened' }, 40, 1234); drawAsceticMask(sh.ctx, 10, 10, 12, .4, 1); drawAsceticMask(sh.ctx, 10, 10, 12, 0, 0); assert.deepEqual(sh.bad, []);
  for (const body of ['male', 'female']) for (const tool of [false, true]) { const s: any = freshSave(); s.wayfarer = { ...s.wayfarer, body }; s.equipment.primary = asceticItem(s); const w = mockCtx(); drawWayfarerSprite(w.ctx, s, 40, 1, 1, tool); assert.deepEqual(w.bad, []); }
});

test('the body: gaunt in rags with the gold mask only while the Headdress is worn, both bodies, both views; the kits stay inside the budget', () => {
  const s: any = freshSave(); s.seed = 'ASCETIC-LOOK'; assert.equal(bodyLook(s), BODY_PLAIN);
  grantSkin(s, 'wraithsteel:armour'); wearSkin(s, 'armour', 'wraithsteel:armour'); const robe = bodyLook(s); assert.equal(robe.kit, 'wraith');
  s.equipment.primary = asceticItem(s); let L = bodyLook(s); assert.equal(L.kit, 'ascetic'); assert.equal(L.shade, ASCETIC_BODY.shade); assert.ok(L.std.ascetic, 'Standard View draws the gaunt body');
  s.wayfarer = { ...s.wayfarer, body: 'female' }; L = bodyLook(s); assert.equal(L.kit, 'asceticF', 'hers: the chest wrap');
  s.equipment.primary = SALVAGE; assert.equal(bodyLook(s), robe, 'taken off: the worn skin is back'); s.wayfarer.cosmetics.worn = {}; assert.equal(bodyLook(s), BODY_PLAIN, 'or the plain body');
  assert.equal(HERO_BODY_KITS.ascetic, CLOSE_VIEW_ASCETIC_KIT); assert.equal(HERO_BODY_KITS.asceticF, CLOSE_VIEW_ASCETIC_KIT_F);
  for (const n of [CLOSE_VIEW_ASCETIC_KIT_TRIANGLES, CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES]) assert.ok(n <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES && n <= HERO_KIT_MAX_TRIANGLES, `${n} triangles`);
  for (const kit of [CLOSE_VIEW_ASCETIC_KIT, CLOSE_VIEW_ASCETIC_KIT_F]) for (const p of kit) for (const v of p.vertices) assert.ok(v.slice(0, 3).every(Number.isFinite));
});
