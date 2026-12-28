// The wards (Tim, 2026-12-28: "80–85% damage reduction won't be enough as we go further out, so actual defence is going to become very,
// very important"): Benison (an armor glyph, a hashed chance a heavy blow lands lighter), the Cloudward (a Lattice passive, a recharging
// cloud that takes part of a heavy blow) and Unbowed (a Lattice passive: mid-attack, a felling or knock-down blow leaves her standing).
import test from 'node:test';
import assert from 'node:assert/strict';
import { WARDS, WARD_WHY, wardOwned, ensureWards, benisonRoll, benisonChance, benisonLevel, wardBlow, unbowedTake, attacking, cloudwardOn, unbowedOn } from '../src/wards.ts';
import { GLYPHS, GLYPH_IDS, WARD_GLYPH, wardGlyphCount, glyphFitsHost, glyphDustCost, glyphDrop, socketGlyph, ensureGlyphState, armorGlyphBonus, CHARGE_GLYPH, METER_GLYPH } from '../src/glyphs.ts';
import { FIELD_PASSIVES, GENERAL_FIELD_KEYS } from '../src/lattice-fields.ts';
import { toggleLatticePassive } from '../src/constellation.ts';
import { ownership } from '../src/progression.ts';
import { hashSeed } from '../src/random.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, PLAYER_CLOCKS, RESUME_PLAYER_CLOCKS } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { tuneWorldBeast } from '../src/world-beasts.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { BELFRY_KIND, BELFRY_ID } from '../src/belfry.ts';

const latticeOpen = (s: any, keys: string[]) => { s.perception.aperture = 39652; s.farArray = { ...(s.farArray || {}), listeners: 1 }; s.lattice = { ...(s.lattice || {}), extra: { passive: 7, echo: 4 }, passives: keys, echoes: [] }; };
function game(seed = 'WARDS', set: (s: any) => void = () => {}) {
  const s: any = freshSave(); s.seed = seed; s.level = 100; s.stats = { ...s.stats, Vigor: 200 }; s.equipment.armor = { ...s.equipment.armor, tier: 'relic', glyphs: [null, null, null] }; set(s);
  s.maxHp = s.hp = characterStats(s).maxHp; const g: any = new Game(s, 0); g.player.hp = s.maxHp; return { s, g, p: g.player };
}

test('Benison is an armor-only glyph: data, sockets, dust, and at most three copies count', () => {
  assert.ok(GLYPH_IDS.includes(WARD_GLYPH.id) && GLYPHS.benison.name === 'Benison'); assert.deepEqual([...WARD_GLYPH.hosts], ['armor']);
  assert.deepEqual(WARD_GLYPH.levels.map((l) => [l.chance, l.cut]), [[.15, .15], [.25, .3], [.35, .5]], "Divine Blessing's three levels (Tim, 2026-12-28)"); assert.equal(WARD_GLYPH.levels.length, WARD_GLYPH.max);
  assert.ok(glyphFitsHost('benison', 'armor')); for (const h of ['melee', 'tool', 'ember-ring', 'skill:rift-step']) assert.equal(glyphFitsHost('benison', h), false, h);
  assert.equal(glyphDustCost('benison'), WARD_GLYPH.dust);
  const s: any = ensureGlyphState(freshSave()); s.seed = 'B'; s.equipment.armor = { ...s.equipment.armor, tier: 'relic', extraSockets: 1, glyphs: [null, null, null, null] }; s.glyphs.benison = 5;
  for (let i = 0; i < 4; i++) assert.ok(socketGlyph(s, 'armor', i, 'benison').ok, `socket ${i}`);
  assert.equal(wardGlyphCount(s), WARD_GLYPH.max, 'a fourth copy adds nothing'); assert.equal(benisonChance(s), WARD_GLYPH.levels[2].chance);
  s.equipment.armor.glyphs = ['benison', null, null, null]; assert.deepEqual(benisonLevel(s), WARD_GLYPH.levels[0]); s.equipment.armor.glyphs = ['benison', 'benison', null, null]; assert.deepEqual(benisonLevel(s), WARD_GLYPH.levels[1]);
  s.equipment.armor.glyphs = [null, null, null, null]; assert.equal(benisonLevel(s), null);
  s.equipment.primary = { ...s.equipment.primary, tier: 'rare', glyphs: [null, null] }; assert.equal(socketGlyph(s, 'melee', 0, 'benison').ok, false, 'not in a weapon');
  const before = armorGlyphBonus({ equipment: { armor: { glyphs: [] } } }), after = armorGlyphBonus(s); assert.deepEqual(after, before, 'no steady armor stat: it works by chance only');
});

test('Benison drops on its own v4 stream, only where the three older streams leave nothing', () => {
  const s: any = ensureGlyphState(freshSave()); s.seed = 'DROPS'; let ben = 0, misses = 0;
  for (let n = 0; n < 20000; n++) { const src = `area:foe-${n % 37}`;
    const older = hashSeed(`${s.seed}:glyph-drop:v1:${src}:${n}`) % 100 < 12 || hashSeed(`${s.seed}:glyph-drop:v2:${src}:${n}`) % 10000 < CHARGE_GLYPH.drop * 10000 || hashSeed(`${s.seed}:glyph-drop:v3:${src}:${n}`) % 10000 < METER_GLYPH.drop * 10000;
    const g = glyphDrop(s, src, n); if (older) { assert.notEqual(g, 'benison'); assert.ok(g, 'an older drop is unchanged'); } else { misses++; if (g === 'benison') ben++; else assert.equal(g, null); } }
  assert.ok(Math.abs(ben / misses - WARD_GLYPH.drop) < .006, `${ben}/${misses}`); assert.equal(s.glyphCodex.glyphs.benison, true, 'found: it can be inscribed');
  assert.equal(glyphDrop(s, 'boss', 1, true) === 'benison', false, "a guardian's certain drop stays an old glyph");
});

test("Benison's roll is hashed, seeded and counted in the save; any blow past its floor rolls, ticks never do", () => {
  let hit = 0; for (let n = 0; n < 20000; n++) hit += +benisonRoll('SEED', n, .3); assert.ok(Math.abs(hit / 20000 - .3) < .015, `${hit}`);
  assert.equal(benisonRoll('SEED', 5, 0), false); assert.equal(benisonRoll('SEED', 7, .2), benisonRoll('SEED', 7, .2));
  const { s, g, p } = game('ROLL', (s) => { s.equipment.armor.glyphs = ['benison', 'benison', 'benison']; }), max = s.maxHp;
  p.hp = max - Math.floor(max * WARD_GLYPH.floor * .5); wardBlow(g, max, 1000); assert.equal(s.wards.n, 0, 'a tick below the floor does not roll');
  const L = WARD_GLYPH.levels[2], blow = Math.ceil(max * WARD_GLYPH.floor * 1.5); assert.ok(blow < max * WARDS.blow, 'lighter than a heavy blow, and still rolled');
  let cut = 0; for (let i = 0; i < 400; i++) { const n = s.wards.n, lands = benisonRoll(s.seed, n, L.chance); p.hp = max - blow; const kept = wardBlow(g, max, 2000 + i);
    assert.equal(s.wards.n, n + 1); if (lands) { cut++; assert.ok(Math.abs(kept - blow * L.cut) < 1e-9); } else assert.equal(kept, 0); }
  assert.ok(cut > 110 && cut < 170, `${cut} of 400`);
});

test('the Cloudward takes up to its cap off one heavy blow, then gathers again after its recharge', () => {
  const { s, g, p } = game('CLOUD', (s) => latticeOpen(s, ['field:cloudward'])), max = s.maxHp, C = WARDS.cloudward; assert.ok(cloudwardOn(s));
  p.hp = max - Math.round(max * .1); assert.equal(Math.round(wardBlow(g, max, 1000)), Math.round(max * .1), 'a smaller blow: all of it'); assert.equal(p.hp, max);
  p.hp = max - Math.round(max * .9); wardBlow(g, max, 2000); assert.equal(p.hp, max - Math.round(max * .9), 'still gathering');
  p.hp = max - Math.round(max * .9); wardBlow(g, max, 1000 + C.recharge); assert.ok(Math.abs(p.hp - (max - Math.round(max * .9) + max * C.cap)) < 1e-6, 'back: its cap');
  p.hp = max - Math.round(max * .02); wardBlow(g, max, 1e6); assert.ok(p.hp < max, 'a light blow passes it by, and does not break it'); assert.ok(p.cloudwardReadyAt <= 1e6);
  const off = game('CLOUD-OFF'); assert.equal(cloudwardOn(off.s), false); off.p.hp = off.s.maxHp / 2; assert.equal(wardBlow(off.g, off.s.maxHp, 1000), 0, 'nothing without it');
});

test('Unbowed: mid-attack, a felling blow leaves her standing, once a rest; idle, it does nothing', () => {
  const { s, g, p } = game('UNBOWED', (s) => latticeOpen(s, ['field:unbowed'])), max = s.maxHp, U = WARDS.unbowed; assert.ok(unbowedOn(s));
  p.attackUntil = 0; p.meleeUntil = 0; p.castUntil = 0; assert.equal(attacking(g, 5000), false);
  p.hp = -50; wardBlow(g, max, 5000); assert.ok(p.hp <= 0, 'not attacking: she falls');
  p.hp = max; p.attackUntil = 10100; assert.ok(attacking(g, 10000)); p.hp = -max; wardBlow(g, max, 10000); assert.equal(p.hp, U.keep, 'she keeps her feet');
  assert.ok(p.invulnerableUntil >= 10000 + U.guardMs); assert.equal(p.unbowedReadyAt, 10000 + U.rest);
  p.hp = -5; p.attackUntil = 20100; wardBlow(g, U.keep, 20000); assert.ok(p.hp <= 0, 'resting: the next felling blow lands');
  p.hp = -5; p.attackUntil = 10000 + U.rest + 100; wardBlow(g, U.keep, 10000 + U.rest); assert.equal(p.hp, U.keep, 'rested: it holds again');
  const off = game('UNB-OFF'); off.p.attackUntil = 1e9; assert.equal(unbowedTake(off.g, 1000), false);
});

test('Unbowed: a knock-down mid-attack does not knock her flat, and the same frame\'s felling blow is the same charge', () => {
  const { s, g, p } = game('UNB-STUN', (s) => latticeOpen(s, ['field:unbowed'])); g.paused = false; s.session.paused = false;
  p.attackUntil = 5100; g.packWorld(1 / 30, 5000).stun(1.5); assert.ok(!(p.stunnedUntil > 5000), 'stays on her feet'); assert.equal(p.unbowedAt, 5000);
  p.hp = -10; wardBlow(g, s.maxHp, 5000); assert.equal(p.hp, WARDS.unbowed.keep, 'one blow, one charge');
  p.attackUntil = 0; g.packWorld(1 / 30, 9000).stun(1.5); assert.ok(p.stunnedUntil > 9000, 'idle: knocked flat as before');
  const plain = game('UNB-NONE'); plain.p.attackUntil = 1e9; plain.g.packWorld(1 / 30, 5000).stun(1); assert.ok(plain.p.stunnedUntil > 5000, 'without it: unchanged');
});

test('the Lattice offers both as General passives, earned by felling world beasts (never free); a journey that held one keeps it', () => {
  for (const k of [WARDS.cloudward.key, WARDS.unbowed.key]) { const id = k.slice(6); assert.equal(FIELD_PASSIVES[id].general, true); assert.ok(GENERAL_FIELD_KEYS.includes(k)); assert.ok(FIELD_PASSIVES[id].text.length > 40); }
  const s: any = freshSave(); s.seed = 'L'; latticeOpen(s, []); s.lattice.extra = { passive: 0, echo: 0 };
  for (const k of [WARDS.cloudward.key, WARDS.unbowed.key]) { const r = toggleLatticePassive(s, k); assert.equal(r.ok, false, k); assert.equal(r.message, WARD_WHY[k]); assert.equal(ownership(s)[k], 'locked', k); }
  s.worldBeasts = { ...(s.worldBeasts || {}), skyWhale: { ...(s.worldBeasts?.skyWhale || {}), slain: 1 } }; assert.ok(wardOwned(s, WARDS.cloudward.key)); assert.equal(wardOwned(s, WARDS.unbowed.key), false);
  assert.ok(toggleLatticePassive(s, WARDS.cloudward.key).ok); assert.equal(toggleLatticePassive(s, WARDS.unbowed.key).ok, false);
  s.worldBeasts.belfry = { ...(s.worldBeasts.belfry || {}), slain: 2 }; assert.ok(toggleLatticePassive(s, WARDS.unbowed.key).ok); assert.ok(cloudwardOn(s) && unbowedOn(s));
  assert.equal(ownership(s)[WARDS.unbowed.key], 'owned'); for (const [k, ids] of [[WARDS.cloudward.key, WARDS.cloudward.from], [WARDS.unbowed.key, WARDS.unbowed.from]] as any) for (const id of ids) { const q: any = freshSave(); q.worldBeasts = { [id]: { slain: 1 } }; assert.ok(wardOwned(q, k), `${k} from ${id}`); }
  // release 1493's free picks: a journey that had one set keeps it for good (save.wards.held), even after clearing it
  const old: any = freshSave(); old.seed = 'OLD'; latticeOpen(old, [WARDS.unbowed.key]); delete old.wards; const m = migrateSave(old); assert.deepEqual(m.wards.held, [WARDS.unbowed.key]); assert.ok(unbowedOn(m));
  assert.ok(toggleLatticePassive(m, WARDS.unbowed.key).ok, 'cleared'); assert.ok(toggleLatticePassive(m, WARDS.unbowed.key).ok, 'and set again'); assert.equal(toggleLatticePassive(m, WARDS.cloudward.key).ok, false, 'only what it held');
  const shut: any = freshSave(); shut.lattice = { passives: [WARDS.unbowed.key] }; assert.equal(unbowedOn(shut), false, 'nothing while the Lattice is shut');
});

test('saves: save.wards is additive at schema 14, normalised by freshSave and migrateSave; the clocks resume as time left', () => {
  const f: any = freshSave(); assert.deepEqual({ v: f.wards.v, n: f.wards.n }, { v: WARDS.version, n: 0 });
  const old: any = freshSave(); delete old.wards; assert.equal(migrateSave(old).wards.n, 0);
  const kept: any = freshSave(); kept.wards = { n: 41.7, later: 'kept' }; const m = migrateSave(kept); assert.equal(m.wards.n, 41); assert.equal(m.wards.later, 'kept'); assert.equal(m.version, 14);
  assert.equal(ensureWards({ wards: { n: -3 } } as any).n, 0);
  for (const k of ['cloudwardReadyAt', 'unbowedReadyAt']) { assert.ok(PLAYER_CLOCKS.includes(k), k); assert.ok(RESUME_PLAYER_CLOCKS.includes(k), k); }
  const { g, p } = game('RESUME', (s) => latticeOpen(s, ['field:cloudward', 'field:unbowed'])); p.cloudwardReadyAt = 9000; p.unbowedReadyAt = 31000;
  const r = g.resumeRuntime(1000); assert.equal(r.clocks.cloudwardReadyAt, 8000); assert.equal(r.clocks.unbowedReadyAt, 30000);
  const b = game('RESUME'); b.g.restoreRuntime(r, 500); assert.equal(b.p.cloudwardReadyAt, 8500); assert.equal(b.p.unbowedReadyAt, 30500);
});

// A real duel at ring 800: a par endgame build with Tim's health (about 4,800) stands and swings at the Wandering Belfry (a full build's
// share of health) and drinks a Max Potion below 60%. Without wards its toll kills her in seconds; with all three she lasts several
// times as long, and still falls: the wards raise her defence, they do not make her immortal.
function belfryDuel(seed: string, wards: boolean) {
  const s: any = freshSave(); s.seed = seed; s.level = 100; s.perception.aperture = 39652; s.stats = { Might: 1, Finesse: 1, Focus: 271, Vigor: 316, Resolve: 316 };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power: 109, basePower: 109, upgradeRank: 0, affixes: [] };
  s.equipment.armor = { ...s.equipment.armor, power: 100, tier: 'relic', glyphs: wards ? ['benison', 'benison', 'benison'] : [null, null, null] }; if (wards) latticeOpen(s, ['field:cloudward', 'field:unbowed']);
  s.maxHp = s.hp = characterStats(s).maxHp; s.consumables = { ...(s.consumables || {}), maxPotion: 9999 }; s.potionChoice = 'maxPotion';
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = 800; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) Object.assign(t, { blocked: false, environment: false, structure: null, elev: 0, kind: 'yardGrass', pit: false, water: false, hazard: false });
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 11; p.y = 16; p.hp = s.maxHp;
  const c: any = createCombatant(BELFRY_KIND, 18, 12, true, []); c.id = `world-beast:${BELFRY_ID}:0`; tuneWorldBeast(c, s, BELFRY_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let died = false, now = 1000, t = 0, next = 0; const rd = g.resolveDeath.bind(g); g.resolveDeath = (...a: any[]) => { died = true; return rd(...a); };
  for (; t < 90 && !died && !c.dead; t += 1 / 30) { now += 1000 / 30; const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; s.lastAim = { x: dx / d, y: dy / d };
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); const drink = p.hp < s.maxHp * .6 && now >= next; if (drink) next = now + 600;
    g.update(1 / 30, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack' || (drink && k === 'potion'), held: () => false, reset() {} }, now);
    p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, died, hp: s.maxHp };
}
test('a duel at ring 800: the wards keep a par endgame build standing several times as long against the Belfry, and she still falls', { timeout: 120000 }, () => {
  let ta = 0, tb = 0; const N = 6;
  for (let i = 0; i < N; i++) { const a = belfryDuel(`WARD-DUEL-${i}`, false), b = belfryDuel(`WARD-DUEL-${i}`, true); ta += a.t / N; tb += b.t / N;
    assert.ok(a.hp > 4300 && a.hp < 5300, `Tim's case: ${a.hp}`); assert.ok(a.died && b.died, `seed ${i}: both fall, no immortality (${b.t.toFixed(1)} s)`); }
  console.log(`  without wards ${ta.toFixed(1)} s, with them ${tb.toFixed(1)} s (mean of ${N})`); assert.ok(tb >= ta * 2.5, `${tb.toFixed(1)} s against ${ta.toFixed(1)} s`);
});
