// Night Hawk (Tim, 2026-12-12; src/night-hawk.ts): the Fourfold Daggers' blackbird passive. Every cut sends a blackbird; the
// daggers' charge runs a ladder where every band spends the charge (small: the Wind Vortex shield and its store; medium: the
// Blackbird Volley; full: the Tornado Flock, round Blade Stream when it is held, following her when the shield is up).
// Integration tests on a full Game (the real update, swing, charge and damage paths) on a flat 32 x 32 floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { normalizeSockets, socketGlyph } from '../src/glyphs.ts';
import { WEAPON_ARTS } from '../src/weapon-arts.ts';
import { NIGHT_HAWK, hawkBands, hawkBand, volleyShare, nightHawkRelease, nightHawkHurt, nightHawkOn, liveNightHawk, savedNightHawk, storeCap, stormRadius, drawNightHawk, drawBird, diveTarget } from '../src/night-hawk.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS, fieldForm } from '../src/lattice-fields.ts';
import { RELIQUARY, reliquaryOrder, WORLD_WITHHELD } from '../src/world-routes.ts';
import { PROGRESSION_ROWS, ROW_BY_ID } from '../src/progression.ts';
import { lookupRules, rowFacts, findRows, pairVerdict } from '../src/hunter-rules.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';

const H = NIGHT_HAWK, B = H.bands, S = H.shield, V = H.volley, T = H.tornado, G = WEAPON_ARTS.hold.grace, DT = .02;
const WEAPONS: any = {
  daggers: () => ({ id: 'primary-fourfold-daggers', name: 'Fourfold Daggers', slot: 'primary', power: 10, property: 'paired', tier: 'rare', affixes: [] }),
  blade: () => ({ id: 'primary-sb-test', name: 'Salvage Blade', slot: 'primary', power: 10, property: 'steady', tier: 'rare', affixes: [] }),
};
function arena({ foes = [[1, 0]] as any[], passives = ['field:night-hawk'], weapon = 'daggers', echo = 0 } = {}) {
  const s: any = freshSave(); s.seed = 'NIGHT-HAWK'; s.level = 15; s.equipment.primary = WEAPONS[weapon]();
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives;
  if (echo) { s.equipment.primary = normalizeSockets(s.equipment.primary); s.glyphs.echo = echo; for (let i = 0; i < echo; i++) assert.equal(socketGlyph(s, 'melee', i, 'echo').ok, true); }
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy, extra]: any, i: number) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }, extra || {}));
  return { s, g, clock: { t: 1000 } };
}
function frame(g: any, clock: any, held = false) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += DT * 1000; }
const idle = (g: any, clock: any, seconds: number) => { for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock, false); };
const press = (g: any, clock: any) => g.primaryAttack(clock.t, { x: 1, y: 0 });
function arm(g: any, clock: any) { const at = { x: g.player.x, y: g.player.y }; for (let i = 0; i < WEAPON_ARTS.arm.presses; i++) { press(g, clock); idle(g, clock, .8); } Object.assign(g.player, at); assert.equal(g.weaponArts.armed, true, 'armed'); }
function hold(g: any, clock: any, seconds: number) { press(g, clock); for (let i = 0; i < Math.round((G + seconds) / DT); i++) frame(g, clock, true); frame(g, clock, false); }
function spyBlows(g: any) { const log: any[] = []; const own = g.hawkBlow.bind(g); g.hawkBlow = (e: any, amount: number, ...rest: any[]) => { log.push({ id: e.id, amount, t: g.lastUpdateNow }); return own(e, amount, ...rest); }; return log; }
const hurt = (g: any, id: string) => 1e6 - g.enemies.find((e: any) => e.id === id).hp;
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

test('the table: one data table, Tim\'s numbers, the Lattice text, the build lists', () => {
  assert.ok(Object.isFrozen(H) && Object.isFrozen(H.dive) && Object.isFrozen(S) && Object.isFrozen(T.shielded) && Object.isFrozen(H.view));
  assert.ok(B.small < B.full && B.full < B.max); assert.equal(S.seconds, 6); assert.equal(S.reduction, .3); assert.equal(V.width, 3); assert.ok(H.birds.pool <= 24);
  assert.ok(H.dive.cap + V.count + T.birds <= H.birds.pool, 'a dive swarm, a volley and a flock fit the one pool');
  assert.equal(T.shielded.linger, 5); assert.ok(T.shielded.damage > 1);
  for (const k of ['beak', 'feet', 'accent']) assert.match(H.view[k], /^#[89a-f][0-9a-f][0-4][0-9a-f][0-4][0-9a-f]$/i, `${k} is a red`);
  assert.match(H.view.eye, /^#[0-6][0-9a-f][89a-f][0-9a-f][c-f][0-9a-f]$/i, 'the eye is a blue');
  const text = TOOL_FORMS['night-hawk'].text; assert.match(text, /^With the Fourfold Daggers: /); assert.match(text, /Nothing with any other weapon\./); assert.match(text, /Blade Stream/); assert.match(text, /Wind Vortex/);
  assert.ok(TOOL_FORM_KEYS.includes('field:night-hawk')); assert.equal(fieldForm('field:night-hawk').name, 'Night Hawk');
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  assert.ok(build.includes("'night-hawk'")); assert.ok(sw.includes('./src/night-hawk.js?v=')); assert.ok(pg.includes('../src/night-hawk.js?v='));
});

test('obtained: a reliquary\'s, appended to the seeded pool; the others keep their order for every seed', () => {
  assert.equal(RELIQUARY.pool[RELIQUARY.pool.length - 2], 'field:night-hawk'); assert.equal(RELIQUARY.pool[RELIQUARY.pool.length - 1], 'field:earth-mother', 'Earth Mother joined after it (2026-12-12)'); assert.ok(WORLD_WITHHELD.includes('field:night-hawk'));
  const row = ROW_BY_ID['field:night-hawk']; assert.equal(row.v1.route, 'R'); assert.equal(row.group, 'arts'); assert.equal(row.name, 'Night Hawk');
  for (const seed of ['A', 'B', 'POOL-A', 'SEED-7', 'x1']) {
    const before = RELIQUARY.pool.filter((id: string) => id !== 'field:night-hawk' && id !== 'field:earth-mother'), was = [...before].sort((a, b) => hashSeed(`${seed}:${RELIQUARY.stream}:${a}`) - hashSeed(`${seed}:${RELIQUARY.stream}:${b}`) || (a < b ? -1 : 1));
    assert.deepEqual(reliquaryOrder(seed).filter((id: string) => id !== 'field:night-hawk' && id !== 'field:earth-mother'), was); }
});

// Each swing step's contact: the blades it cuts with (the daggers' quick cuts one, the cross both hands).
function spySteps(g: any) { const steps: number[] = []; const own = g.primaryStrike.bind(g); g.primaryStrike = (now: number, aim: any, call: any) => { if (call?.swing?.contact) steps.push(call.swing.blades); return own(now, aim, call); }; return steps; }
test('a bird per cut: each quick cut sends one, the cross (both hands) two; each at its foe, once, for its share, then away', () => {
  const { g, clock } = arena({ foes: [[1, 0]] }); const log = spyBlows(g), steps = spySteps(g);
  press(g, clock); idle(g, clock, .18); assert.equal(g.nightHawk.stats.dives, 1, 'one cut: one bird');
  const bird = g.nightHawk.birds.find((b: any) => b.on && b.kind === 1); assert.equal(bird.foe?.id, 'foe-0', 'it dives on what the cut strikes');
  idle(g, clock, .8); assert.equal(g.nightHawk.stats.diveHits, 1); assert.equal(log.length, 1); assert.equal(liveNightHawk(g).dives, 0, 'gone once wheeled away'); assert.ok(log[0].id === 'foe-0' && log[0].amount > 0);
  // a held combo: right cut, left cut, the cross (two blades), and on
  for (let i = 0; i < Math.round(2.4 / DT); i++) { press(g, clock); frame(g, clock, true); } idle(g, clock, 1);
  assert.ok(steps.includes(2), 'the cross came round'); assert.equal(g.nightHawk.stats.dives, steps.reduce((a, b) => a + b, 0), 'a bird a blade a step'); assert.equal(g.nightHawk.stats.diveHits, g.nightHawk.stats.dives);
  const amounts = log.map((q) => q.amount); assert.ok(amounts.every((a) => a > 0 && a < amounts[0] * 3), 'a modest share each');
  // targeting with nothing struck: the lock in reach first, else the nearest foe ahead; one behind is never chosen
  const t = arena({ foes: [[3, 0], [-2, 0], [2, 2.5]] }); t.g.reachLock = () => t.g.enemies[2];
  assert.equal(diveTarget(t.g, [], 1, 0)?.id, 'foe-2', 'the lock');
  t.g.reachLock = () => null; assert.equal(diveTarget(t.g, [], 1, 0)?.id, 'foe-0', 'the nearest ahead (auto-target)');
  assert.equal(diveTarget(t.g, [], -1, 0)?.id, 'foe-1');
  const lone = arena({ foes: [[-2, 0]] }); press(lone.g, lone.clock); idle(lone.g, lone.clock, .18); assert.equal(lone.g.nightHawk.stats.dives, 1, 'a cut at the air still sends its bird'); idle(lone.g, lone.clock, .8); assert.equal(lone.g.nightHawk.stats.diveHits, 0, 'nothing ahead: it strikes nothing');
});

test('Echo copies of a swing send their own birds (each copy\'s two cuts), at the copy\'s share; the cap holds', () => {
  const { g, clock } = arena({ foes: [[1, 0]], echo: 2 }); const log = spyBlows(g);
  press(g, clock); idle(g, clock, 1.5); const st = g.nightHawk.stats;
  assert.ok(st.dives >= 5, `her cut and two Echo copies of two cuts each (${st.dives})`); assert.equal(st.diveHits, st.dives);
  const big = Math.max(...log.map((q) => q.amount)); assert.ok(log.some((q) => q.amount < big - 1e-9), 'a copy\'s bird is lighter');
  const f = arena({ foes: [[1, 0]], echo: 2 }); for (let i = 0; i < 40; i++) { press(f.g, f.clock); idle(f.g, f.clock, .06); assert.ok(liveNightHawk(f.g).dives <= H.dive.cap); }
});

test('the ladder\'s bands; every band spends the stored charge', () => {
  assert.equal(hawkBand(.1), 'small'); assert.equal(hawkBand(B.small + .01), 'medium'); assert.equal(hawkBand(B.full + .01), 'full');
  assert.ok(volleyShare(B.small) < volleyShare(B.full - .01)); assert.ok(near(volleyShare(B.small), V.min)); const b = { ...hawkBands(.5) }; assert.ok(b.small < B.small && b.full < B.full && b.max > b.full);
  for (const [secs, check] of [[.2, (g: any) => g.nightHawk.shield.left > 0], [1.2, (g: any) => g.nightHawk.stats.volleys === 1], [2.2, (g: any) => g.nightHawk.stats.storms === 1]] as any[]) {
    const { g, clock } = arena({ foes: [[6, 6]] }); arm(g, clock); hold(g, clock, secs);
    assert.ok(check(g), `band at ${secs} s`); assert.equal(g.weaponArts.armed, false, 'the charge is spent'); assert.equal(g.weaponArts.presses, 0);
    hold(g, clock, secs); assert.equal(g.weaponArts.armed, false, 'unarmed: a hold releases nothing'); }
  // held to the cap it releases itself
  const c = arena({ foes: [[6, 6]] }); arm(c.g, c.clock); press(c.g, c.clock); for (let i = 0; i < Math.round((G + B.max + .2) / DT); i++) frame(c.g, c.clock, true);
  assert.equal(c.g.nightHawk.stats.storms, 1); assert.equal(c.g.weaponArts.armed, false);
});

test('the Wind Vortex: 30% less damage, the store (prevented + half of what lands, capped), the channel (capped), 6 s', () => {
  const { s, g, clock } = arena({ foes: [[1, 0]] }); arm(g, clock); hold(g, clock, .2); const K = g.nightHawk;
  assert.ok(K.shield.left > S.seconds - .3 && K.shield.left <= S.seconds); assert.equal(K.shield.store, 0);
  assert.equal(nightHawkHurt(g, 100, 60), 100 - 40 * (1 - S.reduction), 'the reduction'); assert.ok(near(K.shield.store, 40 * S.reduction + 40 * (1 - S.reduction) * S.through), 'prevented + through x share');
  for (let i = 0; i < 50; i++) nightHawkHurt(g, 1e5, 0); assert.ok(near(K.shield.store, storeCap(s)), 'capped at storeCap x max health');
  // the real damage path: a foe's blow in a frame is cut and stored
  const r = arena({ foes: [[.8, 0, { damage: 30, cooldown: .2, meleePatterns: undefined }]] }); arm(r.g, r.clock); hold(r.g, r.clock, .2); r.g.nightHawk.shield.store = 0;
  const hpStart = r.g.player.hp; let took = 0; for (let i = 0; i < 100 && !(r.g.nightHawk.shield.store > 0); i++) { const before = r.g.player.hp; r.g.player.invulnerableUntil = 0; r.g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, r.clock.t); r.clock.t += DT * 1000; took += Math.max(0, before - r.g.player.hp); }
  assert.ok(r.g.nightHawk.shield.store > 0 && took > 0, `a blow reached the store (${took} taken from ${hpStart})`); assert.ok(r.g.nightHawk.stats.absorbed > 0);
  // the channel: each of her own cuts that strikes channels store x share, never past cap x the cut; Echo copies never
  K.shield.store = 100; const log = spyBlows(g); press(g, clock); idle(g, clock, .2);
  const ch = log.filter((q) => q.amount > 1); assert.ok(K.stats.channels >= 1); assert.ok(near(ch[0].amount, Math.min(100 * S.channel.share, ch[0].amount), 1e-9));
  assert.ok(K.shield.store < 100, 'the store drains');
  idle(g, clock, .8); K.shield.store = storeCap(s); const was = K.stats.channelled; press(g, clock); idle(g, clock, .2);
  const bird = K.birds.filter((b: any) => b.on && b.kind === 1).sort((a: any, b2: any) => b2.seq - a.seq)[0], cut = bird.power / H.dive.share, amt = K.stats.channelled - was;
  assert.ok(amt <= 2 * S.channel.cap * cut + 1e-6 && amt > 0, `capped at ${S.channel.cap} x the cut a cut (${amt} vs cut ${cut})`); assert.ok(amt < storeCap(s) * S.channel.share * 2);
  idle(g, clock, S.seconds + .2); assert.equal(K.shield.left, 0); assert.equal(K.shield.store, 0, 'it ends, the store with it'); assert.equal(nightHawkHurt(g, 100, 60), 60, 'no shield: nothing taken off');
});

test('the Blackbird Volley: five birds in a staggered rank 3 tiles wide, piercing every foe they pass, each foe once a bird', () => {
  const { g, clock } = arena({ foes: [[2, 0], [4, 0], [6, 0], [3, -1.35], [3, 1.35], [3, 2.6], [9, 0]] }); arm(g, clock); idle(g, clock, 1); g.artAim = () => ({ x: 1, y: 0 }); const log = spyBlows(g);
  press(g, clock); for (let i = 0; i < Math.round((G + 1.2) / DT); i++) frame(g, clock, true); frame(g, clock, false); log.length = 0; // the press's own bird has struck by now
  const birds = g.nightHawk.birds.filter((b: any) => b.on && b.kind === 2); assert.equal(birds.length, V.count);
  const ax = birds[0].dx, ay = birds[0].dy, lat = birds.map((b: any) => -ay * b.x0 + ax * b.y0), lon = birds.map((b: any) => ax * b.x0 + ay * b.y0);
  assert.ok(near(Math.max(...lat) - Math.min(...lat) + 2 * V.radius, V.width, 1e-6), 'the rank spans 3 tiles across her aim'); assert.ok(new Set(lon.map((x: number) => x.toFixed(3))).size === 2, 'staggered: alternate birds set back');
  assert.ok(near(Math.max(...lon) - Math.min(...lon), V.stagger, 1e-6));
  idle(g, clock, 1); const hitBy = (id: string) => log.filter((q) => q.id === id).length;
  for (const id of ['foe-0', 'foe-1', 'foe-2', 'foe-3', 'foe-4']) assert.ok(hitBy(id) >= 1, `${id} pierced`); assert.equal(hitBy('foe-5'), 0, 'outside the rank'); assert.equal(hitBy('foe-6'), 0, 'past its range');
  assert.ok(hitBy('foe-0') <= V.count, 'each foe at most once a bird'); assert.ok(hitBy('foe-2') >= 1, 'the third foe in line: it pierced the first two');
});

test('the Tornado Flock: with Blade Stream, its storm widened round her; ticks inside, then the scatter outward', () => {
  const ring: any[] = []; for (let i = 0; i < 8; i++) ring.push([Math.cos(i * Math.PI / 4) * 4.6, Math.sin(i * Math.PI / 4) * 4.6]);
  const { g, clock } = arena({ foes: [[2.5, 0], [-3.7, 0], ...ring], passives: ['field:night-hawk', 'field:blade-stream'] }); const log = spyBlows(g); arm(g, clock);
  press(g, clock); for (let i = 0; i < Math.round((G + B.full + .1) / DT); i++) frame(g, clock, true); frame(g, clock, false);
  const K = g.nightHawk, st = g.weaponArts.streams.find((q: any) => q.on); assert.ok(st && st.grow === T.grow, 'Blade Stream fires, widened'); assert.equal(K.storm.follow, true); assert.equal(K.storm.stream, true);
  assert.equal(liveNightHawk(g).flock, T.birds); assert.equal(stormRadius(), T.radius + T.grow);
  const start = clock.t; idle(g, clock, T.enter + T.linger - .05);
  assert.ok(log.filter((q) => q.id === 'foe-0').length >= Math.floor(T.linger / T.tick), 'steady ticks inside'); assert.equal(log.filter((q) => q.id === 'foe-1').length, 0, 'outside the area');
  const outer = () => log.filter((q) => /^foe-([2-9])$/.test(q.id)).length; assert.equal(outer(), 0, 'the ring of foes beyond: untouched while it circles');
  idle(g, clock, 1); assert.ok(K.stats.scatterHits > 0 && outer() > 0, 'the scatter strikes what it passes'); idle(g, clock, 1); assert.equal(K.storm.on, false); assert.equal(liveNightHawk(g).flock, 0); void start;
});

test('the Tornado Flock without Blade Stream: the circle of crows where she stood, no blade storm; with the shield: it follows her 5 s, harder', () => {
  const a = arena({ foes: [[2, 0]] }); const la = spyBlows(a.g); arm(a.g, a.clock); hold(a.g, a.clock, B.full + .1);
  assert.ok(!a.g.weaponArts.streams.some((q: any) => q.on), 'no blade storm'); const K = a.g.nightHawk; assert.equal(K.storm.on, true); assert.equal(K.storm.follow, false); assert.equal(K.storm.mul, 1);
  const x0 = K.storm.x; a.g.player.x += 3; idle(a.g, a.clock, .3); assert.equal(K.storm.x, x0, 'it stays where she stood'); a.g.player.x -= 3;
  idle(a.g, a.clock, 3); const plain = la.filter((q) => q.id === 'foe-0' && q.amount > 0);
  // shielded: small, re-arm, full
  const b = arena({ foes: [[2, 0]] }); const lb = spyBlows(b.g); arm(b.g, b.clock); hold(b.g, b.clock, .2); assert.ok(b.g.nightHawk.shield.left > 0);
  arm(b.g, b.clock); const at = lb.length; hold(b.g, b.clock, B.full + .1); const S2 = b.g.nightHawk.storm;
  assert.equal(S2.follow, true); assert.equal(S2.linger, T.shielded.linger); assert.equal(S2.mul, T.shielded.damage);
  b.g.player.x += 1; idle(b.g, b.clock, .1); assert.ok(near(S2.x, b.g.player.x + .5), 'it follows her'); b.g.player.x -= 1;
  idle(b.g, b.clock, T.enter + T.shielded.linger - .5); assert.equal(S2.scattered, false, 'still circling past the plain linger'); assert.equal(S2.on, true);
  const ticks = lb.slice(at).filter((q) => q.id === 'foe-0'); assert.ok(ticks.length > plain.length * 2, `many more ticks (${ticks.length} vs ${plain.length})`);
  const mode = (list: any[]) => { const c = new Map(); for (const q of list) c.set(q.amount, (c.get(q.amount) || 0) + 1); return [...c].sort((x, y) => y[1] - x[1])[0][0]; }; // the tick's amount (birds and channels aside)
  assert.ok(near(mode(ticks) / mode(plain), T.shielded.damage, 1e-6), 'each tick harder by the table\'s multiplier');
  idle(b.g, b.clock, 2); assert.equal(S2.scattered, true);
});

test('nothing without the passive or with another weapon; the daggers unchanged', () => {
  const runs = (passives: string[]) => { const { g, clock } = arena({ foes: [[1, 0]], passives }); for (let i = 0; i < 4; i++) { press(g, clock); idle(g, clock, .8); } return { g, dmg: hurt(g, 'foe-0') }; };
  const none = runs([]), withNH = runs(['field:night-hawk']); assert.equal(none.g.nightHawk ?? null, null); assert.ok(withNH.dmg > none.dmg, 'the birds add damage');
  const bs = arena({ foes: [[1, 0]], passives: ['field:blade-stream'] }); arm(bs.g, bs.clock); assert.equal(bs.g.nightHawkLadder(), false); hold(bs.g, bs.clock, 1.15);
  const st = bs.g.weaponArts.streams.find((q: any) => q.on); assert.ok(st, 'Blade Stream as ever'); assert.equal(st.grow, 0); assert.equal(bs.g.nightHawk ?? null, null);
  const other = arena({ weapon: 'blade', foes: [[1, 0]] }); for (let i = 0; i < 4; i++) { press(other.g, other.clock); idle(other.g, other.clock, .8); }
  assert.equal(nightHawkOn(other.s), false); assert.equal(other.g.nightHawk ?? null, null); assert.equal(other.g.weaponArts?.armed ?? false, false, 'no art armed');
  const plain = arena({ weapon: 'blade', foes: [[1, 0]], passives: [] }); for (let i = 0; i < 4; i++) { press(plain.g, plain.clock); idle(plain.g, plain.clock, .8); } assert.equal(hurt(other.g, 'foe-0'), hurt(plain.g, 'foe-0'), 'another weapon: the same damage');
});

test('bounded: 60 s of every release (cooldowns wiped, the charge re-armed every frame, Echo glyphs, swarms of foes): no pool grows, no NaN', () => {
  const foes: any[] = []; for (let i = 0; i < 14; i++) foes.push([(i % 5) * 1.3 - 2, Math.floor(i / 5) * 1.4 - 1.4]);
  const { g, clock } = arena({ foes, passives: ['field:night-hawk', 'field:blade-stream'], echo: 2 }); arm(g, clock);
  const K = () => g.nightHawk, sizes = () => [K().birds.length, K().puffs.length, ...K().birds.map((b: any) => b.hit.length)], first = sizes();
  for (let i = 0; i < Math.round(60 / DT); i++) {
    g.weaponArts.armed = true; g.weaponArts.presses = WEAPON_ARTS.arm.presses; g.player.attackReadyAt = 0;
    const phase = i % 140; if (phase === 0 || phase % 7 === 3) press(g, clock);
    const band = Math.floor(i / 140) % 3, len = band === 0 ? .3 : band === 1 ? 1.3 : 2.3;
    frame(g, clock, phase * DT < G + len);
    for (const e of g.enemies) { if (e.hp < 1e5) e.hp = 1e6; e.dead = false; }
    if (i % 97 === 0) g.player.x = 10 + (i % 3) - 1;
    const L = liveNightHawk(g); assert.ok(L.birds <= H.birds.pool && L.dives <= H.dive.cap && L.puffs <= H.view.puffs);
    if (i % 25 === 0) { for (const b of K().birds) for (const v of Object.values(b)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `finite (${v})`);
      assert.ok(Number.isFinite(K().shield.store) && Number.isFinite(K().shield.left) && K().shield.store <= storeCap(g.save) + 1e-6); }
  }
  assert.deepEqual(sizes(), first, 'the pools never grow'); const st = K().stats;
  assert.ok(st.dives > 50 && st.shields >= 3 && st.volleys >= 3 && st.storms >= 3 && st.stormTicks > 0, JSON.stringify(st));
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x));
});

test('save: the shield\'s time and store resume exactly; birds and the flock in flight end; a pause stops it', () => {
  const { g, clock } = arena({ foes: [[1, 0]] }); arm(g, clock); hold(g, clock, .2); g.nightHawk.shield.store = 37.25; press(g, clock); idle(g, clock, .5);
  arm(g, clock); hold(g, clock, B.full + .1); assert.ok(liveNightHawk(g).flock > 0);
  const left = g.nightHawk.shield.left, store = g.nightHawk.shield.store, snap = g.exportSnapshot(clock.t); assert.deepEqual(Object.keys(snap.session.playerRuntime.nightHawk).sort(), ['left', 'store', 'v']);
  const r: any = new Game(deserializeSave(serializeSave(snap)), clock.t + 10);
  assert.ok(near(r.nightHawk.shield.left, left, .001) && near(r.nightHawk.shield.store, store, .001)); assert.equal(liveNightHawk(r).birds, 0, 'birds in flight end'); assert.equal(r.nightHawk.storm.on, false);
  r.setPaused(true, clock.t + 20); r.setPaused(false, clock.t + 60000); assert.equal(r.nightHawk.shield.left, r.nightHawk.shield.left); assert.ok(near(r.nightHawk.shield.left, left, .001), 'a pause: time passes, the shield does not');
  const { g: g0 } = arena({ passives: [] }); assert.equal(savedNightHawk(g0), null); assert.equal(g0.exportSnapshot(1000).session.playerRuntime.nightHawk ?? null, null);
  assert.equal(r.save.version, 14);
});

test('drawing: both views, no throw, reduced motion and the low tier (blue eye and red beak kept)', () => {
  const { g, clock } = arena({ foes: [[2, 0]], passives: ['field:night-hawk', 'field:blade-stream'] }); arm(g, clock); hold(g, clock, .2); arm(g, clock); hold(g, clock, B.full + .1); press(g, clock); idle(g, clock, .1);
  const fills: string[] = []; let calls = 0;
  const ctx: any = new Proxy({}, { get: (o: any, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|arc|fill|stroke|moveTo|lineTo|quadraticCurveTo|ellipse|closePath|fillRect|setLineDash|rect|clip|translate|rotate)$/.test(k) ? () => { calls++; if (k === 'fill') fills.push(o.fillStyle); } : undefined), set: (o: any, k, v) => { o[k] = v; return true; } });
  const toScreen = (q: any) => [q.x * 40, q.y * 40];
  for (const presentation of [{}, { reduceMotion: true }, { effectiveQuality: 'low' }]) { g.presentation = presentation; drawNightHawk(ctx, g, toScreen, 40, 1.5); }
  const cards: any[] = []; g.presentation = {}; drawNightHawk(ctx, g, toScreen, 40, 1.5, { captureActor: (spec: any) => { cards.push(spec); spec.draw(ctx, 40); return true; } });
  assert.ok(cards.length >= T.birds && cards.every((c) => c.sample() === null && Number.isFinite(c.lift)), 'Close View: birds (and the vortex) lifted as cards');
  fills.length = 0; drawBird(ctx, 0, 0, 40, 0, 1, 1, 1, true); assert.ok(fills.includes(H.view.eye) && fills.includes(H.view.beak), 'low tier: the blue eye and red beak');
  assert.ok(calls > 200);
});

test('the spider: lookup_rules knows Night Hawk through the tables (and its pairs)', () => {
  const row = PROGRESSION_ROWS.find((q: any) => q.id === 'field:night-hawk'); assert.ok(row); assert.equal(findRows('Night Hawk')[0].row.id, 'field:night-hawk');
  const F: any = rowFacts(row); assert.equal(F.blackbirds.inFlight, H.dive.cap); assert.equal(F.windVortex.seconds, S.seconds); assert.equal(F.windVortex.reduction, S.reduction); assert.deepEqual(F.charge.secondsAfterGrace.medium, [B.small, B.full]);
  assert.match(F.weapon, /Fourfold Daggers only/); assert.match(F.charge.spends, /every band spends/); assert.match(F.withWindVortex, /follows you/);
  const bs = ROW_BY_ID['field:blade-stream'], br = ROW_BY_ID['glyph:gathered-breath'], echo = ROW_BY_ID['glyph:echo'], pike = ROW_BY_ID['gear:cinder-pike'];
  assert.equal(pairVerdict(row, bs).verdict, 'yes'); assert.equal(pairVerdict(bs, row).verdict, 'yes'); assert.equal(pairVerdict(row, br).verdict, 'yes'); assert.equal(pairVerdict(row, echo).verdict, 'yes'); assert.equal(pairVerdict(row, pike).verdict, 'no');
  const s: any = freshSave(); s.seed = 'SPIDER'; s.progression = { ...(s.progression || {}), kept: [...(s.progression?.kept || []), 'field:night-hawk'] }; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = ['field:night-hawk'];
  const out: any = lookupRules(s, { name: 'Night Hawk', against: 'Blade Stream' }); assert.ok(JSON.stringify(out).includes('Night Hawk'));
  if (out.matches[0].known) { assert.ok(out.matches[0].facts?.windVortex); assert.match(out.matches[0].text, /With the Fourfold Daggers/); }
  void nightHawkRelease;
});
