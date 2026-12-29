// Movement Mastery and God Hand (Tim, 2026-12-27; movement-mastery.ts): the dodge pops feed the build's own damage type
// (Smite, Storm, Cripple, Pull, by a priority table), and with the Iron Fists (or Shadow Boxing) a melee blow fires the dodge pops.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVEMENT_MASTERY, GOD_HAND, MASTERY_TEXT, masteryAffinity, masteryPopHit } from '../src/movement-mastery.ts';
import { FIELD_PASSIVES, TOOL_FORMS, fieldForm, GENERAL_FIELD_KEYS, TOOL_FORM_KEYS } from '../src/lattice-fields.ts';
import { latticePassiveGroups } from '../src/constellation.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { BOSS_ECHO, bossEchoFxOf } from '../src/echoes.ts';
import { asceticItem, smiteOf } from '../src/ascetic-headdress.ts';
import { cloudItem, soaked, savedCloudfront, restoreCloudfront } from '../src/cloudfront.ts';
import { crippleStacks } from '../src/cripple.ts';
import { whipItem } from '../src/drivers-whip.ts';
import { skyHammerItem, spearsLive } from '../src/sky-hammer.ts';
import { freshSave } from '../src/types.ts';
import { Game, PLAYER_CLOCKS, RESUME_PLAYER_CLOCKS, shiftClocks } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { SPELLS } from '../src/items.ts';
import { markFoe, greatbowMarked, greatbowBleeding } from '../src/greatbow.ts';
import { bleedingFoe } from '../src/trephining-blade.ts';
import { pulsesLive } from '../src/sentinel-rig.ts';
import { clampState } from '../src/skull-clamp.ts';

const M = MOVEMENT_MASTERY, F = GOD_HAND, B = BOSS_ECHO;
const wpn = (id, name) => ({ id, name, slot: 'primary', property: 'steady', power: 40, basePower: 40, upgradeRank: 0, affixes: [] });
function arena({ echoes = [B.caveIn.id], passives = [M.key], primary = null, secondary = null, stats = null, foes = [[11.4, 10], [11.6, 10.6]], hp = 5000 } = {}) {
  const s: any = freshSave(); s.seed = 'MASTERY'; s.level = 30;
  if (stats) s.stats = { ...s.stats, ...stats };
  if (primary) s.equipment.primary = primary(s); if (secondary) s.equipment.secondary = secondary(s);
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 4, echo: 0 }; s.asceticHeaddress = { v: 1, unlocked: true, finds: [] };
  s.lattice.passives = [...passives];
  for (const id of echoes) s.echoes.owned[id] = true; s.echoes.equipped = [...echoes];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon';
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', stamina: 60, hp: 80 }); s.maxStamina = 60; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp, maxHp: hp, damage: 0, cooldown: 1e9, speed: 0, aggro: true }));
  return { s, g, p: g.player };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const run = (g, ms, from, input: any = idle) => { for (let t = 0; t < ms; t += 50) g.update(.05, input, from + t); return from + ms; };
const once = (key, x = 1, y = 0) => { let done = false; return { state: { x, y }, held: () => false, consume: (k) => k === key && !done && (done = true) }; };
const headdress = (s) => ({ ...asceticItem(s, 0), glyphs: [] });

test('two Lattice passives: Movement Mastery in General, God Hand among the tool forms; named, described, numbers in tables', () => {
  assert.equal(FIELD_PASSIVES['movement-mastery'].name, M.name); assert.equal(FIELD_PASSIVES['movement-mastery'].general, true);
  assert.ok(GENERAL_FIELD_KEYS.includes(M.key)); assert.equal(TOOL_FORMS['god-hand'].name, F.name); assert.ok(TOOL_FORM_KEYS.includes(F.key));
  assert.equal(fieldForm(M.key).text, MASTERY_TEXT.mastery); assert.equal(fieldForm(F.key).text, MASTERY_TEXT.godHand);
  const groups = latticePassiveGroups(); assert.ok(groups.find((q) => q.id === 'general').keys.includes(M.key)); assert.ok(groups.find((q) => q.id === 'tools').keys.includes(F.key));
  assert.ok(Object.isFrozen(M) && Object.isFrozen(F)); assert.deepEqual([...M.order], ['smite', 'static', 'storm', 'refrain', 'hunt', 'blood', 'lava', 'moon', 'star', 'herald', 'cannon', 'hawk', 'ballast', 'cripple', 'pull'] /* 2026-12-28: the Herald (herald.ts), the Cinder Pike */ /* 2026-12-29: Static Tide (gourd-static.ts), the Bender's Gourd, before Storm */);
  for (const k of [...M.order, 'none']) assert.ok(M.names[k] && M.notes[k], k);
  assert.ok(F.gapMs >= 500, 'God Hand is rate-limited');
});

test('the affinity: a priority table read from gear, spells and stats', () => {
  const s: any = freshSave(); s.stats = { ...s.stats, Might: 30, Finesse: 2, Focus: 2 };
  assert.equal(masteryAffinity(s), 'none', 'a plain Might build feeds nothing');
  s.stats.Focus = 40; assert.equal(masteryAffinity(s), 'pull', 'Focus highest: magic');
  s.stats.Finesse = 50; assert.equal(masteryAffinity(s), 'none', 'Finesse highest: no Cripple by default (Tim, 2026-12-27)'); s.stats.Finesse = 2;
  s.equipment.primary = skyHammerItem(s); assert.equal(masteryAffinity(s), 'star', 'the Sky Crash: its light spears, never Cripple');
  s.equipment.primary = null; s.equipment.secondary = { id: 'secondary-hammerfall', name: 'Hammerfall', slot: 'secondary' }; s.stats.Focus = 2; assert.equal(masteryAffinity(s), 'none', 'Hammerfall: plain pops'); s.equipment.secondary = null; s.stats.Focus = 40;
  s.stats = { ...s.stats, Might: 60, Finesse: 1, Focus: 1 }; s.equipment.primary = wpn('primary-quandrix-staff', 'Quandrix Staff'); assert.equal(masteryAffinity(s), 'pull', 'a staff');
  s.equipment.primary = whipItem(s); assert.equal(masteryAffinity(s), 'cripple', 'the Driver\'s Whip');
  s.equipment.primary = wpn('salvage-blade', 'Salvage Blade'); s.magicSkills.slots = { ...(s.magicSkills.slots || {}), a: 'spell:cripple-vortex' }; assert.equal(masteryAffinity(s), 'cripple', 'Cripple Vortex slotted');
  s.equipment.secondary = cloudItem(s); assert.equal(masteryAffinity(s), 'storm', 'the Cloudfront beats Cripple');
  s.equipment.primary = asceticItem(s); assert.equal(masteryAffinity(s), 'smite', 'the Headdress beats them all');
});

test('without the passive the pops feed nothing; with no pop landing nothing is fed', () => {
  const { g } = arena({ passives: [], secondary: (s) => cloudItem(s) });
  g.update(.05, once('dodge'), 1000); run(g, 900, 1050);
  assert.ok(g.enemies.some((e) => e.hp < e.maxHp), 'Cave-In struck'); assert.ok(g.enemies.every((e) => !soaked(e, 1900)), 'no Soak without the passive');
  assert.equal((g.cloudfront?.puddles || []).filter((d) => d.on && d.storm).length, 0);
});

test('Storm (the Cloudfront): a pop Soaks the foes it strikes and lays one storm puddle a gap; the puddle survives a save', () => {
  const { g, p } = arena({ secondary: (s) => cloudItem(s) });
  g.update(.05, once('dodge'), 1000); const end = run(g, 700, 1050);
  assert.ok(g.enemies.every((e) => soaked(e, end)), 'every foe the pop struck is Soaked');
  const storm = () => g.cloudfront.puddles.filter((d) => d.on && d.storm); assert.equal(storm().length, 1, 'one storm puddle');
  assert.ok(p.masteryBurstAt > 1000 && p.masteryBurstAt <= 1800 + M.storm.gapMs);
  const saved = savedCloudfront(g, end); assert.ok(saved.puddles.some((q) => q.storm === 1), 'saved with its flag');
  const h: any = new Game(structuredClone(g.save), end); h.map = g.map; h.area = g.area; h.enemies = g.enemies; restoreCloudfront(h, structuredClone(saved), end);
  assert.ok(h.cloudfront.puddles.some((d) => d.on && d.storm), 'restored a storm puddle');
});

test('Starlight (the Sky Crash): a dodge whose pops land raises its light spears, once a gap; no Cripple', () => {
  const { g, p } = arena({ primary: (s) => skyHammerItem(s) });
  g.update(.05, once('dodge'), 1000); run(g, 700, 1050);
  assert.ok(g.enemies.some((e) => e.hp < e.maxHp), 'Cave-In struck'); assert.ok(p.masteryBurstAt > 1000, 'spears raised (the gap clock set)');
  assert.ok(g.enemies.every((e) => crippleStacks(e) === 0), 'never Cripple');
  const at = p.masteryBurstAt, made = masteryPopHit(g, g.enemies[0], 30, 11, 10.45, at - 100); assert.equal(made, 'star'); assert.equal(p.masteryBurstAt, at, 'the gap holds');
  assert.equal(g.skyHammer.spears.length, 24, 'the hammer\'s own fixed pool'); assert.ok(spearsLive(g) > 0, 'spears in the air');
});

test('Cripple (a Cripple build): each pop lays Cripple, topped up to `max`, never past it', () => {
  const { g, p } = arena({ primary: (s) => whipItem(s) });
  let t = 1000; for (let i = 0; i < 12; i++) { p.dodgeReadyAt = 0; p.dodgeUntil = 0; p.stamina = 60; p.echoCaveReadyAt = 0; g.update(.05, once('dodge'), t); t = run(g, 600, t + 50); }
  for (const e of g.enemies) { const n = crippleStacks(e); assert.ok(n >= 2 && n <= M.cripple.max, `stacks ${n}`); }
});

test('Pull (a magic build): a pop draws ordinary foes in and builds Encumbered; a boss is never moved', () => {
  const { g } = arena({ echoes: [B.caveIn.id], primary: () => wpn('primary-quandrix-staff', 'Quandrix Staff'), foes: [[11.6, 10], [11.6, 10.4]] });
  const [a, b] = g.enemies; b.boss = true; const ax = a.x, bx = b.x;
  masteryPopHit(g, a, 40, 10.5, 10.45, 1000); masteryPopHit(g, b, 40, 10.5, 10.45, 1000);
  assert.ok(a.x < ax, `drawn in (${ax} -> ${a.x})`); assert.ok(Math.hypot(a.x + .5 - 10.5, a.y + .45 - 10.45) >= M.pull.rest - 1e-6, 'never nearer than rest');
  assert.equal(b.x, bx, 'a boss holds its ground'); const x1 = a.x; masteryPopHit(g, a, 40, 10.5, 10.45, 1000 + M.perFoeGapMs / 2); assert.equal(a.x, x1, 'the per-foe gap');
});

test('Smite (the Headdress in Smite mode): pops lay extra Smite, a felled foe hands its Smite on, and a dodge fills the gauge once a gap', () => {
  const run2 = (passives) => { const A = arena({ primary: headdress, passives: ['field:viscera-spikes', ...passives], foes: [[11.4, 10], [11.6, 10.6]], hp: 1e6 }); A.g.update(.05, idle, 1000); A.g.ascetic.gauge = .2; A.g.update(.05, once('dodge'), 1050); run(A.g, 700, 1100); return A; };
  const off = run2([]), on = run2([M.key]);
  const sm = (A) => A.g.enemies.reduce((n, e) => n + (smiteOf(e)?.pool || 0) + (smiteOf(e)?.smite || 0) + (smiteOf(e)?.banked || 0) * 1e3, 0);
  assert.ok(sm(on) > sm(off), `more Smite (${sm(off)} -> ${sm(on)})`);
  assert.ok(on.g.ascetic.gauge >= off.g.ascetic.gauge + M.smite.gauge * .9, `the gauge fed (${off.g.ascetic.gauge} -> ${on.g.ascetic.gauge})`);
  assert.ok(on.p.masteryGaugeAt > 1000, 'the gauge gap is a player clock');
  // a foe felled by a pop hands its pool to the nearest foe
  const A = arena({ primary: headdress, passives: ['field:viscera-spikes', M.key], foes: [[11.4, 10], [12, 10]], hp: 1e6 }); A.g.update(.05, idle, 1000);
  const [x, y] = A.g.enemies; A.g.asceticOwnHit?.(x, 1); masteryPopHit(A.g, x, 500, 10.5, 10.45, 1050); A.g.update(.05, idle, 1050); // banked into x's pool
  const before = smiteOf(y)?.pool || 0; x.hp = 0; x.dead = true; masteryPopHit(A.g, x, 500, 10.5, 10.45, 1100);
  assert.ok((smiteOf(y)?.pool || 0) > before, 'handed on');
});

const ITEMS = { hunt: () => wpn('primary-greatbow', 'Greatbow'), blood: () => wpn('primary-trephining-blade', 'Trephining Blade'), lava: () => wpn('primary-verge-cleaver', 'Verge Cleaver'),
  moon: () => wpn('primary-moonbeam', 'Moon Phase'), ballast: () => wpn('primary-rampart-staff', 'Rampart Staff'), cannon: () => wpn('primary-sentinel-rig', 'Sentinel Rig'), hawk: () => wpn('primary-fourfold-daggers', 'Fourfold Daggers') };
test('each weapon with a mechanic of its own is its own affinity; the Fourfold Daggers only with Night Hawk', () => {
  for (const [kind, make] of Object.entries(ITEMS)) { const s: any = freshSave(); s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 4, echo: 0 }; s.equipment.primary = make();
    if (kind === 'hawk') { assert.equal(masteryAffinity(s), 'none', 'the daggers alone feed nothing'); s.lattice.passives = ['field:night-hawk']; }
    assert.equal(masteryAffinity(s), kind, kind); }
});

test('Hunt (the Greatbow): a pop spreads the Hunter\'s Mark beside a marked foe and makes a marked foe bleed', () => {
  const { g } = arena({ primary: ITEMS.hunt, foes: [[11.4, 10], [12.4, 10]] }); const [a, b] = g.enemies;
  markFoe(g, a); assert.ok(greatbowMarked(g, a) && !greatbowMarked(g, b));
  masteryPopHit(g, b, 40, 10.5, 10.45, 1000); assert.ok(greatbowMarked(g, b), 'the mark spread');
  masteryPopHit(g, a, 40, 10.5, 10.45, 1000); assert.ok(greatbowBleeding(g, a), 'a marked foe bleeds');
});

test('Blood (the Trephining Blade): a pop lays Searing Bleed, and on a bleeding foe spreads it to the next', () => {
  const { g } = arena({ primary: ITEMS.blood, foes: [[11.4, 10], [12.4, 10]] }); const [a, b] = g.enemies;
  masteryPopHit(g, a, 40, 10.5, 10.45, 1000); assert.ok(bleedingFoe(g, a) && !bleedingFoe(g, b));
  masteryPopHit(g, a, 40, 10.5, 10.45, 1000 + M.perFoeGapMs + 1); assert.ok(bleedingFoe(g, b), 'spread');
});

test('Lava (the Verge Cleaver): a molten splash burns the foe, and a dodge leaves one ring of burning ground a gap', () => {
  const { g, p } = arena({ primary: ITEMS.lava }); const e = g.enemies[0];
  masteryPopHit(g, e, 40, 10.5, 10.45, 1000); assert.ok(e.glyphBurn?.until > 1000, 'burning');
  const rings = () => (g.pyromancer?.swathes || []).filter((q) => q.on && q.half === Math.PI).length; assert.equal(rings(), 1, 'a ring of fire');
  masteryPopHit(g, g.enemies[1], 40, 10.5, 10.45, 1100); assert.equal(rings(), 1, 'one a gap'); assert.equal(p.masteryBurstAt, 1000 + M.lava.gapMs);
});

test('Moon (Moon Phase): in the great form a dodge throws moon blades from the pop and pulls foes in', () => {
  // Moonfall (2026-12-28): the rapier form's pops release homing spirals instead (tests/moonfall.test.ts); the great form keeps the blades.
  const { g } = arena({ primary: ITEMS.moon, foes: [[11.8, 10], [12.4, 10.4]] }); g.save.moonbeam = { v: 1, gauge: 0, uses: 10, daggers: 0 }; g.update(.05, idle, 900); const e = g.enemies[0], x0 = e.x;
  masteryPopHit(g, e, 40, 10.5, 10.45, 1000);
  assert.equal(g.moonbeam.shots.filter((q) => q.on && q.kind === 'dagger').length, M.moon.count, 'moon blades in the air'); assert.ok(e.x < x0, 'drawn in');
  run(g, 900, 1000); assert.ok(g.enemies.some((q) => q.hp < q.maxHp), 'the blades struck');
});

test('Cannon (the Sentinel Rig) and Night Hawk: a dodge fires the cannon, or sends the blackbirds, once a gap', () => {
  const r = arena({ primary: ITEMS.cannon }); masteryPopHit(r.g, r.g.enemies[0], 40, 10.5, 10.45, 1000); assert.equal(pulsesLive(r.g), 1, 'one pulse'); masteryPopHit(r.g, r.g.enemies[1], 40, 10.5, 10.45, 1100); assert.equal(pulsesLive(r.g), 1, 'the gap');
  const h = arena({ primary: ITEMS.hawk, passives: [M.key, 'field:night-hawk'] }); masteryPopHit(h.g, h.g.enemies[0], 40, 10.5, 10.45, 1000);
  assert.equal(h.g.nightHawk.birds.filter((b) => b.on).length, M.hawk.birds, 'blackbirds dive'); run(h.g, 800, 1000); assert.ok(h.g.enemies[0].hp < h.g.enemies[0].maxHp, 'they struck');
});

test('Refrain (the Skull Clamp) and Ballast (the Rampart Staff): pops carry the Litany to the foes they strike; dodges build Ballast', () => {
  const c = arena({ secondary: () => ({ id: 'secondary-skull-clamp', name: 'Skull Clamp', slot: 'secondary', power: 40, basePower: 40 }) }); assert.equal(masteryAffinity(c.s), 'refrain');
  clampState(c.g); const before = c.g.clamp.stats.hits; assert.equal(masteryPopHit(c.g, c.g.enemies[0], 40, 10.5, 10.45, 1000), 'refrain'); assert.equal(c.g.clamp.stats.hits, before + 1, 'delivered as a hit of the Clamp\'s');
  const r = arena({ primary: ITEMS.ballast }); assert.equal(masteryAffinity(r.s), 'ballast'); masteryPopHit(r.g, r.g.enemies[0], 40, 10.5, 10.45, 1000);
  assert.equal(r.g.rampart.ballast, M.ballast.ballast, 'Ballast'); masteryPopHit(r.g, r.g.enemies[1], 40, 10.5, 10.45, 1100); assert.equal(r.g.rampart.ballast, M.ballast.ballast, 'once a gap');
});

test('God Hand: with the Iron Fists a punch that lands fires the dodge pops (no dodge, no guard), once a gap', () => {
  const { g, p } = arena({ echoes: [B.caveIn.id, 'thunderhorn', 'strataEel'], passives: [F.key], primary: () => wpn('primary-iron-fists', 'Iron Fists') });
  for (const id of ['thunderhorn', 'strataEel']) g.save.echoes.owned[id] = true;
  const e = g.enemies[0]; p.invulnerableUntil = 0;
  g.landHit(e, 10, 2000, 'melee');
  assert.equal(bossEchoFxOf(g).filter((q) => q.on && q.kind === 'cave').length, 1, 'Cave-In laid'); assert.equal(p.godHandReadyAt, 2000 + F.gapMs);
  assert.ok(!(p.invulnerableUntil > 2000), 'no guard'); assert.ok(!p.echoCharge, 'Thunderhorn\'s charge waits for a real dodge'); assert.ok(!(p.dodgeUntil > 2000), 'no dodge');
  p.echoCaveReadyAt = 0; g.landHit(e, 10, 2000 + F.gapMs / 2, 'melee'); assert.equal(bossEchoFxOf(g).filter((q) => q.on && q.kind === 'cave').length, 1, 'the gap holds');
  g.landHit(e, 10, 2000 + F.gapMs + 1, { tool: true }); assert.equal(p.godHandReadyAt, 2000 + F.gapMs, 'a tool shot is no melee blow');
  // a blade fires it only while Shadow Boxing runs
  const b = arena({ passives: [F.key], primary: () => wpn('salvage-blade', 'Salvage Blade') });
  b.g.landHit(b.g.enemies[0], 10, 2000, 'melee'); assert.ok(!(b.p.godHandReadyAt > 0), 'a blade alone: nothing');
  b.g.boxingUntil = 9000; b.g.landHit(b.g.enemies[0], 10, 2100, 'melee'); assert.equal(b.p.godHandReadyAt, 2100 + F.gapMs, 'Shadow Boxing lends it');
  // the Nunchaku: its strikes set it off with any weapon; the same foe only once every perFoeMs
  const n = arena({ passives: [F.key], primary: () => wpn('salvage-blade', 'Salvage Blade') }), nsrc = { brawler: true, kind: 'nunchaku' };
  n.g.landHit(n.g.enemies[0], 10, 3000, nsrc); assert.equal(n.p.godHandReadyAt, 3000 + F.gapMs, 'a Nunchaku strike');
  n.g.landHit(n.g.enemies[0], 10, 3000 + F.gapMs + 1, nsrc); assert.equal(n.p.godHandReadyAt, 3000 + F.gapMs, 'the same foe waits perFoeMs');
  n.g.landHit(n.g.enemies[1], 10, 3000 + F.gapMs + 2, nsrc); assert.equal(n.p.godHandReadyAt, 3000 + 2 * F.gapMs + 2, 'another foe sets it off');
  const c = arena({ passives: [], primary: () => wpn('primary-iron-fists', 'Iron Fists') }); c.g.landHit(c.g.enemies[0], 10, 2000, 'melee'); assert.ok(!(c.p.godHandReadyAt > 0), 'not held: nothing');
});

test('the clocks are player clocks: a pause shifts them, they resume as time left', () => {
  for (const k of ['masteryGaugeAt', 'masteryBurstAt', 'godHandReadyAt']) assert.ok(PLAYER_CLOCKS.includes(k) && RESUME_PLAYER_CLOCKS.includes(k), k);
  const { g, p } = arena({ passives: [F.key], primary: () => wpn('primary-iron-fists', 'Iron Fists') }); g.landHit(g.enemies[0], 10, 2000, 'melee');
  const at = p.godHandReadyAt; shiftClocks(g, 500); assert.equal(p.godHandReadyAt, at + 500);
});

test('stress (60 s for the heaviest affinities, 20 s for the rest): every dodge pop Echo, both passives, each affinity, a dodge and a punch every frame, every cooldown wiped: no NaN, bounded', () => {
  const pops = [B.caveIn.id, B.shear.id, B.gloam.id, B.toll.id, B.course.id, B.tithe.id, 'tremorWorm', 'voidWalker', 'briarStag'];
  for (const kind of ['smite', 'storm', 'refrain', 'hunt', 'blood', 'lava', 'moon', 'star', 'cannon', 'hawk', 'ballast', 'cripple', 'pull']) {
    const primary = (kind === 'refrain' ? null : ITEMS[kind]) || (kind === 'star' ? (s) => skyHammerItem(s) : kind === 'smite' ? headdress : kind === 'cripple' ? (s) => whipItem(s) : kind === 'pull' ? () => wpn('primary-quandrix-staff', 'Quandrix Staff') : () => wpn('primary-iron-fists', 'Iron Fists'));
    const { s, g, p } = arena({ echoes: pops, passives: [M.key, F.key, ...(kind === 'smite' ? ['field:viscera-spikes'] : []), ...(kind === 'hawk' ? ['field:night-hawk'] : []), ...(kind === 'lava' ? ['field:pyromancer'] : [])], primary, secondary: kind === 'storm' ? (q) => cloudItem(q) : kind === 'refrain' ? () => ({ id: 'secondary-skull-clamp', name: 'Skull Clamp', slot: 'secondary', power: 40, basePower: 40 }) : null, foes: [[11, 10], [12, 10.5], [11.5, 9.4], [13, 10], [10, 11.5]], hp: 1e9 });
    assert.equal(masteryAffinity(s), kind);
    s.maxStamina = 5000; s.maxHp = 1e6; const spells = Object.keys(SPELLS); let now = 1000, maxVis = 0, maxPatch = 0, maxFx = 0;
    const secs = ['smite', 'storm', 'moon', 'hawk', 'lava'].includes(kind) ? 60 : 20; // the heaviest systems the full minute; the rest a third of it
    for (let i = 0; i < secs * 12; i++) {
      now += 1000 / 12; p.hp = 1e6; p.stamina = 5000; p.dodgeReadyAt = 0; p.dodgeUntil = Math.min(p.dodgeUntil || 0, now); p.godHandReadyAt = 0; p.masteryGaugeAt = 0; p.masteryBurstAt = 0;
      for (const k of ['echoCaveReadyAt', 'echoShearReadyAt', 'echoGloamReadyAt', 'echoTollReadyAt', 'echoCourseReadyAt', 'echoVoidReadyAt']) p[k] = 0;
      s.equippedSpell = spells[i % spells.length]; const cds = (s.magicSkills ||= {}).cooldowns ||= {}; for (const k of Object.keys(cds)) cds[k] = 0;
      g.update(1 / 12, { state: { x: i % 2 ? 1 : -1, y: .3 }, held: () => false, reset() {}, consume: (k) => k === 'dodge' || k === 'spell' || k === 'attack' }, now);
      if (i % 3 === 0) for (const e of g.enemies) g.landHit(e, 50, now, 'melee');
      for (const e of g.enemies) { assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y), `${kind}: NaN at frame ${i}`); }
      maxVis = Math.max(maxVis, (g.glyphVisuals || []).length); maxPatch = Math.max(maxPatch, (g.echoPatches || []).length); maxFx = Math.max(maxFx, bossEchoFxOf(g).length);
    }
    assert.ok(maxVis < 600, `${kind}: visuals bounded (${maxVis})`); assert.ok(maxPatch < 40, `${kind}: patches bounded (${maxPatch})`); assert.equal(maxFx, B.pool, `${kind}: the pop pool never grows`);
    if (g.cloudfront) assert.equal(g.cloudfront.puddles.length, 8, 'the puddle pool never grows'); if (g.skyHammer) assert.ok(spearsLive(g) <= g.skyHammer.spears.length, 'spears bounded');
    for (const e of g.enemies) assert.ok(crippleStacks(e) <= 20, 'Cripple bounded');
  }
});
