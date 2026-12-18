// MOUTH v5 (Tim, 2026-12-18, the second pass): the Mouth stands inside the settled territory, on land not yet explored, while
// enough of it is left; only once the inside is filled does it go out past the ring's edge. Its walk from the nearest activated
// Wayglass is at least `wayMin` and at most `wayMax` (aimed at `aimLo`..`aimHi`). Relaxed: sector, then inside, then v4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mouthTerritory, mouthPlanV5, mouthCoordinateV5, mouthCoordinateV4, activeWayglasses, ensureMouthRule, MOUTH_V5, MOUTH_V4, MOUTH_RULE } from '../src/far-array.ts';
import { commitRelayNode, RELAY_TARGET } from '../src/relay-network.ts';
import { openSeaSection, castleSection } from '../src/landscape.ts';
import { freshSave, migrateSave } from '../src/types.ts';

const reload = (s) => migrateSave(JSON.parse(JSON.stringify(s)));
const hsh = (x, y) => (Math.imul(x, 2654435761) ^ Math.imul(y, 40503)) >>> 0;
function journey(seed) { const s = freshSave(); s.seed = seed; s.explored = {}; return s; }
function disc(s, cx, cy, R, keep = () => true) { for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) if (Math.hypot(x - cx, y - cy) <= R && keep(x, y)) s.explored[`${x},${y}`] = true; return s; }
const share = (p) => (x, y) => hsh(x, y) % 100 < p;
function glasses(s, list) { for (const [x, y] of list) s.checkpoints[`${x},${y}`] = { rx: x, ry: y, x: 16, y: 16, name: `Wayglass ${x},${y}` }; return s; }
const walkOf = (s, p) => Math.min(...activeWayglasses(s).map((w) => Math.hypot(p.rx - w.rx, p.ry - w.ry)));
const sectorOf = (h, p) => { const t = Math.atan2(p.ry - h.ry, p.rx - h.rx), u = t < 0 ? t + Math.PI * 2 : t; return Math.floor(u / (Math.PI * 2) * MOUTH_V4.sectors) % MOUTH_V4.sectors; };
let n = 0;
const answer = (s) => commitRelayNode(s, { areaId: `dungeon:${s.seed}:g1:${n++ % 300}:${21 + Math.floor(n / 300)}:mw` }, n % 3 ? 'restore' : 'sever', { guardianDefeated: true });
const relays = (s, k) => { for (let i = 0; i < k; i++) answer(s); };
const avoidOf = (j) => [...(j.relayNetwork.pastMouths || []), j.relayNetwork.coordinate, ...(j.hometowns?.towns || [])];

test('the table, and the switch: journeys at 4 move to 5 on load without their Mouth moving; v4 is kept byte for byte', () => {
  assert.equal(MOUTH_RULE.version, 5);
  assert.ok(MOUTH_V5.wayMin >= 30 && MOUTH_V5.wayMin <= 40 && MOUTH_V5.aimLo === 40 && MOUTH_V5.aimHi === 80 && MOUTH_V5.wayMax === 100);
  assert.ok(MOUTH_V5.innerOpen > 0 && MOUTH_V5.innerOpen < .5 && MOUTH_V5.innerSamples <= 1000);
  n = 0; const s = journey('VFIVE'); disc(s, 0, 0, 12); relays(s, RELAY_TARGET);
  assert.equal(s.relayNetwork.mouthRule, 5, 'a network made now');
  const at4 = JSON.parse(JSON.stringify(s)); at4.relayNetwork.mouthRule = 4; const c = { ...at4.relayNetwork.coordinate }, up = reload(at4);
  assert.equal(up.relayNetwork.mouthRule, 5, 'a journey at 4 moves up on load'); assert.deepEqual(up.relayNetwork.coordinate, c, 'its Mouth stays');
  assert.equal(up.farArray.moveAt, at4.farArray.moveAt);
  for (const [r, want] of [[3, 3], [6, 6], [undefined, 5], [-1, 5], [4.5, 5]]) { const j = JSON.parse(JSON.stringify(s)); j.relayNetwork.mouthRule = r; assert.equal(ensureMouthRule(j).relayNetwork.mouthRule, want, `rule ${r}`); }
  // v4's placements, from release 1321, regenerate byte for byte.
  const out = [];
  for (const [seed, R] of [['V4A', 14], ['V4B', 30], ['V4C', 45]]) {
    const j = journey(seed); disc(j, 3, -2, R, (x, y) => (x * 3 + y * 5) % 7 !== 0); disc(j, 120, 40, 8);
    const t = mouthTerritory(j); let prev = { rx: 50, ry: 46 }; const seen = [prev];
    for (let m = 1; m <= 5; m++) { const a = mouthCoordinateV4(j, m, prev, seen, t); out.push(a); seen.push(a); prev = a; }
    out.push(t.anchors.map((a) => [a.rx, a.ry, a.mass, a.r]));
  }
  assert.equal(JSON.stringify(out), '[{"rx":42,"ry":-62},{"rx":79,"ry":11},{"rx":-41,"ry":-76},{"rx":78,"ry":-18},{"rx":-78,"ry":-36},[[3,-3,468,15],[120,40,195,null]],{"rx":-12,"ry":-84},{"rx":33,"ry":-82},{"rx":-99,"ry":-20},{"rx":85,"ry":-69},{"rx":-107,"ry":15},[[3,-4,2345,35],[120,40,195,null]],{"rx":-65,"ry":-91},{"rx":-106,"ry":-44},{"rx":58,"ry":-93},{"rx":-89,"ry":82},{"rx":2,"ry":113},[[3,-4,5383,50],[120,40,195,null]]]');
  // A network still at 4 (not reloaded) moves by v4; at 5 by v5.
  const a4 = reload(s), a5 = reload(s); a4.relayNetwork.mouthRule = 4;
  const want4 = mouthCoordinateV4(a4, 1, a4.relayNetwork.coordinate, avoidOf(a4)), want5 = mouthCoordinateV5(a5, 1, a5.relayNetwork.coordinate, avoidOf(a5));
  n = 500; relays(a4, 5); n = 500; relays(a5, 5);
  assert.deepEqual(a4.relayNetwork.coordinate, want4); assert.equal(a4.relayNetwork.mouthTerritory.rule, 4);
  assert.deepEqual(a5.relayNetwork.coordinate, want5); assert.equal(a5.relayNetwork.mouthTerritory.rule, 5); assert.ok(['inside', 'outside', 'v4'].includes(a5.relayNetwork.mouthTerritory.phase));
});

test('inside first: an unexplored land section inside the settled ground, in its least explored sector', () => {
  for (const seed of ['IN-A', 'IN-B', 'IN-C']) {
    const s = disc(journey(seed), 0, 0, 60, share(70)), t = mouthTerritory(s), h = t.anchors[0], plan = mouthPlanV5(s, 3, { rx: 90, ry: 90 }, [], t);
    assert.equal(plan.phase, 'inside', seed); const c = plan.at;
    assert.ok(!s.explored[`${c.rx},${c.ry}`], 'not yet explored'); assert.ok(Math.hypot(c.rx - h.rx, c.ry - h.ry) <= plan.inner.R + 1, 'inside the settled ground');
    assert.equal(openSeaSection(seed, c.rx, c.ry, MOUTH_V4.ground), false); assert.equal(castleSection(seed, c.rx, c.ry), false);
    assert.ok(plan.inner.openShare >= MOUTH_V5.innerOpen);
    const cov = plan.inner.cov.map((v) => (v == null ? 2 : v)), best = Math.min(...cov.filter((v, i) => plan.candidates.some((p) => p.sector === i)));
    assert.equal(cov[sectorOf(h, c)], best, `${seed}: the least explored sector holding a candidate`); assert.equal(plan.preferred, cov[sectorOf(h, c)] === Math.min(...cov));
    const w = walkOf(s, c); assert.ok(w >= MOUTH_V5.wayMin && w <= MOUTH_V5.wayMax, `walk ${w.toFixed(1)}`);
  }
});

test('once the inside is filled the Mouth goes out past the edge, still within a walk of a Wayglass', () => {
  for (const seed of ['FULL-A', 'FULL-B']) {
    const s = glasses(disc(journey(seed), 0, 0, 60, share(97)), [[45, 0], [-45, 0], [0, 45], [0, -45]]), t = mouthTerritory(s), h = t.anchors[0], plan = mouthPlanV5(s, 2, null, [], t);
    assert.ok(plan.inner.openShare < MOUTH_V5.innerOpen, `inside filled (${plan.inner.openShare})`);
    assert.equal(plan.phase, 'outside'); const d = Math.hypot(plan.at.rx - h.rx, plan.at.ry - h.ry), w = walkOf(s, plan.at);
    assert.ok(d >= (h.r || 0) + MOUTH_V5.outMin - 1.5, `past the ring (${d.toFixed(1)} from the anchor, ring ${h.r})`);
    assert.ok(w >= MOUTH_V5.wayMin && w <= MOUTH_V5.wayMax, `walk ${w.toFixed(1)}`);
  }
  // The same ground with more left to explore keeps the Mouth inside.
  const s = glasses(disc(journey('FULL-A'), 0, 0, 60, share(65)), [[45, 0], [-45, 0], [0, 45], [0, -45]]); assert.equal(mouthPlanV5(s, 2).phase, 'inside');
});

test('the walk: never under wayMin nor over wayMax from the nearest activated Wayglass, aimed at aimLo..aimHi', () => {
  let inAim = 0, all = 0;
  for (const [seed, R, p, list] of [['W1', 40, 80, []], ['W2', 70, 75, [[40, 40], [-40, 30]]], ['W3', 25, 90, [[20, -10]]], ['W4', 90, 85, [[0, 60], [60, 0], [-60, 0], [0, -60]]], ['W5', 55, 95, [[50, 50]]]]) {
    const s = glasses(disc(journey(seed), 0, 0, R, share(p)), list), t = mouthTerritory(s); let prev = null; const seen = [];
    for (let m = 1; m <= 6; m++) { const plan = mouthPlanV5(s, m, prev, seen, t); if (plan.phase === 'v4') continue; const w = walkOf(s, plan.at); all++; if (w >= MOUTH_V5.aimLo && w <= MOUTH_V5.aimHi) inAim++;
      assert.ok(w >= MOUTH_V5.wayMin && w <= MOUTH_V5.wayMax, `${seed} Mouth ${m}: walk ${w.toFixed(1)}`); seen.push(plan.at); prev = plan.at; }
  }
  assert.ok(all >= 20 && inAim / all >= .7, `mostly in the aimed band (${inAim}/${all})`);
  // Only ruined Wayglasses would be far: a vast settled land with Ember Refuge alone leaves no place within wayMax, so v4 places it.
  const far = disc(journey('VAST'), 0, 0, 140, share(98)), plan = mouthPlanV5(far, 4);
  assert.equal(plan.phase, 'v4'); assert.deepEqual(plan.at, mouthCoordinateV4(far, 4));
  const near = glasses(disc(journey('VAST'), 0, 0, 140, share(98)), [[120, 40]]), p2 = mouthPlanV5(near, 4);
  assert.equal(p2.phase, 'outside', 'a Wayglass near the edge brings it within a walk'); assert.ok(walkOf(near, p2.at) <= MOUTH_V5.wayMax);
});

test('relaxed in order: another sector, then outside, then v4; every exclusion holds', () => {
  const base = disc(journey('RELAX'), 0, 0, 60, share(70)), first = mouthPlanV5(base, 2);
  assert.equal(first.phase, 'inside'); const s0 = first.sector, h = first.host;
  // Wayglasses across the thinnest sector put all of it within wayMin: the next sector takes it, still inside.
  const mid = (s0 + .5) / MOUTH_V4.sectors * Math.PI * 2, pts = [];
  for (const da of [-.45, -.25, 0, .25, .45]) for (const r of [10, 28, 46, 62]) { const a = mid + da * Math.PI * 2 / MOUTH_V4.sectors; pts.push([h.rx + Math.round(r * Math.cos(a)), h.ry + Math.round(r * Math.sin(a))]); }
  const blocked = glasses(disc(journey('RELAX'), 0, 0, 60, share(70)), pts), second = mouthPlanV5(blocked, 2);
  assert.equal(second.phase, 'inside'); assert.notEqual(second.sector, s0); assert.equal(second.preferred, false);
  // Wayglasses all over the inside: nothing inside is a walk away, so it goes out past the edge.
  const grid = []; for (let y = -60; y <= 60; y += 30) for (let x = -60; x <= 60; x += 30) if (Math.hypot(x, y) <= 66) grid.push([x, y]);
  const crowded = glasses(disc(journey('RELAX'), 0, 0, 60, share(70)), grid), third = mouthPlanV5(crowded, 2);
  assert.ok(third.inner.openShare >= MOUTH_V5.innerOpen); assert.equal(third.phase, 'outside');
  // Exclusions over many Mouths.
  for (const seed of ['EX5A', 'EX5B', 'EX5C']) {
    const s = glasses(disc(journey(seed), 0, 0, 50, share(75)), [[30, 30]]), t = mouthTerritory(s); let prev = { rx: 20, ry: 20 }; const seen = [prev, ...Object.values(s.checkpoints)];
    for (let m = 1; m <= 10; m++) {
      const c = mouthCoordinateV5(s, m, prev, seen, t);
      assert.equal(openSeaSection(seed, c.rx, c.ry, MOUTH_V4.ground), false); assert.equal(castleSection(seed, c.rx, c.ry), false);
      assert.ok(Math.abs(c.rx) + Math.abs(c.ry) > MOUTH_V4.refugeClear); assert.ok(!seen.some((q) => q.rx === c.rx && q.ry === c.ry), 'not an old Mouth or town');
      assert.ok(Math.abs(c.rx - prev.rx) + Math.abs(c.ry - prev.ry) >= MOUTH_V4.minStep, 'minStep');
      seen.push(c); prev = c;
    }
  }
});

test('determinism and exact resume: fixed when it moves, the same with or without reloads', () => {
  n = 0; const a = glasses(disc(journey('TWIN5'), 0, 0, 45, share(75)), [[30, -20]]), b = glasses(disc(journey('TWIN5'), 0, 0, 45, share(75)), [[30, -20]]);
  relays(a, RELAY_TARGET); n = 0; relays(b, RELAY_TARGET); n = 100; relays(a, 5); n = 100; relays(b, 5);
  assert.deepEqual(a.relayNetwork.coordinate, b.relayNetwork.coordinate); assert.equal(a.relayNetwork.mouthTerritory.rule, 5);
  const straight = JSON.parse(JSON.stringify(a)); let r = reload(a); const placed = { ...r.relayNetwork.coordinate };
  disc(r, placed.rx, placed.ry, 4); glasses(r, [[placed.rx, placed.ry]]); r = reload(r); assert.deepEqual(r.relayNetwork.coordinate, placed, 'exploring there and lighting a Wayglass never moves it');
  disc(straight, placed.rx, placed.ry, 4); glasses(straight, [[placed.rx, placed.ry]]);
  n = 200; relays(r, 5); n = 200; relays(straight, 5); r = reload(r);
  assert.deepEqual(r.relayNetwork.coordinate, straight.relayNetwork.coordinate); assert.deepEqual(r.relayNetwork.pastMouths, straight.relayNetwork.pastMouths);
  assert.deepEqual(mouthPlanV5(a, 3), mouthPlanV5(JSON.parse(JSON.stringify(a)), 3), 'pure: the same save gives the same plan');
});

test('performance: tens of thousands of explored sections and hundreds of Wayglasses stay bounded', () => {
  const s = journey('HUGE5'); disc(s, 0, 0, 110, share(80)); disc(s, 300, 10, 19);
  const list = []; for (let k = 0; k < 400; k++) { const h = hsh(k, 7); list.push([(h % 220) - 110, ((h >>> 9) % 220) - 110]); } glasses(s, list);
  const t0 = performance.now(), t = mouthTerritory(s), t1 = performance.now(), plan = mouthPlanV5(s, 6, { rx: 50, ry: 46 }, [], t), t2 = performance.now();
  assert.ok(Object.keys(s.explored).length > 30000); assert.ok(t2 - t1 < 1500, `placed in ${(t2 - t1).toFixed(0)} ms`);
  assert.ok(plan.candidates.length <= Math.max(MOUTH_V5.innerSamples, MOUTH_V4.sectors * MOUTH_V5.perSector));
  console.log(`# MOUTH v5 perf: territory ${(t1 - t0).toFixed(0)} ms, placement ${(t2 - t1).toFixed(0)} ms (${plan.phase}), ${activeWayglasses(s).length} Wayglasses`);
});
