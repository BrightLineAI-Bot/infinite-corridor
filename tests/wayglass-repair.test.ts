// The Wayglass repair (Tim, 2026-12-28: "a lot of my Wayglasses: I'm not able to travel to them... or even see them. Make sure
// the saves are fixed, and then activate all the Wayglasses that are on the map on the Atlas"). types.ts WAYGLASS_REPAIR and
// repairWayglasses: once per journey, migrateSave lights every Wayglass the Atlas shows on explored ground, as lighting it
// writes the record, and pays nothing. A new journey starts with the repair done. game.ts litWayglassState shows a lit
// section's Wayglass lit as it loads. main.ts draws Wayglasses on the zoomed-out Atlas at any size, lit and unlit apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave, WAYGLASS_REPAIR, repairWayglasses } from '../src/types.ts';
import { Game, footprintOpen } from '../src/game.ts';
import { atlasPlaces } from '../src/atlas-view.ts';
import { mainSource } from './main-source.ts';

const R = WAYGLASS_REPAIR;
const SEED = 'WAYGLASS-REPAIR-TEST';

// A journey that has walked onto the first `want` sections (by a spiral from the Refuge) whose own Wayglass stands there,
// without lighting any of them: every section on the way is explored, as a walk would leave it.
let walked = null;
function walk(want = 3) {
  if (walked) return structuredClone(walked);
  const s = freshSave(); s.seed = SEED; const g = new Game(s, 0), found = [];
  for (let r = 1; r <= 12 && found.length < want; r++)
    for (let ry = -r; ry <= r && found.length < want; ry++) for (let rx = -r; rx <= r && found.length < want; rx++) {
      if (Math.max(Math.abs(rx), Math.abs(ry)) !== r) continue;
      g.snapshotArea(); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
      const o = g.map.objects.find((q) => q.kind === 'checkpoint'); if (o) found.push({ key: `${rx},${ry}`, rx, ry, x: o.x, y: o.y, name: o.name, id: o.id });
    }
  g.snapshotArea(); g.rx = 0; g.ry = 0; g.loadArea('overworld', false); g.sync();
  assert.ok(found.length >= want, 'the spiral finds Wayglasses');
  walked = { save: JSON.parse(JSON.stringify(g.save)), found };
  return structuredClone(walked);
}
// The journey as an older build stored it: no repair record.
const older = (s) => { const raw = JSON.parse(JSON.stringify(s)); delete raw[R.key]; return raw; };
const shown = (s) => { const out = []; for (const g of atlasPlaces(s)) for (const p of g.places) if (p.kind === 'checkpoint') out.push(`${p.rx},${p.ry}`); return out; };

test('a fresh journey starts with the repair done, so its Wayglasses wait to be lit', () => {
  const { save, found } = walk();
  assert.deepEqual(save[R.key], { version: R.version, lit: 0 });
  const again = migrateSave(JSON.parse(JSON.stringify(save)));
  for (const f of found) assert.equal(again.checkpoints[f.key], undefined, `${f.key} is still unlit`);
  assert.deepEqual(again[R.key], { version: R.version, lit: 0 });
});

test('an older journey has every Wayglass the Atlas shows on explored ground lit, as lighting it records it', () => {
  const { save, found } = walk();
  const raw = older(save);
  raw.checkpoints['5,5'] = { rx: 5, ry: 5, x: 3, y: 4, name: 'Kept Record', future: { kept: 1 } }; // a record lit before: kept as it is
  raw.atlas['40,40'] = { terrain: 'ash', sites: [{ kind: 'checkpoint', name: 'Unwalked Wayglass', x: 16, y: 16 }] }; // not explored: untouched
  raw.explored['41,41'] = true; raw.atlas['41,41'] = { terrain: 'ash', sites: [{ kind: 'shrine', name: 'Singing Array', x: 16, y: 16 }] }; // explored, no Wayglass
  const before = { currency: raw.currency, aperture: raw.perception?.aperture, journal: raw.narrative.journal.length, facts: JSON.stringify(raw.narrative.facts), active: JSON.stringify(raw.activeCheckpoint) };
  const s = migrateSave(raw);
  for (const f of found) assert.deepEqual(s.checkpoints[f.key], { rx: f.rx, ry: f.ry, x: f.x, y: f.y, name: f.name }, `${f.key}: the record lighting it writes`);
  assert.deepEqual(s.checkpoints['5,5'], { rx: 5, ry: 5, x: 3, y: 4, name: 'Kept Record', future: { kept: 1 } });
  assert.equal(s.checkpoints['40,40'], undefined, 'an unexplored section is never touched');
  assert.equal(s.checkpoints['41,41'], undefined, 'no Wayglass is made where none stands');
  for (const k of shown(s)) assert.ok(s.checkpoints[k], `${k}: every Wayglass the Atlas shows is lit`);
  assert.equal(s[R.key].lit, found.length);
  // nothing is paid, and the active Wayglass stays where it was
  assert.equal(s.currency, before.currency); assert.equal(s.perception?.aperture, before.aperture);
  assert.equal(s.narrative.journal.length, before.journal); assert.equal(JSON.stringify(s.narrative.facts), before.facts);
  assert.equal(JSON.stringify(s.activeCheckpoint), before.active);
});

test('the repair runs once and is idempotent; its record keeps unknown fields', () => {
  const { save } = walk();
  const raw = older(save); raw[R.key] = { note: 'from a newer build' }; // a record without a version: not yet done
  const s = migrateSave(raw), lit = JSON.stringify(s.checkpoints);
  assert.equal(s[R.key].note, 'from a newer build'); assert.equal(s[R.key].version, R.version);
  // a Wayglass seen after the repair (here, a record dropped by hand) is not lit by the next load
  const later = JSON.parse(JSON.stringify(s)), k = Object.keys(later.checkpoints).find((q) => q !== '0,0'); delete later.checkpoints[k];
  const t = migrateSave(later);
  assert.equal(t.checkpoints[k], undefined); assert.deepEqual(t[R.key], s[R.key]);
  assert.equal(JSON.stringify(migrateSave(JSON.parse(JSON.stringify(s))).checkpoints), lit, 'loading again changes nothing');
  assert.equal(repairWayglasses(s, s), 0, 'called again directly, it does nothing');
});

test('a section with a Lighthouse Buoy among its Wayglasses records the buoy, so it generates as before', () => {
  const s = freshSave(); s.seed = SEED; delete s[R.key];
  s.explored['7,7'] = true; s.atlas = { ...s.atlas, '7,7': { sites: [{ kind: 'checkpoint', name: 'Kettle Wayglass', x: 16, y: 18 }, { kind: 'checkpoint', name: R.buoy, x: 9, y: 22 }] } };
  s.explored['8,7'] = true; s.atlas['8,7'] = { sites: [{ kind: 'checkpoint', x: 12, y: 13, name: 'checkpoint' }] }; // an object with no name of its own
  repairWayglasses(s, {});
  assert.deepEqual(s.checkpoints['7,7'], { rx: 7, ry: 7, x: 9, y: 22, name: R.buoy });
  assert.deepEqual(s.checkpoints['8,7'], { rx: 8, ry: 7, x: 12, y: 13, name: R.fallbackName });
});

test('a repaired section generates exactly as before, its Wayglass shows lit, and travel there lands on open ground', () => {
  const { save, found } = walk();
  const unlit = migrateSave(JSON.parse(JSON.stringify(save))), lit = migrateSave(older(save));
  const a = new Game(unlit, 0), b = new Game(lit, 0);
  const sig = (g) => JSON.stringify({ t: g.map.tiles.map((t) => [t.kind, !!t.blocked, t.elev || 0]), o: g.map.objects.map((o) => [o.id, o.kind, o.x, o.y]), e: (g.map.enemySpawns || []).map((e) => [e.kind, e.x, e.y]) });
  for (const f of found) {
    for (const g of [a, b]) { g.snapshotArea(); g.rx = f.rx; g.ry = f.ry; g.loadArea('overworld', false); }
    assert.equal(sig(b), sig(a), `${f.key} generates byte-identically`);
    assert.equal(a.map.objects.find((o) => o.id === f.id).state, 'quiet', 'unlit stays unlit');
    assert.equal(b.map.objects.find((o) => o.id === f.id).state, 'used', 'the lit record lights the Wayglass as the section loads');
  }
  // Wayglass travel to each, from the Refuge, then a save and a reload in between
  b.snapshotArea(); b.rx = 0; b.ry = 0; b.loadArea('overworld', false); b.sync();
  for (const f of found) {
    assert.equal(b.travelToCheckpoint(f.key), true, b.message);
    assert.deepEqual([b.rx, b.ry, b.player.x, b.player.y], [f.rx, f.ry, f.x, f.y]);
    assert.ok(footprintOpen(b.map, 32, b.player.x, b.player.y, false, false, false, true), `${f.key}: open ground`);
    assert.ok(!b.glide && !b.traversal);
    b.sync(); const again = new Game(migrateSave(JSON.parse(JSON.stringify(b.save))), 0);
    assert.deepEqual([again.rx, again.ry], [f.rx, f.ry]);
    assert.equal(again.map.objects.find((o) => o.id === f.id).state, 'used', 'still lit after a reload');
    assert.equal(again.travelToCheckpoint('0,0'), true); assert.equal(again.travelToCheckpoint(f.key), true, 'the round trip after a reload');
  }
});

test('the zoomed-out Atlas draws every Wayglass at any size, lit as a dot and unlit as a ring', () => {
  const main = mainSource();
  assert.doesNotMatch(main, /if\(world&&cell>=3\)for\(const g of world\.places\)for\(const p of g\.places\)\{if\(p\.kind==="checkpoint"\)/, 'Wayglasses no longer wait for 3 pixels a section');
  assert.match(main, /if\(world&&atlasLayers\.wayglasses\)\{const lit=save\.checkpoints\|\|\{\},r=cell>=3\?4:3/);
  assert.match(main, /p\.kind==="checkpoint"&&!lit\[`\$\{p\.rx\},\$\{p\.ry\}`\]\)dot\(p\.rx,p\.ry,r-\.5,null,ATLAS_DOTS\.wayglass\)/, 'unlit: a hollow ring');
  assert.match(main, /for\(const c of Object\.values\(lit\)\)[^\n]*dot\(c\.rx,c\.ry,r,ATLAS_DOTS\.wayglass\)/, 'lit (Crown Rests too): a filled dot');
  assert.match(main, /Wayglass not lit: light it there to travel to it/);
});
