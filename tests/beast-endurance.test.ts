// Beast endurance (Tim, 2026-11-29, after Beast Torment): "tanks should stand out more", and "it should still be a 2–3 minute fight
// where you have to dodge... they should have enough health to soak up damage for a little while. If you can pound them down quickly
// that's fine." The average build the beasts read (stages.ts BEAST_THREAT.reference) is half damage, a quarter Vigor and a quarter
// Resolve, so a tank (two thirds Vigor, a third Resolve, heavier armour) takes about twice the average's heavy blows; every beast's
// health is `endurance` times what it was, with its own gentler tier by ring (BEAST_THREAT.health).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, damageTakenScale, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { BEAST_THREAT, beastHealthTier, beastTorment, beastThreatReference, statPointTotal } from '../src/stages.ts';
import { WORLD_BEASTS, tuneWorldBeast } from '../src/world-beasts.ts';
import { createCombatant } from '../src/combat.ts';
import { ATTACK_MODULES, BOSS_PACE, MONSTER_PACK, tuneGatePredator, gateRevenantVitals } from '../src/monster-pack.ts';
import { STALKER } from '../src/stalker.ts';

const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const SALVAGE = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady' }, FISTS = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', property: 'brawler' };
// A Wayfarer of `points` stat points: `dmg` of them in the weapon's stat (Focus for the Salvage Blade, Might for the Iron Fists), then
// Vigor and Resolve, with the gear and Aperture the reference expects at that total.
function wayfarer(points, [d, v, r], { armour = 1, veil = false, weapon = SALVAGE, stat = 'Focus' } = {}) {
  const [level, power, arm, aperture] = STAGE[points], s = freshSave(); s.seed = 'ENDURANCE'; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1, Vigor: 1 + V, Resolve: 1 + R }; s.stats[stat] += D;
  s.equipment.primary = { ...weapon, power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: Math.round(arm * armour) };
  if (veil) { s.magicSkills.learned = { 'veil-guard': 3 }; s.magicSkills.active = { id: 'veil-guard', remaining: 999 }; }
  s.maxHp = s.hp = characterStats(s).maxHp; return s;
}
const AVERAGE = [.5, .25, .25], TANK = [0, 2 / 3, 1 / 3], GLASS = [1, 0, 0], DAMAGE = [.7, .3, 0];
const beast = (s, id, ring = 15) => regionalScale(tuneWorldBeast(createCombatant(WORLD_BEASTS[id].kind, 0, 0, true, []), s, id, characterStats(s)), regionalThreat(ring, 0));
const heaviest = (id) => Math.max(...[...MONSTER_PACK[WORLD_BEASTS[id].kind].attacks, ...(MONSTER_PACK[WORLD_BEASTS[id].kind].bossAttacks || [])].map((a) => ATTACK_MODULES[a]?.damage || 0).filter((w) => w < 2));
const heavyBlows = (s, c, w) => Math.ceil(s.maxHp / Math.max(1, Math.ceil(c.damage * w * BOSS_PACE.damage * damageTakenScale(s, false, characterStats(s)))));
const HEAVY = ['crimsonTyrant', 'doomChaser', 'lightningGiant', 'briarStag', 'tremorWorm', 'wildStego', 'earthApato', 'spinoRex'];

test('the reference is an average build of half damage, a quarter Vigor and a quarter Resolve; endurance and the health tier are data', () => {
  assert.equal(BEAST_THREAT.version, 5); /* full-build health (2026-11-29); beast trim (2026-11-30) */ assert.equal(BEAST_THREAT.gateVersion, 2); assert.equal(BEAST_THREAT.lethality, 1.35); assert.equal(BEAST_THREAT.endurance, 8 / 3); /* beast trim (2026-11-30): 4 → 8/3, a third off */
  for (const points of [20, 110, 460, 900]) { const s = wayfarer(points, AVERAGE, { weapon: FISTS, stat: 'Might' }), row = BEAST_THREAT.reference.find((r) => r[0] === points);
    assert.ok(Math.abs(s.maxHp - row[2]) <= 1, `${points}: ${s.maxHp} vs ${row[2]}`); assert.ok(Math.abs(characterStats(s).damageReduction - row[3]) < .002); }
  assert.equal(beastHealthTier(0), 1); assert.equal(beastHealthTier(100), 1); assert.equal(beastHealthTier(190), 1.3); assert.equal(beastHealthTier(1000), 2.4);
  for (let r = 0; r < 1400; r += 41) { assert.ok(beastHealthTier(r + 41) >= beastHealthTier(r)); assert.ok(beastHealthTier(r) <= beastTorment(r), 'health rises more gently than the blows'); }
});

test('a tank takes about twice the heavy blows of the average build, Veil Guard more again; the average dies on the third; a glass build on the first or second', () => {
  for (const ring of [15, 190]) for (const points of [110, 460, 900]) {
    const avg = wayfarer(points, AVERAGE), tank = wayfarer(points, TANK, { armour: 1.5 }), veil = wayfarer(points, TANK, { armour: 1.5, veil: true }), glass = wayfarer(points, GLASS, { armour: 1 / 3 });
    for (const id of HEAVY) {
      const w = heaviest(id), a = heavyBlows(avg, beast(avg, id, ring), w), t = heavyBlows(tank, beast(tank, id, ring), w), v = heavyBlows(veil, beast(veil, id, ring), w), g = heavyBlows(glass, beast(glass, id, ring), w);
      if (ring === 15) assert.ok(a >= 3 && a <= 4, `${points} ${id}: the average takes ${a} heavy blows`); else assert.ok(a >= 2 && a <= 3, `${points} ${id} ring 190: ${a}`);
      assert.ok(t >= 2 * a - 1 && t <= 3 * a, `${points} ${id} ring ${ring}: a tank takes ${t} against the average's ${a}`);
      assert.ok(v > t, `${points} ${id}: Veil Guard on top (${v} vs ${t})`); assert.ok(g <= 2, `${points} ${id}: glass ${g}`);
    }
  }
});

test('every beast\'s health carries endurance and the ring\'s health tier; the Stalker\'s too', () => {
  const s = wayfarer(110, AVERAGE), st = characterStats(s);
  for (const ring of [15, 150, 190, 600]) { const near = beast(s, 'lightningGiant', 15), far = beast(s, 'lightningGiant', ring); assert.equal(far.maxHp, Math.round(near.maxHp * beastHealthTier(ring))); }
  const g = new Game(s, 0); g.rx = 10; g.ry = 0; g.loadArea('overworld', false); const c = g.spawnStalker({ x: 16, y: 16 }, false, 0); assert.ok(c, 'it comes out');
  const rev = tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), s, st);
  assert.equal(c.maxHp, Math.max(1, Math.round(gateRevenantVitals(s, st, true).hp * BEAST_THREAT.endurance * STALKER.vitals.hpShare)), 'half an enduring Revenant, built from the full-build strike');
  const plain = tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), s, st); assert.equal(plain.maxHp, rev.maxHp, 'the Gate Revenant itself is unchanged');
});

// A stand-and-swing duel in the open (as tests/wild-stego.test.ts stegoDuel), tapping the weapon.
const weaponShare = (s) => { const r = beastThreatReference(statPointTotal(s)); return r.hit / r.strike; };
function duel(save, id, max = 300) {
  const g = new Game(JSON.parse(JSON.stringify(save)), 0); g.rx = 9; g.ry = 3; g.loadArea('overworld'); const st = characterStats(g.save), p = g.player;
  g.enemies = []; const b = tuneWorldBeast(createCombatant(WORLD_BEASTS[id].kind, p.x + 4, p.y, true, []), g.save, id, st); Object.assign(b, { id: 'duel', aggro: true }); b.maxHp = b.hp = Math.round(b.maxHp * weaponShare(g.save)); /* full-build health (2026-11-29): beast health is set for an average FULL build; this Wayfarer swings its weapon alone, so the beast keeps the share a weapon brings (BEAST_THREAT.reference hit / strike) */ delete b.worldBeast;
  if (id === 'wildStego') b.packAttacks = b.packAttacks.filter((a) => a !== 'stegoTreeClub' && a !== 'stegoBreach'); g.enemies.push(b);
  let now = 1000, t = 0;
  for (; t < max && !b.dead && b.hp > 0; t += 1 / 30) { now += 1000 / 30; const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    g.update(1 / 30, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); p.hp = g.save.maxHp; p.invulnerableUntil = 0; }
  return { t, dead: b.dead || b.hp <= 0 };
}
test('an average build stands and swings for about a minute to fell a beast (a minute and a half before the 2026-11-30 trim); a damage build sooner', { timeout: 600000 }, () => {
  for (const points of [110, 460]) {
    const avg = duel(wayfarer(points, AVERAGE), 'wildStego'), dmg = duel(wayfarer(points, DAMAGE), 'wildStego');
    assert.ok(avg.dead && avg.t > 40 && avg.t < 90, /* beast trim (2026-11-30): health x2/3 (was 60–130 s) */ `${points}: the average build ${avg.t.toFixed(1)} s`);
    assert.ok(dmg.dead && dmg.t < avg.t, `${points}: a damage build ${dmg.t.toFixed(1)} s against ${avg.t.toFixed(1)} s`);
  }
});
