// The Injector's own find (injector-find.ts, Tim 2026-12-18): an overturned infirmary cart, one a world on unexplored ground, never
// beside the reliquary; the reliquary now gives the Blade alone; saves from before the split keep what they had; each find
// leaves a lead to the other while that one waits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { isInjector, isTrephiningBlade } from '../src/items.ts';
import { BLADE_FIND, bladeFindCandidate, chooseBladeFind, layBladeFind, openBladeShrine, forgeInjector, bladeRecipeOpen } from '../src/trephining-blade-find.ts';
import { INJECTOR_FIND, PAIR_LEADS, injectorFindCandidate, chooseInjectorFind, layInjectorFind, injectorScent, openInjectorCart, injectorRecipeOpen, leadAfterBlade, leadAfterInjector, pairLeadLive } from '../src/injector-find.ts';
import { recordRumour, liveRumours, rumourZone, rumourLeads } from '../src/leads.ts';
import { INJECTOR_CART_MODEL, BLADE_SHRINE_MODEL, meshTriangles, drawInjectorCart, drawInjectorCartIcon } from '../src/trephining-blade-view.ts';
import { CLOSE_VIEW_PROPS } from '../src/close-view.ts';
import { ROW_BY_ID, howTo } from '../src/progression.ts';

const flat = () => ({ width: 32, height: 32, entry: { x: 4, y: 4 }, objects: [{ id: 'kept', kind: 'chest', x: 8, y: 8 }],
  tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) });
const fresh = (seed = 'INJ') => { const s: any = freshSave(); s.seed = seed; return s; };
const cheb = (a: any, b: any) => Math.max(Math.abs(a.rx - b.rx), Math.abs(a.ry - b.ry));
const take = (save: any) => { const got: any[] = []; return { got, store: (it: any) => { got.push(it); return true; } }; };
function laidCart(save: any) { const f = chooseInjectorFind(save), map: any = flat(); return layInjectorFind(map, save, f.rx, f.ry, true); }
function laidShrine(save: any) { const f = chooseBladeFind(save), map: any = flat(); return layBladeFind(map, save, f.rx, f.ry, true); }

test('its own versioned stream on its own ring; never within `apart` of the reliquary; the reliquary\'s own roll unmoved', () => {
  assert.equal(INJECTOR_FIND.key, 'injector-find:v1'); assert.notEqual(INJECTOR_FIND.key, BLADE_FIND.key);
  for (let i = 0; i < 200; i++) { const a = injectorFindCandidate('INJ-RING', i), d = Math.abs(a.rx) + Math.abs(a.ry); assert.deepEqual(a, injectorFindCandidate('INJ-RING', i)); assert.ok(d >= INJECTOR_FIND.ring.min && d <= INJECTOR_FIND.ring.max); }
  for (const seed of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']) {
    const s = fresh(seed), before = structuredClone(chooseBladeFind(fresh(seed))); const q = chooseInjectorFind(s);
    assert.ok(q && q.state === 'waiting'); assert.ok(cheb(q, s.trephiningBlade.find) >= INJECTOR_FIND.apart, `${seed}: ${cheb(q, s.trephiningBlade.find)} apart`);
    assert.deepEqual(s.trephiningBlade.find, before, 'the reliquary is chosen exactly as before'); assert.deepEqual(chooseInjectorFind(fresh(seed)), q, 'deterministic');
    const c = bladeFindCandidate(seed, s.trephiningBlade.find.i); assert.deepEqual([c.rx, c.ry], [s.trephiningBlade.find.rx, s.trephiningBlade.find.ry]);
  }
});

test('laid once on first sight of unexplored ground only, scented one section out, taken once, then forged', () => {
  const s = fresh('INJ-LAY'), first = injectorFindCandidate(s.seed, 0); s.explored = { [`${first.rx},${first.ry}`]: true };
  const q = chooseInjectorFind(s); assert.equal(s.explored[`${q.rx},${q.ry}`], undefined);
  assert.equal(layInjectorFind(flat(), s, q.rx, q.ry, false), null, 'ground already seen never gains it (it passes on)');
  const t = s.trephiningBlade.injectorFind, map: any = flat(), tiles = JSON.stringify(map.tiles), o: any = layInjectorFind(map, s, t.rx, t.ry, true);
  assert.equal(o.kind, 'injectorCart'); assert.equal(JSON.stringify(map.tiles), tiles, 'no tile edited'); assert.equal(layInjectorFind(map, s, t.rx, t.ry, true), null, 'one only');
  assert.match(injectorScent(s, t.rx - 1, t.ry) || '', /east/); assert.equal(injectorScent(s, t.rx + 3, t.ry), null);
  assert.equal(injectorRecipeOpen(s), false); s.materials = { cinderIron: 100, lumenDust: 100 }; assert.equal(forgeInjector(s, () => true).ok, false);
  const { got, store } = take(s); const r = openInjectorCart(s, o, store); assert.equal(r.first, true); assert.equal(got.length, 1); assert.ok(isInjector(got[0])); assert.ok(!got.some(isTrephiningBlade), 'the cart gives the Injector alone');
  assert.equal(openInjectorCart(s, o, store).first, false); assert.equal(got.length, 1, 'taken once');
  assert.equal(injectorRecipeOpen(s), true); assert.equal(bladeRecipeOpen(s), false); assert.equal(forgeInjector(s, () => true).ok, true);
  assert.equal(openInjectorCart(s, { ...o, x: o.x + 1 }, store).ok, false, 'only its own object');
});

test('saves: a fresh save; a save whose reliquary gave both before the split; a save with the reliquary placed but not found', () => {
  // fresh: nothing held, both sites to come
  const a = fresh(); assert.equal(a.trephiningBlade.injectorUnlocked, false); assert.equal(a.trephiningBlade.injectorFind, null);
  const ma = migrateSave(JSON.parse(JSON.stringify(a))); assert.deepEqual(ma.trephiningBlade, a.trephiningBlade);
  // both granted before the split: keeps both recipes, never gets a cart, unknown fields kept
  const old: any = fresh('OLD-BOTH'); chooseBladeFind(old); const raw = JSON.parse(JSON.stringify(old)); delete raw.trephiningBlade.injectorUnlocked; delete raw.trephiningBlade.injectorFind;
  raw.trephiningBlade.unlocked = true; raw.trephiningBlade.find.state = 'opened'; raw.trephiningBlade.find.x = 5; raw.trephiningBlade.find.y = 6; raw.trephiningBlade.injectorForged = 2; raw.trephiningBlade.mystery = 'kept';
  const mb = migrateSave(raw); assert.equal(mb.trephiningBlade.injectorUnlocked, true); assert.equal(injectorRecipeOpen(mb), true); assert.equal(bladeRecipeOpen(mb), true);
  assert.equal(mb.trephiningBlade.injectorForged, 2); assert.equal(mb.trephiningBlade.mystery, 'kept'); assert.equal(chooseInjectorFind(mb), null, 'no cart for a journey that holds the Injector');
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(mb))).trephiningBlade, mb.trephiningBlade, 'stable');
  // reliquary placed, not found: it stays where it was and gives the Blade alone; the cart is chosen on unexplored ground
  const c: any = fresh('OLD-PLACED'); const f = chooseBladeFind(c); f.x = 9; f.y = 9; f.place = 2; const rc = JSON.parse(JSON.stringify(c)); delete rc.trephiningBlade.injectorUnlocked; delete rc.trephiningBlade.injectorFind;
  rc.explored = { '1,1': true }; const mc = migrateSave(rc); assert.deepEqual(mc.trephiningBlade.find, rc.trephiningBlade.find, 'the reliquary is not moved'); assert.equal(mc.trephiningBlade.injectorUnlocked, false);
  const q = chooseInjectorFind(mc); assert.ok(q && q.state === 'waiting' && !mc.explored[`${q.rx},${q.ry}`]); assert.ok(cheb(q, mc.trephiningBlade.find) >= INJECTOR_FIND.apart);
  const map: any = flat(); const o: any = layBladeFind(map, mc, f.rx, f.ry, false); assert.ok(o, 'a placed reliquary is laid again'); const { got, store } = take(mc);
  assert.equal(openBladeShrine(mc, o, store).first, true); assert.deepEqual(got.map((x) => isTrephiningBlade(x)), [true], 'the Blade alone'); assert.equal(injectorRecipeOpen(mc), false);
  const cart: any = laidCart(mc); assert.ok(cart); assert.equal(openInjectorCart(mc, cart, store).first, true); assert.equal(injectorRecipeOpen(mc), true);
  // exact resume: a waiting cart and its place survive a save round trip
  const d: any = fresh('RESUME'); laidCart(d); const md = migrateSave(JSON.parse(JSON.stringify(d))); assert.deepEqual(md.trephiningBlade.injectorFind, d.trephiningBlade.injectorFind);
});

test('each find leads to the other while it waits (both directions); no lead once the other is held', () => {
  // the Blade first: a lead toward the cart
  const s: any = fresh('PAIR-1'), o: any = laidShrine(s); const { store } = take(s); openBladeShrine(s, o, store);
  const L = leadAfterBlade(s, s.trephiningBlade.find.rx, s.trephiningBlade.find.ry); assert.ok(L); assert.equal(L.kind, PAIR_LEADS.kind); assert.equal(L.rx, s.trephiningBlade.injectorFind.rx); assert.equal(L.ry, s.trephiningBlade.injectorFind.ry);
  assert.match(L.text, /sections off/); assert.deepEqual(leadAfterBlade(s, s.trephiningBlade.find.rx, s.trephiningBlade.find.ry), L, 'deterministic');
  recordRumour(s, L, 'blade-shrine'); assert.ok(liveRumours(s).some((r: any) => r.id === L.id)); assert.ok(rumourZone(s, L), 'a hint area, not a pin'); assert.ok(rumourLeads(s).some((r: any) => r.id === L.id));
  const saved = migrateSave(JSON.parse(JSON.stringify(s))); assert.ok(liveRumours(saved).some((r: any) => r.id === L.id), 'saved with the leads');
  const cart: any = laidCart(s); openInjectorCart(s, cart, store); assert.equal(pairLeadLive(s, L), false); assert.ok(!liveRumours(s).some((r: any) => r.id === L.id), 'gone once taken');
  assert.equal(leadAfterInjector(s, 0, 0), null, 'no lead: the Blade is held');
  // the Injector first: a lead toward the reliquary
  const t: any = fresh('PAIR-2'), c2: any = laidCart(t); openInjectorCart(t, c2, store);
  const M = leadAfterInjector(t, t.trephiningBlade.injectorFind.rx, t.trephiningBlade.injectorFind.ry); assert.ok(M); assert.equal(M.rx, t.trephiningBlade.find.rx); assert.equal(M.field, 'blade'); assert.equal(pairLeadLive(t, M), true);
  const sh: any = laidShrine(t); openBladeShrine(t, sh, store); assert.equal(pairLeadLive(t, M), false); assert.equal(leadAfterBlade(t, 0, 0), null, 'no lead: the Injector is held');
  // a journey that got both from the reliquary before the split: no lead either way
  const u: any = fresh('PAIR-3'); u.trephiningBlade.unlocked = true; u.trephiningBlade.injectorUnlocked = true; assert.equal(leadAfterBlade(u, 0, 0), null); assert.equal(leadAfterInjector(u, 0, 0), null);
});

test('views and text: the cart in both views (distinct from the reliquary), its icon, and where each item is found', () => {
  assert.ok(meshTriangles(INJECTOR_CART_MODEL) <= 256, 'one actor slot'); for (const q of INJECTOR_CART_MODEL) assert.ok(q.mesh.every(Number.isFinite));
  assert.notEqual(meshTriangles(INJECTOR_CART_MODEL), meshTriangles(BLADE_SHRINE_MODEL)); assert.equal(CLOSE_VIEW_PROPS.objects.injectorCart, 'injectorCart'); assert.ok(CLOSE_VIEW_PROPS.glow.injectorCart);
  const ctx: any = new Proxy({}, { get: (t: any, k) => (k in t ? t[k] : () => {}), set: (t: any, k, v) => { t[k] = v; return true; } });
  for (const state of ['closed', 'opened']) drawInjectorCart(ctx, { x: 3, y: 4, state }, 32); drawInjectorCartIcon(ctx, 16, 16, 24);
  assert.match(howTo(ROW_BY_ID['gear:injector']).obtained, /infirmary cart/); assert.doesNotMatch(ROW_BY_ID['gear:injector'].hint + JSON.stringify(ROW_BY_ID['gear:injector']), /Found with the Trephining Blade/);
  assert.match(JSON.stringify(ROW_BY_ID['gear:trephining-blade']), /reliquary/);
});
