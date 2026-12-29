// The Listener at the Stalker's strength (Tim, 2026-12-25: "The Listener should just be stronger. He's kind of a joke. He should be
// about the same strength as the Stalker, so his damage can be increased and his health can be increased."). far-array.ts
// LISTENER_THREAT: shares of the Stalker's base vitals (game.ts stalkerBaseVitals) with its ring tiers at the Mouth, by Gate tier,
// relays answered and form; the Wayfarer-blow tuning (ARRAY_TUNING) stays a floor. Headless: the Listener's Hall through the dais.
// LISTENER_THREAT v2 (2026-12-29, edited deliberately): the ring is her farthest (never below the Mouth's; these saves have walked
// nowhere, so it is the Mouth's), the shares rose (hp base 1, cap 1.5; blow .85, cap 1.1; the severed form 1.3, both 1.45), so the
// bounds against the Stalker below moved with them. Farthest-ring scaling itself: tests/listener-overhaul.test.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, stalkerBaseVitals, listenerReference } from '../src/game.ts';
import { LISTENER_THREAT, ARRAY_TUNING, ensureFarArray, piecesNeeded, listenerVitals, summonVitals, summonThresholds, tuneArrayBoss, setListenerReference } from '../src/far-array.ts';
import { relayCoordinate } from '../src/relay-network.ts';
import { regionalThreat } from '../src/world.ts';
import { beastHealthTier, beastTorment } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const FISTS = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', property: 'brawler' };
const STAGE = { 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652] };
// An average build of `points` stat points (half Might, a quarter each Vigor and Resolve), as tests/beast-endurance.test.ts.
function wayfarer(points, seed = 'LISTEN') {
  const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `${seed}${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1 + D, Finesse: 1, Focus: 1, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { ...FISTS, power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm };
  s.maxHp = s.hp = characterStats(s).maxHp; return s;
}
// The relays answered decide the form (far-array.ts listenerForm): all restored the open form, all severed the walled, half each both.
function due(s, { gate = 5, form = 'open', relays = 14 } = {}) {
  const nodes = {}; for (let i = 0; i < relays; i++) nodes[`n${i}`] = { choice: form === 'open' ? 'restore' : form === 'walled' ? 'sever' : (i % 2 ? 'restore' : 'sever') };
  s.relayNetwork = { version: 1, nodes, fragments: 0, coordinate: relayCoordinate(s) }; s.narrative.facts['relay.networkAnswered'] = true;
  ensureFarArray(s); Object.assign(s.farArray, { listeners: 1, gate, pieces: piecesNeeded(gate), quiet: false, moves: false, activeRun: null }); return s;
}
// Into the Listener's Hall by the dais at the Mouth; the Listener as the game made it.
function hall(s) {
  const c = s.relayNetwork.coordinate, g: any = new Game(s, 0); g.rx = c.rx; g.ry = c.ry; g.loadArea('overworld'); g.paused = false;
  const dais = g.map.objects.find((o) => o.kind === 'listenerDais'); assert.ok(dais, 'the dais at the Mouth');
  g.player.x = dais.x; g.player.y = dais.y; assert.ok(g.interact('enter', dais.id).ok); g.paused = false;
  const L = g.enemies.find((e) => e.farArrayBoss === 'listener'); assert.ok(L, 'the Listener'); return { g, L, c };
}
const stalkerRef = (s, c) => { const v = stalkerBaseVitals(s, characterStats(s)), ring = regionalThreat(c.rx, c.ry).ring; return { hp: v.hp * beastHealthTier(ring), damage: v.damage * beastTorment(ring) }; };
// The old tuning (releases 138 onward): health from the Wayfarer's own weapon blow, damage from their own health.
const oldVitals = (s) => { setListenerReference(null); try { return tuneArrayBoss({}, s, characterStats(s), 'listener'); } finally { reinstall(); } };
const reinstall = () => setListenerReference(listenerReference);

test('the table: data, frozen, version 2; shares climb with the Gate and relays to their caps; the open form carries the most health', () => {
  assert.equal(LISTENER_THREAT.version, 2); assert.ok(Object.isFrozen(LISTENER_THREAT) && Object.isFrozen(LISTENER_THREAT.hp) && Object.isFrozen(LISTENER_THREAT.damage) && Object.isFrozen(LISTENER_THREAT.form));
  assert.deepEqual(LISTENER_THREAT.hp, { base: 1, perGate: .05, perRelay: .004, cap: 1.5 }); assert.deepEqual(LISTENER_THREAT.damage, { base: .85, perGate: .04, cap: 1.1 });
  assert.deepEqual(LISTENER_THREAT.form, { open: 1.6, walled: 1.3, both: 1.45 });
  const ref = { hp: 1e6, damage: 1000 };
  assert.equal(listenerVitals(ref, 1, 0, 'walled').hp, 1300000); assert.equal(listenerVitals(ref, 1, 0, 'walled').damage, 850);
  for (let g = 1; g < 12; g++) { const a = listenerVitals(ref, g, 10, 'walled'), b = listenerVitals(ref, g + 1, 10, 'walled'); assert.ok(b.hp >= a.hp && b.damage >= a.damage, `gate ${g}`); assert.ok(b.hpShare <= LISTENER_THREAT.hp.cap * LISTENER_THREAT.form.walled + 1e-9 && b.dmgShare <= LISTENER_THREAT.damage.cap + 1e-9, `gate ${g}: within the caps (hpShare carries the form's factor)`); }
  assert.equal(listenerVitals(ref, 3, ARRAY_TUNING.relayCap).hp, listenerVitals(ref, 3, ARRAY_TUNING.relayCap + 30).hp, 'relays count to the cap');
  assert.ok(listenerVitals(ref, 3, 20, 'open').hp > listenerVitals(ref, 3, 20, 'both').hp && listenerVitals(ref, 3, 20, 'both').hp > listenerVitals(ref, 3, 20, 'walled').hp);
  assert.equal(listenerVitals(ref, 3, 20, 'open').damage, listenerVitals(ref, 3, 20, 'walled').damage, 'one blow for every form');
});

test('in the game: the Listener stands about the Stalker\'s strength at the Mouth, never below the old weapon-blow tuning, the same every time', () => {
  for (const points of [110, 460]) for (const [gate, form] of [[1, 'walled'], [5, 'open'], [5, 'both'], [8, 'walled']] as const) {
    const s = due(wayfarer(points), { gate, form, relays: points === 110 ? 14 : 40 }), old = oldVitals(JSON.parse(JSON.stringify(s)));
    const { L, c } = hall(s), ref = stalkerRef(s, c), want = listenerVitals(ref, gate, points === 110 ? 14 : 40, form), tag = `${points} points, gate ${gate} ${form}`;
    assert.equal(L.listenerForm, form, tag); assert.equal(L.listenerTuning, LISTENER_THREAT.version);
    assert.equal(L.maxHp, Math.max(old.maxHp, want.hp), tag); assert.equal(L.hp, L.maxHp); assert.equal(L.damage, Math.max(old.damage, want.damage), tag);
    assert.ok(L.maxHp >= 1.29 * ref.hp && L.maxHp <= 2.41 * ref.hp, `${tag}: health ${L.maxHp} against the Stalker's ${Math.round(ref.hp)}`);
    assert.ok(L.damage >= .84 * ref.damage && L.damage <= 1.11 * ref.damage, `${tag}: blow ${L.damage} against the Stalker's ${Math.round(ref.damage)}`);
    assert.ok(L.maxHp > 5 * old.maxHp, `${tag}: far stronger than the weapon-blow Listener (${old.maxHp})`); assert.ok(L.damage > old.damage, tag);
    const again = hall(due(wayfarer(points), { gate, form, relays: points === 110 ? 14 : 40 })).L; assert.deepEqual([again.maxHp, again.damage], [L.maxHp, L.damage], `${tag}: deterministic`);
  }
});

// Stand in the fight (health refilled every frame) and count what lands; the Stalker's rolled affixes and the ground aside.
function standIn(g, b, seconds) {
  const p = g.player; let now = 1000, taken = 0;
  for (let t = 0; t < seconds; t += 1 / 30) { now += 1000 / 30; const before = p.hp; g.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, now); taken += Math.max(0, before - p.hp); g.save.rot = 0; p.hp = g.save.maxHp; p.dead = false; }
  return g.save.maxHp / Math.max(1e-9, taken / seconds);
}
test('a Wayfarer standing in the fight falls about as fast to the Listener as to the Stalker (headless, 40 s)', { timeout: 300000 }, () => {
  const s = due(wayfarer(110, 'STAND'), { gate: 5, form: 'walled' }), c = s.relayNetwork.coordinate;
  const sg: any = new Game(JSON.parse(JSON.stringify(s)), 0); sg.rx = c.rx; sg.ry = c.ry; sg.loadArea('overworld'); sg.paused = false; sg.enemies = [];
  for (const t of sg.map.tiles) if (!t.blocked) t.kind = 'grass'; const p = sg.player; let st = null;
  for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2]]) if (!st) st = sg.spawnStalker({ x: p.x + dx, y: p.y + dy }, false, 0);
  assert.ok(st, 'the Stalker comes out'); st.affixes = [];
  const stalker = standIn(sg, st, 40);
  for (const form of ['open', 'walled']) {
    const { g, L } = hall(due(wayfarer(110, 'STAND'), { gate: 5, form })); g.player.x = L.x; g.player.y = L.y + 3;
    const listener = standIn(g, L, 40);
    assert.ok(listener > 5 && listener < 40, `${form}: the Listener fells a stander in ${listener.toFixed(1)} s`);
    assert.ok(listener / stalker > .4 && listener / stalker < 1.6, `${form}: ${listener.toFixed(1)} s against the Stalker's ${stalker.toFixed(1)} s`);
  }
});

test('resume: a Listener mid-fight comes back exactly; one saved under the old tuning takes the new vitals with its wounds as a share', () => {
  const { g, L } = hall(due(wayfarer(110, 'RESUME'), { gate: 3, form: 'walled' })), max = L.maxHp, dmg = L.damage;
  L.hp = Math.round(max * .4); const snap = g.exportSnapshot(5000);
  const r: any = new Game(deserializeSave(serializeSave(snap)), 5500), R = r.enemies.find((e) => e.farArrayBoss === 'listener');
  assert.ok(R, 'the Listener is there again'); assert.deepEqual([R.maxHp, R.hp, R.damage, R.listenerTuning], [max, Math.round(max * .4), dmg, LISTENER_THREAT.version], 'exactly as it was');
  // the same fight saved before LISTENER_THREAT: the weapon-blow vitals, no listenerTuning
  const old = JSON.parse(serializeSave(snap)), area = old.session.areas[old.session.activeDungeonId] || Object.values(old.session.areas).find((a: any) => (a.enemies || []).some((e) => e.farArrayBoss === 'listener'));
  const q = area.enemies.find((e) => e.farArrayBoss === 'listener'); Object.assign(q, { maxHp: 20000, hp: 5000, damage: 200, unknownField: 'kept' }); delete q.listenerTuning;
  const o: any = new Game(deserializeSave(JSON.stringify(old)), 5500), O = o.enemies.find((e) => e.farArrayBoss === 'listener');
  assert.equal(O.maxHp, max, 'the new health'); assert.equal(O.hp, Math.round(max * .25), 'a quarter left, as it was'); assert.equal(O.damage, dmg); assert.equal(O.listenerTuning, LISTENER_THREAT.version); assert.equal(O.unknownField, 'kept');
  // a fallen Listener stays fallen
  L.hp = 0; L.dead = true; L.rewarded = true; const fell: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(6000))), 6500), F = fell.enemies.find((e) => e.farArrayBoss === 'listener');
  assert.ok(!F || F.dead, 'no Listener rises again');
});

test('the run guardians keep the weapon-blow tuning', () => {
  const s = due(wayfarer(110, 'SUMMON'), { gate: 4 }), st = characterStats(s);
  const a = tuneArrayBoss({}, s, st, 'guardian'), was = (() => { setListenerReference(null); try { return tuneArrayBoss({}, s, st, 'guardian'); } finally { reinstall(); } })();
  assert.deepEqual([a.maxHp, a.damage], [was.maxHp, was.damage]); assert.equal(a.listenerTuning, undefined);
});

test('the guardians the Listener calls in: a modest share of the Stalker each, blows under the Listener\'s, counts unchanged', () => {
  const S = LISTENER_THREAT.summon; assert.ok(Object.isFrozen(S) && Object.isFrozen(S.hp) && Object.isFrozen(S.damage));
  assert.deepEqual(S.hp, { base: .2, perGate: .015, cap: .3 }); assert.deepEqual(S.damage, { base: .45, perGate: .02, cap: .6 });
  assert.deepEqual([2, 3, 4, 8].map((g) => summonThresholds(g).length), [1, 2, 3, 3], 'one to three a fight, as before');
  const ref = { hp: 1e6, damage: 1000 }; assert.deepEqual([summonVitals(ref, 1).hp, summonVitals(ref, 1).damage], [200000, 450]); assert.equal(summonVitals(ref, 40).hpShare, S.hp.cap); assert.equal(summonVitals(ref, 40).dmgShare, S.damage.cap);
  for (let g = 1; g < 20; g++) assert.ok(summonVitals(ref, g).damage < listenerVitals(ref, g).damage, `gate ${g}: a guardian hits under the Listener`);
  for (const points of [110, 460]) for (const gate of [2, 5]) {
    const s = due(wayfarer(points, 'CALL'), { gate, form: 'walled' }), { g, L, c } = hall(s), ref2 = stalkerRef(s, c), tag = `${points} points, gate ${gate}`;
    const old = (() => { setListenerReference(null); try { return tuneArrayBoss({}, JSON.parse(JSON.stringify(g.save)), characterStats(g.save), 'summon'); } finally { reinstall(); } })();
    L.hp = Math.round(L.maxHp * .45); g.updateListener(L, 1000); const q = g.enemies.find((e) => e.farArraySummon && !e.dead); assert.ok(q, `${tag}: a guardian is called in`);
    const want = summonVitals(ref2, gate); assert.equal(q.maxHp, Math.max(old.maxHp, want.hp), tag); assert.equal(q.damage, Math.max(old.damage, want.damage), tag); assert.equal(q.listenerTuning, LISTENER_THREAT.version);
    assert.ok(q.maxHp > 3 * old.maxHp, `${tag}: ${q.maxHp} against the old ${old.maxHp}`); assert.ok(q.maxHp < .35 * ref2.hp, tag); assert.ok(q.damage < L.damage, `${tag}: ${q.damage} under the Listener's ${L.damage}`);
    assert.ok(q.noRewards, 'still pays nothing');
  }
});
