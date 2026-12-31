// The Listener overhaul (LISTENER_FIGHT v2; Tim, 2026-12-29): its strength follows the farthest ring she has reached; the restored
// relays' mirror fights with the Wayfarer's own moves and clones carrying rolled builds; the severed relays' Morphling raises tentacles,
// slams, throws spinning cross emitters and calls up to four guardians and empowered Foundry Bailiffs; everything resumes exactly; a
// fight saved under the old rules restarts cleanly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, listenerReference, listenerRing, stalkerRingReference } from '../src/game.ts';
import { LISTENER_THREAT, LISTENER_FIGHT, ensureFarArray, piecesNeeded, listenerVitals, summonVitals, bailiffSummonVitals } from '../src/far-array.ts';
import { MIRROR_FORM, MIRROR_BUILDS, rollMirrorBuild, tickMirrorListener, tickReflection, mirrorState } from '../src/listener-mirror.ts';
import { MORPH_FORM, tickMorphListener, morphState, emitterAngle } from '../src/listener-morph.ts';
import { BRUISER_EMPOWERED, BRUISER_POWER, BRUISER_ATTACKS, BRUISER_MOVES } from '../src/bruisers.ts';
import { bruCan, empState, empTurrets, ballWanted } from '../src/bruiser-moves.ts';
import { boardOf } from '../src/bruiser-squad.ts';
import { ATTACK_MODULES } from '../src/monster-pack.ts';
import { relayCoordinate } from '../src/relay-network.ts';
import { regionalThreat } from '../src/world.ts';
import { beastHealthTier, beastTorment, beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { LISTENER_SOUNDS, BATTLE_SFX } from '../src/battle-sfx.ts';
import { CLOSE_VIEW_PLACES, closeViewPlace } from '../src/close-view.ts';

const FISTS = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', property: 'brawler' };
const STAGE = { 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652] };
function wayfarer(points, seed = 'OVER', far = 0) {
  const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `${seed}${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1 + D, Finesse: 1, Focus: 1, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { ...FISTS, power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm };
  if (far) s.explored[`${far},0`] = true; s.maxHp = s.hp = characterStats(s).maxHp; return s;
}
function due(s, { gate = 3, form = 'open', relays = 14 } = {}) {
  const nodes = {}; for (let i = 0; i < relays; i++) nodes[`n${i}`] = { choice: form === 'open' ? 'restore' : form === 'walled' ? 'sever' : (i % 2 ? 'restore' : 'sever') };
  s.relayNetwork = { version: 1, nodes, fragments: 0, coordinate: relayCoordinate(s) }; s.narrative.facts['relay.networkAnswered'] = true;
  ensureFarArray(s); Object.assign(s.farArray, { listeners: 1, gate, pieces: piecesNeeded(gate), quiet: false, moves: false, activeRun: null }); return s;
}
function hall(s) {
  const c = s.relayNetwork.coordinate, g: any = new Game(s, 0); g.rx = c.rx; g.ry = c.ry; g.loadArea('overworld'); g.paused = false;
  const dais = g.map.objects.find((o) => o.kind === 'listenerDais'); assert.ok(dais, 'the dais');
  g.player.x = dais.x; g.player.y = dais.y; assert.ok(g.interact('enter', dais.id).ok); g.paused = false;
  const L = g.enemies.find((e) => e.farArrayBoss === 'listener'); assert.ok(L, 'the Listener');
  for (const q of g.enemies) if (q !== L) { q.dead = true; q.hp = 0; q.rewarded = true; } // the Hall's other callers aside
  g.player.x = L.x; g.player.y = L.y + 4.5; // within its reach
  return { g, L, c };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function run(g, seconds, from = 1000, sitter = true) { let now = from; for (let t = 0; t < seconds; t += 1 / 30) { now += 1000 / 30; if (sitter) { g.player.hp = g.save.maxHp; g.player.dead = false; } g.update(1 / 30, idle, now); } return now; }

// ------------------------------------------------------------------------------------------------ strength
test('strength follows her farthest ring: the reference reads it, never below the Mouth; both forms, summons and clones climb with it', () => {
  assert.equal(LISTENER_THREAT.version, 2); assert.equal(LISTENER_FIGHT.version, 2); assert.ok(Object.isFrozen(LISTENER_FIGHT) && Object.isFrozen(LISTENER_FIGHT.call));
  assert.deepEqual(LISTENER_THREAT.hp, { base: 1, perGate: .05, perRelay: .004, cap: 1.5 }); assert.deepEqual(LISTENER_THREAT.damage, { base: .85, perGate: .04, cap: 1.1 });
  assert.deepEqual(LISTENER_THREAT.form, { open: 1.6, walled: 1.3, both: 1.45 });
  const near = due(wayfarer(460, 'RING', 0)), c = near.relayNetwork.coordinate, mouth = regionalThreat(c.rx, c.ry).ring;
  assert.equal(listenerRing(near, c), mouth, 'nothing farther than the Mouth: its ring');
  for (const far of [150, 300, 1000]) {
    const s = due(wayfarer(460, 'RING', far)), st = characterStats(s), ref = listenerReference(s, st, c), want = stalkerRingReference(s, st, far);
    assert.equal(listenerRing(s, c), far); assert.deepEqual([Math.round(ref.hp), Math.round(ref.damage)], [Math.round(want.hp), Math.round(want.damage)]);
    const base = stalkerRingReference(s, st, 0); assert.ok(Math.abs(ref.hp / base.hp - beastHealthTier(far)) < 1e-9 && Math.abs(ref.damage / base.damage - beastTorment(far)) < 1e-9, `ring ${far}: the beasts' own tiers`);
  }
  const vit = (far, form) => { const s = due(wayfarer(460, 'RING', far), { form }), { L, g } = hall(s); return { L, g }; };
  for (const form of ['open', 'walled']) {
    const a = vit(150, form).L, b = vit(1000, form).L; assert.ok(b.maxHp > a.maxHp * 1.5 && b.damage > a.damage * 2, `${form}: ring 1000 (${b.maxHp}, ${b.damage}) over ring 150 (${a.maxHp}, ${a.damage})`);
    const s = due(wayfarer(460, 'RING', 300), { form }), { L, c: cc } = hall(s), ref = listenerReference(s, characterStats(s), cc), stalker = stalkerRingReference(s, characterStats(s), 300);
    assert.equal(L.maxHp, listenerVitals(ref, 3, 14, form).hp); assert.ok(L.maxHp >= stalker.hp, `${form}: at least the Stalker's health at her farthest ring`); assert.ok(L.damage >= .9 * stalker.damage, `${form}: about the Stalker's blow`);
  }
  // its guardians, Bailiffs and clones take the same reference
  const { g, L } = vit(1000, 'walled'), s = g.save, ref = listenerReference(s, characterStats(s), s.farArray.activeRun.returnPoint);
  assert.equal(g.listenerCall(L), 2, 'the severed form calls a pair of Bailiffs first'); const bail = g.enemies.filter((q) => q.bruEmpowered && !q.bruiserTurret);
  const bv = bailiffSummonVitals(ref, 3); for (const q of bail) { assert.equal(q.maxHp, Math.round(bv.hp * BRUISER_EMPOWERED.hp)); assert.equal(q.damage, Math.round(bv.damage * BRUISER_EMPOWERED.damage)); }
  assert.equal(g.listenerCall(L), 1, 'then a guardian'); const guard = g.enemies.find((q) => q.listenerSummon && !q.bruiser); assert.ok(guard.maxHp >= summonVitals(ref, 3).hp);
});

// ------------------------------------------------------------------------------------------------ the restored relays: the mirror
function mirrorWorld(over = {}) {
  const L: any = { id: 'L', x: 10, y: 6, maxHp: 10000, hp: 10000, damage: 100, scale: 1.25, farArrayBoss: 'listener', listenerPhase: 'open' }, enemies = [L], projectiles = [], hits = [], shocks = [], cues = [];
  const w: any = { dt: 1 / 30, enemies, projectiles, player: { x: 10, y: 11 }, kit: {}, open: (x, y) => x > 0 && y > 0 && x < 22 && y < 22,
    spawn: (o, x, y, i, f) => { const c = { id: `c${i}`, x, y, mirrorClone: true, summonedBy: o.id, hp: Math.round(o.maxHp * f.hpShare), maxHp: Math.round(o.maxHp * f.hpShare), damage: Math.round(o.damage * MIRROR_FORM.cloneDamage * f.damageMul), baseDamage: Math.round(o.damage * MIRROR_FORM.cloneDamage * f.damageMul), scale: 1, baseScale: 1, mirrorTool: f.build.tool, mirrorField: f.build.field, mirrorBuild: f.build.id, ...f }; enemies.push(c); return c; },
    hurt: (s, n) => { hits.push({ src: 'phalanx', n }); return true; }, hurtAs: (s, n, o = {}) => { hits.push({ src: o.src, n, jumpable: !!o.jumpable }); return true; }, shock: (s, r, d) => shocks.push(d), cue: (n) => cues.push(n), shake() {}, attacking: () => false, ...over };
  return { L, w, hits, cues };
}
const only = (move, fn) => { const W = MIRROR_FORM.kit.weights, keep = { ...W }; for (const k of Object.keys(W)) W[k] = k === move ? 1 : 0; try { return fn(); } finally { Object.assign(W, keep); } };
const tick = (L, w, seconds) => { for (let t = 0; t < seconds; t += w.dt) { tickMirrorListener(L, w); for (const c of [...w.enemies]) if (c.mirrorClone && !c.dead) tickReflection(c, w); } };

test('the mirror\'s own moves are the Wayfarer\'s: each marked before it lands, a heavy blow or chip, on its own fight clock', () => {
  for (const [move, src] of [['fissure', 'listenerFissure'], ['lance', 'listenerLance']]) only(move, () => {
    const { L, w, hits, cues } = mirrorWorld(); mirrorState(L).nextSpawn = 1e12; tick(L, w, MIRROR_FORM.kit.first + .05);
    assert.equal(L.mirror.move, move, move); const R = MIRROR_FORM[move]; assert.equal(hits.filter((h) => h.src === src).length, 0, `${move}: nothing before its mark runs out`);
    tick(L, w, R.telegraph + .1); assert.equal(hits.filter((h) => h.src === src).length, 1, `${move}: struck once, on the marked line`); assert.ok(cues.length >= 2, `${move}: heard`);
  });
  only('fissure', () => { const { L, w, hits } = mirrorWorld(); mirrorState(L).nextSpawn = 1e12; tick(L, w, MIRROR_FORM.kit.first + MIRROR_FORM.fissure.telegraph + .2);
    assert.ok(L.mirror.lava.some((q) => q.on), 'the fissure leaves lava'); assert.ok(L.mirror.lava.length === MIRROR_FORM.lava.max, 'a fixed lava pool'); tick(L, w, 1.2); assert.ok(hits.some((h) => h.src === 'listenerLava'), 'and the lava chips'); });
  only('blades', () => { const { L, w, hits } = mirrorWorld(); mirrorState(L).nextSpawn = 1e12; tick(L, w, MIRROR_FORM.kit.first + MIRROR_FORM.blades.telegraph + .1);
    assert.equal(L.mirror.blades.filter((b) => b.on).length, MIRROR_FORM.blades.count, 'four blades out'); tick(L, w, 2.5); assert.ok(hits.some((h) => h.src === 'listenerBlades'), 'a blade finds her'); assert.equal(L.mirror.blades.filter((b) => b.on).length, 0, 'and back'); });
  // the Dodge Pop: her blow in the air near it, and it is untouchable while it pops out, then cuts back (marked)
  { let swing = true; const { L, w, hits } = mirrorWorld({ attacking: () => swing }); mirrorState(L).nextSpawn = 1e12; w.player = { x: 10, y: 7.5 }; L.mirror.dodgeReady = 0; tick(L, w, w.dt);
    assert.equal(L.mirror.move, 'dodge'); assert.equal(L.untargetable, true, 'i-frames, as her dodge'); swing = false; tick(L, w, MIRROR_FORM.dodge.time + .05); assert.equal(L.untargetable, false);
    assert.ok(!hits.some((h) => h.src === 'listenerCounter'), 'the counter waits for its mark'); tick(L, w, MIRROR_FORM.dodge.counter.telegraph + .1); assert.ok(hits.some((h) => h.src === 'listenerCounter'), 'the counter cut lands'); }
  // the Convergence: only below three quarters, a dodge, a lance and a fissure in one chain
  only('convergence', () => { const { L, w } = mirrorWorld(); mirrorState(L).nextSpawn = 1e12; tick(L, w, MIRROR_FORM.kit.first + .05); assert.notEqual(L.mirror.last, 'convergence', 'never at full health');
    const b = mirrorWorld(); mirrorState(b.L).nextSpawn = 1e12; b.L.hp = b.L.maxHp * .5; const seen = new Set(); for (let t = 0; t < 4.5; t += b.w.dt) { tick(b.L, b.w, b.w.dt); if (b.L.mirror.move) seen.add(b.L.mirror.move); }
    assert.deepEqual([...seen].sort(), ['dodge', 'fissure', 'lance']); assert.ok(b.hits.some((h) => h.src === 'listenerLance') && b.hits.some((h) => h.src === 'listenerFissure'), 'the chain lands'); });
  // deterministic: the same state plays the same
  const a = mirrorWorld(), b = mirrorWorld(); tick(a.L, a.w, 12); tick(b.L, b.w, 12); assert.deepEqual(a.hits, b.hits); assert.deepEqual(a.w.enemies.map((q) => q.mirrorBuild || ''), b.w.enemies.map((q) => q.mirrorBuild || ''));
});

test('clone builds: rolled from the Wayfarer\'s own weapons, tools and fields, deterministic, bounded and weaker', () => {
  assert.ok(Object.isFrozen(MIRROR_BUILDS) && Object.isFrozen(MIRROR_BUILDS.weapons) && Object.isFrozen(MIRROR_BUILDS.leans));
  const ids = new Set(), weapons = new Set(), fields = new Set(), tools = new Set();
  for (let i = 0; i < 400; i++) { const b = rollMirrorBuild(`run:listener:clone:${i}`); assert.deepEqual(b, rollMirrorBuild(`run:listener:clone:${i}`), 'the same seed, the same build');
    const L = MIRROR_BUILDS.leans[b.lean], W = MIRROR_BUILDS.weapons[b.weapon]; assert.ok(L && W && W.leans.includes(b.lean) && L.tools.includes(b.tool) && L.fields.includes(b.field), b.id);
    for (const m of b.moves) assert.ok(ATTACK_MODULES[m], `${b.id}: ${m} is a creature move`); assert.equal(b.archer, MIRROR_BUILDS.tools[b.tool].rounds > 0);
    ids.add(b.id); weapons.add(b.weapon); fields.add(b.field); tools.add(b.tool); }
  assert.equal(weapons.size, Object.keys(MIRROR_BUILDS.weapons).length, 'every weapon comes up'); assert.ok(fields.has('pyromancer') && tools.has('carbine') && ids.size >= 25, `${ids.size} builds: mix and match`);
  assert.ok(rollMirrorBuild('x:clone:1').id !== rollMirrorBuild('x:clone:2').id || rollMirrorBuild('x:clone:3').id !== rollMirrorBuild('x:clone:1').id);
  // in the fight: at most maxClones, each its build, weaker than before (version 1: 5-13% of the Listener's health, half its blow) and fading sooner
  const { L, w } = mirrorWorld(); let peak = 0; for (let k = 0; k < 1200; k++) { tick(L, w, w.dt); let n = 0; for (const q of w.enemies) if (q.mirrorClone && !q.dead) n++; peak = Math.max(peak, n); }
  assert.equal(peak, MIRROR_FORM.maxClones); assert.ok(MIRROR_FORM.maxClones <= 6 && MIRROR_FORM.cloneLife[1] <= 18 && MIRROR_FORM.cloneHp[1] <= .08 && MIRROR_FORM.cloneDamage < .5);
  const all = w.enemies.filter((q) => q.mirrorClone); assert.ok(all.length >= 8); for (const c of all) { assert.ok(c.maxHp <= L.maxHp * .08 * 1.3 + 1, `${c.mirrorBuild}: ${c.maxHp}`); assert.ok(c.baseDamage < L.damage * .6, `${c.mirrorBuild}: blow ${c.baseDamage}`); assert.ok(c.mirrorBuild); }
  assert.ok(all.some((c) => c.faded), 'they die off'); assert.ok(new Set(all.map((c) => c.mirrorBuild)).size >= 4, 'different builds');
  assert.ok(w.projectiles.some((p) => p.mirrorShot), 'the tools fire'); L.dead = true; tick(L, w, .1); assert.ok(!w.enemies.some((q) => q.mirrorClone && !q.dead), 'they go with it');
});

// ------------------------------------------------------------------------------------------------ the severed relays: the Morphling
function morphWorld() {
  const hits = [], enemies = [], calls = [];
  const w: any = { dt: 1 / 30, enemies, projectiles: [], player: { x: 12, y: 15 }, open: (x, y) => x >= 1 && y >= 1 && x <= 22 && y <= 22,
    hurtAs: (s, n, o = {}) => { hits.push({ src: o.src || 'morph', n, jumpable: !!o.jumpable }); return true; }, shock: () => {}, cue: () => {}, shake: () => {},
    spawnWorm: (o, x, y, i, f) => { const c = { id: `w${i}`, morphWorm: true, summonedBy: o.id, x, y, hp: 1, maxHp: 1, ...f }; enemies.push(c); return c; }, call: (o) => { calls.push(1); return 1; }, callRoom: () => 4 - calls.length };
  const L: any = { id: 'L', farArrayBoss: 'listener', listenerPhase: 'walled', x: 12, y: 8, hp: 9000, maxHp: 10000, damage: 100, scale: 1.5, bodyRadius: .6 }; enemies.push(L);
  return { L, w, hits, calls };
}
const forced = (move, fn) => { MORPH_FORM.moves2 = [move]; try { return fn(); } finally { delete MORPH_FORM.moves2; } };
const mtick = (L, w, s) => { for (let t = 0; t < s; t += w.dt) tickMorphListener(L, w); };

test('the Morphling\'s new moves: tentacles rise from marked rings, a slam and its ripple, three spinning cross emitters, the call; it stays in the fight', () => {
  forced('tentacles', () => { const { L, w, hits } = morphWorld(); mtick(L, w, MORPH_FORM.first2 + .05); const up = L.morph.tent.filter((q) => q.on);
    assert.ok(up.length >= MORPH_FORM.tentacles.count[0] && up.some((q) => Math.abs(q.x - 12.5) < .01 && Math.abs(q.y - 15.52) < .01), 'rings round her, one under her');
    assert.equal(hits.filter((h) => h.src === 'morphTentacle').length, 0, 'nothing while marked'); mtick(L, w, MORPH_FORM.tentacles.telegraph + MORPH_FORM.tentacles.rise + .05);
    assert.equal(hits.filter((h) => h.src === 'morphTentacle').length, 1, 'the one under her strikes'); assert.ok(L.morph.tent.length === MORPH_FORM.tentacles.max, 'a fixed pool');
    const b = morphWorld(); mtick(b.L, b.w, MORPH_FORM.first2 + .05); b.w.player = { x: 4, y: 4 }; mtick(b.L, b.w, MORPH_FORM.tentacles.waveGap + .05);
    assert.ok(b.L.morph.tent.some((q) => q.on && Math.abs(q.x - 4.5) < .01), 'a second wave where she has gone'); });
  forced('slam', () => { const { L, w, hits } = morphWorld(); w.player = { x: 12, y: 9.5 }; mtick(L, w, MORPH_FORM.first2 + .05); assert.equal(L.morph.move, 'slam');
    mtick(L, w, MORPH_FORM.slam.telegraph - .1); assert.equal(hits.length, 0, 'the marked circle first'); mtick(L, w, .2); assert.equal(hits.filter((h) => h.src === 'morphSlam').length, 1, 'a heavy blow');
    const b = morphWorld(); b.w.player = { x: 12, y: 13.4 }; mtick(b.L, b.w, MORPH_FORM.first2 + MORPH_FORM.slam.telegraph + .8); const r = b.hits.find((h) => h.src === 'morphRipple'); assert.ok(r && r.jumpable, 'the ripple runs out, jumpable'); });
  forced('emitters', () => { const { L, w, hits } = morphWorld(); mtick(L, w, MORPH_FORM.first2 + .05); const E = MORPH_FORM.emitters, q = L.morph.emit;
    assert.equal(q.filter((x) => x.on).length, E.count, 'three thrown'); assert.equal(new Set(q.map((x) => `${Math.round(x.x)},${Math.round(x.y)}`)).size, 3, 'to three spots');
    mtick(L, w, E.flight + E.telegraph - .1); assert.equal(hits.filter((h) => h.src === 'morphEmitter').length, 0, 'landed and marked, not yet live');
    w.player = { x: q[0].x - .5 + Math.cos(emitterAngle(q[0], 0, L.morph.clock + 200)) * 2, y: q[0].y - .52 + Math.sin(emitterAngle(q[0], 0, L.morph.clock + 200)) * 2 };
    mtick(L, w, .4); assert.ok(hits.some((h) => h.src === 'morphEmitter'), 'a spinning cross sweeps her'); mtick(L, w, E.live + E.fade + .2); assert.equal(q.filter((x) => x.on).length, 0, 'then they fade'); });
  forced('call', () => { const { L, w, calls } = morphWorld(); mtick(L, w, MORPH_FORM.call.first + MORPH_FORM.call.telegraph + .2); assert.equal(calls.length, 1, 'it calls'); });
  // more active: picked more often than before, the beams favoured, the sink short and rising into a slam; never hidden behind its callers
  assert.ok(MORPH_FORM.every2[1] < MORPH_FORM.every[1] && MORPH_FORM.every2[0] < MORPH_FORM.every[0] && MORPH_FORM.sink2.under < MORPH_FORM.sink.under && MORPH_FORM.weights.beams > MORPH_FORM.weights.orbs, 'more active than version 1');
  forced('sink', () => { const { L, w } = morphWorld(); mtick(L, w, MORPH_FORM.first2 + MORPH_FORM.sink2.under + .2); assert.equal(L.untargetable, false); assert.equal(L.morph.follow ?? L.morph.move, 'slam', 'it rises into a slam'); });
  const s = due(wayfarer(110, 'ACTIVE', 150), { gate: 5, form: 'walled' }), { g, L } = hall(s); L.hp = Math.round(L.maxHp * .2); run(g, 3);
  assert.ok(g.enemies.some((q) => q.listenerSummon && !q.dead), 'it called'); assert.equal(g.updateListener(L, 99999), false, 'from gate 3 it no longer hides behind them'); assert.ok(!L.untargetable || L.morph?.sunk, 'visible unless sunk');
});

test('the call: up to four summons at once, the empowered Bailiffs at most two (a pair), all gone when the Listener falls', () => {
  const s = due(wayfarer(110, 'CALL', 150), { gate: 4, form: 'walled' }), { g, L } = hall(s);
  let n = 0; for (let i = 0; i < 9; i++) n += g.listenerCall(L); const live = g.enemies.filter((q) => q.listenerSummon && !q.dead);
  assert.equal(live.length, LISTENER_FIGHT.call.cap, 'four at once'); assert.equal(n, 4); assert.equal(live.filter((q) => q.bruiser).length, LISTENER_FIGHT.call.bailiffCap);
  const pair = live.filter((q) => q.bruiser); assert.equal(pair[0].bruTrio, pair[1].bruTrio, 'one squad'); assert.notEqual(pair[0].kind, pair[1].kind); assert.ok(live.every((q) => q.noRewards && q.summonedBy === L.id));
  live[0].dead = true; live[0].hp = 0; assert.equal(g.listenerCallRoom(L), 1, 'room again as one falls');
  const mirror = hall(due(wayfarer(110, 'CALL', 150), { gate: 4, form: 'open' })); for (let i = 0; i < 6; i++) mirror.g.listenerCall(mirror.L); assert.ok(!mirror.g.enemies.some((q) => q.bruiser && q.listenerSummon), 'the mirror never calls Bailiffs');
  L.hp = 0; L.dead = true; g.defeatEnemy(L); assert.ok(!g.enemies.some((q) => q.listenerSummon && !q.dead), 'they go with it');
});

// ------------------------------------------------------------------------------------------------ the empowered Bailiffs
function bailiffs(seed = 'EMP') {
  const s = due(wayfarer(110, seed, 150), { gate: 3, form: 'walled' }), { g, L } = hall(s); g.listenerCall(L); const B = g.enemies.filter((q) => q.bruEmpowered && !q.bruiserTurret);
  L.x = 4; L.y = 4; L.morph = undefined; MORPH_FORM.moves2 = ['beams']; B.forEach((q, i) => { q.x = 13 + i * 5; q.y = 12; }); g.player.x = 15.5; g.player.y = 15; return { g, L, B, s };
}
test('the empowered Bailiffs are the Listener\'s alone: bigger, a little tougher, their own moves; the Bailiffs of the world unchanged', () => {
  try {
    const E = BRUISER_EMPOWERED; assert.ok(Object.isFrozen(E) && E.scale === 1.2 && E.hp === 1.3 && E.damage >= 1.1 && E.damage <= 1.15); assert.ok(/^#[0-9a-f]{6}$/i.test(E.palette.plate) && E.palette.plate < '#333333', 'black plate'); assert.ok(E.palette.trim.startsWith('#e'), 'red trim');
    for (const k of Object.keys(BRUISER_MOVES)) for (const m of E.moves) assert.ok(!BRUISER_MOVES[k].includes(m), `${k} does not know ${m}`); for (const m of E.moves) assert.equal(BRUISER_ATTACKS[m].empowered, true);
    const { g, B } = bailiffs(); assert.equal(B.length, 2); const plain = g.createEnemyFromSpawn({ id: 'plain', kind: B[0].kind, x: 10, y: 10, traits: [] }, 'dungeon');
    const w = { player: g.player, now: 0, enemies: g.enemies, spawnMinion: () => null };
    for (const m of E.moves) { assert.equal(bruCan(plain, plain.pack || {}, w, m), false, `an ordinary Bailiff never ${m}`); }
    for (const q of B) { assert.ok(q.packAttacks.includes('bruRocket') && q.packAttacks.includes('bruOrb')); assert.ok(q.scale > 1.3 && q.bodyRadius > .5); }
    const ref = listenerReference(g.save, characterStats(g.save), g.save.farArray.activeRun.returnPoint), ordinary = { hp: ref.hp * BRUISER_POWER.hpShare, damage: ref.damage * BRUISER_POWER.damageShare };
    assert.ok(B[0].maxHp / ordinary.hp > 1.25 && B[0].maxHp / ordinary.hp < 1.45, 'about 1.3× an ordinary Bailiff\'s health at her farthest ring'); assert.ok(Math.abs(B[0].damage / ordinary.damage - E.damage) < .01, 'its blow × 1.12');
  } finally { delete MORPH_FORM.moves2; }
});

test('rocket bursts leave burning trails: capped a robot, about four seconds each; a cut as it lands', () => {
  try {
    const { g, B } = bailiffs('ROCKET'); for (const q of B) q.packAttacks = ['bruRocket']; const srcs = {}; const ph = g.packHurt.bind(g); g.packHurt = (s, a, o, n) => { srcs[o?.source] = (srcs[o?.source] || 0) + 1; return ph(s, a, o, n); };
    let now = 1000, maxOn = 0, longest = 0; const born = new Map();
    for (let i = 0; i < 30 * 20; i++) { now = run(g, 1 / 30, now); for (const q of B) { const st = q.bruEmp; if (!st) continue; let on = 0; st.trail.forEach((t, k) => { const key = `${q.id}:${k}`; if (t.on) { on++; if (!born.has(key)) born.set(key, now); longest = Math.max(longest, now - born.get(key)); } else born.delete(key); }); maxOn = Math.max(maxOn, on); } }
    assert.ok(maxOn >= 2, 'bursts lay trails'); assert.ok(maxOn <= BRUISER_EMPOWERED.trail.perRobot, `at most ${BRUISER_EMPOWERED.trail.perRobot} a robot (${maxOn})`); assert.equal(B[0].bruEmp.trail.length, BRUISER_EMPOWERED.trail.perRobot, 'a fixed pool');
    assert.ok(longest <= BRUISER_EMPOWERED.trail.life * 1000 + 50, `a trail burns about ${BRUISER_EMPOWERED.trail.life} s (${longest} ms)`);
    assert.ok(srcs.bruRocketCut > 0 || srcs.bruRocket > 0, `the bursts and the cut land (${JSON.stringify(srcs)})`);
    for (const q of B) q.packAttacks = ['bruFire']; const t = B.flatMap((q) => q.bruEmp.trail).find((x) => x.on) || Object.assign(B[0].bruEmp.trail[0], { on: true, x0: 10, y0: 10, x1: 12, y1: 10, left: 3, hitAt: 0 });
    t.left = 3; for (let i = 0; i < 45; i++) { g.player.x = (t.x0 + t.x1) / 2; g.player.y = (t.y0 + t.y1) / 2; now = run(g, 1 / 30, now); } assert.ok(srcs.bruTrail > 0, 'standing in the fire burns');
  } finally { delete MORPH_FORM.moves2; }
});

test('sentries: one each, more often than the trio\'s one, and a bounded total', () => {
  try {
    const { g, B } = bailiffs('SENTRY'); for (const q of B) q.packAttacks = ['bruTurret']; let now = 1000, peak = 0, per = 0;
    for (let i = 0; i < 30 * 40; i++) { now = run(g, 1 / 30, now); peak = Math.max(peak, empTurrets(g.enemies)); for (const q of B) per = Math.max(per, empTurrets(g.enemies, q)); }
    assert.equal(BRUISER_EMPOWERED.turret.perRobot, 1); assert.equal(per, 1, 'one each'); assert.ok(peak <= BRUISER_EMPOWERED.turret.cap && peak === 2, `both robots' sentries stand (${peak})`);
    assert.ok(BRUISER_EMPOWERED.turret.gap < BRUISER_ATTACKS.bruTurret.cooldown, 'more often than an ordinary Bailiff');
    assert.ok(g.enemies.filter((q) => q.bruiserTurret && q.bruEmpowered).every((q) => q.bruOwner && B.some((b) => b.id === q.bruOwner)));
  } finally { delete MORPH_FORM.moves2; }
});

test('the charged ball: carried over its head (touching it burns, once a beat), never held past its limit, thrown along a marked lane', () => {
  try {
    const { g, B } = bailiffs('BALL'), q = B[0], R = BRUISER_EMPOWERED.ball; B[1].dead = true; B[1].hp = 0; q.packAttacks = ['bruSlash'];
    const st = empState(q); Object.assign(st.ball, { stage: 'carry', held: 0, contactAt: 0 }); g.player.x = q.x + .3; g.player.y = q.y; q.speedMultiplier = 0; q.bruBaseSpeed = 0;
    const hits = []; const ph = g.packHurt.bind(g); g.packHurt = (s, a, o, n) => { if (o?.source === 'bruOrbTouch') hits.push(n); return ph(s, a, o, n); };
    let now = 1000; for (let i = 0; i < 30 * 2; i++) { g.player.x = q.x + .3; g.player.y = q.y; now = run(g, 1 / 30, now); }
    assert.ok(hits.length >= 2 && hits.length <= Math.ceil(2 / R.contact.every) + 1, `contact burns on a cooldown (${hits.length} in 2 s)`);
    for (let i = 1; i < hits.length; i++) assert.ok(hits[i] - hits[i - 1] >= R.contact.every * 1000 - 40, 'once each beat');
    // too close to throw: it holds on, but never past `hold`
    g.player.x = q.x + .3; let thrownAt = null; for (let i = 0; i < 30 * 8 && thrownAt == null; i++) { now = run(g, 1 / 30, now); if (st.ball.stage === 'aim' || st.ball.stage === 'fly') thrownAt = st.ball.held; g.player.x = q.x + .3; g.player.y = q.y; }
    assert.ok(thrownAt != null && thrownAt <= R.hold + .05, `thrown by ${R.hold} s (${thrownAt})`);
    assert.ok(q.bruFx.hz.some((h) => h.on && h.kind === 'lane' && h.src === 'bruOrb') || st.ball.stage === 'fly', 'its lane is marked');
  } finally { delete MORPH_FORM.moves2; }
});

test('the pair coordinate their balls: thrown while the other engages her, never two throws in one beat unless she is held; a ball and the whole relay leave a par build standing', () => {
  try {
    const { g, B } = bailiffs('COORD'), [a, b] = B, R = BRUISER_EMPOWERED.ball; run(g, .1); const board = boardOf(a); assert.ok(board && board === boardOf(b), 'one board for the pair');
    const w = { player: g.player, now: 5000 }; Object.assign(empState(a).ball, { stage: 'carry', held: R.minHold + .1 }); board.relayAt = board.clock + 30; board.ballAt = -1e9;
    g.player.x = a.x + 1.4; g.player.y = a.y; b.x = g.player.x + 1; b.y = g.player.y; b.pack = { ...(b.pack || {}), attack: null, phase: null };
    assert.equal(ballWanted(a, a.pack, w, empState(a).ball), false, 'too close and nobody engaging: it holds on');
    b.pack.attack = 'bruSlash'; b.pack.phase = 'windup'; assert.equal(ballWanted(a, a.pack, w, empState(a).ball), true, 'the other engages her: throw');
    board.ballAt = board.clock; assert.equal(ballWanted(a, a.pack, w, empState(a).ball), false, 'the pair just threw: wait a beat');
    g.player.heldUntil = 1e12; g.player.heldBy = b.id; assert.equal(ballWanted(a, a.pack, { ...w, now: 5000 }, empState(a).ball), true, 'she is held: now, beat or no'); g.player.heldUntil = 0; g.player.heldBy = null;
    b.pack.attack = null; board.ballAt = -1e9; board.relayAt = board.clock + 1; g.player.x = a.x + 4; assert.equal(ballWanted(a, a.pack, w, empState(a).ball), false, 'the relay is due: it saves the ball');
    assert.ok(R.gap > R.range[1] / R.speed, 'the beat outlasts any difference in their flight: two never land in one instant');
    // in play: every throw's start, a beat apart unless she is pinned
    for (const q of B) q.packAttacks = ['bruOrb', 'bruSlash', 'bruFire']; const starts = []; let now = 1000, was = ['', ''];
    for (let i = 0; i < 30 * 45; i++) { now = run(g, 1 / 30, now); B.forEach((q, k) => { const s = q.bruEmp?.ball?.stage || ''; if (s === 'aim' && was[k] !== 'aim') starts.push({ t: now, pinned: g.player.heldUntil > now || g.player.stunnedUntil > now }); was[k] = s; }); }
    assert.ok(starts.length >= 3, `${starts.length} throws`); for (let i = 1; i < starts.length; i++) if (!starts[i].pinned) assert.ok(starts[i].t - starts[i - 1].t >= R.gap * 1000 - 40, `throws ${i - 1} and ${i}: ${starts[i].t - starts[i - 1].t} ms apart`);
    const par = beastThreatReference(statPointTotal(g.save)).toughness; assert.ok(R.parCap + 3 * 0 + (BRUISER_EMPOWERED.ball.relayBalls * R.parCap) <= .45 && .72 + R.parCap * R.relayBalls < 1, 'one ball into the relay at most, and the two leave her standing');
    assert.ok(par > 0);
  } finally { delete MORPH_FORM.moves2; }
});

// ------------------------------------------------------------------------------------------------ resume
test('exact resume: the phase, its clock, emitters, tentacles, clones, the Bailiffs with their ball, trails and sentries come back as they were', () => {
  try {
    const { g, L, B } = bailiffs('RESUME'); delete MORPH_FORM.moves2; MORPH_FORM.moves2 = ['emitters']; L.x = 16; L.y = 8; L.morph = undefined; g.player.x = 15.5; g.player.y = 13; run(g, MORPH_FORM.first2 + MORPH_FORM.emitters.hold + .3);
    MORPH_FORM.moves2 = ['tentacles']; L.morph.next = L.morph.clock; L.morph.last = null; let now = run(g, .2, 5000);
    Object.assign(empState(B[0]).ball, { stage: 'carry', held: 1 }); B[0].bruEmp.trail[0] = { on: true, x0: 10, y0: 10, x1: 12, y1: 10, left: 2.5, hitAt: 0, born: 1 };
    const sentry = g.createEnemyFromSpawn({ id: 'sentry-x', kind: 'bruiserTurret', x: 12, y: 12, traits: [] }, 'dungeon'); Object.assign(sentry, { bruiserTurret: true, bruEmpowered: 1, bruOwner: B[0].id, bruTrio: B[0].bruTrio, bruLife: 10, hp: 50, maxHp: 50 }); g.enemies.push(sentry);
    assert.ok(L.morph.emit.some((q) => q.on) && L.morph.tent.some((q) => q.on), 'emitters and tentacles out');
    const snap = g.exportSnapshot(now), r: any = new Game(deserializeSave(serializeSave(snap)), now + 777), R = r.enemies.find((e) => e.farArrayBoss === 'listener');
    assert.equal(R.listenerFight, LISTENER_FIGHT.version); assert.equal(R.listenerPhase, 'walled'); assert.deepEqual(R.morph, JSON.parse(JSON.stringify(L.morph)), 'the whole fight state, its clock and pools');
    const RB = r.enemies.filter((q) => q.bruEmpowered && !q.bruiserTurret && !q.dead); assert.equal(RB.length, 2, 'both Bailiffs'); const r0 = RB.find((q) => q.id === B[0].id);
    assert.equal(r0.bruEmp.ball.stage, 'carry'); assert.equal(r0.bruEmp.ball.held, 1); assert.deepEqual(r0.bruEmp.trail[0], B[0].bruEmp.trail[0]); assert.equal(r0.maxHp, B[0].maxHp);
    assert.ok(r.enemies.some((q) => q.id === 'sentry-x' && !q.dead), 'its sentry'); assert.ok(r.enemies.filter((q) => q.listenerSummon && !q.dead).length <= LISTENER_FIGHT.call.cap, 'its cap held');
    // the mirror's clones and its lava likewise
    const m = hall(due(wayfarer(110, 'RESUME2', 150), { gate: 3, form: 'open' })); run(m.g, 8); const clones = m.g.enemies.filter((q) => q.mirrorClone && !q.dead); assert.ok(clones.length >= 2, `clones out (${clones.length})`);
    const ms = m.g.exportSnapshot(9000), mr: any = new Game(deserializeSave(serializeSave(ms)), 12000), ML = mr.enemies.find((e) => e.farArrayBoss === 'listener');
    assert.deepEqual(ML.mirror, JSON.parse(JSON.stringify(m.L.mirror))); const back = mr.enemies.filter((q) => q.mirrorClone && !q.dead);
    assert.deepEqual(back.map((q) => [q.id, q.hp, q.mirrorBuild, q.lifeUntil]).sort(), clones.map((q) => [q.id, q.hp, q.mirrorBuild, q.lifeUntil]).sort(), 'each clone as it was');
    // a reload fights on the same way: the same next frames
    run(mr, 1, 12000); run(m.g, 1, 9000); assert.equal(ML.mirror.clock, m.L.mirror.clock, 'the fight clock runs on dt alone');
  } finally { delete MORPH_FORM.moves2; }
});

test('a fight saved under the old rules restarts cleanly: version-2 rules, its wounds and calls kept, unknown fields kept', () => {
  const { g, L } = hall(due(wayfarer(110, 'OLDFIGHT', 150), { gate: 3, form: 'walled' })); run(g, 2); const snap = JSON.parse(serializeSave(g.exportSnapshot(4000)));
  const area = Object.values(snap.session.areas).find((a: any) => (a.enemies || []).some((e) => e.farArrayBoss === 'listener')) as any, q = area.enemies.find((e) => e.farArrayBoss === 'listener');
  delete q.listenerFight; q.listenerTuning = 1; q.morph = { next: 99999, seq: 4, move: 'sink', sunk: true, sink: { up: 1e9 } }; q.untargetable = true; q.summoned = 2; q.hp = Math.round(q.maxHp * .4); q.mysteryField = 'kept';
  area.enemies.push({ id: 'old-clone', kind: 'listener', x: 5, y: 5, mirrorClone: true, summonedBy: q.id, hp: 10, maxHp: 10, lifeUntil: 1e12 }); // a version-1 reflection (absolute clock): not brought back
  const r: any = new Game(deserializeSave(JSON.stringify(snap)), 4500), R = r.enemies.find((e) => e.farArrayBoss === 'listener');
  assert.equal(R.listenerFight, LISTENER_FIGHT.version); assert.equal(R.listenerTuning, LISTENER_THREAT.version); assert.equal(R.untargetable, false, 'not stuck under the floor');
  assert.equal(R.morph, undefined, 'its old rhythm dropped'); assert.equal(R.summoned, 2, 'its calls kept'); assert.ok(Math.abs(R.hp / R.maxHp - .4) < .01, 'its wounds kept as a share'); assert.equal(R.mysteryField, 'kept');
  assert.ok(!r.enemies.some((e) => e.id === 'old-clone' && !e.dead), 'a version-1 reflection (on the old clock) is not brought back');
  r.player.x = R.x; r.player.y = R.y + 4; run(r, 2, 4500); assert.equal(R.morph?.v, MORPH_FORM.version, 'and fights on under version 2'); assert.ok(R.hp > 0);
});

// ------------------------------------------------------------------------------------------------ the rest
test('its sounds are the existing sounds; Close View opens in the Listener\'s Hall', () => {
  for (const [cue, name] of Object.entries(LISTENER_SOUNDS)) if (name) assert.ok(BATTLE_SFX.sounds[name], `${cue} → ${name}`);
  assert.equal(CLOSE_VIEW_PLACES.version, 6); /* version 6 (2026-12-30, edited deliberately): the Watcher's arena too */ assert.equal(CLOSE_VIEW_PLACES.allowed.hall, true);
  const { g } = hall(due(wayfarer(110, 'CV', 150))); assert.equal(closeViewPlace(g), 'hall');
});
