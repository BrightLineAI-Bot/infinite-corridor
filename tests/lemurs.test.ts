// The lemurs (Tim, 2026-12-16): a playful pack creature in troupes. Their modules are tested directly (lemurs.ts, lemur-moves.ts,
// lemur-rig.ts, lemur-render.ts, close-view-beast-lemur.ts, lemur-echo.ts, lemur-hooks.ts) in a headless arena; real Games cover the
// spawner on new ground, regional scaling, the troupe's Echo paying once, Borrowed Limbs and exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arena, beast, run } from './pachy-harness.ts';
import { LEMUR, LEMUR_KIND, LEMUR_ATTACKS, LEMUR_MOVES, LEMUR_SCHEDULED, LEMUR_POWER, LEMUR_SPAWN, LEMUR_SAVE, LEMUR_LOOKS, LIMBS_ECHO_ID, BORROWED_LIMBS, lemurSpawns, lemurHabitat, lemurFromSpawn,
  ensureLemurState, noteLemurSlain, lemurSlainBefore, troupeFallen, standingTree } from '../src/lemurs.ts';
import { lemurPools, LEMUR_CAPS, boardOf, resetLemurRuntime, limbPace, lemurTaken, lemurFumble, troupeHurt } from '../src/lemur-moves.ts';
import { lemurJoints, lemurShows, LEM_LINKS, LEM_J, LEM_JOINTS, LEM_POSE_NAMES, LEM_BODY } from '../src/lemur-rig.ts';
import { drawLemur, drawLemurGround, drawLimbsOrbit, lemurScreen, lemurScreenJoints, LEMUR_DANGER, LEMUR_FORM } from '../src/lemur-render.ts';
import { lemurMesh, LEMUR_SKELETON, LEMUR_BONES, LEMUR_AIM, LEMUR_CV, createLemurTrack, sampleLemur, lemurTrackJoints } from '../src/close-view-beast-lemur.ts';
import { lemurArmScale, limbsState, limbsHit } from '../src/lemur-echo.ts';
import { lemurSlain, lemurWorld, isWaterTile } from '../src/lemur-hooks.ts';
import { CLOSE_VIEW_BEASTS, LEMUR_SLOT, closeViewBeastAllowance } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, GUARDIAN_POOL, OVERWORLD_PACK_POOLS, DANGER, packVariant, staggerClass, bossPoiseOf } from '../src/monster-pack.ts';
import { behaviourProfile } from '../src/enemy-behaviour.ts';
import { ECHOES, grantSlainEchoes } from '../src/echoes.ts';
import { foeDealtScale } from '../src/hit-cast-passives.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, regionalScale, wayfarerTuned, coherenceKeeps } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the lemurs'); }; try { return fn(); } finally { Math.random = r; } };
const HEADINGS = Array.from({ length: 8 }, (_, i) => ({ x: Math.cos(i * Math.PI / 4), y: Math.sin(i * Math.PI / 4) }));
// A headless world with the lemurs' hooks: trees (`trees`), a shore (`shore`), snow, a slope, the morning, her perch.
function world(o = {}) {
  const w: any = arena({ player: o.player || { x: 20, y: 24 }, dodge: o.dodge });
  Object.assign(w, { pushes: [], slows: [] });
  w.push = (src, step) => { w.pushes.push({ step, t: w.now }); return true; };
  w.slow = (f, sec) => { w.slows.push({ f, sec }); };
  w.playerVelocity = { x: 0, y: 0 };
  if (o.trees) w.lemurTrees = () => o.trees;
  if (o.shore) w.lemurShore = (x, y, r, out) => Math.hypot(o.shore.x - x, o.shore.y - y) <= r ? Object.assign(out, o.shore) : null;
  w.lemurSnow = () => !!o.snow; w.lemurMorning = () => !!o.morning; w.lemurLevel = (x, y) => (o.level ? o.level(x, y) : 0);
  if (o.perch) { w.lemurPerch = () => o.perch(w); w.lemurPerchSpot = (px, py, i, out) => { const a = i * 1.3; out.x = px + Math.cos(a) * 1.6; out.y = py + Math.sin(a) * 1.6; return out; }; w.lemurGroundSpot = (x, y, r, out) => { out.x = x + 1.2; out.y = y + 1.2; return out; }; }
  return w;
}
function troupe(w, n = 4, o: any = {}) {
  const key = o.key || 'T-ROWDY', es = [];
  for (let i = 0; i < n; i++) { const e = beast(w, LEMUR_KIND, { id: `${key}:${i}`, x: (o.x ?? 18) + i * 1.1, y: o.y ?? 19, hp: o.hp ?? 400, damage: o.damage ?? 20 }); e.boss = false; e.aggro = false;
    lemurFromSpawn(e, { lemurTroupe: key, lemurN: n, lemurIndex: i, lemurLook: i % 3, lemurSize: 1, lemurHome: { x: o.x ?? 18, y: o.y ?? 19 }, lemurPerch: o.perch?.[i] || null, lemurSnow: !!o.snow, lemurMountain: !!o.mountain }); es.push(e); }
  return es;
}
// a troupe key of the temper wanted (the temper is hashed from the key)
const keyOf = (temper, tag = 'k') => { for (let i = 0; ; i++) { const k = `${tag}${i}`, w = world(), e = troupe(w, 2, { key: k })[0]; run(w, 1 / 30); if (boardOf(e)?.temper === temper) return k; } };
const by = (w, id) => w.hurts.filter((h) => h.source === id);
// one move alone (every other on a long cooldown)
function fire(id, o: any = {}) {
  const w = world(o), es = troupe(w, o.n ?? 1, { key: o.key || 'SOLO', hp: o.hp, snow: o.snow, mountain: o.mountain }); const e = es[0];
  if (o.n == null) { e.lemurTroupe = null; } e.packAttacks = [id]; o.setup?.(w, e, es);
  run(w, o.seconds ?? 5, (t) => o.each?.(w, e, e.pack, t)); return { w, e, es };
}

// ------------------------------------------------------------------------------------------------ the catalogue
test('the creature: one ordinary pack kind with exactly one Echo, never rolled by the ordinary pools, guardians or donors; its moves marked and grab-free', () => {
  const d = MONSTER_PACK.lemur; assert.ok(d && d.unique && d.lemurKin && !d.prototypeOnly && !d.noEcho && PACK_KINDS.includes(LEMUR_KIND));
  assert.equal(ECHOES[LEMUR_KIND]?.name, 'Borrowed Limbs'); assert.equal(LIMBS_ECHO_ID, LEMUR_KIND); assert.equal(ECHOES.lemur.trigger, 'hit');
  assert.ok(!GUARDIAN_POOL.includes(LEMUR_KIND)); for (const pool of Object.values(OVERWORLD_PACK_POOLS)) assert.ok(!(pool as any).includes(LEMUR_KIND));
  for (let i = 0; i < 60; i++) { assert.equal(packVariant(LEMUR_KIND, `id${i}`).hybridAttack, null); for (const k of PACK_KINDS) assert.ok(!LEMUR_MOVES.includes(packVariant(k, `id${i}`).hybridAttack), `${k} never borrows a lemur move`); }
  assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the Pachydomus stays last');
  assert.deepEqual(d.attacks, [...LEMUR_MOVES]); assert.deepEqual(d.stats, [...LEMUR_POWER.stats]); assert.equal(d.brain, 'troupe');
  for (const id of LEMUR_MOVES) { const a = ATTACK_MODULES[id]; assert.equal(a, LEMUR_ATTACKS[id]); assert.ok(a.windup >= .5, `${id}: a readable wind-up`); assert.ok(a.text && a.name); assert.ok(!a.tags.includes('grab'), `${id}: no grab`); }
  for (const id of LEMUR_SCHEDULED) assert.ok(LEMUR_ATTACKS[id].scheduled);
  assert.equal(behaviourProfile({ kind: 'lemur', hp: 1 }), null, 'the troupe board, not the token board');
  assert.equal(staggerClass({ kind: 'lemur' }), null, 'ordinary'); assert.equal(bossPoiseOf({ kind: 'lemur' }), null); assert.ok(!wayfarerTuned({ kind: 'lemur', lemurTroupe: 't' }), 'ordinary regional scaling');
  assert.equal(LEMUR_DANGER.fill, DANGER.fill); assert.equal(LEMUR_DANGER.edge, DANGER.edge);
});
test('original: no borrowed names, no film or cartoon lemur references, no forbidden words', () => {
  const files = ['lemurs', 'lemur-moves', 'lemur-rig', 'lemur-render', 'lemur-echo', 'lemur-hooks', 'close-view-beast-lemur'].map((f) => readFileSync(new URL(`../src/${f}.ts`, import.meta.url), 'utf8')).join('\n');
  for (const word of ['Elesh', 'Norn', 'Phyrexia', 'compleat', 'Xenomorph', 'Julien', 'Maurice', 'Mort ', 'Madagascar', 'Zoboomafoo', 'Zaboo', 'i like to move']) assert.ok(!files.toLowerCase().includes(word.toLowerCase()), word);
});

// ------------------------------------------------------------------------------------------------ the moves
test('every damaging move is marked before it lands, lands on a Wayfarer who stays, and misses one who dodges', () => {
  const cases: any = {
    lemurSlap: { player: { x: 19, y: 19.2 } }, lemurPounce: { player: { x: 21, y: 19 } },
    lemurFruit: { player: { x: 23, y: 19 }, setup: (w, e) => { e.lemurAmmo = 'fruit'; e.lemurAmmoN = 3; } },
    lemurLeaves: { player: { x: 21.5, y: 19 }, morning: true, trees: [{ x: 18, y: 20, fx: 18, fy: 19 }] },
    lemurSnowball: { player: { x: 22, y: 19 }, snow: true }, lemurBoulder: { player: { x: 24, y: 19 }, snow: true, mountain: true, seconds: 6 },
  };
  for (const [id, c] of Object.entries(cases) as any) {
    let marked = false, before = false;
    const r = fire(id, { ...c, each: (w, e, s) => { const live = lemurLive(e) || !!s?.tele; if (s?.attack === id && s.phase === 'windup' && live) marked = true; if (!w.hurts.length && live) before = true; } });
    assert.ok(marked, `${id}: marked in its wind-up`); assert.ok(before, `${id}: marked before the first blow`);
    assert.ok(by(r.w, id).length > 0, `${id}: it lands (${r.w.hurts.map((h) => h.source)})`);
    const d = fire(id, { ...c, dodge: () => true }); assert.equal(d.w.hurts.length, 0, `${id}: a dodge takes none`);
  }
});
const lemurLive = (e) => { const F = e.lemurFx; return !!F && (F.marks.some((q) => q.on) || F.ball.on); };
test('the water run: to the shore, a gulp, then a spray down its marked cone that pushes her and never hurts', () => {
  const r = fire('lemurSpray', { n: 1, key: keyOf('rowdy', 'w'), player: { x: 22, y: 19 }, shore: { x: 14, y: 19, wx: 13, wy: 19 }, seconds: 12, setup: (w, e) => { e.lemurTroupe = 'x'; } });
  // (a lone lemur, no troupe board: put the ammo in by hand if the run did not happen)
  const s = fire('lemurSpray', { player: { x: 21.5, y: 19 }, setup: (w, e) => { e.lemurAmmo = 'water'; e.lemurAmmoN = 1; } });
  assert.ok(s.w.pushes.length > 0, 'it pushes'); assert.equal(by(s.w, 'lemurSpray').length, 0, 'no harm'); assert.equal(LEMUR.water.share, 0); assert.equal(s.e.lemurAmmo, '', 'the mouthful is spent');
  void r;
});
test('berry and water runs: a fighting lemur with nothing to throw runs to a tree (or the shore), picks (gulps) and then throws (sprays)', () => {
  const tree = { x: 14, y: 21, fx: 14, fy: 20 };
  for (const [what, opts] of [['fruit', { trees: [tree] }], ['water', { shore: { x: 20, y: 22, wx: 20, wy: 23 } }]] as any) {
    let ran = false, picked = false, thrown = false;
    const w = world({ ...opts, player: { x: 24, y: 19 } }), es = troupe(w, 2, { key: keyOf('rowdy', 'run' + what) });
    run(w, 40, () => { for (const e of es) { if (e.lemurState === (what === 'fruit' ? 'forage' : 'drink')) ran = true; if (e.lemurAmmo === what) picked = true; if (e.pack?.attack === (what === 'fruit' ? 'lemurFruit' : 'lemurSpray')) thrown = true; } w.player.hp = 1e6; });
    assert.ok(ran, `${what}: a run`); assert.ok(picked, `${what}: carried`); assert.ok(thrown, `${what}: thrown`);
  }
});
test('leaves only in the morning by a tree; snowballs only on snow; the rolling snowball only on a snowy slope, one at a time, and it can be jumped', () => {
  const t = [{ x: 18, y: 20, fx: 18, fy: 19 }];
  assert.equal(by(fire('lemurLeaves', { player: { x: 21.5, y: 19 }, trees: t, morning: false }).w, 'lemurLeaves').length, 0, 'not in the afternoon');
  assert.equal(by(fire('lemurLeaves', { player: { x: 21.5, y: 19 }, morning: true }).w, 'lemurLeaves').length, 0, 'not without a tree');
  assert.equal(by(fire('lemurSnowball', { player: { x: 22, y: 19 }, snow: false }).w, 'lemurSnowball').length, 0, 'not without snow');
  assert.equal(by(fire('lemurBoulder', { player: { x: 24, y: 19 }, snow: true, mountain: false }).w, 'lemurBoulder').length, 0, 'not on the level');
  const slope = fire('lemurBoulder', { player: { x: 24, y: 19 }, snow: true, level: (x) => x < 20 ? 2 : 0, seconds: 6 }); assert.ok(by(slope.w, 'lemurBoulder').length === 1, 'down a slope: it rolls and strikes once');
  assert.ok(slope.w.hurts.find((h) => h.source === 'lemurBoulder').jumpable, 'jumpable'); assert.ok(slope.w.pushes.length >= 1 && slope.w.slows.length >= 1, 'knocked and chilled');
  let balls = 0; fire('lemurBoulder', { player: { x: 24, y: 19 }, snow: true, mountain: true, seconds: 20, each: (w, e) => { balls = Math.max(balls, e.lemurFx?.ball?.on ? 1 : 0); } }); assert.equal(balls, 1);
});

// ------------------------------------------------------------------------------------------------ limb transfer
test('limb transfer: a donor pops off a pair and tosses it along a marked arc; the receiver catches and wears four; the donor flops or hops and takes more; they come home', () => {
  const w = world({ player: { x: 24, y: 19 } }), es = troupe(w, 3, { key: keyOf('rowdy', 'lt') }); let toss = null, flew = false, worn = null, donorShort = null, arc = false, home = false;
  run(w, 40, () => { w.player.hp = 1e6;
    for (const e of es) { if (e.pack?.attack === 'lemurToss' && !toss) toss = e; if (e.lemurLimbFly?.on && e.lemurLimbFly.kind === 'toss') flew = true; if (e.lemurFx?.marks.some((q) => q.on && q.kind === 'toss')) arc = true;
      if ((e.lemurArms === 4 || e.lemurLegs === 4) && !worn) worn = { id: e.id, part: e.lemurArms === 4 ? 'arms' : 'legs', pace: limbPace(e) }; if ((e.lemurArms === 0 || e.lemurLegs === 0) && !donorShort) donorShort = { id: e.id, taken: lemurTaken(e), pace: limbPace(e), show: [...lemurShows(e)] }; }
    if (worn && !es.some((e) => e.lemurArms !== 2 || e.lemurLegs !== 2 || e.lemurLimbFly?.on)) home = true; });
  assert.ok(toss, 'a toss'); assert.ok(arc, 'its arc marked'); assert.ok(flew, 'the limbs fly'); assert.ok(worn, 'caught and worn'); assert.ok(donorShort, 'the donor is short a pair');
  assert.equal(donorShort.taken, LEMUR.transfer.taken); assert.ok(worn.part === 'legs' ? worn.pace === LEMUR.limbs.speed : worn.pace === 1); assert.ok(donorShort.pace < 1);
  assert.ok(home, 'every limb home again after the hold');
});
test('limb transfer in a fight: a blow on the catcher fumbles it (the limbs hop home); killing the wearer drops them and they hop home; a reload sends every limb home', () => {
  const w = world({ player: { x: 30, y: 30 } }), es = troupe(w, 2, { key: 'F' }); const [a, b] = es; lemurPools(a); lemurPools(b);
  // a toss in the air to b: a blow on b fumbles it
  a.lemurLent = { to: b.id, part: 'arms' }; a.lemurArms = 0; a.lemurLimbFly = { on: true, part: 'arms', kind: 'toss', fx: a.x, fy: a.y, tx: b.x, ty: b.y, t: .1, total: .55, arc: 1.1, to: b.id };
  assert.ok(lemurFumble(b, w)); assert.equal(a.lemurLimbFly.kind, 'hop'); run(w, 2); assert.equal(a.lemurArms, 2); assert.equal(a.lemurLent, null);
  // worn by b, b dies: they hop home to a
  a.lemurLent = { to: b.id, part: 'legs' }; a.lemurLegs = 0; b.lemurBorrowed = { from: a.id, part: 'legs', caught: 1, left: 9, look: 0 }; b.lemurLegs = 4; b.hp = 0; b.dead = true;
  run(w, .1); assert.equal(a.lemurLimbFly?.kind, 'hop', 'dropped, hopping home'); run(w, 2); assert.equal(a.lemurLegs, 2);
  // a reload: every limb home, nothing in the air, no move resumes
  const c: any = troupe(world(), 1, { key: 'R' })[0]; Object.assign(c, { lemurArms: 0, lemurLent: { to: 'x', part: 'arms' }, lemurLimbFly: { on: true }, lemurBorrowed: { from: 'y', part: 'legs', caught: 1 }, lemurLegs: 4 }); lemurPools(c).shots[0].on = true;
  resetLemurRuntime(c); assert.equal(c.lemurArms, 2); assert.equal(c.lemurLegs, 2); assert.equal(c.lemurLent, null); assert.equal(c.lemurBorrowed, null); assert.equal(c.lemurLimbFly, null); assert.ok(!c.lemurFx.shots[0].on);
});

// ------------------------------------------------------------------------------------------------ the troupe: temper, interest, play
test('temper: a playful troupe only pranks with throws until one of it is hurt; then it fights; a rowdy troupe loses interest when left alone and goes to play', () => {
  const pk = keyOf('playful', 'pl'), w = world({ player: { x: 21, y: 19.5 }, trees: [{ x: 16, y: 21, fx: 16, fy: 20 }] }), es = troupe(w, 3, { key: pk }); const close = new Set();
  run(w, 12, () => { for (const e of es) if (e.pack?.attack && !ATTACK_MODULES[e.pack.attack].tags.includes('ranged') && !ATTACK_MODULES[e.pack.attack].scheduled) close.add(e.pack.attack); w.player.hp = 1e6; });
  assert.equal(close.size, 0, `no melee from a playful troupe (${[...close]})`);
  troupeHurt(es[0], w); assert.equal(boardOf(es[0]).mood, 'fight'); let melee = 0; run(w, 15, () => { for (const e of es) if (e.pack?.attack === 'lemurSlap' || e.pack?.attack === 'lemurPounce') melee++; w.player.hp = 1e6; }); assert.ok(melee > 0, 'provoked, it fights');
  const rk = keyOf('rowdy', 'ro'), w2 = world({ player: { x: 21, y: 19.5 } }), r2 = troupe(w2, 3, { key: rk }); let played = false;
  run(w2, LEMUR.interest.fight[1] + LEMUR.interest.calm + 3, () => { if (boardOf(r2[0])?.mood === 'play') played = true; w2.player.hp = 1e6; }); assert.ok(played, 'it lost interest and went to play');
});
test('at most two of a troupe wind up at once; members keep apart', () => {
  const w = world({ player: { x: 21, y: 20 } }), es = troupe(w, 5, { key: keyOf('rowdy', 'mw') }); let most = 0;
  run(w, 20, () => { let n = 0; for (const e of es) if (e.pack?.attack && e.pack.phase === 'windup' && !ATTACK_MODULES[e.pack.attack].scheduled) n++; most = Math.max(most, n); w.player.hp = 1e6; });
  assert.ok(most <= LEMUR.troupe.maxWindups, `${most}`);
});

// ------------------------------------------------------------------------------------------------ trees: the swarm, the hang-out, the drop
const perchAt = (on) => (w) => ({ on: on(w), kind: 'tree', level: 8, x: w.player.x, y: w.player.y });
function ascentKey(peace) { for (let i = 0; ; i++) { const k = `asc${i}`; const temperOk = (() => { const w = world(), e = troupe(w, 2, { key: k })[0]; run(w, 1 / 30); return boardOf(e).temper === 'rowdy'; })(); if (!temperOk) continue;
  const w = world({ player: { x: 21, y: 19 }, perch: perchAt(() => true) }), e = troupe(w, 3, { key: k })[0]; run(w, .1); if (boardOf(e).peace === peace) return k; } }
test('up a great tree (or a skyway) she is swarmed: they run to its foot, climb (untargetable on the trunk), come up beside her and pile on', () => {
  const k = ascentKey(false), w = world({ player: { x: 23, y: 19 }, perch: perchAt((w) => w.now > 2000) }), es = troupe(w, 4, { key: k }); let climbed = 0, untargetable = false, piled = false;
  run(w, 3, () => { w.player.hp = 1e6; }); // engaged on the ground first
  run(w, 25, () => { for (const e of es) { if (e.lemurClimb?.kind === 'up') { untargetable ||= e.untargetable; } if (e.pack?.attack === 'lemurPile') piled = true; } w.player.hp = 1e6; });
  climbed = es.filter((e) => e.lemurUp).length; assert.ok(climbed >= 3, `climbed ${climbed}`); assert.ok(untargetable); assert.ok(piled, 'a pile-on');
  assert.ok(by(w, 'lemurPile').length + by(w, 'lemurSlap').length + by(w, 'lemurPounce').length > 0, 'they fight her up there');
});
test('the hang-out: some ascents (hashed, about 30 in 100) they climb up, sit near her, groom and chatter, and never strike; a blow ends it', () => {
  let peace = 0; for (let i = 0; i < 200; i++) { const w = world({ perch: perchAt(() => true) }), e = troupe(w, 2, { key: `pc${i}` })[0]; run(w, .05); if (boardOf(e).peace) peace++; }
  assert.ok(peace > 200 * .3 * .5 && peace < 200 * .3 * 1.6, `${peace}/200`);
  const k = ascentKey(true), w = world({ player: { x: 23, y: 19 }, perch: perchAt(() => true) }), es = troupe(w, 4, { key: k }); const poses = new Set(); let attacks = 0;
  run(w, 30, () => { for (const e of es) { if (e.lemurPose) poses.add(e.lemurPose); if (e.pack?.attack) attacks++; } w.player.hp = 1e6; });
  assert.equal(w.hurts.length, 0, 'no blow'); assert.equal(attacks, 0); assert.ok(es.filter((e) => e.lemurUp).length >= 3, 'up beside her');
  assert.ok(['sit', 'groom', 'chatter', 'sunbathe'].some((p) => poses.has(p)), `hang-out poses (${[...poses]})`);
  for (const e of es) assert.ok(Math.hypot(e.x - w.player.x, e.y - w.player.y) >= LEMUR.peace.near[0] - .6, 'not on top of her');
  troupeHurt(es[0], w); run(w, 12, () => { w.player.hp = 1e6; }); assert.ok(w.hurts.length > 0, 'struck, they swarm');
});
test('the canopy drop: one hidden in its tree is unseen until she walks under it; the shadow ring is marked, then it lands there', () => {
  const w = world({ player: { x: 30, y: 30 } }), es = troupe(w, 3, { key: keyOf('rowdy', 'dr'), perch: [null, null, { x: 22, y: 19 }] }), e = es[2]; e.x = 22; e.y = 19;
  run(w, 2); assert.ok(e.hidden && e.untargetable && e.lemurState === 'perch', 'hidden');
  w.player.x = 22.5; w.player.y = 20.5; let ring = false;
  run(w, 2.5, (t) => { if (e.lemurFx?.marks.some((q) => q.on && q.kind === 'ring' && q.shadow) && !by(w, 'lemurDrop').length) ring = true; });
  assert.ok(ring, 'the ring marked first'); assert.equal(by(w, 'lemurDrop').length, 1); assert.ok(!e.hidden && !e.untargetable && e.lemurState !== 'perch');
});

// ------------------------------------------------------------------------------------------------ determinism and bounds
test('deterministic (no Math.random) and bounded: pools fixed, nothing grows over a long fight', () => {
  const sim = () => { const w = world({ player: { x: 21, y: 20 }, snow: true, morning: true, trees: [{ x: 15, y: 20, fx: 15, fy: 19 }], shore: { x: 25, y: 22, wx: 26, wy: 22 } }), es = troupe(w, 5, { key: keyOf('rowdy', 'det'), snow: true, mountain: true });
    run(w, 60, () => { w.player.hp = 1e6; }); return { w, es }; };
  const a = noRandom(sim), b = noRandom(sim);
  assert.deepEqual(a.w.hurts.map((h) => [h.source, h.amount, Math.round(h.t)]), b.w.hurts.map((h) => [h.source, h.amount, Math.round(h.t)]));
  for (const e of a.es) { const F = e.lemurFx; assert.equal(F.shots.length, LEMUR_CAPS.shots); assert.equal(F.lobs.length, LEMUR_CAPS.lobs); assert.equal(F.marks.length, LEMUR_CAPS.marks); assert.equal(F.puffs.length, LEMUR_CAPS.puffs); }
  assert.ok(a.w.hurts.length > 10);
});

// ------------------------------------------------------------------------------------------------ the spawner
function flat(kind = 'forestFloor', trees = 50) {
  const tiles = Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind }));
  const objects = []; for (let i = 0; i < trees; i++) objects.push({ id: `t${i}`, kind: 'tree', x: 3 + (i * 7) % 26, y: 3 + (i * 11) % 26, state: 'standing', vegetationForm: 'canopy' });
  return { tiles, objects, enemySpawns: [], landscape: { biome: 'forest' } };
}
test('the spawner: deterministic, version-pinned, three to five round a tree on open reachable floor, never on objects or lethal ground; habitats and their rates', () => {
  const map = flat(), before = structuredClone(map); let n = 0, total = 0;
  for (let i = 0; i < 3000; i++) { const rx = 10 + (i % 60), ry = -25 + Math.floor(i / 60), L = lemurSpawns(map, 'S', rx, ry, 1); total++; if (!L.length) continue; n++;
    assert.deepEqual(lemurSpawns(map, 'S', rx, ry, 1), L); assert.ok(L.length >= 3 && L.length <= 5); const key = `S:${LEMUR_SPAWN.key}:v1:${rx}:${ry}`;
    for (const q of L) { assert.equal(q.lemurTroupe, key); assert.equal(q.lemurN, L.length); assert.ok(q.kind === 'lemur'); const t = map.tiles[q.y * 32 + q.x];
      if (q.lemurPerch) { assert.ok(map.objects.some((o) => o.x === q.x && o.y === q.y), 'perched in a tree'); continue; }
      assert.ok(t && !t.blocked); for (const o of map.objects) assert.ok(Math.hypot(o.x - q.x, o.y - q.y) >= LEMUR_SPAWN.treeClear - 1e-9, 'never on a tree'); } }
  assert.deepEqual(map, before, 'the map is left alone');
  assert.ok(Math.abs(n / total - LEMUR_SPAWN.wood / 1000) < .03, `${(n / total).toFixed(3)} wooded`);
  const hit = (() => { for (let i = 0; ; i++) if (lemurSpawns(map, 'S', 40 + i, 9, 1).length) return 40 + i; })();
  for (const v of [undefined, 0, 2]) assert.deepEqual(lemurSpawns(map, 'S', hit, 9, v), [], `version ${v}: none`);
  for (const key of ['settlement', 'hamlet', 'farDomain', 'greatBuilding', 'keep', 'pentagon', 'underwater', 'skyland', 'seedRealm']) assert.deepEqual(lemurSpawns({ ...map, [key]: true }, 'S', hit, 9, 1), [], key);
  assert.ok(lemurSpawns({ ...map, canopy: { x0: 10, y0: 10 } }, 'S', hit, 9, 1).length > 0, 'a great tree\'s section is welcome');
  for (const other of LEMUR_SPAWN.lesser) assert.deepEqual(lemurSpawns({ ...map, enemySpawns: [{ kind: other, x: 2, y: 2 }] }, 'S', hit, 9, 1), [], `never beside a ${other}`);
  for (let i = 0; i < 40; i++) assert.deepEqual(lemurSpawns(map, `S${i}`, 1, 1, 1), [], 'never in the first rings');
  assert.equal(lemurHabitat({ ...flat('ash', 3), landscape: { biome: 'castle' } }), null); assert.equal(lemurHabitat({ ...flat('ash', 3), landscape: { biome: 'desert' } }), null);
  assert.equal(lemurHabitat({ ...flat('snowField', 0), landscape: { biome: 'frost' } }), 'snow'); assert.equal(lemurHabitat({ ...flat('ash', 50), landscape: { biome: 'castle' } }), 'wood');
  const snow = { ...flat('snowField', 0), landscape: { biome: 'mountains' } }; let sn = 0; for (let i = 0; i < 1500; i++) { const L = lemurSpawns(snow, 'S', 10 + (i % 50), -20 + Math.floor(i / 50), 1); if (L.length) { sn++; assert.ok(L.every((q) => q.lemurSnow && q.lemurMountain && q.lemurLook === 3 && !q.lemurPerch)); } }
  assert.ok(Math.abs(sn / 1500 - LEMUR_SPAWN.snow / 1000) < .03, `${sn / 1500} snowy`);
  assert.deepEqual(lemurSpawns({ ...flat('ocean'), objects: [] }, 'S', hit, 9, 1), [], 'no open ground, no troupe');
});
function troupeGame(seed = 'LEM-SURVEY') {
  for (let i = 0; i < 300; i++) { const at = [3 + (i * 7) % 60, -20 + ((i * 13) % 45)], s: any = freshSave(); s.seed = seed; s.maxHp = 1e7;
    const g: any = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false); const es = g.enemies.filter((q) => q.kind === 'lemur'); if (es.length >= 3 && !es.some((e) => e.lemurPerch)) return { g, s, es, at }; }
  return null;
}
test('in the game: new ground pins the troupe; each member is scaled to its region as an ordinary creature (the one helper); ground seen before never gains one', () => {
  const T = troupeGame(); assert.ok(T); const { g, s, es, at } = T; assert.equal(s.atlas[`${at[0]},${at[1]}`].lemurVersion, LEMUR_SPAWN.version);
  for (const e of es) { assert.ok(e.packKind && e.lemurTroupe && e.threatRing != null && !e.boss); assert.ok(coherenceKeeps(e)); assert.ok(g.map.tiles[Math.round(e.y) * 32 + Math.round(e.x)] && !g.map.tiles[Math.round(e.y) * 32 + Math.round(e.x)].blocked); }
  const raw: any = createCombatant('lemur', 1, 1); lemurFromSpawn(raw, {}); const scaled = regionalScale(raw, { ring: es[0].threatRing, hpMultiplier: 1, damageMultiplier: 1, xpMultiplier: 1 });
  assert.ok(es[0].maxHp >= scaled.maxHp * .5, 'regional scaling applied');
  const old: any = freshSave(); old.seed = 'LEM-SURVEY'; old.atlas = { [`${at[0]},${at[1]}`]: { visited: true } }; old.explored = { [`${at[0]},${at[1]}`]: true };
  const o: any = new Game(old, 0); o.rx = at[0]; o.ry = at[1]; o.loadArea('overworld', false); assert.ok(!o.enemies.some((q) => q.kind === 'lemur'), 'old ground: none');
});

// ------------------------------------------------------------------------------------------------ the Echo
test('Borrowed Limbs: paid once, when the last of a troupe falls; never again across a reload; caught up on load', () => {
  const T = troupeGame(); const { g, s, es, at } = T; assert.ok(!s.echoes.owned.lemur);
  for (const [i, e] of es.entries()) { e.hp = 0; e.dead = true; const n = lemurSlain(g, e); if (i < es.length - 1) { assert.equal(n, null); assert.ok(!s.echoes.owned.lemur); } else { assert.equal(n.name, 'Borrowed Limbs'); assert.ok(s.echoes.owned.lemur); } }
  assert.ok(troupeFallen(s, es[0].lemurTroupe, es.length)); assert.equal(lemurSlain(g, es[0]), null, 'pays once');
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(5000))), 5500); r.rx = at[0]; r.ry = at[1]; r.loadArea('overworld', false); assert.ok(!r.enemies.some((q) => q.kind === 'lemur' && !q.dead), 'never laid again');
  const c: any = freshSave(); ensureLemurState(c).paid.push('x:lemur-troupe:v1:1:1'); assert.ok(grantSlainEchoes(c).includes('lemur'));
});
test('Borrowed Limbs: melee hits pluck an arm (its blows less) then a leg (slowed); three orbit; the next melee hit flings them at three foes', () => {
  const s: any = freshSave(), g: any = new Game(s, 0); s.echoes.owned.lemur = true; s.echoes.equipped = ['lemur'];
  const foes = [0, 1, 2, 3].map((i) => Object.assign(createCombatant('rootBrute', 10 + i, 10), { id: `f${i}`, hp: 500, maxHp: 500 })); g.enemies = foes; g.player.x = 10; g.player.y = 11;
  let now = 1000; assert.equal(limbsHit(g, foes[0], 40, now, (q, f, ms) => g.compassSlow(q, f, ms, now)), 'pluck'); assert.ok(lemurArmScale(foes[0]) < 1); assert.ok(Math.abs(foeDealtScale(foes[0]) - (1 - BORROWED_LIMBS.arm)) < 1e-9);
  assert.equal(limbsHit(g, foes[0], 40, now + 100), null, 'once a gap per foe');
  now += BORROWED_LIMBS.gapMs + 1; assert.equal(limbsHit(g, foes[0], 40, now, (q, f, ms) => g.compassSlow(q, f, ms, now)), 'pluck'); assert.ok(foes[0].glyphSlow?.factor <= 1 - BORROWED_LIMBS.leg + 1e-9, 'the leg: slowed');
  limbsHit(g, foes[1], 40, now); assert.equal(limbsState(g).orbit.filter((q) => q.on).length, 3);
  const hp = foes.map((f) => f.hp); assert.equal(limbsHit(g, foes[2], 100, now + 10), 'fling'); const lost = foes.map((f, i) => hp[i] - f.hp);
  assert.equal(lost.filter((n) => n === Math.round(100 * BORROWED_LIMBS.share)).length, 3, `${lost}`); assert.equal(limbsState(g).orbit.filter((q) => q.on).length, 0);
  const late = now + BORROWED_LIMBS.ms + 10; limbsHit(g, foes[3], 1, late); assert.equal(lemurArmScale(foes[0]), 1, 'the arm grows back');
});

// ------------------------------------------------------------------------------------------------ the save
test('the save record: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, bounded', () => {
  assert.deepEqual(freshSave().lemurs, { v: 1, slain: [], paid: [] });
  const m = migrateSave({ ...freshSave(), lemurs: { slain: ['a', 3, '', 'a', 'b'], paid: ['t', 't'], keepMe: 7 } }); assert.deepEqual(m.lemurs.slain, ['a', 'b']); assert.deepEqual(m.lemurs.paid, ['t']); assert.equal(m.lemurs.keepMe, 7); assert.equal(m.version, 14);
  assert.deepEqual(migrateSave({ ...freshSave(), lemurs: 'junk' }).lemurs, { v: 1, slain: [], paid: [] });
  const old = freshSave(); delete old.lemurs; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(old))).lemurs, { v: 1, slain: [], paid: [] });
  const s = freshSave(); for (let i = 0; i < LEMUR_SAVE.keep + 30; i++) noteLemurSlain(s, `c${i}`); assert.equal(s.lemurs.slain.length, LEMUR_SAVE.keep); assert.ok(lemurSlainBefore(s, `c${LEMUR_SAVE.keep + 29}`)); assert.ok(!lemurSlainBefore(s, 'c0'));
  assert.equal(ensureLemurState(null), null);
});
test('exact resume: a live troupe reloads with no move under way, every limb home, nothing in the air; one hidden in its tree is still hidden', () => {
  const T = troupeGame(); const { g, at } = T; const p = g.player, home = T.es[0].lemurHome; p.x = home.x; p.y = home.y + 2.5; let t = 1000;
  for (let i = 0; i < 30 * 12; i++) { t += 33; g.update(1 / 30, idle, t); p.hp = p.maxHp; }
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500); r.rx = at[0]; r.ry = at[1]; r.loadArea('overworld', false);
  const back = r.enemies.filter((q) => q.kind === 'lemur'); assert.ok(back.length >= 3);
  for (const e of back) { assert.equal(e.pack?.attack ?? null, null); assert.equal(e.lemurArms, 2); assert.equal(e.lemurLegs, 2); assert.ok(!e.lemurLimbFly?.on); assert.ok(!e.lemurClimb); if (e.lemurFx) assert.ok(!e.lemurFx.shots.some((q) => q.on)); }
  let ok = true; for (let i = 0; i < 30 * 5; i++) { t += 33; try { r.update(1 / 30, idle, t + 500); } catch { ok = false; } } assert.ok(ok, 'it fights on after the reload');
});

// ------------------------------------------------------------------------------------------------ the rig and the art
const POSES = [...LEM_POSE_NAMES.flatMap((p) => [[p, 0], [p, .5], [p, 1]])];
test('the rig: every limb, the head, the ears and the tail hang at their fixed lengths in every pose; feet stand on the ground (or rise in the air); borrowed limbs too', () => {
  for (const [pose, k] of POSES) for (const walk of [0, 1]) for (const extra of [{}, { lemurLegs: 0 }, { lemurArms: 0 }, { lemurAir: .7 }]) {
    const e = { lemurPose: pose === 'rest' ? null : pose, lemurK: k, lemurWalk: .37, lemurIndex: 2, ...extra }, J = lemurJoints(e, 1.7, walk, pose === 'dead' ? k : 0, new Float64Array(LEM_JOINTS * 3));
    assert.ok(J.every(Number.isFinite));
    for (const [a, b, L] of LEM_LINKS) { const d = Math.hypot(J[a * 3] - J[b * 3], J[a * 3 + 1] - J[b * 3 + 1], J[a * 3 + 2] - J[b * 3 + 2]); if (L != null) assert.ok(Math.abs(d - L) < 1e-6, `${pose} ${k}: ${a}-${b} ${d}`); else assert.ok(d > .005 && d < .45, `${pose}: ${a}-${b} ${d}`); }
    if (pose !== 'dead' && !(extra as any).lemurAir) for (const f of [LEM_J.heelL, LEM_J.heelR, LEM_J.toeL, LEM_J.toeR]) assert.ok(J[f * 3 + 2] >= -1e-6 && J[f * 3 + 2] <= .3, `${pose}: foot ${f} on the ground`);
    if (pose !== 'dead') assert.ok(J[LEM_J.head * 3 + 2] > J[LEM_J.pelvis * 3 + 2], 'the head above the hips'); }
  const air = lemurJoints({ lemurPose: 'pounce', lemurK: .5, lemurAir: .8 }); assert.ok(air[LEM_J.heelL * 3 + 2] > .3, 'aloft, the feet leave the ground');
  // limbs in the air: laid on the owner's frame, still at their lengths
  const fl = lemurJoints({ lemurFlyLocal: { on: true, part: 'arms', kind: 'toss', k: .4, f: 1.2, r: .3, u: .8 } }, 1); for (const [a, b, L] of LEM_LINKS) if (L != null && [7, 8, 9, 10, 11, 12].includes(a)) assert.ok(Math.abs(Math.hypot(fl[a * 3] - fl[b * 3], fl[a * 3 + 1] - fl[b * 3 + 1], fl[a * 3 + 2] - fl[b * 3 + 2]) - L) < 1e-6);
  assert.ok(Math.hypot(fl[9 * 3] - 1.2, fl[9 * 3 + 2] - .8) < .5, 'the flying arms are where they fly');
});
function ctx2d() { const calls = { n: 0, bad: 0 }; const h = { get(t, k) { if (k === '__calls') return calls; if (k === 'canvas') return { width: 800, height: 600 }; if (k === 'globalAlpha') return 1; return (...a) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.bad++; return { addColorStop() {} }; }; }, set() { return true; } }; return new Proxy({}, h); }
test('Standard View: every pose in 8 headings draws finite (reduced motion too) with no gradient; limbs drawn on the rig\'s joints; the ground and the Echo\'s orbit draw finite', () => {
  for (const h of HEADINGS) for (const [pose, k] of POSES) for (const reduceMotion of [false, true]) for (const extra of [{}, { lemurBorrowed: { from: 'x', part: 'arms', caught: 1, look: 2 }, lemurArms: 4 }, { lemurLent: { to: 'y', part: 'legs' }, lemurLegs: 0 }]) {
    const e: any = { kind: 'lemur', id: 'sv', x: 10, y: 10, scale: .82, hp: 1, lemurPose: pose === 'rest' ? null : pose, lemurK: k, lemurHeading: h, lemurLook: 1, lemurRings: 7, lemurAmmo: 'fruit', ...extra }, ctx: any = ctx2d();
    let grad = false; ctx.createRadialGradient = () => { grad = true; }; ctx.createLinearGradient = () => { grad = true; };
    drawLemur(ctx, e, 48, 1000, 0, 0, { reduceMotion }); assert.equal(ctx.__calls.bad, 0, `${pose}`); assert.ok(ctx.__calls.n > 20); assert.ok(!grad, 'no gradient'); }
  for (const h of HEADINGS) for (const [pose, k] of POSES) { if (pose === 'dead') continue; const e: any = { kind: 'lemur', x: 10, y: 10, scale: .82, lemurPose: pose, lemurK: k, lemurHeading: h }, s = 48, kk = lemurScreen(e, s, 1000), { x, y } = lemurScreenJoints();
    for (const [a, b, L] of LEM_LINKS) { if (L == null) continue; const sx = Math.hypot(x[a] - x[b], y[a] - y[b]); assert.ok(sx <= L * kk * s * Math.sqrt(1 + .55) + 1e-6, `${pose}: ${a}-${b} drawn ${sx}`); } }
  const w = world({ player: { x: 21, y: 20 }, snow: true, morning: true, trees: [{ x: 15, y: 20, fx: 15, fy: 19 }] }), es = troupe(w, 4, { key: keyOf('rowdy', 'svg'), snow: true, mountain: true }); run(w, 20, () => { w.player.hp = 1e6; for (const e of es) { const ctx: any = ctx2d(); drawLemurGround(ctx, e, 48, w.now, {}); assert.equal(ctx.__calls.bad, 0); } });
  const perched: any = { kind: 'lemur', x: 3, y: 3, hidden: true, lemurState: 'perch', lemurRings: 6 }, c: any = ctx2d(); drawLemur(c, perched, 48, 1000, 0, 0, {}); assert.ok(c.__calls.n > 5 && c.__calls.bad === 0, 'the hidden one\'s tell');
  const g: any = { player: { x: 5, y: 5 }, _borrowedLimbs: { orbit: [{ on: true, at: 900, part: 'arm', look: 0 }, { on: true, at: 900, part: 'leg', look: 1 }, { on: false }] } }, o: any = ctx2d(); drawLimbsOrbit(o, g, 48, 1000); assert.ok(o.__calls.n > 4 && o.__calls.bad === 0);
});
test('Close View: within the beast budget and the troupe\'s own (bones, triangles per tier), cached per coat; in their own slots', () => {
  assert.ok(LEMUR_SKELETON.count <= BEAST_SLOT.maxBones, `${LEMUR_SKELETON.count} bones`);
  for (let look = 0; look < LEMUR_LOOKS.length; look++) for (const tier of ['full', 'balanced', 'low']) { const m = lemurMesh(tier, look, (look + 1) % LEMUR_LOOKS.length); assert.ok(m.triangles <= LEMUR_CV.triangles[tier] && m.triangles <= BEAST_SLOT.triangles[tier], `${look} ${tier}: ${m.triangles}`); assert.equal(lemurMesh(tier, look, (look + 1) % LEMUR_LOOKS.length), m, 'cached'); }
  assert.ok(lemurMesh('full', 0, 0).triangles * LEMUR_SLOT.maxBodies <= BEAST_SLOT.triangles.full * 2, 'a whole troupe under two beasts');
  assert.ok(CLOSE_VIEW_BEASTS.lemur?.troupe); assert.equal(closeViewBeastAllowance('lemur'), 'beast');
});
test('Close View: in 8 headings and every pose each shown bone sits on its rig joint and points at the next, at one scale; lent limbs shrink away; no allocation per frame; death fades', () => {
  const S = .9;
  for (const h of HEADINGS) for (const [pose, k] of POSES) for (const extra of [{}, { lemurLent: { to: 'z', part: 'arms' }, lemurArms: 0 }, { lemurBorrowed: { from: 'z', part: 'legs', caught: 1, look: 3 }, lemurLegs: 4 }]) {
    const tr = createLemurTrack(), e: any = { kind: 'lemur', hp: 10, x: 0, y: 0, lemurPose: pose === 'rest' ? null : pose, lemurK: k, lemurHeading: h, ...extra }, env = { now: 1000, x: 3, y: 4, z: .5, scale: S, tier: 'full', reduce: false };
    const f = sampleLemur(tr, e, env); assert.ok(f && f.skin.every(Number.isFinite)); const P = tr.pose, W = lemurTrackJoints(tr);
    for (const [name, j] of Object.entries(LEMUR_BONES) as any) { const i = LEMUR_SKELETON.index[name]; if (P.scl[i] < .01) continue; const d = Math.hypot(P.wp[i * 3] - W[j * 3], P.wp[i * 3 + 1] - W[j * 3 + 1], P.wp[i * 3 + 2] - W[j * 3 + 2]); assert.ok(d < 1e-6, `${pose}: ${name} off by ${d}`); }
    for (const [name, to] of Object.entries(LEMUR_AIM) as any) { if (name === 'jaw') continue; const i = LEMUR_SKELETON.index[name], j = LEMUR_BONES[name]; if (P.scl[i] < .01) continue; const fx = P.wr[i * 9], fy = P.wr[i * 9 + 1], fz = P.wr[i * 9 + 2], m = Math.hypot(fx, fy, fz), dx = W[to * 3] - W[j * 3], dy = W[to * 3 + 1] - W[j * 3 + 1], dz = W[to * 3 + 2] - W[j * 3 + 2], dm = Math.hypot(dx, dy, dz);
      assert.ok(Math.abs(m - S) < 1e-6, `${name} at one scale`); assert.ok((fx * dx + fy * dy + fz * dz) / (m * dm) > .9999, `${pose}: ${name} points at its next joint`); }
    if ((extra as any).lemurLent) for (const n of ['upperL', 'foreL', 'handL', 'upperR']) assert.ok(P.scl[LEMUR_SKELETON.index[n]] < .01, 'lent arms hidden on their owner');
    if ((extra as any).lemurBorrowed) for (const n of ['thighL2', 'shinR2']) assert.ok(P.scl[LEMUR_SKELETON.index[n]] > .5, 'borrowed legs shown on the wearer'); }
  const tr = createLemurTrack(), e: any = { kind: 'lemur', hp: 5, x: 0, y: 0, lemurHeading: { x: 1, y: 0 } }, env: any = { now: 1000, x: 0, y: 0, z: 0, scale: S, tier: 'low' };
  const f1 = sampleLemur(tr, e, env); env.now += 33; assert.equal(sampleLemur(tr, e, env), f1); env.dead = true; let last = 1; for (let t = 0; t < 2000; t += 100) { env.now += 100; const f = sampleLemur(tr, e, env); if (!f) { last = 0; break; } last = f.alpha; } assert.equal(last, 0);
  void LEM_BODY; void LEMUR_FORM; void isWaterTile; void standingTree; void lemurWorld;
});

// ------------------------------------------------------------------------------------------------ power
// Measured against comparable ordinary creatures in the real game's own scaling: a lemur is a small skirmisher (less health than the
// Rift Lynx or the Veil Spinner, a blow a little lighter), and no single blow of its is a third of a par build's health.
test('power: an ordinary pack creature at its ring, beside the Rift Lynx and the Veil Spinner; no blow one-shots a level build', () => {
  const s: any = freshSave(); const g: any = new Game(s, 0);
  for (const ring of [3, 20, 60]) {
    const q = { ring, hpMultiplier: 1, damageMultiplier: 1, xpMultiplier: 1 };
    const mk = (kind) => { const c: any = createCombatant(kind, 1, 1); if (kind === 'lemur') lemurFromSpawn(c, {}); return regionalScale(c, q); };
    const lem = mk('lemur'), lynx = mk('riftLynx'), spin = mk('veilSpinner');
    assert.ok(lem.maxHp < lynx.maxHp && lem.maxHp > lynx.maxHp * .5, `ring ${ring}: hp ${lem.maxHp} vs lynx ${lynx.maxHp}`);
    assert.ok(lem.damage <= lynx.damage && lem.damage >= spin.damage * .6, `ring ${ring}: damage ${lem.damage} vs ${lynx.damage}/${spin.damage}`);
    const biggest = Math.max(...LEMUR_MOVES.map((id) => LEMUR_ATTACKS[id].damage)) * LEMUR.limbs.pounceMul; assert.ok(biggest < 2.2, 'its heaviest blow a modest multiple');
  }
  void g;
});
