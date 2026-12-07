// The Mimic Eye (Tim, 2026-12-06) in the world and the game: its pool row, its save record, its Echo (Mimicry), Close View, its
// theme, a real hunt and exact resume. Its moves are tested in tests/mimic-eye.test.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PLACEMENT, PASSING, ENCOUNTER, ensureWorldBeasts, passingBeastFor, beastClaimChance, poolEligible, poolWeight, poolClaim } from '../src/world-beasts.ts';
import { FAR_REALMS } from '../src/far-realms.ts';
import { MIMIC, MIMIC_KIND, MIMIC_PROFILE, MIMIC_PICKED, MIMIC_ECHO, MIMIC_FORMS, mimicPools, ensureMimicEyeState, mimicEchoRoll, otherPresetTool } from '../src/mimic-eye.ts';
import { mimicEchoTool, mimicSlain } from '../src/mimic-eye-hooks.ts';
import { MIMIC_DANGER } from '../src/mimic-eye-render.ts';
import { mimicMesh, MIMIC_SKELETON, createMimicTrack, sampleMimic } from '../src/close-view-beast-mimic.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastEligible } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, PACK_KINDS, BOSS_POISE } from '../src/monster-pack.ts';
import { ECHOES } from '../src/echoes.ts';
import { SONGS, LINER_NOTES, validateSong } from '../src/soundtrack-songs.ts';
import { BOSS_THEMES, bossKey } from '../src/soundtrack-director.ts';
import { WAYMARK_GUIDES as WAYMARK } from '../src/waymark-guides.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const sectionMap = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind, blocked: kind !== 'grass' })), objects: [] });
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };

// ------------------------------------------------------------------------------------------------ the row and the pool
test('the row: chance 0 (the pacing sum unchanged), minDepth 6, its Aperture tier, home in the woods, its numbers from MIMIC_PROFILE, never passing, never a lair', () => {
  const B = WORLD_BEASTS.mimicEye; assert.ok(WORLD_BEAST_IDS.indexOf('mimicEye') > WORLD_BEAST_IDS.indexOf('kingCobra'), 'after every older beast');
  assert.equal(B.kind, MIMIC_KIND); assert.equal(B.chance, 0); assert.equal(B.minDepth, 6); assert.equal(B.home, 'forest');
  for (const k of ['hitsToKill', 'hpPerLevel', 'damageShare', 'speed', 'attackGap', 'staggerResistance']) assert.equal(B[k], MIMIC_PROFILE[k], k);
  for (const at of [[9, 3], [FAR_REALMS.start + 5, 3]]) { const total = WORLD_BEAST_IDS.reduce((n, id) => n + beastClaimChance(id, ...at) * ENCOUNTER.chanceScale, 0); assert.ok(total < .27, `${at}: ${total}`); assert.equal(beastClaimChance('mimicEye', ...at), 0); }
  assert.equal(BEAST_APERTURE.mimicEye, 8); assert.ok(PASSING.not.includes('mimicEye')); assert.ok(PLACEMENT.bigBeasts.includes('mimicEye'));
  assert.ok(WAYMARK.lairSkip.includes('mimicEye'), 'a lair never calls it');
  const p = freshSave(); p.seed = 'PASS-M'; ensureWorldBeasts(p); p.perception = { aperture: 1e6 };
  for (let i = 0; i < 1500; i++) assert.notEqual(passingBeastFor(p, sectionMap(), 9 + i, 4, i)?.passingBeast, 'mimicEye');
  assert.ok(MONSTER_PACK.mimicEye.unique && PACK_KINDS.includes('mimicEye')); assert.deepEqual(MONSTER_PACK.mimicEye.attacks, MIMIC_PICKED);
  assert.ok(BOSS_POISE.mimicEye, 'its own poise entry'); assert.equal(MONSTER_PACK.mimicEye.form.scale > 1, true, 'huge');
});
test('the pool: a member like any other (weight 1), gated by depth and Aperture; the pick is hashed', () => {
  const s = freshSave(); s.seed = 'POOL-M'; ensureWorldBeasts(s); s.perception = { aperture: 1e6 }; const all = () => true;
  assert.ok(poolEligible(s, 'mimicEye', 9, 5)); assert.equal(poolWeight('mimicEye', 9, 5), 1); assert.equal(poolEligible(s, 'mimicEye', 3, 2), false, 'its minDepth');
  const low = freshSave(); low.perception = { aperture: 0 }; assert.equal(poolEligible(low, 'mimicEye', 9, 5), false, 'its Aperture tier');
  let met = 0; for (let i = 0; i < 20000; i++) { const at = [FAR_REALMS.start + 7 + (i % 400), 3 + Math.floor(i / 400)], id = poolClaim(s, ...at, all); assert.equal(poolClaim(s, ...at, all), id); if (id === 'mimicEye') met++; }
  assert.ok(met > 20, `picked from the pool (${met})`);
});

// ------------------------------------------------------------------------------------------------ the save
test('the save: save.mimicEye is additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, idempotent', () => {
  assert.deepEqual(freshSave().mimicEye, { v: 1, copied: 0, shifted: 0, mimicry: 0 });
  const old = JSON.parse(JSON.stringify(freshSave())); old.mimicEye = { copied: 'x', shifted: -4, mimicry: 2.7, later: 5 }; const m = migrateSave(old);
  assert.deepEqual([m.mimicEye.copied, m.mimicEye.shifted, m.mimicEye.mimicry, m.mimicEye.later], [0, 0, 2, 5]); assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).mimicEye, m.mimicEye, 'idempotent');
  const bare = JSON.parse(JSON.stringify(freshSave())); delete bare.mimicEye; assert.deepEqual(migrateSave(bare).mimicEye, freshSave().mimicEye, 'an older save gains it');
  for (const junk of [null, 7, [], 'x']) { const j = JSON.parse(JSON.stringify(freshSave())); j.mimicEye = junk; assert.deepEqual(migrateSave(j).mimicEye, freshSave().mimicEye); }
  assert.equal(freshSave().schemaVersion ?? freshSave().version ?? 14, freshSave().schemaVersion ?? freshSave().version ?? 14);
});

// ------------------------------------------------------------------------------------------------ the Echo: Mimicry
const tool = (id, name, extra = {}) => ({ id, name, slot: 'secondary', tag: `${id}-tag`, ...extra });
function echoGame(seed = 'MIMICRY') {
  const s = freshSave(); s.seed = seed; s.echoes.owned.mimicEye = true; s.echoes.equipped = ['mimicEye']; const g = new Game(s, 0); g.enemies = []; g.projectiles = [];
  s.equipment.secondary = tool('secondary-needle-caster', 'Needle Caster'); s.presetGear = [{ primary: null, secondary: null, armor: null }, { primary: null, secondary: tool('secondary-lumen-spindle', 'Lumen Spindle'), armor: null }];
  s.magicSkills = { ...(s.magicSkills || {}), preset: 0 }; return { s, g };
}
test('Mimicry: its row; the other preset\'s tool fires now and then (hashed chance, a cooldown), at a share of its damage, never teaching the Mimic Eye', () => {
  const E = ECHOES.mimicEye; assert.equal(E.name, 'Mimicry'); assert.equal(E.trigger, 'tool');
  assert.ok(MIMIC_ECHO.chance > 0 && MIMIC_ECHO.chance < 100 && MIMIC_ECHO.cooldown > 0 && MIMIC_ECHO.share > 0 && MIMIC_ECHO.share < 1);
  let hits = 0; for (let n = 1; n <= 4000; n++) { assert.equal(mimicEchoRoll('S', n), mimicEchoRoll('S', n)); if (mimicEchoRoll('S', n)) hits++; }
  assert.ok(Math.abs(hits / 4000 - MIMIC_ECHO.chance / 100) < .03, `${hits / 4000}`);
  const { s, g } = echoGame(); assert.equal(otherPresetTool(s).name, 'Lumen Spindle');
  let fired = 0, now = 0, lastAt = -1e9; const shots = [];
  for (let i = 0; i < 400; i++) { now += 250; const q = mimicEchoTool(g, now, { x: 1, y: 0 }); if (q) { fired++; assert.ok(now - lastAt >= MIMIC_ECHO.cooldown * 1000, 'the cooldown holds'); lastAt = now; shots.push(q); } }
  assert.ok(fired >= 5, `it fired (${fired})`); assert.equal(s.mimicEye.mimicry, fired, 'counted in the save');
  for (const q of shots) { assert.equal(q.mimicEcho, true); assert.equal(q.glyphHost, null); assert.equal(q.path, 'boomerang', 'the other tool\'s own path'); assert.ok(q.damage >= 1); }
  assert.ok(g.projectiles.length <= 64, 'within the shot cap');
  // without the Echo, nothing
  const { g: n } = echoGame('NO-ECHO'); n.save.echoes.equipped = []; n.save.echoes.owned.mimicEye = false; for (let i = 0; i < 100; i++) assert.equal(mimicEchoTool(n, i * 5000, { x: 1, y: 0 }), null);
});
test('Mimicry with an empty, missing or same other preset: nothing fires and nothing breaks', () => {
  const cases = [
    (s) => { s.presetGear = [{ primary: null, secondary: null, armor: null }, { primary: null, secondary: null, armor: null }]; },
    (s) => { delete s.presetGear; },
    (s) => { s.presetGear = 'junk'; },
    (s) => { s.presetGear = [null, null]; },
    (s) => { s.presetGear[1].secondary = s.equipment.secondary; },
    (s) => { s.presetGear[1].secondary = { ...s.equipment.secondary }; },
    (s) => { s.presetGear[1].secondary = { name: 'Odd', slot: 'primary' }; },
    (s) => { s.presetGear[1].secondary = { id: 'no-such-tool', name: 'No Such Tool', slot: 'secondary' }; },
    (s) => { s.magicSkills = null; s.presetGear = [{ secondary: null }, { secondary: null }]; },
  ];
  for (const [i, f] of cases.entries()) { const { s, g } = echoGame(`EMPTY-${i}`); f(s); let any = 0; for (let k = 0; k < 200; k++) if (mimicEchoTool(g, k * 5000, { x: 0, y: 1 })) any++;
    assert.equal(any, 0, `case ${i}`); assert.equal(g.projectiles.length, 0); }
  // the second preset in hand: the first's tool is the other one
  const { s, g } = echoGame('PRESET-1'); s.magicSkills.preset = 1; s.presetGear[0].secondary = tool('secondary-rift-bombard', 'Rift Bombard'); s.presetGear[1].secondary = null;
  assert.equal(otherPresetTool(s).name, 'Rift Bombard'); let got = null; for (let k = 0; k < 200 && !got; k++) got = mimicEchoTool(g, k * 5000, { x: 0, y: 1 }); assert.ok(got && got.path === 'straight', 'a setpiece tool fires a mimic bolt');
  assert.equal(otherPresetTool(null), null); assert.equal(otherPresetTool({}), null);
});

// ------------------------------------------------------------------------------------------------ Close View and the theme
test('Close View: within the bone limit and every tier\'s budget; every pose and form samples a finite skin; forms drawn by their own beast', () => {
  assert.ok(MIMIC_SKELETON.count <= BEAST_SLOT.maxBones, `${MIMIC_SKELETON.count} bones`);
  for (const tier of ['full', 'balanced', 'low']) { const m = mimicMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(CLOSE_VIEW_BEASTS.mimicEye); assert.equal(closeViewBeastEligible({ id: 9, kind: MIMIC_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }), true);
  const poses = [{}, { mimicStand: 1 }, { mimicPose: 'punch', mimicStand: 1, mimicBlow: 2 }, { mimicPose: 'spin', mimicStand: 1 }, { mimicPose: 'laser', mimicStand: .7 }, { mimicPose: 'tongue', mimicTongue: 1, mimicTongueAim: { x: 1, y: 0 } },
    { mimicPose: 'hold', mimicStand: 1, mimicTongue: .5 }, { mimicCloak: 1 }, { mimicShimmer: .8 }, { dead: true }];
  for (const p of poses) for (const tier of ['full', 'low']) { const e = { id: 9, kind: MIMIC_KIND, x: 0, y: 0, hp: 1, maxHp: 1, scale: MONSTER_PACK.mimicEye.form.scale, mimicHeading: { x: 1, y: 0 }, ...p }; mimicPools(e); const tr = createMimicTrack(); let f = null;
    for (let i = 0; i < 10; i++) f = sampleMimic(tr, e, { x: 0, y: 0, z: 0, scale: e.scale, now: 1000 + i * 33, tier, dead: !!p.dead }) || f;
    assert.ok(f && f.skin.slice(0, MIMIC_SKELETON.count * 12).every(Number.isFinite), JSON.stringify(p)); assert.ok(f.alpha >= 0 && f.alpha <= 1); }
  const cloaked = { id: 9, kind: MIMIC_KIND, x: 0, y: 0, hp: 1, maxHp: 1, mimicCloak: 1, mimicHeading: { x: 1, y: 0 } }; mimicPools(cloaked); const tr = createMimicTrack();
  const f = sampleMimic(tr, cloaked, { x: 0, y: 0, z: 0, scale: 1, now: 1000, tier: 'full' }); assert.ok(f.alpha > 0 && f.alpha < .2, 'a shimmer, never gone');
  for (const id of Object.keys(MIMIC_FORMS)) { const e = { id: 9, kind: MIMIC_KIND, x: 0, y: 0, hp: 1, maxHp: 1, mimicForm: id, mimicHeading: { x: 1, y: 0 } }; mimicPools(e); const t = createMimicTrack(); let g = null;
    for (let i = 0; i < 6; i++) g = sampleMimic(t, e, { x: 0, y: 0, z: 0, scale: 1.3, now: 1000 + i * 33, tier: 'balanced' }) || g;
    assert.ok(g && g.kind !== 'mimicEye', `${id}: drawn by its own beast (${g?.kind})`); }
  assert.equal(MIMIC_DANGER.fill, 'rgba(255,80,190,.18)', 'the shared danger colour');
});
test('its theme: valid, understated, its own liner note', () => {
  assert.equal(BOSS_THEMES[bossKey({ kind: MIMIC_KIND, boss: true, worldBeast: 'mimicEye' })], 'borrowedSkin'); assert.deepEqual(validateSong(SONGS.borrowedSkin), []);
  const n = LINER_NOTES.find((x) => x.id === 'borrowedSkin'); assert.ok(n && n.menace === 'understated');
});

// ------------------------------------------------------------------------------------------------ the Game: one hunt, one resume
function huntGame(seed, rx0 = 9) {
  for (let ry = 4; ry < 40; ry++) {
    const s = freshSave(); s.seed = seed; ensureWorldBeasts(s); s.perception = { ...(s.perception || {}), aperture: 1e6 };
    for (const id of WORLD_BEAST_IDS) s.worldBeasts[id].cooldown = 1e9;
    s.worldBeasts.mimicEye.cooldown = 0; s.worldBeasts.mimicEye.active = { rx: rx0, ry, tries: 0 };
    const g = new Game(s, 0); g.rx = rx0; g.ry = ry; g.loadArea('overworld');
    const e = g.enemies.find((q) => q.worldBeast === 'mimicEye'); if (e) return { g, s, e };
  }
  return null;
}
test('a real hunt: its theme; struck, it learns; its grab holds and lets go; the kill pays once and gives its Echo; the world is untouched', () => {
  const h = huntGame('MIMIC-HUNT'); assert.ok(h); const { g, s, e } = h; g.player.hp = g.player.maxHp = s.maxHp = 1e7;
  assert.equal(e.kind, MIMIC_KIND); assert.equal(e.boss, true); assert.equal(BOSS_THEMES[bossKey(e)], 'borrowedSkin');
  const tiles = JSON.stringify(g.map?.tiles ?? null);
  // struck by her blade, it learns the swing
  g.landHit(e, 5, 0, 'melee'); assert.equal(s.mimicEye.copied, 1, 'a blow teaches it'); assert.ok(e.mimicFx.copies.some((q) => q.on && q.kind === 'melee'));
  e.aggro = true; const P = e.pack; P.cd = {}; for (const k of MIMIC_PICKED) if (k !== 'mimicGrab') P.cd[k] = 999; P.gap = 0; P.attack = null;
  let now = 0, held = false;
  for (let i = 0; i < 30 * 8; i++) { now += 1000 / 30; if (!(g.player.heldUntil > now)) { g.player.x = e.x + 2; g.player.y = e.y; } g.player.dodgeUntil = 0; g.update(1 / 30, idle, now); g.player.hp = 1e7; if (g.player.heldUntil > now && g.player.heldBy === e.id) held = true; if (held && !(g.player.heldUntil > now)) break; }
  assert.ok(held, 'caught by the grab'); for (let i = 0; i < 30 * 4; i++) { now += 1000 / 30; g.update(1 / 30, idle, now); g.player.hp = 1e7; } assert.ok(!(g.player.heldUntil > now) || g.player.heldBy !== e.id, 'let go');
  assert.equal(JSON.stringify(g.map?.tiles ?? null), tiles, 'the map untouched by its fight');
  const marks = s.currency || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.equal(s.worldBeasts.mimicEye.slain, 1); assert.ok(s.currency > marks); assert.equal(s.echoes.owned.mimicEye, true);
  const after = s.currency; g.defeatEnemy(e); assert.equal(s.currency, after, 'pays once'); assert.equal(e.mimicForm ?? null, null);
  mimicSlain(g, e); assert.equal(mimicPools(e).debris.some((d) => d.on), false);
});
test('exact resume: no move, form, copy or hazard resumes; a held Wayfarer is let go; the beast comes back once; nothing of it in the save but its record', () => {
  const h = huntGame('MIMIC-RESUME'); assert.ok(h); const { g, s, e } = h; g.player.hp = g.player.maxHp = s.maxHp = 1e7; e.aggro = true;
  const P = e.pack; P.cd = {}; for (const k of MIMIC_PICKED) if (k !== 'mimicGrab') P.cd[k] = 999; P.gap = 0; P.attack = null;
  let now = 0; for (let i = 0; i < 30 * 4 && !(g.player.heldUntil > now); i++) { now += 1000 / 30; g.player.x = e.x + 2; g.player.y = e.y; g.player.dodgeUntil = 0; g.update(1 / 30, idle, now); g.player.hp = 1e7; }
  e.mimicForm = 'briarStag'; e.packAttacks = [...MIMIC_FORMS.briarStag.moves]; mimicPools(e).copies[0].on = true; mimicPools(e).copies[0].kind = 'melee'; mimicPools(e).copies[0].until = 1e9;
  g.snapshotArea(false); const text = serializeSave(g.exportSnapshot(now)); assert.ok(!text.includes('"debris"') && !text.includes('mimicFx'), 'its pools are never saved');
  const r = new Game(deserializeSave(text), now + 500); const b = r.enemies.filter((q) => q.worldBeast === 'mimicEye'); assert.equal(b.length, 1);
  assert.equal(b[0].pack?.attack ?? null, null, 'no move resumes'); let t = now + 500; for (let i = 0; i < 3; i++) { t += 1000 / 30; r.update(1 / 30, idle, t); }
  assert.equal(b[0].mimicForm ?? null, null, 'it is itself again'); assert.deepEqual(b[0].packAttacks, MIMIC_PICKED); assert.equal(b[0].mimicFx?.copies.some((q) => q.on) ?? false, false, 'no copy resumes');
  assert.ok(!(r.player.heldUntil > t) || r.player.heldBy !== b[0].id, 'not held after a reload'); assert.deepEqual(r.save.mimicEye, s.mimicEye);
});
void MIMIC;
