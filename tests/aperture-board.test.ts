// The Aperture board (Tim, 2026-12-20: "backdate it all and add keystones too"): a late, endless sink for the constellation points
// that pile up. Shared points (backdated by construction), rising costs, caps, keystones, respec, no negative points, migration
// and exact resume, and the Proving Ground's isolation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, dodgeCost, damageTakenScale, DODGE_COST, DAMAGE_REDUCTION, awardExperience } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { APERTURE_BANDS, activeSkill } from '../src/items.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { POINT_EVERY, pointsEarned, pointsSpent, pointsFree, learnRank, learnMod, ensureConstellation, respec } from '../src/constellation.ts';
import { APERTURE_BOARD, NODE_IDS, KEYSTONE_IDS, MOVE_CEILING, SPEED_CEILING, ensureApertureBoard, boardSpent, boardOpen, rankCost, ranksCost, maxRank, nodeRank, nodeValue, buyRanks, buyKeystone, keystoneOn, keystoneOwned, toggleKeystone, respecMarks, keystoneOpen, respecBoard, boardBonus, boardStat, boardMove, boardSpeed, onBoardDodge, onBoardKill, tickApertureBoard, nodeRow, boardHeaderText } from '../src/aperture-board.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
// A journey like Tim's (2026-12-20 screenshot: "8303 points free · Aperture 50093 (Infinite X)"): the five disciplines learned.
function timLike(aperture = 50093) {
  const s: any = freshSave(); s.seed = 'BOARD-TIM'; s.perception.aperture = aperture; s.level = 80; s.currency = 0;
  for (const b of ['form', 'motion', 'veil', 'force', 'rift']) { while (learnRank(s, b).ok); learnMod(s, b); }
  return s;
}
const roundTrip = (s: any) => migrateSave(JSON.parse(JSON.stringify(s)));

test('backdated: the board spends the constellation points a journey already earned, nothing minted or migrated', () => {
  const s = timLike(), earned = pointsEarned(s);
  assert.equal(earned, Math.floor(50093 / POINT_EVERY));
  const before = pointsFree(s); assert.equal(before, earned - pointsSpent(s)); assert.ok(before > 8000, `Tim-sized pool (${before})`);
  // an old save with no apertureBoard field at all: the same points free, usable at once
  const old = JSON.parse(JSON.stringify(s)); delete old.apertureBoard; const m = migrateSave(old);
  assert.deepEqual(m.apertureBoard.ranks, {}); assert.deepEqual(m.apertureBoard.keystones, {}); assert.equal(m.apertureBoard.v, APERTURE_BOARD.v);
  assert.equal(pointsFree(m), before, 'the whole pile is there');
  assert.ok(boardOpen(m)); assert.ok(buyRanks(m, 'edge', 100).ok); assert.equal(nodeRank(m, 'edge'), 100);
  assert.equal(pointsFree(m), before - ranksCost('edge', 0, 100), 'one pool: the board takes from "points free"');
  assert.match(boardHeaderText(m), /^spend them here or on the Aperture board \([\d,]+ set there\)$/); assert.equal(boardHeaderText(timLike()), 'spend them here or on the Aperture board');
  // the board opens at the Infinite band, not before
  const young: any = freshSave(); young.perception.aperture = APERTURE_BANDS[APERTURE_BOARD.openTier].threshold - 1;
  assert.equal(boardOpen(young), false); assert.equal(buyRanks(young, 'edge').ok, false);
  young.perception.aperture += 1; assert.equal(boardOpen(young), true);
});

test('costs: each rank a little more than the last; 8,303 points buy a real chunk, never everything', () => {
  for (const id of NODE_IDS) {
    let last = 0;
    for (let r = 0; r < 200; r++) { const c = rankCost(id, r); assert.ok(Number.isInteger(c) && c >= 1 && c >= last, `${id} ${r}`); last = c; }
    assert.ok(rankCost(id, 50) > rankCost(id, 0), `${id} rises`);
    assert.equal(ranksCost(id, 3, 4), rankCost(id, 3) + rankCost(id, 4) + rankCost(id, 5) + rankCost(id, 6));
  }
  // every capped node to its cap and every keystone, still leaves the endless nodes unfinished; one endless node takes it all and more
  const capped = NODE_IDS.filter((id) => Number.isFinite(maxRank(id))).reduce((n, id) => n + ranksCost(id, 0, maxRank(id)), 0);
  const keys = KEYSTONE_IDS.reduce((n, id) => n + APERTURE_BOARD.keystones[id].cost, 0);
  assert.ok(capped + keys < 8303, `caps and keystones ${capped + keys}`); assert.ok(ranksCost('edge', 0, 200) > 8303, 'an endless node never ends');
  // spending it all on one node: every point counted, free never below zero
  const s = timLike(), free = pointsFree(s), r = buyRanks(s, 'lens', 100000);
  assert.ok(r.ok && r.spent <= free); assert.ok(pointsFree(s) >= 0 && pointsFree(s) < rankCost('lens', nodeRank(s, 'lens')), 'buys while it can, then stops');
  assert.ok(nodeRank(s, 'lens') > 100 && nodeRank(s, 'lens') < 200, `lens ${nodeRank(s, 'lens')}`);
  const row = nodeRow(s, 'lens'); assert.equal(row.cost, rankCost('lens', row.rank)); assert.match(row.next, /^\+\d/);
});

test('caps: capped nodes stop; movement, speeds and damage reduction stay inside the game\'s own ceilings', () => {
  const s = timLike();
  for (const id of NODE_IDS) if (APERTURE_BOARD.nodes[id].cap) { buyRanks(s, id, 10000); assert.equal(nodeRank(s, id), maxRank(id), id); assert.equal(buyRanks(s, id).ok, false); assert.ok(Math.abs(nodeValue(s, id) - APERTURE_BOARD.nodes[id].cap) < 1e-9, id); assert.ok(nodeRow(s, id).capped); }
  // a save written by hand past a cap is cut back to it
  s.apertureBoard.ranks.stride = 9999; ensureApertureBoard(s); assert.equal(nodeRank(s, 'stride'), maxRank('stride'));
  // movement: never past MOVE_CEILING in all, never below what the other sources give
  assert.equal(boardMove(s, 0), APERTURE_BOARD.nodes.stride.cap); assert.ok(Math.abs(boardMove(s, .55) - .05) < 1e-9); assert.equal(boardMove(s, .7), 0);
  assert.ok(characterStats(s).moveSpeed <= MOVE_CEILING + 1e-9);
  // speeds: the room under SPEED_CEILING only
  assert.equal(boardSpeed(.5, .15), SPEED_CEILING); assert.equal(boardSpeed(.7, .15), .7); assert.equal(boardSpeed(0, .15), .15);
  // damage reduction: the board's raw share goes through the curve, never past its cap, however high Resolve and armour are
  s.stats.Resolve = 200; s.equipment.armor = { ...(s.equipment.armor || {}), power: 400 };
  const dr = characterStats(s).damageReduction; assert.ok(dr <= DAMAGE_REDUCTION.cap && dr > 0, String(dr));
  // cooldowns never go negative: spellCooldown with every board point sits at or under the ceiling
  const b = boardBonus(s); assert.ok(b.spellCooldown <= APERTURE_BOARD.nodes.litany.cap + 1e-9 && b.attackSpeed <= APERTURE_BOARD.nodes.tempo.cap + 1e-9);
  for (const v of Object.values(characterStats(s))) if (typeof v === 'number') assert.ok(Number.isFinite(v));
  // Lucky Find and Keen Study stay small
  assert.ok(boardStat(s, 'loot') <= .1 + 1e-9 && boardStat(s, 'xp') <= .5 + 1e-9);
});

test('the stats go through the existing paths: health, stamina, damage, experience', () => {
  const s = timLike(), d0 = characterStats(s);
  buyRanks(s, 'root', 20); buyRanks(s, 'breath', 10); buyRanks(s, 'edge', 10); buyRanks(s, 'study', 10);
  const d1 = characterStats(s);
  assert.ok(d1.maxHp > d0.maxHp, 'Deep Root'); assert.equal(d1.maxStamina, d0.maxStamina + 20, 'Long Breath: +2 a rank');
  assert.ok(Math.abs(boardBonus(s).attackDamage - .1) < 1e-9, 'Keen Edge: +1% a rank');
  const xp = Number(s.xp) || 0; s.nextXp = 1e12; awardExperience(s, 100); assert.equal(s.xp - xp, 110, 'Keen Study: +10%');
  // nothing set: exactly the old numbers
  const plain = timLike(); assert.deepEqual(characterStats(plain), characterStats(timLike()));
  assert.deepEqual(boardBonus(plain), { attackDamage: 0, spellDamage: 0, hp: 0, attackSpeed: 0, spellCooldown: 0, defense: 0, dodgeCost: 0, damageTaken: 0 });
});

test('keystones: locked until their band, bought once for a large sum, each with its price', () => {
  const s = timLike(); // Infinite X: the first four open, Glass Aperture (Infinite 11) not
  for (const id of KEYSTONE_IDS) { const K = APERTURE_BOARD.keystones[id]; assert.ok(K.cost >= 400 && K.text && K.trade, id); assert.equal(keystoneOpen(s, id), K.tier <= 20, id); }
  assert.ok(KEYSTONE_IDS.length >= 4 && KEYSTONE_IDS.length <= 6);
  const locked = buyKeystone(s, 'glass'); assert.equal(locked.ok, false); assert.match(locked.message, /Infinite 11/);
  const free = pointsFree(s); assert.ok(buyKeystone(s, 'chorus').ok); assert.equal(pointsFree(s), free - APERTURE_BOARD.keystones.chorus.cost);
  assert.equal(buyKeystone(s, 'chorus').ok, false, 'once');
  const poor = timLike(); buyRanks(poor, 'edge', 100000);
  assert.equal(buyKeystone(poor, 'afterimage').ok, false, 'not without the points');
  // Glass Aperture: +30% damage, 30% less health
  const g = timLike(APERTURE_BANDS[21].threshold); const hp0 = characterStats(g).maxHp; assert.ok(buyKeystone(g, 'glass').ok);
  assert.equal(characterStats(g).maxHp, Math.round(hp0 * .7)); assert.ok(Math.abs(boardBonus(g).attackDamage - .3) < 1e-9 && Math.abs(boardBonus(g).spellDamage - .3) < 1e-9);
  // Lingering Self: dodges cost 25% more
  const c0 = dodgeCost(s); assert.ok(buyKeystone(s, 'afterimage').ok); assert.equal(dodgeCost(s), Math.max(DODGE_COST.min, Math.round(c0 * 1.25 * 10) / 10));
  // Lattice Chorus: 4% a slotted Lattice passive (nothing with none)
  assert.equal(boardBonus(s).attackDamage, 0);
  s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra.passive = 8; s.lattice.passives = ['field:tempo', 'field:shatterpoint', 'field:spellblade'];
  assert.ok(Math.abs(boardBonus(s).attackDamage - .12) < 1e-9 && Math.abs(boardBonus(s).spellDamage - .12) < 1e-9);
});

// A flat dungeon with foes; `keys` keystones set.
function arena(keys: string[], foes = [[12, 10], [13, 10]]) {
  const s: any = timLike(); for (const k of keys) assert.ok(buyKeystone(s, k).ok, k);
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp, stamina: 50 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp: 50000, maxHp: 50000, damage: 0, cooldown: 99 }));
  return { s, g };
}

test('Lingering Self: the afterimage strikes where the dodge began, once, a moment later', () => {
  const { g } = arena(['afterimage'], [[10.5, 10]]); const e = g.enemies[0], hp = e.hp;
  onBoardDodge(g, 1000); g.player.x = 14; tickApertureBoard(g, 1200); assert.equal(e.hp, hp, 'not yet');
  tickApertureBoard(g, 1000 + APERTURE_BOARD.keystones.afterimage.delay * 1000); assert.ok(e.hp < hp, 'struck at the dodge\'s start');
  const after = e.hp; tickApertureBoard(g, 5000); assert.equal(e.hp, after, 'once');
  g.player.x = 10; onBoardDodge(g, 6000); g.player.x = 14; onBoardDodge(g, 6100); tickApertureBoard(g, 6000 + APERTURE_BOARD.keystones.afterimage.delay * 1000); assert.ok(e.hp < after, 'the first waits and strikes'); const third = e.hp; tickApertureBoard(g, 9000); assert.equal(e.hp, third, 'one afterimage at a time: the second dodge left none');
  const none = arena([], [[10.5, 10]]); onBoardDodge(none.g, 0); tickApertureBoard(none.g, 9999); assert.equal(none.g.enemies[0].hp, 50000, 'nothing without the keystone');
});

test('Ember Tithe: a kill at full health extends Ember Form, at most 6 s a cast; and 10% more damage taken while it burns', () => {
  const { s, g } = arena(['tithe']); const before = damageTakenScale(s);
  s.magicSkills.active = { id: 'ember-form', remaining: 5, duration: 5 }; assert.ok(activeSkill(s, 'ember-form'));
  assert.ok(Math.abs(damageTakenScale(s) / before - 1.1) < 1e-9, 'its price while it burns');
  for (let i = 0; i < 10; i++) onBoardKill(g, { hp: -1, x: 0, y: 0 }, 100 * i);
  assert.equal(s.magicSkills.active.remaining, 5 + APERTURE_BOARD.keystones.tithe.max);
  g.player.hp = s.maxHp - 1; s.magicSkills.active = { id: 'ember-form', remaining: 5, duration: 5 }; onBoardKill(g, { hp: -1 }, 0); assert.equal(s.magicSkills.active.remaining, 5, 'not when hurt');
});

test('Overflowing Blow: overkill carries to the nearest foe within reach at half strength, once a quarter second, never chaining', () => {
  const { g } = arena(['overflow'], [[11, 10], [12, 10], [30, 30]]); const [near, , far] = g.enemies, dead = { id: 'x', x: 10, y: 10, hp: -400, maxHp: 1000 };
  onBoardKill(g, dead, 1000); assert.ok(near.hp < 50000 && near.hp >= 50000 - 400, `carried (${50000 - near.hp})`); assert.equal(far.hp, 50000, 'out of reach');
  const once = near.hp; onBoardKill(g, dead, 1100); assert.equal(near.hp, once, 'within the gap: nothing');
  onBoardKill(g, { ...dead, hp: 0 }, 5000); assert.equal(near.hp, once, 'no overkill, no carry');
  onBoardKill(g, { ...dead, hp: -1e9, maxHp: 10 }, 9000); assert.ok(once - near.hp <= 10, 'never more than the slain foe\'s own health');
});

test('60 s with every keystone and cooldowns wiped each frame: no NaN, nothing unbounded', () => {
  const { s, g } = arena(['afterimage', 'tithe', 'chorus', 'overflow'], [[11, 10], [11, 11]]); buyRanks(s, 'tempo', 1000); buyRanks(s, 'litany', 1000); buyRanks(s, 'stride', 1000);
  const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
  let now = 0;
  for (let f = 0; f < 3600; f++) {
    now += 1000 / 60; g.player.dodgeCooldown = 0; g.spellCooldownRemaining = 0; for (const k of Object.keys(s.magicSkills.cooldowns || {})) s.magicSkills.cooldowns[k] = 0;
    if (f % 6 === 0) onBoardDodge(g, now);
    if (f % 10 === 0) { const e = g.enemies[Math.floor(f / 10) % 2]; onBoardKill(g, { id: 'k', x: e.x, y: e.y, hp: -50, maxHp: 100 }, now); }
    g.update(1 / 60, idle, now);
    assert.ok(Number.isFinite(g.player.hp) && Number.isFinite(g.player.x) && Number.isFinite(g.player.stamina));
    for (const e of g.enemies) assert.ok(Number.isFinite(e.hp), 'foe hp');
    assert.ok((g.glyphVisuals || []).length < 400 && (g.projectiles || []).length < 200, 'bounded');
  }
  assert.ok(g.enemies.every((e: any) => e.hp < 50000), 'the afterimages and carried blows landed');
  for (const v of Object.values(characterStats(s))) if (typeof v === 'number') assert.ok(Number.isFinite(v));
});

test('respec at a shrine for marks: cost on the data curve, refused without the marks or away from a shrine; the constellation untouched', () => {
  const s = timLike(), free = pointsFree(s), spent = pointsSpent(s), R = APERTURE_BOARD.respec;
  buyRanks(s, 'edge', 50); buyKeystone(s, 'overflow'); assert.ok(pointsFree(s) < free);
  const held = boardSpent(s), cost = respecMarks(s);
  assert.equal(cost, R.base + Math.ceil(held * R.perPoint), 'base + spent × perPoint'); assert.ok(cost > 0);
  assert.ok(respecMarks(timLike()) === R.base, 'an empty board: the base');
  const tim = timLike(); buyRanks(tim, 'edge', 100000); assert.ok(respecMarks(tim) > 3000 && respecMarks(tim) < 6000, `Tim's whole pile back: ${respecMarks(tim)} marks`);
  s.currency = cost - 1;
  assert.equal(respecBoard(s, false).ok, false, 'only at a shrine'); assert.match(respecBoard(s, false).message, /shrine/);
  const poor = respecBoard(s, true); assert.equal(poor.ok, false, 'not without the marks'); assert.match(poor.message, /marks/); assert.equal(boardSpent(s), held, 'nothing changed'); assert.equal(s.currency, cost - 1);
  s.currency = cost + 25; toggleKeystone(s, 'overflow');
  const r = respecBoard(s, true); assert.ok(r.ok); assert.equal(r.refunded, held); assert.equal(r.cost, cost); assert.equal(s.currency, 25, 'the marks are taken');
  assert.equal(pointsFree(s), free); assert.equal(pointsSpent(s), spent, 'the constellation keeps its ranks'); assert.equal(boardSpent(s), 0);
  assert.deepEqual(s.apertureBoard.keystones, {}); assert.deepEqual(s.apertureBoard.off, {}, 'an off keystone is refunded too');
  assert.equal(respecBoard(s, true).ok, false, 'nothing to unlearn');
  // and the constellation's own respec leaves the board alone
  buyRanks(s, 'edge', 5); s.materials.lumenDust = 9999; assert.ok(respec(s).ok); assert.equal(nodeRank(s, 'edge'), 5);
  // the page: the button sits beside the constellation's shrine respec, with its cost and the marks held; never at a Wayglass
  const page = read('../src/menu-arcanum.ts'), shrine = page.slice(page.indexOf(" if(atShrine){const r=uiButton(`Respec everything"));
  assert.match(shrine.slice(0, 600), /if\(boardOpen\(save\)&&boardSpent\(save\)\)body\.append\(boardRespecButton\(\(\)=>openSkills\(true\)\)\)/);
  assert.match(page, /uiButton\(`Unlearn the Aperture board · \$\{m\.toLocaleString\('en-US'\)\} marks \(you have \$\{have\.toLocaleString\('en-US'\)\}\)`/);
  assert.match(page, /if\(have<m\)r\.disabled=true/); assert.doesNotMatch(page, /threatSigilGlass/);
});

test('keystones swap freely: off gives neither the effect nor the trade-off; the points stay spent', () => {
  const g = timLike(APERTURE_BANDS[21].threshold); const hp0 = characterStats(g).maxHp, c0 = dodgeCost(g);
  assert.ok(buyKeystone(g, 'glass').ok); assert.ok(buyKeystone(g, 'afterimage').ok); const free = pointsFree(g), marks = g.currency;
  assert.ok(keystoneOn(g, 'glass') && keystoneOwned(g, 'glass'));
  assert.ok(boardBonus(g).attackDamage > 0 && characterStats(g).maxHp < hp0 && dodgeCost(g) > c0, 'on: effect and price');
  const off = toggleKeystone(g, 'glass'); assert.ok(off.ok && off.on === false); toggleKeystone(g, 'afterimage');
  assert.ok(!keystoneOn(g, 'glass') && keystoneOwned(g, 'glass'));
  assert.equal(boardBonus(g).attackDamage, 0, 'off: no effect'); assert.equal(characterStats(g).maxHp, hp0, 'off: no trade-off'); assert.equal(dodgeCost(g), c0);
  assert.equal(pointsFree(g), free, 'free: no point back, none taken'); assert.equal(g.currency, marks, 'no marks either');
  assert.equal(buyKeystone(g, 'glass').ok, false, 'an off keystone is still yours: never bought twice');
  // off survives a save and load; on again restores both
  const m = roundTrip(g); assert.deepEqual(m.apertureBoard.off, { glass: true, afterimage: true }); assert.equal(boardBonus(m).attackDamage, 0);
  assert.ok(toggleKeystone(m, 'glass').on); assert.ok(Math.abs(boardBonus(m).attackDamage - .3) < 1e-9); assert.equal(characterStats(m).maxHp, Math.round(hp0 * .7));
  // the runtime hooks follow it: an off Lingering Self leaves no afterimage
  const { g: game } = arena(['afterimage'], [[10.5, 10]]); toggleKeystone(game.save, 'afterimage'); onBoardDodge(game, 0); tickApertureBoard(game, 9999); assert.equal(game.enemies[0].hp, 50000);
  assert.equal(toggleKeystone(timLike(), 'chorus').ok, false, 'only a bought keystone toggles');
  // the page: a toggle on every bought keystone, aria-pressed
  assert.match(read('../src/menu-arcanum.ts'), /uiButton\(on\?'Turn off · free':'Turn on · free',\(\)=>done\(toggleKeystone\(save,id\)\)\)/);
});

test('migration: keystones bought before the toggle are on; `off` is normalised, unknown fields kept', () => {
  const s = timLike(); buyKeystone(s, 'chorus'); buyKeystone(s, 'overflow');
  const old = JSON.parse(JSON.stringify(s)); delete old.apertureBoard.off; old.apertureBoard.extra = 'kept';
  const m = migrateSave(old); assert.deepEqual(m.apertureBoard.off, {}); assert.ok(keystoneOn(m, 'chorus') && keystoneOn(m, 'overflow'), 'every bought keystone on');
  assert.equal(m.apertureBoard.extra, 'kept');
  const odd = JSON.parse(JSON.stringify(s)); odd.apertureBoard.off = { chorus: true, glass: true, overflow: 'yes' };
  assert.deepEqual(migrateSave(odd).apertureBoard.off, { chorus: true }, 'only bought keystones, only true');
  for (const bad of [null, 3, 'x', []]) { const q = JSON.parse(JSON.stringify(s)); q.apertureBoard.off = bad; assert.deepEqual(migrateSave(q).apertureBoard.off, {}); }
});

test('never negative: constellation and board share one pool; a shrunken Aperture grandfathers, as the constellation always has', () => {
  const s = timLike(); buyRanks(s, 'edge', 100000);
  assert.ok(pointsFree(s) >= 0); assert.equal(buyKeystone(s, 'afterimage').ok, false);
  const leftover = pointsFree(s); if (leftover >= 1) for (const id of NODE_IDS) buyRanks(s, id, 1000);
  assert.ok(pointsFree(s) >= 0);
  // a respec of the constellation, then learning again: still checked against the board's spend
  s.materials.lumenDust = 9999; respec(s); while (pointsFree(s) >= 1 && learnRank(s, 'form').ok);
  assert.ok(pointsFree(s) >= 0);
  // Aperture lower than the board's spend (an imported or hand-edited save): the overspend becomes bonus, free stays at zero
  s.perception.aperture = 6000; ensureConstellation(s); assert.equal(pointsFree(s), 0); assert.equal(s.constellation.bonus, pointsSpent(s) + boardSpent(s) - pointsEarned(s));
});

test('save: additive at schema 14, unknown fields kept, normalised on every load, exact resume', () => {
  const s = timLike(); buyRanks(s, 'edge', 30); buyRanks(s, 'stride', 7); buyKeystone(s, 'chorus');
  s.apertureBoard.later = { keep: 1 }; s.apertureBoard.ranks['future-node'] = 3; s.apertureBoard.keystones.bogus = 'yes';
  const m = roundTrip(s);
  assert.equal(m.version, 14);
  assert.deepEqual(m.apertureBoard.ranks, { edge: 30, stride: 7, 'future-node': 3 }); assert.deepEqual(m.apertureBoard.keystones, { chorus: true });
  assert.deepEqual(m.apertureBoard.later, { keep: 1 }, 'unknown fields kept');
  assert.deepEqual(roundTrip(m).apertureBoard, m.apertureBoard, 'idempotent');
  assert.equal(pointsFree(m), pointsFree(s)); assert.deepEqual(characterStats(m), characterStats(s));
  for (const bad of [null, 7, 'x', [], { ranks: { edge: -4, stride: 'NaN' }, keystones: [] }]) { const q: any = timLike(); q.apertureBoard = bad; const r = roundTrip(q); assert.deepEqual(r.apertureBoard.ranks, {}); assert.ok(pointsFree(r) >= 0); }
  // a Game made from the saved journey reads the same numbers (exact resume) and saves them back unchanged
  const g: any = new Game(m, 0); assert.deepEqual(characterStats(g.save), characterStats(s)); assert.deepEqual(g.save.apertureBoard.ranks, m.apertureBoard.ranks);
  const again = roundTrip(g.save); assert.deepEqual(again.apertureBoard.ranks, m.apertureBoard.ranks); assert.deepEqual(again.apertureBoard.keystones, m.apertureBoard.keystones);
  assert.deepEqual(freshSave().apertureBoard, { v: APERTURE_BOARD.v, ranks: {}, keystones: {}, off: {} }, 'a fresh journey starts empty');
});

test('the Proving Ground: a lab builds its own scratch save; nothing reaches the production journey', () => {
  const prod = timLike(); buyRanks(prod, 'edge', 40); const snap = JSON.stringify(prod);
  const fx: any = createLabFixture({ lab: 'magic' }), lab = fx.save || fx.game?.save;
  assert.ok(lab && lab !== prod); assert.deepEqual(lab.apertureBoard.ranks, {}, 'a lab never inherits the journey\'s board');
  if (boardOpen(lab)) buyRanks(lab, 'lens', 5);
  assert.equal(JSON.stringify(prod), snap, 'the production save is untouched');
  // the module never touches storage or the Proving Ground
  const src = read('../src/aperture-board.ts'); assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB|proving/i);
});

test('the page: a hidden tab until the board opens, compact rows, keystone cards, the header, a How-to; the module is registered', () => {
  const page = read('../src/menu-arcanum.ts'), css = read('../styles.css'), build = read('../scripts/build.mjs');
  assert.match(page, /function openBoard\(\)\{if\(!boardOpen\(save\)\)return openSkills\(arcanumAtShrine\);/);
  assert.match(page, /for\(const k of APERTURE_BOARD\.steps\)/); assert.match(page, /arcCard\('div',on\?'on':open\?'':'unknown'/); // lit only while on (an off keystone is plain)
  assert.match(page, /· \$\{boardHeaderText\(save\)\}\. Tap an entry to read it\./, 'the Spells header names the board');
  assert.match(page, /BOARD_WORDS\.howto/, 'a How-to entry');
  const ab = css.slice(css.indexOf('/* the Aperture board'));
  assert.ok(ab.length > 100); assert.doesNotMatch(ab, /nowrap|animation|@keyframes|transition/);
  assert.match(build, /'aperture-board'/);
  for (const sw of ['../sw.js', '../proving-ground/sw.js']) assert.match(read(sw), /src\/aperture-board\.js\?v=\d+/, sw);
});
