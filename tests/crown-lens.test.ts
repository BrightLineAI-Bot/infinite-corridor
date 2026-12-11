// The Crown, after Machine Homeworld phase 4b (docs/machine-homeworld-story.md, Act IV "What the Wayfarer gains"): the Crown's own
// Queen hits a little less hard (CROWN.queen.damage; the roaming Queen untouched), and after her fall the Queen's boon (one of her three
// things on the empty throne, once) and the Queen's Lens (taken from its plinth, once; a key item that, held up under open sky, turns to
// one bearing by the seed). Additive at schema 14; nothing generated changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureCalcine, beginCalcine, advanceTithe, offerSlipPits, advanceSlip, offerSignalPylons, advancePylons, offerTollhouse, advanceToll, offerSeconds, advanceSeconds } from '../src/calcine.ts';
import { bridgeSection } from '../src/sinter.ts';
import { calcineAct } from '../src/calcine-run.ts';
import { MITRE_IDS } from '../src/mitre.ts';
import { CROWN, CROWN_IDS, ensureCrown, crownBoonAdd, lensHeld, lensBearing, lensWay, lensReading, crownTomeBook } from '../src/crown-finale.ts';
import { holdLens } from '../src/crown-finale-run.ts';
import { drawCrownObject } from '../src/crown-finale-render.ts';
import { BOONS, boonTotals } from '../src/far-array.ts';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const DONE = { slip: [offerSlipPits, advanceSlip], pylons: [offerSignalPylons, advancePylons], toll: [offerTollhouse, advanceToll], seconds: [offerSeconds, advanceSeconds] };
const journey = (seed) => { const s = Object.assign(freshSave(), { seed }); beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); for (const q of Object.keys(DONE)) { DONE[q][0](s, 'dorcas'); DONE[q][1](s, 'done'); } ensureCalcine(s); Object.assign(s.calcine.sinter, { entered: true, face: true, assayer: 'down', seal: true, bridge: true }); ensureCalcine(s); return s; };
const goTo = (g, rx, ry) => { g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const obj = (g, id) => g.map.objects.find((o) => o.id === id);
const foeOf = (g, id) => g.enemies.find((e) => e.id === id);
const fell = (g, e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };
const act = (g, id, action) => calcineAct(g, obj(g, id), action);
function crown(seed = 'CAL-0') {
  const s = journey(seed), g = new Game(s, 0), B = bridgeSection(seed, s.calcine.bearing); goTo(g, B.rx, B.ry); calcineAct(g, obj(g, 'sinter:foot'), 'enter');
  act(g, MITRE_IDS.up, 'climb'); fell(g, foeOf(g, MITRE_IDS.glazier)); act(g, MITRE_IDS.up, 'climb'); fell(g, foeOf(g, MITRE_IDS.concord(0))); act(g, MITRE_IDS.up, 'climb');
  act(g, MITRE_IDS.door, 'enter'); assert.equal(g.map.mitre.floor, 'crown');
  return { g, s, k: s.calcine.mitre.crown };
}
const again = (g) => { act(g, MITRE_IDS.down, 'descend'); act(g, MITRE_IDS.door, 'enter'); assert.equal(g.map.mitre.floor, 'crown'); };
const records = (s, id) => (s.narrative?.journal || []).filter((j) => j?.recordId === `calcine:crown-${id}`).length;

test('the tables: her blows a little less; three boons each a Listener boon\'s worth on the same keys; the Lens\'s eight ways; no Math.random', () => {
  assert.ok(CROWN.queen.damage > .5 && CROWN.queen.damage < 1, 'a little less, not a lot');
  const keys = Object.keys(boonTotals(freshSave())), worth = new Set(Object.values(BOONS).flatMap((b) => keys.filter((k) => b[k]).map((k) => `${k}:${b[k]}`)));
  assert.equal(Object.keys(CROWN.boons).length, 3);
  for (const [id, b] of Object.entries(CROWN.boons)) { const own = keys.filter((k) => b[k]); assert.equal(own.length, 1, id); assert.ok(worth.has(`${own[0]}:${b[own[0]]}`), `${id}: the worth of a Listener boon`); assert.ok(b.name && b.text && b.what, id); assert.ok(!BOONS[id], `${id}: its own id`); }
  assert.equal(CROWN.lens.ways.length, 8);
  for (const m of ['crown-finale', 'crown-finale-run', 'crown-finale-render']) { const src = read(`src/${m}.ts`); assert.ok(!/Math\.random\s*\(/.test(src), m); assert.ok(!/claude|opus|sonnet|haiku|gpt/i.test(src), m); }
});

test('her blows: the Crown\'s Queen at CROWN.queen.damage of the region-scaled body, once, over reloads and from an older snapshot; the roaming Queen untouched', () => {
  const { g } = crown(), q = foeOf(g, CROWN_IDS.queen), base = createCombatant('machineQueen', 16, 9, true, []); g.scaleToRegion(base);
  assert.ok(q.crownTempered === true); assert.ok(Math.abs(q.damage - base.damage * CROWN.queen.damage) < 1e-6, `${q.damage} vs ${base.damage}`);
  for (let i = 0; i < 3; i++) { again(g); assert.ok(Math.abs(foeOf(g, CROWN_IDS.queen).damage - base.damage * CROWN.queen.damage) < 1e-6, `reload ${i}: never twice`); }
  const old = foeOf(g, CROWN_IDS.queen); old.damage = base.damage; delete old.crownTempered; // as an r1239 floor snapshot keeps her
  again(g); const back = foeOf(g, CROWN_IDS.queen); assert.ok(Math.abs(back.damage - base.damage * CROWN.queen.damage) < 1e-6); assert.equal(back.crownTempered, true);
  const spawn = { id: 'wb', kind: 'machineQueen', x: 16, y: 16, boss: true, worldBeast: 'machineQueen' }, roamOf = (save) => { const h = new Game(save, 0); h.rx = g.rx; h.ry = g.ry; const e = h.createEnemyFromSpawn({ ...spawn }, 'overworld'); h.scaleToRegion(e); return e; };
  const bare = JSON.parse(JSON.stringify(g.save)); delete bare.calcine; const roam = roamOf(g.save), plain = roamOf(bare);
  assert.ok(!roam.crownTempered && !roam.crownQueen, 'the world beast is never the Crown\'s'); assert.equal(roam.damage, plain.damage, 'the roaming Queen\'s blows are the same with the Crown and without');
  assert.ok(!/CROWN\.queen\.damage/.test(read('src/machine-queen.ts')) && !/CROWN\.queen\.damage/.test(read('src/world-beasts.ts')));
});

test('the boon: nothing before her fall; after it her three things on the throne; one taken, once, into the character\'s stats; kept over reloads and migration', () => {
  const { g, s, k } = crown();
  assert.equal(act(g, CROWN_IDS.throne, 'boon:warm-brick').message, CROWN.text.throne, 'nothing to take while she holds it'); assert.equal(k.boon, null);
  fell(g, foeOf(g, CROWN_IDS.queen)); const th = obj(g, CROWN_IDS.throne);
  assert.equal(th.state, 'empty'); assert.equal(th.left, true); assert.deepEqual(th.actions, [...Object.keys(CROWN.boons).map((id) => `boon:${id}`), 'look']);
  for (const id of Object.keys(CROWN.boons)) assert.ok(!/\.\)$/.test(th.actionLabels[`boon:${id}`]) && th.actionLabels[`boon:${id}`].includes(CROWN.boons[id].text.replace(/\.$/, '')), id);
  assert.equal(act(g, CROWN_IDS.throne, 'look').message, CROWN.text.throneLeft); assert.equal(act(g, CROWN_IDS.throne, 'boon:nope').message, CROWN.text.throneLeft); assert.equal(k.boon, null);
  g.refreshDerivedStats(); const hp0 = s.maxHp;
  const r = act(g, CROWN_IDS.throne, 'boon:warm-brick'); assert.ok(r.ok); assert.equal(k.boon, 'warm-brick'); assert.equal(s.maxHp, hp0 + CROWN.boons['warm-brick'].hp, 'the stats take it at once');
  assert.equal(obj(g, CROWN_IDS.throne).left, false); assert.deepEqual(obj(g, CROWN_IDS.throne).actions, ['look']);
  assert.equal(act(g, CROWN_IDS.throne, 'boon:fire-rake').message, CROWN.text.throne, 'once'); assert.equal(k.boon, 'warm-brick'); assert.equal(records(s, 'boon'), 1);
  const t = crownBoonAdd(boonTotals(s), s); assert.equal(t.hp, boonTotals(s).hp + 12); assert.equal(t.melee, boonTotals(s).melee);
  again(g); assert.equal(obj(g, CROWN_IDS.throne).left, false); assert.equal(s.calcine.mitre.crown.boon, 'warm-brick');
  const m = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(m.calcine.mitre.crown.boon, 'warm-brick');
  const junk = JSON.parse(JSON.stringify(s)); junk.calcine.mitre.crown.boon = 'open-line'; assert.equal(ensureCrown(junk.calcine.mitre).boon, null, 'only her own');
  const early = JSON.parse(JSON.stringify(s)); early.calcine.mitre.crown.felled = false; early.calcine.mitre.crown.boon = 'warm-brick'; assert.equal(ensureCrown(early.calcine.mitre).boon, null, 'never before her fall');
  assert.equal(crownBoonAdd(boonTotals(freshSave()), freshSave()).hp, boonTotals(freshSave()).hp, 'nothing without her boon');
});

test('the Lens: live and fixed before her fall; taken once after it; a key item that turns to one bearing under open sky, and shows nothing under a roof', () => {
  const { g, s, k } = crown();
  assert.equal(act(g, CROWN_IDS.lens, 'take').message, CROWN.text.lensLive); assert.equal(k.lens, false); assert.equal(lensHeld(s), false); assert.equal(holdLens(g), null);
  fell(g, foeOf(g, CROWN_IDS.queen)); const L = obj(g, CROWN_IDS.lens);
  assert.equal(L.state, 'dark'); assert.deepEqual(L.actions, ['take', 'look']); assert.equal(act(g, CROWN_IDS.lens, 'look').message, CROWN.text.lensDark); assert.equal(k.lens, false);
  assert.equal(act(g, CROWN_IDS.lens, 'take').message, CROWN.text.lensTake); assert.equal(k.lens, true); assert.ok(lensHeld(s));
  assert.equal(obj(g, CROWN_IDS.lens).state, 'taken'); assert.deepEqual(obj(g, CROWN_IDS.lens).actions, ['look']);
  assert.equal(act(g, CROWN_IDS.lens, 'take').message, CROWN.text.lensGone, 'once'); assert.equal(records(s, 'lens'), 1);
  const way = lensWay(s.seed); assert.ok(CROWN.lens.ways.includes(way));
  assert.equal(holdLens(g), CROWN.text.lensSky(way), 'the Crown is open to the sky'); assert.equal(holdLens(g), CROWN.text.lensSky(way), 'the same way every time'); assert.equal(records(s, 'lens-sky'), 1); assert.equal(k.sky, true);
  act(g, MITRE_IDS.down, 'descend'); assert.notEqual(g.map.mitre.floor, 'crown'); assert.equal(holdLens(g), CROWN.text.lensRoof, 'inside the Mitre, a roof');
  act(g, MITRE_IDS.door, 'enter'); assert.equal(obj(g, CROWN_IDS.lens).state, 'taken', 'kept over a reload');
  const m = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(m.calcine.mitre.crown.lens, true); assert.equal(m.calcine.mitre.crown.sky, true); assert.ok(lensHeld(m));
  const early = JSON.parse(JSON.stringify(s)); early.calcine.mitre.crown.felled = false; assert.equal(ensureCrown(early.calcine.mitre).lens, false, 'never before her fall');
  const c = { save() {}, restore() {}, fillRect() {}, beginPath() {}, ellipse() {}, stroke() {}, fill() {}, arc() {}, moveTo() {}, lineTo() {}, closePath() {}, quadraticCurveTo() {}, globalAlpha: 1 };
  for (const o of [obj(g, CROWN_IDS.lens), obj(g, CROWN_IDS.throne), { ...obj(g, CROWN_IDS.throne), left: true }]) drawCrownObject(c, o, 24, 1000, false);
});

test('the Lens\'s bearing: by the seed alone, stable, spread over all eight ways; the reading pure', () => {
  const seen = new Set();
  for (let i = 0; i < 400; i++) { const seed = `LENS-${i}`, b = lensBearing(seed); assert.ok(b >= 0 && b < Math.PI * 2); assert.equal(lensBearing(seed), b); assert.equal(lensWay(seed), lensWay(seed)); seen.add(lensWay(seed)); }
  assert.equal(seen.size, 8);
  const s = Object.assign(freshSave(), { seed: 'CAL-0' }); assert.equal(lensReading(s, true), CROWN.text.lensSky(lensWay('CAL-0'))); assert.equal(lensReading(s, false), CROWN.text.lensRoof);
});

test('the save: additive at schema 14; boon, Lens and the sky kept, junk dropped, unknown fields kept; the Tome book keeps the boon and the Lens', () => {
  const { g, s, k } = crown(); fell(g, foeOf(g, CROWN_IDS.queen)); act(g, CROWN_IDS.throne, 'boon:kiln-apron'); act(g, CROWN_IDS.lens, 'take'); holdLens(g);
  k.extra = { kept: 1 }; const m = migrateSave(JSON.parse(JSON.stringify(s))), mk = m.calcine.mitre.crown;
  assert.equal(m.schemaVersion ?? m.version ?? 14, s.schemaVersion ?? s.version ?? 14); assert.deepEqual([mk.boon, mk.lens, mk.sky], ['kiln-apron', true, true]); assert.deepEqual(mk.extra, { kept: 1 });
  for (const bad of [{ boon: 7, lens: 'yes', sky: 1 }, { boon: ['x'], lens: null }, { boon: '__proto__', lens: true, sky: true }]) {
    const j = JSON.parse(JSON.stringify(s)); Object.assign(j.calcine.mitre.crown, bad); const n = migrateSave(j).calcine.mitre.crown;
    assert.equal(n.boon, null); assert.equal(n.lens, bad.lens === true); assert.equal(n.sky, bad.lens === true && bad.sky === true);
  }
  const f = migrateSave(freshSave()); assert.ok(!f.calcine?.mitre?.crown?.lens);
  act(g, CROWN_IDS.amos, 'talk'); act(g, CROWN_IDS.book, 'write'); s.calcine.mitre.crown.gone = true; s.calcine.mitre.crown.ending = true;
  const book = crownTomeBook(s); assert.ok(book.lines.some((l) => l.includes(CROWN.boons['kiln-apron'].name))); assert.ok(book.lines.some((l) => l.includes(CROWN.text.lensTake)));
});
