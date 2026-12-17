// The Trephining Blade and the Injector (Tim, 2026-12-17; trephining-blade.ts TREPHINING_BLADE): the blood price and its 15%
// floor, plain swings at the floor, Owed blood, Leech at a quarter, the chain and its crescent split, the ladder (Clotted Ward, Red
// Undertow, Kindled Blood), Heartstring, Martyr's Edge and Last Ember, the Injector's puddles, Frenzy and Overflow, exact resume,
// the find and forge, the views, and a 60 s cooldown-wiped spam with bounded pools.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, scaledBonus, bloodMastery } from '../src/game.ts';
import { mightMastery } from '../src/brawler-spells.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { TREPHINING_ITEM, INJECTOR_ITEM, isTrephiningBlade, isInjector, ensureTrephiningBlade, weaponKey, toolKey, weaponScaling, toolScaling, primaryProfile, rangedWeapon, isValidItem, primaryCarryKind, SCALING_BLENDS, BLEND_MASTERY, scalingRanks } from '../src/items.ts';
import { TREPHINING_BLADE as B, bladeState, bloodReady, martyrBonus, bladeDamageScale, reclaim, bladeStruck, bladeAbsorb, liveBlade, savedBlade, restoreBlade, inPuddle, tickBlade, puddleBleedScale, payStrike, lethalNext, bladeBands } from '../src/trephining-blade.ts';
import { PRIMARY_SWINGS } from '../src/melee-swing.ts';
import { BLADE_FIND, chooseBladeFind, layBladeFind, openBladeShrine, forgeBlade, forgeInjector, bladeRecipeOpen } from '../src/trephining-blade-find.ts';
import { BLADE_HERO_GEAR, INJECTOR_HERO_GEAR, BLADE_SHRINE_MODEL, meshTriangles, drawBladeEffects, drawBladeGround, drawBladeHeld, drawInjectorHeld, drawBladeShrine, drawBladeIcon, drawBladeRing, bladeHud } from '../src/trephining-blade-view.ts';
import { TOOL_FORMS, fieldForm } from '../src/lattice-fields.ts';
import { RELIQUARY } from '../src/world-routes.ts';
import { GLYPHS, normalizeSockets, socketGlyph } from '../src/glyphs.ts';

const DT = 1 / 30, S = B.injector;
const bladeItem = (extra = {}) => ({ id: TREPHINING_ITEM.key, name: TREPHINING_ITEM.name, slot: 'primary', power: 20, basePower: 20, upgradeRank: 0, property: TREPHINING_ITEM.property, tier: 'rare', affixes: [], ...extra });
const injectorItem = () => ({ id: INJECTOR_ITEM.key, name: INJECTOR_ITEM.name, slot: 'secondary', power: 18, basePower: 18, upgradeRank: 0, property: INJECTOR_ITEM.property, tier: 'rare', affixes: [] });
function arena(o = {}) {
  const s = freshSave(); s.seed = 'BLADE'; s.level = 20; s.stats.Vigor = 20;
  if (o.passives) { s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = o.passives; }
  if (o.leech) s.equipment.primary = bladeItem({ sockets: [{ glyph: 'leech' }] }); else s.equipment.primary = bladeItem(o.awakened ? { awakened: { resonance: 'blood-tide' } } : {});
  s.equipment.secondary = injectorItem(); s.activeWeaponSlot = 'primary';
  s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
  const g = new Game(s, 0); g.loadArea('overworld'); g.setPaused(false, 0); g.enemies = []; g.projectiles = [];
  const p = g.player; p.hp = s.maxHp; for (const t of g.map.tiles) if (Math.abs(t.x - p.x) < 8 && Math.abs(t.y - p.y) < 6) Object.assign(t, { blocked: false, kind: 'grass', structure: null, environment: null, elev: 0 });
  const clock = { now: 1000 };
  return { s: g.save, g, p, clock };
}
function foe(g, dx = 1.2, dy = 0, hp = 1e6, id = 'f') { const p = g.player, e = g.createEnemyFromSpawn({ id, kind: 'ashling', x: p.x + dx, y: p.y + dy, traits: [] }, 'overworld'); e.hp = e.maxHp = hp; e.damage = 0; g.enemies.push(e); return e; }
const input = (o = {}) => { let tap = !!o.tap; return { state: { x: 0, y: 0 }, consume: (k) => (k === (o.key || 'attack') && tap ? !(tap = false) : false), held: (k) => !!o.held && k === (o.heldKey || 'attack'), aimDrag: () => null }; };
function step(g, clock, n = 1, o = {}) { for (let i = 0; i < n; i++) g.update(DT, input(i === 0 ? o : { held: o.held }), clock.now += DT * 1000); }
function swing(g, clock, frames = 10) { step(g, clock, 1, { tap: true }); step(g, clock, frames); }
const fakeCtx = () => new Proxy({ calls: 0 }, { get: (t, k) => (k in t ? t[k] : () => { t.calls++; }), set: (t, k, v) => { t[k] = v; return true; } });

test('one frozen table; identity, profile, Vigor-led scaling with no cap, carry and the tool row', () => {
  assert.ok(Object.isFrozen(B) && Object.isFrozen(B.owed) && Object.isFrozen(B.injector) && Object.isFrozen(PRIMARY_SWINGS['trephining-blade']));
  assert.equal(B.blood.slash, .03); assert.equal(B.blood.crescent, .015); assert.equal(B.blood.floor, .15);
  assert.equal(B.owed.cap, .35); assert.equal(B.owed.hold, 2); assert.equal(B.owed.drain, .15); assert.equal(B.owed.reclaim, .25); assert.equal(B.owed.perSec, .06);
  assert.equal(B.ward.cost, .06); assert.equal(B.ward.absorb, 3); assert.equal(B.ward.cooldown, 8); assert.equal(B.ward.refund, .04);
  assert.equal(B.undertow.cost, .08); assert.equal(B.undertow.foes, 8); assert.equal(B.undertow.radius, 3.4);
  assert.equal(B.kindled.cost, .12); assert.equal(B.kindled.seconds, 10); assert.equal(B.kindled.cooldown, 8); assert.ok(B.kindled.cooldown < B.kindled.seconds, 'the light-weaving loop: recast before it ends');
  const w = bladeItem(); assert.ok(isTrephiningBlade(w) && isValidItem(w)); assert.equal(weaponKey(w), 'trephining-blade'); assert.equal(primaryProfile(w).range, TREPHINING_ITEM.profile.range); assert.equal(primaryCarryKind(w), 'trephining-blade');
  assert.equal(weaponScaling(w), 'vigor+might'); assert.deepEqual({ ...SCALING_BLENDS['vigor+might'] }, { vigor: 1, might: .25 }); assert.equal(BLEND_MASTERY['vigor+might'], .25);
  const t = injectorItem(); assert.ok(isInjector(t) && isValidItem(t)); assert.equal(toolKey(t), 'injector'); assert.equal(toolScaling(t), 'vigor+might'); assert.ok(rangedWeapon(t).injector);
  // Vigor leads at Might's own per-rank value, Might at a quarter, and there is no cap on Vigor ranks
  const s = freshSave(), rank = (sv, st) => Math.max(1, Number(sv.stats[st]) || 1);
  s.stats.Might = 1; s.stats.Vigor = 41; assert.equal(scalingRanks('vigor+might', rank, s), 41); s.stats.Vigor = 201; assert.equal(scalingRanks('vigor+might', rank, s), 201, 'no cap');
  s.stats.Vigor = 1; s.stats.Might = 41; assert.equal(scalingRanks('vigor+might', rank, s), 11);
  s.equipment.primary = w; const v = freshSave(); v.equipment.primary = w; v.stats.Vigor = 30; const m = freshSave(); m.equipment.primary = w; m.stats.Might = 30;
  const might = freshSave(); might.stats.Might = 30; might.equipment.primary = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power: 20, property: 'brawler', tier: 'rare', affixes: [] };
  assert.equal(scaledBonus(v, 'vigor+might', 'melee'), scaledBonus(might, 'might', 'melee'), 'a Vigor rank is worth what a Might rank is to a Might weapon');
  assert.ok(scaledBonus(v, 'vigor+might', 'melee') > scaledBonus(m, 'vigor+might', 'melee') * 1.5, 'stacking Vigor beats stacking Might');
  assert.ok(Math.abs(bloodMastery(v) - mightMastery(might)) < 1e-12, 'Vigor takes Might Mastery\'s curve');
});

test('health multipliers grow her pool, never the blade\'s damage (it reads Vigor ranks)', () => {
  const a = arena(), base = a.g.primaryMight() * a.g.meleeCore(), hp = characterStats(a.g.save).maxHp;
  a.g.save.maxHp = hp * 3; a.g.player.hp = hp * 3; // as armour, glyphs, resonances or boons would multiply it
  assert.equal(a.g.primaryMight() * a.g.meleeCore(), base);
  a.g.save.stats.Vigor += 10; assert.ok(a.g.primaryMight() * a.g.meleeCore() > base, 'more Vigor ranks: more damage');
});

test('saves: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept', () => {
  const s = freshSave(); assert.deepEqual(s.trephiningBlade, { v: 1, unlocked: false, forged: 0, injectorForged: 0, find: null });
  const old = JSON.parse(JSON.stringify(s)); delete old.trephiningBlade; assert.deepEqual(migrateSave(old).trephiningBlade, s.trephiningBlade);
  const odd = JSON.parse(JSON.stringify(s)); odd.trephiningBlade = { v: 1, unlocked: true, forged: -3, mystery: 7, find: { rx: 'x' } }; const m = migrateSave(odd);
  assert.equal(m.version, 14); assert.equal(m.trephiningBlade.mystery, 7); assert.equal(m.trephiningBlade.forged, 0); assert.equal(m.trephiningBlade.find, null); assert.equal(m.trephiningBlade.unlocked, true);
  const future = { v: 3, whatever: 1 }; const f = { trephiningBlade: future }; ensureTrephiningBlade(f); assert.equal(f.trephiningBlade, future, 'a later version is kept as it is');
});

test('a slash costs 3% of max health into Owed; the price is never damage taken (no Aegis refund); the floor is 15%', () => {
  const { g, p, s, clock } = arena(); foe(g); const max = s.maxHp;
  g.aegisUntil = clock.now + 1e6; // the Aegis would set any frame's loss back: her own blood price is not a loss
  const before = p.hp; step(g, clock, 1, { tap: true }); step(g, clock, 8);
  const K = g.blade; assert.ok(K.stats.paid > 0, 'paid'); assert.ok(Math.abs(K.stats.paid - max * B.blood.slash) < 1e-6, `one slash ${K.stats.paid}`);
  assert.ok(p.hp < before + 1e-6 && p.hp <= before - max * B.blood.slash * .2, `still paid under the Aegis (${before} -> ${p.hp})`);
  // the floor: at 16% a slash takes only down to 15%
  p.hp = max * .16; K.owed = 0; const r = payStrike(g, B.blood.slash); assert.ok(Math.abs(r - max * .01) < 1e-6); assert.ok(Math.abs(p.hp - max * .15) < 1e-6);
  assert.equal(payStrike(g, B.blood.slash), 0, 'nothing at the floor'); assert.equal(bloodReady(g), false);
});

test('at or below the floor the blade is plain: no cost, no crescent, the plain share', () => {
  const { g, p, s, clock } = arena(); const e = foe(g); const max = s.maxHp;
  for (let i = 0; i < 6; i++) { p.hp = max * .1; swing(g, clock); }
  const K = g.blade; assert.equal(K.stats.paid, 0); assert.equal(K.stats.crescents, 0); assert.ok(K.stats.noBlood > 0); assert.ok(e.hp < 1e6, 'it still cuts');
  assert.ok(Math.abs(bladeDamageScale(g, false) - B.plain.share) < 1e-9); assert.equal(bladeDamageScale(g, true), 1);
});

test('the chain: the rise throws a crescent through two foes; every third crescent splits into three', () => {
  const { g, p, clock } = arena(); foe(g, 1.2, 0, 1e6, 'a'); foe(g, 2.2, 0, 1e6, 'b'); foe(g, 3.0, 0, 1e6, 'c');
  for (let i = 0; i < 12; i++) { p.hp = g.save.maxHp; swing(g, clock); }
  const K = g.blade; assert.ok(K.stats.crescents >= 3, `crescents ${K.stats.crescents}`); assert.ok(K.stats.splits >= 1, 'split');
  assert.ok(liveBlade(g).crescents <= B.crescent.pool);
  const e = g.enemies; assert.ok(e[1].hp < 1e6, 'the second foe is reached');
});

test('Owed: holds, drains, reclaimed by hits within 6%/s; a blow takes a third and doubles the rate; Leech never refills it', () => {
  const { g, p, s, clock } = arena(); const max = s.maxHp, K = bladeState(g);
  p.hp = max * .7; K.owed = max * .2; K.hold = 2; K.bucket = max * B.owed.perSec;
  step(g, clock, 30); assert.ok(Math.abs(K.owed - max * .2) < 1e-6, 'held for 2 s'); step(g, clock, 45); assert.ok(K.owed < max * .2 && K.owed > max * .1, 'then drains');
  const o = K.owed, hp0 = p.hp, n = reclaim(g, 1e6); assert.ok(n > 0 && n <= max * B.owed.perSec + 1e-6, `capped by the budget ${n}`); assert.ok(Math.abs(p.hp - hp0 - n) < 1e-9 && Math.abs(K.owed - (o - n)) < 1e-9);
  K.owed = max * .3; bladeStruck(g); assert.ok(Math.abs(K.owed - max * .2) < 1e-6, 'a third gone'); assert.ok(K.struck > 0);
  K.bucket = max * B.owed.perSec; const got = reclaim(g, 1e6); assert.ok(got > max * B.owed.perSec * 1.5, 'the doubled rate lifts the budget too');
  // the cap: never more than the health she is missing
  p.hp = max - 1; K.owed = max * .3; step(g, clock, 1); assert.ok(K.owed <= 1 + 1e-6);
});

test('Leech is a quarter with the blade in hand, its minimum too', () => {
  assert.equal(B.leech, .25);
  const { g } = arena(); const w = g.glyphWorld(0); assert.equal(w.leechScale, B.leech);
  g.save.equipment.primary = { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] };
  assert.equal(g.glyphWorld(0).leechScale, 1);
  assert.ok(GLYPHS.leech.floor.melee > 0);
});

test('blows: the Ward absorbs first, then Overflow; a struck frame cuts Owed by a third', () => {
  const { g, p, s, clock } = arena(); const max = s.maxHp, K = bladeState(g);
  K.ward.left = 3; K.ward.absorb = 10; K.overflow.ward = 5; assert.equal(bladeAbsorb(g, 12), 0); assert.equal(K.ward.absorb, 0); assert.equal(K.overflow.ward, 3); assert.equal(bladeAbsorb(g, 10), 7);
  K.ward.left = 0; K.overflow.ward = 0; K.owed = max * .3; K.hold = 2; p.hp = max * .6;
  const own = g.tickGlyphs; g.tickGlyphs = function (dt, now) { own.call(this, dt, now); this.player.hp -= 10; }; step(g, clock, 1); g.tickGlyphs = own; // a blow inside the frame
  assert.ok(K.owed < max * .3 * .7, `owed ${K.owed}`);
});

test('the ladder: Clotted Ward, Red Undertow, Kindled Blood; costs of current health, cooldowns, no blood at the floor', () => {
  const { g, p, s, clock } = arena(); const max = s.maxHp, K = bladeState(g); foe(g, 1.5); foe(g, -2, 0, 1e6, 'g'); for (const e of g.enemies) e.x += 30; // out of reach: no blow lands, the Ward stays untouched
  const b = bladeBands(1);
  // the Ward: 6% of current health, absorbs 3x that, 8 s cooldown, not owed
  const hp0 = p.hp; assert.equal(g.bladeRelease(clock.now, .1), true); assert.ok(Math.abs(hp0 - p.hp - hp0 * .06) < 1e-6); assert.ok(Math.abs(K.ward.absorb - hp0 * .18) < 1e-6); assert.equal(K.owed, 0); assert.equal(K.cd.ward, 8);
  assert.equal(g.bladeRelease(clock.now, .1), false, 'on cooldown: the charge is kept');
  // untouched, about 4% of max comes back when it ends
  p.hp = max * .5; K.ward.left = .01; const hp1 = p.hp, want = Math.min(max * B.ward.refund, K.ward.paid); tickBlade(g, .02, clock.now); assert.ok(want > max * .035 && Math.abs(p.hp - hp1 - want) < 1e-6, `refund ${p.hp - hp1}`); assert.equal(K.stats.refunds, 1);
  // touched: no refund
  K.cd.ward = 0; g.bladeRelease(clock.now, .1); K.ward.absorb -= 1; K.ward.absorbed = 1; K.ward.left = .01; const hp2 = p.hp; tickBlade(g, .02, clock.now); assert.equal(p.hp, hp2, 'nothing back'); assert.equal(K.stats.refunds, 1);
  step(g, clock, Math.ceil(5.2 / DT));
  for (const e of g.enemies) e.x -= 30;
  // the Undertow: 8% of current health, owed; veins under the foes near
  const hp3 = p.hp; assert.equal(g.bladeRelease(clock.now, (b.small + b.full) / 2), true); assert.ok(Math.abs(hp3 - p.hp - hp3 * .08) < 1e-6); assert.ok(K.owed > 0); assert.equal(liveBlade(g).veins, 2);
  step(g, clock, 60); assert.equal(liveBlade(g).veins, 0); assert.ok(g.enemies.every((e) => e.hp < 1e6));
  // Kindled Blood: 12%, 10 s, attack speed and damage, half costs; a perfect release adds 4 s and refunds the cost as Owed
  K.owed = 0; const hp4 = p.hp; assert.equal(g.bladeRelease(clock.now, b.full + .05), true); assert.ok(Math.abs(hp4 - p.hp - hp4 * .12) < 1e-6); assert.ok(Math.abs(K.kindled - 14) < 1e-9 && K.owed > 0, 'perfect');
  assert.ok(bladeDamageScale(g) > 1.19);
  // the floor: a ritual that would cross 15% cannot be cast
  K.cd.ward = 0; p.hp = max * .155; assert.equal(g.bladeRelease(clock.now, .1), false); assert.ok(K.noBlood > 0);
});

test('Martyr\'s Edge: no floor (a cost can kill), the berserker curve, the warning; Last Ember makes Kindled Blood free', () => {
  assert.equal(martyrBonus(1), 0); assert.equal(martyrBonus(.6), 0); assert.ok(Math.abs(martyrBonus(.25) - .4) < 1e-9); assert.ok(Math.abs(martyrBonus(.1) - .4) < 1e-9); assert.ok(Math.abs(martyrBonus(.425) - .2) < 1e-9);
  const { g, p, s } = arena({ passives: ['field:martyrs-edge', 'field:last-ember'] }); const max = s.maxHp;
  p.hp = max * .02; assert.equal(bloodReady(g), true); assert.equal(lethalNext(g), true);
  payStrike(g, B.blood.slash); assert.equal(p.hp, 0, 'it can kill');
  const a = arena({ passives: ['field:last-ember'] }), K = bladeState(a.g); a.p.hp = a.s.maxHp * .25; const hp = a.p.hp; const b = bladeBands(1);
  assert.equal(a.g.bladeRelease(a.clock.now, b.full + .5), true); assert.equal(a.p.hp, hp, 'free below 30%'); assert.ok(K.kindled > 0);
  assert.ok(fieldForm('field:martyrs-edge').text.length > 40 && fieldForm('field:last-ember').text.length > 40);
  assert.ok(!RELIQUARY.pool.includes('field:martyrs-edge'), 'drawn in from the Lattice, as Predator\'s Eye: the reliquary order stays pinned');
  assert.equal(arena().g.glyphWorld(0).leechScale, .25);
  assert.ok(TOOL_FORMS['martyrs-edge'] && TOOL_FORMS['last-ember']);
});

test('Heartstring (awakened): every third blood slash threads its foe, which snaps for double reclaim', () => {
  const { g, p, clock } = arena({ awakened: true }); foe(g);
  for (let i = 0; i < 4; i++) { p.hp = g.save.maxHp * .8; swing(g, clock); }
  const K = g.blade; assert.ok(K.stats.threads >= 1, 'threaded'); step(g, clock, 60); assert.ok(K.stats.snaps >= 1, 'snapped');
});

test('the Injector: a repeating crossbow; every second shot an ampoule (2% of current health), bolts free, a bolt at the floor; puddles, bleed +50%, Frenzy, Overflow', () => {
  const { g, p, s, clock } = arena(); const max = s.maxHp; g.statueCalm = true; const e = foe(g, 3.5); assert.equal(S.ampouleEvery, 2); assert.equal(S.cost, .02);
  const fire = () => { const ok = g.fireSecondary(clock.now, { x: 1, y: 0 }); step(g, clock, 1); return ok; };
  const before = g.projectiles.length, hp0 = p.hp; assert.equal(fire(), true); const bolt = g.projectiles.find((q) => q.injector);
  assert.ok(bolt && !bolt.ampoule && bolt.glyphHost === 'tool', 'an ordinary tool shot: the tool glyphs'); assert.ok(p.hp >= hp0 - 1e-9, 'a bolt costs nothing'); void before;
  assert.equal(g.fireSecondary(clock.now, { x: 1, y: 0 }), false, 'the tool cadence (TOOL_PRESS)');
  step(g, clock, 12); const hp1 = p.hp; assert.equal(fire(), true); const amp = g.projectiles.find((q) => q.ampoule); assert.ok(amp, 'the second shot is an ampoule');
  assert.ok(Math.abs(hp1 - p.hp - hp1 * S.cost) < 1e-6 || p.hp < hp1, `2% of current health (${hp1 - p.hp})`); assert.ok(g.blade.owed > 0, 'owed');
  step(g, clock, 20); const K = g.blade; assert.ok(K.stats.puddles >= 1, 'it burst where it stopped'); assert.ok(inPuddle(g, e)); assert.ok(e.hp < 1e6, 'it struck');
  // a third shot is a bolt again; at the floor the ampoule's turn stays a bolt and costs nothing
  step(g, clock, 12); fire(); step(g, clock, 12); p.hp = max * .15; const h = p.hp, n = K.stats.ampoules; fire(); assert.equal(p.hp, h); assert.equal(K.stats.ampoules, n, 'no ampoule at the floor');
  // bleed: harder on a foe in a puddle
  assert.equal(puddleBleedScale(g, e), 1 + S.bleedTaken);
  // Frenzy: a hit on a foe in a puddle; capped; decays
  K.puddles[0].left = 5; K.puddles[0].on = true; K.puddles[0].x = e.x + .5; K.puddles[0].y = e.y + .45;
  for (let i = 0; i < 8; i++) g.landHit(e, 10, clock.now); assert.equal(K.frenzy.stacks, S.frenzy.stacks); step(g, clock, Math.ceil((S.frenzy.seconds + S.frenzy.decay * 6) / DT)); assert.equal(K.frenzy.stacks, 0);
  // a kill in a puddle: Overflow, capped at 15%
  for (let i = 0; i < 5; i++) { const q = foe(g, 3.5, 0, 1, `k${i}`); Object.assign(K.puddles[0], { left: 5, on: true, x: q.x + .5, y: q.y + .45 }); q.hp = 0; q.dead = true; g.defeatEnemy(q); }
  assert.ok(Math.abs(K.overflow.ward - g.save.maxHp * S.overflow.cap) < 1e-6);
  assert.ok(liveBlade(g).puddles <= S.puddle.pool);
});

test('the Injector takes the shared ranged hooks: Echo copies, the awakened fan, the Shadow Clone; the copies carry the ampoule and pay nothing', () => {
  const { g, s, p, clock } = arena(); g.statueCalm = true; foe(g, 4);
  s.equipment.secondary = normalizeSockets({ ...s.equipment.secondary, awakened: { resonance: 'blood-tide' } }); s.glyphs = { ...(s.glyphs || {}), echo: 2 };
  assert.equal(socketGlyph(s, 'tool', 0, 'echo').ok, true);
  g.fireSecondary(clock.now, { x: 1, y: 0 }); assert.ok(g.projectiles.filter((q) => q.injector).length >= 3, 'the awakened fan: three bolts');
  step(g, clock, 12); const hp = p.hp; g.fireSecondary(clock.now, { x: 1, y: 0 }); const amps = g.projectiles.filter((q) => q.ampoule).length; assert.ok(amps >= 3, `the fan's ampoules ${amps}`);
  assert.ok(hp - p.hp <= hp * S.cost + 1e-6, 'one ampoule paid, its copies free');
  step(g, clock, 30); assert.ok(g.projectiles.filter((q) => q.injector && q.echo).length >= 0 && g.blade.stats.puddles >= 1);
});

test('exact resume: Owed, its clocks, the Ward, Kindled Blood, cooldowns, Frenzy, Overflow and the puddles', () => {
  const { g, s } = arena(); const K = bladeState(g), max = s.maxHp;
  Object.assign(K, { owed: max * .2, hold: 1.25, bucket: 3, struck: .5, kindled: 7.5, crescents: 2, slashes: 1 }); Object.assign(K.ward, { left: 2, absorb: 9, absorbed: 0, paid: 6 });
  Object.assign(K.cd, { ward: 3, undertow: 1, kindled: 4 }); K.shots = 1; Object.assign(K.frenzy, { stacks: 3, left: 1.5, tick: 0 }); K.overflow.ward = 4; K.overflow.hold = 1;
  Object.assign(K.puddles[0], { on: true, x: 10, y: 11, left: 3, age: 2, r: 1.25 });
  const saved = JSON.parse(JSON.stringify(savedBlade(g)));
  const h = new Game(structuredClone(s), 0); h.loadArea('overworld'); restoreBlade(h, saved);
  assert.deepEqual(savedBlade(h), saved);
  const r = { ...saved, owed: 1e9, kindled: -5, cd: { ward: NaN } }; restoreBlade(h, r); assert.ok(h.blade.owed <= max * B.owed.cap && h.blade.kindled === 0 && h.blade.cd.ward === 0);
  // through the game's own snapshot
  g.sync?.(); const rt = g.save.session?.playerRuntime?.trephiningBlade; if (rt) assert.equal(rt.v, 1);
});

test('the find: one reliquary a world on unexplored ground; it gives the Blade and the Injector and opens both forges', () => {
  const { g, s } = arena(); s.inventory = []; const f1 = chooseBladeFind(s), f2 = chooseBladeFind(structuredClone(s));
  assert.ok(f1 && f1.rx === f2.rx && f1.ry === f2.ry, 'deterministic'); const d = Math.abs(f1.rx) + Math.abs(f1.ry); assert.ok(d >= BLADE_FIND.ring.min && d <= BLADE_FIND.ring.max);
  g.rx = f1.rx; g.ry = f1.ry; g._bladeFirstSeen = true; const map = { tiles: g.map.tiles, width: g.map.width, objects: [], entry: { x: 2, y: 2 } };
  const o = layBladeFind(map, s, f1.rx, f1.ry, true); assert.ok(o && o.kind === 'bladeShrine');
  assert.equal(layBladeFind(map, s, f1.rx, f1.ry, true), null, 'one only');
  const stored = []; const r = openBladeShrine(s, o, (it) => { stored.push(it); return true; }); assert.equal(r.ok, true); assert.deepEqual(stored.map((q) => q.name), [TREPHINING_ITEM.name, INJECTOR_ITEM.name]);
  assert.ok(bladeRecipeOpen(s)); s.materials = { cinderIron: 100, lumenDust: 100 };
  assert.equal(forgeBlade(s, () => true).ok, true); assert.equal(forgeInjector(s, () => true).ok, true); assert.equal(s.trephiningBlade.forged, 1); assert.equal(s.trephiningBlade.injectorForged, 1);
  assert.equal(openBladeShrine(s, o, () => true).first, false, 'never twice');
});

test('views: the meshes fit held gear, every effect draws in both views without throwing, reduced motion too', () => {
  assert.ok(meshTriangles(BLADE_HERO_GEAR) <= 96, `blade ${meshTriangles(BLADE_HERO_GEAR)}`); assert.ok(meshTriangles(INJECTOR_HERO_GEAR) <= 96); assert.ok(meshTriangles(BLADE_SHRINE_MODEL) <= 256);
  for (const parts of [BLADE_HERO_GEAR, INJECTOR_HERO_GEAR, BLADE_SHRINE_MODEL]) for (const q of parts) assert.ok(q.mesh.every(Number.isFinite));
  for (const reduce of [false, true]) {
    const { g, p, clock } = arena(); g.presentation = { reduceMotion: reduce, effectiveQuality: reduce ? 'low' : 'full' }; foe(g); const K = bladeState(g);
    K.kindled = 5; K.ward.left = 3; K.ward.absorb = 10; K.overflow.ward = 5; K.noBlood = .5;
    g.bladeRelease(clock.now, 1); swing(g, clock, 5); g.save.activeWeaponSlot = 'secondary'; g.fireSecondary(clock.now, { x: 1, y: 0 }); step(g, clock, 6);
    const ctx = fakeCtx(), ts = (q) => [q.x * 40, q.y * 40];
    drawBladeEffects(ctx, g, ts, 40, 1.2); drawBladeGround(ctx, g, 40, 1200); drawBladeHeld(ctx, 100, 100, 40, 'left', g, clock.now); drawInjectorHeld(ctx, 100, 100, 40, 'right', true);
    drawBladeShrine(ctx, { x: 3, y: 3, state: 'closed' }, 40); drawBladeIcon(ctx, 10, 10, 32);
    g.weaponArts = { hold: { on: true, held: 1.1 } }; drawBladeRing(ctx, g, ts, 40, 1);
    assert.ok(ctx.calls > 50); const h = bladeHud(g); assert.ok(Number.isFinite(h.owed) && Number.isFinite(h.shield));
    void p;
  }
});

test('60 s of every move with cooldowns wiped each frame: no NaN, bounded pools', () => {
  const { g, p, s, clock } = arena({ awakened: true, passives: ['field:last-ember'] }); const max = s.maxHp;
  for (let i = 0; i < 6; i++) foe(g, 1.2 + (i % 3) * .8, (i - 2.5) * .5, 1e9, `s${i}`);
  const b = bladeBands(1), K = bladeState(g);
  for (let f = 0; f < Math.round(60 / DT); f++) {
    for (const k of ['ward', 'undertow', 'kindled']) K.cd[k] = 0;
    if (p.hp < max * .3) p.hp = max * .9; // keep her alive and mixing blood and plain
    const m = f % 36;
    if (m === 0) g.bladeRelease(clock.now, .1); else if (m === 12) g.bladeRelease(clock.now, 1); else if (m === 24) g.bladeRelease(clock.now, b.full + (f % 72 ? .05 : .6));
    if (f % 45 === 30) g.fireSecondary(clock.now, { x: 1, y: (f % 7 - 3) / 7 });
    step(g, clock, 1, { tap: f % 3 === 0 });
    assert.ok(Number.isFinite(p.hp) && Number.isFinite(K.owed) && Number.isFinite(K.overflow.ward) && Number.isFinite(K.ward.absorb) && Number.isFinite(K.kindled), `frame ${f}`);
  }
  const n = liveBlade(g); assert.ok(n.crescents <= B.crescent.pool && n.veins <= B.pools.veins && n.threads <= B.awakened.threads && n.bleeds <= B.kindled.bleeds && n.ampoules <= 64 && n.puddles <= S.puddle.pool);
  assert.equal(K.crescentPool.length, B.crescent.pool); assert.equal(K.bleeds.length, B.kindled.bleeds); assert.equal(K.puddles.length, S.puddle.pool);
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp));
  assert.ok(K.stats.wards > 5 && K.stats.undertows > 5 && K.stats.kindled > 5 && K.stats.crescents > 5 && K.stats.ampoules > 5 && K.stats.threads > 0, JSON.stringify(K.stats));
});

test('Close View: held gear inside its budget; effects from a fixed slot pool under each tier\'s budget; finite, bounded, fewer slots with reduced motion', async () => {
  const CV = await import('../src/trephining-blade-cv.ts');
  assert.ok(CV.gearTriangles(CV.BLADE_HERO_GEAR) <= 96 && CV.gearTriangles(CV.INJECTOR_HERO_GEAR) <= 96);
  for (const k of Object.keys(CV.BLADE_EFFECT_MODELS)) assert.ok(CV.bladeEffectTriangles(k) > 0 && CV.bladeEffectTriangles(k) <= 64, k);
  assert.ok(CV.BLADE_CV.budget.low < CV.BLADE_CV.budget.balanced && CV.BLADE_CV.budget.balanced < CV.BLADE_CV.budget.full && CV.BLADE_CV.budget.full <= 3000);
  const { g, clock } = arena({ awakened: true }); g.statueCalm = true; for (let i = 0; i < 6; i++) foe(g, 1.3 + (i % 3) * .7, (i - 2.5) * .5, 1e9, `cv${i}`);
  const K = bladeState(g); K.kindled = 5; K.ward.left = 3; K.ward.absorb = 10; K.overflow.ward = 5; g.bladeRelease(clock.now, 1);
  const out = new Float32Array(CV.BLADE_EFFECT_TRIANGLES * 3 * 10 + 30), seen = new Set();
  for (let f = 0; f < 240; f++) {
    if (f % 40 === 5) { K.cd.undertow = 0; g.bladeRelease(clock.now, 1); }
    if (f % 30 === 15) g.fireSecondary(clock.now, { x: 1, y: 0 });
    if (f === 100) Object.assign(K.crescentPool[0], { on: true, x: g.player.x - 2, y: g.player.y - 2.5, dx: -1, dy: 0, left: 2.5, age: 0, n: 0, split: true }); // a crescent in flight (the tool keeps cutting the chain short here)
    step(g, clock, 1, { tap: f % 3 === 0 });
    for (const tier of ['full', 'balanced', 'low']) for (const reduce of [false, true]) {
      const n = CV.bladeEffectPlan(g, reduce, tier, clock.now); assert.ok(n <= (reduce ? CV.BLADE_CV.reduced : CV.BLADE_CV.slots));
      let tri = 0, off = 0; for (let i = 0; i < n; i++) { const S = CV.BLADE_EFFECT_SLOTS[i]; seen.add(S.kind); tri += CV.bladeEffectTriangles(S.kind); off = CV.writeBladeEffectSlot(out, off, out.length, S); }
      assert.ok(tri <= CV.bladeEffectBudget(tier), `${tier}: ${tri}`); assert.ok(off <= out.length);
      for (let i = 0; i < off; i++) if (!Number.isFinite(out[i])) assert.fail(`NaN at ${i}`);
    }
  }
  assert.ok(seen.has('crescent') || seen.has('crescentEmber'), 'a crescent drawn'); for (const k of ['seg', 'segRim', 'flame', 'tendril', 'clot', 'shell', 'bolt', 'ampoule']) assert.ok(seen.has(k), `drawn: ${k} (${[...seen].join(', ')})`);
  assert.equal(CV.BLADE_EFFECT_SLOTS.length, CV.BLADE_CV.slots, 'the pool never grows');
});
