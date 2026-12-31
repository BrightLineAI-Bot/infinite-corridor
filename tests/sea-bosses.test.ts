// Sea bosses at twice a Margin Warden's health and a warden's blow (Tim, 2026-12-30: "They scale like the Margin Wardens...
// two times the Margin Wardens"; then "bring down the one shots... so they hit about as hard as a warden"). sea-creatures.ts SEA_BOSS_POWER; game.ts tuneSeaBoss and tuneSeaSummon.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateRegion, regionalThreat, regionalThreatAtRing } from '../src/world.ts';
import { applyLandscape, biomeFor } from '../src/landscape.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { createCombatant } from '../src/combat.ts';
import { tuneGatePredator } from '../src/monster-pack.ts';
import { beastThreatReference, statPointTotal, THREAT_SIGIL, threatMax } from '../src/stages.ts';
import { RULES as MARGIN_RULES } from '../src/marginalia.ts';
import { tyrantVisit } from '../src/tyrant-hunt.ts';
import { SEA_CREATURES, SEA_BOSS_POWER, seaBossVitals, seaSpawns, seaCombatantFields, updateSeaCreature, tentacleHealth, gripBreak } from '../src/sea-creatures.ts';

const SEED = 'LANDTEST';
const BOSSES = ['tyrantMosasaur', 'undertowLeviathan', 'reefKraken', 'abyssalKraken', 'stormkraken', 'elderWyrm'];
const section = (rx, ry) => { const m = generateRegion(SEED, rx, ry); applyLandscape(m, SEED, rx, ry, {}); return m; };
const revenant = (s) => tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), s, characterStats(s));
const creature = (kind, x = 16, y = 11) => Object.assign(createCombatant('ashling', x, y, false, []), { id: `lev-${kind}-t`, kind, variantId: `${kind}:common`, meleePatterns: [], tentacles: 0 }, seaCombatantFields(kind));
function save(level = 30, points = 120) { const s = freshSave(); s.seed = SEED; s.level = level; s.stats = { Might: 1 + points / 2, Finesse: 1, Focus: 1, Vigor: 1 + points / 4, Resolve: 1 + points / 4 }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function at(s, rx, ry = 0) { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; }
const sw = (n) => { const hits = [], w = { player: { x: 16, y: 16 }, hits, water: () => true, hurt: (d, e) => hits.push(d), pull() {}, summon() {}, tentacles: () => 0, ink() {}, ownerDead: () => false }; return w; };
function runUntilHit(e, w, secs = 20) { for (let t = 0; t < secs && !w.hits.length; t += 1 / 30) { updateSeaCreature(e, w, 1 / 30); if (e.sea.phase === 'hold') w.player = { x: e.x + .5, y: e.y }; } return w.hits; }

test('SEA_BOSS_POWER: twice a Margin Warden\'s health of the Gate Revenant and its blow, rows averaging about one, every boss and nothing else', () => {
  assert.equal(SEA_BOSS_POWER.seaRef.hpShare, 2 * MARGIN_RULES.warden.revenantShare, 'twice a warden\'s health'); assert.equal(SEA_BOSS_POWER.seaRef.blowShare, MARGIN_RULES.warden.revenantShare, 'a warden\'s blow');
  assert.deepEqual(Object.keys(SEA_BOSS_POWER.kinds).sort(), [...BOSSES].sort());
  for (const k of BOSSES) assert.ok(SEA_CREATURES[k].boss, k);
  const rows = Object.values(SEA_BOSS_POWER.kinds), mean = (f) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
  assert.ok(Math.abs(mean((r) => r.hp) - 1) <= .1 && Math.abs(mean((r) => r.blow) - 1) <= .1, 'rows average about one');
  assert.ok(Object.isFrozen(SEA_BOSS_POWER) && Object.isFrozen(SEA_BOSS_POWER.kinds.tyrantMosasaur));
  assert.equal(seaBossVitals('greywhale', { maxHp: 100, damage: 10 }), null, 'the Greywhale is no boss');
  assert.deepEqual(seaBossVitals('reefKraken', { maxHp: 1000, damage: 100 }), { hp: 1000, damage: 40 });
});

test('tuned as a Margin Warden is: the Gate Revenant for this Wayfarer, then the region (no beast ramp) at rings 7, 60, 120 and 1106', () => {
  const s = save();
  for (const ring of [7, 60, 120, 1106]) {
    const g = at(s, ring), rev = revenant(s), q = regionalThreat(ring, 0);
    // A Margin Warden here, as the game makes one (createEnemyFromSpawn, then its region).
    const warden = g.scaleToRegion(g.createEnemyFromSpawn({ id: `warden-${ring}`, kind: 'gravitantBell', x: 10, y: 10, marginWarden: true, traits: [] }));
    for (const k of BOSSES) {
      const c = g.tuneSeaBoss(creature(k)), row = SEA_BOSS_POWER.kinds[k];
      assert.equal(c.maxHp, Math.round(Math.round(rev.maxHp * row.hp) * q.hpMultiplier), `${k} health at ring ${ring}`);
      assert.equal(c.damage, Math.round(Math.round(rev.damage * .5 * row.blow) * q.damageMultiplier), `${k} blow at ring ${ring}`);
      assert.equal(c.hp, c.maxHp); assert.equal(c.threatRing, ring); assert.equal(c.seaBossTuned, SEA_BOSS_POWER.version); assert.equal(c.sea.lastHp, c.hp);
    }
    const kraken = g.tuneSeaBoss(creature('reefKraken'));
    assert.ok(Math.abs(kraken.maxHp / warden.maxHp - 2) < .01, `a kraken is twice the warden's health at ring ${ring}: ${kraken.maxHp} vs ${warden.maxHp}`);
    assert.ok(Math.abs(g.tuneSeaBoss(creature('elderWyrm')).damage / warden.damage - 1) < .02, `the Elder Wyrm strikes as a warden does at ring ${ring}`);
  }
  const g = at(s, 3), c = g.tuneSeaBoss(creature('greywhale'));
  assert.equal(c.maxHp, SEA_CREATURES.greywhale.hp, 'ordinary sea creatures are left to their region'); assert.equal(c.seaBossTuned, undefined);
});

test('in the game a leviathan spawns tuned, and scaleFresh leaves it be; ordinary sea creatures take their region', () => {
  let found = null;
  for (let ry = -40; ry <= 40 && !found; ry++) for (let rx = -40; rx <= 40 && !found; rx++) if (biomeFor(SEED, rx, ry) === 'sea') { const sp = seaSpawns(section(rx, ry), SEED, rx, ry), q = sp.find((z) => z.kind === 'reefKraken'); if (q && sp.some((z) => !SEA_CREATURES[z.kind].leviathan)) found = { rx, ry, q }; }
  assert.ok(found);
  const s = save(), g = at(s, found.rx, found.ry), k = g.enemies.find((e) => e.id === found.q.id), rev = revenant(s), q = regionalThreat(found.rx, found.ry);
  assert.equal(k.maxHp, Math.round(rev.maxHp * q.hpMultiplier)); assert.equal(k.damage, Math.round(Math.round(rev.damage * .5 * .8) * q.damageMultiplier));
  const small = g.enemies.find((e) => e.seaKind && !SEA_CREATURES[e.seaKind].leviathan), probe = regionalScale(creature(small.seaKind), q);
  assert.equal(small.damage, probe.damage); assert.equal(small.maxHp, probe.maxHp); assert.equal(small.seaBossTuned, undefined);
});

test('every blow is the creature\'s own scaled damage, bosses and ordinary creatures alike', () => {
  for (const kind of ['lanceeel', 'ringcoil', 'sinewake', 'breachfin', 'mireLeech', 'bogLurker', 'grottoEel', 'angler', 'abyssalBeast', 'tyrantMosasaur', 'undertowLeviathan', 'abyssalKraken', 'elderWyrm', 'tentacle']) {
    const e = creature(kind, 13, 16); e.damage = 4321;
    if (kind === 'ringcoil') e.sea.r = 1; if (kind === 'angler' || kind === 'bogLurker' || kind === 'tentacle') { e.x = 15.5; }
    const hits = runUntilHit(e, sw());
    assert.ok(hits.length >= 1, `${kind} struck`); assert.equal(hits[0], 4321, `${kind} deals e.damage`);
  }
  const whale = creature('greywhale', 15, 16); whale.damage = 777; whale.sea.angry = true; assert.equal(runUntilHit(whale, sw())[0], 777, 'the Greywhale too');
});

test('the Abyssal Kraken\'s grip breaks at the table\'s share of its health', () => {
  const d = SEA_CREATURES.abyssalKraken, e = creature('abyssalKraken', 14, 16); e.maxHp = e.hp = 300000;
  assert.equal(gripBreak(e, d), d.breakAt * 1000);
  const w = sw(); w.player = { x: 15, y: 16 };
  for (let i = 0; i < 200 && e.sea.phase !== 'hold'; i++) updateSeaCreature(e, w, 1 / 30);
  assert.equal(e.sea.phase, 'hold');
  e.hp -= d.breakAt * 1000 - 1; updateSeaCreature(e, w, 1 / 30); assert.equal(e.sea.phase, 'hold', 'not yet');
  e.hp -= 2; updateSeaCreature(e, w, 1 / 30); assert.notEqual(e.sea.phase, 'hold', 'broken');
  assert.equal(gripBreak({}, d), d.breakAt, 'the table\'s own for an untuned kraken');
});

test('a tentacle strikes with its kraken\'s blow and falls to one or two reference strikes', () => {
  const s = save(), g = at(s, 400), k = g.tuneSeaBoss(creature('reefKraken')), t = g.tuneSeaSummon(creature('tentacle'), k), strike = beastThreatReference(statPointTotal(s)).strike;
  assert.equal(t.damage, k.damage); assert.equal(t.maxHp, tentacleHealth(strike)); assert.equal(t.maxHp, Math.round(strike * SEA_BOSS_POWER.tentacle.strikes));
  assert.ok(SEA_BOSS_POWER.tentacle.strikes >= 1 && SEA_BOSS_POWER.tentacle.strikes <= 2); assert.equal(t.seaBossTuned, SEA_BOSS_POWER.version);
  const raw = g.tuneSeaSummon(creature('tentacle'), creature('reefKraken')); assert.equal(raw.maxHp, SEA_CREATURES.tentacle.hp, 'an untuned kraken\'s limb keeps the table');
});

test('the rising Tyrant is tuned as a Tyrant Mosasaur met at sea', () => {
  const s = save(), g = at(s, 300); for (const t of g.map.tiles) Object.assign(t, { kind: 'deepOcean', blocked: true });
  g.player.x = 16; g.player.y = 16; g.tyrantVisit = tyrantVisit(g.rx, g.ry);
  const c = g.riseTyrant(), want = g.tuneSeaBoss(creature('tyrantMosasaur'));
  assert.ok(c.hunting); assert.equal(c.maxHp, want.maxHp); assert.equal(c.damage, want.damage); assert.ok(c.maxHp > SEA_CREATURES.tyrantMosasaur.hp * 10);
});

test('the Threat Sigil lays its health over a sea boss and its tentacles, once', () => {
  const s = save(); s.threatSigil = { step: Math.min(2, threatMax(s)), carry: 0 }; const step = s.threatSigil.step; assert.ok(step > 0);
  const g = at(s, 200), plain = at(save(), 200).tuneSeaBoss(creature('stormkraken')), c = g.tuneSeaBoss(creature('stormkraken'));
  assert.equal(c.sigilHp, step); assert.equal(c.maxHp, Math.round(plain.maxHp * (1 + THREAT_SIGIL.health * step)));
  g.applyThreatSigil(c); assert.equal(c.maxHp, Math.round(plain.maxHp * (1 + THREAT_SIGIL.health * step)), 'not twice');
  const t = g.tuneSeaSummon(creature('tentacle'), c); assert.equal(t.sigilHp, step);
});

function krakenSection() {
  for (let ry = -40; ry <= 40; ry++) for (let rx = -40; rx <= 40; rx++) if (biomeFor(SEED, rx, ry) === 'sea') { const q = seaSpawns(section(rx, ry), SEED, rx, ry).find((z) => SEA_CREATURES[z.kind].boss); if (q) return { rx, ry, q }; }
  return null;
}
test('no double scaling: a reload, a return and an Immersion change leave a tuned sea boss as it was; one saved before is retuned keeping its wounds', () => {
  const f = krakenSection(); assert.ok(f);
  const s = save(); s.immersion = { unlocked: 3, level: 0 }; const g = at(s, f.rx, f.ry), k = g.enemies.find((e) => e.id === f.q.id), first = { maxHp: k.maxHp, damage: k.damage };
  k.hp = Math.round(k.maxHp * .4);
  g.snapshotArea(); g.loadArea('overworld', false);
  let r = g.enemies.find((e) => e.id === f.q.id); assert.equal(r.maxHp, first.maxHp); assert.equal(r.damage, first.damage); assert.equal(r.hp, Math.round(first.maxHp * .4));
  s.immersion.level = 2; g.snapshotArea(); g.loadArea('overworld', false);
  r = g.enemies.find((e) => e.id === f.q.id); assert.equal(r.maxHp, first.maxHp, 'Immersion leaves it be'); assert.equal(r.damage, first.damage);
  s.immersion.level = 0;
  // A journey saved before SEA_BOSS_POWER: the leviathan as the old regional scaling made it, half its health gone.
  const area = s.session.areas[g.areaStateId()], saved = area.enemies.find((e) => e.id === f.q.id), old = regionalScale(creature(f.q.kind), regionalThreat(f.rx, f.ry));
  Object.assign(saved, { maxHp: old.maxHp, hp: Math.round(old.maxHp / 2), damage: old.damage, threatRing: old.threatRing }); delete saved.seaBossTuned;
  const g2 = new Game(s, 0); g2.rx = f.rx; g2.ry = f.ry; g2.loadArea('overworld', false);
  r = g2.enemies.find((e) => e.id === f.q.id); assert.equal(r.seaBossTuned, SEA_BOSS_POWER.version); assert.equal(r.maxHp, first.maxHp); assert.equal(r.damage, first.damage);
  assert.equal(r.hp, Math.round(first.maxHp / 2), 'its wounds kept as a share');
  g2.snapshotArea(); const g3 = new Game(s, 0); g3.rx = f.rx; g3.ry = f.ry; g3.loadArea('overworld', false);
  assert.equal(g3.enemies.find((e) => e.id === f.q.id).maxHp, first.maxHp, 'and once only');
});

// Tim's save (kept out of the repo): SEA_BOSS_SAVE=<path to a diagnostics file with `.save`>.
test('Tim\'s save: sea bosses at twice his Margin Wardens\' health and their blow at his frontier', { skip: !process.env.SEA_BOSS_SAVE }, () => {
  const raw = JSON.parse(readFileSync(process.env.SEA_BOSS_SAVE, 'utf8')), s = migrateSave(raw.save || raw);
  let rx = 0, ry = 0, bd = -1; for (const key of Object.keys(s.explored || {})) { const [x, y] = key.split(',').map(Number), d = Math.hypot(x, y); if (d > bd) { bd = d; rx = x; ry = y; } }
  const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
  const warden = g.scaleToRegion(g.createEnemyFromSpawn({ id: 'warden-tim', kind: 'gravitantBell', x: 10, y: 10, marginWarden: true, traits: [] }));
  for (const k of BOSSES) { const c = g.tuneSeaBoss(creature(k)), row = SEA_BOSS_POWER.kinds[k];
    assert.ok(Math.abs(c.maxHp / warden.maxHp - 2 * row.hp) < .01, `${k} ${c.maxHp} vs warden ${warden.maxHp}`); assert.ok(Math.abs(c.damage / warden.damage - row.blow) < .01, k); }
});
