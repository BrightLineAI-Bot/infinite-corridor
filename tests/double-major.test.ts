// Double Major (Tim, 2026-12-12: "Right now you can only have one skill active at a time. If you have Double Major as a passive,
// you can have two skills active at the same time."). A Transit Lattice passive (field:double-major, lattice-fields.ts
// DOUBLE_MAJOR), found in a reliquary. The save keeps two slots: magicSkills.active (the newer, the only one without it) and
// magicSkills.active2 (the older). Integration tests on a full Game (the real activation, update and save paths).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { DOUBLE_MAJOR, FIELD_PASSIVES, FIELD_KEYS, fieldForm } from '../src/lattice-fields.ts';
import { activeSkill, liveSkill, makeRoomForSkill, settleDoubleMajor, doubleMajorHeld, maxActiveSkills, extraReduction, strikeAmplifier, onConstellationKill, sanctuaryOn, toggleLatticePassive } from '../src/constellation.ts';
import { APERTURE_SKILLS } from '../src/items.ts';
import { buffLeft } from '../src/spell-slots.ts';
import { RELIQUARY, reliquaryOrder, WORLD_WITHHELD } from '../src/world-routes.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { lookupRules, rowFacts, findRows, pairVerdict } from '../src/hunter-rules.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const DT = .02, DM = DOUBLE_MAJOR.field;
const SKILLS = ['ember-form', 'quickening', 'veil-guard', 'force-channel'];
function arena({ passives = [DM] as string[], nodes = {} as any, alt = null as any } = {}) {
  const s: any = freshSave(); s.seed = 'DOUBLE-MAJOR'; s.level = 15;
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives;
  for (const id of SKILLS) s.magicSkills.learned[id] = 1;
  Object.assign(s.constellation.mods, nodes); if (alt) s.constellation.alt = alt;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; g.enemies = []; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 });
  return { s, g, clock: { t: 1000 } };
}
function frame(g: any, clock: any) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; }
const idle = (g: any, clock: any, seconds: number) => { for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock); };
const use = (g: any, id: string) => g.activateApertureSkillEffect(id);
const ids = (s: any) => [s.magicSkills.active?.id ?? null, s.magicSkills.active2?.id ?? null];
const wipe = (s: any) => { for (const k of Object.keys(s.magicSkills.cooldowns)) s.magicSkills.cooldowns[k] = 0; };

test('the table, the text, the Lattice key, the progression row and the Reliquary pool', () => {
  assert.ok(Object.isFrozen(DOUBLE_MAJOR)); assert.equal(DOUBLE_MAJOR.maxActive, 2); assert.equal(DOUBLE_MAJOR.name, 'Double Major');
  assert.match(DOUBLE_MAJOR.text, /^Two skills can be active at once\. /); assert.match(DOUBLE_MAJOR.text, /third ends the older/);
  assert.equal(FIELD_PASSIVES['double-major'].rules, DOUBLE_MAJOR); assert.ok(FIELD_KEYS.includes(DM)); assert.equal(fieldForm(DM).name, 'Double Major');
  assert.ok(RELIQUARY.pool.includes(DM)); assert.ok(WORLD_WITHHELD.includes(DM)); assert.ok(reliquaryOrder('ANY-SEED').includes(DM));
  // the others keep their seeded order (each id's place is its own hash)
  const before = RELIQUARY.pool.filter((k: string) => k !== DM), order = reliquaryOrder('SEED-ORDER').filter((k: string) => k !== DM);
  assert.deepEqual([...order].sort(), [...before].sort()); assert.equal(order.length, before.length);
  const row: any = PROGRESSION_ROWS.find((q: any) => q.id === DM); assert.ok(row); assert.equal(row.name, 'Double Major'); assert.equal(row.group, 'lattice');
  assert.match(JSON.stringify(row), /A reliquary, from the seeded pool/);
});

test('without Double Major: one skill at a time, a new one replaces it, exactly as before', () => {
  const { s, g, clock } = arena({ passives: [] }); assert.equal(doubleMajorHeld(s), false); assert.equal(maxActiveSkills(s), 1);
  assert.equal(use(g, 'ember-form'), true); assert.deepEqual(ids(s), ['ember-form', null]);
  assert.deepEqual(s.magicSkills.active, { id: 'ember-form', rank: 1, remaining: s.magicSkills.active.duration, duration: s.magicSkills.active.duration }, 'the record as it always was');
  assert.equal(use(g, 'force-channel'), true); assert.deepEqual(ids(s), ['force-channel', null], 'Force Channel replaces Ember Form');
  assert.equal(activeSkill(s, 'ember-form'), null); assert.ok(activeSkill(s, 'force-channel'));
  assert.ok(s.magicSkills.cooldowns['ember-form'] > 0 && s.magicSkills.cooldowns['force-channel'] > 0, 'each keeps its own cooldown');
  assert.equal(buffLeft(s, 'skill:ember-form'), 0); assert.ok(buffLeft(s, 'skill:force-channel') > 0);
  assert.doesNotMatch(g.message, /gives way/);
  idle(g, clock, 7); assert.deepEqual(ids(s), [null, null], 'it ends on its own timer');
  // the slot helpers alone: nothing moves without the passive
  const t: any = freshSave(); t.magicSkills.active = { id: 'quickening', rank: 1, remaining: 3 }; assert.equal(makeRoomForSkill(t, 'veil-guard'), null); assert.equal(t.magicSkills.active2, null);
  assert.equal(settleDoubleMajor(t), null); assert.equal(t.magicSkills.active.id, 'quickening');
});

test('with Double Major: two skills hold at once, the HUD drains both buttons, and their bonuses add', () => {
  const { s, g } = arena(); assert.equal(maxActiveSkills(s), DOUBLE_MAJOR.maxActive);
  const base = characterStats(s);
  assert.equal(use(g, 'quickening'), true); const one = characterStats(s);
  assert.equal(use(g, 'ember-form'), true); assert.deepEqual(ids(s), ['ember-form', 'quickening'], 'the newer first, the older second');
  assert.ok(activeSkill(s, 'quickening') && activeSkill(s, 'ember-form')); assert.equal(liveSkill(s, 0).id, 'ember-form'); assert.equal(liveSkill(s, 1).id, 'quickening');
  assert.ok(buffLeft(s, 'skill:quickening') > 0 && buffLeft(s, 'skill:ember-form') > 0, 'both buttons shown as active');
  const two = characterStats(s);
  assert.ok(one.moveSpeed > base.moveSpeed && Math.abs(two.moveSpeed - one.moveSpeed) < 1e-9, 'Quickening\'s speed holds from the older slot');
  assert.ok(two.attackReach > one.attackReach, 'Ember Form\'s reach adds on top');
  assert.match(g.message, /^Ember Form answers for /); assert.doesNotMatch(g.message, /gives way/);
});

test('a third skill: the older of the two gives way (as one skill replaced another), with a message; recasting either keeps the other', () => {
  const { s, g } = arena();
  use(g, 'ember-form'); use(g, 'force-channel'); assert.deepEqual(ids(s), ['force-channel', 'ember-form']);
  use(g, 'veil-guard'); assert.deepEqual(ids(s), ['veil-guard', 'force-channel'], 'Ember Form (the oldest) gives way');
  assert.equal(activeSkill(s, 'ember-form'), null); assert.match(g.message, /Ember Form gives way/);
  wipe(s); use(g, 'force-channel'); assert.deepEqual(ids(s), ['force-channel', 'veil-guard'], 'recasting the older refreshes it and keeps the other');
  assert.doesNotMatch(g.message, /gives way/);
  const left = s.magicSkills.active2.remaining; wipe(s); use(g, 'force-channel'); assert.deepEqual(ids(s), ['force-channel', 'veil-guard'], 'recasting the newer keeps the other');
  assert.equal(s.magicSkills.active2.remaining, left);
  s.magicSkills.cooldowns['veil-guard'] = 3; assert.equal(use(g, 'veil-guard'), false, 'a skill still on its cooldown is refused as ever'); assert.match(g.message, /recovers in/);
});

test('independent timers and cooldowns: each ends on its own clock; the older takes the one slot when the newer ends first', () => {
  const { s, g, clock } = arena();
  use(g, 'force-channel'); use(g, 'ember-form'); // Ember Form (newer, 5 s), Force Channel (older, 6 s)
  const em = s.magicSkills.active.duration, fc = s.magicSkills.active2.duration; assert.ok(em < fc);
  const cdE = s.magicSkills.cooldowns['ember-form'], cdF = s.magicSkills.cooldowns['force-channel']; assert.equal(cdE, g.skillCooldown('ember-form')); assert.equal(cdF, g.skillCooldown('force-channel'));
  idle(g, clock, 1); assert.ok(Math.abs(s.magicSkills.active.remaining - (em - 1)) < 1e-6 && Math.abs(s.magicSkills.active2.remaining - (fc - 1)) < 1e-6, 'both run down together');
  assert.ok(Math.abs(s.magicSkills.cooldowns['ember-form'] - (cdE - 1)) < 1e-6 && Math.abs(s.magicSkills.cooldowns['force-channel'] - (cdF - 1)) < 1e-6);
  idle(g, clock, em - 1 + .05); assert.deepEqual(ids(s), ['force-channel', null], 'Ember Form ends; Force Channel runs on, alone');
  { const r = s.magicSkills.active.remaining; assert.ok(r > fc - em - .1 && r < fc - em, `Force Channel's own time left (${r})`); }
  idle(g, clock, fc - em); assert.deepEqual(ids(s), [null, null]);
  // the older ending first leaves the newer where it is
  wipe(s); use(g, 'ember-form'); use(g, 'force-channel'); idle(g, clock, APERTURE_SKILLS['ember-form'].duration + .05); assert.deepEqual(ids(s), ['force-channel', null]);
  // each use costs its own cast (a Tesseract's health cost runs per cast, through castCost)
  let harms = 0; g.tesseractHarm = () => { harms++; }; wipe(s); g.castCost(g.activateApertureSkill('ember-form')); g.castCost(g.activateApertureSkill('veil-guard')); assert.equal(harms, 2);
});

test('constellation passives keyed to a skill hold when it is either of the two (Wellspring, Resonant Force, Bulwark Channel, Sanctuary)', () => {
  // Wellspring (Overflow's secondary): while Force Channel holds, the other skills recover 25% faster. Force Channel the older.
  const { s, g, clock } = arena({ nodes: { overflow: true, 'resonant-force': true, sanctuary: true }, alt: { overflow: true } });
  s.perception.aperture = 1e6; s.constellation.caps.force = 'amplifier'; s.constellation.caps2 = { force: 'resonant-force' };
  use(g, 'force-channel'); use(g, 'ember-form'); assert.deepEqual(ids(s), ['ember-form', 'force-channel']);
  const cd = s.magicSkills.cooldowns['ember-form']; idle(g, clock, 1); const fell = cd - s.magicSkills.cooldowns['ember-form'];
  assert.ok(Math.abs(fell - 1.25) < 1e-6, `Wellspring speeds Ember Form's recovery with Force Channel in the older slot (${fell})`);
  assert.equal(strikeAmplifier(s), 1.5, 'Amplifier holds with Force Channel in the older slot');
  const before = s.magicSkills.active2.remaining; onConstellationKill(g); assert.ok(Math.abs(s.magicSkills.active2.remaining - (before + 1)) < 1e-9, 'Resonant Force lengthens Force Channel itself, in its own slot');
  wipe(s); use(g, 'veil-guard'); assert.deepEqual(ids(s), ['veil-guard', 'ember-form']); assert.equal(sanctuaryOn(s), true);
  use(g, 'quickening'); assert.deepEqual(ids(s), ['quickening', 'veil-guard']); assert.equal(sanctuaryOn(s), true, 'Sanctuary with Veil Guard the older');
  // Bulwark Channel (Amplifier's secondary) adds its guard with Force Channel in either slot
  const t: any = freshSave(); t.constellation.caps.force = 'amplifier'; t.constellation.alt = { amplifier: true }; t.perception.aperture = 1e6;
  t.magicSkills.active = { id: 'quickening', rank: 1, remaining: 3 }; assert.equal(extraReduction(t), 0);
  t.magicSkills.active2 = { id: 'force-channel', rank: 1, remaining: 3 }; assert.ok(extraReduction(t) > 0);
});

test('setting Double Major aside while two hold ends the newer one cleanly; the older stays', () => {
  const { s, g, clock } = arena({ nodes: { 'cinder-heart': true } }); s.constellation.caps.form = 'cinder-heart';
  use(g, 'quickening'); use(g, 'ember-form'); assert.deepEqual(ids(s), ['ember-form', 'quickening']);
  const ended: string[] = []; const own = g.skillEnded.bind(g); g.skillEnded = (id: string, ...rest: any[]) => { ended.push(id); return own(id, ...rest); };
  const q = s.magicSkills.active2.remaining;
  assert.equal(toggleLatticePassive(s, DM).ok, true); assert.equal(doubleMajorHeld(s), false);
  frame(g, clock); assert.deepEqual(ids(s), ['quickening', null], 'Ember Form (the newer) ends'); assert.deepEqual(ended, ['ember-form'], 'through the same ending as its timer');
  assert.ok(Math.abs(s.magicSkills.active.remaining - (q - DT)) < 1e-6, 'Quickening keeps its own time');
  // one at a time again
  wipe(s); use(g, 'veil-guard'); assert.deepEqual(ids(s), ['veil-guard', null]);
});

test('save, exact resume and migration: both slots kept; old saves load unchanged with active2 null', () => {
  const { s, g, clock } = arena();
  use(g, 'veil-guard'); use(g, 'quickening'); idle(g, clock, .5);
  const snap = g.exportSnapshot(clock.t), r: any = new Game(deserializeSave(serializeSave(snap)), clock.t + 10), rs = r.save;
  assert.deepEqual(ids(rs), ['quickening', 'veil-guard']);
  assert.ok(Math.abs(rs.magicSkills.active.remaining - s.magicSkills.active.remaining) < 1e-9 && Math.abs(rs.magicSkills.active2.remaining - s.magicSkills.active2.remaining) < 1e-9);
  assert.deepEqual(rs.magicSkills.cooldowns, s.magicSkills.cooldowns);
  // fresh
  const f: any = freshSave(); assert.equal(f.magicSkills.active2, null); assert.equal(f.version, 14);
  // an old save (no active2): everything as it was, active2 null, unknown fields kept
  const old: any = JSON.parse(JSON.stringify(freshSave())); delete old.magicSkills.active2; old.magicSkills.active = { id: 'ember-form', rank: 2, remaining: '3', duration: 5, kindled: true }; old.magicSkills.futureField = 7; old.futureTop = 'kept';
  const m: any = migrateSave(old); assert.equal(m.magicSkills.active2, null); assert.deepEqual(m.magicSkills.active, { id: 'ember-form', rank: 2, remaining: 3, duration: 5, kindled: true });
  assert.equal(m.magicSkills.futureField, 7); assert.equal(m.futureTop, 'kept'); assert.equal(m.version, 14);
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).magicSkills, m.magicSkills, 'idempotent');
  // a second slot alone is the one; a junk second slot is dropped
  const lone: any = JSON.parse(JSON.stringify(freshSave())); lone.magicSkills.active2 = { id: 'quickening', rank: 1, remaining: 2 }; const ml: any = migrateSave(lone);
  assert.deepEqual(ids(ml), ['quickening', null]);
  const junk: any = JSON.parse(JSON.stringify(freshSave())); junk.magicSkills.active2 = 'x'; assert.equal(migrateSave(junk).magicSkills.active2, null);
  // a resumed journey whose Lattice no longer holds Double Major settles to one on its first frame
  rs.lattice.passives = []; frame(r, { t: clock.t + 20 }); assert.deepEqual(ids(rs), ['veil-guard', null]);
});

test('the spider: lookup_rules knows Double Major from its table', () => {
  const row: any = PROGRESSION_ROWS.find((q: any) => q.id === DM); assert.equal(findRows('Double Major')[0].row.id, DM);
  const F: any = rowFacts(row); assert.equal(F.maxActive, DOUBLE_MAJOR.maxActive); assert.equal(F.withoutIt, 1); assert.match(F.third, /older of the two/); assert.match(F.setAside, /newer one ends/);
  assert.match(F.whilePassives, /either of the two/);
  const well = PROGRESSION_ROWS.find((q: any) => q.id === 'overflow:alt'), fc = PROGRESSION_ROWS.find((q: any) => q.id === 'skill:force-channel');
  if (well) assert.equal(pairVerdict(row, well).verdict, 'yes'); assert.ok(fc); assert.equal(pairVerdict(fc, row).verdict, 'yes', 'either order');
  const s: any = freshSave(); s.seed = 'SPIDER'; s.progression = { ...(s.progression || {}), kept: [...(s.progression?.kept || []), DM] }; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [DM];
  const out: any = lookupRules(s, { name: 'Double Major' }); const text = JSON.stringify(out); assert.ok(text.includes('Double Major'));
  if (out.matches[0].known) { assert.equal(out.matches[0].facts?.maxActive, 2); assert.match(out.matches[0].text, /Two skills can be active at once/); }
});

test('60 s of every skill cast each frame with cooldowns wiped: at most two hold, no NaN, nothing grows', () => {
  for (const passives of [[DM], []]) {
    const { s, g, clock } = arena({ passives }); const cap = passives.length ? 2 : 1;
    const fx0 = g.effects.length, sh0 = g.projectiles.length; let most = 0;
    for (let i = 0; i < Math.round(60 / DT); i++) {
      wipe(s); g.activateApertureSkill(SKILLS[i % SKILLS.length]); frame(g, clock);
      const n = (liveSkill(s, 0) ? 1 : 0) + (liveSkill(s, 1) ? 1 : 0); most = Math.max(most, n); assert.ok(n <= cap);
      for (const a of [s.magicSkills.active, s.magicSkills.active2]) if (a) assert.ok(Number.isFinite(a.remaining) && a.remaining >= 0 && a.remaining <= 60);
      if (s.magicSkills.active2) assert.ok(s.magicSkills.active && s.magicSkills.active.id !== s.magicSkills.active2.id, 'the older slot only beside a different newer one');
    }
    assert.equal(most, cap);
    for (const v of Object.values(characterStats(s))) if (typeof v === 'number') assert.ok(Number.isFinite(v));
    assert.ok(Number.isFinite(g.player.hp) && Number.isFinite(g.player.x));
    assert.ok(g.effects.length < fx0 + 200 && g.projectiles.length < sh0 + 50, `bounded (${g.effects.length}, ${g.projectiles.length})`);
  }
});
