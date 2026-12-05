// The Cripple kit's two spells (Tim, 2026-11-29; step 2): Cripple Vortex, an aura round the Wayfarer that softens crippled foes
// inside it, lays a slow trickle of Cripple and heals her from the Cripple ticking there; and Kneecapper, a lobbed ball that
// bursts where it lands and lays an intense Cripple. Both scale with Finesse and cost a little stamina (cripple-spells.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CRIPPLE_VORTEX, KNEECAPPER, CRIPPLE_SPELL_PARITY, vortexFoeCut, inVortex, normalizeVortex, savedVortex, vortexHeal, kneecapFlight, kneecapHeight } from '../src/cripple-spells.ts';
import { CRIPPLE, crippleStacks, crippleCap } from '../src/cripple.ts';
import { SPELLS, spellOpen } from '../src/items.ts';
import { CASTABLES, SLOTS, SLOT_ACTIONS, setSlot, slotReadiness, ensureSlots, availableCastables } from '../src/spell-slots.ts';
import { Game, DAMAGE_LAYERS, damageTakenScale, skillReduction, actionReadiness, CAST_GESTURES } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';

const DT = 1 / 30;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const tiles = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
// A flat, open arena (no generator); foes stand still and do not swing unless `damage` is given.
function arena({ stat = 'Finesse', val = 20, level = 30, foes = [[3, 0]], boss = false, damage = 0, maxHp = 300 }: any = {}) {
  const s: any = freshSave(); s.seed = 'CRIPPLE-SPELLS'; s.level = level; s.stats.Focus = 1; s.stats.Finesse = 1; s.stats.Might = 1; s.stats[stat] = val; s.perception.aperture = 3255; s.maxHp = maxHp;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: tiles() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: maxHp, invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy]: number[], i: number) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage, cooldown: 99, meleePatterns: [], aggro: true, ...(boss ? { boss: true } : {}) }));
  return g;
}
function run(g: any, seconds: number, now: { t: number }, each: (t: number) => void = () => {}) { for (let t = 0; t < seconds - 1e-9; t += DT) { now.t += DT * 1000; g.lastUpdateNow = now.t; each(t); g.update(DT, idle, now.t); } }
const cast = (g: any, id: string, now: { t: number }) => { g.lastUpdateNow = now.t; return g.castSpell(id); };
// Damage on one still foe: one cast and its whole Cripple run (`once`), or casting on cooldown for `seconds`.
function dealt(id: string, stat: string, val: number, level: number, seconds: number, once: boolean, boss = false) {
  const g = arena({ stat, val, level, boss }), now = { t: 1000 }; let casts = 0;
  run(g, seconds, now, () => { g.player.stamina = 1e3; if (!once || casts === 0) if (cast(g, id, now)) casts++; });
  return { dealt: 1e7 - g.enemies[0].hp, casts };
}

test('the spells are ordinary SPELLS entries; their numbers come from the tables; both scale with Finesse and are free', () => {
  const V = SPELLS['cripple-vortex'], K = SPELLS['kneecapper'];
  assert.equal(V.cooldown, CRIPPLE_VORTEX.cooldown); assert.equal(V.lifetime, CRIPPLE_VORTEX.duration); assert.equal(V.stamina, CRIPPLE_VORTEX.stamina); assert.equal(V.scaling, 'stamina');
  assert.equal(K.cooldown, KNEECAPPER.cooldown); assert.equal(K.maxRange, KNEECAPPER.reach); assert.equal(K.stamina, KNEECAPPER.stamina); assert.equal(K.scaling, 'stamina');
  assert.ok(CRIPPLE_VORTEX.cooldown < CRIPPLE_VORTEX.duration, 'the light-weaving loop: recast before it ends');
  assert.ok(KNEECAPPER.stacks >= CRIPPLE.stacks.ordinary / 2 && KNEECAPPER.stacks <= CRIPPLE.stacks.ordinary, 'an intense Cripple: half the cap or more');
  assert.equal(CRIPPLE_VORTEX.cut, .05);
  for (const id of ['cripple-vortex', 'kneecapper']) { assert.ok(CASTABLES[`spell:${id}`]); assert.ok(CAST_GESTURES[id]); assert.equal(SPELLS[id].unlockTier, 13); assert.ok(PROGRESSION_ROWS.some((r) => r.id === `spell:${id}`)); assert.ok(SPELLS[id].text.length > 40); }
  const lo = arena({ val: 5 }), hi = arena({ val: 40 }), foc = arena({ stat: 'Focus', val: 40 });
  assert.ok(hi.spellPower(K, 'stamina') > lo.spellPower(K, 'stamina'), 'Finesse raises it');
  assert.equal(foc.spellPower(K, 'stamina'), arena({ stat: 'Focus', val: 1 }).spellPower(K, 'stamina'), 'Focus does not');
  assert.ok(Math.abs(hi.spellPower(K, 'stamina') - foc.spellPower(SPELLS['cinder-dart'])) < 1e-9, 'Finesse 40 casts Kneecapper as Focus 40 casts Cinder Dart');
  // open at Infinite III, as the other late spells; shut below it
  const early: any = freshSave(); assert.equal(spellOpen(early, 'kneecapper'), false); early.perception.aperture = 3255; assert.equal(spellOpen(early, 'kneecapper'), true); assert.ok(availableCastables(early).includes('spell:cripple-vortex'));
});

test('Kneecapper: a lobbed arc that flies over foes, lands at the target and bursts there; only foes in the blast take the hit and six stacks', () => {
  assert.ok(kneecapHeight(.5) > kneecapHeight(.2) && kneecapHeight(.2) > 0 && kneecapHeight(0) === 0 && kneecapHeight(1) === 0, 'it rises and falls');
  assert.ok(Math.abs(kneecapHeight(.5) - KNEECAPPER.arc) < 1e-9); assert.ok(kneecapFlight(0) >= KNEECAPPER.minFlight); assert.ok(Number.isFinite(kneecapFlight(NaN)));
  // the lock on the far foe; a foe stands in the path; another stands beside the target, a third well away
  const g = arena({ foes: [[5, 0], [2, 0], [5.6, .4], [5, 4]] }), now = { t: 1000 }; g.lockedTargetId = 'foe-0'; g.reachLock = () => g.enemies[0];
  assert.equal(cast(g, 'kneecapper', now), true);
  const shot = g.projectiles.find((p: any) => p.kneecap); assert.ok(shot && shot.path === 'grenade' && shot.lob, 'a lobbed ball');
  const flight = shot.life; assert.ok(Math.abs(flight - kneecapFlight(Math.hypot(5, 0))) < 1e-9);
  let maxDrawn = 0; run(g, flight * .9, now, () => { const p = g.projectiles.find((q: any) => q.kneecap); if (p) maxDrawn = Math.max(maxDrawn, kneecapHeight(p.age / p.lobSpan)); });
  assert.ok(maxDrawn > KNEECAPPER.arc * .9, 'it reached the top of its arc');
  assert.equal(g.enemies[1].hp, 1e7, 'the foe in the path is flown over'); assert.equal(crippleStacks(g.enemies[1]), 0);
  run(g, .4, now);
  assert.ok(!g.projectiles.some((p: any) => p.kneecap), 'it landed');
  assert.ok(g.enemies[0].hp < 1e7 && g.enemies[2].hp < 1e7, 'the target and the foe beside it are struck');
  assert.equal(crippleStacks(g.enemies[0]), KNEECAPPER.stacks); assert.equal(crippleStacks(g.enemies[2]), KNEECAPPER.stacks);
  assert.equal(g.enemies[3].hp, 1e7); assert.equal(crippleStacks(g.enemies[3]), 0, 'outside the blast: untouched');
  // a boss takes all six (full strength on bosses), within its cap
  const b = arena({ boss: true, foes: [[3, 0]] }), bn = { t: 1000 }; cast(b, 'kneecapper', bn); run(b, 1, bn); assert.equal(crippleStacks(b.enemies[0]), Math.min(KNEECAPPER.stacks, CRIPPLE.stacks.boss));
  // with no foe it is lobbed `reach` ahead and bursts there
  const n = arena({ foes: [] }), nn = { t: 1000 }; cast(n, 'kneecapper', nn); const q = n.projectiles[0]; assert.ok(Math.abs(q.speed * q.life - KNEECAPPER.reach) < 1e-6);
});

test(`Kneecapper keeps up with Cinder Dart at equal level and stat (per cast and DPS within ${CRIPPLE_SPELL_PARITY.low}-${CRIPPLE_SPELL_PARITY.high})`, () => {
  const S = CRIPPLE_SPELL_PARITY.seconds;
  for (const [level, val] of [[10, 10], [30, 30], [60, 60]]) {
    const d1 = dealt('cinder-dart', 'Focus', val, level, 6, true), k1 = dealt('kneecapper', 'Finesse', val, level, 6, true);
    const d = dealt('cinder-dart', 'Focus', val, level, S, false), k = dealt('kneecapper', 'Finesse', val, level, S, false);
    const cast1 = k1.dealt / d1.dealt, dps = k.dealt / d.dealt;
    assert.ok(cast1 >= CRIPPLE_SPELL_PARITY.low && cast1 <= CRIPPLE_SPELL_PARITY.high, `level ${level}: per cast ${k1.dealt} vs ${d1.dealt} (${cast1.toFixed(2)})`);
    assert.ok(dps >= CRIPPLE_SPELL_PARITY.low && dps <= CRIPPLE_SPELL_PARITY.high, `level ${level}: DPS ${(k.dealt / S).toFixed(1)} vs ${(d.dealt / S).toFixed(1)} (${dps.toFixed(2)})`);
    assert.equal(k.casts, d.casts, 'the same cooldown');
  }
  // Tim, 2026-11-29: Cripple is full strength on bosses, so Kneecapper keeps the same band against one
  const db = dealt('cinder-dart', 'Focus', 30, 30, S, false, true), kb = dealt('kneecapper', 'Finesse', 30, 30, S, false, true), r = kb.dealt / db.dealt;
  assert.equal(CRIPPLE.stacks.boss, CRIPPLE.stacks.ordinary); assert.equal(CRIPPLE.share.boss, 1);
  assert.ok(r >= CRIPPLE_SPELL_PARITY.low && r <= CRIPPLE_SPELL_PARITY.high, `boss DPS ratio ${r.toFixed(2)}`);
});

test('Cripple Vortex: the cut is up to 5% by the foe\'s stacks, inside the aura only, and goes through the skill layer under its cap and the floor', () => {
  const g = arena({ foes: [[1.5, 0], [6, 0]] }), now = { t: 1000 }, [near, far] = g.enemies;
  assert.equal(g.vortexCut(near), 0, 'no aura: no cut');
  cast(g, 'cripple-vortex', now);
  assert.ok(inVortex(near, g.player.x + .5, g.player.y + .45) && !inVortex(far, g.player.x + .5, g.player.y + .45));
  g.crippleFoe(near, 99, 1); g.crippleFoe(far, 99, 1);
  assert.equal(crippleStacks(near), crippleCap(null));
  assert.ok(Math.abs(g.vortexCut(near) - CRIPPLE_VORTEX.cut) < 1e-12, 'the full 5% at the cap'); assert.equal(g.vortexCut(far), 0, 'outside the aura');
  near.cripple.n = crippleCap(null) / 2; assert.ok(Math.abs(g.vortexCut(near) - CRIPPLE_VORTEX.cut / 2) < 1e-12, 'linear below it');
  const boss: any = { x: 10, y: 10, hp: 10, boss: true }; g.crippleFoe(boss, 99, 1); assert.ok(Math.abs(g.vortexCut(boss) - CRIPPLE_VORTEX.cut) < 1e-12, 'a boss at its cap (the full cap, as an ordinary foe)');
  near.cripple.n = 99; assert.ok(vortexFoeCut(near) <= CRIPPLE_VORTEX.cut, 'never past 5%');
  // the layer: a 5% cut on top of a skill layer already at its cap adds nothing; the floor holds
  const s = g.save; assert.ok(Math.abs(damageTakenScale(s, false, undefined, .05) / damageTakenScale(s) - .95) < 1e-9, 'with nothing else in the skill layer: 5% less');
  const capped = { ...s, magicSkills: { ...s.magicSkills, active: { id: 'veil-guard', remaining: 3 }, learned: { 'veil-guard': 3 } } };
  assert.equal(skillReduction(capped, 1), DAMAGE_LAYERS.skillCap, 'summed under skillCap'); assert.ok(skillReduction(capped, .05) <= DAMAGE_LAYERS.skillCap);
  assert.ok(damageTakenScale(s, true, { damageReduction: 10 } as any, 1) >= DAMAGE_LAYERS.floor - 1e-12, 'the floor');
  assert.equal(skillReduction(s, NaN), skillReduction(s), 'an odd cut is no cut');
  // a real blow: a crippled foe inside hurts 5% less than the same foe outside the aura
  const hit = (inside: boolean) => { const h = arena({ foes: [[inside ? 1.5 : 6, 0]] }), t = { t: 1000 }; cast(h, 'cripple-vortex', t); h.crippleFoe(h.enemies[0], 99, 1); h.player.invulnerableUntil = 0; h.player.hp = 1e6; h.packHurt(h.enemies[0], 2000, {}, 5000); return 1e6 - h.player.hp; };
  const a = hit(true), b = hit(false); assert.ok(Math.abs(a / b - .95) < .002, `inside ${a}, outside ${b}`);
});

test('Cripple Vortex: it heals a share of the Cripple ticking inside, never past its cap a second; it trickles stacks of its own, modestly', () => {
  assert.equal(vortexHeal(null, 10, 100, 0), 0); const r: any = { healGiven: 0 };
  assert.ok(Math.abs(vortexHeal(r, 5, 1000, 0) - 5 * CRIPPLE_VORTEX.leech) < 1e-12);
  let got = 0; for (let i = 0; i < 50; i++) got += vortexHeal(r, 1e4, 1000, 500); assert.ok(got <= 1000 * CRIPPLE_VORTEX.healCap + 1e-9, 'the cap within a second');
  assert.ok(vortexHeal(r, 1e4, 1000, 1500) > 0, 'a new second, a new budget');
  // in the game: strong Cripple on foes inside, the Wayfarer low: each second's heal stays under the cap
  const g = arena({ foes: [[1, 0], [-1, 0], [0, 1.5]], maxHp: 400 }), now = { t: 1000 }; cast(g, 'cripple-vortex', now); g.player.hp = 10;
  for (const e of g.enemies) g.crippleFoe(e, 99, 50);
  let last = g.player.hp, worst = 0, start = now.t; run(g, 4, now, () => { for (const e of g.enemies) g.crippleFoe(e, 1, 50); if (now.t - start >= 1000) { worst = Math.max(worst, g.player.hp - last); last = g.player.hp; start = now.t; } });
  const cap = g.save.maxHp * CRIPPLE_VORTEX.healCap; assert.ok(g.player.hp > 10, 'it heals'); assert.ok(worst > cap * .5 && worst <= cap + 1e-6, `at most ${cap} a second (${worst})`);
  // weak Cripple: the heal is the leech share of what ticked
  const w = arena({ foes: [[1, 0]], maxHp: 1e5 }), wn = { t: 1000 }; cast(w, 'cripple-vortex', wn); w.player.hp = 10; w.crippleFoe(w.enemies[0], 10, .2); w.crippleVortex.power = .2; w.crippleVortex.trickle = w.crippleVortex.every = 99; // a weak trickle too, so the cap never binds; 2026-12-05: and no pulse, whose blow is not Cripple
  const before = w.enemies[0].hp, hp0 = w.player.hp; run(w, 2, wn); const ticked = before - w.enemies[0].hp;
  assert.ok(Math.abs((w.player.hp - hp0) - ticked * CRIPPLE_VORTEX.leech) < 1e-6, `leech ${(w.player.hp - hp0)} of ${ticked}`);
  // the trickle: one stack every `every` seconds on a foe inside, none outside
  const t = arena({ foes: [[1, 0], [6, 0]] }), tn = { t: 1000 }; cast(t, 'cripple-vortex', tn); run(t, CRIPPLE_VORTEX.trickle.every * 2.5, tn);
  assert.equal(crippleStacks(t.enemies[0]), 3 * CRIPPLE_VORTEX.trickle.stacks, 'one at once, then one every 2 s'); assert.equal(crippleStacks(t.enemies[1]), 0);
  assert.ok(CRIPPLE_VORTEX.trickle.stacks < KNEECAPPER.stacks, 'one stack a pulse where Kneecapper lays six at once'); // 2026-12-05: its stacks were weaker than Kneecapper's; the boost (perStack .025 -> .075) makes each stronger, the build stays gentler
});

test('Cripple Vortex follows the Wayfarer, lasts its duration, renews on a recast and resumes exactly with its time left', () => {
  const g = arena({ foes: [[1, 0], [8, 0]] }), now = { t: 1000 }; cast(g, 'cripple-vortex', now);
  assert.equal(g.spellBuffLeft('cripple-vortex'), 1);
  run(g, DT * 2, now); assert.equal(crippleStacks(g.enemies[0]), 1, 'the first stack at once'); g.crippleFoe(g.enemies[1], 99, 1); assert.equal(g.vortexCut(g.enemies[1]), 0); // 2026-12-05: DT * 2, the first pulse lands the frame after the cast
  g.player.x = 17; assert.ok(g.vortexCut(g.enemies[1]) > 0, 'the aura went with her'); assert.equal(g.vortexCut(g.enemies[0]), 0);
  run(g, 2.1, now); assert.equal(crippleStacks(g.enemies[0]), 1, 'the foe she left keeps only the stack it caught at the cast');
  g.player.x = 10; run(g, 3, now);
  const left = g.crippleVortex.left; assert.ok(Math.abs(left - (CRIPPLE_VORTEX.duration - 5.1 - DT * 2)) < .05);
  // exact resume: through the save and a fresh Game
  const text = serializeSave(g.exportSnapshot(now.t)), back: any = deserializeSave(text);
  assert.ok(Math.abs(back.session.playerRuntime.crippleVortex.left - left) < 1e-9); assert.equal(back.session.playerRuntime.crippleVortex.healGiven, undefined, 'the heal budget is not saved');
  const h: any = new Game(back, now.t); assert.ok(h.crippleVortex && Math.abs(h.crippleVortex.left - left) < 1e-9, 'resumed with its time left'); assert.equal(h.crippleVortex.power, g.crippleVortex.power);
  // a recast once the cooldown is over renews it; then it ends after its full duration
  run(g, CRIPPLE_VORTEX.cooldown - 5.1 + .1, now); const before = g.crippleVortex.left; assert.equal(cast(g, 'cripple-vortex', now), true); assert.ok(g.crippleVortex.left > before && g.crippleVortex.left === CRIPPLE_VORTEX.duration, 'renewed, not stacked');
  run(g, CRIPPLE_VORTEX.duration + .1, now); assert.equal(g.crippleVortex, null, 'it unwinds'); assert.equal(g.spellBuffLeft('cripple-vortex'), 0);
  // a fall ends it
  const d = arena(), dn = { t: 1000 }; cast(d, 'cripple-vortex', dn); d.player.hp = 0; d.update(DT, idle, dn.t + 33); assert.equal(d.crippleVortex, null);
});

test('slots A-D cast both spells; they are free (Tim 2026-11-29: a cooldown only), so no stamina label and none spent', () => {
  for (const slot of SLOTS) for (const id of ['cripple-vortex', 'kneecapper']) {
    const g = arena({ foes: [[2, 0]] }), now = { t: 2000 }; g.lastUpdateNow = now.t; ensureSlots(g.save);
    assert.equal(setSlot(g.save, slot, `spell:${id}`).ok, true); assert.equal(SPELLS[id].stamina, 0);
    const ready = actionReadiness(g, now.t)[SLOT_ACTIONS[slot]]; assert.equal(ready.staCost, undefined); assert.notEqual(ready.available, false);
    g.player.stamina = 0; assert.notEqual(actionReadiness(g, now.t)[SLOT_ACTIONS[slot]].available, false, 'castable with no stamina');
    const consume = (a: string) => a === SLOT_ACTIONS[slot];
    g.update(DT, { state: { x: 0, y: 0 }, consume, held: () => false, reset() {} }, now.t);
    assert.ok(g.save.magicSkills.cooldowns[`spell:${id}`] > 0, `${id} cast from ${slot}`); assert.ok(g.player.stamina >= 0, 'no stamina spent');
    assert.equal(g.player.castVisual?.spellKind, id); assert.equal(slotReadiness(g.save, slot).duration, SPELLS[id].cooldown);
  }
});

test('save: nothing new to learn (the spells open with Infinite III); slots holding them and the aura\'s record survive migration, normalised', () => {
  const s: any = freshSave(); s.seed = 'MIGRATE'; s.perception.aperture = 3255; ensureSlots(s); setSlot(s, 'a', 'spell:kneecapper'); setSlot(s, 'b', 'spell:cripple-vortex');
  s.session.playerRuntime = { crippleVortex: { v: 1, left: 4.5, dur: 12, trickle: .7, power: 3, mine: 'kept' } };
  const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(m.magicSkills.slots.a, 'spell:kneecapper'); assert.equal(m.magicSkills.slots.b, 'spell:cripple-vortex'); assert.equal(m.version, 14, 'schema 14');
  const g: any = new Game(m, 0); assert.ok(Math.abs(g.crippleVortex.left - 4.5) < 1e-12); assert.equal(g.crippleVortex.mine, 'kept', 'unknown fields kept');
  // odd records: dropped or bounded; a newer record is kept opaque
  assert.equal(normalizeVortex(null), null); assert.equal(normalizeVortex({ v: 1, left: 0 }), null); assert.equal(normalizeVortex({ v: 1, left: NaN }), null); assert.equal(normalizeVortex({ v: 2, left: 3 }), null);
  const odd = normalizeVortex({ v: 1, left: 1e9, dur: 1e9, trickle: -4, power: 1e12 }); assert.ok(odd.left <= odd.dur && odd.trickle >= 0 && odd.power <= CRIPPLE_VORTEX.maxPower && Number.isFinite(odd.left) && odd.radius === CRIPPLE_VORTEX.radius);
  assert.deepEqual(Object.keys(savedVortex({ v: 1, left: 2, dur: 12, trickle: 1, power: 2, healSec: 4, healGiven: 3 })).sort(), ['dur', 'left', 'power', 'radius', 'trickle', 'v']);
  const n: any = freshSave(); n.seed = 'NEWER'; n.session.playerRuntime = { crippleVortex: { v: 9, future: true } }; const ng: any = new Game(migrateSave(JSON.parse(JSON.stringify(n))), 0); assert.equal(ng.crippleVortex, null);
  assert.deepEqual(ng.exportSnapshot(0).session.playerRuntime.crippleVortex, { v: 9, future: true }, 'a newer record kept as it was');
  // a fresh save and an old one without these fields read the same
  const old: any = migrateSave(JSON.parse(JSON.stringify(freshSave()))); assert.ok(!old.session?.playerRuntime?.crippleVortex);
});

test('stress: every spell cast every frame with cooldowns wiped for 60 s beside the Cripple spells: no NaN, nothing unbounded', () => {
  const g = arena({ foes: [[1.5, 0], [-1.5, 0], [0, 2], [3, 3], [5, 0]], damage: 4 }), ids = Object.keys(SPELLS); let t = 1000, maxFx = 0, maxShots = 0;
  g.player.invulnerableUntil = 0;
  for (let f = 0; f < 60 * 30; f++) {
    t += 1000 / 30; g.lastUpdateNow = t; g.save.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; g.player.stamina = g.save.maxStamina; g.player.hp = Math.max(g.player.hp, 50);
    for (const e of g.enemies) if (e.dead || e.hp < 1000) Object.assign(e, { dead: false, hp: 50000 });
    for (const id of ['kneecapper', 'cripple-vortex', ids[f % ids.length]]) { try { g.castSpell(id); } catch (err: any) { assert.fail(`${id}: ${err.message}`); } }
    g.update(1 / 30, idle, t);
    maxFx = Math.max(maxFx, g.effects.length); maxShots = Math.max(maxShots, g.projectiles.length);
    assert.ok(Number.isFinite(g.player.hp) && Number.isFinite(g.player.stamina), `frame ${f}`);
    for (const e of g.enemies) { assert.ok(Number.isFinite(e.hp), `foe hp, frame ${f}`); assert.ok(crippleStacks(e) <= crippleCap(null)); if (e.cripple) assert.ok(Number.isFinite(e.cripple.power) && e.cripple.power <= CRIPPLE.maxPower); }
    if (g.crippleVortex) assert.ok(Number.isFinite(g.crippleVortex.left) && g.crippleVortex.left <= CRIPPLE_VORTEX.duration);
  }
  assert.ok(maxFx < 400 && maxShots < 400, `bounded: ${maxFx} effects, ${maxShots} shots`);
});
