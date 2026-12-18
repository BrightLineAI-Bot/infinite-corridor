// MOUTH v4 (Tim, 2026-12-18): when the Listener's Mouth moves it goes out from the journey's settled territory, the densest
// explored ground and the ring around it where at least three in five land sections are explored, toward the ring's thinnest
// arc, as far again as v3 always walked (far-array.ts mouthTerritory, mouthCoordinateV4). Pinned per journey by
// relayNetwork.mouthRule; v3 is kept byte for byte. The Atlas shows the territory only when its Territory button is on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mouthTerritory, mouthCoordinateV4, mouthCoordinateV3, mouthHost, ensureMouthRule, territoryCaption, MOUTH_V4, MOUTH_V3, MOUTH_RULE, listenerFelled } from '../src/far-array.ts';
import { commitRelayNode, ensureRelayNetwork, RELAY_TARGET } from '../src/relay-network.ts';
import { openSeaSection, castleSection } from '../src/landscape.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { mainSource } from './main-source.ts';

const reload = (s) => migrateSave(JSON.parse(JSON.stringify(s)));
const nearOf = (m) => Math.min(MOUTH_V4.nearCap, MOUTH_V4.near + MOUTH_V4.farther * Math.max(0, m));
const cheb = (a, b) => Math.max(Math.abs(a.rx - b.rx), Math.abs(a.ry - b.ry));
const sectorOf = (from, to) => { const t = Math.atan2(to.ry - from.ry, to.rx - from.rx), u = t < 0 ? t + Math.PI * 2 : t; return Math.floor(u / (Math.PI * 2 / MOUTH_V4.sectors)) % MOUTH_V4.sectors; };
function journey(seed) { const s = freshSave(); s.seed = seed; s.explored = {}; return s; }
function disc(s, cx, cy, R, keep = () => true) { for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) if (Math.hypot(x - cx, y - cy) <= R && keep(x, y)) s.explored[`${x},${y}`] = true; return s; }
let n = 0;
const answer = (s) => commitRelayNode(s, { areaId: `dungeon:${s.seed}:g1:${n++ % 300}:${21 + Math.floor(n / 300)}:mt` }, n % 3 ? 'restore' : 'sever', { guardianDefeated: true });
const relays = (s, k) => { let last = null; for (let i = 0; i < k; i++) last = answer(s); return last; };

test('the data table: v3 distances reused, the rule version, and v3 regenerates byte for byte', () => {
  assert.equal(MOUTH_RULE.version, 5); // MOUTH v5 (tests/mouth-within.test.ts) is current; v4 is kept for journeys at 4
  for (const k of ['near', 'farther', 'nearCap', 'spread', 'minStep', 'ground']) assert.equal(MOUTH_V4[k], MOUTH_V3[k], `${k} is v3's`);
  assert.deepEqual(MOUTH_V3, { near: 40, spread: 23, farther: 4, nearCap: 120, minStep: 20, tries: 48, ground: 29 });
  assert.ok(MOUTH_V4.fill > .5 && MOUTH_V4.fill < .7 && MOUTH_V4.sampleCap <= 4000 && MOUTH_V4.rays >= MOUTH_V4.sectors);
  const out = []; for (const seed of ['VTHREE', 'Q', 'TERR']) { let prev = { rx: 50, ry: 46 }; const seen = [prev]; for (let k = 1; k <= 6; k++) { const a = mouthCoordinateV3(seed, k, prev, seen); out.push(a); seen.push(a); prev = a; } }
  assert.equal(JSON.stringify(out), '[{"rx":-62,"ry":-64},{"rx":56,"ry":-66},{"rx":-60,"ry":-58},{"rx":-72,"ry":57},{"rx":-76,"ry":-70},{"rx":71,"ry":-78},{"rx":-56,"ry":-51},{"rx":55,"ry":-51},{"rx":-70,"ry":-74},{"rx":-76,"ry":-58},{"rx":-71,"ry":75},{"rx":69,"ry":79},{"rx":-55,"ry":-66},{"rx":55,"ry":58},{"rx":-66,"ry":-61},{"rx":63,"ry":73},{"rx":-81,"ry":-70},{"rx":69,"ry":-64}]', 'values from release 1318');
});

test('versioning: a new network takes v4, an old journey switches on load without its Mouth moving, a v3 pin keeps v3', () => {
  n = 0; const s = journey('VFOUR'); disc(s, 0, 0, 12); relays(s, RELAY_TARGET);
  assert.equal(s.relayNetwork.mouthRule, MOUTH_RULE.version, 'a network made now');
  assert.equal(freshSave().relayNetwork, undefined, 'a fresh journey has no network until relays answer');
  const old = JSON.parse(JSON.stringify(s)); delete old.relayNetwork.mouthRule;
  const c = { ...old.relayNetwork.coordinate }, up = reload(old);
  assert.equal(up.relayNetwork.mouthRule, MOUTH_RULE.version, 'switched on load'); assert.deepEqual(up.relayNetwork.coordinate, c, 'the current Mouth stays');
  assert.equal(up.farArray.moveAt, old.farArray.moveAt, 'and so does when it next moves');
  const pinned = JSON.parse(JSON.stringify(s)); pinned.relayNetwork.mouthRule = 3; assert.equal(reload(pinned).relayNetwork.mouthRule, 3, 'a v3 pin is kept');
  const odd = JSON.parse(JSON.stringify(s)); odd.relayNetwork.mouthRule = 'x'; odd.relayNetwork.someFutureField = 7; const o2 = reload(odd);
  assert.equal(o2.relayNetwork.mouthRule, MOUTH_RULE.version); assert.equal(o2.relayNetwork.someFutureField, 7, 'unknown fields kept');
  assert.equal(ensureMouthRule(freshSave()).relayNetwork, undefined, 'never makes a network');
  // The v3-pinned journey moves exactly where v3 says; the v4 one by its territory.
  const p = reload(pinned), q = reload(s); q.relayNetwork.mouthRule = 4; /* a journey at 4 (MOUTH v5 moves it to 5 on load) */ const avoidOf = (j) => [...(j.relayNetwork.pastMouths || []), j.relayNetwork.coordinate, ...(j.hometowns?.towns || [])];
  const v3want = mouthCoordinateV3(p.seed, 1, p.relayNetwork.coordinate, avoidOf(p)), v4want = mouthCoordinateV4(q, 1, q.relayNetwork.coordinate, avoidOf(q));
  n = 500; relays(p, 5); n = 500; relays(q, 5);
  assert.equal(p.farArray.mouth, 1); assert.deepEqual(p.relayNetwork.coordinate, v3want, 'v3 pin');
  assert.equal(q.farArray.mouth, 1); assert.deepEqual(q.relayNetwork.coordinate, v4want, 'v4');
  assert.equal(p.relayNetwork.mouthTerritory, undefined, 'v3 records no territory');
  assert.deepEqual(q.relayNetwork.mouthTerritory.mouth, 1); assert.equal(q.relayNetwork.mouthTerritory.rule, 4);
});

test('the anchor: the densest ground, not the Refuge nor the plain centroid; one cluster and two', () => {
  // Dense ground away from the Refuge, with a thin trail home and a few far strays (which pull a centroid away).
  const s = journey('ANCHOR'); disc(s, 40, -30, 14); for (let k = 0; k <= 40; k++) s.explored[`${k},${-Math.round(k * .75)}`] = true;
  for (const [x, y] of [[-90, 80], [-95, 82], [-88, 79], [120, 120]]) s.explored[`${x},${y}`] = true;
  let t = mouthTerritory(s); assert.equal(t.anchors.length, 1); const a = t.anchors[0];
  assert.ok(Math.hypot(a.rx - 40, a.ry + 30) <= MOUTH_V4.cell * .75, `anchored at the dense ground: ${a.rx},${a.ry}`); assert.ok(a.host);
  // Two clusters: the heavier hosts; a lighter one hosts too once it holds secondMass sections, chosen by mass.
  const two = journey('TWO'); disc(two, 0, 0, 22); disc(two, 160, 20, 9); t = mouthTerritory(two);
  assert.equal(t.anchors.length, 2); assert.ok(Math.hypot(t.anchors[0].rx, t.anchors[0].ry) <= MOUTH_V4.cell * .75, 'within a grid cell of the middle'); assert.ok(t.anchors[0].mass > t.anchors[1].mass);
  assert.deepEqual(t.anchors.map((q) => q.host), [true, false], 'a small second cluster does not host');
  assert.equal(t.anchors[1].r, null, 'nor is its ring measured');
  disc(two, 160, 20, 19); t = mouthTerritory(two); assert.ok(t.anchors[1].mass >= MOUTH_V4.secondMass, `second cluster ${t.anchors[1].mass}`);
  assert.deepEqual(t.anchors.map((q) => q.host), [true, true], 'past the 1,000 mark it hosts too');
  const near = (c, q) => Math.hypot(c.rx - q.rx, c.ry - q.ry);
  let toSecond = 0; for (let m = 1; m <= 60; m++) { const h = mouthHost(two.seed, m, t), c = mouthCoordinateV4(two, m, null, [], t); if (h === t.anchors[1]) toSecond++;
    assert.ok(near(c, h) >= h.r + nearOf(m) - 1.5, 'out from its own host'); }
  const share = t.anchors[1].mass / (t.anchors[0].mass + t.anchors[1].mass);
  assert.ok(Math.abs(toSecond / 60 - share) < .2, `the second host takes a share by mass (${toSecond}/60, mass share ${share.toFixed(2)})`);
});

test('the settled ring: the largest radius at least three in five explored, open sea left out', () => {
  for (const R of [10, 25, 45]) {
    const s = disc(journey(`RING${R}`), 0, 0, R), { anchors: [a] } = mouthTerritory(s);
    assert.ok(a.r >= R - 2 && a.r <= Math.ceil(R / Math.sqrt(MOUTH_V4.fill)) + 3, `disc ${R}: ring ${a.r}`);
  }
  // Half explored evenly everywhere: below `fill`, so the ring stays small; the same ground fully explored rings wider.
  const half = disc(journey('HALF'), 0, 0, 30, (x, y) => (x + y) % 2 === 0), full = disc(journey('HALF'), 0, 0, 30);
  assert.ok(mouthTerritory(half).anchors[0].r < mouthTerritory(full).anchors[0].r);
  assert.equal(territoryCaption({ r: 31 }), 'Settled · 31 sections');
});

test('placement: out from the ring by v3 distances, in the thinnest sector, never nearer than v3 allows', () => {
  // A settled disc, then a further annulus explored everywhere but one sector: that sector is the thinnest and the Mouth goes there.
  for (const [seed, gap] of [['THIN', 5], ['THIN2', 2], ['THIN3', 7]]) {
    const s = disc(journey(seed), 0, 0, 24); const lo = (gap * Math.PI * 2) / 8, hi = ((gap + 1) * Math.PI * 2) / 8;
    disc(s, 0, 0, 40, (x, y) => { const t = Math.atan2(y, x), u = t < 0 ? t + Math.PI * 2 : t; return !(u >= lo && u < hi); });
    const t = mouthTerritory(s), a = t.anchors[0], lowest = a.cov.indexOf(Math.min(...a.cov.filter((v) => v != null)));
    assert.equal(lowest, gap, `${seed}: sector ${gap} reads thinnest (${a.cov})`);
    const c = mouthCoordinateV4(s, 2, { rx: 0, ry: 0 }, [], t);
    assert.equal(sectorOf(a, c), gap, `${seed}: the Mouth ${c.rx},${c.ry} stands in the thinnest sector`);
  }
  for (const seed of ['BAND', 'CORRIDOR-MUHAPQHU', 'Q']) {
    const s = disc(journey(seed), 3, -2, 20); const t = mouthTerritory(s), a = t.anchors[0];
    for (let m = 0; m <= 26; m += 2) {
      const c = mouthCoordinateV4(s, m, null, [], t), d = Math.hypot(c.rx - a.rx, c.ry - a.ry), nm = nearOf(m);
      assert.ok(cheb(c, a) >= nm, `${seed} Mouth ${m}: Chebyshev ${cheb(c, a)} >= ${nm}`);
      assert.ok(d >= a.r + nm - 1.5, `${seed} Mouth ${m}: ${d.toFixed(1)} from the anchor, ring ${a.r}`);
      assert.ok(d <= (a.r + nm + MOUTH_V4.spread) * Math.SQRT2 + 2, `${seed} Mouth ${m}: not beyond the band (${d.toFixed(1)})`);
    }
  }
});

test('exclusions: open sea, castles, Ember Refuge, old Mouths, towns and minStep from the Mouth it left', () => {
  for (const seed of ['EXA', 'EXB', 'EXC', 'EXD']) {
    const s = disc(journey(seed), 0, 0, 16); const t = mouthTerritory(s); let prev = { rx: 50, ry: 46 }; const seen = [prev, { rx: 0, ry: 0 }];
    for (let m = 1; m <= 12; m++) {
      const c = mouthCoordinateV4(s, m, prev, seen, t);
      assert.equal(openSeaSection(seed, c.rx, c.ry, MOUTH_V4.ground), false, 'not open sea'); assert.equal(castleSection(seed, c.rx, c.ry), false, 'not a castle');
      assert.ok(Math.abs(c.rx) + Math.abs(c.ry) > MOUTH_V4.refugeClear, 'not on Ember Refuge');
      assert.ok(!seen.some((q) => q.rx === c.rx && q.ry === c.ry), 'not an old Mouth or a town');
      assert.ok(Math.abs(c.rx - prev.rx) + Math.abs(c.ry - prev.ry) >= MOUTH_V4.minStep, 'a real move');
      seen.push(c); prev = c;
    }
  }
  // A place that would be chosen is refused once it is a town, and once it is too near the Mouth left.
  const s = disc(journey('EXE'), 0, 0, 16), t = mouthTerritory(s), c = mouthCoordinateV4(s, 3, null, [], t);
  assert.notDeepEqual(mouthCoordinateV4(s, 3, null, [c], t), c, 'a town there');
  assert.notDeepEqual(mouthCoordinateV4(s, 3, { rx: c.rx + 3, ry: c.ry }, [], t), c, 'too near the Mouth it left');
});

test('determinism and exact resume: the Mouth is fixed when it moves; reloads and later exploring never move it', () => {
  n = 0; const a = disc(journey('TWINS'), 5, 5, 18), b = disc(journey('TWINS'), 5, 5, 18);
  relays(a, RELAY_TARGET); n = 0; relays(b, RELAY_TARGET);
  n = 100; relays(a, 5); n = 100; relays(b, 5);
  assert.deepEqual(a.relayNetwork.coordinate, b.relayNetwork.coordinate, 'same seed, same ground, same Mouth');
  // Round trip: reload between moves gives the same Mouths as playing straight through.
  const straight = JSON.parse(JSON.stringify(a)); let r = reload(a);
  const placed = { ...r.relayNetwork.coordinate }; assert.deepEqual(placed, a.relayNetwork.coordinate);
  disc(r, -60, 40, 6); r = reload(r); assert.deepEqual(r.relayNetwork.coordinate, placed, 'exploring more and reloading does not move it');
  disc(straight, -60, 40, 6);
  n = 200; relays(r, 5); n = 200; relays(straight, 5); r = reload(r);
  assert.deepEqual(r.relayNetwork.coordinate, straight.relayNetwork.coordinate, 'the next move is the same with or without a reload');
  assert.deepEqual(r.relayNetwork.pastMouths, straight.relayNetwork.pastMouths);
  // A felled Listener between moves changes nothing about where the Mouth stands.
  const before = { ...r.relayNetwork.coordinate }; listenerFelled(r); assert.deepEqual(reload(r).relayNetwork.coordinate, before);
});

test("Tim's kind of journey: loaded unpinned, the Mouth he is walking to stays and the next one comes from his territory", () => {
  n = 0; const s = journey('CORRIDOR-MUHAPQHU'); disc(s, 0, 0, 9); disc(s, 30, -20, 6); for (let k = 0; k < 60; k++) s.explored[`${k},${-k % 7}`] = true;
  relays(s, RELAY_TARGET); delete s.relayNetwork.mouthRule; const c0 = { ...s.relayNetwork.coordinate };
  const r = reload(s); assert.equal(r.relayNetwork.mouthRule, MOUTH_RULE.version); assert.deepEqual(r.relayNetwork.coordinate, c0);
  r.relayNetwork.mouthRule = 4; // the v4 rule, as it placed this journey's Mouths before MOUTH v5
  n = 300; relays(r, 4); assert.deepEqual(r.relayNetwork.coordinate, c0, 'not before its move');
  const t = mouthTerritory(r), want = mouthCoordinateV4(r, 1, c0, [c0, ...(r.hometowns?.towns || [])], t); answer(r);
  assert.deepEqual(r.relayNetwork.coordinate, want); assert.deepEqual(r.relayNetwork.pastMouths.at(-1), { ...c0, felled: false });
  assert.ok(cheb(want, t.anchors[0]) >= nearOf(1));
});

test('performance: tens of thousands of explored sections stay bounded', () => {
  const s = journey('HUGE'), h = (x, y) => (Math.imul(x, 2654435761) ^ Math.imul(y, 40503)) >>> 0;
  for (let y = -110; y <= 110; y++) for (let x = -110; x <= 110; x++) if (Math.hypot(x, y) <= 110 && h(x, y) % 5) s.explored[`${x},${y}`] = true;
  disc(s, 300, 10, 19);
  const count = Object.keys(s.explored).length; assert.ok(count > 30000, `${count} sections`);
  const t0 = performance.now(), t = mouthTerritory(s), t1 = performance.now(), c = mouthCoordinateV4(s, 6, { rx: 50, ry: 46 }, [], t), t2 = performance.now();
  const hosts = t.anchors.filter((a) => a.host).length;
  assert.equal(hosts, 2); assert.ok(t.samples <= hosts * (MOUTH_V4.sampleCap + MOUTH_V4.rays), `samples ${t.samples}`); assert.ok(t.seaChecks <= t.samples);
  assert.ok(t1 - t0 < 2500, `territory measured in ${(t1 - t0).toFixed(0)} ms`); assert.ok(t2 - t1 < 1500, `placed in ${(t2 - t1).toFixed(0)} ms`);
  assert.ok(Number.isInteger(c.rx) && Number.isInteger(c.ry));
  console.log(`# MOUTH v4 perf: ${count} explored, territory ${(t1 - t0).toFixed(0)} ms (${t.samples} samples, ${t.seaChecks} sea checks), placement ${(t2 - t1).toFixed(0)} ms`);
});

test('the Atlas Territory overlay is off by default, kept per device, and draws nothing when off; the Map key lists it', () => {
  const main = mainSource(), read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
  assert.match(main, /const land=uiButton\("Territory",\(\)=>\{setTerritoryOverlay\(!territoryOverlay\);renderAtlasLayerButtons\(\);drawMap\(\)\}\);land\.id="mapTerritory";[^\n]*land\.setAttribute\("aria-pressed",String\(territoryOverlay\)\);row\.append\(land\)/, 'its button in the layer row shows its state');
  assert.match(main, /let territoryOverlay=\(\(\)=>\{try\{return localStorage\.getItem\(ATLAS_TERRITORY_KEY\)==="1"\}catch\{return false\}\}\)\(\)/, 'off unless this device turned it on');
  assert.match(main, /function drawAtlasTerritory\(w,h,cell\)\{\s*if\(!territoryOverlay\)return;/, 'off: nothing measured or drawn');
  assert.equal((main.match(/drawAtlasTerritory\(w,h,cell\);/g) || []).length, 2, 'drawn in the section and the world view');
  assert.ok(!/ATLAS_LAYERS=\[[^\n]*territory/i.test(main), 'not one of the layers All on turns on');
  assert.match(main, /localStorage\.setItem\(ATLAS_TERRITORY_KEY,territoryOverlay\?"1":"0"\)/, 'kept per device');
  assert.match(read('../src/menu-journal.ts'), /\["territory","Territory \(Atlas button\)","Off until you turn it on\./);
});
