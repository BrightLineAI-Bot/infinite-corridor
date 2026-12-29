// The Boss Forge statuses retuned (Tim, 2026-12-29): the Silk Coating builds Encumbered; Void Rounds Fracture the foe (bosses
// too) and pierce a braced guard, apart from the round damage cap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { BOSS_MATERIALS } from '../src/boss-skins.ts';
import { HELMET_MATERIALS } from '../src/boss-helmet-looks.ts';
import { COATINGS, ROUND_TEXT, ensureBossForge, craftForge, applyCoat, applyRoundStatus, fractureFoe } from '../src/boss-forge.ts';
import { ROUND_KINDS, ROUND_KIND_IDS, ROUND_DAMAGE_MAX, roundDamage, tagRound } from '../src/tool-forms.ts';
import { ENCUMBERED, encumberedLeft, pullMeterOf, vulnScale, fractureTaken } from '../src/hit-cast-passives.ts';

const journey = () => { const s: any = freshSave(); s.seed = 'FORGE-STATUSES'; s.explored['400,320'] = true; ensureBossForge(s);
  Object.assign(s.materials, { cinderIron: 999, lumenDust: 999, wood: 999, stone: 999 }); for (const k of [...Object.keys(BOSS_MATERIALS), ...Object.keys(HELMET_MATERIALS)]) s.materials[k] = 99;
  s.codex.kills = Object.fromEntries([...Object.values(BOSS_MATERIALS).map((m: any) => m.boss), ...Object.values(HELMET_MATERIALS).map((m: any) => m.beast)].map((b) => [b, 9])); return s; };
const foe = (x = 12, y = 10, extra = {}) => Object.assign(createCombatant('rootBrute', x, y), { id: `f${x},${y}`, hp: 500, maxHp: 500 }, extra);
const F = ROUND_KINDS.void.void.fracture;

test('Silk Coating: each coated melee hit fills the Encumbered meter by its share of the health taken, to the threshold', () => {
  const C = COATINGS.silk; assert.ok(C.encumber.share > 0 && C.slow.factor > .8, 'Encumbered is the effect; only a light slow is kept');
  const s = journey(); assert.equal(craftForge(s, 'silk-coating').ok, true); const g: any = new Game(s, 0), e: any = foe(); g.enemies = [e];
  const th = e.maxHp * ENCUMBERED.threshold.share * ENCUMBERED.threshold.factor.ordinary, hit = 20, need = Math.ceil(th / (hit * C.encumber.share * ENCUMBERED.gain));
  for (let i = 1; i < need; i++) { g.landHit(e, hit, 1000 + i, 'melee'); assert.equal(encumberedLeft(e), 0, `not yet at hit ${i}`); }
  assert.ok(Math.abs(pullMeterOf(e) - (need - 1) * hit * C.encumber.share / th) < 1e-9, 'the meter, a pull\'s worth a hit');
  g.landHit(e, hit, 1000 + need, 'melee'); assert.ok(encumberedLeft(e) > 0, `Encumbered at hit ${need}`); assert.equal(s.bossForge.coat.hits, C.hits - need);
  assert.ok(e.glyphSlow && e.glyphSlow.factor === C.slow.factor, 'and the light slow');
  // a boss too, at its lower class threshold; a tool shot never builds it through the coating
  const b: any = foe(14, 10, { boss: true, name: 'Test Boss' }); g.enemies.push(b);
  g.landHit(b, hit, 2000, { glyphHost: 'tool', damage: 5 }); assert.equal(pullMeterOf(b), 0, 'a tool shot: no coating');
  for (let i = 0; i < 40 && !encumberedLeft(b); i++) g.landHit(b, hit, 2001 + i, 'melee'); assert.ok(encumberedLeft(b) > 0, 'a boss is Encumbered too');
  assert.match(COATINGS.silk.text, /Encumbered/);
});

test('Void Rounds: each hit Fractures the foe, to its cracks cap, for its window; bosses at their share', () => {
  const world = { enemies: [] as any[] }, e: any = foe();
  assert.equal(fractureTaken(e, 0), 0); assert.equal(vulnScale(e, 0), 1);
  for (let i = 1; i <= F.max + 2; i++) { assert.equal(applyRoundStatus(e, { round: 'void' }, 1000 * i, null, world, 20), 'fracture'); assert.equal(e.fracture.n, Math.min(F.max, i)); }
  const now = 1000 * (F.max + 2); assert.ok(Math.abs(fractureTaken(e, now) - F.max * F.taken) < 1e-12); assert.ok(Math.abs(vulnScale(e, now) - (1 + F.max * F.taken)) < 1e-12);
  assert.equal(fractureTaken(e, now + F.ms), 0, 'the window closes'); assert.equal(vulnScale(e, now + F.ms), 1);
  applyRoundStatus(e, { round: 'void' }, now + F.ms + 1, null, world, 20); assert.equal(e.fracture.n, 1, 'a lapsed Fracture starts again at one crack');
  const mark = e.fracture; applyRoundStatus(e, { round: 'void' }, now + F.ms + 2, null, world, 20); assert.equal(e.fracture, mark, 'one object a foe, reused');
  const b: any = foe(14, 10, { boss: true }); applyRoundStatus(b, { round: 'void' }, 0, 'boss', world, 20);
  assert.ok(Math.abs(fractureTaken(b, 1) - F.taken * F.bossShare) < 1e-12, 'a boss takes its share');
  const dead: any = foe(16, 10, { dead: true }); assert.equal(fractureFoe(dead, 0), 0); assert.equal(dead.fracture, undefined);
  assert.match(ROUND_TEXT.void, /Fracture/); assert.ok(!/NaN|undefined/.test(ROUND_TEXT.void), ROUND_TEXT.void);
});

test('Void\'s pierce works on a boss in play: a Fractured boss takes more from every hit, beside the round cap', () => {
  const s = journey(), g: any = new Game(s, 0), b: any = foe(12, 10, { boss: true, name: 'Test Boss', hp: 5000, maxHp: 5000 }); g.enemies = [b];
  const plain = () => { const before = b.hp; g.landHit(b, 100, 500, null); return before - b.hp; };
  const base = plain(); // anything else that adds to a hit (none in a fresh journey)
  for (let i = 0; i < F.max; i++) applyRoundStatus(b, { round: 'void' }, 1000 + i, 'boss', g.forgeWorld(), 100);
  const before = b.hp; g.landHit(b, 100, 1100, null); const extra = before - b.hp - base;
  assert.equal(extra, Math.round(100 * F.max * F.taken * F.bossShare), 'the cracks let more of the hit through');
  // the cap on a round's own multiplier still holds, and Void's is 1: its pierce is apart from it
  for (const k of ROUND_KIND_IDS) assert.ok(roundDamage(k) <= ROUND_DAMAGE_MAX, k); assert.equal(ROUND_DAMAGE_MAX, 1.15); assert.equal(roundDamage('void'), 1);
  const shot: any = { damage: 40, pierce: 0 }; tagRound(shot, 'void'); assert.equal(shot.damage, 40, 'tagging a Void round never raises its damage');
});

test('60 s of Void hits and Silk hits every frame on one foe and one boss: finite, bounded, no growth', () => {
  const s = journey(); craftForge(s, 'silk-coating'); const g: any = new Game(s, 0), e: any = foe(), b: any = foe(14, 10, { boss: true, hp: 1e7, maxHp: 1e7 }); e.hp = e.maxHp = 1e7; g.enemies = [e, b];
  for (let t = 0; t < 60000; t += 16) for (const q of [e, b]) {
    applyRoundStatus(q, { round: 'void', roundSeq: t }, t, q.boss ? 'boss' : null, g.forgeWorld(), 30);
    if (!s.bossForge.coat) craftForge(s, 'silk-coating'); applyCoat(s, q, 30, t, q.boss ? 'boss' : null, g.forgeWorld());
    assert.ok(Number.isFinite(vulnScale(q, t)) && q.fracture.n <= F.max && Number.isFinite(pullMeterOf(q)));
  }
  assert.deepEqual(Object.keys(e.fracture).sort(), ['n', 'per', 'until']);
});
