// QA soak (2026-12-11), two exact-resume bugs:
// 1. Once a Fracture Warden fell and sealed its ground, the Fractured density packs left standing vanished on the next reload or
//    re-entry: a sealed area lays no packs (fracturedHere is null), so the saved survivors had nothing to merge onto. They now
//    come back from the save as they were.
// 2. The World Steward's systems counters (wayglasses, arrays, shelters, dungeons, water and canyon barriers) rose again on every
//    reload or launch in the same section. Only a section's first visit counts now; counts already in a save are left alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, fracturedSurvivor, RESUME_KEEP } from '../src/game.ts';
import { fractureKey, fractureNeed, fracturedMode } from '../src/fractured.ts';
import { recordSectionVisit } from '../src/story.ts';

const clone = (s) => migrateSave(JSON.parse(JSON.stringify(s)));
const relaunch = (g) => { g.exportSnapshot(0); return new Game(clone(g.save), 0); }; // a save in place, then a launch from it (the session's area and section)
const at = (mode, rx, ry, save = null) => { const s = save || freshSave(); if (!save) { s.seed = 'FRACTURE'; s.fractured = mode; } const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld'); return { s, g }; };
let wild = null; const wildSection = () => { if (wild) return wild; for (let x = 4; x < 40 && !wild; x++) for (let y = 4; y < 40 && !wild; y += 3) { const { g } = at('fractured', x, y); if (g.fracturedHere() && g.enemies.filter((e) => !e.dead && e.fractured).length >= 3) wild = [x, y]; } return wild; };
const packs = (g) => g.enemies.filter((e) => e.fractured && !e.dead && !e.fracWarden);
const seal = (s, g) => { s.fractureSeals = { ...(s.fractureSeals || {}), [fractureKey('overworld', g.areaStateId())]: { kills: fractureNeed(fracturedMode(s)), sealed: true } }; };

test('sealed ground: the Fractured packs left standing come back from the save as they were, the fallen do not', () => {
  const [x, y] = wildSection(), { s, g } = at('fractured', x, y), live = packs(g);
  assert.ok(live.length >= 3, `${live.length} pack members`);
  const fallen = live[0], hurt = live[1]; fallen.hp = 0; fallen.dead = true; g.defeatEnemy(fallen); hurt.hp = Math.max(1, Math.floor(hurt.maxHp / 3));
  seal(s, g); assert.equal(g.fracturedHere(), null, 'sealed: safe');
  const kept = packs(g).map((e) => e.id).sort(); let cur = g;
  for (let i = 0; i < 2; i++) { // a reload, and a reload of that reload
    const again = relaunch(cur); cur = again; assert.ok(fracturedMode(again.save), 'the mode is kept'); assert.equal(again.areaStateId(), g.areaStateId());
    assert.equal(again.fracturedHere(), null, 'still sealed');
    assert.deepEqual(packs(again).map((e) => e.id).sort(), kept, 'every survivor is back, nothing new laid');
    const h = again.enemies.find((e) => e.id === hurt.id); assert.equal(h.hp, hurt.hp, 'wounds kept'); const rec = cur.save.session.areas[g.areaStateId()].enemies.find((e) => e.id === hurt.id); assert.ok(rec && h.x === rec.x && h.y === rec.y, 'where it was saved');
    assert.ok(!again.enemies.some((e) => e.id === fallen.id && !e.dead), 'the fallen stay fallen');
  }
  // Re-entry: away and back by the edge (a leaving snapshot), still all there.
  const save = cur.save; cur.snapshotArea(true); cur.rx = x + 1; cur.loadArea('overworld', false); cur.snapshotArea(true); cur.rx = x; cur.loadArea('overworld', false);
  assert.deepEqual(packs(cur).map((e) => e.id).filter((id) => id.startsWith(`frac-${g.areaStateId()}-`)).sort(), kept, 're-entry keeps them'); assert.equal(save, cur.save);
});

test('not sealed, or the mode off: behaviour as before', () => {
  const [x, y] = wildSection(), { s, g } = at('fractured', x, y), ids = packs(g).map((e) => e.id).sort();
  const open = relaunch(g); assert.ok(open.fracturedHere()); assert.deepEqual(packs(open).map((e) => e.id).sort(), ids, 'unsealed: the packs as saved');
  seal(s, g); g.exportSnapshot(0); const off = clone(s); off.fractured = null;
  assert.equal(fracturedMode(off), null); assert.equal(packs(new Game(off, 0)).length, 0, 'mode off: no packs, sealed or not (as an unsealed area with the mode off)');
  const fresh = freshSave(); fresh.seed = s.seed; fresh.fractured = s.fractured; seal(fresh, g);
  assert.equal(packs(at(null, x, y, fresh).g).length, 0, 'sealed with no snapshot: none laid');
});

test('only density-pack survivors qualify; the restore is bounded', () => {
  assert.equal(fracturedSurvivor({ fractured: true, hp: 5 }), true);
  for (const e of [{ fractured: true, dead: true }, { fractured: true, hp: 0 }, { fractured: true, fracWarden: true }, { fractured: true, fracWardenAdd: true }, { fractured: true, fracReinforcement: true }, { fractured: true, respawned: true }, { fractured: true, summonedBy: 'x' }, { hp: 5 }, null])
    assert.equal(fracturedSurvivor(e), false, JSON.stringify(e));
  assert.equal(RESUME_KEEP.cap, 64);
});

test('steward systems count a section once: reloads and launches add nothing; new ground still counts', () => {
  const s = freshSave(); s.seed = 'STEWARD-RESUME';
  let { g } = at(null, 0, 0, s); const first = JSON.stringify(s.worldSteward.systems);
  for (let i = 0; i < 3; i++) g.loadArea('overworld');
  assert.equal(JSON.stringify(s.worldSteward.systems), first, 'reloads in the same section add nothing');
  let launched = g; for (let i = 0; i < 2; i++) launched = relaunch(launched); assert.equal(JSON.stringify(launched.save.worldSteward.systems), first, 'launches add nothing');
  // New ground: each section's systems count once, however often it is loaded.
  const total = () => Object.values(s.worldSteward.systems).reduce((a, b) => a + b, 0);
  let gained = 0; for (let x = 1; x <= 12; x++) { g.rx = x; g.ry = 0; const before = total(); g.loadArea('overworld'); gained += total() - before; const once = total(); g.loadArea('overworld'); g.loadArea('overworld'); assert.equal(total(), once, `section ${x},0 counted once`); }
  assert.ok(gained > 0, 'new sections still count');
});

test('steward: the first visit counts; a repeat visit does not; saved counts are kept as they are', () => {
  const s = freshSave(), region = { objects: [{ kind: 'checkpoint' }, { kind: 'shrine' }, { kind: 'shack' }, { kind: 'dungeon' }], environment: { kind: 'river' } };
  recordSectionVisit(s, 1, 0, region); assert.deepEqual(s.worldSteward.systems, { wayglasses: 1, arrays: 1, shelters: 1, dungeons: 1, waterBarriers: 1, canyonBarriers: 0 });
  recordSectionVisit(s, 1, 0, region, false); recordSectionVisit(s, 1, 0, { ...region, environment: { kind: 'canyon' } }, false);
  assert.deepEqual(s.worldSteward.systems, { wayglasses: 1, arrays: 1, shelters: 1, dungeons: 1, waterBarriers: 1, canyonBarriers: 0 });
  assert.equal(s.worldSteward.lastSection, '1,0');
  const old = freshSave(); old.worldSteward.systems = { wayglasses: 767, arrays: 2088, shelters: 1362, dungeons: 1837, waterBarriers: 811, canyonBarriers: 514 }; old.worldSteward.lastSection = '0,0';
  const m = clone(old); assert.deepEqual(m.worldSteward.systems, old.worldSteward.systems, 'no retro-correction on migrate');
  new Game(m, 0); assert.deepEqual(m.worldSteward.systems, old.worldSteward.systems, 'nor on launch in a known section');
});
