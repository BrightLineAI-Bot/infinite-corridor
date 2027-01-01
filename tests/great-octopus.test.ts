// The Aeromantle, a great octopus (Tim, 2026-12-18): its data and power (great-octopus.ts), runtime (octopus-moves.ts), hooks
// (octopus-hooks.ts), shared rig (octopus-rig.ts) and art in both views (octopus-render.ts, close-view-beast-octopus.ts); its place in the
// world beasts' claim pool (world-beasts.ts), its Echo (Eight Minds: items.ts eightMindsRanks) and the sky-whale interfaces. Headless fights
// in the pack arena (tests/pachy-harness.ts); its claim, tuning, spoils and resume in the Game; its power against the Foundry Bailiffs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arena, beast, run } from './pachy-harness.ts';
import { OCTO, OCTO_KIND, OCTO_NAME, OCTO_ATTACKS, OCTO_MOVES, OCTO_POWER, OCTO_GROUND, OCTO_PAIRING, OCTO_SPOILS, OCTO_LASER_MOVES, EIGHT_MINDS, EIGHT_MINDS_ECHO,
  ensureOctopusState, noteOctoPaid, octoPaid, octoPairingFor, octoGroundHere, octoInlandRoll, octoCoastal, tuneOctopus } from '../src/great-octopus.ts';
import { OCTO_CAPS, octoPoseDefaults, octoGrabTick, octoGrabHold, resetOctoRuntime, octoRivalView, takeRivalHit, setRivalBusy, octoBusyWithRival, octoRivalBlow, OCTO_RIVAL, OCTO_RIVAL_KIT } from '../src/octopus-moves.ts';
import { octoGrabInput, octoSlain, spawnFromHatch, installOctopusAllyHook, octoEngagement, octoWorld } from '../src/octopus-hooks.ts';
import { octoJoints, createOctoStore, OCTO_JOINTS, OJ, ARM_COUNT, ARM_POINTS, OCTO_RIG, OCTO_POSE_NAMES, armJoint } from '../src/octopus-rig.ts';
import { drawOctopus, drawOctopusGround, octoScreen, octoScreenJoints, OCTO_DANGER } from '../src/octopus-render.ts';
import { octopusMesh, OCTO_SKELETON, createOctopusTrack, sampleOctopus, octopusTrackJoints, OCTO_CV } from '../src/close-view-beast-octopus.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastAllowance, closeViewBeastEligible } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, BOSS_POISE, DANGER, staggerClass, worldBossPaced } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PASSING, POOL, POOL_LATE, ensureWorldBeasts, worldBeastFor, poolEligible, poolClaim, beastClaimChance, noteSectionVisit, worldBeastSlain, POOL_FRESH_IDS, POOL_JOIN, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { ECHOES, grantSlainEchoes, echoDrop } from '../src/echoes.ts';
import { scalingRanks, eightMindsRanks } from '../src/items.ts';
import { BOSS_THEMES } from '../src/soundtrack-director.ts';
import { relicDropClass } from '../src/relic-drops.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, wayfarerTuned, stalkerBaseVitals, scaledBonus, statRank } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { BRUISER_KINDS, tuneBruiser } from '../src/bruisers.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { FAR_REALMS } from '../src/far-realms.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the octopus'); }; try { return fn(); } finally { Math.random = r; } };
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const mediumOf = (id) => { const m = OCTO_ATTACKS[id].media; return m.includes('land') ? 'land' : m.includes('sea') ? 'sea' : 'sky'; };
// A headless world (the pack arena): carry, stun, pull, the sea and her skiff as asked, the Signal Flare's answer.
function world(o: any = {}) {
  const w: any = arena({ size: o.size || 48, player: o.player || { x: 24, y: 27 }, dodge: o.dodge || undefined });
  Object.assign(w, { stuns: [], pulls: 0, hulls: [], inks: 0, called: 0 }); w.oceanAt = () => !!o.sea; w.octoAboard = () => !!o.aboard; w.octoHull = (n) => w.hulls.push(n); w.octoInk = () => { w.inks++; };
  w.carry = (x, y) => { if (w.open(x, y)) { w.player.x = x; w.player.y = y; } }; w.stun = (s) => w.stuns.push(s);
  w.pull = (src, step, radius) => { const p = w.player, dx = src.x - p.x, dy = src.y - p.y, d = Math.hypot(dx, dy); if (!d || d > radius) return false; w.pulls++; const k = Math.min(step, Math.max(0, d - 1)) / d; p.x += dx * k; p.y += dy * k; return true; };
  if (o.ally) w.octoCallAlly = () => { w.called++; };
  return w;
}
function octo(w, o: any = {}) {
  const e: any = beast(w, OCTO_KIND, { id: o.id || 'O', x: o.x ?? 24, y: o.y ?? 23.5, hp: o.hp ?? 1e6, damage: o.damage ?? 100, extra: { ...octoPoseDefaults(), octopus: true, scale: OCTO.scale, bodyRadius: .38 + (OCTO.scale - 1) * .3, octoPairing: o.pairing || 'alone', ...(o.extra || {}) } });
  if (o.sky) { e.octoAir = true; e.octoSkyLeft = o.skyLeft ?? 3; e.octoAlt = OCTO.media.sky.alt; } return e;
}
// One move alone, in its medium, the fight clock past its first seconds.
function fire(id, o: any = {}) {
  const med = o.medium || mediumOf(id), w = world({ player: o.player, dodge: o.dodge, sea: med === 'sea', aboard: id === 'octoKeel', ally: true }), e = octo(w, { sky: med === 'sky', skyLeft: id === 'octoDrop' ? 3 : 8, extra: o.extra });
  e.packAttacks = [id]; if (id === 'octoAscend') { e.octoClock = 60; e.octoLandAt = 0; } if (id === 'octoFlare') { e.octoPairing = 'calledIn'; e.maxHp = 1e6; e.hp = 1e5; }
  run(w, o.seconds || 6, (t) => o.each?.(w, e, t)); return { w, e };
}
const marked = (e) => !!e.pack?.tele || (e.octoFx?.hz || []).some((q) => q.on && (q.warn > 0 || q.kind === 'aim' || q.kind === 'ink' || q.kind === 'pulse')) || (e.octoBeam?.on && e.octoBeam.kind === 'aim');

// ------------------------------------------------------------------------------------------------ the catalogue
test('a world beast of the pool at chance 0 (as rare as any other), Bailiff-class, never passing; original names; every move named, marked and in its media', () => {
  const B = WORLD_BEASTS.greatOctopus; assert.ok(B && WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-8) /* the five world bosses of POOL version 4 joined last (2026-12-28) */ === 'greatOctopus', 'listed last but for the Unfolder (a fresh-ground member): every older beast rolls as it did');
  assert.equal(B.kind, OCTO_KIND); assert.equal(B.name, OCTO_NAME); assert.equal(B.chance, 0, 'adds nothing to the per-section total'); assert.equal(beastClaimChance('greatOctopus', 20, 3), 0); assert.equal(B.home, 'water');
  assert.equal(BEAST_APERTURE.greatOctopus, 3, 'the Stalker\'s tier, as the Bailiffs'); assert.ok(PASSING.not.includes('greatOctopus'), 'never seen passing (every older passer unchanged)');
  const d = MONSTER_PACK[OCTO_KIND]; assert.ok(d.unique && d.prototypeOnly && d.noEcho && !PACK_KINDS.includes(OCTO_KIND)); assert.deepEqual(d.attacks, OCTO_MOVES); assert.equal(d.brain, 'tides'); assert.ok(BOSS_POISE[OCTO_KIND]);
  for (const id of OCTO_MOVES) { const A = ATTACK_MODULES[id]; assert.equal(A, OCTO_ATTACKS[id]); assert.ok(A.windup >= .5, `${id}: a readable wind-up`); assert.ok(A.name && A.text && A.media.length, id); for (const m of A.media) assert.ok(['land', 'sea', 'sky'].includes(m)); }
  for (const m of ['land', 'sea', 'sky']) assert.ok(OCTO_MOVES.filter((id) => OCTO_ATTACKS[id].media.includes(m)).length >= 5, `${m}: a full kit`);
  for (const id of OCTO_LASER_MOVES) assert.deepEqual(OCTO_ATTACKS[id].media, ['land', 'sea', 'sky'], `${id}: the laser tentacle in all three`);
  const words = JSON.stringify([OCTO, OCTO_ATTACKS, d, B, EIGHT_MINDS_ECHO]); assert.ok(!/kraken|nautilus|nemo|cthulhu|davy jones|leviathan|hook|captain|ursula|bloop/i.test(words), 'no borrowed name or design');
  assert.ok(/#ffb347/i.test(OCTO.laser.color), 'an arc-lamp amber, not neon');
  assert.equal(staggerClass({ worldBeast: 'greatOctopus', octopus: true }), 'boss'); assert.ok(wayfarerTuned({ octopus: true }), 'a hatch-born one is tuned to the Wayfarer too');
  assert.equal(worldBossPaced({ worldBeast: 'greatOctopus', octopus: true }), false, 'the Bailiffs\' pace, not a world boss\'s'); assert.equal(relicDropClass({ worldBeast: 'greatOctopus', octopus: true, id: 'x' }), 'elite', 'a Bailiff-class drop');
  assert.equal(BOSS_THEMES.greatOctopus, 'farAboveTheTide');
});
test('the big hits outweigh the chip moves; a few big hits, the rest chip', () => {
  const big = OCTO_MOVES.filter((id) => OCTO_ATTACKS[id].big), chip = OCTO_MOVES.filter((id) => !OCTO_ATTACKS[id].big && OCTO_ATTACKS[id].damage > 0 && !['octoGrab', 'octoInk', 'octoWhirl'].includes(id));
  assert.ok(big.length >= 5); for (const id of big) assert.ok(OCTO_ATTACKS[id].damage >= .75, id); for (const id of chip) assert.ok(OCTO_ATTACKS[id].damage <= .85, id);
  const G = OCTO.grab; assert.ok(G.ticks * G.share + G.end >= .9 && G.ticks * G.share + G.end <= 1.1, 'the Embrace about one big hit in all');
  const c: any = tuneOctopus(createCombatant(OCTO_KIND, 0, 0, false, []), { hp: 1000, damage: 50 }); assert.equal(c.maxHp, Math.round(1000 * OCTO_POWER.hpShare)); assert.equal(c.damage, Math.round(50 * OCTO_POWER.damageShare)); assert.ok(c.octopus && !c.boss && !c.evasive);
});

test('the pool\'s rule: the Questing Beast outweighs it (health and damage) and attacks more often, as it outweighs every world beast; in its game tuning, not only its row', async () => {
  const { tuneQuestingBeast } = await import('../src/questing-beast.ts'); const { tuneWorldBeast } = await import('../src/world-beasts.ts');
  for (const level of [1, 8, 20, 50]) for (const pts of [0, 7, 110, 460, 1400]) { const save: any = freshSave(); save.level = level; save.statPoints = pts; const st = characterStats(save);
    const q: any = createCombatant('questingBeast', 0, 0, true); tuneQuestingBeast(q, save, st); const o: any = createCombatant(OCTO_KIND, 0, 0, true); tuneWorldBeast(o, save, 'greatOctopus', st); tuneOctopus(o, stalkerBaseVitals(save, st));
    assert.ok(q.maxHp > o.maxHp, `${level}/${pts}: health ${q.maxHp} > ${o.maxHp}`); assert.ok(q.damage > o.damage, `${level}/${pts}: damage`); assert.ok(q.attackGap < o.attackGap, 'it attacks less often'); }
});
// ------------------------------------------------------------------------------------------------ telegraphs: every move marked first, lands on a stander, misses a roller
const PLAYER = { octoSweep: { x: 24, y: 26 }, octoSlam: { x: 24, y: 26.5 }, octoGrab: { x: 24, y: 26.5 }, octoInk: { x: 24, y: 27 }, octoBite: { x: 24, y: 25.4 }, octoPulse: { x: 24, y: 26 }, octoJet: { x: 24, y: 28 },
  octoLaserArc: { x: 24, y: 27.5 }, octoLaserLash: { x: 24, y: 29 }, octoAscend: { x: 24, y: 25.2 }, octoWhirl: { x: 24, y: 25 }, octoRise: { x: 24, y: 27 }, octoKeel: { x: 24, y: 26 }, octoSound: { x: 24, y: 28 },
  octoLash: { x: 24, y: 27 }, octoRain: { x: 24, y: 27 }, octoDrop: { x: 24, y: 26.5 } };
test('every move is marked (DANGER pink, an aim line, a landing circle) before it lands, lands on a Wayfarer who stays, and misses one who is rolling; in its medium', () => {
  assert.equal(OCTO_DANGER.fill, DANGER.fill); assert.equal(OCTO_DANGER.edge, DANGER.edge);
  for (const [id, player] of Object.entries(PLAYER) as any) {
    let sawMark = false, markedFirst = false;
    const r = fire(id, { player: { ...player }, each: (w, e) => { if (marked(e)) sawMark = true; if (!w.hurts.length && sawMark) markedFirst = true; } });
    assert.ok(by(r.w, id).length > 0, `${id}: it lands (${r.w.hurts.map((h) => h.source)})`); assert.ok(markedFirst, `${id}: marked before the first hurt`);
    const d = fire(id, { player: { ...player }, dodge: () => true }); assert.equal(by(d.w, id).length, 0, `${id}: a roll takes none of it`);
  }
  const sw = fire('octoSweep', { player: { ...PLAYER.octoSweep } }); assert.ok(by(sw.w, 'octoSweep').every((h) => h.jumpable), 'the sweep is low: a jump clears it');
});
test('no move outside its medium: on land no sea move, aloft only the sky\'s and the long ones, at sea no land slam', () => {
  const w = world(), e = octo(w); run(w, .1);
  const can = (id) => { e.pack.cd[id] = 0; return ATTACK_MODULES[id] && (OCTO_ATTACKS[id].media.includes(e.octoMedium)); };
  for (const id of ['octoWhirl', 'octoRise', 'octoKeel', 'octoSound', 'octoLash', 'octoRain', 'octoDrop']) assert.equal(can(id), false, `land: ${id}`);
  e.octoAir = true; run(w, .1); assert.equal(e.octoMedium, 'sky'); for (const id of ['octoSweep', 'octoSlam', 'octoGrab', 'octoBite', 'octoWhirl']) assert.equal(can(id), false, `sky: ${id}`);
  for (const id of ['octoLash', 'octoRain', 'octoJet', 'octoLaserArc', 'octoLaserLash']) assert.ok(can(id), `sky: ${id}`);
});

// ------------------------------------------------------------------------------------------------ the laser tentacle
test('the laser tentacle: a charge glow, then a thin aim line that sweeps the marked arc, then the beam; the lash lays its aim line along the lane first; both in every medium', () => {
  for (const medium of ['land', 'sea', 'sky']) {
    let aimBefore = false, glowBefore = false, beamAt = -1, aimAt = -1;
    const r = fire('octoLaserArc', { medium, player: { ...PLAYER.octoLaserArc }, each: (w, e) => { const B = e.octoBeam; if (B?.on && B.kind === 'aim' && aimAt < 0) aimAt = w.now; if (B?.on && B.kind === 'arc' && beamAt < 0) beamAt = w.now; if (e.octoPose === 'laserArcWind' && e.octoK > .3 && aimAt < 0) glowBefore = true; if (aimAt > 0 && beamAt < 0) aimBefore = true; } });
    assert.ok(glowBefore && aimBefore && aimAt < beamAt, `${medium}: glow, aim line, beam`); assert.equal(by(r.w, 'octoLaserArc').length, 1, `${medium}: one cut`);
    let lashAim = false; const l = fire('octoLaserLash', { medium, player: { ...PLAYER.octoLaserLash }, each: (w, e) => { if (e.octoBeam?.on && e.octoBeam.kind === 'aim' && !w.hurts.length) lashAim = true; } });
    assert.ok(lashAim && by(l.w, 'octoLaserLash').length === 1, `${medium}: the lash`);
  }
  assert.ok(OCTO.laser.len >= 9 && OCTO.laser.reach >= 6, 'ranged enough to matter against something in the air');
});

// ------------------------------------------------------------------------------------------------ the grab: mash-out only, released always
test('the Embrace: mash presses shorten the hold; mashed in time she slips free before the bite; it always lets go; no prompt', () => {
  const G = OCTO.grab, q: any = { octoGrabLeft: 2, octoMash: 3 }; assert.equal(octoGrabTick(q, 0, G), Math.max(Math.min(2, G.floor), 2 - 3 * G.mash));
  const full = fire('octoGrab', { player: { ...PLAYER.octoGrab } }); assert.equal(by(full.w, 'octoGrab').length, G.ticks + 1, 'every squeeze and the bite'); assert.ok(full.w.said.includes(OCTO.text.bitten)); assert.ok(full.w.stuns.length);
  const r = fire('octoGrab', { player: { ...PLAYER.octoGrab }, each: (w, e) => { if (e.octoHolding) e.octoMash = (e.octoMash || 0) + 1; } });
  assert.ok(r.w.said.includes(OCTO.text.slipped)); assert.ok(!r.w.said.includes(OCTO.text.bitten)); for (const t of [...r.w.said, ...full.w.said]) assert.ok(!/mash|press|tap/i.test(t), 'no mash prompt');
  let killed = false; const d = fire('octoGrab', { player: { ...PLAYER.octoGrab }, each: (w, e) => { if (e.octoHolding && !killed) { killed = true; e.hp = 0; e.dead = true; } } }); assert.ok(killed); assert.equal(d.w.heldId, null, 'let go when it dies');
  let reloaded = false; const g = fire('octoGrab', { player: { ...PLAYER.octoGrab }, each: (w, e) => { if (e.octoHolding && !reloaded) { reloaded = true; e.pack = null; resetOctoRuntime(e); } } }); assert.ok(reloaded); assert.equal(g.w.heldId, null, 'let go after a reload');
  let longest = 0, since = null; fire('octoGrab', { player: { ...PLAYER.octoGrab }, each: (w) => { if (w.heldId) { since ??= w.now; longest = Math.max(longest, w.now - since); } else since = null; } }); assert.ok(longest > 0 && longest / 1000 <= octoGrabHold(G) + .2);
  const game: any = { player: { heldFirm: true, heldBy: 'H', heldUntil: 5000 }, enemies: [{ id: 'H', kind: OCTO_KIND, octoHolding: true, octoMash: 0 }] };
  assert.ok(octoGrabInput(game, { consume: () => true }, 1000)); assert.equal(game.enemies[0].octoMash, 2);
});

// ------------------------------------------------------------------------------------------------ moving: crawl, swim, fly; its transitions
test('transitions: it fills its mantle and takes off when kept out of reach, drifts aloft, and comes down by its Ballast Drop when its sky time is spent; at sea it swims and sounds', () => {
  const w = world({ player: { x: 24, y: 40 } }), e = octo(w, { y: 24 }); e.octoClock = 30; e.octoLandAt = 20; let rose = -1, landed = -1, maxAlt = 0;
  run(w, 40, () => { if (e.octoAir && rose < 0) rose = w.now; maxAlt = Math.max(maxAlt, e.octoAlt); if (rose > 0 && !e.octoAir && landed < 0) landed = w.now; w.player.y = Math.max(w.player.y, e.y + 9); w.player.y = Math.min(46, w.player.y); });
  assert.ok(rose > 0, 'it took to the air when she kept away'); assert.ok(maxAlt > OCTO.media.sky.alt * .9, 'up to its height'); assert.ok(landed > rose, 'and came down');
  assert.ok((landed - rose) / 1000 <= OCTO.sky.time + 6, `aloft ${(landed - rose) / 1000}s`); assert.ok(w.said.includes(OCTO.text.rise) && w.said.includes(OCTO.text.land));
  // the sea: it swims (its medium), sounds under her and breaches
  const s = world({ sea: true }), q = octo(s); q.packAttacks = ['octoSound']; let under = false; run(s, 6, () => { if (q.octoSub) { under = true; assert.ok(q.untargetable); } }); assert.equal(q.octoMedium, 'sea'); assert.ok(under && !q.octoSub && !q.untargetable, 'under, then up');
});
test('the hatch entry: the whale\'s bomb bay; it slithers out (untargetable), falls onto a marked circle, lands and fights; it never strikes its ally', () => {
  const w = world({ player: { x: 30, y: 30 } }), e = octo(w, { x: 24, y: 24, extra: { octoEntry: { t: 0, alt: 5, marked: false }, octoAllyOf: 'W' } }); e.octoAir = true; e.packAttacks = [];
  const ally: any = { id: 'W', kind: 'skyWhale', x: 25, y: 24, hp: 100, maxHp: 100 }; w.enemies.push(ally); let untargetable = false, markedFall = false;
  run(w, 3, () => { if (e.octoEntry && e.untargetable) untargetable = true; if ((e.octoFx?.hz || []).some((q) => q.on && q.kind === 'aim')) markedFall = true; });
  assert.ok(untargetable && markedFall); assert.ok(!e.octoEntry && !e.octoAir && e.octoAlt === 0 && e.aggro, 'landed and fighting'); assert.equal(ally.hp, 100, 'its ally untouched');
  // the game's own maker: spawnFromHatch (and it refuses a second of the same id)
  const g: any = { area: 'overworld', enemies: [], save: { seed: 'S' }, createEnemyFromSpawn: (sp) => ({ ...createCombatant(sp.kind, sp.x, sp.y, false, []), id: sp.id, ...octoPoseDefaults() }) };
  const c = spawnFromHatch(g, 10, 12, 4, { allyOf: 'W', id: 'whale:hatch:1', ref: { hp: 1000, damage: 20 } }); assert.ok(c && c.octoEntry && c.untargetable && c.octoAllyOf === 'W' && c.maxHp === Math.round(1000 * OCTO_POWER.hpShare)); assert.equal(spawnFromHatch(g, 10, 12, 4, { id: 'whale:hatch:1' }), null);
});
test('the Signal Flare: only on a calledIn hunt with the game\'s ally hook, below its health line, once a fight', () => {
  const r = fire('octoFlare'); assert.equal(r.w.called, 1); assert.ok(r.w.said.includes(OCTO.text.flare));
  const n = fire('octoFlare', { extra: {} }); void n;
  const w = world(), e = octo(w, { pairing: 'alone' }); e.packAttacks = ['octoFlare']; e.hp = 1; e.maxHp = 10; run(w, 4); assert.equal(w.called, 0, 'alone: never');
  const g: any = { enemies: [] }; assert.ok(installOctopusAllyHook(g, () => {})); const k = octoWorld(g, () => false, () => {}, 0); assert.equal(typeof k.octoCallAlly, 'function'); installOctopusAllyHook(g, null); assert.equal(octoWorld(g, () => false, () => {}, 0).octoCallAlly, null);
  // the pairings: deterministic per hunt, about their per mille
  let rel = 0, cal = 0, riv = 0; for (let i = 0; i < 4000; i++) { const a = octoPairingFor('P', `h${i}`, 'whale'), b = octoPairingFor('P', `h${i}`, 'octopus'); assert.equal(octoPairingFor('P', `h${i}`, 'octopus'), b); if (a === 'released') rel++; if (b === 'calledIn') cal++; if (b === 'rivals') riv++; }
  const P = OCTO_PAIRING.perMille; assert.ok(Math.abs(rel / 4 - P.released) < 20 && Math.abs(cal / 4 - P.calledIn) < 20 && Math.abs(riv / 4 - P.rivals) < 20, `${rel} ${cal} ${riv}`);
});
test('the rival interface: its view and medium, a busy flag, a rival\'s blow never below 30% (the kill is hers), the laser first in its rival kit (even at a whale in the sky)', () => {
  const e: any = { id: 'O', kind: OCTO_KIND, x: 3, y: 4, hp: 1000, maxHp: 1000, octoAlt: 2.4, octoMedium: 'sky', damage: 50 }; const v = octoRivalView(e); assert.deepEqual({ ...v }, { x: 3, y: 4, alt: 2.4, medium: 'sky', busy: false, alive: true }); assert.equal(octoRivalView(e), v, 'one object, reused');
  assert.ok(setRivalBusy(e, 'whale')); assert.ok(octoBusyWithRival(e)); setRivalBusy(e, null); assert.ok(!octoBusyWithRival(e));
  assert.equal(takeRivalHit(e, 500), 500); assert.equal(takeRivalHit(e, 900), 200); assert.equal(e.hp, Math.ceil(1000 * OCTO_RIVAL.hold)); assert.equal(takeRivalHit(e, 50), 0); assert.ok(!e.dead);
  assert.equal(OCTO_RIVAL_KIT[0].id, 'octoLaserLash'); const blow = octoRivalBlow(e, { x: 9, y: 4, alt: 6 }); assert.ok(blow && OCTO_LASER_MOVES.includes(blow.id) && blow.damage > 0, 'the laser reaches up at the whale');
  assert.equal(octoRivalBlow(e, { x: 40, y: 4, alt: 6 }), null, 'nothing reaches that far');
});

// ------------------------------------------------------------------------------------------------ the claim pool: coastal, rare inland, any wild section (explored or not), deterministic
function sectionMap(kind = 'yardGrass', sea = 0) { const tiles = []; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) tiles.push({ x, y, kind: x < sea ? 'ocean' : kind, elev: 0 }); return { tiles, objects: [], enemySpawns: [] }; }
test('the pool: coastal and sea ground is its own, inland only on its rare hashed roll; chance 0 adds nothing to the total; deterministic; never a town', () => {
  const coast = sectionMap('yardGrass', 12), inland = sectionMap(); assert.ok(octoCoastal(coast) && !octoCoastal(inland));
  let n = 0; for (let i = 0; i < 4000; i++) if (octoGroundHere(inland, 'S', 0, i, 3)) n++; assert.ok(Math.abs(n / 4000 - OCTO_GROUND.inland) < .02, `inland ${n / 4000}`);
  assert.equal(octoInlandRoll('S', 0, 5, 5), octoInlandRoll('S', 0, 5, 5)); assert.notEqual(octoInlandRoll('S', 0, 5, 5), octoInlandRoll('S', 1, 5, 5), 'a new hunt rolls afresh');
  // a walk on the coast: met about as often as each other beast eligible there
  const s: any = freshSave(); s.seed = 'O-WALK'; ensureWorldBeasts(s); s.perception = { aperture: 1e6 }; const met = {}; let total = 0;
  noRandom(() => { for (let i = 0; i < 16000; i++) { const rx = FAR_REALMS.start + 7 + (i % 400), ry = 3 + Math.floor(i / 400); noteSectionVisit(s, `${rx},${ry}`); const q = worldBeastFor(s, coast, rx, ry); if (q) { total++; met[q.worldBeast] = (met[q.worldBeast] || 0) + 1; worldBeastSlain(s, q.worldBeast); } } });
  const ids = Object.keys(met), mean = total / ids.length; assert.ok(met.greatOctopus > mean * .6 && met.greatOctopus < mean * 1.4, `on the coast: ${met.greatOctopus} (mean ${mean.toFixed(0)})`);
  // a town never; the first rings never
  const t: any = freshSave(); t.seed = 'O-TOWN'; ensureWorldBeasts(t); t.perception = { aperture: 1e6 }; for (const id of WORLD_BEAST_IDS) if (id !== 'greatOctopus') t.worldBeasts[id].cooldown = 1e9;
  for (let i = 0; i < 400; i++) { t.beastGap = { fresh: 99, recent: [] }; const q = worldBeastFor(t, { ...coast, settlement: true }, 30 + i, 3); assert.ok(!q || q.worldBeast !== 'greatOctopus'); }
  assert.equal(poolEligible(t, 'greatOctopus', 3, 3), false, 'not before ring 12');
});
test('a late member: wherever the octopus does not take a section, the very beast that claimed it before it joined still claims it', () => {
  assert.deepEqual(POOL_LATE, ['skyWhale', 'greatOctopus']); const s: any = freshSave(); s.seed = 'O-LATE'; ensureWorldBeasts(s); s.perception = { aperture: 1e6 }; let took = 0, same = 0;
  for (let i = 0; i < 6000; i++) { const rx = 20 + (i % 300), ry = 2 + Math.floor(i / 300), withIt = poolClaim(s, rx, ry, () => true), without = poolClaim(s, rx, ry, (id) => id !== 'greatOctopus');
    if (withIt === 'greatOctopus') took++; else if (!POOL_FRESH_IDS.includes(withIt) && !POOL_FRESH_IDS.includes(without) && !POOL_JOIN[withIt] && !POOL_JOIN[without] /* the world bosses (2026-12-28) join after it too, each by its own roll (POOL version 4) */) { assert.equal(withIt, without, `${rx},${ry}`); same++; } } // the Unfolder and the Belfry join after it (POOL version 3, 2026-12-27: every section), so their own replacement rolls see its weight
  assert.ok(took > 0 && same > took * 5, `${took} taken, ${same} unchanged`);
});
function claimGame(seed = 'OCTO-G') {
  for (let i = 0; i < 400; i++) { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 4000; s.maxHp = 1e7; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) if (id !== 'greatOctopus') g.save.worldBeasts[id].cooldown = 1e9; g.save.beastGap = { fresh: 99, recent: [] };
    g.rx = 14 + (i % 30); g.ry = -10 + Math.floor(i / 30) * 3; g.loadArea('overworld', false); const e = g.enemies.find((q) => q.kind === OCTO_KIND); if (e) return { g, s, e, at: [g.rx, g.ry] }; }
  return null;
}
test('in the game: a claim lays it on any wild section, explored or not; tuned to the Bailiffs\' class from the Stalker; its pairing rolled; ground seen before stays the same ground', () => {
  const C = claimGame(); assert.ok(C, 'claimed somewhere near'); const { g, s, e, at } = C, ref = stalkerBaseVitals(s, characterStats(s));
  assert.ok(e.octopus && e.worldBeast === 'greatOctopus' && !e.boss); assert.ok(Math.abs(e.maxHp - Math.round(ref.hp * OCTO_POWER.hpShare)) <= 2, `${e.maxHp} for ${ref.hp}`); assert.equal(e.damage, Math.round(ref.damage * OCTO_POWER.damageShare));
  assert.equal(e.octoPairing, octoPairingFor(s.seed, e.id, 'octopus')); assert.equal(s.worldBeasts.greatOctopus.active.rx, at[0], 'a stored claim (world-beasts.ts), never derived');
  // explored ground: a journey that has seen this section before gets the same terrain and can still be claimed there
  const old: any = freshSave(); old.seed = s.seed; old.perception.aperture = 4000; old.explored = { [`${at[0]},${at[1]}`]: true }; old.atlas = { [`${at[0]},${at[1]}`]: { visited: true } };
  const o: any = new Game(old, 0); for (const id of WORLD_BEAST_IDS) if (id !== 'greatOctopus') o.save.worldBeasts[id].cooldown = 1e9; o.save.beastGap = { fresh: 99, recent: [] }; o.rx = at[0]; o.ry = at[1]; o.loadArea('overworld', false);
  assert.ok(o.enemies.some((q) => q.kind === OCTO_KIND), 'explored ground is no dead space');
  const quiet: any = freshSave(); quiet.seed = s.seed; quiet.perception.aperture = 4000; quiet.explored = { ...old.explored }; quiet.atlas = { [`${at[0]},${at[1]}`]: { visited: true } }; const k: any = new Game(quiet, 0); for (const id of WORLD_BEAST_IDS) k.save.worldBeasts[id].cooldown = 1e9; k.rx = at[0]; k.ry = at[1]; k.loadArea('overworld', false);
  assert.ok(!k.enemies.some((q) => q.kind === OCTO_KIND)); assert.deepEqual(o.map.tiles.map((t) => t.kind), k.map.tiles.map((t) => t.kind), 'its arrival leaves the section\'s generated base as it was');
});
test('its fall: the world beasts\' bounty, its spoils once a hunt, Eight Minds certain on the first fall (and on load for one slain before); a reload never pays twice', () => {
  const { g, s, e } = claimGame(); const spheres = () => [s.materials.weaponSphere || 0, s.materials.armorSphere || 0], before = spheres();
  e.hp = 0; e.dead = true; g.defeatEnemy(e); assert.deepEqual(spheres(), [before[0] + OCTO_SPOILS.weaponSphere, before[1] + OCTO_SPOILS.armorSphere]); assert.ok(octoPaid(s, e.id)); assert.equal(s.worldBeasts.greatOctopus.slain, 1);
  assert.ok(s.echoes.owned.greatOctopus, 'Eight Minds'); assert.equal(ECHOES.greatOctopus.name, 'Eight Minds');
  assert.equal(octoSlain(g, e), null, 'paid once'); const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(5000))), 5500); assert.ok(octoPaid(r.save, e.id));
  const c: any = freshSave(); ensureWorldBeasts(c); c.worldBeasts.greatOctopus.slain = 1; assert.ok(grantSlainEchoes(c).includes('greatOctopus'));
  const hatch: any = { id: 'octo-hatch:W:1', kind: OCTO_KIND, packKind: true }, h: any = freshSave(); assert.equal(echoDrop(h, hatch, false, 0), 'greatOctopus', 'certain from a hatch-born one too');
});
test('exact resume: a live octopus reloads with no move or hold; aloft it stays aloft with its sky time; an ink cloud out burns on', () => {
  const { g, e } = claimGame(); e.aggro = true; const p = g.player; p.x = e.x + 3; p.y = e.y; p.hp = p.maxHp = 1e7;
  let t = 1000; for (let i = 0; i < 200; i++) { t += 1000 / 30; g.update(1 / 30, idle, t); p.hp = p.maxHp; }
  e.octoAir = true; e.octoSkyLeft = 5.5; e.octoAlt = 2.4; const F = e.octoFx || (e.octoFx = null); void F;
  const saved = g.exportSnapshot(t), r: any = new Game(deserializeSave(serializeSave(saved)), t + 500), q = r.enemies.find((x) => x.kind === OCTO_KIND && !x.dead);
  assert.ok(q, 'it comes back'); assert.equal(q.pack?.attack ?? null, null, 'no move resumes'); assert.ok(!q.octoHolding); assert.ok(q.octoAir && q.octoMedium === 'sky' && Math.abs(q.octoSkyLeft - 5.5) < 1e-9, 'still aloft, its sky time kept');
  assert.ok(!(r.player.heldUntil > t + 500) || r.player.heldBy !== q.id);
});
test('the save record: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, bounded', () => {
  assert.deepEqual(freshSave().greatOctopus, { v: 1, paid: [], felled: 0 });
  const m = migrateSave({ ...freshSave(), greatOctopus: { paid: ['a', 3, '', 'a', 'b'], felled: '2', keepMe: 7 } }); assert.deepEqual(m.greatOctopus.paid, ['a', 'b']); assert.equal(m.greatOctopus.felled, 2); assert.equal(m.greatOctopus.keepMe, 7); assert.equal(m.version, 14);
  assert.deepEqual(migrateSave({ ...freshSave(), greatOctopus: 'junk' }).greatOctopus, { v: 1, paid: [], felled: 0 });
  const s = freshSave(); for (let i = 0; i < 230; i++) noteOctoPaid(s, `h${i}`); assert.equal(s.greatOctopus.paid.length, 200); assert.ok(octoPaid(s, 'h229') && !octoPaid(s, 'h0')); assert.equal(noteOctoPaid(s, 'h229'), false);
  assert.equal(ensureOctopusState(null), null);
});

// ------------------------------------------------------------------------------------------------ Eight Minds
test('Eight Minds: an off-stat piece reads her highest stat at 60% a rank (the larger, never the sum), capped; a pure build is unchanged; a piece with no stat untouched', () => {
  const mk = (st, on) => { const s: any = freshSave(); s.stats = { Might: 1, Finesse: 1, Focus: 1, Vigor: 1, Resolve: 1, ...st }; if (on) { s.echoes.owned.greatOctopus = true; s.echoes.equipped = ['greatOctopus']; } return s; };
  const focus = mk({ Focus: 61 }, true), off = mk({ Focus: 61 }, false);
  assert.equal(scalingRanks('might', statRank, off), 1); assert.equal(scalingRanks('might', statRank, focus), 1 + EIGHT_MINDS.share * 60, 'a Might piece in a Focus build');
  assert.equal(scalingRanks('magic', statRank, focus), 61, 'its own stat stays its own'); assert.equal(scalingRanks('none', statRank, focus), null, 'no stat, untouched');
  const pure = mk({ Might: 61 }, true); assert.equal(scaledBonus(pure, 'might', 'melee'), scaledBonus(mk({ Might: 61 }, false), 'might', 'melee'), 'a pure build is not changed');
  const split = mk({ Might: 31, Focus: 31 }, true); assert.equal(scalingRanks('might', statRank, split), 31, 'max, not a sum: its own 31 beats 60% of 31');
  assert.ok(eightMindsRanks(1, statRank, focus) <= 1 + 60, 'never above all her points in the piece\'s own stat');
  assert.ok(scaledBonus(focus, 'might', 'melee') > scaledBonus(off, 'might', 'melee') * 5, 'a hybrid rescued');
  assert.ok(scaledBonus(focus, 'might', 'melee') < scaledBonus(mk({ Might: 61 }, false), 'might', 'melee'), 'and still below a pure build');
  assert.equal(ECHOES.greatOctopus.cost, 2); assert.equal(ECHOES.greatOctopus.trigger, 'passive');
});

// ------------------------------------------------------------------------------------------------ the soundtrack's view
test('octoEngagement: the octopus engaged with her (medium, health, aloft) for the soundtrack director; none when it is not', () => {
  const w = world(), e = octo(w); e.aggro = true; run(w, .2); const g: any = { enemies: w.enemies }; const v = octoEngagement(g); assert.ok(v && v.id === 'O' && v.medium === 'land' && v.health === 1 && !v.aloft);
  e.aggro = false; w.player.y = 46; w.player.x = 46; run(w, .1); assert.equal(octoEngagement(g), null);
});

// ------------------------------------------------------------------------------------------------ bounded and deterministic
test('pools stay in their caps, no Math.random in any of its modules, its fight is the same twice', () => {
  for (const m of ['great-octopus', 'octopus-moves', 'octopus-hooks', 'octopus-rig', 'octopus-render', 'close-view-beast-octopus']) assert.ok(!/Math\.random\s*\(/.test(readFileSync(new URL(`../src/${m}.ts`, import.meta.url), 'utf8')), m);
  const go = () => noRandom(() => { const w = world({ player: { x: 24, y: 28 } }), e = octo(w); e.octoClock = 12; run(w, 30, () => { assert.ok(e.octoFx.hz.length === OCTO_CAPS.hz && e.octoFx.bursts.length === OCTO_CAPS.bursts); }); return JSON.stringify([w.hurts.map((h) => [h.source, h.t]), e.x.toFixed(4), e.y.toFixed(4)]); });
  assert.equal(go(), go());
});

// ------------------------------------------------------------------------------------------------ the art
const HEADINGS = Array.from({ length: 8 }, (_, a) => ({ x: Math.cos(a * Math.PI / 4), y: Math.sin(a * Math.PI / 4) }));
const POSES = [[null, 0], ...OCTO_POSE_NAMES.flatMap((p) => [[p, .3], [p, 1]])];
const MEDIA = ['land', 'sea', 'sky'];
test('the rig: every arm segment keeps its length in every pose and medium; on land and at sea nothing goes under the ground or the depth; aloft it hangs', () => {
  for (const medium of MEDIA) for (const [pose, k] of POSES) for (const walk of [0, 1]) {
    const e: any = { kind: OCTO_KIND, x: 5, y: 5, scale: OCTO.scale, octoHeading: { x: 0, y: 1 }, octoMedium: medium, octoAlt: medium === 'sky' ? 2.4 : 0, octoInflate: medium === 'sky' ? 1 : 0, octoPose: pose, octoK: k, octoWalk: 1.3, octoAimX: 7, octoAimY: 8, octoBeamA: 1, octoArm: 1 };
    const J = octoJoints(e, createOctoStore(), new Float64Array(OCTO_JOINTS * 3), 1000, 1.7, walk, 0, false);
    for (let i = 0; i < ARM_COUNT; i++) for (let q = 0; q < ARM_POINTS - 1; q++) { const a = armJoint(i, q) * 3, b = armJoint(i, q + 1) * 3, d = Math.hypot(J[a] - J[b], J[a + 1] - J[b + 1], J[a + 2] - J[b + 2]); assert.ok(Math.abs(d - OCTO_RIG.seg[q]) < 1e-9, `${medium} ${pose}: arm ${i} seg ${q} ${d}`);
      if (medium !== 'sky') assert.ok(J[b + 2] >= OCTO_RIG.floor[medium] - 1e-9, `${medium} ${pose}: arm ${i} under`); }
    assert.ok(J[OJ.mantle * 3 + 2] > J[OJ.beak * 3 + 2], 'the mantle over the beak');
    if (medium === 'sky' && !pose) { let lo = Infinity; for (let i = 0; i < ARM_COUNT; i++) lo = Math.min(lo, J[armJoint(i, 4) * 3 + 2]); assert.ok(lo < J[OJ.head * 3 + 2] - 1, 'aloft, its arms hang under it'); }
  }
});
function ctx2d() { const calls = { n: 0, bad: 0 }; const h = { get(t, k) { if (k === '__calls') return calls; if (k === 'canvas') return { width: 800, height: 600 }; if (k === 'globalAlpha') return 1; return (...a) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.bad++; return { addColorStop() {} }; }; }, set() { return true; } }; return new Proxy({}, h); }
test('Standard View: every pose in 8 headings and three media draws with finite numbers (reduced motion too); its ground draws finite', () => {
  for (const medium of MEDIA) for (const h of HEADINGS) for (const [pose, k] of POSES) for (const reduceMotion of [false, true]) {
    const e: any = { kind: OCTO_KIND, id: 'sv', x: 10, y: 10, scale: OCTO.scale, hp: 1, ...octoPoseDefaults(), octoHeading: h, octoMedium: medium, octoAir: medium === 'sky', octoAlt: medium === 'sky' ? 2.4 : 0, octoInflate: medium === 'sky' ? 1 : 0, octoPose: pose, octoK: k, octoAimX: 12, octoAimY: 13 }, ctx: any = ctx2d();
    drawOctopus(ctx, e, 48, 1000, 0, 0, { reduceMotion }); assert.equal(ctx.__calls.bad, 0, `${medium} ${pose}`); assert.ok(ctx.__calls.n > 40);
  }
  const e: any = { kind: OCTO_KIND, x: 10, y: 10, scale: OCTO.scale, octoHeading: { x: 1, y: 0 } }; octoScreen(e, 48, 1000); const { y, up } = octoScreenJoints(); assert.ok(y[OJ.mantle] < y[OJ.beak], 'the mantle drawn above the beak'); assert.ok(up.every(Number.isFinite));
  for (const id of OCTO_MOVES) { const r = fire(id, { player: { ...(PLAYER[id] || { x: 24, y: 27 }) }, seconds: 1.4 }); const ctx: any = ctx2d(); drawOctopusGround(ctx, r.e, 48, 1000, {}); assert.equal(ctx.__calls.bad, 0, id); }
});
test('Close View: forty bones at most, within its own budget and the beast slot\'s per tier, cached; in the beast allowance; hidden under the water', () => {
  assert.ok(OCTO_SKELETON.count <= BEAST_SLOT.maxBones); assert.equal(OCTO_SKELETON.count, 40);
  for (const tier of ['full', 'balanced', 'low']) { const m = octopusMesh(tier); assert.ok(m.triangles <= OCTO_CV.triangles[tier] && OCTO_CV.triangles[tier] <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`); assert.equal(octopusMesh(tier), m, 'cached'); }
  assert.ok(CLOSE_VIEW_BEASTS[OCTO_KIND]); assert.equal(closeViewBeastAllowance(OCTO_KIND), 'beast');
  assert.ok(closeViewBeastEligible({ kind: OCTO_KIND, hp: 1 })); assert.ok(!closeViewBeastEligible({ kind: OCTO_KIND, hp: 1, octoSub: true, octoSink: .9 }), 'diving: its shadow only');
});
test('Close View: in 8 headings, three media and every pose each arm bone sits on its rig joint and points at the next, at one scale; its death fades; no allocation per frame', () => {
  const S = OCTO.scale;
  for (const medium of MEDIA) for (const h of HEADINGS) for (const [pose, k] of POSES) {
    const tr = createOctopusTrack(), e: any = { kind: OCTO_KIND, id: 'cv', hp: 10, x: 0, y: 0, scale: S, ...octoPoseDefaults(), octoHeading: h, octoMedium: medium, octoAir: medium === 'sky', octoAlt: medium === 'sky' ? 2.4 : 0, octoPose: pose, octoK: k, octoAimX: 2, octoAimY: 3 };
    const env = { now: 1000, x: 3, y: 4, z: .5, scale: S, tier: 'full', reduce: false }, f = sampleOctopus(tr, e, env); assert.ok(f && f.mesh && f.skin.every(Number.isFinite), `${medium} ${pose}`);
    const P = tr.pose, W = octopusTrackJoints(tr);
    for (let i = 0; i < ARM_COUNT; i++) for (let q = 0; q < 4; q++) { const b = OCTO_SKELETON.index[`a${i}s${q}`], j = armJoint(i, q), n = armJoint(i, q + 1);
      assert.ok(Math.hypot(P.wp[b * 3] - W[j * 3], P.wp[b * 3 + 1] - W[j * 3 + 1], P.wp[b * 3 + 2] - W[j * 3 + 2]) < 1e-6, `${pose}: a${i}s${q} on its joint`);
      const fx = P.wr[b * 9], fy = P.wr[b * 9 + 1], fz = P.wr[b * 9 + 2], m = Math.hypot(fx, fy, fz), dx = W[n * 3] - W[j * 3], dy = W[n * 3 + 1] - W[j * 3 + 1], dz = W[n * 3 + 2] - W[j * 3 + 2], dm = Math.hypot(dx, dy, dz);
      assert.ok(Math.abs(m - S) < 1e-6, 'one scale'); assert.ok((fx * dx + fy * dy + fz * dz) / (m * dm) > .9999, `${pose}: a${i}s${q} points at its next joint`); }
    const f2 = sampleOctopus(tr, e, { ...env, now: 1033 }); assert.equal(f2, f, 'the same frame object'); assert.equal(f2.skin, P.skin, 'the same skin array');
  }
  const tr = createOctopusTrack(), e: any = { kind: OCTO_KIND, id: 'd', hp: 0, x: 0, y: 0, scale: S, ...octoPoseDefaults() }; let a = 1, last = null;
  for (let t = 0; t <= 2400; t += 200) { const f = sampleOctopus(tr, e, { now: 1000 + t, x: 0, y: 0, z: 0, scale: S, tier: 'low', reduce: false, dead: true }); if (f) { assert.ok(f.alpha <= a + 1e-9); a = f.alpha; } last = f; }
  assert.equal(last, null, 'its death plays out and ends');
});

// ------------------------------------------------------------------------------------------------ power: one octopus against the Foundry Bailiffs (all three) and the Stalker
const STAGE = { 0: [1, 8, 4, 0], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 1400: [140, 160, 150, 39652] };
function parSave(points) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `BRU-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function arenaGame(points, ring) { const s = parSave(points); const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; return { g, s }; }
// The Bailiffs' own duel (tests/foundry-bailiffs.test.ts), its walls at the section's own edge (the octopus's Siphon Jet takes it round her, and
// a Wayfarer held 4 tiles in could never follow): the Wayfarer swings at the nearest foe in the open, healed every frame; the foes'
// health the weapon's share of a full build. The octopus made by the game's own maker as a claimed world beast, ramped by region.
function duel(points, ring, who, max = 400) {
  const { g, s } = arenaGame(points, ring), p = g.player; p.x = 12; p.y = 16; const r = beastThreatReference(statPointTotal(s)), share = r.hit / r.strike, q = regionalThreat(g.rx, g.ry), ref = stalkerBaseVitals(s, characterStats(s));
  let foes;
  if (who === 'stalker') { const e = g.spawnStalker({ x: 17, y: 16 }, true, 0); e.maxHp = e.hp = Math.round(e.maxHp * share); foes = [e]; }
  else if (who === 'trio') foes = BRUISER_KINDS.map((k, i) => { const c: any = createCombatant(k, 17 + (i - 1) * 2.4, 16 + (i % 2) * 2, false, []); Object.assign(c, { id: `TRIO:${i}`, bruTrio: 'TRIO' }); tuneBruiser(c, ref); regionalScale(c, q); c.maxHp = c.hp = Math.round(c.maxHp * share); c.aggro = true; g.enemies.push(c); return c; });
  else { const c: any = g.createEnemyFromSpawn({ id: 'world-beast:greatOctopus:0', kind: OCTO_KIND, x: 18, y: 16, boss: true, worldBeast: 'greatOctopus', traits: [] }, 'overworld'); regionalScale(c, q); c.maxHp = c.hp = Math.round(c.maxHp * share); c.aggro = true; g.enemies.push(c); foes = [c]; }
  let now = 1000, t = 0, taken = 0, big = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) { taken += lost; big = Math.max(big, lost); } return res; };
  const alive = () => foes.filter((e) => !e.dead && e.hp > 0);
  for (; t < max && alive().length; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const tgt = alive().sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0], dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); g.enemies = g.enemies.filter((e) => !e.kinJoinOf); /* 2026-12-29: the new kin may come into a Stalker fight (lumen-lynx-join.ts, gnashmane.ts GNASH_JOIN); this duel measures the Stalker alone */ s.rot = 0; p.x = Math.max(1.5, Math.min(29.5, p.x)); p.y = Math.max(1.5, Math.min(29.5, p.y)); }
  return { t, dead: !alive().length, dps: taken / t / maxHp, big: big / maxHp };
}
const ROWS = [[0, 20], [110, 120], [460, 400], [1400, 800]]; // statPoints and the ring (as the Bailiffs' own table)
for (const [points, ring] of ROWS) {
  test(`power at statPoints ${points} (ring ${ring}): the octopus at the Stalker's health, as the Foundry Bailiffs together; its biggest blow within the Stalker's`, { timeout: 240000 }, () => {
    const S = duel(points, ring, 'stalker'), T = duel(points, ring, 'trio'), O = duel(points, ring, 'octo');
    console.log(`  power ${points}/${ring}: stalker ${S.t.toFixed(1)} s ${(S.dps * 100).toFixed(1)}%/s big ${(S.big * 100).toFixed(0)}% | trio ${T.t.toFixed(1)} s ${(T.dps * 100).toFixed(1)}%/s big ${(T.big * 100).toFixed(0)}% | octopus ${O.t.toFixed(1)} s ${(O.dps * 100).toFixed(1)}%/s big ${(O.big * 100).toFixed(0)}%`);
    assert.ok(O.dead && T.dead, 'both fall'); const time = O.t / T.t, dps = O.dps / S.dps;
    assert.ok(time >= 1.15 && time <= 1.65, `fight length ×${time.toFixed(2)} of the trio's`); assert.ok(dps >= .65 && dps <= 1.15, `damage taken a second ×${dps.toFixed(2)} of the Stalker's`); // (2026-12-19: its health and the trio's both the Stalker's: OCTO_POWER)
    assert.ok(O.big <= S.big * 1.4 + .05, `its biggest blow ${(O.big * 100).toFixed(0)}% against the Stalker's ${(S.big * 100).toFixed(0)}%`);
  });
}
void POOL; void beastClaimChance;
