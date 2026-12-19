// The Nimbus (Tim, 2026-12-18; src/nimbus.ts, src/nimbus-view.ts): a Transit Lattice passive. Held, the Wayfarer rides a low cloud:
// +12% movement speed (never lifting the movement bonuses past the Slipstream ceiling), and a dodge begun on the cloud is quicker
// (215 ms, not 260) and goes farther, at the dodge's own stamina cost, i-frames and refusals. Integration tests on a full Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, dodgeCost } from '../src/game.ts';
import { ensureLattice, latticeOpen, TRANSIT_LATTICE } from '../src/transit-lattice.ts';
import { NIMBUS, NIMBUS_BASE_DODGE, nimbusHeld, nimbusMove, nimbusRiding, nimbusLift, tickNimbus, nimbusText, nimbusDodgeScale } from '../src/nimbus.ts';
import { NIMBUS_MODELS, NIMBUS_TRIANGLES, drawNimbus, drawNimbusStd, drawNimbusGround, drawNimbusIcon } from '../src/nimbus-view.ts';
import { FIELD_PASSIVES, FIELD_KEYS, GENERAL_FIELD_KEYS, fieldForm } from '../src/lattice-fields.ts';
import { toggleLatticePassive, latticePassiveGroups } from '../src/constellation.ts';
import { ROW_BY_ID, howToPage } from '../src/progression.ts';
import { BENDERS_GOURD } from '../src/benders-gourd.ts';
import { APERTURE_BANDS } from '../src/items.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';

const KEY = 'field:nimbus', DT = 1 / 60;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const walk = (x: number, y: number, presses: string[] = []) => { const p = new Set(presses); return { state: { x, y }, consume: (a: string) => p.delete(a), held: () => false, reset() {} }; };
function openSave(held = true, seed = 'NIMBUS') {
  const s: any = freshSave(); s.seed = seed; s.perception.aperture = APERTURE_BANDS[TRANSIT_LATTICE.openTier].threshold; s.farArray = { ...(s.farArray || {}), listeners: 1 }; ensureLattice(s);
  s.lattice.passives = held ? [KEY] : []; return s;
}
function arena(held = true, extra: (s: any) => void = () => {}) {
  const s = openSave(held); extra(s); const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 4, y: 10, facing: 'right', hp: 100, stamina: 100 }); s.maxStamina = 100; g.enemies = []; g.projectiles = []; g.effects = [];
  return { s, g };
}
// One dodge to the right from rest; returns its length (ms), the distance covered by its end, and the stamina it took.
function dodgeOnce(g: any, t0 = 1000) {
  const p = g.player; g.update(DT, idle, t0 - DT * 1000); p.stamina = Math.min(p.stamina, g.save.maxStamina || 50); const x0 = p.x, st = p.stamina; g.update(DT, walk(1, 0, ['dodge']), t0); const until = p.dodgeUntil, spent = st - p.stamina, iframes = p.invulnerableUntil - t0;
  let t = t0; while (t < until + 40) { t += DT * 1000; g.update(DT, idle, t); }
  return { ms: until - t0, dist: p.x - x0, spent, iframes, t };
}

test('the Nimbus is a Transit Lattice passive in the General group, opened with the Lattice, its numbers in NIMBUS', () => {
  assert.ok(FIELD_KEYS.includes(KEY)); assert.deepEqual(GENERAL_FIELD_KEYS, [KEY]); assert.equal(FIELD_PASSIVES.nimbus.rules, NIMBUS); assert.equal(fieldForm(KEY).name, 'The Nimbus');
  const groups = Object.fromEntries(latticePassiveGroups().map((g) => [g.id, g.keys]));
  assert.ok(groups.general.includes(KEY)); assert.ok(!groups.spells.includes(KEY), 'not under Spells: it needs no spell');
  const row = ROW_BY_ID[KEY]; assert.ok(row, 'a progression row'); assert.equal(row.group, 'lattice'); assert.equal(row.v0.route, 'a'); assert.deepEqual(row.v0.gate, { tier: TRANSIT_LATTICE.openTier, listeners: TRANSIT_LATTICE.openListeners }); assert.equal(row.v1.route, 'a');
  const shut = openSave(false); shut.farArray.listeners = 0; assert.ok(!latticeOpen(shut)); assert.equal(toggleLatticePassive(shut, KEY).ok, false, 'not before the Lattice opens');
  assert.equal(nimbusHeld(shut), false);
  const s = openSave(false); assert.ok(latticeOpen(s)); const r = toggleLatticePassive(s, KEY); assert.ok(r.ok, r.message); assert.ok(nimbusHeld(s)); assert.ok(toggleLatticePassive(s, KEY).ok); assert.equal(nimbusHeld(s), false, 'cleared again');
  const text = FIELD_PASSIVES.nimbus.text; assert.equal(text, nimbusText());
  for (const n of ['12%', '0.215 s', '0.26 s', '20% farther', '+60%', 'Relay Step', 'stamina']) assert.ok(text.includes(n), n);
  assert.ok(!/\b(claude|opus|sonnet|haiku|fable|gpt)\b/i.test(text)); assert.ok(!/gold|yellow/i.test(text));
  const page = howToPage(openSave(true), KEY); assert.ok(page, 'a How-to page'); assert.ok(JSON.stringify(page).includes('A low cloud bears you'));
  assert.equal(NIMBUS.moveCeiling, BENDERS_GOURD.slipstream.ceiling, 'the same ceiling as Slipstream');
});

test('speed: +12% only while held, and never lifting the movement bonuses past the ceiling (never negative)', () => {
  assert.equal(characterStats(openSave(false)).moveSpeed, 0); assert.equal(characterStats(openSave(true)).moveSpeed, NIMBUS.move);
  const boon = (held: boolean) => { const s = openSave(held); s.farArray.boons = ['relay-step']; return characterStats(s).moveSpeed; };
  assert.ok(Math.abs(boon(true) - (.05 + NIMBUS.move)) < 1e-9, 'adds to Relay Step'); assert.ok(Math.abs(boon(false) - .05) < 1e-9);
  const s = openSave(true);
  for (const base of [-1, 0, .3, .48, .5, .55, .59, .6, .7, 2]) { const add = nimbusMove(s, base); assert.ok(add >= 0 && add <= NIMBUS.move, `${base}: ${add}`); assert.ok(base + add <= Math.max(base, NIMBUS.moveCeiling) + 1e-12, `${base}: within the ceiling`); }
  assert.equal(nimbusMove(s, .55), NIMBUS.moveCeiling - .55); assert.equal(nimbusMove(s, .7), 0); assert.equal(nimbusMove(openSave(false), 0), 0); assert.equal(nimbusMove(s, NaN), NIMBUS.move);
  // Quickening at its top rank and a Fleet Hand margin: the sum stops at the ceiling.
  const q = openSave(true); q.meal = null; q.magicSkills.learned.quickening = 5; q.magicSkills.active = { id: 'quickening', remaining: 9 }; const withQ = characterStats(q).moveSpeed, plainQ = (() => { const t = openSave(false); t.magicSkills.learned.quickening = 5; t.magicSkills.active = { id: 'quickening', remaining: 9 }; return characterStats(t).moveSpeed; })();
  assert.ok(withQ >= plainQ && withQ <= Math.max(plainQ, NIMBUS.moveCeiling) + 1e-12, `${plainQ} -> ${withQ}`);
});

test('the dodge on the cloud is quicker and goes farther; stamina, i-frames and the refusal are unchanged; walking is faster', () => {
  const plain = dodgeOnce(arena(false).g), cloud = dodgeOnce(arena(true).g);
  assert.equal(plain.ms, NIMBUS_BASE_DODGE.ms); assert.equal(cloud.ms, NIMBUS.dodge.ms); assert.ok(cloud.ms < plain.ms, 'quicker');
  assert.ok(cloud.dist > plain.dist * 1.25, `farther: ${plain.dist.toFixed(3)} -> ${cloud.dist.toFixed(3)}`);
  assert.ok(Math.abs(cloud.dist / plain.dist - NIMBUS.dodge.speed * NIMBUS.dodge.ms / NIMBUS_BASE_DODGE.ms * (1 + NIMBUS.move)) < .06, 'the table predicts it');
  assert.ok(Math.abs(cloud.spent - plain.spent) < 1e-9, `${plain.spent} / ${cloud.spent}`); assert.ok(Math.abs(cloud.spent - dodgeCost(openSave(true))) < 1, `${cloud.spent} ~ the cost (less a step's regeneration)`); assert.equal(cloud.iframes, plain.iframes); assert.equal(cloud.iframes, 420);
  const tired = arena(true).g; tired.player.stamina = 1; tired.update(DT, walk(1, 0, ['dodge']), 1000); assert.ok(!(tired.player.dodgeUntil > 1000), 'no stamina, no dodge'); assert.match(tired.message, /Not enough stamina/);
  const free = arena(true, (s) => { s.equipment.armor = { ...s.equipment.armor, tier: 'relic', glyphs: ['still', 'still', 'still'] }; }).g; const c = dodgeOnce(free); assert.ok(Math.abs(c.spent - dodgeCost(free.save)) < 1 && dodgeCost(free.save) < dodgeCost(openSave(true)), 'glyph reductions as ever');
  const run = (held: boolean) => { const { g } = arena(held); let t = 1000; const x0 = g.player.x; for (let i = 0; i < 60; i++) { t += DT * 1000; g.update(DT, walk(1, 0), t); } return g.player.x - x0; };
  const a = run(false), b = run(true); assert.ok(Math.abs(b / a - (1 + NIMBUS.move)) < .01, `walk ${a.toFixed(3)} -> ${b.toFixed(3)}`);
});

test('off the cloud (aboard, on the Strider Rig, mounted, gliding, swimming) the dodge is the ordinary one', () => {
  const cases: Array<[string, (g: any) => void]> = [['strider', (g) => { g.save.striderRig = { ...(g.save.striderRig || {}), riding: true }; }], ['mounted', (g) => { g.mountRide = () => ({ beast: 'x' }); }], ['gliding', (g) => { g.glide = { z: 2, vx: 0, vy: 0 }; }], ['swimming', (g) => { g.swimming = true; }], ['robot', (g) => { g.mechUp = () => true; }]];
  for (const [name, set] of cases) { const { g } = arena(true); set(g); assert.equal(nimbusRiding(g), false, name); assert.equal(nimbusLift(g, 0), 0, name); }
  const { g } = arena(true); g.save.striderRig = { ...(g.save.striderRig || {}), riding: true }; g.update(DT, walk(1, 0, ['dodge']), 1000); assert.equal(g.player.dodgeUntil - 1000, NIMBUS_BASE_DODGE.ms); assert.notEqual(g.player.nimbusDodge, true);
  const boat = openSave(true); boat.boat = { ...(boat.boat || {}), owned: true, aboard: true }; const bg: any = new Game(boat, 0); bg.area = 'overworld'; assert.equal(nimbusRiding(bg), false, 'aboard the skiff');
  assert.equal(nimbusDodgeScale({ nimbusDodge: true, dodgeUntil: 10 }, 20), 1, 'only while that dodge runs');
});

test('cast-wiped stress: 60 s of running and dodging on the cloud keeps the pools bounded and every number finite', () => {
  for (const quality of ['low', 'balanced', 'full']) {
    const { g } = arena(true); g.presentation = { ...(g.presentation || {}), effectiveQuality: quality }; let t = 1000, most = 0, mostPuffs = 0;
    for (let i = 0; i < 60 * 60; i++) { t += DT * 1000; g.player.stamina = 100; const dir = Math.floor(i / 90) % 4, x = [1, 0, -1, 0][dir], y = [0, 1, 0, -1][dir]; g.update(DT, walk(x, y, i % 18 === 0 ? ['dodge'] : []), t);
      if (g.player.x < 3 || g.player.x > 28 || g.player.y < 3 || g.player.y > 28) Object.assign(g.player, { x: 15, y: 15 });
      const K = g.nimbus; assert.ok(K); assert.equal(K.wisps.length, NIMBUS.look.wisp.pool); assert.equal(K.puffs.length, NIMBUS.look.puff.pool);
      const on = K.wisps.filter((q: any) => q.on).length, pf = K.puffs.filter((q: any) => q.on).length; most = Math.max(most, on); mostPuffs = Math.max(mostPuffs, pf);
      for (const q of [...K.wisps, ...K.puffs]) if (q.on) assert.ok([q.x, q.y, q.vx, q.vy, q.life, q.r].every(Number.isFinite));
      assert.ok(Number.isFinite(g.player.x + g.player.y + nimbusLift(g, t))); }
    const tier = NIMBUS.look.tiers[quality]; assert.ok(most <= tier.wisps && most > 0, `${quality}: ${most} wisps`); assert.ok(mostPuffs <= tier.puffs && mostPuffs > 0, `${quality}: ${mostPuffs} puffs`);
  }
});

test('reduced motion: a still cloud, no wisps, no puffs; the look draws only finite shapes and lifts one bounded model', () => {
  const { g } = arena(true); g.presentation = { ...(g.presentation || {}), reduceMotion: true }; let t = 1000;
  for (let i = 0; i < 240; i++) { t += DT * 1000; g.update(DT, walk(1, 0, i % 30 === 0 ? ['dodge'] : []), t); }
  assert.equal(g.nimbus.wisps.filter((q: any) => q.on).length, 0); assert.equal(g.nimbus.puffs.filter((q: any) => q.on).length, 0);
  assert.equal(nimbusLift(g, 1000), nimbusLift(g, 1777), 'no bob'); assert.equal(nimbusLift(g, 0), NIMBUS.look.hover);
  // A recording canvas: every number handed to it is finite.
  let calls = 0; const rec: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : (...a: any[]) => { calls++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), String(k)); }, set: (o: any, k, v) => { o[k] = v; return true; } });
  const toScreen = (q: any) => [q.x * 40, q.y * 40];
  assert.equal(drawNimbusStd(rec, g, 40, t, (g.player.y + .82) * 40, 0), true); drawNimbusGround(rec, g, toScreen, 40, t, 0); drawNimbusIcon(rec, 40); assert.ok(calls > 20);
  let lifted = 0, last: any = null; const floor = { captureActor: (v: any) => { lifted++; last = v.sample(); return true; } };
  for (let i = 0; i < 30; i++) drawNimbus(rec, g, toScreen, 40, i / 30, floor);
  assert.equal(lifted, 30, 'one lifted cloud a frame'); assert.ok(NIMBUS_MODELS[last.kind]); assert.equal(last.yaw, 0, 'still: no drift'); assert.ok(last.lift >= 0 && Number.isFinite(last.lift));
  const rec1 = g.nimbus.rec; drawNimbus(rec, g, toScreen, 40, 1, floor); assert.equal(g.nimbus.rec, rec1, 'the record is made once');
  drawNimbus(rec, g, toScreen, 40, 1, null); assert.equal(lifted, 31, 'Standard View lifts nothing');
  for (const [k, n] of Object.entries(NIMBUS_TRIANGLES)) { assert.ok(n > 0 && n <= 256, `${k}: ${n} triangles`); assert.equal(CLOSE_VIEW_EFFECT_MODELS[k], NIMBUS_MODELS[k], `${k} is registered`); }
  const off = arena(false).g; assert.equal(drawNimbusStd(rec, off, 40, t, 0, 0), false); tickNimbus(off, DT, 1000); assert.equal(off.nimbus, undefined, 'nothing is made without the passive');
});

test('the look stays original and the Close View rules hold', () => {
  const src = readFileSync(new URL('../src/nimbus-view.ts', import.meta.url), 'utf8'), rules = readFileSync(new URL('../src/nimbus.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /Math\.hypot\(/, 'no Math.hypot in the frame code'); assert.doesNotMatch(src, /createRadialGradient|createLinearGradient/, 'no gradient made per frame');
  for (const c of Object.values(NIMBUS.look.colors) as string[]) { const n = parseInt(c.slice(1), 16), r = n >> 16, g2 = (n >> 8) & 255, b = n & 255; assert.ok(b >= r && b >= g2 - 4, `${c}: grey-blue, never gold`); }
  assert.doesNotMatch(src + rules, /localStorage|indexedDB|persistence\.ts/);
});

test('saves: the passive is a Lattice key (no new record), kept by freshSave and migrateSave; a mid-dodge resume keeps its pace and length', () => {
  const raw: any = openSave(true); raw.lattice.somethingNew = { keep: 1 }; raw.nimbusFuture = 'kept';
  const m: any = migrateSave(structuredClone(raw)); assert.deepEqual(m.lattice.passives, [KEY]); assert.deepEqual(m.lattice.somethingNew, { keep: 1 }); assert.equal(m.nimbusFuture, 'kept'); assert.equal(m.schemaVersion ?? m.schema ?? 14, raw.schemaVersion ?? raw.schema ?? 14);
  assert.equal(freshSave().lattice?.passives?.includes(KEY) ?? false, false);
  const { g } = arena(true); const t0 = 1000; g.update(DT, walk(1, 0, ['dodge']), t0); for (let i = 0; i < 4; i++) g.update(DT, idle, t0 + (i + 1) * DT * 1000);
  const now = t0 + 4 * DT * 1000, snap = g.exportSnapshot(now); assert.equal(snap.session.playerRuntime.nimbusDodge, true); const left = snap.session.playerRuntime.dodgeMotion; assert.ok(left > 0 && left < NIMBUS.dodge.ms);
  const { main, puts } = splitSnapshot(snapshotSave(snap)), v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
  const h: any = new Game(v.save, 5000); assert.equal(h.player.nimbusDodge, true); assert.equal(h.player.dodgeMs, NIMBUS.dodge.ms); assert.ok(Math.abs(h.player.dodgeUntil - 5000 - left) < 1e-6); assert.equal(nimbusDodgeScale(h.player, 5000), NIMBUS.dodge.speed);
  const after = arena(true).g; after.update(DT, idle, 1000); const plain = after.exportSnapshot(1100); assert.equal('nimbusDodge' in plain.session.playerRuntime, false, 'nothing saved when no Nimbus dodge runs');
});

test('the Proving Ground: a scratch fixture rides the Nimbus without touching a production journey', () => {
  const fx: any = createLabFixture({ lab: 'combat-assets', scenario: 'nimbus-ride', seed: 'PG-NIMBUS', now: 1000 });
  assert.ok(fx.save.lattice.passives.includes(KEY)); assert.ok(nimbusHeld(fx.save)); assert.equal(nimbusRiding(fx.game), true);
  const other: any = createLabFixture({ lab: 'combat-assets', scenario: 'blade-spark-ashling', seed: 'PG-NIMBUS', now: 1000 }); assert.equal(nimbusHeld(other.save), false, 'only the Nimbus scenario holds it');
  assert.equal(freshSave().lattice?.passives?.includes(KEY) ?? false, false, 'a fresh journey has nothing');
});
