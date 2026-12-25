// Heavenly Pact (Tim, 2026-12-24): Essence Walk's melee mirror. While its window is open every weapon swing costs a share of
// maximum stamina (refused outright without it) and its first blow on a foe carries a strike of `perPoint` ordinary hits for each
// point of stamina it paid (brawler-spells.ts HEAVENLY_PACT). Measured on the real Game: the parity below is Tim's caster build
// (tests/fixtures/heavenly-pact-build.json: the build-relevant parts of his r1402 save, level 35, Focus 277, Finesse 55, 310
// stamina, Essence Walk, Fire Burst, Quickening with Slipstream, Force Channel, Double Major) spamming Fire Burst through Essence
// Walk with Quickening dodge refills, against the same build with its Focus points in Might and the Iron Fists, mashing through
// Heavenly Pact in the same loop, on a world beast scaled as scaleFresh scales it at Tim's ring.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { createCombatant, wayfarerDamage } from '../src/combat.ts';
import { SPELLS, WEAPON_SCALING } from '../src/items.ts';
import { RELIC_ARMOR } from '../src/relic-armor.ts';
import { HEAVENLY_PACT as P, pactCost, pactShare, pactClassOf, pactWeaponSource } from '../src/brawler-spells.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { activeSkill } from '../src/constellation.ts';
import { CASTABLES } from '../src/spell-slots.ts';
import { POCKET_TIME } from '../src/hit-cast-passives.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const HP = 5e9;
const blade = () => ({ id: 'primary-salvage', name: 'Salvage Blade', slot: 'primary', power: 30, basePower: 30, upgradeRank: 0, tier: 'rare', affixes: [], glyphs: [] });
function build(primary: any = blade(), armor: any = null, Finesse = 40) {
  const s: any = freshSave(); s.seed = 'HEAVENLY-PACT'; s.level = 28; s.weaponLevel = 12; s.perception.aperture = 17900;
  s.stats = { Might: 60, Finesse, Focus: 1, Vigor: 40, Resolve: 1 };
  s.equipment.primary = primary; s.equipment.secondary = null; s.equipment.armor = armor; s.spellGlyphs = {};
  const st = characterStats(s); s.maxHp = st.maxHp; s.maxStamina = st.maxStamina; return s;
}
function ready(s = build(), t = 1000) {
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp, stamina: s.maxStamina, invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('rootBrute', 11.1, 10), { id: 'a', hp: HP, maxHp: HP, damage: 0, cooldown: 99, speed: 0, speedMultiplier: 1e-6, meleePatterns: [] })];
  g.update(.02, idle, t); g.lastUpdateNow = t; return g;
}
const cast = (g: any, t: number) => { g.lastUpdateNow = t; g.save.magicSkills.cooldowns['spell:heavenly-pact'] = 0; assert.equal(g.castSpell('heavenly-pact'), true, g.message); };
// Presses Attack at `t` and runs `ms` more of the game (50 fps); returns the health the foe lost.
function swing(g: any, t: number, ms = 400) { const e = g.enemies[0], before = e.hp; g.lastUpdateNow = t; g.primaryAttack(t, { x: 1, y: 0 }); for (let k = 0; k < ms / 20; k++) { t += 20; g.update(.02, idle, t); e.x = 11.1; e.y = 10; } return before - e.hp; }

test('one data table; the texts say its numbers; found as Essence Walk is, at Infinite III (tier 13)', () => {
  assert.deepEqual({ seconds: P.seconds, minCost: P.minCost, max: P.max, windowMs: P.windowMs, fallback: P.fallback, classes: JSON.parse(JSON.stringify(P.classes)) },
    { seconds: 8, minCost: 1, max: 120, windowMs: 2500, fallback: 'medium', classes: { light: { cost: .05, perPoint: 1.5 }, medium: { cost: .08, perPoint: 1.3 }, heavy: { cost: .13, perPoint: 1.5 }, nunchaku: { cost: .05, perPoint: 1.5, fistsPerPoint: 3.5 } } });
  assert.equal(pactCost(310), 25, 'medium by default'); assert.equal(pactCost(310, 'light'), 16); assert.equal(pactCost(310, 'heavy'), 40); assert.equal(pactCost(0), 1); assert.equal(pactCost(NaN, 'heavy'), 1);
  assert.ok(Math.abs(pactShare(310) - 32.5) < 1e-9); assert.ok(Math.abs(pactShare(310, 'light') - 24) < 1e-9); assert.ok(Math.abs(pactShare(310, 'heavy') - 60) < 1e-9);
  assert.equal(pactShare(1e6, 'heavy'), P.max); assert.equal(pactShare(undefined), 1.3); assert.equal(pactShare(310, 'nonsense'), pactShare(310), 'an unknown class reads the fallback');
  // heavier swings pay more and strike harder per swing, and every weapon has a class
  assert.ok(pactCost(310, 'light') < pactCost(310) && pactCost(310) < pactCost(310, 'heavy') && pactShare(310, 'light') < pactShare(310) && pactShare(310) < pactShare(310, 'heavy'));
  for (const [k, c] of [['iron-fists', 'light'], ['fourfold-daggers', 'light'], ['salvage-blade', 'light'], ['cinder-pike', 'medium'], ['quandrix-staff', 'medium'], ['verge-cleaver', 'heavy'], ['sky-hammer', 'heavy'], ['atlas-stone', 'heavy'], ['moonbeam', 'heavy'], ['no-such-weapon', 'medium']]) assert.equal(pactClassOf(k), c, k);
  for (const k of Object.keys(WEAPON_SCALING)) assert.ok(P.weapons[k], `${k} has a class`);
  const S: any = SPELLS['heavenly-pact']; assert.ok(S && S.brawler && S.pact && S.unlockTier === SPELLS['essence-walk'].unlockTier);
  assert.equal(S.lifetime, P.seconds); assert.equal(S.cooldown, SPELLS['essence-walk'].cooldown);
  assert.match(S.text, /8 s/); assert.match(S.text, /5% of your maximum with a light weapon, 8% with most, 13% with a heavy one/); assert.match(S.text, /1\.3 to 1\.5 ordinary hits/); assert.match(S.text, /cannot swing/);
  const row: any = PROGRESSION_ROWS.find((r: any) => r.id === 'spell:heavenly-pact'), ew: any = PROGRESSION_ROWS.find((r: any) => r.id === 'spell:essence-walk');
  assert.ok(row); assert.deepEqual(row.v0.gate, ew.v0.gate); assert.match(JSON.stringify(row), /1\.3 to 1\.5/);
  assert.equal(CASTABLES['spell:heavenly-pact'].kind, 'spell'); assert.equal(POCKET_TIME.spells['heavenly-pact'], 'pactUntil');
});

test('outside the window a swing is free; inside it each swing the weapon takes pays once, and a press it refuses pays nothing', () => {
  const g = ready(), p = g.player, cost = pactCost(g.save.maxStamina, g.pactClass());
  swing(g, 1000); assert.equal(p.stamina, g.save.maxStamina, 'no window: free'); assert.equal(g.pactSwings || 0, 0);
  cast(g, 2000); const full = p.stamina; g.lastUpdateNow = 2001;
  g.primaryAttack(2001, { x: 1, y: 0 }); assert.equal(g.pactSwings, 1); assert.ok(Math.abs(full - p.stamina - cost) < 1e-9, 'one swing, one cost');
  const left = p.stamina; g.primaryAttack(2002, { x: 1, y: 0 }); assert.equal(g.pactSwings, 1, 'a press inside the swing cooldown is refused by the weapon and costs nothing'); assert.equal(p.stamina, left);
  swing(g, 2600); assert.equal(g.pactSwings, 2, 'the next swing pays again');
  // dodges, tools and spells cost what they always cost: a spell cast inside the window pays no swing
  const n = g.pactSwings; g.save.magicSkills.cooldowns['spell:cinder-dart'] = 0; g.lastUpdateNow = 3000; g.castSpell('cinder-dart'); assert.equal(g.pactSwings, n);
  // the window closes
  swing(g, 2000 + P.seconds * 1000 + 100); assert.equal(g.pactSwings, n, 'past the window: free again');
});

test('without the stamina for a swing there is no swing at all; with it again the swing comes back', () => {
  const g = ready(), p = g.player, cost = pactCost(g.save.maxStamina, g.pactClass()), e = g.enemies[0];
  cast(g, 1000); p.stamina = cost - 1; const ready0 = p.attackReadyAt || 0, hp = e.hp;
  assert.deepEqual(g.primaryAttack(1100, { x: 1, y: 0 }), []); assert.equal(p.attackReadyAt || 0, ready0, 'the weapon never took the press'); assert.match(g.message, /Heavenly Pact/);
  for (let t = 1100; t < 1500; t += 20) { g.update(.02, idle, t); p.stamina = Math.min(p.stamina, cost - 1); }
  assert.equal(e.hp, hp, 'nothing was struck'); assert.equal(g.pactSwings || 0, 0);
  p.stamina = cost; assert.ok(swing(g, 1600) > 0, 'with the stamina the swing lands'); assert.equal(g.pactSwings, 1); assert.ok(p.stamina < 1 + 9);
});

test('the strike: the swing\'s first blow carries perPoint × the cost in normal hits, once; tools, spells, the Clone and reflects never carry it', () => {
  const plain = swing(ready(), 1000);
  const g = ready(); cast(g, 900); g.player.stamina = g.save.maxStamina;
  assert.equal(g.pactClass(), 'light', 'the Salvage Blade is light'); const want = wayfarerDamage(g.artPower(1000) * g.pactMastery() * pactShare(g.save.maxStamina, 'light')), got = swing(g, 1000);
  assert.ok(Math.abs(got - plain - want) <= 2, `swing ${plain}, with the strike ${got} (strike ${want})`); assert.equal(g.pactArmed, null, 'spent');
  // the source rule: a blow of the weapon in hand, never a tool's, a spell's, the Clone's or a reflect
  for (const src of ['melee', { melee: true, rr: 0 }, { brawler: true, glyphHost: 'melee' }, { glyphHost: 'melee', moonbeam: true }, { weapon: true, melee: false }, { ranged: true, greatbow: true, glyphHost: 'melee' }]) assert.equal(pactWeaponSource(src), true, JSON.stringify(src));
  for (const src of [null, 'tool', { glyphHost: 'tool', brawler: true }, { glyphHost: 'spell' }, { melee: true, clone: true }, { aegisReflected: true, melee: true }, { mines: true, glyphHost: 'tool' }, {}]) assert.equal(pactWeaponSource(src), false, JSON.stringify(src));
  // an armed strike is not spent by a tool's or a spell's hit; it lapses unspent after windowMs
  const h = ready(); cast(h, 900); h.enemies[0].x = 25; /* out of reach: the strike stays in hand */ h.lastUpdateNow = 1000; h.primaryAttack(1000, { x: 1, y: 0 }); const armed = h.pactArmed; assert.ok(armed && armed.amount > 0);
  const e = h.enemies[0]; h.pactArmed = armed; h.landHit(e, 5, 1001, { glyphHost: 'tool', brawler: true }); h.landHit(e, 5, 1001, { glyphHost: 'spell' }); assert.equal(h.pactArmed, armed);
  const hp = e.hp; assert.equal(h.pactStrike(e, 1000 + P.windowMs + 1), 0); assert.equal(e.hp, hp, 'a lapsed strike deals nothing');
});

test('a bigger stamina pool hits harder: the strike grows with maximum stamina, and costs more of it', () => {
  const strike = (Finesse: number) => { const g = ready(build(blade(), null, Finesse)); cast(g, 900); g.enemies[0].x = 25; g.lastUpdateNow = 1000; g.primaryAttack(1000, { x: 1, y: 0 }); return { amount: g.pactArmed.amount / g.artPower(1000) / g.pactMastery(), max: g.save.maxStamina }; };
  const lo = strike(5), hi = strike(80); assert.ok(hi.max > lo.max * 1.5);
  assert.ok(Math.abs(lo.amount - pactShare(lo.max, 'light')) < 1e-9 && Math.abs(hi.amount - pactShare(hi.max, 'light')) < 1e-9);
  assert.ok(hi.amount > lo.amount * 1.5, `${lo.amount.toFixed(1)} -> ${hi.amount.toFixed(1)} hits`);
});

test('the Iron Fists: a punch (or its charge) pays once, however it was mashed; a press held over by the gate is paid when thrown', () => {
  const g = ready(build({ id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power: 30, tier: 'rare', affixes: [], glyphs: [] }));
  cast(g, 900); let punches = 0; const own = g.fistPunch.bind(g); g.fistPunch = (...a: any[]) => { const r = own(...a); if (r !== false) punches++; return r; };
  let t = 1000; for (let i = 0; i < 150; i++) { t += 20; g.player.stamina = g.save.maxStamina; const press = i % 2 === 0; g.update(.02, { state: { x: 0, y: 0 }, consume: (k: string) => k === 'attack' && press, held: () => false, reset() {} }, t); }
  assert.ok(punches >= 5, `${punches} punches`); assert.equal(g.pactSwings, punches, `${g.pactSwings} paid for ${punches} punches`);
});

test('the Timemaster\'s Garb lengthens the window and the Tactical Body Armor shortens its cooldown, as every spell\'s', () => {
  const armor = (relicArmor: string) => ({ id: `armor-${relicArmor}`, name: relicArmor, slot: 'armor', power: 30, tier: 'relic', affixes: [], relicArmor });
  const window = (s: any) => { const g = ready(s); cast(g, 1000); return { ms: g.pactUntil - 1000, cd: g.save.magicSkills.cooldowns['spell:heavenly-pact'] }; };
  const base = window(build()), garb = window(build(blade(), armor('timemastersGarb'))), tac = window(build(blade(), armor('tacticalBodyArmor')));
  assert.equal(base.ms, P.seconds * 1000); assert.ok(Math.abs(garb.ms - P.seconds * 1000 * (1 + RELIC_ARMOR.timemastersGarb.time)) < 1e-6, `${garb.ms}`);
  assert.ok(Math.abs(tac.cd / base.cd - .9) < 1e-9, `${tac.cd} vs ${base.cd}`); assert.equal(base.cd, SPELLS['heavenly-pact'].cooldown);
  // a recast refreshes the window, never stacks
  const g = ready(); cast(g, 1000); cast(g, 3000); assert.equal(g.pactUntil, 3000 + P.seconds * 1000);
});

test('exact resume: the window is restored, a strike in hand is never saved, and swings still pay after resume', () => {
  const g = ready(); cast(g, 1000); g.enemies[0].x = 25; g.lastUpdateNow = 1100; g.primaryAttack(1100, { x: 1, y: 0 }); assert.ok(g.pactArmed); g.enemies[0].x = 11.1;
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(1300)));
  assert.ok(!JSON.stringify(main).includes('pactArmed'), 'the strike is runtime only');
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
  const later = 500000, h: any = new Game(v.save, later);
  assert.ok(Math.abs(h.pactUntil - (later + P.seconds * 1000 - 300)) < 2, `${h.pactUntil - later}`); assert.ok(!h.pactArmed);
  h.map = g.map; h.area = 'dungeon'; Object.assign(h.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: h.save.maxStamina }); h.enemies = g.enemies; h.save.lastAim = { x: 1, y: 0 };
  h.lastUpdateNow = later + 500; h.player.attackReadyAt = 0; h.primaryAttack(later + 500, { x: 1, y: 0 }); assert.equal(h.pactSwings, 1, 'a swing after resume pays');
});

test('60 s of swings under the pact: finite, the flares a fixed ring, the window ends cleanly', () => {
  const g = ready(); let t = 1000;
  for (let i = 0; i < 3000; i++) { t += 20; if (!(t < (g.pactUntil || 0))) cast(g, t); g.player.stamina = g.save.maxStamina; if (i % 3 === 0) { g.lastUpdateNow = t; g.primaryAttack(t, { x: 1, y: 0 }); } g.update(.02, idle, t); g.enemies[0].x = 11.1; g.enemies[0].y = 10; }
  assert.ok(Number.isFinite(g.enemies[0].hp) && g.enemies[0].hp < HP); assert.equal(g.pactFlares.length, P.flares); assert.ok(g.effects.length < 60, `${g.effects.length} effects`);
});

// ---------------------------------------------------------------- parity with Tim's caster (the measured loop)
const FIX = JSON.parse(readFileSync(new URL('./fixtures/heavenly-pact-build.json', import.meta.url), 'utf8'));
// `weapon`: a weapon key to swing through the pact, its Focus points moved to `stat` (null: the caster as he is; 'moonbeam' keeps
// his own Moon Phase and his Focus).
function timBuild(weapon: string | null = null, stat = 'Might') {
  const s: any = freshSave(); Object.assign(s, structuredClone(FIX)); s.perception.aperture = FIX.aperture; delete s.aperture; s.seed = 'HEAVENLY-PACT-PARITY';
  const m: any = migrateSave(s);
  if (weapon) {
    if (stat !== 'Focus') m.stats = { ...m.stats, [stat]: m.stats[stat] + m.stats.Focus - 1, Focus: 1 };
    if (weapon !== 'moonbeam') m.equipment.primary = { ...m.equipment.primary, id: `primary-${weapon}`, name: weapon };
    m.magicSkills.slots.b = 'spell:heavenly-pact'; m.spellGlyphs['heavenly-pact'] = [...m.spellGlyphs['essence-walk']];
  }
  return m;
}
function beast(s: any, ring: [number, number], dist: number) {
  const st = characterStats(s); s.maxHp = st.maxHp; s.maxStamina = st.maxStamina; s.hp = s.maxHp; s.stamina = s.maxStamina; s.session = { ...s.session, paused: false };
  const g: any = new Game(s, 0); g.rx = ring[0]; g.ry = ring[1]; g.loadArea('overworld'); g.setPaused(false, 0); g.enemies = []; g.projectiles = [];
  for (const t of g.map.tiles) if (Math.abs(t.x - 16) < 10 && Math.abs(t.y - 15) < 8) Object.assign(t, { blocked: false, kind: 'grass', structure: null, environment: null, elev: 0 });
  const e = g.createEnemyFromSpawn({ id: 'world-beast:spinoRex:0', kind: 'spinoRex', x: 15 + dist, y: 15, boss: true, worldBeast: 'spinoRex', traits: [] }, 'overworld');
  regionalScale(e, regionalThreat(ring[0], ring[1])); e.hp = e.maxHp = 1e13; e.aggro = true; e.damage = 0; g.enemies.push(e); return { g, e };
}
// 30 fps for `secs`, the policy pressing actions; Wayfarer and beast held in place (the beast frozen as the Great Sweep freezes).
function dps(s: any, policy: (g: any, now: number, i: number, st: any) => { press: string[], held?: string[], move?: number[] }, secs: number, ring: [number, number], dist: number) {
  const { g, e } = beast(s, ring, dist), dt = 1 / 30, st: any = {}; let now = 1000;
  for (let i = 0; i < Math.round(secs / dt); i++) {
    e.sweepFreeze = { build: 0, left: 30, hold: 30, guard: 0, tier: 0, idle: 0, calm: 0, fill: 0 }; e.x = 15 + dist; e.y = 15;
    const a = policy(g, now, i, st), set = new Set(a.press), held = new Set(a.held || []), mv = a.move || [0, 0];
    g.update(dt, { state: { x: mv[0], y: mv[1] }, consume: (k: string) => set.has(k) ? (set.delete(k), true) : false, held: (k: string) => held.has(k), reset() {} }, now += dt * 1000);
    g.player.x = 15; g.player.y = 15; g.player.hp = s.maxHp; s.lastAim = { x: 1, y: 0 }; g.player.facing = 'right';
  }
  return (1e13 - e.hp) / secs;
}
// The shared loop: keep the window spell up (slot B), Force Channel beside Quickening (Double Major), and when stamina runs low
// Quickening (slot A) and dodge (Slipstream gives stamina back) until it is back up; otherwise spam the attack (slot C's Fire
// Burst for the caster, Attack for the fists).
const loop = (window: string, attack: (i: number) => string[], lo: number, hi: number, low: (g: any) => number) => (g: any, now: number, i: number, st: any) => {
  const s = g.save, cd = s.magicSkills.cooldowns, p = g.player, press: string[] = []; let move = [0, 0];
  const on = now < (g[window === 'spell:essence-walk' ? 'essenceUntil' : 'pactUntil'] || 0), quick = activeSkill(s, 'quickening') !== null;
  if (!on && !(cd[window] > 0)) press.push('spell2');
  if (activeSkill(s, 'force-channel') === null && !(cd['force-channel'] > 0) && (quick || cd.quickening > 0)) press.push('utility');
  if (st.refill && p.stamina >= s.maxStamina * hi) st.refill = false;
  if (!st.refill && p.stamina < Math.max(s.maxStamina * lo, low(g))) st.refill = true;
  if (st.refill) { if (!quick && !(cd.quickening > 0)) press.push('spell'); if (quick && i % 2 === 0) { press.push('dodge'); move = [i % 4 === 0 ? 1 : -1, 0]; } if (window === 'spell:essence-walk' && !(cd['spell:fire-burst'] > 0)) press.push('spell3'); return { press, move }; }
  const a = attack(i); return { press: [...press, ...a], held: a, move };
};
const caster = () => loop('spell:essence-walk', () => ['spell3'], .1, .9, () => 0);
const melee = () => loop('spell:heavenly-pact', (i) => i % 2 === 0 ? ['attack'] : [], 0, .4, (g) => pactCost(g.save.maxStamina, g.pactClass()));
const plainFists = () => (_g: any, _n: number, i: number) => ({ press: i % 2 === 0 ? ['attack'] : [], held: i % 2 === 0 ? ['attack'] : [] });

test('parity by class: mashing through the pact, each class lands near Tim\'s Essence Walk Fire Burst spam; the fists on top, the Moon Phase strong', () => {
  // 60 s at rings 280 and 1000, out of the robot (the report's table): fists 105%, Fourfold Daggers 112%, Verge Cleaver 106%, Sky
  // Crash 85%, Moon Phase (his Focus build) 124%; class averages light 107%, medium 114%, heavy ~110%. A loose guide (Tim): sanity
  // bands, not one number.
  const ring: [number, number] = [0, 280], secs = 30, c = dps(timBuild(), caster(), secs, ring, 2.6);
  const ratio = (w: string, stat: string) => dps(timBuild(w, stat), melee(), secs, ring, 2.2) / c;
  const fists = ratio('iron-fists', 'Might'), daggers = ratio('fourfold-daggers', 'Finesse'), cleaver = ratio('verge-cleaver', 'Might'), moon = ratio('moonbeam', 'Focus');
  const say = `fists ${fists.toFixed(2)}, daggers ${daggers.toFixed(2)}, cleaver ${cleaver.toFixed(2)}, Moon Phase ${moon.toFixed(2)} of the caster's ${(c / 1000).toFixed(1)}k`;
  for (const r of [fists, daggers, cleaver, moon]) assert.ok(r >= .75 && r <= 1.6, say);
  assert.ok(fists >= .9, `the fists keep up: ${say}`); assert.ok(moon >= .95, `the Moon Phase is strong: ${say}`);
  const plain = dps(timBuild('iron-fists', 'Might'), plainFists(), secs, ring, 2.2); assert.ok(plain < c * .5, `without the pact the fists deal ${(plain / 1000).toFixed(1)}k`);
});

test('Heavenly Pact changes nothing for a caster: a Fire Burst cast inside its window deals what it always did', () => {
  const shells = (on: boolean) => { const s = build(); s.stats.Focus = 80; const g = ready(s); if (on) cast(g, 900); g.lastUpdateNow = 1000; g.save.magicSkills.cooldowns['spell:fire-burst'] = 0; const n = g.projectiles.length; assert.equal(g.castSpell('fire-burst'), true); return g.projectiles.slice(n).map((q: any) => q.damage); };
  assert.deepEqual(shells(true), shells(false));
});
