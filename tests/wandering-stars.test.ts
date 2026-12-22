// Wandering Stars (Tim, 2026-12-22): the Aether Orrery's Transit Lattice passive. With it set and the Orrery in the tool slot the
// circling orbs stay out round her, weave and dart, and strike every foe in a ring about her whatever she fights with; firing the
// Orrery swells them. tool-forms.ts ORRERY_STARS holds every number.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ORRERY, ORRERY_STARS, starsOn, starsScale, savedStars, restoreStars, placeStars } from '../src/tool-forms.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS, fieldForm, fieldOn } from '../src/lattice-fields.ts';
import { toggleLatticePassive, latticePassiveGroups } from '../src/constellation.ts';
import { latticeSlots } from '../src/transit-lattice.ts';
import { ROW_BY_ID } from '../src/progression.ts';
import { WORLD_WITHHELD } from '../src/world-routes.ts';

const Z = ORRERY_STARS, KEY = 'field:wandering-stars', DT = 1 / 60;
function arena({ stars = true, glyphs = [] as string[], foes = [[11.6, 10]] as number[][], open = true } = {}) {
  const s: any = freshSave(); s.seed = 'WANDERING-STARS'; s.perception.aperture = open ? 1e9 : 0; s.farArray.listeners = open ? 1 : 0; s.stats = { ...s.stats, Focus: 40 }; s.level = 15;
  s.materials.cinderIron = 1e6; s.lattice = { ...(s.lattice || {}), passives: stars ? [KEY] : [] };
  s.equipment.secondary = { ...ORRERY.item, tier: 'relic', extraSockets: 1, glyphs };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; g.paused = false; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 1e9, maxHp: 1e9 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe${i}`, hp: 1e9, maxHp: 1e9, damage: 0, cooldown: 1e9, attackCooldown: 1e9, speed: 0 }));
  g.projectiles = []; g.effects = [];
  const clock = { t: 1000 };
  const run = (secs: number, inp: any = idle) => { const at = g.enemies.map((e: any) => [e.x, e.y]); for (let i = 0, n = Math.round(secs * 60); i < n; i++) { g.update(DT, typeof inp === 'function' ? inp(i) : inp, clock.t); clock.t += DT * 1000; g.enemies.forEach((e: any, k: number) => { if (at[k]) { e.x = at[k][0]; e.y = at[k][1]; } }); } };
  return { s, g, clock, run };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const tapper = () => { let i = 0; return (_: number) => { const press = i++ % 30 === 0; let used = false; return { state: { x: 0, y: 0 }, consume: (q: string) => q === 'tool' && press && !used && (used = true), held: () => false }; }; };
const lost = (e: any) => e.maxHp - e.hp;
const dist = (p: any, g: any) => Math.hypot(p.x - (g.player.x + .5), p.y - (g.player.y + .45));

test('Wandering Stars is a tool passive in the Lattice: unlocked with it, slotted like the others, shown under Tools', () => {
  assert.ok(TOOL_FORM_KEYS.includes(KEY)); assert.equal(Z.field, KEY); assert.equal(TOOL_FORMS[Z.id].name, Z.name);
  assert.ok(latticePassiveGroups().find((q: any) => q.id === 'tools').keys.includes(KEY), 'listed with the tool forms');
  const row = ROW_BY_ID[KEY]; assert.ok(row, 'a progression row'); assert.equal(row.v1.route, 'F', 'drawn in once the Lattice opens'); assert.ok(!WORLD_WITHHELD.includes(KEY), 'not withheld by a milestone or reliquary');
  const shut = arena({ stars: false, open: false }).s; assert.equal(toggleLatticePassive(shut, KEY).ok, false, 'the Lattice is shut');
  const { s } = arena({ stars: false }); const r = toggleLatticePassive(s, KEY); assert.ok(r.ok, r.message); assert.ok(s.lattice.passives.includes(KEY)); assert.ok(fieldOn(s, Z.id));
  s.lattice.passives = s.lattice.passives.filter((k: string) => k !== KEY); const fill = ['field:sanctum', 'field:charged-air', 'field:spellblade', 'field:tempo', 'field:wellspring'].slice(0, latticeSlots(s, 'passive'));
  s.lattice.passives.push(...fill); assert.equal(toggleLatticePassive(s, KEY).ok, false, 'every slot set: it takes a slot like any passive');
  s.lattice.passives.pop(); assert.ok(toggleLatticePassive(s, KEY).ok); assert.ok(toggleLatticePassive(s, KEY).ok, 'set aside again'); assert.ok(!s.lattice.passives.includes(KEY));
});

test('the orbs gather at once, never drift off, follow her to a new floor, and go with the Orrery', () => {
  const { g, run } = arena({ foes: [] }); run(.1); assert.ok(starsOn(g)); assert.equal(g.orrery.halo.n, 1, 'one orb with no Echo, no press needed');
  run(ORRERY.halo.idle + 12); assert.ok(g.orrery.halo, 'still out long after the Orrery idle');
  g.area = 'overworld'; run(.1); assert.ok(g.orrery.halo); assert.equal(g.orrery.halo.where, g.orreryWhere(), 'gathered again where she is');
  const two = arena({ foes: [], glyphs: ['echo', 'echo'] }); two.run(.1); assert.equal(two.g.orrery.halo.n, 3, 'the Orrery\'s own count');
  const plain = arena({ stars: false, foes: [] }); plain.run(1); assert.ok(!plain.g.orrery?.halo, 'without the passive: nothing until a press');
  plain.g.fireSecondary(plain.clock.t, { x: 1, y: 0 }); plain.run(.1); assert.ok(plain.g.orrery.halo); plain.run(ORRERY.halo.idle + .5); assert.equal(plain.g.orrery.halo, null, 'and the old idle still holds');
  g.save.equipment.secondary = null; run(.1); assert.ok(!g.orrery?.halo, 'nothing with any other tool'); assert.equal(starsOn(g), false);
});

test('the band strikes foes in a ring round her (not on her, not far off), on a per-foe clock, while she uses no tool at all', () => {
  const { g, run } = arena({ foes: [[11.6, 10], [10.2, 10], [14.5, 10]] }); const [ring, on, far] = g.enemies;
  run(1); // before the first dart (dart.every)
  const per = g.orreryPower() * Z.strike.share; assert.ok(lost(ring) > 0, 'in the ring');
  assert.equal(lost(on), 0, 'right on her: untouched by the band'); assert.equal(lost(far), 0, 'beyond the ring');
  const hits = Math.round(lost(ring) / per); assert.ok(Math.abs(hits - Math.ceil(1 / Z.strike.perFoe[0])) <= 1, `about ${1 / Z.strike.perFoe[0]} a second (${hits})`);
  const count = (glyphs: string[]) => { const k = arena({ foes: [[11.6, 10]], glyphs }); let n = 0; const strike = k.g.orreryStrike.bind(k.g); k.g.orreryStrike = (...a: any[]) => { n++; return strike(...a); }; k.run(3); return n; };
  const one = count([]), three = count(['echo', 'echo']); assert.ok(three > one, `more orbs, a quicker clock: ${three} strikes vs ${one}`); assert.ok(one <= Math.ceil(3 / Z.strike.perFoe[0]) + 2 && three <= Math.ceil(3 / Z.strike.perFoe[2]) + 2, 'bounded by the clock (and the darts)');
});

test('an orb darts at the nearest foe and swings back, striking it once; taps swell the orbs, and Swell fades', () => {
  const { g, run, clock } = arena({ foes: [[13, 10]] }); const e = g.enemies[0]; // 3 tiles: beyond the band, inside the dart's range
  assert.ok(3 - g.bodyRadius(e) > Z.strike.outer && 3 <= Z.dart.range, 'the layout');
  run(Z.dart.every + .05); const D = g.orrery.stars.dart; assert.ok(D.foe === e, 'darting'); const out = g.orrery.halo.pts[0], start = dist(out, g);
  run(Z.dart.time / 2); assert.ok(dist(g.orrery.halo.pts[0], g) > start + .3, 'out toward the foe'); assert.ok(lost(e) > 0, 'struck at the turn');
  const once = lost(e); run(Z.dart.time / 2 + .05); assert.equal(D.foe, null); assert.equal(lost(e), once, 'once'); assert.ok(dist(g.orrery.halo.pts[0], g) < Z.ring.mid + Z.ring.weave + .01, 'back in the ring');
  const st = g.orrery.stars; assert.equal(st.swell, 0); const tap = tapper(); run(6, tap); assert.equal(st.swell, Z.swell.max, 'capped');
  assert.ok(Math.abs(starsScale(st) - (1 + Z.swell.perStack * Z.swell.max)) < 1e-9);
  run(Z.swell.quiet + Z.swell.fade * 2 + .05); assert.equal(st.swell, Z.swell.max - 2, 'fading a Swell at a time'); void clock;
});

test('its numbers come from data: a band strike is the table\'s share of the Orrery\'s power, Swell included; the text reads the table', () => {
  const { g, run } = arena({ foes: [[11.6, 10], [20, 20]] }); run(.15); const [e, ref] = g.enemies, one = lost(e);
  const before = ref.hp; g.orreryStrike(ref, g.orreryPower() * Z.strike.share); const want = before - ref.hp; // the same strike by hand
  assert.ok(want > 0 && Math.abs(one - want) <= 1, `${one} vs ${want}`);
  const b = arena({ foes: [[11.6, 10]] }); restoreStars(b.g, { v: Z.record, swell: 3, quiet: 0 }); b.run(.15);
  assert.ok(Math.abs(lost(b.g.enemies[0]) - want * (1 + 3 * Z.swell.perStack)) <= 2, 'Swell multiplies it');
  const text = fieldForm(KEY)!.text; for (const n of [Z.strike.inner, Z.strike.outer, Z.strike.perFoe[0], Z.dart.every, Z.dart.range, Z.swell.max]) assert.ok(text.includes(String(n)), `${n} in the text`);
  assert.ok(text.includes(`${Math.round(Z.strike.share * 100)}%`) && text.includes(`${Math.round(Z.dart.share * 100)}%`));
  assert.ok(Object.isFrozen(Z) && Object.isFrozen(Z.strike), 'a frozen table');
});

test('bounded: every press wiped of its cooldown for 60 s in a crowd, no NaN, no passive projectile, at most halo.max orbs', () => {
  const foes = Array.from({ length: 12 }, (_, i) => [10 + Math.cos(i) * (1 + (i % 3)), 10 + Math.sin(i) * (1 + (i % 3))]);
  const { g, run } = arena({ foes, glyphs: ['echo', 'echo', 'echo'] }); let most = 0, total = 0;
  const spam = (i: number) => { g.toolReadyAt = 0; g.orreryLockUntil = 0; let used = false; const press = i % 2 === 0; return { state: { x: 0, y: 0 }, consume: (q: string) => q === 'tool' && press && !used && (used = true), held: (q: string) => q === 'tool' && i % 200 > 120 }; };
  for (let k = 0; k < 60; k++) { run(1, spam); most = Math.max(most, g.projectiles.length); total += g.enemies.length; g.enemies.forEach((e: any) => { if (e.dead) { e.dead = false; e.hp = 1e9; } }); }
  assert.ok(g.orrery.halo.n <= ORRERY.halo.max); assert.ok(g.orrery.halo.pts.length === 3); assert.ok(most <= 32, `projectiles ${most}`);
  assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp) && Number.isFinite(e.starCd ?? 0) && (e.starCd ?? 0) <= Math.max(...Z.strike.perFoe)));
  assert.ok(g.orrery.halo.pts.every((p: any) => Number.isFinite(p.x) && Number.isFinite(p.y))); assert.ok(g.orrery.stars.swell <= Z.swell.max); void total;
  const quiet = arena({ foes }); quiet.run(5); assert.equal(quiet.g.projectiles.length, 0, 'the band and the darts fire no projectile');
});

test('reduced motion: a plain ring at the middle of the band; the same damage', () => {
  const a = arena({ foes: [] }), b = arena({ foes: [] }); b.g.presentation = { ...(b.g.presentation || {}), reduceMotion: true };
  a.run(.5); b.run(.5); const r = b.g.orrery.halo.pts.slice(0, b.g.orrery.halo.n).map((p: any) => Math.hypot(p.x - (b.g.player.x + .5), (p.y - (b.g.player.y + .45)) / .8));
  assert.ok(r.every((q: number) => Math.abs(q - Z.ring.mid) < 1e-6), `${r}`);
  const h = { n: 1, angle: 0, pts: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }] }, st = { clock: 0, dart: { i: -1, foe: null, t: 0 } }; const radii = [];
  for (let t = 0; t < 4; t += .25) { st.clock = t; placeStars(a.g, h, st, false); radii.push(dist(h.pts[0], a.g)); } assert.ok(Math.max(...radii) - Math.min(...radii) > Z.ring.weave, 'with motion they weave in and out');
  const c = arena(), d = arena(); d.g.presentation = { ...(d.g.presentation || {}), reduceMotion: true }; c.run(3); d.run(3); assert.equal(lost(c.g.enemies[0]), lost(d.g.enemies[0]), 'damage does not depend on motion');
});

test('pause and exact resume: Swell and its clock come back; the orbs gather again; a newer record is kept as it is', () => {
  const { g, run, clock } = arena({ foes: [] }); run(3, tapper()); const st = g.orrery.stars; assert.ok(st.swell >= 3);
  g.setPaused(true, clock.t); const before = st.swell; g.update(DT * 120, idle, clock.t + 2000); assert.equal(g.orrery.stars.swell, before, 'paused: nothing fades'); g.setPaused(false, clock.t + 2000);
  const copy: any = g.exportSnapshot(clock.t), rec = copy.session.playerRuntime.orreryStars; assert.equal(rec.v, Z.record); assert.equal(rec.swell, before);
  const back: any = new Game(migrateSave(structuredClone(copy)), clock.t); assert.equal(back.orrery?.stars?.swell, before, 'Swell resumed');
  assert.deepEqual(back.exportSnapshot(clock.t).session.playerRuntime.orreryStars, rec, 'a second round trip is identical');
  const future: any = structuredClone(copy); future.session.playerRuntime.orreryStars = { v: 9, odd: true }; const f: any = new Game(migrateSave(future), clock.t);
  assert.deepEqual(f.exportSnapshot(clock.t).session.playerRuntime.orreryStars, { v: 9, odd: true });
  const w = arena({ foes: [] }); w.run(.05); restoreStars(w.g, { v: 1, swell: 1e9, quiet: -4 }); assert.equal(w.g.orrery.stars.swell, Z.swell.max); assert.equal(w.g.orrery.stars.quiet, 0);
  restoreStars(w.g, { v: 1, swell: NaN }); assert.equal(w.g.orrery.stars.swell, 0); assert.equal(savedStars(w.g), null, 'nothing to save at no Swell');
});

test('the Arcanum shows it as the other tool passives: name, text naming the Orrery, and the Lattice cards read TOOL_FORM_KEYS', () => {
  const f = fieldForm(KEY)!; assert.equal(f.name, 'Wandering Stars'); assert.ok(f.field); assert.match(f.text, /Aether Orrery/); assert.match(f.text, /Nothing with any other tool/);
  const arcanum = readFileSync(new URL('../src/menu-arcanum.ts', import.meta.url), 'utf8'); assert.ok(arcanum.includes('...TOOL_FORM_KEYS'), 'the Lattice lists every tool form');
  assert.match(ROW_BY_ID[KEY].hint, /Wandering Stars/);
});
