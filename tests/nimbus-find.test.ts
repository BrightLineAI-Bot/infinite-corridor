// The Nimbus is found in the world (Tim, 2026-12-19: "Nimbus is not a granted drop for the game. You have to find it in the
// world."; src/nimbus-find.ts): one cloud-rest a world on unexplored ground, 24 to 38 sections out, laid only on first sight; stepping
// onto it makes the Nimbus hers for good (always on, a toggle in the Arcanum). Release 1326's Lattice key converts on load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { NIMBUS, nimbusHeld, nimbusOwned, setNimbusRide, ensureNimbus } from '../src/nimbus.ts';
import { NIMBUS_FIND, nimbusFindCandidate, chooseNimbusFind, layNimbusFind, nimbusScent, openNimbusRest, nimbusLead, nimbusLeadLive } from '../src/nimbus-find.ts';
import { NIMBUS_MODELS, NIMBUS_TRIANGLES, REST, drawNimbusRest } from '../src/nimbus-view.ts';
import { recordRumour, liveRumours, rumourZone, rumourLeads } from '../src/leads.ts';
import { CLOSE_VIEW_PROPS } from '../src/close-view.ts';
import { CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';
import { ROW_BY_ID, ownershipV0 } from '../src/progression.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { RETIRED_PASSIVES } from '../src/transit-lattice.ts';

const flat = () => ({ width: 32, height: 32, entry: { x: 4, y: 4 }, objects: [{ id: 'kept', kind: 'chest', x: 8, y: 8 }],
  tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) });
const fresh = (seed = 'NIMBUS-FIND') => { const s: any = freshSave(); s.seed = seed; return s; };
const laid = (save: any) => { const f = chooseNimbusFind(save), map: any = flat(); return { map, o: layNimbusFind(map, save, f.rx, f.ry, true) as any }; };

test('its own versioned stream on a mid-game ring; deterministic; explored ground skipped', () => {
  assert.equal(NIMBUS_FIND.key, 'nimbus-find:v1'); assert.deepEqual({ ...NIMBUS_FIND.ring }, { min: 24, max: 38 });
  for (let i = 0; i < 300; i++) { const a = nimbusFindCandidate('RING', i), d = Math.abs(a.rx) + Math.abs(a.ry); assert.deepEqual(a, nimbusFindCandidate('RING', i)); assert.ok(d >= NIMBUS_FIND.ring.min && d <= NIMBUS_FIND.ring.max, `${d}`); }
  for (const seed of ['A', 'B', 'C', 'D', 'E']) { const q = chooseNimbusFind(fresh(seed)); assert.ok(q && q.state === 'waiting'); assert.deepEqual(chooseNimbusFind(fresh(seed)), q, 'the same seed, the same site'); }
  const s = fresh('SKIP'), c0 = nimbusFindCandidate(s.seed, 0); s.explored = { [`${c0.rx},${c0.ry}`]: true }; const q = chooseNimbusFind(s); assert.ok(q.i > 0); assert.equal(s.explored[`${q.rx},${q.ry}`], undefined);
  // no other find's roll moves: their keys are their own
  for (const f of ['injector-find', 'architects-compass-find', 'greatbow-find', 'strider-rig', 'benders-gourd']) assert.doesNotMatch(readFileSync(`src/${f}.ts`, 'utf8'), /nimbus-find:v1/);
});

test('laid only on first sight (ground already seen passes it on), one object, no tile edited; scented one section out', () => {
  const s = fresh('LAY'), q = chooseNimbusFind(s), i0 = q.i;
  assert.equal(layNimbusFind(flat(), s, q.rx, q.ry, false), null, 'ground already seen never gains it'); assert.equal(s.nimbus.find.i, i0 + 1, 'it passes on to the next candidate');
  const t = s.nimbus.find, map: any = flat(), tiles = JSON.stringify(map.tiles), objs = JSON.stringify(map.objects), o: any = layNimbusFind(map, s, t.rx, t.ry, true);
  assert.equal(o.kind, 'nimbusRest'); assert.deepEqual(o.actions, ['open']); assert.equal(JSON.stringify(map.tiles), tiles, 'no tile edited'); assert.equal(JSON.stringify(map.objects.slice(0, -1)), objs, 'appended last, nothing moved');
  assert.equal(layNimbusFind(map, s, t.rx, t.ry, true), null, 'one only'); assert.equal(layNimbusFind(flat(), s, t.rx + 1, t.ry, true), null, 'only on its own section');
  const again: any = flat(); assert.deepEqual(layNimbusFind(again, s, t.rx, t.ry, false), o, 'a placed rest is laid again where it was, seen or not');
  assert.match(nimbusScent(s, t.rx - 1, t.ry) || '', /east, one section/); assert.equal(nimbusScent(s, t.rx + 3, t.ry), null); assert.equal(nimbusScent(s, t.rx, t.ry), null);
});

test('existing ground is unchanged: sections load byte-identically with the find on or off, and an explored section never gains it', () => {
  const run = (findOn: boolean) => { const s = fresh('WORLD-SAME'); if (!findOn) s.nimbus = { v: 1, owned: true, ride: true, find: null }; const g: any = new Game(s, 0); const out: any = {};
    for (const [rx, ry] of [[0, 0], [1, 0], [0, 1], [-2, 3], [5, -4]]) { g.rx = rx; g.ry = ry; g.loadArea('overworld', false); out[`${rx},${ry}`] = JSON.stringify({ tiles: g.map.tiles, objects: g.map.objects }); }
    return { out, s }; };
  const on = run(true), off = run(false); assert.deepEqual(on.out, off.out, 'the find touches no section but its own');
  // its own section, once seen without it (an atlas entry): it passes on and nothing is laid
  const s = fresh('SEEN'), q = chooseNimbusFind(s); s.atlas = { ...(s.atlas || {}), [`${q.rx},${q.ry}`]: { seen: true } }; const g: any = new Game(s, 0); g.rx = q.rx; g.ry = q.ry; g.loadArea('overworld', false);
  assert.ok(!g.map.objects.some((o: any) => o.kind === 'nimbusRest'), 'seen ground never gains it'); assert.notDeepEqual([s.nimbus.find.rx, s.nimbus.find.ry], [q.rx, q.ry]);
  // first sight: it is laid as the section's last object
  const t = fresh('FIRST'), p = chooseNimbusFind(t), h: any = new Game(t, 0); h.rx = p.rx; h.ry = p.ry; h.loadArea('overworld', false);
  const rest = h.map.objects.find((o: any) => o.kind === 'nimbusRest'); if (rest) assert.equal(h.map.objects.at(-1), rest); else assert.notEqual(t.nimbus.find.i, p.i, 'a section that cannot host it passes it on');
});

test('stepping onto the cloud makes it hers for good, riding; the toggle sets it aside and back; the rest stays empty', () => {
  const s = fresh('TAKE'), { o } = laid(s); assert.equal(nimbusOwned(s), false); assert.equal(nimbusHeld(s), false); assert.equal(ownershipV0(s)['utility:nimbus'], 'locked');
  const r = openNimbusRest(s, o); assert.equal(r.first, true); assert.match(r.message, /yours/); assert.ok(nimbusOwned(s)); assert.ok(nimbusHeld(s)); assert.equal(ownershipV0(s)['utility:nimbus'], 'owned');
  assert.equal(o.kind, 'nimbusRestEmpty'); assert.deepEqual(o.actions, []); assert.equal(openNimbusRest(s, o).first, false, 'once');
  assert.equal(openNimbusRest(s, { ...o, kind: 'nimbusRest', x: o.x + 1 }).ok, false, 'only its own object');
  const map: any = flat(); assert.equal(layNimbusFind(map, s, s.nimbus.find.rx, s.nimbus.find.ry, false).kind, 'nimbusRestEmpty', 'laid again empty');
  assert.ok(setNimbusRide(s, false).ok); assert.equal(nimbusHeld(s), false); assert.ok(nimbusOwned(s), 'still owned'); assert.ok(setNimbusRide(s, true).ok); assert.ok(nimbusHeld(s));
  // through the Game: interacting takes it, writes the Journal once
  const t = fresh('A'), q = chooseNimbusFind(t), g: any = new Game(t, 0); g.rx = q.rx; g.ry = q.ry; g.loadArea('overworld', false);
  const ob = g.map.objects.find((x: any) => x.kind === 'nimbusRest'); assert.ok(ob, 'laid on first sight'); Object.assign(g.player, { x: ob.x, y: ob.y + .6 });
  const out = g.interact('open', ob.id); assert.equal(out.first, true, out.message); assert.ok(nimbusHeld(t)); assert.match(g.message, /yours/); assert.ok(JSON.stringify(t.journal || t.lore || {}).length > 0);
});

test('the lead: once, a rumour within 8 sections (never at the scent), an area not a pin, gone once found', () => {
  const s = fresh('LEAD'), q = chooseNimbusFind(s);
  assert.equal(nimbusLead(s, q.rx + 20, q.ry), null, 'too far'); assert.equal(nimbusLead(s, q.rx + 1, q.ry), null, 'the scent tells it there');
  const L = nimbusLead(s, q.rx - 6, q.ry); assert.ok(L); assert.equal(L.kind, 'nimbus'); assert.match(L.text, /east, about 6 sections off/); assert.deepEqual([L.rx, L.ry], [q.rx, q.ry]);
  recordRumour(s, L, 'nimbus-rest'); assert.equal(nimbusLead(s, q.rx - 5, q.ry), null, 'told once'); assert.ok(liveRumours(s).some((r: any) => r.id === L.id));
  const z = rumourZone(s, L); assert.ok(z && z.r >= 2 && z.site, 'an area'); assert.ok(rumourLeads(s).some((r: any) => r.id === L.id && r.zone));
  const { o } = laid(s); openNimbusRest(s, o); assert.equal(nimbusLeadLive(s, L), false); assert.ok(!liveRumours(s).some((r: any) => r.id === L.id), 'gone once found');
});

test('saves: additive at schema 14; release 1326\'s Lattice key converts to owned (never erroring); unknown fields kept; a waiting site survives a round trip', () => {
  const a = fresh(); assert.deepEqual(a.nimbus, { v: 1, owned: false, ride: true, find: null }); assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(a))).nimbus, a.nimbus);
  assert.ok(RETIRED_PASSIVES.includes(NIMBUS.key));
  const old: any = JSON.parse(JSON.stringify(fresh('OLD-LATTICE'))); delete old.nimbus; old.lattice = { ...(old.lattice || {}), passives: [NIMBUS.key, 'field:sanctum'], mystery: 1 };
  const m: any = migrateSave(old); assert.equal(m.nimbus.owned, true); assert.equal(m.nimbus.ride, true); assert.deepEqual(m.lattice.passives, ['field:sanctum'], 'its slot freed'); assert.equal(m.lattice.mystery, 1); assert.equal(chooseNimbusFind(m), null, 'no site for a journey that owns it');
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).nimbus, m.nimbus, 'stable');
  for (const junk of [null, 7, 'x', [], { owned: 'yes', ride: 0, find: { rx: 'a' } }, { find: { i: 1, rx: 2, ry: 3, state: 'odd' } }]) { const j: any = JSON.parse(JSON.stringify(fresh('JUNK'))); j.nimbus = junk; const n = migrateSave(j).nimbus; assert.equal(n.v, 1); assert.equal(typeof n.owned, 'boolean'); assert.equal(n.find, null); }
  const k: any = JSON.parse(JSON.stringify(fresh('KEEP'))); k.nimbus.future = { a: 1 }; assert.deepEqual(migrateSave(k).nimbus.future, { a: 1 });
  // exact resume: the waiting site and its place, and the toggle, through the real save path
  const s = fresh('RESUME'), { o } = laid(s); void o; s.nimbus.ride = false; const g: any = new Game(s, 0); const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(1000)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error); assert.deepEqual(v.save.nimbus, s.nimbus);
  const owned = fresh('RESUME-OWNED'); ensureNimbus(owned).owned = true; const h: any = new Game(owned, 0); const sv = splitSnapshot(snapshotSave(h.exportSnapshot(1000))); assert.equal(validateJourney(assembleSave(structuredClone(sv.main), new Map(structuredClone(sv.puts)))).save.nimbus.owned, true);
});

test('the rest: an original look in both views, bounded, a Close View prop; the progression row says where', () => {
  for (const k of ['nimbusRest', 'nimbusRestEmpty']) { assert.ok(NIMBUS_TRIANGLES[k] > 0 && NIMBUS_TRIANGLES[k] <= 256, `${k}: ${NIMBUS_TRIANGLES[k]}`); assert.equal(CLOSE_VIEW_EFFECT_MODELS[k], NIMBUS_MODELS[k]); assert.equal(CLOSE_VIEW_PROPS.objects[k], k); }
  assert.deepEqual([...CLOSE_VIEW_PROPS.glow.nimbusRest], [...REST.glow]);
  let calls = 0; const rec: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : (...a: any[]) => { calls++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), String(k)); }, set: (o: any, k, v) => { o[k] = v; return true; } });
  drawNimbusRest(rec, { x: 5, y: 5, state: 'closed' }, 40, 1234, false); drawNimbusRest(rec, { x: 5, y: 5, state: 'opened' }, 40, 1234, true); assert.ok(calls > 10);
  const row = ROW_BY_ID['utility:nimbus']; assert.match(row.v0.how, /24 to 38 sections/); assert.equal(row.group, 'traversal');
  const src = readFileSync('src/nimbus-find.ts', 'utf8'); assert.doesNotMatch(src, /localStorage|indexedDB|persistence\.ts|proving-ground/);
  for (const t of [NIMBUS_FIND.name, NIMBUS_FIND.lead.line('east', 5), nimbusScent({ nimbus: { find: { state: 'waiting', rx: 1, ry: 0 } } }, 0, 0)]) assert.ok(!/\b(claude|opus|sonnet|haiku|fable|gpt)\b|gold/i.test(String(t)));
});
